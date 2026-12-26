// Switch for the animated embers behind the Endstep main menu.
(() => {
  const U = globalThis.UpkeepExtra;
  U.register({
    clean: (raw) => ({ embers: raw.embers !== false }),
    css: (cfg) => (cfg.embers ? '' : U.block('.es-play-embers', ['display: none'])),
  });
})();
