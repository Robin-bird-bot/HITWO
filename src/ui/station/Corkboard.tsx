/**
 * What's ahead, on a corkboard in the shelf's place (43-phase-12f.md, section
 * 3; `station-ahead.png`): pinned paper notes for the forecast, the
 * challenges ahead, what the biome is like, the shopkeeper's tip on yellow
 * paper, and a pencil sketch of the next section. Every note is from the next
 * biome's real numbers (ahead.ts).
 */
import { STATION_THEME_BY_ID } from '../../content/stations';
import type { GameState } from '../../engine';
import { Icon } from '../icons/Icon';
import { WEATHER_ICON } from '../weather/weatherLook';
import { aheadNotes, sketchOf, weatherName, type Sketch } from './ahead';
import styles from './Corkboard.module.css';

/** The tiers' chip colors: I green, II gold, III orange, IV red, V purple. */
const TIER_COLOR = ['', '#4E8F5A', '#C9A227', '#D9642E', '#B5483A', '#8A5AB5'];
const NUMERAL = ['', 'I', 'II', 'III', 'IV', 'V'];
/** Colored pencil for each node on the sketch (mine). */
const NODE_PENCIL: Record<string, string> = {
  forest: '#5E7F4E',
  river: '#6FA3BF',
  wildlife: '#B07A4A',
  mountain: '#7B7468',
};

export function Corkboard({ state }: { state: GameState }) {
  const notes = aheadNotes(state);
  const station = state.station;
  if (!notes || !station) return null;
  const keeper = STATION_THEME_BY_ID[station.themeId].shopkeeper.name;
  const sketch = sketchOf(station.next, 860, 104, 14);
  return (
    <div className={styles.cork} aria-label="What's ahead">
      <section className={styles.note} data-note="forecast">
        <span className={styles.pin} style={{ background: '#B5483A' }} aria-hidden="true" />
        <b>FORECAST · {notes.biome.toUpperCase()}</b>
        <div className={styles.days}>
          {notes.forecast.map((f) => (
            <span key={f.day} className={styles.day}>
              DAY {f.day}
              <Icon name={WEATHER_ICON[f.weather]} size={22} color="#2B2520" />
              {weatherName(f.weather)}
            </span>
          ))}
        </div>
      </section>

      <section className={styles.note} data-note="challenges">
        <span className={styles.pin} style={{ background: '#3E8FC9' }} aria-hidden="true" />
        <b>CHALLENGES AHEAD</b>
        {notes.challenges}
        <div className={styles.tiers}>
          {notes.tiers.map((t) => (
            <span
              key={t.tier}
              style={{ background: TIER_COLOR[t.tier] ?? '#55524C' }}
              title={`${t.count} Tier ${NUMERAL[t.tier]} challenge${t.count === 1 ? '' : 's'}`}
            >
              {NUMERAL[t.tier]} · {t.count}
            </span>
          ))}
        </div>
      </section>

      <section className={styles.note} data-note="like">
        <span className={styles.pin} style={{ background: '#6E8F2E' }} aria-hidden="true" />
        <b>WHAT IT’S LIKE</b>
        <ul className={styles.like}>
          {notes.like.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <section className={styles.note} data-note="tip">
        <span className={styles.pin} style={{ background: '#F2B53A' }} aria-hidden="true" />
        <b>{keeper.toUpperCase()}’S TIP</b>“{notes.tip}”
      </section>

      <section className={styles.note} data-note="map">
        <span className={styles.pin} style={{ background: '#2F4A3A' }} aria-hidden="true" />
        <b>TRAIL MAP · SECTION {notes.section}</b>
        <PencilMap sketch={sketch} section={notes.section} />
      </section>
    </div>
  );
}

/** The next section as a pencil sketch: its lines dashed, its nodes as little marks. */
function PencilMap({ sketch, section }: { sketch: Sketch; section: string }) {
  return (
    <svg
      className={styles.sketch}
      viewBox={`0 0 ${sketch.width} ${sketch.height}`}
      role="img"
      aria-label={`A sketch of section ${section}, from here to the checkpoint`}
    >
      <defs>
        <filter id="pencil">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="1.6" />
        </filter>
      </defs>
      <g filter="url(#pencil)">
        {sketch.lines.map((l, i) => (
          <line
            key={i}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke="#5A4E44"
            strokeWidth={l.kind === 'paved' ? 2.4 : 1.6}
            strokeDasharray={l.kind === 'normal' || l.kind === 'paved' ? '6 4' : '2 4'}
            strokeLinecap="round"
            opacity="0.8"
          />
        ))}
        {sketch.tiles.map((t, i) => (
          <circle
            key={i}
            cx={t.x}
            cy={t.y}
            r="3.4"
            fill={(t.node && NODE_PENCIL[t.node]) || '#EFE3C4'}
            stroke="#5A4E44"
            strokeWidth="1.2"
            opacity="0.85"
          />
        ))}
      </g>
      <circle cx={sketch.start.x} cy={sketch.start.y} r="7" fill="#B5483A" />
      <text
        x={sketch.start.x + 12}
        y={sketch.start.y > sketch.height / 2 ? sketch.start.y - 10 : sketch.start.y + 18}
        className={styles.mapWord}
      >
        YOU ARE HERE
      </text>
      <path
        d={`M${sketch.end.x} ${sketch.end.y - 9}l9 9l-9 9l-9 -9z`}
        fill="#2F4A3A"
        stroke="#F8F0DD"
        strokeWidth="1.5"
      />
      <text
        x={sketch.end.x - 14}
        y={sketch.end.y > sketch.height / 2 ? sketch.end.y - 12 : sketch.end.y + 22}
        textAnchor="end"
        className={styles.mapWord}
      >
        CHECKPOINT {section}
      </text>
    </svg>
  );
}
