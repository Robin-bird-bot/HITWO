/**
 * Shadow Puppets' eight hand shapes (89-co-op-games.md, section 9; the
 * functions are the mock-up's), and the shadow each one makes, pixel by pixel.
 */
export const HAND_SHAPES = [
  'arch',
  'wedge',
  'disc',
  'bar',
  'hook',
  'fan',
  'step',
  'crescent',
] as const;
export type HandShape = (typeof HAND_SHAPES)[number];
/** Quarter turns, clockwise. */
export type Turn = 0 | 1 | 2 | 3;
export interface Part {
  shape: HandShape;
  turn: Turn;
}

const far = (x: number, y: number): number => Math.sqrt(x * x + y * y);
/** Is there hand here? From -1 to 1 each way, y down. */
const SHAPES: Record<HandShape, (x: number, y: number) => boolean> = {
  arch: (x, y) => y < 0.6 && far(x, y + 0.6) < 1.05 && far(x, y + 0.6) > 0.55,
  wedge: (x, y) => y > -0.9 && Math.abs(x) < (y + 0.9) * 0.55,
  disc: (x, y) => x * x + y * y < 0.75,
  bar: (x, y) => Math.abs(x * 0.7 + y * 0.7) < 0.28 && Math.abs(x * 0.7 - y * 0.7) < 0.95,
  hook: (x, y) =>
    (Math.abs(x - 0.35) < 0.22 && y < 0.3) ||
    (y > 0.3 && far(x, y - 0.3) < 0.57 && far(x, y - 0.3) > 0.13),
  fan: (x, y) => x > -0.9 && y < 0.9 && far(x + 0.9, y - 0.9) < 1.7,
  step: (x, y) => (y > 0.3 && x > -0.9) || (y > -0.3 && x > -0.3) || (y > -0.9 && x > 0.3),
  crescent: (x, y) => x * x + y * y < 0.85 && (x - 0.4) * (x - 0.4) + (y + 0.2) * (y + 0.2) > 0.45,
};

export interface Pixel {
  x: number;
  y: number;
}
const known = new Map<string, readonly Pixel[]>();
/** Its shadow's pixels, about its middle, `r` pixels to each side. */
export function shadowOf({ shape, turn }: Part, r: number): readonly Pixel[] {
  const id = `${shape} ${turn} ${r}`;
  let out = known.get(id);
  if (!out) {
    const all: Pixel[] = [];
    for (let py = -r; py < r; py++)
      for (let px = -r; px < r; px++) {
        // Turned back to how it's drawn above.
        let [x, y] = [(px + 0.5) / r, (py + 0.5) / r];
        for (let k = 0; k < turn; k++) [x, y] = [y, -x];
        if (SHAPES[shape](x, y)) all.push({ x: px, y: py });
      }
    known.set(id, (out = all));
  }
  return out;
}

const looks = new Map<string, string>();
const lookOf = (p: Part): string => {
  const id = `${p.shape} ${p.turn}`;
  let out = looks.get(id);
  if (out === undefined)
    looks.set(
      id,
      (out = shadowOf(p, 12)
        .map((q) => q.y * 24 + q.x)
        .join()),
    );
  return out;
};
/** Do two make the same shadow? A disc does however it's turned. */
export const sameShadow = (a: Part, b: Part): boolean => lookOf(a) === lookOf(b);
