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
    for (const el of document.querySelectorAll('.peek-key')) el.textContent = P.keyLabel(settings.peekKey);
    renderSites();
  }

  // ---- Grammar tips: AI service, key and model ----

  let modelsSeq = 0;
  const aiInfo = () => I.AI_PROVIDERS[settings.aiProvider] || I.AI_PROVIDERS.gemini;

  function renderAi() {
    const info = aiInfo();
    $('aiProvider').value = settings.aiProvider;
    $('ai-key-label').textContent = `${info.label} API key`;
    $('aiKey').placeholder = info.keyHint;
    $('aiKey').value = settings[info.keyName] || '';
    $('ai-key-link').href = info.keyUrl;
    $('ai-key-link').textContent = `Get a key from ${info.label}`;
    $('ai-note').textContent = info.note;
    loadModels();
  }

  function setStatus(text, isError = false) {
    $('ai-status').textContent = text;
    $('ai-status').classList.toggle('error', isError);
  }

  /** Fill the model list from the service itself (this also shows whether the key works). */
  async function loadModels() {
    const seq = ++modelsSeq;
    const provider = settings.aiProvider;
    const info = aiInfo();
    const hasKey = !!(settings[info.keyName] || '').trim();
    fillModels(info.models.map((id) => ({ id, free: false })));
    if (!hasKey && provider !== 'openrouter') {
      setStatus(`Add your ${info.label} key to load its full model list.`);
      return;
    }
    setStatus('Loading models…');
    const res = await chrome.runtime.sendMessage({ type: 'listModels', provider }).catch((err) => ({ ok: false, error: err.message }));
    if (seq !== modelsSeq) return;
    if (!res?.ok) {
      setStatus(res?.error || 'Could not load models.', true);
      return;
    }
    const live = res.result;
    if (!live.length) {
      setStatus(`${info.label} didn't list any models.`, true);
      return;
    }
    // Suggested models first (when the service actually offers them), then everything else.
    const byId = new Map(live.map((m) => [m.id, m]));
    const ordered = [...info.models.filter((id) => byId.has(id)).map((id) => byId.get(id)), ...live.filter((m) => !info.models.includes(m.id))];
    fillModels(ordered);
    const free = live.filter((m) => m.free).length;
    setStatus(
      hasKey
        ? `✓ Key works · ${live.length} models${free ? `, ${free} free` : ''}`
        : `${live.length} models${free ? `, ${free} free` : ''} · add your key to use them`,
    );
  }

  function fillModels(models) {
    const chosen = settings.aiModels?.[settings.aiProvider];
    const list = chosen && !models.some((m) => m.id === chosen) ? [{ id: chosen, free: false }, ...models] : models;
    $('aiModel').replaceChildren(...list.map((m) => new Option(m.free ? `${m.id} (free)` : m.id, m.id)));
    if (chosen) $('aiModel').value = chosen;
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
    $('aiProvider').replaceChildren(
      ...Object.entries(I.AI_PROVIDERS).map(([id, p]) => new Option(`${p.label} (${p.cost})`, id)),
    );
    for (const option of $('peekKey').options) option.textContent = P.keyLabel(option.value);
    $('deeplKey').value = settings.deeplKey;
    render();
    renderAi();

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
    $('deeplKey').addEventListener('input', (e) => {
      clearTimeout(typingTimers.deepl);
      typingTimers.deepl = setTimeout(() => save({ deeplKey: e.target.value.trim() }), 400);
    });
    $('aiProvider').addEventListener('change', async (e) => {
      await save({ aiProvider: e.target.value });
      renderAi();
    });
    $('aiKey').addEventListener('input', (e) => {
      const { keyName } = aiInfo();
      clearTimeout(typingTimers.ai);
      typingTimers.ai = setTimeout(async () => {
        await save({ [keyName]: e.target.value.trim() });
        loadModels();
      }, 500);
    });
    $('aiModel').addEventListener('change', (e) =>
      save({ aiModels: { ...settings.aiModels, [settings.aiProvider]: e.target.value } }),
    );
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
