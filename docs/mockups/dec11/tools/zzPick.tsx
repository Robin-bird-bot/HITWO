/**
 * Throwaway mock-ups (Dec 11): new looks for How are you playing?
 * #zz-pick2?look=glass|split|splitline&hover=computer|phone&last=phone
 */
import type { ReactNode } from 'react';
import { hashParams } from './ui/app/useHash';
import { SelectBackground } from './ui/select/background/SelectBackground';

const CSS = `
.pk2{position:fixed;inset:0;overflow:hidden;background:#0a110e;font-family:var(--font-pixel)}
.pk2-c{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.pk2-foot{position:absolute;left:0;right:0;bottom:4.5vh;text-align:center;font-family:var(--font-pixel);color:rgba(255,255,255,.62);letter-spacing:.14em;font-size:max(10px,1.5vh);text-shadow:0 2px 0 rgba(0,0,0,.45)}
/* A: dark glass buttons */
.ga-row{display:flex;gap:5vw}
.ga{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.2vh;width:min(32vw,50vh);aspect-ratio:1/.92;background:rgba(6,12,10,.55);backdrop-filter:blur(10px) saturate(1.15);-webkit-backdrop-filter:blur(10px) saturate(1.15);border:2px solid rgba(255,255,255,.26);border-radius:26px;box-shadow:0 22px 46px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.16);color:#fff}
.ga[data-hover]{background:rgba(6,12,10,.38);border-color:rgba(255,255,255,.7);transform:translateY(-6px);box-shadow:0 30px 56px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.25),0 0 0 6px rgba(255,255,255,.07)}
.ga[data-last]{border-color:#e9b44c;box-shadow:0 22px 46px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.16),0 0 0 4px rgba(233,180,76,.22)}
.ga svg{height:40%;width:auto;max-width:74%;filter:drop-shadow(0 6px 0 rgba(0,0,0,.35))}
.ga b{font-family:var(--font-pixel);font-weight:normal;font-size:max(24px,5.4vh);letter-spacing:.06em;line-height:1;text-shadow:0 4px 0 rgba(0,0,0,.45)}
.ga span{font-size:max(10px,1.6vh);letter-spacing:.16em;color:rgba(255,255,255,.66)}
.ga i{position:absolute;top:-1.6vh;left:50%;transform:translateX(-50%);font-style:normal;background:#e9b44c;color:#2a2420;font-size:max(10px,1.4vh);letter-spacing:.14em;padding:.55vh 1vw;border-radius:99px;box-shadow:0 3px 0 rgba(0,0,0,.35)}
/* B: the halves */
.sp{position:absolute;inset:0;display:flex}
.sp-h{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.6vh;color:#fff;transition:opacity .2s}
.sp-h::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse 46% 52% at 50% 47%,rgba(255,255,255,.13),rgba(255,255,255,0) 70%);opacity:0}
.sp-h[data-hover]::before{opacity:1}
.sp-h[data-hover] .ic{transform:scale(1.07) translateY(-1vh)}
.sp[data-has-hover] .sp-h:not([data-hover]){opacity:.5}
.sp-h .ic{height:min(24vh,15vw);width:auto;max-width:36vw;filter:drop-shadow(0 8px 0 rgba(0,0,0,.4));transition:transform .2s}
.sp-h b{font-family:var(--font-pixel);font-weight:normal;font-size:max(30px,8vh);letter-spacing:.06em;line-height:1;text-shadow:0 5px 0 rgba(0,0,0,.5)}
.sp-h span{font-size:max(10px,1.7vh);letter-spacing:.18em;color:rgba(255,255,255,.7);text-shadow:0 2px 0 rgba(0,0,0,.45)}
.sp-h i{font-style:normal;font-size:max(10px,1.5vh);letter-spacing:.16em;color:#2a2420;background:#e9b44c;padding:.5vh .9vw;border-radius:99px;box-shadow:0 3px 0 rgba(0,0,0,.35)}
.sp-mid{position:absolute;left:50%;top:16%;bottom:16%;width:0;border-left:2px dashed rgba(255,255,255,.32)}
.sp-or{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max(34px,6vh);height:max(34px,6vh);border-radius:50%;background:rgba(6,12,10,.7);border:2px solid rgba(255,255,255,.4);display:flex;align-items:center;justify-content:center;color:#fff;font-size:max(12px,2vh);letter-spacing:.08em}
.sp-tint{position:absolute;inset:0;background:linear-gradient(90deg,rgba(6,12,10,.42),rgba(6,12,10,.18) 50%,rgba(6,12,10,.42))}
`;

/* Line icons, drawn for this screen: white strokes with faint fills. 180 × 120. */
export function LaptopIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 180 120" fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
      <rect x="24" y="12" width="110" height="72" rx="9" fill="rgba(255,255,255,.08)" />
      <rect x="34" y="22" width="90" height="52" rx="3" fill="rgba(255,255,255,.12)" strokeWidth={3} />
      {/* a trail scene on the screen */}
      <circle cx="104" cy="36" r="6" fill="#fff" stroke="none" />
      <path d="M34 74 L56 48 L68 60 L84 40 L110 70 L118 62 L124 68 V74 Z" fill="rgba(255,255,255,.85)" stroke="none" />
      <path d="M10 92 H148 L140 104 Q138 108 132 108 H26 Q20 108 18 104 Z" fill="rgba(255,255,255,.14)" />
      <path d="M66 92 V96 H92 V92" strokeWidth={3} />
      {/* the mouse */}
      <rect x="152" y="70" width="22" height="34" rx="11" fill="rgba(255,255,255,.14)" />
      <path d="M163 70 V84 M152 84 H174" strokeWidth={3} />
    </svg>
  );
}

export function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 180 120" fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="18" width="168" height="84" rx="18" fill="rgba(255,255,255,.08)" />
      <rect x="18" y="28" width="144" height="64" rx="9" fill="rgba(255,255,255,.12)" strokeWidth={3} />
      <rect x="24" y="48" width="6" height="24" rx="3" fill="#fff" stroke="none" />
      {/* the game in the middle */}
      <rect x="62" y="32" width="56" height="56" rx="3" fill="rgba(255,255,255,.16)" strokeWidth={2.5} />
      <circle cx="104" cy="46" r="5" fill="#fff" stroke="none" />
      <path d="M62 88 L78 64 L88 74 L98 60 L118 84 V88 Z" fill="rgba(255,255,255,.85)" stroke="none" />
      {/* a stick on the left, a button and a stick on the right */}
      <circle cx="44" cy="74" r="10" strokeWidth={3} />
      <circle cx="48" cy="70" r="4.5" fill="#fff" stroke="none" />
      <circle cx="140" cy="48" r="6" fill="#fff" stroke="none" />
      <circle cx="140" cy="74" r="10" strokeWidth={3} />
      <circle cx="137" cy="76" r="4.5" fill="#fff" stroke="none" />
    </svg>
  );
}

/* Pixel icons for the stylized split look, painted from shapes on a grid. */
type Grid = string[][];
const grid = (w: number, h: number): Grid => Array.from({ length: h }, () => Array<string>(w).fill(' '));
const put = (g: Grid, x: number, y: number, c: string) => {
  if (g[y] && x >= 0 && x < g[y]!.length) g[y]![x] = c;
};
const fill = (g: Grid, x0: number, y0: number, x1: number, y1: number, c: string) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, c);
};
/** A rectangle's edge, `t` thick, its corners cut by `r`. */
const box = (g: Grid, x0: number, y0: number, x1: number, y1: number, t: number, c: string, r = 0) => {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const edge = x < x0 + t || x > x1 - t || y < y0 + t || y > y1 - t;
      const cut = Math.min(x - x0, x1 - x) + Math.min(y - y0, y1 - y) < r;
      if (edge && !cut) put(g, x, y, c);
      else if (cut) put(g, x, y, ' ');
    }
};
const disc = (g: Grid, cx: number, cy: number, r: number, c: string) => {
  for (let y = cy - r - 1; y <= cy + r + 1; y++)
    for (let x = cx - r - 1; x <= cx + r + 1; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * 0.6) put(g, x, y, c);
};
const ring = (g: Grid, cx: number, cy: number, r: number, c: string) => {
  for (let y = cy - r - 1; y <= cy + r + 1; y++)
    for (let x = cx - r - 1; x <= cx + r + 1; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d >= r - 0.5 && d < r + 0.5) put(g, x, y, c);
    }
};
/** Mountains: each peak slopes one pixel a pixel, filled down to `bottom`. */
const peaks = (g: Grid, x0: number, x1: number, bottom: number, tops: readonly [number, number][], c: string) => {
  for (let x = x0; x <= x1; x++) {
    const top = Math.min(...tops.map(([px, py]) => py + Math.abs(x - px)));
    for (let y = Math.max(top, 0); y <= bottom; y++) put(g, x, y, c);
  }
};

function paintLaptop(): string[] {
  const g = grid(58, 27);
  fill(g, 10, 2, 37, 19, 'g'); // the screen
  disc(g, 31, 6, 2, 'w'); // the sun
  peaks(g, 10, 37, 19, [[17, 9], [27, 12], [36, 14]], 'm');
  box(g, 8, 0, 39, 21, 2, '#', 2); // the lid
  fill(g, 3, 23, 44, 24, 'g'); // the deck
  box(g, 1, 22, 46, 25, 1, '#', 1);
  fill(g, 20, 22, 27, 22, 'g'); // the notch
  // the mouse
  fill(g, 50, 13, 56, 25, 'g');
  box(g, 49, 12, 57, 26, 1, '#', 3);
  fill(g, 53, 13, 53, 17, '#');
  fill(g, 50, 18, 56, 18, '#');
  return g.map((r) => r.join(''));
}

function paintPhone(): string[] {
  const g = grid(54, 30);
  fill(g, 3, 3, 50, 26, 'o'); // the screen
  fill(g, 15, 4, 38, 25, 'g'); // the game in the middle
  disc(g, 33, 8, 2, 'w');
  peaks(g, 15, 38, 25, [[21, 12], [31, 15]], 'm');
  box(g, 15, 4, 38, 25, 1, '#');
  fill(g, 5, 6, 6, 12, '#'); // the island
  ring(g, 10, 20, 3, '#'); // the left stick
  disc(g, 11, 19, 1, 'w');
  disc(g, 44, 9, 2, '#'); // a button
  ring(g, 44, 20, 3, '#'); // the right stick
  disc(g, 43, 21, 1, 'w');
  box(g, 0, 0, 53, 29, 2, '#', 3); // the case
  return g.map((r) => r.join(''));
}

const PIX_LAPTOP = paintLaptop();
const PIX_PHONE = paintPhone();
const PIX_COL: Record<string, string> = { '#': '#ffffff', w: '#ffffff', o: 'rgba(255,255,255,.07)', g: 'rgba(255,255,255,.16)', m: 'rgba(255,255,255,.88)' };

export function PixelIcon({ rows, className }: { rows: readonly string[]; className?: string }) {
  const w = Math.max(...rows.map((r) => r.length));
  const cells: ReactNode[] = [];
  rows.forEach((r, y) =>
    [...r].forEach((ch, x) => {
      const c = PIX_COL[ch];
      if (c) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={c} />);
    }),
  );
  return (
    <svg className={className} viewBox={`-1 -1 ${w + 2} ${rows.length + 2}`} shapeRendering="crispEdges">
      {cells}
    </svg>
  );
}

const CHOICES = [
  { id: 'computer', name: 'COMPUTER', sub: 'MOUSE AND KEYBOARD', pick: 'CLICK' },
  { id: 'phone', name: 'PHONE', sub: 'TOUCH, HELD SIDEWAYS', pick: 'TAP' },
] as const;

export function ZzPick() {
  const p = hashParams(window.location.hash);
  const look = p.get('look') ?? 'glass';
  const hover = p.get('hover');
  const last = p.get('last');
  const pixel = p.get('icons') === 'pixel';
  const icon = (id: string, cls: string) =>
    pixel ? <PixelIcon rows={id === 'computer' ? PIX_LAPTOP : PIX_PHONE} className={cls} /> : id === 'computer' ? <LaptopIcon className={cls} /> : <PhoneIcon className={cls} />;
  return (
    <div className="pk2">
      <style>{CSS}</style>
      <SelectBackground preset="who" />
      {look === 'glass' ? (
        <div className="pk2-c">
          <div className="ga-row">
            {CHOICES.map((c) => (
              <div key={c.id} className="ga" data-hover={hover === c.id || undefined} data-last={last === c.id || undefined}>
                {last === c.id && <i>LAST TIME</i>}
                {icon(c.id, '')}
                <b>{c.name}</b>
                <span>{c.sub}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="sp-tint" />
          <div className="sp" data-has-hover={hover ? true : undefined}>
            {CHOICES.map((c) => (
              <div key={c.id} className="sp-h" data-hover={hover === c.id || undefined}>
                {icon(c.id, 'ic')}
                <b>{c.name}</b>
                <span>{c.sub}</span>
                <i style={last === c.id ? undefined : { visibility: 'hidden' }}>LAST TIME</i>
              </div>
            ))}
          </div>
          <div className="sp-mid" />
          <div className="sp-or">OR</div>
        </>
      )}
      <div className="pk2-foot">{look === 'glass' ? 'YOU CAN SWITCH ANY TIME IN SETTINGS · CONTROLS' : 'CLICK OR TAP A SIDE · YOU CAN SWITCH ANY TIME IN SETTINGS'}</div>
    </div>
  );
}
