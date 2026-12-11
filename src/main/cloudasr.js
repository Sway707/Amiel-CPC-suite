// Optional cloud speech recognition through any OpenAI-compatible transcription API.
// Default: Groq's free tier running Whisper large-v3-turbo — far better at Malayalam than the
// small built-in model and typically answers in well under a second. Needs a free API key.
// Audio of each spoken phrase is sent to that service; the built-in model takes over if it fails.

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

export async function cloudTranscribe({ url, key, model, audio, sampleRate = 16000, language, prompt, task = 'transcribe', timeout = 15000 }) {
  if (!key && /groq\.com/.test(url || CLOUD_DEFAULTS.url)) throw new Error('Add your free Groq API key in Settings → Speech');
  const base = (url || CLOUD_DEFAULTS.url).replace(/\/+$/, '');
  const samples = audio instanceof Float32Array ? audio : new Float32Array(audio);
  const form = new FormData();
  form.append('file', new Blob([encodeWav(samples, sampleRate)], { type: 'audio/wav' }), 'speech.wav');
  // translation to English needs the full large-v3 model on Groq
  form.append('model', task === 'translate' && /turbo/.test(model || '') ? (model || '').replace(/-turbo$/, '') : model || CLOUD_DEFAULTS.model);
  form.append('response_format', 'json');
  form.append('temperature', '0');
  if (task !== 'translate' && ISO[language]) form.append('language', ISO[language]);
  if (prompt) form.append('prompt', prompt.slice(-600));
  const started = Date.now();
  const r = await fetch(`${base}/audio/${task === 'translate' ? 'translations' : 'transcriptions'}`, {
    method: 'POST', body: form, headers: key ? { Authorization: `Bearer ${key}` } : {}, signal: AbortSignal.timeout(timeout),
  });
  if (!r.ok) {
    let msg = `${r.status}`;
    try { const j = await r.json(); msg = j.error?.message || j.message || msg; } catch { /* not JSON */ }
    const e = new Error(r.status === 401 ? 'The speech API key was not accepted' : r.status === 429 ? `Speech service limit reached: ${msg}` : `Speech service error: ${msg}`);
    e.status = r.status;
    throw e;
  }
  const j = await r.json();
  return { text: String(j.text || '').trim(), ms: Date.now() - started };
}
