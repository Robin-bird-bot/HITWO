/**
 * The side land (80-trail-recap-icon-costs-and-tier-v.md, section 1.5): one
 * at a time, at most [4] held, let go with its last user, and never the
 * hike's own land.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAP_STYLE } from '../../../config/mapStyle';
import type { LandInput } from './land/model';
import { landStatus, requestLand } from './landService';
import { createSideLand, sideLand, type LandWorkerLike } from './sideLand';

const req = (key: string) => ({ key, input: { tiles: [] } as unknown as LandInput, scale: 0.5 });

class Bitmap {
  closed = false;
  close() {
    this.closed = true;
  }
}

/** A worker whose lands finish when the test says so. */
function fake() {
  const asked: { id: number; key: string }[] = [];
  let made = 0;
  let stopped = 0;
  let worker: LandWorkerLike | null = null;
  const service = createSideLand(() => {
    made += 1;
    worker = {
      postMessage: (m: unknown) => void asked.push(m as { id: number; key: string }),
      terminate: () => void (stopped += 1),
      onmessage: null,
      onerror: null,
    };
    return worker;
  });
  const images: Record<string, Bitmap> = {};
  const answer = (ok = true) => {
    const { id, key } = asked.at(-1)!;
    const painted = (images[key] = new Bitmap());
    const result = { painted, sketch: new Bitmap() };
    worker!.onmessage!({
      data: ok ? { id, ok, result } : { id, ok, error: 'broken' },
    } as MessageEvent);
  };
  return { service, asked, images, answer, counts: () => ({ made, stopped }) };
}

afterEach(() => vi.unstubAllGlobals());

describe('80 §1.5: the side land', () => {
  it('draws one at a time, and drops a waiting one nobody wants any more', () => {
    vi.stubGlobal('ImageBitmap', Bitmap);
    const f = fake();
    const offA = f.service.want(req('a'));
    const offB = f.service.want(req('b'));
    f.service.want(req('c'));
    expect(f.asked.map((r) => r.key)).toEqual(['a']);
    expect(f.service.status('b')).toEqual({ status: 'drawing', onMain: false });
    offB();
    expect(f.service.status('b').status).toBe('idle');
    f.answer();
    expect(f.service.status('a').status).toBe('ready');
    expect(f.asked.map((r) => r.key)).toEqual(['a', 'c']);
    f.answer();
    offA();
    expect(f.images.a!.closed).toBe(true);
    expect(f.images.c!.closed).toBe(false);
    expect(f.counts()).toEqual({ made: 1, stopped: 0 });
  });

  it('two users share a land; it’s let go with the last, and the worker stops with it', () => {
    vi.stubGlobal('ImageBitmap', Bitmap);
    const f = fake();
    const one = f.service.want(req('a'));
    const two = f.service.want(req('a'));
    f.answer();
    expect(f.asked).toHaveLength(1);
    one();
    one();
    expect(f.service.status('a').status).toBe('ready');
    two();
    expect(f.service.status('a').status).toBe('idle');
    expect(f.images.a!.closed).toBe(true);
    expect(f.counts().stopped).toBe(1);
  });

  it('holds at most [4]: the next waits for one to go', () => {
    vi.stubGlobal('ImageBitmap', Bitmap);
    const f = fake();
    const offs = Array.from({ length: MAP_STYLE.sideLand.keep + 1 }, (_, i) =>
      f.service.want(req(`k${i}`)),
    );
    for (let i = 0; i < MAP_STYLE.sideLand.keep; i++) f.answer();
    expect(f.asked).toHaveLength(MAP_STYLE.sideLand.keep);
    offs[0]!();
    expect(f.asked).toHaveLength(MAP_STYLE.sideLand.keep + 1);
  });

  it('a land let go while it’s drawn is closed when it comes', () => {
    vi.stubGlobal('ImageBitmap', Bitmap);
    const f = fake();
    f.service.want(req('a'))();
    f.answer();
    expect(f.images.a!.closed).toBe(true);
    expect(f.service.status('a').status).toBe('idle');
  });

  it('a failure is tried once more, then fails only its own, and the next still draws', () => {
    vi.stubGlobal('ImageBitmap', Bitmap);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const f = fake();
    f.service.want(req('a'));
    const offB = f.service.want(req('b'));
    f.answer(false);
    // A new worker, for the same land (97, section 1.2).
    expect(f.service.status('a').status).toBe('drawing');
    expect(f.asked.map((r) => r.key)).toEqual(['a', 'a']);
    expect(f.counts()).toEqual({ made: 2, stopped: 1 });
    f.answer(false);
    expect(f.service.status('a')).toEqual({ status: 'failed', error: 'broken' });
    expect(f.asked.at(-1)!.key).toBe('b');
    offB();
    warn.mockRestore();
  });

  it('97 §1: a late one keeps drawing and ends ready; one nobody wants stops', () => {
    vi.useFakeTimers();
    vi.stubGlobal('ImageBitmap', Bitmap);
    const past = MAP_STYLE.budget.giveUpSeconds * 1000 + 500;
    const f = fake();
    const offA = f.service.want(req('a'));
    f.service.want(req('b'));
    vi.advanceTimersByTime(past);
    expect(f.service.status('a')).toEqual({ status: 'late' });
    expect(f.counts().stopped).toBe(0);
    f.answer();
    expect(f.service.status('a').status).toBe('ready');
    // The next one's time starts when it does.
    expect(f.service.status('b').status).toBe('drawing');
    vi.advanceTimersByTime(past);
    expect(f.service.status('b').status).toBe('late');
    offA();
    const offC = f.service.want(req('c'));
    vi.advanceTimersByTime(past);
    expect(f.asked.map((r) => r.key)).toEqual(['a', 'b']);
    f.answer();
    expect(f.asked.at(-1)!.key).toBe('c');
    vi.advanceTimersByTime(past);
    offC();
    expect(f.service.status('c').status).toBe('idle');
    expect(f.counts().stopped).toBe(1);
    vi.useRealTimers();
  });

  it('with no worker here, it fails at once, and the hike’s own land is untouched', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('requestAnimationFrame', () => 0);
    requestLand(req('the-hike'));
    const mine = landStatus('the-hike');
    expect(mine.status).toBe('drawing');
    const off = sideLand.want(req('beside'));
    expect(sideLand.status('beside').status).toBe('failed');
    expect(landStatus('the-hike')).toBe(mine);
    expect(landStatus('beside').status).toBe('idle');
    off();
    expect(landStatus('the-hike')).toBe(mine);
    warn.mockRestore();
  });
});
