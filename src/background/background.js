// Service worker: talks to the translation and AI services on behalf of pages,
// handles the keyboard shortcut, and keeps the toolbar badge in sync.
import '../shared.js';
import * as cache from './cache.js';
import { translate } from './translate.js';
import { explainGrammar } from './grammar.js';
import { listModels } from './ai.js';

const { LANGUAGES, AI_PROVIDERS, normLang, getSettings, saveSettings } = globalThis.Immersion;

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install') {
    const ui = normLang(chrome.i18n.getUILanguage());
    const native = LANGUAGES.includes(ui) ? ui : 'en';
    await saveSettings({ native, target: native === 'es' ? 'en' : 'es' });
    chrome.runtime.openOptionsPage();
  }
  if (reason === 'install' || reason === 'update') injectIntoOpenTabs();
});

cache.trim();
chrome.action.setBadgeTextColor?.({ color: '#ffffff' });

/** Tabs that were open before install/update don't have the content script yet. */
async function injectIntoOpenTabs() {
  const [script] = chrome.runtime.getManifest().content_scripts;
  const tabs = await chrome.tabs.query({ url: script.matches });
  for (const tab of tabs) {
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: script.js }).catch(() => {});
  }
}

const handlers = {
  async translate({ texts, to, from }) {
    if (!Array.isArray(texts) || !texts.length) return [];
    return translate(texts.map(String), String(to), from ? String(from) : '', await getSettings());
  },

  async explain({ text, context }) {
    const s = await getSettings();
    return explainGrammar({
      text: String(text),
      context: String(context || ''),
      native: s.native,
      target: s.target,
      settings: s,
    });
  },

  /** Settings page: the chosen AI service's models (also tells the user whether their key works). */
  async listModels({ provider }) {
    const s = await getSettings();
    const info = AI_PROVIDERS[provider];
    if (!info) throw new Error('Unknown AI service.');
    const key = (s[info.keyName] || '').trim();
    if (!key && provider !== 'openrouter') return [];
    return listModels(provider, key);
  },

  pageState({ mode, lang }, sender) {
    const tabId = sender.tab?.id;
    if (tabId == null) return;
    const text = mode === 'off' || !lang ? '' : lang.slice(0, 2).toUpperCase();
    chrome.action.setBadgeText({ tabId, text }).catch(() => {});
    chrome.action.setBadgeBackgroundColor({ tabId, color: mode === 'target' ? '#4f46e5' : '#64748b' }).catch(() => {});
  },

  openOptions() {
    chrome.runtime.openOptionsPage();
  },

  clearCache() {
    return cache.clear();
  },
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const handler = handlers[msg?.type];
  if (!handler || sender.id !== chrome.runtime.id) return false;
  Promise.resolve()
    .then(() => handler(msg, sender))
    .then(
      (result) => sendResponse({ ok: true, result }),
      (err) => sendResponse({ ok: false, error: err?.message || String(err), code: err?.code }),
    );
  return true; // keep the channel open for the async response
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'toggle-language') return;
  const tabId = tab?.id ?? (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
  if (tabId != null) chrome.tabs.sendMessage(tabId, { type: 'toggle' }).catch(() => {});
});
