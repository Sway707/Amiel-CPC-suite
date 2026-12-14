// Local network server: projector/stage/lower-third outputs (also usable as an OBS/vMix browser source),
// the phone remote and the congregation notes app. Everything stays on the church LAN.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import crypto from 'node:crypto';
import QRCode from 'qrcode';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.m4v': 'video/mp4', '.mkv': 'video/x-matroska', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.flac': 'audio/flac', '.bmp': 'image/bmp', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon',
};

export function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  return out;
}

export class LiveServer {
  /**
   * @param {object} o
   * @param {string} o.appRoot  project root (contains src/, node_modules/)
   * @param {string} o.mediaDir user media folder
   * @param {() => object} o.getState
   * @param {() => object} o.getFeed     congregation notes feed
   * @param {() => object} o.getSettings
   * @param {(cmd: object) => void} o.onRemote
   */
  constructor(o) {
    Object.assign(this, o);
    this.clients = new Set();
  }

  start(port) {
    return new Promise((resolve, reject) => {
      this.server = http.createServer((req, res) => this.handle(req, res).catch(() => { if (!res.headersSent) res.writeHead(500); res.end('Error'); }));
      this.server.headersTimeout = 20000; this.server.requestTimeout = 30000;
      // Only pages served by Deepam itself (or apps like OBS that send no Origin) may connect:
      // a web page open in someone's browser cannot reach the remote or try PINs.
      this.wss = new WebSocketServer({ server: this.server, path: '/ws', maxPayload: 256 * 1024, verifyClient: ({ req }) => this.allowedOrigin(req) && this.clients.size < 300 });
      this.wss.on('connection', (ws, req) => this.onConnection(ws, req));
      this.server.once('error', reject);
      this.server.listen(port, '0.0.0.0', () => { this.port = this.server.address().port; resolve(this.port); });
    });
  }

  allowedOrigin(req) {
    const origin = req.headers.origin;
    if (!origin) return true; // OBS, vMix and other non-browser apps
    try { const o = new URL(origin); return o.host === req.headers.host || o.protocol === 'app:'; } catch { return false; }
  }

  /** PIN attempts: after 5 wrong PINs from one device it must wait, longer each time (30 s up to 15 min). */
  pinBlocked(ip) { const f = this.fails?.get(ip); return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0; }
  pinFailed(ip) {
    this.fails ||= new Map();
    const f = this.fails.get(ip) || { n: 0, until: 0, strikes: 0 };
    f.n++;
    if (f.n >= 5) { f.strikes++; f.n = 0; f.until = Date.now() + Math.min(15 * 60_000, 30_000 * 2 ** (f.strikes - 1)); }
    this.fails.set(ip, f);
    if (this.fails.size > 5000) this.fails.clear();
  }
  pinOk(pin, given) {
    const a = Buffer.from(String(pin)), b = Buffer.from(String(given ?? '').slice(0, 64));
    return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  stop() { try { this.wss?.close(); this.server?.close(); } catch { /* ignore */ } }

  urls() {
    const ips = lanAddresses();
    const host = ips[0] || '127.0.0.1';
    const base = `http://${host}:${this.port}`;
    return {
      local: `http://127.0.0.1:${this.port}`,
      ips,
      output: `${base}/output`, stage: `${base}/stage`, lower: `${base}/lower`,
      remote: `${base}/remote`, notes: `${base}/notes`,
    };
  }

  sendFile(res, file, extraHeaders = {}) {
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); res.end('Not found'); return; }
      const headers = { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', 'Cross-Origin-Resource-Policy': 'cross-origin', 'Access-Control-Allow-Origin': '*', ...extraHeaders };
      // Byte ranges let videos and audio seek and loop smoothly.
      const m = /^bytes=(\d*)-(\d*)$/.exec(res.req?.headers?.range || '');
      if (m && (m[1] || m[2])) {
        let start = m[1] ? +m[1] : Math.max(0, st.size - +m[2]);
        let end = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
        if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); res.end(); return; }
        res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
        fs.createReadStream(file, { start, end }).pipe(res);
        return;
      }
      res.writeHead(200, { ...headers, 'Content-Length': st.size });
      fs.createReadStream(file).pipe(res);
    });
  }

  safeJoin(base, rel) {
    const p = path.normalize(path.join(base, decodeURIComponent(rel)));
    if (!p.startsWith(path.normalize(base + path.sep)) && p !== path.normalize(base)) return null;
    return p;
  }

  async handle(req, res) {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    const web = path.join(this.appRoot, 'src', 'web');
    if (p === '/' ) { res.writeHead(302, { Location: '/notes' }); res.end(); return; }
    if (p === '/output' || p === '/stage' || p === '/lower') return this.sendFile(res, path.join(web, 'output.html'));
    // the remote and notes pages may not be shown inside another site (stops click tricks)
    const page = { 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "frame-ancestors 'none'", 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
    if (p === '/remote') return this.sendFile(res, path.join(web, 'remote.html'), page);
    if (p === '/notes') return this.sendFile(res, path.join(web, 'notes.html'), page);
    if (p === '/manifest.webmanifest') return this.sendFile(res, path.join(web, 'manifest.webmanifest'));
    if (p.startsWith('/web/')) { const f = this.safeJoin(web, p.slice(5)); return f ? this.sendFile(res, f) : this.notFound(res); }
    if (p.startsWith('/shared/')) { const f = this.safeJoin(path.join(this.appRoot, 'src', 'shared'), p.slice(8)); return f ? this.sendFile(res, f) : this.notFound(res); }
    if (p.startsWith('/fonts/')) { const f = this.safeJoin(path.join(this.appRoot, 'node_modules', '@fontsource'), p.slice(7)); return f ? this.sendFile(res, f, { 'Cache-Control': 'max-age=86400' }) : this.notFound(res); }
    if (p.startsWith('/media/')) { const f = this.safeJoin(this.mediaDir, p.slice(7)); return f ? this.sendFile(res, f, { 'Cache-Control': 'max-age=3600' }) : this.notFound(res); }
    if (p === '/api/state') return this.json(res, this.getState());
    if (p === '/api/feed') return this.json(res, this.getFeed());
    if (p === '/api/qr') {
      const svg = await QRCode.toString(url.searchParams.get('text') || this.urls().notes, { type: 'svg', margin: 1, color: { dark: '#000', light: '#fff' } });
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cross-Origin-Resource-Policy': 'cross-origin' }); res.end(svg); return;
    }
    return this.notFound(res);
  }

  notFound(res) { res.writeHead(404); res.end('Not found'); }
  json(res, obj) { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(obj)); }

  onConnection(ws, req) {
    ws.role = 'viewer';
    ws.authed = false;
    ws.isAlive = true;
    this.clients.add(ws);
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('close', () => this.clients.delete(ws));
    ws.on('message', (data) => {
      if (data.length > 256 * 1024) return; // a song is far smaller than this
      let msg; try { msg = JSON.parse(data); } catch { return; }
      if (msg.type === 'hello') {
        ws.role = ['viewer', 'remote', 'notes', 'output', 'stage', 'lower'].includes(msg.role) ? msg.role : 'viewer';
        if (ws.role === 'notes') ws.send(JSON.stringify({ type: 'feed', feed: this.getFeed() }));
        else ws.send(JSON.stringify({ type: 'state', state: this.getState() }));
      } else if (msg.type === 'auth') {
        const ip = req.socket.remoteAddress || '';
        const wait = this.pinBlocked(ip);
        if (wait) { ws.authed = false; ws.send(JSON.stringify({ type: 'auth', ok: false, wait })); return; }
        ws.authed = this.pinOk(this.getSettings().remotePin || '', msg.pin);
        if (ws.authed) this.fails?.delete(ip); else this.pinFailed(ip);
        ws.send(JSON.stringify({ type: 'auth', ok: ws.authed, wait: this.pinBlocked(ip) || undefined }));
        if (ws.authed) ws.send(JSON.stringify({ type: 'state', state: this.getState() }));
      } else if (msg.type === 'cmd') {
        if (!ws.authed) { ws.send(JSON.stringify({ type: 'auth', ok: false })); return; }
        this.onRemote(msg);
      } else if (msg.type === 'req') {
        // request/response calls from the phone remote: songs, Bible, overlays (PIN required)
        const reply = (o) => { if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'res', id: msg.id, ...o })); };
        if (!ws.authed) { reply({ ok: false, error: 'Enter the PIN first' }); return; }
        if (typeof msg.op !== 'string' || msg.op.length > 40) { reply({ ok: false, error: 'Bad request' }); return; }
        Promise.resolve(this.onRequest ? this.onRequest(msg.op, msg.args || {}) : Promise.reject(new Error('Not available')))
          .then((data) => reply({ ok: true, data }), (e) => reply({ ok: false, error: e?.message || String(e) }));
      }
    });
    if (!this.pinger) {
      this.pinger = setInterval(() => {
        for (const c of this.clients) { if (!c.isAlive) { c.terminate(); this.clients.delete(c); continue; } c.isAlive = false; try { c.ping(); } catch { /* ignore */ } }
      }, 15000);
    }
  }

  broadcastState(state) {
    const s = JSON.stringify({ type: 'state', state });
    for (const c of this.clients) if (c.readyState === 1 && c.role !== 'notes' && (c.role !== 'remote' || c.authed)) c.send(s);
  }

  broadcastFeed(feed) {
    const s = JSON.stringify({ type: 'feed', feed });
    for (const c of this.clients) if (c.readyState === 1 && c.role === 'notes') c.send(s);
  }

  sendRemoteExtra(payload) {
    const s = JSON.stringify(payload);
    for (const c of this.clients) if (c.readyState === 1 && c.role === 'remote' && c.authed) c.send(s);
  }

  counts() {
    const n = { notes: 0, remote: 0, output: 0 };
    for (const c of this.clients) { if (c.role === 'notes') n.notes++; else if (c.role === 'remote') n.remote++; else n.output++; }
    return n;
  }
}
