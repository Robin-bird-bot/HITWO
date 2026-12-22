/**
 * A real face-down card on Wyatt's tile, for Challenges and Opportunities
 * (78-the-booklet.md, section 6.1, `challenge`; 81, section 7,
 * `opportunity`). A tap turns it over with the real reveal ("!", deal, flip),
 * and a click on the face-up card lifts it into the real pop-up, as on the
 * trail. PLAY A ROUND opens it again, in test mode: no stakes, nothing kept,
 * then back to the page. (Claude's call: the player plays the round, as the
 * prompt says, rather than watching its bot.)
 */
import { useMemo, useState } from 'react';
import { asset } from '../../../config/assets';
import { CARDS } from '../../../content/challenges';
import { defaultSettings, MINIGAME_BY_ID } from '../../../minigames/catalog';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { MinigameFlow } from '../../minigames/MinigameFlow';
import { challengeFor, testHikers } from '../../minigames/testPlay';
import { CardFace, CardReveal } from '../../reveal/CardReveal';
import { revealCard } from '../../reveal/revealFor';
import { backFile } from '../../reveal/revealTimeline';
import { DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow } from './DemoParts';
import styles from './Demos.module.css';

type Step = 'down' | 'revealing' | 'up';

/** Who plays the practice round. */
const ROUND_HIKER = 'wyatt';

/** The card, its game and its test round, made once. */
function cardSetup(cardId: string) {
  const def = CARDS[cardId];
  if (!def || !('minigame' in def) || !def.minigame) throw new Error(`"${cardId}" plays no game.`);
  const info = MINIGAME_BY_ID.get(def.minigame.game)!;
  const card = revealCard(def, 1);
  // Wyatt alone, so a round is quick (no Line up, one turn).
  const settings = { ...defaultSettings(info), tier: 1, hikers: [ROUND_HIKER] };
  const challenge = challengeFor(info, settings, {
    name: card.name,
    ...(card.poster ? { poster: card.poster } : {}),
    ...(card.kind === 'opportunity' ? { opportunity: true } : {}),
  })!;
  return { card, settings, challenge, hikers: testHikers([ROUND_HIKER], 'madeUp') };
}

export function CardRound({
  phone,
  cardId,
  down,
  up,
}: {
  phone: boolean;
  cardId: string;
  /** The line while it's face down. */
  down: string;
  /** And once it's face up, after its name. */
  up: string;
}) {
  const setup = useMemo(() => cardSetup(cardId), [cardId]);
  const { card } = setup;
  const [step, setStep] = useState<Step>('down');
  const [playing, setPlaying] = useState(false);
  const [rounds, setRounds] = useState(0);

  return (
    <DemoColumn phone={phone}>
      <div className={styles.challengeTable}>
        <div className={styles.challengeCard}>
          {step === 'up' ? (
            <CardFace card={card} />
          ) : (
            <button
              type="button"
              className={styles.challengeBack}
              aria-label={`A face-down Tier I ${card.kind} card. Turn it over.`}
              disabled={step === 'revealing'}
              onClick={() => setStep('revealing')}
            >
              <img src={asset(backFile(card.kind, 1))} alt="" draggable={false} />
            </button>
          )}
        </div>
        {/* Wyatt's token: the reveal's "!" pops over it, as over a hiker who lands. */}
        <span className={styles.challengeToken} data-token="booklet-wyatt">
          <HikerPortrait
            hikerId="wyatt"
            view="face"
            aspect={1}
            art="list"
            small
            foil={null}
            style={{ width: 56, height: 56, borderRadius: '50%' }}
          />
        </span>
      </div>
      <DemoLine>
        {step !== 'up'
          ? down
          : rounds
            ? 'Played for fun: nothing was won or lost.'
            : `${card.name}: ${up}`}
      </DemoLine>
      <DemoButtons>
        <DemoButton main disabled={step !== 'up'} onClick={() => setPlaying(true)}>
          PLAY A ROUND
        </DemoButton>
        <DemoButton
          disabled={step === 'revealing'}
          onClick={() => {
            setStep('down');
            setRounds(0);
          }}
        >
          RESET
        </DemoButton>
      </DemoButtons>
      {playing && (
        <DemoWindow>
          <MinigameFlow
            challenge={setup.challenge}
            hikers={setup.hikers}
            settings={setup.settings}
            testMode
            backLabel="BACK TO THE BOOKLET"
            onBack={() => {
              setPlaying(false);
              setRounds((n) => n + 1);
            }}
            onStop={() => setPlaying(false)}
          />
        </DemoWindow>
      )}
      {step === 'revealing' && (
        <DemoWindow>
          <CardReveal
            cards={[card]}
            faceUp={false}
            hikerId="booklet-wyatt"
            landDelaySec={0}
            onOpen={() => setPlaying(true)}
            onDone={() => setStep('up')}
          />
        </DemoWindow>
      )}
    </DemoColumn>
  );
}
