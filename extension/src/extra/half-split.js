// 1v1 matches: both battlefield panels always get the same height and the drag handle goes away.
(() => {
  const U = globalThis.UpkeepExtra;
  const GRIP = '[role="separator"][aria-label="Resize battlefield split"]';
  const TOP = '.wr-resizable-panel:has(> ' + GRIP + ')';
  U.register({
    flag: 'half', // a change of flag makes Upkeep measure the page again: its phase bar follows the midline
    clean: (raw) => ({ half: raw.half === true }),
    options: [U.onOff('half', 'Even Battlefield Split', 'Both sides of the battlefield always get the same height (1v1 matches).')],
    css: (cfg) => (cfg.half
      ? U.block(TOP + ', ' + TOP + ' + * + .wr-resizable-panel', ['flex: 1 1 0', 'height: auto', 'min-height: 0'])
        + U.block(':is(.wr-resizable-panel > ' + GRIP + ', [role="slider"][aria-label="Resize battlefield split"])', ['display: none'])
        + U.block('[style*="--wr-board-split"]', ['--wr-board-split: 0.5'])
      : ''),
  });
})();
