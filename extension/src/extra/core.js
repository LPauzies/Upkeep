// Shared by every extra feature: settings (`ul_config`) and the generated stylesheet. No DOM here.
// A feature calls register({ clean, css, flag }):
//   clean(raw)       -> its own validated settings, defaults included
//   css(cfg, upkeep) -> optional stylesheet text; "upkeep" is Upkeep's own settings (upkeep_config_v2)
//   flag             -> optional setting mirrored on <html> as data-ul-<flag>
(() => {
  const features = [];
  const register = (feature) => features.push(feature);

  function cleanConfig(raw) {
    const saved = raw && typeof raw === 'object' ? raw : {};
    return Object.assign({}, ...features.map((f) => f.clean(saved)));
  }
  function buildCss(raw, upkeep) {
    const cfg = cleanConfig(raw);
    return features.map((f) => f.css?.(cfg, upkeep) ?? '').join('');
  }
  const flags = () => features.flatMap((f) => f.flag ?? []);

  const ACTIVE = 'html[data-upkeep-active="true"]';
  const block = (selector, props) => selector + ' {\n' + props.map((p) => '  ' + p + ' !important;\n').join('') + '}\n';

  globalThis.UpkeepExtra = { register, cleanConfig, buildCss, flags, ACTIVE, block };
})();
