/**
 * The Woods Monster's entrance, step by step
 * (84-woods-monster-entrance-gift-and-song.md, section 2; the mock-up
 * docs/mockups/dec22c/entrance.html). Pure, so its timing, its skips and its
 * press are tested without a DOM; `WoodsMonsterEntrance.tsx` draws it.
 *
 * Time is in seconds from the landing, as `revealTimeline.ts` counts it. The
 * card he's about to take deals and flips as every card does; then:
 *
 * 1. the VHS screen comes, his song starts and the card trembles;
 * 2. his arm drags it off the right side (the challenge), or his two hands
 *    tear it in two (the gift);
 * 3. he stands up from the bottom of the screen in two moves, blinking
 *    between them, and his eyes flare;
 * 4. his words slam in, stepping through his rune colors;
 * 5. **the challenge** waits for a press: the screen glitches out and his
 *    Dodge starts. **The gift** brings his three tomes; the pick opens one,
 *    then he sinks back down and the screen clears.
 *
 * - **A press before the words** jumps to them; one more, to the wait (or
 *   the tomes). Only a press once he waits goes on to his Dodge, so nobody
 *   goes past him without seeing him.
 * - **Reduced motion:** no arms, shake or glitch: the card fades out (the
 *   gift's halves part in place), he fades in standing, the words hold the
 *   green, and the press fades through static.
 */
import { BALANCE } from '../../config/balance';
import type { MonsterVersion } from '../../engine/challenges/woodsMonster';
import { faceUpAt, revealFrame, type RevealFrame } from './revealTimeline';

const R = BALANCE.ui.cardReveal;
const M = R.monster;

export interface MonsterOptions {
  version: MonsterVersion;
  reduced: boolean;
}

/** What the player did, and when: the press that starts his Dodge, or the tome they picked. */
export interface MonsterMarks {
  pressedAt?: number;
  pickedAt?: number;
}

/** His words, a line at a time (section 2.1). The gift's are Claude's draft. TODO(wyatt) */
export const MONSTER_WORDS: Readonly<Record<MonsterVersion, readonly [string, string]>> = {
  dodge: ['THOSE WHO MISTREAT THE WOODS', 'WILL FACE MY WRATH.'],
  gift: ['THOSE WHO CARE FOR THE WOODS', 'WILL SHARE IN ITS GIFTS.'],
};

export const PRESS_WORDS = 'PRESS ANY BUTTON';

/** The words' colors: the minigame green, then his rune circles' (section 2.1). */
export const WORD_COLORS = [
  '#BAC995',
  '#b98cf0',
  '#e5624a',
  '#f2d25a',
  '#f0913a',
  '#6fb6ff',
] as const;

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const prog = (t: number, [a, b]: readonly [number, number]) => clamp01((t - a) / (b - a));
const easeOut = (u: number) => 1 - (1 - u) ** 3;
const easeIn = (u: number) => u ** 3;
const easeInOut = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
function backOut(u: number): number {
  const c = 1.6;
  return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2;
}
/** A shake's wobble, from −1 to 1. */
const wobble = (t: number, k: number) =>
  Math.sin(t * 91.7 + k * 12.9) * 0.6 + Math.sin(t * 53.3 + k * 4.1) * 0.4;

const steps = (version: MonsterVersion) => M[version];

/** Which of `WORD_COLORS` his words show: a step every [0.3] s, holding the green under Reduced Motion. */
export function wordColor(t: number, o: MonsterOptions): string {
  const at = steps(o.version);
  // The gift's words hold the green as they fade for the tomes.
  if (o.reduced || t < at.line1 || (o.version === 'gift' && t > at.wait)) return WORD_COLORS[0];
  const n = Math.floor((t - at.line1) / M.colorSec + 1e-6);
  return WORD_COLORS[n % WORD_COLORS.length]!;
}

/** When the last tome is up, and one can be picked. */
export const tomesAt = (): number => M.gift.wait + 0.1 + M.gifts.tomeSec + 2 * M.gifts.tomeGapSec;

/** What a press (or any key) does now. */
export type MonsterPress = 'none' | 'skip' | 'go';

export function monsterPress(t: number, o: MonsterOptions, marks: MonsterMarks = {}): MonsterPress {
  if (marks.pressedAt !== undefined || marks.pickedAt !== undefined) return 'none';
  if (t < steps(o.version).wait) return 'skip';
  return o.version === 'dodge' ? 'go' : 'none';
}

/** Where a skip lands: his words, or once they're in, the wait (the gift: the tomes). */
export function skipTo(t: number, o: MonsterOptions): number {
  const at = steps(o.version);
  return t < at.line1 ? at.line1 : Math.max(t, at.wait);
}

/** Where a hike reopened on him starts: his words up, waiting (or the tomes coming). */
export const resumeAt = (o: MonsterOptions): number => steps(o.version).wait;

export type MonsterCue =
  'sting' | 'musicStop' | 'deal' | 'flip' | 'cardMusic' | 'song' | 'reach' | 'pull' | 'slam';

/** The entrance's sounds and music, in order. */
export function monsterCues(o: MonsterOptions): { at: number; cue: MonsterCue }[] {
  const at = steps(o.version);
  const card = { faceUp: false, reduced: o.reduced };
  return [
    { at: R.bangAtSec, cue: 'sting' },
    { at: R.bangAtSec, cue: 'musicStop' },
    ...(o.reduced
      ? []
      : ([
          { at: R.dealAtSec, cue: 'deal' },
          { at: R.flipAtSec, cue: 'flip' },
        ] as const)),
    { at: faceUpAt(card), cue: 'cardMusic' },
    // The music cuts, and his song starts from the top (section 6).
    { at: at.vhs[0], cue: 'song' },
    ...(o.reduced
      ? []
      : ([
          { at: at.reach[0], cue: 'reach' },
          { at: at.pull[0], cue: 'pull' },
          { at: at.line1, cue: 'slam' },
        ] as const)),
  ];
}

/** A skip: the cues still owed. The card's sting plays if it hasn't, and his song starts. */
export const monsterCuesOnSkip = (fired: ReadonlySet<MonsterCue>): MonsterCue[] =>
  (['sting', 'song'] as const).filter((c) => !fired.has(c));

export interface MonsterFrame {
  /** The card's deal and flip, as every card's. */
  reveal: RevealFrame;
  /** The VHS screen, 0 to 1, and its burst of glitch. */
  vhs: number;
  burst: number;
  /** The black dim behind the card, which gives way to the VHS. */
  dim: number;
  /** The whole screen's shake (px). */
  shake: { x: number; y: number };
  /** The card: moved this much from its place, and whether it's still whole. */
  card: { x: number; y: number; rotate: number; opacity: number; whole: boolean };
  /** The gift's torn halves: each one's way out (px and degrees), or none while it's whole. */
  halves: { out: number; down: number; rotate: number; opacity: number } | null;
  /** Seconds since the tear, while its scraps fly. */
  scraps: number | null;
  /**
   * His arms: how much of the way back off the screen they still are (1 to 0,
   * a little past), how far they've pulled since (his pixels), and whether
   * the hand is closed.
   */
  arms: { back: number; out: number; grip: boolean } | null;
  /**
   * Him: how far up he is, from 0 (out of sight below) to 1 (up), and the
   * rest of his height above that (his pixels), or none before he comes.
   */
  him: {
    up: number;
    lift: number;
    sway: number;
    blink: boolean;
    glow: number;
    flare: number;
    opacity: number;
  } | null;
  /** His two lines. */
  words: { opacity: number; scale: number }[];
  wordColor: string;
  /** PRESS ANY BUTTON. */
  prompt: { opacity: number; pressed: boolean };
  /** The press's glitch, 0 to 1, and the static over everything. */
  glitch: number;
  static: number;
  /** The tomes may rise, and may be picked. */
  tomes: boolean;
  /** His Dodge can open under the static. */
  open: boolean;
  /** The map can't be seen (it's hidden and its loops stop: 75, section 5). */
  covers: boolean;
  done: boolean;
}

/** His head's top, in his own pixels (10 stage px each): halfway up, standing, and offering his gifts. */
export const HEAD_Y = { half: 56, up: 25 } as const;
/** How much of the way up the first move takes him, from the bottom of the stage. */
const HALFWAY = (100 - HEAD_Y.half) / (100 - HEAD_Y.up);

/** The rumble while he rises (px), and the jolts of the pull and of each line. */
const SHAKE = { rise: 2.5, pull: 6, slam: 7, pick: 5 } as const;

/** Everything's look at time `t`. */
export function monsterFrame(t: number, o: MonsterOptions, marks: MonsterMarks = {}): MonsterFrame {
  const at = steps(o.version);
  const gift = o.version === 'gift';
  const { reduced } = o;
  const G = M.gifts;
  const reveal = revealFrame(t, { faceUp: false, reduced });
  const { pressedAt, pickedAt } = marks;
  const since = (mark: number | undefined) => (mark === undefined ? -1 : t - mark);
  const pick = since(pickedAt);

  // The VHS comes as the card trembles, and clears once he has gone (the gift).
  const vhsIn = easeOut(prog(t, at.vhs));
  const vhsOut = pick >= 0 ? clamp01((pick - G.vhsOut[0]) / G.vhsOut[1]) : 0;
  const vhs = vhsIn * (1 - vhsOut);
  const glitch = pressedAt === undefined ? 0 : clamp01((t - pressedAt) / M.glitchSec);
  const arrival = t > at.vhs[0] ? 1 - prog(t, [at.vhs[0], at.vhs[0] + 0.3]) : 0;
  const burst = reduced ? 0 : Math.max(arrival, glitch);

  // The shake: the pull's jolt, a rumble while he rises, and each line's slam.
  const jolt = (from: number, size: number, sec = 0.25) =>
    t > from && t < from + sec ? size * (1 - (t - from) / sec) : 0;
  const rumble = t > at.rise1[0] && t < at.rise2[1] ? SHAKE.rise : 0;
  const size = reduced
    ? 0
    : Math.max(
        jolt(at.pull[0], SHAKE.pull),
        rumble,
        jolt(at.line1, SHAKE.slam, 0.2),
        jolt(at.line2, SHAKE.slam, 0.2),
        pickedAt === undefined ? 0 : jolt(pickedAt, SHAKE.pick),
      );

  // ── The card ──
  const pull = easeIn(prog(t, at.pull));
  const strain = gift && t > at.grab ? 2 * prog(t, [at.grab, at.pull[0]]) : 0;
  let x = 0;
  let y = reveal.bob;
  let rotate = 0;
  if (t > at.tremble) {
    y = 0;
    if (!reduced && t < at.pull[0]) {
      const k = t < at.grab ? 2.5 : 5;
      x += wobble(t, 3) * k;
      rotate += wobble(t, 4) * (k / 2.5);
    }
  }
  if (!gift && !reduced && t >= at.grab) {
    // The hand closes with a tug, then drags it off the right side, tilting.
    const tug = t < at.grab + 0.12;
    x += pull * OUT_PX + (tug ? (1 - prog(t, [at.grab, at.grab + 0.12])) * 10 : 0);
    rotate += pull * 22 + (tug ? 3 : 0);
  }
  const torn = gift && t >= at.pull[0];
  const gone = t >= at.pull[1];
  const halves =
    torn && !gone
      ? reduced
        ? { out: 24 * pull, down: 0, rotate: 0, opacity: 1 - pull }
        : { out: strain * ART.arm + pull * OUT_PX, down: pull * 60, rotate: pull * 28, opacity: 1 }
      : null;
  const cardOpacity = gone ? 0 : reduced && !gift ? 1 - pull : 1;

  // ── His arms (none under Reduced Motion) ──
  const reaching = !reduced && t > at.reach[0] && t < at.pull[1] + 0.1;
  const arms = reaching
    ? {
        back: 1 - backOut(prog(t, at.reach)),
        out: strain + (pull * OUT_PX) / ART.arm,
        grip: t >= at.grab,
      }
    : null;

  // ── Him ──
  const first = easeInOut(prog(t, at.rise1));
  const second = easeInOut(prog(t, at.rise2));
  const sinking = pick >= 0 ? easeIn(clamp01((pick - G.sink[0]) / G.sink[1])) : 0;
  const breathe = t > at.rise2[1] ? (Math.sin((t - at.rise2[1]) * 2.2) + 1) / 2 : 0;
  const loom = gift ? easeInOut(prog(t, [at.wait, at.wait + 0.7])) * (G.loomPx / ART.him) : 0;
  const blink = t > at.blink[0] && t < at.blink[1];
  const flare = t > at.flare[0] ? Math.sin(prog(t, at.flare) * Math.PI) : 0;
  const him =
    t > at.rise1[0] && sinking < 1
      ? {
          up: reduced ? 1 : (HALFWAY * first + (1 - HALFWAY) * second) * (1 - sinking),
          lift: (loom - (reduced ? 0 : breathe)) * (1 - (reduced ? 0 : sinking)),
          sway: !reduced && t < at.rise2[1] ? Math.sin(t * 1.7) * 1.2 : 0,
          blink,
          glow: blink ? 0 : (0.5 + (reduced ? 0 : 0.15 * Math.sin(t * 5))) * (1 + 0.8 * flare),
          flare,
          opacity: reduced ? first * (1 - sinking) : 1,
        }
      : null;

  // ── His words ──
  const fade = gift ? prog(t, [at.wait - 0.2, at.wait + 0.3]) : 0;
  const words = [at.line1, at.line2].map((from) => {
    const u = prog(t, [from, from + M.slamSec]);
    return {
      opacity: t < from ? 0 : clamp01(u * 1.5) * (1 - fade),
      scale: reduced ? 1 : 1.7 - 0.7 * easeOut(u),
    };
  });

  // ── The wait, and the press ──
  const waits = !gift && t >= at.wait;
  const cycle = M.promptOnSec + M.promptOffSec;
  const lit = reduced || (t - at.wait) % cycle < M.promptOnSec;
  const pressed = pressedAt !== undefined;
  const prompt = {
    opacity: !waits ? 0 : pressed ? 1 - glitch : lit ? clamp01((t - at.wait) * 4) : 0,
    pressed,
  };
  const open = pressedAt !== undefined && t >= pressedAt + M.glitchSec;
  const clear = open ? clamp01((t - pressedAt - M.glitchSec) / M.clearSec) : 0;
  const done =
    (open && clear >= 1) ||
    (pick >= 0 && pick >= Math.max(G.sink[0] + G.sink[1], G.vhsOut[0] + G.vhsOut[1]));

  return {
    reveal,
    vhs,
    burst,
    dim: reveal.dim * (1 - vhsIn),
    shake: { x: wobble(t, 1) * size, y: wobble(t, 2) * size },
    card: { x, y, rotate, opacity: cardOpacity, whole: !torn },
    halves,
    scraps: torn && !reduced && t < at.pull[0] + 1.6 ? t - at.pull[0] : null,
    arms,
    him,
    words,
    wordColor: wordColor(t, o),
    prompt,
    glitch: reduced ? 0 : glitch,
    static: open ? 1 - clear : reduced ? glitch : easeIn(glitch),
    tomes: gift && t >= at.wait + 0.1,
    open,
    covers: vhsIn >= 1 && vhsOut <= 0,
    done,
  };
}

/** Stage px to one of his pixels: his arms, and him. */
export const ART = { arm: 8, him: 10 } as const;
/** How far his hand drags the card, or its half, to be off the screen (stage px). */
const OUT_PX = 170 * ART.arm;
