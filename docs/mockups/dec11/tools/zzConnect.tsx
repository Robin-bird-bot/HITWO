/**
 * Throwaway mock-ups (Dec 11): Play Together, the multiplayer test.
 * #zz-connect?s=pick|host|join|joinerr|joining|lobby|lobby2|play|lost&hover=host
 */
import type { ReactNode } from 'react';
import { asset } from './config/assets';
import { hashParams } from './ui/app/useHash';
import { SelectBackground } from './ui/select/background/SelectBackground';

const CSS = `
.cn{position:fixed;inset:0;overflow:hidden;background:#0a110e;font-family:var(--font-pixel);color:#fff}
.cn-tint{position:absolute;inset:0;background:linear-gradient(90deg,rgba(6,12,10,.42),rgba(6,12,10,.18) 50%,rgba(6,12,10,.42))}
.cn-dim{position:absolute;inset:0;background:rgba(6,12,10,.5)}
.cn-foot{position:absolute;left:0;right:0;bottom:4.5vh;text-align:center;color:rgba(255,255,255,.62);letter-spacing:.14em;font-size:max(10px,1.5vh);text-shadow:0 2px 0 rgba(0,0,0,.45)}
.cn-top{position:absolute;left:0;right:0;top:4.2vh;display:flex;justify-content:center}
.cn-top span{font-size:max(11px,1.7vh);letter-spacing:.2em;color:rgba(255,255,255,.8);background:rgba(6,12,10,.6);border:2px solid rgba(255,255,255,.22);padding:1vh 1.4vw;border-radius:99px}
.cn-back{position:absolute;left:3vw;top:4vh;font-size:max(12px,1.9vh);letter-spacing:.12em;color:#fff;background:rgba(6,12,10,.55);border:2px solid rgba(255,255,255,.3);padding:1vh 1.2vw;border-radius:12px}
/* The halves */
.sp{position:absolute;inset:0;display:flex}
.sp-h{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.6vh}
.sp-h::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse 46% 52% at 50% 47%,rgba(255,255,255,.13),rgba(255,255,255,0) 70%);opacity:0}
.sp-h[data-hover]::before{opacity:1}
.sp-h[data-hover] .ic{transform:scale(1.07) translateY(-1vh)}
.sp[data-has-hover] .sp-h:not([data-hover]){opacity:.5}
.sp-h .ic{height:min(24vh,15vw);width:auto;max-width:36vw;filter:drop-shadow(0 8px 0 rgba(0,0,0,.4))}
.sp-h b{font-weight:normal;font-size:max(30px,8vh);letter-spacing:.06em;line-height:1;text-shadow:0 5px 0 rgba(0,0,0,.5)}
.sp-h span{font-size:max(10px,1.7vh);letter-spacing:.18em;color:rgba(255,255,255,.7);text-shadow:0 2px 0 rgba(0,0,0,.45)}
.sp-mid{position:absolute;left:50%;top:16%;bottom:16%;width:0;border-left:2px dashed rgba(255,255,255,.32)}
.sp-or{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max(34px,6vh);height:max(34px,6vh);border-radius:50%;background:rgba(6,12,10,.7);border:2px solid rgba(255,255,255,.4);display:flex;align-items:center;justify-content:center;font-size:max(12px,2vh);letter-spacing:.08em}
/* A dark glass panel in the middle */
.pn-c{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.pn{position:relative;width:min(70vw,860px);padding:5vh 4vw 4.4vh;background:rgba(6,12,10,.62);backdrop-filter:blur(12px) saturate(1.15);-webkit-backdrop-filter:blur(12px) saturate(1.15);border:2px solid rgba(255,255,255,.26);border-radius:28px;box-shadow:0 26px 56px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.14);text-align:center}
.pn small{display:block;font-size:max(11px,1.7vh);letter-spacing:.22em;color:rgba(255,255,255,.66)}
.pn h1{margin:1.2vh 0 0;font-weight:normal;font-size:max(26px,5.6vh);letter-spacing:.05em;line-height:1.05;text-shadow:0 4px 0 rgba(0,0,0,.45)}
.pn p{margin:2.4vh auto 0;max-width:40em;font-family:var(--font-body);font-size:max(14px,2.1vh);line-height:1.45;color:rgba(255,255,255,.86)}
.pn p b{font-family:var(--font-pixel);font-weight:normal;letter-spacing:.08em;color:#fff}
.code{display:flex;justify-content:center;gap:1.1vw;margin-top:3vh}
.code i{font-style:normal;display:flex;align-items:center;justify-content:center;min-width:max(46px,8.6vh);height:max(62px,11.5vh);padding:0 .4vw;font-size:max(40px,8vh);line-height:1;background:rgba(255,255,255,.08);border:2px solid rgba(255,255,255,.3);border-radius:14px;text-shadow:0 5px 0 rgba(0,0,0,.5)}
.code i.gap{min-width:max(14px,2.4vh);background:none;border:none}
.wait{display:flex;align-items:center;justify-content:center;gap:1vw;margin-top:3.4vh;font-size:max(13px,2.2vh);letter-spacing:.14em}
.wait svg{height:max(26px,4.6vh)}
.dots i{font-style:normal;animation:dt 1.2s steps(1) infinite}
.dots i:nth-child(2){animation-delay:.3s}.dots i:nth-child(3){animation-delay:.6s}
@keyframes dt{0%{opacity:.15}40%{opacity:1}}
.btns{display:flex;justify-content:center;gap:1.4vw;margin-top:4vh}
.bt{font-family:var(--font-pixel);font-size:max(15px,2.6vh);letter-spacing:.1em;color:#fff;background:transparent;border:2px solid rgba(255,255,255,.5);border-radius:14px;padding:1.5vh 2.4vw}
.bt.go{color:#2a2420;background:#e9b44c;border-color:#e9b44c;box-shadow:0 5px 0 #8a5f18;font-size:max(18px,3.2vh);padding:1.7vh 3.2vw}
.bt.off{opacity:.38;box-shadow:none}
.note{margin-top:2.6vh;font-size:max(10px,1.5vh);letter-spacing:.14em;color:rgba(255,255,255,.55)}
.field{display:flex;justify-content:center;margin-top:3.2vh}
.field div{display:flex;align-items:center;gap:.2vw;width:min(36vw,440px);height:max(60px,11vh);padding:0 1.6vw;font-size:max(36px,7vh);letter-spacing:.12em;background:rgba(255,255,255,.1);border:3px solid #fff;border-radius:16px;text-align:left;text-shadow:0 4px 0 rgba(0,0,0,.45)}
.field div em{font-style:normal;color:rgba(255,255,255,.3)}
.field .caret{display:inline-block;width:.09em;height:.9em;background:#fff;animation:dt 1s steps(1) infinite}
.err{display:flex;gap:.8vw;align-items:flex-start;justify-content:center;margin:2.4vh auto 0;max-width:36em;font-family:var(--font-body);font-size:max(14px,2.1vh);line-height:1.4;color:#ffd0c4;text-align:left}
.err b{flex:none;width:max(22px,3.4vh);height:max(22px,3.4vh);border-radius:50%;background:#e2553f;color:#fff;display:flex;align-items:center;justify-content:center;font-family:var(--font-pixel);font-weight:normal}
.field.bad div{border-color:#e2553f}
.spin{width:max(46px,8vh);height:max(46px,8vh);margin:3.6vh auto 0;border-radius:50%;border:5px solid rgba(255,255,255,.2);border-top-color:#fff;animation:sp .9s linear infinite}
@keyframes sp{to{transform:rotate(360deg)}}
/* The lobby */
.pl{display:flex;justify-content:center;gap:2vw;margin-top:3.4vh}
.pc{width:min(28vw,340px);background:rgba(255,255,255,.06);border:2px solid rgba(255,255,255,.2);border-radius:18px;overflow:hidden;text-align:left}
.pc .rb{display:flex;justify-content:space-between;align-items:center;height:max(26px,4.2vh);padding:0 1.2vw;font-size:max(13px,2.2vh);letter-spacing:.08em;text-shadow:1px 1px 0 rgba(0,0,0,.35)}
.pc .bd{display:flex;gap:1.1vw;align-items:center;padding:2vh 1.2vw 2.2vh}
.pc img{width:max(56px,9.5vh);height:max(56px,9.5vh);border-radius:50%;object-fit:cover;border:3px solid #fff;background:#d9c9a8}
.pc .nm{font-size:max(22px,4.4vh);line-height:1;text-shadow:0 3px 0 rgba(0,0,0,.45)}
.pc .wh{margin-top:.9vh;font-size:max(10px,1.5vh);letter-spacing:.14em;color:rgba(255,255,255,.65)}
.pc.empty{border-style:dashed;display:flex;align-items:center;justify-content:center;min-height:15vh;color:rgba(255,255,255,.55);font-size:max(12px,1.9vh);letter-spacing:.14em}
.link{display:inline-flex;align-items:center;gap:.8vw;margin-top:3vh;padding:1vh 1.4vw;border-radius:99px;background:rgba(87,196,120,.16);border:2px solid rgba(120,220,150,.5);font-size:max(11px,1.8vh);letter-spacing:.14em}
.bars{display:inline-flex;align-items:flex-end;gap:3px;height:max(14px,2.2vh)}
.bars i{width:4px;background:#8fe3a8;border-radius:1px}
/* The test: Dodge with no enemies */
.gb{position:fixed;inset:0;background:#bcc99a;font-family:var(--font-pixel)}
.gb-hud{position:absolute;left:20px;right:20px;top:20px;display:flex;gap:40px}
.gb-hud div{height:54px;background:#1d2a1a;border-radius:4px;box-shadow:0 5px 0 #33402a;color:#d6e0b4;display:flex;align-items:center;justify-content:center;font-size:16px;letter-spacing:.12em;gap:12px}
.gb-box{position:absolute;left:50%;top:140px;width:640px;height:560px;transform:translateX(-50%);background:#1d2a1a;border:4px solid #d6e0b4}
.gb-p{position:absolute;width:40px;height:48px;-webkit-mask:url(${asset('minigames/dodge/person.png')}) center/100% 100% no-repeat;mask:url(${asset('minigames/dodge/person.png')}) center/100% 100% no-repeat;image-rendering:pixelated}
.gb-tag{position:absolute;transform:translateX(-50%);font-size:14px;letter-spacing:.1em;padding:4px 8px;border-radius:4px;white-space:nowrap}
.gb-foot{position:absolute;left:0;right:0;bottom:26px;text-align:center;color:#1d2a1a;font-size:16px;letter-spacing:.14em}
.gb-trail i{position:absolute;width:8px;height:8px;border-radius:2px}
`;

/* Pixel icons, painted from shapes on a grid (like How are you playing?'s). */
type Grid = string[][];
const grid = (w: number, h: number): Grid => Array.from({ length: h }, () => Array<string>(w).fill(' '));
const put = (g: Grid, x: number, y: number, c: string) => {
  if (g[y] && x >= 0 && x < g[y]!.length) g[y]![x] = c;
};
const fill = (g: Grid, x0: number, y0: number, x1: number, y1: number, c: string) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, c);
};
const disc = (g: Grid, cx: number, cy: number, r: number, c: string) => {
  for (let y = cy - r - 1; y <= cy + r + 1; y++)
    for (let x = cx - r - 1; x <= cx + r + 1; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * 0.6) put(g, x, y, c);
};
const line = (g: Grid, x0: number, y0: number, x1: number, y1: number, c: string) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) put(g, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
};

/** A tent with a flag, and a small fire beside it: hosting is setting up camp. */
function paintTent(): string[] {
  const g = grid(60, 30);
  // The tent: an outlined triangle, faint inside, with a dark door.
  for (let y = 6; y <= 27; y++) {
    const half = Math.round((y - 6) * 0.95);
    for (let x = 24 - half; x <= 24 + half; x++) put(g, x, y, 'g');
    put(g, 24 - half, y, '#');
    put(g, 24 - half + 1, y, '#');
    put(g, 24 + half, y, '#');
    put(g, 24 + half - 1, y, '#');
  }
  fill(g, 2, 27, 46, 28, '#'); // the ground line under it
  for (let y = 16; y <= 26; y++) {
    const half = Math.round((y - 16) * 0.5);
    for (let x = 24 - half; x <= 24 + half; x++) put(g, x, y, 'd');
  }
  fill(g, 24, 0, 24, 6, '#'); // the pole
  fill(g, 25, 0, 30, 3, 'm'); // the flag
  // The fire: logs and a flame.
  line(g, 47, 28, 56, 25, '#');
  line(g, 47, 25, 56, 28, '#');
  disc(g, 51, 22, 2, 'm');
  fill(g, 51, 17, 51, 21, 'm');
  fill(g, 50, 19, 52, 23, 'm');
  put(g, 53, 18, 'm');
  put(g, 49, 20, 'm');
  return g.map((r) => r.join(''));
}

/** A hiker with a pack and a stick, walking toward an arrow: joining is hiking over. */
function paintHiker(): string[] {
  const g = grid(60, 30);
  disc(g, 20, 4, 3, '#'); // the head
  fill(g, 15, 1, 25, 1, '#'); // the hat brim
  fill(g, 18, 0, 22, 0, '#');
  fill(g, 17, 8, 23, 17, '#'); // the body
  fill(g, 11, 8, 16, 18, 'm'); // the pack
  fill(g, 11, 8, 16, 8, '#');
  fill(g, 11, 18, 16, 18, '#');
  fill(g, 11, 8, 11, 18, '#');
  // Legs in a stride.
  line(g, 18, 18, 14, 28, '#');
  line(g, 19, 18, 15, 28, '#');
  line(g, 22, 18, 26, 28, '#');
  line(g, 23, 18, 27, 28, '#');
  fill(g, 12, 28, 15, 28, '#');
  fill(g, 26, 28, 29, 28, '#');
  // An arm and the stick.
  line(g, 23, 10, 28, 14, '#');
  line(g, 29, 8, 31, 28, 'm');
  // The arrow, ahead.
  fill(g, 38, 13, 52, 16, 'g');
  for (let i = 0; i <= 7; i++) fill(g, 52 + i, 8 + i, 52 + i, 21 - i, 'g');
  fill(g, 38, 13, 52, 13, '#');
  fill(g, 38, 16, 52, 16, '#');
  fill(g, 38, 13, 38, 16, '#');
  for (let i = 0; i <= 7; i++) {
    put(g, 52 + i, 8 + i, '#');
    put(g, 52 + i, 21 - i, '#');
  }
  fill(g, 52, 8, 52, 13, '#');
  fill(g, 52, 16, 52, 21, '#');
  return g.map((r) => r.join(''));
}

const PIX_COL: Record<string, string> = { '#': '#ffffff', m: 'rgba(255,255,255,.88)', g: 'rgba(255,255,255,.16)', d: 'rgba(6,12,10,.55)' };

function PixelIcon({ rows, className }: { rows: readonly string[]; className?: string }) {
  const w = Math.max(...rows.map((r) => r.length));
  const cells: ReactNode[] = [];
  rows.forEach((r, y) =>
    [...r].forEach((ch, x) => {
      const c = PIX_COL[ch];
      if (c) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={c} />);
    }),
  );
  return (
    <svg className={className} viewBox={`-1 -1 ${w + 2} ${rows.length + 2}`} shapeRendering="crispEdges">
      {cells}
    </svg>
  );
}

const TENT = paintTent();
const HIKER = paintHiker();

/** A small walking hiker for WAITING, two frames. */
function Walker() {
  return <PixelIcon rows={HIKER.map((r) => r.slice(10, 34))} />;
}

function Code({ text }: { text: string }) {
  return (
    <div className="code">
      {[...text].map((ch, i) => (ch === ' ' ? <i key={i} className="gap" /> : <i key={i}>{ch}</i>))}
    </div>
  );
}

function Player({ n, name, pic, color, who }: { n: number; name: string; pic: string; color: string; who: string }) {
  return (
    <div className="pc">
      <div className="rb" style={{ background: color }}>
        <span>PLAYER {n}</span>
        <span>P{n}</span>
      </div>
      <div className="bd">
        <img src={asset(`portraits/${pic}.png`)} alt="" />
        <div>
          <div className="nm">{name}</div>
          <div className="wh">{who}</div>
        </div>
      </div>
    </div>
  );
}

const Signal = () => (
  <span className="bars">
    {[5, 9, 13, 17].map((h) => (
      <i key={h} style={{ height: h }} />
    ))}
  </span>
);

export function ZzConnect() {
  const p = hashParams(window.location.hash);
  const s = p.get('s') ?? 'pick';
  const hover = p.get('hover');
  if (s === 'play' || s === 'lost')
    return (
      <div className="gb">
        <style>{CSS}</style>
        <div className="gb-hud">
          <div style={{ width: 340 }}>PLAY TOGETHER TEST</div>
          <div style={{ flex: 1 }}>
            <Signal /> DIRECT ON YOUR WI-FI · 9 MS
          </div>
          <div style={{ width: 210 }}>YOU: P1 · HOST</div>
        </div>
        <div className="gb-box">
          {/* The other player's hiker: a little see-through, with their name over it. */}
          <span className="gb-tag" style={{ left: 410, top: 240, background: 'rgba(74,143,212,.55)', color: '#e8f2ff' }}>
            MOM
          </span>
          <span className="gb-p" style={{ left: 390, top: 272, background: '#4A8FD4', opacity: 0.55 }} />
          <span className="gb-tag" style={{ left: 196, top: 330, background: '#E2683C', color: '#fff' }}>
            YOU
          </span>
          <span className="gb-p" style={{ left: 176, top: 362, background: '#E2683C' }} />
        </div>
        <div className="gb-foot">MOVE WITH WASD OR THE ARROWS · ESC TO LEAVE</div>
        {s === 'lost' && (
          <>
            <div className="cn-dim" />
            <div className="pn-c">
              <div className="pn" style={{ fontFamily: 'var(--font-pixel)' }}>
                <small>PLAY TOGETHER</small>
                <h1>Lost the connection</h1>
                <p>Mom’s computer stopped answering. It may have gone to sleep, closed the game or lost the Wi-Fi.</p>
                <div className="btns">
                  <span className="bt go">TRY AGAIN</span>
                  <span className="bt">LEAVE</span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    );
  return (
    <div className="cn">
      <style>{CSS}</style>
      <SelectBackground preset="who" />
      {s === 'pick' ? (
        <>
          <div className="cn-tint" />
          <div className="sp" data-has-hover={hover ? true : undefined}>
            {[
              { id: 'host', name: 'HOST', sub: 'START A ROOM ON THIS COMPUTER', rows: TENT },
              { id: 'join', name: 'JOIN', sub: 'TYPE IN A FRIEND’S ROOM CODE', rows: HIKER },
            ].map((c) => (
              <div key={c.id} className="sp-h" data-hover={hover === c.id || undefined}>
                <PixelIcon rows={c.rows} className="ic" />
                <b>{c.name}</b>
                <span>{c.sub}</span>
              </div>
            ))}
          </div>
          <div className="sp-mid" />
          <div className="sp-or">OR</div>
          <div className="cn-top">
            <span>PLAY TOGETHER · TEST</span>
          </div>
          <div className="cn-back">‹ BACK</div>
          <div className="cn-foot">BOTH COMPUTERS NEED THE INTERNET · THE SAME WI-FI IS BEST</div>
        </>
      ) : (
        <>
          <div className="cn-dim" />
          <div className="pn-c">
            {s === 'host' && (
              <div className="pn">
                <small>PLAY TOGETHER · YOU’RE HOSTING</small>
                <h1>Your room code</h1>
                <Code text="MAPLE 42" />
                <p>
                  On the other computer, open the game and go to <b>SETTINGS → TESTING → PLAY TOGETHER → JOIN</b>. Then type
                  this code.
                </p>
                <div className="wait">
                  <Walker />
                  <span>
                    WAITING FOR PLAYER 2
                    <span className="dots">
                      <i>.</i>
                      <i>.</i>
                      <i>.</i>
                    </span>
                  </span>
                </div>
                <div className="btns">
                  <span className="bt">CANCEL</span>
                </div>
                <div className="note">TWO WINDOWS ON THIS COMPUTER WORK TOO</div>
              </div>
            )}
            {(s === 'join' || s === 'joinerr') && (
              <div className="pn">
                <small>PLAY TOGETHER · JOIN A ROOM</small>
                <h1>Type the room code</h1>
                <p>It’s on the host’s screen: a word and a number.</p>
                <div className={`field ${s === 'joinerr' ? 'bad' : ''}`}>
                  <div>
                    {s === 'joinerr' ? 'MAPLE 24' : 'MAPLE 4'}
                    {s === 'join' && <span className="caret" />}
                  </div>
                </div>
                {s === 'joinerr' && (
                  <div className="err">
                    <b>!</b>
                    <span>No room called MAPLE 24. Check the code on the host’s screen, and that the host is still waiting.</span>
                  </div>
                )}
                <div className="btns">
                  <span className="bt">‹ BACK</span>
                  <span className={`bt go ${s === 'join' ? 'off' : ''}`}>JOIN</span>
                </div>
              </div>
            )}
            {s === 'joining' && (
              <div className="pn">
                <small>PLAY TOGETHER · JOIN A ROOM</small>
                <h1>Joining MAPLE 42</h1>
                <div className="spin" />
                <p>Finding the host’s computer. This takes a few seconds.</p>
                <div className="btns">
                  <span className="bt">CANCEL</span>
                </div>
              </div>
            )}
            {(s === 'lobby' || s === 'lobby2') && (
              <div className="pn">
                <small>PLAY TOGETHER · ROOM MAPLE 42</small>
                <h1>You’re connected!</h1>
                <div className="pl">
                  <Player n={1} name="Wyatt" pic="gdog" color="#E2683C" who={s === 'lobby' ? 'THIS COMPUTER · HOST' : 'HOST'} />
                  <Player n={2} name="Mom" pic="coco" color="#4A8FD4" who={s === 'lobby' ? 'JOINED' : 'THIS COMPUTER'} />
                </div>
                <div className="link">
                  <Signal /> DIRECT ON YOUR WI-FI · 9 MS
                </div>
                <p>In the test, you each move your own hiker in Dodge’s box, with nothing to dodge. You’ll see the other hiker too, a little see-through.</p>
                <div className="btns">
                  <span className="bt">LEAVE</span>
                  {s === 'lobby' ? <span className="bt go">START TEST</span> : <span className="bt off">WAITING FOR WYATT TO START</span>}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
