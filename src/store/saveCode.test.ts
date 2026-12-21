/**
 * The save code (46-menu-and-trail-passes.md, section 3.8; section 10,
 * tests 8–12).
 */
import { describe, expect, it } from 'vitest';
import { serialize } from '../engine';
import { fixtureGame } from '../engine/test/fixtures';
import { emptyPassList, makePass, slotKey, type PassList, type TrailPass } from './passes';
import { createPassStore } from './passStore';
import {
  codeLabel,
  crc32,
  encodeSaveCode,
  importPass,
  readSaveCode,
  saveFileName,
  type CodeRead,
} from './saveCode';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-03T15:00:00.000Z';
let r = 0;
const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;

function wyatt(): { list: PassList; pass: TrailPass } {
  const out = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'finn' },
    { now: NOW, rand },
  );
  if (!out.ok) throw new Error(out.error);
  return out;
}
const three = (): [string, string, string] => [
  serialize(fixtureGame({ seed: 1 })),
  serialize(fixtureGame({ seed: 2 })),
  serialize(fixtureGame({ seed: 3 })),
];
const ok = (read: CodeRead) => {
  if (!read.ok) throw new Error(read.error);
  return read;
};

/** Rebuilds a code around a changed body (to test what's inside). */
async function withBody(body: unknown, label = 'WYATT'): Promise<string> {
  const { deflateSync, strToU8 } = await import('fflate');
  const bytes = deflateSync(strToU8(JSON.stringify(body)), { level: 9 });
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  const data = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `HITW1.${label}.${data}.${crc32(data)}`;
}

describe('46 test 8: a round trip', () => {
  it('gives back the same pass and slot texts, byte for byte', () => {
    const { pass } = wyatt();
    const slots = three();
    const code = encodeSaveCode(pass, slots);
    expect(code).toMatch(/^HITW1\.WYATT\.[A-Za-z0-9_-]+\.[0-9A-F]{8}$/);
    const read = ok(readSaveCode(code));
    expect(read.pass).toEqual(pass);
    expect(read.slots).toEqual(slots);
    expect(read.notes).toEqual([]);
  });

  it('carries spec 76’s new pass fields (76, section 11)', () => {
    const { pass } = wyatt();
    const full: TrailPass = {
      ...pass,
      record: { ...pass.record, seenItems: ['compass', 'jerky'], metRangers: ['finn', 'trader'] },
      daily: { paths: { day: '2026-12-22', picks: { coco: 'coco-support' } } },
      codesUsed: ['SYLLABUS'],
    };
    const read = ok(readSaveCode(encodeSaveCode(full, three())));
    expect(read.pass).toEqual(full);
  });

  it('the pass store’s code holds the stored slots; the file is <name>.hikepass', () => {
    const storage = memoryStorage();
    const passes = createPassStore({ storage, now: () => NOW, rand });
    const made = passes.make({ name: 'Mom', color: 'orange', favorite: 'mom' });
    if (!made.ok) throw new Error(made.error);
    const text = serialize(fixtureGame({ seed: 9 }));
    storage.setItem(slotKey(made.pass.id, 1), text);
    const read = ok(readSaveCode(passes.saveCode(made.pass.id)!));
    expect(read.slots).toEqual([null, text, null]);
    expect(saveFileName(made.pass)).toBe('Mom.hikepass');
  });
});

describe('46 test 9: whitespace and the label don’t matter', () => {
  it('ignores spaces and line breaks in a pasted code, and any label', () => {
    const { pass } = wyatt();
    const code = encodeSaveCode(pass, [null, null, null]);
    const wrapped = `  ${code.match(/.{1,60}/g)!.join('\n  ')}\n`;
    expect(ok(readSaveCode(wrapped)).pass).toEqual(pass);
    const [prefix, , data, crc] = code.split('.');
    expect(ok(readSaveCode(`${prefix}.ANYTHING.${data}.${crc}`)).pass).toEqual(pass);
    expect(codeLabel('Grandpa Sherman')).toBe('GRANDPAS');
    expect(codeLabel('✿ ✿')).toBe('PASS');
  });
});

describe('46 test 10: a bad code', () => {
  it('a changed character fails the CRC; a cut-off code isn’t complete', () => {
    const { pass } = wyatt();
    const code = encodeSaveCode(pass, three());
    const [prefix, label, data, crc] = code.split('.') as [string, string, string, string];
    const flip = data[10] === 'A' ? 'B' : 'A';
    const changed = `${prefix}.${label}.${data.slice(0, 10)}${flip}${data.slice(11)}.${crc}`;
    expect(readSaveCode(changed)).toEqual({ ok: false, error: 'incomplete' });
    expect(readSaveCode(code.slice(0, code.length - 40))).toEqual({
      ok: false,
      error: 'incomplete',
    });
    expect(readSaveCode(code.slice(0, 200))).toEqual({ ok: false, error: 'incomplete' });
    expect(readSaveCode('')).toEqual({ ok: false, error: 'incomplete' });
    expect(readSaveCode('hello there')).toEqual({ ok: false, error: 'incomplete' });
  });

  it('v 2 says it’s from a newer version', async () => {
    const { pass } = wyatt();
    const code = await withBody({ kind: 'hitw-pass', v: 2, pass, slots: [null, null, null] });
    expect(readSaveCode(code)).toEqual({ ok: false, error: 'newer' });
  });
});

describe('46 test 11: an unreadable slot', () => {
  it('comes in empty, with its note', async () => {
    const { pass } = wyatt();
    const slots = three();
    const full: TrailPass = {
      ...pass,
      slots: [1, 2, 3].map((seed) => ({
        mode: 'standard' as const,
        difficulty: 'medium' as const,
        started: NOW,
        seed,
        over: false,
        recorded: false,
      })) as TrailPass['slots'],
    };
    const code = await withBody({
      kind: 'hitw-pass',
      v: 1,
      pass: full,
      slots: [slots[0], '{oops', slots[2]],
    });
    const read = ok(readSaveCode(code));
    expect(read.slots).toEqual([slots[0], null, slots[2]]);
    expect(read.pass.slots[1]).toBeNull();
    expect(read.pass.slots[0]?.seed).toBe(1);
    expect(read.notes).toEqual(['Slot 2’s hike couldn’t be read, so it was left out.']);
  });
});

describe('46 test 12: the same pass is already here', () => {
  it('Replace it swaps the pass; Add as a new pass gives a new id and number', () => {
    const storage = memoryStorage();
    const { list, pass } = wyatt();
    const other = makePass(
      list,
      { name: 'Mom', color: 'orange', favorite: 'mom' },
      { now: NOW, rand },
    );
    if (!other.ok) throw new Error(other.error);
    const here = other.list;
    // From another computer: the same pass, renamed and with a hike.
    const moved = { ...pass, name: 'Wyatt (lap)', no: 9 };
    const slots: [string | null, string | null, string | null] = [three()[0], null, null];
    const read = ok(readSaveCode(encodeSaveCode(moved, slots)));

    const replaced = importPass(storage, here, read, 'replace', rand);
    if (!replaced.ok) throw new Error('full');
    expect(replaced.list.passes).toHaveLength(2);
    expect(replaced.pass).toMatchObject({ id: pass.id, no: 1, name: 'Wyatt (lap)' });
    expect(storage.getItem(slotKey(pass.id, 0))).toBe(slots[0]);

    const added = importPass(storage, here, read, 'new', rand);
    if (!added.ok) throw new Error('full');
    expect(added.list.passes).toHaveLength(3);
    expect(added.pass.id).not.toBe(pass.id);
    expect(added.pass.no).toBe(3);
    expect(storage.getItem(slotKey(added.pass.id, 0))).toBe(slots[0]);
  });

  it('a pass that isn’t here keeps its id and takes the next number', () => {
    const storage = memoryStorage();
    const { pass } = wyatt();
    const read = ok(readSaveCode(encodeSaveCode({ ...pass, no: 7 }, [null, null, null])));
    const added = importPass(storage, emptyPassList(), read, 'add', rand);
    expect(added.ok && added.pass).toMatchObject({ id: pass.id, no: 1 });
  });

  it('a full computer can’t add another', () => {
    let list = emptyPassList();
    for (let i = 0; i < 6; i++) {
      const out = makePass(
        list,
        { name: `P${i}`, color: 'blue', favorite: 'finn' },
        { now: NOW, rand },
      );
      if (out.ok) list = out.list;
    }
    const read = ok(readSaveCode(encodeSaveCode(wyatt().pass, [null, null, null])));
    expect(importPass(undefined, list, read, 'add', rand)).toEqual({ ok: false, error: 'full' });
  });
});
