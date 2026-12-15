/**
 * Opening a pack from the machine's tray, over the Trading Post (55-medium-
 * fixes-caps-and-the-shop.md, section 14; mock-ups `pack-rip.png`,
 * `pack-reveal.png`, `box-open.png`). The Trading Post's background shows
 * through, dimmed [0.55].
 *
 * - **A pack** is ripped, its cards turned, and one (the Mini Pack: both)
 *   kept (`PackRip`).
 * - **A Booster Set or Box** first shows its packs side by side, each its own
 *   kind (picked now, once). OPEN rips one; after its hiker is chosen it comes
 *   back here, dimmed with who was kept. Leaving keeps the rest in the tray.
 * - **Nothing is lost:** closed halfway (Esc), a pack stays in the tray with
 *   the cards it drew, and so do a bundle's unopened packs.
 * - **Lighter effects** (63-phone-patch.md, section 3): a bundle's packs
 *   float without filters (a gradient glow and an ellipse shadow), and an
 *   opened one holds still.
 * - **No blank moments** (63, section 8): it fades in, and a pack shows the
 *   loading mark if the cards' art is still loading [0.4 s] after the rip.
 * - **The crash guard** (68-hike-lag-and-crashes.md, section 5): the busy
 *   marker is kept while it's up. If an opening closed the game last time,
 *   the next one uses its Lighter form, with the "picked up here" note for a
 *   few seconds.
 */
import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import { PACKS, type PackId } from '../../../content/packs';
import type { KeptPack } from '../../../store/packOpening';
import type { TrailPass, UnopenedPack } from '../../../store/passes';
import { lighter } from '../../app/device';
import { busyGuard, recoveredIn, useBusy } from '../../app/busyMarker';
import { PickedUpNote } from '../../app/PickedUpNote';
import { passStore } from '../../app/gameStore';
import { useReducedMotion } from '../../app/useReducedMotion';
import { FADE_IN, fadeStyle } from '../../loading/fade';
import { useCoverBackground } from '../../select/background/cover';
import { PackFront } from '../packs/PackArt';
import { BACK_TO_SHOP, bundleLine, hikerName, LEAVE, OPEN, OPENED, youKept } from './openingWords';
import styles from './PackOpening.module.css';
import { PackLight, PackRip, type RipStage } from './PackRip';

/** How far along a pack is, for the Trading Post (the wallet comes back for the end). */
export type OpeningPhase = RipStage;

export function PackOpening({
  pass,
  index,
  onPhase,
  onClose,
}: {
  pass: TrailPass;
  /** The pack's place in the tray (`pass.unopened`). */
  index: number;
  onPhase(p: OpeningPhase): void;
  onClose(): void;
}) {
  // What was in the tray at this place when it opened: the tray shifts once a pack leaves it.
  const [first] = useState<UnopenedPack | undefined>(() => pass.unopened[index]);
  // The Trading Post's rays hold one still frame behind it (63-phone-patch.md, section 2).
  useCoverBackground(!!first);
  const bundle = !!first && !!PACKS[first.pack].bundle;
  /** A bundle's pack being opened: its place in `inside` (or `ripped`, the one ripped before), and which. */
  const [open, setOpen] = useState<{ inner: number | 'ripped'; pack: PackId } | null>(null);
  /** A bundle as it was after its last keep (it leaves the tray once all are opened). */
  const [after, setAfter] = useState<UnopenedPack | null>(null);
  // The crash guard: an opening closed the game last time, so this one is Lighter.
  const [pickedUp] = useState(() => !!recoveredIn(busyGuard.recovered(), ['pack'], null));
  useBusy('pack', !!first, { finishes: true });

  useEffect(() => {
    if (bundle) passStore.openBundle(pass.id, index);
    // Once, as it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!first) return null;
  const note = pickedUp && <PickedUpNote timed className={styles.pickedUp} />;
  if (!bundle)
    return (
      <Fragment>
        <PackRip
          passId={pass.id}
          index={index}
          pack={first.pack}
          inBundle={false}
          forceLighter={pickedUp}
          onStage={onPhase}
          onBack={onClose}
          onClose={onClose}
        />
        {note}
      </Fragment>
    );

  const live = pass.unopened[index];
  const entry = after && !after.inside?.length ? after : live?.pack === first.pack ? live : after;
  if (!entry) return null;

  if (open)
    return (
      <Fragment>
        <PackRip
          passId={pass.id}
          index={index}
          inner={open.inner === 'ripped' ? undefined : open.inner}
          pack={open.pack}
          inBundle
          forceLighter={pickedUp}
          onStage={onPhase}
          onBack={(kept: KeptPack | null) => {
            if (kept?.bundle) setAfter(kept.bundle);
            setOpen(null);
            onPhase('pack');
          }}
          onClose={onClose}
        />
        {note}
      </Fragment>
    );
  return (
    <Fragment>
      <BundleView
        entry={entry}
        forceLighter={pickedUp}
        onOpen={(inner, pack) => setOpen({ inner, pack })}
        onClose={onClose}
      />
      {note}
    </Fragment>
  );
}

/** A Booster Set or Box, open: its packs side by side, floating (14, `box-open.png`). */
function BundleView({
  entry,
  forceLighter = false,
  onOpen,
  onClose,
}: {
  entry: UnopenedPack;
  /** The crash guard: Lighter whatever the setting (68, section 5). */
  forceLighter?: boolean;
  onOpen(inner: number | 'ripped', pack: PackId): void;
  onClose(): void;
}) {
  const reduced = useReducedMotion();
  const [light] = useState(() => lighter() || forceLighter);
  // Its packs are picked as it opens (a moment after this first draw).
  const picked = !!entry.inside || !!entry.draw || !!entry.done?.length;
  const def = PACKS[entry.pack];
  const n = def.bundle ?? 0;
  const done = entry.done ?? [];
  const ripped = entry.draw?.pack;
  const waiting: { pack: PackId; inner: number | 'ripped' }[] = [
    ...(ripped ? [{ pack: ripped, inner: 'ripped' as const }] : []),
    ...(entry.inside ?? []).map((pack, i) => ({ pack, inner: i })),
  ];
  const all = waiting.length === 0;
  const slots = [
    ...done.map((d) => ({ pack: d.pack, kept: d.kept, inner: null })),
    ...waiting.map((w) => ({ pack: w.pack, kept: null, inner: w.inner })),
  ];
  return (
    <div
      className={`${styles.room} ${FADE_IN}`}
      style={fadeStyle()}
      data-bundle={entry.pack}
      data-still={reduced || undefined}
      data-lighter={light || undefined}
    >
      <div className={styles.dim} style={{ opacity: 0.45 }} />
      <div className={styles.ui}>
        <h2 className={styles.title}>{def.name}</h2>
        <p className={styles.sub}>{bundleLine(n, done.length)}</p>
      </div>
      <ul className={styles.bundlePacks} data-picked={picked || undefined}>
        {slots.map((s, i) => {
          // While one of its packs is ripped and waiting, that one opens first.
          const blocked = !!ripped && s.inner !== 'ripped';
          return (
            <li
              key={i}
              className={styles.bundlePack}
              data-opened={s.kept ? '' : undefined}
              style={
                {
                  '--c': PACKS[s.pack].color,
                  '--tilt': `${[-4, 2, 5][i % 3]}deg`,
                  '--delay': `${-i * 0.7}s`,
                } as CSSProperties
              }
            >
              <span className={styles.bundleArt}>
                {light && <PackLight />}
                <PackFront pack={s.pack} height={340} />
              </span>
              {s.kept ? (
                <span className={styles.openedTag}>
                  <b>{OPENED}</b>
                  {s.kept.length > 0 && <small>{youKept(s.kept.map(hikerName))}</small>}
                </span>
              ) : (
                <button
                  type="button"
                  className={styles.btn}
                  data-bundle-open={s.inner}
                  disabled={blocked}
                  onClick={() => s.inner !== null && onOpen(s.inner, s.pack)}
                >
                  {OPEN}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className={styles.btns}>
        {!picked ? null : all ? (
          <button
            type="button"
            className={styles.btn}
            data-opening-button="back-to-shop"
            onClick={onClose}
          >
            {BACK_TO_SHOP}
          </button>
        ) : (
          <button
            type="button"
            className={styles.leave}
            data-opening-button="leave"
            onClick={onClose}
          >
            {LEAVE}
          </button>
        )}
      </div>
    </div>
  );
}
