'use strict';
// aq-boucle.js — boucle d'image `frame`, repli sans WebGL, `boot()` (création du moteur, branchements).
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : tous les fichiers précédents (appelé à la fin par aq-demarrage.js)
// ============================================================================
//  8. BOUCLE & DÉMARRAGE
// ============================================================================
let lastNow = performance.now(), lastDiag = 0, probeT = 0, sleepCount = 0, cUiT = 0;
const AQ_ALLURE = 0.6;
function frame(now){
  requestAnimationFrame(frame); psyGarde();
  const dt = Math.min((now - lastNow) / 1000, 0.12); lastNow = now; mtMaj(dt);
  // le peintre prend son temps : quand il peint, la feuille entière (gestes, eau, séchage) vit au ralenti, le tableau reste le même
  const demo = !!(state.study && state.study.active && !state.study.paused && !Psy.active && !CARNET.active?.startsWith('p'));
  const dtF = demo ? dt * AQ_ALLURE : dt;
  aqPinceau(demo && !state.paused && !chutes.open && !CARNET.compare.active && !$('guide').open && !$('confirmPage').open && $('c-cover').classList.contains('closed') ? state.study : null);
  if(!engine||$('guide').open||$('confirmPage').open||document.hidden||!state.opened||!$("c-cover").classList.contains("closed")) return;
  if(dt > 0) state.fps += ((1 / dt) - state.fps) * 0.06;
  qualiteVeille(dt);
  if(chutes.open){
    const e = chutes.engine;
    if(e && e.simW){
      e.advance(dt, false);
      if(e.dirty) e.prepareFrame();
      e.render(null, e.resW, e.resH, 0);
    }
    return;
  }
  if(!engine) return;
  if(CARNET.compare.active){
    if(!state.paused){engine.advance(dt,false);CARNET.compare.eng.advance(dt,false)}
    if(engine.dirty) engine.prepareFrame();
    engine.render(null, engine.resW, engine.resH, 0);
    const e2 = CARNET.compare.eng;
    if(e2 && e2.simW){
      e2.tiltX=-engine.tiltX;e2.tiltY=engine.tiltY;
      if(e2.dirty) e2.prepareFrame();
      e2.render(null, e2.resW, e2.resH, 0);
    }
    return;
  }
  Ambience.maj(dt); parolePeintre(dt); if(Psy.active) psyVivant(dt);
  if(engine.sleeping&&!engine.queue.length&&!state.study?.active&&!CARNET.contemplation&&!CARNET.active?.startsWith("p")&&!state.cycle&&!Psy.active&&mode==='idle'&&engine.lastView===[engine.zoom,engine.panX,engine.panY,engine.resW,engine.resH,state.userTiltX,state.userTiltY].join())return;
  engine.lastView=[engine.zoom,engine.panX,engine.panY,engine.resW,engine.resH,state.userTiltX,state.userTiltY].join();
  if(state._prevDry !== state.drying){ state._prevDry = state.drying; engine.wake(); }
  const activeStudy = !!(state.study && state.study.active && !state.study.paused);
  const tx = activeStudy ? state.studyTiltX : state.userTiltX;
  const ty = activeStudy ? state.studyTiltY : state.userTiltY;
  const ease = 1 - Math.exp(-dt * (inclin.valeur().doigt ? 26 : 6));
  engine.tiltX += (tx - engine.tiltX) * ease; engine.tiltY += (ty - engine.tiltY) * ease;
  if(Math.abs(tx - engine.tiltX) + Math.abs(ty - engine.tiltY) > 0.01) engine.wake();
  updateBead();
  if(mode === 'idle' && !activeStudy && engine.zoom < 1){
    engine.zoom += (1 - engine.zoom) * (1 - Math.exp(-dt * 12));
    if(engine.zoom > 0.998) engine.zoom = 1;
    engine.clampView();
  }
  if(!state.paused){
    if(state.study && state.study.active && !state.study.paused){
      state.study.update(dtF, now);
      if(!state.study.active&&CARNET.active){cProgress(1);cStatus("<b>"+state.study.name+"</b> · achevé");}if(!state.study.active && state.study.hold !== undefined) state.cycleWait = state.study.hold/1000;
    } else if(state.cycle && !state.study?.active){
      state.cycleWait -= dt;
      if(state.cycleWait <= 0) startNextCycle();
    }
    if(!(state.study && state.study.active)) engine.dryMul = state.drying ? 7.5 : 1;
    if(CARNET.active&&state.study&&!state.study.active&&!engine.queue.length&&!state.study.archived&&!touched){state.study.archived=true;rememberPlate(state.study.name)}
    if(CARNET.active && CARNET.contemplation && state.study && !state.study.active && !engine.queue.length){
      if(!state.study.doneAt) state.study.doneAt = now;
      else if(now - state.study.doneAt > 12000) { state.study.doneAt = null; startNextCarnet(); }
    }
    if(Psy.active) Psy.update(dt*Number($("psy-speed").value)/100);
  }
  engine.advance(dtF, state.paused);
  if(engine.dirty) engine.prepareFrame();
  if(Psy.active&&!(Psy.show&&Psy.paused)) engine.renderPsy(Psy.uniforms());
  else if(CARNET.active?.startsWith('p')&&!state.study.paused)engine.renderPsy(prism());
  else engine.render(null, engine.resW, engine.resH, 0);
  probeT += dt;
  if(probeT > 1.0 && !state.paused){
    probeT = 0;
    const pr = engine.probe();
    if(pr){
      state.lastProbe = pr;
      const busy = activeStudy || engine.queue.length > 0 || Math.abs(tx) + Math.abs(ty) > 0.02;
      if(pr.maxWS < 0.0013 && !busy){ if(++sleepCount >= 3) engine.sleeping = true; } else sleepCount = 0;
    }
  }
  cUiT += dt;
  if(cUiT > 0.3 && CARNET.active){ cUiT = 0; updateCarnetUI(); }
  if(now - lastDiag > 600 && !$('notes-bg').classList.contains('hidden')){ lastDiag = now; updateDiag(); }
}

// Qualité adaptative (C2) : si la feuille peine (moins de 22 images/s pendant 5 s de travail, peintre ou geste), on propose
// une fois de passer en « Fluide » (AQ_APPAREIL.conseil, aq-moteur.js) ; la grille change à la feuille suivante.
let qualiteT = 0, qualiteDit = false;
function qualiteVeille(dt){
  if(qualiteDit || state.quality === 'low' || state.paused) return;
  const travail = (state.study && state.study.active) || mode === 'paint' || (Psy.active && Psy.show);
  if(!travail){ qualiteT = 0; return; }
  const conseil = typeof AQ_APPAREIL !== 'undefined' && AQ_APPAREIL.conseil ? AQ_APPAREIL.conseil(state.fps) : (state.fps < 22 ? 'low' : null);
  qualiteT = conseil === 'low' ? qualiteT + dt : 0;
  if(qualiteT > 5){ qualiteDit = true; ask('La feuille peine sur cet appareil. Passer en « Fluide » pour les prochaines feuilles ?', () => { state.quality = 'low'; syncSeg('seg-qual', 'low'); toast('Fluide : la grille légère vaut dès la prochaine feuille.', null, 2600); }); }
}
function showFallback(err){
  $('fallback-msg').textContent = 'Aquarêve ne peut pas s’ouvrir ici : ' + (err && err.message ? err.message : err);
  $('fallback').classList.add('show');
}
function boot(){
  buildBox();
  try {
    engine = new Engine($('sheet'), { maxUndo: IS_MOBILE ? 2 : 3, maxDim: maxDimFor() });
  } catch(err){ showFallback(err); return; }
  sound = new Sound();
  // chaque goutte posée sur la feuille principale (peintre, pipette, vaporisateur) fait un « plic » dans la rivière
  const brancherGoutte = (e) => {
    const enfiler = e.enqueue.bind(e);
    e.enqueue = function(cmd){ if(cmd && cmd.mode === 1 && Ambience.bus) Ambience.goutte(Math.min(1, (cmd.radius || 4) / 14)); if(seance.geste) seanceNoter(cmd); return enfiler(cmd); };
  };
  brancherGoutte(engine);
  engine.initSheet(sheetOptions());
  // Android peut reprendre le contexte WebGL (écran éteint, application en arrière-plan) : l'eau et les pigments vivent sur la carte graphique.
  // Quand la page se cache, on en garde une photographie (le format du travail enregistré) ; au retour du contexte, le moteur est refait et la rejoue.
  if(window.SOCLE && window.SOCLE.gardeGL){
    let instantane = null;
    const garder = async () => { try { if(engine && state.hasPainted && !engine.gl.isContextLost()) instantane = await engine.saveBlob(headerMeta()); } catch(e){} };
    document.addEventListener('visibilitychange', () => { if(document.hidden) garder(); });
    window.SOCLE.gardeGL($('sheet'), { restaure: async () => {
      try {
        engine = new Engine($('sheet'), { maxUndo: IS_MOBILE ? 2 : 3, maxDim: maxDimFor() });
        brancherGoutte(engine);
        engine.initSheet(sheetOptions());
        if(instantane){ const { header, arrs } = await engine.readFile(instantane); engine.restore(header, arrs); applyHeader(header); }
        engine.resizeCanvas(); engine.wake();
      } catch(e){ console.error(e); toast('L’image n’a pas pu être refaite : recharge la page.', null, 4000); }
    } });
  }
  syncSlider('water'); syncSlider('pig'); syncSlider('size'); syncSeg('seg-paper', state.paper); syncSeg('seg-qual', state.quality);
  refreshUI(); updateBead();
  $('act-chutes').addEventListener('click', openChutes);
  $('act-view').addEventListener('click', () => { engine.resetView(); closeMenus(); toast('Vue recentrée sur la feuille entière.', null, 1500); });
  $('btn-rinse').addEventListener('click', () => {
    state.dirtAmt = 0; state.dirt = new Array(12).fill(0);
    state.tool = state.tool === 'pipette' ? 'pipette' : 'brush';
    selectWater(); sound.unlock(); sound.drop(0.25); vibrate(6);
    toast('Pinceau rincé : eau claire, pointe propre.', null, 1600);
  });
  window.addEventListener('resize', () => { if(chutes.open && chutes.engine) chutes.engine.resizeCanvas(); else if(engine) engine.resizeCanvas(); });
  window.addEventListener('orientationchange', () => { setTimeout(() => { if(engine && !chutes.open) engine.resizeCanvas(); }, 240); });
  initCarnet();
  initPsy();front();initSeance();
  requestAnimationFrame(frame);
}
