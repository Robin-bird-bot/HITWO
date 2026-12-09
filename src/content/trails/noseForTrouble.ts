/**
 * Duke's Nose for Trouble path (42-phase-12e.md, section 20), in its own file
 * because two hikers have it: Duke, and Nosework Ellie as her Scout path
 * (48-hikers-games-and-gallery.md, section 4.6: "Duke's path, the same
 * words"). Both have Duke's step ids, so the steps' effects (trails/effects.ts)
 * and their numbers are shared too.
 *
 * The words name whoever has it (52-gallery-dodge-biome-games-and-muffin.md,
 * section 9): on Ellie's card, each tile next to Ellie. Each holder gets their
 * own copy of the path with their name in it; STEPS keeps Duke's, and the
 * screens read a hiker's own words (`stepFor` in trees.ts).
 */
import { at, B, lv, pct, step, tree, type LevelOf, type Tree } from './treeKit';

const dukeScout = step('duke-scout');
/** The steps whose learned level an upgrade's words read (58-hikers-unlocks-and-crafters.md, section 11). */
const NOSE = 'duke-scout-t1';
const NOSE_II = 'duke-scout-t2';

const noseText = (where: string, l: number) =>
  `At the start of each phase, each tile ${where} with no challenge has a ${pct(at(B.noseForTrouble.chance, l))} chance to be marked safe.`;
/**
 * Who Nose for Trouble III's discount covers, at its levels: the holder
 * first. Level 2 stays as written for everyone (TODO(wyatt): 52 §9, what it
 * should say for Ellie; on her it covers Ellie, Cody and Scarlet).
 */
const noseWho = (who: string) => ['', who, 'Duke, Cody and Scarlet', 'every hiker'];

/** The Nose for Trouble path with its words naming `who`, the hiker who has it. */
export function noseForTrouble(who: string): Tree {
  const next = `next to ${who}`;
  const reach = (l: number) => `up to ${at(B.noseForTroubleII.reach, l)} tiles from ${who}`;
  const move = (l: number) =>
    `Moving onto a tile it marked costs ${noseWho(who)[l]} ${B.noseForTroubleIII.discount} less Appetite.`;
  /** II: its own reach, with Nose for Trouble's chance at its learned level. */
  const far = (l: number) => (lvOf: LevelOf) => noseText(reach(l), lvOf(NOSE));
  /** III: II's reach and Nose for Trouble's chance at their learned levels, then the discount. */
  const third = (l: number) => (lvOf: LevelOf) => `${far(lvOf(NOSE_II))(lvOf)} ${move(l)}`;
  return tree('duke-scout', 'scout', [
    dukeScout(1, 'Nose for Trouble', {
      step: 'new',
      kind: 'passive',
      text: noseText(next, 1),
      levels: [2, 3, 4].map((l) => lv(noseText(next, l), pct(at(B.noseForTrouble.chance, l)))),
    }),
    dukeScout(2, 'Nose for Trouble II', {
      step: 'upgrade',
      kind: 'passive',
      upgrades: 'duke-scout-t1',
      text: far(1),
      changed: [reach(1)],
      levels: [lv(far(2), `${at(B.noseForTroubleII.reach, 2)} tiles`)],
    }),
    dukeScout(3, 'Nose for Trouble III', {
      step: 'upgrade',
      kind: 'passive',
      upgrades: 'duke-scout-t2',
      text: third(1),
      changed: [move(1)],
      levels: [2, 3].map((l) => lv(third(l), noseWho(who)[l])),
    }),
  ]);
}

/** Duke's, word for word as before. */
export const NOSE_FOR_TROUBLE = noseForTrouble('Duke');
