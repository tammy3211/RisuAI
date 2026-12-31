import { expect, it } from 'vitest'
import { cloneDeep } from 'lodash'
import type { character } from '../storage/database.svelte'
import { mergeDefinition, reorderedIndexes } from './hotReload'

it('updates definitions in place while keeping live chat data and identity', () => {
    const chats = [{ scriptstate: { score: '7' } }]
    const chatFolders = [{ id: 'one' }]
    const runtime = { chats, chatFolders, chaId: 'active', chatPage: 1, lastInteraction: 123 }
    const current = { ...runtime, desc: 'old', nickname: 'old' } as unknown as character
    mergeDefinition(cloneDeep(current), current, { desc: '', chats: [], chaId: 'other' } as character, new Set())
    expect(current).toMatchObject({ ...runtime, desc: '' })
    expect(current.chats).toBe(chats)
    expect(current.chatFolders).toBe(chatFolders)
    expect(current).not.toHaveProperty('nickname')
})

it('tracks moved entries through edits, insertions and deletions', () => {
    expect(reorderedIndexes(['A', 'B'], ['B', 'A edited'])).toEqual([1, 0])
    expect(reorderedIndexes(['A', 'B'], ['new', 'A', 'B'])).toEqual([-1, 0, 1])
    // Prefer the duplicate still in its original position.
    expect(reorderedIndexes(['A', 'A', 'B'], ['B', 'A'])).toEqual([2, 1])
    expect(reorderedIndexes([{ id: 'a', n: 1 }, { id: 'b', n: 2 }],
        [{ id: 'b', n: 3 }, { id: 'a', n: 4 }])).toEqual([1, 0])
})

it('does not guess which files to overwrite when all referenced text items change', () => {
    expect(reorderedIndexes(['a', 'b'], ['new b', 'new a'], true)).toEqual([-1, -1])
    expect(reorderedIndexes(['a', 'b'], ['b', 'b'], true)).toBeUndefined()
})

it('keeps an external reorder and the concurrent web edit separate', () => {
    const base = { tags: ['a', 'b'] } as character
    const current = { tags: ['a edited', 'b'] } as character
    const conflicts = new Set<string>()
    mergeDefinition(base, current, { tags: ['b', 'a'] } as character, conflicts)
    expect(conflicts.has('tags')).toBe(true)
    expect(base.tags).toEqual(['b', 'a'])
    expect(current.tags).toEqual(['a edited', 'b'])
})
