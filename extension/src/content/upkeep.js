(() => {
  const extApi = globalThis.browser ?? globalThis.chrome;
  const STORAGE_KEY = 'upkeep_config_v2';
  const LAYOUTS_STORAGE_KEY = 'upkeep_window_layouts_v1';
  const WP_RULES_LS_KEY = 'upkeep_wp_rules_v1';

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

  const WINDOW_ZONE_META = {
    stack: {
      sessionKey: 'wr-stack-geometry',
      popoutSelector: '[data-stack-panel], [data-zone="stack-display"], .wr-zone-panel[data-zone="stack-display"]',
    },
    myGraveyard: {
      sessionKey: 'wr-zone-popout-me:graveyard',
      buttonSelector:
        'button[data-zone-anchor="my-graveyard"], .wr-plate[data-me="true"] button.wr-tally-cell[aria-label*="graveyard" i], .wr-leaf[data-leaf="plate:viewer"] button.wr-tally-cell[aria-label*="graveyard" i]',
      popoutSelector:
        '[data-zone="zone-popout-me:graveyard-display"], .wr-zone-panel[data-zone*="me:graveyard" i]',
      isPopoutZone: true,
    },
    oppGraveyard: {
      sessionKey: 'wr-zone-popout-opp:graveyard',
      buttonSelector:
        'button[data-zone-anchor="opp-graveyard"], .wr-leaf[data-leaf="plate:opponent"] button.wr-tally-cell[aria-label*="graveyard" i], .wr-plate:not([data-me="true"]):not([data-player-anchor="me"]) button.wr-tally-cell[aria-label*="graveyard" i]',
      popoutSelector:
        '[data-zone="zone-popout-opp:graveyard-display"], .wr-zone-panel[data-zone*="opp:graveyard" i]',
      isPopoutZone: true,
    },
    myExile: {
      sessionKey: 'wr-zone-popout-me:exile',
      buttonSelector:
        'button[data-zone-anchor="my-exile"], .wr-plate[data-me="true"] button.wr-tally-cell[aria-label*="exile" i], .wr-leaf[data-leaf="plate:viewer"] button.wr-tally-cell[aria-label*="exile" i]',
      popoutSelector: '[data-zone="zone-popout-me:exile-display"], .wr-zone-panel[data-zone*="me:exile" i]',
      isPopoutZone: true,
    },
    oppExile: {
      sessionKey: 'wr-zone-popout-opp:exile',
      buttonSelector:
        'button[data-zone-anchor="opp-exile"], .wr-leaf[data-leaf="plate:opponent"] button.wr-tally-cell[aria-label*="exile" i], .wr-plate:not([data-me="true"]):not([data-player-anchor="me"]) button.wr-tally-cell[aria-label*="exile" i]',
      popoutSelector: '[data-zone="zone-popout-opp:exile-display"], .wr-zone-panel[data-zone*="opp:exile" i]',
      isPopoutZone: true,
    },
    myLibrary: {
      sessionKey: 'wr-zone-popout-me:library',
      buttonSelector:
        'button[data-zone-anchor="my-library"], .wr-plate[data-me="true"] button.wr-tally-cell[aria-label*="library" i], .wr-plate[data-me="true"] button.wr-tally-cell[aria-label*="deck" i], .wr-leaf[data-leaf="plate:viewer"] button.wr-tally-cell[aria-label*="library" i]',
      popoutSelector: '[data-zone="zone-popout-me:library-display"], .wr-zone-panel[data-zone*="me:library" i]',
      isPopoutZone: true,
    },
    oppLibrary: {
      sessionKey: 'wr-zone-popout-opp:library',
      buttonSelector:
        'button[data-zone-anchor="opp-library"], .wr-leaf[data-leaf="plate:opponent"] button.wr-tally-cell[aria-label*="library" i], .wr-plate:not([data-me="true"]):not([data-player-anchor="me"]) button.wr-tally-cell[aria-label*="library" i]',
      popoutSelector: '[data-zone="zone-popout-opp:library-display"], .wr-zone-panel[data-zone*="opp:library" i]',
      isPopoutZone: true,
    },
    gamelog: {
      sessionKey: 'wr-gamelog-geometry',
      popoutSelector: '[data-gamelog-panel], [data-zone="gamelog-display"], .wr-zone-panel[data-zone="gamelog-display"]',
    },
    revealTracker: {
      sessionKey: 'wr-reveal-tracker-geometry',
      popoutSelector:
        '[data-reveal-tracker-panel], [data-zone="reveal-tracker-display"], [data-zone="reveal-display"]',
    },
  };

  const POPOUT_ZONE_IDS = ['myGraveyard', 'oppGraveyard', 'myExile', 'oppExile', 'myLibrary', 'oppLibrary'];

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

  const DEFAULT_CONFIG = {
    enabled: true,
    showMidlineTimeline: true,
    timelinePosition: 'midline', // 'midline' | 'above-hand'
    autoOpenLogsLeft: true,
    alwaysShowOpponentGraveyard: true,
    hideActionToasts: true,
    anchorStackTopLeft: true,
    highContrastHud: true,
    enableHoverZoom: true,
    colorblindMode: 'none',
    theme: 'upkeep', // 'upkeep' (Obsidian Slate & Matte Gold) | 'endstep' (Endstep's own colors & fonts)
    battlefieldStyle: 'solid',
    battlefieldTexture: true,
    hidePermanentAbilityGlow: false, // Remove yellow glow on battlefield permanents with activated abilities (#27)
    reduceUiGlow: true, // Reduce/remove ambient orange UI glow on phase timeline, hand rim, and player plates (#33)
    graveyardLayout: 'stacked', // 'stacked' | 'compact2' | 'grid'
    slimRightRail: false, // right rail keeps only turn owner, turn and storm; fullscreen moves to the left rail
    graveyardAutoScroll: false, // follow new graveyard cards when the list is already at the bottom
    graveyardGroupDuplicates: false, // false = preserve exact graveyard order, true = merge duplicates (x2)
    // Cue while you have priority / a pending decision: 'frame' | 'panel' | 'board' | 'panel-board' | 'off',
    // or 'half' / 'half-panel': highlight the battlefield half of whoever has priority (+ your decision panel).
    priorityHighlight: 'panel',
    priorityPhaseBar: false, // Tint midline & right-rail turns/phases bar by who holds priority
    floatingPriorityHud: false, // Movable floating Priority & Timer HUD window
    perPlayerTurnCounter: true, // MTGO-style per-player turn count (P1 T1, P2 T1, P1 T2...)
    textOnlyLogReveals: false, // Force revealed cards in the Game Log to display as text only (#34)
    swapGraveyardAndLog: false, // Swap Dual Graveyards (left rail) and Game Log (right rail) (#35)
    colors: { ...COLOR_PRESETS.none },
    logsWidth: 278,
    graveyardWidth: 268,
    windowPersistence: structuredClone(DEFAULT_WINDOW_PERSISTENCE),
    shortcuts: { toggleLogs: 'l', toggleGraveyard: 'g', toggleTheme: 'u' },
    selectors: {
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
    },
  };

  const KNOWN_LANDS = new Set([
    'plains', 'island', 'swamp', 'mountain', 'forest', 'wastes',
    'snow-covered plains', 'snow-covered island', 'snow-covered swamp',
    'snow-covered mountain', 'snow-covered forest',
  ]);

  const DELIRIUM_CARD_TYPES = [
    'Artifact',
    'Battle',
    'Creature',
    'Enchantment',
    'Instant',
    'Kindred',
    'Land',
    'Planeswalker',
    'Sorcery',
  ];

  const DELIRIUM_SHORT = {
    Artifact: 'ART',
    Battle: 'BAT',
    Creature: 'CRE',
    Enchantment: 'ENC',
    Instant: 'INS',
    Kindred: 'KND',
    Land: 'LND',
    Planeswalker: 'PLW',
    Sorcery: 'SOR',
  };

  let config = structuredClone(DEFAULT_CONFIG);
  let activeGameKey = '';
  let gyDockMode = 'docked'; // 'docked' (inside aside.wr-rail-right) | 'floating'
  let gyVisible = true;
  let userUndockedLog = false;
  let userClosedLog = false;
  let logAutoOpenAttempts = 0;

  const LIFE_DELTA_ACCUM_MS = 2200;
  const LIFE_DELTA_VISIBLE_MS = 4500;
  const LIFE_DELTA_FADE_MS = 380;

  function createLifeFeedbackState() {
    return {
      lastLife: null,
      accumDelta: 0,
      lastChangeTs: 0,
      lastTurnKey: '',
      hideTimer: null,
      removeTimer: null,
    };
  }

  const lifeFeedbackState = {
    opp: createLifeFeedbackState(),
    self: createLifeFeedbackState(),
  };

  // Per-owner card art & MTG card type cache (populated from WS state/deltas + live DOM)
  const cardMetaCache = {
    opp: new Map(),
    self: new Map(),
    any: new Map(),
  };
  const cardTypeFetchCache = new Map(); // nameLower -> string[] (resolved from /api/cards)
  const cardTypeFetchInFlight = new Set();

  // Dual 3-Layer Live Graveyard State ('opp' and 'self')
  function createGyBucket() {
    return {
      collapsed: false,
      typeFilter: null,
      wsCards: [],
      peekCards: [],
      peekCountAtCapture: -1,
      lastAutoPeekCount: -1,
      lastAutoPeekTs: 0,
      statusNotice: '',
      statusNoticeTimer: null,
    };
  }

  const gyState = {
    opp: createGyBucket(),
    self: createGyBucket(),
  };

  let peekInFlight = false;
  let cardActionInFlight = false;
  let popoutInFlight = false;
  let playableCardIds = new Set();
  let selectableCardIds = new Set();
  let wsTurnHistory = new Map(); // rawTurnNumber -> activeOwnerKey
  let wsPlayerCount = 2;
  let layoutsStore = createDefaultLayoutsStore();
  let liveMatchContext = { format: '', deckKey: '', deckLabel: '' };
  let resolvedProfileId = 'default';
  let pendingAutoPopouts = new Set();
  let prevOpenPopouts = new Set();
  let matchStartedAt = 0;
  let layoutsSaveTimer = null;
  let domObserver = null;
  let resizeObserver = null;
  let leafStyleObserver = null;
  const observedLeafStyleNodes = new WeakSet();
  let syncRaf = 0;
  let cachedAutoPassHeight = 32;
  let lastValidLogGeom = null;
  let lastDecisionFingerprint = '';
  let lastDecisionStableHeight = 0;
  let userClosedPriorityHud = false;
  let priorityHudPos = null;
  const PRIORITY_HUD_POS_KEY = 'upkeep_priority_hud_pos_v1';
  let tooltipAnchorEl = null;
  let tooltipShowTimer = null;
  let tooltipGlobalListenersBound = false;

  function isSpectateRoute() {
    return /^\/spectate\/[^/]+/.test(window.location.pathname);
  }

  function isGameRoute() {
    return /^\/(?:game|spectate)\/[^/]+/.test(window.location.pathname);
  }

  function toCardImageUrl(name) {
    return `/api/cards/image?name=${encodeURIComponent(name)}&_v=2`;
  }

  function querySafe(selector, root = document) {
    if (!selector) return null;
    try {
      return root.querySelector(selector);
    } catch (_) {
      return null;
    }
  }

  function isLeafTreeLayout() {
    return Boolean(document.querySelector('.wr-layout-root[data-layout-tree], .wr-leaf[data-leaf]'));
  }

  function getRightRailContainer() {
    return document.querySelector('aside.wr-rail-right') || document.querySelector('.wr-leaf[data-leaf="phase"]');
  }

  function getBoardContainer() {
    return document.querySelector('.wr-main-col') || document.querySelector('.wr-leaf[data-leaf="board"]');
  }

  function getNativeLogArea() {
    return document.querySelector('[data-leaf="logArea"], [data-log-area], [data-testid="log-area"]');
  }

  function getLeftRailBounds() {
    const legacyRail = document.querySelector('aside.wr-rail-left');
    if (legacyRail) {
      const r = legacyRail.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return r;
    }
    const leafSelector = config.swapGraveyardAndLog
      ? '.wr-leaf[data-leaf="plate:opponent"], .wr-leaf[data-leaf="decision"], .wr-leaf[data-leaf="plate:viewer"], .wr-leaf[data-leaf="autopass"]'
      : '.wr-leaf[data-leaf="plate:opponent"], .wr-leaf[data-leaf="decision"], .wr-leaf[data-leaf="plate:viewer"], .wr-leaf[data-leaf="autopass"], .wr-leaf[data-leaf="logArea"]';
    const leaves = Array.from(document.querySelectorAll(leafSelector));
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const leaf of leaves) {
      const r = leaf.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (r.left < left) left = r.left;
      if (r.top < top) top = r.top;
      if (r.right > right) right = r.right;
      if (r.bottom > bottom) bottom = r.bottom;
    }
    if (!Number.isFinite(left) || right <= left || bottom <= top) return null;
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  function getRailPlates(leftRail) {
    const rail = leftRail || document.querySelector('aside.wr-rail-left');
    if (rail) {
      const plates = Array.from(rail.querySelectorAll('.wr-plate'));
      let topPlate =
        rail.querySelector('[data-player-anchor="opp"]') ||
        rail.querySelector('.wr-plate:not([data-me="true"]):not([data-player-anchor="me"])');
      let bottomPlate =
        rail.querySelector('[data-player-anchor="me"]') || rail.querySelector('.wr-plate[data-me="true"]');

      if (plates.length > 1) {
        if (!topPlate) topPlate = plates.find((p) => p !== bottomPlate) || null;
        if (!bottomPlate) bottomPlate = [...plates].reverse().find((p) => p !== topPlate) || null;
      } else if (plates.length === 1 && !topPlate && !bottomPlate) {
        // Single unlabeled plate in left rail (e.g. multiplayer / spectate): classify by vertical half
        const railRect = rail.getBoundingClientRect();
        const pRect = plates[0].getBoundingClientRect();
        const isBottomHalf =
          railRect.height > 0 && pRect.top + pRect.height / 2 >= railRect.top + railRect.height / 2;
        if (isBottomHalf) bottomPlate = plates[0];
        else topPlate = plates[0];
      }

      // Never return the same plate for both top and bottom (Commander has only bottomPlate in left rail)
      if (topPlate && topPlate === bottomPlate) {
        topPlate = null;
      }
      return { topPlate, bottomPlate };
    }

    // Endstep Leaf-Tree layout: plates live inside dedicated .wr-leaf containers
    let topPlate =
      document.querySelector('.wr-leaf[data-leaf="plate:opponent"] .wr-plate') ||
      document.querySelector('.wr-leaf[data-leaf="plate:opponent"]') ||
      document.querySelector('[data-player-anchor="opp"]') ||
      document.querySelector('.wr-plate:not([data-me="true"]):not([data-player-anchor="me"])');
    let bottomPlate =
      document.querySelector('.wr-leaf[data-leaf="plate:viewer"] .wr-plate') ||
      document.querySelector('.wr-leaf[data-leaf="plate:viewer"]') ||
      document.querySelector('[data-player-anchor="me"]') ||
      document.querySelector('.wr-plate[data-me="true"]');

    if (topPlate && topPlate === bottomPlate) {
      topPlate = null;
    }
    return { topPlate, bottomPlate };
  }

  function getOpponentName() {
    const { topPlate } = getRailPlates();
    const el =
      document.querySelector('[data-player-anchor="opp"] .wr-player-nameplate') ||
      document.querySelector('[data-player-anchor="opp"] [title]') ||
      document.querySelector('.wr-leaf[data-leaf="plate:opponent"] .wr-player-nameplate') ||
      document.querySelector('.wr-plate:not([data-me="true"]):not([data-player-anchor="me"]) .wr-player-nameplate') ||
      topPlate?.querySelector('.wr-player-nameplate') ||
      topPlate?.querySelector('[title]');
    return (el?.textContent || '').trim();
  }

  function getSelfName() {
    const { bottomPlate } = getRailPlates();
    const el =
      document.querySelector('[data-player-anchor="me"] .wr-player-nameplate') ||
      document.querySelector('[data-player-anchor="me"] [title]') ||
      document.querySelector('.wr-leaf[data-leaf="plate:viewer"] .wr-player-nameplate') ||
      document.querySelector('.wr-plate[data-me="true"] .wr-player-nameplate') ||
      bottomPlate?.querySelector('.wr-player-nameplate') ||
      bottomPlate?.querySelector('[title]');
    return (el?.textContent || '').trim();
  }

  function getGraveyardButton(owner) {
    if (owner === 'opp') {
      const direct = querySafe(config.selectors.opponentGraveyardZone || 'button[data-zone-anchor="opp-graveyard"]');
      if (direct) return direct;
      const { topPlate } = getRailPlates();
      return (
        topPlate?.querySelector(
          'button[data-zone-anchor*="graveyard" i], button.wr-tally-cell[aria-label*="graveyard" i], button[aria-label*="graveyard" i]'
        ) || null
      );
    }
    const direct = querySafe(config.selectors.selfGraveyardZone || 'button[data-zone-anchor="my-graveyard"]');
    if (direct) return direct;
    const { bottomPlate } = getRailPlates();
    return (
      bottomPlate?.querySelector(
        'button[data-zone-anchor*="graveyard" i], button.wr-tally-cell[aria-label*="graveyard" i], button[aria-label*="graveyard" i]'
      ) || null
    );
  }

  function getAuthoritativeGyCount(owner) {
    const btn = getGraveyardButton(owner);
    if (!btn) return 0;
    const countNode = btn.querySelector('[data-zone-count], .wr-tally-n');
    const raw = countNode ? countNode.textContent : btn.getAttribute('aria-label') || btn.textContent || '0';
    const m = String(raw).match(/\d+/);
    return m ? parseInt(m[0], 10) : 0;
  }

  function hasCustomPrintingUrl(url) {
    return typeof url === 'string' && /[?&]set=/.test(url) && /[?&]cn=/.test(url);
  }

  function parseTypesFromText(rawText, layout) {
    const raw = String(rawText || '').trim();
    if (!raw) return [];
    // Under MTG rules (712.8a), in the graveyard only the front face of DFCs/MDFCs/Adventures exists,
    // whereas both halves of a Split card exist.
    const relevant = layout === 'split' ? raw : raw.split('//')[0];
    const lower = relevant.toLowerCase();
    const found = [];
    for (const t of DELIRIUM_CARD_TYPES) {
      const re =
        t === 'Kindred'
          ? /\b(?:kindred|tribal)\b/i
          : new RegExp(`\\b${t.toLowerCase()}\\b`, 'i');
      if (re.test(lower)) found.push(t);
    }
    return found;
  }

  function normalizeTypesList(typesArr, typeLine, cardName) {
    const set = new Set();
    if (Array.isArray(typesArr)) {
      for (const item of typesArr) {
        for (const parsed of parseTypesFromText(item, 'split')) {
          set.add(parsed);
        }
      }
    }
    if (typeLine) {
      for (const parsed of parseTypesFromText(typeLine)) {
        set.add(parsed);
      }
    }
    if (set.size === 0 && KNOWN_LANDS.has(String(cardName || '').toLowerCase())) {
      set.add('Land');
    }
    return DELIRIUM_CARD_TYPES.filter((t) => set.has(t));
  }

  function recordCardMeta(owner, name, imageUrl, typesArr, typeLine) {
    const cleanName = String(name || '').trim();
    if (!cleanName || cleanName === 'Hidden card') return;
    const key = cleanName.toLowerCase();
    const normTypes = normalizeTypesList(typesArr, typeLine, cleanName);

    const targets = owner === 'opp' || owner === 'self' ? [cardMetaCache[owner], cardMetaCache.any] : [cardMetaCache.any];
    for (const cache of targets) {
      const prev = cache.get(key);
      const nextImg =
        hasCustomPrintingUrl(imageUrl)
          ? imageUrl
          : prev && hasCustomPrintingUrl(prev.imageUrl)
          ? prev.imageUrl
          : imageUrl || prev?.imageUrl || '';
      const mergedTypeSet = new Set([...(prev?.types || []), ...normTypes]);
      const nextTypes = DELIRIUM_CARD_TYPES.filter((t) => mergedTypeSet.has(t));
      cache.set(key, {
        imageUrl: nextImg,
        types: nextTypes,
        typeLine: typeLine || prev?.typeLine || '',
      });
    }
  }

  function lookupCardMeta(owner, name) {
    const key = String(name || '').trim().toLowerCase();
    if (!key) return null;
    const ownerMeta = owner === 'opp' || owner === 'self' ? cardMetaCache[owner].get(key) : null;
    const anyMeta = cardMetaCache.any.get(key);
    const fetchedTypes = cardTypeFetchCache.get(key) || [];
    const imageUrl = hasCustomPrintingUrl(ownerMeta?.imageUrl)
      ? ownerMeta.imageUrl
      : hasCustomPrintingUrl(anyMeta?.imageUrl)
      ? anyMeta.imageUrl
      : ownerMeta?.imageUrl || anyMeta?.imageUrl || '';
    const mergedTypes = DELIRIUM_CARD_TYPES.filter(
      (t) =>
        (ownerMeta?.types && ownerMeta.types.includes(t)) ||
        (anyMeta?.types && anyMeta.types.includes(t)) ||
        fetchedTypes.includes(t)
    );
    return {
      imageUrl,
      types: mergedTypes,
      typeLine: ownerMeta?.typeLine || anyMeta?.typeLine || '',
    };
  }

  function enrichCard(owner, card) {
    const meta = lookupCardMeta(owner, card.name);
    const baseTypes = normalizeTypesList(card.types, card.typeLine, card.name);
    const mergedSet = new Set([...baseTypes, ...(meta?.types || [])]);
    const types = DELIRIUM_CARD_TYPES.filter((t) => mergedSet.has(t));
    const imageUrl = hasCustomPrintingUrl(card.imageUrl)
      ? card.imageUrl
      : meta?.imageUrl || card.imageUrl || toCardImageUrl(card.name);
    return {
      ...card,
      types,
      typeLine: card.typeLine || meta?.typeLine || types.join(' '),
      imageUrl,
    };
  }

  function harvestDomCardArt() {
    const imgs = document.querySelectorAll('img[data-testid="card-img"], img[src*="/api/cards/image"]');
    imgs.forEach((img) => {
      if (img.closest('#upkeep-graveyards-dock, #upkeep-card-zoom')) return;
      const src = img.getAttribute('src') || '';
      if (!src || !src.includes('/api/cards/image')) return;
      let name = (img.getAttribute('alt') || '').trim();
      if (!name) {
        try {
          const u = new URL(src, window.location.origin);
          name = (u.searchParams.get('name') || '').trim();
        } catch (_) {}
      }
      if (!name || name.startsWith('{') || name === 'Hidden card') return;
      const inOpp = Boolean(img.closest('[data-half="opp"], [data-board-view="other"]'));
      const inSelf = Boolean(
        img.closest('[data-half="self"], [data-half="me"], [data-board-view="own"], [data-zone="hand"], .wr-hand-card')
      );
      const owner = inOpp ? 'opp' : inSelf ? 'self' : 'any';
      recordCardMeta(owner, name, src, [], '');
    });
  }

  function requestMissingCardTypes(cards) {
    for (const card of cards) {
      if (Array.isArray(card.types) && card.types.length > 0) continue;
      const key = String(card.name || '').trim().toLowerCase();
      if (!key || cardTypeFetchCache.has(key) || cardTypeFetchInFlight.has(key)) continue;
      cardTypeFetchInFlight.add(key);
      fetch(`/api/cards?name=${encodeURIComponent(card.name)}`, { credentials: 'same-origin' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const parsed = data ? parseTypesFromText(data.typeLine || data.type_line || '', data.layout) : [];
          cardTypeFetchCache.set(key, parsed);
          if (parsed.length > 0) {
            recordCardMeta('any', card.name, '', parsed, data.typeLine || '');
            scheduleSync();
          }
        })
        .catch(() => {
          cardTypeFetchCache.set(key, []);
        })
        .finally(() => {
          cardTypeFetchInFlight.delete(key);
        });
    }
  }

  function computeDeliriumSummary(cards) {
    const countsByType = {};
    for (const card of cards) {
      const types = Array.isArray(card.types) && card.types.length > 0
        ? card.types
        : normalizeTypesList([], card.typeLine, card.name);
      const seenForCard = new Set();
      for (const t of types) {
        if (DELIRIUM_SHORT[t] && !seenForCard.has(t)) {
          seenForCard.add(t);
          countsByType[t] = (countsByType[t] || 0) + 1;
        }
      }
    }
    const list = DELIRIUM_CARD_TYPES.filter((t) => (countsByType[t] || 0) > 0);
    return {
      count: list.length,
      types: list,
      countsByType,
      active: list.length >= 4,
    };
  }

  function setStatusNotice(owner, msg, durationMs = 2600) {
    const bucket = gyState[owner];
    if (!bucket) return;
    bucket.statusNotice = msg;
    if (bucket.statusNoticeTimer) clearTimeout(bucket.statusNoticeTimer);
    bucket.statusNoticeTimer = window.setTimeout(() => {
      bucket.statusNotice = '';
      renderGraveyardsDock();
    }, durationMs);
    renderGraveyardsDock();
  }

  // ==========================================================================
  // PERSISTENT STORAGE HELPER (local primary + sync mirror for Firefox/Chrome)
  // ==========================================================================
  function sanitizeHex(value, fallback) {
    const raw = String(value || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(raw)) {
      const [, a, b, c] = raw;
      return `#${a}${a}${b}${b}${c}${c}`.toLowerCase();
    }
    return fallback;
  }

  function computeContrastInk(hex) {
    const clean = sanitizeHex(hex, '#c9a45c').slice(1);
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    return luminance > 155 ? '#0b0e14' : '#ffffff';
  }

  function mergeWindowPersistence(savedWp) {
    const wp = savedWp && typeof savedWp === 'object' ? savedWp : {};
    const mergedZones = {};
    for (const [zoneId, defRule] of Object.entries(DEFAULT_WINDOW_ZONES)) {
      const savedRule = wp.zones && typeof wp.zones[zoneId] === 'object' ? wp.zones[zoneId] : {};
      mergedZones[zoneId] = {
        persistPosition:
          typeof savedRule.persistPosition === 'boolean' ? savedRule.persistPosition : defRule.persistPosition,
        persistSize:
          typeof savedRule.persistSize === 'boolean' ? savedRule.persistSize : defRule.persistSize,
        persistState:
          typeof savedRule.persistState === 'boolean' ? savedRule.persistState : defRule.persistState,
      };
    }
    const autoSwitchScope =
      wp.autoSwitchScope === 'format' || wp.autoSwitchScope === 'deck' ? wp.autoSwitchScope : 'manual';
    const activeProfileId =
      typeof wp.activeProfileId === 'string' && wp.activeProfileId.trim() ? wp.activeProfileId.trim() : 'default';
    return {
      enabled: wp.enabled !== false,
      autoSwitchScope,
      activeProfileId,
      zones: mergedZones,
    };
  }

  const LEGACY_DEFAULT_SELECTORS = {
    gameRoot: '[data-testid="game-root"], .wr-game-grid',
    logsPanel: '[data-gamelog-panel], [data-zone="gamelog-display"]',
    logsToggleButton:
      'button[aria-label*="open game log" i], button[aria-label*="game log" i]:not([aria-label*="close" i]), button[title*="game log" i]',
    opponentGraveyardZone: 'button[data-zone-anchor="opp-graveyard"]',
    selfGraveyardZone: 'button[data-zone-anchor="my-graveyard"]',
    opponentLibrary: '[data-player-anchor="opp"] [title="Library (deck) size"] [data-zone-count]',
    opponentHand: '[data-zone-anchor="opp-hand"] [data-zone-count]',
    opponentExile: 'button[data-zone-anchor="opp-exile"] [data-zone-count]',
    selfLibrary: 'button[data-zone-anchor="my-library"] [data-zone-count]',
    selfHand: '[data-player-anchor="me"] [title="Hand size"] .font-mono',
    selfExile: 'button[data-zone-anchor="my-exile"] [data-zone-count]',
  };

  function mergeSelectors(savedSelectors) {
    const merged = { ...DEFAULT_CONFIG.selectors };
    if (!savedSelectors || typeof savedSelectors !== 'object') return merged;
    for (const [key, val] of Object.entries(savedSelectors)) {
      if (typeof val !== 'string' || !val.trim()) continue;
      if (LEGACY_DEFAULT_SELECTORS[key] && val.trim() === LEGACY_DEFAULT_SELECTORS[key]) {
        continue;
      }
      merged[key] = val;
    }
    return merged;
  }

  function mergeConfig(saved) {
    if (!saved || typeof saved !== 'object') return structuredClone(DEFAULT_CONFIG);
    const cbMode = Object.prototype.hasOwnProperty.call(COLOR_PRESETS, saved.colorblindMode)
      ? saved.colorblindMode
      : 'none';
    const basePalette = COLOR_PRESETS[cbMode] || COLOR_PRESETS.none;
    const savedColors = saved.colors && typeof saved.colors === 'object' ? saved.colors : {};
    const mergedColors = {};
    Object.keys(COLOR_PRESETS.none).forEach((key) => {
      mergedColors[key] = sanitizeHex(savedColors[key], basePalette[key]);
    });
    return {
      ...DEFAULT_CONFIG,
      ...saved,
      timelinePosition: saved.timelinePosition === 'above-hand' ? 'above-hand' : 'midline',
      colorblindMode: cbMode,
      theme: saved.theme === 'endstep' ? 'endstep' : 'upkeep',
      battlefieldStyle: saved.battlefieldStyle === 'gradient' ? 'gradient' : 'solid',
      battlefieldTexture: saved.battlefieldTexture !== false,
      hidePermanentAbilityGlow: Boolean(saved.hidePermanentAbilityGlow),
      reduceUiGlow: saved.reduceUiGlow !== false,
      graveyardLayout: GRAVEYARD_LAYOUTS.includes(saved.graveyardLayout) ? saved.graveyardLayout : 'stacked',
      slimRightRail: saved.slimRightRail === true,
      graveyardAutoScroll: saved.graveyardAutoScroll === true,
      graveyardGroupDuplicates: Boolean(saved.graveyardGroupDuplicates),
      perPlayerTurnCounter: saved.perPlayerTurnCounter !== false,
      textOnlyLogReveals: Boolean(saved.textOnlyLogReveals),
      swapGraveyardAndLog: Boolean(saved.swapGraveyardAndLog),
      priorityHighlight: PRIORITY_HIGHLIGHT_MODES.includes(saved.priorityHighlight)
        ? saved.priorityHighlight
        : 'panel',
      priorityPhaseBar: Boolean(saved.priorityPhaseBar),
      floatingPriorityHud: Boolean(saved.floatingPriorityHud),
      colors: mergedColors,
      windowPersistence: mergeWindowPersistence(saved.windowPersistence),
      shortcuts: mergeShortcuts(saved.shortcuts),
      selectors: mergeSelectors(saved.selectors),
    };
  }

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
    const out = { ...DEFAULT_CONFIG.shortcuts };
    if (!raw || typeof raw !== 'object') return out;
    ['toggleTheme', 'toggleGraveyard', 'toggleLogs'].forEach((k) => {
      if (typeof raw[k] === 'string') {
        const trimmed = raw[k].trim();
        out[k] = trimmed === '' ? '' : normalizeShortcutBinding(trimmed) || DEFAULT_CONFIG.shortcuts[k];
      }
    });
    return out;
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
    if (!profiles.default) {
      profiles.default = base.profiles.default;
    }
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

  function isWindowPersistenceActive() {
    return Boolean(config.enabled && config.windowPersistence?.enabled);
  }

  function resolveActiveProfileId() {
    const wp = config.windowPersistence || DEFAULT_WINDOW_PERSISTENCE;
    const profiles = layoutsStore.profiles || {};
    const list = Object.values(profiles);

    if (wp.autoSwitchScope === 'deck' && liveMatchContext.deckKey) {
      const needle = liveMatchContext.deckKey.toLowerCase();
      const exactDeck = list.find(
        (p) => p.scope === 'deck' && p.matchKey && p.matchKey.toLowerCase() === needle
      );
      if (exactDeck) return exactDeck.id;
      const partialDeck = list.find(
        (p) =>
          p.scope === 'deck' &&
          p.matchKey &&
          (needle.includes(p.matchKey.toLowerCase()) || p.matchKey.toLowerCase().includes(needle))
      );
      if (partialDeck) return partialDeck.id;
    }

    if ((wp.autoSwitchScope === 'format' || wp.autoSwitchScope === 'deck') && liveMatchContext.format) {
      const fmtNeedle = liveMatchContext.format.toLowerCase();
      const fmtMatch = list.find(
        (p) => p.scope === 'format' && p.matchKey && p.matchKey.toLowerCase() === fmtNeedle
      );
      if (fmtMatch) return fmtMatch.id;
    }

    if (wp.activeProfileId && profiles[wp.activeProfileId]) {
      return wp.activeProfileId;
    }
    return 'default';
  }

  function getActiveLayoutProfile() {
    resolvedProfileId = resolveActiveProfileId();
    if (!layoutsStore.profiles[resolvedProfileId]) {
      layoutsStore.profiles.default = createDefaultLayoutsStore().profiles.default;
      resolvedProfileId = 'default';
    }
    return layoutsStore.profiles[resolvedProfileId];
  }

  function mirrorWindowLayoutsToPageLocalStorage() {
    try {
      resolvedProfileId = resolveActiveProfileId();
      window.localStorage.setItem(LAYOUTS_STORAGE_KEY, JSON.stringify(layoutsStore));
      window.localStorage.setItem(
        WP_RULES_LS_KEY,
        JSON.stringify({
          enabled: isWindowPersistenceActive(),
          activeProfileId: config.windowPersistence?.activeProfileId || 'default',
          resolvedProfileId,
          autoSwitchScope: config.windowPersistence?.autoSwitchScope || 'manual',
          zones: config.windowPersistence?.zones || DEFAULT_WINDOW_ZONES,
        })
      );
    } catch (_) {}
  }

  function schedulePersistLayoutsStore() {
    mirrorWindowLayoutsToPageLocalStorage();
    if (layoutsSaveTimer) window.clearTimeout(layoutsSaveTimer);
    layoutsSaveTimer = window.setTimeout(() => {
      layoutsSaveTimer = null;
      try {
        extApi?.storage?.local?.set?.({ [LAYOUTS_STORAGE_KEY]: layoutsStore });
      } catch (_) {}
    }, 180);
  }

  function buildSessionEntriesForProfile(profile) {
    const entries = {};
    if (!isWindowPersistenceActive() || !profile) return entries;
    const zonesCfg = config.windowPersistence?.zones || DEFAULT_WINDOW_ZONES;

    for (const [zoneId, meta] of Object.entries(WINDOW_ZONE_META)) {
      const rule = zonesCfg[zoneId];
      const saved = profile.windows?.[zoneId];
      if (!rule || !saved) continue;
      if (!rule.persistPosition && !rule.persistSize) continue;
      if (!saved.position && !saved.size) continue;
      entries[meta.sessionKey] = {
        position: saved.position || { x: 16, y: 64 },
        size: saved.size || { width: 320, height: 280 },
        userPlaced: Boolean(rule.persistPosition && saved.position),
        userSized: Boolean(rule.persistSize && saved.size && saved.userSized !== false),
      };
    }

    for (const [rawKey, saved] of Object.entries(profile.rawKeys || {})) {
      if (!saved || !saved.position || !saved.size) continue;
      entries[rawKey] = {
        position: saved.position,
        size: saved.size,
        userPlaced: true,
        userSized: saved.userSized !== false,
      };
    }
    return entries;
  }

  function postHydrateSessionStorage(profile) {
    if (!isWindowPersistenceActive()) return;
    const target = profile || getActiveLayoutProfile();
    const entries = buildSessionEntriesForProfile(target);
    if (Object.keys(entries).length === 0) return;
    window.postMessage(
      {
        source: 'upkeep-hydrator',
        kind: 'apply-session-geometry',
        entries,
      },
      window.location.origin
    );
  }

  function recordWindowGeometry(sessionKey, zoneId, geometry) {
    if (!isWindowPersistenceActive() || !geometry) return;
    const profile = getActiveLayoutProfile();
    const zonesCfg = config.windowPersistence?.zones || DEFAULT_WINDOW_ZONES;
    const rule = zoneId ? zonesCfg[zoneId] : zonesCfg.oppGraveyard;
    if (!rule || (!rule.persistPosition && !rule.persistSize)) return;

    const now = Date.now();
    if (zoneId && WINDOW_ZONE_META[zoneId]) {
      const prev = profile.windows[zoneId] || {};
      const nextEntry = { ...prev, updatedAt: now };
      if (rule.persistPosition && geometry.position) {
        nextEntry.position = {
          x: Math.round(Number(geometry.position.x) || 0),
          y: Math.round(Number(geometry.position.y) || 0),
        };
        nextEntry.userPlaced = true;
      }
      if (rule.persistSize && geometry.size) {
        nextEntry.size = {
          width: Math.round(Number(geometry.size.width) || 0),
          height: Math.round(Number(geometry.size.height) || 0),
        };
        nextEntry.userSized = Boolean(geometry.userSized);
      }
      profile.windows[zoneId] = nextEntry;
    }

    if (sessionKey && (!zoneId || WINDOW_ZONE_META[zoneId]?.sessionKey !== sessionKey)) {
      profile.rawKeys = profile.rawKeys || {};
      profile.rawKeys[sessionKey] = {
        position: geometry.position,
        size: geometry.size,
        userPlaced: Boolean(geometry.userPlaced),
        userSized: Boolean(geometry.userSized),
        updatedAt: now,
      };
    }

    profile.updatedAt = now;
    schedulePersistLayoutsStore();
  }

  function recordWindowState(zoneId, nextState) {
    if (!isWindowPersistenceActive()) return;
    const rule = config.windowPersistence?.zones?.[zoneId];
    if (!rule || !rule.persistState) return;
    const profile = getActiveLayoutProfile();
    const prev = profile.windows[zoneId] || {};
    if (prev.state === nextState) return;
    const now = Date.now();
    profile.windows[zoneId] = {
      ...prev,
      state: nextState,
      updatedAt: now,
    };
    profile.updatedAt = now;
    schedulePersistLayoutsStore();
  }

  function queuePersistedPopoutsForMatch() {
    pendingAutoPopouts.clear();
    prevOpenPopouts.clear();
    if (!isWindowPersistenceActive() || !isGameRoute()) return;

    const profile = getActiveLayoutProfile();
    const zonesCfg = config.windowPersistence?.zones || DEFAULT_WINDOW_ZONES;

    // Restore Game Log state (docked / floating / closed)
    const logRule = zonesCfg.gamelog;
    const savedLogState = profile.windows?.gamelog?.state;
    if (logRule?.persistState && savedLogState) {
      if (savedLogState === 'closed') {
        userClosedLog = true;
        userUndockedLog = false;
      } else if (savedLogState === 'floating') {
        userClosedLog = false;
        userUndockedLog = true;
      } else if (savedLogState === 'docked') {
        userClosedLog = false;
        userUndockedLog = false;
      }
    }

    // Queue native zone pop-outs (graveyard, exile, library) that were popped out
    for (const zoneId of POPOUT_ZONE_IDS) {
      const rule = zonesCfg[zoneId];
      if (!rule?.persistState) continue;
      if (profile.windows?.[zoneId]?.state === 'popped') {
        pendingAutoPopouts.add(zoneId);
      }
    }

    postHydrateSessionStorage(profile);
  }

  function findPopoutElement(zoneId) {
    const meta = WINDOW_ZONE_META[zoneId];
    if (!meta?.popoutSelector) return null;
    return querySafe(meta.popoutSelector);
  }

  function findZoneButtonForPopout(zoneId) {
    if (zoneId === 'myGraveyard') return getGraveyardButton('self');
    if (zoneId === 'oppGraveyard') return getGraveyardButton('opp');
    const meta = WINDOW_ZONE_META[zoneId];
    return meta?.buttonSelector ? querySafe(meta.buttonSelector) : null;
  }

  function trackOpenPopoutStates() {
    if (!isWindowPersistenceActive() || !isGameRoute() || popoutInFlight) return;
    const zonesCfg = config.windowPersistence?.zones || DEFAULT_WINDOW_ZONES;

    for (const zoneId of POPOUT_ZONE_IDS) {
      const el = findPopoutElement(zoneId);
      const isOpen = Boolean(el);
      const wasOpen = prevOpenPopouts.has(zoneId);

      if (isOpen && !wasOpen) {
        prevOpenPopouts.add(zoneId);
        pendingAutoPopouts.delete(zoneId);
        if (zonesCfg[zoneId]?.persistState) {
          recordWindowState(zoneId, 'popped');
        }
        // Snapshot initial rect if no saved geometry exists yet
        const profile = getActiveLayoutProfile();
        if (!profile.windows?.[zoneId]?.position) {
          const rect = el.getBoundingClientRect();
          if (rect.width > 80 && rect.height > 80) {
            recordWindowGeometry(WINDOW_ZONE_META[zoneId].sessionKey, zoneId, {
              position: { x: Math.round(rect.left), y: Math.round(rect.top) },
              size: { width: Math.round(rect.width), height: Math.round(rect.height) },
              userPlaced: true,
              userSized: false,
            });
          }
        }
      } else if (!isOpen && wasOpen) {
        prevOpenPopouts.delete(zoneId);
        if (zonesCfg[zoneId]?.persistState) {
          recordWindowState(zoneId, 'closed');
        }
      }
    }
  }

  async function silentlyPopOutZone(zoneId) {
    if (popoutInFlight || peekInFlight || isBlockingModalOpen()) return false;
    if (findPopoutElement(zoneId)) {
      pendingAutoPopouts.delete(zoneId);
      prevOpenPopouts.add(zoneId);
      return true;
    }

    const btn = findZoneButtonForPopout(zoneId);
    if (!btn || btn.disabled) return false;

    const preExistingDialogs = new Set(findOpenZoneDialogs());
    if (preExistingDialogs.size > 0) return false;

    // Make sure sessionStorage has the exact saved geometry right before Endstep mounts the popout
    postHydrateSessionStorage(getActiveLayoutProfile());

    popoutInFlight = true;
    document.documentElement.dataset.upkeepPeekingGy = 'true';

    let openedDialog = null;
    let popped = false;

    try {
      btn.click();

      const deadline = Date.now() + 480;
      while (Date.now() < deadline) {
        await new Promise((r) => window.setTimeout(r, 35));
        const newDialogs = findOpenZoneDialogs().filter((d) => !preExistingDialogs.has(d));
        for (const dlg of newDialogs) {
          openedDialog = dlg;
          const popBtn =
            dlg.querySelector('button[title*="Detach this zone" i]') ||
            Array.from(dlg.querySelectorAll('button')).find((b) =>
              /^\s*pop\s*out\s*$/i.test((b.textContent || '').trim())
            );
          if (popBtn && !popBtn.disabled) {
            popBtn.click();
            popped = true;
            break;
          }
        }
        if (popped) break;
      }

      if (!popped && openedDialog) {
        closeDialogElement(openedDialog);
      }
      await new Promise((r) => window.setTimeout(r, 55));
    } finally {
      delete document.documentElement.dataset.upkeepPeekingGy;
      popoutInFlight = false;
    }

    pendingAutoPopouts.delete(zoneId);
    if (popped || findPopoutElement(zoneId)) {
      prevOpenPopouts.add(zoneId);
    }
    return popped;
  }

  function processPendingAutoPopouts() {
    if (pendingAutoPopouts.size === 0) return;
    if (!isWindowPersistenceActive() || !isGameRoute()) return;
    if (popoutInFlight || peekInFlight || isBlockingModalOpen()) return;
    if (Date.now() - matchStartedAt < 450) return;

    for (const zoneId of Array.from(pendingAutoPopouts)) {
      if (findPopoutElement(zoneId)) {
        pendingAutoPopouts.delete(zoneId);
        prevOpenPopouts.add(zoneId);
        continue;
      }
      const btn = findZoneButtonForPopout(zoneId);
      if (btn && !btn.disabled) {
        silentlyPopOutZone(zoneId).then(() => {
          if (pendingAutoPopouts.size > 0) {
            window.setTimeout(scheduleSync, 140);
          }
        });
        return;
      }
    }
  }

  async function saveConfigToStorage(nextConfig) {
    try {
      await extApi?.storage?.local?.set?.({ [STORAGE_KEY]: nextConfig });
    } catch (_) {}
    try {
      await extApi?.storage?.sync?.set?.({ [STORAGE_KEY]: nextConfig });
    } catch (_) {}
  }

  // ==========================================================================
  // LAYER 1: Live WebSocket / Fetch Passive State Listener (from ws-spy.js)
  // ==========================================================================
  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return;
    const data = event.data;
    if (!data || data.source !== 'upkeep-state') return;

    if (data.kind === 'panel-geometry') {
      recordWindowGeometry(data.key, data.zoneId, data.geometry);
      return;
    }

    if (data.kind === 'match-context') {
      const nextCtx = {
        format: String(data.format || '').trim(),
        deckKey: String(data.deckKey || '').trim(),
        deckLabel: String(data.deckLabel || '').trim(),
      };
      const prevResolved = resolvedProfileId;
      liveMatchContext = nextCtx;
      layoutsStore.lastMatchContext = nextCtx;
      const nextResolved = resolveActiveProfileId();
      schedulePersistLayoutsStore();
      if (nextResolved !== prevResolved) {
        queuePersistedPopoutsForMatch();
        scheduleSync();
      }
      return;
    }

    if (data.kind !== 'graveyards') return;
    if (!Array.isArray(data.players) || data.players.length === 0) return;

    const oppName = getOpponentName().toLowerCase();
    const selfName = getSelfName().toLowerCase();

    let oppPlayer = data.players.find((p) => p.isOpponent);
    let selfPlayer = data.players.find((p) => p.isSelf);

    if (!oppPlayer && oppName) {
      oppPlayer = data.players.find((p) => String(p.name || '').toLowerCase() === oppName);
    }
    if (!selfPlayer && selfName) {
      selfPlayer = data.players.find((p) => String(p.name || '').toLowerCase() === selfName);
    }
    if (!oppPlayer && selfPlayer) {
      oppPlayer = data.players.find((p) => p !== selfPlayer);
    }
    if (!selfPlayer && oppPlayer) {
      selfPlayer = data.players.find((p) => p !== oppPlayer);
    }
    if (!oppPlayer && data.players.length === 1 && !data.players[0].isSelf) {
      oppPlayer = data.players[0];
    }

    if (Array.isArray(data.stackCatalog)) {
      data.stackCatalog.forEach((c) => {
        if (c && c.name) recordCardMeta('any', c.name, c.imageUrl || '', c.types || [], c.typeLine || '');
      });
    }

    let updated = false;

    if (Array.isArray(data.playableIds)) {
      playableCardIds = new Set(data.playableIds.map((id) => String(id)));
      updated = true;
    }
    if (Array.isArray(data.selectableIds)) {
      selectableCardIds = new Set(data.selectableIds.map((id) => String(id)));
      updated = true;
    }

    if (data.turnInfo && typeof data.turnInfo === 'object') {
      const tNum = Number(data.turnInfo.turnNumber);
      const pCount = Number(data.turnInfo.playerCount);
      if (Number.isFinite(pCount) && pCount >= 2) {
        wsPlayerCount = Math.round(pCount);
      }
      if (Number.isFinite(tNum) && tNum >= 1 && data.turnInfo.activeOwner) {
        const rounded = Math.round(tNum);
        if (rounded === 1 && wsTurnHistory.size > 1) {
          wsTurnHistory.clear();
        }
        wsTurnHistory.set(rounded, String(data.turnInfo.activeOwner));
        updated = true;
      }
    }

    if (oppPlayer) {
      if (Array.isArray(oppPlayer.catalog)) {
        oppPlayer.catalog.forEach((c) => {
          if (c && c.name) recordCardMeta('opp', c.name, c.imageUrl || '', c.types || [], c.typeLine || '');
        });
      }
      if (Array.isArray(oppPlayer.graveyard)) {
        gyState.opp.wsCards = oppPlayer.graveyard.map((c) => {
          const types = normalizeTypesList(c.types, c.typeLine, c.name);
          const imageUrl = c.imageUrl || toCardImageUrl(c.name);
          recordCardMeta('opp', c.name, imageUrl, types, c.typeLine || '');
          return {
            id: c.id != null ? String(c.id) : '',
            name: c.name,
            types,
            typeLine: c.typeLine || types.join(' '),
            manaCost: c.manaCost || '',
            imageUrl,
            source: 'ws',
          };
        });
        updated = true;
      }
    }

    if (selfPlayer) {
      if (Array.isArray(selfPlayer.catalog)) {
        selfPlayer.catalog.forEach((c) => {
          if (c && c.name) recordCardMeta('self', c.name, c.imageUrl || '', c.types || [], c.typeLine || '');
        });
      }
      if (Array.isArray(selfPlayer.graveyard)) {
        gyState.self.wsCards = selfPlayer.graveyard.map((c) => {
          const types = normalizeTypesList(c.types, c.typeLine, c.name);
          const imageUrl = c.imageUrl || toCardImageUrl(c.name);
          recordCardMeta('self', c.name, imageUrl, types, c.typeLine || '');
          return {
            id: c.id != null ? String(c.id) : '',
            name: c.name,
            types,
            typeLine: c.typeLine || types.join(' '),
            manaCost: c.manaCost || '',
            imageUrl,
            source: 'ws',
          };
        });
        updated = true;
      }
    }

    if (updated) scheduleSync();
  });

  // ==========================================================================
  // LAYER 2: Native Graveyard Dialog Scraper + Serialized Silent Auto-Peek
  // ==========================================================================
  function findOpenZoneDialogs() {
    const dialogs = Array.from(
      document.querySelectorAll(
        '[role="dialog"]:not([data-zone="decision-surface"]), [data-radix-popper-content-wrapper], [data-zone*="graveyard" i]:not([data-zone^="zone-popout-"])'
      )
    );
    return dialogs.filter((el) => {
      if (el.id === 'upkeep-graveyards-dock') return false;
      if (el.closest('#upkeep-graveyards-dock')) return false;
      if (el.matches('[data-zone^="zone-popout-"]') || el.closest('[data-zone^="zone-popout-"]')) return false;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      return true;
    });
  }

  function extractCardsFromDialog(dialog) {
    const cards = [];
    const imgs = dialog.querySelectorAll('img[data-testid="card-img"], img[src*="/api/cards/image"], img[alt]');
    imgs.forEach((img) => {
      const alt = (img.getAttribute('alt') || '').trim();
      const src = img.getAttribute('src') || '';
      let name = alt;
      if (!name && src.includes('name=')) {
        try {
          const u = new URL(src, window.location.origin);
          name = u.searchParams.get('name') || '';
        } catch (_) {}
      }
      if (!name || name.startsWith('{')) return;
      const tile = img.closest('[data-card-id], [data-object-id], [data-id], [aria-label]');
      const cardId = (
        tile?.getAttribute('data-card-id') ||
        tile?.getAttribute('data-object-id') ||
        tile?.getAttribute('data-id') ||
        ''
      ).trim();
      const label = (tile?.getAttribute('aria-label') || '').trim();
      cards.push({
        id: cardId,
        name: name || label,
        typeLine: '',
        manaCost: '',
        imageUrl: src || toCardImageUrl(name),
        source: 'dialog',
      });
    });

    if (cards.length === 0) {
      const tiles = dialog.querySelectorAll('[data-card-name], [data-card-id][aria-label]');
      tiles.forEach((tile) => {
        const name = (tile.getAttribute('data-card-name') || tile.getAttribute('aria-label') || '').trim();
        if (!name) return;
        const cardId = (
          tile.getAttribute('data-card-id') ||
          tile.getAttribute('data-object-id') ||
          tile.getAttribute('data-id') ||
          ''
        ).trim();
        cards.push({
          id: cardId,
          name,
          typeLine: '',
          manaCost: '',
          imageUrl: toCardImageUrl(name),
          source: 'dialog',
        });
      });
    }
    return cards;
  }

  function classifyGraveyardDialogOwner(dialog) {
    const text = (
      (dialog.getAttribute('aria-label') || '') +
      ' ' +
      (dialog.querySelector('h1, h2, h3, [role="heading"]')?.textContent || '')
    ).toLowerCase();
    if (!text.includes('graveyard')) return null;

    const oppName = getOpponentName().toLowerCase();
    const selfName = getSelfName().toLowerCase();

    if (oppName && text.includes(oppName)) return 'opp';
    if (text.includes('opponent') || /\bopp\b/.test(text)) return 'opp';
    if (selfName && text.includes(selfName)) return 'self';
    if (/\byour\b|\bmy\b/.test(text)) return 'self';
    return null;
  }

  function passiveScanOpenDialogs() {
    if (peekInFlight) return;
    const dialogs = findOpenZoneDialogs();
    for (const dlg of dialogs) {
      const owner = classifyGraveyardDialogOwner(dlg);
      if (!owner) continue;
      const found = extractCardsFromDialog(dlg);
      if (found.length > 0) {
        found.forEach((c) => recordCardMeta(owner, c.name, c.imageUrl, c.types || [], c.typeLine || ''));
        gyState[owner].peekCards = found;
        gyState[owner].peekCountAtCapture = getAuthoritativeGyCount(owner);
      }
    }
  }

  const GRAVEYARD_LAYOUTS = ['stacked', 'compact2', 'grid'];
  const GRAVEYARD_LAYOUT_ICONS = { stacked: '☰', compact2: '☷', grid: '⊞' };
  const PRIORITY_HIGHLIGHT_MODES = ['frame', 'panel', 'board', 'panel-board', 'half', 'half-panel', 'off'];

  const SIDEBOARD_SELECTOR = '[data-testid="sideboard-view"], [data-testid="sideboard-loading"], .es-sb';

  function isBlockingModalOpen() {
    return Boolean(
      document.querySelector(`${SIDEBOARD_SELECTOR}, .es-dlg-scrim, [role="dialog"][aria-modal="true"]`)
    );
  }

  function closeDialogElement(dialog) {
    if (dialog) {
      let closeBtn = dialog.querySelector(
        'button[aria-label*="close" i], button[title*="close" i], [data-testid*="close" i]'
      );
      if (!closeBtn) {
        const btns = Array.from(dialog.querySelectorAll('button'));
        closeBtn =
          btns.find((b) => {
            const txt = (b.textContent || '').trim().toLowerCase();
            return txt === 'close' || txt === '×' || txt === '✕';
          }) || null;
      }
      if (closeBtn) {
        closeBtn.click();
        return;
      }
    } else if (isBlockingModalOpen()) {
      // Never dispatch synthetic Escape when a non-graveyard modal (e.g. Sideboarding) is open
      return;
    }
    const escDown = new KeyboardEvent('keydown', {
      key: 'Escape',
      code: 'Escape',
      keyCode: 27,
      bubbles: true,
      cancelable: true,
    });
    (document.activeElement || document.body).dispatchEvent(escDown);
    document.dispatchEvent(escDown);
  }

  async function peekGraveyard(owner, { force = false } = {}) {
    if (peekInFlight) return false;
    const bucket = gyState[owner];
    if (!bucket) return false;

    const count = getAuthoritativeGyCount(owner);
    if (count === 0) {
      bucket.peekCards = [];
      bucket.peekCountAtCapture = 0;
      if (force) setStatusNotice(owner, 'Graveyard is empty');
      renderGraveyardsDock();
      return true;
    }

    const gyBtn = getGraveyardButton(owner);
    if (!gyBtn || gyBtn.disabled) {
      if (force) setStatusNotice(owner, 'Reading from game log');
      renderGraveyardsDock();
      return false;
    }

    const preExistingDialogs = new Set(findOpenZoneDialogs());
    // Live Endstep puts role="dialog" on normal left-rail decisions too — only defer auto-sync for
    // floating modal decision dialogs outside the left rail or complex/input prompts.
    const hasOpenModalDecision =
      Array.from(document.querySelectorAll('[role="dialog"][data-zone="decision-surface"]')).some(
        (el) => !el.closest('aside.wr-rail-left, .wr-leaf[data-leaf="decision"]')
      ) || Boolean(document.querySelector('[data-zone="decision-surface"][data-upkeep-complex-decision="true"]'));
    if (!force && (preExistingDialogs.size > 0 || hasOpenModalDecision || isBlockingModalOpen())) {
      return false;
    }

    peekInFlight = true;
    bucket.lastAutoPeekCount = count;
    bucket.lastAutoPeekTs = Date.now();
    document.documentElement.dataset.upkeepPeekingGy = 'true';

    let captured = [];
    let openedDialog = null;

    try {
      gyBtn.click();

      const deadline = Date.now() + 480;
      while (Date.now() < deadline) {
        await new Promise((r) => window.setTimeout(r, 45));
        const currentDialogs = findOpenZoneDialogs().filter((d) => !preExistingDialogs.has(d));
        for (const dlg of currentDialogs) {
          const cards = extractCardsFromDialog(dlg);
          if (cards.length > 0) {
            openedDialog = dlg;
            captured = cards;
            break;
          }
          if (!openedDialog) openedDialog = dlg;
        }
        if (captured.length >= count) break;
      }

      if (captured.length > 0) {
        captured.forEach((c) => recordCardMeta(owner, c.name, c.imageUrl, c.types || [], c.typeLine || ''));
        bucket.peekCards = captured;
        bucket.peekCountAtCapture = count;
      }
    } finally {
      closeDialogElement(openedDialog);
      await new Promise((r) => window.setTimeout(r, 60));
      delete document.documentElement.dataset.upkeepPeekingGy;
      peekInFlight = false;
    }

    if (force) {
      const effective = getEffectiveGraveyard(owner).cards.length;
      setStatusNotice(
        owner,
        effective > 0 ? `Synced · ${effective} card${effective > 1 ? 's' : ''}` : 'Sync complete'
      );
    } else {
      renderGraveyardsDock();
    }
    return captured.length > 0;
  }

  // ==========================================================================
  // DIRECT GRAVEYARD CAST / ACTIVATE / RIGHT-CLICK FORWARDING (#10)
  // Forwards clicks on Upkeep's docked graveyard cards directly onto Endstep's
  // native card component so Flashback, Escape, Unearth, activated abilities,
  // and graveyard targeting work directly without manual expansion.
  // ==========================================================================
  function findOpenNativeGraveyardContainer(owner) {
    const popoutSelector =
      owner === 'self'
        ? '[data-zone="zone-popout-me:graveyard-display"], .wr-zone-panel[data-zone*="me:graveyard" i]'
        : '[data-zone="zone-popout-opp:graveyard-display"], .wr-zone-panel[data-zone*="opp:graveyard" i]';
    const popout = querySafe(popoutSelector);
    if (popout) {
      const st = window.getComputedStyle(popout);
      if (st.display !== 'none' && st.visibility !== 'hidden') {
        return { container: popout, isPopout: true };
      }
    }
    const dialogs = findOpenZoneDialogs();
    for (const dlg of dialogs) {
      if (classifyGraveyardDialogOwner(dlg) === owner) {
        return { container: dlg, isPopout: false };
      }
    }
    return null;
  }

  function resolveCardTileWrapper(img, container) {
    let cur = img?.parentElement || null;
    while (cur && cur !== container && cur !== document.body) {
      if (cur.matches('[data-reveal-fan-slot]')) {
        return cur.querySelector('[data-hit-zone]') || cur;
      }
      if (
        cur.classList.contains('card-playable') ||
        cur.classList.contains('wr-mk-target') ||
        cur.classList.contains('wr-mk-target-locked') ||
        cur.classList.contains('justify-self-center')
      ) {
        return cur;
      }
      if (cur.parentElement && cur.parentElement !== container && cur.parentElement.classList.contains('grid')) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return img?.parentElement && img.parentElement !== container ? img.parentElement : img;
  }

  function isElementActionableInEndstep(el, container) {
    let cur = el;
    while (cur && cur !== container && cur !== document.body) {
      if (
        cur.classList.contains('card-playable') ||
        cur.classList.contains('wr-mk-target') ||
        cur.classList.contains('wr-mk-target-locked') ||
        cur.classList.contains('cursor-pointer')
      ) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function findMatchingCardElementInContainer(container, card, occurrenceIndex) {
    if (!container || !card) return null;

    const candidateIds = [];
    if (card.id) candidateIds.push(String(card.id));
    if (Array.isArray(card.ids)) {
      for (const cid of card.ids) {
        if (cid && !candidateIds.includes(String(cid))) candidateIds.push(String(cid));
      }
    }

    // 1. Exact card instance ID match (Endstep pop-out slots use data-reveal-fan-slot="${card.id}")
    const sortedIds = candidateIds.slice().sort((a, b) => {
      const aAct = playableCardIds.has(a) || selectableCardIds.has(a) ? 0 : 1;
      const bAct = playableCardIds.has(b) || selectableCardIds.has(b) ? 0 : 1;
      return aAct - bAct;
    });
    for (const cid of sortedIds) {
      const escaped = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(cid) : cid;
      const fanSlot = querySafe(`[data-reveal-fan-slot="${escaped}"]`, container);
      if (fanSlot && fanSlot !== container) {
        return fanSlot.querySelector('[data-hit-zone]') || fanSlot;
      }
      const byAttr =
        querySafe(`[data-card-id="${escaped}"]`, container) ||
        querySafe(`[data-object-id="${escaped}"]`, container) ||
        querySafe(`[data-instance-id="${escaped}"]`, container);
      if (byAttr && byAttr !== container) {
        return byAttr;
      }
    }

    // 2. Match inside Endstep's native Graveyard modal (.grid > div.justify-self-center) by card name
    const targetName = String(card.name || '').trim().toLowerCase();
    if (!targetName) return null;

    const matches = [];
    const seenTargets = new Set();
    const imgs = container.querySelectorAll('img[data-testid="card-img"], img[src*="/api/cards/image"], img[alt]');
    imgs.forEach((img) => {
      let name = (img.getAttribute('alt') || '').trim();
      const src = img.getAttribute('src') || '';
      if (!name && src.includes('name=')) {
        try {
          const u = new URL(src, window.location.origin);
          name = (u.searchParams.get('name') || '').trim();
        } catch (_) {}
      }
      if (name.toLowerCase() !== targetName) return;
      const clickEl = resolveCardTileWrapper(img, container);
      if (clickEl && clickEl !== container && !seenTargets.has(clickEl)) {
        seenTargets.add(clickEl);
        matches.push(clickEl);
      }
    });

    if (matches.length === 0) {
      const tiles = container.querySelectorAll('[data-card-name], [data-card-id][aria-label]');
      tiles.forEach((tile) => {
        if (tile === container) return;
        const label = (tile.getAttribute('data-card-name') || tile.getAttribute('aria-label') || '')
          .trim()
          .toLowerCase();
        if (label === targetName || label.startsWith(`${targetName} `) || label.startsWith(`${targetName},`)) {
          if (!seenTargets.has(tile)) {
            seenTargets.add(tile);
            matches.push(tile);
          }
        }
      });
    }

    if (matches.length === 0) return null;

    // Prefer the card wrapper Endstep itself marks as targetable or playable
    if (card.selectable) {
      const targetMatch = matches.find(
        (el) => el.classList.contains('wr-mk-target') || el.classList.contains('wr-mk-target-locked')
      );
      if (targetMatch) return targetMatch;
    }
    if (card.playable) {
      const playMatch = matches.find((el) => el.classList.contains('card-playable'));
      if (playMatch) return playMatch;
    }
    const anyActionable = matches.find((el) => isElementActionableInEndstep(el, container));
    if (anyActionable) return anyActionable;

    if (typeof occurrenceIndex === 'number' && occurrenceIndex >= 0 && occurrenceIndex < matches.length) {
      return matches[occurrenceIndex];
    }
    return matches[0];
  }

  async function activateGraveyardCard(
    owner,
    card,
    occurrenceIndex,
    { contextMenu = false, clientX = null, clientY = null } = {}
  ) {
    if (cardActionInFlight) return;
    if (peekInFlight) {
      const waitDeadline = Date.now() + 650;
      while (peekInFlight && Date.now() < waitDeadline) {
        await new Promise((r) => window.setTimeout(r, 25));
      }
      if (peekInFlight || cardActionInFlight) return;
    }
    hideCardZoom();

    const gyBtn = getGraveyardButton(owner);
    let existing = findOpenNativeGraveyardContainer(owner);
    let openedTemporarily = false;
    let openedDialog = null;

    cardActionInFlight = true;
    try {
      if (!existing) {
        if (!gyBtn || gyBtn.disabled) return;
        const preExistingDialogs = new Set(findOpenZoneDialogs());
        // Keep Endstep's temporary modal invisible while forwarding the click (zero flash)
        document.documentElement.dataset.upkeepPeekingGy = 'true';
        openedTemporarily = true;
        gyBtn.click();

        const deadline = Date.now() + 480;
        while (Date.now() < deadline) {
          await new Promise((r) => window.setTimeout(r, 20));
          const nowPopout = findOpenNativeGraveyardContainer(owner);
          if (nowPopout && nowPopout.isPopout) {
            existing = nowPopout;
            openedTemporarily = false;
            delete document.documentElement.dataset.upkeepPeekingGy;
            break;
          }
          const newDialogs = findOpenZoneDialogs().filter((d) => !preExistingDialogs.has(d));
          for (const dlg of newDialogs) {
            const hasCards = Boolean(
              dlg.querySelector('img[data-testid="card-img"], img[src*="/api/cards/image"], [data-card-id], img[alt]')
            );
            if (hasCards) {
              openedDialog = dlg;
              existing = { container: dlg, isPopout: false };
              break;
            }
            if (!openedDialog) openedDialog = dlg;
          }
          if (existing) break;
        }
      }

      if (!existing || !existing.container) {
        if (openedTemporarily && openedDialog && openedDialog.isConnected) {
          closeDialogElement(openedDialog);
        }
        return;
      }

      const targetEl = findMatchingCardElementInContainer(existing.container, card, occurrenceIndex);
      if (!targetEl) {
        if (openedTemporarily && openedDialog && openedDialog.isConnected) {
          closeDialogElement(openedDialog);
        }
        return;
      }

      const rect = targetEl.getBoundingClientRect();
      const x = Number.isFinite(clientX) ? Math.round(clientX) : Math.round(rect.left + rect.width / 2);
      const y = Number.isFinite(clientY) ? Math.round(clientY) : Math.round(rect.top + rect.height / 2);

      if (contextMenu) {
        targetEl.dispatchEvent(
          new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            view: window,
            button: 2,
            buttons: 2,
            clientX: x,
            clientY: y,
          })
        );
        if (openedTemporarily && openedDialog && openedDialog.isConnected) {
          await new Promise((r) => window.setTimeout(r, 30));
          if (openedDialog.isConnected) closeDialogElement(openedDialog);
        }
      } else {
        const domActionable = isElementActionableInEndstep(targetEl, existing.container);
        if (domActionable || card.actionable) {
          // Single bubbling click with exact user cursor coords so Endstep's multi-ability menu opens next to the cursor
          targetEl.dispatchEvent(
            new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              view: window,
              button: 0,
              buttons: 0,
              clientX: x,
              clientY: y,
            })
          );
          if (openedTemporarily && openedDialog) {
            await new Promise((r) => window.setTimeout(r, 50));
            if (openedDialog.isConnected) {
              closeDialogElement(openedDialog);
            }
          }
        } else {
          if (openedTemporarily && openedDialog && openedDialog.isConnected) {
            closeDialogElement(openedDialog);
          }
          setStatusNotice(owner, 'Not playable right now', 1500);
        }
      }
    } finally {
      if (openedTemporarily) {
        await new Promise((r) => window.setTimeout(r, 25));
        delete document.documentElement.dataset.upkeepPeekingGy;
      }
      cardActionInFlight = false;
    }
  }

  // ==========================================================================
  // LAYER 3: Smart Game Log Parser (Zero-Click Instant Fallback for Opp & Self)
  // ==========================================================================
  function parseGraveyardFromLog(owner, authoritativeCount) {
    if (authoritativeCount === 0) return [];
    const logRoot = document.querySelector(
      '[data-gamelog-panel] [role="log"], [data-zone="gamelog-display"] [role="log"], [data-leaf="logArea"] [role="log"], [data-log-area] [role="log"]'
    );
    if (!logRoot) return [];

    const targetActor = owner === 'opp' ? 'opp' : 'me';
    const oppLower = getOpponentName().toLowerCase();
    const selfLower = getSelfName().toLowerCase();

    const lastOwnerByCard = new Map();
    const graveyard = [];
    const castCandidates = [];
    let activeTurnOwner = 'unknown';

    const halfSelector =
      owner === 'opp'
        ? '[data-half="opp"] [data-testid="card-img"], [data-board-view="other"] [data-testid="card-img"]'
        : '[data-half="self"] [data-testid="card-img"], [data-half="me"] [data-testid="card-img"], [data-board-view="own"] [data-testid="card-img"]';
    const boardCardNames = new Set(
      Array.from(document.querySelectorAll(halfSelector))
        .map((img) => (img.getAttribute('alt') || '').trim().toLowerCase())
        .filter(Boolean)
    );

    const rows = Array.from(logRoot.children);
    for (const node of rows) {
      if (node.classList.contains('gl-turn')) {
        activeTurnOwner = node.classList.contains('gl-turn--opp')
          ? 'opp'
          : node.classList.contains('gl-turn--you')
          ? 'me'
          : activeTurnOwner;
        continue;
      }

      const aria = (
        node.getAttribute('aria-label') ||
        node.querySelector('[aria-label]')?.getAttribute('aria-label') ||
        ''
      ).trim();
      const text = (node.textContent || '').trim();
      const combined = aria || text;
      if (!combined) continue;

      const cardBtn = node.querySelector('.gl-card-name');
      const cardName = (cardBtn?.textContent || '').trim();

      let actor = 'unknown';
      if (/^opponent\b/i.test(aria) || (oppLower && combined.toLowerCase().includes(oppLower))) {
        actor = 'opp';
      } else if (/^you:/i.test(aria) || (selfLower && combined.toLowerCase().includes(selfLower))) {
        actor = 'me';
      }

      if (/look at .* hand/i.test(combined)) continue;

      if (cardName && actor !== 'unknown') {
        lastOwnerByCard.set(cardName.toLowerCase(), actor);
      }

      if (cardName && /graveyard\s*(?:->|→)/i.test(combined)) {
        const cardOwner = actor !== 'unknown' ? actor : lastOwnerByCard.get(cardName.toLowerCase()) || activeTurnOwner;
        if (cardOwner === targetActor) {
          const idx = graveyard.findIndex((c) => c.name.toLowerCase() === cardName.toLowerCase());
          if (idx !== -1) graveyard.splice(idx, 1);
        }
        continue;
      }

      if (
        cardName &&
        (/(?:->|→)\s*graveyard/i.test(combined) ||
          /\b(?:discarded|milled|cycled|sacrificed|put .* into .* graveyard|died|destroyed|countered)\b/i.test(
            combined
          ))
      ) {
        const cardOwner = actor !== 'unknown' ? actor : lastOwnerByCard.get(cardName.toLowerCase()) || activeTurnOwner;
        if (cardOwner === targetActor) {
          graveyard.push({
            name: cardName,
            typeLine: '',
            manaCost: '',
            imageUrl: toCardImageUrl(cardName),
            source: 'log',
          });
        }
        continue;
      }

      if (cardName && actor === targetActor && /\bcast\b/i.test(combined)) {
        castCandidates.push(cardName);
      }
    }

    if (graveyard.length < authoritativeCount) {
      const alreadyCounted = new Map();
      graveyard.forEach((c) => {
        const k = c.name.toLowerCase();
        alreadyCounted.set(k, (alreadyCounted.get(k) || 0) + 1);
      });

      for (let i = castCandidates.length - 1; i >= 0 && graveyard.length < authoritativeCount; i--) {
        const name = castCandidates[i];
        const key = name.toLowerCase();
        if (boardCardNames.has(key)) continue;
        if ((alreadyCounted.get(key) || 0) > 0) {
          alreadyCounted.set(key, alreadyCounted.get(key) - 1);
          continue;
        }
        graveyard.push({
          name,
          typeLine: '',
          manaCost: '',
          imageUrl: toCardImageUrl(name),
          source: 'log',
        });
      }
    }

    return graveyard;
  }

  function getEffectiveGraveyard(owner) {
    const bucket = gyState[owner];
    const authCount = getAuthoritativeGyCount(owner);
    if (authCount === 0) {
      return { count: 0, cards: [], source: 'empty' };
    }

    if (bucket.wsCards.length > 0 && bucket.wsCards.length === authCount) {
      return { count: authCount, cards: bucket.wsCards, source: 'ws' };
    }
    if (bucket.peekCards.length > 0 && bucket.peekCountAtCapture === authCount) {
      return { count: authCount, cards: bucket.peekCards, source: 'dialog' };
    }

    const logCards = parseGraveyardFromLog(owner, authCount);
    if (logCards.length >= authCount) {
      return { count: authCount, cards: logCards, source: 'log' };
    }
    if (bucket.wsCards.length > 0) {
      return { count: authCount, cards: bucket.wsCards, source: 'ws' };
    }
    if (bucket.peekCards.length > 0) {
      return { count: authCount, cards: bucket.peekCards, source: 'dialog' };
    }
    return { count: authCount, cards: logCards, source: logCards.length > 0 ? 'log' : 'pending' };
  }

  // ==========================================================================
  // UI: DUAL LIVE GRAVEYARDS DOCK (OPPONENT + YOURS IN aside.wr-rail-right)
  // ==========================================================================
  function ensureCardZoomOverlay() {
    let zoom = document.getElementById('upkeep-card-zoom');
    if (!zoom) {
      zoom = document.createElement('div');
      zoom.id = 'upkeep-card-zoom';
      zoom.setAttribute('aria-hidden', 'true');
      const img = document.createElement('img');
      img.alt = '';
      zoom.appendChild(img);
      document.body.appendChild(zoom);
    }
    return zoom;
  }

  function showCardZoom(imageUrl, name, side) {
    if (!config.enableHoverZoom) return;
    const zoom = ensureCardZoomOverlay();
    const img = zoom.querySelector('img');
    if (img) {
      img.src = imageUrl;
      img.alt = name;
    }
    zoom.dataset.side = side === 'left' ? 'left' : 'right';
    zoom.dataset.visible = 'true';
  }

  function hideCardZoom() {
    const zoom = document.getElementById('upkeep-card-zoom');
    if (zoom) zoom.dataset.visible = 'false';
  }

  function buildGraveyardSection(owner, titleText, includeDockToggle) {
    const section = document.createElement('section');
    section.className = 'upkeep-gy-section';
    section.id = `upkeep-gy-section-${owner}`;
    section.dataset.owner = owner;
    section.dataset.collapsed = 'false';
    section.setAttribute('aria-label', `${titleText} (Upkeep)`);

    const header = document.createElement('div');
    header.className = 'upkeep-gy-header';

    const titleRow = document.createElement('div');
    titleRow.className = 'upkeep-gy-title-row';

    const collapseBtn = document.createElement('button');
    collapseBtn.type = 'button';
    collapseBtn.className = 'upkeep-gy-collapse-btn';
    collapseBtn.setAttribute('aria-expanded', 'true');
    collapseBtn.title = `Collapse or expand ${titleText}`;

    const chevron = document.createElement('span');
    chevron.className = 'upkeep-gy-chevron';
    chevron.id = `upkeep-gy-chevron-${owner}`;
    chevron.textContent = '▾';

    const titleEl = document.createElement('h2');
    titleEl.className = 'upkeep-gy-title';
    titleEl.textContent = titleText;

    const countSpan = document.createElement('span');
    countSpan.className = 'upkeep-gy-count';
    countSpan.id = `upkeep-gy-count-${owner}`;
    countSpan.textContent = '0';

    collapseBtn.appendChild(chevron);
    collapseBtn.appendChild(titleEl);
    collapseBtn.appendChild(countSpan);

    collapseBtn.addEventListener('click', () => {
      gyState[owner].collapsed = !gyState[owner].collapsed;
      section.dataset.collapsed = gyState[owner].collapsed ? 'true' : 'false';
      collapseBtn.setAttribute('aria-expanded', gyState[owner].collapsed ? 'false' : 'true');
      chevron.textContent = gyState[owner].collapsed ? '▸' : '▾';
    });

    titleRow.appendChild(collapseBtn);

    if (includeDockToggle) {
      const actions = document.createElement('div');
      actions.className = 'upkeep-gy-actions';

      const layoutBtn = document.createElement('button');
      layoutBtn.type = 'button';
      layoutBtn.id = 'upkeep-gy-layout-btn';
      layoutBtn.className = 'upkeep-gy-icon-btn';
      layoutBtn.title = 'Switch graveyard card layout (Stacked / 2-Column compact / 2-Column grid)';
      layoutBtn.setAttribute('aria-label', 'Switch graveyard card layout');
      layoutBtn.textContent = GRAVEYARD_LAYOUT_ICONS[config.graveyardLayout] || '☰';
      layoutBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = (GRAVEYARD_LAYOUTS.indexOf(config.graveyardLayout) + 1) % GRAVEYARD_LAYOUTS.length;
        config.graveyardLayout = GRAVEYARD_LAYOUTS[next];
        saveConfigToStorage(config);
        renderGraveyardsDock();
      });
      actions.appendChild(layoutBtn);

      const groupBtn = document.createElement('button');
      groupBtn.type = 'button';
      groupBtn.id = 'upkeep-gy-group-btn';
      groupBtn.className = 'upkeep-gy-icon-btn';
      groupBtn.title = 'Toggle exact graveyard order vs group duplicates';
      groupBtn.setAttribute('aria-label', 'Toggle graveyard duplicate grouping');
      groupBtn.textContent = config.graveyardGroupDuplicates ? '×2' : '#';
      groupBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        config.graveyardGroupDuplicates = !config.graveyardGroupDuplicates;
        saveConfigToStorage(config);
        renderGraveyardsDock();
      });
      actions.appendChild(groupBtn);

      const modeBtn = document.createElement('button');
      modeBtn.type = 'button';
      modeBtn.className = 'upkeep-gy-icon-btn';
      modeBtn.title = 'Toggle docked in right rail / floating overlay';
      modeBtn.setAttribute('aria-label', 'Toggle graveyards display mode');
      modeBtn.textContent = '◫';
      modeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        gyDockMode = gyDockMode === 'docked' ? 'floating' : 'docked';
        mountGraveyardsDock();
        renderGraveyardsDock();
      });
      actions.appendChild(modeBtn);

      titleRow.appendChild(actions);
    }

    const metaRow = document.createElement('div');
    metaRow.className = 'upkeep-gy-meta-row';

    const metaEl = document.createElement('div');
    metaEl.className = 'upkeep-gy-meta';
    metaEl.id = `upkeep-gy-meta-${owner}`;
    metaEl.textContent = 'No cards in graveyard';

    const deliriumBadge = document.createElement('div');
    deliriumBadge.className = 'upkeep-gy-delirium';
    deliriumBadge.id = `upkeep-gy-delirium-${owner}`;
    deliriumBadge.dataset.active = 'false';
    deliriumBadge.hidden = true;

    metaRow.appendChild(metaEl);
    metaRow.appendChild(deliriumBadge);

    header.appendChild(titleRow);
    header.appendChild(metaRow);

    const body = document.createElement('div');
    body.className = 'upkeep-gy-body';

    const typesStrip = document.createElement('div');
    typesStrip.className = 'upkeep-gy-types-strip';
    typesStrip.id = `upkeep-gy-types-${owner}`;
    typesStrip.hidden = true;

    const listEl = document.createElement('div');
    listEl.className = 'upkeep-gy-list';
    listEl.id = `upkeep-gy-list-${owner}`;

    body.appendChild(typesStrip);
    body.appendChild(listEl);

    section.appendChild(header);
    section.appendChild(body);
    return section;
  }

  function ensureGraveyardsDock() {
    let dock = document.getElementById('upkeep-graveyards-dock');
    if (!dock) {
      dock = document.createElement('div');
      dock.id = 'upkeep-graveyards-dock';
      dock.setAttribute('aria-label', 'Graveyards (Upkeep)');
      dock.appendChild(buildGraveyardSection('opp', 'Opponent Graveyard', true));
      dock.appendChild(buildGraveyardSection('self', 'Your Graveyard', false));
    }
    mountGraveyardsDock(dock);
    return dock;
  }

  function mountGraveyardsDock(dockEl) {
    const dock = dockEl || document.getElementById('upkeep-graveyards-dock');
    if (!dock) return;

    const shouldShow = config.enabled && config.alwaysShowOpponentGraveyard && gyVisible;
    dock.dataset.hidden = shouldShow ? 'false' : 'true';
    dock.dataset.mode = gyDockMode;

    if (shouldShow && gyDockMode === 'docked' && config.swapGraveyardAndLog) {
      document.documentElement.dataset.upkeepGyDocked = 'true';
      if (dock.parentElement !== document.body) {
        document.body.appendChild(dock);
      }
      return;
    }

    const rightRail = getRightRailContainer();
    if (shouldShow && gyDockMode === 'docked' && rightRail) {
      document.documentElement.dataset.upkeepGyDocked = 'true';
      const phaseBar = rightRail.querySelector('.wr-phase-bar');
      if (phaseBar && phaseBar.parentElement === rightRail) {
        if (dock.parentElement !== rightRail || phaseBar.nextElementSibling !== dock) {
          rightRail.insertBefore(dock, phaseBar.nextSibling);
        }
      } else if (dock.parentElement !== rightRail) {
        rightRail.appendChild(dock);
      }
    } else {
      document.documentElement.dataset.upkeepGyDocked = 'false';
      if (dock.parentElement !== document.body) {
        document.body.appendChild(dock);
      }
    }
  }

  function groupCardsByName(owner, cards) {
    const map = new Map();
    for (const rawCard of cards) {
      const card = enrichCard(owner, rawCard);
      const key = card.name.toLowerCase();
      const cid = card.id ? String(card.id) : '';
      const isPlayable = Boolean(cid && playableCardIds.has(cid));
      const isSelectable = Boolean(cid && selectableCardIds.has(cid));
      if (!map.has(key)) {
        map.set(key, {
          ...card,
          ids: cid ? [cid] : [],
          qty: 1,
          playable: isPlayable,
          selectable: isSelectable,
          actionable: isPlayable || isSelectable,
          occurrenceIndex: 0,
        });
      } else {
        const existing = map.get(key);
        existing.qty += 1;
        if (cid && !existing.ids.includes(cid)) existing.ids.push(cid);
        if (isPlayable) existing.playable = true;
        if (isSelectable) existing.selectable = true;
        if (isPlayable || isSelectable) existing.actionable = true;
        if (!hasCustomPrintingUrl(existing.imageUrl) && hasCustomPrintingUrl(card.imageUrl)) {
          existing.imageUrl = card.imageUrl;
        }
        if (card.types.length > existing.types.length) {
          existing.types = card.types;
        }
      }
    }
    return Array.from(map.values());
  }

  function buildOrderedGraveyardCards(owner, cards) {
    const nameCounts = new Map();
    return cards.map((rawCard, idx) => {
      const card = enrichCard(owner, rawCard);
      const key = card.name.toLowerCase();
      const occ = nameCounts.get(key) || 0;
      nameCounts.set(key, occ + 1);
      const cid = card.id ? String(card.id) : '';
      const isPlayable = Boolean(cid && playableCardIds.has(cid));
      const isSelectable = Boolean(cid && selectableCardIds.has(cid));
      return {
        ...card,
        ids: cid ? [cid] : [],
        qty: 1,
        playable: isPlayable,
        selectable: isSelectable,
        actionable: isPlayable || isSelectable,
        occurrenceIndex: occ,
        orderPos: idx + 1,
        totalInGy: cards.length,
      };
    });
  }

  function renderGraveyardSection(dock, owner) {
    const bucket = gyState[owner];
    const section = dock.querySelector(`#upkeep-gy-section-${owner}`);
    const titleEl = section?.querySelector('.upkeep-gy-title');
    const countEl = dock.querySelector(`#upkeep-gy-count-${owner}`);
    const metaEl = dock.querySelector(`#upkeep-gy-meta-${owner}`);
    const deliriumEl = dock.querySelector(`#upkeep-gy-delirium-${owner}`);
    const typesStripEl = dock.querySelector(`#upkeep-gy-types-${owner}`);
    const listEl = dock.querySelector(`#upkeep-gy-list-${owner}`);
    const chevronEl = dock.querySelector(`#upkeep-gy-chevron-${owner}`);
    if (!section || !countEl || !metaEl || !listEl) return false;

    if (titleEl) {
      const compactRight = document.documentElement.dataset.upkeepCompactRight === 'true';
      if (isSpectateRoute()) {
        const playerName = owner === 'opp' ? getOpponentName() : getSelfName();
        titleEl.textContent = playerName
          ? compactRight
            ? `${playerName} GY`
            : `${playerName} Graveyard`
          : owner === 'opp'
          ? compactRight
            ? 'Top GY'
            : 'Top Player Graveyard'
          : compactRight
          ? 'Bottom GY'
          : 'Bottom Player Graveyard';
      } else if (config.slimRightRail) {
        titleEl.textContent = owner === 'opp' ? 'Opponent' : 'Yours';
      } else if (compactRight) {
        titleEl.textContent = owner === 'opp' ? 'Opp. GY' : 'Your GY';
      } else {
        titleEl.textContent = owner === 'opp' ? 'Opponent Graveyard' : 'Your Graveyard';
      }
    }

    section.dataset.collapsed = bucket.collapsed ? 'true' : 'false';
    if (chevronEl) chevronEl.textContent = bucket.collapsed ? '▸' : '▾';

    const { count, cards, source } = getEffectiveGraveyard(owner);
    const enrichedCards = cards.map((c) => enrichCard(owner, c));
    if (enrichedCards.length > 0) {
      requestMissingCardTypes(enrichedCards);
    }

    countEl.textContent = String(count);

    const gyBtn = getGraveyardButton(owner);
    if (gyBtn) {
      gyBtn.dataset.upkeepHasCards = count > 0 ? 'true' : 'false';
    }

    const delirium = computeDeliriumSummary(enrichedCards);
    if (bucket.typeFilter && !delirium.countsByType[bucket.typeFilter]) {
      bucket.typeFilter = null;
    }
    const activeFilter = bucket.typeFilter;

    if (deliriumEl) {
      const compactRight = document.documentElement.dataset.upkeepCompactRight === 'true';
      if (count > 0 && delirium.count > 0) {
        deliriumEl.hidden = false;
        deliriumEl.dataset.active = delirium.active ? 'true' : 'false';
        deliriumEl.textContent = delirium.active
          ? compactRight
            ? `DEL ${delirium.count}`
            : `DELIRIUM · ${delirium.count}`
          : compactRight
          ? `T ${delirium.count}/4`
          : `TYPES ${delirium.count}/4`;
        deliriumEl.title = delirium.active
          ? `Delirium active (${delirium.count} card types): ${delirium.types.join(', ')}`
          : `${delirium.count} of 4 card types for Delirium: ${delirium.types.join(', ')}`;
      } else {
        deliriumEl.hidden = true;
        deliriumEl.dataset.active = 'false';
      }
    }

    if (typesStripEl) {
      if (count > 0 && delirium.types.length > 0) {
        typesStripEl.hidden = false;
        typesStripEl.dataset.active = delirium.active ? 'true' : 'false';
        typesStripEl.dataset.filtered = activeFilter ? 'true' : 'false';
        typesStripEl.setAttribute('role', 'group');
        typesStripEl.setAttribute('aria-label', 'Filter graveyard by card type');
        typesStripEl.replaceChildren();

        if (delirium.types.length > 1 || activeFilter) {
          const allBtn = document.createElement('button');
          allBtn.type = 'button';
          allBtn.className = 'upkeep-gy-type-tag upkeep-gy-type-tag--all';
          allBtn.dataset.selected = activeFilter ? 'false' : 'true';
          allBtn.setAttribute('aria-pressed', activeFilter ? 'false' : 'true');
          allBtn.textContent = 'ALL';
          allBtn.title = `Show all cards (${count})`;
          allBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (bucket.typeFilter !== null) {
              bucket.typeFilter = null;
              renderGraveyardsDock();
            }
          });
          typesStripEl.appendChild(allBtn);
        }

        for (const t of delirium.types) {
          const typeCount = delirium.countsByType[t] || 0;
          const isSelected = activeFilter === t;
          const tag = document.createElement('button');
          tag.type = 'button';
          tag.className = 'upkeep-gy-type-tag';
          tag.dataset.selected = isSelected ? 'true' : 'false';
          tag.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
          tag.appendChild(document.createTextNode(DELIRIUM_SHORT[t] || t.slice(0, 3).toUpperCase()));
          if (typeCount > 0) {
            const countBadge = document.createElement('span');
            countBadge.className = 'upkeep-gy-type-count';
            countBadge.textContent = String(typeCount);
            tag.appendChild(countBadge);
          }
          tag.title = isSelected
            ? `Showing ${t} (${typeCount}) — click to show all cards`
            : `Show only ${t} cards (${typeCount})`;
          tag.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            bucket.typeFilter = bucket.typeFilter === t ? null : t;
            renderGraveyardsDock();
          });
          typesStripEl.appendChild(tag);
        }
      } else {
        typesStripEl.hidden = true;
        typesStripEl.dataset.filtered = 'false';
        typesStripEl.replaceChildren();
      }
    }

    if (bucket.statusNotice) {
      metaEl.textContent = bucket.statusNotice;
    } else if (count === 0) {
      metaEl.textContent = 'No cards in graveyard';
    } else if (activeFilter) {
      const filteredRawCount = delirium.countsByType[activeFilter] || 0;
      metaEl.textContent = `${activeFilter} (${filteredRawCount}/${count}) · Click to clear`;
    } else if (enrichedCards.length > 0) {
      const srcLabel = source === 'ws' ? 'Live' : source === 'dialog' ? 'Live sync' : 'From log';
      metaEl.textContent = `${enrichedCards.length}/${count} card${count > 1 ? 's' : ''} · ${srcLabel}`;
    } else {
      metaEl.textContent = `${count} card${count > 1 ? 's' : ''} detected`;
    }

    const layoutMode = GRAVEYARD_LAYOUTS.includes(config.graveyardLayout) ? config.graveyardLayout : 'stacked';
    const groupDuplicates = Boolean(config.graveyardGroupDuplicates);
    listEl.dataset.layout = layoutMode;

    const layoutBtn = dock.querySelector('#upkeep-gy-layout-btn');
    if (layoutBtn) {
      const layoutLabels = { stacked: 'Stacked', compact2: '2-Column compact', grid: '2-Column grid' };
      const nextLayout = GRAVEYARD_LAYOUTS[(GRAVEYARD_LAYOUTS.indexOf(layoutMode) + 1) % GRAVEYARD_LAYOUTS.length];
      layoutBtn.textContent = GRAVEYARD_LAYOUT_ICONS[layoutMode];
      layoutBtn.dataset.active = layoutMode !== 'grid' ? 'true' : 'false';
      layoutBtn.title = `Graveyard layout: ${layoutLabels[layoutMode]} (click for ${layoutLabels[nextLayout]})`;
    }

    const groupBtn = dock.querySelector('#upkeep-gy-group-btn');
    if (groupBtn) {
      groupBtn.textContent = groupDuplicates ? '×2' : '#';
      groupBtn.dataset.active = !groupDuplicates ? 'true' : 'false';
      groupBtn.title = groupDuplicates
        ? 'Graveyard order: Grouped duplicates (click for Exact Graveyard Order)'
        : 'Graveyard order: Exact order bottom → top (click to Group duplicates)';
    }

    const allDisplayCards = groupDuplicates
      ? groupCardsByName(owner, enrichedCards)
      : buildOrderedGraveyardCards(owner, enrichedCards);

    const displayCards = activeFilter
      ? allDisplayCards.filter((card) => {
          const types =
            Array.isArray(card.types) && card.types.length > 0
              ? card.types
              : normalizeTypesList([], card.typeLine, card.name);
          return types.includes(activeFilter);
        })
      : allDisplayCards;

    // Optionally follow new cards (appended at the bottom), only when the list is already scrolled
    // to the bottom, so browsing older cards is never interrupted by a re-render.
    const stickToBottom = config.graveyardAutoScroll && listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight <= 4;

    listEl.replaceChildren();

    if (count === 0) {
      const empty = document.createElement('div');
      empty.className = 'upkeep-gy-empty';
      empty.textContent =
        owner === 'opp'
          ? "Cards sent to your opponent's graveyard appear here live."
          : 'Cards sent to your graveyard appear here live.';
      listEl.appendChild(empty);
      return false;
    }

    if (displayCards.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'upkeep-gy-empty';
      empty.textContent = peekInFlight
        ? `Syncing ${count} card${count > 1 ? 's' : ''}…`
        : `${count} card${count > 1 ? 's' : ''} in graveyard.`;
      if (!peekInFlight) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'upkeep-gy-sync-btn';
        btn.textContent = 'Load cards';
        btn.addEventListener('click', () => peekGraveyard(owner, { force: true }));
        empty.appendChild(document.createElement('br'));
        empty.appendChild(btn);
      }
      listEl.appendChild(empty);
    } else {
      for (const card of displayCards) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'upkeep-gy-row';
        if (card.playable) {
          row.dataset.playable = 'true';
          row.dataset.actionable = 'true';
        } else if (card.selectable) {
          row.dataset.selectable = 'true';
          row.dataset.actionable = 'true';
        }
        const orderHint =
          !groupDuplicates && card.orderPos
            ? ` — #${card.orderPos} of ${card.totalInGy}${card.orderPos === card.totalInGy ? ' (Top)' : card.orderPos === 1 ? ' (Bottom)' : ''}`
            : card.qty > 1
            ? ` (×${card.qty})`
            : '';
        const actionHint = card.playable
          ? ' · Click to cast / activate'
          : card.selectable
          ? ' · Click to select target'
          : ' · Right-click to pin preview';
        row.setAttribute('aria-label', `${card.name}${orderHint}`);
        row.title = `${card.name}${orderHint}${actionHint}`;

        const thumb = document.createElement('img');
        thumb.className = 'upkeep-gy-thumb';
        thumb.src = card.imageUrl || toCardImageUrl(card.name);
        thumb.alt = card.name;
        thumb.loading = 'lazy';
        thumb.addEventListener('error', () => {
          row.dataset.imgError = 'true';
        });

        const fallback = document.createElement('span');
        fallback.className = 'upkeep-gy-card-fallback';
        fallback.textContent = card.name;

        row.appendChild(thumb);
        row.appendChild(fallback);

        if (card.playable) {
          const playTag = document.createElement('span');
          playTag.className = 'upkeep-gy-card-playable';
          playTag.textContent = 'PLAY';
          row.appendChild(playTag);
        } else if (card.selectable) {
          const pickTag = document.createElement('span');
          pickTag.className = 'upkeep-gy-card-selectable';
          pickTag.textContent = 'PICK';
          row.appendChild(pickTag);
        }

        if (card.qty > 1) {
          const qtyEl = document.createElement('span');
          qtyEl.className = 'upkeep-gy-card-qty';
          qtyEl.textContent = `×${card.qty}`;
          row.appendChild(qtyEl);
        }

        row.addEventListener('mouseenter', () =>
          showCardZoom(thumb.src, card.name, gyDockMode === 'docked' && config.swapGraveyardAndLog ? 'left' : 'right')
        );
        row.addEventListener('mouseleave', hideCardZoom);
        row.addEventListener('focus', () =>
          showCardZoom(thumb.src, card.name, gyDockMode === 'docked' && config.swapGraveyardAndLog ? 'left' : 'right')
        );
        row.addEventListener('blur', hideCardZoom);
        row.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          activateGraveyardCard(owner, card, card.occurrenceIndex, {
            contextMenu: false,
            clientX: e.clientX,
            clientY: e.clientY,
          });
        });
        row.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          e.stopPropagation();
          activateGraveyardCard(owner, card, card.occurrenceIndex, {
            contextMenu: true,
            clientX: e.clientX,
            clientY: e.clientY,
          });
        });

        listEl.appendChild(row);
      }
    }

    if (stickToBottom) listEl.scrollTop = listEl.scrollHeight;

    const needsAuthoritativeSync =
      count > 0 &&
      bucket.wsCards.length !== count &&
      bucket.peekCountAtCapture !== count &&
      !peekInFlight &&
      (bucket.lastAutoPeekCount !== count || Date.now() - bucket.lastAutoPeekTs > 6000);

    return needsAuthoritativeSync;
  }

  function renderGraveyardsDock() {
    if (!config.enabled || !isGameRoute()) return;
    const dock = ensureGraveyardsDock();
    const oppNeedsSync = renderGraveyardSection(dock, 'opp');
    const selfNeedsSync = renderGraveyardSection(dock, 'self');

    // Serialize silent ground-truth auto-sync (one graveyard at a time so dialogs never collide)
    const nextOwner = oppNeedsSync ? 'opp' : selfNeedsSync ? 'self' : null;
    if (nextOwner && !peekInFlight) {
      window.setTimeout(() => {
        if (!peekInFlight && isGameRoute() && config.enabled) {
          peekGraveyard(nextOwner, { force: false });
        }
      }, 280);
    }
  }

  // ==========================================================================
  // AUTO-OPEN & DOCK GAME LOG INSIDE aside.wr-rail-left
  // ==========================================================================
  function findNativeLogOpenButton() {
    const direct = querySafe(config.selectors.logsToggleButton);
    if (
      direct &&
      !direct.closest('[data-testid="tablet-log-dock"]') &&
      !direct.closest('[data-gamelog-panel]') &&
      !direct.closest('[data-zone="gamelog-display"]') &&
      !direct.closest('[data-leaf="logArea"]') &&
      !direct.closest('[data-log-area]')
    ) {
      return direct;
    }

    const buttons = Array.from(document.querySelectorAll('button'));
    for (const btn of buttons) {
      if (btn.closest('[data-testid="tablet-log-dock"]')) continue;
      if (btn.closest('[data-gamelog-panel]')) continue;
      if (btn.closest('[data-zone="gamelog-display"]')) continue;
      if (btn.closest('[data-leaf="logArea"]')) continue;
      if (btn.closest('[data-log-area]')) continue;
      if (btn.closest('#upkeep-graveyards-dock')) continue;
      const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
      const text = (btn.textContent || '').trim().toLowerCase();
      if (
        btn.hasAttribute('data-log-opener') ||
        text === 'log' ||
        text === 'logs' ||
        text === 'game log' ||
        (aria.includes('game log') && !aria.includes('close'))
      ) {
        const rect = btn.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) return btn;
      }
    }
    return null;
  }

  function enhanceLogPanelControls(logPanel, { allowDockBtn = true } = {}) {
    if (!logPanel || logPanel.dataset.upkeepBound === 'true') return;
    logPanel.dataset.upkeepBound = 'true';

    const closeBtn = logPanel.querySelector('button[aria-label*="close" i]');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        userClosedLog = true;
        recordWindowState('gamelog', 'closed');
        window.setTimeout(scheduleSync, 40);
      });
    }

    const isNativeLeafLog =
      logPanel.matches('[data-leaf="logArea"], [data-log-area], [data-testid="log-area"]') ||
      Boolean(logPanel.closest('[data-leaf="logArea"]'));
    if (!allowDockBtn || isNativeLeafLog) return;

    const titlebar = logPanel.querySelector('[data-gamelog-titlebar], .wr-zone-header');
    const actionsBox = titlebar?.lastElementChild;
    if (actionsBox && !titlebar.querySelector('.upkeep-log-dock-btn')) {
      const dockBtn = document.createElement('button');
      dockBtn.type = 'button';
      dockBtn.className = 'upkeep-log-dock-btn';
      dockBtn.title = 'Dock / Undock Game Log in left rail (Upkeep)';
      dockBtn.setAttribute('aria-label', 'Dock or undock Game Log');
      dockBtn.textContent = '◫';
      dockBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        userUndockedLog = !userUndockedLog;
        recordWindowState('gamelog', userUndockedLog ? 'floating' : 'docked');
        syncLogDockGeometry();
      });
      actionsBox.insertBefore(dockBtn, actionsBox.firstChild);
    }
  }

  // ==========================================================================
  // COMPACT 3-BUTTON AUTO-PASS BAR & FLOATING TOOLTIP (STRICT AUTO-DISMISS)
  // ==========================================================================
  function bindTooltipGlobalDismiss() {
    if (tooltipGlobalListenersBound) return;
    tooltipGlobalListenersBound = true;

    const dismiss = () => hideUpkeepTooltip();
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('keydown', dismiss, true);
    window.addEventListener('blur', dismiss, { passive: true });
    window.addEventListener('scroll', dismiss, { passive: true, capture: true });
    document.addEventListener(
      'pointermove',
      (e) => {
        if (!tooltipAnchorEl) return;
        if (!tooltipAnchorEl.isConnected) {
          hideUpkeepTooltip();
          return;
        }
        const rect = tooltipAnchorEl.getBoundingClientRect();
        if (
          rect.width === 0 ||
          rect.height === 0 ||
          e.clientX < rect.left - 2 ||
          e.clientX > rect.right + 2 ||
          e.clientY < rect.top - 2 ||
          e.clientY > rect.bottom + 2
        ) {
          hideUpkeepTooltip();
        }
      },
      { passive: true }
    );
  }

  function ensureUpkeepTooltip() {
    bindTooltipGlobalDismiss();
    let tip = document.getElementById('upkeep-tooltip');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'upkeep-tooltip';
      tip.setAttribute('role', 'tooltip');
      tip.dataset.visible = 'false';
      document.body.appendChild(tip);
    }
    return tip;
  }

  function showUpkeepTooltip(anchorEl, title, keyText, desc) {
    if (!anchorEl || !anchorEl.isConnected) {
      hideUpkeepTooltip();
      return;
    }
    const rect = anchorEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      hideUpkeepTooltip();
      return;
    }

    tooltipAnchorEl = anchorEl;
    const tip = ensureUpkeepTooltip();
    tip.textContent = '';

    const head = document.createElement('div');
    head.className = 'upkeep-tooltip-head';
    const titleSpan = document.createElement('span');
    titleSpan.textContent = title;
    head.appendChild(titleSpan);

    if (keyText) {
      const kbd = document.createElement('span');
      kbd.className = 'upkeep-tooltip-kbd';
      kbd.textContent = keyText;
      head.appendChild(kbd);
    }
    tip.appendChild(head);

    if (desc) {
      const descEl = document.createElement('div');
      descEl.className = 'upkeep-tooltip-desc';
      descEl.textContent = desc;
      tip.appendChild(descEl);
    }

    tip.dataset.visible = 'true';
    const tipRect = tip.getBoundingClientRect();
    const left = Math.max(
      8,
      Math.min(window.innerWidth - tipRect.width - 8, Math.round(rect.left + rect.width / 2 - tipRect.width / 2))
    );
    const top = Math.max(8, Math.round(rect.top - tipRect.height - 8));
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }

  function hideUpkeepTooltip() {
    if (tooltipShowTimer) {
      window.clearTimeout(tooltipShowTimer);
      tooltipShowTimer = null;
    }
    tooltipAnchorEl = null;
    const tip = document.getElementById('upkeep-tooltip');
    if (tip) tip.dataset.visible = 'false';
  }

  function verifyActiveTooltip() {
    if (!tooltipAnchorEl) return;
    if (!tooltipAnchorEl.isConnected) {
      hideUpkeepTooltip();
      return;
    }
    const rect = tooltipAnchorEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      hideUpkeepTooltip();
      return;
    }
    let stillActive = false;
    try {
      stillActive = tooltipAnchorEl.matches(':hover') || tooltipAnchorEl.matches(':focus-visible');
    } catch (_) {
      stillActive = document.activeElement === tooltipAnchorEl;
    }
    if (!stillActive) hideUpkeepTooltip();
  }

  function classifyAutoPassButton(rawLabel, keyText) {
    const lower = String(rawLabel || '').toLowerCase();
    // Never misclassify cancel / Esc buttons when an Auto-Pass banner ("AUTO-PASSING TO ...") is active
    if (
      keyText === 'ESC' ||
      /\b(cancel|stop|clear|esc|auto-passing)\b/i.test(lower)
    ) {
      return null;
    }
    if (/end\s*of\s*turn/.test(lower) || keyText === 'E') {
      return {
        short: 'EOT',
        tiny: 'EOT',
        title: 'End of Turn',
        desc: 'Auto-pass priority until the end of this turn.',
      };
    }
    if (/before\s*my\s*turn/.test(lower) || keyText === 'B') {
      return {
        short: 'MY TURN',
        tiny: 'TURN',
        title: 'Before My Turn',
        desc: 'Auto-pass priority until your next turn begins.',
      };
    }
    if (/action|end\s*step/.test(lower) || keyText === 'R') {
      return {
        short: 'ACTION',
        tiny: 'ACT',
        title: 'Action / End Step',
        desc: 'Auto-pass until an opponent acts or end step.',
      };
    }
    return null;
  }

  function enhanceAutoPassBar() {
    verifyActiveTooltip();

    const autoPassEl =
      document.querySelector(
        'aside.wr-rail-left [aria-label="Pass priority shortcuts"], .wr-leaf[data-leaf="autopass"] [aria-label="Pass priority shortcuts"], [aria-label="Pass priority shortcuts"]'
      ) || document.querySelector('.wr-leaf[data-leaf="autopass"]');
    if (!autoPassEl) {
      hideUpkeepTooltip();
      return;
    }

    // If an active "AUTO-PASSING TO ..." banner is shown, dismiss any stale tooltip and leave its cancel button untouched
    if (/auto-?passing\s+to\b/i.test(autoPassEl.textContent || '')) {
      hideUpkeepTooltip();
    }

    const buttons = Array.from(autoPassEl.querySelectorAll('button'));
    if (buttons.length === 0) {
      hideUpkeepTooltip();
      return;
    }

    const triggerButtons = [];
    buttons.forEach((btn) => {
      const keyEl =
        btn.querySelector('[data-testid="kcap"], kbd') ||
        Array.from(btn.querySelectorAll('span')).find((s) => /^[A-Z0-9]$/.test((s.textContent || '').trim()));
      const keyText = (keyEl?.textContent || '').trim().toUpperCase();
      const rawText = (btn.textContent || '').replace(/\s+/g, ' ').trim();
      const labelWithoutKey = keyText && rawText.endsWith(keyText) ? rawText.slice(0, -keyText.length).trim() : rawText;
      const meta = classifyAutoPassButton(labelWithoutKey, keyText);

      if (!meta) {
        delete btn.dataset.upkeepApShort;
        return;
      }

      if (keyEl) keyEl.dataset.upkeepApKey = 'true';
      triggerButtons.push(btn);

      const compactLeft = document.documentElement.dataset.upkeepCompactLeft === 'true';
      const chosenShort = compactLeft ? meta.tiny || meta.short : meta.short;
      if (btn.dataset.upkeepApShort !== chosenShort) {
        btn.dataset.upkeepApShort = chosenShort;
      }
      btn.dataset.upkeepApTitle = meta.title;
      btn.dataset.upkeepApKeyText = keyText;
      btn.dataset.upkeepApDesc = meta.desc;

      if (btn.dataset.upkeepApBound !== 'true') {
        btn.dataset.upkeepApBound = 'true';
        const scheduleShow = () => {
          if (tooltipShowTimer) window.clearTimeout(tooltipShowTimer);
          tooltipShowTimer = window.setTimeout(() => {
            tooltipShowTimer = null;
            if (!btn.isConnected) return;
            try {
              if (!btn.matches(':hover') && !btn.matches(':focus-visible')) return;
            } catch (_) {}
            showUpkeepTooltip(
              btn,
              btn.dataset.upkeepApTitle || 'Auto-Pass',
              btn.dataset.upkeepApKeyText || '',
              btn.dataset.upkeepApDesc || ''
            );
          }, 220);
        };
        const onFocus = () => {
          try {
            if (!btn.matches(':focus-visible')) return;
          } catch (_) {
            return;
          }
          showUpkeepTooltip(
            btn,
            btn.dataset.upkeepApTitle || 'Auto-Pass',
            btn.dataset.upkeepApKeyText || '',
            btn.dataset.upkeepApDesc || ''
          );
        };
        btn.addEventListener('mouseenter', scheduleShow);
        btn.addEventListener('focus', onFocus);
        btn.addEventListener('mouseleave', hideUpkeepTooltip);
        btn.addEventListener('blur', hideUpkeepTooltip);
        btn.addEventListener('pointerdown', hideUpkeepTooltip);
        btn.addEventListener('click', hideUpkeepTooltip);
      }
    });

    // Only apply the 3-column grid when the 3 trigger buttons are present (not when AUTO-PASSING banner replaces them)
    if (triggerButtons.length >= 2) {
      let gridEl = autoPassEl;
      if (triggerButtons[0].parentElement === triggerButtons[1].parentElement) {
        gridEl = triggerButtons[0].parentElement;
      } else if (
        triggerButtons[0].parentElement?.parentElement === triggerButtons[1].parentElement?.parentElement
      ) {
        gridEl = triggerButtons[0].parentElement.parentElement;
        triggerButtons.forEach((btn) => {
          if (btn.parentElement) btn.parentElement.dataset.upkeepAutopassCell = 'true';
        });
      }
      gridEl.dataset.upkeepAutopassGrid = 'true';
    } else {
      autoPassEl.querySelectorAll('[data-upkeep-autopass-grid]').forEach((el) => {
        delete el.dataset.upkeepAutopassGrid;
      });
      delete autoPassEl.dataset.upkeepAutopassGrid;
    }

    // Hide redundant "AUTO-PASS / skip ahead" header line (never hide active "AUTO-PASSING TO ..." banner!)
    const headerCandidates = [
      ...Array.from(autoPassEl.children).filter((child) => child.tagName !== 'BUTTON' && !child.querySelector('button')),
      autoPassEl.previousElementSibling,
    ];
    headerCandidates.forEach((el) => {
      if (!el || el.hasAttribute('data-zone')) return;
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (/^auto-?pass(\s*skip\s*ahead)?$/i.test(txt) && txt.length <= 32) {
        el.dataset.upkeepAutopassHeader = 'true';
      }
    });
  }

  function enhanceWaitingCard() {
    const pendingGroup = document.querySelector(
      'aside.wr-rail-left [aria-label="Pending actions"], .wr-leaf[data-leaf="decision"] [aria-label="Pending actions"], .wr-leaf[data-leaf="decision"]'
    );
    if (!pendingGroup) return;

    // Never tag idle or aria-hidden surfaces as waiting cards
    const idleSurface = pendingGroup.querySelector(
      '[data-zone="decision-surface"][data-state="idle"], [data-zone="decision-surface"][aria-hidden="true"]'
    );
    if (idleSurface) {
      delete idleSurface.dataset.upkeepWaiting;
      delete idleSurface.dataset.upkeepWaitingSelf;
    }

    // Clean up stale waiting tags if Endstep reused the node for an active decision
    const activeDecision = pendingGroup.querySelector(
      '[data-zone="decision-surface"][role="dialog"]:not([data-state="idle"]):not([data-state="waiting"]), [data-zone="decision-surface"].wr-ds-active:not([data-state="idle"]):not([data-state="waiting"]), [data-zone="decision-surface"][data-state="question"], [data-zone="decision-surface"][data-state="board"], [data-zone="decision-surface"][data-state="elsewhere"], [data-zone="decision-surface"].pk-frame:not([data-state="idle"]):not([data-state="waiting"]):not([role="status"])'
    );
    if (activeDecision) {
      delete activeDecision.dataset.upkeepWaiting;
      delete activeDecision.dataset.upkeepWaitingSelf;
      return;
    }

    let waitingCard = pendingGroup.querySelector(
      '[data-zone="decision-surface"][role="status"], [data-zone="decision-surface"][data-state="waiting"]'
    );
    if (!waitingCard) {
      const stack = pendingGroup.firstElementChild || pendingGroup;
      const candidates = Array.from(stack.children).filter(
        (el) =>
          el.getAttribute('aria-label') !== 'Pass priority shortcuts' &&
          el.getAttribute('data-state') !== 'idle' &&
          el.getAttribute('aria-hidden') !== 'true' &&
          !el.querySelector('[aria-label="Pass priority shortcuts"]') &&
          !el.querySelector('.wr-ds-body, .pk-body, .pk-frame-body')
      );
      waitingCard = candidates.find((el) => /\bwaiting\b/i.test((el.textContent || '').trim())) || null;
    }
    if (!waitingCard) return;

    waitingCard.dataset.upkeepWaiting = 'true';
    const children = Array.from(waitingCard.children);
    const headEl =
      children.find((el) => /^waiting(\s+on\s+you)?$/i.test((el.textContent || '').replace(/\s+/g, ' ').trim())) ||
      children[0];
    const msgEl =
      children.find((el) => el !== headEl && /deciding|waiting|opponent|proposal/i.test(el.textContent || '')) ||
      children[1];

    const headText = (headEl?.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (headText.includes('you')) {
      waitingCard.dataset.upkeepWaitingSelf = 'true';
    } else if (waitingCard.dataset.upkeepWaitingSelf) {
      delete waitingCard.dataset.upkeepWaitingSelf;
    }

    if (headEl) headEl.dataset.upkeepWaitingHead = 'true';
    if (msgEl) msgEl.dataset.upkeepWaitingMsg = 'true';
  }

  function isElementShown(el) {
    return Boolean(el && el.getClientRects().length > 0);
  }

  // True when the local player has priority or must answer a decision.
  function hasPendingSelfAction() {
    // Between games (sideboarding) nothing on the board is actionable.
    if (document.querySelector(SIDEBOARD_SELECTOR)) return false;
    const surfaces = document.querySelectorAll(
      '[data-zone="decision-surface"]:not([role="status"]):not([data-state="waiting"]):not([data-state="idle"]):not([aria-hidden="true"]):not([data-upkeep-waiting="true"])'
    );
    for (const el of surfaces) {
      if (isElementShown(el)) return true;
    }
    if (isElementShown(document.querySelector('[data-upkeep-waiting-self="true"]'))) return true;
    const { bottomPlate } = getRailPlates();
    return bottomPlate?.getAttribute('data-deciding') === 'true';
  }

  // True when an opponent is the one deciding (their plate, including multiplayer board plates, or a "Waiting" card not aimed at you).
  function hasPendingOppAction() {
    if (document.querySelector(SIDEBOARD_SELECTOR)) return false;
    const { topPlate } = getRailPlates();
    if (topPlate?.getAttribute('data-deciding') === 'true') return true;
    if (document.querySelector('.wr-plate[data-deciding="true"]:not([data-player-anchor="me"]):not([data-me="true"])')) {
      return true;
    }
    return isElementShown(
      document.querySelector(
        '[data-zone="decision-surface"][data-state="waiting"]:not([data-upkeep-waiting-self="true"]), [data-upkeep-waiting="true"]:not([data-upkeep-waiting-self="true"])'
      )
    );
  }

  // Slim right rail parks Endstep's fullscreen button at the top-right corner of the left rail.
  function syncLeftRailEdge() {
    const root = document.documentElement;
    if (!config.slimRightRail) {
      if (root.style.getPropertyValue('--upkeep-left-rail-right')) {
        root.style.removeProperty('--upkeep-left-rail-right');
      }
      return;
    }
    const railBounds = getLeftRailBounds();
    if (!railBounds) return;
    const edge = `${Math.round(railBounds.right)}px`;
    if (root.style.getPropertyValue('--upkeep-left-rail-right') !== edge) {
      root.style.setProperty('--upkeep-left-rail-right', edge);
    }
  }

  // Pure attribute toggles on <html>: every highlight is CSS (pseudo-elements on <html> or styles
  // on existing nodes), so no DOM nodes are added and the MutationObserver is never re-triggered.
  function syncPriorityHighlight() {
    const root = document.documentElement;
    const mode = config.priorityHighlight;
    if (root.dataset.upkeepPriorityHl !== mode) root.dataset.upkeepPriorityHl = mode;

    const myAction = hasPendingSelfAction();
    const oppAction = !myAction && hasPendingOppAction();
    const priorityOwner = myAction ? 'me' : oppAction ? 'opp' : '';
    if ((root.dataset.upkeepPriorityOwner || '') !== priorityOwner) {
      if (priorityOwner) root.dataset.upkeepPriorityOwner = priorityOwner;
      else delete root.dataset.upkeepPriorityOwner;
    }

    const on = mode !== 'off' && myAction;
    const next = on ? 'true' : 'false';
    if (root.dataset.upkeepMyAction !== next) root.dataset.upkeepMyAction = next;

    // The battlefield vignette is a fixed layer on <html> sized to its target (the main column, or
    // the half of whoever has priority), so the board's own positioning is never touched.
    const halfMode = mode === 'half' || mode === 'half-panel';
    const owner = on ? 'me' : halfMode && oppAction ? 'opp' : '';
    let target = null;
    const boardContainer = getBoardContainer();
    if (owner && halfMode) {
      const half = owner === 'me' ? '[data-half="self"], [data-board-view="own"]' : '[data-half="opp"], [data-board-view="other"]';
      target = boardContainer?.querySelector(half) || document.querySelector(half);
    } else if (on && (mode === 'board' || mode === 'panel-board')) {
      target = boardContainer;
    }
    const vignette = target ? owner : '';
    if ((root.dataset.upkeepVignette || '') !== vignette) {
      if (vignette) root.dataset.upkeepVignette = vignette;
      else delete root.dataset.upkeepVignette;
    }
    if (target) {
      const rect = target.getBoundingClientRect();
      const vars = {
        '--upkeep-board-left': `${Math.round(rect.left)}px`,
        '--upkeep-board-top': `${Math.round(rect.top)}px`,
        '--upkeep-board-width': `${Math.round(rect.width)}px`,
        '--upkeep-board-height': `${Math.round(rect.height)}px`,
      };
      for (const [k, v] of Object.entries(vars)) {
        if (root.style.getPropertyValue(k) !== v) root.style.setProperty(k, v);
      }
    }
  }

  function loadPriorityHudPosition() {
    if (priorityHudPos) return priorityHudPos;
    try {
      const raw = window.localStorage.getItem(PRIORITY_HUD_POS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Number.isFinite(parsed?.left) && Number.isFinite(parsed?.top)) {
          priorityHudPos = { left: Math.round(parsed.left), top: Math.round(parsed.top) };
          return priorityHudPos;
        }
      }
    } catch (_) {}
    return null;
  }

  function savePriorityHudPosition(left, top) {
    priorityHudPos = { left: Math.round(left), top: Math.round(top) };
    try {
      window.localStorage.setItem(PRIORITY_HUD_POS_KEY, JSON.stringify(priorityHudPos));
    } catch (_) {}
  }

  function clampPriorityHudToViewport(hud, left, top) {
    const w = Math.max(210, Math.round(hud.getBoundingClientRect().width || 244));
    const h = Math.max(54, Math.round(hud.getBoundingClientRect().height || 84));
    const maxL = Math.max(8, window.innerWidth - w - 8);
    const maxT = Math.max(8, window.innerHeight - h - 8);
    return {
      left: Math.max(8, Math.min(maxL, Math.round(left))),
      top: Math.max(8, Math.min(maxT, Math.round(top))),
    };
  }

  function mountPriorityHud() {
    let hud = document.getElementById('upkeep-priority-hud');
    if (hud) return hud;

    hud = document.createElement('section');
    hud.id = 'upkeep-priority-hud';
    hud.setAttribute('role', 'region');
    hud.setAttribute('aria-label', 'Upkeep Priority and Timer');
    hud.dataset.owner = 'idle';

    const header = document.createElement('div');
    header.className = 'upkeep-phud-header';

    const grip = document.createElement('span');
    grip.className = 'upkeep-phud-grip';
    grip.textContent = '⋮⋮';
    grip.setAttribute('aria-hidden', 'true');

    const pip = document.createElement('span');
    pip.className = 'upkeep-phud-pip';
    pip.setAttribute('aria-hidden', 'true');

    const statusLabel = document.createElement('span');
    statusLabel.className = 'upkeep-phud-status';
    statusLabel.textContent = 'WAITING';

    const phaseChip = document.createElement('span');
    phaseChip.className = 'upkeep-phud-phase';
    phaseChip.textContent = '';
    phaseChip.hidden = true;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'upkeep-phud-close';
    closeBtn.textContent = '×';
    closeBtn.title = 'Hide Priority HUD for this match';
    closeBtn.setAttribute('aria-label', 'Hide Priority HUD');
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      userClosedPriorityHud = true;
      hud.remove();
    });

    header.append(grip, pip, statusLabel, phaseChip, closeBtn);

    const promptRow = document.createElement('div');
    promptRow.className = 'upkeep-phud-prompt';
    promptRow.hidden = true;

    const timersRow = document.createElement('div');
    timersRow.className = 'upkeep-phud-timers';
    timersRow.hidden = true;

    const makeClockCell = (cls, labelText) => {
      const cell = document.createElement('div');
      cell.className = `upkeep-phud-clock ${cls}`;
      const lbl = document.createElement('span');
      lbl.className = 'upkeep-phud-clock-label';
      lbl.textContent = labelText;
      const val = document.createElement('span');
      val.className = 'upkeep-phud-clock-val';
      val.textContent = '--:--';
      cell.append(lbl, val);
      return cell;
    };

    const meClock = makeClockCell('upkeep-phud-clock--me', 'YOU');
    const oppClock = makeClockCell('upkeep-phud-clock--opp', 'OPP');
    const idleClock = makeClockCell('upkeep-phud-clock--idle', 'ACT');
    idleClock.hidden = true;
    timersRow.append(meClock, oppClock, idleClock);

    hud.append(header, promptRow, timersRow);
    document.body.appendChild(hud);

    // Position initially near top-center of battlefield (or saved dragged position)
    const saved = loadPriorityHudPosition();
    if (saved) {
      const clamped = clampPriorityHudToViewport(hud, saved.left, saved.top);
      hud.style.left = `${clamped.left}px`;
      hud.style.top = `${clamped.top}px`;
    } else {
      const mainCol = getBoardContainer();
      const rect = mainCol?.getBoundingClientRect();
      const defaultLeft = rect && rect.width > 240
        ? rect.left + Math.round((rect.width - 244) / 2)
        : Math.round((window.innerWidth - 244) / 2);
      const defaultTop = rect && rect.height > 120 ? rect.top + 14 : 18;
      const clamped = clampPriorityHudToViewport(hud, defaultLeft, defaultTop);
      hud.style.left = `${clamped.left}px`;
      hud.style.top = `${clamped.top}px`;
    }

    // Smooth pointer-drag anywhere on the HUD except close button
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let originLeft = 0;
    let originTop = 0;
    let lastLeft = 0;
    let lastTop = 0;

    const onPointerMove = (e) => {
      if (!dragging) return;
      const next = clampPriorityHudToViewport(hud, originLeft + (e.clientX - startX), originTop + (e.clientY - startY));
      lastLeft = next.left;
      lastTop = next.top;
      hud.style.left = `${next.left}px`;
      hud.style.top = `${next.top}px`;
    };

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      delete hud.dataset.dragging;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      try {
        hud.releasePointerCapture(e.pointerId);
      } catch (_) {}
      savePriorityHudPosition(lastLeft, lastTop);
    };

    hud.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target?.closest?.('button')) return;
      dragging = true;
      hud.dataset.dragging = 'true';
      const rect = hud.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      originLeft = rect.left;
      originTop = rect.top;
      lastLeft = rect.left;
      lastTop = rect.top;
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);
      try {
        hud.setPointerCapture(e.pointerId);
      } catch (_) {}
      e.preventDefault();
    });

    return hud;
  }

  function syncPriorityHud() {
    const existing = document.getElementById('upkeep-priority-hud');
    if (!config.enabled || !config.floatingPriorityHud || !isGameRoute() || isSpectateRoute() || userClosedPriorityHud) {
      if (existing) existing.remove();
      return;
    }

    const hud = mountPriorityHud();
    const owner = document.documentElement.dataset.upkeepPriorityOwner || 'idle';
    if (hud.dataset.owner !== owner) hud.dataset.owner = owner;

    const statusEl = hud.querySelector('.upkeep-phud-status');
    const nextStatus = owner === 'me' ? 'YOUR PRIORITY' : owner === 'opp' ? 'OPP PRIORITY' : 'WAITING';
    if (statusEl && statusEl.textContent !== nextStatus) statusEl.textContent = nextStatus;

    // Active phase chip from Endstep's phase bar
    const phaseEl = hud.querySelector('.upkeep-phud-phase');
    const currentStep = document.querySelector('.wr-pb--current .wr-pb-now-name, .wr-pb--current .wr-pb-label');
    const phaseText = (currentStep?.textContent || '').replace(/\s+/g, ' ').trim();
    if (phaseEl) {
      if (phaseText) {
        if (phaseEl.textContent !== phaseText) phaseEl.textContent = phaseText;
        phaseEl.hidden = false;
      } else {
        phaseEl.hidden = true;
      }
    }

    // Active prompt summary line
    const promptEl = hud.querySelector('.upkeep-phud-prompt');
    if (promptEl) {
      let promptText = '';
      if (owner === 'me') {
        const surface = document.querySelector(
          'aside.wr-rail-left [data-zone="decision-surface"]:not([role="status"]):not([data-state="waiting"]):not([data-state="idle"]):not([aria-hidden="true"]):not([data-upkeep-waiting="true"]), .wr-leaf[data-leaf="decision"] [data-zone="decision-surface"]:not([role="status"]):not([data-state="waiting"]):not([data-state="idle"]):not([aria-hidden="true"]):not([data-upkeep-waiting="true"]), [data-zone="decision-surface"]:not([role="status"]):not([data-state="waiting"]):not([data-state="idle"]):not([aria-hidden="true"]):not([data-upkeep-waiting="true"])'
        );
        const title = (
          surface?.querySelector('.wr-ds-title, .at-card-title, .bp-dmg-head')?.textContent || ''
        )
          .replace(/\s+/g, ' ')
          .trim();
        const msg = (surface?.querySelector('.wr-ds-message, .at-card-question')?.textContent || '')
          .replace(/\s+/g, ' ')
          .trim();
        promptText = title || msg || 'Your call';
      } else if (owner === 'opp') {
        const oppName = getOpponentName();
        promptText = oppName ? `${oppName} is deciding` : 'Opponent is deciding';
      }
      if (promptText) {
        if (promptEl.textContent !== promptText) promptEl.textContent = promptText;
        promptEl.hidden = false;
      } else {
        promptEl.hidden = true;
      }
    }

    // Mirror Endstep's live match clocks & optional idle timeout countdown
    const timersRow = hud.querySelector('.upkeep-phud-timers');
    const meClockCell = hud.querySelector('.upkeep-phud-clock--me');
    const oppClockCell = hud.querySelector('.upkeep-phud-clock--opp');
    const idleClockCell = hud.querySelector('.upkeep-phud-clock--idle');

    const meClockNode = document.querySelector('[data-testid="clock-me"]');
    const oppClockNode = document.querySelector('[data-testid="clock-opp"]');
    const idleNode = document.querySelector('[data-testid="idle-timeout-banner"]');
    const idleRemNode = idleNode?.querySelector('[data-testid="idle-timeout-remaining"]');

    const syncClockCell = (cell, valNode) => {
      if (!cell) return false;
      const text = (valNode?.textContent || '').trim();
      if (!text) {
        cell.hidden = true;
        return false;
      }
      const row = valNode.closest('.match-clock-row, [role="timer"]');
      const running = row?.getAttribute('data-running') === 'true' ? 'true' : 'false';
      const low = row?.getAttribute('data-low') === 'true' || row?.getAttribute('data-flagged') === 'true' ? 'true' : 'false';
      const valSpan = cell.querySelector('.upkeep-phud-clock-val');
      if (valSpan && valSpan.textContent !== text) valSpan.textContent = text;
      if (cell.dataset.running !== running) cell.dataset.running = running;
      if (cell.dataset.low !== low) cell.dataset.low = low;
      cell.hidden = false;
      return true;
    };

    const hasMeClock = syncClockCell(meClockCell, meClockNode);
    const hasOppClock = syncClockCell(oppClockCell, oppClockNode);
    let hasIdle = false;
    if (idleClockCell) {
      const idleText = (idleRemNode?.textContent || '').trim();
      if (idleText) {
        const valSpan = idleClockCell.querySelector('.upkeep-phud-clock-val');
        if (valSpan && valSpan.textContent !== idleText) valSpan.textContent = idleText;
        const isUrgent = idleNode?.getAttribute('data-urgent') === 'true' ? 'true' : 'false';
        if (idleClockCell.dataset.low !== isUrgent) idleClockCell.dataset.low = isUrgent;
        idleClockCell.hidden = false;
        hasIdle = true;
      } else {
        idleClockCell.hidden = true;
      }
    }

    if (timersRow) {
      timersRow.hidden = !(hasMeClock || hasOppClock || hasIdle);
    }

    // Keep within viewport if window resized while not dragging
    if (hud.dataset.dragging !== 'true') {
      const rect = hud.getBoundingClientRect();
      if (rect.width > 0) {
        const clamped = clampPriorityHudToViewport(hud, rect.left, rect.top);
        const nextL = `${clamped.left}px`;
        const nextT = `${clamped.top}px`;
        if (hud.style.left !== nextL) hud.style.left = nextL;
        if (hud.style.top !== nextT) hud.style.top = nextT;
      }
    }
  }

  function measureDecisionNaturalHeight(activeSurface) {
    if (!activeSurface) return 0;
    const bannerEl = activeSurface.querySelector('.wr-ds-banner, .pk-frame-head');
    const bodyEl = activeSurface.querySelector('.wr-ds-body, .pk-frame-body, .pk-body');
    const bannerH = bannerEl
      ? Math.max(24, Math.ceil(bannerEl.getBoundingClientRect().height || 28))
      : 28;

    if (!bodyEl) {
      return activeSurface.scrollHeight > 0 ? Math.ceil(activeSurface.scrollHeight) + 6 : 0;
    }

    const bodyStyle = window.getComputedStyle(bodyEl);
    const padTop = parseFloat(bodyStyle.paddingTop) || 9;
    const padBottom = parseFloat(bodyStyle.paddingBottom) || 9;
    const rowGap = parseFloat(bodyStyle.rowGap) || 0;

    let childrenSum = 0;
    let visibleCount = 0;
    let firstTop = null;
    let lastBottom = null;

    for (const ch of Array.from(bodyEl.children)) {
      const cr = ch.getBoundingClientRect();
      if (cr.height <= 0) continue;
      const cs = window.getComputedStyle(ch);
      const mt = parseFloat(cs.marginTop) || 0;
      const mb = parseFloat(cs.marginBottom) || 0;
      childrenSum += Math.ceil(cr.height + mt + mb);
      visibleCount += 1;
      const topEdge = cr.top - mt;
      const bottomEdge = cr.bottom + mb;
      if (firstTop === null || topEdge < firstTop) firstTop = topEdge;
      if (lastBottom === null || bottomEdge > lastBottom) lastBottom = bottomEdge;
    }

    const spanFromEdges =
      firstTop !== null && lastBottom !== null && lastBottom > firstTop
        ? Math.ceil(lastBottom - firstTop)
        : 0;
    const sumWithGaps = visibleCount > 0 ? childrenSum + Math.ceil(rowGap * Math.max(0, visibleCount - 1)) : 0;
    const childrenNaturalBody = Math.max(spanFromEdges, sumWithGaps) + Math.ceil(padTop + padBottom);
    const overflowScrollBody = bodyEl.scrollHeight > bodyEl.clientHeight + 2 ? Math.ceil(bodyEl.scrollHeight) : 0;
    const bodyNeeded = Math.max(childrenNaturalBody, overflowScrollBody);

    if (bodyNeeded > 0) {
      return bannerH + bodyNeeded + 6;
    }
    return bodyEl.scrollHeight > 0 ? bannerH + Math.ceil(bodyEl.scrollHeight) + 6 : 0;
  }

  function buildDecisionFingerprint(activeSurface, railWidth, totalSharedSpace) {
    if (!activeSurface) return `none|${Math.round(railWidth)}|${totalSharedSpace}`;
    const title = (activeSurface.querySelector('.wr-ds-title, .at-card-title')?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    const msg = (activeSurface.querySelector('.wr-ds-message, .at-card-question')?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    const btnCount = activeSurface.querySelectorAll('button').length;
    const inputCount = activeSurface.querySelectorAll('input, [role="checkbox"], [role="radio"], [role="option"]').length;
    const actionsText = (activeSurface.querySelector('.wr-ds-actions, .pk-frame-foot')?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    const isComplex = activeSurface.dataset.upkeepComplexDecision === 'true' ? '1' : '0';
    return [
      title,
      msg,
      actionsText.length,
      btnCount,
      inputCount,
      isComplex,
      Math.round(railWidth),
      totalSharedSpace,
    ].join('|');
  }

  function setRootPropIfChanged(root, prop, val) {
    if (root.style.getPropertyValue(prop) !== val) {
      root.style.setProperty(prop, val);
    }
  }

  function clearLeafTreeLeftRail() {
    const root = document.documentElement;
    delete root.dataset.upkeepLeafCompactAp;
    delete root.dataset.upkeepLeafCompactLog;
    [
      '--upkeep-leaf-ap-top',
      '--upkeep-leaf-ap-h',
      '--upkeep-leaf-dec-top',
      '--upkeep-leaf-dec-h',
      '--upkeep-leaf-log-h',
    ].forEach((prop) => root.style.removeProperty(prop));
    document.querySelectorAll('[data-upkeep-leaf-line]').forEach((el) => {
      delete el.dataset.upkeepLeafLine;
    });
    document.querySelectorAll('[data-upkeep-leaf-grip]').forEach((el) => {
      delete el.dataset.upkeepLeafGrip;
    });
  }

  function syncLeafTreeLeftRail() {
    const root = document.documentElement;
    const apLeaf = document.querySelector('.wr-leaf[data-leaf="autopass"]');
    const decLeaf = document.querySelector('.wr-leaf[data-leaf="decision"]');
    const logLeaf = document.querySelector('.wr-leaf[data-leaf="logArea"]');

    if (!apLeaf || !decLeaf) {
      clearLeafTreeLeftRail();
      return;
    }

    if (typeof MutationObserver !== 'undefined') {
      if (!leafStyleObserver) {
        leafStyleObserver = new MutationObserver(() => scheduleSync());
      }
      const phaseLeaf = document.querySelector('.wr-leaf[data-leaf="phase"]');
      [apLeaf, decLeaf, logLeaf, phaseLeaf].forEach((node) => {
        if (node && !observedLeafStyleNodes.has(node)) {
          observedLeafStyleNodes.add(node);
          leafStyleObserver.observe(node, { attributes: true, attributeFilter: ['style'] });
        }
      });
    }

    // Read Endstep's native inline geometry (immune to our CSS !important overrides)
    const apLeft = parseFloat(apLeaf.style.left);
    const apTop = parseFloat(apLeaf.style.top);
    const apH = parseFloat(apLeaf.style.height);
    const decLeft = parseFloat(decLeaf.style.left);
    const decTop = parseFloat(decLeaf.style.top);
    const decH = parseFloat(decLeaf.style.height);

    if (
      !Number.isFinite(apLeft) ||
      !Number.isFinite(apTop) ||
      !Number.isFinite(apH) ||
      !Number.isFinite(decLeft) ||
      !Number.isFinite(decTop) ||
      !Number.isFinite(decH)
    ) {
      clearLeafTreeLeftRail();
      return;
    }

    // Only compact when decision sits directly above autopass in the same column
    if (Math.abs(decLeft - apLeft) > 4 || Math.abs(decTop + decH - apTop) > 4) {
      clearLeafTreeLeftRail();
      return;
    }

    const apScroller = apLeaf.firstElementChild;
    const apContent =
      apScroller?.firstElementChild ||
      apLeaf.querySelector('[aria-label="Pass priority shortcuts"]');
    const measuredRectH = apContent ? apContent.getBoundingClientRect().height : 0;
    const measuredScrollH = apContent ? apContent.scrollHeight || 0 : 0;
    let contentH = Math.ceil(Math.max(measuredRectH, measuredScrollH));

    // Headless / pre-layout fallback only when our 1-row grid is explicitly active
    if (contentH <= 0) {
      if (apLeaf.querySelector('[data-upkeep-autopass-grid="true"]')) {
        contentH = 30;
      } else {
        clearLeafTreeLeftRail();
        return;
      }
    }

    const targetApH = Math.max(40, contentH + 12);
    const reclaim = Math.round(apH - targetApH);
    if (reclaim < 16) {
      clearLeafTreeLeftRail();
      return;
    }

    const apBottom = apTop + apH;
    const newApH = targetApH;
    const newApTop = apBottom - newApH;

    const logLeft = logLeaf ? parseFloat(logLeaf.style.left) : NaN;
    const logTop = logLeaf ? parseFloat(logLeaf.style.top) : NaN;
    const logH = logLeaf ? parseFloat(logLeaf.style.height) : NaN;
    const hasStackedLog = Boolean(
      logLeaf &&
        Number.isFinite(logLeft) &&
        Number.isFinite(logTop) &&
        Number.isFinite(logH) &&
        Math.abs(logLeft - decLeft) <= 4 &&
        Math.abs(logTop + logH - decTop) <= 4
    );

    const newDecH = hasStackedLog ? decH : newApTop - decTop;
    const newDecTop = hasStackedLog ? newApTop - newDecH : decTop;
    const newLogH = hasStackedLog ? newDecTop - logTop : 0;

    const setVar = (name, val) => {
      if (root.style.getPropertyValue(name) !== val) {
        root.style.setProperty(name, val);
      }
    };

    setVar('--upkeep-leaf-ap-top', `${Math.round(newApTop)}px`);
    setVar('--upkeep-leaf-ap-h', `${Math.round(newApH)}px`);
    setVar('--upkeep-leaf-dec-top', `${Math.round(newDecTop)}px`);
    setVar('--upkeep-leaf-dec-h', `${Math.round(newDecH)}px`);
    if (hasStackedLog) {
      setVar('--upkeep-leaf-log-h', `${Math.round(newLogH)}px`);
      root.dataset.upkeepLeafCompactLog = 'true';
    } else {
      root.style.removeProperty('--upkeep-leaf-log-h');
      root.dataset.upkeepLeafCompactLog = 'false';
    }
    root.dataset.upkeepLeafCompactAp = 'true';

    // Realign the matching Leaf-Tree hairlines and resize grips in the same column
    const layoutRoot = apLeaf.closest('.wr-layout-root') || apLeaf.parentElement;
    if (layoutRoot) {
      layoutRoot.querySelectorAll('.wr-leaf-line').forEach((line) => {
        const lLeft = parseFloat(line.style.left);
        const lTop = parseFloat(line.style.top);
        const lH = parseFloat(line.style.height);
        if (Number.isFinite(lLeft) && Number.isFinite(lTop) && lH <= 2 && Math.abs(lLeft - apLeft) <= 4) {
          if (Math.abs(lTop - (apTop - 1)) <= 2) {
            line.dataset.upkeepLeafLine = 'dec-ap';
            return;
          }
          if (hasStackedLog && Math.abs(lTop - (decTop - 1)) <= 2) {
            line.dataset.upkeepLeafLine = 'log-dec';
            return;
          }
        }
        if (line.dataset.upkeepLeafLine) delete line.dataset.upkeepLeafLine;
      });

      layoutRoot.querySelectorAll('.wr-grip--row').forEach((grip) => {
        const gLeft = parseFloat(grip.style.left);
        const gTop = parseFloat(grip.style.top);
        if (Number.isFinite(gLeft) && Number.isFinite(gTop) && Math.abs(gLeft - apLeft) <= 4) {
          if (Math.abs(gTop - apTop) <= 2) {
            grip.dataset.upkeepLeafGrip = 'dec-ap';
            return;
          }
          if (hasStackedLog && Math.abs(gTop - decTop) <= 2) {
            grip.dataset.upkeepLeafGrip = 'log-dec';
            return;
          }
        }
        if (grip.dataset.upkeepLeafGrip) delete grip.dataset.upkeepLeafGrip;
      });
    }
  }

  function clearSwappedGyLogState() {
    const root = document.documentElement;
    delete root.dataset.upkeepSwapReady;
    delete root.dataset.upkeepGySqueezed;
    [
      '--upkeep-swap-gy-left',
      '--upkeep-swap-gy-top',
      '--upkeep-swap-gy-width',
      '--upkeep-swap-gy-height',
      '--upkeep-swap-log-left',
      '--upkeep-swap-log-top',
      '--upkeep-swap-log-width',
      '--upkeep-swap-log-height',
    ].forEach((prop) => root.style.removeProperty(prop));
  }

  function computeRightRailBodySlot() {
    const rightRail = getRightRailContainer();
    if (!rightRail) return null;
    const rightRect = rightRail.getBoundingClientRect();
    if (rightRect.width < 80 || rightRect.height < 80) return null;

    let slotTop = Math.round(rightRect.top + 6);
    let slotBottom = Math.round(rightRect.bottom - 6);

    for (const child of Array.from(rightRail.children)) {
      if (
        child.id === 'upkeep-graveyards-dock' ||
        child.hasAttribute('data-gamelog-panel') ||
        child.getAttribute('data-leaf') === 'logArea'
      ) {
        continue;
      }
      const cr = child.getBoundingClientRect();
      if (cr.width <= 0 || cr.height <= 0) continue;

      const isPhaseBar = child.matches('.wr-phase-bar') || Boolean(child.querySelector('.wr-phase-bar'));
      const isHold =
        child.matches('button[data-testid="hold-priority-chip"]') ||
        Boolean(child.querySelector('button[data-testid="hold-priority-chip"]'));
      const isReveals =
        child.matches('button[data-testid="reveals-button"]') ||
        Boolean(child.querySelector('button[data-testid="reveals-button"]'));

      if (isPhaseBar) {
        if (cr.bottom < slotBottom - 40) {
          slotTop = Math.max(slotTop, Math.round(cr.bottom + 6));
        }
      } else if (isHold) {
        if (cr.top > slotTop + 40) {
          slotBottom = Math.min(slotBottom, Math.round(cr.top - 6));
        }
      } else if (isReveals) {
        if (cr.top < rightRect.top + rightRect.height * 0.5) {
          slotTop = Math.max(slotTop, Math.round(cr.bottom + 6));
        } else {
          slotBottom = Math.min(slotBottom, Math.round(cr.top - 6));
        }
      } else if (cr.bottom < rightRect.top + rightRect.height * 0.45) {
        slotTop = Math.max(slotTop, Math.round(cr.bottom + 6));
      } else if (cr.top > rightRect.top + rightRect.height * 0.65) {
        slotBottom = Math.min(slotBottom, Math.round(cr.top - 6));
      }
    }

    return {
      left: Math.round(rightRect.left + 6),
      top: slotTop,
      width: Math.max(120, Math.round(rightRect.width - 12)),
      height: Math.max(0, slotBottom - slotTop),
    };
  }

  function syncLeafTreeSwapGeometry() {
    const root = document.documentElement;
    if (!config.swapGraveyardAndLog) {
      clearSwappedGyLogState();
      return;
    }

    const logLeaf = document.querySelector('.wr-leaf[data-leaf="logArea"]');
    const rightSlot = computeRightRailBodySlot();
    if (!logLeaf || !rightSlot || rightSlot.height < 48) {
      clearSwappedGyLogState();
      return;
    }

    // Read Endstep's untouched native inline geometry for the left-rail logArea slot (zero feedback loop)
    const nativeLeft = parseFloat(logLeaf.style.left);
    const nativeTop = parseFloat(logLeaf.style.top);
    const nativeWidth = parseFloat(logLeaf.style.width);
    const nativeHeight = parseFloat(logLeaf.style.height);
    if (
      !Number.isFinite(nativeLeft) ||
      !Number.isFinite(nativeTop) ||
      !Number.isFinite(nativeWidth) ||
      !Number.isFinite(nativeHeight) ||
      nativeWidth < 80
    ) {
      clearSwappedGyLogState();
      return;
    }

    const compactLogH =
      root.dataset.upkeepLeafCompactAp === 'true' && root.dataset.upkeepLeafCompactLog === 'true'
        ? parseFloat(root.style.getPropertyValue('--upkeep-leaf-log-h'))
        : NaN;
    const effectiveH = Number.isFinite(compactLogH) && compactLogH > 0 ? compactLogH : nativeHeight;

    const layoutRoot = logLeaf.closest('.wr-layout-root') || logLeaf.parentElement;
    const layoutRect = layoutRoot ? layoutRoot.getBoundingClientRect() : { left: 0, top: 0 };

    const gyLeft = Math.round(layoutRect.left + nativeLeft + 6);
    const gyTop = Math.round(layoutRect.top + nativeTop + 4);
    const gyWidth = Math.max(120, Math.round(nativeWidth - 12));
    const gyHeight = Math.max(0, Math.round(effectiveH - 8));

    setRootPropIfChanged(root, '--upkeep-swap-gy-left', `${gyLeft}px`);
    setRootPropIfChanged(root, '--upkeep-swap-gy-top', `${gyTop}px`);
    setRootPropIfChanged(root, '--upkeep-swap-gy-width', `${gyWidth}px`);
    setRootPropIfChanged(root, '--upkeep-swap-gy-height', `${gyHeight}px`);
    setRootPropIfChanged(root, '--upkeep-swap-log-left', `${rightSlot.left}px`);
    setRootPropIfChanged(root, '--upkeep-swap-log-top', `${rightSlot.top}px`);
    setRootPropIfChanged(root, '--upkeep-swap-log-width', `${rightSlot.width}px`);
    setRootPropIfChanged(root, '--upkeep-swap-log-height', `${rightSlot.height}px`);
    root.dataset.upkeepGySqueezed = gyHeight < 64 ? 'true' : 'false';
    root.dataset.upkeepSwapReady = 'true';
  }

  function parseRevealCardEntries(ariaLabel, lineText, detailText, fanNames, overflowCount) {
    const cleanAria = String(ariaLabel || '').replace(/\s+/g, ' ').trim();
    const cleanLine = String(lineText || '').replace(/\s+/g, ' ').trim();
    const cleanDetail = String(detailText || '').replace(/\s+/g, ' ').trim();

    let rawList = '';
    let tailNote = '';

    if (cleanAria) {
      let body = '';
      if (cleanLine && cleanAria.toLowerCase().startsWith(`${cleanLine.toLowerCase()}: `)) {
        body = cleanAria.slice(cleanLine.length + 2).trim();
      } else {
        let colonIdx = -1;
        if (fanNames.length > 0) {
          const firstPos = cleanAria.toLowerCase().indexOf(fanNames[0].toLowerCase());
          if (firstPos > 0) {
            colonIdx = cleanAria.lastIndexOf(': ', firstPos);
          }
        }
        if (colonIdx < 0) {
          const revealMatch = cleanAria.match(/(?:revealed|looked at|moved|milled|exiled|discarded|put)[^:]*:/i);
          if (revealMatch && typeof revealMatch.index === 'number') {
            colonIdx = revealMatch.index + revealMatch[0].length - 1;
          } else {
            colonIdx = cleanAria.indexOf(': ');
          }
        }
        if (colonIdx >= 0) {
          body = cleanAria.slice(colonIdx + 1).trim();
        }
      }

      if (body) {
        const semiIdx = body.indexOf('; ');
        if (semiIdx >= 0) {
          rawList = body.slice(0, semiIdx).trim();
          tailNote = body.slice(semiIdx + 2).trim();
        } else {
          rawList = body;
        }
      }
    }

    if (!rawList) {
      const names = fanNames.filter(Boolean);
      if (overflowCount) tailNote = overflowCount;
      return { names, tailNote };
    }

    // Protect known MTG card names containing commas (e.g. "Atraxa, Grand Unifier") before splitting on ", "
    const commaNamesSet = new Set();
    for (const fn of fanNames) {
      if (fn && fn.includes(',')) commaNamesSet.add(fn);
    }
    if (cleanDetail) {
      for (const seg of cleanDetail.split(/\s*·\s*/)) {
        const trimmed = seg.trim();
        if (trimmed && trimmed.includes(',')) commaNamesSet.add(trimmed);
      }
    }
    cardMetaCache.any.forEach((meta, key) => {
      const displayName = meta?.name || key;
      if (displayName && displayName.includes(',')) commaNamesSet.add(displayName);
    });
    const commaNames = Array.from(commaNamesSet).sort((a, b) => b.length - a.length);

    let masked = rawList;
    const placeholders = [];
    for (const cname of commaNames) {
      const escaped = cname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(escaped, 'gi');
      masked = masked.replace(re, (match) => {
        const token = `\u0001${placeholders.length}\u0001`;
        placeholders.push(match);
        return token;
      });
    }

    const names = masked
      .split(/,\s+/)
      .map((part) =>
        part
          .replace(/\u0001(\d+)\u0001/g, (_, idx) => placeholders[Number(idx)] || '')
          .replace(/\.+$/, '')
          .trim()
      )
      .filter((n) => n && !/^\+\d+$/.test(n));

    return { names: names.length > 0 ? names : fanNames.filter(Boolean), tailNote };
  }

  function syncLogTextReveals() {
    if (!config.enabled || !config.textOnlyLogReveals) {
      document.querySelectorAll('.upkeep-log-reveal-cards').forEach((n) => n.remove());
      return;
    }

    const noticeRows = document.querySelectorAll(
      ':is([data-gamelog-panel], [data-zone="gamelog-display"], [data-leaf="logArea"], [data-log-area]) [data-testid="notice-row"]'
    );

    noticeRows.forEach((row) => {
      const isRich = row.getAttribute('data-rich') === 'true';
      const fanEl = row.querySelector('[data-testid="notice-card-fan"]');
      const existing = row.querySelector('.upkeep-log-reveal-cards');

      // Once Endstep transitions data-rich off (and natively renders card names in .gl-line), remove our node
      if (!isRich || !fanEl) {
        if (existing) existing.remove();
        return;
      }

      const fanImgMap = new Map();
      const fanNames = [];
      fanEl.querySelectorAll('[data-testid="notice-fan-card"] img, img').forEach((img) => {
        const src = img.getAttribute('src') || '';
        let name = (img.getAttribute('alt') || '').trim();
        if (!name && src) {
          try {
            const u = new URL(src, window.location.origin);
            name = (u.searchParams.get('name') || '').trim();
          } catch (_) {}
        }
        if (name && name !== 'Hidden card' && !name.startsWith('{')) {
          fanNames.push(name);
          if (src) fanImgMap.set(name.toLowerCase(), src);
        }
      });

      const overflowEl = fanEl.querySelector('[data-testid="notice-fan-count"]');
      const overflowCount = (overflowEl?.textContent || '').trim();
      const ariaLabel = row.getAttribute('aria-label') || '';
      const lineEl = row.querySelector('.gl-line');
      const detailEl = row.querySelector('[data-testid="notice-row-detail"]');
      const lineText = (lineEl?.textContent || '').trim();
      const detailText = (detailEl?.textContent || '').trim();

      const { names, tailNote } = parseRevealCardEntries(ariaLabel, lineText, detailText, fanNames, overflowCount);
      if (names.length === 0 && !tailNote) {
        if (existing) existing.remove();
        return;
      }

      // Skip injecting if every card name is already visible in .gl-line or [data-testid="notice-row-detail"]
      const combinedLower = `${lineText} ${detailText}`.toLowerCase();
      const allAlreadyShown =
        names.length > 0 &&
        !tailNote &&
        names.every((n) => combinedLower.includes(n.toLowerCase()));
      if (allAlreadyShown) {
        if (existing) existing.remove();
        return;
      }

      const sig = `${names.join('|')}||${tailNote}`;
      if (existing && existing.dataset.upkeepSig === sig) return;

      const host = row.querySelector('.min-w-0.flex-1') || lineEl?.parentElement || row;
      const listSpan = existing || document.createElement('span');
      listSpan.className = 'upkeep-log-reveal-cards';
      listSpan.dataset.upkeepSig = sig;
      while (listSpan.firstChild) listSpan.removeChild(listSpan.firstChild);

      names.forEach((cardName, idx) => {
        if (idx > 0) {
          listSpan.appendChild(document.createTextNode(', '));
        }
        const cardEl = document.createElement('span');
        cardEl.className = 'upkeep-log-reveal-card';
        cardEl.textContent = cardName;
        const lower = cardName.toLowerCase();
        const imgUrl =
          fanImgMap.get(lower) || lookupCardMeta('any', cardName)?.imageUrl || toCardImageUrl(cardName);
        cardEl.addEventListener('mouseenter', () =>
          showCardZoom(imgUrl, cardName, config.swapGraveyardAndLog ? 'right' : 'left')
        );
        cardEl.addEventListener('mouseleave', hideCardZoom);
        listSpan.appendChild(cardEl);
      });

      if (tailNote) {
        const noteEl = document.createElement('span');
        noteEl.className = 'upkeep-log-reveal-note';
        noteEl.textContent = names.length > 0 ? ` (${tailNote})` : tailNote;
        listSpan.appendChild(noteEl);
      }

      if (listSpan.parentElement !== host) {
        host.appendChild(listSpan);
      }
    });
  }

  function syncLogDockGeometry() {
    const root = document.documentElement;
    if (!config.enabled || !isGameRoute()) {
      root.dataset.upkeepLogsDocked = 'false';
      lastValidLogGeom = null;
      clearLeafTreeLeftRail();
      clearSwappedGyLogState();
      return;
    }

    const leftRail = document.querySelector('aside.wr-rail-left');
    const nativeLogArea = getNativeLogArea();
    const floatingLogPanel = document.querySelector('[data-gamelog-panel], [data-zone="gamelog-display"]');
    const savedLogFloating = Boolean(
      isWindowPersistenceActive() &&
        config.windowPersistence?.zones?.gamelog?.persistState &&
        getActiveLayoutProfile()?.windows?.gamelog?.state === 'floating'
    );

    // Endstep Leaf-Tree layout natively places both [data-leaf="decision"] and [data-leaf="logArea"]
    // with its own ResizeObserver solver — cooperate and reclaim compact Auto-Pass vertical slack.
    if (!leftRail && (isLeafTreeLayout() || nativeLogArea)) {
      root.dataset.upkeepLogsDocked = 'false';
      root.dataset.upkeepLogSqueezed = 'false';
      root.style.removeProperty('--upkeep-ds-height');
      root.style.removeProperty('--upkeep-ds-max-height');
      lastValidLogGeom = null;
      lastDecisionFingerprint = '';
      lastDecisionStableHeight = 0;

      syncLeafTreeLeftRail();
      syncLeafTreeSwapGeometry();

      if (nativeLogArea) {
        enhanceLogPanelControls(nativeLogArea, { allowDockBtn: false });
      }
      if (floatingLogPanel) {
        enhanceLogPanelControls(floatingLogPanel, { allowDockBtn: false });
      } else if (!nativeLogArea && (config.autoOpenLogsLeft || savedLogFloating) && !userClosedLog && logAutoOpenAttempts < 8) {
        const openBtn = findNativeLogOpenButton();
        if (openBtn) {
          logAutoOpenAttempts += 1;
          openBtn.click();
        }
      }
      return;
    }

    clearLeafTreeLeftRail();

    const { topPlate: oppPlate, bottomPlate: selfPlate } = getRailPlates(leftRail);
    const pendingGroup = leftRail?.querySelector('[aria-label="Pending actions"]');
    const autoPassEl = pendingGroup?.querySelector('[aria-label="Pass priority shortcuts"]');

    const logPanel = floatingLogPanel || querySafe(config.selectors.logsPanel);
    if (!logPanel) {
      if ((config.autoOpenLogsLeft || savedLogFloating) && !userClosedLog && logAutoOpenAttempts < 8) {
        const openBtn = findNativeLogOpenButton();
        if (openBtn) {
          logAutoOpenAttempts += 1;
          openBtn.click();
        }
      }
    } else {
      enhanceLogPanelControls(logPanel, { allowDockBtn: true });
    }

    const swapActive = Boolean(config.swapGraveyardAndLog);
    const wantsLogDocked = Boolean(logPanel && config.autoOpenLogsLeft && !userUndockedLog);
    const wantsGyInLeftRail = Boolean(
      swapActive && config.alwaysShowOpponentGraveyard && gyVisible && gyDockMode === 'docked'
    );

    if (!swapActive) {
      clearSwappedGyLogState();
    }

    // If leftRail or all of its anchors momentarily unmount during a React re-render, keep last valid docked geometry
    // so the Game Log NEVER teleports back and forth. Note: Commander / multiplayer games intentionally have NO
    // oppPlate inside aside.wr-rail-left (opponents sit above the board), so only selfPlate/pendingGroup are present.
    if (!leftRail || (!oppPlate && !selfPlate && !pendingGroup)) {
      if (wantsLogDocked && lastValidLogGeom) {
        root.dataset.upkeepLogsDocked = 'true';
      } else {
        root.dataset.upkeepLogsDocked = 'false';
      }
      return;
    }

    const railRect = leftRail.getBoundingClientRect();
    const oppRect = oppPlate?.getBoundingClientRect() || null;
    const pendingRect = pendingGroup?.getBoundingClientRect() || null;
    const selfRect = selfPlate?.getBoundingClientRect() || null;
    const autoPassRect = autoPassEl?.getBoundingClientRect() || null;

    // Ignore transient zero-rect frames during layout recalculations
    if (railRect.width === 0 || railRect.height === 0 || (oppPlate && oppRect && oppRect.height === 0)) {
      if (wantsLogDocked && lastValidLogGeom) {
        root.dataset.upkeepLogsDocked = 'true';
      }
      return;
    }

    // Preserve a reasonable fallback height for auto-pass while never under-measuring wrapped bars
    if (autoPassRect && autoPassRect.height >= 24 && autoPassRect.height <= 140) {
      cachedAutoPassHeight = Math.min(140, Math.max(28, Math.round(autoPassRect.height)));
    }

    const LOG_TOP_GAP = 6;
    const LOG_DECISION_GAP = 6;
    const PENDING_PAD_BOTTOM = 6;
    const STACK_ITEM_GAP = 6;

    // Clamp the bottom boundary to selfPlate.top (or rail bottom) so an oversized frame can never
    // trigger a runaway height feedback loop.
    const hardBottomY = Math.round(
      selfRect && selfRect.height > 0 ? selfRect.top : railRect.bottom - 2
    );

    let topY = Math.round(railRect.top + LOG_TOP_GAP);
    if (oppRect && oppRect.height > 0 && oppRect.bottom < hardBottomY - 40) {
      topY = Math.round(oppRect.bottom + LOG_TOP_GAP);
    } else if (!oppPlate) {
      // In Commander / multiplayer there is no top opponent plate in the left rail; skip only compact
      // non-empty header children (never flex spacers) that sit above Pending actions.
      for (const child of Array.from(leftRail.children)) {
        if (child === pendingGroup || child === selfPlate || child.hasAttribute('data-gamelog-panel')) break;
        if (pendingGroup && child.contains(pendingGroup)) break;
        if (selfPlate && child.contains(selfPlate)) continue;
        const cr = child.getBoundingClientRect();
        if (
          cr.height > 0 &&
          cr.height < railRect.height * 0.35 &&
          cr.bottom < hardBottomY - 80 &&
          (child.textContent || '').trim().length > 0
        ) {
          topY = Math.max(topY, Math.round(cr.bottom + LOG_TOP_GAP));
        }
      }
    }

    // Sanity guard: if geometry is inverted or momentarily collapsed, clear overrides so CSS fallback keeps
    // the Decision dialogue visible instead of crushing it to 0px.
    if (hardBottomY - topY < 80) {
      root.style.removeProperty('--upkeep-ds-height');
      root.style.removeProperty('--upkeep-ds-max-height');
      if (wantsLogDocked && lastValidLogGeom) {
        root.dataset.upkeepLogsDocked = 'true';
      } else {
        root.dataset.upkeepLogsDocked = 'false';
      }
      return;
    }

    const hasPendingControls = Boolean(pendingGroup);
    const pendingBottomY =
      hasPendingControls && pendingRect && pendingRect.height > 0 && pendingRect.bottom > topY + 20
        ? Math.min(Math.round(pendingRect.bottom), hardBottomY)
        : hardBottomY;
    // Always anchor the top of the decision slot to topY (never pendingRect.top) so a content-sized
    // Pending actions container can never deadlock maxDecisionSpace at 0px when empty or transitioning.
    const pendingSlotTopY = topY;

    // Live Endstep renders active left-rail decisions with role="dialog" — never exclude [role="dialog"] here!
    const activeSurface =
      leftRail.querySelector('[aria-label="Pending actions"] [data-zone="decision-surface"]:not([role="status"])') ||
      leftRail.querySelector('[data-zone="decision-surface"]:not([role="status"])');
    const anySurface =
      activeSurface ||
      leftRail.querySelector(
        '[aria-label="Pending actions"] [data-zone="decision-surface"], [aria-label="Pending actions"] [data-upkeep-waiting="true"]'
      );

    // Measure ALL non-decision siblings inside Pending actions (Auto-Pass shortcuts, active auto-pass banner,
    // IdleTimeout banner, etc.) so they can never push the decision/input window up behind the log or opp plate.
    const pendingInner = hasPendingControls ? pendingGroup.firstElementChild || pendingGroup : null;
    let nonDecisionHeight = 0;
    let nonDecisionCount = 0;
    if (pendingInner) {
      for (const child of Array.from(pendingInner.children)) {
        if (child === anySurface) continue;
        if (anySurface && child.contains(anySurface)) continue;
        const r = child.getBoundingClientRect();
        if (r.height > 0) {
          nonDecisionHeight += Math.ceil(r.height);
          nonDecisionCount += 1;
        } else if (child === autoPassEl) {
          nonDecisionHeight += cachedAutoPassHeight;
          nonDecisionCount += 1;
        }
      }
    } else if (hasPendingControls && autoPassEl) {
      nonDecisionHeight = cachedAutoPassHeight;
      nonDecisionCount = 1;
    }

    const stackGaps = hasPendingControls ? nonDecisionCount * STACK_ITEM_GAP : 0;
    const pendingOverhead = hasPendingControls ? nonDecisionHeight + stackGaps + PENDING_PAD_BOTTOM : 0;
    const maxDecisionSpace = hasPendingControls
      ? Math.max(0, Math.floor(pendingBottomY - pendingSlotTopY - pendingOverhead))
      : 0;

    // In swapped mode, the right rail hosts the docked Game Log while the left rail hosts the Dual Graveyards.
    if (swapActive) {
      const rightSlot = computeRightRailBodySlot();
      if (wantsLogDocked && rightSlot && rightSlot.width >= 120) {
        lastValidLogGeom = rightSlot;
        if (root.dataset.upkeepLogsDocked !== 'true') root.dataset.upkeepLogsDocked = 'true';
        const nextSqueezed = rightSlot.height < 48 ? 'true' : 'false';
        if (root.dataset.upkeepLogSqueezed !== nextSqueezed) root.dataset.upkeepLogSqueezed = nextSqueezed;
        setRootPropIfChanged(root, '--upkeep-log-left', `${rightSlot.left}px`);
        setRootPropIfChanged(root, '--upkeep-log-top', `${rightSlot.top}px`);
        setRootPropIfChanged(root, '--upkeep-log-width', `${rightSlot.width}px`);
        setRootPropIfChanged(root, '--upkeep-log-height', `${rightSlot.height}px`);
      } else {
        root.dataset.upkeepLogsDocked = 'false';
        root.dataset.upkeepLogSqueezed = 'false';
      }
    }

    // Reserve the left-rail middle slot for either Game Log (default) or Dual Graveyards (swapped)
    const needsLeftMiddleSlot = swapActive
      ? wantsGyInLeftRail && railRect.width >= 120
      : wantsLogDocked && railRect.width >= 120;

    if (!needsLeftMiddleSlot) {
      if (!swapActive) {
        root.dataset.upkeepLogsDocked = 'false';
        root.dataset.upkeepLogSqueezed = 'false';
      } else {
        delete root.dataset.upkeepSwapReady;
        delete root.dataset.upkeepGySqueezed;
      }
      lastDecisionFingerprint = '';
      lastDecisionStableHeight = 0;
      // Middle slot is empty: size Decision cleanly within the available vertical slot
      if (hasPendingControls && maxDecisionSpace > 0) {
        const naturalNeeded = measureDecisionNaturalHeight(activeSurface);
        const undockedHeight =
          !oppPlate && maxDecisionSpace > 360
            ? Math.min(maxDecisionSpace, Math.max(268, naturalNeeded))
            : maxDecisionSpace;
        setRootPropIfChanged(root, '--upkeep-ds-height', `${undockedHeight}px`);
        setRootPropIfChanged(root, '--upkeep-ds-max-height', `${maxDecisionSpace}px`);
      } else if (hasPendingControls) {
        root.style.removeProperty('--upkeep-ds-height');
        root.style.removeProperty('--upkeep-ds-max-height');
      }
      return;
    }

    const totalSharedSpace = hasPendingControls
      ? Math.max(0, Math.floor(pendingBottomY - topY - pendingOverhead - LOG_DECISION_GAP))
      : Math.max(0, Math.floor(pendingBottomY - topY));

    let fixedDecisionHeight = 0;
    if (hasPendingControls) {
      const isComplexSurface = Boolean(
        activeSurface && activeSurface.dataset.upkeepComplexDecision === 'true'
      );

      // Consistent margin- & padding-inclusive measurement (fixes Issue #21 mana-payment jitter)
      const naturalNeeded = measureDecisionNaturalHeight(activeSurface);

      let minLogHeight = 0;
      if (totalSharedSpace >= 380) {
        minLogHeight = isComplexSurface ? 72 : 110;
      } else if (totalSharedSpace >= 260) {
        minLogHeight = isComplexSurface ? 64 : 88;
      } else if (totalSharedSpace >= 190) {
        minLogHeight = 56;
      }

      const maxDecisionCap = Math.min(maxDecisionSpace, Math.max(0, totalSharedSpace - minLogHeight));
      const comfortableBase = Math.min(340, Math.max(180, Math.round(totalSharedSpace * 0.48)));
      const desiredDecision = naturalNeeded > comfortableBase ? naturalNeeded : comfortableBase;

      fixedDecisionHeight =
        totalSharedSpace < 190
          ? Math.min(maxDecisionSpace, totalSharedSpace)
          : Math.min(maxDecisionCap, Math.max(0, desiredDecision));

      // Anti-jitter monotonic stabilizer: while the prompt content & viewport budget are unchanged,
      // allow height to grow if needed but NEVER oscillate back down frame-to-frame (Issue #21).
      const promptFp = buildDecisionFingerprint(activeSurface, railRect.width, totalSharedSpace);
      const upperBound = totalSharedSpace < 190 ? Math.min(maxDecisionSpace, totalSharedSpace) : maxDecisionCap;
      if (promptFp === lastDecisionFingerprint && lastDecisionStableHeight > 0) {
        fixedDecisionHeight = Math.min(upperBound, Math.max(fixedDecisionHeight, lastDecisionStableHeight));
        lastDecisionStableHeight = fixedDecisionHeight;
      } else {
        lastDecisionFingerprint = promptFp;
        lastDecisionStableHeight = fixedDecisionHeight;
      }

      setRootPropIfChanged(root, '--upkeep-ds-height', `${fixedDecisionHeight}px`);
      setRootPropIfChanged(root, '--upkeep-ds-max-height', `${fixedDecisionHeight}px`);
    } else {
      lastDecisionFingerprint = '';
      lastDecisionStableHeight = 0;
    }

    // Strict zero-overlap invariant: slotTop + availHeight <= expectedDecisionTop - LOG_DECISION_GAP
    const expectedDecisionTop = hasPendingControls
      ? pendingBottomY - pendingOverhead - fixedDecisionHeight
      : pendingBottomY;
    const maxSlotWithoutOverlap = Math.max(
      0,
      Math.floor(expectedDecisionTop - topY - (hasPendingControls ? LOG_DECISION_GAP : 0))
    );
    const availHeight = hasPendingControls
      ? Math.min(maxSlotWithoutOverlap, Math.max(0, totalSharedSpace - fixedDecisionHeight))
      : maxSlotWithoutOverlap;
    const slotLeft = Math.round(railRect.left + 6);
    const slotWidth = Math.max(140, Math.round(railRect.width - 12));

    if (swapActive) {
      setRootPropIfChanged(root, '--upkeep-swap-gy-left', `${slotLeft}px`);
      setRootPropIfChanged(root, '--upkeep-swap-gy-top', `${topY}px`);
      setRootPropIfChanged(root, '--upkeep-swap-gy-width', `${slotWidth}px`);
      setRootPropIfChanged(root, '--upkeep-swap-gy-height', `${availHeight}px`);
      root.dataset.upkeepGySqueezed = availHeight < 64 ? 'true' : 'false';
      root.dataset.upkeepSwapReady = 'true';
    } else {
      lastValidLogGeom = { left: slotLeft, top: topY, width: slotWidth, height: availHeight };
      if (root.dataset.upkeepLogsDocked !== 'true') root.dataset.upkeepLogsDocked = 'true';
      const nextSqueezed = availHeight < 48 ? 'true' : 'false';
      if (root.dataset.upkeepLogSqueezed !== nextSqueezed) root.dataset.upkeepLogSqueezed = nextSqueezed;
      setRootPropIfChanged(root, '--upkeep-log-left', `${slotLeft}px`);
      setRootPropIfChanged(root, '--upkeep-log-top', `${topY}px`);
      setRootPropIfChanged(root, '--upkeep-log-width', `${slotWidth}px`);
      setRootPropIfChanged(root, '--upkeep-log-height', `${availHeight}px`);
    }
  }

  // ==========================================================================
  // DETECT & POSITION "THE STACK" TOP-LEFT OF BATTLEFIELD
  // ==========================================================================
  function findStackPanel() {
    const explicit = document.querySelector(
      '[data-stack-panel], [data-zone*="stack" i], [role="region"][aria-label*="stack" i], [role="dialog"][aria-label*="stack" i]'
    );
    if (explicit && !explicit.closest('#upkeep-graveyards-dock') && !explicit.hasAttribute('data-gamelog-panel')) {
      return explicit;
    }

    const candidates = document.querySelectorAll('[data-testid="game-root"] > div, #root > div, body > div');
    for (const el of candidates) {
      if (el.id === 'upkeep-graveyards-dock' || el.id === 'upkeep-card-zoom') continue;
      if (el.hasAttribute('data-gamelog-panel')) continue;
      if (el.classList.contains('wr-main-col') || el.classList.contains('vfx-layer')) continue;
      const st = window.getComputedStyle(el);
      if (st.position !== 'fixed' && st.position !== 'absolute') continue;
      const header = el.firstElementChild;
      const headerText = (header?.textContent || '').replace(/\s+/g, ' ').trim();
      if (/^⋮*⋮?\s*the stack\b/i.test(headerText) || /^the stack\s*\d*$/i.test(headerText)) {
        return el;
      }
    }
    return null;
  }

  function syncStackPanel() {
    const mainCol = getBoardContainer();
    if (mainCol) {
      const rect = mainCol.getBoundingClientRect();
      document.documentElement.style.setProperty('--upkeep-stack-left', `${Math.round(rect.left + 10)}px`);
      document.documentElement.style.setProperty('--upkeep-stack-top', `${Math.round(rect.top + 8)}px`);
    }

    const stackEl = findStackPanel();
    if (!stackEl) return;

    if (stackEl.dataset.upkeepPanel !== 'stack') {
      stackEl.dataset.upkeepPanel = 'stack';
    }

    // If Window Persistence has a saved Stack location, never let anchorStackTopLeft override it
    if (isWindowPersistenceActive() && config.windowPersistence?.zones?.stack?.persistPosition) {
      const savedStack = getActiveLayoutProfile()?.windows?.stack;
      if (savedStack?.position) {
        stackEl.dataset.upkeepUserMoved = 'true';
      }
    }

    if (stackEl.dataset.upkeepDragBound !== 'true') {
      stackEl.dataset.upkeepDragBound = 'true';
      const titlebar = stackEl.firstElementChild || stackEl;
      titlebar.addEventListener(
        'pointerdown',
        () => {
          stackEl.dataset.upkeepUserMoved = 'true';
        },
        { passive: true }
      );
    }
  }

  // ==========================================================================
  // POSITION GAME NOTICES ON RIGHT EDGE OF BATTLEFIELD (LEFT OF RIGHT RAIL)
  // ==========================================================================
  function syncGameNoticesPosition() {
    const root = document.documentElement;
    const mainCol = getBoardContainer();
    const rightRail = getRightRailContainer();
    if (!mainCol && !rightRail) return;

    const vw = window.innerWidth;
    const mainRect = mainCol?.getBoundingClientRect();
    const railRect = rightRail?.getBoundingClientRect();

    let rightOffset = 16;
    if (mainRect && mainRect.width > 120) {
      rightOffset = Math.max(12, Math.round(vw - mainRect.right + 12));
    } else if (railRect && railRect.width > 0) {
      rightOffset = Math.round(railRect.width + 12);
    }

    // If user undocked graveyards onto the battlefield, keep notices clear of it too
    const gyDock = document.getElementById('upkeep-graveyards-dock');
    if (gyDock && gyDock.dataset.mode === 'floating' && gyDock.dataset.hidden !== 'true') {
      const gyRect = gyDock.getBoundingClientRect();
      if (gyRect.width > 0) {
        rightOffset = Math.max(rightOffset, Math.round(vw - gyRect.left + 12));
      }
    }

    rightOffset = Math.min(Math.max(12, rightOffset), Math.max(12, vw - 220));
    const topOffset = mainRect ? Math.max(12, Math.round(mainRect.top + 12)) : 12;
    setRootPropIfChanged(root, '--upkeep-notices-right', `${rightOffset}px`);
    setRootPropIfChanged(root, '--upkeep-notices-top', `${topOffset}px`);
  }

  // ==========================================================================
  // HIDE REDUNDANT RIGHT-SIDE OPPONENT ACTION TOASTS (LOGS ALREADY OPEN)
  // ==========================================================================
  function hideRightRailNotifications() {
    const shouldHide = Boolean(config.enabled && isGameRoute() && config.hideActionToasts);
    document.documentElement.dataset.upkeepHideToasts = shouldHide ? 'true' : 'false';
    if (!shouldHide) {
      document.querySelectorAll('[data-upkeep-hidden-toast]').forEach((n) => {
        delete n.dataset.upkeepHiddenToast;
      });
      return;
    }

    const PROTECTED_NOTICE_SEL =
      '[data-testid="chip-column"], [data-testid="notice-chip"], [data-testid="notice"], [data-testid="notice-row"], [data-testid="toast"], .es-al-stack, .es-notices, [role="dialog"], [role="alertdialog"], [data-zone="decision-surface"]';

    const toastCandidates = document.querySelectorAll(
      '#root > div.fixed.pointer-events-none, [data-testid*="toast" i], [data-testid*="action-toast" i], [data-testid*="notification" i]'
    );
    toastCandidates.forEach((el) => {
      if (el.id?.startsWith('upkeep-')) return;
      if (el.classList.contains('vfx-layer')) return;
      if (
        el.matches(PROTECTED_NOTICE_SEL) ||
        el.closest(PROTECTED_NOTICE_SEL) ||
        el.querySelector(PROTECTED_NOTICE_SEL)
      ) {
        if (el.dataset.upkeepHiddenToast) delete el.dataset.upkeepHiddenToast;
        return;
      }
      const cls = String(el.className || '');
      if (cls.includes('z-[200]') || cls.includes('right-') || el.getAttribute('data-testid')?.toLowerCase().includes('toast')) {
        el.dataset.upkeepHiddenToast = 'true';
      }
    });
  }

  // ==========================================================================
  // REAL ENDSTEP PHASE TRACKER: MIDLINE COORDINATE SYNC (ZERO FEATURE DELTA)
  // ==========================================================================
  function syncPhaseTimeline() {
    const root = document.documentElement;
    const rightRail = getRightRailContainer();
    const nativePhaseBar =
      rightRail?.querySelector('.wr-phase-bar--vertical') || document.querySelector('.wr-phase-bar--vertical');
    const nativeRail = nativePhaseBar?.querySelector('.wr-pb-rail');

    if (!config.enabled || !config.showMidlineTimeline || !isGameRoute() || !nativePhaseBar || !nativeRail) {
      root.dataset.upkeepTimeline = 'false';
      delete root.dataset.upkeepTimelinePos;
      return;
    }

    const pos = config.timelinePosition === 'above-hand' ? 'above-hand' : 'midline';
    const mainCol = getBoardContainer();
    const midline = document.querySelector(
      '.wr-main-col > [style*="--gradient-midline"], .wr-leaf[data-leaf="board"] [style*="--gradient-midline"], [style*="--gradient-midline"]'
    );
    const tlHeight = root.dataset.upkeepCompactH === 'true' ? 40 : 46;

    if (pos === 'above-hand') {
      const boardLeaf = document.querySelector('.wr-leaf[data-leaf="board"]');
      const handAnchor = document.querySelector(
        '.wr-main-col > [data-hand-resize-handle], .wr-main-col > .zone-hand, .wr-leaf[data-leaf="hand"], [data-zone="hand"]'
      );
      if (mainCol && (boardLeaf || handAnchor)) {
        root.dataset.upkeepTimeline = 'true';
        root.dataset.upkeepTimelinePos = 'above-hand';
        const colRect = (boardLeaf || mainCol).getBoundingClientRect();
        // In Leaf-Tree mode, .wr-leaf[data-leaf="board"] reserves tlHeight via border-box padding-bottom,
        // so anchoring at boardLeaf.bottom - tlHeight locks the bar flush inside that reserved strip (#32).
        const bottomEdge = boardLeaf ? colRect.bottom : handAnchor.getBoundingClientRect().top;
        if (colRect.width > 120 && bottomEdge > 0) {
          setRootPropIfChanged(root, '--upkeep-tl-left', `${Math.round(colRect.left)}px`);
          setRootPropIfChanged(root, '--upkeep-tl-top', `${Math.max(0, Math.round(bottomEdge - tlHeight))}px`);
          setRootPropIfChanged(root, '--upkeep-tl-width', `${Math.round(colRect.width)}px`);
        }
        return;
      }
      if (!midline) {
        root.dataset.upkeepTimeline = 'false';
        delete root.dataset.upkeepTimelinePos;
        return;
      }
    }

    if (midline) {
      root.dataset.upkeepTimeline = 'true';
      root.dataset.upkeepTimelinePos = 'midline';
      // Lock the REAL Endstep .wr-pb-rail pixel-for-pixel onto the reserved battlefield midline
      const rect = midline.getBoundingClientRect();
      if (rect.width > 120 && rect.height >= 20) {
        setRootPropIfChanged(root, '--upkeep-tl-left', `${Math.round(rect.left)}px`);
        setRootPropIfChanged(root, '--upkeep-tl-top', `${Math.round(rect.top)}px`);
        setRootPropIfChanged(root, '--upkeep-tl-width', `${Math.round(rect.width)}px`);
      }
      return;
    }

    // Leaf-Tree fallback when no explicit --gradient-midline divider exists: anchor at seam between other/own halves
    const otherHalf = document.querySelector('[data-board-view="other"], [data-half="opp"]');
    const ownHalf = document.querySelector('[data-board-view="own"], [data-half="self"]');
    if (mainCol && otherHalf && ownHalf) {
      const colRect = mainCol.getBoundingClientRect();
      const otherRect = otherHalf.getBoundingClientRect();
      const ownRect = ownHalf.getBoundingClientRect();
      if (colRect.width > 120 && otherRect.height > 0 && ownRect.height > 0) {
        root.dataset.upkeepTimeline = 'true';
        root.dataset.upkeepTimelinePos = 'midline';
        const seamY = Math.round((otherRect.bottom + ownRect.top) / 2 - tlHeight / 2);
        setRootPropIfChanged(root, '--upkeep-tl-left', `${Math.round(colRect.left)}px`);
        setRootPropIfChanged(root, '--upkeep-tl-top', `${Math.max(0, seamY)}px`);
        setRootPropIfChanged(root, '--upkeep-tl-width', `${Math.round(colRect.width)}px`);
        return;
      }
    }

    root.dataset.upkeepTimeline = 'false';
    delete root.dataset.upkeepTimelinePos;
  }

  // ==========================================================================
  // ACTIVE TURN DETECTION (DRIVES 4-COLOR BATTLEFIELD THEME) & TARGET BAR FIX
  // ==========================================================================
  function syncActiveTurn() {
    const root = document.documentElement;
    const selfHalf = document.querySelector('[data-half="self"], [data-board-view="own"]');
    const rightRail = getRightRailContainer();
    const phaseBar =
      rightRail?.querySelector('.wr-phase-bar--vertical') || document.querySelector('.wr-phase-bar--vertical');
    const currentStep = document.querySelector('.wr-pb-rail .wr-pb--current');
    const turnChip = rightRail?.querySelector('.wr-turn-chip') || document.querySelector('.wr-turn-chip');
    const turnOwner = rightRail?.querySelector('.wr-turn-owner') || document.querySelector('.wr-turn-owner');
    const activeMyPlate = document.querySelector('.wr-plate[data-me="true"][data-active-turn="true"]');
    const activeOppPlate = document.querySelector('.wr-plate:not([data-me="true"])[data-active-turn="true"]');

    let turn =
      (activeMyPlate ? 'mine' : activeOppPlate ? 'opp' : '') ||
      selfHalf?.getAttribute('data-turn') ||
      currentStep?.getAttribute('data-turn') ||
      phaseBar?.getAttribute('data-turn') ||
      turnChip?.getAttribute('data-live') ||
      '';

    if (turn !== 'mine' && turn !== 'opp') {
      const txt = (turnOwner?.textContent || '').trim().toLowerCase();
      if (txt.includes('your') || txt.includes('mine')) turn = 'mine';
      else if (txt.includes('opp') || txt.includes('their')) turn = 'opp';
    }

    if (turn === 'mine' || turn === 'opp') {
      root.dataset.upkeepTurn = turn;
    } else if (!root.dataset.upkeepTurn) {
      root.dataset.upkeepTurn = 'mine';
    }
  }

  // ==========================================================================
  // MTGO-STYLE PER-PLAYER TURN COUNTER (TOP-RIGHT TURN CHIP + GAME LOG) (#13)
  // Counts each player's own turns (P1 T1, P2 T1, P1 T2...) including extra
  // turns and multiplayer, using React-safe CSS data-attribute overlays.
  // ==========================================================================
  function formatReplacedTurnLabel(originalText, perPlayerTurn) {
    if (/\bturn\s*\d+\b/i.test(originalText)) {
      return originalText.replace(/\b(turn\s*)\d+\b/i, `$1${perPlayerTurn}`);
    }
    if (/\bt\s*\d+\b/i.test(originalText)) {
      return originalText.replace(/\b(t\s*)\d+\b/i, `$1${perPlayerTurn}`);
    }
    if (/^\s*\d+\s*$/.test(originalText)) {
      return String(perPlayerTurn);
    }
    return originalText;
  }

  function extractRawTurnNumber(text) {
    if (!text) return null;
    const m =
      /\bturn\s*(\d+)\b/i.exec(text) ||
      /\bt\s*(\d+)\b/i.exec(text) ||
      /^\s*(\d+)\s*$/.exec(text);
    if (!m) return null;
    const n = parseInt(m[1], 10);
    return Number.isFinite(n) && n >= 1 ? n : null;
  }

  function clearPerPlayerTurnDisplays() {
    document.querySelectorAll('[data-upkeep-turn-display]').forEach((el) => {
      delete el.dataset.upkeepTurnDisplay;
    });
  }

  function syncPerPlayerTurnCounter() {
    if (!config.perPlayerTurnCounter) {
      clearPerPlayerTurnDisplays();
      return;
    }

    const turnMap = new Map(); // rawTurn -> perPlayerTurn
    const logTurnEls = Array.from(
      document.querySelectorAll(
        '[data-gamelog-panel] .gl-turn, [data-zone="gamelog-display"] .gl-turn, [data-leaf="logArea"] .gl-turn, [data-log-area] .gl-turn'
      )
    );
    const parsedLogTurns = [];

    for (const headerEl of logTurnEls) {
      const numEl = headerEl.querySelector('.gl-turn-num') || headerEl;
      const numText = (numEl.textContent || '').trim();
      const rawTurn = extractRawTurnNumber(numText) ?? extractRawTurnNumber(headerEl.textContent || '');
      if (!rawTurn) continue;

      let ownerKey = '';
      if (headerEl.classList.contains('gl-turn--you')) {
        ownerKey = 'you';
      } else if (headerEl.classList.contains('gl-turn--opp')) {
        ownerKey = 'opp';
      } else {
        const cleaned = (headerEl.textContent || '')
          .replace(/\bturn\s*\d+\b/gi, '')
          .replace(/\bt\s*\d+\b/gi, '')
          .replace(/[·•:\-—]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase();
        ownerKey = cleaned || `p${(rawTurn - 1) % Math.max(2, wsPlayerCount)}`;
      }
      parsedLogTurns.push({ headerEl, numEl, numText, rawTurn, ownerKey });
    }

    const hasCompleteLogFromTurn1 = parsedLogTurns.length > 0 && parsedLogTurns[0].rawTurn === 1;
    if (hasCompleteLogFromTurn1) {
      const countsByOwner = new Map();
      for (const entry of parsedLogTurns) {
        const nextCount = (countsByOwner.get(entry.ownerKey) || 0) + 1;
        countsByOwner.set(entry.ownerKey, nextCount);
        turnMap.set(entry.rawTurn, nextCount);
      }
    } else if (wsTurnHistory.has(1)) {
      const sortedTurns = Array.from(wsTurnHistory.entries()).sort((a, b) => a[0] - b[0]);
      const countsByOwner = new Map();
      for (const [rawT, ownerKey] of sortedTurns) {
        const nextCount = (countsByOwner.get(ownerKey) || 0) + 1;
        countsByOwner.set(ownerKey, nextCount);
        turnMap.set(rawT, nextCount);
      }
    }

    const resolvePlayerTurn = (rawTurn) => {
      if (turnMap.has(rawTurn)) return turnMap.get(rawTurn);
      return Math.max(1, Math.ceil(rawTurn / Math.max(2, wsPlayerCount)));
    };

    // 1. Update Game Log turn headers (React-safe via data-upkeep-turn-display)
    for (const entry of parsedLogTurns) {
      const playerTurn = resolvePlayerTurn(entry.rawTurn);
      const formatted = formatReplacedTurnLabel(entry.numText, playerTurn);
      if (formatted && entry.numEl.dataset.upkeepTurnDisplay !== formatted) {
        entry.numEl.dataset.upkeepTurnDisplay = formatted;
      }
      const tip = `Player turn ${playerTurn} (Endstep total turn ${entry.rawTurn})`;
      if (entry.numEl.title !== tip) {
        entry.numEl.title = tip;
      }
    }

    // 2. Update Top-Right Turn Chip (.wr-turn-num / .wr-turn-meta)
    const turnChip = getRightRailContainer()?.querySelector('.wr-turn-chip') || document.querySelector('.wr-turn-chip');
    if (!turnChip) return;

    const metaEl = turnChip.querySelector('.wr-turn-meta') || turnChip;
    const explicitTurnNum = turnChip.querySelector('.wr-turn-num');
    let targetEl = null;
    let targetRawText = '';

    if (explicitTurnNum) {
      const txt = (explicitTurnNum.textContent || '').trim();
      if (/\bturn\s*\d+\b/i.test(txt) || /^t\s*\d+$/i.test(txt) || /^\d+$/.test(txt)) {
        targetEl = explicitTurnNum;
        targetRawText = txt;
      }
    }

    if (!targetEl) {
      const leafCandidates = Array.from(metaEl.querySelectorAll('*')).filter((el) => el.children.length === 0);
      for (const el of leafCandidates) {
        const txt = (el.textContent || '').trim();
        if (/\bturn\s*\d+\b/i.test(txt) || /^t\s*\d+$/i.test(txt)) {
          targetEl = el;
          targetRawText = txt;
          break;
        }
      }
    }

    if (!targetEl) {
      // Check direct text nodes inside .wr-turn-meta (handles both pure text and mixed text + Storm span)
      let directText = '';
      for (const node of metaEl.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          directText += node.textContent || '';
        }
      }
      const trimmedDirect = directText.replace(/\s+/g, ' ').trim();
      if (/\bturn\s*\d+\b/i.test(trimmedDirect) || /^t\s*\d+$/i.test(trimmedDirect)) {
        targetEl = metaEl;
        targetRawText = trimmedDirect;
      }
    }

    const rawTurn = targetEl && targetRawText ? extractRawTurnNumber(targetRawText) : null;
    // Clear any stale display attributes on other elements inside turnChip (e.g. T0 / Opening Hand)
    turnChip.querySelectorAll('[data-upkeep-turn-display]').forEach((el) => {
      if (!rawTurn || el !== targetEl) {
        delete el.dataset.upkeepTurnDisplay;
        if (el.title && el.title.startsWith('Player turn ')) el.removeAttribute('title');
      }
    });

    if (targetEl && rawTurn) {
      const playerTurn = resolvePlayerTurn(rawTurn);
      const formatted = formatReplacedTurnLabel(targetRawText, playerTurn);
      if (formatted && targetEl.dataset.upkeepTurnDisplay !== formatted) {
        targetEl.dataset.upkeepTurnDisplay = formatted;
      }
      const tip = `Player turn ${playerTurn} (Endstep total turn ${rawTurn})`;
      if (targetEl.title !== tip) {
        targetEl.title = tip;
      }
    }
  }

  function enhanceDecisionTargetBar() {
    const surfaces = document.querySelectorAll('[data-zone="decision-surface"]');
    if (surfaces.length === 0) return;

    surfaces.forEach((surface) => {
      if (surface.getAttribute('data-state') === 'idle' || surface.getAttribute('aria-hidden') === 'true') {
        if (surface.dataset.upkeepComplexDecision) delete surface.dataset.upkeepComplexDecision;
        return;
      }

      // Detect complex / modal spell decisions (e.g. Kozilek's Command "Choose two", Choose X, Entwine, Spree)
      // so the left-rail decision box can expand & scroll instead of ever clipping mode options
      const actionButtons = surface.querySelectorAll('button');
      const interactiveControls = surface.querySelectorAll('input, [role="checkbox"], [role="radio"], [role="option"]');
      const titleAndMsg = (
        (surface.querySelector('.wr-ds-title, .at-card-title, .bp-dmg-head')?.textContent || '') +
        ' ' +
        (surface.querySelector('.wr-ds-message, .at-card-question')?.textContent || '')
      ).trim();
      const isComplexModal =
        actionButtons.length >= 4 ||
        interactiveControls.length > 0 ||
        /\b(choose\s+(?:one|two|three|up\s+to|modes?|x|\d+)|select\s+modes?|kozilek|entwine|spree|escalate|command)\b/i.test(
          titleAndMsg
        );

      if (isComplexModal) {
        surface.dataset.upkeepComplexDecision = 'true';
      } else if (surface.dataset.upkeepComplexDecision) {
        delete surface.dataset.upkeepComplexDecision;
      }

      const candidates = surface.querySelectorAll('div, span, p');
      candidates.forEach((el) => {
        if (
          el.closest('button') ||
          el.closest('label') ||
          el.closest('[role="checkbox"]') ||
          el.closest('[role="option"]') ||
          el.closest('.wr-ds-banner')
        ) {
          return;
        }
        if (
          el.classList.contains('wr-ds-title') ||
          el.classList.contains('wr-ds-message') ||
          el.classList.contains('at-card-title') ||
          el.classList.contains('at-card-question')
        ) {
          return;
        }
        if (el.querySelector('button, input, [role="checkbox"], [role="option"]')) return;
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text || text.length > 64) return;
        if (
          /\bneed\s+\d+\s+more\b/i.test(text) ||
          /^\d+\s*\/\s*\d+/.test(text) ||
          /\b\d+\s*\/\s*\d+\b/.test(text) ||
          /^click\s+to\s+select$/i.test(text) ||
          /^tap\s+a\s+highlighted\s+target$/i.test(text) ||
          /^\d*\s*selected$/i.test(text)
        ) {
          el.dataset.upkeepTargetBar = 'true';
        }
      });
    });
  }

  function getEndstepHotkeyChord(actionId, fallbackChord) {
    try {
      const raw = window.localStorage.getItem('endstep:hotkeys:v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        const custom = parsed && typeof parsed === 'object' ? parsed[actionId] : null;
        if (custom && typeof custom.key === 'string' && custom.key.length > 0) {
          return {
            key: custom.key.length === 1 ? custom.key.toUpperCase() : custom.key,
            shift: Boolean(custom.shift),
            mod: Boolean(custom.mod),
            alt: Boolean(custom.alt),
          };
        }
      }
    } catch (_) {}
    return fallbackChord;
  }

  function formatEndstepChordLabel(chord) {
    if (!chord || !chord.key) return '';
    const isMac = /Mac|iP(hone|ad|od)/i.test(navigator.platform || '');
    const parts = [];
    if (chord.mod) parts.push(isMac ? '⌘' : 'Ctrl+');
    if (chord.alt) parts.push(isMac ? '⌥' : 'Alt+');
    if (chord.shift) parts.push('⇧');
    parts.push(chord.key === ' ' ? 'SPACE' : chord.key.toUpperCase());
    return parts.join('');
  }

  function dispatchEndstepHotkeyChord(chord) {
    if (!chord || !chord.key) return;
    const isMac = /Mac|iP(hone|ad|od)/i.test(navigator.platform || '');
    const key = chord.key;
    const code = /^[A-Z]$/i.test(key)
      ? `Key${key.toUpperCase()}`
      : /^[0-9]$/.test(key)
        ? `Digit${key}`
        : key === ' '
          ? 'Space'
          : key;
    const evt = new KeyboardEvent('keydown', {
      key,
      code,
      shiftKey: Boolean(chord.shift),
      ctrlKey: Boolean(chord.mod && !isMac),
      metaKey: Boolean(chord.mod && isMac),
      altKey: Boolean(chord.alt),
      bubbles: true,
      cancelable: true,
    });
    (document.body || window).dispatchEvent(evt);
  }

  // Restore clickable "Clear attackers / Clear blocks" button during combat selection,
  // which Endstep's new .pk-frame UI hides behind the Shift+A (callBackAttackers) hotkey.
  function syncCombatDecisionActions() {
    const surfaces = document.querySelectorAll('[data-zone="decision-surface"]');
    surfaces.forEach((surface) => {
      const existingBar = surface.querySelector(':scope > .upkeep-combat-actions');
      const state = surface.getAttribute('data-state') || '';
      const isActiveSurface =
        state !== 'idle' &&
        state !== 'waiting' &&
        surface.getAttribute('aria-hidden') !== 'true' &&
        surface.getAttribute('role') !== 'status' &&
        isElementShown(surface);

      if (!isActiveSurface || !surface.classList.contains('pk-frame')) {
        existingBar?.remove();
        return;
      }

      const tallyEl = surface.querySelector('[data-testid="combat-tally"]');
      const alphaBtn = surface.querySelector('button.pk-key[data-tone="combat"]');
      const headingText = (
        (surface.querySelector('.pk-frame-head, .pk-head, .wr-ds-title, .at-card-title')?.textContent || '') +
        ' ' +
        (tallyEl?.textContent || '')
      ).replace(/\s+/g, ' ').trim();
      const isCombatDecision =
        state === 'board' &&
        (Boolean(tallyEl) ||
          Boolean(alphaBtn) ||
          /\b(declare\s+(attackers?|blockers?)|your\s+(attack|blocks?)|attacking|blocking)\b/i.test(headingText));

      if (!isCombatDecision) {
        existingBar?.remove();
        return;
      }

      const isBlockers = /\b(declare\s+blockers?|your\s+blocks?|blocking)\b/i.test(headingText);
      const tallyCountMatch = (tallyEl?.textContent || '').match(/\d+/);
      const tallyCount = tallyCountMatch ? parseInt(tallyCountMatch[0], 10) : 0;
      const boardMarkedCount = document.querySelectorAll(isBlockers ? '.frame-blocker' : '.frame-attacker').length;
      const selectedCount = Math.max(tallyCount, boardMarkedCount);

      // Avoid duplicating if Endstep ever renders a native Clear / Unselect button itself
      const hasNativeClear = Array.from(surface.querySelectorAll('button')).some((b) => {
        if (b.closest('.upkeep-combat-actions')) return false;
        return /\b(clear|call\s*back|unselect|reset)\b/i.test((b.textContent || '').trim());
      });

      if (selectedCount <= 0 || hasNativeClear) {
        existingBar?.remove();
        return;
      }

      const chord = getEndstepHotkeyChord('callBackAttackers', { key: 'A', shift: true });
      const labelText = isBlockers ? 'Clear blocks' : 'Clear attackers';
      const kcapText = formatEndstepChordLabel(chord);

      let bar = existingBar;
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'upkeep-combat-actions';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'upkeep-combat-clear-btn';

        const lbl = document.createElement('span');
        lbl.className = 'upkeep-combat-clear-label';
        btn.appendChild(lbl);

        const kcap = document.createElement('span');
        kcap.setAttribute('data-testid', 'kcap');
        btn.appendChild(kcap);

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          btn.blur();
          const liveChord = getEndstepHotkeyChord('callBackAttackers', { key: 'A', shift: true });
          dispatchEndstepHotkeyChord(liveChord);
        });

        bar.appendChild(btn);
        surface.appendChild(bar);
      }

      const btn = bar.querySelector('.upkeep-combat-clear-btn');
      const lbl = bar.querySelector('.upkeep-combat-clear-label');
      const kcap = bar.querySelector('[data-testid="kcap"]');
      if (lbl && lbl.textContent !== labelText) lbl.textContent = labelText;
      if (kcap && kcap.textContent !== kcapText) kcap.textContent = kcapText;
      if (btn) {
        const tip = isBlockers
          ? `Clear all assigned blockers (${kcapText})`
          : `Clear all selected attackers (${kcapText})`;
        if (btn.title !== tip) btn.title = tip;
      }
      // Keep the action bar cleanly at the bottom of .pk-frame after React updates
      if (bar.parentElement === surface && surface.lastElementChild !== bar) {
        surface.appendChild(bar);
      }
    });
  }

  // ==========================================================================
  // PLAYER TARGETING HIGHLIGHT (LOTLETH GIANT / SPELLS / TRIGGERS)
  // ==========================================================================
  function syncTargetablePlayers() {
    const plates = document.querySelectorAll('.wr-plate');
    plates.forEach((plate) => {
      const cls = String(plate.className || '');
      const role = (plate.getAttribute('role') || '').toLowerCase();
      const aria = (plate.getAttribute('aria-label') || '').toLowerCase();
      const hasInteractiveChildTarget = Boolean(
        plate.querySelector(
          '[data-targetable="true"], [data-valid-target="true"], [data-phyrexian-target], [aria-label^="target " i], [aria-label^="attack " i], [aria-label*="target" i]'
        )
      );
      const isTargetable =
        role === 'button' ||
        plate.getAttribute('tabindex') === '0' ||
        plate.getAttribute('data-targetable') === 'true' ||
        plate.getAttribute('data-valid-target') === 'true' ||
        plate.getAttribute('data-selectable') === 'true' ||
        plate.hasAttribute('data-phyrexian-target') ||
        aria.startsWith('target ') ||
        aria.startsWith('attack ') ||
        aria.includes('pay 2 life') ||
        aria.includes('target') ||
        /\b(cursor-pointer|ring-|target|playable|selectable)\b/i.test(cls) ||
        hasInteractiveChildTarget;

      if (isTargetable) {
        plate.dataset.upkeepTargetable = 'true';
      } else if (plate.dataset.upkeepTargetable) {
        delete plate.dataset.upkeepTargetable;
      }
    });
  }

  // ==========================================================================
  // DIRECT NATIVE PLAYER PLATE ENHANCEMENT (PV DELTA & CRITICAL STATE)
  // ==========================================================================
  function readAuthoritativeLife(totalEl) {
    if (!totalEl) return null;
    const aria = (totalEl.getAttribute('aria-label') || '').trim();
    if (aria) {
      if (/unknown/i.test(aria)) return null;
      const ariaMatch = aria.match(/^(-?\d+)\s+life$/i);
      if (ariaMatch) {
        const parsed = parseInt(ariaMatch[1], 10);
        if (!Number.isNaN(parsed)) return parsed;
      }
    }
    const raw = (totalEl.textContent || '').trim();
    if (!/^-?\d+$/.test(raw)) return null;
    const val = parseInt(raw, 10);
    return Number.isNaN(val) ? null : val;
  }

  function getLifeTurnKey() {
    const turnSide = document.documentElement.dataset.upkeepTurn || '';
    const turnChip = getRightRailContainer()?.querySelector('.wr-turn-chip') || document.querySelector('.wr-turn-chip');
    const rawTurnText = (turnChip?.textContent || '').replace(/\s+/g, ' ').trim();
    const m = rawTurnText.match(/\b(?:turn\s*|t)(\d+)\b/i);
    const turnNum = m ? m[1] : wsTurnHistory.size > 0 ? String(wsTurnHistory.size) : '';
    return `${turnSide}|${turnNum}`;
  }

  function clearLifeDeltaTimers(state) {
    if (state.hideTimer) {
      window.clearTimeout(state.hideTimer);
      state.hideTimer = null;
    }
    if (state.removeTimer) {
      window.clearTimeout(state.removeTimer);
      state.removeTimer = null;
    }
  }

  function clearPlateLifeDelta(isOpponent, testId) {
    const state = isOpponent ? lifeFeedbackState.opp : lifeFeedbackState.self;
    clearLifeDeltaTimers(state);
    state.accumDelta = 0;
    state.lastChangeTs = 0;
    const container = testId ? document.querySelector(`[data-testid="${testId}"]`) : null;
    container?.querySelector('.upkeep-life-delta')?.remove();
  }

  function resetAllLifeFeedback() {
    clearLifeDeltaTimers(lifeFeedbackState.opp);
    clearLifeDeltaTimers(lifeFeedbackState.self);
    lifeFeedbackState.opp = createLifeFeedbackState();
    lifeFeedbackState.self = createLifeFeedbackState();
    document.querySelectorAll('.upkeep-life-delta').forEach((n) => n.remove());
  }

  function updatePlateLifeFeedback(testId, isOpponent) {
    const container = document.querySelector(`[data-testid="${testId}"]`);
    if (!container) return;
    const totalEl = container.querySelector('.life-total');
    if (!totalEl) return;

    const val = readAuthoritativeLife(totalEl);
    if (val === null) return;

    container.dataset.upkeepCritical = val <= 5 ? 'true' : 'false';

    const state = isOpponent ? lifeFeedbackState.opp : lifeFeedbackState.self;
    const now = Date.now();
    const turnKey = getLifeTurnKey();
    const turnChanged = Boolean(state.lastTurnKey && turnKey && state.lastTurnKey !== turnKey);

    if (state.lastLife === null) {
      state.lastLife = val;
      state.lastTurnKey = turnKey;
      return;
    }

    if (val !== state.lastLife) {
      const stepDiff = val - state.lastLife;
      const withinBurst =
        !turnChanged &&
        state.accumDelta !== 0 &&
        state.lastChangeTs > 0 &&
        now - state.lastChangeTs <= LIFE_DELTA_ACCUM_MS;

      state.accumDelta = withinBurst ? state.accumDelta + stepDiff : stepDiff;
      state.lastLife = val;
      state.lastChangeTs = now;
      state.lastTurnKey = turnKey;

      clearLifeDeltaTimers(state);

      if (state.accumDelta === 0) {
        container.querySelector('.upkeep-life-delta')?.remove();
        state.lastChangeTs = 0;
        return;
      }

      let deltaEl = container.querySelector('.upkeep-life-delta');
      if (!deltaEl) {
        deltaEl = document.createElement('span');
        deltaEl.className = 'upkeep-life-delta';
        container.appendChild(deltaEl);
      }
      const nextText = state.accumDelta > 0 ? `+${state.accumDelta}` : String(state.accumDelta);
      const nextClass = `upkeep-life-delta ${state.accumDelta < 0 ? 'upkeep-life-delta--neg' : 'upkeep-life-delta--pos'}`;
      if (deltaEl.textContent !== nextText) deltaEl.textContent = nextText;
      if (deltaEl.className !== nextClass) deltaEl.className = nextClass;

      state.hideTimer = window.setTimeout(() => {
        state.hideTimer = null;
        const liveContainer = document.querySelector(`[data-testid="${testId}"]`);
        const liveBadge = liveContainer?.querySelector('.upkeep-life-delta');
        if (liveBadge) liveBadge.classList.add('upkeep-life-delta--fading');
        state.removeTimer = window.setTimeout(() => {
          state.removeTimer = null;
          state.accumDelta = 0;
          state.lastChangeTs = 0;
          const curContainer = document.querySelector(`[data-testid="${testId}"]`);
          curContainer?.querySelector('.upkeep-life-delta')?.remove();
        }, LIFE_DELTA_FADE_MS);
      }, LIFE_DELTA_VISIBLE_MS);
      return;
    }

    // No life change on this frame: clear any stale delta left over from a previous turn
    if (turnChanged) {
      state.lastTurnKey = turnKey;
      if (state.accumDelta !== 0 && now - state.lastChangeTs >= 600) {
        clearPlateLifeDelta(isOpponent, testId);
      }
    } else if (!state.lastTurnKey && turnKey) {
      state.lastTurnKey = turnKey;
    }
  }

  // ==========================================================================
  // LIFECYCLE, OBSERVERS & SHORTCUTS
  // ==========================================================================
  function applyThemeColors() {
    const root = document.documentElement;
    const cbMode = config.colorblindMode || 'none';
    const base = COLOR_PRESETS[cbMode] || COLOR_PRESETS.none;
    const c = config.colors || base;

    const bfSelfMyTurn = sanitizeHex(c.bfSelfMyTurn, base.bfSelfMyTurn);
    const bfOppMyTurn = sanitizeHex(c.bfOppMyTurn, base.bfOppMyTurn);
    const bfSelfOppTurn = sanitizeHex(c.bfSelfOppTurn, base.bfSelfOppTurn);
    const bfOppOppTurn = sanitizeHex(c.bfOppOppTurn, base.bfOppOppTurn);
    const phaseCurrent = sanitizeHex(c.phaseCurrent, base.phaseCurrent);
    const phaseStopMine = sanitizeHex(c.phaseStopMine, base.phaseStopMine);
    const phaseStopOpp = sanitizeHex(c.phaseStopOpp, base.phaseStopOpp);
    const lifeNormal = sanitizeHex(c.lifeNormal, base.lifeNormal);
    const targetBar = sanitizeHex(c.targetBar, base.targetBar);
    const undoButton = sanitizeHex(c.undoButton, base.undoButton);
    const priorityMe = sanitizeHex(c.priorityMe, base.priorityMe);
    const priorityOpp = sanitizeHex(c.priorityOpp, base.priorityOpp);

    root.dataset.upkeepColorblind = cbMode;
    root.style.setProperty('--upkeep-bf-self-my-turn', bfSelfMyTurn);
    root.style.setProperty('--upkeep-bf-opp-my-turn', bfOppMyTurn);
    root.style.setProperty('--upkeep-bf-self-opp-turn', bfSelfOppTurn);
    root.style.setProperty('--upkeep-bf-opp-opp-turn', bfOppOppTurn);
    root.style.setProperty('--upkeep-phase-current', phaseCurrent);
    root.style.setProperty('--upkeep-phase-current-ink', computeContrastInk(phaseCurrent));
    root.style.setProperty('--upkeep-phase-stop-mine', phaseStopMine);
    root.style.setProperty('--upkeep-phase-stop-opp', phaseStopOpp);
    root.style.setProperty('--upkeep-life-normal', lifeNormal);
    root.style.setProperty('--upkeep-target-bar', targetBar);
    root.style.setProperty('--upkeep-undo-button', undoButton);
    root.style.setProperty('--upkeep-priority-me', priorityMe);
    root.style.setProperty('--upkeep-priority-opp', priorityOpp);
  }

  function applyRootAttributes() {
    const root = document.documentElement;
    const active = config.enabled && isGameRoute();
    root.dataset.upkeepActive = active ? 'true' : 'false';
    root.dataset.upkeepSpectate = active && isSpectateRoute() ? 'true' : 'false';
    root.dataset.upkeepHud = active && config.highContrastHud ? 'true' : 'false';
    root.dataset.upkeepStackAnchor = active && config.anchorStackTopLeft ? 'true' : 'false';
    root.dataset.upkeepSlimRail = active && config.slimRightRail ? 'true' : 'false';
    root.dataset.upkeepTheme = config.theme === 'endstep' ? 'endstep' : 'upkeep';
    root.dataset.upkeepBfStyle = config.battlefieldStyle === 'gradient' ? 'gradient' : 'solid';
    root.dataset.upkeepBfTexture = config.battlefieldTexture !== false ? 'true' : 'false';
    root.dataset.upkeepHidePermGlow = active && config.hidePermanentAbilityGlow ? 'true' : 'false';
    root.dataset.upkeepReduceGlow = active && config.reduceUiGlow !== false ? 'true' : 'false';
    root.dataset.upkeepMtgoTurns = active && config.perPlayerTurnCounter !== false ? 'true' : 'false';
    root.dataset.upkeepLogTextReveals = active && config.textOnlyLogReveals ? 'true' : 'false';
    root.dataset.upkeepSwapGyLog = active && config.swapGraveyardAndLog ? 'true' : 'false';
    root.dataset.upkeepPriorityBar = active && config.priorityPhaseBar ? 'true' : 'false';
    root.style.setProperty('--upkeep-gy-width', `${config.graveyardWidth || 268}px`);

    if (active) {
      applyThemeColors();
    } else {
      cleanupOverlays();
    }
  }

  function cleanupOverlays() {
    const root = document.documentElement;
    hideUpkeepTooltip();
    lastValidLogGeom = null;
    lastDecisionFingerprint = '';
    lastDecisionStableHeight = 0;
    root.dataset.upkeepLogsDocked = 'false';
    delete root.dataset.upkeepLogSqueezed;
    root.dataset.upkeepGyDocked = 'false';
    root.dataset.upkeepHideToasts = 'false';
    root.dataset.upkeepTimeline = 'false';
    delete root.dataset.upkeepTimelinePos;
    root.dataset.upkeepStackAnchor = 'false';
    delete root.dataset.upkeepSpectate;
    delete root.dataset.upkeepPeekingGy;
    delete root.dataset.upkeepTurn;
    delete root.dataset.upkeepMtgoTurns;
    delete root.dataset.upkeepMyAction;
    delete root.dataset.upkeepPriorityHl;
    delete root.dataset.upkeepPriorityBar;
    delete root.dataset.upkeepPriorityOwner;
    delete root.dataset.upkeepVignette;
    delete root.dataset.upkeepColorblind;
    delete root.dataset.upkeepSlimRail;
    delete root.dataset.upkeepTheme;
    delete root.dataset.upkeepBfStyle;
    delete root.dataset.upkeepBfTexture;
    delete root.dataset.upkeepHidePermGlow;
    delete root.dataset.upkeepReduceGlow;
    delete root.dataset.upkeepLogTextReveals;
    delete root.dataset.upkeepSwapGyLog;
    delete root.dataset.upkeepCompactLeft;
    delete root.dataset.upkeepCompactRight;
    delete root.dataset.upkeepCompactH;
    clearPerPlayerTurnDisplays();
    clearLeafTreeLeftRail();
    clearSwappedGyLogState();
    [
      '--upkeep-ds-height',
      '--upkeep-ds-max-height',
      '--upkeep-log-left',
      '--upkeep-log-top',
      '--upkeep-log-width',
      '--upkeep-log-height',
      '--upkeep-board-left',
      '--upkeep-board-top',
      '--upkeep-board-width',
      '--upkeep-board-height',
      '--upkeep-bf-self-my-turn',
      '--upkeep-bf-opp-my-turn',
      '--upkeep-bf-self-opp-turn',
      '--upkeep-bf-opp-opp-turn',
      '--upkeep-phase-current',
      '--upkeep-phase-current-ink',
      '--upkeep-phase-stop-mine',
      '--upkeep-phase-stop-opp',
      '--upkeep-life-normal',
      '--upkeep-target-bar',
      '--upkeep-undo-button',
      '--upkeep-priority-me',
      '--upkeep-priority-opp',
      '--upkeep-notices-right',
      '--upkeep-notices-top',
      '--upkeep-left-rail-right',
    ].forEach((prop) => root.style.removeProperty(prop));
    document.getElementById('upkeep-graveyards-dock')?.remove();
    document.getElementById('upkeep-card-zoom')?.remove();
    document.getElementById('upkeep-tooltip')?.remove();
    document.getElementById('upkeep-priority-hud')?.remove();
    document.querySelectorAll('.upkeep-combat-actions, .upkeep-log-reveal-cards').forEach((n) => n.remove());
    resetAllLifeFeedback();
    document.querySelectorAll('[data-upkeep-hidden-toast]').forEach((n) => {
      delete n.dataset.upkeepHiddenToast;
    });
    document.querySelectorAll('[data-upkeep-targetable]').forEach((n) => {
      delete n.dataset.upkeepTargetable;
    });
    document.querySelectorAll('[data-upkeep-target-bar]').forEach((n) => {
      delete n.dataset.upkeepTargetBar;
    });
    document.querySelectorAll('[data-upkeep-complex-decision]').forEach((n) => {
      delete n.dataset.upkeepComplexDecision;
    });
    document.querySelectorAll('[data-upkeep-panel]').forEach((n) => {
      delete n.dataset.upkeepPanel;
    });
    document.querySelectorAll('[data-upkeep-has-cards]').forEach((n) => {
      delete n.dataset.upkeepHasCards;
    });
    document.querySelectorAll('[data-upkeep-autopass-grid]').forEach((n) => {
      delete n.dataset.upkeepAutopassGrid;
    });
    document.querySelectorAll('[data-upkeep-autopass-header]').forEach((n) => {
      delete n.dataset.upkeepAutopassHeader;
    });
    document.querySelectorAll('[data-upkeep-autopass-cell]').forEach((n) => {
      delete n.dataset.upkeepAutopassCell;
    });
    document.querySelectorAll('[data-upkeep-ap-short]').forEach((n) => {
      delete n.dataset.upkeepApShort;
    });
    document.querySelectorAll('[data-upkeep-ap-key]').forEach((n) => {
      delete n.dataset.upkeepApKey;
    });
    document.querySelectorAll('[data-upkeep-waiting]').forEach((n) => {
      delete n.dataset.upkeepWaiting;
    });
    document.querySelectorAll('[data-upkeep-waiting-self]').forEach((n) => {
      delete n.dataset.upkeepWaitingSelf;
    });
    document.querySelectorAll('[data-upkeep-waiting-head]').forEach((n) => {
      delete n.dataset.upkeepWaitingHead;
    });
    document.querySelectorAll('[data-upkeep-waiting-msg]').forEach((n) => {
      delete n.dataset.upkeepWaitingMsg;
    });
  }

  function resetGameStateIfChanged() {
    const key = isGameRoute() ? window.location.pathname : '';
    if (key === activeGameKey) return;
    activeGameKey = key;
    matchStartedAt = Date.now();
    userClosedLog = false;
    userUndockedLog = false;
    userClosedPriorityHud = false;
    logAutoOpenAttempts = 0;
    lastValidLogGeom = null;
    lastDecisionFingerprint = '';
    lastDecisionStableHeight = 0;
    hideUpkeepTooltip();
    resetAllLifeFeedback();
    playableCardIds.clear();
    selectableCardIds.clear();
    wsTurnHistory.clear();
    wsPlayerCount = 2;
    gyState.opp = createGyBucket();
    gyState.self = createGyBucket();
    cardMetaCache.opp.clear();
    cardMetaCache.self.clear();
    cardMetaCache.any.clear();
    if (key) {
      queuePersistedPopoutsForMatch();
    } else {
      pendingAutoPopouts.clear();
      prevOpenPopouts.clear();
    }
    attachResizeObserver();
  }

  function syncCompactDensity() {
    const root = document.documentElement;
    const leftBounds = getLeftRailBounds();
    const rightRail = getRightRailContainer();
    const leftW = leftBounds ? leftBounds.width : 0;
    const rightW = rightRail ? rightRail.getBoundingClientRect().width : 0;
    const compactLeft = (leftW > 0 && leftW < 228) || window.innerWidth <= 1480;
    const compactRight = (rightW > 0 && rightW < 210) || window.innerWidth <= 1480;
    const compactH = window.innerHeight <= 940;

    root.dataset.upkeepCompactLeft = compactLeft ? 'true' : 'false';
    root.dataset.upkeepCompactRight = compactRight ? 'true' : 'false';
    root.dataset.upkeepCompactH = compactH ? 'true' : 'false';
  }

  function suppressPriorityHighlightInSpectate() {
    if (!isSpectateRoute()) return;
    const root = document.documentElement;
    if (root.dataset.upkeepMyAction !== 'false') root.dataset.upkeepMyAction = 'false';
    if (root.dataset.upkeepVignette) delete root.dataset.upkeepVignette;
    if (root.dataset.upkeepPriorityOwner) delete root.dataset.upkeepPriorityOwner;
    document.getElementById('upkeep-priority-hud')?.remove();
  }

  function runSync() {
    syncRaf = 0;
    resetGameStateIfChanged();
    applyRootAttributes();
    if (!config.enabled || !isGameRoute()) return;

    syncCompactDensity();
    syncActiveTurn();
    syncPerPlayerTurnCounter();
    updatePlateLifeFeedback('opp-life', true);
    updatePlateLifeFeedback('me-life', false);
    syncTargetablePlayers();
    harvestDomCardArt();
    passiveScanOpenDialogs();
    enhanceAutoPassBar();
    enhanceWaitingCard();
    syncPriorityHighlight();
    syncLeftRailEdge();
    enhanceDecisionTargetBar();
    syncCombatDecisionActions();
    syncLogDockGeometry();
    syncLogTextReveals();
    syncStackPanel();
    hideRightRailNotifications();
    syncPhaseTimeline();
    renderGraveyardsDock();
    syncGameNoticesPosition();
    trackOpenPopoutStates();
    processPendingAutoPopouts();
    suppressPriorityHighlightInSpectate();
    syncPriorityHud();
  }

  function scheduleSync() {
    if (syncRaf) return;
    syncRaf = window.requestAnimationFrame(runSync);
  }

  function attachResizeObserver() {
    if (resizeObserver) resizeObserver.disconnect();
    if (typeof ResizeObserver === 'undefined') return;
    resizeObserver = new ResizeObserver(() => scheduleSync());

    const leftRail = document.querySelector('aside.wr-rail-left');
    const { topPlate, bottomPlate } = getRailPlates(leftRail);
    const targets = [
      leftRail,
      topPlate,
      bottomPlate,
      document.querySelector('[aria-label="Pass priority shortcuts"]'),
      document.querySelector('.wr-main-col'),
      document.querySelector('.wr-main-col > .wr-resizable-panel'),
      document.querySelector('.wr-main-col > [style*="--gradient-midline"]'),
      document.querySelector('.wr-main-col > [data-hand-resize-handle]'),
      document.querySelector('.wr-main-col > .zone-hand'),
      document.querySelector('aside.wr-rail-right'),
      document.querySelector('.wr-leaf[data-leaf="board"]'),
      document.querySelector('.wr-leaf[data-leaf="hand"]'),
      document.querySelector('.wr-leaf[data-leaf="phase"]'),
      document.querySelector('.wr-leaf[data-leaf="decision"]'),
      document.querySelector('.wr-leaf[data-leaf="autopass"]'),
      document.querySelector('.wr-leaf[data-leaf="logArea"]'),
      document.querySelector('[data-board-view="own"]'),
      document.querySelector('[data-board-view="other"]'),
    ];
    targets.forEach((el) => {
      if (el) resizeObserver.observe(el);
    });
  }

  function setupObservers() {
    if (domObserver) domObserver.disconnect();
    domObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (
          m.target instanceof Element &&
          m.target.closest('#upkeep-graveyards-dock, #upkeep-card-zoom, #upkeep-phase-timeline, #upkeep-tooltip, #upkeep-priority-hud, .upkeep-life-delta, .upkeep-combat-actions, .upkeep-log-reveal-cards')
        ) {
          continue;
        }
        scheduleSync();
        return;
      }
    });
    domObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', scheduleSync, { passive: true });
    attachResizeObserver();
  }

  function extractNormalizedEventKey(e) {
    const code = String(e.code || '');
    const rawKey = String(e.key || '');
    if (/^Key([A-Z])$/.test(code) && (e.altKey || rawKey.length !== 1 || rawKey.charCodeAt(0) > 127)) {
      return code.slice(3).toLowerCase();
    }
    if (/^Digit([0-9])$/.test(code) && (e.altKey || rawKey.length !== 1 || !/^[0-9]$/.test(rawKey))) {
      return code.slice(5);
    }
    if (rawKey === ' ') return 'space';
    return rawKey.toLowerCase();
  }

  function matchesShortcutBinding(e, rawBinding) {
    const binding = normalizeShortcutBinding(rawBinding);
    if (!binding) return false;
    const parts = binding === '+' ? ['+'] : binding.split('+');
    let wantCtrl = false;
    let wantAlt = false;
    let wantShift = false;
    let wantMeta = false;
    let wantKey = '';
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      if (p === '' && i === parts.length - 1 && binding.endsWith('++')) {
        wantKey = '+';
      } else if (p === 'ctrl') wantCtrl = true;
      else if (p === 'alt') wantAlt = true;
      else if (p === 'shift') wantShift = true;
      else if (p === 'meta') wantMeta = true;
      else wantKey = p;
    }
    if (!wantKey) return false;
    if (Boolean(e.ctrlKey) !== wantCtrl) return false;
    if (Boolean(e.altKey) !== wantAlt) return false;
    if (Boolean(e.metaKey) !== wantMeta) return false;
    const isAlphaNumOrNamed = /^[a-z0-9]$/.test(wantKey) || wantKey.length > 1;
    if (isAlphaNumOrNamed && Boolean(e.shiftKey) !== wantShift) return false;
    const evKey = extractNormalizedEventKey(e);
    return evKey === wantKey;
  }

  function isEndstepClaimingBareKey(e, binding) {
    const norm = normalizeShortcutBinding(binding);
    if (!norm || norm.includes('+')) return false;
    if (e.defaultPrevented) return true;

    const promptContainers = document.querySelectorAll(
      '[data-zone="decision-surface"]:not([data-state="waiting"]):not([data-state="idle"]):not([role="status"]), .at-card, .pk-frame, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'
    );
    const isWubrgLetter = norm === 'w' || norm === 'u' || norm === 'b' || norm === 'r' || norm === 'g';

    for (const container of promptContainers) {
      if (container.closest('#upkeep-graveyards-dock, #upkeep-priority-hud, #upkeep-tooltip')) continue;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;

      // 1. Explicit Endstep keycap / hotkey badges inside the active prompt
      const keycaps = container.querySelectorAll('[data-testid="kcap"], kbd, .pk-key, [data-hotkey]');
      for (const cap of keycaps) {
        const capRect = cap.getBoundingClientRect();
        if (capRect.width <= 0 || capRect.height <= 0) continue;
        const capText = (cap.getAttribute('data-hotkey') || cap.textContent || '').trim().toLowerCase();
        if (capText === norm) return true;
      }

      // 2. Native WUBRG mana-color chooser prompt (e.g. Bonder's Ornament, Birds of Paradise, City of Brass)
      if (isWubrgLetter) {
        const text = (container.textContent || '').toLowerCase();
        if (
          /\b(choose\s+(a\s+)?color|add\s+one\s+mana|mana\s+of\s+any\s+color|select\s+(a\s+)?color|mana\s+color)\b/.test(
            text
          )
        ) {
          return true;
        }
        let colorButtons = 0;
        const buttons = container.querySelectorAll('button');
        for (const btn of buttons) {
          const label = `${btn.getAttribute('aria-label') || ''} ${btn.textContent || ''}`.trim().toLowerCase();
          if (/^(white|blue|black|red|green|w|u|b|r|g|\{[wubrg]\})$/i.test(label) || /\b(white|blue|black|red|green)\b/.test(label)) {
            colorButtons += 1;
            if (colorButtons >= 2) return true;
          }
        }
      }
    }

    return false;
  }

  function setupShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (!isGameRoute()) return;
      if (e.repeat) return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;

      const shortcuts = config.shortcuts || DEFAULT_CONFIG.shortcuts;
      const themeBinding = typeof shortcuts.toggleTheme === 'string' ? shortcuts.toggleTheme : DEFAULT_CONFIG.shortcuts.toggleTheme;
      const gyBinding = typeof shortcuts.toggleGraveyard === 'string' ? shortcuts.toggleGraveyard : DEFAULT_CONFIG.shortcuts.toggleGraveyard;
      const logsBinding = typeof shortcuts.toggleLogs === 'string' ? shortcuts.toggleLogs : DEFAULT_CONFIG.shortcuts.toggleLogs;

      if (themeBinding && matchesShortcutBinding(e, themeBinding)) {
        if (isEndstepClaimingBareKey(e, themeBinding)) return;
        e.preventDefault();
        config.enabled = !config.enabled;
        saveConfigToStorage(config);
        scheduleSync();
      } else if (gyBinding && matchesShortcutBinding(e, gyBinding)) {
        if (isBlockingModalOpen() || isEndstepClaimingBareKey(e, gyBinding)) return;
        e.preventDefault();
        gyVisible = !gyVisible;
        mountGraveyardsDock();
        renderGraveyardsDock();
      } else if (logsBinding && matchesShortcutBinding(e, logsBinding)) {
        if (isBlockingModalOpen() || isEndstepClaimingBareKey(e, logsBinding)) return;
        e.preventDefault();
        const floatingPanel = document.querySelector('[data-gamelog-panel], [data-zone="gamelog-display"]');
        const panel = floatingPanel || querySafe(config.selectors.logsPanel);
        if (panel) {
          const closeBtn = panel.querySelector('button[aria-label*="close" i]');
          if (closeBtn) {
            userClosedLog = true;
            recordWindowState('gamelog', 'closed');
            closeBtn.click();
          } else {
            const opener = findNativeLogOpenButton();
            opener?.click();
          }
        } else {
          userClosedLog = false;
          recordWindowState('gamelog', userUndockedLog ? 'floating' : 'docked');
          const openBtn = findNativeLogOpenButton();
          openBtn?.click();
        }
      }
    });
  }

  function setupNavigationHooks() {
    const origPush = history.pushState;
    const origReplace = history.replaceState;
    history.pushState = function (...args) {
      origPush.apply(this, args);
      scheduleSync();
    };
    history.replaceState = function (...args) {
      origReplace.apply(this, args);
      scheduleSync();
    };
    window.addEventListener('popstate', scheduleSync);
    window.setInterval(() => {
      if (isGameRoute()) {
        attachResizeObserver();
        scheduleSync();
      }
    }, 1500);
  }

  async function loadConfig() {
    let saved = null;
    try {
      const localStored = await extApi?.storage?.local?.get?.([STORAGE_KEY, LAYOUTS_STORAGE_KEY]);
      if (localStored && localStored[STORAGE_KEY]) saved = localStored[STORAGE_KEY];
      if (localStored && localStored[LAYOUTS_STORAGE_KEY]) {
        layoutsStore = normalizeLayoutsStore(localStored[LAYOUTS_STORAGE_KEY]);
      }
    } catch (_) {}

    if (!saved) {
      try {
        const syncStored = await extApi?.storage?.sync?.get?.(STORAGE_KEY);
        if (syncStored && syncStored[STORAGE_KEY]) saved = syncStored[STORAGE_KEY];
      } catch (_) {}
    }

    if (saved) {
      config = mergeConfig(saved);
    }

    mirrorWindowLayoutsToPageLocalStorage();
    postHydrateSessionStorage(getActiveLayoutProfile());

    extApi?.storage?.onChanged?.addListener?.((changes, area) => {
      if (area !== 'local' && area !== 'sync') return;
      let shouldResync = false;
      let profileChanged = false;

      if (changes[STORAGE_KEY]?.newValue) {
        const prevProfile = config.windowPersistence?.activeProfileId;
        const prevScope = config.windowPersistence?.autoSwitchScope;
        const prevFloatingHud = Boolean(config.floatingPriorityHud);
        config = mergeConfig(changes[STORAGE_KEY].newValue);
        if (!prevFloatingHud && config.floatingPriorityHud) {
          userClosedPriorityHud = false;
        }
        if (
          config.windowPersistence?.activeProfileId !== prevProfile ||
          config.windowPersistence?.autoSwitchScope !== prevScope
        ) {
          profileChanged = true;
        }
        shouldResync = true;
      }

      if (area === 'local' && changes[LAYOUTS_STORAGE_KEY]?.newValue) {
        layoutsStore = normalizeLayoutsStore(changes[LAYOUTS_STORAGE_KEY].newValue);
        shouldResync = true;
      }

      if (shouldResync) {
        mirrorWindowLayoutsToPageLocalStorage();
        postHydrateSessionStorage(getActiveLayoutProfile());
        if (profileChanged && isGameRoute()) {
          queuePersistedPopoutsForMatch();
        }
        scheduleSync();
      }
    });
  }

  async function init() {
    await loadConfig();
    setupObservers();
    setupShortcuts();
    setupNavigationHooks();
    scheduleSync();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
