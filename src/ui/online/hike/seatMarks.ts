/**
 * How everyone's hikers are doing in a game they all play at once
 * (88-minigames-online.md, section 4): what each player's device says as it
 * goes, then their result once it's in.
 */
import { useEffect, useMemo, useState } from 'react';
import { parseMarks, type HikerMarks } from '../../../minigames/online';
import type { MgFrame } from '../../../net/mg';
import { onlineStore } from '../onlineStore';

export type SeatMarks = Readonly<Record<number, HikerMarks>>;

/** The marks with each result that's in: its passes and fails, and the last score. */
export function withResults(marks: SeatMarks, frame: MgFrame): SeatMarks {
  const out: Record<number, HikerMarks> = { ...marks };
  frame.turns?.forEach((turn, i) => {
    const r = frame.results[i];
    if (!r) return;
    const was = marks[turn.seat] ?? {};
    out[turn.seat] = Object.fromEntries(
      turn.hikers.map((id) => {
        const score = was[id]?.score;
        return [
          id,
          {
            mark: r.safe.includes(id) ? ('passed' as const) : ('failed' as const),
            ...(score === undefined ? {} : { score }),
          },
        ];
      }),
    );
  });
  return out;
}

/** Everyone's marks. `on` while a game's up that players play at once. */
export function useSeatMarks(frame: MgFrame, on: boolean): SeatMarks {
  const [heard, setHeard] = useState<{ id: string; marks: SeatMarks }>({ id: '', marks: {} });
  const { id } = frame;
  useEffect(() => {
    if (!on) return;
    return onlineStore.onLive((kind, data, seat) => {
      const marks = kind === 'marks' ? parseMarks(data) : null;
      if (!marks) return;
      setHeard((h) => ({ id, marks: { ...(h.id === id ? h.marks : {}), [seat]: marks } }));
    });
  }, [id, on]);
  return useMemo(() => withResults(heard.id === id ? heard.marks : {}, frame), [heard, id, frame]);
}
