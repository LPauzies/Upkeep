import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ART_BOLT,
  ART_DRAGON,
  ART_KNIGHT,
  ART_SANCTUM,
  INITIAL_MATCH_STATE,
  OPPONENT_SPELL_POOL,
  PLAYMAT_TEXTURE_URL,
} from '../data/mockMatch';
import { downloadExtensionPackage } from '../extension/packager';
import { matchesShortcutBinding } from '../extension/shortcuts';
import type { MtgCard, UpkeepConfig } from '../extension/types';
import { CardZoomPreview } from './CardZoomPreview';
import { ManaCost } from './ManaCost';

interface EndstepSimulatorProps {
  config: UpkeepConfig;
}

type ViewMode = 'split' | 'upkeep' | 'endstep';
type DecisionMode = 'priority' | 'opening' | 'target' | 'attackers' | 'waiting';
type AutoPassKey = 'eot' | 'myturn' | 'action' | null;

interface PhaseStepDef {
  id: string;
  short: string;
  nativeLabel: string;
  group?: 'combat' | 'main' | 'ending';
  defaultMyStop?: boolean;
  defaultOppStop?: boolean;
}

const PHASE_STEPS: PhaseStepDef[] = [
  { id: 'untap', short: 'UNTAP', nativeLabel: 'UNTAP' },
  { id: 'upkeep', short: 'UPKEEP', nativeLabel: 'UPKEEP', defaultOppStop: true, defaultMyStop: true },
  { id: 'draw', short: 'DRAW', nativeLabel: 'DRAW' },
  { id: 'main1', short: 'MAIN 1', nativeLabel: 'Main 1', defaultOppStop: true, defaultMyStop: true },
  { id: 'begin_combat', short: 'BEG.', nativeLabel: 'BEGIN COMBAT', group: 'combat' },
  { id: 'attackers', short: 'ATK', nativeLabel: 'ATTACKERS', defaultOppStop: true, defaultMyStop: true },
  { id: 'blockers', short: 'BLK', nativeLabel: 'BLOCKERS', defaultOppStop: true, defaultMyStop: true },
  { id: 'first_strike', short: '1ST', nativeLabel: '1ST STRIKE' },
  { id: 'damage', short: 'DMG', nativeLabel: 'DAMAGE' },
  { id: 'end_combat', short: 'END C.', nativeLabel: 'END COMBAT', defaultOppStop: true },
  { id: 'main2', short: 'MAIN 2', nativeLabel: 'MAIN 2', group: 'main', defaultOppStop: true, defaultMyStop: true },
  { id: 'end', short: 'END', nativeLabel: 'END STEP', group: 'ending', defaultOppStop: true, defaultMyStop: true },
  { id: 'cleanup', short: 'CLEAN', nativeLabel: 'CLEANUP' },
];

const SIM_OPP_LAND: MtgCard = {
  id: 'sim-opp-plains',
  name: 'Plains',
  manaCost: [],
  typeLine: 'Basic Land — Plains',
  category: 'land',
  rulesText: '{T}: Add {W}.',
  artUrl: ART_SANCTUM,
  tapped: true,
};

const SIM_OPP_CREATURE: MtgCard = {
  id: 'sim-opp-magitek',
  name: 'Magitek Infantry',
  manaCost: ['W'],
  typeLine: 'Artifact Creature — Robot Soldier',
  category: 'creature',
  stats: '1/1',
  rulesText: 'Gets +1/+0 as long as you control another artifact.',
  artUrl: ART_KNIGHT,
  tapped: false,
};

const SIM_SELF_CREATURE: MtgCard = {
  id: 'sim-self-thraben',
  name: 'Thraben Inspector',
  manaCost: ['W'],
  typeLine: 'Creature — Human Soldier',
  category: 'creature',
  stats: '1/2',
  rulesText: 'When Thraben Inspector enters, investigate. (Create a Clue token.)',
  artUrl: ART_KNIGHT,
  tapped: false,
};

const SIM_SELF_LAND: MtgCard = {
  id: 'sim-self-plains',
  name: 'Plains',
  manaCost: [],
  typeLine: 'Basic Land — Plains',
  category: 'land',
  rulesText: '{T}: Add {W}.',
  artUrl: ART_SANCTUM,
  tapped: true,
};

const SIM_HAND_CARDS: MtgCard[] = [
  {
    id: 'sim-h1',
    name: 'Salt Road Packbeast',
    manaCost: ['5', 'W'],
    typeLine: 'Creature — Beast',
    category: 'creature',
    stats: '4/3',
    rulesText: 'This spell costs {1} less to cast for each creature you control. When it enters, draw a card.',
    artUrl: ART_DRAGON,
  },
  {
    id: 'sim-h2',
    name: 'Plains',
    manaCost: [],
    typeLine: 'Basic Land — Plains',
    category: 'land',
    rulesText: '{T}: Add {W}.',
    artUrl: ART_SANCTUM,
  },
  {
    id: 'sim-h3',
    name: 'Thraben Inspector',
    manaCost: ['W'],
    typeLine: 'Creature — Human Soldier',
    category: 'creature',
    stats: '1/2',
    rulesText: 'When this creature enters, investigate.',
    artUrl: ART_KNIGHT,
  },
  {
    id: 'sim-h4',
    name: 'Mechanized Ninja Cavalry',
    manaCost: ['1', 'W'],
    typeLine: 'Artifact Creature — Robot Ninja',
    category: 'creature',
    stats: '1/1',
    rulesText: 'When this creature enters, create a 1/1 colorless Robot artifact creature token.',
    artUrl: ART_BOLT,
  },
  {
    id: 'sim-h5',
    name: 'Plains',
    manaCost: [],
    typeLine: 'Basic Land — Plains',
    category: 'land',
    rulesText: '{T}: Add {W}.',
    artUrl: ART_SANCTUM,
  },
  {
    id: 'sim-h6',
    name: 'Leonardo, Big Brother',
    manaCost: ['2', 'W'],
    typeLine: 'Legendary Creature — Mutant Ninja Turtle',
    category: 'creature',
    stats: '1/3',
    rulesText: 'Sneak {1}{W}. Enters tapped and attacking.',
    artUrl: ART_DRAGON,
  },
];

interface SimLogLine {
  id: string;
  kind: 'turn' | 'phase' | 'event' | 'reveal';
  nativeTurnNum?: number;
  perPlayerTurnNum?: number;
  actor?: 'opp' | 'self';
  text: string;
  highlight?: string;
  revealedCards?: MtgCard[];
}

const INITIAL_SIM_LOGS: SimLogLine[] = [
  { id: 'l1', kind: 'event', text: 'Jacques Chibrac: Kept 7' },
  { id: 'l2', kind: 'event', text: 'Forge AI: Kept 7' },
  {
    id: 'l3',
    kind: 'turn',
    nativeTurnNum: 1,
    perPlayerTurnNum: 1,
    actor: 'opp',
    text: "OPPONENT'S TURN",
    highlight: 'FORGE AI',
  },
  { id: 'l4', kind: 'phase', text: 'MAIN PHASE' },
  { id: 'l5', kind: 'event', text: 'Forge AI played', highlight: 'Plains' },
  { id: 'l6', kind: 'phase', text: 'COMBAT' },
  { id: 'l7', kind: 'event', text: 'Forge AI declared 0 attackers' },
  { id: 'l8', kind: 'phase', text: 'MAIN PHASE (POST-COMBAT)' },
  { id: 'l9', kind: 'event', text: 'Forge AI cast', highlight: 'Magitek Infantry' },
  {
    id: 'l10',
    kind: 'turn',
    nativeTurnNum: 2,
    perPlayerTurnNum: 1,
    actor: 'self',
    text: 'YOUR TURN',
  },
  { id: 'l11', kind: 'phase', text: 'MAIN PHASE' },
  { id: 'l12', kind: 'event', text: 'Jacques Chibrac played', highlight: 'Plains' },
  { id: 'l13', kind: 'event', text: 'Jacques Chibrac cast', highlight: 'Thraben Inspector' },
  { id: 'l14', kind: 'event', text: 'Jacques Chibrac triggered', highlight: 'Thraben Inspector' },
  {
    id: 'l15',
    kind: 'reveal',
    text: 'Forge AI revealed 3',
    revealedCards: [SIM_OPP_CREATURE, SIM_HAND_CARDS[0], SIM_HAND_CARDS[3]],
  },
];

const COMPARISON_MATRIX = [
  {
    zone: 'Player Plates',
    endstep: 'Tall vertical glowing bar (.wr-plate-edge) + cramped 2-line "YOUR / MOVE" tag',
    upkeep: 'Full-plate turn & move highlight (gold / steel blue), zero bar, clean single-line badge & life deltas',
  },
  {
    zone: 'Decision Panel',
    endstep: 'Warm dark box with low-contrast target count; pushes layout unpredictably on Opening Hand',
    upkeep: 'Sharp Obsidian Slate & Gold frame, high-contrast target progress bar, clear Keep / Mulligan & Undo hierarchy',
  },
  {
    zone: 'Auto-Pass & Log Rail',
    endstep: '3 stacked full-width Auto-Pass rows eat ~152px; Log uses combined turn numbers (T1 / T2)',
    upkeep: 'Single-row compact Auto-Pass bar automatically reclaims ~110px for the Log; MTGO per-player turn numbers (T1 / T1)',
  },
  {
    zone: 'Battlefield & Phases',
    endstep: 'Heavy amber wash on own half; 13-step vertical phase list consumes the entire right rail',
    upkeep: '4-color turn-aware playmat + crisp midline 13-step horizontal stop bar with clickable per-player stops',
  },
  {
    zone: 'Right Rail & Graveyards',
    endstep: 'Zero live graveyard visibility — must click the small skull icon and open floating popups',
    upkeep: 'Permanent Dual Live Graveyards dock (Opp + Self) with Delirium counters, hover zoom & stacked/grid layouts',
  },
];

const NEXT_OPPORTUNITIES = [
  {
    title: 'Auto-reclaim Auto-Pass split height (Shipped)',
    detail:
      'Implemented: Upkeep now compacts the Leaf-Tree Auto-Pass leaf to its exact 1-row content height, slides Decision flush above it, expands the Game Log by ~110px, and realigns hairlines and grips.',
  },
  {
    title: 'Highlight non-empty Graveyard & Exile tallies',
    detail:
      'Tinting the skull / exile cells inside the horizontal .wr-tally strip when count > 0 makes Delirium, Escape, and Flashback threats readable at a glance.',
  },
  {
    title: 'Optional "Z Z Z" summoning-sickness cleanup',
    detail:
      'Endstep’s new creature cards overlay large "Z Z Z" watermarks over card art. An optional toggle could soften or replace it with a subtle corner indicator.',
  },
  {
    title: 'Compact / docked Stack mode',
    detail:
      'The floating Stack window (166×259px) can sit over top-left battlefield permanents. A compact text-list Stack option would keep the full board unobstructed during big stack wars.',
  },
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(20, 26, 36, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function MiniCard({
  card,
  variant,
  compact = false,
  showSummoningZ = false,
  showAbilityGlow = false,
  onHover,
}: {
  card: MtgCard;
  variant: 'endstep' | 'upkeep';
  compact?: boolean;
  showSummoningZ?: boolean;
  showAbilityGlow?: boolean;
  onHover: (card: MtgCard | null) => void;
}) {
  const isLand = card.category === 'land';
  const widthClass = compact ? 'w-[74px] h-[102px]' : 'w-[82px] h-[114px]';
  const borderColor =
    showAbilityGlow && variant === 'endstep'
      ? 'border-[#E6C068] shadow-[0_0_12px_rgba(230,192,104,0.45)]'
      : variant === 'upkeep'
      ? 'border-[#333B4C] hover:border-[#C9A45C]'
      : 'border-[#3E352A] hover:border-[#B99A5B]';

  return (
    <div
      onMouseEnter={() => onHover(card)}
      onMouseLeave={() => onHover(null)}
      className={`relative select-none transition-transform duration-150 ${widthClass} ${
        card.tapped ? 'rotate-90 mx-3' : ''
      } ${variant === 'upkeep' ? 'rounded-[3px]' : 'rounded-[5px]'} bg-[#14171F] border ${borderColor} overflow-hidden shadow-[0_8px_18px_rgba(0,0,0,0.65)] cursor-pointer`}
    >
      <div className="px-1.5 py-[2px] bg-[#1C2029]/95 border-b border-white/10 flex items-center justify-between gap-1">
        <span className="text-[8.5px] font-semibold text-[#F2EEE6] truncate leading-tight">
          {card.name}
        </span>
        {!isLand && card.manaCost.length > 0 && (
          <span className="text-[7.5px] font-mono-tabular text-[#D9C79E] shrink-0">
            {card.manaCost.join('')}
          </span>
        )}
      </div>

      <div className="relative h-[54%] w-full overflow-hidden bg-[#0E1116]">
        <img
          src={card.artUrl}
          alt={card.name}
          className="w-full h-full object-cover"
          draggable={false}
        />
        {showSummoningZ && variant === 'endstep' && (
          <span className="absolute inset-0 flex items-center justify-center text-[15px] font-bold tracking-widest text-white/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] pointer-events-none">
            Z Z Z
          </span>
        )}
      </div>

      <div className="px-1.5 py-1 bg-[#181B22] h-[34%] flex flex-col justify-between">
        <span className="text-[7px] text-[#A8AFBF] truncate">{card.typeLine}</span>
        <span className="text-[6.5px] text-[#8E95A4] line-clamp-2 leading-[1.2]">
          {card.rulesText}
        </span>
      </div>

      {card.stats && (
        <span className="absolute bottom-1 right-1 px-1 py-[1px] bg-[#0B0D12]/92 border border-white/25 text-[8.5px] font-mono-tabular font-bold text-[#F6F3EC] leading-none">
          {card.stats}
        </span>
      )}
    </div>
  );
}

interface BoardViewportProps {
  variant: 'endstep' | 'upkeep';
  config: UpkeepConfig;
  activeTurn: 'self' | 'opponent';
  decisionMode: DecisionMode;
  showStack: boolean;
  holdPriority: boolean;
  activeAutoPass: AutoPassKey;
  activePhaseId: string;
  phaseStops: Record<string, { my: boolean; opp: boolean }>;
  oppLife: number;
  selfLife: number;
  oppDelta: number | null;
  selfDelta: number | null;
  oppGraveyard: MtgCard[];
  selfGraveyard: MtgCard[];
  logs: SimLogLine[];
  interactive: boolean;
  onToggleHold: () => void;
  onToggleAutoPass: (key: Exclude<AutoPassKey, null>) => void;
  onSelectPhase: (phaseId: string) => void;
  onToggleStop: (phaseId: string, side: 'my' | 'opp') => void;
  onActionClick: (label: string) => void;
  onHoverCard: (card: MtgCard | null) => void;
}

function BoardViewport({
  variant,
  config,
  activeTurn,
  decisionMode,
  showStack,
  holdPriority,
  activeAutoPass,
  activePhaseId,
  phaseStops,
  oppLife,
  selfLife,
  oppDelta,
  selfDelta,
  oppGraveyard,
  selfGraveyard,
  logs,
  interactive,
  onToggleHold,
  onToggleAutoPass,
  onSelectPhase,
  onToggleStop,
  onActionClick,
  onHoverCard,
}: BoardViewportProps) {
  const isUpkeep = variant === 'upkeep';
  const isMyTurn = activeTurn === 'self';
  const isDeciding = decisionMode !== 'waiting';
  const showOpeningEmpty = decisionMode === 'opening';

  // Turn number display: native Endstep combines turns (T1 Opp, T2 You), Upkeep uses MTGO per-player (T1 Opp, T1 You)
  const displayTurnNum =
    decisionMode === 'opening'
      ? 0
      : isUpkeep && config.perPlayerTurnCounter
      ? 1
      : isMyTurn
      ? 2
      : 1;

  const oppDistinctTypes = useMemo(() => {
    const types = new Set(oppGraveyard.map((c) => c.category));
    return types.size;
  }, [oppGraveyard]);

  // Battlefield colors for Upkeep vs native New Endstep
  const oppBgColor = isMyTurn ? config.colors.bfOppMyTurn : config.colors.bfOppOppTurn;
  const selfBgColor = isMyTurn ? config.colors.bfSelfMyTurn : config.colors.bfSelfOppTurn;

  const oppHalfStyle = isUpkeep
    ? {
        backgroundColor: oppBgColor,
        backgroundImage:
          config.battlefieldStyle === 'gradient'
            ? `linear-gradient(180deg, ${hexToRgba(oppBgColor, 0.96)} 0%, #0D1119 100%)`
            : undefined,
      }
    : {
        backgroundColor: '#120F0B',
        backgroundImage: !isMyTurn
          ? 'linear-gradient(180deg, rgba(164, 118, 48, 0.24) 0%, rgba(18, 15, 11, 0.95) 75%)'
          : 'linear-gradient(180deg, rgba(38, 31, 22, 0.35) 0%, rgba(16, 13, 10, 0.98) 100%)',
      };

  const selfHalfStyle = isUpkeep
    ? {
        backgroundColor: selfBgColor,
        backgroundImage:
          config.battlefieldStyle === 'gradient'
            ? `linear-gradient(0deg, ${hexToRgba(selfBgColor, 0.96)} 0%, #0D1119 100%)`
            : undefined,
      }
    : {
        backgroundColor: '#130F0A',
        backgroundImage: isMyTurn
          ? 'linear-gradient(0deg, rgba(196, 144, 52, 0.36) 0%, rgba(74, 53, 21, 0.18) 52%, rgba(18, 15, 11, 0.92) 100%)'
          : 'linear-gradient(0deg, rgba(36, 30, 22, 0.3) 0%, rgba(16, 13, 10, 0.96) 100%)',
      };

  const selfPlateHighlight = isUpkeep
    ? isMyTurn || isDeciding
      ? 'bg-gradient-to-r from-[#C9A45C]/18 via-[#151A25] to-[#11151F] border-[#C9A45C]/80 shadow-[inset_0_0_0_1px_rgba(201,164,92,0.22)]'
      : 'bg-[#0F131B] border-white/10'
    : 'bg-[#120F0B] border-[#2C241B]';

  const oppPlateHighlight = isUpkeep
    ? !isMyTurn
      ? 'bg-gradient-to-r from-[#5D87B8]/22 via-[#131926] to-[#10141E] border-[#5D87B8]/75 shadow-[inset_0_0_0_1px_rgba(93,135,184,0.22)]'
      : 'bg-[#0F131B] border-white/10'
    : 'bg-[#120F0B] border-[#2C241B]';

  const isSwapped = isUpkeep && config.swapGraveyardAndLog;
  const textOnlyReveals = isUpkeep && config.textOnlyLogReveals;

  const gameLogBlock = (
    <div className="flex-1 min-h-0 flex flex-col">
      <div
        className={`px-3 py-1.5 flex items-center justify-between border-b ${
          isUpkeep
            ? 'bg-[#111622] border-white/10'
            : 'bg-[#15110C] border-[#292219]'
        }`}
      >
        <span
          className={
            isUpkeep
              ? 'text-[10px] font-bold uppercase tracking-[0.12em] text-[#C9A45C]'
              : 'text-[11px] font-medium italic text-[#C8BEAC]'
          }
        >
          {isUpkeep ? 'LOG' : 'Log'}
        </span>
        <span className="text-[11px] text-[#8E95A5]" title="Pop out log">
          ↗
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2 flex flex-col justify-end gap-1 text-[10.5px] leading-snug">
        {showOpeningEmpty ? (
          <div className="my-auto text-center text-[11px] text-[#6E7484]">
            No events yet
          </div>
        ) : (
          logs.map((entry) => {
            if (entry.kind === 'turn') {
              const tNum =
                isUpkeep && config.perPlayerTurnCounter
                  ? entry.perPlayerTurnNum
                  : entry.nativeTurnNum;
              return (
                <div
                  key={entry.id}
                  className={`mt-1.5 pt-1 border-t flex items-center justify-between ${
                    isUpkeep
                      ? entry.actor === 'self'
                        ? 'border-[#C9A45C]/35 text-[#DFBD78]'
                        : 'border-[#5D87B8]/35 text-[#8AB4E6]'
                      : 'border-[#3B3022] text-[#C9A45C]'
                  }`}
                >
                  <span className="font-mono-tabular font-bold text-[10px] tracking-wide">
                    T{tNum} {entry.text}
                  </span>
                  {entry.highlight && (
                    <span className="text-[9px] uppercase tracking-wider opacity-70">
                      {entry.highlight}
                    </span>
                  )}
                </div>
              );
            }
            if (entry.kind === 'phase') {
              return (
                <div
                  key={entry.id}
                  className="text-center text-[8.5px] uppercase tracking-[0.14em] text-[#7D828F] py-0.5"
                >
                  {entry.text}
                </div>
              );
            }
            if (entry.kind === 'reveal' && entry.revealedCards) {
              return (
                <div
                  key={entry.id}
                  className={`text-[10px] ${
                    isUpkeep ? 'text-[#C6CCD8]' : 'text-[#B8AE9D]'
                  }`}
                >
                  <div>
                    <span className="opacity-50 mr-1">◉</span>
                    {entry.text}
                  </div>
                  {textOnlyReveals ? (
                    <div className="pl-3 mt-0.5 text-[9.5px] leading-snug text-[#9CA3B2]">
                      {entry.revealedCards.map((card, idx) => (
                        <span key={card.id}>
                          {idx > 0 && ', '}
                          <span
                            onMouseEnter={() => onHoverCard(card)}
                            onMouseLeave={() => onHoverCard(null)}
                            className="font-semibold text-[#C9A45C] hover:underline cursor-pointer"
                          >
                            {card.name}
                          </span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="pl-3 mt-1 flex items-center gap-1">
                      {entry.revealedCards.map((card) => (
                        <img
                          key={card.id}
                          src={card.artUrl}
                          alt={card.name}
                          onMouseEnter={() => onHoverCard(card)}
                          onMouseLeave={() => onHoverCard(null)}
                          className="w-[26px] h-[36px] object-cover border border-white/20 cursor-pointer"
                          draggable={false}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            }
            return (
              <div
                key={entry.id}
                className={`text-[10px] ${
                  isUpkeep ? 'text-[#C6CCD8]' : 'text-[#B8AE9D]'
                }`}
              >
                <span className="opacity-50 mr-1">•</span>
                {entry.text}{' '}
                {entry.highlight && (
                  <strong className="font-semibold text-[#F5F1E8]">{entry.highlight}</strong>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const dualGraveyardsBlock = (
    <div className="flex-1 min-h-0 flex flex-col divide-y divide-white/10">
      {/* Opponent Graveyard Dock */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="px-3 py-1.5 bg-[#121722] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#DFBD78] truncate">
              Opponent GY
            </span>
            <span className="font-mono-tabular text-[10px] font-bold text-[#F2EEE6]">
              {oppGraveyard.length}
            </span>
          </div>
          {oppDistinctTypes > 0 && (
            <span className="text-[9px] font-mono-tabular text-[#9CA3B2]">
              {oppDistinctTypes} types
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
          {oppGraveyard.length === 0 ? (
            <div className="my-auto text-center text-[10px] text-[#6E7485] px-2">
              Opponent graveyard updates live here.
            </div>
          ) : (
            oppGraveyard.map((card) => (
              <div
                key={card.id}
                onMouseEnter={() => onHoverCard(card)}
                onMouseLeave={() => onHoverCard(null)}
                className="px-2 py-1.5 bg-[#141925] hover:bg-[#1B2233] border border-white/10 hover:border-[#C9A45C]/60 flex items-center justify-between gap-2 cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold text-[#F2EEE6] truncate">
                    {card.name}
                  </div>
                  <div className="text-[8.5px] text-[#8E96A8] truncate">{card.typeLine}</div>
                </div>
                <ManaCost cost={card.manaCost} compact />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Your Graveyard Dock */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="px-3 py-1.5 bg-[#121722] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#89B4E8] truncate">
              Your GY
            </span>
            <span className="font-mono-tabular text-[10px] font-bold text-[#F2EEE6]">
              {selfGraveyard.length}
            </span>
          </div>
          <span className="text-[9px] font-mono-tabular text-[#6F788A]">LIVE</span>
        </div>

        <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
          {selfGraveyard.length === 0 ? (
            <div className="my-auto text-center text-[10px] text-[#6E7485] px-2">
              Your graveyard cards appear live here.
            </div>
          ) : (
            selfGraveyard.map((card) => (
              <div
                key={card.id}
                onMouseEnter={() => onHoverCard(card)}
                onMouseLeave={() => onHoverCard(null)}
                className="px-2 py-1.5 bg-[#141925] hover:bg-[#1B2233] border border-white/10 hover:border-[#5D87B8]/70 flex items-center justify-between gap-2 cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold text-[#F2EEE6] truncate">
                    {card.name}
                  </div>
                  <div className="text-[8.5px] text-[#8E96A8] truncate">{card.typeLine}</div>
                </div>
                <ManaCost cost={card.manaCost} compact />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`w-full h-[760px] grid grid-cols-[268px_minmax(0,1fr)_242px] overflow-hidden select-none ${
        isUpkeep ? 'bg-[#0C1017] text-[#F2EEE6]' : 'bg-[#0F0C08] text-[#EDE5D5]'
      } ${interactive ? '' : 'pointer-events-none'}`}
    >
      {/* ================= LEFT RAIL ================= */}
      <aside
        className={`h-full flex flex-col border-r ${
          isUpkeep
            ? 'bg-[#0D1119] border-[rgba(242,238,230,0.09)]'
            : 'bg-[#110E0A] border-[#2A231A]'
        }`}
      >
        {/* 1. Opponent Plate */}
        <div className={`relative flex items-center gap-3 px-3 py-2.5 border-b ${oppPlateHighlight}`}>
          {/* Native Endstep vertical .wr-plate-edge bar */}
          {!isUpkeep && (
            <div
              className={`absolute left-0 top-1.5 bottom-1.5 w-[4px] ${
                !isMyTurn
                  ? 'bg-gradient-to-b from-[#DFBD78] via-[#C9A45C] to-[#8C6D32] shadow-[0_0_8px_rgba(201,164,92,0.5)]'
                  : 'bg-[#2C251C]'
              }`}
            />
          )}
          <div className={`flex flex-col items-center justify-center min-w-[44px] ${!isUpkeep ? 'pl-1.5' : ''}`}>
            <div className="flex items-baseline gap-1">
              <span className="font-mono-tabular text-[26px] font-bold leading-none text-[#F4EFE6]">
                {oppLife}
              </span>
              {isUpkeep && oppDelta !== null && (
                <span
                  className={`font-mono-tabular text-[10px] font-bold ${
                    oppDelta < 0 ? 'text-[#E06C65]' : 'text-[#5DBB87]'
                  }`}
                >
                  {oppDelta > 0 ? `+${oppDelta}` : oppDelta}
                </span>
              )}
            </div>
            {!isMyTurn && (
              <span
                className={
                  isUpkeep
                    ? 'mt-1 px-1.5 py-[1px] bg-[#5D87B8] text-[#0B0F17] text-[8px] font-bold uppercase tracking-[0.06em] whitespace-nowrap'
                    : 'mt-1 px-1 py-[1px] bg-[#C9A45C] text-[#15110B] text-[8px] font-bold uppercase leading-[1.05] text-center'
                }
              >
                {isUpkeep ? 'OPP TURN' : 'OPP\nMOVE'}
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="text-[12px] font-semibold tracking-tight text-[#F2EEE6] truncate mb-1.5">
              Forge AI
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[
                { label: 'Deck', val: 53, icon: '▤', accent: false },
                { label: 'Hand', val: 5, icon: '✋', accent: false },
                { label: 'GY', val: oppGraveyard.length, icon: '☠', accent: isUpkeep && oppGraveyard.length > 0 },
                { label: 'Exile', val: 0, icon: '✦', accent: false },
              ].map((cell) => (
                <div
                  key={cell.label}
                  title={`${cell.label}: ${cell.val}`}
                  className={`flex items-center justify-center gap-1 py-1 text-[10.5px] font-mono-tabular border ${
                    cell.accent
                      ? 'bg-[#C9A45C]/15 border-[#C9A45C]/65 text-[#F2D59B] font-bold'
                      : isUpkeep
                      ? 'bg-[#151A25] border-white/10 text-[#C8CFDC]'
                      : 'bg-[#191510] border-[#2C241B] text-[#B9AE9A]'
                  }`}
                >
                  <span className="text-[9px] opacity-75">{cell.icon}</span>
                  <span>{cell.val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2. Game Log (or Dual Graveyards when swapped in MTGO mode) */}
        {isSwapped ? dualGraveyardsBlock : gameLogBlock}

        {/* 3. Decision Frame (.pk-frame) */}
        <div
          className={`px-3 py-2.5 border-t ${
            isUpkeep
              ? isDeciding
                ? 'bg-[#121722] border-[#C9A45C]/65'
                : 'bg-[#0F131C] border-white/10'
              : 'bg-[#16120D] border-[#30271D]'
          }`}
        >
          {decisionMode === 'priority' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span
                  className={`text-[9.5px] font-bold uppercase tracking-[0.12em] ${
                    isUpkeep ? 'text-[#DFBD78]' : 'text-[#C8A766]'
                  }`}
                >
                  YOUR PRIORITY
                </span>
                {isUpkeep && (
                  <span className="text-[9px] font-mono-tabular text-[#8A93A5]">SPACE</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onActionClick('Passed Priority')}
                  className={
                    isUpkeep
                      ? 'flex-1 py-2 px-3 bg-[#C9A45C] hover:bg-[#DFBD78] text-[#0E1116] font-bold text-[11px] uppercase tracking-[0.08em] rounded-none border border-[#E5C98B]/60 transition-colors cursor-pointer'
                      : 'ml-auto py-2 px-3 bg-[#DFC88E] hover:bg-[#EBD8A8] text-[#17120A] font-bold text-[10.5px] uppercase tracking-[0.06em] rounded-[4px] border border-[#F2E0B2] transition-colors cursor-pointer'
                  }
                >
                  PASS PRIORITY{' '}
                  <span className="ml-1 px-1 py-[1px] text-[8.5px] bg-black/15 border border-black/20">
                    SPACE
                  </span>
                </button>
                {isUpkeep && (
                  <button
                    type="button"
                    onClick={() => onActionClick('Undo')}
                    className="py-2 px-2.5 text-[10px] font-bold uppercase tracking-wider text-[#F8E7E7] border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: config.colors.undoButton,
                      borderColor: 'rgba(255,255,255,0.18)',
                    }}
                  >
                    Undo
                  </button>
                )}
              </div>
            </div>
          )}

          {decisionMode === 'opening' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#F4EFE6]">Opening Hand</div>
              <div className="text-[10.5px] text-[#9EA6B6] mb-2">
                Keep this 7-card hand, or mulligan?
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onActionClick('Kept 7-card hand')}
                  className={
                    isUpkeep
                      ? 'py-1.5 text-[11px] font-bold uppercase tracking-[0.07em] bg-[#C9A45C] hover:bg-[#DFBD78] text-[#0E1116] rounded-none cursor-pointer'
                      : 'py-1.5 text-[11px] font-semibold bg-[#DFC88E] text-[#17120A] rounded-[4px] cursor-pointer'
                  }
                >
                  Keep
                </button>
                <button
                  type="button"
                  onClick={() => onActionClick('Mulliganed hand')}
                  className={
                    isUpkeep
                      ? 'py-1.5 text-[11px] font-bold uppercase tracking-[0.07em] bg-[#1A202E] hover:bg-[#232B3D] text-[#E6E2D8] border border-white/15 rounded-none cursor-pointer'
                      : 'py-1.5 text-[11px] font-medium bg-[#221C14] text-[#D8CEBC] border border-[#3E3325] rounded-[4px] cursor-pointer'
                  }
                >
                  Mulligan
                </button>
              </div>
            </div>
          )}

          {decisionMode === 'target' && (
            <div>
              <div className="text-[11.5px] font-semibold text-[#F4EFE6] mb-1">
                Choose target creature
              </div>
              <div
                className={`px-2 py-1.5 text-[10px] font-mono-tabular font-bold uppercase tracking-wider flex items-center justify-between border ${
                  isUpkeep
                    ? 'text-[#0E1116]'
                    : 'bg-[#1D1812] border-[#382F23] text-[#9B907E]'
                }`}
                style={
                  isUpkeep
                    ? {
                        backgroundColor: config.colors.targetBar,
                        borderColor: config.colors.targetBar,
                      }
                    : undefined
                }
              >
                <span>0/1 NEED 1 MORE</span>
                <span>ESC CANCEL</span>
              </div>
            </div>
          )}

          {decisionMode === 'attackers' && (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#DFBD78] mb-1.5">
                Declare Attackers
              </div>
              <button
                type="button"
                onClick={() => onActionClick('Declared 0 attackers')}
                className={
                  isUpkeep
                    ? 'w-full py-2 bg-[#C9A45C] hover:bg-[#DFBD78] text-[#0E1116] text-[10.5px] font-bold uppercase tracking-[0.07em] rounded-none cursor-pointer'
                    : 'w-full py-2 bg-[#DFC88E] text-[#17120A] text-[10.5px] font-bold uppercase rounded-[4px] cursor-pointer'
                }
              >
                Done Selecting Attackers
              </button>
            </div>
          )}

          {decisionMode === 'waiting' && (
            <div className="py-1 text-[11px] text-[#8E95A6] flex items-center justify-between">
              <span>Forge AI is deciding.</span>
              <span className="font-mono-tabular text-[9.5px] opacity-70">WAIT</span>
            </div>
          )}
        </div>

        {/* 4. Auto-Pass Area */}
        {isUpkeep ? (
          <div className="px-2.5 py-2 border-t border-white/10 bg-[#0D1119]">
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['eot', 'EOT', 'E', 'Auto-pass until End of Turn'],
                  ['myturn', 'MY TURN', 'B', 'Auto-pass until Before My Turn'],
                  ['action', 'ACTION', 'R', 'Auto-pass until Opponent Action / End Step'],
                ] as const
              ).map(([key, label, shortcut, title]) => {
                const active = activeAutoPass === key;
                return (
                  <button
                    key={key}
                    type="button"
                    title={title}
                    onClick={() => onToggleAutoPass(key)}
                    className={`py-1.5 px-1 text-[9.5px] font-bold uppercase tracking-wide border flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#C9A45C]/22 border-[#C9A45C] text-[#F3D79B]'
                        : 'bg-[#141925] border-white/10 text-[#9CA3B2] hover:border-white/25 hover:text-[#F2EEE6]'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="px-1 py-[1px] text-[8px] font-mono-tabular bg-black/35 border border-white/15">
                      {shortcut}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="px-3 py-2 border-t border-[#2A231A] bg-[#110E0A]">
            <div className="flex items-center justify-between text-[9px] mb-1.5">
              <span className="font-bold uppercase tracking-[0.14em] text-[#9E9382]">AUTO-PASS</span>
              <span className="italic text-[#756C5E]">skip ahead</span>
            </div>
            <div className="flex flex-col gap-1">
              {(
                [
                  ['eot', 'END OF TURN', 'E'],
                  ['myturn', 'BEFORE MY TURN', 'B'],
                  ['action', 'ACTION / END STEP', 'R'],
                ] as const
              ).map(([key, label, shortcut]) => {
                const active = activeAutoPass === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onToggleAutoPass(key)}
                    className={`w-full px-2.5 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.06em] rounded-[4px] border flex items-center justify-between transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#352A18] border-[#C9A45C] text-[#F2D59B]'
                        : 'bg-[#17130E] border-[#2C241B] text-[#B8AE9D] hover:border-[#4A3D2C]'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="px-1.5 py-[1px] text-[8.5px] font-mono-tabular bg-black/35 border border-[#3E3325] rounded-[3px]">
                      {shortcut}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. Viewer Plate */}
        <div className={`relative flex items-center gap-3 px-3 py-2.5 border-t ${selfPlateHighlight}`}>
          {/* Native Endstep's vertical glowing left bar (.wr-plate-edge) */}
          {!isUpkeep && (
            <div
              className={`absolute left-0 top-1.5 bottom-1.5 w-[4px] ${
                isMyTurn || isDeciding
                  ? 'bg-gradient-to-b from-[#F1D596] via-[#C9A45C] to-[#7A5E29] shadow-[0_0_10px_rgba(201,164,92,0.65)]'
                  : 'bg-[#2C251C]'
              }`}
            />
          )}

          <div className={`flex flex-col items-center justify-center min-w-[44px] ${!isUpkeep ? 'pl-1.5' : ''}`}>
            <div className="flex items-baseline gap-1">
              <span className="font-mono-tabular text-[26px] font-bold leading-none text-[#F6F2EA]">
                {selfLife}
              </span>
              {isUpkeep && selfDelta !== null && (
                <span
                  className={`font-mono-tabular text-[10px] font-bold ${
                    selfDelta < 0 ? 'text-[#E06C65]' : 'text-[#5DBB87]'
                  }`}
                >
                  {selfDelta > 0 ? `+${selfDelta}` : selfDelta}
                </span>
              )}
            </div>
            {(isMyTurn || isDeciding) && (
              <span
                className={
                  isUpkeep
                    ? 'mt-1 px-1.5 py-[1px] bg-[#C9A45C] text-[#0E1116] text-[8px] font-bold uppercase tracking-[0.06em] whitespace-nowrap'
                    : 'mt-1 px-1 py-[1px] bg-[#D1A954] text-[#17120A] text-[8px] font-extrabold uppercase leading-[1.05] text-center whitespace-pre-line rounded-[2px]'
                }
              >
                {isUpkeep ? 'YOUR MOVE' : 'YOUR\nMOVE'}
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="text-[12px] font-semibold tracking-tight text-[#F2EEE6] truncate mb-1.5">
              Jacques Chibrac
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[
                { label: 'Deck', val: 52, icon: '▤', accent: false },
                { label: 'Hand', val: SIM_HAND_CARDS.length, icon: '✋', accent: false },
                { label: 'GY', val: selfGraveyard.length, icon: '☠', accent: isUpkeep && selfGraveyard.length > 0 },
                { label: 'Exile', val: 0, icon: '✦', accent: false },
              ].map((cell) => (
                <div
                  key={cell.label}
                  title={`${cell.label}: ${cell.val}`}
                  className={`flex items-center justify-center gap-1 py-1 text-[10.5px] font-mono-tabular border ${
                    cell.accent
                      ? 'bg-[#5D87B8]/20 border-[#5D87B8]/65 text-[#9AC2F0] font-bold'
                      : isUpkeep
                      ? 'bg-[#151A25] border-white/10 text-[#C8CFDC]'
                      : 'bg-[#191510] border-[#2C241B] text-[#B9AE9A]'
                  }`}
                >
                  <span className="text-[9px] opacity-75">{cell.icon}</span>
                  <span>{cell.val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* ================= CENTER PLAYFIELD + HAND ================= */}
      <section className="relative h-full flex flex-col min-w-0 overflow-hidden">
        {/* Optional Subtle Playmat Texture on Upkeep */}
        {isUpkeep && config.battlefieldTexture && (
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07] mix-blend-screen bg-cover bg-center"
            style={{ backgroundImage: `url(${PLAYMAT_TEXTURE_URL})` }}
          />
        )}

        {/* Opponent Battlefield Half */}
        <div
          style={oppHalfStyle}
          className={`relative flex-1 min-h-0 flex flex-col items-center justify-between py-3 px-4 transition-colors ${
            isUpkeep && !isMyTurn
              ? 'shadow-[inset_0_0_0_1px_rgba(93,135,184,0.45)]'
              : ''
          }`}
        >
          {showOpeningEmpty ? (
            <div className="my-auto text-[11px] italic text-[#7B8294]">
              The battlefield is empty.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-center gap-3">
                <MiniCard
                  card={SIM_OPP_LAND}
                  variant={variant}
                  compact
                  onHover={onHoverCard}
                />
              </div>
              <div className="flex items-center justify-center gap-4">
                <MiniCard
                  card={SIM_OPP_CREATURE}
                  variant={variant}
                  showSummoningZ
                  onHover={onHoverCard}
                />
              </div>
            </>
          )}
        </div>

        {/* Midline: 13-Step Horizontal Phase Bar (Upkeep midline) OR thin hairline */}
        {isUpkeep && config.showMidlineTimeline && config.timelinePosition !== 'above-hand' ? (
          <div className="relative z-10 bg-[#0B0F17] border-y border-white/12 px-1.5 py-1 grid grid-cols-13 gap-[3px]">
            {PHASE_STEPS.map((step) => {
              const isCurrent = activePhaseId === step.id;
              const stops = phaseStops[step.id] ?? { my: false, opp: false };
              return (
                <div
                  key={step.id}
                  onClick={() => onSelectPhase(step.id)}
                  className={`relative flex flex-col justify-between h-[26px] border text-center transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#1D2434] border-[#C9A45C]'
                      : 'bg-[#131823] border-white/10 hover:border-white/25'
                  }`}
                >
                  {/* Top stop bar (Opponent turn stop) */}
                  <button
                    type="button"
                    aria-label={`Stop adversaire ${step.short}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleStop(step.id, 'opp');
                    }}
                    className="w-full h-[3px] cursor-pointer"
                    style={{
                      backgroundColor: stops.opp ? config.colors.phaseStopOpp : 'transparent',
                    }}
                  />
                  <span
                    className={`text-[7.5px] font-mono-tabular font-bold tracking-tight leading-none ${
                      isCurrent ? 'text-[#F6E2B3]' : 'text-[#9CA3B2]'
                    }`}
                  >
                    {step.short}
                  </span>
                  {/* Bottom stop bar (My turn stop) */}
                  <button
                    type="button"
                    aria-label={`Mon stop ${step.short}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleStop(step.id, 'my');
                    }}
                    className="w-full h-[3px] cursor-pointer"
                    style={{
                      backgroundColor: stops.my ? config.colors.phaseStopMine : 'transparent',
                    }}
                  />
                  {isCurrent && (
                    <span
                      className="pointer-events-none absolute -top-[4px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-r-[4px] border-t-[4px] border-l-transparent border-r-transparent"
                      style={{ borderTopColor: config.colors.phaseCurrent }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#5E4A2D]/70 to-transparent" />
        )}

        {/* Own Battlefield Half */}
        <div
          style={selfHalfStyle}
          className={`relative flex-1 min-h-0 flex flex-col items-center justify-between py-3 px-4 transition-colors ${
            isUpkeep && isMyTurn
              ? 'shadow-[inset_0_0_0_1px_rgba(201,164,92,0.5)]'
              : ''
          }`}
        >
          <span
            className="absolute top-1.5 right-2.5 text-[11px] text-[#8E8575] opacity-70"
            title="Board options"
          >
            ≡
          </span>
          {showOpeningEmpty ? (
            <div className="my-auto text-[11px] italic text-[#7B8294]">
              The battlefield is empty.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-center gap-4">
                <MiniCard
                  card={SIM_SELF_CREATURE}
                  variant={variant}
                  showSummoningZ
                  showAbilityGlow={!config.hidePermanentAbilityGlow}
                  onHover={onHoverCard}
                />
              </div>
              <div className="flex items-center justify-center gap-3">
                <MiniCard
                  card={SIM_SELF_LAND}
                  variant={variant}
                  compact
                  onHover={onHoverCard}
                />
              </div>
            </>
          )}
        </div>

        {/* Above-Hand Horizontal Phase Bar (reserved cleanly between own battlefield and hand) */}
        {isUpkeep && config.showMidlineTimeline && config.timelinePosition === 'above-hand' && (
          <div className="relative z-10 shrink-0 bg-[#0B0F17] border-t border-white/12 px-1.5 py-1 grid grid-cols-13 gap-[3px]">
            {PHASE_STEPS.map((step) => {
              const isCurrent = activePhaseId === step.id;
              const stops = phaseStops[step.id] ?? { my: false, opp: false };
              return (
                <div
                  key={step.id}
                  onClick={() => onSelectPhase(step.id)}
                  className={`relative flex flex-col justify-between h-[26px] border text-center transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#1D2434] border-[#C9A45C]'
                      : 'bg-[#131823] border-white/10 hover:border-white/25'
                  }`}
                >
                  <button
                    type="button"
                    aria-label={`Stop adversaire ${step.short}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleStop(step.id, 'opp');
                    }}
                    className="w-full h-[3px] cursor-pointer"
                    style={{
                      backgroundColor: stops.opp ? config.colors.phaseStopOpp : 'transparent',
                    }}
                  />
                  <span
                    className={`text-[7.5px] font-mono-tabular font-bold tracking-tight leading-none ${
                      isCurrent ? 'text-[#F6E2B3]' : 'text-[#9CA3B2]'
                    }`}
                  >
                    {step.short}
                  </span>
                  <button
                    type="button"
                    aria-label={`Mon stop ${step.short}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleStop(step.id, 'my');
                    }}
                    className="w-full h-[3px] cursor-pointer"
                    style={{
                      backgroundColor: stops.my ? config.colors.phaseStopMine : 'transparent',
                    }}
                  />
                  {isCurrent && (
                    <span
                      className="pointer-events-none absolute -top-[4px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-r-[4px] border-t-[4px] border-l-transparent border-r-transparent"
                      style={{ borderTopColor: config.colors.phaseCurrent }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Floating "The Stack" Window + Targeting Arrow */}
        {showStack && !showOpeningEmpty && (
          <>
            <svg
              className="pointer-events-none absolute inset-0 z-10 w-full h-full"
              viewBox="0 0 1000 760"
              preserveAspectRatio="none"
            >
              <line
                x1="125"
                y1="108"
                x2="515"
                y2="375"
                stroke={isUpkeep ? 'rgba(201, 164, 92, 0.72)' : 'rgba(222, 179, 98, 0.85)'}
                strokeWidth={isUpkeep ? '2' : '3'}
                strokeDasharray={isUpkeep ? '5 4' : undefined}
              />
            </svg>
            <div
              className={`absolute top-3 left-3 z-20 w-[138px] overflow-hidden shadow-2xl border ${
                isUpkeep
                  ? 'rounded-none bg-[#10141E]/96 border-[#C9A45C]/65'
                  : 'rounded-[9px] bg-[#15110C]/95 border-[#4A3B28]'
              }`}
            >
              <div
                className={`px-2 py-1 flex items-center justify-between border-b text-[9.5px] ${
                  isUpkeep
                    ? 'bg-[#171D2B] border-white/10 font-bold uppercase tracking-[0.1em] text-[#C9A45C]'
                    : 'bg-[#1C160F] border-[#352A1D] italic text-[#D8CBB5]'
                }`}
              >
                <span>{isUpkeep ? 'THE STACK' : ':: The Stack'}</span>
                <span className="font-mono-tabular">1</span>
              </div>
              <div className="p-1.5">
                <div
                  onMouseEnter={() => onHoverCard(SIM_SELF_CREATURE)}
                  onMouseLeave={() => onHoverCard(null)}
                  className={`border overflow-hidden cursor-pointer ${
                    isUpkeep
                      ? 'rounded-none border-white/15 bg-[#151A26]'
                      : 'rounded-[5px] border-[#4F3F2B] bg-[#1A150F]'
                  }`}
                >
                  <div className="px-1.5 py-0.5 text-[8.5px] font-semibold text-[#F4EFE6] truncate bg-black/30">
                    Thraben Inspector
                  </div>
                  <div className="h-[46px] w-full overflow-hidden">
                    <img
                      src={ART_KNIGHT}
                      alt="Thraben Inspector trigger"
                      className="w-full h-full object-cover"
                      draggable={false}
                    />
                  </div>
                  <div className="p-1.5">
                    <div className="text-[7.5px] font-bold uppercase tracking-wider text-[#6BA3E5] mb-0.5">
                      TRIGGERED ABILITY
                    </div>
                    <p className="text-[7.5px] leading-tight text-[#C7CDD8] line-clamp-3">
                      When Thraben Inspector enters, investigate. (Create a Clue token.)
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Bottom Hand Strip */}
        <div
          className={`relative z-10 h-[132px] px-3 py-2 border-t flex items-end justify-center gap-1.5 overflow-hidden ${
            isUpkeep
              ? 'bg-[#0B0E15] border-white/10'
              : 'bg-[#100D09] border-[#2C241B]'
          }`}
        >
          {SIM_HAND_CARDS.map((card) => (
            <MiniCard
              key={card.id}
              card={card}
              variant={variant}
              onHover={onHoverCard}
            />
          ))}
        </div>
      </section>

      {/* ================= RIGHT RAIL ================= */}
      <aside
        className={`h-full flex flex-col border-l ${
          isUpkeep
            ? 'bg-[#0D1119] border-[rgba(242,238,230,0.09)]'
            : 'bg-[#110E0A] border-[#2A231A]'
        }`}
      >
        {/* Top Turn / Storm Header */}
        <div
          className={`px-3 py-2 border-b flex items-center justify-between gap-2 ${
            isUpkeep
              ? 'bg-[#121722] border-white/10'
              : 'bg-[#15110C] border-[#2A231A]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`text-[10px] font-bold uppercase tracking-[0.09em] whitespace-nowrap ${
                isMyTurn
                  ? isUpkeep
                    ? 'text-[#DFBD78]'
                    : 'text-[#E3C27A]'
                  : 'text-[#89B4E8]'
              }`}
            >
              {isMyTurn ? 'YOUR TURN' : 'OPP TURN'}
            </span>
            <span className="font-mono-tabular text-[11px] font-bold text-[#F2EEE6]">
              T{displayTurnNum}
            </span>
            {!showOpeningEmpty && (
              <span className="text-[9.5px] font-mono-tabular text-[#9CA3B2]">Storm 1</span>
            )}
          </div>
          <span
            className={`w-3 h-3 rounded-full border shrink-0 ${
              isDeciding
                ? 'bg-[#DFBD78] border-[#F6E2B3] shadow-[0_0_8px_rgba(223,189,120,0.65)]'
                : 'bg-[#2B3345] border-white/20'
            }`}
            title={isDeciding ? 'You have priority' : 'Opponent has priority'}
          />
        </div>

        {/* Right Rail Body: Live Dual Graveyards (or Game Log when swapped) vs Vertical 13-Step Phase Ladder (New Endstep) */}
        {isUpkeep ? (
          isSwapped ? gameLogBlock : dualGraveyardsBlock
        ) : (
          /* Native New Endstep: Full Vertical 13-Step Phase Ladder (No Graveyard visibility) */
          <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 flex flex-col gap-1">
            {PHASE_STEPS.map((step) => {
              const isCurrent = activePhaseId === step.id;
              const stops = phaseStops[step.id] ?? { my: false, opp: false };
              const hasStop = stops.my || stops.opp;
              return (
                <div key={step.id} className="flex flex-col gap-1">
                  {step.group && (
                    <div className="text-center text-[8.5px] italic text-[#8E826E] pt-0.5">
                      {step.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectPhase(step.id)}
                    className={`w-full rounded-[4px] border text-center transition-colors cursor-pointer ${
                      isCurrent
                        ? 'py-3.5 px-2 bg-gradient-to-r from-[#8C6D32]/55 via-[#524328]/70 to-[#395778]/55 border-[#DFBD78] shadow-[inset_0_0_16px_rgba(223,189,120,0.22)]'
                        : hasStop
                        ? 'py-1.5 px-2 bg-gradient-to-r from-[#7B6132]/65 via-[#4A4338]/65 to-[#48688C]/65 border-[#7A6B52]/60'
                        : 'py-1.5 px-2 bg-[#17130E] border-[#2A2219] hover:border-[#493B2A]'
                    }`}
                  >
                    <div
                      className={
                        isCurrent
                          ? 'font-display italic text-[14px] font-semibold text-[#F6EFE2] leading-tight'
                          : 'text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#DDD3C0]'
                      }
                    >
                      {step.nativeLabel}
                    </div>
                    {isCurrent && (
                      <div className="text-[9px] text-[#D8CBB5] mt-0.5">Cast or pass.</div>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom HOLD Priority Footer */}
        <div
          className={`px-3 py-2 border-t flex items-center justify-between ${
            isUpkeep
              ? 'bg-[#10141E] border-white/10'
              : 'bg-[#120F0B] border-[#2A231A]'
          }`}
        >
          <button
            type="button"
            onClick={onToggleHold}
            className={`w-full py-1 px-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
              holdPriority
                ? 'bg-[#C9A45C]/20 border-[#C9A45C] text-[#F3D79B]'
                : isUpkeep
                ? 'bg-[#151A25] border-white/10 text-[#9CA3B2] hover:border-white/25'
                : 'bg-transparent border-transparent text-[#9D927F] hover:text-[#DFD5C3]'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <span
                className={`w-2.5 h-2.5 rounded-full border ${
                  holdPriority ? 'bg-[#C9A45C] border-[#F2D59B]' : 'border-current'
                }`}
              />
              HOLD
            </span>
            <span className="font-mono-tabular text-[9px] opacity-75">⌃⇧</span>
          </button>
        </div>
      </aside>
    </div>
  );
}

export function EndstepSimulator({ config }: EndstepSimulatorProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [splitPercent, setSplitPercent] = useState<number>(48);
  const [isDragging, setIsDragging] = useState(false);

  const [activeTurn, setActiveTurn] = useState<'self' | 'opponent'>('self');
  const [decisionMode, setDecisionMode] = useState<DecisionMode>('priority');
  const [showStack, setShowStack] = useState(true);
  const [holdPriority, setHoldPriority] = useState(false);
  const [activeAutoPass, setActiveAutoPass] = useState<AutoPassKey>(null);
  const [activePhaseId, setActivePhaseId] = useState<string>('main1');

  const [phaseStops, setPhaseStops] = useState<Record<string, { my: boolean; opp: boolean }>>(() => {
    const map: Record<string, { my: boolean; opp: boolean }> = {};
    PHASE_STEPS.forEach((s) => {
      map[s.id] = { my: Boolean(s.defaultMyStop), opp: Boolean(s.defaultOppStop) };
    });
    return map;
  });

  const [oppLife, setOppLife] = useState(20);
  const [selfLife, setSelfLife] = useState(20);
  const [oppDelta, setOppDelta] = useState<number | null>(null);
  const [selfDelta, setSelfDelta] = useState<number | null>(null);
  const [oppGraveyard, setOppGraveyard] = useState<MtgCard[]>(() =>
    INITIAL_MATCH_STATE.opponent.graveyard.slice(0, 3)
  );
  const [selfGraveyard, setSelfGraveyard] = useState<MtgCard[]>(() =>
    INITIAL_MATCH_STATE.self.graveyard.slice(0, 2)
  );
  const [logs, setLogs] = useState<SimLogLine[]>(INITIAL_SIM_LOGS);
  const [millIndex, setMillIndex] = useState(0);
  const [hoveredCard, setHoveredCard] = useState<MtgCard | null>(null);
  const [downloadingBrowser, setDownloadingBrowser] = useState<'chrome' | 'firefox' | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.min(92, Math.max(8, Math.round(raw * 10) / 10)));
  }, []);

  useEffect(() => {
    if (!isDragging) return;
    const handleMove = (e: PointerEvent) => updateSplitFromClientX(e.clientX);
    const handleUp = () => setIsDragging(false);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [isDragging, updateSplitFromClientX]);

  // Keyboard shortcuts: custom toggleTheme hotkey toggles mode, bare E/B/R toggle Auto-Pass
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (matchesShortcutBinding(e, config.shortcuts.toggleTheme)) {
        e.preventDefault();
        setViewMode((prev) => (prev === 'split' ? 'upkeep' : prev === 'upkeep' ? 'endstep' : 'split'));
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const key = e.key.toLowerCase();
      if (key === 'e') {
        setActiveAutoPass((prev) => (prev === 'eot' ? null : 'eot'));
      } else if (key === 'b') {
        setActiveAutoPass((prev) => (prev === 'myturn' ? null : 'myturn'));
      } else if (key === 'r') {
        setActiveAutoPass((prev) => (prev === 'action' ? null : 'action'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [config.shortcuts.toggleTheme]);

  function handleMillOpponent() {
    const nextCard = OPPONENT_SPELL_POOL[millIndex % OPPONENT_SPELL_POOL.length];
    const cloned: MtgCard = { ...nextCard, id: `${nextCard.id}-${Date.now()}` };
    setOppGraveyard((prev) => [cloned, ...prev]);
    setMillIndex((prev) => prev + 1);
    setLogs((prev) => [
      ...prev,
      {
        id: `log-${Date.now()}`,
        kind: 'event',
        text: 'Forge AI put into graveyard',
        highlight: nextCard.name,
      },
    ]);
  }

  function handleDamageOpponent() {
    setOppLife((prev) => Math.max(0, prev - 3));
    setOppDelta(-3);
    setLogs((prev) => [
      ...prev,
      {
        id: `log-dmg-${Date.now()}`,
        kind: 'event',
        text: 'Forge AI lost 3 life',
        highlight: '(Bolt)',
      },
    ]);
  }

  function handleActionClick(label: string) {
    setLogs((prev) => [
      ...prev,
      {
        id: `log-act-${Date.now()}`,
        kind: 'event',
        text: `Jacques Chibrac: ${label}`,
      },
    ]);
    if (decisionMode === 'opening') {
      setDecisionMode('priority');
    }
  }

  function handleReset() {
    setActiveTurn('self');
    setDecisionMode('priority');
    setShowStack(true);
    setHoldPriority(false);
    setActiveAutoPass(null);
    setActivePhaseId('main1');
    setOppLife(20);
    setSelfLife(20);
    setOppDelta(null);
    setSelfDelta(null);
    setOppGraveyard(INITIAL_MATCH_STATE.opponent.graveyard.slice(0, 3));
    setSelfGraveyard(INITIAL_MATCH_STATE.self.graveyard.slice(0, 2));
    setLogs(INITIAL_SIM_LOGS);
  }

  async function handleQuickZip(browser: 'chrome' | 'firefox') {
    setDownloadingBrowser(browser);
    try {
      await downloadExtensionPackage(browser, config);
    } finally {
      setDownloadingBrowser(null);
    }
  }

  const sharedViewportProps = {
    config,
    activeTurn,
    decisionMode,
    showStack,
    holdPriority,
    activeAutoPass,
    activePhaseId,
    phaseStops,
    oppLife,
    selfLife,
    oppDelta,
    selfDelta,
    oppGraveyard,
    selfGraveyard,
    logs,
    onToggleHold: () => setHoldPriority((v) => !v),
    onToggleAutoPass: (key: Exclude<AutoPassKey, null>) =>
      setActiveAutoPass((prev) => (prev === key ? null : key)),
    onSelectPhase: (phaseId: string) => setActivePhaseId(phaseId),
    onToggleStop: (phaseId: string, side: 'my' | 'opp') =>
      setPhaseStops((prev) => ({
        ...prev,
        [phaseId]: {
          ...prev[phaseId],
          [side]: !prev[phaseId]?.[side],
        },
      })),
    onActionClick: handleActionClick,
    onHoverCard: (card: MtgCard | null) => {
      if (config.enableHoverZoom) setHoveredCard(card);
    },
  };

  return (
    <div className="space-y-6">
      {/* Compact Header & Live Comparison Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F2EEE6]">
            New Endstep vs Upkeep
          </h1>
          <p className="text-sm text-[#9CA3B2] mt-1">
            Drag the divider across the live table to compare native Endstep (Leaf-Tree) against Upkeep’s layout, plates, and live graveyards.
          </p>
        </div>

        {/* View Mode Segmented Switch */}
        <div className="flex items-center gap-2">
          <div
            className="inline-flex border border-white/15 bg-[#121620]"
            role="tablist"
            aria-label="Preview mode"
          >
            {(
              [
                ['split', 'Split Compare'],
                ['upkeep', 'Upkeep'],
                ['endstep', 'New Endstep'],
              ] as const
            ).map(([mode, label]) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(mode)}
                  className={`px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.07em] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C9A45C] text-[#0E1116]'
                      : 'text-[#9CA3B2] hover:text-[#F2EEE6] hover:bg-white/5'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Scenario Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#121620] border border-white/10 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          {/* Turn Toggle */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#7E8799]">
              Turn
            </span>
            <div className="inline-flex border border-white/12">
              {(['self', 'opponent'] as const).map((turn) => (
                <button
                  key={turn}
                  type="button"
                  onClick={() => setActiveTurn(turn)}
                  className={`px-2.5 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                    activeTurn === turn
                      ? turn === 'self'
                        ? 'bg-[#C9A45C]/25 text-[#F2D59B]'
                        : 'bg-[#5D87B8]/25 text-[#9AC2F0]'
                      : 'text-[#8D95A5] hover:text-[#F2EEE6]'
                  }`}
                >
                  {turn === 'self' ? 'My Turn' : 'Opp Turn'}
                </button>
              ))}
            </div>
          </div>

          <span className="h-4 w-px bg-white/10 hidden sm:inline-block" />

          {/* Decision State */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#7E8799]">
              Decision
            </span>
            <div className="inline-flex flex-wrap border border-white/12">
              {(
                [
                  ['priority', 'Pass Priority'],
                  ['opening', 'Opening Hand'],
                  ['target', 'Target (0/1)'],
                  ['attackers', 'Attackers'],
                  ['waiting', 'Waiting'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDecisionMode(mode)}
                  className={`px-2.5 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                    decisionMode === mode
                      ? 'bg-[#C9A45C] text-[#0E1116]'
                      : 'text-[#9CA3B2] hover:text-[#F2EEE6]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Match Triggers */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowStack((v) => !v)}
            className={`px-2.5 py-1 text-[10.5px] font-semibold border transition-colors cursor-pointer ${
              showStack
                ? 'bg-[#C9A45C]/20 border-[#C9A45C]/70 text-[#F2D59B]'
                : 'bg-[#161B27] border-white/12 text-[#9CA3B2] hover:text-[#F2EEE6]'
            }`}
          >
            Stack {showStack ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={handleMillOpponent}
            className="px-2.5 py-1 text-[10.5px] font-semibold bg-[#161B27] hover:bg-[#1E2536] border border-white/12 text-[#E5E1D8] transition-colors cursor-pointer"
          >
            + Opp GY
          </button>
          <button
            type="button"
            onClick={handleDamageOpponent}
            className="px-2.5 py-1 text-[10.5px] font-semibold bg-[#161B27] hover:bg-[#1E2536] border border-white/12 text-[#E06C65] transition-colors cursor-pointer"
          >
            -3 Opp PV
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1 text-[10.5px] font-semibold text-[#8D95A5] hover:text-[#F2EEE6] border border-white/10 transition-colors cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Main Comparison Stage */}
      <div className="overflow-x-auto border border-white/15 bg-[#0A0D12] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
        <div ref={stageRef} className="relative min-w-[1040px] w-full">
          {viewMode === 'split' ? (
            <>
              {/* Base layer: Native New Endstep (visible on the left of the divider) */}
              <BoardViewport
                {...sharedViewportProps}
                variant="endstep"
                interactive={false}
              />

              {/* Top clipped layer: Upkeep (visible on the right of the divider) */}
              <div
                className="absolute inset-0 z-20"
                style={{ clipPath: `inset(0 0 0 ${splitPercent}%)` }}
              >
                <BoardViewport
                  {...sharedViewportProps}
                  variant="upkeep"
                  interactive={false}
                />
              </div>

              {/* Corner Side Identifiers */}
              <div className="pointer-events-none absolute top-2 left-2 z-30 px-2.5 py-1 bg-[#14100B]/92 border border-[#5C4930] text-[10px] font-bold uppercase tracking-[0.12em] text-[#DFC88E]">
                New Endstep (Native)
              </div>
              <div className="pointer-events-none absolute top-2 right-2 z-30 px-2.5 py-1 bg-[#0E131D]/92 border border-[#C9A45C] text-[10px] font-bold uppercase tracking-[0.12em] text-[#F2D59B]">
                Upkeep (Injected)
              </div>

              {/* Draggable Split Handle */}
              <div
                role="slider"
                tabIndex={0}
                aria-label="Comparison split slider between New Endstep and Upkeep"
                aria-valuemin={8}
                aria-valuemax={92}
                aria-valuenow={Math.round(splitPercent)}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                  updateSplitFromClientX(e.clientX);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') setSplitPercent((p) => Math.max(8, p - 4));
                  if (e.key === 'ArrowRight') setSplitPercent((p) => Math.min(92, p + 4));
                }}
                style={{ left: `${splitPercent}%` }}
                className="absolute top-0 bottom-0 z-40 -translate-x-1/2 w-8 flex items-center justify-center cursor-ew-resize group focus:outline-none"
              >
                <div className="w-[2px] h-full bg-[#C9A45C] shadow-[0_0_14px_rgba(201,164,92,0.85)]" />
                <div className="absolute top-1/2 -translate-y-1/2 w-9 h-9 bg-[#0E1116] border-2 border-[#C9A45C] text-[#F2D59B] flex items-center justify-center text-xs font-bold shadow-[0_8px_24px_rgba(0,0,0,0.85)] group-hover:bg-[#C9A45C] group-hover:text-[#0E1116] transition-colors">
                  ⇄
                </div>
              </div>
            </>
          ) : (
            <BoardViewport
              {...sharedViewportProps}
              variant={viewMode}
              interactive
            />
          )}
        </div>

        {/* Bottom Split Quick-Snap & Keyboard Hint Bar */}
        <div className="px-4 py-2 bg-[#11151E] border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#8E96A8]">
          <div className="flex items-center gap-3">
            {viewMode === 'split' ? (
              <>
                <span className="font-mono-tabular text-[#C9A45C]">
                  Split {Math.round(splitPercent)}% / {Math.round(100 - splitPercent)}%
                </span>
                <div className="inline-flex items-center gap-1">
                  {[
                    { label: 'Focus Left Rail', pct: 26 },
                    { label: '50 / 50', pct: 50 },
                    { label: 'Focus Right Rail', pct: 76 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setSplitPercent(preset.pct)}
                      className="px-2 py-0.5 text-[10px] font-medium bg-[#181E2B] hover:bg-[#232B3D] border border-white/10 text-[#D0D5E0] cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <span>
                Interactive {viewMode === 'upkeep' ? 'Upkeep' : 'New Endstep'} table — click phases, stops, Auto-Pass, or hover cards to inspect.
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline font-mono-tabular text-[10px] text-[#757E91]">
              Keys: U switch view · E / B / R auto-pass
            </span>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={downloadingBrowser !== null}
                onClick={() => handleQuickZip('chrome')}
                className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-[#19202E] hover:bg-[#232C3F] border border-white/15 text-[#F2EEE6] cursor-pointer disabled:opacity-50"
              >
                {downloadingBrowser === 'chrome' ? 'ZIP...' : 'Chrome ZIP'}
              </button>
              <button
                type="button"
                disabled={downloadingBrowser !== null}
                onClick={() => handleQuickZip('firefox')}
                className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-[#19202E] hover:bg-[#232C3F] border border-white/15 text-[#F2EEE6] cursor-pointer disabled:opacity-50"
              >
                {downloadingBrowser === 'firefox' ? 'ZIP...' : 'Firefox ZIP'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Architectural Comparison Matrix + Next Opportunities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
        {/* Zone-by-Zone Diff Table */}
        <div className="lg:col-span-7 border border-white/10 bg-[#11151E]">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#F2EEE6]">
              Zone-by-Zone Comparison
            </h2>
            <span className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#C9A45C]">
              Leaf-Tree DOM
            </span>
          </div>
          <div className="divide-y divide-white/8">
            {COMPARISON_MATRIX.map((row) => (
              <div
                key={row.zone}
                className="px-4 py-3 grid grid-cols-1 sm:grid-cols-[128px_1fr_1fr] gap-3 text-xs"
              >
                <div className="font-semibold text-[#F2EEE6]">{row.zone}</div>
                <div className="text-[#9B9283] leading-relaxed">
                  <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[#7A7060] mb-0.5">
                    New Endstep
                  </span>
                  {row.endstep}
                </div>
                <div className="text-[#D9DFEA] leading-relaxed">
                  <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[#C9A45C] mb-0.5">
                    Upkeep
                  </span>
                  {row.upkeep}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Next UI Opportunities */}
        <div className="lg:col-span-5 border border-white/10 bg-[#11151E] flex flex-col">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#F2EEE6]">
              Next Opportunities for Upkeep
            </h2>
            <span className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#89B4E8]">
              4 Ideas
            </span>
          </div>
          <div className="divide-y divide-white/8 flex-1">
            {NEXT_OPPORTUNITIES.map((item, idx) => (
              <div key={item.title} className="px-4 py-3 flex gap-3">
                <span className="font-mono-tabular text-[11px] font-bold text-[#C9A45C] pt-0.5 shrink-0">
                  0{idx + 1}
                </span>
                <div>
                  <div className="text-xs font-semibold text-[#F2EEE6]">{item.title}</div>
                  <p className="text-xs text-[#9CA3B2] leading-relaxed mt-1">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Hover Card Zoom */}
      <CardZoomPreview card={hoveredCard} scale={config.hoverZoomScale} />
    </div>
  );
}
