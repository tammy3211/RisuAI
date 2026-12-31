// @vitest-environment node
import { mkdir, mkdtemp, rm, unlink, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'

it('keeps legacy mtime and detects modifications and deletions below the maximum timestamp', async () => {
    const root = await mkdtemp(join(tmpdir(), 'botmaker-api-'))
    const dir = join(root, 'save', 'sample')
    const markdown = join(dir, 'content', 'desc.md')
    try {
        await mkdir(join(dir, 'content'), { recursive: true })
        await writeFile(markdown, 'before')
        await writeFile(join(dir, 'character.json'), '{}')
        const future = new Date(Date.now() + 60000)
        await utimes(join(dir, 'character.json'), future, future)
        const cwd = vi.spyOn(process, 'cwd').mockReturnValue(root)
        const { createSaveApiHandler } = await import('./saveApi')
        cwd.mockRestore()
        const handler = createSaveApiHandler()
        async function query(search = '') {
            const req = { method: 'GET', url: '/api/save/sample/mtime' + search }
            let result
            const res = { setHeader: vi.fn(), end: (body: string) => { result = JSON.parse(body) } }
            await handler(req as any, res as any, vi.fn())
            return result
        }
        const initial = await query('?files=1')
        expect(initial.files['content/desc.md']).toBeDefined()
        expect(await query()).toEqual({ mtime: initial.mtime })
        expect(await query('?files=1&since=' + initial.version)).toEqual({ mtime: initial.mtime, version: initial.version })
        await writeFile(markdown, 'updated content')
        const updated = await query('?files=1&since=' + initial.version)
        expect(updated.mtime).toBe(initial.mtime)
        expect(updated.version).not.toEqual(initial.version)
        await unlink(markdown)
        const deleted = await query('?files=1&since=' + updated.version)
        expect(deleted.files).toEqual({ 'character.json': initial.files['character.json'] })
    } finally {
        vi.restoreAllMocks()
        await rm(root, { recursive: true, force: true })
    }
})
