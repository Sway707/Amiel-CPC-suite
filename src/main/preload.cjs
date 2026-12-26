// Bridge between the operator UI and the main process. Only these calls are exposed.
const { contextBridge, ipcRenderer, webUtils, webFrame } = require('electron');

const invoke = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
const on = (ch) => (fn) => { const l = (_e, d) => fn(d); ipcRenderer.on(ch, l); return () => ipcRenderer.removeListener(ch, l); };

contextBridge.exposeInMainWorld('deepam', {
  settings: { get: invoke('settings:get'), set: invoke('settings:set') },
  app: { info: invoke('app:info'), openExternal: invoke('app:openExternal'), openDataFolder: invoke('app:openDataFolder'), latestVersion: invoke('app:latestVersion'), downloadUpdate: invoke('app:downloadUpdate'), installUpdate: invoke('app:installUpdate'), cancelUpdate: invoke('app:cancelUpdate'), onUpdateProgress: on('update-progress') },
  displays: { list: invoke('displays:list'), onChange: on('displays-changed') },
  output: { open: invoke('output:open'), close: invoke('output:close'), status: invoke('output:status'), onChange: on('outputs') },
  live: { set: invoke('live:set'), start: invoke('live:start'), stop: invoke('live:stop'), audio: (chunk) => ipcRenderer.send('live:audio', chunk), onEvent: on('live:event') },
  songs: { list: invoke('songs:list'), save: invoke('songs:save'), delete: invoke('songs:delete'), import: invoke('songs:import'), importPaths: invoke('songs:importPaths'), importFolder: invoke('songs:importFolder'), importVerseView: invoke('songs:importVerseView'), importVerseViewCancel: invoke('songs:importVerseViewCancel'), onVerseViewSearch: on('vv-search'), removeBySource: invoke('songs:removeBySource'), addMany: invoke('songs:addMany'), addManyCancel: invoke('songs:addManyCancel'), onAddManyProgress: on('addmany-progress'), onImportProgress: on('import-progress'), export: invoke('songs:export') },
  asr: { cloud: invoke('asr:cloud') },
  remoteApi: {
    serve: (handler) => ipcRenderer.on('remote-req', async (_e, r) => {
      let res;
      try { res = { id: r.id, ok: true, data: await handler(r.op, r.args) }; } catch (e) { res = { id: r.id, ok: false, error: e?.message || String(e) }; }
      ipcRenderer.send('remote-res', res);
    }),
    changed: (what) => ipcRenderer.send('remote-changed', what),
  },
  usage: { log: invoke('usage:log'), report: invoke('usage:report'), export: invoke('usage:export'), clear: invoke('usage:clear') },
  hymns: { count: invoke('hymns:count'), search: invoke('hymns:search'), get: invoke('hymns:get'), add: invoke('hymns:add'), identify: invoke('hymns:identify') },
  online: { search: invoke('online:search'), fetch: invoke('online:fetch'), browser: invoke('web:open'), onLyrics: on('web:lyrics') },
  presentations: { list: invoke('presentations:list'), save: invoke('presentations:save'), delete: invoke('presentations:delete') },
  services: { list: invoke('services:list'), save: invoke('services:save'), delete: invoke('services:delete') },
  verseSets: { list: invoke('verseSets:list'), save: invoke('verseSets:save'), delete: invoke('verseSets:delete') },
  media: { add: invoke('media:add'), addPaths: invoke('media:addPaths'), list: invoke('media:list'), delete: invoke('media:delete') },
  overlays: { list: invoke('overlays:list'), save: invoke('overlays:save'), delete: invoke('overlays:delete') },
  looks: { list: invoke('looks:list'), save: invoke('looks:save'), delete: invoke('looks:delete') },
  bibles: { list: invoke('bibles:list'), load: invoke('bibles:load'), import: invoke('bibles:import'), delete: invoke('bibles:delete') },
  qr: invoke('qr:svg'),
  zoom: (f) => webFrame.setZoomFactor(Math.max(0.7, Math.min(1.5, +f || 1))),
  timers: { list: invoke('timers:list'), save: invoke('timers:save'), delete: invoke('timers:delete') },
  feed: { get: invoke('feed:get'), push: invoke('feed:push'), update: invoke('feed:update'), new: invoke('feed:new'), onChange: on('feed') },
  sessions: { list: invoke('sessions:list') },
  transcript: { save: invoke('transcript:save'), get: invoke('transcript:get') },
  ai: { slides: invoke('ai:slides'), notes: invoke('ai:notes'), translate: invoke('ai:translate'), cleanLyrics: invoke('ai:cleanLyrics'), providers: invoke('ai:providers'), test: invoke('ai:test'), models: invoke('ai:models') },
  backup: { export: invoke('backup:export'), import: invoke('backup:import') },
  sync: { status: invoke('sync:status'), now: invoke('sync:now'), chooseFolder: invoke('sync:chooseFolder'), onChange: on('sync-status'), onChanged: on('sync-changed') },
  onRemote: on('remote'),
  onClients: on('clients'),
  pathForFile: (file) => webUtils.getPathForFile(file),
});
