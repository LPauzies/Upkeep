// Panel with your cards, and grades on the cards of the pack. Reads only what is on screen.
(() => {
  const U = globalThis.UpkeepExtra;

  // ---------- Cards on screen (draft and deck building) ----------
  const COPIES = '.es-dl-q, .es-dl-n, .es-ed-gn, .es-ed-qty'; // the number of copies in the different views
  function countOf(el) {
    let row = el;
    if (!row.querySelector(COPIES)) {
      const li = el.closest('li');
      if (li && li.querySelectorAll('[data-es-card]').length === 1) row = li;
    }
    return Number(row.querySelector(COPIES)?.textContent.match(/\d+/)?.[0] ?? 1);
  }

  function readCards() {
    const seen = new Map();
    const build = document.querySelector('.es-bd-board');
    const draft = document.querySelector('.es-dr-pool');
    if (build) {
      for (const el of build.querySelectorAll('[data-es-card^="main:"], [data-es-card^="sideboard:"]')) {
        const [zone, ...rest] = el.dataset.esCard.split(':');
        seen.set(el.dataset.esCard, { name: rest.slice(0, -1).join(':'), count: countOf(el), part: zone === 'main' ? 'main' : 'side', key: el.dataset.esCard });
      }
      for (const el of document.querySelectorAll('[data-es-card^="land:"]')) {
        const li = el.closest('li');
        const count = Number(li?.querySelector('input')?.value ?? li?.textContent.match(/\d+/)?.[0] ?? 0);
        const name = el.dataset.esCard.slice(5);
        // The board shows the lands added here too: only the copies beyond them come from the pool.
        let added = count;
        for (const [key, c] of seen) {
          if (c.name !== name || c.part !== 'main') continue;
          const both = Math.min(added, c.count);
          added -= both;
          c.count -= both;
          if (!c.count) seen.delete(key);
        }
        if (count) seen.set(el.dataset.esCard, { name, count, part: 'main', basic: true });
      }
      const cards = [...seen.values()];
      const expected = Number(document.querySelector('.es-bd-count b')?.textContent);
      return { mode: 'build', cards, expected, read: cards.reduce((n, c) => n + (c.part === 'main' ? c.count : 0), 0) };
    }
    if (draft) {
      for (const el of draft.querySelectorAll('[data-es-card^="pick:"]')) {
        const name = el.dataset.name ?? el.querySelector('[data-name]')?.dataset.name ?? el.closest('[data-name]')?.dataset.name;
        if (name) seen.set(el.dataset.esCard, { name, count: countOf(el), part: 'main' });
      }
      const cards = [...seen.values()];
      const expected = Number(draft.querySelector('.es-dr-pool-h .es-num span')?.textContent);
      return { mode: 'draft', cards, expected, read: cards.reduce((n, c) => n + c.count, 0) };
    }
    return null;
  }

  // Card data from the public endpoint the site already uses (at most 50 names per request).
  const meta = new Map();
  let fetching = false;
  let retryAt = 0; // after a network error
  const unknown = new Map(); // name without data -> when to ask again
  async function loadMeta(names) {
    const missing = [...new Set(names)].filter((n) => !meta.has(n) && !(Date.now() < unknown.get(n))).sort().slice(0, 40);
    if (!missing.length || fetching || Date.now() < retryAt) return;
    fetching = true;
    try {
      const res = await fetch('/api/public/v1/cards/batch?' + missing.map((n) => 'name=' + encodeURIComponent(n)).join('&'), { credentials: 'omit', signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      for (const { name, card } of (await res.json()).cards) if (card) meta.set(name, { cmc: 0, typeLine: '', colors: [], colorIdentity: [], ...card });
      for (const n of missing) if (!meta.has(n)) unknown.set(n, Date.now() + 30000);
    } catch (_) {
      retryAt = Date.now() + 30000;
    } finally {
      fetching = false;
      setTimeout(tick);
    }
  }

  // ---------- Panel ----------
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const panel = el('aside', 'ul-panel');
  panel.setAttribute('aria-label', 'Summary of your cards');
  const toggle = el('button', 'ul-toggle');
  toggle.type = 'button';
  const body = el('div', 'ul-body');
  const copy = el('button', 'ul-copy', 'Copy list');
  copy.type = 'button';
  const info = el('div');
  body.append(copy, info);
  panel.append(toggle, body);
  let open = true;
  let lastSig = '';
  toggle.addEventListener('click', () => { open = !open; lastSig = ''; tick(); });
  copy.addEventListener('click', async () => {
    const r = readCards();
    if (!r) return;
    try {
      await navigator.clipboard.writeText(U.formatList(r.cards));
      copy.textContent = 'Copied (' + r.cards.reduce((n, c) => n + c.count, 0) + ' cards)';
    } catch (_) {
      copy.textContent = 'Copy failed';
    }
    setTimeout(() => { copy.textContent = 'Copy list'; }, 2000);
  });

  function render(r, grades, why) {
    toggle.textContent = (open ? '▾ ' : '▸ ') + 'Your cards';
    toggle.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
    const s = U.poolStats(r.cards.filter((c) => r.mode === 'draft' || c.part === 'main'), meta);
    info.replaceChildren();
    if (Number.isFinite(r.expected) && r.expected !== r.read) {
      info.append(el('p', 'ul-warn', 'Read ' + r.read + ' cards of ' + r.expected + '. Try the list view.'));
    }
    info.append(el('p', '', s.creatures + ' creatures · ' + s.artifacts + ' artifacts · ' + s.spells + ' other · ' + s.lands + ' lands'));
    const max = Math.max(1, ...s.curve);
    const curve = el('div', 'ul-curve');
    curve.setAttribute('role', 'img');
    curve.setAttribute('aria-label', 'Mana curve: ' + s.curve.map((n, i) => n + ' at mana value ' + i + (i === 6 ? ' or more' : '')).join(', '));
    s.curve.forEach((n, i) => {
      const col = el('span');
      const bar = el('i');
      bar.style.height = Math.round((n / max) * 34) + 'px';
      col.append(el('b', '', n || ''), bar, el('small', '', i === 6 ? '6+' : i));
      curve.append(col);
    });
    info.append(curve);
    const sources = [...'WUBRG'].filter((k) => s.sources[k]).map((k) => k + ' ' + s.sources[k]).join(' · ');
    if (sources) info.append(el('p', '', 'Lands by color: ' + sources));
    if (r.mode === 'draft' && s.total - s.unknown > 0) {
      info.append(el('p', 'ul-head', 'Most playable pairs'));
      for (const p of s.pairs.slice(0, 3)) info.append(el('p', '', p.pair + ': ' + p.playable + ' cards, ' + p.colored + ' colored'));
    }
    if (s.unknown) info.append(el('p', 'ul-note', 'No data for ' + s.unknown + ' cards.'));
    if (r.mode === 'draft') {
      info.append(el('p', 'ul-note', why || '% is how often the card wins when drawn, on Arena. In cubes the grade also counts the place in the MTGO Vintage cube; ~# marks a card with that place only. The order also counts your colors and the picks a card works with (+).'));
    }
    if (grades || r.mode === 'build') {
      const credit = el('p', 'ul-note', 'Win rates from ');
      const link = el('a', '', '17Lands');
      link.href = 'https://www.17lands.com/public_datasets';
      link.target = '_blank';
      link.rel = 'noreferrer';
      credit.append(link);
      info.append(credit);
    }
    if (grades) {
      const list = el('ol', 'ul-best');
      for (const c of grades.cards.slice(0, 5)) {
        const li = el('li', c.off ? 'ul-off' : '');
        const badge = el('b', 'ul-grade', c.grade);
        badge.dataset.ulGrade = c.grade[0];
        const why = c.splash ? 'splash' : c.off ? 'other color' : c.fits.length ? 'fits ' + c.fits.length : c.both ? 'both colors' : c.note;
        const note = el('small', '', why);
        if (!c.off && c.fits.length) li.title = 'Works with ' + c.fits.join(', ');
        li.append(badge, el('span', '', c.name), note);
        list.append(li);
      }
      info.prepend(el('p', 'ul-head', 'Best in pack' + (grades.pair ? ' (you are ' + grades.pair + ')' : '')), list);
    }
  }

  // Grades show only when no other person is, or was, at the table: Endstep's terms forbid tools that give an unfair advantage.
  // If the seats cannot be read, they stay off. A quiet seat is a bot, or a player who left if it has the avatar for that.
  function onlyBots() {
    const others = [...document.querySelectorAll('.es-dr-rs:not(.es-dr-me)')];
    return others.length > 0 && others.every((n) => n.classList.contains('es-dr-quiet') && !n.querySelector('.es-dr-leftav'));
  }

  // Remembers the last drafts: the picks, and if there were ever other people at the table. Returns the latter for this one.
  const drafts = () => JSON.parse(localStorage.getItem('ul-drafts') ?? '[]');
  function rememberTable(picks) {
    if (!document.querySelector('.es-dr-rs:not(.es-dr-me)')) return true;
    const path = location.pathname;
    const all = drafts();
    const people = !onlyBots() || all.some((d) => d.path === path && d.people);
    const next = JSON.stringify([...all.filter((d) => d.path !== path), { path, people, picks }].slice(-10));
    if (next !== JSON.stringify(all)) localStorage.setItem('ul-drafts', next);
    return people;
  }
  // Who was at the table where this pool was drafted: 'bots', 'people' or 'unknown'. The build page cannot see the seats.
  function tableOf(cards) {
    const names = new Set(cards.map((c) => c.name));
    const size = cards.reduce((n, c) => n + (c.basic ? 0 : c.count), 0);
    const found = drafts().filter((d) => d.picks.length * 2 > size && d.picks.every((n) => names.has(n)));
    return !found.length ? 'unknown' : found.some((d) => d.people) ? 'people' : 'bots';
  }

  const rateFor = (names) => U.rater(names, globalThis.UpkeepExtraWinRates, globalThis.UpkeepExtraRank);

  const packCards = () => [...document.querySelectorAll('.es-dr-pk[data-es-pk]')];
  const nameOf = (card) => card.getAttribute('aria-label') ?? '';

  function markPack(grades) {
    const byName = new Map(grades?.cards.map((c) => [c.name, c]));
    const best = grades?.cards[0]?.name;
    for (const card of packCards()) {
      const c = byName.get(nameOf(card));
      if (!c?.note) {
        for (const k of ['ulBadge', 'ulGrade', 'ulBest', 'ulOff']) delete card.dataset[k];
        continue;
      }
      card.dataset.ulBadge = c.grade + '  ' + c.note + (c.fits.length ? '  +' + c.fits.length : '');
      card.dataset.ulGrade = c.grade[0];
      card.toggleAttribute('data-ul-best', c.name === best);
      card.toggleAttribute('data-ul-off', c.off);
    }
  }

  // Grades wait until the pack and the picks have stopped changing and the data of all their cards is here, then stay the same
  // for that pack, so that they do not change under your eyes. After a network error they do without the data.
  let lastCards = '';
  let decided = null;
  function decide(pack, picks, rate) {
    const key = JSON.stringify([pack, picks]);
    if (key !== lastCards) {
      lastCards = key;
      decided = null;
      setTimeout(tick, 200);
    } else if (!decided && (Date.now() < retryAt || [...pack, ...picks].every((n) => meta.has(n) || unknown.has(n)))) {
      decided = U.packGrades(pack, picks, rate, meta);
    }
    return decided;
  }

  function tick() {
    const r = document.documentElement.hasAttribute('data-ul-helper') ? readCards() : null;
    if (!r) {
      panel.remove();
      markPack(null);
      lastSig = '';
      return;
    }
    if (!panel.isConnected) document.body.append(panel);
    // Sorted, because the page can show the same cards in another order.
    const pack = r.mode === 'draft' ? packCards().map(nameOf).sort() : [];
    const picks = r.cards.flatMap((c) => Array(c.count).fill(c.name)).sort();
    loadMeta([...picks, ...pack]);
    const rate = rateFor([...picks, ...pack]);
    const people = r.mode === 'draft' && rememberTable(picks);
    const known = pack.filter((n) => rate(n) || U.isBasic(n)).length;
    const off = r.mode !== 'draft' ? ''
      : people ? 'Grades off: there are, or were, other people at the table.'
      : known < pack.length / 2 ? 'Grades off: too few of these cards have a grade.' : '';
    const grades = pack.length && !off ? decide(pack, picks, rate) : null;
    const why = off || (pack.length && !grades ? 'Reading the pack...' : '');
    markPack(grades);
    const sig = JSON.stringify([r, grades, why, open, meta.size]);
    if (sig !== lastSig) {
      lastSig = sig;
      render(r, grades, why);
    }
    U.helper.onTick?.(r);
  }

  U.helper = { readCards, meta, el, body, info, rateFor, tableOf }; // for deck-builder.content.js, which adds onTick
  setInterval(tick, 1000);
})();
