// Grammar tips for a highlighted sentence, written by Google's Gemini (free tier) over its REST API.
import '../shared.js';
import * as cache from './cache.js';

const { langName } = globalThis.Immersion;

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const TIMEOUT_MS = 60_000;

const SCHEMA = {
  type: 'object',
  properties: {
    points: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          snippet: { type: 'string' },
          title: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['snippet', 'title', 'explanation'],
        additionalProperties: false,
      },
    },
    vocabulary: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          term: { type: 'string' },
          meaning: { type: 'string' },
        },
        required: ['term', 'meaning'],
        additionalProperties: false,
      },
    },
  },
  required: ['points', 'vocabulary'],
  additionalProperties: false,
};

const systemPrompt = (native, target) => `You are a friendly, precise ${target} tutor built into a browser extension. The learner's native language is ${native}. They read web pages that were machine-translated into ${target}, and they highlighted some text because they want to understand the grammar it uses.

Explain the grammar the highlighted text actually uses, for a learner. Write every title, explanation and meaning in ${native}.

- Give 2 to 5 grammar points, most useful first: tense, mood and conjugation; gender and number agreement; cases, particles or prepositions; pronouns; word order; set phrases and idioms.
- "snippet" is the exact words from the highlighted text that the point is about, copied character for character so they can be highlighted.
- "title" names the rule in a few words. "explanation" is one to three short sentences: what the form is, why it is used here, and how to use it yourself. Show the dictionary form next to inflected forms where it helps.
- If the highlight is a single word or short phrase, explain its form and its role in the surrounding sentence.
- The text is machine-translated. If something in it is unnatural or incorrect ${target}, say so in a point and give the natural version.
- "vocabulary" lists up to 6 useful words or phrases from the highlighted text in dictionary form, each with a short meaning in ${native}.`;

function userPrompt(text, context) {
  let prompt = `Highlighted text:\n<highlight>\n${text}\n</highlight>`;
  if (context && context !== text) {
    prompt += `\n\nSurrounding text, for context only:\n<context>\n${context}\n</context>`;
  }
  return prompt;
}

/** Resolves to { points: [{ snippet, title, explanation }], vocabulary: [{ term, meaning }] }. */
export async function explainGrammar({ text, context, native, target, apiKey, model }) {
  if (!apiKey) {
    throw Object.assign(new Error('Add a free Gemini API key in Settings to get grammar tips.'), { code: 'NO_KEY' });
  }
  const key = `g|gemini|${model}|${native}|${target}|${text}|${context}`;
  const [hit] = await cache.getMany([key]);
  if (hit) return hit;

  const body = {
    model,
    system_instruction: systemPrompt(langName(native, 'en'), langName(target, 'en')),
    input: userPrompt(text, context),
    response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMA },
    generation_config: { thinking_level: 'low' }, // keep the tip snappy
    store: false, // don't keep the conversation on Google's side
  };

  let { res, data } = await send(body, apiKey);
  if (res.status === 400 && errorReason(data) !== 'API_KEY_INVALID') {
    delete body.generation_config; // some models don't take a thinking level: retry with defaults
    ({ res, data } = await send(body, apiKey));
  }
  if (!res.ok) throw friendlyError(res.status, data, model);
  if (['incomplete', 'budget_exceeded', 'requires_continuation'].includes(data?.status)) {
    throw new Error('The explanation was cut short. Try selecting less text.');
  }

  let parsed;
  try {
    parsed = JSON.parse(outputText(data));
  } catch {
    throw new Error("Gemini didn't return an explanation for this text. Try selecting a different sentence.");
  }
  const result = {
    points: Array.isArray(parsed.points) ? parsed.points : [],
    vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary : [],
  };
  cache.putMany([[key, result]]);
  return result;
}

async function send(body, apiKey) {
  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new Error(
      err?.name === 'TimeoutError' ? 'Gemini took too long to answer. Try again.' : "Couldn't reach Gemini. Check your internet connection.",
    );
  }
  const data = await res.json().catch(() => null);
  return { res, data };
}

/** The model's text: every text block in the model output after the last user input. */
function outputText(data) {
  if (typeof data?.output_text === 'string') return data.output_text;
  const steps = Array.isArray(data?.steps) ? data.steps : [];
  const parts = [];
  for (let i = steps.length - 1; i >= 0 && steps[i].type !== 'user_input'; i--) {
    if (steps[i].type !== 'model_output') continue;
    const texts = (steps[i].content || []).filter((c) => c.type === 'text').map((c) => c.text ?? '');
    parts.unshift(...texts);
  }
  return parts.join('');
}

// Errors arrive as { error } or [{ error }].
const errorOf = (data) => (Array.isArray(data) ? data[0] : data)?.error;
const errorReason = (data) => errorOf(data)?.details?.find((d) => d.reason)?.reason;

function friendlyError(status, data, model) {
  const message = errorOf(data)?.message || `HTTP ${status}`;
  if (errorReason(data) === 'API_KEY_INVALID' || status === 401 || status === 403) {
    return new Error('Google rejected your Gemini API key. Check it in Settings.');
  }
  if (status === 429) {
    return new Error("You've reached Gemini's free-tier limit. Wait a minute and try again (daily limits reset at midnight Pacific time).");
  }
  if (status === 404) return new Error(`${model} isn't available for your API key. Pick another model in Settings.`);
  if (status === 400) return new Error(`Gemini couldn't process this request: ${message}`);
  if (status >= 500) return new Error('Gemini is having trouble right now. Try again in a moment.');
  return new Error(`Gemini returned an error: ${message}`);
}
