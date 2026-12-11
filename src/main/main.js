import { app, BrowserWindow, ipcMain, protocol, net, screen, dialog, session, shell, safeStorage, systemPreferences, Menu, powerSaveBlocker } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Store } from './store.js';
import { LiveServer } from './server.js';
import { importFile, IMPORT_FILTERS } from './importers/index.js';
import { aiSlides, aiSermonNotes, aiTranslateLines } from './ai.js';
import { newSong } from '../shared/songs.js';
import { DEFAULT_THEME } from '../shared/render.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(here, '..', '..');
const isMac = process.platform === 'darwin';

if (!app.requestSingleInstanceLock()) app.quit();

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

let store, server, controlWin = null, projectorWin = null, stageWin = null;
let liveState = { seq: 0, kind: 'blank', content: null, theme: DEFAULT_THEME, next: null, stage: {}, caption: null, label: '' };
let blocker = null;

const DEFAULT_SETTINGS = {
  port: 4517,
  remotePin: String(crypto.randomInt(1000, 9999)),
  uiLang: 'en',
  speechLang: 'ml', // 'ml' | 'en' | 'auto'
  asrModel: 'onnx-community/whisper-small',
  asrDevice: 'auto', // 'auto' | 'webgpu' | 'wasm'
  captions: 'off', // 'off' | 'original' | 'english'
  primaryBible: 'MAL1910',
  secondaryBible: 'KJV',
  showParallel: true,
  autoBeam: false,
  autoBeamThreshold: 0.95,
  paraphraseDetect: true,
  semanticDetect: false,
  songFollow: true,
  lexiconDetect: true,
  projectorDisplayId: null,
  stageDisplayId: null,
  churchName: 'Our Church',
  logoText: '',
  logoImage: '',
  theme: DEFAULT_THEME,
  songTheme: null,
  anthropicKey: '',
  aiLanguage: 'en',
  linesPerSlide: 0,
  songFooter: true,
  ccliLicense: '',
};

function settings() {
  const s = { ...DEFAULT_SETTINGS, ...(store.get('settings', {}) || {}) };
  s.theme = { ...DEFAULT_THEME, ...(s.theme || {}) };
  return s;
}
function saveSettings(patch) {
  const cur = store.get('settings', {}) || {};
  if ('anthropicKey' in patch) {
    const k = patch.anthropicKey || '';
    patch = { ...patch, anthropicKey: k && safeStorage.isEncryptionAvailable() ? 'enc:' + safeStorage.encryptString(k).toString('base64') : k };
  }
  store.set('settings', { ...cur, ...patch });
  return publicSettings();
}
function apiKey() {
  const k = settings().anthropicKey || '';
  if (k.startsWith('enc:')) { try { return safeStorage.decryptString(Buffer.from(k.slice(4), 'base64')); } catch { return ''; } }
  return k;
}
function publicSettings() {
  const s = settings();
  return { ...s, anthropicKey: s.anthropicKey ? '••••••••' : '', hasAnthropicKey: !!s.anthropicKey };
}

// ---------------------------------------------------------------------------
// Congregation notes feed
// ---------------------------------------------------------------------------
function feed() {
  return store.get('feed', null) || newFeed();
}
function newFeed(title = '') {
  const s = settings();
  return { id: crypto.randomUUID(), church: s.churchName, title, date: new Date().toISOString(), items: [], outline: '', summary: '', language: s.aiLanguage };
}
function pushFeed(item) {
  const f = feed();
  const last = f.items[f.items.length - 1];
  if (last && last.key && last.key === item.key) return;
  f.items.push({ t: Date.now(), ...item });
  store.set('feed', f);
  server?.broadcastFeed(f);
  controlWin?.webContents.send('feed', f);
}

// ---------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------
function createControl() {
  controlWin = new BrowserWindow({
    width: 1480, height: 940, minWidth: 1100, minHeight: 700,
    title: 'Deepam Suite',
    backgroundColor: '#0f1218',
    icon: path.join(APP_ROOT, 'build', 'icon.png'),
    webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  controlWin.loadURL('app://deepam/src/renderer/control/index.html');
  controlWin.on('closed', () => { controlWin = null; app.quit(); });
  controlWin.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
}

function outputWindow(kind, displayId) {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  let d = displays.find((x) => String(x.id) === String(displayId));
  if (!d) d = displays.find((x) => x.id !== primary.id) || primary;
  const windowed = d.id === primary.id && displays.length === 1;
  const b = d.bounds;
  const win = new BrowserWindow({
    x: windowed ? b.x + 80 : b.x, y: windowed ? b.y + 80 : b.y,
    width: windowed ? 960 : b.width, height: windowed ? 540 : b.height,
    frame: windowed, fullscreen: !windowed, autoHideMenuBar: true, backgroundColor: '#000000',
    title: kind === 'stage' ? 'Deepam – Stage' : 'Deepam – Output',
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  if (!windowed) win.setAlwaysOnTop(true, 'screen-saver');
  win.setMenuBarVisibility(false);
  win.loadURL(`http://127.0.0.1:${server.port}/${kind === 'stage' ? 'stage' : 'output'}?local=1`);
  return win;
}

function openOutput(kind, displayId) {
  if (kind === 'stage') {
    stageWin?.destroy();
    stageWin = outputWindow('stage', displayId);
    stageWin.on('closed', () => { stageWin = null; notifyOutputs(); });
  } else {
    projectorWin?.destroy();
    projectorWin = outputWindow('main', displayId);
    projectorWin.on('closed', () => { projectorWin = null; notifyOutputs(); });
    if (!blocker) blocker = powerSaveBlocker.start('prevent-display-sleep');
  }
  notifyOutputs();
}
function closeOutput(kind) {
  if (kind === 'stage') stageWin?.destroy(); else projectorWin?.destroy();
  if (!projectorWin && blocker != null) { powerSaveBlocker.stop(blocker); blocker = null; }
}
function notifyOutputs() {
  controlWin?.webContents.send('outputs', { projector: !!projectorWin, stage: !!stageWin });
}

// ---------------------------------------------------------------------------
// App protocol: serves the app's own files with cross-origin isolation (needed for multithreaded WASM)
// ---------------------------------------------------------------------------
function registerAppProtocol() {
  const allowed = ['src', 'data', 'node_modules', 'build', 'models'].map((d) => path.join(APP_ROOT, d) + path.sep);
  protocol.handle('app', async (req) => {
    const u = new URL(req.url);
    const rel = decodeURIComponent(u.pathname);
    let file = path.normalize(path.join(APP_ROOT, rel));
    if (!allowed.some((a) => file.startsWith(a))) return new Response('Forbidden', { status: 403 });
        // Models: ones downloaded later (user data) win, then those built into the installer (resources/models).
    if (rel.startsWith('/models/')) {
      for (const base of [path.join(app.getPath('userData'), 'models'), path.join(process.resourcesPath, 'models')]) {
        const alt = path.normalize(path.join(base, rel.slice('/models/'.length)));
        if (alt.startsWith(base + path.sep) && fs.existsSync(alt)) { file = alt; break; }
      }
    }
    try {
      const res = await net.fetch(pathToFileURL(file).toString());
      const headers = new Headers(res.headers);
      headers.set('Cross-Origin-Opener-Policy', 'same-origin');
      headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
      headers.set('Cross-Origin-Resource-Policy', 'same-origin');
      if (file.endsWith('.mjs') || file.endsWith('.js')) headers.set('Content-Type', 'text/javascript; charset=utf-8');
      if (file.endsWith('.wasm')) headers.set('Content-Type', 'application/wasm');
      if (file.endsWith('.json')) headers.set('Content-Type', 'application/json; charset=utf-8');
      return new Response(res.body, { status: res.status, headers });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });
}

// ---------------------------------------------------------------------------
// IPC
// ---------------------------------------------------------------------------
function ipc() {
  const h = (name, fn) => ipcMain.handle(name, async (_e, ...args) => fn(...args));

  h('settings:get', () => publicSettings());
  h('settings:set', (patch) => {
    const out = saveSettings(patch);
    if (patch.theme) setLive({ ...liveState, theme: settings().theme });
    return out;
  });
  h('app:info', () => ({ version: app.getVersion(), platform: process.platform, arch: process.arch, userData: app.getPath('userData'), urls: server.urls(), clients: server.counts() }));
  h('app:openExternal', (url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });
  h('app:openDataFolder', () => shell.openPath(app.getPath('userData')));

  h('displays:list', () => screen.getAllDisplays().map((d, i) => ({ id: d.id, label: d.label || `Display ${i + 1}`, primary: d.id === screen.getPrimaryDisplay().id, size: `${d.size.width}×${d.size.height}` })));
  h('output:open', (kind, displayId) => openOutput(kind, displayId));
  h('output:close', (kind) => closeOutput(kind));
  h('output:status', () => ({ projector: !!projectorWin, stage: !!stageWin }));

  h('live:set', (state) => { setLive(state); return liveState.seq; });

  // Songs
  h('songs:list', () => store.get('songs', []));
  h('songs:save', (song) => {
    const songs = store.get('songs', []);
    const s = newSong({ ...song, created: song.created });
    const i = songs.findIndex((x) => x.id === s.id);
    if (i >= 0) songs[i] = s; else songs.push(s);
    store.set('songs', songs);
    return s;
  });
  h('songs:delete', (ids) => { const set = new Set([].concat(ids)); store.set('songs', store.get('songs', []).filter((s) => !set.has(s.id))); return true; });
  h('songs:import', async () => {
    const r = await dialog.showOpenDialog(controlWin, { title: 'Import songs', properties: ['openFile', 'multiSelections'], filters: IMPORT_FILTERS });
    if (r.canceled) return { added: 0, warnings: [] };
    return importPaths(r.filePaths);
  });
  h('songs:importPaths', (paths) => importPaths(paths));
  h('songs:export', async () => {
    const r = await dialog.showSaveDialog(controlWin, { title: 'Export song library', defaultPath: 'deepam-songs.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled) return false;
    fs.writeFileSync(r.filePath, JSON.stringify({ app: 'Deepam Suite', exported: new Date().toISOString(), songs: store.get('songs', []) }, null, 1));
    return r.filePath;
  });

  // Presentations (Slides) and service plans
  for (const coll of ['presentations', 'services']) {
    h(`${coll}:list`, () => store.get(coll, []));
    h(`${coll}:save`, (doc) => {
      const list = store.get(coll, []);
      doc.updated = Date.now();
      const i = list.findIndex((x) => x.id === doc.id);
      if (i >= 0) list[i] = doc; else list.push(doc);
      store.set(coll, list);
      return doc;
    });
    h(`${coll}:delete`, (id) => { store.set(coll, store.get(coll, []).filter((x) => x.id !== id)); return true; });
  }

  // Media
  h('media:add', async (kind = 'image') => {
    const r = await dialog.showOpenDialog(controlWin, { title: 'Add media', properties: ['openFile', 'multiSelections'], filters: [{ name: kind === 'video' ? 'Videos' : 'Images & videos', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'mp4', 'webm', 'mov'] }] });
    if (r.canceled) return [];
    const dir = mediaDir();
    return r.filePaths.map((f) => {
      const name = `${Date.now().toString(36)}-${path.basename(f).replace(/[^\w.\-]+/g, '_')}`;
      fs.copyFileSync(f, path.join(dir, name));
      return name;
    });
  });
  h('media:list', () => fs.readdirSync(mediaDir()).filter((f) => !f.startsWith('.')));
  h('media:delete', (name) => { const f = path.join(mediaDir(), path.basename(name)); if (fs.existsSync(f)) fs.unlinkSync(f); return true; });

  // Congregation notes feed
  h('feed:get', () => feed());
  h('feed:push', (item) => pushFeed(item));
  h('feed:update', (patch) => { const f = { ...feed(), ...patch }; store.set('feed', f); server.broadcastFeed(f); return f; });
  h('feed:new', (title) => {
    const old = feed();
    if (old.items.length || old.summary) { const arch = store.get('sessions', []); arch.unshift(old); store.set('sessions', arch.slice(0, 200)); }
    const f = newFeed(title); store.set('feed', f); server.broadcastFeed(f); return f;
  });
  h('sessions:list', () => store.get('sessions', []));

  // Transcript archive (per service)
  h('transcript:save', (feedId, text) => { const t = store.get('transcripts', {}); t[feedId] = text; store.set('transcripts', t); return true; });
  h('transcript:get', (feedId) => (store.get('transcripts', {})[feedId] || ''));

  // AI (optional)
  h('ai:slides', (o) => aiSlides({ apiKey: apiKey(), ...o }));
  h('ai:notes', (o) => aiSermonNotes({ apiKey: apiKey(), ...o }));
  h('ai:translate', (o) => aiTranslateLines({ apiKey: apiKey(), ...o }));

  // Backup / restore of everything
  h('backup:export', async () => {
    const r = await dialog.showSaveDialog(controlWin, { title: 'Back up Deepam library', defaultPath: `deepam-backup-${new Date().toISOString().slice(0, 10)}.json`, filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled) return false;
    const s = { ...settings() }; delete s.anthropicKey;
    fs.writeFileSync(r.filePath, JSON.stringify({ app: 'Deepam Suite', version: app.getVersion(), exported: new Date().toISOString(), settings: s, songs: store.get('songs', []), presentations: store.get('presentations', []), services: store.get('services', []), sessions: store.get('sessions', []) }));
    return r.filePath;
  });
  h('backup:import', async () => {
    const r = await dialog.showOpenDialog(controlWin, { title: 'Restore backup', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled) return false;
    const d = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
    if (d.app !== 'Deepam Suite') throw new Error('Not a Deepam Suite backup file');
    for (const k of ['songs', 'presentations', 'services', 'sessions']) if (Array.isArray(d[k])) store.set(k, d[k]);
    if (d.settings) saveSettings(Object.fromEntries(Object.entries(d.settings).filter(([k]) => k !== 'anthropicKey')));
    return true;
  });
}

async function importPaths(paths) {
  const songs = store.get('songs', []);
  const existing = new Set(songs.map((s) => `${s.title.toLowerCase()}|${(s.sections[0]?.lines[0] || '').toLowerCase()}`));
  let added = 0, skipped = 0;
  const warnings = [];
  for (const p of paths) {
    const r = await importFile(p);
    warnings.push(...r.warnings);
    for (const s of r.songs) {
      const key = `${s.title.toLowerCase()}|${(s.sections[0]?.lines[0] || '').toLowerCase()}`;
      if (existing.has(key)) { skipped++; continue; }
      existing.add(key);
      songs.push(s);
      added++;
    }
  }
  store.set('songs', songs);
  return { added, skipped, warnings };
}

function mediaDir() {
  const d = path.join(app.getPath('userData'), 'media');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function setLive(state) {
  liveState = { ...liveState, ...state, seq: liveState.seq + 1 };
  server.broadcastState(liveState);
  server.sendRemoteExtra({ type: 'remote-info', info: state.remoteInfo || liveState.remoteInfo || null });
  // feed for the congregation app
  const c = liveState.content;
  if (state.feedItem) pushFeed(state.feedItem);
  else if (c && state.kind === 'scripture') pushFeed({ kind: 'scripture', key: `s:${c.ref}`, ref: c.ref, refAlt: c.refAlt || '', verses: c.verses, parallel: c.parallel || null });
  else if (c && state.kind === 'lexicon') pushFeed({ kind: 'lexicon', key: `l:${c.id}`, id: c.id, lemma: c.l, translit: c.t, def: c.d });
}

function buildMenu() {
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' },
    { role: 'help', submenu: [{ label: 'Open data folder', click: () => shell.openPath(app.getPath('userData')) }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.on('second-instance', () => { if (controlWin) { if (controlWin.isMinimized()) controlWin.restore(); controlWin.focus(); } });
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { store?.flush(); server?.stop(); });

app.whenReady().then(async () => {
  store = new Store(path.join(app.getPath('userData'), 'library'));
  if (!store.get('settings', null)) store.set('settings', { remotePin: DEFAULT_SETTINGS.remotePin });
  if (!store.get('songs', null)) {
    try { store.set('songs', JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'data', 'songs', 'starter.json'), 'utf8')).map((s) => newSong(s))); } catch { store.set('songs', []); }
  }
  liveState.theme = settings().theme;

  registerAppProtocol();
  // Microphone for live listening; nothing else is granted.
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => {
    const origin = details.requestingUrl || wc.getURL();
    cb(origin.startsWith('app://deepam') && (permission === 'media' || permission === 'clipboard-sanitized-write' || permission === 'fullscreen'));
  });
  session.defaultSession.setPermissionCheckHandler((wc, permission, origin) => origin.startsWith('app://deepam') && (permission === 'media' || permission === 'clipboard-sanitized-write'));
  if (isMac) { try { await systemPreferences.askForMediaAccess('microphone'); } catch { /* ignore */ } }

  server = new LiveServer({
    appRoot: APP_ROOT,
    mediaDir: mediaDir(),
    getState: () => liveState,
    getFeed: () => feed(),
    getSettings: () => settings(),
    onRemote: (cmd) => controlWin?.webContents.send('remote', cmd),
  });
  const port = settings().port;
  try { await server.start(port); } catch { await server.start(0); } // port busy -> pick a free one

  ipc();
  buildMenu();
  createControl();
  screen.on('display-added', () => controlWin?.webContents.send('displays-changed'));
  screen.on('display-removed', () => controlWin?.webContents.send('displays-changed'));
  setInterval(() => controlWin?.webContents.send('clients', server.counts()), 5000);
});
