# Immersion

A Chrome extension for passive language immersion. Pages you visit show up in the language you're learning, and your own language is always one key away.

- **Immersed browsing**: page text is translated in place into your target language as it scrolls into view.
- **Switch instantly**: press `Alt+Shift+L` (or use the toolbar popup) to flip the whole page between your target and native language.
- **Peek**: hold `Shift` over any paragraph to see it in your native language without leaving the page.
- **Select for meaning**: highlight text to get its translation in a small card.
- **Grammar tips**: in that card, click **Grammar tips** for a breakdown of the grammar used in the sentence, with each rule highlighted where it's applied, plus key vocabulary. If the machine translation got something wrong, the tips say so.

All translation is done by an API (Google Translate or DeepL); grammar tips are written by an AI model from the service you choose (Gemini, Groq, OpenRouter, OpenAI or Claude). Nothing is hard-coded.

## Install

1. Open `chrome://extensions` (works in Chrome, Edge, Brave and other Chromium browsers).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and pick this folder.

The settings page opens on first install. Pick your languages, and pick an AI service for grammar tips and paste its API key.

## Setup

| What | Where to get it | Needed for |
| --- | --- | --- |
| Nothing | | Translation with Google Translate (default) |
| One AI key, any of these: | | Grammar tips |
| • Google Gemini (free tier) | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | |
| • Groq (free tier) | [console.groq.com/keys](https://console.groq.com/keys) | |
| • OpenRouter (free models) | [openrouter.ai/settings/keys](https://openrouter.ai/settings/keys) | |
| • OpenAI (paid) | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) | |
| • Anthropic Claude (paid) | [console.anthropic.com/settings/keys](https://console.anthropic.com/settings/keys) | |
| DeepL API key (optional) | [deepl.com/pro-api](https://www.deepl.com/pro-api) (free plan: 500,000 characters/month) | More natural translations |

Choose the AI service in Settings → Grammar tips. After you paste a key, the model list loads straight from that service (which also confirms the key works), so you can pick any model it offers. Defaults: Gemini 3.5 Flash-Lite, Groq `openai/gpt-oss-20b`, the first free OpenRouter model that supports JSON output, OpenAI `gpt-6.1-terra`, and Claude Opus 5.5.

Free tiers have request limits. If one runs out, the card says which limit you hit (per minute, per day, or "no free quota for this model"), and a short per-minute Gemini limit is waited out automatically once. Switching models or services in Settings is the quickest fix.

## Using it

| Do this | To |
| --- | --- |
| Just browse | Read pages in your target language |
| `Alt+Shift+L` | Switch the page between your two languages. Change the shortcut at `chrome://extensions/shortcuts` |
| Hold `Shift` over text | Peek at that paragraph in your other language. The key can be changed to Alt or Ctrl |
| Select text | See its translation; click **Grammar tips** for a breakdown |
| `Esc` | Close the card |
| Toolbar button | Switch languages, change them, or pause Immersion on the current site |

## Privacy

- Visible page text is sent to the translation service you choose (Google Translate or DeepL).
- Only text you ask grammar tips for, plus its surrounding paragraph, is sent to the AI service you chose. Free tiers (Gemini in particular) may use what you send to improve their products.
- API keys are stored in this browser only (`chrome.storage.local`) and sent only to their own service.
- Translations and tips are cached locally (IndexedDB) to avoid repeat requests. Clear them in Settings.
- Pause Immersion on sites you don't want translated (banking, email, work tools) from the toolbar popup.

## How it's built

No build step is needed to run the extension. It's plain Manifest V3 JavaScript.

```
manifest.json
src/
  shared.js              settings + language helpers (used everywhere)
  background/
    background.js        service worker: message routing, shortcut, badge
    translate.js         Google Translate / DeepL providers
    grammar.js           grammar-tip prompt, schema, cache
    ai.js                AI services: Gemini, Groq, OpenRouter, OpenAI, Claude (+ live model lists)
    cache.js             IndexedDB cache
  content/
    content.js           in-page translation, language switching, peek, selection card
    ui.js                peek tooltip, card and toast (shadow DOM)
  popup/                 toolbar popup
  options/               settings page
  ui/                    shared styles/helpers for popup and settings
  vendor/anthropic.js    bundled official Anthropic SDK (used for Claude)
icons/
```

Only text nodes are changed, never the page's markup, so sites keep working, and each node remembers its original text so switching back is instant. Text is translated lazily as it nears the viewport, which keeps API usage low on long pages. A sentence split across links or formatting (`Read <a>the guide</a> first.`) is sent as one marked-up string, so it's translated as a whole sentence, and each piece goes back into its own node.

### Rebuilding the bundled SDK

`src/vendor/anthropic.js` is the official `@anthropic-ai/sdk` bundled for the browser. To update it:

```
npm install
npm run build:vendor
```

## Limitations

- If the translation service reorders the pieces of a sentence that spans several links, that one sentence falls back to piece-by-piece translation.
- Google Translate is used through its free public endpoint. It may rate-limit heavy use; switch to DeepL if that happens.
- Text in attributes (placeholders, tooltips, image alt text), iframes and closed shadow DOM isn't translated.
- Grammar tips explain the machine-translated text. They point out unnatural phrasing when they spot it, but the translation itself can still be imperfect.
