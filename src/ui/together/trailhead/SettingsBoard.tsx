/**
 * The settings board (87-online-co-op.md, section 2.3; mock-ups
 * 87-lobby-settings-*.png): How Hard? with Custom as a fifth level, and the
 * co-op panel under it. The host picks; everyone else sees the host's picks
 * as they change. Stage pixels, over the clearing.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../../config/balance';
import { playerColor, type PlayerColorId } from '../../../content/playerColors';
import type { CustomRules } from '../../../engine/custom';
import { firstPick, placeLooks } from '../../../net/continueHike';
import type { BoardChange, BoardSave, RoomSettings } from '../../../net/roomSettings';
import { pickedSave, withoutHiker } from '../../../net/roomSettings';
import { nextPresetName, type SlotIndex, type TrailPass } from '../../../store/passes';
import { deviceLine, useIsPhone } from '../../app/device';
import { passStore } from '../../app/gameStore';
import { colorBar } from '../../cosmetics/playerColorBar';
import { CustomHikeWindow } from '../../custom/CustomHikeWindow';
import { HardnessMeter } from '../../custom/CustomParts';
import {
  capsLine,
  cleanRules,
  hardnessView,
  openingSetup,
  startBlock,
} from '../../custom/customWindow';
import { debugEnabled } from '../../debug/debugEnabled';
import { Tri } from '../../icons/Tri';
import { trackerOf } from '../../levels/howHard';
import { HowHardWindow } from '../../levels/HowHardWindow';
import { MenuIcon } from '../../menu/menuIcons';
import { TIMER } from '../../online/onlineWords';
import parch from '../../parchment/parchment.module.css';
import { Stage } from '../../stage/Stage';
import { portraitSrc } from '../../who/passWords';
import { ContinueHike } from './ContinueHike';
import { hikeWith, savedHikes } from './hostSetup';
import { HostSlots } from './HostSlots';
import {
  biomesLine,
  boardKicker,
  boxOwner,
  CAMP_WORDS,
  customLine,
  handsOut,
  hikerN,
  needsHiker,
  onlyTheHost,
  roomKicker,
  ruleValue,
  tierRise,
} from './trailheadWords';
import styles from './SettingsBoard.module.css';

const W = CAMP_WORDS.settings;
const P = CAMP_WORDS.panel;

export interface SettingsBoardProps {
  board: RoomSettings;
  /** The room's code, as it reads: MAPLE 42. */
  code: string;
  /** Everyone's names and colors, by seat. */
  names: readonly string[];
  colors: readonly string[];
  /** This device's pass; the host's gives the presets. */
  pass: TrailPass | null;
  host: boolean;
  onBoard(change: BoardChange): void;
  onClose(): void;
}

export function SettingsBoard({
  board,
  code,
  names,
  colors,
  pass,
  host,
  onBoard,
  onClose,
}: SettingsBoardProps) {
  const [over, setOver] = useState<'rules' | 'slots' | null>(null);
  // LAST RULES: what the board had with no preset picked, or the pass's last Custom hike.
  const [last, setLast] = useState<CustomRules>(() =>
    board.preset === null || !pass ? board.rules : openingSetup(pass.record).rules,
  );
  const custom = pass?.record.customPresets;
  const wanted = custom?.map((p) => p.name).join('\n');
  // The Custom Hike window saved, renamed or deleted one: the board's row follows.
  useEffect(() => {
    if (!host || !custom || board.presets.join('\n') === wanted) return;
    onBoard({ set: 'presets', presets: custom.map((p) => p.name) });
  }, [host, custom, wanted, board.presets, onBoard]);

  // CONTINUE with every saved hike for fewer players than are here: open, with none picked.
  const [looking, setLooking] = useState(false);
  const continuing = board.saves.length > 0 && (board.resume !== null || (host && looking));
  const resume = (slot: number | null) => onBoard({ set: 'resume', slot });
  const newHike = () => {
    setLooking(false);
    resume(null);
  };
  // This pass's own hike with the host in it, if it has one (93, section 2.5).
  const [mine] = useState(() =>
    host || !pass || !board.hostPass ? null : hikeWith(pass, board.hostPass),
  );
  // A slot emptied in the slots window takes its hike off the list.
  const relist = () => {
    const now = passStore.getSnapshot().active;
    if (now) onBoard({ set: 'saves', saves: savedHikes(now) });
  };

  const slots = host && pass && over === 'slots' && (
    <HostSlots
      pass={pass}
      onPick={(slot) => {
        relist();
        onBoard({ set: 'slot', slot });
        setOver(null);
      }}
      onBack={() => {
        relist();
        setOver(null);
      }}
    />
  );
  // Back, START and ✕ all come back here with the rules; ones that can't start a hike don't.
  const keep = (next: CustomRules, preset: string | null) => {
    setOver(null);
    if (startBlock(next)) return;
    const saved =
      passStore.getSnapshot().active?.record.customPresets.map((p) => p.name) ?? board.presets;
    onBoard({ set: 'presets', presets: saved });
    const at = preset === null ? -1 : saved.indexOf(preset);
    if (at < 0) setLast(next);
    onBoard({ set: 'preset', preset: at < 0 ? null : at, rules: next });
  };
  const rules = host && pass && over === 'rules' && (
    <CustomHikeWindow
      slot={(board.slot ?? 0) as SlotIndex}
      kicker={boardKicker(code, names[0] ?? '', board.slot)}
      startWord={W.done}
      record={{ ...pass.record, lastCustom: board.rules }}
      dev={debugEnabled()}
      nextName={nextPresetName(pass)}
      presets={{
        add: (name, r) => passStore.addCustomPreset(pass.id, name, r),
        save: (i, r) => passStore.saveCustomPreset(pass.id, i, r),
        rename: (i, name) => passStore.renameCustomPreset(pass.id, i, name),
        remove: (i) => passStore.deleteCustomPreset(pass.id, i),
      }}
      onStart={keep}
      onBack={keep}
      onClose={keep}
    />
  );
  const kicker = boardKicker(code, names[0] ?? '', board.slot);
  return (
    <div className={styles.over} data-settings-board="">
      <Stage>
        {slots || rules || (
          <>
            {continuing && (
              <ContinueHike
                saves={board.saves}
                picked={board.resume}
                code={code}
                names={names}
                host={host}
                mine={mine}
                onPick={resume}
                onBack={newHike}
                onClose={onClose}
              />
            )}
            {!continuing && (
              <HowHardWindow
                slot={(board.slot ?? 0) as SlotIndex}
                record={pass?.record ?? NO_RECORD}
                tracker={trackerOf(pass?.record ?? NO_RECORD)}
                openAll={false}
                online={{
                  kicker:
                    host && board.slot === null ? (
                      <button
                        type="button"
                        className={styles.pickSlot}
                        data-sound="ui.click"
                        onClick={() => setOver('slots')}
                      >
                        {kicker} <Tri dir="right" />
                      </button>
                    ) : (
                      kicker
                    ),
                  level: board.level,
                  length: board.length,
                  black: board.black,
                  readOnly: !host,
                  onLevel: (level) => onBoard({ set: 'level', level }),
                  onLength: (length) => onBoard({ set: 'length', length }),
                  custom: (
                    <CustomPane
                      board={board}
                      host={host ? null : (names[0] ?? '')}
                      onPreset={(i) => {
                        const r = i === null ? last : custom?.[i]?.rules;
                        if (r) onBoard({ set: 'preset', preset: i, rules: cleanRules(r) });
                      }}
                      onTimer={(timer) => onBoard({ set: 'timer', timer })}
                      onEdit={() => setOver('rules')}
                    />
                  ),
                  note: host ? W.everyone : onlyTheHost(names[0] ?? ''),
                  done: host ? W.done : CAMP_WORDS.close,
                }}
                onStart={() => undefined}
                onBack={onClose}
                onClose={onClose}
              />
            )}
            <CoopPanel
              board={board}
              code={code}
              names={names}
              colors={colors}
              host={host}
              continuing={continuing}
              onBox={(box) => onBoard({ set: 'box', box })}
              onNew={newHike}
              onContinue={() => {
                const slot = firstPick(board.saves);
                if (slot === null) setLooking(true);
                else resume(slot);
              }}
            />
          </>
        )}
      </Stage>
    </div>
  );
}

/** A joiner with no pass (debug): How Hard? asks only for the levels' records. */
const NO_RECORD = {
  lastCustom: null,
  customPresets: [],
} as unknown as TrailPass['record'];

/** Custom, the fifth level: the preset, what its rules come to, and TURN TIMER. */
function CustomPane({
  board,
  host,
  onPreset,
  onTimer,
  onEdit,
}: {
  board: RoomSettings;
  /** The host's name to everyone else, who only look; null for the host. */
  host: string | null;
  onPreset(preset: number | null): void;
  onTimer(sec: number): void;
  onEdit(): void;
}) {
  const { rules } = board;
  const look = host !== null;
  const caps = capsLine(rules);
  const chips: { at: number | null; name: string }[] = [
    { at: null, name: W.last },
    ...board.presets.map((name, at) => ({ at, name: name.toUpperCase() })),
  ];
  const cards = [
    [W.cards.biomes, `${rules.biomes.length}`, biomesLine(rules)],
    [W.cards.tiles, ruleValue('tilesPerBiome', rules), 'between trailhead and checkpoint'],
    [W.cards.challenges, ruleValue('challengeShare', rules), tierRise(rules)],
  ] as const;
  return (
    <div className={styles.custom} data-look={look || undefined}>
      <p>{customLine(host)}</p>
      <div className={styles.row}>
        <span className={styles.label}>{W.presets}</span>
        <div className={styles.chips} role="radiogroup" aria-label={W.presets}>
          {chips.map((c) => (
            <button
              key={c.at ?? 'last'}
              type="button"
              role="radio"
              aria-checked={c.at === board.preset}
              data-on={c.at === board.preset || undefined}
              disabled={look}
              data-sound="ui.click"
              onClick={() => onPreset(c.at)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.cards}>
        {cards.map(([label, value, line]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{value}</b>
            <i>{line}</i>
          </div>
        ))}
      </div>
      <div className={styles.hardness}>
        <HardnessMeter view={hardnessView(rules)} />
        <p className={styles.caps}>
          {caps.kind === 'none' ? (
            caps.words
          ) : (
            <>
              HALF GOLDEN CAPS{caps.times ? ` · ${caps.times}` : ''} · ABOUT <b>{caps.b}</b> FOR A
              B, <b>{caps.a}</b> FOR AN A
            </>
          )}
        </p>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>{TIMER.label}</span>
        <span className={styles.seg} role="radiogroup" aria-label="Turn timer">
          {BALANCE.online.timers.map((sec) => (
            <button
              key={sec}
              type="button"
              role="radio"
              aria-checked={board.timer === sec}
              data-on={board.timer === sec || undefined}
              disabled={look}
              data-sound="ui.click"
              onClick={() => onTimer(sec)}
            >
              {TIMER.value(sec)}
            </button>
          ))}
        </span>
        {!look && (
          <button
            type="button"
            className={`${parch.btn} ${styles.edit}`}
            data-sound="ui.click"
            onClick={onEdit}
          >
            {W.edit} <Tri dir="right" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Under it: how you play together, and whose each hiker is. */
function CoopPanel({
  board,
  code,
  names,
  colors,
  host,
  continuing,
  onBox,
  onNew,
  onContinue,
}: {
  board: RoomSettings;
  code: string;
  names: readonly string[];
  colors: readonly string[];
  host: boolean;
  /** Continue a Hike is over it, not How Hard? (93, section 2.2). */
  continuing: boolean;
  onBox(box: number): void;
  onNew(): void;
  onContinue(): void;
}) {
  const phone = useIsPhone();
  // CONTINUE with nothing saved says so, once it's pressed.
  const [none, setNone] = useState(false);
  // With none to pick, the first one's, as the window has it.
  const save = continuing ? (pickedSave(board) ?? board.saves[0]) : undefined;
  const saved = board.saves.length;
  const without = needsHiker(
    withoutHiker(board.boxes, names.length).map((seat) => names[seat] ?? ''),
  );
  return (
    <section className={`${parch.parch} ${styles.panel}`} aria-label={P.title}>
      <div>
        <span className={styles.kicker}>{roomKicker(code)}</span>
        <h2>{P.title}</h2>
      </div>
      <div>
        <div className={`${styles.row} ${styles.pick}`}>
          <span className={styles.label}>{P.mode}</span>
          <span className={styles.seg} style={{ '--c': '#2E7D6B' } as CSSProperties}>
            <span data-on="">{P.coop}</span>
            <span data-later="">{P.versus}</span>
          </span>
        </div>
        <div className={`${styles.row} ${styles.pick}`}>
          <span className={styles.label}>{P.hike}</span>
          <span
            className={styles.seg}
            style={{ '--c': '#2E7D6B' } as CSSProperties}
            role="radiogroup"
            aria-label={P.hike}
          >
            <button
              type="button"
              role="radio"
              aria-checked={!continuing}
              data-on={!continuing || undefined}
              disabled={!host}
              data-sound="ui.click"
              onClick={onNew}
            >
              {P.newHike}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={continuing}
              aria-disabled={!saved || undefined}
              data-on={continuing || undefined}
              data-later={!saved || undefined}
              disabled={!host}
              data-sound="ui.click"
              onClick={() => (saved ? onContinue() : setNone(true))}
            >
              {P.continue} · {saved}
            </button>
          </span>
        </div>
        {continuing ? (
          <p>{P.kept}</p>
        ) : none && !saved ? (
          <p role="alert">{P.noSaves}</p>
        ) : without ? (
          <p className={styles.bad} role="alert">
            {without}
          </p>
        ) : (
          <p>{host ? deviceLine(P.help, phone) : handsOut(names[0] ?? '')}</p>
        )}
      </div>
      <div>
        <span className={styles.label}>{P.hikers}</span>
        <div className={styles.boxes}>
          {continuing && save && <SavedHikers save={save} names={names} colors={colors} />}
          {!continuing &&
            board.boxes.map((seat, i) => {
              const owner = boxOwner(seat, names);
              const id = seat === null ? null : (colors[seat] as PlayerColorId | undefined);
              const c = id ? playerColor(id) : null;
              const bar = c ? colorBar(c.id) : null;
              return (
                <button
                  key={i}
                  type="button"
                  {...bar}
                  className={`${styles.box} ${bar?.className ?? ''}`}
                  style={{ ...bar?.style, ...(c && !c.look ? { background: c.shade } : {}) }}
                  data-empty={seat === null || undefined}
                  disabled={!host}
                  aria-label={`${hikerN(i)}: ${owner}`}
                  data-sound="ui.click"
                  onClick={() => onBox(i)}
                >
                  {seat === null ? (
                    <em aria-hidden="true">✕</em>
                  ) : (
                    <MenuIcon name="single" size={48} />
                  )}
                  <b>{owner}</b>
                  <small>{hikerN(i)}</small>
                </button>
              );
            })}
        </div>
      </div>
    </section>
  );
}

/** The save's hikers, each in the color of whoever plays them now (93, section 2.2). */
function SavedHikers({
  save,
  names,
  colors,
}: {
  save: BoardSave;
  names: readonly string[];
  colors: readonly string[];
}) {
  const here = names.map((name, i) => ({ name, colorId: colors[i] ?? '' }));
  const looks = save.by ? placeLooks(save, save.by, here) : save.players;
  return save.hikers.map((h) => {
    const by = looks[h.place]!;
    const c = playerColor(by.colorId as PlayerColorId);
    const bar = colorBar(c.id);
    return (
      <div
        key={h.id}
        {...bar}
        className={`${styles.box} ${styles.saved} ${bar.className ?? ''}`}
        style={{ ...bar.style, ...(c.look ? {} : { background: c.shade }) }}
        data-out={h.out || undefined}
      >
        <img src={portraitSrc(h.id)} alt="" draggable={false} />
        <b>{h.name}</b>
        <small>{by.name}</small>
        {h.out && <span className={styles.out}>{P.out}</span>}
      </div>
    );
  });
}
