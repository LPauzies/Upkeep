// "Optional Extras" panel of the options page, built from the "options" of each feature.
(() => {
  const U = globalThis.UpkeepExtra;
  const { ready, config, save } = globalThis.UpkeepOptions; // options.js owns upkeep_config_v2
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const el = (tag, props) => Object.assign(document.createElement(tag), props);

  function row({ label, hint, choices }) {
    const isOn = (choice) => {
      const cfg = U.cleanConfig(config().extras);
      const wanted = U.cleanConfig({ ...cfg, ...choice.set });
      return Object.keys(choice.set).every((key) => same(cfg[key], wanted[key]))
        && Object.entries(choice.upkeep ?? {}).every(([key, value]) => config()[key] === value);
    };
    const pick = (choice) => {
      save({ ...choice.upkeep, extras: U.changed({ ...config().extras, ...choice.set }) }, label + ': ' + choice.label + '.');
      sync();
    };
    const text = el('div', { className: 'style-row-meta' });
    text.append(el('span', { className: 'style-row-label', textContent: label }), el('span', { className: 'style-row-hint', textContent: hint }));
    let control;
    let sync;
    if (choices.length === 2) {
      control = el('div', { className: 'style-toggle' });
      control.setAttribute('role', 'radiogroup');
      const buttons = choices.map((choice) => {
        const button = el('button', { type: 'button', className: 'style-btn', textContent: choice.label });
        button.setAttribute('role', 'radio');
        button.addEventListener('click', () => pick(choice));
        return button;
      });
      control.append(...buttons);
      sync = () => buttons.forEach((button, i) => {
        button.classList.toggle('is-active', isOn(choices[i]));
        button.setAttribute('aria-checked', String(isOn(choices[i])));
      });
    } else {
      control = el('select', { className: 'wp-select' });
      const custom = new Option('Custom (set in the popup)', '');
      custom.disabled = true;
      control.append(...choices.map((choice, i) => new Option(choice.label, String(i))), custom);
      control.addEventListener('change', () => pick(choices[control.value]));
      sync = () => {
        const at = choices.findIndex(isOn);
        control.value = at < 0 ? '' : String(at);
      };
    }
    control.setAttribute('aria-label', label);
    sync();
    const line = el('div', { className: 'style-row' });
    line.append(text, control);
    return line;
  }

  const render = () => document.getElementById('extras-rows').replaceChildren(...U.options().map(row));
  ready.then(render);
  document.getElementById('btn-reset-extras').addEventListener('click', () => {
    save({ extras: {} }, 'Optional extras reset to defaults.');
    render();
  });
})();
