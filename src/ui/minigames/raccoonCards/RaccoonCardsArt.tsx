/**
 * Raccoon Cards' pieces in the new look (50-gallery-mode-fixes-and-new-looks.md,
 * section 10; mock-ups in docs/mockups/dec6/raccoon-cards/), in scene units:
 * Rocco the dealer and his bubble, the pixel cards and the paw-print deck,
 * IN THE DECK, THE POT's ladder and what's in it, and THIS TURN. PNG layers
 * for the parts that don't change, pixel sprites for the rest, and SVG text.
 */
import { memo, type ReactNode } from 'react';
import { g, RED } from '../../../minigames/greens';
import type { Card, Guess, Phase, Turned } from '../../../minigames/raccoonCards/logic';
import { PixelSprite } from '../shell/PixelSprite';
import { pixelDigits, pixelDigitsWidth, pixelDither, pixelRRect } from '../shell/pixelShapes';
import type { PixelColors } from '../shell/pixelSprites';
import {
  ARROW,
  ART,
  BACK_BOX,
  BUBBLE,
  CARD,
  COUNTER,
  DECK_BOX,
  HISTORY,
  historyX,
  LADDER,
  MARKER,
  POT_ICONS,
  POT_TAG,
  potTag,
  ROCCO_BOX,
  RUNGS,
  rungLook,
  rungY,
  shownHistory,
  STAMP_BOX,
  SUIT_ROWS,
  type Mood,
} from './raccoonCardsLook';

const Sprite = memo(PixelSprite);
const FONT = 'var(--font-pixel)';

/** A crisp PNG layer at its spot. */
function Layer({ href, x, y, w, h }: { href: string; x: number; y: number; w: number; h: number }) {
  return (
    <image
      href={href}
      x={x}
      y={y}
      width={w}
      height={h}
      preserveAspectRatio="none"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

/** The parts that don't change: the sky, pines and lanterns, the felt table, the bubble, and the two panels' frames. */
export function CardsBackdrop() {
  return <Layer href={ART.bg} x={0} y={0} w={320} h={240} />;
}

/** Rocco the dealer, in his visor and bow tie: smug, or laughing (and shaking with it). */
export function RoccoDealer({ mood, bob = 0 }: { mood: Mood; bob?: number }) {
  return (
    <g transform={bob ? `translate(0 ${-bob})` : undefined}>
      <Layer
        href={ART.rocco[mood]}
        x={ROCCO_BOX.x}
        y={ROCCO_BOX.y}
        w={ROCCO_BOX.w}
        h={ROCCO_BOX.h}
      />
    </g>
  );
}

/** What Rocco says, two lines in his bubble. */
export function RoccoBubble({ lines }: { lines: readonly [string, string] }) {
  const cx = BUBBLE.x + BUBBLE.w / 2;
  return (
    <g fontSize={5.2} textAnchor="middle" fill={g(1)} fontFamily={FONT}>
      <text x={cx} y={BUBBLE.y + 11}>
        {lines[0].toUpperCase()}
      </text>
      <text x={cx} y={BUBBLE.y + 19}>
        {lines[1].toUpperCase()}
      </text>
    </g>
  );
}

const PIP = { f: g(3), o: g(1) };

/** IN THE DECK: for 1 to 10, a filled pip for each card of that number still in the deck. */
export const DeckPanel = memo(function DeckPanel({ left }: { left: readonly number[] }) {
  return (
    <g>
      <text
        x={COUNTER.x + 23}
        y={COUNTER.y + 11.5}
        fontSize={4.5}
        textAnchor="middle"
        fill={g(9)}
        fontFamily={FONT}
      >
        IN THE DECK
      </text>
      {left.map((n, i) =>
        Array.from({ length: Math.min(3, n) }, (_, p) => (
          <Sprite
            key={`${i}-${p}`}
            art={pixelRRect(6, 7, 1)}
            colors={PIP}
            x={COUNTER.x + 18 + p * 8}
            y={COUNTER.y + 17 + i * 11 + 1}
          />
        )),
      )}
    </g>
  );
});

const DOTS = { f: g(1) };
const MARK = { a: g(1) };

/** THE POT: the ladder (small, medium, big, double), the marker on the pot's rung, red once it's lost. */
export const PotLadder = memo(function PotLadder({ step, lost }: { step: number; lost: boolean }) {
  const x = LADDER.x;
  return (
    <g>
      <text
        x={x + 26}
        y={LADDER.y + 11.5}
        fontSize={4.5}
        textAnchor="middle"
        fill={g(9)}
        fontFamily={FONT}
      >
        THE POT
      </text>
      {RUNGS.map((rung, k) => {
        const y = rungY(k);
        const look = rungLook(k, step, lost);
        return (
          <g key={rung.word}>
            <Sprite art={pixelRRect(44, 24, 2)} colors={look.box} x={x + 4} y={y} />
            {rung.two ? (
              <>
                <Sprite art={POT_ICONS.chest} colors={look.icon} x={x + 7} y={y + 3} />
                <Sprite art={POT_ICONS.chest} colors={look.icon} x={x + 11} y={y + 9} />
              </>
            ) : (
              <Sprite art={POT_ICONS[rung.icon]} colors={look.icon} x={x + 8} y={y + 6} />
            )}
            {look.marker && <Sprite art={MARKER} colors={MARK} x={x - 4} y={y + 9} />}
            {look.dotted && (
              <>
                <Sprite art={pixelDither(42, 1)} colors={DOTS} x={x + 5} y={y + 1} />
                <Sprite art={pixelDither(42, 1)} colors={DOTS} x={x + 5} y={y + 22} />
              </>
            )}
            <text
              x={x + 35}
              y={y + 14}
              fontSize={4.2}
              textAnchor="middle"
              fill={look.label}
              fontFamily={FONT}
            >
              {rung.word}
            </text>
          </g>
        );
      })}
    </g>
  );
});

/** The tag looks like THE POT's panel (rc.py's `ladder`: light, with a dark edge). */
const TAG = { f: g(9), o: g(2) };

/** What's in the pot, on a tag under THE POT's ladder: a line for each kind ("2 WOOD"). */
export const PotContents = memo(function PotContents({ lines }: { lines: readonly string[] }) {
  if (!lines.length) return null;
  const tag = potTag(lines);
  return (
    <g>
      <Sprite art={pixelRRect(POT_TAG.w, tag.h, 3)} colors={TAG} x={POT_TAG.x} y={POT_TAG.y} />
      {lines.map((line, k) => (
        <text
          key={k}
          x={tag.at[k]!.x}
          y={tag.at[k]!.y}
          fontSize={tag.size}
          textAnchor="middle"
          fill={g(1)}
          fontFamily={FONT}
        >
          {line}
        </text>
      ))}
    </g>
  );
});

const INK = { d: g(1) };
const SUIT_INK = { a: g(1), b: g(4), c: g(7) };
const FACE = { f: g(9), o: g(1) };
const FACE_WRONG = { f: g(9), o: RED };
const EDGE_WRONG = { o: RED };
const INNER = { o: g(8) };

/**
 * A card face up (rc.py's `card_face`): pixel numbers in two corners and
 * big in the middle, the suit twice. A wrong card has a red edge.
 */
export const CardFace = memo(function CardFace({
  card,
  x,
  y,
  wrong = false,
}: {
  card: Card;
  x: number;
  y: number;
  wrong?: boolean;
}) {
  const { w, h } = CARD;
  const s = String(card.value);
  const small = pixelDigits(s);
  const big = pixelDigits(s, true);
  const suit = SUIT_ROWS[card.suit];
  return (
    <g>
      <rect x={x + 2} y={y + h} width={w - 2} height={2} fill={g(2)} shapeRendering="crispEdges" />
      <Sprite art={pixelRRect(w, h, 4)} colors={wrong ? FACE_WRONG : FACE} x={x} y={y} />
      {wrong && (
        <Sprite art={pixelRRect(w - 2, h - 2, 3, false)} colors={EDGE_WRONG} x={x + 1} y={y + 1} />
      )}
      <Sprite art={pixelRRect(w - 6, h - 6, 2, false)} colors={INNER} x={x + 3} y={y + 3} />
      <Sprite art={small} colors={INK} x={x + 5} y={y + 5} />
      <Sprite art={suit} colors={SUIT_INK} x={x + 4} y={y + 12} />
      <Sprite art={small} colors={INK} x={x + w - 5 - pixelDigitsWidth(s)} y={y + h - 10} />
      <Sprite
        art={big}
        colors={INK}
        x={x + Math.floor((w - pixelDigitsWidth(s, true, 2)) / 2)}
        y={y + 18}
        scale={2}
      />
      <Sprite art={suit} colors={SUIT_INK} x={x + w - 11} y={y + h - 22} />
    </g>
  );
});

/** Squashes what's inside across the card's middle, for a flip (1: flat on the table). */
function Squash({ x, k, children }: { x: number; k: number; children: ReactNode }) {
  const cx = x + CARD.w / 2;
  return k === 1 ? (
    <>{children}</>
  ) : (
    <g transform={`translate(${cx} 0) scale(${k} 1) translate(${-cx} 0)`}>{children}</g>
  );
}

/**
 * The right-hand spot: the paw-print deck; the top card flipping over after a
 * guess (its back, then its face); or the card that was wrong, stamped.
 */
export function NextCard({
  phase,
  next,
  flipK,
  deckLeft,
  reduced = false,
}: {
  phase: Phase;
  next: Card | null;
  /** How far the flip has gone, 0 to 1. */
  flipK: number;
  deckLeft: number;
  /** Reduced Motion: the card turns over without squashing. */
  reduced?: boolean;
}) {
  const x = CARD.right;
  if (phase === 'lost' && next) {
    return (
      <g>
        <CardFace card={next} x={x} y={CARD.y} wrong />
        <Layer href={ART.stamp} x={STAMP_BOX.x} y={STAMP_BOX.y} w={STAMP_BOX.w} h={STAMP_BOX.h} />
      </g>
    );
  }
  const squash = reduced ? 1 : Math.abs(Math.cos(flipK * Math.PI));
  return (
    <g>
      {deckLeft > 0 && (
        <Layer href={ART.deck} x={DECK_BOX.x} y={DECK_BOX.y} w={DECK_BOX.w} h={DECK_BOX.h} />
      )}
      {phase === 'flip' && next && (
        <Squash x={x} k={squash}>
          {flipK < 0.5 ? (
            <Layer href={ART.back} x={BACK_BOX.x} y={BACK_BOX.y} w={BACK_BOX.w} h={BACK_BOX.h} />
          ) : (
            <CardFace card={next} x={x} y={CARD.y} />
          )}
        </Squash>
      )}
    </g>
  );
}

const LIGHT = { a: g(9) };

/** Between the cards: both arrows while guessing, then the one picked. */
export function GuessArrows({ phase, guess }: { phase: Phase; guess: Guess | null }) {
  if (phase === 'guess') {
    return (
      <g>
        <Sprite art={ARROW.bigUp} colors={LIGHT} x={154} y={116} />
        <Sprite art={ARROW.bigDown} colors={LIGHT} x={154} y={140} />
        <rect x={157} y={124} width={1} height={15} fill={g(6)} shapeRendering="crispEdges" />
      </g>
    );
  }
  if ((phase === 'flip' || phase === 'lost') && guess) {
    return (
      <Sprite
        art={guess === 'higher' ? ARROW.bigUp : ARROW.bigDown}
        colors={LIGHT}
        x={154}
        y={128}
      />
    );
  }
  return null;
}

const MINI = { f: g(9), o: g(1) };
const MINI_WRONG = { f: g(9), o: RED };
const ARROW_INK: Readonly<Record<NonNullable<Turned['went']>, PixelColors>> = {
  right: { a: g(9) },
  wrong: { a: RED },
  tie: { a: g(6) },
};

/** One small card in THIS TURN (rc.py's `mini_card`), red-edged when it was the wrong one. */
const MiniCard = memo(function MiniCard({
  value,
  x,
  wrong,
}: {
  value: number;
  x: number;
  wrong: boolean;
}) {
  const s = String(value);
  const y = HISTORY.y;
  return (
    <g>
      <Sprite art={pixelRRect(13, 17, 2)} colors={wrong ? MINI_WRONG : MINI} x={x} y={y} />
      {wrong && (
        <Sprite art={pixelRRect(11, 15, 1, false)} colors={EDGE_WRONG} x={x + 1} y={y + 1} />
      )}
      <Sprite
        art={pixelDigits(s)}
        colors={INK}
        x={x + Math.floor((13 - pixelDigitsWidth(s)) / 2)}
        y={y + 6}
      />
    </g>
  );
});

/**
 * THIS TURN: the cards turned up this turn with the arrow picked between
 * each (red where it was wrong, dim for a tie), WRONG! after a wrong one,
 * and a word when a tie drew again.
 */
export function ThisTurn({
  history,
  lost,
  tie,
}: {
  history: readonly Turned[];
  lost: boolean;
  tie: boolean;
}) {
  const shown = shownHistory(history);
  const n = shown.length;
  if (!n) return null;
  const x0 = historyX(n);
  const pitch = HISTORY.card + HISTORY.gap;
  const right = x0 + n * HISTORY.card + (n - 1) * HISTORY.gap;
  return (
    <g>
      <text
        x={x0 - 6.7}
        y={HISTORY.y + 11}
        fontSize={4}
        textAnchor="end"
        fill={g(7)}
        fontFamily={FONT}
      >
        THIS TURN
      </text>
      {shown.map((t, k) => {
        const x = x0 + k * pitch;
        const after = shown[k + 1];
        return (
          <g key={k}>
            <MiniCard value={t.card.value} x={x} wrong={k === n - 1 && t.went === 'wrong'} />
            {after?.guess && after.went && (
              <Sprite
                art={after.guess === 'higher' ? ARROW.up : ARROW.down}
                colors={ARROW_INK[after.went]}
                x={x + 15}
                y={HISTORY.y + 7}
              />
            )}
          </g>
        );
      })}
      {lost ? (
        <text x={right + 21.75} y={HISTORY.y + 12} fontSize={7.4} fill={RED} fontFamily={FONT}>
          WRONG!
        </text>
      ) : (
        tie && (
          <text x={right + 12} y={HISTORY.y + 11} fontSize={4} fill={g(9)} fontFamily={FONT}>
            A TIE: ROCCO DRAWS AGAIN.
          </text>
        )
      )}
    </g>
  );
}

/** {n} LEFT, beside the deck. */
export function CardsLeft({ n }: { n: number }) {
  return (
    <text x={256} y={150} fontSize={4.35} textAnchor="end" fill={g(8)} fontFamily={FONT}>
      {n} LEFT
    </text>
  );
}
