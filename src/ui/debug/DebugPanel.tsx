/**
 * The dev-only debug panel (CLAUDE.md "How to work"), toggled with the
 * backtick key. Always available with the dev server; on the live site only
 * when the address has ?debug.
 *
 * Tools: a new game from a seed, the run clock, sound, phases, revealing the map,
 * stats, resources, traits, the next scavenge, Abundance, conditions,
 * challenges, weather and tonight's night event.
 */
import { clearCrash, crashText, useLastCrash } from '../summit/crashRecord';
import {
  forceSafeBoard,
  SUMMIT_SAMPLES,
  summitPreview,
  useForceSafeBoard,
  type SummitSample,
} from '../summit/summitPreview';
import { useState } from 'react';
import { CARDS, CONDITIONS, ITEMS, SCAVENGE_CARDS, SCAVENGE_CARD_ORDER } from '../../content';
import { WEATHERS, WEATHER_IDS } from '../../content/weather';
import { RESOURCES } from '../../content/resources';
import { WONDER_BY_ID } from '../../content/wonders';
import { STATION_THEMES } from '../../content/stations';
import { PRESENT_WRAPPINGS, presentName } from '../../content/items/presents';
import { NIGHT_CREATURES, NIGHT_CREATURE_BY_ID } from '../../content/nightEvents';
import { BALANCE } from '../../config/balance';
import { injuryLimit } from '../../config/difficulty';
import { BIOMES } from '../../content/biomes';
import { runBiomes, slotsFor } from '../../engine/run';
import { monsterRests } from '../../engine/challenges/woodsMonster';
import {
  PHASES,
  adjacentTileIds,
  isRevealed,
  wonderTile,
  STAT_NAMES,
  CRAFT_TYPES,
  PRESENT_GRADES,
  SPECIAL_SPACES,
  type Action,
  type BiomeId,
  type HikerId,
  type InjurySource,
  type CardDef,
  type GameState,
  type StationThemeId,
  type Hiker,
  type ItemTypeName,
  type PresentGrade,
  type ScavengeCardType,
  type SpecialSpace,
} from '../../engine';
import { gameStore } from '../app/gameStore';
import { emptyPercent } from '../panels/abundanceLook';
import { OPEN_WONDER_EVENT } from '../wonder/WonderWindow';
import { TestHikerPicker, TraitTools } from './DebugTraits';
import { MapLookTools } from './MapLookTools';
import { EdgeTest } from './EdgeTest';
import { DebugRunClock } from './DebugRunClock';
import { DebugSound } from './DebugSound';
import { SimplifyTools } from './DebugSimplify';
import { TrailsTools } from './DebugTrails';
import styles from './DebugPanel.module.css';
import { useBacktickToggle } from './useBacktickToggle';
import { MemoryLine } from './memoryStats';
import { SuddenEnding } from './SuddenEnding';

const PHASE_NAMES = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' } as const;

interface DebugPanelProps {
  state: GameState;
  onQuit(): void;
  /** Starts a new game with this seed (the same seed always gives the same trail). */
  onNewGame(seed: number): void;
  /** Starts a new game with these test hikers (Phase 10a). */
  onNewTestHike(ids: string[]): void;
}

export function DebugPanel({ state, onQuit, onNewGame, onNewTestHike }: DebugPanelProps) {
  const [open, setOpen] = useBacktickToggle();
  const [message, setMessage] = useState('');
  const [seed, setSeed] = useState(String(state.seed));

  if (!open) return null;

  const run = (action: Action) => {
    const result = gameStore.dispatch(action);
    setMessage(result.ok ? '' : result.reason);
  };

  return (
    // The debug panel stays quiet, so the Sound tab's play buttons are heard alone.
    <aside className={styles.panel} aria-label="Debug panel" data-sound="none">
      <header className={styles.header}>
        <span className={styles.title}>DEBUG</span>
        <span className={styles.meta}>
          Seed {state.seed} · Day {state.day} · {PHASE_NAMES[state.phase]}
        </span>
        {/* The page's memory (71-phone-select-and-audit.md, section 7). */}
        <MemoryLine className={styles.meta} />
        <button type="button" className={styles.close} onClick={() => setOpen(false)}>
          Close
        </button>
      </header>

      <section className={styles.group}>
        <h3 className={styles.heading}>Game</h3>
        <div className={styles.row}>
          <label className={styles.note}>
            Seed{' '}
            <input
              className={styles.seed}
              type="number"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
            />
          </label>
          <button
            type="button"
            className={styles.button}
            onClick={() => {
              const n = Number.parseInt(seed, 10);
              if (Number.isFinite(n)) onNewGame(n);
              else setMessage('Type a whole number for the seed.');
            }}
          >
            New game with this seed
          </button>
        </div>
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Run clock</h3>
        <DebugRunClock state={state} />
      </section>

      <details className={styles.group}>
        <summary className={styles.heading}>Sound</summary>
        <DebugSound />
      </details>

      <section className={styles.group}>
        <h3 className={styles.heading}>Phase</h3>
        <div className={styles.row}>
          <button type="button" className={styles.button} onClick={() => run({ type: 'endPhase' })}>
            Next phase (normal rules)
          </button>
        </div>
        <div className={styles.row}>
          <span className={styles.note}>Skip to, without drains:</span>
          {PHASES.map((phase) => (
            <button
              key={phase}
              type="button"
              className={styles.button}
              aria-pressed={state.phase === phase}
              onClick={() => run({ type: 'debug', op: { kind: 'skipToPhase', phase } })}
            >
              {PHASE_NAMES[phase]}
            </button>
          ))}
        </div>
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Map</h3>
        <div className={styles.row}>
          <button
            type="button"
            className={styles.button}
            onClick={() => run({ type: 'debug', op: { kind: 'revealMap' } })}
          >
            Reveal map
          </button>
          <button type="button" className={styles.button} onClick={onQuit}>
            Back to the menu
          </button>
        </div>
        <div className={styles.row}>
          <button
            type="button"
            className={styles.button}
            onClick={() => run({ type: 'debug', op: { kind: 'nearCheckpoint' } })}
          >
            Everyone near the checkpoint
          </button>
          <select
            className={styles.button}
            aria-label="Section"
            value={state.sectionIndex}
            onChange={(e) =>
              run({ type: 'debug', op: { kind: 'sectionIndex', index: Number(e.target.value) } })
            }
          >
            {runBiomes(state).map((_, i) => (
              <option key={i} value={i}>
                Section {i + 1}
                {i === runBiomes(state).length - 1 ? ' (summit)' : ''}
              </option>
            ))}
          </select>
        </div>
        {/* This run's biomes (43-phase-12f.md, section 4): one select per slot. */}
        <div className={styles.row}>
          {/* 2 or 3, by the hike's length (54, section 3.1). */}
          {slotsFor(state.length).map((options, slot) => (
            <select
              key={slot}
              className={styles.button}
              aria-label={`Biome ${slot + 1}`}
              value={runBiomes(state)[slot] ?? options[0]}
              onChange={(e) =>
                run({
                  type: 'debug',
                  op: { kind: 'setRunBiome', slot, biome: e.target.value as BiomeId },
                })
              }
            >
              {options.map((b) => (
                <option key={b} value={b}>
                  {slot + 1}: {BIOMES[b].name}
                </option>
              ))}
            </select>
          ))}
        </div>
        <div className={styles.row}>
          {(['merchant', 'trader'] as const).map((feature) => {
            const at = state.hikers.find((h) => h.status === 'active');
            const tile = at ? state.section.tiles[at.tileId] : undefined;
            return (
              <button
                key={feature}
                type="button"
                className={styles.button}
                disabled={!at || tile?.kind !== 'normal'}
                title="On the first active hiker’s tile (a plain tile), with fresh wares"
                onClick={() =>
                  at &&
                  run({ type: 'debug', op: { kind: 'setFeature', tileId: at.tileId, feature } })
                }
              >
                {feature === 'merchant' ? 'Merchant here' : 'Trader here'}
              </button>
            );
          })}
        </div>
      </section>

      <MapLookTools state={state} />

      <TrailsTools state={state} onApply={run} />
      <SimplifyTools state={state} onApply={run} />

      <EdgeTest state={state} onApply={run} />

      <StationDebug state={state} run={run} />
      <SummitDebug />

      <section className={styles.group}>
        <h3 className={styles.heading}>Stats</h3>
        <StatsEditor hikers={state.hikers} limit={injuryLimit(state)} onApply={run} />
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Inventory</h3>
        <div className={styles.row}>
          <button
            type="button"
            className={styles.button}
            onClick={() => {
              for (const h of state.hikers) {
                const resources: Record<string, number> = {};
                for (let i = 0; i < 5; i++) {
                  const r = RESOURCES[Math.floor(Math.random() * RESOURCES.length)];
                  if (r) resources[r.id] = (resources[r.id] ?? 0) + 1;
                }
                run({ type: 'debug', op: { kind: 'giveResources', hikerId: h.id, resources } });
              }
            }}
          >
            Give everyone 5 random resources
          </button>
          <button
            type="button"
            className={styles.button}
            onClick={() => {
              // One of every resource, split across the party, to check the art.
              const per = Math.ceil(RESOURCES.length / state.hikers.length);
              state.hikers.forEach((h, i) => {
                const resources = Object.fromEntries(
                  RESOURCES.slice(i * per, (i + 1) * per).map((r) => [r.id, 1]),
                );
                run({ type: 'debug', op: { kind: 'giveResources', hikerId: h.id, resources } });
              });
            }}
          >
            Give one of every resource
          </button>
        </div>
        <ItemGiver hikers={state.hikers} onApply={run} />
        <PresentDebug hikers={state.hikers} onApply={run} />
        <CraftDebug hikers={state.hikers} onApply={run} />
        <div className={styles.row}>
          <a className={styles.button} href="#debug-items">
            Every item card
          </a>
        </div>
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Traits</h3>
        <TraitTools state={state} onApply={run} />
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Test hikers</h3>
        <TestHikerPicker onStart={onNewTestHike} />
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Next scavenge</h3>
        <NextDeal state={state} onApply={run} />
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Abundance</h3>
        <AbundanceEditor key={state.abundance} abundance={state.abundance} onApply={run} />
        <div className={styles.row}>
          <a className={styles.button} href="#debug-cards">
            Card gallery and odds
          </a>
        </div>
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Conditions</h3>
        <ConditionEditor hikers={state.hikers} onApply={run} />
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Passing out</h3>
        <PassOutTools state={state} onApply={run} />
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Injuries</h3>
        <HurtTools state={state} onApply={run} />
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Night event</h3>
        <NightTools state={state} onApply={run} />
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>Challenges</h3>
        <ChallengeTools state={state} onApply={run} />
        <div className={styles.row}>
          <a className={styles.button} href="#debug-challenges">
            Every challenge and Trial
          </a>
          <a className={styles.button} href="#debug-booklet">
            The booklet’s pages
          </a>
        </div>
      </section>

      {message && <p className={styles.message}>{message}</p>}
      <p className={styles.hint}>Press ` (backtick) to hide.</p>
    </aside>
  );
}

const STAT_LABEL = { energy: 'Energy', appetite: 'Appetite', morale: 'Morale' } as const;

const ORDER = { challenge: 0, trial: 1, opportunity: 2 } as const;

/**
 * Open any challenge on a hiker's tile (for the hikers there), show the rolled
 * numbers in the pop-up, or switch challenges off to test other things.
 */
function ChallengeTools({ state, onApply }: { state: GameState; onApply(action: Action): void }) {
  const [hikerId, setHikerId] = useState(state.hikers[0]?.id ?? '');
  const [cardId, setCardId] = useState('flies');
  const [special, setSpecial] = useState<SpecialSpace | 'none'>('extreme');
  const hiker = state.hikers.find((h) => h.id === hikerId);
  const wonder = wonderTile(state);
  // A connected tile nobody has landed on, whose card isn't known yet.
  const nextUnknown = hiker
    ? adjacentTileIds(state.section, hiker.tileId).find((id) => {
        const t = state.section.tiles[id];
        return t && t.kind === 'normal' && !t.visited && (!t.revealedCard || t.revealedCard.hidden);
      })
    : undefined;
  const cards = Object.values(CARDS)
    .filter((c) => c.kind !== 'trial' || c.goal.kind !== 'off')
    .sort(
      (a, b) => ORDER[a.kind] - ORDER[b.kind] || a.tier - b.tier || a.name.localeCompare(b.name),
    );
  const label = (c: CardDef) =>
    c.kind === 'opportunity'
      ? `Opportunity · ${c.name}`
      : c.kind === 'trial'
        ? `Trial · ${c.name}`
        : `${tier[c.tier]} · ${c.name} (${c.risk ? 'risk' : c.scope === 'party' ? 'party' : 'each'})`;
  const openSpace = (space: 'choice' | 'challenge' | 'extreme' | 'opportunity') =>
    hiker && onApply({ type: 'debug', op: { kind: 'openSpace', tileId: hiker.tileId, space } });
  // A connected tile nobody has landed on (any card): it becomes a special space.
  const nextTile = hiker
    ? adjacentTileIds(state.section, hiker.tileId).find((id) => {
        const t = state.section.tiles[id];
        return t && t.kind === 'normal' && !t.visited;
      })
    : undefined;
  const crates = (extreme: boolean) =>
    hiker && onApply({ type: 'debug', op: { kind: 'offerCrates', tileId: hiker.tileId, extreme } });
  const tier = { 1: 'I', 2: 'II', 3: 'III' } as const;
  return (
    <>
      <div className={styles.row}>
        <select
          className={styles.button}
          value={cardId}
          onChange={(e) => setCardId(e.target.value)}
          aria-label="Challenge"
        >
          {cards.map((c) => (
            <option key={c.id} value={c.id}>
              {label(c)}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.row}>
        <select
          className={styles.button}
          value={hikerId}
          onChange={(e) => setHikerId(e.target.value)}
          aria-label="On this hiker’s tile"
        >
          {state.hikers.map((h) => (
            <option key={h.id} value={h.id}>
              On {h.name}’s tile
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.button}
          disabled={!hiker}
          onClick={() =>
            hiker &&
            onApply({
              type: 'debug',
              op: { kind: 'openChallenge', cardId, tileId: hiker.tileId },
            })
          }
        >
          Trigger a challenge here
        </button>
      </div>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.button}
          disabled={!nextUnknown}
          onClick={() =>
            nextUnknown &&
            onApply({ type: 'debug', op: { kind: 'revealCard', tileId: nextUnknown } })
          }
        >
          Reveal a card next to them
        </button>
      </div>
      <div className={styles.row}>
        <span className={styles.note}>
          Woods Monster: {state.debugMonster ? 'on the next unseen card' : 'by chance'}
          {monsterRests(state)
            ? ` (rests until day ${(state.woodsMonsterDay ?? 0) + BALANCE.woodsMonster.restDays})`
            : ''}
        </span>
        <button
          type="button"
          className={styles.button}
          onClick={() =>
            onApply({ type: 'debug', op: { kind: 'forceMonster', on: !state.debugMonster } })
          }
        >
          {state.debugMonster ? 'Back to chance' : 'Next unseen card is him'}
        </button>
      </div>
      <div className={styles.row}>
        <span className={styles.note}>
          Wonder:{' '}
          {wonder
            ? `${WONDER_BY_ID[wonder.wonder?.id ?? '']?.name ?? '?'} on ${wonder.id}`
            : 'none'}
        </span>
        <button
          type="button"
          className={styles.button}
          disabled={!wonder || isRevealed(wonder.wonder)}
          onClick={() => onApply({ type: 'debug', op: { kind: 'revealWonder' } })}
        >
          Reveal it
        </button>
        <button
          type="button"
          className={styles.button}
          disabled={!wonder}
          onClick={() =>
            wonder && onApply({ type: 'debug', op: { kind: 'gatherAt', tileId: wonder.id } })
          }
        >
          Everyone there
        </button>
        <button
          type="button"
          className={styles.button}
          disabled={!wonder || !isRevealed(wonder.wonder)}
          onClick={() => window.dispatchEvent(new Event(OPEN_WONDER_EVENT))}
        >
          Open it
        </button>
      </div>
      <div className={styles.row}>
        <span className={styles.note}>Or a space here:</span>
        <button type="button" className={styles.button} onClick={() => openSpace('choice')}>
          Choice
        </button>
        <button type="button" className={styles.button} onClick={() => openSpace('challenge')}>
          Challenge
        </button>
        <button type="button" className={styles.button} onClick={() => openSpace('extreme')}>
          Extreme
        </button>
        <button type="button" className={styles.button} onClick={() => openSpace('opportunity')}>
          Opportunity
        </button>
      </div>
      <div className={styles.row}>
        <span className={styles.note}>Next tile{nextTile ? ` (${nextTile})` : ''}:</span>
        <select
          className={styles.button}
          value={special}
          onChange={(e) => setSpecial(e.target.value as SpecialSpace | 'none')}
          aria-label="Special space"
        >
          {SPECIAL_SPACES.map((sp) => (
            <option key={sp} value={sp}>
              {sp}
            </option>
          ))}
          <option value="none">plain</option>
        </select>
        <button
          type="button"
          className={styles.button}
          disabled={!nextTile}
          onClick={() =>
            nextTile &&
            onApply({
              type: 'debug',
              op: {
                kind: 'setSpecial',
                tileId: nextTile,
                special: special === 'none' ? null : special,
              },
            })
          }
        >
          Make it that space
        </button>
      </div>
      <div className={styles.row}>
        <span className={styles.note}>Reward crates here:</span>
        <button
          type="button"
          className={styles.button}
          disabled={!!state.crates}
          onClick={() => crates(false)}
        >
          Crates
        </button>
        <button
          type="button"
          className={styles.button}
          disabled={!!state.crates}
          onClick={() => crates(true)}
        >
          Extreme crates
        </button>
      </div>
      <div className={styles.row}>
        <span className={styles.note}>Section tier:</span>
        {([1, 2, 3] as const).map((t) => (
          <button
            key={t}
            type="button"
            className={styles.button}
            aria-pressed={state.section.tier === t}
            onClick={() => onApply({ type: 'debug', op: { kind: 'setTier', tier: t } })}
          >
            {tier[t]}
          </button>
        ))}
        <button
          type="button"
          className={styles.button}
          aria-pressed={!!state.snowy}
          onClick={() => onApply({ type: 'debug', op: { kind: 'setSnowy', on: !state.snowy } })}
        >
          Snowy section
        </button>
      </div>
      <div className={styles.row}>
        <span className={styles.note}>Weather:</span>
        {WEATHER_IDS.map((w) => (
          <button
            key={w}
            type="button"
            className={styles.button}
            aria-pressed={state.weather.today === w}
            onClick={() =>
              onApply({
                type: 'debug',
                op: { kind: 'setWeather', weather: w, hold: !!state.weather.hold },
              })
            }
          >
            {WEATHERS[w].name}
          </button>
        ))}
      </div>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.button}
          aria-pressed={!!state.weather.hold}
          onClick={() =>
            onApply({
              type: 'debug',
              op: { kind: 'setWeather', weather: state.weather.today, hold: !state.weather.hold },
            })
          }
        >
          Hold the weather
        </button>
        <span className={styles.note}>
          Ahead:{' '}
          {state.weather.ahead
            .slice(0, 3)
            .map((w) => WEATHERS[w].name)
            .join(', ')}
        </span>
      </div>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.button}
          aria-pressed={!!state.debugRolls}
          onClick={() =>
            onApply({ type: 'debug', op: { kind: 'showRolls', on: !state.debugRolls } })
          }
        >
          Show rolls
        </button>
        <button
          type="button"
          className={styles.button}
          aria-pressed={!state.noChallenges}
          onClick={() =>
            onApply({ type: 'debug', op: { kind: 'setChallenges', on: !!state.noChallenges } })
          }
        >
          Challenges {state.noChallenges ? 'off' : 'on'}
        </button>
      </div>
    </>
  );
}

/**
 * Tonight's night event: pick its tier or creature and a hiker it surely hits
 * (unless they're safe), for tonight's camp or right now.
 */
function NightTools({ state, onApply }: { state: GameState; onApply(action: Action): void }) {
  const [what, setWhat] = useState('random');
  const [hit, setHit] = useState('');
  const forced = state.debugNight;
  const op = () => {
    const tier = what.startsWith('t') ? (Number(what.slice(1)) as 1 | 2 | 3) : undefined;
    const creatureId = what.startsWith('c:') ? what.slice(2) : undefined;
    return {
      kind: 'forceNight' as const,
      ...(tier ? { tier } : {}),
      ...(creatureId ? { creatureId } : {}),
      ...(hit ? { hit } : {}),
    };
  };
  const set = forced
    ? [
        forced.creatureId
          ? NIGHT_CREATURE_BY_ID[forced.creatureId]?.name
          : forced.tier
            ? `Tier ${forced.tier}`
            : 'Random',
        forced.hit ? `hits ${state.hikers.find((h) => h.id === forced.hit)?.name}` : '',
      ]
        .filter(Boolean)
        .join(', ')
    : 'random';
  return (
    <>
      <div className={styles.row}>
        <select
          className={styles.button}
          value={what}
          onChange={(e) => setWhat(e.target.value)}
          aria-label="Tier or creature"
        >
          <option value="random">Random tier</option>
          {([1, 2, 3] as const).map((t) => (
            <optgroup key={t} label={`Tier ${t}`}>
              <option value={`t${t}`}>Any Tier {t}</option>
              {NIGHT_CREATURES.filter((c) => c.tier === t).map((c) => (
                <option key={c.id} value={`c:${c.id}`}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <select
          className={styles.button}
          value={hit}
          onChange={(e) => setHit(e.target.value)}
          aria-label="Hiker it hits"
        >
          <option value="">Hits by chance</option>
          {state.hikers.map((h) => (
            <option key={h.id} value={h.id}>
              Hits {h.name}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.button}
          onClick={() => onApply({ type: 'debug', op: op() })}
        >
          Set for tonight
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            onApply({ type: 'debug', op: op() });
            onApply({ type: 'debug', op: { kind: 'runNight' } });
          }}
        >
          Run it now
        </button>
        <span className={styles.note}>Tonight: {set}</span>
      </div>
    </>
  );
}

/**
 * Pass a hiker out (the level's injury limit) or wake them (one below it),
 * and set how many nights alone they have left before they abandon the hike.
 */
/** The debug panel's causes for Hurt hiker: one of each injury source (59, section 1). */
const HURT_CAUSES: readonly { label: string; cause: string; source: InjurySource }[] = [
  {
    label: 'Falling Rocks',
    cause: 'Falling Rocks',
    source: { kind: 'minigame', id: 'fallingRocks' },
  },
  { label: 'A card', cause: 'Wrong Turn', source: { kind: 'card', id: 'debug' } },
  { label: 'The Bears (night)', cause: 'bears', source: { kind: 'night', id: 'bears' } },
  { label: 'Robber (night)', cause: 'robber', source: { kind: 'night', id: 'robber' } },
  { label: 'Appetite hit 0', cause: 'appetite hit 0', source: { kind: 'stat', id: 'appetite' } },
  { label: 'Bleeding', cause: 'Bleeding', source: { kind: 'condition', id: 'bleeding' } },
  { label: 'Their choice', cause: 'Submit to injury', source: { kind: 'choice' } },
];

/** Hurt a hiker (or everyone at once) through addInjury, to see the flash and the party's slots. */
function HurtTools({ state, onApply }: { state: GameState; onApply(action: Action): void }) {
  const [hikerId, setHikerId] = useState(state.hikers[0]?.id ?? '');
  const [pick, setPick] = useState(0);
  const { cause, source } = HURT_CAUSES[pick] ?? HURT_CAUSES[0]!;
  const hurt = (id: HikerId) =>
    onApply({ type: 'debug', op: { kind: 'hurt', hikerId: id, cause, source } });
  const party = state.partyInjuries;
  return (
    <div className={styles.row}>
      <select
        className={styles.button}
        value={hikerId}
        onChange={(e) => setHikerId(e.target.value)}
        aria-label="Hiker to hurt"
      >
        {state.hikers.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </select>
      <select
        className={styles.button}
        value={pick}
        onChange={(e) => setPick(Number(e.target.value))}
        aria-label="What hurt them"
      >
        {HURT_CAUSES.map((c, i) => (
          <option key={c.label} value={i}>
            {c.label}
          </option>
        ))}
      </select>
      <button type="button" className={styles.button} onClick={() => hurt(hikerId)}>
        Hurt hiker
      </button>
      <button
        type="button"
        className={styles.button}
        onClick={() =>
          onApply({
            type: 'debug',
            op: { kind: 'hurtAll', cause, source },
          })
        }
      >
        Hurt everyone
      </button>
      {party && <span className={styles.note}>Party slots: {party.filled}</span>}
    </div>
  );
}

function PassOutTools({ state, onApply }: { state: GameState; onApply(action: Action): void }) {
  const [hikerId, setHikerId] = useState(state.hikers[0]?.id ?? '');
  const [nights, setNights] = useState(1);
  const h = state.hikers.find((x) => x.id === hikerId);
  const out = injuryLimit(state);
  const set = (injuries: number) =>
    onApply({ type: 'debug', op: { kind: 'setStats', hikerId, stats: {}, injuries } });
  return (
    <>
      <div className={styles.row}>
        <select
          className={styles.button}
          value={hikerId}
          onChange={(e) => setHikerId(e.target.value)}
          aria-label="Hiker to pass out or wake"
        >
          {state.hikers.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.button}
          disabled={h?.status !== 'active'}
          onClick={() => set(out)}
        >
          Pass out
        </button>
        <button
          type="button"
          className={styles.button}
          disabled={h?.status !== 'passedOut'}
          onClick={() => set(out - 1)}
        >
          Wake
        </button>
      </div>
      <div className={styles.row}>
        <input
          className={styles.number}
          type="number"
          min={1}
          max={9}
          value={nights}
          onChange={(e) => setNights(Math.max(1, Number(e.target.value) || 1))}
          aria-label="Nights left"
        />
        <button
          type="button"
          className={styles.button}
          disabled={h?.status !== 'passedOut'}
          onClick={() => onApply({ type: 'debug', op: { kind: 'setCountdown', hikerId, nights } })}
        >
          Set nights left
        </button>
        <span className={styles.note}>
          {h?.status === 'passedOut' ? `Now: ${h.countdown ?? '?'}` : h?.status}
        </span>
      </div>
    </>
  );
}

/** Put any item in a hiker's bag (medical items first: they're the ones that work now). */
/** Crafting: a hiker's tier for one type (the workbench, Phase 9), and any blueprint. */
function CraftDebug({ hikers, onApply }: { hikers: Hiker[]; onApply(action: Action): void }) {
  const [hikerId, setHikerId] = useState(hikers[0]?.id ?? '');
  const [itemType, setItemType] = useState<ItemTypeName>('tool');
  const [tier, setTier] = useState(2);
  const [itemId, setItemId] = useState('shovel');
  const blueprints = Object.values(ITEMS)
    .filter((i) => i.recipe)
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <div className={styles.row}>
        <select
          className={styles.button}
          value={hikerId}
          onChange={(e) => setHikerId(e.target.value)}
          aria-label="Hiker for crafting"
        >
          {hikers.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
        <select
          className={styles.button}
          value={itemType}
          onChange={(e) => setItemType(e.target.value as ItemTypeName)}
          aria-label="Item type"
        >
          {CRAFT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          className={styles.button}
          value={tier}
          onChange={(e) => setTier(Number(e.target.value))}
          aria-label="Craft tier"
        >
          {[1, 2, 3, 4].map((t) => (
            <option key={t} value={t}>
              Tier {t}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.button}
          onClick={() =>
            onApply({ type: 'debug', op: { kind: 'setCraftTier', hikerId, itemType, tier } })
          }
        >
          Set craft tier
        </button>
      </div>
      <div className={styles.row}>
        <select
          className={styles.button}
          value={itemId}
          onChange={(e) => setItemId(e.target.value)}
          aria-label="Blueprint"
        >
          {blueprints.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name} · {i.type} · Tier {i.tier}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.button}
          onClick={() =>
            onApply({ type: 'debug', op: { kind: 'learnBlueprint', hikerId, itemId } })
          }
        >
          Learn blueprint
        </button>
      </div>
    </>
  );
}

function ItemGiver({ hikers, onApply }: { hikers: Hiker[]; onApply(action: Action): void }) {
  const [hikerId, setHikerId] = useState(hikers[0]?.id ?? '');
  const [itemId, setItemId] = useState('bandages');
  // 0 rolls the plain curve.
  const [quality, setQuality] = useState(0);
  // Presents have their own row (a wrapping and a grade).
  const items = Object.values(ITEMS)
    .filter((i) => i.type !== 'present')
    .sort((a, b) => Number(!a.use) - Number(!b.use) || a.name.localeCompare(b.name));
  return (
    <div className={styles.row}>
      <select
        className={styles.button}
        value={hikerId}
        onChange={(e) => setHikerId(e.target.value)}
        aria-label="Hiker to give an item"
      >
        {hikers.map((h) => (
          <option key={h.id} value={h.id}>
            {h.name}
          </option>
        ))}
      </select>
      <select
        className={styles.button}
        value={itemId}
        onChange={(e) => setItemId(e.target.value)}
        aria-label="Item"
      >
        {items.map((i) => (
          <option key={i.id} value={i.id}>
            {i.name} · Tier {i.tier}
            {i.use ? ' (usable)' : ''}
          </option>
        ))}
      </select>
      <select
        className={styles.button}
        value={quality}
        onChange={(e) => setQuality(Number(e.target.value))}
        aria-label="Quality"
      >
        <option value={0}>Rolled</option>
        {[1, 2, 3, 4, 5].map((q) => (
          <option key={q} value={q}>
            Quality {q}
          </option>
        ))}
      </select>
      <button
        type="button"
        className={styles.button}
        onClick={() =>
          onApply({
            type: 'debug',
            op: {
              kind: 'giveItem',
              hikerId,
              itemId,
              ...(quality ? { quality: quality as 1 | 2 | 3 | 4 | 5 } : {}),
            },
          })
        }
      >
        Give item
      </button>
      <button
        type="button"
        className={styles.button}
        onClick={() => onApply({ type: 'debug', op: { kind: 'refillItems', hikerId } })}
      >
        Refill their items
      </button>
    </div>
  );
}

/**
 * Presents (holiday hikers): give any hiker one, with a wrapping and a grade;
 * roll a Gift Wrapper's wish lists again, or set them by hand.
 */
function PresentDebug({ hikers, onApply }: { hikers: Hiker[]; onApply(action: Action): void }) {
  const [hikerId, setHikerId] = useState(hikers[0]?.id ?? '');
  const [colorway, setColorway] = useState(1);
  const [grade, setGrade] = useState<PresentGrade>('plain');
  const wrapper = hikers.find((h) => h.wishLists) ?? hikers[0];
  const [listsFor, setListsFor] = useState(wrapper?.id ?? '');
  const lists = hikers.find((h) => h.id === listsFor)?.wishLists;
  const [small, setSmall] = useState<string[]>(
    lists?.small ?? Array.from({ length: BALANCE.presents.smallWishList }, () => 'wood'),
  );
  const [big, setBig] = useState<string[]>(
    lists?.big ?? Array.from({ length: BALANCE.presents.bigWishList }, () => 'wood'),
  );
  const resourceSelect = (list: string[], set: (l: string[]) => void, label: string) =>
    list.map((id, i) => (
      <select
        key={`${label}-${i}`}
        className={styles.button}
        value={id}
        onChange={(e) => set(list.map((x, k) => (k === i ? e.target.value : x)))}
        aria-label={`${label} ${i + 1}`}
      >
        {RESOURCES.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
    ));
  return (
    <>
      <div className={styles.row}>
        <select
          className={styles.button}
          value={hikerId}
          onChange={(e) => setHikerId(e.target.value)}
          aria-label="Hiker to give a Present"
        >
          {hikers.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
        <select
          className={styles.button}
          value={colorway}
          onChange={(e) => setColorway(Number(e.target.value))}
          aria-label="Wrapping"
        >
          {PRESENT_WRAPPINGS.map((w, i) => (
            <option key={w.file} value={i + 1}>
              {w.name}
            </option>
          ))}
        </select>
        <select
          className={styles.button}
          value={grade}
          onChange={(e) => setGrade(e.target.value as PresentGrade)}
          aria-label="Grade"
        >
          {PRESENT_GRADES.map((g) => (
            <option key={g} value={g}>
              {presentName(g)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.button}
          onClick={() =>
            onApply({ type: 'debug', op: { kind: 'givePresent', hikerId, colorway, grade } })
          }
        >
          Give Present
        </button>
      </div>
      <div className={styles.row}>
        <select
          className={styles.button}
          value={listsFor}
          onChange={(e) => setListsFor(e.target.value)}
          aria-label="Whose wish lists"
        >
          {hikers.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
              {h.wishLists ? '' : ' (no lists)'}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.button}
          onClick={() =>
            onApply({ type: 'debug', op: { kind: 'setWishLists', hikerId: listsFor } })
          }
        >
          Roll wish lists again
        </button>
      </div>
      {lists && (
        <div className={styles.row}>
          Now: {lists.small.map(resName).join(', ')} · {lists.big.map(resName).join(', ')}
        </div>
      )}
      <div className={styles.row}>{resourceSelect(small, setSmall, 'Small wish list')}</div>
      <div className={styles.row}>
        {resourceSelect(big, setBig, 'Big wish list')}
        <button
          type="button"
          className={styles.button}
          onClick={() =>
            onApply({
              type: 'debug',
              op: { kind: 'setWishLists', hikerId: listsFor, lists: { small, big } },
            })
          }
        >
          Set wish lists
        </button>
      </div>
    </>
  );
}

const resName = (id: string) => RESOURCES.find((r) => r.id === id)?.name ?? id;

/** Give a hiker any condition for a while, or clear them all. */
function ConditionEditor({ hikers, onApply }: { hikers: Hiker[]; onApply(action: Action): void }) {
  const [hikerId, setHikerId] = useState(hikers[0]?.id ?? '');
  const [conditionId, setConditionId] = useState('frozen');
  const [remaining, setRemaining] = useState(2);
  const [unit, setUnit] = useState<'phases' | 'days' | 'nights'>('phases');
  const conditions = Object.values(CONDITIONS).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <div className={styles.row}>
        <select
          className={styles.button}
          value={hikerId}
          onChange={(e) => setHikerId(e.target.value)}
          aria-label="Hiker"
        >
          {hikers.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
        <select
          className={styles.button}
          value={conditionId}
          onChange={(e) => setConditionId(e.target.value)}
          aria-label="Condition"
        >
          {conditions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.kind === 'positive' ? '+' : '−'})
            </option>
          ))}
        </select>
      </div>
      <div className={styles.row}>
        <input
          className={styles.number}
          type="number"
          min={1}
          max={9}
          value={remaining}
          onChange={(e) => setRemaining(Math.max(1, Number(e.target.value) || 1))}
          aria-label="How long"
          title="For Shivering and Burning: how many stacks"
        />
        <select
          className={styles.button}
          value={unit}
          onChange={(e) => setUnit(e.target.value as typeof unit)}
          aria-label="Counted in"
        >
          <option value="phases">phases</option>
          <option value="days">days</option>
          <option value="nights">nights</option>
        </select>
        <button
          type="button"
          className={styles.button}
          onClick={() =>
            onApply({
              type: 'debug',
              op: { kind: 'addCondition', hikerId, conditionId, remaining, unit },
            })
          }
        >
          Add
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => onApply({ type: 'debug', op: { kind: 'clearConditions', hikerId } })}
        >
          Clear all
        </button>
      </div>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.button}
          onClick={() => onApply({ type: 'debug', op: { kind: 'wearClothes', hikerId } })}
        >
          Put on clothes
        </button>
      </div>
    </>
  );
}

/** Make the next scavenge deal chosen card types first, to see rare cards on demand. */
function NextDeal({ state, onApply }: { state: GameState; onApply(action: Action): void }) {
  const [type, setType] = useState<ScavengeCardType>('choice');
  const queued = state.debugDeal ?? [];
  return (
    <>
      <div className={styles.row}>
        <select
          className={styles.button}
          value={type}
          onChange={(e) => setType(e.target.value as ScavengeCardType)}
          aria-label="Card type"
        >
          {SCAVENGE_CARD_ORDER.map((t) => (
            <option key={t} value={t}>
              {SCAVENGE_CARDS[t].name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.button}
          onClick={() =>
            onApply({ type: 'debug', op: { kind: 'nextDeal', types: [...queued, type] } })
          }
        >
          Add to next deal
        </button>
        {queued.length > 0 && (
          <button
            type="button"
            className={styles.button}
            onClick={() => onApply({ type: 'debug', op: { kind: 'nextDeal', types: [] } })}
          >
            Clear
          </button>
        )}
      </div>
      {queued.length > 0 && (
        <p className={styles.note}>
          Next deal starts with: {queued.map((t) => SCAVENGE_CARDS[t].name).join(', ')}
        </p>
      )}
    </>
  );
}

/** Set the four Abundance meters directly, e.g. to see low warnings. */
function AbundanceEditor({
  abundance,
  onApply,
}: {
  abundance: number;
  onApply(action: Action): void;
}) {
  const [values, setValues] = useState(abundance);
  return (
    <>
      <div className={styles.row}>
        <label className={styles.note}>
          Abundance (0–{BALANCE.abundance.max}, {emptyPercent(values)}% Empty){' '}
          <input
            className={styles.number}
            type="number"
            min={0}
            max={BALANCE.abundance.max}
            value={values}
            onChange={(e) => setValues(Number(e.target.value))}
          />
        </label>
      </div>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.button}
          onClick={() =>
            onApply({ type: 'debug', op: { kind: 'setAbundance', abundance: values } })
          }
        >
          Set Abundance
        </button>
      </div>
    </>
  );
}

/** Set any hiker's stats and injuries directly (no injury rule), e.g. to test thresholds. */
function StatsEditor({
  hikers,
  limit,
  onApply,
}: {
  hikers: Hiker[];
  /** The level's injury limit (54, section 4). */
  limit: number;
  onApply(action: Action): void;
}) {
  const [hikerId, setHikerId] = useState(hikers[0]?.id ?? '');
  const hiker = hikers.find((h) => h.id === hikerId);
  return hiker ? (
    <StatsForm key={`${hiker.id}-${JSON.stringify(hiker.stats)}-${hiker.injuries}`} hiker={hiker}>
      {(values, setValue) => (
        <>
          <div className={styles.row}>
            <select
              className={styles.button}
              value={hikerId}
              onChange={(e) => setHikerId(e.target.value)}
              aria-label="Hiker"
            >
              {hikers.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
            {[...STAT_NAMES, 'injuries' as const].map((key) => (
              <label key={key} className={styles.note}>
                {key === 'injuries' ? 'Injuries' : STAT_LABEL[key]}{' '}
                <input
                  className={styles.number}
                  type="number"
                  min={0}
                  max={key === 'injuries' ? limit : 10}
                  value={values[key]}
                  onChange={(e) => setValue(key, Number(e.target.value))}
                />
              </label>
            ))}
          </div>
          <div className={styles.row}>
            <button
              type="button"
              className={styles.button}
              onClick={() =>
                onApply({
                  type: 'debug',
                  op: {
                    kind: 'setStats',
                    hikerId: hiker.id,
                    stats: {
                      energy: values.energy,
                      appetite: values.appetite,
                      morale: values.morale,
                    },
                    injuries: values.injuries,
                  },
                })
              }
            >
              Apply to {hiker.name}
            </button>
          </div>
        </>
      )}
    </StatsForm>
  ) : null;
}

type StatValues = Record<'energy' | 'appetite' | 'morale' | 'injuries', number>;

function StatsForm({
  hiker,
  children,
}: {
  hiker: Hiker;
  children(
    values: StatValues,
    set: (key: keyof StatValues, value: number) => void,
  ): React.ReactNode;
}) {
  const [values, setValues] = useState<StatValues>({ ...hiker.stats, injuries: hiker.injuries });
  return <>{children(values, (key, value) => setValues((v) => ({ ...v, [key]: value })))}</>;
}

/**
 * Summit Reached and Hike Abandoned (43-phase-12f.md, section 12): open either
 * end screen over the hike, with this hike's tally or a sample (typical,
 * strong, perfect, P+), to tune the score's targets.
 */
function SummitDebug() {
  const [sample, setSample] = useState<SummitSample>('hike');
  const forced = useForceSafeBoard();
  const crash = useLastCrash();
  const [copied, setCopied] = useState(false);
  return (
    <section className={styles.group}>
      <h3 className={styles.heading}>End screens</h3>
      <div className={styles.row}>
        <select
          className={styles.button}
          aria-label="Score sample"
          value={sample}
          onChange={(e) => setSample(e.target.value as SummitSample)}
        >
          {SUMMIT_SAMPLES.map((s) => (
            <option key={s} value={s}>
              {s === 'hike' ? 'This hike' : s === 'plus' ? 'P+' : s[0]!.toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.button}
          onClick={() => summitPreview.set({ abandoned: false, sample })}
        >
          SUMMIT SCREEN
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => summitPreview.set({ abandoned: true, sample })}
        >
          HIKE ABANDONED
        </button>
      </div>
      <div className={styles.row}>
        {/* 51, section 1.5: the end screens throw while rendering, to show the safe board. */}
        <button
          type="button"
          className={styles.button}
          aria-pressed={forced}
          onClick={() => forceSafeBoard.set(!forced)}
        >
          FORCE SAFE BOARD
        </button>
      </div>
      <h3 className={styles.heading}>Sudden ending</h3>
      {/* Crash breadcrumbs (74-stamps-daily-and-pass-and-play.md, section 5.3). */}
      <div className={styles.row}>
        <SuddenEnding lineClass={styles.note} buttonClass={styles.button} />
      </div>
      <h3 className={styles.heading}>Last crash</h3>
      {crash ? (
        <>
          <p className={styles.note}>
            {crash.at.replace('T', ' ').slice(0, 19)} · {crash.where}: {crash.message}
          </p>
          <div className={styles.row}>
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(crashText(crash))
                  .then(() => setCopied(true))
                  .catch(() => setCopied(false));
              }}
            >
              {copied ? 'COPIED' : 'COPY'}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                clearCrash();
                setCopied(false);
              }}
            >
              CLEAR
            </button>
          </div>
        </>
      ) : (
        <p className={styles.note}>None saved.</p>
      )}
    </section>
  );
}

/**
 * Ranger stations (Phase 9): force the next theme, open a station now, roll
 * the open one's stock again, and add items to Rocco's used-or-lost log.
 */
function StationDebug({ state, run }: { state: GameState; run(action: Action): void }) {
  const [theme, setTheme] = useState<StationThemeId>(STATION_THEMES[0]?.id ?? 'finn');
  const [lostId, setLostId] = useState('coffee');
  // Presents never go in Rocco's log.
  const items = Object.values(ITEMS)
    .filter((i) => i.type !== 'present')
    .sort((a, b) => a.name.localeCompare(b.name));
  const log = Object.entries(state.usedOrLost ?? {});
  return (
    <section className={styles.group}>
      <h3 className={styles.heading}>Station</h3>
      <div className={styles.row}>
        <select
          className={styles.button}
          aria-label="Station theme"
          value={theme}
          onChange={(e) => setTheme(e.target.value as StationThemeId)}
        >
          {STATION_THEMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.button}
          onClick={() => run({ type: 'debug', op: { kind: 'nextStationTheme', themeId: theme } })}
        >
          Next station
        </button>
        <button
          type="button"
          className={styles.button}
          disabled={!!state.station}
          onClick={() => run({ type: 'debug', op: { kind: 'openStation', themeId: theme } })}
        >
          Check in, open it
        </button>
        <button
          type="button"
          className={styles.button}
          disabled={!!state.station}
          title="The Merchant's pop-up, as this ranger's version, on the first active hiker's tile (a plain tile)"
          onClick={() => run({ type: 'debug', op: { kind: 'popupHere', themeId: theme } })}
        >
          Pop-up here
        </button>
        <button
          type="button"
          className={styles.button}
          disabled={!state.station}
          onClick={() => run({ type: 'debug', op: { kind: 'rerollStation' } })}
        >
          Reroll stock
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => run({ type: 'debug', op: { kind: 'giveCaps', caps: 20 } })}
        >
          +20 caps
        </button>
      </div>
      <div className={styles.row}>
        <select
          className={styles.button}
          aria-label="Used or lost item"
          value={lostId}
          onChange={(e) => setLostId(e.target.value)}
        >
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.button}
          onClick={() => run({ type: 'debug', op: { kind: 'noteGone', itemId: lostId } })}
        >
          Add to Rocco’s log
        </button>
      </div>
      <p className={styles.note}>
        Caps: {state.caps}. Rocco’s log:{' '}
        {log.length
          ? log.map(([id, n]) => `${ITEMS[id]?.name ?? id} ×${n}`).join(', ')
          : 'nothing yet'}
        . Themes used: {(state.stationThemes ?? []).join(', ') || 'none'}.
      </p>
    </section>
  );
}
