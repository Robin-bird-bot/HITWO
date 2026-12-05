/**
 * Reading a card's text out (04-challenges.md, "How to read a challenge"):
 * - [Brackets] never show; they're game logic.
 * - {names} become the rolled numbers. A Y shows as its range on the card,
 *   and as each hiker's own number in their section.
 * - A "(25%)" part shows only if it was included at reveal. With no rolls
 *   yet (the #debug-challenges page), every part shows, marked with its chance.
 */
import { BALANCE } from '../../config/balance';
import { rangeAt, scaledRange, type CardDef, type CardRolls, type TextPart } from '../../engine';

export interface TextOptions {
  /** The card's rolls. Without them, every number shows as its range. */
  rolls?: CardRolls;
  /** Fill in this hiker's own Y numbers. */
  hikerId?: string;
  /** Ranges one tier up (TIER_SCALE). */
  scale?: number;
  /** The tile's tier (I to V): a challenge's ranges at it (24-challenges-reset.md, sections 2 and 4). */
  at?: number;
}

export function cardText(
  card: CardDef,
  parts: readonly TextPart[],
  opts: TextOptions = {},
): string {
  return (
    parts
      .map((part) => {
        if (typeof part === 'string') return part;
        if (opts.rolls) return opts.rolls.includes[part.include] ? part.text : '';
        const chance = Math.round((card.includes?.[part.include] ?? 0) * 100);
        return ` (${chance}%:${part.text})`;
      })
      .join('')
      .replace(/\{(\w+)\}/g, (whole, name: string) => fill(card, name, opts) ?? whole)
      // "for 1 days" reads "for 1 day" (and "1 random resources", "1 random resource") once rolled.
      .replace(/\b1 ((?:random )?)(day|phase|night|resource|food card|tool|cap)s\b/g, '1 $1$2')
      .trim()
  );
}

/** A range as it reads on a card: "2–4", or "3" when it can only be one number. */
export function rangeText([lo, hi]: readonly [number, number]): string {
  return lo === hi ? String(lo) : `${lo}–${hi}`;
}

/** A Fall's length at a tier (47, section 2): "1 phase", "2 days". */
export function fallWords(tier: number): string {
  const [n, unit] =
    BALANCE.challenges.fall.length[Math.max(1, Math.min(5, tier)) as 1 | 2 | 3 | 4 | 5];
  return `${n} ${n === 1 ? unit.slice(0, -1) : unit}`;
}

function fill(card: CardDef, name: string, opts: TextOptions): string | undefined {
  const tier = opts.at ?? card.tier;
  // A Fall's length and Fly Swatter's fly limit go by the tier (47, sections 1.3 and 2).
  if (name === 'fall') return fallWords(tier);
  if (name === 'flies') {
    return String(BALANCE.minigames.flySwatter.fliesAllowed[Math.max(1, Math.min(5, tier)) as 1]);
  }
  // Floor Is Lava's Burning goes by the tier (47, section 8.7).
  if (name === 'burning') {
    return String(BALANCE.challenges.dec4.lavaBurning[Math.max(1, Math.min(5, tier)) as 1]);
  }
  // Hot Springs' soaks: rolled when it's found, 3–8 before (47, section 7.8).
  if (name === 'soaks') {
    const counts = Object.keys(BALANCE.opportunities.hotSprings.soaks).map(Number);
    const rolled = opts.rolls?.x.soaks;
    return rolled !== undefined
      ? String(rolled)
      : rangeText([Math.min(...counts), Math.max(...counts)]);
  }
  const def = card.rolls?.[name];
  if (!def) return undefined;
  const range = rangeText(
    opts.at !== undefined && card.kind === 'challenge'
      ? rangeAt(def, card.tier, opts.at)
      : scaledRange(def, opts.scale ?? 1),
  );
  if (!opts.rolls) return range;
  if (def.roll === 'x') return String(opts.rolls.x[name] ?? range);
  const own = opts.hikerId ? opts.rolls.y[opts.hikerId]?.[name] : undefined;
  return own === undefined ? range : String(own);
}
