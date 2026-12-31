// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { validateFolder } from './validateFolder.mjs'

let root: string
beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'botmaker-validation-'))
})
afterEach(async () => {
    if (root) await rm(root, { recursive: true, force: true })
})

async function snapshot() {
    const files = await readdir(root, { recursive: true, withFileTypes: true })
    return Promise.all(files.map(async entry => {
        const path = join(entry.parentPath, entry.name)
        return [path, entry.isFile() ? await readFile(path, 'utf8') : null]
    }))
}

it('accepts the shipped template from the CLI', () => {
    const stdout = execFileSync(process.execPath, ['src/ts/BotMaker/validateFolder.mjs', 'public/defaultbot'])
    expect(stdout.toString()).toContain('OK public/defaultbot')
})

it('resolves root and relative paths, shared files, wrappers and inline arrays without writes', async () => {
    await mkdir(join(root, 'scripts'))
    await writeFile(join(root, 'character.json'), JSON.stringify({
        name: 'test', desc: { $ref: 'shared.md' }, globalLore: [], triggerscript: [],
        customscript: { $ref: 'scripts/rules.json' }
    }))
    await writeFile(join(root, 'shared.md'), '')
    await writeFile(join(root, 'scripts/rules.json'), JSON.stringify({
        type: 'regex', data: [{ type: 'editoutput', in: 'x', out: { $ref: '../shared.md' } }]
    }))
    const before = await snapshot()
    await validateFolder(root)
    expect(await snapshot()).toEqual(before)
})

it.each([
    ['{', 'character.json:'],
    ['{"name":"bot","desc":{"$ref":"missing.md"}}', 'character.json#/desc/$ref -> missing.md'],
    ['{"name":"bot","desc":{"$ref":"../outside.md"}}', 'path leaves character folder'],
    ['{"name":"bot","desc":{"$ref":""}}', 'invalid file reference'],
    ['{"name":"bot","globalLore":{"$ref":"character.json"}}', 'circular reference'],
    ['{"name":"bot","customscript":{"$ref":"bad.json"}}', 'bad.json#/data/0/out'],
    ['{"name":"bot","globalLore":{"type":"regex","data":[]}}', 'character.json#/globalLore/type'],
    ['{"name":"bot","triggerscript":[{"type":"start","effect":false}]}', 'character.json#/triggerscript/0/effect'],
    ['{"name":"bot","tags":["a",false]}', 'character.json#/tags/1'],
    ['{"name":"bot","a/b~":{"$ref":"missing.md"}}', 'character.json#/a~1b~0/$ref']
])('reports the source of %s and leaves all files alone', async (content, expected) => {
    await writeFile(join(root, 'character.json'), content)
    await writeFile(join(root, 'bad.json'), '{"type":"regex","data":[{"type":"editoutput","in":"x"}]}')
    const before = await snapshot()
    await expect(validateFolder(root)).rejects.toThrow(expected)
    expect(await snapshot()).toEqual(before)
})

it.each(['triggerversion: v3', 'useluabundle: yes', 'excludeModules: [1]', 'bad: ['])('rejects settings %s', async settings => {
    await writeFile(join(root, 'character.json'), '{"name":"bot"}')
    await mkdir(join(root, '.metadata'))
    await writeFile(join(root, '.metadata/settings.yaml'), settings)
    await expect(validateFolder(root)).rejects.toThrow('.metadata/settings.yaml')
})

it('accepts valid metadata without resolving references inside chat state', async () => {
    await writeFile(join(root, 'character.json'), '{"name":"test"}')
    await mkdir(join(root, '.metadata'))
    await writeFile(join(root, '.metadata/settings.yaml'), 'triggerversion: lua\nuseluabundle: true')
    await writeFile(join(root, '.metadata/sync.json'), JSON.stringify({
        chaId: 'local', type: 'character', chatPage: 0,
        chats: [{ message: [], scriptstate: { $ref: 'not-a-file' } }]
    }))
    const before = await snapshot()
    await validateFolder(root)
    expect(await snapshot()).toEqual(before)
})

it.each([
    ['{', 'sync.json:'],
    ['{}', 'chaId'],
    ['{"chaId":""}', 'sync.json#/chaId'],
    ['{"chaId":"test","chatPage":-1}', 'sync.json#/chatPage'],
    ['{"chaId":"test","chats":[{"message":false}]}', 'sync.json#/chats/0/message']
])('reports invalid session metadata %s', async (content, expected) => {
    await writeFile(join(root, 'character.json'), '{"name":"test"}')
    await mkdir(join(root, '.metadata'))
    await writeFile(join(root, '.metadata/sync.json'), content)
    const before = await snapshot()
    await expect(validateFolder(root)).rejects.toThrow(expected)
    expect(await snapshot()).toEqual(before)
})

it('resolves all bundled schema links locally, including optional fields', async () => {
    const files = (await readdir('src/ts/BotMaker')).filter(name => name.endsWith('.schema.json'))
    const schemas = new Map<string, any>()
    for (const name of files) {
        schemas.set(name, JSON.parse(await readFile(join('src/ts/BotMaker', name), 'utf8')))
    }
    function check(node: any) {
        if (!node || typeof node !== 'object') return
        if (typeof node.$ref === 'string') {
            const [name, fragment] = node.$ref.split('#')
            let target = schemas.get(name)
            for (const part of fragment?.split('/').slice(1) ?? []) target = target?.[part]
            expect(target, node.$ref).toBeDefined()
        }
        Object.values(node).forEach(check)
    }
    for (const rule of schemas.values()) check(rule)
})
