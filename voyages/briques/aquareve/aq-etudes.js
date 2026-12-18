'use strict';
// aq-etudes.js — cadrage de la feuille, étapes d'étude (trait bleu, feuilles de chêne, réserve au doigt), cycle des études.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : aq-atelier.js
// ============================================================================
//  5. GESTES, ÉTUDES, BOUCLE, DÉMARRAGE
// ============================================================================
const canvas = $('sheet');
const CYCLE = ['blue', 'leaves', 'finger'];
let capT = 0;
function captionShow(text, ms = 4200){
  const el = $('caption'); clearTimeout(capT);
  if(!text){ el.classList.remove('show'); el.textContent = ''; return; }
  el.textContent = text; el.classList.add('show');
  capT = setTimeout(() => el.classList.remove('show'), ms);
}
const paperOf = () => state.paper === 'satin' ? { rough: 0, satin: 1 } : state.paper === 'torchon' ? { rough: 1, satin: 0 } : { rough: 0, satin: 0 };
// Grille selon la qualité et l'appareil (qualiteAppareil, aq-moteur.js : tablette et téléphone → grilles légères).
function maxDimFor(){ return AQ_APPAREIL.grille(state.quality); }
function sheetOptions(){ return { maxDim: maxDimFor(), ...paperOf(), seed: 1 + Math.random() * 95 }; }
const cellRef = () => Math.max(engine.simW, engine.simH) / 640;
const ZERO12 = new Array(12).fill(0);
function combineLoad(base, dirt, amt){
  const v = new Array(12);
  for(let i = 0; i < 12; i++) v[i] = (base[i] || 0) * (1 - amt) + (dirt[i] || 0) * amt;
  let s = 0; for(let i = 0; i < 12; i++) s += v[i];
  if(s < 1e-9) return ZERO12.slice();
  return v.map(x => x / s);
}

// ---------- études ----------
function enq(eng, cmd, delayMs){ cmd.auto=true;cmd.at = eng.clock + (delayMs || 0); eng.enqueue(cmd); }

function buildLeafMask(eng){
  const aspect = eng.simW / eng.simH, A = aspect;
  const mw = 720, mh = Math.max(240, Math.round(mw / aspect));
  const data = new Uint8Array(mw * mh * 4);
  const cc = [0.12, 0.34, 0.56, 0.77, 0.93], aa = [0.075, 0.155, 0.21, 0.185, 0.11], sg = [0.055, 0.07, 0.075, 0.075, 0.06];
  const halfW = t => {
    if(t < 0) return 0.014;
    let w = 0.02;
    for(let k = 0; k < 5; k++){ const d = (t - cc[k]) / sg[k]; w += aa[k] * Math.exp(-d * d); }
    return w;
  };
  let centers, L, angles;
  if(aspect >= 1.05){ centers = [[A * 0.18, 0.5], [A * 0.5, 0.5], [A * 0.82, 0.5]]; L = 0.44; angles = [-0.10, 0.035, -0.045]; }
  else { centers = [[A * 0.5, 0.185], [A * 0.5, 0.5], [A * 0.5, 0.815]]; L = 0.26; angles = [-0.08, 0.035, 0.07]; }
  const hits = [0, 0, 0];
  for(let row = 0; row < mh; row++){
    const Y = (row + 0.5) / mh;
    for(let col = 0; col < mw; col++){
      const X = (col + 0.5) / mw * A;
      let r = 0, g = 0, b = 0, al = 128;
      for(let i = 0; i < 3; i++){
        const dx = X - centers[i][0], dy = Y - centers[i][1];
        const ang = angles[i], ux = Math.sin(ang), uy = Math.cos(ang), vx = Math.cos(ang), vy = -Math.sin(ang);
        const along = dx * ux + dy * uy, across = dx * vx + dy * vy;
        const t = along / L + 0.5;
        if(t < -0.16 || t > 1.02) continue;
        const w = halfW(t) * L;
        if(Math.abs(across) <= w){
          if(i === 0) r = 255; else if(i === 1){ g = 255; al = Math.round(clamp(0.5 + across / (2 * w), 0, 1) * 255); } else b = 255;
          hits[i]++;
        }
      }
      const o = (row * mw + col) * 4;
      data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = al;
    }
  }
  const cellArea = (eng.simW * eng.simH) / (mw * mh);
  const counts = hits.map(h => Math.max(1, h * cellArea));
  return { tex: eng.makeMaskTex(mw, mh, data), counts };
}

function createBlueStudy(eng, now0){
  const S = { id: 'blue', progress: () => S.done ? 1 : Math.min(1, S.t / 50), name: 'Le trait bleu', caption: 'Étude · Le trait bleu — la moitié droite est mouillée ; le bleu s’y invite et bifurque.', active: true, done: false, hold: 15000, t: 0, st: 0, sst: 0, cleanup: null };
  S.update = (dt, now) => {
    S.t += dt; S.sst += dt;
    if(S.st === 0){
      for(let j=0;j<7;j++)enq(eng,{mode:1,x0:eng.simW*(.56+.042*j),y0:eng.simH*(.51+(j%2?-.08:.071)),radius:eng.simH*(.035+Math.random()*.032),waterLoad:.73,pigLoad:0,load:ZERO12,seed:j+3},330+j*40);
      for(let k = 0; k < 6; k++) enq(eng, { mode: 3, rect: [0.53, 0.12, 0.95, 0.88], rectSoft: 0.022, fillW: 0.159, fillWRate: 0.48, fillPRate: 0 }, k * 70);
      // reprise des « poches d'eau » : quatre gouttes d'eau claire bien rondes attendent les langues bleues
      for(const [u, v, rn, wl, ms] of [[0.64, 0.69, 1.45, 0.94, 840], [0.76, 0.30, 1.55, 0.96, 920], [0.86, 0.60, 1.35, 0.90, 1000], [0.59, 0.31, 1.25, 0.88, 1060]])
        enq(eng, { mode: 1, x0: u * eng.simW, y0: v * eng.simH, waterLoad: wl, pigLoad: 0, radius: rn * Math.min(eng.simW, eng.simH) * 0.046, load: ZERO12, seed: ms / 100 }, ms);
      S.st = 1; S.sst = 0; return;
    }
    if(S.st === 1){
      if(S.sst < 0.62) return;
      const N = 46, rBase = Math.max(1.8, 0.026 * eng.simH);
      let arc = 0, px = 0, py = 0;
      for(let i = 1; i <= N; i++){
        const u = i / N, v = (i - 1) / N;
        const x0 = (0.095 + 0.79 * v) * eng.simW, y0 = (0.505 + 0.018 * Math.sin(v * Math.PI * 1.35) - 0.012 * v) * eng.simH;
        const x1 = (0.095 + 0.79 * u) * eng.simW, y1 = (0.505 + 0.018 * Math.sin(u * Math.PI * 1.35) - 0.012 * u) * eng.simH;
        const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
        const shape = Math.sin(Math.min(u * 1.08, 1) * Math.PI);
        const load = ZERO12.slice(); load[0] = 1;
        enq(eng, { mode: 0, kind: 0, x0, y0, x1, y1, dx: dx / len, dy: dy / len, radius: rBase * (0.52 + 0.5 * shape), press: 0.42 + 0.5 * shape, arc, waterLoad: 0.46 * (1 - 0.22 * u), pigLoad: 0.95 * (1 - 0.2 * u), waterT: 0.62, pigT: 0.72, load, seed: 3.71 }, Math.round(u * 1250));
        arc += len; px = x1; py = y1;
      }
      S.st = 2; S.sst = 0; return;
    }
    if(S.st === 2){
      // la pente des « poches d'eau » : quatre inclinaisons lentes, le front mouillé tourne, le grain reste dans les creux
      const pente = S.t < 10.5 ? null : S.t < 20 ? [0.32, -0.38] : S.t < 28.5 ? [-0.18, -0.26] : S.t < 36 ? [0.14, 0.18] : [0, 0];
      if(pente){ state.studyTiltX = pente[0]; state.studyTiltY = pente[1]; }
      if(S.t > 50){ state.studyTiltX = 0; state.studyTiltY = 0; S.active = false; S.done = true; }
    }
  };
  return aqParoles(S, AQ_PAROLES.blue);
}

function createLeavesStudy(eng, now0){
  const mk = buildLeafMask(eng); eng.setMask(mk.tex);
  const DENS = 0.55;
  const Fmix = ZERO12.slice(); Fmix[0] = DENS * 0.5; Fmix[3] = DENS * 0.5;
  const Fy = ZERO12.slice(); Fy[3] = DENS * 0.5;
  const Fb = ZERO12.slice(); Fb[0] = DENS * 0.5;
  const Fbi = ZERO12.slice(); Fbi[0] = DENS;   // pondéré par le dégradé (moitié de surface utile)
  const Fyi = ZERO12.slice(); Fyi[3] = DENS;
  const S = { id: 'leaves', name: 'Les trois feuilles', caption: 'Étude · Trois feuilles de chêne, les mêmes parts d’outremer et de jaune citron.', active: true, done: false, hold: 35000, t: 0, st: 0, sst: 0, probeAt: 0, lastProbe: null };
  S.cleanup = () => { if(mk.tex){ eng.setMask(null); eng.gl.deleteTexture(mk.tex); mk.tex = null; } };
  const block = (now, ch, part, F, fillW, wr, pr, t0, n, gap) => {
    for(let k = 0; k < n; k++) enq(eng, { mode: 4, maskCh: ch, part, fill: F, fillW, fillWRate: wr, fillPRate: pr }, (t0 + k * gap) * 1000);
  };
  S.update = (dt, now) => {
    S.t += dt; S.sst += dt;
    if(S.st === 0){
      block(now, 0, 0, Fmix, 0.072, 0.46, 0.32, 0, 6, 0.075);
      captionShow('I · Le vert est préparé dans le couvercle : parties égales d’outremer et de citron.', 4200);
      S.st = 1; S.sst = 0; return;
    }
    if(S.st === 1){ if(S.sst >= 0.55){ eng.dryMul = 10; S.st = 2; S.sst = 0; } return; }
    if(S.st === 2){
      S.probeAt += dt;
      if(S.probeAt > 0.28 || S.sst > 6.5){ S.probeAt = 0; S.lastProbe = eng.probe(); }
      const mx = S.lastProbe ? S.lastProbe.maxWS : 1;
      if(mx < 0.0028 || S.sst > 7){
        eng.dryMul = 1;
        block(now, 2, 0, Fy, 0.062, 0.46, 0.32, 0, 6, 0.075);
        captionShow('III · Un jaune citron seul ; on attend qu’il sèche complètement.', 3600);
        S.st = 3; S.sst = 0;
      }
      return;
    }
    if(S.st === 3){ if(S.sst >= 0.6){ eng.dryMul = 10; S.st = 4; S.sst = 0; } return; }
    if(S.st === 4){
      S.probeAt += dt;
      if(S.probeAt > 0.28 || S.sst > 6.5){ S.probeAt = 0; S.lastProbe = eng.probe(); }
      const mx = S.lastProbe ? S.lastProbe.maxWS : 1;
      if(mx < 0.0028 || S.sst > 7){
        eng.dryMul = 1;
        block(now, 2, 0, Fb, 0.078, 0.46, 0.32, 0, 6, 0.075);
        captionShow('III · Le glacis d’outremer passe maintenant sur le jaune sec.', 3600);
        S.st = 5; S.sst = 0;
      }
      return;
    }
    if(S.st === 5){
      if(S.sst < 0.95) return;
      block(now, 1, 0, ZERO12, 0.10, 0.5, 0, 0, 6, 0.07);
      block(now, 1, -1, Fbi, 0.082, 0.30, 0.30, 0.48, 6, 0.08);
      block(now, 1, 1, Fyi, 0.078, 0.30, 0.30, 0.98, 6, 0.08);
      captionShow('II · Sur papier mouillé, bleu et jaune se déposent séparément, puis se rencontrent.', 3800);
      S.st = 6; S.sst = 0; return;
    }
    if(S.st === 6){
      if(S.sst > 1.2){ eng.dryMul = 2.2; S.st = 7; S.sst = 0; }
      return;
    }
    if(S.st === 7){
      if(eng.queue.length === 0 && S.sst > 1.8){ eng.dryMul = 1; S.active = false; S.done = true; S.cleanup(); }
    }
  };
  return aqParoles(S, AQ_PAROLES.leaves);
}

function createFingerStudy(eng, now0){
  const F = ZERO12.slice(); F[0] = 0.5;
  const bands = [[0.06, 0.30], [0.38, 0.62], [0.70, 0.94]];
  const S = { id: 'finger', name: 'La réserve au doigt', caption: 'Étude · La réserve au doigt — le même doigt, à trois moments du séchage.', active: true, done: false, hold: 25000, t: 0, st: 0, sst: 0, probeAt: 0, lastProbe: null, a: false, b: false, c: false };
  const finger = (k, now) => {
    const [x0, x1] = bands[k], n = 14, rBase = Math.max(2.4, 0.021 * eng.simW);
    for(let i = 1; i <= n; i++){
      const a = x0 + 0.018 + (x1 - x0 - 0.036) * (i - 1) / n, b = x0 + 0.018 + (x1 - x0 - 0.036) * i / n;
      const ya = 0.5 + 0.045 * Math.sin(((i - 1) / n) * Math.PI * 1.15), yb = 0.5 + 0.045 * Math.sin((i / n) * Math.PI * 1.15);
      enq(eng, { mode: 2, x0: a * eng.simW, y0: ya * eng.simH, x1: b * eng.simW, y1: yb * eng.simH, radius: rBase * (0.88 + 0.22 * Math.sin((i / n) * Math.PI)), press: 0.8, arc: 0, absorb: 0.05 * (0.72 + 0.55 * (i / n)), load: ZERO12, waterLoad: 0, pigLoad: 0 }, Math.round((i - 1) * 30));
    }
  };
  S.update = (dt, now) => {
    S.t += dt; S.sst += dt;
    if(S.st === 0){
      for(let i = 0; i < 6; i++) for(let k = 0; k < 3; k++) enq(eng, { mode: 3, rect: [bands[k][0], 0.14, bands[k][1], 0.86], rectSoft: 0.015, fill: F, fillW: 0.075, fillWRate: 0.42, fillPRate: 0.30 }, i * 70 + k * 12);
      captionShow('La réserve au doigt : trois lavis identiques ; le doigt passera sur chacun à un moment différent.', 4600);
      S.st = 1; S.sst = 0; return;
    }
    if(S.st === 1){
      if(S.sst < 0.9) return;
      finger(0, now); S.a = true; eng.dryMul = 2.2; S.st = 2; S.sst = 0;
      captionShow('1 · Lavis brillant : le doigt ouvre une rigole qui se referme et se borde d’un liseré.', 2800);
      return;
    }
    if(S.st === 2){
      S.probeAt += dt;
      if(S.probeAt > 0.22){ S.probeAt = 0; S.lastProbe = eng.probe(); }
      const mx = S.lastProbe ? S.lastProbe.maxWS : 1;
      if(!S.b && (mx <= 0.034 || S.t > 17)){ finger(1, now); S.b = true; S.sb = S.sst; captionShow('2 · Film satiné : la trace reste nette, claire, éclairée par le bord.', 2800); }
      if(!S.c && S.b && (mx <= 0.0105 || S.t > 27)){ finger(2, now); S.c = true; S.sc = S.sst; captionShow('3 · Presque sec : le doigt ne fait presque plus rien.', 2800); }
      if(S.c && S.sst - S.sc > 1.1){ eng.dryMul = 1; S.active = false; S.done = true; }
    }
  };
  return aqParoles(S, AQ_PAROLES.finger);
}

function startNextCycle(){
  const nx = (state.cycleIdx + 1) % CYCLE.length;
  startStudy(CYCLE[nx], true);
}
function interruptStudy(keepCycle){resetScene();
  if(state.study){
    try { if(state.study.cleanup) state.study.cleanup(); } catch(e){}
    state.study = null;
  }
  state.cycle = false; state.cycleWait = 0;
  if(engine){ engine.queue = []; engine.setMask(null); engine.dryMul = state.drying ? 7.5 : 1; }
  state.studyTiltX = 0; state.studyTiltY = 0;
  captionShow('');
  CARNET.active = null; CARNET.contemplation = false;
  document.body.classList.remove('carnet-live');
  try { Ambience.stop(); } catch(e){}
  try { Psy.active = false; $('psy-panel').classList.remove('show'); psyShowStatus(false); document.body.classList.remove('psy-open'); } catch(e){}
  refreshTools(); updateDiag();
}
function startBlank(){
  
  interruptStudy();
  cClose();
  engine.initSheet(sheetOptions());
  state.prep = false;
  state.hasPainted = false; state.opened = true; state.paused = false;
  captionShow('Feuille vierge. Une goutte réveille un godet ; le bouton Préparer ouvre le couvercle.', 3800);
  refreshUI();
}
function startStudy(id, cycle, opts){
  opts = opts || {};
  if(!opts.force && CARNET.active && state.hasPainted){ cGuard(() => startStudy(id, cycle, { force:true })); return; }
  interruptStudy();
  cClose();
  engine.initSheet(sheetOptions());
  state.opened = true; state.paused = false; state.hasPainted = true;
  state.cycle = !!cycle; state.cycleIdx = Math.max(0, CYCLE.indexOf(id)); state.cycleWait = 0;
  if(state.sensorOn){ stopSensor(); state.userTiltX = 0; state.userTiltY = 0; }
  state.userTiltX = 0; state.userTiltY = 0; state.studyTiltX = 0; state.studyTiltY = 0;
  engine.dryMul = state.drying ? 7.5 : 1; engine.wake();
  state.prep = false;
  const now = performance.now();
  let st = null;
  if(id === 'blue') st = createBlueStudy(engine, now);
  else if(id === 'leaves') st = createLeavesStudy(engine, now);
  else if(id === 'finger') st = createFingerStudy(engine, now);
  state.study = st;
  if(st){
    captionShow(st.caption, 4600);
    st.update(0, now);
  }
  refreshUI();
}
function requestStudy(id){
  if(id === 'blank'){
    choose('blank');
    return;
  }
  const nm = { blue: 'Le trait bleu', leaves: 'Les trois feuilles', finger: 'La réserve au doigt' }[id] || id;
  const go = () => startStudy(id, false);
  choose(id);
}
