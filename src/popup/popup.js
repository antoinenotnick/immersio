(() => {
  const I = globalThis.Immersion;
  const P = globalThis.ImmersionPages;
  const $ = (id) => document.getElementById(id);

  let settings;
  let tab;
  let host = '';
  let page = null; // state reported by the page, or null if Immersion isn't running there
  let shortcut = '';
  let pollTimer = 0;

  const hostOf = (url) => {
    try {
      const u = new URL(url);
      return /^https?:$/.test(u.protocol) ? u.hostname : '';
    } catch {
      return '';
    }
  };

  async function init() {
    [settings, [tab], shortcut] = await Promise.all([
      I.getSettings(),
      chrome.tabs.query({ active: true, currentWindow: true }),
      P.toggleShortcut(),
    ]);
    host = hostOf(tab?.url);
    P.fillLanguages($('target'), settings.target);
    P.fillLanguages($('native'), settings.native);
    $('enabled').checked = settings.enabled;
    $('host').textContent = host || 'this site';
    $('peek-key').textContent = P.keyLabel(settings.peekKey);

    $('enabled').addEventListener('change', (e) => save({ enabled: e.target.checked }));
    $('paused').addEventListener('change', (e) => {
      const sites = new Set(settings.pausedSites);
      if (e.target.checked) sites.add(host);
      else sites.delete(host);
      save({ pausedSites: [...sites] });
    });
    for (const which of ['target', 'native']) {
      $(which).addEventListener('change', (e) => save(P.pickLanguage(settings, which, e.target.value)));
    }
    document.querySelector('.segmented').addEventListener('click', async (e) => {
      const button = e.target.closest('button[data-mode]');
      if (!button || button.disabled) return;
      page = (await chrome.tabs.sendMessage(tab.id, { type: 'setMode', mode: button.dataset.mode }).catch(() => null)) || page;
      render();
    });
    $('settings').addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
      window.close();
    });

    await loadPageState();
  }

  async function loadPageState() {
    clearTimeout(pollTimer);
    page = host && tab?.id != null ? await chrome.tabs.sendMessage(tab.id, { type: 'getState' }).catch(() => null) : null;
    render();
    if (page?.busy) pollTimer = setTimeout(loadPageState, 600);
  }

  async function save(patch) {
    settings = { ...settings, ...patch };
    $('target').value = settings.target;
    $('native').value = settings.native;
    render();
    await I.saveSettings(patch);
    setTimeout(loadPageState, 150); // give the page a moment to react
  }

  function render() {
    const active = !!page && page.mode !== 'off';
    for (const button of document.querySelectorAll('.segmented button')) {
      button.textContent = I.langName(settings[button.dataset.mode]);
      button.setAttribute('aria-checked', String(active && page.mode === button.dataset.mode));
      button.disabled = !active;
    }
    $('paused').checked = settings.pausedSites.includes(host);
    $('paused').disabled = !host;
    $('status').textContent = statusText();
    $('status').classList.toggle('error', active && !!page.error);
  }

  function statusText() {
    if (!host) return "Immersion can't run on this page.";
    if (!settings.enabled) return 'Immersion is turned off.';
    if (settings.pausedSites.includes(host)) return 'Paused on this site.';
    if (!page) return 'Reload this page to start Immersion here.';
    if (page.error) return page.error;
    if (page.busy) return 'Translating…';
    if (page.mode === 'target' && I.sameLang(page.pageLang, settings.target)) {
      return `This page is already in ${I.langName(settings.target)}.`;
    }
    return shortcut ? `Press ${shortcut} to switch` : 'Set a shortcut in Settings to switch quickly.';
  }

  init();
})();
