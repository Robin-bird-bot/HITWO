/**
 * Continue a Hike (93-co-op-continue-and-resume.md, section 2.2; mock-ups
 * 93-board-*.png): the settings board's window while CONTINUE is picked, laid
 * out as How Hard? is. The host's saved online hikes on the left, the picked
 * one on the right. The host picks; everyone else looks. Stage pixels.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { CUSTOM_COLOR, DIFFICULTY } from '../../../config/difficulty';
import { BIOMES } from '../../../content/biomes';
import { playerColor, type PlayerColorId } from '../../../content/playerColors';
import type { BiomeId } from '../../../engine/types';
import type { BoardLevel, BoardSave } from '../../../net/roomSettings';
import { MOST_SAVES } from '../../../net/continueHike';
import { Tri } from '../../icons/Tri';
import { LevelMark } from '../../levels/LevelMark';
import { loadPicture, MAP_STILLS } from '../../menu/menuMaps';
import { ParchWindow } from '../../parchment/ParchWindow';
import parch from '../../parchment/parchment.module.css';
import {
  CONTINUE_BOXES,
  CONTINUE_TITLE,
  continueKicker,
  IN_THE_POUCH,
  knockedOut,
  lastPlayed,
  lengthBox,
  levelName,
  mapCorner,
  ONLY_ONLINE,
  onlyTheirs,
  saveLine,
  saveSlot,
  saveTags,
  whereLine,
  yoursWith,
} from './continueWords';
import { CAMP_WORDS, onlyTheHost } from './trailheadWords';
import styles from './ContinueHike.module.css';

const W = CAMP_WORDS.settings;
/** Over the co-op panel, as How Hard? online. */
const WIN = { left: 120, top: 10, width: 1360, height: 768 };
const TEAL = '#2E7D6B';
const colorOf = (level: BoardLevel): string =>
  level === 'custom' ? CUSTOM_COLOR : DIFFICULTY[level].color;

export interface ContinueHikeProps {
  saves: readonly BoardSave[];
  /** The picked one's slot; null while none can be picked. */
  picked: number | null;
  /** The room's code, as it reads: MAPLE 42. */
  code: string;
  /** Everyone here, by seat. */
  names: readonly string[];
  host: boolean;
  /** A joiner's own slot with an online hike the host is in (section 2.5). */
  mine: number | null;
  onPick(slot: number): void;
  /** Back to NEW HIKE. */
  onBack(): void;
  onClose(): void;
}

export function ContinueHike({
  saves,
  picked,
  code,
  names,
  host,
  mine,
  onPick,
  onBack,
  onClose,
}: ContinueHikeProps) {
  // With none to pick, the first one still says what it is.
  const save = saves.find((s) => s.slot === picked) ?? saves[0];
  if (!save) return null;
  const hostName = names[0] ?? '';
  const empty = host
    ? ONLY_ONLINE
    : mine === null
      ? onlyTheirs(hostName)
      : yoursWith(hostName, mine);
  const move = (dir: 1 | -1) => {
    const can = saves.filter((s) => s.by);
    const at = can.findIndex((s) => s.slot === picked);
    const next = can[(at + dir + can.length) % can.length];
    if (host && next) onPick(next.slot);
  };
  return (
    <ParchWindow
      kicker={continueKicker(code, hostName, save.slot)}
      kickerColor={TEAL}
      title={CONTINUE_TITLE}
      box={WIN}
      clear
      onClose={onClose}
    >
      <div className={styles.body} data-look={host ? undefined : ''} data-continue-hike="">
        <div
          className={styles.saves}
          role="radiogroup"
          aria-label={CONTINUE_TITLE}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            move(e.key === 'ArrowDown' ? 1 : -1);
          }}
        >
          {saves.map((s) => (
            <SaveButton
              key={s.slot}
              save={s}
              on={s.slot === picked}
              names={names}
              disabled={!host || !s.by}
              onPick={() => onPick(s.slot)}
            />
          ))}
          {Array.from({ length: MOST_SAVES - saves.length }, (_, i) => (
            <div key={`empty${i}`} className={styles.empty}>
              {i === 0 && <p>{bolded(empty)}</p>}
            </div>
          ))}
        </div>
        <SavePane save={save}>
          <div className={styles.foot}>
            {host ? (
              <button type="button" className={parch.btn} onClick={onBack}>
                <Tri dir="left" /> {W.back}
              </button>
            ) : (
              <span />
            )}
            <span className={styles.note} data-look={host ? undefined : ''}>
              {host ? W.everyone : onlyTheHost(hostName)}
            </span>
            <button
              type="button"
              className={`${parch.btn} ${parch.go} ${styles.done}`}
              style={{ '--c': DIFFICULTY.medium.color } as CSSProperties}
              disabled={picked === null}
              data-sound="ui.confirm"
              onClick={onClose}
            >
              {host ? W.done : CAMP_WORDS.close} <Tri dir="right" />
            </button>
          </div>
        </SavePane>
      </div>
    </ParchWindow>
  );
}

/** **bold**, as the panel's help lines have it. */
const bolded = (line: string) =>
  line.split('**').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));

/** One saved hike: its level, where it is, and whose it is. */
function SaveButton({
  save,
  on,
  names,
  disabled,
  onPick,
}: {
  save: BoardSave;
  on: boolean;
  names: readonly string[];
  disabled: boolean;
  onPick(): void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      className={styles.save}
      style={{ '--c': colorOf(save.level) } as CSSProperties}
      data-on={on || undefined}
      data-full={!save.by || undefined}
      disabled={disabled}
      data-sound="ui.click"
      onClick={onPick}
    >
      <span className={styles.top}>
        <span className={styles.mark}>
          <LevelMark level={save.level} size={56} />
        </span>
        <span className={styles.name}>{saveSlot(save.slot)}</span>
        <Still biome={save.biome} className={styles.thumb} />
      </span>
      <span className={styles.line}>{saveLine(save)}</span>
      <span className={styles.bottom}>
        <span className={styles.who}>
          {save.players.map(
            (p, i) =>
              !p.left && (
                <span key={i}>
                  <i style={{ background: playerColor(p.colorId as PlayerColorId).shade }} />
                  <span>{p.name}</span>
                </span>
              ),
          )}
        </span>
        <span className={styles.tags}>
          {saveTags(save, names).map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </span>
      </span>
    </button>
  );
}

/** The picked hike: where it is, its hikers, length and caps, and the biome's map. */
function SavePane({ save, children }: { save: BoardSave; children: React.ReactNode }) {
  const length = lengthBox(save);
  const boxes = [
    [
      CONTINUE_BOXES.hikers,
      `${save.hikers.length}`,
      knockedOut(save.hikers.filter((h) => h.out).length),
    ],
    [CONTINUE_BOXES.length, length.value, length.note],
    [CONTINUE_BOXES.caps, `${save.caps}`, IN_THE_POUCH],
  ] as const;
  return (
    <section className={styles.pane} style={{ '--c': colorOf(save.level) } as CSSProperties}>
      <div className={styles.head}>
        <h3>
          {levelName(save.level)}
          {save.preset && <small>{save.preset}</small>}
        </h3>
        <span className={styles.played}>{lastPlayed(save)}</span>
      </div>
      <p>{whereLine(save)}</p>
      <div className={styles.boxes}>
        {boxes.map(([label, value, note]) => (
          <div key={label}>
            <small>{label}</small>
            <span>
              <b>{value}</b>
              <i>{note}</i>
            </span>
          </div>
        ))}
      </div>
      <div className={styles.map}>
        <Still biome={save.biome} />
        <span className={styles.corner}>{mapCorner(save)}</span>
      </div>
      {children}
    </section>
  );
}

/** The biome's map, as the menu has it. */
function Still({ biome, className }: { biome: BiomeId; className?: string | undefined }) {
  const id = MAP_STILLS.includes(biome) ? biome : BIOMES[biome].base;
  const [shown, setShown] = useState<{ id: string; src: string } | null>(null);
  useEffect(() => {
    let live = true;
    void loadPicture(id).then((src) => live && src && setShown({ id, src }));
    return () => {
      live = false;
    };
  }, [id]);
  const src = shown?.id === id ? shown.src : null;
  return (
    <span
      className={`${styles.still} ${className ?? ''}`}
      style={src ? { backgroundImage: `url("${src}")` } : undefined}
    />
  );
}
