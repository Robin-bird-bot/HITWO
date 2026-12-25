/**
 * The camp's room is the session's (87-online-co-op.md, section 2.3): who's
 * here, how many hikers each has, and the top line's news of the settings
 * board and the colors.
 */
import { campRoom, type Camp, type CampLink } from './campRoom';
import type { PlayerCard } from './protocol';
import { hikersAt } from './continueHike';
import { boxesOf, pickedSave } from './roomSettings';
import { noHiker, type Session, type SessionState } from './session';

/** A player as the camp tells them apart: they may change color, not name. */
export const whoIs = (c: PlayerCard): string => `${c.portrait} ${c.name}`;

/** How many hikers this player has: in a picked saved hike, their place's (and they can always start it). */
function hikersOfSeat({ board }: SessionState, seat: number): number {
  if (!board) return 1;
  const save = pickedSave(board);
  return save ? Math.max(1, hikersAt(save, save.by.indexOf(seat))) : boxesOf(board.boxes, seat);
}

/** The session as the camp needs it. */
export function campLink(session: Session): CampLink {
  let of: SessionState | null = null;
  let now: ReturnType<CampLink['now']>;
  return {
    now() {
      const s = session.get();
      // On the way into a saved hike the seats are its places (93, section 2.4): the camp stays as it was.
      if (s !== of && !(of && s.resumed)) {
        of = s;
        now = {
          host: s.role === 'host',
          mySeat: s.mySeat,
          who: s.seats.map((x) => whoIs(x.card)),
          names: s.seats.map((x) => x.card.name),
          colors: s.seats.map((x) => x.card.colorId),
          hikers: s.seats.map((_, i) => hikersOfSeat(s, i)),
          here: s.screen === 'lobby',
        };
      }
      return now;
    },
    send: session.send,
    toAll: session.toAll,
    start() {
      if (!noHiker(session.get()).length) session.act('startHike');
    },
  };
}

/** The session's camp, with its messages and the room's news going to it. */
export function campOf(session: Session): Camp {
  const camp = campRoom({ link: campLink(session) });
  let news = session.get().boardNews?.n ?? 0;
  let clash = session.get().clash?.n ?? 0;
  session.onCamp((msg, seat) => camp.hear(msg, seat));
  session.subscribe(() => {
    const s = session.get();
    if (s.screen === 'pick' || s.resumed) return;
    camp.roomChanged();
    if (s.boardNews && s.boardNews.n > news) camp.tell({ k: 'board', news: s.boardNews.news });
    if (s.clash && s.clash.n > clash) camp.tell({ k: 'clash', seat: s.clash.seat });
    news = s.boardNews?.n ?? 0;
    clash = s.clash?.n ?? 0;
  });
  return camp;
}
