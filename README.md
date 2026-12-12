# Deepam Suite (ദീപം)

A church presentation suite for Windows 10/11 and macOS, with full **Malayalam** support. Made by **Amiel Sam**. It has four modules in one app, plus a **Show** workspace for running the whole service:

| Module | What it does |
|---|---|
| **Live Beam** | Listens to the sermon on this computer, finds Bible references as they are spoken (in Malayalam or English, typed or spoken forms, paraphrases too) and puts them on screen in one keypress, or automatically. |
| **Songs** | Song library with Malayalam and Manglish search, section labels (പല്ലവി / അനുപല്ലവി / ചരണം), imports from other presentation programs, and *song follow*: the slide moves along as the congregation sings. |
| **Slides** | Turns sermon notes into slides, offline or with optional AI; themes, images, verse slides. |
| **Notes** | A congregation web app. People scan a QR code on their phones, see each scripture and slide as it is shown, take their own notes and keep a summary. No app store install is needed. |

The **Show** workspace (key `1`, opens first) puts it together: a **Library** on the left (songs, online song search, Bible, media, audio, overlays, timers, looks, Live Beam), the **Run sheet** of the service across the top, and the open item as a **cue list** — one row per slide with its words, colour-coded by section. Output is layered: a **background** (picture, looping video or colour) stays under every slide, the **slide** fades/slides/zooms in, and **overlays** (speaker name, logo, scrolling ticker, clock, countdown) sit on top. Each layer is cleared on its own. There is also a music/effects player with a metronome and countdown/stopwatch timers.

Also included: Bible reader with Malayalam (1910) and KJV in parallel, Greek/Hebrew lexicon (Strong's) with spoken detection ("ഗ്രീക്കിൽ അഗാപ്പെ…"), service plans, a stage display, an OBS lower-third, a phone remote, and live captions.

---

## Install and run (from source)

Requirements: **Node.js 20 or newer** (22 LTS recommended) on Windows 10/11, macOS 12+ (Intel or Apple Silicon) or Linux.

```bash
npm install
```

```bash
npm start
```

**AI models.** The installers built by GitHub Actions already contain the speech models (Whisper Small and Base) and the semantic-search model, so verse detection works offline right after installing. Only the optional *Whisper Large v3 Turbo* (about 1.6 GB, best Malayalam accuracy) downloads the first time you pick it, and then it works offline too.

When running from source, put the same models in place once while online:

```bash
npm run fetch-models:bundle
```

Other options: `npm run fetch-models -- --all` saves every speech model, including Large v3 Turbo, into this computer's data folder; `-- --model <name>` saves one model.

## Build installers

| Target | Command | Output (in `dist/`) |
|---|---|---|
| Windows 10/11 (x64; also runs on ARM PCs) | `npm run dist:win` | `Deepam-Suite-Setup-<ver>.exe` |
| macOS (Apple Silicon + Intel) | `npm run dist:mac` | `Deepam-Suite-<ver>-arm64.dmg`, `Deepam-Suite-<ver>-x64.dmg` |

Run `npm run fetch-models:bundle` first so the models are packed in (each installer is then roughly 1 GB). Build Windows installers on Windows and macOS installers on a Mac. The included GitHub Actions workflow (`.github/workflows/build.yml`) builds both on every push to `main`, on `v*` tags, or from the Actions tab by hand. Download the installers from the run's **Artifacts** section.

**Unsigned builds.** These builds are not code-signed with a paid certificate:
- *Windows*: SmartScreen may say "Windows protected your PC". Click **More info → Run anyway**.
- *macOS*: the app is ad-hoc signed. On first launch, right-click the app → **Open**, or run `xattr -cr "/Applications/Deepam Suite.app"`.
To sign properly, set `CSC_LINK`/`CSC_KEY_PASSWORD` (and Apple notarization variables) as described in the electron-builder code-signing docs.

## First-time setup in the app

1. **Settings → Displays**: choose the projector screen and, if you have one, the stage-display screen. Then turn on the *Projector* and *Stage* outputs.
2. **Settings → Speech**: language **Malayalam**, **English** or **Auto**; choose the model (Small is the default; *Large v3 turbo* is the most accurate if you have a good graphics card; *Moonshine* is a very fast English-only model).
   For the fastest and most accurate Malayalam on any computer, choose the **free cloud engine**: get a free key at console.groq.com/keys, paste it, press *Test connection*. It runs Whisper Large v3 Turbo and answers in well under a second (free plan: several hours of speech per day). If the internet drops, the built-in model takes over automatically. You can also point it at your own Whisper server on the church network.
3. **Settings → Church & remote**: church name and logo. Scan the remote QR code on a phone and enter the PIN.
4. Optional, **Settings → AI**: paste an API key for AI slide generation, sermon summaries and song translation. Any of these works: Anthropic Claude, OpenAI (ChatGPT), Google Gemini, Groq, OpenRouter, Mistral, DeepSeek or xAI Grok. The app recognises the service from the key, picks a good model, and **Save & test** checks it. **List models** lets you choose another model. Gemini and Groq have free plans. For no key at all, run a model on the computer with [Ollama](https://ollama.com) (choose *Ollama* as the service). Any other OpenAI-compatible server or proxy works too: choose *Other* and enter its address. The key is encrypted with the operating system's keychain. Everything else works without AI.
5. Allow the **microphone** when asked (macOS: System Settings → Privacy & Security → Microphone). Allow **private network** access when the Windows firewall asks, so phones and OBS can connect.

## Using it during a service

- **Live Beam** (key `2`): press **Listen**. Detected verses appear as cards with confidence and type (*direct*, *context*, *keyword*, *semantic*, *lexicon*). Click a card or press **Enter** to show it. Turn on **Auto-beam** to show high-confidence direct references without a click.
- Type a reference in any form in the quick box: `jn 3 16`, `യോഹ 3:16`, `യോഹന്നാൻ മൂന്നാം അധ്യായം പതിനാറാം വാക്യം`, `yohannan 3 16`. Press **Ctrl+Space** to switch to Malayalam typing (Mozhi).
- **Songs** (key `3`): search in Malayalam, Manglish (`yahova idayan`) or English. Double-click to show the song. With **Follow** on and listening started, the slide moves along with the singing.

| Key | Action |
|---|---|
| → ↓ Space PageDown | Next slide |
| ← ↑ PageUp | Previous slide |
| Enter | Show selected item |
| B or . | Black screen |
| L | Logo |
| Esc or F2 | Clear the slide (Next carries on from where you were) |
| F1 | Clear the background |
| F3 | Turn off all overlays |
| F4 | Fade out the audio |
| Shift+Esc | Clear everything |
| Ctrl+F | Search the library |
| 1–9 | Switch module |

## Outputs on the local network

The app runs a small server on port **4517** (it picks another port if 4517 is in use). The URLs are listed in Settings:

| URL | Use |
|---|---|
| `/output` | Full-screen output for a second computer, a smart TV browser or an **NDI** converter (for example OBS with the NDI plugin, or NDI Screen Capture). |
| `/lower` | Transparent lower-third for **OBS / vMix** browser sources (1920×1080). |
| `/stage` | Stage display: current and next slide, clock, timer, messages. |
| `/remote` | Phone remote (PIN protected): next/previous, black, clear, logo, stage messages and timers; **Songs**: search, add, edit and delete songs and show any slide; **Bible**: find a passage by reference (English or Malayalam) or by words and show it; **Overlays**: turn overlays on and off, and add, edit or delete name, ticker and clock overlays. Changes appear on the computer and every connected phone at once. |
| `/notes` | Congregation notes app (can be added to the phone's home screen). |

Phones must be on the same Wi-Fi as the presentation computer.

## Importing songs

Drag files or whole folders onto the Songs view, or use **Import** / **Import folder** (every song file in a folder and its subfolders — for moving a whole library at once, with a progress bar). Supported:

| From | Files |
|---|---|
| EasyWorship | `Songs.db` + `SongWords.db`, `.ewsx` |
| ProPresenter | `.pro6`, `.pro` |
| OpenLP | `songs.sqlite`, service files `.osz` / `.oszl`, OpenLyrics `.xml` |
| OpenSong | song files (no extension) |
| SongBeamer | `.sng` (two-language songs keep the second language as a translation) |
| Quelea | `.qsp` song packs, `.qsch` schedules |
| VideoPsalm | `.json` songbooks |
| FreeShow | `.show` |
| Spreadsheets | `.xlsx`, `.csv`, `.tsv` — one song per row, columns found by heading (Title / Lyrics / Author / CCLI / No, also ഗാനം / വരികൾ) |
| CCLI SongSelect | `.usr`, `.txt` |
| Others | ChordPro, Word `.docx`, PowerPoint `.pptx`, `.rtf`, plain text, Deepam backups, and `.zip` archives of any of these |

Malayalam stored in RTF (`\uNNNN` escapes), UTF-16 and older Windows encodings is decoded correctly. Duplicates are skipped. Tested with 13,000 songs: importing takes under a second and searching stays instant.

Text typed with old ASCII Malayalam fonts (ML-TT, FML and similar), rather than Unicode, is not converted yet; convert such files to Unicode first.

### Finding songs online

In **Show → Library → Online**, type a song name — English, Malayalam or Manglish (`yeshu ente idayan`) — and press Enter. It searches LRCLIB (a free lyrics database) and Malayalam and English Wikisource (public-domain hymns and keerthanams). You can also paste a link to any lyrics web page. Pick a result, check the words, and **Save & open as slides**: labels like പല്ലവി / അനുപല്ലവി / ചരണം / Chorus / 1. 2. 3. are understood, chord lines and page clutter are removed, and a repeated block becomes the chorus. **Paste lyrics** does the same for copied text. Song lyrics are usually copyrighted, so make sure your church has a licence (for example CCLI).

## How Malayalam is handled

- Whisper speech recognition in Malayalam with a church-vocabulary prompt; cleanup of repeated and invented text.
- Reference parsing understands Malayalam book names with case endings (യോഹന്നാനിൽ, റോമർക്ക്…), number words and ordinals up to 176 (ഇരുപത്തിമൂന്നാം = 23, നൂറ്റിപത്തൊമ്പതാം = 119), അധ്യായം / വാക്യം, and ranges.
- Old and new spellings are normalized (chillu letters, ZWJ/ZWNJ), so imports from older software match.
- Manglish (romanized) search uses phonetic keys, so `yeshu`, `yesu` and `jesu` all find യേശു.
- Paraphrased verses are found by keyword search (BM25) over the Malayalam Bible, and optionally by multilingual semantic search (build the index once in **Settings → Detection**).
- Fonts are bundled (Manjari, Noto Sans/Serif Malayalam, Inter), so text looks the same on every computer without installing fonts.

## Privacy

With the built-in speech engine, speech is processed on the presentation computer and audio is never uploaded. If you choose the cloud speech engine, each spoken phrase is sent to that service (Groq by default) to be written out. Other network calls: the optional model downloads, online song search when you use it, and, if you set it up, the AI service you chose for AI features (only the text you choose to send; nothing is sent when you use Ollama on the same computer). API keys are encrypted with the operating system's keychain.

## Data and backups

Songs, presentations, plans, settings and media are stored in the user data folder (**Settings → Backup → Open data folder**):
- Windows: `%APPDATA%\Deepam Suite`
- macOS: `~/Library/Application Support/Deepam Suite`

Use **Settings → Backup** to export everything to one file and restore it on another computer.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Listening" shows no text | Check the microphone choice and the level meter. On macOS, allow the microphone in Privacy settings and restart the app. |
| Slow transcription | Choose the *Base* model, or use a computer with a WebGPU-capable graphics card. The Live Beam view shows *Listening · GPU* or *CPU*. |
| Phones can't open `/notes` | Same Wi-Fi network; allow the app in the firewall; try the IP address shown in Settings. |
| Large v3 Turbo download fails | Check the internet connection or set `HF_ENDPOINT` to a mirror, then run `npm run fetch-models -- --model onnx-community/whisper-large-v3-turbo`. |

## Development

```bash
npm test
```

```bash
npm run build-data
```

`build-data` rebuilds `data/` from `sources/` (requires Python 3). The project layout: `src/main` is the Electron main process (store, LAN server, importers, AI), `src/shared` holds the Bible, Malayalam, songs, lexicon and rendering logic used everywhere, `src/renderer` is the control window and speech workers, and `src/web` holds the output, remote and notes pages served to other devices.

## Licenses and data sources

- Code: MIT.
- Malayalam Bible: 1910 Benjamin Bailey revision text, public domain.
- King James Version: public domain.
- Strong's Greek and Hebrew dictionaries: from the openscriptures project, CC-BY-SA.
- Starter hymns: public-domain texts.
- Fonts: SIL Open Font License (via Fontsource).
- Speech and embedding models: Whisper (MIT) and multilingual-e5-small (MIT), in ONNX format from Hugging Face.
