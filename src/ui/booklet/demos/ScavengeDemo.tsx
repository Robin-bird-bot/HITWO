/**
 * Scavenge and Tend (78-the-booklet.md, section 6.1, `scavenge`): OPEN THE
 * SCAVENGE WINDOW opens the real ScavengeWindow for Wyatt on a tile with
 * Forest and River nodes, over the booklet. Flip, then take. Afterwards the
 * line says what he kept, and AGAIN opens it once more. It follows Settings'
 * Scavenge reveal (the window reads it itself).
 */
import { useEffect, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { ITEMS } from '../../../content';
import { resourceCount, resourceLimit, type GameState, type ResourceId } from '../../../engine';
import { useUiMode } from '../../app/uiMode';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { NODE_IMAGE, NODE_NAME } from '../../map/looks';
import { resourceName } from '../../scavenge/cardLook';
import { ScavengeWindow } from '../../scavenge/ScavengeWindow';
import { DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow } from './DemoParts';
import { demoHiker, scavengeGame } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import styles from './Demos.module.css';

/** "the Pine Cone", "2 Wood and the Moss", "3 caps". */
function keptWords(resources: readonly ResourceId[], caps = 0, items: readonly string[] = []) {
  const counts = new Map<ResourceId, number>();
  for (const r of resources) counts.set(r, (counts.get(r) ?? 0) + 1);
  const parts = [...counts].map(([r, n]) =>
    n === 1 ? `the ${resourceName(r)}` : `${n} ${resourceName(r)}`,
  );
  if (caps) parts.push(`${caps} cap${caps === 1 ? '' : 's'}`);
  for (const id of items) parts.push(`the ${ITEMS[id]?.name ?? id}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
}

/** What the last take gave, in a line. */
function keptLine(state: GameState): string | null {
  const event = state.log.findLast((e) => e.kind === 'scavenge');
  if (event?.kind !== 'scavenge') return null;
  const words = keptWords(event.resources, event.caps, event.items);
  return words ? `Wyatt kept ${words}.` : 'Wyatt’s pack had no room.';
}

export function ScavengeDemo({ phone }: DemoProps) {
  const game = useDemoGame(scavengeGame);
  const { state } = game;
  const simple = useUiMode() === 'simple';
  const [took, setTook] = useState(0);
  // The window stays a moment as the cards left over fall away (as in the game).
  const [leaving, setLeaving] = useState<GameState['scavenge'] | null>(null);
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => setLeaving(null), BALANCE.ui.overhaul.deal.leaveMs);
    return () => window.clearTimeout(t);
  }, [leaving]);
  const wyatt = demoHiker(state, 'wyatt');
  const tile = state.section.tiles[wyatt.tileId]!;

  const open = () => {
    setLeaving(null);
    // Ready to act again; a nearly full pack starts over.
    if (resourceLimit(state, wyatt) - resourceCount(wyatt) < 3) game.reset();
    game.dispatchAll([
      { type: 'debug', op: { kind: 'skipToPhase', phase: 'morning' } },
      { type: 'scavenge', hikerId: 'wyatt' },
    ]);
  };

  return (
    <DemoColumn phone={phone}>
      <div className={styles.scavTile}>
        <HikerPortrait
          hikerId="wyatt"
          view="face"
          aspect={1}
          art="list"
          foil={null}
          style={{ width: 84, height: 84, borderRadius: 12 }}
        />
        <div>
          <b>WYATT’S TILE</b>
          <div className={styles.scavNodes}>
            {tile.nodes.map((n, i) =>
              n.type === 'caps' ? null : (
                <span key={i} className={styles.scavNode}>
                  <img src={NODE_IMAGE[n.type]} alt="" width={34} height={34} />
                  {NODE_NAME[n.type]}
                </span>
              ),
            )}
          </div>
        </div>
      </div>
      <DemoLine>
        {took ? keptLine(state) : 'Scavenging draws cards from the tile’s nodes. You keep one.'}
      </DemoLine>
      <DemoButtons>
        <DemoButton main onClick={open}>
          {took ? 'AGAIN' : 'OPEN THE SCAVENGE WINDOW'}
        </DemoButton>
      </DemoButtons>
      {(state.scavenge || leaving) && (
        <DemoWindow>
          <ScavengeWindow
            state={state.scavenge || !leaving ? state : { ...state, scavenge: leaving }}
            leaving={!state.scavenge}
            simple={simple}
            onDispatch={game.dispatch}
            onFlip={(cards) => game.dispatch({ type: 'scavengeFlip', cards })}
            onCancel={() => game.dispatch({ type: 'scavengeCancel' })}
            onReroll={(card) => game.dispatch({ type: 'scavengeReroll', card })}
            onTake={(action) => {
              setLeaving(state.scavenge);
              game.dispatch(action);
              setTook((n) => n + 1);
            }}
          />
        </DemoWindow>
      )}
    </DemoColumn>
  );
}
