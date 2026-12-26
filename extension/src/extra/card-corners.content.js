// Covers the white specks that Alpha and Beta scans have inside the border: no radius can reach them.
(() => {
  const { scans, hasStrayCorners, STRAY_CORNER } = globalThis.UpkeepExtra;
  const { x, y, width, height } = STRAY_CORNER;
  const spots = [x, 1 - x - width].flatMap((left) => [y, 1 - y - height].map((top) => ({ x: left, y: top })));
  scans.add({
    flag: 'trim',
    name: 'stray',
    measure: (data, w, h) => hasStrayCorners(data, w, h) && scans.filter('trim', 'stray', '1', (add) => {
      spots.forEach((at, i) => add('feFlood', { ...at, width, height, 'flood-color': '#000', result: 'spot' + i }));
      const merge = add('feMerge', {});
      for (const layer of ['SourceGraphic', ...spots.map((_, i) => 'spot' + i)]) add('feMergeNode', { in: layer }, merge);
    }),
  });
})();
