/**
 * The Skill Trails window (Phase 10.7, docs/mockups/skill-trails/
 * skill-trails-window.jpg, look A; the badge and trail language is in
 * skill-trails-legend.jpg).
 *
 * - **Header:** SKILL TRAILS with the hiker's portrait and name, the party's
 *   portraits to switch hikers, the party level bar and points, and ×.
 * - **The map:** a dark topographic background with soft class-colored
 *   glows; three trails from one trailhead, one per tree, each named in
 *   italic serif. Each step is a badge with its name and "New trait" or
 *   "Upgrade" under it.
 * - **Side panel:** the selected step's badge, name, trail, text (On/Off for
 *   a toggle, what changed in yellow for an upgrade) and Learn.
 *
 * In co-op (97-co-op-changes.md, section 7) the points are the player's own,
 * YOUR POINTS: 3, and another player's hiker's trails are only to look at,
 * with MOM'S HIKER on them.
 *
 * As a window over the map for planning; full screen after a level-up.
 * Reduced motion: no moving dashes or pulses.
 */
import { unlockLevel } from '../../engine/trails';
import { useOpenSound } from '../../audio/uiSounds';
import { useMemo, useState, type CSSProperties } from 'react';
import { stepText } from '../../content/trails/traits';
import { ALL_KNOWN } from '../../content/trails/treeKit';
import {
  pointsOf,
  traitsOff,
  treesOf,
  type Action,
  type GameEvent,
  type GameState,
} from '../../engine';
import { ownerOf, playerAt, playerOf, viewerOf } from '../../engine/coop';
import { hikerColor } from '../../content/characters';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { traitIconUrl } from '../traits/traitIcons';
import { Glyph } from './classGlyphs';
import { CLASS_GLYPHS } from './glyphPaths';
import { theirHikerLabel } from '../coop/coopWords';
import { partyProgress } from './partyProgress';
import { shade, type StepLook } from './stepLook';
import { nameSize, trailMap } from './trailMap';
import {
  firstStep,
  fixedLines,
  levelCards,
  marked,
  trailsView,
  type FixedLine,
  type StepView,
  type TreeView,
} from './trailsView';
import { Icon } from '../icons/Icon';
import { BALANCE } from '../../config/balance';
import styles from './SkillTrails.module.css';

/** The window's size on the stage (1600 × 1000); full screen fills it. */
const WINDOW = { width: 1440, height: 900 };
const HEADER = 92;
const SIDE = 300;
/** A built-in trait's line over the map. */
const FIXED = 50;

export function SkillTrails({
  state,
  hikerId,
  full = false,
  onPickHiker,
  onAction,
  onClose,
  onBack,
  note,
}: {
  state: GameState;
  hikerId: string;
  /**
   * A line over the window: Black Diamond's start (56-custom-black-diamond-
   * and-shop.md, section 12), `BLACK DIAMOND STARTS AT PARTY LEVEL 3 · 6 POINTS TO SPEND`.
   */
  note?: string | undefined;
  /** After a level-up: the same layout, filling the screen. */
  full?: boolean;
  onPickHiker(id: string): void;
  onAction(action: Action): boolean;
  onClose(): void;
  /** Opened from the hiker picker (35-ui-overhaul.md, section 7): PICK SOMEONE ELSE goes back to it. */
  onBack?: () => void;
}) {
  useOpenSound('trails.open');
  const hikers = state.hikers.filter((h) => h.status !== 'abandoned' && !!treesOf(h));
  const hiker = hikers.find((h) => h.id === hikerId) ?? hikers[0];
  const view = hiker ? trailsView(state, hiker) : [];
  const width = full ? 1600 : WINDOW.width;
  const height = full ? 1000 : WINDOW.height;
  // What a step rolled as it was learned or raised (Golden Crafter), shown until OK.
  const [since, setSince] = useState<number | null>(null);
  if (!hiker) return null;
  const { level, fill } = partyProgress(state);
  // Whose points: the viewer's own, or (the host playing for someone away) that player's.
  const viewer = viewerOf(state);
  const theirs = !!state.coop && ownerOf(state, hiker.id) !== viewer;
  const whosePoints = theirs || !state.coop ? viewer : playerOf(state, hiker.id);
  const points = pointsOf(state, whosePoints);
  const whose = theirs ? theirHikerLabel(state, hiker) : undefined;
  const color = hikerColor(hiker);
  const rolled = since === null ? undefined : rolledSince(state, hiker.id, since);

  return (
    <div
      className={full ? styles.full : styles.backdrop}
      data-dim-on={full ? undefined : ''}
      onClick={full ? undefined : onClose}
    >
      {note && !full && (
        <div className={styles.startNote} style={{ top: (1000 - height) / 2 - 44 }} role="note">
          {note}
        </div>
      )}
      <div
        className={styles.window}
        data-full={full || undefined}
        role="dialog"
        aria-label={`Skill Trails: ${hiker.name}`}
        style={{ width, height }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className={styles.header} style={{ height: HEADER }}>
          <HikerPortrait
            hikerId={hiker.id}
            className={styles.portrait}
            style={{ boxShadow: `0 0 0 3px ${color}` }}
          />
          <div className={styles.titles}>
            <span className={styles.title}>SKILL TRAILS</span>
            <span className={styles.hikerName} style={{ color }}>
              {hiker.name}
            </span>
            {/* A plush at Very low Stuffing (56-custom-black-diamond-and-shop.md, section 24). */}
            {traitsOff(hiker) && (
              <span className={styles.traitsOff} data-traits-off>
                TRAITS OFF · STUFFING {BALANCE.plush.veryLow} OR LESS
              </span>
            )}
          </div>
          {whose && <span className={styles.whose}>{whose}</span>}
          <div className={styles.party} role="tablist" aria-label="Hikers">
            {hikers.map((h) => (
              <button
                key={h.id}
                type="button"
                role="tab"
                aria-selected={h.id === hiker.id}
                aria-label={h.name}
                title={h.name}
                className={styles.partyFace}
                onClick={() => onPickHiker(h.id)}
              >
                <HikerPortrait
                  hikerId={h.id}
                  className={styles.partyPortrait}
                  style={{ boxShadow: `0 0 0 ${h.id === hiker.id ? 3 : 2}px ${hikerColor(h)}` }}
                />
              </button>
            ))}
          </div>
          <div className={styles.level}>
            <span className={styles.levelWord}>PARTY LV {level}</span>
            <span className={styles.levelTrack}>
              <span style={{ width: `${fill * 100}%` }} />
            </span>
            <span className={styles.levelPoints}>
              {state.coop ? (
                <b className={styles.yours}>
                  {whosePoints === viewer
                    ? 'YOUR'
                    : `${playerAt(state.coop, whosePoints).name.toUpperCase()}’S`}{' '}
                  POINTS: {points}
                </b>
              ) : points > 0 ? (
                <>
                  <b>
                    {points} point{points === 1 ? '' : 's'}
                  </b>{' '}
                  to spend
                </>
              ) : (
                'No points to spend'
              )}
            </span>
          </div>
          {onBack && (
            <button type="button" className={styles.back} data-sound="cancel" onClick={onBack}>
              ← PICK SOMEONE ELSE
            </button>
          )}
          <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>

        <TrailsBody
          key={hiker.id}
          view={view}
          fixed={fixedLines(hiker.id, hiker)}
          width={width}
          height={height - HEADER}
          onLearn={(stepId) => {
            setSince(state.nextEventId);
            onAction({ type: 'learnStep', hikerId: hiker.id, stepId });
          }}
          hikerName={hiker.name}
          {...(whose ? { whose } : {})}
        />
        {rolled && <RolledPopup event={rolled} onOk={() => setSince(null)} />}
      </div>
    </div>
  );
}

type RolledEvent = Extract<GameEvent, { kind: 'trait' }> & { popup: { bold: string } };

/** The newest pop-up a step logged for this hiker since the event id, if any. */
function rolledSince(state: GameState, hikerId: string, since: number): RolledEvent | undefined {
  return state.log.findLast(
    (e): e is RolledEvent =>
      e.id >= since && e.kind === 'trait' && e.hikerId === hikerId && !!e.popup,
  );
}

/**
 * "Golden Crafter: Goldie crafts **Food** at Tier II!" (55-medium-fixes-caps-
 * and-the-shop.md, section 32): what a level rolled, as it's bought.
 */
export function RolledPopup({ event, onOk }: { event: RolledEvent; onOk(): void }) {
  const at = event.text.indexOf(event.popup.bold);
  const before = at < 0 ? event.text : event.text.slice(0, at);
  const after = at < 0 ? '' : event.text.slice(at + event.popup.bold.length);
  return (
    <div className={styles.rolledBack} onClick={onOk}>
      <div
        className={styles.rolled}
        role="alertdialog"
        aria-label={event.trait}
        onClick={(e) => e.stopPropagation()}
      >
        <p className={styles.rolledText}>
          {event.trait}: {before}
          {at >= 0 && <b>{event.popup.bold}</b>}
          {after}
        </p>
        <button type="button" className={styles.rolledOk} onClick={onOk} autoFocus>
          OK
        </button>
      </div>
    </div>
  );
}

/**
 * The trails map and the side panel: the hike's Skill Trails, and look-only
 * in the select screen's Paths window (41-phase-12d.md, section 2), where
 * nothing shows a cost and there's nothing to learn.
 */
export function TrailsBody({
  view,
  fixed = [],
  width,
  height,
  onLearn,
  hikerName,
  lookOnly = false,
  whose,
}: {
  view: readonly TreeView[];
  /** Traits built into the hiker, over the map (Two Sizes Too Small; 85, section 6.1). */
  fixed?: readonly FixedLine[];
  /** The map and the side panel together. */
  width: number;
  height: number;
  onLearn?: (stepId: string) => void;
  hikerName: string;
  lookOnly?: boolean;
  /** Another player's hiker (`MOM’S HIKER`): their steps are shown, and nothing's for sale. */
  whose?: string;
}) {
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const mapW = width - SIDE;
  const mapH = height - fixed.length * FIXED;
  const columns = view.length;
  const tiers = Math.max(3, ...view.map((t) => t.steps.length));
  const join = view.some((t) => t.steps.some((s) => s.step.joins));
  const shape = useMemo(
    () => trailMap(mapW, mapH, { columns, tiers, join }),
    [mapW, mapH, columns, tiers, join],
  );
  const namePx = nameSize(
    shape,
    view.map((t) => t.tree.name),
  );
  /** Where a step stands: its column's stop, or where two paths meet (a shared Tier 4). */
  const at = (s: StepView, c: number, k: number) =>
    (s.step.joins && shape.join?.node) || shape.columns[c]!.nodes[k]!;
  const all = view.flatMap((t) => t.steps);
  const selectedId = all.some((s) => s.step.id === picked) ? picked : firstStep(view);
  const selected = all.find((s) => s.step.id === selectedId);
  const trails = (
    <div className={styles.body} style={{ height: mapH }}>
      <div
        className={styles.map}
        style={{ width: mapW, height: mapH }}
        data-edge-window="Skill Trails"
      >
        <svg className={styles.svg} width={mapW} height={mapH} aria-hidden="true">
          <defs>
            {view.map((t, i) => (
              <radialGradient key={t.tree.id} id={`glow-${i}`}>
                <stop offset="0%" stopColor={t.color} stopOpacity={0.34} />
                <stop offset="100%" stopColor={t.color} stopOpacity={0} />
              </radialGradient>
            ))}
          </defs>
          {shape.columns.map((c, i) => (
            <ellipse
              key={i}
              cx={c.x}
              cy={mapH * 0.46}
              rx={mapW * 0.24}
              ry={mapH * 0.52}
              fill={`url(#glow-${i})`}
            />
          ))}
          {shape.contours.map((d, i) => (
            <path key={i} d={d} className={styles.contour} />
          ))}
          {view.map((t, c) =>
            t.steps.map((s, k) =>
              (s.step.joins && shape.join ? shape.join.paths : [shape.columns[c]!.paths[k]!]).map(
                (d, j) => (
                  <path
                    key={`${s.step.id}-${j}`}
                    d={d}
                    className={styles.trail}
                    data-state={s.state}
                    data-tier={s.step.tier}
                    style={{ '--c': t.color } as CSSProperties}
                  />
                ),
              ),
            ),
          )}
          <circle
            cx={shape.trailhead.x}
            cy={shape.trailhead.y}
            r={13}
            className={styles.trailhead}
          />
        </svg>
        <span
          className={styles.trailheadWord}
          style={{ left: shape.trailhead.x, top: shape.trailhead.y + 18 }}
        >
          TRAILHEAD
        </span>
        {/* A gate on the path into a step that waits on party level (39-phase-12c.md, #19). */}
        {view.map((t, c) =>
          t.steps.map((s, k) =>
            s.state === 'notYet' && s.needLevel !== undefined ? (
              <PartyGate
                key={`gate-${s.step.id}`}
                at={(s.step.joins && shape.join?.gate) || shape.columns[c]!.gates[k]!}
                level={s.needLevel}
              />
            ) : null,
          ),
        )}
        {view.map((t, c) => (
          <span
            key={t.tree.id}
            className={styles.treeName}
            data-tree-name=""
            style={{
              left: shape.columns[c]!.x,
              top: shape.columns[c]!.nameY,
              color: t.color,
              fontSize: namePx,
            }}
          >
            {t.tree.name}
          </span>
        ))}
        {view.map((t, c) =>
          t.steps.map((s, k) => (
            <StepBadge
              key={s.step.id}
              step={s}
              at={at(s, c, k)}
              selected={s.step.id === selectedId}
              lookOnly={lookOnly}
              onSelect={() => setPicked(s.step.id)}
            />
          )),
        )}
      </div>
      {selected && (
        <SidePanel
          hikerName={hikerName}
          step={selected}
          lookOnly={lookOnly}
          whose={whose}
          onLearn={() => onLearn?.(selected.step.id)}
        />
      )}
    </div>
  );
  if (!fixed.length) return trails;
  return (
    <>
      {fixed.map((f) => (
        <div
          key={f.id}
          className={styles.fixed}
          data-off={f.endedBy ? '' : undefined}
          style={{ height: FIXED }}
        >
          <span className={styles.fixedTag}>{f.endedBy ? 'OFF' : 'ALWAYS ON'}</span>
          <b className={styles.fixedName}>{f.name}</b>
          <span className={styles.fixedText}>
            {f.endedBy ? `${f.endedBy} ended this.` : f.text}
          </span>
        </div>
      ))}
      {trails}
    </>
  );
}

/** A badge's shape, color and icon (or class glyph); an upgrade is smaller with its II/III tag. */
export function TrailBadgeIcon({
  look,
  size,
  dim = false,
}: {
  look: StepLook;
  size: number;
  dim?: boolean;
}) {
  const icon = traitIconUrl(look.step.id);
  const vars = {
    '--c': look.color,
    '--fill': dim ? '#1F2624' : shade(look.color, 0.38),
    '--s': `${size}px`,
  } as CSSProperties;
  return (
    <span className={styles.icon} data-shape={look.shape} data-dim={dim || undefined} style={vars}>
      <span className={styles.face}>
        {icon ? (
          <span
            className={styles.art}
            style={{ maskImage: `url(${icon})`, WebkitMaskImage: `url(${icon})` }}
          />
        ) : (
          <Glyph
            path={CLASS_GLYPHS[look.cls]}
            size={size * 0.48}
            color="var(--c)"
            strokeWidth={2.2}
          />
        )}
      </span>
      {look.tag && <span className={styles.tag}>{look.tag}</span>}
    </span>
  );
}

function StepBadge({
  step,
  at,
  selected,
  lookOnly,
  onSelect,
}: {
  step: StepView;
  at: { x: number; y: number };
  selected: boolean;
  /** The Paths window: no costs. */
  lookOnly: boolean;
  onSelect(): void;
}) {
  const upgrade = step.step.step === 'upgrade';
  return (
    <button
      type="button"
      className={styles.step}
      data-edge-card={step.step.name}
      data-state={step.state}
      data-selected={selected || undefined}
      data-upgrade={upgrade || undefined}
      data-tier={step.step.tier}
      style={{ left: at.x, top: at.y, '--c': step.look.color } as CSSProperties}
      aria-pressed={selected}
      aria-label={`${step.step.name}, ${step.look.stepWord}. ${
        step.state === 'learned'
          ? step.levels > 1
            ? `Learned, level ${step.level} of ${step.levels}.`
            : 'Learned.'
          : step.needLevel
            ? `Party level ${step.needLevel}.`
            : lookOnly
              ? ''
              : `${step.cost} points.`
      }`}
      // The next level, on hover (26-fixes-and-wyatt-trees.md, section 5.1).
      title={step.next ? `Next level: ${stepText(step.next.step)}` : undefined}
      onClick={onSelect}
    >
      {upgrade && <span className={styles.arrow} aria-hidden="true" />}
      <TrailBadgeIcon
        look={step.look}
        size={step.step.tier === 4 ? 70 : upgrade ? 46 : 62}
        dim={step.state === 'notYet'}
      />
      <span className={styles.label}>
        <span className={styles.stepName}>{step.step.name}</span>
        <span className={styles.stepWord}>{step.look.stepWord}</span>
      </span>
      {step.state === 'open' && !lookOnly && (
        <span className={styles.cost}>
          {step.cost} {step.cost === 1 ? 'PT' : 'PTS'}
        </span>
      )}
      {step.levels > 1 && (
        <span className={styles.pips} aria-hidden="true" data-pips="">
          {Array.from({ length: step.levels }, (_, i) => (
            <span key={i} data-on={i < step.level || undefined} />
          ))}
        </span>
      )}
    </button>
  );
}

/** A wooden gate across the trail, with its sign: PARTY LEVEL N. */
function PartyGate({ at, level }: { at: { x: number; y: number }; level: number }) {
  return (
    <span
      className={styles.gate}
      style={{ left: at.x, top: at.y }}
      role="img"
      aria-label={`Gate: opens at party level ${level}`}
    >
      <svg width="64" height="30" viewBox="0 0 64 30" aria-hidden="true">
        <rect x="2" y="2" width="6" height="27" rx="1.5" />
        <rect x="56" y="2" width="6" height="27" rx="1.5" />
        <rect x="8" y="8" width="48" height="4" />
        <rect x="8" y="18" width="48" height="4" />
        <path d="M10 22 L54 8" />
      </svg>
      <span className={styles.gateSign}>PARTY LEVEL {level}</span>
    </span>
  );
}

/** "On: …" and "Off: …" for a toggle; otherwise the text, with what changed in yellow. */
export function StepText({
  step,
}: {
  step: Pick<StepView['step'], 'kind' | 'text' | 'on' | 'off' | 'changed'>;
}) {
  const paras =
    step.kind === 'toggle'
      ? [
          { label: 'On:', text: step.on ?? '' },
          { label: 'Off:', text: step.off ?? '' },
        ]
      : [{ label: '', text: stepText(step) }];
  // A toggle's changes are written "off: …" in the data; only the text after the colon is matched.
  const changed = (step.changed ?? []).map((c) => c.replace(/^(on|off): /, ''));
  return (
    <>
      {paras.map((p) => (
        <p key={p.label} className={styles.text}>
          {p.label && <b>{p.label} </b>}
          {marked(p.text, changed).map((part, i) =>
            part.changed ? (
              <span key={i} className={styles.changed}>
                {part.text}
              </span>
            ) : (
              <span key={i}>{part.text}</span>
            ),
          )}
        </p>
      ))}
    </>
  );
}

function SidePanel({
  hikerName,
  step,
  lookOnly,
  whose,
  onLearn,
}: {
  hikerName: string;
  step: StepView;
  lookOnly: boolean;
  whose: string | undefined;
  onLearn(): void;
}) {
  const learned = step.state === 'learned';
  // Planning by day: everything else is fine, but Learn waits for night or a station.
  const why = step.reason;
  const canLearn = !learned && !why;
  const next = learned ? step.next : undefined;
  return (
    <aside className={styles.side} style={{ width: SIDE }} aria-label={step.step.name}>
      <TrailBadgeIcon look={step.look} size={78} />
      <h2 className={styles.sideName}>{step.step.name}</h2>
      <span className={styles.sideTree} style={{ color: step.look.color }}>
        {step.look.tree.name}
      </span>
      {/* "UPGRADE · 3 LEVELS · PARTY LEVEL 4" (42-phase-12e.md, section 11). */}
      <span className={styles.sideLevel}>
        {[
          step.look.stepWord.toUpperCase(),
          ...(step.levels > 1 ? [`${step.levels} LEVELS`] : []),
          ...(unlockLevel(step.base) > 0 ? [`PARTY LEVEL ${unlockLevel(step.base)}`] : []),
        ].join(' · ')}
      </span>
      {/* Every level as a small card, with what's new at it in yellow. */}
      <div
        className={styles.sideText}
        style={
          {
            '--learned-text': BALANCE.ui.levelBoxes.learnedText,
            '--later-text': BALANCE.ui.levelBoxes.laterText,
          } as CSSProperties
        }
      >
        {levelCards(step, lookOnly).map((c) => (
          <div key={c.n} className={styles.levelCard} data-state={c.state}>
            <span className={styles.levelHead}>
              <span>LEVEL {c.n}</span>
              {c.chip && (
                <span className={styles.levelChip} data-state={c.state}>
                  {c.state === 'later' && (
                    <Icon name="lock" size={10} strokeWidth={2.5} color="currentColor" />
                  )}
                  {c.chip}
                </span>
              )}
            </span>
            <StepText step={c.words} />
          </div>
        ))}
      </div>
      {/* What a rolling step rolled (Golden Crafter): "Tier II: Food, Tools". */}
      {step.note && <span className={styles.note}>{step.note}</span>}
      <span className={styles.newKey}>
        <i aria-hidden="true" /> New at this level
      </span>
      <div className={styles.learnBox}>
        {lookOnly ? (
          // The Paths window: nothing to buy, only when it opens.
          <span className={styles.why}>
            {step.needLevel
              ? `Opens at party level ${step.needLevel}.${step.needs ? ` ${step.needs}` : ''}`
              : (step.needs ??
                (step.step.tier === 1
                  ? 'A starting trait.'
                  : 'Opens once the step before it is learned.'))}
          </span>
        ) : whose && !(learned && !next) ? (
          // Another player's hiker: only they can learn it.
          <span className={styles.whose}>{whose}</span>
        ) : next && why === ALL_KNOWN ? (
          // A repeat with nothing left to learn (Follows the Instructions; 58, section 4).
          <button type="button" className={styles.learn} disabled>
            {ALL_KNOWN}
          </button>
        ) : next ? (
          <>
            {why && <span className={styles.why}>{why}</span>}
            <button
              type="button"
              className={styles.learn}
              disabled={!!why}
              onClick={onLearn}
              aria-label={`Raise ${step.step.name} to level ${step.level + 1} for ${next.cost} points (${hikerName})`}
            >
              {/* "LEVEL 3 · 2 POINTS" (55-game-text.md, Part C): a level's cost can differ. */}
              LEVEL {step.level + 1} · {next.cost} POINT{next.cost === 1 ? '' : 'S'}
            </button>
          </>
        ) : learned ? (
          <span className={styles.learned}>LEARNED</span>
        ) : (
          <>
            {why && <span className={styles.why}>{why}</span>}
            <button
              type="button"
              className={styles.learn}
              disabled={!canLearn}
              onClick={onLearn}
              aria-label={`Learn ${step.step.name} for ${step.cost} points (${hikerName})`}
            >
              LEARN{' '}
              <span>
                {step.cost} point{step.cost === 1 ? '' : 's'}
              </span>
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
