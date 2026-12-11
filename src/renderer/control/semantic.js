// Meaning-based verse search ("the passage about the armour of God" -> Ephesians 6:11).
// Builds an embedding for every verse once (multilingual model, works for Malayalam and English),
// stores it in IndexedDB, then compares the preacher's words against it while listening.

const DB = 'deepam-semantic';
const MODEL = 'Xenova/multilingual-e5-small';

function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('idx');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet(key) {
  const db = await idb();
  return new Promise((res) => { const q = db.transaction('idx').objectStore('idx').get(key); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
}
async function idbPut(key, val) {
  const db = await idb();
  return new Promise((res, rej) => { const tx = db.transaction('idx', 'readwrite'); tx.objectStore('idx').put(val, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
}

export class SemanticIndex {
  constructor(ctx) {
    this.ctx = ctx;
    this.ready = false;
    this.building = false;
    this.progress = 0;
    this.id = 0;
    this.cbs = new Map();
    this.bibleId = null;
    this.load(ctx.settings.primaryBible).catch(() => {});
  }
  attach() { /* uses its own worker so it can run without the microphone */ }

  worker() {
    if (!this.w) {
      this.w = new Worker(new URL('../workers/asr-worker.js', import.meta.url), { type: 'module' });
      this.w.addEventListener('message', (e) => {
        const m = e.data;
        if (m.type === 'embeddings' && this.cbs.has(m.id)) { this.cbs.get(m.id).res(m); this.cbs.delete(m.id); }
        if (m.type === 'error' && this.cbs.has(m.id)) { this.cbs.get(m.id).rej(new Error(m.message)); this.cbs.delete(m.id); }
        if (m.type === 'progress' && m.kind === 'embed') this.ctx.emit('semantic', { ...this.status(), download: m.pct });
      });
    }
    return this.w;
  }

  embed(texts) {
    const id = ++this.id;
    return new Promise((res, rej) => { this.cbs.set(id, { res, rej }); this.worker().postMessage({ type: 'embed', id, texts, model: MODEL }); });
  }

  status() { return { ready: this.ready, building: this.building, progress: this.progress, bible: this.bibleId }; }

  async load(bibleId) {
    const rec = await idbGet(`${MODEL}|${bibleId}`);
    if (rec && rec.data) { this.data = rec.data; this.refs = rec.refs; this.dim = rec.dim; this.ready = true; this.bibleId = bibleId; this.ctx.emit('semantic', this.status()); }
  }

  async build(bibleId) {
    if (this.building) return;
    const bible = await this.ctx.loadBible(bibleId);
    this.building = true; this.progress = 0;
    const refs = [], texts = [];
    bible.books.forEach((chs, b) => chs.forEach((vs, c) => vs.forEach((t, v) => { if (t) { refs.push([b, c + 1, v + 1]); texts.push(`passage: ${t}`); } })));
    let data = null, dim = 0;
    const B = 32;
    try {
      for (let i = 0; i < texts.length; i += B) {
        const m = await this.embed(texts.slice(i, i + B));
        if (!data) { dim = m.dim; data = new Float32Array(texts.length * dim); }
        data.set(m.data, i * dim);
        this.progress = Math.round(((i + B) / texts.length) * 100);
        if ((i / B) % 10 === 0) this.ctx.emit('semantic', this.status());
      }
      await idbPut(`${MODEL}|${bibleId}`, { data, refs, dim });
      Object.assign(this, { data, refs, dim, ready: true, bibleId });
    } finally {
      this.building = false;
      this.ctx.emit('semantic', this.status());
    }
  }

  async search(text) {
    if (!this.ready || !text || text.split(/\s+/).length < 6) return null;
    const m = await this.embed([`query: ${text}`]);
    const q = m.data, d = this.dim, data = this.data;
    let best = -1, bi = -1;
    for (let i = 0, n = this.refs.length; i < n; i++) {
      let s = 0;
      const o = i * d;
      for (let k = 0; k < d; k++) s += q[k] * data[o + k];
      if (s > best) { best = s; bi = i; }
    }
    if (bi < 0) return null;
    const [book, chapter, verse] = this.refs[bi];
    return { book, chapter, verse, verseEnd: null, score: best };
  }
}
