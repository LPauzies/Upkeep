// Popup side of the optional features. Checkboxes with id "ul-<setting>" are bound here;
// anything else belongs to the feature's own *.popup.js, which registers an onFill callback.
(() => {
  const U = globalThis.UpkeepExtra;
  const { ready, config, saveExtras } = globalThis.UpkeepPopup; // popup.js owns upkeep_config_v2
  const callbacks = [];
  const switches = [...document.querySelectorAll('input[type="checkbox"][id^="ul-"]')];
  const popup = {
    cfg: U.cleanConfig(),
    get upkeep() { return config(); },
    onFill: (fn) => callbacks.push(fn),
    update(patch) {
      popup.cfg = U.cleanConfig({ ...popup.cfg, ...patch });
      saveExtras(U.changed(popup.cfg));
    },
    fill() {
      for (const box of switches) box.checked = popup.cfg[box.id.slice(3)];
      for (const fn of callbacks) fn();
    },
  };
  for (const box of switches) box.addEventListener('change', () => popup.update({ [box.id.slice(3)]: box.checked }));
  U.popup = popup;

  ready.then(() => {
    popup.cfg = U.cleanConfig(config().extras);
    popup.fill();
  });
})();
