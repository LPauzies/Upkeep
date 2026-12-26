// Runs at document_start so the chosen look is there before the site paints.
// Only this script reads the settings: the others look at the data-ul-* attributes on <html>.
(() => {
  const U = globalThis.UpkeepExtra;
  const api = globalThis.browser ?? globalThis.chrome;
  const root = document.documentElement;
  const style = document.createElement('style');
  style.id = 'ul-style';
  root.append(style);
  const state = {};
  let lastFlags = '';
  function apply() {
    const on = state.upkeep_config_v2?.enabled !== false; // Upkeep off = original Endstep
    const cfg = U.cleanConfig(state.ul_config);
    const css = on ? U.buildCss(state.ul_config, state.upkeep_config_v2) : '';
    if (css !== style.textContent) style.textContent = css;
    root.toggleAttribute('data-ul-on', on);
    const active = U.flags().filter((flag) => on && cfg[flag]);
    for (const flag of U.flags()) root.toggleAttribute('data-ul-' + flag, active.includes(flag));
    // Upkeep measures the page again. Not on every change: Endstep closes its menus on resize.
    if (lastFlags !== (lastFlags = active.join())) window.dispatchEvent(new Event('resize'));
  }
  const KEYS = ['ul_config', 'upkeep_config_v2'];
  api.storage.local.get(KEYS).then(async (r) => {
    // Same as upkeep.js: when the local copy is missing, the synced one counts.
    if (!r.upkeep_config_v2) Object.assign(r, await api.storage.sync.get('upkeep_config_v2').catch(() => ({})));
    Object.assign(state, r);
    apply();
  });
  api.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local' || !KEYS.some((k) => ch[k])) return;
    for (const k of KEYS) if (ch[k]) state[k] = ch[k].newValue;
    apply();
  });
})();
