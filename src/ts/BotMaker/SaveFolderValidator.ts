import { cloneDeep } from 'lodash';
import { parseDocument, stringify } from 'yaml';
import type { character, triggerscript } from '../storage/database.svelte';
import { V2_TRIGGER_HEADER, 
  LUA_TRIGGER_HEADER, 
  CreatesyncJson, 
  validateAndCompleteSyncJson, 
  createSettingsYaml, 
  type MockCharacterDB, 
  type settingsYaml,
  createMockCharacter } from './MockCharacterDB.svelte';
import { type SourceMap } from './MockCharParser';
import { loadSyncJson, 
  saveToFile, 
  loadSettingsYaml, 
  saveCharacterJson, 
  saveCharacterData, 
  createRef,
  readFile } from './SaveFolderFileManager';
import { overwriteAllToFiles } from './SaveCharacterFileManager';
import { LuaBundler } from './luabundle';
import { compare } from 'fast-json-patch';

const LUA_REQUIRE_PATTERNS = [
  /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\brequire\s*['"]([^'"]+)['"]/g,
];

function findLuaRequires(code: string): string[] {
  const requires = new Set<string>();

  for (const pattern of LUA_REQUIRE_PATTERNS) {
    pattern.lastIndex = 0;

    let match;
    while ((match = pattern.exec(code)) !== null) {
      requires.add(match[1]);
    }
  }

  return Array.from(requires);
}

function normalizeLuaPath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/');
}

function joinLuaPath(...parts: string[]): string {
  return normalizeLuaPath(parts.filter(Boolean).join('/'));
}

function getLuaDir(path: string): string {
  const normalized = normalizeLuaPath(path);
  const lastSlash = normalized.lastIndexOf('/');
  return lastSlash === -1 ? '' : normalized.substring(0, lastSlash);
}

function moduleNameToPath(moduleName: string): string {
  const normalized = normalizeLuaPath(moduleName);
  const withoutExtension = normalized.endsWith('.lua')
    ? normalized.substring(0, normalized.length - 4)
    : normalized;

  return withoutExtension.replace(/\./g, '/');
}

function modulePathCandidates(rootDir: string, importerDir: string, moduleName: string): string[] {
  const moduleFile = `${moduleNameToPath(moduleName)}.lua`;

  const rootRelativeModules = moduleName.includes('.') || moduleName.startsWith('/');
  const candidates = rootRelativeModules
    ? [
      joinLuaPath(rootDir, moduleFile),
      joinLuaPath(importerDir, moduleFile),
    ]
    : [
      joinLuaPath(importerDir, moduleFile),
      joinLuaPath(rootDir, moduleFile),
    ];

  return Array.from(new Set(candidates));
}

async function fetchLuaModule(folderName: string, modulePath: string): Promise<string | null> {
  const timestamp = Date.now();
  const moduleUrl = `/api/save/${folderName}/file/${modulePath}?t=${timestamp}`;
  const response = await fetch(moduleUrl);

  if (!response.ok) {
    return null;
  }

  return await response.text();
}

async function collectLuaModules(
  folderName: string,
  rootDir: string,
  code: string,
  excludeModules: string[],
  importerDir = rootDir,
  customModules: Record<string, string> = {},
  visitedModules = new Set<string>()
): Promise<Record<string, string>> {
  const excludedModules = new Set(excludeModules);

  for (const moduleName of findLuaRequires(code)) {
    if (excludedModules.has(moduleName) || visitedModules.has(moduleName)) {
      continue;
    }

    visitedModules.add(moduleName);

    let loadedModule: { path: string; code: string; } | null = null;
    for (const modulePath of modulePathCandidates(rootDir, importerDir, moduleName)) {
      try {
        const moduleCode = await fetchLuaModule(folderName, modulePath);
        if (moduleCode !== null) {
          loadedModule = { path: modulePath, code: moduleCode };
          break;
        }
      } catch (error) {
        console.warn(`[processLuaBundle] Failed to load module ${moduleName} from ${modulePath}:`, error);
      }
    }

    if (!loadedModule) {
      console.warn(`[processLuaBundle] Module file not found for require("${moduleName}")`);
      continue;
    }

    customModules[moduleName] = loadedModule.code;
    await collectLuaModules(
      folderName,
      rootDir,
      loadedModule.code,
      excludeModules,
      getLuaDir(loadedModule.path),
      customModules,
      visitedModules
    );
  }

  return customModules;
}

/**
 * 범용 객체 병합: target에 없는 source의 필드를 추가
 * @returns 추가된 키 목록
*/
function ensureMissingFields<T extends Record<string, any>>(target: T, source: T): string[] {
  const addedKeys: string[] = [];
  for (const key in source) {
    if (!(key in target)) {
      target[key] = source[key];
      addedKeys.push(key);
    }
  }
  return addedKeys;
}

/**
 * Wrapper 타입 데이터를 배열로 변환 (risu → lorebook, regex → customscript)
*/
export function convertWrapperToArray(data: any, wrapperType: 'risu' | 'regex'): any[] {
  if (Array.isArray(data)) {
    return data;
  }
  
  if (wrapperType === 'risu' && data?.type === 'risu' && Array.isArray(data.data)) {
    return data.data;
  }
  
  if (wrapperType === 'regex' && data?.type === 'regex' && Array.isArray(data.data)) {
    return data.data;
  }
  
  return [];
}

/**
 * triggerscript에서 trigger version 감지
 * @returns "v1" | "v2" | "lua"
*/
export function detectTriggerVersion(triggerscript: triggerscript[]): string {
  if (!triggerscript || triggerscript.length === 0) {
    return "v2"; // 기본값은 v2
  }
  
  const firstEffect = triggerscript[0]?.effect?.[0];
  if (!firstEffect) {
    return "v2";
  }
  
  if (firstEffect.type === 'v2Header') {
    return "v2";
  } else if (firstEffect.type === 'triggerlua') {
    return "lua";
  } else {
    return "v1";
  }
}

/**
 * triggerVersion에 맞게 triggerscript 보정
 * @returns {modified, triggerscript} - 수정 여부와 보정된 triggerscript
*/
export function normalizeTriggerScript(triggerscript: triggerscript[], triggerVersion: string): { modified: boolean; triggerscript: triggerscript[]; } {
  let modified = false;
  const result = cloneDeep(triggerscript);
  const firstEffect = result[0]?.effect?.[0];
  const firstEffectType = firstEffect?.type;
  
  if (triggerVersion === "v1") {
    // v1: 헤더가 있으면 제거
    if (firstEffectType === 'v2Header' || firstEffectType === 'triggerlua') {
      result.shift();
      modified = true;
    }
  } else if (triggerVersion === "v2") {
    // v2: v2Header가 없으면 추가
    if (!firstEffect || firstEffectType !== 'v2Header') {
      result.unshift(V2_TRIGGER_HEADER);
      modified = true;
    }
  } else if (triggerVersion === "lua") {
    // lua: triggerlua 헤더가 없으면 추가
    if (!firstEffect || firstEffectType !== 'triggerlua') {
      result.unshift(LUA_TRIGGER_HEADER);
      modified = true;
    }
  }
  
  return { modified, triggerscript: result };
}

/**
 * sync.json 파일 검사 및 생성
 * @returns {content, created} - sync.json 내용과 생성 여부
*/
async function ensureSyncJson(folderName: string): Promise<{ content: any; created: boolean; }> {
  let syncJsonContent = await loadSyncJson(folderName);
  
  if (!syncJsonContent) {
    // sync.json 생성
    const syncData = CreatesyncJson();
    try {
      await saveToFile(folderName, '.metadata/sync.json', syncData);
      console.log('[ensureSyncJson] Created new sync.json');
      return { content: syncData, created: true };
    } catch (e) {
      console.error('[ensureSyncJson] Failed to create sync.json', e);
      throw e;
    }
  }
  
  // sync.json 파싱 및 필수 필드 보완
  try {
    const { parsedJson, modified } = validateAndCompleteSyncJson(syncJsonContent);
    
    // sync.json 수정이 필요하면 저장
    if (modified) {
      // console.log('[ensureSyncJson] sync.json modified, saving...');
      await saveToFile(folderName, '.metadata/sync.json', parsedJson);
    }
    
    return { content: parsedJson, created: false };
  } catch (e) {
    console.error('[ensureSyncJson] Failed to validate sync.json', e);
    throw e;
  }
}

/**
 * settings.yaml 내용을 파싱하여 객체로 반환
 * @param yamlContent YAML 문자열 내용
 * @returns 파싱된 설정 객체
 */
export function parseSettingsYaml(yamlContent: string): settingsYaml{
  const doc = parseDocument(yamlContent);
  if (doc.errors.length) throw new Error('.metadata/settings.yaml: ' + doc.errors[0].message);
  const parsed = doc.toJSON();
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('.metadata/settings.yaml: expected a mapping');
  }
  return parsed as settingsYaml;
}

/**
 * settings.yaml 파일 검사 및 생성
 * @returns {triggerVersion, useluabundle, created} - settings.yaml 값과 생성 여부
*/
export async function ensureSettingsYaml(
  folderName: string,
  triggerscript: triggerscript[]
): Promise<{ triggerVersion: 'v1' | 'v2' | 'lua'; useluabundle: boolean; created: boolean; }> {
  let settingsYamlContent = await loadSettingsYaml(folderName);
  
  if (!settingsYamlContent) {
    // settings.yaml 생성 (triggerversion만 포함)
    const detectedVersion = detectTriggerVersion(triggerscript);
    const settingsYaml = createSettingsYaml(detectedVersion);
    
    try {
      await saveToFile(folderName, '.metadata/settings.yaml', settingsYaml);
      console.log('[ensureSettingsYaml] Created new settings.yaml');
    } catch (e) {
      console.error('[ensureSettingsYaml] Failed to create settings.yaml', e);
      throw e;
    }
    
    const triggerVersion: 'v1' | 'v2' | 'lua' = detectedVersion === 'lua' || detectedVersion === 'v2' || detectedVersion === 'v1'
    ? detectedVersion
    : 'v2';
    
    return {
      triggerVersion,
      useluabundle: false,
      created: true
    };
  }
  
  // settings.yaml 파싱
  const parsedYaml = parseSettingsYaml(settingsYamlContent);
  const triggerVersion: 'v1' | 'v2' | 'lua' = parsedYaml.triggerversion || 'v2';
  const useluabundle: boolean = parsedYaml.useluabundle || false;
  
  return {
    triggerVersion,
    useluabundle,
    created: false
  };
}

/**
 * settings.yaml에 경로 매핑 정보 추가/업데이트
 * @param folderName 폴더명
 * @param bundledPath 번들된 파일 경로 (예: '.metadata/build/main.lua')
 * @param originalPath 원본 파일 경로 (예: 'scripts/triggerscript/main.lua')
 */
export async function updateSettingsYamlPaths(
  folderName: string,
  bundledPath: string,
  originalPath: string
): Promise<void> {
  try {
    let settingsYamlContent = await loadSettingsYaml(folderName);
    
    if (!settingsYamlContent) {
      console.warn('[updateSettingsYamlPaths] settings.yaml not found');
      return;
    }

    // Document 객체로 파싱 (주석 보존)
    const doc = parseDocument(settingsYamlContent);
    const settings = doc.toJS() as any;

    if (settings.__path === originalPath) return;

    // 경로 매핑 추가
    settings.__path = originalPath;

    // Document 객체를 직접 업데이트 (주석 유지)
    doc.set('__path', settings.__path);

    // toString()으로 변환하면 주석이 보존됨
    const updatedYaml = doc.toString();
    await saveToFile(folderName, '.metadata/settings.yaml', updatedYaml);

    // console.log(`[updateSettingsYamlPaths] Updated path mapping: ${bundledPath} -> ${originalPath}`);
  } catch (error) {
    console.error('[updateSettingsYamlPaths] Failed to update settings.yaml:', error);
    throw error;
  }
}

async function initializeFolder(folderName: string, json: MockCharacterDB) {
  const defaults = createMockCharacter();
  for (const key of ensureMissingFields(json, defaults)) {
    await saveCharacterJson(folderName, '/' + key, defaults[key]);
  }
  await ensureSyncJson(folderName);
  return ensureSettingsYaml(folderName, json.triggerscript);
}

async function readTriggerSettings(folderName: string, triggers: triggerscript[]) {
  const yaml = await loadSettingsYaml(folderName);
  const settings = yaml ? parseSettingsYaml(yaml) : undefined;
  return {
    triggerVersion: settings?.triggerversion ?? detectTriggerVersion(triggers),
    useluabundle: settings?.useluabundle ?? false
  };
}

export async function validateFileContent(folderName: string, json: MockCharacterDB, sourceMap: SourceMap, initial = false) {
  if (json.triggerscript != null && !Array.isArray(json.triggerscript)) {
    throw new Error((sourceMap['/triggerscript'] ?? 'character.json') + ': expected triggerscript array');
  }
  const { triggerVersion, useluabundle } = initial
    ? await initializeFolder(folderName, json)
    : await readTriggerSettings(folderName, json.triggerscript ?? []);
  const { modified, triggerscript } = normalizeTriggerScript(json.triggerscript ?? [], triggerVersion);
  json.triggerscript = triggerscript;
  if (useluabundle && triggerVersion === 'lua') {
    const bundle = await computeLuaBundle(folderName, triggerscript, sourceMap, initial);
    if (bundle) {
      const effect = triggerscript[bundle.index].effect[0];
      if (effect.type === 'triggerlua') effect.code = bundle.code;
      if (initial) await persistLuaBundle(folderName, triggerscript, sourceMap, bundle.index, bundle.original);
      return;
    }
  }
  if (initial && modified) await saveCharacterData(folderName, '/triggerscript', triggerscript, sourceMap);
}

async function persistLuaBundle(folderName: string, triggers: any[], sourceMap: SourceMap, index: number, original: string) {
  const path = '.metadata/build/main.lua';
  const code = triggers[index].effect[0].code;
  const previous = await readFile(folderName, path);
  if (previous !== code) await saveToFile(folderName, path, code);
  if (original) await updateSettingsYamlPaths(folderName, path, original);
  const pointer = '/triggerscript/' + index + '/effect/0/code';
  if (sourceMap[pointer] !== path) {
    const stored = cloneDeep(triggers);
    stored[index].effect[0].code = createRef(path);
    await saveCharacterData(folderName, '/triggerscript', stored, sourceMap);
    sourceMap[pointer] = path;
  }
}

async function computeLuaBundle(
  folderName: string,
  normalizedTriggerScript: any[],
  sourceMap: SourceMap,
  enableCache: boolean
) {
  try {
    console.log('[processLuaBundle] Processing Lua bundle...');
    const bundler = new LuaBundler();
    await bundler.initialize();

    // triggerscript에서 triggerlua 타입의 코드 파일 경로 찾기
    const luaFilesToBundle: Array<{ triggerIndex: number; sourcePath: string; code: string; }> = [];

    for (let i = 0; i < normalizedTriggerScript.length; i++) {
      const trigger = normalizedTriggerScript[i];
      if (trigger.effect?.[0]?.type === 'triggerlua') {
        const code = trigger.effect[0].code;

        // sourceMap에서 이 trigger의 원본 파일 경로 찾기
        const triggerPointer = `/triggerscript/${i}/effect/0/code`;
        const sourcePath = sourceMap[triggerPointer];

        if (sourcePath && sourcePath.endsWith('.lua')) {
          // 외부 .lua 파일을 참조하는 경우
          console.log(`[processLuaBundle] Found lua file reference: ${sourcePath}`);
          luaFilesToBundle.push({
            triggerIndex: i,
            sourcePath: sourcePath,
            code: typeof code === 'string' ? code : ''
          });
        } else if (typeof code === 'string') {
          // 인라인 코드인 경우
          luaFilesToBundle.push({
            triggerIndex: i,
            sourcePath: '',
            code: code
          });
        }
      }
    }

    if (luaFilesToBundle.length > 0) {
      // 메인 파일의 코드 (첫 번째 lua 파일)
      const mainLuaFile = luaFilesToBundle[0];

      // .metadata 폴더의 파일인 경우 원본 경로를 settings.yaml에서 찾아서 사용
      let actualSourcePath = mainLuaFile.sourcePath;
      let mainCode = mainLuaFile.code;
      
      if (mainLuaFile.sourcePath && mainLuaFile.sourcePath.includes('.metadata/')) {
        console.log('[processLuaBundle] Bundled file detected, loading original path from settings.yaml');
        
        try {
          const settingsYamlContent = await loadSettingsYaml(folderName);
          if (settingsYamlContent) {
            const settings = parseSettingsYaml(settingsYamlContent);

            if (settings.triggerversion !== 'lua') {
              console.warn('[processLuaBundle] triggerversion is not lua, skipping rebundle');
              return;
            }
            
            let originalPath: string;

            // __path에서 원본 경로 찾기
            if (!settings.__path) {
              originalPath = "";
            } else {
              originalPath = settings.__path;
            }
            
            if (originalPath) {
              actualSourcePath = originalPath;
              // console.log(`[processLuaBundle] Using original path from __path: ${originalPath}`);
              
              // 원본 파일을 다시 로드
              const timestamp = Date.now();
              const originalUrl = `/api/save/${folderName}/file/${originalPath}?t=${timestamp}`;
              const response = await fetch(originalUrl);
              
              if (response.ok) {
                mainCode = await response.text();
                // console.log(`[processLuaBundle] Loaded original file: ${originalPath}`);
              } else {
                throw new Error(originalPath + ': HTTP ' + response.status);
              }
            } else {
              console.warn('[processLuaBundle] Original path not found in __path, skipping rebundle');
              return;
            }
          }
        } catch (error) {
          throw new Error('.metadata/settings.yaml: ' + String(error));
        }
      }

      // 같은 디렉토리의 다른 lua 파일들을 커스텀 모듈로 수집
      const customModules: Record<string, string> = {};

      if (actualSourcePath) {
        // 메인 파일의 디렉토리 경로 (원본 경로 기준)
        const mainDir = actualSourcePath.substring(0, actualSourcePath.lastIndexOf('/'));

        // mainCode에서 require 호출 찾기
        // Lua의 require는 require('name'), require("name"), require "name" 형태만 유효
        const requirePattern = /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
        let match;

        while ((match = requirePattern.exec(mainCode)) !== null) {
          const moduleName = match[1];

          // 표준 모듈(json 등)이 아닌 경우에만 로컬 파일로 간주
          if (moduleName !== 'json' && !moduleName.startsWith('src/') && !moduleName.includes('.')) {
            const modulePath = mainDir ? `${mainDir}/${moduleName}.lua` : `${moduleName}.lua`;

            try {
              // 모듈 파일 로드
              const timestamp = Date.now();
              const moduleUrl = `/api/save/${folderName}/file/${modulePath}?t=${timestamp}`;
              const response = await fetch(moduleUrl);

              if (response.ok) {
                const moduleCode = await response.text();
                customModules[moduleName] = moduleCode;
                // console.log(`[processLuaBundle] Loaded custom module: ${moduleName} from ${modulePath}`);
              } else {
                console.warn(`[processLuaBundle] Module file not found: ${modulePath}`);
              }
            } catch (error) {
              console.warn(`[processLuaBundle] Failed to load module ${moduleName}:`, error);
            }
          }
        }
      } else {
        console.warn('[processLuaBundle] No source path found, using inline code');
      }

      // settings.yaml에서 excludeModules 읽기 (없으면 기본값 ['json'] 사용)
      let excludeModules: string[] = ['json'];  // 기본값: wasmoon에서 자동 제공되는 표준 모듈
      try {
        const settingsYamlContent = await loadSettingsYaml(folderName);
        if (settingsYamlContent) {
          const settings = parseSettingsYaml(settingsYamlContent);
          if (Array.isArray(settings.excludeModules)) {
            excludeModules = settings.excludeModules;
          }
        }
      } catch (error) {
        console.warn('[processLuaBundle] Failed to read excludeModules from settings.yaml, using default');
      }

      // 번들링 수행
      if (actualSourcePath) {
        const mainDir = getLuaDir(actualSourcePath);
        Object.assign(
          customModules,
          await collectLuaModules(folderName, mainDir, mainCode, excludeModules)
        );
      }

      const bundleResult = await bundler.bundle({
        code: mainCode,
        customModules: customModules,
        enableCache,
        excludeModules: excludeModules
      });

      return { index: mainLuaFile.triggerIndex, code: bundleResult.bundled, original: actualSourcePath };
    }
  } catch (error) {
    throw new Error('Lua bundle (' + folderName + '): ' + String(error));
  }
}

/**
 * characterFormatUpdate를 적용하고 변경된 데이터를 폴더에 저장
 * @param folderName 저장할 폴더명
 * @param character 캐릭터 데이터
 * @param sourceMap 소스 맵
 * @returns 업데이트 적용 여부
 */
export async function applyFormatUpdateToFolder(
  folderName: string,
  character: character,
  sourceMap: SourceMap
): Promise<boolean> {
  try {
    // characterFormatUpdate import
    const { characterFormatUpdate } = await import('../characters');
    
    // 업데이트 전 복사본
    const before = cloneDeep(character);
    
    // characterFormatUpdate 적용
    const updated = characterFormatUpdate(character);

    if (updated.type === 'group') {
      return false; // 그룹 캐릭터는 처리하지 않음
    }
    
    // 변경 감지 (fast-json-patch 사용)
    const patches = compare(before, updated);
    
    if (patches.length === 0) {
      // console.log('[applyFormatUpdateToFolder] No changes detected');
      return false;
    }
    
    // console.log(`[applyFormatUpdateToFolder] Detected ${patches.length} change(s):`);
    patches.forEach((patch, idx) => {
      // console.log(`  [${idx + 1}] ${patch.op} at ${patch.path}`);
    });
    
    // 변경된 데이터를 파일에 저장
    await overwriteAllToFiles(folderName, updated, sourceMap);
    
    // console.log('[applyFormatUpdateToFolder] Format update applied and saved to files');
    return true;
  } catch (error) {
    console.error('[applyFormatUpdateToFolder] Failed to apply format update:', error);
    return false;
  }
}
