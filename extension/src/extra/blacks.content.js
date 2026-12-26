// Gives each card picture the filter that brings its own black to zero.
(() => {
  const { scans, measureBlack, blackGains } = globalThis.UpkeepExtra;
  function measure(data, w, h) {
    const { black, confidence } = measureBlack(data, w, h);
    const [level, amount] = [black.toFixed(1), confidence.toFixed(2)]; // cards with the same values share a filter
    if (!+level || !+amount) return '';
    return scans.filter('blacks', 'black', level + '-' + amount, (add) => {
      ['1 0 0 0 0 ', '0 1 0 0 0 ', '0 0 1 0 0 '].forEach((row, i) =>
        add('feColorMatrix', { in: 'SourceGraphic', values: row.repeat(3) + '0 0 0 0 1', result: 'c' + i }));
      add('feBlend', { in: 'c0', in2: 'c1', mode: 'lighten', result: 'c01' });
      add('feBlend', { in: 'c01', in2: 'c2', mode: 'lighten' });
      const transfer = add('feComponentTransfer', { result: 'gain' });
      const tableValues = blackGains(+level, +amount).map((g) => g.toFixed(4)).join(' ');
      for (const f of ['feFuncR', 'feFuncG', 'feFuncB']) add(f, { type: 'table', tableValues }, transfer);
      add('feComposite', { in: 'SourceGraphic', in2: 'gain', operator: 'arithmetic', k1: 1, k2: 0, k3: 0, k4: 0 });
    });
  }
  scans.add({ flag: 'blacks', name: 'black', measure });
})();
