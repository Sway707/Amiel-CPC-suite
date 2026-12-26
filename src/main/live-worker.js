// Live Beam AI speech worker.
//
// Runs the voice detector, speech models and translator in a separate process, so the Electron
// main thread stays free for the windows, server and remote control. Started by main.js with
// Electron `utilityProcess.fork` (or Node `child_process.fork` in tests).
//
// Messages in:
//   { type: 'start', root, lang, captions, denoise, threads }
//   { type: 'audio', samples }        Float32Array of microphone samples, 16 kHz mono
//   { type: 'stop' }
// Messages out:
//   { type: 'ready' }
//   { type: 'started', ok, message? }
//   { type: 'event', event }          the events of LiveBeamEngine (status, partial, final, ...)
//   { type: 'stopped' }
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LiveBeamEngine } from './livebeam-local.js';

/** Convert a received audio value to a Float32Array. */
export function toFloat32(value) {
  if (value instanceof Float32Array) return value;
  if (value instanceof ArrayBuffer) return new Float32Array(value);
  if (ArrayBuffer.isView(value)) return new Float32Array(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
  if (Array.isArray(value)) return new Float32Array(value);
  return new Float32Array(0);
}

/**
 * Engine controller for the worker. Returns { start, push, stop }.
 * Tests can pass a fake engine class and capture messages with `send`.
 */
export function createLiveWorker({ engineClass = LiveBeamEngine, send = () => {} } = {}) {
  let engine = null; // running engine: receives audio
  let current = null; // engine whose events are passed to the window, also while it stops
  let runId = 0;
  let starting = false;
  const post = (msg) => { try { send(msg); } catch { /* the window may be closing */ } };

  return {
    async start(opts = {}) {
      const id = ++runId;
      // Stop any phrase still running from an earlier start.
      if (engine) {
        const old = engine; engine = null;
        try { await old.stop(); } catch { /* ignore */ }
        if (current === old) current = null;
      }
      if (id !== runId) return;
      starting = true;
      let eng;
      try {
        eng = new engineClass({
          root: opts.root || '',
          threads: opts.threads,
          onEvent: (ev) => { if (current === eng) post({ type: 'event', event: ev }); },
        });
        current = eng;
        engine = eng;
        await eng.start({ lang: opts.lang, captions: opts.captions, denoise: opts.denoise });
        if (id !== runId || engine !== eng) return; // stop arrived while the models loaded
        starting = false;
        post({ type: 'started', ok: true });
      } catch (err) {
        if (engine === eng) engine = null;
        if (id !== runId) return;
        starting = false;
        post({ type: 'started', ok: false, message: err?.message || String(err) });
      }
    },

    push(samples) {
      if (!engine || starting || !engine.running) return;
      try { engine.pushChunk(samples); } catch { /* never break the audio stream */ }
    },

    async stop() {
      runId++; // cancels a start that is still loading; its engine.stop() runs next
      const eng = engine; engine = null;
      starting = false;
      if (eng) { try { await eng.stop(); } catch { /* ignore */ } }
      if (current === eng) current = null;
      post({ type: 'stopped' });
    },
  };
}

/** Message channel to the parent: Electron utilityProcess uses parentPort, Node fork uses IPC. */
export function connectPort() {
  if (process.parentPort) {
    return {
      onMessage: (fn) => process.parentPort.on('message', (e) => fn(e?.data)),
      post: (msg) => process.parentPort.postMessage(msg),
    };
  }
  return {
    onMessage: (fn) => process.on('message', fn),
    post: (msg) => { if (typeof process.send === 'function') process.send(msg); },
  };
}

/** Start handling messages from the parent process. */
export function bootstrapLiveWorker() {
  const port = connectPort();
  const api = createLiveWorker({ send: (msg) => port.post(msg) });
  port.onMessage((msg) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'start') void api.start(msg);
    else if (msg.type === 'audio') { const samples = toFloat32(msg.samples); if (samples.length) api.push(samples); }
    else if (msg.type === 'stop') void api.stop();
  });
  port.post({ type: 'ready' });
}

const isEntry = !!process.parentPort || (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href);
if (isEntry) bootstrapLiveWorker();
