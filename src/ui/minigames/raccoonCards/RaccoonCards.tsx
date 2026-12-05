/**
 * Raccoon Cards on the GPS (48-hikers-games-and-gallery.md, section 9.2):
 * Rocco behind a stump table. The card he turned up on the left, the next
 * one face down on the right; it flips when the hiker guesses. The pot's
 * ladder on the right: small, medium, big, double.
 */
import { useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { prizeLabel, resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { raccoonCardsBot, type CardsAction } from '../../../minigames/raccoonCards/bot';
import {
  guess,
  newRaccoonCards,
  result,
  takeIt,
  tick,
  type Card,
} from '../../../minigames/raccoonCards/logic';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { Rocco } from '../roccoShellGame/RoccoShellGame';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';

const RC = BALANCE.minigames.raccoonCards;
const CARD_W = 46;
const CARD_H = 64;
const LADDER = ['SMALL', 'MEDIUM', 'BIG', 'DOUBLE'];

function Suit({ suit, x, y, s = 1 }: { suit: Card['suit']; x: number; y: number; s?: number }) {
  if (suit === 'pinecone')
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx={0} cy={0} rx={4} ry={6} fill={g(2)} />
        <path d="M-4 -2 l8 4 M-4 2 l8 -4 M-3 -5 l6 3 M-3 5 l6 -3" stroke={g(6)} strokeWidth={0.7} />
      </g>
    );
  if (suit === 'acorn')
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx={0} cy={2} rx={3.6} ry={4.4} fill={g(3)} />
        <path d="M-4.6 -1 q4.6 -6 9.2 0 z" fill={g(1)} />
        <path d="M0 -4 v-2.5" stroke={g(1)} strokeWidth={1} />
      </g>
    );
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -6 q6 4 0 12 q-6 -8 0 -12z" fill={g(3)} />
      <path d="M0 -5 v11" stroke={g(7)} strokeWidth={0.6} />
    </g>
  );
}

function CardFace({
  card,
  x,
  y,
  squash = 1,
}: {
  card: Card;
  x: number;
  y: number;
  squash?: number;
}) {
  return (
    <g
      transform={`translate(${x + CARD_W / 2} ${y}) scale(${squash} 1) translate(${-CARD_W / 2} 0)`}
    >
      <rect width={CARD_W} height={CARD_H} rx={4} fill={g(9)} stroke={g(1)} strokeWidth={1} />
      <text x={6} y={13} fontSize={9} fill={g(1)} fontFamily="var(--font-pixel)">
        {card.value}
      </text>
      <text
        x={CARD_W / 2}
        y={CARD_H / 2 + 9}
        fontSize={22}
        textAnchor="middle"
        fill={g(1)}
        fontFamily="var(--font-pixel)"
      >
        {card.value}
      </text>
      <Suit suit={card.suit} x={CARD_W - 9} y={CARD_H - 11} />
      <Suit suit={card.suit} x={9} y={CARD_H - 11} />
    </g>
  );
}

function CardBack({ x, y, squash = 1 }: { x: number; y: number; squash?: number }) {
  return (
    <g
      transform={`translate(${x + CARD_W / 2} ${y}) scale(${squash} 1) translate(${-CARD_W / 2} 0)`}
    >
      <rect width={CARD_W} height={CARD_H} rx={4} fill={g(3)} stroke={g(1)} strokeWidth={1} />
      <rect
        x={4}
        y={4}
        width={CARD_W - 8}
        height={CARD_H - 8}
        rx={2}
        fill="none"
        stroke={g(6)}
        strokeWidth={0.7}
      />
      {[0, 1, 2].map((k) => (
        <g key={k} transform={`translate(${CARD_W / 2} ${16 + k * 16})`} fill={g(6)}>
          <ellipse cx={0} cy={2} rx={3} ry={2.4} />
          <circle cx={-3.4} cy={-2} r={1.1} />
          <circle cx={-1.1} cy={-3.4} r={1.1} />
          <circle cx={1.1} cy={-3.4} r={1.1} />
          <circle cx={3.4} cy={-2} r={1.1} />
        </g>
      ))}
    </g>
  );
}

export function RaccoonCards({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newRaccoonCards(
      { tier },
      hikers.map((h) => h.id),
      resourcePool(settings),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const act = (a: CardsAction) => {
    const out = a === 'take' ? takeIt(game) : guess(game, a);
    if (out === game) return;
    mgSfx(a === 'take' ? 'res.caps' : 'card.flip');
    setGame(out);
  };
  useKeys(running, (k) => {
    if (k === 'ArrowUp' || k === 'w') act('higher');
    else if (k === 'ArrowDown' || k === 's') act('lower');
    else if (k === 't' || k === 'Enter') act('take');
    else return false;
    return true;
  });
  useDemoBot(demo && running, game, raccoonCardsBot, act);

  const btn = (label: string, x: number, w: number, a: CardsAction, off = false) => (
    <button
      type="button"
      className={ui.button}
      disabled={demo || !running || off}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => act(a)}
      style={{ position: 'absolute', left: x, top: 182, width: w, height: 15, fontSize: 5.5 }}
    >
      {label}
    </button>
  );
  const name = who ? byId(who).name.toUpperCase() : '';
  const flipK = game.phase === 'flip' ? Math.min(1, game.phaseTime / RC.flipSec) : 1;
  const nextShown = game.phase === 'flip' && flipK > 0.5 ? game.next : null;
  const squash = game.phase === 'flip' ? Math.abs(Math.cos(flipK * Math.PI)) : 1;
  const status =
    game.phase === 'lost'
      ? 'WRONG! ROCCO KEEPS THE POT.'
      : game.phase === 'took'
        ? `${name} TAKES ${game.pot ? prizeLabel(game.pot) : ''}`
        : game.phase === 'won'
          ? `THE MOST! ${game.pot ? prizeLabel(game.pot) : ''}`
          : game.tie
            ? 'A TIE: ROCCO DRAWS AGAIN.'
            : game.pot
              ? `POT: ${prizeLabel(game.pot)}`
              : 'HIGHER OR LOWER?';
  const guessing = game.phase === 'guess' && playing(game.turns);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="RACCOON CARDS"
      tier={tier}
      meter={{ label: `RIGHT ${game.step}/${RC.steps}`, value: game.step / RC.steps }}
      hint="WILL THE NEXT CARD BE HIGHER OR LOWER? TAKE THE POT ANY TIME."
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      overlay={
        guessing ? (
          <>
            {btn('HIGHER ↑', 62, 58, 'higher')}
            {btn('LOWER ↓', 126, 58, 'lower')}
            {btn('TAKE IT (T)', 190, 66, 'take', !game.pot)}
          </>
        ) : null
      }
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        <Rocco x={160} y={46} />
        <path
          d="M40 92 q120 -14 240 0 v74 q-120 10 -240 0z"
          fill={g(5)}
          stroke={g(2)}
          strokeWidth={1}
        />
        <path d="M60 98 q100 -10 200 0" stroke={g(6)} strokeWidth={0.8} fill="none" />
        <CardFace card={game.card} x={92} y={98} />
        {nextShown ? (
          <CardFace card={nextShown} x={168} y={98} squash={squash} />
        ) : game.phase === 'lost' || game.phase === 'won' || game.phase === 'took' ? null : (
          <CardBack x={168} y={98} squash={squash} />
        )}
        {game.phase === 'flip' && (
          <text
            x={160}
            y={134}
            fontSize={10}
            textAnchor="middle"
            fill={g(1)}
            fontFamily="var(--font-pixel)"
          >
            {game.guess === 'higher' ? '↑' : '↓'}
          </text>
        )}
        {/* The pot's ladder. */}
        {LADDER.map((word, k) => (
          <g key={word}>
            <rect
              x={262}
              y={150 - k * 14}
              width={46}
              height={11}
              rx={2}
              fill={game.step > k ? g(2) : g(7)}
              stroke={g(1)}
              strokeWidth={0.6}
            />
            <text
              x={285}
              y={157.5 - k * 14}
              fontSize={5}
              textAnchor="middle"
              fill={game.step > k ? g(9) : g(1)}
              fontFamily="var(--font-pixel)"
            >
              {word}
            </text>
          </g>
        ))}
        <text
          x={160}
          y={82}
          fontSize={6}
          textAnchor="middle"
          fill={game.phase === 'lost' ? RED : g(1)}
          fontFamily="var(--font-pixel)"
        >
          {status}
        </text>
      </Scene>
    </GameShell>
  );
}
