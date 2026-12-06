import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { createGame } from './engine';
import { DEFAULT_PARTY } from './content/roster';
import { GameScreen } from './ui/game/GameScreen';
import { Icon } from './ui/icons/Icon';
import { SPECIAL_LOOK } from './ui/map/looks';
import styles from './ui/map/MapView.module.css';
import { MerchantMock, TraderMock } from './zzPopup';
import { ChooserMock, PastMock } from './zzPast';

const V = (location.hash.split('v=')[1] ?? 'sign').split('&')[0];
const HW = 112;
const HH = 128;

const SIGN_TILE = 'r2c2';
const SIGN_TARGETS = ['r3c-1', 'r4c2', 'r1c-1'];

const state = (() => {
  const s = createGame({ seed: 4242, hikers: DEFAULT_PARTY });
  const T = s.section.tiles as Record<string, any>;
  if (V === 'sign') {
    T[SIGN_TILE].special = 'trailSign';
    T[SIGN_TILE].visited = true;
    T['r1c1'].visited = true;
    for (const h of s.hikers as any[]) h.tileId = SIGN_TILE;
    T['r1c-1'].revealedCard = { cardId: 'bobcat-attack', tier: 1, scale: 1, shownTier: 1, hidden: true };
    for (const id of SIGN_TARGETS) if (T[id].revealedCard) T[id].revealedCard.hidden = false;
  }
  if (V === 'icons') {
    delete T['r2c0'].feature;
  }
  return s;
})();

/** Merchant: a pop-up canopy. Trader: two arrows. 24×24 stroke icons. */
function Canopy({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9 L6 4 H18 L20 9" />
      <path d="M4 9 q1.33 2.4 2.67 0 q1.33 2.4 2.66 0 q1.34 2.4 2.67 0 q1.33 2.4 2.67 0 q1.33 2.4 2.66 0 q1.34 2.4 2.67 0" />
      <path d="M6 11.5 V20 M18 11.5 V20 M5 15.5 H19" />
    </svg>
  );
}
function Swap({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 4 L4 8 L8 12 M4 8 H17" />
      <path d="M16 12 L20 16 L16 20 M20 16 H7" />
    </svg>
  );
}

const MERCHANT_BG = 'repeating-linear-gradient(90deg, #C8403A 0 7px, #F3E2C0 7px 14px)';
const TRADER_BG = '#3F7A6B';

function BigIcon({ kind }: { kind: 'merchant' | 'trader' | 'challenge' | 'opportunity' | 'overlook' }) {
  if (kind === 'merchant' || kind === 'trader') {
    const ink = kind === 'merchant' ? '#8E2F25' : '#245E54';
    const stripe = kind === 'merchant' ? '#C8403A' : '#2F7F70';
    return (
      <div
        className={styles.specialIcon}
        style={{
          background: '#F7EBCF',
          color: ink,
          border: '2px solid #5E3820',
          boxShadow: '0 0 0 2px #F7F1E4, 0 3px 0 rgba(0,0,0,.25)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <span style={{ position: 'absolute', inset: '0 0 auto 0', height: 12, background: `repeating-linear-gradient(90deg, ${stripe} 0 7px, #F7EBCF 7px 13px)`, borderBottom: '2px solid #5E3820' }} />
        <span style={{ position: 'relative', marginTop: 9, display: 'flex' }}>
          {kind === 'merchant' ? <Canopy size={20} /> : <Swap size={20} />}
        </span>
      </div>
    );
  }
  const look = SPECIAL_LOOK[kind];
  return (
    <div
      className={styles.specialIcon}
      style={{ background: look.bg, color: look.fg, boxShadow: '0 0 0 2px #F7F1E4' }}
    >
      <Icon name={look.icon} size={22} />
    </div>
  );
}

/** A row of big icons in the tile's centre, side by side (hides the real one). */
function IconRow({ kinds }: { kinds: Parameters<typeof BigIcon>[0]['kind'][] }) {
  const w = kinds.length * 44 + (kinds.length - 1) * 6;
  return (
    <div style={{ position: 'absolute', left: (HW - w) / 2, top: 22, display: 'flex', gap: 6, zIndex: 3 }}>
      {kinds.map((k, i) => (
        <BigIcon key={i} kind={k} />
      ))}
    </div>
  );
}

function Tip({ line, line2, x, y }: { line: string; line2?: string; x: number; y: number }) {
  return (
    <div className={styles.tileTip} style={{ left: x, top: y, zIndex: 20, animation: 'none', whiteSpace: 'nowrap', maxWidth: 'none' }}>
      <span className={styles.tileTipLine}>{line}</span>
      {line2 && <span className={styles.tileTipLine2}>{line2}</span>}
    </div>
  );
}

const hexPts = (w: number, h: number, pad = 0) =>
  [
    [w / 2, -pad],
    [w + pad, h / 4 - pad / 2],
    [w + pad, (3 * h) / 4 + pad / 2],
    [w / 2, h + pad],
    [-pad, (3 * h) / 4 + pad / 2],
    [-pad, h / 4 - pad / 2],
  ]
    .map((p) => p.join(','))
    .join(' ');

const CSS = `
@keyframes zzBounce { 0%,100% { translate: -50% 0; } 45% { translate: -50% -9px; } 60% { translate: -50% -9px; } 80% { translate: -50% 1px; } }
@keyframes zzRing { 0%,100% { opacity: .95; } 50% { opacity: .55; } }
.zzSignCard { background: linear-gradient(#F4CF72, #E9A93C) !important; color: #4A2E14 !important; border-color: #FFF6E0 !important; box-shadow: 0 0 0 2px #8A6A3E, 0 4px 0 #5E3820, 0 0 14px rgba(244,207,114,.9) !important; }
`;

export function ZzMock() {
  if (V === 'chooser') return <ChooserMock />;
  if (V === 'past') return <PastMock />;
  const [ready, setReady] = useState(false);
  const [els, setEls] = useState<Record<string, HTMLElement>>({});
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      const found: Record<string, HTMLElement> = {};
      for (const e of document.querySelectorAll<HTMLElement>('[data-tut^="tile-"]')) found[e.dataset.tut!.slice(5)] = e;
      setEls(found);
      const any = Object.values(found)[0];
      if (any?.parentElement) {
        const first = [...any.parentElement.children].find((c) => (c as HTMLElement).dataset.tut?.startsWith('tile-'));
        const d = document.createElement('div');
        d.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;';
        any.parentElement.insertBefore(d, first ?? null);
        setLayer(d);
      }
      if (found[SIGN_TILE]) found[SIGN_TILE].style.zIndex = '6';
      if (V === 'sign') {
        for (const id of SIGN_TARGETS) {
          const b = found[id]?.querySelector<HTMLElement>(`.${styles.revealed}`);
          if (b) {
            b.classList.add('zzSignCard');
            b.style.animation = `zzBounce 1.1s ease-in-out ${SIGN_TARGETS.indexOf(id) * 0.18}s infinite`;
          }
        }
      }
      if (V === 'icons') {
        for (const id of ['r1c1', 'r2c2', 'r4c0']) {
          const sp = found[id]?.querySelector<HTMLElement>(`.${styles.special}`);
          if (sp) sp.style.visibility = 'hidden';
        }
        if (found['r1c-1']) found['r1c-1'].style.zIndex = '6';
        for (const id of Object.keys(found)) {
          for (const c of found[id]!.querySelectorAll<HTMLElement>(`.${styles.corner}`)) if (c.style.left) c.style.display = 'none';
        }
      }
      setReady(true);
    }, 2600);
    return () => clearTimeout(t);
  }, []);

  const at = (id: string) => {
    const e = els[id];
    return e ? { x: e.offsetLeft, y: e.offsetTop } : null;
  };
  const portal = (id: string, node: ReactNode) => (els[id] ? createPortal(node, els[id]) : null);

  let extra: ReactNode = null;
  if (ready && V === 'sign') {
    const s = at(SIGN_TILE);
    extra = (
      <>
        {layer &&
          s &&
          createPortal(
            <svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
              {SIGN_TARGETS.map((id) => {
                const t = at(id);
                if (!t) return null;
                return (
                  <g key={id}>
                    <line x1={s.x + HW / 2} y1={s.y + HH / 2} x2={t.x + HW / 2} y2={t.y + HH / 2} stroke="#5E3820" strokeWidth={7} strokeLinecap="round" strokeDasharray="1 13" opacity={0.85} />
                    <line x1={s.x + HW / 2} y1={s.y + HH / 2} x2={t.x + HW / 2} y2={t.y + HH / 2} stroke="#F7F1E4" strokeWidth={4} strokeLinecap="round" strokeDasharray="1 13" />
                  </g>
                );
              })}
            </svg>,
            layer,
          )}
        {SIGN_TARGETS.map((id) =>
          portal(
            id,
            <svg key={id} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', zIndex: 1, animation: 'zzRing 1.6s ease-in-out infinite' }} width={HW} height={HH}>
              <polygon points={hexPts(HW, HH, 5)} fill="none" stroke="#5E3820" strokeWidth={9} strokeLinejoin="round" />
              <polygon points={hexPts(HW, HH, 5)} fill="none" stroke="#F7F1E4" strokeWidth={4} strokeLinejoin="round" strokeDasharray="10 7" />
            </svg>,
          ),
        )}
        {portal(
          SIGN_TILE,
          <div
            style={{
              position: 'absolute',
              left: HW + 14,
              top: 4,
              zIndex: 30,
              width: 236,
              padding: '9px 12px 10px',
              background: 'linear-gradient(#8A6A3E, #6E5230)',
              border: '3px solid #4A2E14',
              borderRadius: 6,
              boxShadow: 'inset 0 0 0 2px #B08A55, 0 6px 14px rgba(0,0,0,.4)',
              color: '#F7F1E4',
              textAlign: 'center',
            }}
          >
            <div style={{ fontFamily: 'var(--font-pixel)', fontSize: 15, letterSpacing: 1, color: '#F4CF72', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Icon name="sign" size={16} strokeWidth={2.5} /> TRAIL SIGN
            </div>
            <div style={{ fontFamily: 'var(--font-pixel)', fontSize: 12, marginTop: 4, lineHeight: 1.35 }}>
              3 CHALLENGES SHOWN
              <br />
              WHILE A HIKER STANDS HERE
            </div>
            <span style={{ position: 'absolute', left: -12, top: 30, width: 10, height: 6, background: '#4A2E14' }} />
          </div>,
        )}
      </>
    );
  }
  if (ready && V === 'icons') {
    const m = at('r1c-1');
    extra = (
      <>
        {portal('r1c-1', <IconRow kinds={['merchant']} />)}
        {portal('r1c1', <IconRow kinds={['challenge', 'merchant']} />)}
        {portal('r2c0', <IconRow kinds={['merchant', 'trader']} />)}
        {portal('r2c2', <IconRow kinds={['opportunity', 'trader']} />)}
        {portal('r4c0', <IconRow kinds={['overlook', 'merchant', 'trader']} />)}
        {m && portal('r1c-1', <Tip x={-70} y={-52} line="Merchant: Fancy Finn’s Pop-Up" line2="FINN · HERE THROUGH DAY 4" />)}
      </>
    );
  }
  return (
    <>
      <style>{CSS}</style>
      <GameScreen state={state} onQuit={() => {}} />
      {extra}
      {V === 'merchant' && <MerchantMock />}
      {V === 'trader' && <TraderMock />}
    </>
  );
}
