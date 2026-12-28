/* Paillasse & Compagnie · pc-rendu.js : ouvre le rendu du Grenier avec notre pièce, et l'habille pour le labo : métaux et émaux à reflets dessinés, tons clairs, trait plus fin, ordre d'une image.
 *
 *  V = PC.rendu.ouvrir(canvas, { qualite, garder, auto })     GR.PIECE doit exister ; V est celui de GR.rendu ; PC.V = V ; la toile prêtée est branchée
 *  PC.rendu.tons()                       repose les tons du labo (à refaire après chaque V.regler)
 *  PC.rendu.image(dt)                    une image : PC.pas, puis V.dessiner (ou PC.rendu.plein), puis PC.rendu.apres (fonctions : nappe, verres…)
 *  PC.rendu.plein = null | fn(dt)        remplace V.dessiner (après la plongée) ; la toile est alors rendue entière et à sa pleine définition
 *  PC.rendu.solideLisse(f.fin())         adoucit les arêtes de moins de 50° (formes poussées, chanfreins) ; à faire sur toute pièce de près
 *  PC.rendu.maillage(solide) → Group     une pièce hors de la scène, même matière et même trait (molettes de la plongée)
 *  Matières, par `brille` : 0 mat · .05 à .25 ciré · .3 à .65 émail, fonte vernie (reflet de la verrière) · .7 à 1 métal (bandes claires et sombres)
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, GR = R.GR, T = R.THREE;
const REFLET = `
  if (brille > .01) {
    vec3 v = normalize(uOeil - p), rl = mat3(viewMatrix) * reflect(-v, n), nl_ = mat3(viewMatrix) * n; float tourne = step(2e-4, dot(fwidth(n), vec3(1.)));
    float an = atan(rl.x, rl.z), y = rl.y, wa = min(max(fwidth(an), 1e-3), .4);
    if (brille > .69) { /* métal : la pièce entière s'y plie. an = 0 devant, négatif à gauche ; bandes franches comme au pinceau */
      vec3 creux = c * c * .62 + c * .10, mi = c * .84, clair = mix(c, vec3(1., .93, .74), .40) * 1.04, eclat = vec3(1., .985, .92);
      #define PLAGE(a, b) (smoothstep(a - wa, a + wa, an) * (1. - smoothstep(b - wa, b + wa, an)))
      vec3 m = mi; m = mix(m, clair, PLAGE(-2.25, -.30)); m = mix(m, creux, PLAGE(-3.3, -2.62)); m = mix(m, mix(mi, creux, .5), PLAGE(.42, .80)); m = mix(m, creux, PLAGE(.80, 2.12)); m = mix(m, mix(mi, clair, .45), PLAGE(2.12, 2.72)); m = mix(m, creux, PLAGE(2.72, 3.3));
      m = mix(m, clair, bord(.66, y) * .8); m = mix(m, mix(creux, vec3(.42, .24, .12), .35), bord(.60, -y) * .75);
      m = mix(m, eclat, PLAGE(-1.16, -.74) * tourne * (1. - bord(.62, abs(y))) * (.55 + .45 * brille));
      m = mix(m, eclat, bord(1. - .012 * brille, dot(rl, normalize(vec3(-.50, .62, .60)))) * tourne);
      r = m * mix(ton, vec3(1.), .30) * (.90 + .10 * jour + .10 * s) + c * lum * .55;
    } else {
      float f = smoothstep(.27, .33, brille);
      /* ciré : un seul reflet doux ; émail et fonte vernie : la verrière et sa croisée */
      vec3 h = normalize(v + normalize(uSoleil + vec3(.25, .35, .55))); float e = max(dot(n, h), 0.); r += vec3(1., .98, .9) * .30 * bord(1. - .05 * (1.2 - brille), e) * brille * (1. - f);
      float wy = max(fwidth(y), 1e-3), fen = smoothstep(-1.42 - wa, -1.42 + wa, an) * (1. - smoothstep(-.62 - wa, -.62 + wa, an)) * smoothstep(-.42 - wy, -.42 + wy, y) * (1. - smoothstep(.80 - wy, .80 + wy, y));
      fen *= 1. - (1. - smoothstep(.030, .030 + wa, abs(an + 1.02))) * .8; fen *= 1. - (1. - smoothstep(.028, .028 + wy, abs(y - .22))) * .8;
      r = mix(r, vec3(.93, .96, .97) * mix(ton, vec3(1.), .5), f * fen * tourne * brille * .85);
      float bv = 1. - max(nl_.z, 0.); r += (c * .55 + .055) * f * bord(.70, bv) * step(nl_.x, .35) * .8; /* arête claire du côté du jour */
      r += (c * .3 + .02) * f * bord(.80, bv) * step(.35, nl_.x) * .6; }
  }
  `;
/* ═════════ la finesse ═════════
 * Vue immobile : toujours la pleine définition (le niveau du Grenier reste « normal »), une image nette ne coûte qu'une fois. Le juge ne règle que la part de toile dessinée pendant que la vue bouge, et seulement sur ce qu'on fait durer du doigt :
 * ni la préparation, ni les coins qui se montent, ni les trajets, ni les dix premières images d'un mouvement ne comptent. Il descend si c'est lent, il remonte si c'est vif. */
const PARTS = { leger: .76, moyen: .88, normal: 1, net: 1.25 };
const juge = (V) => (R.QUALITE ? R.QUALITE.creer({ niveaux: Object.keys(PARTS), cle: 'voyages-paillasse', depart: 'normal', seuils: { med: .031, lent: .056 }, echelleMin: 1 /* la beauté d'abord : sous « léger », le mouvement devenait flou */, attenteMontee: 20, confirmations: 2, prudence: true, surChange: (n, i) => V.qualite(null, PARTS[n] * i.echelle) }) : null);
/* les lots ne bougent pas (ou écrivent eux-mêmes leur place) : seules les autres choses de la scène refont la leur */
const placer = (sc) => { const C = sc.children; for (let i = 0; i < C.length; i++) { const c = C[i]; if (c.visible && (c.matrixAutoUpdate || c.children.length)) c.updateMatrixWorld(true); } };
let avantJ = 0, suiteJ = 0; const mesurer = () => { const J = RENDU.juge; if (!J) return; const t = performance.now(), d = (t - avantJ) / 1000, L = PC.lieux; avantJ = t; if (RENDU.V.decorGarde.mode !== 'entier' || RENDU.occupe || !L || L.enRoute || L.route || d > .25) { suiteJ = 0; return; } if (++suiteJ > 10) J.mesurer(d); };
const RENDU = PC.rendu = {
  juge: null, occupe: true,
  apres: [], plein: null, V: null,
  ouvrir(canvas, o) { o = o || {}; const M = PC.monde = PC.monde || { objets: {}, trains: {}, reglages: { heure: 10 } }, V = GR.rendu(canvas, M, { trains: {} }, Object.assign({ qualite: 'normal', bouffees: 12 }, o, { auto: false })); PC.V = RENDU.V = V; V.scene.matrixWorldAutoUpdate = false; /* le journal de chaque nuanceur se demandait un par un, en arrêtant la page à chaque fois */ if (!/[?&](pas|diag)/.test(R.location ? location.search : '')) V.gl.debug.checkShaderErrors = false; RENDU.juge = o.auto === false ? null : juge(V); if (PC.allege && o.allege !== false) { PC.allege.brancher(V); if (PC.avance) PC.avance.brancher(V); }
    const G = PC.piece && PC.piece.GLSL; if (G) PC.piece.uniformes(V.U, T);
    for (const k of ['fixe', 'os', 'fixeD']) { const m = V.mats[k]; let s = m.fragmentShader; const a = s.indexOf('if (brille > .01) {'), b = s.indexOf('float vive = lueur'); if (a > 0 && b > a) s = s.slice(0, a) + REFLET + s.slice(b); else console.warn('pc-rendu : le nuanceur du Grenier a changé, métaux simples');
      /* palette plus posée que le grenier : couleurs un peu rabattues */ s = s.replace('float nl = dot(n, uSoleil)', 'c = mix(vec3(dot(c, vec3(.30, .59, .11))), c, .80); float nl = dot(n, uSoleil)');
      if (G) { const d = s.indexOf('vec3 dehors('), e = s.indexOf('vec3 ciel('), i = s.indexOf('vec3 a = abs(n);', s.indexOf('vec3 motif(')); if (d > 0 && e > d && i > 0) { s = s.slice(0, d) + G.dehors + '\n' + s.slice(e); const j = s.indexOf('vec3 motif('), l = s.indexOf('vec3 a = abs(n);', j); s = s.slice(0, j) + G.avant + s.slice(j, l) + G.motif + s.slice(l); } else console.warn('pc-rendu : murs peints non branchés'); } m.fragmentShader = s; }
    V.camera.derive = false; V.lampes.length = 0; PC.prise.brancher(V.gl);
    const taille = V.taille; V.taille = (l, h) => { taille(l, h); if (l) { RENDU.l = l; RENDU.h = h; } };
    return V; },
  /* les nuanceurs communs partent à la compilation dès l'ouverture, pendant que la pièce se construit */
  compiler() { const V = RENDU.V, sc = new T.Scene(), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); for (const k in V.mats) for (const lot of k.startsWith('os') || k.startsWith('ombre') ? [false] : [true]) { const m = new T.Mesh(g, V.mats[k]); if (lot && PC.allege) { m.isBatchedMesh = true; m._matricesTexture = m._indirectTexture = m._colorsTexture = null; } sc.add(m); } try { V.gl.compile(sc, V.persp); } catch (e) { console.warn('compiler', e.message); } },
  tons() { const V = RENDU.V, U = V.U; V.regler({ heure: 10 }); U.uTonJour.value.set(1.03, 1.015, .975); U.uTonOmbre.value.set(.84, .83, .84); U.uTonSoleil.value.set(1.13, 1.08, .95); U.uFond.value.set(.80, .76, .68); for (const l of V.lampes) l.p = l.f == null ? 1 : l.f; V.perdreTout(); },
  image(dt) { const V = RENDU.V; PC.pas.faire(dt); if (!RENDU.plein) placer(V.scene); if (RENDU.plein) { RENDU.plein(dt); return; } V.dessiner(dt); if (PC.avance) PC.avance.pas(dt); mesurer(); for (const fn of RENDU.apres) fn(dt, V); },
  /* arêtes douces : la normale de chaque sommet devient la moyenne des faces voisines, si l'angle est faible */
  solideLisse(s, seuil) { seuil = seuil == null ? .64 : seuil; const g = s.geometrie, P = g.position, N = g.normale, n = P.length / 3, M = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 400) + '|' + Math.round(P[i * 3 + 1] * 400) + '|' + Math.round(P[i * 3 + 2] * 400); let L = M.get(k); if (!L) M.set(k, L = []); L.push(i); }
    const Q = new Int8Array(N); for (const L of M.values()) { if (L.length < 2) continue; for (const i of L) { const a = N[i * 4], b = N[i * 4 + 1], c = N[i * 4 + 2]; let x = 0, y = 0, z = 0; const vus = []; for (const j of L) { const d = N[j * 4], e = N[j * 4 + 1], f = N[j * 4 + 2]; if ((a * d + b * e + c * f) / 16129 < seuil) continue; if (vus.some((q) => (q[0] * d + q[1] * e + q[2] * f) / 16129 > .998)) continue; vus.push([d, e, f]); x += d; y += e; z += f; } const l = 127 / (Math.hypot(x, y, z) || 1); Q[i * 4] = Math.round(x * l); Q[i * 4 + 1] = Math.round(y * l); Q[i * 4 + 2] = Math.round(z * l); } } g.normale = Q; return s; },
  maillage(s) { const V = RENDU.V, g = s.geometrie, a = new T.BufferGeometry(), b = new T.BufferGeometry(); for (const [k, t] of [['position', 3], ['normale', 4], ['trait', 4], ['couleur', 4], ['matiere', 4]]) { const q = new T.BufferAttribute(g[k], t, t === 4); a.setAttribute(k, q); b.setAttribute(k, q); } a.setIndex(new T.BufferAttribute(g.index, 1)); b.setIndex(new T.BufferAttribute(g.indexTrait, 1)); const G = new T.Group(), m = new T.Mesh(a, V.mats.fixe), t = new T.Mesh(b, V.mats.fixeTrait); m.frustumCulled = t.frustumCulled = false; t.renderOrder = 1; G.add(m, t); return G; },
};
})(typeof window !== 'undefined' ? window : globalThis);
