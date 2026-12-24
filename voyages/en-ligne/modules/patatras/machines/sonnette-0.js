/* La Maison Patatras · 13. Le Coup de sonnette. La conduite : onze petits mondes à la suite, un sas entre deux.
   Rien ne se cumule : la bille rouge entre dans chaque pièce d'une pose exacte (hublot, trappe, tuyau…). Se charge avant sonnette-1.js… (ordre alphabétique). Sans DOM. */
(function () {
  'use strict';
  var MP = globalThis.MP, O = globalThis.FC._O, DT = O.DT, deplier = MP.deplier;
  MP.grandes = MP.grandes || []; // { id, nom, piece, tache, mot, salles:[{ id, nom, machine:{…}, sas:{ genre, duree } }], reparer, saboter, bravo, ratees }
  /* `plan:true` : la pièce se regarde en volume (montage libre) mais la mécanique reste dans le plan z = 0 */
  MP.deplier = function (machine, opt) { var n = deplier(machine, opt); if (machine.plan) n.montage = 'mur'; return n; };

  /* g = MP.enchainer(grande, graine, { salle?, bruit?, photos? }) : voir CONTRAT.md, « Le Coup de sonnette » */
  MP.enchainer = function (grande, graine, opt) {
    if (typeof grande === 'string') grande = MP.grandes.find(function (x) { return x.id === grande; }); opt = opt || {}; graine = graine || 1;
    var S = grande.salles, n = 0, g = { grande: grande, salles: S, i: opt.salle || 0, m: null, suivant: null, ancien: null, lance: false, reussi: false, panne: null, temps: 0, evenements: [], durees: [], sas: null, base: [], total: 0, noms: [] };
    function def(k) { var d = S[k].machine; if (typeof d === 'string') { var nom = d; d = MP.machines.find(function (x) { return x.id === nom; }); if (!d) throw new Error('Patatras : salle inconnue ' + nom); } return d; }
    S.forEach(function (s, k) { var E = def(k).etapes || []; g.base[k] = n; n += E.length; E.forEach(function (e) { g.noms.push({ salle: k, etape: g.noms.length - g.base[k], nom: e.nom }); }); }); g.total = n;
    function monter(k) { return MP.monter(def(k), graine + k, opt); }
    function synchro() { g.etape = Math.min(g.total, g.base[g.i] + g.m.etape); g.panne = g.m.panne ? { salle: g.i, etape: g.etape, objet: g.m.panne.objet, x: g.m.panne.x, y: g.m.panne.y, z: g.m.panne.z, indice: g.m.panne.indice } : null; g.actif = g.m.actif; g.pichenettes = (g.pichAvant || 0) + (g.m.pichenettes || 0); }
    g.m = monter(g.i); synchro();
    g.lancer = function () { if (g.lance) return false; g.lance = true; return g.m.lancer(); };
    g.preparer = function () { if (!g.suivant && S[g.i + 1]) g.suivant = monter(g.i + 1); return g.suivant; };
    function fini() { var s = S[g.i].sortie, m = g.m; return s ? MP.etapeVue(m, s) : m.but.total ? m.reussi : m.etape >= (m.machine.etapes || []).length; }
    g.pas = function () {
      g.evenements.length = 0; g.temps += DT; if (g.ancien) { g.ancien.pas(); g.resteAncien -= DT; if (g.resteAncien <= 0) { g.ancien.liberer(); g.ancien = null; } }
      if (g.reussi) { g.m.pas(); synchro(); return g; }
      if (g.sas) { var q = g.sas; q.t += DT; q.u = Math.min(1, q.t / q.duree); g.m.pas(); // la bille est dans le mur : à mi-parcours on change de monde, à la fin il part
        if (!q.passe && q.u >= .5) { q.passe = 1; var neuf = g.preparer(); if (g.ancien) g.ancien.liberer(); g.ancien = g.m; g.pichAvant = (g.pichAvant || 0) + (g.m.pichenettes || 0); g.resteAncien = .6; g.m = neuf; g.suivant = null; g.i++; g.evenements.push({ type: 'salle', i: g.i, id: S[g.i].id, nom: S[g.i].nom, t: g.temps }); }
        if (q.u >= 1) { g.sas = null; g.m.lancer(); } synchro(); return g; }
      g.m.pas(); if (g.lance && !g.suivant && S[g.i + 1] && g.m.etape >= (g.m.machine.etapes || []).length - 2) g.preparer();
      if (g.lance && fini()) { g.durees.push(+g.m.e.t.toFixed(1)); if (!S[g.i + 1]) { g.reussi = true; g.evenements.push({ type: 'fini', t: g.temps }); } else { var s = S[g.i].sas || {}; g.sas = { genre: s.genre || 'tuyau', duree: s.duree || 1, t: 0, u: 0, de: g.i, vers: g.i + 1 }; g.evenements.push({ type: 'sas', genre: g.sas.genre, duree: g.sas.duree, de: g.i, vers: g.i + 1, t: g.temps }); } }
      synchro(); return g; };
    /* aller au début d'une pièce ; revenir à une étape (numéro dans la barre entière) : exact dans la pièce courante, sinon au début de l'autre pièce, puis avance silencieuse */
    g.aller = function (k, lancer) { [g.m, g.suivant, g.ancien].forEach(function (x) { if (x) x.liberer(); }); g.suivant = g.ancien = g.sas = null; g.reussi = false; g.i = Math.max(0, Math.min(S.length - 1, k)); g.durees.length = Math.min(g.durees.length, g.i); g.m = monter(g.i); g.lance = true; if (lancer !== false) g.m.lancer(); else g.lance = false; synchro(); return g; };
    g.revenir = function (e) { var k = S.length - 1; if (e === undefined) e = g.etape; while (k > 0 && g.base[k] > e) k--; if (k !== g.i || g.sas) g.aller(k); var r = e - g.base[k], garde = 0; if (g.m.etape > r || g.m.panne) g.m.revenir(r); if (!g.m.lance) g.m.lancer(); while (g.m.etape < r && !g.m.panne && garde++ < 3600) g.m.pas(); g.reussi = false; synchro(); return g; };
    /* après avoir changé une pièce (atelier, réparation) : reprendre là où l'on est, dans la salle courante */
    g.reprendre = function (grande2, etape) { S = g.salles = grande2.salles; g.grande = grande2; if (g.suivant) { g.suivant.liberer(); g.suivant = null; } var v = g.m; g.m = MP.reprendre(def(g.i), v, etape === undefined ? undefined : etape - g.base[g.i]); v.liberer(); g.sas = null; g.reussi = false; synchro(); return g; };
    g.liberer = function () { [g.m, g.suivant, g.ancien].forEach(function (x) { if (x) x.liberer(); }); };
    return g; };

  /* réparer, saboter : une grande dérivée. poses : { <id de salle>: [ {piece…} | {ficelle:{…}} | {ote} ] } ; deplacer : { salle, piece, vers } ou ote:{ salle, pieces } */
  function avecSalles(G, f) { var r = {}, k; for (k in G) r[k] = G[k]; r.salles = G.salles.map(function (s) { var t = {}, c; for (c in s) t[c] = s[c]; t.machine = f(s) || s.machine; return t; }); return r; }
  MP.grandeAReparer = function (G) { return avecSalles(G, function (s) { var L = G.reparer.manquent[s.id]; return L && MP.sans(s.machine, L); }); };
  MP.grandeReparee = function (G, i) { var R = MP.grandeAReparer(G), P = G.reparer.solutions[i].poses; return avecSalles(R, function (s) { return P[s.id] && MP.avec(s.machine, P[s.id]); }); };
  MP.grandeSabotee = function (G, i) { var q = G.saboter[i], r, k; if (q.salles) { r = {}; for (k in G) r[k] = G[k]; r.salles = q.salles; r.bravo = q.bravo || G.bravo; return r; } if (q.ratees) { r = {}; for (k in G) r[k] = G[k]; r.ratees = q.ratees; G = r; } return avecSalles(G, function (s) { var L = (q.deplacer || []).filter(function (d) { return d.salle === s.id; }); if (!L.length) return null; var m = MP.copie(s.machine); L.forEach(function (d) { if (d.ote) { m = MP.sans(m, [d.ote]); return; } var p = m.pieces.find(function (x) { return x.id === d.piece; }); for (var k in d.vers) p[k] = d.vers[k]; }); return m; }); };
})();
