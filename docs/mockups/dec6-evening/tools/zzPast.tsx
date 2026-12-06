/* Temporary mock-up (not for the repo): the Gallery's fourth tile and the Past Hikes window. */
import type { CSSProperties } from 'react';
import { ParchWindow } from './ui/parchment/ParchWindow';
import parch from './ui/parchment/parchment.module.css';
import { GALLERY_CHOICES } from './ui/menu/menuFlow';
import { MenuIcon } from './ui/menu/menuIcons';
import menu from './ui/menu/menuWindows.module.css';
import { asset } from './config/assets';

const BG = (
  <img src={`${import.meta.env.BASE_URL}zz/menu.png`} alt="" style={{ position: 'fixed', inset: 0, width: 1600, height: 1000 }} />
);

function PastIcon({ size = 52 }: { size?: number }) {
  // A peak with a flag over a little score sheet.
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 20 L9 9 L13 15 L15.5 12 L21.5 20 Z" />
      <path d="M9 9 V3 L13 4.5 L9 6" />
      <path d="M6 17h4M14 17h3" />
    </svg>
  );
}

export function ChooserMock() {
  const choices = [
    ...GALLERY_CHOICES,
    { id: 'past', name: 'Past Hikes', line: 'Every hike this pass finished, with its score board.', color: '#B5533C' },
  ];
  return (
    <>
      {BG}
      <ParchWindow kicker="GALLERY · WYATT" kickerColor="#2F6FA8" title="What Do You Want to See?" box={{ left: 330, top: 110, width: 940, height: 760 }} onClose={() => {}}>
        <div className={menu.modes}>
          {choices.map((c) => (
            <button key={c.id} type="button" className={menu.mode} style={{ '--c': c.color } as CSSProperties}>
              <span className={menu.ic}>{c.id === 'past' ? <PastIcon /> : <MenuIcon name={c.id as 'art'} size={52} />}</span>
              <span className={menu.txt}>
                <b>{c.name}</b>
                <small>{c.line}</small>
              </span>
              <span className={`${menu.pix} ${menu.side}`}>▶</span>
            </button>
          ))}
        </div>
        <div className={menu.foot}>
          <button type="button" className={parch.btn}>
            ◀ Back
          </button>
        </div>
      </ParchWindow>
    </>
  );
}

const CSS = `
.ph-wrap { display:flex; gap:22px; margin-top:18px; height:640px; }
.ph-list { width:560px; display:flex; flex-direction:column; gap:10px; overflow:hidden; }
.ph-row { position:relative; display:flex; align-items:center; gap:14px; padding:10px 12px 10px 14px; background:#fbf5e6; border:3px solid #2b2520; border-radius:4px; box-shadow:0 4px 0 #2b2520; }
.ph-row[data-on] { background:#fff; outline: 4px solid #e9b44c; outline-offset: 2px; }
.ph-when { width:66px; text-align:center; font: 400 13px var(--font-pixel); color:#6e5a44; letter-spacing:1px; line-height:1.3; }
.ph-when b { display:block; font: 400 24px var(--font-pixel); color:#2b2520; }
.ph-mid { flex:1; min-width:0; }
.ph-res { display:inline-block; padding:3px 8px 4px; border-radius:4px; font: 400 12px var(--font-pixel); letter-spacing:1.5px; color:#fff6e4; }
.ph-res[data-k='summit'] { background:#2e7d6b; }
.ph-res[data-k='over'] { background:#8a3b2e; }
.ph-res[data-k='lost'] { background:#9c9585; }
.ph-line { margin-top:5px; font: 400 13px 'Pixelify Sans', monospace; color:#4a3e30; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ph-party { display:flex; margin-top:6px; }
.ph-party img { width:34px; height:34px; border-radius:50%; object-fit:cover; object-position:62% 28%; transform: scale(1); margin-right:-6px; box-shadow: 0 0 0 2px #fbf5e6, 0 0 0 4px var(--c); background:#ddd; }
.ph-grade { width:62px; height:54px; display:flex; align-items:center; justify-content:center; border-radius:6px; font: 400 30px var(--font-pixel); color:#fff6e4;
  box-shadow: inset 0 0 0 3px rgba(255,255,255,.35), 0 0 0 3px #2b2140, 0 4px 0 3px rgba(0,0,0,.3); rotate:-3deg; text-shadow: 0 2px 0 rgba(0,0,0,.3); }
.ph-board { flex:1; position:relative; background:#fff6e4; border:3px solid #2b2520; border-radius:10px; box-shadow:0 6px 0 #2b2520; padding:20px 24px 18px; }
.ph-bh { font: 400 26px var(--font-pixel); letter-spacing:2px; color:#2b2520; }
.ph-bs { font: 400 14px var(--font-pixel); letter-spacing:3px; color:#7a5a3a; margin-top:4px; }
.ph-r { display:flex; align-items:center; gap:10px; height:52px; border-bottom: 2px dashed #d9ccb0; }
.ph-r > span:first-child { flex:1; font: 400 18px var(--font-pixel); letter-spacing:1.5px; color:#2b2520; }
.ph-r i { font: 400 18px var(--font-pixel); color:#7a4a2a; font-style:normal; letter-spacing:1px; }
.ph-r .ph-grade { width:58px; height:40px; font-size:20px; }
.ph-ov { display:flex; align-items:center; justify-content:center; gap:24px; margin-top:16px; }
.ph-ov b { display:block; font: 400 26px var(--font-pixel); letter-spacing:3px; color:#2b2520; }
.ph-ov small { display:block; font: 400 13px var(--font-pixel); letter-spacing:2px; color:#7a5a3a; }
.ph-ov .ph-grade { width:100px; height:70px; font-size:40px; }
.ph-note { position:absolute; left:24px; right:24px; bottom:14px; display:flex; justify-content:space-between; align-items:center; font: 400 13px 'Pixelify Sans', monospace; color:#6e5a44; }
.ph-btn { padding:10px 16px; border:3px solid #2b2520; border-radius:6px; background:#fbf5e6; box-shadow:0 4px 0 #2b2520; font: 400 15px var(--font-pixel); letter-spacing:1.5px; color:#2b2520; }
`;

const GRADE: Record<string, string> = {
  'A+': '#2e9e57',
  A: '#4fb565',
  B: '#23a39e',
  C: '#c9a22b',
  D: '#e07a2b',
  F: '#d2443a',
  P: 'linear-gradient(#ffe58a, #f2b632)',
};
const Grade = ({ l }: { l: string }) => (
  <span className="ph-grade" style={{ background: GRADE[l] ?? GRADE.F, ...(l === 'P' ? { color: '#2b2140', textShadow: 'none' } : {}) }}>{l}</span>
);
const P = (n: string) => asset(`portraits/${n}.png`);
const PARTY = [
  ['wyatt', '#E5624A'],
  ['mom', '#4A8FD8'],
  ['ellie', '#E9B44C'],
  ['finn', '#9A6BD0'],
];

export function PastMock() {
  const hikes = [
    { d: 'DEC', n: '6', res: 'summit', resT: 'SUMMIT REACHED', line: 'MEDIUM · 19 DAYS · Lake Country → Boreal Forest → Alpine', g: 'A', on: true },
    { d: 'DEC', n: '5', res: 'over', resT: 'HIKE ABANDONED', line: 'MEDIUM · 11 DAYS · Meadow → Painted Hills', g: 'D' },
    { d: 'DEC', n: '4', res: 'summit', resT: 'SUMMIT REACHED', line: 'EASY · 15 DAYS · Meadow → Marshland → Lava Lands', g: 'B' },
    { d: 'DEC', n: '3', res: 'summit', resT: 'SUMMIT REACHED', line: 'EASY · 16 DAYS · Lake Country → Autumn Hardwoods → Glacier Fields', g: 'A+' },
    { d: 'DEC', n: '2', res: 'over', resT: 'HIKE ABANDONED', line: 'MEDIUM · 7 DAYS · Meadow', g: 'F' },
  ];
  const rows: [string, string, string][] = [
    ['CHALLENGES PASSED', '39/46 ×1.8', 'A'],
    ['CAPS COLLECTED', '81 / 75', 'P'],
    ['ITEMS CRAFTED', '12 / 15', 'B'],
    ['PARTY LEVEL', '10 / 10', 'P'],
    ['DAYS', '19 / 18', 'A'],
    ['INJURIES SUSTAINED', '−3', 'A'],
    ['HIKERS ABANDONED', '0', 'P'],
  ];
  return (
    <>
      {BG}
      <style>{CSS}</style>
      <ParchWindow kicker="GALLERY · WYATT" kickerColor="#B5533C" title="Past Hikes" box={{ left: 100, top: 60, width: 1400, height: 880 }} onClose={() => {}}>
        <div className="ph-wrap">
          <div className="ph-list">
            {hikes.map((h) => (
              <div key={h.n} className="ph-row" {...(h.on ? { 'data-on': true } : {})}>
                <div className="ph-when">
                  {h.d}
                  <b>{h.n}</b>
                </div>
                <div className="ph-mid">
                  <span className="ph-res" data-k={h.res}>{h.resT}</span>
                  <div className="ph-line">{h.line}</div>
                  <div className="ph-party">
                    {PARTY.map(([p, c]) => (
                      <img key={p} src={P(p!)} alt="" style={{ '--c': c } as CSSProperties} />
                    ))}
                  </div>
                </div>
                <Grade l={h.g} />
              </div>
            ))}
          </div>
          <div className="ph-board">
            <div className="ph-bh">SUMMIT REACHED</div>
            <div className="ph-bs">MOUNT JEFFERSON · DAY 19 · DEC 6</div>
            <div style={{ marginTop: 12 }}>
              {rows.map(([n, v, g]) => (
                <div key={n} className="ph-r">
                  <span>{n}</span>
                  <i>{v}</i>
                  <Grade l={g} />
                </div>
              ))}
            </div>
            <div className="ph-ov">
              <div style={{ textAlign: 'right' }}>
                <b>OVERALL</b>
                <small>ON MEDIUM</small>
              </div>
              <Grade l="A" />
            </div>
            <div className="ph-note">
              <span>Saved the moment the hike ended.</span>
              <span className="ph-btn">▶ WATCH THE SUMMIT AGAIN</span>
            </div>
          </div>
        </div>
      </ParchWindow>
    </>
  );
}
