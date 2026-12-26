/**
 * Raccoon Cards on the GPS (48-hikers-games-and-gallery.md, section 9.2), in
 * its new look (50-gallery-mode-fixes-and-new-looks.md, section 10; mock-ups
 * in docs/mockups/dec6/raccoon-cards/): Rocco deals at a felt table in his
 * visor and bow tie, smug, and laughing when you're wrong, with a speech
 * bubble. The card he turned up on the left, the paw-print deck on the
 * right; its top card flips when the hiker guesses. IN THE DECK on the left
 * (three pips for each number still in the deck), THE POT's ladder on the
 * right with what's in it on a tag below (2 WOOD, 1 FISH), THIS TURN's cards
 * under the table, and buttons that show their keys.
 */
import { useMemo, useRef } from 'react';
import { BALANCE } from '../../../config/balance';
import { resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { raccoonCardsBot, type CardsAction } from '../../../minigames/raccoonCards/bot';
import {
  cardsLeft,
  deckLeft,
  guess,
  newRaccoonCards,
  result,
  takeIt,
  tick,
} from '../../../minigames/raccoonCards/logic';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { KeyButton } from '../shell/KeyButton';
import {
  CardFace,
  CardsBackdrop,
  CardsLeft,
  DeckPanel,
  GuessArrows,
  NextCard,
  PotContents,
  PotLadder,
  RoccoBubble,
  RoccoDealer,
  ThisTurn,
} from './RaccoonCardsArt';
import { BUTTONS, CARD, potLines, roccoSays } from './raccoonCardsLook';
import { PHONE } from './phoneRaccoonCards';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useFed } from '../fed';

const RC = BALANCE.minigames.raccoonCards;

export function RaccoonCards({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () =>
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
  const reduced = useReducedMotion();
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

  const name = who ? byId(who).name.toUpperCase() : '';
  const guessing = game.phase === 'guess' && playing(game.turns);
  const off = demo || !running;
  const flipK = game.phase === 'flip' ? Math.min(1, game.phaseTime / RC.flipSec) : 1;
  const lost = game.phase === 'lost';
  const rocco = roccoSays(game);
  // He shakes with laughter, a pixel at a time (not with Reduced Motion).
  const bob = lost && !reduced ? Math.floor(game.phaseTime * 8) % 2 : 0;
  // IN THE DECK changes only when a card is drawn or shown.
  const { deck, next, phase } = game;
  const left = useMemo(() => {
    const counts = deckLeft({ deck, next, phase });
    return Array.from({ length: RC.high }, (_, i) => counts[i + 1] ?? 0);
  }, [deck, next, phase]);
  const inPot = useMemo(() => potLines(game.pot), [game.pot]);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="RACCOON CARDS"
      tier={tier}
      meter={{ label: `RIGHT ${game.step}/${RC.steps}`, value: game.step / RC.steps }}
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      overlay={
        guessing ? (
          <>
            <KeyButton
              label="▲ HIGHER"
              keyName="↑"
              x={BUTTONS.higher[0]}
              y={BUTTONS.y}
              width={BUTTONS.higher[1]}
              disabled={off}
              onPress={() => act('higher')}
            />
            <KeyButton
              label="▼ LOWER"
              keyName="↓"
              x={BUTTONS.lower[0]}
              y={BUTTONS.y}
              width={BUTTONS.lower[1]}
              disabled={off}
              onPress={() => act('lower')}
            />
            <KeyButton
              label="TAKE THE POT"
              keyName="T"
              x={BUTTONS.take[0]}
              y={BUTTONS.y}
              width={BUTTONS.take[1]}
              disabled={off || !game.pot}
              onPress={() => act('take')}
            />
          </>
        ) : null
      }
    >
      <Scene>
        <CardsBackdrop />
        <RoccoDealer mood={rocco.mood} bob={bob} />
        <RoccoBubble lines={rocco.lines} />
        <DeckPanel left={left} />
        <PotLadder step={game.step} lost={lost} />
        <PotContents lines={inPot} />
        <CardFace card={game.card} x={CARD.left} y={CARD.y} />
        <GuessArrows phase={game.phase} guess={game.guess} />
        <NextCard
          phase={game.phase}
          next={game.next}
          flipK={flipK}
          deckLeft={cardsLeft(game)}
          reduced={reduced}
        />
        <CardsLeft n={cardsLeft(game)} />
        <ThisTurn history={game.history} lost={lost} tie={game.tie} />
      </Scene>
    </GameShell>
  );
}
