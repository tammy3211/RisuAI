# Character assets

[Registration](#registration) · [Emotions](#emotions) · [Media](#media) · [Dynamic selection](#dynamic-selection) · [Card export](#card-export) · [Troubleshooting](#troubleshooting)

An asset has a file path and, for expressions and additional media, a name used by the renderer. Copying a file into the project and registering the name are separate steps.

## Registration

Store media under the character folder. The current folder adapter recognizes these three prefixes.

```text
assets/
├── icon/
│   └── portrait.png
├── emotions/
│   ├── neutral.png
│   ├── happy.png
│   └── sad.png
└── other/
    ├── scenes/
    │   ├── atrium.webp
    │   └── stacks.webp
    ├── key.png
    ├── entrance.mp4
    ├── bell.mp3
    ├── theme.mp3
    └── title.woff2
```

### Example character.json fields

Merge the fields you use into the existing character. The names and files below are examples. Supply each referenced file or omit that row.

```json
{
  "image": "assets/icon/portrait.png",
  "viewScreen": "emotion",
  "emotionImages": [
    ["neutral", "assets/emotions/neutral.png"],
    ["happy", "assets/emotions/happy.png"],
    ["sad", "assets/emotions/sad.png"]
  ],
  "additionalAssets": [
    ["atrium", "assets/other/scenes/atrium.webp", "webp"],
    ["stacks", "assets/other/scenes/stacks.webp", "webp"],
    ["brass_key", "assets/other/key.png", "png"],
    ["entrance", "assets/other/entrance.mp4", "mp4"],
    ["bell", "assets/other/bell.mp3", "mp3"],
    ["theme", "assets/other/theme.mp3", "mp3"],
    ["title_font", "assets/other/title.woff2", "woff2"]
  ]
}
```

| Field | Shape | Role |
|---|---|---|
| `image` | Path string | Character avatar |
| `emotionImages` | List of `[name, path]` pairs | Expressions and inline emotion images |
| `additionalAssets` | List of `[name, path, extension]` triples | Other images, clips, audio and fonts |
| `ccAssets` | Card asset records | Imported or exported card metadata |

Use character-root paths with forward slashes. Media paths are strings. The `{"$ref": "..."}` notation used to load a Markdown file would ask the parser to read the target as content. Use the extension without a dot and keep it consistent with the actual file format.

### Names and paths

- Keep names short and stable. A descriptive name such as `brass_key` can survive a file rename if you update the path in the tuple.
- Match the actual capitalization of folders and files. Case-insensitive CBS lookup does not correct a filesystem path.
- Avoid reusing the same name for unrelated media. Names from modules and the character can enter the same lookup table.
- When planning unprovided images, document the expected file and its purpose in the character README. Mark which files are placeholders.

## Emotions

For the emotion view set `viewScreen` to `emotion`. Other individual-character modes are `none` and `imggen`. To put an expression directly in a rendered message, use the emotion name.

```text
{{emotion::happy}}
```

A textual cue such as `[mood:happy]` has no inherent effect. To interpret it with an output rule, add this entry to `data` in `scripts/customscript.json`.

```json
{
  "comment": "Smile when the response contains a happy marker",
  "type": "editoutput",
  "in": "\\[mood:happy\\]",
  "out": "@@emo happy",
  "ableFlag": true,
  "flag": "g"
}
```

The `@@emo` action checks the exact emotion label. It changes the expression and does not strip the cue. A separate `editdisplay` rule can hide it. For example, use the same pattern with an empty replacement. See [regex commands](customscript-guide.md#commands).

The inline emotion lookup lowercases the label. Duplicate emotion keys overwrite the earlier lookup entry. For dependable results use a unique name per expression.

## Media

### Images and paths

| CBS | Output |
|---|---|
| `{{image::brass_key}}` | Image inside the renderer's inlay wrapper |
| `{{img::brass_key}}` | An image element without that wrapper |
| `{{asset::brass_key}}` | A video for a recognized video extension, otherwise an image |
| `{{raw::brass_key}}`, `{{path::brass_key}}` | Resolved URL for an attribute or CSS value |
| `{{source::char}}`, `{{source::user}}` | Current character or user portrait URL |

Use a full image token in message text and a URL token inside `src`.

```html
<figure class="library-item">
  <img src="{{path::brass_key}}" alt="A key with a worn brass handle">
  <figcaption>The key to the west door</figcaption>
</figure>
```

### Backgrounds and fonts

`{{bg::atrium}}` generates a covering background in background rendering mode. In ordinary message markup use a CSS background on a named container.

```html
<style>
@font-face {
  font-family: "LibraryTitle";
  src: url("{{path::title_font}}");
}
.library-scene {
  background-image: url("{{raw::atrium}}");
  background-position: center;
  background-size: cover;
  padding: 1em;
}
.library-scene .caption {
  font-family: "LibraryTitle", sans-serif;
  background: rgba(0,0,0,.75);
  color: white;
}
</style>
<div class="library-scene"><span class="caption">Atrium</span></div>
```

Put reusable styles in `content/backgroundHTML.md`. See [HTML and CSS](html-guide.md) for selector scoping.

### Video and audio

| CBS | Behavior |
|---|---|
| `{{video::entrance}}` | Looping video with controls and autoplay requested |
| `{{video-img::entrance}}` | Muted looping video without visible controls |
| `{{asset::entrance}}` | Muted video when the registered extension is recognized |
| `{{audio::bell}}` | Audio element with controls, autoplay and looping |
| `{{bgm::theme}}` | Background music control for RisuAI |

The renderer currently recognizes `mp4`, `webm`, `avi`, `m4p` and `m4v` for automatic video selection. It emits `video/mp4` for generated video sources and `audio/mpeg` for audio. Test the actual codec and browser. MP4 and MP3 are straightforward starting points. Browsers can block autoplay, especially with sound. Use the dedicated audio syntax for an MP3.

## Dynamic selection

### Use a chat variable

Give `location` a default value and update it from a [Lua button](triggerscript-guide.md#buttons-and-forms). In a context that expands CBS before rendering assets, choose one of the registered scenes.

```text
{{#when::location::vis::Stacks}}
{{image::stacks}}
{{:else}}
{{image::atrium}}
{{/when}}
```

Start with a literal token to confirm the asset loads. Then add the condition. An unset variable can resolve to the string `null`, which selects the fallback above.

### Matching and variants

The parser indexes additional asset labels in lowercase. A missing exact match can trigger approximate matching depending on `legacyMediaFindings` and `assetMaxDifference`. Similar labels may therefore show an unexpected image. Prefer exact names.

For deliberate variants, give multiple files the same label and extension.

```json
{
  "additionalAssets": [
    ["window", "assets/other/window_day.webp", "webp"],
    ["window", "assets/other/window_night.webp", "webp"]
  ]
}
```

The renderer groups paths under the first extension for that name and uses a seeded choice for the message. A redraw need not change the result. If a scene must follow a particular time of day, register separate labels and select them explicitly.

### Inspect the registered names

- `{{emotionlist}}` lists expression labels.
- `{{assetlist}}` lists additional asset labels.
- `{{moduleassetlist::namespace}}` queries a module namespace.

These lookups expose names rather than file contents. A missing source can return empty text. A listed name confirms registration, not that the file exists or decodes correctly.

## Card export

The V3 exporter starts with existing `ccAssets` metadata, adds `x-risu-asset` records for additional media and `emotion` records for expressions, and handles the main icon separately. Preserve imported metadata. A representative record looks like this.

```json
{
  "type": "icon",
  "uri": "ccdefault:",
  "name": "main",
  "ext": "png"
}
```

For a portable card, open the source project, export it, and import into a separate test character. Verify the avatar, at least one emotion, an additional image and a media clip. An exported card does not preserve the complete source tree or test conversations. Keep a separate copy of the project including hidden files.

## Troubleshooting

| Symptom | First check |
|---|---|
| Blank output | Compare the name against the registry, then check the actual file under the selected folder |
| A placeholder replaces the image | Check the application's image-hiding option, including CSS background images |
| The wrong image appears | Look for approximate matches, module collisions and duplicate names |
| An updated image looks unchanged | The renderer and browser cache URLs. Try a distinct filename and update the registered path. |
| A file remains after removing a row | Removing registration may leave the file on disk. Check other references before deleting it. |
| An upload replaced a file | Two uploads using the same destination path can overwrite one another. Use distinct filenames. |

Repository references: `src/ts/parser/parser.svelte.ts` handles rendering, `src/ts/globalApi.svelte.ts` routes folder assets, `src/ts/BotMaker/SaveFolderFileManager.ts` writes files, and `src/ts/characterCards.ts` handles card conversion.
