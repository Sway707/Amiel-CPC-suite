// Optional AI features (slide design, sermon summaries, song translation).
// Works with an API key from any of these services; everything else in the app works offline without it.
//   Anthropic Claude (native API), and through the OpenAI-compatible chat API: OpenAI, Google Gemini,
//   Groq, OpenRouter, Mistral, DeepSeek, xAI Grok, Ollama on this computer, or any other compatible server.
import Anthropic from '@anthropic-ai/sdk';

const CLAUDE_MODEL = 'claude-opus-5-5';

// prefer: tried in order when no model is chosen; if none is offered by the service, the first
// chat model it lists is used. Model names change often, so the list from the service wins.
export const AI_PROVIDERS = {
  anthropic: { label: 'Anthropic Claude', keyUrl: 'https://console.anthropic.com/settings/keys', keyHint: 'sk-ant-…', native: true },
  openai: { label: 'OpenAI (ChatGPT)', base: 'https://api.openai.com/v1', keyUrl: 'https://platform.openai.com/api-keys', keyHint: 'sk-…', prefer: ['gpt-5-mini', 'gpt-5', 'gpt-4.1-mini', 'gpt-4o-mini'] },
  gemini: { label: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai', keyUrl: 'https://aistudio.google.com/apikey', keyHint: 'AIza…', prefer: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'] },
  groq: { label: 'Groq', base: 'https://api.groq.com/openai/v1', keyUrl: 'https://console.groq.com/keys', keyHint: 'gsk_…', prefer: ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b'] },
  openrouter: { label: 'OpenRouter (many models)', base: 'https://openrouter.ai/api/v1', keyUrl: 'https://openrouter.ai/keys', keyHint: 'sk-or-…', prefer: ['openrouter/auto'] },
  mistral: { label: 'Mistral', base: 'https://api.mistral.ai/v1', keyUrl: 'https://console.mistral.ai/api-keys', keyHint: '', prefer: ['mistral-large-latest', 'mistral-medium-latest', 'mistral-small-latest'] },
  deepseek: { label: 'DeepSeek', base: 'https://api.deepseek.com/v1', keyUrl: 'https://platform.deepseek.com/api_keys', keyHint: 'sk-…', prefer: ['deepseek-chat'] },
  xai: { label: 'xAI Grok', base: 'https://api.x.ai/v1', keyUrl: 'https://console.x.ai', keyHint: 'xai-…', prefer: ['grok-4', 'grok-3', 'grok-3-mini'] },
  ollama: { label: 'Ollama (runs on this computer, no key)', base: 'http://localhost:11434/v1', keyUrl: 'https://ollama.com/download', keyHint: 'no key needed', prefer: [] },
  custom: { label: 'Other OpenAI-compatible server', base: '', keyHint: '', prefer: [] },
};

/** Guess the service from the shape of a pasted key. */
export function detectProvider(key) {
  const k = String(key || '').trim();
  if (/^sk-ant-/.test(k)) return 'anthropic';
  if (/^sk-or-/.test(k)) return 'openrouter';
  if (/^AIza/.test(k)) return 'gemini';
  if (/^gsk_/.test(k)) return 'groq';
  if (/^xai-/.test(k)) return 'xai';
  if (/^sk-/.test(k)) return 'openai';
  return '';
}

/** cfg: {provider, key, model, baseUrl} */
function resolve(cfg = {}) {
  const provider = AI_PROVIDERS[cfg.provider] ? cfg.provider : detectProvider(cfg.key) || 'anthropic';
  const p = AI_PROVIDERS[provider];
  const base = String(cfg.baseUrl || p.base || '').trim().replace(/\/+$/, '');
  if (!cfg.key && provider !== 'ollama' && provider !== 'custom') throw new Error('Add an AI API key in Settings → Speech & AI to use this feature.');
  if (!p.native && !base) throw new Error('Enter the server address in Settings → Speech & AI.');
  return { provider, p, base, key: String(cfg.key || '').trim(), model: String(cfg.model || '').trim() };
}

const friendly = (status, msg) => {
  if (status === 401 || status === 403) return new Error('The AI API key was rejected. Check it in Settings → Speech & AI.');
  if (status === 429) return new Error('The AI service is busy or the free limit was reached. Try again in a minute.');
  if (status === 404) return new Error(`The AI model was not found (${msg}). Choose another model in Settings → Speech & AI.`);
  return new Error(`AI service error ${status || ''}: ${msg}`.trim());
};

// ---------------------------------------------------------------------------------- OpenAI-compatible
const modelCache = new Map();

export async function listModels(cfg) {
  const r = resolve(cfg);
  if (r.p.native) {
    const page = await new Anthropic({ apiKey: r.key, ...(r.base ? { baseURL: r.base } : {}) }).models.list({ limit: 100 }).catch((e) => { throw describeAnthropic(e); });
    return page.data.map((m) => m.id);
  }
  const res = await fetch(`${r.base}/models`, { headers: r.key ? { Authorization: `Bearer ${r.key}` } : {}, signal: AbortSignal.timeout(15000) })
    .catch((e) => { throw new Error(`Could not reach ${r.base} (${e.cause?.code || e.message}).`); });
  if (!res.ok) throw friendly(res.status, await res.text().catch(() => ''));
  const j = await res.json();
  const ids = (j.data || j.models || []).map((m) => String(m.id || m.name || '').replace(/^models\//, '')).filter(Boolean);
  // only models that can chat
  return ids.filter((id) => !/embed|whisper|tts|dall-e|image|audio|realtime|moderation|transcribe|rerank|guard|vision-preview|search|computer-use|aqa|imagen|veo/i.test(id));
}

async function pickModel(r) {
  if (r.model) return r.model;
  const key = `${r.provider}|${r.base}`;
  if (modelCache.has(key)) return modelCache.get(key);
  let chosen = r.p.prefer?.[0] || '';
  try {
    const ids = await listModels({ provider: r.provider, key: r.key, baseUrl: r.base });
    chosen = r.p.prefer.find((m) => ids.includes(m)) || ids[0] || chosen;
  } catch { /* use the first preference */ }
  if (!chosen) throw new Error('Choose a model in Settings → Speech & AI.');
  modelCache.set(key, chosen);
  return chosen;
}

/** Pull the first JSON object out of a reply (some models wrap it in ``` fences or add a sentence). */
export function extractJson(text) {
  const t = String(text || '').replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '');
  try { return JSON.parse(t); } catch { /* look inside */ }
  const start = t.indexOf('{');
  for (let end = t.lastIndexOf('}'); start >= 0 && end > start; end = t.lastIndexOf('}', end - 1)) {
    try { return JSON.parse(t.slice(start, end + 1)); } catch { /* shorter */ }
  }
  throw new Error('The AI reply was not in the expected format. Try again, or choose a stronger model.');
}

async function chatCompat(r, { system, user, schema, maxTokens }) {
  const model = await pickModel(r);
  const sys = schema ? `${system}\n\nReply with only a JSON object (no other text) that matches this JSON Schema:\n${JSON.stringify(schema)}` : system;
  const body = { model, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], max_tokens: maxTokens };
  if (schema) body.response_format = { type: 'json_object' };
  const call = async (b) => fetch(`${r.base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(r.key ? { Authorization: `Bearer ${r.key}` } : {}), ...(r.provider === 'openrouter' ? { 'X-Title': 'Deepam Suite' } : {}) },
    body: JSON.stringify(b),
    signal: AbortSignal.timeout(180000),
  }).catch((e) => { throw new Error(`Could not reach the AI service (${e.cause?.code || e.message}). Check the internet connection.`); });
  let res = await call(body);
  if (res.status === 400) {
    // some servers do not know response_format or max_tokens: retry with the plainest request
    const msg = await res.text().catch(() => '');
    if (/response_format|max_tokens|json/i.test(msg)) { const { response_format: _a, max_tokens: _b, ...plain } = body; res = await call({ ...plain, max_completion_tokens: maxTokens }); if (res.status === 400) res = await call(plain); }
    else throw friendly(400, msg.slice(0, 300));
  }
  if (!res.ok) throw friendly(res.status, (await res.text().catch(() => '')).slice(0, 300));
  const j = await res.json();
  const choice = j.choices?.[0];
  const text = typeof choice?.message?.content === 'string' ? choice.message.content : (choice?.message?.content || []).map((c) => c.text || '').join('');
  if (!text && choice?.finish_reason === 'content_filter') throw new Error('The AI declined this request.');
  return schema ? extractJson(text) : text.trim();
}

// ---------------------------------------------------------------------------------- Anthropic
function describeAnthropic(e) {
  if (e instanceof Anthropic.AuthenticationError) return new Error('The Anthropic API key was rejected. Check it in Settings → Speech & AI.');
  if (e instanceof Anthropic.RateLimitError) return new Error('The AI service is busy (rate limited). Try again in a minute.');
  if (e instanceof Anthropic.APIConnectionError) return new Error('Could not reach the AI service. Check the internet connection.');
  if (e instanceof Anthropic.APIError) return new Error(`AI service error ${e.status}: ${e.message}`);
  return e;
}

function claudeText(msg) {
  if (msg.stop_reason === 'refusal') throw new Error('The AI declined this request.');
  return msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
}

async function chatClaude(r, { system, user, schema, maxTokens, effort }) {
  const model = r.model || CLAUDE_MODEL;
  const isDefault = model === CLAUDE_MODEL;
  const params = {
    model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: user }],
    output_config: { ...(isDefault ? { effort } : {}), ...(schema ? { format: { type: 'json_schema', schema } } : {}) },
  };
  if (!Object.keys(params.output_config).length) delete params.output_config;
  const client = new Anthropic({ apiKey: r.key, ...(r.base ? { baseURL: r.base } : {}) });
  try {
    const stream = isDefault
      ? client.beta.messages.stream({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      : client.messages.stream(params);
    const text = claudeText(await stream.finalMessage());
    return schema ? extractJson(text) : text;
  } catch (e) { throw describeAnthropic(e); }
}

/** One request to whichever service is set up. Returns text, or the parsed object when a schema is given. */
export async function aiChat(cfg, req) {
  const r = resolve(cfg);
  return r.p.native ? chatClaude(r, req) : chatCompat(r, req);
}

export async function aiTest(cfg) {
  const started = Date.now();
  const r = resolve(cfg);
  const out = await aiChat(cfg, { system: 'You are a connection test.', user: 'Reply with the single word OK.', maxTokens: 400, effort: 'low' });
  return { ok: true, reply: String(out).slice(0, 40), ms: Date.now() - started, provider: r.provider, model: r.p.native ? r.model || CLAUDE_MODEL : await pickModel(r) };
}

// ---------------------------------------------------------------------------------- features
const SLIDES_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['slides'],
  properties: {
    slides: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['type', 'title', 'subtitle', 'body', 'items', 'attribution', 'reference'],
        properties: {
          type: { type: 'string', enum: ['title', 'bullets', 'quote', 'verse', 'text'] },
          title: { type: 'string' },
          subtitle: { type: 'string' },
          body: { type: 'string' },
          items: { type: 'array', items: { type: 'string' } },
          attribution: { type: 'string' },
          reference: { type: 'string', description: 'For type=verse: an English reference such as "John 3:16-17". Empty otherwise.' },
        },
      },
    },
  },
};

const SLIDE_TYPES = new Set(['title', 'bullets', 'quote', 'verse', 'text']);
function cleanSlides(list) {
  return (Array.isArray(list) ? list : []).map((s) => ({
    type: SLIDE_TYPES.has(s?.type) ? s.type : 'text',
    title: String(s?.title || ''), subtitle: String(s?.subtitle || ''), body: String(s?.body || ''),
    items: Array.isArray(s?.items) ? s.items.map(String) : [], attribution: String(s?.attribution || ''), reference: String(s?.reference || ''),
  }));
}

/**
 * Make a long transcript cheaper to send: drop filler words and repeated phrases (speech
 * recognition repeats itself), squeeze spaces, and if it is still too long keep the opening,
 * the ending and evenly spaced parts of the middle. Malayalam script costs several times more
 * tokens per character than English, so it gets a smaller budget.
 */
export function compactTranscript(text, maxChars) {
  const ml = /[\u0D00-\u0D7F]/.test(text || '');
  const limit = maxChars || (ml ? 12000 : 24000);
  const parts = String(text || '')
    .replace(/\b(um+|uh+|erm+|hmm+|ah+)\b[,.]?\s*/gi, '')
    .split(/\n+|(?<=[.!?।])\s+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const kept = [];
  for (const p of parts) if (p !== kept[kept.length - 1] && p.length > 1) kept.push(p);
  let out = kept.join('\n');
  if (out.length <= limit) return out;
  // keep the start and end whole, sample the middle
  const head = out.slice(0, limit * 0.3), tail = out.slice(-limit * 0.25);
  const mid = out.slice(head.length, out.length - tail.length);
  const pieces = 6, each = Math.floor((limit * 0.45) / pieces), step = mid.length / pieces;
  const sampled = Array.from({ length: pieces }, (_, i) => mid.slice(Math.floor(i * step), Math.floor(i * step) + each).trim());
  return [head.trim(), ...sampled, tail.trim()].join('\n[…]\n');
}

/** Sermon notes -> designed slide list. language: 'en' | 'ml' | 'both' */
export async function aiSlides({ cfg, notes, language = 'en', style = '' }) {
  const lang = language === 'ml' ? 'Malayalam (മലയാളം, Unicode script)' : language === 'both' ? 'English, with Malayalam (Unicode script) given as the subtitle of each title slide and alongside key points' : 'English';
  const out = await aiChat(cfg, {
    maxTokens: 8000, effort: 'low', schema: SLIDES_SCHEMA,
    system: 'You turn a pastor\'s sermon notes into clear projector slides for a church service. Keep every slide short enough to read from the back of a room: at most 4 bullets of a few words each, titles under 8 words. Keep the preacher\'s own wording and order. Put each scripture reference on its own slide of type "verse" with the reference in the "reference" field and nothing else (the app fills in the verse text). Use "quote" for memorable lines. Fill unused fields with empty strings or empty arrays.',
    user: `Slide language: ${lang}.${style ? ` Style notes: ${style}.` : ''}\n\nSermon notes:\n${String(notes || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 20000)}`,
  });
  return cleanSlides(out.slides);
}

/** Live transcript -> congregation notes (summary, key points, scriptures, reflection questions). */
export async function aiSermonNotes({ cfg, transcript, title = '', language = 'en', scriptures = [] }) {
  const lang = language === 'ml' ? 'Malayalam (Unicode script)' : language === 'both' ? 'English followed by a Malayalam (Unicode script) version' : 'English';
  return aiChat(cfg, {
    maxTokens: 6000, effort: 'low',
    system: 'You write sermon notes for church members to read after the service. Be faithful to what the preacher actually said; do not add doctrine or points they did not make. Use short Markdown sections: "Summary" (3-5 sentences), "Key points" (bullets), "Scriptures" (the references read), "Reflect" (3 questions for personal or small-group reflection), "This week" (one practical step). The transcript is machine speech recognition and may contain errors: silently correct obvious ones.',
    user: `Write the notes in ${lang}.\nSermon title: ${title || '(untitled)'}\nScriptures shown during the service: ${scriptures.join('; ') || 'none'}\n\nTranscript (machine transcript, shortened; […] marks skipped parts):\n${compactTranscript(transcript)}`,
  });
}

/** Translate song lyrics between Malayalam and English, or write Malayalam lines in Manglish (English letters),
 *  keeping line structure for parallel display under the original line.
 *  `to`: 'en' | 'ml' | 'manglish' */
export async function aiTranslateLines({ cfg, lines, to = 'en' }) {
  const manglish = to === 'manglish';
  const out = await aiChat(cfg, {
    // room for the translated lines and little else (Malayalam needs more tokens per word)
    maxTokens: Math.min(8000, 800 + lines.join('').length * 4), effort: 'low',
    schema: { type: 'object', additionalProperties: false, required: ['lines'], properties: { lines: { type: 'array', items: { type: 'string' } } } },
    system: manglish
      ? 'You write Christian worship song lyrics in Manglish for display under the original Malayalam line on a projector. Manglish is Malayalam written with English letters the way Malayalam Christians write songs in church and on WhatsApp (for example "Yeshuve ninte sneham enthu valiyathu"). Do not translate the meaning into English and do not use Malayalam script. Spell the words simply and the way they are sung, with common readable spelling, no diacritics. Return exactly one Manglish line per input line, natural and singable.'
      : 'You translate Christian worship song lyrics for display under the original line on a projector. Return exactly one translated line per input line, natural and singable, keeping the meaning.',
    user: `${manglish ? 'Write these lines in Manglish (Malayalam in English letters), not in English' : `Translate into ${to === 'ml' ? 'Malayalam (Unicode script)' : 'English'}`}:\n${JSON.stringify(lines)}`,
  });
  const arr = Array.isArray(out?.lines) ? out.lines : [];
  return lines.map((_, i) => String(arr[i] || ''));
}

/** Pick only the sung words out of a messy lyrics page (credits, ads, comments, translations removed). */
export async function aiCleanLyrics({ cfg, text, title = '' }) {
  const src = String(text || '').slice(0, 12000);
  const out = await aiChat(cfg, {
    maxTokens: Math.min(6000, 600 + src.length), effort: 'low',
    schema: { type: 'object', additionalProperties: false, required: ['title', 'lyrics'], properties: { title: { type: 'string' }, lyrics: { type: 'string' } } },
    system: 'You prepare Christian worship song lyrics for a church projector. From text copied off a web page, return only the words that are sung, copied exactly as written (same language and script, same spelling; do not rewrite, translate or add lines). Leave out everything else: song/artist/album/writer/music credits, copyright and licence notes, chords and tabs, introductions and comments about the song, share buttons, ads, related songs, user comments. If the song is printed in Malayalam script and again in Manglish (Malayalam in English letters) or as an English translation, keep only the Malayalam script. Put a blank line between parts and start each part with a label line: Verse 1, Verse 2, Chorus, Pre-Chorus, Bridge or Tag. Write the chorus out each time it is sung.',
    user: `${title ? `Song: ${title}\n` : ''}Page text:\n${src}`,
  });
  return { title: String(out?.title || title || '').trim(), text: String(out?.lyrics || '').trim() };
}
