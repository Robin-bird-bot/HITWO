/* Throwaway mock-up route for spec 56 (Custom mode). Not for the repo. #zz-custom?tab=challenges|trail|survival|minigames
   Dec 8 (second pass): no Woods Monster rule; the tier rule gains III → IV → V; Survival gains the party's starting level;
   the biome picker lists the Nightmare Lands. */
import type { CSSProperties, ReactNode } from 'react';
import { ParchWindow } from './ui/parchment/ParchWindow';
import parch from './ui/parchment/parchment.module.css';
import { asset } from './config/assets';
import { GALLERY_TILES } from './minigames/galleryTiles';
import { CATEGORIES } from './minigames/types';

const Q = new URLSearchParams(location.hash.split('?')[1] ?? '');
const TAB = Q.get('tab') ?? 'challenges';
const GREY = '#53636F';

const TABS = [
  { id: 'trail', name: 'Trail', c: '#2E7D6B', dot: TAB === 'trail' ? 'gold' : TAB === 'minigames' ? null : null },
  { id: 'challenges', name: 'Challenges', c: '#C1502E', dot: TAB === 'challenges' ? 'gold' : null },
  { id: 'survival', name: 'Survival', c: '#B23A48', dot: TAB === 'survival' ? 'gold' : null },
  { id: 'shops', name: 'Shops', c: '#D99A2B', dot: null },
  { id: 'weather', name: 'Weather & Nights', c: '#2F6FA8', dot: TAB === 'trail' ? 'gold' : null },
  { id: 'minigames', name: 'Minigames', c: '#7A5AA6', dot: TAB === 'minigames' ? 'red' : null },
  { id: 'items', name: 'Items', c: '#8A6A3E', dot: null },
  { id: 'twists', name: 'Twists', c: '#A23B72', dot: TAB === 'twists' ? 'gold' : null },
] as const;

function TabIcon({ id }: { id: string }) {
  const s = { fill: 'none', stroke: '#fff6e4', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const p: Record<string, ReactNode> = {
    trail: <><path d="M3 20 L10 8 L14 14 L17 10 L22 20 Z" {...s} /><path d="M8.2 11 L10 12.5 L11.6 10.6" {...s} /></>,
    challenges: <><path d="M12 3 L22 20 H2 Z" {...s} /><path d="M12 9 V14" {...s} /><circle cx={12} cy={17} r={0.6} {...s} /></>,
    survival: <><path d="M12 20 C4 14 3 9 6 6.5 C8.5 4.5 11 6 12 8 C13 6 15.5 4.5 18 6.5 C21 9 20 14 12 20 Z" {...s} /><path d="M9 12 H15 M12 9 V15" {...s} /></>,
    shops: <><path d="M5 9 H19 L18 21 H6 Z" {...s} /><path d="M9 9 V7 A3 3 0 0 1 15 7 V9" {...s} /></>,
    weather: <><path d="M7 18 H17 A4 4 0 0 0 16 10 A5 5 0 0 0 6.5 11.5 A3.3 3.3 0 0 0 7 18 Z" {...s} /><path d="M18 3 A4 4 0 0 0 22 8 A4.5 4.5 0 0 1 18 3 Z" {...s} /></>,
    minigames: <><rect x={2.5} y={7} width={19} height={11} rx={5} {...s} /><path d="M7 11 V14 M5.5 12.5 H8.5" {...s} /><circle cx={16} cy={11.5} r={0.6} {...s} /><circle cx={18} cy={14} r={0.6} {...s} /></>,
    items: <><path d="M7 7 H17 A2 2 0 0 1 19 9 V20 H5 V9 A2 2 0 0 1 7 7 Z" {...s} /><path d="M9 7 V5 H15 V7 M5 13 H19" {...s} /></>,
    twists: <><path d="M4 7 C9 7 9 17 14 17 H20" {...s} /><path d="M4 17 C9 17 9 7 14 7 H20" {...s} /><path d="M17 4 L20 7 L17 10 M17 14 L20 17 L17 20" {...s} /></>,
  };
  return <svg viewBox="0 0 24 24" width={38} height={38}>{p[id]}</svg>;
}

function Seg({ opts, on }: { opts: readonly string[]; on: number }) {
  return (
    <span className="cseg">
      {opts.map((o, i) => (
        <button key={o} type="button" data-on={i === on || undefined}>{o}</button>
      ))}
    </span>
  );
}

function Rule({ label, opts, on, line, medium }: { label: string; opts: readonly string[]; on: number; line: string; medium?: string }) {
  return (
    <div className="rule">
      <div className="ruleTop">
        <span className="rlabel">{label}</span>
        {medium && <span className="med">MEDIUM: {medium}</span>}
      </div>
      <Seg opts={opts} on={on} />
      <p className="rline">{line}</p>
    </div>
  );
}

function ChallengesPane() {
  return (
    <>
      <Rule label="CHALLENGES" opts={['2', '3', '4', '5', '6', '7', '8', '9', 'EVERY TILE']} on={5} line="How many tiles hold a challenge, in 10 tiles." medium="5 IN 10" />
      <Rule label="CHALLENGE TIER" opts={['2 EASIER', '1 EASIER', 'AS THE BIOME', '1 HARDER', '2 HARDER', 'III → IV → V', 'ALWAYS V']} on={3} line="Every challenge's tier, moved from the biome's usual. III → IV → V is Black Diamond's: the trail in thirds." medium="AS THE BIOME" />
      <Rule label="OPPORTUNITIES" opts={['0', '1', '2', '3']} on={0} line="Extra opportunity tiles in each biome." />
    </>
  );
}

const BIOMES: { id: string; name: string; still?: string; color: string }[] = [
  { id: 'highDesert', name: 'High Desert', still: 'highDesert', color: '#C98A4B' },
  { id: 'random', name: 'Random', color: '#6E5A44' },
  { id: 'nightmareLands', name: 'Nightmare Lands', still: 'nightmareLands', color: '#5A4A44' },
];
const PICK: [string, string][] = [
  ['Random', '#6E5A44'], ['Meadow', '#7FA66A'], ['Oregon Coast', '#4E9A9D'], ['High Desert', '#D9A066'], ['Lake Country', '#5E8FB8'],
  ['Boreal Forest', '#2F5B4D'], ['Marshland', '#6E9C7E'], ['Painted Hills', '#B86A8A'], ['Autumn Hardwoods', '#D98A3A'],
  ['Alpine', '#BFD3E6'], ['Lava Lands', '#C1502E'], ['Glacier Fields', '#8FC4D9'], ['Nightmare Lands', '#5A4A44'],
];

function TrailPane() {
  return (
    <>
      <Rule label="BIOMES" opts={['1', '2', '3']} on={2} line="Pick each biome, or leave it Random." medium="2" />
      <div className="biomes">
        {BIOMES.map((b, i) => (
          <div key={i} className="biome" data-random={b.id === 'random' || undefined}>
            <div className="bpic" style={{ background: b.color }}>
              {b.still ? <img src={asset(`menu/maps/${b.still}.webp`)} alt="" /> : <span className="q">?</span>}
              <span className="bchange">CHANGE ▾</span>
            </div>
            <b>{b.name}</b>
            <small>BIOME {i + 1}{b.id === 'random' ? ' · FROM THE MIDDLE BIOMES' : b.id === 'nightmareLands' ? ' · BURNED' : ''}</small>
            {b.id === 'nightmareLands' && <small className="burn">ABUNDANCE DROPS ×2</small>}
            {i === 1 && (
              <div className="picker">
                {PICK.map(([n, c]) => (
                  <span key={n} className="pk" data-on={n === 'Random' || undefined}><i style={{ background: c }} />{n.toUpperCase()}</span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <Rule label="TILES A BIOME" opts={['4', '5', '6', '7', '8', '9']} on={4} line="How many rows of tiles each biome has between its trailhead and checkpoint." medium="7" />
    </>
  );
}

function SurvivalPane() {
  return (
    <>
      <Rule label="INJURIES" opts={['THE 1ST', 'THE 2ND', 'THE 3RD', 'THE 4TH']} on={1} line="Which injury passes a hiker out." medium="THE 3RD" />
      <Rule label="APPETITE EACH PHASE" opts={['0', '1', '2']} on={0} line="Appetite every hiker loses at the end of every phase." />
      <Rule label="LUCK" opts={['−2', '−1', '0', '+1', '+2']} on={2} line="Added to every hiker's Luck when scavenging and crafting." />
      <Rule label="RARE FINDS" opts={['MUCH RARER', 'RARER', 'USUAL', 'MORE', 'MANY MORE']} on={2} line="How often scavenging turns up something above Common." />
      <Rule label="PACKING" opts={['+2 ITEMS', '+1', 'USUAL', 'AT MOST 3', 'AT MOST 2']} on={2} line="How many items the packing machine lets each hiker take." />
      <Rule label="THE PARTY STARTS AT" opts={['LEVEL 0', '1', '2', '3', '4', '5']} on={2} line="With 2 points a level to spend before the first step. Black Diamond starts at Level 3." medium="LEVEL 0" />
    </>
  );
}

const TWISTS: [string, string, string[], number, string[]][] = [
  ['RANDOM MODE', 'Any challenge can be any tier, from any biome.', ['OFF', 'ON'], 1, ['', '×1.15']],
  ['SMOG', 'Smog each afternoon and night. Perma Smog: in the morning too.', ['OFF', 'SMOG', 'PERMA SMOG'], 1, ['', '×1.1', '×1.2']],
  ['ENERGY DRAIN', 'Every hiker loses Energy at the end of every phase.', ['OFF', '−1 A PHASE', '−2 A PHASE'], 0, ['', '×1.1', '×1.2']],
  ['QUALITY CONTROL', 'Every item −2 Quality. Garbage Mode: every item is Quality 1.', ['OFF', 'QUALITY CONTROL', 'GARBAGE MODE'], 1, ['', '×1.1', '×1.2']],
  ['BURNED WOODS', 'Abundance drains twice as fast everywhere (Scorched: three times).', ['OFF', 'BURNED', 'SCORCHED'], 0, ['', '×1.1', '×1.2']],
  ['HEAVY PACKS', 'Each bag holds fewer items.', ['OFF', '−1 SLOT', '−2 SLOTS'], 0, ['', '×1.05', '×1.1']],
  ['FRAGILE GEAR', 'Clothes wear out twice as fast (Paper Thin: three times).', ['OFF', 'FRAGILE', 'PAPER THIN'], 0, ['', '×1.05', '×1.1']],
  ['CLOSED SHOPS', 'Ranger stations sell nothing. The Merchant still comes.', ['OFF', 'ON'], 0, ['', '×1.1']],
  ['ONE LIFE', 'A hiker who passes out is out of the hike.', ['OFF', 'ON'], 0, ['', '×1.15']],
  ['NO TENDING', 'Tend can\u2019t be used.', ['OFF', 'ON'], 0, ['', '×1.05']],
  ['SPEED HIKE', 'Reach the summit in time, or the hike ends.', ['OFF', 'ON'], 0, ['', '×1.1']],
];
const HELPERS: [string, string, number, string][] = [
  ['PERFECTION TRACKER', 'A window with what each row needs for a perfect grade, and where you are.', 1, '×0.85'],
  ['NO NIGHT EVENTS', 'Nothing happens to hikers in the night.', 0, '×0.7'],
  ['ALL CRAFTING REVEALED', 'All 9 crafting cards face up, not just the 3 you flip.', 0, '×0.85'],
  ['BETTER CRAFTING LUCK', 'Higher-tier items come up more when crafting.', 0, '×0.85'],
  ['MAP REVEALED', 'Every tile\u2019s nodes and challenges show from the start.', 0, '×0.75'],
];
function TwistsPane() {
  return (
    <>
      <div className="twHead"><span>TWISTS <b>×1.39</b></span><span>HELPERS <b>×0.85</b></span><span className="twAll">GOLDEN CAPS <b>×1.18</b></span></div>
      <div className="mgScroll">
        <h5 className="twSec">TWISTS · HARDER, MORE GOLDEN CAPS</h5>
        {TWISTS.map(([n, line, opts, on, mult]) => (
          <div key={n} className="tw">
            <div className="twL"><span className="rlabel">{n}</span><span className="twLine">{line}</span></div>
            <Seg opts={opts} on={on} />
            <span className="twX" data-on={on > 0 || undefined}>{on > 0 ? mult[on] : mult[1]}</span>
          </div>
        ))}
        <h5 className="twSec">HELPERS · EASIER, FEWER GOLDEN CAPS</h5>
        {HELPERS.map(([n, line, on, mult]) => (
          <div key={n} className="tw">
            <div className="twL"><span className="rlabel">{n}</span><span className="twLine">{line}</span></div>
            <Seg opts={['OFF', 'ON']} on={on} />
            <span className="twX help" data-on={on > 0 || undefined}>{mult}</span>
          </div>
        ))}
      </div>
    </>
  );
}

const OFF = new Set(['bee-attack', 'wasp-nest', 'snake-slots', 'falling-rocks', 'thin-ice', 'cracked-pots']);
function MinigamesPane() {
  const cats = CATEGORIES.filter((c) => c.id !== 'opportunity').slice(0, 3);
  const total = GALLERY_TILES.filter((t) => t.kind !== 'game').length;
  return (
    <>
      <div className="mgHead">
        <span className="count">{total - 6} OF {total} ON</span>
        <button type="button" className="mini">ALL ON</button>
        <button type="button" className="mini">ALL OFF</button>
      </div>
      <div className="mgScroll">
        {cats.map((c, ci) => {
          const tiles = GALLERY_TILES.filter((t) => t.category === c.id && t.kind !== 'game').slice(0, ci === 0 ? 14 : 7);
          return (
            <div key={c.id} className="mgCat">
              <h5>{c.name.toUpperCase()}<span><button type="button" className="mini">ALL</button><button type="button" className="mini">NONE</button></span></h5>
              <div className="grid">
                {tiles.map((t, i) => {
                  const off = OFF.has(t.key) || (ci === 0 && i === 3) || (ci === 1 && i === 2);
                  const closed = ci === 2 && i >= 5;
                  return (
                    <div key={t.key} className="tile" data-off={off || undefined} data-closed={closed || undefined}>
                      <div className="tpic">
                        {closed ? <span className="q">???</span> : <img src={asset(`posters/${t.key}.webp`)} alt="" onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />}
                        <span className="sw" data-on={!off || undefined}><i /></span>
                      </div>
                      <span className="tname">{closed ? '???' : t.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

const PANES: Record<string, { title: string; line: string; c: string; body: ReactNode; h: number; words: string; caps: ReactNode }> = {
  challenges: {
    title: 'Challenges', line: 'How many challenges there are, and how hard.', c: '#C1502E', body: <ChallengesPane />, h: 1.4, words: 'BETWEEN MEDIUM AND HARD',
    caps: <>HALF GOLDEN CAPS · ABOUT <b>23</b> FOR A B, <b>28</b> FOR AN A</>,
  },
  survival: {
    title: 'Survival', line: 'Injuries, hunger, luck and what you start with.', c: '#B23A48', body: <SurvivalPane />, h: 1.0, words: 'ABOUT MEDIUM',
    caps: <>HALF GOLDEN CAPS · ABOUT <b>20</b> FOR A B, <b>25</b> FOR AN A</>,
  },
  trail: {
    title: 'Trail', line: 'Where you hike, and how long each biome is.', c: '#2E7D6B', body: <TrailPane />, h: 1.2, words: 'ABOUT MEDIUM',
    caps: <>HALF GOLDEN CAPS · ABOUT <b>37</b> FOR A B, <b>46</b> FOR AN A</>,
  },
  twists: {
    title: 'Twists', line: 'Extra rules: twists for more golden caps, helpers for fewer.', c: '#A23B72', body: <TwistsPane />, h: 1.0, words: 'ABOUT MEDIUM',
    caps: <>HALF GOLDEN CAPS · ×1.18 · ABOUT <b>24</b> FOR A B, <b>30</b> FOR AN A</>,
  },
  minigames: {
    title: 'Minigames', line: 'Which minigames can come up as challenges.', c: '#7A5AA6', body: <MinigamesPane />, h: 1.0, words: 'ABOUT MEDIUM',
    caps: <span className="nocaps">NO GOLDEN CAPS · 6 MINIGAMES ARE OFF</span>,
  },
};

function Meter({ h, words }: { h: number; words: string }) {
  const lo = -1, hi = 3.5, W = 520;
  const x = (v: number) => ((v - lo) / (hi - lo)) * W;
  return (
    <div className="meter">
      <div className="mTop"><span className="rlabel">HARDNESS</span><b>{h.toFixed(1)}</b><span className="mwords">{words}</span></div>
      <div className="bar" style={{ width: W }}>
        <div className="fill" style={{ width: x(h) }} />
        {(['#2E7D6B', '#2F6FA8', '#C1502E', '#1F1F24'] as const).map((c, i) => (
          <span key={c} className="mk" style={{ left: x(i) - 10 }}>
            <svg viewBox="0 0 20 20" width={20} height={20}>
              {i === 0 && <circle cx={10} cy={10} r={7.5} fill={c} stroke="#fff6e4" strokeWidth={2.5} />}
              {i === 1 && <rect x={3} y={3} width={14} height={14} fill={c} stroke="#fff6e4" strokeWidth={2.5} />}
              {i === 2 && <path d="M10 2 L18.5 17 H1.5 Z" fill={c} stroke="#fff6e4" strokeWidth={2.5} strokeLinejoin="round" />}
              {i === 3 && <path d="M10 1.5 L18.5 10 L10 18.5 L1.5 10 Z" fill={c} stroke="#fff6e4" strokeWidth={2.5} strokeLinejoin="round" />}
            </svg>
          </span>
        ))}
        <span className="ptr" style={{ left: x(h) - 9 }} />
      </div>
    </div>
  );
}

const CSS = `
.cbody{display:flex;flex-direction:column;gap:12px;margin-top:10px;height:792px}
.presets{display:flex;align-items:center;gap:10px;height:44px}
.chip{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px;border:3px solid #2b2520;border-radius:18px;background:#fff6e4;font:400 13px var(--font-pixel);letter-spacing:1.5px;color:#2b2520;box-shadow:0 3px 0 #2b2520}
.chip[data-on]{background:#e9b44c}
.chip .udot{width:9px;height:9px;border-radius:50%;background:#c1502e}
.chip.add{background:transparent;border-style:dashed;box-shadow:none}
.reset{margin-left:auto}
.row2{display:flex;gap:24px;flex:1;min-height:0}
.tabs{width:300px;flex:none;display:flex;flex-direction:column;gap:10px}
.tab{position:relative;flex:1;display:flex;align-items:center;gap:14px;padding:0 16px;background:var(--c);border:3px solid #2b2520;box-shadow:0 5px 0 #2b2520;color:#fff6e4;font:400 26px/1 var(--font-slab);text-shadow:0 3px 3px rgba(0,0,0,.22)}
.tab[data-on]{outline:5px solid #e9b44c;outline-offset:3px}
.tab[data-on]::after{content:'';position:absolute;right:-24px;top:50%;translate:0 -50%;border:12px solid transparent;border-left-color:#e9b44c}
.tab .dot{position:absolute;right:12px;top:10px;width:14px;height:14px;border-radius:50%;border:2.5px solid #2b2520}
.pane{flex:1;min-width:0;display:flex;flex-direction:column;padding:16px 20px 14px;background:#fbf5e6;border:3px solid #2b2520;border-radius:6px;box-shadow:0 6px 0 #2b2520;overflow:hidden}
.ptitle{margin:0;font:400 40px/1 var(--font-slab);color:var(--c)}
.pline{margin:6px 0 12px;font:400 16px/1.4 var(--font-body);color:#4a3e30}
.rule{margin:6px 0 8px}
.pane[data-tab=survival] .rule{margin:2px 0 4px}
.pane[data-tab=survival] .rline{margin-top:3px}
.pane[data-tab=survival] .pline{margin-bottom:6px}
.ruleTop{display:flex;align-items:baseline;gap:12px;margin-bottom:6px}
.rlabel{font:400 13px var(--font-pixel);letter-spacing:2px;color:#6e5a44}
.med{margin-left:auto;font:400 11px var(--font-pixel);letter-spacing:1.5px;color:#a89478}
.cseg{display:inline-flex;border:3px solid #2b2520;border-radius:5px;overflow:hidden;box-shadow:0 3px 0 #2b2520}
.cseg button{padding:8px 12px 9px;font:400 13px var(--font-pixel);letter-spacing:1.2px;color:#2b2520;background:#fff6e4;border:0}
.cseg button+button{border-left:3px solid #2b2520}
.cseg button[data-on]{background:var(--c);color:#fff6e4}
.rline{margin:6px 0 0;font:400 13px/1.3 var(--font-body);color:#7a6650;font-style:italic}
.biomes{display:flex;gap:18px;margin:4px 0 8px}
.biome{width:210px;display:flex;flex-direction:column;gap:3px}
.bpic{position:relative;height:132px;border:3px solid #2b2520;border-radius:6px;overflow:hidden;box-shadow:0 4px 0 #2b2520}
.bpic img{width:100%;height:100%;object-fit:cover;object-position:50% 70%}
.bpic .q{position:absolute;inset:0;display:grid;place-items:center;font:400 64px var(--font-slab);color:#fff6e4;background:repeating-linear-gradient(45deg,#6e5a44 0 14px,#7a6650 14px 28px)}
.bchange{position:absolute;right:6px;bottom:6px;padding:3px 7px;border-radius:4px;background:rgba(43,37,32,.82);font:400 11px var(--font-pixel);letter-spacing:1px;color:#fff6e4}
.biome b{font:400 20px var(--font-slab);color:#2b2520;margin-top:6px}
.biome small{font:400 11px var(--font-pixel);letter-spacing:1.5px;color:#6e5a44}
.biome{position:relative}
.biome small.burn{color:#c1502e}
.picker{position:absolute;left:-60px;top:196px;z-index:5;width:430px;display:flex;flex-wrap:wrap;gap:6px;padding:12px;background:#fff6e4;border:3px solid #2b2520;border-radius:8px;box-shadow:0 6px 0 #2b2520,0 14px 30px rgba(0,0,0,.3)}
.pk{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 9px;border:2px solid #2b2520;border-radius:14px;font:400 11px var(--font-pixel);letter-spacing:1px;color:#2b2520;background:#fbf5e6}
.pk[data-on]{background:#e9b44c}
.pk i{width:12px;height:12px;border-radius:50%;border:1.5px solid #2b2520}
.mgHead{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.count{font:400 15px var(--font-pixel);letter-spacing:2px;color:#2b2520;margin-right:auto}
.mini{height:30px;padding:0 10px;border:2.5px solid #2b2520;border-radius:5px;background:#fff6e4;font:400 11px var(--font-pixel);letter-spacing:1.5px;color:#2b2520;box-shadow:0 2px 0 #2b2520}
.mgScroll{flex:1;overflow:hidden;position:relative;-webkit-mask-image:linear-gradient(#000 85%,transparent)}
.mgCat h5{display:flex;align-items:center;gap:8px;margin:6px 0 8px;font:400 13px var(--font-pixel);letter-spacing:2px;color:#6e5a44}
.mgCat h5 span{display:flex;gap:6px;margin-left:auto}
.grid{display:grid;grid-template-columns:repeat(7,1fr);gap:12px}
.tile{display:flex;flex-direction:column;gap:4px}
.tpic{position:relative;height:150px;border:3px solid #2b2520;border-radius:5px;overflow:hidden;background:#e7dcc4}
.tpic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.tpic .q{position:absolute;inset:0;display:grid;place-items:center;font:400 22px var(--font-pixel);color:#a89478;background:#d9ccb0}
.tile[data-off] .tpic img{filter:grayscale(1) brightness(.75);opacity:.55}
.tile[data-off] .tname{color:#a89478;text-decoration:line-through}
.tname{font:400 12px/1.2 var(--font-body);color:#2b2520;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sw{position:absolute;right:5px;bottom:5px;width:36px;height:20px;border-radius:10px;background:#8a7a68;border:2px solid #2b2520}
.sw i{position:absolute;left:2px;top:2px;width:12px;height:12px;border-radius:50%;background:#fff6e4}
.sw[data-on]{background:#4e9a5f}
.sw[data-on] i{left:18px}
.foot{display:flex;align-items:center;gap:22px;height:96px;padding:0 4px}
.meter{display:flex;flex-direction:column;gap:22px}
.mTop{display:flex;align-items:baseline;gap:10px}
.mTop b{font:400 26px var(--font-slab);color:#2b2520}
.mwords{font:400 12px var(--font-pixel);letter-spacing:1.5px;color:#6e5a44}
.bar{position:relative;height:14px;border:3px solid #2b2520;border-radius:8px;background:linear-gradient(90deg,#9fcdb9,#a9c8ea 35%,#f0b49c 62%,#a9a9b4)}
.bar .fill{position:absolute;left:0;top:0;bottom:0;background:rgba(43,37,32,.0)}
.mk{position:absolute;top:-6px;width:20px;height:20px;z-index:2}
.ptr{position:absolute;top:-26px;width:18px;height:18px;background:#2b2520;clip-path:polygon(50% 100%,0 0,100% 0)}
.capsLine{flex:1;font:400 13px/1.5 var(--font-pixel);letter-spacing:1.5px;color:#4a3e30}
.capsLine b{font:400 18px var(--font-slab);color:#2b2520}
.nocaps{color:#c1502e}
.fbtns{display:flex;gap:14px}
.tabs{gap:8px}
.twHead{display:flex;gap:22px;align-items:baseline;margin:-4px 0 6px;font:400 12px var(--font-pixel);letter-spacing:1.5px;color:#6e5a44}
.twHead b{font:400 20px var(--font-slab);color:#2b2520;margin-left:4px}
.twHead .twAll{margin-left:auto;color:#a23b72}
.twHead .twAll b{color:#a23b72}
.twSec{margin:8px 0 6px;font:400 13px var(--font-pixel);letter-spacing:2px;color:#a23b72}
.tw{display:flex;align-items:center;gap:14px;padding:7px 0;border-bottom:1.5px dashed rgba(43,37,32,.18)}
.twL{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.twLine{font:400 13px/1.25 var(--font-body);color:#7a6650;font-style:italic}
.tw .cseg button{padding:6px 9px 7px;font-size:11px}
.twX{width:62px;text-align:right;font:400 16px var(--font-slab);color:#c8b89c}
.twX[data-on]{color:#2e7d4e}
.twX.help[data-on]{color:#c1502e}
`;

export function ZzCustom() {
  const p = PANES[TAB] ?? PANES.challenges!;
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden' }}>
      <style>{CSS}</style>
      <img src={asset('menu/maps/meadow.webp')} alt="" style={{ position: 'absolute', left: 0, top: -300, width: 1600, height: 2033, objectFit: 'cover' }} />
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1600, height: 1000 }}>
        <ParchWindow kicker="CUSTOM · SLOT 2" kickerColor={GREY} title="Custom Hike" box={{ left: 120, top: 20, width: 1360, height: 960 }} onClose={() => {}}>
          <div className="cbody">
            <div className="presets">
              <span className="rlabel">PRESETS</span>
              <span className="chip" data-on={TAB === 'trail' || undefined}>STORM WEEK{TAB === 'trail' && <i className="udot" />}</span>
              <span className="chip">MOM'S EASY DAY</span>
              <span className="chip">NO BEARS</span>
              <span className="chip add">+ SAVE AS PRESET</span>
              <button type="button" className={`${parch.btn} reset`} style={{ height: 40 }}>RESET</button>
            </div>
            <div className="row2">
              <div className="tabs">
                {TABS.map((t) => (
                  <div key={t.id} className="tab" style={{ '--c': t.c } as CSSProperties} data-on={t.id === TAB || undefined}>
                    <TabIcon id={t.id} />
                    <span>{t.name}</span>
                    {t.dot && <span className="dot" style={{ background: t.dot === 'red' ? '#c1502e' : '#e9b44c' }} />}
                  </div>
                ))}
              </div>
              <section className="pane" data-tab={TAB} style={{ '--c': p.c } as CSSProperties}>
                <h3 className="ptitle">{p.title}</h3>
                <p className="pline">{p.line}</p>
                {p.body}
              </section>
            </div>
            <div className="foot">
              <Meter h={p.h} words={p.words} />
              <div className="capsLine">{p.caps}</div>
              <div className="fbtns">
                <button type="button" className={parch.btn}>◀ Back</button>
                <button type="button" className={`${parch.btn} ${parch.go}`} style={{ '--c': GREY, height: 54, padding: '0 26px' } as CSSProperties}>START ▶</button>
              </div>
            </div>
          </div>
        </ParchWindow>
      </div>
    </div>
  );
}
