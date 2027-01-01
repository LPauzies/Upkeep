// Upkeep's colorblind modes (upkeep_config_v2.colorblindMode) applied to the whole app and to the extra features.
// upkeep.js only recolors the match; the values below are the ones it uses there.
(() => {
  const U = globalThis.UpkeepExtra;
  const MODES = {
    deuteranopia: {
      accent: '#e69f00', opponent: '#56b4e9', good: '#56b4e9', bad: '#ff8c00',
      field: { bfSelfMyTurn: '#221d11', bfOppMyTurn: '#0b0e14', bfSelfOppTurn: '#0b0e14', bfOppOppTurn: '#102030' },
      grades: { a: '#56b4e9', b: '#a6d8f5', c: '#f0e442', d: '#e69f00', f: '#e8783c' },
    },
    tritanopia: {
      accent: '#ff7a7a', opponent: '#00c2b2', good: '#00c2b2', bad: '#ff5c5c',
      field: { bfSelfMyTurn: '#241419', bfOppMyTurn: '#0b0e14', bfSelfOppTurn: '#0b0e14', bfOppOppTurn: '#0f2326' },
      grades: { a: '#00c2b2', b: '#93e3dc', c: '#f4f6fa', d: '#ffb3c1', f: '#ff5c6f' },
    },
    'high-contrast': {
      accent: '#ffd166', opponent: '#7ce8ff', good: '#7ce8ff', bad: '#ff6b6b',
      field: { bfSelfMyTurn: '#1e2636', bfOppMyTurn: '#080a0f', bfSelfOppTurn: '#080a0f', bfOppOppTurn: '#1a2538' },
      grades: { a: '#7ce8ff', b: '#c4f5ff', c: '#ffffff', d: '#ffd166', f: '#ff8f8f' },
    },
  };
  const modeOf = (upkeep) => (Object.hasOwn(MODES, upkeep?.colorblindMode ?? '') ? MODES[upkeep.colorblindMode] : undefined);

  // The theme keeps its surfaces; the accent, and in high contrast text and borders, come from the mode.
  function adaptTheme(site, upkeep) {
    const mode = modeOf(upkeep);
    if (!mode) return site;
    const out = { ...site };
    if (site.accent) out.accent = mode.accent;
    if (upkeep.colorblindMode === 'high-contrast') {
      if (site.text) out.text = '#ffffff';
      if (site.muted) out.muted = '#e2e6ee';
      if (site.line) out.line = '#7d8596';
    }
    return out;
  }

  function css(cfg, upkeep) {
    const mode = cfg.colorblindApp && modeOf(upkeep);
    if (!mode) return '';
    const soft = (color) => 'color-mix(in oklab, ' + color + ' 22%, black)';
    return U.block('html', [
      '--color-success: ' + mode.good, '--color-success-muted: ' + soft(mode.good),
      '--color-error: ' + mode.bad, '--color-error-ink: ' + mode.bad, '--color-error-muted: ' + soft(mode.bad),
      ...Object.entries(mode.grades).map(([grade, color]) => '--ul-grade-' + grade + ': ' + color),
    ]);
  }

  U.register({
    clean: (raw) => ({ colorblindApp: raw.colorblindApp === true }),
    css,
    options: [U.onOff('colorblindApp', 'Colorblind Mode Outside Matches', 'The chosen colorblind mode also recolors success and error messages in menus, draft and decks.')],
  });
  Object.assign(U, { colorblindMode: modeOf, adaptTheme });
})();
