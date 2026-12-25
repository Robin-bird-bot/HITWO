import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/dm-sans';
// The illustrated map's place names (Phase 10.5).
import '@fontsource/fraunces/latin-600-italic.css';
// The TrailMate item cards' text (31-trailmate-item-cards.md, section 1).
import '@fontsource/pixelify-sans/latin-400.css';
// The trail passes and the menu's small labels (46-menu-and-trail-passes.md, section 2.2).
import '@fontsource/pixelify-sans/latin-700.css';
// The station's sign at check-in (36-phase-12b.md, section 6).
import '@fontsource/alfa-slab-one/latin-400.css';
import './styles/tokens.css';
import './styles/global.css';
import { App } from './App';
import { BookletLayer } from './ui/booklet/BookletWindow';
import { audio } from './audio/engine';
import { music } from './audio/musicPlayer';
import { startAudio } from './audio/start';
import { setDayOverride } from './store/dailyDay';
import { gameStore, passStore } from './ui/app/gameStore';
import { onlineStore } from './ui/online/onlineStore';
import { debugEnabled } from './ui/debug/debugEnabled';
import { PassLooks } from './ui/hikers/PassLooks';

startAudio();

// Debug's `?day=YYYY-MM-DD` (76-daily-paths-geocache-and-gallery.md, section 1.5): the Daily's
// day for the menu's row, the window, START and the try count.
if (debugEnabled()) setDayOverride(new URLSearchParams(window.location.search).get('day'));

/*
 * The WebKit memory tool's handle (75-phone-memory-for-real.md, section 7.1), only with
 * `?debug` or on the dev server: the stores, and the decoded audio its marks read
 * (`tools/webkit-memory/`). Nothing in the game reads either.
 */
if (debugEnabled()) {
  const w = window as unknown as { __hitwo?: unknown; __aud?: unknown };
  w.__hitwo = { gameStore, passStore, onlineStore };
  w.__aud = {
    get mb() {
      return music.memory().mb + audio.memory().mb;
    },
    get n() {
      return music.memory().n + audio.memory().n;
    },
  };
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    {/* The picked pass's card art for every screen (55, section 15.4). */}
    <PassLooks>
      <App />
      {/* The booklet, over every screen while it's open (78-the-booklet.md, section 2). */}
      <BookletLayer />
    </PassLooks>
  </StrictMode>,
);
