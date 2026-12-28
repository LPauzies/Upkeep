import { useEffect, useState } from 'react';
import { AlertTriangle, Check, RotateCcw } from 'lucide-react';
import {
  COLOR_GROUPS,
  COLOR_PRESETS,
  COLORBLIND_OPTIONS,
  DEFAULT_UPKEEP_CONFIG,
  DEFAULT_WINDOW_PERSISTENCE,
  SELECTOR_LABELS,
  WINDOW_ZONE_ROWS,
  sanitizeHex,
} from '../extension/defaults';
import {
  DEFAULT_SHORTCUTS,
  formatShortcutLabel,
  isBareWubrgKey,
  mergeShortcuts,
  shortcutFromKeyEvent,
} from '../extension/shortcuts';
import type {
  BattlefieldStyle,
  ColorblindMode,
  DomSelectorConfig,
  GraveyardLayout,
  TimelinePosition,
  UpkeepColors,
  UpkeepConfig,
  UpkeepShortcuts,
  UpkeepTheme,
  WindowAutoSwitchScope,
  WindowZoneId,
  WindowZoneRule,
} from '../extension/types';

interface ConfigViewProps {
  config: UpkeepConfig;
  onChange: (next: UpkeepConfig) => void;
}

function isValidCssSelector(selector: string): boolean {
  if (!selector.trim()) return false;
  try {
    document.querySelector(selector);
    return true;
  } catch {
    return false;
  }
}

const ALL_COLOR_FIELDS = COLOR_GROUPS.flatMap((g) => g.fields);

export function ConfigView({ config, onChange }: ConfigViewProps) {
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [popupTab, setPopupTab] = useState<'settings' | 'bug'>('settings');
  const [feedbackType, setFeedbackType] = useState<'bug' | 'feature'>('bug');
  const [bugTitle, setBugTitle] = useState('');
  const [bugArea, setBugArea] = useState('Horizontal Phase Timeline (midline)');
  const [bugDescription, setBugDescription] = useState('');
  const [recordingShortcut, setRecordingShortcut] = useState<keyof UpkeepShortcuts | null>(null);
  const [hexDrafts, setHexDrafts] = useState<Record<keyof UpkeepColors, string>>(() => ({
    ...config.colors,
  }));

  useEffect(() => {
    setHexDrafts({ ...config.colors });
  }, [config.colors]);

  useEffect(() => {
    if (!recordingShortcut) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRecordingShortcut(null);
        return;
      }
      const sc = mergeShortcuts(config.shortcuts);
      if (e.key === 'Backspace' || e.key === 'Delete') {
        onChange({
          ...config,
          shortcuts: { ...sc, [recordingShortcut]: '' },
        });
        setRecordingShortcut(null);
        flashNotice('Raccourci désactivé (Off).');
        return;
      }
      const captured = shortcutFromKeyEvent(e);
      if (!captured) return;
      const next: UpkeepShortcuts = { ...sc };
      (Object.keys(next) as (keyof UpkeepShortcuts)[]).forEach((k) => {
        if (k !== recordingShortcut && next[k] === captured) {
          next[k] = '';
        }
      });
      next[recordingShortcut] = captured;
      onChange({ ...config, shortcuts: next });
      setRecordingShortcut(null);
      flashNotice(`Raccourci mis à jour : ${formatShortcutLabel(captured)}.`);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [recordingShortcut, config, onChange]);

  function applyAltShortcuts() {
    setRecordingShortcut(null);
    onChange({
      ...config,
      shortcuts: {
        toggleTheme: 'alt+u',
        toggleGraveyard: 'alt+g',
        toggleLogs: 'alt+l',
      },
    });
    flashNotice('Raccourcis définis sur Alt+U, Alt+G, Alt+L.');
  }

  function resetShortcuts() {
    setRecordingShortcut(null);
    onChange({
      ...config,
      shortcuts: { ...DEFAULT_SHORTCUTS },
    });
    flashNotice('Raccourcis réinitialisés (U, G, L).');
  }

  function disableShortcut(key: keyof UpkeepShortcuts) {
    setRecordingShortcut(null);
    onChange({
      ...config,
      shortcuts: {
        ...mergeShortcuts(config.shortcuts),
        [key]: '',
      },
    });
    flashNotice('Raccourci désactivé (Off).');
  }

  const activeShortcuts = mergeShortcuts(config.shortcuts);
  const hasWubrgConflict = (Object.keys(activeShortcuts) as (keyof UpkeepShortcuts)[]).some((k) =>
    isBareWubrgKey(activeShortcuts[k])
  );

  function flashNotice(message: string) {
    setSavedNotice(message);
    window.setTimeout(() => setSavedNotice(null), 2600);
  }

  function updateField<K extends keyof UpkeepConfig>(key: K, value: UpkeepConfig[K]) {
    onChange({ ...config, [key]: value });
  }

  function applyColorblindPreset(mode: ColorblindMode) {
    onChange({
      ...config,
      colorblindMode: mode,
      colors: { ...COLOR_PRESETS[mode] },
    });
    const presetMeta = COLORBLIND_OPTIONS.find((p) => p.id === mode);
    flashNotice(`Palette « ${presetMeta?.title ?? mode} » appliquée.`);
  }

  function updateColor(key: keyof UpkeepColors, hex: string) {
    const clean = sanitizeHex(hex, COLOR_PRESETS[config.colorblindMode][key]);
    onChange({
      ...config,
      colors: {
        ...config.colors,
        [key]: clean,
      },
    });
  }

  function handleHexInputChange(key: keyof UpkeepColors, rawValue: string) {
    setHexDrafts((prev) => ({ ...prev, [key]: rawValue }));
    let candidate = rawValue.trim();
    if (candidate && !candidate.startsWith('#')) candidate = `#${candidate}`;
    if (/^#[0-9a-fA-F]{6}$/.test(candidate)) {
      updateColor(key, candidate);
    }
  }

  function handleHexBlur(key: keyof UpkeepColors) {
    setHexDrafts((prev) => ({ ...prev, [key]: config.colors[key].toUpperCase() }));
  }

  function resetColorsOnly() {
    onChange({
      ...config,
      colorblindMode: 'none',
      battlefieldStyle: 'solid',
      battlefieldTexture: true,
      colors: { ...COLOR_PRESETS.none },
    });
    flashNotice('Couleurs réinitialisées (Standard).');
  }

  function updateSelector(key: keyof DomSelectorConfig, value: string) {
    onChange({
      ...config,
      selectors: {
        ...config.selectors,
        [key]: value,
      },
    });
  }

  function updateWindowPersistence(patch: Partial<UpkeepConfig['windowPersistence']>) {
    onChange({
      ...config,
      windowPersistence: {
        ...config.windowPersistence,
        ...patch,
      },
    });
  }

  function updateWindowZoneRule(zoneId: WindowZoneId, field: keyof WindowZoneRule, value: boolean) {
    onChange({
      ...config,
      windowPersistence: {
        ...config.windowPersistence,
        zones: {
          ...config.windowPersistence.zones,
          [zoneId]: {
            ...config.windowPersistence.zones[zoneId],
            [field]: value,
          },
        },
      },
    });
  }

  function resetWindowPersistence() {
    onChange({
      ...config,
      windowPersistence: structuredClone(DEFAULT_WINDOW_PERSISTENCE),
    });
    flashNotice('Règles de persistance des fenêtres réinitialisées.');
  }

  function handleReset() {
    onChange(structuredClone(DEFAULT_UPKEEP_CONFIG));
    flashNotice('Configuration par défaut restaurée.');
  }

  function handleCopyJson() {
    navigator.clipboard.writeText(JSON.stringify(config, null, 2));
    flashNotice('JSON de configuration copié dans le presse-papiers.');
  }

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(242,238,230,0.09)] pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EEE6]">
            Couleurs, daltonisme &amp; adaptateur DOM Endstep
          </h1>
          <p className="mt-1.5 text-sm text-[#9CA3B2] max-w-2xl">
            Personnalisez chaque couleur en hexadécimal (battlefields par tour, phase active, stops,
            PV, barre de ciblage) ou activez un preset daltonien. Tout est synchronisé en direct avec
            le simulateur.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3FA372]">
              <Check className="w-3.5 h-3.5" />
              {savedNotice}
            </span>
          )}
          <button
            type="button"
            onClick={handleCopyJson}
            className="px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.06em] rounded-none bg-[#151922] hover:bg-[#1C222E] text-[#F2EEE6] border border-[rgba(242,238,230,0.16)] hover:border-[#C9A45C]/60 transition-colors whitespace-nowrap cursor-pointer"
          >
            Copier JSON
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.06em] rounded-none bg-[#151922] hover:bg-[#1C222E] text-[#9CA3B2] hover:text-[#F2EEE6] border border-[rgba(242,238,230,0.16)] hover:border-[rgba(242,238,230,0.3)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Réinitialiser
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Faithful Toolbar Popup Preview + Dimensions */}
        <div className="lg:col-span-5 space-y-6">
          {/* Interactive Miniature Chrome/Firefox Toolbar Popup (mirrors extension/src/popup/popup.html) */}
          <div className="rounded-none border border-[rgba(242,238,230,0.12)] bg-[#151922] p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F2EEE6]">
                Popup de la barre d’outils (interactif)
              </h2>
              <p className="text-xs text-[#9CA3B2] mt-1">
                Rendu fidèle du popup Chrome / Firefox avec interrupteur ON/OFF, mode daltonien et
                sélecteurs de couleurs rapides.
              </p>
            </div>

            <div className="max-w-[344px] mx-auto rounded-none border border-[rgba(242,238,230,0.18)] bg-[#0B0E14] overflow-hidden shadow-lg">
              {/* Popup Header */}
              <div className="flex items-center justify-between px-3.5 py-3 bg-[#141A26] border-b border-[rgba(242,238,230,0.09)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-none bg-[#0E1116] border border-[#C9A45C] flex items-center justify-center font-display text-xs font-bold text-[#F2EEE6]">
                    U
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <div className="text-xs font-bold text-[#F4F6FA] leading-tight">Upkeep</div>
                      <span className="px-1 py-[1px] rounded-none border border-[#C9A45C]/45 bg-[#C9A45C]/12 text-[#E6C67E] font-mono text-[9.5px] font-bold leading-tight">
                        v{config.version}
                      </span>
                    </div>
                    <div
                      className={`text-[10.5px] font-semibold leading-tight ${
                        config.enabled ? 'text-[#4CB782]' : 'text-[#E06C75]'
                      }`}
                    >
                      {config.enabled ? 'Active on endstep.cc' : 'Disabled'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.enabled}
                  onClick={() => updateField('enabled', !config.enabled)}
                  className={`relative w-10 h-5 rounded-none border transition-colors cursor-pointer ${
                    config.enabled
                      ? 'bg-[#C9A45C]/25 border-[#C9A45C]'
                      : 'bg-[#1D2534] border-[rgba(242,238,230,0.18)]'
                  }`}
                >
                  <span
                    className={`absolute top-[2px] w-3.5 h-3.5 rounded-none transition-all ${
                      config.enabled ? 'left-[22px] bg-[#C9A45C]' : 'left-[2px] bg-[#7E889C]'
                    }`}
                  />
                </button>
              </div>

              {/* Donate via PayPal bar */}
              <div className="px-3.5 py-2 bg-[#101520] border-b border-[rgba(242,238,230,0.1)]">
                <a
                  href="https://www.paypal.com/donate/?hosted_button_id=KG4BYMHFBMWCN"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-1.5 flex items-center justify-center gap-1.5 rounded-none border border-[#6EA8F0]/35 bg-[#6EA8F0]/10 hover:bg-[#6EA8F0]/20 hover:border-[#6EA8F0] text-[#9EC5F8] hover:text-[#DCEBFF] text-[10.5px] font-bold uppercase tracking-[0.05em] transition-colors"
                >
                  <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0 text-[#6EA8F0]" aria-hidden="true" fill="currentColor">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                  <span>Donate via PayPal</span>
                </a>
              </div>

              {/* Popup Tabs */}
              <div className="grid grid-cols-2 bg-[#101520] border-b border-[rgba(242,238,230,0.1)]">
                <button
                  type="button"
                  onClick={() => setPopupTab('settings')}
                  className={`py-2 text-[10.5px] font-bold uppercase tracking-[0.06em] border-b-2 transition-colors cursor-pointer ${
                    popupTab === 'settings'
                      ? 'bg-[#0B0E14] text-[#E6C67E] border-[#C9A45C]'
                      : 'text-[#8490A3] border-transparent hover:text-[#E4E8F0]'
                  }`}
                >
                  Settings
                </button>
                <button
                  type="button"
                  onClick={() => setPopupTab('bug')}
                  className={`py-2 text-[10.5px] font-bold uppercase tracking-[0.06em] border-l border-[rgba(242,238,230,0.08)] border-b-2 transition-colors cursor-pointer ${
                    popupTab === 'bug'
                      ? 'bg-[#0B0E14] text-[#E6C67E] border-b-[#C9A45C]'
                      : 'text-[#8490A3] border-b-transparent hover:text-[#E4E8F0]'
                  }`}
                >
                  Feedback
                </button>
              </div>

              {popupTab === 'settings' && !config.enabled && (
                <div className="px-3.5 py-2 bg-[#E06C75]/12 border-b border-[#E06C75]/25 text-[11px] text-[#F0A4AA]">
                  Upkeep is disabled — original Endstep UI is active.
                </div>
              )}

              {popupTab === 'bug' ? (
                <div className="p-3.5 space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 border border-[rgba(244,246,250,0.14)] bg-[#141A26]">
                    <button
                      type="button"
                      onClick={() => setFeedbackType('bug')}
                      className={`py-1.5 text-[10px] font-bold uppercase tracking-[0.05em] transition-colors cursor-pointer ${
                        feedbackType === 'bug'
                          ? 'bg-[#C9A45C]/20 text-[#E6C67E]'
                          : 'text-[#8490A3] hover:text-[#E4E8F0]'
                      }`}
                    >
                      Report Bug
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedbackType('feature')}
                      className={`py-1.5 text-[10px] font-bold uppercase tracking-[0.05em] border-l border-[rgba(244,246,250,0.12)] transition-colors cursor-pointer ${
                        feedbackType === 'feature'
                          ? 'bg-[#C9A45C]/20 text-[#E6C67E]'
                          : 'text-[#8490A3] hover:text-[#E4E8F0]'
                      }`}
                    >
                      Ask Feature
                    </button>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#9CA3B2]">
                      Title *
                    </label>
                    <input
                      type="text"
                      value={bugTitle}
                      onChange={(e) => setBugTitle(e.target.value)}
                      placeholder={
                        feedbackType === 'feature'
                          ? 'e.g. Custom hotkey to toggle Exile pop-out'
                          : 'e.g. Graveyard window resets on new match'
                      }
                      className="w-full px-2 py-1.5 rounded-none bg-[#141A26] border border-[rgba(244,246,250,0.16)] text-[11px] text-[#F4F6FA] placeholder:text-[#646F82] focus:outline-none focus:border-[#C9A45C]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#9CA3B2]">
                      Affected Area
                    </label>
                    <select
                      value={bugArea}
                      onChange={(e) => setBugArea(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-none bg-[#141A26] border border-[rgba(244,246,250,0.16)] text-[11px] text-[#F4F6FA] focus:outline-none focus:border-[#C9A45C]"
                    >
                      <option value="Horizontal Phase Timeline (midline)">Horizontal Phase Timeline (midline)</option>
                      <option value="Opponent Graveyard / Your Graveyard (right rail)">Opponent / Your Graveyard (right rail)</option>
                      <option value="Game Log (left rail)">Game Log (left rail)</option>
                      <option value="Persistent Pop-out Windows / Layout Profiles">Persistent Pop-out Windows / Layout Profiles</option>
                      <option value="The Stack / Floating Modals / Right-click Menus">The Stack / Floating Modals / Menus</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#9CA3B2]">
                      {feedbackType === 'feature' ? 'Proposed feature *' : 'What happened? *'}
                    </label>
                    <textarea
                      rows={3}
                      value={bugDescription}
                      onChange={(e) => setBugDescription(e.target.value)}
                      placeholder={
                        feedbackType === 'feature'
                          ? 'Describe the feature or UI improvement you would like...'
                          : 'Describe what went wrong and what you expected...'
                      }
                      className="w-full px-2 py-1.5 rounded-none bg-[#141A26] border border-[rgba(244,246,250,0.16)] text-[11px] text-[#F4F6FA] placeholder:text-[#646F82] focus:outline-none focus:border-[#C9A45C]"
                    />
                  </div>
                  <div className="px-2 py-1 border border-[rgba(244,246,250,0.09)] bg-[#111621] font-mono text-[9.5px] text-[#8490A3]">
                    Upkeep v{config.version} ·{' '}
                    {typeof navigator !== 'undefined' && /firefox/i.test(navigator.userAgent)
                      ? 'Firefox (Desktop)'
                      : typeof navigator !== 'undefined' &&
                          (/edg\/|opr\/|opera|vivaldi|brave/i.test(navigator.userAgent) ||
                            Boolean((navigator as Navigator & { brave?: unknown }).brave))
                        ? 'Brave / Edge / Other Chromium'
                        : 'Chrome'}
                  </div>
                  <a
                    href={
                      feedbackType === 'feature'
                        ? `https://github.com/LPauzies/Upkeep/issues/new?template=feature_request.yml&labels=enhancement&title=${encodeURIComponent(
                            `[Feature]: ${bugTitle || 'Feature request'}`
                          )}&proposal=${encodeURIComponent(bugDescription)}`
                        : `https://github.com/LPauzies/Upkeep/issues/new?template=bug_report.yml&labels=bug&title=${encodeURIComponent(
                            `[Bug]: ${bugTitle || 'Issue report'}`
                          )}&browser=${encodeURIComponent(
                            typeof navigator !== 'undefined' && /firefox/i.test(navigator.userAgent)
                              ? 'Firefox (Desktop)'
                              : typeof navigator !== 'undefined' &&
                                  (/edg\/|opr\/|opera|vivaldi|brave/i.test(navigator.userAgent) ||
                                    Boolean((navigator as Navigator & { brave?: unknown }).brave))
                                ? 'Brave / Edge / Other Chromium'
                                : 'Chrome'
                          )}&version=${encodeURIComponent(`v${config.version}`)}&area=${encodeURIComponent(
                            bugArea
                          )}&description=${encodeURIComponent(bugDescription)}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full py-2 text-center rounded-none border border-[#C9A45C] bg-[#C9A45C] hover:bg-[#DBB76E] text-[#0B0E14] text-[10.5px] font-bold uppercase tracking-[0.05em] transition-colors"
                  >
                    {feedbackType === 'feature' ? 'Send Feature Request' : 'Send Bug Report'}
                  </a>
                </div>
              ) : (
                <>
              {/* Popup Feature Switches + Quick Colors */}
              <div
                className={`p-3.5 space-y-2 text-xs transition-opacity ${
                  config.enabled ? 'opacity-100' : 'opacity-45 pointer-events-none'
                }`}
              >
                <div className="text-[10px] font-bold tracking-wider uppercase text-[#8490A3]">
                  Layout &amp; Panels
                </div>
                {(
                  [
                    ['showMidlineTimeline', 'Horizontal Phase Timeline (midline)'],
                    ['alwaysShowOpponentGraveyard', 'Dual Graveyards in right rail (Opp + You)'],
                    ['autoOpenLogsLeft', 'Auto-open & dock Game Log (left rail)'],
                    ['swapGraveyardAndLog', 'Swap Graveyard & Game Log'],
                    ['hideActionToasts', 'Hide right-side action notifications'],
                    ['anchorStackTopLeft', 'Anchor "The Stack" at top-left of board'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-3 cursor-pointer text-[#E4E8F0]"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config[key])}
                      onChange={(e) => updateField(key, e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#C9A45C] cursor-pointer"
                    />
                  </label>
                ))}
                <label className="flex items-center justify-between gap-3 cursor-pointer text-[#E4E8F0]">
                  <span>Persist pop-out window layouts</span>
                  <input
                    type="checkbox"
                    checked={Boolean(config.windowPersistence.enabled)}
                    onChange={(e) => updateWindowPersistence({ enabled: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#C9A45C] cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 cursor-pointer text-[#E4E8F0]">
                  <span>Group duplicate cards in GY</span>
                  <input
                    type="checkbox"
                    checked={Boolean(config.graveyardGroupDuplicates)}
                    onChange={(e) => updateField('graveyardGroupDuplicates', e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#C9A45C] cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 cursor-pointer text-[#E4E8F0]">
                  <span>Auto-scroll GY to new cards</span>
                  <input
                    type="checkbox"
                    checked={Boolean(config.graveyardAutoScroll)}
                    onChange={(e) => updateField('graveyardAutoScroll', e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#C9A45C] cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 cursor-pointer text-[#E4E8F0]">
                  <span>Slim turn panel</span>
                  <input
                    type="checkbox"
                    checked={Boolean(config.slimRightRail)}
                    onChange={(e) => updateField('slimRightRail', e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#C9A45C] cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 cursor-pointer text-[#E4E8F0]">
                  <span>Per-player turn counter (MTGO)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(config.perPlayerTurnCounter)}
                    onChange={(e) => updateField('perPlayerTurnCounter', e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#C9A45C] cursor-pointer"
                  />
                </label>
                <label
                  className={`flex items-center justify-between gap-2 text-[11.5px] text-[#E4E8F0] ${
                    config.showMidlineTimeline ? '' : 'opacity-45'
                  }`}
                >
                  <span>Timeline</span>
                  <select
                    disabled={!config.showMidlineTimeline}
                    value={config.timelinePosition}
                    onChange={(e) => updateField('timelinePosition', e.target.value as TimelinePosition)}
                    className="w-[172px] px-2 py-1 rounded-none bg-[#141A26] border border-[rgba(244,246,250,0.16)] text-[11px] font-semibold text-[#F4F6FA] focus:outline-none focus:border-[#C9A45C]"
                  >
                    <option value="midline">Midline (between boards)</option>
                    <option value="above-hand">Above hand</option>
                  </select>
                </label>
                <label className="flex items-center justify-between gap-2 text-[11.5px] text-[#E4E8F0]">
                  <span>Graveyard</span>
                  <select
                    value={config.graveyardLayout}
                    onChange={(e) => updateField('graveyardLayout', e.target.value as GraveyardLayout)}
                    className="w-[172px] px-2 py-1 rounded-none bg-[#141A26] border border-[rgba(244,246,250,0.16)] text-[11px] font-semibold text-[#F4F6FA] focus:outline-none focus:border-[#C9A45C]"
                  >
                    <option value="stacked">Stacked</option>
                    <option value="compact2">2-Column compact</option>
                    <option value="grid">2-Column grid</option>
                  </select>
                </label>
                <label className="flex items-center justify-between gap-2 text-[11.5px] text-[#E4E8F0]">
                  <span>Theme</span>
                  <select
                    value={config.theme}
                    onChange={(e) => updateField('theme', e.target.value as UpkeepTheme)}
                    className="w-[172px] px-2 py-1 rounded-none bg-[#141A26] border border-[rgba(244,246,250,0.16)] text-[11px] font-semibold text-[#F4F6FA] focus:outline-none focus:border-[#C9A45C]"
                  >
                    <option value="upkeep">Upkeep (Obsidian &amp; Gold)</option>
                    <option value="endstep">Endstep (native)</option>
                  </select>
                </label>
                <label
                  className={`flex items-center justify-between gap-2 text-[11.5px] text-[#E4E8F0] ${
                    config.windowPersistence.enabled ? '' : 'opacity-45'
                  }`}
                >
                  <span>Layout profile</span>
                  <select
                    disabled={!config.windowPersistence.enabled}
                    value={config.windowPersistence.activeProfileId}
                    onChange={(e) => updateWindowPersistence({ activeProfileId: e.target.value })}
                    className="w-[172px] px-2 py-1 rounded-none bg-[#141A26] border border-[rgba(244,246,250,0.16)] text-[11px] font-semibold text-[#F4F6FA] focus:outline-none focus:border-[#C9A45C]"
                  >
                    <option value="default">Default Layout</option>
                  </select>
                </label>

                <div className="pt-2 border-t border-[rgba(242,238,230,0.08)] text-[10px] font-bold tracking-wider uppercase text-[#8490A3]">
                  Readability
                </div>
                {(
                  [
                    ['highContrastHud', 'High-legibility Player Plates'],
                    ['enableHoverZoom', 'Card hover zoom in Graveyards'],
                    ['hidePermanentAbilityGlow', 'Hide permanent ability glow'],
                    ['reduceUiGlow', 'Reduce ambient UI glow'],
                    ['textOnlyLogReveals', 'Text-only revealed cards in Log'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-3 cursor-pointer text-[#E4E8F0]"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config[key])}
                      onChange={(e) => updateField(key, e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#C9A45C] cursor-pointer"
                    />
                  </label>
                ))}

                <div className="pt-2 border-t border-[rgba(242,238,230,0.08)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold tracking-wider uppercase text-[#8490A3]">
                      Colors &amp; Colorblind
                    </span>
                    <button
                      type="button"
                      onClick={resetColorsOnly}
                      className="px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider rounded-none bg-[#141A26] border border-[rgba(244,246,250,0.14)] text-[#BCC5D4] hover:border-[#C9A45C] hover:text-[#E6C67E] cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-[11.5px] text-[#E4E8F0]">
                    <span>Colorblind preset</span>
                    <select
                      value={config.colorblindMode}
                      onChange={(e) => applyColorblindPreset(e.target.value as ColorblindMode)}
                      className="w-[172px] px-2 py-1 rounded-none bg-[#141A26] border border-[rgba(244,246,250,0.16)] text-[11px] font-semibold text-[#F4F6FA] focus:outline-none focus:border-[#C9A45C]"
                    >
                      <option value="none">Standard</option>
                      <option value="deuteranopia">Deuteranopia / Protanopia</option>
                      <option value="tritanopia">Tritanopia</option>
                      <option value="high-contrast">High Contrast</option>
                    </select>
                  </label>

                  <label className="flex items-center justify-between gap-2 text-[11.5px] text-[#E4E8F0]">
                    <span>Battlefield style</span>
                    <select
                      value={config.battlefieldStyle}
                      onChange={(e) => updateField('battlefieldStyle', e.target.value as BattlefieldStyle)}
                      className="w-[172px] px-2 py-1 rounded-none bg-[#141A26] border border-[rgba(244,246,250,0.16)] text-[11px] font-semibold text-[#F4F6FA] focus:outline-none focus:border-[#C9A45C]"
                    >
                      <option value="solid">Solid (Upkeep)</option>
                      <option value="gradient">Gradient (Endstep)</option>
                    </select>
                  </label>

                  <label className="flex items-center justify-between gap-3 cursor-pointer text-[11.5px] text-[#E4E8F0]">
                    <span>Subtle battlefield texture</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config.battlefieldTexture)}
                      onChange={(e) => updateField('battlefieldTexture', e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#C9A45C] cursor-pointer"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-1">
                    {ALL_COLOR_FIELDS.map((field) => (
                      <label
                        key={field.key}
                        title={field.label}
                        className="flex items-center gap-1.5 p-1 rounded-none bg-[#141A26] border border-[rgba(244,246,250,0.11)] hover:border-[#C9A45C]/60 cursor-pointer min-w-0"
                      >
                        <input
                          type="color"
                          value={config.colors[field.key]}
                          onChange={(e) => updateColor(field.key, e.target.value)}
                          className="w-5 h-5 p-0 border border-white/25 rounded-none bg-transparent cursor-pointer shrink-0"
                        />
                        <span className="flex flex-col min-w-0 leading-tight">
                          <span className="text-[9px] font-bold text-[#E4E8F0] truncate">
                            {field.short}
                          </span>
                          <span className="font-mono-tabular text-[8.5px] text-[#8490A3] uppercase">
                            {config.colors[field.key]}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="px-3.5 py-2.5 bg-[#141A26] border-t border-[rgba(242,238,230,0.09)] space-y-2">
                <div className="flex flex-wrap items-center justify-center gap-1 text-[10px] text-[#8490A3]">
                  <span>Keys:</span>
                  {(
                    [
                      ['toggleTheme', 'On/Off'],
                      ['toggleGraveyard', 'GY'],
                      ['toggleLogs', 'Logs'],
                    ] as [keyof UpkeepShortcuts, string][]
                  ).map(([key, shortLabel], idx) => {
                    const isRec = recordingShortcut === key;
                    const val = activeShortcuts[key];
                    return (
                      <span key={key} className="inline-flex items-center gap-1">
                        {idx > 0 && <span className="opacity-45">·</span>}
                        <button
                          type="button"
                          onClick={() => setRecordingShortcut(isRec ? null : key)}
                          title="Cliquez pour modifier (Échap pour annuler, Retour arrière pour désactiver)"
                          className={`inline-flex items-center gap-1 px-1 py-0.5 border transition-colors cursor-pointer ${
                            isRec
                              ? 'border-[#C9A45C] bg-[#C9A45C]/20 text-[#F2EEE6]'
                              : 'border-transparent hover:border-[#C9A45C]/45 text-[#9AA6B8]'
                          }`}
                        >
                          <kbd
                            className={`px-1 py-px text-[9px] font-bold border ${
                              isRec
                                ? 'bg-[#C9A45C] text-[#0D1017] border-[#C9A45C]'
                                : !val
                                  ? 'bg-[#111722] text-[#7A879C] border-dashed border-white/20'
                                  : 'bg-[#1D2534] text-[#C9A45C] border-white/15'
                            }`}
                          >
                            {isRec ? 'Press…' : formatShortcutLabel(val)}
                          </kbd>
                          <span>{shortLabel}</span>
                        </button>
                      </span>
                    );
                  })}
                </div>
                <div className="w-full py-1.5 text-center rounded-none border border-[#C9A45C]/45 bg-[#C9A45C]/12 text-[#E6C67E] text-[10.5px] font-bold uppercase tracking-[0.05em]">
                  Options, Shortcuts &amp; Colors
                </div>
              </div>
                </>
              )}
            </div>
          </div>

          {/* Rail Dimensions */}
          <div className="rounded-none border border-[rgba(242,238,230,0.12)] bg-[#151922] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#F2EEE6]">
              Dimensions des rails
            </h2>
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#9CA3B2]">Largeur du rail gauche (Logs &amp; Decision)</span>
                <span className="font-mono-tabular text-[#C9A45C]">{config.logsWidth}px</span>
              </div>
              <input
                type="range"
                min={230}
                max={340}
                step={4}
                value={config.logsWidth}
                onChange={(e) => updateField('logsWidth', Number(e.target.value))}
                className="w-full accent-[#C9A45C]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#9CA3B2]">Largeur du rail droit (Double cimetière)</span>
                <span className="font-mono-tabular text-[#C9A45C]">{config.graveyardWidth}px</span>
              </div>
              <input
                type="range"
                min={220}
                max={340}
                step={4}
                value={config.graveyardWidth}
                onChange={(e) => updateField('graveyardWidth', Number(e.target.value))}
                className="w-full accent-[#C9A45C]"
              />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Keyboard Shortcuts + Persistent Pop-out Windows + Theme Colors & Colorblind Mode + Endstep DOM Selector Editor */}
        <div className="lg:col-span-7 space-y-6">
          {/* Keyboard Shortcuts */}
          <div className="rounded-none border border-[rgba(242,238,230,0.12)] bg-[#151922] p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[rgba(242,238,230,0.08)]">
              <div>
                <h2 className="font-display text-base font-semibold text-[#F2EEE6]">
                  Raccourcis clavier (Shortcuts)
                </h2>
                <p className="mt-1 text-xs text-[#9CA3B2] leading-relaxed">
                  Personnalisez ou désactivez les raccourcis pour basculer entre Upkeep et le layout
                  natif Endstep ou ouvrir/masquer le cimetière (utile pour éviter les conflits avec
                  les touches de couleur de mana <span className="font-mono text-[#E6C67E]">W/U/B/R/G</span>{' '}
                  d’Endstep).
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={applyAltShortcuts}
                  className="px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] rounded-none bg-[#0E1116] hover:bg-[#1B2230] text-[#E6C67E] border border-[#C9A45C]/45 hover:border-[#C9A45C] transition-colors cursor-pointer"
                >
                  Alt+Touche
                </button>
                <button
                  type="button"
                  onClick={resetShortcuts}
                  className="px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] rounded-none bg-[#0E1116] hover:bg-[#1B2230] text-[#BCC5D4] hover:text-[#F2EEE6] border border-[rgba(242,238,230,0.16)] hover:border-[#C9A45C] transition-colors cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {(
                [
                  {
                    key: 'toggleTheme',
                    title: 'Basculer Upkeep / Layout natif',
                    desc: 'Alterne instantanément entre le layout Upkeep et l’interface native d’Endstep.',
                  },
                  {
                    key: 'toggleGraveyard',
                    title: 'Afficher / masquer le dock cimetière',
                    desc: 'Ouvre ou masque le rail de cimetière (ou ré-affiche les cimetières détachés).',
                  },
                  {
                    key: 'toggleLogs',
                    title: 'Afficher / masquer le journal de partie',
                    desc: 'Ouvre ou replie le panneau Game Log dans le rail.',
                  },
                ] as { key: keyof UpkeepShortcuts; title: string; desc: string }[]
              ).map((item) => {
                const binding = activeShortcuts[item.key];
                const isRec = recordingShortcut === item.key;
                const bareWubrg = isBareWubrgKey(binding);
                return (
                  <div
                    key={item.key}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 p-3 rounded-none bg-[#0E1116] border border-[rgba(242,238,230,0.1)]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#F2EEE6]">{item.title}</span>
                        {bareWubrg && (
                          <span className="text-[9.5px] font-semibold uppercase tracking-[0.04em] px-1.5 py-0.5 bg-[#C9A45C]/15 text-[#E6C67E] border border-[#C9A45C]/35">
                            Touche mana
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8F9BB0] mt-0.5">{item.desc}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRecordingShortcut(isRec ? null : item.key)}
                        className={`min-w-[104px] px-3 py-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.04em] rounded-none border transition-colors cursor-pointer ${
                          isRec
                            ? 'bg-[#C9A45C]/20 border-[#C9A45C] text-[#F4DDA6]'
                            : !binding
                              ? 'bg-[#121722] border-dashed border-[rgba(242,238,230,0.2)] text-[#7E8A9E]'
                              : 'bg-[#171E2C] border-[#C9A45C]/45 hover:border-[#C9A45C] text-[#E6C67E]'
                        }`}
                      >
                        {isRec ? 'Appuyez…' : formatShortcutLabel(binding)}
                      </button>
                      <button
                        type="button"
                        disabled={!binding}
                        onClick={() => disableShortcut(item.key)}
                        className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.05em] rounded-none bg-[#141A26] hover:bg-[#1E2738] text-[#9CA3B2] hover:text-[#F2EEE6] border border-[rgba(242,238,230,0.14)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        Off
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {hasWubrgConflict && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-none bg-[#C9A45C]/10 border border-[#C9A45C]/30 text-[11px] text-[#DEC082]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#C9A45C]" />
                <span>
                  Une ou plusieurs actions utilisent une touche simple W/U/B/R/G. Upkeep cède
                  automatiquement la priorité au sélecteur de couleur de mana d’Endstep, ou vous
                  pouvez passer sur <strong className="text-[#F2EEE6]">Alt+Touche</strong> /{' '}
                  <strong className="text-[#F2EEE6]">Off</strong>.
                </span>
              </div>
            )}
          </div>

          {/* Persistent Pop-out Windows & Layout Profiles */}
          <div className="rounded-none border border-[rgba(242,238,230,0.12)] bg-[#151922] p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[rgba(242,238,230,0.08)]">
              <div>
                <h2 className="font-display text-base font-semibold text-[#F2EEE6]">
                  Persistance des fenêtres pop-out &amp; Profils
                </h2>
                <p className="mt-1 text-xs text-[#9CA3B2] leading-relaxed">
                  Mémorise la position, la taille et l’état (détaché / ancré) de chaque fenêtre
                  Endstep d’une partie à l’autre, avec profils par format ou par deck dans
                  l’extension.
                </p>
              </div>
              <button
                type="button"
                onClick={resetWindowPersistence}
                className="px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] rounded-none bg-[#0E1116] hover:bg-[#1B2230] text-[#BCC5D4] hover:text-[#F2EEE6] border border-[rgba(242,238,230,0.16)] hover:border-[#C9A45C] transition-colors cursor-pointer"
              >
                Reset règles
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-none bg-[#0E1116] border border-[rgba(242,238,230,0.1)]">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F2EEE6]">
                  Changement automatique de profil
                </div>
                <div className="text-[11px] text-[#8F9BB0]">
                  Manuel (profil global) ou bascule automatique selon le format ou le deck détecté.
                </div>
              </div>
              <div
                className="inline-grid grid-cols-3 gap-1.5 shrink-0"
                role="radiogroup"
                aria-label="Changement automatique de profil"
              >
                {(
                  [
                    ['manual', 'Manual'],
                    ['format', 'Auto: Format'],
                    ['deck', 'Auto: Deck'],
                  ] as [WindowAutoSwitchScope, string][]
                ).map(([scopeId, label]) => {
                  const active = config.windowPersistence.autoSwitchScope === scopeId;
                  return (
                    <button
                      key={scopeId}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => updateWindowPersistence({ autoSwitchScope: scopeId })}
                      className={`px-2.5 py-1.5 rounded-none border text-[11px] font-bold tracking-[0.03em] transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#C9A45C]/15 border-[#C9A45C] text-[#F2D58B]'
                          : 'bg-[#141A26] border-[rgba(242,238,230,0.14)] text-[#BCC5D4] hover:border-[#C9A45C]/50 hover:text-[#F2EEE6]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="overflow-x-auto border border-[rgba(242,238,230,0.1)] bg-[#0E1116]">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#141A26] border-b border-[rgba(242,238,230,0.12)] text-[10px] font-bold uppercase tracking-[0.08em] text-[#C9A45C]">
                    <th className="text-left px-3 py-2">Zone / Fenêtre</th>
                    <th className="text-center px-2 py-2 w-20">Position</th>
                    <th className="text-center px-2 py-2 w-20">Taille</th>
                    <th className="text-center px-2 py-2 w-20">État</th>
                  </tr>
                </thead>
                <tbody>
                  {WINDOW_ZONE_ROWS.map((row) => {
                    const rule = config.windowPersistence.zones[row.id];
                    const disabled = !config.windowPersistence.enabled;
                    return (
                      <tr
                        key={row.id}
                        className={`border-b border-[rgba(242,238,230,0.06)] last:border-b-0 ${
                          disabled ? 'opacity-45' : ''
                        }`}
                      >
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#F2EEE6]">{row.label}</div>
                          <div className="text-[10.5px] text-[#7E889C]">{row.hint}</div>
                        </td>
                        <td className="text-center px-2 py-2">
                          <input
                            type="checkbox"
                            disabled={disabled}
                            checked={rule.persistPosition}
                            onChange={(e) =>
                              updateWindowZoneRule(row.id, 'persistPosition', e.target.checked)
                            }
                            aria-label={`${row.label} persistPosition`}
                            className="w-3.5 h-3.5 accent-[#C9A45C] cursor-pointer"
                          />
                        </td>
                        <td className="text-center px-2 py-2">
                          <input
                            type="checkbox"
                            disabled={disabled}
                            checked={rule.persistSize}
                            onChange={(e) =>
                              updateWindowZoneRule(row.id, 'persistSize', e.target.checked)
                            }
                            aria-label={`${row.label} persistSize`}
                            className="w-3.5 h-3.5 accent-[#C9A45C] cursor-pointer"
                          />
                        </td>
                        <td className="text-center px-2 py-2">
                          {row.hasState ? (
                            <input
                              type="checkbox"
                              disabled={disabled}
                              checked={rule.persistState}
                              onChange={(e) =>
                                updateWindowZoneRule(row.id, 'persistState', e.target.checked)
                              }
                              aria-label={`${row.label} persistState`}
                              className="w-3.5 h-3.5 accent-[#C9A45C] cursor-pointer"
                            />
                          ) : (
                            <span className="text-[#5B6578]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Theme Colors & Colorblind Presets */}
          <div className="rounded-none border border-[rgba(242,238,230,0.12)] bg-[#151922] p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[rgba(242,238,230,0.08)]">
              <div>
                <h2 className="font-display text-base font-semibold text-[#F2EEE6]">
                  Couleurs du thème &amp; Mode daltonien
                </h2>
                <p className="mt-1 text-xs text-[#9CA3B2] leading-relaxed">
                  Sélectionnez un preset accessible ou saisissez n’importe quelle couleur
                  hexadécimale <span className="font-mono-tabular text-[#DFBD78]">#RRGGBB</span>{' '}
                  (identique à la page Options de l’extension).
                </p>
              </div>
              <button
                type="button"
                onClick={resetColorsOnly}
                className="px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] rounded-none bg-[#0E1116] hover:bg-[#1B2230] text-[#BCC5D4] hover:text-[#F2EEE6] border border-[rgba(242,238,230,0.16)] hover:border-[#C9A45C] transition-colors cursor-pointer"
              >
                Reset couleurs
              </button>
            </div>

            {/* 4 Colorblind Presets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Mode daltonien">
              {COLORBLIND_OPTIONS.map((preset) => {
                const active = config.colorblindMode === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => applyColorblindPreset(preset.id)}
                    className={`p-3 rounded-none border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#C9A45C]/12 border-[#C9A45C]'
                        : 'bg-[#0E1116] border-[rgba(242,238,230,0.12)] hover:border-[#C9A45C]/50'
                    }`}
                  >
                    <div
                      className={`text-xs font-bold ${
                        active ? 'text-[#F2D58B]' : 'text-[#F2EEE6]'
                      }`}
                    >
                      {preset.title}
                    </div>
                    <div className="text-[11px] text-[#8F9BB0] mt-0.5">{preset.desc}</div>
                  </button>
                );
              })}
            </div>

            {/* Battlefield Background Style (Solid vs Gradient) */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-none bg-[#0E1116] border border-[rgba(242,238,230,0.1)]">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F2EEE6]">
                  Style du Battlefield
                </div>
                <div className="text-[11px] text-[#8F9BB0]">
                  Teinte pleine (Upkeep) ou dégradé progressif depuis les bords (style Endstep original).
                </div>
              </div>
              <div
                className="inline-grid grid-cols-2 gap-1.5 shrink-0"
                role="radiogroup"
                aria-label="Style du Battlefield"
              >
                {(
                  [
                    ['solid', 'Solid (Upkeep)'],
                    ['gradient', 'Gradient (Endstep)'],
                  ] as const
                ).map(([styleId, label]) => {
                  const active = config.battlefieldStyle === styleId;
                  return (
                    <button
                      key={styleId}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => updateField('battlefieldStyle', styleId)}
                      className={`px-3 py-1.5 rounded-none border text-[11px] font-bold tracking-[0.03em] transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#C9A45C]/15 border-[#C9A45C] text-[#F2D58B]'
                          : 'bg-[#141A26] border-[rgba(242,238,230,0.14)] text-[#BCC5D4] hover:border-[#C9A45C]/50 hover:text-[#F2EEE6]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Battlefield Surface Texture (Playmat micro-weave) */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-none bg-[#0E1116] border border-[rgba(242,238,230,0.1)]">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F2EEE6]">
                  Texture discrète du Battlefield
                </div>
                <div className="text-[11px] text-[#8F9BB0]">
                  Ajoute un grain textile discret (style tapis MTGO / Cockatrice) compatible Solid et Gradient.
                </div>
              </div>
              <div
                className="inline-grid grid-cols-2 gap-1.5 shrink-0"
                role="radiogroup"
                aria-label="Texture du Battlefield"
              >
                {(
                  [
                    [true, 'Texture discrète'],
                    [false, 'Uni (sans grain)'],
                  ] as const
                ).map(([enabledVal, label]) => {
                  const active = Boolean(config.battlefieldTexture) === enabledVal;
                  return (
                    <button
                      key={String(enabledVal)}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => updateField('battlefieldTexture', enabledVal)}
                      className={`px-3 py-1.5 rounded-none border text-[11px] font-bold tracking-[0.03em] transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#C9A45C]/15 border-[#C9A45C] text-[#F2D58B]'
                          : 'bg-[#141A26] border-[rgba(242,238,230,0.14)] text-[#BCC5D4] hover:border-[#C9A45C]/50 hover:text-[#F2EEE6]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Grouped Color Pickers + Hex Inputs */}
            <div className="space-y-5">
              {COLOR_GROUPS.map((group) => (
                <div key={group.title} className="space-y-2.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#C9A45C]">
                    {group.title}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {group.fields.map((field) => {
                      const draft = hexDrafts[field.key] ?? config.colors[field.key];
                      const normalizedDraft = draft.trim().startsWith('#')
                        ? draft.trim()
                        : `#${draft.trim()}`;
                      const isHexValid = /^#[0-9a-fA-F]{6}$/.test(normalizedDraft);
                      return (
                        <div
                          key={field.key}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-none bg-[#0E1116] border border-[rgba(242,238,230,0.1)]"
                        >
                          <div className="min-w-0">
                            <label
                              htmlFor={`color-hex-${field.key}`}
                              className="block text-xs font-semibold text-[#F2EEE6] truncate"
                            >
                              {field.label}
                            </label>
                            <span className="block text-[10.5px] text-[#7E889C] leading-snug">
                              {field.hint}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <input
                              type="color"
                              aria-label={field.label}
                              value={config.colors[field.key]}
                              onChange={(e) => updateColor(field.key, e.target.value)}
                              className="w-8 h-7 p-0 border border-white/25 rounded-none bg-transparent cursor-pointer"
                            />
                            <input
                              id={`color-hex-${field.key}`}
                              type="text"
                              maxLength={7}
                              spellCheck={false}
                              value={draft.toUpperCase()}
                              onChange={(e) => handleHexInputChange(field.key, e.target.value)}
                              onBlur={() => handleHexBlur(field.key)}
                              className={`w-[80px] px-2 py-1 rounded-none bg-[#151922] font-mono-tabular text-xs uppercase border focus:outline-none ${
                                isHexValid
                                  ? 'border-[rgba(242,238,230,0.18)] text-[#F2EEE6] focus:border-[#C9A45C]'
                                  : 'border-[#E06C75] text-[#F0A4AA]'
                              }`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Resilient Endstep DOM Selector Editor */}
          <div className="rounded-none border border-[rgba(242,238,230,0.12)] bg-[#151922] p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F2EEE6]">
                Sélecteurs CSS Endstep (fallback multi-sélecteurs)
              </h2>
              <p className="mt-1 text-xs text-[#9CA3B2] leading-relaxed">
                Si <span className="font-mono-tabular text-[#D8D3C9]">endstep.cc</span> modifie ses
                attributs HTML, mettez à jour ces sélecteurs ici ou depuis la page d’options de
                l’extension.
              </p>
            </div>

            <div className="space-y-4">
              {(Object.keys(config.selectors) as (keyof DomSelectorConfig)[]).map((key) => {
                const value = config.selectors[key];
                const valid = isValidCssSelector(value);
                const meta = SELECTOR_LABELS[key];
                return (
                  <div key={key} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`selector-${key}`}
                        className="text-xs font-semibold text-[#F2EEE6]"
                      >
                        {meta.label}
                      </label>
                      <span className="text-[11px] text-[#6C7486]">{meta.hint}</span>
                    </div>
                    <input
                      id={`selector-${key}`}
                      type="text"
                      value={value}
                      onChange={(e) => updateSelector(key, e.target.value)}
                      className={`w-full rounded-none bg-[#0E1116] px-3 py-2 font-mono-tabular text-xs text-[#F2EEE6] border focus:outline-none ${
                        valid
                          ? 'border-[rgba(242,238,230,0.14)] focus:border-[#C9A45C]'
                          : 'border-[#D9534F] focus:border-[#D9534F]'
                      }`}
                    />
                    {!valid && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] text-[#D9534F]">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Sélecteur CSS invalide — corrigez la syntaxe avant de packager.</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
