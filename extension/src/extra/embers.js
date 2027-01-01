// Hides the animated embers behind the Endstep main menu.
(() => {
  const U = globalThis.UpkeepExtra;
  U.register({
    clean: (raw) => ({ hideEmbers: raw.hideEmbers === true }),
    css: (cfg) => (cfg.hideEmbers ? U.block('.es-play-embers', ['display: none']) : ''),
    options: [U.onOff('hideEmbers', 'Hide the Menu Embers', 'Removes the animated embers behind the Endstep main menu.')],
  });
})();
