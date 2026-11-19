// Grammar tips for a highlighted sentence, written by Claude via the official Anthropic SDK.
import '../shared.js';
import Anthropic from '../vendor/anthropic.js';
import * as cache from './cache.js';

const { langName } = globalThis.Immersion;

// Models that support server-side refusal fallbacks (Haiku has none).
const FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-sonnet-5-5']);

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
    throw Object.assign(new Error('Add a Claude API key in Settings to get grammar tips.'), { code: 'NO_KEY' });
  }
  const key = `g|${model}|${native}|${target}|${text}|${context}`;
  const [hit] = await cache.getMany([key]);
  if (hit) return hit;

  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 90_000 });
  const params = {
    model,
    max_tokens: 16000,
    system: systemPrompt(langName(native, 'en'), langName(target, 'en')),
    messages: [{ role: 'user', content: userPrompt(text, context) }],
    // Low effort keeps the tip snappy; the schema guarantees parseable JSON.
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
  };

  let response;
  try {
    response = FALLBACK_MODELS.has(model)
      ? await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      : await client.messages.create(params);
  } catch (err) {
    throw friendlyError(err, model);
  }

  if (response.stop_reason === 'refusal') {
    throw new Error('Claude declined to explain this text. Try selecting a different sentence.');
  }
  if (response.stop_reason === 'max_tokens') {
    throw new Error('The explanation was cut short. Try selecting less text.');
  }
  const block = response.content.find((b) => b.type === 'text');
  let parsed;
  try {
    parsed = JSON.parse(block?.text ?? '');
  } catch {
    throw new Error("Claude's answer couldn't be read. Please try again.");
  }
  const result = {
    points: Array.isArray(parsed.points) ? parsed.points : [],
    vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary : [],
  };
  cache.putMany([[key, result]]);
  return result;
}

function friendlyError(err, model) {
  if (err instanceof Anthropic.AuthenticationError) return new Error('Your Claude API key was rejected. Check it in Settings.');
  if (err instanceof Anthropic.PermissionDeniedError) return new Error("Your Claude API key isn't allowed to do this. Check your Anthropic account.");
  if (err instanceof Anthropic.NotFoundError) return new Error(`${model} isn't available for your API key. Pick another model in Settings.`);
  if (err instanceof Anthropic.RateLimitError) return new Error('Too many requests to Claude right now. Try again in a moment.');
  if (err instanceof Anthropic.BadRequestError) return new Error(`Claude couldn't process this request: ${err.message}`);
  if (err instanceof Anthropic.APIConnectionError) return new Error("Couldn't reach Claude. Check your internet connection.");
  if (err instanceof Anthropic.APIError) return new Error(`Claude returned an error (${err.status ?? 'unknown'}). Try again in a moment.`);
  return err;
}
