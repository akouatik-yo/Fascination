/* La Compagnie du Grenier · l'atelier : six outils, les gestes, la caisse de pièces, le dépôt, la conduite.
   Une règle : un doigt agit, deux doigts déplacent, tournent et zooment, TOUJOURS. Tout ce qui change le monde passe par M.faire. */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {}, P = GR.page, A = GR.atelier = {}, d = G.document;
const $ = P.$, el = P.el, borne = P.borne, hyp = Math.hypot;
let M, R, V, toile, nGeste = 0;
const geste = () => 'g' + Date.now().toString(36) + (++nGeste);
A.outil = 'main';
const doigts = new Map();
let action = null, camera = null, attendre = false; /* attendre : après un geste à deux doigts, on lève tout */
let selection = null, armee = null, conduit = null, aPoser = null;

/* ───────── repères ───────── */
/* le doigt dans le grenier ; null sur un meuble où l'on ne construit pas */
const toucher = (x, y, o) => { const r = toile.getBoundingClientRect(), h = V.toucher(x - r.left, y - r.top, o); return h && (h.support || h.vehicule || h.objet) ? h : null; };
const solDe = (x, y, sauf) => { const h = toucher(x, y, sauf ? { sauf } : undefined); if (h && h.support) return h; if (armee !== 'plafond' && !(action && action.plafond)) return null; return poutreSous(x, y); };
/* vue de dessous, la poutre est un meuble plein : pour la voie pendue, c'est elle qu'on vise */
const poutreSous = (x, y) => { const r = toile.getBoundingClientRect(), q = V.toucher(x - r.left, y - r.top); return q && q.meuble === 'poutre' ? { support: q.z < 0 ? 'poutre1' : 'poutre2', x: q.x, y: 250, z: q.z < 0 ? -140 : 150 } : null; };
/* un trait commencé sur un meuble y reste quand le doigt déborde un peu : sans cela, un écart d'un millimètre envoie la voie au fond du grenier */
const colle = (x, y, sid) => {
  const h = solDe(x, y), S = sid && M.supports[sid]; if (!S || !V.rayon || (h && (h.support === sid || h.y > S.y + 6))) return h;
  const r = toile.getBoundingClientRect(), q = V.rayon(x - r.left, y - r.top); if (q.d.y > -1e-3) return h;
  const t = (S.y - q.o.y) / q.d.y, X = q.o.x + q.d.x * t, Z = q.o.z + q.d.z * t, lx = S.l / 2 - 3, pz = S.p / 2 - 3;
  if (Math.abs(X - S.x) > lx + 22 || Math.abs(Z - S.z) > pz + 22) return h;
  const cx = borne(X, S.x - lx, S.x + lx), cz = borne(Z, S.z - pz, S.z + pz);
  return { support: sid, x: cx, y: GR.hauteurSol(M, sid, cx, cz), z: cz };
};
/* aperçus : fantôme d'objet, voie en cours, rond du pinceau */
const fantomeObjet = (o) => V.apercu(o ? Object.assign({ refuse: false }, o) : null);
const rond = (p) => { if (V.pinceau) V.pinceau(p); };
const pousserVue = (dx, dy) => V.camera.tourner(dx, dy);
function voieProche(x, y, z, max) {
  let m = null;
  for (const id in M.voies) { const c = GR.voies.courbe(M, id); if (!c) continue; const q = c.proche(x, y, z), p = c.en(q.s, {}), di = hyp(p.x - x, p.y - y, p.z - z); if (di < (max || 8) && (!m || di < m.d)) m = { id, s: q.s, d: di, p: Object.assign({}, p) }; }
  return m;
}
const posVehicules = (id) => (R.trains && R.trains[id] && R.trains[id].vehicules) || [];
function trainPres(h) {
  if (!h) return null;
  if (h.train && M.trains[h.train]) return { id: h.train, veh: h.vehicule };
  const v = h.vehicule;
  if (v != null) { if (typeof v === 'object' && v.train && M.trains[v.train]) return { id: v.train, veh: v.id != null ? v.id : v.train + ':' + (v.rang || 0) }; const id = String(v).split(/[.:#/]/)[0]; if (M.trains[id]) return { id, veh: v }; }
  let m = null; for (const id in M.trains) posVehicules(id).forEach((q, i) => { const di = hyp(q.x - h.x, (q.y - h.y) * .5, q.z - h.z); if (di < 9 && (!m || di < m.d)) m = { id, veh: q.id != null ? q.id : id + ':' + i, d: di }; });
  return m;
}
const objetDe = (h) => { if (!h) return null; const o = h.objet; const id = o && (typeof o === 'object' ? o.id : o); if (id && M.objets[id]) return id;
  let m = null; for (const k in M.objets) { const q = M.objets[k], c = piece(q.modele), t = c ? c.taille : [8, 8, 8], di = hyp(q.x - h.x, q.z - h.z); if (Math.abs(q.y - h.y) < t[2] + 4 && di < Math.max(4, Math.min(t[0], t[1]) * .6) && (!m || di < m.d)) m = { id: k, d: di }; } return m && m.id; };

/* ───────── la caisse ───────── */
let parId = null;
const piece = (id) => { if (!parId) { parId = {}; for (const p of GR.catalogue.pieces) parId[p.id] = p; } return parId[id]; };
const SUR_VOIE = /^(gare|halte|grande-gare|passage|pedale|pedale-vite|xylo-|banane|frein|elan|huile|joint|treteau|arche|regle|tunnel-|cremaillere|cloche-gare$)/;
/* pièces qui portent des rails : proposées quand le moteur sait les fabriquer ; aiguillages et croisements naissent du tracé */
const RAILS = ['boucle', 'helice', 'tremplin', 'vrille', 'plafond', 'butoir', 'ascenseur', 'canon', 'telepherique'], AU_BOUT = ['helice', 'ascenseur', 'tremplin', 'canon', 'telepherique'], NEES = ['aiguille', 'croix'];
const generateur = (id) => !!(GR.voies.piece && GR.voies.pieces && GR.voies.pieces[id]);
function disponibles(fam) {
  const modeles = Object.keys(GR.modeles || {}).some(k => piece(k));
  return GR.catalogue.pieces.filter(p => p.famille === fam && NEES.indexOf(p.id) < 0 && (RAILS.indexOf(p.id) >= 0 ? generateur(p.id) : modeles ? !!GR.modeles[p.id] && p.priorite <= 2 : p.priorite === 1)).sort((a, b) => a.priorite - b.priorite);
}
/* où et comment se poserait la pièce sous le doigt */
function pose(h, modele, ry, ign) {
  if (!h) return null;
  const c = piece(modele), o = { modele, support: h.support, x: h.x, y: h.y, z: h.z, ry: ry || 0 };
  if (AU_BOUT.indexOf(modele) >= 0 && generateur(modele)) { const b = boutPres(h.x, h.y + 1, h.z, 18); if (b) return Object.assign(o, { voie: b.voie, bout: b.bout, x: b.p.x, y: b.p.y, z: b.p.z, ry: Math.atan2(-b.p.tz, b.p.tx) }); }
  if (SUR_VOIE.test(modele) || generateur(modele)) {
    const v = voieProche(h.x, h.y + 1, h.z, c ? Math.max(9, c.taille[1] * .8) : 9);
    if (v) { const p = v.p; Object.assign(o, { voie: v.id, s: v.s, x: p.x, y: p.y, z: p.z, ry: modele === 'tunnel-portail' ? Math.atan2(p.tx, p.tz) : Math.atan2(-p.tz, p.tx) }); }
  }
  return o;
}
function poserPiece(o) {
  if (!o) return null;
  if (generateur(o.modele)) {
    const dep = Object.assign({ genre: o.modele }, o.voie ? { sur: o.bout !== undefined ? { voie: o.voie, bout: o.bout } : { voie: o.voie, s: o.s } } : { x: o.x, z: o.z, ry: o.ry, support: o.support });
    if (GR.voies.pieces[o.modele].deuxPoints) { attendreArrivee(o, dep); return null; }
    if (o.modele === 'plafond' && !dep.sur) dep.longueur = 20; /* courte : il reste de quoi arriver par la poutre, des deux côtés */
    const g = geste(), avant = new Set(Object.keys(M.voies)), r = M.faire({ op: 'voie+', voie: dep, geste: g }); if (r.ok && o.modele === 'plafond' && !dep.sur) acces(avant, g); if (!r.ok) P.toast(r.raison, null, 4500); else { P.jouer('pose'); effet('poussiere', o, .5); if (o.modele === 'plafond') V.camera.vue('poutre1', 1.4); } return null;
  }
  const r = M.faire({ op: 'objet+', objet: Object.assign({ ech: 1 }, o) });
  if (!r.ok) { P.toast(r.raison); return null; }
  P.jouer('pose'); choisir(r.id); effet('poussiere', o, .5); return r.id;
}
const effet = (genre, p, force) => { if (V.effets && V.effets.emettre) V.effets.emettre(genre, { x: p.x, y: p.y + 2, z: p.z, force }); };
function choisir(id) {
  selection = id && M.objets[id] ? id : null;
  const B = $('selection'); B.classList.toggle('vu', !!selection); if (V.surligner) V.surligner(selection); if (!selection) return;
  const c = piece(M.objets[id].modele); $('selection-nom').textContent = c ? c.nom : 'La pièce';
}
function barreSelection() {
  const b = (id, dessin, f) => { $(id).innerHTML = P.dessin(dessin); $(id).onclick = f; };
  b('sel-tourner', 'tourner', () => { const o = M.objets[selection]; if (o) M.faire({ op: 'objet=', id: selection, champs: { ry: (o.ry + Math.PI / 4) % (Math.PI * 2) } }); });
  b('sel-copier', 'copier', () => { const o = M.objets[selection]; if (!o) return; const c = piece(o.modele), k = GR.copie(o), pas = (c ? c.taille[0] : 10) + 2; delete k.id; delete k.voie; delete k.s; k.x += pas * Math.cos(o.ry); k.z -= pas * Math.sin(o.ry); k.y = GR.hauteurSol(M, k.support, k.x, k.z); const r = M.faire({ op: 'objet+', objet: k }); if (r.ok) choisir(r.id); });
  b('sel-ranger', 'ranger', () => { if (selection) oterObjet(selection); choisir(null); });
  b('sel-ok', 'fermer', () => choisir(null));
}
let famille = 'voies';
/* sur un petit écran couché, la caisse se range sur le côté */
const basse = G.matchMedia('(max-height:460px)');
function vignettePiece(cv, p) { P.enFile(() => { if (!P.peindre(cv, [{ id: p.id }])) { const x = cv.getContext('2d'); x.fillStyle = '#7a4b33'; x.font = 'bold ' + (cv.height * .5) + 'px sans-serif'; x.textAlign = 'center'; x.fillText(p.nom[0], cv.width / 2, cv.height * .68); } }, cv); }
function remplirCaisse() {
  const F = $('familles'), L = $('pieces'); F.innerHTML = ''; L.innerHTML = '';
  const fams = GR.catalogue.familles.filter(f => disponibles(f[0]).length);
  if (!fams.some(f => f[0] === famille) && fams[0]) famille = fams[0][0];
  for (const f of fams) { const b = el('button', 'fam' + (f[0] === famille ? ' actif' : ''), f[1].split(/ et | à /)[0], F); b.onclick = () => { famille = f[0]; armee = null; remplirCaisse(); }; }
  const hasard = el('button', 'piece', '<b class="gros-signe">?</b><span>Surprends-moi</span>', L);
  hasard.onclick = () => { const all = fams.filter(f => f[0] !== 'voies').reduce((l, f) => l.concat(disponibles(f[0])), []); if (!all.length) return; const p = P.hasard(all); let h = null; for (let i = 0; i < 20 && !h; i++) h = solDe(innerWidth * (.25 + Math.random() * .5), innerHeight * (.22 + Math.random() * .35)); if (h) { poserPiece(pose(h, p.id, Math.random() * 6.28)); P.toast('Et voilà : ' + p.nom + ' !'); } };
  for (const p of disponibles(famille)) {
    const b = el('button', 'piece' + (armee === p.id ? ' actif' : ''), '<canvas width="128" height="96"></canvas><span>' + p.nom + '</span>', L);
    vignettePiece(b.firstChild, p); glisser(b, p);
  }
}
/* glisser une pièce hors de la caisse, ou la toucher puis toucher le grenier */
function glisser(b, p) {
  let dep = null, tire = false, defile = false;
  b.addEventListener('pointerdown', (e) => { dep = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY }; tire = defile = false; try { b.setPointerCapture(e.pointerId); } catch (x) { /* */ } });
  b.addEventListener('pointermove', (e) => {
    if (!dep) return; const vers = basse.matches ? dep.x - e.clientX : dep.y - e.clientY, long = Math.abs(basse.matches ? dep.y - e.clientY : dep.x - e.clientX), r = $('caisse').getBoundingClientRect();
    const hors = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    /* vers le grenier : on sort la pièce ; le long de la caisse : on la fait défiler */
    if (!tire && (hors || !defile && vers > 12 && vers > long * .4)) { tire = true; armee = p.id; $('caisse').classList.add('glisse'); if (p.id === 'plafond') V.camera.vue('poutre1', 1.2); }
    if (!tire && (defile || long > 10)) { defile = true; const L = $('pieces'); if (basse.matches) L.scrollTop -= e.clientY - dep.py; else L.scrollLeft -= e.clientX - dep.px; }
    dep.px = e.clientX; dep.py = e.clientY;
    if (tire) { const o = pose(solDe(e.clientX, e.clientY), p.id); fantomeObjet(o); fantome(e.clientX, e.clientY, p); }
  });
  const fin = (e) => {
    if (!dep) return; const t = tire, bouge = defile ? 99 : hyp(e.clientX - dep.x, e.clientY - dep.y); dep = null; tire = false; fantome(); $('caisse').classList.remove('glisse'); V.apercu(null);
    if (e.type === 'pointercancel') { if (t) armee = null; return; }
    if (t && p.id === 'plafond') V.camera.vue('poutre1', 1.2);
    if (t) { const r = $('caisse').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) poserPiece(pose(solDe(e.clientX, e.clientY), p.id)); armee = null; if (!arrivee) remplirCaisse(); }
    else if (bouge < 12) { armee = armee === p.id ? null : p.id; for (const q of $('pieces').children) q.classList.toggle('actif', q === b && !!armee); if (armee) P.toast(p.nom + ' : touche l’endroit où la poser. ' + p.fait); if (armee === 'plafond') { V.camera.vue('poutre1', 1.2); P.toast('Touche une poutre : la voie s’y pend toute seule.', null, 4500); } }
  };
  b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin);
}
function fantome(x, y, p) {
  const f = $('fantome'); if (x == null) { f.style.display = 'none'; return; }
  f.style.display = 'block'; f.style.left = x + 'px'; f.style.top = y + 'px';
  if (f.dataset.id !== p.id) { f.dataset.id = p.id; P.peindre(f, [{ id: p.id }]); }
}

/* ───────── rails spéciaux ───────── */
function boutPres(x, y, z, max) { let m = null; for (const l of (GR.voies.boutsLibres ? GR.voies.boutsLibres(M) : [])) { const p = GR.voies.bout(M, l.voie, l.bout), di = hyp(p.x - x, p.y - y, p.z - z); if (di < max && (!m || di < m.d)) m = { voie: l.voie, bout: l.bout, p, d: di }; } return m; }
/* ranger un canon ou un pylône, c'est ranger sa voie (et les trains qui y sont) */
function oterObjet(id, g) {
  const o = M.objets[id]; if (!o) return { ok: false };
  if (!o.lie || !M.voies[o.lie]) return M.faire({ op: 'objet-', id, geste: g });
  const g2 = g || geste(), v = M.voies[o.lie]; for (const k in M.trains) { const t = R.trains[k], w = (t && t.voie) || M.trains[k].voie; if (w === o.lie || w === v.paire) M.faire({ op: 'train-', id: k, geste: g2 }); }
  return M.faire({ op: 'voie-', id: o.lie, geste: g2 });
}
/* un engin posé « dans le vide » reçoit ses bouts de voie : sans eux, aucun train ne pourrait y entrer ni en sortir (même annulation que la pose) */
function acces(avant, g) {
  for (const id in M.voies) {
    if (avant.has(id) || !/^(canon|vol|telepherique|plafond)$/.test(M.voies[id].genre)) continue;
    for (const bout of [0, 1]) {
      if (!GR.voies.boutsLibres(M).some((l) => l.voie === id && l.bout === bout)) continue;
      const a = GR.voies.bout(M, id, bout), S = GR.supportSous(M, a.x, a.y, a.z, 3), cap = Math.atan2(a.tz, a.tx); if (!S) continue;
      let pose = false;
      /* tout droit si le meuble le permet, sinon en virant vers l'intérieur */
      essais: for (const long of [80, 64, 50]) for (const k of [0, 1 / 32, -1 / 32, 1 / 22, -1 / 22]) {
        const pts = []; for (let i = 0; i <= 20; i++) { const u = long * i / 20, x = a.x + (k ? (Math.sin(cap + k * u) - Math.sin(cap)) / k : Math.cos(cap) * u), z = a.z - (k ? (Math.cos(cap + k * u) - Math.cos(cap)) / k : -Math.sin(cap) * u); if (!GR.dansSupport(S, x, z, 2)) break; pts.push({ x, z, y: S.y, support: S.id }); }
        if (pts.length < 21) continue;
        const t = GR.voies.tracer(M, pts, { fin: false, ferme: false }); if (!t.ok || !t.accroches.debut) continue;
        if (M.faire({ op: 'voie+', trace: t, geste: g }).ok) { pose = true; break essais; }
      }
      if (!pose) setTimeout(() => P.toast('Dessine une voie au bout de l’engin : le train a besoin d’une piste pour en sortir.', null, 6000), 3300);
    }
  }
}
let arrivee = null;
function attendreArrivee(o, dep) {
  const essai = GR.voies.piece(M, o.modele, dep), p = essai.ok ? null : essai.raison;
  if (p && /bout d’une voie/.test(p)) { P.toast(p, null, 4500); return; }
  arrivee = { modele: o.modele, dep, depart: { x: o.x, y: o.y, z: o.z } }; armee = null; $('caisse').classList.remove('vu');
  P.toast('Touche où ' + (o.modele === 'canon' ? 'le train doit retomber.' : 'le câble doit arriver.'), [['Annuler', finArrivee]], 60000);
  dessinerVisee(essai.ok ? essai : null, true); P.jouer('pose');
}
function finArrivee() { if (!arrivee) return; arrivee = null; P.fermerToast(); $('visee').innerHTML = ''; if (A.outil === 'poser') $('caisse').classList.add('vu'); }
const versDe = (h) => { const b = boutPres(h.x, h.y + 1, h.z, 16), dep = arrivee.dep.sur; return b && !(dep && dep.voie === b.voie && dep.bout === b.bout) ? { voie: b.voie, bout: b.bout } : { x: h.x, z: h.z, support: h.support }; };
function viserArrivee(h) {
  if (!h || !arrivee) return; const t = performance.now(); arrivee.h = h; if (t - (arrivee.calc || 0) < 90) return; arrivee.calc = t;
  const r = GR.voies.piece(M, arrivee.modele, Object.assign({}, arrivee.dep, { vers: versDe(h) }));
  dessinerVisee(r.ok ? r : null, r.ok, h);
}
/* l'arc du canon ou le câble, en pointillé par-dessus le grenier */
function dessinerVisee(r, bon, h) { arrivee.visee = { r, bon, h }; tracerVisee(); }
function tracerVisee() {
  if (!arrivee || !arrivee.visee) return; const { r, bon, h } = arrivee.visee, S = $('visee'), c = toile.getBoundingClientRect();
  const pts = r ? (r.cable || r.pts) : h ? [[arrivee.depart.x, arrivee.depart.y + 6, arrivee.depart.z], [h.x, h.y + 2, h.z]] : [];
  const L = pts.map((p) => V.projeter(p[0], p[1], p[2])).filter(Boolean).map((q) => (q.x + c.left).toFixed(0) + ',' + (q.y + c.top).toFixed(0)).join(' ');
  const d0 = V.projeter(arrivee.depart.x, arrivee.depart.y + 1, arrivee.depart.z), fin = pts.length && V.projeter(...pts[pts.length - 1]);
  const rond = (q, coul) => q ? '<circle cx="' + (q.x + c.left) + '" cy="' + (q.y + c.top) + '" r="11" fill="none" stroke="#2a1c2e" stroke-width="7"/><circle cx="' + (q.x + c.left) + '" cy="' + (q.y + c.top) + '" r="11" fill="none" stroke="' + coul + '" stroke-width="3.5"/>' : '';
  S.innerHTML = (L ? '<polyline points="' + L + '" fill="none" stroke="#2a1c2e" stroke-width="7" stroke-dasharray="10 10" stroke-linecap="round"/><polyline points="' + L + '" fill="none" stroke="' + (bon ? '#ffe36b' : '#ff6a5a') + '" stroke-width="4" stroke-dasharray="10 10" stroke-linecap="round"/>' : '') + rond(d0, '#8fd66b') + (r || h ? rond(fin, bon ? '#ffe36b' : '#ff6a5a') : '');
}

/* ───────── le pinceau ───────── */
const BROSSES = [['monter', 'Monter'], ['creuser', 'Creuser'], ['riviere', 'Rivière'], ['lac', 'Lac'], ['lisser', 'Lisser'], ['aplatir', 'Aplatir'], ['herbe', 'Herbe'], ['sable', 'Sable'], ['terre', 'Terre'], ['neige', 'Neige'], ['champ', 'Champ'], ['paves', 'Pavés'], ['effacer', 'Effacer']];
let brosse = 'monter', taille = 1;
const rayonBrosse = () => [6, 12, 22][taille] * (brosse === 'riviere' ? .5 : 1);
function peindre(a, p) {
  const T = M._relief, x = p.x, z = p.z, av = a.dernier && a.dernier.support === p.support ? a.dernier : null;
  const force = brosse === 'monter' || brosse === 'creuser' ? .85 : .8, h0 = T ? T.hauteur(p.support, x, z) : 0;
  if (T && T.pinceau) T.pinceau({ support: p.support, x, z, x0: av ? av.x : x, z0: av ? av.z : z, rayon: rayonBrosse(), force, genre: brosse, geste: a.geste });
  else { const immobile = av && hyp(av.x - x, av.z - z) < rayonBrosse() * .25; if (immobile && (brosse !== 'monter' && brosse !== 'creuser' || performance.now() - a.quand < 140)) return; M.faire({ op: 'relief', support: p.support, genre: brosse, trait: av && !immobile ? [[av.x, av.z], [x, z]] : [[x, z]], rayon: rayonBrosse(), force: force * (immobile ? .25 : .7), geste: a.geste }); }
  /* un geste court doit se voir : au premier contact, on monte (ou creuse) tout de suite d'au moins 1,5 cm */
  if (!av && T && T.pinceau && (brosse === 'monter' || brosse === 'creuser')) { const sens = brosse === 'monter' ? 1 : -1; for (let i = 0; i < 12 && sens * (T.hauteur(p.support, x, z) - h0) < 1.6; i++) T.pinceau({ support: p.support, x, z, x0: x, z0: z, rayon: rayonBrosse(), force: 1, genre: brosse, geste: a.geste }); }
  a.dernier = { x, z, support: p.support }; a.quand = performance.now(); a.peint = true;
}
const creusable = (h) => h && M.supports[h.support] && M.supports[h.support].relief;

/* ───────── les six outils : début, mouvement, fin, abandon ───────── */
const OUTILS = {
  /* deuxième temps du canon et du téléphérique : où doit-il arriver ? */
  arrivee: {
    bouge(a, x, y) { viserArrivee(solDe(x, y)); },
    fin(a, x, y) {
      const h = solDe(x, y); if (!h || !arrivee) return;
      const vers = versDe(h), g = geste(), avant = new Set(Object.keys(M.voies)), r = M.faire({ op: 'voie+', voie: Object.assign({}, arrivee.dep, { vers }), geste: g });
      if (!r.ok) { viserArrivee(h); P.bulle(x, y, r.raison, 3600); return; }
      acces(avant, g); const m = arrivee.modele; finArrivee(); P.jouer('pose'); effet('poussiere', h, .6); P.toast(m === 'canon' ? 'Le canon est prêt. Envoie-lui un train !' : (vers.voie ? 'Le téléphérique est en service.' : 'Téléphérique posé. Prolonge la voie à l’arrivée pour que le train le prenne.'), null, vers.voie ? 3200 : 5200);
    },
    abandon() { /* le second doigt déplace la vue : on garde le départ */ }
  },
  main: {
    debut(a) {
      a.h = toucher(a.x0, a.y0); a.train = trainPres(a.h); if (!a.train) { const o = objetDe(a.h); if (o) a.objet = o; }
    },
    bouge(a, x, y, dx, dy) {
      if (a.train) return;
      if (a.objet && !M.objets[a.objet].lie) { const o = M.objets[a.objet], h = solDe(x, y, a.objet); if (o && h) { a.pose = pose(h, o.modele, o.ry); fantomeObjet(a.pose); } return; }
      pousserVue(dx, dy);
    },
    fin(a, x, y) {
      if (a.bouge) {
        if (a.train && R.pousser) { const h = toucher(x, y); if (h && a.h) { const k = M.reglages.protege ? 60 : 300; R.pousser(a.train.veh, [(h.x - a.h.x) * k, M.reglages.protege ? 0 : 1500, (h.z - a.h.z) * k]); } }
        if (a.objet && a.pose) { const q = Object.assign({}, a.pose); delete q.modele; if (!q.voie) { q.voie = undefined; q.s = undefined; } M.faire({ op: 'objet=', id: a.objet, champs: q }); choisir(a.objet); }
        V.apercu(null); return;
      }
      if (a.train) { conduire(a.train.id); return; }
      if (!a.h) return;
      const vie = V.vie || V.peuple, q = vie && vie.toucher && vie.toucher(a.h.x, a.h.y, a.h.z);
      if (q && q.texte) {
        P.bulle(x, y, q.texte, 3200);
        if (q.qui === 'chat' && V.chat && V.chat.distraire) P.toast('Lui changer les idées ?', [['Un fil', () => V.chat.distraire('fil')], ['Une sardine', () => V.chat.distraire('sardine')], ['Un carton', () => V.chat.distraire('carton')]], 6000);
        return;
      }
      const n = aiguillePres(a.h);
      if (n) { const nb = n.voies.length - 1; M.faire({ op: 'noeud=', id: n.id, champs: { etat: (((R.aiguilles && R.aiguilles[n.id]) || n.etat || 1) % nb) + 1, fixe: true }, sansTrace: true }); P.jouer('pose'); P.bulle(x, y, 'Aiguille changée !'); return; }
      if (a.objet && M.objets[a.objet].modele === 'canon' && R.tirer && R.tirer(a.objet)) return;
      if (a.objet) { choisir(a.objet); P.jouer('pose'); if (GR.decor && GR.decor.declencher) GR.decor.declencher(a.objet); if (P.S && P.S.objet) P.S.objet(a.objet); return; }
      choisir(null); if (conduit) conduire(null);
    },
    abandon() { V.apercu(null); }
  },
  voie: {
    debut(a) { a.pts = []; const h = solDe(a.x0, a.y0); if (h) a.pts.push(h); a.calc = 0; },
    bouge(a, x, y) { const h = colle(x, y, a.pts[0] && a.pts[0].support); a.fx = x; a.fy = y; if (!h) return; const q = a.pts[a.pts.length - 1]; if (!q || hyp(h.x - q.x, h.z - q.z) > 1 || h.support !== q.support) { a.pts.push({ x: h.x, y: h.y, z: h.z, support: h.support }); a.sale = true; } },
    image(a, t) {
      if (!a.sale || t - a.calc < 90 || a.pts.length < 3) return; a.calc = t; a.sale = false;
      const r = GR.voies.tracer(M, a.pts, { rapide: true }); V.apercu(r.ok ? r : Object.assign({}, r, { refuse: true, pts: a.pts.map(p => [p.x, p.y + 1, p.z]) }));
      if (!r.ok && a.pts.length > 8) P.bulle(a.fx, a.fy, r.raison, 1400); else $('bulle').classList.remove('vu');
    },
    fin(a, x, y) {
      V.apercu(null); $('bulle').classList.remove('vu');
      if (!a.bouge || a.pts.length < 3) { P.bulle(x, y, 'Glisse ton doigt pour dessiner la voie.'); return; }
      const r = GR.voies.tracer(M, a.pts, {});
      if (!r.ok) { P.bulle(x, y, refus(r.raison), 3600); return; }
      const q = M.faire({ op: 'voie+', trace: r }); if (!q.ok) { P.bulle(x, y, refus(q.raison), 3600); return; }
      P.jouer('pose');
      if (aPoser) { const t = aPoser; aPoser = null; mettreTrain(t, q.id); return; }
      if (!trainSurReseau(q.id)) P.toast('Belle voie !', [['Mettre un train ?', () => mettreTrain(trainAuHasard(), q.id)], ['Choisir au dépôt', depot]]);
    },
    abandon() { V.apercu(null); $('bulle').classList.remove('vu'); }
  },
  terrain: {
    debut(a) { a.geste = geste(); a.h = solDe(a.x0, a.y0); a.depuis = performance.now(); },
    bouge(a, x, y) { const h = colle(x, y, a.dernier && a.dernier.support); if (!h) return; a.h = h; if (creusable(h)) { const h0 = !a.dernier && solDe(a.x0, a.y0); if (h0 && creusable(h0)) peindre(a, h0); peindre(a, h); rond({ support: h.support, x: h.x, z: h.z, rayon: rayonBrosse(), genre: brosse }); } else refuserSol(x, y); },
    image(a, t) { if (a.h && creusable(a.h) && t - a.depuis > 160 && (brosse === 'monter' || brosse === 'creuser' || brosse === 'lisser') && t - (a.quand || 0) > 70) peindre(a, a.h); },
    fin(a, x, y) { if (!a.peint && a.h) { if (creusable(a.h)) peindre(a, a.h); else refuserSol(x, y); } if (a.peint && M._relief && M._relief.finir) M._relief.finir(a.geste); rond(null); },
    abandon(a) { if (a.peint) { if (M._relief && M._relief.finir) M._relief.finir(a.geste); M.defaire(); } rond(null); }
  },
  poser: {
    debut(a) { a.h = toucher(a.x0, a.y0); if (!armee) { const o = objetDe(a.h); if (o) a.objet = o; } },
    bouge(a, x, y, dx, dy) {
      const h = solDe(x, y, a.objet);
      if (armee) { const o = pose(h, armee); fantomeObjet(o); }
      else if (a.objet) { const o = M.objets[a.objet]; if (o && h) { a.pose = pose(h, o.modele, o.ry); fantomeObjet(a.pose); } }
      else pousserVue(dx, dy);
    },
    fin(a, x, y) {
      if (armee) poserPiece(pose(solDe(x, y), armee));
      else if (a.objet) { if (a.pose) { const q = Object.assign({}, a.pose); delete q.modele; if (!q.voie) { q.voie = undefined; q.s = undefined; } M.faire({ op: 'objet=', id: a.objet, champs: q }); } choisir(a.objet); }
      else if (!a.bouge) { choisir(null); P.bulle(x, y, 'Glisse une pièce depuis la caisse.'); }
      V.apercu(null);
    },
    abandon() { V.apercu(null); }
  },
  train: {
    debut(a) { a.h = toucher(a.x0, a.y0); a.train = trainPres(a.h); },
    bouge(a, x, y, dx, dy) { pousserVue(dx, dy); },
    fin(a) { if (a.bouge) return; if (aPoser && a.h) { const v = voieProche(a.h.x, a.h.y + 1, a.h.z, 14); if (v) { const t = aPoser; aPoser = null; mettreTrain(t, v.id, v.s); return; } P.toast('Touche une voie (ou trace-en une).'); return; } if (a.train) conduire(a.train.id); else depot(); }
  },
  gomme: {
    debut(a) { a.geste = geste(); this.effacer(a, a.x0, a.y0); },
    bouge(a, x, y) { this.effacer(a, x, y); },
    effacer(a, x, y) {
      const h = toucher(x, y); if (!h) return; const t = trainPres(h); let r = null;
      if (t) r = M.faire({ op: 'train-', id: t.id, geste: a.geste });
      else { const o = objetDe(h); if (o) r = oterObjet(o, a.geste);
        else { const v = h.voie && M.voies[h.voie] ? h.voie : (voieProche(h.x, h.y + 1, h.z, 4) || {}).id; if (v) { for (const k in M.trains) if (M.trains[k].voie === v) M.faire({ op: 'train-', id: k, geste: a.geste }); r = M.faire({ op: 'voie-', id: v, geste: a.geste }); } } }
      if (r && r.ok) { P.jouer('pose'); a.efface = true; if (conduit && !M.trains[conduit]) conduire(null); if (selection && !M.objets[selection]) choisir(null); }
    },
    fin(a, x, y) { if (!a.efface && !a.bouge) P.bulle(x, y, 'Touche ce que tu veux effacer.'); },
    abandon(a) { if (a.efface) M.defaire(); }
  }
};
const refus = (r) => { const t = GR.textes.refus[r]; return t ? P.hasard(t) : (r || 'Ça ne passe pas.'); };
let dernierSol = 0;
function refuserSol(x, y) { if (performance.now() - dernierSol < 2000) return; dernierSol = performance.now(); P.bulle(x, y, 'Le plancher ne se creuse pas. La table et le tapis, oui !'); }
function aiguillePres(h) { let m = null; for (const id in M.noeuds) { const n = M.noeuds[id]; if (n.genre !== 'aiguille') continue; const q = n.position, di = hyp(q[0] - h.x, q[2] - h.z); if (di < 7 && Math.abs(q[1] - h.y) < 8 && (!m || di < m.d)) m = Object.assign({ d: di }, n, { id }); } return m; }

/* ───────── gestes : un doigt agit, deux doigts regardent ───────── */
const moyenne = () => { const L = [...doigts.values()], a = L[0], b = L[1]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, l: Math.max(20, hyp(b.x - a.x, b.y - a.y)), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
function abandonner() { if (action) { const o = OUTILS[action.outil]; if (o.abandon) o.abandon(action); action = null; } }
function bas(e) {
  e.preventDefault(); try { toile.setPointerCapture(e.pointerId); } catch (x) { /* */ }
  if (e.isPrimary) { doigts.clear(); attendre = false; action = null; camera = null; }
  doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  P.fermerToast(); $('bulle').classList.remove('vu');
  if (e.pointerType === 'mouse' && e.button !== 0) { camera = { souris: e.shiftKey || e.button === 1 ? 'deplacer' : 'tourner' }; return; }
  if (doigts.size === 2) { abandonner(); camera = moyenne(); attendre = true; liberer(); return; }
  if (doigts.size === 1 && !attendre) action = { outil: arrivee ? 'arrivee' : A.outil, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, bouge: false, parti: false, t0: performance.now() };
  if (action && action.outil === 'terrain') { const h = solDe(action.x0, action.y0); if (creusable(h)) rond({ support: h.support, x: h.x, z: h.z, rayon: rayonBrosse(), genre: brosse }); }
}
/* le geste ne commence qu'au premier vrai mouvement (ou au lever) : le second doigt a le temps d'arriver */
function partir(a) { if (a.parti) return; a.parti = true; const o = OUTILS[a.outil]; if (o.debut) o.debut(a); }
function bouge(e) {
  const p = doigts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (camera) {
    if (camera.souris) { if (camera.souris === 'tourner') pousserVue(dx, dy); else V.camera.glisser(dx, dy); return; }
    if (doigts.size < 2) return;
    const q = moyenne(); liberer(); V.camera.glisser(q.x - camera.x, q.y - camera.y); V.camera.pincer(q.l / camera.l, q.x, q.y);
    let da = q.a - camera.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; if (Math.abs(da) < .5 && Math.abs(da) > .004) V.camera.tourner(-da / .0062, 0); camera = q; return;
  }
  const a = action; if (!a || a.id !== e.pointerId) return;
  if (!a.bouge && hyp(e.clientX - a.x0, e.clientY - a.y0) < 9) return;
  a.bouge = true; partir(a); const o = OUTILS[a.outil]; if (o.bouge) o.bouge(a, e.clientX, e.clientY, e.clientX - a.x, e.clientY - a.y); a.x = e.clientX; a.y = e.clientY;
}
function haut(e) {
  if (!doigts.has(e.pointerId)) return; doigts.delete(e.pointerId);
  if (camera) { if (!doigts.size) { camera = null; attendre = false; } return; }
  const a = action; if (a && a.id === e.pointerId) { action = null; if (e.type === 'pointercancel') { const o = OUTILS[a.outil]; if (a.parti && o.abandon) o.abandon(a); } else { partir(a); const o = OUTILS[a.outil]; if (o.fin) o.fin(a, e.clientX, e.clientY); } }
  if (!doigts.size) attendre = false;
}
/* déplacer la vue à la main quitte la poursuite d'un train */
let vue = null;
function liberer() { if (vue) { vue = null; V.camera.libre(); majVues(); } }

/* ───────── choix de l'outil ───────── */
A.choisirOutil = function (o) {
  finArrivee();
  if (o === 'train') { A.outil = 'train'; marquer(); depot(); return; }
  abandonner(); A.outil = o; armee = null; aPoser = null; V.apercu(null); if (o !== 'main') conduire(null); if (o !== 'poser' && o !== 'main') choisir(null); marquer();
  $('caisse').classList.toggle('vu', o === 'poser'); $('brosses').classList.toggle('vu', o === 'terrain');
  if (o === 'poser') remplirCaisse();
  const T = GR.textes.outils.find(q => q[0] === o); if (T) P.toast(T[3], null, 2200);
};
function marquer() { for (const b of $('outils').children) b.classList.toggle('actif', b.dataset.outil === A.outil); }
function barre() {
  const O = $('outils'); O.innerHTML = '';
  const NOMS = { main: 'Main', voie: 'Voie', terrain: 'Terrain', poser: 'Pièces', train: 'Trains', gomme: 'Gomme' };
  for (const [id] of GR.textes.outils) { const b = el('button', 'outil', P.dessin(id === 'main' ? 'main' : id) + '<span>' + NOMS[id] + '</span>', O); b.dataset.outil = id; b.onclick = () => A.choisirOutil(id); }
  marquer();
  const B = $('brosses-liste'); B.innerHTML = '';
  for (const [id, nom] of BROSSES) { const b = el('button', 'brosse' + (id === brosse ? ' actif' : ''), P.dessin(id) + '<span>' + nom + '</span>', B); b.onclick = () => { brosse = id; for (const q of B.children) q.classList.toggle('actif', q === b); }; }
  const t = $('taille'); const maj = () => { t.innerHTML = '<i style="width:' + [10, 18, 28][taille] + 'px;height:' + [10, 18, 28][taille] + 'px"></i>'; }; t.onclick = () => { taille = (taille + 1) % 3; maj(); }; maj();
  /* les lieux : la table, le tapis, tout le grenier */
  const L = $('lieux'); L.innerHTML = '';
  for (const [nom, id] of [['Table', 'table'], ['Tapis', 'tapis'], ['Grenier', 'piece']]) { const b = el('button', 'lieu', nom, L); b.onclick = () => { conduire(null); liberer(); vue = null; V.camera.vue(id, 1.4); }; }
  barreSelection();
}

/* ───────── les trains ───────── */
const CAT = () => GR.catalogue;
const modeleAssemblage = (as) => { try { return GR.vehicule ? GR.vehicule(as) : null; } catch (e) { console.warn(e); return null; } };
const modeleWagon = (id) => { try { return GR.vehicule ? GR.vehicule({ modele: id }) : null; } catch (e) { return null; } };
/* solide de remplacement tant qu'un modèle manque */
const secours = {};
function bouchon(genre) { if (!secours[genre]) { const f = GR.forme(); f.boite(genre === 'loco' ? 13 : 14, 1, 4, { y: 1, couleur: '#33465a' }); if (genre === 'loco') { f.cylindre(2, 2, 8, { axe: 'x', x: 1.5, y: 4, couleur: '$1' }); f.boite(4, 5, 4, { x: -4.2, y: 2, couleur: '$2' }); f.cylindre(.7, 1, 3, { x: 4, y: 5.5, couleur: '$3' }); } else f.boite(13, 3.6, 3.8, { y: 2, couleur: '$1', biseau: .4 }); for (const x of [-4, 4]) for (const z of [-2, 2]) f.roue(1.2, .6, { x, y: 1.2, z }); secours[genre] = f.fin(); } return secours[genre]; }
const WAG = ['#3f8fd8', '#77c857', '#f2a03c', '#b877d9', '#e2463b'];
function lotTrain(t, ecart) {
  const lot = []; let x = 0;
  const m = modeleAssemblage(t.assemblage), lg = (md, def) => (md && md.taille && md.taille[0]) || def;
  lot.push(m ? { modele: m, couleurs: t.couleurs, x: 0, o: { numero: t.numero } } : { solide: bouchon('loco'), couleurs: t.couleurs });
  x -= lg(m, 14) / 2;
  t.wagons.forEach((w, i) => { const md = modeleWagon(w), l = lg(md, 14); x -= l / 2 + (ecart || 1.5); lot.push(md ? { modele: md, x } : { solide: bouchon('wagon'), couleurs: [WAG[i % WAG.length]], x }); x -= l / 2; });
  for (const q of lot) q.x = (q.x || 0) - x / 2;
  return lot;
}
const defaut = (id) => { const l = CAT().locomotives.find(q => q.id === id) || CAT().locomotives[0]; return { nom: l.nom, loco: l.id, truc: l.truc, assemblage: Object.assign({}, l.assemblage), couleurs: l.couleurs.slice(), numero: l.numero, wagons: [] }; };
function trainAuHasard() {
  const pris = new Set(Object.values(M.trains).map(t => t.nom)), L = CAT().locomotives.filter(l => !l.rare && l.priorite === 1 && !pris.has(l.nom));
  const t = defaut((L.length ? P.hasard(L) : CAT().locomotives[0]).id), W = CAT().wagons.filter(w => !w.rare && w.priorite === 1); t.wagons = [P.hasard(W).id, P.hasard(W).id]; return t;
}
const vehicules = (t) => [{ assemblage: Object.assign({}, t.assemblage), couleurs: t.couleurs.slice(), numero: t.numero, loco: t.loco }].concat(t.wagons.map(P.vehiculeWagon));
/* les voies raccordées à celle-ci */
function reseau(id) { const vu = new Set([id]); for (let encore = true; encore;) { encore = false; for (const n of Object.values(M.noeuds)) if (n.voies.some(q => vu.has(q.id))) for (const q of n.voies) if (!vu.has(q.id)) { vu.add(q.id); encore = true; } } return vu; }
const trainSurReseau = (id) => { const r = reseau(id); return Object.values(M.trains).some(t => { const rt = R.trains[t.id]; return r.has((rt && rt.voie) || t.voie); }); };
function mettreTrain(t, voie, s) {
  const c = GR.voies.courbe(M, voie); if (!c) return;
  if (t.remplace && M.trains[t.remplace]) { const q = M.faire({ op: 'train=', id: t.remplace, champs: { nom: t.nom, vehicules: vehicules(t) } }); if (q.ok) { P.toast(t.nom + ' sort de l’atelier !'); conduire(t.remplace); } return; }
  const L = P.longueurTrain(t.wagons.length);
  const r = M.faire({ op: 'train+', train: { nom: t.nom, vehicules: vehicules(t), voie, s: borne(s != null ? s : L + 2, Math.min(L, c.longueur / 2), Math.max(c.longueur / 2, c.longueur - 8)), sens: 1, consigne: .55, conduite: 'auto' } });
  if (!r.ok) { P.toast(r.raison); return; }
  P.jouer('sifflet'); effet('confettis', c.en(borne(s != null ? s : L + 2, 0, c.longueur), {}), .5); A.outil = 'main'; marquer();
  setTimeout(() => { const q = R.trains[r.id]; if (q && q.pleine) P.toast('Le réseau est plein : allonge les voies et ce train sortira du garage.', null, 5000); }, 500); $('caisse').classList.remove('vu'); $('brosses').classList.remove('vu'); P.toast('En voiture ! Touche le train pour le conduire.', [['Le conduire', () => conduire(r.id)]], 4200);
}
function plusLongue() { let m = null; const occ = new Set(Object.values(M.trains).map(t => t.voie)); for (const id in M.voies) { const c = GR.voies.courbe(M, id), l = c.longueur - (occ.has(id) ? 1000 : 0); if (!m || l > m.l) m = { id, l }; } return m && m.id; }

/* ───────── le dépôt ───────── */
let choix = null, onglet = 'chassis', angle = .35;
const COULEURS = ['#d9483b', '#f08a2e', '#f2c14e', '#8ac43f', '#2f6d5b', '#3fb8b0', '#2f74d0', '#33465a', '#7a58c9', '#e66aa8', '#f4ead2', '#8d5a3b'];
const ONGLETS = [['chassis', 'Châssis'], ['chaudiere', 'Chaudière'], ['moteur', 'Moteur'], ['cabine', 'Cabine'], ['cheminee', 'Cheminée'], ['roues', 'Roues'], ['tampons', 'Tampons'], ['attelage', 'Attelage'], ['couleurs', 'Couleurs'], ['wagons', 'Wagons']];
function depot(t) {
  abandonner(); conduire(null); choisir(null); $('caisse').classList.remove('vu'); $('brosses').classList.remove('vu'); P.fermerToast();
  choix = t && t.assemblage ? t : choix || defaut('pipelette'); if (!choix.wagons.length && !choix.remplace) choix.wagons = ['voyageurs', 'bonbons'];
  $('depot').classList.add('vu'); d.body.classList.add('plein-ecran');
  const L = $('locos'); L.innerHTML = '';
  for (const l of CAT().locomotives) {
    const b = el('button', 'loco' + (choix.loco === l.id ? ' actif' : ''), '<canvas width="160" height="92"></canvas><span>' + (l.rare ? '?' : l.nom) + '</span>', L);
    if (l.rare) { b.classList.add('rare'); b.onclick = () => P.toast('Celle-là se cache quelque part dans le grenier…'); continue; }
    P.enFile(() => P.peindre(b.firstChild, lotTrain({ assemblage: l.assemblage, couleurs: l.couleurs, numero: l.numero, wagons: [] })), b.firstChild);
    b.onclick = () => { const w = choix.wagons, r = choix.remplace; choix = defaut(l.id); choix.wagons = w; choix.remplace = r; for (const q of L.children) q.classList.toggle('actif', q === b); majDepot(); };
  }
  /* les raretés trouvées dans le grenier ou gagnées aux défis */
  const trouvees = GR.carnet && GR.carnet.trouve ? (CAT().raretes || []).filter(q => GR.carnet.trouve(q.id)) : [];
  if (trouvees.length) el('h4', 'trouvailles', 'Trouvailles', L);
  for (const r of trouvees) {
    const b = el('button', 'loco trouvee', '<canvas width="160" height="92"></canvas><span>' + r.nom + '</span>', L);
    P.enFile(() => { const md = GR.vehicule(r.id); P.peindre(b.firstChild, [{ modele: md, couleurs: md.couleurs }]); }, b.firstChild);
    b.onclick = () => { if (r.genre === 'loco') { fermerDepot(); GR.carnet.surLaVoie(r.id); } else { choix.wagons.push(r.id); onglet = 'wagons'; majDepot(); P.toast(r.nom + ' est accroché au train.'); } };
  }
  majDepot();
}
function fermerDepot() { $('depot').classList.remove('vu'); d.body.classList.remove('plein-ecran'); if (A.outil === 'train') { A.outil = 'main'; marquer(); } }
function barres() {
  const q = CAT().calculer(choix.assemblage), v = [['Force', q.force / 170], ['Vitesse', q.vmax / 90], ['Équilibre', 1 - (q.hCG - 1.8) / 3.6]];
  $('barres').innerHTML = v.map(([n, x]) => '<div><span>' + n + '</span><b><i style="width:' + Math.round(100 * borne(x, .08, 1)) + '%"></i></b></div>').join('') + (q.patine ? '<em>Elle va patiner au démarrage.</em>' : '');
}
function majDepot() {
  $('depot-nom').textContent = choix.nom + (choix.numero != null ? ' · n° ' + choix.numero : ''); barres();
  $('poser-train').textContent = choix.remplace ? 'C’est prêt !' : 'Sur la voie';
  const O = $('onglets'); O.innerHTML = '';
  for (const [id, nom] of ONGLETS) { const b = el('button', 'onglet' + (id === onglet ? ' actif' : ''), nom, O); b.onclick = () => { onglet = id; majDepot(); }; }
  const C = $('choix'); C.innerHTML = ''; let dit = '';
  if (onglet === 'couleurs') {
    ['La chaudière', 'La cabine', 'Les détails'].forEach((nom, k) => { el('h4', '', nom, C); const g = el('div', 'teintes', '', C); for (const c of COULEURS) { const b = el('button', 'teinte' + (choix.couleurs[k] === c ? ' actif' : ''), '', g); b.style.background = c; b.setAttribute('aria-label', nom + ' ' + c); b.onclick = () => { choix.couleurs[k] = c; majDepot(); }; } });
    el('h4', '', 'Numéro', C); const n = el('div', 'teintes', '', C); for (const [s, v] of [['−', -1], ['+', 1]]) { el('button', 'gros', s, n).onclick = () => { choix.numero = (choix.numero + v + 100) % 100; majDepot(); }; }
  } else if (onglet === 'wagons') {
    el('h4', '', 'Ton train (touche pour décrocher)', C); const g = el('div', 'rang', '', C);
    if (!choix.wagons.length) el('em', '', 'La loco toute seule.', g);
    choix.wagons.forEach((w, i) => { const c = CAT().wagons.find(q => q.id === w) || (CAT().raretes || []).find(q => q.id === w); el('button', 'puce', (c ? c.nom : w) + ' ×', g).onclick = () => { choix.wagons.splice(i, 1); majDepot(); }; });
    el('h4', '', 'Accrocher', C); const L = el('div', 'grille', '', C);
    for (const w of CAT().wagons) { if (w.rare || (w.priorite > 1 && !modeleWagon(w.id))) continue; const b = el('button', 'opt', '<canvas width="128" height="80"></canvas><span>' + w.nom + '</span>', L); const md = modeleWagon(w.id); P.enFile(() => P.peindre(b.firstChild, [md ? { modele: md } : { solide: bouchon('wagon') }]), b.firstChild); b.onclick = () => { if (choix.wagons.length >= 8) return P.toast('Huit wagons, c’est déjà une belle queue !'); choix.wagons.push(w.id); majDepot(); }; }
  } else {
    const L = el('div', 'grille', '', C);
    for (const p of CAT().parties[onglet]) {
      const ici = choix.assemblage[onglet] === p.id; if (ici) dit = p.conduite;
      const b = el('button', 'opt' + (ici ? ' actif' : ''), '<canvas width="128" height="80"></canvas><span>' + p.nom + '</span>', L);
      const as = Object.assign({}, choix.assemblage, { [onglet]: p.id }), coul = choix.couleurs.slice(), num = choix.numero;
      P.enFile(() => P.peindre(b.firstChild, lotTrain({ assemblage: as, couleurs: coul, numero: num, wagons: [] })), b.firstChild);
      b.onclick = () => { choix.assemblage[onglet] = p.id; choix.nom = choix.remplace ? choix.nom : 'Ma locomotive'; choix.loco = null; for (const q of $('locos').children) q.classList.remove('actif'); majDepot(); };
    }
  }
  $('dit').textContent = dit || choix.truc || ''; plateau(true);
}
let lotPlateau = null, coutPlateau = 0, anime = 0, peintA = null, pris = null;
const LACET = .35, PENTE_VUE = .38;
function plateau(refaire) {
  if (refaire) { lotPlateau = lotTrain(choix); anime = performance.now(); peintA = null; }
  const cv = $('plateau'), dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (!w || !h) return; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; peintA = null; }
  if (peintA !== null && Math.abs(peintA - angle) < .004) return; /* rien n'a bougé */
  /* la longueur vraie du train, de tampon à tampon */
  let x0 = 0, x1 = 0; for (const q of lotPlateau) { const b = q.modele ? P.solide(q.modele, null, q.o).boite : q.solide.boite; x0 = Math.min(x0, q.x + b.min[0]); x1 = Math.max(x1, q.x + b.max[0]); }
  { const m = (x0 + x1) / 2; if (Math.abs(m) > .01) { for (const q of lotPlateau) q.x -= m; x0 -= m; x1 -= m; } } /* le train au milieu du disque */
  const long = Math.max(16, x1 - x0), R0 = long / 2 + 2, cp = Math.cos(PENTE_VUE), sp = Math.sin(PENTE_VUE);
  const haut = 11 * cp + 2, bas = R0 * sp + 4.5 * cp;
  const k = Math.min(w * .82 / (long * Math.cos(LACET) + 4.5 * Math.sin(LACET)), w * .485 / R0, h * .94 / (haut + bas));
  const oy = h / 2 + k * (haut - bas) / 2, t0 = performance.now();
  P.peindre(cv, lotPlateau, { yaw: angle, pitch: PENTE_VUE, ech: k, centre: true, oy, trait: 1.6 * Math.min(1.25, dpr), garder: false, fond: (c, k, dx, dy) => socle(c, k, dx, dy, R0, long) });
  coutPlateau = performance.now() - t0; peintA = angle;
}
/* le plateau tournant : un disque de bois posé à plat, son rail, l'ombre du train ; vu de la même caméra que lui */
function socle(c, k, dx, dy, R0, long) {
  const cy = Math.cos(angle), sy = Math.sin(angle), cp = Math.cos(PENTE_VUE), sp = Math.sin(PENTE_VUE);
  const pt = (x, y, z) => [dx + (x * cy - z * sy) * k, dy + ((x * sy + z * cy) * sp - y * cp) * k];
  const trace = (L) => { c.beginPath(); L.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); };
  const ovale = (y, r, couleur, trait) => { c.beginPath(); c.ellipse(dx, dy - y * cp * k, r * k, r * sp * k, 0, 0, Math.PI * 2); c.fillStyle = couleur; c.fill(); if (trait) { c.lineWidth = trait; c.strokeStyle = '#2a1c2e'; c.stroke(); } };
  const barre = (x0, x1, z0, z1, y, couleur) => { trace([pt(x0, y, z0), pt(x1, y, z0), pt(x1, y, z1), pt(x0, y, z1)]); c.fillStyle = couleur; c.fill(); };
  c.lineJoin = 'round';
  ovale(-4.4, R0 * 1.03, 'rgba(70,40,20,.22)');
  ovale(-3.6, R0, '#8a5432', 2);
  c.fillStyle = '#8a5432'; c.fillRect(dx - R0 * k, dy + 1.2 * cp * k, 2 * R0 * k, 2.4 * cp * k);
  ovale(-1.2, R0, '#d99a5b', 2); ovale(-1.2, R0 * .93, '#e8b577');
  for (const q of [-.62, -.22, .22, .62]) barre(-R0 * .9 * Math.sqrt(1 - q * q), R0 * .9 * Math.sqrt(1 - q * q), q * R0 - .12, q * R0 + .12, -1.2, '#c98f55');
  const L = R0 * .93; for (let x = -L + 1; x < L - 1.6; x += 3) barre(x, x + 1.5, -2.5, 2.5, -1.15, '#7a4a2c');
  for (const z of [-1.2, 1.2]) { barre(-L, L, z - .35, z + .35, -.45, '#4a5668'); barre(-L, L, z - .15, z + .15, -.1, '#dbe4ee'); }
  c.save(); c.translate(dx, dy + .3 * cp * k); c.transform(cy, sy * sp, -sy, cy * sp, 0, 0); c.scale(k, k);
  for (const [l, a] of [[1.08, .12], [1, .2]]) { c.beginPath(); c.ellipse(0, 0, long * .5 * l, 3.1 * l, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(45,22,10,' + a + ')'; c.fill(); }
  c.restore();
}
/* il se balance de trois quarts un moment puis se pose ; le doigt le fait tourner */
function tournerPlateau(t) {
  if (pris) return plateau(false);
  const age = (t - anime) / 1000; if (age < 14) angle = LACET + .22 * Math.sin(age * .45) * (age < 11 ? 1 : (14 - age) / 3);
  plateau(false);
}
function prisePlateau() {
  const cv = $('plateau');
  cv.addEventListener('pointerdown', (e) => { pris = { x: e.clientX }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } });
  cv.addEventListener('pointermove', (e) => { if (!pris) return; angle += (e.clientX - pris.x) * .012; pris.x = e.clientX; });
  const fin = () => { if (pris) { pris = null; anime = -1e9; } }; cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
}
function sortirTrain() {
  const t = choix; t.truc = t.truc || ''; fermerDepot();
  if (t.remplace && M.trains[t.remplace]) { mettreTrain(t, M.trains[t.remplace].voie); choix = null; return; }
  delete t.remplace; const v = Object.keys(M.voies);
  if (!v.length) { aPoser = t; A.choisirOutil('voie'); aPoser = t; P.toast('D’abord une voie : dessine-la, le train s’y posera.', null, 5000); return; }
  A.choisirOutil('main'); A.outil = 'train'; marquer(); aPoser = t;
  P.toast('Touche la voie où le poser.', [['La plus longue', () => { if (aPoser) { const q = aPoser; aPoser = null; A.outil = 'main'; marquer(); mettreTrain(q, plusLongue()); } }]], 12000);
}

/* ───────── conduire ───────── */
let freinTenu = false;
function conduire(id) {
  const B = $('conduite');
  if (!id || !M.trains[id]) { if (conduit) { conduit = null; liberer(); } B.classList.remove('vu'); d.body.classList.remove('conduit'); return; }
  abandonner(); choisir(null); $('caisse').classList.remove('vu'); $('brosses').classList.remove('vu'); P.fermerToast();
  conduit = id; B.classList.add('vu'); d.body.classList.add('conduit'); $('cond-nom').textContent = M.trains[id].nom || 'Le train';
  const rt = R.trains[id], m = $('manette'); m.max = M.reglages.protege ? 100 : 170; m.value = Math.round(100 * borne(rt ? Math.abs(rt.v || 0) / 50 : .5, 0, 1)); majVues();
}
function ordre(o) { if (conduit) R.conduire(conduit, o); }
function majVues() { for (const b of $('vues').children) b.classList.toggle('actif', b.dataset.vue === vue); }
function commandes() {
  const m = $('manette');
  m.oninput = () => { let v = +m.value / 100; if (M.reglages.protege) v = Math.min(1, v); ordre(v >= 0 ? { manette: v, frein: 0 } : { manette: 0, frein: -v }); };
  const tenir = (b, on, off) => { b.addEventListener('pointerdown', (e) => { try { b.setPointerCapture(e.pointerId); } catch (x) { /* */ } b.classList.add('actif'); on(); }); const f = () => { if (b.classList.contains('actif')) { b.classList.remove('actif'); off(); } }; b.addEventListener('pointerup', f); b.addEventListener('pointercancel', f); };
  $('frein').innerHTML = P.dessin('frein') + '<span>Frein</span>'; tenir($('frein'), () => { freinTenu = true; ordre({ manette: 0, frein: 1 }); }, () => { freinTenu = false; m.value = 0; ordre({ manette: 0, frein: 0 }); });
  $('sifflet').innerHTML = P.dessin('sifflet') + '<span>Sifflet</span>'; tenir($('sifflet'), () => { ordre({ sifflet: true }); if (!R.ecouter) P.jouer('sifflet'); }, () => ordre({ sifflet: false }));
  const Vu = $('vues'); Vu.innerHTML = '';
  for (const [id, nom] of [['cote', 'Côté'], ['cabine', 'Cabine'], ['fenetre', 'Fenêtre'], ['poursuite', 'Poursuite'], ['promenade', 'Promenade']]) { const b = el('button', 'vue', nom, Vu); b.dataset.vue = id; b.onclick = () => { if (vue === id) liberer(); else { vue = id; V.camera.suivre(conduit, id); } majVues(); }; }
  $('cond-auto').onclick = () => { ordre({ auto: true, frein: 0 }); if (conduit) M.faire({ op: 'train=', id: conduit, champs: { conduite: 'auto' }, sansTrace: true }); P.toast('Le train reprend sa petite vie tout seul.'); conduire(null); };
  $('cond-atelier').onclick = () => { const id = conduit, t = M.trains[id]; if (!t) return; const v = t.vehicules[0], as = v.assemblage || (CAT().locomotives[0].assemblage); depot({ nom: t.nom, loco: v.loco || null, assemblage: Object.assign({}, as), couleurs: (v.couleurs || ['#d9483b', '#33465a', '#f2c14e']).slice(), numero: v.numero || 1, wagons: t.vehicules.slice(1).map(q => q.modele).filter(Boolean), remplace: id }); };
  $('cond-ranger').onclick = () => { const id = conduit; conduire(null); M.faire({ op: 'train-', id }); P.toast('Rangé au dépôt. Annuler le fait revenir.'); };
  $('cond-fermer').innerHTML = P.dessin('fermer'); $('cond-fermer').onclick = () => conduire(null);
}

/* ───────── feuilles, retour, image ───────── */
A.ouvrirFeuille = (titre, remplir) => { const f = $('feuille-corps'); f.innerHTML = ''; $('feuille-titre').textContent = titre; remplir(f); $('feuille').classList.add('vu'); };
A.fermerFeuille = () => $('feuille').classList.remove('vu');
A.occupe = () => !!(action || camera || conduit || $('depot').classList.contains('vu') || $('feuille').classList.contains('vu') || A.outil !== 'main');
A.retour = () => {
  if (arrivee) { finArrivee(); return true; }
  if ($('feuille').classList.contains('vu')) { A.fermerFeuille(); return true; }
  if ($('depot').classList.contains('vu')) { fermerDepot(); return true; }
  if (conduit) { conduire(null); return true; }
  if (selection) { choisir(null); return true; }
  if (A.outil !== 'main') { A.choisirOutil('main'); return true; }
  return false;
};
let tPlateau = 0;
A.image = function (dt) {
  const t = performance.now();
  if (arrivee && t - (arrivee.peint || 0) > 60) { arrivee.peint = t; tracerVisee(); }
  if (action) { if (!action.parti && action.outil === 'terrain' && t - action.t0 > 130) partir(action); const o = OUTILS[action.outil]; if (action.parti && o.image) o.image(action, t); }
  if (choix && $('depot').classList.contains('vu') && t - tPlateau > Math.max(50, coutPlateau * 3) && (pris || !P.enAttente() || t - tPlateau > 600)) { tPlateau = t; tournerPlateau(t); }
  if (conduit) { if (!M.trains[conduit]) conduire(null); else { const rt = R.trains[conduit]; if (rt) $('cond-vitesse').textContent = Math.round(Math.abs(rt.v || 0)) + ' cm/s'; } }
  if (selection && !M.objets[selection]) choisir(null);
};
A.brancher = function () {
  M = P.M; R = P.R; V = P.V; toile = $('gr-toile');
  barre(); commandes(); prisePlateau();
  toile.addEventListener('pointerdown', bas); toile.addEventListener('pointermove', bouge); toile.addEventListener('pointerup', haut); toile.addEventListener('pointercancel', haut);
  toile.addEventListener('contextmenu', (e) => e.preventDefault());
  toile.addEventListener('wheel', (e) => { e.preventDefault(); liberer(); V.camera.pincer(Math.exp(-borne(e.deltaY, -300, 300) * .0015), e.clientX, e.clientY); }, { passive: false });
  $('depot-fermer').innerHTML = P.dessin('fermer'); $('depot-fermer').onclick = fermerDepot;
  $('poser-train').onclick = sortirTrain;
  $('feuille-fermer').innerHTML = P.dessin('fermer'); $('feuille-fermer').onclick = A.fermerFeuille;
};
/* pour les essais */
A.etat = () => ({ outil: A.outil, conduit, selection, armee, brosse, vue });
A.brosse = (b) => { brosse = b; for (const q of $('brosses-liste').children) q.classList.toggle('actif', q.textContent === (BROSSES.find(x => x[0] === b) || [])[1]); };
})(typeof window !== 'undefined' ? window : globalThis);
