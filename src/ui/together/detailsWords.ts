/**
 * The Details panel's rows (65-play-together-fix.md, section 5; its words
 * are in 65-game-text.md): what this device did to reach the other one, for
 * the screen and for COPY DETAILS. Pure. It never has the relay's own
 * settings, only how many addresses they hold.
 */
import { relayCount, type IceSetup } from '../../net/iceServers';
import type { SessionState } from '../../net/session';
import type { Device } from '../app/device';
import { KIND_WORDS } from './togetherWords';

export const DETAILS_WORDS = {
  open: 'DETAILS',
  hide: 'HIDE DETAILS',
  test: 'TEST',
  copy: 'COPY DETAILS',
  copied: 'COPIED',
} as const;

/** The relay check: not asked yet, asking, or its answer. */
export type RelayCheck = 'idle' | 'testing' | 'works' | 'noAnswer';

const CHECK_WORDS: Readonly<Record<RelayCheck, string>> = {
  idle: '—',
  testing: 'TESTING…',
  works: 'WORKS',
  noAnswer: 'NO ANSWER',
};

/** ICE's states in plain words (`completed` is a connected link that has stopped looking). */
const ICE_WORDS: Readonly<Record<string, string>> = { completed: 'CONNECTED' };

export interface DetailsFacts {
  state: SessionState;
  /** This build's relay; null until it's been read. */
  setup: IceSetup | null;
  check: RelayCheck;
  device: { kind: Device; agent: string; touchPoints: number };
  build: string;
  protocol: number;
}

export interface DetailsRow {
  id: 'server' | 'relay' | 'check' | 'ways' | 'link' | 'device' | 'game';
  label: string;
  value: string;
}

/** A browser's system and name, in short: `IPHONE SAFARI`, `MAC CHROME`. */
export function browserWords(agent: string, touchPoints = 0): string {
  const has = (re: RegExp) => re.test(agent);
  const system = has(/iPhone|iPod/)
    ? 'IPHONE'
    : // An iPad's Safari says it's a Mac; a Mac has no touch screen.
      has(/iPad/) || (has(/Macintosh/) && touchPoints > 1)
      ? 'IPAD'
      : has(/Android/)
        ? 'ANDROID'
        : has(/CrOS/)
          ? 'CHROMEBOOK'
          : has(/Windows/)
            ? 'WINDOWS'
            : has(/Macintosh|Mac OS X/)
              ? 'MAC'
              : has(/Linux/)
                ? 'LINUX'
                : '';
  // The ones built on Chrome or Safari name those too, so they come first.
  const browser = has(/Edg(e|A|iOS)?\//)
    ? 'EDGE'
    : has(/OPR\/|OPT\//)
      ? 'OPERA'
      : has(/SamsungBrowser\//)
        ? 'SAMSUNG INTERNET'
        : has(/Firefox\/|FxiOS\//)
          ? 'FIREFOX'
          : has(/Chrome\/|CriOS\//)
            ? 'CHROME'
            : has(/Safari\//)
              ? 'SAFARI'
              : '';
  return [system, browser].filter(Boolean).join(' ') || 'UNKNOWN BROWSER';
}

function serverWords({ room, roomError }: SessionState): string {
  if (room === null) return '—';
  if (room === 'ready') return 'CONNECTED';
  if (room === 'starting') return 'CONNECTING…';
  return roomError
    ? `CAN’T REACH IT (${roomError.replace(/-/g, ' ').toUpperCase()})`
    : 'CAN’T REACH IT';
}

function relayWords(setup: IceSetup | null): string {
  if (!setup) return '—';
  if (setup.relay === 'none') return 'NOT SET UP';
  if (setup.relay === 'failed') return `COULDN’T GET IT (${setup.why ?? 'NO ANSWER'})`;
  const n = relayCount(setup.relayServers);
  return `SET UP (${n} SERVER${n === 1 ? '' : 'S'})`;
}

function linkWords({ conn, kind, details }: SessionState): string {
  // A window on this device: no ICE at all.
  const ice = details.ice ? (ICE_WORDS[details.ice] ?? details.ice.toUpperCase()) : null;
  return [ice, conn !== null && kind ? KIND_WORDS[kind] : null].filter(Boolean).join(' · ') || '—';
}

/** The panel's rows, in order. */
export function detailsRows(f: DetailsFacts): DetailsRow[] {
  const { ways } = f.state.details;
  return [
    { id: 'server', label: 'ROOM SERVER', value: serverWords(f.state) },
    { id: 'relay', label: 'RELAY', value: relayWords(f.setup) },
    { id: 'check', label: 'RELAY CHECK', value: CHECK_WORDS[f.check] },
    {
      id: 'ways',
      label: 'WAYS FOUND',
      value: ways ? `WI-FI ${ways.wifi} · INTERNET ${ways.internet} · RELAY ${ways.relay}` : '—',
    },
    { id: 'link', label: 'LINK', value: linkWords(f.state) },
    {
      id: 'device',
      label: 'THIS DEVICE',
      value: `${f.device.kind.toUpperCase()} · ${browserWords(f.device.agent, f.device.touchPoints)}`,
    },
    { id: 'game', label: 'GAME', value: `${f.build.toUpperCase()} · PROTOCOL ${f.protocol}` },
  ];
}

/** What COPY DETAILS copies: a line a row. */
export const detailsText = (rows: readonly DetailsRow[]): string =>
  rows.map((r) => `${r.label}: ${r.value}`).join('\n');
