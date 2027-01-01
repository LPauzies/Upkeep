// Reads each card picture on the page once and lets the features restyle it (SVG filter or CSS); the src never changes.
// A feature calls U.scans.add({ flag, name, measure }): measure(pixels, w, h, src) returns a key ('' = nothing to do),
// which ends up in data-ul-<name>. U.scans.filter(flag, name, key, build) creates the filter of that key.
(() => {
  const U = globalThis.UpkeepExtra;
  const root = document.documentElement;
  const NS = 'http://www.w3.org/2000/svg';
  const add = (parent, tag, attrs) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    parent.append(node);
    return node;
  };
  const svg = add(root, 'svg', { width: 0, height: 0, 'aria-hidden': 'true' });
  svg.style.position = 'absolute';
  const style = document.createElement('style');
  // Endstep's own filters are in @layer and would lose: images that have one are left out.
  style.textContent = ':where(img[data-ul-scan]:not([class*="grayscale"], [class*="brightness"], [class*="saturate"], .es-ed-band *)) { filter: var(--ul-black, ); }\n';
  root.append(style);

  const features = [];
  const made = new Set();
  function filter(flag, name, key, build) {
    const id = 'ul-' + name + '-' + key;
    if (made.has(id)) return key;
    made.add(id);
    const node = add(svg, 'filter', { id, x: 0, y: 0, width: 1, height: 1, primitiveUnits: 'objectBoundingBox', 'color-interpolation-filters': 'sRGB' });
    build((tag, attrs, parent = node) => add(parent, tag, attrs));
    style.append('html[data-ul-' + flag + '] img[data-ul-' + name + '="' + key + '"] { --ul-' + name + ': url("#' + id + '"); }\n');
    return key;
  }

  const CARD = /^https:\/\/(endstep\.cc\/api\/cards\/(?:token-)?image\?(?!.*art_crop)|cards\.scryfall\.io\/(small|normal|large|png)\/|api\.scryfall\.com\/cards\/(?!.*art_crop))/;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const inert = document.implementation.createHTMLDocument(''); // pictures do not load in here
  async function read(twin, wanted, src) {
    // The picture the page already shows, requested so that its pixels can be read: normally it is cached.
    // Not fetch(): in Firefox it follows the page's CSP, whose connect-src lacks cards.scryfall.io. Images are allowed.
    let timer;
    const copy = document.importNode(twin); // starts loading now
    await Promise.race([copy.decode(), new Promise((_, fail) => { timer = setTimeout(fail, 10000, new Error('timeout')); })]).finally(() => clearTimeout(timer));
    await new Promise((done) => requestIdleCallback(done, { timeout: 500 })); // measuring takes 20-40 ms
    canvas.width = copy.naturalWidth;
    canvas.height = copy.naturalHeight;
    if (canvas.width < 100) return [];
    ctx.drawImage(copy, 0, 0);
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return wanted.map((f) => [f.name, f.measure(data, width, height, src)]).filter(([, key]) => key);
  }

  const results = new Map(); // names of the active features + url -> [name, key] pairs; empty = not needed
  let queue = Promise.resolve();
  const seen = new WeakMap();
  function scan() {
    const wanted = features.filter((f) => root.hasAttribute('data-ul-' + f.flag));
    if (!wanted.length) return;
    for (const img of document.images) {
      const url = img.src;
      const id = wanted.map((f) => f.name) + ' ' + url;
      if (seen.get(img) === id) continue;
      for (const name of ['scan', ...features.map((f) => f.name)]) img.removeAttribute('data-ul-' + name);
      if (!img.complete || !img.naturalWidth) continue; // lazy or still loading: the load event below scans again
      seen.set(img, id);
      if (!CARD.test(url)) continue;
      if (!results.has(id)) {
        const src = img.getAttribute('src');
        const twin = inert.importNode(img); // a copy keeps the page's right to load it, a new image would have the extension's
        twin.loading = 'eager';
        twin.crossOrigin = 'anonymous';
        const result = queue.then(() => read(twin, wanted, src));
        results.set(id, result);
        queue = result.catch(() => {});
      }
      results.get(id).then((pairs) => {
        if (!pairs.length || seen.get(img) !== id || img.src !== url) return;
        img.setAttribute('data-ul-scan', '');
        for (const [name, key] of pairs) img.setAttribute('data-ul-' + name, key);
      }, () => { // not readable now: forget it, so that the next scan after a while tries again
        setTimeout(() => { results.delete(id); if (seen.get(img) === id) seen.delete(img); later(); }, 30000);
      });
    }
  }
  let waiting = false;
  function later() {
    if (waiting) return;
    waiting = true;
    setTimeout(() => { waiting = false; scan(); }, 100);
  }
  U.scans = { filter, add: (feature) => { features.push(feature); later(); } };
  root.addEventListener('load', (e) => { if (e.target.tagName === 'IMG') later(); }, true);
  new MutationObserver(later).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', ...U.flags().map((f) => 'data-ul-' + f)] });
})();
