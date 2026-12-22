/**
 * Starting a Hike (81-booklet-second-edition.md, section 7, `pass`): the
 * menu's real trail pass, the active one as it looks now (a made-up one with
 * no pass), over 3 real trail slots: one with a made-up hike, two empty. Under
 * them, setting out as five small pictures: the mode, the slot, the level,
 * the hikers and the slot machine. A tap lights the picture and its line in
 * the page's numbered steps (slot and level are both in the second line).
 * The pass is only read.
 */
import { useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { bookArt } from '../../../content/booklet/art';
import { DIFFICULTY } from '../../../config/difficulty';
import { usePasses } from '../../app/gameStore';
import { CARD_H, CARD_W, HikerCard } from '../../hikers/HikerCard';
import { LevelMark } from '../../levels/LevelMark';
import { MODES, slotArtBiome, type SlotView } from '../../menu/menuFlow';
import { loadMeta, MENU_STILLS } from '../../menu/menuMaps';
import { MenuIcon } from '../../menu/menuIcons';
import type { MapMeta } from '../../menu/menuPlan';
import { SlotTile } from '../../menu/SlotsWindow';
import { TrailPassCard } from '../../who/TrailPassCard';
import { DemoColumn, Scaled } from './DemoParts';
import { madeUpPass } from './demoPass';
import { slotGame } from './demoState';
import type { DemoProps } from './index';
import { LitStepContext } from './kit';
import styles from './HikerDemos.module.css';

/** The slots as Pick a Trail Slot draws them, cut shorter: the map's top, then the hike's card. */
const SLOT = { w: 410, h: 330 };
/** A picture's box, in the page's px on a computer. */
const PICTURE = { w: 74, h: 62 };

const slots = (): SlotView[] => [
  { slot: 0, kind: 'hike', state: slotGame(), problem: null, info: null },
  { slot: 1, kind: 'empty', state: null, problem: null, info: null },
  { slot: 2, kind: 'empty', state: null, problem: null, info: null },
];

/** The pictures, in the order a hike starts, each with its line in the page's steps. */
const STEPS: readonly { id: string; word: string; line: number; picture: ReactNode }[] = [
  {
    id: 'mode',
    word: 'MODE',
    line: 0,
    picture: (
      <span className={styles.stepMode} style={{ background: MODES[0].color }}>
        <MenuIcon name="standard" size={42} />
      </span>
    ),
  },
  { id: 'slot', word: 'SLOT', line: 1, picture: <span className={styles.stepSlot}>+</span> },
  {
    id: 'level',
    word: 'LEVEL',
    line: 1,
    picture: (
      <span className={styles.stepMode} style={{ background: DIFFICULTY.medium.color }}>
        <LevelMark level="medium" size={46} />
      </span>
    ),
  },
  {
    id: 'hikers',
    word: 'HIKERS',
    line: 2,
    picture: (
      <Scaled width={CARD_W * 0.8} height={CARD_H * 0.8} scale={PICTURE.h / (CARD_H * 0.8)} still>
        <HikerCard hikerId="finn" scale={0.8} side="front" art="list" foil={null} />
      </Scaled>
    ),
  },
  {
    id: 'pack',
    word: 'PACK',
    line: 3,
    picture: <img src={bookArt('slot-777')} alt="" draggable={false} decoding="async" />,
  },
];

export function PassDemo({ phone }: DemoProps) {
  const active = usePasses().active;
  const [pass] = useState(() => active ?? madeUpPass());
  const [views] = useState(slots);
  const [now] = useState(() => new Date());
  const [meta, setMeta] = useState<MapMeta | null>(null);
  const [on, setOn] = useState<string | null>(null);
  const { light } = useContext(LitStepContext);
  const art = slotArtBiome(views[0]!, MENU_STILLS);
  useEffect(() => {
    let live = true;
    void loadMeta(art).then((m) => live && setMeta(m));
    return () => {
      live = false;
    };
  }, [art]);

  const tap = (id: string, line: number) => {
    const off = on === id;
    setOn(off ? null : id);
    light(off ? null : line);
  };

  const passScale = phone ? 0.42 : 0.47;
  const slotScale = phone ? 0.36 : 0.34;
  return (
    <DemoColumn phone={phone} scroll>
      <div className={styles.passSpot}>
        <Scaled width={400} height={609} scale={passScale} still>
          <TrailPassCard pass={pass} now={now} inkDate="" />
        </Scaled>
        <div className={styles.passSlots}>
          {views.map((v) => (
            <Scaled key={v.slot} width={SLOT.w} height={SLOT.h + 7} scale={slotScale} still>
              <div className={styles.slotCut} style={{ height: SLOT.h }}>
                <SlotTile
                  view={v}
                  pass={pass}
                  mode="new"
                  selected={false}
                  slotW={SLOT.w}
                  meta={meta ?? undefined}
                  onPick={() => undefined}
                  onGo={() => undefined}
                />
              </div>
            </Scaled>
          ))}
        </div>
      </div>
      <div className={styles.stepRow} role="group" aria-label="Setting out">
        {STEPS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={styles.step}
            aria-pressed={on === s.id}
            data-on={on === s.id || undefined}
            onClick={() => tap(s.id, s.line)}
          >
            <span className={styles.stepPicture} style={{ height: PICTURE.h } as CSSProperties}>
              {s.picture}
            </span>
            {s.word}
          </button>
        ))}
      </div>
    </DemoColumn>
  );
}
