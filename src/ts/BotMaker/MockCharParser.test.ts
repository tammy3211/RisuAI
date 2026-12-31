import { afterEach, expect, it, vi } from 'vitest'
import { parseBotJson } from './MockCharParser'

vi.mock('../characters', () => ({ createBlankChar: () => ({}) }))
vi.mock('../parser/parser.svelte', () => ({ hasher: vi.fn() }))
vi.mock('./luabundle', () => ({
    LuaBundler: class {
        async initialize() {}
        async bundle({ code }: { code: string }) { return { bundled: 'bundle ' + code } }
    }
}))

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

it.each(['reload', 'validate'] as const)('only reads definition files during %s', async mode => {
    const request = vi.fn(async (url: string, _options?: RequestInit) => {
        if (url.includes('character.json')) return Response.json({ name: 'test', desc: { $ref: 'content/desc.md' } })
        if (url.includes('desc.md')) return new Response('updated')
        return new Response('', { status: 404 })
    })
    vi.stubGlobal('fetch', request)
    const result = await parseBotJson('test', { mode })
    expect(result.error).toBeUndefined()
    expect(result.character.desc).toBe('updated')
    expect(result.sourceMap['/desc']).toBe('content/desc.md')
    for (const [url, options] of request.mock.calls) {
        expect(url).not.toContain('sync.json')
        expect(options?.method ?? 'GET').toBe('GET')
    }
})

it.each(['character.json', 'missing.md'])('reports the failing path for %s', async path => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', async (url: string) => {
        if (path === 'character.json') return new Response('{')
        if (url.includes('character.json')) return Response.json({ desc: { $ref: path } })
        return new Response('', { status: 404 })
    })
    const result = await parseBotJson('test', { mode: 'reload' })
    expect(result.error).toBe(true)
    expect(result.message).toContain(path)
})

it.each(['reload', 'validate'] as const)('computes Lua bundles without persisting during %s', async mode => {
    const request = vi.fn(async (url: string, _options?: RequestInit) => {
        if (url.includes('character.json')) return Response.json({
            name: 'test',
            triggerscript: [{ type: 'start', effect: [{ type: 'triggerlua', code: { $ref: 'scripts/main.lua' } }] }]
        })
        if (url.includes('settings.yaml')) return new Response('triggerversion: lua\nuseluabundle: true')
        if (url.includes('main.lua')) return new Response('return 42')
        return new Response('', { status: 404 })
    })
    vi.stubGlobal('fetch', request)
    const result = await parseBotJson('test', { mode })
    expect(result.character.triggerscript[0].effect[0]).toMatchObject({ code: 'bundle return 42' })
    expect(request.mock.calls.every(([, options]) => (options?.method ?? 'GET') === 'GET')).toBe(true)
})

it('checks the resolved document against the same field rules as the CLI', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', async () => Response.json({ name: 'test', tags: [false] }))
    const result = await parseBotJson('test', { mode: 'validate' })
    expect(result.message).toContain('character.json#/tags/0')
})

it('stops circular references before another fetch', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const request = vi.fn(async () => Response.json({ name: 'test', desc: { $ref: 'character.json' } }))
    vi.stubGlobal('fetch', request)
    const result = await parseBotJson('test', { mode: 'reload' })
    expect(result.message).toContain('Circular reference')
    expect(request).toHaveBeenCalledTimes(2)
})
