/**
 * The test's hiker moves exactly like Dodge's on a normal floor
 * (61-play-together-test.md, section 8): the same keys (`keysToVector`), the
 * same speed, kept inside the box (`clampToBox`). Pure.
 */
import { BALANCE } from '../../config/balance';
import type { Box } from '../../minigames/dodge/geometry';
import { clampToBox, type Point } from '../../minigames/dodge/logic';
import type { Role } from '../../net/session';

/** Where a hiker is after `dt` seconds of `input` (a vector up to 1: the keys, or the stick). */
export function walk(pos: Point, input: Point, dt: number, box: Box): Point {
  const len = Math.hypot(input.x, input.y);
  const dir = len > 1 ? { x: input.x / len, y: input.y / len } : input;
  const speed = BALANCE.minigames.dodge.moveSpeed;
  return clampToBox({ x: pos.x + dir.x * speed * dt, y: pos.y + dir.y * speed * dt }, box);
}

/** Where each starts: the host left of the middle, the joiner right of it. */
export function startPlace(role: Role | null, box: Box): Point {
  const d = BALANCE.together.startFromMiddle * (role === 'joiner' ? 1 : -1);
  return clampToBox({ x: box.cx + d, y: box.cy }, box);
}
