/**
 * The Art gallery's sections past the posters (76-daily-paths-geocache-and-
 * gallery.md, section 5): HIKERS, ITEMS, RANGERS, TRAITS and BIOMES. Each is a
 * count on the right and a grid of tiles. A seen tile opens big; an unseen
 * one is a dark shape with ??? that shakes (`ui.error`) and says how to see
 * it. Tiles build only near the view (`useNearIn`).
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { BALANCE } from '../../config/balance';
import { asset } from '../../config/assets';
import { CLASS_COLORS } from '../../content/classes';
import type { ArtRanger } from '../../content/artGallery';
import type { TrailPass } from '../../store/passes';
import { useNearIn } from '../app/useNearIn';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { ItemCard } from '../items/ItemCard';
import { MENU_STILLS } from '../menu/menuMaps';
import { Glyph } from '../trails/classGlyphs';
import { CLASS_GLYPHS } from '../trails/glyphPaths';
import { TrailBadgeIcon } from '../trails/SkillTrails';
import { stepLook } from '../trails/stepLook';
import {
  ART_HINTS,
  biomeEntries,
  COUNT_WORDS,
  hikerEntries,
  itemGroups,
  pressOf,
  rangerEntries,
  sectionCount,
  traitGroups,
  type ArtSection,
} from './artLists';
import styles from './Gallery.module.css';
import css from './ArtSections.module.css';

type Section = Exclude<ArtSection, 'posters'>;

const A = BALANCE.ui.artGallery;
const STILLS = new Set(MENU_STILLS);

/** A ranger's portrait, or the Trader's `?` shape. */
export function RangerArt({ ranger }: { ranger: ArtRanger }) {
  const portrait = ranger.stations[0]?.shopkeeper.portrait;
  return portrait ? (
    <img src={asset(`shopkeepers/${portrait}.png`)} alt="" draggable={false} />
  ) : (
    <span className={css.trader} aria-hidden="true">
      ?
    </span>
  );
}

/** A biome's menu still, or its own color where there's none yet. */
export function BiomeArt({ id, color }: { id: string; color: string }) {
  return STILLS.has(id) ? (
    <img src={asset(`menu/maps/${id}.webp`)} alt="" draggable={false} />
  ) : (
    <span className={css.biomeColor} style={{ background: color }} />
  );
}

/** A class's round dot with its glyph. */
export function ClassDot({ cls, size }: { cls: keyof typeof CLASS_COLORS; size: number }) {
  return (
    <span
      className={css.dot}
      style={{ width: size, height: size, background: CLASS_COLORS[cls] }}
      aria-hidden="true"
    >
      <Glyph path={CLASS_GLYPHS[cls]} size={size * 0.55} color="#fff6e4" strokeWidth={2.6} />
    </span>
  );
}

/**
 * One section: its count, a hint line after an unseen tile shakes, and its
 * grid. `onOpen` gets a seen entry's key.
 */
export function ArtSectionView({
  section,
  pass,
  dev,
  onOpen,
}: {
  section: Section;
  pass: TrailPass;
  dev: boolean;
  onOpen(key: string): void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [shake, setShake] = useState<{ key: string; n: number } | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const hintTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(hintTimer.current), []);
  const count = sectionCount(section, pass, dev);

  const press = (key: string, seen: boolean) => {
    if (pressOf(seen) === 'open') {
      onOpen(key);
      return;
    }
    setShake((s) => ({ key, n: s?.key === key ? s.n + 1 : 0 }));
    setHint(ART_HINTS[section]);
    window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => setHint(null), A.hintMs);
  };
  const tile = (key: string, seen: boolean, label: string) => ({
    k: key,
    seen,
    label,
    hint: ART_HINTS[section],
    root: scrollRef,
    shake: shake?.key === key ? shake.n % 2 : undefined,
    onPress: () => press(key, seen),
  });

  return (
    <>
      <div className={css.countRow}>
        {hint && (
          <span className={css.hint} role="status" data-art-hint>
            {hint}
          </span>
        )}
        <span className={`${styles.pix} ${css.count}`} data-art-count>
          {COUNT_WORDS[section]} {count.seen} / {count.total}
        </span>
      </div>
      {dev && <p className={`${styles.pix} ${styles.devNote}`}>DEV MODE: EVERYTHING IS SEEN</p>}
      <div ref={scrollRef} className={`${styles.scroll} ${css.scroll}`} data-art-section={section}>
        {section === 'hikers' && (
          <div className={css.grid} style={{ '--cols': 8 } as CSSProperties}>
            {hikerEntries(pass, dev).map((h) => (
              <EntryTile key={h.id} {...tile(h.id, h.seen, h.name)} kind="hiker">
                {(near) => (
                  <>
                    <span className={css.portrait}>
                      {near && (
                        <span className={css.art}>
                          <HikerPortrait
                            hikerId={h.id}
                            view="strip"
                            aspect={3 / 4}
                            art="list"
                            foil={null}
                            backdrop
                            style={FILL}
                          />
                        </span>
                      )}
                      {!h.seen && <span className={css.lock}>???</span>}
                      {h.seen && (
                        <span className={css.dots}>
                          {h.classes.map((c, i) => (
                            <ClassDot key={i} cls={c} size={22} />
                          ))}
                        </span>
                      )}
                    </span>
                    <span className={css.name}>{h.seen ? h.name : '???'}</span>
                  </>
                )}
              </EntryTile>
            ))}
          </div>
        )}

        {section === 'items' &&
          itemGroups(pass, dev).map((g) => (
            <section key={g.type} className={css.group} data-art-group={g.type}>
              <h3 className={css.groupHead} style={{ borderColor: g.accent }}>
                <span className={css.groupName}>{g.label}</span>
                <span className={styles.pix}>{g.items.length}</span>
              </h3>
              <div className={css.grid} style={{ '--cols': 9 } as CSSProperties}>
                {g.items.map(({ def, seen }) => (
                  <EntryTile key={def.id} {...tile(def.id, seen, def.name)} kind="item">
                    {(near) => (
                      <>
                        <span
                          className={css.card}
                          style={{ width: A.itemCardPx, height: Math.round(A.itemCardPx * 1.4) }}
                        >
                          {near && (
                            <span className={css.art}>
                              <ItemCard itemId={def.id} width={A.itemCardPx} />
                            </span>
                          )}
                        </span>
                        <span className={css.name}>{seen ? def.name : '???'}</span>
                      </>
                    )}
                  </EntryTile>
                ))}
              </div>
            </section>
          ))}

        {section === 'rangers' && (
          <div className={css.grid} style={{ '--cols': 4 } as CSSProperties}>
            {rangerEntries(pass, dev).map(({ ranger, seen }) => (
              <EntryTile key={ranger.id} {...tile(ranger.id, seen, ranger.name)} kind="ranger">
                {(near) => (
                  <>
                    <span className={css.rangerArt}>
                      {near && (
                        <span className={css.art}>
                          <RangerArt ranger={ranger} />
                        </span>
                      )}
                    </span>
                    <span className={css.rangerName}>{seen ? ranger.name : '???'}</span>
                    <span className={`${styles.pix} ${css.small}`}>
                      {!seen
                        ? 'NOT MET YET'
                        : ranger.stations.length
                          ? ranger.stations.map((s) => s.name.toUpperCase()).join(' · ')
                          : 'THE TRAVELING TRADER'}
                    </span>
                  </>
                )}
              </EntryTile>
            ))}
          </div>
        )}

        {section === 'traits' &&
          traitGroups(pass, dev).map((g) => (
            <section key={g.cls} className={css.group} data-art-group={g.cls}>
              <h3 className={css.groupHead} style={{ borderColor: CLASS_COLORS[g.cls] }}>
                <ClassDot cls={g.cls} size={26} />
                <span className={css.groupName}>{g.name}</span>
                <span className={styles.pix}>
                  {g.rows.filter((r) => r.seen).length} / {g.rows.length}
                </span>
              </h3>
              <div className={css.grid} style={{ '--cols': 8 } as CSSProperties}>
                {g.rows.map(({ row, seen }) => {
                  const look = stepLook(row.key);
                  return (
                    <EntryTile
                      key={row.key}
                      {...tile(row.key, seen, row.name)}
                      kind="trait"
                      style={seen ? { borderTopColor: CLASS_COLORS[row.cls] } : undefined}
                    >
                      {(near) => (
                        <>
                          {seen && look ? (
                            <span className={css.badge} style={{ height: A.traitBadgePx }}>
                              {near && <TrailBadgeIcon look={look} size={A.traitBadgePx} />}
                            </span>
                          ) : (
                            <span
                              className={css.unknown}
                              style={{ width: A.traitBadgePx, height: A.traitBadgePx }}
                            >
                              <span>?</span>
                            </span>
                          )}
                          <span className={css.traitName}>{seen ? row.name : '???'}</span>
                          <span className={`${styles.pix} ${css.small}`}>
                            {seen ? 'LEVEL 1' : 'LOCKED'}
                          </span>
                        </>
                      )}
                    </EntryTile>
                  );
                })}
              </div>
            </section>
          ))}

        {section === 'biomes' && (
          <div className={css.grid} style={{ '--cols': 4 } as CSSProperties}>
            {biomeEntries(pass, dev).map((b) => (
              <EntryTile key={b.id} {...tile(b.id, b.seen, b.name)} kind="biome">
                {(near) => (
                  <>
                    {b.seen && near && (
                      <span className={css.art}>
                        <BiomeArt id={b.id} color={b.color} />
                      </span>
                    )}
                    <span className={css.band}>
                      <b>{b.seen ? b.name : '???'}</b>
                      <span className={styles.pix}>{b.seen ? b.slotWords : 'NOT REACHED'}</span>
                    </span>
                  </>
                )}
              </EntryTile>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

const FILL: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  display: 'block',
};

/** One tile: a button that opens a seen entry big and shakes an unseen one. */
function EntryTile({
  k,
  kind,
  seen,
  label,
  hint,
  root,
  shake,
  onPress,
  style,
  children,
}: {
  k: string;
  kind: 'hiker' | 'item' | 'ranger' | 'trait' | 'biome';
  seen: boolean;
  label: string;
  hint: string;
  root: RefObject<HTMLDivElement | null>;
  shake: number | undefined;
  onPress(): void;
  style?: CSSProperties | undefined;
  children(near: boolean): ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const near = useNearIn(ref, root);
  return (
    <button
      ref={ref}
      type="button"
      className={css.tile}
      data-kind={kind}
      data-entry={k}
      data-locked={seen ? undefined : true}
      data-shake={shake}
      data-sound={seen ? undefined : 'ui.error'}
      title={seen ? undefined : hint}
      aria-label={seen ? label : `Unseen: ${hint}`}
      style={style}
      onClick={onPress}
    >
      {children(near)}
    </button>
  );
}
