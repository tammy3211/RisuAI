import { get, writable } from 'svelte/store'
import { cloneDeep, isEqual } from 'lodash'
import { compare } from 'fast-json-patch'
import { v4 as uuid } from 'uuid'
import type { character } from '../storage/database.svelte'
import { DBState, selectedCharID } from '../stores.svelte'
import { characterFormatUpdate } from '../characters'
import { parseBotJson, type SourceMap } from './MockCharParser'
import { saveChangesToFiles } from './SaveCharacterFileManager'
import { registerFolder, unregisterFolder } from './folderRegistry'
import { isCharacterKey } from './MockCharacterDB.svelte'
import { reorderDefinition } from './SaveFolderFileManager'
import { copyField, mergeDefinition, reorderedIndexes, stableIds } from './hotReload'
import { indexSources, readMarkdownChanges, type FileVersions, type SourceIndex } from './sourceIndex'

interface Revision {
    version: string
    files?: FileVersions
}

interface Session {
    conflicts: Set<string>
    folderName: string
    previous: character
    pending?: character
    sourceMap: SourceMap
    index: SourceIndex
    revision: Revision
    observed?: string
    busy: boolean
    approved: Map<string, unknown>
    manual?: boolean
    error?: string
}

const sessions = new Map<string, Session>()
const opening = new Map<string, Promise<number>>()
let timer: ReturnType<typeof setInterval> | undefined

async function readRevision(folder: string, known?: Revision): Promise<Revision> {
    const url = '/api/save/' + encodeURIComponent(folder) + '/mtime?files=1&since=' + encodeURIComponent(known?.version ?? '')
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) throw new Error('Cannot check folder: ' + folder)
    const { version, mtime, files } = await res.json()
    if (known && known.version === version) return known
    return { version: version ?? String(mtime), files }
}

function setSources(session: Session, map: SourceMap) {
    if (isEqual(map, session.sourceMap)) return
    session.sourceMap = map
    session.index = indexSources(map)
}

async function load(folder: string, reload = false) {
    const result = await parseBotJson(folder, { mode: reload ? 'reload' : 'initial' })
    if (result.error) throw new Error(result.message ?? 'Cannot load folder: ' + folder)
    // Formatting synthesizes the current time for absent creation dates.
    // Never treat that timestamp as an edit from disk.
    const missingDate = result.character.creation_date == null
    const char = characterFormatUpdate(result.character)
    if (char.type === 'group') throw new Error('Unsupported group: ' + folder)
    if (reload && missingDate) delete char.creation_date
    return { char, sourceMap: result.sourceMap }
}

function indexOf(id: string) {
    return DBState.db.characters.findIndex(char => char.chaId === id)
}

async function open(folderName: string) {
    for (const [id, session] of sessions) {
        if (session.folderName !== folderName) continue
        const index = indexOf(id)
        if (index >= 0) return index
        close(id)
    }
    const { char, sourceMap } = await load(folderName)
    const revision = await readRevision(folderName)
    // A copied project or an older DB snapshot may already own this ID.
    // Keep both intact and assign only the runtime instance a fresh ID.
    if (indexOf(char.chaId) >= 0) char.chaId = uuid()
    const id = char.chaId
    sessions.set(id, { conflicts: new Set(), approved: new Map(), folderName, revision, index: indexSources(sourceMap), sourceMap, previous: cloneDeep(char), busy: false })
    registerFolder(id, folderName)
    const index = DBState.db.characters.push(char) - 1
    timer ??= setInterval(poll, 500)
    return index
}

export function openFolderBot(folderName: string) {
    const existing = opening.get(folderName)
    if (existing) return existing
    const request = open(folderName).finally(() => opening.delete(folderName))
    opening.set(folderName, request)
    return request
}

interface FolderStatus {
    error?: string
    loading: boolean
    conflicts: { key: string, file: unknown }[]
}

export const folderStatus = writable<Record<string, FolderStatus>>({})

function publish(id: string, session: Session) {
    if (sessions.get(id) !== session) return
    const status = {
        error: session.error,
        loading: !!session.manual,
        conflicts: [...session.conflicts].map(key => ({ key, file: Reflect.get(session.previous, key) }))
    }
    if (!isEqual(get(folderStatus)[id], status)) {
        folderStatus.update(all => ({ ...all, [id]: status }))
    }
}

export function reloadFolder(id: string) {
    const session = sessions.get(id)
    if (!session || DBState.db.characters[get(selectedCharID)]?.chaId !== id) return
    session.manual = true
    publish(id, session)
    poll()
}

export function resolveField(id: string, key: string, choice: 'web' | 'file') {
    const session = sessions.get(id)
    const current = DBState.db.characters[get(selectedCharID)]
    if (!session?.conflicts.has(key) || current?.chaId !== id || current.type === 'group') return
    if (choice === 'file') copyField(current, session.previous, key)
    else session.approved.set(key, cloneDeep(Reflect.get(current, key)))
    session.conflicts.delete(key)
    session.pending = undefined
    publish(id, session)
}

function close(id: string) {
    folderStatus.update(all => {
        const next = { ...all }
        delete next[id]
        return next
    })
    sessions.delete(id)
    unregisterFolder(id)
    if (!sessions.size) {
        clearInterval(timer)
        timer = undefined
    }
}

function poll() {
    for (const [id, session] of sessions) {
        if (session.busy) continue
        const index = indexOf(id)
        if (index < 0) {
            close(id)
            continue
        }
        const char = DBState.db.characters[index]
        if (char.type === 'group') continue
        session.busy = true
        const manual = session.manual
        session.manual = false
        sync(session, char, index === get(selectedCharID), manual)
            .then(() => { session.error = undefined })
            .catch(error => {
                session.error = String(error)
                console.error('[BotMaker]', session.folderName, error)
            })
            .finally(() => {
                session.busy = false
                publish(id, session)
            })
    }
}

async function sync(session: Session, current: character, active: boolean, manual = false) {
    const { previous, folderName } = session
    const id = previous.chaId
    function stillCurrent() {
        const index = indexOf(id)
        return sessions.get(id) === session && index >= 0 && DBState.db.characters[index] === current
            && (index === get(selectedCharID)) === active
    }

    if (!active && isEqual(previous, current)) return
    const revision = await readRevision(folderName, session.revision)
    if (!stillCurrent()) return
    if (manual || session.revision.version !== revision.version) {
        if (!manual && session.observed !== revision.version) {
            session.observed = revision.version
            return
        }
        const partial = manual ? undefined : await readMarkdownChanges(
            folderName, previous, session.index, session.revision.files, revision.files
        )
        const { char, sourceMap } = partial ? { char: partial, sourceMap: session.sourceMap } : await load(folderName, true)
        if ((await readRevision(folderName, revision)).version !== revision.version || !stillCurrent()) return
        mergeDefinition(previous, current, char, session.conflicts)
        for (const key of session.conflicts) session.approved.delete(key)
        if (session.conflicts.size) {
            console.warn('[BotMaker] Automatic save paused for conflicting fields', folderName, [...session.conflicts])
        }
        setSources(session, sourceMap)
        session.revision = revision
    }
    session.observed = undefined
    for (const key of session.conflicts) {
        if (isEqual(Reflect.get(previous, key), Reflect.get(current, key))) session.conflicts.delete(key)
    }
    if (isEqual(previous, current)) {
        session.pending = undefined
        return
    }
    if (active && !isEqual(session.pending, current)) {
        session.pending = cloneDeep(current)
        return
    }
    const snapshot = cloneDeep(current)
    // Commit each top-level field only after its writes finish. A failed
    // sibling must not cause successful fields to be saved again.
    const groups = new Map<string, string[]>()
    for (const patch of compare(previous, snapshot)) {
        const key = patch.path.split('/')[1]
        if (session.conflicts.has(key)) continue
        if (!groups.has(key)) groups.set(key, [])
        if (!patch.path.endsWith('/bookVersion')) groups.get(key).push(patch.path + ': ' + patch.op)
    }
    const errors: string[] = []
    for (const [key, changes] of groups) {
        if (!stillCurrent()) break
        const map = { ...session.sourceMap }
        try {
            const value = Reflect.get(snapshot, key)
            const order = isCharacterKey('/' + key) && Array.isArray(value) && reorderedIndexes(
                Reflect.get(previous, key), value, Object.keys(map).some(path => path.startsWith('/' + key + '/'))
            )
            if (order) {
                const base = Reflect.get(previous, key)
                const shifted = order.some((old, i) => old !== i && i < base.length)
                if (shifted && !(stableIds(base) && stableIds(value)) && !isEqual(session.approved.get(key), value)) {
                    session.conflicts.add(key)
                    continue
                }
                if (order.includes(-1) || order.length !== base.length) {
                    await reorderDefinition(folderName, key, order, map, { before: base.length, values: value })
                } else {
                    await reorderDefinition(folderName, key, order, map)
                }
                // The container has committed. Retry only remaining item edits
                // if a referenced file write fails after the move.
                const aligned = order.map((old, i) => old < 0 ? cloneDeep(value[i]) : base[old])
                Reflect.set(previous, key, aligned)
                setSources(session, { ...map })
                const edits = compare({ [key]: aligned }, { [key]: value })
                    .filter(patch => !patch.path.endsWith('/bookVersion'))
                    .map(patch => patch.path + ': ' + patch.op)
                if (edits.length) await saveChangesToFiles(folderName, edits, snapshot, map)
            } else if (changes.length) {
                await saveChangesToFiles(folderName, changes, snapshot, map)
            }
            session.approved.delete(key)
            copyField(previous, snapshot, key)
            setSources(session, map)
        } catch (error) {
            errors.push(key + ': ' + String(error))
        }
    }
    if (errors.length) throw new Error(errors.join('\n'))
    if (!session.conflicts.size) session.pending = undefined
}
