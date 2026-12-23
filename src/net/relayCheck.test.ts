/** The Details panel's relay check (65-play-together-fix.md, section 5), on a made-up connection. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../config/balance';
import { checkRelay, type CheckConnection } from './relayCheck';

const SERVERS = [{ urls: 'turn:relay.example', username: 'made-up', credential: 'made-up' }];

function fake(offer: () => Promise<RTCSessionDescriptionInit> = async () => ({ type: 'offer' })) {
  const pc = {
    onicecandidate: null as CheckConnection['onicecandidate'],
    createDataChannel: vi.fn(),
    createOffer: vi.fn(offer),
    setLocalDescription: vi.fn(async () => {}),
    close: vi.fn(),
  };
  const give = (candidate: Partial<RTCIceCandidate> | null) =>
    pc.onicecandidate?.({ candidate } as RTCPeerConnectionIceEvent);
  const configs: RTCConfiguration[] = [];
  const make = (config: RTCConfiguration) => {
    configs.push(config);
    return pc;
  };
  return { pc, give, make, configs };
}

describe('the relay check', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('asks for a way through the relay only, and works once there is one', async () => {
    const f = fake();
    const check = checkRelay(SERVERS, f.make);
    await vi.advanceTimersByTimeAsync(10);
    expect(f.configs).toEqual([{ iceServers: SERVERS, iceTransportPolicy: 'relay' }]);
    expect(f.pc.createDataChannel).toHaveBeenCalled();
    expect(f.pc.setLocalDescription).toHaveBeenCalledWith({ type: 'offer' });
    f.give({ type: 'relay', candidate: '' });
    expect(await check).toBe(true);
    expect(f.pc.close).toHaveBeenCalledTimes(1);
  });

  it('reads the candidate’s own line where a browser leaves its type out', async () => {
    const f = fake();
    const check = checkRelay(SERVERS, f.make);
    f.give({ candidate: 'candidate:1 1 udp 1 192.0.2.1 5 typ relay raddr 0.0.0.0 rport 0' });
    expect(await check).toBe(true);
  });

  it('has no answer after its wait', async () => {
    const f = fake();
    let works: boolean | null = null;
    void checkRelay(SERVERS, f.make).then((w) => (works = w));
    f.give({ type: 'host', candidate: '' });
    f.give(null);
    await vi.advanceTimersByTimeAsync(BALANCE.together.relayCheckSec * 1000 - 100);
    expect(works).toBeNull();
    await vi.advanceTimersByTimeAsync(200);
    expect(works).toBe(false);
    expect(f.pc.close).toHaveBeenCalledTimes(1);
  });

  it('has no answer from a setup the browser won’t take', async () => {
    const refused = () => {
      throw new SyntaxError('made-up');
    };
    expect(await checkRelay(SERVERS, refused)).toBe(false);
    const f = fake(async () => {
      throw new Error('made-up');
    });
    expect(await checkRelay(SERVERS, f.make)).toBe(false);
    expect(f.pc.close).toHaveBeenCalledTimes(1);
  });
});
