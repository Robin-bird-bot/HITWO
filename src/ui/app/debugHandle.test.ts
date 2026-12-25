/** The WebKit memory tool's handle (75-phone-memory-for-real.md, section 7.1). */
import { describe, expect, it } from 'vitest';
import main from '../../main.tsx?raw';
import audit from '../../../docs/design/71-phone-select-and-audit.md?raw';

describe('75 §7: window.__hitwo', () => {
  it('is set only with ?debug or the dev server, as the stores, typed unknown', () => {
    expect(main).toMatch(
      /if \(debugEnabled\(\)\) \{\s*const w = window as unknown as \{ __hitwo\?: unknown; __aud\?: unknown \};\s*w\.__hitwo = \{ gameStore, passStore, onlineStore \};/,
    );
  });

  it('the decoded audio the tool’s marks read: music and sounds', () => {
    expect(main).toMatch(/return music\.memory\(\)\.mb \+ audio\.memory\(\)\.mb;/);
    expect(main).toMatch(/return music\.memory\(\)\.n \+ audio\.memory\(\)\.n;/);
  });

  it('spec 71’s audit checklist has the three new lines', () => {
    expect(audit).toContain('no CSS `filter` inside a scaled-down box on the phone stage');
    expect(audit).toContain("nothing keeps decoded audio it isn't playing");
    expect(audit).toContain('a screen that covers the map stops the map');
  });
});
