import type { settingsYaml } from './MockCharacterDB.svelte'

export function parseFolderSettings(content: string): settingsYaml
export function validateMetadata(value: unknown, rule: Record<string, unknown>, location: string): void
