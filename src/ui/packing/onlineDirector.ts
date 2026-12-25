/**
 * The packing screen's director online (87-online-co-op.md, section 3.2):
 * what this player presses goes to the room (net/packRoom.ts), and what
 * everyone did comes back from it in order, to play one after another. The
 * items machine is everyone's, so all of it plays here. In the resources
 * this player's own machine plays, and the others' bundles just land in
 * their hikers' trays, whatever is going on here.
 */
import { BALANCE } from '../../config/balance';
import type { PackHeard, PackRoom } from '../../net/packRoom';
import {
  bundlesDone,
  canSpin,
  canTake,
  itemsDone,
  owed,
  targets,
  type ForceSpin,
  type PackingState,
} from '../../packing/logic';
import { canVote, packApply, packSteps, seenBy } from '../../packing/online';
import type { Rect } from './machine';
import { PackingDirector, reelView, wait } from './useDirector';

/** A symbol this player let go of over their hiker, waiting for the host's word. */
interface Hand {
  reel: number;
  hiker: number;
  ghost: HTMLElement | null;
  from: Rect | null;
  done(ok: boolean): void;
}

/** What the look draws of the screens: a player with no hikers left has 3 dark ones. */
const darkScreens = (s: PackingState) =>
  (s.reels.length ? s.reels : Array.from({ length: BALANCE.packing.bundleReels })).map(() =>
    reelView(false, true),
  );

export class OnlineDirector extends PackingDirector {
  /** Everyone's packing, as far as this screen has played it. */
  private full: PackingState;
  /** …which is up to this action. */
  private n: number;
  private hand: Hand | null = null;
  private playing = true;
  private readyShown = false;
  private off: (() => void) | null = null;
  private goOn: ReturnType<typeof setTimeout> | null = null;
  private readonly room: PackRoom;
  private readonly mine: number;

  constructor(room: PackRoom, mine: number) {
    const run = room.get();
    if (!run) throw new Error('No packing to open');
    super(seenBy(run.state, mine));
    this.room = room;
    this.mine = mine;
    this.full = run.state;
    this.n = run.n;
    this.view.reels = darkScreens(this.state);
  }

  private set(full: PackingState): void {
    this.full = full;
    this.state = seenBy(full, this.mine);
  }

  override start(): void {
    super.start();
    this.off ??= this.room.subscribe(() => void this.drain());
    if (!this.playing) void this.drain();
  }

  override stop(): void {
    super.stop();
    this.off?.();
    this.off = null;
    if (this.goOn) clearTimeout(this.goOn);
    this.goOn = null;
  }

  /** The machine is on. Someone who's back finds what's on its screens, and who took what. */
  protected override async opened(run: number): Promise<void> {
    const f = this.fx();
    if (f && this.state.step === 'resources' && owed(this.state)) await f.turn(this.state.turn);
    await this.lightUp();
    if (run !== this.run) return;
    for (const [i, r] of this.state.reels.entries()) {
      const rv = this.view.reels[i];
      if (!rv) continue;
      rv.shown = r.value;
      rv.locked = r.locked;
      rv.takenBy = r.takenBy;
    }
    this.view.respins = this.state.respins;
    if (!this.state.freeSpin) f?.resumed?.();
    this.rest();
    this.playing = false;
    void this.drain();
  }

  /** Nothing's moving: the machine waits for this player. */
  private rest(): void {
    if (this.state.freeSpin && owed(this.state) && this.state.step !== 'done') this.arm();
    this.view.busy = this.hand !== null;
    this.render();
  }

  // ---------------------------------------------------- what this player does

  override pull(force?: ForceSpin): void {
    const f = this.fx();
    if (!f || this.view.busy || this.state.step === 'done') return;
    const items = this.state.step === 'items';
    if (items ? !canVote(this.full, this.mine) : !canSpin(this.state)) {
      if (owed(this.state) && this.state.reels.some((r) => r.lit)) f.noRespins();
      return;
    }
    const rig = force ?? this.env?.takeForce() ?? undefined;
    const rigged = rig ? { force: rig } : {};
    if (items) {
      f.sounds.clack();
      const voted = this.full.online?.votes[this.mine];
      this.room.act(voted ? { do: 'unvote' } : { do: 'vote', ...rigged });
      return;
    }
    this.view.busy = true;
    this.render();
    this.room.act({ do: 'scan', ...rigged }, () => {
      this.view.busy = this.playing;
      this.render();
    });
  }

  override async takeTo(
    reel: number,
    hiker: number,
    ghost: HTMLElement | null,
    from: Rect | null,
  ): Promise<boolean> {
    if (!this.fx() || this.hand) return false;
    if (this.view.busy || !canTake(this.state, reel) || !targets(this.state).includes(hiker)) {
      if (this.state.seats[hiker]) this.gotThere(reel);
      return false;
    }
    this.view.busy = true;
    this.render();
    return new Promise((done) => {
      this.hand = { reel, hiker, ghost, from, done };
      this.room.act({ do: 'take', reel, hiker }, () => {
        this.letGo(false);
        this.gotThere(reel);
      });
    });
  }

  private letGo(ok: boolean): void {
    const { hand } = this;
    this.hand = null;
    if (!ok) this.view.busy = this.playing;
    hand?.done(ok);
    this.render();
  }

  /** Another player got to this screen first (or to the jackpot): who. */
  private gotThere(reel: number): void {
    if (this.full.step !== 'items') return;
    const s = this.room.get()?.state ?? this.full;
    const r = s.reels[reel];
    if (!r || (r.lit && !r.locked)) return;
    const theirs = this.room
      .since(0)
      .filter((h) => h.by !== this.mine && h.a.do === 'take')
      .reverse();
    const by = theirs.find((h) => h.a.do === 'take' && h.a.reel === reel) ?? theirs[0];
    if (by) this.view.first = { player: by.by, id: this.id() };
    this.render();
  }

  /** START THE HIKE: the host's. */
  override next(): void {
    if (this.view.next !== 'hike' || this.view.busy) return;
    this.room.act({ do: 'finish' });
  }

  protected override canGoOn(): boolean {
    // The resources come by themselves; READY (below) shows the host's button.
    return false;
  }

  // ------------------------------------------------------- what everyone does

  /** Plays what's happened since, one thing after another. */
  private async drain(): Promise<void> {
    if (this.playing) {
      this.landTheirs();
      return;
    }
    this.playing = true;
    const run = this.run;
    for (;;) {
      const h = this.room.since(this.n)[0];
      if (h) await this.play(h);
      else if (this.full.step === 'resources' && !this.readyShown && bundlesDone(this.full)) {
        await this.ready();
      } else break;
      if (run !== this.run) break;
    }
    this.playing = false;
    this.view.busy = this.hand !== null;
    this.render();
    this.moveOn();
  }

  /** In the resources, another player's scans and bundles touch nothing of this one's. */
  private readonly isTheirs = (h: PackHeard): boolean =>
    this.full.step === 'resources' &&
    h.by !== this.mine &&
    (h.a.do === 'scan' || h.a.do === 'take');

  /** The others' bundles, while something of this player's is playing. */
  private landTheirs(): void {
    for (let h = this.room.since(this.n)[0]; h && this.isTheirs(h);) {
      this.land(h);
      h = this.room.since(this.n)[0];
    }
  }

  private land(h: PackHeard): void {
    this.n = h.n;
    this.set(packApply(this.full, h.a, h.by));
    if (h.a.do === 'take') {
      const { hiker } = h.a;
      const slot = (this.full.packs[hiker]?.bundles.length ?? 1) - 1;
      this.view.bounce = { hiker, id: this.id() };
      this.view.pop = { hiker, slot, bundle: true, id: this.id() };
    }
    this.render();
  }

  private async play(h: PackHeard): Promise<void> {
    if (this.isTheirs(h)) {
      this.land(h);
      return;
    }
    this.n = h.n;
    for (const step of packSteps(this.full, h.a, h.by)) {
      const was = this.state;
      const to = seenBy(step.state, this.mine);
      // What the others did on their own machines meanwhile stays.
      const commit = () =>
        this.set(
          this.full.step === 'resources' && step.kind !== 'finish'
            ? packApply(this.full, h.a, h.by)
            : step.state,
        );
      switch (step.kind) {
        case 'vote':
          commit();
          if (h.by !== this.mine) this.fx()?.sounds.pop();
          this.render();
          break;
        case 'spin':
          await this.playSpin(was, to, commit);
          break;
        case 'take': {
          if (h.a.do !== 'take') break;
          const hand = h.by === this.mine ? this.hand : null;
          await this.playTake(was, to, h.a, hand?.ghost ?? null, hand?.from ?? null, commit);
          if (hand) this.letGo(true);
          break;
        }
        case 'resources':
          await this.playResources(() => {
            commit();
            return this.state;
          });
          break;
        case 'finish':
          commit();
          await this.playFinish(this.state);
          break;
        case 'hand':
          commit();
          this.render();
          // The host was done, and has another hiker's bundles to take.
          if (this.state.step === 'resources' && this.state.turn !== was.turn) {
            await this.startTurn(this.state);
          }
          break;
      }
    }
  }

  /** A hiker's last bundle, with none of this player's to follow: READY waits for everyone's. */
  protected override async after(prev: PackingState, s: PackingState): Promise<void> {
    if (s.step === 'items' || s.turn !== prev.turn) await super.after(prev, s);
  }

  /** A player with no hikers of their own any more has nothing to scan. */
  protected override async startTurn(s: PackingState): Promise<void> {
    if (owed(s)) {
      await super.startTurn(s);
      return;
    }
    this.view.reels = darkScreens(s);
    this.view.respins = 0;
    this.render();
  }

  /** Every hiker has their bundles: the host's to start. */
  private async ready(): Promise<void> {
    this.readyShown = true;
    await wait(400);
    await this.stamp('ready', true);
    this.view.next = this.mine === 0 ? 'hike' : null;
    this.render();
  }

  /** Every item is in: a moment later the resources come by themselves, from the host. */
  private moveOn(): void {
    if (this.mine !== 0 || this.goOn || !itemsDone(this.full)) return;
    this.goOn = setTimeout(() => {
      this.goOn = null;
      this.room.act({ do: 'resources' });
    }, BALANCE.online.packing.moveOnSec * 1000);
  }
}
