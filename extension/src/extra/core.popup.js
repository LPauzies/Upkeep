// Popup side of the extra features. Checkboxes with id "ul-<setting>" are bound here;
// anything else belongs to the feature's own *.popup.js, which registers an onFill callback.
(() => {
  const U = globalThis.UpkeepExtra;
  const api = globalThis.browser ?? globalThis.chrome;
  const callbacks = [];
  const switches = [...document.querySelectorAll('input[type="checkbox"][id^="ul-"]')];
  const popup = {
    cfg: U.cleanConfig(),
    upkeep: {}, // upkeep_config_v2 as it was when the popup opened
    onFill: (fn) => callbacks.push(fn),
    update(patch) {
      popup.cfg = U.cleanConfig({ ...popup.cfg, ...patch });
      api.storage.local.set({ ul_config: popup.cfg });
    },
    fill() {
      for (const box of switches) box.checked = popup.cfg[box.id.slice(3)];
      for (const fn of callbacks) fn();
    },
  };
  for (const box of switches) box.addEventListener('change', () => popup.update({ [box.id.slice(3)]: box.checked }));
  U.popup = popup;

  api.storage.local.get(['ul_config', 'upkeep_config_v2']).then(async (r) => {
    // Same as popup.js: when the local copy is missing, the synced one counts.
    if (!r.upkeep_config_v2) Object.assign(r, await api.storage.sync.get('upkeep_config_v2').catch(() => ({})));
    popup.cfg = U.cleanConfig(r.ul_config);
    popup.upkeep = r.upkeep_config_v2 ?? {};
    popup.fill();
  });
})();
