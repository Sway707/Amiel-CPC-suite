import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { detectProvider, extractJson, aiSlides, aiTranslateLines, aiSermonNotes, aiTest, listModels, compactTranscript, aiCleanLyrics } from '../src/main/ai.js';

test('the service is recognised from the key', () => {
  assert.equal(detectProvider('sk-ant-api03-x'), 'anthropic');
  assert.equal(detectProvider('sk-proj-abc'), 'openai');
  assert.equal(detectProvider('AIzaSyX'), 'gemini');
  assert.equal(detectProvider('gsk_abc'), 'groq');
  assert.equal(detectProvider('sk-or-v1-abc'), 'openrouter');
  assert.equal(detectProvider('xai-abc'), 'xai');
  assert.equal(detectProvider('abc'), '');
});

test('JSON is found even when the model wraps it', () => {
  assert.deepEqual(extractJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('Here you go: {"lines":["x"]} Hope it helps!'), { lines: ['x'] });
  assert.throws(() => extractJson('no json'), /expected format/);
});

function mockServer(handler) {
  const seen = [];
  const srv = http.createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      const body = b ? JSON.parse(b) : null;
      seen.push({ url: req.url, auth: req.headers.authorization, body });
      const out = handler(req, body, seen.length);
      res.writeHead(out.status || 200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(out.json));
    });
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, seen, base: `http://127.0.0.1:${srv.address().port}/v1` })));
}
const reply = (content) => ({ json: { choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }] } });

test('OpenAI-compatible services: slides, translation, notes, model choice', async () => {
  const { srv, seen, base } = await mockServer((req, body) => {
    if (req.url === '/v1/models') return { json: { data: [{ id: 'text-embedding-3-small' }, { id: 'whisper-1' }, { id: 'gpt-4.1-mini' }, { id: 'gpt-5-mini' }] } };
    const sys = body.messages[0].content;
    if (/projector slides/.test(sys)) return reply('```json\n{"slides":[{"type":"verse","title":"","reference":"John 3:16"},{"type":"weird","title":"Hello"}]}\n```');
    if (/translate/.test(sys)) return reply('{"lines":["Jesus is my shepherd"]}');
    return reply('## Summary\nGood sermon.');
  });
  try {
    const cfg = { provider: 'openai', key: 'sk-test', baseUrl: base };
    const slides = await aiSlides({ cfg, notes: 'notes', language: 'ml' });
    assert.equal(slides.length, 2);
    assert.equal(slides[0].reference, 'John 3:16');
    assert.equal(slides[1].type, 'text', 'unknown slide types are made safe');
    const call = seen.find((x) => x.url === '/v1/chat/completions');
    assert.equal(call.auth, 'Bearer sk-test');
    assert.equal(call.body.model, 'gpt-5-mini', 'picked the preferred model the service offers');
    assert.deepEqual(call.body.response_format, { type: 'json_object' });
    assert.match(call.body.messages[0].content, /JSON Schema/);
    assert.deepEqual(await aiTranslateLines({ cfg, lines: ['യഹോവ എന്റെ ഇടയൻ', 'extra'], to: 'en' }), ['Jesus is my shepherd', '']);
    assert.match(await aiSermonNotes({ cfg, transcript: 't' }), /Summary/);
    assert.deepEqual(await listModels(cfg), ['gpt-4.1-mini', 'gpt-5-mini']);
    const t = await aiTest({ ...cfg, model: 'my-model' });
    assert.equal(t.model, 'my-model');
  } finally { srv.close(); }
});

test('servers without JSON mode are retried plainly; errors are explained', async () => {
  const { srv, seen, base } = await mockServer((req, body, n) => {
    if (body?.response_format) return { status: 400, json: { error: { message: 'response_format is not supported' } } };
    if (body?.model === 'bad') return { status: 401, json: { error: { message: 'invalid key' } } };
    return reply('Sure! {"lines":["one"]}');
  });
  try {
    const cfg = { provider: 'ollama', baseUrl: base, model: 'llama3' };
    assert.deepEqual(await aiTranslateLines({ cfg, lines: ['x'] }), ['one']);
    assert.equal(seen.length, 2);
    assert.equal(seen[0].auth, undefined, 'Ollama needs no key');
    await assert.rejects(aiTranslateLines({ cfg: { ...cfg, model: 'bad' }, lines: ['x'] }), /key was rejected/);
    await assert.rejects(aiSlides({ cfg: { provider: 'openai', key: '' }, notes: 'x' }), /Add an AI API key/);
    await assert.rejects(aiSlides({ cfg: { provider: 'custom', key: 'k', baseUrl: 'http://127.0.0.1:1/v1', model: 'm' }, notes: 'x' }), /Could not reach/);
  } finally { srv.close(); }
});

test('Claude requests keep the native format (mock server)', async () => {
  const seen = [];
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => (b += c));
    req.on('end', () => {
      seen.push({ url: req.url, key: req.headers['x-api-key'] || req.headers.authorization, hdrs: Object.keys(req.headers).join(','), beta: req.headers['anthropic-beta'], body: JSON.parse(b) });
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 0 } } });
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
      ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: '{"lines":["Holy"]}' } });
      ev('content_block_stop', { index: 0 });
      ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 5 } });
      ev('message_stop', {});
      res.end();
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const base = `http://127.0.0.1:${srv.address().port}`;
    assert.deepEqual(await aiTranslateLines({ cfg: { provider: 'anthropic', key: 'sk-ant-x', baseUrl: base }, lines: ['വിശുദ്ധൻ'] }), ['Holy']);
    const r = seen[0];
    assert.match(r.url, /\/v1\/messages/);
    assert.match(r.key, /^(Bearer )?sk-ant-x$/);
    assert.equal(r.body.model, 'claude-opus-5-5');
    assert.equal(r.body.fallbacks, 'default');
    assert.match(r.beta, /server-side-fallback/);
    assert.equal(r.body.output_config.format.type, 'json_schema');
    // another Claude model chosen by the church: plain request
    await aiTranslateLines({ cfg: { provider: 'anthropic', key: 'sk-ant-x', baseUrl: base, model: 'claude-sonnet-5-5' }, lines: ['x'] });
    assert.equal(seen[1].body.model, 'claude-sonnet-5-5');
    assert.equal(seen[1].body.fallbacks, undefined);
  } finally { srv.close(); }
});

test('long sermon transcripts are shortened before they are sent (fewer tokens)', () => {
  const en = Array.from({ length: 3000 }, (_, i) => `Um, sentence number ${i} about grace.`).join(' ');
  const c = compactTranscript(en);
  assert.ok(c.length <= 24100 && c.length > 20000, String(c.length));
  assert.ok(c.startsWith('sentence number 0'), 'filler removed, opening kept');
  assert.ok(c.includes('sentence number 2999'), 'ending kept');
  assert.ok(c.includes('[…]'));
  assert.equal(compactTranscript('Amen. Amen. Praise the Lord.'), 'Amen.\nPraise the Lord.', 'repeats dropped');
  const ml = 'യേശു നല്ലവൻ ആകുന്നു. '.repeat(2000);
  assert.ok(compactTranscript(ml).length <= 12100, 'Malayalam gets a smaller budget');
});

test('AI tidy keeps only the sung words', async () => {
  const { srv, seen, base } = await mockServer((req) => (req.url.endsWith('/models') ? { json: { data: [{ id: 'gpt-4o-mini' }] } } : reply('{"title":"Way Maker","lyrics":"Verse 1\\nYou are here\\n\\nChorus\\nWay maker"}')));
  try {
    const r = await aiCleanLyrics({ cfg: { provider: 'openai', key: 'sk-test', baseUrl: base, model: 'gpt-4o-mini' }, text: 'Artist: Sinach\nYou are here\nWay maker\nShare on Facebook' });
    assert.deepEqual(r, { title: 'Way Maker', text: 'Verse 1\nYou are here\n\nChorus\nWay maker' });
    const sent = seen.find((x) => x.body)?.body;
    assert.match(JSON.stringify(sent.messages), /only the words that are sung/);
    assert.ok(sent.max_tokens <= 6000 || sent.max_completion_tokens <= 6000);
  } finally { srv.close(); }
});

test('AI Manglish: Malayalam lines become English-letter Manglish under the original line', async () => {
  const { srv, seen, base } = await mockServer((req, body) => reply('{"lines":["Yeshuve ninte sneham","enthu valiyathu"]}'));
  try {
    const cfg = { provider: 'openai', key: 'sk-test', baseUrl: base };
    const out = await aiTranslateLines({ cfg, lines: ['യേശുവേ നിന്റെ സ്നേഹം', 'എന്തു വലിയത്', 'extra'], to: 'manglish' });
    assert.deepEqual(out, ['Yeshuve ninte sneham', 'enthu valiyathu', '']);
    const body = seen.find((x) => /chat\/completions/.test(x.url)).body;
    assert.match(body.messages[0].content, /Manglish/);
    assert.match(body.messages[0].content, /Do not translate the meaning/);
    assert.match(body.messages[1].content, /Manglish \(Malayalam in English letters\)/);
    assert.ok(!/Translate into English/.test(body.messages[1].content));
    assert.deepEqual(body.response_format, { type: 'json_object' });
  } finally { srv.close(); }
});
