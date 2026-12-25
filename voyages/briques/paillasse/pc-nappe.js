/* Paillasse & Compagnie · pc-nappe.js : la nappe des réactions. Le moteur LBFX (liquides, mousses, flammes, fumées, arcs, étincelles) dessine dans une texture à fond transparent, posée dans la scène sur un plan debout qui fait toujours face à l'œil.
 *
 *  await PC.nappe.ouvrir(V, { qualite: 'moyenne'|'basse'|'haute', large: points de large, labo })   V : { gl, persp, camera } (celui du Grenier, ou l'équivalent du repaire, en centimètres). Une seule nappe : rappeler avec un autre V la fait changer de scène
 *  PC.nappe.cadrer({ x (centre) ou x0 (bord gauche), y0 (bas), l, h, z, sol })    le rectangle, en cm du monde ; sol = hauteur du plan de travail (y0 par défaut). Attend tout seul (0,6 s au plus) si quelque chose vole
 *  PC.nappe.poser(id, { modele (PC.verres) ou profil [[r, y]…], x, y, z, rz, ech, verre: true (dessine aussi le verre) | false, matiere, ordre, dessus }) · .bouger(id, { x, y, z, rz }) · .oter(id) · .vider()
 *  PC.nappe.contenu(id, contenu LBFX, { depuis }) · .infos(id) · .verser(a, b, mL/s) · .goutte(a, b, o) · .secouer(id, force)
 *  h = PC.nappe.effet(type, p)      p.z donné : x, y, z (et rayon, l, h, de, vers, cibles) sont en cm du monde et suivent la caméra ; sinon, coordonnées de la nappe. h.arreter(), h.regler(p), h.fini
 *  PC.nappe.versNappe(x, y, z) → { x, y, k (points par cm à cet endroit) } · PC.nappe.versMonde(px, py) → [x, y, z]
 *  À chaque image : PC.nappe.avancer(dt), puis APRÈS la scène PC.nappe.dessiner() (dos des verres, nappe, faces). Ne coûte plus rien quand rien ne vit : ni calcul ni dessin dans la texture ; et pas même le plan si elle est vide.
 *  PC.nappe.vit · PC.nappe.lueur : null | { x, y, z, couleur: [r, v, b], force } la plus forte lumière de l'instant · PC.nappe.lampe(l) : une lampe de V.lampes la suit, par paliers (le décor gardé n'est pas refait à chaque image)
 *  Bus : son { nom, force, x }, secousse { force, duree }, deborde { id, volume }
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, T = R.THREE;
const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }';
const FS = 'precision highp float; varying vec2 u; uniform sampler2D uT; uniform float uVoir; void main(){ vec4 c = texture2D(uT, u); if (c.a + c.r + c.g + c.b < .004) discard; vec2 b = smoothstep(vec2(0.), vec2(.03), u) * smoothstep(vec2(0.), vec2(.03), 1. - u); gl_FragColor = c * uVoir * b.x * b.y; }';
let V = null, t = null, fx = null, plan = null, scene = null, C = null, attend = null, capt = {}, calme = 0, vide = 1, ppc = 12, lampe = null, sale = true, sansSource = 0, vieux = '';
const recs = new Map(), suivis = new Set(), D = { x: 1, z: 0 }, N = { x: 0, z: 1 };
/* les particules, la mousse et l'air sont enfermés dans le moteur : on note l'exemplaire au moment où il le crée */
const guetter = (nom) => { const f = R.LBFX[nom]; if (!f || f._guet) return; const g = R.LBFX[nom] = function (...a) { const r = f.apply(this, a) || this; capt[nom] = r; return r; }; g.prototype = f.prototype; g._guet = f; };
const oeil = () => { const E = V.persp.matrixWorld.elements; return [E[12], E[13], E[14]]; };
const orienter = () => { const o = oeil(), a = o[0] - C.x, b = o[2] - C.z, n = Math.hypot(a, b) || 1; N.x = a / n; N.z = b / n; D.x = N.z; D.z = -N.x; };
const versNappe = (x, y, z) => { const o = oeil(), d = (C.x - o[0]) * N.x + (C.z - o[2]) * N.z, e = (x - o[0]) * N.x + (z - o[2]) * N.z, k = Math.abs(e) < 1e-3 ? 1 : d / e; const px = o[0] + (x - o[0]) * k, py = o[1] + (y - o[1]) * k, pz = o[2] + (z - o[2]) * k; return { x: ((px - C.x) * D.x + (pz - C.z) * D.z + C.l / 2) * ppc, y: (C.y0 + C.h - py) * ppc, k: ppc * k }; };
const versMonde = (x, y) => { const u = x / ppc - C.l / 2; return [C.x + D.x * u, C.y0 + C.h - y / ppc, C.z + D.z * u]; };
const avec = (fn) => t.avec(fn);
const E10 = 10; /* dessin du récipient : 10 points par cm */
/* le contour intérieur VU (un peu d'en haut), pas la coupe : le contenu descend jusqu'au vrai bord du verre */
const rangees = (P, r, ep, el) => { const h = P[P.length - 1][1], L = [], n = 72; const larg = (y) => { for (let i = 1; i < P.length; i++) if (P[i][1] >= y && P[i][1] > P[i - 1][1]) { const f = (y - P[i - 1][1]) / (P[i][1] - P[i - 1][1]); return P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f; } return P[P.length - 1][0]; }; const te = Math.tan(Math.max(.03, el)); let b0 = 0; for (let y = 0; y > -r * te; y -= .05) { let m = 0; for (let q = ep; q < h * .6; q += h / 160) { const a = larg(q) - ep, c = (q - y) / te; m = Math.max(m, a * a - c * c); } if (m <= 0) break; b0 = y; }
  for (let i = 0; i < n; i++) { const y = h - (h - b0 - .02) * i / (n - 1); let m = Math.pow(Math.max(.02, larg(Math.max(y, ep)) - ep), 2) * (y >= ep ? 1 : 0); for (let q = ep; q < h; q += h / 160) { const a = larg(q) - ep, c = (q - y) / te; if (q < h * .62) m = Math.max(m, a * a - c * c); } const w = Math.sqrt(Math.max(m, .0004)); L.push({ y: (h - y) * E10, xg: (r - w) * E10, xd: (r + w) * E10 }); } return { L, h }; };
const place = (q) => { const o = q.o, e = o.ech || 1, a = versNappe(o.x, o.y, o.z), c = Math.cos(o.rz || 0), s = Math.sin(o.rz || 0), b = versNappe(o.x - s * 4, o.y + c * 4, o.z); return { x: a.x, y: a.y, echelle: a.k * e / E10, angle: o.rz ? Math.atan2(b.x - a.x, a.y - b.y) : 0 }; };
const ENMONDE = (p) => { const q = Object.assign({}, p), m = (o) => { const a = versNappe(o.x, o.y, o.z == null ? p.z : o.z); return { x: a.x, y: a.y, k: a.k }; }; const c = m(p.x == null ? { x: C.x, y: C.y0, z: p.z } : p); if (p.x != null) { q.x = c.x; q.y = c.y; } for (const k of ['rayon', 'l', 'h']) if (p[k] != null) q[k] = p[k] * c.k; if (p.de) q.de = m(p.de); if (p.vers) q.vers = m(p.vers); if (p.cibles) q.cibles = p.cibles.map(m); if (q.ppc == null) q.ppc = c.k; delete q.z; return q; };
const NAP = PC.nappe = { pret: false, vit: false, lueur: null, mesure: { pas: 0, dessins: 0 }, voir: 1,
  async ouvrir(V2, o) { o = o || {}; V = V2; if (fx) return NAP; if (!R.LBFX || !R.LBFX.creer) throw new Error('PC.nappe : gl.js et les lb-fx-*.js manquent');
    PC.prise.brancher(V.gl); for (const n of ['_Particules', '_Mousse', '_Fluide']) guetter(n);
    const l = NAP.large = o.large || 1200; t = PC.prise.creer({ l, h: Math.round(l * .62), cssL: l, cssH: Math.round(l * .62) }); C = C || { x: 0, z: 0, l: 100, h: 62, y0: 90, sol: 92 }; ppc = l / C.l;
    avec(() => { fx = R.LBFX.creer(t, { qualite: o.qualite || 'moyenne', externe: true, labo: o.labo || 'serieux' }); });
    fx.sur('son', (e) => PC.bus.dire('son', { nom: e.type, force: e.intensite, x: e.x })); fx.sur('secousse', (e) => PC.bus.dire('secousse', { force: e.amplitude, duree: e.duree })); fx.sur('deborde', (e) => PC.bus.dire('deborde', e));
    plan = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: { uT: { value: t.texture }, uVoir: { value: 1 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor })); plan.frustumCulled = false; scene = new T.Scene(); scene.add(plan);
    /* les nuanceurs du moteur se compilent sans figer ; prêt quand son premier dessin laisse une trace dans son état */
    const t0 = performance.now(); while (performance.now() - t0 < 20000) { await new Promise((ok) => setTimeout(ok, 30)); const a = fx._etat.t; avec(() => fx.etape(.001)); if (fx._etat.t > a) break; }
    if (V.gl.compileAsync) await V.gl.compileAsync(scene, V.persp); NAP.fx = fx; NAP.toile = t; NAP.pret = true; NAP.cadrer(attend || C); attend = null; avec(() => fx.dessiner()); return NAP; },
  cadrer(o) { const c = { x: o.x != null ? o.x : o.x0 + o.l / 2, z: o.z, l: o.l, h: o.h || o.l * .62, y0: o.y0 }; c.sol = o.sol != null ? o.sol : c.y0; if (!fx) { C = c; attend = c; return; } if (NAP.vit && C && !o.tout_de_suite) { attend = c; attend.t = .6; return; }
    C = c; attend = null; ppc = NAP.large / C.l; const hc = Math.round(NAP.large * C.h / C.l); if (hc !== t.clientHeight) t.css(NAP.large, hc); orienter(); sale = true; vieux = ''; const s = versNappe(C.x, C.sol, C.z); avec(() => { fx.ambiance({ sol: s.y }); fx._etat.pxParCm = ppc; }); },
  poser(id, o) { if (recs.has(id)) NAP.oter(id); const M = o.modele ? PC.verres[o.modele] : null, P = o.profil || M.profil, ep = PC.verre ? PC.verre.EP : .16, r = Math.max(...P.map((q) => q[0])), g = rangees(P, r, ep, o.el == null ? .15 : o.el), q = { o: Object.assign({}, o), id, r, h: g.h }; recs.set(id, q); orienter(); const p = place(q);
    avec(() => fx.poserRecipient(id, Object.assign({ image: { l: 2 * r * E10, h: g.h * E10 }, profil: g.L, pivot: { x: r * E10, y: g.h * E10 }, cmParPx: (o.ech || 1) / E10, verre: o.matiere || 'clair', forme: o.forme || (M ? M.forme : 'autre'), z: o.ordre || 0, vueDessus: !!o.dessus }, p)));
    if (o.verre && M) q.lot = PC.verre.lot([Object.assign({}, q.o, { liquide: null })], 48); sale = true; return id; },
  bouger(id, d) { const q = recs.get(id); if (!q) return; Object.assign(q.o, d); q.bouge = true; if (q.lot) q.lot.reposer(0, Object.assign({}, q.o, { liquide: null })); },
  oter(id) { const q = recs.get(id); if (!q) return; recs.delete(id); if (q.lot) q.lot.detruire(); avec(() => fx.retirerRecipient(id)); sale = true; },
  vider() { for (const id of [...recs.keys()]) NAP.oter(id); for (const s of suivis) s.h.arreter(); suivis.clear(); const E = fx._etat; E.effets.forEach((o) => { o.fini = true; if (o.fin) o.fin(); }); E.effets = []; E.filets = {}; E.gouttes = []; E.flaques = []; E.suies = []; E.ondes = []; E.flash = 0; E.piece = [0, 0, 0]; avec(() => { for (const n in capt) if (capt[n].vider) capt[n].vider(); }); sale = true; },
  contenu(id, c, o) { avec(() => fx.contenu(id, c, o)); calme = 0; }, infos: (id) => fx.infos(id), ambiance(o) { avec(() => fx.ambiance(o)); sale = true; },
  verser(a, b, q) { calme = 0; return fx.verser(a, b, q); }, goutte(a, b, o) { calme = 0; return fx.goutte(a, b, o); }, secouer(id, k) { calme = 0; fx.secouer(id, k); },
  effet(type, p) { p = p || {}; calme = 0; let h; const zz = p.z != null ? p.z : p.de && p.de.z != null ? p.de.z : p.vers && p.vers.z; if (zz != null && p.z == null) p = Object.assign({ z: zz }, p); const m = p.z != null; avec(() => { h = fx.effet(type, m ? ENMONDE(p) : p); }); if (!m) return h; const s = { p: Object.assign({}, p), h, vu: '' }; suivis.add(s); return { get fini() { return h.fini; }, arreter() { suivis.delete(s); h.arreter(); }, regler(q) { Object.assign(s.p, q); s.vu = ''; h.regler(ENMONDE(s.p)); calme = 0; } }; },
  versNappe(x, y, z) { orienter(); return versNappe(x, y, z); }, versMonde, get cadre() { return C; },
  lampe(l) { lampe = l; if (l) l.p = l.f = 0; },
  avancer(dt) { if (!NAP.pret) return; if (attend) { attend.t = (attend.t == null ? 0 : attend.t) - dt; if (!NAP.vit || attend.t <= 0) { const a = attend; attend = null; NAP.cadrer(Object.assign(a, { tout_de_suite: true })); } }
    const E = fx._etat; orienter(); /* tout suit la caméra : une place qui bouge de plus d'un tiers de point redemande une image */
    for (const q of recs.values()) { const p = place(q), c = (p.x * 3 | 0) + ',' + (p.y * 3 | 0) + ',' + (p.echelle * 3e3 | 0) + ',' + (p.angle * 1e3 | 0); if (c !== q.vu) { q.vu = c; fx.majRecipient(q.id, p); sale = true; if (q.bouge) { q.bouge = false; calme = 0; } } }
    for (const s of suivis) { if (s.h.fini) { suivis.delete(s); continue; } const a = versNappe(s.p.x == null ? C.x : s.p.x, s.p.y == null ? C.y0 : s.p.y, s.p.z), c = (a.x * 3 | 0) + ',' + (a.y * 3 | 0); if (c !== s.vu) { s.vu = c; s.h.regler(ENMONDE(s.p)); sale = true; } }
    let vit = E.effets.length > 0 || E.gouttes.length > 0 || E.ondes.length > 0 || E.flash > .01 || (capt._Particules && capt._Particules.n > 0) || (capt._Mousse && capt._Mousse.n > 0 && E.effets.length > 0); for (const id in E.filets) { const f = E.filets[id]; if (f.debit > 0 || f.pts.length) vit = true; }
    for (const k in E.recs) { const r = E.recs[k]; if (r.actif > 0 || r.bulles.length || r.osc || r.lumi || r.fondu || r.agitation > .01 || r.precSusp > .002 || (r.T > 45 && r.vol > .5)) vit = true; }
    /* l'air de la pièce : quand plus rien ne souffle depuis six secondes, il est rendu au calme */
    const air = capt._Fluide; if (air && !air.vide) { sansSource = E.sources.length ? 0 : sansSource + dt; if (sansSource > 6) { avec(() => air.vider()); sale = true; } else vit = true; }
    calme = vit ? 0 : calme + dt; NAP.vit = calme < .4; if (NAP.vit) { avec(() => fx.etape(dt)); NAP.mesure.pas++; sale = true; }
    vide = !recs.size && !NAP.vit && !E.flaques.length && !E.suies.length ? 1 : 0;
    /* la lumière de l'instant */
    let L = null; if (NAP.vit) for (const q of E.lumDyn) if (!L || q.k * q.r > L.k * L.r) L = q; if (L && L.k > .02) { const p = versMonde(L.x, L.y); NAP.lueur = { x: p[0], y: p[1], z: p[2], couleur: L.c, force: L.k, rayon: L.r / ppc }; } else NAP.lueur = null;
    if (lampe) { const f = NAP.lueur ? Math.min(1.2, NAP.lueur.force * 1.4) : 0; lampe.vise = (lampe.vise || 0) + (f - (lampe.vise || 0)) * (1 - Math.exp(-dt * (f > (lampe.vise || 0) ? 9 : 3))); const p = Math.round(lampe.vise * 6) / 6; if (NAP.lueur) { lampe.x = NAP.lueur.x; lampe.y = NAP.lueur.y; lampe.z = NAP.lueur.z; const m = Math.max(...NAP.lueur.couleur, .01); lampe.c = NAP.lueur.couleur.map((v) => v / m); } lampe.p = lampe.f = p; }
    if (sale && !vide && !NAP.muette) { sale = false; avec(() => fx.dessiner()); NAP.mesure.dessins++; } },
  dessiner() { if (!NAP.pret || vide || !NAP.voir) return; const L = []; for (const q of recs.values()) if (q.lot) L.push(q); const o = oeil(); L.sort((a, b) => Math.hypot(b.o.x - o[0], b.o.z - o[2]) - Math.hypot(a.o.x - o[0], a.o.z - o[2]));
    for (const q of L) { q.lot.dessiner(V, 'rien'); q.lot.maille.geometry.setDrawRange(0, q.lot.dos); V.gl.render(q.lot.scene, V.persp); }
    plan.matrixAutoUpdate = false; plan.matrix.set(D.x * C.l, 0, N.x, C.x, 0, C.h, 0, C.y0 + C.h / 2, D.z * C.l, 0, N.z, C.z, 0, 0, 0, 1); plan.matrixWorld.copy(plan.matrix); plan.matrixWorldNeedsUpdate = false; plan.material.uniforms.uVoir.value = NAP.voir; V.gl.render(scene, V.persp);
    for (const q of L) { q.lot.maille.geometry.setDrawRange(q.lot.dos, 1e9); V.gl.render(q.lot.scene, V.persp); } },
  /* quitter le lieu : la grande cible est rendue ; ouvrir() la refait */
  fermer() { if (!fx) return; NAP.vider(); try { avec(() => fx.detruire(true)); } catch (e) { console.warn(e); } t.detruire(); fx = t = null; NAP.pret = false; capt = {}; },
};
if (PC.bus) PC.bus.ecouter('contexte:rendu', () => { if (!fx) return; const q = [...recs.values()], v = V, c = C; recs.clear(); suivis.clear(); fx = t = null; capt = {}; NAP.pret = false; NAP.ouvrir(v, { large: NAP.large }).then(() => { NAP.cadrer(c); for (const r of q) NAP.poser(r.id, r.o); }); });
})(typeof window !== 'undefined' ? window : globalThis);
