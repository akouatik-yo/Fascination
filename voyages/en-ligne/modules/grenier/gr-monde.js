/* La Compagnie du Grenier · le monde : données pures (JSON), commandes, annulation. Sans DOM ni three.
   Tout passe par M.faire({ op, … }). Une commande riche (tracé, pièce, voie retirée) se déplie en commandes simples ;
   ce sont les simples que reçoivent les écouteurs, à l'aller comme à l'annulation : rendu et marche suivent sans rien reconstruire. */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {};
GR.G = 500;               // pesanteur de dessin animé (cm/s²) : assez lente pour qu'on savoure les chutes
GR.hasard = function (g) { let a = (g | 0) || 1; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const copie = GR.copie = function (o) {
  if (o === null || typeof o !== 'object') return o;
  if (ArrayBuffer.isView(o)) return o.slice();
  if (Array.isArray(o)) return o.map(copie);
  const r = {}; for (const k in o) if (typeof o[k] !== 'function') r[k] = copie(o[k]); return r;
};

/* supports de secours, tant que la pièce (GR.PIECE) n'est pas chargée */
const SECOURS = [
  { id: 'sol', nom: 'le plancher', y: 0, x: 0, z: 0, l: 620, p: 460, ry: 0, relief: null, epaisseur: 10, dessous: false },
  { id: 'table', nom: 'la table', y: 76, x: 0, z: 0, l: 240, p: 130, ry: 0, relief: { pas: 2, min: -8, max: 40 }, epaisseur: 5, dessous: true },
];
GR.supportsDe = function () {
  const s = GR.PIECE && GR.PIECE.supports || SECOURS, r = {};
  (Array.isArray(s) ? s : Object.keys(s).map(k => Object.assign({ id: k }, s[k]))).forEach(q => { r[q.id] = Object.assign({ ry: 0, epaisseur: 3 }, q); });
  return r;
};
/* le point (x,z) dans le repère du support ; null s'il est dehors (marge > 0 : on exige d'être à l'intérieur) */
GR.dansSupport = function (S, x, z, marge) {
  const c = Math.cos(S.ry || 0), s = Math.sin(S.ry || 0), dx = x - S.x, dz = z - S.z, u = c * dx - s * dz, w = s * dx + c * dz, m = marge || 0;
  return Math.abs(u) <= S.l / 2 - m && Math.abs(w) <= S.p / 2 - m ? { u, w } : null;
};
/* hauteur du sol d'un support, relief compris */
GR.hauteurSol = function (M, id, x, z) {
  const S = M.supports[id]; if (!S) return 0;
  if (S.relief && M._relief !== null) {
    if (M._relief === undefined) M._relief = GR.relief ? GR.relief(M) : null;
    if (M._relief) { const h = M._relief.hauteur(id, x, z); if (h === h) return h; }
  }
  if (id === 'sol') { const t = GR.trouSous(x, z); if (t) return t.y0; } // la trappe ouverte
  return S.y;
};
GR.trouSous = function (x, z) { const D = GR.PIECE && GR.PIECE.solides; if (D) for (let i = 0; i < D.length; i++) { const d = D[i]; if (d.trou && x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1) return d; } return null; };
/* le support le plus haut sous le point (y compris) */
GR.supportSous = function (M, x, y, z, marge) {
  let mieux = null; for (const k in M.supports) { const S = M.supports[k]; if (S.pendu || k === 'plafond') continue; if (S.y <= y + (marge || 2) && (!mieux || S.y > mieux.y) && GR.dansSupport(S, x, z)) mieux = S; } return mieux;
};

const FAMILLES = { voie: 'voies', noeud: 'noeuds', objet: 'objets', train: 'trains' }, LETTRE = { voie: 'v', noeud: 'n', objet: 'o', train: 't' };

GR.monde = function (donnees) {
  const d = donnees || {}, M = {
    version: 1, nom: d.nom || 'Mon grenier', supports: GR.supportsDe(),
    voies: copie(d.voies || {}), noeuds: copie(d.noeuds || {}), objets: copie(d.objets || {}), trains: copie(d.trains || {}), cartes: copie(d.cartes || []),
    couches: {}, reglages: Object.assign({ protege: true, heure: 15, saison: 'ete' }, copie(d.reglages || {})), compteur: d.compteur || 1,
  };
  if (d.supports) for (const k in d.supports) M.supports[k] = Object.assign({ id: k, ry: 0, epaisseur: 3 }, d.supports[k]);

  for (const s in d.couches || {}) { M.couches[s] = {}; for (const c in d.couches[s]) M.couches[s][c] = deplierCouche(d.couches[s][c]); }
  const ecouteurs = [], faits = [], defaits = []; let lot = null, profondeur = 0;
  function dire(op) { for (let i = 0; i < ecouteurs.length; i++) ecouteurs[i](op, M); }
  function neuf(f) { let id; do id = LETTRE[f] + (M.compteur++); while (M[FAMILLES[f]][id]); return id; }
  M.neuf = neuf;
  const non = raison => ({ ok: false, id: null, raison });

  /* commandes simples : chacune rend son inverse */
  function simple(op) {
    const nom = op.op, sig = nom.slice(-1), fam = nom.slice(0, -1);
    if (FAMILLES[fam]) {
      const T = M[FAMILLES[fam]];
      if (sig === '+') { const o = op[fam] || champs(op); if (!o.id) o.id = neuf(fam); if (T[o.id]) return non('Il y en a déjà un qui s’appelle comme ça.'); T[o.id] = o; op = { op: nom, id: o.id, [fam]: o }; inverse({ op: fam + '-', id: o.id, brut: true }); dire(op); return { ok: true, id: o.id }; }
      const o = T[op.id]; if (!o) return non('Il n’est plus là.');
      if (sig === '-') { delete T[op.id]; inverse({ op: fam + '+', [fam]: o, brut: true }); dire({ op: nom, id: op.id, [fam]: o }); return { ok: true, id: op.id }; }
      const c = op.champs || champs(op), av = {}; delete c.id; for (const k in c) { av[k] = o[k]; if (c[k] === undefined) delete o[k]; else o[k] = c[k]; }
      inverse({ op: nom, id: op.id, champs: av }); dire({ op: nom, id: op.id, champs: c, [fam]: o }); return { ok: true, id: op.id };
    }
    switch (nom) {
      case 'relief': case 'eau': case 'zone': { // un rectangle d'une couche : { support, couche?, i0, j0, ni, nj, valeurs } (écrit par les pinceaux de GR.relief)
        const L = M.couches[op.support] && M.couches[op.support][op.couche || nom]; if (!L) return non('Cette surface ne se sculpte pas.');
        const v = op.valeurs, av = new L.donnees.constructor(op.ni * op.nj); for (let j = 0, k = 0; j < op.nj; j++) for (let i = 0; i < op.ni; i++, k++) { const q = (op.j0 + j) * L.nx + op.i0 + i; av[k] = L.donnees[q]; L.donnees[q] = v[k]; }
        const r = { op: nom, support: op.support, couche: op.couche, i0: op.i0, j0: op.j0, ni: op.ni, nj: op.nj, geste: op.geste }; inverse(Object.assign({ valeurs: av }, r)); dire(Object.assign({ valeurs: v }, r)); return { ok: true, id: op.support }; }
      case 'carte+': { const c = op.carte || champs(op); if (!c.id) c.id = 'c' + (M.compteur++); const i = op.rang === undefined ? M.cartes.length : op.rang; M.cartes.splice(i, 0, c); inverse({ op: 'carte-', id: c.id }); dire({ op: nom, id: c.id, carte: c }); return { ok: true, id: c.id }; }
      case 'carte-': { const i = M.cartes.findIndex(c => c.id === op.id); if (i < 0) return non('Cette carte n’est plus là.'); const c = M.cartes.splice(i, 1)[0]; inverse({ op: 'carte+', carte: c, rang: i }); dire({ op: nom, id: op.id, carte: c }); return { ok: true, id: op.id }; }
      case 'carte=': { const c = M.cartes.find(c => c.id === op.id); if (!c) return non('Cette carte n’est plus là.'); const ch = op.champs || champs(op), av = {}; delete ch.id; for (const k in ch) { av[k] = c[k]; c[k] = ch[k]; } inverse({ op: nom, id: op.id, champs: av }); dire({ op: nom, id: op.id, champs: ch, carte: c }); return { ok: true, id: op.id }; }
      case 'reglage': { const c = op.champs || champs(op), av = {}; for (const k in c) { av[k] = M.reglages[k]; M.reglages[k] = c[k]; } inverse({ op: nom, champs: av }); dire({ op: nom, champs: c }); return { ok: true, id: null }; }
    }
    return non('Commande inconnue : ' + nom);
  }
  function champs(op) { const r = {}; for (const k in op) if (k !== 'op' && k !== 'geste' && k !== 'brut' && k !== 'champs') r[k] = op[k]; return r; }
  function inverse(op) { if (lot) lot.push(op); }

  /* M.faire : { op, …, geste? } — même « geste » à la suite = une seule annulation (un coup de pinceau) */
  M.faire = function (op) {
    const dehors = profondeur === 0; if (dehors) lot = []; profondeur++; const debut = lot.length; let r;
    try {
      if (op.op === 'lot') { r = { ok: true, id: null, ids: [] }; for (const o of op.ops) { const q = M.faire(o); if (!q.ok) { r = q; break; } r.ids.push(q.id); if (r.id === null) r.id = q.id; } if (r.ok && op.id) r.id = op.id; }
      else if (!op.brut && GR.voies && GR.voies.deplier && (op.op === 'voie+' || op.op === 'voie-')) { const e = GR.voies.deplier(M, op); r = e.ok === false ? e : e.brut ? simple(e.brut) : M.faire({ op: 'lot', ops: e.ops, id: e.id }); }
      else if (!op.brut && op.op === 'objet-' && M.objets[op.id] && M.objets[op.id].lie && M.voies[M.objets[op.id].lie]) r = M.faire({ op: 'voie-', id: M.objets[op.id].lie }); // le canon, un pylône : la pièce entière s'en va
      else if (op.trait && (op.op === 'relief' || op.op === 'eau' || op.op === 'zone')) { r = GR.relief ? GR.relief(M).coup(op) : { ok: false, raison: 'Pas d’outil de sculpture.' }; r = Object.assign({ id: op.support || 'table' }, r); }
      else r = simple(op);
    } finally { profondeur--; }
    if (!r.ok && lot.length > debut) { const l = lot.splice(debut).reverse(); const g = lot; lot = null; for (const o of l) simple(o); lot = g; }
    if (dehors) {
      const l = lot; lot = null;
      if (r.ok && l.length && !op.sansTrace) { const der = faits[faits.length - 1]; if (op.geste && der && der.geste === op.geste) der.ops.push(...l); else { faits.push({ geste: op.geste || null, ops: l }); if (faits.length > 200) faits.shift(); } defaits.length = 0; }
    }
    return r;
  };
  function rejouer(de, vers) { const e = de.pop(); if (!e) return { ok: false, id: null, raison: 'Rien à reprendre.' }; lot = []; const l = e.ops.slice().reverse(); for (const o of l) simple(o); vers.push({ geste: null, ops: lot }); lot = null; dire({ op: 'fin-annulation' }); return { ok: true, id: null }; }
  M.defaire = () => rejouer(faits, defaits);
  M.refaire = () => rejouer(defaits, faits);
  M.peut = () => ({ defaire: faits.length, refaire: defaits.length });
  M.ecouter = fn => { ecouteurs.push(fn); return () => { const i = ecouteurs.indexOf(fn); if (i >= 0) ecouteurs.splice(i, 1); }; };

  /* couches de terrain : M.couche('table','relief',{ nx, nz, type:'f32'|'u8' }) les crée ; les pinceaux écrivent par M.faire({op:'relief'…}) */
  M.couche = function (support, nom, o) { const s = M.couches[support] = M.couches[support] || {}; if (!s[nom] && o) s[nom] = { nx: o.nx, nz: o.nz, type: o.type || 'f32', donnees: o.type === 'u8' ? new Uint8Array(o.nx * o.nz) : new Float32Array(o.nx * o.nz) }; return s[nom] || null; };

  M.enregistrer = function () {
    if (M.avantEnregistrer) M.avantEnregistrer();
    const r = { version: 1, nom: M.nom, voies: copie(M.voies), noeuds: copie(M.noeuds), objets: copie(M.objets), trains: copie(M.trains), cartes: copie(M.cartes), reglages: copie(M.reglages), compteur: M.compteur, couches: {} };
    for (const s in M.couches) { r.couches[s] = {}; for (const c in M.couches[s]) r.couches[s][c] = plierCouche(M.couches[s][c]); }
    return r;
  };
  return M;
};

/* une couche se range en suites (valeur, combien), au centième : un plateau peu sculpté tient en quelques octets */
function plierCouche(L) { const v = [], D = L.donnees, k = L.type === 'u8' ? 1 : 100; let p = Math.round(D[0] * k), n = 0; for (let i = 0; i < D.length; i++) { const q = Math.round(D[i] * k); if (q === p) n++; else { v.push(p, n); p = q; n = 1; } } v.push(p, n); return { nx: L.nx, nz: L.nz, type: L.type, v }; }
function deplierCouche(L) { const n = L.nx * L.nz, D = L.type === 'u8' ? new Uint8Array(n) : new Float32Array(n), k = L.type === 'u8' ? 1 : .01; let q = 0; for (let i = 0; i < L.v.length; i += 2) { D.fill(L.v[i] * k, q, q + L.v[i + 1]); q += L.v[i + 1]; } return { nx: L.nx, nz: L.nz, type: L.type, donnees: D }; }
})(globalThis);
