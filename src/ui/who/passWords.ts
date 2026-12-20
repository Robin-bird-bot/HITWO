/**
 * The words and pictures on a trail pass (46-menu-and-trail-passes.md,
 * section 2.3), kept apart from the card so they can be tested.
 */
import { BIOME_IDS, biome } from '../../content/biomes';
import { ROSTER_BY_ID } from '../../content/roster';
import { hikesHeld, passColorHex, passHikers, type TrailPass } from '../../store/passes';
import type { CodeRead } from '../../store/saveCode';
import { portraitArt } from '../hikers/portraitArt';
import { ASSETS } from '../../config/assets';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** Midnight of a date, local time. */
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** TODAY, YESTERDAY, 3 DAYS AGO (up to 6), else NOV 30 (and the year when it isn't this one). */
export function whenWords(iso: string, now: Date): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return '';
  const days = Math.round((dayStart(now) - dayStart(then)) / 86_400_000);
  if (days <= 0) return 'TODAY';
  if (days === 1) return 'YESTERDAY';
  if (days <= 6) return `${days} DAYS AGO`;
  const date = `${MONTHS[then.getMonth()]} ${then.getDate()}`;
  return then.getFullYear() === now.getFullYear() ? date : `${date}, ${then.getFullYear()}`;
}

/** The stamp's date: DEC 3 · 2026. */
export const inkDate = (now: Date): string =>
  `${MONTHS[now.getMonth()]} ${now.getDate()} · ${now.getFullYear()}`;

/** NO. 001. */
export const passNumber = (no: number): string => `NO. ${String(no).padStart(3, '0')}`;

/** The footer: LAST HIKED · BOREAL FOREST and YESTERDAY, or NO HIKES YET. */
export function footerWords(pass: TrailPass, now: Date): { left: string; right: string } {
  if (!pass.record.lastBiome || !pass.lastPlayed) return { left: 'NO HIKES YET', right: '' };
  return {
    left: `LAST HIKED · ${biome(pass.record.lastBiome).tag}`,
    right: whenWords(pass.lastPlayed, now),
  };
}

/** The biome hexes (12, the Nightmare Lands last), in slot order: each one's color once visited. */
export function biomeHexes(pass: TrailPass): { id: string; color: string | null }[] {
  return BIOME_IDS.map((id) => ({
    id,
    color: pass.record.biomes.includes(id) ? biome(id).passColor : null,
  }));
}

/** The pass's numbers: HIKERS, BEST SCORE, CAPS and PRISM. */
export function passStats(pass: TrailPass) {
  const { n, total } = passHikers(pass);
  return {
    hikers: n,
    total,
    best: pass.record.best?.letter ?? '—',
    gold: pass.caps.gold,
    prism: pass.caps.prism,
    summits: pass.record.summits,
    visited: pass.record.biomes.length,
  };
}

/** A pass's color as a hex. */
export const passHex = (pass: Pick<TrailPass, 'color'>): string => passColorHex(pass.color);

/**
 * The summits seal's color: red, or green on a red or orange pass so it
 * stands out (Claude's reading of the prototype).
 */
export const sealColor = (pass: Pick<TrailPass, 'color'>): string =>
  pass.color === 'red' || pass.color === 'orange' ? '#2E7D6B' : '#C1502E';

/**
 * A hiker's portrait file, for the passes and the menu's tokens: the 400 px
 * copy, since none is drawn over 150 stage px (71-phone-select-and-audit.md,
 * section 2).
 */
export function portraitSrc(hikerId: string): string {
  const art = portraitArt(hikerId, 'list');
  return art.kind === 'portrait' || art.kind === 'image' ? art.src : ASSETS.portraits.placeholder;
}

/** A hiker's name. */
export const hikerName = (hikerId: string): string => ROSTER_BY_ID.get(hikerId)?.name ?? hikerId;

/** Manage Passes' line: "21 hikers · 2 hikes". */
export const manageLine = (pass: TrailPass): string => {
  const hikes = hikesHeld(pass);
  return `${passHikers(pass).n} hikers · ${hikes} hike${hikes === 1 ? '' : 's'}`;
};

/** A save code's preview line: "21 hikers · 2 hikes · best A". */
export function codeSummary(read: Extract<CodeRead, { ok: true }>): string {
  const hikes = read.slots.filter(Boolean).length;
  const best = read.pass.record.best?.letter;
  return [
    `${passHikers(read.pass).n} hikers`,
    `${hikes} hike${hikes === 1 ? '' : 's'}`,
    ...(best ? [`best ${best}`] : []),
  ].join(' · ');
}
