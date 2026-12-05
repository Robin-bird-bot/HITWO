/** The bear jumpscare (48-hikers-games-and-gallery.md, sections 7 and 12). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import manifest from '../../../../public/assets/audio/manifest.json';
import { newCreepy, tick } from '../../../minigames/creepyStation/logic';
import { lungeAt, scareCues, scareFrame, scareLength, slashSpan } from './scareTimeline';

const J = BALANCE.ui.jumpscare;
const ON = { on: true, reduced: false };
const OFF = { on: false, reduced: false };
const REDUCED = { on: true, reduced: true };

describe('48 section 7: the bear jumpscare', () => {
  it('dims, goes black, lunges past full size and settles, slashes, holds, then dissolves', () => {
    expect(scareFrame(J.dimSec / 2, ON)).toMatchObject({ bear: null, claw: -1 });
    expect(scareFrame(J.dimSec / 2, ON).dim).toBeLessThan(1);
    expect(scareFrame(J.dimSec + J.blackSec / 2, ON)).toMatchObject({ dim: 1, bear: null });
    const scales = Array.from(
      { length: 30 },
      (_, i) => scareFrame(lungeAt() + (i / 29) * J.lungeSec, ON).bear!.scale,
    );
    expect(scales[0]).toBeCloseTo(J.lungeFrom, 2);
    expect(Math.max(...scales)).toBeCloseTo(J.overshoot, 1);
    expect(scales.at(-1)).toBeCloseTo(1, 1);
    // A hard shake at the lunge.
    expect(
      Math.abs(scareFrame(lungeAt() + 0.02, ON).shake.x) +
        Math.abs(scareFrame(lungeAt() + 0.02, ON).shake.y),
    ).toBeGreaterThan(0);
    // The claws draw in from the slash, through every frame, and stay.
    expect(scareFrame(J.slashAtSec - 0.01, ON).claw).toBe(-1);
    expect(scareFrame(J.slashAtSec + slashSpan(), ON).claw).toBe(J.clawFrames - 1);
    expect(scareFrame(1.2, ON).claw).toBe(J.clawFrames - 1);
    // The dissolve: none while it holds, all 16 cells at the end.
    expect(scareFrame(J.holdUntilSec - 0.01, ON).dither).toBe(0);
    const half = scareFrame(J.holdUntilSec + J.dissolveSec / 2, ON).dither;
    expect(half).toBeGreaterThanOrEqual(8);
    expect(half).toBeLessThanOrEqual(9);
    expect(scareFrame(scareLength(ON), ON)).toMatchObject({ dither: 16, done: true });
    expect(scareLength(ON)).toBeCloseTo(1.95);
  });

  it('the sting at the lunge, the swish at the slash; both sounds are in the manifest', () => {
    expect(scareCues(ON)).toEqual([
      { at: lungeAt(), cue: 'sting' },
      { at: J.slashAtSec, cue: 'slash' },
    ]);
    const sounds = (manifest as { sounds: Record<string, { files: string[]; bus: string }> })
      .sounds;
    expect(sounds['mg.jumpscare']).toMatchObject({ files: ['jumpscare-bear'], bus: 'minigame' });
    expect(sounds['mg.jumpscareSlash']).toMatchObject({
      files: ['jumpscare-slash'],
      bus: 'minigame',
    });
  });

  it('Jump scares off: the face shows still for a second, with only the roar', () => {
    expect(scareCues(OFF)).toEqual([{ at: 0, cue: 'roar' }]);
    expect(scareLength(OFF)).toBe(J.offStillSec);
    for (const t of [0, 0.3, 0.9]) {
      expect(scareFrame(t, OFF)).toMatchObject({
        bear: { scale: 1 },
        claw: -1,
        shake: { x: 0, y: 0 },
      });
    }
    expect(scareFrame(J.offStillSec, OFF).done).toBe(true);
  });

  it('Reduced Motion: no lunge and no shake; the slash still draws', () => {
    for (let t = lungeAt(); t < J.holdUntilSec; t += 0.05) {
      const f = scareFrame(t, REDUCED);
      expect(f.bear?.scale).toBe(1);
      expect(f.shake).toEqual({ x: 0, y: 0 });
    }
    expect(scareFrame(J.slashAtSec + slashSpan(), REDUCED).claw).toBe(J.clawFrames - 1);
  });

  it('the catch holds the game while it plays, then the next hiker starts', () => {
    const hold = scareLength(ON);
    let s = newCreepy({ tier: 1, caughtSec: hold }, ['a', 'b'], 3);
    s = { ...s, stage: 'caught', stageTime: 0 };
    s = tick(s, hold - 0.1);
    expect(s.stage).toBe('caught');
    s = tick(s, 0.2);
    expect(s.stage).toBe('search');
    // Without the jumpscare (a demo), the catch is as short as before.
    expect(newCreepy({ tier: 1 }, ['a'], 3).caughtSec).toBe(
      BALANCE.minigames.creepyStation.caughtSec,
    );
  });
});
