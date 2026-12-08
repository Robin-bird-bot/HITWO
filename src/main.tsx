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
import { startAudio } from './audio/start';
import { PassLooks } from './ui/hikers/PassLooks';

startAudio();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    {/* The picked pass's card art for every screen (55, section 15.4). */}
    <PassLooks>
      <App />
    </PassLooks>
  </StrictMode>,
);
