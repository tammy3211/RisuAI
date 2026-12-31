import { cloneDeep, isEqual } from 'lodash'
import type { character } from '../storage/database.svelte'
import { CHARACTER_KEYS } from './MockCharacterDB.svelte'

// Compare entire definition fields. Array indexes are not stable item IDs.
export function mergeDefinition(previous: character, current: character, incoming: character, conflicts: Set<string>) {
    for (const key of CHARACTER_KEYS) {
        const base = Reflect.get(previous, key)
        const local = Reflect.get(current, key)
        const file = Reflect.get(incoming, key)
        if (isEqual(base, file) && Object.hasOwn(previous, key) === Object.hasOwn(incoming, key)) continue

        if (isEqual(local, file)) {
            conflicts.delete(key)
        } else if (isEqual(local, base) && !conflicts.has(key)) {
            copyField(current, incoming, key)
        } else {
            conflicts.add(key)
        }
        // Keep the latest disk value separately from the user's live edit.
        copyField(previous, incoming, key)
    }
}

export function copyField(target: character, source: character, key: string) {
    if (Object.hasOwn(source, key)) Reflect.set(target, key, cloneDeep(Reflect.get(source, key)))
    else Reflect.deleteProperty(target, key)
}

// Match identical items once each so duplicates don't create false moves.
export function reorderedIndexes(base: unknown, next: unknown): number[] | undefined {
    if (!Array.isArray(base) || !Array.isArray(next) || base.length !== next.length || base.length < 2) return
    const unused = new Set(base.keys())
    const order: number[] = []
    for (const value of next) {
        const index = base.findIndex((item, i) => unused.has(i) && isEqual(item, value))
        if (index < 0) return
        unused.delete(index)
        order.push(index)
    }
    if (order.some((index, i) => index !== i)) return order
}

export function stableIds(items: unknown[]) {
    const ids = items.map(item => item && typeof item === 'object' && Reflect.get(item, 'id'))
    return ids.every(id => typeof id === 'string' && id.length > 0) && new Set(ids).size === ids.length
}
