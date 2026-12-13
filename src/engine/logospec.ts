/** The spec's logo field (spec 3, 8.10, R31): its shape and its reading from stored data. No engine imports, so spec.ts reads it. */
import { BLACK_ID, WHITE_ID } from '../data/palettes/system';
/** What a logo colour may be painted as (spec 8.10): a palette role, white or black. */
export const LOGO_ROLES = ['ink', 'accent', 'ground', 'accent2', 'accent3'] as const;
export type LogoTarget = (typeof LOGO_ROLES)[number] | typeof WHITE_ID | typeof BLACK_ID;
export const LOGO_TARGETS: readonly LogoTarget[] = [...LOGO_ROLES, WHITE_ID, BLACK_ID];
/** `logo.colour` (spec 8.10): null or 'original' as uploaded; one colour; each of its own colours to a target. */
export type LogoColour = 'original' | { one: LogoTarget } | { map: Record<string, LogoTarget> };
export type LogoPlace = 'corner' | 'footer';
export type LogoSize = 's' | 'm' | 'l';
export interface LogoSpec { id: string; colour: LogoColour | null; place: LogoPlace | null; size: LogoSize; }

const isTarget = (v: unknown): v is LogoTarget => typeof v === 'string' && (LOGO_TARGETS as readonly string[]).includes(v);
const HEX = /^#[0-9a-f]{6}$/i;
/** A stored logo reference: an id, a known colour, place and size; anything else null or the default (spec 3: never crashes). */
export function logoRef(raw: unknown): LogoSpec | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id || r.id.length > 80) return null;
  let colour: LogoColour | null = null;
  const c = r.colour as Record<string, unknown> | string | null | undefined;
  if (c === 'original') colour = 'original';
  else if (c && typeof c === 'object' && !Array.isArray(c)) {
    if (isTarget(c.one)) colour = { one: c.one };
    else if (c.map && typeof c.map === 'object' && !Array.isArray(c.map)) {
      const m: Record<string, LogoTarget> = {};
      for (const [k, v] of Object.entries(c.map as Record<string, unknown>)) if (HEX.test(k) && isTarget(v) && Object.keys(m).length < 64) m[k.toUpperCase()] = v;
      if (Object.keys(m).length) colour = { map: m };
    }
  }
  const place = r.place === 'corner' || r.place === 'footer' ? r.place : null;
  const size = r.size === 's' || r.size === 'm' || r.size === 'l' ? r.size : 'm';
  return { id: r.id, colour, place, size };
}

