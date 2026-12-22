/**
 * The Action Wheel (78-the-booklet.md, section 6.1, and 81, section 7,
 * `wheel`): Wyatt on the booklet's trail with the real ActionWheel open,
 * badges and all. DAY and NIGHT switch its ring. A tap shows the button's
 * line, its cost and a link to its page; it doesn't do the action.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { BOOK_PAGES } from '../../../content/booklet/pages';
import { costWords, wheelActions, type WheelAction } from '../../game/wheel';
import book from '../Booklet.module.css';
import { pageColor } from '../bookPages';
import { BookBoard, type BookView } from './BookBoard';
import { BookWheel } from './BookWheel';
import { DemoButton, DemoButtons, DemoColumn, DemoLine } from './DemoParts';
import { demoHiker, trailGameAt } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';

/** Wyatt on the fork's left tile, a little below the board's middle: the wheel's bubble goes over it. */
const TILE = 't-a';
const VIEW: BookView = { zoom: 0.8, tile: TILE, dy: -48 };
const wheelGame = () => trailGameAt(TILE);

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
  const game = useDemoGame(wheelGame);
  const { state } = game;
  const wyatt = demoHiker(state, 'wyatt');
  const night = state.phase === 'night';
  const [picked, setPicked] = useState<WheelAction | null>(null);
  const actions = useMemo(() => wheelActions(state, demoHiker(state, 'wyatt')), [state]);
  const page = picked ? BOOK_PAGES.find((p) => p.id === PAGE_OF[picked.id]) : undefined;

  const switchTo = (toNight: boolean) => {
    setPicked(null);
    game.dispatch({
      type: 'debug',
      op: { kind: 'skipToPhase', phase: toNight ? 'night' : 'morning' },
    });
  };

  return (
    <DemoColumn phone={phone} side>
      <BookBoard state={state} hikers={[wyatt]} selectedId="wyatt" view={VIEW}>
        {(map) => (
          <BookWheel
            key={state.phase}
            actions={actions}
            at={map.at(wyatt.tileId)}
            title={`${wyatt.name.toUpperCase()}’S TURN`}
            night={night}
            onPick={setPicked}
            onClose={() => undefined}
          />
        )}
      </BookBoard>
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
