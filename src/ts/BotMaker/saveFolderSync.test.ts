import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DBState, selectedCharID } from '../stores.svelte'
import { databaseForSave, folderFor } from './folderRegistry'
import { get } from 'svelte/store'
import { reorderDefinition } from './SaveFolderFileManager'
import { folderStatus, reloadFolder, resolveField, openFolderBot } from './saveFolderSync'
import { saveChangesToFiles } from './SaveCharacterFileManager'
import type { character } from '../storage/database.svelte'

vi.mock('../stores.svelte', async () => ({
    DBState: { db: { characters: [], characterOrder: [] } },
    selectedCharID: (await import('svelte/store')).writable(-1)
}))
vi.mock('../characters', () => ({ characterFormatUpdate: (char: character) => char }))
vi.mock('./MockCharParser', () => ({
    parseBotJson: async (folder: string) => {
        onParse?.()
        return {
            character: { chaId: folder, name: folder, type: 'character', desc: 'file' + mtime, tags: ['x', 'y'] },
            sourceMap: { '/desc': 'content/desc.md' }
        }
    }
}))
vi.mock('./SaveFolderFileManager', () => ({ reorderDefinition: vi.fn() }))
vi.mock('./SaveCharacterFileManager', () => ({ saveChangesToFiles: vi.fn() }))

let onParse: (() => void) | undefined
let mtime: number
beforeEach(() => {
    vi.useFakeTimers()
    onParse = undefined
    mtime = 1
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ mtime }) }))
    selectedCharID.set(-1)
})

afterEach(async () => {
    DBState.db.characters = []
    await vi.advanceTimersByTimeAsync(500)
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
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

it('merges external description with a local rename before saving', async () => {
    selectedCharID.set(await openFolderBot('A'))
    const char = DBState.db.characters[0] as character
    char.name = 'local'
    mtime++
    await vi.advanceTimersByTimeAsync(2000)
    expect(char).toMatchObject({ name: 'local', desc: 'file2' })
    expect(saveChangesToFiles).toHaveBeenCalledExactlyOnceWith('A', ['/name: replace'],
        expect.objectContaining({ desc: 'file2' }), expect.anything())
})

it('keeps conflicting descriptions out of automatic saves', async () => {
    selectedCharID.set(await openFolderBot('A'))
    const char = DBState.db.characters[0] as character
    char.desc = 'local'
    mtime++
    await vi.advanceTimersByTimeAsync(2500)
    expect(char.desc).toBe('local')
    expect(saveChangesToFiles).not.toHaveBeenCalled()
    char.name = 'renamed'
    await vi.advanceTimersByTimeAsync(1500)
    expect(saveChangesToFiles).toHaveBeenCalledExactlyOnceWith('A', ['/name: replace'], expect.anything(), expect.anything())
})

it('discards a reload if selection changes during parsing and retries on return', async () => {
    selectedCharID.set(await openFolderBot('A'))
    await openFolderBot('B')
    mtime++
    onParse = () => selectedCharID.set(1)
    await vi.advanceTimersByTimeAsync(1000)
    expect(DBState.db.characters[0]).toMatchObject({ desc: 'file1' })
    onParse = undefined
    selectedCharID.set(0)
    await vi.advanceTimersByTimeAsync(1000)
    expect(DBState.db.characters[0]).toMatchObject({ desc: 'file2' })
})

it('retries the same timestamp after parsing fails without replacing the live character', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    selectedCharID.set(await openFolderBot('A'))
    const current = DBState.db.characters[0]
    onParse = () => { throw new Error('invalid character.json') }
    mtime++
    await vi.advanceTimersByTimeAsync(1000)
    expect(current).toMatchObject({ desc: 'file1' })
    onParse = undefined
    await vi.advanceTimersByTimeAsync(1000)
    expect(DBState.db.characters[0]).toBe(current)
    expect(current).toMatchObject({ desc: 'file2' })
    expect(saveChangesToFiles).not.toHaveBeenCalled()
})

it.each(['web', 'file'] as const)('resolves conflicts using the %s version', async choice => {
    selectedCharID.set(await openFolderBot('A'))
    const current = DBState.db.characters[0] as character
    current.desc = 'edited'
    mtime++
    reloadFolder('A')
    await vi.advanceTimersByTimeAsync(10)
    expect(get(folderStatus).A.conflicts).toEqual([{ key: 'desc', file: 'file2' }])
    resolveField('A', 'desc', choice)
    await vi.advanceTimersByTimeAsync(1500)
    expect(current.desc).toBe(choice === 'web' ? 'edited' : 'file2')
    expect(saveChangesToFiles).toHaveBeenCalledTimes(choice === 'web' ? 1 : 0)
    expect(get(folderStatus).A.conflicts).toEqual([])
})

it('requires confirmation before moving array entries without stable IDs', async () => {
    selectedCharID.set(await openFolderBot('A'))
    const current = DBState.db.characters[0] as character
    current.tags.reverse()
    await vi.advanceTimersByTimeAsync(1500)
    expect(get(folderStatus).A.conflicts[0].key).toBe('tags')
    expect(reorderDefinition).not.toHaveBeenCalled()
    resolveField('A', 'tags', 'web')
    await vi.advanceTimersByTimeAsync(1500)
    expect(reorderDefinition).toHaveBeenCalledExactlyOnceWith('A', 'tags', [1, 0], expect.anything())
})

it('retries a failed field without rewriting the successful sibling', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    selectedCharID.set(await openFolderBot('A'))
    const current = DBState.db.characters[0] as character
    current.desc = 'edited'
    current.name = 'renamed'
    vi.mocked(saveChangesToFiles).mockRejectedValueOnce(new Error('write failed'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(get(folderStatus).A.error).toContain('write failed')
    await vi.advanceTimersByTimeAsync(1500)
    const calls = vi.mocked(saveChangesToFiles).mock.calls
    expect(calls).toHaveLength(3)
    expect(calls[2][1]).toEqual(calls[0][1])
    expect(get(folderStatus).A.error).toBeUndefined()
})

it('does not write again when the folder timestamp reflects its own save', async () => {
    selectedCharID.set(await openFolderBot('A'))
    const current = DBState.db.characters[0] as character
    current.desc = 'file2'
    vi.mocked(saveChangesToFiles).mockImplementationOnce(async () => { mtime++ })
    await vi.advanceTimersByTimeAsync(4000)
    expect(saveChangesToFiles).toHaveBeenCalledTimes(1)
    expect(current.desc).toBe('file2')
    expect(get(folderStatus).A.conflicts).toEqual([])
})

it('checks edits made while a reload is in progress', async () => {
    selectedCharID.set(await openFolderBot('A'))
    const current = DBState.db.characters[0] as character
    onParse = () => { current.desc = 'typed during reload' }
    mtime++
    await vi.advanceTimersByTimeAsync(2000)
    expect(current.desc).toBe('typed during reload')
    expect(get(folderStatus).A.conflicts[0].file).toBe('file2')
    expect(saveChangesToFiles).not.toHaveBeenCalled()
})

it('pauses a mixed move and edit, then saves the edit against the new position', async () => {
    selectedCharID.set(await openFolderBot('A'))
    const current = DBState.db.characters[0] as character
    current.tags = ['y', 'edited']
    await vi.advanceTimersByTimeAsync(1500)
    expect(saveChangesToFiles).not.toHaveBeenCalled()
    expect(get(folderStatus).A.conflicts[0].key).toBe('tags')
    resolveField('A', 'tags', 'web')
    await vi.advanceTimersByTimeAsync(1500)
    expect(reorderDefinition).toHaveBeenCalledExactlyOnceWith('A', 'tags', [1, 0], expect.anything())
    expect(saveChangesToFiles).toHaveBeenCalledExactlyOnceWith('A', ['/tags/1: replace'], expect.anything(), expect.anything())
})

it('uses the index when a Markdown file changes without moving the maximum mtime', async () => {
    let version = 'one'
    const reads: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
        if (url.includes('/mtime')) return Response.json({
            mtime, version, files: url.endsWith('since=' + version) ? undefined : { 'content/desc.md': version }
        })
        reads.push(url)
        return new Response('changed')
    })
    selectedCharID.set(await openFolderBot('A'))
    const current = DBState.db.characters[0] as character
    onParse = vi.fn()
    version = 'two'
    await vi.advanceTimersByTimeAsync(2000)
    expect(current.desc).toBe('changed')
    expect(reads).toEqual(['/api/save/A/file/content/desc.md'])
    expect(onParse).not.toHaveBeenCalled()
    expect(saveChangesToFiles).not.toHaveBeenCalled()
    reloadFolder('A')
    await vi.advanceTimersByTimeAsync(10)
    expect(onParse).toHaveBeenCalledOnce()
})

it('discards a Markdown read when another revision arrives mid-request', async () => {
    let version = 'first'
    vi.stubGlobal('fetch', async (url: string) => {
        if (url.includes('/mtime')) return Response.json({ mtime, version, files: { 'content/desc.md': version } })
        const text = version
        version = 'latest'
        return new Response(text)
    })
    selectedCharID.set(await openFolderBot('A'))
    const current = DBState.db.characters[0] as character
    version = 'intermediate'
    await vi.advanceTimersByTimeAsync(1000)
    expect(current.desc).toBe('file1')
    await vi.advanceTimersByTimeAsync(1000)
    expect(current.desc).toBe('latest')
    expect(saveChangesToFiles).not.toHaveBeenCalled()
})

it('retains the index and live definition on a failed Markdown read and retries', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let version = 'first'
    let fail = true
    vi.stubGlobal('fetch', async (url: string) => {
        if (url.includes('/mtime')) return Response.json({ mtime, version, files: { 'content/desc.md': version } })
        return fail ? new Response('', { status: 503 }) : new Response('retry')
    })
    selectedCharID.set(await openFolderBot('A'))
    const current = DBState.db.characters[0] as character
    version = 'next'
    await vi.advanceTimersByTimeAsync(1000)
    expect(current.desc).toBe('file1')
    expect(get(folderStatus).A.error).toContain('content/desc.md')
    fail = false
    await vi.advanceTimersByTimeAsync(500)
    expect(current.desc).toBe('retry')
    expect(get(folderStatus).A.error).toBeUndefined()
})
