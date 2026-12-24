/* Le Blob · Panique à Saint-Flocon : la partie (SAINT-FLOCON.md). Sans DOM, pas fixe : tourne dans la page et dans Node.
   j = BL.jeu({ monde: b (BL.bourg), monstre: m (BL.monstre ou BL.monstreFaux), graine })
   j.pas(dt) · j.ecouter(f) · j.toucher() (le joueur a agi) · j.passer() (ouverture) · j.but() · j.secours(oui)
   « Au secours ! » : j.projecteur({x,z}|null) · j.volet(id) · j.sel(points) · j.leurre(x,z)
   Effets reçus par ecouter : bulle, carton, objectif, son, vue, panneau, evenement, camion, miette, pluie, fin. */
(function (R) {
'use strict';
const BL = R.BL = R.BL || {};
const PAS = 1 / 30, hyp = Math.hypot, borne = (v, a, b) => (v < a ? a : v > b ? b : v);
const SEUILS = [['mignon', 0], ['inquietant', 150], ['municipal', 600], ['prefectoral', 1800]];
const cranDe = (v) => { let c = 'mignon'; for (const [n, s] of SEUILS) if (v >= s) c = n; return c; };
/* rayon au repos (cm) d'après le volume, papier §3 */
const TAILLES = [[30, 2.3], [40, 2.5], [150, 5.5], [600, 9], [1800, 12], [3000, 14]];
const rayon = (v) => { if (v <= 30) return 2.3 * Math.cbrt(Math.max(v, 3) / 30); for (let i = 1; i < TAILLES.length; i++) if (v <= TAILLES[i][0]) { const [a, ra] = TAILLES[i - 1], [b, rb] = TAILLES[i]; return ra + (rb - ra) * (v - a) / (b - a); } return 14; };
BL.jeuRayon = rayon; BL.jeuCran = cranDe;

const SCORES = { train_avale: 10, sur_toit: 9, enseigne_entiere: 9, habitant_avale: 8, silo: 8, enseigne_cassee: 7, escalade: 6, division: 6, horloge_sonne: 6, traversee_riviere: 5, sel: 5, cache_ombre: 4, baignade: 4, repas: 2 };
/* secondes au contact avant que ce soit dedans : les gros morceaux se méritent */
const DIGESTE = { flocon: .5, biscuit: 1.4, porridge: 4, cuillere: 3, cageot: 3.2, horloge: 5, sac: 3, chapeau: 1.2 };
const GAINS = { flocon: 4, biscuit: 15, porridge: 60, sac: 80 };
const PORTE_GARE = { x: -52, z: -16.4 }, E1 = { x: -40.5, z: -10 }, E2 = { x: 13, z: 18 }, E3 = { x: 31.5, z: -10 }, FONTAINE = { x: 13, z: 5 };
const PORTES = [{ x: 40.5, z: -14.6 }, { x: 35.6, z: -22 }], SILOS = [{ x: 55.5, z: -17.4 }, { x: 55.5, z: -25.2 }], BOUTS = [{ x: 38.6, z: -13 }, { x: 49, z: -13 }], PALACE = { x: 13, z: -14.2 };
const SEL_MAIRIE = [[27.3, -5.5], [27.3, 8]];

/* ── le plan des rues : une grille de 1,5 cm pour que le blob (et le robot) contourne les maisons ── */
const C = 1.5, NX = 80, NZ = 50;
function grille(monde) {
  const petit = new Uint8Array(NX * NZ), grand = new Uint8Array(NX * NZ);
  for (const s of monde.solides) {
    if (s.qui === 'pont' || s.volet) continue;
    const bas = s.y - (s.h || 0) / 2; if (bas > 2.5) continue;
    const m = s.genre === 'cylindre' ? (s.r < .6 ? -1 : .4) : .45; if (m < 0) continue;
    const l = s.genre === 'cylindre' ? s.r : s.l / 2, p = s.genre === 'cylindre' ? s.r : s.p / 2;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = -60 + (i + .5) * C, z = -37.5 + (j + .5) * C;
      if (Math.abs(x - s.x) < l + m && Math.abs(z - s.z) < p + m) { grand[j * NX + i] = 1; if (bas < .9) petit[j * NX + i] = 1; } }
  }
  return { petit, grand };
}
const idx = (x, z) => borne(Math.floor((z + 37.5) / C), 0, NZ - 1) * NX + borne(Math.floor((x + 60) / C), 0, NX - 1);
const centreCase = (k) => ({ x: -60 + (k % NX + .5) * C, z: -37.5 + (Math.floor(k / NX) + .5) * C });

BL.jeu = function (o) {
  const monde = o.monde, m = o.monstre, TX = BL.jeuTextes;
  let graine = (o.graine || 1) >>> 0; const al = () => { graine = (graine + 0x6D2B79F5) >>> 0; let t = graine; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ecouteurs = [], fx = (e) => { for (const f of ecouteurs) f(e); };
  const G = grille(monde);
  const obj = new Map(monde.objets.map((q) => [q.id, q])), habitants = monde.habitants;
  /* ceux-là, c'est le jeu qui décide quand il les avale */
  for (const q of monde.objets) if (q.genre === 'habitant' || q.genre === 'enseigne' || q.genre === 'wagonnet') q.intouchable = true;
  let t = 0, acc = 0;
  const j = { fini: false, evenements: [], extraits: {}, dedans: new Set(), stats: { avales: 0, aides: 0, presques: 0, cassee: false } };

  /* flocons placés autrement à chaque graine */
  for (const q of monde.objets) if (q.genre === 'flocon' || q.genre === 'biscuit') { const g = q.groupe.position, x = g.x + (al() - .5) * 2.4, z = g.z + (al() - .5) * 1.6; if (!G.grand[idx(x, z)]) { g.x = q.x = x; g.z = q.z = z; } }
  for (const h of habitants) { h.libre = false; h.j = { x: h.groupe.position.x, z: h.groupe.position.z, x0: h.groupe.position.x, z0: h.groupe.position.z, etat: 'calme', t: 0, a: al() * 6.28, avale: -99, colle: 0 }; }
  const hab = (id) => habitants.find((h) => h.id === id);

  /* ── le monstre, vu du jeu ── */
  let mcx = [], V = m.volume || 40, centre = { x: 0, z: 0 };
  const lireMonstre = () => {
    mcx = (m.morceaux || []).map((q) => ({ id: q.id, x: q.x, z: q.z, v: q.volume, r: rayon(q.volume), pts: q.points && q.points.length ? q.points : null }));
    if (!mcx.length) { const c = m.centre || { x: 0, z: 0 }; mcx = [{ id: 0, x: c.x != null ? c.x : c[0], z: c.z != null ? c.z : c[c.length - 1], v: V, r: rayon(V), pts: null }]; }
    let g = mcx[0]; for (const q of mcx) if (q.v > g.v) g = q; centre = g;
  };
  const distBlob = (x, z, q) => { if (q.pts) { let d = 1e9; for (const p of q.pts) { const px = p.x != null ? p.x : p[0], pz = p.z != null ? p.z : p[p.length - 1]; const e = hyp(px - x, pz - z); if (e < d) d = e; } return d; } return Math.max(0, hyp(q.x - x, q.z - z) - q.r * .85); };
  const morceauPres = (x, z, marge) => { let best = null, bd = 1e9; for (const q of mcx) { const d = distBlob(x, z, q); if (d <= marge && d < bd) { bd = d; best = q; } } return best; };
  const touche = (x, z, marge) => !!morceauPres(x, z, marge == null ? 1 : marge) || (!!m.touche && m.touche(x, z, (marge == null ? 1 : marge) + .8) > .004);
  const distMin = (x, z) => { let d = 1e9; for (const q of mcx) d = Math.min(d, distBlob(x, z, q)); return d; };

  /* ── les événements, pour la bande-annonce ── */
  const evt = (type, d) => {
    const e = Object.assign({ type, t: +t.toFixed(2), x: centre.x, z: centre.z, v: Math.round(V), ids: [], etat: cranDe(V), score: SCORES[type] || 0 }, d);
    j.evenements.push(e); fx({ genre: 'evenement', e });
    /* la photo de la scène : 1 s avant, 2 s après ; on garde la plus belle de chaque sorte */
    if (e.score && m.extrait) Promise.resolve(m.extrait(1, 2)).then((x) => { const a = j.extraits[type]; if (x && (!a || e.v >= a.e.v)) j.extraits[type] = { e, x }; }, () => {});
    return e;
  };

  /* ── la régie des gags : une bulle à la fois, des silences ── */
  const dits = {}, file = []; let libre = 0;
  const lieu = (qui, ou) => { if (qui) { const h = hab(qui); if (h && h.groupe.visible) return { x: h.groupe.position.x, y: 5, z: h.groupe.position.z, suit: qui }; } return ou || null; };
  const dire = (cle, opt = {}) => {
    const g = TX.gags[cle]; if (!g) throw new Error('gag inconnu ' + cle);
    if (!opt.encore && dits[cle] != null) return false;
    if (dits[cle] != null && t - dits[cle] < (opt.delai || 12)) return false;
    dits[cle] = t; const b = { cle, qui: g[0], texte: g[1], ou: opt.ou, prio: opt.prio || 0, silence: opt.silence || 0, t };
    file.push(b); file.sort((a, c) => c.prio - a.prio); if (file.length > 4) file.pop(); return true;
  };
  const regie = () => { while (file.length && t - file[0].t > 8 && !file[0].prio) file.shift(); if (t < libre || !file.length) return; const b = file.shift(), duree = 1.8 + b.texte.length * .045; libre = t + duree + .5 + b.silence; fx({ genre: 'bulle', cle: b.cle, qui: b.qui, texte: b.texte, ou: lieu(b.qui, b.ou), duree }); };
  const son = (nom, p) => fx({ genre: 'son', nom, p });
  const vue = (x, y, z, duree, recul) => fx({ genre: 'vue', x, y, z, duree, recul: recul || 26 });
  const carton = (cle, duree) => fx({ genre: 'carton', cle, texte: TX.cartons[cle], duree: duree || 2.6 });

  /* ── grossir, maigrir ── */
  let plafond = 149, reserve = 0;
  const grossir = (dv) => {
    if (dv > 0) { const k = Math.max(0, Math.min(dv, plafond - V)); reserve += dv - k; dv = k; }
    else dv = Math.min(0, Math.max(dv, (acte === 3 ? 620 : acte === 2 ? 150 : 30) - V)); /* les pertes ne font jamais redescendre d'un acte */
    if (!dv) return;
    const avant = cranDe(V); m.grossir(dv); V += dv; const apres = cranDe(V);
    if (avant !== apres && dv > 0) { evt('cran', { cran: apres }); son('leve'); }
  };

  /* ── avaler ── */
  const contact = new Map();
  const avaler = (q, parM) => {
    if (j.dedans.has(q.id)) return; j.dedans.add(q.id); j.stats.avales++; q.pris = t;
    if (!parM && m.avaler) m.avaler(q);
    if (GAINS[q.genre] && m.digerer) m.digerer(q.id);
    if (q.genre === 'cageot' && +q.id.slice(6) > 6 && m.digerer) m.digerer(q.id);
    const ou = { x: q.x, y: 3, z: q.z };
    let gain = GAINS[q.genre] || 0; if (q.genre === 'cageot' && +q.id.slice(6) > 6) gain = 60;
    if (gain) grossir(gain);
    evt(gain ? 'repas' : 'avale', { ids: [q.id], x: q.x, z: q.z });
    son(q.genre === 'biscuit' ? 'clac' : q.genre === 'flocon' ? 'bloup' : 'gloup');
    if (q.genre === 'flocon') dire('flocon_premier', { ou });
    else if (q.genre === 'biscuit') dire('biscuit', { ou, encore: true, delai: 25 });
    else if (q.genre === 'porridge') { dire('porridge', { ou, prio: 2 }); dire('bol', { prio: 1 }); }
    else if (q.genre === 'cageot') dire('cageot', { ou });
    else if (q.genre === 'sac') dire('sac', { ou });
    else if (q.genre === 'velo') { dire('velo', { ou }); son('clic'); }
    else if (q.genre === 'voiture') { dire('voiture', { ou }); son('j-klaxon'); }
    else if (q.genre === 'chapeau') { const n = [...j.dedans].filter((i) => i.startsWith('chapeau')).length; dire(n >= 3 ? 'chapeau_pire' : 'chapeau', { ou, prio: 1 }); if (n >= 3) evt('chapeau', { ids: [q.id] }); }
    else if (q.genre === 'horloge') { evt('horloge_sonne', { ids: [q.id] }); j.horlogeT = t; vue(q.x, 2, q.z, 2.5, 18); son('j-tictac'); }
    else if (q.genre === 'cuillere') { dire('cuillere_garde', { ou }); }
  };

  /* ── les buts ── */
  const n = (genre) => [...j.dedans].filter((i) => obj.get(i) && obj.get(i).genre === genre).length;
  const proche = (liste) => { let best = null, bd = 1e9; for (const q of liste) { const d = hyp(q.x - centre.x, q.z - centre.z); if (d < bd) { bd = d; best = q; } } return best; };
  const rive = (x) => (x < -24 ? 0 : 1);
  const libres = (f) => monde.objets.filter((q) => !j.dedans.has(q.id) && q.groupe.visible && f(q));
  const manger = (f) => { let l = libres(f); if (V < 600) { const meme = l.filter((q) => rive(q.x) === rive(centre.x)); if (meme.length) l = meme; } const p = proche(l); return p ? [{ x: p.x, z: p.z }] : []; };
  const B = {};
  const buts = [
    { id: 'flocons', acte: 1, total: 10, n: () => n('flocon'), cibles: () => manger((q) => q.genre === 'flocon') },
    { id: 'porte', acte: 1, total: 1, n: () => (j.dedans.has('porridge1') ? 1 : 0), cibles: () => [obj.get('porridge1')] },
    { id: 'egouts', acte: 1, total: 1, n: () => (B.egout && j.dedans.has('cuillere1') ? 1 : 0), cibles: () => [B.egout ? E2 : E1] },
    { id: 'cageots', acte: 2, total: 6, n: () => n('cageot'), cibles: () => manger((q) => q.genre === 'cageot') },
    { id: 'horloge', acte: 2, total: 1, n: () => (j.dedans.has('horloge1') ? 1 : 0), cibles: () => [obj.get('horloge1')] },
    { id: 'fontaine', acte: 2, total: 1, n: () => (B.entoure && mcx.length === 1 && distMin(FONTAINE.x, FONTAINE.z) > .5 ? 1 : 0),
      cibles: () => (B.entoure ? [{ x: 13, z: 14.5 }] : [{ x: 6.4, z: 5 }, { x: 19.6, z: 5 }]) },
    { id: 'lait', acte: 2, total: 1, n: () => (mcx.some((q) => q.x < -31.5) ? 1 : 0), cibles: () => [{ x: -38, z: -10 }] },
    { id: 'portes', acte: 3, total: 1, n: () => (B.portes ? 1 : 0), cibles: () => PORTES },
    { id: 'silos', acte: 3, total: 2, n: () => (B.silo0 ? 1 : 0) + (B.silo1 ? 1 : 0), cibles: () => [{ x: 52.5, z: B.silo0 ? -23 : -14 }] },
    { id: 'enseigne', acte: 3, total: 1, n: () => (B.enseigne ? 1 : 0), cibles: () => BOUTS },
    { id: 'cinema', acte: 3, total: 1, n: () => (B.toit ? 1 : 0), cibles: () => [{ x: PALACE.x, z: PALACE.z, y: B.p > 0 ? 16 : 1 }] }
  ];
  let ib = -1, tBut = 0, pause = 0, acte = 0, ouverture = o.ouverture === false ? -1 : 0;
  const but = () => (ib >= 0 && ib < buts.length ? buts[ib] : null);
  j.but = () => { const b = but(); if (!b) return { id: ouverture >= 0 ? 'ouverture' : 'fin', texte: TX.objectifs[ouverture >= 0 ? 'ouverture' : 'fin'], n: 0, total: 1, acte, cibles: [] }; return { id: b.id, texte: TX.objectifs[b.id], n: Math.min(b.total, b.n()), total: b.total, acte, cibles: b.cibles().filter(Boolean), depuis: t - tBut }; };
  const butSuivant = () => {
    ib++; const b = but(); tBut = t; if (!b) return;
    if (b.acte !== acte) { acte = b.acte;
      if (acte === 2) { plafond = 599; carton('grandi'); evt('acte', { acte }); const r = reserve; reserve = 0; grossir(Math.max(r, 155 - V)); }
      if (acte === 3) { plafond = 1799; carton('mairie'); evt('acte', { acte }); const r = reserve; reserve = 0; grossir(Math.max(r, 620 - V)); }
    }
    if (b.id === 'cinema') plafond = 2400; /* le dernier silo descend : il passe préfet pour coiffer le Palace */
    fx({ genre: 'objectif', id: b.id, texte: TX.objectifs[b.id] });
  };

  /* ── « il avance tout seul » : chemin dans les rues ── */
  const passe = (k, petit) => {
    if ((petit ? G.petit : G.grand)[k]) return false;
    const c = centreCase(k);
    if (c.x > -29 && c.x < -19 && V < 600 && !(c.z < -31) && !(c.z > -13.6 && c.z < -6.4 && B.pont < .05)) return false;
    return true;
  };
  const chemins = new Map();
  const champ = (cible) => { /* distances depuis la cible (parcours en largeur, 8 voisins) */
    const petit = V < 150, cle = idx(cible.x, cible.z) + '/' + petit + (V >= 600) + (B.pont < .05);
    let d = chemins.get(cle); if (d) return d;
    d = new Float32Array(NX * NZ).fill(1e9); let k0 = idx(cible.x, cible.z);
    if (!passe(k0, petit)) { let best = -1, bd = 1e9; for (let k = 0; k < NX * NZ; k++) if (passe(k, petit)) { const c = centreCase(k), e = hyp(c.x - cible.x, c.z - cible.z); if (e < bd) { bd = e; best = k; } } k0 = best; }
    const tas = [[0, k0]]; d[k0] = 0;
    for (let h = 0; h < tas.length; h++) { const k = tas[h][1], x = k % NX, z = (k / NX) | 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= NX || Z >= NZ) continue; const q = Z * NX + X; if (d[q] < 1e9 || !passe(q, petit)) continue; if (dx && dz && (!passe(z * NX + X, petit) || !passe(Z * NX + x, petit))) continue; d[q] = d[k] + (dx && dz ? 1.41 : 1); tas.push([0, q]); } }
    if (chemins.size > 40) chemins.clear(); chemins.set(cle, d); return d;
  };
  /* le point à viser, à quelques centimètres devant le morceau, en suivant les rues */
  j.pas_vers = (q, cible) => {
    const d = champ(cible); let k = idx(q.x, q.z);
    if (d[k] >= 1e9) { let best = k, bd = 1e9; for (let r = 1; r < 6 && bd >= 1e9; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const X = k % NX + dx, Z = ((k / NX) | 0) + dz; if (X < 0 || Z < 0 || X >= NX || Z >= NZ) continue; const i = Z * NX + X; if (d[i] < bd) { bd = d[i]; best = i; } } if (bd >= 1e9) return cible; return centreCase(best); }
    /* on descend vers la cible tant qu'on voit le point en ligne droite (sinon on rase les coins) */
    const petit = V < 150, voit = (c) => { const L = hyp(c.x - q.x, c.z - q.z); for (let u = .7; u < L; u += .7) { const i = idx(q.x + (c.x - q.x) * u / L, q.z + (c.z - q.z) * u / L); if (i !== idx(q.x, q.z) && !passe(i, petit)) return false; } return true; };
    let vise = null;
    for (let s = 0; s < 5; s++) { const x = k % NX, z = (k / NX) | 0; let best = k; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= NX || Z >= NZ) continue; if (d[Z * NX + X] < d[best]) best = Z * NX + X; } if (best === k) break; k = best; const c = centreCase(k); if (vise && !voit(c)) break; vise = c; }
    return d[k] < 1 && voit(cible) ? cible : vise || centreCase(k);
  };
  /* tirer le blob vers une ou deux cibles */
  j.conduire = (cibles, force) => {
    if (!cibles.length) return;
    const pris = new Set(), aller = (q, c) => { if (c.y > 2 && hyp(q.x - c.x, q.z - c.z) < q.r + 4) { m.attirer(c.x, c.y, c.z - 3, force, q.id); return; } const v = j.pas_vers(q, c); m.attirer(v.x, 1, v.z, force, q.id); };
    /* deux endroits à la fois et un seul morceau : il faut deux doigts */
    if (m.diviser && cibles.length > 1 && mcx.length < 2 && t - (j.tDivise || -99) > 6) { j.tDivise = t; const q = mcx[0], dx = cibles[1].x - cibles[0].x, dz = cibles[1].z - cibles[0].z, d = hyp(dx, dz) || 1; if (hyp(q.x - (cibles[0].x + cibles[1].x) / 2, q.z - (cibles[0].z + cibles[1].z) / 2) < q.r + d / 2) m.diviser({ x: q.x, z: q.z, dx: dx / d, dz: dz / d }); }
    cibles.forEach((c) => { let q = null, bd = 1e9; for (const p of mcx) { if (mcx.length >= cibles.length && pris.has(p)) continue; const e = hyp(p.x - c.x, p.z - c.z); if (e < bd) { bd = e; q = p; } } if (q) { pris.add(q); aller(q, c); } });
    /* les morceaux oubliés rentrent à la maison, par les rues */
    for (const p of mcx) if (!pris.has(p)) aller(p, centre !== p && pris.has(centre) ? centre : cibles[0]);
  };

  /* ── le joueur ── */
  let dernierGeste = 0, enSecours = false;
  j.toucher = () => { dernierGeste = t; };
  j.passer = () => { if (ouverture >= 0) finOuverture(); };
  /* pour les essais : aller droit à un but, à la bonne taille */
  j.sauter = (id) => { if (ouverture >= 0) ouverture = -1; const i = buts.findIndex((q) => q.id === id); if (i < 0) return; const vise = buts[i].acte === 1 ? 80 : buts[i].acte === 2 ? 220 : id === 'cinema' ? 1900 : 900; acte = buts[i].acte; plafond = 2400; grossir(vise - V); ib = i - 1; butSuivant(); };
  j.secours = (oui) => { if (oui === undefined) return enSecours; if (oui === enSecours) return enSecours; enSecours = oui; carton(oui ? 'secours' : 'monstre', 1.6); if (!oui) { j.projecteur(null); dernierGeste = t; } return enSecours; };

  /* ── « Au secours ! » : quatre outils ── */
  const outils = j.outils = { proj: null, chaud: 0, repos: 0, volets: {}, recharge: {}, sels: [], leurre: null, leurreUse: false };
  j.projecteur = (p) => { if (p && outils.repos > t) return false; outils.proj = p ? { x: borne(p.x, -30, 55), z: borne(p.z, -30, 34) } : null; if (!p) monde.regler({ projecteur: null }); return true; };
  const fermer = (ids) => monde.regler({ volets: ids });
  const poserVolets = () => fermer(Object.keys(outils.volets).filter((id) => outils.volets[id] > t));
  j.volet = (id) => { if ((outils.recharge[id] || 0) > t) return false; outils.volets[id] = t + 10; outils.recharge[id] = t + 30; poserVolets(); evt('volets', { ids: [id] }); dire('volets', { encore: true, delai: 6 }); son('clac'); return true; };
  j.sel = (pts) => { if (outils.sels.filter((s) => !s.mairie && s.fin > t).length >= 3 || pts.length < 2) return false; const p = [pts[0]]; let L = 0; for (let i = 1; i < pts.length; i++) { const a = p[p.length - 1], b = pts[i], d = hyp(b[0] - a[0], b[1] - a[1]); if (L + d > 25) { const k = (25 - L) / d; p.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); break; } L += d; p.push(b); } outils.sels.push({ pts: p, fin: t + 30, froid: 0 }); son('sel'); return true; };
  j.leurre = (x, z) => { if (outils.leurreUse) return false; if (!outils.leurre) dire('leurre', { ou: { x, y: 4, z } }); outils.leurre = { x: borne(x, -56, 56), z: borne(z, -34, 34) }; return true; };

  /* ── sel, lumière, froid ── */
  const distSeg = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = borne(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return { d: hyp(px - a[0] - dx * k, pz - a[1] - dz * k), x: a[0] + dx * k, z: a[1] + dz * k }; };
  const miettes = [];
  const saler = () => {
    for (const s of outils.sels) { if (s.fin <= t) continue;
      for (const q of mcx) for (let i = 1; i < s.pts.length; i++) { const c = distSeg(q.x, q.z, s.pts[i - 1], s.pts[i]); if (c.d > q.r * .9 || t < s.froid) continue;
        if (!s.touche) s.touche = t;
        if (t - s.touche < 1.2) { m.repousser(c.x, c.z, q.r + 2, 1); return; }
        s.froid = t + 14; s.touche = 0; const perte = Math.min(V * .08, V - 30); if (perte > 1) { grossir(-perte); miettes.push({ x: c.x, z: c.z, v: perte }); fx({ genre: 'miette', x: c.x, z: c.z }); }
        evt('sel', { x: c.x, z: c.z }); dire('sel', { ou: { x: c.x, y: 3, z: c.z }, encore: true, delai: 15, prio: 1 }); son('sel'); return; } }
    outils.sels = outils.sels.filter((s) => s.fin > t);
  };
  const rincer = (tout) => { for (let i = miettes.length - 1; i >= 0; i--) { const q = miettes[i]; if (!tout && !(touche(FONTAINE.x, FONTAINE.z, 5.5) && touche(q.x, q.z, 4))) continue; miettes.splice(i, 1); grossir(q.v); dire('rince', { encore: true, delai: 20 }); fx({ genre: 'rince' }); } };
  /* la lampe est sur le toit du Palace : ce qui est derrière une voiture, un cageot ou un mur est à l'ombre */
  const LAMPE = [13, 19.6, -22];
  const coupe = (x, z, bx, bz, l, p, h) => { let a = 0, b = 1; const d = [x - LAMPE[0], 1 - LAMPE[1], z - LAMPE[2]], mn = [bx - l / 2, 0, bz - p / 2], mx = [bx + l / 2, h, bz + p / 2]; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-6) { if (LAMPE[i] < mn[i] || LAMPE[i] > mx[i]) return false; continue; } let u = (mn[i] - LAMPE[i]) / d[i], v = (mx[i] - LAMPE[i]) / d[i]; if (u > v) { const w = u; u = v; v = w; } a = Math.max(a, u); b = Math.min(b, v); if (a > b) return false; } return b > 0 && a < 1; };
  const aLOmbre = (q) => monde.objets.some((c) => (c.genre === 'voiture' || c.genre === 'cageot') && !j.dedans.has(c.id) && coupe(q.x, q.z, c.x, c.z, c.taille[0], c.taille[2], c.taille[1])) || monde.solides.some((s) => s.genre === 'boite' && s.qui !== 'palace' && s.qui !== 'pont' && s.h > 3 && coupe(q.x, q.z, s.x, s.z, s.l, s.p, s.y + s.h / 2));
  let spot = null;
  const eclairer = (cible, vite, force) => {
    if (!spot) spot = { x: cible.x, z: cible.z };
    const d = hyp(cible.x - spot.x, cible.z - spot.z); if (d > .01) { const k = Math.min(1, vite * PAS / d); spot.x += (cible.x - spot.x) * k; spot.z += (cible.z - spot.z) * k; }
    monde.regler({ projecteur: spot });
    for (const q of mcx) if (distBlob(spot.x, spot.z, q) < 6) {
      if (aLOmbre(q)) { if (dire('ombre', { encore: true, delai: 100 })) evt('cache_ombre', { x: q.x, z: q.z }); continue; }
      m.repousser(spot.x, spot.z, 7 + q.r, force); grossir(-2 * PAS * force);
      if (t - (B.tProj || -99) > 8) { B.tProj = t; evt('projecteur', { x: q.x, z: q.z }); }
    }
  };
  const camion = { x: 43, z: 18, actif: false, t: 0 }; j.camion = camion;
  const refroidir = () => {
    if (acte !== 3 || B.toit) { camion.actif = false; if (B.gele) { B.gele = false; m.froid(null); } return; }
    camion.actif = (t % 45) < 16;
    const tx = camion.actif ? borne(centre.x, -5, 50) : 43, tz = camion.actif ? borne(centre.z + 8, -10, 18) : 18, d = hyp(tx - camion.x, tz - camion.z);
    if (d > .1) { const k = Math.min(1, 2.4 * PAS / d); camion.x += (tx - camion.x) * k; camion.z += (tz - camion.z) * k; }
    if (B.gele && !(camion.actif && touche(camion.x, camion.z, 5))) { B.gele = false; m.froid(null); }
    if (camion.actif && touche(camion.x, camion.z, 5)) { B.gele = true; m.froid(camion.x, camion.z, 8); if (t - (B.tFroid || -99) > 60) { B.tFroid = t; evt('froid'); dire('froid', { ou: { x: camion.x, y: 5, z: camion.z }, encore: true }); } }
  };
  const passeCentre = [];
  const resistance = () => {
    if (acte === 2) {
      if (!B.selPose) { B.selPose = true; outils.sels.push({ pts: SEL_MAIRIE, fin: t + 1e6, froid: 0, mairie: true }); carton('sel', 1.8); }
      const phase = t % 17; if (phase < 5 && !enSecours) { const c = passeCentre[0] || centre; eclairer({ x: c.x, z: c.z }, 7, .5); B.lampe = true; } else if (B.lampe && !enSecours) { B.lampe = false; spot = null; monde.regler({ projecteur: null }); }
    } else if (acte === 3 && !enSecours) {
      for (const s of outils.sels) if (s.mairie) s.fin = 0;
      if (B.p > .05 || B.toit) { if (spot) { spot = null; monde.regler({ projecteur: null }); } }
      else if (t % 18 < 10) eclairer(centre, 4.5, .7); else if (spot) { spot = null; monde.regler({ projecteur: null }); }
      const b = but(); if (b && b.id === 'portes' && t - tBut > 8 && !B.voletsFait) { B.voletsFait = true; j.volet('biscuiterie'); }
    }
  };

  /* ── l'autorail : un passage par minute ; il freine, se fait avaler, repeindre ── */
  const tr = monde.train, TR = { x: -52, h: 40, frein: 0, pris: 0, v: 0 }; tr.auto = false;
  const rose = () => tr.objet.groupe.traverse((q) => { if (q.material && q.material.color && !q.userData.rose) { q.userData.rose = 1; q.material = q.material.clone(); q.material.color.setRGB(1, .38, .62); } });
  const autorail = () => {
    const g = tr.objet.groupe;
    if (ouverture >= 0) { const k = borne(ouverture / 6, 0, 1); TR.x = -76 + 24 * (1 - (1 - k) * (1 - k)); tr.etat = k < 1 ? 'arrive' : 'gare'; }
    else if (TR.pris) { if (t - TR.pris > 14) { TR.pris = 0; j.dedans.delete(tr.objet.id); if (m.recracher) m.recracher(tr.objet.id, { x: -45, z: -34 }); rose(); TR.h = 8; dire('train_rose', { prio: 2 }); son('plop'); } else return; }
    else {
      if (TR.frein > t) tr.etat = 'freine';
      else { TR.h += PAS; const c = TR.h % 60; let x = -52, etat = 'gare';
        if (c > 8 && c < 20) { const k = c - 8; x = -52 + (k < 3 ? k * k * 2 : 18 + (k - 3) * 12); etat = 'roule'; }
        else if (c >= 20 && c < 48) { x = 90; etat = 'parti'; }
        else if (c >= 48) { const k = 60 - c; x = -52 - (k < 3 ? k * k * 2 : 18 + (k - 3) * 12); etat = 'arrive'; }
        TR.x = x; tr.etat = etat; }
      const q = mcx.find((p) => p.z - p.r < -32.5 && p.x > TR.x - 8 && p.x < TR.x + 20);
      if (q && tr.etat !== 'parti') {
        if (V >= 600 && distBlob(borne(q.x, TR.x - 8, TR.x + 8), -34, q) < 2.5) { TR.pris = t; j.dedans.add(tr.objet.id); if (m.avaler) m.avaler(tr.objet); evt('train_avale', { ids: [tr.objet.id], x: TR.x, z: -34 }); vue(TR.x, 2, -32, 3, 30); dire('train_avale', { prio: 3, silence: 1 }); son('gloup'); return; }
        else if (V >= 150 && V < 600 && q.x > TR.x + 6 && tr.etat !== 'gare' && t - (B.tFrein || -99) > 20) { B.tFrein = t; TR.frein = t + 4; evt('train_frein', { x: TR.x, z: -34 }); dire('train_frein', { prio: 1 }); son('j-klaxon'); }
        else if (V < 150 && tr.etat !== 'gare' && Math.abs(q.x - TR.x - 9) < 2 && !B.colle) { B.colle = { id: q.id, fin: t + 4 }; dire('train_colle', { prio: 2 }); son('plop'); }
      }
    }
    if (B.colle) { if (t < B.colle.fin && m.teleporter && TR.x < 54 && TR.x > -58) m.teleporter(B.colle.id, TR.x + 9, -34); else if (t > B.colle.fin + 15) B.colle = null; }
    tr.x = TR.x; tr.visible = TR.x > -76 && TR.x < 72; g.visible = tr.visible; if (!TR.pris) { g.position.set(TR.x, 2.7 + (tr.etat === 'roule' ? Math.sin(t * 22) * .04 : 0), -34); }
  };

  /* ── les habitants : ils fuient, chacun avec sa dignité ── */
  const VITESSE = [0, 6.5, 5, 4.2, 3.2, 1.7];
  const marche = (h, a, v) => { const s = h.j; for (const d of [0, .7, -.7, 1.5, -1.5, 2.4, -2.4]) { const x = s.x + Math.cos(a + d) * v * PAS, z = s.z + Math.sin(a + d) * v * PAS, X = s.x + Math.cos(a + d) * 1.2, Z = s.z + Math.sin(a + d) * 1.2; if (Math.abs(X) < 58 && Math.abs(Z) < 36 && !G.petit[idx(X, Z)] && !(X > -29.5 && X < -18.5 && !(Z < -31) && !(Z > -13.5 && Z < -6.5 && B.pont < .05))) { s.x = x; s.z = z; s.dir = a + d; return true; } } return false; };
  const gens = () => {
    for (const h of habitants) { const s = h.j, g = h.groupe; let y = 2.1, pench = 0;
      if (s.etat === 'avale') { if (t - s.t > 6) { s.etat = 'colle'; s.t = t; j.dedans.delete(h.id);  const a = al() * 6.28, r = centre.r + 2; let x = centre.x + Math.cos(a) * r, z = centre.z + Math.sin(a) * r; if (G.grand[idx(x, z)] || (x > -29.5 && x < -18.5)) { x = s.x0; z = s.z0; } if (m.recracher) m.recracher(h.id, { x, z }); s.x = x; s.z = z; g.visible = true; g.scale.setScalar(1); evt('habitant_ressort', { ids: [h.id] }); dire('recrache', { ou: { x, y: 5, z }, encore: true }); son('plop'); } else continue; }
      const d = distMin(s.x, s.z), peur = V < 150 ? (h.id === 'pichon' ? 0 : 2.5) : 7;
      if (h.id === 'anatole' && B.pont > .05 && s.pont) { s.x = -24; s.z = -10; y = 2.1 + B.pont * 9; }
      else if (d < peur && s.etat !== 'gag') {
        if (s.etat !== 'fuit') { s.etat = 'fuit'; s.t = t; }
        const a = Math.atan2(s.z - centre.z, s.x - centre.x), lent = s.colle > t ? .4 : 1;
        if (t > (s.chute || 0)) { marche(h, h.dignite === 5 ? 0 : a, VITESSE[h.dignite] * lent); if (h.dignite < 5 && al() < PAS / 7) s.chute = t + 1.6; }
        if (t < (s.chute || 0)) pench = 1.1; else if (h.dignite < 5) { y += Math.abs(Math.sin(t * 9 + h.phase)) * .9; pench = Math.sin(t * 9 + h.phase) * .12; }
      } else if (s.etat === 'va') { const dd = hyp(s.but.x - s.x, s.but.z - s.z); if (dd > 1) { marche(h, Math.atan2(s.but.z - s.z, s.but.x - s.x), 4.5); y += Math.abs(Math.sin(t * 8 + h.phase)) * .6; } if (t > s.fin) s.etat = 'calme'; }
      else if (s.etat === 'fuit' && d > peur + 3) s.etat = 'calme';
      else if (h.dignite === 5) { s.x = borne(s.x + Math.cos(t * .12) * 1.2 * PAS, -55, 55); }
      if (V >= 250 && s.etat !== 'colle' && t - s.avale > 35 && !j.dedans.has(h.id) && d < .6 && !(s.pont && B.pont > .05)) { s.etat = 'avale'; s.t = s.avale = t; j.dedans.add(h.id); if (m.avaler) m.avaler(h); evt('habitant_avale', { ids: [h.id], x: s.x, z: s.z, nom: h.nom }); vue(s.x, 2, s.z, 2.2, 22); if (h.id === 'falot') dire('terminus', { prio: 3, silence: 1.2, ou: { x: s.x, y: 4, z: s.z } }); else dire('avale_hab', { prio: 1, ou: { x: s.x, y: 4, z: s.z }, encore: true, delai: 25 }); son('gloup'); continue; }
      if (s.etat === 'colle' && t - s.t > 8) s.etat = 'calme';
      g.position.set(s.x, y, s.z); g.rotation.z = pench; h.x = s.x; h.z = s.z;
    }
  };
  const envoyer = (id, x, z, duree) => { const h = hab(id); if (h && h.j.etat !== 'avale') { h.j.etat = 'va'; h.j.but = { x, z }; h.j.fin = t + duree; } };
  const poser = (id, x, z) => { const h = hab(id); if (h && h.j.etat !== 'avale') { h.j.x = x; h.j.z = z; h.j.etat = 'gag'; h.j.fin = t + 6; h.groupe.position.set(x, 2.1, z); setTimeoutJeu(6, () => { if (h.j.etat === 'gag') h.j.etat = 'calme'; }); } };
  const differes = []; const setTimeoutJeu = (s, f) => differes.push({ t: t + s, f });

  /* ── les gags, au fil des lieux ── */
  const pres = (id, marge) => { const h = hab(id); return h && h.groupe.visible && distMin(h.j.x, h.j.z) < marge; };
  const gags = () => {
    const mignon = V < 150, ici = (x, z, mg) => touche(x, z, mg);
    if (mignon && pres('pichon', 5)) { dire('balai', { prio: 1 }); if (dits.balai != null && t - dits.balai > 7) dire('balai2'); }
    if (mignon && distMin(-48.5, -15) < 6) { if (dire('sifflet')) son('j-sifflet'); }
    if (V >= 150 && pres('falot', 9)) { if (dire('sifflet_bulles', { prio: 1 })) son('j-sifflet'); }
    /* la cuillère, premier temps : silence, gros plan */
    if (dits.cuillere1 == null && !j.dedans.has('cuillere1') && (distMin(E2.x, E2.z) < 9)) { dire('cuillere1', { prio: 3, silence: 2.5, ou: { x: 13, y: 5.5, z: 18 } }); libre = Math.min(libre, t + .6); vue(13, 2, 18, 3.4, 15); son('j-theremine'); evt('cuillere_1', { x: 13, z: 18 }); }
    /* deuxième temps : Mme Pichon attaque à la cuillère et goûte */
    if (acte === 2 && j.dedans.has('cuillere1') && !B.framboise && t - tBut > 5 && centre.x > -15) { B.framboise = t; poser('pichon', centre.x - centre.r - 1.2, centre.z + 2); setTimeoutJeu(1.6, () => { dire('cuillere2', { prio: 3, silence: 2 }); evt('cuillere_2'); vue(centre.x - centre.r, 3, centre.z, 2.6, 20); }); }
    /* le garde et ses véhicules */
    if (acte >= 2 && pres('anatole', 10)) { B.pv = B.pv || { n: 0, t: -99 }; if (t - B.pv.t > 30) { dire(['pv_velo', 'pv_pied', 'pv_trott', 'pv'][B.pv.n % 4], { encore: true, prio: 1 }); B.pv.n++; B.pv.t = t; } }
    /* le professeur se trompe à chaque acte */
    if (acte === 2 && pres('lachaume', 9)) dire('lachaume2', { prio: 1 });
    if (acte === 3 && B.p > .2 && !B.lach) { B.lach = true; poser('lachaume', 6, -11); dire('lachaume1', { prio: 3 }); }
    if (acte === 3 && B.lach && !(B.p > 0) && (but() || {}).id !== 'cinema' || acte === 3 && !B.lach && t - tBut > 9 && distMin(8, -9) > 22) dire('lachaume3', { prio: 1 });
    /* le volet de Mme Pichon */
    if (V >= 150 && ici(-30, 4, 7) && !B.volet) { B.volet = true; const f = (s, cle, ferme) => setTimeoutJeu(s, () => { dire(cle, { prio: 2, ou: { x: -31, y: 8, z: 4 } }); outils.volets.pichon = ferme ? t + 99 : 0; poserVolets(); son('clac'); }); f(.3, 'volet1', true); f(3.5, 'volet2', false); f(6.5, 'volet3', true); setTimeoutJeu(14, () => { outils.volets.pichon = 0; poserVolets(); }); }
    /* le salon de coiffure */
    if (ici(-33, 25, 7)) { if (t - (B.salonT || -99) > 3) { B.salon = (B.salon || 0) + 1; if (B.salon === 4) dire('salon4', { prio: 2, ou: { x: -33, y: 8, z: 23 } }); else if (B.salon === 1) dire('salon1', { ou: { x: -33, y: 8, z: 23 } }); } B.salonT = t; }
    if (acte >= 2 && ici(7, 22, 6)) dire('file', { ou: { x: 6, y: 7, z: 23 } });
    if (V >= 150 && ici(36, 4, 6) && !B.pompiers) { B.pompiers = true; dire('pompiers', { prio: 1, ou: { x: 37, y: 7, z: 4 } }); setTimeoutJeu(2, () => { dire('merci', { prio: 1 }); fx({ genre: 'brille', duree: 6 }); }); setTimeoutJeu(8, () => dire('lance', { ou: { x: 36, y: 4, z: 8 } })); }
    if (acte === 3 && distMin(55.5, -21) < 12 && !B.pan) { B.pan = true; fx({ genre: 'panneau', texte: 'COMPLET' }); dire('silo1', { ou: { x: 55.5, y: 20, z: -21 } }); }
    if (j.horlogeT && t - j.horlogeT > 25 && !B.midi) { B.midi = true; dire('midi', { prio: 3, silence: .5 }); son('j-midi'); evt('horloge_sonne'); setTimeoutJeu(2, () => { dire('a_table', { prio: 3 }); for (const h of habitants) envoyer(h.id, -1 + al() * 4, 21 + al(), 6); }); }
    if (acte === 2 && t - tBut > 12 && !B.pluie && (but() || {}).id === 'fontaine') { B.pluie = t; fx({ genre: 'pluie', duree: 8 }); evt('pluie'); dire('pluie', { prio: 2 }); setTimeoutJeu(3, () => { rincer(true); dire('attend', { prio: 1 }); }); }
    if (acte >= 2 && distMin(22, 17.5) < 9 && !B.recul && !j.dedans.has('voiture2') && V < 600) { B.recul = t; dire('recule', { ou: { x: 22, y: 5, z: 17.5 } }); }
    if (B.recul && t - B.recul < 7) { const q = obj.get('voiture2'); if (!j.dedans.has(q.id) && q.groupe.position.x < 30) { q.groupe.position.x += .9 * PAS; q.x = q.groupe.position.x; } }
    if (mignon && ici(13, -14.5, 3)) dire('affiche', { ou: { x: 6, y: 6, z: -16 } });
    if (V >= 150 && ici(6, 22, 3)) dire('miroir', { ou: { x: 6, y: 5, z: 23 } });
    if (ici(52, 4, 4)) { if (dire('lavoir')) fx({ genre: 'propre' }); }
    if (mcx.length > 1) { if (!B.deux) { B.deux = t; evt('division', { x: centre.x, z: centre.z }); } if (t - B.deux > 30 && !B.maire) { B.maire = t; const q = mcx.find((p) => p !== centre); dire('maire', { prio: 3, silence: 1, ou: { x: -13, y: 11, z: -16 } }); vue(-13, 8, -16, 3, 30); evt('maire', { x: q.x, z: q.z }); setTimeoutJeu(3, () => dire('maire_demis')); } }
    else { if (B.deux && t - B.deux > 2.5) { dire('bonjour1', { prio: 1 }); dire('bonjour2', { prio: 1 }); evt('fusion'); son('plop'); } B.deux = 0; }
  };

  /* ── les lieux qui comptent pour les buts ── */
  B.pont = 0; B.p = 0;
  const lieux = () => {
    const b = but(), id = b && b.id;
    /* la porte à jour */
    if (V < 150 && !B.porte && mcx.some((q) => distBlob(PORTE_GARE.x, PORTE_GARE.z - .6, q) < .8)) { B.porte = true; evt('porte_dessous', PORTE_GARE); }
    if (V >= 150 && B.porte && !B.coince && touche(PORTE_GARE.x, PORTE_GARE.z + 1, 1)) { B.coince = true; dire('coince', { prio: 2, ou: { x: -52, y: 6, z: -15 } }); }
    /* les égouts */
    if (V < 300 && !B.egout && acte === 1 && touche(E1.x, E1.z, 1) && (id === 'egouts' || j.dedans.has('porridge1'))) { B.egout = t; evt('egout', E1); dire('egout', { prio: 2 }); son('gloup'); if (m.teleporter) setTimeoutJeu(2, () => m.teleporter(centre.id, E2.x - 5.5, E2.z)); }
    if (acte === 1 && !B.egout && touche(E2.x, E2.z, 1) && id === 'egouts') B.egout = t;
    /* la fontaine : de la matière de deux côtés à la fois, puis on se ressoude */
    if (id === 'fontaine' && !B.entoure && V >= 100 && touche(FONTAINE.x - 6, FONTAINE.z, 2.5) && touche(FONTAINE.x + 6, FONTAINE.z, 2.5)) { B.entoure = true; evt('division', FONTAINE); vue(13, 0, 5, 2.5, 45); son('etire'); }
    /* le pont : Anatole le lève quand la chose approche de la Lait… avec lui dessus */
    if (acte === 2 && !B.leve && distMin(-17, -10) < 6) { B.leve = t; const h = hab('anatole'); if (h.j.etat !== 'avale') { h.j.pont = true; h.j.x = -24; h.j.z = -10; h.j.etat = 'calme'; } dire('garde_leve', { prio: 2 }); setTimeoutJeu(3, () => { dire('pont', { prio: 2 }); }); evt('pont_leve', { x: -24, z: -10 }); son('clac'); }
    const cible = B.leve && t - B.leve < 18 ? 1 : 0;
    if (B.pont !== cible) { B.pont = borne(B.pont + (cible ? PAS / 3 : -PAS / 3), 0, 1); monde.regler({ pont: B.pont }); if (B.pont === 0) { const h = hab('anatole'); if (h.j.pont) { h.j.pont = false; h.j.x = -17; h.j.z = -10; } } }
    if (V >= 150 && !B.traversee && mcx.some((q) => q.x < -31) && B.venu) { B.traversee = true; evt('traversee_riviere', { x: -24 }); }
    if (mcx.some((q) => q.x > -15)) B.venu = true;
    const dans = mcx.find((q) => q.x > -28 && q.x < -20 && q.z > -28 && !(q.z > -14 && q.z < -6 && B.pont < .05));
    if (dans && V < 150) { if (dire('flotte', { prio: 2 })) { evt('baignade', { x: dans.x, z: dans.z }); setTimeoutJeu(2.5, () => dire('flotte2', { prio: 2 })); } }
    /* les deux portes de la biscuiterie, les silos */
    if (id === 'portes' && !B.portes) B.tPortes = PORTES.every((p) => touche(p.x, p.z, 2.6)) && !(outils.volets.biscuiterie > t) ? (B.tPortes || 0) + PAS : Math.max(0, (B.tPortes || 0) - PAS);
    if (id === 'portes' && !B.portes && B.tPortes > 3) { B.portes = true; evt('porte_dessous', { x: 37, z: -16 }); son('clac'); }
    if (acte === 3 && B.portes) SILOS.forEach((s, i) => { /* le second communique avec le premier : collé au pied, ou dix secondes après */
      if (!B['silo' + i] && V >= 600 && ((touche(s.x, s.z, 5.5) && (B['ts' + i] = (B['ts' + i] || 0) + PAS) > 4) || (i && B.silo0 && t - B.silo0 > 10))) { B['silo' + i] = t; grossir(600); evt('silo', { x: s.x, z: s.z }); vue(55, 6, -20, 2.5, 40); son('gloup'); fx({ genre: 'panneau', texte: i ? null : 'BIENTÔT VIDE' }); if (!B.silodit) { B.silodit = true; dire('silo2', { prio: 2, ou: { x: 55.5, y: 20, z: -21 } }); } else dire('silo3', { prio: 2, ou: { x: 55.5, y: 12, z: -18 } }); } });
    /* l'enseigne : des deux bouts, ou elle penche et casse */
    if (!B.enseigne && V >= 600 && acte === 3) { const q = obj.get('enseigne1'), a = touche(BOUTS[0].x, BOUTS[0].z, 2.6), c = touche(BOUTS[1].x, BOUTS[1].z, 2.6);
      if (a && c && (B.deuxbouts = (B.deuxbouts || 0) + PAS) > 2.5) { B.enseigne = 'entiere'; j.dedans.add(q.id); q.groupe.rotation.z = 0; if (m.avaler) m.avaler(q); evt('enseigne_entiere', { ids: [q.id], x: q.x, z: q.z }); vue(43.8, 4, -13, 3, 30); dire('enseigne_entiere', { prio: 3, silence: 1 }); son('gloup'); }
      else if ((a || c) && !(a && c)) { B.penche = (B.penche || 0) + PAS; q.groupe.rotation.z = (a ? 1 : -1) * Math.min(.45, B.penche * .09); if (B.penche > 1) dire('enseigne_penche', { prio: 2, ou: { x: q.x, y: 12, z: q.z } }); if (B.penche > 9) { B.enseigne = 'cassee'; j.stats.cassee = true; j.dedans.add(q.id); if (m.avaler) m.avaler(q); evt('enseigne_cassee', { ids: [q.id], x: q.x, z: q.z }); vue(43.8, 6, -13, 3, 30); dire('enseigne_cassee', { prio: 3, silence: 1 }); son('clac'); } } }
    /* le Palace */
    if (id === 'cinema' && !B.toit && V >= 600) {
      /* la vraie matière doit y monter pour de bon ; si elle peine quarante secondes, le film triche */
      if (distBlob(PALACE.x, PALACE.z, centre) <= 3) { B.p += PAS / (m.faux === false || m.sommet != null ? 40 : 16); if (m.sommet != null) { const h = m.sommet; if (h > 16) B.p = 1; else B.p = Math.max(B.p, Math.min(.9, (h - 4) / 14)); } m.attirer(13, 17, -19, 1.3, centre.id); if (B.p > .15 && !B.esc) { B.esc = true; evt('escalade', PALACE); dire('escalade', { prio: 2 }); vue(13, 8, -16, 4, 55); son('etire'); } }
      else B.p = Math.max(0, B.p - PAS / 14);
      if (B.p >= 1) surLeToit();
    }
  };
  const surLeToit = () => {
    if (B.toit) return; B.toit = t; B.p = 1; evt('sur_toit', { x: 13, z: -22 }); spot = null; monde.regler({ projecteur: null }); /* s'il n'y est pas monté pour de bon, la « glissade préparée » le pose là-haut */
    if (m.teleporter) { if (m.sommet == null) m.teleporter(centre.id, 13, -15); else if (m.sommet < 16) m.teleporter(centre.id, 13, -20, 19); } dire('toit', { prio: 3, silence: .8 }); vue(13, 14, -20, 3.5, 55);
    setTimeoutJeu(4, () => { B.ouvre = t; fx({ genre: 'salle' }); dire('salle', { prio: 3 }); });
    setTimeoutJeu(9.5, () => fin());
  };
  const fin = () => {
    j.fini = true; monde.regler({ volets: false, projecteur: null }); evt('fin'); fx({ genre: 'fin', bilan: j.bilan() });
  };
  j.bilan = () => ({ cran: cranDe(V), volume: Math.round(V), evenements: j.evenements, extraits: j.extraits, avales: j.stats.avales, mentions: [j.dedans.size > 45 && 'Gourmet', !j.stats.cassee && 'Poli', V >= 1800 && 'Municipal'].filter(Boolean), cassee: j.stats.cassee, duree: t });

  if (m.surEvenement) m.surEvenement((e) => {
    const eid = e.id != null ? e.id : e.ids && e.ids[0];
    if (e.type === 'sur_toit') { const b = but(); if (b && b.id === 'cinema' && (!e.qui || e.qui === 'palace')) surLeToit(); }
    else if (e.type === 'escalade') { const b = but(); if (b && b.id === 'cinema') B.p = Math.max(B.p, .3); }
    else if (e.type === 'porte_dessous' && e.qui === 'gare' && V < 150 && !B.porte) { B.porte = true; evt('porte_dessous', PORTE_GARE); }
    else if (e.type === 'avale' && eid != null) { const q = obj.get(eid); if (q && !q.intouchable) avaler(q, true); }
  });

  /* ── l'ouverture : l'autorail, la caisse qui suinte, la petite chose ── */
  const finOuverture = () => { ouverture = -1; carton('faim'); dernierGeste = t; butSuivant(); };
  const prologue = () => {
    ouverture += PAS;
    if (ouverture > 6.5 && dits.caisse == null) { dire('caisse', { ou: { x: -40, y: 4, z: -29.5 } }); vue(-40, 1, -30, 6, 20); son('splosh'); }
    if (ouverture > 9 && ouverture < 16) m.attirer(-39, 1, -33.6, .8);
    if (ouverture > 13.5) dire('panneau', { ou: { x: -38, y: 9, z: -36 } });
    if (ouverture > 14 && dits.vuePanneau == null) { dits.vuePanneau = t; vue(-38, 4, -35, 4, 32); }
    if (ouverture > 19) finOuverture();
  };

  /* ── un pas ── */
  let tc = 0;
  const unPas = () => {
    t += PAS; lireMonstre();
    for (let i = differes.length - 1; i >= 0; i--) if (differes[i] && differes[i].t <= t) differes.splice(i, 1)[0].f();
    autorail();
    if (ouverture >= 0) { prologue(); regie(); return; }
    if ((tc += PAS) > .5) { tc = 0; passeCentre.push({ x: centre.x, z: centre.z }); while (passeCentre.length > 4) passeCentre.shift(); }

    /* ce qui est à portée se mange */
    for (const q of monde.objets) {
      if (q.genre === 'habitant' || q.genre === 'wagonnet' || q.genre === 'enseigne' || j.dedans.has(q.id) || !q.groupe.visible) continue;
      const k = touche(q.x, q.z, Math.min(1.2, q.taille[0] * .3)) || !!(m.contient && m.contient(q.id));
      if (m.faux && q.genre === 'voiture' && k && V >= 150 && V < 600) { const d = hyp(q.x - centre.x, q.z - centre.z) || 1, x = q.x + (q.x - centre.x) / d * 1.3 * PAS, z = q.z + (q.z - centre.z) / d * 1.3 * PAS; if (!G.grand[idx(x, z)] && !(x > -29 && x < -19)) { q.groupe.position.x = q.x = x; q.groupe.position.z = q.z = z; } if (dire('voiture', { ou: { x, y: 4, z } })) son('j-klaxon'); continue; }
      if (!k || V < q.seuil) { if (contact.has(q.id)) contact.set(q.id, Math.max(0, contact.get(q.id) - PAS)); continue; }
      const c = (contact.get(q.id) || 0) + PAS; contact.set(q.id, c);
      if (c > (DIGESTE[q.genre] || 2) * (m.faux ? 1 : 1.6)) avaler(q);
    }
    lieux(); gags(); gens(); resistance(); saler(); rincer(false); refroidir();
    if (B.ouvre) monde.regler({ facade: Math.min(1, (t - B.ouvre) / 2) });

    /* « Au secours ! » : ses outils */
    if (outils.proj) { eclairer(outils.proj, 18, 1); if ((outils.chaud += PAS) > 8) { outils.proj = null; outils.chaud = 0; outils.repos = t + 3; spot = null; monde.regler({ projecteur: null }); dire('chauffe', { encore: true, delai: 8 }); } }
    else { outils.chaud = Math.max(0, outils.chaud - PAS); if (enSecours && spot) { spot = null; monde.regler({ projecteur: null }); } }
    for (const id in outils.volets) if (outils.volets[id] && outils.volets[id] <= t) { outils.volets[id] = 0; poserVolets(); }
    if (outils.leurre && !outils.leurreUse && touche(outils.leurre.x, outils.leurre.z, 1)) { outils.leurreUse = true; outils.leurre = null; grossir(60); evt('leurre'); dire('gobe', { prio: 2 }); son('gloup'); fx({ genre: 'gobe' }); }

    /* qui mène ? */
    const b = but();
    if (b) {
      const depuis = t - tBut, cibles = b.cibles().filter(Boolean);
      if (depuis > 100 && !b.aide) { b.aide = true; j.stats.aides++; dire('aide', { prio: 1 }); }
      if (enSecours) {
        if (outils.leurre && hyp(outils.leurre.x - centre.x, outils.leurre.z - centre.z) < 32) j.conduire([outils.leurre], .9);
        else { const f = manger((q) => (GAINS[q.genre] || 0) > 0 && V >= q.seuil); j.conduire(f.length && depuis < 60 ? f : cibles, .7); }
      } else if (b.aide || t - dernierGeste > 20) j.conduire(cibles, b.aide ? 1 : .75);
      if (b.n() >= b.total) { if (!pause) { pause = t + 3.5; son('plop'); fx({ genre: 'reussi', id: b.id }); } if (t >= pause) { pause = 0; butSuivant(); } }
      else if (depuis > 190) { /* jamais bloqué : le film continue */
        j.stats.presques++; (j.stats.ratés = j.stats.ratés || []).push(b.id); dire('presque', { prio: 2, encore: true });
        if (b.id === 'cinema') surLeToit();
        if (b.id === 'silos') { B.silo0 = B.silo1 = true; grossir(600); }
        butSuivant();
      }
    }
    if (V < plafond && reserve > 0 && !j.fini) { const k = Math.min(reserve, plafond - V); reserve -= k; grossir(k); }
    regie();
  };

  j.pas = (dt) => { acc += Math.min(dt, .25); while (acc >= PAS - 1e-9) { acc -= PAS; if (!j.fini) unPas(); else { t += PAS; lireMonstre(); if (B.ouvre && t - B.ouvre < 2.2) monde.regler({ facade: Math.min(1, (t - B.ouvre) / 2) }); for (let i = differes.length - 1; i >= 0; i--) if (differes[i] && differes[i].t <= t) differes.splice(i, 1)[0].f(); gens(); regie(); } } };
  j.ecouter = (f) => { ecouteurs.push(f); };
  Object.defineProperty(j, 't', { get: () => t }); Object.defineProperty(j, 'etat', { get: () => ({ V, cran: cranDe(V), acte, morceaux: mcx, centre, pont: B.pont, escalade: B.p, ouverture, salle: !!B.ouvre }) });
  j.miettes = miettes; lireMonstre();
  return j;
};
})(typeof window !== 'undefined' ? window : globalThis);
