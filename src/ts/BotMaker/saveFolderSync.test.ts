import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DBState, selectedCharID } from '../stores.svelte'
import { databaseForSave, folderFor } from './folderRegistry'
import { openFolderBot } from './saveFolderSync'
import { saveChangesToFiles } from './SaveCharacterFileManager'
import type { character } from '../storage/database.svelte'

vi.mock('../stores.svelte', async () => ({
    DBState: { db: { characters: [], characterOrder: [] } },
    selectedCharID: (await import('svelte/store')).writable(-1)
}))
vi.mock('../characters', () => ({ characterFormatUpdate: (char: character) => char }))
vi.mock('./MockCharParser', () => ({
    parseBotJson: async (folder: string) => ({
        character: { chaId: folder, name: folder, type: 'character', desc: 'file' + mtime },
        sourceMap: { '/desc': 'content/desc.md' }
    })
}))
vi.mock('./SaveCharacterFileManager', () => ({ saveChangesToFiles: vi.fn() }))

let mtime: number
beforeEach(() => {
    vi.useFakeTimers()
    mtime = 1
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ mtime }) }))
    selectedCharID.set(-1)
})

afterEach(async () => {
    DBState.db.characters = []
    await vi.advanceTimersByTimeAsync(500)
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
})

it('keeps index zero, reuses open projects and isolates writes after a reorder and switch', async () => {
    const db = DBState.db
    db.characters.push({ chaId: 'normal', type: 'character' } as character)
    expect(await Promise.all([openFolderBot('A'), openFolderBot('A')])).toEqual([1, 1])
    expect(await openFolderBot('B')).toBe(2)
    expect(await openFolderBot('A')).toBe(1)
    selectedCharID.set(1)
    const first = db.characters[1] as character
    first.desc = 'edited'
    await vi.advanceTimersByTimeAsync(500)
    db.characters.reverse()
    selectedCharID.set(0)
    await vi.advanceTimersByTimeAsync(500)
    expect(saveChangesToFiles).toHaveBeenCalledExactlyOnceWith('A', ['/desc: replace'],
        expect.objectContaining({ desc: 'edited' }), { '/desc': 'content/desc.md' })
    expect(folderFor(db.characters[0])).toBe('B')
    expect(databaseForSave(db).characters.map(c => c.chaId)).toEqual(['normal'])
    expect(db.characters).toHaveLength(3)
})

it('handles an empty DB and reloads external edits by ID even after indexes change', async () => {
    expect(await openFolderBot('A')).toBe(0)
    await openFolderBot('B')
    DBState.db.characters.reverse()
    selectedCharID.set(1)
    mtime++
    await vi.advanceTimersByTimeAsync(1000)
    expect(DBState.db.characters.map(c => c.chaId)).toEqual(['B', 'A'])
    expect(DBState.db.characters[1]).toMatchObject({ desc: 'file2' })
    expect(DBState.db.characters[0]).toMatchObject({ desc: 'file1' })
    expect(databaseForSave(DBState.db).characters).toEqual([])
})

it('leaves an existing DB character with a matching ID untouched', async () => {
    DBState.db.characters.push({ chaId: 'A', type: 'character' } as character)
    const index = await openFolderBot('A')
    expect(index).toBe(1)
    expect(DBState.db.characters[index].chaId).not.toBe('A')
    expect(folderFor(DBState.db.characters[0])).toBeUndefined()
    expect(databaseForSave(DBState.db).characters).toEqual([{ chaId: 'A', type: 'character' }])
})
