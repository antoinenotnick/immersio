(() => {
  const I = globalThis.Immersion;
  const P = globalThis.ImmersionPages;
  const $ = (id) => document.getElementById(id);

  let settings;
  let savedTimer = 0;
  const typingTimers = {};

  function flash(text = 'Saved') {
    $('saved').textContent = text;
    $('saved').classList.add('show');
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => $('saved').classList.remove('show'), 1400);
  }

  async function save(patch) {
    settings = { ...settings, ...patch };
    await I.saveSettings(patch);
    flash();
  }

  function render() {
    P.fillLanguages($('target'), settings.target);
    P.fillLanguages($('native'), settings.native);
    document.querySelector(`input[name="provider"][value="${settings.provider}"]`).checked = true;
    $('deepl-field').hidden = settings.provider !== 'deepl';
    $('peekKey').value = settings.peekKey;
    $('selectPopup').checked = settings.selectPopup;
    $('claudeModel').value = settings.claudeModel;
    for (const el of document.querySelectorAll('.peek-key')) el.textContent = P.keyLabel(settings.peekKey);
    renderSites();
  }

  function renderSites() {
    $('sites').replaceChildren(
      ...settings.pausedSites.map((site) => {
        const remove = Object.assign(document.createElement('button'), { type: 'button', className: 'link', textContent: 'Resume' });
        remove.addEventListener('click', () => {
          save({ pausedSites: settings.pausedSites.filter((s) => s !== site) });
          renderSites();
        });
        const li = document.createElement('li');
        li.append(Object.assign(document.createElement('span'), { textContent: site }), remove);
        return li;
      }),
    );
    $('no-sites').hidden = settings.pausedSites.length > 0;
  }

  async function init() {
    settings = await I.getSettings();
    $('claudeModel').replaceChildren(...I.MODELS.map((m) => new Option(m.label, m.id)));
    for (const option of $('peekKey').options) option.textContent = P.keyLabel(option.value);
    $('deeplKey').value = settings.deeplKey;
    $('claudeKey').value = settings.claudeKey;
    render();

    const shortcut = await P.toggleShortcut();
    for (const el of document.querySelectorAll('.shortcut')) el.textContent = shortcut || 'Not set';

    for (const which of ['target', 'native']) {
      $(which).addEventListener('change', async (e) => {
        await save(P.pickLanguage(settings, which, e.target.value));
        render();
      });
    }
    for (const radio of document.querySelectorAll('input[name="provider"]')) {
      radio.addEventListener('change', async (e) => {
        await save({ provider: e.target.value });
        render();
        if (e.target.value === 'deepl' && !settings.deeplKey) $('deeplKey').focus();
      });
    }
    for (const id of ['deeplKey', 'claudeKey']) {
      $(id).addEventListener('input', (e) => {
        clearTimeout(typingTimers[id]);
        typingTimers[id] = setTimeout(() => save({ [id]: e.target.value.trim() }), 400);
      });
    }
    $('claudeModel').addEventListener('change', (e) => save({ claudeModel: e.target.value }));
    $('peekKey').addEventListener('change', async (e) => {
      await save({ peekKey: e.target.value });
      render();
    });
    $('selectPopup').addEventListener('change', (e) => save({ selectPopup: e.target.checked }));
    $('change-shortcut').addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));
    $('clear-cache').addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'clearCache' });
      flash('Cleared');
    });

    // Stay in sync with changes made from the popup.
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      for (const [key, { newValue }] of Object.entries(changes)) {
        if (key in I.DEFAULTS) settings[key] = newValue ?? I.DEFAULTS[key];
      }
      if (changes.pausedSites || changes.native || changes.target || changes.enabled) render();
    });
  }

  init();
})();
