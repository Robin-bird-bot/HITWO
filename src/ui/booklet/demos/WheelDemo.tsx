/**
 * The Action Wheel (78-the-booklet.md, section 6.1, `wheel`): Wyatt on a tile
 * with the real ActionWheel open, badges and all. DAY and NIGHT switch its
 * ring. A tap shows the button's line, its cost and a link to its page; it
 * doesn't do the action.
 */
import { useState, type CSSProperties } from 'react';
import { BOOK_PAGES } from '../../../content/booklet/pages';
import { hikerColor } from '../../../content/characters';
import { ActionWheel } from '../../game/ActionWheel';
import { costWords, wheelActions, type WheelAction } from '../../game/wheel';
import { HikerTokens } from '../../map/HikerTokens';
import { tileLook } from '../../map/looks';
import { lastRowOf, tileCenter } from '../../map/mapLayout';
import { MapTile } from '../../map/MapTile';
import book from '../Booklet.module.css';
import { pageColor } from '../bookPages';
import { Board, DemoButton, DemoButtons, DemoColumn, DemoLine } from './DemoParts';
import { demoHiker, workingGame } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import styles from './Demos.module.css';

const BOARD = { w: 560, h: 540 };
/** Wyatt's tile: the wheel's middle, under the bubble's room. */
const AT = { x: BOARD.w / 2, y: 300 };

/** Each button's page (section 6.1). */
const PAGE_OF: Record<string, string> = {
  move: 'movement',
  moveAll: 'movement',
  scavenge: 'scavenge-tend',
  tend: 'scavenge-tend',
  craft: 'crafting',
  abilities: 'traits',
  sleep: 'day-night',
  watch: 'day-night',
  fire: 'day-night',
};

export function WheelDemo({ phone, onLink }: DemoProps) {
  const game = useDemoGame(workingGame);
  const { state } = game;
  const wyatt = demoHiker(state, 'wyatt');
  const night = state.phase === 'night';
  const [picked, setPicked] = useState<WheelAction | null>(null);
  const tile = state.section.tiles[wyatt.tileId]!;
  const c = tileCenter(tile, lastRowOf(state.section));
  const page = picked ? BOOK_PAGES.find((p) => p.id === PAGE_OF[picked.id]) : undefined;

  const switchTo = (toNight: boolean) => {
    setPicked(null);
    game.dispatch({
      type: 'debug',
      op: { kind: 'skipToPhase', phase: toNight ? 'night' : 'morning' },
    });
  };

  return (
    <DemoColumn phone={phone}>
      <Board width={BOARD.w} height={BOARD.h} className={styles.map}>
        <div className={styles.moveBoard} data-night={night || undefined}>
          {/* The trail's own placing, moved so Wyatt's tile is the wheel's middle. */}
          <div className={styles.world} style={{ left: AT.x - c.x, top: AT.y - c.y }}>
            <MapTile
              tile={tile}
              at={c}
              look={tileLook(state.section, tile, wyatt.tileId)}
              currentColor={hikerColor(wyatt)}
            />
            <HikerTokens
              section={state.section}
              hikers={[wyatt]}
              selectedId="wyatt"
              onSelect={() => undefined}
              night={night}
            />
          </div>
          <ActionWheel
            key={state.phase}
            actions={wheelActions(state, wyatt)}
            at={AT}
            title={`${wyatt.name.toUpperCase()}’S TURN`}
            night={night}
            onPick={setPicked}
            onClose={() => undefined}
          />
        </div>
      </Board>
      <DemoLine>
        {picked ? (
          <>
            <b>
              {picked.label.toUpperCase()}
              {picked.cost ? ` · ${costWords(picked.cost)}` : ''}
            </b>{' '}
            {picked.text}{' '}
            {page && (
              <button
                type="button"
                className={book.link}
                style={{ '--to': pageColor(page.id) } as CSSProperties}
                onClick={() => onLink(page.id)}
              >
                {page.title}
              </button>
            )}
          </>
        ) : (
          'It shows what each button does. It doesn’t do it here.'
        )}
      </DemoLine>
      <DemoButtons>
        <DemoButton on={!night} onClick={() => switchTo(false)}>
          DAY
        </DemoButton>
        <DemoButton on={night} onClick={() => switchTo(true)}>
          NIGHT
        </DemoButton>
      </DemoButtons>
    </DemoColumn>
  );
}
