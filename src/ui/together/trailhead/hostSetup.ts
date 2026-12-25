/**
 * What a pass gives the settings board when it hosts (87-online-co-op.md,
 * section 2.3): its last level and length, its last Custom rules and its
 * presets, the slot the hike goes in, and whether Black Diamond is open.
 */
import type { BoardSetup } from '../../../net/roomSettings';
import type { TrailPass } from '../../../store/passes';
import { passStore } from '../../app/gameStore';
import { openingSetup } from '../../custom/customWindow';
import { levelOpen, startingPick } from '../../levels/howHard';
import { slotViews } from '../../menu/menuFlow';

export function hostSetup(pass: TrailPass, openAll: boolean): BoardSetup {
  const { record } = pass;
  const { difficulty, length } = startingPick(record, openAll);
  const views = slotViews(pass, (slot) => passStore.peekSlot(pass.id, slot));
  return {
    level: difficulty,
    length,
    rules: openingSetup(record).rules,
    presets: record.customPresets.map((p) => p.name),
    slot: views.find((v) => v.kind === 'empty')?.slot ?? null,
    black: levelOpen(record, 'blackDiamond', openAll),
  };
}
