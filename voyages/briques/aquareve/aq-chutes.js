'use strict';
// aq-chutes.js — trois chutes de papier : second moteur, un même geste sur trois papiers.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : aq-atelier.js
// ============================================================================
//  7. TROIS CHUTES DE PAPIER (second moteur, sans toucher au tableau)
// ============================================================================
const cc = $('chutes-canvas');
let ch = null, chPid = null;
function chBandGeom(eng, j, lx, ly){
  const m = chutes.margin;
  return { x: ((j + m) / 3 + lx * (1 - 2 * m) / 3) * eng.simW, y: ly * eng.simH };
}
function chEmit(eng, x0, y0, x1, y1, dx, dy, radius, press, arc, seed, waterLoad, pigLoad){
  const load = ZERO12.slice(); load[chutes.color] = 1;
  for(let j = 0; j < 3; j++){
    const m = chutes.margin;
    const a = chBandGeom(eng, j, x0, y0), b = chBandGeom(eng, j, x1, y1);
    eng.enqueue({ mode: 0, kind: 0, x0: a.x, y0: a.y, x1: b.x, y1: b.y, dx, dy, radius, press, arc, waterLoad, pigLoad, waterT: 0.62, pigT: 0.72, load, seed, at: 0 });
  }
}
cc.addEventListener('pointerdown', e => {
  if(!chutes.open || !chutes.engine || !chutes.engine.simW) return;
  e.preventDefault(); e.stopPropagation(); sound.unlock();
  try { cc.setPointerCapture(e.pointerId); } catch(_){}
  const eng = chutes.engine, uv = eng.screenToUV(e.clientX, e.clientY);
  const band = clamp(Math.floor(uv.u * 3), 0, 2), m = chutes.margin;
  const lx = clamp((uv.u - band / 3 - m / 3) / ((1 - 2 * m) / 3), 0, 1), ly = clamp(uv.v, 0.015, 0.985);
  chPid = e.pointerId;
  const bandW = (1 - 2 * m) / 3 * eng.simW;
  ch = { band, lx, ly, fromX: lx, fromY: ly, t: (e.timeStamp || performance.now()) / 1000, arc: 0, seed: Math.random() * 90 + 1, press: 0.6 };
  const radius = bandW * (0.050 + 0.10 * state.size) * (0.35 + 0.65 * 0.6);
  chEmit(eng, lx, ly, lx, ly, 1, 0, radius, 0.6, 0, ch.seed, chutes.water / 100, chutes.pig / 100);
});
cc.addEventListener('pointermove', e => {
  if(!ch || e.pointerId !== chPid || !chutes.engine || !chutes.engine.simW) return;
  const eng = chutes.engine, uv = eng.screenToUV(e.clientX, e.clientY), m = chutes.margin;
  const lx = clamp((uv.u - ch.band / 3 - m / 3) / ((1 - 2 * m) / 3), 0, 1), ly = clamp(uv.v, 0.015, 0.985);
  const longD = Math.max(eng.simW, eng.simH), bandW = (1 - 2 * m) / 3 * eng.simW;
  const dx = lx - ch.fromX, dy = (ly - ch.fromY) * (eng.simH / eng.simW) * 3; // même unité grossière pour la direction
  const lenN = Math.hypot(dx, dy); if(lenN < 0.002) return;
  const nowS = (e.timeStamp || performance.now()) / 1000, dt = Math.max(nowS - ch.t, 0.008);
  const speed = clamp(lenN / dt * 0.8, 0, 1.5);
  const velPress = clamp(1 - Math.pow(Math.min(speed, 1.5) * 0.75, 0.85), 0.15, 1);
  ch.press += (velPress - ch.press) * (1 - Math.exp(-dt * 16));
  const n = clamp(Math.ceil(lenN / 0.008), 1, 8);
  const r0 = bandW * (0.050 + 0.10 * state.size);
  const radius = Math.max(1.6, r0 * (0.30 + 0.70 * ch.press));
  for(let i = 0; i < n; i++){
    const ax = ch.fromX + dx * i / n, ay = ch.fromY + (ly - ch.fromY) * i / n;
    const bx = ch.fromX + dx * (i + 1) / n, by = ch.fromY + (ly - ch.fromY) * (i + 1) / n;
    chEmit(eng, ax, ay, bx, by, 1, 0, radius, ch.press, ch.arc, ch.seed, chutes.water / 100 * (1 - 0.15 * i / n), chutes.pig / 100 * (1 - 0.15 * i / n));
    ch.arc += bandW * Math.abs(dx) / n + 1;
  }
  ch.fromX = lx; ch.fromY = ly; ch.t = nowS;
  sound.brush(true, clamp(speed, 0, 1), chutes.water / 100, 0);
});
function chUp(e){
  if(!ch || e.pointerId !== chPid) return;
  try { cc.releasePointerCapture(e.pointerId); } catch(_){}
  ch = null; chPid = null; sound.brush(false, 0, 1, 0);
}
cc.addEventListener('pointerup', chUp); cc.addEventListener('pointercancel', chUp);
