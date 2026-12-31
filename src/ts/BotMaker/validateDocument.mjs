import schema from './character.schema.json' with { type: 'json' }

import common from './common.schema.json' with { type: 'json' }
import lorebook from './lorebook.schema.json' with { type: 'json' }
import customscript from './customscript.schema.json' with { type: 'json' }
import triggerscript from './triggerscript.schema.json' with { type: 'json' }

export const characterSchema = schema
const documents = new Map([
    ['common.schema.json', common],
    ['lorebook.schema.json', lorebook],
    ['customscript.schema.json', customscript],
    ['triggerscript.schema.json', triggerscript]
])

const kind = value => Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value
const pointerKey = key => key.replaceAll('~', '~0').replaceAll('/', '~1')

// Only the bundled schema is trusted. Schema links are local definitions,
// while a character's $ref is a file path resolved by visit().
function expand(rule) {
    if (!rule) return []
    if (rule.$ref) {
        const [name, key] = rule.$ref.split('#/$defs/')
        const doc = documents.get(name)
        const target = key ? doc?.$defs?.[key] : doc
        if (!target) throw new Error('Unknown bundled schema: ' + rule.$ref)
        return expand(target)
    }
    return rule.anyOf ? rule.anyOf.flatMap(expand) : [rule]
}

export async function validateDocument(data, file, rootRule, follow = undefined) {
    async function visit(value, rule, file, pointer) {
        const location = file + '#' + pointer
        const type = kind(value)
        const choices = expand(rule)
        if (type === 'object' && Object.hasOwn(value, '$ref')) {
            const ref = value.$ref
            if (!pointer || typeof ref !== 'string' || !ref.trim()) throw new Error(location + '/$ref: invalid file reference')
            if (rule && !choices.includes(common.$defs.file)) throw new Error(location + ': unexpected file reference')
            if (!follow) throw new Error(location + ': unresolved reference')
            await follow(ref, rule, location + '/$ref -> ')
            return
        }
        const options = choices.filter(item => item !== common.$defs.file)
        const match = options.find(item => item.type === type || Object.hasOwn(item, 'const') && item.const === value)
        if (rule && !match) {
            throw new Error(location + ': expected ' + options.map(item => item.type ?? JSON.stringify(item.const)).join(' or ') + ', got ' + type)
        }
        for (const key of match?.required ?? []) {
            if (!Object.hasOwn(value, key)) throw new Error(location + '/' + key + ': missing required field')
        }
        if (type !== 'array' && type !== 'object') return
        for (const [key, child] of Object.entries(value)) {
            const properties = match?.properties ?? {}
            const field = type === 'array' ? match?.items : Object.hasOwn(properties, key) ? properties[key] : undefined
            await visit(child, field, file, pointer + '/' + pointerKey(key))
        }
    }

    await visit(data, rootRule, file, '')
}
