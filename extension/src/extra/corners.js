// Rounded corners as on Endstep, or square as in Upkeep. upkeep.css reads data-ul-round and --ul-radius.
(() => {
  const U = globalThis.UpkeepExtra;
  U.register({
    flag: 'round',
    clean: (raw) => ({ round: raw.round === true }),
    css: (cfg) => U.block(U.ACTIVE, ['--ul-radius: ' + (cfg.round ? '8px' : '0')]),
    options: [U.onOff('round', 'Rounded Corners', 'Corners as on Endstep instead of the square ones of Upkeep.')],
  });
})();
