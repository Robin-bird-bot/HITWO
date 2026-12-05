/**
 * Duke's Nose for Trouble path (42-phase-12e.md, section 20), in its own file
 * because two hikers have it: Duke, and Nosework Ellie as her Scout path
 * (48-hikers-games-and-gallery.md, section 4.6: "Duke's path, the same
 * words"). Both use this one Tree, with Duke's step ids, so the steps' effects
 * (trails/effects.ts) and their numbers are shared too.
 */
import { at, B, lv, pct, step, tree } from './treeKit';

const dukeScout = step('duke-scout');

const noseText = (where: string, l: number) =>
  `At the start of each phase, each tile ${where} with no challenge has a ${pct(at(B.noseForTrouble.chance, l))} chance to be marked safe.`;
const noseReach = (l: number) => `up to ${at(B.noseForTroubleII.reach, l)} tiles from Duke`;
const NOSE_WHO = ['', 'Duke', 'Duke, Cody and Scarlet', 'every hiker'];
const noseMove = (l: number) =>
  `Moving onto a tile it marked costs ${NOSE_WHO[l]} ${B.noseForTroubleIII.discount} less Appetite.`;

export const NOSE_FOR_TROUBLE = tree('duke-scout', 'scout', [
  dukeScout(1, 'Nose for Trouble', {
    step: 'new',
    kind: 'passive',
    text: noseText('next to Duke', 1),
    levels: [2, 3, 4].map((l) =>
      lv(noseText('next to Duke', l), pct(at(B.noseForTrouble.chance, l))),
    ),
  }),
  dukeScout(2, 'Nose for Trouble II', {
    step: 'upgrade',
    kind: 'passive',
    upgrades: 'duke-scout-t1',
    text: noseText(noseReach(1), 4),
    changed: [noseReach(1)],
    levels: [lv(noseText(noseReach(2), 4), `${at(B.noseForTroubleII.reach, 2)} tiles`)],
  }),
  dukeScout(3, 'Nose for Trouble III', {
    step: 'upgrade',
    kind: 'passive',
    upgrades: 'duke-scout-t2',
    text: `${noseText(noseReach(2), 4)} ${noseMove(1)}`,
    changed: [noseMove(1)],
    levels: [2, 3].map((l) => lv(`${noseText(noseReach(2), 4)} ${noseMove(l)}`, NOSE_WHO[l])),
  }),
]);
