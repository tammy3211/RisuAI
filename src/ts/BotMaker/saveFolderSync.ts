import { get } from 'svelte/store'
import { cloneDeep, isEqual } from 'lodash'
import { compare } from 'fast-json-patch'
import { v4 as uuid } from 'uuid'
import type { character } from '../storage/database.svelte'
import { DBState, selectedCharID } from '../stores.svelte'
import { characterFormatUpdate } from '../characters'
import { parseBotJson, type SourceMap } from './MockCharParser'
import { saveChangesToFiles } from './SaveCharacterFileManager'
import { registerFolder, unregisterFolder } from './folderRegistry'

interface Session {
    folderName: string
    previous: character
    pending?: character
    sourceMap: SourceMap
    mtime: number
    observed?: number
    busy: boolean
}

const sessions = new Map<string, Session>()
const opening = new Map<string, Promise<number>>()
let timer: ReturnType<typeof setInterval> | undefined

async function modificationTime(folder: string): Promise<number> {
    const res = await fetch('/api/save/' + encodeURIComponent(folder) + '/mtime', { cache: 'no-store' })
    if (!res.ok) throw new Error('Cannot check folder: ' + folder)
    return (await res.json()).mtime
}

async function load(folder: string, reload = false) {
    const result = await parseBotJson(folder, { skipFormatUpdate: reload })
    if (result.error) throw new Error('Cannot load folder: ' + folder)
    const char = characterFormatUpdate(result.character)
    if (char.type === 'group') throw new Error('Unsupported group: ' + folder)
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
    const mtime = await modificationTime(folderName)
    // A copied project or an older DB snapshot may already own this ID.
    // Keep both intact and assign only the runtime instance a fresh ID.
    if (indexOf(char.chaId) >= 0) char.chaId = uuid()
    const id = char.chaId
    sessions.set(id, { folderName, mtime, sourceMap, previous: cloneDeep(char), busy: false })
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

function close(id: string) {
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
        sync(session, char, index === get(selectedCharID))
            .catch(error => console.error('[BotMaker]', session.folderName, error))
            .finally(() => { session.busy = false })
    }
}

async function sync(session: Session, current: character, active: boolean) {
    const { previous, folderName } = session
    // Finish pending edits even after switching to a different character.
    if (!isEqual(previous, current)) {
        if (active && !isEqual(session.pending, current)) {
            session.pending = cloneDeep(current)
            return
        }
        const snapshot = cloneDeep(current)
        const changes = compare(previous, snapshot)
            .filter(patch => !patch.path.endsWith('/bookVersion'))
            .map(patch => patch.path + ': ' + patch.op)
        if (changes.length) {
            await saveChangesToFiles(folderName, changes, snapshot, session.sourceMap)
        }
        session.previous = snapshot
        session.pending = undefined
        return
    }
    session.pending = undefined
    if (!active) return

    const mtime = await modificationTime(folderName)
    if (session.mtime === mtime) {
        session.observed = undefined
        return
    }
    // Wait for the same timestamp twice while an agent writes multiple files.
    if (session.observed !== mtime) {
        session.observed = mtime
        return
    }
    const { char, sourceMap } = await load(folderName, true)
    const id = previous.chaId
    const index = indexOf(id)
    if (sessions.get(id) !== session || index < 0 || !isEqual(DBState.db.characters[index], previous)) return
    char.chaId = id
    char.lastInteraction = previous.lastInteraction
    if (!isEqual(previous, char)) {
        session.previous = cloneDeep(char)
        DBState.db.characters[index] = char
    }
    session.sourceMap = sourceMap
    session.mtime = mtime
    session.observed = undefined
}
