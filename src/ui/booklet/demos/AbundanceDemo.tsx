/**
 * Nodes and Abundance (81-booklet-second-edition.md, section 7, `abundance`):
 * the five nodes as the map shows them, big: a tap shows what each can deal.
 * Under them the top bar's real Abundance bar, to drag, with the level's name
 * and how many cards come up Empty there, from the engine's own chance.
 */
import { useRef, useState } from 'react';
import { ASSETS } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { RESOURCES } from '../../../content/resources';
import type { NodeKind } from '../../../engine/types';
import { boxOf, fromScreen } from '../../app/fromScreen';
import { NODE_IMAGE, NODE_NAME } from '../../map/looks';
import { AbundanceBar } from '../../panels/AbundanceBar';
import { abundanceLine } from './demoWords';
import { DemoButton, DemoButtons, DemoColumn, DemoLine, Stepper } from './DemoParts';
import { trailGame } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import styles from './Demos.module.css';

const A = BALANCE.abundance;
const NODES: readonly NodeKind[] = ['forest', 'river', 'wildlife', 'mountain', 'caps'];
const nodeImage = (n: NodeKind) => (n === 'caps' ? ASSETS.icons.acornCaps : NODE_IMAGE[n]);

export function AbundanceDemo({ phone }: DemoProps) {
  const game = useDemoGame(trailGame);
  const level = game.state.abundance;
  const [node, setNode] = useState<NodeKind>('forest');
  const track = useRef<HTMLDivElement>(null);
  const set = (to: number) =>
    game.dispatch({
      type: 'debug',
      op: { kind: 'setAbundance', abundance: Math.max(0, Math.min(A.max, to)) },
    });
  /** The level under the pointer. */
  const drag = (e: { clientX: number; clientY: number }) => {
    const box = boxOf(track.current);
    if (!box?.width) return;
    const p = fromScreen(e.clientX, e.clientY);
    set(Math.round(((p.x - box.left) / box.width) * A.max));
  };
  return (
    <DemoColumn phone={phone} scroll>
      <div className={styles.nodes} role="group" aria-label="Nodes">
        {NODES.map((n) => (
          <button
            key={n}
            type="button"
            className={styles.node}
            data-on={node === n || undefined}
            aria-pressed={node === n}
            onClick={() => setNode(n)}
          >
            <img src={nodeImage(n)} alt="" draggable={false} />
            <span>{NODE_NAME[n]}</span>
          </button>
        ))}
      </div>
      <div className={styles.gives} aria-live="polite">
        {node === 'caps' ? (
          <p>Acorn caps are likelier here.</p>
        ) : (
          RESOURCES.filter((r) => r.node === node).map((r) => (
            <span key={r.id} className={styles.give}>
              <img src={ASSETS.resources[r.id]} alt="" draggable={false} />
              {r.name}
            </span>
          ))
        )}
      </div>
      <div className={styles.abundance}>
        <div className={styles.abundanceBar}>
          <div className={styles.bigBar}>
            <AbundanceBar level={level} showNumber={false} />
            {/* The bar itself only shows; this is what you drag. */}
            <div
              ref={track}
              className={styles.dragBar}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                e.stopPropagation();
                drag(e);
              }}
              onPointerMove={(e) => e.buttons > 0 && drag(e)}
            />
          </div>
          <b className={styles.big}>{level}</b>
        </div>
        <Stepper
          name="Abundance"
          onStep={(d) => set(level + d)}
          canLess={level > 0}
          canMore={level < A.max}
        />
      </div>
      <DemoLine>{abundanceLine(level)}</DemoLine>
      <DemoButtons>
        <DemoButton onClick={() => set(level - 1)}>SCAVENGE (−1)</DemoButton>
        <DemoButton onClick={() => set(level + A.tend)}>TEND (+{A.tend})</DemoButton>
        <DemoButton onClick={() => set(level + A.nightRecovery)}>
          NIGHT (+{A.nightRecovery})
        </DemoButton>
        <DemoButton
          onClick={() => {
            game.reset();
            setNode('forest');
          }}
        >
          RESET
        </DemoButton>
      </DemoButtons>
    </DemoColumn>
  );
}
