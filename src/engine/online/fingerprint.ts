/**
 * A short hash of the hike (87-online-co-op.md, section 5.2): every device
 * works out its own now and then, and one that doesn't match the host's gets
 * the whole hike again. The log's words are left out (a wording fix isn't a
 * different hike), but not what happened.
 *
 * The order an object's keys were added in doesn't count: a copy that came
 * over the network can hold the same hike with its keys in another order.
 */
import type { GameState } from '../types';

/** cyrb53: 53 bits, quick, and the same everywhere. */
class Hash {
  private a = 0xdeadbeef;
  private b = 0x41c6ce57;

  add(text: string): void {
    let { a, b } = this;
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      a = Math.imul(a ^ ch, 2654435761);
      b = Math.imul(b ^ ch, 1597334677);
    }
    this.a = a;
    this.b = b;
  }

  end(): string {
    const a =
      Math.imul(this.a ^ (this.a >>> 16), 2246822507) ^
      Math.imul(this.b ^ (this.b >>> 13), 3266489909);
    const b =
      Math.imul(this.b ^ (this.b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
}

/** Every value in the hike, in an order that depends only on what it holds. */
function walk(hash: Hash, value: unknown): void {
  if (Array.isArray(value)) {
    hash.add('[');
    for (const v of value) walk(hash, v ?? null);
    hash.add(']');
  } else if (value !== null && typeof value === 'object') {
    hash.add('{');
    const at = value as Record<string, unknown>;
    for (const key of Object.keys(at).sort()) {
      if (at[key] === undefined) continue;
      hash.add(`${key}:`);
      walk(hash, at[key]);
    }
    hash.add('}');
  } else {
    hash.add(`${JSON.stringify(value) ?? 'null'},`);
  }
}

export function fingerprint(state: GameState): string {
  const hash = new Hash();
  walk(hash, { ...state, log: state.log.map((e) => `${e.id}${e.kind}`) });
  return hash.end();
}
