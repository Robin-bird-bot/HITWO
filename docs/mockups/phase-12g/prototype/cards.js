const G = D.glyphs;
const gl = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ART = { finn: 482, wyatt: 482, pearl: 482, ellie: 483, scarlet: 483, grandpaWink: 483, mom: 484, duke: 484, grandpaSherman: 484, gdog: 485, cody: 485, brutus: 485 };
const ART_Y = { 482: '100%', 483: '100%', 484: '75%', 485: '100%' };
const SHAPE = { passive: 'diamond', grant: 'diamond', usable: 'circle', toggle: 'square' };
const MOR_COL = { extrovert: '#D9642E', introvert: '#3D5A80', ambivert: '#7A5AA6', foody: '#C08A2A', energetic: '#4E9A5F', wanderlust: '#2F8F9D', homebody: '#8A6A3E' };
const STAR = 'M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0z';
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const dark = (c) => mix(c, '#1E1A2A', 0.42);
const lum = (c) => { const [r, g, b] = hex(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** White words on a class color, or dark ones on a light color. */
const ink = (c) => (lum(c) > 0.42 ? '#2B2520' : '#FFFFFF');
const light = (c) => mix(c, '#F7F1E3', 0.55);
const rule = (m) => `+1: ${D.morale[m].up}. −1: ${D.morale[m].down}.`;
const HH = (h) => (D.households.find((x) => x.id === h.hh[0]) || { name: 'Woods' }).name.toUpperCase();
function readout(h, pi, si) {
  const p = h.paths[pi], s = p.steps[si];
  const kind = s.kind === 'usable' ? `Use${s.uses ? ` · ${s.uses}` : ''}` : s.kind === 'toggle' ? 'On or off' : 'Always on';
  return `<b>${s.name}</b><span class="meta">${p.name} Path · Tier ${['I', 'II', 'III'][si]} · ${kind}</span>` +
    s.levels.map((l, i) => { let t = l.text; if (!(i === 0 && si === 0)) for (const c of l.changed) t = t.replace(c, `<u>${c}</u>`); return `<div class="lv" style="--rc:${dark(p.color)}">${s.levels.length > 1 ? `<s>LEVEL ${i + 1}</s>` : ''}${t}</div>`; }).join('');
}
function card(h, pick = null, opts = {}) {
  const el = document.createElement('div');
  el.className = 'card';
  const cs = h.paths.map((p) => p.color);
  const art = ART[h.id] || 482;
  el.style.cssText = `--c1:${cs[0]};--c2:${cs[1]};--c3:${cs[2]};--d1:${dark(cs[0])};--d2:${dark(cs[1])};--d3:${dark(cs[2])};--l1:${light(cs[0])};--l2:${light(cs[1])};--l3:${light(cs[2])};--art:url('img/art-${art}.webp');--ay:${ART_Y[art]};--mc:${MOR_COL[h.morale]}`;
  const M = D.morale[h.morale];
  el.innerHTML = `<div class="tilt"><div class="flip">
    <div class="face f"><div class="paper"><div class="eng"><div class="scene"></div><div class="lines"></div>
      <div class="hdr">HIKE IN THE WOODS</div>
      <div class="win"><div class="wart"></div><div class="wfade"></div><img src="img/${h.img}.webp" alt=""></div>
      <div class="sp" title="${h.family[0].toUpperCase() + h.family.slice(1)}"><i style="--fm:url('img/family/${h.family}.png')"></i></div>
      <div class="band"><b style="font-size:${h.name.length > 13 ? 15 : h.name.length > 9 ? 18 : 21}px">${h.name}</b></div>
      <div class="sub">“${h.title}”</div>
      <div class="tabs">${h.paths.map((p, i) => `<button type="button" class="tab" data-i="${i}" style="--pc:${p.color}"><span class="ic">${gl(G.cls[p.cls])}</span><b>${p.name}</b><span>${p.steps[0].name}</span></button>`).join('')}</div>
      <div class="morw"><span class="mor" tabindex="0"><b>${M.name}</b>
        <span class="tip"><em>${M.name} morale</em><span class="up"><b>+1</b>${M.up}</span><span class="dn"><b>−1</b>${M.down}</span></span></span></div>
      <div class="ft">TRAIL POST · NO. ${String(h.no).padStart(2, '0')}</div>
      <div class="glint"></div></div><div class="mark">${HH(h)}<br>DEC 1<br>2026</div></div><div class="edge"></div></div>
    <div class="face b"><div class="gum"><h3>${h.name.toUpperCase()} · SHEET</h3>
      <div class="mr"><span class="mor sm"><b>${M.name}</b></span>${rule(h.morale)}</div>
      <div class="sheet">${h.paths.map((p, pi) => `<div class="prow" style="--pc:${p.color}"><span class="pb"><i>${gl(G.cls[p.cls])}</i><b>${p.name}</b></span>${p.steps.map((st, si) => `<div class="mini" data-p="${pi}" data-s="${si}"><span class="bd ${SHAPE[st.kind]}">${gl(G.cls[p.cls])}</span><span class="nm">${st.name}</span></div>`).join('')}</div>`).join('')}</div>
      <div class="read"><i style="opacity:.6">Click a stamp to read it.</i></div></div><div class="glint"></div><div class="edge"></div></div>
  </div></div><div class="spark"><svg viewBox="0 0 24 24"><path d="${STAR}"/></svg></div>`;
  const set = (i) => {
    el._pick = i;
    el.classList.toggle('drift', i === null);
    el.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', +t.dataset.i === i));
    if (i !== null) { el.style.setProperty('--sc', h.paths[i].color); el.style.setProperty('--scd', dark(h.paths[i].color)); }
  };
  el.querySelectorAll('.tab').forEach((t) => (t.onclick = () => { if (!el._moved) set(el._pick === +t.dataset.i ? null : +t.dataset.i); }));
  const read = (m) => {
    el.querySelectorAll('.mini').forEach((x) => x.classList.toggle('sel', x === m));
    const r = el.querySelector('.read'), c = h.paths[+m.dataset.p].color;
    r.classList.add('on'); r.style.setProperty('--rbg', c); r.style.setProperty('--rdk', dark(c));
    r.innerHTML = readout(h, +m.dataset.p, +m.dataset.s);
  };
  el.querySelectorAll('.mini').forEach((m) => (m.onclick = () => { if (!el._moved) read(m); }));
  set(pick);
  shine(el);
  if (opts.back) { el.classList.add('back-up'); const m = el.querySelector(`.mini[data-p="${opts.back[0]}"][data-s="${opts.back[1]}"]`); read(m); }
  if (opts.phase !== undefined) { el.querySelectorAll('.eng, .win').forEach((e) => { e.style.animation = 'none'; e.style.backgroundPosition = `${opts.phase}% 50%`; }); }
  if (opts.tip) el.classList.add('tip-on');
  if (opts.glint) {
    const g = opts.glint; const st = el.style;
    st.setProperty('--gx', g.gx + '%'); st.setProperty('--go', 1); st.setProperty('--rx', g.rx + 'deg'); st.setProperty('--ry', g.ry + 'deg'); st.setProperty('--ts', g.ts || 1.04);
    st.setProperty('--px', g.px + '%'); st.setProperty('--py', g.py + '%');
    if (g.spark) { st.setProperty('--sx', g.spark[0] + '%'); st.setProperty('--sy', g.spark[1] + '%'); const s = el.querySelector('.spark'); s.style.opacity = 1; s.style.transform = 'scale(1) rotate(30deg)'; }
    el.querySelector('.tilt').style.transition = 'none';
    if (g.lift) el.classList.add('dragging');
  }
  return el;
}
/* The glint. Hovering: the card leans toward the pointer and the shine follows it.
   Dragging: the card lifts and follows the pointer, leans into the motion, and the shine slides across as it moves. */
function shine(el) {
  const st = el.style, spark = el.querySelector('.spark');
  let drag = null, last = 0, gx = 50, raf = 0;
  const pop = (x, y) => { const now = performance.now(); if (now - last < 650) return; last = now; st.setProperty('--sx', x + '%'); st.setProperty('--sy', y + '%'); spark.classList.remove('pop'); void spark.offsetWidth; spark.classList.add('pop'); };
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      const vx = e.clientX - drag.lx, vy = e.clientY - drag.ly; drag.lx = e.clientX; drag.ly = e.clientY;
      st.setProperty('--tx', dx + 'px'); st.setProperty('--ty', dy + 'px');
      st.setProperty('--ry', Math.max(-16, Math.min(16, vx * 1.1)) + 'deg'); st.setProperty('--rx', Math.max(-12, Math.min(12, -vy * .9)) + 'deg');
      gx = ((gx + vx * .55 + vy * .25) % 160 + 160) % 160; const at = gx - 30;
      st.setProperty('--gx', at + '%'); st.setProperty('--go', Math.min(1, .45 + (Math.abs(vx) + Math.abs(vy)) / 22));
      if (Math.abs(vx) + Math.abs(vy) > 9 && at > 10 && at < 90) pop(at + 6, 12 + Math.random() * 18);
      clearTimeout(raf); raf = setTimeout(() => { st.setProperty('--rx', '0deg'); st.setProperty('--ry', '0deg'); st.setProperty('--go', .45); }, 90);
      return;
    }
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    st.setProperty('--ry', ((px - .5) * 12) + 'deg'); st.setProperty('--rx', ((.5 - py) * 10) + 'deg');
    st.setProperty('--px', px * 100 + '%'); st.setProperty('--py', py * 100 + '%');
    st.setProperty('--gx', (px * 110 - 5) + '%'); st.setProperty('--go', .8);
    if (Math.abs(px - (el._lpx ?? px)) > .05) pop(px * 100, 10 + py * 25); el._lpx = px;
  });
  el.addEventListener('pointerleave', () => { if (drag) return; ['--rx', '--ry'].forEach((k) => st.setProperty(k, '0deg')); st.setProperty('--go', 0); });
  /* A press only becomes a drag once the pointer moves, so a plain click still picks a tree or reads a stamp. */
  let press = null;
  el.addEventListener('pointerdown', (e) => { if (e.button === 0) press = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  const startDrag = (e) => {
    el._moved = true;
    drag = { x: press.x, y: press.y, lx: e.clientX, ly: e.clientY };
    try { el.setPointerCapture(press.id); } catch (_) { /* fine */ }
    el.classList.add('dragging'); st.setProperty('--ts', 1.05); st.setProperty('--go', .6);
    sweep(); setTimeout(() => pop(70, 14), 380);
  };
  el.addEventListener('pointermove', (e) => { if (press && !drag && (e.buttons & 1) && Math.abs(e.clientX - press.x) + Math.abs(e.clientY - press.y) > 6) startDrag(e); }, true);
  const sweep = () => { el.classList.remove('sweep'); void el.offsetWidth; el.classList.add('sweep'); };
  el.addEventListener('animationend', (e) => { if (e.animationName === 'sweep') el.classList.remove('sweep'); });
  const end = () => {
    press = null;
    if (!drag) return; drag = null; el.classList.remove('dragging'); sweep();
    ['--tx', '--ty'].forEach((k) => st.setProperty(k, '0px')); ['--rx', '--ry'].forEach((k) => st.setProperty(k, '0deg')); st.setProperty('--ts', 1); st.setProperty('--go', 0);
    setTimeout(() => (el._moved = false), 0);
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  window.addEventListener('pointerup', () => { if (!drag) press = null; });
}
