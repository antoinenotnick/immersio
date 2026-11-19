<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="Immersion icon" />

# Immersion

**Learn a language while you browse.**

Read the web in the language you're learning, peek at your own language whenever you need it,<br />
and get grammar tips on any sentence.

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4f46e5)
![Chrome](https://img.shields.io/badge/Chrome%20%2F%20Edge%20%2F%20Brave-supported-0d9488)
![No build step](https://img.shields.io/badge/build-none%20needed-d97706)
![45 languages](https://img.shields.io/badge/languages-45-db2777)

<img src="docs/grammar.png" alt="An article translated into Spanish, with a selected sentence showing its English translation and color-coded grammar tips" width="820" />

</div>

## Features

**🌍 Passive immersion.** Every page you visit is translated in place into the language you're learning. Only the text changes, so sites keep their layout and keep working. Text is translated as you scroll, and sentences that run across links or bold text are translated as whole sentences.

**👀 Peek.** Hold <kbd>Shift</kbd> over any paragraph to see it in your own language, then let go and keep reading.

<p align="center"><img src="docs/peek.png" alt="Holding Shift over a Spanish paragraph shows the original English above it" width="720" /></p>

**✨ Grammar tips.** Select any text to see its translation. Click **Grammar tips** and an AI tutor explains the grammar used in that sentence: each rule is numbered and highlighted where it appears, with key vocabulary underneath. If the machine translation got something wrong, the tips point it out.

**🔁 One-key switching.** Press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd> to flip the whole page between your two languages instantly, with no extra requests.

**🤖 Your choice of AI.** Grammar tips can come from Google Gemini, Groq or OpenRouter (all with free options), or from OpenAI or Anthropic Claude. The model list loads live from each service.

## Install

1. [Download this repository](https://github.com/antoinenotnick/immersion/archive/refs/heads/main.zip) and unzip it, or `git clone` it.
2. Open `chrome://extensions` (works in Chrome, Edge, Brave and other Chromium browsers).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the project folder.

The settings page opens on first install. Pick the language you're learning and the language you speak, and you're set.

## Setup

Translation works right away with Google Translate, no account needed. For grammar tips, add one AI key in **Settings → Grammar tips**:

| Service | Cost | Get a key |
| --- | --- | --- |
| Google Gemini | Free tier | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| Groq | Free tier | [console.groq.com/keys](https://console.groq.com/keys) |
| OpenRouter | Free models (up to 50 requests a day) | [openrouter.ai/settings/keys](https://openrouter.ai/settings/keys) |
| OpenAI | Paid | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| Anthropic Claude | Paid | [console.anthropic.com/settings/keys](https://console.anthropic.com/settings/keys) |

After you paste a key, the model list loads straight from that service, which also confirms the key works. If a free tier runs out, the card tells you which limit you hit and you can switch models or services in a few clicks.

Prefer more natural translations? Switch the translation service to **DeepL** and add a [DeepL API key](https://www.deepl.com/pro-api) (the free plan includes 500,000 characters a month).

<table>
  <tr>
    <td align="center"><img src="docs/popup.png" alt="Toolbar popup with language switch, language pickers and a pause toggle" width="300" /><br /><sub>Toolbar popup</sub></td>
    <td align="center"><img src="docs/settings.png" alt="Grammar tips settings with AI service, API key and model picker" width="480" /><br /><sub>Choosing an AI service</sub></td>
  </tr>
</table>

## Using it

| Do this | To |
| --- | --- |
| Just browse | Read pages in the language you're learning |
| Hold <kbd>Shift</kbd> over text | Peek at that paragraph in your own language (Alt or Ctrl also available) |
| Select text | See its translation, then click **Grammar tips** for a breakdown |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd> | Switch the whole page between your two languages |
| <kbd>Esc</kbd> | Close the card |
| Toolbar button | Switch languages, change them, or pause Immersion on a site |

You can change the shortcut at `chrome://extensions/shortcuts`.

## Privacy

- Visible page text is sent to the translation service you choose (Google Translate or DeepL).
- Only the text you ask grammar tips for, plus its paragraph for context, is sent to the AI service you choose. Free tiers (Gemini in particular) may use requests to improve their products.
- API keys stay in your browser (`chrome.storage.local`) and are sent only to the service they belong to.
- Translations and tips are cached locally to avoid repeat requests. You can clear them in Settings.
- Pause Immersion on any site you don't want translated, like banking or email.

## How it works

Immersion is plain Manifest V3 JavaScript with no build step.

```
manifest.json
src/
  shared.js              settings, language list, AI service list
  background/
    background.js        service worker: messages, shortcut, toolbar badge
    translate.js         Google Translate and DeepL
    grammar.js           grammar-tip prompt, JSON schema, cache
    ai.js                Gemini, Groq, OpenRouter, OpenAI and Claude, plus live model lists
    cache.js             IndexedDB cache
  content/
    content.js           in-page translation, switching, peek, selection card
    ui.js                peek tooltip, card and toast (isolated in a shadow root)
  popup/                 toolbar popup
  options/               settings page
  ui/                    shared styles for the popup and settings
  vendor/anthropic.js    bundled official Anthropic SDK (used for Claude)
icons/
docs/                    screenshots
```

- **Only text nodes change.** Each translated node remembers its original text, so switching back is instant and costs nothing.
- **Lazy translation.** Text is translated as it nears the viewport, which keeps API use low on long pages.
- **Whole sentences.** A sentence split across inline elements (`Read <a>the guide</a> first.`) is sent as one marked-up string and mapped back piece by piece, so links stay where they belong.
- **Structured tips.** Every AI service is asked for JSON that matches one schema, so the card looks the same whichever model wrote it.

To update the bundled Anthropic SDK:

```bash
npm install
npm run build:vendor
```

## Limitations

- If a translation service reorders the pieces of a sentence that spans several links, that one sentence is translated piece by piece instead.
- Google Translate is used through its free public endpoint and may slow down with heavy use. DeepL is the fix.
- Text in attributes (placeholders, tooltips, image alt text), iframes and closed shadow DOM isn't translated.
- Grammar tips explain machine-translated text. They flag unnatural phrasing when they spot it, but the translation itself can still be imperfect.
