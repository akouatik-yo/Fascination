/* La Compagnie du Grenier · gr-cartes.js : les cartes « Quand… alors… » (le moteur, sans DOM ni three).
 *
 *  const C = GR.cartes(M, R, { decor?, sons?, effets?, graine? })    à créer APRÈS GR.marche et GR.decor.brancher
 *    Il s'accroche à R.pas : rien à appeler à chaque image (C.pas(dt) ne sert qu'avec { envelopper:false }).
 *    C.essayer(idCarte)      joue la suite tout de suite, sans attendre le train ni les « seulement si »
 *    C.toucher(id)           le joueur touche une pièce (déclencheur « je touche »)
 *    C.signal(genre, ou, { train })     chat, bille… venus d'ailleurs
 *    C.etats[idCarte]        { n, t (dernier départ), attend, manque:null|'phrase' }
 *    C.compteur(cle) · C.oui(cle) · C.chatDort · C.horloge · C.obeissants() · C.cartesDe(id) · C.onDeclenche(fn)
 *
 *  Une carte : { id, nom, quand:{t,ou,v}, si:[{t,ou?,v}], alors:[{t,ou,v,delai}], etage, memo }.
 *  « ou » = identifiant (objet, nœud, voie, train), ou un rôle ('pedale', 'rue', 'train'…), ou null (n'importe lequel).
 *  Protégé : ce qui pourrait gêner un train ATTEND (voie libre, train arrêté) ; jamais plus de 20 actions par seconde.
 */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {};
const TIC = 1 / 30, DEBIT = 20, ATTENTE_MAX = 30;
const REGARDE = ['passe', 'arrive', 'repart', 'vitesse', 'poids'];

/* un rôle → les modèles qui le tiennent */
const ROLES = {
  pedale: ['pedale', 'cellule', 'pedale-poids', 'pedale-vite'], aiguillage: ['cabine-aiguillage'], barriere: ['passage', 'barriere-auto'],
  cloche: ['cloche-gare', 'passage', 'clocher', 'gong'], phare: ['phare'], mortier: ['feu-artifice'], fanfare: ['fanfare'], gare: ['gare', 'halte', 'grande-gare'],
  elan: ['elan'], quai: ['quai-fret', 'gare'], pont: ['pont-levis'], plume: ['plume'], theiere: ['theiere'], mairie: ['mairie'],
  compteur: ['compteur'], minuteur: ['minuteur', 'sablier'], depot: ['depot'], ardoise: ['memoire'],
};
const VIRTUELS = ['compteur', 'minuteur', 'ardoise', 'memoire']; // marchent même sans pièce posée
let parModele = null;
const piece = (id) => { if (!parModele) { parModele = {}; for (const p of (GR.catalogue && GR.catalogue.pieces) || []) parModele[p.id] = p; } return parModele[id]; };
const tientRole = (modele, role) => role === 'rue' ? !!(piece(modele) && piece(modele).actions.indexOf('lumiere') >= 0 && modele !== 'phare') : ROLES[role] ? ROLES[role].indexOf(modele) >= 0 : modele === role;
const estId = (s) => /^[ovnt]\d+$/.test(s);
/* toutes les choses du monde que désigne « ou » */
function cibles(M, ou) {
  if (ou === null || ou === undefined) return [];
  if (M.objets[ou] || M.noeuds[ou] || M.voies[ou] || M.trains[ou]) return [ou];
  if (estId(ou)) return [];
  const l = [];
  if (ou === 'aiguillage') for (const k in M.noeuds) if (M.noeuds[k].genre === 'aiguille') l.push(k);
  for (const k in M.objets) if (tientRole(M.objets[k].modele, ou)) l.push(k);
  for (const k in M.voies) if (tientRole(M.voies[k].genre, ou)) l.push(k);
  return l;
}
/* l'identifiant « recherché » correspond-il à la chose « id » ? */
function colle(M, ou, id) {
  if (ou === null || ou === undefined || ou === id) return true;
  if (id === null || id === undefined || estId(ou)) return false;
  if (M.objets[id]) return tientRole(M.objets[id].modele, ou);
  if (M.noeuds[id]) return ou === 'aiguillage' && M.noeuds[id].genre === 'aiguille';
  if (M.voies[id]) return tientRole(M.voies[id].genre, ou);
  return ou === 'train' && !!M.trains[id];
}

GR.cartes = function (M, R, opt) {
  opt = opt || {};
  const C = { etats: {}, chatDort: true }, rnd = GR.hasard(opt.graine || 11);
  const decor = () => opt.decor || GR.decor, sons = () => opt.sons || null, effets = () => opt.effets || null;
  const file = [], plus_tard = [], debit = [], minuteries = {}, suiveurs = [];
  let cible_t = R.t + TIC, fourni = R.t, nuit = estNuit(), heure = h24(M.reglages.heure), saison = M.reglages.saison, pluie = !!M.reglages.pluie, premier = true, nTic = 0;
  C.horloge = heure;
  function h24(h) { return (((h === undefined || h === null ? 15 : +h) % 24) + 24) % 24; }
  function estNuit() { const h = h24(M.reglages.heure); return h >= 20 || h < 6; }
  const protege = () => M.reglages.protege !== false;
  const etat = (c) => C.etats[c.id] || (C.etats[c.id] = { n: (c.memo && c.memo.n) || 0, t: -999, attend: false, manque: null });

  /* ── les mémoires : rangées dans la première carte qui les cite, donc enregistrées avec M.cartes ── */
  const volant = {};
  const cite = (c, cle) => (c.quand && c.quand.ou === cle) || (c.si || []).some(s => s.ou === cle || s.v === cle) || (c.alors || []).some(a => a.ou === cle);
  const porteuse = (cle) => M.cartes.find(c => cite(c, cle));
  const lire = (cle) => { for (const c of M.cartes) if (c.memo && c.memo.m && cle in c.memo.m) return c.memo.m[cle]; return volant[cle]; };
  const ecrire = (cle, v) => { for (const c of M.cartes) if (c.memo && c.memo.m && cle in c.memo.m) { c.memo.m[cle] = v; return; } const c = porteuse(cle); if (c) { c.memo = c.memo || {}; (c.memo.m = c.memo.m || {})[cle] = v; } else volant[cle] = v; };
  /* un compteur désigné par son rôle ou par sa pièce est le même */
  const cle = (ou) => { if (ou === null || ou === undefined) return 'compteur'; if (M.objets[ou]) return ou; const l = cibles(M, ou); return l.length ? l[0] : ou; };
  C.compteur = (ou) => lire(cle(ou)) | 0;
  C.oui = (ou) => !!lire(cle(ou));
  C.onDeclenche = (fn) => { suiveurs.push(fn); };

  /* ── le monde vu par les cartes ── */
  const idsTrains = () => Object.keys(M.trains);
  const interne = (id) => R._ && R._.trouver(id);
  const vit = (id) => R.trains[id] ? Math.abs(R.trains[id].v) : 0;
  const masse = (id) => { const t = M.trains[id]; if (!t) return 0; let m = 0; for (const v of t.vehicules || []) { try { m += GR.mecanique(v).masse; } catch (e) { m += 100; } } return m; };
  function ou3(id, idTrain) { // où cela se passe, pour le son et les effets
    const o = M.objets[id]; if (o) return { x: o.x, y: (o.y || 0) + 6, z: o.z };
    const n = M.noeuds[id]; if (n && n.position) return { x: n.position[0], y: n.position[1] + 3, z: n.position[2] };
    const t = R.trains[idTrain || id]; if (t && t.vehicules[0]) { const v = t.vehicules[0]; return { x: v.x, y: v.y + 6, z: v.z }; }
    return null;
  }
  function longueurDe(idVoie) { const c = GR.voies.courbe(M, idVoie); return c ? c.longueur : 0; }
  function voieLibre(id, sauf) { // personne sur la pièce, le nœud ou la voie
    const pris = (v, s) => { const t = R.occupe(v, s); return t && t !== sauf; };
    if (M.noeuds[id]) return (M.noeuds[id].voies || []).every(b => { if (!M.voies[b.id]) return true; const L = longueurDe(b.id), s = b.s !== undefined ? b.s : b.bout ? L - 1 : 1; return !pris(b.id, s); });
    if (M.voies[id]) { const L = longueurDe(id); for (let s = 1; s < L; s += 10) if (pris(id, s)) return false; return !pris(id, L - 1); }
    const p = R.points[id]; if (p) return !pris(p.voie, p.s) && !pris(p.voie, Math.max(0, p.s - 12)) && !pris(p.voie, p.s + 12);
    return true;
  }
  const son = (quoi, id) => { const S = sons(); if (!S) return; if (quoi) S.jouer(quoi); else if (S.objet) S.objet(id); };
  const effet = (genre, p, o) => { const E = effets(); if (E && p) E.emettre(genre, Object.assign({ force: .6 }, p, o)); };
  const bouger = (id) => { const D = decor(); if (D && D.declencher && M.objets[id]) D.declencher(id); };
  const activer = (id, v) => { const D = decor(); if (D && D.activer && M.objets[id]) D.activer(id, v); };

  /* ── conditions ── */
  const wagonsDe = (id) => ((M.trains[id] && M.trains[id].vehicules) || []).slice(1);
  function vraie(s, ev, c) {
    const t = ev.train || idsTrains()[0];
    switch (s.t) {
      case 'train-est': return !!ev.train && (s.v === 'le premier train' || s.v === undefined || s.v === null ? ev.train === idsTrains()[0] : ev.train === s.v || (M.trains[ev.train] || {}).nom === s.v);
      case 'wagon-est': return !!t && wagonsDe(t).some(w => w.modele === s.v);
      case 'charge': return !!t && wagonsDe(t).some(w => w.charge !== false);
      case 'vide': return !!t && wagonsDe(t).every(w => w.charge === false);
      case 'nuit': return estNuit();
      case 'compteur': return C.compteur(s.ou) >= (s.v === undefined ? 1 : +s.v);
      case 'aiguille-a': { const l = cibles(M, s.ou || 'aiguillage').filter(k => M.noeuds[k]); return l.length > 0 && M.noeuds[l[0]].etat === (s.v || 1); }
      case 'memoire': return C.oui(s.ou || (typeof s.v === 'string' ? s.v : 'ardoise'));
      case 'voie-libre': { const l = cibles(M, s.ou || s.v); return l.every(k => voieLibre(k)); }
      case 'chat-dort': return C.chatDort === (s.v !== false);
      case 'une-fois-sur': return rnd() * (s.v || 2) < 1;
      case 'au-plus': return etat(c).n < (s.v || 1);
      case 'apres': return R.t - etat(c).t >= (s.v || 5);
    }
    return true;
  }

  /* ── déclencheurs ── */
  function lever(t, id, ev) { file.push(Object.assign({ genre: t, id: id === undefined ? null : id }, ev)); }
  function declenche(c, ev) {
    const q = c.quand; if (!q || q.t !== ev.genre) return false;
    switch (ev.genre) {
      case 'heure': { const v = h24(q.v); return ev.avant < ev.apres ? v > ev.avant && v <= ev.apres : v > ev.avant || v <= ev.apres; }
      case 'compte': return cle(q.ou) === ev.id && ev.avant < (q.v || 1) && ev.apres >= (q.v || 1);
      case 'plein': return q.ou === ev.id || colle(M, q.ou, ev.id);
      case 'vitesse': return colle(M, q.ou, ev.id) && ev.v > (q.v || 35);
      case 'poids': return colle(M, q.ou, ev.id) && ev.m > (q.v || 600);
      case 'saison': return !q.v || q.v === ev.v;
      case 'siffle': { if (q.ou === null || q.ou === undefined || q.ou === ev.train) return true; const o = M.objets[q.ou]; return !!(o && ev.x !== undefined && Math.hypot(o.x - ev.x, o.z - ev.z) < 30); }
      case 'passe': case 'arrive': case 'repart': case 'aiguille': case 'touche': case 'bille': return colle(M, q.ou, ev.id);
      default: return q.ou === null || q.ou === undefined || q.ou === ev.train || colle(M, q.ou, ev.id);
    }
  }
  function lancer(c, ev, essai) {
    const E = etat(c);
    if (!essai) {
      // une fois par passage : la carte ne se relance pas dans la demi-seconde
      if (R.t - E.t < .5) return;
      for (const s of c.si || []) if (!vraie(s, ev, c)) return;
    }
    E.n++; E.t = R.t; c.memo = c.memo || {}; c.memo.n = E.n;
    for (const a of c.alors || []) plus_tard.push({ c, a, ev, at: R.t + (+a.delai || 0), limite: R.t + (+a.delai || 0) + ATTENTE_MAX });
    for (let i = 0; i < suiveurs.length; i++) suiveurs[i](c, ev);
  }
  C.essayer = (id) => {
    const c = M.cartes.find(k => k.id === id); if (!c) return false;
    const q = c.quand || {}, l = cibles(M, q.ou), pres = l.length ? ou3(l[0]) : null; let train = M.trains[q.ou] ? q.ou : null;
    if (!train) { let d = 1e9; for (const t of idsTrains()) { const p = ou3(t); if (!p) continue; const e = pres ? Math.hypot(p.x - pres.x, p.z - pres.z) : 0; if (e < d) { d = e; train = t; } } }
    debit.length = 0; lancer(c, { genre: q.t, id: l[0] || null, train }, true); return true;
  };
  C.toucher = (id) => { bouger(id); lever('touche', id); };
  C.signal = (genre, ou, info) => lever(genre, ou, info);

  /* ── les trains que vise une action ── */
  function trainsVises(a, ev) {
    if (M.trains[a.ou]) return [a.ou];
    if (ev.train && M.trains[ev.train]) return [ev.train];
    const l = cibles(M, a.ou).map(k => ou3(k)).filter(Boolean);
    if (l.length) { const pres = idsTrains().filter(t => { const p = ou3(t); return p && l.some(q => Math.hypot(p.x - q.x, p.z - q.z) < 25); }); if (pres.length) return pres; }
    return idsTrains().slice(0, a.ou === 'train' || a.ou === 'depot' ? 1 : 99);
  }
  const consigne = (id, k, duree) => { const T = interne(id); if (!T || T.main) return; const base = M.trains[id].consigne === undefined ? .55 : M.trains[id].consigne; R.conduire(id, { auto: true, consigne: Math.max(0, Math.min(1, base * k)) }); minuteries['consigne:' + id] = { at: R.t + duree, fn: () => { const U = interne(id); if (U && !U.main && M.trains[id]) R.conduire(id, { auto: true, consigne: M.trains[id].consigne === undefined ? .55 : M.trains[id].consigne }); } }; };
  /* un train n'est pas arrêté (ni retourné) sans répit : des cartes bavardes ne doivent pas le clouer sur place */
  const reposes = {};
  const repos = (k, s) => { if (R.t < (reposes[k] || 0)) return false; reposes[k] = R.t + s; return true; };
  const arreterDoux = (id, s) => { if (!repos('stop:' + id, s + 8)) return; const T = interne(id); if (T && T.pause > 0) T.pause = Math.max(T.pause, s); else R.arreter(id, s); };
  const conduit = (id) => { const T = interne(id); return !!(T && T.main); };
  /* on écrit dans le nœud sans passer par « noeud= » : la marche referait tout le réseau (et oublierait les gares déjà faites).
     La valeur est lue en direct par les trains et s'enregistre avec M.noeuds. */
  function aiguiller(id, v) { const n = M.noeuds[id]; n.fixe = true; R.aiguilles[id] = v; if (n.etat !== v) { n.etat = v; lever('aiguille', id); } }
  /* un pont levé redescend tout seul : personne ne reste coincé parce qu'une carte « baisse » manque */
  const baisserPont = (k) => { const o = M.objets[k]; if (o) { o.etat = { a: 0 }; activer(k, false); } };
  const changer = (id, vehicules) => { M.faire({ op: 'train=', id, champs: { vehicules }, sansTrace: true }); };
  const arretee = (id) => vit(id) < 1;

  /* ── une action : rend true (faite), false (attend), ou une phrase (impossible) ── */
  function faire(c, a, ev) {
    const t = a.t, l = cibles(M, a.ou), prot = protege();
    const TRAINS = ['arrete', 'repart', 'ralentit', 'accelere', 'demi-tour', 'charge', 'decharge', 'decroche', 'attelle'];
    const memoire = ['compte', 'remise', 'demarrer', 'cocher', 'decocher'].indexOf(t) >= 0;
    if (!l.length && a.ou !== null && a.ou !== undefined && a.ou !== 'train' && !memoire && ['nuit', 'jour', 'appelle-grue'].indexOf(t) < 0 && TRAINS.indexOf(t) < 0) return estId(a.ou) ? 'La pièce n’est plus là.' : 'Il manque une pièce à relier.';
    if (estId(a.ou) && !l.length) return 'La pièce n’est plus là.';
    switch (t) {
      case 'aiguille': {
        let fait = false;
        for (const k of l) {
          const id = M.noeuds[k] ? k : noeudPres(k); const n = M.noeuds[id]; if (!n) return 'Cet aiguillage n’est plus là.';
          const nb = Math.max(1, n.voies.length - 1), v = a.v === undefined || a.v === 'alterner' ? (n.etat || 1) % nb + 1 : Math.min(nb, +a.v || 1);
          if (prot && !voieLibre(id)) return false;
          aiguiller(id, v);
          effet('etincelles', ou3(id), { force: .15 }); fait = true;
        }
        son('clic'); return fait || 'Cet aiguillage n’est plus là.';
      }
      case 'arrete': { for (const id of trainsVises(a, ev)) arreterDoux(id, +a.v || 3); for (const k of l) bouger(k); return true; }
      case 'repart': { for (const id of trainsVises(a, ev)) { const T = interne(id); if (T && !T.main) { if (T.pause > .05) T.pause = .05; if (M.trains[id].consigne === 0) M.faire({ op: 'train=', id, champs: { consigne: .55 }, sansTrace: true }); R.conduire(id, { auto: true, consigne: M.trains[id].consigne }); } } for (const k of l) bouger(k); return true; }
      case 'ralentit': for (const id of trainsVises(a, ev)) consigne(id, .45, +a.v || 4); for (const k of l) bouger(k); return true;
      case 'accelere': for (const id of trainsVises(a, ev)) { consigne(id, 1.7, +a.v || 4); effet('etincelles', ou3(id)); } for (const k of l) bouger(k); return true;
      case 'demi-tour': {
        const vises = trainsVises(a, ev);
        if (prot && vises.some(id => !arretee(id))) { for (const id of vises) R.arreter(id, 2); return false; }
        for (const id of vises) if (repos('tour:' + id, 8)) R.retourner(id); for (const k of l) bouger(k); return true;
      }
      case 'siffle': { if (l.length && !M.trains[a.ou] && a.ou !== 'train') { for (const k of l) { bouger(k); son(null, k); effet('vapeur', ou3(k)); const p = ou3(k); if (p) lever('siffle', null, { x: p.x, z: p.z }); } return true; } for (const id of trainsVises(a, ev)) { const S = sons(); if (S && S.sifflet) S.sifflet(id); R.conduire(id, { sifflet: true }); } return true; }
      case 'lumiere': {
        for (const k of l) { const o = M.objets[k]; if (!o) continue;
          if (a.v === 'clignoter') { for (let i = 0; i < 6; i++) minuteries['lum:' + k + ':' + i] = { at: R.t + i * .5, fn: () => { activer(k, !(i & 1)); bouger(k); } }; continue; }
          const oui = a.v === 'off' ? false : a.v === 'bascule' ? o.etat !== 'on' : true; o.etat = oui ? 'on' : 'off'; if (o.etat === 'off') o.etat = { a: 0 }; activer(k, oui); bouger(k);
        }
        return true;
      }
      case 'musique': for (const k of l) { bouger(k); son(null, k); effet('coeurs', ou3(k), { force: .2 }); } return true;
      case 'barriere': for (const k of l) { const o = M.objets[k]; if (!o) continue; const bas = a.v !== 'haute'; o.etat = { a: bas ? 1 : 0 }; activer(k, bas); minuteries['bar:' + k] = { at: R.t + 6, fn: () => { if (M.objets[k]) { delete M.objets[k].etat; activer(k, false); } } }; } return true;
      case 'cloche': for (const k of l) bouger(k); son('cloche'); return true;
      case 'lever': case 'baisser': {
        if (t === 'lever' && prot && l.some(k => !voieLibre(k))) return false;
        for (const k of l) { const o = M.objets[k]; if (!o) continue; o.etat = t === 'lever' ? 'leve' : { a: 0 }; activer(k, t === 'lever'); bouger(k);
          if (t === 'lever') minuteries['pont:' + k] = { at: R.t + 15, fn: () => baisserPont(k) }; else delete minuteries['pont:' + k]; }
        son('clic'); return true;
      }
      case 'monter': case 'descendre': {
        for (const k of l) {
          const v = M.voies[k]; if (v && v.genre === 'ascenseur') { if (prot && (R.occupe(k, 1) || R.occupe(k, longueurDe(k) - 1))) return false; const L = R.leves[k] || (R.leves[k] = { h: 0, cible: 0 }); L.cible = t === 'monter' ? v.leve : 0; } else bouger(k);
        }
        return true;
      }
      case 'tirer': { for (const k of l) { bouger(k); if (R.tirer && R.tirer(k)) continue; /* un vrai canon, chargé */ const p = ou3(k); effet('explosion', p, { force: .35 }); effet('confettis', p); if (!prot && p) for (const id of idsTrains()) { const q = ou3(id); if (q && Math.hypot(q.x - p.x, q.z - p.z) < 22) R.pousser(id + ':0', [9000, 14000, 0]); } else if (p) for (const id of trainsVises(a, ev)) consigne(id, 1.6, 3); } son('choc'); return true; }
      case 'lache': case 'tomber': for (const k of l) { bouger(k); effet('poussiere', ou3(k)); const o = M.objets[k]; if (o && /bille/.test(o.modele)) minuteries['bille:' + k] = { at: R.t + 1.2, fn: () => lever('bille', k) }; } son('pose'); return true;
      case 'eau': for (const k of l) { bouger(k); activer(k, true); effet('gouttes', ou3(k)); effet('embrun', ou3(k)); } return true;
      case 'neige': for (const k of l) { bouger(k); for (let i = 0; i < 4; i++) effet('neige', ou3(k)); } return true;
      case 'fumee': if (M.trains[a.ou] || a.ou === 'train' || !l.length) { for (const id of trainsVises(a, ev)) effet('fumee', ou3(id), { force: 1 }); } else for (const k of l) { bouger(k); effet('fumee', ou3(k), { force: 1 }); } return true;
      case 'feu-artifice': for (const k of l) { bouger(k); const p = ou3(k); if (p) { effet('artifice', { x: p.x, y: p.y + 24, z: p.z }); effet('confettis', p); } } son('choc'); return true;
      case 'photo': for (const k of l) { bouger(k); effet('etoiles', ou3(k), { force: .3 }); } son('clic'); C.photo = R.t; return true;
      case 'appelle-grue': R.remettre(); for (const k of l) bouger(k); return true;
      case 'charge': case 'decharge': {
        const vises = trainsVises(a, ev), plein = t === 'charge';
        if (vises.some(conduit)) return false;
        if (vises.some(id => !arretee(id))) { if (ev.genre !== 'arrive') for (const id of vises) arreterDoux(id, 3); return false; }
        for (const id of vises) { const v = M.trains[id].vehicules; if (v.slice(1).some(w => (w.charge !== false) !== plein)) changer(id, v.map((w, i) => i ? Object.assign({}, w, { charge: plein }) : w)); effet('poussiere', ou3(id)); }
        for (const k of l) bouger(k); son('pose'); return true;
      }
      case 'decroche': case 'attelle': {
        const id = trainsVises(a, ev)[0]; if (!id) return 'Il n’y a pas encore de train.';
        if (conduit(id)) return false;
        if (!arretee(id)) { arreterDoux(id, 3); return false; }
        const v = M.trains[id].vehicules.slice(), memo = c.memo || (c.memo = {}), garage = memo.garage || (memo.garage = []);
        if (t === 'decroche') { if (v.length < 2) return 'Ce train n’a plus de wagon.'; garage.push(v.pop()); }
        else {
          if (v.length >= 8) return 'Ce train est déjà bien assez long.';
          let total = 0, pris = 16; for (const k in M.voies) total += longueurDe(k); for (const k of idsTrains()) pris += (R.trains[k] && R.trains[k].longueur) || 0;
          if (prot && pris > total * .5) return 'Le réseau est trop petit pour un wagon de plus.';
          v.push(garage.pop() || GR.copie(v.length > 1 ? v[v.length - 1] : { modele: 'voyageurs' }));
        }
        changer(id, v); for (const k of l) bouger(k); son('clic'); return true;
      }
      case 'tourner': { const vises = idsTrains().filter(id => { const p = ou3(id); return p && l.some(k => { const q = ou3(k); return q && Math.hypot(p.x - q.x, p.z - q.z) < 14; }); }); if (prot && vises.some(id => !arretee(id))) { for (const id of vises) arreterDoux(id, 2); return false; } for (const k of l) bouger(k); for (const id of vises) R.retourner(id); return true; }
      case 'nuit': case 'jour': M.faire({ op: 'reglage', champs: { heure: t === 'nuit' ? 22 : 14 }, sansTrace: true }); return true;
      case 'souffler': for (const k of l) { bouger(k); activer(k, true); effet('poussiere', ou3(k)); effet('feuilles', ou3(k)); } return true;
      case 'relais': for (const k of l) { bouger(k); minuteries['relais:' + k] = { at: R.t + .3, fn: () => lever('touche', k, { train: ev.train }) }; } return true;
      case 'hasard': for (const k of l) { if (M.noeuds[k]) { const n = M.noeuds[k]; if (prot && !voieLibre(k)) return false; aiguiller(k, 1 + (rnd() * (n.voies.length - 1) | 0)); } else { bouger(k); if (rnd() < .5) lever('touche', k, { train: ev.train }); } } return true;
      case 'compte': case 'remise': { const k = cle(a.ou), av = C.compteur(k), ap = t === 'remise' ? 0 : av + 1; ecrire(k, ap); bouger(k); if (t === 'compte') lever('compte', k, { avant: av, apres: ap, train: ev.train }); return true; }
      case 'demarrer': { const k = cle(a.ou); minuteries['min:' + k] = { at: R.t + (+a.v || 12), fn: () => lever('plein', k) }; bouger(k); return true; }
      case 'cocher': case 'decocher': { const k = cle(a.ou); ecrire(k, t === 'cocher'); bouger(k); return true; }
    }
    return 'Cette action n’existe pas.';
  }
  function noeudPres(idObjet) { const o = M.objets[idObjet]; let m = null, d = 1e9; if (o) for (const k in M.noeuds) { const n = M.noeuds[k]; if (n.genre !== 'aiguille' || !n.position) continue; const e = Math.hypot(n.position[0] - o.x, n.position[2] - o.z); if (e < d) { d = e; m = k; } } return m; }

  /* ── ce que raconte la marche ── */
  function entendre(e) {
    const id = e.ids && e.ids[0], tr = e.ids && e.ids[1];
    switch (e.genre) {
      case 'capteur': {
        const pt = R.points[id], arret = pt && pt.role && pt.role.arret;
        if (e.tete) { lever('passe', id, { train: tr }); if (!arret) lever('arrive', id, { train: tr }); lever('vitesse', id, { train: tr, v: vit(tr) }); lever('poids', id, { train: tr, m: masse(tr) }); }
        if (e.queue && !arret) lever('repart', id, { train: tr });
        break;
      }
      case 'gare': lever('arrive', id, { train: tr }); break;
      case 'depart': lever('repart', id, { train: tr }); break;
      case 'sifflet': lever('siffle', null, { train: id, x: e.x, z: e.z }); break;
      case 'deraille': case 'envol': case 'atterrit': lever(e.genre, null, { train: id }); break;
      case 'choc': if (!C._choc || R.t - C._choc > 1) { C._choc = R.t; lever('choc', null, { train: id }); } break;
      case 'aiguille': lever('aiguille', id, { train: tr }); break;
    }
  }
  const finEcoute = R.ecouter(entendre);
  const finMonde = M.ecouter((op) => {
    if (op.op === 'noeud=' && op.champs && op.champs.etat !== undefined) lever('aiguille', op.id);
    else if (op.op === 'carte-') delete C.etats[op.id];
  });

  /* ── veiller : l'heure, la pluie, le chat, les voies-pièces, les minuteurs ── */
  const surVoie = {};
  function veiller() {
    const n = estNuit(); if (n !== nuit || premier && n) lever(n ? 'nuit' : 'jour', null); nuit = n;
    const h = h24(M.reglages.heure); if (h !== heure) { lever('heure', null, { avant: C.horloge, apres: h }); C.horloge = h; heure = h; }
    else if (!M.reglages.temps) { const av = C.horloge; C.horloge = h24(av + TIC / 60); /* sans gr-temps (essais) : l'horloge des cartes va seule */ if (Math.floor(av * 4) !== Math.floor(C.horloge * 4)) lever('heure', null, { avant: Math.floor(av * 4) / 4 - .01 < 0 ? 0 : Math.floor(av * 4) / 4, apres: Math.floor(C.horloge * 4) / 4 }); }
    if (M.reglages.saison !== saison) { saison = M.reglages.saison; lever('saison', null, { v: saison }); }
    if (!!M.reglages.pluie !== pluie) { pluie = !!M.reglages.pluie; if (pluie) lever('pluie', null); }
    if (nTic % 6 === 0) {
      for (const id in R.trains) { const v = R.trains[id].voie; if (surVoie[id] !== v) { surVoie[id] = v; const g = v && M.voies[v] && M.voies[v].genre; if (g && g !== 'libre' && !premier) { lever('passe', v, { train: id }); lever('vitesse', v, { train: id, v: vit(id) }); } } }
      // le chat dort, s'éveille, et regarde passer les trains
      if (rnd() < (C.chatDort ? .006 : .02)) C.chatDort = !C.chatDort;
      for (const k in M.objets) { const o = M.objets[k]; if (o.modele !== 'chat') continue; for (const id in R.trains) { const v = R.trains[id].vehicules[0]; if (v && Math.hypot(v.x - o.x, v.z - o.z) < 16 && Math.abs(v.y - (o.y || 0)) < 14 && !(R.t - (o._vu || -99) < 45)) { o._vu = R.t; C.chatDort = false; bouger(k); lever('chat', k, { train: id }); } } }
    }
    // une pièce trop loin des rails pour que la marche la voie : elle regarde quand même passer les trains
    if (nTic % 6 === 0) for (const c of M.cartes) { const q = c.quand || {}; if (REGARDE.indexOf(q.t) < 0 || q.ou === null || q.ou === undefined) continue; for (const k of cibles(M, q.ou)) if (M.objets[k] && !R.points[k]) guetter(k); }
    // « c'est prêt » : une pièce qui attend ce signal et que personne ne lance bat toute seule
    if (nTic % 15 === 0) for (const c of M.cartes) {
      if (!c.quand || c.quand.t !== 'plein') continue; const k = cle(c.quand.ou);
      if (!minuteries['min:' + k] && !M.cartes.some(d => (d.alors || []).some(a => a.t === 'demarrer' && cle(a.ou) === k))) minuteries['min:' + k] = { at: R.t + (+c.quand.v || 35), fn: () => lever('plein', k) };
    }
    if (nTic % 30 === 0) for (const c of M.cartes) verifier(c);
    premier = false;
  }
  const presence = {}, guette = {};
  function guetter(k) {
    if (guette[k] === nTic) return; guette[k] = nTic; const o = M.objets[k]; let la = null;
    for (const id in R.trains) { const v = R.trains[id].vehicules[0]; if (v && v.etat !== 'range' && Math.hypot(v.x - o.x, v.z - o.z) < (presence[k] === id ? 30 : 24) && Math.abs(v.y - (o.y || 0)) < 20) { la = id; if (presence[k] === id) break; } }
    const avant = presence[k]; if (la === avant) return; presence[k] = la;
    if (avant) lever('repart', k, { train: avant });
    if (la && !premier) { lever('passe', k, { train: la }); lever('arrive', k, { train: la }); lever('vitesse', k, { train: la, v: vit(la) }); lever('poids', k, { train: la, m: masse(la) }); }
  }
  /* ce qui manque à une carte, dit doucement */
  const presDesRails = (o) => { const r = {}; for (const k in M.voies) { const c = GR.voies.courbe(M, k); if (!c) continue; c.proche(o.x, o.y || 0, o.z, r); const g = c.en(r.s, {}); if (Math.hypot(g.x - o.x, g.z - o.z) < 24 && Math.abs(g.y - (o.y || 0)) < 20) return true; } return false; };
  function verifier(c) {
    const E = etat(c); let m = null; const q = c.quand || {};
    if (q.ou !== null && q.ou !== undefined && q.ou !== 'train' && VIRTUELS.indexOf(q.ou) < 0 && !cibles(M, q.ou).length) m = estId(q.ou) ? 'La pièce n’est plus là.' : 'Il manque une pièce à relier.';
    else if (REGARDE.indexOf(q.t) >= 0 && M.objets[q.ou] && !R.points[q.ou] && !presDesRails(M.objets[q.ou])) m = 'Rapproche cette pièce d’une voie.';
    else for (const a of c.alors || []) if (estId(a.ou) && !cibles(M, a.ou).length) m = 'La pièce n’est plus là.';
    if (m) E.manque = m; else if (E.manque && E.manqueQui !== 'action') E.manque = null;
    E.manqueQui = m ? 'carte' : E.manqueQui;
  }
  C.verifier = () => { for (const c of M.cartes) verifier(c); };

  function tic() {
    nTic++; veiller();
    for (const k in minuteries) if (minuteries[k].at <= R.t + 1e-6) { const m = minuteries[k]; delete minuteries[k]; m.fn(); }
    // deux tours : un « compte » levé ici déclenche au tic suivant, jamais en boucle sans fin
    const evs = file.splice(0);
    for (const ev of evs) for (const c of M.cartes) if (declenche(c, ev)) lancer(c, ev);
    if (!plus_tard.length) { for (const k in C.etats) C.etats[k].attend = false; return; }
    while (debit.length && R.t - debit[0] >= 1) debit.shift();
    for (const k in C.etats) C.etats[k].attend = false;
    const lot = plus_tard.splice(0);
    for (const x of lot) {
      if (x.at > R.t + 1e-6 || x.reessai > R.t) { plus_tard.push(x); if (x.reessai) etat(x.c).attend = true; continue; }
      if (M.cartes.indexOf(x.c) < 0) continue;
      if (debit.length >= DEBIT) continue; // le surplus est ignoré
      let r; try { r = faire(x.c, x.a, x.ev); } catch (e) { r = 'Ça a coincé.'; C.erreur = e; }
      const E = etat(x.c);
      if (r === false) { if (R.t < x.limite) { x.reessai = R.t + .25; E.attend = true; plus_tard.push(x); } continue; }
      debit.push(R.t); C.actions = (C.actions || 0) + 1;
      if (typeof r === 'string') { E.manque = r; E.manqueQui = 'action'; } else if (E.manqueQui === 'action') E.manque = null;
    }
  }

  function battre() { if (!opt.chrono) return tic(); const t = opt.chrono(); tic(); C.ms = (C.ms || 0) + opt.chrono() - t; }
  /* avancer par tranches calées sur R.t : le résultat ne dépend pas de la cadence d'affichage */
  const marche = R.pas;
  function avancer(dt) {
    let reste = dt < 0 ? 0 : dt > .35 ? .35 : dt, n = 0;
    while (reste > 1e-12) { const part = Math.min(reste, cible_t + 1e-6 - fourni); n += marche(part); fourni += part; reste -= part; if (fourni >= cible_t) { battre(); cible_t += TIC; } }
    return n;
  }
  if (opt.envelopper !== false) { R.pas = avancer; C.pas = () => {}; } else C.pas = (dt) => { fourni += dt; while (fourni >= cible_t) { battre(); cible_t += TIC; } };

  /* ── qui obéit à quoi ── */
  C.cartesDe = (id) => M.cartes.filter(c => [c.quand && c.quand.ou].concat((c.alors || []).map(a => a.ou)).some(ou => ou !== null && ou !== undefined && ou !== 'train' && ou !== 'rue' && cibles(M, ou).indexOf(id) >= 0));
  C.obeissants = () => { const s = new Set(); for (const c of M.cartes) for (const a of c.alors || []) if (a.ou !== 'rue') for (const k of cibles(M, a.ou)) if (!M.trains[k]) s.add(k); return [...s]; };
  C.detruire = () => { if (R.pas === avancer) R.pas = marche; if (finEcoute) finEcoute(); if (finMonde) finMonde(); };
  for (const k in M.objets) if (M.objets[k].etat === 'leve') minuteries['pont:' + k] = { at: R.t + 15, fn: () => baisserPont(k) };
  C.verifier();
  return C;
};
GR.cartes.cibles = cibles;
GR.cartes.tientRole = tientRole;
GR.cartes.ROLES = ROLES;
/* les rôles d'un exemple qu'il reste à relier (hors train, rue et mémoires) */
GR.cartes.roles = (ex) => { const l = []; const voir = (ou) => { if (ou && ou !== 'train' && ou !== 'rue' && l.indexOf(ou) < 0) l.push(ou); }; voir(ex.quand.ou); for (const a of ex.alors) voir(a.ou); return l; };
/* un exemple + { role: id } → une carte prête pour M.faire({ op:'carte+', carte }) */
GR.cartes.depuis = (ex, liens) => {
  const L = liens || {}, rel = (o) => { const r = GR.copie(o); if (r.ou && L[r.ou]) r.ou = L[r.ou]; return r; };
  return { nom: ex.nom, modele: ex.id, texte: ex.texte, etage: ex.etage, quand: rel(ex.quand), si: (ex.si || []).map(s => { const r = rel(s); if (typeof r.v === 'string' && L[r.v]) r.v = L[r.v]; return r; }), alors: ex.alors.map(rel) };
};
if (typeof module !== 'undefined' && module.exports) module.exports = GR;
})(typeof window !== 'undefined' ? window : globalThis);
