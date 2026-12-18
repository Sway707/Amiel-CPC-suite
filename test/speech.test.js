import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { cloudTranscribe, encodeWav, parseDuration, compactSilence, SPEECH_PROVIDERS } from '../src/main/cloudasr.js';
import { CloudAsrQueue, adaptiveMaxSegment, speechPrompt, Listener } from '../src/renderer/control/listen.js';

test('WAV encoding: header and 16-bit samples', () => {
  const w = encodeWav(new Float32Array([0, 1, -1, 0.5]), 16000);
  assert.equal(w.toString('ascii', 0, 4), 'RIFF');
  assert.equal(w.toString('ascii', 8, 12), 'WAVE');
  assert.equal(w.readUInt32LE(24), 16000);
  assert.equal(w.readUInt32LE(40), 8);
  assert.deepEqual([w.readInt16LE(44), w.readInt16LE(46), w.readInt16LE(48)], [0, 32767, -32768]);
});

test('cloud transcription talks to an OpenAI-compatible server (mock)', async () => {
  let seen = null;
  const srv = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('latin1');
      seen = { url: req.url, auth: req.headers.authorization, body };
      if (req.headers.authorization === 'Bearer busy') { res.writeHead(429, { 'content-type': 'application/json', 'retry-after': '3' }); res.end('{"error":{"message":"Rate limit reached. Please try again in 2.5s."}}'); return; }
      if (req.headers.authorization === 'Bearer busy2') { res.writeHead(429, { 'content-type': 'application/json' }); res.end('{"error":{"message":"Rate limit reached for model. Please try again in 1m2.5s."}}'); return; }
      if (req.headers.authorization !== 'Bearer good') { res.writeHead(401, { 'content-type': 'application/json' }); res.end('{"error":{"message":"bad key"}}'); return; }
      res.writeHead(200, { 'content-type': 'application/json', 'x-ratelimit-remaining-requests': '17', 'x-ratelimit-reset-requests': '6.5s' });
      res.end(JSON.stringify({ text: ' യോഹന്നാൻ മൂന്ന് പതിനാറ് ' }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}/v1`;
  try {
    const r = await cloudTranscribe({ url, key: 'good', model: 'whisper-large-v3-turbo', audio: new Float32Array(1600), language: 'ml', prompt: 'യേശു' });
    assert.equal(r.text, 'യോഹന്നാൻ മൂന്ന് പതിനാറ്');
    assert.deepEqual(r.limits, { remaining: 17, resetSec: 6.5 });
    assert.equal(seen.url, '/v1/audio/transcriptions');
    assert.match(seen.body, /name="model"\r\n\r\nwhisper-large-v3-turbo/);
    assert.match(seen.body, /name="language"\r\n\r\nml/);
    assert.match(seen.body, /filename="speech.wav"/);
    assert.match(seen.body, /RIFF/);
    // translation goes to the translations endpoint with the full (non-turbo) model
    await cloudTranscribe({ url, key: 'good', model: 'whisper-large-v3-turbo', audio: new Float32Array(1600), language: 'ml', task: 'translate' });
    assert.equal(seen.url, '/v1/audio/translations');
    assert.match(seen.body, /name="model"\r\n\r\nwhisper-large-v3\r\n/);
    await assert.rejects(cloudTranscribe({ url, key: 'bad', model: 'm', audio: new Float32Array(10) }), /not accepted/);
    await assert.rejects(cloudTranscribe({ url: 'https://api.groq.com/openai/v1', key: '', audio: new Float32Array(10) }), /Groq API key/);
    // "too many requests": the wait asked for is passed on (header first, else the message)
    await assert.rejects(cloudTranscribe({ url, key: 'busy', model: 'm', audio: new Float32Array(10) }), (e) => e.status === 429 && e.retryAfter === 3);
    await assert.rejects(cloudTranscribe({ url, key: 'busy2', model: 'm', audio: new Float32Array(10) }), (e) => e.status === 429 && e.retryAfter === 62.5);
  } finally { srv.close(); }
});

const tick = (ms) => new Promise((r) => setTimeout(r, ms));

test('cloud queue merges quick phrases, respects the rate limit, and falls back', async () => {
  const sent = [], results = [], local = [];
  let fail = false;
  const q = new CloudAsrQueue(async (audio) => { sent.push(audio.length); if (fail) throw Object.assign(new Error('offline'), { status: 0 }); await tick(5); return { text: `t${audio.length}`, ms: 5 }; },
    (m) => results.push(m.text), { minInterval: 60, fallback: (a) => local.push(a.length) });
  q.push(new Float32Array(100), { task: 'transcribe' });
  q.push(new Float32Array(200), { task: 'transcribe' }); // waits: merged with the next one
  q.push(new Float32Array(300), { task: 'transcribe' });
  await tick(200);
  assert.deepEqual(sent, [100, 500]);
  assert.deepEqual(results, ['t100', 't500']);
  fail = true;
  q.base = q.interval = 0;
  q.push(new Float32Array(50), { task: 'transcribe' });
  await tick(30);
  q.push(new Float32Array(60), { task: 'transcribe' });
  await tick(30);
  assert.deepEqual(local, [50, 60], 'failed phrases go to the built-in model');
  q.push(new Float32Array(70), { task: 'transcribe' });
  await tick(20);
  assert.deepEqual(local, [50, 60, 70]);
  assert.equal(sent.length, 4, 'after two failures the cloud is paused and not retried immediately');
});

test('phrase length adapts to recogniser speed', () => {
  assert.equal(adaptiveMaxSegment(0, { cloud: true }), 4.5);
  assert.equal(adaptiveMaxSegment(0.4, { cloud: true }), 4.5); // fast cloud: short phrases stay
  assert.ok(adaptiveMaxSegment(3, { cloud: true }) > 6, 'weak WiFi: longer phrases so the queue keeps up');
  assert.equal(adaptiveMaxSegment(9, { cloud: true }), 10);
  assert.equal(adaptiveMaxSegment(0.4), 4);   // fast GPU
  assert.ok(adaptiveMaxSegment(3) > 8);       // slow CPU
  assert.equal(adaptiveMaxSegment(20), 12);
});

test('speech prompt guides spelling with worship words, the song being sung and recent words', () => {
  const p = speechPrompt({ lang: 'ml', lastWords: 'യോഹന്നാൻ മൂന്നാം അദ്ധ്യായം', song: 'ആരാധന', lines: ['യേശു എന്റെ രക്ഷകൻ'] });
  assert.match(p, /യേശു ക്രിസ്തു/);
  assert.match(p, /ആരാധന/);
  assert.match(p, /യേശു എന്റെ രക്ഷകൻ/);
  assert.match(p, /യോഹന്നാൻ മൂന്നാം അദ്ധ്യായം$/);
  assert.ok(p.length <= 200);
  assert.match(speechPrompt({ lang: 'en', lastWords: 'turn to Romans' }), /^Jesus Christ/);
  // auto picks the script of what was just heard
  assert.match(speechPrompt({ lang: 'auto', lastWords: 'യോഹന്നാൻ മൂന്നാം അദ്ധ്യായം' }), /യേശു ക്രിസ്തു/);
  assert.match(speechPrompt({ lang: 'auto', lastWords: 'turn to Romans' }), /^Jesus Christ/);
  // long recent words lose the oldest words first, not the spelling guide
  const long = speechPrompt({ lang: 'en', lastWords: Array.from({ length: 80 }, (_, i) => `word${i}`).join(' ') });
  assert.ok(long.length <= 200);
  assert.ok(long.startsWith('Jesus Christ'));
  assert.match(long, /word79$/);
});

test('after a cloud pause ends the service gets a fresh try', async () => {
  const sent = [], local = [];
  const q = new CloudAsrQueue(async () => { throw Object.assign(new Error('offline'), { status: 0 }); },
    () => {}, { minInterval: 0, fallback: (a) => local.push(a.length) });
  q.failures = 2; q.pausedUntil = Date.now() - 1;
  q.push(new Float32Array(10), { task: 'transcribe' });
  await tick(10);
  assert.equal(q.failures, 1, 'a fresh try counts from zero, so one failure does not pause another 60 s');
  assert.equal(q.pausedUntil, 0);
  assert.deepEqual(local, [10]);
  assert.equal(sent.length, 0);
});

// Feed 128-sample frames (8 ms at 16 kHz) like the audio worklet does.
function feedTone(l, amp, seconds, freq = 300) {
  const n = Math.round((seconds * l.sr) / 128);
  for (let k = 0; k < n; k++) {
    const f = new Float32Array(128);
    for (let i = 0; i < 128; i++) f[i] = Math.sin((2 * Math.PI * freq * (k * 128 + i)) / l.sr) * amp;
    l.onFrame(f);
  }
}

test('quiet speech from a speaker through a laptop mic is caught and lifted to a normal level', () => {
  const got = [];
  const l = new Listener({ onSegment: (a, sr) => got.push({ a, sr }) });
  l.sr = 16000; l.noise = 0.004; l.pause = 0.5; l.reset();
  feedTone(l, 0.0015, 0.5); // room tone alone makes no phrase
  assert.equal(got.length, 0);
  feedTone(l, 0.06, 1.2);   // quiet speech from the speaker (about -24 dBFS)
  feedTone(l, 0.0005, 0.7); // pause ends the phrase
  assert.equal(got.length, 1);
  let peak = 0; for (const x of got[0].a) peak = Math.max(peak, Math.abs(x));
  assert.ok(peak > 0.85 && peak <= 0.91, `phrase lifted to peak ${peak}`);
  assert.equal(got[0].sr, 16000);
  assert.ok(got[0].a.length > 16000 * 1.2, 'whole phrase kept');
});

test('a very quiet phrase is boosted as far as the limit, without clipping', () => {
  const got = [];
  const l = new Listener({ onSegment: (a) => got.push(a) });
  l.sr = 16000; l.noise = 0.003; l.pause = 0.5; l.reset();
  feedTone(l, 0.02, 1.2);
  feedTone(l, 0.0005, 0.7);
  assert.equal(got.length, 1);
  let peak = 0; for (const x of got[0]) peak = Math.max(peak, Math.abs(x));
  assert.ok(peak > 0.25 && peak <= 0.33, `peak ${peak}`); // gain capped at 16×: 0.02 → 0.32
});

test('durations from rate-limit headers and messages', () => {
  assert.equal(parseDuration('2.5'), 2.5);
  assert.equal(parseDuration('7.66s'), 7.66);
  assert.equal(parseDuration('2m59.5s'), 179.5);
  assert.equal(parseDuration('1h2m'), 3720);
  assert.equal(parseDuration('120ms'), 0.12);
  assert.equal(parseDuration(''), null);
  assert.equal(parseDuration('soon'), null);
});

test('cloud queue sends right away, waits when asked, and hands long waits to the built-in model', async () => {
  const sent = [], results = [], local = [], limits = [];
  let busy = 0; // how many next requests answer 429
  let retryAfter = 0.05;
  const q = new CloudAsrQueue(async (audio) => {
    sent.push(audio.length);
    await tick(2);
    if (busy > 0) { busy--; throw Object.assign(new Error('limit'), { status: 429, retryAfter }); }
    return { text: `t${audio.length}`, ms: 2 };
  }, (m) => results.push(m.text), { minInterval: 0, maxWait: 3000, fallback: (a) => local.push(a.length), onLimit: (ms) => limits.push(ms) });
  // no fixed wait: two phrases a little apart both go straight out
  q.push(new Float32Array(10), { task: 'transcribe' });
  await tick(15);
  q.push(new Float32Array(20), { task: 'transcribe' });
  await tick(15);
  assert.deepEqual(sent, [10, 20]);
  // a 429 is not a failure: the phrase waits (merged with the next one) and is sent once allowed
  q.interval = q.base = 0;
  busy = 1;
  q.push(new Float32Array(30), { task: 'transcribe' });
  await tick(10);
  q.push(new Float32Array(40), { task: 'transcribe' });
  assert.equal(local.length, 0, 'short waits stay with the cloud');
  await tick(1100); // the hold is at least 1 s
  assert.deepEqual(sent.slice(2), [30, 70]);
  assert.deepEqual(results, ['t10', 't20', 't70']);
  assert.equal(q.failures, 0);
  assert.equal(limits.length, 1);
  // a long wait (e.g. hourly free limit): phrases go to the built-in model instead of lagging
  busy = 1; retryAfter = 60;
  q.holdUntil = 0; q.interval = 0; // (the short back-off gap after the first 429 is tested above)
  q.push(new Float32Array(50), { task: 'transcribe' });
  await tick(20);
  assert.deepEqual(local, [50]);
  q.push(new Float32Array(60), { task: 'transcribe' });
  await tick(20);
  assert.deepEqual(local, [50, 60]);
  assert.equal(sent.length, 5, 'nothing is sent to the cloud during the long wait');
});

test('long pauses are cut out before audio is sent (less audio billed), speech is kept', () => {
  const sr = 16000, tone = (sec) => Float32Array.from({ length: sr * sec }, (_, i) => Math.sin(i / 5) * 0.3);
  const quiet = (sec) => new Float32Array(sr * sec);
  const a = new Float32Array(sr * 5);
  a.set(tone(1), 0); a.set(quiet(2), sr); a.set(tone(1), sr * 3); a.set(quiet(1), sr * 4);
  const out = compactSilence(a, sr);
  assert.ok(out.length < sr * 2.6 && out.length > sr * 2.3, `kept ${out.length / sr} s`);
  const steady = tone(3);
  assert.equal(compactSilence(steady, sr), steady, 'continuous speech is untouched');
});

test('speech works through Gemini and OpenRouter-style keys too (mock)', async () => {
  const seen = [];
  const srv = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = JSON.parse(Buffer.concat(chunks).toString());
      seen.push({ url: req.url, headers: req.headers, body });
      if (req.url.includes('gone-model')) { res.writeHead(404); res.end('{}'); return; }
      res.writeHead(200, { 'content-type': 'application/json' });
      if (req.url.includes(':generateContent')) {
        res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: ' John 3:16 ' }] } }] }));
      } else res.end(JSON.stringify({ choices: [{ message: { content: ' Psalm 23 ' } }] }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const g = await cloudTranscribe({ ...SPEECH_PROVIDERS.gemini, url: `${base}/v1beta`, model: 'gone-model', fallbackModel: 'flash', key: 'AIzaX', audio: new Float32Array(1600), language: 'ml', prompt: 'യേശു' });
    assert.equal(g.text, 'John 3:16');
    assert.equal(seen[1].url, '/v1beta/models/flash:generateContent', 'falls back when the model name is retired');
    assert.equal(seen[1].headers['x-goog-api-key'], 'AIzaX');
    const parts = seen[1].body.contents[0].parts;
    assert.match(parts[0].text, /Malayalam script/);
    assert.equal(parts[1].inline_data.mime_type, 'audio/wav');
    assert.ok(seen[1].body.generationConfig.maxOutputTokens <= 512, 'short answers only');
    const o = await cloudTranscribe({ ...SPEECH_PROVIDERS.openrouter, url: `${base}/api/v1`, key: 'sk-or-x', audio: new Float32Array(1600), language: 'en' });
    assert.equal(o.text, 'Psalm 23');
    assert.equal(seen[2].url, '/api/v1/chat/completions');
    assert.equal(seen[2].body.messages[0].content[1].type, 'input_audio');
    assert.equal(seen[2].headers.authorization, 'Bearer sk-or-x');
    // a service that cannot translate says so without counting as a failure
    await assert.rejects(cloudTranscribe({ ...SPEECH_PROVIDERS.mistral, url: base, key: 'k', audio: new Float32Array(10), task: 'translate' }), (e) => e.unsupported === true);
  } finally { srv.close(); }
});

test('a translation the service cannot do goes to the built-in model without pausing the cloud', async () => {
  const local = [];
  const q = new CloudAsrQueue(async () => { throw Object.assign(new Error('cannot translate'), { status: 400, unsupported: true }); }, () => {}, { fallback: (a) => local.push(a.length) });
  for (let i = 0; i < 3; i++) { q.push(new Float32Array(10 + i), { task: 'translate' }); await tick(5); }
  assert.deepEqual(local, [10, 11, 12]);
  assert.equal(q.failures, 0);
  assert.equal(q.pausedUntil, 0);
});
