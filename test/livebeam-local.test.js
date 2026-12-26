// Unit tests for Live Beam AI: audio clean-up, text clean-up, language choice, streaming engine
// (with fake models so no downloads are needed), and the model list / GTCRN metadata patch.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { AudioCleaner, humScore, rms, normalisePhrase, peak } from '../src/shared/audio-clean.js';
import { LiveBeamEngine, cleanFinalText, malayalamRatio, englishScore, likelyEnglish, tailWords, concatAudio, wordStarts, trimLeadTokens, planTokenCut } from '../src/main/livebeam-local.js';
import { LiveBeamClient } from '../src/main/livebeam-client.js';
import { createLiveWorker, toFloat32 } from '../src/main/live-worker.js';
import { modelGroups, missingLiveFiles, liveModelsReady, patchGtcrn, LIVE_MODEL_FILES } from '../src/main/live-models.js';
import { SileroVad } from '../src/main/silero-vad.js';
import { StreamListener } from '../src/renderer/control/listen.js';

const SR = 16000;
const ML_TEXT = 'കർത്താവ് എന്റെ ഇടയനാണ്';
const EN_TEXT = 'The Lord is my shepherd, I shall not want.';

function tone(sec, freq = 300, amp = 0.2) {
  const n = Math.round(sec * SR), a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = amp * Math.sin((2 * Math.PI * freq * i) / SR);
  return a;
}
function quiet(sec) { return new Float32Array(Math.round(sec * SR)); }
function humMix(speech) {
  const out = new Float32Array(speech.length);
  for (let i = 0; i < speech.length; i++) {
    const t = i / SR;
    out[i] = speech[i] + 0.15 * (Math.sin(2 * Math.PI * 50 * t) + 0.5 * Math.sin(2 * Math.PI * 100 * t) + 0.25 * Math.sin(2 * Math.PI * 150 * t) + 0.12 * Math.sin(2 * Math.PI * 200 * t));
  }
  return out;
}
/** Voice detector that reacts to sound level (Silero sits behind the same three calls). */
function makeVad(threshold = 0.02) {
  return {
    active: false,
    acceptWaveform(c) { this.active = rms(c) > threshold; },
    isDetected() { return this.active; },
    isEmpty() { return true; },
    front() {}, pop() {}, reset() { this.active = false; },
  };
}
function makeEngine({ transcribe, translate, captions = 'off', denoise = 'auto' } = {}) {
  const events = [], calls = [];
  const deps = {
    vad: makeVad(),
    transcribe: (audio, lang, opt) => { calls.push({ kind: 'asr', lang, denoise: opt.denoise, len: audio.length }); return transcribe ? transcribe(audio, lang, opt) : (lang === 'ml' ? ML_TEXT : EN_TEXT); },
    translator: translate === null ? null : { translate: async (text, src, tgt, opts) => { calls.push({ kind: 'tr', text, src, tgt, split: opts.split }); return (translate || ((s) => `EN(${s.slice(0, 20)})`))(text, src, tgt, opts); } },
    denoiser: null,
  };
  const eng = new LiveBeamEngine({ onEvent: (e) => events.push(e), deps });
  return { eng, events, calls };
}
async function feed(eng, audio, chunk = 4096) {
  for (let o = 0; o < audio.length; o += chunk) {
    eng.pushChunk(audio.subarray(o, Math.min(audio.length, o + chunk)));
    await eng.settle();
  }
}

// ---------------------------------------------------------------- voice detector
test('voice detector needs steady speech to start, a quiet gap to stop, and reset clears it', async () => {
  const probs = [
    ...Array(8).fill(0.0), // silence
    ...Array(4).fill(0.9), // short burst (0.13 s): below the 5 windows that start speech
    ...Array(8).fill(0.0),
    ...Array(5).fill(0.5), // 5 steady windows -> speech starts
    ...Array(25).fill(0.05), // long quiet gap -> speech ends after 14 windows
  ];
  let i = 0;
  const session = { async run() { const p = probs[Math.min(i++, probs.length - 1)]; return { prob: { data: [p] }, new_h: {}, new_c: {} }; } };
  const vad = new SileroVad(session, { threshold: 0.4, minSpeechSec: 0.13, minSilenceSec: 0.45 });
  const flags = [];
  for (let k = 0; k < probs.length; k++) { await vad.acceptWaveform(new Float32Array(512)); flags.push(vad.isDetected()); }
  assert.equal(flags.slice(0, 20).some(Boolean), false, 'silence and a clap do not start speech');
  assert.equal(flags[23], false);
  assert.equal(flags[24], true, '5 steady windows start speech');
  assert.equal(flags[34], true, '10 quiet windows do not end speech');
  assert.equal(flags[37], true);
  assert.equal(flags[38], false, '14 quiet windows end speech');
  // reset() clears the active state and the hidden state right away
  const v2 = new SileroVad({ async run() { return { prob: { data: [0.9] }, new_h: {}, new_c: {} }; } });
  for (let k = 0; k < 6; k++) await v2.acceptWaveform(new Float32Array(512));
  assert.equal(v2.isDetected(), true);
  v2.reset();
  assert.equal(v2.isDetected(), false);
  // audio is scored only in full 512-sample windows; a partial window waits for the next chunk
  let runs = 0;
  const v3 = new SileroVad({ async run() { runs++; return { prob: { data: [0.9] }, new_h: {}, new_c: {} }; } });
  await v3.acceptWaveform(new Float32Array(300));
  assert.equal(runs, 0);
  await v3.acceptWaveform(new Float32Array(212));
  assert.equal(runs, 1);
});

test('stream resampler gives only finite samples at 48 kHz and 44.1 kHz', () => {
  for (const rate of [48000, 44100]) {
    const l = new StreamListener({});
    l.ratio = rate / SR; l.pos = 0; l.prev = 0;
    let total = 0;
    for (let c = 0; c < 8; c++) {
      const input = new Float32Array(4096);
      for (let i = 0; i < input.length; i++) input[i] = 0.2 * Math.sin((c * 4096 + i) * 0.05);
      const out = l.resample(input);
      for (const v of out) { assert.ok(Number.isFinite(v), `rate ${rate}: bad sample`); total++; }
    }
    assert.ok(total > 0);
  }
});

// ---------------------------------------------------------------- audio clean-up
test('notch bank removes mains hum and harmonics but leaves speech-band tones alone', () => {
  const c = new AudioCleaner({ sampleRate: SR });
  for (const f of [50, 60, 100, 120, 150, 180, 200, 240]) {
    const out = c.process(tone(1.5, f, 0.2)).subarray(4000); c.reset();
    const gain = rms(out) / (0.2 / Math.SQRT2);
    assert.ok(gain < 0.08, `${f} Hz should drop by more than 20 dB (got ${gain.toFixed(3)})`);
  }
  const keep = c.process(tone(1.5, 1000, 0.2)).subarray(4000);
  assert.ok(Math.abs(rms(keep) / (0.2 / Math.SQRT2) - 1) < 0.02, '1 kHz passes unchanged');
});

test('humScore separates mains hum from speech-band sound and white noise', () => {
  const hum = humMix(new Float32Array(SR));
  assert.ok(humScore(hum) > 0.9, `pure hum should score near 1 (got ${humScore(hum).toFixed(2)})`);
  assert.ok(humScore(tone(1.5, 300, 0.2)) < 0.25, 'speech-band tone is not hum');
  let seed = 7; const wn = new Float32Array(SR);
  for (let i = 0; i < wn.length; i++) { seed = (seed * 1103515245 + 12345) >>> 0; wn[i] = (seed / 4294967296 - 0.5) * 0.2; }
  assert.ok(humScore(wn) < 0.05, 'white noise is not hum');
  assert.ok(humScore(humMix(tone(1.5, 300, 0.2))) > 0.35, 'hum under speech is still found');
});

test('normalisePhrase lifts quiet speech to a normal level without clipping', () => {
  const quietSpeech = tone(0.5, 300, 0.05);
  const lifted = normalisePhrase(quietSpeech);
  assert.ok(Math.abs(peak(lifted) - 0.9) < 0.001);
  const veryQuiet = tone(0.5, 300, 0.0005);
  assert.ok(peak(normalisePhrase(veryQuiet, { maxGain: 20 })) <= 0.0101, 'gain is capped');
  const silence = new Float32Array(100);
  assert.equal(normalisePhrase(silence), silence);
});

// ---------------------------------------------------------------- text clean-up + language scores
test('text clean-up drops non-speech labels, collapses repeats and keeps real words', () => {
  assert.equal(cleanFinalText('  [Music] '), '');
  assert.equal(cleanFinalText('...'), '');
  assert.equal(cleanFinalText('ആമേൻ ആമേൻ ആമേൻ ആമേൻ ആമേൻ'), 'ആമേൻ');
  assert.equal(cleanFinalText('the the the the the'), 'the');
  assert.equal(cleanFinalText('thank you'), 'thank you');
  assert.equal(cleanFinalText('  hello   world '), 'hello world');
  assert.equal(malayalamRatio('അആഇ abc'), 0.5);
  assert.equal(malayalamRatio('abc'), 0);
});

test('language score tells fluent English from Malayalam written as Latin sounds', () => {
  // real Parakeet outputs from FLEURS clips
  assert.equal(likelyEnglish('The Lord is my shepherd, I shall not want.'), true);
  assert.equal(likelyEnglish('However, due to the slow communication channels, styles in the west could lag.'), true);
  assert.equal(likelyEnglish('In Agram Rajate Machan Nagangal Nina Burnamayam Vistamana Karnam Hidine African Wasan ey called'), false);
  assert.equal(likelyEnglish('Eda Bandapeti Rikunnu, Ennal Sadharnay Alpine Shaililulla Ski Touringo'), false);
  assert.equal(likelyEnglish('the slow communication.'), false, 'too few words to call it English yet');
  assert.equal(englishScore('The Lord is my shepherd').hits, 3);
  assert.equal(tailWords('one two three four', 2), 'three four');
  assert.equal(concatAudio([new Float32Array([1, 2]), new Float32Array([3])]).length, 3);
});

// ---------------------------------------------------------------- streaming engine (fake models)
test('partial words and a live translation appear while the speaker is still talking', async () => {
  const { eng, events, calls } = makeEngine({ captions: 'english' });
  await eng.start({ lang: 'ml', captions: 'english', denoise: 'off' });
  await feed(eng, tone(2.2));
  const partials = events.filter((e) => e.type === 'partial' && !e.final);
  assert.ok(partials.length >= 1, 'at least one partial before any pause');
  assert.ok(!events.some((e) => e.type === 'final'), 'no final while the speech is still going');
  assert.equal(partials.at(-1).text, ML_TEXT);
  assert.equal(partials.at(-1).lang, 'ml');
  assert.ok(partials.at(-1).translation.startsWith('EN('), 'partial carries a translation');
  assert.ok(events.some((e) => e.type === 'caption' && e.final === false && e.text === partials.at(-1).translation));

  await feed(eng, quiet(0.6));
  const finals = events.filter((e) => e.type === 'final');
  assert.equal(finals.length, 1);
  assert.equal(finals[0].reason, 'pause');
  assert.equal(finals[0].text, ML_TEXT);
  assert.ok(finals[0].translation.startsWith('EN('));
  assert.ok(finals.some((f) => f.lang === 'ml' && f.ms > 0));
  assert.ok(events.some((e) => e.type === 'caption' && e.final === true && e.text === finals[0].translation));
  assert.ok(calls.some((c) => c.kind === 'tr' && c.split === true), 'final phrase is translated as a whole');
  assert.ok(calls.some((c) => c.kind === 'tr' && c.split === false), 'partials were translated too');
  await eng.stop();
});

test('captions "original" shows the spoken words without calling the translator', async () => {
  const { eng, events, calls } = makeEngine({ captions: 'original', translate: null });
  await eng.start({ lang: 'ml', captions: 'original', denoise: 'off' });
  await feed(eng, tone(2.0)); await feed(eng, quiet(0.6));
  const caps = events.filter((e) => e.type === 'caption');
  assert.ok(caps.length >= 2, 'caption for partial and final');
  assert.ok(caps.every((c) => c.text === ML_TEXT));
  assert.ok(caps.some((c) => c.final === true));
  assert.equal(calls.filter((c) => c.kind === 'tr').length, 0);
  await eng.stop();
});

test('hum is found and switches the denoiser on automatically; clean speech leaves it off', async () => {
  const mix = humMix(tone(2.0, 300, 0.15));
  const a = makeEngine({ denoise: 'auto' });
  await a.eng.start({ lang: 'ml', captions: 'off', denoise: 'auto' });
  await feed(a.eng, mix); await feed(a.eng, quiet(0.6));
  assert.ok(a.calls.some((c) => c.kind === 'asr' && c.denoise === true), 'denoiser used when hum is present');
  assert.ok(a.events.some((e) => e.type === 'level' && e.hum === true));
  assert.ok(a.events.some((e) => e.type === 'final' && e.text === ML_TEXT));
  await a.eng.stop();

  const b = makeEngine({ denoise: 'auto' });
  await b.eng.start({ lang: 'ml', captions: 'off', denoise: 'auto' });
  await feed(b.eng, tone(2.0, 300, 0.15)); await feed(b.eng, quiet(0.6));
  assert.ok(b.calls.some((c) => c.kind === 'asr'));
  assert.ok(b.calls.filter((c) => c.kind === 'asr').every((c) => c.denoise === false), 'denoiser stays off for clean speech');
  assert.ok(b.events.some((e) => e.type === 'level' && e.hum === false));
  await b.eng.stop();

  const c = makeEngine({ denoise: 'on' });
  await c.eng.start({ lang: 'ml', captions: 'off', denoise: 'on' });
  await feed(c.eng, tone(2.0, 300, 0.15)); await feed(c.eng, quiet(0.6));
  assert.ok(c.calls.filter((x) => x.kind === 'asr').every((x) => x.denoise === true), 'forced denoise for hard rooms');
  await c.eng.stop();
});

test('auto mode chooses English for fluent English and Malayalam for Malayalam speech', async () => {
  const e1 = makeEngine({ transcribe: (a, l) => (l === 'en' ? EN_TEXT : ML_TEXT) });
  await e1.eng.start({ lang: 'auto', captions: 'off', denoise: 'off' });
  await feed(e1.eng, tone(2.4)); await feed(e1.eng, quiet(0.6));
  const f1 = e1.events.filter((e) => e.type === 'final').at(-1);
  assert.equal(f1.lang, 'en');
  assert.equal(f1.text, EN_TEXT);
  await e1.eng.stop();

  // Parakeet's reading of Malayalam speech is a sound-alike in Latin letters (real FLEURS output)
  const translit = 'In Agram Rajate Machan Nagangal Nina Burnamayam Vistamana Karnam Hidine';
  const e2 = makeEngine({ transcribe: (a, l) => (l === 'en' ? translit : ML_TEXT) });
  await e2.eng.start({ lang: 'auto', captions: 'off', denoise: 'off' });
  await feed(e2.eng, tone(2.4)); await feed(e2.eng, quiet(0.6));
  const f2 = e2.events.filter((e) => e.type === 'final').at(-1);
  assert.equal(f2.lang, 'ml');
  assert.equal(f2.text, ML_TEXT);
  assert.equal(e2.calls.filter((c) => c.lang === 'en').length, 1, 'Parakeet is not re-run after Malayalam is locked');
  await e2.eng.stop();
});

test('a long stretch without a pause splits at the length limit; stop flushes the last words', async () => {
  const { eng, events } = makeEngine({ captions: 'off' });
  await eng.start({ lang: 'ml', captions: 'off', denoise: 'off' });
  await feed(eng, tone(8.6));
  const lengthFinals = events.filter((e) => e.type === 'final' && e.reason === 'length');
  assert.equal(lengthFinals.length, 1);
  assert.equal(lengthFinals[0].text, ML_TEXT);
  await feed(eng, tone(1.2));
  const before = events.filter((e) => e.type === 'final').length;
  await eng.stop();
  const after = events.filter((e) => e.type === 'final');
  assert.ok(after.length > before, 'stop sends the unfinished phrase');
  assert.equal(after.at(-1).reason, 'stop');
  assert.equal(events.at(-1).type, 'status');
});

test('token helpers find word starts, cut at a word boundary and drop repeated lead-in pieces', () => {
  assert.deepEqual(wordStarts([' ഒരു', ' പ', 'രീ', 'ക്ഷ', 'ണ', ' വാ', 'ക്സി', 'ൻ']), [0, 1, 5]);
  assert.deepEqual(wordStarts(['റ', 'ോ', 'സ്', 'ബ', 'ി', ' ന', 'മ', '്പ', 'ർ']), [0, 5]);
  // a standalone space token marks the next word
  assert.deepEqual(wordStarts([' മ', 'ധ്യ', 'നി', 'ര', ' സ', 'ച്ച', 'ി', 'ൻ', ' ', 'ടെ', 'ണ്ട', 'ു', 'ൽ', 'ക്ക', 'ർ']), [0, 4, 9]);
  // tokens without leading spaces are word pieces, not word starts
  assert.deepEqual(wordStarts([' രാ', 'ഹു', 'ൽ', ' റ', 'ാ', 'വി', 'ഡ്']), [0, 3]);

  const cut = planTokenCut({
    tokens: [' ഒന്ന്', ' രണ്ട്', ' മൂന്ന്', ' നാല്', ' അഞ്ച്', ' ആറ്', ' ഏഴ്', ' എട്ട്'],
    timestamps: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5], audioSec: 8.2, softSec: 6,
  });
  assert.equal(cut.boundary, 7);
  assert.equal(cut.leftText, 'ഒന്ന് രണ്ട് മൂന്ന് നാല് അഞ്ച് ആറ് ഏഴ്');
  assert.equal(cut.cutSample, Math.round((7.5 - 0.24) * SR));
  // no word boundary after six seconds (a very long word): take the latest earlier boundary
  const early = planTokenCut({
    tokens: [' ഒന്ന്', ' രണ്ട്', ' മൂന്ന്', ' വളരെ', ' നീ', 'ള', 'മാ', 'യ', 'ഒ', 'ന്ന്'],
    timestamps: [0.5, 1.5, 2.5, 3.5, 5.4, 5.6, 5.8, 6.0, 6.2, 6.4], audioSec: 8.2, softSec: 6,
  });
  assert.equal(early.boundary, 4);
  assert.equal(early.cutSample, Math.round((5.4 - 0.24) * SR));
  assert.equal(planTokenCut({ tokens: [], timestamps: [], audioSec: 8 }), null);
  assert.equal(planTokenCut({ tokens: [' ഒന്ന്'], timestamps: [0.5], audioSec: 8 }), null);

  // the next phrase may start with a piece of the old word before the new word's leading space
  const trim = trimLeadTokens(['ക്ക്', ' കു', 'റ', 'യ്ക്കാൻ'], [0.05, 0.3, 0.42, 0.55], 0.24);
  assert.deepEqual(trim.tokens, [' കു', 'റ', 'യ്ക്കാൻ']);
  assert.equal(trimLeadTokens([' കു', 'റ'], [0.3, 0.42], 0.24).dropped, 0);
  // a word that starts after a standalone space token is a real word, not a fragment
  assert.equal(trimLeadTokens([' ', 'ടെ', 'ണ്ട'], [0.2, 0.3, 0.4], 0.24).dropped, 0);
  assert.equal(trimLeadTokens([' ഒന്ന്', ' രണ്ട്'], [0.5, 1.0], 0).dropped, 0);
});

test('a length cut keeps every word: the next phrase starts before the next word and drops only the old tail', async () => {
  const long = { tokens: [' ഒന്ന്', ' രണ്ട്', ' മൂന്ന്', ' നാല്', ' അഞ്ച്', ' ആറ്', ' ഏഴ്', ' എട്ട്'], timestamps: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5] };
  const right = { tokens: ['ട്ട്', ' എട്ട്', ' ഒമ്പത്', ' പത്ത്'], timestamps: [0.05, 0.34, 0.9, 1.5] };
  let cutSeen = false;
  const { eng, events, calls } = makeEngine({ transcribe: (audio) => {
    if (audio.length >= 8 * SR) { cutSeen = true; return long; }
    if (cutSeen) return right;
    return { tokens: [' ഒന്ന്'], timestamps: [0.5] };
  } });
  await eng.start({ lang: 'ml', captions: 'off', denoise: 'off' });
  await feed(eng, tone(8.6));
  const lengths = events.filter((e) => e.type === 'final' && e.reason === 'length');
  assert.equal(lengths.length, 1);
  assert.equal(lengths[0].text, 'ഒന്ന് രണ്ട് മൂന്ന് നാല് അഞ്ച് ആറ് ഏഴ്');
  await feed(eng, tone(1.2));
  const partials = events.filter((e) => e.type === 'partial' && !e.final);
  assert.ok(partials.some((p) => p.text === 'എട്ട് ഒമ്പത് പത്ത്'), 'partials of the next phrase start at the new word');
  assert.ok(partials.every((p) => !p.text.startsWith('ട്ട്')), 'the repeated tail is not shown again');
  assert.ok(partials.every((p) => p.text === 'ഒന്ന്' || p.text === 'എട്ട് ഒമ്പത് പത്ത്'));
  await feed(eng, quiet(0.6));
  const finals = events.filter((e) => e.type === 'final');
  assert.equal(finals.at(-1).reason, 'pause');
  assert.equal(finals.at(-1).text, 'എട്ട് ഒമ്പത് പത്ത്');
  const all = finals.map((f) => f.text).join(' ');
  for (const w of ['ഒന്ന്', 'രണ്ട്', 'മൂന്ന്', 'നാല്', 'അഞ്ച്', 'ആറ്', 'ഏഴ്', 'എട്ട്', 'ഒമ്പത്', 'പത്ത്']) {
    assert.equal(all.split(w).length - 1, 1, `${w} appears once`);
  }
  assert.ok(calls.some((c) => c.kind === 'asr' && c.len >= 8 * SR));
  await eng.stop();
});

// ---------------------------------------------------------------- speech worker + client
test('worker controller sends engine events, ignores audio until ready, and stops', async () => {
  const log = [], sent = [];
  class FakeEngine {
    constructor(o) { this.o = o; this.running = false; log.push(['new', o.root, o.threads]); }
    async start(o) { log.push(['start', o.lang]); await Promise.resolve(); this.running = true; this.o.onEvent({ type: 'status', status: 'ready' }); }
    pushChunk(c) { log.push(['push', c.length]); }
    async stop() { log.push(['stop']); this.running = false; this.o.onEvent({ type: 'status', status: 'stopped' }); }
  }
  const worker = createLiveWorker({ engineClass: FakeEngine, send: (m) => sent.push(m) });
  const p = worker.start({ root: '/models', lang: 'ml', captions: 'off', denoise: 'auto', threads: 2 });
  worker.push(new Float32Array(100)); // still loading: ignored
  await p;
  assert.deepEqual(log[0], ['new', '/models', 2]);
  assert.ok(sent.some((m) => m.type === 'started' && m.ok === true));
  assert.ok(sent.some((m) => m.type === 'event' && m.event.type === 'status' && m.event.status === 'ready'));
  assert.equal(log.some((l) => l[0] === 'push'), false);
  worker.push(new Float32Array(128));
  assert.ok(log.some((l) => l[0] === 'push' && l[1] === 128));
  await worker.stop();
  assert.ok(sent.some((m) => m.type === 'stopped'));
  assert.ok(sent.some((m) => m.type === 'event' && m.event.status === 'stopped'));

  class FailingEngine { constructor() {} async start() { throw new Error('models missing'); } stop() {} }
  const sent2 = [];
  const w2 = createLiveWorker({ engineClass: FailingEngine, send: (m) => sent2.push(m) });
  await w2.start({});
  assert.deepEqual(sent2.at(-1), { type: 'started', ok: false, message: 'models missing' });
  assert.equal(toFloat32(new Float32Array([1, 2])).length, 2);
  assert.equal(toFloat32([3, 4, 5]).length, 3);
});

class FakeChild extends EventEmitter {
  constructor(log) { super(); this.log = log; this.killed = false; this.alive = true; }
  postMessage(msg) { this.log.push(msg); }
  kill() {
    if (!this.alive) return;
    this.alive = false; this.killed = true; this.log.push({ type: 'kill' });
    queueMicrotask(() => this.emit('exit', 0));
  }
  reply(msg) { this.emit('message', msg); }
}

test('client starts the worker, forwards events and audio, and stops it', async () => {
  const events = [], log = [], children = [];
  const fork = (p, args, o) => { const c = new FakeChild(log); children.push({ child: c, p, args, o }); return c; };
  const client = new LiveBeamClient({ workerPath: '/app/live-worker.js', onEvent: (e) => events.push(e), fork });
  const startP = client.start({ root: '/models', lang: 'ml', captions: 'off', denoise: 'auto' });
  const c = children[0].child;
  assert.equal(children[0].p, '/app/live-worker.js');
  assert.deepEqual(children[0].o, { serviceName: 'Live Beam AI' });
  assert.deepEqual(log.find((m) => m.type === 'start'), { type: 'start', root: '/models', lang: 'ml', captions: 'off', denoise: 'auto', threads: undefined });
  c.reply({ type: 'ready' });
  c.reply({ type: 'event', event: { type: 'status', status: 'loading' } });
  c.reply({ type: 'started', ok: true });
  await startP;
  assert.equal(client.running, true);
  assert.equal(events.some((e) => e.type === 'status' && e.status === 'loading'), true);
  client.pushChunk(new Float32Array([1, 2, 3]));
  const audio = log.find((m) => m.type === 'audio');
  assert.equal(audio.samples.length, 3);
  assert.ok(audio.samples instanceof Float32Array);
  const stopP = client.stop();
  assert.deepEqual(log.at(-1), { type: 'stop' });
  c.reply({ type: 'stopped' });
  c.kill();
  await stopP;
  assert.equal(client.running, false);
  assert.equal(client.child, null);
  assert.equal(c.killed, true);
  client.pushChunk(new Float32Array(4)); // ignored after stop
  assert.equal(log.filter((m) => m.type === 'audio').length, 1);
});

test('client stop during loading kills the worker at once and start rejects as cancelled', async () => {
  const log = []; let child;
  const client = new LiveBeamClient({ workerPath: '/w.js', fork: () => (child = new FakeChild(log)) });
  const p = client.start({ root: '/m' });
  const stopP = client.stop();
  await assert.rejects(p, (e) => e.cancelled === true);
  await stopP;
  assert.equal(child.killed, true);
  assert.equal(client.child, null);
  assert.equal(client.running, false);
  assert.equal(log.some((m) => m.type === 'stop'), false, 'no graceful stop is sent while models load');
});

test('client reports a worker crash while listening and fails start cleanly', async () => {
  const events = [], log = []; let child;
  const client = new LiveBeamClient({ workerPath: '/w.js', onEvent: (e) => events.push(e), fork: () => (child = new FakeChild(log)) });
  const p = client.start({});
  child.reply({ type: 'started', ok: true });
  await p;
  child.alive = false;
  child.emit('exit', 1);
  assert.equal(client.running, false);
  assert.equal(client.child, null);
  assert.ok(events.some((e) => e.type === 'error' && e.soft === false));
  assert.ok(events.some((e) => e.type === 'status' && e.status === 'stopped'));

  const events2 = []; let c2;
  const client2 = new LiveBeamClient({ workerPath: '/w.js', onEvent: (e) => events2.push(e), fork: () => (c2 = new FakeChild(log)) });
  const p2 = client2.start({ root: '/none' });
  c2.reply({ type: 'started', ok: false, message: 'models missing' });
  await assert.rejects(p2, /models missing/);
  await new Promise((r) => setImmediate(r));
  assert.equal(c2.killed, true);
  assert.equal(client2.child, null);
  assert.equal(client2.running, false);
  assert.equal(events2.some((e) => e.type === 'error'), false, 'start() reports the failure; no extra crash event');
});

test('the worker entry runs as a Node child process and answers start and stop messages', async () => {
  const workerFile = fileURLToPath(new URL('../src/main/live-worker.js', import.meta.url));
  const child = fork(workerFile, [], { serialization: 'advanced', stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
  const next = (pred, ms = 15000) => new Promise((resolve, reject) => {
    const t = setTimeout(() => { child.off('message', on); reject(new Error('worker message timeout')); }, ms);
    const on = (m) => { if (pred(m)) { clearTimeout(t); child.off('message', on); resolve(m); } };
    child.on('message', on);
  });
  try {
    await next((m) => m.type === 'ready');
    child.send({ type: 'start', root: path.join(os.tmpdir(), 'no-such-live-models'), lang: 'ml', captions: 'off', denoise: 'off' });
    const started = await next((m) => m.type === 'started');
    assert.equal(started.ok, false);
    assert.ok(String(started.message).length > 0);
    child.send({ type: 'stop' });
    await next((m) => m.type === 'stopped');
  } finally { child.kill(); }
});

test('short noise does not start a phrase when the voice detector is silent', async () => {
  const { eng, events, calls } = makeEngine({ captions: 'off' });
  await eng.start({ lang: 'ml', captions: 'off', denoise: 'off' });
  await feed(eng, quiet(3.0));
  assert.equal(events.filter((e) => e.type === 'partial' && e.text).length, 0);
  assert.equal(events.filter((e) => e.type === 'final').length, 0);
  assert.equal(calls.filter((c) => c.kind === 'asr').length, 0);
  await eng.stop();
});

// ---------------------------------------------------------------- model list + GTCRN patch
test('model groups pick the right downloads for each language and caption choice', () => {
  assert.deepEqual(modelGroups({ lang: 'ml', captions: 'off' }).sort(), ['ml', 'noise', 'vad']);
  assert.deepEqual(modelGroups({ lang: 'en', captions: 'english' }).sort(), ['en', 'noise', 'translate', 'vad']);
  assert.deepEqual(modelGroups({ lang: 'auto', captions: 'malayalam' }).sort(), ['en', 'ml', 'noise', 'translate', 'vad']);
  assert.ok(LIVE_MODEL_FILES.length >= 18);
  for (const f of LIVE_MODEL_FILES) assert.ok(f.size > 0 && f.url.startsWith('http'), f.file);
});

test('missingLiveFiles reports the files a fresh folder lacks, and liveModelsReady turns true when present', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deepam-live-test-'));
  try {
    assert.equal(liveModelsReady(dir, ['vad']), false);
    const missing = missingLiveFiles(dir, ['vad']);
    assert.equal(missing.length, 1);
    assert.equal(missing[0].file, 'vad/silero_vad.onnx');
    // a file with the right size passes the check
    fs.mkdirSync(path.join(dir, 'vad'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'vad', 'silero_vad.onnx'), Buffer.alloc(missing[0].size));
    assert.equal(liveModelsReady(dir, ['vad']), true);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('patchGtcrn appends the metadata sherpa-onnx needs without changing the raw model', () => {
  const raw = Buffer.from([0x08, 0x07, 0x12, 0x00, 0xAA, 0xBB]);
  const out = patchGtcrn(raw);
  assert.ok(out.length > raw.length);
  assert.deepEqual(out.subarray(0, raw.length), raw, 'original bytes untouched');
  const tail = out.subarray(raw.length).toString('latin1');
  assert.ok(tail.includes('model_type') && tail.includes('gtcrn') && tail.includes('sample_rate'));
  for (const k of ['conv_cache_shape', 'tra_cache_shape', 'inter_cache_shape', 'n_fft', 'hop_length']) assert.ok(tail.includes(k), k);
});
