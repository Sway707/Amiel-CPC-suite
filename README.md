# Deepam Suite (ദീപം)

A church presentation suite for Windows 10/11 and macOS, with full **Malayalam** support. Made by **Amiel Sam**. It has four modules in one app, plus a **Show** workspace for running the whole service:

| Module | What it does |
|---|---|
| **Live Beam** | Listens to the sermon on this computer, finds Bible references as they are spoken (in Malayalam or English, typed or spoken forms, paraphrases too) and puts them on screen in one keypress, or automatically. |
| **Songs** | Song library with Malayalam and Manglish search, section labels (പല്ലവി / അനുപല്ലവി / ചരണം), imports from other presentation programs, and *song follow*: the slide moves along as the congregation sings. Translated Malayalam/English songs split both languages evenly across slides automatically. |
| **Slides** | Turns sermon notes into slides, offline or with optional AI; themes (including the 116 Slide pack looks), images, verse slides, title slides with small lines above and below. |
| **Notes** | A congregation web app. People scan a QR code on their phones, see each scripture and slide as it is shown, take their own notes and keep a summary. No app store install is needed. |

The **Show** workspace (key `1`, opens first) puts it together: a **Library** on the left (songs, online song search, Bible, media, audio, overlays, timers, looks, Live Beam), the **Run sheet** of the service across the top, and the open item as a **cue list** — one row per slide with its words, colour-coded by section. Output is layered: a **background** (picture, looping video or colour) stays under every slide, the **slide** fades/slides/zooms in, and **overlays** (speaker name, logo, scrolling ticker, clock, countdown) sit on top. Each layer is cleared on its own. There is also a music/effects player with a metronome and countdown/stopwatch timers.

**Download:** https://sway707.github.io/deepam-suite-downloads/ (installers, a how-to guide for every screen, and the version history).

**Version numbers.** The major version counts the rounds of changes asked for so far; the current version is **25.0.0**. The list of changes lives in `src/shared/changelog.js`. The app shows it under *Settings → Data & about → Version history*, and the download page shows it too.

Also included: Bible reader with Malayalam (1910) and KJV in parallel, import of any other Bible version (JSON, Zefania or OSIS XML, or a text/CSV/TSV table) from Settings → Bible & songs or the Bible page, Greek/Hebrew lexicon (Strong's) with spoken detection ("ഗ്രീക്കിൽ അഗാപ്പെ…"), service plans, a stage display, an OBS lower-third, a phone remote, and live captions.

**Live Beam AI (version 25).** Live Beam has its own local streaming speech engine for the CPU, on by default (`asrLocal: 'live'` in `src/main/main.js`; Whisper stays selectable). `src/main/livebeam-local.js` decodes a growing phrase every ~1.2 s and sends partial words while the person speaks; `src/main/live-worker.js` runs inside an Electron `utilityProcess` worker started by `LiveBeamClient` (`src/main/livebeam-client.js`), so speech does not block the main window and Stop answers at once. Long phrases are cut at word boundaries from the model's token timestamps (`planTokenCut`, keeping 0.24 s of lead-in and adding 0.5 s of tail padding) so no words are lost at phrase cuts. Models (`src/main/live-models.js`, downloaded once on first use or with `npm run fetch-models -- --live`): AI4Bharat IndicConformer Malayalam 120M int8 and NVIDIA Parakeet TDT 0.6B v3 int8 for English or Auto, indic-translate-mini int8 for live captions in both directions (`src/main/translate-mini.js`), Silero VAD v5 (`src/main/silero-vad.js`), and the GTCRN denoiser with the JS hum filter, AGC and gain clean-up in `src/shared/audio-clean.js`. `onnxruntime-node` is pinned to 1.23.2 so both Apple chip and Intel Macs have a binary.

**The look (version 21).** The interface is drawn from scratch in the **Deepam** theme (`src/renderer/control/theme.css`, scoped to `body.style-deepam`): warm charcoal and lamp amber, a compact layout, an 8 px corner and a narrower preview / live panel. Older themes stay in `styles.css` and under *Settings → Look & feel → More looks*. One SVG icon family (`src/renderer/control/icons.js`) replaces emoji in the chrome. Settings uses a left list with one page at a time (`views/settings.js`). Recently shown songs and readings (`src/shared/recent.js`, kept in `localStorage` as `deepam-recent`) appear on the Show welcome screen and at the top of Quick search. The phone remote (`src/web/remote.html`) and the download page (`site/index.html`) use the same warm palette.

**Slide pack (version 23).** Design → **Slide pack** holds 116 church looks for titles and for backgrounds behind songs and Bible verses: 58 still and 58 moving, in nine families (Curtain, Emblem, Halo, Floral, Brush, Glow, Gothic, Sky and Atelier). The eight drawn families are SVG and CSS only (`src/shared/packart.js`), so they work offline. The Atelier family adds 16 public-domain artworks from The Met Open Access (paintings, cloud studies, ink landscapes, a botanical study and a gold folding screen), cropped to 16:9, lightly matted and packed in `src/shared/pack-assets/` with full credits in `CREDITS.md`. The 116 theme definitions and numbering (`s01`–`s58`, `m01`–`m58`) live in `src/shared/slidepack.js`. A look theme stores `theme.pack` and `bg.pack`; `packArtHtml` in `render.js` draws the art in the background layer so songs, verses, slides and the projector, OBS and preview outputs share it. Moving looks use CSS keyframes (speed and reduced-motion aware). In the studio, set the church name (small line above), series title, subtitle, small line below, font (8 fonts), title size, text colour, **title layout** and motion speed; preview as a title, lyrics or verse; then press Add title slide to Slides, Use for lyrics & verses, or Open in Designer. The title layout menu has eight choices (Centre, Lower third, Upper third, Left side, Right side, Inside the frame, Top and bottom, Split corners). Each layout moves the words to its own safe box and alignment, and a soft veil behind the title words follows the layout so words stay clear of the drawing. Small lines are 34 px (above) and 30 px (below); on Great Vibes script titles they use Cinzel capitals and the subtitle uses italic Lora. Every look also has a **Plain for lyrics** switch (`custom.plain` in `applyPackTheme`): it keeps the look’s background picture, drops the title styling, and shows clean Inter words in a lower-third band for lyrics and verses. Plain mode has its own Lyrics size slider (40–110 px), keeps the look’s text colour and motion speed, hides the title words, font and layout controls, turns off **Add title slide to Slides**, and is remembered per look. Pack looks are also listed in the Slides look menu, and the title slide editor has fields for the two small lines and the title size. See `test/slide-pack.test.js`.

**Sunday Media Roster (version 24).** `site/roster/` is a free team-builder page linked from the top bar as **Roster**. Choose a month, add a team member with a name and a role (Media Lead, Livestream, Sound, Slides, Camera, Lighting, Photography, or a custom Other role), and tick the Sundays they serve. The roster groups people into Sunday cards and colour-coded roles, shows people, assignments and Sundays still to fill, and lets you edit or remove people, remove one Sunday, and undo. A sample team is shown on the first visit and can be cleared with **Start fresh**. **Export CSV** writes one row per assignment; **Print** lays out a clean roster sheet. The roster is saved only in the visitor's browser (`localStorage` key `sunday-media-roster-v1`); there is no account, server or upload.

**Website policies (version 21.1).** `site/legal.html` holds the privacy policy, terms and conditions, cookie policy, refund policy, accessibility notes and business/contact details for the website and the app. The public site sets no cookies and runs no analytics. The main page has no forms, accounts, payments or third-party embeds; the roster page has a form but keeps what you type only in your own browser (no upload). The main page makes one request to GitHub's public API for the latest version and links installers on GitHub Pages. A local-storage key (`deepam-cookie-ok`) only remembers that the visitor closed the cookie note; `deepam-legal-seen` remembers that the legal page was opened; `sunday-media-roster-v1` holds the roster builder's data on the visitor's device. The pages have skip links, visible focus, keyboard-friendly controls and readable text contrast. The legal page names England as the maker's home; the terms are governed by the laws of England and Wales (UK GDPR, Data Protection Act 2018, PECR and the Consumer Rights Act 2015). The workflow copies the whole `site/` folder to GitHub Pages.

---

## Install and run (from source)

Requirements: **Node.js 20 or newer** (22 LTS recommended) on Windows 10/11, macOS 12+ (Intel or Apple Silicon) or Linux.

```bash
npm install
```

```bash
npm start
```

**AI models.** The installers built by GitHub Actions already contain the Whisper speech models (Whisper Small and Base) and the semantic-search model, so Whisper and verse detection work offline right after installing. Live Beam AI, the default local speech engine, downloads its free models once the first time it listens — about 200 MB for Malayalam with captions, about 870 MB with English or Auto — and then works offline too. The optional *Whisper Large v3 Turbo* (about 1.6 GB, best Malayalam accuracy) downloads the first time you pick it, and then it works offline too.

When running from source, put the same models in place once while online:

```bash
npm run fetch-models:bundle
```

Other options: `npm run fetch-models -- --all` saves every Whisper speech model, including Large v3 Turbo, into this computer's data folder; `-- --model <name>` saves one model; `-- --live` saves the Live Beam AI models (Malayalam, English, captions, voice detection and noise filtering) into the data folder, or add `--bundle` to put them in `models/live` for the installer.

## Build installers

| Target | Command | Output (in `dist/`) |
|---|---|---|
| Windows 10/11 (x64; also runs on ARM PCs) | `npm run dist:win` | `Deepam-Suite-Setup-<ver>.exe` |
| macOS (Apple Silicon + Intel) | `npm run dist:mac` | `Deepam-Suite-<ver>-arm64.dmg`, `Deepam-Suite-<ver>-x64.dmg` |

Run `npm run fetch-models:bundle` first so the models are packed in (each installer is then roughly 1 GB). Build Windows installers on Windows and macOS installers on a Mac. The included GitHub Actions workflow (`.github/workflows/build.yml`) builds both on every push to `main`, on `v*` tags, or from the Actions tab by hand. Download the installers from the run's **Artifacts** section. On `main`, the workflow also publishes them as release `v<version>` in the public `Sway707/deepam-suite-downloads` repository and updates the download page from `site/`, copying `src/shared/changelog.js` next to it. This needs the `DOWNLOADS_TOKEN` secret. Bump `version` in `package.json` and add a changelog entry (with `tag: 'v<version>'`) for each release.

**Unsigned builds.** These builds are not code-signed with a paid certificate:
- *Windows*: SmartScreen may say "Windows protected your PC". Click **More info → Run anyway**.
- *macOS*: the app is ad-hoc signed. On first launch, right-click the app → **Open**, or run `xattr -cr "/Applications/Deepam Suite.app"`.
To sign properly, set `CSC_LINK`/`CSC_KEY_PASSWORD` (and Apple notarization variables) as described in the electron-builder code-signing docs.

## First-time setup in the app

1. **Settings → Screens & streaming**: choose the projector screen and, if you have one, the stage-display screen. Then turn on the *Projector* and *Stage* outputs.
2. **Settings → Speech & AI**: language **Malayalam**, **English** or **Auto** (mixed). On this computer the speech engine is **Live Beam AI** by default: words appear while the person speaks, it runs on any CPU, works offline after the one-time model download (about 200 MB for Malayalam with captions, about 870 MB with English or Auto), and makes live captions in both directions (Malayalam → English and English → Malayalam). **Hum & room noise** is *Automatic* (removes hum and turns on the denoiser only when hum is heard; choose *Always denoise* for a loudspeaker room). *Whisper* stays selectable under **Speech engine on this computer** (Small by default; *Large v3 turbo* is the most accurate with a good graphics card; *Moonshine* is a very fast English-only model).
   For the fastest and most accurate Malayalam on any computer, use the **cloud engine**. The speech engine is *Automatic* by default: it switches to the cloud by itself when the AI key (Settings → Speech & AI) or a speech key can do speech: Groq (free, fastest), OpenAI, Google Gemini, Mistral or OpenRouter. Claude, DeepSeek and xAI keys can't take audio, so listening stays on the computer with those. Live Beam shows *Listening · Cloud (Groq) · 420 ms* while it is in use. For a separate speech key, get a free key at console.groq.com/keys, paste it, press *Test connection*. Each phrase is sent the moment the preacher pauses, and the app slows down only when the service asks (HTTP 429 / Retry-After), with the built-in model filling in meanwhile. Silences are cut out before sending, so less audio is billed. It runs Whisper Large v3 Turbo and answers in well under a second (free plan: several hours of speech per day). If the internet drops, the built-in model takes over automatically. You can also point it at your own Whisper server on the church network.
3. **Settings → Church & remote**: church name and logo. Scan the remote QR code on a phone and enter the PIN. The remote is PIN protected, locks out a device after repeated wrong PINs, and only accepts connections from Deepam's own pages; everything stays on the church network.
4. Optional, **Settings → Speech & AI**: paste an API key for AI slide generation, sermon summaries and song translation. Any of these works: Anthropic Claude, OpenAI (ChatGPT), Google Gemini, Groq, OpenRouter, Mistral, DeepSeek or xAI Grok. The app recognises the service from the key, picks a good model, and **Save & test** checks it. To keep token use low, slides and summaries use small output limits and low reasoning effort, a sermon summary sends a shortened transcript (filler words and repeats removed, long sermons sampled), and a song is translated in one request (or rewritten in Manglish with the song editor's **AI Manglish** button, which adds Malayalam in English letters under each line as second lyrics without changing the meaning). **List models** lets you choose another model. Gemini and Groq have free plans. For no key at all, run a model on the computer with [Ollama](https://ollama.com) (choose *Ollama* as the service). Any other OpenAI-compatible server or proxy works too: choose *Other* and enter its address. The key is encrypted with the operating system's keychain. Everything else works without AI.
5. Allow the **microphone** when asked (macOS: System Settings → Privacy & Security → Microphone). Allow **private network** access when the Windows firewall asks, so phones and OBS can connect.

## Using it during a service

- **Live Beam** (key `2`): press **Listen**. By default Live Beam AI writes the words while the preacher speaks, in Malayalam, English or Auto, and makes live captions in both directions on this computer; the cloud engine starts each phrase after a pause. Detected verses appear as cards with confidence and type (*direct*, *context*, *keyword*, *semantic*, *lexicon*). Click a card or press **Enter** to show it. Turn on **Auto-beam** to show high-confidence direct references without a click. When singing is heard it suggests the song ("♪ Sounds like …"), checking your own songs (VerseVIEW imports included, Malayalam or Manglish) and the built-in hymn library. If the microphone hears the church speaker from across the room, quiet speech is caught at a lower level and each phrase is lifted to a normal level before recognition. On weak WiFi the cloud engine sends fewer, longer phrases when it answers slowly and tries the cloud again after a short pause.
- Type a reference in any form in the quick box: `jn 3 16`, `യോഹ 3:16`, `യോഹന്നാൻ മൂന്നാം അധ്യായം പതിനാറാം വാക്യം`, `yohannan 3 16`. Press **Ctrl+Space** to switch to Malayalam typing (Mozhi).
- **Songs** (key `3`): search in Malayalam, Manglish (`yahova idayan`) or English. Double-click to show the song. With **Follow** on and listening started, the slide moves along with the singing. Song slides are easy to read in Show: **☰ Lines** shows the lyric lines (and the translation under them) in bigger text, and **▦ Pictures** shows large pictures of each slide, on the Songs page too.

| Key | Action |
|---|---|
| → ↓ Space PageDown | Next slide |
| ← ↑ PageUp | Previous slide |
| Enter | Show selected item |
| B or . | Black screen |
| L | Logo |
| A | Annotate on the live verse or slide (pen, highlighter, note, eraser) |
| Esc or F2 | Clear the slide (Next carries on from where you were) |
| F1 | Clear the background |
| F3 | Turn off all overlays |
| F4 | Fade out the audio |
| Shift+Esc | Clear everything |
| C · V · P · Shift+B · T · E · I | Jump to the chorus · next verse · pre-chorus · bridge · tag · ending · intro of the song on screen |
| Ctrl+F | Search the library |
| 1–9 | Switch module |

**Other tools during a service**
- **📑 Verse list** (Show → library → 📑 Verse list, or **📑 Verses** in Simple mode): a set list of verses for the sermon. Make a named list, add verses by typing a reference in English or Malayalam (`John 3:16`, `Psalm 23:1-4`, `യോഹന്നാൻ 14:1`) and pressing Enter, or from the Bible page with **📑 Verse list**. Reorder or remove verses, click one to show it, and **Prev / Next** move through the list in order. Lists sync between computers and are kept in backups.
- **✎ Annotate** (above the layer buttons, key **A**, also in Simple mode): draw directly on the Live screen with a pen, a wide highlighter or a text note; erase a mark, undo or clear. Marks go to the projector, preview and OBS output with the slide, and clear when the next slide goes live.
- **📣 Alert** (next to *Stage display*): a nursery call (“Parent of child no. 23, please come to the nursery”), a car number or any message across the screens, in English or Malayalam; it hides itself after 15 s, 30 s or a minute. The phone remote can send alerts too.
- **Transition length** (Settings → Screens & streaming → Transition between slides, or Show → Looks): choose Fade, Slide, Zoom or Cut (no transition) and set how long the change takes, from 0 to 2000 ms, with the slider or the Fast (200 ms), Normal (400 ms) and Slow (800 ms) buttons. It applies at once to the projector, stage display and OBS output.
- **⏵ Auto** above a song or slides: moves to the next slide every few seconds, and can loop (announcements before the service). Clearing the screen stops it.
- **Songs → 📊 Usage**: each song shown is counted once a day; pick dates and save a spreadsheet (CSV) for the CCLI copy report.
- **Test pattern** (Settings → Screens & streaming, or Ctrl+K → *test pattern*): line up and focus the projector.

## Design: looks, templates and free layout

The **Design** view (✦) changes how the screen looks.

- **Slide pack**: 116 slide looks for titles and for backgrounds behind lyrics and verses — 58 still and 58 moving, in nine families: Curtain (gold curtains and crosses), Emblem (engraved nativity arches, seals and rose windows), Halo (ripples, rings and light tunnels), Floral (vines, lilies, roses, palms, wheat and ferns), Brush (impasto strokes), Glow (bokeh, rays, candles and light falls), Gothic (blackletter frames, angels, crowns, books and compasses), Sky (sunset gradients, hills, stars, clouds and aurora) and Atelier (16 public-domain paintings, cloud studies, ink landscapes and a botanical study from The Met Open Access, each with a calm side for words). Click a card to preview it. Change the church name, series title, subtitle and small line below, font, title size, text colour, **title layout** (Centre, Lower third, Upper third, Left side, Right side, Inside the frame, Top and bottom, Split corners) and (for moving looks) motion speed. Each layout moves the words to its own safe box, and the soft veil behind the title follows it so words stay clear of the drawing. Preview tabs show a title, lyrics or a verse. Turn on **Plain for lyrics** to keep only the look’s background picture and show clean Inter lyrics and verses in a lower-third band, with no title words, title font, title layout or veil; Lyrics size (40–110 px), text colour and motion speed still apply. **Add title slide to Slides** makes a presentation with the title slide (turned off in plain mode), **Use for lyrics & verses** puts the look behind songs, Bible passages and slides on the projector, and **Open in Designer** keeps editing with the full designer. Pack looks also appear in the Slides look menu and in Show → Looks.
- **Templates**: 53 church looks, including 8 **Motion** looks made for a big screen (Aurora Worship, Golden Rays, Bokeh Praise, Starlight Dust, Ocean Waves Live, Light Sweep, Sunrise Glory, Pentecost Flames) and 3 new Bible looks (Proclaimer, Bold Word, Open Pulpit); also Worship, Scripture, Seasons such as Christmas, Lent and Easter, Occasions such as weddings, baptisms and funerals, Kerala, Streaming and Minimal. Plus 20 overlays (speaker names, Malayalam and English tickers, offering QR/UPI codes, bank details, LIVE badge, follow us, logos, clocks, countdowns) and 23 ready slide sets (welcome, announcements, offering, communion, baptism, Christmas, Easter, and Malayalam sets such as സ്വാഗതം, സ്തോത്രകാഴ്ച, തിരുവത്താഴം, ആശീർവാദം). Preview them with a song, an English or Malayalam verse, or a slide.
- **Designer**: drag the dashed box to place the words anywhere and drag its corners to resize. Drag any overlay or logo to any spot, and drag its corner to make it bigger. Positions snap to the edges, quarters and centre; hold Shift to place freely. The inspector on the right covers:
  - Background: colour, gradient with three colours and an angle, radial glow, picture or video, blur, brightness, saturation, tint, patterns (light rays, glow, bokeh, cross, dots, grid, lines, waves, stars), vignette, and **motion graphics**: Drift, Aurora, Turning light rays, Bokeh lights, Floating dust, Slow waves and Light sweep, with speed, strength and light colour. Motion is CSS-only (no video files), stays still in thumbnails and in Smooth mode, and is made for projector contrast (dark grounds, soft movement, bright large words).
  - Text: separate English and Malayalam fonts (including Gayathri, Chilanka, Baloo Chettan and Anek Malayalam), weight, italic, line and letter spacing, alignment, shadow strength and colour, and outline.
  - **Primary lyrics / verses**: the largest size and the smallest size slide words shrink to.
  - **Secondary lyrics & second language**: size of the second language (30–140% of the main words), its own colour, weight, italic, opacity and space above it. It applies to song translations, Manglish and the second Bible version (English under Malayalam, or Malayalam under English). Both fit the screen together.
  - **Bible passages**: reference above or below, its size and a badge style (plain, pill, accent bar, underline); projected verses always carry English and Malayalam together (the other built-in Bible goes underneath when no second version is chosen) and show both references, e.g. “John 3:16 KJV · യോഹന്നാൻ 3:16”.
  - A frosted panel behind the words, a separate look for Bible passages, and the livestream lower third.
- A look can be used for everything, for songs only, or for Bible passages only. Save your own in **My looks**. Turn on *Update the screen while I edit* to see changes live.

## Making the app your own

**Settings → Look & feel** changes only the operator's window. Pick one of the curated looks: Deepam (default: warm charcoal and lamp amber, one icon family, compact spacing and an 8 px corner), Lumen (a clean, Mac-style look — graphite surfaces, system blue, a quiet sidebar), Stillwater (deep backwater green with a marigold lamp) or Daylight; the rest — Sanctuary, Kasavu, High contrast, Midnight blue, Evergreen, and the looks of earlier versions (Glass v6–v10, Workspace v3–v5, Original v1–v2) — are under *More looks*. Each theme brings its own layout and design; press *Colours only* on a theme to take just its colours. The menu layout can be Guided, Top bar, Icons only or Classic. Drag the edge of any column (the menu, the preview/live column, the divider between a list and its editor) to resize it; double-click the edge to reset it. You can also set the accent colour, wallpaper, frosted-glass panels and how see-through they are, size of everything (80–130%), corner roundness, comfortable or compact spacing, the menu bar on the left or right, and the preview/live panel's side and width.

**Accessibility (all themes).** Every button, field, link and menu item shows a clear focus ring when you move with Tab. Live controls (Go live, Prev / Next, Black, Logo, Projector, Stage, Alert and the layer buttons) have bigger click targets. Screen readers hear the screen names, the current screen and messages in the bottom bar. When the computer asks for reduced motion, animations in this window stop; when it asks for more contrast, borders get thicker. The Stillwater default look uses sentence-case headings, calm spacing and text colours with strong contrast.

**Simple / Accessible mode** (Settings → Simple mode & readable text): hides the other screens and the library and keeps only the Show screen with two large Previous and Next buttons. It also has quick buttons for **📖 Bible** (find a verse by reference or words and show it), **◧ Overlays** (show or hide each overlay and live captions; the Captions button turns live captions on by itself), **■ Black**, **◆ Logo**, **▭ Clear words**, **✕ Clear all**, **📣 Alert**, **📑 Verses** (pick a verse from a verse list; Prev / Next move through the list) and **✎ Annotate** (draw or highlight on the live verse). The panel shows only the live preview and these buttons, so everything fits on a small screen without scrolling. Use the run sheet and cue list to pick what to show. A small *Exit simple mode* button in the corner returns to the full controls. The same card has a **Never shrink slide text below a set size** toggle with a size from 40 to 120 px; long lines wrap instead of getting smaller. Both have an on/off switch.

## Live Beam testing

Live Beam is stress-tested against sermon transcripts (`npm test`, `test/beam.test.js`):

- **Curated sermons**: Malayalam sermons give 54 of 55 references exact, 1 partly right, none missed and no false alarms. English sermons give 32 of 32 exact with no false alarms. They include spoken Malayalam numbers (*നൂറ്റിപ്പത്തൊമ്പതാം സങ്കീർത്തനം*), "അടുത്ത വാക്യം" / "next verse", "chapter 6 verse 33" in the current book, ranges, quoted verses without a reference, and traps like "John 3 days later" or "brother John".
- **Generated sermons**: every book with random passages in 7 Malayalam and 6 English phrasings. Malayalam has 0 failures in 1,848; English has 4, all bare spoken "Job" forms, left alone on purpose so the name Job doesn't trigger verses.
- **Songs** sung with simulated speech-recognition errors: Malayalam and English songs are recognised 60 of 60 times in a library of 2,361 songs. The lyrics follow the singer line by line, with at most one wrong jump in about 240 slides at the heaviest noise.

Live Beam AI has its own real-model stress test (`scripts/livebeam-stress.js`): `node scripts/livebeam-stress.js --root /path/to/livebeam-models` runs real speech clips, noise and hum disturbance tests and caption translation timing on the CPU. `test/livebeam-local.test.js` covers phrase cuts, word-boundary trimming, language choice, the worker client and the model list with fake models.

## Outputs on the local network

The app runs a small server on port **4517** (it picks another port if 4517 is in use). The URLs are listed in Settings:

| URL | Use |
|---|---|
| `/output` | Full-screen output for a second computer, a smart TV browser or an **NDI** converter (for example OBS with the NDI plugin, or NDI Screen Capture). |
| `/lower` | Transparent lower-third for **OBS / vMix** browser sources (1920×1080). |
| `/stage` | Stage display: current and next slide, clock, timer, messages. |
| `/remote` | Phone remote (PIN protected, Deepam look): **shows scripture in English** (the now-showing bar, preview, detected scriptures, showing-now list, Set list and Bible tabs use English references and verse text, as operators read English), while going live still puts Malayalam and English together on the projector; next/previous, black, clear, logo, jump to verse/chorus/bridge, alerts (nursery calls), stage messages and timers; **Songs**: search all your songs by name, words or VerseVIEW number, browse and add from the 29,000 built-in hymns, add, edit and delete songs and show any slide; **Set list**: the run sheet of the service (sections, songs, Bible readings, slides and announcements; pick another service from the menu), tap an item to show it, tap again to see and jump to its slides; **Bible**: find a passage by reference (English or Malayalam) or by words and show it, or open a chapter, tap several verses (for example 16 and 17) and press Show to put them on one slide, with ◀ ▶ to change chapter; **Overlays**: turn overlays on and off, and add, edit or delete name, ticker and clock overlays. Changes appear on the computer and every connected phone at once. |
| `/notes` | Congregation notes app (can be added to the phone's home screen). |

Phones must be on the same Wi-Fi as the presentation computer.

## Importing songs

### Built-in hymn library

About 29,000 public-domain English hymns (from the export Hymnary.org gave to [Open Christian Data](https://github.com/OpenChristianData/open-christian-data)) ship with the app in `data/songs/hymns-en.json.gz`, already split into verses and chorus. Every search in **Songs** and in **Show → Songs** lists matching hymns under your own songs (by title, first line or any words); present one directly or press **Add to my songs**. Older hymns are titled by their first line, with the old hymnal heading kept as the second title. Rebuild the file with `python3 scripts/build-hymns.py path/to/collection.json`.

### From VerseVIEW

**Songs → ⤓ VerseVIEW** finds VerseVIEW's song library, old or new: `song/songs.db` (newer VerseVIEW) or `song/default.db` (older), in its app-data folder (Mac: `~/Library/Application Support/…VerseVIEW…/Local Store/song`, Windows: `%APPDATA%\VerseVIEW…\Local Store\song`) or inside the program itself. It imports every song with the Malayalam title, the second-language lines as the translation, a repeated slide as the chorus, author, key and tags. If they are not there it searches the rest of the computer (Documents, Desktop, Downloads, copies from another computer, exported .xml files) and imports what it finds. With Shift held it asks for the file instead: `songs.db`, `default.db` or a songs `.xml` exported from VerseVIEW. All of these also work with **Import** and drag and drop. A freshly installed VerseVIEW may need to be opened once before it has a song library. Each song keeps its VerseVIEW song number: type the number (`245` or `#245`) in any song search to find it.

### Add many songs at once

**Songs → ＋ Add many**: paste song names, one per line (`Way Maker – Sinach` helps). Each is looked up in the hymn library first, then on LRCLIB and the web, and added; songs not found are listed at the end. Lyrics fetched from the internet stay on your computer; make sure your church's licence (for example CCLI) covers the songs you project.

### Song files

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
| VerseVIEW | `song/default.db`, exported songs `.xml` (second language kept as a translation) |
| Spreadsheets | `.xlsx`, `.csv`, `.tsv` — one song per row, columns found by heading (Title / Lyrics / Author / CCLI / No, also ഗാനം / വരികൾ) |
| CCLI SongSelect | `.usr`, `.txt` |
| Others | ChordPro, Word `.docx`, PowerPoint `.pptx`, `.rtf`, plain text, Deepam backups, and `.zip` archives of any of these |

Malayalam stored in RTF (`\uNNNN` escapes), UTF-16 and older Windows encodings is decoded correctly. Duplicates are skipped. Tested with 13,000 songs: importing takes under a second and searching stays instant.

Text typed with old ASCII Malayalam fonts (ML-TT, FML and similar), rather than Unicode, is not converted yet; convert such files to Unicode first.

### Finding songs online

In **Show → Library → Online**, type a song name — English, Malayalam or Manglish (`yeshu ente idayan`) — and press Enter.

- **Web search (Google)** searches the whole web through a hidden browser window, with Bing and then DuckDuckGo as backups if Google is unavailable or asks for a captcha. It skips video, shop and social sites, opens the most promising lyrics pages, and lifts the words out. Results that already carry the words are marked **✓ words**.
- Manglish is also searched in Malayalam script with *വരികൾ* ("lyrics") and as "… malayalam christian song lyrics", and Malayalam pages are listed first. Malayalam-script searches work directly.
- **🌐 Open browser** opens a built-in browser on the search. Look around freely, select the lyrics if you like, and press **Use these lyrics in Deepam** on the page. The words open in Deepam ready to check.
- LRCLIB (a free lyrics database) and Malayalam and English Wikisource (public-domain hymns and keerthanams) are still searched alongside the web. You can also paste a link to any lyrics page.

Only the sung words are kept: credits (singer, album, writer, music, mixing), copyright and licence lines, share buttons, links, dates, comments, related songs, paragraphs about the song, inline `[G]` chords, chord lines and tabs are dropped, and on Malayalam pages the Manglish copy and English meaning are left out. If something still slips through, **🤖 Tidy with AI** asks your AI service to keep only the sung words (unchanged); Undo puts the text back.

Pick a result, check the words, and **Save & open as slides**: labels like പല്ലവി / അനുപല്ലവി / ചരണം / Chorus / 1. 2. 3. are understood, chord lines and page clutter are removed, and a repeated block becomes the chorus. **Paste lyrics** does the same for copied text. Song lyrics are usually copyrighted, so make sure your church has a licence (for example CCLI).

## How Malayalam is handled

- Live Beam AI speech recognition in Malayalam (IndicConformer) and English (Parakeet) on the CPU, with partial words while speaking, word-boundary phrase cuts, cleanup of repeated and invented text, and local captions in both directions (indic-translate-mini). Whisper speech recognition in Malayalam with a church-vocabulary prompt is still available.
- Reference parsing understands Malayalam book names with case endings (യോഹന്നാനിൽ, റോമർക്ക്…), number words and ordinals up to 176 (ഇരുപത്തിമൂന്നാം = 23, നൂറ്റിപത്തൊമ്പതാം = 119), അധ്യായം / വാക്യം, and ranges.
- Old and new spellings are normalized (chillu letters, ZWJ/ZWNJ), so imports from older software match.
- Manglish (romanized) search uses phonetic keys, so `yeshu`, `yesu` and `jesu` all find യേശു.
- Paraphrased verses are found by keyword search (BM25) over the Malayalam Bible, and optionally by multilingual semantic search (build the index once in **Settings → Bible & songs**).
- Fonts are bundled (Manjari, Noto Sans/Serif Malayalam, Inter), so text looks the same on every computer without installing fonts.

## Privacy

With the built-in speech engine, speech is processed on the presentation computer and audio is never uploaded. If you choose the cloud speech engine, each spoken phrase is sent to that service (Groq by default, or the service of your AI key) to be written out. Other network calls: the optional model downloads, online song search when you use it (the web search sends the song name to Google, or Bing/DuckDuckGo as backups, and opens the lyrics pages it finds), and, if you set it up, the AI service you chose for AI features (only the text you choose to send; nothing is sent when you use Ollama on the same computer). API keys are encrypted with the operating system's keychain. The public website's policy is in `site/legal.html` (Privacy policy).

## Data and backups

Songs, presentations, plans, settings and media are stored in the user data folder (**Settings → Data & about → Open data folder**):
- Windows: `%APPDATA%\Deepam Suite`
- macOS: `~/Library/Application Support/Deepam Suite`

Use **Settings → Data & about** to export everything to one file and restore it on another computer.

**Remove an imported library:** on the Songs page, **Imported…** lists each imported song database (VerseVIEW, another song program, an online search) with its song count and removes one or all of them; your own songs and the built-in hymns stay, and the other program's database on the computer is not touched. On the Bible page (and in Settings → Bible & songs → Bible versions), **🗑 Remove imported** removes an imported Bible version; the built-in Malayalam (1910) and English (KJV) Bibles stay.

**Old Tamil fonts:** Tamil songs stored in the old Bamini font (common in Tamil Christian song databases and VerseVIEW) are converted to Unicode Tamil when imported, and songs already in the library are fixed when the app starts. Detection leaves English, Malayalam and Unicode Tamil words alone; English lines that end with `;` are never treated as old-font Tamil. A stray Tamil line inside an English or Malayalam translation (for example a Tamil “Hallelujah” at the end of an English translation) is removed when the app starts; Tamil songs and fully Tamil translations stay as they are.

**Sync between computers** (Settings → Church & remote → Sync with another computer): turn on sync and choose a shared folder that both computers can open — OneDrive, Google Drive, Dropbox, a church network drive or a USB drive. Both computers merge songs, presentations and service plans through one file, `deepam-sync.json`, in that folder. The newest edit wins, and a delete on one computer deletes the item on the other too. Changes are shared about a second after saving; the folder is also checked every 15 seconds and watched for changes. The toggle turns sync off.

## Security

Deepam Suite is built to be safe to run on a church computer and hard to tamper with:

- **Its windows only show Deepam's own screens.** A link in a song or on a web page opens in your normal browser, never inside Deepam, and the app cannot be turned into a general web browser or made to load another site.
- **No developer tools or scripting back doors in the installed app.** Developer tools are disabled, and the environment variables and command-line switches that could make Electron run arbitrary code are switched off.
- **The code is sealed.** The app's own code is shrunk and scrambled, and the installed app loads only from its sealed application file — so it is hard to read, and a changed copy is easy to spot.
- **The phone remote is guarded.** It needs the PIN, the PIN is compared safely (constant time), and a device that keeps guessing is locked out for longer and longer. Only Deepam's own pages may connect, the remote page cannot be embedded inside another website, and the whole thing stays on your local church network.
- **Your keys stay yours.** API keys are encrypted with the operating system's keychain, and your songs, plans and media never leave the computer except for the online features you choose to use (listed under Privacy above).

The source is closed; only released installers are published.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Listening" shows no text | Check the microphone choice and the level meter. On macOS, allow the microphone in Privacy settings and restart the app. |
| The mic hears the church speaker poorly | Put the laptop near the speaker and choose the laptop microphone in Live Beam. Quiet phrases are lifted automatically and low hum is cut; watch the level meter while the speaker talks. |
| Cloud speech is slow or drops on weak WiFi | Live Beam sends fewer, longer phrases when the cloud is slow and falls back to the computer model when the connection drops. A free Groq key is the fastest cloud option. |
| Slow transcription | Choose the *Base* model, or use a computer with a WebGPU-capable graphics card. The Live Beam view shows *Listening · GPU* or *CPU*. |
| Phones can't open `/notes` | Same Wi-Fi network; allow the app in the firewall; try the IP address shown in Settings. |
| The app feels slow | Use the right download for the computer: a Mac with an Apple chip needs the *Apple chip* version (the app warns if it is running the Intel one). On older computers, tick *Settings → Look & feel → Smooth mode for slower computers*. |
| Large v3 Turbo download fails | Check the internet connection or set `HF_ENDPOINT` to a mirror, then run `npm run fetch-models -- --model onnx-community/whisper-large-v3-turbo`. |

## Handy shortcuts

- **Ctrl/⌘ K** opens quick search: songs (Malayalam, English or Manglish), Bible references, screens and actions. Press **Enter** to open, or **Shift+Enter** to show it straight away.
- **?** shows every keyboard shortcut.
- Deleting a song, overlay or presentation shows an **Undo** button for a few seconds.
- The app remembers its window size, position and screen, and reopens on the screen you were last using.

## Performance notes

- Thumbnails and the preview are drawn *still*: videos show a single frame and moving backgrounds don't move. Only the live monitor and the projector animate.
- Moving backgrounds drift with a GPU `transform` on a separate layer (`.bg-move`) instead of animating `background-position`, which forced a full repaint every frame.
- Thumbnails are drawn only when scrolled into view (`ctx.lazyMonitor`), text fitting is cached (`fitCache` in `src/shared/render.js`), and long lists use `content-visibility`.
- Frosted glass blur is limited to small floating elements. *Smooth mode* (`ui.lite`) turns off glass, animations and moving previews in the control window.
- Measured with Playwright under Xvfb: start-up went from 3.1 s to 1.7 s, idle GPU use from about 20% to 0%, and stepping through slides with a video background from 116 ms to 28 ms.
- The old-font Tamil library check runs once per rule set (a version flag is saved), not on every start. The phone remote list is only sent when it changes, the live cue list is only redrawn when its list, index or item changes, and text fitting measures the reference line once instead of on every size step.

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
- Hymn library: public-domain hymn texts provided by [Hymnary.org](https://hymnary.org) (Calvin University), via Open Christian Data.
- Atelier slide pack artworks: 16 public-domain works from The Met Open Access (CC0), cropped to 16:9 and lightly colour-graded; full list in `src/shared/pack-assets/CREDITS.md`.
- Fonts: SIL Open Font License (via Fontsource).
- Speech and embedding models: Whisper (MIT) and multilingual-e5-small (MIT), in ONNX format from Hugging Face. Live Beam AI models: AI4Bharat IndicConformer Malayalam 120M (MIT), NVIDIA Parakeet TDT 0.6B v3 (CC-BY-4.0), indic-translate-mini (weights open; code Apache-2.0), Silero VAD v5 (MIT) and the GTCRN speech denoiser (MIT).
