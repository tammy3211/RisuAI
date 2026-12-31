import { cloneDeep } from 'lodash'
import type { SourceMap } from './MockCharParser'
import type { character } from '../storage/database.svelte'

export type FileVersions = Record<string, string>
export type SourceIndex = Map<string, Set<string>>

export function indexSources(map: SourceMap): SourceIndex {
    const index: SourceIndex = new Map()
    for (const [pointer, raw] of Object.entries(map)) {
        const parts: string[] = []
        for (const part of raw.replaceAll('\\', '/').split('/')) {
            if (part === '..') {
                if (!parts.length) break
                parts.pop()
            } else if (part && part !== '.') parts.push(part)
        }
        const path = parts.join('/')
        if (!path) continue
        if (!index.has(path)) index.set(path, new Set())
        index.get(path).add(pointer)
    }
    return index
}

// Only patch plain text leaves whose runtime representation matches disk.
// Script normalization and JSON/wrapper changes require a full parse.
const textFields = new Set(['desc', 'firstMessage', 'exampleMessage', 'personality', 'scenario',
    'systemPrompt', 'creatorNotes', 'replaceGlobalNote', 'backgroundHTML', 'additionalText'])

function supported(pointer: string) {
    return (pointer.startsWith('/') && textFields.has(pointer.slice(1))) ||
        /^\/(alternateGreetings\/\d+|globalLore\/\d+\/content|customscript\/\d+\/(in|out))$/.test(pointer)
}

export async function readMarkdownChanges(
    folder: string, base: character, index: SourceIndex, before?: FileVersions, after?: FileVersions
) {
    if (!before || !after || Object.keys(before).length !== Object.keys(after).length) return
    const changes: string[] = []
    for (const [file, version] of Object.entries(after)) {
        if (!Object.hasOwn(before, file)) return
        if (before[file] === version) continue
        const pointers = index.get(file)
        if (!file.endsWith('.md') || !pointers || ![...pointers].every(supported)) return
        changes.push(file)
    }
    if (!changes.length) return
    const incoming = { ...base }
    const copied = new Set<string>()
    for (const file of changes) {
        const path = file.split('/').map(encodeURIComponent).join('/')
        const response = await fetch('/api/save/' + encodeURIComponent(folder) + '/file/' + path, { cache: 'no-store' })
        if (!response.ok) throw new Error(file + ': HTTP ' + response.status)
        const text = await response.text()
        for (const pointer of index.get(file)) {
            const parts = pointer.slice(1).split('/')
            const key = parts[0]
            if (!copied.has(key)) {
                Reflect.set(incoming, key, cloneDeep(Reflect.get(base, key)))
                copied.add(key)
            }
            let parent: object = incoming
            for (const part of parts.slice(0, -1)) {
                if (!parent || typeof parent !== 'object' || !Object.hasOwn(parent, part)) return
                parent = Reflect.get(parent, part)
            }
            const leaf = parts.at(-1)
            if (!parent || typeof parent !== 'object' || typeof Reflect.get(parent, leaf) !== 'string') return
            Reflect.set(parent, leaf, text)
        }
    }
    return incoming
}
