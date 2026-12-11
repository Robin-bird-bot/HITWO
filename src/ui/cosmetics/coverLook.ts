/**
 * Pass covers as they're drawn (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1): which cover a pass has on, and each cover as a CSS
 * background for the top of the trail pass and the menu's pass chip. They
 * use `--c`, the pass's own color, where the cover keeps it. The ones that
 * move (62-posters-covers-and-colors.md, section 4.2) are a plain dark fill
 * here: their box of layers (`CoverArt`) covers it.
 */
import {
  isAnimatedCover,
  isPassCoverId,
  PASS_COVER_BY_ID,
  type PassCover,
  type PassCoverId,
} from '../../content/passCovers';
import { equippedKey, type Styled } from './equip';

/** The cover a pass has on, or today's (undefined). */
export function equippedCover(pass: Styled | null | undefined): PassCoverId | undefined {
  const key = equippedKey(pass, 'cover');
  return key && isPassCoverId(key) ? key : undefined;
}

/** The cover's look, or none (today's). */
export const coverOf = (pass: Styled | null | undefined): PassCover | undefined => {
  const id = equippedCover(pass);
  return id ? PASS_COVER_BY_ID[id] : undefined;
};

const W = 400;
const H = 90;
const f = (n: number) => Math.round(n * 10) / 10;

/** A small seeded generator, so a cover is the same every time. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const svgUrl = (body: string, align = 'xMidYMid') =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="${align} slice">${body}</svg>`,
  )}")`;

/** Under an animated cover's box, so nothing bright shows before it paints. */
const ANIMATED_FILL = '#15121a';

/** The pass's own color as a strip along the bottom. */
const PASS_STRIP = 'linear-gradient(to top, var(--c) 0 7px, transparent 7px)';

/** Wobbly loops round a peak, like a topographic map's contour lines. */
function contours(cx: number, cy: number, rings: number, seed: number): string[] {
  const r = rng(seed);
  const wob = Array.from({ length: 5 }, () => r() * Math.PI * 2);
  return Array.from({ length: rings }, (_, k) => {
    const rx = 16 + k * 17;
    const ry = 9 + k * 10;
    let d = '';
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const w = 1 + 0.14 * Math.sin(a * 2 + wob[0]!) + 0.08 * Math.sin(a * 3 + wob[1]! + k * 0.4);
      d += `${i ? 'L' : 'M'}${f(cx + Math.cos(a) * rx * w)} ${f(cy + Math.sin(a) * ry * w)}`;
    }
    return `${d}Z`;
  });
}

function topoBody(c: Extract<PassCover, { id: 'topoMap' }>['colors']): string {
  return [...contours(300, 38, 9, 7), ...contours(70, 78, 6, 11)]
    .map(
      (d, i) =>
        `<path d="${d}" fill="none" stroke="${i % 4 === 3 ? c.index : c.lines}" stroke-width="${i % 4 === 3 ? 2.2 : 1.3}"/>`,
    )
    .join('');
}

function starsBody(c: Extract<PassCover, { id: 'nightSky' }>['colors']): string {
  const r = rng(23);
  let dots = '';
  for (let i = 0; i < 46; i++) {
    const x = f(r() * W);
    const y = f(r() * (H - 12));
    const s = r();
    dots += `<circle cx="${x}" cy="${y}" r="${s > 0.9 ? 1.6 : s > 0.6 ? 1.1 : 0.7}" fill="${c.star}" opacity="${f(0.5 + s * 0.5)}"/>`;
  }
  // Three sparkles, and a crescent moon on the right, clear of the number.
  for (const [x, y] of [
    [150, 14],
    [212, 54],
    [372, 70],
  ] as const)
    dots += `<path d="M${x} ${y - 5}L${x + 1.2} ${y - 1.2}L${x + 5} ${y}L${x + 1.2} ${y + 1.2}L${x} ${y + 5}L${x - 1.2} ${y + 1.2}L${x - 5} ${y}L${x - 1.2} ${y - 1.2}Z" fill="${c.star}"/>`;
  const moon =
    '<mask id="m"><rect width="400" height="90" fill="#fff"/><circle cx="308" cy="38" r="15" fill="#000"/></mask>' +
    `<circle cx="300" cy="44" r="16" fill="${c.moon}" mask="url(#m)"/>`;
  return dots + moon;
}

function sunsetBody(c: Extract<PassCover, { id: 'sunset' }>['colors']): string {
  return (
    `<circle cx="290" cy="74" r="30" fill="${c.sun}" opacity=".9"/>` +
    `<path d="M0 74L40 62L78 70L120 54L160 66L205 58L240 70L280 62L322 72L360 60L400 68V90H0Z" fill="${c.ridge}" opacity=".55"/>` +
    `<path d="M0 82L50 72L96 80L150 70L196 80L250 74L300 82L350 74L400 80V90H0Z" fill="${c.ridge}"/>`
  );
}

/** A cover as a CSS background (layers, top first); an animated one's plain fill. */
export function coverBackground(cover: PassCover): string {
  if (isAnimatedCover(cover)) return ANIMATED_FILL;
  switch (cover.id) {
    case 'rangerStripes': {
      const c = cover.colors;
      return [
        PASS_STRIP,
        `repeating-linear-gradient(-55deg, ${c.dark} 0 18px, ${c.pin} 18px 21px, ${c.light} 21px 39px, ${c.pin} 39px 42px)`,
      ].join(', ');
    }
    case 'topoMap':
      return [`${svgUrl(topoBody(cover.colors))} center / cover no-repeat`, 'var(--c)'].join(', ');
    case 'nightSky': {
      const c = cover.colors;
      // From the left, so a narrow box (the menu's chip) loses the moon whole
      // rather than cutting it in half.
      return [
        PASS_STRIP,
        `${svgUrl(starsBody(c))} left center / cover no-repeat`,
        `linear-gradient(180deg, ${c.top}, ${c.bottom})`,
      ].join(', ');
    }
    case 'sunset': {
      const c = cover.colors;
      return [
        `${svgUrl(sunsetBody(c), 'xMidYMax')} center bottom / cover no-repeat`,
        `linear-gradient(180deg, ${c.bands.join(', ')})`,
      ].join(', ');
    }
  }
}
