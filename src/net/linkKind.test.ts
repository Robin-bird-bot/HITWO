/**
 * Which way the link goes (61-play-together-test.md, sections 4 and 10),
 * from made-up stats like `RTCPeerConnection.getStats()` gives.
 */
import { describe, expect, it } from 'vitest';
import { countWays, linkKind } from './linkKind';

type Stat = Record<string, unknown> & { id: string };
const stats = (...list: Stat[]) => new Map(list.map((s) => [s.id, s]));

const candidate = (id: string, local: boolean, candidateType: string): Stat => ({
  id,
  type: local ? 'local-candidate' : 'remote-candidate',
  candidateType,
});

/** A report with its transport's selected pair between these two kinds of candidate. */
function selected(here: string, there: string): Map<string, Stat> {
  return stats(
    { id: 'T1', type: 'transport', selectedCandidatePairId: 'CP2' },
    // A pair that isn't the one in use.
    { id: 'CP1', type: 'candidate-pair', localCandidateId: 'L0', remoteCandidateId: 'R0' },
    { id: 'CP2', type: 'candidate-pair', localCandidateId: 'L1', remoteCandidateId: 'R1' },
    candidate('L0', true, 'relay'),
    candidate('R0', false, 'relay'),
    candidate('L1', true, here),
    candidate('R1', false, there),
  );
}

describe('the kind', () => {
  it('is local for the window-to-window channel', () => {
    expect(linkKind('channel')).toBe('local');
  });

  it('is lan when this side of the pair in use is host', () => {
    expect(linkKind(selected('host', 'host'))).toBe('lan');
  });

  it('is internet for srflx or prflx', () => {
    expect(linkKind(selected('srflx', 'srflx'))).toBe('internet');
    expect(linkKind(selected('prflx', 'host'))).toBe('internet');
  });

  it('is relay when either side is', () => {
    expect(linkKind(selected('relay', 'host'))).toBe('relay');
    expect(linkKind(selected('host', 'relay'))).toBe('relay');
    expect(linkKind(selected('srflx', 'relay'))).toBe('relay');
  });

  it('uses the nominated pair that succeeded when no transport names one', () => {
    const s = stats(
      {
        id: 'CP1',
        type: 'candidate-pair',
        state: 'failed',
        nominated: true,
        localCandidateId: 'L0',
        remoteCandidateId: 'R0',
      },
      {
        id: 'CP2',
        type: 'candidate-pair',
        state: 'succeeded',
        nominated: false,
        localCandidateId: 'L0',
        remoteCandidateId: 'R0',
      },
      {
        id: 'CP3',
        type: 'candidate-pair',
        state: 'succeeded',
        nominated: true,
        localCandidateId: 'L1',
        remoteCandidateId: 'R1',
      },
      candidate('L0', true, 'relay'),
      candidate('R0', false, 'relay'),
      candidate('L1', true, 'srflx'),
      candidate('R1', false, 'srflx'),
    );
    expect(linkKind(s)).toBe('internet');
  });

  it("or the pair marked selected (Firefox's way)", () => {
    const s = stats(
      {
        id: 'CP1',
        type: 'candidate-pair',
        selected: true,
        localCandidateId: 'L1',
        remoteCandidateId: 'R1',
      },
      candidate('L1', true, 'host'),
      candidate('R1', false, 'host'),
    );
    expect(linkKind(s)).toBe('lan');
  });

  it('is not known yet with no pair in use', () => {
    expect(linkKind(stats())).toBeNull();
    expect(
      linkKind(
        stats({ id: 'CP1', type: 'candidate-pair', state: 'in-progress', localCandidateId: 'L1' }),
      ),
    ).toBeNull();
  });
});

describe('the ways found (65-play-together-fix.md, section 5)', () => {
  it('counts this device’s candidates by kind, and not the other one’s', () => {
    const report = stats(
      candidate('L0', true, 'host'),
      candidate('L1', true, 'host'),
      candidate('L2', true, 'srflx'),
      candidate('L3', true, 'prflx'),
      candidate('L4', true, 'relay'),
      candidate('R0', false, 'host'),
      candidate('R1', false, 'relay'),
      { id: 'T1', type: 'transport' },
    );
    expect(countWays(report)).toEqual({ wifi: 2, internet: 2, relay: 1 });
    expect(countWays(stats())).toEqual({ wifi: 0, internet: 0, relay: 0 });
  });
});
