// Small JSON document store in the user's app-data folder. Writes are atomic (tmp + rename) and debounced.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export class Store {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    this.cache = {};
    this.timers = {};
  }
  file(name) { return path.join(this.dir, `${name}.json`); }
  get(name, fallback) {
    if (name in this.cache) return this.cache[name];
    let v = fallback;
    try { v = JSON.parse(fs.readFileSync(this.file(name), 'utf8')); } catch {
      // try the last good backup
      try { v = JSON.parse(fs.readFileSync(this.file(name) + '.bak', 'utf8')); } catch { /* first run */ }
    }
    this.cache[name] = v;
    return v;
  }
  set(name, value) {
    this.cache[name] = value;
    clearTimeout(this.timers[name]);
    this.timers[name] = setTimeout(() => this.flush(name), 300);
  }
  flush(name) {
    const names = name ? [name] : Object.keys(this.cache);
    for (const n of names) {
      if (!(n in this.cache)) continue;
      clearTimeout(this.timers[n]);
      const f = this.file(n);
      const tmp = `${f}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.cache[n]));
      if (fs.existsSync(f)) { try { fs.copyFileSync(f, f + '.bak'); } catch { /* ignore */ } }
      fs.renameSync(tmp, f);
    }
  }
}
