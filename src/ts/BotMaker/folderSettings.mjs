import { parseDocument } from 'yaml'
import settings from './settings.schema.json' with { type: 'json' }

// Metadata contains ordinary values, including user chat data. A "$ref"
// inside chat state must never be interpreted as a file to read.
export function validateMetadata(value, rule, location) {
    const fail = message => { throw new Error(location + ': ' + message) }
    const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value
    if (rule.type && (rule.type === 'integer' ? !Number.isInteger(value) : rule.type !== type)) {
        fail('expected ' + rule.type)
    }
    if (Object.hasOwn(rule, 'const') && value !== rule.const) fail('expected ' + rule.const)
    if (rule.enum && !rule.enum.includes(value)) fail('expected one of ' + rule.enum.join(', '))
    if (rule.minimum !== undefined && value < rule.minimum) fail('minimum ' + rule.minimum)
    if (rule.minLength && !value.length) fail('expected nonempty string')
    for (const key of rule.required ?? []) {
        if (!Object.hasOwn(value, key)) fail('missing required field ' + key)
    }
    for (const [key, child] of Object.entries(rule.properties ?? {})) {
        if (Object.hasOwn(value, key)) validateMetadata(value[key], child, location + '/' + key)
    }
    if (rule.items) value.forEach((item, i) => validateMetadata(item, rule.items, location + '/' + i))
}

export function parseFolderSettings(content) {
    const doc = parseDocument(content)
    if (doc.errors.length) throw new Error('.metadata/settings.yaml: ' + doc.errors[0].message)
    const data = doc.toJSON()
    validateMetadata(data, settings, '.metadata/settings.yaml#')
    return data
}
