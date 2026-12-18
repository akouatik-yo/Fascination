'use strict';
// aq-seance.js — « Mon tableau » : ta séance de peinture devient une partition, comme celles du peintre.
// Pendant que tu peins, chaque geste (trait, goutte, outil), chaque pente et chaque séchage sont notés à leur heure ;
// « Mon tableau » (Atelier → Fichiers) les pose sur la frise du compositeur générique (../artifice/compositeur.js) :
// déplacer, étirer, dupliquer, supprimer, puis rejouer la séance sur une feuille neuve. Le programme est gardé sur l'appareil.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : ../artifice/compositeur.js (facultatif : sans lui, pas de bouton), aq-atelier.js (inclin), aq-boucle.js (enfilage noté)
const seance = { t0: 0, elements: [], geste: null, n: 0, minuteries: [], comp: null, ouvert: false, lecture: false };
const SEANCE_PISTES = [{ id: 'traits', nom: 'Traits', court: 'Tr.' }, { id: 'gouttes', nom: 'Gouttes et outils', court: 'Go.' }, { id: 'pente', nom: 'Pente', court: 'Pe.' }, { id: 'sechage', nom: 'Séchage', court: 'Sé.' }];
const SEANCE_MAX = 400;   // gestes gardés au plus (les plus anciens partent)
// compacter une commande du moteur : nombres arrondis, tableaux de charge nuls remplacés par 0
function seanceCompacter(c){
  const o = {};
  for(const k in c){
    if(k === 'at' || k === 'auto') continue;
    const v = c[k];
    if(typeof v === 'number') o[k] = Math.round(v * 1000) / 1000;
    else if(Array.isArray(v)) o[k] = v.some(x => x) ? v.map(x => Math.round(x * 1000) / 1000) : 0;
    else o[k] = v;
  }
  return o;
}
function seanceDecompacter(o){ const c = { at: 0 }; for(const k in o) c[k] = o[k] === 0 && (k === 'load' || k === 'fill') ? ZERO12.slice() : Array.isArray(o[k]) ? o[k].slice() : o[k]; return c; }
function seanceMaintenant(){ if(!seance.t0) seance.t0 = performance.now(); return (performance.now() - seance.t0) / 1000; }
function seanceAjouter(piste, d){
  if(seance.lecture) return;
  seance.elements.push({ id: ++seance.n, t: Math.round(seanceMaintenant() * 100) / 100, piste, ancre: 'debut', d });
  if(seance.elements.length > SEANCE_MAX) seance.elements.shift();
}
// appelé par aq-gestes.js (début et fin d'un geste sur la feuille) et par l'enfilage du moteur (aq-boucle.js)
function seanceDebutGeste(tool){ if(seance.lecture) return; seance.geste = { t: seanceMaintenant(), tool, nom: TOOLNAMES[tool] || 'Geste', couleur: state.pigId >= 0 && tool === 'brush' ? (PIG_CSS[state.pigId] || '#7a8f9a') : '#9fb8c4', cmds: [] }; }
function seanceNoter(cmd){ const g = seance.geste; if(!g || seance.lecture || cmd.auto || g.cmds.length > 1500) return; g.cmds.push([Math.round((seanceMaintenant() - g.t) * 1000), seanceCompacter(cmd)]); }
function seanceFinGeste(annule){
  const g = seance.geste; seance.geste = null;
  if(!g || annule || !g.cmds.length) return;
  const duree = Math.max(0.15, g.cmds[g.cmds.length - 1][0] / 1000 + 0.05);
  const piste = g.tool === 'brush' ? 'traits' : 'gouttes';
  const nom = g.tool === 'brush' ? (state.loadName && state.pigId >= 0 ? 'Trait · ' + state.loadName : 'Trait d’eau') : g.nom;
  if(seance.lecture) return;
  seance.elements.push({ id: ++seance.n, t: Math.round(g.t * 100) / 100, piste, ancre: 'debut', d: { type: 'geste', nom, couleur: g.couleur, duree: Math.round(duree * 100) / 100, cmds: g.cmds } });
  if(seance.elements.length > SEANCE_MAX) seance.elements.shift();
}
function seanceNouvelle(){ seance.t0 = 0; seance.elements = []; seance.geste = null; }
function seanceDuree(el){ const d = el.d; return d.type === 'geste' ? d.duree : d.type === 'pente' ? 1.5 : 1; }
function seanceArreterMinuteries(){ seance.minuteries.forEach(clearTimeout); seance.minuteries = []; }
function seanceJouer(el, o){
  const d = el.d, retard = (o && o.retard) || 0;
  if(d.type === 'geste'){
    for(const [ms, c] of d.cmds) seance.minuteries.push(setTimeout(() => { if(c.sel){ if(engine.sel) engine.sel(c.x, c.y, { rayon: c.rayon, graine: c.graine, force: c.force }); } else engine.enqueue(seanceDecompacter(c)); engine.wake(); }, retard * 1000 + ms));
  } else if(d.type === 'pente'){ inclin.regler(d.x, d.y); }
  else if(d.type === 'sechage'){ state.drying = !!d.on; refreshTools(); }
  else if(d.type === 'frotter'){ const f = engine.frotterGomme || engine.rubGum; if(f) f.call(engine); }
}
function seanceAller(t){
  seanceArreterMinuteries();
  if(t <= 0.05){ engine.initSheet(sheetOptions()); engine.dryMul = 1; inclin.regler(0, 0); state.drying = false; refreshTools(); }
}
function seanceCreer(){
  if(seance.comp || typeof COMPOSITEUR === 'undefined') return seance.comp;
  seance.comp = COMPOSITEUR.creer({
    hote: $('mt-compo'), pistes: SEANCE_PISTES, disposition: 'empiler', cle: 'voyages-aquareve-tableau',
    libelles: { repere: 'repère', debut: 'début', element: 'geste', elements: 'gestes' },
    duree: seanceDuree, repere: () => 0,
    nom: (el) => el.d.nom || '', couleur: (el) => el.d.couleur || '#9fb8c4',
    jouer: seanceJouer, aller: seanceAller,
    accepte: (el, piste) => (el.d.type === 'geste' || el.d.type === 'frotter' ? piste === 'traits' || piste === 'gouttes' : el.d.type === 'pente' ? piste === 'pente' : piste === 'sechage'),
    surLecture: (e) => { seance.lecture = e === 'lecture'; if(e !== 'lecture') seanceArreterMinuteries(); },
    toutJouer: () => { seance.comp.lire(0); }
  });
  return seance.comp;
}
function seanceOuvrir(){
  closeMenus();
  if(!seanceCreer()){ toast('Le compositeur n’est pas chargé.', null, 2000); return; }
  if(seance.geste) seanceFinGeste();
  if(seance.elements.length){
    const fin = Math.max(...seance.elements.map(e => e.t + seanceDuree(e)));
    seance.comp.importer({ format: 'voyages-compositeur', version: 1, titre: 'Mon tableau · ' + stamp(), duree: Math.ceil(fin + 4), tempo: null, musique: null, elements: JSON.parse(JSON.stringify(seance.elements)), marqueurs: [], sections: [], hote: { aquareve: 1, papier: state.paper } });
  }
  seance.ouvert = true; document.body.classList.add('mt-open'); $('mon-tableau').hidden = false;
  seance.comp.activer(true); seance.comp.redessiner();
  if(!seance.elements.length) toast('Peins quelques gestes : ils viendront se poser ici, à leur heure.', null, 3200);
}
function seanceFermer(){ if(!seance.comp) return; seance.comp.activer(false); seance.ouvert = false; seance.lecture = false; seanceArreterMinuteries(); $('mon-tableau').hidden = true; document.body.classList.remove('mt-open'); }
// l'horloge : celle de la boucle d'image (aq-boucle.js), avant que la feuille n'avance
function mtMaj(dt){ if(seance.ouvert && seance.comp) seance.comp.maj(dt); }
function initSeance(){
  if(typeof COMPOSITEUR === 'undefined'){ $('act-tableau').hidden = true; return; }
  $('act-tableau').addEventListener('click', seanceOuvrir);
  $('mt-fermer').addEventListener('click', seanceFermer);
  $('mt-rejouer').addEventListener('click', () => { if(!seance.comp) return; unveil(); seance.comp.lire(0); });
  $('mt-vider').addEventListener('click', () => ask('Oublier les gestes notés depuis le début de la séance ?', () => { seanceNouvelle(); seance.comp?.nouveau('Mon tableau'); }));
  // la pente (quand le doigt lâche la bille, ou « À plat ») et le séchage
  $('tilt-disc').addEventListener('pointerup', () => seanceAjouter('pente', { type: 'pente', nom: 'Pente', couleur: '#8aa6a0', x: Math.round(state.userTiltX * 100) / 100, y: Math.round(state.userTiltY * 100) / 100 }));
  $('btn-flat').addEventListener('click', () => seanceAjouter('pente', { type: 'pente', nom: 'À plat', couleur: '#c6bfae', x: 0, y: 0 }));
  $('btn-dry').addEventListener('click', () => seanceAjouter('sechage', { type: 'sechage', nom: state.drying ? 'Sécher' : 'Séchage normal', couleur: '#d9a65b', on: state.drying }));
}
