import { expect, it } from 'vitest'
import { cloneDeep } from 'lodash'
import type { character } from '../storage/database.svelte'
import { mergeDefinition } from './hotReload'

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
