/**
 * Day and Night (81-booklet-second-edition.md, section 7, `phases`): camp on
 * the booklet's trail, drawn as the hike draws it. MORNING, AFTERNOON and
 * NIGHT change the phase, with the map's own light, lanterns and fire. At
 * night a tap on a hiker opens the real wheel with Sleep and Keep Watch. The
 * trailcam's three pictures open the real night event window on a night the
 * engine ran for this party.
 */
import { useMemo, useState } from 'react';
import { ASSETS } from '../../../config/assets';
import { NIGHT_CREATURE_BY_ID } from '../../../content/nightEvents';
import type { Action, HikerId, Phase } from '../../../engine';
import { wheelActions } from '../../game/wheel';
import { NightEventWindow } from '../../night/NightEventWindow';
import { BookBoard, type BookView } from './BookBoard';
import { BookWheel } from './BookWheel';
import { DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow } from './DemoParts';
import { campGame, demoHiker, TRAILCAM, trailcamNight, type TrailcamNight } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import styles from './Demos.module.css';

/** Both tiles with someone on them, a little closer than in Movement. */
const VIEW: BookView = { zoom: 0.92, tile: 't-c', dx: 78, dy: 6 };

const PHASES: readonly { id: Phase; name: string; line: string }[] = [
  { id: 'morning', name: 'MORNING', line: 'Morning: everyone has an action.' },
  { id: 'afternoon', name: 'AFTERNOON', line: 'Afternoon: another action each.' },
  { id: 'night', name: 'NIGHT', line: 'Night: tap a hiker.' },
];

export function PhasesDemo({ phone }: DemoProps) {
  const game = useDemoGame(campGame);
  const { state } = game;
  const night = state.phase === 'night';
  /** Whose wheel is open. */
  const [wheel, setWheel] = useState<HikerId | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [cam, setCam] = useState<TrailcamNight | null>(null);
  const hiker = wheel ? demoHiker(state, wheel) : null;
  const actions = useMemo(
    () => (wheel ? wheelActions(state, demoHiker(state, wheel)) : []),
    [state, wheel],
  );
  const phase = PHASES.find((p) => p.id === state.phase)!;

  const go = (to: Phase) => {
    setWheel(null);
    setSaid(null);
    game.start(campGame(to));
  };
  const pick = (id: string) => {
    if (!hiker) return;
    const action: Action = { type: id === 'watch' ? 'keepWatch' : 'sleep', hikerId: hiker.id };
    game.dispatch(action);
    setWheel(null);
    setSaid(
      id === 'watch'
        ? `${hiker.name} keeps watch: everyone on the tile is safe tonight.`
        : `${hiker.name} is asleep.`,
    );
  };

  return (
    <DemoColumn phone={phone} side>
      <BookBoard
        state={state}
        hikers={state.hikers}
        selectedId={wheel}
        view={VIEW}
        onToken={(id) => setWheel(night && !demoHiker(state, id).acted ? id : null)}
      >
        {(map) =>
          hiker && (
            <BookWheel
              key={hiker.id}
              actions={actions}
              at={map.at(hiker.tileId)}
              scale={0.7}
              night
              title={hiker.name}
              only={['sleep', 'watch']}
              onPick={(a) => pick(a.id)}
              onClose={() => setWheel(null)}
            />
          )
        }
      </BookBoard>
      <DemoButtons>
        {PHASES.map((p) => (
          <DemoButton key={p.id} on={state.phase === p.id} onClick={() => go(p.id)}>
            {p.name}
          </DemoButton>
        ))}
      </DemoButtons>
      <DemoLine>{said ?? phase.line}</DemoLine>
      <div className={styles.trailcam} role="group" aria-label="Trailcam">
        {TRAILCAM.map((c) => {
          const name = NIGHT_CREATURE_BY_ID[c.creatureId]?.name ?? c.creatureId;
          return (
            <button
              key={c.creatureId}
              type="button"
              className={styles.camShot}
              aria-label={`Open the trailcam: ${name}`}
              onClick={() => setCam(trailcamNight(c))}
            >
              <img src={ASSETS.nightEvent(c.creatureId)} alt="" draggable={false} />
              <span>{name}</span>
            </button>
          );
        })}
      </div>
      {cam && (
        <DemoWindow onBackdrop={() => setCam(null)}>
          <NightEventWindow state={cam.state} event={cam.event} onClose={() => setCam(null)} />
        </DemoWindow>
      )}
    </DemoColumn>
  );
}
