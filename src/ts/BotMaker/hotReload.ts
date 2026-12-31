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

// Each new position maps to one old entry. -1 means a new inline item.
// Match identities before values so an edit cannot steal a moved item's ref.
export function reorderedIndexes(base: unknown, next: unknown, referenced = false): number[] | undefined {
    if (!Array.isArray(base) || !Array.isArray(next)) return
    const unused = new Set(base.keys())
    const order = next.map(() => -1)
    const identified = stableIds(base) && stableIds(next)
    const match = (equal: (a: any, b: any) => boolean) => {
        next.forEach((item, index) => {
            if (order[index] !== -1) return
            for (const old of unused) {
                if (!equal(base[old], item)) continue
                order[index] = old
                unused.delete(old)
                break
            }
        })
    }
    if (identified) {
        const ids = new Map(base.map((item, index) => [item.id, index]))
        next.forEach((item, index) => { order[index] = ids.get(item.id) ?? -1 })
    } else {
        next.forEach((item, index) => {
            if (unused.has(index) && isEqual(base[index], item)) {
                order[index] = index
                unused.delete(index)
            }
        })
        match(isEqual)
        match((a, b) => a?.__source?.length && isEqual(a.__source, b?.__source))
        // A single unmatched pair represents an edit. For ambiguous moves
        // never write multiple unmatched items through guessed file paths.
        const missing = order.indexOf(-1)
        if (unused.size === 1 && missing >= 0 && missing === order.lastIndexOf(-1)) {
            order[missing] = unused.values().next().value
        }
        const moved = order.some((old, i) => old >= 0 && old !== i)
        if (!moved && base.length === next.length && !(referenced && order.includes(-1))) return
    }
    if (base.length !== next.length || order.some((old, i) => old !== i)) return order
}

export function stableIds(items: unknown[]) {
    const ids = items.map(item => item && typeof item === 'object' && Reflect.get(item, 'id'))
    return ids.every(id => typeof id === 'string' && id.length > 0) && new Set(ids).size === ids.length
}
