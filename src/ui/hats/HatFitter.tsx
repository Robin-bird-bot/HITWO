/**
 * #debug-hats, the Hat Fitter (55-medium-fixes-caps-and-the-shop.md, section
 * 17.3; hats.png): one portrait big with the picked hat on it, for fixing a
 * hat in the game itself.
 *
 * - `◀ ▶` step through the portraits that can wear hats; `HEAD` / `FACE`
 *   switch anchors (`HEAD` again moves to Boss & Gracie's second head); the
 *   three hats switch what's previewed.
 * - Drag the hat to move it, a corner to size it, the dot above to tilt it.
 * - `SAVE` keeps the anchors in local storage at once (they show everywhere);
 *   `COPY JSON` copies all of portraits.json with them, to paste and commit.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { HAT_BY_ID, HATS, type HatId } from '../../content/hats';
import { ROSTER } from '../../content/roster';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { Tri } from '../icons/Tri';
import { FITTER } from '../shop/cosmetics/hatWords';
import {
  allAnchors,
  portraitsJsonText,
  saveAnchors,
  dropSavedAnchors,
  hasSavedAnchors,
  SEED_ANCHORS,
  useHatAnchors,
  type Anchor,
  type HatAnchors,
} from './hatAnchors';
import { hatBox, hatSrc, pointedTilt, sizedWidth } from './hatFit';
import styles from './HatFitter.module.css';
import { HatLayer } from './HatLayer';
import { boxOf, fromScreen } from '../app/fromScreen';

/** Every hiker who can wear hats and has a portrait with anchors, in the roster's order. */
const FITTABLE = ROSTER.filter((h) => !h.variantOf && h.portrait && SEED_ANCHORS[h.portrait]).map(
  (h) => ({ id: h.id, name: h.name, file: h.portrait! }),
);

type Handle = 'move' | 'size' | 'tilt';

interface Drag {
  handle: Handle;
  x: number;
  y: number;
  start: Anchor;
}

const pct = (n: number) => `${n * 100}%`;
const fixed = (n: number, d: number) => n.toFixed(d);

export function HatFitter() {
  const [at, setAt] = useState(0);
  const [hatId, setHatId] = useState<HatId>('pirateHat');
  const [headHat, setHeadHat] = useState<HatId>('pirateHat');
  const [head, setHead] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, HatAnchors>>({});
  const [done, setDone] = useState<'save' | 'copy' | null>(null);
  /** COPY JSON's text, shown to copy by hand when the browser won't let it be copied. */
  const [json, setJson] = useState<string | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  const who = FITTABLE[at] ?? FITTABLE[0];
  const saved = useHatAnchors(who?.file);
  if (!who || !saved) return null;
  const draft = drafts[who.file] ?? saved;
  const hat = HAT_BY_ID.get(hatId) ?? HATS[0]!;
  const face = hat.slot === 'face';
  const headAt = Math.min(head, draft.head.length - 1);
  const anchor = face ? draft.eyes : draft.head[headAt]!;
  const box = hatBox(hat, anchor);

  const step = (by: number) => {
    setAt((i) => (i + by + FITTABLE.length) % FITTABLE.length);
    setHead(0);
  };
  const flash = (what: 'save' | 'copy') => {
    setDone(what);
    window.setTimeout(() => setDone(null), 1200);
  };
  const setAnchor = (a: Anchor) => {
    const next: HatAnchors = face
      ? { ...draft, eyes: a }
      : { ...draft, head: draft.head.map((h, i) => (i === headAt ? a : h)) };
    setDrafts((d) => ({ ...d, [who.file]: next }));
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const handle = (e.target as HTMLElement).dataset.handle as Handle | undefined;
    if (!handle) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { handle, ...fromScreen(e.clientX, e.clientY), start: anchor };
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const r = boxOf(frame.current);
    if (!d || !r?.width) return;
    const [x, y, w, tilt] = d.start;
    const p = fromScreen(e.clientX, e.clientY);
    if (d.handle === 'move') {
      setAnchor([x + (p.x - d.x) / r.width, y + (p.y - d.y) / r.height, w, tilt]);
      return;
    }
    const dx = p.x - (r.left + x * r.width);
    const dy = p.y - (r.top + y * r.height);
    if (d.handle === 'size') setAnchor([x, y, sizedWidth(hat, d.start, dx, dy, r.width), tilt]);
    else setAnchor([x, y, w, pointedTilt(dx, dy)]);
  };
  const onUp = () => {
    drag.current = null;
  };

  return (
    <main className={styles.fitter}>
      <header className={styles.bar}>
        <h1 className={styles.title}>Hat Fitter</h1>
        <div className={styles.group}>
          <button
            type="button"
            className={styles.button}
            aria-label={FITTER.prev}
            onClick={() => step(-1)}
          >
            <Tri dir="left" />
          </button>
          <span className={styles.who} data-fitter-who={who.id}>
            {who.name}
            <small>{who.file}.png</small>
          </span>
          <button
            type="button"
            className={styles.button}
            aria-label={FITTER.next}
            onClick={() => step(1)}
          >
            <Tri dir="right" />
          </button>
        </div>
        <div className={styles.group}>
          <button
            type="button"
            className={styles.button}
            data-on={!face || undefined}
            onClick={() => {
              if (!face) setHead((h) => (h + 1) % draft.head.length);
              setHatId(headHat);
            }}
          >
            {FITTER.head}
            {draft.head.length > 1 && !face ? ` ${headAt + 1}` : ''}
          </button>
          <button
            type="button"
            className={styles.button}
            data-on={face || undefined}
            onClick={() => setHatId('sunglasses')}
          >
            {FITTER.face}
          </button>
        </div>
        <div className={styles.group}>
          {HATS.map((h) => (
            <button
              key={h.id}
              type="button"
              className={styles.hatPick}
              data-on={h.id === hatId || undefined}
              aria-label={h.name}
              title={h.name}
              onClick={() => {
                setHatId(h.id);
                if (h.slot === 'head') setHeadHat(h.id);
              }}
            >
              <img src={hatSrc(h)} alt="" draggable={false} />
            </button>
          ))}
        </div>
        <div className={styles.group}>
          <button
            type="button"
            className={styles.button}
            data-done={done === 'save' || undefined}
            onClick={() => {
              saveAnchors(who.file, draft);
              setDrafts((d) => {
                const rest = { ...d };
                delete rest[who.file];
                return rest;
              });
              flash('save');
            }}
          >
            {FITTER.save}
          </button>
          {hasSavedAnchors(who.file) && (
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                dropSavedAnchors(who.file);
                setDrafts((d) => {
                  const rest = { ...d };
                  delete rest[who.file];
                  return rest;
                });
              }}
            >
              {FITTER.reset}
            </button>
          )}
          <button
            type="button"
            className={styles.button}
            data-done={done === 'copy' || undefined}
            onClick={() => {
              const text = portraitsJsonText({ ...allAnchors(), [who.file]: draft });
              const copied = navigator.clipboard?.writeText(text);
              if (!copied) setJson(text);
              else
                void copied.then(
                  () => flash('copy'),
                  () => setJson(text),
                );
            }}
          >
            {FITTER.copy}
          </button>
        </div>
      </header>

      <p className={styles.hint}>{FITTER.hint}</p>

      <div className={styles.room}>
        <div
          ref={frame}
          className={styles.frame}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <HikerPortrait hikerId={who.id} view="window" className={styles.picture} />
          <HatLayer
            hikerId={who.id}
            worn={face ? { face: hat.id } : { head: hat.id }}
            anchors={draft}
            className={styles.hats}
          />
          <span
            className={styles.line}
            data-slot={hat.slot}
            style={{
              left: pct(anchor[0] - anchor[2] / 2),
              top: pct(anchor[1]),
              width: pct(anchor[2]),
              transform: anchor[3] ? `rotate(${anchor[3]}deg)` : undefined,
            }}
          />
          <span
            className={styles.edit}
            data-handle="move"
            style={{
              left: pct(box.left),
              top: pct(box.top),
              width: pct(box.width),
              height: pct(box.height),
              transform: box.tilt ? `rotate(${box.tilt}deg)` : undefined,
              transformOrigin: `50% ${pct(box.origin)}`,
            }}
          >
            <i className={styles.corner} data-handle="size" data-at="tl" />
            <i className={styles.corner} data-handle="size" data-at="tr" />
            <i className={styles.corner} data-handle="size" data-at="bl" />
            <i className={styles.corner} data-handle="size" data-at="br" />
            <i className={styles.stalk} />
            <i className={styles.dot} data-handle="tilt" />
          </span>
        </div>
        <p className={styles.numbers} data-fitter-anchor="">
          x {fixed(anchor[0], 3)} · y {fixed(anchor[1], 3)} · w {fixed(anchor[2], 3)} ·{' '}
          {fixed(anchor[3], 1)}°
        </p>
        {json && (
          <textarea
            className={styles.json}
            readOnly
            value={json}
            onFocus={(e) => e.currentTarget.select()}
          />
        )}
      </div>
    </main>
  );
}
