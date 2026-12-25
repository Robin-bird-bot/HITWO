/**
 * The Custom Hike window (56-custom-black-diamond-and-shop.md, section 7):
 * How Hard?'s place for a Custom hike. The presets row on top; eight tabs on
 * the left and the picked tab's pane on the right; under them the hardness
 * meter, the golden caps line, Back and START. Mock-ups in
 * docs/mockups/dec8/custom-*.png.
 *
 * Keyboard (7.4): up and down move between tabs; Tab moves through the
 * rules; left and right change a segmented control; Enter on START starts.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import {
  CUSTOM_GREY,
  CUSTOM_RULES,
  CUSTOM_TABS,
  type CustomTabId,
} from '../../content/customRules';
import { customReset, type CustomRules } from '../../engine/custom';
import type { TileRecord } from '../../minigames/galleryTiles';
import type { CustomPreset } from '../../store/passes';
import { useFocusOnOpen } from '../app/useFocusOnOpen';
import { ParchConfirm, ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import {
  BiomePlaces,
  HardnessMeter,
  ItemsPane,
  MinigamesPane,
  RuleRow,
  TabIcon,
  TwistsPane,
} from './CustomParts';
import {
  PRESETS_FULL_WORDS,
  TAB_IDS,
  capsLine,
  cleanRules,
  hardnessView,
  openingSetup,
  presetDirty,
  presetsFull,
  startBlock,
  tabDot,
} from './customWindow';
import styles from './CustomHike.module.css';

const WIN = { left: 120, top: 20, width: 1360, height: 960 };

export interface PresetActions {
  add(name: string, rules: CustomRules): void;
  save(index: number, rules: CustomRules): void;
  rename(index: number, name: string): void;
  remove(index: number): void;
}

interface Props {
  /** The slot the new hike goes in. */
  slot: number;
  /** The kicker online, and the button's word: it goes back to the settings board (87, section 2.3). */
  kicker?: string;
  startWord?: string;
  record: TileRecord & {
    lastCustom: CustomRules | null;
    customPresets: readonly CustomPreset[];
  };
  /** Dev builds: every minigame tile shows as met. */
  dev: boolean;
  /** The name a new preset starts with ("Custom {n}"). */
  nextName: string;
  presets: PresetActions;
  /** START: the rules, and the preset's name when one is loaded and unchanged. */
  onStart(rules: CustomRules, preset: string | null): void;
  /** With the rules as they are: the settings board keeps them (87, section 2.3). */
  onBack(rules: CustomRules, preset: string | null): void;
  onClose(rules: CustomRules, preset: string | null): void;
}

type Asking =
  | { kind: 'name'; mode: 'add' | 'rename'; index: number; text: string }
  | { kind: 'delete'; index: number }
  | null;

export function CustomHikeWindow({
  slot,
  kicker,
  startWord = 'START',
  record,
  dev,
  nextName,
  presets,
  onStart,
  onBack,
  onClose,
}: Props) {
  const [opening] = useState(() => openingSetup(record));
  const [rules, setRules] = useState<CustomRules>(opening.rules);
  const [loaded, setLoaded] = useState<number | null>(opening.loaded);
  const [tab, setTab] = useState<CustomTabId>('trail');
  const [menu, setMenu] = useState<number | null>(null);
  const [picking, setPicking] = useState<number | null>(null);
  const [asking, setAsking] = useState<Asking>(null);
  const [full, setFull] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);

  const list = record.customPresets;
  const loadedPreset = loaded === null ? undefined : list[loaded];
  const dirty = presetDirty(loadedPreset, rules);
  const blocked = startBlock(rules);
  /** The picked preset's, while the rules are still its. */
  const picked = loadedPreset && !dirty ? loadedPreset.name : null;
  const hardness = hardnessView(rules);
  const caps = capsLine(rules);
  const def = CUSTOM_TABS.find((t) => t.id === tab) ?? CUSTOM_TABS[0]!;

  const moveTab = (dir: 1 | -1) => {
    const at = TAB_IDS.indexOf(tab);
    const next = TAB_IDS[(at + dir + TAB_IDS.length) % TAB_IDS.length]!;
    setTab(next);
    tabsRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${next}"]`)?.focus();
  };

  const answerName = () => {
    if (asking?.kind !== 'name') return;
    const text = asking.text.trim();
    if (asking.mode === 'add') {
      presets.add(text || nextName, rules);
      setLoaded(list.length);
    } else if (text) {
      // A blank name keeps the preset's own.
      presets.rename(asking.index, text);
    }
    setAsking(null);
  };

  return (
    <>
      <ParchWindow
        kicker={kicker ?? `CUSTOM · SLOT ${slot + 1}`}
        kickerColor={CUSTOM_GREY}
        title="Custom Hike"
        box={WIN}
        onClose={() => onClose(rules, picked)}
        holdEscape={!!asking || menu !== null || picking !== null}
      >
        <div className={styles.body}>
          {/* ── The presets row (7.2) ── */}
          <div className={styles.presets}>
            <span className={styles.label}>PRESETS</span>
            {list.map((p, i) => (
              <span key={`${i}:${p.name}`} className={styles.chipWrap}>
                <button
                  type="button"
                  className={styles.chip}
                  data-on={i === loaded || undefined}
                  aria-pressed={i === loaded}
                  title={p.name}
                  onClick={() => {
                    setRules(cleanRules(p.rules));
                    setLoaded(i);
                    setMenu(null);
                    setFull(false);
                  }}
                >
                  {p.name.toUpperCase()}
                  {i === loaded && dirty && (
                    <i className={styles.udot} aria-label="Unsaved changes" />
                  )}
                </button>
                {i === loaded && (
                  <button
                    type="button"
                    className={styles.caret}
                    aria-label={`${p.name}: more`}
                    aria-haspopup="menu"
                    aria-expanded={menu === i}
                    onClick={() => setMenu(menu === i ? null : i)}
                  >
                    ▾
                  </button>
                )}
                {menu === i && (
                  <PresetMenu
                    onSave={() => {
                      presets.save(i, rules);
                      setMenu(null);
                    }}
                    onRename={() => {
                      setMenu(null);
                      setAsking({ kind: 'name', mode: 'rename', index: i, text: p.name });
                    }}
                    onDelete={() => {
                      setMenu(null);
                      setAsking({ kind: 'delete', index: i });
                    }}
                    onClose={() => setMenu(null)}
                  />
                )}
              </span>
            ))}
            <button
              type="button"
              className={styles.chip}
              data-add=""
              onClick={() => {
                setMenu(null);
                if (presetsFull(list.length)) {
                  setFull(true);
                  return;
                }
                setAsking({ kind: 'name', mode: 'add', index: -1, text: nextName });
              }}
            >
              + SAVE AS PRESET
            </button>
            {full && (
              <span className={styles.full} role="status">
                {PRESETS_FULL_WORDS}
              </span>
            )}
            <button
              type="button"
              className={`${parch.btn} ${styles.reset}`}
              onClick={() => {
                setRules(customReset());
                setLoaded(null);
                setMenu(null);
                setFull(false);
              }}
            >
              RESET
            </button>
          </div>

          <div className={styles.row}>
            {/* ── The tabs (7.1) ── */}
            <div
              ref={tabsRef}
              className={styles.tabs}
              role="tablist"
              aria-orientation="vertical"
              aria-label="Rules"
              onKeyDown={(e) => {
                if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                e.preventDefault();
                moveTab(e.key === 'ArrowDown' ? 1 : -1);
              }}
            >
              {CUSTOM_TABS.map((t) => {
                const dot = tabDot(t.id, rules);
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={t.id === tab}
                    tabIndex={t.id === tab ? 0 : -1}
                    className={styles.tab}
                    style={{ '--c': t.color } as CSSProperties}
                    data-on={t.id === tab || undefined}
                    data-tab={t.id}
                    onClick={() => {
                      setTab(t.id);
                      setPicking(null);
                    }}
                  >
                    <TabIcon id={t.id} />
                    <span>{t.name}</span>
                    {dot && (
                      <span
                        className={styles.dot}
                        data-red={dot === 'red' || undefined}
                        aria-label={dot === 'red' ? 'Some are off' : 'Changed'}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* ── The pane ── */}
            <section
              className={styles.pane}
              role="tabpanel"
              aria-label={def.name}
              data-pane={tab}
              style={{ '--c': def.color } as CSSProperties}
            >
              <h3 className={styles.ptitle}>{def.name}</h3>
              <p className={styles.pline}>{def.line}</p>
              {tab === 'minigames' ? (
                <MinigamesPane rules={rules} record={record} dev={dev} onChange={setRules} />
              ) : tab === 'items' ? (
                <ItemsPane rules={rules} color={def.color} onChange={setRules} />
              ) : tab === 'twists' ? (
                <TwistsPane rules={rules} onChange={setRules} />
              ) : (
                <div className={styles.rules}>
                  {CUSTOM_RULES.filter((r) => r.tab === tab).map((r) => (
                    <div key={r.id}>
                      <RuleRow rule={r} rules={rules} onChange={setRules} />
                      {r.id === 'biomeCount' && (
                        <BiomePlaces
                          rules={rules}
                          open={picking}
                          setOpen={setPicking}
                          onChange={setRules}
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* ── The foot (7.3) ── */}
          <div className={styles.foot}>
            <HardnessMeter view={hardness} />
            <div className={styles.capsLine} aria-live="polite">
              {caps.kind === 'none' ? (
                <span className={styles.nocaps}>{caps.words}</span>
              ) : (
                <>
                  HALF GOLDEN CAPS{caps.times ? ` · ${caps.times}` : ''} · ABOUT <b>{caps.b}</b> FOR
                  A B, <b>{caps.a}</b> FOR AN A
                </>
              )}
            </div>
            <div className={styles.fbtns}>
              <button type="button" className={parch.btn} onClick={() => onBack(rules, picked)}>
                <Tri dir="left" /> Back
              </button>
              <button
                type="button"
                className={`${parch.btn} ${parch.go} ${styles.start}`}
                style={{ '--c': CUSTOM_GREY } as CSSProperties}
                disabled={!!blocked}
                title={blocked ?? undefined}
                data-sound="title.start"
                onClick={() => !blocked && onStart(rules, picked)}
              >
                {startWord} <Tri dir="right" />
              </button>
              {blocked && <span className={styles.blocked}>{blocked}</span>}
            </div>
          </div>
        </div>
      </ParchWindow>

      {asking?.kind === 'name' && (
        <NameQuestion
          text={asking.text}
          placeholder={nextName}
          onText={(text) => setAsking({ ...asking, text })}
          onSave={answerName}
          onCancel={() => setAsking(null)}
        />
      )}
      {asking?.kind === 'delete' && list[asking.index] && (
        <ParchConfirm
          title={`Delete ${list[asking.index]!.name}?`}
          confirmLabel="DELETE"
          cancelLabel="CANCEL"
          confirmColor="#A8322A"
          onConfirm={() => {
            presets.remove(asking.index);
            if (loaded === asking.index) setLoaded(null);
            else if (loaded !== null && loaded > asking.index) setLoaded(loaded - 1);
            setAsking(null);
          }}
          onCancel={() => setAsking(null)}
        />
      )}
    </>
  );
}

/** A loaded preset's ▾ menu: SAVE, RENAME and DELETE. */
function PresetMenu({
  onSave,
  onRename,
  onDelete,
  onClose,
}: {
  onSave(): void;
  onRename(): void;
  onDelete(): void;
  onClose(): void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    ref.current?.querySelector('button')?.focus();
    const away = (e: PointerEvent) => {
      if (!ref.current?.parentElement?.contains(e.target as Node)) close.current();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close.current();
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc, true);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', esc, true);
    };
  }, []);
  return (
    <div ref={ref} className={styles.menu} role="menu">
      <button type="button" role="menuitem" onClick={onSave}>
        SAVE
      </button>
      <button type="button" role="menuitem" onClick={onRename}>
        RENAME
      </button>
      <button type="button" role="menuitem" data-danger="" onClick={onDelete}>
        DELETE
      </button>
    </div>
  );
}

/** "Name this preset": 1 to 16 characters, starting as "Custom {n}". */
function NameQuestion({
  text,
  placeholder,
  onText,
  onSave,
  onCancel,
}: {
  text: string;
  placeholder: string;
  onText(text: string): void;
  onSave(): void;
  onCancel(): void;
}) {
  const ref = useFocusOnOpen<HTMLDivElement>();
  const input = useRef<HTMLInputElement>(null);
  const cancel = useRef(onCancel);
  useEffect(() => {
    cancel.current = onCancel;
  });
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      cancel.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <div className={parch.dim} style={{ zIndex: 'var(--layer-overlays)' }}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Name this preset"
        className={`${parch.parch} ${parch.window} ${parch.confirm}`}
      >
        <h2 className={parch.title}>Name this preset</h2>
        <form
          className={styles.nameBox}
          onSubmit={(e) => {
            e.preventDefault();
            onSave();
          }}
        >
          <input
            ref={input}
            value={text}
            maxLength={BALANCE.custom.presetNameMax}
            placeholder={placeholder}
            aria-label="Preset name"
            onChange={(e) => onText(e.target.value)}
          />
          <div className={parch.row}>
            <button type="submit" className={`${parch.btn} ${parch.go}`} data-sound="ui.confirm">
              SAVE
            </button>
            <button type="button" className={parch.btn} data-sound="ui.cancel" onClick={onCancel}>
              CANCEL
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
