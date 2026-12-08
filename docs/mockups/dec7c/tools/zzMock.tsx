/* Temporary mock-ups for spec 55, round 2 (not for the repo). */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { createGame } from './engine';
import { DEFAULT_PARTY } from './content/roster';
import { GameScreen } from './ui/game/GameScreen';
import { ParchWindow } from './ui/parchment/ParchWindow';
import parch from './ui/parchment/parchment.module.css';
import { Cap } from './ui/parchment/Cap';
import { HikerCard } from './ui/hikers/HikerCard';
import { HikerPortrait } from './ui/hikers/HikerPortrait';
import { CLASS_GLYPHS } from './ui/trails/glyphPaths';
import { CLASS_COLORS } from './content/classes';
import { asset } from './config/assets';
import SHOP_FRAG from './zzShop.frag?raw';
import ANCHORS from './zzAnchors.json';

const Q = new URLSearchParams(location.hash.split('?')[1] ?? '');
const V = Q.get('v') ?? 'shop';
const ZZ = `${import.meta.env.BASE_URL}zz/`;
const P = (n: string) => asset(`portraits/${n}.png`);
const T0 = Number(Q.get('t') ?? '0');

// ── The Trading Post's background (the new shader) ──────────────────

const BG_SETS = {
  a: { deep: '#160A28', mid: '#3A1766', hi: '#7A3FC0' },
  b: { deep: '#24060E', mid: '#5E1426', hi: '#B4344C' },
};
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];

function ShopBg({ t = T0, dim = 1 }: { t?: number; dim?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const gl = c.getContext('webgl2');
    if (!gl) {
      c.dataset.state = 'fallback';
      return;
    }
    const vs = `#version 300 es
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`;
    const fs = `#version 300 es\nprecision highp float;\nout vec4 outColor;\n${SHOP_FRAG}`;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr);
    gl.useProgram(pr);
    const u = (n: string) => gl.getUniformLocation(pr, n);
    gl.uniform3fv(u('uDeepA'), rgb(BG_SETS.a.deep));
    gl.uniform3fv(u('uMidA'), rgb(BG_SETS.a.mid));
    gl.uniform3fv(u('uHiA'), rgb(BG_SETS.a.hi));
    gl.uniform3fv(u('uDeepB'), rgb(BG_SETS.b.deep));
    gl.uniform3fv(u('uMidB'), rgb(BG_SETS.b.mid));
    gl.uniform3fv(u('uHiB'), rgb(BG_SETS.b.hi));
    gl.uniform3fv(u('uGlow'), rgb('#E9B44C'));
    gl.uniform1f(u('uPixels'), 150);
    gl.uniform1f(u('uPull'), 0.5);
    gl.uniform1f(u('uRays'), 10);
    gl.uniform1f(u('uCycle'), 16);
    gl.uniform1f(u('uDim'), dim);
    gl.uniform2f(u('uResolution'), c.width, c.height);
    gl.uniform2f(u('uMouse'), 0.5, 0.5);
    gl.viewport(0, 0, c.width, c.height);
    let raf = 0;
    const start = performance.now();
    const draw = () => {
      const time = Q.get('anim') ? t + (performance.now() - start) / 1000 : t;
      gl.uniform1f(u('uTime'), time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (Q.get('anim')) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [t, dim]);
  return <canvas ref={ref} width={1600} height={1000} style={{ position: 'fixed', inset: 0, width: 1600, height: 1000, background: '#160A28' }} />;
}

// ── Rarity (by key cost) ────────────────────────────────────────────

const RARITY = {
  common: { name: 'COMMON', glow: '#F4EFE2', keys: 1 },
  rare: { name: 'RARE', glow: '#4AA8FF', keys: 2 },
  epic: { name: 'EPIC', glow: '#B46CFF', keys: 3 },
  legendary: { name: 'LEGENDARY', glow: '#FFA436', keys: 4 },
} as const;
type Rarity = keyof typeof RARITY;

// ── Keys ────────────────────────────────────────────────────────────

function Key({ kind, size = 44 }: { kind: 'gold' | 'prism'; size?: number }) {
  const id = `k${kind}${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <defs>
        {kind === 'gold' ? (
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFF1A8" />
            <stop offset=".5" stopColor="#E7B53A" />
            <stop offset="1" stopColor="#8E5E12" />
          </linearGradient>
        ) : (
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FF9BD2" />
            <stop offset=".25" stopColor="#FFE38A" />
            <stop offset=".5" stopColor="#9BF2C0" />
            <stop offset=".75" stopColor="#8FD3FF" />
            <stop offset="1" stopColor="#C6A2FF" />
          </linearGradient>
        )}
      </defs>
      <g transform="rotate(-35 24 24)" stroke="#2b2520" strokeWidth={2.2} strokeLinejoin="round">
        <circle cx={14} cy={24} r={9} fill={`url(#${id})`} />
        <circle cx={14} cy={24} r={3.5} fill="#fbf5e6" />
        <path d="M22 21 H43 V27 H39 V32 H35 V27 H31 V31 H27 V27 H22 Z" fill={`url(#${id})`} />
      </g>
    </svg>
  );
}

/** A key in the machine: on a hang card under a clear bubble. */
function KeyItem({ kind, w }: { kind: 'gold' | 'prism'; w: number }) {
  const h = w * 1.36;
  const prism = kind === 'prism';
  return (
    <div className="ki" style={{ width: w, height: h, fontSize: w / 10 }}>
      <div className="ki-card" data-prism={prism || undefined}>
        <span className="ki-hole" />
        <span className="ki-title">{prism ? 'PRISMATIC' : 'GOLDEN'}<br />KEY</span>
        <span className="ki-bubble"><Key kind={kind} size={w * 0.74} /></span>
        <span className="ki-foot">{prism ? 'OPENS ANYONE' : 'OPENS A HIKER'}</span>
      </div>
    </div>
  );
}

// ── Packs ───────────────────────────────────────────────────────────

type Emblem = 'fan' | 'classes' | 'family' | 'bars' | 'variants' | 'booster';
interface PackDef {
  id: string;
  slot: string;
  name: [string, string?];
  title: string;
  color: string;
  cards: number;
  pick: number;
  gold?: number;
  prism?: number;
  emblem: Emblem;
  q?: boolean;
  you?: boolean;
  kind: 'pack' | 'set' | 'box' | 'key-gold' | 'key-prism';
  blurb: string;
}

const ITEMS: PackDef[] = [
  { id: 'random', slot: 'A1', name: ['RANDOM', 'PACK'], title: 'Random Pack', color: '#8E979F', cards: 3, pick: 1, gold: 30, emblem: 'fan', q: true, kind: 'pack', blurb: 'Draw 3 hikers and choose 1.' },
  { id: 'random-class', slot: 'A2', name: ['RANDOM', 'CLASS'], title: 'Random Class', color: '#1F8A7A', cards: 3, pick: 1, gold: 30, emblem: 'classes', q: true, kind: 'pack', blurb: 'Draw 3 hikers who share a class and choose 1. The class is a surprise.' },
  { id: 'random-family', slot: 'A3', name: ['RANDOM', 'FAMILY'], title: 'Random Family', color: '#D9642E', cards: 3, pick: 1, gold: 30, emblem: 'family', q: true, kind: 'pack', blurb: 'Draw 3 hikers from one family and choose 1. The family is a surprise.' },
  { id: 'random-difficulty', slot: 'A4', name: ['RANDOM', 'DIFFICULTY'], title: 'Random Difficulty', color: '#2F6FA8', cards: 3, pick: 1, gold: 30, emblem: 'bars', q: true, kind: 'pack', blurb: 'Draw 3 hikers from one difficulty and choose 1. The difficulty is a surprise.' },
  { id: 'class', slot: 'B1', name: ['CLASS', 'PACK'], title: 'Class Pack', color: '#0F5E54', cards: 3, pick: 1, gold: 45, emblem: 'classes', you: true, kind: 'pack', blurb: 'Pick a class, then draw 3 hikers who have it and choose 1.' },
  { id: 'family', slot: 'B2', name: ['FAMILY', 'PACK'], title: 'Family Pack', color: '#A8401C', cards: 3, pick: 1, gold: 45, emblem: 'family', you: true, kind: 'pack', blurb: 'Pick a family, then draw 3 of its hikers and choose 1.' },
  { id: 'difficulty', slot: 'B3', name: ['DIFFICULTY', 'PACK'], title: 'Difficulty Pack', color: '#1D4E8A', cards: 3, pick: 1, gold: 45, emblem: 'bars', you: true, kind: 'pack', blurb: 'Pick Easy, Medium, Hard or Expert, then draw 3 hikers from it and choose 1.' },
  { id: 'variants', slot: 'B4', name: ['VARIANTS', 'PACK'], title: 'Variants Pack', color: '#B23A48', cards: 3, pick: 1, gold: 75, prism: 6, emblem: 'variants', kind: 'pack', blurb: 'Draw 3 variants (other versions of hikers you know) and choose 1.' },
  { id: 'booster-set', slot: 'C1', name: ['BOOSTER', 'SET'], title: 'Booster Set', color: '#7A35C9', cards: 2, pick: 0, gold: 55, emblem: 'fan', q: true, kind: 'set', blurb: '2 random packs. Each one draws 3 hikers, and you choose 1 from each.' },
  { id: 'booster-box', slot: 'C2', name: ['BOOSTER', 'BOX'], title: 'Booster Box', color: '#B8860B', cards: 3, pick: 0, gold: 80, prism: 6, emblem: 'fan', kind: 'box', blurb: '3 random packs. Each one draws 3 hikers, and you choose 1 from each.' },
  { id: 'key-gold', slot: 'C3', name: ['GOLDEN', 'KEY'], title: 'Golden Key', color: '#E7B53A', cards: 0, pick: 0, gold: 50, emblem: 'fan', kind: 'key-gold', blurb: 'Opens a Locked hiker in Hiker Select. Most take 1 or 2; rarer hikers take more.' },
  { id: 'key-prism', slot: 'C4', name: ['PRISMATIC', 'KEY'], title: 'Prismatic Key', color: '#C6A2FF', cards: 0, pick: 0, prism: 8, emblem: 'fan', kind: 'key-prism', blurb: 'Opens any Locked hiker on its own, however rare.' },
];
const ITEM = (id: string) => ITEMS.find((i) => i.id === id)!;

const BAND_COLORS = ['#4E9A5F', '#C9A227', '#D9642E', '#B23A48'];

function EmblemArt({ p }: { p: PackDef }) {
  const q = p.q;
  const ink = '#2b2520';
  const big = (s: string, y = 64, size = 40) => (
    <text x={50} y={y} textAnchor="middle" fill="#fff6e4" stroke={ink} strokeWidth={5} paintOrder="stroke" style={{ font: `400 ${size}px var(--font-slab)` }}>{s}</text>
  );
  let art: ReactNode = null;
  if (p.emblem === 'fan' || p.emblem === 'booster') {
    const n = p.emblem === 'booster' ? 5 : 3;
    art = (
      <g stroke={ink} strokeWidth={2.6} strokeLinejoin="round">
        {Array.from({ length: n }, (_, i) => {
          const a = (i - (n - 1) / 2) * (n === 5 ? 14 : 20);
          const mid = i === (n - 1) / 2;
          return <rect key={i} x={33} y={20} width={34} height={50} rx={5} fill={mid ? p.color : '#fff6e4'} transform={`rotate(${a} 50 84)`} />;
        })}
        {p.emblem === 'booster' ? big(`×${p.cards}`, 58, 22) : big('?', 60, 34)}
      </g>
    );
  } else if (p.emblem === 'classes') {
    const cls = ['leader', 'scout', 'crafter', 'chef', 'hardy', 'support'] as const;
    art = (
      <g>
        {cls.map((c, i) => {
          const a = (i / cls.length) * Math.PI * 2 - Math.PI / 2;
          const x = 50 + Math.cos(a) * 30, y = 50 + Math.sin(a) * 30;
          return (
            <g key={c} transform={`translate(${x - 11} ${y - 11})`}>
              <circle cx={11} cy={11} r={12} fill={CLASS_COLORS[c]} stroke={ink} strokeWidth={2} />
              <g transform="translate(3 3) scale(0.68)"><path d={CLASS_GLYPHS[c]} fill="none" stroke="#fff6e4" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /></g>
            </g>
          );
        })}
        {q ? big('?', 64, 34) : <path d="M38 50 l9 9 l16 -18" fill="none" stroke={ink} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />}
      </g>
    );
  } else if (p.emblem === 'family') {
    art = (
      <g stroke={ink} strokeWidth={3} strokeLinejoin="round">
        <path d="M18 50 L50 22 L82 50 Z" fill={p.color} />
        <rect x={26} y={48} width={48} height={34} fill="#fff6e4" />
        <rect x={56} y={26} width={8} height={14} fill={p.color} />
        {q ? <><rect x={42} y={58} width={16} height={24} fill={p.color} />{big('?', 79, 22)}</> : <path d="M50 76 C38 66 40 56 46 56 C49 56 50 59 50 59 C50 59 51 56 54 56 C60 56 62 66 50 76 Z" fill="#E5624A" strokeWidth={2.4} />}
      </g>
    );
  } else if (p.emblem === 'bars') {
    art = (
      <g stroke={ink} strokeWidth={2.6} strokeLinejoin="round">
        {BAND_COLORS.map((c, i) => <rect key={i} x={20 + i * 16} y={70 - (i + 1) * 12} width={12} height={(i + 1) * 12 + 6} rx={2} fill={c} />)}
        {q && big('?', 58, 34)}
      </g>
    );
  } else if (p.emblem === 'variants') {
    art = (
      <g stroke={ink} strokeWidth={2.6} strokeLinejoin="round">
        <circle cx={60} cy={36} r={12} fill={p.color} />
        <path d="M38 80 C38 60 48 52 60 52 C72 52 82 60 82 80 Z" fill={p.color} />
        <circle cx={42} cy={40} r={13} fill="#fff6e4" />
        <path d="M18 84 C18 62 30 55 42 55 C54 55 66 62 66 84 Z" fill="#fff6e4" />
        <path d="M74 14 l3 7 l7 1 l-5 5 l1.5 7 l-6.5 -3.5 l-6.5 3.5 l1.5 -7 l-5 -5 l7 -1 z" fill="#E9C46A" strokeWidth={2} />
      </g>
    );
  }
  return <svg viewBox="0 0 100 100" width="100%" height="100%">{art}</svg>;
}

function YouPick() {
  const pts = Array.from({ length: 24 }, (_, i) => {
    const r = i % 2 ? 40 : 50;
    const a = (i / 24) * Math.PI * 2;
    return `${50 + Math.cos(a) * r},${50 + Math.sin(a) * r}`;
  }).join(' ');
  return (
    <svg className="fp-you" viewBox="0 0 100 100">
      <polygon points={pts} fill="#E9C46A" stroke="#2b2520" strokeWidth={4} />
      <text x={50} y={46} textAnchor="middle" style={{ font: '400 22px var(--font-pixel)' }} fill="#2b2520">YOU</text>
      <text x={50} y={68} textAnchor="middle" style={{ font: '400 22px var(--font-pixel)' }} fill="#2b2520">PICK</text>
    </svg>
  );
}

function FoilPack({ p, w, tear = false, bare = false }: { p: PackDef; w: number; tear?: boolean; bare?: boolean }) {
  if (p.kind === 'box') return <BoosterBox p={p} w={w * 1.45} />;
  if (p.kind === 'set' && !bare) return <BundleArt p={p} w={w} />;
  if (p.kind === 'key-gold' || p.kind === 'key-prism') return <KeyItem kind={p.kind === 'key-gold' ? 'gold' : 'prism'} w={w * 1.05} />;
  const longest = Math.max(...p.name.map((s) => (s ?? '').length));
  const nameEm = Math.min(1.22, 7.4 / (longest * 0.74));
  return (
    <div className="fp" style={{ width: w, height: (w * 900) / 560, fontSize: w / 10, '--pc': p.color } as CSSProperties} data-small={w < 130 || undefined}>
      <img className="fp-foil" src={`${ZZ}packs/${p.id}.png`} alt="" />
      <div className="fp-lab">
        <span className="fp-brand">HIKE IN THE WOODS</span>
        <span className="fp-emb">
          <EmblemArt p={p} />
          {p.you && <YouPick />}
        </span>
        <span className="fp-name" style={{ fontSize: `${nameEm}em` }}>
          {p.name[0]}
          {p.name[1] && <><br />{p.name[1]}</>}
        </span>
        <span className="fp-tag">{p.kind === 'set' ? '2 RANDOM PACKS' : `DRAW ${p.cards} · CHOOSE ${p.pick}`}</span>
      </div>
      <img className="fp-shade" src={`${ZZ}packs/shade.png`} alt="" />
      <img className="fp-spec" src={`${ZZ}packs/spec.png`} alt="" />
      {tear && <span className="fp-tear" />}
    </div>
  );
}

/** The Booster Set: two mystery packs held by a paper band. */
function BundleArt({ p, w }: { p: PackDef; w: number }) {
  const h = (w * 900) / 560;
  return (
    <div style={{ position: 'relative', width: w * 1.22, height: h * 1.02, fontSize: w / 10 }}>
      <div style={{ position: 'absolute', left: 0, top: 0, rotate: '-8deg', filter: 'brightness(.82)' }}><FoilPack p={p} w={w} bare /></div>
      <div style={{ position: 'absolute', left: w * 0.22, top: h * 0.02, rotate: '5deg' }}><FoilPack p={p} w={w} bare /></div>
      <div style={{ position: 'absolute', left: w * 0.02, right: w * 0.02, top: h * 0.79, height: '1.5em', rotate: '-1.5deg', background: 'linear-gradient(#fff6e4,#e9d9b6)', border: '.16em solid #2b2520', borderRadius: '.2em', display: 'grid', placeItems: 'center', font: '400 .5em var(--font-pixel)', letterSpacing: '.14em', color: '#2b2520', boxShadow: '0 .2em .3em rgba(0,0,0,.35)', whiteSpace: 'nowrap' }}>2 RANDOM PACKS</div>
    </div>
  );
}

function BoosterBox({ p, w }: { p: PackDef; w: number }) {
  const h = w * 0.86;
  const tops = ['random-family', 'random', 'random-difficulty'];
  return (
    <div className="bb" style={{ width: w, height: h, fontSize: w / 10 }}>
      <svg viewBox="0 0 200 172" width={w} height={h}>
        <defs>
          <pattern id="bbfoil" patternUnits="objectBoundingBox" width="1" height="1">
            <image href={`${ZZ}packs/booster-box.png`} x={-20} y={-60} width={240} height={385} preserveAspectRatio="none" />
          </pattern>
          <linearGradient id="bbside" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6E4E0A" /><stop offset="1" stopColor="#3E2C06" /></linearGradient>
        </defs>
        {/* the lid, folded back */}
        <polygon points="22,46 182,46 174,10 14,10" fill="url(#bbfoil)" stroke="#2b2520" strokeWidth={3} strokeLinejoin="round" />
        <text x={98} y={33} textAnchor="middle" style={{ font: '400 11px var(--font-pixel)', letterSpacing: 2 }} fill="#2b2520">3 RANDOM PACKS</text>
        {/* inside: pack tops in a row */}
        <polygon points="22,46 182,46 196,64 36,64" fill="#1d1610" stroke="#2b2520" strokeWidth={3} strokeLinejoin="round" />
        {tops.map((t, i) => (
          <g key={t} transform={`translate(${40 + i * 46} 34)`}>
            <rect x={0} y={0} width={40} height={32} rx={3} fill={ITEM(t).color} stroke="#2b2520" strokeWidth={1.8} />
            <path d="M0 5 l2.5 -3.5 l2.5 3.5 l2.5 -3.5 l2.5 3.5 l2.5 -3.5 l2.5 3.5 l2.5 -3.5 l2.5 3.5 l2.5 -3.5 l2.5 3.5 l2.5 -3.5 l2.5 3.5 l2.5 -3.5 l2.5 3.5 l2.5 -3.5 l2.5 3.5" fill="none" stroke="#fff6e4" strokeWidth={1.2} opacity={0.8} />
          </g>
        ))}
        {/* the front and side */}
        <polygon points="182,64 196,64 196,158 182,168" fill="url(#bbside)" stroke="#2b2520" strokeWidth={3} strokeLinejoin="round" />
        <rect x={8} y={64} width={174} height={104} rx={3} fill="url(#bbfoil)" stroke="#2b2520" strokeWidth={3} />
        <rect x={16} y={72} width={158} height={20} rx={3} fill="rgba(20,14,10,.55)" />
        <text x={95} y={86} textAnchor="middle" style={{ font: '400 9px var(--font-pixel)', letterSpacing: 2 }} fill="#fff6e4">HIKE IN THE WOODS</text>
        <text x={95} y={124} textAnchor="middle" fill="#fff6e4" stroke="#2b2520" strokeWidth={5} paintOrder="stroke" style={{ font: '400 25px var(--font-slab)' }}>BOOSTER</text>
        <text x={95} y={152} textAnchor="middle" fill="#fff6e4" stroke="#2b2520" strokeWidth={5} paintOrder="stroke" style={{ font: '400 25px var(--font-slab)' }}>BOX</text>
        <polygon points="8,64 60,64 8,120" fill="#fff" opacity={0.12} />
      </svg>
    </div>
  );
}

// ── Shared CSS ──────────────────────────────────────────────────────

const CSS = `
.fp { position:relative; flex:none; filter: drop-shadow(0 .25em .35em rgba(0,0,0,.45)); }
.fp > img { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
.fp-shade { mix-blend-mode: soft-light; opacity:.95; }
.fp-spec { mix-blend-mode: screen; opacity:.5; }
.fp-lab { position:absolute; left:7%; right:7%; top:9.5%; bottom:9.5%; display:flex; flex-direction:column; align-items:center; }
.fp-brand { margin-top:.6em; font: 400 .34em var(--font-pixel); letter-spacing:.2em; color:#fff6e4; background:rgba(20,14,10,.55); padding:.4em .8em; border-radius:.5em; white-space:nowrap; }
.fp-emb { position:relative; margin-top:.6em; width:5.2em; height:5.2em; border-radius:50%; background: radial-gradient(circle at 40% 32%, #fffaf0, #eadbbd); box-shadow: 0 0 0 .16em #2b2520, 0 0 0 .44em var(--pc), 0 0 0 .6em #2b2520, 0 .45em .7em rgba(0,0,0,.35); padding:.35em; box-sizing:border-box; }
.fp-you { position:absolute; right:-1.2em; top:-.9em; width:2.5em; height:2.5em; rotate:12deg; filter: drop-shadow(0 .1em 0 rgba(0,0,0,.3)); }
.fp-name { margin-top:.7em; text-align:center; font-family: var(--font-slab); line-height:.98; color:#fff6e4; letter-spacing:.02em;
  text-shadow: 0 .07em 0 #2b2520, .07em 0 0 #2b2520, -.07em 0 0 #2b2520, 0 -.07em 0 #2b2520, .05em .05em 0 #2b2520, -.05em .05em 0 #2b2520, .05em -.05em 0 #2b2520, -.05em -.05em 0 #2b2520, 0 .16em 0 rgba(0,0,0,.35); }
.fp-tag { margin-top:auto; margin-bottom:.5em; font: 400 .34em var(--font-pixel); letter-spacing:.16em; color:#fff6e4; background:#2b2520; padding:.5em .9em; border-radius:2em; white-space:nowrap; }
.fp[data-small] .fp-brand, .fp[data-small] .fp-tag { visibility:hidden; }
.fp-tear { position:absolute; left:4%; right:4%; top:8.6%; border-top:.07em dashed #fff6e4; filter: drop-shadow(0 0 .1em #2b2520); }
.bb { position:relative; flex:none; filter: drop-shadow(0 .3em .4em rgba(0,0,0,.5)); }
.ki { position:relative; flex:none; filter: drop-shadow(0 .25em .35em rgba(0,0,0,.45)); }
.ki-card { position:absolute; inset:0; border-radius:.6em; background: linear-gradient(160deg,#fff6e4,#e9d9b6); border:.22em solid #2b2520; display:flex; flex-direction:column; align-items:center; }
.ki-card[data-prism] { background: linear-gradient(160deg,#ffe3f2,#fff3c9 30%,#dcf9e8 55%,#dcefff 78%,#ece0ff); }
.ki-hole { margin-top:.5em; width:2.2em; height:.7em; border-radius:1em; background:#2b2520; opacity:.85; }
.ki-title { margin-top:.4em; text-align:center; font: 400 1.05em/1 var(--font-slab); color:#2b2520; }
.ki-bubble { margin-top:.4em; width:8em; height:6.6em; border-radius:1.4em; display:grid; place-items:center; background: radial-gradient(circle at 35% 25%, rgba(255,255,255,.9), rgba(255,255,255,.25) 40%, rgba(255,255,255,.1)); box-shadow: inset 0 0 0 .15em rgba(43,37,32,.35), inset 0 -.4em .8em rgba(0,0,0,.08); }
.ki-foot { margin-top:auto; margin-bottom:.6em; font: 400 .42em var(--font-pixel); letter-spacing:.14em; color:#6e5a44; }
.zz-price { display:inline-flex; align-items:center; gap:6px; font: 400 18px var(--font-slab); color:#2b2520; }
`;

// ── The Shop screen ─────────────────────────────────────────────────

const SHOP_CSS = `
.sp { position:fixed; inset:0; }
.sp-kick { position:absolute; left:44px; top:26px; font: 400 14px var(--font-pixel); letter-spacing:3px; color:#F2C94C; }
.sp-title { position:absolute; left:40px; top:44px; font: 400 58px/1 var(--font-slab); color:#fff6e4;
  text-shadow: 0 4px 0 #2b2520, 3px 0 0 #2b2520, -3px 0 0 #2b2520, 0 -3px 0 #2b2520, 3px 3px 0 #2b2520, -3px 3px 0 #2b2520, 3px -3px 0 #2b2520, -3px -3px 0 #2b2520, 0 9px 0 rgba(0,0,0,.35); }
.sp-wallet { position:absolute; right:160px; top:34px; display:flex; gap:12px; }
.sp-wallet span { display:flex; align-items:center; gap:8px; padding:5px 14px 5px 7px; background:#fff8ec; border:3px solid #2b2520; border-radius:24px; font: 400 22px var(--font-slab); color:#2b2520; box-shadow:0 4px 0 #2b2520; }
.sp-exit { position:absolute; right:36px; top:34px; padding:10px 20px; background:#fff8ec; border:3px solid #2b2520; box-shadow:0 5px 0 #2b2520; font: 400 22px var(--font-slab); color:#2b2520; border-radius:6px; }
.sp-tabs { position:absolute; left:36px; top:132px; width:300px; display:flex; flex-direction:column; gap:14px; }
.sp-tab { display:flex; align-items:center; gap:14px; height:86px; padding:0 14px 0 0; overflow:hidden; background:#f6eedb; border:3px solid #2b2520; box-shadow:0 6px 0 #2b2520; color:#2b2520; border-radius:8px; }
.sp-tab .ic { flex:none; width:80px; height:100%; display:grid; place-items:center; background:var(--c); border-right:3px solid #2b2520; }
.sp-tab b { display:block; font: 400 27px/1 var(--font-slab); }
.sp-tab small { display:block; margin-top:5px; font: 400 10px var(--font-pixel); letter-spacing:1.4px; color:#6b5b49; }
.sp-tab[data-on] { background:var(--c); color:#fff6e4; outline:4px solid #F2C94C; outline-offset:3px; }
.sp-tab[data-on] small { color:#f3e6cc; }
.sp-tab[data-on] .ic { background:#fff6e4; }
.sp-coll { position:absolute; left:36px; top:470px; width:300px; padding:14px 16px 16px; background:rgba(20,10,30,.55); border:3px solid #2b2520; border-radius:10px; color:#fff6e4; }
.sp-coll h4 { margin:0; font: 400 12px var(--font-pixel); letter-spacing:2px; color:#F2C94C; }
.sp-coll .n { margin-top:6px; font: 400 30px var(--font-slab); }
.sp-coll .bar { margin-top:8px; height:12px; border-radius:6px; background:rgba(255,255,255,.18); border:2px solid #2b2520; overflow:hidden; }
.sp-coll .bar i { display:block; height:100%; background: linear-gradient(90deg,#E9B44C,#F7D98A); }
.sp-coll .faces { display:flex; flex-wrap:wrap; gap:5px; margin-top:12px; }
.sp-coll .faces span { width:38px; height:38px; border-radius:50%; overflow:hidden; box-shadow: 0 0 0 2px #2b2520; background:#555; position:relative; }
.sp-coll .faces span[data-locked] { filter: grayscale(1) brightness(.45); }
.sp-coll .rows { margin-top:12px; font: 400 13px/1.7 var(--font-body); color:#e9dfef; }
.sp-coll .rows b { color:#fff6e4; }

/* The vending machine */
.vm { position:absolute; left:372px; top:118px; width:1190px; height:862px; }
.vm-top { position:absolute; left:30px; right:30px; top:0; height:74px; border-radius:16px 16px 0 0; background: linear-gradient(#3e2a1c,#24170f); border:4px solid #2b2520; display:grid; place-items:center; overflow:hidden; }
.vm-top b { font: 400 44px/1 var(--font-slab); color:#FFE9B0; letter-spacing:.06em; text-shadow: 0 0 10px rgba(255,200,90,.85), 0 0 26px rgba(255,170,60,.55); }
.vm-bulbs { position:absolute; inset:6px; border-radius:12px; background: radial-gradient(circle, #FFE08A 0 3px, transparent 3.6px) 0 0 / 22px 22px; -webkit-mask: linear-gradient(#000 0 0) top/100% 8px no-repeat, linear-gradient(#000 0 0) bottom/100% 8px no-repeat; mask: linear-gradient(#000 0 0) top/100% 8px no-repeat, linear-gradient(#000 0 0) bottom/100% 8px no-repeat; opacity:.9; filter: drop-shadow(0 0 3px #FFC24A); }
.vm-body { position:absolute; left:0; right:0; top:68px; bottom:0; border-radius:22px; background: linear-gradient(90deg,#d8c7a6,#f2e6cf 6%,#efe1c4 60%,#dccaa6); border:4px solid #2b2520; box-shadow: 0 14px 0 #2b2520, 0 30px 60px rgba(0,0,0,.5); overflow:hidden; }
.vm-stripe { position:absolute; left:0; right:0; height:14px; }
.vm-glass { position:absolute; left:30px; top:34px; width:784px; height:612px; border-radius:12px; background: linear-gradient(#2c2340,#140f1e); border:5px solid #2b2520; box-shadow: inset 0 0 0 6px #9aa3ab, inset 0 0 0 9px #2b2520, inset 0 10px 40px rgba(0,0,0,.6); overflow:hidden; }
.vm-light { position:absolute; left:20px; right:20px; top:12px; height:10px; border-radius:6px; background:#fff3d6; box-shadow: 0 0 18px 6px rgba(255,240,200,.55), 0 60px 120px 40px rgba(255,240,200,.10); }
.vm-shelf { position:absolute; left:14px; right:14px; height:192px; }
.vm-slot { position:absolute; bottom:28px; width:188px; height:160px; display:flex; align-items:flex-end; justify-content:center; }
.vm-slot[data-sel] > div:first-child { translate:0 -10px; filter: drop-shadow(0 0 14px rgba(255,214,120,.95)) drop-shadow(0 12px 10px rgba(0,0,0,.5)); }
.vm-coil { position:absolute; left:12px; right:12px; bottom:-6px; height:26px; }
.vm-rail { position:absolute; left:0; right:0; bottom:0; height:30px; background: linear-gradient(#b9c0c6,#6e767d); border-top:2px solid #2b2520; border-bottom:2px solid #2b2520; }
.vm-tag { position:absolute; bottom:4px; display:flex; align-items:center; gap:8px; height:22px; padding:0 8px; border-radius:4px; background:#1d1a22; color:#fff6e4; font: 400 15px var(--font-slab); border:2px solid #2b2520; }
.vm-tag i { font: 400 12px var(--font-pixel); font-style:normal; letter-spacing:1px; color:#9fd8ff; }
.vm-tag[data-sel] { background:#F2C94C; color:#2b2520; }
.vm-tag[data-sel] i { color:#7A35C9; }
.vm-refl { position:absolute; inset:0; pointer-events:none; background: linear-gradient(112deg, rgba(255,255,255,.12) 0 14%, transparent 14% 36%, rgba(255,255,255,.07) 36% 41%, transparent 41% 100%); }
.vm-side { position:absolute; left:836px; top:34px; width:326px; height:612px; }
.vm-screen { position:relative; height:430px; border-radius:12px; border:5px solid #2b2520; background: radial-gradient(ellipse at 50% 30%, #173a3a, #0b1d1f); box-shadow: inset 0 0 0 4px #6e767d, inset 0 0 30px rgba(0,0,0,.6); overflow:hidden; color:#d9fff2; }
.vm-screen::after { content:''; position:absolute; inset:0; pointer-events:none; background: repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 1px, transparent 1px 3px); }
.vs-code { position:absolute; left:16px; top:14px; font: 400 13px var(--font-pixel); letter-spacing:2px; color:#7fe3c4; }
.vs-title { position:absolute; left:16px; right:16px; top:34px; font: 400 27px/1.05 var(--font-slab); color:#fff6e4; text-shadow: 0 0 10px rgba(127,227,196,.5); }
.vs-art { position:absolute; left:16px; top:80px; }
.vs-info { position:absolute; left:150px; right:14px; top:84px; }
.vm-screen[data-pick] .vs-info { left:116px; }
.vs-info { font: 400 14px/1.42 var(--font-body); color:#d9fff2; }
.vs-info .k { display:inline-block; margin-bottom:8px; padding:3px 8px; border-radius:4px; background:rgba(127,227,196,.16); font: 400 11px var(--font-pixel); letter-spacing:1.5px; color:#7fe3c4; }
.vs-each { position:absolute; left:16px; right:16px; bottom:66px; }
.vs-each b { display:block; font: 400 11px var(--font-pixel); letter-spacing:2px; color:#7fe3c4; margin-bottom:6px; }
.vs-each span { display:flex; gap:12px; }
.vs-odds { position:absolute; left:16px; right:16px; bottom:70px; display:flex; gap:6px; }
.vs-odds span { flex:1; padding:4px 0; border-radius:4px; text-align:center; font: 400 10px/1.3 var(--font-pixel); letter-spacing:1px; color:#1d1a22; }
.vs-cost { position:absolute; left:16px; right:16px; bottom:14px; display:flex; align-items:center; gap:12px; font: 400 32px var(--font-slab); color:#fff6e4; }
.vs-cost small { font: 400 12px var(--font-pixel); letter-spacing:1.5px; color:#7fe3c4; }
.vs-cost .or { font: 400 13px var(--font-pixel); color:#7fe3c4; }
.vm-buy { position:relative; margin-top:16px; height:70px; display:flex; align-items:center; justify-content:center; gap:12px; border-radius:14px; background: linear-gradient(#ffd25e,#e9a530); border:4px solid #2b2520; box-shadow: 0 7px 0 #2b2520, inset 0 4px 0 rgba(255,255,255,.5); font: 400 32px var(--font-slab); color:#2b2520; }
.vm-pad { margin-top:18px; display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; padding:12px; border-radius:10px; background:#cdbd9d; border:3px solid #2b2520; }
.vm-pad span { height:30px; display:grid; place-items:center; border-radius:6px; background:#f6eedb; border:2px solid #2b2520; box-shadow:0 3px 0 #2b2520; font: 400 14px var(--font-pixel); color:#2b2520; }
.vm-pad span[data-on] { background:#F2C94C; }
.vm-coin { position:absolute; right:12px; bottom:-128px; width:116px; height:96px; border-radius:10px; background:#cdbd9d; border:3px solid #2b2520; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; }
.vm-coin i { width:10px; height:44px; border-radius:5px; background:#1d1a22; box-shadow: inset 0 0 0 2px #6e767d; }
.vm-coin small { font: 400 9px var(--font-pixel); letter-spacing:1px; color:#4a3e30; text-align:center; }
.vm-tray { position:absolute; left:30px; top:664px; width:784px; height:96px; border-radius:12px; background:#1d1610; border:5px solid #2b2520; box-shadow: inset 0 0 0 5px #9aa3ab, inset 0 0 0 8px #2b2520; overflow:hidden; }
.vm-flap { position:absolute; left:18px; right:18px; top:12px; height:50px; border-radius:8px; background: linear-gradient(#56505c,#2e2934); border:3px solid #2b2520; display:grid; place-items:center; font: 400 18px var(--font-pixel); letter-spacing:5px; color:#bfb6c8; }
.vm-sticker { position:absolute; left:850px; top:664px; width:290px; padding:10px 12px; border-radius:8px; background:#fff6e4; border:3px dashed #b9a684; font: 400 13px/1.45 var(--font-body); color:#4a3e30; rotate:-1.5deg; }
.vm-sticker b { font: 400 11px var(--font-pixel); letter-spacing:1.5px; color:#B5533C; }
.vs-pick { position:absolute; left:14px; right:14px; top:222px; display:grid; grid-template-columns: 1fr 1fr; gap:6px; }
.vs-pick > b { grid-column: 1 / -1; font: 400 11px var(--font-pixel); letter-spacing:2px; color:#7fe3c4; }
.vs-pick span { display:flex; align-items:center; gap:7px; height:36px; padding:0 6px; border-radius:6px; background:rgba(127,227,196,.10); border:2px solid rgba(127,227,196,.35); font: 400 14px/1 var(--font-slab); color:#fff6e4; }
.vs-pick span i { display:flex; flex-direction:column; gap:3px; font-style:normal; }
.vs-pick span em { font: 400 8px var(--font-pixel); font-style:normal; letter-spacing:1px; color:#F2C94C; }
.vs-pick span[data-on] { background:#F2C94C; border-color:#F2C94C; color:#2b2520; }
.vs-pick span[data-on] em { color:#7A35C9; }
.vs-pick span[data-off] { opacity:.4; }
.vs-pick .fc { display:flex; }
.vs-pick .fc img { width:22px; height:22px; border-radius:50%; object-fit:cover; object-position:62% 28%; margin-right:-6px; box-shadow:0 0 0 1.5px #0b1d1f; background:#444; }
.vs-conf { position:absolute; inset:0; z-index:3; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; background:rgba(8,22,23,.88); text-align:center; font: 400 22px/1.3 var(--font-slab); color:#fff6e4; padding:0 20px; }
.vs-conf div { display:flex; gap:10px; }
.vs-conf span { padding:8px 16px; border-radius:6px; border:3px solid #2b2520; font: 400 18px var(--font-slab); color:#2b2520; }
`;

const TABS = [
  { id: 'packs', name: 'Packs & Keys', line: 'PACKS, BOXES AND KEYS', color: '#7A35C9' },
  { id: 'art', name: 'Card Art', line: 'GOLDEN AND PRISMATIC CARDS', color: '#B8860B' },
  { id: 'cos', name: 'Cosmetics', line: 'HATS, FLAGS, TABLES AND MORE', color: '#2E7D6B' },
];

function TabIcon({ id }: { id: string }) {
  if (id === 'packs') return <div style={{ width: 40 }}><FoilPack p={ITEM('booster-set')} w={40} /></div>;
  if (id === 'art')
    return <svg width={40} height={50} viewBox="0 0 40 50"><rect x={4} y={3} width={32} height={44} rx={4} fill="#F2D27A" stroke="#2b2520" strokeWidth={2.5} /><rect x={9} y={8} width={22} height={20} rx={2} fill="#B8860B" stroke="#2b2520" strokeWidth={1.5} /><path d="M8 34 H32 M8 40 H24" stroke="#2b2520" strokeWidth={2} /></svg>;
  return <img src={`${ZZ}hats/crown.png`} alt="" style={{ width: 54 }} />;
}

const OWNED = ['wyatt', 'mom', 'ellie', 'finn', 'gdog', 'wink', 'cody', 'sherman', 'pearl', 'brutus', 'duke', 'catie', 'erin'];
const LOCKED = ['scarlet', 'hershal', 'sinjon', 'kai', 'boss-and-gracie', 'loki', 'coco', 'muffin', 'melissa', 'jackson', 'anni', 'ben', 'madeline', 'agility-finn', 'nosework-ellie'];

function Frame({ tab, children }: { tab: string; children: ReactNode }) {
  return (
    <div className="sp">
      <style>{CSS + SHOP_CSS + PANE_CSS}</style>
      <ShopBg />
      <div className="sp-kick">SHOP · WYATT</div>
      <div className="sp-title">Trading Post</div>
      <div className="sp-wallet">
        <span><Cap kind="gold" size={30} />240</span>
        <span><Cap kind="prism" size={30} />12</span>
        <span><Key kind="gold" size={30} />3</span>
        <span><Key kind="prism" size={30} />1</span>
      </div>
      <div className="sp-exit">EXIT</div>
      <div className="sp-tabs">
        {TABS.map((t) => (
          <div key={t.id} className="sp-tab" style={{ '--c': t.color } as CSSProperties} {...(t.id === tab ? { 'data-on': '' } : {})}>
            <span className="ic"><TabIcon id={t.id} /></span>
            <span><b>{t.name}</b><small>{t.line}</small></span>
          </div>
        ))}
      </div>
      <div className="sp-coll">
        <h4>YOUR HIKERS</h4>
        <div className="n">{OWNED.length} of {OWNED.length + LOCKED.length}</div>
        <div className="bar"><i style={{ width: `${(OWNED.length / (OWNED.length + LOCKED.length)) * 100}%` }} /></div>
        <div className="faces">
          {[...OWNED.slice(10), ...LOCKED.slice(0, 10)].map((id, i) => (
            <span key={id} {...(i >= 3 ? { 'data-locked': '' } : {})}><Face file={id} size={38} /></span>
          ))}
        </div>
        <div className="rows">Packs opened: <b>7</b><br />Golden caps earned: <b>612</b></div>
      </div>
      {children}
    </div>
  );
}

const ROSTER_ID: Record<string, string> = { wink: 'grandpaWink', sherman: 'grandpaSherman', 'boss-and-gracie': 'bossGracie', 'agility-finn': 'agilityFinn', 'nosework-ellie': 'noseworkEllie' };
const roster = (file: string) => ROSTER_ID[file] ?? file;

function Coil() {
  return (
    <svg className="vm-coil" viewBox="0 0 164 26" preserveAspectRatio="none">
      {Array.from({ length: 7 }, (_, i) => (
        <ellipse key={i} cx={12 + i * 23.3} cy={13} rx={13} ry={10} fill="none" stroke="#c9cfd4" strokeWidth={3} />
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <path key={i} d={`M${-1 + i * 23.3} 13 A13 10 0 0 0 ${25 + i * 23.3} 13`} fill="none" stroke="#eef1f3" strokeWidth={2} />
      ))}
    </svg>
  );
}

function Screen({ sel, pickFamily }: { sel: PackDef; pickFamily?: boolean }) {
  const odds: [Rarity, string][] = [['common', '55%'], ['rare', '30%'], ['epic', '12%'], ['legendary', '3%']];
  const isKey = sel.kind.startsWith('key');
  const fams: [string, string[], number, number][] = [
    ['Elmers', ['duke', 'scarlet', 'hershal'], 4, 3],
    ['Brooks', ['coco', 'muffin', 'melissa'], 3, 3],
    ['Sherman', ['kai', 'catie', 'madeline'], 3, 2],
    ['Leichty', ['erin', 'jackson', 'anni'], 4, 3],
    ['Other', ['loki', 'ben', 'agility-finn'], 4, 4],
    ['Holiday', [], 0, 0],
  ];
  return (
    <div className="vm-screen" {...(pickFamily ? { 'data-pick': '' } : {})}>
      <span className="vs-code">{sel.slot} · {isKey ? 'KEY' : sel.kind === 'box' ? 'BOX' : sel.kind === 'set' ? 'SET' : 'PACK'}</span>
      <span className="vs-title">{sel.title}</span>
      <span className="vs-art">{isKey ? <FoilPack p={sel} w={112} /> : sel.kind === 'box' ? <FoilPack p={sel} w={86} /> : sel.kind === 'set' ? <FoilPack p={sel} w={96} /> : <FoilPack p={sel} w={pickFamily ? 84 : 118} />}</span>
      <span className="vs-info">
        {!isKey && <span className="k">{sel.kind === 'set' ? '2 RANDOM PACKS' : sel.kind === 'box' ? '3 RANDOM PACKS' : `DRAW ${sel.cards} · CHOOSE ${sel.pick}`}</span>}
        <br />
        {sel.blurb}
        {isKey && <><br /><br />You have <b>3</b>.</>}
      </span>
      {pickFamily && (
        <div className="vs-pick">
          <b>PICK A FAMILY</b>
          {fams.map(([n, faces, total, fresh]) => (
            <span key={n} {...(n === 'Leichty' ? { 'data-on': '' } : {})} {...(total < 2 ? { 'data-off': '' } : {})}>
              <span className="fc">{faces.slice(0, 2).map((f) => <img key={f} src={P(f)} alt="" />)}</span>
              <i>{n}<em>{total < 2 ? 'NONE YET' : `${fresh} NEW OF ${total}`}</em></i>
            </span>
          ))}
        </div>
      )}
      {(sel.kind === 'set' || sel.kind === 'box') && (
        <div className="vs-each">
          <b>EACH ONE IS A</b>
          <span>{['random', 'random-class', 'random-family', 'random-difficulty'].map((id) => <FoilPack key={id} p={ITEM(id)} w={40} />)}</span>
        </div>
      )}
      {!isKey && !pickFamily && sel.kind === 'pack' && (
        <div className="vs-odds">
          {odds.map(([r, pct]) => <span key={r} style={{ background: RARITY[r].glow }}>{RARITY[r].name}<br />{pct}</span>)}
        </div>
      )}
      <div className="vs-cost">
        {sel.gold !== undefined && <><Cap kind="gold" size={34} />{sel.gold}</>}
        {sel.gold !== undefined && sel.prism !== undefined && <span className="or">OR</span>}
        {sel.prism !== undefined && <><Cap kind="prism" size={34} />{sel.prism}</>}
        <small style={{ marginLeft: 'auto' }}>{sel.gold !== undefined ? 'GOLDEN CAPS' : 'PRISMATIC CAPS'}</small>
      </div>
      {Q.get('confirm') && (
        <div className="vs-conf">
          Buy a {sel.title} for {sel.gold} golden caps?
          <div><span style={{ background: '#F2C94C' }}>BUY</span><span style={{ background: '#fff6e4' }}>CANCEL</span></div>
        </div>
      )}
    </div>
  );
}

function Vending({ selId }: { selId: string }) {
  const sel = ITEM(selId);
  const rows = ['A', 'B', 'C'];
  return (
    <div className="vm">
      <div className="vm-body">
        <div className="vm-stripe" style={{ top: 10, background: '#7A35C9' }} />
        <div className="vm-stripe" style={{ top: 24, height: 6, background: '#B4344C' }} />
        <div className="vm-glass">
          <span className="vm-light" />
          {rows.map((r, ri) => (
            <div key={r} className="vm-shelf" style={{ top: 22 + ri * 192 }}>
              <span className="vm-rail" />
              {ITEMS.filter((i) => i.slot[0] === r).map((it, ci) => {
                const on = it.id === selId;
                const w = it.kind === 'box' ? 104 : it.kind === 'set' ? 76 : it.kind.startsWith('key') ? 96 : 92;
                return (
                  <div key={it.id} className="vm-slot" style={{ left: ci * 188 }} {...(on ? { 'data-sel': '' } : {})}>
                    <div><FoilPack p={it} w={w} /></div>
                    <Coil />
                  </div>
                );
              })}
              {ITEMS.filter((i) => i.slot[0] === r).map((it, ci) => (
                <span key={it.id} className="vm-tag" style={{ left: ci * 188 + 46 }} {...(it.id === selId ? { 'data-sel': '' } : {})}>
                  <i>{it.slot}</i>
                  {it.gold !== undefined ? <><Cap kind="gold" size={16} />{it.gold}</> : <><Cap kind="prism" size={16} />{it.prism}</>}
                </span>
              ))}
            </div>
          ))}
          <span className="vm-refl" />
        </div>
        <div className="vm-side">
          <Screen sel={sel} pickFamily={Q.get('pick') === 'family'} />
          <div className="vm-buy">BUY</div>
          <div className="vm-pad">
            {['A', 'B', 'C', '◀', '1', '2', '3', '4'].map((k) => (
              <span key={k} {...(k === sel.slot[0] || k === sel.slot[1] ? { 'data-on': '' } : {})}>{k}</span>
            ))}
          </div>
        </div>
        <div className="vm-tray">
          {Q.get('tray') ? (
            <div style={{ position: 'absolute', left: 300, top: 18, rotate: '78deg' }}><FoilPack p={sel} w={64} /></div>
          ) : null}
          <div className="vm-flap" style={Q.get('tray') ? { top: 62, height: 30 } : undefined}>PUSH</div>
        </div>
        <div className="vm-sticker"><b>HOW IT WORKS</b><br />Click a pack, check it on the screen, then BUY. It drops in the tray; click it to open it.</div>
      </div>
      <div className="vm-top"><span className="vm-bulbs" /><b>TRADING POST</b></div>
    </div>
  );
}

// ── Golden and prismatic card art (Wyatt's design) ──────────────────

const FOIL_CSS = `
.fc { position:relative; display:inline-block; isolation:isolate; }
.fc [class*="_eng_"]::before, .fc [class*="_win_"]::before { opacity:0 !important; animation:none !important; }
/* Golden */
.fc-gold [class*="_paper_"] { background: linear-gradient(135deg,#fff1b0 0%,#e8bf52 22%,#fbe9a6 40%,#c99a2e 58%,#f6dc8a 76%,#b98a22 100%) !important; }
.fc-gold [class*="_eng_"] { background:#4A3418 !important; box-shadow: inset 0 0 0 2px #f3d98a, inset 0 0 0 4px #9a7428 !important; }
.fc-gold [class*="_scene_"] { opacity:.16; }
.fc-gold [class*="_hdr_"], .fc-prism [class*="_hdr_"] { font-size:0 !important; }
.fc-gold [class*="_hdr_"]::after { content:'★ HIKE IN THE WOODS ★'; font: 800 10px var(--font-stamp); letter-spacing:.32em; color:#F3D98A; }
.fc-gold [class*="_win_"] { background: linear-gradient(180deg,#f8eab8,#e2c26c) !important; border-color:#f3d98a !important; }
.fc-gold [class*="_wart_"] { filter: sepia(1) saturate(1.6) brightness(1.02) !important; mix-blend-mode: multiply !important; opacity:.55 !important; }
.fc-gold [class*="_wfade_"] { background: linear-gradient(180deg, transparent 50%, rgba(201,154,46,.35)) !important; }
.fc-gold [class*="_cutout_"] { filter: sepia(1) saturate(2.3) hue-rotate(-8deg) brightness(1.08) contrast(1.1) drop-shadow(0 6px 8px rgba(60,40,0,.4)) !important; }
.fc-gold [class*="_band_"] { background: linear-gradient(180deg,#f9e9a8,#e5c25f 45%,#f7e39a 60%,#d4ad49) !important; box-shadow: 0 -2px 0 #8fd0c4 inset, 0 2px 0 #8fd0c4 inset !important; }
.fc-gold [class*="_bandName_"] { color:#3d2a10 !important; }
.fc-gold [class*="_sub_"] { color:#F3E3B0 !important; }
.fc-gold [class*="_ft_"] { color:#F3D98A !important; }
.fc-gold [class*="_ft_"]::after { content:'· GOLD'; margin-left:-3px; letter-spacing:inherit; }
.fc-gold [class*="_tab_"] { filter: saturate(.75) brightness(1.02); }
/* Prismatic */
.fc-prism [class*="_paper_"] { background: linear-gradient(135deg,#ffd6ea 0%,#fff2b8 18%,#d4f7e4 36%,#cfe9ff 54%,#e6d8ff 72%,#ffd6ea 90%,#fff2b8 100%) !important; }
.fc-prism [class*="_eng_"] { background: linear-gradient(170deg,#4a5687,#38406a 55%,#3f3c6e) !important; box-shadow: inset 0 0 0 2px #f4ecff, inset 0 0 0 4px #b9a8e6 !important; }
.fc-prism [class*="_scene_"] { opacity:.12; }
.fc-prism [class*="_hdr_"]::after { content:'◆ HIKE IN THE WOODS ◆'; font: 800 10px var(--font-stamp); letter-spacing:.32em; color:#E9E0FF; }
.fc-prism [class*="_win_"] { background: linear-gradient(180deg,#eef0f4,#c9cfdc) !important; border-color:#f4ecff !important; }
.fc-prism [class*="_wart_"] { filter: grayscale(1) brightness(1.15) !important; opacity:.5 !important; }
.fc-prism [class*="_wfade_"] { background: linear-gradient(180deg, transparent 50%, rgba(185,168,230,.35)) !important; }
.fc-prism [class*="_cutout_"] { filter: drop-shadow(0 0 7px rgba(214,190,255,.95)) drop-shadow(0 0 2px rgba(255,255,255,.9)) !important; }
.fc-prism [class*="_band_"] { background: linear-gradient(90deg,#ffe0f0,#fff5cc 25%,#dff9ec 50%,#dcefff 75%,#efe4ff) !important; box-shadow: 0 -2px 0 #c9b6f0 inset, 0 2px 0 #c9b6f0 inset !important; }
.fc-prism [class*="_bandName_"] { color:#5B2D8A !important; }
.fc-prism [class*="_sub_"] { color:#EFE8FF !important; }
.fc-prism [class*="_ft_"] { color:#E9E0FF !important; }
.fc-prism [class*="_ft_"]::after { content:'· PRISM'; margin-left:-3px; }
/* the postmark: the month it was bought */
.fc [class*="_paper_"] > [class*="_mark_"] { font-size:0 !important; }
.fc [class*="_paper_"] > [class*="_mark_"]::before { content: var(--pm); white-space:pre; font: 800 7.5px/1.25 var(--font-stamp); letter-spacing:.12em; }
.fc-gold [class*="_paper_"] > [class*="_mark_"] { color:rgba(90,60,20,.7) !important; border-color:rgba(90,60,20,.6) !important; }
.fc-prism [class*="_paper_"] > [class*="_mark_"] { color:rgba(90,70,150,.7) !important; border-color:rgba(90,70,150,.6) !important; }
.fc-sheen { position:absolute; inset:0; pointer-events:none; z-index:5; }
.fc-gold .fc-sheen { background: linear-gradient(118deg, transparent 32%, rgba(255,250,220,.42) 44%, transparent 56%); mix-blend-mode: overlay; }
.fc-prism .fc-sheen { background: linear-gradient(125deg, rgba(255,155,210,.35), rgba(255,227,138,.3) 25%, rgba(155,242,192,.3) 45%, rgba(143,211,255,.32) 65%, rgba(198,162,255,.35) 85%); mix-blend-mode: soft-light; }
.fc-prism .fc-sheen::after { content:''; position:absolute; inset:0; background: linear-gradient(118deg, transparent 34%, rgba(255,255,255,.45) 45%, transparent 56%); mix-blend-mode: overlay; }
.fc-rib { position:absolute; z-index:6; display:flex; align-items:center; padding:0 18px 0 12px; height:30px; font: 800 14px var(--font-stamp); letter-spacing:.14em; color:#3d2a10; clip-path: polygon(0 0, 100% 0, 88% 50%, 100% 100%, 0 100%); box-shadow: 0 2px 0 rgba(0,0,0,.25); }
.fc-gold .fc-rib { background: linear-gradient(180deg,#fbe9a6,#d9b04a 55%,#b98a22); }
.fc-prism .fc-rib { background: linear-gradient(90deg,#ffd6ea,#fff2b8 30%,#d4f7e4 55%,#cfe9ff 78%,#e6d8ff); color:#3a2f5c; }
.fc-med { position:absolute; z-index:6; border-radius:50%; display:grid; place-items:center; font: 400 22px var(--font-slab); box-shadow: 0 3px 6px rgba(0,0,0,.35); }
.fc-gold .fc-med { background: radial-gradient(circle at 38% 32%, #fff6c8, #e8bf52 45%, #a87a1c); color:#4A3418; box-shadow: 0 0 0 3px #f3d98a, 0 0 0 5px #7a5614, 0 4px 8px rgba(0,0,0,.4); }
.fc-prism .fc-med { background: radial-gradient(circle at 50% 50%, #f7f3ff 0 52%, transparent 53%), conic-gradient(#ff9bd2,#ffe38a,#9bf2c0,#8fd3ff,#c6a2ff,#ff9bd2); color:#4a3a7a; box-shadow: 0 0 0 3px #fff, 0 0 0 5px #b9a8e6, 0 4px 8px rgba(0,0,0,.35); }
`;

const POSTMARK: Record<string, string> = { finn: 'ELMERS\\A DEC\\A 2026', scarlet: 'ELMERS\\A DEC\\A 2026', pearl: 'SHERMAN\\A DEC\\A 2026' };

function FoilCard({ hiker, kind, scale, tier = 'IV', hat }: { hiker: string; kind: 'gold' | 'prism' | null; scale: number; tier?: string; hat?: { head?: string; face?: string } }) {
  if (!kind) {
    return (
      <div style={{ position: 'relative', width: 300 * scale, height: 420 * scale }}>
        <HikerCard hikerId={hiker} scale={scale} side="front" />
        {hat && <CardHat file={fileOf(hiker)} scale={scale} hat={hat} />}
      </div>
    );
  }
  return (
    <div className={`fc fc-${kind}`} style={{ width: 300 * scale, height: 420 * scale, '--pm': `'${POSTMARK[hiker] ?? 'ELMERS\\A DEC\\A 2026'}'` } as CSSProperties}>
      <style>{FOIL_CSS}</style>
      <HikerCard hikerId={hiker} scale={scale} side="front" />
      <span className="fc-sheen" />
      <span className="fc-rib" style={{ left: -10 * scale, top: 208 * scale, height: 26 * scale, fontSize: 12 * scale, paddingLeft: 12 * scale, paddingRight: 18 * scale }}>{kind === 'gold' ? 'GOLDEN' : 'PRISMATIC'}</span>
      <span className="fc-med" style={{ left: 232 * scale, top: 196 * scale, width: 44 * scale, height: 44 * scale, fontSize: 20 * scale }}>{tier}</span>
      {hat && <CardHat file={fileOf(hiker)} scale={scale} hat={hat} />}
    </div>
  );
}

// ── Hats ────────────────────────────────────────────────────────────

type Anchor = { head: number[][]; eyes: number[] };
const AN = ANCHORS as Record<string, Anchor>;
const HAT = {
  crown: { file: 'crown', scale: 0.78, sink: 0.16, ar: 436 / 594, slot: 'head' },
  pirate: { file: 'pirate-hat', scale: 1.25, sink: 0.42, ar: 562 / 600, slot: 'head' },
  shades: { file: 'sunglasses', scale: 1.35, sink: 0, ar: 227 / 656, slot: 'face' },
} as const;
const FILE_OF: Record<string, string> = { grandpaWink: 'wink', grandpaSherman: 'sherman', bossGracie: 'boss-and-gracie' };
const fileOf = (id: string) => FILE_OF[id] ?? id;

/**
 * Hats over a portrait image drawn at (x, y) with width w (750 × 620 art).
 * Not clipped: a hat may stick out of a round frame or a card's window.
 */
function HatLayer({ file, x, y, w, hat }: { file: string; x: number; y: number; w: number; hat: { head?: string; face?: string } }) {
  const a = AN[file];
  if (!a) return null;
  const h = (w * 620) / 750;
  const out: ReactNode[] = [];
  if (hat.face) {
    const H = HAT[hat.face as keyof typeof HAT];
    const [ex, ey, ew, er] = a.eyes as [number, number, number, number];
    const gw = ew * w * H.scale;
    out.push(<img key="f" src={`${ZZ}hats/${H.file}.png`} alt="" style={{ position: 'absolute', left: x + ex * w - gw / 2, top: y + ey * h - (gw * H.ar) / 2, width: gw, rotate: `${er}deg`, pointerEvents: 'none' }} />);
  }
  if (hat.head) {
    const H = HAT[hat.head as keyof typeof HAT];
    a.head.forEach(([hx, hy, hw, hr], i) => {
      const ww = hw! * w * H.scale;
      const hh = ww * H.ar;
      out.push(<img key={`h${i}`} src={`${ZZ}hats/${H.file}.png`} alt="" style={{ position: 'absolute', left: x + hx! * w - ww / 2, top: y + hy! * h + H.sink * hh - hh, width: ww, rotate: `${hr}deg`, transformOrigin: '50% 100%', pointerEvents: 'none' }} />);
    });
  }
  return <>{out}</>;
}

/** On a card: the portrait image sits at x 21.75–278.25, y 31–243 of the 300 × 420 card. */
function CardHat({ file, scale, hat }: { file: string; scale: number; hat: { head?: string; face?: string } }) {
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 7, pointerEvents: 'none' }}>
      <HatLayer file={file} x={21.75 * scale} y={31 * scale} w={256.5 * scale} hat={hat} />
    </div>
  );
}

/** A round face (the `face` view: the window is 1.6× the box, top by faceY). */
const FACE_Y: Record<string, number> = { wyatt: 0.337, mom: 0.329, ellie: 0.678, finn: 0.569, pearl: 0.495, brutus: 0.704, duke: 0.432, cody: 0.518, wink: 0.515, sherman: 0.515, catie: 0.342, erin: 0.342, kai: 0.711, 'boss-and-gracie': 0.403, loki: 0.526, muffin: 0.45, coco: 0.415, jackson: 0.316, gdog: 0.836, scarlet: 0.40, anni: 0.331, hershal: 0.403 };
function RoundFace({ file, size, ring = '#2b2520', hat, gray }: { file: string; size: number; ring?: string; hat?: { head?: string; face?: string }; gray?: boolean }) {
  const width = 1.6;
  const height = width / (750 / 620);
  const fy = FACE_Y[file] ?? 0.45;
  const top = Math.min(0, Math.max(1 - height, 0.5 - fy * height));
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden', boxShadow: `0 0 0 3px ${ring}, 0 0 0 6px #2b2520`, filter: gray ? 'grayscale(1) brightness(.6)' : undefined, background: 'radial-gradient(circle at 50% 40%, #a9bfa0, #6f8a68)' }}>
        <img src={P(file)} alt="" style={{ position: 'absolute', left: -0.3 * size, top: top * size, width: width * size, height: height * size }} />
      </div>
      {hat && <HatLayer file={file} x={-0.3 * size} y={top * size} w={width * size} hat={hat} />}
    </div>
  );
}

function Face({ file, size }: { file: string; size: number }) {
  const width = 1.6, height = width / (750 / 620);
  const fy = FACE_Y[file] ?? 0.45;
  const top = Math.min(0, Math.max(1 - height, 0.5 - fy * height));
  return (
    <span style={{ position: 'relative', display: 'block', width: size, height: size, overflow: 'hidden', borderRadius: '50%', background: 'radial-gradient(circle at 50% 40%, #a9bfa0, #6f8a68)' }}>
      <img src={P(file)} alt="" style={{ position: 'absolute', left: -0.3 * size, top: top * size, width: width * size, height: height * size }} />
    </span>
  );
}

// ── The panes (Card Art, Cosmetics) ─────────────────────────────────

const PANE_CSS = `
.pn { position:absolute; left:372px; top:126px; width:1190px; height:846px; background:#fbf5e6; border:4px solid #2b2520; border-radius:12px; box-shadow:0 10px 0 #2b2520, 0 30px 60px rgba(0,0,0,.45); padding:22px 26px; box-sizing:border-box; overflow:hidden; }
.pn-h { font: 400 36px/1 var(--font-slab); color:#2b2520; }
.pn-sub { margin-top:8px; max-width:780px; font: 400 16px/1.45 var(--font-body); color:#4a3e30; }
.pn-chips { display:flex; flex-wrap:wrap; gap:8px; margin-top:16px; }
.pn-chips span { padding:7px 12px 8px; border:3px solid #2b2520; border-radius:8px; background:#fff6e4; box-shadow:0 3px 0 #2b2520; font: 400 13px var(--font-pixel); letter-spacing:1.4px; color:#4a3e30; }
.pn-chips span[data-on] { background:#2E7D6B; color:#fff6e4; }
.pn-grid { display:grid; grid-template-columns: repeat(4, 1fr); gap:10px; }
.pn-face { display:flex; flex-direction:column; align-items:center; gap:4px; padding:8px 4px 6px; border-radius:8px; border:2px solid #d9ccb0; background:#fff8ec; font: 400 13px var(--font-slab); color:#2b2520; position:relative; }
.pn-face[data-on] { border:3px solid #2b2520; background:#FFF1C2; box-shadow:0 3px 0 #2b2520; }
.pn-face em { position:absolute; top:4px; right:5px; width:12px; height:12px; border-radius:50%; border:1.5px solid #2b2520; font-style:normal; }
.pn-col { display:flex; flex-direction:column; align-items:center; gap:10px; }
.pn-col > b { font: 400 22px var(--font-slab); color:#2b2520; }
.pn-buy { display:flex; align-items:center; justify-content:center; gap:8px; min-width:150px; padding:8px 14px; border:3px solid #2b2520; border-radius:8px; background:#e9b44c; box-shadow:0 4px 0 #2b2520; font: 400 20px var(--font-slab); color:#2b2520; }
.pn-buy[data-prism] { background: linear-gradient(90deg,#ffd0ea,#fff0b8,#c9f7dc,#cdeaff,#e3d4ff); }
.pn-buy[data-owned] { background:#fff6e4; font: 400 13px var(--font-pixel); letter-spacing:1.5px; color:#2E7D6B; }
.pn-buy[data-on] { background:#2E7D6B; color:#fff6e4; font: 400 13px var(--font-pixel); letter-spacing:1.5px; }
.pn-prod { display:flex; flex-direction:column; align-items:center; gap:8px; padding:12px 10px 12px; border:3px solid #2b2520; border-radius:10px; background:#fff8ec; box-shadow:0 4px 0 #2b2520; }
.pn-prod b { font: 400 20px var(--font-slab); color:#2b2520; }
.pn-prod small { font: 400 11px var(--font-pixel); letter-spacing:1.5px; color:#8a7560; }
.pn-prod[data-on] { outline:4px solid #F2C94C; outline-offset:3px; }
.pn-box { border:3px solid #2b2520; border-radius:10px; background:#fff; padding:14px 16px; }
.pn-lbl { font: 400 12px var(--font-pixel); letter-spacing:2px; color:#8a7560; }
.pn-toggle { display:flex; align-items:center; gap:12px; padding:10px 14px; border:3px solid #2b2520; border-radius:10px; background:#fff8ec; font: 400 15px/1.35 var(--font-body); color:#2b2520; }
.pn-sw { flex:none; width:58px; height:30px; border-radius:16px; background:#2E7D6B; border:3px solid #2b2520; position:relative; }
.pn-sw::after { content:''; position:absolute; right:3px; top:3px; width:18px; height:18px; border-radius:50%; background:#fff6e4; border:2px solid #2b2520; }
`;

function CardArtPane() {
  const faces = ['wyatt', 'mom', 'ellie', 'finn', 'gdog', 'wink', 'cody', 'sherman', 'pearl', 'brutus', 'duke', 'catie', 'erin'];
  const marks: Record<string, string> = { finn: 'gold', pearl: 'prism', mom: 'gold' };
  return (
    <div className="pn">
      <div className="pn-h">Card Art</div>
      <div className="pn-sub">Golden and prismatic versions of a hiker’s card, for hikers you have. Pick which one shows in Hiker Select, the Paths window and the Gallery.</div>
      <div style={{ display: 'flex', gap: 26, marginTop: 18 }}>
        <div style={{ width: 222, flex: 'none' }}>
          <div className="pn-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {faces.map((f) => (
              <div key={f} className="pn-face" {...(f === 'finn' ? { 'data-on': '' } : {})}>
                {marks[f] && <em style={{ background: marks[f] === 'gold' ? '#E7B53A' : 'conic-gradient(#ff9bd2,#ffe38a,#9bf2c0,#8fd3ff,#c6a2ff,#ff9bd2)' }} />}
                <RoundFace file={f} size={44} />
                {f === 'wink' ? 'Wink' : f === 'sherman' ? 'Sherman' : f[0]!.toUpperCase() + f.slice(1)}
              </div>
            ))}
          </div>
          <div className="pn-lbl" style={{ marginTop: 12, lineHeight: 1.7 }}>● GOLDEN OWNED · ◆ PRISMATIC OWNED</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
          {([['Standard', null], ['Golden', 'gold'], ['Prismatic', 'prism']] as const).map(([n, k]) => (
            <div key={n} className="pn-col">
              <FoilCard hiker="finn" kind={k} scale={0.95} />
              <b>{n}</b>
              {k === null && <span className="pn-buy" data-on="">SHOWING</span>}
              {k === 'gold' && <span className="pn-buy" data-owned="">OWNED · SHOW THIS</span>}
              {k === 'prism' && <span className="pn-buy" data-prism=""><Cap kind="prism" size={24} />10</span>}
            </div>
          ))}
        </div>
        <div className="pn-sub" style={{ marginTop: 4, maxWidth: 900 }}>The medallion shows the highest tier Finn has reached on this pass. The postmark shows the month you got the card. Golden cards cost <b>120</b> golden caps; prismatic ones <b>10</b> prismatic caps.</div>
        </div>
      </div>
    </div>
  );
}

const COS_CATS = ['HATS', 'FLAGS', 'TABLE SKINS', 'TOKEN RINGS', 'DEVICE COLORS', 'PASS COVERS'];

function CosPane({ cat }: { cat: string }) {
  return (
    <div className="pn">
      <div className="pn-h">Cosmetics</div>
      <div className="pn-chips">{COS_CATS.map((c) => <span key={c} {...(c.startsWith(cat.toUpperCase().slice(0, 4)) ? { 'data-on': '' } : {})}>{c}</span>)}</div>
      {cat === 'hats' && <HatsPane />}
      {cat === 'flags' && <FlagsPane />}
      {cat === 'tables' && <TablesPane />}
    </div>
  );
}

function HatsPane() {
  const prods: [string, keyof typeof HAT, string, ReactNode][] = [
    ['Pirate Hat', 'pirate', 'HEAD', <span className="pn-buy" data-owned="">OWNED</span>],
    ['Sunglasses', 'shades', 'FACE', <span className="pn-buy"><Cap kind="gold" size={24} />60</span>],
    ['Crown', 'crown', 'HEAD', <span className="pn-buy" data-prism=""><Cap kind="prism" size={24} />8</span>],
  ];
  const strip = ['wyatt', 'mom', 'ellie', 'finn', 'pearl', 'brutus', 'duke', 'cody', 'catie', 'erin', 'agility-finn'];
  return (
    <div style={{ display: 'flex', gap: 24, marginTop: 18 }}>
      <div style={{ width: 300, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {prods.map(([n, h, slot, buy], i) => (
          <div key={n} className="pn-prod" style={{ flexDirection: 'row', justifyContent: 'space-between' }} {...(i === 0 ? { 'data-on': '' } : {})}>
            <img src={`${ZZ}hats/${HAT[h].file}.png`} alt="" style={{ width: 86, height: 70, objectFit: 'contain' }} />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
              <b>{n}</b>
              <small>{slot}</small>
              {buy}
            </div>
          </div>
        ))}
        <div className="pn-lbl" style={{ lineHeight: 1.7 }}>A HIKER CAN WEAR ONE ON THEIR HEAD AND ONE ON THEIR FACE. VARIANTS DON’T WEAR HATS.</div>
      </div>
      <div className="pn-box" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="pn-lbl">TRY IT ON · PIRATE HAT</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {strip.map((f) => (
            <div key={f}>
              <RoundFace file={f} size={50} gray={f === 'agility-finn'} ring={f === 'pearl' ? '#F2C94C' : '#fbf5e6'} />
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 36, alignItems: 'center', marginTop: 34, marginLeft: 20 }}>
          <RoundFace file="pearl" size={200} ring="#D9642E" hat={{ head: 'pirate' }} />
          <FoilCard hiker="pearl" kind={null} scale={1.02} hat={{ head: 'pirate' }} />
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 'auto' }}>
          <span className="pn-buy">PUT IT ON PEARL</span>
          <span className="pn-buy" style={{ background: '#fff6e4' }}>TAKE IT OFF</span>
          <span className="pn-lbl" style={{ alignSelf: 'center', marginLeft: 10 }}>WEARING NOW: PEARL, FINN</span>
        </div>
      </div>
    </div>
  );
}

// ── Flags ───────────────────────────────────────────────────────────

const FLAG_PAL: Record<string, string> = { K: '#1d1a22', W: '#fff6e4', G: '#2E6B45', g: '#9aa3ab', D: '#5a5f66', B: '#7ac8ff', O: '#E8743B', Y: '#FFD35A', P: '#5B3A8A', L: '#C9A6F0', R: '#7A4A2A', C: '#F2DDB4', r: '#C1502E', b: '#2F6FA8', '1': '#FFB6DC', '2': '#FFD9A8', '3': '#FFF2A0', '4': '#B5F5D8', '5': '#A9DCFF', '6': '#CDB8FF', '7': '#E8B8FF', '8': '#FFC8E6' };
const FLAGS: { id: string; name: string; px: string[]; price: ReactNode }[] = [
  { id: 'party', name: 'Party Color', px: ['rrrrrrrrrrrr', 'rrrrrrrrrrrr', 'rrrrWWrrrrrr', 'rrrrWWrrrrrr', 'rrrrrrrrrrrr', 'rrrrrrrrrrrr', 'rrrrrrrrrrrr', 'rrrrrrrrrrrr'], price: 'owned' },
  { id: 'pass', name: 'Trail Pass', px: ['bbbbbbbbbbbb', 'bbWbbbbbbbbb', 'bWWWbbbbbbbb', 'bbWbbbbbbbbb', 'WWWWWWWWWWWW', 'bbbbbbbbbbbb', 'bbbbbbbbbbbb', 'bbbbbbbbbbbb'], price: 40 },
  { id: 'pine', name: 'Pine', px: ['GGGGGWGGGGGG', 'GGGGWWWGGGGG', 'GGGWWWWWGGGG', 'GGGGWWWGGGGG', 'GGGWWWWWGGGG', 'GGWWWWWWWGGG', 'GGGGGWGGGGGG', 'GGGGGWGGGGGG'], price: 60 },
  { id: 'jolly', name: 'Jolly Roger', px: ['KKKKKKKKKKKK', 'KKKKWWWWKKKK', 'KKKWWWWWWKKK', 'KKKWKWWKWKKK', 'KKKKWWWWKKKK', 'KWWKWKKWKWWK', 'KKKWWKKWWKKK', 'KWWKKKKKKWWK'], price: 60 },
  { id: 'checkered', name: 'Checkered', px: ['KKWWKKWWKKWW', 'KKWWKKWWKKWW', 'WWKKWWKKWWKK', 'WWKKWWKKWWKK', 'KKWWKKWWKKWW', 'KKWWKKWWKKWW', 'WWKKWWKKWWKK', 'WWKKWWKKWWKK'], price: 60 },
  { id: 'sunrise', name: 'Sunrise', px: ['OOOOOOOOOOOO', 'OOOOOOOOOOOO', 'OOOOOYYOOOOO', 'OOOYYYYYYOOO', 'OOYYYYYYYYOO', 'PPPPPPPPPPPP', 'PLPPPPLPPPPL', 'PPPPPPPPPPPP'], price: 60 },
  { id: 'peak', name: 'Mountain', px: ['BBBBBBBBBBBB', 'BBBBBWBBBBBB', 'BBBBWWWBBBBB', 'BBBWWgWWBBBB', 'BBWggggWWBBB', 'BWggDgggWWBB', 'WggDDDgggWWB', 'ggDDDDDggggg'], price: 60 },
  { id: 'paw', name: 'Bear Paw', px: ['RRRRRRRRRRRR', 'RRRCRRRRCRRR', 'RCRRRRRRRRCR', 'RRRRCCCCRRRR', 'RRRCCCCCCRRR', 'RRRCCCCCCRRR', 'RRRRCCCCRRRR', 'RRRRRRRRRRRR'], price: 60 },
  { id: 'rainbow', name: 'Rainbow', px: ['111111111111', '222222222222', '333333333333', '444444444444', '555555555555', '666666666666', '777777777777', '888888888888'], price: 'p5' },
];

function PixelFlag({ px, s, pole = true, wave = 0 }: { px: string[]; s: number; pole?: boolean; wave?: number }) {
  const w = px[0]!.length, h = px.length;
  return (
    <svg width={(w + 2) * s} height={(h + 9) * s} viewBox={`0 0 ${w + 2} ${h + 9}`} shapeRendering="crispEdges" style={{ overflow: 'visible' }}>
      {pole && <rect x={0} y={0} width={1} height={h + 9} fill="#3a2a1a" />}
      {px.map((row, y) => [...row].map((ch, x) => {
        const dy = wave ? Math.round(Math.sin(x * 0.9 - wave) * 0.8) : 0;
        return <rect key={`${x}-${y}`} x={1 + x} y={y + dy} width={1} height={1} fill={FLAG_PAL[ch]} />;
      }))}
    </svg>
  );
}

function FlagsPane() {
  return (
    <div style={{ display: 'flex', gap: 24, marginTop: 18 }}>
      <div style={{ flex: 1 }}>
        <div className="pn-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {FLAGS.map((f, i) => (
            <div key={f.id} className="pn-prod" style={{ padding: '8px 8px 10px', gap: 6 }} {...(f.id === 'jolly' ? { 'data-on': '' } : {})}>
              <div style={{ width: '100%', display: 'grid', placeItems: 'center', padding: '8px 0 0', borderRadius: 6, background: 'linear-gradient(#a9d3ee,#e3f1f9)' }}><PixelFlag px={f.px} s={5} wave={i * 0.8} /></div>
              <b style={{ fontSize: 17 }}>{f.name}</b>
              {f.price === 'owned' ? <span className="pn-buy" data-owned="">OWNED</span> : f.id === 'jolly' ? <span className="pn-buy" data-on="">EQUIPPED</span> : typeof f.price === 'string' ? <span className="pn-buy" data-prism=""><Cap kind="prism" size={22} />5</span> : <span className="pn-buy"><Cap kind="gold" size={22} />{f.price}</span>}
            </div>
          ))}
        </div>
      </div>
      <div style={{ width: 380, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="pn-box">
          <div className="pn-lbl">WHERE IT FLIES</div>
          <p style={{ font: '400 15px/1.5 var(--font-body)', color: '#4a3e30', margin: '8px 0 0' }}>The leader plants it on the summit. With the switch on, the group also plants one on every tile where they beat a challenge.</p>
        </div>
        <div className="pn-toggle"><span className="pn-sw" /> Plant a flag on every challenge we beat</div>
        <img src={`${ZZ}flag-map.png`} alt="" style={{ width: 380, borderRadius: 10, border: '3px solid #2b2520' }} />
        <img src={`${ZZ}flag-summit.png`} alt="" style={{ width: 380, borderRadius: 10, border: '3px solid #2b2520' }} />
      </div>
    </div>
  );
}

// ── Crafting table skins ────────────────────────────────────────────

function Bench({ skin, w = 1140 }: { skin: string; w?: number }) {
  const h = (w * 200) / 1140;
  const slots = Array.from({ length: 8 }, (_, i) => i);
  const res = ['wood', 'stone', 'fur', 'flint', null, null, null, null];
  const slotStyle = (i: number): CSSProperties => {
    const base: CSSProperties = { position: 'absolute', left: (180 + i * 100) * (w / 1140), top: 62 * (h / 200), width: 80 * (w / 1140), height: 80 * (w / 1140), borderRadius: 10 * (w / 1140), display: 'grid', placeItems: 'center' };
    if (skin === 'future') return { ...base, background: 'rgba(40,255,230,.07)', boxShadow: `inset 0 0 0 2px #39f3dc, 0 0 ${12 * (w / 1140)}px rgba(57,243,220,.55)` };
    if (skin === 'stump') return { ...base, background: 'rgba(60,35,15,.28)', boxShadow: 'inset 0 3px 6px rgba(0,0,0,.45), inset 0 0 0 2px rgba(255,230,190,.25)' };
    if (skin === 'steel') return { ...base, background: 'linear-gradient(#9aa3ab,#6e767d)', boxShadow: 'inset 0 0 0 2px #2b2520, inset 0 3px 0 rgba(255,255,255,.35)' };
    return { ...base, background: 'rgba(255,246,228,.35)', boxShadow: 'inset 0 0 0 2px rgba(43,37,32,.45)' };
  };
  let surface: ReactNode;
  if (skin === 'classic') surface = <img src={asset('ui/workbench.svg')} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />;
  else if (skin === 'future')
    surface = (
      <svg viewBox="0 0 1140 200" width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="fu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b2440" /><stop offset="1" stopColor="#0b1020" /></linearGradient>
          <pattern id="hex" width="28" height="24" patternUnits="userSpaceOnUse"><path d="M7 0 H21 L28 12 L21 24 H7 L0 12 Z" fill="none" stroke="#39f3dc" strokeOpacity=".12" strokeWidth="1.2" /></pattern>
        </defs>
        <rect x={4} y={14} width={1132} height={172} rx={26} fill="url(#fu)" stroke="#2b2520" strokeWidth={4} />
        <rect x={4} y={14} width={1132} height={172} rx={26} fill="url(#hex)" />
        <rect x={14} y={24} width={1112} height={152} rx={20} fill="none" stroke="#39f3dc" strokeWidth={2.5} opacity={0.8} />
        <rect x={14} y={24} width={1112} height={152} rx={20} fill="none" stroke="#c67cff" strokeWidth={1.2} opacity={0.6} strokeDasharray="40 14 6 14" />
        <path d="M60 176 H300 M840 176 H1080" stroke="#c67cff" strokeWidth={4} strokeLinecap="round" />
        <circle cx={60} cy={100} r={22} fill="none" stroke="#39f3dc" strokeWidth={3} />
        <path d="M60 86 V114 M46 100 H74" stroke="#39f3dc" strokeWidth={3} />
        <rect x={1050} y={70} width={50} height={60} rx={8} fill="none" stroke="#c67cff" strokeWidth={3} />
        <path d="M1062 92 H1088 M1062 104 H1080 M1062 116 H1086" stroke="#c67cff" strokeWidth={2.5} />
      </svg>
    );
  else if (skin === 'stump')
    surface = (
      <svg viewBox="0 0 1140 200" width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="bark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6b4426" /><stop offset="1" stopColor="#3d2614" /></linearGradient>
          <radialGradient id="rings" cx="50%" cy="50%" r="60%"><stop offset="0" stopColor="#e8c48a" /><stop offset="1" stopColor="#c99459" /></radialGradient>
        </defs>
        <rect x={4} y={10} width={1132} height={180} rx={70} fill="url(#bark)" stroke="#2b2520" strokeWidth={4} />
        <rect x={22} y={24} width={1096} height={150} rx={60} fill="url(#rings)" stroke="#2b2520" strokeWidth={3} />
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={40 + i * 26} y={38 + i * 12} width={1060 - i * 52} height={122 - i * 24} rx={52 - i * 9} fill="none" stroke="#a8743f" strokeWidth={2} opacity={0.55} />)}
        <path d="M520 30 l14 40 l-6 30" fill="none" stroke="#7a4f2a" strokeWidth={3} />
        <g transform="translate(1040 54) rotate(30)"><rect x={0} y={0} width={14} height={70} rx={4} fill="#8a5a33" stroke="#2b2520" strokeWidth={3} /><rect x={-14} y={-14} width={42} height={20} rx={4} fill="#9aa3ab" stroke="#2b2520" strokeWidth={3} /></g>
      </svg>
    );
  else
    surface = (
      <svg viewBox="0 0 1140 200" width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
        <defs><linearGradient id="st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9cfd4" /><stop offset=".5" stopColor="#9aa3ab" /><stop offset="1" stopColor="#6e767d" /></linearGradient></defs>
        <rect x={4} y={14} width={1132} height={172} rx={14} fill="url(#st)" stroke="#2b2520" strokeWidth={4} />
        <rect x={4} y={14} width={1132} height={22} rx={10} fill="#2E6B45" stroke="#2b2520" strokeWidth={3} />
        <text x={570} y={31} textAnchor="middle" style={{ font: '400 13px var(--font-pixel)', letterSpacing: 4 }} fill="#fff6e4">RANGER STATION · PROPERTY OF THE PARK</text>
        {Array.from({ length: 24 }, (_, i) => <circle key={i} cx={20 + i * 48} cy={176} r={3} fill="#4a5056" />)}
        <g transform="translate(60 70)"><rect x={0} y={0} width={60} height={60} rx={6} fill="#C1502E" stroke="#2b2520" strokeWidth={3} /><path d="M10 30 H50 M30 10 V50" stroke="#fff6e4" strokeWidth={6} /></g>
      </svg>
    );
  return (
    <div style={{ position: 'relative', width: w, height: h, filter: 'drop-shadow(0 8px 10px rgba(0,0,0,.35))' }}>
      {surface}
      {slots.map((i) => (
        <span key={i} style={slotStyle(i)}>
          {res[i] && <img src={asset(`resources/${res[i]}.png`)} alt="" style={{ width: '78%', height: '78%', objectFit: 'contain', filter: skin === 'future' ? 'drop-shadow(0 0 6px rgba(57,243,220,.7))' : undefined }} onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />}
        </span>
      ))}
    </div>
  );
}

const SKINS: [string, string, ReactNode][] = [
  ['classic', 'Classic Workbench', <span className="pn-buy" data-owned="">OWNED</span>],
  ['stump', 'Campsite Stump', <span className="pn-buy"><Cap kind="gold" size={22} />80</span>],
  ['steel', 'Ranger Steel', <span className="pn-buy"><Cap kind="gold" size={22} />100</span>],
  ['future', 'Futuristic', <span className="pn-buy"><Cap kind="gold" size={22} />150</span>],
];

function TablesPane() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 18 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
        {SKINS.map(([id, n, buy]) => (
          <div key={id} className="pn-prod" {...(id === 'future' ? { 'data-on': '' } : {})}>
            <Bench skin={id} w={500} />
            <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between' }}><b>{n}</b>{id === 'classic' ? <span className="pn-buy" data-on="">EQUIPPED</span> : buy}</div>
          </div>
        ))}
      </div>
      <div className="pn-lbl" style={{ marginTop: 6 }}>PREVIEW · FUTURISTIC</div>
      <Bench skin="future" w={1130} />
      <div className="pn-lbl">THE CRAFT TAB’S BENCH AND THE RANGER STATION’S WORKBENCH BOTH USE THE EQUIPPED SKIN.</div>
    </div>
  );
}

// ── Sheets ──────────────────────────────────────────────────────────

const SHEET_CSS = `
.sh { position:fixed; inset:0; background:#efe6d2; padding:30px 40px; box-sizing:border-box; }
.sh h2 { margin:0 0 4px; font: 400 30px var(--font-slab); color:#2b2520; }
.sh h3 { margin:18px 0 8px; font: 400 14px var(--font-pixel); letter-spacing:2px; color:#8a7560; }
.sh p { margin:0; font: 400 15px/1.45 var(--font-body); color:#4a3e30; max-width:1400px; }
`;

function PacksSheet() {
  return (
    <div className="sh" style={{ background: '#2a1640' }}>
      <style>{CSS + SHEET_CSS}</style>
      <ShopBg t={T0} />
      <div style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', gap: '26px 34px', alignItems: 'flex-end', padding: '20px 10px' }}>
        {ITEMS.map((p) => (
          <div key={p.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <FoilPack p={p} w={p.kind === 'box' ? 170 : p.kind.startsWith('key') ? 150 : 200} />
            <span style={{ font: '400 13px var(--font-pixel)', letterSpacing: 1.5, color: '#fff6e4' }}>{p.slot} · {p.title.toUpperCase()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CardsSheet() {
  return (
    <div className="sh" style={{ background: '#1f2a26', display: 'flex', gap: 50, alignItems: 'center', justifyContent: 'center' }}>
      <style>{CSS + SHEET_CSS}</style>
      <FoilCard hiker="finn" kind="gold" scale={1.45} />
      <FoilCard hiker="finn" kind="prism" scale={1.45} />
    </div>
  );
}

function HatsSheet() {
  const party: [string, string, { head?: string; face?: string }][] = [
    ['pearl', '#D9642E', { head: 'pirate' }],
    ['finn', '#A06CC9', { head: 'crown' }],
    ['wyatt', '#E2683C', { face: 'shades' }],
    ['mom', '#4A8FD4', { head: 'pirate', face: 'shades' }],
    ['brutus', '#EBC04A', { face: 'shades' }],
    ['wink', '#2E7D6B', { head: 'crown', face: 'shades' }],
  ];
  return (
    <div className="sh">
      <style>{CSS + SHEET_CSS}</style>
      <h2>Hats on hikers: where they show</h2>
      <p>Each hat sits on an anchor per portrait (the top of the head, its width and tilt; the eyes for face wear). It isn't clipped, so it can stick out over a round frame or a card's window.</p>
      <h3>PARTY FRAMES AND ROUND PORTRAITS</h3>
      <div style={{ display: 'flex', gap: 46, alignItems: 'center', padding: '30px 10px 8px' }}>
        {party.map(([f, c, h]) => <RoundFace key={f} file={f} size={130} ring={c} hat={h} />)}
      </div>
      <h3>MAP TOKENS · HIKER CARDS</h3>
      <div style={{ display: 'flex', gap: 30, alignItems: 'flex-end' }}>
        <div style={{ alignSelf: 'center', display: 'flex', gap: 22, padding: '24px 20px', background: '#6e8f5a', borderRadius: 12, border: '3px solid #2b2520' }}>
          {party.slice(0, 4).map(([f, c, h]) => <RoundFace key={f} file={f} size={56} ring={c} hat={h} />)}
        </div>
        <FoilCard hiker="pearl" kind={null} scale={0.95} hat={{ head: 'pirate' }} />
        <FoilCard hiker="finn" kind="gold" scale={0.95} hat={{ head: 'crown' }} />
        <FoilCard hiker="duke" kind={null} scale={0.95} hat={{ face: 'shades' }} />
        <div style={{ width: 380, alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="pn-lbl" style={{ font: '400 13px var(--font-pixel)', letterSpacing: 2, color: '#8a7560' }}>THE HAT FITTER (DEBUG)</div>
          <div style={{ position: 'relative', height: 300, borderRadius: 10, border: '3px solid #2b2520', background: '#cfd8cc', overflow: 'hidden' }}>
            <img src={P('kai')} alt="" style={{ position: 'absolute', left: -20, top: -60, width: 420 }} />
            <HatLayer file="kai" x={-20} y={-60} w={420} hat={{ head: 'pirate' }} />
            <div style={{ position: 'absolute', left: 69, top: 41, width: 158, height: 148, border: '2px dashed #E5624A' }} />
            {[[69, 41], [227, 41], [69, 189], [227, 189]].map(([x, y], i) => <span key={i} style={{ position: 'absolute', left: x! - 6, top: y! - 6, width: 12, height: 12, background: '#fff', border: '2px solid #E5624A' }} />)}
            <span style={{ position: 'absolute', left: 141, top: 14, width: 14, height: 14, borderRadius: '50%', background: '#fff', border: '2px solid #E5624A' }} />
            <span style={{ position: 'absolute', left: 147, top: 28, width: 2, height: 13, background: '#E5624A' }} />
          </div>
          <div style={{ font: '400 13px/1.5 var(--font-body)', color: '#4a3e30' }}>Drag to move, corners to size, the dot to tilt. ◀ ▶ steps through portraits; HEAD / FACE switches anchors. SAVE writes them to <code>portraits.json</code>.</div>
        </div>
      </div>
    </div>
  );
}

function TablesSheet() {
  return (
    <div className="sh">
      <style>{CSS + SHEET_CSS}</style>
      <h2>Crafting table skins</h2>
      <p>The craft tab's bench (and the ranger station's Workbench) drawn in the equipped skin: the surface art and the slots' look. Everything else about crafting stays the same.</p>
      {SKINS.map(([id, n]) => (
        <div key={id} style={{ marginTop: 14 }}>
          <h3>{n.toUpperCase()}</h3>
          <Bench skin={id} w={1140} />
        </div>
      ))}
    </div>
  );
}

function FlagsSheet() {
  return (
    <div className="sh">
      <style>{CSS + SHEET_CSS}</style>
      <h2>Flags</h2>
      <p>Pixel flags, 12 × 8 art pixels (today's summit flag is 8 × 5), so a design reads. They wave like today's.</p>
      <div style={{ display: 'flex', gap: 30, flexWrap: 'wrap', marginTop: 20 }}>
        {FLAGS.map((f, i) => (
          <div key={f.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <PixelFlag px={f.px} s={9} wave={i * 0.7} />
            <span style={{ font: '400 12px var(--font-pixel)', letterSpacing: 1.5, color: '#4a3e30' }}>{f.name.toUpperCase()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** For the map composite: the flag alone, big, transparent. */
function FlagSprite() {
  const f = FLAGS.find((x) => x.id === (Q.get('flag') ?? 'jolly'))!;
  return <div style={{ position: 'fixed', left: 0, top: 0 }}><PixelFlag px={f.px} s={Number(Q.get('s') ?? 4)} wave={Number(Q.get('w') ?? 0)} /></div>;
}

// ── The map, with flags on beaten challenges ────────────────────────

const mapState = (() => {
  const s = createGame({ seed: 4242, hikers: DEFAULT_PARTY }) as any;
  const tiles = Object.values(s.section.tiles) as any[];
  const row = (r: number) => tiles.filter((t) => t.row === r).sort((a, b) => a.col - b.col);
  const to = row(3)[Math.floor(row(3).length / 2)];
  for (const h of s.hikers) h.tileId = to.id;
  for (const r of [0, 1, 2, 3]) for (const t of row(r)) t.visited = true;
  (window as any).__tiles = tiles.map((t) => `${t.id}:${t.row}:${t.col}:${t.special}`).join(' ');
  return s;
})();

function FlagMap() {
  useEffect(() => {
    const t = setTimeout(() => {
      const out = [...document.querySelectorAll('[data-tut^="tile-"]')].map((e) => {
        const r = e.getBoundingClientRect();
        return `${(e as HTMLElement).dataset.tut}@${Math.round(r.x + r.width / 2)},${Math.round(r.y + r.height / 2)}`;
      });
      console.log('TILES', out.join(' '));
      console.log('INFO', (window as any).__tiles);
    }, 2500);
    return () => clearTimeout(t);
  }, []);
  return <GameScreen state={mapState} onQuit={() => {}} />;
}

// ── Opening a pack ──────────────────────────────────────────────────

const OPEN_CSS = `
.op { position:fixed; inset:0; overflow:hidden; }
.op-title { position:absolute; left:0; right:0; top:44px; text-align:center; font: 400 46px var(--font-slab); color:#fff6e4; text-shadow:0 4px 0 rgba(0,0,0,.4); }
.op-sub { position:absolute; left:0; right:0; top:104px; text-align:center; font: 400 16px var(--font-pixel); letter-spacing:3px; color:#e6d8f2; }
.op-slot { position:absolute; top:250px; display:flex; flex-direction:column; align-items:center; gap:14px; }
.op-glow { position:absolute; left:50%; top:44%; width:230px; height:320px; translate:-50% -50%; border-radius:30px; filter: blur(26px); opacity:.6; }
.op-back { position:relative; width:220px; height:308px; border-radius:14px; border:5px solid var(--r); background: radial-gradient(circle at 50% 40%, #3d6b52, #1d3a2c); box-shadow: 0 0 0 3px #2b2520, 0 20px 40px rgba(0,0,0,.5); display:grid; place-items:center; }
.op-tag { position:relative; font: 400 15px var(--font-pixel); letter-spacing:3px; padding:5px 14px; border-radius:4px; color:#1d1a22; border:2px solid #1d1a22; }
.op-new { position:absolute; top:-14px; left:50%; translate:-50% 0; z-index:9; padding:5px 14px; border-radius:5px; background:#E5624A; color:#fff6e4; border:3px solid #2b2520; font: 400 16px var(--font-slab); }
.op-dup { position:absolute; inset:0; z-index:8; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; border-radius:12px; background:rgba(23,19,31,.88); color:#fff6e4; font: 400 15px var(--font-pixel); letter-spacing:2px; }
.op-dup b { display:flex; align-items:center; gap:8px; font: 400 30px var(--font-slab); }
.op-dup em { font-style:normal; font: 400 13px var(--font-pixel); letter-spacing:2px; }
.op-dup small { font: 400 10px var(--font-pixel); letter-spacing:1.5px; color:#F2C94C; text-align:center; padding:0 12px; line-height:1.5; }
.op-dup[data-last] { background: rgba(40,24,6,.9); box-shadow: inset 0 0 0 4px #F2C94C; }
.op-dup[data-last] em:last-of-type { color:#F2C94C; }
.op-pips { display:flex; gap:10px; margin:4px 0; }
.op-pips i { width:20px; height:20px; border-radius:50%; border:3px solid #fff6e4; }
.op-pips i[data-on] { background:#fff6e4; }
.op-pips i[data-next] { background:#F2C94C; border-color:#F2C94C; box-shadow:0 0 12px #F2C94C; }
.op-done { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; text-align:center; font: 400 28px/1.25 var(--font-slab); color:#fff6e4; }
.op-done > span { padding:12px 18px; border-radius:10px; background:#1d1a22; border:3px solid #F2C94C; }
.op-done small { font: 400 13px var(--font-pixel); letter-spacing:2px; }
.op-pick { position:absolute; left:50%; bottom:64px; translate:-50% 0; display:flex; gap:16px; }
.op-btn { padding:14px 30px; border:3px solid #2b2520; border-radius:8px; box-shadow:0 5px 0 #2b2520; font: 400 26px var(--font-slab); color:#2b2520; background:#e9b44c; white-space:nowrap; }
.op-sel { outline: 6px solid #e9b44c; outline-offset: 8px; border-radius:16px; }
.op-hand { position:absolute; font-size:44px; }
.op-swipe { position:absolute; height:6px; border-radius:3px; background: linear-gradient(90deg, rgba(255,246,228,0), #fff6e4); }
.op-count { position:absolute; right:40px; top:40px; font: 400 16px var(--font-pixel); letter-spacing:2px; color:#F2C94C; }
`;

function CardBack({ glow }: { glow: string }) {
  return (
    <div className="op-back" style={{ '--r': glow } as CSSProperties}>
      <svg width={120} height={120} viewBox="0 0 120 120">
        <circle cx={60} cy={60} r={52} fill="none" stroke="#fff6e4" strokeWidth={4} />
        <polygon points="18,86 52,34 66,54 76,44 102,86" fill="#fff6e4" />
        <polygon points="44,46 52,34 58,43" fill="#9DB27C" />
      </svg>
    </div>
  );
}

function Opening({ stage }: { stage: string }) {
  const pack = ITEM('random-family');
  if (stage === 'rip') {
    return (
      <div className="op">
        <style>{CSS + OPEN_CSS}</style>
        <ShopBg dim={0.55} />
        <div className="op-title">Random Family</div>
        <div className="op-sub">SWIPE ACROSS THE TOP TO RIP IT OPEN</div>
        <div style={{ position: 'absolute', left: '50%', top: 170, translate: '-50% 0', rotate: '-4deg', filter: 'drop-shadow(0 0 50px rgba(198,162,255,.55))' }}>
          <FoilPack p={pack} w={380} tear />
        </div>
        <div className="op-swipe" style={{ left: 618, top: 222, width: 270, rotate: '-4deg' }} />
        <span className="op-hand" style={{ left: 880, top: 200, rotate: '-20deg' }}>👆</span>
        <div className="op-sub" style={{ top: 880 }}>OR CLICK THE PACK</div>
      </div>
    );
  }
  if (stage === 'box') {
    const packs: [string, string | null, number][] = [['random-family', 'Erin', 330], ['random', null, 700], ['random-difficulty', null, 1070]];
    return (
      <div className="op">
        <style>{CSS + OPEN_CSS}</style>
        <ShopBg dim={0.55} />
        <div className="op-title">Booster Box</div>
        <div className="op-sub">3 RANDOM PACKS · 1 OF 3 OPENED · PICK THE NEXT ONE</div>
        {packs.map(([id, kept, x], i) => (
          <div key={id} style={{ position: 'absolute', left: x - 110, top: 200 + [12, -10, 6][i]!, rotate: `${[-4, 1, 4][i]}deg`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
            <div style={{ position: 'relative' }}>
              <div style={{ filter: kept ? 'grayscale(.8) brightness(.45)' : 'drop-shadow(0 0 30px rgba(255,214,120,.5))' }}><FoilPack p={ITEM(id)} w={220} /></div>
              {kept && <span className="op-done"><span>✓ OPENED<br /><small>YOU KEPT {kept.toUpperCase()}</small></span></span>}
            </div>
            {!kept && <span className="op-btn" style={{ fontSize: 22, padding: '10px 26px' }}>OPEN</span>}
          </div>
        ))}
        <div className="op-sub" style={{ top: 900 }}>LEAVE NOW AND THE REST WAIT IN THE TRAY</div>
      </div>
    );
  }
  type Slot = { x: number; kind: 'new' | 'sel' | 'dup'; rarity: Rarity; hiker: string; name: string; rep?: number; reward?: ReactNode; last?: boolean; dy: number };
  const slots: Slot[] = [
    { x: 330, kind: 'dup', rarity: 'rare', hiker: 'jackson', name: 'JACKSON', rep: 2, reward: <><Cap kind="gold" size={30} />+20</>, dy: 8 },
    { x: 690, kind: 'sel', rarity: 'rare', hiker: 'erin', name: 'ERIN', dy: -10 },
    { x: 1050, kind: 'dup', rarity: 'epic', hiker: 'bossGracie', name: 'BOSS & GRACIE', rep: 3, last: true, reward: <><Key kind="gold" size={34} />+1<Cap kind="prism" size={30} />+1</>, dy: 4 },
  ];
  return (
    <div className="op">
      <style>{CSS + OPEN_CSS}</style>
      <ShopBg dim={0.55} />
      <div className="op-title">Choose 1 Hiker</div>
      <div className="op-sub">ALL TURNED OVER · CLICK 1 TO KEEP IT</div>
      <div className="op-count">RANDOM FAMILY · THE LEICHTYS</div>
      {slots.map((s, i) => {
        const r = RARITY[s.rarity];
        return (
          <div key={i} className="op-slot" style={{ left: s.x - 110, top: 230 + s.dy, rotate: `${[-3, 0, 3][i]}deg` }}>
            <div className="op-glow" style={{ background: r.glow }} />
            <div className={s.kind === 'sel' ? 'op-sel' : ''} style={{ position: 'relative' }}>
              {s.kind === 'sel' && <span className="op-new">NEW</span>}
              {s.kind === 'dup' && (
                <span className="op-dup" data-last={s.last || undefined}>
                  <em>YOU HAVE {s.name}</em>
                  <span className="op-pips">{[1, 2, 3].map((k) => <i key={k} data-on={k < s.rep! || undefined} data-next={k === s.rep || undefined} />)}</span>
                  <em>{s.last ? 'LAST REPEAT' : `REPEAT ${s.rep} OF 3`}</em>
                  <b>{s.reward}</b>
                  {s.last && <small>THEN {s.name} LEAVES THE PACKS</small>}
                </span>
              )}
              <HikerCard hikerId={s.hiker} scale={220 / 300} side="front" />
            </div>
            <span className="op-tag" style={{ background: r.glow }}>{r.name}</span>
          </div>
        );
      })}
      <div className="op-pick">
        <span className="op-btn">TAKE ERIN ▶</span>
      </div>
      <div className="op-sub" style={{ top: 'auto', bottom: 30 }}>EACH HIKER CAN REPEAT 3 TIMES · THE REWARD GROWS EACH TIME</div>
    </div>
  );
}

// ── The hike's results table (lighter brown heads) ──────────────────

const HEAD_BROWN = '#7D5F42';
const T_CSS = `
.rt { display:flex; gap:16px; margin-top:16px; }
.rt-who { display:flex; flex-direction:column; gap:10px; padding-top:124px; width:230px; }
.rt-h { display:flex; align-items:center; gap:12px; height:92px; padding:0 10px; border-bottom:3px solid #2b2520; }
.rt-h img { width:70px; height:70px; border-radius:50%; object-fit:cover; object-position:62% 28%; box-shadow:0 0 0 3px #fbf5e6, 0 0 0 6px var(--c); }
.rt-h b { font: 400 24px var(--font-slab); color:#2b2520; }
.rt-cols { display:flex; gap:10px; }
.rt-col { width:146px; display:flex; flex-direction:column; gap:10px; background:#e8dfcb; border-radius:8px; padding:0 0 6px; }
.rt-col[data-main] { background:#F2C94C; }
.rt-head { height:114px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; background:${HEAD_BROWN}; border-radius:8px 8px 0 0; color:#fff6e4; box-shadow: inset 0 -4px 0 rgba(43,37,32,.25); }
.rt-col[data-main] .rt-head { background:#B8862E; }
.rt-head span { font: 400 11px/1.3 var(--font-pixel); letter-spacing:1.3px; text-align:center; padding:0 8px; color:#fff3dc; }
.rt-cell { position:relative; height:92px; display:grid; place-items:center; padding-top:30px; box-sizing:border-box; font: 400 40px var(--font-slab); color:#2b2520; border-bottom:2px solid rgba(43,37,32,.18); cursor:pointer; }
.rt-cell[data-hover] { background: rgba(255,255,255,.55); outline: 3px solid #2b2520; outline-offset:-3px; border-radius:6px; }
.rt-crown { position:absolute; top:3px; left:50%; translate:-50% 0; }
.rt-note { margin-top:14px; font: 400 14px var(--font-body); color:#6e5a44; }
.rt-tabs { display:flex; gap:8px; margin-top:12px; }
.rt-tabs span { padding:7px 12px 8px; border:3px solid #2b2520; border-radius:5px; background:#fff6e4; font: 400 13px var(--font-pixel); letter-spacing:1.5px; color:#6e5a44; }
.rt-tabs span[data-on] { background:${HEAD_BROWN}; color:#fff6e4; }
`;

function Crown() {
  return <svg width={30} height={20} viewBox="0 0 30 20"><path d="M2 18 L4 5 L10 11 L15 2 L20 11 L26 5 L28 18 Z" fill="#E9B44C" stroke="#8E5E12" strokeWidth={1.5} strokeLinejoin="round" /></svg>;
}

const ICON: Record<string, ReactNode> = {
  passed: <svg width={46} height={46} viewBox="0 0 46 46"><path d="M12 40 V6" stroke="#fff6e4" strokeWidth={3.5} strokeLinecap="round" /><path d="M13 7 H36 L31 14 L36 21 H13 Z" fill="#E5624A" stroke="#fff6e4" strokeWidth={2} /></svg>,
  caps: <Cap kind="gold" size={48} />,
  gathered: <svg width={50} height={46} viewBox="0 0 50 46"><rect x={6} y={18} width={38} height={14} rx={7} fill="#B07F3A" stroke="#fff6e4" strokeWidth={2} /><ellipse cx={40} cy={25} rx={5} ry={7} fill="#E8C48A" stroke="#fff6e4" strokeWidth={2} /><path d="M14 32 l-4 8 M24 32 l0 8" stroke="#fff6e4" strokeWidth={2} /></svg>,
  crafted: <svg width={46} height={46} viewBox="0 0 46 46"><rect x={8} y={8} width={20} height={11} rx={2} fill="#9CA3AF" stroke="#fff6e4" strokeWidth={2} transform="rotate(-30 18 13)" /><path d="M20 18 L36 40" stroke="#C49A6C" strokeWidth={6} strokeLinecap="round" /></svg>,
  ate: <svg width={46} height={46} viewBox="0 0 46 46"><path d="M14 6 V20 Q14 24 18 24 V40 M10 6 V18 M18 6 V18" stroke="#fff6e4" strokeWidth={3} strokeLinecap="round" fill="none" /><path d="M32 6 Q38 14 34 24 V40" stroke="#fff6e4" strokeWidth={3.5} strokeLinecap="round" fill="none" /></svg>,
  walked: <svg width={46} height={46} viewBox="0 0 46 46"><ellipse cx={15} cy={28} rx={6} ry={9} fill="#fff6e4" /><ellipse cx={31} cy={16} rx={6} ry={9} fill="#fff6e4" /><rect x={10} y={37} width={10} height={5} rx={2} fill="#fff6e4" /><rect x={26} y={25} width={10} height={5} rx={2} fill="#fff6e4" /></svg>,
  injuries: <svg width={46} height={46} viewBox="0 0 46 46"><polygon points="23,5 41,23 23,41 5,23" fill="#E5624A" stroke="#fff6e4" strokeWidth={2.5} /><path d="M16 16 L30 30 M30 16 L16 30" stroke="#1d1d1d" strokeWidth={4} strokeLinecap="round" /></svg>,
};

const PARTY4: [string, string, string][] = [
  ['wyatt', 'Wyatt', '#E2683C'],
  ['mom', 'Mom', '#4A8FD4'],
  ['ellie', 'Ellie', '#EBC04A'],
  ['finn', 'Finn', '#A06CC9'],
];
const COLS: { id: string; label: string; vals: number[]; low?: boolean }[] = [
  { id: 'passed', label: 'CHALLENGES PASSED', vals: [9, 7, 5, 8] },
  { id: 'caps', label: 'CAPS FOUND', vals: [14, 22, 6, 9] },
  { id: 'gathered', label: 'RESOURCES GATHERED', vals: [31, 18, 26, 22] },
  { id: 'crafted', label: 'ITEMS CRAFTED', vals: [2, 3, 4, 0] },
  { id: 'ate', label: 'FOOD EATEN', vals: [6, 4, 11, 7] },
  { id: 'walked', label: 'TILES WALKED', vals: [24, 21, 22, 25] },
  { id: 'injuries', label: 'INJURIES', vals: [1, 0, 2, 1], low: true },
];
const TBG = <img src={`${ZZ}menu.png`} alt="" style={{ position: 'fixed', inset: 0, width: 1600, height: 1000 }} />;

function ResultsTable() {
  return (
    <>
      {TBG}
      <style>{T_CSS}</style>
      <ParchWindow kicker="PAST HIKES · DEC 7" kickerColor="#B5533C" title="How the Hike Went" box={{ left: 70, top: 40, width: 1460, height: 920 }} onClose={() => {}}>
        <div className="rt-tabs"><span>📈 GRAPH</span><span data-on="">▦ TABLE</span></div>
        <div className="rt">
          <div className="rt-who">
            {PARTY4.map(([id, name, c]) => (
              <div key={id} className="rt-h">
                <img src={P(id)} alt="" style={{ '--c': c } as CSSProperties} />
                <b>{name}</b>
              </div>
            ))}
          </div>
          <div className="rt-cols">
            {COLS.map((col, ci) => {
              const best = col.low ? Math.min(...col.vals) : Math.max(...col.vals);
              return (
                <div key={col.id} className="rt-col" {...(ci === 0 ? { 'data-main': '' } : {})}>
                  <div className="rt-head">{ICON[col.id]}<span>{col.label}</span></div>
                  {col.vals.map((v, ri) => (
                    <div key={ri} className="rt-cell" {...(col.id === 'caps' && ri === 1 ? { 'data-hover': '' } : {})}>
                      {v === best && <span className="rt-crown"><Crown /></span>}
                      {v}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
        <div className="rt-note">A crown marks the most in each column (the fewest for injuries). Click a number to see it turn by turn.</div>
      </ParchWindow>
    </>
  );
}

const TT_CSS = `
.tt { margin-top:14px; display:flex; gap:20px; }
.tt-t { width:100%; border-collapse:separate; border-spacing:0; font: 400 15px var(--font-body); color:#2b2520; }
.tt-t th { position:sticky; top:0; padding:8px 12px; background:${HEAD_BROWN}; color:#fff6e4; font: 400 12px var(--font-pixel); letter-spacing:1.5px; }
.tt-t th:first-child { border-radius:8px 0 0 0; } .tt-t th:last-child { border-radius:0 8px 0 0; }
.tt-t th img { width:34px; height:34px; border-radius:50%; object-fit:cover; object-position:62% 28%; vertical-align:middle; margin-right:6px; box-shadow:0 0 0 2px var(--c); }
.tt-t td { padding:6px 12px; border-bottom:1px solid #e6dcc6; text-align:center; }
.tt-t td:first-child { text-align:left; font: 400 12px var(--font-pixel); letter-spacing:1.2px; color:#6e5a44; white-space:nowrap; }
.tt-t td[data-me] { background:#FFF1C2; font-weight:700; }
.tt-t td small { color:#8a7560; font-weight:400; margin-left:4px; }
.tt-t tr[data-night] td { background: rgba(43,37,32,.05); }
.tt-t tr[data-night] td[data-me] { background:#F7E3A6; }
.tt-t td.n { text-align:left; font: 400 13px var(--font-body); color:#4a3e30; max-width:360px; }
.tt-head { display:flex; align-items:center; gap:14px; margin-top:12px; }
.tt-head b { font: 400 26px var(--font-slab); }
`;

function TurnTable() {
  const rows: [string, number[], string][] = [
    ['DAY 1 · MORNING', [0, 2, 0, 0], 'Scavenged 2 caps from a cache.'],
    ['DAY 1 · AFTERNOON', [3, 0, 0, 1], ''],
    ['DAY 1 · NIGHT', [0, 0, 0, 0], ''],
    ['DAY 2 · MORNING', [0, 4, 2, 0], 'Passed Bobcat Attack (Tier II): +4 caps.'],
    ['DAY 2 · AFTERNOON', [2, 0, 0, 3], ''],
    ['DAY 2 · NIGHT', [0, 1, 0, 0], 'Sat by the fire: +1 cap.'],
    ['DAY 3 · MORNING', [1, 5, 0, 0], 'Sold a Rope at the Merchant: +5 caps.'],
    ['DAY 3 · AFTERNOON', [0, 3, 1, 2], 'Passed Logjam (Tier II): +3 caps.'],
    ['DAY 3 · NIGHT', [0, 0, 0, 0], ''],
    ['DAY 4 · MORNING', [4, 2, 0, 0], 'Scavenged 2 caps.'],
    ['DAY 4 · AFTERNOON', [0, 5, 3, 3], 'Passed Berry Patch (Tier II): +5 caps.'],
  ];
  const tot = [0, 0, 0, 0];
  return (
    <>
      {TBG}
      <style>{T_CSS + TT_CSS}</style>
      <ParchWindow kicker="PAST HIKES · DEC 7" kickerColor="#B5533C" title="How the Hike Went" box={{ left: 70, top: 40, width: 1460, height: 920 }} onClose={() => {}}>
        <div className="rt-tabs"><span>📈 GRAPH</span><span data-on="">▦ TABLE</span></div>
        <div className="tt-head">
          <span className={parch.btn}>◀ All stats</span>
          <span style={{ display: 'grid', placeItems: 'center', width: 54, height: 54, background: HEAD_BROWN, borderRadius: 8 }}><Cap kind="gold" size={40} /></span>
          <b>Caps found, turn by turn</b>
        </div>
        <div className="tt">
          <table className="tt-t">
            <thead>
              <tr>
                <th>TURN</th>
                {PARTY4.map(([id, name, c]) => <th key={id} style={{ '--c': c } as CSSProperties}><img src={P(id)} alt="" />{name.toUpperCase()}</th>)}
                <th>WHAT MOM DID</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([t, v, note]) => {
                v.forEach((x, i) => (tot[i]! += x));
                return (
                  <tr key={t} {...(t.includes('NIGHT') ? { 'data-night': '' } : {})}>
                    <td>{t}</td>
                    {v.map((x, i) => <td key={i} {...(i === 1 ? { 'data-me': '' } : {})}>{x ? `+${x}` : '·'}<small>{tot[i]}</small></td>)}
                    <td className="n">{note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ParchWindow>
    </>
  );
}

export function ZzMock() {
  const tab = Q.get('tab') ?? 'packs';
  if (V === 'shop')
    return (
      <Frame tab={tab}>
        {tab === 'packs' && <Vending selId={Q.get('sel') ?? 'booster-set'} />}
        {tab === 'art' && <CardArtPane />}
        {tab === 'cos' && <CosPane cat={Q.get('cat') ?? 'hats'} />}
      </Frame>
    );
  if (V === 'packs') return <PacksSheet />;
  if (V === 'cards') return <CardsSheet />;
  if (V === 'hats') return <HatsSheet />;
  if (V === 'tables') return <TablesSheet />;
  if (V === 'flags') return <FlagsSheet />;
  if (V === 'flagsprite') return <FlagSprite />;
  if (V === 'map') return <FlagMap />;
  if (V === 'open') return <Opening stage={Q.get('stage') ?? 'reveal'} />;
  if (V === 'table') return <ResultsTable />;
  if (V === 'turns') return <TurnTable />;
  return <Frame tab="packs"><Vending selId="booster-set" /></Frame>;
}
