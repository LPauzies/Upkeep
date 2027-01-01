// Shared by every optional feature: settings (upkeep_config_v2.extras) and the generated stylesheet. No DOM here.
// A feature calls register({ clean, css, flag, options }):
//   clean(raw)       -> its own validated settings; the defaults leave Upkeep as it is
//   css(cfg, upkeep) -> optional stylesheet text; "upkeep" is the whole upkeep_config_v2
//   flag             -> optional on/off setting mirrored on <html> as data-ul-<flag>
//   options          -> optional entries of the options page: { label, hint, choices: [{ label, set, upkeep }] },
//                       where "set" holds extras and "upkeep" settings of upkeep_config_v2 itself
(() => {
  const features = [];
  const U = { register: (feature) => features.push(feature) };

  U.cleanConfig = (raw) => {
    const saved = raw && typeof raw === 'object' ? raw : {};
    return Object.assign({}, ...features.map((f) => f.clean(saved)));
  };
  U.buildCss = (upkeep) => {
    const cfg = U.cleanConfig(upkeep?.extras);
    return features.map((f) => f.css?.(cfg, upkeep) ?? '').join('');
  };
  U.flags = () => features.flatMap((f) => f.flag ?? []);
  U.options = () => features.flatMap((f) => f.options ?? []);
  U.onOff = (key, label, hint) => ({ label, hint, choices: [{ label: 'Off', set: { [key]: false } }, { label: 'On', set: { [key]: true } }] });

  // Only what differs from the defaults is saved, which also keeps the synced settings small.
  U.changed = (raw) => {
    const initial = U.cleanConfig();
    return Object.fromEntries(Object.entries(U.cleanConfig(raw)).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(initial[key])));
  };
  // One word for the diagnostics of a bug report: "round+font:Inter+site:6".
  U.describe = (raw) => Object.entries(U.changed(raw)).map(([key, value]) =>
    (typeof value === 'boolean' ? (value ? key : 'no-' + key) : key + ':' + (typeof value === 'object' ? Object.keys(value).length : value))).join('+') || 'none';

  U.ACTIVE = 'html[data-upkeep-active="true"]';
  U.block = (selector, props) => selector + ' {\n' + props.map((p) => '  ' + p + ' !important;\n').join('') + '}\n';
  globalThis.UpkeepExtra = U;
})();
