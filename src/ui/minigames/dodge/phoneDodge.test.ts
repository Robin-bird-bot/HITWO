/**
 * Dodge on a phone (60-phone-controls.md, section 8.3; words from
 * 59-60-game-text.md): the MOVE stick or DRAG, the pop-up's rows and switch,
 * and DRAG's trackpad math.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { DODGE_POPUP } from '../../../minigames/popups/movement';
import { controlsFor } from '../phone';
import { addDrag, dragInput, PHONE } from './phoneDodge';
import dodgeSource from './Dodge.tsx?raw';

const PD = BALANCE.phone.dodge;

describe('Dodge on a phone (section 8.3)', () => {
  it('STICK: the left strip’s MOVE stick; DRAG: nothing in the strips, a drag on the game', () => {
    expect(PHONE.game).toBe('dodge');
    expect(controlsFor(PHONE.left, 'stick')).toEqual([
      { kind: 'stick', id: 'move', label: 'MOVE', when: 'stick' },
    ]);
    expect(controlsFor(PHONE.left, 'drag')).toEqual([]);
    expect(controlsFor(PHONE.right, 'stick')).toEqual([]);
    expect(PHONE.onGame?.map((g) => [g.gesture, g.when])).toEqual([['drag', 'drag']]);
  });

  it('the pop-up: MOVE: Left stick (STICK) · MOVE: Drag anywhere (DRAG), and the switch’s lines', () => {
    expect(DODGE_POPUP.phoneControls).toEqual([
      { action: 'MOVE', inputs: [{ stick: 'LEFT' }], when: 'stick' },
      { action: 'MOVE', inputs: [{ finger: 'Drag anywhere' }], when: 'drag' },
    ]);
    expect(DODGE_POPUP.phoneSwitch).toEqual({
      action: 'MOVE',
      picks: [
        { id: 'stick', word: 'STICK', line: 'The left stick moves your heart.' },
        { id: 'drag', word: 'DRAG', line: 'Drag anywhere: your heart moves with your finger.' },
      ],
    });
    // Every phone row has a pick of the switch, and the switch sits on a row.
    for (const r of DODGE_POPUP.phoneControls!) expect(['stick', 'drag']).toContain(r.when);
    expect(DODGE_POPUP.phoneControls!.map((r) => r.action)).toContain('MOVE');
  });

  it('the computer’s row has no finger: the rows are by device, never both', () => {
    expect(
      DODGE_POPUP.controls.flatMap((c) => c.inputs).some((i) => i !== 'or' && 'finger' in i),
    ).toBe(false);
  });

  it('DRAG moves [1.2]× the finger, and waits at most [0.25 s] of walking', () => {
    const most = 80 * PD.dragCatchUpSec;
    expect(addDrag({ x: 0, y: 0 }, { x: 5, y: 0 }, most)).toEqual({ x: 5 * PD.dragGain, y: 0 });
    const capped = addDrag({ x: 0, y: 0 }, { x: 0, y: -100 }, most);
    expect(capped.y).toBeCloseTo(-most);
  });

  it('DRAG walks what waits at the heart’s top speed', () => {
    // Far to go: full speed this frame, the rest waits.
    const far = dragInput({ x: 10, y: 0 }, 1 / 60, 80);
    expect(far.input.x).toBeCloseTo(1);
    expect(far.rest.x).toBeCloseTo(10 - 80 / 60);
    // A little to go: a slower step that gets there.
    const near = dragInput({ x: 0, y: 0.5 }, 1 / 60, 80);
    expect(near.input.y).toBeCloseTo(0.5 / (80 / 60));
    expect(Math.hypot(near.rest.x, near.rest.y)).toBeCloseTo(0);
    // No time passed: nothing moves.
    expect(dragInput({ x: 3, y: 0 }, 0, 80)).toEqual({
      input: { x: 0, y: 0 },
      rest: { x: 3, y: 0 },
    });
  });

  it('the game reads the stick or the drag in Phone mode, and the demo moves the knob', () => {
    expect(dodgeSource).toContain('usePhoneInput(PHONE, { active: byId(game.active) })');
    expect(dodgeSource).toContain("ph.choice === 'drag'");
    expect(dodgeSource).toContain("ph.stick('move')");
    expect(dodgeSource).toContain("ph.mirror('move', input)");
    expect(dodgeSource).toMatch(/useGameGestures\(\s*sceneRef/);
  });
});
