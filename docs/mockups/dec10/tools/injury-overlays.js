// Overlays for the trail-screen mock-ups (59 §2, §3, §15). Injected after the trail loads.
window.__mock = (kind) => {
  const A = '/HITWO/assets/';
  const root = document.createElement('div');
  root.id = 'mock';
  const css = document.createElement('style');
  css.textContent = `
  #mock{position:fixed;inset:0;pointer-events:none;z-index:99999;font-family:var(--font-pixel)}
  .vig{position:absolute;inset:0;box-shadow:inset 0 0 220px 70px rgba(214,48,36,.55),inset 0 0 0 6px rgba(214,48,36,.8)}
  .vig.dark{box-shadow:inset 0 0 260px 120px rgba(120,10,10,.75),inset 0 0 0 6px rgba(160,20,20,.9);background:rgba(40,0,0,.18)}
  .ban{position:absolute;left:50%;top:120px;transform:translateX(-50%) rotate(-1deg);display:flex;gap:22px;align-items:center;background:#f4ecd9;border:5px solid #c8423a;box-shadow:0 10px 0 #7a1f18,0 22px 40px rgba(0,0,0,.45);padding:20px 26px 20px 22px;border-radius:6px}
  .por{position:relative;width:132px;height:132px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 7px #c8423a,0 0 0 11px #2a2420;flex:none;background:#e9dfc8}
  .por img{width:100%;height:100%;object-fit:cover}
  .por svg{position:absolute;inset:0}
  .grey img{filter:grayscale(1) brightness(.7)}
  .zz{position:absolute;right:-6px;top:-10px;font-family:var(--font-callout);font-size:40px;color:#2a2420}
  .txt small{display:block;color:#c8423a;letter-spacing:.14em;font-size:15px}
  .txt b{display:block;white-space:nowrap;font-family:var(--font-slab);font-weight:normal;color:#2a2420;font-size:52px;line-height:1.05;margin:2px 0 10px}
  .cause{display:flex;align-items:center;gap:12px;background:#2a2420;color:#f4ecd9;padding:8px 14px 8px 8px;border-radius:6px;letter-spacing:.1em;font-size:16px}
  .cause img{width:54px;height:72px;object-fit:cover;border-radius:3px;border:2px solid #f4ecd9;transform:rotate(-6deg)}
  .cause .ico{width:54px;height:54px;border-radius:50%;background:#e5624a;display:flex;align-items:center;justify-content:center}
  .marks{display:flex;gap:8px;margin-left:12px;flex:none;flex-direction:column;align-items:center}
  .marks div{display:flex;gap:6px}
  .marks i{width:34px;height:34px;border:3px solid #2a2420;border-radius:4px;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:26px;color:#fff;background:#f4ecd9}
  .marks i[data-on]{background:#e5624a}
  .marks i[data-new]{background:#e5624a;box-shadow:0 0 0 4px #e9b44c;transform:scale(1.15) rotate(-6deg)}
  .marks span{font-size:12px;letter-spacing:.12em;color:#6a5844}
  .strip{position:absolute;left:50%;top:92px;transform:translateX(-50%);display:flex;align-items:center;gap:14px;background:#f4ecd9;border:4px solid #c8423a;box-shadow:0 6px 0 #7a1f18,0 14px 24px rgba(0,0,0,.35);padding:8px 22px 8px 8px;border-radius:40px}
  .strip + .strip{top:178px}
  .badge{width:54px;height:54px;border-radius:50%;background:#c8423a;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 3px #7a1f18;transform:rotate(-8deg) scale(1.08)}
  .badge.dark{background:#5a1a14}
  .strip b{display:block;font-family:var(--font-slab);font-weight:normal;color:#2a2420;font-size:27px;line-height:1.05;white-space:nowrap}
  .strip small{display:block;color:#c8423a;letter-spacing:.12em;font-size:13px;margin-top:3px;white-space:nowrap}
  .vig.soft{box-shadow:inset 0 0 150px 40px rgba(214,48,36,.45),inset 0 0 0 5px rgba(214,48,36,.75)}
  /* the party's injuries (Black Diamond) */
  .pin{position:absolute;left:908px;top:16px;display:flex;align-items:center;gap:10px;background:#1f1f24;border:3px solid #2a2420;box-shadow:0 4px 0 rgba(0,0,0,.4);padding:8px 14px 8px 12px;border-radius:6px;color:#f4ecd9}
  .pin small{font-size:12px;letter-spacing:.14em;line-height:1.15;color:#e9b44c}
  .slot{position:relative;width:42px;height:42px;border-radius:6px;background:#34343c;box-shadow:inset 0 3px 6px rgba(0,0,0,.55),inset 0 0 0 2px #55555f;display:flex;align-items:center;justify-content:center}
  .slot[data-on]{background:#c8423a;box-shadow:inset 0 0 0 2px #7a1f18}
  .slot svg{width:28px;height:28px}
  .slot[data-new]{background:#e5624a;box-shadow:0 0 0 4px #e9b44c, inset 0 0 0 2px #7a1f18;transform:scale(1.18)}
  .chip{position:absolute;width:44px;height:44px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 3px #e5624a,0 0 0 5px #2a2420;}
  .chip img{width:100%;height:100%;object-fit:cover}
  .trail{position:absolute;height:4px;background:repeating-linear-gradient(90deg,#e5624a 0 10px,transparent 10px 18px);transform-origin:0 50%}
  .note{position:absolute;left:1086px;top:84px;background:#e9b44c;color:#2a2420;font-size:13px;letter-spacing:.12em;padding:5px 10px;border:2px solid #2a2420;transform:rotate(-2deg)}
  `;
  root.appendChild(css);
  const cross = '<svg viewBox="0 0 24 24"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="#fff"/></svg>';
  const crack = '<svg viewBox="0 0 132 132"><polyline points="30,8 52,40 40,58 70,76 58,98 84,128" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="bevel"/><polyline points="30,8 52,40 40,58 70,76 58,98 84,128" fill="none" stroke="#c8423a" stroke-width="2" stroke-linejoin="bevel"/></svg>';
  if (kind === 'injury2') {
    root.insertAdjacentHTML('beforeend', `<div class="vig soft"></div>
    <div class="strip"><div class="badge"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#f4ecd9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4l5-1 3 3-1 4-5 1-3-3z"/><path d="M2 20h20M8 17h8"/></svg></div><div><b>Wyatt is hurt</b><small>FALLING ROCKS · 2 OF 3</small></div></div>`);
  } else if (kind === 'passout2') {
    root.insertAdjacentHTML('beforeend', `<div class="vig dark"></div>
    <div class="strip"><div class="badge dark"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#f4ecd9" stroke-width="2.4" stroke-linecap="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg></div><div><b>Mom passed out</b><small>APPETITE HIT 0 · LEFT BEHIND IN 2 NIGHTS</small></div></div>`);
  } else if (kind === 'many2') {
    root.insertAdjacentHTML('beforeend', `<div class="vig soft"></div>
    <div class="strip"><div class="badge"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#f4ecd9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/></svg></div><div><b>Wyatt is hurt</b><small>THE BEARS · 2 OF 3</small></div></div>
    <div class="strip"><div class="badge"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#f4ecd9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/></svg></div><div><b>Mom is hurt</b><small>THE BEARS · 1 OF 3</small></div></div>`);
  } else if (kind === 'injury') {
    root.insertAdjacentHTML('beforeend', `<div class="vig"></div>
    <div class="ban"><div class="por"><img src="${A}portraits/wyatt.png">${crack}</div>
      <div class="txt"><small>INJURED</small><b>Wyatt is hurt!</b>
        <div class="cause"><img src="${A}posters/falling-rocks.webp"><span>FROM FALLING ROCKS</span></div></div>
      <div class="marks"><div><i data-on>✕</i><i data-new>✕</i><i></i></div><span>2 OF 3</span></div></div>`);
  } else if (kind === 'passout') {
    root.insertAdjacentHTML('beforeend', `<div class="vig dark"></div>
    <div class="ban"><div class="por grey"><img src="${A}portraits/mom.png">${crack}</div>
      <div class="txt"><small>PASSED OUT</small><b>Mom passed out</b>
        <div class="cause"><span class="ico"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg></span><span>APPETITE HIT 0</span></div></div>
      <div class="marks"><div><i data-on>✕</i><i data-on>✕</i><i data-new>✕</i></div><span>3 OF 3</span></div></div>`);
  } else if (kind === 'party') {
    root.insertAdjacentHTML('beforeend', `
    <div class="pin"><small>PARTY<br>INJURIES</small>
      <div class="slot" data-on>${cross}</div><div class="slot" data-new>${cross}</div><div class="slot"></div></div>
    <div class="trail" style="left:182px;top:308px;width:870px;transform:rotate(-13.97deg)"></div>
    <div class="chip" style="left:1030px;top:72px"><img src="${A}portraits/wyatt.png"></div>
    <div class="note">WYATT HURT · 1 SLOT LEFT</div>`);
  }
  document.body.appendChild(root);
};
