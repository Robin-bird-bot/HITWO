/**
 * What a pass gives the settings board when it hosts (87-online-co-op.md,
 * section 2.3): its last level and length, its last Custom rules and its
 * presets, the slot the hike goes in, whether Black Diamond is open, and the
 * online hikes in its slots that can go on (93-co-op-continue-and-resume.md,
 * section 2.2).
 */
import { savedHikeOf, type SavedHike } from '../../../net/continueHike';
import type { BoardSetup } from '../../../net/roomSettings';
import { slotPlayed, type SlotIndex, type TrailPass } from '../../../store/passes';
import { passStore } from '../../app/gameStore';
import { openingSetup } from '../../custom/customWindow';
import { levelOpen, startingPick } from '../../levels/howHard';
import { slotViews } from '../../menu/menuFlow';

/** This pass's unfinished online hikes, in slot order, read without opening them. */
export const savedHikes = (pass: TrailPass): SavedHike[] =>
  slotViews(pass, (slot) => passStore.peekSlot(pass.id, slot)).flatMap(
    (v) => (v.state && savedHikeOf(v.state, v.slot, slotPlayed(pass, v.slot))) ?? [],
  );

/** A pass's own online hike with this player in it, for a joiner who has the save (93, section 2.5). */
export const hikeWith = (pass: TrailPass, player: string): SlotIndex | null =>
  (savedHikes(pass).find((h) => h.players.some((p, i) => i > 0 && !p.left && p.pass === player))
    ?.slot as SlotIndex | undefined) ?? null;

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
    saved: savedHikes(pass),
    hostPass: pass.id,
  };
}
