/**
 * Built-in family traits (docs/design/02-traits-and-conditions.md, "Families").
 * Always on, no slot. They plug into engine hooks like any trait.
 */
import { BALANCE } from '../config/balance';
import type { FamilyDef } from '../engine/effects';
import type { Family } from '../engine/types';

const FREE = { percent: -100 };

export const FAMILIES: Readonly<Record<Family, FamilyDef>> = {
  human: { name: 'Human', hooks: {} },

  // "+1 card to choose from when scavenging" (Wyatt, Nov 4). Crafts lower-quality items:
  // less Luck for Quality (BALANCE.items.craft.dogLuck).
  dog: {
    name: 'Dog',
    hooks: {
      modifyScavenge: () => ({
        source: 'Dog',
        label: 'Dog: 1 extra card to choose from',
        tone: 'bonus',
        cards: 1,
      }),
      modifyCraft: () => ({
        source: 'Dog',
        label: `Dog: ${BALANCE.items.craft.dogLuck} Luck for Quality`,
        tone: 'warning',
        luck: BALANCE.items.craft.dogLuck,
      }),
    },
  },

  // "Moving costs no Appetite, alone or with the group. −1 item slot."
  // With the group (Wyatt, Nov 3): a Cat's own crossing is free and bringing a Cat
  // along is free, but a Cat leading a Move All still pays for the others it brings.
  /**
   * Plush (Nov 20 update, 07-characters.md): stuffed animals that aren't quite
   * real. Their Energy and Appetite are one bar, Stuffing (kept in both stats;
   * src/engine/stats.ts), up to BALANCE.plush.stuffingMax, with its own limits
   * (src/engine/thresholds.ts). Carried: they can't move alone, and being moved
   * with the group costs the mover nothing extra. Traits that check for Dogs
   * don't count them.
   *
   * The plush rule (Wyatt; 55-medium-fixes-caps-and-the-shop.md, section 27):
   * a plush never leads a Move All, checks in only when another hiker's Move
   * All brings them, and being brought uses their action like anyone's (so one
   * who has acted can't be brought, unless the mover has Tank Butt).
   *
   * Never stranded (BALANCE.rules.strandedPlushMovesAlone): once no one but
   * plushes is left on the trail (everyone else has checked in, or can't
   * act), nobody can come back for them, so a plush makes its own way and
   * checks itself in.
   */
  plush: {
    name: 'Plush',
    rules:
      'Stuffing instead of Appetite and Energy. Can’t move alone or lead the group; others carry them for free (it uses their turn).',
    hooks: {
      modifyStatMax: (stat) =>
        stat === 'energy' || stat === 'appetite'
          ? { delta: BALANCE.plush.stuffingMax - BALANCE.stats.max }
          : undefined,
      canAct(q, ctx) {
        if (q.role !== 'actor') return undefined;
        const name = ctx.self.name;
        if (q.action.type === 'moveAll') return `${name} is a plush. Someone has to carry them.`;
        if (q.action.type !== 'move') return undefined;
        // Nobody left on the trail to carry them: they make their own way in.
        const carrierLeft = ctx.state.hikers.some(
          (h) => h.status === 'active' && h.family !== 'plush',
        );
        if (!carrierLeft && BALANCE.rules.strandedPlushMovesAlone) return undefined;
        if (!ctx.canMoveAlone()) return 'A Plush can’t move alone: someone has to carry them.';
        // Their own move (Shifty) never checks them in: someone has to bring them.
        return q.action.toTileId === ctx.state.section.checkpointId
          ? `${name} can’t check in alone. Someone has to bring them.`
          : undefined;
      },
      modifyCost(q, ctx) {
        if (q.subjectId !== ctx.self.id || q.role !== 'brought') return undefined;
        return { source: 'Carried', percent: -100 };
      },
    },
  },

  cat: {
    name: 'Cat',
    hooks: {
      modifyCost(q, ctx) {
        if (q.subjectId !== ctx.self.id) return undefined;
        if (q.key === 'move.appetite' || q.key === 'moveAll.perHiker') {
          return { source: 'Cat', ...FREE };
        }
        return undefined;
      },
      modifyCapacity(q) {
        return q.key === 'bag.slots' ? { source: 'Cat', flat: -1 } : undefined;
      },
    },
  },
};
