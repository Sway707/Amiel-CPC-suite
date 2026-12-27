// Version history, shared by the app ("What's new") and the download page.
// Version numbering (from version 16 on): a big change — new features or a rework — gets a new
// whole number (16 → 17 → 18 …); a small change — a fix or a little addition — adds a point
// (16 → 16.1 → 16.2 …). Versions 1 to 16 each counted as a whole number under the older scheme,
// where every change request was one version; those released numbers are kept as they were.
// `kind: 'minor'` marks a small update, shown more quietly. `tag` is the release on the public
// downloads repo that holds that version's installers (some versions were not published on their
// own and are included in a later one — those have no `tag`).

export const CHANGELOG = [
  {
    version: '25.0.1',
    kind: 'minor',
    date: '2026-12-26',
    title: 'The update notice now says what is new before you update',
    tag: 'v25.0.1',
    notes: [
      'When a newer version is out, the notice at the top of the window now shows what the update brings, not only the version number. It shows the headline from the release notes \u2014 for example \u201cNew Live Beam AI: local speech that writes the words while someone speaks, with live captions in both directions\u201d \u2014 and a What\u2019s new button opens the full list of changes for that version.',
      'The headline and list come from the release notes on GitHub. Downloading, installing and the What\u2019s new window after updating work as before.',
    ],
  },
  {
    version: '25.0.0',
    date: '2026-12-26',
    title: 'New Live Beam AI: local speech that writes the words while someone speaks, with live captions in both directions',
    tag: 'v25.0.0',
    notes: [
      'Live Beam has a new built-in speech engine, Live Beam AI. It listens on this computer on any processor, with no graphics card and no key, and writes the words while the preacher is still speaking instead of waiting for a pause. Choose Malayalam, English or Auto (mixed Malayalam-English) in Settings \u2192 Speech & AI. Live Beam shows \u201cListening \u00b7 Live Beam AI\u201d; the older Whisper engine is still available under Speech engine on this computer.',
      'The free Live Beam AI models download once the first time it listens (about 200 MB for Malayalam with captions, about 870 MB with English or Auto) and then work offline. A progress line shows the download, and the models are kept for later services. Audio never leaves the computer.',
      'Phrase cuts are fixed: when the preacher speaks for a long time without a pause, long phrases are now cut at word boundaries using the model\u2019s own word timings, so no words are lost or repeated at the cut. Partial words appear while the person speaks, and each phrase is finished at a short pause or when it reaches its length limit.',
      'Speech now runs in its own background speech worker. The main window stays smooth while Live Beam listens, and Stop answers at once even while the models are loading.',
      'Live captions on the lower third work in both directions on this computer: Malayalam speech to English and English speech to Malayalam. A small local translator writes the other language without a key. Cloud speech keeps Malayalam to English captions only.',
      'Hum and room noise are handled: mains hum (50/60 Hz) is removed, quiet speech is lifted to a normal level, and a speech denoiser runs automatically only when hum is heard (in Settings \u2192 Speech & AI, Hum & room noise can be Automatic, Off, or Always denoise for a loudspeaker room). Voice detection ignores hum, claps and thumps, so silence and noise do not make words.',
    ],
  },
  {
    version: '24.0.0',
    date: '2026-12-23',
    title: 'New Sunday Media Roster: a free team builder for church media teams',
    tag: 'v24.0.0',
    notes: [
      'The website has a new page, Sunday Media Roster (site/roster/), linked from the top bar as Roster. Pick a month, add a team member with a name, a role (Media Lead, Livestream, Sound, Slides, Camera, Lighting, Photography, or a custom Other role) and the Sundays they serve.',
      'The roster is grouped into Sunday cards and colour-coded by role, with a people, assignments and gaps summary, a team directory for editing or removing people, one-click removal from a single Sunday, and Undo for removals and Clear all. A sample team appears on the first visit and can be cleared with Start fresh.',
      'Print gives a clean roster sheet; Export CSV writes one row per assignment. Everything is saved only in the visitor\u2019s browser (localStorage key sunday-media-roster-v1); there is no account, server or upload. The privacy policy explains this.',
    ],
  },
  {
    version: '23.1.1',
    kind: 'minor',
    date: '2026-12-23',
    title: 'Website: maker\u2019s details corrected to England',
    tag: 'v23.1.1',
    notes: [
      'The download page and the legal page now say that Amiel Sam is an independent developer in England, not Kerala, India.',
      'The legal page now uses the law of England and Wales instead of Indian law: the UK GDPR and the Data Protection Act 2018, the Privacy and Electronic Communications Regulations (PECR) for cookies, the Consumer Rights Act 2015, and the Information Commissioner\u2019s Office for data complaints.',
    ],
  },
  {
    version: '23.1.0',
    kind: 'minor',
    date: '2026-12-23',
    title: 'Plain for lyrics: a switch for every Slide pack look',
    tag: 'v23.1.0',
    notes: [
      'Every Slide pack look now has a Plain for lyrics switch in Design → Slide pack. Turn it on to keep the look\u2019s background picture \u2014 drawing or Atelier artwork \u2014 and drop the title styling. Lyrics and Bible verses then show in clean Inter words in a lower-third band, with no church name, title, subtitle, small line, title veil or title layout. Dark pictures use light words with a soft shadow; light pictures use dark words.',
      'Plain mode has its own Lyrics size slider (40\u2013110 px) and still uses the look\u2019s text colour and motion speed. The Font and Title layout controls and the title words are hidden while it is on, and Add title slide to Slides is turned off. Each look remembers its own plain setting while you try other looks. Use for lyrics & verses and Open in Designer carry the plain style with them, and the look card shows plain lyrics when the switch is on.',
    ],
  },
  {
    version: '23.0.0',
    date: '2026-12-23',
    title: 'Slide pack polish, a title layout picker, and the Atelier family: 16 public-domain artworks from The Met Open Access',
    tag: 'v23.0.0',
    notes: [
      'Title layout picker: the Slide pack studio now has a Title layout menu with eight choices: Centre, Lower third, Upper third, Left side, Right side, Inside the frame, Top and bottom and Split corners. Each layout puts the words in its own safe box, with matching alignment. Preview a title, lyrics or a verse to see where the words sit. Choosing a layout does not change the saved look.',
      'Clear words on every look: title slides now get a soft veil behind the words, shaped by the title layout, so words stay separate from bright drawings and the rest of the artwork stays clear. The small line above (church name) and small line below (vision or year) are larger and brighter. On script-title looks (Dawn Curtain, Rose Aperture, Rose Garden, Blooming Roses, Violet Storm, Petal Wash, Cloud Sea) the small lines use Cinzel capitals and the subtitle uses italic Lora, so they stay easy to read. Text fitting now counts the gaps between the small lines, the title and the subtitle, so tall titles fit their space.',
      'Atelier family: 16 new looks, 8 still and 8 moving, made from public-domain paintings, cloud studies, ink landscapes, a botanical painting and a gold folding screen from The Met Open Access (CC0). Each work was cropped to 16:9, lightly matted and packed with the app, so every look still works offline. Every Atelier look keeps one side calm for the words, with a soft wash in the look\u2019s own colour on the text side. Files and full credits are in src/shared/pack-assets/ (CREDITS.md). The pack now has 116 looks: 58 still and 58 moving across nine families.',
      'Material finish: the film grain layer is now fine noise instead of repeating lines, which looks more like paper and less like a screen pattern. Verdant Arch, Olive Wind, Golden Bokeh and Golden Dust now use the Centre title layout.',
    ],
  },
  {
    version: '22.0.0',
    date: '2026-12-23',
    title: 'Slide pack: 100 drawn church looks (50 still and 50 moving) for titles, lyrics and verses, with your own church name, font, size and colours',
    tag: 'v22.0.0',
    notes: [
      'Design has a new Slide pack studio with 100 slide looks in eight families: Curtain, Emblem, Halo, Floral, Brush, Glow, Gothic and Sky. 50 are still and 50 move. Every look draws its own background picture in the app, so nothing downloads and every look works offline. The families take their inspiration from gold curtains and crosses, engraved nativity arches, grayscale ripples, burgundy botanical prints, blue and white brush strokes, warm bokeh rays, blackletter pages with angels, and sunset gradients.',
      'Each look is a title slide and a background for songs and Bible verses. The title slide has a small line above (church name), a series title, a subtitle and a small line below (vision or year), placed around the drawing. The look can be changed in the studio: church name, series title, subtitle and small line, font (8 fonts), title size, text colour, and motion speed for moving looks. Preview tabs show the look with a title, song lyrics or a Bible verse.',
      'Choose a look and press Add title slide to Slides to make a ready presentation, Use for lyrics & verses to put the look behind songs, Bible passages and slides on the projector, or Open in Designer to change anything else. Pack looks also appear in the look menu in Slides and in Show → Looks (Slide pack · Still and Slide pack · Moving). A title slide in Slides now has fields for the small line above and below and its own title size.',
      'The drawings are SVG and CSS only: the background stays with its pack look when it is used behind songs, verses and slides, moving looks animate with CSS on the projector, preview and live outputs, and reduced-motion settings keep them still.',
    ],
  },
  {
    version: '21.1.0',
    kind: 'minor',
    date: '2026-12-23',
    title: 'Website: plain-language privacy, terms, cookie, refund and accessibility policies, a cookie note, and keyboard-friendly pages',
    tag: 'v21.1.0',
    notes: [
      'New legal page (site/legal.html) collects the privacy policy, terms and conditions, cookie policy, refund policy, accessibility notes and business and contact details in one place, linked from every footer. It states plainly that the website sets no cookies and runs no analytics, that the app keeps data on your computer, that Deepam Suite is free so there is nothing to refund, and that contact and grievance requests go through GitHub.',
      'The download page shows a small cookie note on the first visit: no tracking cookies, no analytics, no embeds. Your browser only remembers that you closed the note; a button on the cookie page clears that choice.',
      'Accessibility and clarity: a skip-to-content link, a visible focus ring, Enter and Space open screenshots and Escape closes them, the lightbox is announced as a dialog, the footer text colour is darker for better contrast, the version history buttons say whether they are open, and the footer names the maker, the contact channel, image credits and non-affiliation with linked services.',
      'The website shows no reviews or ratings, and no forms, accounts or payment are added, so no extra personal data is collected.',
    ],
  },
  {
    version: '21.0.0',
    date: '2026-12-21',
    title: 'New look from scratch: the calm Deepam theme, a compact layout, one icon family and quality-of-life features',
    tag: 'v21.0.0',
    notes: [
      'The whole interface is redrawn with the new Deepam look: warm charcoal and lamp amber, quiet lines instead of boxes in boxes, red kept for live, off-air and deletes, green only for ready and OK. Amber marks the one thing to press on each screen, so the eye knows where to go. The earlier themes (Lumen, Stillwater, Daylight and the rest) stay under Settings → Look & feel → More looks.',
      'One icon family of hand-drawn line icons replaces the emoji across the window: navigation, toolbar buttons, library rail, live controls, annotate bar, dialogs, online search, run sheet and the right panel. Each icon has one meaning everywhere in the app (play is always “go live”, x is always “remove”).',
      'Compact by default: tighter spacing, smaller text, an 8 px corner and a narrower preview / live panel, so the run sheet and the words on screen get the room. Comfortable spacing is one click away in Settings → Look & feel.',
      'The welcome screen is rebuilt around the first minute: one question (“What are we showing?”), three short steps, a “Try a sample service” button that loads a welcome, a song and John 3:16, and “Jump back in” with the songs and readings you showed last.',
      'Settings is split into six short pages with a list on the left — Look & feel, Screens & streaming, Speech & AI, Bible & songs, Church & remote, Data & about — with plain questions in place of technical labels. Appearance starts with four curated looks; the sliders moved under Details.',
      'Quality-of-life: “Recently shown” in Show and at the top of Quick search (Ctrl+K), grouped results in Quick search, Undo for “Clear all”, a live slide counter (3 / 12) next to the Live label, a one-line hint strip under the live buttons, and a keyboard hint on Go live.',
      'The Show library is slimmer and the rail uses icons, so songs and verses show more at once. The phone remote and the download website share the Deepam look: warm ink, lamp amber, line icons, one clear download button, short steps to start, a calmer guide that opens one screen at a time, and common questions answered before you need to ask.',
    ],
  },
  {
    version: '20.2.0',
    kind: 'minor',
    date: '2026-12-20',
    title: 'Phone remote in English and the Lumen look; all website screenshots in Lumen',
    tag: 'v20.2.0',
    notes: [
      'The phone remote now shows scripture in English, because the operators read English: the now-showing bar, the preview, detected scriptures, the showing-now list, the Set list tab and the Bible chapter and search results all use English references and English verse text, whatever language the main Bible is in. When you tap Show (or a verse or a reading), the projector still shows Malayalam and English together as before.',
      'The phone remote has the Lumen look: graphite panels, system blue buttons and the same clean type as the computer app.',
      'Every screenshot on the download website (Show, Live Beam, Songs, Slides, Design, Templates, Bible, Lexicon, Service, Notes, Phone remote, Quick search and Settings) now shows the Lumen look, not the old purple look.',
    ],
  },
  {
    version: '20.1.1',
    kind: 'minor',
    date: '2026-12-20',
    title: 'New website look, new Show screenshot and clearer remote guide',
    tag: 'v20.1.1',
    notes: [
      'The download website has a new design in the same clean, Mac-style look as the app’s Lumen theme: graphite surfaces, system blue, rounded cards, a sticky top bar and a window-framed screenshot of the app.',
      'New Show screenshot in the Lumen look, on the website and in the Show guide. The feature cards and the Bible and phone remote guides now explain the Set list tab, the verse picker and showing several verses together (John 3:16-17).',
    ],
  },
  {
    version: '20.1.0',
    kind: 'minor',
    date: '2026-12-20',
    title: 'Phone remote: set list tab, pick several Bible verses, and show a range like John 3:16-17',
    tag: 'v20.1.0',
    notes: [
      'New Set list tab on the phone remote: it shows the run sheet of the current service — sections, songs, Bible readings, slide decks and announcements. Choose another service from the menu. Tap an item to show it on the screen; tap it again to open its slides and jump to any slide. Song and Bible items show their first words or verse so you can find them fast.',
      'Bible tab on the phone: after you search (for example “John 3” or “John 3:16”), the chapter opens below the results with every verse written out. Tap one verse to show it, or tap several verses (for example 16 and 17) and press Show to put John 3:16-17 on one slide. Use ◀ and ▶ to move to the next or previous chapter.',
      'Show more than one verse on the presentation: a short range such as John 3:16-17 now stays together on one slide (up to 5 verses or about 700 letters). Longer ranges are split into a few slides so the words stay big. The reference on the slide reads “John 3:16-17”.',
      'Bible page on the computer: Shift-click a second verse to pick a range (for example 16 to 17), then press Enter or the new ▶ Show button to show all of them on one slide. The 📑 Verse list button adds the whole range too.',
    ],
  },
  {
    version: '20.0.0',
    date: '2026-12-20',
    title: 'New Lumen look: a clean, Mac-style redesign of the whole window',
    tag: 'v20.0.0',
    notes: [
      'New default theme, Lumen: the whole window is redrawn from top to bottom in the style of modern Mac apps. One system font (SF Pro on Mac, Segoe UI on Windows), graphite surfaces, system blue, a quiet sidebar with rounded selected items, pill-like segmented controls, soft rounded cards and thinner scrollbars.',
      'New shape language for Lumen: buttons and fields share one rounded shape, the main action is a solid blue button, live rows and the open run-sheet card use a soft blue tint, and the library, cue list, preview and live panels all follow the same spacing.',
      'Accessibility carries over: blue focus glow on every control, larger live buttons, reduced-motion and high-contrast support, and screen-reader labels. It also respects your own accent colour if you pick another one.',
      'It is a choice: pick Lumen in Settings → Look & feel (look for the new card). Stillwater, Sanctuary, Daylight, Kasavu, High contrast, Midnight blue, Evergreen and the looks of versions 1 to 10 are all still there. Your saved theme is kept; only new installs start with Lumen.',
    ],
  },
  {
    version: '19.0.0',
    date: '2026-12-20',
    title: 'New default look: Stillwater — cleaner, calmer and easier on the eyes',
    tag: 'v19.0.0',
    notes: [
      'New default theme, Stillwater: deep backwater green with a warm marigold lamp. Quiet panels, sentence-case headings, one type family, softer cards and a clear accent colour, so the live slide stays the brightest thing on screen. It keeps the Guided menu and comes with the new Clear design.',
      'Easier to see and use: a visible keyboard focus ring on every button, field, link and menu item in all themes; bigger targets on the live controls (Go live, Prev / Next, Black, Logo, Projector, Stage, Alert and the layer buttons); lighter text has stronger contrast; headings use plain sentence case instead of small capitals.',
      'Respects your computer’s settings: when “reduce motion” is on, animations and fades in this window stop; when “increase contrast” is on, borders and fields get thicker. Screen readers now hear the screen names, the current screen, the Preview and Live screens, and every message shown in the bottom bar.',
      'Every earlier look is still there under Settings → Look & feel: Sanctuary, Daylight, Kasavu, High contrast, Midnight blue, Evergreen and the looks of versions 1 to 10. Your saved theme is kept; only new installs start with Stillwater.',
    ],
  },
  {
    version: '18.2.0',
    kind: 'minor',
    date: '2026-12-19',
    title: 'Change the transition length; faster, smoother app',
    tag: 'v18.2.0',
    notes: [
      'Transition length is now easy to change: in Settings → Transition between slides choose the style (Fade, Slide, Zoom or Cut) and drag the length slider from 0 to 2000 ms, or pick Fast (200 ms), Normal (400 ms) or Slow (800 ms). The same control is in Show → Looks. It applies at once to the projector, stage display and OBS output.',
      'Faster start-up: the library is checked for old-font Tamil text once instead of on every start. New and imported songs are still fixed when saved.',
      'Smoother live use: the phone remote list is only sent when it changes, the cue list is only redrawn when it changes, slide text is measured with fewer forced layouts, and song search keys finish building in the background even when the window is busy.',
    ],
  },
  {
    version: '18.1.0',
    kind: 'minor',
    date: '2026-12-19',
    title: 'Song translation fix and bigger song slides',
    tag: 'v18.1.0',
    notes: [
      'Fixed: an English translation line that ends with a semicolon (for example “Alleluia;”, “Holy; holy; holy” or “Yeshua; King of kings”) was mistaken for old Tamil-font text and shown as Tamil letters. English lines now stay in English; real old-font Tamil songs still become readable Tamil.',
      'A stray Tamil line inside an English or Malayalam translation (for example a Tamil “Hallelujah” left at the end of an English translation) is now removed. Songs already in your library are fixed when the app starts; a Tamil song, or a translation that is fully Tamil, is left alone.',
      'Song slides are easier to read: the slide pictures in Show (▦ Pictures) and on the Songs page are larger, and the lyric lines with the translation under them are shown in bigger text.',
      'Includes all the 18.0 changes: the detailed theme builder (primary and secondary lyric sizes, colours and spacing), motion graphics and 11 new projector looks, Bible verses in English and Malayalam together, annotate on verses, and verse lists for the sermon.',
    ],
  },
  {
    version: '18.0.0',
    date: '2026-12-19',
    title: 'Theme builder with motion graphics, English + Malayalam Bible verses, annotate on verses, and verse lists for the sermon',
    notes: [
      'Detailed theme builder in Design: set the size of the primary lyrics/verses (largest and smallest) and the second language separately. New “Secondary lyrics & second language” section: size from 30% to 140% of the main words, its own colour, weight, italic, opacity and the space above it. It applies to song translations, Manglish and the second Bible version.',
      'New motion graphics for the background: Drift, Aurora, Turning light rays, Bokeh lights, Floating dust, Slow waves and Light sweep, each with speed, strength and light colour. They are drawn by the projector itself (no video files), stay still in thumbnails and in smooth mode, and look strong on a big screen with dark grounds and large bright words.',
      '8 new motion themes in Design → Templates → Motion (Aurora Worship, Golden Rays, Bokeh Praise, Starlight Dust, Ocean Waves Live, Light Sweep, Sunrise Glory, Pentecost Flames) and 3 new Bible looks (Proclaimer, Bold Word, Open Pulpit) made for projection.',
      'Bible verses now always show English and Malayalam together on the projector and in preview, even when no second version is chosen: the other built-in Bible goes under the main text. The reference line shows both languages (for example “John 3:16 KJV · യോഹന്നാൻ 3:16”) and can be plain, a pill, an accent bar or underlined.',
      'Annotate on the verse: new ✎ Annotate button above the layers (key A; also in Simple mode). Draw on the Live screen with a pen, highlighter, text note or eraser, in five colours and any size. Undo and Clear buttons remove marks. The marks go to the projector, preview and OBS output with the slide, and clear when the next slide goes live.',
      'Verse lists (sermon set lists): new Show → 📑 Verse list tab and a 📑 Verses button in Simple mode. Make named lists, add verses by typing a reference in English or Malayalam (or from the Bible page with 📑 Verse list), reorder or remove them. Click a verse to show it, then Prev / Next move through the list. Verse lists also sync between computers and are kept in backups.',
    ],
  },
  {
    version: '17.4.1',
    kind: 'minor',
    date: '2026-12-18',
    title: 'Simple mode fits small screens; captions and Bible language fixes',
    tag: 'v17.4.1',
    notes: [
      'Simple mode now fits on a small screen without scrolling: it shows only the live monitor, the large Previous and Next buttons and the quick buttons (Bible, Overlays, Black, Logo, Clear words, Clear all, Alert). The Exit simple mode button no longer covers the panel.',
      'The Captions button in the Simple mode Overlays panel now turns on live captions by itself when captions are off, using the spoken language.',
      'The Bible “Remove imported” list shows the correct language name for an imported Bible (for example Tamil).',
    ],
  },
  {
    version: '17.4.0',
    kind: 'minor',
    date: '2026-12-18',
    title: 'Remove imported song and Bible libraries, readable old-font Tamil songs, more Simple mode controls',
    tag: 'v17.4.0',
    notes: [
      'Songs imported from VerseVIEW or other files that were stored in the old Bamini Tamil font no longer show as gibberish. They are converted to Unicode Tamil when imported, and songs already in your library are fixed when the app starts. Section labels like “Verse 1” and English lines stay as they are.',
      'New “🗑 Imported…” button on the Songs page: it lists the imported song databases in your library (for example VerseVIEW, another song program, or an online search) with how many songs came from each, and lets you remove one or all of them. Songs you made yourself and the built-in hymns stay. The other program’s own database on the computer is not touched.',
      'New “🗑 Remove imported” button on the Bible page (also in Settings → Bible versions) removes an imported Bible version. The built-in Malayalam (1910) and English (KJV) Bibles stay.',
      'Simple mode now has more controls beside the two large Previous and Next buttons: 📖 Bible (find a verse by reference or words and show it), ◧ Overlays (show or hide each overlay and live captions), ■ Black, ◆ Logo, ▭ Clear words, ✕ Clear all and 📣 Alert.',
    ],
  },
  {
    version: '17.3.0',
    kind: 'minor',
    date: '2026-12-18',
    title: 'AI Manglish: Malayalam lyrics in English letters as second lyrics',
    tag: 'v17.3.0',
    notes: [
      'New “AI Manglish” button in the song editor: your AI service writes each Malayalam line in Manglish (Malayalam in English letters, the way Malayalam Christians write songs) under it as second lyrics, for the projector, cue list and stage display.',
      'It does not translate the meaning into English and does not use Malayalam script. It uses the AI service set up in Settings → Speech & AI (any supported service, or Ollama on this computer).',
      'Check the lines after it runs, then press Save. “Remove translation” removes the Manglish too.',
    ],
  },
  {
    version: '17.2.0',
    kind: 'minor',
    date: '2026-12-18',
    title: 'Sync songs and plans between computers, and a Simple mode with big buttons',
    tag: 'v17.2.0',
    notes: [
      'Sync with another computer: in Settings → Sync with another computer, choose a shared folder both computers can open (OneDrive, Google Drive, Dropbox, a church network drive or a USB drive). Songs, presentations and service plans from both computers are merged both ways. The newest edit wins, and a delete on one computer deletes the item on the other too.',
      'Sync runs by itself: a change is shared about a second after you save, and the shared folder is checked every 15 seconds and watched for changes. “Sync now” runs it at once. Everything can be switched off with the sync toggle.',
      'Simple / Accessible mode: in Settings → Simple mode & readable text, turn on Simple mode to hide the other screens and the library. Only the Show screen and two large Previous and Next buttons stay. A small “Exit simple mode” button in the corner returns to the full controls. Turn it off in Settings whenever you like.',
      'Minimum slide text size: a new toggle keeps the words on the projector large enough to read. Long lines wrap onto more lines instead of getting smaller. Choose the smallest size from 40 to 120 px.',
    ],
  },
  {
    version: '17.1.0',
    kind: 'minor',
    date: '2026-12-18',
    title: 'Live Beam hears the church speaker and holds on over weak WiFi',
    tag: 'v17.1.0',
    notes: [
      'Live Beam now hears the church speaker better through a laptop microphone: quiet speech starts a phrase at a lower level, soft syllables and trailing words are kept, and each quiet phrase is lifted to a normal level before recognition.',
      'On weak WiFi the cloud speech engine sends fewer, longer phrases when it answers slowly, gives the cloud a fresh try after a pause, and does not let the English caption hold the sermon words back.',
      'The speech engine gets a short guide with worship words, Bible book names, the title and lines of the song being sung and the last words said, so names and verses are spelled better. Gemini and OpenRouter are told to expect fast speech, an accent and loudspeaker sound.',
      'Low hum and rumble from a room microphone or loudspeaker are cut before speech is detected.',
    ],
  },
  {
    version: '17.0.0',
    date: '2026-12-18',
    title: 'Any Bible version, and translated Malayalam songs split neatly',
    tag: 'v17.0.0',
    notes: [
      'Import any Bible version from Settings → Bible versions or the Bible page: JSON, Zefania or OSIS XML, or a text/CSV/TSV table. Imported versions work in the Bible reader, Show, Live Beam, slides and the phone remote.',
      'Malayalam songs with an English translation now split both languages evenly across slides by themselves — no need to change “Lines per slide” to 8. Each slide gets the same number of Malayalam and English lines.',
      'Fixed lines-per-slide choices now work for translated songs too, and a song with no line setting splits automatically at 6 lines per language.',
      '“Default lines per slide” in Settings → Songs now offers 8 lines as well.',
    ],
  },
  {
    version: '16.2.0',
    kind: 'minor',
    date: '2026-12-15',
    title: 'Updates install themselves',
    tag: 'v16.2.0',
    notes: [
      'Check for a new version now downloads the update and starts the installer for you, with a progress bar you can cancel — no more going to the website. On Windows it runs the installer and closes the app so it can update; on Mac it opens the installer to drag into Applications.',
      'The “Made by Amiel Sam” credit and copyright now live only in Settings → About, instead of showing around the app.',
    ],
  },
  {
    version: '16.1.0',
    kind: 'minor',
    date: '2026-12-14',
    title: 'Clearer version numbers',
    tag: 'v16.1.0',
    notes: [
      'From now on, big updates get a new whole number (17, 18 …) and small updates add a point (16.1, 16.2 …), so the number tells you how large a change it was.',
      'Tidied the version history: version 13 was never released on its own — its new-VerseVIEW reading went out as part of version 14 — so it no longer shows broken download links.',
    ],
  },
  {
    version: '16.0.0',
    date: '2026-12-14',
    title: 'Songs and hymns on the phone remote, and a safer, locked app',
    tag: 'v16.0.0',
    notes: [
      'The phone remote now reaches every song and the 29,000 built-in hymns: search by name, by words, or by VerseVIEW song number (e.g. 245). VerseVIEW songs show their number; tapping a hymn adds it to your songs and opens it.',
      'Stronger protection for the remote: the PIN is checked safely and locks out a device that keeps guessing (longer each time), only Deepam’s own pages can connect, and the remote page can’t be embedded in another website.',
      'The app is hardened: its windows only ever open Deepam’s own screens (links open in your normal browser), developer tools are off in the installed app, and background helpers are switched off so the app can’t be used to run other code.',
      'The installed app’s code is shrunk and scrambled and loads only from the sealed app file, so it is hard to read or change.',
    ],
  },
  {
    version: '15.0.0',
    date: '2026-12-14',
    title: 'Song numbers, and Live Beam knows every song',
    tag: 'v15.0.0',
    notes: [
      'Songs imported from VerseVIEW keep their VerseVIEW song number. Type the number (e.g. 245 or #245) in any song search to find it straight away; the number shows next to the song. Songs you imported before get their numbers when you import VerseVIEW again.',
      'You can give any song a number yourself in the song editor (“Song no.”).',
      'When Live Beam hears singing, it now checks all your songs – VerseVIEW songs included, in Malayalam or Manglish – and the 29,000 built-in hymns, and offers “♪ Sounds like …”. Clicking a hymn adds it to your songs and puts it in preview.',
    ],
  },
  {
    version: '14.0.0',
    date: '2026-12-14',
    title: 'Deepam finds VerseVIEW’s songs for you',
    tag: 'v14.0.0',
    notes: [
      'Songs → ⤓ VerseVIEW now searches the whole computer when VerseVIEW’s songs are not in their usual place: Documents, Desktop, Downloads, a backup copied from another computer, a songs export (.xml) – wherever they are. You don’t need to find the file yourself.',
      'It shows how far it has got, can be stopped, and only takes real VerseVIEW song files (other programs’ files called songs.db are left alone).',
      'On a Mac, if asked whether Deepam Suite may open your Documents, Desktop or Downloads folder, click Allow so it can look there.',
    ],
  },
  {
    version: '13.0.0',
    kind: 'minor',
    date: '2026-12-14',
    title: 'Songs from the newest VerseVIEW',
    includedIn: '14.0.0',
    notes: [
      'Songs → ⤓ VerseVIEW now finds and reads the song library of newer VerseVIEW versions (song › songs.db) as well as older ones (song › default.db), on Mac and Windows, with the Malayalam title, the second-language lines, author, key and tags.',
      'It looks through every VerseVIEW folder on the computer, including the app itself in Applications, so a freshly installed VerseVIEW is found too.',
      'If it still can’t find the songs, the file window opens where VerseVIEW keeps its data and shows hidden folders, so the file is easy to pick.',
    ],
  },
  {
    version: '12.0.0',
    date: '2026-12-14',
    title: 'Tools that other presentation programs have',
    tag: 'v12.0.0',
    notes: [
      'Alert button (next to Stage display): put a nursery call (“Parent of child no. 23…”), a car number or any message across the bottom of the screens over whatever is showing, in English or Malayalam. It goes away by itself after 15 s, 30 s or 1 minute. The phone remote can send alerts too.',
      'Jump in the song with one key: C for the chorus, V for the next verse, P pre-chorus, Shift B bridge, T tag, E ending, I intro. The phone remote has Verse, Chorus and Bridge buttons.',
      '⏵ Auto above a song or slides moves to the next slide by itself every few seconds and can loop: good for announcements before the service.',
      'Song usage (Songs → 📊 Usage): every song shown is counted once a day, with dates, author and CCLI number, and can be saved as a spreadsheet for your CCLI copy report.',
      'Test pattern (Settings → Screens, or Ctrl K → test pattern): a grid, circles, colour bars and grey steps to line up and focus the projector.',
    ],
  },
  {
    version: '11.0.0',
    date: '2026-12-14',
    title: 'A new look that is easier to find your way around',
    tag: 'v11.0.0',
    notes: [
      'New Guided menu: every screen has its name and a short line saying what it is for, grouped by what you are doing (Present · Prepare · Scripture · Plan & share), with “Search everything” at the top and Settings at the bottom.',
      'New Sanctuary theme: calm dark grey with one warm lamp colour, so the slides and your next step stand out instead of the app.',
      'Each theme is its own design, not just new colours: Daylight has light floating panels with soft shadows and tabs along the top; Kasavu is cream and gold with a book-like serif font; High contrast has bold borders and large text for small screens and older eyes; Midnight has rounded floating panels with the screens on the left; Evergreen is flat and compact with an icon-only menu.',
      'Choose from 9 themes in Settings → Look & feel: 6 new ones (Sanctuary, Daylight, Kasavu, High contrast, Midnight, Evergreen) plus the looks of earlier versions: Glass (v6–v10), Workspace (v3–v5) and Original (v1–v2).',
      'Want only the colours? Every theme has a “Colours only” button that changes the colours and keeps your current layout and design.',
      'Choose the menu layout yourself too: Guided, Top bar (tabs like a website), Icons only (the most room) or Classic (as in versions 1 to 10).',
      'Resize anything by dragging: the edge of the menu, the preview and live column, and the dividers between lists and editors on every screen. Your sizes are remembered; double-click a divider to put it back.',
      'Liked the old look? Settings → Look & feel → Glass brings back version 10 as it was.',
    ],
  },
  {
    version: '10.0.0',
    date: '2026-12-13',
    title: 'Cleaner lyrics from the internet',
    tag: 'v10.0.0',
    notes: [
      'Songs found online keep only the words that are sung. Credits (singer, album, writer, music, mixing), copyright and licence notes, share buttons, links, dates, comments, related songs and paragraphs about the song are left out.',
      'Malayalam pages that print the song again in Manglish, or with an English meaning, now give just the Malayalam.',
      'Chord sheets work too: chords written inside the words ([G]Amazing), chord lines and guitar tabs are removed.',
      'New “🤖 Tidy with AI” button when checking a song from the internet: your AI key picks out only the sung words, without changing or translating them. Undo puts the text back.',
    ],
  },
  {
    version: '9.0.0',
    date: '2026-12-13',
    title: 'Thousands of songs, ready to go',
    tag: 'v9.0.0',
    notes: [
      'About 29,000 classic English hymns are built in, old and rare ones included, with verses and chorus already set up. They show up below your own songs whenever you search (in Songs and in Show), so you can present one straight away or add it to your songs. Courtesy of Hymnary.org (public domain).',
      'Import from VerseVIEW: one button finds VerseVIEW’s song database on the computer and brings in every song, with its second-language lines as a translation. You can also choose VerseVIEW’s default.db or an exported songs .xml.',
      'Add many songs at once: paste a list of song names (adding the singer helps) and each one is found in the hymn library or on the internet and added to your songs, with a list of any it could not find.',
    ],
  },
  {
    version: '8.0.0',
    date: '2026-12-13',
    title: 'Verses on screen in about a second',
    tag: 'v8.0.0',
    notes: [
      'Live Beam uses the fast cloud speech engine automatically when your AI key can do speech: Groq (free, fastest), OpenAI, Google Gemini, Mistral or OpenRouter. No separate speech key needed.',
      'Each phrase is sent as soon as the preacher pauses, so a verse shows about a second after it is said. It slows down only when the service asks, and the built-in model fills in meanwhile.',
      'Live Beam now says which engine is listening and how fast it answered, e.g. “Listening · Cloud (Groq) · 420 ms”.',
      'Uses less: silences are cut out before audio is sent, sermon summaries send a shortened transcript, slides and summaries use smaller limits, and a song is translated in one request instead of one per section.',
      'Claude, DeepSeek and xAI keys cannot turn speech into text, so listening stays on the computer with those; they still work for slides and summaries.',
    ],
  },
  {
    version: '7.0.0',
    date: '2026-12-12',
    title: 'Faster and smoother, with handy extras',
    tag: 'v7.0.0',
    notes: [
      'Much faster on Mac and Windows: thumbnails no longer play videos or animations (a video background was being played up to 13 times at once), moving backgrounds are drawn by the graphics card instead of being repainted 60 times a second, and slides off the screen are not drawn until you scroll to them.',
      'Starts about a third quicker, and Go live and Settings open more than twice as fast.',
      'Smooth mode for slower computers (Settings → Look & feel).',
      'Warns you if a Mac or Windows PC is running the wrong download for its chip, which makes everything slow.',
      'Quick search (Ctrl/⌘ K): jump to any song, Bible verse, screen or action by typing.',
      'Tells you when a new version is out, and shows what changed after you update.',
      'Keyboard shortcuts sheet: press ? anywhere.',
      'Undo after deleting a song, overlay or presentation.',
      'Remembers the window size and position and the screen you were on.',
    ],
  },
  {
    version: '6.0.0',
    date: '2026-10-11',
    title: 'Design studio, church templates and web lyrics search',
    tag: 'v1.0.0-build9',
    notes: [
      'Design view: 42 church looks, 20 overlays (offering QR/UPI codes, Malayalam tickers, logos, clocks) and 23 ready slide sets in English and Malayalam.',
      'Drag the words, overlays and logos anywhere on the screen; deep background and text controls and 12 new fonts.',
      'Make the app your own: accent colour, wallpaper, frosted glass, size and layout.',
      'Online song search through Google (Bing and DuckDuckGo as backups), including Malayalam and Manglish, plus a built-in browser.',
      'Live Beam tested on Malayalam and English sermons and songs, with many detection fixes.',
    ],
  },
  {
    version: '5.0.0',
    date: '2026-08-16',
    title: 'Any AI provider and a full phone remote',
    notes: [
      'The optional AI features work with a key from any major provider (or Ollama on the same computer).',
      'The phone remote can add, edit and delete songs and put songs, verses and overlays on screen.',
    ],
  },
  {
    version: '4.0.0',
    date: '2026-06-21',
    title: 'Its own look, online songs and faster speech',
    notes: [
      'A new look of its own for the Show workspace.',
      'Search the internet for song lyrics, including Malayalam songs.',
      'Import big Malayalam song collections in many formats at once.',
      'Faster speech recognition, with a stronger model as an option.',
    ],
  },
  {
    version: '3.0.0',
    date: '2026-04-26',
    title: 'Show workspace and layered output',
    notes: [
      '“Made by Amiel Sam” in the app.',
      'Show workspace: library, run sheet and cue list in one place.',
      'Layered output: background, slide and overlays, each cleared on its own, with transitions.',
      'Media library, music and effects player, metronome and timers.',
    ],
  },
  {
    version: '2.0.0',
    date: '2026-03-01',
    title: 'Works offline',
    notes: ['The speech and search AI models are built into the installers: nothing extra to download.'],
  },
  {
    version: '1.0.0',
    date: '2026-01-11',
    title: 'First version',
    notes: [
      'Live Beam: listens to the sermon in Malayalam or English and brings up the verses being preached.',
      'Songs that follow the singers, slides, sermon notes for the congregation, Malayalam and English Bibles with Greek and Hebrew word meanings.',
      'Projector, stage display, livestream lower third and phone remote over the church Wi-Fi.',
    ],
  },
];

/** Compare "7.0.0"-style versions: negative when a < b. */
export function compareVersions(a, b) {
  const pa = String(a || '0').replace(/^v/, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = String(b || '0').replace(/^v/, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
}

/** Pull the update headline and change list from a GitHub release note (title line + "- " items). */
export function releaseHighlights(body) {
  const clean = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
  const lines = String(body || '').replace(/\r\n?/g, '\n').split('\n');
  let title = '';
  let inList = false;
  const notes = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { if (notes.length) inList = false; continue; } // a blank line ends the list
    if (/^([-*_])\1{2,}$/.test(line)) continue; // horizontal rule
    if (/^download page:/i.test(line)) { inList = false; continue; }
    const m = line.match(/^[-*]\s+(.+)$/);
    if (m) { notes.push(clean(m[1])); inList = true; continue; }
    if (!title && !notes.length) { title = clean(line.replace(/^#+\s*/, '')); continue; }
    // a wrapped line continues the change listed above it (inside the list)
    if (inList && notes.length) notes[notes.length - 1] = `${notes[notes.length - 1]} ${clean(line)}`.trim();
  }
  return { title: title.slice(0, 300), notes: notes.slice(0, 20).map((n) => n.slice(0, 1200)) };
}
