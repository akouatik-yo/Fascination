/* La Compagnie du Grenier · gr-decor-lieux.js : voies habillées, gares et bâtiments, ponts et tunnels. Modelé par le code (GR.forme), sans three ni DOM.
 *
 * ANIMATION (même règle dans gr-decor-nature.js et gr-decor-pieces.js)
 *   m.anime(e, t) → { partie: {x,y,z,rx,ry,rz,ech,vu} } ou un tableau (un élément par pose de la partie).
 *   Les x y z rx ry rz s'AJOUTENT à la pose ; ech multiplie ; vu:false cache ; partie absente = au repos.
 *   t = temps en s. e = { a: 0..1 activation lissée (barrière baissée, pont levé, porte ouverte = 1),
 *                         d: secondes depuis le dernier déclenchement (99 si jamais), n: compteur, v: vitesse du train 0..1 }
 *   m.montee (s pour a : 0 → 1), m.tenue (s avant retour ; 0 = reste), m.duree (s d'animation après un déclenchement),
 *   m.vit (bouge même au repos), m.son (bruit suggéré). GR.decor.anime(id, e, t) rend {} s'il n'y a rien.
 *
 * REPÈRES : posé sur y = 0, façade vers +z ; la voie passe selon x au centre (tunnel-portail : selon z) ; ponts : y = 0 = hauteur de la voie.
 */
(function (racine) {
'use strict';
const GR = racine.GR = racine.GR || {}, D = GR.decor = GR.decor || {}, PI = Math.PI, { sin, cos, abs, min, max, floor, exp } = Math;

const K = D.K = { rouge: '#e4573d', brique: '#c2553f', teal: '#2fa39a', jaune: '#f6c13c', creme: '#f8ecd2', blanc: '#fffaf0', bleu: '#4a83d6', ciel: '#8fd0f0', rose: '#f08ca8', vert: '#6cbf4b', sapin: '#2f8a5b', nuit: '#453a52', bois: '#c98a4b', brun: '#8a5734', pierre: '#cdc4b6', gris: '#8e93a3', metal: '#b9bfcc', kraft: '#d2a66a', or: '#f2b632', eau: '#4bb8e0', vitre: '#ffe39a', peau: '#f6c49c', paille: '#eacb62', ardoise: '#56617a' };

const cat = () => { if (!D._cat) { D._cat = {}; for (const p of (GR.catalogue && GR.catalogue.pieces) || []) D._cat[p.id] = p; } return D._cat; };
D.ids = D.ids || [];
/* pas deux faces dans le même plan (elles scintilleraient) : la dernière posée passe 0,09 cm devant */
const decoller = D.decoller = (s) => { const G = s.geometrie, P = G.position, C = G.couleur, I = G.index, T = [];
  for (let k = 0; k < I.length; k += 3) { const v = [I[k], I[k + 1], I[k + 2]], a = v[0] * 3, b = v[1] * 3, c = v[2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; const l = Math.hypot(x, y, z); if (l < .1) continue; x /= l; y /= l; z /= l; if (y < -.9) continue; const o = v[0] * 4; T.push({ v, x, y, z, rang: min(v[0], v[1], v[2]), col: C[o] + ',' + C[o + 1] + ',' + C[o + 2] + ',' + C[o + 3] }); }
  const paquets = new Map(); for (const t of T) { const k = Math.round(t.x * 20) + ',' + Math.round(t.y * 20) + ',' + Math.round(t.z * 20); let q = paquets.get(k); if (!q) paquets.set(k, q = []); q.push(t); }
  const d = (t, i) => t.x * P[t.v[i] * 3] + t.y * P[t.v[i] * 3 + 1] + t.z * P[t.v[i] * 3 + 2];
  const dedans = (t, x, y, z) => { for (let i = 0; i < 3; i++) { const a = t.v[i] * 3, b = t.v[(i + 1) % 3] * 3, ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], fx = x - P[a], fy = y - P[a + 1], fz = z - P[a + 2]; if ((ey * fz - ez * fy) * t.x + (ez * fx - ex * fz) * t.y + (ex * fy - ey * fx) * t.z <= .012) return false; } return true; };
  const SONDES = []; for (let a = 1; a < 6; a++) for (let b = 1; a + b < 6; b++) SONDES.push([a / 6.2, b / 6.1]);
  const couvre = (s_, t) => SONDES.some(([u, w]) => { const a = s_.v[0] * 3, b = s_.v[1] * 3, c = s_.v[2] * 3; return dedans(t, P[a] + (P[b] - P[a]) * u + (P[c] - P[a]) * w, P[a + 1] + (P[b + 1] - P[a + 1]) * u + (P[c + 1] - P[a + 1]) * w, P[a + 2] + (P[b + 2] - P[a + 2]) * u + (P[c + 2] - P[a + 2]) * w); });
  for (const q of paquets.values()) { if (q.length < 2) continue; q.sort((a, b) => a.rang - b.rang);
    for (let passe = 0; passe < 4; passe++) { const leve = new Map();
      for (let j = 1; j < q.length; j++) { const t = q[j]; for (let i = 0; i < j; i++) { const u = q[i]; if (u.col === t.col || u.x * t.x + u.y * t.y + u.z * t.z < .999) continue; const e = d(t, 0) - d(u, 0); if (e > .06 || e < -.05) continue; if (!couvre(t, u) && !couvre(u, t)) continue; const m = .09 - e; for (const v of t.v) if (!(leve.get(v) && leve.get(v).m >= m)) leve.set(v, { m, t }); } }
      if (!leve.size) break; for (const [v, { m, t }] of leve) { P[v * 3] += t.x * m; P[v * 3 + 1] += t.y * m; P[v * 3 + 2] += t.z * m; } } }
  return s; };
const net = (fab) => (f, o) => { const fin = f.fin; f.fin = () => decoller(fin()); fab(f, o); };
D.def = (id, d) => { const c = cat()[id]; d.nom = d.nom || (c && c.nom) || id; d.famille = d.famille || (c && c.famille) || 'vies';
  const t = c ? c.taille : d.dims; d.taille = t ? [t[0], t[2], t[1]] : [6, 6, 6]; d.couleurs = d.couleurs || [K.rouge, K.creme, K.teal];
  if (d.parties) { const P = d.parties; d.parties = {}; d.noms = Object.keys(P); for (const n of d.noms) { const p = P[n], poses = p.poses || [{}];
      /* une partie par pose : le rendu appelle partie.anime(t, {objet}) sans numéro */
      poses.forEach((q, i) => { d.parties[poses.length > 1 ? n + '_' + i : n] = { genre: p.genre || 'mobile', fabrique: p.fabrique, poses: [q], anime: (temps, ctx) => ajout(id, n, i, q, temps, ctx) }; }); } }
  const af = d.ancrages && d.ancrages.affiches;
  if (af) { const fab = d.fabrique; d.fabrique = (f, o) => { fab.call(d, f, o); for (const a of af) f.groupe({ x: a.x, y: a.y, z: a.z, ry: a.ry || 0 }, () => { f.boite(a.l + .4, a.h + .4, .2, { y: -.2, z: -.34, couleur: K.brun }); f.face([[-a.l / 2, 0, -.14], [a.l / 2, 0, -.14], [a.l / 2, a.h, -.14], [-a.l / 2, a.h, -.14]], { couleur: K.creme, trait: false }); }); }; }
  d.fabrique = net(d.fabrique); for (const n in d.parties || {}) d.parties[n].fabrique = net(d.parties[n].fabrique);
  if (d.anime || d.peuple) d.duree = d.duree || 1.5; D.ids.push(id); return GR.modele(id, d); };
/* les habitants d'une pièce posée, prêts à dessiner en figurines de carton : [{ x,y,z (monde), ry (de la pièce), rz, h, qui, fenetre, vu }] */
D.habitants = (o, t) => { const m = o && GR.modeles[o.modele], L = m && m.ancrages && m.ancrages.habitants; if (!L) return [];
  const P = m.peuple ? m.peuple(etatCourant('h', m, o, t || 0), t || 0) : [], a = o.ry || 0, c = cos(a), s = sin(a), e = o.ech || 1;
  return L.map((q, i) => { const p = P[i] || {}, x = (q.x + (p.x || 0)) * e, z = (q.z + (p.z || 0)) * e; return { x: o.x + c * x + s * z, y: o.y + (q.y + (p.y || 0)) * e, z: o.z - s * x + c * z, ry: a, rz: p.rz || 0, h: q.h * e, qui: q.qui, fenetre: !!q.fenetre, vu: p.vu !== false }; }); };

/* ── l'état des pièces posées : ce qui les fait bouger ──
   GR.decor.brancher(R, M)          à appeler une fois : les barrières et capteurs de la marche agissent tout seuls, l'heure du monde donne la nuit
   GR.decor.declencher(idObjet)     un passage, un toucher, « Essayer » (les pièces sans retour automatique basculent)
   GR.decor.activer(idObjet, oui)   tient la pièce levée, baissée, ouverte, allumée
   objet.etat = 'leve' | { a | leve | actif: … } est lu aussi. */
const etats = D.etats = new Map(), memo = new Map(), REPOS = { a: 0, d: 99, n: 0, v: 0, nuit: 0 };
const etatDe = (id) => { let S = etats.get(id); if (!S) etats.set(id, S = { cible: 0, a: 0, t: null, td: -999, n: 0, attente: false }); return S; };
D.declencher = (id) => { const S = etatDe(id); S.attente = true; S.n++; };
D.activer = (id, oui) => { const S = etatDe(id), v = oui ? 1 : 0; if (S.cible !== v) { S.cible = v; S.attente = true; } };
D.brancher = (R, M) => { D.monde = M || null; etats.clear(); memo.clear(); if (R && R.ecouter) R.ecouter((ev) => { const id = ev.ids && ev.ids[0]; if (!id || !D.monde || !D.monde.objets[id]) return; if (ev.genre === 'barriere') D.activer(id, ev.ferme); else if (ev.genre === 'capteur' || ev.genre === 'ascenseur') D.declencher(id); }); };
const nuit = () => { if (D.nuit != null) return D.nuit; const h = D.monde && D.monde.reglages && D.monde.reglages.heure; return h == null ? 0 : max(0, min(1, h > 12 ? (h - 19) / 2 : (7 - h) / 2)); };
function etatCourant(id, m, o, t) { const S = etatDe(o.id); if (S.t === t && !S.attente && S.e) return S.e; const dt = S.t == null ? 0 : max(0, min(.1, t - S.t)); S.t = t;
  if (S.attente) { S.attente = false; S.td = t; if (m.tenue) S.cible = 1; else if (m.montee && !S.tenu) S.cible = S.cible ? 0 : 1; }
  if (m.tenue && S.cible && t - S.td > (m.montee || .5) + m.tenue) S.cible = 0;
  let c = S.cible; const x = o.etat; if (x != null) { if (typeof x === 'object') { const v = x.a != null ? x.a : x.leve != null ? x.leve : x.actif; if (v != null) c = +v; } else if (x === 'leve' || x === 'actif' || x === 'on' || x === 'ferme' || x === true) c = 1; }
  S.tenu = x != null; const pas = dt / (m.montee || .5); S.a = S.a < c ? min(c, S.a + pas) : max(c, S.a - pas);
  return (S.e = { a: S.a, d: t - S.td > 99 ? 99 : t - S.td, n: S.n, v: 0, nuit: nuit() }); }
/* ce que la partie ajoute à sa pose, exprimé dans le repère de la pose (le rendu compose pose × ajout) */
function ajout(id, nom, i, q, t, ctx) { const o = ctx && ctx.objet, m = GR.modeles[id], cle = o ? o.id : id; let M = memo.get(cle); if (!M || M.t !== t || M.id !== id) { M = { t, id, r: m.anime ? m.anime(o ? etatCourant(id, m, o, t) : REPOS, t) : {} }; memo.set(cle, M); }
  let v = M.r[nom]; if (Array.isArray(v)) v = v[i]; if (!v) return {}; if (v.vu === false) return { ech: .001 };
  const x = v.x || 0, z = v.z || 0, a = q.ry || 0, e = q.ech || 1, c = cos(a), s = sin(a), ec = v.ech == null ? 1 : Array.isArray(v.ech) ? v.ech.map((k) => max(.001, k)) : max(.001, v.ech);
  return { x: (c * x - s * z) / e, y: (v.y || 0) / e, z: (s * x + c * z) / e, rx: v.rx || 0, ry: v.ry || 0, rz: v.rz || 0, ech: ec }; }
D.anime = (id, e, t) => { const m = GR.modeles[id]; return m && m.anime ? m.anime(e || { a: 0, d: 99, n: 0, v: 0 }, t || 0) : {}; };

/* ── petits outils communs ── */
/* courbes d'animation : rebond amorti après un déclenchement ; cloche 0→1→0 sur la durée T */
const secousse = D.secousse = (d, f, k) => (d < 0 || d > 4 ? 0 : sin(d * (f || 18)) * exp(-d * (k || 3)));
D.bosse = (d, T) => (d < 0 || d >= T ? 0 : sin(PI * d / T));
D.lisse = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); };
D.part = (fabrique, poses, genre) => ({ fabrique, poses: poses || [{}], genre });

/* fenêtre posée sur un mur tourné vers +z : (x, bas, z du mur) */
const fen = D.fen = (f, x, y, z, l, h, o) => { o = o || {}; const c = o.cadre || K.blanc, q = (a, b, w, hh, dz, co, lu) => f.face([[a - w / 2, b, dz], [a + w / 2, b, dz], [a + w / 2, b + hh, dz], [a - w / 2, b + hh, dz]], { couleur: co, lueur: lu || 0, trait: false });
  f.groupe({ x, z, y, ry: o.ry || 0 }, () => { q(0, -.22, l + .5, h + .44, .06, c); q(0, 0, l, h, .16, o.vitre || '#7fb6e4', o.lueur == null ? .85 : o.lueur);
    if (o.croix !== false) { q(0, 0, .16, h, .26, c); q(0, h * .55, l, .16, .36, c); }
    f.boite(l + .7, .26, .5, { y: -.42, z: .2, couleur: c, menu: true });
    if (o.volets) for (const s of [-1, 1]) q(s * (l / 2 + .55), -.05, .75, h + .1, .16, o.volets);
    if (o.fleurs) { f.boite(l + .3, .45, .5, { y: -.85, z: .35, couleur: '#a9583a', menu: true }); for (const s of [-1, 0, 1]) f.sphere(.34, { x: s * l * .35, y: -.3, z: .4, cotes: 5, etages: 3, couleur: s ? o.fleurs : K.vert, menu: true, trait: false }); } }); };
/* porte : panneau, encadrement, bouton */
const porte = D.porte = (f, x, z, l, h, c, o) => { o = o || {}; f.groupe({ x, z, ry: o.ry || 0 }, () => { f.boite(l + .5, h + .25, .2, { couleur: o.cadre || K.blanc, trait: false }); f.boite(l, h, .2, { z: .1, couleur: c }); f.sphere(.18, { x: l * .28, y: h * .5, z: .28, cotes: 6, etages: 4, couleur: K.or, brille: .8, menu: true, trait: false }); }); };
/* cheminée de maison */
const chem = D.cheminee = (f, x, y, z, h, c) => { f.boite(1.1, h, 1.1, { x, y, z, couleur: c || K.brique }); f.boite(1.5, .4, 1.5, { x, y: y + h, z, couleur: K.nuit, menu: true }); };
/* corps de maison de carton : socle en tranche de carton, murs, toit à deux pans (pignon sur la façade si o.pignon) */
const corps = D.corps = (f, l, h, p, o) => { o = o || {};
  f.boite(l + .3, .5, p + .3, { couleur: K.kraft }); f.boite(l, h - .5, p, { y: .5, couleur: o.mur || '$1', dessous: false });
  const toit = o.toit || '$2', th = o.th || min(l, p) * .42;
  if (o.plat) return;
  if (o.face) f.toit(p, th, l, { y: h, ry: PI / 2, couleur: toit, pignon: o.mur || '$1', debord: .7, epaisseur: .55 });
  else f.toit(l, th, p, { y: h, couleur: toit, pignon: o.mur || '$1', debord: .7, epaisseur: .55 }); };
/* drapeau : hampe + pan (partie mobile à part si besoin) */
D.drapeau = (f, c) => { f.prisme([[0, -.9], [2.6, -.55], [2.6, .55], [0, .9]], .18, { couleur: c || K.rouge, souple: .6 }); };
/* aiguilles d'horloge : partie */
const cadran = D.cadran = (f, x, y, z, r, o) => { f.cylindre(r, r, .35, { x, y, z, axe: 'z', cotes: 12, couleur: (o && o.c) || K.brun }); f.cylindre(r * .8, r * .8, .1, { x, y, z: z + .2, axe: 'z', cotes: 12, couleur: K.blanc, lueur: .7, trait: false }); };
const aiguilles = D.aiguilles = (x, y, z, r) => ({ grande: D.part((f) => f.boite(r * .12, r * .7, .1, { couleur: K.nuit, trait: false }), [{ x, y, z: z + .36 }]), petite: D.part((f) => f.boite(r * .17, r * .5, .1, { couleur: K.rouge, trait: false }), [{ x, y, z: z + .33 }]) });
D.animeHeure = (t) => ({ grande: { rz: -t * .21 }, petite: { rz: -1.9 - t * .0175 } });
/* planche d'enseigne sans lettres : un dessin en relief par-dessus */
const enseigne = D.enseigne = (f, x, y, z, l, h, c) => { f.boite(l, h, .4, { x, y, z, couleur: c || K.creme }); };

const DEF = D.def, part = D.part;

/* ═════════ VOIES HABILLÉES ═════════ */
DEF('gare', { ancrages: { habitants: [{ x: -15, y: 1.65, z: -5, h: 4, qui: 'dame-valises' }, { x: -4, y: 1.65, z: -4.6, h: 4, qui: 'explorateur' }, { x: 6, y: 1.65, z: -5.4, h: 4, qui: 'lectrice' }, { x: 16, y: 1.65, z: -4.6, h: 4.2, qui: 'chef-gare' }], affiches: [{ x: 3.8, y: 3, z: -8, ry: 0, l: 2.4, h: 4 }, { x: 13, y: 3, z: -8, ry: 0, l: 2.4, h: 4 }] }, peuple: (e, t) => [0, 1, 2, 3].map((i) => ({ y: e.d < 3 ? abs(sin(t * 8 + i * 2)) * .5 : 0 })), couleurs: [K.pierre, K.creme, K.rouge], montee: .5, duree: 3,
  parties: { drapeau: part((f) => { f.cylindre(.14, .14, 3, { cotes: 4, couleur: K.brun }); f.groupe({ y: 2.6, x: .1 }, () => D.drapeau(f, '$3')); }, [{ x: 17.5, y: 1.6, z: -6.5 }]) },
  anime: (e, t) => ({ drapeau: { rz: e.d < 3 ? sin(t * 7) * .5 : 0 } }),
  fabrique(f) { f.boite(40, 1.3, 5.4, { z: -5.6, couleur: '$1' }); f.boite(40.4, .35, 5.8, { z: -5.6, y: 1.3, couleur: '$2' }); f.boite(40, .12, .5, { z: -3.2, y: 1.65, couleur: K.jaune, trait: false });
    for (const s of [-1, 1]) f.prisme([[0, 0], [3, 0], [0, 1.6]], 5.4, { x: s * 20, z: -5.6, ry: s > 0 ? 0 : PI, couleur: '$1' });
    for (const x of [-11, 9]) { f.boite(5, .4, 1.6, { x, y: 2.8, z: -6.6, couleur: K.bois }); f.boite(5, 1.2, .3, { x, y: 3.5, z: -7.5, couleur: K.bois }); for (const s of [-2, 2]) f.boite(.3, 1.2, 1.4, { x: x + s, y: 1.6, z: -6.7, couleur: K.nuit, menu: true }); }
    for (const x of [-17, -1, 15]) { f.cylindre(.2, .25, 5.4, { x, y: 1.6, z: -7.4, cotes: 5, couleur: K.nuit }); f.sphere(.65, { x, y: 7.4, z: -7.4, cotes: 8, etages: 5, couleur: K.vitre, lueur: .9 }); f.cylindre(.8, .2, .5, { x, y: 7.9, z: -7.4, cotes: 6, couleur: '$3', menu: true }); }
    enseigne(f, -6, 5.2, -7.6, 7, 2, '$3'); for (const s of [-1, 1]) f.boite(.3, 3.6, .3, { x: -6 + s * 3, y: 1.6, z: -7.6, couleur: K.nuit }); f.boite(5.4, .5, .1, { x: -6, y: 5.9, z: -7.35, couleur: K.blanc, trait: false });
    f.boite(1.6, 1.3, 1, { x: 2.4, y: 1.65, z: -6.8, couleur: K.brun }); f.boite(1.2, .9, .9, { x: 2.6, y: 2.95, z: -6.8, couleur: K.teal, menu: true }); } });

DEF('butoir', { couleurs: [K.rouge, K.blanc, K.brun], duree: 1.2, son: 'boing',
  parties: { tampon: part((f) => { f.boite(.5, 1.5, 4.2, { x: -.2, y: -.75, couleur: '$1' }); for (const z of [-1.3, 1.3]) { f.cylindre(.7, .7, .45, { x: -.55, z, axe: 'x', cotes: 10, couleur: K.metal, brille: .7 }); } for (const z of [-1.4, 0, 1.4]) f.boite(.12, 1.5, .55, { x: -.5, y: -.75, z, couleur: '$2', trait: false }); }, [{ x: -.9, y: 2.3 }]) },
  anime: (e) => ({ tampon: { x: abs(secousse(e.d, 16, 3.5)) * 1.1 } }),
  fabrique(f) { for (const z of [-1.7, 1.7]) { f.boite(.8, 3.4, .7, { x: 1.4, z, couleur: '$3' }); f.barre([2.4, 0, z], [.2, 3, z], .3, { couleur: '$3', cotes: 4 }); f.tube([[-.7, 2.3, z * .7], [-.2, 2.7, z * .7], [.3, 1.9, z * .7], [.8, 2.6, z * .7], [1.2, 2.3, z * .7]], .16, { couleur: K.metal, cotes: 4, trait: false, menu: true }); }
    f.boite(.9, .7, 4.4, { x: 1.4, y: 3.2, couleur: '$3' }); f.sphere(.55, { x: 1.4, y: 4.4, cotes: 8, etages: 5, couleur: K.jaune, lueur: .8 }); } });

DEF('depot', { ancrages: { affiches: [{ x: -15.2, y: 3, z: 4, ry: -1.5708, l: 2.7, h: 4.5 }, { x: 15.2, y: 3, z: 4, ry: 1.5708, l: 2.7, h: 4.5 }] }, couleurs: [K.brique, K.ardoise, K.teal], montee: 1.2, tenue: 5, son: 'porte',
  parties: { porte: part((f) => { for (const s of [0, 1]) f.boite(7.4, 1.25, .35, { y: -8.2 + s * 3.9, couleur: '$3' }); f.boite(7.4, 8.2, .25, { y: -8.2, couleur: '$3*0.85' }); f.boite(1.4, .35, .3, { y: -7.2, z: .25, couleur: K.or, menu: true }); }, [{ x: -9.3, y: 8.2, z: 9.6 }, { x: 0, y: 8.2, z: 9.6 }, { x: 9.3, y: 8.2, z: 9.6 }]) },
  anime: (e) => { const k = (e.n || 0) % 3; return { porte: [0, 1, 2].map((i) => i === (e.n === undefined ? 1 : k) ? { ech: 1, y: 0, rx: -e.a * 1.45 } : {}) }; },
  fabrique(f) { f.boite(30, .4, 20, { couleur: K.pierre }); f.boite(30, 9.6, 1, { z: -9.5, couleur: '$1' }); for (const x of [-14.4, -4.65, 4.65, 14.4]) f.boite(1.2, 9, 18.6, { x, y: .4, z: .3, couleur: '$1' }); f.boite(30, 1.4, 1, { y: 8.4, z: 9.2, couleur: '$1' });
    for (const x of [-9.3, 0, 9.3]) { f.boite(7.6, 8, .2, { x, y: .4, z: -8.8, couleur: K.nuit, trait: false }); f.cylindre(2, 2, 1.4, { x, y: 9.8, z: 9.2, axe: 'z', cotes: 16, arc: [PI / 2, PI * 1.5], couleur: K.creme }); f.sphere(.8, { x, y: 11, z: 10, cotes: 8, etages: 4, couleur: K.vitre, lueur: .9, menu: true }); }
    f.toit(30.4, 4.2, 19, { y: 9.8, z: -.4, couleur: '$2', pignon: '$1', debord: .4, epaisseur: .6 }); for (const x of [-8, 6]) chem(f, x, 11.5, -4, 3, '$1');
    for (const x of [-9.3, 0, 9.3]) f.boite(.25, .15, 19, { x: x - 1.2, y: .4, couleur: K.metal, trait: false, menu: true }), f.boite(.25, .15, 19, { x: x + 1.2, y: .4, couleur: K.metal, trait: false, menu: true }); } });

DEF('aiguille', { couleurs: [K.rouge, K.jaune, K.nuit], montee: .35, son: 'clac',
  parties: { levier: part((f) => { f.cylindre(.25, .25, 3, { cotes: 5, couleur: '$3' }); f.sphere(.6, { y: 3.2, cotes: 8, etages: 5, couleur: '$1', brille: .6 }); }, [{ x: -5, y: .9, z: 4.4 }]),
    voyant: part((f) => { f.cylindre(.3, .3, 3.6, { cotes: 5, couleur: '$3' }); f.boite(2.4, 1.5, .4, { y: 3.4, couleur: '$2' }); f.prisme([[-.6, 4.5], [.7, 4.15], [-.6, 3.8]], .1, { z: .28, couleur: '$3', trait: false }); }, [{ x: -.6, z: 4.6 }]) },
  anime: (e) => ({ levier: { rz: .7 - e.a * 1.4 }, voyant: { ry: e.a * PI } }),
  fabrique(f) { f.boite(3, .9, 2.6, { x: -5, z: 4.4, couleur: K.brun }); f.boite(.3, .3, 4, { x: -5, y: .2, z: 2.3, couleur: K.metal, menu: true }); } });

/* un bras de barrière, pivot à l'origine, couché vers +x, rayé */
const bras = D.bras = (f, L, c1, c2) => { const n = 5; for (let i = 0; i < n; i++) f.boite(L / n, .55, .35, { x: (i + .5) * L / n, y: -.27, couleur: i % 2 ? c2 : c1 }); f.boite(1.6, 1, .6, { x: -1, y: -.5, couleur: K.nuit }); f.sphere(.32, { x: L * .9, y: -.55, cotes: 6, etages: 4, couleur: K.rouge, lueur: .9, menu: true }); };
DEF('passage', { ancrages: { habitants: [{ x: 3, y: 0, z: 6.6, h: 4, qui: 'cycliste' }] }, couleurs: [K.rouge, K.blanc, K.nuit], montee: 1, son: 'cloche', duree: 8,
  parties: { brasA: part((f) => bras(f, 8.4, '$1', '$2'), [{ x: -4.4, y: 3.4, z: 5.4 }]), brasB: part((f) => bras(f, 8.4, '$1', '$2'), [{ x: 4.4, y: 3.4, z: -5.4, ry: PI }]),
    cloche: part((f) => { f.tour([[1, -1.3], [.75, -1], [.55, -.3], [.15, 0]], { cotes: 10, couleur: K.or, brille: .8 }); }, [{ x: -4.4, y: 8.6, z: -5.4 }]) },
  anime: (e, t) => ({ brasA: { rz: (1 - e.a) * 1.45 + secousse(e.d - 1, 14, 4) * .06 }, brasB: { rz: (1 - e.a) * 1.45 + secousse(e.d - 1, 14, 4) * .06 }, cloche: { rz: e.a > .2 ? sin(t * 9) * .45 : 0 } }),
  fabrique(f) { for (const [x, z] of [[-4.4, 5.4], [4.4, -5.4]]) { f.boite(1.4, 3.8, 1.2, { x, z: z - Math.sign(z) * .75, couleur: K.blanc }); f.boite(1.9, .4, 1.7, { x, z, couleur: K.pierre, menu: true }); }
    f.cylindre(.2, .25, 9, { x: -4.4, z: -6.4, cotes: 5, couleur: '$3' }); f.boite(.3, .3, 1.4, { x: -4.4, y: 8.7, z: -5.8, couleur: '$3', menu: true });
    for (const s of [-1, 1]) f.boite(3.4, .6, .25, { x: -4.4, y: 6.6, z: -6.1, rz: s * .6, centre: true, couleur: '$2' });
    for (const z of [-4.2, 4.2]) f.boite(8, .2, 3.6, { z, couleur: K.gris, trait: false }); f.boite(8, .5, 1.6, { z: 0, couleur: K.bois, trait: false }); } });

DEF('boucle', { couleurs: [K.jaune, K.rouge, K.bleu], duree: 2,
  parties: { fanion: part((f) => D.drapeau(f, '$2'), [{ x: .3, y: 37.6 }]) }, vit: true,
  anime: (e, t) => ({ fanion: { ry: sin(t * 2.3) * .25 + secousse(e.d, 12, 2) } }),
  fabrique(f) { for (const z of [-6, 6]) { for (const s of [-1, 1]) f.barre([s * 7, 0, z * 1.15], [0, 35.5, z], .55, { couleur: '$1', cotes: 6 }); f.barre([-4.3, 14, z * 1.09], [4.3, 14, z * 1.09], .35, { couleur: '$3', cotes: 4 }); f.cylindre(.8, .8, .5, { y: 17, z: z * 1.07, axe: 'z', cotes: 8, couleur: '$2' }); for (const s of [-1, 1]) f.boite(2.4, .7, 2.4, { x: s * 7, z: z * 1.15, couleur: K.brun }); }
    f.barre([0, 35.5, -6], [0, 35.5, 6], .5, { couleur: '$3' }); f.cylindre(.18, .18, 3, { y: 35.6, cotes: 4, couleur: K.nuit }); f.sphere(.8, { y: 35.5, z: 6.4, cotes: 8, etages: 5, couleur: K.vitre, lueur: .9, menu: true }); } });

DEF('helice', { couleurs: [K.bois, K.teal, K.creme],
  fabrique(f) { const R = 18; for (let i = 1; i < 10; i++) { const a = -PI / 2 + i / 10 * PI * 2, h = i, x = cos(a) * R, z = -sin(a) * R; /* un poteau tous les dixièmes de tour */
      f.cylindre(.7, .55, max(.2, h - .6), { x, z, cotes: 6, couleur: '$1' }); f.boite(3.6, .5, 1.2, { x, y: h - .6, z, ry: a, couleur: '$2', menu: i % 2 === 1 }); }
    f.cylindre(1.6, 1.3, 11, { cotes: 8, couleur: '$2' }); for (let i = 0; i < 3; i++) f.tore(1.7, .3, { y: 2.5 + i * 3.2, cotes: 10, tube: 4, couleur: '$3' }); f.sphere(1.5, { y: 12.2, cotes: 10, etages: 6, couleur: K.rouge }); } });

DEF('tremplin', { couleurs: [K.jaune, K.rouge, K.bois], duree: 1,
  parties: { fanion: part((f) => { f.cylindre(.15, .15, 3.4, { cotes: 4, couleur: K.nuit }); f.groupe({ y: 3, x: .1, ech: .8 }, () => D.drapeau(f, '$2')); }, [{ x: 7.4, y: 4.8, z: 3.9 }, { x: 7.4, y: 4.8, z: -3.9 }]) }, vit: true,
  anime: (e, t) => ({ fanion: [{ ry: sin(t * 2.6) * .2 }, { ry: sin(t * 2.6 + 1) * .2 }] }),
  fabrique(f) { for (const z of [-3.6, 3.6]) { f.prisme([[-8, 0], [8, 0], [8, 6], [5, 3.4], [1, 1.4], [-3, .5]], .8, { z, couleur: '$1' }); for (let i = 0; i < 4; i++) f.boite(1.4, .45, .85, { x: -4 + i * 3.4, y: .25 + i * i * .34, z: z * 1.01, rz: .1 + i * .17, centre: true, couleur: '$2', trait: false }); }
    for (const [x, y] of [[-2, .2], [3, 1.8], [7, 4.8]]) f.boite(1.4, .5, 7.2, { x, y, couleur: '$3' }); f.boite(.8, 5.4, 6.4, { x: 7.4, couleur: '$3' }); } });

DEF('pont-levis', { couleurs: [K.teal, K.bois, K.rouge], montee: 2.2, tenue: 6, son: 'chaine',
  parties: { tablier: part((f) => { f.boite(12, .7, 6.4, { x: 6, y: -.8, couleur: '$2' }); for (let i = 1; i < 6; i++) f.boite(.18, .1, 6.4, { x: i * 2, y: -.12, couleur: K.brun, trait: false, menu: true }); for (const z of [-3.1, 3.1]) f.boite(12, .5, .4, { x: 6, y: -.1, z, couleur: '$3' }); }, [{ x: -6 }]),
    chaine: part((f) => f.boite(1, .2, .2, { x: .5, y: -.1, couleur: K.nuit, trait: false }), [{ x: -6.6, y: 12.6, z: -3.1 }, { x: -6.6, y: 12.6, z: 3.1 }]),
    roue: part((f) => { f.tore(1.8, .35, { axe: 'z', cotes: 12, tube: 4, couleur: K.or }); for (let i = 0; i < 3; i++) f.boite(.3, 3.4, .25, { centre: true, rz: i * PI / 3, couleur: K.or, trait: false }); }, [{ x: -7.6, y: 6, z: 4.6 }]) },
  anime: (e) => { const a = D.lisse(e.a) * 1.2, dx = -6 + 11.2 * cos(a) + 6.6, dy = 11.2 * sin(a) - 12.6, c = { rz: Math.atan2(dy, dx), ech: [Math.hypot(dx, dy), 1, 1] }; return { tablier: { rz: a }, chaine: [c, c], roue: { rz: e.a * 9 } }; },
  fabrique(f) { for (const z of [-3.9, 3.9]) { f.boite(2, 13, 1.2, { x: -7.6, z, couleur: '$1' }); f.boite(2.6, .8, 1.8, { x: -7.6, y: 13, z, couleur: '$3' }); f.sphere(.65, { x: -7.6, y: 14.4, z, cotes: 8, etages: 5, couleur: K.vitre, lueur: .9 }); f.boite(2.4, 3.4, 1.4, { x: 7.8, y: -4, z, couleur: K.pierre }); }
    f.boite(1.6, 1.2, 9, { x: -7.6, y: 11.4, couleur: '$1' }); f.boite(3, 5, 8, { x: -7.8, y: -5.8, couleur: K.pierre }); } });

DEF('ascenseur', { couleurs: [K.rouge, K.jaune, K.ardoise], montee: 3, son: 'treuil',
  parties: { cabine: part((f) => { f.boite(14, .7, 6.4, { y: -.8, couleur: '$2' }); for (const z of [-3.05, 3.05]) { for (const x of [-6.6, 0, 6.6]) f.boite(.3, 2.4, .3, { x, y: -.1, z, couleur: '$1' }); f.boite(14, .35, .3, { y: 2.3, z, couleur: '$1' }); } f.boite(14, .5, .5, { y: 7.6, couleur: '$1' }); for (const x of [-6.6, 6.6]) for (const z of [-3, 3]) f.barre([x, 2.4, z], [x * .2, 7.8, 0], .1, { couleur: K.nuit, cotes: 4, trait: false }); }),
    poulie: part((f) => { f.cylindre(2.2, 2.2, .8, { axe: 'z', cotes: 12, couleur: '$2' }); f.boite(3.4, .5, .9, { centre: true, couleur: '$3' }); f.boite(.5, 3.4, .9, { centre: true, couleur: '$3', trait: false }); }, [{ y: 40 }]),
    cable: part((f) => f.boite(.18, 30, .18, { y: -30, couleur: K.nuit, trait: false }), [{ y: 40 }]) },
  anime: (e) => { const y = D.lisse(e.a) * 24; return { cabine: { y }, poulie: { rz: -e.a * 14 }, cable: { ech: [1, (32 - y) / 30, 1] } }; },
  fabrique(f) { for (const x of [-8, 8]) for (const z of [-4.3, 4.3]) f.boite(.9, 40, .9, { x, z, couleur: '$1' });
    for (const z of [-4.3, 4.3]) { f.boite(17, .9, .9, { y: 39.2, z, couleur: '$1' }); for (const x of [-8, 8]) { f.barre([x, 1, z], [x, 13, -z], .22, { couleur: '$3', cotes: 4 }); f.barre([x, 26, -z], [x, 38, z], .22, { couleur: '$3', cotes: 4 }); } }
    f.boite(.9, .9, 8.6, { y: 39.2, couleur: '$3' }); for (const x of [-8, 8]) f.boite(1.6, .6, 9.6, { x, couleur: K.brun }); f.toit(8, 2.6, 8, { y: 41.6, couleur: '$2', debord: .6 }); f.sphere(.7, { y: 45, cotes: 8, etages: 5, couleur: K.vitre, lueur: .9 }); } });

DEF('croix', { couleurs: [K.bois, K.jaune, K.nuit],
  fabrique(f) { f.boite(9.6, .25, 9.6, { couleur: K.gris }); for (const x of [-3.4, 3.4]) for (const z of [-3.4, 3.4]) f.boite(2.6, .35, 2.6, { x, z, y: .2, couleur: '$1' });
    for (const s of [-1, 1]) { f.cylindre(.2, .2, 4, { x: s * 4.3, z: s * 4.3, cotes: 5, couleur: '$3' }); f.prisme([[-1.3, 0], [0, -1.3], [1.3, 0], [0, 1.3]], .3, { x: s * 4.3, y: 4.8, z: s * 4.3, ry: PI / 4, couleur: '$2' }); } } });

DEF('frein', { couleurs: [K.rouge, K.jaune, K.nuit], montee: .15, tenue: .5, son: 'crissement',
  parties: { machoire: part((f) => { f.boite(12, .9, .5, { couleur: '$1' }); for (let i = 0; i < 4; i++) f.boite(1, .95, .55, { x: -4.5 + i * 3, couleur: '$2', trait: false }); }, [{ z: -2.3, y: .5 }, { z: 2.3, y: .5 }]) },
  anime: (e) => ({ machoire: [{ z: e.a * .5 }, { z: -e.a * .5 }] }),
  fabrique(f) { for (const x of [-6, 0, 6]) f.boite(1.2, .4, 6.6, { x, couleur: '$3' }); f.cylindre(.2, .2, 3, { x: 6.6, z: 3.4, cotes: 5, couleur: '$3' });
    /* un escargot en écriteau */
    f.boite(2.6, 2, .3, { x: 6.6, y: 3, z: 3.4, couleur: K.blanc }); f.cylindre(.6, .6, .15, { x: 6.9, y: 4.1, z: 3.6, axe: 'z', cotes: 10, couleur: K.brique, trait: false }); f.boite(1.8, .3, .15, { x: 6.5, y: 3.3, z: 3.6, couleur: K.brun, trait: false }); } });

DEF('elan', { couleurs: [K.jaune, K.rouge, K.nuit], duree: .8, son: 'zou',
  parties: { fleche: part((f) => f.prisme([[-1.1, -1.1], [.3, 0], [-1.1, 1.1], [-.2, 1.1], [1.2, 0], [-.2, -1.1]], .18, { axe: 'y', couleur: '$1', lueur: .9 }), [{ x: -3.6, y: .45 }, { x: 0, y: .45 }, { x: 3.6, y: .45 }]) },
  vit: true, anime: (e, t) => ({ fleche: [0, 1, 2].map((i) => ({ x: e.d < .8 ? sin(PI * e.d / .8) * 2 : 0, ech: 1 + .12 * sin(t * 2 - i * 1.3) })) }),
  fabrique(f) { f.boite(13.6, .4, 5.8, { couleur: '$3' }); for (const z of [-2.8, 2.8]) { f.boite(13.6, .9, .5, { z, couleur: '$2' }); for (const x of [-5, 0, 5]) f.sphere(.35, { x, y: 1.1, z, cotes: 6, etages: 4, couleur: K.vitre, lueur: .8, menu: true }); } } });

/* ═════════ GARES ET BÂTIMENTS ═════════ */
DEF('halte', { ancrages: { habitants: [{ x: 2, y: 1.5, z: 0.6, h: 4, qui: 'alpiniste' }], affiches: [{ x: -4, y: 2.2, z: -3, ry: 0, l: 2.1, h: 3.5 }] }, couleurs: [K.bois, K.sapin, K.creme], duree: 2,
  parties: { lanterne: part((f) => { f.boite(.1, .7, .1, { y: -.7, couleur: K.nuit, trait: false }); f.boite(.9, 1.1, .9, { y: -1.8, couleur: K.vitre, lueur: .95 }); f.cylindre(.8, .1, .45, { y: -.7, cotes: 4, couleur: K.nuit }); }, [{ x: 4.6, y: 6.6, z: 2.6 }]) },
  anime: (e, t) => ({ lanterne: { rz: secousse(e.d, 6, 1) * .6 + sin(t * 1.3) * .04 } }), vit: true,
  fabrique(f) { f.boite(13.6, 1.2, 7.4, { couleur: K.brun }); f.boite(14, .3, 7.8, { y: 1.2, couleur: '$1' }); for (let i = 0; i < 13; i++) f.boite(1, 5.2, .35, { x: -6 + i, y: 1.5, z: -3.3, couleur: i % 2 ? '$1' : '$1*0.88' });
    for (const x of [-6.3, 6.3]) { f.boite(.6, 5.2, .6, { x, y: 1.5, z: 2.4, couleur: '$3' }); f.boite(.4, 5.2, 3, { x, y: 1.5, z: -1.8, couleur: '$1*0.88' }); }
    f.prisme([[-4.6, 6.6], [3.8, 7.8], [3.8, 8.4], [-4.6, 7.2]], 15, { axe: 'x', couleur: '$2' });
    f.boite(6, .4, 1.6, { x: -1.5, y: 2.9, z: -2.3, couleur: '$3' }); for (const x of [-4, 1]) f.boite(.4, 1.4, 1.2, { x, y: 1.5, z: -2.3, couleur: K.nuit, menu: true });
    f.boite(1.8, 1.5, 1.2, { x: -1, y: 3.3, z: -2.3, couleur: K.rouge }); f.tore(.45, .12, { x: -1, y: 4.9, z: -2.3, axe: 'z', cotes: 8, tube: 4, couleur: K.nuit, menu: true }); fen(f, 4.2, 3.4, -3.1, 1.6, 2.2, {}); } });

DEF('grande-gare', { ancrages: { habitants: [{ x: -9, y: 0.8, z: 6, h: 4, qui: 'controleuse' }, { x: 9, y: 0.8, z: 6, h: 4, qui: 'explorateur' }, { x: 3.4, y: 0.8, z: 6.4, h: 4, qui: 'souris-diplomate' }], affiches: [{ x: -3.9, y: 3.2, z: 5.5, ry: 0, l: 1.8, h: 3 }, { x: 3.9, y: 3.2, z: 5.5, ry: 0, l: 1.8, h: 3 }] }, couleurs: ['#f3d9a4', K.brique, K.teal], vit: true, montee: .5, duree: 4, son: 'horloge',
  parties: Object.assign(D.aiguilles(0, 17, 4.6, 2.6), { cloche: part((f) => f.tour([[.8, -1.1], [.55, -.8], [.4, -.2], [.1, 0]], { cotes: 8, couleur: K.or, brille: .8 }), [{ y: 21.4, z: 3 }]) }),
  anime: (e, t) => Object.assign(D.animeHeure(t), { cloche: { rz: e.d < 4 ? sin(e.d * 7) * .6 * (1 - e.d / 4) : 0 } }),
  fabrique(f) { f.boite(36, .8, 14, { couleur: K.pierre });
    for (const s of [-1, 1]) { f.boite(12.6, 9, 11, { x: s * 11.4, y: .8, z: -1, couleur: '$1' }); f.toit(12.6, 3.8, 11, { x: s * 11.4, y: 9.8, z: -1, couleur: '$2', pignon: '$1', debord: .6, epaisseur: .6 });
      for (let i = 0; i < 3; i++) { fen(f, s * (7.6 + i * 3.8), 1.8, 4.5, 2, 3.4, {}); fen(f, s * (7.6 + i * 3.8), 6.4, 4.5, 1.6, 2, { fleurs: i === 1 ? K.rose : null }); } chem(f, s * 14, 11.8, -2, 3); }
    f.boite(10.4, 14.4, 12.4, { y: .8, z: -1, couleur: '$1' }); f.boite(11.2, .8, 13.2, { y: 15.2, z: -1, couleur: K.blanc });
    f.boite(8, 3.4, 8, { y: 16, z: -1, l2: 7, p2: 7, couleur: '$1' }); f.boite(8, 5, 8, { y: 19.4, z: -1, l2: .4, p2: .4, couleur: '$3' }); f.sphere(.6, { y: 24.8, z: -1, cotes: 6, etages: 4, couleur: K.or, brille: .8 });
    /* grande arche d'entrée */
    f.cylindre(3.4, 3.4, .5, { y: 7, z: 5.3, axe: 'z', cotes: 14, arc: [PI / 2, PI * 1.5], couleur: K.blanc }); f.boite(6.8, 6.2, .4, { y: .8, z: 5.2, couleur: K.blanc, trait: false }); f.cylindre(2.8, 2.8, .2, { y: 7, z: 5.65, axe: 'z', cotes: 14, arc: [PI / 2, PI * 1.5], couleur: K.vitre, lueur: .85, trait: false }); porte(f, -1.4, 5.5, 2.4, 5.6, '$3'); porte(f, 1.4, 5.5, 2.4, 5.6, '$3');
    cadran(f, 0, 13, 5.3, 2.2); f.boite(.2, 1.4, .1, { y: 13, z: 5.65, couleur: K.nuit, trait: false }); f.boite(1.1, .25, .1, { x: .5, y: 12.9, z: 5.65, couleur: K.rouge, trait: false });
    cadran(f, 0, 17, 4.3, 2.4); f.boite(3, .4, 3, { y: 21.4, z: 3, couleur: K.blanc, menu: true });
    for (const s of [-1, 1]) f.boite(12.6, .7, .7, { x: s * 11.4, y: 5.4, z: 4.6, couleur: K.blanc, menu: true }); } });

DEF('marquise', { ancrages: { affiches: [{ x: -9, y: 2.4, z: -4.4, ry: 0, l: 2.7, h: 4.5 }, { x: 0, y: 2.4, z: -4.4, ry: 0, l: 2.7, h: 4.5 }, { x: 9, y: 2.4, z: -4.4, ry: 0, l: 2.7, h: 4.5 }] }, couleurs: [K.teal, K.ciel, K.creme],
  fabrique(f) { for (const x of [-13.5, -4.5, 4.5, 13.5]) { f.cylindre(.3, .4, 8, { x, z: -4, cotes: 6, couleur: '$1' }); f.tube([[x, 6, -4], [x, 8, -3], [x, 8.6, -1]], .2, { couleur: '$1', cotes: 4 }); f.boite(.35, .35, 9, { x, y: 9, z: -.2, rx: -.1, centre: true, couleur: '$1' }); }
    for (const [z, y] of [[-3, 9.6], [2, 9.1]]) for (let i = 0; i < 6; i++) f.boite(4.7, .25, 4.6, { x: -12.5 + i * 5, y, z, rx: -.1, centre: true, couleur: i % 2 ? '$2' : '$2*1.3', brille: .9 });
    for (let i = 0; i < 20; i++) f.prisme([[-.75, 0], [0, -.9], [.75, 0]], .2, { x: -14.25 + i * 1.5, y: 8.8, z: 4.4, couleur: '$3', menu: true });
    f.boite(30, .5, .5, { y: 8.7, z: 4.4, couleur: '$1' }); f.boite(30, .5, .5, { y: 10, z: -4.4, couleur: '$1' }); } });

DEF('maison', { ancrages: { habitants: [{ x: -2.4, y: 0.5, z: 3, h: 4, qui: 'sculptrice' }, { x: 2.4, y: 2.3, z: 4.7, h: 2.6, qui: 'lectrice', fenetre: true }] }, peuple: (e, t) => { const a = D.lisse(e.a); return [{ z: a * 2.6, vu: a > .05, rz: a > .9 ? sin(t * 8) * .12 : 0 }, { vu: e.a > .3 }]; }, couleurs: ['#f7d879', K.brique, K.teal], duree: 5, montee: .6, tenue: 3, son: 'porte',
  parties: { porte: part((f) => { f.boite(2.4, 4.6, .3, { x: 1.2, couleur: '$3' }); f.sphere(.2, { x: 1.9, y: 2.3, z: .25, cotes: 6, etages: 4, couleur: K.or, menu: true }); }, [{ x: -3.6, y: .5, z: 4.68 }]),
    },
  anime: (e, t) => { const a = D.lisse(e.a); return { porte: { ry: -a * 1.7 },  }; },
  fabrique(f) { corps(f, 11.4, 7.6, 9, { face: true, th: 4.4 }); f.boite(2.9, 4.9, .2, { x: -2.4, y: .5, z: 4.45, couleur: K.blanc, trait: false }); f.boite(2.4, 4.6, .1, { x: -2.4, y: .5, z: 4.52, couleur: K.nuit, trait: false }); f.boite(3.2, .5, 1.4, { x: -2.4, z: 5, couleur: K.pierre });
    fen(f, 2.4, 2.2, 4.5, 2.8, 2.8, { fleurs: K.rose, volets: '$3' }); fen(f, 0, 7.4, 4.55, 1.8, 1.8, {}); fen(f, -5.7, 2.4, -.5, 2.6, 2.6, { ry: -PI / 2 }); fen(f, 5.7, 2.4, -.5, 2.6, 2.6, { ry: PI / 2, volets: '$3' }); chem(f, 3, 9, -2, 3.4); } });

DEF('chalet', { ancrages: { habitants: [{ x: -4.4, y: 5.9, z: 5.6, h: 3.4, qui: 'fermiere-oie' }] }, couleurs: ['#d99a55', K.rouge, K.sapin], duree: 3, vit: true, son: 'tapis',
  parties: { tapis: part((f) => { f.boite(2.6, 2.4, .18, { y: -2.4, couleur: K.bleu, souple: .5 }); f.boite(2.6, .4, .2, { y: -1.8, couleur: K.jaune, trait: false }); }, [{ x: 2.6, y: 8.2, z: 7 }]),
    fume: part((f) => f.sphere(.8, { cotes: 7, etages: 4, couleur: K.blanc, trait: false }), [{ x: -4, y: 15, z: -1.5 }, { x: -4, y: 15, z: -1.5 }, { x: -4, y: 15, z: -1.5 }]) },
  anime: (e, t) => ({ tapis: { rz: e.d < 3 ? sin(t * 13) * .35 : sin(t * 1.4) * .03 }, fume: [0, 1, 2].map((i) => { const k = (t * .25 + i / 3) % 1; return { y: k * 5, x: k * k * 2, ech: .25 + sin(PI * k) * 1.1 }; }) }),
  fabrique(f) { f.boite(13, 4.4, 10, { z: -1, couleur: K.blanc }); f.boite(13.3, 5, 10.3, { y: 4.4, z: -1, couleur: '$1' }); for (let i = 1; i < 4; i++) f.boite(13.45, .15, 10.45, { y: 4.4 + i * 1.25, z: -1, couleur: '$1*0.7', trait: false, menu: true });
    f.toit(12, 4.2, 13.4, { y: 9.4, z: -.6, ry: PI / 2, couleur: '$2', pignon: '$1', debord: 1.3, epaisseur: .7 });
    f.boite(13.6, .4, 2.6, { y: 5.6, z: 5.2, couleur: '$1*0.75' }); f.boite(13.6, .35, .35, { y: 8.1, z: 6.4, couleur: '$3' }); for (let i = 0; i < 12; i++) f.boite(.45, 2.2, .25, { x: -6.3 + i * 1.15, y: 5.9, z: 6.4, couleur: '$3', menu: i % 2 === 1 });
    porte(f, -2.5, 4, 2.4, 3.8, '$3'); fen(f, 3, 1.4, 4, 2.6, 2.2, { volets: '$3' }); fen(f, -3.4, 6.4, 4.15, 2.4, 2.4, { fleurs: K.rouge }); fen(f, 2.2, 6.4, 4.15, 2.4, 2.4, {}); fen(f, 0, 10.2, 5.45, 1.6, 1.6, {}); chem(f, -4, 11, -1.5, 3.4, K.pierre); } });

DEF('immeuble', { ancrages: { habitants: [{ x: -2.8, y: 4.8, z: 4.5, h: 2, qui: 'lectrice', fenetre: true }, { x: 2.8, y: 12, z: 4.5, h: 2, qui: 'ramoneur', fenetre: true }] }, couleurs: [K.rose, K.ardoise, K.creme],
  fabrique(f) { f.boite(10, 3.8, 9, { couleur: '$3' }); f.boite(9.4, 11.4, 8.6, { y: 3.8, couleur: '$1' }); f.boite(10, .5, 9.2, { y: 15.2, couleur: '$3' }); f.boite(9.4, 2.4, 8.6, { y: 15.7, l2: 6.4, p2: 5.6, couleur: '$2' });
    porte(f, -2.6, 4.5, 2, 3, K.sapin); fen(f, 1.6, .8, 4.5, 4, 2.2, {}); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) fen(f, -2.8 + i * 2.8, 4.8 + j * 3.6, 4.3, 1.5, 2.2, { croix: false, lueur: .5 + ((i * 2 + j) % 5) * .09, fleurs: (i + j) % 4 === 1 ? K.jaune : null });
    for (let j = 0; j < 3; j++) for (const s of [-1, 1]) fen(f, s * 4.7, 4.8 + j * 3.6, 0, 1.6, 2.2, { ry: s * PI / 2, croix: false, lueur: .6 + j * .12 }); fen(f, 0, 16.1, 3.5, 1.8, 1.4, {}); chem(f, 2.4, 17, -1.5, 2); } });

DEF('boulangerie', { ancrages: { habitants: [{ x: 3.6, y: 0, z: 5.6, h: 4, qui: 'boulangere' }, { x: -3, y: 0, z: 6.6, h: 4, qui: 'ecoliere' }] }, couleurs: ['#f4a259', K.rouge, K.creme], duree: 4, montee: .5, son: 'clochette',
  parties: { pain: part((f) => { f.sphere(1, { ex: 1.7, ey: .7, ez: .8, cotes: 8, etages: 5, couleur: '#e0a24e' }); for (const x of [-.7, .1, .9]) f.boite(.2, .15, 1, { x, y: .62, ry: .5, couleur: K.creme, trait: false }); }, [{ x: -3, y: 3, z: 4.6 }]),
    bretzel: part((f) => { f.boite(.1, .9, .1, { y: -.9, couleur: K.nuit, trait: false }); f.tore(1, .28, { y: -1.9, axe: 'z', cotes: 12, tube: 5, couleur: '#d58d3c' }); f.barre([-.6, -2.6, 0], [.5, -1.3, 0], .24, { couleur: '#d58d3c' }); f.barre([.6, -2.6, 0], [-.5, -1.3, 0], .24, { couleur: '#d58d3c' }); }, [{ x: 7, y: 7.6, z: 4.4 }]) },
  anime: (e, t) => ({ pain: { y: D.bosse(e.d, 1.2) * 1.6, z: e.a * 1.4, ech: 1 + D.bosse(e.d, 1.2) * .25 }, bretzel: { rz: secousse(e.d, 8, 1.2) * .5 } }),
  fabrique(f) { corps(f, 13, 7.4, 8.6, { th: 3.6 }); enseigne(f, 0, 5.7, 4.5, 11, 1.6, '$3'); f.sphere(.8, { y: 6.5, z: 4.9, ex: 1.6, ey: .65, ez: .5, cotes: 8, etages: 4, couleur: '#d58d3c', menu: true });
    f.boite(6, 3.2, .3, { x: -2.6, y: 1.9, z: 4.35, couleur: K.blanc, trait: false }); f.boite(5.4, 2.7, .1, { x: -2.6, y: 2.15, z: 4.52, couleur: K.vitre, lueur: .9, trait: false }); f.boite(6.4, .5, 1.6, { x: -2.6, y: 1.5, z: 4.9, couleur: K.brun });
    for (const x of [-4.4, -1.4]) f.sphere(.7, { x, y: 2.4, z: 4.8, ex: 1.2, ey: .7, cotes: 7, etages: 4, couleur: '#d58d3c', menu: true });
    for (let i = 0; i < 8; i++) f.prisme([[0, 0], [2.2, -1], [2.2, -1.5], [0, -.5]], 1.45, { axe: 'x', x: -5.1 + i * 1.45, y: 5.3, z: 4.4, couleur: i % 2 ? '$3' : '$2', menu: false, trait: i % 2 === 0 });
    porte(f, 3.6, 4.35, 2.4, 4.4, '$2'); f.boite(.25, .25, 1, { x: 7, y: 7.6, z: 4, couleur: K.nuit, menu: true }); f.boite(1.4, .25, .25, { x: 6.6, y: 7.6, z: 3.7, couleur: K.nuit, menu: true }); chem(f, -4, 8.6, -1.5, 3, K.brique); } });

DEF('cafe', { ancrages: { habitants: [{ x: -5.4, y: 0.5, z: 3.6, h: 3.8, qui: 'peintre' }, { x: 5.8, y: 0.5, z: 3.6, h: 3.8, qui: 'lectrice' }, { x: 0.2, y: 0.5, z: 1.2, h: 3.8, qui: 'cuisinier' }] }, peuple: (e, t) => [0, 1, 2].map((i) => ({ y: e.d < 2 ? abs(sin(t * 11 + i)) * .5 : 0, rz: e.d < 2 ? sin(t * 9 + i * 2) * .15 : 0 })), couleurs: [K.teal, K.rouge, K.creme], duree: 2, son: 'rires',
  
  fabrique(f) { f.boite(18, .5, 12, { couleur: K.pierre }); f.groupe({ z: -3 }, () => { f.boite(16, 7.6, 5.4, { y: .5, couleur: '$1' }); f.boite(17, .8, 6.4, { y: 8.1, couleur: '$3' }); for (const x of [-5, 0, 5]) fen(f, x, x ? 2 : .5, 2.7, x ? 3.4 : 2.6, x ? 3.6 : 5, {}); for (let i = 0; i < 10; i++) f.prisme([[0, 0], [2.6, -1.2], [2.6, -1.7], [0, -.5]], 1.6, { axe: 'x', x: -7.2 + i * 1.6, y: 7.4, z: 2.7, couleur: i % 2 ? '$3' : '$2', trait: i % 2 === 0 }); enseigne(f, 0, 9, 1.8, 7, 2, '$2'); f.tore(.5, .2, { x: 1.2, y: 10, z: 2.1, axe: 'z', cotes: 8, tube: 4, couleur: K.blanc, menu: true }); f.cylindre(.7, .9, 1.3, { x: 0, y: 9.4, z: 2.2, cotes: 8, couleur: K.blanc }); });
    for (const x of [-3.4, 3.8]) { f.cylindre(.25, .5, 2, { x, y: .5, z: 3.6, cotes: 6, couleur: K.nuit }); f.cylindre(1.5, 1.5, .25, { x, y: 2.5, z: 3.6, cotes: 10, couleur: '$3' }); f.cylindre(.35, .4, .7, { x: x + .4, y: 2.75, z: 3.6, cotes: 6, couleur: K.blanc, menu: true }); }
    f.cylindre(.15, .15, 6, { x: .2, y: .5, z: 3.6, cotes: 4, couleur: K.brun }); f.cylindre(3.6, .2, 1.6, { x: .2, y: 6, z: 3.6, cotes: 8, couleur: '$2' }); } });

DEF('mairie', { ancrages: { habitants: [{ x: 0, y: 8, z: 6.4, h: 3.6, qui: 'magicien' }] }, peuple: (e) => [{ vu: e.d < 6, rz: e.d < 3 ? sin(e.d * 7) * .12 : 0, y: e.d < 3 ? abs(sin(e.d * 6)) * .35 : 0 }], couleurs: ['#f6e3b4', K.bleu, K.rouge], vit: true, duree: 3, son: 'discours',
  parties: { drapeau: part((f) => D.drapeau(f, '$3'), [{ x: .2, y: 17.2, z: 1 }]), },
  anime: (e, t) => ({ drapeau: { ry: sin(t * 2.4) * .3, rz: sin(t * 3.7) * .05 } }),
  fabrique(f) { f.boite(18, 1, 13, { couleur: K.pierre }); for (let i = 0; i < 2; i++) f.boite(7 - i, .5, 2, { y: 1 + i * .5, z: 6 - i * .8, couleur: K.blanc });
    corps(f, 16, 11, 9, { th: 3.6, toit: '$2' }); f.boite(16.6, .7, 9.6, { y: 10.6, couleur: K.blanc });
    for (const x of [-2.8, 2.8]) f.cylindre(.5, .55, 5.6, { x, y: 1, z: 5.6, cotes: 8, couleur: K.blanc }); f.boite(7.4, .9, 3.4, { y: 6.6, z: 5.6, couleur: K.blanc }); f.boite(7, 1.1, .3, { y: 7.5, z: 7, couleur: K.blanc });
    porte(f, 0, 4.55, 2.8, 5, K.sapin); for (const x of [-6, 6]) { fen(f, x, 2.4, 4.5, 2.2, 3, {}); fen(f, x, 7, 4.5, 2.2, 2.6, { fleurs: K.rouge }); } fen(f, 0, 7.6, 4.55, 2.4, 2.6, {});
    f.prisme([[-4.4, 11], [4.4, 11], [0, 14.4]], 1, { z: 4.6, couleur: '$1' }); cadran(f, 0, 12.1, 5.2, 1.1); f.cylindre(.14, .14, 6, { y: 12.4, z: 1, cotes: 4, couleur: K.nuit }); f.sphere(.3, { y: 18.5, z: 1, cotes: 6, etages: 4, couleur: K.or, menu: true }); } });

DEF('clocher', { couleurs: ['#f0e2c6', K.brique, K.teal], vit: true, montee: .3, duree: 5, son: 'cloches',
  parties: Object.assign(D.aiguilles(0, 12.4, 4.1, 2), { cloche: part((f) => { f.tour([[1.7, -2.4], [1.25, -1.9], [.95, -.6], [.35, 0]], { cotes: 10, couleur: K.or, brille: .8 }); f.sphere(.4, { y: -2.5, cotes: 6, etages: 4, couleur: K.nuit, menu: true }); }, [{ y: 18.4 }]),
    coq: part((f) => { f.prisme([[-1.1, .3], [-.2, .2], [.5, .5], [.8, 1.4], [1.2, 1.1], [1, .5], [.6, -.1], [-.3, -.2], [-1.3, 1]], .25, { couleur: K.or }); f.boite(.12, .6, .12, { y: -.6, couleur: K.nuit }); }, [{ y: 26.2 }]) }),
  anime: (e, t) => Object.assign(D.animeHeure(t), { cloche: { rx: e.d < 5 ? sin(e.d * 5) * .75 * (1 - e.d / 5) : 0 }, coq: { ry: sin(t * .23) * 1.6 + sin(t * .71) * .4 } }),
  fabrique(f) { f.boite(8.4, 1, 8.4, { couleur: K.pierre }); f.boite(7.6, 13.6, 7.6, { y: 1, couleur: '$1' }); f.boite(8.6, .7, 8.6, { y: 14.6, couleur: '$3' });
    for (const x of [-3, 3]) for (const z of [-3, 3]) f.boite(1.2, 4, 1.2, { x, y: 15.3, z, couleur: '$1' }); f.boite(8.4, .8, 8.4, { y: 19.3, couleur: '$3' }); f.boite(8.6, 5.4, 8.6, { y: 20.1, l2: .3, p2: .3, couleur: '$2' }); f.cylindre(.12, .12, 1, { y: 25.2, cotes: 4, couleur: K.nuit });
    cadran(f, 0, 12.4, 3.8, 2); porte(f, 0, 3.85, 2.4, 4.4, '$3'); f.cylindre(1.45, 1.45, .2, { y: 5.4, z: 3.9, axe: 'z', cotes: 10, arc: [PI / 2, PI * 1.5], couleur: K.blanc, trait: false }); fen(f, 0, 6.8, 3.8, 1.4, 2.4, {}); for (const s of [-1, 1]) fen(f, s * 3.8, 8, 0, 1.6, 2.8, { ry: s * PI / 2 }); } });

DEF('ecole', { ancrages: { habitants: [{ x: -6, y: 0.5, z: 4.6, h: 3, qui: 'ecoliere' }, { x: 0, y: 0.5, z: 4.6, h: 2.8, qui: 'jumeaux' }, { x: 6, y: 0.5, z: 4.6, h: 3, qui: 'ecoliere' }] }, peuple: (e, t) => [0, 1, 2].map((i) => (e.d < 6 ? { x: sin(t * 2.2 + i * 2) * 3.5, z: cos(t * 3.1 + i) * 1.2, y: abs(sin(t * 9 + i)) * .6 } : { y: abs(sin(t * 1.2 + i * 2)) * .12 })), couleurs: ['#f29e7a', K.sapin, K.jaune], duree: 6, vit: true, son: 'recre',
  
    fabrique(f) { f.boite(20, .5, 14, { couleur: K.pierre }); f.groupe({ z: -2.6 }, () => { corps(f, 18, 7.4, 7.6, { th: 3.4, toit: '$2' }); for (const x of [-7, -4, 4, 7]) fen(f, x, 2.2, 3.8, 2, 3.2, {}); porte(f, 0, 3.85, 2.8, 4.8, K.bleu); f.boite(4, 3.4, 3, { y: 7.4, z: 2, couleur: '$1' }); f.toit(3.6, 2, 4.4, { y: 10.8, z: 2, ry: PI / 2, couleur: '$2', pignon: '$1', debord: .4 }); cadran(f, 0, 9.2, 3.7, 1.3); });
    for (let i = 0; i < 17; i++) if (abs(i - 8) > 2) f.boite(.4, 1.6, .3, { x: -9.6 + i * 1.2, y: .5, z: 6.6, couleur: '$3', menu: i % 2 === 1 }); for (const s of [-1, 1]) f.boite(7, .3, .3, { x: s * 6.3, y: 1.6, z: 6.6, couleur: '$3' }); } });

DEF('usine', { ancrages: { affiches: [{ x: -5.2, y: 1.6, z: 2.6, ry: 0, l: 1.8, h: 3 }] }, couleurs: [K.brique, K.ardoise, K.jaune], vit: true, montee: .8, duree: 3, son: 'machines',
  parties: { fume: part((f) => f.sphere(1.3, { cotes: 7, etages: 4, couleur: K.blanc, trait: false }), [0, 1, 2].map(() => ({ x: -8.5, y: 18.6, z: -3 }))),
    engrenage: part((f) => D.engrenage(f, 2.6, .5, '$3'), [{ x: -2.5, y: 5.4, z: 5.4 }]),
    caisse: part((f) => { f.boite(2.6, 2.2, 2.6, { couleur: K.kraft }); f.sphere(.6, { y: 2.5, cotes: 7, etages: 4, couleur: '#d58d3c', menu: true }); }, [{ x: 3.4, y: 2.4, z: 5.6 }, { x: 8.4, y: 2.4, z: 5.6 }]) },
  anime: (e, t) => ({ fume: [0, 1, 2].map((i) => { const k = (t * .3 + i / 3) % 1; return { y: k * 7, x: k * k * 3, ech: .2 + sin(PI * k) * (1.1 + e.a * .5) }; }), engrenage: { rz: -t * (.3 + e.a * 2) }, caisse: [{ x: ((t * .8) % 5) * e.a }, { x: ((t * .8) % 5) * e.a, ech: 1 - e.a * D.lisse((t * .8) % 5 - 4) }] }),
  fabrique(f) { f.boite(24, .8, 16, { couleur: K.pierre }); f.boite(22, 8, 9.6, { y: .8, z: -2.4, couleur: '$1' });
    for (let i = 0; i < 3; i++) f.prisme([[-3.65, 0], [3.65, 0], [3.65, 3.6], [-3.65, .5]], 9.6, { x: -7.33 + i * 7.33, y: 8.8, z: -2.4, couleur: '$2' });
    for (let i = 0; i < 3; i++) f.boite(.25, 2.6, 8, { x: -3.6 + i * 7.33, y: 9.4, z: -2.4, couleur: K.vitre, lueur: .8, trait: false });
    f.cylindre(1.5, 1.2, 9, { x: -8.5, y: 8.8, z: -3, cotes: 10, couleur: '$1' }); f.tore(1.3, .35, { x: -8.5, y: 17.6, z: -3, cotes: 10, tube: 4, couleur: '$3' });
    for (const x of [-8, 3, 8]) fen(f, x, 3.2, 2.4, 3.2, 3, {}); porte(f, -2.5, 2.45, 3, 5, K.nuit);
    f.boite(14, .8, 3.2, { x: 5.4, y: 1.6, z: 5.6, couleur: K.nuit }); for (let i = 0; i < 6; i++) f.cylindre(.5, .5, 3.4, { x: -1 + i * 2.6, y: 1.5, z: 5.6, axe: 'z', cotes: 8, couleur: K.metal, menu: true });
    enseigne(f, 3, 7, 2.62, 8, 2, '$3'); f.cylindre(.9, .9, .3, { x: 3, y: 8, z: 3.08, axe: 'z', cotes: 10, couleur: '#d58d3c', trait: false }); } });

/* roue dentée à plat face +z */
D.engrenage = (f, r, ep, c) => { const P = [], n = 8; for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * PI * 2, k = (i % 4 < 2) ? r : r * .78; P.push([cos(a) * k, sin(a) * k]); } f.prisme(P, ep, { couleur: c }); f.cylindre(r * .25, r * .25, ep * 1.6, { axe: 'z', cotes: 6, couleur: K.nuit, trait: false }); };

DEF('scierie', { couleurs: ['#d99a55', K.rouge, K.metal], vit: true, montee: .6, duree: 4, son: 'scie',
  parties: { lame: part((f) => { const P = []; for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2, k = i % 2 ? 2.5 : 3.1; P.push([cos(a) * k, sin(a) * k]); } f.prisme(P, .3, { couleur: '$3', brille: .9 }); f.cylindre(.6, .6, .6, { axe: 'z', cotes: 8, couleur: K.nuit }); }, [{ x: 3, y: 4.6, z: 3.6 }]),
    tronc: part((f) => { f.cylindre(1.1, 1.1, 7, { axe: 'x', cotes: 9, couleur: K.brun }); for (const s of [-3.55, 3.55]) f.cylindre(.85, .85, .1, { x: s, axe: 'x', cotes: 9, couleur: '#f0c98a', trait: false }); }, [{ x: -4.6, y: 3.9, z: 3.6 }]) },
  anime: (e, t) => ({ lame: { rz: -t * (.4 + e.a * 10) }, tronc: { x: e.d < 4 ? D.lisse(e.d / 4) * 3 : 0 } }),
  fabrique(f) { f.boite(22, .6, 14, { couleur: K.paille }); for (const x of [-9, -1, 9]) for (const z of [-5.5, .5]) f.boite(.9, 7.6, .9, { x, y: .6, z, couleur: K.brun }); f.toit(21, 3.6, 8.4, { y: 8.2, z: -2.5, couleur: '$2', pignon: '$1', debord: .6 });
    f.boite(19, 6.6, .6, { y: .6, z: -6, couleur: '$1' }); f.boite(16, 1, 3.4, { x: -1, y: 1.8, z: 3.6, couleur: '$1' }); for (const x of [-8, 6]) f.boite(1, 1.8, 2.8, { x, y: .6, z: 3.6, couleur: K.brun });
    for (let j = 0; j < 4; j++) f.boite(7, .5, 2.6, { x: 6.5 + (j % 2) * .4, y: .6 + j * .6, z: -1.5, couleur: j % 2 ? '#f0c98a' : '#e2b472' });
    for (const [y, z] of [[1.5, -2.6], [3.3, -2]]) f.cylindre(.9, .9, 5, { x: -7.5, y, z, axe: 'x', cotes: 8, couleur: K.brun }); } });

DEF('mine', { couleurs: [K.brun, K.ardoise, K.jaune], vit: true, montee: 1.4, tenue: 1, son: 'treuil',
  parties: { roue: part((f) => { f.tore(2.6, .4, { axe: 'z', cotes: 12, tube: 4, couleur: '$3' }); for (let i = 0; i < 4; i++) f.boite(.3, 5, .3, { centre: true, rz: i * PI / 4, couleur: '$3', trait: false }); }, [{ x: -3, y: 17.4, z: 0 }]),
    benne: part((f) => { f.boite(2.6, 2.2, 2.6, { y: -2.2, l2: 3.4, p2: 3.4, couleur: K.gris }); for (const [x, z, c] of [[-.6, .3, K.ciel], [.7, -.2, K.rose], [0, .8, K.jaune]]) f.sphere(.8, { x, y: .1, z, cotes: 5, etages: 3, couleur: c, brille: .9 }); f.boite(.12, 3.4, .12, { y: .4, couleur: K.nuit, trait: false }); }, [{ x: -.5, y: 6, z: 0 }]) },
  anime: (e, t) => ({ roue: { rz: e.a * 7 + sin(t * .5) * .1 }, benne: { y: e.a * 7, rz: sin(t * 1.7) * .05 } }),
  fabrique(f) { f.boite(20, .6, 14, { couleur: K.gris }); f.sphere(5.6, { x: 5.6, y: .2, z: -2, demi: true, ey: 1.15, cotes: 10, etages: 3, bosses: .35, couleur: K.pierre });
    f.boite(4.4, 4.2, .5, { x: 5.4, y: .6, z: 3.3, couleur: K.nuit }); for (const s of [-2.4, 2.4]) f.boite(.7, 4.6, .9, { x: 5.4 + s, y: .6, z: 3.5, couleur: '$1' }); f.boite(6.4, .9, 1.1, { x: 5.4, y: 5, z: 3.5, couleur: '$1' });
    for (const z of [-2.2, 2.2]) { f.barre([-7, .5, z], [-3.6, 17.4, z * .5], .45, { couleur: '$1', cotes: 4 }); f.barre([1, .5, z], [-2.4, 17.4, z * .5], .45, { couleur: '$1', cotes: 4 }); f.barre([-5.4, 8, z * .77], [-.6, 8, z * .77], .28, { couleur: '$1', cotes: 4 }); }
    f.toit(5, 2.2, 5.4, { x: -3, y: 19.4, ry: PI / 2, couleur: '$2', debord: .4 }); f.cylindre(.25, .25, 3, { x: -3, y: 17.4, z: 0, axe: 'z', cotes: 6, couleur: K.nuit });
    f.sphere(.6, { x: 5.4, y: 6.6, z: 3.8, cotes: 7, etages: 4, couleur: K.vitre, lueur: 1 }); } });

DEF('silo', { couleurs: [K.metal, K.rouge, K.jaune], montee: .3, tenue: 2, son: 'grain',
  parties: { trappe: part((f) => f.boite(2.6, .35, 2.6, { x: 1.3, couleur: '$2' }), [{ x: -1.3, y: 7.4, z: 3.6 }]),
    grain: part((f) => { f.cylindre(.9, .7, 6.2, { y: -6.2, cotes: 7, couleur: '$3', trait: false }); for (let i = 0; i < 6; i++) f.sphere(.3, { x: sin(i * 2.4), y: -1 - i, z: cos(i * 2.4) * .8, cotes: 5, etages: 3, couleur: '$3*1.2', trait: false }); }, [{ y: 7.3, z: 3.6 }]) },
  anime: (e, t) => ({ trappe: { rz: -e.a * 1.5 }, grain: { vu: e.a > .3, ech: [.8 + sin(t * 9) * .08, min(1, e.a * 1.3), .8] } }),
  fabrique(f) { for (const x of [-3.4, 3.4]) for (const z of [-3.4, 1]) f.boite(.7, 10, .7, { x, z, couleur: K.nuit }); f.cylindre(4.4, 4.4, 10, { y: 10, z: -1.2, cotes: 12, couleur: '$1', brille: .5 }); for (const y of [12, 15, 18]) f.tore(4.45, .2, { y, z: -1.2, cotes: 12, tube: 3, couleur: '$2' }); f.cylindre(4.8, .6, 3, { y: 20, z: -1.2, cotes: 12, couleur: '$2' }); f.sphere(.7, { y: 23.2, z: -1.2, cotes: 6, etages: 4, couleur: '$3' });
    f.cylindre(1.2, 4.2, 2.6, { y: 7.4, z: -1.2, cotes: 12, couleur: '$1' }); f.tube([[0, 8.6, -1], [0, 8.8, 2], [0, 7.8, 3.6]], 1.1, { couleur: '$1' });
    for (const s of [-.7, .7]) f.boite(.18, 17, .18, { x: s, y: 2, z: 3.3 - (s ? .05 : 0), couleur: K.nuit, menu: true }); for (let i = 0; i < 9; i++) f.boite(1.4, .15, .15, { x: 0, y: 11 + i, z: 3.3, couleur: K.nuit, menu: true, trait: false }); } });

DEF('quai-fret', { ancrages: { habitants: [{ x: -4, y: 1.9, z: -4.4, h: 4, qui: 'mecanicien' }] }, couleurs: [K.bois, K.jaune, K.rouge], montee: 1.6, tenue: 1, son: 'grue',
  parties: { fleche: part((f) => { f.boite(8, .7, .7, { x: 3.4, couleur: '$2' }); f.boite(2, 1.4, 1.4, { x: -1.6, y: -.4, couleur: K.nuit }); f.boite(.12, 2.6, .12, { x: 6.8, y: -2.6, couleur: K.nuit, trait: false }); f.boite(2.2, 1.8, 2.2, { x: 6.8, y: -4.4, couleur: '$3' }); f.boite(2.3, .25, .3, { x: 6.8, y: -3.6, z: 1.05, couleur: K.creme, trait: false }); }, [{ x: -10, y: 9.6, z: -6 }]) },
  anime: (e) => ({ fleche: { ry: .5 - D.lisse(e.a) * 2.1 } }),
  fabrique(f) { f.boite(32, 1.6, 6.4, { z: -6, couleur: K.pierre }); f.boite(32.4, .3, 6.8, { y: 1.6, z: -6, couleur: '$1' }); f.cylindre(.6, .8, 8, { x: -10, y: 1.9, z: -6, cotes: 8, couleur: '$2' }); f.sphere(.6, { x: -10, y: 10.6, z: -6, cotes: 6, etages: 4, couleur: K.vitre, lueur: .9 });
    for (const [x, y, z, c, s] of [[2, 1.9, -6.4, K.kraft, 2.6], [5, 1.9, -5.8, K.teal, 2.2], [3.2, 4.5, -6.2, K.rouge, 1.8], [9, 1.9, -7, K.kraft, 2]]) { f.boite(s, s, s, { x, y, z, couleur: c }); f.boite(s + .1, .2, s + .1, { x, y: y + s * .45, z, couleur: K.creme, trait: false, menu: true }); }
    for (let i = 0; i < 3; i++) f.cylindre(.9, .9, 2.4, { x: 12 + i * 2, y: 1.9, z: -5 - (i % 2) * 2, cotes: 9, couleur: i % 2 ? '$3' : K.brun }); f.boite(3, .5, 3, { x: -3, y: 1.9, z: -5.8, couleur: K.brun }); } });

DEF('caserne', { couleurs: [K.rouge, K.blanc, K.ardoise], montee: 1, tenue: 4, son: 'pimpon',
  parties: { camion: part((f) => { f.boite(4.4, 2.6, 6, { y: .8, couleur: '$1' }); f.boite(4.4, 1.4, 2, { y: 3.4, z: 1.8, couleur: '$1' }); f.boite(3.6, .9, .15, { y: 3.6, z: 2.85, couleur: K.ciel, trait: false }); f.boite(1.2, .3, 6, { y: 4, z: -1.2, couleur: K.metal }); for (const x of [-2.2, 2.2]) for (const z of [-1.8, 1.8]) f.cylindre(.9, .9, .7, { x, y: .9, z, axe: 'x', cotes: 9, couleur: K.nuit }); f.sphere(.45, { y: 5.1, z: 2, cotes: 6, etages: 4, couleur: K.ciel, lueur: 1 }); }, [{ x: -3.4, y: .4, z: -1 }]) },
  anime: (e) => ({ camion: { z: D.lisse(e.a) * 7 } }),
  fabrique(f) { f.boite(18, .4, 14, { couleur: K.pierre }); for (const x of [-7.6, .8]) f.boite(1.4, 8, 10, { x, y: .4, z: -2, couleur: '$1' }); f.boite(7, 8, 1, { x: -3.4, y: .4, z: -6.5, couleur: K.nuit }); f.boite(9.8, 2, 10.4, { x: -3.4, y: 8.4, z: -2, couleur: '$2' }); f.toit(9.8, 2.6, 10.4, { x: -3.4, y: 10.4, z: -2, couleur: '$3', pignon: '$1', debord: .5 });
    f.boite(6.4, 14, 7, { x: 5.2, y: .4, z: -2.4, couleur: '$1' }); f.boite(7.2, .7, 7.8, { x: 5.2, y: 14.4, z: -2.4, couleur: '$2' }); f.toit(6.8, 2.6, 7.4, { x: 5.2, y: 15, z: -2.4, couleur: '$3', pignon: '$2' }); for (const y of [2.4, 6.4, 10.4]) fen(f, 5.2, y, 1.1, 2.4, 2.4, {});
    enseigne(f, -3.4, 8.8, 3.3, 5, 1.4, '$1'); f.sphere(.6, { x: -3.4, y: 13.2, z: -2, cotes: 7, etages: 4, couleur: K.jaune, lueur: .9 }); } });

DEF('atelier', { couleurs: [K.teal, K.ardoise, K.jaune], vit: true, montee: .6, duree: 4, son: 'marteau',
  parties: { marteau: part((f) => { f.boite(.4, 3.4, .4, { couleur: K.brun }); f.boite(1.8, 1, 1, { y: 2.9, couleur: K.metal }); }, [{ x: 6.6, y: 3, z: 5.4 }]), engrenage: part((f) => D.engrenage(f, 1.9, .4, '$3'), [{ x: 0, y: 11.4, z: 4.1 }]) },
  anime: (e, t) => ({ marteau: { rz: e.d < 4 ? abs(sin(t * 8)) * 1.3 - .2 : .3 }, engrenage: { rz: t * (.15 + e.a) } }),
  fabrique(f) { f.boite(20, .5, 14, { couleur: K.pierre }); corps(f, 16, 8, 9, { toit: '$2', th: 4.4, face: false }); f.groupe({ x: -3 }, () => { f.boite(8, 6, .3, { y: .5, z: 4.5, couleur: K.nuit }); f.boite(9, .6, .6, { y: 6.6, z: 4.6, couleur: '$3' }); });
    fen(f, 4.6, 2.6, 4.5, 3.4, 2.8, {}); f.boite(4, .5, 2, { x: 6, y: 2.4, z: 5.6, couleur: K.brun }); for (const x of [4.4, 7.6]) f.boite(.4, 2, 1.6, { x, y: .5, z: 5.6, couleur: K.brun, menu: true });
    for (let i = 0; i < 3; i++) f.cylindre(.7, .7, 1.4, { x: -8.6, y: .5 + 0, z: 3 - i * 1.8, cotes: 8, couleur: [K.rouge, K.bleu, K.jaune][i] }); chem(f, -5, 10, -2.5, 3); } });

DEF('chateau-eau', { couleurs: [K.teal, K.rouge, K.brun], montee: 1, tenue: 2, son: 'glouglou',
  parties: { bec: part((f) => { f.tube([[0, 0, 0], [0, -.2, 2.4], [0, -1.4, 4.2]], .55, { couleur: K.metal }); }, [{ y: 15, z: 3.6 }]),
    jet: part((f) => f.cylindre(.45, .32, 8, { y: -8, cotes: 6, couleur: K.eau, trait: false }), [{ y: 13.4, z: 7.8 }]) },
  anime: (e, t) => ({ bec: { rx: e.a * .35 }, jet: { vu: e.a > .6, ech: [1 + sin(t * 11) * .1, D.lisse((e.a - .6) * 2.5), 1] } }),
  fabrique(f) { for (const x of [-3.4, 3.4]) for (const z of [-3.4, 3.4]) { f.barre([x * 1.2, 0, z * 1.2], [x * .75, 13, z * .75], .42, { couleur: '$3', cotes: 4 }); }
    for (const s of [-1, 1]) { f.barre([-3.8, 3, s * 3.8], [3.2, 9, s * 3.2], .18, { couleur: '$3', cotes: 4 }); f.barre([s * 3.8, 3, 3.8], [s * 3.2, 9, -3.2], .18, { couleur: '$3', cotes: 4 }); }
    f.cylindre(4.4, 4.4, .6, { y: 12.8, cotes: 12, couleur: '$3' }); f.cylindre(4, 4.3, 7, { y: 13.4, cotes: 12, couleur: '$1' }); for (const y of [15, 18.6]) f.tore(4.25, .22, { y, cotes: 12, tube: 3, couleur: K.nuit }); f.cylindre(4.8, .3, 3.2, { y: 20.4, cotes: 12, couleur: '$2' }); f.sphere(.55, { y: 23.8, cotes: 6, etages: 4, couleur: K.or, brille: .8 });
    /* une goutte peinte */
    f.sphere(1, { y: 16.4, z: 4.05, ez: .25, cotes: 8, etages: 5, couleur: K.blanc, trait: false }); f.prisme([[-.85, 0], [.85, 0], [0, 1.9]], .3, { y: 16.8, z: 4.1, couleur: K.blanc, trait: false }); } });

DEF('cabine-aiguillage', { ancrages: { habitants: [{ x: -1.5, y: 9.4, z: 1.6, h: 3.8, qui: 'garde-barriere' }] }, peuple: (e, t) => [{ x: e.d < 1.5 ? 2.4 * D.bosse(e.d, 1.5) : sin(t * .4) * 1.4, rz: secousse(e.d, 9, 2) * .2 }], couleurs: ['#f7d879', K.sapin, K.brique], montee: .4, son: 'levier',
  parties: { levier: part((f) => { f.boite(.35, 3, .35, { couleur: K.nuit }); f.sphere(.5, { y: 3.2, cotes: 6, etages: 4, couleur: '$3' }); }, [0, 1, 2].map((i) => ({ x: 3.4 + i * 1.5, y: .8, z: 4.6 }))),
    },
  anime: (e, t) => ({ levier: [0, 1, 2].map((i) => ({ rx: ((e.n || 0) % 3 === i && e.a > .5 ? .55 : -.45) })) }), vit: true,
  fabrique(f) { f.boite(11, 9, 7.4, { x: -1.5, couleur: '$3' }); f.boite(14, .6, 8.6, { y: 8.8, z: .4, couleur: K.brun });
    for (const x of [-7, 4]) for (const z of [-3.4, 3.4]) f.boite(.6, 5.4, .6, { x, y: 9.4, z, couleur: '$2' }); f.boite(11.4, 5.4, .5, { x: -1.5, y: 9.4, z: -3.4, couleur: '$1' }); for (const x of [-7, 4]) f.boite(.5, 2, 6.8, { x, y: 9.4, couleur: '$1' }); f.boite(11.4, 2, .5, { x: -1.5, y: 9.4, z: 3.4, couleur: '$1' }); for (const x of [-3.4, .4]) f.boite(.3, 3.4, .3, { x, y: 11.4, z: 3.4, couleur: '$2' });
    fen(f, -1.5, 11.6, -3.1, 7, 2.4, {}); f.toit(12, 2.8, 8, { x: -1.5, y: 14.8, couleur: '$2', pignon: '$1', debord: .8 });
    porte(f, -4, 3.75, 2.4, 5, '$2'); fen(f, 0, 3, 3.7, 2.4, 2.4, {}); for (let i = 0; i < 9; i++) f.boite(2.2, .3, .9, { x: 6.8 - i * .16, y: .5 + i, z: -2.2, couleur: K.brun, menu: i % 2 === 1 }); f.boite(5, .8, 2, { x: 4.9, z: 4.6, couleur: K.nuit }); } });

DEF('phare', { couleurs: [K.rouge, K.blanc, K.nuit], vit: true, duree: 6,
  parties: { faisceau: part((f) => { for (const s of [1, -1]) f.cylindre(.5, 2.2, 9, { axe: 'x', x: s * 6, cotes: 8, couleur: '#fff2b8', lueur: 1, trait: false, ry: s > 0 ? 0 : PI }); }, [{ y: 26 }]), lampe: part((f) => f.sphere(1.5, { cotes: 8, etages: 5, couleur: K.vitre, lueur: 1 }), [{ y: 26 }]) },
  anime: (e, t) => ({ faisceau: { ry: t * .5, vu: (e.nuit || 0) > .4 || e.a > .5 }, lampe: { ry: t * .5, ech: 1 + .06 * sin(t * 1.5) } }),
  fabrique(f) { f.cylindre(4, 4, 1.4, { cotes: 12, couleur: K.pierre }); for (let i = 0; i < 5; i++) f.cylindre(3.4 - i * .28, 3.12 - i * .28, 4.3, { y: 1.4 + i * 4.3, cotes: 12, couleur: i % 2 ? '$2' : '$1', ouvert: true });
    f.cylindre(3, 3, .6, { y: 22.9, cotes: 12, couleur: '$3' }); f.tore(2.8, .12, { y: 24.6, cotes: 12, tube: 3, couleur: '$3', menu: true }); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; f.boite(.22, 4.6, .22, { x: cos(a) * 1.9, y: 23.5, z: sin(a) * 1.9, couleur: '$3' }); } f.cylindre(2.7, .2, 2.4, { y: 28.1, cotes: 12, couleur: '$1' }); porte(f, 0, 3.3, 1.8, 3.4, '$3'); fen(f, 0, 9.4, 2.8, 1, 1.6, {}); fen(f, 0, 16.4, 2.35, .9, 1.4, {}); } });

DEF('camping', { ancrages: { habitants: [{ x: -3.6, y: 0.3, z: 3.2, h: 3.6, qui: 'alpiniste' }, { x: 3.6, y: 0.3, z: 3.2, h: 3.6, qui: 'papillons' }] }, peuple: (e, t) => [0, 1].map((i) => ({ y: e.d < 4 ? abs(sin(t * 7 + i * 1.5)) * .7 : 0 })), couleurs: [K.jaune, K.teal, K.rose], vit: true, duree: 4, son: 'guitare',
  parties: { flamme: part((f) => { f.cylindre(.9, 0, 2.4, { cotes: 6, couleur: '#ff9a2e', lueur: 1, trait: false }); f.cylindre(.5, 0, 1.6, { z: .45, cotes: 5, couleur: '#ffe066', lueur: 1, trait: false }); }, [{ x: 0, y: .7, z: 3 }]),
    },
  anime: (e, t) => ({ flamme: { ech: [1 + sin(t * 5.3) * .1, 1 + sin(t * 4.1) * .18 + sin(t * 7.7) * .08, 1] } }),
  fabrique(f) { f.boite(20, .3, 14, { couleur: K.vert }); for (const [x, c, ry] of [[-5.6, '$1', .35], [5.8, '$2', -.45]]) f.groupe({ x, z: -3, ry }, () => { f.prisme([[-3.6, 0], [3.6, 0], [0, 6]], 6.4, { y: .3, couleur: c }); f.prisme([[-1.6, 0], [1.6, 0], [0, 3.6]], .2, { y: .3, z: 3.25, couleur: K.nuit, lueur: 0 }); f.sphere(.4, { y: 2, z: 3.4, cotes: 6, etages: 4, couleur: K.vitre, lueur: .9, menu: true }); });
    for (let i = 0; i < 3; i++) f.cylindre(.3, .3, 2.6, { y: .6, z: 3, ry: i * PI / 3, axe: 'x', cotes: 5, couleur: K.brun }); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; f.sphere(.42, { x: cos(a) * 1.7, y: .45, z: 3 + sin(a) * 1.7, cotes: 5, etages: 3, couleur: K.gris, menu: true }); } } });

/* ═════════ PONTS ET TUNNELS (y = 0 : hauteur de la voie) ═════════ */
const planches = (f, L, l, c, pas) => { const n = Math.round(L / pas); for (let i = 0; i < n; i++) f.boite(L / n * .84, .45, l, { x: -L / 2 + (i + .5) * L / n, y: -.95, couleur: i % 2 ? c : c + '*0.86' }); };
const gardeCorps = (f, L, z, h, c, n) => { for (let i = 0; i <= n; i++) f.boite(.4, h, .4, { x: -L / 2 + i * L / n, y: -.6, z, couleur: c, menu: i % 2 === 1 }); f.boite(L, .35, .3, { y: h - .8, z, couleur: c }); };

DEF('treteau', { couleurs: [K.bois, K.brun, K.rouge], duree: 1.5, son: 'bois',
  fabrique(f) { planches(f, 20, 7, '$1', 2); for (const z of [-2.2, 2.2]) f.boite(20.4, .6, .6, { y: -1.55, z, couleur: '$2' }); for (const z of [-3.4, 3.4]) gardeCorps(f, 19.4, z, 2.8, '$2', 6);
    for (const x of [-7, 0, 7]) { for (const s of [-1, 1]) f.barre([x, -1.4, s * 2.4], [x, -12, s * 4], .45, { couleur: '$2', cotes: 4 }); f.boite(.7, .5, 6.4, { x, y: -6.6, couleur: '$1' }); f.barre([x, -1.8, -2.5], [x, -10, 3.7], .22, { couleur: '$1', cotes: 4 }); f.barre([x, -1.8, 2.5], [x, -10, -3.7], .22, { couleur: '$1', cotes: 4 }); }
    for (const s of [-1, 1]) for (const z of [-3.6, 3.6]) { f.cylindre(.4, .4, .9, { x: s * 9.8, y: 2.3, z, cotes: 6, couleur: '$3', menu: true }); } } });

DEF('arche', { couleurs: [K.pierre, '#e6dccb', K.rose], son: 'echo',
  fabrique(f) { const P = [[-15, -.6], [15, -.6], [15, -13], [10.5, -13]]; for (let i = 0; i <= 10; i++) { const a = i / 10 * PI; P.push([cos(a) * 10.5, -13 + sin(a) * 10.6]); } P.push([-15, -13]); f.prisme(P, 7.4, { couleur: '$1' });
    for (let i = 0; i < 11; i++) { const a = (i + .5) / 11 * PI; for (const z of [-3.85, 3.85]) f.boite(2.3, 1.6, .4, { x: cos(a) * 11.2, y: -13 + sin(a) * 11.3, z, rz: a - PI / 2, centre: true, couleur: i % 2 ? '$2' : '$2*0.9', trait: i % 2 === 0 }); }
    for (const z of [-3.7, 3.7]) { f.boite(30, 1.8, .8, { y: -.6, z, couleur: '$1' }); f.boite(30.4, .45, 1.2, { y: 1.2, z, couleur: '$2' }); for (const x of [-14.4, 14.4]) { f.boite(1.6, 3, 1.6, { x, y: -.6, z, couleur: '$2' }); f.sphere(.7, { x, y: 3, z, cotes: 7, etages: 4, couleur: K.vitre, lueur: .9 }); } }
    for (const x of [-11, -12.6, 11.8]) f.sphere(.8, { x, y: -11, z: 3.8, ez: .4, cotes: 6, etages: 4, couleur: K.vert, menu: true, trait: false }); } });

DEF('regle', { couleurs: ['#f6cf5a', K.nuit, K.rouge], duree: 2, son: 'vibre',
  parties: { regle: part((f) => { f.boite(30, .6, 6.8, { y: -1.1, couleur: '$1', biseau: .15 }); for (let i = 0; i <= 56; i++) { const x = -14 + i * .5; f.boite(.1, .06, i % 10 === 0 ? 1.6 : i % 2 ? .6 : 1, { x, y: -.5, z: 3.3 - (i % 10 === 0 ? .8 : i % 2 ? .3 : .5), couleur: '$2', trait: false, menu: i % 2 === 1 }); } for (const x of [-13.2, 13.2]) f.cylindre(.7, .7, .1, { x, y: -.52, z: -2, cotes: 9, couleur: '$2', trait: false, menu: true }); }) },
  anime: (e, t) => ({ regle: { y: e.d < 2 ? sin(t * 31) * .18 * (1 - e.d / 2) : 0 } }),
  fabrique(f) { /* cales : une gomme et un taille-crayon sous les bouts */ f.boite(3.4, 1.8, 7.6, { x: -13, y: -2.9, couleur: K.rose, biseau: .3 }); f.boite(1.6, 1.85, 7.65, { x: -13.9, y: -2.92, couleur: K.bleu, biseau: .3 }); f.boite(3, 1.8, 6, { x: 13, y: -2.9, couleur: K.metal, biseau: .25 }); f.cylindre(.9, .9, .3, { x: 13, y: -2, z: 3.1, axe: 'z', cotes: 8, couleur: K.nuit, trait: false }); } });

DEF('treillis', { couleurs: [K.rouge, K.metal, K.nuit], son: 'fer',
  fabrique(f) { f.boite(32, .6, 7, { y: -1.1, couleur: '$3' }); for (const z of [-3.9, 3.9]) { f.boite(32, .7, .5, { y: -.8, z, couleur: '$1' }); f.boite(24, .7, .5, { y: 10, z, couleur: '$1' });
      for (let i = 0; i < 4; i++) { const a = -16 + i * 8, b = a + 8, h = (x) => (abs(x) > 12 ? .2 : 10.3); f.barre([a, h(a), z], [b, h(b), z], .3, { couleur: '$1', cotes: 4 }); }
      f.barre([-16, -.3, z], [-12, 10.3, z], .4, { couleur: '$1', cotes: 4 }); f.barre([16, -.3, z], [12, 10.3, z], .4, { couleur: '$1', cotes: 4 });
      for (let i = 0; i < 5; i++) { const x = -12 + i * 6; f.barre([x, -.3, z], [x, 10.3, z], .25, { couleur: '$1', cotes: 4 }); if (i < 4) f.barre([x, i % 2 ? -.3 : 10.3, z], [x + 6, i % 2 ? 10.3 : -.3, z], .25, { couleur: '$1', cotes: 4 }); f.sphere(.4, { x, y: 10.4, z: z * 1.05, cotes: 5, etages: 3, couleur: '$2', menu: true }); } }
    for (const x of [-12, 0, 12]) f.boite(.5, .5, 8, { x, y: 10.2, couleur: '$1' }); for (const x of [-10, 10]) f.boite(3, 8, 6.4, { x, y: -9, couleur: K.pierre }); } });

DEF('suspendu', { couleurs: ['#d8a860', K.bois, K.rouge], vit: true, duree: 4, son: 'corde',
  parties: { tablier: part((f) => { for (let i = 0; i < 22; i++) { const x = -24.1 + i * 2.3; f.boite(2, .45, 6.4, { x, y: -.95 - (1 - (x * x) / 625) * 1.2, couleur: i % 3 ? '$2' : '$2*0.82' }); } }) },
  anime: (e, t) => ({ tablier: { rx: sin(t * 2.2) * (e.d < 4 ? .09 * (1 - e.d / 4) : .008), y: e.d < 4 ? sin(t * 5) * .4 * (1 - e.d / 4) : 0 } }),
  fabrique(f) { for (const x of [-25, 25]) { for (const z of [-4.2, 4.2]) f.cylindre(.8, 1, 26, { x, y: -10, z, cotes: 7, couleur: '$2' }); f.boite(1.4, 1, 10, { x, y: 13, couleur: '$2' }); for (const z of [-4.2, 4.2]) f.sphere(1.1, { x, y: 16.6, z, cotes: 8, etages: 5, couleur: '$3' }); }
    for (const z of [-4.2, 4.2]) { const P = []; for (let i = 0; i <= 14; i++) { const x = -25 + i * 50 / 14; P.push([x, 2.6 + (x * x) / 625 * 13, z]); } f.tube(P, .25, { couleur: '$1', cotes: 4 }); for (let i = 1; i < 14; i++) { const x = P[i][0]; f.barre([x, -1 - (1 - x * x / 625) * 1.1, z * .82], P[i], .12, { couleur: '$1', cotes: 4, trait: false, menu: i % 2 === 1 }); } f.tube([[-25, -1, z * .8], [-12, -2, z * .8], [0, -2.3, z * .8], [12, -2, z * .8], [25, -1, z * .8]], .2, { couleur: '$1', cotes: 4 }); } } });

DEF('tournant', { couleurs: [K.teal, K.jaune, K.nuit], montee: 3, tenue: 6, son: 'engrenage',
  parties: { travee: part((f) => { f.boite(30, .7, 6.4, { y: -1.2, couleur: '$1' }); for (const z of [-3.3, 3.3]) { gardeCorps(f, 29, z, 3, '$2', 8); f.barre([-14, 1.8, z], [0, 7, z], .25, { couleur: '$2', cotes: 4 }); f.barre([14, 1.8, z], [0, 7, z], .25, { couleur: '$2', cotes: 4 }); f.boite(.8, 7.6, .8, { y: -.6, z, couleur: '$1' }); } f.boite(.8, .8, 7.4, { y: 6.6, couleur: '$1' }); f.sphere(.8, { y: 8.1, cotes: 7, etages: 4, couleur: K.rouge, lueur: .9 }); }) },
  anime: (e) => ({ travee: { ry: D.lisse(e.a) * PI / 2 } }),
  fabrique(f) { f.cylindre(5, 5.6, 6, { y: -8, cotes: 14, couleur: K.pierre }); f.tore(4.6, .5, { y: -1.9, cotes: 16, tube: 4, couleur: '$3' }); for (const x of [-16, 16]) f.boite(2.4, 7, 8, { x, y: -8, couleur: K.pierre }); } });

DEF('tunnel-portail', { couleurs: [K.pierre, '#e8ddc8', K.vert], duree: 3,
  parties: { fume: part((f) => f.sphere(1.4, { cotes: 7, etages: 4, couleur: K.blanc, trait: false }), [{ x: -2, y: 9, z: 1.5 }, { x: .5, y: 9.4, z: 1.5 }, { x: 2.4, y: 8.8, z: 1.5 }]) },
  anime: (e) => ({ fume: [0, 1, 2].map((i) => { const k = (e.d - i * .35) / 2; return k > 0 && k < 1 ? { y: k * 6, z: k * 2.5, ech: .3 + sin(PI * k) * 1.1 } : { vu: false }; }) }),
  fabrique(f) { const P = [[-6.6, 0], [-3.7, 0], [-3.7, 4.6]]; for (let i = 1; i < 8; i++) { const a = PI - i / 8 * PI; P.push([cos(a) * 3.7, 4.6 + sin(a) * 3.7]); } P.push([3.7, 4.6], [3.7, 0], [6.6, 0], [6.6, 10.4], [-6.6, 10.4]); f.prisme(P, 2.6, { couleur: '$1' });
    for (let i = 0; i <= 8; i++) { const a = i / 8 * PI; f.boite(1.6, 1.5, 3.1, { x: cos(a) * 4.4, y: 4.6 + sin(a) * 4.4, rz: a - PI / 2, centre: true, couleur: i % 2 ? '$2' : '$2*0.9' }); }
    for (const x of [-4.4, 4.4]) f.boite(1.6, 4.6, 3.1, { x, couleur: '$2' }); f.boite(14, 1.2, 3.4, { y: 10.2, couleur: '$2' });
    for (const [x, y, r] of [[-5, 11.4, 1.4], [-3, 11.2, 1], [4.4, 11.5, 1.6], [6.2, 1, 1.3], [-6.4, .8, 1.1]]) f.sphere(r, { x, y, z: .4, cotes: 6, etages: 4, bosses: .3, couleur: '$3', menu: r < 1.2 });
    f.sphere(.55, { y: 10.8, z: 2, cotes: 6, etages: 4, couleur: K.vitre, lueur: .95 }); } });

/* profil en fer à cheval : un tube creux dont l'axe suit x, ouverture de demi-largeur l, hauteur des piédroits hp */
const voute = D.voute = (l, hp, e, n) => { const P = [[-l - e, 0], [-l, 0], [-l, hp]]; for (let i = 1; i < n; i++) { const a = PI - i / n * PI; P.push([cos(a) * l, hp + sin(a) * l]); } P.push([l, hp], [l, 0], [l + e, 0], [l + e, hp]); for (let i = 1; i < n; i++) { const a = i / n * PI; P.push([cos(a) * (l + e), hp + sin(a) * (l + e)]); } P.push([-l - e, hp]); return P; };

/* la botte de caoutchouc, debout à cheval sur la voie (selon x) : on entre par le bas de la tige (talon, -x), on sort par le trou de souris de la pointe (+x).
 * Gabarit : passage de 8,4 de large et 11 de haut depuis le sol (soit 10 au-dessus du rail). Les deux flancs portent la silhouette, la peau passe de l'un à l'autre. */
DEF('tunnel-botte', { couleurs: ['#ffc81e', '#3d3150', '#fff1c4'], vit: true, duree: 2.5, son: 'couic',
  parties: { souris: part((f) => D.souris(f, { ech: 1.5 }), [{ x: -5.6, y: 24.4, z: .6, ry: -.35 }]) },
  anime: (e, t) => ({ souris: { y: e.d < 2.5 ? D.bosse(e.d, 2.5) * 2.2 : 0, ry: sin(t * .6) * .35 } }),
  fabrique(f) {
    /* le contour, du talon à la pointe en passant par le bord de la tige */
    const O = [[-10.6, 1.6], [-11, 7], [-10.2, 12], [-10.4, 18], [-11, 24], [-.6, 24], [-1, 19], [-.8, 15], [.8, 13.4], [4, 12.8], [8, 12.6], [10.8, 11.2], [12, 8], [12, 1.6]];
    for (const z of [-4.95, 4.95]) f.prisme(O, 1.3, { z, couleur: '$1' });
    const peau = (a, b, c) => f.face([[a[0], a[1], 4.3], [b[0], b[1], 4.3], [b[0], b[1], -4.3], [a[0], a[1], -4.3]], { couleur: c || '$1' });
    for (let k = 2; k < 11; k++) if (k !== 4) peau(O[k], O[k + 1]); peau(O[11], O[12]);
    /* les deux bouts percés */
    const arche = () => { const P = []; P.push([-4.3, 0], [-4.15, 0], [-4.15, 6.8]); for (let i = 1; i < 8; i++) { const a = PI - i / 8 * PI; P.push([cos(a) * 4.15, 6.8 + sin(a) * 4.2]); } P.push([4.15, 6.8], [4.15, 0], [4.3, 0], [4.3, 12.1], [-4.3, 12.1]); return P; };
    f.prisme(arche(), 1, { axe: 'x', x: -10.15, couleur: '$1' });
    /* à la pointe, le trou est rongé : des dents tout autour */
    const R = [[-4.3, 0], [-4.1, 0], [-4.1, 2.4], [-3.5, 3], [-4.15, 4.4], [-3.6, 6], [-4, 7.6], [-3, 8.2], [-3.1, 9.6], [-1.6, 9.7], [-.8, 11], [.4, 10.2], [1.6, 11], [2.3, 9.6], [3.6, 9.4], [3.3, 7.8], [4.1, 6.6], [3.5, 5], [4.15, 3.6], [3.6, 2], [4.1, 0], [4.3, 0], [4.3, 12.1], [-4.3, 12.1]];
    f.prisme(R, .8, { axe: 'x', x: 11.6, couleur: '$1' }); peau([10.8, 11.2], [12, 11.2]);
    /* un liseré clair souligne les deux trous */
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI, b = (i + 1) / 10 * PI; f.barre([-10.7, 6.8 + sin(a) * 4.4, cos(a) * 4.35], [-10.7, 6.8 + sin(b) * 4.4, cos(b) * 4.35], .42, { couleur: '$3', cotes: 4 }); }
    for (const z of [-4.35, 4.35]) f.barre([-10.7, 0, z], [-10.7, 6.8, z], .42, { couleur: '$3', cotes: 4 });
    f.face([[-9.6, 11.6, -4.3], [11.2, 11.6, -4.3], [11.2, 11.6, 4.3], [-9.6, 11.6, 4.3]], { couleur: '$2', trait: false });
    /* le revers retourné : un bourrelet à pans coupés, la doublure, et l'ouverture sombre */
    const oct = (dx, dz, c) => [[-5.8 - dx + c, -dz], [-5.8 + dx - c, -dz], [-5.8 + dx, -dz + c], [-5.8 + dx, dz - c], [-5.8 + dx - c, dz], [-5.8 - dx + c, dz], [-5.8 - dx, dz - c], [-5.8 - dx, -dz + c]];
    f.prisme(oct(6.3, 6.5, 2), 2.8, { axe: 'y', y: 21.6, couleur: '$3' }); f.prisme(oct(6.6, 6.8, 2.1), .7, { axe: 'y', y: 24.2, couleur: '$1' });
    f.prisme(oct(5.2, 5.4, 1.8), .16, { axe: 'y', y: 24.9, couleur: '$2', trait: false });
    /* la languette pour l'enfiler */
    f.tore(1.7, .55, { x: -11.4, y: 26.4, axe: 'z', arc: [PI * .45, PI * 1.55], cotes: 9, tube: 5, couleur: '$2' }); for (const x of [-13.1, -9.7]) f.boite(.9, 3.4, 1.1, { x, y: 23.2, couleur: '$2' });
    /* semelle crantée et talon, en deux bandes : la voie passe au milieu */
    for (const z of [-5.2, 5.2]) { f.boite(6.8, 2.6, 1.9, { x: -8, y: .5, z, couleur: '$2' }); f.boite(14.2, 1.5, 1.9, { x: 5.4, y: .5, z, couleur: '$2' }); f.boite(3.4, .5, 1.7, { x: -3, y: 1.7, z, couleur: '$2' });
      for (const x of [-10.4, -8, -5.6, -.4, 2, 4.4, 6.8, 9.2, 11.4]) f.boite(1.3, .6, 1.95, { x, z, couleur: '$2' });
      f.boite(23.4, .35, .5, { x: .5, y: 2.05 + 0, z: z * 1.06, couleur: '$3', trait: false }); }
    /* le pare-pierres du bout et le contrefort du talon */
    for (const z of [-5.65, 5.65]) { f.prisme([[8.6, 1.6], [12.15, 1.6], [12.15, 6.2], [11, 4.2]], .3, { z, couleur: '$2' }); f.prisme([[-10.7, 1.6], [-7.4, 1.6], [-9.4, 4.4], [-10.75, 7]], .3, { z, couleur: '$2' }); }
    /* deux reflets francs de caoutchouc */
    for (const s of [-1, 1]) { f.tole([[-8.8, 14], [-7.6, 14], [-7.9, 20], [-9, 20]], .12, { z: s * 5.7, couleur: '$3', trait: false }); f.tole([[4.6, 10.4], [8.6, 10], [10, 8.4], [8.4, 8.8], [4.6, 9.3]], .12, { z: s * 5.7, couleur: '$3', trait: false }); } } });

/* un livre ouvert posé en toit, pente ±a */
D.livre = (f, o, c) => { f.groupe(o, () => { for (const s of [-1, 1]) f.groupe({ rx: s * .6 }, () => { f.boite(5.6, .5, 8.2, { z: s * 4, y: -.3, couleur: c }); f.boite(5.2, .5, 7.6, { z: s * 3.9, y: .2, couleur: K.blanc }); for (let i = 0; i < 3; i++) f.boite(3.6, .06, .35, { z: s * (2.4 + i * 1.6), y: .7, couleur: K.gris, trait: false, menu: true }); }); f.cylindre(.45, .45, 5.6, { y: .2, axe: 'x', cotes: 6, couleur: c }); }); };
DEF('tunnel-livre', { couleurs: [K.rouge, K.bleu, K.sapin], duree: 1.5, son: 'pages',
  parties: { page: part((f) => f.boite(5.2, .12, 7.4, { z: 3.7, couleur: K.blanc }), [{ y: 11.9 }]) },
  anime: (e) => ({ page: { rx: .6 - (PI - 1.2) * D.lisse(1 - e.d / 1.3), vu: e.d < 1.5 } }),
  fabrique(f) { ['$1', '$2', '$3'].forEach((c, i) => D.livre(f, { x: -5.9 + i * 5.9, y: 11.1 + (i === 1 ? .5 : 0) }, c));
    for (const z of [-5.2, 5.2]) { f.boite(17.6, 2, 3, { z, couleur: z > 0 ? '$2' : '$3' }); f.boite(17, 1.6, .2, { y: .2, z: z + Math.sign(z) * 1.5, couleur: K.blanc, trait: false }); f.boite(16, 2.2, 2.6, { y: 2, z: z * 1.02, ry: .03, couleur: z > 0 ? '$1' : '$2' }); f.boite(15.4, 2.4, 2.4, { y: 4.2, z, couleur: z > 0 ? '$3' : '$1' }); for (const x of [-7.7, 7.7]) f.boite(.3, 2.4, 2.45, { x, y: 4.2, z, couleur: K.or, trait: false, menu: true }); } } });

DEF('tunnel-manche', { couleurs: [K.teal, K.creme, K.rose], duree: 2, vit: true,
  parties: { poignet: part((f) => { f.prisme(voute(4, 4, 1.2, 10), 4, { axe: 'x', couleur: '$2' }); for (let i = 0; i <= 10; i++) { const a = i / 10 * PI; f.boite(4.1, .35, .5, { y: 4 + sin(a) * 5.3, z: cos(a) * 5.3, rx: -(a - PI / 2), centre: true, couleur: '$2*0.8', trait: false }); } }, [{ x: 13 }]) },
  anime: (e, t) => ({ poignet: { ech: 1 + secousse(e.d, 10, 2) * .08 + sin(t * 1.2) * .008 } }),
  fabrique(f) { for (let i = 0; i < 7; i++) f.prisme(voute(4 + (i % 2) * .15, 4 - i * .03, 1 + sin(i * 2.1) * .25, 9), 3.8, { axe: 'x', x: -12.6 + i * 3.7, z: sin(i * 1.4) * .5, couleur: i === 2 || i === 4 ? '$3' : '$1', trait: i === 0 }); } });

DEF('tunnel-cactus', { couleurs: [K.rose, K.blanc, K.teal], duree: 2,
  parties: { souris: part((f) => D.souris(f, { ech: 1.3 }), [{ x: 3.5, y: 9.2 }]) },
  anime: (e, t) => ({ souris: { y: e.d < 2 ? abs(sin(t * 8)) * .6 : 0 } }),
  fabrique(f) { for (let i = 0; i < 5; i++) f.prisme(voute(3.6, 3.6, .9, 9), 2.9, { axe: 'x', x: -6 + i * 2.95, couleur: i === 0 ? '$3' : i % 2 ? '$2' : '$1', trait: i === 0 || i === 4 }); f.sphere(4.3, { x: 6.6, y: 6.4, ex: .7, ey: .8, demi: true, cotes: 10, etages: 4, couleur: '$3' }); f.tore(2.1, .35, { x: 3.5, y: 8.3, cotes: 10, tube: 4, couleur: '$2' }); } });

DEF('aqueduc', { couleurs: [K.pierre, K.eau, '#e8ddc8'], vit: true, son: 'ruisseau',
  parties: { goutte: part((f) => { f.sphere(.55, { cotes: 6, etages: 4, couleur: '$2', brille: 1 }); f.cylindre(.45, 0, .9, { y: .35, cotes: 6, couleur: '$2', trait: false }); }, [{ x: -6, y: 13, z: 4.8 }, { x: 7, y: 13, z: -4.8 }]) },
  anime: (e, t) => ({ goutte: [0, 1].map((i) => { const k = (t * .55 + i * .45) % 1; return { y: -k * k * 12, ech: k > .9 ? (1 - k) * 10 : min(1, k * 5) }; }) }),
  fabrique(f) { /* la voie passe dessous (selon x) : la gouttière enjambe en travers */
    for (const z of [-12, 12]) { f.boite(4, 13, 3, { z, couleur: '$1' }); f.boite(5, 1, 4, { z, y: 13, couleur: '$3' }); } for (const z of [-18.4, 18.4]) f.boite(3, 13, 3, { z, couleur: '$1' });
    f.prisme([[-3, 16.6], [-2.2, 16.6], [-1.8, 14.8], [1.8, 14.8], [2.2, 16.6], [3, 16.6], [2.4, 14], [-2.4, 14]], 40, { axe: 'x', couleur: '$3' }); f.boite(3.8, .5, 39.6, { y: 14.9, couleur: '$2', brille: 1, trait: false }); } });

DEF('passerelle', { ancrages: { habitants: [{ x: 0, y: 10.4, z: 0, h: 3.6, qui: 'cycliste' }] }, peuple: (e, t) => [{ z: sin(t * .35) * 6.5, y: abs(sin(t * 4)) * .25 }], couleurs: [K.sapin, K.bois, K.jaune], vit: true, duree: 4,
  
    fabrique(f) { f.boite(5.4, .6, 15, { y: 9.8, couleur: '$2' }); for (const x of [-2.6, 2.6]) { for (let i = 0; i < 9; i++) f.boite(.25, 2.4, .25, { x, y: 10.4, z: -7 + i * 1.75, couleur: '$1', menu: i % 2 === 1 }); f.boite(.3, .3, 14.6, { x, y: 12.7, couleur: '$1' }); for (const z of [-6.8, 6.8]) f.boite(.7, 9.8, .7, { x, z, couleur: '$1' }); }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) f.boite(4.6, .4, 1.1, { y: 1.2 + i * 1.6, z: s * (12.6 - i * .9), couleur: '$2' }); for (const s of [-1, 1]) for (const x of [-2.5, 2.5]) f.barre([x, 0, s * 13.4], [x, 10, s * 7.4], .3, { couleur: '$1', cotes: 4 }); } });

DEF('gue', { couleurs: [K.pierre, K.eau, K.blanc], montee: .1, tenue: .5, duree: 1.2, son: 'splash',
  parties: { gerbe: part((f) => { for (let i = 0; i < 6; i++) { const a = -1 + i * .4; f.cylindre(.55, 0, 3, { x: (i % 3 - 1) * .8, rx: a * .5, rz: (i % 2 - .5) * .7, cotes: 5, couleur: i % 2 ? '$2' : '$3', trait: false }); } }, [{ z: -3.4 }, { z: 3.4, ry: PI }]) },
  anime: (e) => { const k = D.bosse(e.d, 1.2); return { gerbe: [{ vu: k > 0, ech: .3 + k, z: -k }, { vu: k > 0, ech: .3 + k, z: k }] }; },
  fabrique(f) { f.boite(14, .2, 11, { y: -1, couleur: '$2', brille: 1 }); for (let i = 0; i < 16; i++) { const x = -6 + (i % 6) * 2.4, z = i < 6 ? -4.6 : i < 12 ? 4.6 : (i - 13.5) * 1.2; f.sphere(1.1 + (i % 3) * .25, { x: x + (i % 2) * .5, y: -.9, z, ey: .55, cotes: 6, etages: 4, couleur: i % 3 ? '$1' : '$1*0.85', menu: i > 11 }); } } });

/* un domino couché ou debout, points en relief */
D.domino = (f, o, v) => { f.groupe(o, () => { f.boite(2.2, 4, .9, { couleur: K.blanc }); f.boite(1.8, .15, .1, { y: 1.95, z: .47, couleur: K.nuit, trait: false, menu: true }); for (let i = 0; i < (v || 3); i++) f.cylindre(.24, .24, .1, { x: i % 2 ? .5 : -.5, y: (i < 2 ? .7 : 2.9) + (i % 2) * .3, z: .47, axe: 'z', cotes: 6, couleur: K.nuit, trait: false, menu: true }); }); };
DEF('viaduc-dominos', { couleurs: [K.blanc, K.nuit, K.rouge], montee: .7, son: 'dominos',
  parties: { pile: part((f) => { for (let j = 0; j < 3; j++) D.domino(f, { y: j * 4.05, ry: (j % 2) * .12 }, 2 + j); }, [{ x: -15, y: -13 }, { x: -5, y: -13 }, { x: 5, y: -13 }, { x: 15, y: -13 }]) },
  anime: (e) => ({ pile: [0, 1, 2, 3].map((i) => ({ rz: -D.lisse(e.a * 1.8 - i * .2) * (1.45 - i * .08) })) }),
  fabrique(f) { for (let i = 0; i < 9; i++) f.boite(3.9, .9, 6, { x: -16 + i * 4, y: -1.5, couleur: K.blanc }); for (let i = 0; i < 9; i++) f.cylindre(.4, .4, .1, { x: -16 + i * 4, y: -1.05, z: 3.05, axe: 'z', cotes: 6, couleur: K.nuit, trait: false, menu: true }); } });

DEF('pont-casse', { couleurs: [K.bois, K.brun, K.rouge],
  parties: { bout: part((f) => { f.boite(2.6, .45, 2, { x: 1.3, y: -.6, couleur: '$1' }); }, [{ x: -3, z: 2 }]) }, vit: true, anime: (e, t) => ({ bout: { rz: -.7 + sin(t * 1.6) * .12 } }),
  fabrique(f) { for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) f.boite(1.6, .45, 7 - (i === 0 ? 2 : 0), { x: s * (3.8 + i * 1.8), y: -.95, z: i === 0 ? s : 0, couleur: i % 2 ? '$1' : '$1*0.86' }); for (const z of [-2.2, 2.2]) f.barre([s * 10, -1.4, z], [s * (z * s > 0 ? 3.6 : 2.8), -1.4, z], .35, { couleur: '$2', cotes: 4 }); for (const z of [-3, 3]) f.barre([s * 8, -1.4, z], [s * 8.6, -12, z * 1.3], .45, { couleur: '$2', cotes: 4 }); f.barre([s * 8, -2, -3], [s * 8.5, -9, 3.6], .22, { couleur: '$1', cotes: 4 });
      f.cylindre(.2, .2, 4, { x: s * 9, y: -.6, z: 3.8, cotes: 5, couleur: '$2' }); f.prisme([[-1.5, 0], [1.5, 0], [0, 2.6]], .3, { x: s * 9, y: 3.2, z: 3.8, couleur: '$3' }); f.boite(.3, 1.1, .1, { x: s * 9, y: 3.9, z: 4, couleur: K.blanc, trait: false }); } } });

DEF('porte-ville', { couleurs: ['#e6cf9e', K.brique, K.bleu], vit: true,
  parties: { fanion: part((f) => D.drapeau(f, '$3'), [{ x: .2, y: 21, z: -7 }, { x: .2, y: 21, z: 7 }]) },
  anime: (e, t) => ({ fanion: [{ ry: sin(t * 2.2) * .3 + PI / 2 }, { ry: sin(t * 2.2 + 1) * .3 + PI / 2 }] }),
  fabrique(f) { for (const z of [-7, 7]) { f.cylindre(3, 2.8, 13, { z, cotes: 10, couleur: '$1' }); f.cylindre(3.4, 3.4, 1, { z, y: 13, cotes: 10, couleur: '$1*0.85' }); f.cylindre(3.6, .1, 5.4, { z, y: 14, cotes: 10, couleur: '$2' }); f.cylindre(.12, .12, 2.4, { z, y: 19.2, cotes: 4, couleur: K.nuit }); for (const s of [-1, 1]) fen(f, s * 2.75, 8, z, 1, 2, { ry: s * PI / 2, croix: false }); }
    f.prisme([[-4.4, 8.2], [-2.6, 9.8], [0, 10.4], [2.6, 9.8], [4.4, 8.2], [4.4, 13.6], [-4.4, 13.6]], 4, { axe: 'x', couleur: '$1' }); for (let i = 0; i < 5; i++) f.boite(4.4, 1.4, 1.1, { y: 13.6, z: -3.6 + i * 1.8, couleur: '$1' }); f.boite(4.2, 2.6, 2.6, { y: 10.8, couleur: '$3', trait: false }); } });

if (typeof module !== 'undefined') module.exports = GR;
})(typeof window !== 'undefined' ? window : globalThis);
