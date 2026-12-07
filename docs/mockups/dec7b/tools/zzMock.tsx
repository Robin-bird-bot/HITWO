/* Temporary mock-ups for spec 54, round 2 (not for the repo). */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { createGame } from './engine';
import { DEFAULT_PARTY } from './content/roster';
import { GameScreen } from './ui/game/GameScreen';
import { ParchWindow } from './ui/parchment/ParchWindow';
import parch from './ui/parchment/parchment.module.css';
import { asset } from './config/assets';

const Q = new URLSearchParams(location.hash.split('?')[1] ?? '');
const V = Q.get('v') ?? 'storm';
const ZZ = `${import.meta.env.BASE_URL}zz/`;
const BG = <img src={`${ZZ}menu.png`} alt="" style={{ position: 'fixed', inset: 0, width: 1600, height: 1000 }} />;

// ── Levels ──────────────────────────────────────────────────────────

type Lv = 'easy' | 'medium' | 'hard' | 'bd';
const LV: Record<Lv, { name: string; color: string; ink: string; shape: 'circle' | 'square' | 'triangle' | 'diamond' }> = {
  easy: { name: 'Easy', color: '#2E7D6B', ink: '#2E7D6B', shape: 'circle' },
  medium: { name: 'Medium', color: '#2F6FA8', ink: '#2F6FA8', shape: 'square' },
  hard: { name: 'Hard', color: '#C1502E', ink: '#C1502E', shape: 'triangle' },
  bd: { name: 'Black Diamond', color: '#1F1F24', ink: '#1F1F24', shape: 'diamond' },
};

function Shape({ shape, x, y, s, fill, stroke = '#FFF8EA' }: { shape: string; x: number; y: number; s: number; fill: string; stroke?: string }) {
  const p = { fill, stroke, strokeWidth: 2.5 } as const;
  if (shape === 'circle') return <circle cx={x} cy={y} r={s} {...p} />;
  if (shape === 'square') return <rect x={x - s * 0.9} y={y - s * 0.9} width={s * 1.8} height={s * 1.8} {...p} />;
  if (shape === 'triangle') return <polygon points={`${x},${y - s * 1.15} ${x + s * 1.1},${y + s * 0.8} ${x - s * 1.1},${y + s * 0.8}`} {...p} />;
  return <polygon points={`${x},${y - s * 1.2} ${x + s * 1.05},${y} ${x},${y + s * 1.2} ${x - s * 1.05},${y}`} {...p} />;
}

/** Catmull-Rom through points, as a cubic path. */
function smooth(pts: number[][]): string {
  let d = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    const c1 = [p1[0]! + (p2[0]! - p0[0]!) / 6, p1[1]! + (p2[1]! - p0[1]!) / 6];
    const c2 = [p2[0]! - (p3[0]! - p1[0]!) / 6, p2[1]! - (p3[1]! - p1[1]!) / 6];
    d += ` C${c1[0]!.toFixed(1)},${c1[1]!.toFixed(1)} ${c2[0]!.toFixed(1)},${c2[1]!.toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return d;
}

const TH = [60, 246];
const SUMMIT = [772, 98];
const TRAILS: Record<'easy' | 'medium' | 'hard', number[][]> = {"easy": [[60, 246], [120, 266], [190, 262], [240, 236], [250, 196], [282, 168], [340, 164], [380, 190], [396, 236], [450, 262], [520, 258], [560, 224], [566, 180], [604, 150], [664, 150], [712, 176], [770, 196], [816, 170], [800, 134], [760, 120], [772, 98]], "medium": [[60, 246], [92, 216], [132, 226], [162, 196], [150, 160], [186, 128], [240, 122], [270, 154], [300, 196], [346, 204], [380, 172], [384, 128], [424, 100], [482, 104], [510, 140], [546, 170], [600, 160], [626, 124], [666, 110], [704, 128], [738, 116], [772, 98]], "hard": [[60, 246], [84, 230], [58, 218], [86, 204], [58, 190], [88, 176], [62, 162], [96, 148], [150, 104], [176, 76], [226, 70], [250, 104], [246, 150], [280, 190], [316, 214], [344, 204], [322, 190], [348, 176], [324, 162], [350, 148], [328, 134], [356, 120], [408, 92], [456, 72], [512, 78], [540, 112], [536, 150], [576, 176], [618, 160], [646, 144], [624, 132], [654, 120], [630, 108], [662, 98], [694, 104], [720, 90], [748, 98], [772, 98]]};
/** Straight runs with tight round hairpins (Hard). */
function rounded(pts: number[][], r = 6): string {
  let d = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1]! as [number, number], [cx, cy] = pts[i]! as [number, number], [nx, ny] = pts[i + 1]! as [number, number];
    const l1 = Math.hypot(px - cx, py - cy), l2 = Math.hypot(nx - cx, ny - cy);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const ax = cx + ((px - cx) / l1) * rr, ay = cy + ((py - cy) / l1) * rr;
    const bx = cx + ((nx - cx) / l2) * rr, by = cy + ((ny - cy) / l2) * rr;
    d += ` L${ax.toFixed(1)},${ay.toFixed(1)} Q${cx},${cy} ${bx.toFixed(1)},${by.toFixed(1)}`;
  }
  const last = pts[pts.length - 1]!;
  return d + ` L${last[0]},${last[1]}`;
}
const SHARP = (pts: number[][]) => rounded(pts);
const pathOf = (id: 'easy' | 'medium' | 'hard', pts: number[][]) => (id === 'hard' ? SHARP(pts) : smooth(pts));
/** Normal length starts in Biome 2: this point on Easy's and Medium's trails. */
const NORMAL_START = { easy: 6, medium: 9, hard: 0 } as const;
const MAP = Q.get('map') ?? 'painted';
const MAP_IMG: Record<string, string> = { painted: 'how-hard-map.png', neutral: 'how-hard-map-neutral.png', color: 'how-hard-map-color.png' };
const BOLD = MAP !== 'painted';
const TAGS: Record<'easy' | 'medium' | 'hard', [number, number]> = { easy: [486, 262], medium: [452, 100], hard: [200, 70] };

function Tag({ x, y, text, fill, shape, on }: { x: number; y: number; text: string; fill: string; shape: string; on: boolean }) {
  if (BOLD) {
    return (
      <g opacity={on ? 1 : 0.8}>
        <rect x={x - 15} y={y - 15} width={30} height={30} rx={4} fill={fill} stroke="#FFF8EA" strokeWidth={2.5} />
        <Shape shape={shape} x={x} y={y} s={7.5} fill="#FFF8EA" stroke="none" />
        <text x={x + 22} y={y + 6} fill={on ? '#2B2520' : '#6E5A44'} stroke="#FFF8EA" strokeWidth={4} paintOrder="stroke" style={{ font: '400 17px var(--font-slab)' }}>{text.charAt(0) + text.slice(1).toLowerCase()}</text>
      </g>
    );
  }
  const w = text.length * 8.6 + 40, hgt = 22;
  const pts = `${x - w / 2},${y} ${x - w / 2 + 9},${y - hgt / 2} ${x + w / 2 - 9},${y - hgt / 2} ${x + w / 2},${y} ${x + w / 2 - 9},${y + hgt / 2} ${x - w / 2 + 9},${y + hgt / 2}`;
  return (
    <g opacity={on ? 1 : 0.72}>
      <polygon points={pts} fill={fill} stroke="#FFF8EA" strokeWidth={2} />
      <Shape shape={shape} x={x - w / 2 + 20} y={y} s={5} fill="#FFF8EA" stroke="none" />
      <text x={x + 8} y={y + 4.5} textAnchor="middle" fill="#FFF8EA" style={{ font: '700 12px var(--font-body)', letterSpacing: 1.2 }}>{text}</text>
    </g>
  );
}

function TrailMap({ sel, full }: { sel: Lv; full: boolean }) {
  const W = 860, H = 300;
  const ids = (['easy', 'medium', 'hard'] as const).slice().sort((a) => (a === sel ? 1 : -1));
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', borderRadius: 6, border: '3px solid #2b2520' }}>
      <image href={`${ZZ}${MAP_IMG[MAP]}`} x={0} y={0} width={W} height={H} />
      {/* area names */}
      {[['MEADOW · BIOME 1', 190, 292], ['FOREST · BIOME 2', 560, 292], ['ALPINE · BIOME 3', 770, 292]].map(([t, x, y]) => (
        <text key={t as string} x={x as number} y={y as number} textAnchor="middle" fill={BOLD ? '#4A3A2A' : '#FFF8EA'} stroke={BOLD ? '#FFF8EA' : '#2B3A2A'} strokeWidth={3} paintOrder="stroke" style={{ font: '700 12px var(--font-body)', letterSpacing: 2.5 }}>{t}</text>
      ))}
      {ids.map((id) => {
        const pts = TRAILS[id];
        const on = sel === id;
        const c = LV[id].color;
        if (!on) {
          return (
            <g key={id}>
              {!BOLD && <path d={pathOf(id, pts)} fill="none" stroke="#FFF8EA" strokeOpacity={0.55} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />}
              <path d={pathOf(id, pts)} fill="none" stroke={BOLD ? '#9C8C74' : '#8E8778'} strokeWidth={BOLD ? 5 : 4} strokeDasharray={BOLD ? '0.1 9' : '0.1 8'} strokeLinecap="round" strokeLinejoin="round" />
              <Tag x={TAGS[id][0]} y={TAGS[id][1]} text={LV[id].name.toUpperCase()} fill="#8E8778" shape={LV[id].shape} on={false} />
            </g>
          );
        }
        const startAt = id === 'hard' || full ? 0 : NORMAL_START[id];
        const before = pts.slice(0, startAt + 1);
        const after = pts.slice(startAt);
        const st = pts[startAt]!;
        return (
          <g key={id}>
            {startAt > 0 && (
              <>
                <path d={pathOf(id, before)} fill="none" stroke="#FFF8EA" strokeOpacity={0.6} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
                <path d={pathOf(id, before)} fill="none" stroke={c} strokeOpacity={0.75} strokeWidth={4.5} strokeDasharray="0.1 8" strokeLinecap="round" strokeLinejoin="round" />
              </>
            )}
            {!BOLD && <path d={pathOf(id, after)} fill="none" stroke="#FFF8EA" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />}
            <path d={pathOf(id, after)} fill="none" stroke={c} strokeWidth={BOLD ? 7 : 5.5} strokeLinecap="round" strokeLinejoin="round" />
            <Tag x={TAGS[id][0]} y={TAGS[id][1]} text={LV[id].name.toUpperCase()} fill={c} shape={LV[id].shape} on />
            <circle cx={st[0]} cy={st[1]} r={11} fill="#FFF8EA" stroke="#2B2520" strokeWidth={2} />
            <Shape shape={LV[id].shape} x={st[0]!} y={st[1]!} s={6} fill={c} stroke="none" />
            <g transform={`translate(${st[0]! + 14},${st[1]! - 36})`}>
              <rect width={118} height={20} rx={3} fill="#2B2520" />
              <text x={59} y={14} textAnchor="middle" fill="#FFF6E4" style={{ font: '400 11px var(--font-pixel)', letterSpacing: 1.5 }}>YOU START HERE</text>
            </g>
          </g>
        );
      })}
      {/* the trailhead and the summit */}
      <text x={TH[0]! - 52} y={TH[1]! + 46} fill={BOLD ? '#4A3A2A' : '#FFF8EA'} stroke={BOLD ? '#FFF8EA' : '#2B3A2A'} strokeWidth={3} paintOrder="stroke" style={{ font: '700 11px var(--font-body)', letterSpacing: 2 }}>TRAILHEAD</text>
      <path d={`M${SUMMIT[0]},${SUMMIT[1]} V${SUMMIT[1]! - 30} l18,5 l-18,6`} fill="#C1502E" stroke="#2B2520" strokeWidth={2} strokeLinejoin="round" />
      <circle cx={SUMMIT[0]} cy={SUMMIT[1]} r={5} fill="#2B2520" />
      <text x={852} y={58} textAnchor="end" fill={BOLD ? '#4A3A2A' : '#FFF8EA'} stroke={BOLD ? '#FFF8EA' : '#2B3A2A'} strokeWidth={3} paintOrder="stroke" style={{ font: '700 12px var(--font-body)', letterSpacing: 2 }}>THE SUMMIT</text>
    </svg>
  );
}

/** A straight trail line: walked part solid, the rest dotted; biome ticks; flag; best; tries. */
function TrailLine({ W, H, climbed, of, best, tries = [], labels }: { W: number; H: number; climbed: number; of: number; best?: number; tries?: number[]; labels: string[] }) {
  const x0 = 26, x1 = W - 54, y = H * 0.5;
  const at = (v: number) => x0 + (x1 - x0) * (v / of);
  const end = at(climbed);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', overflow: 'visible' }}>
      {/* the casing, the rest of the trail dotted, the part walked solid */}
      <line x1={x0} x2={x1} y1={y} y2={y} stroke="#FFF8EA" strokeWidth={14} strokeLinecap="round" />
      <line x1={end} x2={x1} y1={y} y2={y} stroke="#8C7F6C" strokeWidth={6} strokeDasharray="0.1 11" strokeLinecap="round" />
      <line x1={x0} x2={end} y1={y} y2={y} stroke="#1F1F24" strokeWidth={8} strokeLinecap="round" />
      {/* biome ticks and names */}
      {[1, 2].map((k) => (
        <line key={k} x1={at((of * k) / 3)} x2={at((of * k) / 3)} y1={y - 13} y2={y + 13} stroke="#6E5A44" strokeWidth={2.5} strokeLinecap="round" />
      ))}
      {labels.map((t, k) => (
        <text key={t} x={at((of * (k + 0.5)) / 3)} y={y + 30} textAnchor="middle" fill="#6E5A44" style={{ font: '400 11px var(--font-pixel)', letterSpacing: 1.5 }}>{t}</text>
      ))}
      {/* the trailhead and the peak */}
      <circle cx={x0} cy={y} r={7} fill="#FFF8EA" stroke="#1F1F24" strokeWidth={3} />
      <polygon points={`${x1 + 12},${y + 10} ${x1 + 30},${y - 18} ${x1 + 48},${y + 10}`} fill="#9F978A" stroke="#6E5A44" strokeWidth={1.5} />
      <polygon points={`${x1 + 24},${y - 9} ${x1 + 30},${y - 18} ${x1 + 36},${y - 9}`} fill="#FBF8F2" />
      {tries.map((v, i) => (
        <path key={i} d={`M${at(v) - 5},${y - 22} l10,10 M${at(v) + 5},${y - 22} l-10,10`} stroke="#6E5A44" strokeWidth={2.5} strokeLinecap="round" />
      ))}
      {best !== undefined && (
        <g>
          <circle cx={at(best)} cy={y} r={7} fill="#FFF8EA" stroke="#6E5A44" strokeWidth={3} />
          <text x={at(best)} y={y - 18} textAnchor="middle" fill="#6E5A44" style={{ font: '400 11px var(--font-pixel)', letterSpacing: 1.5 }}>BEST {best}</text>
        </g>
      )}
      <path d={`M${end},${y} V${y - 34}`} stroke="#2B2520" strokeWidth={2.5} />
      <path d={`M${end},${y - 34} l20,5 l-20,6 Z`} fill="#1F1F24" />
      <circle cx={end} cy={y} r={8} fill="#1F1F24" stroke="#FFF8EA" strokeWidth={3} />
      <text x={end + 24} y={y - 22} fill="#1F1F24" style={{ font: '400 16px var(--font-pixel)' }}>{climbed}</text>
    </svg>
  );
}

const HH_CSS = `
.hh { display:flex; gap:24px; margin-top:14px; height:772px; }
.hh-btns { width:400px; display:flex; flex-direction:column; gap:16px; }
.hh-btn { position:relative; flex:1; display:flex; align-items:center; justify-content:flex-start; gap:20px; border:3px solid #2b2520; box-shadow:0 6px 0 #2b2520; color:#fff6e4; font: 400 42px/1 var(--font-slab); letter-spacing:0.3px; text-shadow:0 3px 0 rgba(0,0,0,.22); padding:0 22px; cursor:pointer; }
.hh-btn[data-on] { outline:5px solid #e9b44c; outline-offset:3px; }
.hh-btn[data-on]::after { content:''; position:absolute; right:-24px; top:50%; translate:0 -50%; border:12px solid transparent; border-left-color:#e9b44c; }
.hh-sign { flex:none; width:72px; height:72px; display:grid; place-items:center; filter: drop-shadow(0 3px 0 rgba(0,0,0,.25)); }
.hh-pane { flex:1; display:flex; flex-direction:column; background:#fbf5e6; border:3px solid #2b2520; border-radius:6px; box-shadow:0 6px 0 #2b2520; padding:18px 20px 16px; }
.hh-name { font: 400 44px/1 var(--font-slab); }
.hh-line { margin-top:6px; font: 400 17px/1.4 var(--font-body); color:#4a3e30; }
.hh-len { display:flex; align-items:center; gap:12px; margin-top:14px; font: 400 13px var(--font-pixel); letter-spacing:2px; color:#6e5a44; }
.hh-seg { display:flex; border:3px solid #2b2520; border-radius:5px; overflow:hidden; }
.hh-seg span { padding:7px 12px 8px; font: 400 13px var(--font-pixel); letter-spacing:1.5px; color:#2b2520; background:#fff6e4; }
.hh-seg span + span { border-left:3px solid #2b2520; }
.hh-seg span[data-on] { background:var(--c); color:#fff6e4; }
.hh-chip { padding:7px 12px 8px; border:3px solid #2b2520; border-radius:5px; background:var(--c); color:#fff6e4; font: 400 13px var(--font-pixel); letter-spacing:1.5px; }
.hh-tiles { margin-left:auto; display:flex; align-items:center; gap:8px; }
.hh-tiles b { font: 400 13px var(--font-pixel); color:#2b2520; letter-spacing:1.5px; }
.hh-ind { display:grid; grid-template-columns: 1fr 1fr 1fr; gap:12px; margin-top:14px; }
.hh-card { display:flex; align-items:center; gap:12px; padding:10px 12px; border:2px solid #d9ccb0; border-radius:6px; background:#fff8ec; }
.hh-card small { display:block; font: 400 11px var(--font-pixel); letter-spacing:1.8px; color:#8a7560; }
.hh-card b { display:block; margin-top:3px; font: 400 20px/1 var(--font-slab); color:#2b2520; white-space:nowrap; }
.hh-card i { display:block; margin-top:3px; font: 400 12px/1.3 var(--font-body); color:#6e5a44; font-style:normal; }
.hh-add { margin-top:14px; padding:10px 14px 12px; border:2px dashed var(--c); border-radius:6px; background:#fff8ec; }
.hh-add h5 { margin:0 0 6px; font: 400 13px var(--font-pixel); letter-spacing:2px; color:var(--c); }
.hh-add ul { margin:0; padding:0; list-style:none; display:grid; gap:4px 22px; }
.hh-add li { display:flex; align-items:center; gap:8px; font: 500 14px/1.3 var(--font-body); color:#2b2520; white-space:nowrap; }
.hh-add li::before { content:''; width:7px; height:7px; flex:none; background:var(--c); rotate:45deg; }
.hh-map { margin-top:auto; padding-top:14px; }
.hh-foot { display:flex; justify-content:space-between; align-items:center; padding-top:14px; }
.bd-track { position:relative; height:270px; border:3px solid #2b2520; border-radius:6px; background:#EFE6CF; padding:14px 18px; }
.bd-top { display:flex; align-items:flex-end; gap:22px; }
.bd-num { font: 400 74px/0.9 var(--font-pixel); color:#1F1F24; }
.bd-lab small { display:block; font: 400 12px var(--font-pixel); letter-spacing:2px; color:#6e5a44; }
.bd-lab b { display:block; font: 400 22px var(--font-pixel); letter-spacing:2px; color:#1F1F24; margin-top:2px; }
.bd-stats { position:absolute; right:18px; top:16px; display:grid; grid-template-columns:auto auto; gap:4px 16px; font: 400 13px var(--font-pixel); letter-spacing:1.5px; color:#4a3e30; }
.bd-stats i { font-style:normal; color:#1F1F24; text-align:right; }
`;

const TIER_BACK: Record<number, { bg: string; line: string }> = {
  1: { bg: '#D9533F', line: '#6E140C' },
  2: { bg: '#A3202F', line: '#45060E' },
  5: { bg: '#0E0B0C', line: '#7E1222' },
};
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

/** A row of small hex tiles: the biome's length. */
function TileRow({ n, color }: { n: number; color: string }) {
  return (
    <svg width={n * 15 + 4} height={18}>
      {Array.from({ length: n }, (_, i) => (
        <polygon key={i} points={[[7, 1], [13, 4.5], [13, 12.5], [7, 16], [1, 12.5], [1, 4.5]].map(([x, y]) => `${x! + i * 15 + 2},${y}`).join(' ')} fill={color} stroke="#2b2520" strokeWidth={1.5} />
      ))}
    </svg>
  );
}

/** Injury pips like the party frames' diamonds; an empty one with a slash for none. */
function InjuryPips({ n }: { n: number }) {
  if (!n) {
    return (
      <svg width={30} height={30} viewBox="-15 -15 30 30">
        <polygon points="0,-11 11,0 0,11 -11,0" fill="none" stroke="#8a7560" strokeWidth={2.5} />
        <path d="M-9,9 L9,-9" stroke="#C1502E" strokeWidth={3} strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width={n * 24 + 4} height={30}>
      {Array.from({ length: n }, (_, i) => (
        <polygon key={i} points={`${14 + i * 24},4 ${25 + i * 24},15 ${14 + i * 24},26 ${3 + i * 24},15`} fill="#E5624A" stroke="#2b2520" strokeWidth={2} />
      ))}
    </svg>
  );
}

/** Ten small tiles, the share with a challenge filled red. */
function Density({ of10 }: { of10: number }) {
  return (
    <svg width={106} height={40}>
      {Array.from({ length: 10 }, (_, i) => {
        const r = Math.floor(i / 5), c = i % 5;
        const x = 4 + c * 18 + (r ? 9 : 0), y = 2 + r * 18;
        const on = i < of10;
        return <polygon key={i} points={[[8, 0], [16, 4.5], [16, 13.5], [8, 18], [0, 13.5], [0, 4.5]].map(([a, b]) => `${a! + x},${b! + y}`).join(' ')} fill={on ? '#D9533F' : '#efe4cc'} stroke="#2b2520" strokeWidth={1.3} />;
      })}
    </svg>
  );
}

function TierCard({ t }: { t: number }) {
  const c = TIER_BACK[t]!;
  return (
    <svg width={34} height={46}>
      <rect x={2} y={2} width={30} height={42} rx={4} fill={c.bg} stroke="#2b2520" strokeWidth={2} />
      <rect x={6} y={6} width={22} height={34} rx={2} fill="none" stroke={c.line} strokeWidth={1.5} />
      <text x={17} y={30} textAnchor="middle" fill="#FFF6E4" style={{ font: '400 16px var(--font-slab)' }}>{ROMAN[t]}</text>
    </svg>
  );
}

function HowHard({ sel, full }: { sel: Lv; full: boolean }) {
  const L = LV[sel];
  const lines: Record<Lv, string> = {
    easy: 'Grandpa might even let Grandma do this one on her own.',
    medium: 'The standard family hike.',
    hard: 'For the more dedicated families.',
    bd: 'For only the most dedicated. How far can you get?',
  };
  const info: Record<Lv, { tiles: number; inj: number; of10: number; tier: number; injLine: string; denLine: string; tierLine: string }> = {
    easy: { tiles: 5, inj: 3, of10: 4, tier: 1, injLine: 'The 4th passes them out', denLine: '4 in 10 tiles', tierLine: 'and gentle after that' },
    medium: { tiles: 7, inj: 2, of10: 5, tier: 1, injLine: 'The 3rd passes them out', denLine: '5 in 10 tiles', tierLine: 'rising each biome' },
    hard: { tiles: 6, inj: 1, of10: 7, tier: 2, injLine: 'The 2nd passes them out', denLine: '7 in 10 tiles', tierLine: 'a tier above Medium' },
    bd: { tiles: 7, inj: 0, of10: 10, tier: 5, injLine: 'The 1st passes them out', denLine: 'Every tile', tierLine: 'and Tier V all the way' },
  };
  const added: Partial<Record<Lv, string[]>> = {
    hard: ['A storm in Biome 3, up a row each morning', 'More night events', 'The Woods Monster shows up more', 'Rare finds are a little rarer'],
    bd: ['A storm in every biome (2 rows a day in Biome 3)', 'At most 3 items to start', '−1 Luck for every hiker', 'A night event every night without a watch', 'No Merchant you can count on', 'Shop prices are higher', 'Rare finds are much rarer', 'Hikers lose 1 Appetite every phase'],
  };
  const I = info[sel];
  return (
    <>
      {BG}
      <style>{HH_CSS}</style>
      <ParchWindow kicker="STANDARD · SLOT 2" kickerColor="#2E7D6B" title="How Hard?" box={{ left: 120, top: 20, width: 1360, height: 960 }} onClose={() => {}}>
        <div className="hh">
          <div className="hh-btns">
            {(Object.keys(LV) as Lv[]).map((id) => (
              <button key={id} type="button" className="hh-btn" style={{ background: LV[id].color }} {...(id === sel ? { 'data-on': true } : {})}>
                <span className="hh-sign">
                  <svg width={72} height={72} viewBox="-36 -36 72 72"><Shape shape={LV[id].shape} x={0} y={id === 'hard' ? 4 : 0} s={id === 'medium' ? 25 : id === 'hard' ? 30 : 28} fill="#FFF8EA" stroke="none" /></svg>
                </span>
                <span style={{ textAlign: 'left' }}>{LV[id].name}</span>
              </button>
            ))}
          </div>
          <div className="hh-pane" style={{ '--c': L.color } as CSSProperties}>
            <div className="hh-name" style={{ color: L.ink }}>{L.name}</div>
            <div className="hh-line">{lines[sel]}</div>
            <div className="hh-len">
              LENGTH
              {sel === 'easy' || sel === 'medium' ? (
                <span className="hh-seg">
                  <span {...(!full ? { 'data-on': true } : {})}>NORMAL · 2 BIOMES</span>
                  <span {...(full ? { 'data-on': true } : {})}>FULL · 3 BIOMES</span>
                </span>
              ) : (
                <span className="hh-chip">3 BIOMES</span>
              )}
              <span className="hh-tiles">
                <TileRow n={I.tiles} color={L.color} />
                <b>{I.tiles} TILES A BIOME</b>
              </span>
            </div>
            <div className="hh-ind">
              <div className="hh-card">
                <InjuryPips n={I.inj} />
                <span><small>INJURIES ALLOWED</small><b>{I.inj || 'None'}</b><i>{I.injLine}</i></span>
              </div>
              <div className="hh-card">
                <Density of10={I.of10} />
                <span><small>CHALLENGES</small><b>{I.denLine}</b></span>
              </div>
              <div className="hh-card">
                <TierCard t={I.tier} />
                <span><small>STARTING TIER</small><b>Tier {ROMAN[I.tier]}</b><i>{I.tierLine}</i></span>
              </div>
            </div>
            {added[sel] && (
              <div className="hh-add">
                <h5>ADDED CHALLENGES</h5>
                <ul style={{ gridTemplateColumns: added[sel]!.length > 4 ? '1fr 1fr' : '1fr 1fr' }}>
                  {added[sel]!.map((t) => <li key={t}>{t}</li>)}
                </ul>
              </div>
            )}
            <div className="hh-map">
              {sel === 'bd' ? (
                <div className="bd-track">
                  <div className="bd-top">
                    <div className="bd-num">17</div>
                    <div className="bd-lab"><small>YOUR FURTHEST</small><b>ROWS CLIMBED</b></div>
                  </div>
                  <div className="bd-stats">
                    <span>BEST CHALLENGES BEATEN</span><i>23</i>
                    <span>BEST ITEMS CRAFTED</span><i>9</i>
                    <span>LONGEST HIKE</span><i>14 DAYS</i>
                    <span>TRIES</span><i>6</i>
                  </div>
                  <div style={{ position: 'absolute', left: 14, right: 14, top: 128 }}>
                    <TrailLine W={760} H={120} climbed={17} of={24} tries={[6, 9, 11, 13, 15]} labels={['BIOME 1', 'BIOME 2', 'BIOME 3']} />
                  </div>
                </div>
              ) : (
                <TrailMap sel={sel} full={full} />
              )}
            </div>
            <div className="hh-foot">
              <button type="button" className={parch.btn}>◀ Back</button>
              <button type="button" className={`${parch.btn} ${parch.go}`} style={{ '--c': L.color, minWidth: 200 } as CSSProperties}>START ▶</button>
            </div>
          </div>
        </div>
      </ParchWindow>
    </>
  );
}

// ── Black Diamond in Past Hikes ─────────────────────────────────────

const PH_CSS = `
.ph-wrap { display:flex; gap:22px; margin-top:18px; height:640px; }
.ph-list { width:540px; display:flex; flex-direction:column; gap:10px; overflow:hidden; }
.ph-row { position:relative; display:flex; align-items:center; gap:14px; padding:10px 12px 10px 14px; background:#fbf5e6; border:3px solid #2b2520; border-radius:4px; box-shadow:0 4px 0 #2b2520; }
.ph-row[data-on] { background:#fff; outline: 4px solid #e9b44c; outline-offset: 2px; }
.ph-when { width:60px; text-align:center; font: 400 13px var(--font-pixel); color:#6e5a44; letter-spacing:1px; line-height:1.3; }
.ph-when b { display:block; font: 400 24px var(--font-pixel); color:#2b2520; }
.ph-mid { flex:1; min-width:0; }
.ph-res { display:inline-block; padding:3px 8px 4px; border-radius:4px; font: 400 12px var(--font-pixel); letter-spacing:1.5px; color:#fff6e4; }
.ph-res[data-k='summit'] { background:#2e7d6b; } .ph-res[data-k='over'] { background:#8a3b2e; }
.ph-line { margin-top:5px; font: 400 13px 'Pixelify Sans', monospace; color:#4a3e30; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ph-party { display:flex; margin-top:6px; }
.ph-party img { width:34px; height:34px; border-radius:50%; object-fit:cover; object-position:62% 28%; margin-right:-6px; box-shadow: 0 0 0 2px #fbf5e6, 0 0 0 4px var(--c); background:#ddd; }
.ph-grade { width:62px; height:54px; display:flex; align-items:center; justify-content:center; border-radius:6px; font: 400 30px var(--font-pixel); color:#fff6e4; box-shadow: inset 0 0 0 3px rgba(255,255,255,.35), 0 0 0 3px #2b2140, 0 4px 0 3px rgba(0,0,0,.3); rotate:-3deg; }
.ph-grade.bd { flex-direction:column; gap:1px; background:#1F1F24; font-size:24px; line-height:1; }
.ph-grade.bd small { font-size:9px; letter-spacing:1.5px; opacity:.8; }
.ph-board { flex:1; position:relative; background:#fff6e4; border:3px solid #2b2520; border-radius:10px; box-shadow:0 6px 0 #2b2520; padding:20px 24px 18px; }
.ph-bh { font: 400 26px var(--font-pixel); letter-spacing:2px; color:#2b2520; }
.ph-bs { font: 400 14px var(--font-pixel); letter-spacing:3px; color:#7a5a3a; margin-top:4px; }
.ph-r { display:flex; align-items:center; height:50px; border-bottom: 2px dashed #d9ccb0; }
.ph-r > span { flex:1; font: 400 18px var(--font-pixel); letter-spacing:1.5px; color:#2b2520; }
.ph-r i { font: 400 24px var(--font-pixel); color:#1F1F24; font-style:normal; }
.ph-note { position:absolute; left:24px; right:24px; bottom:14px; display:flex; justify-content:space-between; align-items:center; font: 400 13px 'Pixelify Sans', monospace; color:#6e5a44; }
.ph-btn { padding:10px 16px; border:3px solid #2b2520; border-radius:6px; background:#fbf5e6; box-shadow:0 4px 0 #2b2520; font: 400 15px var(--font-pixel); letter-spacing:1.5px; color:#2b2520; }
.nm-how { display:flex; align-items:flex-end; justify-content:center; gap:14px; margin-top:18px; }
.nm-how b { font: 400 76px/0.85 var(--font-pixel); color:#1F1F24; }
.nm-how small { display:block; font: 400 15px var(--font-pixel); letter-spacing:3px; color:#7a5a3a; padding-bottom:6px; }
.nm-stamp { position:absolute; right:26px; top:22px; padding:6px 12px 7px; border:3px solid #c0392b; color:#c0392b; border-radius:6px; rotate:8deg; font: 400 18px var(--font-pixel); letter-spacing:2px; background:rgba(255,246,228,.85); }
.nm-on { display:flex; justify-content:center; align-items:center; gap:8px; margin-top:14px; font: 400 18px var(--font-pixel); letter-spacing:3px; color:#1F1F24; }
`;
const GRADE: Record<string, string> = { 'A+': '#2e9e57', A: '#4fb565', B: '#23a39e' };
const P = (n: string) => asset(`portraits/${n}.png`);
const PARTY: [string, string, string][] = [
  ['wyatt', 'Wyatt', '#E2683C'],
  ['mom', 'Mom', '#4A8FD4'],
  ['ellie', 'Ellie', '#EBC04A'],
  ['finn', 'Finn', '#A06CC9'],
];

function BdBoard() {
  const hikes = [
    { n: '7', res: 'over', t: 'HIKE ABANDONED', line: 'BLACK DIAMOND · 14 DAYS · Oregon Coast → Autumn Hardwoods → Glacier Fields', bd: 17, on: true },
    { n: '7', res: 'over', t: 'HIKE ABANDONED', line: 'BLACK DIAMOND · 9 DAYS · Meadow → Painted Hills', bd: 15 },
    { n: '6', res: 'summit', t: 'SUMMIT REACHED', line: 'HARD · 21 DAYS · Lake Country → Boreal Forest → Alpine', g: 'A' },
    { n: '5', res: 'summit', t: 'SUMMIT REACHED', line: 'MEDIUM · FULL · 19 DAYS · Painted Hills → Marshland → Lava Lands', g: 'B' },
    { n: '4', res: 'summit', t: 'SUMMIT REACHED', line: 'EASY · 9 DAYS · Meadow → Lava Lands', g: 'A+' },
  ];
  return (
    <>
      {BG}
      <style>{PH_CSS}</style>
      <ParchWindow kicker="GALLERY · WYATT" kickerColor="#B5533C" title="Past Hikes" box={{ left: 100, top: 60, width: 1400, height: 880 }} onClose={() => {}}>
        <div className="ph-wrap">
          <div className="ph-list">
            {hikes.map((h, i) => (
              <div key={i} className="ph-row" {...(h.on ? { 'data-on': true } : {})}>
                <div className="ph-when">DEC<b>{h.n}</b></div>
                <div className="ph-mid">
                  <span className="ph-res" data-k={h.res}>{h.t}</span>
                  <div className="ph-line">{h.line}</div>
                  <div className="ph-party">
                    {PARTY.map(([p, , c]) => <img key={p} src={P(p)} alt="" style={{ '--c': c } as CSSProperties} />)}
                  </div>
                </div>
                {h.bd ? (
                  <span className="ph-grade bd">◆ {h.bd}<small>ROWS</small></span>
                ) : (
                  <span className="ph-grade" style={{ background: GRADE[h.g!] }}>{h.g}</span>
                )}
              </div>
            ))}
          </div>
          <div className="ph-board">
            <div className="ph-bh">HIKE ABANDONED</div>
            <div className="ph-bs">MOUNT HOOD · DAY 14 · DEC 7</div>
            <span className="nm-stamp">NEW BEST</span>
            <div className="nm-how">
              <b>17</b>
              <small>ROWS CLIMBED</small>
            </div>
            <div style={{ marginTop: 10 }}>
              <TrailLine W={740} H={120} climbed={17} of={24} best={15} labels={['OREGON COAST', 'AUTUMN HARDWOODS', 'GLACIER FIELDS']} />
            </div>
            <div style={{ marginTop: 8 }}>
              <div className="ph-r"><span>CHALLENGES BEATEN</span><i>23</i></div>
              <div className="ph-r"><span>ITEMS CRAFTED</span><i>9</i></div>
            </div>
            <div className="nm-on">◆ ON BLACK DIAMOND</div>
            <div className="ph-note">
              <span className="ph-btn">📈 HOW THE HIKE WENT</span>
              <span className="ph-btn">▶ WATCH THE END AGAIN</span>
            </div>
          </div>
        </div>
      </ParchWindow>
    </>
  );
}

// ── The hike graph ──────────────────────────────────────────────────

/** Line ink on parchment: Ellie's gold is too pale for a line, so its darker step. */
const INK: Record<string, string> = { wyatt: '#E2683C', mom: '#4A8FD4', ellie: '#B07F0A', finn: '#A06CC9' };
const DAYS = 10;
const PHASES = DAYS * 3;
function series(seed: number, lo: number, hi: number, step: number) {
  let v = Math.round((lo + hi) / 2);
  let s = seed;
  const out: number[] = [];
  for (let i = 0; i < PHASES; i++) {
    s = (s * 9301 + 49297) % 233280;
    const r = s / 233280;
    v = Math.max(lo, Math.min(hi, v + (r < 0.35 ? -step : r > 0.7 ? step : 0)));
    out.push(v);
  }
  return out;
}
const RES = { wyatt: series(3, 1, 9, 1), mom: series(7, 0, 8, 1), ellie: series(11, 0, 6, 1), finn: series(19, 1, 10, 2) };
const INJ = {
  wyatt: Array.from({ length: PHASES }, (_, i) => (i >= 11 ? 1 : 0) + (i >= 24 ? 1 : 0)),
  mom: Array.from({ length: PHASES }, (_, i) => (i >= 17 ? 1 : 0)),
  ellie: Array.from({ length: PHASES }, () => 0),
  finn: Array.from({ length: PHASES }, (_, i) => (i >= 10 ? 1 : 0) - (i >= 20 ? 1 : 0)),
};
const HOVER = 10; // Day 4, Afternoon
const ENERGY = { wyatt: series(5, 2, 10, 2), mom: series(13, 3, 10, 1), ellie: series(21, 2, 9, 2), finn: series(29, 1, 10, 2) };
const APPETITE = { wyatt: series(31, 1, 10, 1), mom: series(41, 2, 9, 2), ellie: series(43, 3, 10, 1), finn: series(47, 2, 10, 1) };
const SHOWN = ['wyatt', 'mom'];

const G_CSS = `
.g-tabs { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }
.g-tab { display:flex; align-items:center; gap:8px; padding:7px 12px 8px; border:3px solid #2b2520; border-radius:5px; background:#fff6e4; font: 400 13px var(--font-pixel); letter-spacing:1.5px; color:#6e5a44; }
.g-tab[data-on] { background:#2b2520; color:#fff6e4; }
.g-hint { margin-left:auto; align-self:center; font: 400 13px var(--font-body); color:#6e5a44; }
.g-body { position:relative; margin-top:12px; }
.g-plot { background:#fbf5e6; border:3px solid #2b2520; border-radius:6px; padding:8px 4px 4px; }
.g-tip { position:absolute; left:610px; top:70px; width:330px; background:#2b2520; color:#f1eadb; border-radius:6px; padding:12px 14px; box-shadow:0 6px 18px rgba(0,0,0,.35); }
.g-tip h4 { margin:0 0 8px; font: 400 14px var(--font-pixel); letter-spacing:2px; color:#e9b44c; }
.g-who { margin-top:8px; }
.g-who b { display:flex; align-items:center; gap:8px; font: 400 13px var(--font-pixel); letter-spacing:1.5px; }
.g-who b i { width:16px; height:3px; border-radius:2px; }
.g-who b em { margin-left:auto; font-style:normal; font: 400 12px var(--font-pixel); color:#f1eadb; }
.g-who div { margin:3px 0 0 24px; font: 400 13px/1.35 var(--font-body); color:#c9c2b2; }
.g-legend { display:flex; gap:16px; margin-top:12px; align-items:center; font: 400 13px var(--font-pixel); letter-spacing:1.5px; color:#2b2520; }
.g-legend > span { display:flex; align-items:center; gap:7px; padding:4px 10px 4px 4px; border-radius:20px; border:2px solid transparent; }
.g-legend > span[data-on] { border-color:#2b2520; background:#fff6e4; }
.g-legend > span[data-off] { opacity:.4; text-decoration: line-through; }
.g-legend img { width:28px; height:28px; border-radius:50%; object-fit:cover; object-position:62% 28%; box-shadow:0 0 0 2px #fbf5e6, 0 0 0 4px var(--c); }
.g-styles { margin-left:auto; display:flex; gap:16px; }
.g-styles span { display:flex; align-items:center; gap:7px; }
`;

function OnePlot({ W, H }: { W: number; H: number }) {
  const L = 44, R = 20, T = 18, B = 40;
  const pw = W - L - R, ph = H - T - B;
  const step = pw / PHASES;
  const x = (i: number) => L + (i + 0.5) * step;
  const max = 10;
  const y = (v: number) => T + ph - (v / max) * ph;
  const tabs: [string, Record<string, number[]>, string | undefined][] = [
    ['ENERGY', ENERGY, undefined],
    ['APPETITE', APPETITE, '7 6'],
  ];
  return (
    <svg width={W} height={H} style={{ display: 'block' }}>
      {Array.from({ length: DAYS }, (_, d) => (
        <rect key={d} x={L + (d * 3 + 2) * step} y={T} width={step} height={ph} fill="#2b2520" opacity={0.05} />
      ))}
      <line x1={L + 16 * step} x2={L + 16 * step} y1={T} y2={T + ph} stroke="#8a7560" strokeDasharray="3 3" />
      <text x={L + 16 * step + 5} y={T + 10} fill="#8a7560" style={{ font: '400 10px var(--font-pixel)', letterSpacing: 1.5 }}>BIOME 2</text>
      {[0, 2, 4, 6, 8, 10].map((t) => (
        <g key={t}>
          <line x1={L} x2={L + pw} y1={y(t)} y2={y(t)} stroke="#d9ccb0" strokeWidth={1} />
          <text x={L - 8} y={y(t) + 4} textAnchor="end" fill="#6e5a44" style={{ font: '400 11px var(--font-pixel)' }}>{t}</text>
        </g>
      ))}
      <rect x={x(HOVER) - step / 2} y={T} width={step} height={ph} fill="#e9b44c" opacity={0.25} />
      <line x1={x(HOVER)} x2={x(HOVER)} y1={T} y2={T + ph} stroke="#2b2520" strokeWidth={1} />
      {tabs.map(([name, data, dash], ti) =>
        PARTY.filter(([id]) => SHOWN.includes(id)).map(([id], k) => {
          const off = (ti * 2 + k - 1.5) * 1.8;
          let d = '';
          data[id]!.forEach((val, i) => {
            const yy = (y(val) + off).toFixed(1);
            d += `${i ? 'L' : 'M'}${(L + i * step).toFixed(1)},${yy} L${(L + (i + 1) * step).toFixed(1)},${yy} `;
          });
          return (
            <g key={name + id}>
              <path d={d} fill="none" stroke={INK[id]} strokeWidth={2.2} strokeDasharray={dash} strokeLinejoin="round" strokeLinecap="round" />
              <circle cx={x(HOVER)} cy={y(data[id]![HOVER]!) + off} r={4.5} fill={INK[id]} stroke="#fbf5e6" strokeWidth={2} />
            </g>
          );
        }),
      )}
      {Array.from({ length: DAYS }, (_, d) => (
        <g key={d}>
          {['M', 'A', 'N'].map((p, k) => (
            <text key={p} x={x(d * 3 + k)} y={T + ph + 14} textAnchor="middle" fill="#8a7560" style={{ font: '400 9px var(--font-pixel)' }}>{p}</text>
          ))}
          <text x={x(d * 3 + 1)} y={T + ph + 31} textAnchor="middle" fill="#2b2520" style={{ font: '400 12px var(--font-pixel)', letterSpacing: 1 }}>DAY {d + 1}</text>
        </g>
      ))}
    </svg>
  );
}

function Graph() {
  const tabs: [string, string | null][] = [
    ['ENERGY', '0'], ['APPETITE', '7 6'], ['MORALE', null], ['INJURIES', null], ['RESOURCES HELD', null], ['CAPS', null], ['CHALLENGES PASSED', null], ['ITEMS CRAFTED', null],
  ];
  const said: Record<string, string> = {
    wyatt: 'Scavenged Wood ×2 and Stone (−1 Energy). Ate Jerky (+3 Appetite).',
    mom: 'Passed Bobcat Attack (Tier II): +3 caps, −2 Energy.',
  };
  return (
    <>
      {BG}
      <style>{G_CSS}</style>
      <ParchWindow kicker="PAST HIKES · DEC 7 · SAMPLE DATA" kickerColor="#B5533C" title="How the Hike Went" box={{ left: 60, top: 40, width: 1480, height: 920 }} onClose={() => {}}>
        <div className="g-tabs">
          {tabs.map(([t, dash]) => (
            <span key={t} className="g-tab" {...(dash ? { 'data-on': true } : {})}>
              {dash && (
                <svg width={22} height={6}>
                  <line x1={1} x2={21} y1={3} y2={3} stroke="#fff6e4" strokeWidth={2.5} strokeDasharray={dash === '0' ? undefined : dash} />
                </svg>
              )}
              {t}
            </span>
          ))}
          <span className="g-hint">Open up to 4 to compare them. Click a hiker to hide or show them.</span>
        </div>
        <div className="g-legend">
          {PARTY.map(([id, name, c]) => (
            <span key={id} {...(SHOWN.includes(id) ? { 'data-on': true } : { 'data-off': true })}>
              <img src={P(id)} alt="" style={{ '--c': c } as CSSProperties} />
              <svg width={20} height={6}><line x1={1} x2={19} y1={3} y2={3} stroke={INK[id]} strokeWidth={3} /></svg>
              {name.toUpperCase()}
            </span>
          ))}
          <span className="g-styles">
            <span><svg width={26} height={6}><line x1={1} x2={25} y1={3} y2={3} stroke="#2b2520" strokeWidth={2.5} /></svg>ENERGY</span>
            <span><svg width={26} height={6}><line x1={1} x2={25} y1={3} y2={3} stroke="#2b2520" strokeWidth={2.5} strokeDasharray="7 6" /></svg>APPETITE</span>
          </span>
        </div>
        <div className="g-body">
          <div className="g-plot">
            <OnePlot W={1370} H={560} />
          </div>
          <span className={parch.btn} style={{ position: 'absolute', left: 0, bottom: -70 }}>▦ Show as a table</span>
          <div className="g-tip">
            <h4>DAY 4 · AFTERNOON</h4>
            {PARTY.filter(([id]) => SHOWN.includes(id)).map(([id, name]) => (
              <div key={id} className="g-who">
                <b>
                  <i style={{ background: INK[id] }} />
                  {name.toUpperCase()}
                  <em>EN {(ENERGY as any)[id][HOVER]} · AP {(APPETITE as any)[id][HOVER]}</em>
                </b>
                <div>{said[id]}</div>
              </div>
            ))}
          </div>
        </div>
      </ParchWindow>
    </>
  );
}

// ── The storm, as clouds ────────────────────────────────────────────

const STORM_ROW = 1;
const state = (() => {
  const s = createGame({ seed: 4242, hikers: DEFAULT_PARTY });
  (s as any).difficulty = 'hard';
  s.day = 3;
  const T = s.section.tiles as Record<string, any>;
  const byRow: Record<number, string[]> = {};
  for (const t of Object.values(T)) (byRow[t.row] ??= []).push(t.id);
  for (const r of Object.keys(byRow)) byRow[+r]!.sort((a, b) => T[a].col - T[b].col);
  const [w, m, e, f] = s.hikers as any[];
  w.tileId = byRow[1]![byRow[1]!.length - 1];
  m.tileId = byRow[2]![0];
  e.tileId = byRow[2]![0];
  f.tileId = byRow[3]![Math.min(1, byRow[3]!.length - 1)];
  w.stats.energy = 7;
  w.injuries = 1;
  for (const id of [w.tileId, m.tileId, f.tileId, ...byRow[0]!]) T[id].visited = true;
  (window as any).__rows = byRow;
  return s;
})();

const S_CSS = `
.zz-lost { position:fixed; z-index:40; display:flex; align-items:center; gap:6px; padding:4px 9px 5px 7px; background:#3A4654; color:#E8EEF2; border:2px solid #1E252D; border-radius:4px; box-shadow:0 3px 0 rgba(0,0,0,.35); font: 400 13px var(--font-pixel); letter-spacing:1.5px; }
.zz-chip { position:fixed; z-index:60; display:flex; align-items:center; gap:7px; height:40px; padding:0 12px; background:#3A4654; color:#E8EEF2; border:3px solid #1E252D; border-radius:6px; box-shadow:0 4px 0 rgba(0,0,0,.35); font: 400 14px var(--font-pixel); letter-spacing:2px; }
.zz-tag { position:absolute; padding:3px 8px 4px; background:rgba(30,37,45,.85); color:#E8EEF2; border-radius:3px; font: 400 12px var(--font-pixel); letter-spacing:2px; white-space:nowrap; z-index:9; }
@keyframes zzDrift { from { background-position: 0 0; } to { background-position: 512px 0; } }
`;

function Cloud({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 15 a4 4 0 0 1 0.5 -8 a5 5 0 0 1 9.5 1.5 a3.3 3.3 0 0 1 0 6.5 Z" />
      <path d="M9 18 l-1 3 M13 18 l-1 3 M17 18 l-1 3" />
    </svg>
  );
}

function StormMock() {
  const [els, setEls] = useState<Record<string, HTMLElement>>({});
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      const found: Record<string, HTMLElement> = {};
      for (const e of document.querySelectorAll<HTMLElement>('[data-tut^="tile-"]')) found[e.dataset.tut!.slice(5)] = e;
      setEls(found);
      const any = Object.values(found)[0];
      const parent = any?.parentElement;
      const tok = document.querySelector<HTMLElement>('[data-tut^="token-"]');
      if (parent && tok) {
        let top: HTMLElement = tok;
        while (top.parentElement && top.parentElement !== parent) top = top.parentElement;
        const d = document.createElement('div');
        d.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;';
        parent.insertBefore(d, top.parentElement === parent ? top : null);
        setHost(d);
      }
      // Wyatt's token: over the storm, but fainter and darker.
      const wt = document.querySelector<HTMLElement>(`[data-tut="token-${(state.hikers[0] as any).id}"]`);
      if (wt) {
        wt.style.opacity = '0.62';
        wt.style.filter = 'brightness(.62) saturate(.75)';
      }
      for (const b of document.querySelectorAll<HTMLElement>('[class*="injuries"]')) {
        const pips = b.querySelectorAll('i');
        if (pips.length === 3) pips[2]!.remove();
      }
    }, 2600);
    return () => clearTimeout(t);
  }, []);
  const rows: Record<number, string[]> = (window as any).__rows;
  const yOf = (r: number) => {
    const ys = (rows[r] ?? []).map((id) => els[id]?.offsetTop).filter((y): y is number => y !== undefined);
    return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length + 64 : null;
  };
  const xs = Object.values(els).map((e) => e.offsetLeft);
  const y1 = yOf(STORM_ROW), y2 = yOf(STORM_ROW + 1), y3 = yOf(STORM_ROW + 2);
  let clouds: ReactNode = null;
  let tag: ReactNode = null;
  if (host && y1 !== null && y2 !== null && y3 !== null) {
    const minX = Math.min(...xs) - 1400, maxX = Math.max(...xs) + 1500;
    const front = (y1 + y2) / 2 + 10;
    const tomorrow = (y2 + y3) / 2 + 6;
    const W = maxX - minX;
    clouds = createPortal(
      <div style={{ position: 'absolute', left: minX, top: front - 170, width: W, height: 3200 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: 200, background: 'linear-gradient(rgba(24,30,38,0), rgba(24,30,38,.28))' }} />
        <div style={{ position: 'absolute', left: 0, top: 230, width: W, height: 2970, backgroundImage: `url(${ZZ}storm-field.png)`, backgroundSize: '512px 512px' }} />
        <div style={{ position: 'absolute', left: 0, top: 100, width: W, height: 240, backgroundImage: `url(${ZZ}storm-front.png)`, backgroundSize: '512px 240px', backgroundRepeat: 'repeat-x' }} />
        <div style={{ position: 'absolute', left: W / 2 + 160, top: 330, width: 380, height: 240, borderRadius: '50%', background: 'radial-gradient(rgba(235,240,255,.16), rgba(235,240,255,0) 70%)' }} />
        <svg style={{ position: 'absolute', left: 0, top: tomorrow - (front - 170), overflow: 'visible' }} width={W} height={2}>
          <line x1={0} y1={0} x2={W} y2={0} stroke="#1E252D" strokeOpacity={0.5} strokeWidth={4} strokeDasharray="14 12" />
          <line x1={0} y1={0} x2={W} y2={0} stroke="#E8EEF2" strokeOpacity={0.85} strokeWidth={2} strokeDasharray="14 12" />
        </svg>
      </div>,
      host,
    );
    const wTile = els[(state.hikers[0] as any).tileId];
    if (wTile) tag = createPortal(<span className="zz-tag" style={{ left: wTile.offsetLeft - 330, top: tomorrow - 12 }}>TOMORROW</span>, host);
  }
  return (
    <>
      <style>{S_CSS}</style>
      <GameScreen state={state} onQuit={() => {}} />
      {clouds}
      {tag}
      <span className="zz-chip" style={{ left: 904, top: 18 }}><Cloud /> STORM</span>
      <span className="zz-lost" style={{ left: 330, top: 150 }}>LOST 3</span>
    </>
  );
}

export function ZzMock() {
  if (V === 'hh') return <HowHard sel={(Q.get('lv') as Lv) ?? 'medium'} full={Q.get('full') === '1'} />;
  if (V === 'bd') return <BdBoard />;
  if (V === 'graph') return <Graph />;
  return <StormMock />;
}
