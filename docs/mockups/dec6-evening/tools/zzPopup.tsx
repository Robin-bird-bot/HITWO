/* Temporary mock-up (not for the repo): the Merchant's pop-up tent and the Trader's tarp. */
import type { ReactNode } from 'react';
import { asset } from './config/assets';

const CSS = `
.pu-dim { position:absolute; inset:0; background:rgba(14,16,14,.58); backdrop-filter: blur(3px); z-index:500; }
.pu-win { position:absolute; left:150px; top:110px; width:1300px; height:780px; border-radius:16px; overflow:hidden;
  box-shadow: 0 24px 60px rgba(0,0,0,.6), 0 0 0 4px #3a2112, 0 0 0 7px #8a5a34; background:#2a1d14; }
.pu-scene { position:absolute; left:0; top:0; width:1300px; height:520px; overflow:hidden; }
.pu-sky { position:absolute; inset:0; background: linear-gradient(#9fc6c2 0%, #cfe0cf 55%, #e9e2c8 100%); }
.pu-ground { position:absolute; left:0; right:0; bottom:0; height:70px; background: linear-gradient(#7c8f4e, #5f7240); }
.pu-close { position:absolute; right:18px; top:16px; width:46px; height:46px; border-radius:10px; background:#3a2112; color:#f3e2c0;
  font: 400 22px var(--font-pixel); display:flex; align-items:center; justify-content:center; box-shadow: inset 0 0 0 2.5px #8a5a34; z-index:5; }
.pu-wall { position:absolute; left:96px; right:96px; top:70px; bottom:58px; background:
  repeating-linear-gradient(90deg, rgba(120,90,50,.10) 0 2px, transparent 2px 150px), linear-gradient(#efe3c6, #dccaa2); }
.pu-wall::after { content:''; position:absolute; inset:0; background: radial-gradient(ellipse at 50% 0%, rgba(255,240,200,.45), transparent 60%); }
.pu-pole { position:absolute; top:46px; bottom:40px; width:20px; background: linear-gradient(90deg,#5e3820,#8a5a34 45%,#6e4626); border-radius:4px; box-shadow: 0 0 0 2px #3a2112; }
.pu-awning { position:absolute; left:70px; right:70px; top:34px; height:66px; }
.pu-awning .stripes { position:absolute; inset:0 0 18px 0; border-radius:6px 6px 0 0; box-shadow: 0 0 0 3px #3a2112; }
.pu-awning .scallops { position:absolute; left:0; right:0; bottom:0; height:22px; }
.pu-rope { position:absolute; height:3px; background:#d8c7a0; transform-origin:0 50%; box-shadow:0 1px 0 rgba(0,0,0,.25); }
.pu-sign { position:absolute; padding: 12px 26px 12px; border-radius:6px; text-align:center;
  background: linear-gradient(#9a6a3e, #7a4e2c); box-shadow: inset 0 0 0 3px #b98a58, 0 0 0 3px #3a2112, 0 8px 14px rgba(0,0,0,.35); color:#f7ecd4; }
.pu-sign b { display:block; font: 400 32px 'Alfa Slab One', serif; letter-spacing:1px; text-shadow: 0 3px 0 #3a2112; }
.pu-sign small { display:block; margin-top:4px; font: 600 14px 'Pixelify Sans', monospace; letter-spacing:2px; color:#f4cf72; }
.pu-sign .nail { position:absolute; top:7px; width:7px; height:7px; border-radius:50%; background:#3a2112; box-shadow: inset 1px 1px 0 #c9a26a; }
.pu-bubble { position:absolute; background:#fbf5e6; border-radius:12px; padding:14px 18px 16px; box-shadow: 0 0 0 3px #2b2520, 0 8px 18px rgba(0,0,0,.3); }
.pu-bubble i { display:block; font: 400 12px var(--font-pixel); letter-spacing:2px; color:#a0453a; font-style:normal; }
.pu-bubble p { margin:6px 0 0; font: 400 17px var(--font-pixel); color:#2b2520; line-height:1.35; }
.pu-bubble::after { content:''; position:absolute; right:-16px; top:34px; border:9px solid transparent; border-left:10px solid #2b2520; }
.pu-days { position:absolute; padding:8px 12px 9px; background:#fbf3dc; color:#2b2520; border-radius:4px; transform: rotate(4deg);
  box-shadow: 0 0 0 2px #6e4626, 0 6px 10px rgba(0,0,0,.3); text-align:center; }
.pu-days b { display:block; font: 400 17px var(--font-pixel); letter-spacing:1px; }
.pu-days small { display:block; font: 600 11px 'Pixelify Sans', monospace; letter-spacing:1px; color:#7a5230; margin-top:2px; }
.pu-days::before { content:''; position:absolute; left:50%; top:-7px; width:10px; height:10px; margin-left:-5px; border-radius:50%; background:#c8403a; box-shadow: 0 0 0 2px #6e1d18; }
.pu-keeper { position:absolute; bottom:52px; object-fit:contain; object-position: bottom; filter: drop-shadow(0 6px 10px rgba(0,0,0,.35)); }
.pu-table { position:absolute; left:0; right:0; top:470px; height:300px; }
.pu-top { position:absolute; left:60px; right:60px; top:0; height:26px; border-radius:5px; background: linear-gradient(#d3a46c, #b07a4a 60%, #8a5a34);
  box-shadow: 0 0 0 3px #3a2112, 0 6px 0 #5e3820; }
.pu-cloth { position:absolute; left:74px; right:74px; top:28px; height:178px; clip-path: polygon(0 0,100% 0,100% 92%,96% 100%,92% 92%,88% 100%,84% 92%,80% 100%,76% 92%,72% 100%,68% 92%,64% 100%,60% 92%,56% 100%,52% 92%,48% 100%,44% 92%,40% 100%,36% 92%,32% 100%,28% 92%,24% 100%,20% 92%,16% 100%,12% 92%,8% 100%,4% 92%,0 100%); }
.pu-leg { position:absolute; top:26px; width:12px; height:200px; background:#4a2e14; }
.pu-bp { display:inline-flex; flex-direction:column; align-items:center; justify-content:center; width:82px !important; height:90px !important; border-radius:6px; margin-bottom:6px;
  background: #2f6fae; background-image: linear-gradient(rgba(255,255,255,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.18) 1px, transparent 1px); background-size: 12px 12px;
  box-shadow: 0 0 0 3px #e9f0f7, 0 0 0 5px #1d4a78, 0 6px 8px rgba(0,0,0,.3); color:#f2f7fb; font: 400 11px var(--font-pixel); letter-spacing:1px; gap:6px; }
.pu-floor { position:absolute; left:0; right:0; top:200px; bottom:0; background: linear-gradient(#5f7240, #4b5c33); }
.pu-good { position:absolute; top:-118px; width:200px; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:flex-end; }
.pu-good > img, .pu-good > .pu-bp, .pu-good > .pu-tin { height:112px; }
.pu-good img { height:112px; width:150px; object-fit:contain; object-position:bottom; filter: drop-shadow(0 5px 3px rgba(0,0,0,.35)); }
.pu-tag { position:relative; margin: 52px auto 0; width:178px; padding:9px 11px 9px; background:#f6eacc; border-radius:5px; text-align:left;
  box-shadow: 0 0 0 2px #6e4626, 0 6px 10px rgba(0,0,0,.35); color:#2b2520; }
.pu-tag::before { content:''; position:absolute; left:50%; top:-44px; width:2px; height:44px; background:#5e3820; }
.pu-tag::after { content:''; position:absolute; left:50%; top:-5px; margin-left:-4px; width:9px; height:9px; border-radius:50%; background:#f6eacc; box-shadow: 0 0 0 2px #5e3820; }
.pu-tag .k { font: 600 10px 'Pixelify Sans', monospace; letter-spacing:1px; color:#7a5230; text-transform:uppercase; }
.pu-tag .n { font: 400 16px var(--font-pixel); margin-top:3px; }
.pu-tag .q { font: 400 13px var(--font-pixel); color:#7a4a2a; letter-spacing:2px; margin-top:3px; }
.pu-tag .p { position:absolute; right:10px; bottom:8px; font: 400 16px var(--font-pixel); color:#2b2520; display:flex; gap:4px; align-items:center; }
.pu-tier { position:absolute; right:-8px; top:-12px; padding:3px 7px 4px; border-radius:4px; background:#e9b44c; color:#2b2520; font: 400 11px var(--font-pixel); letter-spacing:1px;
  box-shadow: 0 0 0 2px #6e4626; transform: rotate(5deg); }
.pu-tier[data-above] { background: linear-gradient(#f4cf72,#e0a23a); }
.pu-tin { position:absolute; width:150px; text-align:center; }
.pu-tin .can { margin:0 auto; width:96px; height:106px; border-radius:10px/14px; background: linear-gradient(90deg,#7d8a90,#c9d2d6 35%,#8e9aa0 70%,#6a767c);
  box-shadow: 0 0 0 3px #2b2520, inset 0 10px 0 rgba(0,0,0,.15); position:relative; }
.pu-tin .can::before { content:''; position:absolute; left:10px; right:10px; top:34px; height:46px; background:#e9b44c; box-shadow: 0 0 0 2px #2b2520; }
.pu-tin .can::after { content:'CAPS'; position:absolute; left:0; right:0; top:46px; font: 400 16px var(--font-pixel); color:#2b2520; letter-spacing:2px; }
.pu-tin .caps { position:absolute; left:14px; right:14px; top:-12px; height:20px; display:flex; justify-content:center; gap:2px; }
.pu-tin .caps span { width:20px; height:20px; border-radius:50%; background: radial-gradient(circle at 40% 35%, #d98a52, #8a4a24); box-shadow: 0 0 0 1.5px #3a2112; }
.pu-tin b { display:block; margin-top:10px; font: 400 30px 'Edit Undo Dot', var(--font-pixel); color:#f3e2c0; }
.pu-tin small { display:block; font: 400 12px var(--font-pixel); letter-spacing:2px; color:#f3e2c0; }
.pu-foot { position:absolute; left:0; right:0; bottom:0; height:96px; background: linear-gradient(#3a2618, #2a1d14); border-top:3px solid #5e3820;
  display:flex; align-items:center; gap:22px; padding:0 34px; color:#f3e2c0; font: 400 16px var(--font-body); }
.pu-foot .chip { font: 400 13px var(--font-pixel); letter-spacing:1.5px; padding:9px 14px; border-radius:8px; background:#6e4626; box-shadow: inset 0 0 0 2.5px #3a2112; color:#f3e2c0; }
.pu-foot .chip[data-on] { background:#f6eacc; color:#2b2520; box-shadow: inset 0 0 0 2.5px #6e4626; }
.pu-lantern { position:absolute; width:34px; height:52px; }
.pu-lantern .glow { position:absolute; left:-60px; top:-40px; width:154px; height:154px; border-radius:50%; background: radial-gradient(circle, rgba(255,214,120,.55), transparent 65%); }
.pu-lantern .body { position:absolute; left:4px; top:10px; width:26px; height:34px; border-radius:6px; background: radial-gradient(circle at 50% 55%, #fff2b0, #f4b23c 70%); box-shadow: 0 0 0 3px #2b2520; }
.pu-lantern .cap { position:absolute; left:2px; top:2px; width:30px; height:10px; border-radius:4px 4px 2px 2px; background:#2b2520; }
.pu-crate { position:absolute; background: repeating-linear-gradient(0deg, #a87a4a 0 18px, #8a5a34 18px 21px); box-shadow: 0 0 0 3px #3a2112; border-radius:3px; }
.pu-tree { position:absolute; bottom:60px; }
/* The Trader's tarp */
.pu-tarp { position:absolute; left:110px; right:110px; top:40px; height:250px; clip-path: polygon(0 34%, 50% 0, 100% 34%, 100% 100%, 0 100%); }
.pu-blanket { position:absolute; left:90px; right:90px; top:0; height:300px; border-radius:10px;
  background: repeating-linear-gradient(90deg, #8e3b2e 0 34px, #c9803a 34px 46px, #3f6f62 46px 80px, #e8d6a8 80px 88px);
  box-shadow: 0 0 0 3px #3a2112, inset 0 0 0 10px rgba(0,0,0,.12); transform: perspective(900px) rotateX(18deg); transform-origin: 50% 0; }
.pu-trade { position:absolute; top:26px; width:330px; height:222px; border-radius:12px; background: rgba(246,234,204,.96);
  box-shadow: 0 0 0 3px #6e4626, 0 8px 16px rgba(0,0,0,.4); }
.pu-trade .hd { position:absolute; left:14px; top:10px; font: 400 13px var(--font-pixel); letter-spacing:1.5px; color:#7a5230; }
.pu-slot { position:absolute; top:38px; width:122px; height:122px; border-radius:10px; text-align:center; }
.pu-slot.give { left:14px; border:2.5px dashed #8a5a34; background: rgba(138,90,52,.08); }
.pu-slot.get { right:14px; background:#fffaf0; box-shadow: 0 0 0 2px #6e4626; }
.pu-slot img { margin-top:8px; height:62px; width:100px; object-fit:contain; }
.pu-slot .w { font: 400 13px var(--font-pixel); color:#2b2520; margin-top:4px; line-height:1.2; }
.pu-slot .s { font: 600 10px 'Pixelify Sans', monospace; color:#7a5230; letter-spacing:1px; }
.pu-slot .bigq { margin-top:16px; font: 400 44px 'Game Quotes', var(--font-pixel); color:#8a5a34; }
.pu-arrows { position:absolute; left:142px; top:76px; width:46px; height:46px; border-radius:50%; background:#2f7f70; color:#f7ecd4; display:flex; align-items:center; justify-content:center; box-shadow: 0 0 0 3px #f6eacc, 0 0 0 5px #245e54; }
.pu-trade .btn { position:absolute; left:14px; right:14px; bottom:12px; height:38px; border-radius:8px; background:#2f7f70; color:#f7ecd4; font: 400 14px var(--font-pixel); letter-spacing:1.5px;
  display:flex; align-items:center; justify-content:center; box-shadow: inset 0 0 0 2.5px #245e54; }
.pu-trade[data-done] { filter: saturate(.55) brightness(.92); }
.pu-trade[data-done] .btn { background:#b9ab8e; box-shadow: inset 0 0 0 2.5px #8a7a5e; color:#4a3e2c; }
.pu-stamp { position:absolute; left:50%; top:46%; translate:-50% -50%; rotate:-12deg; padding:6px 18px; border:4px solid #a0453a; color:#a0453a; border-radius:8px;
  font: 400 34px 'Alfa Slab One', serif; letter-spacing:3px; background: rgba(251,245,230,.85); }
.pu-chalk { position:absolute; width:250px; height:150px; border-radius:6px; background:#2c3a34; box-shadow: 0 0 0 7px #8a5a34, 0 0 0 10px #3a2112, 0 10px 16px rgba(0,0,0,.35);
  color:#eef0e6; text-align:center; padding-top:18px; }
.pu-chalk b { display:block; font: 400 24px 'Alfa Slab One', serif; letter-spacing:1px; }
.pu-chalk small { display:block; margin-top:8px; font: 400 15px var(--font-pixel); letter-spacing:1.5px; color:#cfe6c8; line-height:1.4; }
.pu-ph { position:absolute; bottom:52px; width:270px; height:330px; border-radius:140px 140px 10px 10px; background: linear-gradient(#5b4a3c, #3a2e24);
  box-shadow: 0 0 0 3px #2b2520; display:flex; align-items:center; justify-content:center; flex-direction:column; color:#e8d6a8; }
.pu-ph b { font: 400 64px 'Game Quotes', var(--font-pixel); }
.pu-ph small { font: 400 13px var(--font-pixel); letter-spacing:1.5px; margin-top:8px; text-align:center; line-height:1.4; }
`;

function Pines({ x, s = 1, c = '#3d5a3a' }: { x: number; s?: number; c?: string }) {
  return (
    <svg className="pu-tree" style={{ left: x }} width={120 * s} height={260 * s} viewBox="0 0 120 260">
      <rect x="54" y="200" width="12" height="60" fill="#4a3424" />
      <polygon points="60,0 112,120 8,120" fill={c} />
      <polygon points="60,50 118,180 2,180" fill={c} />
      <polygon points="60,100 120,230 0,230" fill={c} />
    </svg>
  );
}

function Scallops({ a, b }: { a: string; b: string }) {
  const n = 29;
  return (
    <svg className="scallops" width="100%" height="22" viewBox={`0 0 ${n * 40} 22`} preserveAspectRatio="none">
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${i * 40} 0 h40 v4 a20 18 0 0 1 -40 0 z`} fill={i % 2 ? b : a} stroke="#3a2112" strokeWidth="3" />
      ))}
    </svg>
  );
}

const Cap = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2b2520" strokeWidth="2.4"><path d="M5 14a7 7 0 0 1 14 0v2H5z" /><path d="M3 18h18" /></svg>
);

function Tag({ kind, name, q, price, tier, above }: { kind: string; name: string; q: number; price: number; tier: string; above?: boolean }) {
  return (
    <div className="pu-tag">
      <div className="k">{kind}</div>
      <div className="n">{name}</div>
      <div className="q">{'◆'.repeat(q)}{'◇'.repeat(5 - q)}</div>
      <div className="p"><Cap />{price}</div>
      <span className="pu-tier" {...(above ? { 'data-above': true } : {})}>{tier}{above ? ' ↑' : ''}</span>
    </div>
  );
}

const ITEM = (art: string) => asset(`items/${art}.png`);
const KEEPER = (p: string) => asset(`shopkeepers/${p}.png`);

function Frame({ children, foot }: { children: ReactNode; foot: ReactNode }) {
  return (
    <div className="pu-dim">
      <style>{CSS}</style>
      <div className="pu-win">
        {children}
        <div className="pu-foot">{foot}</div>
        <div className="pu-close">✕</div>
      </div>
    </div>
  );
}

export function MerchantMock() {
  const red = '#C8403A';
  const cream = '#F3E2C0';
  const goods = [
    { art: 'light-up-skechers', kind: 'Clothes · Feet', name: 'Light-Up Skechers', q: 4, price: 5, tier: 'TIER I' },
    { art: 'flannel', kind: 'Clothes · Body', name: 'Flannel', q: 3, price: 6, tier: 'TIER II', above: true },
    { art: 'heavy-jacket', kind: 'Clothes · Body', name: 'Heavy Jacket', q: 5, price: 9, tier: 'TIER II', above: true },
    { art: 'clothing-patch', kind: 'Blueprint · Tool', name: 'Clothing Patch', q: 3, price: 6, tier: 'LEARN IT' },
  ];
  return (
    <Frame
      foot={
        <>
          <span className="chip" data-on>ALL 4</span>
          <span className="chip">ITEMS 3</span>
          <span className="chip">BLUEPRINTS 1</span>
          <span style={{ marginLeft: 12 }}>Click a tag to buy. Anyone on this tile can shop here.</span>
        </>
      }
    >
      <div className="pu-scene">
        <div className="pu-sky" />
        <Pines x={-30} s={1.1} />
        <Pines x={1170} s={1.2} c="#34503a" />
        <Pines x={1060} s={0.8} c="#4a6a44" />
        <div className="pu-ground" />
        {/* guy ropes */}
        <div className="pu-rope" style={{ left: 104, top: 64, width: 130, rotate: '128deg' }} />
        <div className="pu-rope" style={{ left: 1196, top: 64, width: 130, rotate: '52deg' }} />
        <div className="pu-wall" />
        <div className="pu-pole" style={{ left: 96 }} />
        <div className="pu-pole" style={{ right: 96 }} />
        <div className="pu-awning">
          <div className="stripes" style={{ background: `repeating-linear-gradient(90deg, ${red} 0 40px, ${cream} 40px 80px)` }} />
          <Scallops a={red} b={cream} />
        </div>
        {/* the sign, hung from the awning */}
        <div className="pu-rope" style={{ left: 330, top: 104, width: 28, rotate: '90deg', background: '#5e3820' }} />
        <div className="pu-rope" style={{ left: 640, top: 104, width: 28, rotate: '90deg', background: '#5e3820' }} />
        <div className="pu-sign" style={{ left: 300, top: 130, width: 380, rotate: '-1.5deg' }}>
          <span className="nail" style={{ left: 28 }} />
          <span className="nail" style={{ right: 28 }} />
          <b>FANCY FINN’S</b>
          <small>TRAIL POP-UP · FASHION</small>
        </div>
        <div className="pu-lantern" style={{ left: 128, top: 112 }}>
          <div className="glow" />
          <div className="cap" />
          <div className="body" />
        </div>
        <div className="pu-days" style={{ left: 150, top: 210 }}>
          <b>HERE THROUGH DAY 4</b>
          <small>THEN IT PACKS UP</small>
        </div>
        <div className="pu-bubble" style={{ left: 400, top: 262, width: 400 }}>
          <i>FINN</i>
          <p>A pop-up! Out here! *wiggle* Only the fanciest for the trail!</p>
        </div>
        <img className="pu-keeper" src={KEEPER('fancy-finn')} style={{ left: 820, width: 260, height: 390 }} alt="" />
      </div>
      <div className="pu-table">
        <div className="pu-floor" />
        <div className="pu-cloth" style={{ background: `linear-gradient(${cream} 0 78%, ${red} 78% 100%)` }} />
        <div className="pu-leg" style={{ left: 96 }} />
        <div className="pu-leg" style={{ right: 96 }} />
        <div className="pu-top" />
        {goods.map((g, i) => (
          <div key={g.name} className="pu-good" style={{ left: 150 + i * 206 }}>
            {g.tier === 'LEARN IT' ? (
              <span className="pu-bp">
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7l6-3 4 2 6-2v13l-6 2-4-2-6 3z" /><path d="M10 4v15M14 6v15" /></svg>
                BLUEPRINT
              </span>
            ) : (
              <img src={ITEM(g.art)} alt="" />
            )}
            <Tag kind={g.kind} name={g.name} q={g.q} price={g.price} tier={g.tier} {...(g.above ? { above: true } : {})} />
          </div>
        ))}
        <div className="pu-good" style={{ left: 1010, width: 180 }}>
          <div className="pu-tin" style={{ position: 'relative', margin: '0 auto', top: 0 }}>
            <div className="can"><div className="caps"><span /><span /><span /></div></div>
          </div>
          <div className="pu-tag" style={{ width: 130, textAlign: 'center', marginTop: 46 }}>
            <div className="k">PARTY CAPS</div>
            <div className="n" style={{ fontSize: 28, marginTop: 2 }}>23</div>
          </div>
        </div>
      </div>
    </Frame>
  );
}

export function TraderMock() {
  const tarp = '#3F7A6B';
  const trades = [
    { give: 'ANY 1 TOOL', giveS: 'FROM A BAG', get: 'medkit', name: 'Medkit', tier: 'TIER III', q: 4, done: false },
    { give: 'ANY 1 FOOD', giveS: 'FROM A BAG', get: 'backpack', name: 'Backpack', tier: 'TIER II', q: 3, done: true },
    { give: 'ANY 1 CLOTHES', giveS: 'BAG OR WORN', get: 'tent', name: 'Tent', tier: 'TIER II', q: 5, done: false },
  ];
  return (
    <Frame
      foot={
        <span>
          Pick a trade, then the item you’ll give. <b style={{ fontFamily: 'var(--font-pixel)', color: '#f4cf72', fontWeight: 400 }}>Each trade happens once.</b> No caps here.
        </span>
      }
    >
      <div className="pu-scene">
        <div className="pu-sky" style={{ background: 'linear-gradient(#b4cfc0, #dfe6cf 60%, #ece3c6)' }} />
        <Pines x={-40} s={1.3} c="#34503a" />
        <Pines x={1160} s={1.3} c="#34503a" />
        <Pines x={420} s={0.7} c="#5d7a52" />
        <Pines x={760} s={0.6} c="#6a855c" />
        <div className="pu-ground" style={{ height: 110 }} />
        {/* the tarp, tied tree to tree */}
        <div className="pu-rope" style={{ left: 40, top: 60, width: 1220 }} />
        <div className="pu-tarp" style={{ background: `linear-gradient(${tarp}, #2f6458)` }} />
        <div className="pu-tarp" style={{ background: 'repeating-linear-gradient(90deg, rgba(0,0,0,.10) 0 3px, transparent 3px 180px)' }} />
        <svg style={{ position: 'absolute', left: 110, top: 40 }} width={1080} height={250}>
          {[0, 1, 2, 3, 4].map((i) => (
            <circle key={i} cx={30 + i * 255} cy={i === 2 ? 14 : 92 - Math.abs(2 - i) * 6} r={6} fill="#d8c7a0" stroke="#3a2112" strokeWidth={2} />
          ))}
        </svg>
        <div className="pu-chalk" style={{ left: 150, top: 150, rotate: '-3deg' }}>
          <b>TRAVELING TRADER</b>
          <small>
            SWAPS ONLY · NO CAPS
            <br />3 TRADES TODAY
          </small>
        </div>
        <div className="pu-bubble" style={{ left: 460, top: 210, width: 360 }}>
          <i>THE TRADER</i>
          <p>Something of yours for something of mine. Fair’s fair.</p>
        </div>
        <div className="pu-ph" style={{ left: 900, width: 230, height: 290 }}>
          <b>?</b>
          <small>
            TRADER PORTRAIT
            <br />
            ART NEEDED
          </small>
        </div>
        <div className="pu-crate" style={{ left: 1150, top: 380, width: 84, height: 74 }} />
        <div className="pu-crate" style={{ left: 300, top: 380, width: 70, height: 58 }} />
      </div>
      <div className="pu-table" style={{ top: 418 }}>
        <div className="pu-blanket" />
        {trades.map((t, i) => (
          <div key={t.name} className="pu-trade" style={{ left: 130 + i * 360 }} {...(t.done ? { 'data-done': true } : {})}>
            <div className="hd">TRADE {i + 1}</div>
            <div className="pu-slot give">
              <div className="bigq">?</div>
              <div className="w">{t.give}</div>
              <div className="s">{t.giveS}</div>
            </div>
            <div className="pu-arrows">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M8 4 L4 8 L8 12 M4 8 H17" /><path d="M16 12 L20 16 L16 20 M20 16 H7" /></svg>
            </div>
            <div className="pu-slot get">
              <img src={ITEM(t.get)} alt="" />
              <div className="w">{t.name}</div>
              <div className="s">{t.tier}</div>
              <div className="s" style={{ fontFamily: 'var(--font-pixel)', fontSize: 12, letterSpacing: 2, color: '#7a4a2a' }}>{'◆'.repeat(t.q)}{'◇'.repeat(5 - t.q)}</div>
            </div>
            <div className="btn">{t.done ? 'MOM TRADED' : 'PICK WHAT TO GIVE'}</div>
            {t.done && <div className="pu-stamp">TRADED</div>}
          </div>
        ))}
      </div>
    </Frame>
  );
}
