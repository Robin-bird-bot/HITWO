/**
 * What Do You Want to See? (49-tutorial-gallery-and-rewards.md, section 1.1):
 * the menu's Gallery button opens this chooser, in How Do You Hike?'s look,
 * with a big button for each of the Gallery's tabs. Its box grew to fit a
 * fourth, Past Hikes (51-past-hikes-pop-up-shops-and-trail-signs.md, 1.3).
 */
import type { CSSProperties } from 'react';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import { GALLERY_CHOICES } from '../menu/menuFlow';
import { MenuIcon } from '../menu/menuIcons';
import menu from '../menu/menuWindows.module.css';
import type { GalleryTab } from './gallery';

export function GalleryChooser({
  passName,
  dots = {},
  onPick,
  onClose,
}: {
  passName: string;
  /** A dot on a choice: stamp caps waiting (74, section 3.7). */
  dots?: Partial<Record<GalleryTab, boolean>>;
  onPick(tab: GalleryTab): void;
  onClose(): void;
}) {
  return (
    <ParchWindow
      kicker={`GALLERY · ${passName.toUpperCase()}`}
      kickerColor="#2F6FA8"
      title="What Do You Want to See?"
      box={{ left: 330, top: 110, width: 940, height: 760 }}
      onClose={onClose}
    >
      <div className={menu.modes}>
        {GALLERY_CHOICES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={menu.mode}
            style={{ '--c': c.color } as CSSProperties}
            aria-label={c.name}
            data-gallery-pick={c.id}
            onClick={() => onPick(c.id)}
          >
            <span className={menu.ic}>
              <MenuIcon name={c.id} size={52} />
            </span>
            <span className={menu.txt}>
              <b>{c.name}</b>
              <small>{c.line}</small>
            </span>
            {dots[c.id] && (
              <span className={menu.dot} data-gallery-dot aria-label="Caps to collect" />
            )}
            <span className={`${menu.pix} ${menu.side}`}>
              <Tri dir="right" />
            </span>
          </button>
        ))}
      </div>
      <div className={menu.foot}>
        <button type="button" className={parch.btn} onClick={onClose}>
          <Tri dir="left" /> Back
        </button>
      </div>
    </ParchWindow>
  );
}
