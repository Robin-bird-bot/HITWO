/**
 * The ICE servers Play Together links through (65-play-together-fix.md,
 * section 2): STUN always, which helps two devices find a direct way, and a
 * relay (TURN) when the build was given one. PeerJS's own list names a relay
 * that closed in January 2024, so ours always replaces it.
 *
 * The relay comes from a build setting, so nothing secret is in the repo:
 * `VITE_ICE_SERVERS` (the relay's dashboard array, pasted), or else
 * `VITE_TURN_URL` (an address that returns that array). What went wrong is
 * told in fixed words only: never the setting, its address, or an error's
 * own message (a JSON error quotes the text it read).
 */
import { BALANCE } from '../config/balance';

const T = BALANCE.together;

export interface IceSetup {
  /** What a link is given: STUN, then the relay's. */
  iceServers: RTCIceServer[];
  /** The relay's own, for the relay check. */
  relayServers: RTCIceServer[];
  /** `none`: no setting. `failed`: bad JSON, a fetch that failed or a timeout. */
  relay: 'set' | 'none' | 'failed';
  /** Why it `failed`, in a few fixed words. */
  why?: string;
}

export interface IceEnv {
  VITE_ICE_SERVERS?: string;
  VITE_TURN_URL?: string;
}

const stun = (): RTCIceServer => ({ urls: [...T.stun] });

const failed = (why: string): IceSetup => ({
  iceServers: [stun()],
  relayServers: [],
  relay: 'failed',
  why,
});

/**
 * The dashboard's JavaScript snippet as JSON: `const iceServers =` and the
 * last `;` dropped, bare keys quoted, trailing commas dropped. What's inside
 * quotes is left alone.
 */
export function snippetToJson(text: string): string {
  return text
    .trim()
    .replace(/^(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*/, '')
    .replace(/;\s*$/, '')
    .replace(
      /("(?:[^"\\]|\\.)*")|([A-Za-z_$][\w$]*)(?=\s*:)|,(?=\s*[\]}])/g,
      (_all, quoted?: string, key?: string) => quoted ?? (key ? `"${key}"` : ''),
    );
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/** The entries, checked, or null if any has no `urls`. */
function readServers(list: unknown): RTCIceServer[] | null {
  if (!Array.isArray(list) || list.length === 0) return null;
  const out: RTCIceServer[] = [];
  for (const entry of list as unknown[]) {
    if (typeof entry !== 'object' || entry === null) return null;
    const { urls, username, credential } = entry as Record<string, unknown>;
    const ok = isText(urls) || (Array.isArray(urls) && urls.length > 0 && urls.every(isText));
    if (!ok) return null;
    out.push({
      urls: urls as string | string[],
      ...(isText(username) ? { username } : {}),
      ...(isText(credential) ? { credential } : {}),
    });
  }
  return out;
}

/** Every address in a list of servers. */
const addresses = (list: readonly RTCIceServer[]): string[] => list.flatMap((s) => s.urls);

/** How many relay (TURN) addresses these servers hold. */
export const relayCount = (list: readonly RTCIceServer[]): number =>
  addresses(list).filter((u) => /^turns?:/i.test(u)).length;

/** A parsed list as the setup. */
function setupOf(list: unknown): IceSetup {
  const servers = readServers(list);
  if (!servers) return failed('NO ADDRESSES IN IT');
  if (relayCount(servers) === 0) return failed('NO RELAY IN IT');
  return { iceServers: [stun(), ...servers], relayServers: servers, relay: 'set' };
}

/** The pasted array: JSON, or the dashboard's snippet when it isn't. */
export function parseIceServers(text: string): IceSetup {
  for (const json of [() => text, () => snippetToJson(text)]) {
    let list: unknown;
    try {
      list = JSON.parse(json());
    } catch {
      continue;
    }
    return setupOf(list);
  }
  return failed('NOT A LIST');
}

/** The array from its address, giving up after `turnFetchSec`. */
async function fetchIceServers(url: string, get: typeof fetch): Promise<IceSetup> {
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<IceSetup>((resolve) => {
    timer = setTimeout(() => {
      resolve(failed('TOO SLOW'));
      stop.abort();
    }, T.turnFetchSec * 1000);
  });
  const asked = (async () => {
    try {
      const res = await get(url, { signal: stop.signal });
      if (!res.ok) return failed(`ERROR ${res.status}`);
      return setupOf(await res.json());
    } catch {
      return failed('NO ANSWER');
    }
  })();
  try {
    return await Promise.race([asked, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** The setup these settings give. A setting that's empty (a secret that isn't set) is none. */
export async function loadIceServers(env: IceEnv, get: typeof fetch = fetch): Promise<IceSetup> {
  if (isText(env.VITE_ICE_SERVERS)) return parseIceServers(env.VITE_ICE_SERVERS);
  if (isText(env.VITE_TURN_URL)) return fetchIceServers(env.VITE_TURN_URL.trim(), get);
  return { iceServers: [stun()], relayServers: [], relay: 'none' };
}

/** Asks once and keeps the answer; one that failed is asked again next time. */
export function askOnce(load: () => Promise<IceSetup>): () => Promise<IceSetup> {
  let kept: Promise<IceSetup> | null = null;
  return () => {
    if (kept) return kept;
    const asked = load();
    kept = asked;
    void asked.then((s) => {
      if (s.relay === 'failed') kept = null;
    });
    return asked;
  };
}

/** This build's setup, asked once per page load. */
export const getIceServers = askOnce(() =>
  loadIceServers({
    VITE_ICE_SERVERS: import.meta.env.VITE_ICE_SERVERS,
    VITE_TURN_URL: import.meta.env.VITE_TURN_URL,
  }),
);
