/** The room code this browser keeps for a pass that joined a hike (87-online-co-op.md, section 7). */
import type { RoomCode } from '../../net/roomCode';
import { browserStorage } from '../../store/autosave';
import { forgetRoom, keepRoom, keptRoom } from '../../store/rejoin';

const storage = browserStorage();

export const wayBack = (passId: string): RoomCode | null => keptRoom(storage, passId, Date.now());
export const keepWayBack = (passId: string, code: string): void =>
  keepRoom(storage, passId, code, Date.now());
export const forgetWayBack = (passId: string): void => forgetRoom(storage, passId, Date.now());
