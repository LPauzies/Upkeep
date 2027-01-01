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
    zones: structuredClone(DEFAULT_WINDOW_ZONES),
  };

  const WINDOW_ZONE_ROWS = [
    { id: 'stack', label: 'The Stack', hint: 'Floating spells & abilities stack', hasState: false },
    { id: 'myGraveyard', label: 'Your Graveyard', hint: 'Native pop-out window (Pop out)', hasState: true },
    { id: 'oppGraveyard', label: 'Opponent Graveyard', hint: 'Native pop-out window (Pop out)', hasState: true },
    { id: 'myExile', label: 'Your Exile', hint: 'Native pop-out window (Pop out)', hasState: true },
    { id: 'oppExile', label: 'Opponent Exile', hint: 'Native pop-out window (Pop out)', hasState: true },
    { id: 'myLibrary', label: 'Your Library', hint: 'Native pop-out window (Pop out)', hasState: true },
    { id: 'oppLibrary', label: 'Opponent Library', hint: 'Native pop-out window (Pop out)', hasState: true },
    { id: 'gamelog', label: 'Game Log', hint: 'Persists Docked / Floating / Closed state', hasState: true },
    { id: 'revealTracker', label: 'Revealed Cards', hint: 'Floating revealed cards tracker', hasState: false },
  ];

  const WP_ENABLED_OPTIONS = [
    { id: true, label: 'Enabled' },
    { id: false, label: 'Disabled' },
  ];

  const WP_SCOPE_OPTIONS = [
    { id: 'manual', label: 'Manual' },
    { id: 'format', label: 'Auto: Format' },
    { id: 'deck', label: 'Auto: Deck' },
  ];

  function createDefaultLayoutsStore() {
    return {
      version: 1,
      lastMatchContext: { format: '', deckKey: '', deckLabel: '' },
      profiles: {
        default: {
          id: 'default',
          name: 'Default Layout',
          scope: 'global',
          matchKey: '',
          updatedAt: 0,
          windows: {},
          rawKeys: {},
        },
      },
    };
  }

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

  const PRESET_OPTIONS = [
    { id: 'none', title: 'Standard', desc: 'Obsidian & Gold default palette' },
    { id: 'deuteranopia', title: 'Deuteranopia / Protanopia', desc: 'Red-Green safe Okabe-Ito palette' },
    { id: 'tritanopia', title: 'Tritanopia', desc: 'Blue-Yellow safe crimson & teal' },
    { id: 'high-contrast', title: 'High Contrast', desc: 'Maximum luminance & sharp cues' },
  ];

  const BATTLEFIELD_STYLE_OPTIONS = [
    { id: 'solid', label: 'Solid (Upkeep)' },
    { id: 'gradient', label: 'Gradient (Endstep)' },
  ];

  const BATTLEFIELD_TEXTURE_OPTIONS = [
    { id: true, label: 'Subtle Texture' },
    { id: false, label: 'Flat (Off)' },
  ];

  const GRAVEYARD_LAYOUT_OPTIONS = [
    { id: 'stacked', label: 'Stacked' },
    { id: 'compact2', label: '2-Column compact' },
    { id: 'grid', label: '2-Column grid' },
  ];

  const GRAVEYARD_GROUP_OPTIONS = [
    { id: false, label: 'Exact Order' },
    { id: true, label: 'Group Duplicates (×2)' },
  ];

  const TURN_COUNTER_OPTIONS = [
    { id: true, label: 'Per-Player (MTGO)' },
    { id: false, label: 'Total Turns (Endstep)' },
  ];

  const TIMELINE_POS_OPTIONS = [
    { id: 'midline', label: 'Midline (Between Boards)' },
    { id: 'above-hand', label: 'Above Hand' },
  ];

  const PERM_GLOW_OPTIONS = [
    { id: false, label: 'Show Glow (Endstep)' },
    { id: true, label: 'Hide Yellow Glow' },
  ];

  const UI_GLOW_OPTIONS = [
    { id: true, label: 'Reduced (Calm)' },
    { id: false, label: 'Default (Endstep)' },
  ];

  const SWAP_GY_LOG_OPTIONS = [
    { id: false, label: 'Default (Log Left · GY Right)' },
    { id: true, label: 'Swapped (GY Left · Log Right)' },
  ];

  const LOG_TEXT_REVEALS_OPTIONS = [
    { id: false, label: 'Card Thumbnails (Endstep)' },
    { id: true, label: 'Text Only' },
  ];

  const COLOR_GROUPS = [
    {
      title: 'Battlefield (Turn-Aware)',
      fields: [
        { key: 'bfSelfMyTurn', label: 'Your Battlefield — Your Turn', hint: 'Active background on your side during your turn' },
        { key: 'bfOppMyTurn', label: 'Opponent Battlefield — Your Turn', hint: 'Passive background on opponent side during your turn' },
        { key: 'bfSelfOppTurn', label: 'Your Battlefield — Opponent Turn', hint: 'Passive background on your side during opponent turn' },
        { key: 'bfOppOppTurn', label: 'Opponent Battlefield — Opponent Turn', hint: 'Active background on opponent side during their turn' },
      ],
    },
    {
      title: 'Phase Timeline',
      fields: [
        { key: 'phaseCurrent', label: 'Active Phase Pointer', hint: 'Top & bottom pointer arrows on the current step' },
        { key: 'phaseStopMine', label: 'Your Turn Stop Marker', hint: 'Bottom bar on phase steps when you set a stop on your turn (player side)' },
        { key: 'phaseStopOpp', label: 'Opponent Turn Stop Marker', hint: 'Top bar on phase steps when you set a stop on their turn (opponent side)' },
      ],
    },
    {
      title: 'Life, Target & Actions',
      fields: [
        { key: 'lifeNormal', label: 'Life Total (> 5 PV)', hint: 'Player & opponent life color outside the critical red zone' },
        { key: 'targetBar', label: 'Target Selection Bar', hint: 'Counter & prompt color (e.g. 0/1 — NEED 1 MORE)' },
        { key: 'undoButton', label: 'Undo Button', hint: 'Accent color for the Undo button in the Decision box (default red)' },
        { key: 'priorityMe', label: 'Your Priority Color', hint: 'Highlight color for your priority cues, phase bar tint & movable Priority HUD' },
        { key: 'priorityOpp', label: 'Opponent Priority Color', hint: 'Highlight color for opponent priority side, phase bar tint & movable Priority HUD' },
      ],
    },
  ];

  const DEFAULT_SELECTORS = {
    gameRoot: '[data-testid="game-root"], .wr-game-root, .wr-layout-root, .wr-game-grid',
    logsPanel: '[data-gamelog-panel], [data-zone="gamelog-display"], [data-leaf="logArea"], [data-log-area]',
    logsToggleButton:
      'button[data-log-opener], button[aria-label*="open game log" i], button[aria-label*="game log" i]:not([aria-label*="close" i]), button[title*="game log" i]',
    opponentGraveyardZone:
      'button[data-zone-anchor="opp-graveyard"], .wr-leaf[data-leaf="plate:opponent"] button.wr-tally-cell[aria-label*="graveyard" i], .wr-plate:not([data-me="true"]):not([data-player-anchor="me"]) button.wr-tally-cell[aria-label*="graveyard" i]',
    selfGraveyardZone:
      'button[data-zone-anchor="my-graveyard"], .wr-leaf[data-leaf="plate:viewer"] button.wr-tally-cell[aria-label*="graveyard" i], .wr-plate[data-me="true"] button.wr-tally-cell[aria-label*="graveyard" i]',
    opponentGraveyardCards:
      '[role="dialog"] [data-testid="card-img"], [data-zone*="graveyard" i] [data-testid="card-img"]',
    opponentLife: '[data-testid="opp-life"] .life-total',
    opponentLibrary:
      '[data-player-anchor="opp"] [title="Library (deck) size"] [data-zone-count], .wr-leaf[data-leaf="plate:opponent"] .wr-tally-cell[aria-label*="library" i] .wr-tally-n, .wr-plate:not([data-me="true"]):not([data-player-anchor="me"]) .wr-tally-cell[aria-label*="library" i] .wr-tally-n',
    opponentHand:
      '[data-zone-anchor="opp-hand"] [data-zone-count], .wr-leaf[data-leaf="plate:opponent"] .wr-tally-cell[aria-label*="hand" i] .wr-tally-n, .wr-plate:not([data-me="true"]):not([data-player-anchor="me"]) .wr-tally-cell[aria-label*="hand" i] .wr-tally-n',
    opponentExile:
      'button[data-zone-anchor="opp-exile"] [data-zone-count], .wr-leaf[data-leaf="plate:opponent"] button.wr-tally-cell[aria-label*="exile" i] .wr-tally-n, .wr-plate:not([data-me="true"]):not([data-player-anchor="me"]) button.wr-tally-cell[aria-label*="exile" i] .wr-tally-n',
    selfLife: '[data-testid="me-life"] .life-total',
    selfLibrary:
      'button[data-zone-anchor="my-library"] [data-zone-count], .wr-leaf[data-leaf="plate:viewer"] .wr-tally-cell[aria-label*="library" i] .wr-tally-n, .wr-plate[data-me="true"] .wr-tally-cell[aria-label*="library" i] .wr-tally-n',
    selfHand:
      '[data-player-anchor="me"] [title="Hand size"] .font-mono, .wr-leaf[data-leaf="plate:viewer"] .wr-tally-cell[aria-label*="hand" i] .wr-tally-n, .wr-plate[data-me="true"] .wr-tally-cell[aria-label*="hand" i] .wr-tally-n',
    selfExile:
      'button[data-zone-anchor="my-exile"] [data-zone-count], .wr-leaf[data-leaf="plate:viewer"] button.wr-tally-cell[aria-label*="exile" i] .wr-tally-n, .wr-plate[data-me="true"] button.wr-tally-cell[aria-label*="exile" i] .wr-tally-n',
  };

  const DEFAULT_SHORTCUTS = {
    toggleTheme: 'u',
    toggleGraveyard: 'g',
    toggleLogs: 'l',
  };

  const SHORTCUT_DEFS = [
    {
      key: 'toggleTheme',
      label: 'Toggle Upkeep / Native Endstep Layout',
      hint: 'Quickly switch between Upkeep and Endstep native UI during a match.',
    },
    {
      key: 'toggleGraveyard',
      label: 'Toggle Graveyard Dock',
      hint: 'Show or hide Upkeep’s Dual Graveyards dock.',
    },
    {
      key: 'toggleLogs',
      label: 'Toggle Game Log',
      hint: 'Open or close Endstep’s Game Log panel.',
    },
  ];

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
    if (!norm) return 'Disabled';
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

  function isBareWubrgKey(binding) {
    const norm = normalizeShortcutBinding(binding);
    return norm === 'w' || norm === 'u' || norm === 'b' || norm === 'r' || norm === 'g';
  }

  let current = {
    colorblindMode: 'none',
    battlefieldStyle: 'solid',
    battlefieldTexture: true,
    hidePermanentAbilityGlow: false,
    reduceUiGlow: true,
    timelinePosition: 'midline',
    graveyardLayout: 'stacked',
    graveyardGroupDuplicates: false,
    perPlayerTurnCounter: true,
    swapGraveyardAndLog: false,
    textOnlyLogReveals: false,
    colors: { ...COLOR_PRESETS.none },
    shortcuts: { ...DEFAULT_SHORTCUTS },
    windowPersistence: structuredClone(DEFAULT_WINDOW_PERSISTENCE),
    selectors: { ...DEFAULT_SELECTORS },
  };
  let layoutsStore = createDefaultLayoutsStore();
  let recordingShortcutKey = null;
  const shortcutRowRefs = new Map();

  const colorControlRefs = new Map();
  const selectorInputRefs = new Map();
  const presetButtonRefs = new Map();
  const bfStyleButtonRefs = new Map();
  const bfTextureButtonRefs = new Map();
  const gyLayoutButtonRefs = new Map();
  const gyGroupButtonRefs = new Map();
  const turnCounterButtonRefs = new Map();
  const timelinePosButtonRefs = new Map();
  const permGlowButtonRefs = new Map();
  const uiGlowButtonRefs = new Map();
  const swapGyLogButtonRefs = new Map();
  const logTextRevealsButtonRefs = new Map();
  const wpEnabledButtonRefs = new Map();
  const wpScopeButtonRefs = new Map();
  let statusTimer = null;

  function sanitizeHex(val, fallback) {
    if (typeof val !== 'string') return fallback;
    const trimmed = val.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
    return fallback;
  }

  function showStatus(msg) {
    const statusEl = document.getElementById('status');
    if (!statusEl) return;
    statusEl.textContent = msg;
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      statusEl.textContent = '';
    }, 2800);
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

  function normalizeLayoutsStore(raw) {
    const base = createDefaultLayoutsStore();
    if (!raw || typeof raw !== 'object') return base;
    const profiles = {};
    if (raw.profiles && typeof raw.profiles === 'object') {
      for (const [id, p] of Object.entries(raw.profiles)) {
        if (!p || typeof p !== 'object') continue;
        const cleanId = String(p.id || id || '').trim();
        if (!cleanId) continue;
        profiles[cleanId] = {
          id: cleanId,
          name: String(p.name || (cleanId === 'default' ? 'Default Layout' : cleanId)).trim(),
          scope: p.scope === 'format' || p.scope === 'deck' ? p.scope : 'global',
          matchKey: String(p.matchKey || '').trim(),
          updatedAt: Number(p.updatedAt) || 0,
          windows: p.windows && typeof p.windows === 'object' ? structuredClone(p.windows) : {},
          rawKeys: p.rawKeys && typeof p.rawKeys === 'object' ? structuredClone(p.rawKeys) : {},
        };
      }
    }
    if (!profiles.default) profiles.default = base.profiles.default;
    return {
      version: 1,
      lastMatchContext:
        raw.lastMatchContext && typeof raw.lastMatchContext === 'object'
          ? {
              format: String(raw.lastMatchContext.format || ''),
              deckKey: String(raw.lastMatchContext.deckKey || ''),
              deckLabel: String(raw.lastMatchContext.deckLabel || ''),
            }
          : base.lastMatchContext,
      profiles,
    };
  }

  async function loadStored() {
    let cfg = null;
    try {
      const localRes = await extApi?.storage?.local?.get?.([STORAGE_KEY, LAYOUTS_STORAGE_KEY]);
      if (localRes && localRes[STORAGE_KEY]) cfg = localRes[STORAGE_KEY];
      if (localRes && localRes[LAYOUTS_STORAGE_KEY]) {
        layoutsStore = normalizeLayoutsStore(localRes[LAYOUTS_STORAGE_KEY]);
      }
    } catch (_) {}
    if (!cfg) {
      try {
        const syncRes = await extApi?.storage?.sync?.get?.(STORAGE_KEY);
        if (syncRes && syncRes[STORAGE_KEY]) cfg = syncRes[STORAGE_KEY];
      } catch (_) {}
    }
    return cfg;
  }

  async function persist(message) {
    try {
      await extApi?.storage?.local?.set?.({ [STORAGE_KEY]: current });
    } catch (_) {}
    try {
      await extApi?.storage?.sync?.set?.({ [STORAGE_KEY]: current });
    } catch (_) {}
    if (message) showStatus(message);
  }

  async function persistLayouts(message) {
    try {
      await extApi?.storage?.local?.set?.({ [LAYOUTS_STORAGE_KEY]: layoutsStore });
    } catch (_) {}
    if (message) showStatus(message);
  }

  function syncPresetButtons() {
    presetButtonRefs.forEach((btn, id) => {
      const active = current.colorblindMode === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function syncColorControls() {
    const base = COLOR_PRESETS[current.colorblindMode] || COLOR_PRESETS.none;
    colorControlRefs.forEach((ref, key) => {
      const hex = sanitizeHex(current.colors?.[key], base[key]);
      ref.swatch.value = hex;
      ref.hexInput.value = hex.toUpperCase();
      ref.hexInput.classList.remove('is-invalid');
    });
  }

  function renderPresets() {
    const bar = document.getElementById('preset-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    presetButtonRefs.clear();

    PRESET_OPTIONS.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn';
      btn.setAttribute('role', 'radio');

      const title = document.createElement('span');
      title.className = 'preset-title';
      title.textContent = preset.title;

      const desc = document.createElement('span');
      desc.className = 'preset-desc';
      desc.textContent = preset.desc;

      btn.appendChild(title);
      btn.appendChild(desc);

      btn.addEventListener('click', () => {
        current.colorblindMode = preset.id;
        current.colors = { ...COLOR_PRESETS[preset.id] };
        syncPresetButtons();
        syncColorControls();
        persist(`Applied "${preset.title}" palette.`);
      });

      bar.appendChild(btn);
      presetButtonRefs.set(preset.id, btn);
    });

    syncPresetButtons();
  }

  function syncBattlefieldStyleButtons() {
    bfStyleButtonRefs.forEach((btn, id) => {
      const active = current.battlefieldStyle === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderBattlefieldStyles() {
    const bar = document.getElementById('bf-style-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    bfStyleButtonRefs.clear();

    BATTLEFIELD_STYLE_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.battlefieldStyle = opt.id;
        syncBattlefieldStyleButtons();
        persist(`Battlefield style set to ${opt.label}.`);
      });
      bar.appendChild(btn);
      bfStyleButtonRefs.set(opt.id, btn);
    });

    syncBattlefieldStyleButtons();
  }

  function syncBattlefieldTextureButtons() {
    bfTextureButtonRefs.forEach((btn, val) => {
      const active = Boolean(current.battlefieldTexture) === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderBattlefieldTexture() {
    const bar = document.getElementById('bf-texture-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    bfTextureButtonRefs.clear();

    BATTLEFIELD_TEXTURE_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.battlefieldTexture = opt.id;
        syncBattlefieldTextureButtons();
        persist(opt.id ? 'Subtle battlefield texture enabled.' : 'Battlefield texture disabled.');
      });
      bar.appendChild(btn);
      bfTextureButtonRefs.set(opt.id, btn);
    });

    syncBattlefieldTextureButtons();
  }

  function syncGraveyardLayoutButtons() {
    const activeLayout = ['stacked', 'compact2', 'grid'].includes(current.graveyardLayout)
      ? current.graveyardLayout
      : 'stacked';
    gyLayoutButtonRefs.forEach((btn, id) => {
      const active = activeLayout === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderGraveyardLayoutBar() {
    const bar = document.getElementById('gy-layout-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    gyLayoutButtonRefs.clear();

    GRAVEYARD_LAYOUT_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.graveyardLayout = opt.id;
        syncGraveyardLayoutButtons();
        persist(`Docked graveyard layout set to ${opt.label}.`);
      });
      bar.appendChild(btn);
      gyLayoutButtonRefs.set(opt.id, btn);
    });

    syncGraveyardLayoutButtons();
  }

  function syncGraveyardGroupButtons() {
    gyGroupButtonRefs.forEach((btn, val) => {
      const active = Boolean(current.graveyardGroupDuplicates) === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderGraveyardGroupBar() {
    const bar = document.getElementById('gy-group-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    gyGroupButtonRefs.clear();

    GRAVEYARD_GROUP_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.graveyardGroupDuplicates = opt.id;
        syncGraveyardGroupButtons();
        persist(opt.id ? 'Graveyard duplicates will be grouped.' : 'Graveyard exact order preserved.');
      });
      bar.appendChild(btn);
      gyGroupButtonRefs.set(opt.id, btn);
    });

    syncGraveyardGroupButtons();
  }

  function syncTurnCounterButtons() {
    turnCounterButtonRefs.forEach((btn, val) => {
      const active = Boolean(current.perPlayerTurnCounter) === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderTurnCounterBar() {
    const bar = document.getElementById('turn-counter-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    turnCounterButtonRefs.clear();

    TURN_COUNTER_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.perPlayerTurnCounter = opt.id;
        syncTurnCounterButtons();
        persist(opt.id ? 'Per-player (MTGO) turn counter enabled.' : 'Standard Endstep turn counter restored.');
      });
      bar.appendChild(btn);
      turnCounterButtonRefs.set(opt.id, btn);
    });

    syncTurnCounterButtons();
  }

  function syncTimelinePosButtons() {
    const activePos = current.timelinePosition === 'above-hand' ? 'above-hand' : 'midline';
    timelinePosButtonRefs.forEach((btn, id) => {
      const active = activePos === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderTimelinePosBar() {
    const bar = document.getElementById('timeline-pos-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    timelinePosButtonRefs.clear();

    TIMELINE_POS_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.timelinePosition = opt.id;
        syncTimelinePosButtons();
        persist(`Phase timeline position set to ${opt.label}.`);
      });
      bar.appendChild(btn);
      timelinePosButtonRefs.set(opt.id, btn);
    });

    syncTimelinePosButtons();
  }

  function syncPermGlowButtons() {
    const hidden = Boolean(current.hidePermanentAbilityGlow);
    permGlowButtonRefs.forEach((btn, val) => {
      const active = hidden === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderPermGlowBar() {
    const bar = document.getElementById('perm-glow-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    permGlowButtonRefs.clear();

    PERM_GLOW_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.hidePermanentAbilityGlow = opt.id;
        syncPermGlowButtons();
        persist(opt.id ? 'Permanent activated-ability yellow glow hidden.' : 'Permanent activated-ability glow restored.');
      });
      bar.appendChild(btn);
      permGlowButtonRefs.set(opt.id, btn);
    });

    syncPermGlowButtons();
  }

  function syncUiGlowButtons() {
    const reduced = current.reduceUiGlow !== false;
    uiGlowButtonRefs.forEach((btn, val) => {
      const active = reduced === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderUiGlowBar() {
    const bar = document.getElementById('ui-glow-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    uiGlowButtonRefs.clear();

    UI_GLOW_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.reduceUiGlow = opt.id;
        syncUiGlowButtons();
        persist(opt.id ? 'Ambient orange UI glow reduced.' : 'Default ambient UI glow restored.');
      });
      bar.appendChild(btn);
      uiGlowButtonRefs.set(opt.id, btn);
    });

    syncUiGlowButtons();
  }

  function syncSwapGyLogButtons() {
    const swapped = Boolean(current.swapGraveyardAndLog);
    swapGyLogButtonRefs.forEach((btn, val) => {
      const active = swapped === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderSwapGyLogBar() {
    const bar = document.getElementById('swap-gy-log-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    swapGyLogButtonRefs.clear();

    SWAP_GY_LOG_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.swapGraveyardAndLog = opt.id;
        syncSwapGyLogButtons();
        persist(
          opt.id
            ? 'Swapped Graveyards (left rail) and Game Log (right rail).'
            : 'Restored default positions (Log left, Graveyards right).'
        );
      });
      bar.appendChild(btn);
      swapGyLogButtonRefs.set(opt.id, btn);
    });

    syncSwapGyLogButtons();
  }

  function syncLogTextRevealsButtons() {
    const textOnly = Boolean(current.textOnlyLogReveals);
    logTextRevealsButtonRefs.forEach((btn, val) => {
      const active = textOnly === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderLogTextRevealsBar() {
    const bar = document.getElementById('log-text-reveals-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    logTextRevealsButtonRefs.clear();

    LOG_TEXT_REVEALS_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.textOnlyLogReveals = opt.id;
        syncLogTextRevealsButtons();
        persist(
          opt.id
            ? 'Revealed cards in the Game Log will display as text only.'
            : 'Restored Endstep card thumbnails for revealed cards in the Game Log.'
        );
      });
      bar.appendChild(btn);
      logTextRevealsButtonRefs.set(opt.id, btn);
    });

    syncLogTextRevealsButtons();
  }

  function syncShortcutsUi() {
    const sc = mergeShortcuts(current.shortcuts);
    SHORTCUT_DEFS.forEach((def) => {
      const refs = shortcutRowRefs.get(def.key);
      if (!refs) return;
      const val = sc[def.key] || '';
      const isRec = recordingShortcutKey === def.key;
      refs.captureBtn.textContent = isRec ? 'Press key… (Esc)' : formatShortcutLabel(val);
      refs.captureBtn.classList.toggle('is-recording', isRec);
      refs.captureBtn.classList.toggle('is-off', !isRec && !val);
      refs.clearBtn.disabled = !val;
      refs.wubrgNote.hidden = !isBareWubrgKey(val);
    });
  }

  function renderShortcutsPanel() {
    const container = document.getElementById('shortcuts-list');
    if (!container) return;
    while (container.firstChild) container.removeChild(container.firstChild);
    shortcutRowRefs.clear();

    SHORTCUT_DEFS.forEach((def) => {
      const row = document.createElement('div');
      row.className = 'shortcut-row';

      const meta = document.createElement('div');
      meta.className = 'style-row-meta';

      const label = document.createElement('span');
      label.className = 'style-row-label';
      label.textContent = def.label;

      const hint = document.createElement('span');
      hint.className = 'style-row-hint';
      hint.textContent = def.hint;

      const wubrgNote = document.createElement('span');
      wubrgNote.className = 'shortcut-wubrg-note';
      wubrgNote.textContent =
        'Bare WUBRG key — Upkeep yields during mana-color prompts, or bind Alt+Key / another key to avoid overlap completely.';
      wubrgNote.hidden = true;

      meta.appendChild(label);
      meta.appendChild(hint);
      meta.appendChild(wubrgNote);

      const controls = document.createElement('div');
      controls.className = 'shortcut-controls';

      const captureBtn = document.createElement('button');
      captureBtn.type = 'button';
      captureBtn.className = 'shortcut-capture-btn';
      captureBtn.title = 'Click, then press a key or combo (e.g. Alt+U). Press Esc to cancel or Backspace to disable.';
      captureBtn.addEventListener('click', () => {
        recordingShortcutKey = recordingShortcutKey === def.key ? null : def.key;
        syncShortcutsUi();
      });

      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'shortcut-clear-btn';
      clearBtn.textContent = 'Disable';
      clearBtn.title = `Disable ${def.label} shortcut`;
      clearBtn.addEventListener('click', () => {
        recordingShortcutKey = null;
        current.shortcuts = { ...mergeShortcuts(current.shortcuts), [def.key]: '' };
        syncShortcutsUi();
        persist(`Disabled shortcut for ${def.label}.`);
      });

      controls.appendChild(captureBtn);
      controls.appendChild(clearBtn);
      row.appendChild(meta);
      row.appendChild(controls);
      container.appendChild(row);

      shortcutRowRefs.set(def.key, { captureBtn, clearBtn, wubrgNote });
    });

    syncShortcutsUi();
  }

  function renderColorGroups() {
    const container = document.getElementById('colors-groups');
    if (!container) return;
    while (container.firstChild) container.removeChild(container.firstChild);
    colorControlRefs.clear();

    COLOR_GROUPS.forEach((group) => {
      const groupWrap = document.createElement('div');
      const heading = document.createElement('h3');
      heading.className = 'color-group-title';
      heading.textContent = group.title;
      groupWrap.appendChild(heading);

      const cards = document.createElement('div');
      cards.className = 'color-cards';

      group.fields.forEach((field) => {
        const card = document.createElement('div');
        card.className = 'color-card';

        const info = document.createElement('div');
        info.className = 'color-card-info';

        const label = document.createElement('label');
        label.className = 'color-card-label';
        label.textContent = field.label;
        label.setAttribute('for', `hex-${field.key}`);

        const hint = document.createElement('span');
        hint.className = 'color-card-hint';
        hint.textContent = field.hint;

        info.appendChild(label);
        info.appendChild(hint);

        const controls = document.createElement('div');
        controls.className = 'color-card-controls';

        const swatch = document.createElement('input');
        swatch.type = 'color';
        swatch.className = 'color-swatch';
        swatch.setAttribute('aria-label', `${field.label} color picker`);

        const hexInput = document.createElement('input');
        hexInput.type = 'text';
        hexInput.id = `hex-${field.key}`;
        hexInput.className = 'hex-input';
        hexInput.maxLength = 7;
        hexInput.spellcheck = false;
        hexInput.autocomplete = 'off';

        swatch.addEventListener('input', () => {
          const next = sanitizeHex(swatch.value, COLOR_PRESETS.none[field.key]);
          current.colors[field.key] = next;
          hexInput.value = next.toUpperCase();
          hexInput.classList.remove('is-invalid');
          persist('Theme colors updated.');
        });

        hexInput.addEventListener('input', () => {
          let raw = hexInput.value.trim();
          if (raw && !raw.startsWith('#')) raw = `#${raw}`;
          if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
            const normalized = raw.toLowerCase();
            current.colors[field.key] = normalized;
            swatch.value = normalized;
            hexInput.classList.remove('is-invalid');
            persist('Theme colors updated.');
          } else {
            hexInput.classList.add('is-invalid');
          }
        });

        hexInput.addEventListener('blur', () => {
          const fallback = COLOR_PRESETS[current.colorblindMode]?.[field.key] || COLOR_PRESETS.none[field.key];
          const clean = sanitizeHex(current.colors[field.key], fallback);
          hexInput.value = clean.toUpperCase();
          swatch.value = clean;
          hexInput.classList.remove('is-invalid');
        });

        controls.appendChild(swatch);
        controls.appendChild(hexInput);
        card.appendChild(info);
        card.appendChild(controls);
        cards.appendChild(card);

        colorControlRefs.set(field.key, { swatch, hexInput });
      });

      groupWrap.appendChild(cards);
      container.appendChild(groupWrap);
    });

    syncColorControls();
  }

  function renderSelectors() {
    const grid = document.getElementById('selectors-grid');
    if (!grid) return;
    while (grid.firstChild) grid.removeChild(grid.firstChild);
    selectorInputRefs.clear();

    Object.entries(current.selectors || {}).forEach(([k, v]) => {
      const box = document.createElement('div');
      box.className = 'field';
      const label = document.createElement('label');
      label.textContent = k;
      label.setAttribute('for', `sel-${k}`);
      const input = document.createElement('input');
      input.id = `sel-${k}`;
      input.value = String(v);
      input.addEventListener('input', () => {
        current.selectors[k] = input.value;
      });
      box.appendChild(label);
      box.appendChild(input);
      grid.appendChild(box);
      selectorInputRefs.set(k, input);
    });
  }

  function getSelectedProfile() {
    const id = current.windowPersistence?.activeProfileId || 'default';
    return layoutsStore.profiles[id] || layoutsStore.profiles.default;
  }

  function syncWpEnabledButtons() {
    wpEnabledButtonRefs.forEach((btn, val) => {
      const active = Boolean(current.windowPersistence?.enabled) === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderWpEnabledBar() {
    const bar = document.getElementById('wp-enabled-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    wpEnabledButtonRefs.clear();
    WP_ENABLED_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.windowPersistence.enabled = opt.id;
        syncWpEnabledButtons();
        renderWpZonesTable();
        persist(opt.id ? 'Pop-out window persistence enabled.' : 'Pop-out window persistence disabled.');
      });
      bar.appendChild(btn);
      wpEnabledButtonRefs.set(opt.id, btn);
    });
    syncWpEnabledButtons();
  }

  function syncWpScopeButtons() {
    wpScopeButtonRefs.forEach((btn, id) => {
      const active = (current.windowPersistence?.autoSwitchScope || 'manual') === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function renderWpScopeBar() {
    const bar = document.getElementById('wp-scope-bar');
    if (!bar) return;
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    wpScopeButtonRefs.clear();
    WP_SCOPE_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-btn';
      btn.setAttribute('role', 'radio');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        current.windowPersistence.autoSwitchScope = opt.id;
        syncWpScopeButtons();
        persist(`Layout profile auto-switch set to ${opt.label}.`);
      });
      bar.appendChild(btn);
      wpScopeButtonRefs.set(opt.id, btn);
    });
    syncWpScopeButtons();
  }

  function formatZoneSnapshot(saved) {
    if (!saved || typeof saved !== 'object') return null;
    const parts = [];
    if (saved.position && Number.isFinite(saved.position.x) && Number.isFinite(saved.position.y)) {
      parts.push(`${Math.round(saved.position.x)}, ${Math.round(saved.position.y)}`);
    }
    if (saved.size && Number.isFinite(saved.size.width) && Number.isFinite(saved.size.height)) {
      parts.push(`${Math.round(saved.size.width)}×${Math.round(saved.size.height)}`);
    }
    if (saved.state) {
      parts.push(saved.state.charAt(0).toUpperCase() + saved.state.slice(1));
    }
    return parts.length > 0 ? parts.join(' · ') : null;
  }

  function renderWpMatchContext() {
    const bar = document.getElementById('wp-match-context');
    if (!bar) return;
    const ctx = layoutsStore.lastMatchContext || {};
    if (!ctx.format && !ctx.deckLabel) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    while (bar.firstChild) bar.removeChild(bar.firstChild);

    const meta = document.createElement('div');
    meta.className = 'wp-context-meta';
    const tag = document.createElement('span');
    tag.className = 'wp-context-tag';
    tag.textContent = 'Detected Match';
    const desc = document.createElement('span');
    desc.textContent = [ctx.format, ctx.deckLabel].filter(Boolean).join(' · ');
    meta.appendChild(tag);
    meta.appendChild(desc);

    const actions = document.createElement('div');
    actions.className = 'wp-profile-actions';

    if (ctx.format) {
      const fmtBtn = document.createElement('button');
      fmtBtn.type = 'button';
      fmtBtn.className = 'btn-ghost';
      fmtBtn.textContent = `Save Layout for ${ctx.format}`;
      fmtBtn.addEventListener('click', () => {
        createOrCloneProfile(`${ctx.format} Layout`, 'format', ctx.format, true);
      });
      actions.appendChild(fmtBtn);
    }

    if (ctx.deckLabel) {
      const deckBtn = document.createElement('button');
      deckBtn.type = 'button';
      deckBtn.className = 'btn-ghost';
      deckBtn.textContent = 'Save Layout for Deck';
      deckBtn.addEventListener('click', () => {
        createOrCloneProfile(ctx.deckLabel, 'deck', ctx.deckKey || ctx.deckLabel, true);
      });
      actions.appendChild(deckBtn);
    }

    bar.appendChild(meta);
    bar.appendChild(actions);
  }

  function renderWpProfilesSelect() {
    const select = document.getElementById('wp-profile-select');
    const delBtn = document.getElementById('btn-wp-delete-profile');
    if (!select) return;
    while (select.firstChild) select.removeChild(select.firstChild);

    const profiles = Object.values(layoutsStore.profiles);
    profiles.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      const scopeLabel =
        p.scope === 'format' && p.matchKey
          ? ` [Format: ${p.matchKey}]`
          : p.scope === 'deck' && p.matchKey
          ? ` [Deck: ${p.matchKey}]`
          : p.id === 'default'
          ? ' [Global]'
          : '';
      const count = Object.keys(p.windows || {}).length;
      opt.textContent = `${p.name}${scopeLabel}${count > 0 ? ` — ${count} saved` : ''}`;
      select.appendChild(opt);
    });

    const activeId = layoutsStore.profiles[current.windowPersistence.activeProfileId]
      ? current.windowPersistence.activeProfileId
      : 'default';
    current.windowPersistence.activeProfileId = activeId;
    select.value = activeId;
    if (delBtn) delBtn.hidden = activeId === 'default';
  }

  function renderWpZonesTable() {
    const tbody = document.getElementById('wp-zones-tbody');
    if (!tbody) return;
    while (tbody.firstChild) tbody.removeChild(tbody.firstChild);

    const wpEnabled = Boolean(current.windowPersistence?.enabled);
    const profile = getSelectedProfile();

    WINDOW_ZONE_ROWS.forEach((rowMeta) => {
      const rule = current.windowPersistence.zones[rowMeta.id] || DEFAULT_WINDOW_ZONES[rowMeta.id];
      const saved = profile?.windows?.[rowMeta.id];
      const tr = document.createElement('tr');
      if (!wpEnabled) tr.className = 'is-disabled';

      const tdName = document.createElement('td');
      const nameSpan = document.createElement('span');
      nameSpan.className = 'wp-zone-name';
      nameSpan.textContent = rowMeta.label;
      const subSpan = document.createElement('span');
      subSpan.className = 'wp-zone-sub';
      subSpan.textContent = rowMeta.hint;
      tdName.appendChild(nameSpan);
      tdName.appendChild(subSpan);
      tr.appendChild(tdName);

      const makeCheckCell = (fieldKey, enabledCell) => {
        const td = document.createElement('td');
        td.className = 'wp-col-center';
        if (!enabledCell) {
          const na = document.createElement('span');
          na.className = 'wp-na';
          na.textContent = '—';
          td.appendChild(na);
          return td;
        }
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = Boolean(rule[fieldKey]);
        cb.disabled = !wpEnabled;
        cb.setAttribute('aria-label', `${rowMeta.label} ${fieldKey}`);
        cb.addEventListener('change', () => {
          current.windowPersistence.zones[rowMeta.id] = {
            ...rule,
            [fieldKey]: cb.checked,
          };
          persist(`Updated ${rowMeta.label} persistence.`);
        });
        td.appendChild(cb);
        return td;
      };

      tr.appendChild(makeCheckCell('persistPosition', true));
      tr.appendChild(makeCheckCell('persistSize', true));
      tr.appendChild(makeCheckCell('persistState', rowMeta.hasState));

      const tdSnap = document.createElement('td');
      const snapWrap = document.createElement('div');
      snapWrap.className = 'wp-snapshot-cell';
      const snapText = document.createElement('span');
      const formatted = formatZoneSnapshot(saved);
      snapText.className = formatted ? 'wp-snapshot-text' : 'wp-snapshot-text is-empty';
      snapText.textContent = formatted || 'Not saved yet';
      snapWrap.appendChild(snapText);

      if (formatted) {
        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'wp-clear-zone';
        clearBtn.title = `Clear saved ${rowMeta.label} layout in ${profile.name}`;
        clearBtn.setAttribute('aria-label', `Clear saved ${rowMeta.label} layout`);
        clearBtn.textContent = '×';
        clearBtn.addEventListener('click', () => {
          delete profile.windows[rowMeta.id];
          profile.updatedAt = Date.now();
          renderWpProfilesSelect();
          renderWpZonesTable();
          persistLayouts(`Cleared saved ${rowMeta.label} layout.`);
        });
        snapWrap.appendChild(clearBtn);
      }

      tdSnap.appendChild(snapWrap);
      tr.appendChild(tdSnap);
      tbody.appendChild(tr);
    });
  }

  function createOrCloneProfile(name, scope, matchKey, cloneFromCurrent) {
    const cleanName = String(name || '').trim();
    if (!cleanName) return;
    const baseSlug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28) || 'profile';
    let id = baseSlug;
    let n = 2;
    while (layoutsStore.profiles[id]) {
      id = `${baseSlug}-${n++}`;
    }
    const source = cloneFromCurrent ? getSelectedProfile() : null;
    layoutsStore.profiles[id] = {
      id,
      name: cleanName,
      scope: scope === 'format' || scope === 'deck' ? scope : 'global',
      matchKey: scope === 'global' ? '' : String(matchKey || '').trim(),
      updatedAt: Date.now(),
      windows: source ? structuredClone(source.windows || {}) : {},
      rawKeys: source ? structuredClone(source.rawKeys || {}) : {},
    };
    current.windowPersistence.activeProfileId = id;
    if (scope === 'format' && current.windowPersistence.autoSwitchScope === 'manual') {
      current.windowPersistence.autoSwitchScope = 'format';
      syncWpScopeButtons();
    } else if (scope === 'deck' && current.windowPersistence.autoSwitchScope !== 'deck') {
      current.windowPersistence.autoSwitchScope = 'deck';
      syncWpScopeButtons();
    }
    renderWpProfilesSelect();
    renderWpZonesTable();
    persistLayouts();
    persist(`Created layout profile "${cleanName}".`);
  }

  function setupWindowPersistenceEvents() {
    const profileSelect = document.getElementById('wp-profile-select');
    const newBtn = document.getElementById('btn-wp-new-profile');
    const clearBtn = document.getElementById('btn-wp-clear-profile');
    const delBtn = document.getElementById('btn-wp-delete-profile');
    const form = document.getElementById('wp-new-profile-form');
    const cancelBtn = document.getElementById('btn-wp-cancel-new');
    const nameInput = document.getElementById('wp-new-name');
    const scopeSelect = document.getElementById('wp-new-scope');
    const matchWrap = document.getElementById('wp-new-match-wrap');
    const matchInput = document.getElementById('wp-new-match');
    const cloneCheck = document.getElementById('wp-new-clone');

    profileSelect?.addEventListener('change', () => {
      current.windowPersistence.activeProfileId = profileSelect.value || 'default';
      renderWpProfilesSelect();
      renderWpZonesTable();
      persist(`Switched active layout profile to "${getSelectedProfile().name}".`);
    });

    scopeSelect?.addEventListener('change', () => {
      const isGlobal = scopeSelect.value === 'global';
      if (matchWrap) matchWrap.hidden = isGlobal;
      if (!isGlobal && matchInput && !matchInput.value) {
        const ctx = layoutsStore.lastMatchContext || {};
        matchInput.value = scopeSelect.value === 'format' ? ctx.format || '' : ctx.deckLabel || '';
      }
    });

    newBtn?.addEventListener('click', () => {
      if (!form) return;
      form.hidden = !form.hidden;
      if (!form.hidden && nameInput) {
        nameInput.value = '';
        if (scopeSelect) scopeSelect.value = 'global';
        if (matchWrap) matchWrap.hidden = true;
        if (matchInput) matchInput.value = '';
        nameInput.focus();
      }
    });

    cancelBtn?.addEventListener('click', () => {
      if (form) form.hidden = true;
    });

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = nameInput?.value?.trim() || '';
      const scope = scopeSelect?.value || 'global';
      const matchKey = matchInput?.value?.trim() || '';
      if (!name) return;
      createOrCloneProfile(name, scope, matchKey, Boolean(cloneCheck?.checked));
      form.hidden = true;
    });

    clearBtn?.addEventListener('click', () => {
      const profile = getSelectedProfile();
      profile.windows = {};
      profile.rawKeys = {};
      profile.updatedAt = Date.now();
      renderWpProfilesSelect();
      renderWpZonesTable();
      persistLayouts(`Reset all saved window positions in "${profile.name}".`);
    });

    delBtn?.addEventListener('click', () => {
      const id = current.windowPersistence.activeProfileId;
      if (!id || id === 'default') return;
      const oldName = layoutsStore.profiles[id]?.name || id;
      delete layoutsStore.profiles[id];
      current.windowPersistence.activeProfileId = 'default';
      renderWpProfilesSelect();
      renderWpZonesTable();
      persistLayouts();
      persist(`Deleted layout profile "${oldName}".`);
    });

    document.getElementById('btn-reset-wp-rules')?.addEventListener('click', () => {
      current.windowPersistence = {
        ...structuredClone(DEFAULT_WINDOW_PERSISTENCE),
        activeProfileId: current.windowPersistence.activeProfileId || 'default',
      };
      syncWpEnabledButtons();
      syncWpScopeButtons();
      renderWpZonesTable();
      persist('Pop-out window persistence rules reset to defaults.');
    });
  }

  function renderVersionBadge() {
    const versionEl = document.getElementById('app-version');
    if (!versionEl) return;
    try {
      const manifest = extApi?.runtime?.getManifest?.();
      const rawVersion = manifest?.version_name || manifest?.version;
      if (rawVersion) {
        const clean = String(rawVersion).trim();
        versionEl.textContent = clean.startsWith('v') ? clean : `v${clean}`;
        versionEl.title = `Upkeep ${versionEl.textContent}`;
        versionEl.hidden = false;
      }
    } catch (_) {}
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
        ...saved,
        colorblindMode: mode,
        battlefieldStyle: saved.battlefieldStyle === 'gradient' ? 'gradient' : 'solid',
        battlefieldTexture: saved.battlefieldTexture !== false,
        hidePermanentAbilityGlow: Boolean(saved.hidePermanentAbilityGlow),
        reduceUiGlow: saved.reduceUiGlow !== false,
        timelinePosition: saved.timelinePosition === 'above-hand' ? 'above-hand' : 'midline',
        graveyardLayout: ['stacked', 'compact2', 'grid'].includes(saved.graveyardLayout)
          ? saved.graveyardLayout
          : 'stacked',
        graveyardGroupDuplicates: saved.graveyardGroupDuplicates === true,
        perPlayerTurnCounter: saved.perPlayerTurnCounter !== false,
        swapGraveyardAndLog: Boolean(saved.swapGraveyardAndLog),
        textOnlyLogReveals: Boolean(saved.textOnlyLogReveals),
        colors: mergedColors,
        shortcuts: mergeShortcuts(saved.shortcuts),
        windowPersistence: mergeWindowPersistence(saved.windowPersistence),
        selectors: { ...DEFAULT_SELECTORS, ...(saved.selectors || {}) },
      };
    }

    renderWpEnabledBar();
    renderWpScopeBar();
    renderWpMatchContext();
    renderWpProfilesSelect();
    renderWpZonesTable();
    setupWindowPersistenceEvents();

    renderGraveyardLayoutBar();
    renderGraveyardGroupBar();
    renderTurnCounterBar();
    renderTimelinePosBar();
    renderPermGlowBar();
    renderUiGlowBar();
    renderSwapGyLogBar();
    renderLogTextRevealsBar();
    renderShortcutsPanel();

    renderPresets();
    renderBattlefieldStyles();
    renderBattlefieldTexture();
    renderColorGroups();
    renderSelectors();

    window.addEventListener(
      'keydown',
      (e) => {
        if (!recordingShortcutKey) return;
        e.preventDefault();
        e.stopPropagation();
        const targetKey = recordingShortcutKey;
        const targetDef = SHORTCUT_DEFS.find((d) => d.key === targetKey);
        if (e.key === 'Escape') {
          recordingShortcutKey = null;
          syncShortcutsUi();
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          current.shortcuts = { ...mergeShortcuts(current.shortcuts), [targetKey]: '' };
          recordingShortcutKey = null;
          syncShortcutsUi();
          persist(`Disabled shortcut for ${targetDef?.label || targetKey}.`);
          return;
        }
        const captured = shortcutFromKeyEvent(e);
        if (!captured) return;
        const next = { ...mergeShortcuts(current.shortcuts) };
        let clearedLabel = '';
        SHORTCUT_DEFS.forEach((d) => {
          if (d.key !== targetKey && next[d.key] === captured) {
            next[d.key] = '';
            clearedLabel = d.label;
          }
        });
        next[targetKey] = captured;
        current.shortcuts = next;
        recordingShortcutKey = null;
        syncShortcutsUi();
        const pretty = formatShortcutLabel(captured);
        persist(
          clearedLabel
            ? `Bound ${pretty} to ${targetDef?.label || targetKey} (cleared duplicate on ${clearedLabel}).`
            : `Bound ${pretty} to ${targetDef?.label || targetKey}.`
        );
      },
      true
    );

    document.getElementById('btn-shortcuts-alt')?.addEventListener('click', () => {
      recordingShortcutKey = null;
      current.shortcuts = {
        toggleTheme: 'alt+u',
        toggleGraveyard: 'alt+g',
        toggleLogs: 'alt+l',
      };
      syncShortcutsUi();
      persist('Shortcuts updated to Alt+U, Alt+G, and Alt+L (no WUBRG conflicts).');
    });

    document.getElementById('btn-reset-shortcuts')?.addEventListener('click', () => {
      recordingShortcutKey = null;
      current.shortcuts = { ...DEFAULT_SHORTCUTS };
      syncShortcutsUi();
      persist('Keyboard shortcuts reset to defaults (U, G, L).');
    });

    extApi?.storage?.onChanged?.addListener?.((changes, area) => {
      if (area === 'local' && changes[LAYOUTS_STORAGE_KEY]?.newValue) {
        layoutsStore = normalizeLayoutsStore(changes[LAYOUTS_STORAGE_KEY].newValue);
        renderWpMatchContext();
        renderWpProfilesSelect();
        renderWpZonesTable();
      }
    });

    document.getElementById('btn-reset-colors')?.addEventListener('click', () => {
      current.colorblindMode = 'none';
      current.battlefieldStyle = 'solid';
      current.battlefieldTexture = true;
      current.colors = { ...COLOR_PRESETS.none };
      syncPresetButtons();
      syncBattlefieldStyleButtons();
      syncBattlefieldTextureButtons();
      syncColorControls();
      persist('Theme colors reset to Standard defaults.');
    });

    document.getElementById('btn-reset-selectors')?.addEventListener('click', () => {
      current.selectors = { ...DEFAULT_SELECTORS };
      selectorInputRefs.forEach((input, key) => {
        input.value = DEFAULT_SELECTORS[key] || '';
      });
      persist('DOM selectors reset to defaults.');
    });

    document.getElementById('btn-save')?.addEventListener('click', () => {
      persistLayouts();
      persist('All settings saved.');
    });
  }

  // For src/extra/: the optional features keep their settings in upkeep_config_v2.extras.
  globalThis.UpkeepOptions = {
    ready: init(),
    config: () => current,
    save: (patch, message) => {
      Object.assign(current, patch);
      persist(message);
    },
  };
})();
