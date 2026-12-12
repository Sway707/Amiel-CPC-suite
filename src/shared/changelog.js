// Version history, shared by the app ("What's new") and the download page.
// The major version counts the change requests made for the app: each request is one version.
// `tag` is the release on the public downloads repo that holds that version's installers
// (versions before 6 were not published separately).

export const CHANGELOG = [
  {
    version: '7.0.0',
    date: '2026-12-12',
    title: 'Faster and smoother, with handy extras',
    tag: 'v7.0.0',
    notes: [
      'Much faster on Mac and Windows: thumbnails no longer play videos or animations (a video background was being played up to 13 times at once), moving backgrounds are drawn by the graphics card instead of being repainted 60 times a second, and slides off the screen are not drawn until you scroll to them.',
      'Starts about a third quicker, and Go live and Settings open more than twice as fast.',
      'Smooth mode for slower computers (Settings → Appearance).',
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
