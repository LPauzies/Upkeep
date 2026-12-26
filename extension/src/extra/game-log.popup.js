// "Save" button: asks the page in the active tab for its log.
(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const status = document.getElementById('ul-status');
  document.getElementById('ul-save-log').addEventListener('click', async () => {
    try {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      const { lines } = await api.tabs.sendMessage(tab.id, 'ul-save-log');
      status.textContent = lines ? 'Game log: ' + lines + ' lines saved' : 'Game log: nothing yet, open a match with the log visible';
    } catch (_) {
      status.textContent = 'Game log: open the Endstep tab and reload it';
    }
  });
})();
