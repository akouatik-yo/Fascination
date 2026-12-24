/* La Compagnie du Grenier · essais des cartes « Quand… alors… », dans Node, sans écran.
   node essais-cartes.mjs                  déclencheurs, actions, conditions, exemples, cadence (une minute)
   node essais-cartes.mjs long 1 5 3600    40 cartes, 8 trains, une heure simulée par graine (découper sur plusieurs cœurs) */
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url));
for (const f of ['../fracas/vendor/rapier3d', 'gr-forme', 'gr-catalogue', 'gr-textes', 'gr-materiel', 'gr-monde', 'gr-relief', 'gr-voies', 'gr-pieces-voie', 'gr-trains', 'gr-crash', 'gr-cartes']) { const p = path.join(ICI, f + '.js'); if (fs.existsSync(p)) vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: p }); }
const GR = globalThis.GR, V = GR.voies; await GR.crashPret;
let fautes = 0; const verif = (ok, quoi) => { if (!ok) { fautes++; console.log('  NON  ' + quoi); } return ok; };
const bilan = (nom, n, total) => console.log(`${n === total ? '  oui  ' : '  NON  '}${nom} : ${n} / ${total}`);
const [mode, g0, g1, duree] = process.argv.slice(2);

/* ───────── réseaux d'essai ───────── */
const ovale = (M, a, b, y, sup) => { const P = []; for (let i = 0; i <= 64; i++) { const t = i / 64 * 6.2832; P.push({ x: a * Math.cos(t), y, z: b * Math.sin(t), support: sup }); } const t = V.tracer(M, P, { ferme: true }); const r = t.ok && M.faire({ op: 'voie+', trace: t }); if (!r || !r.ok) throw new Error('ovale refusé ' + t.raison); return r.id; };
const poser = (M, modele, voie, s, sup = 'sol') => { const p = V.courbe(M, voie).en(s, {}); return M.faire({ op: 'objet+', objet: { modele, support: sup, x: p.x + p.nx * 0, y: p.y - 1, z: p.z, ry: 0, ech: 1, voie, s } }).id; };
const libre = (M, modele, x, z) => M.faire({ op: 'objet+', objet: { modele, support: 'sol', x, y: 0, z, ry: 0, ech: 1 } }).id;
const train = (M, voie, s, wagons = 1, consigne = .6) => M.faire({ op: 'train+', train: { nom: 'T', vehicules: [{ modele: GR.catalogue.locomotives[0].id }].concat(Array.from({ length: wagons }, () => ({ modele: 'voyageurs' }))), voie, s, sens: 1, consigne, conduite: 'auto' } }).id;
/* un anneau avec toutes les pièces des cartes, un aiguillage, un train */
function atelier(o = {}) {
  const M = GR.monde(), v = ovale(M, 150, 90, 0, 'sol');
  const P = []; for (let i = 0; i <= 30; i++) P.push({ x: -150 + i * 10, y: 0, z: 90 * Math.sin(Math.PI + Math.PI * i / 30) * .35, support: 'sol' });
  const t = V.tracer(M, P); if (t.ok) M.faire({ op: 'voie+', trace: t });
  const noeud = Object.keys(M.noeuds).find(k => M.noeuds[k].genre === 'aiguille');
  const anneau = Object.keys(M.voies).map(k => [k, V.courbe(M, k).longueur]).sort((a, b) => b[1] - a[1])[0][0], L = V.courbe(M, anneau).longueur;
  const ids = { pedale: poser(M, 'pedale', anneau, L * .3), gare: poser(M, 'gare', anneau, L * .6), aiguillage: noeud };
  ids.plume = poser(M, 'plume', anneau, L * .45);
  ['passage', 'feu-artifice', 'fanfare', 'elan', 'phare', 'theiere', 'mairie', 'pont-levis', 'maison', 'compteur', 'minuteur', 'memoire', 'relais', 'domino', 'ventilateur', 'canon', 'bille-goutte', 'roue-velo', 'nuage', 'appareil-photo', 'depot', 'grue-outil'].forEach((m, i) => { ids[m] = libre(M, m, -200 + i * 17, 200); });
  const tr = train(M, anneau, L * .1, o.wagons ?? 2, o.consigne ?? .6);
  if (o.autre) train(M, anneau, L * .75, 1);
  const R = GR.marche(M, { graine: o.graine || 3 }), C = GR.cartes(M, R, { graine: 5 });
  return { M, R, C, ids, anneau, L, train: tr, noeud };
}
const rouler = (A, s, dt = 1 / 30) => { for (let i = 0, n = Math.round(s / dt); i < n; i++) A.R.pas(dt); };
const carte = (A, quand, alors, si = []) => A.M.faire({ op: 'carte+', carte: { quand, alors, si, etage: 3 } }).id;
const n = (A, id) => (A.C.etats[id] || {}).n || 0;

/* ───────── 1. les 21 déclencheurs ───────── */
function declencheurs() {
  const cas = {
    passe: A => [A.ids.pedale, () => {}, 25], arrive: A => [A.ids.gare, () => {}, 40], repart: A => [A.ids.gare, () => {}, 40],
    touche: A => [A.ids.maison, () => A.C.toucher(A.ids.maison)], siffle: A => [null, () => A.R.conduire(A.train, { sifflet: true })],
    nuit: A => [null, () => A.M.faire({ op: 'reglage', heure: 22 })], jour: A => { A.M.faire({ op: 'reglage', heure: 23 }); rouler(A, 1); return [null, () => A.M.faire({ op: 'reglage', heure: 9 })]; },
    deraille: A => [null, () => A.R.dire({ genre: 'deraille', ids: [A.train] })], choc: A => [null, () => A.R.dire({ genre: 'choc', ids: [A.train] })], envol: A => [null, () => A.R.dire({ genre: 'envol', ids: [A.train] })], atterrit: A => [null, () => A.R.dire({ genre: 'atterrit', ids: [A.train] })],
    bille: A => { carte(A, { t: 'touche', ou: A.ids.maison }, [{ t: 'lache', ou: A.ids['bille-goutte'] }]); return [A.ids['bille-goutte'], () => A.C.toucher(A.ids.maison), 3]; },
    chat: A => { libre(A.M, 'chat', 150, 0); return [null, () => {}, 40]; },
    pluie: A => [null, () => A.M.faire({ op: 'reglage', pluie: true })], vitesse: A => [A.ids.pedale, () => {}, 25, 10], poids: A => [A.ids.pedale, () => {}, 25, 100],
    compte: A => { carte(A, { t: 'touche', ou: A.ids.maison }, [{ t: 'compte', ou: A.ids.compteur }]); return [A.ids.compteur, () => { for (let i = 0; i < 3; i++) { A.C.toucher(A.ids.maison); rouler(A, .7); } }, 1, 3]; },
    heure: A => [null, () => A.M.faire({ op: 'reglage', heure: 16.5 }), 1, 16], plein: A => [A.ids.minuteur, () => {}, 8, 5],
    saison: A => [null, () => A.M.faire({ op: 'reglage', saison: 'hiver' })], aiguille: A => [A.noeud, () => A.M.faire({ op: 'noeud=', id: A.noeud, champs: { etat: 2, fixe: true } })],
  };
  let ok = 0;
  for (const d of GR.catalogue.declencheurs) {
    const A = atelier(), f = cas[d.id]; if (!verif(f, 'pas d’essai pour ' + d.id)) continue;
    rouler(A, .2); const [ou, agir, t, v] = f(A), id = carte(A, { t: d.id, ou, v }, [{ t: 'cocher', ou: 'temoin' }]);
    rouler(A, .1); const avant = n(A, id); agir(); rouler(A, t || 1);
    if (verif(n(A, id) > avant && A.C.oui('temoin'), 'déclencheur ' + d.id + ' (' + n(A, id) + ')')) ok++;
  }
  bilan('déclencheurs', ok, GR.catalogue.declencheurs.length);
}

/* ───────── 2. les 40 actions ───────── */
function actions() {
  const T = A => A.M.trains[A.train], et = (A, k) => A.M.objets[A.ids[k]].etat, loc = A => A.R._.trouver(A.train);
  let dits = []; const faux = { emettre: g => dits.push(g) }, sons = { jouer: q => dits.push('son:' + q), objet: k => dits.push('objet:' + k), sifflet: k => dits.push('sifflet:' + k) };
  GR.decor = { declencher: k => dits.push('bouge:' + k), activer: (k, v) => dits.push('actif:' + k + ':' + +v) }; globalThis.__f = { faux, sons };
  const vu = s => dits.some(x => x.startsWith(s));
  const cas = {
    aiguille: ['aiguillage', 'alterner', A => A.M.noeuds[A.noeud].fixe === true], arrete: ['train', 3, A => Math.abs(A.R.trains[A.train].v) < 8, 1.5],
    repart: ['train', 0, A => Math.abs(A.R.trains[A.train].v) > 5, 3, A => { A.R.arreter(A.train, 60); rouler(A, 3); }], ralentit: ['train', 0, A => loc(A).consigne < .5, 1], accelere: ['train', 0, A => loc(A).consigne > .9, 1],
    'demi-tour': ['train', 0, (A, av) => loc(A).dir === -av, 5, A => loc(A).dir], siffle: ['train', 0, () => vu('sifflet:')],
    lumiere: ['maison', 'on', A => et(A, 'maison') === 'on'], musique: ['fanfare', 0, () => vu('objet:')], barriere: ['passage', 'basse', A => et(A, 'passage').a === 1], cloche: ['passage', 0, () => vu('son:cloche')],
    lever: ['pont-levis', 0, A => et(A, 'pont-levis') === 'leve'], baisser: ['pont-levis', 0, A => et(A, 'pont-levis').a === 0],
    monter: ['maison', 0, A => vu('bouge:' + A.ids.maison)], descendre: ['maison', 0, A => vu('bouge:' + A.ids.maison)], tirer: ['canon', 0, () => vu('explosion')],
    lache: ['domino', 0, () => vu('bouge:')], tomber: ['domino', 0, () => vu('bouge:')], eau: ['theiere', 0, () => vu('gouttes')], neige: ['nuage', 0, () => vu('neige')], fumee: ['train', 0, () => vu('fumee')],
    'feu-artifice': ['feu-artifice', 0, () => vu('artifice')], photo: ['appareil-photo', 0, A => A.C.photo > 0], 'appelle-grue': ['grue-outil', 0, A => vu('bouge:' + A.ids['grue-outil'])],
    charge: ['train', 0, A => T(A).vehicules[1].charge === true, 8, A => { T(A).vehicules[1].charge = false; }], decharge: ['train', 0, A => T(A).vehicules[1].charge === false, 8],
    decroche: ['train', 0, (A, av) => T(A).vehicules.length === av - 1, 8, A => T(A).vehicules.length], attelle: ['train', 0, (A, av) => T(A).vehicules.length === av + 1, 8, A => T(A).vehicules.length],
    tourner: ['roue-velo', 0, () => vu('bouge:')], nuit: [null, 0, A => A.M.reglages.heure === 22], jour: [null, 0, A => A.M.reglages.heure === 14, 1, A => { A.M.reglages.heure = 23; }],
    souffler: ['ventilateur', 0, () => vu('poussiere')], relais: ['relais', 0, A => A.C.oui('recu'), 2, A => { carte(A, { t: 'touche', ou: A.ids.relais }, [{ t: 'cocher', ou: 'recu' }]); }],
    hasard: ['aiguillage', 0, A => A.M.noeuds[A.noeud].fixe === true], compte: ['compteur', 0, A => A.C.compteur(A.ids.compteur) === 1],
    remise: ['compteur', 0, A => A.C.compteur(A.ids.compteur) === 0, 1, A => { const id = carte(A, { t: 'touche', ou: null }, [{ t: 'compte', ou: A.ids.compteur }]); A.C.essayer(id); rouler(A, .3); verif(A.C.compteur(A.ids.compteur) === 1, 'compte avant remise'); }],
    demarrer: ['minuteur', 3, A => A.C.oui('sonne'), 5, A => { carte(A, { t: 'plein', ou: A.ids.minuteur, v: 9999 }, [{ t: 'cocher', ou: 'sonne' }]); }],
    cocher: ['memoire', 0, A => A.C.oui(A.ids.memoire)], decocher: ['memoire', 0, A => !A.C.oui(A.ids.memoire)],
  };
  let ok = 0;
  for (const a of GR.catalogue.actions) {
    const f = cas[a.id]; if (!verif(f, 'pas d’essai pour ' + a.id)) continue;
    const A = atelier(); A.C.detruire(); A.C = GR.cartes(A.M, A.R, { graine: 5, effets: faux, sons });
    const [role, v, test, t, avantF] = f, ou = role === null || role === 'train' || role === 'aiguillage' ? role : A.ids[role] || A.ids.pedale;
    if (a.id !== 'aiguille' || A.noeud) { rouler(A, 2); const av = avantF && avantF(A); dits = [];
      const id = carte(A, { t: 'touche', ou: null }, [{ t: a.id, ou, v: v || undefined }]); A.C.essayer(id); rouler(A, t || 1);
      if (verif(test(A, av) && !A.C.etats[id].manque, 'action ' + a.id + ' ' + (A.C.etats[id].manque || '') + (A.C.erreur ? A.C.erreur.stack : ''))) ok++; }
  }
  delete GR.decor; bilan('actions', ok, GR.catalogue.actions.length);
  /* une pièce enlevée se dit, sans bloquer */
  const A = atelier(), id = carte(A, { t: 'touche', ou: A.ids.maison }, [{ t: 'cloche', ou: A.ids.passage }, { t: 'cocher', ou: 'suite' }]); A.M.faire({ op: 'objet-', id: A.ids.passage }); A.C.toucher(A.ids.maison); rouler(A, 2);
  verif(A.C.etats[id].manque && A.C.oui('suite'), 'pièce enlevée : ' + A.C.etats[id].manque);
  /* vingt actions par seconde au plus */
  const B = atelier(); carte(B, { t: 'touche', ou: B.ids.relais }, [{ t: 'relais', ou: B.ids.relais }, { t: 'relais', ou: B.ids.relais }, { t: 'relais', ou: B.ids.relais }]); for (let i = 0; i < 12; i++) carte(B, { t: 'touche', ou: B.ids.relais }, [{ t: 'cloche', ou: B.ids.passage }, { t: 'cloche', ou: B.ids.passage }]);
  B.C.toucher(B.ids.relais); rouler(B, 10); verif(B.C.actions <= 210, 'débit borné : ' + B.C.actions + ' actions en 10 s'); console.log('       débit ' + B.C.actions + ' en 10 s');
  /* protégé : lever le pont sous un train attend */
  const P = atelier({ consigne: 0 }), pont = poser(P.M, 'pont-levis', P.anneau, P.R.trains[P.train].s); rouler(P, 1); const ip = carte(P, { t: 'touche', ou: null }, [{ t: 'lever', ou: pont }]); P.C.essayer(ip); rouler(P, 3);
  verif(P.M.objets[pont].etat !== 'leve' && P.C.etats[ip].attend, 'le pont attend que le train soit parti');
}

/* ───────── 3. les 13 conditions ───────── */
function conditions() {
  const charge = (A, v) => A.M.trains[A.train].vehicules.forEach((w, i) => { if (i) w.charge = v; });
  const cas = {
    'train-est': [{ v: 'le premier train' }, { v: 't999' }], 'wagon-est': [{ v: 'voyageurs' }, { v: 'bonbons' }],
    charge: [{}, {}, A => charge(A, false)], vide: [{}, {}, A => charge(A, true), A => charge(A, false)],
    nuit: [{}, {}, A => { A.M.reglages.heure = 12; }, A => { A.M.reglages.heure = 23; }],
    compteur: [{ v: 0 }, { v: 3 }], 'aiguille-a': [{ v: 1 }, { v: 2 }], memoire: [{}, {}, A => {}, A => { const id = carte(A, { t: 'touche', ou: null }, [{ t: 'cocher', ou: 'ardoise' }]); A.C.essayer(id); rouler(A, .3); }],
    'voie-libre': [{ ou: 'mortier' }, {}, null, null], 'chat-dort': [{ v: true }, { v: false }], 'une-fois-sur': [{ v: 1 }, { v: 1e9 }],
    'au-plus': [{ v: 9 }, { v: 0.5 }], apres: [{ v: 1 }, { v: 1e9 }],
  };
  let ok = 0;
  for (const c of GR.catalogue.conditions) {
    const f = cas[c.id]; if (!verif(f, 'pas d’essai pour ' + c.id)) continue;
    const essai = (vrai) => {
      const A = atelier({ consigne: c.id === 'voie-libre' ? 0 : .6 }); rouler(A, 1);
      let si = Object.assign({ t: c.id }, f[vrai ? 0 : 1]);
      if (c.id === 'voie-libre') si = { t: c.id, ou: vrai ? A.ids['pont-levis'] : poser(A.M, 'passage', A.anneau, A.R.trains[A.train].s) };
      const prep = f[vrai ? 3 : 2]; if (prep) prep(A); rouler(A, .3);
      if (c.id === 'memoire' && !vrai) si = { t: c.id, ou: 'vide' };
      const id = carte(A, { t: 'choc', ou: null }, [{ t: 'cocher', ou: 'temoin' }], [si]); if (c.id === 'apres' && !vrai) A.C.etats[id] = { n: 1, t: A.R.t, attend: false, manque: null }; if (c.id === 'au-plus' && !vrai) A.C.etats[id] = { n: 1, t: -99, attend: false, manque: null };
      const av = n(A, id); A.R.dire({ genre: 'choc', ids: [A.train] }); rouler(A, .5); return n(A, id) > av;
    };
    if (c.id === 'charge') { cas.charge = [{}, {}, null, null]; f[3] = null; f[2] = null; const g = (v) => { const A = atelier(); rouler(A, 1); charge(A, v); const id = carte(A, { t: 'choc', ou: null }, [{ t: 'cocher', ou: 'temoin' }], [{ t: 'charge' }]); A.R.dire({ genre: 'choc', ids: [A.train] }); rouler(A, .5); return n(A, id) > 0; }; if (verif(g(true) && !g(false), 'condition charge')) ok++; continue; }
    const oui = essai(true), non = essai(false); if (verif(oui && !non, 'condition ' + c.id + ' : ' + oui + ' / ' + non)) ok++;
  }
  bilan('conditions', ok, GR.catalogue.conditions.length);
}

/* ───────── 4. les 12 exemples ───────── */
function exemples() {
  let ok = 0;
  for (const e of GR.catalogue.cartesExemples) {
    const A = atelier({ consigne: .6 }), liens = {};
    for (const r of GR.cartes.roles(e)) { const l = GR.cartes.cibles(A.M, r); if (l.length) liens[r] = l[0]; else if (!['compteur', 'minuteur', 'quai', 'cloche', 'mortier', 'rue'].includes(r)) verif(false, e.id + ' : rôle sans pièce ' + r); else if (GR.cartes.ROLES[r]) liens[r] = libre(A.M, GR.cartes.ROLES[r][0], 0, -200); }
    if (e.id === 'chat-gendarme') libre(A.M, 'chat', 150, 0);
    if (e.id === 'tous-les-trois') carte(A, { t: 'passe', ou: A.ids.pedale }, [{ t: 'compte', ou: liens.compteur }]);
    const id = A.M.faire({ op: 'carte+', carte: GR.cartes.depuis(e, liens) }).id;
    if (e.id === 'bonsoir') { rouler(A, 1); A.M.faire({ op: 'reglage', heure: 22 }); }
    if (e.id === 'salut-phare') { rouler(A, 1); A.R.conduire(A.train, { sifflet: true }); }
    rouler(A, e.id === 'chat-gendarme' ? 90 : 120);
    const E = A.C.etats[id]; if (verif(E.n > 0 && !E.manque && !A.C.erreur, 'exemple ' + e.id + ' : ' + E.n + ' fois, ' + E.manque + (A.C.erreur ? A.C.erreur.stack : ''))) ok++; else if (A.C.erreur) console.log(A.C.erreur.stack);
    console.log('       ' + e.id + ' : parti ' + E.n + ' fois');
  }
  bilan('exemples', ok, GR.catalogue.cartesExemples.length);
}

/* ───────── 5. 40 cartes, 8 trains ───────── */
function grandJeu(graine) {
  const rnd = GR.hasard(graine * 31 + 7), M = GR.monde(), voies = [ovale(M, 245, 185, 0, 'sol'), ovale(M, 200, 150, 0, 'sol'), ovale(M, 155, 110, 0, 'sol'), ovale(M, 100, 50, 76, 'table')];
  for (let k = 0; k < 2; k++) { const P = []; const a = k ? Math.PI : 0; for (let i = 0; i <= 20; i++) { const u = i / 20, t = a - .5 + u * 1.0, f = u < .5 ? u * 2 : 2 - u * 2; const r = 245 - 45 * u; P.push({ x: r * Math.cos(t), y: 0, z: r * .76 * Math.sin(t), support: 'sol' }); } const t = V.tracer(M, P); if (t.ok) M.faire({ op: 'voie+', trace: t }); }
  const vs = Object.keys(M.voies), longues = vs.filter(k => V.courbe(M, k).longueur > 120), place = () => { const v = longues[rnd() * longues.length | 0], L = V.courbe(M, v).longueur; return [v, 10 + rnd() * (L - 20)]; };
  const modeles = ['pedale', 'pedale', 'pedale', 'pedale', 'gare', 'gare', 'halte', 'passage', 'passage', 'pont-levis', 'elan', 'frein', 'theiere', 'mairie', 'plume', 'sapin', 'maison', 'maison', 'quai-fret', 'compteur'];
  const ids = modeles.map(m => { const [v, s] = place(); return poser(M, m, v, s); }).concat(['feu-artifice', 'fanfare', 'phare', 'minuteur', 'memoire', 'relais', 'domino', 'depot', 'chat', 'canon', 'ventilateur', 'bille-goutte'].map((m, i) => libre(M, m, -120 + i * 20, 0)));
  for (let i = 0; i < 8; i++) { let id, v, s; [v, s] = [voies[i % 4 === 3 ? i % 3 : i % 3], 0]; const L = V.courbe(M, v) ? V.courbe(M, v).longueur : 0; train(M, M.voies[v] ? v : longues[i % longues.length], L * ((i * .37) % 1), 1 + (rnd() * 2 | 0), .4 + rnd() * .5); }
  const R = GR.marche(M, { graine }), C = GR.cartes(M, R, { graine, chrono: () => performance.now() });
  const noeuds = Object.keys(M.noeuds).filter(k => M.noeuds[k].genre === 'aiguille'), par = (m) => ids.filter(k => M.objets[k].modele === m), un = l => l[rnd() * l.length | 0] ?? null;
  for (const e of GR.catalogue.cartesExemples) { const liens = {}; for (const r of GR.cartes.roles(e)) liens[r] = un(GR.cartes.cibles(M, r)) || r; M.faire({ op: 'carte+', carte: GR.cartes.depuis(e, liens) }); }
  const Q = () => un([{ t: 'passe', ou: un(par('pedale')) }, { t: 'passe', ou: un(par('pedale')) }, { t: 'arrive', ou: un(par('gare')) }, { t: 'repart', ou: un(par('gare')) }, { t: 'siffle', ou: null }, { t: 'compte', ou: un(par('compteur')), v: 3 }, { t: 'plein', ou: un(par('minuteur')), v: 7 }, { t: 'aiguille', ou: un(noeuds) }, { t: 'vitesse', ou: un(par('pedale')), v: 15 }]);
  const cibleDe = { aiguille: 'aiguillage', arrete: 'train', repart: 'train', ralentit: 'train', accelere: 'train', 'demi-tour': 'train', siffle: 'train', lumiere: 'rue', musique: 'fanfare', barriere: 'passage', cloche: 'passage', lever: 'pont-levis', baisser: 'pont-levis', tirer: 'canon', lache: 'domino', charge: 'train', decharge: 'train', decroche: 'train', attelle: 'train', compte: 'compteur', remise: 'compteur', demarrer: 'minuteur', cocher: 'memoire', decocher: 'memoire', relais: 'relais', hasard: 'aiguillage', 'appelle-grue': null, nuit: null, jour: null };
  const acts = GR.catalogue.actions.map(a => a.id).filter(a => !['monter', 'descendre'].includes(a));
  let k = 0; while (M.cartes.length < 40) { const al = []; for (let j = 0, m = 1 + (rnd() < .4); j < m; j++) { const t = acts[(k++ * 7 + graine) % acts.length]; al.push({ t, ou: cibleDe[t] === undefined ? un(ids) : cibleDe[t], delai: rnd() < .3 ? rnd() * 4 : 0 }); } M.faire({ op: 'carte+', carte: { quand: Q(), si: rnd() < .2 ? [{ t: 'une-fois-sur', v: 2 }] : [], alors: al } }); }
  return { M, R, C };
}
function seTouchent(p, q, la, lb) { const w = 3.6, ax = v => { const r = v.q; return [1 - 2 * (r[1] ** 2 + r[2] ** 2), 2 * (r[0] * r[2] - r[1] * r[3])]; }, A = ax(p), B = ax(q), dx = q.x - p.x, dz = q.z - p.z; if (Math.abs(p.y - q.y) > 5) return false; for (const e of [A, [-A[1], A[0]], B, [-B[1], B[0]]]) { const n = Math.hypot(e[0], e[1]) || 1, ex = e[0] / n, ez = e[1] / n, r = (F, l) => { const m = Math.hypot(F[0], F[1]) || 1, a = F[0] / m, b = F[1] / m; return Math.abs(a * ex + b * ez) * (l / 2 - .3) + Math.abs(-b * ex + a * ez) * w / 2; }; if (Math.abs(dx * ex + dz * ez) > r(A, la) + r(B, lb)) return false; } return true; }
function longueHeure(g, secondes) {
  const { M, R, C } = grandJeu(g); let coll = 0, immo = 0, pire = 0, poses = 0; const cles = Object.keys(R.trains), der = cles.map(() => 0), av = cles.map(() => null), t0 = performance.now(); let images = 0;
  for (let i = 0, n = secondes * 30; i < n; i++) { R.pas(1 / 30); images++; const t = i / 30;
    if (i % 6) continue;
    const T = cles.map(k => R.trains[k]); // « train= » remplace la vue : la relire
    T.forEach((A, k) => { const v = A.vehicules[0]; if (A.hors || !av[k] || Math.hypot(v.x - av[k][0], v.z - av[k][1]) > 3) { der[k] = t; av[k] = [v.x, v.z]; } else pire = Math.max(pire, t - der[k]); });
    const L = T.map(x => M.trains[x.id].vehicules.map(v => GR.mecanique(v).long));
    for (let p = 0; p < T.length; p++) for (let q = p + 1; q < T.length; q++) if (!T[p].hors && !T[q].hors) for (let x = 0; x < T[p].vehicules.length; x++) for (let z = 0; z < T[q].vehicules.length; z++) { const u = T[p].vehicules[x], w = T[q].vehicules[z]; if (u.etat === 'rail' && w.etat === 'rail' && seTouchent(u, w, L[p][x] || 14, L[q][z] || 14)) coll++; } }
  const E = Object.values(C.etats);
  return { g, coll, pire, poses: cles.filter(k => !R.trains[k].hors).length, ms: C.ms / images, total: (performance.now() - t0) / images, actions: C.actions || 0, parties: E.filter(e => e.n).length, manques: [...new Set(E.map(e => e.manque).filter(Boolean))], erreur: C.erreur, cartes: M.cartes.length, attend: E.filter(e => e.attend).length };
}

/* ───────── 6. même graine, autre cadence ───────── */
function cadence() {
  const trace = (dts) => { const { M, R, C } = grandJeu(3), j = []; C.onDeclenche((c) => j.push(c.id + '@' + R.t.toFixed(2))); let t = 0, i = 0; while (t < 90 - 1e-9) { const d = Math.min(dts[i++ % dts.length], 90 - t); R.pas(d); t += d; } return j; };
  const a = trace([1 / 60]), b = trace([1 / 30]), c = trace([.016, .12, .033]);
  const commun = (x, y) => { let i = 0; while (i < x.length && x[i] === y[i]) i++; return i; };
  console.log(`       départs de cartes : ${a.length} / ${b.length} / ${c.length}, identiques jusqu'à ${commun(a, b)} et ${commun(a, c)}`);
  verif(a.length > 20 && commun(a, b) >= a.length - 2 && commun(a, c) >= a.length - 2, 'cadence : mêmes départs à 16, 33 et 120 ms');
  const d = trace([1 / 60]); verif(d.join() === a.join(), 'même graine, même histoire');
}

if (mode === 'long') { for (let g = +g0; g <= +g1; g++) { const b = longueHeure(g, +duree || 3600); console.log(`graine ${b.g} : ${b.cartes} cartes (${b.parties} parties), ${b.poses}/8 posés, COLLISIONS ${b.coll}, plus long arrêt ${b.pire.toFixed(0)} s, ${b.actions} actions, cartes ${b.ms.toFixed(4)} ms/image (tout ${b.total.toFixed(2)}), manques ${JSON.stringify(b.manques)}${b.erreur ? ' ERREUR ' + b.erreur.stack : ''}`); } }
else {
  const quoi = mode ? mode.split(',') : ['declencheurs', 'actions', 'conditions', 'exemples', 'cadence'];
  for (const q of quoi) ({ declencheurs, actions, conditions, exemples, cadence })[q]();
  console.log(fautes ? fautes + ' FAUTE(S)' : 'Tout est bon.'); process.exit(fautes ? 1 : 0);
}
