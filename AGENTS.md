# RisuAI and BotMaker agent guide

[한국어](.docs/ko/AGENTS.md) · [Project README](README.md) · [Character template](public/defaultbot/README.md)

## Project Overview

RisuAI is a cross-platform AI chatting application built with:
- **Frontend**: Svelte 5 + TypeScript
- **Desktop**: Tauri 2.5 (Rust backend)
- **Build Tool**: Vite 8
- **Styling**: Tailwind CSS 4
- **Package Manager**: pnpm

The application allows users to chat with various AI models (OpenAI, Claude, Gemini, and more) through a single unified interface. It features a rich user interface with support for themes, plugins, custom assets, and advanced memory systems.

For questions about behavior, read the implementation and cite files and line numbers. Only modify code when asked. For character work, read the project README and the relevant feature guides before editing.

## Directory Structure

```
RisuAI/
├── src/                    # Main application source code
│   ├── ts/                 # TypeScript business logic
│   ├── lib/                # Svelte UI components
│   ├── lang/               # Internationalization (i18n)
│   └── etc/                # Documentation and extras
├── src-tauri/              # Tauri desktop backend (Rust)
├── server/                 # Self-hosting server implementations
│   ├── node/               # Node.js server (current)
│   └── hono/               # Hono framework server (future)
├── save/                   # Local BotMaker projects, ignored by Git
├── .docs/ko/               # Korean project and character guides
├── public/                 # Static assets
├── dist/                   # Build output
├── resources/              # Application resources
└── .github/workflows/      # CI/CD pipelines
```

### Source Code Structure (`/src`)

#### `/src/ts` - TypeScript Business Logic

| Directory/File | Purpose |
|----------------|---------|
| `BotMaker/` | Folder projects, file references, validation, Lua bundling and synchronization |
| `storage/` | Data persistence layer (database, save files, platform adapters) |
| `process/` | Core processing logic (chat, requests, memory, models) |
| `plugins/` | Plugin system (API v3.0, sandboxing, security) |
| `gui/` | GUI utilities (colorscheme, highlight, animation) |
| `drive/` | Cloud sync and backup |
| `translator/` | Translation system |
| `model/` | Model definitions and integrations |
| `sync/` | Multi-user synchronization |
| `cbs.ts` | Curly Braced Syntax (CBS) functions |
| `characterCards.ts` | Character card import/export |
| `parser/parser.svelte.ts` | Message parsing |
| `stores.svelte.ts` | Svelte stores for state management |
| `globalApi.svelte.ts` | Global API methods |
| `bootstrap.ts` | Application initialization |

#### `/src/ts/process` - Core Processing

| Directory/File | Purpose |
|----------------|---------|
| `index.svelte.ts` | Main chat processing orchestration |
| `request/` | API request handlers (OpenAI, Anthropic, Google) |
| `memory/` | Memory systems (HypaMemoryV2/V3, SupaMemory, HanuraiMemory) |
| `models/` | AI model integrations (NAI, OpenRouter, Ooba, local models) |
| `templates/` | Prompt templates and formatting |
| `mcp/` | Model Context Protocol support |
| `files/` | File handling (inlays, multisend) |
| `embedding/` | Vector embeddings |
| `lorebook.svelte.ts` | Lorebook/world info management |
| `scripts.ts` | Regex rules and replacements |
| `scriptings.ts` | Lua runtime and scripting APIs |
| `triggers.ts` | Event triggers |
| `stableDiff.ts` | Stable Diffusion integration |
| `tts.ts` | Text-to-speech |

#### `/src/lib` - Svelte UI Components

| Directory | Purpose |
|-----------|---------|
| `ChatScreens/` | Chat interface components |
| `UI/` | General UI components (GUI, NewGUI, Realm) |
| `Setting/` | Settings panels |
| `SideBars/` | Sidebar components (Scripts, LoreBook) |
| `Others/` | Miscellaneous components |
| `Mobile/` | Mobile-specific UI |
| `Playground/` | Testing/playground features |
| `LiteUI/` | Lightweight UI variant |

## Building and Running

### Prerequisites

- Node.js 22.13+ and pnpm
- Rust and Cargo (for Tauri builds)

### Development

```bash
# Web development server
pnpm dev

# Tauri desktop development
pnpm tauri dev
```

### Production Builds

```bash
# Web build
pnpm build

# Web build for hosting
pnpm buildsite

# Tauri desktop build
pnpm tauribuild
pnpm tauri build

# Hono server build
pnpm hono:build
```

### Type Checking

```bash
pnpm check
```

## Development Conventions

### Coding Style

- The project uses Prettier for code formatting
- Ensure code is formatted before committing

### State Management

The project uses Svelte 5 Runes system:
- `$state`, `$derived`, `$effect` for reactive state
- Svelte stores (writable, readable) in `stores.svelte.ts`

Key stores:
- `DBState` - Database state
- `selectedCharID` - Current character
- `settingsOpen`, `sideBarStore`, `MobileGUI` - UI state
- `loadedStore`, `alertStore` - Application state
- `DynamicGUI` - Responsive layout switching

### Styling & Theming

To ensure dynamic theme support across the app, always use the project's custom theme colors defined in `src/styles.css` when styling components with Tailwind CSS. If you need to check how these colors are dynamically managed or view available presets (like dark, light, cherry, etc.), reference `src/ts/gui/colorscheme.ts`. Only inspect this file when specifically working on theme-related logic.

Available custom theme colors include:
- `textcolor`, `textcolor2`
- `bgcolor`, `darkbg`, `darkbutton`, `selected`
- `borderc`, `darkborderc`
- `draculared`

You can safely apply Tailwind's opacity modifiers directly to these custom theme colors (e.g., `text-textcolor/90`, `bg-textcolor/5`, `border-textcolor/10`).

### Corner Radius

All Tailwind radius steps (`rounded`, `rounded-sm` … `rounded-4xl`) are multiplied by `--risu-radius-scale` (see `src/styles.css`). Do not hardcode radii:
- In markup, use the Tailwind steps or a role token: `rounded-control` for buttons and text fields, `rounded-check` for checkboxes, `rounded-track` for slider bars.
- In `<style>` blocks or inline styles, use `var(--radius-sm)`, `var(--radius-md)`, `var(--radius-lg)` and so on instead of `px`/`rem` values.
- Use `rounded-full` (unaffected by the scale) for circles and pills such as avatars, toggles and slider thumbs.
- HTML that is exported or copied out of the app may keep fixed values, since the variables do not exist outside RisuAI.

### File Naming Conventions

- `.svelte.ts` - Svelte 5 files with runes
- `.svelte` - Svelte component files
- Use camelCase for file names

### Testing

Run `pnpm check` for Svelte and TypeScript diagnostics. Use `pnpm test` for the Vitest suite or run targeted tests next to the implementation. For folder changes, start with `pnpm exec vitest run src/ts/BotMaker src/ts/storage/risuSave.test.ts`. Check UI behavior separately in the browser.

## Key Architectural Patterns

### Data Layer

- Database abstraction with multiple storage backends:
  - Tauri FS, LocalForage, Mobile, Node, OPFS
- Save file format: `.bin` files with encryption support
- Character cards: Import/export in various formats (.risum, .risup, .charx)

### Processing Pipeline

1. Chat processing in `process/index.svelte.ts`
2. Request handling with provider abstraction
3. Memory systems for context management
4. Lorebook integration for world info

### Plugin System (API v3.0)

- Iframe-based sandboxing for security
- SafeDocument/SafeElement wrappers for DOM access
- Plugin storage (save-specific and device-specific)
- Custom AI provider support
- Hot reload support for development

See `plugins.md` for comprehensive plugin development guide.

### UI Architecture

- Component-based with Svelte 5
- Responsive design with mobile/desktop variants
- Theme system with custom color schemes
- Multiple UI modes: Classic, WaifuLike, WaifuCut
- Dynamic GUI switching based on viewport
- No traditional router; uses conditional rendering in App.svelte
- In-app drag-and-drop uses custom MIME types to avoid conflicting with file imports; see `src/ts/dragTypes.ts`

## Supported AI Providers

- OpenAI (GPT series)
- Anthropic (Claude)
- Google (Gemini)
- DeepInfra
- OpenRouter
- AI Horde
- Ollama
- Ooba (Text Generation WebUI)
- Custom providers via plugins

## Internationalization

Supported languages:
- English (en)
- Korean (ko)
- Chinese Simplified (cn)
- Chinese Traditional (zh-Hant)
- Vietnamese (vi)
- German (de)
- Spanish (es)

Language files are located in `/src/lang/`.

## Deployment Targets

- **Web**: Vite static site
- **Desktop (Tauri)**: Windows (NSIS), macOS (DMG, APP), Linux (DEB, RPM, AppImage)
- **Docker**: Container (port 6001)
- **Self-hosted**: Node.js or Hono server

## Security

- Plugin sandboxing with iframe isolation
- DOM sanitization with DOMPurify
- Buffer encryption/decryption utilities
- CORS handling with proxy support
- Tauri HTTP plugin for native fetch

## Documentation

| File | Description |
|------|-------------|
| `README.md` | Main project documentation |
| `plugins.md` | Plugin development guide |
| `AGENTS.md` | AI assistant documentation |
| `src/ts/plugins/migrationGuide.md` | Plugin API migration guide |
| `server/hono/README.md` | Hono server documentation |
| `server/node/readme.md` | Node server documentation |

## Contribution Guidelines

1. Follow the existing coding style and conventions
2. Run `pnpm check` before submitting a pull request
3. Ensure your code is well-tested
4. Format code with Prettier before committing

## BotMaker architecture

This fork adds local file projects to the RisuAI application. Run `pnpm dev` and open `http://localhost:5174`. The Vite plugin in `vite.config.ts` mounts `server/saveApi.ts` at `/api/save`. A desktop build is optional for character development.

```text
src/ts/BotMaker/
├── saveFolderLoader.svelte.ts
├── folderRegistry.ts
├── saveFolderSync.ts
├── MockCharParser.ts
├── MockCharacterDB.svelte.ts
├── SaveFolderValidator.ts
├── SaveCharacterFileManager.ts
├── SaveFolderFileManager.ts
└── luabundle/
```

1. **Discovery and selection.** `src/lib/SideBars/Sidebar.svelte` lists projects through the loader. The first selection parses the project. Opening it again selects its existing runtime instance. Resolve ownership with `folderFor(char)`. `selectedCharID` is an array index and `chaId` identifies the character. Index zero is valid for any character.
2. **Parsing and validation.** `MockCharParser.ts` resolves references recursively and maps JSON pointers to source paths. `MockCharacterDB.svelte.ts` defines defaults and merges runtime data. The validator may create metadata, normalize triggers and write files. Skipping format updates still runs validation.
3. **Synchronization.** Sessions track snapshots, pending edits and source maps per character. Local edits are written through the file managers. The active folder is polled for modification time changes. The current reload path replaces the character object. Coordinate edits with the user to avoid overlapping writes.
4. **Storage.** `databaseForSave` filters registered folder projects before database encoding and backup. Keep the upstream `risuSave.ts` format compatible. Never classify a character by its name, `utilityBot` or position. An ID collision receives a temporary runtime ID without overwriting the existing character.
5. **Recovery.** Keep `.metadata/sync.json` with the project to preserve IDs and chats. `.metadata/settings.yaml` controls trigger format and bundling. Edit source modules, as `.metadata/build/main.lua` is generated. Git ignores `save/`, so back it up separately.

## Character creation guide

Act as a character designer and scenario writer. Turn the user's concept into a playable project with separate source files. Preserve existing lore and user edits. Keep technical notes in the character README and write in-world content in the referenced files.

### Character Directory Structure

All character data MUST be stored in `save/{character_name}/` with the following structure:

```
📁 save/{character_name}/
│
├── character.json              # Main metadata (name, tags and file references)
│                               # Long text should use $ref or be left empty
│
├── lorebook.json               # Lorebook index (keywords, activation conditions)
│                               # Content stored in content/lorebook/*.md
│
├── README.md                   # Character introduction, usage guide, creator notes
│
├── 📁 .docs/                   # Documentation and guides (optional)
│   ├── assets-guide.md         # Guide for using assets (images, audio, etc.)
│   ├── lorebook-guide.md       # Guide for creating lorebook entries
│   ├── customscript-guide.md   # Guide for custom scripts (regex)
│   ├── triggerscript-guide.md  # Guide for trigger scripts (Lua)
│   ├── html-guide.md           # HTML/CSS
│   └── curly-braced-syntax(cbs)-guide.md  # Guide for CBS template syntax
│
├── 📁 .metadata/
│   ├── settings.yaml           # Character settings
│   └── sync.json               # Synchronization data
│
├── 📁 content/                 # Core text content
│   ├── desc.md                 # Main prompt: appearance, personality, background, behavior
│   ├── firstMessage.md         # Opening dialogue
│   ├── backgroundHTML.md       # (Optional) HTML/CSS for chat background
│   │
│   ├── 📁 alternateGreetings/
│   │   └── greeting*.md        # Alternative opening dialogues
│   │
│   └── 📁 lorebook/
│       └── *.md                # Lorebook entry contents
│
├── 📁 scripts/
│   ├── triggerscript.json      # Trigger script configuration
│   ├── customscript.json       # Custom script configuration
│   │
│   ├── 📁 triggerscript/
│   │   └── main.lua            # Logic script for chat events
│   │
│   └── 📁 customscript/
│       └── accent.md           # Replacement text for a regex rule
│
└── 📁 assets/
    ├── 📁 icon/                # Character profile picture
    ├── 📁 emotions/            # Emotion sprites
    └── 📁 other/               # Other assets
```

---

### File Writing Guidelines

#### 1. Separation Principles

**CRITICAL RULES:**
- ✅ Description → `content/desc.md` (avoid putting in character.json)
- ✅ First message → `content/firstMessage.md` (avoid putting in character.json)
- ✅ Lorebook content → `content/lorebook/*.md` (indexed by lorebook.json)
- ✅ Use `$ref` in JSON files to reference external content
- 📝 Recommended to separate long content into separate files

#### 2. Content Quality Standards

**`content/desc.md` - Main Prompt:**
- Write narrative, immersive instructions for the LLM
- Use structured formats like `[Character("Name")]`, `[Appearance(...)]`
- Include specific behavior guidelines
- Be detailed and concrete, not just bullet points

**`content/firstMessage.md` - Opening Dialogue:**
- Include a strong hook to engage users
- Clearly express character personality and speech pattern
- Set the scene and context
- Make it easy for users to start conversation

**`lorebook.json` & `content/lorebook/*.md` - Worldbuilding:**
- lorebook.json: Define keywords and activation conditions
- content/lorebook/*.md: Write actual lore content
- Always create pairs: one JSON entry + one .md file
- Use for world settings, items, relationships, locations

#### 3. Reference System

character.json and lorebook.json use `$ref` to reference external files:

```json
{
  "desc": {
    "$ref": "content/desc.md"
  },
  "firstMessage": {
    "$ref": "content/firstMessage.md"
  }
}
```

```json
{
  "type": "risu",
  "ver": 1,
  "data": [
    {
      "key": "magic, mana",
      "comment": "Magic system",
      "insertorder": 100,
      "mode": "normal",
      "alwaysActive": false,
      "selective": false,
      "secondkey": "",
      "content": {
        "$ref": "content/lorebook/magic.md"
      }
    }
  ]
}
```

---

### Workflow and checks

1. Read `save/<folder>/README.md` and the relevant guides in its `.docs/` directory. For a new character, inspect [the template](public/defaultbot/) and copy it, including hidden guides, into a new folder. Never overwrite an existing project when creating another.
2. Record the character's name, creator information and tags where supported. Use the template for field names. Put appearance, personality, relationships and behavior in `content/desc.md`. Show how the character speaks and reacts under pressure.
3. Give the opening scene a concrete situation, a distinct voice and an invitation to respond. Use alternate greetings for other starting situations. Pair each lore entry with a Markdown file and test its keywords.
4. Read the [assets](public/defaultbot/.docs/assets-guide.md), [lorebook](public/defaultbot/.docs/lorebook-guide.md), [regex](public/defaultbot/.docs/customscript-guide.md), [Lua](public/defaultbot/.docs/triggerscript-guide.md), [CBS](public/defaultbot/.docs/curly-braced-syntax(cbs)-guide.md) or [HTML](public/defaultbot/.docs/html-guide.md) guide before using that feature. Specify placeholder paths for images the user will supply.
5. Create reference targets before adding links. Plain paths start at the character folder. `./` and `../` start at the containing JSON file. Check JSON syntax and every `$ref`, including nested references. Preserve unknown extension fields.
6. Update the character README with the premise, controls, triggers and creator notes. Report file changes and any missing assets. When testing the app, check a normal character at index zero, switch between two projects, edit a referenced file and verify that reopening does not duplicate the character. Distinguish automated checks from browser tests.
