# Trigger scripts and the Lua API

Use triggers to change state, react to a message, or handle an interaction. For a text substitution, start with the [regex guide](customscript-guide.md). For markup and layout, see [HTML and CSS](html-guide.md).

[Setup](#setup) · [Events](#events) · [Access](#access) · [Variables](#variables) · [Messages](#messages) · [Character and persona](#character-and-persona) · [Lore](#lore) · [Edit listeners](#edit-listeners) · [Buttons and forms](#buttons-and-forms) · [Async calls](#async-calls) · [Modules](#modules) · [Recipes](#recipes) · [Troubleshooting](#troubleshooting)

Examples use paths relative to one character folder. Each complete event example can run on its own. Merge the bodies when using two examples for the same global function. A later definition of `onStart` replaces the earlier one.

## Setup

### Choose a format

`character.json` points to a JSON array through its `triggerscript` field.

```json
{
  "triggerscript": {"$ref": "scripts/triggerscript.json"}
}
```

Check `.metadata/settings.yaml` before changing an existing project. The folder validator uses `triggerversion` to normalize the **first entry** and can save that change to disk.

| Format | Intended workflow | What the validator does |
|---|---|---|
| `v1` | Maintain legacy event, condition and effect lists | Removes the first entry if its first effect is `v2Header` or `triggerlua` |
| `v2` | Arrange visual actions in the editor | Prepends a manual trigger with a `v2Header` effect if missing |
| `lua` | Edit event functions in source files | Prepends a start entry with an empty `triggerlua` effect if missing |

Changing this setting does not translate existing actions into another language. Back up the array and its source files before switching. A header with empty code cannot discover your main file by itself.

A v1 entry might set a chat variable on input.

```json
[
  {
    "comment": "Mark a new input",
    "type": "input",
    "conditions": [],
    "effect": [{"type": "setvar", "var": "received", "operator": "=", "value": "1"}]
  }
]
```

A v2 array begins with this header. Use the visual editor to add actions and preserve their ordering and indentation when editing the JSON.

```json
[
  {
    "comment": "",
    "type": "manual",
    "conditions": [],
    "effect": [{"type": "v2Header", "code": "", "indent": 0}]
  }
]
```

### Start a Lua project

Create the source file before adding its reference. The project should contain these files.

```text
character.json
.metadata/settings.yaml
scripts/triggerscript.json
scripts/triggerscript/main.lua
```

In `.metadata/settings.yaml`, start with a single file.

```yaml
triggerversion: "lua"
useluabundle: false
```

In `scripts/triggerscript.json`, use the Lua entry below. A path beginning with `scripts/` starts at the character folder. The equivalent path relative to this JSON file is `./triggerscript/main.lua`.

```json
[
  {
    "comment": "Library events",
    "type": "start",
    "conditions": [],
    "effect": [
      {
        "type": "triggerlua",
        "code": {"$ref": "scripts/triggerscript/main.lua"}
      }
    ],
    "lowLevelAccess": false
  }
]
```

In `scripts/triggerscript/main.lua`, initialize a value once and respond to a player action.

```lua
function onStart(id)
    if not tonumber(getChatVar(id, "keys")) then
        setChatVar(id, "keys", "0")
    end
end

function onInput(id)
    local text = getUserLastMessage(id)
    if text == "/take-key" then
        setChatVar(id, "keys", "1")
    end
end

function onOutput(id)
    log({keys = getChatVar(id, "keys")})
end
```

In a test chat, send `/take-key` and inspect the log after a reply. The count should stay at 1 on a subsequent turn. This example observes the command. It does not remove the command from the message.

## Events

| Callback | Invocation | Typical use |
|---|---|---|
| `onInput(id)` | User input event | Inspect the latest user text, recognize a command |
| `onStart(id)` | Start of chat processing | Initialize state or prepare context |
| `onOutput(id)` | Model output event | Record a result or update state |
| `onButtonClick(id, data)` | A chat element with `risu-btn` is clicked | Dispatch on the attribute value |
| `onFormSubmit(id, data, meta)` | A chat form with `risu-form` is submitted | Decode the submitted fields from `meta` |

Use an edit listener to return transformed content. Returning a string from `onOutput` does not replace the reply. For callbacks dispatched by the script engine, a return value of `false` sets its stop flag. The calling pipeline determines what that flag can stop.

## Access

The first argument `id` is an access key issued for this invocation. Pass it directly to API calls. It changes across runs, so never use it as a saved chat ID or capture it for a later button press. In a button handler use the key received by that handler.

| Context | Behavior |
|---|---|
| Ordinary event | Can use guarded actions such as `setChat`, `stopChat` and `alertNormal` |
| `editDisplay` | Uses a separate display key. Guarded chat mutations are unavailable. The variable setters accept this key, so keep display listeners free of side effects. |
| Low-level access | Required for model calls, image generation, network requests, similarity search and loading active lore. Missing permission may return no value. |

The runtime does not assign a higher permission tier to `onStart` than to `onInput`. For interaction callbacks the engine reads the character's effective `lowLevelAccess` setting and module permissions. A flag on a JSON entry alone is insufficient. Grant extra access only to reviewed code that actually needs it.

## Variables

| API | Result or effect |
|---|---|
| `getChatVar(id, key)` | Value as text. Falls back to character and template defaults, then the string `"null"`. |
| `setChatVar(id, key, value)` | Writes a string to the current chat |
| `setChatVarChanged(id, key, value)` | Returns `true` when the underlying setter reports a change. Otherwise there may be no return value. |
| `getGlobalVar(id, key)` | Reads a global variable |
| `getState(id, key)` | Decodes a JSON value from the chat variable named `__` followed by the key |
| `setState(id, key, value)` | Encodes a Lua value as JSON under that prefixed key |
| `setStateChanged(id, key, value)` | Encodes a value and delegates to `setChatVarChanged` |
| `cbs(text)` | Evaluates CBS text. This function takes no access key. |

Lua treats `"null"` and `""` as truthy. For numeric values, convert first and then supply a default. This also preserves a legitimate value of zero.

```lua
function onStart(id)
    local hp = tonumber(getChatVar(id, "hp")) or 100
    setChatVar(id, "hp", tostring(math.max(0, hp)))
end
```

### Structured state and JSON

`json.encode` converts a table to text. `json.decode` converts JSON text to a Lua value. Pass the table itself to `setState` to avoid encoding twice. Write it back after changing a nested value.

```lua
function onButtonClick(id, data)
    if data ~= "collect" then return end
    local bag = getState(id, "bag")
    if type(bag) ~= "table" then bag = {} end
    bag.potions = (tonumber(bag.potions) or 0) + 1
    setState(id, "bag", bag)
    log(bag)
end
```

Use `pcall` when decoding text supplied by a model or user. Check the decoded type before indexing it.

```lua
local function readObject(text)
    local ok, value = pcall(json.decode, text)
    if ok and type(value) == "table" then return value end
    return {}
end
```

## Messages

The message count can be zero. Direct chat API indexes start at zero. Lua tables returned by the list wrappers use the usual one-based sequence indexes. The opening greeting can be separate from the chat message array.

| Read API | Result |
|---|---|
| `getChatLength(id)` | Number of stored messages |
| `getChat(id, index)` | Decoded message with `role`, `data`, `time` and optional `chatId`. An invalid index decodes JSON null. |
| `getChatData(id, index)`, `getChatRole(id, index)` | Text or role, with an empty string for a missing message |
| `getRecentChats(id, count)` | Last N messages, oldest first within the slice |
| `getFullChat(id)` | Decoded message list |
| `getUserLastMessage(id)` | Most recent user text, or an empty string |
| `getCharacterLastMessage(id)` | Most recent character text, falling back to the selected greeting |

The `getChatMain`, `getRecentChatsMain` and `getFullChatMain` bridge functions return serialized JSON. Use the Lua wrappers above for tables.

```lua
function onOutput(id)
    local count = getChatLength(id)
    if count == 0 then return end
    for i, message in ipairs(getRecentChats(id, 3)) do
        print(i, message.role, message.data)
    end
    print("Last stored index", count - 1)
end
```

| Write API | Effect |
|---|---|
| `setChat(id, index, text)` | Replaces text on an existing message |
| `setChatRole(id, index, role)` | Changes the role, normally `"user"` or `"char"` |
| `addChat(id, role, text)` | Appends a message |
| `insertChat(id, index, role, text)` | Inserts before the given position |
| `removeChat(id, index)` | Removes the message and shifts later positions |
| `cutChat(id, start, finish)` | Keeps the slice from start inclusive to finish exclusive |
| `setFullChat(id, messages)` | Replaces the message list through `setFullChatMain`. Use a disposable test chat first. |
| `reloadChat(id, index)` | Requests a redraw for one message |
| `reloadDisplay(id)` | Requests a wider interface refresh |

Example: modify only the latest character message. This changes saved text. Use `editDisplay` instead for a visual transformation.

```lua
function onOutput(id)
    local index = getChatLength(id) - 1
    if index < 0 or getChatRole(id, index) ~= "char" then return end
    local text = getChatData(id, index)
    local cleaned = text:gsub("%[draft%]", "")
    if cleaned ~= text then setChat(id, index, cleaned) end
end
```

## Character and persona

| API | Use |
|---|---|
| `getName(id)`, `setName(id, name)` | Read or update the selected character's name |
| `getDescription(id)` | Read the selected character description |
| `getCharacterFirstMessage(id, index)` | Omit the index or use −1 for the main greeting. Index 0 selects the first alternative. |
| `setCharacterFirstMessage(id, text)` | Change the main greeting |
| `getPersonaName(id)`, `getPersonaDescription(id)` | Read the user's persona |
| `getAuthorsNote(id)` | Read the author's note |
| `getBackgroundEmbedding(id)`, `setBackgroundEmbedding(id, text)` | Read or update background embedding data |

Character edits can be written back to source files by BotMaker. Keep transient scene information in chat variables. The current `setDescription(id, desc)` implementation checks the type of `data` instead of `desc` and may throw `Invalid data type`. Edit the referenced description file for a persistent change.

## Lore

`getLoreBooks(id, search)` looks for an exact `comment` match across local chat lore, character lore and module lore. It returns a list and evaluates CBS in matched content. It does not search the activation keywords.

```lua
function onStart(id)
    for _, entry in ipairs(getLoreBooks(id, "Restricted stacks")) do
        print(entry.content)
    end
end
```

`upsertLocalLoreBook` replaces entries with the same comment in the current chat and appends the new entry. Provide an options table even if empty. The options use camel case, while stored lore uses `insertorder`, `secondkey` and `useRegex`.

```lua
function onButtonClick(id, data)
    if data ~= "unlock" then return end
    upsertLocalLoreBook(id, "Restricted stacks", "The west door is unlocked.", {
        key = "library, stacks",
        secondKey = "west door, key",
        insertOrder = 120,
        regex = false,
        alwaysActive = false
    })
end
```

`key` and `secondKey` are comma-separated strings. A nonempty second key enables selective matching. This example updates local lore only. For shared world information edit [lorebook.json and its source files](lorebook-guide.md).

`loadLoreBooks(id)` runs active lore selection and returns decoded `data` and `role` records subject to the context budget. It needs low-level access and already awaits `loadLoreBooksMain` internally. Call it in an async callback.

## Edit listeners

Register listeners at file scope. Registering another listener each turn can repeat the transformation. Callbacks receive `(id, data, meta)`. Each listener passes its return value to the next, so every branch must return a value of the expected shape.

| Event | Input and return | Example |
|---|---|---|
| `editInput` | String | Normalize a command |
| `editOutput` | String | Remove a model artifact |
| `editDisplay` | String | Render an HTML badge |
| `editRequest` | Array of messages | Adjust the outgoing prompt |

The names are case-sensitive. Regex rules use lowercase modes such as `editdisplay`. The Lua display listener must return a string. If it returns another type the engine logs an error and keeps the prior text. A display callback may receive the message index in `meta.index`. Other callers can omit it.

```lua
listenEdit("editInput", function(id, text, meta)
    local normalized = text:gsub("^/look%s*$", "Look around the room.")
    return normalized
end)

listenEdit("editOutput", function(id, text, meta)
    local cleaned = text:gsub("^Assistant:%s*", "")
    return cleaned
end)

listenEdit("editDisplay", function(id, text, meta)
    local hp = tonumber(getChatVar(id, "hp")) or 0
    local rendered = text:gsub("%[hp%]", "<strong>HP " .. hp .. "</strong>")
    return rendered
end)

listenEdit("editRequest", function(id, messages, meta)
    for _, msg in ipairs(messages) do
        if msg.role == "system" and type(msg.content) == "string" then
            msg.content = msg.content .. "\nDescribe only what is visible."
            break
        end
    end
    return messages
end)
```

The request example preserves the original message tables, including metadata it does not inspect. For an unmodified request, return `messages`. Returning a string instead can break later request processing.

## Buttons and forms

### Choose the dispatch path

| Markup | Destination |
|---|---|
| `{{button::Open::openDoor}}` | CBS generates a button with `risu-trigger="openDoor"` |
| `<button risu-trigger="openDoor">Open</button>` | Manual trigger named `openDoor` |
| `<button risu-btn="openDoor">Open</button>` | Lua `onButtonClick(id, "openDoor")` |
| `<form risu-form="route">` | Lua `onFormSubmit(id, "route", meta)` |

Use one click attribute per element. When both are present, a nonempty `risu-trigger` takes precedence. A manual trigger and a Lua button have different dispatch paths. The chat component finds the closest clickable ancestor, so a span inside the button can receive the click.

### Add a choice to a message

Put this HTML in a greeting or an `editdisplay` replacement. Give the buttons stable keys so their translated labels can change independently.

```html
<div class="routes">
  <button type="button" risu-btn="west">Visit the stacks</button>
  <button type="button" risu-btn="east">Visit the atrium</button>
</div>
```

```lua
function onButtonClick(id, data)
    local routes = {west = "Stacks", east = "Atrium"}
    if not routes[data] then return end
    setChatVar(id, "location", routes[data])
    alertNormal(id, "Location: " .. routes[data])
end
```

To render the same control dynamically, replace a marker in a display listener. A plain string search avoids treating punctuation as a Lua pattern.

```lua
listenEdit("editDisplay", function(id, text)
    if not text:find("[door]", 1, true) then return text end
    local result = text:gsub("%[door%]", '<button risu-btn="west">West</button>')
    return result
end)
```

### Submit a form

```html
<form risu-form="route">
  <select name="direction">
    <option value="west">West</option>
    <option value="east">East</option>
  </select>
  <button type="submit">Travel</button>
</form>
```

```lua
function onFormSubmit(id, event, meta)
    if event ~= "route" then return end
    local fields = json.decode(meta).data
    local direction = fields.direction
    if direction == "west" or direction == "east" then
        setChatVar(id, "direction", direction)
    end
end
```

The second argument is the form key. The third is a JSON string containing `data`. Controls need a `name` to appear in submitted data. Repeated names produce arrays. Check submitted values before writing state.

## Async calls

The callback must be able to yield. Wrap a global event in `async(function(...) ... end)`, then distinguish raw promises from wrappers that already await a promise.

### Logging and dialogs

`print(...)` is useful for strings and numbers. `log(value)` JSON-encodes a value for the console. Avoid logging complete chats or private settings. `alertNormal(id, text)` and `alertError(id, text)` show messages.

```lua
onButtonClick = async(function(id, data)
    if data ~= "rename" then return end
    local name = alertInput(id, "Choose a nickname", "Guest"):await()
    if type(name) ~= "string" or name == "" then return end
    if alertConfirm(id, "Use " .. name .. "?"):await() then
        setChatVar(id, "nickname", name)
    end
end)
```

- `alertSelect(id, choices)` accepts a sequence of labels. Check the returned choice and cancellation behavior before indexing a Lua table.
- `sleep(id, milliseconds):await()` waits in an async function. Avoid delays in render listeners.
- `getTokens(id, text):await()` gives a token count. `hash(id, text):await()` returns a content hash.
- `getChatVar`, `setChatVar`, `getState`, `setState` and ordinary message accessors are synchronous.

### Model calls

Use a deliberate action for an additional model request. A request inside a display listener could run repeatedly as the UI redraws. These calls require low-level access and an available provider.

```lua
onButtonClick = async(function(id, data)
    if data ~= "hint" then return end
    local answer = simpleLLM(id, "Give one hint about a locked library."):await()
    if answer and answer.success then
        alertNormal(id, answer.result)
    else
        alertError(id, "Could not generate a hint.")
    end
end)
```

`LLM(id, messages, useMultimodal, options)` accepts role/content records. The wrapper converts the input to JSON, awaits `LLMMain`, and decodes its response. Read `success` and `result` directly. The response is not an array of messages.

```lua
onButtonClick = async(function(id, data)
    if data ~= "summary" then return end
    local messages = {
        {role = "system", content = "Summarize in one sentence."},
        {role = "user", content = getCharacterLastMessage(id)}
    }
    local reply = LLM(id, messages, false)
    if reply and reply.success and type(reply.result) == "string" then
        setChatVar(id, "summary", reply.result)
    else
        alertError(id, "No summary was saved.")
    end
end)
```

### Which functions need an explicit await?

| Direct call | Handling |
|---|---|
| `simpleLLM(id, prompt)` | Await the returned promise once |
| `LLM(...)`, `axLLM(...)` | Already await and decode their respective bridge results |
| `loadLoreBooks(id)` | Already awaits and decodes the active entries |
| `getCharacterImage(id)`, `getPersonaImage(id)` | Already await their image bridges. Handle an empty result. |
| `alertInput`, `alertSelect`, `alertConfirm`, `sleep` | Await when the next operation depends on completion |
| `getTokens`, `hash` | Await for the computed value |
| `similarity(id, source, strings)` | Low-level async similarity search |
| `request(id, url)` | Low-level async request. The bridge can return serialized status and data, including rate-limit errors. |
| `generateImage(id, prompt, negative, options)` | Low-level async image generation. Check for an error string. |

The underlying `LLMMain`, `axLLMMain`, `loadLoreBooksMain`, `getCharacterImageMain` and `getPersonaImageMain` functions are async. Use the wrappers unless you need their raw interface. `Main` alone does not indicate asynchrony, as `getChatMain` is synchronous.

## Modules

Set the following options in `.metadata/settings.yaml` when you want to split a script into files.

```yaml
triggerversion: "lua"
useluabundle: true
excludeModules:
  - json
```

The default exclusion is `json`, which the engine provides. A custom list replaces that default. Keep runtime-provided modules on the list. Excluding a file does not install it in the runtime.

```text
scripts/triggerscript/
├── main.lua
├── rules/
│   └── health.lua
└── ui.lua
```

**rules/health.lua**

```lua
local M = {}

function M.heal(current, amount, limit)
    return math.min(limit, current + amount)
end

return M
```

**ui.lua**

```lua
local M = {}

function M.healthText(hp)
    return "HP: " .. tostring(hp)
end

return M
```

**main.lua**

```lua
local health = require("rules.health")
local ui = require("ui")

function onButtonClick(id, data)
    if data ~= "heal" then return end
    local old = tonumber(getChatVar(id, "hp")) or 0
    local hp = health.heal(old, 10, 100)
    setChatVar(id, "hp", tostring(hp))
    alertNormal(id, ui.healthText(hp))
end
```

### Resolution and generated files

1. Use a literal module name such as `require("rules.health")` or `require 'ui'`. The collector scans literal imports, so a computed string may be missed.
2. Dotted names are resolved under the main script directory first. Bare names are tried relative to the importing file first, then the root. Avoid duplicate module names.
3. The validator gathers dependencies and builds `.metadata/build/main.lua`. It compares the existing content hash before writing a replacement.
4. When writing a new bundle, BotMaker records the original source path in `settings.yaml` under `__path` and can point the first Lua effect at the generated bundle.
5. Edit the original files. If the reference already points at a bundle, check `__path` and the original source before troubleshooting the generated file. Keep source modules and metadata together when moving the project.

## Recipes

### HP with a lower bound

A user command changes state once per input. Set `hp=100` in the character defaults if desired. Display the current value with `{{getvar::hp}}`.

```lua
function onInput(id)
    local text = getUserLastMessage(id)
    local amount = tonumber(text:match("^/damage (%d+)$"))
    if not amount then return end
    local hp = tonumber(getChatVar(id, "hp")) or 100
    setChatVar(id, "hp", tostring(math.max(0, hp - amount)))
end
```

Try `/damage 15`, then `/damage 200`. Starting at 100, the expected values are 85 and 0. A later turn must not reset zero to 100.

### Emotion tracking

```lua
function onOutput(id)
    local text = getCharacterLastMessage(id)
    local mood = text:match("%[mood:([%w_]+)%]")
    local allowed = {happy = true, neutral = true, sad = true}
    if mood and allowed[mood] then
        setChatVar(id, "mood", mood)
    end
end
```

Use `{{emotion::{{getvar::mood}}}}` in a display context that evaluates CBS before assets. Set a default mood and register the same names in `emotionImages`. Storing a variable alone does not switch the portrait.

### Match literal punctuation

```lua
function onOutput(id)
    local text = getCharacterLastMessage(id)
    if text:find("100%", 1, true) then
        setChatVar(id, "complete", "yes")
    end
end
```

In Lua pattern mode a literal percent sign is `%%`. A dangling `%` causes a malformed pattern error. For literal search use the fourth `find` argument as shown. JavaScript regular expressions from `customscript.json` follow different rules.

## Troubleshooting

| Symptom | Check |
|---|---|
| Nothing runs | Confirm the active project, `triggerversion`, first effect type and resolved `code` path. Look for Lua errors in the console. |
| A button calls the wrong action | Inspect the rendered attribute. Use `risu-btn` for the Lua callback and `risu-trigger` for a named manual trigger. |
| A value changes every redraw | Move state changes from `editDisplay` into an input, output or button handler. |
| Chat edits silently fail | Pass the current access key. Display callbacks cannot perform ordinary guarded chat writes. |
| Sending continues after `stopChat(id)` | Check the execution mode and timing. It sets a stop flag and cannot undo a completed request. |
| Attempt to call a missing `await` | Check whether a Lua wrapper already returned the decoded result. |
| A module appears stale | Check literal imports, excluded modules, the source path in `__path` and the bundle output. |
| An external edit disappears | Wait for local edits to finish saving before editing the same file. Reload may replace the character object. Back up the folder, including hidden metadata. |

### Implementation references

In the repository, see `src/ts/process/scriptings.ts` for access checks and the Lua bridge, `src/ts/process/triggers.ts` for event processing, `src/lib/ChatScreens/Chat.svelte` for interactions and `src/ts/BotMaker/SaveFolderValidator.ts` for normalization and bundling. `public/lua/risuai-types.lua` provides editor annotations. The runtime implementation takes precedence when the annotations lag behind.
