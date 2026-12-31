# Regex scripts

[Files](#files) · [Modes](#modes) · [Patterns](#patterns) · [Flags](#flags) · [Commands](#commands) · [CBS](#cbs) · [Testing](#testing)

Use a regex script for a repeatable text transformation. For state changes or logic that needs the complete message array, see [Lua triggers](triggerscript-guide.md).

## Files

In `character.json`, point `customscript` at the rule list.

```json
{
  "customscript": {"$ref": "scripts/customscript.json"}
}
```

The default file uses a `regex` wrapper and a `data` array. A rule has a descriptive `comment`, an input pattern `in`, a replacement `out` and a processing `type`. The optional `flag` string is enabled by `ableFlag`.

### A complete rule

Save this in `scripts/customscript.json`. The pattern captures current and maximum HP from a bracketed marker.

```json
{
  "type": "regex",
  "data": [
    {
      "comment": "Format a health marker",
      "in": "\\[HP: (\\d+)/(\\d+)\\]",
      "out": {"$ref": "./customscript/health.md"},
      "type": "editdisplay",
      "flag": "g<no_end_nl>",
      "ableFlag": true
    }
  ]
}
```

Save this line in `scripts/customscript/health.md`.

```html
<strong class="health">Health $1 of $2</strong>
```

For `[HP: 8/10]` the label should read “Health 8 of 10”. The original marker stays available in the chat data. Put shared styles in `content/backgroundHTML.md`.

### Reference paths

| Value in `scripts/customscript.json` | File in the character folder |
|---|---|
| `./customscript/health.md` | `scripts/customscript/health.md` |
| `scripts/customscript/health.md` | Same file, relative to the character root |
| `./customscript/filters/name.md` | `scripts/customscript/filters/name.md` |
| `../content/shared.md` | `content/shared.md` |

Use an inline string for a short replacement like `"Health $1 of $2"`. Keep a long replacement in its own file. A trailing newline in that file becomes part of the replacement.

## Modes

The four lowercase names identify different processing stages. Pick the stage before writing the pattern.

| Mode | Input | Example | Check |
|---|---|---|---|
| `editinput` | User input | Expand a short command | Inspect the submitted message |
| `editoutput` | Generated reply | Normalize repeated labels | Inspect the stored reply |
| `editprocess` | Messages prepared for the model | Remove display annotations from context | Inspect the outgoing prompt |
| `editdisplay` | Text prepared for display | Draw a panel or hide a marker | Compare rendered and stored text |

Ordinary display and process replacements transform a working copy. Special actions such as `@@inject` can also write to chat data. `editprocess` runs on individual history items. To edit a complete request use Lua's `editRequest` listener.

### One rule per stage

These are sample entries for `data`. Test them separately first. Rewriting a marker at the output stage changes what the display rule receives.

```json
[
  {
    "comment": "Expand the look command",
    "type": "editinput",
    "in": "^/look$",
    "out": "Look around the room."
  },
  {
    "comment": "Remove the speaker label",
    "type": "editoutput",
    "in": "^Narrator:\\s*",
    "out": ""
  },
  {
    "comment": "Omit interface markers from history",
    "type": "editprocess",
    "in": "\\[ui:[^\\]]+\\]",
    "out": ""
  },
  {
    "comment": "Show the same marker as a label",
    "type": "editdisplay",
    "in": "\\[ui:([^\\]]+)\\]",
    "out": "<strong>$1</strong>"
  }
]
```

## Patterns

`in` goes to JavaScript's `RegExp` constructor. Supply the pattern body without slash delimiters. Lorebook regex keys use a different format.

| Desired match | JSON string |
|---|---|
| One or more digits | `"\\d+"` |
| Literal asterisks around a phrase | `"\\*([^*]+)\\*"` |
| Bracketed tag | `"\\[tag\\]"` |
| First line starting with Name | `"^Name: (.+)$"` with `m` |
| A block spanning lines | `"<note>(.*?)</note>"` with `s` |

The JSON parser removes one level of escaping. An external Markdown replacement is read as text, so it does not use JSON string escaping.

### Replacement tokens

| Token | Meaning in an ordinary replacement |
|---|---|
| `$&` | Entire match |
| `$1`, `$2` | Captures in opening-parenthesis order |
| `$<name>` | Named capture when the pattern defines that group |
| `$$` | Literal dollar sign |
| `$n` | RisuAI converts this sequence to a line break before replacement |

Use `(?:...)` when grouping without adding a numbered capture. The movement commands implement their own substitution logic. Prefer numbered captures there.

## Flags

If `ableFlag` is missing or false, the script uses `g` and ignores custom flags. If true, an empty or missing flag also falls back to `g`. After action tags are extracted, the engine removes unsupported and repeated letters. If no letters remain it uses `u`. Combining `u` and `v` is invalid.

| Letter | Behavior |
|---|---|
| `g` | Replace all matches |
| `i` | Ignore case |
| `m` | Make anchors match line boundaries |
| `s` | Let a dot cross line breaks |
| `u`, `v` | Unicode modes, choose one supported by the runtime |
| `d` | Include match indices |
| `y` | Match at the current regular expression position |

### Ordering

The engine collects preset, character and module rules in that order. A numeric order tag sorts rules by descending priority. The default is zero. A later rule sees the result of earlier replacements.

- `gi<order 20>` runs ahead of default rules and ignores case.
- `g<order 10,cbs>` combines actions in one tag.
- `g<cbs><no_end_nl>` uses separate tags.

A catch-all pattern can consume another rule's marker. Use a distinctive prefix and verify the intermediate output before raising priority.

## Commands

A special prefix in `out` or an action tag in `flag` can change the operation. Put a prefix at the very start of the replacement file. Leading spaces can stop it from being recognized.

| Prefix | Action tag | Effect |
|---|---|---|
| `@@emo happy` | — | On match, select a registered emotion named exactly `happy` |
| `@@move_top $1` | `<move_top>` | Remove one match and place the replacement above the remaining text |
| `@@move_bottom $1` | `<move_bottom>` | Move the replacement below the remaining text |
| `@@inject` | `<inject>` | With a message index, write the current text to the message and remove the matched part from the working text |
| `@@repeat_back end` | `<repeat_back>` | When the current text lacks the pattern, try the preceding same-role message |
| — | `<no_end_nl>` | Suppress the automatic newline after a replacement ending in `>` |
| — | `<cbs>` | Evaluate CBS in the pattern before compiling it |

### Move a header

```json
{
  "comment": "Put the location first",
  "type": "editdisplay",
  "in": "\\[place: ([^\\]]+)\\]",
  "out": "@@move_top Location: $1",
  "flag": "g",
  "ableFlag": true
}
```

For `The door opens. [place: Atrium]` the new first line is `Location: Atrium`. Both movement operations remove `g` during processing, so do not rely on them to move every match.

### Carry a marker forward

```json
{
  "comment": "Repeat a missing weather marker",
  "type": "editdisplay",
  "in": "\\[weather: [^\\]]+\\]",
  "out": "@@repeat_back start_nl"
}
```

The search walks backward to the previous message with the same role and falls back to the selected greeting. Supported placements are `start`, `end`, `start_nl` and `end_nl`. This action requires a chat index. The current implementation can access the first match even when the previous text has none. Test that case or use a guarded Lua listener if the marker is optional.

## CBS

The script pipeline parses CBS in the working text before applying the regex list. A successful ordinary replacement that changes the text runs CBS again. Pattern substitution is separately controlled by `<cbs>`.

### Display variables from a replacement file

**scripts/customscript/character_status.md**:
```markdown
<div class="status-card">
  <h3>{{getvar::char_name}}</h3>
  <p>HP: {{getvar::hp}}/{{getvar::max_hp}}</p>
  <p>Level: {{getvar::level}}</p>
</div>
```

**Reference in customscript.json**:
```json
{
  "type": "regex",
  "data": [
    {
      "comment": "Display status window",
      "in": "<status>",
      "out": {
        "$ref": "./customscript/character_status.md"
      },
      "type": "editdisplay",
      "flag": "g",
      "ableFlag": true
    }
  ]
}
```

Initialize `char_name`, `hp`, `max_hp` and `level` in character defaults or a trigger. This rule reads the values when rendered. A captured historical value such as `$1` has different behavior when the current state changes.

### Use a variable in the pattern

```json
{
  "comment": "Highlight the current room",
  "type": "editdisplay",
  "in": "{{getvar::room}}",
  "out": "<strong>$&</strong>",
  "flag": "gi<cbs><no_end_nl>",
  "ableFlag": true
}
```

Use a controlled value such as `Atrium`. The expanded value becomes part of a regex. Punctuation like `.` or `[` can change the match or make the expression invalid. For arbitrary text, use Lua literal matching.

## Testing

1. Try a matching input, a non-match and two matches in the same message.
2. Test a newline and any literal punctuation in the marker.
3. Check whether the result belongs in stored text, model context or display only.
4. If HTML is escaped or a panel is missing, inspect the actual replacement and check the [HTML guide](html-guide.md).
5. If a variable is missing, verify its default and [CBS syntax](curly-braced-syntax(cbs)-guide.md). For missing files, start from the directory of the JSON containing the reference.

Implementation references in the repository are `src/ts/process/scripts.ts` for rule processing and `src/ts/process/index.svelte.ts` for prompt construction.
