/**
 * Challenges (78-the-booklet.md, section 6.1, `challenge`): a real face-down
 * Tier I challenge card on Wyatt's tile. A tap turns it over with the real
 * reveal ("!", deal, flip), and a click on the face-up card lifts it into
 * the real challenge pop-up, as on the trail. PLAY A ROUND opens it again.
 * The game is Trail Blazes, in test mode: no stakes, nothing kept, then back
 * to the page. (Claude's call: the player plays the round, as the prompt
 * says, rather than watching its bot.)
 */
import { useMemo, useState } from 'react';
import { asset } from '../../../config/assets';
import { CHALLENGES } from '../../../content/challenges';
import { defaultSettings, MINIGAME_BY_ID } from '../../../minigames/catalog';
import { MinigameFlow } from '../../minigames/MinigameFlow';
import { challengeFor, testHikers } from '../../minigames/testPlay';
import { CardFace, CardReveal } from '../../reveal/CardReveal';
import { revealCard } from '../../reveal/revealFor';
import { backFile } from '../../reveal/revealTimeline';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow } from './DemoParts';
import { DEMO_GAME } from './demoState';
import type { DemoProps } from './index';
import styles from './Demos.module.css';

type Step = 'down' | 'revealing' | 'up';

/** Who plays the practice round. */
const ROUND_HIKER = 'wyatt';

/** The card, its game and its test round, made once. */
function challengeSetup() {
  const def = CHALLENGES.find((c) => c.id === DEMO_GAME)!;
  const info = MINIGAME_BY_ID.get(def.minigame!.game)!;
  const card = revealCard(def, 1);
  // Wyatt alone, so a round is quick (no Line up, one turn).
  const settings = { ...defaultSettings(info), tier: 1, hikers: [ROUND_HIKER] };
  const challenge = challengeFor(info, settings, {
    name: card.name,
    ...(card.poster ? { poster: card.poster } : {}),
  })!;
  return { card, settings, challenge, hikers: testHikers([ROUND_HIKER], 'madeUp') };
}

export function ChallengeDemo({ phone }: DemoProps) {
  const setup = useMemo(() => challengeSetup(), []);
  const [step, setStep] = useState<Step>('down');
  const [playing, setPlaying] = useState(false);
  const [rounds, setRounds] = useState(0);

  return (
    <DemoColumn phone={phone}>
      <div className={styles.challengeTable}>
        <div className={styles.challengeCard}>
          {step === 'up' ? (
            <CardFace card={setup.card} />
          ) : (
            <button
              type="button"
              className={styles.challengeBack}
              aria-label="A face-down Tier I challenge card. Turn it over."
              disabled={step === 'revealing'}
              onClick={() => setStep('revealing')}
            >
              <img src={asset(backFile('challenge', 1))} alt="" draggable={false} />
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
        {step === 'up'
          ? rounds
            ? 'Played for fun: nothing was won or lost.'
            : `${setup.card.name}: a Tier I challenge. Play a round, just for practice.`
          : 'Challenge cards lie face down until a hiker lands on them.'}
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
            cards={[setup.card]}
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
