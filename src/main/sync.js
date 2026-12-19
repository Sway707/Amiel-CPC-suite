// Sync songs, presentations and service plans between computers through a shared folder
// (OneDrive, Google Drive, Dropbox, a church network drive or a USB drive).
// The shared file is merged both ways: the newest edit wins, and a delete beats an older edit.
import fs from 'node:fs';

export const SYNC_COLLECTIONS = ['songs', 'presentations', 'services', 'verseSets'];
export const SYNC_FILE = 'deepam-sync.json';

const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const itemTime = (x) => num(x?.updated ?? x?.created ?? 0);
const byId = (a, b) => String(a?.id || '').localeCompare(String(b?.id || ''));

/**
 * Merge this computer's library with another computer's copy.
 * @param {object} local   { songs, presentations, services, deleted: { coll: { id: time } } }
 * @param {object} remote  the same shape, read from the shared file
 */
export function mergeSync(local = {}, remote = {}) {
  const out = { deleted: {} };
  for (const coll of SYNC_COLLECTIONS) {
    const items = new Map();
    for (const x of local[coll] || []) if (x && x.id) items.set(x.id, x);
    for (const x of remote[coll] || []) {
      if (!x || !x.id) continue;
      const cur = items.get(x.id);
      if (!cur || itemTime(x) > itemTime(cur)) items.set(x.id, x); // the newest edit wins
    }
    // deletions from both sides: a delete beats an older edit, a newer edit keeps the item
    const dels = {};
    const add = (map) => { for (const [id, t] of Object.entries(map || {})) dels[id] = Math.max(num(dels[id]), num(t)); };
    add(local.deleted?.[coll]);
    add(remote.deleted?.[coll]);
    for (const [id, t] of Object.entries(dels)) {
      const cur = items.get(id);
      if (cur && itemTime(cur) > num(t)) { delete dels[id]; continue; }
      items.delete(id);
    }
    out[coll] = [...items.values()].sort(byId);
    out.deleted[coll] = dels;
  }
  return out;
}

/** The exact text saved in the shared folder. Sorted so two computers write the same text for the same library. */
export function syncFileText(data = {}) {
  const list = (a) => [...(a || [])].sort(byId);
  const deleted = {};
  for (const coll of SYNC_COLLECTIONS) {
    const d = (data.deleted || {})[coll] || {};
    deleted[coll] = Object.fromEntries(Object.keys(d).sort().map((k) => [k, d[k]]));
  }
  return JSON.stringify({ app: 'Deepam Suite Sync', version: 1, songs: list(data.songs), presentations: list(data.presentations), services: list(data.services), verseSets: list(data.verseSets), deleted });
}

/** Read the shared file. Returns null when it is missing or not a Deepam sync file. */
export function readSyncFile(file) {
  try {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (d && d.app === 'Deepam Suite Sync' && Array.isArray(d.songs)) return d;
  } catch { /* missing or bad file */ }
  return null;
}

/** Write the merged library to the shared folder in one step (temp file + rename). Returns true if it changed. */
export function writeSyncFile(file, data) {
  const text = syncFileText(data);
  let cur = null;
  try { cur = fs.readFileSync(file, 'utf8'); } catch { /* first sync */ }
  if (cur === text) return false;
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
  return true;
}
