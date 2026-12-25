/**
 * The Trailhead's clearing on the screen (87-online-co-op.md, section 2.3):
 * the picture, 320 x 240 scaled up in whole blocks, and the words over it.
 * The words are the page's own text, moved along with what they belong to
 * each frame, so they stay sharp at any size.
 */
import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ASSETS } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { ITEMS } from '../../../content/items';
import { ARCH, BOARD, BOBBER, CLEARING, GOALS, SPOTS } from '../../../content/trailheadMap';
import type { Camp, CampHiker } from '../../../net/campRoom';
import { archCount, underArch, type Point } from '../../../net/trailhead';
import { boxOf, fromScreen } from '../../app/fromScreen';
import { lighter } from '../../app/device';
import { useReducedMotion } from '../../app/useReducedMotion';
import { paintCamp } from './paint';
import {
  atTheArch,
  bubbleFor,
  CAMP_WORDS as W,
  hintFor,
  phoneHint,
  startingIn,
} from './trailheadWords';
import styles from './Trailhead.module.css';

const T = BALANCE.online.trailhead;

/** Every word on the picture, and where it goes now. */
interface Placed {
  el: HTMLElement;
  at: () => Point;
}
const Words = createContext<Set<Placed> | null>(null);

/** Words that follow a place in the clearing. */
function Tag({
  at,
  kind,
  faded = false,
  children,
}: {
  at: () => Point;
  kind: string;
  /** Someone's standing behind it. */
  faded?: boolean;
  children: ReactNode;
}) {
  const all = useContext(Words);
  const el = useRef<HTMLSpanElement>(null);
  const live = useRef(at);
  useLayoutEffect(() => {
    live.current = at;
  });
  useLayoutEffect(() => {
    if (!all || !el.current) return;
    const mine: Placed = { el: el.current, at: () => live.current() };
    all.add(mine);
    return () => {
      all.delete(mine);
    };
  }, [all]);
  const p = at();
  return (
    <span
      ref={el}
      className={styles.tag}
      data-kind={kind}
      data-faded={faded || undefined}
      // Until the first frame places it (and where nothing runs: tests).
      style={{ left: `${(p.x / CLEARING.w) * 100}%`, top: `${(p.y / CLEARING.h) * 100}%` }}
    >
      {children}
    </span>
  );
}

export interface SceneProps {
  camp: Camp;
  seat: number;
  host: boolean;
  /** Each player's name and color, by seat. */
  names: readonly string[];
  colors: readonly string[];
  /** The label under the board. */
  board: readonly string[];
  /** The top line's news. */
  toast: string | null;
  phone: boolean;
  /** Something full-screen is over it: nothing is drawn. */
  covered: boolean;
  children?: ReactNode;
}

export function Scene({
  camp,
  seat,
  host,
  names,
  colors,
  board,
  toast,
  phone,
  covered,
  children,
}: SceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [words] = useState(() => new Set<Placed>());
  const still = useReducedMotion();
  const look = useRef({ colors, still });
  useEffect(() => {
    look.current = { colors, still };
  });

  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c || covered) return;
    let raf = 0;
    let last = 0;
    // A phone draws it at half the speed: the walking is the same.
    const every = lighter() ? 1000 / 31 : 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < every) return;
      last = now;
      camp.step();
      paintCamp(c, camp, look.current);
      for (const w of words) {
        const p = w.at();
        w.el.style.left = `${(p.x / CLEARING.w) * 100}%`;
        w.el.style.top = `${(p.y / CLEARING.h) * 100}%`;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [camp, words, covered]);

  const t = camp.time();
  const me = camp.hikers[seat];
  const fresh = (o: { at: number } | null, sec: number): boolean => !!o && t - o.at < sec;
  const out = (h: CampHiker) => h.here && !h.doing.tent;
  const name = (i: number) => names[i] ?? '';
  const wait = camp.hikers.filter((h) => out(h) && underArch(h)).length;
  const holding = me?.doing.roast;
  const near = camp.window || !me ? null : camp.near;
  const hint = holding
    ? W.letGo
    : near &&
      hintFor(near, {
        host,
        sitting: me?.doing.sit !== undefined,
        line: camp.line,
        left: (id) => camp.left[SPOTS.findIndex((s) => s.id === id)] ?? 0,
        name,
      });
  const top =
    camp.waited > 0
      ? startingIn(archCount(camp.waited))
      : wait && names.length > 1
        ? atTheArch(wait, names.length)
        : null;

  return (
    <div
      className={styles.scene}
      data-window={camp.window ?? undefined}
      onPointerDown={(e) => {
        if (e.target !== canvas.current) return;
        const box = boxOf(canvas.current);
        if (!box) return;
        const p = fromScreen(e.clientX, e.clientY);
        camp.walkTo({
          x: ((p.x - box.left) / box.width) * CLEARING.w,
          y: ((p.y - box.top) / box.height) * CLEARING.h,
        });
      }}
    >
      <canvas ref={canvas} width={CLEARING.w} height={CLEARING.h} data-trailhead="" />
      <Words.Provider value={words}>
        <div className={styles.words}>
          <Tag kind="sign" at={() => ({ x: ARCH.x, y: ARCH.y - 26 })}>
            {W.sign}
          </Tag>
          <Tag kind="sign" at={() => ({ x: BOARD.x, y: BOARD.y - BOARD.h / 2 - 7 })}>
            {W.board}
          </Tag>
          <Tag
            kind="board"
            faded={camp.behindBoard}
            at={() => ({ x: BOARD.x, y: BOARD.y + BOARD.h / 2 + 22 })}
          >
            {board.map((line) => (
              <i key={line}>
                {line.split(' · ').map((part, i, all) => (
                  <Fragment key={i}>
                    <b>{i < all.length - 1 ? `${part} ·` : part}</b>{' '}
                  </Fragment>
                ))}
              </i>
            ))}
          </Tag>
          {camp.hikers.filter(out).map((h) => (
            <Tag key={`name${h.seat}`} kind="name" at={() => ({ x: h.x, y: h.y - 18 })}>
              {name(h.seat)}
            </Tag>
          ))}
          {camp.hikers.filter(out).map((h) => {
            const words = fresh(h.bubble, T.saySec) && bubbleFor(h.bubble!.what, name);
            return (
              words && (
                <Tag key={`say${h.seat}`} kind="bubble" at={() => ({ x: h.x, y: h.y - 31 })}>
                  {words}
                </Tag>
              )
            );
          })}
          {camp.hikers.filter(out).map(
            (h) =>
              fresh(h.find, T.findSec) && (
                <Tag
                  key={`find${h.seat}`}
                  kind="find"
                  at={() => ({
                    x: h.x + 14,
                    y: h.y - 30 - (camp.time() - (h.find?.at ?? 0)) * 14,
                  })}
                >
                  <img src={ASSETS.resourceTrim(h.find!.what.res)} alt="" draggable={false} />
                  {`+${h.find!.what.n}`}
                </Tag>
              ),
          )}
          {camp.hikers.filter(out).map((h) => {
            const item = fresh(h.item, T.showSec) ? ITEMS[h.item!.what] : undefined;
            return (
              item && (
                <Tag key={`item${h.seat}`} kind="item" at={() => ({ x: h.x, y: h.y - 44 })}>
                  <img src={ASSETS.itemArt(item.art ?? item.id)} alt={item.name} />
                </Tag>
              )
            );
          })}
          {camp.hikers.some((h) => out(h) && h.doing.fish === 'bite') && (
            <Tag kind="bang" at={() => ({ x: BOBBER.x, y: BOBBER.y - 10 })}>
              {W.bang}
            </Tag>
          )}
          {fresh(camp.goal, T.goalShowSec) && GOALS[camp.goal!.what] && (
            <Tag
              kind="bubble"
              at={() => {
                const g = GOALS[camp.goal?.what ?? 0]!;
                return { x: g.x + g.dir * 14, y: g.y + g.h / 2 };
              }}
            >
              {W.goal}
            </Tag>
          )}
          {hint && me && (
            <Tag kind="hint" at={() => ({ x: me.x, y: me.y + 13 })}>
              {phone ? phoneHint(hint) : hint}
            </Tag>
          )}
        </div>
      </Words.Provider>
      <div className={styles.toasts} role="status" data-high={camp.window ? '' : undefined}>
        {top && <span>{top}</span>}
        {toast && <span>{toast}</span>}
      </div>
      {children}
    </div>
  );
}
