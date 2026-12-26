// Water Filter's solver (98-new-games.md, sections 1 and 4): the quickest way to sort
// every canteen, exactly. Best-first search (A*), counting what's still to move.
//
// A canteen is its layers from the bottom up, a letter each: `a` is the first color's
// water, and a capital is a muddy one. The first ones are the colors' own.

const lower = (ch) => ch.toLowerCase();
const muddy = (ch) => ch < 'a';

/** The run at a canteen's top: how many layers pour together. A muddy one goes alone. */
function run(can) {
  const top = can[can.length - 1];
  if (muddy(top)) return 1;
  let n = 1;
  while (n < can.length && can[can.length - 1 - n] === top) n++;
  return n;
}

/**
 * At least this many pours to go. Every block of one water has to move once, but for a
 * canteen's own at its bottom, and a pour moves only one block. A muddy layer goes
 * through the filter, so it moves twice.
 */
function toGo(cans, colors, filter) {
  let n = 0;
  for (let i = 0; i < cans.length; i++) {
    const can = cans[i];
    const own = i < colors ? String.fromCharCode(97 + i) : '';
    for (let k = 0; k < can.length; k++) {
      const ch = can[k];
      if (muddy(ch)) n += 2;
      else if (k ? can[k - 1] !== ch : ch !== own) n++;
    }
  }
  return n;
}

/** The quickest answer, as [from, to] pairs; null if there's none; 'big' if it looks at more than `cap`. */
export function solve(start, { colors, layers, filter, spareHolds = layers }, cap = 200000) {
  const F = filter ? start.length - 1 : -1;
  const keyOf = (cans) => {
    const spares = cans.slice(colors, F < 0 ? undefined : F).sort();
    return `${cans.slice(0, colors).join()}|${spares.join()}|${F < 0 ? '' : cans[F]}`;
  };
  const best = new Map([[keyOf(start), 0]]);
  const buckets = [];
  const put = (node) => (buckets[node.f] ??= []).push(node);
  const h0 = toGo(start, colors, filter);
  put({ cans: start, g: 0, f: h0, from: null, by: null });
  for (let f = h0; f < buckets.length; f++) {
    const list = buckets[f];
    if (!list) continue;
    while (list.length) {
      const node = list.pop();
      const { cans, g } = node;
      if (g > best.get(keyOf(cans))) continue;
      if (node.f === g) {
        const out = [];
        for (let x = node; x.by; x = x.from) out.push(x.by);
        return out.reverse();
      }
      for (let a = 0; a < cans.length; a++) {
        const A = cans[a];
        if (!A) continue;
        const top = A[A.length - 1];
        const n = run(A);
        let tried = false;
        for (let b = 0; b < cans.length; b++) {
          if (a === b) continue;
          const B = cans[b];
          const room = (b === F ? 1 : b < colors ? layers : spareHolds) - B.length;
          if (!room) continue;
          const spare = b >= colors && b !== F;
          if (muddy(top) ? b !== F && !(spare && !B) : B && B[B.length - 1] !== top) continue;
          if (!B && spare) {
            // One empty spare's as good as another; moving a whole spare to one does nothing.
            if (tried || (a >= colors && a !== F && n === A.length)) continue;
            tried = true;
          }
          const k = Math.min(n, room);
          const next = cans.slice();
          next[a] = A.slice(0, A.length - k);
          next[b] = B + (b === F ? lower(top) : A.slice(A.length - k));
          const key = keyOf(next);
          const was = best.get(key);
          if (was !== undefined && was <= g + 1) continue;
          best.set(key, g + 1);
          if (best.size > cap) return 'big';
          put({ cans: next, g: g + 1, f: g + 1 + toGo(next, colors, filter), from: node, by: [a, b] });
        }
      }
    }
  }
  return null;
}
