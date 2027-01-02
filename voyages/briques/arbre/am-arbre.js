/* Arbre-Monde — am-arbre.js : la page. Les fenêtres d'une même écorce, l'œil du joueur (glisser, s'approcher, toquer), la boucle, la qualité.
   const a = await AM.ouvrir(hote, { racine: 'logis/' }) : la première fenêtre ; les voisines se préparent pendant qu'on regarde.
   D'une fenêtre à l'autre, l'œil glisse le long de l'écorce (les deux logis sont dessinés ensemble) : ni écran ni coupure. */
(function () {
  'use strict';
  const AM = window.AM, { borne, mele, lis } = AM;
  // les fenêtres, de gauche à droite : dossier, habitants, leur vie
  AM.FENETRES = [
    { n: 'blaireau', corps: ['blaireau'], vie: (sc, c, son) => { c[0].montrer('noeud', false); return AM.Blaireau(sc, c[0], son); } },
    { n: 'cloison', corps: ['loutre', 'mousse'], vie: (sc, c, son) => { c[0].montrer('fleur', false); c[1].montrer('echarpe', false); return AM.Cloison(sc, c, son); } },
    { n: 'nouks', corps: ['corail', 'turquoise', 'miel', 'gros'], vie: (sc, c, son) => AM.Nouks(sc, c, son) },
  ];
  const ECART = 2;      // d'un centre de fenêtre au suivant, en demi-largeurs d'image
  AM.ouvrir = async (hote, o = {}) => {
    const cv = hote.querySelector('canvas') || hote.appendChild(document.createElement('canvas')), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('WebGL 2 absent');
    const ec = o.ecran || (() => {}), racine = o.racine || 'logis/', son = AM.Son(), FE = AM.FENETRES, pretes = []; ec(.1);
    const prepare = async (i) => { const f = FE[i], d = racine + f.n + '/', sc = await AM.Scene(gl, d); if (i === 0) ec(.6); const corps = []; for (const n of f.corps) corps.push(AM.Corps.charger(gl, await AM.fichier(d + n + '.bin'))); return (pretes[i] = { n: f.n, sc, vie: f.vie(sc, corps, son) }); };
    const i0 = Math.max(0, FE.findIndex((f) => f.n === o.premiere)), p0 = await prepare(i0); ec(.9);
    const a = { sc: p0.sc, vie: p0.vie, i: i0, pretes, son, zoom: 1, zoomC: 1, x: 0, y: 0, xC: 0, yC: 0, suivi: 1, tire: 0, glisse: 0, palier: 0, ips: 60, n: 0, arret: false }; const PAL = [[1.5, 18], [1.5, 13], [1.25, 12], [1, 10], [.8, 8]]; a.PAL = PAL;
    const taille = () => { const r = Math.min(window.devicePixelRatio || 1, PAL[a.palier][0]), w = Math.max(2, Math.round(hote.clientWidth * r)), h = Math.max(2, Math.round(hote.clientHeight * r)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } for (const p of pretes) if (p) { p.sc.cadrer(w, h); p.sc.matrice(); p.sc.qualite = PAL[a.palier][1]; } }; taille(); window.addEventListener('resize', taille); window.addEventListener('orientationchange', () => setTimeout(taille, 300));
    // les voisines, sans gêner la première
    (async () => { for (let i = 0; i < FE.length; i++) if (!pretes[i]) { await new Promise((r) => setTimeout(r, o.attente === undefined ? 1800 : o.attente)); try { const p = await prepare(i); taille(); p.sc.vue = { x: 0, y: 0, zoom: 1 }; p.sc.matrice(); if (a.surVoisine) a.surVoisine(); } catch (e) { a.erreur = String(e); } } a.complet = 1; })();
    a.voisine = (s) => pretes[a.i + s];
    // glisser le long de l'écorce jusqu'à la fenêtre d'à côté (s = 1 à droite, −1 à gauche)
    a.vers = (s) => { const v = a.voisine(s); if (!v || a.glisse) return false; a.glisse = s; a.zoomC = 1; a.suivi = 0; son.jouer('ecorce'); return true; };

    // ---- l'œil
    const doigts = new Map(); let pince = 0, tap = null, dernier = 0, toque = null; const u = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    const plan = (q) => { const c = a.sc.cadre; return [c.x + (q[0] * 2 - 1) * c.kx, c.y + (1 - q[1] * 2) * c.ky]; }; const zMax = 2.5;
    cv.addEventListener('pointerdown', (e) => { try { cv.setPointerCapture(e.pointerId); } catch (_) {} son.ouvrir(); doigts.set(e.pointerId, u(e)); if (doigts.size === 1) { tap = { t: e.timeStamp, q: u(e), loin: 0 }; } else { tap = null; const [p, q] = [...doigts.values()]; pince = Math.hypot(p[0] - q[0], (p[1] - q[1]) * cv.height / cv.width); } });
    cv.addEventListener('pointermove', (e) => { const q = u(e); a.vie.doigt = [(q[0] * 2 - 1), (1 - q[1] * 2)]; const p = doigts.get(e.pointerId); if (!p) return; doigts.set(e.pointerId, q); if (a.glisse) return;
      if (doigts.size === 1) { const d = [(q[0] - p[0]), (q[1] - p[1])]; if (tap) { tap.loin += Math.hypot(d[0], d[1]); if (tap.loin < .015) return; } a.suivi = 0; a.repos = 0; const k = a.sc.cadre.kx, dx = -d[0] * 2 * k, lim = Math.max(0, .97 - k); let nx = a.xC + dx; if (a.tire) { a.tire += dx; if (a.tire * (a.tire - dx) <= 0) a.tire = 0; } else if (Math.abs(nx) > lim) { const s = Math.sign(nx); if (a.voisine(s)) a.tire = nx - s * lim; nx = s * lim; } if (!a.tire) a.xC = nx; a.yC += d[1] * 2 * a.sc.cadre.ky; }
      else if (doigts.size === 2) { const [m, n] = [...doigts.values()], l = Math.hypot(m[0] - n[0], (m[1] - n[1]) * cv.height / cv.width); if (pince > 0) { const k = borne(a.zoomC * l / pince, .92, zMax) / a.zoomC; const mi = plan([(m[0] + n[0]) / 2, (m[1] + n[1]) / 2]); a.zoomC *= k; a.xC = mi[0] + (a.xC - mi[0]) / k; a.yC = mi[1] + (a.yC - mi[1]) / k; a.suivi = 0; a.repos = 0; } pince = l; } });
    const coller = (q) => { if (a.zoomC > 1.35) { a.zoomC = 1; a.suivi = 1; } else { const m = plan(q); a.zoomC = 2; a.xC = m[0]; a.yC = m[1]; a.suivi = .6; } };
    const fin = (e) => { const q = u(e); doigts.delete(e.pointerId); pince = 0; if (a.tire && !doigts.size) { const s = Math.sign(a.tire); if (Math.abs(a.tire) > Math.min(.20, a.sc.cadre.kx * .28)) a.vers(s); } if (tap && e.type === 'pointerup' && tap.loin < .015 && e.timeStamp - tap.t < 450 && !a.glisse) { if (e.timeStamp - dernier < 330) { clearTimeout(toque); coller(q); dernier = 0; } else { dernier = e.timeStamp; toque = setTimeout(() => { a.vie.touche('vitre', q); a.toc = 1; }, 335); } } tap = null; }; cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); if (a.glisse) return; const q = plan(u(e)), k = borne(a.zoomC * Math.exp(-e.deltaY * .0012), .92, zMax) / a.zoomC; a.zoomC *= k; a.xC = q[0] + (a.xC - q[0]) / k; a.yC = q[1] + (a.yC - q[1]) / k; a.suivi = 0; a.repos = 0; }, { passive: false }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') a.vers(1); else if (e.key === 'ArrowLeft') a.vers(-1); });

    // ---- la boucle
    const peindre = (p) => { const v = p.vie; p.sc.image({ corps: v.nuit > .995 ? [] : v.corps, centres: v.centres(), objets: v.objets, get ombres() { return v.ombres; }, lueurs: v.lueurs, occ: v.occ() }); };
    a.dessiner = () => {
      const p = pretes[a.i], D = a.ecart || 0; p.sc.decale = D; p.sc.coupeEcran = null; const s = Math.sign(D), v = s && a.voisine(s); if (!v) { peindre(p); return; }
      // les deux logis côte à côte, chacun d'un côté de la couture de l'écorce
      p.sc.matrice(); const c = p.sc.cadre; v.sc.vue = { x: a.xV || 0, y: 0, zoom: a.zoom }; v.sc.decale = 0; v.sc.matrice(); v.sc.decale = c.x - s * ECART - v.sc.vue.x; v.sc.bouge = [0, 0]; const e = Math.round(((s - c.x) / c.kx * .5 + .5) * p.sc.w); const G = s > 0 ? p : v, H = s > 0 ? v : p;
      if (s > 0 ? e < p.sc.w : e > 0) { G.sc.coupeEcran = [0, borne(e, 0, p.sc.w)]; H.sc.coupeEcran = [borne(e, 0, p.sc.w), p.sc.w]; if (e > 0) peindre(G); if (e < p.sc.w) peindre(H); G.sc.coupeEcran = H.sc.coupeEcran = null; } else peindre(p);
    };
    a.pas = (dt) => {
      const vie = a.vie, sc = a.sc; vie.pas(dt); a.repos = (a.repos || 0) + dt; if (a.repos > 12 && !a.suivi) a.suivi = a.zoomC > 1.3 ? .6 : 1;
      // le glissement : au bout, la voisine devient la fenêtre qu'on regarde
      if (a.glisse) { const s = a.glisse, v = a.voisine(s); a.va = Math.min(1, (a.va || 0) + dt / 1.5); if (a.de === undefined) a.de = a.ecart || 0; const lim = Math.max(0, .97 - v.sc.cadre.kx); a.xV = -s * Math.min(lim, .97) * .5; const but = s * ECART + a.xV - sc.vue.x, k = lis(0, 1, a.va); a.ecart = mele(a.de, but, k); v.vie.pas(dt); if (a.va >= 1) { a.i += s; a.sc = v.sc; a.vie = v.vie; a.x = a.xC = a.xV; a.y = a.yC = 0; a.sc.vue = { x: a.x, y: 0, zoom: a.zoom }; a.glisse = a.va = a.tire = a.ecart = 0; a.de = undefined; a.suivi = 1; a.sc.decale = 0; if (a.surArrivee) a.surArrivee(); return; } }
      else { const but = a.tire && doigts.size ? a.tire * .75 : 0; if (!doigts.size) a.tire = 0; a.ecart = Math.abs((a.ecart || 0) - but) < 1e-3 ? but : mele(a.ecart || 0, but, 1 - Math.exp(-dt * 12)); }
      if (a.suivi && !a.glisse) { const c = sc.cadre, pr = (t) => { const e = AM.M4.pt(sc.VP, [t[0], t[1], t[2] + .09]); return [c.x + e[0] * c.kx, c.y + e[1] * c.ky]; }, T = vie.centres().map(pr), colle = a.zoomC > 1.3; let t = T[0], k = colle || c.kx < .5 ? 1 : .38; if (T.length > 1) { if (colle) t = T.reduce((m, q) => (Math.abs(q[0] - a.xC) < Math.abs(m[0] - a.xC) - .08 ? q : m)); else { t = [(T[0][0] + T[1][0]) / 2, 0]; k = .8; } } a.xC = mele(a.xC, t[0] * k, 1 - Math.exp(-dt * .9)); a.yC = mele(a.yC, colle ? t[1] + .05 : 0, 1 - Math.exp(-dt * .9)); }
      const w = 1 - Math.exp(-dt * 6); a.zoom = mele(a.zoom, a.zoomC, w); a.x = mele(a.x, a.xC, w); a.y = mele(a.y, a.yC, w); sc.vue = { x: a.x, y: a.y, zoom: a.zoom }; const q = sc.vue; if (sc.w) { sc.matrice(); a.xC = borne(a.xC, -1, 1); a.yC = borne(a.yC, -1, 1); if (Math.abs(q.x - a.x) > 1e-4) { a.x = q.x; a.xC = mele(a.xC, q.x, .3); } if (Math.abs(q.y - a.y) > 1e-4) { a.y = q.y; a.yC = mele(a.yC, q.y, .3); } }
      const re = 1 - Math.min(1, Math.abs(a.ecart || 0) * 2); sc.bouge = [(a.x * .16 + Math.sin(vie.T * .23) * .012) * re, (a.y * .08 + Math.sin(vie.T * .31) * .006) * re]; son.vitre(lis(1, 1.9, a.zoom)); if (a.surImage) a.surImage(dt);
    };
    let av = 0, cum = 0, im = 0; a.cadence = []; const tour = (t) => { if (a.arret) return; requestAnimationFrame(tour); if (a.enPause || document.hidden || gl.isContextLost()) { av = 0; return; } const dt = av ? Math.min(.1, (t - av) / 1000) : 1 / 60; if (av && dt < .0285 && a.limite !== 0) return; av = t; a.pas(dt); a.dessiner(); a.n++; if (a.n > 30 && !a.ecart) { cum += dt; im++; if (cum > 2.5) { a.ips = im / cum; a.cadence.push(Math.round(a.ips)); cum = im = 0; if (!a.fige) { if (a.ips < 22.5 && a.palier < PAL.length - 1) { a.palier++; taille(); } else if (a.ips > 32 && a.palier > 0 && a.limite === 0) { a.palier--; taille(); } } } } };
    // 30 images par seconde visées : régulier sur tablette, et les pantins y gagnent un air d'image par image
    a.lancer = () => requestAnimationFrame(tour); a.taille = taille; a.etat = () => ({ fenetre: pretes[a.i].n, acte: a.vie.acte, heure: a.vie.heure, zoom: a.zoom, palier: a.palier, ips: a.ips }); ec(1); return a;
  };
})();
