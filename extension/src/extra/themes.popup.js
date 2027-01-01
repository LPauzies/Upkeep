// Theme menu and color chips. The chips use Upkeep's own editor through UpkeepPopup.colors (popup.js).
(() => {
  const U = globalThis.UpkeepExtra;
  const { popup } = U;
  const editor = globalThis.UpkeepPopup.colors;
  const byId = (id) => document.getElementById(id);
  const menu = byId('ul-preset');
  const upkeepTheme = byId('select-theme'); // Upkeep's own "Theme" entry, hidden: this menu drives it
  let nativeMatch = false; // Endstep's colors in a match too

  function fillMenu() {
    const same = (p) => U.SITE_COLORS.every((c) => p[c.id] === popup.cfg.site[c.id]);
    const preset = Object.keys(U.PRESETS).find((name) => same(U.PRESETS[name]));
    menu.value = same({}) ? (nativeMatch ? 'endstep' : 'mixed') : preset ?? 'custom';
  }
  function addColors(list, setting, grid) {
    for (const c of list) {
      editor.add({
        key: 'ul-' + setting + '-' + c.id,
        label: c.label,
        title: c.title,
        grid: byId(grid),
        group: 'accent',
        get: () => popup.cfg[setting][c.id] ?? c.def,
        set: (hex) => { popup.update({ [setting]: { ...popup.cfg[setting], [c.id]: hex } }); fillMenu(); editor.paint(); },
        reset: () => { popup.update({ [setting]: { ...popup.cfg[setting], [c.id]: undefined } }); popup.fill(); },
      });
    }
  }
  editor.themeWith((upkeep) => U.themedField(popup.cfg.site, upkeep));
  addColors(U.SITE_COLORS, 'site', 'ul-site-colors');
  addColors(U.COLORS, 'colors', 'ul-colors');
  for (const name of Object.keys(U.PRESETS)) menu.add(new Option(name));

  menu.addEventListener('change', () => {
    nativeMatch = menu.value === 'endstep';
    upkeepTheme.value = nativeMatch ? 'endstep' : 'upkeep';
    upkeepTheme.dispatchEvent(new Event('change'));
    popup.update({ site: U.PRESETS[menu.value] });
    popup.fill();
  });
  byId('ul-reset-site').addEventListener('click', () => { popup.update({ site: {} }); popup.fill(); });
  byId('ul-reset-colors').addEventListener('click', () => { popup.update({ colors: {} }); popup.fill(); });

  let opened = false;
  popup.onFill(() => {
    if (!opened) nativeMatch = popup.upkeep.theme === 'endstep';
    opened = true;
    fillMenu();
    editor.sync();
  });
})();
