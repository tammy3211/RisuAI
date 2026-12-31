# HTML and CSS for character projects

[File layout](#file-layout) · [Rendering](#rendering) · [Selectors](#selectors) · [Status panel](#status-panel) · [Interactions](#interactions) · [Troubleshooting](#troubleshooting)

Use shared CSS for repeated components and small HTML fragments for individual messages. A status panel can read values captured from a reply or values stored in the current chat. Choose the source before writing the markup.

## File layout

```text
character.json
content/backgroundHTML.md
scripts/customscript.json
scripts/customscript/status_display.md
scripts/triggerscript.json
scripts/triggerscript/main.lua
```

The first four files are enough for a read-only panel. The final two are useful for interactions. These are fields to merge into `character.json`.

```json
{
  "backgroundHTML": {"$ref": "content/backgroundHTML.md"},
  "customscript": {"$ref": "scripts/customscript.json"}
}
```

- Put shared `<style>` blocks in `content/backgroundHTML.md`.
- Put the rule that recognizes a marker in `scripts/customscript.json`.
- Put the replacement fragment in `scripts/customscript/status_display.md`. Write the HTML itself, without a Markdown code fence.
- A greeting may contain its own markup. An `editdisplay` rule is useful when a model emits a short token repeatedly.

## Rendering

A displayed reply can pass through CBS, display scripts, Markdown conversion, media expansion and HTML sanitization. Processing depends on the context. Check the stored message, replacement text and final DOM separately.

### Markup and sanitization

RisuAI sanitizes rendered HTML with DOMPurify. Use semantic markup such as `div`, `strong`, `span`, `button`, `form` and `label`. Keep behavior in RisuAI actions and Lua. Inline event handlers and script tags are unsuitable for chat content.

| Attribute | Purpose |
|---|---|
| `risu-trigger` | Run a manual trigger by name |
| `risu-id` | Optional identifier supplied alongside a named trigger |
| `risu-btn` | Pass a key to Lua's button handler |
| `risu-form` | Pass a form key and submitted fields to Lua |
| `risu-ctrl` | Internal control marker, used by media such as `{{bgm::theme}}` |
| `risu-mark` | Preserved marker attribute in the message sanitization configuration |

An allowed attribute still needs a handler. The onboarding renderer adds bindings such as `risu-change-var-name` and `risu-onboarding-action`. Ordinary messages do not get those onboarding bindings. HTTP and HTTPS links open separately. Other link destinations may be cleared.

### Markdown boundaries

Blank lines can end an HTML block in Markdown. If tags appear as literal text or extra paragraphs split a component, keep its inner tags together, remove four-space indentation at the outer level and check for code fences. A blank line is not inherently invalid HTML.

```html
<div class="library-note">
  <strong>Archive</strong>
  <span>Closed at dusk</span>
</div>
```

Start with literal text. Add variable lookups once the fragment renders. Then add the display rule, followed by the full CSS. This isolates a missing variable from an unmatched regex.

## Selectors

The chat renderer prefixes HTML class names with `x-risu-`. The style decoder also walks class selectors and scopes ordinary rules to `.chattext`. Write the same ordinary class names in HTML and CSS. Already-prefixed class selectors are not prefixed again.

| Author CSS | Meaning | Example rendered selector |
|---|---|---|
| `.panel` | One class | `.chattext .x-risu-panel` |
| `.panel.active` | Both classes on the same element | `.chattext .x-risu-panel.x-risu-active` |
| `.panel .active` | A descendant with the second class | `.chattext .x-risu-panel .x-risu-active` |
| `.panel > .title` | A direct child | `.chattext .x-risu-panel > .x-risu-title` |

A compound selector does not require a manually prefixed second class. This corrects an older example in this guide.

```html
<style>
.library-panel { --accent: #9cd9b8; }
.library-panel.active { border-left: .25em solid var(--accent); }
.library-panel .title { color: var(--accent); }
</style>
<div class="library-panel active">
  <strong class="title">West wing</strong>
</div>
```

- Define component variables on the outer class. A scoped `:root` selector cannot select the document root inside a chat message.
- Use a distinct class prefix such as `library-` to avoid collisions across messages.
- Use a plain `<style>` tag for the normal style decoding path. A CSS parse failure can drop the style block. Check braces and selectors before investigating layout.
- Media queries are processed recursively. Keep the base layout readable even when a query does not apply.

## Status panel

This example uses values captured from each reply. Old messages keep their own values after the player takes damage.

### 1. Define the message format

Ask the model to emit a line like this, or type it into a test message.

```text
[status HP=80/100 MP=30/50]
```

The rule below accepts nonnegative integers and the exact spaces shown. Restricting captures to numbers prevents unrelated model text from being inserted as markup.

### 2. Register the display rule

Save this wrapper as `scripts/customscript.json` or append its single rule to an existing `data` list.

```json
{
  "type": "regex",
  "data": [
    {
      "comment": "Render a historical status panel",
      "in": "\\[status HP=(\\d+)/(\\d+) MP=(\\d+)/(\\d+)\\]",
      "out": {"$ref": "./customscript/status_display.md"},
      "type": "editdisplay",
      "flag": "g<no_end_nl>",
      "ableFlag": true
    }
  ]
}
```

The four groups represent current HP, maximum HP, current MP and maximum MP. JSON needs doubled backslashes. See [regex replacements](customscript-guide.md#patterns).

### 3. Write the fragment

Save the following in `scripts/customscript/status_display.md`.

```html
<section class="library-stats" aria-label="Character status">
  <strong class="library-stats-heading">Character status</strong>
  <div class="library-stat health"><span>HP</span><strong>$1 / $2</strong></div>
  <div class="library-stat magic"><span>MP</span><strong>$3 / $4</strong></div>
</section>
```

### 4. Add responsive CSS

In `content/backgroundHTML.md`, include these rules once.

```html
<style>
.library-stats {
  box-sizing: border-box;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(12em, 100%), 1fr));
  gap: .6em;
  max-width: 36em;
  padding: 1em;
  background: #202939;
  color: #fafafa;
  overflow-wrap: anywhere;
}
.library-stats-heading { grid-column: 1 / -1; }
.library-stat {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: .5em;
  padding: .5em;
  font-variant-numeric: tabular-nums;
}
.library-stat.health { border-left: .25em solid #91e2af; }
.library-stat.magic { border-left: .25em solid #92bcff; }
@media (max-width: 32em) {
  .library-stats { grid-template-columns: 1fr; }
}
</style>
```

Check that the sample shows **HP 80 / 100** and **MP 30 / 50**. Resize the viewport and try two panels in one reply. The text labels remain useful without the color accents.

### Live values instead of captured values

When a panel should always show the current state, use [CBS](curly-braced-syntax(cbs)-guide.md) in the fragment. Initialize the variables before rendering.

```html
<div class="library-stat health">
  <span>HP</span>
  <strong>{{getvar::hp}} / {{getvar::max_hp}}</strong>
</div>
```

On a later redraw this panel can reflect a newer value. Do not use it as a historical record. Avoid writing variables inside the display template.

### Add an image

Register `brass_key` as described in the [asset guide](assets-guide.md) and use a URL token for `src`.

```html
<img src="{{path::brass_key}}" alt="Brass archive key" style="max-width:100%;height:auto">
```

The application's hide-images setting can replace sources, backgrounds and video posters. If a placeholder appears, check the setting before changing the file path.

## Interactions

### Buttons

```html
<button type="button" risu-trigger="openMap">Open map</button>
<button type="button" risu-btn="heal">Use potion</button>
```

The first button runs a named manual trigger. CBS `{{button::Open map::openMap}}` uses that path. The second dispatches to Lua. Keep only one action attribute per button and set `type="button"` inside forms to avoid unintended submission.

```lua
function onButtonClick(id, data)
    if data ~= "heal" then return end
    local hp = tonumber(getChatVar(id, "hp")) or 0
    local maxHp = tonumber(getChatVar(id, "max_hp")) or 100
    setChatVar(id, "hp", tostring(math.min(maxHp, hp + 10)))
end
```

### Forms

```html
<form risu-form="route">
  <label>Destination
    <select name="destination">
      <option value="atrium">Atrium</option>
      <option value="stacks">Stacks</option>
    </select>
  </label>
  <button type="submit">Travel</button>
</form>
```

```lua
function onFormSubmit(id, event, meta)
    if event ~= "route" then return end
    local destination = json.decode(meta).data.destination
    if destination == "atrium" or destination == "stacks" then
        setChatVar(id, "location", destination)
    end
end
```

Form controls need names. Repeated names can produce arrays, and unchecked controls may be missing. Test more than one rendered copy before relying on radio groups or fixed IDs. See [Lua interactions](triggerscript-guide.md#buttons-and-forms).

## Troubleshooting

| Symptom | Diagnostic |
|---|---|
| Raw marker visible | Compare capitalization, spaces and escaped brackets with the regex |
| Panel appears with blank values | Check whether the template reads captures or chat variables |
| Rules do not match | Inspect the final class list, compound selectors and the scoped CSS |
| Extra whitespace | Inspect Markdown boundaries, trailing newlines and `<no_end_nl>` |
| Button does nothing | Check the rendered action attribute and Lua callback name |
| Form submits no fields | Check control names and decode the third callback argument |
| Panel overflows on mobile | Remove fixed widths, allow wrapping and test the longest translated label |

Repository references: `src/ts/parser/parser.svelte.ts` for sanitization and CSS, `src/ts/process/scripts.ts` for replacements, and `src/lib/ChatScreens/Chat.svelte` for click and submit handling.
