// App themes: ready-made schemes, or color by color, for menus, draft, decks and matches.
(() => {
  const U = globalThis.UpkeepExtra;

  // Match areas to recolor one by one: they win over the theme. "def" only fills the color picker.
  const COLORS = [
    { id: 'hand', label: 'Your Hand', title: 'Background behind the cards in your hand', prop: '--ul-hand', def: '#0b0e14' },
    { id: 'rail', label: 'Side Rails', title: 'Left and right columns', prop: '--upkeep-bg-rail', def: '#111620' },
    { id: 'surface', label: 'Panels', title: 'Panels, dialogs and menus in a match', prop: '--upkeep-bg-surface', def: '#161c28' },
    { id: 'elevated', label: 'Raised Boxes', title: 'Title bars and raised boxes', prop: '--upkeep-bg-elevated', def: '#1e2636' },
    { id: 'button', label: 'Buttons', title: 'Buttons in a match', prop: '--upkeep-btn-bg', def: '#232d40' },
    { id: 'void', label: 'Backdrop', title: 'Backdrop behind every match panel', prop: '--upkeep-bg-void', def: '#0b0e14' },
    { id: 'accent', label: 'Match Accent', title: 'Accent color in a match', prop: '--upkeep-gold', def: '#c9a45c' },
    { id: 'text', label: 'Match Text', title: 'Main text in a match', prop: '--upkeep-text-primary', def: '#f4f6fa' },
    { id: 'text2', label: 'Match Text 2', title: 'Secondary text in a match', prop: '--upkeep-text-secondary', def: '#bcc5d4' },
  ];

  // App theme: six base colors; siteProps() and matchProps() derive every other shade.
  const SITE_COLORS = [
    { id: 'bg', label: 'Background', title: 'Page background, everywhere', def: '#14110b' },
    { id: 'panel', label: 'Surfaces', title: 'Panels, menus and dialogs, everywhere', def: '#1c1811' },
    { id: 'line', label: 'Borders', title: 'Borders and dividers, everywhere', def: '#30291c' },
    { id: 'text', label: 'Text', title: 'Main text, everywhere', def: '#f0e6d2' },
    { id: 'muted', label: 'Muted Text', title: 'Secondary text, everywhere', def: '#b5a68d' },
    { id: 'accent', label: 'Accent', title: 'Accent color, everywhere', def: '#eab54e' },
  ];
  // Well-known schemes, on the darker backgrounds of each palette (e.g. Dracula's own #191a21, Gruvbox "hard",
  // Catppuccin "crust"). Muted text is lighter than the official gray where that is hard to read.
  const PRESETS = {
    'Upkeep (Slate & Gold)': { bg: '#0b0e14', panel: '#161c28', line: '#2a3345', text: '#f4f6fa', muted: '#bcc5d4', accent: '#c9a45c' },
    'OLED Black': { bg: '#000000', panel: '#0d0d0f', line: '#2a2a2e', text: '#f2f2f3', muted: '#a8a8ae', accent: '#d6b45a' },
    Dracula: { bg: '#15161c', panel: '#21222c', line: '#3a3d4e', text: '#f8f8f2', muted: '#c0c3d8', accent: '#bd93f9' },
    'Catppuccin Mocha': { bg: '#11111b', panel: '#1e1e2e', line: '#363849', text: '#cdd6f4', muted: '#a6adc8', accent: '#cba6f7' },
    'Gruvbox Dark': { bg: '#141617', panel: '#1d2021', line: '#3c3836', text: '#ebdbb2', muted: '#bdae93', accent: '#fabd2f' },
    Nord: { bg: '#191d24', panel: '#242933', line: '#3b4252', text: '#eceff4', muted: '#d8dee9', accent: '#88c0d0' },
    'Tokyo Night': { bg: '#101118', panel: '#1a1b26', line: '#30354d', text: '#c0caf5', muted: '#a9b1d6', accent: '#7aa2f7' },
    'One Dark': { bg: '#16181d', panel: '#21252b', line: '#383d49', text: '#d7dae0', muted: '#abb2bf', accent: '#61afef' },
    'Rosé Pine': { bg: '#12101b', panel: '#1f1d2e', line: '#38354b', text: '#e0def4', muted: '#908caa', accent: '#ebbcba' },
    'Materia Dark': { bg: '#121212', panel: '#1e1e1e', line: '#393939', text: '#dfdfdf', muted: '#a6a6a6', accent: '#8ab4f8' },
    Monokai: { bg: '#161613', panel: '#21221d', line: '#3e3d32', text: '#f8f8f2', muted: '#cfcfc2', accent: '#a6e22e' },
    Kanagawa: { bg: '#16161d', panel: '#1f1f28', line: '#363646', text: '#dcd7ba', muted: '#c8c093', accent: '#7e9cd8' },
  };
  // Upkeep's default battlefield colors: the theme replaces them only while the user has not.
  const FIELD = [
    { key: 'bfSelfMyTurn', prop: '--upkeep-bf-self-my-turn', def: '#182030', lit: true },
    { key: 'bfOppMyTurn', prop: '--upkeep-bf-opp-my-turn', def: '#0d1119' },
    { key: 'bfSelfOppTurn', prop: '--upkeep-bf-self-opp-turn', def: '#0d1119' },
    { key: 'bfOppOppTurn', prop: '--upkeep-bf-opp-opp-turn', def: '#182132', lit: true },
  ];

  const luminance = (hex) => [1, 3, 5].reduce((sum, at, i) => {
    const v = parseInt(hex.slice(at, at + 2), 16) / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  }, 0);

  const mix = (color, pct, other) => 'color-mix(in oklab, ' + color + ' ' + pct + '%, ' + other + ')';

  function siteProps(site) {
    const props = [];
    const put = (value, ...names) => names.forEach((n) => props.push(n + ': ' + value));
    const { bg, panel, line, text, muted, accent } = site;
    if (bg) {
      put(bg, '--es-bg', '--color-void', '--color-text-inverse', '--color-zone-battlefield', '--color-half-self', '--color-half-opponent');
      put(mix(bg, 78, 'black'), '--es-bg-below', '--color-key-well', '--color-ink-tome');
    }
    if (panel) {
      put(panel, '--es-raise', '--color-surface', '--color-key-panel', '--color-key-source',
        '--color-zone-hand', '--color-zone-graveyard', '--color-zone-exile', '--color-zone-stack', '--color-face-down-surface');
      put(mix(panel, 95, 'white'), '--es-raise-hi', '--color-elevated');
      put(mix(panel, 90, 'white'), '--es-chosen', '--color-hover', '--color-key');
      put(mix(panel, 85, 'white'), '--color-key-hover', '--color-key-emph');
      put(mix(panel, 80, 'white'), '--color-key-emph-hover');
    }
    if (line) {
      put(line, '--es-line', '--color-border-subtle');
      put(mix(line, 88, 'white'), '--color-border-default');
      put(mix(line, 72, 'white'), '--es-line-strong', '--color-border-strong', '--color-face-down-edge');
      put(mix(line, 60, 'white'), '--es-chosen-edge', '--color-key-ring');
    }
    if (text) {
      put(text, '--es-text', '--es-display', '--color-text-primary', '--color-text-display', '--color-key-ink-soft');
      put(mix(text, 45, 'transparent'), '--es-you-line');
      put(mix(text, 12, 'transparent'), '--es-you-lift');
      put(mix(text, 16, 'transparent'), '--es-you-lift-hi');
      put(mix(text, 88, 'white'), '--color-key-lit-hover');
    }
    if (muted) put(muted, '--es-muted', '--color-text-secondary', '--color-text-tertiary', '--color-key-cap-ink');
    if (accent) {
      put(accent, '--es-gold', '--es-ember', '--color-accent');
      put(mix(accent, 82, 'white'), '--es-gold-hi', '--color-accent-hover', '--color-accent-glint');
      put(luminance(accent) > 0.18 ? '#0d0d0d' : '#ffffff', '--es-gold-ink');
      put(mix(accent, 15, 'transparent'), '--es-gold-wash');
      put(mix(accent, 6, 'transparent'), '--es-bloom');
      put(mix(accent, 55, 'transparent'), '--es-ember-glow');
      put(mix(accent, 25, 'black'), '--color-accent-muted', '--color-key-lit-soft');
      put(mix(accent, 75, 'black'), '--color-key-gold-down');
      put(mix(accent, 35, 'white'), '--es-ember-hot');
      put(mix(accent, 70, 'transparent'), '--es-ember-hot-glow', '--bf-drop-glow-intense');
      put(mix(accent, 42, 'transparent'), '--bf-drop-glow');
      put(mix(accent, 5, 'transparent'), '--bf-drop-wash');
      put(mix(accent, 8, 'transparent'), '--color-half-self-edge');
      const thread = 'linear-gradient(90deg, transparent, ' + mix(accent, 55, 'transparent') + ' 50%, transparent)';
      put(thread, '--gradient-midline', '--gradient-hairline-gold');
      put('linear-gradient(90deg, ' + mix(accent, 28, 'transparent') + ' 40%, transparent 40%)', '--gradient-row-divider');
    }
    if (bg || panel) put('radial-gradient(ellipse at 50% -10%, var(--color-elevated) 0%, var(--color-void) 70%)', '--gradient-tome');
    return props;
  }

  // Upkeep has its own match colors: here they follow the theme, menus and dialogs included.
  // Each entry follows its base color, so changing only the accent does not repaint the panels.
  const MATCH = {
    bg: { '--upkeep-bg-void': 'void', '--ul-bf-deep': 'key-well' },
    panel: {
      '--upkeep-bg-rail': 'surface', '--upkeep-bg-surface': 'elevated', '--upkeep-bg-elevated': 'hover', '--upkeep-bg-hover': 'key-hover',
      '--upkeep-btn-bg': 'hover', '--upkeep-btn-bg-hover': 'key-emph-hover',
    },
    text: { '--upkeep-text-primary': 'text-primary' },
    muted: {
      '--upkeep-text-secondary': 'text-secondary', '--ul-ds-tertiary': 'text-secondary', '--upkeep-text-message': 'text-secondary', '--upkeep-text-muted': 'text-tertiary',
      '--upkeep-text-faint': 'text-tertiary', '--upkeep-self-accent': 'text-secondary', '--upkeep-self-accent-soft': 'text-secondary',
    },
  };
  const mixHex = (a, pct, b) => '#' + [1, 3, 5].map((at) => {
    const [x, y] = [a, b].map((hex) => parseInt(hex.slice(at, at + 2), 16));
    return Math.round((x * pct + y * (100 - pct)) / 100).toString(16).padStart(2, '0');
  }).join('');

  // Upkeep's own theme leaves the match to upkeep.css, which already has those colors.
  const UPKEEP = PRESETS['Upkeep (Slate & Gold)'];
  const matchSite = (site) => (SITE_COLORS.every(({ id }) => site[id] === UPKEEP[id]) ? {} : site);

  const adapt = (site, upkeep) => U.adaptTheme?.(site, upkeep) ?? site;

  // Battlefield colors under a theme, only for the fields the user has not changed: { bfSelfMyTurn: '#...' }.
  function themedField(chosen, upkeep) {
    const site = adapt(matchSite(chosen), upkeep);
    const mode = U.colorblindMode?.(upkeep);
    const accent = site.accent ?? SITE_COLORS.find((c) => c.id === 'accent').def;
    const out = {};
    for (const { key, def, lit } of FIELD) {
      const initial = mode?.field[key] ?? def;
      const base = lit ? site.panel : site.bg;
      if (!base || String(upkeep?.colors?.[key] ?? initial).toLowerCase() !== initial) continue;
      // Colorblind modes tell the two turns apart by hue as well.
      const tint = mode && key === 'bfOppOppTurn' ? mode.opponent : accent;
      out[key] = lit ? mixHex(base, mode ? 84 : 90, tint) : base;
    }
    return out;
  }

  function matchProps(site, field) {
    return Object.keys(MATCH).filter((id) => site[id])
      .flatMap((id) => Object.entries(MATCH[id]).map(([prop, token]) => prop + ': var(--color-' + token + ')'))
      .concat(FIELD.filter(({ key }) => field[key]).map(({ key, prop }) => prop + ': ' + field[key]));
  }

  const cleanColors = (list, raw) => Object.fromEntries(
    list.filter(({ id }) => /^#[0-9a-f]{6}$/i.test(raw?.[id] ?? '')).map(({ id }) => [id, raw[id]]));

  function css({ site: chosen, colors }, upkeep) {
    const site = adapt(chosen, upkeep);
    const siteTokens = siteProps(site);
    const inMatch = adapt(matchSite(chosen), upkeep);
    const matchTokens = matchProps(inMatch, themedField(chosen, upkeep));
    for (const { id, prop } of COLORS) if (colors[id]) matchTokens.push(prop + ': ' + colors[id]);
    let out = siteTokens.length ? U.block('html', siteTokens) : '';
    if (matchTokens.length) out += U.block(U.ACTIVE, matchTokens);
    if (inMatch.line) {
      // High contrast keeps its own borders.
      out += U.block(U.ACTIVE + ':not([data-upkeep-colorblind="high-contrast"])', ['--upkeep-border: var(--color-border-subtle)', '--upkeep-border-strong: var(--color-border-default)']);
    }
    const gold = colors.accent ?? (inMatch.accent && 'var(--color-accent)');
    if (gold) {
      // Colorblind modes keep their accent, unless the match accent was picked by hand.
      const scope = colors.accent ? U.ACTIVE : U.ACTIVE + ':is([data-upkeep-colorblind="none"], :not([data-upkeep-colorblind]))';
      out += U.block(scope, ['--upkeep-gold: ' + gold, '--upkeep-gold-soft: ' + mix(gold, 30, 'transparent'), '--upkeep-gold-glow: ' + mix(gold, 14, 'transparent')]);
    }
    if (site.accent) {
      const rgb = [1, 3, 5].map((at) => parseInt(site.accent.slice(at, at + 2), 16)).join(' ');
      out += U.block('.wr-leaf[data-leaf="decision"]:not(:has(.pk-frame:is([data-tone="combat"], [data-tone="ceremony"])))', ['--wr-band: ' + rgb]);
    }
    if (colors.hand) {
      // background-color only: the "your turn to act" strip is a background-image.
      out += U.block(U.ACTIVE + ' :is(.wr-leaf--hand, .zone-hand)', ['background-color: var(--ul-hand)']);
    }
    return out;
  }

  const THEMES = [
    { label: 'Endstep (original)', set: { site: {} }, upkeep: { theme: 'endstep' } },
    { label: 'Endstep + Upkeep', set: { site: {} }, upkeep: { theme: 'upkeep' } },
    ...Object.entries(PRESETS).map(([label, site]) => ({ label, set: { site }, upkeep: { theme: 'upkeep' } })),
  ];
  U.register({
    clean: (raw) => ({ site: cleanColors(SITE_COLORS, raw.site), colors: cleanColors(COLORS, raw.colors) }),
    css,
    options: [{ label: 'App Theme', hint: 'Colors of the whole app: menus, draft, decks and matches. "Endstep + Upkeep" recolors matches only.', choices: THEMES }],
  });
  Object.assign(U, { COLORS, SITE_COLORS, PRESETS, luminance, themedField });
})();
