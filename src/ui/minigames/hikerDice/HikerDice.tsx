/**
 * Hiker Dice on the GPS (49-tutorial-gallery-and-rewards.md, section 5.5), in
 * its new look (50-gallery-mode-fixes-and-new-looks.md, section 10; mock-ups
 * in docs/mockups/dec6/hiker-dice/): the six faces across the top with pixel
 * icons and labels (the lit face, a red BUST, a purple WIPE OUT) over the
 * LUCKIER–RISKIER strip; a 3D die on a picnic table beside the hiker who
 * threw it; the ROLL panel with pips toward the next red; the hiker's pot
 * tray with ×2 NEXT; RISK n/6 on the meter; and on a wipe out, a purple
 * shockwave and everyone's prizes flying off. The rules are unchanged.
 */
import { useEffect, useRef } from 'react';
import { hikerDiceBot, type DiceAction } from '../../../minigames/hikerDice/bot';
import {
  canRoll,
  canStop,
  FACES,
  newHikerDice,
  redsIn,
  result,
  roll,
  rollsPerRedIn,
  stop,
  tick,
  type PrizeFace,
} from '../../../minigames/hikerDice/logic';
import { resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { KeyButton } from '../shell/KeyButton';
import { PixelHiker } from '../shell/PixelSprite';
import {
  DiceBackdrop,
  Die,
  DieLine,
  FaceRow,
  FlyingPrizes,
  PotTray,
  RollPanel,
  Shockwave,
} from './HikerDiceArt';
import { HIKER_AT, riskCount, riskWord, wipeSpread, wonFaces } from './hikerDiceLook';
import { PHONE } from './phoneHikerDice';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useFed } from '../fed';

/** The buttons, under the table (scene units). */
const BUTTONS = { y: 187.5, w: 69, roll: 86.5, stop: 162.5 };

export function HikerDice({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () =>
    newHikerDice(
      { tier, reds: redsIn(settings), rollsPerRed: rollsPerRedIn(settings) },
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
  // The hiker at the table: the one playing, or the last to play once it's over.
  const [lastWho, setLastWho] = useFed('lastWho', who);
  if (who !== undefined && who !== lastWho) setLastWho(who);
  const atTable = hikers.find((h) => h.id === (who ?? lastWho));
  const name = atTable ? atTable.name.toUpperCase() : '';
  // What a wipe out takes from everyone: the prizes won up to then.
  const won = wonFaces(game);
  const [lost, setLost] = useFed<readonly PrizeFace[]>('lost', won);
  if (!game.wiped && won.join() !== lost.join()) setLost(won);

  // The die's landing: a prize, ×2, a bust or a wipe out.
  const seen = useRef(game.phase);
  useEffect(() => {
    const was = seen.current;
    seen.current = game.phase;
    if (still || was === game.phase) return;
    if (game.phase === 'landed') mgSfx(game.last ? 'mg.point' : 'mg.pop');
    else if (game.phase === 'bust') mgSfx('mg.wrong');
    else if (game.phase === 'wipe') mgSfx('mg.punish');
  }, [game.phase, game.last, still]);

  const act = (a: DiceAction) => {
    if (a === 'roll' ? !canRoll(game) : !canStop(game)) return;
    mgSfx(a === 'roll' ? 'card.shuffle' : 'res.caps');
    setGame((s) => (a === 'roll' ? roll(s) : stop(s)));
  };
  useKeys(running, (k) => {
    if (k === ' ') act('roll');
    else if (k === 'Enter') act('stop');
    else return false;
    return true;
  });
  useDemoBot(demo && running, game, hikerDiceBot, act);

  const turnOn = !game.over && playing(game.turns);
  const choosing = turnOn && ['ready', 'rolling', 'landed'].includes(game.phase);
  const off = demo || !running;

  // The lit face: where the die landed, or the faces flashing past as it tumbles.
  const lit =
    game.phase === 'rolling'
      ? reduced
        ? null
        : Math.floor(game.phaseTime * 14) % FACES.length
      : game.phase === 'ready'
        ? null
        : game.face;
  const wiping = game.phase === 'wipe' || game.wiped;
  const spread = wiping ? wipeSpread(game, reduced) : 0;

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="HIKER DICE"
      tier={tier}
      meter={{ label: riskWord(game), value: riskCount(game) / FACES.length }}
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) =>
        game.wiped ? 'WIPE OUT' : game.bust.includes(id) ? 'BUST' : turnWord(game.turns, id)
      }
      active={game.over ? undefined : who}
      overlay={
        <>
          {choosing && (
            <KeyButton
              label="ROLL"
              keyName="SPACE"
              x={BUTTONS.roll}
              y={BUTTONS.y}
              width={BUTTONS.w}
              disabled={off || !canRoll(game)}
              onPress={() => act('roll')}
            />
          )}
          {choosing && game.rolls > 0 && (
            <KeyButton
              label="STOP"
              keyName="ENTER"
              x={BUTTONS.stop}
              y={BUTTONS.y}
              width={BUTTONS.w}
              disabled={off || !canStop(game)}
              onPress={() => act('stop')}
            />
          )}
        </>
      }
    >
      <Scene>
        <DiceBackdrop />
        <FaceRow faces={game.faces} lit={lit} tier={tier} />
        {wiping && <Shockwave k={spread} />}
        {atTable && (
          <PixelHiker
            hiker={atTable}
            x={HIKER_AT.x}
            y={HIKER_AT.y}
            armUp={game.phase === 'rolling' || game.phase === 'landed'}
          />
        )}
        <Die game={game} reduced={reduced} />
        <RollPanel game={game} />
        <PotTray game={game} name={name} />
        {wiping && <FlyingPrizes faces={lost} k={spread} />}
        <DieLine game={game} name={name} />
      </Scene>
    </GameShell>
  );
}
