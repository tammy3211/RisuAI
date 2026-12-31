import pointer from 'json-pointer';
import { v4 } from 'uuid';
import { hasher } from '../parser/parser.svelte';
import { ensureCustomScriptWrapper, ensureLoreBookWrapper, RUNTIME_ONLY_KEYS } from './MockCharacterDB.svelte';

/**
 * add timestamp in URL for cache busting
 * @param url original URL
 * @returns URL format: url?t=timestamp
 */
export function addCacheBuster(url: string): string {
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}t=${Date.now()}`;
}

/**
 * change $ref path to absolute URL
 * @param refPath $ref path (relative or absolute)
 * @param currentFileUrl current file URL
 * @param rootUrl root URL
 * @param folderName folder name for search fallback
 * @returns resolved absolute URL
 */
export async function resolveRefPath(
  refPath: string, 
  currentFileUrl: string, 
  rootUrl: string,
  folderName?: string
): Promise<string> {
  try {
    let resolvedPath: string;
    
    if (refPath.startsWith('./') || refPath.startsWith('../')) {
      // relative path - based on container file
      const parentDir = currentFileUrl.substring(0, currentFileUrl.lastIndexOf('/') + 1);
      const resolvedUrlObj = new URL(refPath, "http://dummy" + parentDir);
      resolvedPath = resolvedUrlObj.pathname;
    } else {
      resolvedPath = rootUrl + refPath;
    }
    
    // 경로 유효성 확인 (fetch로 체크)
    const testUrl = addCacheBuster(resolvedPath);
    const testRes = await fetch(testUrl);
    
    if (testRes.ok) {
      return resolvedPath;
    }
    
    // 파일을 찾지 못한 경우: 파일명으로 검색
    if (folderName) {
      const fileName = refPath.substring(refPath.lastIndexOf('/') + 1);
      console.warn(`[resolveRefPath] File not found: ${resolvedPath}, searching for: ${fileName}`);
      
      const searchUrl = `/api/save/${folderName}/search/${encodeURIComponent(fileName)}`;
      const searchRes = await fetch(searchUrl);
      
      if (searchRes.ok) {
        const searchData = await searchRes.json();
        
        if (searchData.found && searchData.path) {
          const newPath = rootUrl + searchData.path;
          console.log(`[resolveRefPath] Found file at: ${newPath}`);
          return newPath;
        }
      }
    }
    
    // 검색 실패 시 원래 경로 반환 및 에러 출력
    console.error(`[resolveRefPath] Failed to resolve path: ${refPath} (resolved to: ${resolvedPath})`);
    return resolvedPath;
    
  } catch (error) {
    console.error(`[resolveRefPath] Error resolving path: ${refPath}`, error);
    return rootUrl + refPath;
  }
}

/**
 * writeBinary file
 * @param folderName name of char folder
 * @param filePath sub directory path
 * @param data
 * @returns boolean
 */
export async function writeBinary(folderName: string, filePath: string, data: Uint8Array | ArrayBuffer): Promise<boolean> {
  const url = `/api/save/${folderName}/file/${filePath}`;

  try {
    // use Uint8Array
    const uint8Array = data instanceof Uint8Array ? data : new Uint8Array(data);
    const blob = new Blob([uint8Array as BlobPart], { type: 'application/octet-stream' });
    
    const res = await fetch(url, {
      method: 'POST',
      body: blob
    });

    if (!res.ok) {
      console.error(`[FileManager] Failed to write binary ${filePath}: ${res.status}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error(`[FileManager] Error writing binary ${filePath}:`, error);
    return false;
  }
}

/**
 * readBinary file
 * @param folderName name of char folder
 * @param filePath sub directory path
 * @returns data as Uint8Array
 */
export async function readBinary(folderName: string, filePath: string): Promise<Uint8Array | null> {
  const baseUrl = `/api/save/${folderName}/file/${filePath}`;
  const url = addCacheBuster(baseUrl);

  try {
    const res = await fetch(url);

    if (!res.ok) {
      return null;
    }
    const arrayBuffer = await res.arrayBuffer();
    return new Uint8Array(arrayBuffer);
  } catch (error) {
    console.error(`[FileManager] Error reading binary ${filePath}:`, error);
    return null;
  }
}

/**
 * Read text file
 * @param folderName name of char folder
 * @param filePath sub directory path
 * @returns content as string
 */
export async function readFile(folderName: string, filePath: string): Promise<string | null> {
  const url = `/api/save/${folderName}/file/${filePath}`;

  const res = await fetch(url, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Failed to read ' + filePath + ': ' + res.status);
  return res.text();
}

/**
 * Write text file
 * @param folderName name of char folder
 * @param filePath sub directory path
 * @param content string content
 * @returns boolean
 */
export async function writeFile(folderName: string, filePath: string, content: string): Promise<boolean> {
  const url = `/api/save/${folderName}/file/${filePath}`;

  const res = await fetch(url, { method: 'POST', body: content });
  if (!res.ok) throw new Error('Failed to write ' + filePath + ': ' + res.status);
  return true;
}

/**
 * Read JSON file
 * @param folderName name of char folder
 * @param filePath sub directory path
 * @returns parsed JSON object or null
 */
async function readJson(folderName: string, filePath: string): Promise<any | null> {
  const content = await readFile(folderName, filePath);
  if (content === null) return null;

  try {
    return JSON.parse(content);
  } catch (error) {
    throw new Error(filePath + ': ' + String(error));
  }
}

/** * Remove runtime-only keys from an object
 */
function removeSourceKeys(obj: any): any {
  if (Array.isArray(obj)) {
    return obj.map(v => removeSourceKeys(v));
  } else if (typeof obj === 'object' && obj !== null) {
    return Object.fromEntries(
      Object.entries(obj)
        .filter(([key]) => !RUNTIME_ONLY_KEYS.includes(key as any))
        .map(([key, value]) => [key, removeSourceKeys(value)])
    );
  }
  return obj;
}

/**
 * Write JSON file
 * @param folderName name of char folder
 * @param filePath sub directory path
 * @param data object to write
 * @returns boolean
 */
async function writeJson(folderName: string, filePath: string, data: any): Promise<boolean> {
  const noSource = removeSourceKeys(data);
  const cleanData = removeNulls(noSource);
  const content = JSON.stringify(cleanData, null, 2);
  return await writeFile(folderName, filePath, content);
}

/**
 * Get value from object by JSON pointer path (e.g., /name, /desc)
 * @param obj source object
 * @param path JSON pointer path
 * @returns value or undefined
 */
export function getValueByPath(obj: any, path: string): any {
  if (!path || path === '') return obj;
  try {
    return pointer.get(obj, path);
  } catch (e) {
    return undefined;
  }
}

/**
 * Set value in object by JSON pointer path
 * @param obj source object
 * @param path JSON pointer path
 * @param value value to set
 */
export function setValueByPath(obj: any, path: string, value: any): void {
  if (value === undefined) {
    if (pointer.has(obj, path)) pointer.remove(obj, path);
    return;
  }
  pointer.set(obj, path, value);
}

/**
 * Create a $ref object
 * @param refPath path to external file
 * @returns $ref object
 */
export function createRef(refPath: string): { $ref: string } {
  return { $ref: refPath };
}

/**
 * Update $ref in container data and sourceMap
 * @param containerData container object (e.g., lorebook.json)
 * @param relativePath relative path within container
 * @param refPath $ref path to external file
 * @param fullPointer full JSON pointer for sourceMap
 * @param sourceMap source map to update
 */
export function updateRefInContainer(
  containerData: any,
  relativePath: string,
  refPath: string,
  fullPointer: string,
  sourceMap: Record<string, string>
): void {
  setValueByPath(containerData, relativePath, createRef(refPath));
  sourceMap[fullPointer] = refPath;
}

/**
 * Save data to appropriate file based on SourceMap
 * @param folderName name of char folder
 * @param jsonPointer JSON pointer path
 * @param value value to save
 * @param sourceMap source map object
 */
export async function saveCharacterData(
  folderName: string,
  jsonPointer: string,
  value: any,
  sourceMap: Record<string, string>
): Promise<void> {
  // 1. Check path in sourceMap
  if (value === undefined) {
    for (const path of Object.keys(sourceMap)) {
      if (path === jsonPointer || path.startsWith(jsonPointer + '/')) delete sourceMap[path];
    }
  }
  if (sourceMap[jsonPointer]) {
    const filePath = sourceMap[jsonPointer];
    await saveToFile(folderName, filePath, value);
    return;
  }

  // 2. Check if any parent path exists in SourceMap (for internal JSON file modification)
  let parentPointer = jsonPointer;
  while (parentPointer.lastIndexOf('/') > 0) {
    parentPointer = parentPointer.substring(0, parentPointer.lastIndexOf('/'));

    if (sourceMap[parentPointer]) {
      const filePath = sourceMap[parentPointer];

      // Internal modification allowed only for JSON files
      if (filePath.endsWith('.json')) {
        const relativePath = jsonPointer.substring(parentPointer.length);

        const externalData = await readJson(folderName, filePath);
        if (!externalData) throw new Error('Cannot load ' + filePath);
        setValueByPath(externalData, relativePath, value);
        await writeJson(folderName, filePath, externalData);
        return;
      }
    }
  }

  // 3. character.json에 저장
  await saveCharacterJson(folderName, jsonPointer, value);
}

/**
 * Save to individual file (JSON, MD, others)
 * @param folderName name of char folder
 * @param filePath sub directory path
 * @param value value to save
 */
export async function saveToFile(folderName: string, filePath: string, value: any): Promise<void> {
  if (filePath.endsWith('.json')) {
    await writeJson(folderName, filePath, value);
  } else {
    // Markdown/txt/other : convert to string
    await writeFile(folderName, filePath, String(value));
  }
}

/**
 * Save specific field in character.json (preserving $ref)
 * @param folderName name of char folder
 * @param fieldPath JSON pointer path
 * @param value value to set
 */
export async function saveCharacterJson(folderName: string, fieldPath: string, value: any): Promise<void> {
  // Load original character.json
  const originalJson = await readJson(folderName, 'character.json');
  if (!originalJson) {
    throw new Error(`[FileManager] Failed to load character.json`);
  }
  
  setValueByPath(originalJson, fieldPath, value);
  await writeJson(folderName, 'character.json', originalJson);
}

/**
 * Update $ref in container file based on object's __source array and refresh sourceMap
 * @param folderName name of char folder
 * @param itemData object with __source property (e.g., lorebook item)
 * @param itemPointer full pointer of the item (e.g., /globalLore/2)
 * @param sourceMap source map (passed by reference and updated)
 */
export async function saveRefToContainer(
  folderName: string,
  itemData: any,
  itemPointer: string,
  sourceMap: Record<string, string>
): Promise<void> {
  // 1. Find container file (traverse upwards)
  let parentPointer = itemPointer;
  let containerFile = '';

  while (parentPointer.lastIndexOf('/') > 0) {
    parentPointer = parentPointer.substring(0, parentPointer.lastIndexOf('/'));

    if (sourceMap[parentPointer] && sourceMap[parentPointer].endsWith('.json')) {
      containerFile = sourceMap[parentPointer];
      break;
    }
  }

  if (!containerFile) {
    containerFile = 'character.json';
    parentPointer = '';
  }

  // 2. load container file
  const containerData = await readJson(folderName, containerFile);
  if (!containerData) {
    throw new Error(`[saveRefToContainer] Failed to load container: ${containerFile}`);
  }

  // 3. Calculate base relative path
  let baseRelativePath = itemPointer;
  if (parentPointer.length > 0) {
    baseRelativePath = itemPointer.substring(parentPointer.length);
  }

  // 4. Wrapper type detection
  let wrapperPrefix = '';
  if (containerData.type === 'risu' && Array.isArray(containerData.data)) {
    wrapperPrefix = '/data';
  } else if (containerData.type === 'regex' && Array.isArray(containerData.data)) {
    wrapperPrefix = '/data';
  }

  // 5. __source가 비어있으면 inline 데이터로 교체
  if (!itemData || !Array.isArray(itemData.__source) || itemData.__source.length === 0) {
    // Calculate relative path within container
    const relativePath = wrapperPrefix + baseRelativePath;
    
    // $ref 대신 실제 데이터를 inline으로 저장
    const inlineData = { ...itemData };
    delete inlineData.__source;  // 메타데이터 제거
    
    setValueByPath(containerData, relativePath, inlineData);
    
    // sourceMap에서 관련 항목 제거
    const keysToDelete = Object.keys(sourceMap).filter(key => key.startsWith(itemPointer + '/'));
    keysToDelete.forEach(key => delete sourceMap[key]);
    
    await writeJson(folderName, containerFile, containerData);
    return;
  }

  // 6. Set $ref for each entry in __source array
  for (const sourceEntry of itemData.__source) {
    const { key, path } = sourceEntry;
    
    // Calculate full JSON pointer
    const fullPointer = `${itemPointer}/${key}`;
    
    // Calculate relative path within container
    const relativePath = wrapperPrefix + baseRelativePath + `/${key}`;
    
    updateRefInContainer(containerData, relativePath, path, fullPointer, sourceMap);
  }

  await writeJson(folderName, containerFile, containerData);
}

/**
 * Save value to sync.json
 * @param folderName name of char folder
 * @param path dot-separated path (e.g., "chats[0].messages[1].text")
 * @param value value to set
 */
export async function saveToSyncJson(folderName: string, path: string, value: any): Promise<void> {

  // Load existing sync.json (or empty object if not found)
  let syncData = await readJson(folderName, '.metadata/sync.json') || {};

  let mappedPath = path;


  // convert dot/bracket notation to array of keys
  const pathSegments: (string | number)[] = [];
  const parts = mappedPath.split('.');

  for (const part of parts) {
    // Handle array indices: "chats[0]" -> ["chats", 0]
    const arrayMatch = part.match(/^(.+?)\[(\d+)\]$/);
    if (arrayMatch) {
      pathSegments.push(arrayMatch[1]); // key name
      pathSegments.push(parseInt(arrayMatch[2], 10)); // array index
    } else {
      pathSegments.push(part);
    }
  }

  // Traverse the path and set the value
  let current: any = syncData;

  for (let i = 0; i < pathSegments.length - 1; i++) {
    const key = pathSegments[i];
    const nextKey = pathSegments[i + 1];

    // Create array if next key is a number, otherwise create object
    if (!(key in current)) {
      current[key] = typeof nextKey === 'number' ? [] : {};
    }
    current = current[key];
  }

  const lastKey = pathSegments[pathSegments.length - 1];

  // Do not save undefined values (they are removed from JSON)
  if (value === undefined) {
    delete current[lastKey];
  } else {
    current[lastKey] = value;
  }

  await writeJson(folderName, '.metadata/sync.json', syncData);
}

/**
 * Recursively remove null and undefined values from objects or arrays
 */
export function removeNulls(obj: any): any {
  if (Array.isArray(obj)) {
    return obj
      .map(v => removeNulls(v))
      .filter(v => v !== null && v !== undefined);
  } else if (typeof obj === 'object' && obj !== null) {
    return Object.fromEntries(
      Object.entries(obj)
        .map(([k, v]) => [k, removeNulls(v)])
        .filter(([_, v]) => v !== null && v !== undefined)
    );
  }
  return obj;
}

/**
 * Load sync.json
 */
export async function loadSyncJson(folderName: string): Promise<any | null> {
  return await readJson(folderName, '.metadata/sync.json');
}

/**
 * Load settings.yaml
 */
export async function loadSettingsYaml(folderName: string): Promise<string | null> {
  return await readFile(folderName, '.metadata/settings.yaml');
}

/**
 * Wrapper configuration definition
 */
interface WrapperConfigDef {
  jsonPointerPrefix: string;
  wrapperType: 'risu' | 'regex';
  ensureWrapper: (value: any) => any;
}

/**
 * Wrapper configurations for lorebook and customscript
 */
const WRAPPER_CONFIGS: Record<string, WrapperConfigDef> = {
  lorebook: {
    jsonPointerPrefix: '/globalLore',
    wrapperType: 'risu',
    ensureWrapper: ensureLoreBookWrapper
  },
  customscript: {
    jsonPointerPrefix: '/customscript',
    wrapperType: 'regex',
    ensureWrapper: ensureCustomScriptWrapper
  }
} as const;

/**
 * Write data with wrapper handling use in lorebook, customscript
 * @param folderName name of char folder
 * @param jsonPointer JSON pointer path
 * @param value value to save
 * @param sourceMap source map object
 * @param config wrapper configuration
 */
async function writeDataWithWrapper(
  folderName: string,
  jsonPointer: string,
  value: any,
  sourceMap: Record<string, string>,
  config: WrapperConfigDef
): Promise<void> {
  const { jsonPointerPrefix, wrapperType, ensureWrapper } = config;

  // 1. find file through SourceMap or parent path
  if (value === undefined) {
    for (const path of Object.keys(sourceMap)) {
      if (path === jsonPointer || path.startsWith(jsonPointer + '/')) delete sourceMap[path];
    }
  }
  let parentPointer = jsonPointer;
  let filePath = sourceMap[parentPointer];

  while (!filePath && parentPointer.lastIndexOf('/') > 0) {
    parentPointer = parentPointer.substring(0, parentPointer.lastIndexOf('/'));
    if (sourceMap[parentPointer]) {
      filePath = sourceMap[parentPointer];
      break;
    }
  }

  // save to character.json if no file found
  if (!filePath) {
    if (jsonPointer.startsWith(jsonPointerPrefix)) {
      await saveCharacterJson(folderName, jsonPointer, value);
    } else {
      console.warn(`[FileManager] No file found for ${jsonPointer}`);
    }
    return;
  }

  // 2. check file extension is json
  if (!filePath.toLowerCase().endsWith('.json')) {
    await saveToFile(folderName, filePath, value);
    return;
  }

  // 3. read file
  const externalData = await readJson(folderName, filePath);
  if (!externalData) {
    throw new Error(`[FileManager] Failed to read ${filePath}`);
  }

  // 4. calculate relative path
  let relativePath = jsonPointer === parentPointer
    ? ''
    : jsonPointer.substring(parentPointer.length);

  // 5. Wrapper type handling
  if (externalData.type === wrapperType && Array.isArray(externalData.data)) {
    relativePath = '/data' + relativePath; // add /data prefix for wrapper
  }

  // 6. Save value
  if (relativePath === '') {
    let saveValue = value;
    if (Array.isArray(value)) {
      saveValue = ensureWrapper(value);
    }
    await writeJson(folderName, filePath, saveValue);
  } else {
    setValueByPath(externalData, relativePath, value);
    await writeJson(folderName, filePath, externalData);
  }
}

/**
 * Write lorebook
 * @param folderName name of char folder
 * @param jsonPointer JSON pointer path
 * @param value value to save
 * @param sourceMap source map object
 */
export async function writeLorebook(
  folderName: string,
  jsonPointer: string,
  value: any,
  sourceMap: Record<string, string>
) {
  return writeDataWithWrapper(folderName, jsonPointer, value, sourceMap, WRAPPER_CONFIGS.lorebook);
}

/**
 * Write customscripts
 * @param folderName name of char folder
 * @param jsonPointer JSON pointer path
 * @param value value to save
 * @param sourceMap source map object
 */
export async function writeCustomScripts(
  folderName: string,
  jsonPointer: string,
  value: any,
  sourceMap: Record<string, string>
) {
  return writeDataWithWrapper(folderName, jsonPointer, value, sourceMap, WRAPPER_CONFIGS.customscript);
}

/**
 * save asset to folder
 * @param folderName name of char folder
 * @param assetType asset type (icon, emotions, other)
 * @param data binary data
 * @param fileName file name
 * @returns relative path of saved file
 */
export async function saveAssetToFolder(
  folderName: string,
  assetType: 'icon' | 'emotions' | 'other',
  data: Uint8Array | ArrayBuffer,
  fileName: string = '',
  extension?: string
): Promise<string> {
  // 1. generate ID (hash or custom)
  let id = fileName;
  if (!id) {
    try {
      const dataArray = data instanceof ArrayBuffer ? new Uint8Array(data) : data;
      id = await hasher(dataArray);
      if (extension) {
        id += `.${extension}`;
      }
    } catch (error) {
      id = v4();
      if (extension) {
        id += `.${extension}`;
      }
    }
  }

  const path = `assets/${assetType}/${id}`;
  const success = await writeBinary(folderName, path, data);
  
  if (!success) {
    throw new Error(`Failed to save asset to ${path}`);
  }
  console.log(`[FileManager] Saved asset to ${path}`);

  return path;
}

/**
 * load asset from folder
 * @param folderName name of char folder
 * @param assetPath asset path
 * @returns binary data or null
 */
export async function loadAssetFromFolder(
  folderName: string,
  assetPath: string
): Promise<Uint8Array | null> {
  return await readBinary(folderName, assetPath);
}

// Move the raw entries, including their $ref objects, instead of writing
// each resolved value into the file that used to occupy its index.
export async function reorderDefinition(folder: string, key: string, order: number[], map: Record<string, string>, resize?: { before: number, values: unknown[] }) {
  const root = '/' + key;
  const path = map[root] ?? 'character.json';
  const json = await readJson(folder, path);
  const field = map[root] ? json : json?.[key];
  if (field === undefined && resize?.before === 0 && !map[root] && json) {
    json[key] = resize.values;
    await writeJson(folder, path, json);
    return;
  }
  const items = Array.isArray(field) ? field : field?.data;
  if (!Array.isArray(items) || items.length !== (resize?.before ?? order.length)) throw new Error(path + ': invalid array ' + key);
  const sorted = order.map((index, position) => index < 0 ? resize.values[position] : items[index]);
  items.splice(0, items.length, ...sorted);
  await writeJson(folder, path, json);
  const old = { ...map };
  const positions = new Map(order.map((index, position) => [index, position]));
  for (const pointer of Object.keys(old)) {
    if (pointer.startsWith(root + '/')) delete map[pointer];
  }
  for (const [pointer, file] of Object.entries(old)) {
    if (!pointer.startsWith(root + '/')) continue;
    const parts = pointer.split('/');
    const index = positions.get(Number(parts[2]));
    if (index === undefined) continue;
    parts[2] = String(index);
    map[parts.join('/')] = file;
  }
}
