import { app, BrowserWindow, ipcMain, protocol, net, screen, dialog, session, shell, safeStorage, systemPreferences, Menu, powerSaveBlocker } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Store } from './store.js';
import QRCode from 'qrcode';
import { LiveServer } from './server.js';
import { importFile, IMPORT_FILTERS, listSongFiles, isVerseViewFile } from './importers/index.js';
import { findVerseViewDbs, deepFindVerseView } from './importers/verseview.js';
import { searchOnline, fetchOnline } from './online.js';
import { searchHymns, hymnSong, hymnCount, identifyHymns } from './hymns.js';
import { formatLyrics } from '../shared/lyricsformat.js';
import { openBrowser } from './websearch.js';
import { listBibles, importBibleFile, readBible, deleteBibleFile } from './bibles.js';
import { SYNC_COLLECTIONS, SYNC_FILE, mergeSync, readSyncFile, syncFileText, writeSyncFile } from './sync.js';
import { cloudTranscribe, CLOUD_DEFAULTS, SPEECH_PROVIDERS } from './cloudasr.js';
import { LiveBeamClient } from './livebeam-client.js';
import { liveModelRoots, modelGroups, findLiveModelRoot, ensureLiveModels } from './live-models.js';
import { aiSlides, aiSermonNotes, aiTranslateLines, aiTest, listModels, AI_PROVIDERS, detectProvider, aiCleanLyrics } from './ai.js';
import { newSong, songImportKey } from '../shared/songs.js';
import { fixLegacySong, hasLegacyTamilSong } from '../shared/legacy-tamil.js';
import { addUsage, usageReport, usageCsv } from '../shared/tools.js';
import { DEFAULT_THEME, fullTheme, cleanTransition } from '../shared/render.js';
import { releaseHighlights } from '../shared/changelog.js';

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
let updateAbort = null;
let liveEngine = null, liveStarting = false;
// The installer file on the public downloads release that matches this computer.
function updateAssetName() {
  if (process.platform === 'win32') return 'Deepam-Suite-Windows.exe';
  if (process.platform === 'darwin') return process.arch === 'arm64' ? 'Deepam-Suite-Mac-Apple-Silicon.dmg' : 'Deepam-Suite-Mac-Intel.dmg';
  return null; // Linux and others: fall back to the website
}

const DEFAULT_SETTINGS = {
  port: 4517,
  remotePin: String(crypto.randomInt(1000, 9999)),
  uiLang: 'en',
  speechLang: 'ml', // 'ml' | 'en' | 'auto'
  asrModel: 'onnx-community/whisper-small',
  asrDevice: 'auto', // 'auto' | 'webgpu' | 'wasm'
  asrEngine: 'auto', // 'auto' (cloud when a speech key is available, else built-in) | 'local' (built-in, offline) | 'cloud' (OpenAI-compatible API, e.g. Groq)
  asrLocal: 'live', // 'live' (Live Beam AI streaming, CPU) | 'whisper' (older built-in Whisper model)
  liveDenoise: 'auto', // 'auto' (denoise only when hum is heard) | 'off' | 'on' (always)
  cloudAsrUrl: CLOUD_DEFAULTS.url,
  cloudAsrModel: CLOUD_DEFAULTS.model,
  cloudAsrKey: '',
  captions: 'off', // 'off' | 'original' | 'english' | 'malayalam'
  primaryBible: 'MAL1910',
  secondaryBible: 'KJV',
  showParallel: true,
  autoBeam: false,
  autoBeamThreshold: 0.95,
  paraphraseDetect: true,
  semanticDetect: false,
  songFollow: true,
  lexiconDetect: true,
  transition: { type: 'fade', ms: 400 },
  projectorDisplayId: null,
  stageDisplayId: null,
  churchName: 'Our Church',
  logoText: '',
  logoImage: '',
  theme: DEFAULT_THEME,
  songTheme: null, // a separate look for songs (null = the main look)
  scriptureTheme: null, // a separate look for Bible passages
  ui: {}, // the operator's own window appearance (accent, glass, scale, layout)
  updateCheck: true, // look once a day for a newer version on the download page
  lastSeenVersion: '', // for "What's new" after an update
  windowBounds: null, // where the main window was last time
  anthropicKey: '', // older versions kept the Claude key here; still used
  aiProvider: '', // see AI_PROVIDERS in ai.js; '' = guess from the key
  aiKey: '',
  aiModel: '', // '' = a good default for the service
  aiBaseUrl: '', // only for Ollama / other servers, or to override the address
  aiLanguage: 'en',
  linesPerSlide: 0,
  songFooter: true,
  ccliLicense: '',
  simpleMode: false, // big Previous / Next buttons and fewer controls
  minTextOn: false, // never shrink slide text below minTextSize
  minTextSize: 60, // smallest slide text in px on a 1920-wide screen
  syncEnabled: false, // sync songs and plans with another computer through a shared folder
  syncFolder: '',
};

function settings() {
  const s = { ...DEFAULT_SETTINGS, ...(store.get('settings', {}) || {}) };
  s.theme = fullTheme(s.theme || {});
  s.transition = cleanTransition(s.transition);
  return s;
}
function saveSettings(patch) {
  const cur = store.get('settings', {}) || {};
  for (const name of SECRET_KEYS) {
    if (!(name in patch)) continue;
    const k = patch[name] || '';
    patch = { ...patch, [name]: k && safeStorage.isEncryptionAvailable() ? 'enc:' + safeStorage.encryptString(k).toString('base64') : k };
  }
  if ('transition' in patch) patch = { ...patch, transition: cleanTransition({ ...(settings().transition || {}), ...(patch.transition || {}) }) };
  store.set('settings', { ...cur, ...patch });
  return publicSettings();
}
const SECRET_KEYS = ['anthropicKey', 'cloudAsrKey', 'aiKey'];

// ---------------------------------------------------------------------------
// Sync songs and plans with another computer through a shared folder.
// Both sides are merged: the newest edit wins, and a delete is kept.
// ---------------------------------------------------------------------------
let syncTimer = null, syncWatch = null, syncDirty = true, syncSeen = null;
let syncStatus = { ok: null, at: null, folder: '' };

function syncLocalData() {
  return { songs: store.get('songs', []), presentations: store.get('presentations', []), services: store.get('services', []), verseSets: store.get('verseSets', []), deleted: store.get('deleted', {}) || {} };
}
function syncNotify(channel, payload) { if (controlWin && !controlWin.isDestroyed()) controlWin.webContents.send(channel, payload); }
function syncNow(force = false) {
  const s = settings();
  const base = { enabled: !!s.syncEnabled, folder: s.syncFolder || '' };
  if (!s.syncEnabled || !s.syncFolder) {
    syncStatus = { ...base, ok: null, at: null };
    syncNotify('sync-status', syncStatus);
    return syncStatus;
  }
  const folder = s.syncFolder;
  const file = path.join(folder, SYNC_FILE);
  let sig = null;
  try { const st = fs.statSync(file); sig = `${st.mtimeMs}:${st.size}`; } catch { /* not there yet */ }
  // nothing changed here or in the shared folder since the last sync
  if (!force && !syncDirty && syncStatus.ok && syncStatus.folder === folder && sig && sig === syncSeen) return { ...syncStatus, ...base };
  try {
    fs.mkdirSync(folder, { recursive: true });
    const remote = readSyncFile(file) || {};
    const local = syncLocalData();
    const merged = mergeSync(local, remote);
    let changed = false;
    if (syncFileText(local) !== syncFileText(merged)) {
      for (const coll of SYNC_COLLECTIONS) store.set(coll, merged[coll]);
      store.set('deleted', merged.deleted || {});
      store.flush();
      changed = true;
    }
    const written = writeSyncFile(file, merged);
    syncDirty = false;
    try { const st = fs.statSync(file); syncSeen = `${st.mtimeMs}:${st.size}`; } catch { syncSeen = null; }
    syncStatus = { ...base, ok: true, at: new Date().toISOString(), changed, written, counts: { songs: merged.songs.length, presentations: merged.presentations.length, services: merged.services.length, verseSets: (merged.verseSets || []).length } };
    if (changed) syncNotify('sync-changed', { counts: syncStatus.counts });
  } catch (e) {
    syncStatus = { ...base, ok: false, at: new Date().toISOString(), error: String(e?.message || e) };
    syncDirty = true;
  }
  syncNotify('sync-status', syncStatus);
  return syncStatus;
}
/** After a change here: merge with the shared folder in a moment. */
function queueSync() {
  syncDirty = true;
  const s = settings();
  if (!s.syncEnabled || !s.syncFolder) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncNow(false), 1200);
}
function stopSyncWatch() { clearTimeout(syncTimer); syncTimer = null; try { syncWatch?.close(); } catch { /* ignore */ } syncWatch = null; }
function startSyncWatch() {
  stopSyncWatch();
  const s = settings();
  syncDirty = true; syncSeen = null;
  if (!s.syncEnabled || !s.syncFolder) return;
  syncNow(true);
  try {
    syncWatch = fs.watch(s.syncFolder, (_ev, name) => {
      if (name && name !== SYNC_FILE) return;
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => syncNow(false), 1000);
    });
    syncWatch.on('error', () => { try { syncWatch?.close(); } catch { /* ignore */ } syncWatch = null; });
  } catch { syncWatch = null; } // network folders may not allow watching: the 15-second check still works
}
/** Remember that an item was deleted, so the other computer deletes it too (a delete beats an older edit). */
function markDeleted(coll, ids) {
  if (!SYNC_COLLECTIONS.includes(coll)) return;
  const all = { ...(store.get('deleted', {}) || {}) };
  const m = { ...(all[coll] || {}) };
  const now = Date.now();
  for (const id of [].concat(ids)) if (id) m[id] = now;
  all[coll] = m;
  store.set('deleted', all);
}

/** The AI service the church set up: any provider's key works (see ai.js). */
function aiCfg() {
  const s = settings();
  const key = apiKey('aiKey');
  const legacy = apiKey('anthropicKey');
  const provider = s.aiProvider || detectProvider(key) || (legacy ? 'anthropic' : '');
  return { provider, key: key || (provider === 'anthropic' ? legacy : ''), model: s.aiModel, baseUrl: s.aiBaseUrl };
}
function apiKey(name = 'anthropicKey') {
  const k = settings()[name] || '';
  if (k.startsWith('enc:')) { try { return safeStorage.decryptString(Buffer.from(k.slice(4), 'base64')); } catch { return ''; } }
  return k;
}
/**
 * Speech service: the speech section's own key or server first; otherwise the AI key, when that
 * provider can turn audio into text (Groq, OpenAI, Mistral, Gemini, OpenRouter — see cloudasr.js).
 */
function speechCfg() {
  const s = settings();
  const own = apiKey('cloudAsrKey');
  const url = s.cloudAsrUrl || CLOUD_DEFAULTS.url;
  const groqUrl = /groq\.com/.test(url);
  if (own || !groqUrl) {
    const known = Object.values(SPEECH_PROVIDERS).find((p) => p.kind === 'openai' && url.startsWith(p.url));
    return { kind: 'openai', url, model: s.cloudAsrModel, translateModel: known?.translateModel, label: known?.label || 'your server', key: own, keyFrom: own ? 'speech' : '', selfHosted: !groqUrl };
  }
  const ai = aiCfg();
  const sp = ai.key && SPEECH_PROVIDERS[ai.provider];
  if (!sp) return { kind: 'openai', url, model: s.cloudAsrModel, label: 'Groq', key: '', keyFrom: '', aiProvider: ai.key ? ai.provider : '', selfHosted: false };
  return { ...sp, key: ai.key, keyFrom: 'ai', aiProvider: ai.provider, selfHosted: false };
}
function publicSettings() {
  const s = settings();
  const sp = speechCfg();
  let liveModelsReady = false;
  try {
    const roots = liveModelRoots({ userData: app.getPath('userData'), appRoot: APP_ROOT, resourcesPath: process.resourcesPath });
    liveModelsReady = !!findLiveModelRoot(roots, modelGroups({ lang: s.speechLang, captions: s.captions }));
  } catch { /* before the app is ready */ }
  return { ...s, anthropicKey: s.anthropicKey ? '••••••••' : '', hasAnthropicKey: !!s.anthropicKey, cloudAsrKey: s.cloudAsrKey ? '••••••••' : '', hasCloudAsrKey: !!s.cloudAsrKey, aiKey: s.aiKey ? '••••••••' : '', hasAiKey: !!(s.aiKey || s.anthropicKey), speechKeyFrom: sp.keyFrom, speechCloudReady: !!sp.key || sp.selfHosted, speechService: sp.label, speechAiProvider: sp.aiProvider || '', aiDetected: s.aiKey || s.anthropicKey ? aiCfg().provider : '', liveModelsReady };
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
  // reopen where it was last time, if that place is still on a connected screen
  const wb = settings().windowBounds;
  const onScreen = wb && screen.getAllDisplays().some((d) => { const a = d.workArea; return wb.x < a.x + a.width - 80 && wb.x + wb.width > a.x + 80 && wb.y >= a.y - 10 && wb.y < a.y + a.height - 80; });
  controlWin = new BrowserWindow({
    width: 1480, height: 940, minWidth: 1100, minHeight: 700,
    ...(onScreen ? { x: wb.x, y: wb.y, width: wb.width, height: wb.height } : {}),
    title: 'Deepam Suite',
    backgroundColor: '#0f1218',
    icon: path.join(APP_ROOT, 'build', 'icon.png'),
    webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, spellcheck: false, devTools: !app.isPackaged },
  });
  if (onScreen && wb.maximized) controlWin.maximize();
  let saveT;
  const keepBounds = () => { clearTimeout(saveT); saveT = setTimeout(() => { if (!controlWin || controlWin.isDestroyed() || controlWin.isMinimized() || controlWin.isFullScreen()) return; saveSettings({ windowBounds: { ...(controlWin.isMaximized() ? settings().windowBounds || controlWin.getNormalBounds() : controlWin.getBounds()), maximized: controlWin.isMaximized() } }); }, 600); };
  for (const ev of ['resize', 'move', 'maximize', 'unmaximize']) controlWin.on(ev, keepBounds);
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
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, devTools: !app.isPackaged },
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
  // only Deepam's own control window may use these (never a web page)
  const own = (e) => (e.senderFrame?.url || '').startsWith('app://deepam/');
  const h = (name, fn) => ipcMain.handle(name, async (e, ...args) => { if (!own(e)) throw new Error('Not allowed'); return fn(...args); });

  h('settings:get', () => publicSettings());
  h('settings:set', (patch) => {
    const out = saveSettings(patch);
    if (patch.theme) setLive({ ...liveState, theme: settings().theme });
    if ('syncEnabled' in patch || 'syncFolder' in patch) startSyncWatch();
    return out;
  });
  h('app:info', () => ({ version: app.getVersion(), platform: process.platform, arch: process.arch, translated: !!app.runningUnderARM64Translation, userData: app.getPath('userData'), urls: server.urls(), clients: server.counts() }));
  h('app:openExternal', (url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });
  // newest version on the public download page (GitHub releases of the downloads repo)
  h('app:latestVersion', async () => {
    try {
      const r = await net.fetch('https://api.github.com/repos/Sway707/deepam-suite-downloads/releases/latest', { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'DeepamSuite' } });
      if (!r.ok) return { error: `GitHub answered ${r.status}` };
      const j = await r.json();
      const m = String(j.tag_name || '').match(/(\d+\.\d+\.\d+)/);
      const version = m ? m[1] : '';
      // what the update brings: the headline and list of changes written on the release
      const { title, notes } = releaseHighlights(j.body);
      return { version, url: j.html_url, title, notes };
    } catch (e) { return { error: e.message }; }
  });
  h('app:openDataFolder', () => shell.openPath(app.getPath('userData')));

  // ---- Bible versions: import any Bible file and use it as the main or second Bible ----
  const bibleDir = () => path.join(app.getPath('userData'), 'bibles');
  h('bibles:list', () => listBibles(bibleDir()));
  h('bibles:load', (id) => readBible(bibleDir(), id));
  h('bibles:import', async () => {
    const r = await dialog.showOpenDialog(controlWin, {
      title: 'Import a Bible version',
      properties: ['openFile'],
      filters: [{ name: 'Bible files (JSON, XML, text, CSV)', extensions: ['json', 'xml', 'txt', 'tsv', 'csv'] }, { name: 'All files', extensions: ['*'] }],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    return importBibleFile(bibleDir(), r.filePaths[0]);
  });
  h('bibles:delete', (id) => {
    deleteBibleFile(bibleDir(), id);
    const s = store.get('settings', {}) || {};
    const patch = {};
    if (s.primaryBible === id) patch.primaryBible = 'MAL1910';
    if (s.secondaryBible === id) patch.secondaryBible = '';
    if (Object.keys(patch).length) saveSettings(patch);
    return true;
  });

  // ---- In-app update: download the matching installer and launch it (no website trip) ----
  h('app:downloadUpdate', async () => {
    const name = updateAssetName();
    if (!name) throw new Error('This system has no in-app installer; use the website.');
    const r = await net.fetch('https://api.github.com/repos/Sway707/deepam-suite-downloads/releases/latest', { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'DeepamSuite' } });
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
    const j = await r.json();
    const asset = (j.assets || []).find((a) => a.name === name);
    const url = asset?.browser_download_url;
    if (!url) throw new Error('The installer was not found in the latest release.');
    if (!/^https:\/\/([a-z0-9-]+\.)*github(usercontent)?\.com\//i.test(url)) throw new Error('Unexpected download location.');
    const dir = path.join(app.getPath('userData'), 'updates');
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) { try { fs.rmSync(path.join(dir, f), { force: true }); } catch { /* ignore */ } }
    const file = path.join(dir, name);
    const res = await net.fetch(url);
    if (!res.ok || !res.body) throw new Error(`Download failed (${res.status}).`);
    const total = asset.size || Number(res.headers.get('content-length')) || 0;
    const reader = res.body.getReader();
    const out = fs.createWriteStream(file);
    updateAbort = { canceled: false };
    let got = 0, lastPct = -1;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (updateAbort.canceled) throw new Error('Canceled');
        await new Promise((rz, rj) => out.write(Buffer.from(value), (e) => (e ? rj(e) : rz())));
        got += value.length;
        const pct = total ? Math.round((got / total) * 100) : 0;
        if (pct !== lastPct) { lastPct = pct; controlWin?.webContents.send('update-progress', { pct, got, total }); }
      }
      await new Promise((rz, rj) => out.end((e) => (e ? rj(e) : rz())));
    } catch (e) {
      out.destroy(); try { await reader.cancel(); } catch { /* ignore */ }
      try { fs.rmSync(file, { force: true }); } catch { /* ignore */ }
      throw e;
    } finally { updateAbort = null; }
    if (total && got !== total) { try { fs.rmSync(file, { force: true }); } catch { /* ignore */ } throw new Error('The download was incomplete; please try again.'); }
    return { file, name, version: (String(j.tag_name).match(/(\d+\.\d+\.\d+)/) || [])[1] || '' };
  });
  h('app:cancelUpdate', () => { if (updateAbort) updateAbort.canceled = true; return true; });
  h('app:installUpdate', async (file) => {
    const dir = path.join(app.getPath('userData'), 'updates') + path.sep;
    const f = path.normalize(String(file || ''));
    if (!f.startsWith(dir) || !fs.existsSync(f)) throw new Error('Installer not found.');
    const err = await shell.openPath(f);
    if (err) throw new Error(err);
    // On Windows the running app must close so the installer can replace its files.
    if (process.platform === 'win32') setTimeout(() => app.quit(), 1500);
    return true;
  });

  h('displays:list', () => screen.getAllDisplays().map((d, i) => ({ id: d.id, label: d.label || `Display ${i + 1}`, primary: d.id === screen.getPrimaryDisplay().id, size: `${d.size.width}×${d.size.height}` })));
  h('output:open', (kind, displayId) => openOutput(kind, displayId));
  h('output:close', (kind) => closeOutput(kind));
  h('output:status', () => ({ projector: !!projectorWin, stage: !!stageWin }));

  h('live:set', (state) => { setLive(state); return liveState.seq; });

  // Live Beam AI: local streaming speech recognition and translation (speech worker process, CPU)
  const sendLive = (ev) => { if (controlWin && !controlWin.isDestroyed()) controlWin.webContents.send('live:event', ev); };
  const liveWorkerPath = () => path.join(here, 'live-worker.js');
  const stopLiveEngine = async () => { const e = liveEngine; liveEngine = null; if (e) { try { await e.stop(); } catch { /* ignore */ } } };
  const liveDownloadRoot = () => process.env.DEEPAM_LIVE_MODELS || path.join(app.getPath('userData'), 'live-models');
  let liveStartId = 0; // bumped by live:stop so a start that is still downloading or loading gives up
  h('live:start', async (o = {}) => {
    if (liveStarting) throw new Error('Live Beam AI is still starting — wait a moment.');
    liveStarting = true;
    const id = ++liveStartId;
    try {
      await stopLiveEngine();
      const s = settings();
      const lang = ['ml', 'en', 'auto'].includes(o.lang) ? o.lang : s.speechLang;
      const captions = ['off', 'original', 'english', 'malayalam'].includes(o.captions) ? o.captions : s.captions;
      const denoise = ['auto', 'off', 'on'].includes(o.denoise) ? o.denoise : s.liveDenoise;
      const groups = modelGroups({ lang, captions });
      const roots = liveModelRoots({ userData: app.getPath('userData'), appRoot: APP_ROOT, resourcesPath: process.resourcesPath });
      let root = findLiveModelRoot(roots, groups);
      if (!root) {
        const dest = liveDownloadRoot();
        sendLive({ type: 'status', status: 'downloading', message: 'Downloading Live Beam AI models (first time only)…' });
        await ensureLiveModels(dest, groups, { onProgress: (p) => sendLive({ type: 'download', loaded: p.overall, total: p.overallTotal, file: p.file }) });
        if (id !== liveStartId) return { ok: false, cancelled: true }; // stop was pressed while downloading
        root = dest;
      }
      const eng = new LiveBeamClient({ workerPath: liveWorkerPath(), onEvent: sendLive });
      liveEngine = eng;
      try { await eng.start({ root, lang, captions, denoise }); }
      catch (e) {
        if (liveEngine === eng) liveEngine = null;
        if (e?.cancelled) return { ok: false, cancelled: true }; // stop was pressed while the models loaded
        sendLive({ type: 'error', message: `Live Beam AI: ${e.message}` });
        throw e;
      }
      // stop was pressed while the engine was loading: do not leave it running with no owner
      if (id !== liveStartId) { await stopLiveEngine(); return { ok: false, cancelled: true }; }
      return { ok: true, root, groups };
    } finally { liveStarting = false; }
  });
  h('live:stop', async () => { liveStartId++; await stopLiveEngine(); return true; });
  // audio blocks arrive by fire-and-forget send (no round trip per 256 ms block)
  ipcMain.on('live:audio', (e, chunk) => {
    if (!own(e) || !liveEngine || !chunk) return;
    try { liveEngine.pushChunk(chunk instanceof Float32Array ? chunk : new Float32Array(chunk)); } catch { /* never break the channel */ }
  });

  // Songs
  h('songs:list', () => store.get('songs', []));
  h('songs:save', (song) => {
    const songs = store.get('songs', []);
    const s = newSong({ ...fixLegacySong(song), created: song.created });
    const i = songs.findIndex((x) => x.id === s.id);
    if (i >= 0) songs[i] = s; else songs.push(s);
    store.set('songs', songs);
    queueSync();
    return s;
  });
  h('songs:delete', (ids) => {
    const set = new Set([].concat(ids));
    store.set('songs', store.get('songs', []).filter((s) => !set.has(s.id)));
    markDeleted('songs', [...set]);
    queueSync();
    return true;
  });
  // Remove all songs that came from one import (VerseVIEW, another song program, an online search…).
  h('songs:removeBySource', (keys) => {
    const want = new Set([].concat(keys || []).map(songImportKey));
    const keep = [], gone = [];
    for (const s of store.get('songs', [])) (s.source && want.has(songImportKey(s.source)) ? gone : keep).push(s);
    if (!gone.length) return { removed: 0 };
    store.set('songs', keep);
    markDeleted('songs', gone.map((s) => s.id));
    store.flush();
    queueSync();
    return { removed: gone.length };
  });
  h('songs:import', async () => {
    const r = await dialog.showOpenDialog(controlWin, { title: 'Import songs', properties: ['openFile', 'multiSelections'], filters: IMPORT_FILTERS });
    if (r.canceled) return { added: 0, warnings: [] };
    return importPaths(r.filePaths);
  });
  h('songs:importPaths', (paths) => importPaths(paths));
  // VerseVIEW: find its song database on this computer and bring in every song; ask only if it isn't found
  // VerseVIEW: look where it keeps its songs, and if they are not there search the whole computer
  let vvSearch = null;
  h('songs:importVerseViewCancel', () => { if (vvSearch) vvSearch.aborted = true; return true; });
  h('songs:importVerseView', async (ask) => {
    let found = [];
    if (ask) {
      const r = await dialog.showOpenDialog(controlWin, {
        title: 'Choose VerseVIEW’s song database (song › songs.db or default.db) or an exported songs .xml',
        message: 'VerseVIEW’s songs are in a folder called “song”, inside VerseVIEW’s folder (Application Support on a Mac, AppData on Windows).',
        defaultPath: process.platform === 'darwin' ? path.join(app.getPath('home'), 'Library', 'Application Support') : process.platform === 'win32' ? app.getPath('appData') : undefined,
        properties: ['openFile', 'multiSelections', 'showHiddenFiles'],
        filters: [{ name: 'VerseVIEW songs', extensions: ['db', 'xml'] }, { name: 'All files', extensions: ['*'] }],
      });
      if (r.canceled) return { added: 0, skipped: 0, warnings: [], canceled: true };
      found = r.filePaths;
    } else {
      const send = (p) => controlWin?.webContents.send('vv-search', p);
      // 1. where VerseVIEW normally keeps them
      for (const f of findVerseViewDbs()) if (await isVerseViewFile(f.path)) found.push(f.path);
      // 2. anywhere in the user's files
      if (!found.length) {
        vvSearch = { aborted: false };
        send({ dirs: 0, searching: true });
        try {
          const r = await deepFindVerseView({ signal: vvSearch, onProgress: (p) => send({ ...p, searching: !p.done }) });
          for (const f of r.dbs) if (await isVerseViewFile(f)) found.push(f);
          found.push(...r.xmls);
          if (!found.length) return { added: 0, skipped: 0, warnings: [], notFound: true, dirs: r.dirs, canceled: r.canceled };
        } finally { vvSearch = null; send({ done: true }); }
      }
    }
    const res = await importPaths(found);
    return { ...res, sources: found };
  });
  h('songs:importFolder', async () => {
    const r = await dialog.showOpenDialog(controlWin, { title: 'Import every song in a folder (and its subfolders)', properties: ['openDirectory'] });
    if (r.canceled) return { added: 0, warnings: [] };
    return importPaths(r.filePaths);
  });
  // Built-in hymn library
  h('hymns:count', () => hymnCount(HYMNS_FILE()));
  h('hymns:search', (q, limit) => searchHymns(HYMNS_FILE(), q, limit));
  h('hymns:identify', (text, limit) => identifyHymns(HYMNS_FILE(), text, limit));
  h('hymns:get', (i) => hymnSong(HYMNS_FILE(), i));
  h('hymns:add', (list) => addSongs([].concat(list).map((i) => hymnSong(HYMNS_FILE(), i)).filter(Boolean).map((s) => ({ ...s, id: undefined }))));
  // "Add many songs at once": a list of titles → the hymn library first, then the internet
  h('songs:addMany', (titles, opts) => addManySongs(titles, opts || {}));
  h('songs:addManyCancel', () => { addManyCancel = true; return true; });
  h('online:search', (q, providers) => searchOnline(q, providers));
  h('online:fetch', (r) => fetchOnline(r));
  h('web:open', (target) => openBrowser(String(target || ''), (page) => { controlWin?.webContents.send('web:lyrics', page); controlWin?.show(); }));
  h('songs:export', async () => {
    const r = await dialog.showSaveDialog(controlWin, { title: 'Export song library', defaultPath: 'deepam-songs.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled) return false;
    fs.writeFileSync(r.filePath, JSON.stringify({ app: 'Deepam Suite', exported: new Date().toISOString(), songs: store.get('songs', []) }, null, 1));
    return r.filePath;
  });

  // Song usage, for CCLI copy reports: which songs were shown on which days
  h('usage:log', (song) => { const d = new Date(); const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; store.set('songUsage', addUsage(store.get('songUsage', []), song, date)); return true; });
  h('usage:report', ({ from, to } = {}) => usageReport(store.get('songUsage', []), from, to));
  h('usage:export', async ({ from, to } = {}) => {
    const r = await dialog.showSaveDialog(controlWin, { title: 'Save song usage report', defaultPath: `song-usage-${from || 'all'}-to-${to || 'today'}.csv`, filters: [{ name: 'CSV (Excel)', extensions: ['csv'] }] });
    if (r.canceled) return false;
    fs.writeFileSync(r.filePath, '\ufeff' + usageCsv(usageReport(store.get('songUsage', []), from, to)));
    return r.filePath;
  });
  h('usage:clear', () => { store.set('songUsage', []); return true; });

  // Presentations (Slides) and service plans
  for (const coll of ['presentations', 'services', 'overlays', 'timers', 'looks', 'verseSets']) {
    h(`${coll}:list`, () => store.get(coll, []));
    h(`${coll}:save`, (doc) => {
      const list = store.get(coll, []);
      doc.updated = Date.now();
      const i = list.findIndex((x) => x.id === doc.id);
      if (i >= 0) list[i] = doc; else list.push(doc);
      store.set(coll, list);
      if (SYNC_COLLECTIONS.includes(coll)) queueSync();
      return doc;
    });
    h(`${coll}:delete`, (id) => {
      store.set(coll, store.get(coll, []).filter((x) => x.id !== id));
      if (SYNC_COLLECTIONS.includes(coll)) { markDeleted(coll, id); queueSync(); }
      return true;
    });
  }

  // Media
  const MEDIA_EXT = { image: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'], video: ['mp4', 'webm', 'mov', 'm4v', 'mkv'], audio: ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'oga', 'flac', 'opus'] };
  const copyIntoMedia = (files) => {
    const dir = mediaDir();
    const all = new Set(Object.values(MEDIA_EXT).flat());
    return files.filter((f) => all.has(path.extname(f).slice(1).toLowerCase()) && fs.statSync(f).isFile()).map((f) => {
      const name = `${Date.now().toString(36)}-${path.basename(f).replace(/[^\w.\-]+/g, '_')}`;
      fs.copyFileSync(f, path.join(dir, name));
      return name;
    });
  };
  h('media:add', async (kind = 'image') => {
    const exts = kind === 'any' ? Object.values(MEDIA_EXT).flat() : kind === 'image' ? [...MEDIA_EXT.image, ...MEDIA_EXT.video] : (MEDIA_EXT[kind] || MEDIA_EXT.image);
    const names = { image: 'Images & videos', video: 'Videos', audio: 'Audio', any: 'Media' };
    const r = await dialog.showOpenDialog(controlWin, { title: 'Add media', properties: ['openFile', 'multiSelections'], filters: [{ name: names[kind] || 'Media', extensions: exts }] });
    if (r.canceled) return [];
    return copyIntoMedia(r.filePaths);
  });
  h('media:addPaths', (paths) => copyIntoMedia([].concat(paths || []).filter((p) => typeof p === 'string' && fs.existsSync(p))));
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
  // errors are returned rather than thrown: IPC would drop the status and retry-after the pacing needs
  h('asr:cloud', async (o) => { const c = speechCfg(); try { return await cloudTranscribe({ ...c, ...o }); } catch (e) { return { error: { message: e.message, status: e.status || 0, retryAfter: e.retryAfter ?? null, unsupported: !!e.unsupported } }; } });
  h('ai:slides', (o) => aiSlides({ ...o, cfg: aiCfg() }));
  h('ai:notes', (o) => aiSermonNotes({ ...o, cfg: aiCfg() }));
  h('ai:translate', (o) => aiTranslateLines({ ...o, cfg: aiCfg() }));
  h('ai:cleanLyrics', (o) => aiCleanLyrics({ ...o, cfg: aiCfg() }));
  h('ai:providers', () => Object.fromEntries(Object.entries(AI_PROVIDERS).map(([k, v]) => [k, { label: v.label, keyUrl: v.keyUrl || '', keyHint: v.keyHint || '', base: v.base || '' }])));
  h('ai:test', () => aiTest(aiCfg()));
  h('ai:models', () => listModels(aiCfg()));

  // Backup / restore of everything
  h('backup:export', async () => {
    const r = await dialog.showSaveDialog(controlWin, { title: 'Back up Deepam library', defaultPath: `deepam-backup-${new Date().toISOString().slice(0, 10)}.json`, filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled) return false;
    const s = { ...settings() }; delete s.anthropicKey;
    fs.writeFileSync(r.filePath, JSON.stringify({ app: 'Deepam Suite', version: app.getVersion(), exported: new Date().toISOString(), settings: s, songs: store.get('songs', []), presentations: store.get('presentations', []), services: store.get('services', []), verseSets: store.get('verseSets', []), overlays: store.get('overlays', []), timers: store.get('timers', []), looks: store.get('looks', []), sessions: store.get('sessions', []), deleted: store.get('deleted', {}) }));
    return r.filePath;
  });
  h('backup:import', async () => {
    const r = await dialog.showOpenDialog(controlWin, { title: 'Restore backup', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled) return false;
    const d = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
    if (d.app !== 'Deepam Suite') throw new Error('Not a Deepam Suite backup file');
    for (const k of ['songs', 'presentations', 'services', 'verseSets', 'overlays', 'timers', 'looks', 'sessions']) if (Array.isArray(d[k])) store.set(k, d[k]);
    if (d.deleted && typeof d.deleted === 'object') store.set('deleted', d.deleted);
    if (d.settings) saveSettings(Object.fromEntries(Object.entries(d.settings).filter(([k]) => k !== 'anthropicKey')));
    queueSync();
    return true;
  });

  // Sync songs, presentations and service plans with another computer through a shared folder
  h('sync:status', () => ({ ...syncStatus, enabled: !!settings().syncEnabled, folder: settings().syncFolder || '' }));
  h('sync:now', () => syncNow(true));
  h('sync:chooseFolder', async () => {
    const r = await dialog.showOpenDialog(controlWin, { title: 'Choose a shared folder for syncing (OneDrive, Google Drive, Dropbox, network drive or USB)', properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths?.[0]) return null;
    saveSettings({ syncFolder: r.filePaths[0], syncEnabled: true });
    startSyncWatch();
    return { folder: r.filePaths[0], status: syncStatus };
  });
}

const songKey = (s) => `${s.title.trim().toLowerCase()}|${(s.sections[0]?.lines[0] || '').trim().toLowerCase()}`;

/** Save songs to the library, skipping ones already there. */
function addSongs(list) {
  const songs = store.get('songs', []);
  const existing = new Set(songs.map(songKey));
  const added = [];
  let skipped = 0;
  for (const raw of list) {
    const s = newSong(fixLegacySong(raw));
    if (existing.has(songKey(s))) { skipped++; continue; }
    existing.add(songKey(s));
    songs.push(s);
    added.push(s);
  }
  if (added.length) { store.set('songs', songs); queueSync(); }
  return { added: added.length, skipped, songs: added };
}

/** Old-font lyrics (Tamil songs saved in the Bamini font) that are already in the library become Unicode, and stray Tamil lines are removed from song translations. */
const LEGACY_FIX = 2; // bump when a new cleanup rule is added, so the library is checked once more
function fixOldFontSongs() {
  // Check the whole library once per rule set. New and imported songs are fixed when they are saved.
  if ((store.get('legacyFix', 0) || 0) >= LEGACY_FIX) return 0;
  const songs = store.get('songs', []);
  let fixed = 0;
  const now = Date.now();
  const out = songs.map((s) => {
    if (!hasLegacyTamilSong(s)) return s;
    fixed++;
    return { ...fixLegacySong(s), updated: now };
  });
  store.set('legacyFix', LEGACY_FIX);
  store.flush('legacyFix');
  if (fixed) {
    store.set('songs', out);
    store.flush('songs');
    queueSync();
  }
  return fixed;
}

let addManyCancel = false;
async function addManySongs(titles, { online = true } = {}) {
  const list = [...new Set(String(Array.isArray(titles) ? titles.join('\n') : titles || '').split(/\r?\n/)
    .map((x) => x.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim()).filter(Boolean))].slice(0, 2000);
  addManyCancel = false;
  const found = [], missing = [];
  let added = 0, skipped = 0;
  const send = (done, current) => controlWin?.webContents.send('addmany-progress', { done, total: list.length, current, added, skipped, missing: missing.length });
  for (let n = 0; n < list.length && !addManyCancel; n++) {
    const want = list[n];
    send(n, want);
    let song = null, from = '';
    // 1. the built-in hymn library: only a close match on the title or first line
    const k = (x) => x.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const close = (a, b) => k(a) === k(b) || (k(a).startsWith(k(b)) && k(b).length > 12);
    const hit = searchHymns(HYMNS_FILE(), want, 8).find((x) => close(x.title, want) || close(x.first, want));
    if (hit) { song = hymnSong(HYMNS_FILE(), hit.i); song.id = undefined; from = 'hymns'; }
    // 2. the internet: song lyric sites first (fast, words included), then a web search
    if (!song && online) {
      for (const providers of [['lrclib'], ['web']]) {
        try {
          const r = await searchOnline(want, providers);
          const pick = r.results.find((x) => x.text && x.text.length > 60) || r.results[0];
          if (!pick) continue;
          const page = await fetchOnline(pick);
          const f = formatLyrics(page.text || '');
          const words = f.sections.reduce((a, s) => a + s.lines.join(' ').split(/\s+/).length, 0);
          if (f.sections.length && words >= 20) {
            song = { title: want.replace(/\s+[-–—|]\s+.*$/, '') || page.title, author: page.author || pick.artist || '', sections: f.sections, order: f.order, source: `online:${page.source || pick.url || pick.provider}` };
            from = pick.provider;
            break;
          }
        } catch { /* try the next source */ }
      }
    }
    if (!song) { missing.push(want); continue; }
    const r = addSongs([song]);
    added += r.added; skipped += r.skipped;
    found.push({ want, title: song.title, from });
  }
  send(list.length, '');
  if (added > 500) store.flush('songs');
  return { total: list.length, added, skipped, found, missing, canceled: addManyCancel };
}
const HYMNS_FILE = () => path.join(APP_ROOT, 'data', 'songs', 'hymns-en.json.gz');

async function importPaths(paths) {
  // folders are searched for song files; everything else is imported as given
  const files = [];
  for (const p of paths) {
    try { if (fs.statSync(p).isDirectory()) files.push(...listSongFiles(p)); else files.push(p); } catch { /* gone */ }
  }
  const songs = store.get('songs', []);
  const keyOf = (s) => `${s.title.trim().toLowerCase()}|${(s.sections[0]?.lines[0] || '').trim().toLowerCase()}`;
  const existing = new Map(songs.map((s) => [keyOf(s), s]));
  let numbered = 0;
  let added = 0, skipped = 0, lastSent = 0;
  const warnings = [];
  const progress = (done, file) => {
    const now = Date.now();
    if (done < files.length && now - lastSent < 150) return;
    lastSent = now;
    controlWin?.webContents.send('import-progress', { done, total: files.length, file: path.basename(file || ''), added, skipped });
  };
  for (let i = 0; i < files.length; i++) {
    progress(i, files[i]);
    const r = await importFile(files[i]);
    if (files.length < 50 || r.songs.length) warnings.push(...r.warnings);
    for (const s of r.songs) {
      const key = keyOf(s);
      const had = existing.get(key);
      if (had) {
        // already there: bring in its number if it had none (songs imported before numbers were read)
        if (s.number && !had.number) { had.number = s.number; had.updated = Date.now(); numbered++; }
        skipped++; continue;
      }
      existing.set(key, s);
      songs.push(s);
      added++;
    }
    // let the window breathe on very large imports
    if (i % 25 === 24) await new Promise((res) => setImmediate(res));
  }
  progress(files.length, '');
  store.set('songs', songs);
  if (added > 500) store.flush('songs');
  queueSync();
  return { added, skipped, numbered, files: files.length, warnings: warnings.slice(0, 200) };
}

// QR codes for overlays (offering / UPI links, livestream, website), made once when the overlay is saved
ipcMain.handle('qr:svg', async (_e, text) => {
  const svg = await QRCode.toString(String(text || '').slice(0, 1200), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
});

// Phone remote requests are answered by the control window, which holds the songs, Bibles and overlays.
const remotePending = new Map();
let remoteSeq = 0;
function remoteRequest(op, args) {
  if (!controlWin || controlWin.isDestroyed()) return Promise.reject(new Error('Deepam is not ready'));
  const id = ++remoteSeq;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { remotePending.delete(id); reject(new Error('No answer from Deepam')); }, 15000);
    remotePending.set(id, { resolve, reject, timer });
    controlWin.webContents.send('remote-req', { id, op, args });
  });
}
ipcMain.on('remote-res', (e, r) => {
  if (!(e.senderFrame?.url || '').startsWith('app://deepam/')) return;
  const p = remotePending.get(r?.id);
  if (!p) return;
  remotePending.delete(r.id); clearTimeout(p.timer);
  if (r.ok) p.resolve(r.data); else p.reject(new Error(r.error || 'Failed'));
});
ipcMain.on('remote-changed', (e, what) => (e.senderFrame?.url || '').startsWith('app://deepam/') && server?.sendRemoteExtra({ type: 'changed', what: String(what || '') }));

function mediaDir() {
  const d = path.join(app.getPath('userData'), 'media');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

let lastRemoteInfo = '';
function setLive(state) {
  liveState = { ...liveState, ...state, seq: liveState.seq + 1 };
  server.broadcastState(liveState);
  // the phone list only changes when the cue list or detection list changes; don't send it again on every slide
  const info = state.remoteInfo || liveState.remoteInfo || null;
  const infoSig = info ? JSON.stringify(info) : '';
  if (infoSig !== lastRemoteInfo) { lastRemoteInfo = infoSig; server.sendRemoteExtra({ type: 'remote-info', info }); }
  // feed for the congregation app
  const c = liveState.content;
  if (state.feedItem) pushFeed(state.feedItem);
  else if (c && state.kind === 'scripture') pushFeed({ kind: 'scripture', key: `s:${c.ref}`, ref: c.ref, refAlt: c.refAlt || '', verses: c.verses, parallel: c.parallel || null });
  else if (c && state.kind === 'lexicon') pushFeed({ kind: 'lexicon', key: `l:${c.id}`, id: c.id, lemma: c.l, translit: c.t, def: c.d });
}

function showAbout() {
  dialog.showMessageBox(controlWin, {
    type: 'info', title: 'About Deepam Suite', icon: path.join(APP_ROOT, 'build', 'icon.png'),
    message: `Deepam Suite ${app.getVersion()}`,
    detail: `Made by Amiel Sam\n\nChurch presentation suite: live verse detection, songs, slides, media, overlays and congregation notes, with full Malayalam support.\n\n© ${new Date().getFullYear()} Amiel Sam`,
    buttons: ['OK'],
  });
}

function buildMenu() {
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'reload' }, ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }]), { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' },
    { role: 'help', submenu: [
      { label: 'About Deepam Suite', click: showAbout },
      { type: 'separator' },
      { label: 'Open data folder', click: () => shell.openPath(app.getPath('userData')) },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------------------------------------------------------------------------
// Safety: Deepam's own windows only ever show Deepam's own pages. A link or a script can't turn
// one of them into a web browser, open pop-ups or embed other pages.
// ---------------------------------------------------------------------------
const OWN_PAGE = (url) => url.startsWith('app://deepam/') || (server?.port && (url.startsWith(`http://127.0.0.1:${server.port}/`)));
app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', (ev) => ev.preventDefault());
  if (wc.session !== session.defaultSession) return; // the song-search browser has its own locked-down session
  wc.on('will-navigate', (ev, url) => { if (!OWN_PAGE(url)) { ev.preventDefault(); if (/^https?:\/\//.test(url)) shell.openExternal(url); } });
  wc.on('will-redirect', (ev, url) => { if (!OWN_PAGE(url)) ev.preventDefault(); });
  wc.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
});

app.on('second-instance', () => { if (controlWin) { if (controlWin.isMinimized()) controlWin.restore(); controlWin.focus(); } });
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { store?.flush(); server?.stop(); stopSyncWatch(); const e = liveEngine; liveEngine = null; e?.stop().catch(() => {}); });

app.whenReady().then(async () => {
  store = new Store(path.join(app.getPath('userData'), 'library'));
  if (!store.get('settings', null)) store.set('settings', { remotePin: DEFAULT_SETTINGS.remotePin });
  if (!store.get('songs', null)) {
    try { store.set('songs', JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'data', 'songs', 'starter.json'), 'utf8')).map((s) => newSong(s))); } catch { store.set('songs', []); }
  }
  liveState.theme = settings().theme;
  fixOldFontSongs(); // turn old-font (Bamini) song lyrics already in the library into Unicode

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
    onRequest: (op, args) => remoteRequest(op, args),
  });
  const port = settings().port;
  try { await server.start(port); } catch { await server.start(0); } // port busy -> pick a free one

  ipc();
  app.setAboutPanelOptions({ applicationName: 'Deepam Suite', applicationVersion: app.getVersion(), copyright: `Made by Amiel Sam · © ${new Date().getFullYear()}`, credits: 'Made by Amiel Sam', iconPath: path.join(APP_ROOT, 'build', 'icon.png') });
  buildMenu();
  createControl();
  screen.on('display-added', () => controlWin?.webContents.send('displays-changed'));
  screen.on('display-removed', () => controlWin?.webContents.send('displays-changed'));
  setInterval(() => controlWin?.webContents.send('clients', server.counts()), 5000);
  startSyncWatch(); // merge with the shared folder when sync is switched on
  setInterval(() => { const s = settings(); if (s.syncEnabled && s.syncFolder) syncNow(false); }, 15000);
});
