/*
 * Settings and language helpers shared by every part of the extension.
 * Loaded as a classic script by the content script, popup and options page,
 * and imported for its side effect by the (module) service worker.
 */
(() => {
  // Language codes offered in the UI (Google Translate codes; DeepL codes are mapped in translate.js).
  // Names are never hard-coded: they come from Intl.DisplayNames.
  const LANGUAGES = [
    'ar', 'bg', 'bn', 'ca', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'fa', 'fi', 'fr', 'he',
    'hi', 'hr', 'hu', 'id', 'it', 'ja', 'ko', 'lt', 'lv', 'ms', 'nl', 'no', 'pl', 'pt', 'ro',
    'ru', 'sk', 'sl', 'sr', 'sv', 'sw', 'ta', 'th', 'tl', 'tr', 'uk', 'ur', 'vi', 'zh-CN', 'zh-TW',
  ];

  // Gemini models with a free tier. "latest" is Google's alias for its newest Flash model.
  const MODELS = [
    { id: 'gemini-flash-latest', label: 'Gemini Flash, latest (recommended)' },
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (fastest)' },
  ];

  const DEFAULTS = {
    enabled: true,
    native: 'en',
    target: 'es',
    provider: 'google', // 'google' | 'deepl'
    deeplKey: '',
    geminiKey: '',
    geminiModel: MODELS[0].id,
    peekKey: 'Shift', // 'Shift' | 'Alt' | 'Control'
    selectPopup: true, // show the translation card as soon as text is selected
    pausedSites: [], // hostnames where Immersion stays off
  };

  // Intl uses slightly different codes for a few languages.
  const DISPLAY_CODE = { 'zh-CN': 'zh-Hans', 'zh-TW': 'zh-Hant', tl: 'fil', no: 'nb' };
  const ALIASES = { iw: 'he', nb: 'no', nn: 'no', fil: 'tl', jw: 'jv' };

  /** Normalize any BCP-47-ish code ("en-US", "iw", "zh-Hant") to the codes in LANGUAGES. */
  function normLang(code) {
    if (!code) return '';
    const c = String(code).toLowerCase().replace(/_/g, '-');
    if (c.startsWith('zh')) return /tw|hk|mo|hant/.test(c) ? 'zh-TW' : 'zh-CN';
    const base = c.split('-')[0];
    return ALIASES[base] || base;
  }

  const sameLang = (a, b) => !!a && !!b && normLang(a) === normLang(b);

  /** "Spanish" (in the browser's language). */
  function langName(code, locale = navigator.language) {
    try {
      return new Intl.DisplayNames([locale, 'en'], { type: 'language' }).of(DISPLAY_CODE[code] || code) || code;
    } catch {
      return code;
    }
  }

  /** "español" (in the language itself). */
  const endonym = (code) => langName(code, DISPLAY_CODE[code] || code);

  const getSettings = () => chrome.storage.local.get(DEFAULTS);
  const saveSettings = (patch) => chrome.storage.local.set(patch);

  globalThis.Immersion = Object.freeze({
    LANGUAGES, MODELS, DEFAULTS, normLang, sameLang, langName, endonym, getSettings, saveSettings,
  });
})();
