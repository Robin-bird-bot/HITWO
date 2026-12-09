// Throwaway (spec 58 mock-ups): the Nightmare card, portraits, and the new devices.
import { useEffect, useRef } from 'react';
import { HikerCard } from './ui/hikers/HikerCard';
import { HikerPortrait } from './ui/hikers/HikerPortrait';
import { DeviceSwatch } from './ui/cosmetics/DeviceSwatch';
import { DEVICE_COLORS, type DeviceColor } from './content/deviceColors';

const CSS = `
.zzc{position:fixed;inset:0;background:radial-gradient(900px 500px at 50% 0%,#3a2150,#140c1e);color:#f3ead8;font:15px var(--font-body);overflow:hidden}
.zzc h2{font:700 20px system-ui;margin:0 0 10px;color:#f3d98a;letter-spacing:.5px}
.row{display:flex;gap:36px;align-items:flex-start;justify-content:center;margin-top:18px}
.col{display:flex;flex-direction:column;align-items:center;gap:10px}
.col > b{font:400 20px/1 var(--font-slab);letter-spacing:.5px;color:#f3d98a}
.col > small{color:#cbb9dc;font:700 12px var(--font-lcd);letter-spacing:.5px;text-transform:uppercase}
.cardBox{position:relative;width:300px;height:470px}
/* ── Prismatic, cooler (v2) ── */
@keyframes holoShift{to{background-position:0 0,0 0,60px 0,100% 100%}}
@keyframes bandSlide{to{background-position:200% 0}}
@keyframes tw{0%,100%{transform:scale(.2) rotate(0);opacity:0}40%{transform:scale(1) rotate(45deg);opacity:1}65%{transform:scale(.7) rotate(70deg);opacity:.8}}
.v2 [class*="_paper_"][data-foil='prism']{background:
  radial-gradient(1.3px 1.3px at 12% 18%,#fff 98%,transparent) 0 0/23px 29px,
  radial-gradient(1px 1px at 60% 70%,#fff 98%,transparent) 0 0/31px 19px,
  repeating-linear-gradient(115deg,rgba(255,255,255,0) 0 7px,rgba(255,255,255,.5) 7px 8px,rgba(255,255,255,0) 8px 15px),
  linear-gradient(125deg,#ff9ed2,#ffe78a 16%,#9ff5c8 32%,#8fd8ff 48%,#b9a2ff 64%,#ff9ed2 80%,#ffe78a) 0 0/300% 300%;
  animation:holoShift 6s ease-in-out infinite alternate}
.v2 [data-foil='prism'] [class*="_eng_"]{background:
  radial-gradient(1px 1px at 20% 30%,rgba(255,255,255,.55) 98%,transparent) 0 0/61px 67px,
  radial-gradient(1.2px 1.2px at 70% 60%,rgba(232,220,255,.5) 98%,transparent) 0 0/83px 71px,
  linear-gradient(165deg,#2b2463,#3b2c7c 30%,#23507a 55%,#4a2a7a 80%,#2b2463) 0 0/200% 200%;animation:engShift 7s ease-in-out infinite alternate;
  box-shadow:inset 0 0 0 2px #fff,inset 0 0 0 4px #c9a2ff,inset 0 0 0 5px #8fd8ff}
.v2 [data-foil='prism'] [class*="_hdr_"],.v2 [data-foil='prism'] [class*="_ft_"]{background:linear-gradient(90deg,#ffb3e0,#fff0a0,#b0ffd8,#a8e4ff,#d8c2ff);-webkit-background-clip:text;background-clip:text;color:transparent}
.v2 [data-foil='prism'] [class*="_win_"]{background:linear-gradient(160deg,#ffc6e6,#fff0a8 28%,#bff5d9 52%,#bfe3ff 74%,#dccaff) 0 0/200% 200%;animation:holoShift2 5s ease-in-out infinite alternate;border-color:#fff;box-shadow:0 0 0 2px #c9a2ff,0 0 14px rgba(201,162,255,.9)}
.v2 [data-foil='prism'] [class*="_wart_"]{filter:grayscale(1) contrast(1.2);mix-blend-mode:luminosity;opacity:.6}
@keyframes holoShift2{to{background-position:100% 100%}}
@keyframes engShift{to{background-position:0 0,0 0,100% 100%}}
.v2 [data-foil='prism'] [class*="_cutout_"]{filter:grayscale(1) brightness(1.12) contrast(1.08) drop-shadow(-2px 0 0 rgba(255,110,200,.85)) drop-shadow(2px 0 0 rgba(90,210,255,.85)) drop-shadow(0 0 9px rgba(214,190,255,.95))}
@keyframes tintSlide{0%{background-position:0% 0%}100%{background-position:100% 100%}}
.pt{position:absolute;z-index:3;pointer-events:none;mix-blend-mode:color;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;
  background:linear-gradient(125deg,#ff6fbf,#ffd24a 14%,#6fe8a4 28%,#4fc3ff 42%,#a57bff 56%,#ff6fbf 70%,#ffd24a 84%,#6fe8a4) 0 0/125% 125%;animation:tintSlide 4s ease-in-out infinite alternate}
.pt2{position:absolute;z-index:3;pointer-events:none;mix-blend-mode:soft-light;opacity:.55;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;
  background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.95) 46%,transparent 60%) 0 0/300% 100%;animation:gl 3.6s ease-in-out infinite}
.v2 [data-foil='prism'] [class*="_band_"]{background:linear-gradient(90deg,#ff9ed2,#ffe78a,#9ff5c8,#8fd8ff,#b9a2ff,#ff9ed2) 0 0/200% 100%;animation:bandSlide 4s linear infinite;box-shadow:0 -2px 0 #fff inset,0 2px 0 #fff inset}
.v2 [data-foil='prism'] [class*="_bandName_"]{color:#3a1f6a;text-shadow:0 1px 0 rgba(255,255,255,.8)}
.v2 [data-foil='prism'] [class*="_glare_"]::before{background:linear-gradient(90deg,transparent,rgba(255,150,220,.55) 35%,rgba(255,255,255,.9) 50%,rgba(130,220,255,.55) 65%,transparent);mix-blend-mode:screen;animation-duration:4s}
.v2 .spark{position:absolute;z-index:9;width:30px;height:30px;pointer-events:none;animation:tw 2.4s ease-in-out infinite;filter:drop-shadow(0 0 3px #fff) drop-shadow(0 0 6px #ff9ed2) drop-shadow(0 0 10px #8fd8ff)}
.v2 .spark::before,.v2 .spark::after{content:'';position:absolute;left:50%;top:50%;background:#fff;border-radius:50%;transform:translate(-50%,-50%)}
.v2 .spark::before{width:4px;height:30px}
.v2 .spark::after{width:30px;height:4px}
/* ── In-game portraits from the card ── */
.ports{display:flex;gap:22px;align-items:center}
.frame{width:84px;height:84px;border-radius:10px;overflow:hidden;position:relative;box-shadow:0 0 0 3px #f3ead8}
.tok{width:46px;height:46px;border-radius:50%;overflow:hidden;position:relative;box-shadow:0 0 0 3px #e2683c,0 0 0 5px #f3ead8}
.pg img{filter:sepia(1) saturate(2.3) hue-rotate(-8deg) brightness(1.08) contrast(1.1)}
.pg{background:linear-gradient(180deg,#f8eab8,#e2c26c)!important}
.pg::after,.pp::after{content:'';position:absolute;inset:0;pointer-events:none}
.pg::after{background:linear-gradient(110deg,transparent 35%,rgba(255,248,210,.65) 48%,transparent 60%) 0 0/300% 100%;animation:gl 3.2s ease-in-out infinite}
@keyframes gl{0%,55%{background-position:120% 0}100%{background-position:-60% 0}}
.pp img{filter:grayscale(1) brightness(1.12) contrast(1.08)}
.pp::after{mix-blend-mode:overlay;opacity:.35;background:linear-gradient(125deg,rgba(255,155,210,.6),rgba(255,227,138,.5) 25%,rgba(155,242,192,.5) 50%,rgba(143,211,255,.55) 75%,rgba(198,162,255,.6)) 0 0/250% 250%;animation:ps 4s ease-in-out infinite alternate}
@keyframes ps{to{background-position:100% 100%}}
.frame.pp{box-shadow:0 0 0 3px #fff,0 0 0 5px #c9a2ff,0 0 14px rgba(201,162,255,.8)}
.frame.pg{box-shadow:0 0 0 3px #f3d98a,0 0 0 5px #9a7428}
/* ── Nightmare (new) ── */
.nm [class*="_paper_"][data-foil='prism']{background:
 radial-gradient(55% 38% at 18% 12%,rgba(210,24,24,.45),transparent 70%),
 radial-gradient(48% 34% at 86% 84%,rgba(255,70,20,.38),transparent 70%),
 repeating-linear-gradient(128deg,transparent 0 11px,rgba(190,14,14,.42) 11px 12px,transparent 12px 23px),
 repeating-linear-gradient(52deg,transparent 0 15px,rgba(120,0,0,.38) 15px 16px,transparent 16px 31px),
 linear-gradient(160deg,#1c0a0c,#0b0506 45%,#26090c 75%,#0b0506);animation:nmPulse 3.4s ease-in-out infinite alternate}
@keyframes nmPulse{from{filter:brightness(.92) saturate(1)}to{filter:brightness(1.12) saturate(1.25)}}
.nm [data-foil='prism'] [class*="_eng_"]{background:radial-gradient(70% 50% at 50% 120%,rgba(200,20,20,.35),transparent 70%),linear-gradient(165deg,#13070a,#2a0a0e 40%,#15070a 70%,#310b10)!important;box-shadow:inset 0 0 0 2px #ff3b30,inset 0 0 0 4px #3a080b,inset 0 0 0 5px #b01e1e!important;animation:none!important}
.nm [data-foil='prism'] [class*="_hdr_"],.nm [data-foil='prism'] [class*="_ft_"]{background:linear-gradient(180deg,#ffb07a,#ff4b2b 45%,#b0101a)!important;-webkit-background-clip:text!important;background-clip:text!important;color:transparent!important;filter:drop-shadow(0 0 4px rgba(255,40,20,.65))}
.nm [data-foil='prism'] [class*="_win_"]{background:radial-gradient(90% 60% at 50% 110%,#a3121a,#3a0609 55%,#0b0304)!important;animation:none!important;box-shadow:inset 0 0 0 2px #ff3b30,0 0 14px rgba(255,30,20,.55)!important}
.nm [data-foil='prism'] [class*="_wart_"]{filter:grayscale(1) contrast(1.3) brightness(.7)!important;mix-blend-mode:luminosity!important;opacity:.45!important}
.nm [data-foil='prism'] [class*="_cutout_"]{filter:grayscale(1) brightness(1.08) contrast(1.2) drop-shadow(0 0 1px #000) drop-shadow(0 0 7px rgba(255,30,20,.9))!important}
.nm [data-foil='prism'] [class*="_band_"]{background:linear-gradient(90deg,#0b0304,#3a0609 30%,#7a0d14 50%,#3a0609 70%,#0b0304)!important;animation:none!important;box-shadow:inset 0 2px 0 #ff3b30,inset 0 -2px 0 #ff3b30!important}
.nm [data-foil='prism'] [class*="_bandName_"]{color:#ffd0c0!important;text-shadow:0 0 6px #ff2a1a,0 1px 0 #000!important}
.nm [data-foil='prism'] [class*="_glare_"]{background:linear-gradient(115deg,transparent 40%,rgba(255,80,40,.35) 48%,rgba(255,220,200,.35) 50%,rgba(255,80,40,.35) 52%,transparent 60%) 0 0/300% 100%!important}
.nm [data-foil='prism'] [class*="_wart_"]{display:none!important}
.nm [data-foil='prism'] [class*="_cutout_"]{z-index:2}
.nm [class*="_mark_"]{filter:grayscale(1) sepia(1) hue-rotate(-50deg) saturate(5) brightness(.85)!important}
.nmWinFire{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;z-index:0;pointer-events:none}
.nm [data-foil='prism'] [class*="_win_"]{background:linear-gradient(180deg,#0b0304,#1a0406 45%,#3a0609)!important}
.nmPaperFire{position:absolute;left:0;right:0;bottom:0;width:100%;height:100%;image-rendering:pixelated;pointer-events:none;z-index:0;mix-blend-mode:screen;border-radius:inherit}
.ptn{position:absolute;z-index:3;pointer-events:none;mix-blend-mode:color;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;background:linear-gradient(180deg,#ff3b2b,#c2121a 55%,#6a0008)}
.ember{position:absolute;width:4px;height:4px;border-radius:50%;background:#ffb14a;box-shadow:0 0 6px 2px rgba(255,80,20,.85);pointer-events:none;z-index:9;animation:rise 3.2s linear infinite;opacity:0}
@keyframes rise{0%{transform:translateY(0) scale(1);opacity:0}15%{opacity:1}80%{opacity:.8}100%{transform:translateY(-150px) translateX(10px) scale(.3);opacity:0}}
.pn img{filter:grayscale(1) brightness(1.05) contrast(1.2)}
.frame.pn{box-shadow:0 0 0 3px #2a0b0e,0 0 0 5px #d32020,0 0 14px rgba(255,40,20,.75)}
.tok.pn{box-shadow:0 0 0 3px #e2683c,0 0 0 5px #d32020,0 0 10px rgba(255,40,20,.7)}
.pn::after{content:'';position:absolute;inset:0;pointer-events:none;background:radial-gradient(80% 60% at 50% 110%,rgba(255,60,20,.45),transparent 70%);animation:nmPulse 3.4s ease-in-out infinite alternate}
/* ── Devices ── */
.devs{display:flex;gap:40px;align-items:flex-end}
.devs [data-device='golden']{position:relative;overflow:hidden}
.devs [data-device='golden']::after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 38%,rgba(255,250,220,.8) 48%,transparent 58%) 0 0/300% 100%;animation:gl 2.6s ease-in-out infinite;mix-blend-mode:screen;pointer-events:none;border-radius:inherit}
.devs [data-device='nightmare']{position:relative;box-shadow:0 0 18px rgba(255,40,20,.55)}
.devs [data-device='nightmare']{animation:nmPulse 3.4s ease-in-out infinite alternate}
.nm [class*="_ribbon_"]{background:linear-gradient(90deg,#3a0609,#c4121a)!important;color:#ffd0c0!important}
.nm [class*="_medal_"]{filter:grayscale(1) sepia(1) hue-rotate(-50deg) saturate(6) brightness(.75) contrast(1.2)!important}
.nm [class*="_spark"]{filter:sepia(1) hue-rotate(-40deg) saturate(8) brightness(.9)!important}
.lock{display:inline-flex;align-items:center;gap:6px;margin-top:6px;font:700 11px var(--font-lcd);letter-spacing:.12em;color:#f3d98a;text-transform:uppercase}
`;
const SPARKS = [[34, 60, 0], [250, 120, 0.7], [60, 330, 1.3], [230, 395, 1.9], [150, 30, 1.0]];
const EMBERS = [[40, 420, 0], [90, 440, 0.8], [150, 430, 1.6], [210, 445, 0.4], [260, 425, 2.2], [120, 400, 2.8], [240, 380, 1.2]];
const GOLDEN = { id: 'golden', name: 'Golden', shell: ['#fff1b0', '#e9b84a', '#c9952a', '#e9b84a', '#8a5a10'], edge: 'rgba(90, 60, 0, 0.45)', brand: '#fff1b0', cap: ['#fff6cf', '#e9b84a', '#9a7428'], button: '#5a3d0e' } as unknown as DeviceColor;
const NIGHTMARE = { id: 'nightmare', name: 'Nightmare', shell: ['#3a0c10', '#140609', '#2c0a0e', '#0b0405', '#3a0c10'], edge: 'rgba(0, 0, 0, 0.55)', brand: '#ff3b30', cap: ['#ff8a5a', '#c4121a', '#4a0606'], button: '#c4121a' } as unknown as DeviceColor;


// Red fire: each cell takes the heat of the cell below it, less a random bit, drifting sideways.
const FIRE_PAL = ['rgba(0,0,0,0)', '#1a0406', '#2a0508', '#3c070a', '#52090c', '#6a0b0e', '#820e10', '#9a1212', '#b11714', '#c41d15', '#d42816', '#e03617', '#ea4718', '#f25a1a', '#f76f1f', '#fb8526', '#fd9a30'];
function useFire(ref: React.RefObject<HTMLCanvasElement | null>, w: number, h: number, alpha: number, top: number) {
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d')!;
    const heat = new Uint8Array(w * h);
    const max = FIRE_PAL.length - 1;
    for (let x = 0; x < w; x++) heat[(h - 1) * w + x] = top;
    let raf = 0;
    let last = 0;
    const img = c.createImageData(w, h);
    const rgb = FIRE_PAL.map((p) => {
      if (p.startsWith('rgba')) return [0, 0, 0, 0];
      return [parseInt(p.slice(1, 3), 16), parseInt(p.slice(3, 5), 16), parseInt(p.slice(5, 7), 16), 255];
    });
    const step = (t: number) => {
      raf = requestAnimationFrame(step);
      if (t - last < 55) return;
      last = t;
      for (let x = 0; x < w; x++) heat[(h - 1) * w + x] = Math.max(0, top - (Math.random() < 0.15 ? 3 : 0));
      for (let y = 1; y < h; y++)
        for (let x = 0; x < w; x++) {
          const src = y * w + x;
          const r = (Math.random() * 3) | 0;
          const dst = src - w - r + 1;
          if (dst >= 0) heat[dst] = Math.max(0, heat[src]! - (r & 1));
        }
      for (let i = 0; i < w * h; i++) {
        const v = Math.min(max, heat[i]!);
        const p = rgb[v]!;
        img.data[i * 4] = p[0]!;
        img.data[i * 4 + 1] = p[1]!;
        img.data[i * 4 + 2] = p[2]!;
        img.data[i * 4 + 3] = v === 0 ? 0 : Math.round(p[3]! * alpha);
      }
      c.putImageData(img, 0, 0);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ref, w, h, alpha, top]);
}
function NmFire() {
  const paper = useRef<HTMLCanvasElement>(null);
  useFire(paper, 60, 90, 0.5, 14);
  useEffect(() => {
    const t = setTimeout(() => {
      const host = document.querySelector<HTMLElement>('.nm [class*="_paper_"]');
      if (host && paper.current) host.insertBefore(paper.current, host.firstChild);
    }, 600);
    return () => clearTimeout(t);
  }, []);
  return <canvas ref={paper} className="nmPaperFire" />;
}
function NmWindowFire() {
  const win = useRef<HTMLCanvasElement>(null);
  useFire(win, 64, 44, 0.9, 10);
  useEffect(() => {
    const t = setTimeout(() => {
      const host = document.querySelector<HTMLElement>('.nm [class*="_win_"]');
      if (host && win.current) host.appendChild(win.current);
    }, 600);
    return () => clearTimeout(t);
  }, []);
  return <canvas ref={win} className="nmWinFire" />;
}

function tintOver(img: HTMLImageElement, cover: boolean, classes: string[]) {
  const host = img.parentElement!;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  for (const cls of classes) {
    const o = document.createElement('span');
    o.className = cls;
    const m = `url("${img.currentSrc || img.src}")`;
    o.style.webkitMaskImage = m;
    o.style.maskImage = m;
    const size = cover ? 'cover' : '100% 100%';
    o.style.webkitMaskSize = size;
    o.style.maskSize = size;
    o.style.maskPosition = 'center';
    o.style.webkitMaskPosition = 'center';
    o.style.left = `${img.offsetLeft - (cover ? 0 : img.offsetWidth / 2)}px`;
    o.style.top = `${img.offsetTop}px`;
    o.style.width = `${img.offsetWidth}px`;
    o.style.height = `${img.offsetHeight}px`;
    host.appendChild(o);
  }
}

export function ZzUnlocks() {
  useEffect(() => {
    const t = setTimeout(() => {
      document.querySelectorAll<HTMLImageElement>('.v2 [data-foil="prism"] img[class*="_cutout_"]').forEach((i) => tintOver(i, false, ['pt', 'pt2']));
      document.querySelectorAll<HTMLImageElement>('.pp img').forEach((i) => tintOver(i, true, ['pt', 'pt2']));
      document.querySelectorAll<HTMLImageElement>('.nm [data-foil="prism"] img[class*="_cutout_"]').forEach((i) => tintOver(i, false, ['ptn']));
      document.querySelectorAll<HTMLImageElement>('.pn img').forEach((i) => tintOver(i, true, ['ptn']));
      document.querySelectorAll<HTMLElement>('.nm *').forEach((el) => {
        if (el.children.length === 0 && el.textContent === 'PRISMATIC') el.textContent = 'NIGHTMARE';
        if (el.children.length === 0 && el.textContent && / · PRISM$/.test(el.textContent)) el.textContent = el.textContent.replace(/PRISM$/, 'NIGHTMARE');
      });
    }, 900);
    return () => clearTimeout(t);
  }, []);
  const id = new URLSearchParams(location.hash.split('?')[1] ?? '').get('hiker') ?? 'duke';
  const devs: [DeviceColor, string, string][] = [
    [DEVICE_COLORS.find((d) => d.id === 'trailGreen')!, 'Trail Green', 'everyone has it'],
    [DEVICE_COLORS.find((d) => d.id === 'prismatic')!, 'Prismatic', 'unlock: every minigame'],
    [GOLDEN, 'Golden (new)', 'unlock: no minigame failed'],
    [NIGHTMARE, 'Nightmare (new)', 'unlock: 20 Tier V wins'],
  ];
  return (
    <div className="zzc">
      <style>{CSS}</style>
      <div className="row">
        {(['gold', 'prism2', 'nm'] as const).map((f) => (
          <div key={f} className={`col ${f === 'prism2' ? 'v2' : f === 'nm' ? 'nm' : ''}`}>
            <b>{f === 'gold' ? 'Golden' : f === 'prism2' ? 'Prismatic' : 'Nightmare (new)'}</b>
            <div className="cardBox">
              <HikerCard hikerId={id} foil={f === 'gold' ? 'gold' : 'prism'} side="front" />
              {f === 'prism2' && SPARKS.map(([x, y, d], i) => (
                <span key={i} className="spark" style={{ left: x, top: y, animationDelay: `${d}s` }} />
              ))}
              {f === 'nm' && <NmFire />}
              {f === 'nm' && <NmWindowFire />}
              {f === 'nm' && EMBERS.map(([x, y, d], i) => (
                <span key={i} className="ember" style={{ left: x, top: y, animationDelay: `${d}s` }} />
              ))}
            </div>
            <span className="lock">{f === 'gold' ? '🔒 a P with them in the party' : f === 'prism2' ? '🔒 all 3 repeats collected' : '🔒 summit Black Diamond with them'}</span>
          </div>
        ))}
      </div>
      <div className="row" style={{ marginTop: 30 }}>
        {[['pg', 'Golden'], ['pp', 'Prismatic'], ['pn', 'Nightmare']].map(([c, n]) => (
          <div key={n} className="col">
            <b>{n} in the game</b>
            <div className="ports">
              <HikerPortrait hikerId={id} view="face" className={`frame ${c}`} />
              <HikerPortrait hikerId={id} view="face" className={`tok ${c}`} />
            </div>
            <small>party frame · map token</small>
          </div>
        ))}
      </div>
      <div className="row" style={{ marginTop: 30 }}>
        <div className="col" style={{ alignItems: 'flex-start' }}>
          <b>TrailMate colors</b>
          <div className="devs">
            {devs.map(([d, n, s]) => (
              <div key={n} className="col">
                <DeviceSwatch device={d} height={150} />
                <small>{n}</small>
                <span className="lock">{s}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
