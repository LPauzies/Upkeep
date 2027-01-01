// Runs at document_start so the chosen look is there before the site paints.
// Only this script reads the settings: the others look at the data-ul-* attributes on <html>.
(() => {
  const U = globalThis.UpkeepExtra;
  const api = globalThis.browser ?? globalThis.chrome;
  const KEY = 'upkeep_config_v2';
  const root = document.documentElement;
  const style = document.createElement('style');
  style.id = 'ul-style';
  root.append(style);
  let lastFlags = '';
  function apply(upkeep) {
    const on = upkeep?.enabled !== false; // Upkeep off = original Endstep
    const cfg = U.cleanConfig(upkeep?.extras);
    const css = on ? U.buildCss(upkeep) : '';
    if (css !== style.textContent) style.textContent = css;
    const active = U.flags().filter((flag) => on && cfg[flag]);
    for (const flag of U.flags()) root.toggleAttribute('data-ul-' + flag, active.includes(flag));
    // Upkeep measures the page again. Not on every change: Endstep closes its menus on resize.
    if (lastFlags !== (lastFlags = active.join())) window.dispatchEvent(new Event('resize'));
  }
  api.storage.local.get(KEY).then(async (r) => {
    // Same as upkeep.js: when the local copy is missing, the synced one counts.
    apply((r[KEY] ? r : await api.storage.sync.get(KEY).catch(() => ({})))[KEY]);
  });
  api.storage.onChanged.addListener((ch, area) => {
    if (area === 'local' && ch[KEY]) apply(ch[KEY].newValue);
  });
})();
