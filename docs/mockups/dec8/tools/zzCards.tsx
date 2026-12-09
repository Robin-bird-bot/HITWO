// Throwaway mock route (spec 56, Part C): the Prismatic card, cooler; gold and prismatic portraits in the game.
import { useEffect } from 'react';
import { HikerCard } from './ui/hikers/HikerCard';
import { HikerPortrait } from './ui/hikers/HikerPortrait';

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
`;
const SPARKS = [[34, 60, 0], [250, 120, 0.7], [60, 330, 1.3], [230, 395, 1.9], [150, 30, 1.0]];

function tintOver(img: HTMLImageElement, cover: boolean) {
  const host = img.parentElement!;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  for (const cls of ['pt', 'pt2']) {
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

export function ZzCards() {
  useEffect(() => {
    const t = setTimeout(() => {
      document.querySelectorAll<HTMLImageElement>('.v2 [data-foil="prism"] img[class*="_cutout_"]').forEach((i) => tintOver(i, false));
      document.querySelectorAll<HTMLImageElement>('.pp img').forEach((i) => tintOver(i, true));
    }, 900);
    return () => clearTimeout(t);
  }, []);
  const id = new URLSearchParams(location.hash.split('?')[1] ?? '').get('hiker') ?? 'duke';
  return (
    <div className="zzc">
      <style>{CSS}</style>
      <div className="row">
        {(['gold', 'prism', 'prism2'] as const).map((f) => (
          <div key={f} className={`col ${f === 'prism2' ? 'v2' : ''}`}>
            <b>{f === 'gold' ? 'Golden (as now)' : f === 'prism' ? 'Prismatic (as now)' : 'Prismatic (new)'}</b>
            <div className="cardBox">
              <HikerCard hikerId={id} foil={f === 'gold' ? 'gold' : 'prism'} side="front" />
              {f === 'prism2' && SPARKS.map(([x, y, d], i) => (
                <span key={i} className="spark" style={{ left: x, top: y, animationDelay: `${d}s` }} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="row" style={{ marginTop: 34 }}>
        {[['', 'STANDARD'], ['pg', 'GOLDEN'], ['pp', 'PRISMATIC']].map(([c, n]) => (
          <div key={n} className="col">
            <b>{n[0] + n.slice(1).toLowerCase()} in the game</b>
            <div className="ports">
              <HikerPortrait hikerId={id} view="face" className={`frame ${c}`} />
              <HikerPortrait hikerId={id} view="face" className={`tok ${c}`} />
            </div>
            <small>party frame · map token</small>
          </div>
        ))}
      </div>
    </div>
  );
}
