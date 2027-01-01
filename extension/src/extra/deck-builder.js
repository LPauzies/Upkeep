// Deck builder: reads a pasted list, works out which cards to move, suggests 40 cards from a limited pool.
// The deck choice and the mana base follow MTGA_Draft_17Lands (MIT, see THIRD-PARTY.md), simplified.
(() => {
  const U = globalThis.UpkeepExtra;
  const BASICS = { W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest' };

  // Section titles, as "Deck", "// Sideboard", "Creatures (12)".
  const TITLE = /^(?:\/\/|#)?\s*(deck|main ?(?:deck|board)?|commander|companion|about|side ?(?:deck|board)?|maybeboard|creatures?|spells?|instants?|sorcery|sorceries|artifacts?|enchantments?|planeswalkers?|lands?)\s*:?\s*(?:\(\d+\)|\d+)?:?$/i;

  // "2 Island", "2x Island", "Island x2", "Island (LEA) 288" -> main deck as [{ name, count }].
  // Without a "Sideboard" line, the sideboard is whatever follows an empty line once there are 40 cards.
  function parseList(text) {
    const main = [];
    let total = 0;
    let skip = ''; // 'side' up to the next "Deck" title, 'block' up to the next title or empty line
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      const title = TITLE.exec(line)?.[1].toLowerCase();
      if (title) {
        if (/^(side|maybe)/.test(title)) skip = 'side';
        else if (/^(companion|about)/.test(title)) skip = 'block';
        else if (skip === 'block' || /^(deck|main)/.test(title)) skip = '';
        continue;
      }
      if (!line) {
        if (skip === 'block') skip = '';
        else if (total >= 40) skip = 'side';
        continue;
      }
      if (skip || /^(\/\/|#|SB:)/i.test(line)) continue;
      const card = line.replace(/ +(\([A-Z0-9]+\)|\[[^\]]*\]).*$/i, '');
      const [, before, rest] = /^(?:(\d+)x?\s+)?(.+)$/i.exec(card);
      const [, name, after] = before ? [null, rest] : /^(.+?)(?:\s+x(\d+))?$/i.exec(rest);
      const count = Number(before ?? after ?? 1);
      main.push({ name: name.replace(/(\w)\/(\w)/, '$1 // $2'), count });
      total += count;
    }
    return main;
  }

  // What to change to get from the cards on screen to the wanted main deck.
  // cards: readCards() entries. Returns copies to move out and in, basic lands to add (or remove, if negative), and missing cards.
  function planDeck(main, cards) {
    const want = new Map();
    for (const c of main) want.set(U.frontName(c.name), { name: c.name, count: (want.get(U.frontName(c.name))?.count ?? 0) + c.count });
    const have = new Map();
    for (const c of cards) {
      const h = have.get(U.frontName(c.name)) ?? { name: c.name, main: 0, side: 0, basic: 0 };
      h[c.basic ? 'basic' : c.part] += c.count;
      have.set(U.frontName(c.name), h);
    }
    const plan = { out: [], in: [], basics: [], missing: [] };
    for (const key of new Set([...have.keys(), ...want.keys()])) {
      const h = have.get(key) ?? { name: want.get(key).name, main: 0, side: 0, basic: 0 };
      const count = want.get(key)?.count ?? 0;
      const fromPool = Math.min(count, h.main + h.side);
      if (h.main > fromPool) plan.out.push({ name: h.name, count: h.main - fromPool });
      if (h.main < fromPool) plan.in.push({ name: h.name, count: fromPool - h.main });
      const rest = count - fromPool;
      if (U.isBasic(key) || h.basic) {
        const name = Object.values(BASICS).find((b) => b.toLowerCase() === key) ?? h.name; // or a snow-covered one, if the page has it
        if (rest !== h.basic) plan.basics.push({ name, count: rest - h.basic });
      } else if (rest) plan.missing.push({ name: h.name, count: rest });
    }
    return plan;
  }

  const draftOnly = (m) => /draft this card face up|as you draft/i.test(m.oracleText ?? '');
  // What wins, from a regression on 1.1 million 17Lands games (207,000 decks, same skill of the player). In points of win rate:
  // one standard deviation more in the average win rate of the spells; an average play rate of 100% instead of 0%;
  // the cost of a splash; the bonus of a single color. Curve, creature count and dual lands moved it too little to count.
  const WEIGHTS = { cube: { win: 4.7, play: 42, splash: 0.9, mono: 2.8 }, set: { win: 8, play: 30, splash: 2.6, mono: 2 } };
  const makesMana = (m) => /Artifact/.test(m.typeLine) && m.cmc <= 3 && /\{T\}: Add/.test(m.oracleText ?? '');

  // The best decks of 40 from the pool, best first: [{ colors, splash, points, main: [{ name, count }], spells, lands, basics }].
  // `points` is the expected difference in win rate, in percent, from the first one (0, then negative).
  function suggestDecks(cards, rate, meta, how = 3) {
    const inDeck = (c) => !c.basic && !U.isBasic(c.name) && meta.has(c.name) && !/^Conspiracy/.test(meta.get(c.name).typeLine);
    const pool = cards.filter(inDeck).flatMap((c) => Array(c.count).fill(c.name));
    const cube = rate.source === 'cube';
    const w = cube ? WEIGHTS.cube : WEIGHTS.set;
    const points = new Map(pool.map((n) => {
      const r = draftOnly(meta.get(n)) ? null : rate(n);
      return [n, w.win * (r?.z ?? -1) + w.play * (r?.play ?? 0.3)];
    }));
    const byPoints = (x, y) => points.get(y) - points.get(x);
    const allLands = pool.filter((n) => U.isLand(meta.get(n)));
    // Cards that ask for colorless mana, {C}, need at least three cards that make it.
    const colorless = pool.filter((n) => /\badd [^.]*\{C\}/i.test(meta.get(n).oracleText ?? '')).length >= 3;
    const spells = pool.filter((n) => !U.isLand(meta.get(n)) && (colorless || !meta.get(n).manaCost?.includes('{C}'))).sort(byPoints);

    const options = [];
    const bases = [...'WUBRG'].flatMap((a, i, all) => [a, ...all.slice(i + 1).map((b) => a + b)]);
    for (const colors of bases) {
      const castable = spells.filter((n) => !U.offColorMana(meta.get(n), colors));
      // One land less for every two mana artifacts.
      const rocks = castable.slice(0, 23).filter((n) => makesMana(meta.get(n))).length;
      const landCount = Math.max(15, (cube ? 16 : 17) - Math.floor(rocks / 2));
      const size = 40 - landCount;
      const chosen = castable.slice(0, size);
      if (chosen.length < 15) continue;
      const add = (splash, deck) => options.push({
        colors, splash, landCount, chosen: deck,
        total: deck.reduce((s, n) => s + points.get(n), 0) / size + (colors.length === 1 ? w.mono : 0) - (splash ? w.splash : 0),
      });
      add('', chosen);
      if (colors.length === 1) continue;
      // Splash: up to three cards of one more color with a single symbol of it, if at least two lands make it along with your colors.
      for (const k of 'WUBRG') {
        if (colors.includes(k)) continue;
        const fixes = (list) => list.includes(k) && [...colors].some((c) => list.includes(c));
        if (allLands.filter((n) => fixes(U.landColors(meta.get(n), [], colors + k))).length < 2) continue;
        const extra = spells.filter((n) => U.offColorMana(meta.get(n), colors) === 1 && !U.offColorMana(meta.get(n), colors + k)).slice(0, 3);
        const deck = [...chosen, ...extra].sort(byPoints).slice(0, size);
        if (deck.some((n) => extra.includes(n))) add(k, deck);
      }
    }
    // Decks short of spells (filled with basic lands) only when there is nothing better.
    const missing = (o) => Math.max(0, 40 - o.landCount - o.chosen.length - 1);
    options.sort((x, y) => missing(x) - missing(y) || y.total - x.total);

    const decks = [];
    for (const o of options.filter((o) => missing(o) === missing(options[0]))) {
      const deck = { colors: o.colors, splash: o.splash, points: o.total - options[0].total, ...withLands(o) };
      // Skip a deck with fewer than three cards, basic lands aside, that a better one does not have.
      const extra = (d) => deck.main.reduce((s, c) => s + (U.isBasic(c.name) ? 0 : Math.max(0, c.count - (d.main.find((m) => m.name === c.name)?.count ?? 0))), 0);
      if (decks.every((d) => extra(d) >= 3)) decks.push(deck);
      if (decks.length === how) break;
    }
    return decks;

    function withLands({ colors, splash, chosen, landCount }) {
      const wanted = colors + splash;
      const useful = (list) => [...wanted].filter((k) => list.includes(k)).length >= 2;
      const isFetch = (n) => /search your library for/i.test(meta.get(n).oracleText ?? '');
      const makes = (n) => U.landColors(meta.get(n), [], wanted);
      const duals = allLands.filter((n) => !isFetch(n) && useful(makes(n)));
      const dualMetas = duals.map((n) => meta.get(n));
      const reach = (n) => U.landColors(meta.get(n), isFetch(n) ? dualMetas : [], wanted);
      const fetches = allLands.filter((n) => isFetch(n) && useful(reach(n)));
      // Lands without colored mana take up a colored source: at most two, and only ones that usually make the deck.
      const utility = allLands.filter((n) => !makes(n).length && (rate(n)?.play ?? 0) >= 0.75).sort(byPoints).slice(0, 2);
      const lands = [...duals, ...fetches, ...utility].slice(0, landCount);

      // Each basic goes to the color furthest from the sources it needs, then to the one with the most mana symbols per source.
      const pips = Object.fromEntries([...wanted].map((k) => [k, 0]));
      for (const n of chosen) {
        const m = meta.get(n);
        const symbols = m.manaCost ? [...m.manaCost.matchAll(/\{([^}]+)\}/g)].map(([, s]) => s) : m.colors;
        for (const s of symbols) if (!s.includes('P')) for (const k of wanted) if (s.includes(k)) pips[k] += 1;
      }
      const sources = Object.fromEntries([...wanted].map((k) => [k, lands.filter((n) => reach(n).includes(k)).length]));
      const NEEDS = [[0, 0], [1, 3], [3, 4], [5, 5], [8, 7], [Infinity, 8]]; // up to so many symbols: so many sources
      const need = (k) => Math.max(0, (k === splash ? 3 : NEEDS.find(([max]) => pips[k] <= max)[1]) - sources[k]);
      const load = (k) => (k === splash ? 0 : pips[k] / (sources[k] + 1));
      const basics = {};
      for (let i = lands.length; i < 40 - chosen.length; i++) {
        const k = [...wanted].sort((x, y) => need(y) - need(x) || load(y) - load(x))[0];
        sources[k] += 1;
        basics[BASICS[k]] = (basics[BASICS[k]] ?? 0) + 1;
      }
      // A good land of a single color (Karakas) takes the place of a basic land.
      for (const n of allLands) {
        const [k, more] = makes(n);
        if (!k || more || isFetch(n) || !basics[BASICS[k]] || !((rate(n)?.play ?? 0) >= 0.75)) continue;
        basics[BASICS[k]] -= 1;
        if (!basics[BASICS[k]]) delete basics[BASICS[k]];
        lands.push(n);
      }
      const main = new Map(Object.entries(basics));
      for (const n of [...chosen, ...lands]) main.set(n, (main.get(n) ?? 0) + 1);
      return { spells: chosen.length, lands: 40 - chosen.length, basics, main: [...main].map(([name, count]) => ({ name, count })) };
    }
  }

  Object.assign(U, { parseList, planDeck, suggestDecks });
})();
