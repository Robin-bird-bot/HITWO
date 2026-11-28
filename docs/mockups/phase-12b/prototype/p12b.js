/* Phase 12b (November 28): lanterns at night, the next-step button, the station sign with a
   clock wipe, the station's radio and jukebox, and the TrailMate hum. */
{
const X = window.HX, X2 = window.HX2;
const {$, $$, wait, play, toast, stage, sp, ic} = X;

/* ── sound loops (the prototype plays mp3 files) ── */
function loop(file, vol) {
  const a = new Audio(file); a.loop = true; a.volume = vol;
  return {a, on() { if (X.soundOn()) a.play().catch(() => {}); }, off() { a.pause(); }};
}

/* ── night: darkness away from the campers, a lantern on each ── */
const LANTERN = `<svg viewBox="0 0 20 28"><path d="M6 4a4 4 0 0 1 8 0" fill="none" stroke="#2b1d10" stroke-width="2"/><rect x="4" y="4" width="12" height="3" rx="1" fill="#3a2a18"/><path d="M5 7h10l-1 15H6z" fill="#ffd27a" stroke="#2b1d10" stroke-width="1.6"/><path d="M10 11c2 2.5 2 5 0 7-2-2-2-4.5 0-7z" fill="#fff6d6"/><rect x="3.5" y="22" width="13" height="3.5" rx="1" fill="#3a2a18"/></svg>`;
let raf = 0, lightsOn = false;
function lightSpots() {
  const s = stage.getBoundingClientRect(), k = X.S;
  return $$('.tok').map(t => { const r = t.getBoundingClientRect(); return {x:(r.left - s.left) / k + r.width / k / 2, y:(r.top - s.top) / k + r.height / k / 2}; });
}
function drawDark(t) {
  const c = $('#dark'), x = c.getContext('2d'), spots = lightSpots();
  x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 1440, 900);
  x.fillStyle = 'rgba(7,11,28,.8)'; x.fillRect(0, 0, 1440, 900);
  // the camp: one warm fire between the hikers, plus a lantern pool around each
  const cx = spots.reduce((s, p) => s + p.x, 0) / (spots.length || 1), cy = spots.reduce((s, p) => s + p.y, 0) / (spots.length || 1);
  const pools = [{x:cx, y:cy, r:190 + Math.sin(t / 170) * 6 + Math.sin(t / 53) * 3}, ...spots.map((p, i) => ({x:p.x + 14, y:p.y + 8, r:112 + Math.sin(t / 210 + i * 2) * 4}))];
  x.globalCompositeOperation = 'destination-out';
  for (const p of pools) { const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.45, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }
  x.globalCompositeOperation = 'lighter';
  for (const p of pools) { const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * .9); g.addColorStop(0, 'rgba(255,170,80,.26)'); g.addColorStop(1, 'rgba(255,140,50,0)'); x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }
  $('#lanterns').innerHTML = spots.map(p => `<span style="position:absolute;left:${p.x + 12}px;top:${p.y - 2}px">${LANTERN}</span>`).join('');
}
function lights(on) {
  lightsOn = on; cancelAnimationFrame(raf);
  if (!on) { $('#lanterns').innerHTML = ''; return; }
  let last = 0;
  const f = t => { if (!lightsOn) return; if (t - last > 80) { drawDark(t); last = t; } raf = requestAnimationFrame(f); };
  raf = requestAnimationFrame(f);
}

/* ── everyone has acted: a big button to move on ── */
const NEXT = [['sun', 'ON TO THE AFTERNOON'], ['moon', 'MAKE CAMP FOR THE NIGHT'], ['sunrise', 'START DAY 4']];
let phase = 0;
function allActed() {
  if (X.screen !== 'main') X.setScreen('main');
  X.closeWheel(true);
  X.H.forEach(h => h.acted = true); X.renderTokens(); X.renderParty(); X.updateEnd && X.updateEnd();
  phase = Math.max(0, $$('.phase span').findIndex(s => s.classList.contains('on')));
  const [i, t] = NEXT[phase];
  const b = $('#nextday');
  b.innerHTML = `${ic(i) || ''}<span class="t"><small>EVERYONE HAS ACTED</small><b>${t}</b></span><span class="arr">→</span>`;
  setTimeout(() => { b.classList.add('on'); play('ui.allActed'); }, 350);
  b.onclick = () => {
    play('ui.endPhase'); b.classList.remove('on');
    phase = (phase + 1) % 3; [0, 1, 2].forEach(k => $('#ph' + k).classList.toggle('on', k === phase));
    X.H.forEach(h => h.acted = false); X.renderTokens(); X.renderParty(); X.updateEnd && X.updateEnd();
    toast('There’s also a setting to move on by itself once everyone has acted.');
  };
}

/* ── checking in: the station's sign drops in, then a clock wipe (or a fade) into the station ── */
const SIGN = (name, sub) => `<svg width="760" height="620" viewBox="0 -150 760 620">
  <path d="M190 -150 V150 M570 -150 V150" stroke="#c9b48a" stroke-width="6" stroke-dasharray="10 6"/>
  <rect x="20" y="150" width="720" height="210" rx="18" fill="#6b4422" stroke="#1e1008" stroke-width="8"/>
  ${[0, 1, 2, 3].map(k => `<path d="M28 ${200 + k * 45} H732" stroke="#4a2c13" stroke-opacity=".45" stroke-width="2"/>`).join('')}
  <rect x="44" y="172" width="672" height="166" rx="10" fill="none" stroke="#e8d3a2" stroke-opacity=".55" stroke-width="3"/>
  ${[[52, 182], [708, 182], [52, 328], [708, 328]].map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="7" fill="#c99a3a" stroke="#1e1008" stroke-width="2.5"/>`).join('')}
  <text x="380" y="215" text-anchor="middle" font-family="EditUndo" font-size="18" letter-spacing="4" fill="#e8d3a2">${sub}</text>
  <text x="380" y="284" text-anchor="middle" font-family="Alfa Slab One" font-size="36" textLength="620" lengthAdjust="spacingAndGlyphs" fill="#f6ebcf" stroke="#1e1008" stroke-width="1.5">${name}</text>
  <path d="M250 312 H510" stroke="#e8d3a2" stroke-opacity=".5" stroke-width="3"/>
  <circle cx="190" cy="150" r="9" fill="#3a2a18"/><circle cx="570" cy="150" r="9" fill="#3a2a18"/></svg>`;
const RADIO = `<svg width="104" height="74" viewBox="0 0 104 74"><path d="M6 70V30Q6 4 52 4t46 26v40z" fill="#8c5a30" stroke="#2e1909" stroke-width="3"/><path d="M14 66V32q0-20 38-20t38 20v34z" fill="#6b3f1f"/><path d="M20 62V36q0-15 32-15t32 15v26z" fill="#e8d6ae" stroke="#2e1909" stroke-width="2"/>${[26, 34, 42, 50, 58, 66, 74, 82].map(x => `<path d="M${x} ${x < 30 || x > 78 ? 40 : 26}V60" stroke="#b49a6c" stroke-width="2"/>`).join('')}<rect class="dial" x="30" y="44" width="44" height="10" rx="5" fill="#3b2a1a" stroke="#2e1909" stroke-width="2"/><circle cx="20" cy="66" r="0"/><circle cx="18" cy="60" r="5" fill="#c99a3a" stroke="#2e1909" stroke-width="2"/><circle cx="86" cy="60" r="5" fill="#c99a3a" stroke="#2e1909" stroke-width="2"/></svg>`;
const JUKE = `<svg width="96" height="140" viewBox="0 0 96 140"><path d="M6 136V52Q6 4 48 4t42 48v84z" fill="#7a2f22" stroke="#2e1909" stroke-width="3"/><path d="M14 132V54q0-40 34-40t34 40v78z" fill="#3a1d14"/>
  ${[['#E2683C', 18], ['#E9B44C', 30], ['#9466C4', 66], ['#4A8FD4', 78]].map(([c, x], k) => `<rect class="tube" style="--d:${k * .25}s" x="${x - 3}" y="${k % 3 ? 40 : 46}" width="6" height="${k % 3 ? 86 : 80}" rx="3" fill="${c}"/>`).join('')}
  <path d="M30 60q0-26 18-26t18 26v8H30z" fill="#e8d6ae" stroke="#2e1909" stroke-width="2"/><circle cx="48" cy="58" r="9" fill="#1b1b1b"/><circle cx="48" cy="58" r="2.5" fill="#E9B44C"/>
  <rect x="30" y="74" width="36" height="22" rx="3" fill="#c9c3b5" stroke="#2e1909" stroke-width="2"/>${[0, 1, 2, 3].map(k => `<rect x="34" y="${78 + k * 4.5}" width="28" height="2" fill="#7d776a"/>`).join('')}
  <rect x="30" y="102" width="36" height="26" rx="3" fill="#2a1610" stroke="#2e1909" stroke-width="2"/>${[0, 1, 2, 3, 4].map(k => `<path d="M33 ${106 + k * 4.5}h30" stroke="#5a3a2a" stroke-width="2"/>`).join('')}</svg>`;
let radio = null, music = null, radioOn = true, jukeOn = true;
function stationHTML() {
  return `<button class="obj ${radioOn ? 'on' : ''}" id="radio" style="left:106px;top:110px" aria-label="Radio">${RADIO}<span class="waves"><i style="width:14px;height:14px;left:0;top:10px"></i><i style="width:24px;height:24px;left:4px;top:2px;animation-delay:.45s"></i><i style="width:34px;height:34px;left:8px;top:-6px;animation-delay:.9s"></i></span><span class="lbl2">RADIO · CLICK</span></button>
    <button class="obj ${jukeOn ? 'on' : ''}" id="juke" style="left:846px;top:220px" aria-label="Jukebox">${JUKE}<span class="notes"><b style="--nx:-16px">♪</b><b style="left:22px;--nx:14px;animation-delay:.8s">♫</b><b style="left:40px;--nx:22px;animation-delay:1.6s">♪</b></span><span class="lbl2">JUKEBOX · CLICK</span></button>`;
}
function paintObjs() {
  $('#radio').classList.toggle('on', radioOn); $('#juke').classList.toggle('on', jukeOn);
  $('#radio .dial').setAttribute('fill', radioOn ? '#ffcf6a' : '#3b2a1a');
  $$('#juke .tube').forEach(t => { t.style.opacity = jukeOn ? '' : .35; t.style.animation = jukeOn ? `tube 1.2s ease-in-out ${t.style.getPropertyValue('--d')} infinite alternate` : 'none'; });
}
async function checkIn(kind) {
  leaveStation();
  const tok = $('.tok'), r = tok ? sp(tok) : {x:690, y:452, w:0, h:0};
  await X2.irisClose(r.x + r.w / 2, r.y + r.h / 2);
  $('#iris').classList.remove('on');
  const S = $('#signcard'); S.innerHTML = `<div class="hang">${SIGN('FANCY FINN’S FASHION FRANCHISE', 'RANGER STATION · CHECKPOINT I')}</div><div class="dust"></div>`; S.classList.add('on');
  $('.hang', S).classList.add('drop'); setTimeout(() => { play('trans.sign'); $('.dust', S).classList.add('on'); }, 470);
  await wait(2300);
  const st = $('#station2'); st.innerHTML = stationHTML(); st.classList.add('on'); paintObjs();
  if (kind === 'wipe') {
    play('trans.wipe');
    await new Promise(res => { const t0 = performance.now(), f = now => { const t = Math.min(1, (now - t0) / 850), a = 360 * (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2); const m = `conic-gradient(from 0deg at 50% 50%, #000 ${a}deg, transparent ${a}deg)`; st.style.webkitMaskImage = m; st.style.maskImage = m; if (t < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    st.style.webkitMaskImage = ''; st.style.maskImage = '';
  } else { st.animate([{opacity:0}, {opacity:1}], {duration:700, easing:'ease-out'}); await wait(700); }
  S.classList.remove('on'); S.innerHTML = '';
  play('station.enter', {vol:.7});
  radio = loop('sfx/station-radio.mp3', .55); music = loop('music/andante.mp3', .4);
  if (radioOn) radio.on(); if (jukeOn) music.on();
  $('#radio').onclick = () => { radioOn = !radioOn; play(radioOn ? 'station.radioOn' : 'station.radioOff'); radioOn ? radio.on() : radio.off(); paintObjs(); };
  $('#juke').onclick = () => { jukeOn = !jukeOn; play(jukeOn ? 'station.jukeboxOn' : 'station.jukeboxOff'); if (jukeOn) setTimeout(() => jukeOn && music.on(), 900); else music.off(); paintObjs(); };
  const tb = document.createElement('div'); tb.id = 'talkbox'; st.appendChild(tb);
  const vb = document.createElement('div'); vb.id = 'voicebar'; vb.innerHTML = '<span>HEAR A RANGER:</span>' + Object.keys(VOICES).map(k => `<button data-v="${k}">${VOICES[k].name}</button>`).join(''); st.appendChild(vb);
  $$('button', vb).forEach(b => b.onclick = () => { play('ui.click'); say(b.dataset.v); });
  setTimeout(() => say('finn'), 500);
  toast('The ranger types out their line with a voice blip (click the bubble to skip). Try other rangers on the bar at the bottom. Click the radio or the jukebox to turn them off and on. Esc goes back.');
}
function leaveStation() {
  typing++;
  radio && radio.off(); music && music.off(); radio = music = null;
  const st = $('#station2'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  const S = $('#signcard'); if (S) { S.classList.remove('on'); S.innerHTML = ''; }
}

/* ── rangers talk with a typewriter and a voice blip (Undertale style) ── */
const VOICES = {
  finn: {name:'FINN', ms:32, line:'YOU CAME TO MY SHOP?! *WIGGLE WIGGLE* PETS FIRST, THEN SHOPPING!'},
  bear: {name:'HOOMHEN BEAN', ms:36, rate:.95, line:'Be careful out there, fellow hoomhens. Lotta bears around. Big ones. Not me, though.'},
  wink: {name:'SLEEPY WINK', ms:62, line:'Oh... hello... welcome to the... Pillow Fort... zzz... sorry. What were we... buying?'},
  rocco: {name:'ROCCO', ms:24, line:'Psst. Hey. You buyin\'? Everything\'s fresh. From the trash. Fresh trash!'},
  business: {name:'THE BUSINESSMAN', ms:30, line:'Welcome. Your business is important to us. Please hold.'},
  sckhunk: {name:'DR. SCKHUNK', ms:34, line:'Say ahh. Hmm. Yes. You need bandages. And a bath. Mostly a bath.'},
  ellie: {name:'CHEF BEAR ELLIE', ms:34, line:'Hungry? Of course you are! Sit, sit! I\'ll make you something warm!'},
};
let typing = 0;
async function say(v) {
  const id = ++typing, V = VOICES[v], box = $('#talkbox');
  box.innerHTML = `<b class="who">${V.name}</b><p class="line"></p><div class="opts"><span>WHAT'S SELLING?</span><span>WHAT'S AHEAD?</span><span>JUST LOOKING</span></div>`;
  const line = $('.line', box), opts = $('.opts', box); let skip = false, n = 0;
  box.onclick = () => { skip = true; };
  for (const ch of V.line) {
    if (id !== typing) return;
    line.textContent += ch;
    if (skip) continue;
    if (/[a-z0-9]/i.test(ch) && n++ % 2 === 0) play('talk.' + v, {vol:.9, rate:(V.rate || 1) * (0.96 + Math.random() * .08)});
    await wait(/[.!?…]/.test(ch) ? V.ms + 170 : ch === ',' ? V.ms + 90 : V.ms);
  }
  line.textContent = V.line; opts.classList.add('on');
}

/* ── the TrailMate hum under the loading screens ── */
let humL = null;
function hum(on) { if (on) { humL = humL || loop('sfx/ui-tmHum.mp3', .5); humL.on(); } else if (humL) humL.off(); }

const style = document.createElement('style');
style.textContent = '@keyframes tube{from{filter:brightness(.8)}to{filter:brightness(1.5) drop-shadow(0 0 4px #fff3c4)}}';
document.head.appendChild(style);
function freezeWipe(deg) { const st = $('#station2'); st.innerHTML = stationHTML(); st.classList.add('on'); paintObjs(); const m = `conic-gradient(from 0deg at 50% 50%, #000 ${deg}deg, transparent ${deg}deg)`; st.style.webkitMaskImage = m; st.style.maskImage = m; const S = $('#signcard'); S.innerHTML = `<div class="hang">${SIGN('FANCY FINN’S FASHION FRANCHISE', 'RANGER STATION · CHECKPOINT I')}</div>`; S.classList.add('on'); }
window.P12B = {lights, allActed, checkIn, leaveStation, hum, freezeWipe};
}
