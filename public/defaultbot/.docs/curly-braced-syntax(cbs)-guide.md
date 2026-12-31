# RisuAI CBS (Curly Braced Syntax)

This document is based on the original work by @Serblue.

[Data](#1-data-syntaxes) · [Time](#2-time-syntaxes) · [Media](#3-asset-and-media-syntaxes) · [Math](#4-math-syntaxes) · [Strings](#5-string-syntaxes) · [Display](#7-ui-and-display-syntaxes) · [Variables](#12-variable-syntaxes) · [Arrays](#13-enhanced-array-syntaxes) · [Blocks](#15-block-syntaxes) · [Recipes](#recipes)

## Reading a template

CBS substitutes values in character descriptions, greetings, lore entries and many script replacements. Each call uses double braces. Separate arguments with `::`. In the reference below A, B and C are placeholders.

```text
{{char}} hands {{user}} the key.
Room: {{getvar::location}}
Remaining charges: {{calc::{{getvar::charges}}-1}}
```

Initialize `charges` before using it in arithmetic. The calculation displays a value without writing it back. Rendering text, building the prompt and executing a trigger have different capabilities.

| Goal | Start here |
|---|---|
| Read a saved value | `{{getvar::hp}}` |
| Compare two strings | `{{equal::West::west}}` yields `0` |
| Display an image | `{{image::atrium}}` in a media-aware view |
| Keep data between turns | Set a chat variable in a [trigger](triggerscript-guide.md#variables) |
| Preserve a value as it was in an old reply | Capture it in the stored reply and use [regex groups](customscript-guide.md#patterns) |
| Print an expression as text | `{{#escape}}{{user}}{{/escape}}` |

Use the documented lowercase function names. Case handling of a function name says nothing about the case sensitivity of its arguments. In particular, `equal` compares strings exactly.

## 1. Data Syntaxes

### Basic Information
- `{{char}}` / `{{bot}}` - Returns current character's name or nickname
- `{{user}}` - Returns current user's name
- `{{description}}` / `{{chardesc}}` - Returns character's description field
- `{{personality}}` / `{{charpersona}}` - Returns character's personality field
- `{{scenario}}` - Returns character interaction scenario/setting
- `{{exampledialogue}}` / `{{example_dialogue}}` / `{{examplemessage}}` - Returns character's example dialogues/messages
- `{{persona}}` / `{{userpersona}}` - Returns user persona description
- `{{lorebook}}` / `{{worldinfo}}` - Lists serialized character, chat and module lore entries before activation and token filtering.

### Chat Related
- `{{trigger_id}}` / `{{triggerid}}` - Returns the ID value of the element that triggered manual trigger
- `{{previouscharchat}}` / `{{lastcharmessage}}` - Returns last message sent by character
- `{{previoususerchat}}` / `{{lastusermessage}}` - Returns last message sent by user
- `{{history}}` / `{{messages}}` - Returns chat history as JSON array
- `{{chatindex}}` / `{{chat_index}}` - Returns current message index as string
- `{{lastmessage}}` - Returns content of last message in current chat
- `{{lastmessageid}}` / `{{lastmessageindex}}` - Returns index of last message
- `{{previouschatlog}}` / `{{previous_chat_log}}` - Returns message content at specified index
- `{{firstmsgindex}}` / `{{first_msg_index}}` - Returns `-1` for the main greeting and `0` for the first alternate greeting, increasing by one for each subsequent alternative
- `{{userhistory}}` / `{{user_history}}` - Returns all user messages in current chat as JSON array
- `{{charhistory}}` / `{{char_history}}` - Returns all character messages in current chat as JSON array

### System Information
- `{{model}}` - Returns ID of currently selected AI model (e.g., "gpt-4", "claude-3")
- `{{axmodel}}` - Returns currently selected auxiliary model ID
- `{{role}}` - Returns role of current message ("user", "char", "system")
- `{{maxcontext}}` - Returns maximum context length setting as string
- `{{screenwidth}}` / `{{screen_width}}` - Returns current screen/viewport width as pixel string
- `{{screenheight}}` / `{{screen_height}}` - Returns current screen/viewport height as pixel string

### System Prompts
- `{{authornote}}` - Read the author note, with the template default as a fallback.
- `{{mainprompt}}` / `{{main_prompt}}` / `{{systemprompt}}` - Returns main system prompt provided to AI model
- `{{jb}}` / `{{jailbreak}}` - Returns jailbreak prompt text
- `{{globalnote}}` / `{{ujb}}` - Returns global note (system note) text

## 2. Time Syntaxes

### Basic Time
- `{{time}}` - Returns current local time in HH:MM:SS format
- `{{date}}` - Returns current date in YYYY-M-D format
- `{{isotime}}` - Returns current UTC time in HH:MM:SS format
- `{{isodate}}` - Returns current UTC date in YYYY-M-D format
- `{{unixtime}}` - Returns current Unix timestamp as second-based string

### Message Time
- `{{messagetime}}` / `{{message_time}}` - Returns time when current message was sent in local time format
- `{{messagedate}}` / `{{message_date}}` - Returns date when current message was sent in local date format
- `{{messageidleduration}}` / `{{message_idle_duration}}` - Time interval (HH:MM:SS) between current message and previous user message
- `{{idleduration}}` / `{{idle_duration}}` - Elapsed time (HH:MM:SS) since user's last message
- `{{messageunixtimearray}}` / `{{message_unixtime_array}}` - Returns all message timestamps as JSON array

## 3. Asset and Media Syntaxes

### Asset Display
- `{{asset::A}}` - Display a recognized video as a muted loop, otherwise display an image
- `{{emotion::A}}` - Display emotion image A as image element
- `{{audio::A}}` - Display audio asset A as audio element
- `{{bg::A}}` - Display background image A as background image element
- `{{bgm::A}}` - Insert background music control element
- `{{video::A}}` - Display video asset A as video element
- `{{video-img::A}}` - Display video asset A like an image
- `{{image::A}}` - Display image asset A as image element
- `{{img::A}}` - Display A as unstyled image element
- `{{path::A}}` / `{{raw::A}}` - Returns path data of additional asset A

### Inlay Assets
- `{{inlay::A}}` - Display unstyled inlay asset A (not inserted into model request)
- `{{inlayed::A}}` - Display styled inlay asset A (not inserted into model request)
- `{{inlayeddata::A}}` - Display styled inlay asset A (inserted into model request)

### Asset Lists
- `{{assetlist}}` - Returns current character's additional asset names as JSON array
- `{{emotionlist}}` - Returns current character's emotion image names as JSON array
- `{{chardisplayasset}}` - Returns character display asset names as JSON array
- `{{source::A}}` - Returns profile source URL of user or character (A is "user" or "char")

## 4. Math Syntaxes

### Basic Calculation
- `{{calc::A}}` / `{{? A}}` - Evaluate math expression A and return result as string

### Comparison Functions
- `{{equal::A::B}}` - Returns "1" if A equals B, "0" otherwise (string comparison)
- `{{notequal::A::B}}` / `{{not_equal::A::B}}` - Returns "1" if A differs from B, "0" otherwise (string comparison)
- `{{greater::A::B}}` - Returns "1" if A > B, "0" otherwise (numeric comparison)
- `{{less::A::B}}` - Returns "1" if A < B, "0" otherwise (numeric comparison)
- `{{greaterequal::A::B}}` / `{{greater_equal::A::B}}` - Returns "1" if A >= B, "0" otherwise (numeric comparison)
- `{{lessequal::A::B}}` / `{{less_equal::A::B}}` - Returns "1" if A <= B, "0" otherwise (numeric comparison)

### Logic Functions
- `{{and::A::B}}` - Returns "1" only when both A and B are "1"
- `{{or::A::B}}` - Returns "1" if either A or B is "1"
- `{{not::A}}` - Returns "0" if A is "1", "1" otherwise

### Math Functions
- `{{pow::A::B}}` - Returns A to the power of B
- `{{floor::A}}` - Returns largest integer less than or equal to A
- `{{ceil::A}}` - Returns smallest integer greater than or equal to A
- `{{abs::A}}` - Returns absolute value of A
- `{{round::A}}` - Rounds A to nearest integer
- `{{remaind::A::B}}` - Returns remainder of A divided by B (typo preserved)

### Aggregate Functions
- `{{min::A::B::C...}}` - Returns minimum numeric value
- `{{max::A::B::C...}}` - Returns maximum numeric value
- `{{sum::A::B::C...}}` - Returns sum of all numeric values
- `{{average::A::B::C...}}` - Returns arithmetic mean of all numeric values

### Number Formatting
- `{{fixnum::A::B}}` / `{{fixnumber::A::B}}` - Rounds number A to B decimal places
- `{{tonumber::A}}` - Extracts numeric characters (0-9) and decimal point from string A

## 5. String Syntaxes

### String Tests
- `{{startswith::A::B}}` - Returns "1" if string A starts with B, "0" otherwise
- `{{endswith::A::B}}` - Returns "1" if string A ends with B, "0" otherwise
- `{{contains::A::B}}` - Returns "1" if string A contains B, "0" otherwise

### String Conversion
- `{{lower::A}}` - Converts all characters in A to lowercase
- `{{upper::A}}` - Converts all characters in A to uppercase
- `{{capitalize::A}}` - Converts only first character of A to uppercase
- `{{trim::A}}` - Removes leading and trailing whitespace from A
- `{{reverse::A}}` - Reverses character order of string A
- `{{replace::A::B::C}}` - Replaces all occurrences of B with C in A
- `{{length::A}}` - Returns length of string A as number

### Unicode Processing
- `{{unicodeencode::A}}` / `{{unicode_encode::A}}` - Returns Unicode code point of first character in A
- `{{unicodedecode::A}}` / `{{unicode_decode::A}}` - Converts Unicode code point A to corresponding character
- `{{u::A}}` / `{{ue::A}}` - Converts hexadecimal Unicode code A to character

## 6. Formatting Syntaxes

### Line Breaks
- `{{br}}` / `{{newline}}` - Returns literal newline character (\n)
- `{{cbr}}` / `{{cnl}}` / `{{cnewline}}` - Returns escaped newline character (\\n)

### Empty Content
- `{{blank}}` / `{{none}}` - Returns empty string

### Bracket Display
- `{{decbo}}` / `{{bo}}` - Display { not parsed as CBS
- `{{decbc}}` / `{{bc}}` - Display } not parsed as CBS
- `{{displayescapedbracketopen}}` / `{{debo}}` / `{{(}}` - Display ( without interfering with parsing
- `{{displayescapedbracketclose}}` / `{{debc}}` / `{{)}}` - Display ) without interfering with parsing
- `{{displayescapedanglebracketopen}}` / `{{deabo}}` / `{{<}}` - Display < without interfering with HTML parsing
- `{{displayescapedanglebracketclose}}` / `{{deabc}}` / `{{>}}` - Display > without interfering with HTML parsing
- `{{displayescapedcolon}}` / `{{dec}}` / `{{:}}` - Display : not parsed as CBS separator
- `{{displayescapedsemicolon}}` / `{{;}}` - Display ; without interfering with parsing

## 7. UI and Display Syntaxes

### Interactive Elements
- `{{button::A::B}}` - Create a button labeled A with `risu-trigger` pointing to manual trigger B
- `{{risu::A}}` - Display RisuAI logo at A pixel size (default 45px)

### File Display
- `{{file::A::B}}` - Display mode: Display filename A in formatted div. Otherwise: Decode base64 content B to UTF-8 text

### Comments and Documentation
- `{{comment::A}}` - Display comment A in formatted div in display mode
- `{{hiddenkey::A}}` - Acts as lorebook activation key but not included in model request
- `{{//A}}` - Comment A removed during parsing

### Special Display
- `{{tex}}` - Render TeX/LaTeX mathematical expressions
- `{{ruby}}` - Ruby annotations (pronunciation display)
- `{{codeblock}}` - Display code blocks
- `{{bkspc}}` - Backspace character
- `{{erase}}` - Erase text
- `{{__}}` - Display underscore

## 8. Random and Probability Syntaxes

### Random Generation
- `{{random}}` - Returns random number between 0 and 1
- `{{randint::A::B}}` - Returns random integer between A and B (inclusive). Returns "NaN" for invalid arguments
- `{{pick::A::B...}}` - Choose deterministically for the current character, chat and message count
- `{{roll::A}}` - Simulate dice roll using RPG notation (XdY). Defaults to 1d6 without arguments. Single number treated as number of sides
- `{{rollp::A}}` - Similar to roll but uses hash-based randomization for consistent results within same message
- `{{dice::A}}` - Simulate dice roll using standard RPG notation. Returns sum of all dice
- `{{hash::A}}` - Generate deterministic 7-digit hash from input A. Same input always generates same output

## 9. Module and Asset Syntaxes

### Module Information
- `{{module_enabled::A}}` / `{{moduleenabled::A}}` - Returns "1" if module with namespace A is enabled, "0" otherwise
- `{{module_assetlist::A}}` / `{{moduleassetlist::A}}` - Returns JSON array of asset names available in module A. Returns empty string if module not found

## 10. Metadata Syntaxes

### System Metadata
- `{{metadata::mobile}}` - Returns "1" if mobile device, "0" otherwise
- `{{metadata::local}}` - Returns "1" if local/Tauri app, "0" otherwise
- `{{metadata::node}}` - Returns "1" if node server, "0" otherwise
- `{{metadata::risutype}}` - Returns type: 'local', 'node', or 'web'

### Version Information
- `{{metadata::version}}` - Returns full version string
- `{{metadata::majorversion}}` / `{{metadata::majorver}}` / `{{metadata::major}}` - Returns major version number

### Language and Localization
- `{{metadata::language}}` / `{{metadata::locale}}` / `{{metadata::lang}}` - Returns current language setting
- `{{metadata::browserlanguage}}` / `{{metadata::browserlocale}}` / `{{metadata::browserlang}}` - Returns browser's language setting

### Model Information
- `{{metadata::modelshortname}}` - Returns model's short name
- `{{metadata::modelname}}` - Returns model's full name
- `{{metadata::modelinternalid}}` - Returns model's internal ID
- `{{metadata::modelformat}}` - Returns model's format type
- `{{metadata::modelprovider}}` - Returns model's provider
- `{{metadata::modeltokenizer}}` - Returns model's tokenizer
- `{{metadata::maxcontext}}` - Returns maximum context setting

### Special Metadata
- `{{metadata::imateapot}}` - Easter egg: returns 🫖
- `{{iserror::A}}` - Returns "1" if A starts with "error:" (case insensitive), "0" otherwise

## 11. Conditional Syntaxes

### System State
- `{{prefill_supported}}` / `{{prefillsupported}}` / `{{prefill}}` - Returns "1" if current model ID starts with "claude", "0" otherwise (checks if Claude model)
- `{{jbtoggled}}` - Returns "1" if jailbreak toggle is enabled, "0" otherwise
- `{{isfirstmsg}}` / `{{isfirstmessage}}` - Returns "1" if current context is first message, "0" otherwise

### Collection Conditions
- `{{all::A::B::C...}}` - Returns "1" if all provided values are "1", "0" otherwise. Logical AND operation (single parameter treated as array)
- `{{any::A::B::C...}}` - Returns "1" if any provided value is "1", "0" otherwise. Logical OR operation (single parameter treated as array)

## 12. Variable Syntaxes

### Chat Variables

Writes require `runVar` and are suppressed by `rmVar`. Initialize numeric values before using `addvar`.

- `{{getvar::A}}` - Return A from chat state, character defaults or template defaults, falling back to the string `null`
- `{{setvar::A::B}}` - Set chat variable A to B (only executes when runVar is true)
- `{{addvar::A::B}}` - Add numeric value B to chat variable A (only executes when runVar is true)
- `{{setdefaultvar::A::B}}` - Set variable A to B only when it doesn't exist or is empty

### Temporary Variables
- `{{tempvar::A}}` / `{{gettempvar::A}}` - Returns value of temporary variable A
- `{{settempvar::A::B}}` - Set temporary variable A to B

### Global Variables
- `{{getglobalvar::A}}` - Returns value of global variable A

### Control Flow
- `{{return::A}}` - Set return value to A and force terminate script

## 13. Enhanced Array Syntaxes

### Array Creation/Manipulation
- `{{makearray::A::B::C...}}` / `{{array::}}` / `{{a::}}` - Create JSON array with elements A, B, C...
- `{{arraylength::A}}` - Returns length of JSON array A as string
- `{{arrayelement::A::B}}` - Returns element at index B of array A
- `{{arraypush::A::B}}` - Returns array with element B added to end of array A
- `{{arraypop::A}}` - Returns array with last element removed from array A
- `{{arrayshift::A}}` - Returns array with first element removed from array A
- `{{arraysplice::A::B::C::D}}` - Modify array A: remove C elements from index B, insert D
- `{{arrayassert::A::B::C}}` - Set element C at index B of array A only when index is out of range

### Array Transformation
- `{{split::A::B}}` - Split string A by separator B and return as JSON array
- `{{join::A::B}}` - Join elements of JSON array A with separator B
- `{{spread::A}}` - Join elements of JSON array A with "::" separator
- `{{filter::A::B}}` - Filter array A with option B: "nonempty", "unique", or "all"

### Collection Operations
- `{{range::A}}` - Generate range based on array A parameters

## 14. Enhanced Dictionary Syntaxes

### Dictionary Manipulation
- `{{makedict::A=B::C=D...}}` / `{{dict::}}` / `{{object::}}` / `{{o::}}` / `{{d::}}` - Create JSON object with key=value pairs
- `{{dictelement::A::B}}` / `{{objectelement::A::B}}` - Returns value of key B in dictionary A
- `{{objectassert::A::B::C}}` / `{{dictassert::A::B::C}}` - Set property B of dictionary A to C when its current value is falsy, then return the updated JSON object
- `{{element::A::B}}` / `{{ele::A::B}}` - Navigate nested objects/arrays using path B

## 15. Block Syntaxes

### Conditional Blocks
- `{{#if_pure A}}...{{/if_pure}}` - Conditional statement preserving indentation/whitespace handling
- `{{#when A}}...{{/when}}` - Advanced conditional statement with operator support
- `{{:else}}` - Else statement for #when block

### Content Protection
- `{{#pure}}...{{/pure}}` - Display content without CBS processing (no longer recommended due to reparsing issues)
- `{{#puredisplay}}...{{/puredisplay}}` - Display content without CBS processing (useful for raw HTML)

### Iteration Blocks
- `{{#each A as B}}...{{/each}}` - Repeat content for each element in array A, read the current element with `{{slot::B}}`
- `{{slot::A}}` - Used to access specific slot or property in various CBS functions

### Function Blocks
- `{{position::A}}` - Define position for use with `@@position pt_name` decorator

## 16. Utility Syntaxes

### Number Conversion
- `{{fromhex::A}}` - Convert hexadecimal A to decimal
- `{{tohex::A}}` - Convert decimal A to hexadecimal

### Encryption/Decryption
- `{{xor::A}}` / `{{xorencrypt::A}}` / `{{xorencode::A}}` - Encrypt string A with XOR cipher using 0xFF key, encode to base64
- `{{xordecrypt::A}}` / `{{xordecode::A}}` - Decrypt base64-encoded XOR string A to original text
- `{{crypt::A}}` / `{{crypto::A}}` / `{{caesar::A}}` - Caesar cipher with default shift 32768

## Recipes

### Branch on a variable

Use `#when` for new conditions. A simple true branch accepts `1` or `true`. Compare numeric strings explicitly when a value can be larger than one. Use `{{:else}}` for a fallback.

```cbs
{{#when::{{getvar::level}}::>=::5}}
The archivist opens the restricted shelves.
{{:else}}
The archivist points to the public catalog.
{{/when}}
```

| Opening expression | Test |
|---|---|
| `{{#when::A::is::B}}` | Equality |
| `{{#when::A::isnot::B}}` | Inequality |
| `{{#when::A::>::B}}` | Numeric comparison. Also supports `<`, `>=` and `<=`. |
| `{{#when::A::and::B}}`, `{{#when::A::or::B}}` | Combine conditions |
| `{{#when::not::A}}` | Negation |
| `{{#when::var::has_key}}` | Check whether a variable is true |
| `{{#when::location::vis::Stacks}}` | Compare a chat variable to a literal |
| `{{#when::toggle::show_stats}}` | Check a toggle |
| `{{#when::keep::A}}` | Keep whitespace inside the selected branch |

Close each block with `{{/when}}`. When debugging, replace the inner call with a known literal first.

### Iterate over names

```cbs
{{#each {{makearray::Atrium::Stacks::Garden}} as room}}
- {{slot::room}}
{{/each}}
```

Use `{{slot::room}}` inside the loop. `{{arrayelement::{{makearray::Atrium::Stacks}}::0}}` selects the first item. Out-of-range lookups can return the text `null`.

### Read a dictionary

```cbs
{{dictelement::{{makedict::name=Iris::rank=Archivist}}::rank}}
```

The expected result is `Archivist`. `makedict` splits each argument at its first equals sign and stores string values. A nested JSON value may need an additional decode step. For complex mutable data, prefer Lua `getState` and `setState` over several nested string conversions.

### Choose between random and stable output

Use `{{random::rain::fog::sun}}` when reevaluation may change the result. `{{pick::rain::fog::sun}}` seeds selection from the character, chat and message count. It can change as the conversation advances. For a choice that must persist throughout a quest, make it once and store it.

### Select a display asset

```cbs
{{#when::location::vis::Stacks}}
{{image::stacks}}
{{:else}}
{{image::atrium}}
{{/when}}
```

Check both labels in `{{assetlist}}` and supply the files. A media token needs a rendering context. A plain prompt string may follow a different processing path. See the [asset guide](assets-guide.md).

## Troubleshooting

| Symptom | Check |
|---|---|
| `null` appears in a panel | Check spelling and defaults. A missing chat variable can return the literal string `null`. |
| A counter never increments | `setvar`, `addvar` and `setdefaultvar` require `runVar` and are suppressed by `rmVar`. Use a trigger for reliable updates. |
| A counter increments repeatedly | Avoid side effects during rendering. Move the change to a single input or button event. |
| A message function returns an unexpected value | Check whether the caller supplied a message index, chat and role. |
| A button misses its Lua handler | CBS buttons use manual triggers. Use `risu-btn` for [Lua button dispatch](triggerscript-guide.md#buttons-and-forms). |
| A replacement appears literally | Check brace pairing and the processing stage. To expand CBS inside a regex pattern, enable `<cbs>` and `ableFlag`. |
| A lorebook looks larger than the final prompt | `lorebook` enumerates source entries. Actual activation and budget selection are separate. |

Repository references: `src/ts/cbs.ts` for registered functions, `src/ts/parser/chatVar.svelte.ts` for defaults and storage, `src/ts/parser/parser.svelte.ts` for rendering and `src/ts/parser/tests/cbs/` for executable cases.
