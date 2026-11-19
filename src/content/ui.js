/*
 * On-page UI: the peek tooltip, the selection card and a small toast.
 * Everything lives in a closed shadow root so page styles can't leak in (or out).
 * This file only draws; content.js decides what to show.
 */
globalThis.ImmersionUI = (() => {
  const COLORS = ['#6366f1', '#0d9488', '#d97706', '#db2777', '#2563eb'];

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .root {
      --bg: #ffffff; --fg: #1d2030; --muted: #667085; --line: #e6e7ee; --soft: #f4f5fb;
      --accent: #4f46e5; --accent-soft: #eef0ff; --error: #b42318;
      --shadow: 0 14px 36px rgba(16, 24, 40, .16), 0 2px 6px rgba(16, 24, 40, .08);
      font: 14px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
      color: var(--fg);
    }
    @media (prefers-color-scheme: dark) {
      .root {
        --bg: #1b1c24; --fg: #eceef4; --muted: #9ca2b4; --line: #2c2e3a; --soft: #23242f;
        --accent: #8f8cff; --accent-soft: #2a2a48; --error: #ff8a80;
        --shadow: 0 14px 36px rgba(0, 0, 0, .55);
      }
    }
    .layer { position: fixed; z-index: 2147483647; }

    .label {
      font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase;
      color: var(--muted); margin: 0 0 2px;
    }
    .error { color: var(--error); margin: 0; }
    .muted { color: var(--muted); margin: 0; }
    .skeleton { display: grid; gap: 7px; padding: 4px 0 2px; }
    .skeleton i {
      display: block; height: 10px; border-radius: 5px;
      background: linear-gradient(90deg, var(--line), var(--accent-soft), var(--line));
      background-size: 200% 100%; animation: shimmer 1.1s linear infinite;
    }
    .skeleton i:last-child { width: 62%; }
    @keyframes shimmer { to { background-position: -200% 0; } }

    /* Peek */
    .hl {
      border-radius: 6px; pointer-events: none; visibility: hidden;
      background: color-mix(in srgb, var(--accent) 9%, transparent);
      box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--accent) 35%, transparent);
    }
    .peek {
      max-width: min(440px, calc(100vw - 16px)); padding: 9px 12px 10px;
      background: var(--bg); border: 1px solid var(--line); border-radius: 10px; box-shadow: var(--shadow);
      pointer-events: none; visibility: hidden; opacity: 0; transition: opacity .12s ease;
    }
    .peek .text { max-height: 45vh; overflow: hidden; font-size: 15px; }
    .hl.show, .peek.show { visibility: visible; opacity: 1; }

    /* Selection card */
    .card {
      display: none; width: 352px; max-width: calc(100vw - 16px); max-height: min(72vh, 600px); overflow: auto;
      background: var(--bg); border: 1px solid var(--line); border-radius: 12px; box-shadow: var(--shadow);
      pointer-events: auto; user-select: text; overscroll-behavior: contain;
    }
    .card.show { display: block; animation: rise .14s ease-out; }
    @keyframes rise { from { opacity: 0; transform: translateY(3px); } }
    .head { display: flex; align-items: center; justify-content: space-between; padding: 9px 8px 0 14px; }
    .close {
      all: unset; cursor: pointer; width: 26px; height: 26px; border-radius: 7px;
      display: grid; place-items: center; color: var(--muted); font-size: 18px; line-height: 1;
    }
    .close:hover { background: var(--soft); color: var(--fg); }
    .translation { padding: 0 14px 12px; font-size: 15px; }
    .actions { border-top: 1px solid var(--line); padding: 6px 8px; }
    .btn {
      all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;
      padding: 6px 10px; border-radius: 8px; color: var(--accent); font-weight: 600; font-size: 13px; line-height: 1.4;
    }
    .btn:hover { background: var(--accent-soft); }
    .btn:focus-visible, .close:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }

    .grammar { border-top: 1px solid var(--line); padding: 12px 14px 14px; display: grid; gap: 10px; }
    .sentence { margin: 0; padding: 9px 11px; border-radius: 9px; background: var(--soft); font-size: 15px; line-height: 1.75; }
    .sentence mark {
      color: inherit; padding: 1px 2px; border-radius: 4px;
      background: color-mix(in srgb, var(--c) 16%, transparent);
      box-shadow: inset 0 -2px 0 var(--c);
    }
    .sentence sup { font-size: 10px; font-weight: 700; color: var(--c); margin-left: 1px; }
    .points { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .point { display: grid; grid-template-columns: 20px 1fr; gap: 9px; }
    .num {
      width: 20px; height: 20px; border-radius: 50%; margin-top: 1px; background: var(--c); color: #fff;
      display: grid; place-items: center; font-size: 11px; font-weight: 700;
    }
    .point-title { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-weight: 600; }
    .snippet { font-weight: 500; font-size: 13px; color: var(--c); }
    .point p { margin: 2px 0 0; }
    .vocab { margin: 0; display: grid; grid-template-columns: max-content 1fr; gap: 3px 14px; }
    .vocab dt { font-weight: 600; }
    .vocab dd { margin: 0; color: var(--muted); }

    /* Toast */
    .toast {
      left: 50%; bottom: 28px; transform: translate(-50%, 6px); padding: 8px 14px; border-radius: 999px;
      background: #1d2030; color: #fff; font-size: 13px; font-weight: 500; box-shadow: var(--shadow);
      pointer-events: none; opacity: 0; transition: opacity .16s ease, transform .16s ease;
    }
    .toast.show { opacity: 1; transform: translate(-50%, 0); }
  `;

  let host = null;
  let peekEl, hlEl, cardEl, toastEl, toastTimer;
  let card = null; // { anchor, side, translation, grammar, onSettings }

  /** Tiny DOM builder. Children are text or nodes; text is never parsed as HTML. */
  function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === 'class') el.className = value;
      else if (key === 'style') el.style.cssText = value;
      else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
      else el.setAttribute(key, value);
    }
    el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
    return el;
  }

  const skeleton = (lines) => h('div', { class: 'skeleton' }, Array.from({ length: lines }, () => h('i')));
  const color = (i) => `--c:${COLORS[i % COLORS.length]}`;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));

  function mount() {
    if (!host) {
      host = document.createElement('immersion-ui');
      host.setAttribute('translate', 'no');
      host.style.cssText =
        'all: initial !important; position: fixed !important; top: 0 !important; left: 0 !important; ' +
        'width: 0 !important; height: 0 !important; z-index: 2147483647 !important; pointer-events: none !important;';
      const shadow = host.attachShadow({ mode: 'closed' });
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(CSS);
        shadow.adoptedStyleSheets = [sheet];
      } catch {
        shadow.append(h('style', {}, CSS));
      }
      hlEl = h('div', { class: 'layer hl' });
      peekEl = h('div', { class: 'layer peek', role: 'tooltip' });
      cardEl = h('div', { class: 'layer card', role: 'dialog', 'aria-label': 'Translation' });
      toastEl = h('div', { class: 'layer toast', role: 'status' });
      shadow.append(h('div', { class: 'root' }, hlEl, peekEl, cardEl, toastEl));
    }
    if (!host.isConnected) document.documentElement.append(host);
  }

  /** Place `el` next to `rect`, flipping above/below to stay on screen. Returns the side used. */
  function place(el, rect, prefer, force) {
    const margin = 8;
    const gap = 8;
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    const below = rect.bottom + gap;
    const above = rect.top - gap - height;
    let side = force || prefer;
    if (!force) {
      if (side === 'below' && below + height > innerHeight - margin && above >= margin) side = 'above';
      else if (side === 'above' && above < margin && below + height <= innerHeight - margin) side = 'below';
    }
    el.style.left = `${clamp(rect.left, margin, innerWidth - width - margin)}px`;
    el.style.top = `${clamp(side === 'below' ? below : above, margin, innerHeight - height - margin)}px`;
    return side;
  }

  // ---------- Peek ----------

  function showPeek(rect, { label, text, loading, error, lang }) {
    mount();
    peekEl.replaceChildren(
      h('div', { class: 'label' }, label),
      loading ? skeleton(2) : h('div', { class: error ? 'text error' : 'text', lang: error ? null : lang }, error || text),
    );
    peekEl.classList.add('show');
    hlEl.classList.add('show');
    movePeek(rect);
  }

  function movePeek(rect) {
    if (!peekEl?.classList.contains('show')) return;
    const pad = 3;
    Object.assign(hlEl.style, {
      left: `${rect.left - pad}px`,
      top: `${rect.top - pad}px`,
      width: `${rect.width + pad * 2}px`,
      height: `${rect.height + pad * 2}px`,
    });
    place(peekEl, rect, 'above');
  }

  function hidePeek() {
    peekEl?.classList.remove('show');
    hlEl?.classList.remove('show');
  }

  // ---------- Selection card ----------

  function openCard({ anchor, label, lang, onGrammar, onSettings }) {
    mount();
    const translation = h('div', { class: 'translation', lang }, skeleton(2));
    const grammar = h(
      'div',
      { class: 'actions' },
      h('button', { class: 'btn', type: 'button', onclick: onGrammar }, '✦ Grammar tips'),
    );
    cardEl.replaceChildren(
      h(
        'div',
        { class: 'head' },
        h('div', { class: 'label' }, label),
        h('button', { class: 'close', type: 'button', 'aria-label': 'Close', title: 'Close (Esc)', onclick: closeCard }, '×'),
      ),
      translation,
      grammar,
    );
    card = { anchor, side: null, translation, grammar, onSettings };
    cardEl.classList.add('show');
    cardEl.scrollTop = 0;
    positionCard();
  }

  function positionCard() {
    if (!card) return;
    const rect = card.anchor();
    const gone = rect.bottom < 0 || rect.top > innerHeight || (!rect.width && !rect.height);
    cardEl.style.visibility = gone ? 'hidden' : '';
    if (!gone) card.side = place(cardEl, rect, 'below', card.side);
  }

  function setCardTranslation({ text, error }) {
    if (!card) return;
    card.translation.replaceChildren(error ? h('p', { class: 'error' }, error) : text);
    positionCard();
  }

  function setCardGrammar({ loading, error, needsKey, sentence, lang, points = [], vocabulary = [] }) {
    if (!card) return;
    let content;
    if (loading) {
      content = [h('div', { class: 'label' }, 'Grammar'), skeleton(4)];
    } else if (error) {
      content = [
        h('p', { class: 'error' }, error),
        needsKey && h('div', {}, h('button', { class: 'btn', type: 'button', onclick: card.onSettings }, 'Open settings')),
      ];
    } else {
      content = renderGrammar(sentence, lang, points, vocabulary);
    }
    const section = h('div', { class: 'grammar' }, content);
    card.grammar.replaceWith(section);
    card.grammar = section;
    positionCard();
  }

  function renderGrammar(sentence, lang, points, vocabulary) {
    const out = [
      h('div', {}, h('div', { class: 'label' }, 'Grammar'), h('p', { class: 'sentence', lang }, highlight(sentence, points))),
    ];
    if (points.length) {
      out.push(
        h(
          'ol',
          { class: 'points' },
          points.map((p, i) =>
            h(
              'li',
              { class: 'point', style: color(i) },
              h('span', { class: 'num' }, String(i + 1)),
              h(
                'div',
                {},
                h('div', { class: 'point-title' }, p.title, p.snippet && h('span', { class: 'snippet', lang }, p.snippet)),
                h('p', {}, p.explanation),
              ),
            ),
          ),
        ),
      );
    } else {
      out.push(h('p', { class: 'muted' }, 'Nothing special to note here.'));
    }
    if (vocabulary.length) {
      out.push(
        h(
          'div',
          {},
          h('div', { class: 'label' }, 'Vocabulary'),
          h('dl', { class: 'vocab' }, vocabulary.map((v) => [h('dt', { lang }, v.term), h('dd', {}, v.meaning)])),
        ),
      );
    }
    return out;
  }

  /** Wrap each point's snippet in a numbered, colored <mark>. */
  function highlight(sentence, points) {
    const lower = sentence.toLowerCase();
    const marks = [];
    points.forEach((p, i) => {
      const snippet = (p.snippet || '').trim().toLowerCase();
      if (!snippet) return;
      let at = lower.indexOf(snippet);
      while (at >= 0 && marks.some((m) => at < m.end && at + snippet.length > m.start)) {
        at = lower.indexOf(snippet, at + 1);
      }
      if (at >= 0) marks.push({ start: at, end: at + snippet.length, i });
    });
    marks.sort((a, b) => a.start - b.start);
    const parts = [];
    let pos = 0;
    for (const m of marks) {
      parts.push(sentence.slice(pos, m.start));
      parts.push(h('mark', { style: color(m.i) }, sentence.slice(m.start, m.end)));
      parts.push(h('sup', { style: color(m.i) }, String(m.i + 1)));
      pos = m.end;
    }
    parts.push(sentence.slice(pos));
    return parts;
  }

  function closeCard() {
    card = null;
    cardEl?.classList.remove('show');
  }

  // ---------- Toast ----------

  function toast(text) {
    mount();
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  return {
    showPeek,
    movePeek,
    hidePeek,
    openCard,
    positionCard,
    setCardTranslation,
    setCardGrammar,
    closeCard,
    toast,
    isCardOpen: () => !!card,
    owns: (event) => !!host && event.composedPath().includes(host),
    destroy() {
      host?.remove();
      host = null;
      card = null;
    },
  };
})();
