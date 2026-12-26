/**
 * A minigame beside the same one as another player would watch it
 * (97-co-op-changes.md, section 4.2), on one device: `#debug-minigame` with
 * `&watch=1`. The left one plays (`&demo=1`: its bot does), and what's on its
 * screen goes to the right one as it would over a link, in the same parts.
 * `window.__fed` has both sides, to compare: `off()` names what differs.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BALANCE } from '../../config/balance';
import { createFeedIn, createFeedOut, feedText, type FeedOut } from '../../minigames/practiceFeed';
import { DemoContext } from '../minigames/demo';
import { PracticeFeed } from '../minigames/fed';

const PER_SEC = BALANCE.online.minigames.watchPractice.perSec;

export function DebugWatched({ demo, children }: { demo: boolean; children: ReactNode }) {
  const { out, now } = useMemo(() => {
    const feed = createFeedOut(1, { seed: 0, settings: {}, hikers: [] });
    const pieces = new Map<string, unknown>();
    const kept: FeedOut = {
      put(name, v) {
        pieces.set(name, v);
        feed.put(name, v);
      },
      drop(name) {
        pieces.delete(name);
        feed.drop(name);
      },
      tell: (all) => feed.tell(all),
    };
    return { out: kept, now: pieces as ReadonlyMap<string, unknown> };
  }, []);
  const seen = useMemo(() => createFeedIn(), []);
  const [up, setUp] = useState(false);
  useEffect(() => {
    const sent = { chars: 0, most: 0, times: 0 };
    let first = true;
    const tell = () => {
      const parts = out.tell(first);
      first = false;
      const chars = parts.reduce((n, p) => n + p.part.length, 0);
      sent.chars += chars;
      sent.most = Math.max(sent.most, chars);
      sent.times += parts.length ? 1 : 0;
      for (const p of parts) seen.hear(JSON.parse(JSON.stringify(p)) as typeof p);
      if (parts.length) setUp(true);
    };
    // real time: messages between devices.
    const t = window.setInterval(tell, 1000 / PER_SEC);
    // As it goes over, whatever order its parts are in.
    const text = (v: unknown) =>
      JSON.stringify(JSON.parse(feedText({ pieces: { v: [v] } })), (_key, x: unknown) =>
        x && typeof x === 'object' && !Array.isArray(x)
          ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1)))
          : x,
      );
    Object.assign(window, {
      __fed: {
        sent,
        names: () => [...now.keys()],
        now: () => now,
        seen: (name: string) => seen.get(name),
        off: () => {
          tell();
          return [...now].flatMap(([name, v]) => {
            const got = seen.get(name);
            if (text(v) === text(got)) return [];
            const a = v as Record<string, unknown>;
            const b = got as Record<string, unknown>;
            const keys =
              a && typeof a === 'object' && !Array.isArray(a)
                ? Object.keys(a).filter((k) => text(a[k]) !== text(b?.[k]))
                : [];
            return [`${name}: ${keys.join(' ')}`];
          });
        },
      },
    });
    return () => window.clearInterval(t);
  }, [out, seen, now]);
  const half = (left: number, body: ReactNode) => (
    <div
      style={{
        position: 'absolute',
        left,
        top: 0,
        width: 1280,
        height: 960,
        transform: 'scale(0.5)',
        transformOrigin: '0 0',
        overflow: 'hidden',
      }}
    >
      {body}
    </div>
  );
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#111a10' }}>
      {half(
        0,
        <PracticeFeed.Provider value={{ out }}>
          <DemoContext.Provider value={demo}>{children}</DemoContext.Provider>
        </PracticeFeed.Provider>,
      )}
      {up && half(650, <PracticeFeed.Provider value={{ seen }}>{children}</PracticeFeed.Provider>)}
    </div>
  );
}
