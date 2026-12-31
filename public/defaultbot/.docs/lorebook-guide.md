# Lorebooks

[Files](#files) · [Matching](#matching) · [Folders](#folders) · [Recursion](#recursion) · [Token budget](#token-budget) · [Decorators](#decorators) · [Testing](#testing)

A lorebook adds world information to the model's context when an entry qualifies. Keep information needed on every turn in a short core entry or the character description. Give optional detail a specific trigger.

## Files

```text
character.json
lorebook.json
content/lorebook/
├── library.md
├── ward.md
└── archivist.md
```

In `character.json`, link the index through `globalLore`.

```json
{
  "globalLore": {"$ref": "lorebook.json"}
}
```

### A working pair of entries

Save the following in `lorebook.json` and create the two Markdown files below. The `risu` wrapper matches the BotMaker template. Preserve the spelling of the serialized keys, including `extentions`.

```json
{
  "type": "risu",
  "ver": 1,
  "data": [
    {
      "comment": "West library",
      "key": "library,stacks",
      "secondkey": "",
      "insertorder": 100,
      "mode": "normal",
      "alwaysActive": false,
      "selective": false,
      "content": {"$ref": "content/lorebook/library.md"},
      "folder": "",
      "useRegex": false,
      "extentions": {"risu_case_sensitive": false}
    },
    {
      "comment": "Silver ward",
      "key": "silver ward",
      "secondkey": "touch,key",
      "insertorder": 120,
      "mode": "normal",
      "alwaysActive": false,
      "selective": true,
      "content": {"$ref": "content/lorebook/ward.md"},
      "folder": "",
      "useRegex": false
    }
  ]
}
```

**content/lorebook/library.md**

```markdown
The west library closes at dusk. A silver ward seals the archive door.
```

**content/lorebook/ward.md**

```markdown
@@role system
@@priority 130
The silver ward opens only when {{user}} touches the lock with a brass key.
```

For the first test, mention “library” without “touch” or “key”. Only the library should qualify. Next try “I touch the library door.” With recursive scanning enabled the first entry supplies “silver ward” and the user supplies “touch”. See [recursion](#recursion) for isolation options.

### Field reference

| Field | Meaning |
|---|---|
| `comment` | Title shown in the editor and exact title used by Lua `getLoreBooks` |
| `key` | Comma-separated alternatives, or a folder identifier for folder rows |
| `secondkey` | Secondary alternatives when `selective` is enabled |
| `selective` | Require a match in the nonempty secondary list as well as the primary list |
| `alwaysActive` | Skip ordinary keyword searches. Other conditions and the token budget can still matter. |
| `insertorder` | Position ordering value and initial budget priority |
| `mode` | Use `normal` for a standard entry and `folder` for organization |
| `content` | Text or a file reference. Store the body in Markdown for a new project. |
| `folder` | Parent folder's exact key, or an empty string at the top level |
| `useRegex` | Interpret search keys as slash-delimited regular expressions |
| `extentions` | Extension metadata. Preserve fields when importing or reordering entries. |
| `id` | Existing identifier used by some linked entries and persistent activation rules |

The TypeScript model also accepts `multiple`, `constant` and `child`. Preserve imported data. A `child` can depend on an earlier entry sharing its ID. A folder relationship uses the `folder` field instead.

## Matching

### Plain text

The scanner searches recent messages according to `loreSettings.scanDepth` or the global setting. Each comma-separated list supplies alternatives. For a selective entry, one primary and one secondary match are needed. They may occur in different messages within the search window.

| Primary | Secondary | Matching text | Outcome |
|---|---|---|---|
| `gate,door` | `brass,key` | “I try the gate with a key.” | Both lists match |
| `gate,door` | `brass,key` | “I try the door.” | Secondary match missing |
| `gate,door` | empty | “A gate opens.” | Only the primary list is checked |

The current plain-text scanner lowercases text and keys. In partial matching it removes ordinary spaces before checking for substrings. A short key such as `art` can match `cart`. Full-word matching splits on spaces, so punctuation and languages without word spaces need extra testing. Avoid empty alternatives and trailing commas.

If `alwaysActive` is false and `key` is empty, the scanner skips the entry before evaluating its decorators.

### Regex keys

The lorebook scanner expects `/pattern/flags`, unlike the `in` field of a [regex script](customscript-guide.md). Example fragment for an entry:

```json
{
  "key": "/\\b(?:gate|door)\\b/i",
  "secondkey": "/\\bkey\\b/i",
  "selective": true,
  "useRegex": true
}
```

- Use `i` to ignore case. Plain matching lowercases both sides, so use a regex without `i` when case must matter.
- Escape a backslash twice in JSON. After decoding, the regex engine receives a single backslash.
- Both key lists use the same regex setting. Each pattern must parse. A malformed key can make the search fail.
- The scanner splits on commas before compiling. Avoid commas inside patterns, including quantifiers such as `{1,3}`. Prefer alternation inside a single pattern.

## Folders

Folders group entries in the editor. The `key` links them to their children. A Markdown subdirectory alone does not create a lorebook folder.

### Parent entry

```json
{
  "key": "\uf000folder:world_info",
  "comment": "🌍 Worldbuilding Folder",
  "insertorder": 100,
  "mode": "folder",
  "alwaysActive": false,
  "selective": false,
  "secondkey": "",
  "content": "",
  "folder": "",
  "useRegex": false,
  "extentions": {
    "risu_case_sensitive": false
  }
}
```

### Child entry

Put this object in the same `data` array and create `content/lorebook/archivist.md`.

```json
{
  "comment": "Archivist",
  "key": "archivist,curator",
  "secondkey": "",
  "insertorder": 90,
  "mode": "normal",
  "alwaysActive": false,
  "selective": false,
  "folder": "\uf000folder:world_info",
  "content": {"$ref": "content/lorebook/archivist.md"}
}
```

Use unique, stable folder keys. Rename the visible `comment` freely. If you change the key, also update each child's `folder`. A nested folder can itself have a parent. Avoid cycles and verify the subtree before deleting a parent.

## Recursion

Active entries can contribute their content to subsequent scans. Character-level `recursiveScanning` defaults to true in the current scanner. It can make an indirect match look like an unexpected activation.

```text
message "touch the library door"
  -> library.md contains "silver ward"
     -> ward.md sees both "silver ward" and "touch"
```

- Put `@@unrecursive` in the library entry to keep its content out of subsequent searches.
- Put `@@no_recursive_search` in the ward entry to search only chat text for that entry.
- Put `@@recursive` on an entry to feed its text into further searches even if the character default is off.

Use short, specific keys for links between entries. A recurring proper name in many entries can pull several unrelated facts into context. Test direct and indirect activation separately.

## Token budget

1. Entries pass their activation checks. The engine evaluates [CBS](curly-braced-syntax(cbs)-guide.md) for token counting, without enabling variable writes.
2. Candidates are sorted by descending priority. Initially priority equals `insertorder`. Use `@@priority N` to change which entries survive a tight budget independently of placement.
3. Each entry is kept if it fits the remaining budget. An oversized entry can be skipped while a later short entry still fits.
4. Selected entries are sorted by descending order before placement. Position and depth decorators and the prompt template affect where they appear.

Example with a 100-token budget:

| Entry | Priority | Cost | Result |
|---|---:|---:|---|
| Door rule | 130 | 60 | Included, 40 remain |
| Archive history | 100 | 55 | Skipped |
| Archivist name | 90 | 20 | Included, 20 remain |

Costs are illustrative. Measure the expanded text with the active tokenizer. An always-active rule still consumes tokens. Keep critical facts short and put historical detail in separate entries.

## Decorators

Place directives on their own lines at the beginning of the Markdown body. Keep the prose below them. Use only the directives needed by the entry.

```markdown
@@role system
@@scan_depth 4
@@activate_only_after 5
@@priority 150
The archivist addresses {{user}} by their title, never by their surname.
```

### Timing and conditions

| Directive | Behavior |
|---|---|
| `@@scan_depth N` | Override the search window for this entry |
| `@@activate_only_after N` | Require a chat length of at least N, counting the opening greeting |
| `@@activate_only_every N` | Require a multiple of N. Use a positive integer. |
| `@@is_greeting N` | Match greeting 0 for the main message, 1 for the first alternative and so on |
| `@@probability N` | Apply a percentage chance |
| `@@activate`, `@@dont_activate` | Force activation or deactivation |
| `@@keep_activate_after_match` | Remember a successful activation in the chat |
| `@@dont_activate_after_match` | Suppress later activations after the first success |

Persistent conditions derive a state key from the entry ID or a content-based fallback. Test with a fresh chat after changing an entry with remembered behavior. Avoid combining conflicting force directives.

### Search and budget

| Directive | Behavior |
|---|---|
| `@@additional_keys` | Add a required search group |
| `@@exclude_keys` | Reject a match from the exclusion group |
| `@@exclude_keys_all` | Use the scanner's all-keys mode for the exclusion group |
| `@@match_full_word`, `@@match_partial_word` | Override the default plain-text matching mode |
| `@@priority N` | Override the budget priority |
| `@@ignore_on_max_context` | Set priority to −1000, making the entry a late candidate |

Ordinary search groups are skipped when activation is forced or `alwaysActive` is true. Avoid attaching a keyword exclusion to an always-active entry and expecting the exclusion to win.

### Placement

| Directive | Behavior |
|---|---|
| `@@role system` | Set the role. Also accepts `user` or `assistant`. |
| `@@depth N`, `@@reverse_depth N` | Select depth or reverse-depth placement |
| `@@position before_desc` | Other recognized positions include `after_desc`, `personality`, `scenario` and names starting with `pt_` |
| `@@inject_at`, `@@inject_lore` | Specify an injection target in a prompt or lore entry |
| `@@inject_prepend`, `@@inject_replace` | Select a prepend or replacement operation for an injection |

Inspect the final prompt when using injection or a custom template. An active entry and a valid target are separate requirements.

## Testing

1. Verify that the entry exists in `data` and its `$ref` resolves. A file with the same basename elsewhere may hide a stale path.
2. Try one matching message, a non-match and a secondary-key failure.
3. Check recent history, the selected greeting, remembered activation and recursive sources.
4. Inspect the expanded entry size, budget priority and target prompt section.
5. For dynamic changes, distinguish chat-local lore written by [Lua](triggerscript-guide.md#lore) from the project index.

Repository references: `src/ts/process/lorebook.svelte.ts` handles matching and budgeting, `src/ts/process/lorebookFolders.ts` handles folder links, and `src/ts/storage/database.svelte.ts` defines the stored fields.
