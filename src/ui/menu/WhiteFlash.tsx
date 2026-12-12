/**
 * The slow white flash, like stepping out into daylight
 * (46-menu-and-trail-passes.md, sections 2.6 and 6.2). The white comes up
 * as the pass flies off; at `songAt` the screen switches under it (holding
 * at white up to `holdWhiteMax` while the next one gets ready); then the
 * white fades and the eyes adjust: the new screen starts bright, washed out
 * and blurred, and clears over 5 s. Reduced motion: a quick fade through
 * white.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { BALANCE } from '../../config/balance';
import { viewSize } from '../app/fromScreen';
import { STAGE_WIDTH } from '../stage/fitStage';
import { clock } from '../who/clock';
import { adjustFilter, flashDoneAt, switchAt, whiteAt } from '../who/whoTimeline';
import { whiteFlash, type Flash } from './flashStore';
import styles from './WhiteFlash.module.css';

export function WhiteFlash() {
  const flash = useSyncExternalStore(whiteFlash.subscribe, whiteFlash.get);
  if (!flash) return null;
  return <Run key={flash.id} flash={flash} />;
}

function Run({ flash }: { flash: Flash }) {
  const whiteRef = useRef<HTMLDivElement>(null);
  const adjustRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    let switched = false;
    let hold = 0;
    const skips = whiteFlash.skips();
    const at = switchAt(flash.reduced);
    // The blur is 7 stage px: on the window, times the stage's scale.
    const view = viewSize();
    const scale = Math.min(view.width / STAGE_WIDTH, view.height / 1000);
    const tick = () => {
      const t = (clock() - flash.t0) / 1000;
      if (!switched && t >= at) {
        hold = t - at;
        if (flash.ready() || hold >= BALANCE.ui.who.holdWhiteMax) {
          switched = true;
          flash.onSwitch();
        }
      }
      const done =
        switched && (whiteFlash.skips() !== skips || t >= flashDoneAt(flash.reduced, hold));
      if (done) {
        whiteFlash.end(flash.id);
        return;
      }
      const f = whiteAt(t, { reduced: flash.reduced, hold });
      if (whiteRef.current) whiteRef.current.style.opacity = f.white.toFixed(3);
      if (adjustRef.current) {
        const filter = f.adjust === null ? 'none' : adjustFilter(f.adjust, scale);
        adjustRef.current.style.backdropFilter = filter;
        adjustRef.current.style.setProperty('-webkit-backdrop-filter', filter);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [flash]);

  return (
    <div className={styles.flash} aria-hidden="true" data-white-flash="">
      <div ref={adjustRef} className={styles.adjust} />
      <div ref={whiteRef} className={styles.white} />
    </div>
  );
}
