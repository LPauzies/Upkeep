// Covers the white that Alpha and Beta scans have inside the border, out of reach of the common radius:
// specks left by the old corner, or the whole old corner (7% of the width).
(() => {
  const { scans, hasStrayCorners, STRAY_CORNER } = globalThis.UpkeepExtra;
  const { x, y, width, height } = STRAY_CORNER;
  const pct = (n) => (n * 100).toFixed(3) + '%';
  const [near, top] = [x / (1 - width), y / (1 - height)]; // background positions count the free space, not the whole side
  const spots = [near, 1 - near].flatMap((left) => [top, 1 - top].map((down) =>
    `linear-gradient(#000 0 0) ${pct(left)} ${pct(down)} / ${pct(width)} ${pct(height)} no-repeat`));
  const arcs = ['0 0', '100% 0', '0 100%', '100% 100%'].map((at) => { // black outside the quarter circle of each corner
    const center = at.split(' ').map((side) => (side === '0' ? '100%' : '0')).join(' ');
    return `radial-gradient(farthest-side at ${center}, #0000 97%, #000 99%) ${at} / 7.2% 5.17% no-repeat`;
  });
  const covers = [...spots, ...arcs].join(', ');
  const style = document.createElement('style');
  document.documentElement.append(style);
  const done = new Set();
  scans.add({
    flag: 'trim',
    name: 'stray',
    // The same picture, drawn as a background under the black spots. Not an SVG filter: Chrome measures its box
    // together with the shadow of the image, so on hover the spots ended up outside the card.
    measure(data, w, h, src) {
      if (!hasStrayCorners(data, w, h)) return '';
      if (!done.has(src)) {
        done.add(src);
        const url = CSS.escape(src); // the rule names the src: when it changes, the old card does not stay on screen
        style.append(`html[data-ul-trim] img[data-ul-stray][src="${url}"] { object-position: -9999px 0 !important; background: ${covers}, url("${url}") center / cover no-repeat !important; }\n`);
      }
      return '1';
    },
  });
})();
