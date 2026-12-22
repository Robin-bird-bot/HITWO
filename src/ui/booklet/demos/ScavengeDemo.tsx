/**
 * Scavenge and Tend (81-booklet-second-edition.md, section 7, `scavenge`):
 * pick the nodes on Wyatt's tile, then OPEN THE SCAVENGE WINDOW opens the
 * real ScavengeWindow on them, over the booklet. Flip, then take. Afterwards
 * the line says what he kept, and AGAIN deals other cards. It follows
 * Settings' Scavenge reveal (the window reads it itself).
 */
import { useEffect, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { ASSETS } from '../../../config/assets';
import { ITEMS } from '../../../content';
import type { GameState, ResourceId } from '../../../engine';
import type { NodeKind } from '../../../engine/types';
import { useUiMode } from '../../app/uiMode';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { NODE_IMAGE, NODE_NAME } from '../../map/looks';
import { resourceName } from '../../scavenge/cardLook';
import { ScavengeWindow } from '../../scavenge/ScavengeWindow';
import { DemoColumn, DemoLine, DemoWindow } from './DemoParts';
import { SCAVENGE_NODES, scavengeGameWith } from './demoState';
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

const START: readonly NodeKind[] = ['forest', 'river'];

export function ScavengeDemo({ phone }: DemoProps) {
  const game = useDemoGame(() => scavengeGameWith(START));
  const { state } = game;
  const simple = useUiMode() === 'simple';
  const [nodes, setNodes] = useState(START);
  const [took, setTook] = useState(0);
  // The window stays a moment as the cards left over fall away (as in the game).
  const [leaving, setLeaving] = useState<GameState['scavenge'] | null>(null);
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => setLeaving(null), BALANCE.ui.overhaul.deal.leaveMs);
    return () => window.clearTimeout(t);
  }, [leaving]);

  const pick = (n: NodeKind) => {
    const next = nodes.includes(n)
      ? nodes.filter((x) => x !== n)
      : SCAVENGE_NODES.filter((x) => x === n || nodes.includes(x));
    // At least one stays on.
    if (!next.length) return;
    setNodes(next);
    game.start(scavengeGameWith(next, took));
    setTook(0);
  };
  const open = () => {
    setLeaving(null);
    // Each deal on a fresh tile: his pack never fills, and the cards are new ones.
    game.start(scavengeGameWith(nodes, took));
    game.dispatch({ type: 'scavenge', hikerId: 'wyatt' });
  };

  return (
    <DemoColumn phone={phone} scroll>
      <div className={styles.scavTile}>
        <div className={styles.scavWho}>
          <HikerPortrait
            hikerId="wyatt"
            view="face"
            aspect={1}
            art="list"
            small
            foil={null}
            style={{ width: phone ? 36 : 64, height: phone ? 36 : 64, borderRadius: 10 }}
          />
          <b>WYATT’S TILE</b>
        </div>
        <div className={styles.nodes} role="group" aria-label="Nodes on the tile">
          {SCAVENGE_NODES.map((n) => (
            <button
              key={n}
              type="button"
              className={styles.node}
              data-dark=""
              data-on={nodes.includes(n) || undefined}
              aria-pressed={nodes.includes(n)}
              onClick={() => pick(n)}
            >
              <img
                src={n === 'caps' ? ASSETS.icons.acornCaps : NODE_IMAGE[n]}
                alt=""
                draggable={false}
              />
              <span>{NODE_NAME[n]}</span>
            </button>
          ))}
        </div>
      </div>
      <button type="button" className={styles.bigButton} onClick={open}>
        {took ? 'AGAIN' : 'OPEN THE SCAVENGE WINDOW'}
      </button>
      <DemoLine>
        {took ? keptLine(state) : 'Scavenging draws cards from the tile’s nodes. You keep one.'}
      </DemoLine>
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
