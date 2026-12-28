import type { UpkeepShortcuts } from './types';

export const DEFAULT_SHORTCUTS: UpkeepShortcuts = {
  toggleTheme: 'u',
  toggleGraveyard: 'g',
  toggleLogs: 'l',
};

export function normalizeShortcutBinding(raw: unknown): string {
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
  const ordered: string[] = [];
  if (mods.ctrl) ordered.push('ctrl');
  if (mods.alt) ordered.push('alt');
  if (mods.shift && (/^[a-z0-9]$/.test(key) || key.length > 1)) ordered.push('shift');
  if (mods.meta) ordered.push('meta');
  ordered.push(key);
  return ordered.join('+');
}

export function mergeShortcuts(raw: Partial<UpkeepShortcuts> | null | undefined): UpkeepShortcuts {
  const out: UpkeepShortcuts = { ...DEFAULT_SHORTCUTS };
  if (!raw || typeof raw !== 'object') return out;
  (['toggleTheme', 'toggleGraveyard', 'toggleLogs'] as const).forEach((k) => {
    const val = raw[k];
    if (typeof val === 'string') {
      const trimmed = val.trim();
      out[k] = trimmed === '' ? '' : normalizeShortcutBinding(trimmed) || DEFAULT_SHORTCUTS[k];
    }
  });
  return out;
}

export function extractNormalizedEventKey(e: KeyboardEvent): string {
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

export function shortcutFromKeyEvent(e: KeyboardEvent): string {
  const key = extractNormalizedEventKey(e);
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('ctrl');
  if (e.altKey) parts.push('alt');
  if (e.shiftKey && (/^[a-z0-9]$/.test(key) || key.length > 1)) parts.push('shift');
  if (e.metaKey) parts.push('meta');
  parts.push(key);
  return normalizeShortcutBinding(parts.join('+'));
}

export function matchesShortcutBinding(e: KeyboardEvent, rawBinding: string | undefined): boolean {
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
  return extractNormalizedEventKey(e) === wantKey;
}

export function formatShortcutLabel(binding: string | undefined, emptyLabel = 'Off'): string {
  const norm = normalizeShortcutBinding(binding);
  if (!norm) return emptyLabel;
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

export function isBareWubrgKey(binding: string | undefined): boolean {
  const norm = normalizeShortcutBinding(binding);
  return norm === 'w' || norm === 'u' || norm === 'b' || norm === 'r' || norm === 'g';
}
