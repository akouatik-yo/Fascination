/* Paillasse & Compagnie · pc-coquille.js : l'assemblage. Prépare tout par tranches, tient la boucle, les trois boutons (Retour, Plein écran, Son), l'adresse, la mesure.
 *  PC.coquille.demarrer() → Promise · .image(dt) une image (essais) · .etapes [[nom, ms depuis le départ]] · .manque [ce qui n'est pas là] · .mesurer() → tableau
 *  Chaque coin se monte à part : si son fichier manque ou échoue, la page s'ouvre sans lui (PC.coquille.manque le dit).
 *  Adresses : #paillasse (l'ouverture) #microscopes #etuve #cuisine #repaire. Essais : ?pas (pas de boucle) ?mesure ?q=eco|normal|beau ?garder
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, GR = R.GR, $ = (i) => document.getElementById(i), h = () => performance.now();
const err = R.err = R.err || []; addEventListener('error', (e) => { if (e.message) err.push(e.message); }); addEventListener('unhandledrejection', (e) => err.push(String(e.reason && e.reason.stack || e.reason)));
const Q = new URLSearchParams(location.search), CO = PC.coquille = { etapes: [], manque: [], lent: [] }; let V, O = null, A = null, S = null, rep = null, K = null, sPas = null, oPas = [], verresMicro = null, avant = 0, boucle = !Q.has('pas'), t0 = 0;
const note = (n) => CO.etapes.push([n, Math.round(h() - t0)]), TOTAL = 40, dire = (k) => PC.prepare('paillasse', Math.min(TOTAL - 1, Math.round(k * TOTAL)), TOTAL);
/* un coin à la fois ; un échec n'arrête pas les autres */
const tenter = async (nom, fn, ok) => { if (!ok) { CO.manque.push(nom); return null; } try { const r = await fn(); note(nom); await PC.souffle(); return r === undefined ? true : r; } catch (e) { console.error(nom, e); err.push(nom + ' : ' + (e.stack || e.message)); CO.manque.push(nom); return null; } };
const petit = () => Math.min(innerHeight, innerWidth) < 480;

/* ═════════ le montage ═════════ */
const monter = async () => { const P = PC.piece, OU = PC.ouverture, L = PC.lieux; P.base = R.PC_BASE || ''; if (R.MCIMAGES) { R.MCIMAGES.base = R.MC_BASE || '../microcosmes/'; const M = R.PC_MC_IMAGES; if (M) { const c = R.MCIMAGES.charger; R.MCIMAGES.charger = (u, r) => { if (!M[u]) return c(u, r); const b = R.MCIMAGES.base; R.MCIMAGES.base = ''; try { return c(M[u], r); } finally { R.MCIMAGES.base = b; } }; } }
  L.avantPiece(); dire(.02); await PC.souffle();
  V = CO.V = R.V = PC.rendu.ouvrir($('c'), { qualite: Q.get('q') || 'normal', auto: !Q.has('q') && !Q.has('pas'), garder: Q.has('garder') }); note('contexte'); dire(.05); await PC.souffle();
  /* ce que l'ouverture, la table et l'étuve remplacent dans le plan */
  const micro = !!(PC.microscope && PC.optique), etuve = !!(PC.etuve && PC.ETUVE_CUITE && PC.SOURCES_CULTURES && R.CUR_RENDU), T = PC.TABLE; const sauf = [].concat(OU ? OU.SAUF : [], micro ? ['m-droit'] : [], etuve ? ['m-etuve'] : [], PC.cuisine && PC.cuisine.monter ? PC.cuisine.SAUF || [] : []);
  await P.monter(V, { sauf, hors: T ? T.sauf : null, poses: T ? T.poses : [] }); note('pièce'); dire(.18);
  await tenter('peintures', () => P.peintures(V), true); dire(.22);
  await tenter('traces', () => PC.traces.monter(V, { base: P.base, planches: PC.PLANCHES }), PC.traces); dire(.26);
  /* la cuisine prend les bornes de la caméra pour elle : on les lui reprend, PC.lieux les lui prête quand on y est */
  K = CO.K = await tenter('cuisine', async () => { const C = PC.cuisine, B = Object.assign({}, GR.PIECE.bornes); try { if (!C.monter) { await C.voir(V, { base: P.base }); return null; } if (C.cadrer) C.cadrer(innerWidth, innerHeight); return await C.monter(V, { base: P.base }); } finally { Object.assign(GR.PIECE.bornes, B); } }, PC.cuisine); if (K && !K.dessiner) K = CO.K = null; dire(.30);
  V.lampes.push({ x: 420, y: 120, z: 57, r: 190, c: [1, .66, .34], f: .6 }); if (!etuve) V.lampes.push({ x: 70, y: 110, z: -120, r: 150, c: [1, .62, .28], f: .5 });
  /* l'îlot : on retient les verres posés pour que la main puisse les prendre */
  O = CO.O = await tenter('ouverture', async () => { const aj = PC.pas.ajouter; PC.pas.ajouter = (fn) => { oPas.push(fn); return () => {}; }; const lot = PC.verre.lot, tous = []; PC.verre.lot = (p, n) => { const r = lot(p, n); tous.push({ poses: p, lot: r }); return r; }; try { const o = await OU.monter(V, { seule: !Q.has('pas') }); CO.verres = tous.find((q) => q.lot === o.verres) || null; return o; } finally { PC.verre.lot = lot; PC.pas.ajouter = aj; } }, OU && PC.reactions); dire(.36);
  A = CO.A = await tenter('microscope', async () => { const a = await PC.microscope.poser(V, { x: -196, y: 82, z: 96, ry: 1.12, cote: petit() ? 760 : 900 });
    if (T) { PC.microscope.lames(V, T.lames, 82); verresMicro = PC.verre.lot(T.verres.map((q) => P.verre(Object.assign({ y: 82 }, q), q.liquide || null)), 56); const f = GR.forme(); f.lisse(true); for (const q of T.verres) { const id = 'p-' + q.modele.slice(2), M = PC.verres[id], hh = M.h * q.ech, r = PC.verre.rayon(id, M.h * .97) * q.ech; f.tour([[r * .92, hh - 1.5 * q.ech], [r * 1.02, hh], [r * 1.12, hh + 1.0 * q.ech], [r, hh + 1.15 * q.ech]], { x: q.x, y: 82, z: q.z, cotes: 24, couleur: '#b98d5c' }); } V.lot('bouchons').mettre('a', { solide: f.fin(), m: null }); }
    V.lampes.push({ x: -150, y: 142, z: 172, r: 165, c: [1, .92, .78], f: .5 }); if (PC.optiques) for (const id in PC.optiques.postes) if (id !== 'droit' && PC.optiques.postes[id].lampe) V.lampes.push(PC.optiques.postes[id].lampe); await a.O.charger('pret-droit-elodee'); PC.plongee.brancher(V, a); return a; }, micro); dire(.46);
  /* l'étuve : son pas et son dessin ne tournent à plein régime que devant elle */
  S = CO.S = await tenter('étuve', async () => { const aj = PC.pas.ajouter; PC.pas.ajouter = (fn, o) => { sPas = fn; return () => {}; }; try { return await PC.etuve.monter(V, { dire: (k) => dire(.46 + k * .22) }); } finally { PC.pas.ajouter = aj; } }, etuve); dire(.68);
  await tenter('encre du repaire', () => R.FC.preparerEncre(), PC.fou && R.FC);
  rep = CO.rep = await tenter('repaire', () => PC.lieux.couleursRepaire(async () => { const r = PC.fou.creer({ gl: V.gl, base: P.base, images: PC.IMAGES || {} }); await r.pret; r.taille(innerWidth, innerHeight, 1); r.pas(.016); await PC.souffle(); await Promise.race([Promise.all([V.gl.compileAsync(r.scene, r.camera), V.gl.compileAsync(r.effets, r.camera)]), new Promise((ok) => setTimeout(ok, 9000))]); return r; }), PC.fou && PC.fou.creer && R.FC); dire(.76);
  L.brancher(V, { O, A, S, K, rep }); surveiller(); taille(); L.ecrire(L.vues.paillasse); V.camera.viser(L.vues.paillasse, 0);
  await V.preparer((k) => dire(.76 + k * .14)); note('nuanceurs et envoi'); PC.rendu.tons(); if (O && O.tons) O.tons(V); L.eclairer();
  if (A) { await A.compilerDisque(); await PC.plongee.preparer(); note('plongée'); } dire(.93);
  /* chaque coin est dessiné une fois, à l'abri de l'écran d'attente : tout est envoyé à la carte avant le premier pas */
  PC.rendu.apres.push(dessiner); for (const id of ['piece', 'etuve', 'microscopes', 'console', 'hotte', 'cuisine', 'bibliotheque', 'paillasse']) { if (!L.connait(id)) continue; L.ecrire(L.vues[id]); L.courant = id; tout = true; image(.016); tout = false; await PC.souffle(); /* puis immobile : le décor gardé et les couches de verre se préparent ici, pas sous le doigt */ if (id !== 'hotte' && id !== 'bibliotheque') for (let i = 0; i < 8; i++) { image(.016); await PC.souffle(); } } if (rep) { const c = V.gl.domElement; rep.taille(PC.rendu.l, PC.rendu.h, c.width / PC.rendu.l); const g = PC.verre.U, tr = g.uTrait.value, en = g.uEncre.value.clone(); L.dessinerRepaire(.016); g.uTrait.value = tr; g.uEncre.value.copy(en); V.taille(); await PC.souffle(); } note('tour des coins'); L.courant = null; dire(.98); };
let tout = false;

/* ═════════ par-dessus le décor : le verre, les réactions, les cultures, l'image du microscope ═════════ */
/* de loin, l'étuve se passe de ses boîtes de verre et de ses duvets (six couches chacun) : on ne les voit pas, ils coûtaient 150 000 triangles à chaque image */
const verresEtuve = (oui) => { for (const p of S.liste) { if (p === S.tenu) continue; if (oui) { if (p._lot) { p.lot = p._lot; p._lot = null; } } else if (p.lot) { p._lot = p.lot; p.lot = null; } if (p.duvets) for (const q of p.duvets) q.layers.set(oui ? 0 : 5); } };
/* les ombres de ce qui bouge ne se refont que si quelque chose a bougé, ou l'œil */
let bouge = 3; const surveiller = () => { const Mo = V.mobile, poser = Mo.poser, D = Mo.D; Mo.poser = function (o, m) { const k = o * 16; for (let i = 0; i < 12; i++) if (Math.abs(D[k + i] - m[i]) > 2e-4) { bouge = 3; break; } return poser.call(this, o, m); }; }; const vue0 = new Float64Array(4), ombrer = () => { const c = V.camera.etat; if (Math.abs(c.x - vue0[0]) + Math.abs(c.y - vue0[1]) + Math.abs(c.z - vue0[2]) + Math.abs(c.dist - vue0[3]) > .02) { bouge = 3; vue0[0] = c.x; vue0[1] = c.y; vue0[2] = c.z; vue0[3] = c.dist; } if (V.ombresSales || V.mobile.sale) bouge = 3; V.passes.ombres = tout || bouge > 0; bouge--; };
const dessiner = (dt) => { const L = PC.lieux, ici = L.courant;
  if (S && (tout || (ici !== 'cuisine' && L.montre(99, 98, -215, 118)))) { const pres = tout || ici === 'etuve' || L.vers === 'etuve' && L.enRoute || S.porte > .01; if (pres !== S._pres) { S._pres = pres; verresEtuve(pres); } /* au-delà de 4,20 m l'étuve ne peint pas ses boîtes dans le décor gardé : on les lui fait dessiner en direct (PC.etuve.portee dira le jour où ce n'est plus utile) */ const G = V.decorGarde, m = G.mode, o = V.camera.oeil, l = Math.hypot(o.x - 99, o.y - 100, o.z + 223) > (PC.etuve.portee || 420); if (l && m === 'garde') G.mode = 'loin'; S.dessiner(dt, V); G.mode = m; }
  if (O && voitIlot()) O.dessiner(dt, V); else if (O && O.fond && ici !== 'cuisine') O.fond.dessiner(V, 'tout');
  if (K && (tout || V.camera.oeil.x > 320)) K.dessiner(dt, V);
  if (PC.gestes && PC.gestes.dessiner) PC.gestes.dessiner(dt, V);
  if (verresMicro && ici !== 'cuisine' && (tout || L.montre(-190, 95, 130, 95))) verresMicro.dessiner(V, 'tout');
  if (A) A.dessinerDisque(); };

/* ═════════ une image ═════════ */
/* l'îlot et la hotte ne se dessinent ni ne calculent que si on les voit (ou si leur pénombre doit encore se lever) */
const voitIlot = () => { const L = PC.lieux; if (tout) return true; return !PC.rendu.plein && V.camera.oeil.x < 320 && (L.montre(0, 110, 0, 135) || L.montre(250, 110, -175, 50)); };
let restS = 0; const image = CO.image = (dt) => { const L = PC.lieux; L.pas(dt); if (PC.gestes && PC.gestes.pas) PC.gestes.pas(dt);
  const auMicro = A && (L.courant === 'microscopes' || L.courant === 'console' || PC.plongee.etat !== 'dehors'); if (A && (auMicro || tout)) { PC.plongee.pas(dt); if (PC.optiques && PC.optiques.pas) PC.optiques.pas(dt); else { A.O.image(dt); A.pas(dt); } }
  if (oPas.length && (voitIlot() || O.or && (O.or.nuit > 0 || O.or.lampe && O.or.lampe.p > 0))) for (const fn of oPas) fn(dt);
  if (sPas) { if (L.courant === 'etuve' || L.vers === 'etuve' || S.porte > .01) sPas(dt); else { restS += dt; if (restS > .5 || tout) { sPas(Math.min(restS, .1)); restS = 0; } } }
  ombrer(); PC.rendu.image(dt); if (A && auMicro) PC.plongee.apres(); if (PC.sons && PC.sons.pas) PC.sons.pas(dt); if (CO.surTour) CO.surTour(dt); };
const tour = (t) => { if (!boucle) return; requestAnimationFrame(tour); const dt = Math.min(.1, Math.max(.001, (t - avant) / 1000 || .016)); avant = t; const a = h(); image(dt); const d = h() - a; if (d > 60) { CO.lent.push([Math.round(a - t0), Math.round(d), PC.lieux.courant || 'route']); if (CO.lent.length > 60) CO.lent.shift(); } };
const taille = () => { const l = innerWidth, hh = innerHeight; if (O && O.cadrer) O.cadrer(l, hh); if (S) { S.l = l; S.h = hh; } if (K && PC.cuisine.cadrer) PC.cuisine.cadrer(l, hh); V.taille(l, hh); if (A) { A.placer(l, hh); if (PC.plongee.etat === 'dedans') A.O.cadre(PC.plongee.cadre()); } if (rep && PC.rendu.plein === PC.lieux.dessinerRepaire) rep.taille(l, hh, V.gl.domElement.width / l); };

/* ═════════ les trois boutons, l'adresse ═════════ */
const retour = () => PC.lieux.retour(); R.voyagesBack = () => (CO.pret ? retour() : false);
const boutons = () => { $('pc-retour').onclick = () => { if (!retour()) { try { if (parent !== R) parent.postMessage({ voyages: 'retour' }, '*'); } catch (e) { /* seule */ } } };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (retour()) e.stopPropagation(); } });
  const pl = $('pc-plein'), D = document; if (!D.documentElement.requestFullscreen) pl.style.display = 'none'; pl.onclick = () => { if (D.fullscreenElement) D.exitFullscreen(); else D.documentElement.requestFullscreen().catch(() => {}); }; D.addEventListener('fullscreenchange', () => pl.setAttribute('aria-pressed', !!D.fullscreenElement));
  const so = $('pc-son'); so.onclick = () => { const on = so.getAttribute('aria-pressed') !== 'true'; so.setAttribute('aria-pressed', on); if (PC.sons) PC.sons.muet(!on); }; if (!PC.sons) so.style.display = 'none'; };
const cible = () => { const [k, v] = location.hash.slice(1).split('='); return { id: PC.lieux.connait(k) && k ? k : 'paillasse', v }; };

CO.demarrer = async () => { t0 = h(); dire(0);
  try { await monter(); } catch (e) { console.error(e); err.push(e.stack || String(e)); PC.prepare(null); return; }
  boutons(); addEventListener('resize', taille); PC.lieux.entrer = (id, de) => { if (PC.gestes && PC.gestes.lieu) return PC.gestes.lieu(id, de); }; PC.lieux.quitter = (de, vers) => { PC.lieux.vers = vers; if (PC.gestes && PC.gestes.partir) return PC.gestes.partir(de, vers); };
  if (PC.gestes) PC.gestes.brancher(V, { O, A, S, K, rep, verres: CO.verres, toile: $('c') }); if (PC.sons) PC.sons.brancher(V);
  avant = h(); if (boucle) requestAnimationFrame(tour); const c = cible(); const p = PC.lieux.aller(c.id, { vite: true, venu: 'piece' }); if (boucle) await p; else for (let i = 0; i < 12; i++) { image(.05); await PC.souffle(); }
  addEventListener('hashchange', () => { const q = cible(); if (q.id !== PC.lieux.courant) PC.lieux.aller(q.id); }); note('prêt'); PC.prepare(null); CO.pret = R.pret = true; if (R.PC_PREUVE || Q.has('mesure')) boutonMesurer(); };

/* ═════════ mesurer ═════════ */
const att = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
const essai = async (nom, prep, chaque, duree) => { await prep(); await att(.9); const T = []; let d = h(), n = 0; CO.surTour = (dt) => { const t = h(); T.push(t - d); d = t; if (chaque) chaque(dt, n++); }; await att(duree || 2.6); CO.surTour = null; const pire = Math.max(0, ...T); T.sort((a, b) => a - b); const moy = T.reduce((a, b) => a + b, 0) / (T.length || 1), gl = V.gl.getContext(), lire = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); boucle = false; await att(.08); lire(); let cpu = 0; const r = h(); for (let i = 0; i < 5; i++) { const q = h(); image(.016); cpu += h() - q; } V.gl.info.autoReset = false; V.gl.info.reset(); image(.016); const m = V.gl.info.render, info = [m.calls, Math.round(m.triangles / 1000)]; V.gl.info.autoReset = true; lire(); const s = h(); boucle = true; avant = h(); requestAnimationFrame(tour); return [nom, (1000 / moy).toFixed(0), (T[Math.floor(T.length * .95)] || 0).toFixed(0), pire.toFixed(0), ((s - r) / 6).toFixed(1), (cpu / 5).toFixed(1), ...info]; };
CO.mesurer = async () => { const L = PC.lieux, T = [], va = (id) => async () => { while (L.enRoute) await att(.1); if (L.courant !== id) await L.aller(id); }; const seule = O && O.seule; if (O) O.seule = false; CO.lent.length = 0;
  for (const [id, nom] of [['paillasse', 'L’ouverture'], ['piece', 'Toute la pièce'], ['microscopes', 'Le microscope'], ['console', 'Le balayage'], ['etuve', 'L’étuve'], ['bibliotheque', 'La bibliothèque'], ['cuisine', 'La cuisine'], ['repaire', 'Le repaire']]) { if (!L.connait(id)) { T.push([nom, 'absent', '', '', '', '', '', '']); continue; } T.push(await essai(nom, va(id))); if (id === 'paillasse' || id === 'piece') T.push(await essai('  je regarde autour de moi', async () => {}, (dt, n) => L.regarder(Math.sin(n * .05) * 9, 0))); }
  { await va('piece')(); let pire = 0, d = h(); CO.surTour = () => { const t = h(); pire = Math.max(pire, t - d); d = t; }; for (const id of ['paillasse', 'etuve', 'piece', 'cuisine', 'piece', 'repaire', 'bibliotheque', 'paillasse']) if (L.connait(id)) { await va(id)(); await att(.15); } CO.surTour = null; T.push(['Huit trajets d’un coin à l’autre', '', '', pire.toFixed(0), '', '', '', '']); }
  if (O) { O.seule = seule; T.push(await essai('La goutte tombe, les aiguilles poussent', async () => { O.lacher(); }, null, 4)); } const gl = V.gl.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); CO.tableau = T;
  $('pc-tab').innerHTML = '<table><tr>' + [innerWidth + ' × ' + innerHeight + ' × ' + devicePixelRatio, 'images/s', '95 % (ms)', 'pire (ms)', 'une image (ms)', 'calcul (ms)', 'appels', 'k triangles'].map((q) => '<td><b>' + q + '</b></td>').join('') + '</tr>' + T.map((l) => '<tr>' + l.map((q) => '<td>' + q + '</td>').join('') + '</tr>').join('') + '</table><p>Préparation : ' + CO.etapes.map((e) => e[0] + ' ' + e[1]).join(' · ') + ' ms<br>Images de plus de 60 ms de calcul : ' + (CO.lent.map((q) => q[1] + ' ms (' + q[2] + ')').join(', ') || 'aucune') + '<br>Toile ' + $('c').width + ' × ' + $('c').height + ' · manque : ' + (CO.manque.join(', ') || 'rien') + ' · erreurs : ' + (err.join(' | ').slice(0, 400) || 'aucune') + '<br>' + (x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '') + '</p>'; $('pc-tab').style.display = 'block'; return T; };
const boutonMesurer = () => { const b = document.createElement('button'), t = document.createElement('div'); b.id = 'pc-mes'; b.textContent = 'Mesurer'; t.id = 'pc-tab'; document.body.append(b, t); b.onclick = async () => { b.style.display = 'none'; await CO.mesurer(); }; t.onclick = () => { t.style.display = 'none'; b.style.display = ''; }; };
CO.taille = taille;
})(typeof window !== 'undefined' ? window : globalThis);
