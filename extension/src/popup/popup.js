(() => {
  const extApi = globalThis.browser ?? globalThis.chrome;
  const STORAGE_KEY = 'upkeep_config_v2';
  const LAYOUTS_STORAGE_KEY = 'upkeep_window_layouts_v1';

  const DEFAULT_WINDOW_ZONES = {
    stack: { persistPosition: true, persistSize: true, persistState: false },
    myGraveyard: { persistPosition: true, persistSize: true, persistState: true },
    oppGraveyard: { persistPosition: true, persistSize: true, persistState: true },
    myExile: { persistPosition: true, persistSize: true, persistState: false },
    oppExile: { persistPosition: true, persistSize: true, persistState: false },
    myLibrary: { persistPosition: true, persistSize: false, persistState: false },
    oppLibrary: { persistPosition: true, persistSize: false, persistState: false },
    gamelog: { persistPosition: true, persistSize: true, persistState: true },
    revealTracker: { persistPosition: true, persistSize: true, persistState: false },
  };

  const DEFAULT_WINDOW_PERSISTENCE = {
    enabled: true,
    autoSwitchScope: 'manual',
    activeProfileId: 'default',
    zones: DEFAULT_WINDOW_ZONES,
  };

  const COLOR_PRESETS = {
    none: {
      bfSelfMyTurn: '#182030',
      bfOppMyTurn: '#0d1119',
      bfSelfOppTurn: '#0d1119',
      bfOppOppTurn: '#182132',
      phaseCurrent: '#e5484d',
      phaseStopMine: '#d6ab56',
      phaseStopOpp: '#6ea8f0',
      lifeNormal: '#f4f6fa',
      targetBar: '#f5d076',
      undoButton: '#e5484d',
      priorityMe: '#ffc83d',
      priorityOpp: '#6ea8f0',
    },
    deuteranopia: {
      bfSelfMyTurn: '#221d11',
      bfOppMyTurn: '#0b0e14',
      bfSelfOppTurn: '#0b0e14',
      bfOppOppTurn: '#102030',
      phaseCurrent: '#cc79a7',
      phaseStopMine: '#e69f00',
      phaseStopOpp: '#56b4e9',
      lifeNormal: '#ffffff',
      targetBar: '#f0e442',
      undoButton: '#d55e00',
      priorityMe: '#f0e442',
      priorityOpp: '#56b4e9',
    },
    tritanopia: {
      bfSelfMyTurn: '#241419',
      bfOppMyTurn: '#0b0e14',
      bfSelfOppTurn: '#0b0e14',
      bfOppOppTurn: '#0f2326',
      phaseCurrent: '#ff99c8',
      phaseStopMine: '#ff5c5c',
      phaseStopOpp: '#00c2b2',
      lifeNormal: '#ffffff',
      targetBar: '#ffd6e7',
      undoButton: '#ff4d6d',
      priorityMe: '#ff99c8',
      priorityOpp: '#00c2b2',
    },
    'high-contrast': {
      bfSelfMyTurn: '#1e2636',
      bfOppMyTurn: '#080a0f',
      bfSelfOppTurn: '#080a0f',
      bfOppOppTurn: '#1a2538',
      phaseCurrent: '#ffd166',
      phaseStopMine: '#ffd166',
      phaseStopOpp: '#7ce8ff',
      lifeNormal: '#ffffff',
      targetBar: '#ffffff',
      undoButton: '#ff5a5f',
      priorityMe: '#ffd166',
      priorityOpp: '#7ce8ff',
    },
  };

  const QUICK_COLOR_FIELDS = [
    { key: 'bfSelfMyTurn', label: 'You (Your Turn)', title: 'Your battlefield on your turn', group: 'bf' },
    { key: 'bfOppMyTurn', label: 'Opp (Your Turn)', title: 'Opponent battlefield on your turn', group: 'bf' },
    { key: 'bfSelfOppTurn', label: 'You (Opp Turn)', title: 'Your battlefield on opponent turn', group: 'bf' },
    { key: 'bfOppOppTurn', label: 'Opp (Opp Turn)', title: 'Opponent battlefield on opponent turn', group: 'bf' },
    { key: 'phaseCurrent', label: 'Active Step', title: 'Top & bottom pointer arrows on current step', group: 'accent' },
    { key: 'phaseStopMine', label: 'Your Stops', title: 'Bottom bar on phase steps for your turn stops (your side)', group: 'accent' },
    { key: 'phaseStopOpp', label: 'Opp Stops', title: 'Top bar on phase steps for opponent turn stops (opponent side)', group: 'accent' },
    { key: 'lifeNormal', label: 'Life (>5 PV)', title: 'Life total outside red zone (> 5 PV)', group: 'accent' },
    { key: 'targetBar', label: 'Target Bar', title: 'Target counter & prompt highlight', group: 'accent' },
    { key: 'undoButton', label: 'Undo Button', title: 'Undo button color in Decision box (default red)', group: 'accent' },
    { key: 'priorityMe', label: 'Your Priority', title: 'Color for your priority highlights, phase bar tint & floating HUD', group: 'accent' },
    { key: 'priorityOpp', label: 'Opp Priority', title: 'Color for opponent priority side, phase bar tint & floating HUD', group: 'accent' },
  ];

  const SWATCH_PALETTES = {
    bf: [
      '#080a0f',
      '#0d1119',
      '#182030',
      '#1c2940',
      '#102030',
      '#122620',
      '#221d11',
      '#2a1d14',
      '#241419',
      '#1d1530',
    ],
    accent: [
      '#e5484d',
      '#d6ab56',
      '#f5d076',
      '#6ea8f0',
      '#4cb782',
      '#f4f6fa',
      '#cc79a7',
      '#ff99c8',
      '#00c2b2',
      '#ffd166',
    ],
  };

  const DEFAULT_SHORTCUTS = {
    toggleTheme: 'u',
    toggleGraveyard: 'g',
    toggleLogs: 'l',
  };

  function normalizeShortcutBinding(raw) {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) return '';
    const rawParts = trimmed === '+' ? ['+'] : trimmed.split('+');
    const mods = { ctrl: false, alt: false, shift: false, meta: false };
    let key = '';
    for (let i = 0; i < rawParts.length; i += 1) {
      const part = rawParts[i].trim();
      if (!part) {
        if (i === rawParts.length - 1 && trimmed.endsWith('++')) key = '+';
        continue;
      }
      if (part === 'ctrl' || part === 'control') mods.ctrl = true;
      else if (part === 'alt' || part === 'opt' || part === 'option') mods.alt = true;
      else if (part === 'shift') mods.shift = true;
      else if (part === 'meta' || part === 'cmd' || part === 'command' || part === 'super') mods.meta = true;
      else key = part === ' ' ? 'space' : part;
    }
    if (!key) return '';
    if (
      key === 'control' ||
      key === 'shift' ||
      key === 'alt' ||
      key === 'meta' ||
      key === 'altgraph' ||
      key === 'escape' ||
      key === 'esc' ||
      key === 'backspace' ||
      key === 'delete' ||
      key === 'dead' ||
      key === 'unidentified' ||
      key === 'process'
    ) {
      return '';
    }
    const ordered = [];
    if (mods.ctrl) ordered.push('ctrl');
    if (mods.alt) ordered.push('alt');
    if (mods.shift && (/^[a-z0-9]$/.test(key) || key.length > 1)) ordered.push('shift');
    if (mods.meta) ordered.push('meta');
    ordered.push(key);
    return ordered.join('+');
  }

  function mergeShortcuts(raw) {
    const out = { ...DEFAULT_SHORTCUTS };
    if (!raw || typeof raw !== 'object') return out;
    ['toggleTheme', 'toggleGraveyard', 'toggleLogs'].forEach((k) => {
      if (typeof raw[k] === 'string') {
        const trimmed = raw[k].trim();
        out[k] = trimmed === '' ? '' : normalizeShortcutBinding(trimmed) || DEFAULT_SHORTCUTS[k];
      }
    });
    return out;
  }

  function shortcutFromKeyEvent(e) {
    const code = String(e.code || '');
    const rawKey = String(e.key || '');
    let key = '';
    if (/^Key([A-Z])$/.test(code) && (e.altKey || rawKey.length !== 1 || rawKey.charCodeAt(0) > 127)) {
      key = code.slice(3).toLowerCase();
    } else if (/^Digit([0-9])$/.test(code) && (e.altKey || rawKey.length !== 1 || !/^[0-9]$/.test(rawKey))) {
      key = code.slice(5);
    } else if (rawKey === ' ') {
      key = 'space';
    } else {
      key = rawKey.toLowerCase();
    }
    const parts = [];
    if (e.ctrlKey) parts.push('ctrl');
    if (e.altKey) parts.push('alt');
    if (e.shiftKey && (/^[a-z0-9]$/.test(key) || key.length > 1)) parts.push('shift');
    if (e.metaKey) parts.push('meta');
    parts.push(key);
    return normalizeShortcutBinding(parts.join('+'));
  }

  function formatShortcutLabel(binding) {
    const norm = normalizeShortcutBinding(binding);
    if (!norm) return 'Off';
    const parts = norm === '+' ? ['+'] : norm.split('+');
    return parts
      .map((p, idx) => {
        if (p === '' && idx === parts.length - 1 && norm.endsWith('++')) return '+';
        if (p === 'ctrl') return 'Ctrl';
        if (p === 'alt') return 'Alt';
        if (p === 'shift') return 'Shift';
        if (p === 'meta') return 'Meta';
        if (p === 'space') return 'Space';
        if (p === 'arrowup') return '↑';
        if (p === 'arrowdown') return '↓';
        if (p === 'arrowleft') return '←';
        if (p === 'arrowright') return '→';
        if (/^f\d{1,2}$/.test(p)) return p.toUpperCase();
        if (p.length === 1) return p.toUpperCase();
        return p.charAt(0).toUpperCase() + p.slice(1);
      })
      .join('+');
  }

  const DEFAULTS = {
    enabled: true,
    showMidlineTimeline: true,
    timelinePosition: 'midline',
    autoOpenLogsLeft: true,
    alwaysShowOpponentGraveyard: true,
    hideActionToasts: true,
    anchorStackTopLeft: true,
    highContrastHud: true,
    enableHoverZoom: true,
    logsWidth: 278,
    graveyardWidth: 268,
    colorblindMode: 'none',
    theme: 'upkeep',
    battlefieldStyle: 'solid',
    battlefieldTexture: true,
    hidePermanentAbilityGlow: false,
    reduceUiGlow: true,
    graveyardLayout: 'stacked',
    slimRightRail: false,
    graveyardAutoScroll: false,
    graveyardGroupDuplicates: false,
    perPlayerTurnCounter: true,
    textOnlyLogReveals: false,
    swapGraveyardAndLog: false,
    priorityHighlight: 'panel',
    priorityPhaseBar: false,
    floatingPriorityHud: false,
    colors: { ...COLOR_PRESETS.none },
    shortcuts: { ...DEFAULT_SHORTCUTS },
    windowPersistence: structuredClone(DEFAULT_WINDOW_PERSISTENCE),
  };

  let current = {
    ...DEFAULTS,
    colors: { ...COLOR_PRESETS.none },
    shortcuts: { ...DEFAULT_SHORTCUTS },
    windowPersistence: structuredClone(DEFAULT_WINDOW_PERSISTENCE),
  };
  const swatchRefs = new Map();
  const extraFields = new Map(); // colors registered by extra/themes.popup.js
  let themedColors = () => ({}); // colors the app theme gives to fields the user has not changed
  let activeColorKey = null;
  let editorHsv = { h: 0, s: 0.5, v: 0.5 };
  let activeTab = 'settings';
  const GITHUB_REPO_OWNER = 'LPauzies';
  const GITHUB_REPO_NAME = 'Upkeep';
  const GITHUB_ISSUES_NEW_URL = `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/issues/new`;
  const GITHUB_CONTRIBUTORS_API_URL = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/contributors?per_page=30`;
  const CONTRIBUTORS_CACHE_KEY = 'upkeep_contributors_cache_v1';
  const CONTRIBUTORS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
  const DEFAULT_CONTRIBUTORS = [
    {
      login: 'LPauzies',
      htmlUrl: 'https://github.com/LPauzies',
      avatarUrl: 'https://avatars.githubusercontent.com/u/26601532?v=4',
      contributions: 37,
    },
    {
      login: 'CarlosPerson',
      htmlUrl: 'https://github.com/CarlosPerson',
      avatarUrl: 'https://avatars.githubusercontent.com/u/1760653?v=4',
      contributions: 3,
    },
  ];
  let contributorsLoaded = false;
  // Public HTTPS URL of the Cloudflare Worker GitHub Issues + Discord relay (can be overridden via UPKEEP_BUG_REPORT_URL).
  const BUG_REPORT_ENDPOINT = 'https://upkeep-github-issues.lucas-pauzies.workers.dev';

  function sanitizeHex(val, fallback) {
    if (typeof val !== 'string') return fallback;
    let trimmed = val.trim();
    if (/^[0-9a-fA-F]{6}$/.test(trimmed)) trimmed = `#${trimmed}`;
    if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
    return fallback;
  }

  function hexToHsv(hex) {
    const clean = sanitizeHex(hex, '#182030').slice(1);
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d > 0) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    const s = max === 0 ? 0 : d / max;
    const v = max;
    return { h, s, v };
  }

  function hsvToHex(h, s, v) {
    const hh = ((h % 360) + 360) % 360;
    const ss = Math.max(0, Math.min(1, s));
    const vv = Math.max(0, Math.min(1, v));
    const c = vv * ss;
    const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
    const m = vv - c;
    let r = 0;
    let g = 0;
    let b = 0;
    if (hh < 60) [r, g, b] = [c, x, 0];
    else if (hh < 120) [r, g, b] = [x, c, 0];
    else if (hh < 180) [r, g, b] = [0, c, x];
    else if (hh < 240) [r, g, b] = [0, x, c];
    else if (hh < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function getActivePresetPalette() {
    const presetKey = COLOR_PRESETS[current.colorblindMode] ? current.colorblindMode : 'none';
    return COLOR_PRESETS[presetKey];
  }

  async function loadLayoutsProfiles() {
    try {
      const res = await extApi?.storage?.local?.get?.(LAYOUTS_STORAGE_KEY);
      const raw = res && res[LAYOUTS_STORAGE_KEY];
      if (raw && raw.profiles && typeof raw.profiles === 'object') {
        return raw.profiles;
      }
    } catch (_) {}
    return {
      default: { id: 'default', name: 'Default Layout', scope: 'global', matchKey: '' },
    };
  }

  function mergeWindowPersistence(savedWp) {
    const wp = savedWp && typeof savedWp === 'object' ? savedWp : {};
    const zones = {};
    for (const [zoneId, defRule] of Object.entries(DEFAULT_WINDOW_ZONES)) {
      const r = wp.zones && typeof wp.zones[zoneId] === 'object' ? wp.zones[zoneId] : {};
      zones[zoneId] = {
        persistPosition: typeof r.persistPosition === 'boolean' ? r.persistPosition : defRule.persistPosition,
        persistSize: typeof r.persistSize === 'boolean' ? r.persistSize : defRule.persistSize,
        persistState: typeof r.persistState === 'boolean' ? r.persistState : defRule.persistState,
      };
    }
    return {
      enabled: wp.enabled !== false,
      autoSwitchScope: wp.autoSwitchScope === 'format' || wp.autoSwitchScope === 'deck' ? wp.autoSwitchScope : 'manual',
      activeProfileId:
        typeof wp.activeProfileId === 'string' && wp.activeProfileId.trim() ? wp.activeProfileId.trim() : 'default',
      zones,
    };
  }

  async function loadStored() {
    try {
      const localRes = await extApi?.storage?.local?.get?.(STORAGE_KEY);
      if (localRes && localRes[STORAGE_KEY]) {
        return localRes[STORAGE_KEY];
      }
    } catch (_) {}

    try {
      const syncRes = await extApi?.storage?.sync?.get?.(STORAGE_KEY);
      if (syncRes && syncRes[STORAGE_KEY]) {
        return syncRes[STORAGE_KEY];
      }
    } catch (_) {}

    return null;
  }

  async function save() {
    try {
      await extApi?.storage?.local?.set?.({ [STORAGE_KEY]: current });
    } catch (_) {}
    try {
      await extApi?.storage?.sync?.set?.({ [STORAGE_KEY]: current });
    } catch (_) {}
  }

  function updateEnabledUi() {
    const isEnabled = Boolean(current.enabled);
    document.body.dataset.enabled = isEnabled ? 'true' : 'false';
    const statusText = document.getElementById('status-text');
    const banner = document.getElementById('disabled-banner');
    if (statusText) {
      statusText.textContent = isEnabled ? 'Active on endstep.cc' : 'Disabled';
    }
    if (banner) {
      banner.hidden = isEnabled || activeTab !== 'settings';
    }
  }

  function syncEditorVisuals(updateHexInput) {
    if (!activeColorKey) return;
    const svPad = document.getElementById('color-sv-pad');
    const svThumb = document.getElementById('color-sv-thumb');
    const hueThumb = document.getElementById('color-hue-thumb');
    const preview = document.getElementById('color-editor-preview');
    const hexInput = document.getElementById('color-editor-hex');

    const hex = hsvToHex(editorHsv.h, editorHsv.s, editorHsv.v);
    if (svPad) svPad.style.backgroundColor = hsvToHex(editorHsv.h, 1, 1);
    if (svThumb) {
      svThumb.style.left = `${(editorHsv.s * 100).toFixed(2)}%`;
      svThumb.style.top = `${((1 - editorHsv.v) * 100).toFixed(2)}%`;
    }
    if (hueThumb) {
      hueThumb.style.left = `${((editorHsv.h / 360) * 100).toFixed(2)}%`;
    }
    if (preview) preview.style.backgroundColor = hex;
    if (updateHexInput && hexInput && document.activeElement !== hexInput) {
      hexInput.value = hex.toUpperCase();
    }
  }

  function shownColor(key) {
    return (
      extraFields.get(key)?.get() ??
      themedColors(current)[key] ??
      sanitizeHex(current.colors?.[key], getActivePresetPalette()[key])
    );
  }

  function applyColorValue(key, hex, syncHexField) {
    const extra = extraFields.get(key);
    const clean = sanitizeHex(hex, shownColor(key));
    if (extra) extra.set(clean);
    else current.colors = { ...current.colors, [key]: clean };
    const ref = swatchRefs.get(key);
    if (ref) {
      ref.swatch.style.backgroundColor = clean;
      ref.hexLabel.textContent = clean.toUpperCase();
    }
    if (activeColorKey === key) {
      syncEditorVisuals(syncHexField !== false);
    }
    if (!extra) save();
  }

  function closeColorEditor() {
    activeColorKey = null;
    const editor = document.getElementById('popup-color-editor');
    if (editor) editor.hidden = true;
    swatchRefs.forEach(({ button }) => {
      button.classList.remove('is-active');
      button.setAttribute('aria-expanded', 'false');
    });
  }

  function openColorEditor(key) {
    if (activeColorKey === key) {
      closeColorEditor();
      return;
    }

    const field = extraFields.get(key) || QUICK_COLOR_FIELDS.find((f) => f.key === key);
    const editor = document.getElementById('popup-color-editor');
    const titleEl = document.getElementById('color-editor-title');
    const swatchesEl = document.getElementById('color-editor-swatches');
    const hexInput = document.getElementById('color-editor-hex');
    if (!field || !editor) return;

    activeColorKey = key;
    const hex = shownColor(key);
    editorHsv = hexToHsv(hex);
    swatchRefs.get(key).button.parentElement.after(editor);

    if (titleEl) titleEl.textContent = field.title;

    if (swatchesEl) {
      while (swatchesEl.firstChild) swatchesEl.removeChild(swatchesEl.firstChild);
      const list = SWATCH_PALETTES[field.group] || SWATCH_PALETTES.accent;
      list.forEach((swHex) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'color-quick-swatch';
        btn.style.backgroundColor = swHex;
        btn.title = swHex.toUpperCase();
        btn.setAttribute('aria-label', `Select ${swHex.toUpperCase()}`);
        btn.addEventListener('click', () => {
          editorHsv = hexToHsv(swHex);
          applyColorValue(key, swHex, true);
          if (hexInput) hexInput.value = swHex.toUpperCase();
        });
        swatchesEl.appendChild(btn);
      });
    }

    swatchRefs.forEach(({ button }, k) => {
      const isSelected = k === key;
      button.classList.toggle('is-active', isSelected);
      button.setAttribute('aria-expanded', isSelected ? 'true' : 'false');
    });

    editor.hidden = false;
    if (hexInput) hexInput.value = hex.toUpperCase();
    syncEditorVisuals(true);
    editor.scrollIntoView({ block: 'nearest' });
  }

  function paintChips() {
    swatchRefs.forEach(({ swatch, hexLabel }, key) => {
      const hex = shownColor(key);
      swatch.style.backgroundColor = hex;
      hexLabel.textContent = hex.toUpperCase();
    });
  }

  function syncColorGridUi() {
    paintChips();
    if (activeColorKey) {
      const hex = shownColor(activeColorKey);
      editorHsv = hexToHsv(hex);
      const hexInput = document.getElementById('color-editor-hex');
      if (hexInput) hexInput.value = hex.toUpperCase();
      syncEditorVisuals(true);
    }
  }

  function renderColorGrid() {
    const grid = document.getElementById('popup-colors-grid');
    if (!grid) return;
    while (grid.firstChild) grid.removeChild(grid.firstChild);
    swatchRefs.clear();

    const addChip = (grid, { key, label, title }) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'color-chip';
      chip.title = title;
      chip.setAttribute('aria-expanded', 'false');

      const swatch = document.createElement('span');
      swatch.className = 'color-swatch';
      swatch.setAttribute('aria-hidden', 'true');

      const meta = document.createElement('span');
      meta.className = 'color-chip-meta';

      const nameEl = document.createElement('span');
      nameEl.className = 'color-chip-name';
      nameEl.textContent = label;

      const hexEl = document.createElement('span');
      hexEl.className = 'color-chip-hex';

      chip.addEventListener('click', () => openColorEditor(key));

      meta.appendChild(nameEl);
      meta.appendChild(hexEl);
      chip.appendChild(swatch);
      chip.appendChild(meta);
      grid.appendChild(chip);

      swatchRefs.set(key, { button: chip, swatch, hexLabel: hexEl });
    };
    QUICK_COLOR_FIELDS.forEach((field) => addChip(grid, field));
    extraFields.forEach((field) => field.grid.replaceChildren());
    extraFields.forEach((field) => addChip(field.grid, field));

    syncColorGridUi();
  }

  function setupColorEditorEvents() {
    const svPad = document.getElementById('color-sv-pad');
    const hueBar = document.getElementById('color-hue-bar');
    const hexInput = document.getElementById('color-editor-hex');
    const resetBtn = document.getElementById('color-editor-reset');
    const closeBtn = document.getElementById('color-editor-close');

    if (svPad) {
      const updateFromPointer = (e) => {
        if (!activeColorKey) return;
        const rect = svPad.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const v = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
        editorHsv = { h: editorHsv.h, s, v };
        const nextHex = hsvToHex(editorHsv.h, s, v);
        if (hexInput) hexInput.value = nextHex.toUpperCase();
        applyColorValue(activeColorKey, nextHex, true);
      };

      svPad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        svPad.setPointerCapture?.(e.pointerId);
        updateFromPointer(e);
      });
      svPad.addEventListener('pointermove', (e) => {
        if (e.buttons === 1 || svPad.hasPointerCapture?.(e.pointerId)) {
          updateFromPointer(e);
        }
      });
    }

    if (hueBar) {
      const updateHueFromPointer = (e) => {
        if (!activeColorKey) return;
        const rect = hueBar.getBoundingClientRect();
        if (!rect.width) return;
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const h = ratio >= 1 ? 359.5 : ratio * 360;
        editorHsv = { h, s: editorHsv.s, v: editorHsv.v };
        const nextHex = hsvToHex(editorHsv.h, editorHsv.s, editorHsv.v);
        if (hexInput) hexInput.value = nextHex.toUpperCase();
        applyColorValue(activeColorKey, nextHex, true);
      };

      hueBar.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        hueBar.setPointerCapture?.(e.pointerId);
        updateHueFromPointer(e);
      });
      hueBar.addEventListener('pointermove', (e) => {
        if (e.buttons === 1 || hueBar.hasPointerCapture?.(e.pointerId)) {
          updateHueFromPointer(e);
        }
      });
    }

    if (hexInput) {
      hexInput.addEventListener('input', () => {
        if (!activeColorKey) return;
        const raw = hexInput.value.trim();
        const normalized = raw.startsWith('#') ? raw : `#${raw}`;
        if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
          editorHsv = hexToHsv(normalized);
          applyColorValue(activeColorKey, normalized, false);
        }
      });
      hexInput.addEventListener('blur', () => {
        if (!activeColorKey) return;
        hexInput.value = shownColor(activeColorKey).toUpperCase();
      });
    }

    resetBtn?.addEventListener('click', () => {
      if (!activeColorKey) return;
      const fallbackPalette = getActivePresetPalette();
      const extra = extraFields.get(activeColorKey);
      if (extra) return extra.reset();
      const defHex = fallbackPalette[activeColorKey];
      editorHsv = hexToHsv(defHex);
      if (hexInput) hexInput.value = defHex.toUpperCase();
      applyColorValue(activeColorKey, defHex, true);
      syncColorGridUi();
    });

    closeBtn?.addEventListener('click', closeColorEditor);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && activeColorKey) {
        e.preventDefault();
        e.stopPropagation();
        closeColorEditor();
      }
    });
  }

  function getExtensionVersion() {
    try {
      const manifest = extApi?.runtime?.getManifest?.();
      const rawVersion = manifest?.version_name || manifest?.version;
      if (rawVersion) {
        const clean = String(rawVersion).trim();
        return clean.startsWith('v') ? clean : `v${clean}`;
      }
    } catch (_) {}
    return '';
  }

  function renderVersionBadge() {
    const versionEl = document.getElementById('app-version');
    if (!versionEl) return;
    const version = getExtensionVersion();
    if (version) {
      versionEl.textContent = version;
      versionEl.title = `Upkeep ${version}`;
      versionEl.hidden = false;
    }
  }

  function detectBrowserOption() {
    try {
      const rootUrl = String(extApi?.runtime?.getURL?.('') || '');
      if (rootUrl.startsWith('moz-extension://')) return 'Firefox (Desktop)';
    } catch (_) {}

    const ua = String(navigator.userAgent || '');
    if (/firefox|fxios/i.test(ua)) return 'Firefox (Desktop)';

    try {
      const brands = Array.isArray(navigator.userAgentData?.brands)
        ? navigator.userAgentData.brands.map((b) => String(b.brand || '')).join(' ')
        : '';
      if (/edge|brave|opera|vivaldi|arc/i.test(brands)) {
        return 'Brave / Edge / Other Chromium';
      }
    } catch (_) {}

    if (/edg\/|edga\/|opr\/|opera|vivaldi|brave/i.test(ua) || Boolean(navigator.brave)) {
      return 'Brave / Edge / Other Chromium';
    }
    return 'Chrome';
  }

  function buildDiagnosticsSummary() {
    const version = getExtensionVersion() || 'unknown';
    const browser = detectBrowserOption();
    const screenSize =
      typeof window !== 'undefined' && window.screen
        ? `${window.screen.width}x${window.screen.height}`
        : 'unknown';
    const flags = [
      `enabled=${Boolean(current.enabled)}`,
      `timeline=${current.showMidlineTimeline ? (current.timelinePosition === 'above-hand' ? 'above-hand' : 'midline') : 'false'}`,
      `dualGY=${Boolean(current.alwaysShowOpponentGraveyard)}`,
      `logsLeft=${Boolean(current.autoOpenLogsLeft)}`,
      `stackAnchor=${Boolean(current.anchorStackTopLeft)}`,
      `persistWin=${Boolean(current.windowPersistence?.enabled)}`,
      `bf=${current.battlefieldStyle || 'solid'}${current.battlefieldTexture ? '+tex' : ''}${current.hidePermanentAbilityGlow ? '+noglow' : ''}${current.reduceUiGlow !== false ? '+calm' : ''}`,
      `gy=${current.graveyardLayout}${current.graveyardGroupDuplicates ? '+grp' : '+exact'}${current.graveyardAutoScroll ? '+scroll' : ''}${current.slimRightRail ? '+slim' : ''}${current.swapGraveyardAndLog ? '+swap' : ''}`,
      `logTextReveals=${Boolean(current.textOnlyLogReveals)}`,
      `mtgoTurns=${Boolean(current.perPlayerTurnCounter)}`,
      `prio=${current.priorityHighlight || 'panel'}${current.priorityPhaseBar ? '+bar' : ''}${current.floatingPriorityHud ? '+hud' : ''}`,
      `palette=${current.colorblindMode || 'none'}`,
      `extras=${globalThis.UpkeepExtra?.describe(current.extras) ?? 'none'}`,
      `keys=${(current.shortcuts?.toggleTheme || 'off')}/${(current.shortcuts?.toggleGraveyard || 'off')}/${(current.shortcuts?.toggleLogs || 'off')}`,
    ];
    return {
      version,
      browser,
      screenSize,
      configFlags: flags.join(', '),
      compactLine: `Upkeep ${version} · ${browser} · ${screenSize}`,
      markdownBlock: [
        '---',
        '**Environment & Upkeep Diagnostics**',
        `- Upkeep: \`${version}\``,
        `- Browser: ${browser}`,
        `- Screen: \`${screenSize}\``,
        `- Config: \`${flags.join(', ')}\``,
      ].join('\n'),
    };
  }

  function updateBugDiagnosticsPreview() {
    const previewEl = document.getElementById('bug-diag-preview');
    const includeEl = document.getElementById('bug-include-diag');
    if (!previewEl) return;
    const show = includeEl ? includeEl.checked : true;
    previewEl.hidden = !show;
    if (show) {
      previewEl.textContent = buildDiagnosticsSummary().compactLine;
    }
  }

  function setBugFeedback(message, isError) {
    const el = document.getElementById('bug-feedback');
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.textContent = '';
      el.classList.remove('is-error');
      return;
    }
    el.textContent = message;
    el.classList.toggle('is-error', Boolean(isError));
    el.hidden = false;
  }

  const IGNORED_CONTRIBUTOR_LOGINS = new Set([
    'claude',
    'claude-code',
    'anthropic-claude',
    'copilot',
    'dependabot',
    'renovate',
    'github-actions',
  ]);

  function sanitizeContributorEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const login = String(raw.login || '').trim();
    const lower = login.toLowerCase();
    if (
      !login ||
      raw.type === 'Bot' ||
      /\[bot\]$/i.test(login) ||
      IGNORED_CONTRIBUTOR_LOGINS.has(lower) ||
      lower.startsWith('claude-') ||
      lower.includes('claude[bot]')
    ) {
      return null;
    }

    let htmlUrl = `https://github.com/${encodeURIComponent(login)}`;
    try {
      const parsed = new URL(String(raw.htmlUrl || raw.html_url || htmlUrl));
      if (parsed.protocol === 'https:' && parsed.hostname === 'github.com') {
        htmlUrl = parsed.toString();
      }
    } catch (_) {}

    let avatarUrl = '';
    const rawAvatar = String(raw.avatarUrl || raw.avatar_url || '').trim();
    if (rawAvatar) {
      try {
        const parsed = new URL(rawAvatar);
        if (parsed.protocol === 'https:' && parsed.hostname === 'avatars.githubusercontent.com') {
          avatarUrl = parsed.toString();
        }
      } catch (_) {}
    }

    const countNum = Number(raw.contributions);
    const contributions = Number.isFinite(countNum) && countNum > 0 ? Math.round(countNum) : 0;

    return { login, htmlUrl, avatarUrl, contributions };
  }

  function getInitials(login) {
    const clean = String(login || '').replace(/[^a-zA-Z0-9]/g, '');
    if (!clean) return 'UP';
    const uppers = clean.match(/[A-Z]/g);
    if (uppers && uppers.length >= 2) return (uppers[0] + uppers[1]).slice(0, 2);
    return clean.slice(0, 2).toUpperCase();
  }

  function renderContributorsList(list) {
    const grid = document.getElementById('contributors-grid');
    const countEl = document.getElementById('contributors-count');
    if (!grid) return;

    const clean = (Array.isArray(list) ? list : [])
      .map(sanitizeContributorEntry)
      .filter(Boolean);
    const entries = clean.length > 0 ? clean : DEFAULT_CONTRIBUTORS;

    if (countEl) {
      countEl.textContent = `${entries.length} on GitHub ↗`;
    }

    grid.replaceChildren();
    entries.forEach((entry) => {
      const link = document.createElement('a');
      link.className = 'contributor-avatar-link';
      link.href = entry.htmlUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.dataset.login = entry.login;

      const isCreator = entry.login.toLowerCase() === GITHUB_REPO_OWNER.toLowerCase();
      const details = [];
      if (isCreator) details.push('Creator');
      if (entry.contributions > 0) {
        details.push(`${entry.contributions} ${entry.contributions === 1 ? 'commit' : 'commits'}`);
      }
      const label = details.length > 0 ? `@${entry.login} (${details.join(' · ')})` : `@${entry.login}`;
      link.title = label;
      link.setAttribute('aria-label', label);

      const fallback = document.createElement('span');
      fallback.className = 'contributor-avatar-fallback';
      fallback.textContent = getInitials(entry.login);

      if (entry.avatarUrl) {
        const img = document.createElement('img');
        img.className = 'contributor-avatar';
        img.src = entry.avatarUrl;
        img.alt = `@${entry.login}`;
        img.width = 32;
        img.height = 32;
        img.loading = 'lazy';
        img.addEventListener('error', () => {
          img.remove();
          link.appendChild(fallback);
        });
        link.appendChild(img);
      } else {
        link.appendChild(fallback);
      }

      grid.appendChild(link);
    });
  }

  async function loadContributors() {
    if (contributorsLoaded) return;
    contributorsLoaded = true;

    // 1. Render baked-in list immediately for zero delay
    renderContributorsList(DEFAULT_CONTRIBUTORS);

    // 2. Check cached live list in local storage
    let cached = null;
    try {
      const res = await extApi?.storage?.local?.get?.(CONTRIBUTORS_CACHE_KEY);
      cached = res?.[CONTRIBUTORS_CACHE_KEY] || null;
    } catch (_) {}

    if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
      renderContributorsList(cached.items);
      if (Date.now() - Number(cached.ts || 0) < CONTRIBUTORS_CACHE_TTL_MS) {
        return;
      }
    }

    // 3. Refresh silently from GitHub API so future contributors appear automatically
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(GITHUB_CONTRIBUTORS_API_URL, {
        headers: { Accept: 'application/vnd.github+json' },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) return;
      const data = await res.json();
      if (!Array.isArray(data)) return;
      const items = data.map(sanitizeContributorEntry).filter(Boolean);
      if (items.length > 0) {
        renderContributorsList(items);
        try {
          await extApi?.storage?.local?.set?.({
            [CONTRIBUTORS_CACHE_KEY]: { ts: Date.now(), items },
          });
        } catch (_) {}
      }
    } catch (_) {
      // Offline or rate-limited: baked-in / cached list stays visible
    }
  }

  function setActiveTab(tabId) {
    activeTab = tabId === 'bug' ? 'bug' : 'settings';
    const isBug = activeTab === 'bug';
    const tabSettings = document.getElementById('tab-settings');
    const tabBug = document.getElementById('tab-bug');
    const settingsPanel = document.getElementById('settings-content');
    const bugPanel = document.getElementById('bug-panel');
    const footer = document.getElementById('popup-footer');

    if (tabSettings) {
      tabSettings.classList.toggle('is-active', !isBug);
      tabSettings.setAttribute('aria-selected', !isBug ? 'true' : 'false');
    }
    if (tabBug) {
      tabBug.classList.toggle('is-active', isBug);
      tabBug.setAttribute('aria-selected', isBug ? 'true' : 'false');
    }
    if (settingsPanel) settingsPanel.hidden = isBug;
    if (footer) footer.hidden = isBug;
    if (bugPanel) bugPanel.hidden = !isBug;

    updateEnabledUi();
    if (isBug) {
      updateBugDiagnosticsPreview();
      document.getElementById('bug-title')?.focus();
    }
  }

  function openGitHubUrl(targetUrl) {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'github.com') return;
    const safeHref = parsed.toString();
    if (extApi?.tabs?.create) {
      try {
        extApi.tabs.create({ url: safeHref });
        return;
      } catch (_) {}
    }
    const link = document.createElement('a');
    link.href = safeHref;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  }

  function isValidRelayUrl(rawUrl) {
    try {
      const parsed = new URL(String(rawUrl || '').trim());
      return parsed.protocol === 'https:';
    } catch (_) {
      return false;
    }
  }

  function setupTabsAndBugReporter() {
    document.getElementById('tab-settings')?.addEventListener('click', () => setActiveTab('settings'));
    document.getElementById('tab-bug')?.addEventListener('click', () => setActiveTab('bug'));
    loadContributors();

    const form = document.getElementById('bug-report-form');
    const typeBugBtn = document.getElementById('bug-type-bug');
    const typeFeatureBtn = document.getElementById('bug-type-feature');
    const titleInput = document.getElementById('bug-title');
    const areaSelect = document.getElementById('bug-area');
    const descLabel = document.getElementById('bug-description-label');
    const descInput = document.getElementById('bug-description');
    const stepsLabel = document.getElementById('bug-steps-label');
    const stepsInput = document.getElementById('bug-steps');
    const contactInput = document.getElementById('bug-contact');
    const includeDiag = document.getElementById('bug-include-diag');
    const submitBtn = document.getElementById('btn-bug-submit');
    const copyBtn = document.getElementById('btn-bug-copy');
    let feedbackType = 'bug';
    let isSubmitting = false;

    const setLabelWithSuffix = (labelEl, text, suffixText, suffixClass) => {
      if (!labelEl) return;
      while (labelEl.firstChild) labelEl.removeChild(labelEl.firstChild);
      labelEl.appendChild(document.createTextNode(`${text} `));
      const span = document.createElement('span');
      span.className = suffixClass;
      span.textContent = suffixText;
      labelEl.appendChild(span);
    };

    const setFeedbackType = (nextType) => {
      feedbackType = nextType === 'feature' ? 'feature' : 'bug';
      const isFeature = feedbackType === 'feature';
      if (typeBugBtn) {
        typeBugBtn.classList.toggle('is-active', !isFeature);
        typeBugBtn.setAttribute('aria-checked', !isFeature ? 'true' : 'false');
      }
      if (typeFeatureBtn) {
        typeFeatureBtn.classList.toggle('is-active', isFeature);
        typeFeatureBtn.setAttribute('aria-checked', isFeature ? 'true' : 'false');
      }
      if (titleInput) {
        titleInput.placeholder = isFeature
          ? 'e.g. Custom hotkey to toggle Exile pop-out'
          : 'e.g. Graveyard window resets on new match';
      }
      setLabelWithSuffix(
        descLabel,
        isFeature ? 'Proposed feature' : 'What happened?',
        '*',
        'bug-req'
      );
      if (descInput) {
        descInput.placeholder = isFeature
          ? 'Describe the feature or UI improvement you would like...'
          : 'Describe what went wrong and what you expected...';
      }
      setLabelWithSuffix(
        stepsLabel,
        isFeature ? 'Problem / use case' : 'Steps to reproduce',
        '(optional)',
        'bug-opt'
      );
      if (stepsInput) {
        stepsInput.placeholder = isFeature
          ? 'When during a match on endstep.cc would this help?'
          : '1. Start a match on endstep.cc\n2. ...';
      }
      if (submitBtn && !isSubmitting) {
        submitBtn.textContent = isFeature ? 'Send Feature Request' : 'Send Bug Report';
      }
      setBugFeedback('', false);
    };

    typeBugBtn?.addEventListener('click', () => setFeedbackType('bug'));
    typeFeatureBtn?.addEventListener('click', () => setFeedbackType('feature'));

    includeDiag?.addEventListener('change', updateBugDiagnosticsPreview);
    updateBugDiagnosticsPreview();

    const readPayload = () => {
      const type = feedbackType;
      const title = String(titleInput?.value || '').trim().slice(0, 120);
      const area = String(areaSelect?.value || '').trim();
      const description = String(descInput?.value || '').trim().slice(0, 1400);
      const steps = String(stepsInput?.value || '').trim().slice(0, 900);
      const contact = String(contactInput?.value || '').trim().slice(0, 64);
      const withDiag = includeDiag ? includeDiag.checked : true;
      const diag = buildDiagnosticsSummary();
      const extraParts = [
        ...(contact ? [`**Reporter:** ${contact}`] : []),
        ...(withDiag ? [diag.markdownBlock] : []),
      ];
      const fullDescription =
        extraParts.length > 0 ? `${description}\n\n${extraParts.join('\n\n')}` : description;
      return { type, title, area, description, fullDescription, steps, contact, withDiag, diag };
    };

    const openPrefilledGitHubFallback = (payload) => {
      const url = new URL(GITHUB_ISSUES_NEW_URL);
      if (payload.type === 'feature') {
        url.searchParams.set('template', 'feature_request.yml');
        url.searchParams.set('labels', 'enhancement');
        url.searchParams.set('title', `[Feature]: ${payload.title}`);
        url.searchParams.set('proposal', payload.fullDescription);
        if (payload.steps) url.searchParams.set('problem', payload.steps);
      } else {
        url.searchParams.set('template', 'bug_report.yml');
        url.searchParams.set('labels', 'bug');
        url.searchParams.set('title', `[Bug]: ${payload.title}`);
        url.searchParams.set('browser', payload.diag.browser);
        url.searchParams.set('version', payload.diag.version);
        if (payload.area) url.searchParams.set('area', payload.area);
        url.searchParams.set('description', payload.fullDescription);
        if (payload.steps) url.searchParams.set('steps', payload.steps);
      }
      openGitHubUrl(url.toString());
    };

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      const payload = readPayload();
      const isFeature = payload.type === 'feature';
      if (!payload.title) {
        setBugFeedback(
          isFeature ? 'Please enter a short feature title.' : 'Please enter a short bug title.',
          true
        );
        titleInput?.focus();
        return;
      }
      if (!payload.description) {
        setBugFeedback(
          isFeature ? 'Please describe the feature you want.' : 'Please describe what happened.',
          true
        );
        descInput?.focus();
        return;
      }

      if (!isValidRelayUrl(BUG_REPORT_ENDPOINT)) {
        openPrefilledGitHubFallback(payload);
        setBugFeedback('Opening pre-filled GitHub Issue...', false);
        return;
      }

      isSubmitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending...';
      }
      setBugFeedback('Creating GitHub issue...', false);

      try {
        const res = await fetch(BUG_REPORT_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: payload.type,
            title: payload.title,
            area: payload.area,
            description: payload.description,
            steps: payload.steps,
            contact: payload.contact,
            version: payload.diag.version,
            browser: payload.diag.browser,
            screen: payload.withDiag ? payload.diag.screenSize : '',
            configFlags: payload.withDiag ? payload.diag.configFlags : '',
          }),
        });

        let data = null;
        try {
          data = await res.json();
        } catch (_) {}

        if (!res.ok) {
          setBugFeedback(
            (data && typeof data.error === 'string' && data.error) ||
              `Send failed (HTTP ${res.status}). Try "Copy Report".`,
            true
          );
          return;
        }

        if (titleInput) titleInput.value = '';
        if (descInput) descInput.value = '';
        if (stepsInput) stepsInput.value = '';
        const numSuffix = data?.issueNumber ? ` (#${data.issueNumber})` : '';
        setBugFeedback(
          `${isFeature ? 'Feature request' : 'Bug report'} submitted to GitHub${numSuffix}. Thank you!`,
          false
        );
      } catch (_) {
        setBugFeedback('Network error — try again or use "Copy Report".', true);
      } finally {
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent =
            feedbackType === 'feature' ? 'Send Feature Request' : 'Send Bug Report';
        }
      }
    });

    copyBtn?.addEventListener('click', async () => {
      const payload = readPayload();
      const isFeature = payload.type === 'feature';
      if (!payload.title && !payload.description) {
        setBugFeedback('Fill in the title or description before copying.', true);
        titleInput?.focus();
        return;
      }
      const prefix = isFeature ? '[Feature]' : '[Bug]';
      const md = [
        `### ${prefix}: ${payload.title || 'Untitled'}`,
        '',
        `- **Area:** ${payload.area || 'Other'}`,
        `- **Upkeep:** ${payload.diag.version}`,
        `- **Browser:** ${payload.diag.browser}`,
        ...(payload.contact ? [`- **Reporter:** ${payload.contact}`] : []),
        '',
        `#### ${isFeature ? 'Proposed feature' : 'What happened'}`,
        payload.fullDescription || '_Not provided_',
        ...(payload.steps
          ? ['', `#### ${isFeature ? 'Problem / use case' : 'Steps to reproduce'}`, payload.steps]
          : []),
      ].join('\n');

      try {
        await navigator.clipboard.writeText(md);
        setBugFeedback('Copied to clipboard.', false);
      } catch (_) {
        setBugFeedback('Could not access clipboard in this browser.', true);
      }
    });
  }

  async function init() {
    renderVersionBadge();
    const saved = await loadStored();
    if (saved && typeof saved === 'object') {
      const mode = COLOR_PRESETS[saved.colorblindMode] ? saved.colorblindMode : 'none';
      const baseColors = COLOR_PRESETS[mode];
      const mergedColors = { ...baseColors };
      if (saved.colors && typeof saved.colors === 'object') {
        Object.keys(baseColors).forEach((k) => {
          mergedColors[k] = sanitizeHex(saved.colors[k], baseColors[k]);
        });
      }
      current = {
        ...DEFAULTS,
        ...saved,
        timelinePosition: saved.timelinePosition === 'above-hand' ? 'above-hand' : 'midline',
        colorblindMode: mode,
        theme: saved.theme === 'endstep' ? 'endstep' : 'upkeep',
        battlefieldStyle: saved.battlefieldStyle === 'gradient' ? 'gradient' : 'solid',
        battlefieldTexture: saved.battlefieldTexture !== false,
        hidePermanentAbilityGlow: Boolean(saved.hidePermanentAbilityGlow),
        reduceUiGlow: saved.reduceUiGlow !== false,
        graveyardLayout: ['stacked', 'compact2', 'grid'].includes(saved.graveyardLayout)
          ? saved.graveyardLayout
          : 'stacked',
        slimRightRail: saved.slimRightRail === true,
        graveyardAutoScroll: saved.graveyardAutoScroll === true,
        graveyardGroupDuplicates: saved.graveyardGroupDuplicates === true,
        perPlayerTurnCounter: saved.perPlayerTurnCounter !== false,
        textOnlyLogReveals: Boolean(saved.textOnlyLogReveals),
        swapGraveyardAndLog: Boolean(saved.swapGraveyardAndLog),
        priorityHighlight: ['frame', 'panel', 'board', 'panel-board', 'half', 'half-panel', 'off'].includes(saved.priorityHighlight)
          ? saved.priorityHighlight
          : 'panel',
        priorityPhaseBar: Boolean(saved.priorityPhaseBar),
        floatingPriorityHud: Boolean(saved.floatingPriorityHud),
        colors: mergedColors,
        shortcuts: mergeShortcuts(saved.shortcuts),
        windowPersistence: mergeWindowPersistence(saved.windowPersistence),
      };
    }

    const bindCheck = (id, key, onAfterChange) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.checked = Boolean(current[key]);
      el.addEventListener('change', () => {
        current[key] = el.checked;
        if (onAfterChange) onAfterChange();
        save();
      });
    };

    const timelinePosSelect = document.getElementById('select-timeline-pos');
    const timelinePosRow = document.getElementById('timeline-pos-row');
    const syncTimelinePosRowState = () => {
      const on = Boolean(current.showMidlineTimeline);
      if (timelinePosSelect) timelinePosSelect.disabled = !on;
      if (timelinePosRow) timelinePosRow.style.opacity = on ? '1' : '0.48';
    };

    bindCheck('toggle-enabled', 'enabled', updateEnabledUi);
    bindCheck('toggle-timeline', 'showMidlineTimeline', syncTimelinePosRowState);
    bindCheck('toggle-gy', 'alwaysShowOpponentGraveyard');
    bindCheck('toggle-logs', 'autoOpenLogsLeft');
    bindCheck('toggle-swap-gy-log', 'swapGraveyardAndLog');
    bindCheck('toggle-toasts', 'hideActionToasts');
    bindCheck('toggle-stack', 'anchorStackTopLeft');
    bindCheck('toggle-hud', 'highContrastHud');
    bindCheck('toggle-zoom', 'enableHoverZoom');
    bindCheck('toggle-bf-texture', 'battlefieldTexture');
    bindCheck('toggle-hide-perm-glow', 'hidePermanentAbilityGlow');
    bindCheck('toggle-reduce-ui-glow', 'reduceUiGlow');
    bindCheck('toggle-log-text-reveals', 'textOnlyLogReveals');
    bindCheck('toggle-gy-group', 'graveyardGroupDuplicates');
    bindCheck('toggle-gy-autoscroll', 'graveyardAutoScroll');
    bindCheck('toggle-slim-rail', 'slimRightRail');
    bindCheck('toggle-mtgo-turns', 'perPlayerTurnCounter');
    bindCheck('toggle-priority-bar', 'priorityPhaseBar');
    bindCheck('toggle-priority-hud', 'floatingPriorityHud');

    if (timelinePosSelect) {
      timelinePosSelect.value = current.timelinePosition === 'above-hand' ? 'above-hand' : 'midline';
      timelinePosSelect.addEventListener('change', () => {
        current.timelinePosition = timelinePosSelect.value === 'above-hand' ? 'above-hand' : 'midline';
        save();
      });
    }
    syncTimelinePosRowState();

    const priorityHlSelect = document.getElementById('select-priority-highlight');
    if (priorityHlSelect) {
      priorityHlSelect.value = current.priorityHighlight;
      priorityHlSelect.addEventListener('change', () => {
        current.priorityHighlight = priorityHlSelect.value;
        save();
      });
    }

    const gyLayoutSelect = document.getElementById('select-gy-layout');
    if (gyLayoutSelect) {
      gyLayoutSelect.value = ['stacked', 'compact2', 'grid'].includes(current.graveyardLayout)
        ? current.graveyardLayout
        : 'stacked';
      gyLayoutSelect.addEventListener('change', () => {
        current.graveyardLayout = ['stacked', 'compact2', 'grid'].includes(gyLayoutSelect.value)
          ? gyLayoutSelect.value
          : 'stacked';
        save();
      });
    }

    const persistWinEl = document.getElementById('toggle-persist-windows');
    const profileSelect = document.getElementById('select-layout-profile');
    const profileRow = document.getElementById('layout-profile-row');

    const syncProfileRowState = () => {
      const enabled = Boolean(current.windowPersistence?.enabled);
      if (profileSelect) profileSelect.disabled = !enabled;
      if (profileRow) profileRow.style.opacity = enabled ? '1' : '0.48';
    };

    if (persistWinEl) {
      persistWinEl.checked = Boolean(current.windowPersistence?.enabled);
      persistWinEl.addEventListener('change', () => {
        current.windowPersistence = {
          ...current.windowPersistence,
          enabled: persistWinEl.checked,
        };
        syncProfileRowState();
        save();
      });
    }

    if (profileSelect) {
      const profiles = await loadLayoutsProfiles();
      while (profileSelect.firstChild) profileSelect.removeChild(profileSelect.firstChild);
      const list = Object.values(profiles);
      if (!profiles.default) {
        list.unshift({ id: 'default', name: 'Default Layout', scope: 'global', matchKey: '' });
      }
      list.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.id;
        const suffix =
          p.scope === 'format' && p.matchKey
            ? ` (${p.matchKey})`
            : p.scope === 'deck' && p.matchKey
            ? ` (Deck)`
            : '';
        opt.textContent = `${p.name || p.id}${suffix}`;
        profileSelect.appendChild(opt);
      });
      const wanted = current.windowPersistence?.activeProfileId || 'default';
      profileSelect.value = profiles[wanted] ? wanted : 'default';
      profileSelect.addEventListener('change', () => {
        current.windowPersistence = {
          ...current.windowPersistence,
          activeProfileId: profileSelect.value || 'default',
        };
        save();
      });
    }
    syncProfileRowState();

    const colorblindSelect = document.getElementById('select-colorblind');
    if (colorblindSelect) {
      colorblindSelect.value = current.colorblindMode;
      colorblindSelect.addEventListener('change', () => {
        const nextMode = COLOR_PRESETS[colorblindSelect.value] ? colorblindSelect.value : 'none';
        current.colorblindMode = nextMode;
        current.colors = { ...COLOR_PRESETS[nextMode] };
        syncColorGridUi();
        save();
      });
    }

    const themeSelect = document.getElementById('select-theme');
    if (themeSelect) {
      themeSelect.value = current.theme;
      themeSelect.addEventListener('change', () => {
        current.theme = themeSelect.value === 'endstep' ? 'endstep' : 'upkeep';
        save();
      });
    }

    const bfStyleSelect = document.getElementById('select-bf-style');
    if (bfStyleSelect) {
      bfStyleSelect.value = current.battlefieldStyle === 'gradient' ? 'gradient' : 'solid';
      bfStyleSelect.addEventListener('change', () => {
        current.battlefieldStyle = bfStyleSelect.value === 'gradient' ? 'gradient' : 'solid';
        save();
      });
    }

    document.getElementById('btn-reset-colors')?.addEventListener('click', () => {
      current.colorblindMode = 'none';
      current.battlefieldStyle = 'solid';
      current.battlefieldTexture = true;
      current.colors = { ...COLOR_PRESETS.none };
      if (colorblindSelect) colorblindSelect.value = 'none';
      if (bfStyleSelect) bfStyleSelect.value = 'solid';
      const bfTextureInput = document.getElementById('toggle-bf-texture');
      if (bfTextureInput) bfTextureInput.checked = true;
      syncColorGridUi();
      save();
    });

    let recordingShortcutKey = null;
    const shortcutBtns = Array.from(document.querySelectorAll('.shortcut-kbd-btn[data-shortcut-key]'));

    function syncFooterShortcutsUi() {
      const sc = mergeShortcuts(current.shortcuts);
      shortcutBtns.forEach((btn) => {
        const key = btn.dataset.shortcutKey;
        const kbd = btn.querySelector('kbd');
        if (!kbd || !key) return;
        const isRec = recordingShortcutKey === key;
        const val = sc[key] || '';
        btn.classList.toggle('is-recording', isRec);
        btn.classList.toggle('is-off', !isRec && !val);
        kbd.textContent = isRec ? 'Press…' : formatShortcutLabel(val);
      });
    }

    shortcutBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const key = btn.dataset.shortcutKey;
        recordingShortcutKey = recordingShortcutKey === key ? null : key;
        syncFooterShortcutsUi();
      });
    });

    window.addEventListener(
      'keydown',
      (e) => {
        if (!recordingShortcutKey) return;
        e.preventDefault();
        e.stopPropagation();
        const targetKey = recordingShortcutKey;
        if (e.key === 'Escape') {
          recordingShortcutKey = null;
          syncFooterShortcutsUi();
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          current.shortcuts = { ...mergeShortcuts(current.shortcuts), [targetKey]: '' };
          recordingShortcutKey = null;
          syncFooterShortcutsUi();
          save();
          return;
        }
        const captured = shortcutFromKeyEvent(e);
        if (!captured) return;
        const next = { ...mergeShortcuts(current.shortcuts) };
        ['toggleTheme', 'toggleGraveyard', 'toggleLogs'].forEach((k) => {
          if (k !== targetKey && next[k] === captured) next[k] = '';
        });
        next[targetKey] = captured;
        current.shortcuts = next;
        recordingShortcutKey = null;
        syncFooterShortcutsUi();
        save();
      },
      true
    );

    syncFooterShortcutsUi();
    setupColorEditorEvents();
    renderColorGrid();
    setupTabsAndBugReporter();
    updateEnabledUi();

    document.getElementById('btn-options')?.addEventListener('click', () => {
      extApi?.runtime?.openOptionsPage?.();
    });
  }

  // For src/extra/: the optional features keep their settings in upkeep_config_v2.extras.
  globalThis.UpkeepPopup = {
    ready: init(),
    config: () => current,
    saveExtras: (extras) => {
      current.extras = extras;
      save();
    },
    // Color fields of the optional features: they share this editor.
    colors: {
      add: (field) => extraFields.set(field.key, field),
      themeWith: (fn) => (themedColors = fn),
      paint: paintChips,
      sync: () => (swatchRefs.size === QUICK_COLOR_FIELDS.length + extraFields.size ? syncColorGridUi() : renderColorGrid()),
    },
  };
})();
