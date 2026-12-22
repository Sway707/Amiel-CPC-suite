// Optional cloud speech recognition. Works with the speech key, or with the AI key when that
// provider can turn audio into text:
//   Groq (Whisper large-v3-turbo, free tier, fastest), OpenAI and Mistral: OpenAI-style /audio/transcriptions
//   Google Gemini: audio sent to a Flash model that is asked only for the words
//   OpenRouter: the same through its chat API (input_audio)
//   any other OpenAI-compatible speech server (e.g. faster-whisper on the church network)
// Claude, DeepSeek and xAI cannot take audio, so with those keys speech stays on this computer.
// Audio of each spoken phrase is sent; long silences are cut out first so less audio is billed.
// The built-in model takes over if the service fails.

export const CLOUD_DEFAULTS = { url: 'https://api.groq.com/openai/v1', model: 'whisper-large-v3-turbo' };
const ISO = { ml: 'ml', en: 'en' };

/** 16 kHz mono float samples to a 16-bit PCM WAV file. */
export function encodeWav(samples, sampleRate = 16000) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24); buf.writeUInt32LE(sampleRate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const s = Math.max(-1, Math.min(1, samples[i])); buf.writeInt16LE(Math.round(s < 0 ? s * 0x8000 : s * 0x7fff), 44 + i * 2); }
  return buf;
}

/** "2.5", "7.66s", "2m59.5s", "1h2m" or "120ms" → seconds (Groq and OpenAI style durations). */
export function parseDuration(v) {
  if (v == null || v === '') return null;
  const t = String(v).trim();
  if (/^\d+(\.\d+)?$/.test(t)) return +t;
  let sec = 0, hit = false;
  for (const [, n, u] of t.matchAll(/(\d+(?:\.\d+)?)\s*(ms|h|m|s)/g)) { hit = true; sec += +n * { ms: 0.001, h: 3600, m: 60, s: 1 }[u]; }
  return hit ? sec : null;
}

/** How long the service asks us to wait, from the Retry-After header or a "try again in 2.5s" message. */
function retryAfterSec(headers, msg) {
  const h = parseDuration(headers.get('retry-after'));
  if (h != null) return h;
  const m = /try again in ([\dhms.]+)/i.exec(msg || '');
  return m ? parseDuration(m[1]) : null;
}

/** Speech settings for each AI provider whose key can also do speech. */
export const SPEECH_PROVIDERS = {
  groq: { kind: 'openai', label: 'Groq', url: 'https://api.groq.com/openai/v1', model: 'whisper-large-v3-turbo', translateModel: 'whisper-large-v3' },
  openai: { kind: 'openai', label: 'OpenAI', url: 'https://api.openai.com/v1', model: 'gpt-4o-mini-transcribe', translateModel: 'whisper-1' },
  mistral: { kind: 'openai', label: 'Mistral', url: 'https://api.mistral.ai/v1', model: 'voxtral-mini-latest', translateModel: '' },
  gemini: { kind: 'gemini', label: 'Gemini', url: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-flash-latest', fallbackModel: 'gemini-2.5-flash' },
  openrouter: { kind: 'chat-audio', label: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: 'google/gemini-2.5-flash' },
};

/**
 * Shorten pauses inside a phrase to 0.2 s (speech is kept whole): services bill by audio length
 * (or audio tokens), and a preacher's pauses can be a third of a phrase.
 */
export function compactSilence(samples, sampleRate = 16000) {
  const frame = Math.round(sampleRate * 0.02), keepQuiet = 10; // 20 ms frames, keep up to 0.2 s of each pause
  const n = Math.floor(samples.length / frame);
  if (n < 20) return samples;
  const rms = new Float32Array(n);
  let peak = 0;
  for (let f = 0; f < n; f++) {
    let sum = 0;
    for (let i = f * frame; i < (f + 1) * frame; i++) sum += samples[i] * samples[i];
    rms[f] = Math.sqrt(sum / frame); peak = Math.max(peak, rms[f]);
  }
  const floor = Math.max(0.004, peak * 0.08);
  const out = new Float32Array(samples.length);
  let o = 0, quiet = 0;
  for (let f = 0; f < n; f++) {
    quiet = rms[f] > floor ? 0 : quiet + 1;
    if (quiet > keepQuiet) continue;
    out.set(samples.subarray(f * frame, (f + 1) * frame), o); o += frame;
  }
  out.set(samples.subarray(n * frame), o); o += samples.length - n * frame;
  return o < samples.length * 0.97 ? out.slice(0, o) : samples;
}

const LANG_NAME = { ml: 'Malayalam', en: 'English' };
const ASK = (language, task, prompt) => [
  task === 'translate' ? 'Translate this church sermon audio into English.' : `Transcribe this church sermon audio word for word${LANG_NAME[language] ? ` in ${LANG_NAME[language]} script` : ''}.`,
  'The speaker may talk fast, with a Malayalam or Indian English accent, and the sound may come from a church loudspeaker. Write every word you hear; do not summarize or skip parts.',
  'Write Bible references as said (e.g. John 3:16). Reply with only the words, nothing else. If there is no speech, reply with nothing.',
  prompt ? `Earlier words, for spelling: ${prompt.slice(-160)}` : '',
].filter(Boolean).join(' ');

async function fail(r, label = 'Speech service') {
  let msg = `${r.status}`;
  try { const j = await r.json(); msg = (Array.isArray(j) ? j[0] : j)?.error?.message || j.message || j.detail || msg; } catch { /* not JSON */ }
  const e = new Error(r.status === 401 || r.status === 403 ? 'The speech API key was not accepted' : r.status === 429 ? `${label} limit reached: ${msg}` : `${label} error: ${String(msg).slice(0, 200)}`);
  e.status = r.status;
  e.retryAfter = retryAfterSec(r.headers, msg);
  throw e;
}

export async function cloudTranscribe({ kind = 'openai', url, key, model, translateModel, fallbackModel, label, audio, sampleRate = 16000, language, prompt, task = 'transcribe', timeout = 15000 }) {
  if (!key && /groq\.com/.test(url || CLOUD_DEFAULTS.url)) throw new Error('Add your free Groq API key in Settings → Speech & AI');
  const base = (url || CLOUD_DEFAULTS.url).replace(/\/+$/, '');
  const samples = compactSilence(audio instanceof Float32Array ? audio : new Float32Array(audio), sampleRate);
  const wav = encodeWav(samples, sampleRate);
  const started = Date.now();
  const signal = AbortSignal.timeout(timeout);

  if (kind === 'gemini') {
    const send = (m) => fetch(`${base}/models/${m}:generateContent`, {
      method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: ASK(language, task, prompt) }, { inline_data: { mime_type: 'audio/wav', data: wav.toString('base64') } }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 512 },
      }),
    });
    let r = await send(model);
    if (r.status === 404 && fallbackModel) r = await send(fallbackModel);
    if (!r.ok) await fail(r, label || 'Gemini');
    const j = await r.json();
    const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    return { text: text.trim(), ms: Date.now() - started, limits: null };
  }

  if (kind === 'chat-audio') {
    const r = await fetch(`${base}/chat/completions`, {
      method: 'POST', signal, headers: { 'content-type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, temperature: 0, max_tokens: 512, messages: [{ role: 'user', content: [{ type: 'text', text: ASK(language, task, prompt) }, { type: 'input_audio', input_audio: { data: wav.toString('base64'), format: 'wav' } }] }] }),
    });
    if (!r.ok) await fail(r, label);
    const j = await r.json();
    return { text: String(j.choices?.[0]?.message?.content || '').trim(), ms: Date.now() - started, limits: null };
  }

  // OpenAI-style speech endpoint (Groq, OpenAI, Mistral, self-hosted whisper servers)
  if (task === 'translate' && translateModel === '') throw Object.assign(new Error(`${label || 'This service'} cannot translate speech`), { status: 400, unsupported: true });
  const form = new FormData();
  form.append('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav');
  // translation to English needs the full (non-turbo) Whisper model
  form.append('model', task === 'translate' ? translateModel || (/turbo/.test(model || '') ? model.replace(/-turbo$/, '') : model || CLOUD_DEFAULTS.model) : model || CLOUD_DEFAULTS.model);
  form.append('response_format', 'json');
  form.append('temperature', '0');
  if (task !== 'translate' && ISO[language]) form.append('language', ISO[language]);
  if (prompt) form.append('prompt', prompt.slice(-200)); // a short hint is enough; prompts count as tokens on some services
  const r = await fetch(`${base}/audio/${task === 'translate' ? 'translations' : 'transcriptions'}`, {
    method: 'POST', body: form, headers: key ? { Authorization: `Bearer ${key}` } : {}, signal,
  });
  if (!r.ok) await fail(r, label);
  const j = await r.json();
  // remaining requests before the limit resets, when the service says (Groq/OpenAI-style headers)
  const rem = r.headers.get('x-ratelimit-remaining-requests');
  const limits = rem == null ? null : { remaining: +rem, resetSec: parseDuration(r.headers.get('x-ratelimit-reset-requests')) };
  return { text: String(j.text || '').trim(), ms: Date.now() - started, limits };
}
