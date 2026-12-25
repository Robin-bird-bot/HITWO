/**
 * Where the kit is used (60-phone-controls.md, sections 5 and 7): in Phone
 * mode the game plays on the phone layer (no GPS), the pop-up is the
 * phone's sheet with the phone's Controls rows, the pixel art fills the
 * scene at any zoom, and a GameShell game's hint moves to the left strip.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { flowSteps } from '../gpsStop';
import { TouchInputPic } from '../PhoneSheet';
import layerSource from './PhoneGameLayer.tsx?raw';
import flowSource from '../MinigameFlow.tsx?raw';
import popupSource from '../ChallengePopup.tsx?raw';
import sheetSource from '../PhoneSheet.tsx?raw';
import frameSource from '../usePixelFrame.ts?raw';
import shellSource from '../shell/GameShell.tsx?raw';
import indexSource from './index.ts?raw';

describe('the kit in the minigame flow', () => {
  it('Phone mode plays on the phone layer, with the Gallery’s STOP, and draws no GPS', () => {
    expect(flowSource).toMatch(
      /phone && turned && \(\s*<PhoneGameLayer \{\.\.\.stopFor\(testMode, stage, onStop\)\} sides=\{sides\}>\s*\{playStage\}\s*<\/PhoneGameLayer>/,
    );
    expect(flowSource).toContain('{!phone && (slot || straight) && (');
  });

  it('PLAY on a phone goes straight to playing, so the layer opens with the game in it (63, section 8)', () => {
    // A phone: no TrailMate to turn, no wait either way.
    expect(flowSteps(true)).toEqual({
      play: 'playing',
      playingAfterMs: 0,
      end: 'popup',
      popupAfterMs: 0,
    });
    // A computer keeps the TrailMate's turn, there and back.
    expect(flowSteps(false)).toEqual({
      play: 'turning',
      playingAfterMs: BALANCE.minigames.gps.turnMs,
      end: 'returning',
      popupAfterMs: BALANCE.minigames.gps.returnMs,
    });
    expect(BALANCE.minigames.gps.turnMs).toBe(700);
    // PLAY and the end go by those steps.
    expect(flowSource).toContain('const steps = flowSteps(phone);');
    expect(flowSource).toContain('setStage(steps.play);');
    expect(flowSource).toMatch(/if \(steps\.playingAfterMs > 0\) later\(steps\.playingAfterMs/);
    expect(flowSource).toMatch(
      /if \(steps\.popupAfterMs > 0\) \{[^}]*later\(steps\.popupAfterMs, back\);\s*\} else back\(\);/,
    );
    // The layer shows while turned, and its game is made while playing: on a phone those are the same.
    expect(flowSource).toContain("const turned = stage === 'turning' || stage === 'playing';");
    expect(flowSource).toMatch(
      /const playStage =\s*stage === 'playing' && info && practice\.on \?/,
    );
    // It fades in over [0.18 s], with the loading mark if the game isn't there.
    expect(layerSource).toMatch(
      /<FadeIn\s+className=\{styles\.layer\}\s+data-phone-layer=""\s+sec=\{BALANCE\.phone\.screens\.layerFadeSec\}\s+scale=\{1\}\s+ready=\{children != null && children !== false\}/,
    );
    expect(BALANCE.phone.screens.layerFadeSec).toBe(0.18);
  });

  it('the pop-up is the phone’s sheet in Phone mode, with the demo in its own screen', () => {
    expect(popupSource).toMatch(/if \(phone\) \{\s*return \(\s*<PhoneSheet/);
    expect(flowSource).toContain(
      "{...(phone ? { demo: stage === 'popup' ? demo : null, practice: demoPractice } : {})}",
    );
    // Only the phone's rows (the computer's until a game has them), never both.
    expect(sheetSource).toContain('popup?.phoneControls');
    for (const tab of ['HOW TO PLAY', 'CONTROLS', 'PREPARE']) expect(sheetSource).toContain(tab);
    // PLAY with the game's own triangle (63-phone-patch.md, section 5.1).
    expect(sheetSource).toContain('PLAY <Tri dir="right" />');
    expect(sheetSource).toContain('`PREPARE · ${filled}`');
  });

  it('the phone’s Controls rows draw a stick, a button or a finger before their words', () => {
    const html = (input: Parameters<typeof TouchInputPic>[0]['input']) =>
      renderToStaticMarkup(createElement(TouchInputPic, { input }));
    expect(html({ stick: 'LEFT' })).toContain('Left stick');
    expect(html({ stick: 'LEFT' })).toContain('<circle');
    expect(html({ finger: 'Drag anywhere' })).toContain('Drag anywhere');
    expect(html({ swipe: '↑' })).toContain('Swipe ↑');
    expect(html({ gesture: 'Double tap' })).toContain('Double tap');
    expect(html({ button: 'JUMP' })).toContain('JUMP');
    expect(html({ button: 'JUMP' })).not.toContain('<svg');
  });

  it('the pixel art fills the scene at any zoom in Phone mode', () => {
    expect(frameSource).toContain('const whole = measure && !phone;');
    expect(frameSource).toContain('return whole ? frame : FILL;');
  });

  it('a GameShell game’s hint moves to the left strip', () => {
    expect(shellSource).toContain('const hintInStrip = usePhoneHint(hint);');
    expect(shellSource).toContain('{hint && !hintInStrip &&');
  });

  it('the kit says how a game adds its scheme', () => {
    expect(indexSource).toContain('How a game adds its scheme');
    for (const name of ['usePhoneInput', 'useGameGestures', 'usePhoneChoice', 'PhoneScheme'])
      expect(indexSource).toContain(name);
  });
});
