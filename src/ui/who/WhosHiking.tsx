/**
 * Who's Hiking? (46-menu-and-trail-passes.md, section 2): the first screen,
 * every launch. The trail passes on this computer over the darker hiker
 * select paint, a New Pass card, and the bottom buttons for a save code and
 * for managing passes.
 *
 * Picking a pass stamps it CHECKED IN ✓ HIKE!, it flies off up and to the
 * right, the others drop away, and the App's white flash takes over.
 * Reduced motion: the cards are simply there, and the pick shows the ink
 * mark only.
 */
import { useEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import { favoriteHikerIds } from '../../content/hikerLocks';
import { freeColor, nextNo, type PassInput, type TrailPass } from '../../store/passes';
import { deviceLine, useIsPhone } from '../app/device';
import { passStore, usePasses } from '../app/gameStore';
import { useReducedMotion } from '../app/useReducedMotion';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import { ManagePasses } from './ManagePasses';
import { inkDate, passHex } from './passWords';
import { SaveCodeWindow } from './SaveCodeWindow';
import { NewPassCard, PassForm, TrailPassCard } from './TrailPassCard';
import { clock } from './clock';
import { dealInAt, launchAt, pickAt, pickSounds, tiltOf, type Move } from './whoTimeline';
import styles from './WhosHiking.module.css';

const W = BALANCE.ui.who;
/** The launch's last motion ends by then (s). */
const LAUNCH_END = W.launch.bottom[0] + W.launch.bottom[1] + 0.1;

interface WhosHikingProps {
  /** Fade up from black (at launch); not when coming back from the menu. */
  fadeIn: boolean;
  /** A pass is picked: the App starts the white flash from this moment. */
  onPicked(passId: string, t0: number): void;
  /**
   * Pass and play's player 2 (72-pass-and-play.md, section 1.2): player 1's
   * pass is left out, a new pass isn't picked for the device, and BACK
   * returns to the menu.
   */
  player2?: { p1: TrailPass; onBack(): void };
}

type Item = { kind: 'pass'; pass: TrailPass } | { kind: 'new' };
const keyOf = (it: Item) => (it.kind === 'pass' ? it.pass.id : 'new');

const transformOf = (m: Move) =>
  `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px) rotate(${m.r.toFixed(2)}deg) scale(${m.s.toFixed(4)})`;

export function WhosHiking({ fadeIn, onPicked, player2 }: WhosHikingProps) {
  const reduced = useReducedMotion();
  // Phone mode: the passes are on this phone (60, section 12).
  const phone = useIsPhone();
  const { list, broken, waiting } = usePasses();
  const passes = player2 ? list.passes.filter((p) => p.id !== player2.p1.id) : list.passes;
  const [now] = useState(() => new Date());
  const [form, setForm] = useState(passes.length === 0);
  const [win, setWin] = useState<'code' | 'manage' | null>(null);
  const [toast, setToast] = useState(0);
  const [picked, setPicked] = useState<{ id: string; t0: number } | null>(null);
  const [dealing, setDealing] = useState<{ id: string; t0: number } | null>(null);
  const [page, setPage] = useState(0);

  const items: Item[] = [
    ...passes.map((pass) => ({ kind: 'pass' as const, pass })),
    ...(list.passes.length < W.maxPasses ? [{ kind: 'new' as const }] : []),
  ];
  const small = passes.length > W.fullRow;
  const shown = small ? W.smallShown : items.length;
  const first = Math.max(0, Math.min(page, items.length - shown));
  const visible = items.slice(first, first + shown);

  const refs = useRef(new Map<string, HTMLDivElement>());
  const stampRef = useRef<SVGSVGElement>(null);
  const inkRefs = useRef(new Map<string, HTMLDivElement>());
  const bannerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const blackRef = useRef<HTMLDivElement>(null);
  const [launchT0] = useState(clock);

  // The frame loop: the launch, the pick and a pass dealing in, written
  // straight to the elements so React stays out of each frame.
  const live = useRef({ visible, picked, dealing, reduced, fadeIn });
  useEffect(() => {
    live.current = { visible, picked, dealing, reduced, fadeIn };
  });
  useEffect(() => {
    let frame = 0;
    const played = new Set<string>();
    const once = (key: string, id: string) => {
      if (played.has(key)) return;
      played.add(key);
      sfx(id);
    };
    const tick = () => {
      const { visible: vis, picked: pk, dealing: dl, reduced: rm, fadeIn: fi } = live.current;
      const t = clock();
      const lt = (t - launchT0) / 1000;
      const L = launchAt(lt, { count: vis.length, reduced: rm, fadeIn: fi });
      L.deals.forEach((at, i) => lt >= at && lt < at + 0.5 && once(`deal${i}`, 'card.deal'));
      const pt = pk ? (t - pk.t0) / 1000 : -1;
      const P = pk ? pickAt(pt, { others: vis.length - 1, reduced: rm }) : null;
      if (P) for (const s of pickSounds(rm)) if (pt >= s.at) once(`pick${s.id}`, s.id);
      let other = 0;
      vis.forEach((it, i) => {
        const el = refs.current.get(keyOf(it));
        if (!el) return;
        let m = L.cards[i] ?? { x: 0, y: 0, r: 0, s: 1 };
        const key = keyOf(it);
        if (dl?.id === key) {
          const d = dealInAt((t - dl.t0) / 1000, rm);
          m = { ...m, y: m.y + d.y };
        }
        if (P) {
          const add = key === pk?.id ? P.picked : P.others[other++];
          if (add) m = { x: m.x + add.x, y: m.y + add.y, r: m.r + add.r, s: m.s * add.s };
        }
        el.style.transform = transformOf(m);
      });
      if (bannerRef.current) {
        bannerRef.current.style.transform = `translate(-50%, ${(L.bannerY + (P?.bannerY ?? 0)).toFixed(1)}px)`;
      }
      if (bottomRef.current) {
        bottomRef.current.style.transform = `translateY(${(L.bottomY + (P?.bottomY ?? 0)).toFixed(1)}px)`;
      }
      if (blackRef.current) blackRef.current.style.opacity = L.black.toFixed(3);
      const ink = pk ? inkRefs.current.get(pk.id) : null;
      if (ink && P) {
        ink.style.opacity = String(P.ink.opacity);
        ink.style.transform = `rotate(-16deg) scale(${P.ink.scale.toFixed(3)})`;
      }
      if (stampRef.current) {
        stampRef.current.style.opacity = P?.stamp.show ? '1' : '0';
        stampRef.current.style.transform = `translateY(${(P?.stamp.y ?? -760).toFixed(1)}px)`;
      }
      const dealingOn = dl && (t - dl.t0) / 1000 < W.dealIn + 0.1;
      if (lt < LAUNCH_END || pk || dealingOn) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [launchT0, picked, dealing]);

  const pick = (id: string) => {
    if (picked) return;
    sfx('ui.click');
    const t0 = clock();
    setPicked({ id, t0 });
    onPicked(id, t0);
  };

  const make = (input: PassInput) => {
    const made = passStore.make(input, { activate: !player2 });
    if (!made.ok) return;
    setForm(false);
    // Its card takes the New Pass card's place, and goes straight into the stamp.
    const at = made.list.passes.findIndex((p) => p.id === made.pass.id);
    if (small || made.list.passes.length > W.fullRow) setPage(Math.max(0, at - W.smallShown + 2));
    pick(made.pass.id);
  };

  // ← and → move between the cards; Enter or Space picks.
  const rowRef = useRef<HTMLDivElement>(null);
  const moveFocus = (dir: 1 | -1) => {
    const slots = [...(rowRef.current?.querySelectorAll<HTMLElement>('[data-slot]') ?? [])];
    const at = slots.findIndex((s) => s === document.activeElement);
    const next = at + dir;
    if (next < 0 && first > 0) setPage(first - 1);
    else if (next >= slots.length && first + shown < items.length) setPage(first + 1);
    slots[Math.max(0, Math.min(slots.length - 1, next))]?.focus();
  };

  const startInput = (): PassInput => {
    const ids = favoriteHikerIds();
    return {
      name: '',
      color: freeColor(list),
      favorite: ids[Math.floor(Math.random() * ids.length)] ?? 'finn',
    };
  };
  const [formStart, setFormStart] = useState(startInput);

  return (
    <main className={styles.screen} aria-label="Who’s Hiking?" data-wide-dim={win ? '' : undefined}>
      <div ref={bannerRef} className={`${parch.parch} ${styles.banner}`}>
        <div className={`${parch.pix} ${styles.k}`}>
          {player2 ? 'PASS AND PLAY' : deviceLine('ON THIS COMPUTER', phone, 'ON THIS PHONE')}
        </div>
        <h1>{player2 ? 'Player 2, Who’s Hiking?' : 'Who’s Hiking?'}</h1>
        {player2 && <p className={styles.p2line}>{player2.p1.name} is player 1.</p>}
      </div>
      {broken && (
        <p className={styles.broken} role="status">
          {deviceLine(
            'Your passes couldn’t be read. Their hikes are still on this computer.',
            phone,
            'Your passes couldn’t be read. Their hikes are still on this phone.',
          )}
        </p>
      )}

      <div
        ref={rowRef}
        className={styles.row}
        data-small={small || undefined}
        onKeyDown={(e) => {
          if (e.target instanceof HTMLInputElement) return;
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            moveFocus(e.key === 'ArrowRight' ? 1 : -1);
          }
        }}
      >
        {visible.map((it, i) => {
          const key = keyOf(it);
          const tilt = { '--tilt': `${tiltOf(first + i)}deg` } as CSSProperties;
          if (it.kind === 'new' && form) {
            return (
              <div
                key={key}
                ref={(el) => void (el ? refs.current.set(key, el) : refs.current.delete(key))}
                className={styles.slot}
              >
                <div className={styles.lift} style={{ ...tilt, '--tilt': '0deg' } as CSSProperties}>
                  <PassForm
                    start={formStart}
                    no={nextNo(list)}
                    note={
                      waiting && !player2
                        ? 'Your hike in progress will go in this pass’s Slot 1.'
                        : null
                    }
                    goLabel="Make my pass"
                    onGo={make}
                    onCancel={() => {
                      setForm(false);
                      setFormStart(startInput());
                    }}
                  />
                </div>
              </div>
            );
          }
          const isPass = it.kind === 'pass';
          const label = isPass ? `${it.pass.name}’s pass` : 'New Pass: fill it out';
          return (
            <div
              key={key}
              ref={(el) => void (el ? refs.current.set(key, el) : refs.current.delete(key))}
              className={`${styles.slot} ${styles.pickable}`}
              data-slot=""
              data-picked={picked?.id === key || undefined}
              data-on={picked?.id === key || undefined}
              role="button"
              tabIndex={0}
              aria-label={label}
              // The pass plays its own sounds: card.hover, then ui.click.
              data-sound="none"
              style={isPass ? ({ '--c': passHex(it.pass) } as CSSProperties) : undefined}
              onPointerEnter={(e) => e.pointerType === 'mouse' && !picked && sfx('card.hover')}
              onClick={() => (isPass ? pick(it.pass.id) : setForm(true))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                if (isPass) pick(it.pass.id);
                else setForm(true);
              }}
            >
              <div className={styles.lift} style={tilt}>
                {isPass ? (
                  <TrailPassCard
                    pass={it.pass}
                    now={now}
                    inkDate={inkDate(now)}
                    inkRef={(el) =>
                      void (el ? inkRefs.current.set(key, el) : inkRefs.current.delete(key))
                    }
                  />
                ) : (
                  <NewPassCard no={nextNo(list)} />
                )}
              </div>
              {picked?.id === key && !reduced && <StampTool svgRef={stampRef} />}
            </div>
          );
        })}
      </div>

      {items.length > shown && (
        <>
          <button
            type="button"
            className={`${parch.btn} ${styles.arrow}`}
            data-side="left"
            aria-label="Earlier passes"
            disabled={first === 0}
            onClick={() => setPage(first - 1)}
          >
            <Tri dir="left" />
          </button>
          <button
            type="button"
            className={`${parch.btn} ${styles.arrow}`}
            data-side="right"
            aria-label="More passes"
            disabled={first + shown >= items.length}
            onClick={() => setPage(first + 1)}
          >
            <Tri dir="right" />
          </button>
        </>
      )}

      <div ref={bottomRef} className={styles.bottom}>
        {player2 && (
          <button type="button" className={parch.btn} onClick={player2.onBack}>
            <Tri dir="left" /> Back
          </button>
        )}
        <button type="button" className={parch.btn} onClick={() => setWin('code')}>
          Enter a save code
        </button>
        {passes.length > 0 && !player2 && (
          <button type="button" className={parch.btn} onClick={() => setWin('manage')}>
            Manage passes
          </button>
        )}
      </div>

      {win === 'code' && (
        <SaveCodeWindow
          onClose={() => setWin(null)}
          onAdded={(pass) => {
            setWin(null);
            const at = [...passes, pass].findIndex((p) => p.id === pass.id);
            if (passes.length + 1 > W.fullRow) setPage(Math.max(0, at - W.smallShown + 2));
            setDealing({ id: pass.id, t0: clock() });
            sfx('card.deal');
            // It's focused, not picked.
            window.setTimeout(() => refs.current.get(pass.id)?.focus(), 0);
          }}
        />
      )}
      {win === 'manage' && (
        <ManagePasses onClose={() => setWin(null)} onCopied={() => setToast((n) => n + 1)} />
      )}
      {toast > 0 && (
        <p key={toast} className={`${parch.pix} ${parch.toast}`} role="status">
          Save code copied.
        </p>
      )}

      {picked && <div className={styles.block} />}
      {fadeIn &&
        !reduced &&
        createPortal(<div ref={blackRef} className={styles.black} />, document.body)}
    </main>
  );
}

/** The rubber stamp (the prototype's SVG): a wooden knob and handle, a tan block, a dark red rubber. */
function StampTool({ svgRef }: { svgRef: Ref<SVGSVGElement> }) {
  return (
    <svg ref={svgRef} className={styles.stamp} viewBox="0 0 230 330" aria-hidden="true">
      <defs>
        <linearGradient id="who-stamp-wood" x1="0" x2="1">
          <stop offset="0" stopColor="#6B4024" />
          <stop offset=".5" stopColor="#A8693C" />
          <stop offset="1" stopColor="#5A3520" />
        </linearGradient>
      </defs>
      <ellipse
        cx="115"
        cy="58"
        rx="58"
        ry="50"
        fill="url(#who-stamp-wood)"
        stroke="#2B2520"
        strokeWidth="4"
      />
      <rect
        x="92"
        y="96"
        width="46"
        height="120"
        fill="url(#who-stamp-wood)"
        stroke="#2B2520"
        strokeWidth="4"
      />
      <rect
        x="22"
        y="212"
        width="186"
        height="64"
        rx="8"
        fill="#C9B79A"
        stroke="#2B2520"
        strokeWidth="4"
      />
      <rect
        x="30"
        y="274"
        width="170"
        height="30"
        rx="4"
        fill="#8E2E22"
        stroke="#2B2520"
        strokeWidth="4"
      />
    </svg>
  );
}
