// Helpers shared by the popup and the options page.
globalThis.ImmersionPages = (() => {
  const I = globalThis.Immersion;
  const isMac = /mac/i.test(navigator.userAgentData?.platform || navigator.platform || '');

  /** Fill a <select> with every language, named in the browser's language and in its own. */
  function fillLanguages(select, selected) {
    const options = I.LANGUAGES.map((code) => ({ code, name: I.langName(code), own: I.endonym(code) })).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    select.replaceChildren(
      ...options.map(({ code, name, own }) => {
        const label = name.toLowerCase() === own.toLowerCase() ? name : `${name} · ${own}`;
        return new Option(label, code, false, code === selected);
      }),
    );
  }

  /** Changing one language to the other's value swaps them, so they never match. */
  function pickLanguage(settings, which, code) {
    const other = which === 'target' ? 'native' : 'target';
    const patch = { [which]: code };
    if (code === settings[other]) patch[other] = settings[which];
    return patch;
  }

  const keyLabel = (key) => ({ Shift: 'Shift', Alt: isMac ? 'Option' : 'Alt', Control: 'Ctrl' })[key] || key;

  async function toggleShortcut() {
    const commands = await chrome.commands.getAll();
    return commands.find((c) => c.name === 'toggle-language')?.shortcut || '';
  }

  return { fillLanguages, pickLanguage, keyLabel, toggleShortcut };
})();
