/**
 * How are you playing? (60-phone-controls.md, section 1; mock-ups
 * docs/mockups/dec10/pick-computer.png and phone-pick.png): the first thing
 * every launch, before Who's Hiking? and its card deal. Two big paper buttons
 * over the Who's Hiking swirl: Computer and Phone. The last pick has a gold
 * outline and a tipped LAST TIME tag, and Enter or Space picks it; the very
 * first time neither is lit.
 *
 * It isn't on the 1600 × 1000 stage: it fills the window at the window's own
 * size, so it reads on a phone, and held upright its buttons stack.
 *
 * Picking sets Phone mode on or off. On an iPhone that first tap also wakes
 * the sound (Safari plays nothing before a tap).
 */
import { useEffect } from 'react';
import { audio } from '../../audio/engine';
import { lastPick, setDevice, type Device } from '../app/device';
import { Icon } from '../icons/Icon';
import { SelectBackground } from '../select/background/SelectBackground';
import styles from './DevicePick.module.css';

const CHOICES: readonly { id: Device; name: string; sub: string; icon: 'laptop' | 'phone' }[] = [
  { id: 'computer', name: 'Computer', sub: 'MOUSE AND KEYBOARD', icon: 'laptop' },
  { id: 'phone', name: 'Phone', sub: 'TOUCH, HELD SIDEWAYS', icon: 'phone' },
];

export function DevicePick({ onPicked }: { onPicked(device: Device): void }) {
  const last = lastPick();
  const pick = (device: Device) => {
    // Inside the tap itself: Safari only lets sound start from a gesture.
    audio.unlock();
    setDevice(device);
    onPicked(device);
  };

  // Enter or Space picks the last pick (a focused button takes its own key).
  useEffect(() => {
    if (!last) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      pick(last);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className={styles.screen}>
      <SelectBackground preset="who" />
      <div className={styles.content}>
        <div className={styles.plate}>
          <small>BEFORE WE START</small>
          <h1>How are you playing?</h1>
        </div>
        <div className={styles.row}>
          {CHOICES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={styles.choice}
              data-last={last === c.id || undefined}
              onClick={() => pick(c.id)}
            >
              {last === c.id && <span className={styles.lastTag}>LAST TIME</span>}
              <Icon name={c.icon} size={88} strokeWidth={1.6} className={styles.icon} />
              <b>{c.name}</b>
              <span className={styles.sub}>{c.sub}</span>
            </button>
          ))}
        </div>
        <p className={styles.foot}>YOU CAN SWITCH ANY TIME IN SETTINGS · CONTROLS</p>
      </div>
    </div>
  );
}
