// "Save" button: asks the page in the active tab for its log.
(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const { popup } = globalThis.UpkeepExtra;
  const status = document.getElementById('ul-status');
  const button = document.getElementById('ul-save-log');
  const sync = () => (button.disabled = !popup.cfg.log);
  popup.onFill(sync);
  document.getElementById('ul-log').addEventListener('change', sync);
  button.addEventListener('click', async () => {
    try {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      const { lines } = await api.tabs.sendMessage(tab.id, 'ul-save-log');
      status.textContent = lines ? 'Game log: ' + lines + ' lines saved' : 'Game log: nothing yet, open a match with the log visible';
    } catch (_) {
      status.textContent = 'Game log: open the Endstep tab and reload it';
    }
  });
})();
