// Bridge between the operator UI and the main process. Only these calls are exposed.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const invoke = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
const on = (ch) => (fn) => { const l = (_e, d) => fn(d); ipcRenderer.on(ch, l); return () => ipcRenderer.removeListener(ch, l); };

contextBridge.exposeInMainWorld('deepam', {
  settings: { get: invoke('settings:get'), set: invoke('settings:set') },
  app: { info: invoke('app:info'), openExternal: invoke('app:openExternal'), openDataFolder: invoke('app:openDataFolder') },
  displays: { list: invoke('displays:list'), onChange: on('displays-changed') },
  output: { open: invoke('output:open'), close: invoke('output:close'), status: invoke('output:status'), onChange: on('outputs') },
  live: { set: invoke('live:set') },
  songs: { list: invoke('songs:list'), save: invoke('songs:save'), delete: invoke('songs:delete'), import: invoke('songs:import'), importPaths: invoke('songs:importPaths'), export: invoke('songs:export') },
  presentations: { list: invoke('presentations:list'), save: invoke('presentations:save'), delete: invoke('presentations:delete') },
  services: { list: invoke('services:list'), save: invoke('services:save'), delete: invoke('services:delete') },
  media: { add: invoke('media:add'), list: invoke('media:list'), delete: invoke('media:delete') },
  feed: { get: invoke('feed:get'), push: invoke('feed:push'), update: invoke('feed:update'), new: invoke('feed:new'), onChange: on('feed') },
  sessions: { list: invoke('sessions:list') },
  transcript: { save: invoke('transcript:save'), get: invoke('transcript:get') },
  ai: { slides: invoke('ai:slides'), notes: invoke('ai:notes'), translate: invoke('ai:translate') },
  backup: { export: invoke('backup:export'), import: invoke('backup:import') },
  onRemote: on('remote'),
  onClients: on('clients'),
  pathForFile: (file) => webUtils.getPathForFile(file),
});
