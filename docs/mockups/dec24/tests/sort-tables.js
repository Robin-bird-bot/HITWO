// Makes 300 Sort Resource tables at every tier and player count, and checks them.
// Run: node notes/tests/sort-tables.js (from the package folder).
const path = require('path');
const dir = path.join(__dirname, '..', 'coop-prototype', 'src');
const fs = require('fs'); const vm = require('vm');
const ctx = { console, Math }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(dir, 'common.js'), 'utf8') + fs.readFileSync(path.join(dir, 'sort.js'), 'utf8') + ';this.srGenerate=srGenerate;this.srMatches=srMatches;this.SR=SR;this.SR_TOOLS=SR_TOOLS;', ctx);
const { srGenerate, srMatches, SR, SR_TOOLS } = ctx;
const stats = {}; let bad = 0, total = 0; const notes = [];
const say = (m) => { bad++; if (notes.length < 12) notes.push(m); };
for (let tier = 1; tier <= 5; tier++) for (let players = 2; players <= 4; players++) {
  let lines = 0, maxLines = 0, items = 0, solo = 0, toolUnused = 0, toolItems = 0, lookalike = 0;
  for (let seed = 1; seed <= 300; seed++) {
    total++;
    const b = srGenerate(tier, players, seed);
    if (!b.items.every((i) => i.bin) || b.items.length < SR.tiers[tier].items + 2 * (players - 2)) { say(`NOBIN/SHORT T${tier} ${players}p s${seed} ${b.items.length}`); continue; }
    if (b.lines.some((l) => l.type === 'bin' && l.owner === b.binOwner[l.bin])) say(`OWNER T${tier} ${players}p ${seed}`);
    for (const it of b.items) {
      if (b.mode !== 'safety') {
        const m = b.lines.filter((l) => l.type === 'fact' && srMatches(it, l.cond)).length;
        if (m !== 1) say(`AMBIG T${tier} ${players}p s${seed} ${it.color} ${it.mark} ${it.kind} matches ${m}`);
      } else {
        const ka = b.lines.filter((l) => l.type === 'kindA' && l.kind === it.kind && (!l.cond || srMatches(it, l.cond))).length;
        const bb = b.lines.filter((l) => (l.type === 'colorB' && l.color === it.color) || (l.type === 'toolB' && srMatches(it, l.cond))).length;
        if (ka !== 1 || bb > 1) say(`SAFETY T${tier} ${players}p s${seed} ${it.color} ${it.kind} ka=${ka} b=${bb}`);
      }
      if (it.color === 'purple' && it.react) say(`PURPLE REACTS T${tier} s${seed}`);
      if (it.chain.every((l) => l.owner === b.binOwner[it.bin])) solo++;
      if (it.chain.some((l) => l.cond && (l.cond.tool || l.cond.ever))) toolItems++;
    }
    // Every tool in play matters for at least one item.
    for (const t of b.tools.inPlay) {
      const used = b.items.some((it) => it.chain.some((l) => l.cond && ((l.cond.tool && l.cond.tool.t === t) || (l.cond.ever && t === 'pipette'))));
      if (!used) toolUnused++;
    }
    const keys = b.items.map((i) => i.kind + i.color + i.mark); lookalike += keys.length - new Set(keys).size;
    const ls = b.manuals.map((m) => m.length); lines += ls.reduce((a, x) => a + x, 0) / players; maxLines = Math.max(maxLines, ...ls);
    items += b.items.length;
  }
  stats[`T${tier} ${players}p`] = { lines: +(lines / 300).toFixed(1), maxLines, items: +(items / 300).toFixed(1), solo, toolUnused, toolItemsPerTable: +(toolItems / 300).toFixed(1), lookalikes: +(lookalike / 300).toFixed(2) };
}
console.table(stats); console.log('bad', bad, 'of', total); notes.forEach((n) => console.log(' ', n));
for (const [tier, pl, seed] of [[2, 2, 3], [3, 2, 4], [4, 2, 6]]) {
  const ex = srGenerate(tier, pl, seed);
  console.log(`\n--- Tier ${tier}, ${pl} players. Tools:`, ex.tools.hands.map((h, i) => ['WYATT', 'MOM', 'P3', 'P4'][i] + ': ' + h.join('+')).join('  '));
  ex.manuals.forEach((m, p) => console.log(['WYATT', 'MOM'][p], '\n  ' + m.map((l) => l.text).join('\n  ')));
  console.log(ex.items.slice(0, 5).map((i) => `${i.color} ${i.mark} ${i.kind} [${ex.tools.inPlay.map((t) => t + ':' + (i[SR_TOOLS[t].prop] ? 'y' : 'n')).join(' ')}] -> ${i.bin}: ${i.chain.map((l) => l.text).join(' | ')}`).join('\n'));
}
