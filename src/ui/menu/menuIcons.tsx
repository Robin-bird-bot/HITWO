/**
 * The menu's icons (46-menu-and-trail-passes.md, sections 3.7, 4.6 and 5.1):
 * the six buttons' (`ICON` in docs/mockups/menu/prototype/ui2.js), the five
 * modes' (`MI` in modes.html), and the patches' boot, compass and folded
 * map (Claude's drawings; the summit patch uses Standard's flag on a peak).
 *
 * 24 × 24, drawn in `currentColor`. The shop, gallery and settings icons cut
 * their inner shapes in `var(--ib)` (the icon block's color), so they read
 * on both of the button's states.
 */
import type { ReactNode } from 'react';
import type { MenuIconName } from './menuIconNames';

const IB = 'var(--ib, #fff)';

const gearPath = (() => {
  let d = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 16;
    const r = i % 2 ? 7.2 : 9.6;
    const a2 = a + Math.PI / 8;
    d += `${i ? 'L' : 'M'}${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)} L${(12 + r * Math.cos(a2)).toFixed(2)} ${(12 + r * Math.sin(a2)).toFixed(2)} `;
  }
  return `${d}Z`;
})();

const capPoints = Array.from({ length: 28 }, (_, i) => {
  const r = i % 2 ? 8.2 : 9.8;
  const a = (i / 28) * Math.PI * 2;
  return `${(12 + r * Math.cos(a)).toFixed(2)},${(12 + r * Math.sin(a)).toFixed(2)}`;
}).join(' ');

const round = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ICONS: Readonly<Record<MenuIconName, ReactNode>> = {
  continue: (
    <>
      <circle cx="12" cy="12" r="9.3" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M10 7.6l6.6 4.4-6.6 4.4z" fill="currentColor" />
    </>
  ),
  single: (
    <>
      <circle cx="10.4" cy="4.4" r="2.4" fill="currentColor" />
      <path
        d="M10.4 8.4 9.2 14.6l2.8 2.4 1 4.8M9.2 14.6 7 21.2M10.8 9.6l3.2 2.4M7.2 11.2l3-2.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        {...round}
      />
      <rect x="12.1" y="7.4" width="4.4" height="6.2" rx="1.3" fill="currentColor" />
      <path d="M18 9.4 19.4 21.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </>
  ),
  multi: (
    <>
      <circle cx="7.4" cy="5.2" r="2.3" fill="currentColor" />
      <circle cx="16.6" cy="5.2" r="2.3" fill="currentColor" />
      <path
        d="M7.4 9v6.4M7.4 15.4l-2 5.6M7.4 15.4l2 5.6M4.2 12l3.2-2 3 2M16.6 9v6.4M16.6 15.4l-2 5.6M16.6 15.4l2 5.6M13.6 12l3-2 3.2 2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        {...round}
      />
    </>
  ),
  shop: (
    <>
      <polygon points={capPoints} fill="currentColor" />
      <circle cx="12" cy="12" r="6" fill="none" stroke={IB} strokeWidth="1.4" opacity=".75" />
      <path d="M12 8.2l1.2 2.5 2.7.3-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.3z" fill={IB} />
    </>
  ),
  gallery: (
    <>
      <rect
        x="2.6"
        y="5.4"
        width="11.4"
        height="15"
        rx="1.6"
        transform="rotate(-9 8.3 12.9)"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="9.4"
        y="3.4"
        width="11.6"
        height="15.4"
        rx="1.6"
        transform="rotate(7 15.2 11.1)"
        fill="currentColor"
      />
      <path
        d="M11.4 15.6l2.6-3.4 1.8 2 1.6-1.6 2.2 3.4z"
        fill={IB}
        transform="rotate(7 15.2 11.1)"
      />
      <circle cx="17.6" cy="8" r="1.2" fill={IB} transform="rotate(7 15.2 11.1)" />
    </>
  ),
  settings: (
    <>
      <path d={gearPath} fill="currentColor" />
      <circle cx="12" cy="12" r="3.3" fill={IB} />
    </>
  ),
  // The modes (modes.html's MI).
  standard: (
    <>
      <path d="M2 20.5 9.2 8.4l3.2 5 2.6-3.8 7 10.9z" fill="currentColor" />
      <path d="M9.2 8.4V2.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9.6 2.4h5.2l-1.4 1.6 1.4 1.6H9.6z" fill="currentColor" />
    </>
  ),
  endless: (
    <path
      d="M6.6 8.2c-2.3 0-4.1 1.7-4.1 3.8s1.8 3.8 4.1 3.8c3.6 0 7.2-7.6 10.8-7.6 2.3 0 4.1 1.7 4.1 3.8s-1.8 3.8-4.1 3.8c-3.6 0-7.2-7.6-10.8-7.6z"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
  ),
  tutorial: (
    <>
      <path d="M11 3.2h2v18h-2z" fill="currentColor" />
      <path d="M4 5.2h12.4l2.6 2.6-2.6 2.6H4z" fill="currentColor" />
      <path d="M20 11.6H7.6L5 14.2l2.6 2.6H20z" fill="currentColor" opacity=".7" />
    </>
  ),
  custom: (
    <>
      <path
        d="M5 3v18M12 3v18M19 3v18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="2.4" y="12.6" width="5.2" height="4" rx="1" fill="currentColor" />
      <rect x="9.4" y="5.6" width="5.2" height="4" rx="1" fill="currentColor" />
      <rect x="16.4" y="14.6" width="5.2" height="4" rx="1" fill="currentColor" />
    </>
  ),
  daily: (
    <>
      <path d="M7 3h10v5.2a5 5 0 0 1-10 0z" fill="currentColor" />
      <path
        d="M7 4.6H3.6v1.6A3.4 3.4 0 0 0 7 9.6M17 4.6h3.4v1.6A3.4 3.4 0 0 1 17 9.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path d="M10.6 13h2.8v3.6h-2.8zM7.4 17.4h9.2v3.4H7.4z" fill="currentColor" />
    </>
  ),
  // The patches (Claude's drawings).
  boot: (
    <path
      d="M7 2.5h6.2v8.2l5.6 2.6c1.6.8 2.6 2.4 2.6 4.2v1.3H3.6V15c0-1 .4-1.9 1-2.6L7 10V2.5zM3.6 20.4h17.8v1.6H3.6zM7 6h3.4M7 8.6h3.4"
      fill="currentColor"
      stroke={IB}
      strokeWidth="0.9"
    />
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M12 4.6l2.4 7.4H9.6z" fill="currentColor" />
      <path d="M12 19.4l-2.4-7.4h4.8z" fill="currentColor" opacity=".55" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </>
  ),
  map: (
    <>
      <path
        d="M2.6 5.4 8.4 3.2l7.2 2.4 5.8-2.2v15.2l-5.8 2.2-7.2-2.4-5.8 2.2z"
        fill="currentColor"
      />
      <path d="M8.4 3.2v15.2M15.6 5.6v15.2" stroke={IB} strokeWidth="1.2" opacity=".7" />
      <path
        d="M5 13.4l3-2 4 2.4 3-3.4 3.6 2"
        fill="none"
        stroke={IB}
        strokeWidth="1.3"
        {...round}
      />
    </>
  ),
  // The Gallery chooser's three (49-tutorial-gallery-and-rewards.md, section
  // 1.1; Claude's drawings): a TrailMate, a sewn patch, a framed poster.
  minigames: (
    <>
      <rect x="5" y="2.4" width="14" height="19.2" rx="2.6" fill="currentColor" />
      <rect x="7.4" y="5" width="9.2" height="8.4" rx="1" fill={IB} />
      <path
        d="M9 11.4l2.2-2.6 1.6 1.8 1.2-1.2 1.4 2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        {...round}
      />
      <circle cx="9.4" cy="17.4" r="1.4" fill={IB} />
      <circle cx="14.6" cy="17.4" r="1.4" fill={IB} />
    </>
  ),
  // Stamps (74-stamps-daily-and-pass-and-play.md, section 3.8): a perforated stamp.
  stamps: (
    <>
      <rect x="4" y="2.6" width="16" height="18.8" fill="currentColor" />
      <path
        d="M4 2.6h16v18.8H4z"
        fill="none"
        stroke={IB}
        strokeWidth="1.6"
        strokeDasharray="1.4 1.6"
      />
      <rect x="7" y="5.6" width="10" height="12.8" fill={IB} />
      <path
        d="M12 7.6l1.3 2.7 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4z"
        fill="currentColor"
      />
    </>
  ),
  art: (
    <>
      <rect x="5" y="2" width="14" height="20" rx="1.2" fill="currentColor" />
      <rect x="7" y="4" width="10" height="13" fill={IB} />
      <path d="M7 15.2l3.6-5 2.4 3 1.6-1.8 2.4 3.8V17H7z" fill="currentColor" />
      <circle cx="14.2" cy="7" r="1.4" fill="currentColor" />
      <rect x="7" y="18.6" width="10" height="1.4" rx="0.7" fill={IB} />
    </>
  ),
  // The Trading Post's tabs (55-medium-fixes-caps-and-the-shop.md, section
  // 10.3; Claude's drawings): a foil pack, a card, a crown.
  packs: (
    <>
      <path
        d="M6 2.5h12l-.6 1.6.6 1.4V18.5l.6 1.4-.6 1.6H6l.6-1.6-.6-1.4V5.5l-.6-1.4z"
        fill="currentColor"
      />
      <circle cx="12" cy="11.4" r="4.4" fill={IB} />
      <path
        d="M12 8.6l.9 1.9 2 .2-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.2z"
        fill="currentColor"
      />
      <rect x="7.6" y="17" width="8.8" height="1.4" rx="0.7" fill={IB} />
    </>
  ),
  cardArt: (
    <>
      <rect x="5" y="2" width="14" height="20" rx="1.6" fill="currentColor" />
      <rect x="7" y="4" width="10" height="9.6" rx="0.6" fill={IB} />
      <circle cx="12" cy="7.6" r="2" fill="currentColor" />
      <path d="M8.4 13.6c.6-2.2 2-3.2 3.6-3.2s3 1 3.6 3.2z" fill="currentColor" />
      <rect x="7" y="15.6" width="10" height="1.6" rx="0.8" fill={IB} />
      <rect x="8.6" y="18.6" width="6.8" height="1.2" rx="0.6" fill={IB} />
    </>
  ),
  cosmetics: (
    <>
      <path d="M3 8.5l4.4 3.6L12 4.5l4.6 7.6L21 8.5l-1.8 10H4.8z" fill="currentColor" />
      <rect x="4.8" y="19.6" width="14.4" height="2" rx="0.6" fill="currentColor" />
      <circle cx="12" cy="14.6" r="1.6" fill={IB} />
      <circle cx="7.6" cy="15.4" r="1.1" fill={IB} />
      <circle cx="16.4" cy="15.4" r="1.1" fill={IB} />
    </>
  ),
  // Past Hikes (51-past-hikes-pop-up-shops-and-trail-signs.md, section 1.3): a
  // peak with a flag over a score line (the mock-up's drawing).
  past: (
    <g fill="none" stroke="currentColor" strokeWidth="2" {...round}>
      <path d="M2.5 20 L9 9 L13 15 L15.5 12 L21.5 20 Z" />
      <path d="M9 9 V3 L13 4.5 L9 6" />
      <path d="M6 17h4M14 17h3" />
    </g>
  ),
};

export function MenuIcon({ name, size = 26 }: { name: MenuIconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
