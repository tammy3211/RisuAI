import type { Database, folder } from '../storage/database.svelte'

// Runtime-only ownership. A card or character.json cannot opt into folder writes.
const folders = new Map<string, string>()

export function registerFolder(chaId: string, folderName: string) {
    folders.set(chaId, folderName)
}

export function unregisterFolder(chaId: string) {
    folders.delete(chaId)
}

export function folderFor(char?: { chaId: string }) {
    return char && folders.get(char.chaId)
}

// Filter before encoding so both full and incremental saves use the upstream format.
export function databaseForSave(db: Database): Database {
    if (!folders.size || !db.characters) return db
    const characters = db.characters.filter(char => !folderFor(char))
    const characterOrder = db.characterOrder?.flatMap<string | folder>(entry => {
        if (typeof entry === 'string') return folders.has(entry) ? [] : [entry]
        return [{ ...entry, data: entry.data.filter(id => !folders.has(id)) }]
    })
    return { ...db, characters, characterOrder }
}
