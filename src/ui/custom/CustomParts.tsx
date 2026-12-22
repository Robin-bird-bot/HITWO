/**
 * The Custom Hike window's parts (56-custom-black-diamond-and-shop.md,
 * sections 2, 3 and 7): a rule's segmented control, the Trail tab's biome
 * places and picker, the Minigames and Items grids, the Twists tab and the
 * hardness meter. The window (CustomHikeWindow.tsx) puts them together.
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { asset, ASSETS } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { DIFFICULTY, DIFFICULTY_IDS } from '../../config/difficulty';
import { BIOME_IDS, biome } from '../../content/biomes';
import {
  HELPERS,
  TWISTS,
  choiceLong,
  mediumChoice,
  ruleDiffers,
  ruleGreyedBy,
  type CustomRuleDef,
} from '../../content/customRules';
import { NIGHTMARE_LANDS, type CustomBiome, type CustomRules } from '../../engine/custom';
import { tileOpen, type TileRecord } from '../../minigames/galleryTiles';
import { tilePoster } from '../gallery/gallery';
import { Poster } from '../reveal/Poster';
import { MarkShape } from '../levels/LevelMark';
import { ROMAN } from '../levels/howHard';
import {
  CUSTOM_GAME_TILES,
  ITEM_TABS,
  gameSections,
  gamesOk,
  gamesOn,
  itemsOk,
  itemsOn,
  setGames,
  setItems,
  twistsHead,
  type HardnessView,
  type ItemTab,
} from './customWindow';
import styles from './CustomHike.module.css';

const C = BALANCE.custom;
const STILLS: ReadonlySet<string> = new Set(BALANCE.ui.menu.stills);
/** The tier a tile's poster shows in the grid. */
const POSTER_TIER = 3;

// ── A segmented control (2) ──

/**
 * A row of buttons, one picked (a radio group): left and right change it
 * (7.4), and only the picked one is in the Tab order, so Tab moves rule to
 * rule.
 */
export function Seg({
  label,
  options,
  on,
  greyed = false,
  onPick,
}: {
  label: string;
  options: readonly string[];
  on: number;
  greyed?: boolean;
  onPick(i: number): void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const focusAt = (i: number) =>
    ref.current?.querySelectorAll<HTMLButtonElement>('button')[i]?.focus();
  const onKey = (e: KeyboardEvent) => {
    if (greyed || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    e.stopPropagation();
    const at = on < 0 ? 0 : on;
    const next = Math.max(0, Math.min(options.length - 1, at + (e.key === 'ArrowRight' ? 1 : -1)));
    if (next !== on) onPick(next);
    focusAt(next);
  };
  return (
    <span
      ref={ref}
      className={styles.seg}
      role="radiogroup"
      aria-label={label}
      aria-disabled={greyed || undefined}
      data-greyed={greyed || undefined}
      onKeyDown={onKey}
    >
      {options.map((o, i) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={i === on}
          tabIndex={i === on || (on < 0 && i === 0) ? 0 : -1}
          disabled={greyed}
          onClick={() => onPick(i)}
        >
          {o}
        </button>
      ))}
    </span>
  );
}

/** A rule (2): its label, `MEDIUM: …` when it differs, the control and its line. */
export function RuleRow({
  rule,
  rules,
  onChange,
}: {
  rule: CustomRuleDef;
  rules: CustomRules;
  onChange(next: CustomRules): void;
}) {
  const greyed = ruleGreyedBy(rule.id, rules);
  const medium = mediumChoice(rule);
  return (
    <div className={styles.rule} data-rule={rule.id}>
      <div className={styles.ruleTop}>
        <span className={styles.label}>{rule.name.toUpperCase()}</span>
        {greyed ? (
          <span className={styles.greyWords}>{greyed}</span>
        ) : (
          ruleDiffers(rule, rules) &&
          medium && <span className={styles.med}>MEDIUM: {choiceLong(medium)}</span>
        )}
      </div>
      <Seg
        label={rule.name}
        options={rule.choices.map((c) => c.label)}
        on={rule.index(rules)}
        greyed={!!greyed}
        onPick={(i) => onChange(rule.pick(rules, i))}
      />
      <p className={styles.rline}>{rule.line}</p>
    </div>
  );
}

// ── Trail: the biome places (2.1) ──

/** A place's picture: the biome's map still, or its color and name; Random a striped "?". */
function BiomePicture({ id }: { id: CustomBiome }) {
  if (id === 'random') return <span className={styles.q}>?</span>;
  if (STILLS.has(id)) return <img src={asset(`menu/maps/${id}.webp`)} alt="" draggable={false} />;
  return <span className={styles.named}>{biome(id).name}</span>;
}

/**
 * The biome places (2.1): a picture tile for each, and under the one clicked
 * the picker, Random first. The window holds which picker is open, so its
 * Escape closes the picker first.
 */
export function BiomePlaces({
  rules,
  open,
  setOpen,
  onChange,
}: {
  rules: CustomRules;
  /** The place whose picker is open. */
  open: number | null;
  setOpen(place: number | null): void;
  onChange(next: CustomRules): void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  // A click outside the picker, or Escape, closes it.
  useEffect(() => {
    if (open === null) return;
    const away = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(null);
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc, true);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', esc, true);
    };
  }, [open, setOpen]);
  const pick = (place: number, id: CustomBiome) => {
    onChange({ ...rules, biomes: rules.biomes.map((b, i) => (i === place ? id : b)) });
    setOpen(null);
  };
  return (
    <div className={styles.biomes} ref={boxRef}>
      {rules.biomes.map((id, i) => {
        const def = id === 'random' ? null : biome(id);
        const burned = (id as string) === NIGHTMARE_LANDS;
        return (
          <div key={i} className={styles.biome}>
            <button
              type="button"
              className={styles.bpic}
              style={{ '--b': def?.passColor ?? '#6E5A44' } as CSSProperties}
              aria-haspopup="true"
              aria-expanded={open === i}
              aria-label={`Biome ${i + 1}: ${def?.name ?? 'Random'}. Change`}
              onClick={() => setOpen(open === i ? null : i)}
            >
              <BiomePicture id={id} />
              <span className={styles.bchange}>CHANGE ▾</span>
            </button>
            <b className={styles.bname}>{def?.name ?? 'Random'}</b>
            <small className={styles.bsmall}>BIOME {i + 1}</small>
            {id === 'random' && (
              <small className={styles.bline}>Random from the biomes that place can be.</small>
            )}
            {burned && (
              <small className={`${styles.bsmall} ${styles.burn}`}>
                BURNED · ABUNDANCE DROPS ×2
              </small>
            )}
            {open === i && (
              <div className={styles.picker} role="group" aria-label={`Biome ${i + 1}`}>
                {(['random', ...BIOME_IDS] as CustomBiome[]).map((b) => (
                  <button
                    key={b}
                    type="button"
                    className={styles.pk}
                    aria-pressed={b === id}
                    onClick={() => pick(i, b)}
                  >
                    <i style={{ background: b === 'random' ? '#6E5A44' : biome(b).passColor }} />
                    {b === 'random' ? 'Random' : biome(b).name}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Minigames (3.1) ──

export function MinigamesPane({
  rules,
  record,
  dev,
  onChange,
}: {
  rules: CustomRules;
  record: TileRecord;
  dev: boolean;
  onChange(next: CustomRules): void;
}) {
  const ok = gamesOk(rules);
  const keys = CUSTOM_GAME_TILES.map((t) => t.key);
  return (
    <>
      <div className={styles.gridHead}>
        <span className={styles.count} data-short={!ok || undefined} aria-live="polite">
          {gamesOn(rules)} OF {CUSTOM_GAME_TILES.length} ON
        </span>
        <button
          type="button"
          className={styles.mini}
          onClick={() => onChange(setGames(rules, keys, true))}
        >
          ALL ON
        </button>
        <button
          type="button"
          className={styles.mini}
          onClick={() => onChange(setGames(rules, keys, false))}
        >
          ALL OFF
        </button>
      </div>
      {!ok && (
        <p className={styles.short} role="status">
          Turn on at least {C.minGamesOn} minigames.
        </p>
      )}
      <div className={styles.scroll}>
        {gameSections().map((s) => {
          const sectionKeys = s.tiles.map((t) => t.key);
          return (
            <section key={s.id} className={styles.cat}>
              <h5>
                {s.name.toUpperCase()}
                <span>
                  <button
                    type="button"
                    className={styles.mini}
                    aria-label={`${s.name}: all on`}
                    onClick={() => onChange(setGames(rules, sectionKeys, true))}
                  >
                    ALL
                  </button>
                  <button
                    type="button"
                    className={styles.mini}
                    aria-label={`${s.name}: none`}
                    onClick={() => onChange(setGames(rules, sectionKeys, false))}
                  >
                    NONE
                  </button>
                </span>
              </h5>
              <div className={styles.grid}>
                {s.tiles.map((t) => {
                  const met = tileOpen(t, record, dev);
                  const on = !rules.gamesOff.includes(t.key);
                  return (
                    <button
                      key={t.key}
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={met ? t.name : 'A minigame not met yet'}
                      className={styles.tile}
                      data-closed={!met || undefined}
                      onClick={() => onChange(setGames(rules, [t.key], !on))}
                    >
                      <span className={styles.tpic}>
                        {met ? (
                          <Poster
                            src={tilePoster(t, POSTER_TIER)}
                            id={t.cardId ?? t.key}
                            name={t.name}
                            kind={t.kind === 'opportunity' ? 'opportunity' : 'challenge'}
                            tier={POSTER_TIER}
                          />
                        ) : (
                          <span className={styles.q}>???</span>
                        )}
                        <span className={styles.sw}>
                          <i />
                        </span>
                      </span>
                      <span className={styles.tname}>{met ? t.name : '???'}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

// ── Items (3.2) ──

export function ItemsPane({
  rules,
  color,
  onChange,
}: {
  rules: CustomRules;
  color: string;
  onChange(next: CustomRules): void;
}) {
  const [type, setType] = useState<ItemTab['type']>('tool');
  const tab = ITEM_TABS.find((t) => t.type === type) ?? ITEM_TABS[0]!;
  const ok = itemsOk(tab, rules);
  const ids = tab.items.map((d) => d.id);
  return (
    <>
      <div className={styles.itemTabs} role="tablist" aria-label="Item types">
        {ITEM_TABS.map((t) => (
          <button
            key={t.type}
            type="button"
            role="tab"
            aria-selected={t.type === type}
            className={styles.itemTab}
            style={{ '--c': color } as CSSProperties}
            data-short={!itemsOk(t, rules) || undefined}
            onClick={() => setType(t.type)}
          >
            {t.name.toUpperCase()}
            <b>
              {itemsOn(t, rules)}/{t.items.length}
            </b>
          </button>
        ))}
      </div>
      <div className={styles.gridHead}>
        <span className={styles.count} data-short={!ok || undefined} aria-live="polite">
          {itemsOn(tab, rules)} OF {tab.items.length} ON
        </span>
        <button
          type="button"
          className={styles.mini}
          onClick={() => onChange(setItems(rules, ids, true))}
        >
          ALL ON
        </button>
        <button
          type="button"
          className={styles.mini}
          onClick={() => onChange(setItems(rules, ids, false))}
        >
          ALL OFF
        </button>
      </div>
      {!ok && (
        <p className={styles.short} role="status">
          Keep at least {C.minItemsOn} {tab.plural} on.
        </p>
      )}
      <div className={styles.scroll}>
        <div className={styles.grid}>
          {tab.items.map((d) => {
            const on = !rules.itemsOff.includes(d.id);
            return (
              <button
                key={d.id}
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={d.name}
                className={styles.tile}
                onClick={() => onChange(setItems(rules, [d.id], !on))}
              >
                <span className={styles.tpic}>
                  <div className={styles.itemPic}>
                    {d.art ? <img src={ASSETS.itemArt(d.art)} alt="" draggable={false} /> : null}
                  </div>
                  <span className={styles.tier}>{ROMAN[d.tier] ?? d.tier}</span>
                  <span className={styles.sw}>
                    <i />
                  </span>
                </span>
                <span className={styles.tname}>{d.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

// ── Twists and helpers (2.6) ──

export function TwistsPane({
  rules,
  onChange,
}: {
  rules: CustomRules;
  onChange(next: CustomRules): void;
}) {
  const head = twistsHead(rules);
  return (
    <>
      <div className={styles.twHead}>
        <span>
          TWISTS <b>{head.twists}</b>
        </span>
        <span>
          HELPERS <b>{head.helpers}</b>
        </span>
        <span className={styles.twAll}>
          GOLDEN CAPS <b>{head.caps}</b>
        </span>
      </div>
      <div className={styles.scroll}>
        <h5 className={styles.twSec}>TWISTS · HARDER, MORE GOLDEN CAPS</h5>
        {TWISTS.map((t) => {
          const step = rules.twists[t.id] ?? 0;
          const mults = C.twists[t.id] ?? [];
          const shown = mults[Math.max(0, step - 1)] ?? 1;
          return (
            <div key={t.id} className={styles.tw} data-twist={t.id}>
              <div className={styles.twL}>
                <span className={styles.label}>{t.name.toUpperCase()}</span>
                <span className={styles.twLine}>{t.line}</span>
              </div>
              <Seg
                label={t.name}
                options={['Off', ...t.steps]}
                on={step}
                onPick={(i) => {
                  const twists = { ...rules.twists };
                  if (i === 0) delete twists[t.id];
                  else twists[t.id] = i as 1 | 2;
                  onChange({ ...rules, twists });
                }}
              />
              <span className={styles.twX} data-on={step > 0 || undefined}>
                ×{shown}
              </span>
            </div>
          );
        })}
        <h5 className={styles.twSec}>HELPERS · EASIER, FEWER GOLDEN CAPS</h5>
        {HELPERS.map((h) => {
          const on = rules.helpers.includes(h.id);
          return (
            <div key={h.id} className={styles.tw} data-helper={h.id}>
              <div className={styles.twL}>
                <span className={styles.label}>{h.name.toUpperCase()}</span>
                <span className={styles.twLine}>{h.line}</span>
              </div>
              <Seg
                label={h.name}
                options={['Off', 'On']}
                on={on ? 1 : 0}
                onPick={(i) =>
                  onChange({
                    ...rules,
                    helpers: i
                      ? [...new Set([...rules.helpers, h.id])]
                      : rules.helpers.filter((x) => x !== h.id),
                  })
                }
              />
              <span className={styles.twX} data-help="" data-on={on || undefined}>
                ×{C.helpers[h.id] ?? 1}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}

// ── The hardness meter (7.3) ──

const METER_W = 520;

export function HardnessMeter({ view }: { view: HardnessView }) {
  const lo = C.hardness.min;
  const hi = C.hardness.max;
  const x = (v: number) => ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * METER_W;
  return (
    <div className={styles.meter} aria-label={`Hardness ${view.value.toFixed(1)}: ${view.words}`}>
      <div className={styles.mTop}>
        <span className={styles.label}>HARDNESS</span>
        <b>{view.value.toFixed(1)}</b>
        <span className={styles.mwords}>{view.words}</span>
      </div>
      <div className={styles.bar} style={{ width: METER_W }} aria-hidden="true">
        {DIFFICULTY_IDS.map((id, i) => (
          <span key={id} className={styles.mk} style={{ left: x(i) - 10 }}>
            <svg viewBox="0 0 20 20" width={20} height={20}>
              <MarkShape
                level={id}
                x={10}
                y={10}
                s={7}
                fill={DIFFICULTY[id].color}
                stroke="#fff6e4"
                strokeWidth={2.5}
              />
            </svg>
          </span>
        ))}
        <span className={styles.ptr} style={{ left: x(view.value) - 9 }} />
      </div>
    </div>
  );
}

// ── The tabs' icons (7.1) ──

export function TabIcon({ id }: { id: string }) {
  const s = {
    fill: 'none',
    stroke: '#fff6e4',
    strokeWidth: 2.6,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  const paths: Record<string, ReactNode> = {
    trail: (
      <>
        <path d="M3 20 L10 8 L14 14 L17 10 L22 20 Z" {...s} />
        <path d="M8.2 11 L10 12.5 L11.6 10.6" {...s} />
      </>
    ),
    challenges: (
      <>
        <path d="M12 3 L22 20 H2 Z" {...s} />
        <path d="M12 9 V14" {...s} />
        <circle cx={12} cy={17} r={0.6} {...s} />
      </>
    ),
    survival: (
      <>
        <path
          d="M12 20 C4 14 3 9 6 6.5 C8.5 4.5 11 6 12 8 C13 6 15.5 4.5 18 6.5 C21 9 20 14 12 20 Z"
          {...s}
        />
        <path d="M9 12 H15 M12 9 V15" {...s} />
      </>
    ),
    shops: (
      <>
        <path d="M5 9 H19 L18 21 H6 Z" {...s} />
        <path d="M9 9 V7 A3 3 0 0 1 15 7 V9" {...s} />
      </>
    ),
    weather: (
      <>
        <path d="M7 18 H17 A4 4 0 0 0 16 10 A5 5 0 0 0 6.5 11.5 A3.3 3.3 0 0 0 7 18 Z" {...s} />
        <path d="M18 3 A4 4 0 0 0 22 8 A4.5 4.5 0 0 1 18 3 Z" {...s} />
      </>
    ),
    minigames: (
      <>
        <rect x={2.5} y={7} width={19} height={11} rx={5} {...s} />
        <path d="M7 11 V14 M5.5 12.5 H8.5" {...s} />
        <circle cx={16} cy={11.5} r={0.6} {...s} />
        <circle cx={18} cy={14} r={0.6} {...s} />
      </>
    ),
    items: (
      <>
        <path d="M7 7 H17 A2 2 0 0 1 19 9 V20 H5 V9 A2 2 0 0 1 7 7 Z" {...s} />
        <path d="M9 7 V5 H15 V7 M5 13 H19" {...s} />
      </>
    ),
    twists: (
      <>
        <path d="M4 7 C9 7 9 17 14 17 H20" {...s} />
        <path d="M4 17 C9 17 9 7 14 7 H20" {...s} />
        <path d="M17 4 L20 7 L17 10 M17 14 L20 17 L17 20" {...s} />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 24 24" width={38} height={38} aria-hidden="true">
      {paths[id]}
    </svg>
  );
}
