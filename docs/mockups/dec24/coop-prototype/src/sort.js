// ===================== SORT RESOURCE =====================
// Each player has their own bins and their own page of field notes. The items
// lie on one table that every player sees. Every item belongs in exactly one
// bin, and the notes that say which are spread across the players.

const SR = {
  kinds: ['mushroom', 'berry', 'flower', 'leaf', 'feather'],
  plural: { mushroom: 'mushrooms', berry: 'berries', flower: 'flowers', leaf: 'leaves', feather: 'feathers' },
  colors: ['red', 'blue', 'yellow', 'white', 'purple'],
  hex: { red: '#cf4a3c', blue: '#4c7cc4', yellow: '#e6c13d', white: '#efeee4', purple: '#8b5cb8' },
  marks: ['plain', 'spotted', 'striped'],
  props: ['poisonous', 'edible', 'medicinal', 'bitter', 'sweet', 'sticky', 'smelly', 'rare'],
  herrings: ['lucky', 'crunchy', 'shiny', 'old', 'noisy'],
  schemes: [
    { labels: ['1', '2', '3', '4'], text: (l) => `bin ${l}` },
    { labels: ['A', 'B', 'C', 'D'], text: (l) => `bin ${l}` },
    { labels: ['Green', 'Gold', 'Gray', 'Pink'], text: (l) => `the ${l} bin` },
    { labels: ['Star', 'Moon', 'Sun', 'Drop'], text: (l) => `the ${l} bin` },
  ],
  // Tier I-V. per = bins each player has with 2, 3, 4 players. tools: none;
  // 'shared' (everyone has the same one); 'each' (one different tool each);
  // 'all' (all four spread out: two each with 2 players, one each with 4).
  tiers: {
    1: { per: [3, 2, 2], items: 8, time: 120, strikes: 0, mode: 'prop', herrings: 0, marks: 2, colors: 4 },
    2: { per: [3, 2, 2], items: 8, time: 130, strikes: 0, mode: 'prop', herrings: 0, marks: 2, colors: 4, tools: 'shared', toolSplits: 2 },
    3: { per: [3, 2, 2], items: 10, time: 150, strikes: 0, mode: 'mixed', herrings: 1, marks: 3, colors: 5, tools: 'each' },
    4: { per: [3, 3, 3], items: 12, time: 170, strikes: 3, mode: 'safety', herrings: 0, marks: 3, colors: 5, tools: 'all' },
    5: { per: [4, 3, 3], items: 14, time: 190, strikes: 3, mode: 'safety', herrings: 0, marks: 3, colors: 5, tools: 'all', radio: true },
  },
  toolCooldown: 3,
  toolShow: 3,
  // Tier IV-V: what a kind is, what a color adds, and what the two make.
  aValues: ['poisonous', 'edible', 'medicinal', 'bitter'],
  aNoun: { poisonous: 'poisons', edible: 'foods', medicinal: 'medicines', bitter: 'bitter things' },
  bValues: ['microbial', 'sticky', 'dusty'],
  descriptors: [
    'safe for everyone', 'bad for everyone', 'safe only for humans', 'safe only for dogs',
    'safe only for cats', 'safe for humans and dogs', 'safe for humans and cats', 'safe for dogs and cats',
    'good for bait', 'good for dye', 'good for tea', 'good for trading',
  ],
};

// ---------- tools ----------
// Each tool shows one hidden thing about an item, on every screen, for 3 s.
// The pipette turns some things purple; purple things never react.
const SR_TOOLS = {
  pipette: { name: 'Pipette', prop: 'react', yes: 'that change color', no: "that don't change color", tagYes: 'CHANGED', tagNo: 'NO CHANGE', help: 'A drop turns some things purple for a moment.',
    icon: ['......KK..', '.....KWWK.', '....KWWK..', '...KWWK...', '..KKKK....', '.KPPK.....', '.KPPK.....', '..KK......', '..P.......', '..........'] },
  glass: { name: 'Magnifying glass', prop: 'bugs', yes: 'with bugs', no: 'with no bugs', tagYes: 'BUGS', tagNo: 'NO BUGS', help: 'Shows whether tiny bugs live on it.',
    icon: ['..KKKK....', '.KWWWWK...', 'KWWLWWWK..', 'KWLWWWWK..', 'KWWWWWWK..', 'KWWWWWWK..', '.KWWWWK...', '..KKKKKK..', '......KKK.', '.......KK.'] },
  lamp: { name: 'UV lamp', prop: 'glow', yes: 'that glow', no: "that don't glow", tagYes: 'GLOWS', tagNo: 'NO GLOW', help: 'Some things glow under it.',
    icon: ['..........', 'KKKKKKK...', 'KWWWWWK.L.', 'KWPPPWKL..', 'KWWWWWK.L.', 'KKKKKKK...', '..KWK.....', '..KWK.....', '..KWK.....', '..KKK.....'] },
  scale: { name: 'Scale', prop: 'heavy', yes: 'that are heavy', no: 'that are light', tagYes: 'HEAVY', tagNo: 'LIGHT', help: 'Weighs it: heavy or light.',
    icon: ['....KK....', 'KKKKKKKKKK', 'K...KK...K', 'KK..KK..KK', 'WK..KK..KW', 'KK..KK..KK', '....KK....', '....KK....', '..KKKKKK..', '..KWWWWK..'] },
};
const SR_TOOL_PAL = { K: G[1], W: G[9], L: G[7], P: '#8b5cb8' };
// The tools at full size, lying on their side (Wyatt, Dec 25): drawn on the racks beside the
// table, and in your hand once you pick one up.
const SR_TOOL_ART = {
  pipette: ['..KKKK..................', '.KMMMMK.................', 'KMLMMMMKKKKKKKKKKKKK....', 'KMMMMMMKWWWWWWWWWWWWKK..', 'KMMMMMMKPPPPPPPPWWWWWWKK', 'KMMMMMMKWWWWWWWWWWWWKK..', 'KDMMMMMKKKKKKKKKKKKK....', '.KDDDDK.................', '..KKKK..................'],
  glass: ['...KKKKKK...............', '..KWWWWWWK..............', '.KWWLLWWWWK.............', 'KWWLWWWWWWWK............', 'KWWWWWWWWWWKKKKKKKKKKKK.', 'KWWWWWWWWWWKMMMMMMMMMMMK', 'KWWWWWWWWWWKDDDDDDDDDDDK', 'KWWWWWWWWWWKKKKKKKKKKKK.', '.KWWWWWWWWK.............', '..KWWWWWWK..............', '...KKKKKK...............'],
  lamp: ['..............KKKKKKK...', 'KKKKKKKKKKKKKKKMMMMMKK..', 'KDDDDDDDDDDDDDKMPPPPPK.L', 'KDMDMDMDMDDWDDKMPPPPPKL.', 'KDDDDDDDDDDDDDKMPPPPPK.L', 'KKKKKKKKKKKKKKKMMMMMKK..', '..............KKKKKKK...'],
  scale: ['....KKKKKKKKKKKKKKKK....', '....KLLLLLLLLLLLLLLK....', '....KKKKKKKKKKKKKKKK....', '........KK....KK........', '..KKKKKKKKKKKKKKKKKKKK..', '..KMMMMMMKKKKKKMMMMMMK..', '..KMMMMMKWWWWWWKMMMMMK..', '..KMMMMMKWWKWWWKMMMMMK..', '..KMMMMMKWWWKWWKMMMMMK..', '..KMMMMMMKKKKKKMMMMMMK..', '..KKKKKKKKKKKKKKKKKKKK..'],
};
const SR_ART_PAL = { K: G[1], W: G[9], L: G[7], M: G[5], D: G[3], P: '#8b5cb8' };

// Which tools each player holds.
function srToolsFor(tier, players, r) {
  const T = SR.tiers[tier];
  const order = shuffle(r, Object.keys(SR_TOOLS));
  const hands = Array.from({ length: players }, () => []);
  if (!T.tools) return { inPlay: [], hands };
  if (T.tools === 'shared') { hands.forEach((h) => h.push(order[0])); return { inPlay: [order[0]], hands }; }
  if (T.tools === 'each') { const inPlay = order.slice(0, players); inPlay.forEach((t, i) => hands[i].push(t)); return { inPlay, hands }; }
  order.forEach((t, i) => hands[i % players].push(t));
  return { inPlay: order, hands };
}

// ---------- the item pictures ----------
const SR_SPRITES = {
  mushroom: [
    '....KKKK....',
    '..KKCCCCKK..',
    '.KCCCCCCCCK.',
    'KCCCCCCCCCCK',
    'KCCCCCCCCCCK',
    'KDDDDDDDDDDK',
    '.KKKWWWWKKK.',
    '....KWWK....',
    '....KWWK....',
    '....KWWK....',
    '...KWWWWK...',
    '....KKKK....',
  ],
  berry: [
    '......GG....',
    '.....GGK....',
    '...KKKKKK...',
    '..KCCKKCCK..',
    '.KCLCCKCLCK.',
    '.KCCCCKCCCK.',
    '.KKCCKKKCCK.',
    '..KKKCCCKK..',
    '...KCLCCK...',
    '...KCCCCK...',
    '....KCCK....',
    '.....KK.....',
  ],
  flower: [
    '....KKKK....',
    '...KCCCCK...',
    '.KKKCCCCKKK.',
    'KCCCKCCKCCCK',
    'KCCCKYYKCCCK',
    '.KKKYYYYKKK.',
    '.KCCKYYKCCK.',
    'KCCCCKKCCCCK',
    '.KKKKGGKKKK.',
    '.....GG.....',
    '....GGG.....',
    '.....GG.....',
  ],
  leaf: [
    '......K.....',
    '.....KCK....',
    '....KCDCK...',
    '...KCCDCCK..',
    '..KDCCDCCDK.',
    '.KCCDCDCDCCK',
    '.KCCCDDDCCCK',
    '.KDCCCDCCCDK',
    '..KDCCDCCDK.',
    '...KKCDCKK..',
    '.....KBK....',
    '......B.....',
  ],
  feather: [
    '.........KKK',
    '........KCCK',
    '.......KCCQK',
    '......KCKQCK',
    '.....KCCQCK.',
    '....KCCQCCK.',
    '...KCKQCCK..',
    '...KCQCCK...',
    '..KCQCCK....',
    '..KQKKK.....',
    '.KQK........',
    'KQK.........',
  ],
};
function srItemSvg(item, size, asColor) {
  const color = asColor || item.color;
  const base = SR.hex[color];
  const white = color === 'white';
  let rows = SR_SPRITES[item.kind].map((r) => r);
  rows = rows.map((row, y) =>
    [...row].map((ch, x) => {
      if (ch !== 'C') return ch;
      if (item.mark === 'spotted' && (x * 7 + y * 3) % 5 === 0) return 'S';
      if (item.mark === 'striped' && y % 3 === 1) return 'D';
      return 'C';
    }).join(''),
  );
  const pal = {
    K: G[1], C: base, D: mix(base, '#000000', 0.32), L: mix(base, '#ffffff', 0.55),
    S: white ? '#9c9a8c' : mix(base, '#ffffff', 0.75), W: '#efeee4', G: '#4f8a3c', B: '#6b4a2a', Q: white ? '#a9a593' : '#f3f1e6',
    Y: color === 'yellow' ? '#8a5a2b' : '#e6c13d',
  };
  return pixelSvg(rows, pal, size);
}
const srItemName = (it) => `${it.color} ${it.mark === 'plain' ? '' : it.mark + ' '}${it.kind}`;

// ---------- conditions ----------
const srMatches = (it, c) =>
  (!c.kind || it.kind === c.kind) && (!c.color || it.color === c.color) &&
  (!c.mark || it.mark === c.mark) && (!c.not || it[c.not.dim] !== c.not.v) &&
  (!c.tool || !!it[SR_TOOLS[c.tool.t].prop] === c.tool.v) &&
  (!c.ever || it.color === c.ever || !!it.react);
function srCondText(c) {
  if (c.ever) return `things that are ever ${c.ever}`;
  let base;
  if (c.not) base = `other ${SR.plural[c.kind]}`;
  else {
    const adj = [c.mark, c.color].filter(Boolean).join(' ');
    base = c.kind ? (adj ? `${adj} ${SR.plural[c.kind]}` : SR.plural[c.kind]) : (adj ? `${adj} things` : 'things');
  }
  if (c.tool) base += ` ${c.tool.v ? SR_TOOLS[c.tool.t].yes : SR_TOOLS[c.tool.t].no}`;
  return base;
}
// An item's hidden tool results, random unless a condition fixes one.
// Purple things never react to the pipette.
function srProps(r, it, fixed) {
  for (const t of Object.keys(SR_TOOLS)) it[SR_TOOLS[t].prop] = r() < 0.5;
  for (const f of fixed) it[SR_TOOLS[f.t].prop] = f.v;
  if (it.color === 'purple') { if (fixed.some((f) => f.t === 'pipette' && f.v)) return false; it.react = false; }
  return true;
}

// ---------- the puzzle ----------
function srGenerate(tier, players, seed) {
  const r = rng(seed);
  const T = SR.tiers[tier];
  const per = T.per[players - 2];
  const n = per * players;
  const extra = players - 2;
  const nItems = T.items + 2 * extra;
  const colors = SR.colors.slice(0, T.colors);
  const marks = SR.marks.slice(0, T.marks);
  const bins = [];
  for (let p = 0; p < players; p++) {
    for (let i = 0; i < per; i++) bins.push({ label: SR.schemes[p].labels[i], owner: p });
  }
  const binText = (label) => SR.schemes[bins.find((b) => b.label === label).owner].text(label);
  const binOwner = Object.fromEntries(bins.map((b) => [b.label, b.owner]));
  const order = shuffle(r, bins.map((b) => b.label));
  const tools = srToolsFor(tier, players, r);
  const lines = [];
  let id = 0;
  const line = (o) => { const l = { id: id++, ...o }; lines.push(l); return l; };
  let classes = []; // {bin, conds:[], prop?, a?, b?}
  const book = { mode: T.mode, tier, players, bins, binText, binOwner, lines, tools };

  // Spread conditions over the classes: every class gets one, and the two
  // halves of a split never share a class.
  const spread = (conds) => {
    const props = shuffle(r, SR.props);
    classes = order.map((bin, i) => ({ bin, conds: [], prop: props[i] }));
    const pending = shuffle(r, conds);
    classes.forEach((c) => {
      const i = pending.findIndex((x) => !c.conds.some((y) => y.pair && y.pair === x.pair));
      if (i >= 0) c.conds.push(pending.splice(i, 1)[0]);
    });
    pending.forEach((x) => {
      const opts = classes.filter((c) => !c.conds.some((y) => y.pair && y.pair === x.pair));
      pick(r, opts.length ? opts : classes).conds.push(x);
    });
    classes = classes.filter((c) => c.conds.length);
    classes.forEach((k) => {
      const b = line({ type: 'bin', prop: k.prop, bin: k.bin, text: `${cap(k.prop)} things go in ${binText(k.bin)}.` });
      k.conds.forEach((c) => line({ type: 'fact', cond: c, prop: k.prop, avoid: b, text: `${cap(srCondText(c))} are ${k.prop}.` }));
    });
  };

  if (T.mode === 'prop') {
    const ways = [];
    if (n <= SR.kinds.length) ways.push('kind');
    if (n <= colors.length) ways.push('color');
    if (!ways.length || r() < 0.25) ways.push('pair');
    if (n * marks.length < nItems && ways.length > 1) ways.splice(ways.indexOf('pair'), 1);
    const way = pick(r, ways);
    let conds;
    if (way === 'kind') conds = shuffle(r, SR.kinds).slice(0, n).map((k) => ({ kind: k }));
    else if (way === 'color') conds = shuffle(r, colors).slice(0, n).map((c) => ({ color: c }));
    else conds = shuffle(r, SR.kinds.flatMap((k) => colors.map((c) => ({ kind: k, color: c })))).slice(0, n);
    // Tier II: split a condition or two by the shared tool
    // ("Yellow leaves that change color... / Yellow leaves that don't...").
    if (tools.inPlay.length) {
      const t = tools.inPlay[0];
      const ok = conds.map((c, i) => i).filter((i) => !(t === 'pipette' && conds[i].color === 'purple'));
      shuffle(r, ok).slice(0, T.toolSplits || 1).forEach((i, k) => {
        const c = conds[i];
        conds[i] = { ...c, tool: { t, v: true }, pair: `s${k}` };
        conds.push({ ...c, tool: { t, v: false }, pair: `s${k}` });
      });
    }
    spread(conds);
  } else if (T.mode === 'mixed') {
    // Each kind is one class, or split in two by a color, a mark or a tool.
    // Every tool in play splits at least one kind.
    const conds = [];
    const kinds = shuffle(r, SR.kinds);
    const mustTools = [...tools.inPlay];
    let splits = Math.max(0, n - kinds.length);
    for (const k of kinds) {
      if (conds.length >= n + 2 && !mustTools.length) break;
      if (mustTools.length || splits > 0 || r() < 0.4) {
        if (mustTools.length) {
          const t = mustTools.shift();
          conds.push({ kind: k, tool: { t, v: true }, pair: k }, { kind: k, tool: { t, v: false }, pair: k });
        } else {
          const dim = r() < 0.5 ? 'mark' : 'color';
          const v = dim === 'mark' ? pick(r, marks.slice(1)) : pick(r, colors);
          conds.push({ kind: k, [dim]: v, pair: k }, { kind: k, not: { dim, v }, pair: k });
        }
        splits--;
      } else conds.push({ kind: k });
    }
    spread(conds);
  } else {
    // safety: kind -> A, color (or a tool) -> B, (A, B) -> who it's safe for -> bin.
    const fact = [[3, 2], [4, 2], [3, 3], [4, 3], [4, 4]].find(([a, b]) => a * b === n) || [Math.ceil(n / 3), 3];
    const [na, nb] = fact;
    const aVals = shuffle(r, SR.aValues).slice(0, na);
    const bVals = shuffle(r, SR.bValues).slice(0, nb - 1).concat(['none']);
    const kinds = shuffle(r, SR.kinds).slice(0, Math.min(SR.kinds.length, Math.max(na, 4)));
    const toolList = [...tools.inPlay];
    // One B comes from a tool instead of a color: "Things that glow are
    // microbial", or with the pipette "Things that are ever purple are...".
    let bRule = null;
    if (toolList.length) {
      const t = toolList.shift();
      bRule = t === 'pipette' && r() < 0.6 ? { ever: 'purple' } : { tool: { t, v: true } };
      bRule.b = bVals[0];
    }
    const cs = shuffle(r, colors.filter((c) => !(bRule && bRule.ever && c === 'purple')));
    const colorB = {};
    bVals.forEach((b, i) => { if (b !== 'none' && !(bRule && bRule.b === b)) colorB[cs[i]] = b; });
    const noneColors = cs.filter((c) => !colorB[c]);
    if (noneColors.length > 3 && r() < 0.5) { const b = bVals.find((x) => x !== 'none' && !(bRule && bRule.b === x)); if (b) colorB[noneColors.pop()] = b; }
    // Kinds: one A each, or split in two by one of the other tools
    // ("Leaves that are heavy are bitter / Leaves that are light are edible").
    const kindA = {};
    kinds.forEach((k, i) => (kindA[k] = i < na ? aVals[i] : pick(r, aVals)));
    const splitKind = {};
    for (const k of shuffle(r, kinds)) {
      if (!toolList.length) break;
      const t = toolList.shift();
      const other = pick(r, aVals.filter((a) => a !== kindA[k]));
      splitKind[k] = { t, yes: kindA[k], no: other };
      if (r() < 0.5) [splitKind[k].yes, splitKind[k].no] = [other, kindA[k]];
    }
    const descs = SR.descriptors.slice(0, 8);
    const pickDescs = shuffle(r, n <= 8 ? descs : descs.concat(SR.descriptors.slice(8, 8 + n - 8))).slice(0, n);
    let i = 0;
    for (const a of aVals) for (const b of bVals) classes.push({ bin: order[i], a, b, desc: pickDescs[i++] });
    Object.assign(book, { kindA, colorB, bRule, splitKind, kinds });
    kinds.forEach((k) => {
      const sp = splitKind[k];
      if (!sp) { line({ type: 'kindA', kind: k, a: kindA[k], text: `${cap(SR.plural[k])} are ${kindA[k]}.` }); return; }
      [[true, sp.yes], [false, sp.no]].forEach(([v, a]) => {
        const cond = { kind: k, tool: { t: sp.t, v } };
        line({ type: 'kindA', kind: k, a, cond, text: `${cap(srCondText(cond))} are ${a}.` });
      });
    });
    Object.entries(colorB).forEach(([c, b]) => line({ type: 'colorB', color: c, b, text: `${cap(c)} things are ${b}.` }));
    if (bRule) { const cond = bRule.ever ? { ever: bRule.ever } : { tool: bRule.tool }; line({ type: 'toolB', cond, b: bRule.b, text: `${cap(srCondText(cond))} are ${bRule.b}.` }); }
    classes.forEach((k) => {
      const bin = line({ type: 'bin', desc: k.desc, bin: k.bin, text: `Things ${k.desc} go in ${binText(k.bin)}.` });
      const who = k.b === 'none' ? 'Other' : cap(k.b);
      line({ type: 'combo', a: k.a, b: k.b, desc: k.desc, avoid: bin, text: `${who} ${SR.aNoun[k.a]} are ${k.desc}.` });
    });
  }

  // Red herrings: true, but no help.
  const usedKinds = new Set(classes.flatMap((c) => (c.conds || []).map((x) => x.kind)).filter(Boolean));
  if (book.kinds) book.kinds.forEach((k) => usedKinds.add(k));
  for (let h = 0; h < T.herrings * players; h++) {
    const spare = SR.kinds.filter((k) => !usedKinds.has(k));
    const word = pick(r, SR.herrings);
    const text = spare.length && r() < 0.5 ? `${cap(SR.plural[pick(r, spare)])} are ${word}.` : `${cap(pick(r, marks))} ${pick(r, SR.kinds.map((k) => SR.plural[k]))} are ${word}.`;
    if (!lines.some((l) => l.text === text)) line({ type: 'herring', text });
  }

  // The items. Two items may look alike only if a tool in play tells them apart.
  const items = [];
  const keyOf = (it) => [it.kind, it.color, it.mark, ...tools.inPlay.map((t) => it[SR_TOOLS[t].prop])].join('|');
  const makeItem = (k, c0, forceKind) => {
    for (let tries = 0; tries < 80; tries++) {
      let it;
      if (T.mode === 'safety') {
        // A kind (or half of a split kind) that gives this class's A.
        const srcs = [];
        book.kinds.forEach((kd) => {
          const sp = book.splitKind[kd];
          if (!sp && book.kindA[kd] === k.a) srcs.push({ kind: kd, fixed: [] });
          if (sp && sp.yes === k.a) srcs.push({ kind: kd, fixed: [{ t: sp.t, v: true }] });
          if (sp && sp.no === k.a) srcs.push({ kind: kd, fixed: [{ t: sp.t, v: false }] });
        });
        const srcs2 = forceKind ? srcs.filter((x) => x.kind === forceKind.kind && x.fixed.every((f) => f.v === forceKind.v)) : srcs;
        if (!srcs2.length) return null;
        const src = pick(r, srcs2);
        const fixed = [...src.fixed];
        const br = book.bRule;
        let cOpts;
        if (br && br.b === k.b) {
          // B from the tool: a color with no B of its own, and the tool says yes.
          cOpts = colors.filter((c) => !book.colorB[c]);
          if (br.tool) fixed.push({ t: br.tool.t, v: true });
        } else {
          cOpts = k.b === 'none' ? colors.filter((c) => !book.colorB[c]) : colors.filter((c) => book.colorB[c] === k.b);
          if (br && br.tool) fixed.push({ t: br.tool.t, v: false });
          if (br && br.ever) { cOpts = cOpts.filter((c) => c !== br.ever); fixed.push({ t: 'pipette', v: false }); }
        }
        if (!cOpts.length) return null;
        it = { kind: src.kind, color: pick(r, cOpts), mark: pick(r, marks) };
        if (br && br.ever && br.b === k.b) {
          // Ever purple: purple already, or it turns purple.
          if (r() < 0.4 && colors.includes('purple') && !book.colorB.purple) it.color = 'purple';
          else { if (it.color === 'purple') continue; fixed.push({ t: 'pipette', v: true }); }
        }
        if (!srProps(r, it, fixed)) continue;
      } else {
        const c = c0 || pick(r, k.conds);
        const kind = c.kind || pick(r, SR.kinds);
        let color = c.color || pick(r, colors), mark = c.mark || pick(r, marks);
        if (c.not && c.not.dim === 'color') color = pick(r, colors.filter((x) => x !== c.not.v));
        if (c.not && c.not.dim === 'mark') { const o = marks.filter((x) => x !== c.not.v); if (!o.length) continue; mark = pick(r, o); }
        it = { kind, color, mark };
        if (!srProps(r, it, c.tool ? [c.tool] : [])) continue;
      }
      if (!items.some((o) => keyOf(o) === keyOf(it)) && !items.some((o) => o.kind === it.kind && o.color === it.color && o.mark === it.mark && !tools.inPlay.length)) return it;
    }
    return null;
  };
  // Every condition (or class) gets an item first, then the rest at random.
  const slots = T.mode === 'safety' ? classes.map((k) => ({ k })) : classes.flatMap((k) => k.conds.map((c) => ({ k, c })));
  // Safety: each half of a split kind gets an item, so every tool matters.
  const must = [];
  if (T.mode === 'safety') Object.entries(book.splitKind).forEach(([kd, sp]) => {
    [[true, sp.yes], [false, sp.no]].forEach(([v, a]) => { const ks = classes.filter((c) => c.a === a); if (ks.length) must.push({ k: pick(r, ks), f: { kind: kd, v } }); });
  });
  const queue = [...shuffle(r, must), ...shuffle(r, slots)];
  for (let i = 0; items.length < nItems && i < nItems * 8; i++) {
    const sl = i < queue.length ? queue[i] : pick(r, slots);
    const it = makeItem(sl.k, sl.c, sl.f);
    if (it) items.push(it);
  }

  // Who holds which line: a bin's line never goes to its owner, and a fact
  // never sits with the bin line it leads to.
  const man = Array.from({ length: players }, () => []);
  const by = (cands) => cands.sort((a, b) => man[a].length - man[b].length || r() - 0.5)[0];
  const all = [...Array(players).keys()];
  shuffle(r, lines.filter((l) => l.type === 'bin')).forEach((l) => { const p = by(all.filter((q) => q !== binOwner[l.bin])); l.owner = p; man[p].push(l); });
  shuffle(r, lines.filter((l) => l.type !== 'bin')).forEach((l) => {
    let c = all;
    if (l.avoid) { const c2 = all.filter((q) => q !== l.avoid.owner); if (c2.length) c = c2; }
    const p = by([...c]); l.owner = p; man[p].push(l);
  });
  book.manuals = man.map((m) => (tier <= 2 ? [...shuffle(r, m.filter((l) => l.type !== 'bin')), ...shuffle(r, m.filter((l) => l.type === 'bin'))] : shuffle(r, m)));

  // Solve every item from the lines alone, as a check, and keep the reasons.
  book.items = items.map((it, i) => ({ id: i, ...it, ...srSolve(it, book) }));
  return book;
}

function srSolve(it, book) {
  const live = book.lines.filter((l) => !l.outdated);
  if (book.mode === 'direct') {
    const l = live.find((x) => x.type === 'bin' && srMatches(it, x.cond));
    return { bin: l && l.bin, chain: l ? [l] : [] };
  }
  if (book.mode === 'prop' || book.mode === 'mixed') {
    const f = live.find((x) => x.type === 'fact' && srMatches(it, x.cond));
    const b = f && live.find((x) => x.type === 'bin' && x.prop === f.prop);
    return { bin: b && b.bin, chain: [f, b].filter(Boolean) };
  }
  const ka = [...live].reverse().find((x) => (x.type === 'kindA' || x.type === 'radio') && x.kind === it.kind && (!x.cond || srMatches(it, x.cond)));
  const cb = live.find((x) => (x.type === 'colorB' && x.color === it.color) || (x.type === 'toolB' && srMatches(it, x.cond)));
  const b = cb ? cb.b : 'none';
  const combo = ka && live.find((x) => x.type === 'combo' && x.a === ka.a && x.b === b);
  const bin = combo && live.find((x) => x.type === 'bin' && x.desc === combo.desc);
  return { bin: bin && bin.bin, chain: [ka, cb, combo, bin].filter(Boolean) };
}

// ---------- the screen ----------
const SortGame = {
  state: null,
  opts: { tier: 1, players: 2, view: 'all', answers: false },
  mount(root) {
    this.root = root;
    root.innerHTML = `
      <div class="g-bar">
        <div class="g-title"><span class="eu">SORT RESOURCE</span><span class="g-sub">2&ndash;4 players &middot; each on their own device</span></div>
        <div class="g-controls">
          <div class="seg" data-k="tier">${[1, 2, 3, 4, 5].map((t) => `<button data-v="${t}">TIER ${ROMAN[t]}</button>`).join('')}</div>
          <div class="seg" data-k="players">${[2, 3, 4].map((p) => `<button data-v="${p}">${p} PLAYERS</button>`).join('')}</div>
          <button class="btn" data-act="new">NEW TABLE</button>
          <label class="chk"><input type="checkbox" data-k="answers"> show answers</label>
        </div>
      </div>
      <div class="sr-hud"><div class="sr-clock"><div class="sr-clock-fill"></div></div><div class="sr-count"></div><div class="sr-strikes"></div></div>
      <div class="sr-view seg" data-k="view"></div>
      <div class="sr-panels"></div>
      <div class="sr-help">Drag an item into one of <b>your</b> bins, or anywhere on the table to move it (everyone sees it move). Tap an item to point at it on everyone's screen. From Tier II players have tools on a rack beside the table: pick one up, then tap an item, and everyone sees what it shows for 3 seconds; then it goes back on its rack and cools down for 3 seconds. Your notes only make sense with the others' notes, so talk it through.
      Here every player's screen is side by side so one person can try it; in a hike each player sees only their own.</div>
      <div class="g-overlay hidden"></div>`;
    root.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
      const k = b.parentElement.dataset.k;
      this.opts[k] = k === 'view' ? b.dataset.v : Number(b.dataset.v);
      if (k === 'view') this.render(); else this.start();
    }));
    root.querySelector('[data-act=new]').addEventListener('click', () => this.start(true));
    root.querySelector('[data-k=answers]').addEventListener('change', (e) => { this.opts.answers = e.target.checked; this.render(); });
    this.start();
  },
  start(fresh) {
    if (fresh || !this.seed) this.seed = Math.floor(Math.random() * 1e9);
    const { tier, players } = this.opts;
    if (this.opts.view !== 'all' && Number(this.opts.view) >= players) this.opts.view = 'all';
    // Every item must have a bin; if a table ever comes out short, try the next seed.
    let book = srGenerate(tier, players, this.seed);
    for (let k = 1; k < 20 && !book.items.every((i) => i.bin && i.chain); k++) book = srGenerate(tier, players, this.seed + k);
    const T = SR.tiers[tier];
    const r = rng(this.seed + 7);
    const pos = [];
    for (const it of book.items) {
      let best = null, bestD = -1;
      for (let k = 0; k < 40; k++) {
        const p = { x: 6 + r() * 88, y: 8 + r() * 50 };
        const d = Math.min(...pos.map((q) => Math.hypot((q.x - p.x) * 1.6, q.y - p.y)), 999);
        if (d > bestD) { bestD = d; best = p; }
      }
      pos.push(best);
      it.x = best.x; it.y = best.y;
    }
    clearInterval(this.timer);
    this.state = { book, T, left: T.time + 15 * (players - 2), total: T.time + 15 * (players - 2), strikes: 0, done: false, radioDone: false, pings: [], fx: {}, cool: book.tools.hands.map(() => ({})), armed: book.tools.hands.map(() => null), held: book.tools.hands.map(() => null) };
    this.root.querySelector('.g-overlay').classList.add('hidden');
    this.render();
    let last = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now();
      const s = this.state;
      if (!s.done) {
        s.left -= (now - last) / 1000;
        if (T.radio && !s.radioDone && s.left < s.total / 2) this.radio();
        if (s.left <= 0) { s.left = 0; this.end(false, "TIME'S UP"); }
        this.hud();
      }
      last = now;
    }, 100);
  },
  radio() {
    const s = this.state, book = s.book;
    s.radioDone = true;
    const r = rng(this.seed + 99);
    const unsorted = book.items.filter((i) => !i.sorted);
    const kinds = [...new Set(unsorted.map((i) => i.kind))].filter((k) => !book.splitKind[k]);
    if (!kinds.length) return;
    const k = pick(r, kinds);
    const old = book.lines.find((l) => l.type === 'kindA' && l.kind === k && !l.cond && !l.outdated);
    const a = pick(r, SR.aValues.filter((x) => x !== old.a && book.lines.some((l) => l.type === 'combo' && l.a === x)));
    if (!a) return;
    old.outdated = true;
    const owner = pick(r, [...Array(book.players).keys()].filter((p) => p !== old.owner));
    const l = { id: book.lines.length, type: 'radio', kind: k, a, owner, text: `RADIO: ${cap(SR.plural[k])} are ${a} now, not ${old.a}.` };
    book.lines.push(l);
    book.manuals[owner].unshift(l);
    book.items.forEach((it) => { if (!it.sorted) Object.assign(it, srSolve(it, book)); });
    this.toast('RADIO: one of the notes just changed');
    this.render();
  },
  hud() {
    const s = this.state;
    const q = (c) => this.root.querySelector(c);
    q('.sr-clock-fill').style.width = `${(100 * s.left) / s.total}%`;
    q('.sr-clock-fill').classList.toggle('low', s.left < 20);
    const left = s.book.items.filter((i) => !i.sorted).length;
    q('.sr-count').textContent = `${s.book.items.length - left} OF ${s.book.items.length} SORTED · ${Math.ceil(s.left)} S`;
    const now = performance.now() / 1000;
    this.root.querySelectorAll('.sr-holder').forEach((b) => {
      const ready = s.cool[b.dataset.p][b.dataset.t] || 0;
      const left = Math.max(0, ready - now);
      b.classList.toggle('cooling', left > 0);
      b.querySelector('.cd').style.width = `${(100 * left) / SR.toolCooldown}%`;
    });
    q('.sr-strikes').innerHTML = s.T.strikes ? `MISTAKES ${'<i class="x on"></i>'.repeat(s.strikes)}${'<i class="x"></i>'.repeat(Math.max(0, s.T.strikes - s.strikes))}` : `MISTAKES COST 5 S`;
  },
  render() {
    const s = this.state, book = s.book;
    const view = this.root.querySelector('.sr-view');
    view.innerHTML = `<button data-v="all">EVERY SCREEN</button>` + [...Array(book.players).keys()].map((p) => `<button data-v="${p}">${PLAYERS[p].name.toUpperCase()}'S SCREEN</button>`).join('');
    view.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { this.opts.view = b.dataset.v; this.render(); }));
    this.root.querySelectorAll('.seg').forEach((sg) => sg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', String(this.opts[sg.dataset.k]) === b.dataset.v)));
    const wrap = this.root.querySelector('.sr-panels');
    wrap.innerHTML = '';
    const shown = this.opts.view === 'all' ? [...Array(book.players).keys()] : [Number(this.opts.view)];
    wrap.className = `sr-panels n${shown.length}`;
    for (const p of shown) wrap.appendChild(this.panel(p));
    // The tool in hand goes when nobody's holding one.
    if (!s.held.some(Boolean)) { const h = document.querySelector('.sr-hand'); if (h) h.remove(); }
    this.hud();
  },
  panel(p) {
    const s = this.state, book = s.book, me = PLAYERS[p];
    const panel = el('div', 'sr-panel');
    panel.style.setProperty('--pc', me.color);
    const myBins = book.bins.filter((b) => b.owner === p);
    const tools = book.tools.hands[p], held = s.held[p], now = performance.now() / 1000;
    // The rack (Wyatt, Dec 25): a narrow shelf for each of your tools, on the side of the table.
    const rack = tools.length ? `<div class="sr-rack"><div class="sr-rack-lbl">YOUR TOOLS</div>${tools.map((t) => {
      const cool = Math.max(0, (s.cool[p][t] || 0) - now);
      return `<button class="sr-holder ${held === t ? 'empty' : ''} ${cool ? 'cooling' : ''}" data-p="${p}" data-t="${t}" title="${SR_TOOLS[t].help}">
        <span class="sr-shelf"><i class="peg"></i><i class="peg r"></i>${held === t ? '' : pixelSvg(SR_TOOL_ART[t], SR_ART_PAL, 84)}</span>
        <span class="sr-tname">${SR_TOOLS[t].name.toUpperCase()}</span><i class="cd" style="width:${(100 * cool) / SR.toolCooldown}%"></i></button>`;
    }).join('')}<div class="sr-rack-help">${held ? `Tap an item to use the ${SR_TOOLS[held].name.toLowerCase()}. Tap the rack to put it back.` : 'Pick up a tool, then tap an item.'}</div></div>` : '';
    panel.innerHTML = `
      <div class="sr-head"><i class="dot"></i>${me.name.toUpperCase()}'S SCREEN<span>YOUR BINS: ${myBins.map((b) => b.label).join(', ')}</span></div>
      <div class="sr-manual ${book.manuals[p].length > 9 ? 'long' : ''}"><div class="sr-manual-title">${me.name.toUpperCase()}'S FIELD NOTES</div><ol>${book.manuals[p].map((l) => `<li class="${l.outdated ? 'old' : ''} ${l.type === 'radio' ? 'radio' : ''}">${l.text.replace(/(bin [0-9A-D]\b|the \w+ bin)/g, '<b>$1</b>')}</li>`).join('')}</ol></div>
      <div class="sr-table ${tools.length ? 'with-rack' : ''}">${rack}<div class="sr-items"></div><div class="sr-bins"></div></div>`;
    panel.classList.toggle('holding', !!held);
    panel.querySelectorAll('.sr-holder').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = b.dataset.t;
      if (s.held[p] === t) { s.held[p] = null; this.render(); return; }
      if ((s.cool[p][t] || 0) > performance.now() / 1000) return;
      s.held[p] = t; this.render(); this.follow(p, e);
    }));
    const itemsBox = panel.querySelector('.sr-items');
    itemsBox.addEventListener('click', (e) => { if (s.held[p] && e.target === itemsBox) { s.held[p] = null; this.render(); } });
    for (const it of book.items) {
      if (it.sorted) continue;
      const fx = s.fx[it.id] && s.fx[it.id].until > now ? s.fx[it.id] : null;
      const asColor = fx && fx.tool === 'pipette' && fx.yes && now - fx.at > 0.45 ? 'purple' : null;
      const d = el('div', `sr-item ${fx ? `use-${fx.tool} ${fx.yes ? 'yes' : 'no'}` : ''}`, srItemSvg(it, 46, asColor) + (fx ? this.fxArt(fx) : '') + `<span class="nm">${srItemName(it)}</span>` + (this.opts.answers ? `<span class="ans">${it.bin}</span>` : ''));
      d.style.left = `${it.x}%`; d.style.top = `${it.y}%`;
      if (fx) d.style.setProperty('--fx-age', `${-(now - fx.at)}s`);
      d.dataset.id = it.id;
      this.dragify(d, it, p, panel);
      itemsBox.appendChild(d);
    }
    for (const ping of s.pings) {
      const it = book.items[ping.id];
      if (it.sorted) continue;
      const ring = el('div', 'sr-ping');
      ring.style.left = `${it.x}%`; ring.style.top = `${it.y}%`;
      ring.style.borderColor = PLAYERS[ping.p].color;
      itemsBox.appendChild(ring);
    }
    const binsBox = panel.querySelector('.sr-bins');
    for (const b of myBins) {
      const count = book.items.filter((i) => i.sorted && i.bin === b.label).length;
      const d = el('div', 'sr-bin', `<div class="lid">${SR.schemes[p].text(b.label).replace(/^the /, '').toUpperCase()}</div><div class="crate">${'<i></i>'.repeat(Math.min(count, 8))}</div>`);
      d.dataset.bin = b.label;
      binsBox.appendChild(d);
    }
    if (held) this.follow(p);
    return panel;
  },
  // The tool in your hand: its full art follows the pointer, tilted.
  follow(p, e) {
    let h = document.querySelector('.sr-hand');
    const held = this.state.held[p];
    if (!held) { if (h) h.remove(); return; }
    if (!h) { h = el('div', 'sr-hand'); document.body.appendChild(h); }
    h.innerHTML = pixelSvg(SR_TOOL_ART[held], SR_ART_PAL, 112);
    if (e) { h.style.left = `${e.clientX}px`; h.style.top = `${e.clientY}px`; }
    if (!this.onHand) {
      this.onHand = (ev) => { const hh = document.querySelector('.sr-hand'); if (hh) { hh.style.left = `${ev.clientX}px`; hh.style.top = `${ev.clientY}px`; } };
      this.onEsc = (ev) => { if (ev.key === 'Escape') { this.state.held = this.state.held.map(() => null); this.render(); } };
      window.addEventListener('pointermove', this.onHand); window.addEventListener('keydown', this.onEsc);
    }
  },
  // What a tool shows on an item, drawn instead of only a word (Wyatt, Dec 25). The word stays, small.
  fxArt(fx) {
    const tag = `<span class="fx">${fx.yes ? SR_TOOLS[fx.tool].tagYes : SR_TOOLS[fx.tool].tagNo}</span>`;
    const tool = `<span class="fx-tool">${pixelSvg(SR_TOOL_ART[fx.tool], SR_ART_PAL, 56)}</span>`;
    if (fx.tool === 'glass') return tool + (fx.yes ? `<span class="fx-bugs">${[0, 1, 2, 3, 4, 5].map((k) => `<i style="--k:${k}"></i>`).join('')}</span>` : '<span class="fx-clean"><i></i><i></i></span>') + tag;
    if (fx.tool === 'pipette') return tool + `<span class="fx-drop"><i></i></span>${fx.yes ? '<span class="fx-ripple"></span>' : '<span class="fx-runoff"><i></i></span>'}` + tag;
    if (fx.tool === 'lamp') return tool + `<span class="fx-beam"></span>${fx.yes ? '<span class="fx-rays"></span>' : ''}` + tag;
    return `<span class="fx-scale">${pixelSvg(SR_TOOL_ART.scale, SR_ART_PAL, 56)}</span>${fx.yes ? '<span class="fx-thud"><i></i><i></i></span>' : '<span class="fx-float"><i></i><i></i></span>'}` + tag;
  },
  dragify(node, it, p, panel) {
    node.addEventListener('pointerdown', (e) => {
      if (this.state.done) return;
      e.preventDefault();
      const sx = e.clientX, sy = e.clientY;
      let ghost = null;
      const move = (ev) => {
        if (this.state.held[p]) return;
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) {
          ghost = node.cloneNode(true);
          ghost.classList.add('ghost');
          document.body.appendChild(ghost);
          node.style.opacity = 0.25;
        }
        if (ghost) {
          ghost.style.left = `${ev.clientX}px`; ghost.style.top = `${ev.clientY}px`;
          const over = document.elementFromPoint(ev.clientX, ev.clientY);
          panel.querySelectorAll('.sr-bin').forEach((b) => b.classList.toggle('hover', b.contains(over)));
        }
      };
      const up = (ev) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        if (!ghost) { if (this.state.held[p]) this.useTool(p, this.state.held[p], it); else this.ping(it.id, p); return; }
        ghost.remove();
        node.style.opacity = '';
        panel.querySelectorAll('.sr-bin').forEach((b) => b.classList.remove('hover'));
        const over = document.elementFromPoint(ev.clientX, ev.clientY);
        const bin = over && over.closest('.sr-bin');
        if (bin && panel.contains(bin)) { this.drop(it, bin.dataset.bin, p); return; }
        // Anywhere else on the table: the item moves there, on every screen (Wyatt, Dec 25).
        const box = panel.querySelector('.sr-items').getBoundingClientRect();
        if (ev.clientX > box.left && ev.clientX < box.right && ev.clientY > box.top && ev.clientY < box.bottom) {
          it.x = Math.max(4, Math.min(96, ((ev.clientX - box.left) / box.width) * 100));
          it.y = Math.max(7, Math.min(90, ((ev.clientY - box.top) / box.height) * 100));
          this.render();
        }
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });
  },
  useTool(p, tool, it) {
    const s = this.state;
    const now = performance.now() / 1000;
    if ((s.cool[p][tool] || 0) > now) return;
    s.cool[p][tool] = now + SR.toolCooldown;
    s.fx[it.id] = { tool, yes: !!it[SR_TOOLS[tool].prop], until: now + SR.toolShow, at: now, by: p };
    s.held[p] = null;
    this.render();
    // Redraw through the effect (the pipette's color comes in after its drop lands), then once it's over.
    [480, 1000].forEach((ms) => setTimeout(() => { if (this.state === s) this.render(); }, ms));
    setTimeout(() => { if (this.state === s) this.render(); }, SR.toolShow * 1000 + 30);
  },
  ping(id, p) {
    const s = this.state;
    s.pings = s.pings.filter((x) => x.id !== id).concat([{ id, p }]);
    this.render();
    setTimeout(() => { s.pings = s.pings.filter((x) => !(x.id === id && x.p === p)); if (this.state === s) this.render(); }, 2200);
  },
  drop(it, label, p) {
    const s = this.state;
    if (s.done) return;
    if (it.bin === label) {
      it.sorted = true;
      this.render();
      if (s.book.items.every((i) => i.sorted)) this.end(true, 'ALL SORTED!');
    } else {
      s.strikes++;
      if (!s.T.strikes) s.left = Math.max(0, s.left - 5);
      this.render();
      this.root.querySelectorAll(`.sr-bin[data-bin="${label}"]`).forEach((b) => b.classList.add('wrong'));
      this.toast(`Not in ${label}: ${srItemName(it)} went back to the table`);
      if (s.T.strikes && s.strikes >= s.T.strikes) this.end(false, 'TOO MANY MISTAKES');
    }
  },
  toast(text) {
    const t = el('div', 'toast', text);
    this.root.appendChild(t);
    setTimeout(() => t.remove(), 2400);
  },
  end(win, title) {
    const s = this.state;
    s.done = true;
    clearInterval(this.timer);
    this.hud();
    const ov = this.root.querySelector('.g-overlay');
    const who = (l) => `<span class="who" style="color:${PLAYERS[l.owner].color}">${PLAYERS[l.owner].name}</span>`;
    const rows = s.book.items.map((it) => `<tr class="${it.sorted ? 'ok' : ''}"><td>${srItemSvg(it, 26)}</td><td>${srItemName(it)}${s.book.tools.inPlay.length ? `<div class="tl">${s.book.tools.inPlay.map((t) => (it[SR_TOOLS[t].prop] ? SR_TOOLS[t].tagYes : SR_TOOLS[t].tagNo).toLowerCase()).join(' · ')}</div>` : ''}</td><td>${it.chain.map((l) => `${l.text} ${who(l)}`).join(' <span class="arr">&rarr;</span> ')}</td><td class="bin">${it.bin} <span style="color:${PLAYERS[s.book.binOwner[it.bin]].color}">(${PLAYERS[s.book.binOwner[it.bin]].name})</span></td></tr>`).join('');
    ov.innerHTML = `<div class="g-card"><div class="eu big ${win ? 'win' : 'lose'}">${title}</div>
      <p>${win ? `Sorted with ${Math.ceil(s.left)} s to spare.` : 'Here is where everything goes, and the notes that say so.'}</p>
      <table class="sr-answers">${rows}</table>
      <div class="row"><button class="btn" data-act="again">PLAY AGAIN</button><button class="btn" data-act="newt">NEW TABLE</button></div></div>`;
    ov.classList.remove('hidden');
    ov.querySelector('[data-act=again]').onclick = () => this.start();
    ov.querySelector('[data-act=newt]').onclick = () => this.start(true);
  },
  unmount() { clearInterval(this.timer); const h = document.querySelector('.sr-hand'); if (h) h.remove(); },
};
