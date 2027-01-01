// Game log export: merging and formatting.
(() => {
  // The side log shows only the last 80 rows, so each reading ("cur") is aligned with what was collected.
  // "segments" holds one list of rows per game; only the last one is aligned.
  function mergeLog(segments, cur) {
    if (!cur.length) return segments;
    const last = segments.at(-1);
    if (!last) return [cur.slice()];
    // The full log always starts from the first row: no need to align it.
    if (last.length > 3 && cur.length >= last.length && last.slice(0, -1).every((row, i) => row === cur[i])) return [...segments.slice(0, -1), cur.slice()];
    let best = 0;
    let shift = 0;
    for (let d = 1 - cur.length; d < last.length; d++) {
      let same = 0;
      for (let i = Math.max(0, -d); i < cur.length && i + d < last.length; i++) if (cur[i] === last[i + d]) same++;
      if (same && same >= best) [best, shift] = [same, d];
    }
    const merged = shift > 0 ? last.slice(0, shift).concat(cur) : cur.slice();
    const aligned = best >= Math.min(3, cur.length, last.length);
    // The last row may change while it updates; losing many means that another game has started.
    if (!aligned || merged.length < last.length - 5) return [...segments, cur.slice()];
    return [...segments.slice(0, -1), merged];
  }

  const formatLog = (segments) => segments.map((s, i) => '##### Part ' + (i + 1) + '\n' + s.join('\n')).join('\n\n') + '\n';

  const U = globalThis.UpkeepExtra;
  U.register({
    flag: 'log',
    clean: (raw) => ({ log: raw.log === true }),
    options: [U.onOff('log', 'Record the Game Log', 'Collects the log while you play, so that the Save button of the popup can write it to a text file. Nothing leaves your computer.')],
  });
  Object.assign(U, { mergeLog, formatLog });
})();
