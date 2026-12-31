type Rule = Record<string, unknown>
type FollowReference = (path: string, rule: Rule | undefined, origin: string) => Promise<void>

export const characterSchema: Rule
export function validateDocument(data: unknown, file: string, rootRule: Rule | undefined, follow?: FollowReference): Promise<void>
