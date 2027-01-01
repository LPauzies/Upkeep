// Card pictures without the white of the scan in their corners.
(() => {
  const U = globalThis.UpkeepExtra;

  // Alpha and Beta scans: a wider black border was added around the original scan, and the white of its rounded
  // corners is still there, a few pixels inside the card. Always the same spot, as fractions of the picture.
  const STRAY = { x: 14 / 488, y: 20 / 680, width: 7 / 488, height: 6 / 680 };

  // True when both bottom corners have a white speck in that spot with only black around it.
  function hasStrayCorners(data, w, h) {
    const [bw, bh] = [Math.round(STRAY.width * w), Math.round(STRAY.height * h)];
    const y0 = h - Math.round(STRAY.y * h) - bh;
    return [Math.round(STRAY.x * w), w - Math.round(STRAY.x * w) - bw].every((x0) => {
      let inside = 0;
      let around = 0;
      for (let y = y0 - 1; y <= y0 + bh; y++) for (let x = x0 - 1; x <= x0 + bw; x++) {
        const i = (y * w + x) * 4;
        const v = Math.max(data[i], data[i + 1], data[i + 2]);
        if (x < x0 || x === x0 + bw || y < y0 || y === y0 + bh) around = Math.max(around, v);
        else inside = Math.max(inside, v);
      }
      return inside >= 160 && around < 130;
    });
  }

  U.register({
    flag: 'trim',
    clean: (raw) => ({ trim: raw.trim === true }),
    options: [U.onOff('trim', 'Clean Card Corners', 'Rounds every card picture like the real card and hides the white left in the corners by the scan. Reads each picture once more, normally from the cache.')],
  });
  Object.assign(U, { hasStrayCorners, STRAY_CORNER: STRAY });
})();
