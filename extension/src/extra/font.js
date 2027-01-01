// One font for the whole app.
(() => {
  const U = globalThis.UpkeepExtra;
  const TOKENS = ['--upkeep-font-sans', '--upkeep-font-mono', '--font-sans', '--font-serif', '--font-display', '--font-mono', '--es-font-ui', '--es-font-voice', '--es-font-mono'];
  const FONTS = ['Inter', 'EB Garamond', 'Spectral', 'IBM Plex Mono']; // Endstep already ships these
  U.register({
    clean(raw) {
      const font = String(raw.font ?? '').trim();
      // It ends up inside a stylesheet: font name characters only.
      return { font: /^[\p{L}\p{N} _.-]{1,60}$/u.test(font) ? font : '' };
    },
    css: (cfg) => (cfg.font ? U.block('html', TOKENS.map((t) => t + ': "' + cfg.font + '", system-ui, sans-serif')) : ''),
    options: [{
      label: 'Font',
      hint: 'One font for the whole app. The popup also takes the name of a font installed on your computer.',
      choices: [{ label: 'Default', set: { font: '' } }, ...FONTS.map((font) => ({ label: font, set: { font } }))],
    }],
  });
  U.FONTS = FONTS;
})();
