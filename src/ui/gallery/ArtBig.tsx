/**
 * A seen entry open big over the Gallery window (76-daily-paths-geocache-and-
 * gallery.md, section 5): a parchment card with the art and more about it,
 * and an ✕. Escape (in ArtTab) or a click outside the card closes it.
 */
import type { CSSProperties, ReactNode } from 'react';
import { BALANCE } from '../../config/balance';
import { ART_ITEMS, ART_RANGERS } from '../../content/artGallery';
import { CLASS_COLORS, CLASS_NAMES } from '../../content/classes';
import { ROSTER_BY_ID } from '../../content/roster';
import type { TrailPass } from '../../store/passes';
import { openHikerIds } from '../../content/hikerLocks';
import { spaceParts } from '../../engine/items/craft';
import { qualityOf } from '../../engine/items/make';
import { itemText } from '../../engine/items/text';
import { Tokens } from '../craft/RecipeBook';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { Icon } from '../icons/Icon';
import { ItemCard } from '../items/ItemCard';
import { TRADER_GREET } from '../trail/popupLook';
import { Glyph } from '../trails/classGlyphs';
import { CLASS_GLYPHS } from '../trails/glyphPaths';
import { TrailBadgeIcon } from '../trails/SkillTrails';
import { stepLook } from '../trails/stepLook';
import { BiomeArt, RangerArt } from './ArtSections';
import {
  ART_TRAITS,
  biomeEntries,
  biomeHikesWords,
  hikerHikesWords,
  householdWords,
  itemTierWords,
  pathRows,
  traitKindWords,
  traitLevels,
  type ArtSection,
} from './artLists';
import styles from './Gallery.module.css';
import css from './ArtSections.module.css';

/** What's open big: a section's entry by its key. */
export interface ArtOpen {
  section: ArtSection;
  key: string;
}

const A = BALANCE.ui.artGallery;

export function ArtBig({
  open,
  pass,
  dev,
  onClose,
}: {
  open: ArtOpen;
  pass: TrailPass;
  dev: boolean;
  onClose(): void;
}) {
  const body = bodyOf(open, pass, dev);
  if (!body) return null;
  return (
    <div
      className={css.big}
      role="dialog"
      aria-label={body.label}
      data-art-big={`${open.section}:${open.key}`}
      onClick={onClose}
    >
      <div
        className={css.bigCard}
        data-kind={open.section}
        style={body.style}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className={css.close} aria-label="Close" onClick={onClose}>
          <Icon name="x" size={18} />
        </button>
        {body.node}
      </div>
    </div>
  );
}

function bodyOf(
  open: ArtOpen,
  pass: TrailPass,
  dev: boolean,
): { label: string; node: ReactNode; style?: CSSProperties } | null {
  switch (open.section) {
    case 'hikers': {
      const r = ROSTER_BY_ID.get(open.key);
      return r ? { label: r.name, node: <HikerBig id={open.key} pass={pass} /> } : null;
    }
    case 'items': {
      const def = ART_ITEMS.find((d) => d.id === open.key);
      if (!def) return null;
      return {
        label: def.name,
        node: (
          <div className={css.itemBig}>
            <ItemCard itemId={def.id} width={A.itemBigPx} />
            <div className={css.bigWords}>
              <span className={`${styles.pix} ${css.kicker}`}>{itemTierWords(def)}</span>
              <span className={css.bigName}>{def.name}</span>
              <p className={css.bigText}>{itemText(def, qualityOf({ itemId: def.id }))}</p>
              {def.recipe && (
                <div className={css.recipe} data-art-recipe>
                  <span className={`${styles.pix} ${css.kicker}`}>RECIPE</span>
                  <Tokens parts={def.recipe} paid={spaceParts(def.recipe).map(() => true)} />
                </div>
              )}
            </div>
          </div>
        ),
      };
    }
    case 'rangers': {
      const ranger = ART_RANGERS.find((x) => x.id === open.key);
      if (!ranger) return null;
      return {
        label: ranger.name,
        node: (
          <div className={css.rangerBig}>
            <span className={css.rangerBigArt}>
              <RangerArt ranger={ranger} />
            </span>
            <div className={css.bigWords}>
              <span className={`${styles.pix} ${css.kicker}`}>
                {ranger.stations.length ? 'RANGER' : 'THE TRAVELING TRADER'}
              </span>
              <span className={css.bigName}>{ranger.name}</span>
              {ranger.stations.map((s) => (
                <div key={s.id} className={css.station}>
                  <b>{s.name}</b>
                  <span className={styles.pix}>{s.popup.specialty}</span>
                  <span className={styles.pix}>POP-UP: {s.popup.name.toUpperCase()}</span>
                  <q>{s.popup.greet}</q>
                </div>
              ))}
              {!ranger.stations.length && (
                <div className={css.station}>
                  <q>{TRADER_GREET}</q>
                </div>
              )}
            </div>
          </div>
        ),
      };
    }
    case 'traits': {
      const row = ART_TRAITS.find((x) => x.key === open.key);
      if (!row) return null;
      const look = stepLook(row.key);
      const first = row.steps[0]!;
      const unlocked = new Set(openHikerIds(pass.record.unlocked, dev));
      return {
        label: row.name,
        node: (
          <div className={css.traitBig}>
            <div className={css.traitSide} style={{ background: CLASS_COLORS[row.cls] }}>
              <span className={css.traitBadge}>
                {look && <TrailBadgeIcon look={look} size={130} />}
              </span>
              <span className={css.traitBigName}>{row.name}</span>
              <span className={css.pill}>
                <Glyph path={CLASS_GLYPHS[row.cls]} size={14} color="#fff6e4" strokeWidth={2.4} />
                <span className={styles.pix}>{CLASS_NAMES[row.cls].toUpperCase()} TRAIT</span>
              </span>
              <span className={styles.pix}>{traitKindWords(first)}</span>
              <span className={`${styles.pix} ${css.whoHead}`}>WHO HAS IT</span>
              <div className={css.owners}>
                {row.owners.map((o) => {
                  const known = unlocked.has(o.hikerId);
                  return (
                    <span
                      key={o.hikerId}
                      className={css.owner}
                      data-locked={known ? undefined : true}
                    >
                      <span className={css.ownerFace}>
                        <HikerPortrait hikerId={o.hikerId} view="face" art="list" style={FILL} />
                      </span>
                      <span className={css.ownerName}>
                        {known ? (ROSTER_BY_ID.get(o.hikerId)?.name ?? o.hikerId) : '???'}
                      </span>
                      <span className={styles.pix}>{known ? o.path.toUpperCase() : 'LOCKED'}</span>
                    </span>
                  );
                })}
              </div>
            </div>
            <div className={css.levels}>
              <span className={`${styles.pix} ${css.kicker}`}>EVERY LEVEL</span>
              {traitLevels(row).map((l, i) => (
                <div key={l.key} className={css.level} data-first={i === 0 || undefined}>
                  <span className={css.levelTag}>
                    <span className={styles.pix}>{l.tier}</span>
                    <span className={styles.pix} style={{ color: CLASS_COLORS[row.cls] }}>
                      LEVEL {l.level}
                    </span>
                  </span>
                  <span className={css.levelText}>
                    {l.lead && <b>{l.lead} </b>}
                    {l.text}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ),
      };
    }
    case 'biomes': {
      const b = biomeEntries(pass, dev).find((x) => x.id === open.key);
      if (!b) return null;
      return {
        label: b.name,
        node: (
          <div className={css.biomeBig}>
            <span className={css.biomeBigArt}>
              <BiomeArt id={b.id} color={b.color} />
            </span>
            <div className={css.bigWords}>
              <span className={`${styles.pix} ${css.kicker}`}>{b.slotWords}</span>
              <span className={css.bigName}>{b.name}</span>
              <p className={css.bigText}>{b.line}</p>
              <span className={`${styles.pix} ${css.kicker}`}>{biomeHikesWords(pass, b.id)}</span>
            </div>
          </div>
        ),
      };
    }
    case 'posters':
      return null;
  }
}

const FILL: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  display: 'block',
};

function HikerBig({ id, pass }: { id: string; pass: TrailPass }) {
  const r = ROSTER_BY_ID.get(id)!;
  return (
    <div className={css.hikerBig}>
      <span className={css.hikerBigArt}>
        <HikerPortrait
          hikerId={id}
          view="strip"
          aspect={400 / 620}
          art="full"
          backdrop
          style={FILL}
        />
      </span>
      <div className={css.bigWords}>
        <span className={`${styles.pix} ${css.kicker}`}>{householdWords(id)}</span>
        <span className={css.hikerName}>{r.name}</span>
        {r.title && <span className={`${styles.pix} ${css.title}`}>“{r.title.toUpperCase()}”</span>}
        <span className={`${styles.pix} ${css.kicker}`}>PATHS</span>
        <div className={css.paths}>
          {pathRows(id).map((t) => (
            <span key={t.id} className={css.path} style={{ borderLeftColor: CLASS_COLORS[t.cls] }}>
              <Glyph
                path={CLASS_GLYPHS[t.cls]}
                size={20}
                color={CLASS_COLORS[t.cls]}
                strokeWidth={2.4}
              />
              <b>{t.name}</b>
              <span className={css.pathTraits}>{t.traits}</span>
            </span>
          ))}
        </div>
        <span className={`${styles.pix} ${css.kicker}`}>{hikerHikesWords(pass, id)}</span>
      </div>
    </div>
  );
}
