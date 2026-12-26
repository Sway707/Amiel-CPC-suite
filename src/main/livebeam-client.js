// Main-process handle for the Live Beam AI speech worker (src/main/live-worker.js).
// The models run in the worker process; this class only sends audio blocks and passes events on,
// so the Electron main thread stays free while someone is speaking.
import { createRequire } from 'node:module';

const STOP_TIMEOUT_MS = 8000;
const EXIT_TIMEOUT_MS = 2000;

function electronFork(workerPath, args, options) {
  const require = createRequire(import.meta.url);
  const { utilityProcess } = require('electron');
  if (!utilityProcess) throw new Error('Electron utilityProcess is not available.');
  return utilityProcess.fork(workerPath, args, options);
}

function postTo(child, msg) {
  if (typeof child.postMessage === 'function') child.postMessage(msg);
  else if (typeof child.send === 'function') child.send(msg);
  else throw new Error('The speech worker has no message channel.');
}

export class LiveBeamClient {
  /**
   * @param {object} o
   * @param {string} o.workerPath  path of live-worker.js
   * @param {(ev:object)=>void} [o.onEvent]
   * @param {(workerPath:string, args:string[], options:object)=>object} [o.fork]  test hook
   * @param {number} [o.threads]
   */
  constructor({ workerPath = '', onEvent = () => {}, fork = null, threads } = {}) {
    this.workerPath = workerPath;
    this.onEvent = onEvent;
    this.fork = fork || electronFork;
    this.threads = threads;
    this.child = null;
    this.running = false;
    this.starting = false;
    this._startW = null; // { child, resolve, reject } while starting
    this._stopW = null; // { child, resolve } while stopping
    this._stopTask = null;
    this._exitWaiters = [];
    this._exited = new WeakSet();
  }

  emit(ev) { try { this.onEvent(ev); } catch { /* a listener must not break listening */ } }

  _spawn() {
    const child = this.fork(this.workerPath, [], { serviceName: 'Live Beam AI' });
    this.child = child;
    child.on('message', (msg) => this._onMessage(child, msg));
    child.on('exit', (code) => this._onExit(child, code));
    if (typeof child.on === 'function') child.on('error', (err) => this._onExit(child, -1, err));
    return child;
  }

  _onMessage(child, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'event') { if (child === this.child) this.emit(msg.event); return; }
    if (msg.type === 'started') {
      const w = this._startW;
      if (!w || w.child !== child) return;
      this._startW = null;
      if (msg.ok) { this.starting = false; this.running = this.child === child; w.resolve(); }
      else w.reject(new Error(msg.message || 'Live Beam AI could not start.'));
      return;
    }
    if (msg.type === 'stopped') {
      const w = this._stopW;
      if (w && w.child === child) { this._stopW = null; this._kill(child); w.resolve(); }
    }
  }

  _onExit(child, code, err) {
    if (!child || this._exited.has(child)) return;
    this._exited.add(child);
    const w = this._startW;
    if (w && w.child === child) {
      this._startW = null;
      w.reject(new Error(err?.message || `Live Beam AI worker stopped while starting (code ${code}).`));
    }
    const s = this._stopW;
    if (s && s.child === child) { this._stopW = null; s.resolve(); }
    for (let i = this._exitWaiters.length - 1; i >= 0; i--) {
      const x = this._exitWaiters[i];
      if (x.child === child) { this._exitWaiters.splice(i, 1); x.resolve(); }
    }
    if (this.child === child) {
      const wasRunning = this.running;
      this.child = null; this.running = false; this.starting = false;
      if (wasRunning) {
        this.emit({ type: 'error', message: 'Live Beam AI stopped unexpectedly.', soft: false });
        this.emit({ type: 'status', status: 'stopped' });
      }
    }
  }

  _kill(child) {
    if (!child || this._exited.has(child)) return;
    try { child.kill(); } catch { /* already gone */ }
  }

  _waitExit(child, ms = EXIT_TIMEOUT_MS) {
    if (!child || this._exited.has(child)) return Promise.resolve(true);
    return new Promise((resolve) => {
      let done = false;
      const entry = { child, resolve: () => finish(true) };
      let timer = null;
      const finish = (ok) => {
        if (done) return;
        done = true; clearTimeout(timer);
        const i = this._exitWaiters.indexOf(entry);
        if (i >= 0) this._exitWaiters.splice(i, 1);
        resolve(ok);
      };
      timer = setTimeout(() => { this._kill(child); finish(false); }, ms);
      timer.unref?.();
      this._exitWaiters.push(entry);
    });
  }

  /** Start the speech worker and load the models. Resolves when it is ready for audio. */
  async start(opts = {}) {
    if (this._stopTask) { try { await this._stopTask; } catch { /* ignore */ } }
    if (this.running || this.starting) return;
    this.starting = true;
    let child;
    try { child = this._spawn(); }
    catch (e) { this.starting = false; throw e; }
    try {
      await new Promise((resolve, reject) => {
        this._startW = { child, resolve, reject };
        try {
          postTo(child, {
            type: 'start', root: opts.root || '', lang: opts.lang, captions: opts.captions, denoise: opts.denoise,
            threads: opts.threads ?? this.threads,
          });
        } catch (e) { this._startW = null; reject(e); }
      });
      if (this.child !== child || !this.running) {
        // stop() was called at the same moment the worker became ready
        const err = new Error('Live Beam AI stopped'); err.cancelled = true; throw err;
      }
    } catch (e) {
      if (this._startW && this._startW.child === child) this._startW = null;
      if (this.child === child) {
        this._kill(child);
        await this._waitExit(child, EXIT_TIMEOUT_MS);
        if (this.child === child) this.child = null;
      }
      throw e;
    } finally { this.starting = false; }
  }

  /** Send one block of microphone audio (16 kHz mono). Cheap: it only posts a message. */
  pushChunk(chunk) {
    const child = this.child;
    if (!child || !this.running || !chunk) return;
    try {
      const samples = chunk instanceof Float32Array ? chunk : new Float32Array(chunk);
      if (samples.length) postTo(child, { type: 'audio', samples });
    } catch { /* never break the microphone channel */ }
  }

  /** Stop listening and close the worker process. Safe to call at any time, also while starting. */
  stop() {
    if (this._stopTask) return this._stopTask;
    const task = this._doStop().catch(() => {}).finally(() => { if (this._stopTask === task) this._stopTask = null; });
    this._stopTask = task;
    return task;
  }

  async _doStop() {
    const child = this.child;
    if (!child) { this.running = false; this.starting = false; return; }
    const startPending = this._startW && this._startW.child === child;
    if (startPending) {
      // Loading models blocks the worker; kill the process so Stop answers at once.
      const w = this._startW; this._startW = null;
      const err = new Error('Live Beam AI stopped'); err.cancelled = true;
      this._kill(child);
      await this._waitExit(child, EXIT_TIMEOUT_MS);
      if (this.child === child) this.child = null;
      this.running = false; this.starting = false;
      w.reject(err);
      return;
    }
    this.running = false;
    await new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true; clearTimeout(timer);
        if (this._stopW && this._stopW.child === child) this._stopW = null;
        resolve();
      };
      const timer = setTimeout(() => { this._kill(child); finish(); }, STOP_TIMEOUT_MS);
      timer.unref?.();
      this._stopW = { child, resolve: finish };
      try { postTo(child, { type: 'stop' }); } catch { this._kill(child); finish(); }
    });
    await this._waitExit(child, EXIT_TIMEOUT_MS);
    this._kill(child);
    if (this.child === child) this.child = null;
    this.starting = false; this.running = false;
  }
}
