'use strict';
// aq-carnet.js — carnet du printemps : peintres, versions A / B humides, contemplation, initialisation du carnet.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : aq-gestes.js, aq-etudes.js
// ============================================================================
//  7bis. LE CARNET DU PRINTEMPS — trois peintres, une feuille à quatre mains
// ============================================================================
const CARNET = { active:null, protect:true, zones:[], lastWet:null, lastName:'', contemplation:false,
  compare:{ active:false, eng:null, A:null, B:null, split:0.5 } };
const CARNET_WORKS = { isle:{ name:'L’Isle au petit matin', sub:'rivière & brume', dur:118 },
  wood:{ name:'Après la pluie', sub:'sous-bois & quartz', dur:124 },
  sky:{ name:'Le ciel renversé', sub:'une mare, vue d’en haut', dur:104 } };
function cClose(){stopCountdown(); $('c-cover').classList.add('closed');document.body.classList.toggle('carnet-live',!!CARNET.active); }
function cOpen(){fold();closeMenus();unveil();$('c-panel').classList.remove('show');$('c-cover').classList.remove('closed');$('c-close-cover').hidden=!state.opened;clearTimeout(autoStart)}
function cSay(txt){
  if(!state.study || !state.study.log) return;
  state.study.log.push(txt);
  if(state.study.log.length > 6) state.study.log.shift();
  const el = $('c-decisions');
  if(el) el.innerHTML = '<b>Décisions du peintre</b> — ' + state.study.log.map(x => x).join(' · ');
}
// Le peintre qui parle : une ligne à la première personne à chaque geste important. Elle rejoint le journal des
// décisions (cSay) et part en événement « aq-peintre » (detail : texte, page) : l'interface l'affiche, discrète, et peut la couper.
function peintreDit(txt){
  if(!txt) return;
  cSay(txt);
  try { document.dispatchEvent(new CustomEvent('aq-peintre', { detail: { texte: txt, page: CARNET.active } })); } catch(e){}
}
function cStatus(txt){ const el = $('c-status'); if(el) el.innerHTML = txt; }
function cProgress(v){ const el = $('c-progress'); if(el) el.style.width = Math.round(Math.min(1, Math.max(0, v)) * 100) + '%'; }
function updateCarnetUI(){
  const P = state.study;
  const live = !!CARNET.active;
  $('c-protect').classList.toggle('on', CARNET.protect);
  $('c-protect').textContent = CARNET.protect ? 'Protégé' : 'Sans protection';
  const dot = $('c-dot'); if(dot) dot.classList.toggle('work', !!(P && P.active && !P.paused));
  if(P && P.active){
    $('c-pause-painter').textContent = P.paused ? 'Rendre le pinceau' : 'Prendre le pinceau';
    $('c-pause-painter').classList.toggle('warn', !P.paused);
    $('c-take-hand').classList.toggle('on', P.paused);
  } else if(live){
    $('c-pause-painter').textContent = 'Relancer le peintre';
  }
  const A = CARNET.compare.A ? 'A conservé' : 'A vide';
  const B = CARNET.compare.B ? 'B conservé' : 'B vide';
  $('c-version-info').textContent = A + ' · ' + B + (CARNET.protect ? ' · ajouts protégés' : '');
  cProgress(P&&!P.active?1:P?.progress?.()||0);
}
function startWork(id){launch(id)}
function cGuard(cb){changePage(cb)}
function pausePainter(v){
  const P = state.study;
  if(!P || !P.active) return;
  P.paused = (v === undefined) ? !P.paused : v;
  if(!P.paused){fold();cStatus('Le peintre reprend');applyShield();P.resume?.();hideLater=setTimeout(()=>{if(!P.paused)$("btn-hide").click()},4400)}else CARNET.contemplation=false; if(P.paused) cSay('Je m’arrête un instant ; l’eau continue son chemin.');
  else cSay('Je reprends, en tenant compte de ce que tu as posé.');
  updateCarnetUI();
}
function takeHand(){unveil();
  if(!CARNET.active)return;
  CARNET.contemplation = false;
  pausePainter(true);
  cStatus('<b>Ta main</b> · le peintre attend · l’eau continue');
  captionShow('Le peintre attend. L’eau continue de bouger.', 3600);
}
function toggleProtect(){
  CARNET.protect = !CARNET.protect;
  cSay(CARNET.protect ? 'Tes ajouts sont protégés : j’éviterai ces zones.' : 'Protection désactivée : je peux reprendre partout.');
  updateCarnetUI();
}
// Les anciens « peintres parlants » (séances par phases) sont fondus dans les partitions de aq-scenes.js : leurs phrases
// sont devenues les paroles du peintre (champ « dit » des passes, AQ_PAROLES ci-dessous). Nom gardé pour compatibilité.
function makePainter(id){ return aqTableau(id) || aqCielRenverse(); }

// Paroles minutées (secondes depuis le début de la page) pour les tableaux qui ne sont pas des partitions.
// Les partitions parlent d'elles-mêmes (champ « dit » de chaque passe) ; Prisme fx a ses propres phrases (psySay).
const AQ_PAROLES = {
  rain: [[1, 'Un sol brun et mouillé d’abord : la feuille de chêne, je la garde blanche.'], [8.5, 'Les mousses boivent l’eau autrement que le sol : je les pose en îlots.'], [19.5, 'L’or et l’ocre entrent dans la feuille ; je laisse ses nervures au papier.'], [31.5, 'Le bord commence à sécher. Une goutte claire le repousse : une auréole.'], [43.5, 'Brosse presque sèche, elle saute les creux. Et quelque part, un escargot.'], [56, 'Je pose le pinceau. Cherche le petit voyageur.']],
  blue: [[.5, 'Je mouille seulement la moitié droite. La gauche reste sèche.'], [1.2, 'Un seul trait d’outremer, du sec vers le mouillé. Regarde où il change de nature.'], [5, 'Côté sec, le trait garde son bord. Côté mouillé, il se dissout en langues.'], [10.5, 'Je penche la feuille : les langues bleues descendent vers les poches d’eau.'], [20, 'Autre pente : le front mouillé tourne, le grain reste dans les creux.'], [36, 'À plat. L’outremer granule en séchant ; je ne touche plus à rien.']],
  leaves: [[.5, 'Trois feuilles, les mêmes parts d’outremer et de citron, trois façons de les poser.'], [8, 'Ici le vert est mélangé dans le couvercle : une seule couleur.'], [16, 'Là, du jaune seul, puis du bleu par-dessus une fois sec : un glacis.'], [26, 'Et sur papier mouillé, le bleu et le jaune se rencontrent sur la feuille.']],
  finger: [[.5, 'Trois lavis identiques. Le doigt passera sur chacun à un moment différent.'], [2, 'Tout de suite : la rigole se referme et se borde d’un liseré.'], [12, 'Le film devient satiné : c’est le bon moment, la trace reste nette.'], [22, 'Presque sec : le doigt ne fait presque plus rien. Tout est dans le moment.']],
  s1: [[.5, 'Une bande d’eau en biais, large, sans pigment.'], [1.4, 'La Sienne la traverse, puis l’outremer dans l’autre sens.'], [8, 'Je penche : les deux couleurs coulent l’une vers l’autre.'], [18, 'Dans l’autre sens maintenant. Elles se mêlent sans se confondre.'], [30, 'À plat. Là où elles se touchent, un gris vivant.']],
  s2: [[.4, 'Un lavis de céruléum et d’outremer, assez chargé.'], [2, 'J’attends. Le brillant disparaît, la feuille devient satinée.'], [6.8, 'C’est le moment : des gouttes d’eau claire dans le satiné.'], [12, 'L’eau repousse le pigment vers l’extérieur : des auréoles en dentelle.'], [24, 'Elles sèchent avec leur bord sombre. Personne ne les a dessinées.']],
  s3: [[.4, 'Une flaque riche d’outremer et de Sienne au centre.'], [1.2, 'Des gouttes d’eau claire tout autour, à un millimètre du bord.'], [6, 'Elles hésitent… puis un pont capillaire se forme et la couleur passe.'], [14, 'Je penche doucement : l’eau va et vient entre les gouttes.'], [30, 'Chaque goutte a reçu sa part de couleur. Le baiser de l’eau.']],
  p0: [[1, 'Un champ d’aurore, sauf une spirale de papier blanc : c’est elle la lumière.'], [22, 'Une deuxième eau dans les rubans : le pigment se sépare en ses couleurs.'], [52, 'Des pétales, chacun posé comme une goutte, qui se rencontrent au centre.'], [88, 'Le pinceau suit la spirale ; la réserve, personne ne la touche.'], [126, 'Un second ruban tourne dans l’autre sens.'], [162, 'Une couronne de lumière, au moment où la première perd son brillant.'], [188, 'Je m’arrête. Regarde l’eau voyager.']],
  p1: [[1, 'Des racines qui poussent vers le ciel : je commence par le champ, autour d’une réserve ovale.'], [22, 'Les rubans s’enroulent comme des racines inversées.'], [52, 'Les pétales se ramifient au rythme des lavis.'], [88, 'Une spirale fine, d’un seul souffle.'], [126, 'Un contre-courant de couleur.'], [162, 'La couronne se pose.'], [188, 'Le jardin continue de pousser sans moi.']],
  p2: [[1, 'L’œil de l’eau : une grande réserve ronde au centre.'], [22, 'Trois courants colorés tournent autour.'], [52, 'Des pétales comme des cils.'], [88, 'La spirale descend vers la pupille de papier.'], [126, 'Un second courant, à rebours.'], [162, 'Un anneau de lumière autour de l’iris.'], [188, 'L’œil regarde. À toi de le regarder.']],
  martin: [], averse: [], courant: [],
};
function aqParoles(s, lignes){
  if(!s || !lignes || !lignes.length || s.parle) return s;
  s.parle = true;
  let k = 0, t = 0; const old = s.update;
  s.update = function(dt, now){ old.call(s, dt, now); t += dt; while(k < lignes.length && t >= lignes[k][0]) peintreDit(lignes[k++][1]); };
  return s;
}

// Sommaire des pages peintes par le moteur (même forme que « pages » de aq-accueil.js : [id, titre, sous-titre]).
// Les pages fx de Prisme sont à l'interface (aq-prisme.js) ; elles restent listées par l'accueil.
const AQ_SOMMAIRE = {
  printemps: [['isle', 'L’Isle au petit matin', 'Brume et saules'], ['martin', 'Le martin-pêcheur', 'Le dos turquoise, la plongée'], ['wood', 'Après la pluie', 'Cuivre, mousse et quartz'], ['heron', 'Le guetteur blanc', 'Un héron en réserve'], ['averse', 'L’averse', 'Des gouttes sur un lavis frais'], ['sky', 'Le ciel renversé', 'Une mare, vue d’en haut'], ['courant', 'Le courant', 'Les eaux vives'], ['unplanned', 'La fleur de feu', 'Nuit bleue'], ['rain', 'Le sous-bois', 'Sur la piste de l’escargot']],
  etudes: [['blue', 'Le trait bleu', 'Le papier à demi mouillé'], ['leaves', 'Trois feuilles de chêne', 'Mélange, rencontre et glacis'], ['finger', 'La réserve au doigt', 'Retirer la couleur'], ['s1', 'La bande oblique', 'Outremer et Sienne'], ['s2', 'L’auréole satinée', 'La goutte claire'], ['s3', 'Le baiser de l’eau', 'Le pont capillaire']],
  prisme: [['p0', 'Sève des aurores', 'Spirale en réserve'], ['p1', 'Le jardin des racines inversées', 'Ramifications'], ['p2', 'L’œil de l’eau', 'Trois courants']],
  motifs: [['motif-rive', 'La rive aux saules', 'Brume du matin'], ['motif-moulin', 'Le vieux moulin', 'Pierre et eau calme'], ['motif-sous-bois', 'Les châtaigniers', 'Rayons d’automne'], ['motif-prairie', 'La prairie inondée', 'Ciel d’orage'], ['motif-nenuphars', 'Les nénuphars', 'Fleurs sur l’eau sombre'], ['motif-martin', 'Le guetteur bleu', 'Martin-pêcheur sur sa branche']],
};

// ---------- versions humides, comparaison ----------
async function cSaveWet(silent){if(state.study?.active)pausePainter(true);CARNET.contemplation=false;
  try {
    const blob = await engine.saveBlob(headerMeta());
    CARNET.compare.A = blob;CARNET.compare.B=null;
    CARNET.lastName = (state.study && state.study.name) || (CARNET.active ? CARNET_WORKS[CARNET.active].name : 'feuille');
    CARNET.lastWet = blob;
    if(!silent) toast('État humide conservé (A) : eau, pigments et couvercle.', null, 2000);
    updateCarnetUI();
  } catch(e){ if(!silent) toast('Conservation impossible : ' + (e.message || e), null, 2800); }
}
async function cVersion(dir){
  if(!CARNET.compare.A){ toast('Garde d’abord un état humide (A).', null, 1800); return; }
  if(state.study && state.study.active) pausePainter(true);if(Psy.active){Psy.paused=true;Psy.dirty=true;}
  toast('Je restaure A, j’incline à ' + (dir < 0 ? 'gauche' : 'droite') + ', puis je laisse l’eau travailler…', null, 2600);
  try {
    const { header, arrs } = await engine.readFile(CARNET.compare.A);
    engine.restore(header, arrs);
    state.userTiltX = dir * 0.46; state.userTiltY = -0.18;
    engine.tiltX = dir * 0.46; engine.tiltY = -0.18; engine.wake();
    const versionPaper=engine.paper;setTimeout(async () => {
      if(versionPaper!==engine.paper)return;try {
        const blob = await engine.saveBlob(headerMeta());
        CARNET.compare.B = blob;
        toast('Version B conservée après inclinaison ' + (dir < 0 ? 'gauche' : 'droite') + '.', null, 2200);
        updateCarnetUI();
      } catch(e){ toast('Version impossible : ' + (e.message || e), null, 2600); }
    }, 4200);
  } catch(e){ toast('Restauration impossible : ' + (e.message || e), null, 2800); }
}
async function cCompare(){
  if(!CARNET.compare.B)CARNET.compare.B=CARNET.compare.A;if(!CARNET.compare.A || !CARNET.compare.B){ toast('Conserve d’abord A et une version B.', null, 2000); return; }
  if(state.study && state.study.active) pausePainter(true);if(Psy.active){Psy.paused=true;Psy.dirty=true;}
  try {
    $('c-panel').classList.remove('show');if(!CARNET.compare.eng){
      const cv = $('compare-canvas');
      cv.classList.add('show');
      CARNET.compare.eng = new Engine(cv, { maxUndo:0, maxDim: engine.maxDim });
    }
    const e2 = CARNET.compare.eng;
    $('compare-canvas').classList.add('show');
    const a=await engine.readFile(CARNET.compare.A);engine.restore(a.header,a.arrs);engine.tiltX=-.36;engine.tiltY=0; const { header, arrs } = await engine.readFile(CARNET.compare.B);
    e2.resizeCanvas(); e2.restore(header, arrs);
    e2.zoom = engine.zoom; e2.panX = engine.panX; e2.panY = engine.panY; e2.tiltX=-engine.tiltX;e2.tiltY=engine.tiltY;
    e2.resW = engine.resW; e2.resH = engine.resH; e2.sheetPxW = engine.sheetPxW; e2.sheetPxH = engine.sheetPxH;
    e2.dirty = true; e2.prepareFrame();
    $('zoomAB').value=engine.zoom;$('cmp-split').value=50;CARNET.compare.active = true;
    $('compare-canvas').classList.add('show');
    $('c-split').classList.add('show'); $('c-compare-ui').classList.add('show');
    cSplit(0.5);
    cStatus('<b>Comparaison</b> · A à gauche, B à droite · même cadrage');
    toast('A à gauche, B à droite. Faites glisser le séparateur.', null, 2200);
  } catch(e){ toast('Comparaison impossible : ' + (e.message || e), null, 3000); }
}
function cSplit(v){
  CARNET.compare.split = Math.min(0.96, Math.max(0.04, v));
  $('compare-canvas').style.clipPath = 'inset(0 0 0 ' + (CARNET.compare.split*100).toFixed(1) + '%)';
  $('c-split').style.left = 'calc(' + (CARNET.compare.split*100).toFixed(1) + '% )';
}
function cQuitCompare(keepB){
  if(CARNET.compare.active){const e=CARNET.compare.eng;const paper=engine.paper;const a=engine.saveBlob(headerMeta()),b=e.saveBlob(headerMeta());a.then(x=>CARNET.compare.A=x);b.then(x=>CARNET.compare.B=x);if(keepB){engine.restore({simW:e.simW,simH:e.simH,seed:e.seed,zoom:e.zoom,panX:e.panX,panY:e.panY},e._stateArrays())}e._disposeSheet();keepB=false;touched=true;state.userTiltX=0;state.userTiltY=0;}
  CARNET.compare.active = false;
  $('compare-canvas').classList.remove('show');
  $('c-split').classList.remove('show'); $('c-compare-ui').classList.remove('show');
  if(keepB && CARNET.compare.B){
    engine.readFile(CARNET.compare.B).then(({ header, arrs }) => { engine.restore(header, arrs); engine.zoom = 1; engine.panX = 0; engine.panY = 0; toast('Version B reprise sur la feuille.', null, 1800); }).catch(()=>{});
  }
}
async function cResume(which){
  const blob = which === 'A' ? CARNET.compare.A : CARNET.compare.B;
  if(!blob){ toast('Aucune version ' + which + ' conservée.', null, 1600); return; }
  if(state.study && state.study.active) pausePainter(true);if(Psy.active){Psy.paused=true;Psy.dirty=true;}
  try { const { header, arrs } = await engine.readFile(blob); engine.restore(header, arrs); toast('Version ' + which + ' reprise.', null, 1600); }
  catch(e){ toast('Reprise impossible : ' + (e.message || e), null, 2400); }
}


// ---------- contemplation & démarrage du carnet ----------
function cContemplate(){choose(pages[0][0][0],true)}
function startNextCarnet(){let a=pages.flat().map(p=>p[0]).filter(id=>!id.startsWith('fx')||id==='fx0');launch(a[(a.indexOf(CARNET.active)+1)%a.length],true)}
function initCarnet(){
  document.querySelectorAll('#c-cover .c-work').forEach(b => b.addEventListener('click', () => startWork(b.dataset.work)));
  $('c-open-blank').addEventListener('click', () => choose('blank'));
  $('c-close-cover').addEventListener('click', () => { cClose(); $('c-panel').classList.remove('show'); });
  $('c-contemplate').addEventListener('click', cContemplate);
  $('btn-carnet').addEventListener('click', () => {
    cOpen();
  });
  $('cmp-split').addEventListener('input', e => cSplit(Number(e.target.value) / 100));
  $('c-pause-painter').addEventListener('click', () => {
    if(CARNET.active && state.study && state.study.active){if(state.study.paused)pausePainter(false);else takeHand()}
    else if(CARNET.active){ choose(CARNET.active); }
  });
  $('c-take-hand').addEventListener('click', takeHand);
  $('c-protect').addEventListener('click', toggleProtect);
  $('c-panel').addEventListener('pointerdown', e => e.stopPropagation());
  $('c-save-wet').addEventListener('click', () => cSaveWet(false));
  $('c-version-l').addEventListener('click', () => cVersion(-1));
  $('c-version-r').addEventListener('click', () => cVersion(1));
  $('c-compare').addEventListener('click', cCompare);
  $('c-resume-a').addEventListener('click', () => cResume('A'));
  $('c-resume-b').addEventListener('click', () => cResume('B'));
  $('c-export-oeuvre').addEventListener('click', () => { $('act-png').click(); });
  $('c-close-panel').addEventListener('click', () => $('c-panel').classList.remove('show'));
  $('cmp-a').addEventListener('click', () => cQuitCompare(false));
  $('cmp-b').addEventListener('click', () => cQuitCompare(true));
  $('cmp-tilt-l').addEventListener('click', () => { engine.tiltX = -0.4; engine.tiltY = -0.2; engine.wake(); });
  $('cmp-tilt-r').addEventListener('click', () => { engine.tiltX = 0.4; engine.tiltY = -0.2; engine.wake(); });
  $('cmp-quit').addEventListener('click', () => cQuitCompare(false));
  updateCarnetUI();
}
