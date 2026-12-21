/**
 * The save code and the save file (46-menu-and-trail-passes.md, section
 * 3.8): a pass and all its hikes as one line of text, to move it to another
 * computer.
 *
 * `HITW1.<LABEL>.<data>.<crc>`: the JSON `{ kind, v, pass, slots }`,
 * deflated (fflate, level 9) and written in base64url, with a CRC-32 of the
 * data. The label is only the name's letters for a person to read. A save
 * file (`<name>.hikepass`) holds the same text.
 */
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { BALANCE } from '../config/balance';
import { deserialize } from '../engine';
import type { StorageLike } from './autosave';
import {
  newPassId,
  nextNo,
  normalizePass,
  PASS_VERSION,
  SLOT_INDEXES,
  writeSlotText,
  type PassList,
  type TrailPass,
} from './passes';

export const CODE_PREFIX = 'HITW1';
const CODE_VERSION = 1;

type SlotTexts = [string | null, string | null, string | null];

interface CodeBody {
  kind: 'hitw-pass';
  v: number;
  /**
   * The pass's version (56-custom-black-diamond-and-shop.md, section 25): a
   * code without one holds a pass from before version 3, whose Black Diamond
   * record is rebuilt from the new trail's tries.
   */
  pv?: number;
  pass: TrailPass;
  slots: SlotTexts;
}

// ---------------------------------------------------------------- CRC-32

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** CRC-32 of a text's characters (the data part is plain ASCII), as 8 hex digits. */
export function crc32(text: string): string {
  let c = 0xffffffff;
  for (let i = 0; i < text.length; i++) {
    c = CRC_TABLE[(c ^ text.charCodeAt(i)) & 0xff]! ^ (c >>> 8);
  }
  return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

// --------------------------------------------------------------- base64url

const CHUNK = 0x8000;

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ------------------------------------------------------------------ write

/** The label: the name's letters and digits in capitals, up to 8, or PASS. */
export const codeLabel = (name: string): string =>
  name
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8) || 'PASS';

/** A pass and its slots' save texts (as stored) as a save code. */
export function encodeSaveCode(pass: TrailPass, slots: SlotTexts): string {
  const body: CodeBody = { kind: 'hitw-pass', v: CODE_VERSION, pv: PASS_VERSION, pass, slots };
  const data = toBase64Url(deflateSync(strToU8(JSON.stringify(body)), { level: 9 }));
  return `${CODE_PREFIX}.${codeLabel(pass.name)}.${data}.${crc32(data)}`;
}

/** The save file's name: `Wyatt.hikepass`. */
export const saveFileName = (pass: Pick<TrailPass, 'name'>): string =>
  `${pass.name.replace(/[\\/:*?"<>|]+/g, '').trim() || 'pass'}.hikepass`;

// ------------------------------------------------------------------- read

export type CodeError = 'incomplete' | 'newer';

export type CodeRead =
  | {
      ok: true;
      pass: TrailPass;
      /** Each slot's save text; one that couldn't be read comes in empty. */
      slots: SlotTexts;
      /** The slots left out, as the window says them. */
      notes: string[];
    }
  | { ok: false; error: CodeError };

/** The window's words for a code that can't be added (section 2.7). */
export const CODE_ERRORS: Record<CodeError, string> = {
  incomplete: 'That code isn’t complete. Copy the whole thing and try again.',
  newer: 'That code is from a newer version of the game. Reload the page to get it.',
};

/** Reads a pasted code or a save file's text. Whitespace and line breaks don't matter. */
export function readSaveCode(text: string): CodeRead {
  const bad = { ok: false, error: 'incomplete' } as const;
  const parts = text.replace(/\s+/g, '').split('.');
  if (parts.length !== 4) return bad;
  const [prefix, , data, crc] = parts as [string, string, string, string];
  if (prefix !== CODE_PREFIX || !data || crc.toUpperCase() !== crc32(data)) return bad;
  let body: unknown;
  try {
    body = JSON.parse(strFromU8(inflateSync(fromBase64Url(data))));
  } catch {
    return bad;
  }
  if (typeof body !== 'object' || body === null || (body as CodeBody).kind !== 'hitw-pass') {
    return bad;
  }
  const { v, pv, pass: rawPass, slots: rawSlots } = body as Partial<CodeBody>;
  if (typeof v !== 'number') return bad;
  if (v > CODE_VERSION) return { ok: false, error: 'newer' };
  const pass = normalizePass(rawPass, typeof pv === 'number' ? pv : 2);
  if (!pass) return bad;
  const notes: string[] = [];
  const slots: SlotTexts = [null, null, null];
  for (const i of SLOT_INDEXES) {
    const t = Array.isArray(rawSlots) ? (rawSlots[i] as unknown) : null;
    if (typeof t !== 'string') continue;
    if (deserialize(t).ok) slots[i] = t;
    else notes.push(`Slot ${i + 1}’s hike couldn’t be read, so it was left out.`);
  }
  // A slot left out has no hike, so its info goes too.
  const info = [...pass.slots] as TrailPass['slots'];
  for (const i of SLOT_INDEXES) if (!slots[i]) info[i] = null;
  // The daily slot's try stays on the device it was played on (74, section 4.6).
  const daily = pass.daily ? { ...pass.daily } : undefined;
  if (daily) delete daily.slot;
  const last = pass.lastSlot === 'daily' ? null : pass.lastSlot;
  return {
    ok: true,
    pass: { ...pass, slots: info, lastSlot: last, ...(daily ? { daily } : {}) },
    slots,
    notes,
  };
}

// ------------------------------------------------------------------- add

export type ImportMode = 'add' | 'replace' | 'new';

export type ImportResult =
  { ok: true; list: PassList; pass: TrailPass } | { ok: false; error: 'full' };

/** Is a pass with this id already on this computer? */
export const sameIdHere = (list: PassList, pass: TrailPass): TrailPass | undefined =>
  list.passes.find((p) => p.id === pass.id);

/**
 * Adds a read code's pass (section 3.8) and writes its slots.
 * - **Add this pass** (no pass with its id here): it keeps its id, so it can
 *   replace itself later, and takes the next number here.
 * - **Replace it:** swaps the pass with the same id, keeping its number here.
 * - **Add as a new pass:** a new id and the next number.
 */
export function importPass(
  storage: StorageLike | undefined,
  list: PassList,
  read: Extract<CodeRead, { ok: true }>,
  mode: ImportMode,
  rand: () => number,
): ImportResult {
  const here = sameIdHere(list, read.pass);
  if (mode === 'replace' && here) {
    const pass = { ...read.pass, no: here.no };
    for (const i of SLOT_INDEXES) writeSlotText(storage, pass.id, i, read.slots[i]);
    writeSlotText(storage, pass.id, 'daily', null);
    return {
      ok: true,
      list: { ...list, passes: list.passes.map((p) => (p.id === pass.id ? pass : p)) },
      pass,
    };
  }
  if (list.passes.length >= BALANCE.ui.who.maxPasses) return { ok: false, error: 'full' };
  const id = mode === 'new' || here ? newPassId(list, rand) : read.pass.id;
  const pass: TrailPass = { ...read.pass, id, no: nextNo(list) };
  for (const i of SLOT_INDEXES) writeSlotText(storage, pass.id, i, read.slots[i]);
  return { ok: true, list: { ...list, passes: [...list.passes, pass] }, pass };
}
