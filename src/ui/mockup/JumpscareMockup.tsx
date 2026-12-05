/**
 * The bear jumpscare on its own (dev only), for checking it without waiting
 * for a bear: `#mockup-jumpscare` (48-hikers-games-and-gallery.md, section 7).
 * PLAY runs it on a dark station screen; the switches try it with Jump
 * scares off and with Reduced Motion.
 */
import { useState } from 'react';
import { PixelScreen } from '../minigames/PixelScreen';
import { Jumpscare } from '../minigames/creepyStation/Jumpscare';

export function JumpscareMockup() {
  const [run, setRun] = useState(0);
  const [on, setOn] = useState(true);
  const [reduced, setReduced] = useState(false);
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: '#111a10',
        color: '#f1eadb',
        font: '14px system-ui',
      }}
    >
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', padding: 12 }}>
        <button type="button" onClick={() => setRun((n) => n + 1)}>
          PLAY
        </button>
        <label>
          <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /> Jump
          scares
        </label>
        <label>
          <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} />{' '}
          Reduced Motion
        </label>
      </div>
      <div style={{ position: 'absolute', left: 0, top: 56, width: 1280, height: 960 }}>
        <PixelScreen measure>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              width: 320,
              height: 240,
              background: '#0b1209',
            }}
          >
            {run > 0 && <Jumpscare key={`${run}-${on}-${reduced}`} options={{ on, reduced }} />}
          </div>
        </PixelScreen>
      </div>
    </div>
  );
}
