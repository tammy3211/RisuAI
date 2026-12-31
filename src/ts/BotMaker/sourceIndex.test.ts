import { afterEach, expect, it, vi } from 'vitest'
import { indexSources, readMarkdownChanges } from './sourceIndex'
import type { character } from '../storage/database.svelte'

afterEach(() => vi.unstubAllGlobals())

it('reads a shared file once and patches only the referenced leaves', async () => {
    const index = indexSources({
        '/desc': './content/a.md',
        '/globalLore/0/content': 'content/sub/../a.md',
        '/firstMessage': 'b.md'
    })
    const base = { desc: 'before', globalLore: [{ content: 'before' }], firstMessage: 'unrelated' } as character
    const request = vi.fn(async () => new Response('after'))
    vi.stubGlobal('fetch', request)
    const incoming = await readMarkdownChanges('A', base, index,
        { 'content/a.md': '1', 'b.md': '1' }, { 'content/a.md': '2', 'b.md': '1' })
    expect(request).toHaveBeenCalledExactlyOnceWith('/api/save/A/file/content/a.md', { cache: 'no-store' })
    expect(incoming).toEqual({ desc: 'after', globalLore: [{ content: 'after' }], firstMessage: 'unrelated' })
    expect(base.globalLore[0].content).toBe('before')
})

it('requires full parsing when a file disappears, is unknown or changes structure', async () => {
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    for (const path of ['missing.md', 'character.json', 'triggers.md']) {
        const index = indexSources({ '/triggerscript/0/effect/0/code': 'triggers.md' })
        const before = { [path]: '1' }
        for (const after of [{}, { [path]: '2' }]) {
            expect(await readMarkdownChanges('A', {} as character, index, before, after)).toBeUndefined()
        }
    }
    expect(request).not.toHaveBeenCalled()
})
