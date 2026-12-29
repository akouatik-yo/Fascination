'use strict';
// aq-gestes.js — gestes sur la feuille (pointeurs, trait, navigation à deux doigts, clavier).
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : aq-etudes.js
// ============================================================================
//  6. GESTES SUR LA FEUILLE
// ============================================================================
const pointers = new Map();
let mode = 'idle', pid = null, swallowPid = null, deferT = null, deferOrigin = null;
let cur = null, nav = { dist: 0, mid: null }, panPt = null;
const fx = new OneEuro(2.0, 0.02, 1.0), fy = new OneEuro(2.0, 0.02, 1.0);
function liftPx(type){ return state.offsetOn && type === 'touch' && !document.documentElement.classList.contains('mt-manette') ? 42 : 0; }
function brushRadiusCells(kind, press){
  const r = (7 + 22 * state.size) * cellRef();
  if(kind === 1) return r * 0.80 * (0.16 + 0.84 * press);
  if(kind === 2) return r * 0.50 * (0.55 + 0.45 * press);
  if(kind === 3) return r * (0.25 + 0.75 * press);
  return r * 1.05 * (0.24 + 0.76 * press);
}
function absorbRadius(tool){ const r = (7 + 22 * state.size) * cellRef(); if(tool === 'blot') return r * 2.5; if(tool === 'finger') return r * 1.7; return r * 0.95; }
function pipetteRadius(){ return (5 + 13 * state.size) * cellRef() * (0.65 + 0.52 * state.water); }
function absorbCmd(x0, y0, x1, y1, radius, absorb, at, press){
  return { mode: 2, x0, y0, x1, y1, radius, press: press ?? 0.8, arc: 0, absorb, load: ZERO12, waterLoad: 0, pigLoad: 0, at: at || 0 };
}
function startStroke(id, p){ touched=true;if(rainbow&&state.tool==='brush'&&state.pigId>=0){state.loadVec=hueLoad(0,Math.floor(Math.random()*9));state.loadStrength=1;state.pigId=0;}
  const lift = liftPx(p.type);
  const uv = engine.screenToUV(p.x, p.y - lift);
  const xC = uv.u * engine.simW, yC = uv.v * engine.simH;
  if(false) noteUserWet(uv.u, uv.v, Math.max(4, brushRadiusCells(state.kind, 0.6)) / engine.simW, 0.55);
  engine.wake(); engine.pushUndo();
  state.hasPainted = true; state.opened = true;
  const tool = state.tool;
  seanceDebutGeste(tool);
  if(OUTILS_NEUFS.includes(tool)){
    cur = { pid: id, tool, neuf: true, absorb: true, pip: false, usePig: false, prevX: xC, prevY: yC, dist: 0, isTouch: p.type === 'touch', seed: 0.7 + Math.random() * 97.1, arc: 0, rLast: 6 };
    document.body.classList.add('painting'); sound.unlock();
    outilNeuf(cur, xC, yC, xC, yC, true); state.prep = false; refreshUI(); return;
  }
  const absorb = tool === 'thirsty' || tool === 'finger' || tool === 'blot' || (tool === 'brush' && state.pigId < 0 && state.water < 0.22);
  const pip = tool === 'pipette';
  const anyPig = state.loadVec.some(x => x > 0.001);
  const usePig = pip ? (state.pigId >= 0 && anyPig) : (tool === 'brush' && !absorb && state.pigId >= 0);
  const hasPen = p.type === 'pen' && p.pressure > 0 && p.pressure !== 0.5;
  const seed = 0.7 + Math.random() * 97.1;
  const tSec = (p.t || performance.now()) / 1000;
  cur = {
    pid: id, tool, kind: state.kind, absorb, pip, usePig, seed, hasPen, undoPushed: true,
    arc: 0, dist: 0, isTouch: p.type === 'touch', prevX: xC, prevY: yC, prevT: tSec, press: hasPen ? clamp(p.pressure, 0.08, 1) : 0.55,
    dirX: 1, dirY: 0, dirtAmt: tool === 'brush' && usePig ? state.dirtAmt : 0, dirtBase: state.dirt.slice(),
    loadVec: state.loadVec.slice(), waterStart: state.water, pigLoad0: usePig ? state.pig * (0.06 + 0.94 * state.loadStrength) : 0,
    pigFac: 1, waterFac: 1, rLast: 6
  };
  fx.reset(); fy.reset(); fx.f(xC, tSec); fy.f(yC, tSec);
  document.body.classList.add('painting');
  sound.unlock();
  const loadV = usePig ? combineLoad(cur.loadVec, cur.dirtBase, cur.dirtAmt) : ZERO12.slice();
  if(pip){
    engine.enqueue({ mode: 1, x0: xC, y0: yC, radius: pipetteRadius(), waterLoad: state.water, pigLoad: cur.pigLoad0, load: loadV, seed: cur.seed, at: 0 });
    sound.drop(state.water); vibrate(8);
  } else if(absorb){
    const rA = absorbRadius(tool);
    if(tool === 'blot'){ engine.enqueue(absorbCmd(xC, yC, xC, yC, rA, 0.55, 0)); engine.enqueue(absorbCmd(xC, yC, xC, yC, rA, 0.45, 0)); }
    else engine.enqueue(absorbCmd(xC, yC, xC, yC, rA, tool === 'finger' ? 0.05 : 0.035, 0));
  } else {
    const r0 = brushRadiusCells(cur.kind, cur.press);
    cur.rLast = r0;
    engine.enqueue({ mode: 0, kind: cur.kind, x0: xC, y0: yC, x1: xC, y1: yC, dx: 1, dy: 0, radius: r0, press: cur.press, arc: 0, waterLoad: state.water, pigLoad: cur.pigLoad0, waterT: 0.62, pigT: 0.72, load: loadV, seed: cur.seed, at: 0 });
  }
  state.prep = false;
  refreshUI();
}
function advanceStroke(x, y, tMs, pressure){
  if(!cur) return;
  const uv = engine.screenToUV(x, y - (cur.isTouch ? liftPx('touch') : 0));
  const xT = uv.u * engine.simW, yT = uv.v * engine.simH;
  if(cur.neuf){ const d = Math.hypot(xT - cur.prevX, yT - cur.prevY); if(d < outilPas(cur.tool)) return; outilNeuf(cur, cur.prevX, cur.prevY, xT, yT, false); cur.prevX = xT; cur.prevY = yT; return; }
  const tSec = tMs / 1000;
  let dt = tSec - cur.prevT; if(dt < 0.004) dt = 0.008;
  let cx=fx.f(xT,tSec),cy=fy.f(yT,tSec);
  if(cur.isTouch){const trace=cur.trace??=[[cur.prevX,cur.prevY,.5]];trace.push([xT,yT,pressure||.5]);if(trace.length>8)trace.shift();const tail=pfStrokePoints(trace,{size:5,streamline:.26}).at(-1).point;cx=.42*cx+.58*tail[0];cy=.42*cy+.58*tail[1]}
  let dx = cx - cur.prevX, dy = cy - cur.prevY; let len = Math.hypot(dx, dy);
  if(len < 0.06) return;
  const longD = Math.max(engine.simW, engine.simH);
  const speedNorm = clamp((len / dt) / (longD * 1.08), 0, 1.7);
  const velPress = clamp(1 - Math.pow(Math.min(speedNorm, 1.7) * 0.72, 0.85), 0.12, 1);
  const target = window.AQ_PRESSION > 0.12 ? window.AQ_PRESSION : cur.hasPen ? 0.72 * clamp(pressure || 0.5, 0.05, 1) + 0.28 * velPress : velPress;
  cur.press += (target - cur.press) * (1 - Math.exp(-dt * 16));
  const nl = len || 1; cur.dirX += (dx / nl - cur.dirX) * 0.4; cur.dirY += (dy / nl - cur.dirY) * 0.4;
  const dl = Math.hypot(cur.dirX, cur.dirY) || 1; cur.dirX /= dl; cur.dirY /= dl;
  const r = cur.absorb ? absorbRadius(cur.tool) : brushRadiusCells(cur.kind, cur.press);
  cur.rLast = r;
  const n = clamp(Math.ceil(len / Math.max(r * 0.55, 2.0)), 1, 8);
  const ax = cur.prevX, ay = cur.prevY;
  for(let i = 0; i < n; i++){
    const x0 = ax + dx * (i / n), y0 = ay + dy * (i / n), x1 = ax + dx * ((i + 1) / n), y1 = ay + dy * ((i + 1) / n);
    const segLen = len / n;
    if(cur.absorb){
      const tool = cur.tool;
      const baseA = tool === 'blot' ? 0.10 : tool === 'finger' ? 0.055 : 0.036;
      const a = baseA * clamp(0.5 + 0.8 * (segLen / (r * 1.6)), 0.35, 1.25);
      engine.enqueue({ mode: 2, x0, y0, x1, y1, radius: r, press: 0.8, arc: 0, absorb: a, load: ZERO12, waterLoad: 0, pigLoad: 0, at: 0 });
    } else {
      cur.pigFac *= Math.exp(-segLen / (longD * 1.9));
      cur.waterFac *= Math.exp(-segLen / (longD * 3.2));
      cur.dirtAmt *= Math.exp(-segLen / (longD * 0.16));
      const loadV = cur.usePig ? combineLoad(cur.loadVec, cur.dirtBase, cur.dirtAmt) : ZERO12.slice();
      engine.enqueue({
        mode: 0, kind: cur.kind, x0, y0, x1, y1, dx: cur.dirX, dy: cur.dirY, radius: Math.max(1.5, r), press: cur.press,
        arc: cur.arc, waterLoad: clamp(state.water * cur.waterFac, 0, 1), pigLoad: cur.pigLoad0 * cur.pigFac, waterT: 0.62, pigT: 0.72, load: loadV, seed: cur.seed, at: 0
      });
    }
    cur.arc += segLen;
  }
  cur.prevX = cx; cur.prevY = cy; cur.prevT = tSec;
  if(false) noteUserWet(cx / engine.simW, cy / engine.simH, Math.max(4, r) / engine.simW, 0.4);
  sound.brush(true, clamp(speedNorm, 0, 1), cur.absorb ? 0.2 : (cur.usePig ? state.water : 1), cur.absorb ? 3 : cur.kind);
}
function finishStroke(cancel){
  if(!cur) return;
  const c = cur; cur = null;
  seanceFinGeste(cancel);
  document.body.classList.remove('painting');
  sound.brush(false, 0, 1, 0);
  if(cancel){
    engine.queue=engine.queue.filter(c=>c.auto); engine.undo();
  } else if(!c.absorb && !c.pip && c.kind === 2 && c.tool === 'brush'){
    let x = c.prevX, y = c.prevY;
    const L = Math.hypot(c.dirX, c.dirY) || 1, dx = c.dirX / L, dy = c.dirY / L, r0 = Math.max(1.6, c.rLast);
    for(let i = 1; i <= 6; i++){
      const step = r0 * 0.55 * (1 - i / 8) + 0.4;
      const nx = x + dx * step, ny = y + dy * step;
      const loadV = c.usePig ? combineLoad(c.loadVec, c.dirtBase, c.dirtAmt) : ZERO12.slice();
      engine.enqueue({ mode: 0, kind: 2, x0: x, y0: y, x1: nx, y1: ny, dx, dy, radius: Math.max(1.3, r0 * (1 - i / 8)), press: 0.2, arc: c.arc, waterLoad: clamp(state.water * c.waterFac * 0.9, 0, 1), pigLoad: c.pigLoad0 * c.pigFac * 0.8, waterT: 0.62, pigT: 0.72, load: loadV, seed: c.seed, at: 0 });
      x = nx; y = ny; c.arc += step;
    }
  }
  if(!cancel && !c.absorb && !c.pip){
    state.dirtAmt = clamp(c.usePig ? c.dirtAmt * 0.45 : state.dirtAmt * 0.7, 0, 0.5);
  }
  engine.wake(); refreshTools();if(!cancel)onGesture(c);
}
function startNav(){
  clearTimeout(deferT); mode = 'nav'; pid = null;
  if(cur){ engine.queue=engine.queue.filter(c=>c.auto); finishStroke(true); }
  const arr = [...pointers.values()].slice(0, 2);
  if(arr.length >= 2) nav = { dist: Math.hypot(arr[1].x - arr[0].x, arr[1].y - arr[0].y) || 1, mid: { x: (arr[0].x + arr[1].x) / 2, y: (arr[0].y + arr[1].y) / 2 } };
  sound.brush(false, 0, 1, 0); refreshTools();
}

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  sound.unlock();
  if(CARNET.compare.active){ toast('Comparaison en cours : quitte-la pour reprendre le pinceau.', null, 1800); return; }
  if(Psy.active && Psy.show && !Psy.paused){
    Psy.paused = true;
    psyStatus('<b>Spectacle en pause</b> · l’eau continue · tu as le pinceau');
  }
  if(Psy.active){Psy.dirty=true;grandTour=false;}if(state.hidden)unveil();
  const now = e.timeStamp || performance.now();
  if(swallowPid !== null){
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now, type: e.pointerType });
    try { canvas.setPointerCapture(e.pointerId); } catch(_){}
    return;
  }
  if(CARNET.active && state.study){
    CARNET.contemplation=false;if(state.study.active&&!state.study.paused){pausePainter(true);cStatus('À toi de peindre')}
  } else if(state.study && state.study.active){
    interruptStudy();
    swallowPid = e.pointerId;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now, type: e.pointerType });
    try { canvas.setPointerCapture(e.pointerId); } catch(_){}
    toast('Étude conservée. Touche à nouveau la feuille pour peindre.', null, 2400);
    return;
  } else if(CARNET.active)takeHand();else if(state.study){ interruptStudy(); }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now, type: e.pointerType, pressure: e.pressure });
  try { canvas.setPointerCapture(e.pointerId); } catch(_){}
  if(e.pointerType === 'mouse' && (e.button === 1 || e.button === 2)){ mode = 'pan'; panPt = { x: e.clientX, y: e.clientY }; return; }
  if(e.pointerType === 'mouse' && e.button !== 0) return;
  if(pointers.size >= 2){ startNav(); return; }
  if(mode === 'navwait') return;
  if(e.pointerType === 'touch'){
    mode = 'defer'; pid = e.pointerId;
    deferOrigin = { x: e.clientX, y: e.clientY, t: now, type: 'touch', pressure: e.pressure || 0.5 };
    clearTimeout(deferT);
    deferT = setTimeout(() => {
      if(mode === 'defer' && pointers.size === 1 && pointers.has(pid)){
        mode = 'paint'; const o = deferOrigin; startStroke(pid, o);
      }
    }, 45);
  } else {
    mode = 'paint';
    startStroke(e.pointerId, { x: e.clientX, y: e.clientY, t: now, type: e.pointerType, pressure: e.pressure });
  }
});
canvas.addEventListener('pointermove', e => {
  const now = e.timeStamp || performance.now();
  const p = pointers.get(e.pointerId);
  if(swallowPid === e.pointerId){ if(p){ p.x = e.clientX; p.y = e.clientY; p.t = now; } return; }
  if(mode === 'pan' && panPt){
    const dx = (e.clientX - panPt.x) * engine.dpr, dy = -(e.clientY - panPt.y) * engine.dpr;
    engine.panX -= dx / (engine.sheetPxW * engine.zoom); engine.panY -= dy / (engine.sheetPxH * engine.zoom);
    engine.clampView(); panPt = { x: e.clientX, y: e.clientY }; engine.wake(); return;
  }
  if(p){ p.x = e.clientX; p.y = e.clientY; p.t = now; }
  if(mode === 'nav' && pointers.size >= 2){
    const arr = [...pointers.values()].slice(0, 2);
    const dist = Math.hypot(arr[1].x - arr[0].x, arr[1].y - arr[0].y) || 1;
    const mid = { x: (arr[0].x + arr[1].x) / 2, y: (arr[0].y + arr[1].y) / 2 };
    if(nav.mid){
      const anchor = engine.screenToUV(nav.mid.x, nav.mid.y);
      const nz = clamp(engine.zoom * dist / nav.dist, 0.94, 7);
      engine.zoom = nz;
      engine.panX = anchor.u - 0.5 - (anchor.gx - 0.5 * engine.resW) / (engine.sheetPxW * nz);
      engine.panY = anchor.v - 0.5 - (anchor.gy - 0.5 * engine.resH) / (engine.sheetPxH * nz);
      engine.clampView();
    }
    nav = { dist, mid }; engine.wake(); return;
  }
  if(mode === 'defer' && e.pointerId === pid && deferOrigin){
    if(Math.hypot(e.clientX - deferOrigin.x, e.clientY - deferOrigin.y) > 10){
      clearTimeout(deferT); mode = 'paint';
      startStroke(pid, deferOrigin);
      advanceStroke(e.clientX, e.clientY, now, e.pressure);
    }
    return;
  }
  if(mode === 'paint' && cur && e.pointerId === cur.pid){
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if(list && list.length > 1){
      for(const ce of list) advanceStroke(ce.clientX, ce.clientY, ce.timeStamp || now, ce.pressure);
    } else advanceStroke(e.clientX, e.clientY, now, e.pressure);
  }
});
function onUp(e, cancel){
  try { canvas.releasePointerCapture(e.pointerId); } catch(_){}
  if(swallowPid === e.pointerId){
    pointers.delete(e.pointerId); swallowPid = null;
    mode = pointers.size === 0 ? 'idle' : 'navwait';
    return;
  }
  pointers.delete(e.pointerId);
  if(mode === 'pan'){ if(pointers.size === 0){ mode = 'idle'; panPt = null; } return; }
  if(mode === 'nav'){
    if(pointers.size === 0){ mode = 'idle'; } else { mode = 'navwait'; }
    nav = { dist: 0, mid: null }; return;
  }
  if(mode === 'navwait'){ if(pointers.size === 0) mode = 'idle'; return; }
  if(mode === 'defer' && e.pointerId === pid){
    clearTimeout(deferT);
    if(!cancel && deferOrigin && pointers.size === 0){ mode = 'paint'; startStroke(pid, deferOrigin); finishStroke(false); }
    mode = 'idle'; return;
  }
  if(mode === 'paint' && cur && e.pointerId === cur.pid){
    finishStroke(!!cancel);
    mode = pointers.size ? 'navwait' : 'idle';
  }
}
canvas.addEventListener('pointerup', e => onUp(e, false));
canvas.addEventListener('pointercancel', e => onUp(e, true));
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if(CARNET.compare.active) return;
  const anchor = engine.screenToUV(e.clientX, e.clientY);
  const nz = clamp(engine.zoom * Math.exp(-e.deltaY * 0.0014), 0.94, 7);
  const r = canvas.getBoundingClientRect();
  const gx = (e.clientX - r.left) * engine.dpr, gy = (r.bottom - e.clientY) * engine.dpr;
  engine.zoom = nz;
  engine.panX = anchor.u - 0.5 - (gx - 0.5 * engine.resW) / (engine.sheetPxW * nz);
  engine.panY = anchor.v - 0.5 - (gy - 0.5 * engine.resH) / (engine.sheetPxH * nz);
  engine.clampView(); engine.wake();
}, { passive: false });

// clavier
window.addEventListener('keydown', e => {
  if(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if(psyRegieActif()) return; // la régie de Prisme a la main sur le clavier
  if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'){ e.preventDefault(); $('btn-undo').click(); return; }
  if($('guide').open||$('confirmPage').open||!$('c-cover').classList.contains('closed'))return;const k = e.key.toLowerCase();
  if(e.code === 'Space'){ e.preventDefault(); if(!e.repeat){ state.paused = !state.paused; refreshTools(); } return; }
  if(k >= '1' && k <= '9'){ state.tool = state.tool === 'pipette' ? 'pipette' : 'brush'; selectPig(Number(k) - 1); return; }
  if(k === '0'){ state.tool = state.tool === 'pipette' ? 'pipette' : 'brush'; selectPig(9); return; }
  if(k === '-' ){ state.tool = state.tool === 'pipette' ? 'pipette' : 'brush'; selectPig(10); return; }
  if(k === '=' || k === '+'){ state.tool = state.tool === 'pipette' ? 'pipette' : 'brush'; selectPig(11); return; }
  if(k === 'e'){ state.tool = state.tool === 'pipette' ? 'pipette' : 'brush'; selectWater(); return; }
  if(k === 'b'){ state.kind = 0; setTool('brush'); return; }
  if(k === 'l'){ state.kind = 1; setTool('brush'); return; }
  if(k === 'f'){ state.kind = 2; setTool('brush'); return; }
  if(k === 's'){ state.kind = 3; setTool('brush'); return; }
  if(k === 'p'){ setTool('pipette'); return; }
  if(k === 'd'){ $('btn-dry').click(); return; }
  if(k === 'r'){ interruptForTilt(); flatTilt(); return; }
  if(k === 'h'){ if(state.hidden){ state.hidden = false; document.body.classList.remove('hide-ui'); } else { state.hidden = true; document.body.classList.add('hide-ui'); closeMenus(); } return; }
  if(k === 'escape'){fold();closeMenus();closeNotes();$('c-panel').classList.remove('show');$('psy-close').click()}
});

// ---------- les outils neufs : sel, vaporisateur, gomme de réserve, éponge ----------
// L'interface est ici ; la matière est dans le moteur (aq-moteur.js) quand il la fournit : engine.sel, engine.vaporiser,
// engine.gomme / engine.frotterGomme. À défaut, le vaporisateur et l'éponge passent par les commandes existantes
// (gouttes d'eau claire, absorption large) et le sel par de petites absorptions ponctuelles.
const OUTILS_NEUFS = ['salt', 'spray', 'gum', 'sponge'];
function outilPas(tool){ const r = (7 + 22 * state.size) * cellRef(); return tool === 'spray' ? r * 0.9 : tool === 'salt' ? r * 1.4 : tool === 'sponge' ? r * 0.8 : Math.max(1.5, r * 0.25); }
function moteurOutil(noms){ for(const n of noms) if(engine && typeof engine[n] === 'function') return engine[n].bind(engine); return null; }
function outilNeuf(c, x0, y0, x1, y1, debut){
  const r = (7 + 22 * state.size) * cellRef(), rnd = () => Math.random();
  engine.wake();
  if(c.tool === 'salt'){
    const sel = moteurOutil(['sel', 'salt']), n = debut ? 7 : 4;
    for(let i = 0; i < n; i++){
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r * 1.1, x = x1 + Math.cos(a) * d, y = y1 + Math.sin(a) * d;
      if(sel){ const o = { rayon: (0.8 + rnd() * 1.4) * cellRef(), graine: c.seed + i, force: 0.5 + 0.5 * state.pig }; sel(x, y, o); if(seance.geste) seanceNoter({ sel: 1, x, y, ...o }); }
      else engine.enqueue(absorbCmd(x, y, x, y, (0.9 + rnd() * 1.2) * cellRef(), 0.03, 0, 0.6));
    }
    sound.salt(); vibrate(4);
  } else if(c.tool === 'spray'){
    const vap = moteurOutil(['vaporiser', 'spray']), R = r * (1.2 + state.water * 0.8);
    if(vap) vap(x1, y1, { rayon: R, eau: state.water, graine: c.seed + c.arc });
    else for(let i = 0; i < 16; i++){
      const a = rnd() * 6.283, d = Math.pow(rnd(), 0.7) * R;
      engine.enqueue({ mode: 1, x0: x1 + Math.cos(a) * d, y0: y1 + Math.sin(a) * d, radius: (0.6 + rnd() * 1.6) * cellRef(), waterLoad: 0.35 + 0.4 * state.water, pigLoad: 0, load: ZERO12.slice(), seed: c.seed + i, at: 0 });
    }
    c.arc += 1; sound.spray(); vibrate(3);
  } else if(c.tool === 'gum'){
    const gomme = moteurOutil(['gomme', 'gum']);
    if(gomme) gomme(x0, y0, x1, y1, { rayon: r * 0.55, debut });
    else if(debut) toast('La gomme de réserve arrive avec le moteur à jour.', null, 2200);
  } else if(c.tool === 'sponge'){
    const R = absorbRadius('blot') * 1.35;
    engine.enqueue(absorbCmd(x0, y0, x1, y1, R, debut ? 0.09 : 0.06, 0, 0.5));
    sound.brush(true, 0.25, 0.2, 3);
  }
}
// « Frotter la gomme » : visible dans le tiroir des outils quand la gomme est choisie
function frotterGomme(){
  const f = moteurOutil(['frotterGomme', 'rubGum']);
  if(!f){ toast('Rien à frotter pour l’instant.', null, 1600); return; }
  engine.pushUndo(); f(); engine.wake(); sound.rub(); seanceAjouter('gouttes', { type: 'frotter', nom: 'Frotter la gomme', couleur: '#b9d3df' }); vibrate(10); toast('La gomme part : le blanc du papier revient.', null, 2000);
}
