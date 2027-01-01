// Font menu: a few fonts Endstep already ships, or the name of an installed one.
(() => {
  const { popup, FONTS } = globalThis.UpkeepExtra;
  const menu = document.getElementById('ul-font');
  const row = document.getElementById('ul-font-row');
  const name = document.getElementById('ul-font-name');
  for (const font of FONTS) menu.add(new Option(font), menu.options.length - 1);
  popup.onFill(() => {
    const { font } = popup.cfg;
    const listed = [...menu.options].some((o) => o.value === font);
    menu.value = listed ? font : 'other';
    row.hidden = listed;
    name.value = listed ? '' : font;
  });
  menu.addEventListener('change', () => {
    row.hidden = menu.value !== 'other';
    if (row.hidden) popup.update({ font: menu.value });
    else name.focus();
  });
  name.addEventListener('input', () => popup.update({ font: name.value }));
})();
