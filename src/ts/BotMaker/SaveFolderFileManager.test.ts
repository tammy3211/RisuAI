import { afterEach, expect, it, vi } from 'vitest'
import { reorderDefinition, saveCharacterData, saveToSyncJson } from './SaveFolderFileManager'

vi.mock('../parser/parser.svelte', () => ({ hasher: vi.fn() }))
afterEach(() => vi.unstubAllGlobals())

it('moves raw references and updates the source map for later edits', async () => {
    const files = new Map([
        ['lorebook.json', JSON.stringify({ type: 'risu', data: [
            { content: { $ref: 'a.md' } }, { content: { $ref: 'b.md' } }
        ] })]
    ])
    vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
        const file = url.split('/').pop()
        if (options.method === 'POST') files.set(file, String(options.body))
        return new Response(files.get(file))
    })
    const map = { '/globalLore': 'lorebook.json', '/globalLore/0/content': 'a.md', '/globalLore/1/content': 'b.md' }
    await reorderDefinition('test', 'globalLore', [1, 0], map)
    expect(JSON.parse(files.get('lorebook.json')).data.map(item => item.content.$ref)).toEqual(['b.md', 'a.md'])
    await saveCharacterData('test', '/globalLore/0/content', 'updated', map)
    expect(files.get('b.md')).toBe('updated')
    expect(files.has('a.md')).toBe(false)
})

it('does not overwrite invalid sync data when saving a chat', async () => {
    const request = vi.fn(async () => new Response('{'))
    vi.stubGlobal('fetch', request)
    await expect(saveToSyncJson('test', 'chatPage', 1)).rejects.toThrow('sync.json')
    expect(request).toHaveBeenCalledTimes(1)
})

it('keeps empty text distinct from removing its reference', async () => {
    const map = { '/desc': 'desc.md' }
    const files = new Map([['character.json', JSON.stringify({ desc: { $ref: 'desc.md' } })]])
    vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
        const file = url.split('/').pop()
        if (options.method === 'POST') files.set(file, String(options.body))
        return new Response(files.get(file))
    })
    await saveCharacterData('test', '/desc', '', map)
    expect(files.get('desc.md')).toBe('')
    expect(map['/desc']).toBe('desc.md')
    await saveCharacterData('test', '/desc', undefined, map)
    expect(JSON.parse(files.get('character.json'))).toEqual({})
    expect(map).toEqual({})
    expect(files.get('desc.md')).toBe('')
})
