import { readFile, realpath, stat } from 'node:fs/promises'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { characterSchema, validateDocument } from './validateDocument.mjs'
import sync from './sync.schema.json' with { type: 'json' }
import { parseFolderSettings, validateMetadata } from './folderSettings.mjs'

export async function validateFolder(folder) {
    const root = await realpath(folder)
    const cache = new Map()
    const stack = new Set()
    const show = path => relative(root, path).split(sep).join('/')
    function checkPath(path) {
        const rel = relative(root, path)
        if (isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep)) throw new Error('path leaves character folder')
    }

    async function load(path, rule, origin) {
        let file
        try {
            checkPath(path)
            file = await realpath(path)
            checkPath(file)
            if (!cache.has(file)) {
                if (!(await stat(file)).isFile()) throw new Error('expected a regular file')
                const text = await readFile(file, 'utf8')
                cache.set(file, file.toLowerCase().endsWith('.json') ? JSON.parse(text) : text)
            }
        } catch (error) {
            throw new Error(origin + show(path) + ': ' + error.message)
        }
        if (stack.has(file)) throw new Error(origin + 'circular reference to ' + show(file))
        stack.add(file)
        try {
            await validateDocument(cache.get(file), show(file), rule, async (ref, field, location) => {
                const base = ref.startsWith('./') || ref.startsWith('../') ? dirname(file) : root
                await load(resolve(base, ref), field, location)
            })
        } finally {
            stack.delete(file)
        }
    }

    await load(resolve(root, 'character.json'), characterSchema, '')
    for (const name of ['settings.yaml', 'sync.json']) {
        const relativePath = '.metadata/' + name
        let content
        try {
            const path = await realpath(resolve(root, relativePath))
            checkPath(path)
            if (!(await stat(path)).isFile()) throw new Error(relativePath + ': expected a regular file')
            content = await readFile(path, 'utf8')
        } catch (error) {
            if (error.code === 'ENOENT') continue
            throw error
        }
        if (name === 'settings.yaml') {
            parseFolderSettings(content)
        } else {
            let data
            try {
                data = JSON.parse(content)
            } catch (error) {
                throw new Error(relativePath + ': ' + error.message)
            }
            validateMetadata(data, sync, relativePath + '#')
        }
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const folder = process.argv[2]
    if (process.argv.length !== 3 || folder === '--help') {
        console.log('Usage: pnpm bot:validate <character-folder>')
        process.exitCode = folder === '--help' ? 0 : 2
    } else {
        try {
            await validateFolder(folder)
            console.log('OK ' + folder)
        } catch (error) {
            console.error(error.message)
            process.exitCode = 1
        }
    }
}
