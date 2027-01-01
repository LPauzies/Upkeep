// Draft and deck helper: card list, curve, colors and pick grades.
(() => {
  const U = globalThis.UpkeepExtra;
  function formatList(cards) {
    const block = (part) => {
      const n = new Map();
      for (const c of cards) if ((c.part === 'side') === (part === 'side')) n.set(c.name, (n.get(c.name) ?? 0) + c.count);
      return [...n].map(([name, count]) => count + ' ' + name).join('\n');
    };
    const side = block('side');
    return [block('main'), side && 'Sideboard\n' + side].filter(Boolean).join('\n\n') + '\n';
  }

  // meta: Map name -> { cmc, typeLine, colors, colorIdentity }
  function poolStats(cards, meta) {
    const s = { total: 0, unknown: 0, lands: 0, creatures: 0, artifacts: 0, spells: 0, curve: [0, 0, 0, 0, 0, 0, 0], sources: {}, pairs: [] };
    const nonland = [];
    for (const c of cards) {
      s.total += c.count;
      const m = meta.get(c.name);
      if (!m) { s.unknown += c.count; continue; }
      if (isLand(m)) {
        s.lands += c.count;
        for (const k of landColors(m)) s.sources[k] = (s.sources[k] ?? 0) + c.count;
        continue;
      }
      nonland.push([c, m]);
      s.curve[Math.min(6, Math.floor(m.cmc))] += c.count;
      if (/Creature/.test(m.typeLine)) s.creatures += c.count;
      else if (/Artifact/.test(m.typeLine)) s.artifacts += c.count;
      else s.spells += c.count;
    }
    const W = 'WUBRG';
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) {
      const pair = W[a] + W[b];
      const fits = nonland.filter(([, m]) => !offColorMana(m, pair));
      s.pairs.push({ pair, playable: fits.reduce((n, [c]) => n + c.count, 0), colored: fits.reduce((n, [c, m]) => n + (m.colors.length ? c.count : 0), 0) });
    }
    s.pairs.sort((x, y) => y.playable - x.playable);
    return s;
  }

  // Colors of mana a land can give you, from its basic types and its "Add ..." text: the color identity also counts what its other
  // abilities cost. A fetch land counts for the basic types it looks for, and for the other colors of the `lands` (metas) of
  // those types. A land with a color of your choice (Thriving Isle) makes all the `wanted` colors, if its own color is one of them.
  const TYPES = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' };
  function landColors(m, lands = [], wanted = '') {
    const text = m.oracleText ?? '';
    if (/mana (of|in) any |any combination of colors|choose a basic land type/i.test(text)) return [...'WUBRG'];
    if (/search your library for (a|up to \w+) basic land/i.test(text) && !/destroy target/i.test(text)) return [...'WUBRG'];
    const colors = new Set(Object.keys(TYPES).filter((type) => m.typeLine.includes(type)).map((type) => TYPES[type]));
    for (const [, added] of text.matchAll(/\badd ([^.]*)/gi)) for (const [, k] of added.matchAll(/\{([WUBRG])\}/g)) colors.add(k);
    if (!text && !colors.size) for (const k of m.colorIdentity) colors.add(k);
    if (/mana of the chosen color/i.test(text) && [...colors].every((k) => wanted.includes(k))) for (const k of wanted) colors.add(k);
    const target = /search your library for an? ([^.]*?) card/i.exec(text)?.[1] ?? '';
    for (const [type, k] of Object.entries(TYPES)) {
      if (!target.includes(type)) continue;
      colors.add(k);
      for (const l of lands) if (l.typeLine.includes(type)) for (const other of landColors(l)) colors.add(other);
    }
    return [...'WUBRG'].filter((k) => colors.has(k));
  }

  // How good a card is, from 0 to 1, and what to show for it. Win rates (winrates.js) come first: 0.5 is the average card
  // of the set. In a cube they are averaged with the card's place in the cube (rank.js), because win rates alone reward
  // aggressive cards and punish the ones that are hard to play (Vampiric Tutor would get a D). "~" marks the place alone.
  // For the deck builder also: z, the win rate in standard deviations from the average, and play, how often it makes the deck.
  function rater(names, tables, ranks) {
    const real = names.filter((n) => !isBasic(n));
    const share = (cards) => real.filter((n) => frontName(n) in cards).length / Math.max(1, real.length);
    // A set is recognized by its cards (the tables lack the least played ones); everything else is treated as a cube.
    const set = tables.filter((t) => !t.cube && share(t.cards) >= 0.6).sort((a, b) => share(b.cards) - share(a.cards))[0];
    const table = set ?? tables.find((t) => t.cube);
    const total = Math.max(...Object.values(ranks)); // the size of the cube
    const rate = (name) => {
      const n = frontName(name);
      const [win, play] = table?.cards[n] ?? []; // win rate, and how often it makes the deck, in percent
      const byWins = win === undefined ? null : 1 / (1 + Math.exp((-1.7 * (win - table.mean)) / table.sd)); // close to the normal curve
      const byPlace = set || !ranks[n] ? null : 1 - (ranks[n] - 1) / total;
      if (byWins === null) {
        if (byPlace === null) return null;
        const v = Math.min(0.99, Math.max(0.01, byPlace));
        return { value: byPlace, note: '~#' + ranks[n], z: Math.log(v / (1 - v)) / 1.7, play: 0.5 + 0.5 * v };
      }
      const value = byPlace === null ? byWins : (byWins + byPlace) / 2;
      return { value, note: win.toFixed(1) + '%', z: (win - table.mean) / table.sd, play: play / 100 };
    };
    return Object.assign(rate, { source: set?.label ?? 'cube' });
  }

  // Letter grades in the style of 17Lands, from the value above.
  const GRADES = [
    [0.97, 'A+'], [0.9, 'A'], [0.82, 'A-'], [0.72, 'B+'], [0.6, 'B'], [0.48, 'B-'],
    [0.37, 'C+'], [0.26, 'C'], [0.16, 'C-'], [0.1, 'D+'], [0.05, 'D'],
  ];
  // Adjustments on the same 0-1 scale. They change the order and the advice, never the letter.
  const offColor = (coloredPicks) => Math.min(0.5, 0.05 * coloredPicks); // grows as your colors settle
  const SPLASH = 0.82; // A- or better: worth a splash, if it asks for a single off-color mana
  const PER_PARTNER = 0.05; // for each pick that works with the card, up to MAX_SYNERGY
  const MAX_SYNERGY = 0.2;
  // Lands of two or more colors: their win rate is that of the decks in those colors, so it does not say how much you need one.
  // On 17Lands one more of them adds 0.2 points of win rate at most: like a modest card if it makes both of your colors,
  // else little better than a basic land. The rest comes from its own value.
  const FIXING = { both: 0.35, other: 0.1, own: 0.2 };

  // Two halves of a plan, read from type line and rules text: a card fits with the picks of the other half.
  const isBig = (m) => /Creature/.test(m.typeLine) && m.cmc >= 6;
  const isLand = (m) => /\bLand\b/.test(m.typeLine.split('//')[0]);
  const PLANS = [
    [(m) => /creature card[^.]*(graveyard|hand)[^.]*\b(onto|to) the battlefield|creature card in a graveyard/i.test(m.oracleText), isBig],
    [(m) => /artifacts? (you control|spell|card)|sacrifice an artifact|target artifact card/i.test(m.oracleText),
      (m) => /Artifact/.test(m.typeLine) && !isLand(m)],
    [(m) => /instant (or|and) sorcery|noncreature spell|\bstorm\b|\bprowess\b/i.test(m.oracleText), (m) => /Instant|Sorcery/.test(m.typeLine)],
    [(m) => /sacrifice (a|another) creature|creatures you control get/i.test(m.oracleText), (m) => /create [^.]*creature tokens?/i.test(m.oracleText)],
    [(m) => /additional land|lands? (card )?from your graveyard|landfall/i.test(m.oracleText),
      (m) => isLand(m) && /sacrifice [^.]*: search your library/i.test(m.oracleText)],
  ];
  function partners(name, picks, meta) {
    const m = meta.get(name);
    if (!m) return [];
    const [text, found] = [(x) => ({ ...x, oracleText: x.oracleText ?? '' }), new Set()];
    const card = text(m);
    for (const [a, b] of PLANS) for (const [mine, other] of [[a, b], [b, a]]) {
      if (mine(card)) for (const p of picks) if (p !== name && meta.has(p) && other(text(meta.get(p)))) found.add(p);
    }
    return [...found];
  }

  // Mana symbols you cannot pay with your pair. Hybrid mana with one of your colors, {2/W} and Phyrexian mana are fine.
  // Of a split or adventure card the easier half counts.
  function offColorMana(m, pair) {
    if (!m) return 0;
    const costs = m.manaCost?.split('//').filter((cost) => cost.includes('{')) ?? [];
    if (!costs.length) return m.colors.filter((k) => !pair.includes(k)).length;
    const unpayable = ([, s]) => /[WUBRG]/.test(s) && !/P|2/.test(s) && ![...pair].some((k) => s.includes(k));
    const missing = (cost) => [...cost.matchAll(/\{([^}]+)\}/g)].filter(unpayable).length;
    return Math.min(...costs.map(missing));
  }

  function packGrades(pack, picks, rate, meta) {
    let pair = '';
    const value = (name) => rate(name)?.value ?? null;
    const lands = picks.filter((n) => meta.has(n) && isLand(meta.get(n))).map((n) => meta.get(n));
    const colorsOf = (name) => {
      const m = meta.get(name);
      return m ? (isLand(m) ? landColors(m, lands, pair) : m.colors) : [];
    };
    const playable = (name, two) => (isLand(meta.get(name)) ? colorsOf(name).every((k) => two.includes(k)) : !offColorMana(meta.get(name), two));
    // Your colors: the pair with the best colored picks, once there are at least four.
    const colored = picks.filter((n) => colorsOf(n).length && !isLand(meta.get(n)));
    if (colored.length >= 4) {
      let best = 0;
      for (const a of 'WUBRG') for (const b of 'WUBRG'.split(a)[1]) {
        const sum = colored.filter((n) => playable(n, a + b)).reduce((s, n) => s + (value(n) ?? 0.05), 0);
        if (sum > best) [best, pair] = [sum, a + b];
      }
    }
    const cards = pack.map((name) => {
      const v = value(name);
      const mine = colorsOf(name).filter((k) => pair.includes(k)).length;
      // A land is fine even if it gives only one of your colors.
      const land = meta.has(name) && isLand(meta.get(name));
      const offMana = pair === '' || land ? 0 : offColorMana(meta.get(name), pair);
      const off = land ? pair !== '' && colorsOf(name).length > 0 && !mine : offMana > 0;
      const splash = off && !land && offMana === 1 && v >= SPLASH;
      // Half the penalty for a splash or a card that shares a color with you, more for the others.
      const penalty = off ? offColor(colored.length) * (splash || mine ? 0.5 : 1.5) : 0;
      const both = mine === 2 && land;
      // Off-color partners do not count: you will not play them together.
      const fits = off ? [] : partners(name, picks.filter((p) => !pair || !meta.has(p) || playable(p, pair)), meta);
      const base = land && colorsOf(name).length > 1 ? (both ? FIXING.both : FIXING.other) + FIXING.own * v : v;
      const score = v === null ? -1 : base - penalty + Math.min(MAX_SYNERGY, PER_PARTNER * fits.length);
      return { name, note: rate(name)?.note ?? '', grade: v === null ? '?' : (GRADES.find(([min]) => v >= min)?.[1] ?? 'F'), off, splash, both, fits, score };
    }).sort((x, y) => y.score - x.score);
    return { pair, cards };
  }

  const frontName = (name) => name.split(' // ')[0].trim().toLowerCase().replaceAll('’', "'");
  const isBasic = (name) => Object.keys(TYPES).some((type) => type.toLowerCase() === frontName(name));

  U.register({
    flag: 'helper',
    clean: (raw) => ({ helper: raw.helper === true }),
    options: [U.onOff('helper', 'Draft & Deck Helper', 'Pick grades when every other seat is a bot, plus curve, colors and list of your deck, and suggested decks after a bot draft.')],
  });
  Object.assign(U, { formatList, poolStats, packGrades, frontName, rater, landColors, isLand, isBasic, offColorMana, partners });
})();
