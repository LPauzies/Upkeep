// Draft and deck helper: card list, curve, colors and pick grades.
(() => {
  const U = globalThis.UpkeepExtra;
  function formatList(cards) {
    const block = (part) => {
      const n = new Map();
      for (const c of cards) if ((c.part === 'side') === (part === 'side')) n.set(c.name, (n.get(c.name) ?? 0) + c.count);
      return [...n].map(([name, count]) => count + ' ' + name).join('\n');
    };
    return [block('main'), block('side')].filter(Boolean).join('\n\n') + '\n';
  }

  // meta: Map name -> { cmc, typeLine, colors, colorIdentity }
  function poolStats(cards, meta) {
    const s = { total: 0, unknown: 0, lands: 0, creatures: 0, artifacts: 0, spells: 0, curve: [0, 0, 0, 0, 0, 0, 0], sources: {}, pairs: [] };
    const nonland = [];
    for (const c of cards) {
      s.total += c.count;
      const m = meta.get(c.name);
      if (!m) { s.unknown += c.count; continue; }
      if (/\bLand\b/.test(m.typeLine.split('//')[0])) {
        s.lands += c.count;
        for (const k of m.colorIdentity) s.sources[k] = (s.sources[k] ?? 0) + c.count;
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

  // Letter grades in the style of 17lands, from the card's rank in the cube (rank.js), not from win rates.
  const GRADES = [[0.97, 'A+'], [0.9, 'A'], [0.82, 'A-'], [0.72, 'B+'], [0.6, 'B'], [0.48, 'B-'], [0.37, 'C+'], [0.26, 'C'], [0.16, 'C-'], [0.1, 'D+'], [0.05, 'D']];
  // Adjustments on the same 0-1 scale. They change the order and the advice, never the letter.
  const offColor = (coloredPicks) => Math.min(0.5, 0.05 * coloredPicks); // grows as your colors settle
  const SPLASH = 0.82; // A- or better: worth a splash, if it asks for a single off-color mana
  const PER_PARTNER = 0.05; // for each pick that works with the card, up to MAX_SYNERGY
  const MAX_SYNERGY = 0.2;
  const BOTH_COLORS = 0.1; // a land that makes both of your colors

  // Two halves of a plan, read from type line and rules text: a card fits with the picks of the other half.
  const isBig = (m) => /Creature/.test(m.typeLine) && m.cmc >= 6;
  const isLand = (m) => /\bLand\b/.test(m.typeLine.split('//')[0]);
  const PLANS = [
    [(m) => /creature card[^.]*(graveyard|hand)[^.]*\b(onto|to) the battlefield|creature card in a graveyard/i.test(m.oracleText), isBig],
    [(m) => /artifacts? (you control|spell|card)|sacrifice an artifact|target artifact card/i.test(m.oracleText), (m) => /Artifact/.test(m.typeLine) && !isLand(m)],
    [(m) => /instant (or|and) sorcery|noncreature spell|\bstorm\b|\bprowess\b/i.test(m.oracleText), (m) => /Instant|Sorcery/.test(m.typeLine)],
    [(m) => /sacrifice (a|another) creature|creatures you control get/i.test(m.oracleText), (m) => /create [^.]*creature tokens?/i.test(m.oracleText)],
    [(m) => /additional land|lands? (card )?from your graveyard|landfall/i.test(m.oracleText), (m) => isLand(m) && /sacrifice [^.]*: search your library/i.test(m.oracleText)],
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
    const missing = (cost) => [...cost.matchAll(/\{([^}]+)\}/g)].filter(([, s]) => /[WUBRG]/.test(s) && !/P|2/.test(s) && ![...pair].some((k) => s.includes(k))).length;
    return Math.min(...costs.map(missing));
  }

  function packGrades(pack, picks, ranks, meta) {
    const total = Math.max(...Object.values(ranks)); // the size of the cube
    const value = (name) => (ranks[frontName(name)] ? 1 - (ranks[frontName(name)] - 1) / total : null);
    const colorsOf = (name) => {
      const m = meta.get(name);
      return m ? (isLand(m) ? m.colorIdentity : m.colors) : [];
    };
    // Your colors: the pair with the best colored picks, once there are at least four.
    const colored = picks.filter((n) => colorsOf(n).length && !isLand(meta.get(n)));
    let pair = '';
    if (colored.length >= 4) {
      let best = 0;
      for (const a of 'WUBRG') for (const b of 'WUBRG'.split(a)[1]) {
        const sum = colored.filter((n) => colorsOf(n).every((k) => k === a || k === b)).reduce((s, n) => s + (value(n) ?? 0.05), 0);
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
      const fits = off ? [] : partners(name, picks.filter((p) => !pair || colorsOf(p).every((k) => pair.includes(k))), meta);
      const score = v === null ? -1 : v - penalty + (both ? BOTH_COLORS : 0) + Math.min(MAX_SYNERGY, PER_PARTNER * fits.length);
      return { name, rank: ranks[frontName(name)] ?? null, grade: v === null ? '?' : (GRADES.find(([min]) => v >= min)?.[1] ?? 'F'), off, splash, both, fits, score };
    }).sort((x, y) => y.score - x.score);
    return { pair, cards };
  }

  const frontName = (name) => name.split(' // ')[0].trim().toLowerCase();

  U.register({ flag: 'helper', clean: (raw) => ({ helper: raw.helper === true }) });
  Object.assign(U, { formatList, poolStats, packGrades, frontName });
})();
