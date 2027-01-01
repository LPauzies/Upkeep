// Flat colors on the decision buttons: see flat-buttons.css.
(() => {
  const U = globalThis.UpkeepExtra;
  U.register({
    flag: 'flat',
    clean: (raw) => ({ flat: raw.flat === true }),
    options: [U.onOff('flat', 'Flat Decision Buttons', 'One flat color on the decision buttons instead of the gradient.')],
  });
})();
