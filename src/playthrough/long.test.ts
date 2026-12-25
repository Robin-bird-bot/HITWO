/**
 * The long form, for `npm run playthrough` alone (tools/playthrough.mjs): it
 * says how each hike went in a line of JSON, and the tool adds them up.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeDevices } from '../net/testing';
import { lineOf, playHike } from './hike';
import { onlineLine, playOnline } from './online';

// This project has no Node types: say what this file reads.
declare const process: { env: Record<string, string | undefined> };
const { HIKES, FROM, ONLINE, SHOW } = process.env;
const from = Number(FROM ?? 0);
const count = Number(HIKES ?? 0);
const online = Number(ONLINE ?? 0);

const say = (what: object) => console.log(`PLAYTHROUGH ${JSON.stringify(what)}`);

describe.skipIf(!count && !online)('the long form', () => {
  beforeAll(() => void vi.useFakeTimers());
  afterAll(() => void vi.useRealTimers());

  it('plays every hike', { timeout: 60 * 60_000 }, async () => {
    const failed: string[] = [];
    for (let seed = from; seed < from + count; seed++) {
      const { plan, days, moves, games, did, end, problem, last } = playHike(seed);
      say({ kind: plan.kind, days, moves, games, did, end, seed, problem });
      if (problem) failed.push(`${seed}: ${problem}`);
      if (problem || SHOW) {
        const line = lineOf({ plan, days, moves, games, did, end, sections: 0 });
        console.log([line, problem ?? '', ...(last ?? [])].join('\n'));
      }
    }
    for (let seed = from; seed < from + online; seed++) {
      const r = await playOnline(seed, seed % 2 ? 4 : 2);
      closeDevices();
      const { days, moves, end, problem, drops } = r;
      say({ kind: `online ${r.players}`, days, moves, drops, end, seed, problem });
      if (problem) failed.push(`online ${seed}: ${problem}`);
      if (problem) console.log([onlineLine(r), problem, ...(r.last ?? [])].join('\n'));
    }
    expect(failed).toEqual([]);
  });
});
