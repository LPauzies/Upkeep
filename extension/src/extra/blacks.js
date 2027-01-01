// Pure blacks on card scans: measures how gray the black of a picture is and how to bring it to zero.
// Ported from another project of mine.
(() => {
  const U = globalThis.UpkeepExtra;
  const SHADOW_TOP = 0.46; // sRGB gray ~88: nothing changes from here up
  const BLACK_MAX = 0.4; // above this gray it is no longer a faded black
  const decode = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const encode = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const toD = (v) => Math.cbrt(decode(Math.min(255, Math.max(0, v)) / 255));

  function percentile(hist, total, q) {
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      if (hist[v] && acc + hist[v] >= q * total) return v + (q * total - acc) / hist[v] - 0.5;
      acc += hist[v];
    }
    return 255;
  }
  function meanBelow(sums, hist, v) {
    let s = 0;
    let n = 0;
    for (let i = 0; i <= Math.min(255, Math.floor(v)); i++) { s += sums[i]; n += hist[i]; }
    return n ? s / n : 0;
  }

  // Two readings: the border ring (black-bordered cards) and the darkest 3% of the card (text and shadows).
  function measure(data, w, h) {
    const max = (i) => Math.max(data[i], data[i + 1], data[i + 2]);
    const sat = (i, m) => (m - Math.min(data[i], data[i + 1], data[i + 2])) / Math.max(48, m);
    const ringHist = new Uint32Array(256);
    const ringSat = new Float32Array(256);
    let ringN = 0;
    const sample = (x, y) => {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 250) return;
      const m = max(i);
      ringHist[m]++;
      ringSat[m] += sat(i, m);
      ringN++;
    };
    for (let k = 0; k < 6; k++) {
      const d = Math.floor(Math.min(w, h) * (0.01 + (0.018 * k) / 5));
      for (let j = 0; j < 300; j++) {
        const t = 0.06 + (0.88 * (j + 0.5)) / 300;
        const x = Math.floor(t * w);
        const y = Math.floor(t * h);
        sample(d, y); sample(w - 1 - d, y); sample(x, d); sample(x, h - 1 - d);
      }
    }
    const NX = 240;
    const NY = 250;
    const cellMin = new Uint16Array(NX * NY).fill(256);
    const cellSat = new Float32Array(NX * NY);
    for (let y = 0; y < h; y++) {
      const row = Math.floor((y * NY) / h) * NX;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (data[i + 3] < 250) continue;
        const m = max(i);
        const c = row + Math.floor((x * NX) / w);
        if (m < cellMin[c]) { cellMin[c] = m; cellSat[c] = sat(i, m); }
      }
    }
    const hist = new Uint32Array(256);
    const inkSat = new Float32Array(256);
    let n = 0;
    cellMin.forEach((m, c) => { if (m < 256) { hist[m]++; inkSat[m] += cellSat[c]; n++; } });
    if (!n || !ringN) return { black: 0, confidence: 0 };

    const inkV = percentile(hist, n, 0.03);
    const inkNeutral = 1 - smooth((meanBelow(inkSat, hist, inkV) - 0.35) / 0.25);
    const ringAt = (q) => percentile(ringHist, ringN, q);
    const ringV = ringAt(0.75);
    const spread = toD(ringAt(0.9)) - toD(ringAt(0.1));
    const trust = (1 - smooth((toD(ringAt(0.5)) - 0.36) / 0.06)) * (1 - smooth((spread - 0.07) / 0.08))
      * (1 - smooth((meanBelow(ringSat, ringHist, ringV) - 0.35) / 0.25));
    const level = trust * toD(ringV) + (1 - trust) * toD(inkV);
    const confidence = (1 - smooth((level - (BLACK_MAX - 0.06)) / 0.06)) * (trust + (1 - trust) * inkNeutral);
    return { black: confidence > 0 ? encode(level ** 3) * 255 : 0, confidence };
  }

  // For each value of the brightest channel, the factor (0-1) all three channels are multiplied by.
  function gains(black, confidence) {
    const top = encode(SHADOW_TOP ** 3) * 255;
    const vb = Math.min(top - 6, black);
    const vt = Math.min(top, vb + Math.max(6, vb));
    const span = vt - vb;
    return Array.from({ length: 256 }, (_, v) => {
      if (v === 0 || v >= vt) return 1;
      const u = Math.max(0, (v - vb) / span);
      const f = v > vb ? vt * u * u * (3 - 2 * u) + span * u * u * (u - 1) : 0;
      const ratio = 1 - confidence * (1 - Math.min(1, toD(f) / toD(v)));
      return Math.min(1, (encode(decode(v / 255) * ratio ** 3) * 255) / v);
    });
  }

  U.register({
    flag: 'blacks',
    clean: (raw) => ({ blacks: raw.blacks === true }),
    options: [U.onOff('blacks', 'Deeper Blacks on Card Scans', 'Measures the black of each card picture and brings it to pure black, most visible on old cards. Reads each picture once more, normally from the cache.')],
  });
  Object.assign(U, { measureBlack: measure, blackGains: gains });
})();
