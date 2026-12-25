/**
 * The trail passes on this computer, for the UI (46-menu-and-trail-passes.md,
 * section 3): a small external store over `passes.ts`, like the game store.
 * It keeps each pass's record as its hikes start, open and end (through the
 * game store's hooks), and the minigames they play (`metGames`). It moves the
 * old single autosave into the first pass's Slot 1, and reads and adds save
 * codes.
 */
import { isOnline, type CoopOrder, type PlayerIndex } from '../engine/coop';
import type { DifficultyId, HikeLength } from '../config/difficulty';
import type { GameState, LoadResult } from '../engine';
import type { CustomRules } from '../engine/custom';
import type { ClassId } from '../engine/types';
import type { KeyKind } from '../content/packs';
import type { StorageLike } from './autosave';
import type { GameStoreHooks, SlotRef } from './gameStore';
import { applyCode, type CodeSaid } from './codes';
import type { CapsAmount } from './goldenCaps';
import { openSeen, playedGame, revealedKeys, type OpenSeen } from './metGames';
import {
  collectRepeat,
  keepHikers,
  openBundle,
  ripPack,
  type Collected,
  type KeptPack,
  type Ripped,
} from './packOpening';
import { unlockWithKeys } from './packs';
import { withSpotColor } from './playerColors';
import type { PlayerColorId } from '../content/playerColors';
import { showArt, spend, type Cost } from './shop';
import { earnUnlocks, seeUnlocks } from './unlocks';
import {
  collectAll,
  collectStamp,
  putOnPass,
  seenFresh,
  settleStamps,
  takeOffPass,
} from './stamps';
import type { StampId } from '../content/stamps';
import type { UnlockId } from '../content/unlocks';
import {
  playedOnAlone,
  adoptWaiting,
  backfillPastHikes,
  clearSlot,
  deletePass,
  editPass,
  makePass,
  meetGame,
  meetRangers,
  PASSES_KEY,
  seeCards,
  seeItems,
  heldItemIds,
  setTeamBuilds,
  setGalleryHikers,
  setSelect,
  setLastLevel,
  setLastCoopOrder,
  addCustomPreset,
  saveCustomPreset,
  renameCustomPreset,
  deleteCustomPreset,
  setLastCustom,
  putPass,
  readPasses,
  readSlotText,
  recordCoopEnd,
  recordOnlineEnd,
  recordEnd,
  recordStart,
  SLOT_INDEXES,
  touchSlot,
  waitingAutosave,
  withDailyPath,
  writePasses,
  type PassInput,
  type PassList,
  type PassResult,
  type SlotPlace,
  type Foil,
  type PassNotice,
  type PassStyle,
  type SelectPrefs,
  type TrailPass,
} from './passes';
import { deserialize } from '../engine';
import {
  encodeSaveCode,
  importPass,
  type CodeRead,
  type ImportMode,
  type ImportResult,
} from './saveCode';

export interface PassSnapshot {
  list: PassList;
  /** The stored list couldn't be read (section 3.6). */
  broken: boolean;
  /** An old hike in progress waits for the first pass's Slot 1 (section 3.5). */
  waiting: boolean;
  /** The pass picked this launch, or null on Who's Hiking at launch. */
  active: TrailPass | null;
  /**
   * A pass made this launch whose welcome gift hasn't been said yet (55,
   * section 9.1): the menu says it once.
   */
  welcome: string | null;
}

export interface PassStore {
  getSnapshot(): PassSnapshot;
  subscribe(listener: () => void): () => void;
  /**
   * Another window of this browser saved the passes (Play Together tried in
   * two windows): this one takes them, so it never writes its older copy over
   * them.
   */
  reload(): void;
  /**
   * Fills out a new pass and picks it (section 2.4). The waiting hike goes in
   * its Slot 1. Player 2's new pass in pass and play (72, section 1.2) isn't
   * picked: `activate: false`.
   */
  make(input: PassInput, options?: { activate?: boolean }): PassResult;
  edit(id: string, input: PassInput): PassResult;
  /** Deletes a pass and its slot saves. */
  remove(id: string): void;
  /** Picks a pass on Who's Hiking: it's the active one, and remembered as the last. */
  pick(id: string): void;
  /** A pass's save code: the pass and its slots' save texts. */
  saveCode(id: string): string | null;
  /** Adds a read save code's pass (section 2.7). It isn't picked. */
  importCode(read: Extract<CodeRead, { ok: true }>, mode: ImportMode): ImportResult;
  /** A slot's game, read without opening it (for the menu's lines and the slots' art). */
  peekSlot(passId: string, slot: SlotPlace): LoadResult;
  /** Deletes one slot's hike; the pass's record stays (47, section 15.3). */
  clearSlot(passId: string, slot: SlotPlace): void;
  /**
   * Keys opened a Locked hiker on this pass (49, section 3.3; 55, section
   * 12): golden keys (the hiker's cost) or one prismatic key. False, and
   * nothing spent, when the pass hasn't enough.
   */
  unlockHiker(passId: string, hikerId: string, key: KeyKind): boolean;
  /** The Team Builder's CUSTOM lineups changed (49, section 4.2). */
  setTeamBuilds(passId: string, builds: readonly (readonly (ClassId | null)[])[]): void;
  /** Who's Playing? picked these hikers for the Minigame Gallery (50, section 1.1). */
  setGalleryHikers(passId: string, ids: readonly string[]): void;
  /** Hiker Select's sort choices changed (or given the pass the first time; 71, section 8). */
  setSelect(passId: string, change: Partial<SelectPrefs>): void;
  /** How Hard?'s START: the level and length it opens on next time (54, section 5.2). */
  setLastLevel(passId: string, difficulty: DifficultyId, length: HikeLength): void;
  /** How do you take turns?'s NEXT (72, section 1.3). */
  setLastCoopOrder(passId: string, order: CoopOrder): void;
  /** Custom's presets (56-custom-black-diamond-and-shop.md, section 6). */
  addCustomPreset(passId: string, name: string, rules: CustomRules): void;
  saveCustomPreset(passId: string, index: number, rules: CustomRules): void;
  renameCustomPreset(passId: string, index: number, name: string): void;
  deleteCustomPreset(passId: string, index: number): void;
  /** A Custom hike's START: the setup the window opens on next time. */
  setLastCustom(passId: string, rules: CustomRules): void;
  /** A path picked in a Pick theme's Daily window (76, section 1.4), for that day. */
  pickDailyPath(passId: string, day: string, hikerId: string, treeId: string): void;
  /** A code typed into Settings (codes.ts): what to say about it. */
  enterCode(passId: string, text: string): CodeSaid;
  /** The menu said the welcome gift. */
  welcomed(): void;
  /**
   * Buys something in the Trading Post (55, section 10.4): pays the cost and
   * hands over what was bought (`then`) in one change. False, and nothing
   * spent, when the pass hasn't enough.
   */
  spend(passId: string, cost: Cost, then?: (p: TrailPass, now: string) => TrailPass): boolean;
  /** A bundle in the tray opened: its packs are picked, once (55, section 13.1). */
  openBundle(passId: string, index: number): void;
  /**
   * Rips the tray's pack at `index` (a bundle's pack `inner`): its cards are
   * drawn and kept on it until a hiker is chosen (55, section 14). Null when
   * there's no such pack.
   */
  ripPack(passId: string, index: number, inner?: number): Ripped | null;
  /**
   * A repeat turned over in a ripped pack: counted and paid at once, never
   * twice (56, section 23). Null when there's nothing to pay.
   */
  collectRepeat(passId: string, index: number, id: string): Collected | null;
  /**
   * Keeps the chosen new hiker from a ripped pack (the Mini Pack: every new
   * one), or cashes in the chosen repeat (55, section 13.4; 56, section 23;
   * 59, section 11).
   */
  keepHikers(passId: string, index: number, chosen: readonly string[]): KeptPack | null;
  /** Changes the looks a pass has on (55, sections 16 to 19): flag, table, device, cover. */
  setStyle(passId: string, change: (style: PassStyle) => PassStyle): void;
  /**
   * Puts an owned player color on a spot (56, section 19.3); the spot that
   * had it takes this spot's old one.
   */
  setSpotColor(passId: string, spot: number, id: PlayerColorId): void;
  /**
   * The Trading Post has shown the pass's notes (56, section 19.2): they're
   * cleared. The menu clears only what it shows: `kind` (58, section 13).
   */
  clearNotices(passId: string, kind?: PassNotice['kind']): void;
  /** Unlocks looked at in the shop: no longer NEW (58, section 13). */
  seeUnlocks(passId: string, ids: readonly UnlockId[]): void;
  /** Shows an owned golden or prismatic card for a hiker, or Standard (null) (55, section 15.4). */
  showArt(passId: string, hikerId: string, foil: Foil | null): void;
  /** Collects one stamp tier's caps ("stampId:tier"), or all that wait (74, section 3.7). */
  collectStamp(passId: string, key: string): void;
  collectAllStamps(passId: string): void;
  /** Puts a stamp on the pass (with 6 there, `replacing` comes off), or takes one off (74, section 3.9). */
  putStampOnPass(passId: string, id: StampId, replacing?: StampId): void;
  takeStampOff(passId: string, id: StampId): void;
  /** The end-of-hike window showed the new stamps (74, section 3.10). */
  seenFreshStamps(passId: string): void;
  /**
   * A ranger was met on a hike: a pop-up Merchant's window (its theme id) or
   * the Traveling Trader's (`'trader'`) opened (76, section 5.6).
   */
  meetRanger(passId: string, id: string): void;
  /**
   * A pass's golden and prismatic caps just before a hike paid them, when it
   * paid this launch (55, section 9.2: the end board's caps fly from here).
   * Null for a hike that paid before, or never.
   */
  paidBefore(passId: string, seed: number): CapsAmount | null;
  /** The game store's hooks: they keep the record. */
  readonly gameHooks: GameStoreHooks;
  /**
   * An online hike on a joiner's device (87-online-co-op.md, section 3), which
   * has no slot here: this pass sees what's in it (cards, games, items) as it
   * goes, and gets the hike when it ends, or as they leave it for good.
   */
  sawOnline(id: string, state: GameState, player: PlayerIndex, left?: boolean): void;
}

export function createPassStore({
  storage,
  now,
  rand,
}: {
  storage: StorageLike | undefined;
  /** The time, as an ISO string. */
  now: () => string;
  rand: () => number;
}): PassStore {
  const read = readPasses(storage, now());
  // Finished slots from before Past Hikes (or whose end screen crashed) join it (51, section 1.2).
  const filled = backfillPastHikes(storage, read.list);
  if (filled !== read.list) writePasses(storage, filled);
  let list = filled;
  /** The saved passes as this window last knew them, to tell when another window wrote them. */
  let known: string | null = null;
  let waiting: GameState | null = list.passes.length === 0 ? waitingAutosave(storage) : null;
  let active: string | null = null;
  let welcome: string | null = null;
  const listeners = new Set<() => void>();

  const snapshotOf = (): PassSnapshot => ({
    list,
    broken: read.broken,
    waiting: !!waiting,
    active: list.passes.find((p) => p.id === active) ?? null,
    welcome,
  });
  let snapshot = snapshotOf();

  /**
   * Another window of this browser may have saved the passes since: two
   * windows on one computer (87, section 9) end a hike in the same instant,
   * before the `storage` event comes. So a change is made to what's saved now.
   */
  const catchUp = () => {
    const raw = savedText();
    if (raw === null || raw === known) return;
    const again = readPasses(storage, now());
    if (again.broken || again.fresh) return;
    known = raw;
    list = again.list;
    snapshot = snapshotOf();
  };
  const savedText = (): string | null => {
    try {
      return storage?.getItem(PASSES_KEY) ?? null;
    } catch {
      return null;
    }
  };

  known = savedText();

  const commit = (next: PassList) => {
    list = next;
    // Refused by the browser, what's saved is still what it was.
    if (writePasses(storage, list)) known = savedText();
    snapshot = snapshotOf();
    for (const l of listeners) l();
  };
  const passOf = (id: string) => list.passes.find((p) => p.id === id);
  /**
   * Changes one pass's record, saving only when something changed. When what
   * the unlocks read changed (a hike recorded, a repeat collected, a hiker
   * unlocked, a game met), it earns what it now meets (58, section 13).
   */
  const update = (id: string, change: (p: TrailPass) => TrailPass) => {
    catchUp();
    const p = passOf(id);
    if (!p) return;
    const changed = change(p);
    const unlocked = unlocksMayChange(p, changed) ? earnUnlocks(changed) : changed;
    // Golden caps earned (a repeat cashed in) can earn a Golden Touch tier (74, section 3.7).
    const next = unlocked.capsEarned.gold !== p.capsEarned.gold ? settleStamps(unlocked) : unlocked;
    if (next !== p) commit(putPass(list, next));
  };

  const peeks = new Map<string, { text: string | null; result: LoadResult }>();
  /** Each open slot's open card, to tell when a minigame closes (it was played). */
  const seen = new Map<string, OpenSeen | null>();
  // Each open slot's log, read up to here (the cards revealed since go on the Art wall).
  const logFrom = new Map<string, number>();
  const seenKey = ({ passId, slot }: SlotRef) => `${passId}/${slot}`;
  /** The caps each pass had before a hike paid this launch, by pass and seed. */
  const paid = new Map<string, CapsAmount>();
  const paidKey = (passId: string, seed: number) => `${passId}#${seed}`;
  /** Records a slot's end (if it ended), keeping what the pass had before it paid. */
  const recordAndPay = (p: TrailPass, slot: SlotPlace, state: GameState): TrailPass => {
    const ended = recordEnd(p, slot, state, now());
    keepPaid(p, ended, state);
    // Pass and play: player 2's pass gets the hike once player 1's has it.
    if (ended !== p && state.coop) partnerDue = state;
    return ended;
  };
  const keepPaid = (p: TrailPass, ended: TrailPass, state: GameState) => {
    if (ended.caps.gold !== p.caps.gold || ended.caps.prism !== p.caps.prism) {
      paid.set(paidKey(p.id, state.seed), p.caps);
    }
  };
  /** A pass and play hike player 1's pass just recorded, for player 2's (72, section 8). */
  let partnerDue: GameState | null = null;
  /**
   * Player 2's pass gets the hike too, after player 1's: nothing when it
   * isn't on this device (72, section 1.5).
   */
  const recordPartner = () => {
    const state = partnerDue;
    partnerDue = null;
    const partner = state?.coop?.players[1];
    if (!state || !partner || isOnline(state)) return;
    update(partner.passId, (p) => {
      const ended = recordCoopEnd(p, state, now());
      keepPaid(p, ended, state);
      return ended;
    });
  };

  /** What the hike shows since the last look, for the Gallery: a change to the pass. */
  const noticed = (key: string, state: GameState): ((p: TrailPass) => TrailPass) => {
    const open = openSeen(state);
    const played = playedGame(seen.get(key) ?? null, open);
    seen.set(key, open);
    // Cards revealed since the last change: the Art wall shows their posters.
    const revealed = revealedKeys(state, logFrom.get(key) ?? state.nextEventId);
    logFrom.set(key, state.nextEventId);
    return (was) => {
      // A minigame was played: the Gallery unlocks it.
      const met = played ? meetGame(was, played) : was;
      const saw = revealed.length ? seeCards(met, revealed) : met;
      // The Art gallery's ITEMS and RANGERS (76, section 5.6): what's held, the station.
      const held = seeItems(saw, heldItemIds(state));
      return state.station ? meetRangers(held, [state.station.themeId]) : held;
    };
  };

  return {
    getSnapshot: () => snapshot,
    reload() {
      catchUp();
      for (const l of listeners) l();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    make(input, { activate = true } = {}) {
      catchUp();
      const made = makePass(list, input, { now: now(), rand });
      if (!made.ok) return made;
      let pass = made.pass;
      if (!activate) {
        commit(putPass(made.list, pass));
        return { ok: true, list, pass };
      }
      if (waiting) {
        const adopted = adoptWaiting(storage, pass, waiting, now());
        if (adopted) {
          pass = adopted;
          waiting = null;
        }
      }
      active = pass.id;
      welcome = pass.id;
      commit({ ...putPass(made.list, pass), last: pass.id });
      return { ok: true, list, pass };
    },
    edit(id, input) {
      catchUp();
      const edited = editPass(list, id, input);
      if (edited.ok) commit(edited.list);
      return edited;
    },
    remove(id) {
      catchUp();
      if (active === id) active = null;
      commit(deletePass(storage, list, id));
    },
    pick(id) {
      catchUp();
      if (!passOf(id)) return;
      active = id;
      commit({ ...list, last: id });
    },
    saveCode(id) {
      const pass = passOf(id);
      if (!pass) return null;
      const texts = SLOT_INDEXES.map((i) => readSlotText(storage, id, i)) as [
        string | null,
        string | null,
        string | null,
      ];
      return encodeSaveCode(pass, texts);
    },
    importCode(code, mode) {
      catchUp();
      const added = importPass(storage, list, code, mode, rand);
      if (added.ok) commit(added.list);
      return added;
    },
    clearSlot(passId, slot) {
      catchUp();
      commit(clearSlot(storage, list, passId, slot));
    },
    unlockHiker(passId, hikerId, key) {
      let opened = false;
      update(passId, (p) => {
        const next = unlockWithKeys(p, hikerId, key);
        opened = !!next;
        return next ?? p;
      });
      return opened;
    },
    setTeamBuilds(passId, builds) {
      update(passId, (p) => setTeamBuilds(p, builds));
    },
    setGalleryHikers(passId, ids) {
      update(passId, (p) => setGalleryHikers(p, ids));
    },
    setSelect(passId, change) {
      update(passId, (p) => setSelect(p, change));
    },
    setLastLevel(passId, difficulty, length) {
      update(passId, (p) => setLastLevel(p, difficulty, length));
    },
    setLastCoopOrder(passId, order) {
      update(passId, (p) => setLastCoopOrder(p, order));
    },
    addCustomPreset(passId, name, rules) {
      update(passId, (p) => addCustomPreset(p, name, rules));
    },
    saveCustomPreset(passId, index, rules) {
      update(passId, (p) => saveCustomPreset(p, index, rules));
    },
    renameCustomPreset(passId, index, name) {
      update(passId, (p) => renameCustomPreset(p, index, name));
    },
    deleteCustomPreset(passId, index) {
      update(passId, (p) => deleteCustomPreset(p, index));
    },
    setLastCustom(passId, rules) {
      update(passId, (p) => setLastCustom(p, rules));
    },
    pickDailyPath(passId, day, hikerId, treeId) {
      update(passId, (p) => withDailyPath(p, day, hikerId, treeId));
    },
    enterCode(passId, text) {
      const p = passOf(passId);
      if (!p) return 'no';
      const { said } = applyCode(p, text);
      // Through `update`, so the caps and unlocks settle as any other change does.
      if (said === 'unlocked' || said === 'caps') update(passId, (q) => applyCode(q, text).pass);
      return said;
    },
    peekSlot(passId, slot) {
      const text = readSlotText(storage, passId, slot);
      const key = `${passId}/${slot}`;
      const hit = peeks.get(key);
      if (hit && hit.text === text) return hit.result;
      const result = deserialize(text);
      peeks.set(key, { text, result });
      return result;
    },
    welcomed() {
      if (!welcome) return;
      welcome = null;
      snapshot = snapshotOf();
      for (const l of listeners) l();
    },
    spend(passId, cost, then) {
      let paid = false;
      update(passId, (p) => {
        const spent = spend(p, cost);
        if (!spent) return p;
        paid = true;
        return then ? then(spent, now()) : spent;
      });
      return paid;
    },
    openBundle(passId, index) {
      update(passId, (p) => openBundle(p, index, rand));
    },
    ripPack(passId, index, inner) {
      let out: Ripped | null = null;
      update(passId, (p) => {
        out = ripPack(p, index, rand, inner);
        return out?.pass ?? p;
      });
      return out;
    },
    collectRepeat(passId, index, id) {
      let out: Collected | null = null;
      update(passId, (p) => {
        out = collectRepeat(p, index, id);
        return out?.pass ?? p;
      });
      return out;
    },
    keepHikers(passId, index, chosen) {
      let out: KeptPack | null = null;
      update(passId, (p) => {
        out = keepHikers(p, index, chosen);
        return out?.pass ?? p;
      });
      return out;
    },
    setStyle(passId, change) {
      update(passId, (p) => {
        const style = change(p.style);
        return style === p.style ? p : { ...p, style };
      });
    },
    setSpotColor(passId, spot, id) {
      update(passId, (p) => {
        const style = withSpotColor(p.style, p, spot, id);
        return style === p.style ? p : { ...p, style };
      });
    },
    clearNotices(passId, kind) {
      update(passId, (p) => {
        if (!p.notices) return p;
        const left = kind ? p.notices.filter((n) => n.kind !== kind) : [];
        if (left.length === p.notices.length) return p;
        const rest = { ...p };
        delete rest.notices;
        return left.length ? { ...rest, notices: left } : rest;
      });
    },
    seeUnlocks(passId, ids) {
      update(passId, (p) => seeUnlocks(p, ids));
    },
    showArt(passId, hikerId, foil) {
      update(passId, (p) => showArt(p, hikerId, foil));
    },
    collectStamp(passId, key) {
      update(passId, (p) => collectStamp(p, key));
    },
    collectAllStamps(passId) {
      update(passId, (p) => collectAll(p));
    },
    putStampOnPass(passId, id, replacing) {
      update(passId, (p) => putOnPass(p, id, replacing));
    },
    takeStampOff(passId, id) {
      update(passId, (p) => takeOffPass(p, id));
    },
    seenFreshStamps(passId) {
      update(passId, (p) => seenFresh(p));
    },
    meetRanger(passId, id) {
      update(passId, (p) => meetRangers(p, [id]));
    },
    paidBefore(passId, seed) {
      return paid.get(paidKey(passId, seed)) ?? null;
    },
    sawOnline(id, state, player, left) {
      const notice = noticed(`${id}/online/${state.seed}`, state);
      update(id, (was) => {
        const p = notice(was);
        const ended = recordOnlineEnd(p, state, player, now(), left);
        keepPaid(p, ended, state);
        return ended;
      });
    },
    gameHooks: {
      opened({ passId, slot }: SlotRef, state) {
        seen.set(seenKey({ passId, slot }), openSeen(state));
        if (state) logFrom.set(seenKey({ passId, slot }), state.nextEventId);
        update(passId, (p) => {
          const touched = touchSlot(p, slot, state, now());
          return state ? recordAndPay(touched, slot, state) : touched;
        });
        recordPartner();
      },
      started({ passId, slot }, state) {
        seen.set(seenKey({ passId, slot }), openSeen(state));
        logFrom.set(seenKey({ passId, slot }), state.nextEventId);
        update(passId, (p) => recordStart(p, slot, state, now()));
      },
      changed({ passId, slot }, state) {
        const notice = noticed(seenKey({ passId, slot }), state);
        update(passId, (was) => {
          const p = notice(playedOnAlone(was, slot, state));
          const ended = recordAndPay(p, slot, state);
          if (ended !== p) return ended;
          // Into the next biome: the pass's footer follows.
          return p.record.lastBiome === state.section.biome
            ? p
            : { ...p, record: { ...p.record, lastBiome: state.section.biome } };
        });
        recordPartner();
      },
    },
  };
}

/** Did a change touch what the unlocks read (by reference: the store's changes copy what they change)? */
function unlocksMayChange(was: TrailPass, now: TrailPass): boolean {
  const a = was.record;
  const b = now.record;
  return (
    was.repeats !== now.repeats ||
    a.pastHikes !== b.pastHikes ||
    a.tierVWins !== b.tierVWins ||
    a.unlocked !== b.unlocked ||
    a.seenCards !== b.seenCards ||
    a.metGames !== b.metGames
  );
}
