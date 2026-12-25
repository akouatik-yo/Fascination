/* Paillasse & Compagnie · pc-piece.js : la pièce montée à partir de pc-plan.js (cotes, murs et poses de P). Ordre : gr-forme, pc-plan, pc-piece, gr-rendu.
 *  GR.PIECE est posé ici (PC.PLAN.piece()).
 *  await PC.piece.monter(V, { sauf: ['m-droit', …], hors: (pose) => bool, poses: [en plus], lots: null | ['optique', …] }) → pose les lots, par tranches, sans figer. Avant V.preparer (ou après : les lots se refont tout seuls).
 *       Pour chaque objet, dans l'ordre : PC.decor[id] = (f, v) => … ; GR.modeles['pc-' + id] ou GR.modeles[id] (avec ses parties, au repos) ; sinon l'ébauche de PC.PLAN.
 *       Le verre (formes « verre… ») est laissé à PC.verres : la liste de ses poses est PC.piece.verres.
 *  await PC.piece.peintures(V) → charge images/mur-fond, mur-droit, verriere (PC.IMAGES[nom] si elles sont embarquées) et les branche ; avant leur arrivée, les murs sont unis.
 *  Murs : les motifs « murfond » et « murdroit » (GR.MOTIFS) lisent l'image selon la place dans le monde (calage : PC.PLAN.murs) : toute face peinte de ce motif montre le bon morceau, avec l'ombre et le soleil de la scène.
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, GR = R.GR, PL = PC.PLAN, MU = PL.murs, [IL, IH] = PL.taillePeinture || [1248, 832];
GR.PIECE = PL.piece();
for (const m of ['murfond', 'murdroit']) if (!GR.MOTIFS.includes(m)) GR.MOTIFS.push(m);
/* px(u, v) → pixel, origine en haut à gauche, est affine : on en tire (a, b) par axe, en coordonnées de texture */
const caler = (M) => { const a = M.px(0, 0), b = M.px(100, 100); return [(b[0] - a[0]) / 100 / IL, a[0] / IL, -(b[1] - a[1]) / 100 / IH, 1 - a[1] / IH]; };
const murs = (f) => { for (const [M, m] of [[MU.fond, 'murfond'], [MU.droit, 'murdroit']]) for (const P of M.morceaux) f.face(P.map(([u, v]) => (M.plan === 'z' ? [u, v, M.a] : [M.a, v, u])), { couleur: '#efe4cc', motif: m, trait: false }); };
const dehors = (f) => { const a = MU.dehors.a; const o = { couleur: '#a8d0e4', motif: 'ciel', trait: false }; f.face([[a, -540, 1100], [a, -540, -1000], [a, 2300, -1000], [a, 2300, 1100]], o); /* le fond, en biais derrière le pignon : sans lui, un pan gris paraissait sous la verrière */ f.face([[a, -540, -1000], [500, -540, -1700], [500, 2300, -1700], [a, 2300, -1000]], o); };
/* un modèle entier, parties comprises, en un seul solide immobile */
const fige = (id, v) => { const d = GR.modeles[id], L = [{ solide: GR.solide(id), m: null }]; for (const n in d.parties || {}) for (const q of d.parties[n].poses || [{}]) L.push({ solide: GR.solide(id, n), m: GR.matrice(q) }); void v; return { L, couleurs: d.couleurs }; };
/* les verres du décor, au format de PC.verre.lot : profils de P, liquides tirés de la variante */
const verre = (p, liquide) => { const k = p.modele.slice(2), id = 'p-' + k; if (!PC.verres[id]) { const pr = PL.profilVerre(k).map((q) => [Math.max(0, q[0]), q[1]]); PC.verres[id] = { id, profil: pr, lisere: .25, forme: k, h: pr[pr.length - 1][1], r: Math.max(...pr.map((q) => q[0])), capacite_mL: 100, bec: 0 }; } const A = PL.liquides[(p.v || 0) % 6]; return { modele: id, x: p.x, y: p.y, z: p.z, ry: p.ry || 0, ech: p.ech || 1, matiere: p.matiere || 'clair', liquide: liquide !== undefined ? liquide : k === 'cloche' || !A ? null : { t: A.map((a) => Math.exp(-a * 7)), n: .30 + .1 * ((p.v || 0) % 3) } }; };
const PIECE = PC.piece = { verre, verres: [], VUES: PL.vues,
  /* ce que pc-rendu.js ajoute aux nuanceurs du Grenier */
  GLSL: { avant: `uniform sampler2D uMurF, uMurD; uniform vec4 uCaleF, uCaleD; uniform float uMurOk;\n`,
    motif: `if (m >= 13) { if (uMurOk < .5) return c; vec2 q = m == 13 ? vec2(p.x, p.y) * uCaleF.xz + uCaleF.yw : vec2(p.z, p.y) * uCaleD.xz + uCaleD.yw; vec3 t = m == 13 ? texture(uMurF, q).rgb : texture(uMurD, q).rgb; return mix(vec3(dot(t, vec3(.30, .59, .11))), t, 1.22); }\n`,
    dehors: `uniform sampler2D uPaysage; vec3 dehors(vec2 q, vec3 p){ float a = (p.z + 1500.) / 1.923 / ${IL}.; a = abs(mod(a + 1., 2.) - 1.); float h = 474. - (p.y - 150.) / 1.923; h = h > 120. ? h : 120. * exp((h - 120.) / 260.); return texture(uPaysage, vec2(a, 1. - clamp(h, 2., 828.) / ${IH}.)).rgb; }` },
  uniformes(U, T) { const v = (x) => ({ value: x }), t = new T.DataTexture(new Uint8Array([239, 228, 204, 255]), 1, 1); t.needsUpdate = true; U.uMurF = v(t); U.uMurD = v(t); U.uPaysage = v(t); U.uMurOk = v(0); U.uCaleF = v(new T.Vector4(...caler(MU.fond))); U.uCaleD = v(new T.Vector4(...caler(MU.droit))); },
  base: '', image: (n) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = (PC.IMAGES && PC.IMAGES[n]) || PIECE.base + 'images/' + n + '.webp'; }),
  async peintures(V) { const T = R.THREE, U = V.U, gl = V.gl, L = await Promise.all([MU.fond.image, MU.droit.image, MU.dehors.image].map(PIECE.image));
    const tex = (im) => { const t = new T.Texture(im); t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; gl.initTexture(t); return t; };
    for (const [i, k] of [[0, 'uMurF'], [1, 'uMurD'], [2, 'uPaysage']]) if (L[i]) { U[k].value = tex(L[i]); await PC.souffle(); } if (L[0] && L[1]) U.uMurOk.value = 1; if (L[2]) U.uVueOk.value = 1; V.perdreTout(); return L.every(Boolean); },
  async monter(V, o) { o = o || {}; const sauf = new Set(o.sauf || []), hors = o.hors || (() => false), veut = (n) => !o.lots || o.lots.includes(n), cache = new Map();
    for (const [n, fn, q] of [['enveloppe', PL.enveloppe, { ombre: false, piece: true }], ['murs', murs, { ombre: false, piece: true }], ['dehors', dehors, { ombre: false, piece: true, rang: 5 }]]) { const f = GR.forme(); fn(f); V.lot(n, q).mettre('a', { solide: f.fin(), m: null }); }
    PIECE.verres = []; const faire = []; for (const p of PL.poses.filter((q) => !hors(q)).concat(o.poses || [])) { if (/^peint/.test(p.lot) || sauf.has(p.modele) || sauf.has(p.id) || !veut(p.lot)) continue; const m = PL.modeles[p.modele] || { forme: '', couleurs: ['#ffffff'] }; if (/^verre/.test(m.forme)) { PIECE.verres.push(p); continue; }
      faire.push(() => { const lot = V.lot('d:' + p.lot), M4 = GR.matrice({ x: p.x, y: p.y, z: p.z, ry: p.ry, rx: p.rx, rz: p.rz, ech: p.ech }), id = GR.modeles['pc-' + p.modele] ? 'pc-' + p.modele : GR.modeles[p.modele] ? p.modele : null;
        if (!(PC.decor && PC.decor[p.modele]) && id) { let q = cache.get(id); if (!q) cache.set(id, q = fige(id)); const c = q.couleurs && Array.isArray(q.couleurs[0]) ? q.couleurs[(p.v || 0) % q.couleurs.length] : q.couleurs; q.L.forEach((e, i) => lot.mettre(p.id + '|' + i, { solide: e.solide, m: e.m ? GR.composer(M4, e.m) : M4, couleurs: c })); return; }
        const v = (PC.decor && PC.decor[p.modele] ? p.v : p.v % Math.max(1, m.couleurs.length)) || 0, cle = p.modele + '|' + v; let s = cache.get(cle); if (!s) { const f = GR.forme(); try { if (PC.decor && PC.decor[p.modele]) PC.decor[p.modele](f, v); else PL.ebauche(f, p.modele, v); } catch (e) { console.warn('décor', p.modele, e.message); return; } s = f.fin(); cache.set(cle, s); } lot.mettre(p.id, { solide: s, m: M4 }); }); }
    await PC.tranches(faire, 10); return PIECE; } };
PC.decor = PC.decor || {};
})(typeof window !== 'undefined' ? window : globalThis);
