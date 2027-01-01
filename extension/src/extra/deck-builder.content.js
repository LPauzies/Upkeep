// "Suggest decks" and "Paste list" in the helper's panel. Moves the cards with the page's own gestures (double click on a card,
// + and - of the basic lands) and never saves: that stays with you.
(() => {
  const U = globalThis.UpkeepExtra;
  const { readCards, meta, el, body, info, rateFor, tableOf } = U.helper;
  const button = (text, onClick) => {
    const b = el('button', 'ul-copy', text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  };

  const box = el('div');
  const suggest = button('Suggest decks', showSuggestions);
  const why = el('p', 'ul-note');
  const paste = button('Paste list', showPaste);
  const work = el('div');
  const undo = button('Put it back as it was', () => apply(original, true));
  undo.hidden = true;
  const status = el('p', 'ul-note');
  status.setAttribute('role', 'status');
  box.append(suggest, why, paste, work, undo, status);
  body.insertBefore(box, info);

  let busy = false;
  let original = null; // the main deck before the first Apply
  let page = '';
  U.helper.onTick = (r) => {
    if (!busy && page !== location.pathname) {
      page = location.pathname;
      original = null;
      undo.hidden = true;
      work.replaceChildren();
      status.textContent = '';
    }
    // Limited decks only: the counter reads "45 / 40".
    const limited = r.mode === 'build' && /\/\s*40\b/.test(document.querySelector('.es-bd-count')?.textContent ?? '');
    box.hidden = !limited;
    if (!limited) return;
    const table = tableOf(r.cards);
    suggest.hidden = table !== 'bots';
    why.hidden = table === 'bots';
    why.textContent = table === 'people' ? 'No suggestions: there were other people at the table.'
      : 'No suggestions: they need a draft against bots, made in this browser with the helper on.';
  };

  function showSuggestions() {
    if (busy) return;
    const cards = readCards()?.cards ?? [];
    const names = cards.flatMap((c) => (c.basic ? [] : Array(c.count).fill(c.name)));
    const decks = U.suggestDecks(cards, rateFor(names), meta);
    work.replaceChildren();
    status.textContent = '';
    if (names.some((n) => !meta.has(n))) status.textContent = 'Some cards have no data yet and are left out. Try again in a few seconds.';
    if (!decks.length) {
      status.textContent = 'Not enough playable cards for a deck.';
      return;
    }
    decks.forEach((d, i) => {
      const basics = Object.entries(d.basics).map(([n, c]) => c + ' ' + n).join(', ');
      const inDeck = new Map(d.main.map((m) => [m.name, m.count]));
      const out = names.filter((n) => !inDeck.get(n) || !inDeck.set(n, inDeck.get(n) - 1));
      const copies = (n) => out.filter((o) => o === n).length;
      const name = d.colors + (d.splash ? ' + ' + d.splash : '');
      const apart = i ? ' (' + (d.points > -0.05 ? 'same' : d.points.toFixed(1) + '%') + ')' : ' (best)';
      const use = button('Apply ' + name, () => apply(d.main));
      work.append(
        el('p', 'ul-head', name + apart),
        el('p', '', d.spells + ' spells, ' + d.lands + ' lands' + (basics ? ' (with ' + basics + ')' : '')),
        el('p', 'ul-note', 'Left out: ' + ([...new Set(out)].map((n) => (copies(n) > 1 ? copies(n) + ' ' : '') + n).join(', ') || 'nothing')),
        use,
      );
    });
    work.append(el('p', 'ul-note', '% is the expected difference in games won, estimated from 17Lands games.'));
  }

  function showPaste() {
    if (busy) return;
    status.textContent = '';
    const text = el('textarea', 'ul-list');
    text.rows = 6;
    text.placeholder = '1 Tinker\n3 Island';
    text.setAttribute('aria-label', 'Deck list');
    work.replaceChildren(text, button('Apply', () => {
      const main = U.parseList(text.value);
      if (!main.length) status.textContent = 'The list is empty.';
      else if (deckSize(main) > 100) status.textContent = 'The list is too long: 100 cards at most.';
      else apply(main);
    }));
    text.focus();
  }

  const signature = () => JSON.stringify(readCards()?.cards ?? null);
  // Does one gesture and waits for the page to follow.
  async function act(gesture) {
    const before = signature();
    gesture();
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 25));
      if (signature() !== before) return true;
    }
    return false;
  }

  function nextGesture(plan, cards) {
    // Lands to remove go first: then the copies left on the board are the ones of the pool.
    const fewer = plan.basics.find((c) => c.count < 0);
    const move = fewer ? null : plan.in[0] ?? plan.out[0];
    if (move) {
      const from = plan.in[0] ? 'side' : 'main';
      const key = cards.find((c) => c.name === move.name && c.part === from && !c.basic)?.key;
      const card = key && document.querySelector('.es-bd-board [data-es-card="' + CSS.escape(key) + '"]');
      return card && (() => card.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })));
    }
    const land = fewer ?? plan.basics[0];
    const plus = land && document.querySelector('[aria-label="One ' + (land.count > 0 ? 'more ' : 'fewer ') + land.name + '"]');
    return plus && (() => plus.click());
  }

  const deckSize = (list) => list.reduce((n, c) => n + Math.abs(c.count), 0);

  async function apply(main, undoing = false) {
    if (busy) return;
    const start = readCards();
    if (!start) return;
    busy = true;
    const page = location.pathname;
    const here = () => location.pathname === page && document.documentElement.hasAttribute('data-ul-helper');
    // Kept until an undo succeeds, so that a second Apply or a failure does not lose it.
    const before = original;
    original ??= start.cards.filter((c) => c.part === 'main').map(({ name, count }) => ({ name, count }));
    let plan = U.planDeck(main, start.cards);
    const steps = deckSize([...plan.in, ...plan.out, ...plan.basics]);
    let done = 0;
    let ok = true;
    while (ok && plan.in.length + plan.out.length + plan.basics.length) {
      status.textContent = 'Moving cards: ' + done + ' of ' + steps;
      const cards = here() && readCards()?.cards;
      const gesture = done < steps && cards && nextGesture(plan, cards);
      ok = !!gesture && await act(gesture) && here();
      if (!ok) break;
      done += 1;
      plan = U.planDeck(main, readCards()?.cards ?? []);
    }
    busy = false;
    if (undoing ? ok : !done) original = undoing ? null : before;
    if (document.activeElement === undo && !original) paste.focus();
    undo.hidden = !original;
    const total = deckSize((readCards()?.cards ?? []).filter((c) => c.part === 'main'));
    status.textContent = (ok ? 'Done: ' + total + ' cards in the deck. Check it, then press Save deck.'
      : here() ? 'Stopped: a card did not move. Try the Stacks view, then Apply again.' : 'Stopped: the page changed.')
      + (plan.missing.length ? ' Not in your pool: ' + plan.missing.map((c) => c.count + ' ' + c.name).join(', ') + '.' : '');
  }
})();
