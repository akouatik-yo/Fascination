'use strict';
// aq-atelier.js — état, boîte à couleurs, outils, pente et capteur, notes, fichiers, papiers, chutes (ouverture).
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : aq-moteur.js, aq-pigments.js, aq-son.js
// ============================================================================
//  4. APPLICATION — état, boîte, couvercle, menus, sauvegarde
// ============================================================================
// Grilles légères (336 / 464) pour les tablettes et téléphones. qualiteAppareil() (aq-moteur.js) détecte l'appareil par ses
// capacités (un iPad récent se déclare « Macintosh » : l'ancien test du user-agent lui donnait les grilles de bureau).
const IS_MOBILE = (() => {
  if(typeof qualiteAppareil === 'function'){
    try { const q = qualiteAppareil(); if(typeof q === 'boolean') return q; if(typeof q === 'string') return !/^(haut|high|bureau|desktop)$/i.test(q);
      if(q && typeof q === 'object') return !!(q.mobile ?? q.tablette ?? q.tactile ?? (q.niveau ? !/^(haut|high)$/i.test(q.niveau) : false)); } catch(e){}
  }
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
})();
let engine = null, sound = null;
const state = {
  pigId: -1, loadName: 'Eau claire', loadVec: new Array(12).fill(0), loadStrength: 1, lastLoad: null, dirt: new Array(12).fill(0), dirtAmt: 0,
  tool: 'brush', kind: 0, water: 0.56, pig: 0.82, size: 0.46,
  panWet: new Array(12).fill(0), panCharge: new Array(12).fill(1),
  wells: [0, 1, 2].map(() => ({ v: new Array(12).fill(0), w: 0 })), activeWell: 0, prep: false, wellWater: 0,
  paused: false, drying: false, soundOn: true, offsetOn: true, lefty: false, hidden: false,
  paper: 'fin', quality: 'mid',
  userTiltX: 0, userTiltY: 0, studyTiltX: 0, studyTiltY: 0, sensorOn: false, sensorActive: false,
  fps: 60, lastProbe: null, opened: false, hasPainted: false, study: null, cycle: false, cycleWait: 0, cycleIdx: 0,
  lastSound: 0
};
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const vibrate = ms => { try { if(navigator.vibrate) navigator.vibrate(ms); } catch(e){} };
function loadNew(vec, strength, pigId, label){
  if(state.lastLoad && vecDist(vec, state.lastLoad.vec) > 0.35){
    if(state.dirtAmt < 0.02 && state.lastLoad.pigId >= 0){
      state.dirt = state.lastLoad.vec.slice(); state.dirtAmt = 0.16 * clamp(state.lastLoad.strength, 0.3, 1);
    }
  }
  state.loadVec = vec.slice(); state.loadStrength = strength; state.pigId = pigId;
  state.lastLoad = { vec: vec.slice(), strength, pigId };
  refreshUI();
}
function vecDist(a, b){ let d = 0; for(let i = 0; i < 12; i++) d += Math.abs((a[i] || 0) - (b[i] || 0)); return d; }
function unitVec(i){ const v = new Array(12).fill(0); if(i >= 0) v[i] = 1; return v; }
function selectWater(){rainbow=false;
  state.pigId = -1; state.loadName = 'Eau claire'; state.loadVec = new Array(12).fill(0); state.loadStrength = 1;
  state.dirtAmt *= 0.6; state.lastLoad = { vec: state.loadVec.slice(), strength: 1, pigId: -1 };
  refreshUI();
}
function selectPig(id){
  if(id < 0){ selectWater(); state.dirtAmt *= 0.4; refreshUI(); return; }
  const damp = state.tool === 'brush' ? (state.kind === 3 ? 0.2 : state.water) : (state.tool === 'pipette' ? 0.9 : 0.6);
  if(state.panWet[id] < 0.22){
    state.panWet[id] = clamp(state.panWet[id] + 0.10 + 0.65 * damp, 0, 1);
    if(state.panWet[id] < 0.2){
      toast('Godet sec — appui long ou pipette pour y déposer une goutte.');
      refreshUI(); return;
    }
  }
  state.panWet[id] = Math.max(0, state.panWet[id] - 0.012);
  state.panCharge[id] = Math.max(0, state.panCharge[id] - 0.010);
  const strength = clamp((0.08 + 0.92 * state.panWet[id]) * (0.35 + 0.65 * state.panCharge[id]), 0.04, 1);
  state.loadName = PIGMENTS[id].name;
  loadNew(unitVec(id), strength, id, PIGMENTS[id].name);
  sound.unlock(); sound.tick(); vibrate(6);
  if(state.panCharge[id] < 0.08) toast(PIGMENTS[id].name + ' : le godet se vide, humecte-le longuement.');
}
function wakePan(id){
  sound.unlock(); sound.drop(0.3); vibrate(10);
  state.panWet[id] = 1; state.panCharge[id] = clamp(state.panCharge[id] + 0.18, 0, 1);
  toast(PIGMENTS[id].name + ' réveillé par une goutte', null, 1500);
  refreshUI();
}
function refreshPans(){
  document.querySelectorAll('.pan[data-p]').forEach(b => {
    const i = Number(b.dataset.p);
    b.classList.toggle('dry', state.panWet[i] < 0.22);
    b.style.setProperty('--dry', String((1 - state.panWet[i]) * 0.27));
    const pd = b.querySelector('.pd'); if(pd) pd.style.opacity = String((1 - state.panWet[i]) * 0.27);
    b.classList.toggle('sel', state.pigId === i && !state.prep);
    b.title = PIGMENTS[i].name + ' (' + PIGMENTS[i].code + ') — ' + (state.panWet[i] < 0.22 ? 'sec' : 'humide');
  });
  const wb = $('pan-water'); if(wb) wb.classList.toggle('sel', state.pigId < 0 && state.tool === 'brush' && state.water >= 0.22);
  $('load-hint').textContent = state.prep ? ('Préparer : creux ' + (state.activeWell + 1)) :
    (state.pigId < 0 ? (state.tool === 'brush' && state.water < 0.22 ? 'Eau claire · assoiffé' : (state.tool === 'brush' ? 'Eau claire' : 'Pipette / outil')) :
    (state.loadName + (state.dirtAmt > 0.04 ? ' · pointe souillée' : '') + ' · appui long : goutte'));
}
function wellCss(w){
  const tot = w.v.reduce((a, b) => a + b, 0);
  if(tot < 1e-9) return w.w > 0 ? 'rgba(190,212,224,.62)' : 'transparent';
  const conc = tot / (tot + 0.6 * w.w);
  const norm = w.v.map(x => x / tot);
  return mixCss(norm, 0.72 + 0.95 * conc, 1, 0.9);
}
function refreshWells(){
  document.querySelectorAll('.well').forEach(el => {
    const k = Number(el.dataset.w), w = state.wells[k];
    el.classList.toggle('active', k === state.activeWell);
    el.querySelector('.wf').style.background = wellCss(w);
    const tot = w.v.reduce((a, b) => a + b, 0) + w.w;
    el.querySelector('.wn').textContent = tot > 0.001 ? String(Math.round(tot * 10) / 10) : '';
    el.title = 'Creux ' + (k + 1) + ' : ' + w.v.map((p, i) => p > 0 ? p + '× ' + PIGMENTS[i].name : '').filter(Boolean).join(', ') + (w.w > 0 ? ', ' + w.w + ' eau' : '');
  });
  $('btn-prep').classList.toggle('on', state.prep);
  $('btn-prep').textContent = state.prep ? 'Prêt' : 'Préparer';
}
function refreshTools(){
  document.querySelectorAll('.tool[data-kind]').forEach(b => b.classList.toggle('on', state.tool === 'brush' && Number(b.dataset.kind) === state.kind));
  document.querySelectorAll('.tool[data-tool]').forEach(b => b.classList.toggle('on', state.tool === b.dataset.tool));
  $('btn-dry').classList.toggle('on', state.drying);
  $('btn-pause').classList.toggle('on', state.paused);
  $('btn-pause').textContent = state.paused ? 'Reprendre' : 'Pause';
  $('btn-undo').disabled = !engine || engine.undoStack.length === 0;
  $('btn-sound').classList.toggle('on', state.soundOn);if(readyUI)syncDock();
  $('h-lefty').textContent = state.lefty ? 'oui' : 'non';
  $('h-offset').textContent = state.offsetOn ? 'oui' : 'non';
}
function refreshUI(){ refreshPans(); refreshWells(); refreshTools() }

// ---------- construction des godets, du couvercle, du tableau des pigments ----------
function panGrad(i){
  const u = unitVec(i);
  return 'radial-gradient(circle at 34% 30%,' + mixCss(u, 0.45, 1, 0.9) + ' 0%,' + mixCss(u, 1.1, 1, 0.9) + ' 56%,' + mixCss(u, 2.8, 1, 0.9) + ' 100%)';
}
function buildBox(){
  const pans = $('pans');
  for(let i = 0; i < 12; i++){
    const b = document.createElement('button');
    b.className = 'pan'; b.dataset.p = i; b.setAttribute('aria-label', PIGMENTS[i].name);
    b.innerHTML = '<span class="ring"></span><span class="pc"></span><span class="pd"></span>';
    b.querySelector('.pc').style.background = panGrad(i);
    let pressT = null, longFired = false;
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); longFired = false; sound.unlock();
      pressT = setTimeout(() => { longFired = true; wakePan(i); }, 430);
    });
    const cancel = () => { clearTimeout(pressT); pressT = null; };
    b.addEventListener('pointerup', e => { cancel(); if(longFired){ longFired = false; return; } interactPan(i); }, { passive: true });
    b.addEventListener('pointerleave', cancel); b.addEventListener('pointercancel', cancel);
    b.addEventListener('contextmenu', e => e.preventDefault());
    pans.appendChild(b);
  }
  const wb = document.createElement('button');
  wb.className = 'pan water'; wb.id = 'pan-water'; wb.setAttribute('aria-label', 'Eau claire');
  wb.innerHTML = '<span class="ring"></span><span class="pc"></span><span class="pd" style="display:none"></span>';
  wb.addEventListener('click', () => { sound.unlock(); if(state.prep) addWaterToWell(); else { state.tool = state.tool === 'pipette' ? 'pipette' : 'brush'; selectWater(); sound.tick(); } });
  pans.appendChild(wb);
  // panneau couvercle : trois creux
  const wells = $('wells');
  for(let k = 0; k < 3; k++){
    const b = document.createElement('button');
    b.className = 'well'; b.dataset.w = k; b.setAttribute('aria-label', 'Creux ' + (k + 1));
    b.innerHTML = '<span class="wf"></span><span class="wn"></span>';
    b.addEventListener('click', () => onWellTap(k));
    wells.appendChild(b);
  }
  const tb = $('pig-table');
  PIGMENTS.forEach((p, i) => {
    const tr = document.createElement('tr');
    const transp = p.S < 0.075 ? 'transparente' : p.S < 0.22 ? 'semi-transp.' : 'opaque';
    const retrait = p.stain < 0.4 ? 'facile' : p.stain < 0.7 ? 'moyen' : 'tenace';
    tr.innerHTML = '<td><span class="sw" style="background:' + PIG_CSS[i] + '"></span></td><td>' + p.name + '<br><span style="color:#93887a">' + p.code + '</span></td><td>' + transp +
      '</td><td>' + p.mob.toFixed(2) + '</td><td>' + p.gran.toFixed(2) + '</td><td>' + retrait + '</td>';
    tb.appendChild(tr);
  });
}
function interactPan(i){rainbow=false;
  if(state.prep) addPartToWell(i); else { state.tool = state.tool === 'pipette' ? 'pipette' : 'brush'; selectPig(i); }
}
function addPartToWell(i){
  const w = state.wells[state.activeWell];
  const damp = state.tool === 'brush' ? state.water : 0.6;
  if(state.panWet[i] < 0.22){
    state.panWet[i] = clamp(state.panWet[i] + 0.1 + 0.6 * damp, 0, 1);
    if(state.panWet[i] < 0.2){ toast('Godet sec : humecte-le d’abord (appui long).'); refreshUI(); return; }
  }
  state.panWet[i] = Math.max(0, state.panWet[i] - 0.01); state.panCharge[i] = Math.max(0, state.panCharge[i] - 0.008);
  w.v[i] += 1;
  sound.unlock(); sound.tick(); vibrate(5);
  toast('Creux ' + (state.activeWell + 1) + ' : + 1 part de ' + PIGMENTS[i].name, null, 1400);
  refreshUI();
}
function addWaterToWell(){
  const w = state.wells[state.activeWell]; w.w += 1; sound.unlock(); sound.drop(0.2); refreshUI();
  toast('Creux ' + (state.activeWell + 1) + ' : + 1 eau', null, 1200);
}
function onWellTap(k){
  const prev = state.activeWell; state.activeWell = k;
  if(!state.prep){
    rainbow=false;const w = state.wells[k], tot = w.v.reduce((a, b) => a + b, 0);
    if(tot < 1e-9){ toast(w.w > 0 ? 'Ce creux ne contient que de l’eau : peins à l’eau claire.' : 'Creux vide : passe par « Préparer ».'); refreshUI(); return; }
    const norm = w.v.map(x => x / tot);
    const conc = tot / (tot + 0.6 * w.w);
    state.tool = state.tool === 'pipette' ? 'pipette' : 'brush';
    state.loadName = 'mélange ' + (k + 1);
    loadNew(norm, clamp(0.35 + 0.65 * conc, 0.1, 1), norm.indexOf(Math.max.apply(null, norm)), 'mélange du couvercle');
    sound.unlock(); sound.tick(); vibrate(6);
    refreshUI(); return;
  }
  refreshUI();
  if(k !== prev){ sound.unlock(); sound.tick(); toast('Creux ' + (k + 1) + ' actif pour la préparation', null, 1300); }
}
$('btn-prep').addEventListener('click', () => {
  state.prep = !state.prep; sound.unlock(); sound.tick();
  if(!state.prep&&state.wells[state.activeWell].v.some(x=>x>0)){rainbow=false;onWellTap(state.activeWell)}
  refreshUI();
});

// ---------- outils & réglages ----------
const TOOLNAMES = { brush: 'Pinceau', pipette: 'Pipette', thirsty: 'Pinceau assoiffé', finger: 'Doigt', blot: 'Papier absorbant', salt: 'Sel', spray: 'Vaporisateur', gum: 'Gomme de réserve', sponge: 'Éponge' };
function setTool(t){
  state.tool = t; sound.unlock(); sound.tick();
  if(t === 'thirsty'){ state.water = Math.min(state.water, 0.14); $('rg-water').value = Math.round(state.water * 100); $('v-water').textContent = Math.round(state.water * 100); }
  refreshUI();
}
document.querySelectorAll('.tool[data-kind]').forEach(b => b.addEventListener('click', () => {
  state.kind = Number(b.dataset.kind); if(state.kind === 3) state.water = Math.min(state.water, 0.16), syncSlider('water');
  setTool('brush');
}));
document.querySelectorAll('.tool[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
function syncSlider(which){
  if(which === 'water'){ $('rg-water').value = Math.round(state.water * 100); $('v-water').textContent = $('rg-water').value; }
  if(which === 'pig'){ $('rg-pig').value = Math.round(state.pig * 100); $('v-pig').textContent = $('rg-pig').value; }
  if(which === 'size'){ $('rg-size').value = Math.round(state.size * 100); $('v-size').textContent = $('rg-size').value; }
}
$('rg-water').addEventListener('input', e => { state.water = Number(e.target.value) / 100; $('v-water').textContent = e.target.value; refreshPans(); });
$('rg-pig').addEventListener('input', e => { state.pig = Number(e.target.value) / 100; $('v-pig').textContent = e.target.value; });
$('rg-size').addEventListener('input', e => { state.size = Number(e.target.value) / 100; $('v-size').textContent = e.target.value; });
$('btn-undo').addEventListener('click', () => {
  sound.unlock();
  if(engine && engine.undo()){ sound.tick(); vibrate(8); toast('Geste et humidité restaurés', null, 1400); refreshUI(); updateDiag(); }
});
$('btn-pause').addEventListener('click', () => { sound.unlock(); sound.tick(); state.paused = !state.paused; refreshTools(); });
$('btn-dry').addEventListener('click', () => {
  sound.unlock(); sound.tick(); state.drying = !state.drying;
  if(state.drying){ state.paused = false; } refreshTools();
});
$('btn-sound').addEventListener('click', () => {
  state.soundOn = !state.soundOn; sound.setEnabled(state.soundOn); if(state.soundOn) sound.drop(0.2); refreshTools();
});
$('btn-hide').addEventListener('click', () => { state.hidden = true; document.body.classList.add('hide-ui'); closeMenus(); });
$('reveal').addEventListener('click', () => { state.hidden = false; document.body.classList.remove('hide-ui'); });
$('brand').addEventListener('click', () => { $('atelier').classList.remove('hidden'); });
function closeMenus(){ $('atelier').classList.add('hidden'); }
document.addEventListener('pointerdown', e => {
  sound.unlock();
  const t = e.target;
  if(!$('atelier').contains(t) && !$('btn-atelier').contains(t) && !$('brand').contains(t)) closeMenus();
}, { passive: true });
// le bouton Études ouvre l'onglet Études du carnet (l'ancien menu de quatre entrées doublait l'onglet)
$('btn-studies').addEventListener('click', () => { closeMenus(); cOpen(); tab(1); });
$('btn-atelier').addEventListener('click', () => { $('atelier').classList.toggle('hidden'); });

// ---------- inclinomètre tactile & capteur réel ----------
const tiltEl = $('tilt');
function updateBead(){
  const r = 66 * 0.36;
  $('tilt-bead').style.transform = 'translate(-50%,-50%) translate(' + (engine.tiltX * r).toFixed(1) + 'px,' + (-engine.tiltY * r).toFixed(1) + 'px)';
  tiltEl.classList.toggle('sensor', state.sensorOn);
  $('btn-sensor').classList.toggle('on', state.sensorOn);
}
// La pente au doigt et au capteur passe par la brique générique ../inclinaison/inclinaison.js (calibrage « à plat »,
// rotation selon l'orientation de l'écran, double appui = à plat, repli au doigt si le capteur manque).
const inclin = INCLINAISON.creer({
  disque: $('tilt-disc'), amplitude: 28, zoneMorte: 0.04, course: 0.38,
  surChange(x, y, source){ state.userTiltX = x; state.userTiltY = y; if(source === 'capteur') state.lastTiltSource = 'capteur'; },
  surDebutDoigt(){ sound.unlock(); interruptForTilt(); },
  surCapteur(e){
    state.sensorOn = inclin ? inclin.valeur().capteur : false; state.sensorActive = e === 'actif';
    if(e === 'attente') toast('Capteur activé : position actuelle prise comme plat (calibrage).', null, 2400);
    else if(e === 'absent') toast('Aucun capteur détecté — pente tactile active.', null, 2400);
    else if(e === 'refuse') toast('Capteur refusé : la pente tactile reste disponible.', null, 2200);
    else if(e === 'recalibre') toast('Capteur recalibré : position actuelle = à plat', null, 1700);
    updateBead();
  }
});
$('tilt-disc').addEventListener('pointerdown', () => { sound.unlock(); }, true);
function flatTilt(){ inclin.aPlat(); sound.unlock(); sound.tick(); vibrate(5); }
$('btn-flat').addEventListener('click', () => { interruptForTilt(); flatTilt(); });
function stopSensor(){ inclin.capteur(false); state.sensorOn = false; state.sensorActive = false; }
function startSensor(){ inclin.capteur(true).then(ok => { state.sensorOn = ok && inclin.valeur().capteur; updateBead(); }); }
$('btn-sensor').addEventListener('click', () => {
  sound.unlock();
  if(state.sensorOn){ stopSensor(); inclin.regler(0, 0); toast('Capteur désactivé — pente tactile.', null, 1600); return; }
  interruptForTilt(); startSensor();
});
function interruptForTilt(){ if(CARNET.active)takeHand();else if(state.study){ interruptStudy(); } }

// ---------- notes, diagnostic, crédits ----------
function fillPigTable(){ /* construite dans buildBox */ }
function fmt(v, d = 2){ return (v == null || !isFinite(v)) ? '—' : v.toFixed(d).replace('.', ','); }
function updateDiag(){
  if(!engine || $('notes-bg').classList.contains('hidden')) return;
  $('d-gpu').textContent = String(engine.gpuName || 'WebGL 2').slice(0, 46);
  $('d-grid').textContent = engine.simW + '×' + engine.simH + ' · RGBA32F' + (state.cycle || state.study ? ' · étude' : '');
  $('d-step').textContent = '1/60 s fixe · ' + DT_SIM.toFixed(2) + ' s simulée/pas · ' + Math.round(state.fps) + ' ips';
  const src = state.sensorOn ? (state.sensorActive ? 'capteur réel calibré' : 'capteur en attente') : 'pente tactile (simulée)';
  $('d-tilt').textContent = src + ' · ' + Math.round(engine.tiltX * 28) + '°, ' + Math.round(-engine.tiltY * 28) + '°';
  const pr = state.lastProbe;
  $('d-water').textContent = pr ? fmt(pr.wSum) + ' / ' + fmt(pr.sSum) : '—';
  $('d-pig').textContent = pr ? fmt(pr.pSum, 1) : '—';
  $('brand-sub').textContent = state.study ? (state.study.name || 'étude') : (state.hasPainted ? 'peinture libre' : 'L’aquarelle mouillée');
}
function openNotes(){ const vide = !state.opened || !state.hasPainted; $('diag').hidden = vide; $('diag').previousElementSibling.hidden = vide; $('notes-bg').classList.remove('hidden'); closeMenus(); sound.unlock(); sound.tick(); updateDiag(); }
function closeNotes(){ $('notes-bg').classList.add('hidden'); }
// le retour (Android, languette de la boutique) ferme d'abord la fenêtre, les chutes ou le menu ouvert
if(window.SOCLE && window.SOCLE.retour) window.SOCLE.retour.ajouter(() => {
  if(!$('notes-bg').classList.contains('hidden')){ closeNotes(); return true; }
  if(typeof chutes !== 'undefined' && chutes.open){ closeChutes(); return true; }
  if(!$('atelier').classList.contains('hidden')){ closeMenus(); return true; }
  return false;
});
$('act-notes').addEventListener('click', openNotes);
$('notes-x').addEventListener('click', closeNotes); $('notes-ok').addEventListener('click', closeNotes);
$('notes-bg').addEventListener('click', e => { if(e.target === $('notes-bg')) closeNotes(); });
// « Enregistrer ce HTML autonome » : un seul fichier complet, quelle que soit la page ouverte.
// - depuis aquareve-autonome.html : l'instantané pris au démarrage (aq-demarrage.js) est déjà complet ;
// - depuis index.html : aq-sources.js (écrit par construire.mjs à côté de l'autonome) porte la page assemblée, chargé à la demande ;
//   à défaut (sources non assemblées), les feuilles et scripts sont relus et mis en ligne (possible en http, refusé par le navigateur en file://).
function nettoyerClone(clone){
  clone.querySelector('body').className='';for(const id of ['psy-panel','psy-status','c-panel','c-compare-ui','compare-canvas','c-split'])clone.querySelector('#'+id)?.classList.remove('show');
  ['notes-bg', 'chutes-bg', 'atelier'].forEach(id => { const el = clone.querySelector('#' + id); if(el) el.classList.add('hidden'); });
  const toastC = clone.querySelector('#toast'); if(toastC) toastC.classList.remove('show');
  const cap = clone.querySelector('#caption'); if(cap){ cap.classList.remove('show'); cap.textContent = ''; }
  const message = clone.querySelector('#fallback'); if(message) message.classList.add('hidden');
  for(const id of ['pans', 'wells', 'pig-table', 'psy-regie']){ const el = clone.querySelector('#' + id); if(el) el.innerHTML = ''; }
  return clone;
}
function chargerSources(){
  return new Promise(res => {
    if(typeof window.AQ_AUTONOME === 'string') return res(window.AQ_AUTONOME);
    const sc = document.createElement('script'); sc.src = 'aq-sources.js';
    sc.onload = () => { sc.remove(); res(typeof window.AQ_AUTONOME === 'string' ? window.AQ_AUTONOME : null); };
    sc.onerror = () => { sc.remove(); res(null); };
    document.head.appendChild(sc);
  });
}
async function enLigneDepuisSources(){
  if(location.protocol === 'file:') return null;
  try {
    const clone = nettoyerClone(savedDocument.cloneNode(true));
    for(const l of [...clone.querySelectorAll('link[rel=stylesheet][href]')]){ const st = document.createElement('style'); st.textContent = (await (await fetch(l.getAttribute('href'))).text()).replace(/<\/style/gi, '<\\/style'); l.replaceWith(st); }
    for(const sc of [...clone.querySelectorAll('script[src]')]){ const n = document.createElement('script'); n.textContent = (await (await fetch(sc.getAttribute('src'))).text()).replace(/<\/script/gi, '<\\/script'); sc.replaceWith(n); }
    return '<!DOCTYPE html>\n' + clone.outerHTML;
  } catch(e){ return null; }
}
async function enregistrerAutonome(){
  const complet = !savedDocument.querySelector('script[src],link[rel=stylesheet][href]');
  let html = complet ? '<!DOCTYPE html>\n' + nettoyerClone(savedDocument.cloneNode(true)).outerHTML : null;
  if(!html){ toast('Assemblage du fichier autonome…', null, 1400); html = await chargerSources() || await enLigneDepuisSources(); }
  if(!html){ toast('Sources non assemblées : lance « node construire.mjs », ou ouvre aquareve-autonome.html.', null, 4200); return; }
  const dl = new Blob([html], { type: 'text/html;charset=utf-8' });
  download(dl, 'Aquareve.html');
  toast('HTML autonome enregistré (' + (dl.size / 1048576).toFixed(1).replace('.', ',') + ' Mo, il redémarre sur le carnet).', null, 2600);
}
$('notes-save').addEventListener('click', enregistrerAutonome);

// ---------- atelier : travail, papiers, confort ----------
let toastTimer = null, toastCb = null;
function toast(msg, onOk, ms = 2600){
  const el = $('toast'); clearTimeout(toastTimer);
  $('toast-msg').textContent = msg; toastCb = onOk || null;
  $('toast-ok').hidden = !onOk; $('toast-no').hidden = !onOk;
  el.classList.add('show');
  toastTimer = setTimeout(() => { el.classList.remove('show'); toastCb = null; }, onOk ? 4800 : ms);
}
$('toast-ok').addEventListener('click', () => { const cb = toastCb; toastCb = null; $('toast').classList.remove('show'); if(cb) cb(); });
$('toast-no').addEventListener('click', () => { toastCb = null; $('toast').classList.remove('show'); });
function ask(msg, cb){ toast(msg, cb); }
function download(blob, name){
  if(window.SOCLE && window.SOCLE.exporter){ window.SOCLE.exporter(blob, name); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function stamp(){
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
}
function headerMeta(){
  return {
    wells: state.wells.map(w => ({ v: w.v.slice(), w: w.w })), activeWell: state.activeWell,
    panWet: state.panWet.slice(), panCharge: state.panCharge.slice(), dirt: state.dirt.slice(), dirtAmt: state.dirtAmt,
    pigId: state.pigId, loadVec: state.loadVec.slice(), loadStrength: state.loadStrength, lastLoad: state.lastLoad ? { ...state.lastLoad, vec: state.lastLoad.vec.slice() } : null,
    tool: state.tool, kind: state.kind, water: state.water, pig: state.pig, size: state.size,
    paper: state.paper, quality: state.quality, lefty: state.lefty, offsetOn: state.offsetOn, sensorOn: state.sensorOn,
    userTiltX: state.userTiltX, userTiltY: state.userTiltY, drying: state.drying
  };
}
$('act-save').addEventListener('click', async () => {
  closeMenus();
  try {
    toast('Enregistrement du travail (eau, pigments, papier, couvercle)…', null, 1600);
    const blob = await engine.saveBlob(headerMeta());
    download(blob, 'aquarelle-' + stamp() + '.aqm');
    toast('Travail enregistré (.aqm) : eau, dépôts, couvercle et réglages.', null, 2600);
  } catch(e){ toast('Enregistrement impossible : ' + (e.message || e), null, 3600); }
});
$('act-open').addEventListener('click', () => { closeMenus(); $('file-work').click(); });
$('file-work').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0]; e.target.value = ''; if(!f) return;
  const go = async () => {
    try {
      const { header, arrs } = await engine.readFile(f);interruptStudy();
      engine.restore(header, arrs);
      applyHeader(header);
      toast('Travail rouvert : incline la feuille, le pigment mobile repart.', null, 3000);
    } catch(err){ toast('Ouverture impossible : ' + (err.message || err), null, 3800); }
  };
  changePage(go);
});
function applyHeader(h){cleanupUI();cClose();unveil();
  interruptStudy(false);
  touched=true;state.hasPainted = true; state.opened = true;
  if(Array.isArray(h.wells) && h.wells.length === 3) state.wells = h.wells.map(w => ({ v: w.v.slice(), w: w.w }));
  state.activeWell = h.activeWell || 0;
  if(Array.isArray(h.panWet)) state.panWet = h.panWet.slice();
  if(Array.isArray(h.panCharge)) state.panCharge = h.panCharge.slice();
  if(Array.isArray(h.dirt)) state.dirt = h.dirt.slice();
  state.dirtAmt = h.dirtAmt || 0;
  state.pigId = h.pigId ?? -1; state.loadVec = (h.loadVec || new Array(12).fill(0)).slice(); state.loadStrength = h.loadStrength ?? 1;
  state.loadName = state.pigId >= 0 ? PIGMENTS[state.pigId].name : 'Eau claire';
  state.lastLoad = h.lastLoad ? { ...h.lastLoad, vec: h.lastLoad.vec.slice() } : null;
  state.kind = h.kind ?? 0; state.water = h.water ?? 0.56; state.pig = h.pig ?? 0.82; state.size = h.size ?? 0.46;
  state.paper = h.paper || 'fin'; state.quality = h.quality || 'mid';
  state.drying = !!h.drying;
  state.paused = false;
  state.userTiltX = h.userTiltX || 0; state.userTiltY = h.userTiltY || 0;
  state.lefty = !!h.lefty; document.body.classList.toggle('lefty', state.lefty);
  state.offsetOn = h.offsetOn !== false;
  state.paused = false;
  syncSlider('water'); syncSlider('pig'); syncSlider('size');
  syncSeg('seg-paper', state.paper); syncSeg('seg-qual', state.quality);
  if(state.sensorOn) stopSensor();
  refreshUI(); updateDiag();
}
$('act-png').addEventListener('click', () => {
  closeMenus(); toast('Préparation de l’image…', null, 1200);
  setTimeout(() => {
    try {
      engine.exportPNG(b => { download(b, 'aquarelle-' + stamp() + '.png'); toast('Image PNG exportée (feuille entière, sans interface).', null, 2400); });
    } catch(e){ toast('Export impossible : ' + (e.message || e), null, 3200); }
  }, 60);
});
$('act-full').addEventListener('click', () => {
  closeMenus();
  if(!document.fullscreenElement){ (document.documentElement.requestFullscreen || (() => Promise.reject())).call(document.documentElement).catch(() => toast('Plein écran indisponible ici.', null, 2000)); }
  else document.exitFullscreen().catch(() => {});
});
$('act-lefty').addEventListener('click', () => { state.lefty = !state.lefty; document.body.classList.toggle('lefty', state.lefty); refreshTools(); toast(state.lefty ? 'Boîte à droite, inclinomètre à gauche.' : 'Boîte à gauche.', null, 1600); });
$('act-offset').addEventListener('click', () => { state.offsetOn = !state.offsetOn; refreshTools(); toast(state.offsetOn ? 'La pointe est décalée au-dessus du doigt (42 px).' : 'La pointe suit exactement le doigt.', null, 1800); });
$('act-wake').addEventListener('click', () => {
  closeMenus(); for(let i = 0; i < 12; i++){ state.panWet[i] = 1; state.panCharge[i] = 1; }
  sound.unlock(); sound.drop(0.35); refreshUI(); toast('Les douze godets viennent d’être humectés d’une goutte.', null, 2000);
});
function syncSeg(id, v){ $(id).querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); }
$('seg-paper').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { state.paper = b.dataset.v; syncSeg('seg-paper', state.paper); toast('Papier choisi pour la prochaine feuille : ' + b.textContent, null, 1700); }));
$('seg-qual').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { state.quality = b.dataset.v; syncSeg('seg-qual', state.quality); toast('Finesse pour la prochaine feuille : ' + b.textContent, null, 1700); }));

// ---------- chutes de papier : second moteur, le tableau principal reste intact ----------
const chutes = { engine: null, open: false, water: 52, pig: 80, color: 0, stroke: null, margin: 0.03 };
function chutesEngine(){
  if(!chutes.engine){
    const cv = $('chutes-canvas');
    chutes.engine = new Engine(cv, { aux: true, maxDim: 320, maxUndo: 0 });
  }
  chutes.engine.resizeCanvas();
  chutes.engine.initSheet({ maxDim: 320, rough: 0, satin: 0, seed: 1.7 + Math.random() * 60, stripes: true });
  return chutes.engine;
}
function openChutes(){
  closeMenus(); $('chutes-bg').classList.remove('hidden'); sound.unlock(); sound.clack();
  requestAnimationFrame(() => { try { chutesEngine(); chutes.open = true; } catch(e){ $('chutes-bg').classList.add('hidden'); toast('Chutes indisponibles : ' + (e.message || e), null, 3200); } });
}
function closeChutes(){
  chutes.open = false; $('chutes-bg').classList.add('hidden');
  if(chutes.engine && chutes.engine.simW){ chutes.engine._disposeSheet(); }
  chutes.stroke = null;
  sound.unlock(); sound.clack(); toast('Ton tableau est resté intact.', null, 1800);
}
$('chutes-close').addEventListener('click', closeChutes);
$('ch-water').addEventListener('input', e => { chutes.water = Number(e.target.value); });
$('ch-pig').addEventListener('input', e => { chutes.pig = Number(e.target.value); });
$('ch-colors').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
  chutes.color = Number(b.dataset.c);
  $('ch-colors').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
}));
document.querySelector('#chutes-bg').addEventListener('pointerdown', e => { /* ferme si clic hors contenu */ if(e.target === $('chutes-bg')) closeChutes(); });
