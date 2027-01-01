// Collects the log during a match and saves it as a text file when the popup asks.
(() => {
  const U = globalThis.UpkeepExtra;
  const api = globalThis.browser ?? globalThis.chrome;

  // The side log and the full one word their rows differently: two collections, the longer one is saved.
  let logPath = '';
  let logs = { side: [], whole: [] };
  const lastRead = {};

  function rowText(node) {
    const label = node.getAttribute('aria-label') || node.querySelector(':scope > [aria-label]')?.getAttribute('aria-label');
    let text = label;
    if (!text) {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      const parts = [];
      while (walker.nextNode()) parts.push(walker.currentNode.data.trim());
      text = parts.filter(Boolean).join(' ');
    }
    text = text.replace(/\s+/g, ' ').replace(/^[\s:]+/, '').trim(); // rows without a player start with ": "
    if (node.classList.contains('gl-turn')) return '== ' + text + ' ==';
    if (node.classList.contains('gl-phase')) return '-- ' + text + ' --';
    return text;
  }

  function collectLog() {
    if (!document.documentElement.hasAttribute('data-ul-log')) return;
    if (!/^\/(game|spectate)\//.test(location.pathname)) return; // the last match can still be saved
    if (logPath !== location.pathname) {
      logPath = location.pathname;
      logs = { side: [], whole: [] };
    }
    const read = (sel) => {
      const root = document.querySelector(sel);
      const list = root?.querySelector(':scope > div:not([class])') ?? root; // the rows are in a plain div, next to the turn header
      return list ? Array.from(list.children, rowText).filter(Boolean) : [];
    };
    const add = (kind, sel) => {
      const rows = read(sel);
      const sig = logPath + '\n' + rows.join('\n');
      if (sig === lastRead[kind]) return; // nothing new: merging a long log is slow
      lastRead[kind] = sig;
      logs[kind] = U.mergeLog(logs[kind], rows);
    };
    add('side', ':is([data-leaf="logArea"], [data-log-area]) [role="log"]');
    // With a filter or a search the full log shows only some rows. Endstep keeps both here.
    // shortcut: changing the detail level during a match repeats the rows already collected; compare rows by turn if it matters
    const filtered = (sessionStorage.getItem('endstep.gameLog.filter') ?? 'all') !== 'all' || sessionStorage.getItem('endstep.gameLog.search')?.trim();
    if (!filtered) add('whole', ':is([data-gamelog-panel], [data-zone="gamelog-display"]) [role="log"]');
  }

  function saveLog() {
    collectLog();
    const size = (l) => l.reduce((n, s) => n + s.length, 0);
    const log = size(logs.whole) >= size(logs.side) ? logs.whole : logs.side;
    if (!size(log)) return 0;
    const d = new Date();
    const stamp = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', '-').replace(':', '');
    const url = URL.createObjectURL(new Blob([U.formatLog(log)], { type: 'text/plain' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'endstep-' + stamp + '.txt' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return size(log);
  }

  api.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg === 'ul-save-log') reply({ lines: saveLog() });
  });

  setInterval(collectLog, 1000);
})();
