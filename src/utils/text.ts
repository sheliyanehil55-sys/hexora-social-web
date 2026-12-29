import { strFromU8 } from 'fflate';

/**
 * Utilities for safely decoding Instagram's infamous Latin-1-encoded UTF-8 strings
 * while preserving Gujarati, Hindi, English text and emojis.
 * Uses pure-JS fflate.strFromU8 so Hermes on Android never crashes on TextDecoder options.
 */

const MOJIBAKE_RE = /[\u00C2-\u00F4][\u0080-\u00BF]/;

function isValidUtf8Sequence(bytes: Uint8Array): boolean {
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    if (b <= 0x7f) {
      i++;
    } else if (b >= 0xc2 && b <= 0xdf) {
      if (i + 1 >= bytes.length || (bytes[i + 1] & 0xc0) !== 0x80) return false;
      i += 2;
    } else if (b >= 0xe0 && b <= 0xef) {
      if (
        i + 2 >= bytes.length ||
        (bytes[i + 1] & 0xc0) !== 0x80 ||
        (bytes[i + 2] & 0xc0) !== 0x80
      ) {
        return false;
      }
      i += 3;
    } else if (b >= 0xf0 && b <= 0xf4) {
      if (
        i + 3 >= bytes.length ||
        (bytes[i + 1] & 0xc0) !== 0x80 ||
        (bytes[i + 2] & 0xc0) !== 0x80 ||
        (bytes[i + 3] & 0xc0) !== 0x80
      ) {
        return false;
      }
      i += 4;
    } else {
      return false;
    }
  }
  return true;
}

export function decodeInstagramText(input: unknown): string {
  if (typeof input !== 'string') return '';
  if (!input) return '';

  // Only attempt Latin-1 -> UTF-8 re-decode if string has bytes strictly <= 0xFF
  // AND contains a UTF-8 lead/continuation mojibake pattern.
  // Native Gujarati (\u0A80-\u0AFF), Hindi (\u0900-\u097F), and real emojis (> 0xFF)
  // are never touched!
  if (!MOJIBAKE_RE.test(input)) return input;

  for (let i = 0; i < input.length; i++) {
    if (input.charCodeAt(i) > 0xff) {
      return input;
    }
  }

  try {
    const bytes = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) {
      bytes[i] = input.charCodeAt(i) & 0xff;
    }
    if (!isValidUtf8Sequence(bytes)) return input;
    return strFromU8(bytes);
  } catch {
    return input;
  }
}

export function normalizeUsername(input: unknown): string {
  if (typeof input !== 'string') return '';
  const decoded = decodeInstagramText(input).trim().replace(/^@+/, '');
  return decoded.toLowerCase();
}

export function cleanDisplayUsername(input: unknown): string {
  if (typeof input !== 'string') return '';
  return decodeInstagramText(input).trim().replace(/^@+/, '');
}

export function extractUsernameFromHref(href: unknown): string | null {
  if (typeof href !== 'string' || !href) return null;
  try {
    const match = href.match(/instagram\.com\/(?:_u\/)?([A-Za-z0-9._]+)(?:\/|\?|$)/i);
    if (!match) return null;
    const candidate = match[1].toLowerCase();
    const reserved = new Set(['p', 'reel', 'reels', 'stories', 'explore', 'tv', 'direct', 'accounts']);
    if (reserved.has(candidate)) return null;
    return candidate;
  } catch {
    return null;
  }
}

export function isReelUrl(href: unknown): boolean {
  if (typeof href !== 'string') return false;
  return /instagram\.com\/reels?\//i.test(href);
}

export function isValidInstagramUrl(href: unknown): href is string {
  if (typeof href !== 'string' || !href) return false;
  return /^https?:\/\/(www\.)?instagram\.com\//i.test(href);
}

export function getInitials(name: string): string {
  const cleaned = (name || '').replace(/^@+/, '').trim();
  if (!cleaned) return 'NX';
  const parts = cleaned.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function maskUsername(username: string, hidden: boolean): string {
  if (!hidden) return username;
  if (!username) return '••••';
  return `${username.slice(0, 1)}${'•'.repeat(Math.min(Math.max(username.length - 1, 3), 6))}`;
}

const EMOJI_RE = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu;

export function extractEmojis(text: string | null | undefined): string[] {
  if (!text) return [];
  const matches = text.match(EMOJI_RE);
  return matches ?? [];
}

/**
 * Deterministic lightweight hash for record IDs (FNV-1a 32-bit hex) so duplicates
 * are cleanly rejected without merging distinct events that happen at the same timestamp.
 */
export function stableHash(parts: (string | number | null | undefined)[]): string {
  const str = parts.map((p) => (p === null || p === undefined ? '' : String(p))).join('\u0001');
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}
