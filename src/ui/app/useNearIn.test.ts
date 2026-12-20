import { afterEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import { nearMargins, queueBuild, waitingBuilds } from './useNearIn';

describe('useNearIn (71 §3)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('turns screens into margins in percent of the list', () => {
    expect(nearMargins(1, 2)).toEqual({ near: '100% 0px', keep: '200% 0px' });
  });

  it('builds tiles that come near a few a frame, in the order they came', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
    const built: number[] = [];
    const per = BALANCE.ui.phoneMemory.nearBuildsPerFrame;
    const count = per * 3;
    for (let i = 0; i < count; i++) queueBuild(() => built.push(i));
    expect(frames).toHaveLength(1);
    frames.shift()!(0);
    expect(built).toEqual([...Array(per).keys()]);
    while (frames.length > 0) frames.shift()!(0);
    expect(built).toEqual([...Array(count).keys()]);
    expect(waitingBuilds()).toBe(0);
  });

  it('drops a build that leaves before its turn', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
    const built: string[] = [];
    const cancel = queueBuild(() => built.push('a'));
    queueBuild(() => built.push('b'));
    cancel();
    while (frames.length > 0) frames.shift()!(0);
    expect(built).toEqual(['b']);
  });
});
