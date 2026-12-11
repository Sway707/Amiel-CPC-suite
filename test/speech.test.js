import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { cloudTranscribe, encodeWav } from '../src/main/cloudasr.js';
import { CloudAsrQueue, adaptiveMaxSegment } from '../src/renderer/control/listen.js';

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
      if (req.headers.authorization !== 'Bearer good') { res.writeHead(401, { 'content-type': 'application/json' }); res.end('{"error":{"message":"bad key"}}'); return; }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ text: ' യോഹന്നാൻ മൂന്ന് പതിനാറ് ' }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}/v1`;
  try {
    const r = await cloudTranscribe({ url, key: 'good', model: 'whisper-large-v3-turbo', audio: new Float32Array(1600), language: 'ml', prompt: 'യേശു' });
    assert.equal(r.text, 'യോഹന്നാൻ മൂന്ന് പതിനാറ്');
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
  q.minInterval = 0;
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
  assert.equal(adaptiveMaxSegment(0, { cloud: true }), 6);
  assert.equal(adaptiveMaxSegment(0.4), 4);   // fast GPU
  assert.ok(adaptiveMaxSegment(3) > 8);       // slow CPU
  assert.equal(adaptiveMaxSegment(20), 12);
});
