// Optional AI features powered by Claude (needs the church's own Anthropic API key, set in Settings).
// Everything else in the app works offline without this.
import Anthropic from '@anthropic-ai/sdk';

const MODEL = 'claude-opus-5-5';

function client(apiKey) {
  if (!apiKey) throw new Error('Add an Anthropic API key in Settings → AI to use this feature.');
  return new Anthropic({ apiKey });
}

function textOf(msg) {
  if (msg.stop_reason === 'refusal') throw new Error('The AI declined this request.');
  return msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
}

function describeError(e) {
  if (e instanceof Anthropic.AuthenticationError) return new Error('The Anthropic API key was rejected. Check it in Settings → AI.');
  if (e instanceof Anthropic.RateLimitError) return new Error('The AI service is busy (rate limited). Try again in a minute.');
  if (e instanceof Anthropic.APIConnectionError) return new Error('Could not reach the AI service. Check the internet connection.');
  if (e instanceof Anthropic.APIError) return new Error(`AI service error ${e.status}: ${e.message}`);
  return e;
}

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

/** Sermon notes -> designed slide list. language: 'en' | 'ml' | 'both' */
export async function aiSlides({ apiKey, notes, language = 'en', style = '' }) {
  const lang = language === 'ml' ? 'Malayalam (മലയാളം, Unicode script)' : language === 'both' ? 'English, with Malayalam (Unicode script) given as the subtitle of each title slide and alongside key points' : 'English';
  try {
    const stream = client(apiKey).beta.messages.stream({
      model: MODEL,
      max_tokens: 32000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SLIDES_SCHEMA } },
      system: 'You turn a pastor\'s sermon notes into clear projector slides for a church service. Keep every slide short enough to read from the back of a room: at most 4 bullets of a few words each, titles under 8 words. Keep the preacher\'s own wording and order. Put each scripture reference on its own slide of type "verse" with the reference in the "reference" field and nothing else (the app fills in the verse text). Use "quote" for memorable lines. Fill unused fields with empty strings or empty arrays.',
      messages: [{ role: 'user', content: `Slide language: ${lang}.${style ? ` Style notes: ${style}.` : ''}\n\nSermon notes:\n${notes}` }],
    });
    const msg = await stream.finalMessage();
    return JSON.parse(textOf(msg)).slides;
  } catch (e) { throw describeError(e); }
}

/** Live transcript -> congregation notes (summary, key points, scriptures, reflection questions). */
export async function aiSermonNotes({ apiKey, transcript, title = '', language = 'en', scriptures = [] }) {
  const lang = language === 'ml' ? 'Malayalam (Unicode script)' : language === 'both' ? 'English followed by a Malayalam (Unicode script) version' : 'English';
  try {
    const stream = client(apiKey).beta.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium' },
      system: 'You write sermon notes for church members to read after the service. Be faithful to what the preacher actually said; do not add doctrine or points they did not make. Use short Markdown sections: "Summary" (3-5 sentences), "Key points" (bullets), "Scriptures" (the references read), "Reflect" (3 questions for personal or small-group reflection), "This week" (one practical step). The transcript is machine speech recognition and may contain errors: silently correct obvious ones.',
      messages: [{ role: 'user', content: `Write the notes in ${lang}.\nSermon title: ${title || '(untitled)'}\nScriptures shown during the service: ${scriptures.join('; ') || 'none'}\n\nTranscript:\n${transcript}` }],
    });
    return textOf(await stream.finalMessage());
  } catch (e) { throw describeError(e); }
}

/** Translate song lyrics between Malayalam and English, keeping line structure for parallel display. */
export async function aiTranslateLines({ apiKey, lines, to = 'en' }) {
  try {
    const msg = await client(apiKey).beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: { type: 'object', additionalProperties: false, required: ['lines'], properties: { lines: { type: 'array', items: { type: 'string' } } } } } },
      system: 'You translate Christian worship song lyrics for display under the original line on a projector. Return exactly one translated line per input line, natural and singable, keeping the meaning.',
      messages: [{ role: 'user', content: `Translate into ${to === 'ml' ? 'Malayalam (Unicode script)' : 'English'}:\n${JSON.stringify(lines)}` }],
    });
    const out = JSON.parse(textOf(msg)).lines;
    return lines.map((_, i) => out[i] || '');
  } catch (e) { throw describeError(e); }
}
