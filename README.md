# RisuAI with BotMaker

[한국어](.docs/ko/README.md) · [Agent guide](AGENTS.md) · [Upstream RisuAI](https://github.com/kwaroran/Risuai)

<picture>
  <img alt="RisuAI" src="https://raw.githubusercontent.com/kwaroran/Risuai/refs/heads/main/public/logo_typo_small.avif" width="400"/>
</picture>

[![Svelte](https://img.shields.io/badge/svelte-5-red?logo=svelte)](https://svelte.dev/) [![Typescript](https://img.shields.io/badge/typescript-5.9-blue?logo=typescript)](https://www.typescriptlang.org/) [![Tauri](https://img.shields.io/badge/tauri-2.5-%2324C8D8?logo=tauri)](https://tauri.app/) [![Vite](https://img.shields.io/badge/vite-8-%23646CFF?logo=vite)](https://vite.dev/) [![Tailwind CSS](https://img.shields.io/badge/tailwindcss-4-%2306B6D4?logo=tailwindcss)](https://tailwindcss.com/)

RisuAI (Risu) is a cross-platform chat application. Connect a model provider, create characters, and chat in a browser or the desktop app. For everyday use, visit [RisuAI](https://risuai.net) or download an [official release](https://github.com/kwaroran/Risuai/releases).

This fork adds **BotMaker**, a local workflow for people and AI agents to edit the same character project. Write dialogue in Markdown, review lorebook rules in JSON, and test Lua events in the RisuAI chat interface. The Save Folder API runs on this fork's Vite development server.

## RisuAI features

- **Models and plugins.** Use OpenAI, Claude, Gemini, DeepInfra, OpenRouter, Ooba and other providers. Plugins can add providers and interface features.
- **Characters and groups.** Chat with one or several characters, switch emotion images, and embed pictures, audio and video in messages or backgrounds.
- **Prompts and memory.** Arrange prompt sections, use variables and conditions, and activate lorebook entries by keyword. HypaMemory V2/V3 and SupaMemory help manage long conversations.
- **Presentation.** Customize output with regular expressions, choose Classic, WaifuLike or WaifuCut, and use the responsive interface on mobile devices.
- **Language and voice.** Translate incoming and outgoing messages and read replies aloud with text-to-speech.

## Screenshots

|         Screenshot 1         |         Screenshot 2         |
| :--------------------------: | :--------------------------: |
| ![Screenshot 1][screenshot1] | ![Screenshot 2][screenshot2] |
| ![Screenshot 3][screenshot3] | ![Screenshot 4][screenshot4] |

[screenshot1]: https://github.com/kwaroran/Risuai/assets/116663078/cccb9b33-5dbd-47d7-9c85-61464790aafe
[screenshot2]: https://github.com/kwaroran/Risuai/assets/116663078/30d29f85-1380-4c73-9b82-1a40f2c5d2ea
[screenshot3]: https://github.com/kwaroran/Risuai/assets/116663078/faad0de5-56f3-4176-b38e-61c2d3a8698e
[screenshot4]: https://github.com/kwaroran/Risuai/assets/116663078/ef946882-2311-43e7-81e7-5ca2d484fa90

## Run BotMaker locally

Use Node.js 22.13 or newer and the pnpm version specified in [package.json](package.json). If you already have this branch checked out, start with `pnpm install` in the repository root.

```bash
git clone --branch refactor/botmaker-folder-sessions https://github.com/tammy3211/Risuai.git
cd Risuai
pnpm install
pnpm dev
```

Open [localhost:5174](http://localhost:5174). Character editing requires no Tauri build. The development server can write files in `save/`. Keep it on a trusted network.

### Create and test a character

1. In the add-character dialog, choose **Create new Character in Save-Folder**. Alternatively, copy [public/defaultbot](public/defaultbot/) to `save/Evelyn/`, including hidden directories. Give the project its own folder.
2. Read its README, fill in `name` in `character.json` and write the description and opening scene in `content/`. Keep the template's file references intact.
3. Refresh the page after creating a folder so it appears under **Save Folder**. Open the character there and try the first conversation. The app creates missing runtime metadata on load.
4. To work with an AI agent, give it the project path and the behavior to change. For example, ask it to add a rule about a locked library to `lorebook.json`, put the text in `content/lorebook/library.md` and verify the reference. Test the keyword in chat.

### Check a character folder offline

From the repository root, run `pnpm bot:validate save/Evelyn`. To try the bundled template, run `pnpm bot:validate public/defaultbot`. Both commands work without a development server and leave files unchanged.

The validator starts at `character.json`, follows reachable `$ref` paths and checks optional `.metadata/settings.yaml`. Bare paths start at the character folder. Paths beginning with `./` or `../` start at the referring file's directory and must stay inside the character folder.

For example, `scripts/customscript.json#/data/0/out: missing required field` means the first regex rule needs an `out` value. Exit codes are `0` for success, `1` for a validation or read error and `2` for incorrect usage. The [schema](src/ts/BotMaker/character.schema.json) covers common fields, lorebooks, regex rules and trigger structure. The CLI does not execute Lua or test chat behavior.

Associate each file with its schema in your editor. Keep the schemas together with `common.schema.json` so relative links resolve. The CLI checks metadata only when present and treats `$ref` inside chat data as ordinary data.

| Character folder path | Schema |
| --- | --- |
| `character.json` | [character.schema.json](src/ts/BotMaker/character.schema.json) |
| `lorebook.json` | [lorebook.schema.json](src/ts/BotMaker/lorebook.schema.json) |
| `scripts/customscript.json` | [customscript.schema.json](src/ts/BotMaker/customscript.schema.json) |
| `scripts/triggerscript.json` | [triggerscript.schema.json](src/ts/BotMaker/triggerscript.schema.json) |
| `.metadata/settings.yaml` | [settings.schema.json](src/ts/BotMaker/settings.schema.json) |
| `.metadata/sync.json` | [sync.schema.json](src/ts/BotMaker/sync.schema.json) |

### Project layout

```text
save/Evelyn/
├── README.md
├── character.json
├── lorebook.json
├── .docs/
├── .metadata/
│   ├── settings.yaml
│   └── sync.json
├── content/
│   ├── desc.md
│   ├── firstMessage.md
│   ├── backgroundHTML.md
│   ├── alternateGreetings/
│   └── lorebook/
├── scripts/
│   ├── customscript.json
│   ├── customscript/
│   ├── triggerscript.json
│   └── triggerscript/main.lua
└── assets/
    ├── icon/
    ├── emotions/
    └── other/
```

### Character README example

**[Character name]** — Introduce the setting and opening scene in one sentence.

- **How to play** — Suggested settings, starting choices and what commands or buttons do.
- **Agent instructions** — Which details must remain consistent and what can be edited.
- **Creator notes** — Design goals and anything the next editor should watch for.

## Fields in character.json

| Fields | Purpose |
|---|---|
| `name`, `nickname` | Character name and optional chat alias |
| `desc` | Main description and behavior, usually in `content/desc.md` |
| `firstMessage`, `alternateGreetings` | Opening message and alternative scenes in `content/firstMessage.md` and `content/alternateGreetings/` |
| `personality`, `scenario`, `exampleMessage` | Personality, setting and sample dialogue. Avoid duplicating material in `desc`. |
| `creatorNotes`, `tags`, `source`, `creation_date` | Creator notes, tags, source and creation time |
| `systemPrompt`, `replaceGlobalNote`, `postHistoryInstructions` | System instructions, global note override and instructions after chat history |
| `globalLore`, `loreSettings` | Reference to `lorebook.json` and its activation settings |
| `customscript`, `triggerscript` | References to `scripts/customscript.json` and `scripts/triggerscript.json` |
| `backgroundHTML` | Background markup and shared styles in `content/backgroundHTML.md` |
| `viewScreen` | Display mode for individual characters, one of `none`, `emotion` or `imggen` |
| `image`, `emotionImages`, `additionalAssets`, `ccAssets` | Avatar, expressions, additional media and card asset metadata |
| `utilityBot` | Prompt behavior for utility bots, independent of folder storage |
| `defaultVariables` | Initial values, one `name=value` pair per line |
| `lowLevelAccess` | Additional permissions for certain script APIs |
| `onboarding` | Introductory form settings, disabled in the template |

Preserve unknown extension fields when editing existing cards. A model or prompt preset may use only some of these fields.

## Runtime data and settings

- `.metadata/sync.json` stores the character ID, chats, active chat and chat folders. Exported cards omit chat history.
- `.metadata/settings.yaml` selects the trigger format with `triggerversion` (`v1`, `v2` or `lua`). Set `useluabundle: true` to bundle Lua modules. It defaults to `false`.

## File references

```json
{
  "desc": {"$ref": "content/desc.md"},
  "firstMessage": {"$ref": "content/firstMessage.md"}
}
```

Paths without a leading dot start at the character folder. Inside `scripts/customscript.json`, `./customscript/accent.md` starts at the JSON file's directory. Use forward slashes. Create the target before linking it. If a reference fails, check the exact path and any duplicate filenames.

See the [character README](public/defaultbot/README.md) for the field reference. The [template](public/defaultbot/character.json) also shows the onboarding form, alternate greetings and script references.

## Saving and recovery

- Opening a folder registers a runtime character by `chaId`. Reopening it selects the existing instance. No array position is reserved. If a stored ID is already in use, the new instance gets a temporary ID.
- The editor writes changes back to project files. While a project is active, the app polls its modification time and reloads the character after the timestamp stabilizes. Avoid editing the same field in the UI and on disk at once. Concurrent edits can overwrite each other.
- Edit Lua source files rather than the generated `.metadata/build/main.lua`.
- **Back up the entire project folder**, including hidden files. Git ignores `save/`, and regular database saves and backups exclude registered folder characters. A character card does not contain the project's chat history.

## Guides and tests

[Agent workflow](AGENTS.md) · [Assets](public/defaultbot/.docs/assets-guide.md) · [Lorebooks](public/defaultbot/.docs/lorebook-guide.md) · [Regex](public/defaultbot/.docs/customscript-guide.md) · [Lua triggers](public/defaultbot/.docs/triggerscript-guide.md) · [CBS](public/defaultbot/.docs/curly-braced-syntax(cbs)-guide.md) · [HTML and CSS](public/defaultbot/.docs/html-guide.md)

```bash
pnpm check
pnpm exec vitest run src/ts/BotMaker src/ts/storage/risuSave.test.ts
```

## Upstream installation and community

The upstream Docker image serves the standard RisuAI web app at [localhost:6001](http://localhost:6001). Use the local development setup above for BotMaker's Save Folder API.

```bash
curl -L https://raw.githubusercontent.com/kwaroran/Risuai/refs/heads/main/docker-compose.yml | docker compose -f - up -d
```

[Upstream wiki](https://github.com/kwaroran/Risuai/wiki) · [Discord](https://discord.gg/JzP8tB9ZK8) · [Plugin development](plugins.md)
