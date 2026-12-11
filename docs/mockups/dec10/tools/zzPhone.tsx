/**
 * Throwaway mock-up routes for spec 60 (phone controls). Not part of the game.
 * #zz-pick, #zz-turn, #zz-phone?game=…, #zz-pop, #zz-count?game=…
 */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { defaultSettings, MINIGAME_BY_ID } from './minigames/catalog';
import { spotHiker, testPack } from './minigames/hikers';
import { hashParams } from './ui/app/useHash';
import { DemoContext } from './ui/minigames/demo';
import { PUZZLES } from './ui/minigames/runners';
import { TEST_HIKERS } from './ui/minigames/testingSettings';
import { SelectBackground } from './ui/select/background/SelectBackground';
import { ItemCard } from './ui/items/ItemCard';

const CSS = `
.zp-root{position:fixed;inset:0;background:#0b100a;overflow:hidden;font-family:var(--font-pixel)}
.zp-scene{position:absolute;top:0;overflow:hidden;background:#111a10}
.zp-scene>.zp-game{position:absolute;left:0;top:0;width:1280px;height:960px;transform-origin:0 0}
.zp-strip{position:absolute;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:10px;padding-bottom:18px;box-sizing:border-box}
.zp-safe{position:absolute;top:0;bottom:0;background:repeating-linear-gradient(135deg,rgba(255,255,255,.03) 0 6px,transparent 6px 12px)}
.zp-stick{position:relative;border-radius:50%;background:rgba(211,223,175,.08);box-shadow:inset 0 0 0 2px rgba(211,223,175,.45),inset 0 0 18px rgba(0,0,0,.5)}
.zp-stick::before,.zp-stick::after{content:'';position:absolute;left:50%;top:50%;background:rgba(211,223,175,.18)}
.zp-stick::before{width:2px;height:70%;transform:translate(-50%,-50%)}
.zp-stick::after{height:2px;width:70%;transform:translate(-50%,-50%)}
.zp-knob{position:absolute;left:50%;top:50%;border-radius:50%;box-shadow:0 0 0 3px #d3dfaf,0 3px 0 3px #111a10;z-index:2}
.zp-lbl{color:#a0b37d;font-size:11px;letter-spacing:.12em;text-transform:uppercase;text-align:center;line-height:1.2}
.zp-lbl b{color:#d3dfaf;font-weight:normal}
.zp-btn{display:flex;align-items:center;justify-content:center;border-radius:50%;background:#1d2918;color:#d3dfaf;font-size:12px;letter-spacing:.08em;box-shadow:inset 0 0 0 2px #bac995,0 3px 0 #000;text-transform:uppercase}
.zp-btn[data-lit]{background:#d3dfaf;color:#1d2918;box-shadow:inset 0 0 0 2px #111a10,0 3px 0 #000}
.zp-btn[data-off]{opacity:.35}
.zp-wide{border-radius:14px}
.zp-toggle{display:flex;flex-direction:column;border-radius:12px;overflow:hidden;box-shadow:inset 0 0 0 2px #bac995,0 3px 0 #000}
.zp-toggle span{display:flex;align-items:center;justify-content:center;height:40px;width:92px;font-size:12px;color:#d3dfaf;background:#1d2918;letter-spacing:.08em}
.zp-toggle span[data-on]{background:#d3dfaf;color:#1d2918}
.zp-thumb{position:absolute;border-radius:48% 48% 44% 44%;background:radial-gradient(ellipse at 40% 35%,rgba(238,196,170,.62),rgba(205,150,120,.55));box-shadow:0 2px 6px rgba(0,0,0,.35);pointer-events:none;z-index:5}
.zp-tag{position:absolute;color:#e9b44c;font-size:11px;letter-spacing:.1em;z-index:6;text-shadow:0 1px 0 #000}
.zp-ring{position:absolute;border-radius:50%;border:2px dashed rgba(233,180,76,.9);z-index:5;pointer-events:none}
.zp-hint{color:#6a7e51;font-size:10px;letter-spacing:.1em;text-align:center;max-width:96px;line-height:1.35}
/* the pick */
.pk-root{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4vh}
.pk-plate{background:#f4ecd9;border:3px solid #2a2420;box-shadow:0 6px 0 rgba(0,0,0,.45);padding:1.2vh 4vw 1.6vh;text-align:center;position:relative;z-index:2}
.pk-plate small{display:block;color:#c8423a;font-family:var(--font-pixel);letter-spacing:.14em;font-size:max(11px,1.5vh)}
.pk-plate h1{margin:0;font-family:var(--font-slab);color:#2a2420;font-size:max(28px,7vh);line-height:1.05;font-weight:normal}
.pk-row{display:flex;gap:6vw;position:relative;z-index:2}
.pk-btn{position:relative;width:min(34vw,52vh);aspect-ratio:1/0.82;background:#f4ecd9;border:4px solid #2a2420;box-shadow:0 8px 0 #2a2420,0 14px 24px rgba(0,0,0,.45);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.6vh;border-radius:6px;color:#2a2420}
.pk-btn[data-last]{outline:5px solid #e9b44c;outline-offset:5px}
.pk-btn b{font-family:var(--font-slab);font-weight:normal;font-size:max(22px,5.2vh);line-height:1}
.pk-btn span{font-family:var(--font-pixel);font-size:max(10px,1.6vh);letter-spacing:.12em;color:#6a5844}
.pk-last{position:absolute;top:-1.6vh;right:-1.2vw;background:#e9b44c;color:#2a2420;font-family:var(--font-pixel);font-size:max(10px,1.4vh);letter-spacing:.12em;padding:.6vh .8vw;border:2px solid #2a2420;transform:rotate(4deg)}
.pk-foot{font-family:var(--font-pixel);color:#d3dfaf;opacity:.8;letter-spacing:.1em;font-size:max(10px,1.5vh);position:relative;z-index:2}
/* turn */
.tn-root{position:fixed;inset:0;background:#141a13;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;color:#f4ecd9}
.tn-phone{width:70px;height:120px;border:5px solid #f4ecd9;border-radius:14px;position:relative;animation:tn 2.4s ease-in-out infinite}
.tn-phone::after{content:'';position:absolute;left:50%;bottom:7px;width:18px;height:3px;border-radius:2px;background:#f4ecd9;transform:translateX(-50%)}
@keyframes tn{0%,25%{transform:rotate(0)}55%,100%{transform:rotate(-90deg)}}
.tn-root h2{margin:0;font-family:var(--font-slab);font-weight:normal;font-size:34px;text-align:center;line-height:1.1}
.tn-root p{margin:0;font-family:var(--font-pixel);letter-spacing:.12em;color:#a0b37d;font-size:12px;text-align:center}
/* phone pop-up */
.pp-root{position:fixed;inset:0;background:#2b2621;display:flex;align-items:stretch;justify-content:center}
.pp-win{position:absolute;background:#f4e8cc;color:#2a2420;display:flex;flex-direction:column;overflow:hidden;border-radius:4px}
.pp-ban{display:flex;align-items:center;gap:10px;background:#c8423a;color:#fbf4e2;font-family:var(--font-pixel);letter-spacing:.12em;font-size:13px;padding:6px 12px}
.pp-ban b{font-family:var(--font-slab);font-weight:normal;letter-spacing:0;font-size:22px}
.pp-ban i{margin-left:auto;font-style:normal;opacity:.9}
.pp-body{flex:1;display:flex;gap:10px;padding:10px 12px 10px;min-height:0}
.pp-gps{flex:none;border-radius:10px;background:#2e3a2a;padding:8px;display:flex;flex-direction:column;justify-content:center;gap:8px}
.pp-gps .scr{position:relative;overflow:hidden;background:#111a10;border-radius:4px}
.pp-gps .scr>div{position:absolute;left:0;top:0;width:1280px;height:960px;transform-origin:0 0}
.pp-col{flex:1;display:flex;flex-direction:column;min-width:0;gap:8px}
.pp-tabs{display:flex;gap:6px}
.pp-tabs span{flex:1;text-align:center;font-family:var(--font-pixel);font-size:12px;letter-spacing:.12em;padding:8px 0;border:2px solid #2a2420;background:#fbf4e2}
.pp-tabs span[data-on]{background:#2a2420;color:#fbf4e2}
.pp-panel{flex:1;background:#fbf4e2;border:2px solid #2a2420;padding:10px 12px;overflow:hidden;font-family:var(--font-body);font-size:15px;line-height:1.35}
.pp-row{display:flex;align-items:center;gap:6px 10px;padding:7px 0;border-bottom:1px dashed #cdbf9f;flex-wrap:wrap}
.pp-row:last-child{border-bottom:none}
.pp-row .what{font-family:var(--font-pixel);font-size:12px;letter-spacing:.1em;color:#9a3b2e;width:72px;flex:none}
.pp-row .how{display:block;font-size:15px;flex:1 1 calc(100% - 92px);min-width:0}
.pp-sw{display:inline-flex;border:2px solid #2a2420;border-radius:16px;overflow:hidden;margin-left:82px;flex:none}
.pp-sw span{font-family:var(--font-pixel);font-size:12px;letter-spacing:.1em;padding:7px 12px;background:#fbf4e2}
.pp-sw span[data-on]{background:#2e7d6b;color:#fbf4e2}
.pp-play{display:flex;gap:8px}
.pp-play span{flex:1;display:flex;align-items:center;justify-content:center;font-family:var(--font-slab);font-size:22px;padding:8px 0;border:3px solid #2a2420;box-shadow:0 4px 0 #2a2420}
.pp-play span.go{background:#2e7d6b;color:#fbf4e2;flex:2}
.pp-play span.prep{background:#fbf4e2;font-size:17px;white-space:nowrap;padding:8px 10px}
.pp-chip{display:inline-flex;align-items:center;gap:5px;font-family:var(--font-pixel);font-size:11px;letter-spacing:.08em;background:#2a2420;color:#fbf4e2;border-radius:12px;padding:3px 9px}
/* countdown */
.cd{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;z-index:50;background:rgba(17,26,16,.28)}
.cd b{font-family:var(--font-pixel);font-weight:normal;color:#d3dfaf;font-size:300px;line-height:1;text-shadow:0 10px 0 #111a10,0 0 0 #111a10;-webkit-text-stroke:10px #111a10;paint-order:stroke fill}
.cd small{position:absolute;bottom:250px;font-family:var(--font-pixel);color:#d3dfaf;font-size:30px;letter-spacing:.14em;-webkit-text-stroke:5px #111a10;paint-order:stroke fill}
`;

function useHashParams() {
  return hashParams(window.location.hash);
}

function Game({ game, tier, hikers, seed, demo, extra }: { game: string; tier: number; hikers: number; seed: number; demo: boolean; extra: Record<string, string> }) {
  const info = MINIGAME_BY_ID.get(game);
  const G = PUZZLES[game];
  if (!info || !G) return <p style={{ color: '#fff' }}>No game {game}</p>;
  const ids = TEST_HIKERS.slice(0, hikers);
  const hs = ids.map((h, i) => ({ ...spotHiker(h, i), pack: testPack(seed, h) }));
  const settings = { ...defaultSettings(info), ...extra, tier, hikers: ids };
  return (
    <DemoContext.Provider value={demo}>
      <G settings={settings} hikers={hs} seed={seed} onDone={() => {}} />
    </DemoContext.Provider>
  );
}

/** A joystick drawn at rest or pushed (dx, dy in −1..1). */
export function Stick({ size, color, dx = 0, dy = 0, label, sub }: { size: number; color: string; dx?: number; dy?: number; label: string; sub?: string }) {
  const knob = Math.round(size * 0.44);
  const r = (size - knob) / 2;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div className="zp-lbl">{label}{sub && <><br /><b>{sub}</b></>}</div>
      <div className="zp-stick" style={{ width: size, height: size }}>
        <div className="zp-knob" style={{ width: knob, height: knob, background: color, transform: `translate(calc(-50% + ${dx * r}px), calc(-50% + ${dy * r}px))` }} />
      </div>
    </div>
  );
}

export function Btn({ label, size = 66, lit, off, wide, h }: { label: ReactNode; size?: number; lit?: boolean; off?: boolean; wide?: number; h?: number }) {
  return (
    <div className={`zp-btn${wide ? ' zp-wide' : ''}`} data-lit={lit || undefined} data-off={off || undefined} style={{ width: wide ?? size, height: h ?? size }}>
      {label}
    </div>
  );
}

const Thumb = ({ x, y, w = 46, h = 58, rot = 0 }: { x: number; y: number; w?: number; h?: number; rot?: number }) => (
  <div className="zp-thumb" style={{ left: x - w / 2, top: y - h / 2, width: w, height: h, transform: `rotate(${rot}deg)` }} />
);

/** The phone's minigame layout: the 4:3 scene at full height, strips each side, the notch's safe area shaded. */
function PhoneGame() {
  const p = useHashParams();
  const W = window.innerWidth;
  const H = window.innerHeight;
  const safeX = Number(p.get('safe') ?? 59);
  const safeB = Number(p.get('safeb') ?? 21);
  const sh = H - safeB;
  const sw = Math.round((sh * 4) / 3);
  const sx = Math.round((W - sw) / 2);
  const k = sh / 960;
  const layout = p.get('layout') ?? 'none';
  const game = p.get('game') ?? 'creepyStation';
  const extra = Object.fromEntries([...p.entries()].filter(([k2]) => !['game', 'tier', 'hikers', 'seed', 'demo', 'layout', 'safe', 'safeb', 'knob', 'lx', 'ly'].includes(k2)));
  const strip = (side: 'l' | 'r') => ({ left: side === 'l' ? safeX : sx + sw, width: side === 'l' ? sx - safeX : W - sx - sw - safeX } as CSSProperties);
  const color = p.get('knob') ? `#${p.get('knob')}` : '#e2683c';
  const L = LAYOUTS[layout]?.({ color, sx, sw, sh, W, H, safeX }) ?? { l: null, r: null, over: null };
  return (
    <div className="zp-root">
      <div className="zp-safe" style={{ left: 0, width: safeX }} />
      <div className="zp-safe" style={{ right: 0, width: safeX }} />
      <div className="zp-scene" style={{ left: sx, width: sw, height: sh }}>
        <div className="zp-game" style={{ transform: `scale(${k})` }}>
          <Game game={game} tier={Number(p.get('tier') ?? 2)} hikers={Number(p.get('hikers') ?? 3)} seed={Number(p.get('seed') ?? 3)} demo={p.get('demo') === '1'} extra={extra} />
        </div>
      </div>
      <div className="zp-strip" style={strip('l')}>{L.l}</div>
      <div className="zp-strip" style={strip('r')}>{L.r}</div>
      {L.over}
    </div>
  );
}

type Ctx = { color: string; sx: number; sw: number; sh: number; W: number; H: number; safeX: number };
const LAYOUTS: Record<string, (c: Ctx) => { l: ReactNode; r: ReactNode; over?: ReactNode }> = {
  station: ({ color }) => ({
    l: <Stick size={98} color={color} dx={0.55} dy={-0.45} label="WALK" sub="ALL THE WAY: RUN" />,
    r: (
      <>
        <Btn label="SEARCH" size={64} lit />
        <Stick size={98} color="#d3dfaf" dx={Number(new URLSearchParams(window.location.hash.split("?")[1]).get("lx") ?? 0.8)} dy={Number(new URLSearchParams(window.location.hash.split("?")[1]).get("ly") ?? 0)} label="LOOK" />
      </>
    ),
  }),
  stationThumbs: (c) => ({
    ...LAYOUTS.station!(c),
    over: (
      <>
        <Thumb x={c.safeX + (c.sx - c.safeX) / 2 + 20} y={c.H - 70} rot={20} />
        <Thumb x={c.sx + c.sw + (c.W - c.sx - c.sw - c.safeX) / 2 - 22} y={c.H - 62} rot={-25} />
      </>
    ),
  }),
  dodge: ({ color }) => ({
    l: <Stick size={98} color={color} dx={-0.3} dy={-0.75} label="MOVE" />,
    r: <div className="zp-hint">STICK · DRAG<br />ON THE POP-UP</div>,
  }),
  lava: ({ color }) => ({
    l: <Stick size={98} color={color} dx={0.8} dy={0} label="RUN" />,
    r: (
      <>
        <div className="zp-hint">TAP THE GAME<br />TO THROW</div>
        <Btn label="JUMP" size={78} lit />
      </>
    ),
  }),
  firefly: ({ color }) => ({
    l: <Stick size={98} color={color} dx={0.4} dy={-0.5} label="MOVE THE JAR" />,
    r: <Btn label="CATCH" size={82} />,
  }),
  raft: () => ({
    l: <Btn label="◀ PADDLE" wide={96} h={150} />,
    r: <Btn label="PADDLE ▶" wide={96} h={150} lit />,
  }),
  mines: (c) => ({
    l: <div className="zp-hint">TAP A TILE</div>,
    r: (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        <div className="zp-lbl">A TAP WILL</div>
        <div className="zp-toggle">
          <span>MOW</span>
          <span data-on>BAG IT</span>
        </div>
      </div>
    ),
    over: <div className="zp-tag" style={{ left: c.sx + c.sw + 4, top: 40, width: 100 }} />,
  }),
  ghostFinger: (c) => ({
    l: <div className="zp-hint">LIGHT:<br /><span style={{ color: '#d3dfaf' }}>FINGER</span></div>,
    r: <div className="zp-hint">TAP A MITTEN<br />IN THE LIGHT</div>,
    over: (
      <>
        <Thumb x={c.sx + c.sw * 0.5 + 6} y={c.sh * 0.5 + 62} w={50} h={64} rot={-12} />
      </>
    ),
  }),
  ghostStick: ({ color }) => ({
    l: <div className="zp-hint">TAP A MITTEN<br />IN THE LIGHT</div>,
    r: <Stick size={98} color={color} dx={0.5} dy={-0.6} label="LIGHT" />,
  }),
  none: () => ({ l: null, r: null }),
};

function Pick() {
  const p = useHashParams();
  const last = p.get('last') ?? 'phone';
  return (
    <>
      <div style={{ position: 'fixed', inset: 0 }}>
        <SelectBackground />
      </div>
      <div className="pk-root">
        <div className="pk-plate">
          <small>BEFORE WE START</small>
          <h1>How are you playing?</h1>
        </div>
        <div className="pk-row">
          <div className="pk-btn" data-last={last === 'computer' || undefined}>
            {last === 'computer' && <div className="pk-last">LAST TIME</div>}
            <svg viewBox="0 0 24 24" width="38%" fill="none" stroke="#2a2420" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"><path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16" /></svg>
            <b>Computer</b>
            <span>MOUSE AND KEYBOARD</span>
          </div>
          <div className="pk-btn" data-last={last === 'phone' || undefined}>
            {last === 'phone' && <div className="pk-last">LAST TIME</div>}
            <svg viewBox="0 0 24 24" width="38%" fill="none" stroke="#2a2420" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M18 12h.01" /><circle cx="7" cy="12" r="2.2" /></svg>
            <b>Phone</b>
            <span>TOUCH, HELD SIDEWAYS</span>
          </div>
        </div>
        <div className="pk-foot">YOU CAN SWITCH ANY TIME IN SETTINGS · CONTROLS</div>
      </div>
    </>
  );
}

function Turn() {
  return (
    <div className="tn-root">
      <div className="tn-phone" />
      <h2>Turn your phone<br />sideways</h2>
      <p>HIKE IN THE WOODS PLAYS HELD SIDEWAYS</p>
    </div>
  );
}

function Pop() {
  const p = useHashParams();
  const W = window.innerWidth;
  const H = window.innerHeight;
  const safeX = 59;
  const safeB = 21;
  const tab = p.get('tab') ?? 'controls';
  const gpsH = Math.round((H - safeB) * 0.6);
  const gpsW = Math.round((gpsH * 4) / 3);
  return (
    <div className="pp-root">
      <div className="pp-win" style={{ left: safeX, right: safeX, top: 0, bottom: safeB }}>
        <div className="pp-ban">
          <span>CHALLENGE · TIER II</span>
          <b>Spooky Ghost!</b>
          <i>✕</i>
        </div>
        <div className="pp-body">
          <div className="pp-gps" style={{ width: gpsW + 16 }}>
            <div className="scr" style={{ width: gpsW, height: gpsH }}>
              <div style={{ transform: `scale(${gpsH / 960})` }}>
                <Game game="spookyGhost" tier={2} hikers={3} seed={5} demo extra={{}} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
              <span className="pp-chip">ALL TOGETHER</span>
              <span className="pp-chip">BOT DEMO</span>
            </div>
          </div>
          <div className="pp-col">
            <div className="pp-tabs">
              <span data-on={tab === 'how' || undefined}>HOW TO PLAY</span>
              <span data-on={tab === 'controls' || undefined}>CONTROLS</span>
              <span data-on={tab === 'prepare' || undefined}>PREPARE</span>
            </div>
            <div className="pp-panel">
              <div className="pp-row">
                <span className="what">LIGHT</span>
                <span className="how">Drag: the light sits just above your finger.</span>
                <span className="pp-sw"><span data-on>FINGER</span><span>STICK</span></span>
              </div>
              <div className="pp-row">
                <span className="what">FIND</span>
                <span className="how">Tap a mitten in the light</span>
              </div>
            </div>
            <div className="pp-play">
              <span className="prep">PREPARE · 2</span>
              <span className="go">PLAY ▶</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Cards() {
  const p = useHashParams();
  const id = p.get('item') ?? 'popcorn';
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#e9dfc8', display: 'flex', gap: 40, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 1, 2].map((k) => (
        <div key={k} data-card={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <ItemCard itemId={id} item={{ uid: `u${k}`, itemId: id } as never} quality={3} width={250} />
          <div style={{ fontFamily: 'var(--font-pixel)', letterSpacing: '.12em', fontSize: 14, color: '#2a2420' }}>{['AS USUAL', 'MEATBALL SOUP: +1', 'A CHALLENGE: −1'][k]}</div>
        </div>
      ))}
    </div>
  );
}

function Count() {
  const p = useHashParams();
  const n = p.get('n') ?? '3';
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#111a10' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 960 }}>
        <Game game={p.get('game') ?? 'dodge'} tier={2} hikers={3} seed={4} demo={false} extra={{}} />
        <div className="cd">
          <b>{n}</b>
          <small>{p.get("who") ?? "GET READY"}</small>
        </div>
      </div>
    </div>
  );
}

(globalThis as { __zzFrac?: boolean }).__zzFrac = true;

export function ZzPhone() {
  const h = window.location.hash;
  const [, force] = useState(0);
  window.onhashchange = () => force((n) => n + 1);
  return (
    <>
      <style>{CSS}</style>
      {h.startsWith('#zz-pick') ? <Pick /> : h.startsWith('#zz-turn') ? <Turn /> : h.startsWith('#zz-pop') ? <Pop /> : h.startsWith('#zz-count') ? <Count /> : h.startsWith('#zz-card') ? <Cards /> : <PhoneGame />}
    </>
  );
}
