/* Arbre-Monde — am-arbre.js : la page. Les fenêtres d'une même écorce, l'œil du joueur (glisser, s'approcher, toquer), la boucle, la qualité.
   const a = await AM.ouvrir(hote, { racine: 'logis/' }) : la première fenêtre ; les voisines se préparent pendant qu'on regarde.
   D'une fenêtre à l'autre, l'œil glisse le long de l'écorce (les deux logis sont dessinés ensemble) : ni écran ni coupure.
   Dehors (am-dehors.js) : l'arbre de loin, puis de près, où les fenêtres vivent déjà en petit ; on s'approche jusqu'à la vitre d'un seul
   mouvement. a.niveau = 'loin' | 'pres' | 'fenetre' ; a.reculer() fait un pas en arrière ; doigt posé immobile : l'écorce devient transparente. */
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
  /* le geste de la coupe : le doigt posé, immobile. L'écorce frémit au premier tiers de seconde, puis l'arbre s'ouvre. */
  const FREMIT = 300, OUVRE = 620;
  const frisson = (hote) => {
    let e = null;
    return (q) => {
      if (e) { e.remove(); e = null; }
      if (!q) return;
      e = document.createElement('div'); e.className = 'fremit'; e.style.left = q[0] * 100 + '%'; e.style.top = q[1] * 100 + '%';
      /* des veines d'écorce en cercles irréguliers, qui tremblent et s'élargissent */
      let h = '<svg viewBox="-60 -60 120 120" aria-hidden="true">';
      for (let k = 0; k < 3; k++) { let d = ''; for (let i = 0; i <= 40; i++) { const a = i / 40 * 2 * Math.PI, r = 18 + k * 13 + 3.2 * Math.sin(a * (5 + k) + k * 2) + 1.8 * Math.sin(a * 11 + k); d += (i ? 'L' : 'M') + (r * Math.cos(a)).toFixed(1) + ' ' + (r * .86 * Math.sin(a)).toFixed(1); } h += '<path d="' + d + '"/>'; }
      e.innerHTML = h + '</svg>'; hote.appendChild(e);
    };
  };
  AM.ouvrir = async (hote, o = {}) => {
    const cv = hote.querySelector('canvas') || hote.appendChild(document.createElement('canvas')), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('WebGL 2 absent');
    const ec = o.ecran || (() => {}), racine = o.racine || 'logis/', son = AM.Son(), FE = AM.FENETRES.filter((f) => !window.AM_FICHIERS || AM_FICHIERS[(o.racine || 'logis/') + f.n + '/image.webp']), pretes = [], J = (AM.Jour = AM.Journee()); ec(.1);
    const prepare = async (i) => { const f = FE[i], d = racine + f.n + '/', sc = await AM.Scene(gl, d); if (i === 0) ec(.6); const corps = []; for (const n of f.corps) corps.push(AM.Corps.charger(gl, await AM.fichier(d + n + '.bin'))); const p = (pretes[i] = { n: f.n, sc, vie: f.vie(sc, corps, son) }); J.ajoute(p.vie); return p; };
    const i0 = Math.max(0, FE.findIndex((f) => f.n === o.premiere)); let D = null; if (AM.Dehors && o.dehors !== false && (!window.AM_FICHIERS || AM_FICHIERS[racine + 'arbre/loin.json'])) { try { D = await AM.Dehors(gl, racine + 'arbre/'); ec(.5); } catch (e) { D = null; } } const p0 = await prepare(i0); ec(.9);
    const a = { jour: J, sc: p0.sc, vie: p0.vie, i: i0, pretes, son, D, niveau: D && !o.premiere ? 'loin' : 'fenetre', cam: [D ? D.V.loin.pres[0] : .5, .5, .5], camC: [D ? D.V.loin.pres[0] : .5, .5, .5], coupe: 0, coupeC: 0, zoom: 1, zoomC: 1, x: 0, y: 0, xC: 0, yC: 0, suivi: 1, tire: 0, glisse: 0, palier: 0, ips: 60, n: 0, arret: false }; const PAL = [[1.5, 18], [1.5, 13], [1.25, 12], [1, 10], [.8, 8]]; a.PAL = PAL;
    const taille = () => { const r = Math.min(window.devicePixelRatio || 1, PAL[a.palier][0]), w = Math.max(2, Math.round(hote.clientWidth * r)), h = Math.max(2, Math.round(hote.clientHeight * r)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } for (const p of pretes) if (p) { p.sc.cadrer(w, h); p.sc.matrice(); p.sc.qualite = PAL[a.palier][1]; } }; taille(); window.addEventListener('resize', taille); window.addEventListener('orientationchange', () => setTimeout(taille, 300));
    // les voisines, sans gêner la première
    (async () => { for (let i = 0; i < FE.length; i++) if (!pretes[i]) { await new Promise((r) => setTimeout(r, o.attente === undefined ? 1800 : o.attente)); try { const p = await prepare(i); taille(); p.sc.vue = { x: 0, y: 0, zoom: 1 }; p.sc.matrice(); if (a.surVoisine) a.surVoisine(); } catch (e) { a.erreur = String(e); } } a.complet = 1; })();
    a.voisine = (s) => pretes[a.i + s];
    // glisser le long de l'écorce jusqu'à la fenêtre d'à côté (s = 1 à droite, −1 à gauche)
    a.vers = (s) => { const v = a.voisine(s); if (!v || a.glisse || a.niveau !== 'fenetre') return false; a.glisse = s; a.zoomC = 1; a.suivi = 0; son.jouer('ecorce'); return true; };

    // ---- dehors : la caméra glisse sur l'image, en fractions de sa largeur
    const ratio = () => cv.width / cv.height, RI = () => D.V[a.niveau === 'loin' ? 'loin' : 'pres'].w / D.V[a.niveau === 'loin' ? 'loin' : 'pres'].h, zPlein = () => Math.min(.5, .5 * ratio() / RI()), tenir = (c) => { const z = borne(c[2], .03, zPlein()), k = z * RI() / ratio(); return [borne(c[0], z, 1 - z), borne(c[1], Math.min(.5, k), Math.max(.5, 1 - k)), z]; };
    const planD = (q) => [a.cam[0] + (q[0] * 2 - 1) * a.cam[2], a.cam[1] + (q[1] * 2 - 1) * a.cam[2] * RI() / ratio()];
    const rectDe = (i) => { const F = D.V.pres.fenetres[FE[i].n], p = pretes[i]; p.sc.plein = false; p.sc.decale = 0; p.sc.vue = { x: 0, y: 0, zoom: 1 }; p.sc.matrice(); const c = p.sc.cadre; return [F[0] + c.x * F[2], F[1] - c.y * F[2], c.kx * F[2]]; };
    // l'instant où la vue de près remplit l'écran : c'est là qu'on change d'image, sans que rien ne bouge
    const seuil = () => D.V.loin.pres[2] * 2 * Math.min(.5, .5 * ratio() / (D.V.pres.w / D.V.pres.h));
    const versPres = (c) => { const L = D.V.loin.pres; return [(c[0] - L[0]) / L[2] * .5 + .5, (c[1] - L[1]) / L[2] * .5 + .5, c[2] / L[2] * .5]; }, versLoin = (c) => { const L = D.V.loin.pres; return [L[0] + (c[0] - .5) * 2 * L[2], L[1] + (c[1] - .5) * 2 * L[2], c[2] * 2 * L[2]]; };
    // un seul mouvement jusqu'à la vitre (ou en arrière)
    const voler = (but, d, fini, libre) => { a.vol = { de: [...a.cam], but, t: 0, d, fini, libre }; };
    a.approcher = (i) => { if (a.vol || (i !== undefined && !pretes[i])) return false; if (a.niveau === 'loin') { const L = D.V.loin.pres; const F = i === undefined ? [L[0], L[1]] : D.V.loin.fenetres[FE[i].n], z = seuil() * .98, kx = Math.max(0, L[2] - z), ky = Math.max(0, L[2] - z * RI() / ratio()); voler([borne(F[0], L[0] - kx, L[0] + kx), borne(F[1], L[1] - ky, L[1] + ky), z], 1.5, () => { a.cam = tenirP(versPres(a.cam)); a.niveau = 'pres'; a.mix = 0; if (i !== undefined) a.approcher(i); }, 1); return true; } a.i = i; a.sc = pretes[i].sc; a.vie = pretes[i].vie; son.jouer('ecorce'); voler(rectDe(i), 1.7, () => { a.niveau = 'fenetre'; a.zoom = a.zoomC = 1; a.x = a.y = a.xC = a.yC = 0; a.suivi = 1; a.sc.vue = { x: 0, y: 0, zoom: 1 }; if (a.surArrivee) a.surArrivee(); }, 1); return true; };
    const tenirP = (c) => { const n = a.niveau; a.niveau = 'pres'; const r = tenir(c); a.niveau = n; return r; };
    a.reculer = () => { if (!D || a.vol || a.glisse) return false; if (a.niveau === 'fenetre') { const F = D.V.pres.fenetres[FE[a.i].n], c = a.sc.cadre; a.cam = [F[0] + c.x * F[2], F[1] - c.y * F[2], c.kx * F[2]]; a.niveau = 'pres'; a.zoomC = a.zoom = 1; son.jouer('ecorce', { v: .6 }); voler(tenir([F[0], F[1], Math.min(zPlein(), F[2] * 2.6)]), 1.5); if (a.surArrivee) a.surArrivee(); return true; } if (a.niveau === 'pres') { a.cam = versLoin(a.cam); a.niveau = 'loin'; a.mix = 1; voler(tenir([a.cam[0], .5, zPlein()]), 1.9); if (a.surArrivee) a.surArrivee(); return true; } return false; };
    const sousDoigt = (q) => { const p = planD(q), V_ = D.V[a.niveau]; for (let i = 0; i < FE.length; i++) { const F = V_.fenetres[FE[i].n]; if (F && Math.abs(p[0] - F[0]) < F[2] * .78 && Math.abs(p[1] - F[1]) < F[2] * .78) return i; } return -1; };
    const pasDehors = (dt) => {
      if (a.vol) { const v = a.vol; v.t += dt; const k = lis(0, 1, Math.min(1, v.t / v.d)), z = Math.exp(mele(Math.log(v.de[2]), Math.log(v.but[2]), k)), kz = Math.abs(v.de[2] - v.but[2]) > 1e-4 ? (z - v.de[2]) / (v.but[2] - v.de[2]) : k; a.cam = [mele(v.de[0], v.but[0], kz), mele(v.de[1], v.but[1], kz), z]; if (!v.libre) a.cam = tenir(a.cam); a.camC = [...a.cam]; if (v.t >= v.d) { a.vol = null; if (v.fini) v.fini(); a.camC = [...a.cam]; } }
      else { a.camC = tenir(a.camC); const w = 1 - Math.exp(-dt * 8); a.cam = tenir([0, 1, 2].map((i) => mele(a.cam[i], a.camC[i], w))); if (a.niveau === 'loin' && a.camC[2] < seuil() * 1.02 && !doigts.size) { a.cam = tenirP(versPres(a.cam)); a.camC = [...a.cam]; a.niveau = 'pres'; } }
      if (a.retour && !a.vol) a.retour(); a.mix = a.niveau === 'loin' ? lis(seuil() * 1.9, seuil() * 1.05, a.cam[2]) : 0; a.coupe = mele(a.coupe, a.coupeC, 1 - Math.exp(-dt * (a.coupeC ? 1.5 : 3))); a.T = (a.T || 0) + dt;
      // les fenêtres vivent déjà : une scène par image, chacune son tour
      const L = pretes.filter(Boolean); for (const p of L) p.du = (p.du || 0) + dt; if (L.length) { a.tour = ((a.tour || 0) + 1) % L.length; const p = L[a.tour]; let r = Math.min(.4, p.du); p.du = 0; while (r > 1e-3) { const s = Math.min(.05, r); p.vie.pas(s); r -= s; } p.sc.nuit *= J.lum; p.peindre = 1; }
      son.vitre(a.niveau === 'loin' ? -.62 : -.38, .4); son.dehors(1, dt); };
    const peindreDehors = () => { for (const p of pretes) if (p && p.peindre) { p.peindre = 0; const v = p.vie; p.sc.vignette(D.cible(D.ordre.indexOf(p.n)), { corps: v.nuit > .995 ? [] : v.corps, centres: v.centres(), objets: v.objets, get ombres() { return v.ombres; }, lueurs: v.lueurs, occ: v.occ() }); } D.dessiner(a.niveau, a.cam, { w: cv.width, h: cv.height, t: a.T || 0, autre: 'pres', lien: D.V.loin.pres, mix: a.mix, coupe: a.coupe, fremit: a.fremit && !a.coupeC ? 1 : 0, doigt: a.doigtD, lum: J.lum }); };

    // ---- l'œil
    const doigts = new Map(); let pince = 0, tap = null, dernier = 0, toque = null, tFremit = 0, retenu = null; const fremir = frisson(hote);
    const calme = () => { clearTimeout(a.tenu); clearTimeout(tFremit); fremir(null); a.fremit = 0; };
    /* un habitant sous le doigt ? (là, le geste est à lui) */
    const surHabitant = (q) => { const u_ = [q[0] * a.sc.w, q[1] * a.sc.h], ech = a.sc.h / (2 * a.sc.cadre.ky * a.sc.ty); return a.vie.centres().some((p) => { const e = a.sc.versEcran([p[0], p[1], p[2] + .04]); return Math.hypot(e[0] - u_[0], e[1] - u_[1]) < .27 * ech / e[2]; }); };
    /* depuis l'intérieur d'un logis : l'œil recule doucement pendant que l'arbre s'ouvre ; lever le doigt ramène */
    const ouvrirDepuis = (id) => {
      if (!D || !D.V.coupe || a.vol || a.glisse || a.niveau !== 'fenetre') return;
      const i = a.i, F = D.V.pres.fenetres[FE[i].n]; if (!F) return;
      retenu = { id, i, x: a.xC, y: a.yC, zoom: a.zoomC };
      a.reculer(); voler(tenirP([F[0], F[1], zPlein()]), 2.1);
      a.doigtD = [F[0], F[1]]; a.coupeC = 1; a.coupeVue = 1; tap = null; fremir(null); son.jouer('lumiere', { v: .6 });
    };
    const revenir = () => {
      const r = retenu; if (!r || a.vol) return;
      retenu = null; a.retour = null;
      if (a.approcher(r.i)) { const v = a.vol, fin_ = v.fini; v.d = 1.4; v.fini = () => { fin_(); a.zoom = a.zoomC = r.zoom; a.x = a.xC = r.x; a.y = a.yC = r.y; a.sc.vue = { x: r.x, y: 0, zoom: r.zoom }; }; }
    }; const u = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    const plan = (q) => { const c = a.sc.cadre; return [c.x + (q[0] * 2 - 1) * c.kx, c.y + (1 - q[1] * 2) * c.ky]; }; const zMax = 2.5;
    cv.addEventListener('pointerdown', (e) => { try { cv.setPointerCapture(e.pointerId); } catch (_) {} son.ouvrir(); doigts.set(e.pointerId, u(e)); if (doigts.size === 1) { tap = { t: e.timeStamp, q: u(e), loin: 0 }; calme(); const id = e.pointerId, dedans = a.niveau === 'fenetre';
      if (D && D.V.coupe && !a.vol && !a.glisse && !retenu && !(dedans && surHabitant(tap.q))) {
        const tenu = () => tap && tap.loin < (dedans ? .015 : .02) && doigts.size === 1 && !a.vol && !a.glisse;
        tFremit = setTimeout(() => { if (tenu()) { fremir(tap.q); a.fremit = 1; if (!dedans) a.doigtD = planD(tap.q); } }, FREMIT);
        a.tenu = setTimeout(() => { if (!tenu()) return calme(); if (dedans) ouvrirDepuis(id); else { a.doigtD = planD(tap.q); a.coupeC = 1; a.coupeVue = 1; son.jouer('lumiere', { v: .6 }); tap = null; } }, OUVRE);
      } } else { calme(); tap = null; const [p, q] = [...doigts.values()]; pince = Math.hypot(p[0] - q[0], (p[1] - q[1]) * cv.height / cv.width); } });
    cv.addEventListener('pointermove', (e) => { const q = u(e); a.vie.doigt = [(q[0] * 2 - 1), (1 - q[1] * 2)]; const p = doigts.get(e.pointerId); if (!p) return; doigts.set(e.pointerId, q); if (a.glisse || retenu) return;
      if (tap && Math.hypot(q[0] - tap.q[0], q[1] - tap.q[1]) > .02) calme();
      if (a.niveau !== 'fenetre') { if (a.vol) return; const k = RI() / ratio(); if (doigts.size === 1) { const d = [q[0] - p[0], q[1] - p[1]]; if (tap) { tap.loin += Math.hypot(d[0], d[1]); if (tap.loin < .02) return; } if (a.coupeC) return; a.camC[0] -= d[0] * 2 * a.cam[2]; a.camC[1] -= d[1] * 2 * a.cam[2] * k; } else if (doigts.size === 2) { const [m, n] = [...doigts.values()], l = Math.hypot(m[0] - n[0], (m[1] - n[1]) / ratio()); if (pince > 0) zoomD(pince / l, [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2]); pince = l; } return; }
      if (doigts.size === 1) { const d = [(q[0] - p[0]), (q[1] - p[1])]; if (tap) { tap.loin += Math.hypot(d[0], d[1]); if (tap.loin < .015) return; } a.suivi = 0; a.repos = 0; const k = a.sc.cadre.kx, dx = -d[0] * 2 * k, lim = Math.max(0, .97 - k); let nx = a.xC + dx; if (a.tire) { a.tire += dx; if (a.tire * (a.tire - dx) <= 0) a.tire = 0; } else if (Math.abs(nx) > lim) { const s = Math.sign(nx); if (a.voisine(s)) a.tire = nx - s * lim; nx = s * lim; } if (!a.tire) a.xC = nx; a.yC += d[1] * 2 * a.sc.cadre.ky; }
      else if (doigts.size === 2) { const [m, n] = [...doigts.values()], l = Math.hypot(m[0] - n[0], (m[1] - n[1]) * cv.height / cv.width); if (pince > 0) { if (D && a.zoomC <= .97 && l < pince) { a.reculer(); pince = 0; return; } const k = borne(a.zoomC * l / pince, .92, zMax) / a.zoomC; const mi = plan([(m[0] + n[0]) / 2, (m[1] + n[1]) / 2]); a.zoomC *= k; a.xC = mi[0] + (a.xC - mi[0]) / k; a.yC = mi[1] + (a.yC - mi[1]) / k; a.suivi = 0; a.repos = 0; } pince = l; } });
    const fin0 = (e, q) => { calme(); a.coupeC = 0; if (tap && e.type === 'pointerup' && tap.loin < .02 && e.timeStamp - tap.t < 450 && !a.vol) { const i = sousDoigt(tap.q); if (i >= 0) a.approcher(i); else if (a.niveau === 'loin') a.approcher(); } tap = null; };
    const coller = (q) => { if (a.zoomC > 1.35) { a.zoomC = 1; a.suivi = 1; } else { const m = plan(q); a.zoomC = 2; a.xC = m[0]; a.yC = m[1]; a.suivi = .6; } };
    // s'approcher ou reculer autour d'un point ; au-delà du bord, un pas en arrière ; tout près d'une fenêtre, on finit le chemin
    const zoomD = (f, q) => { const p = planD(q), z = a.camC[2] * f; if (a.niveau === 'pres' && f > 1 && z > zPlein() * 1.06) { a.reculer(); return; } const i = a.niveau === 'pres' && f < 1 ? sousDoigt([.5, .5]) : -1; if (i >= 0 && z < D.V.pres.fenetres[FE[i].n][2] * .80) { a.approcher(i); return; } a.camC = [p[0] + (a.camC[0] - p[0]) * f, p[1] + (a.camC[1] - p[1]) * f, z]; };
    const fin = (e) => { const q = u(e); doigts.delete(e.pointerId); pince = 0; calme(); if (retenu && retenu.id === e.pointerId) { a.coupeC = 0; a.retour = revenir; tap = null; revenir(); return; } if (a.niveau !== 'fenetre') { fin0(e, q); return; } if (a.tire && !doigts.size) { const s = Math.sign(a.tire); if (Math.abs(a.tire) > Math.min(.20, a.sc.cadre.kx * .28)) a.vers(s); } if (tap && e.type === 'pointerup' && tap.loin < .015 && e.timeStamp - tap.t < 450 && !a.glisse) { if (e.timeStamp - dernier < 330) { clearTimeout(toque); coller(q); dernier = 0; } else { dernier = e.timeStamp; toque = setTimeout(() => { a.vie.touche('vitre', q); a.toc = 1; }, 335); } } tap = null; }; cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); if (a.glisse || a.vol) return; if (a.niveau !== 'fenetre') { zoomD(Math.exp(e.deltaY * .0012), u(e)); return; } if (e.deltaY > 0 && a.zoomC < 1.01 && a.reculer()) return; const q = plan(u(e)), k = borne(a.zoomC * Math.exp(-e.deltaY * .0012), .92, zMax) / a.zoomC; a.zoomC *= k; a.xC = q[0] + (a.xC - q[0]) / k; a.yC = q[1] + (a.yC - q[1]) / k; a.suivi = 0; a.repos = 0; }, { passive: false }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') a.vers(1); else if (e.key === 'ArrowLeft') a.vers(-1); else if (e.key === 'Escape' || e.key === 'ArrowDown') a.reculer(); });

    // ---- la boucle
    const peindre = (p) => { const v = p.vie; p.sc.image({ corps: v.nuit > .995 ? [] : v.corps, centres: v.centres(), objets: v.objets, get ombres() { return v.ombres; }, lueurs: v.lueurs, occ: v.occ() }); };
    // en hauteur (téléphone debout), ce qui dépasse du logis, c'est l'arbre lui-même
    const sous = (c) => { const F = D.V.pres.fenetres[FE[a.i].n]; if (F) D.dessiner('pres', [F[0] + c.x * F[2], F[1] - c.y * F[2], c.kx * F[2]], { w: cv.width, h: cv.height, t: a.T || 0, autre: 'pres', lien: D.V.loin.pres, lum: J.lum }); };
    a.dessiner = () => {
      for (const p of pretes) if (p) p.sc.sousFond = D ? sous : null;
      if (a.niveau !== 'fenetre') { peindreDehors(); return; }
      const p = pretes[a.i], ec_ = a.ecart || 0; p.sc.decale = ec_; p.sc.coupeEcran = null; const s = Math.sign(ec_), v = s && a.voisine(s); if (!v) { peindre(p); return; }
      // les deux logis côte à côte, chacun d'un côté de la couture de l'écorce
      p.sc.matrice(); const c = p.sc.cadre; v.sc.vue = { x: a.xV || 0, y: 0, zoom: a.zoom }; v.sc.decale = 0; v.sc.matrice(); v.sc.decale = c.x - s * ECART - v.sc.vue.x; v.sc.bouge = [0, 0]; const e = Math.round(((s - c.x) / c.kx * .5 + .5) * p.sc.w); const G = s > 0 ? p : v, H = s > 0 ? v : p;
      if (s > 0 ? e < p.sc.w : e > 0) { G.sc.coupeEcran = [0, borne(e, 0, p.sc.w)]; H.sc.coupeEcran = [borne(e, 0, p.sc.w), p.sc.w]; if (e > 0) peindre(G); if (e < p.sc.w) peindre(H); G.sc.coupeEcran = H.sc.coupeEcran = null; } else peindre(p);
    };
    a.pas = (dt) => {
      J.pas(dt);
      if (a.niveau !== 'fenetre') { pasDehors(dt); if (a.surImage) a.surImage(dt); return; }
      const vie = a.vie, sc = a.sc; vie.pas(dt); a.T = (a.T || 0) + dt; sc.nuit *= J.lum; a.repos = (a.repos || 0) + dt; if (a.repos > 12 && !a.suivi) a.suivi = a.zoomC > 1.3 ? .6 : 1;
      // le glissement : au bout, la voisine devient la fenêtre qu'on regarde
      if (a.glisse) { const s = a.glisse, v = a.voisine(s); a.va = Math.min(1, (a.va || 0) + dt / 1.5); if (a.de === undefined) a.de = a.ecart || 0; const lim = Math.max(0, .97 - v.sc.cadre.kx); a.xV = -s * Math.min(lim, .97) * .5; const but = s * ECART + a.xV - sc.vue.x, k = lis(0, 1, a.va); a.ecart = mele(a.de, but, k); v.vie.pas(dt); v.sc.nuit *= J.lum; if (a.va >= 1) { a.i += s; a.sc = v.sc; a.vie = v.vie; a.x = a.xC = a.xV; a.y = a.yC = 0; a.sc.vue = { x: a.x, y: 0, zoom: a.zoom }; a.glisse = a.va = a.tire = a.ecart = 0; a.de = undefined; a.suivi = 1; a.sc.decale = 0; if (a.surArrivee) a.surArrivee(); return; } }
      else { const but = a.tire && doigts.size ? a.tire * .75 : 0; if (!doigts.size) a.tire = 0; a.ecart = Math.abs((a.ecart || 0) - but) < 1e-3 ? but : mele(a.ecart || 0, but, 1 - Math.exp(-dt * 12)); }
      if (a.suivi && !a.glisse) { const c = sc.cadre, pr = (t) => { const e = AM.M4.pt(sc.VP, [t[0], t[1], t[2] + .09]); return [c.x + e[0] * c.kx, c.y + e[1] * c.ky]; }, T = vie.centres().map(pr), colle = a.zoomC > 1.3; let t = T[0], k = colle || c.kx < .5 ? 1 : .38; if (T.length > 1) { if (colle) t = T.reduce((m, q) => (Math.abs(q[0] - a.xC) < Math.abs(m[0] - a.xC) - .08 ? q : m)); else { t = [(T[0][0] + T[1][0]) / 2, 0]; k = .8; } } a.xC = mele(a.xC, t[0] * k, 1 - Math.exp(-dt * .9)); a.yC = mele(a.yC, colle ? t[1] + .05 : 0, 1 - Math.exp(-dt * .9)); }
      const w = 1 - Math.exp(-dt * 6); a.zoom = mele(a.zoom, a.zoomC, w); a.x = mele(a.x, a.xC, w); a.y = mele(a.y, a.yC, w); sc.vue = { x: a.x, y: a.y, zoom: a.zoom }; const q = sc.vue; if (sc.w) { sc.matrice(); a.xC = borne(a.xC, -1, 1); a.yC = borne(a.yC, -1, 1); if (Math.abs(q.x - a.x) > 1e-4) { a.x = q.x; a.xC = mele(a.xC, q.x, .3); } if (Math.abs(q.y - a.y) > 1e-4) { a.y = q.y; a.yC = mele(a.yC, q.y, .3); } }
      const re = 1 - Math.min(1, Math.abs(a.ecart || 0) * 2); sc.bouge = [(a.x * .16 + Math.sin(vie.T * .23) * .012) * re, (a.y * .08 + Math.sin(vie.T * .31) * .006) * re]; son.vitre(lis(1, 1.9, a.zoom)); son.dehors(.28 * (1 - lis(1, 1.7, a.zoom)), dt); if (a.surImage) a.surImage(dt);
    };
    let av = 0, cum = 0, im = 0; a.cadence = []; const tour = (t) => { if (a.arret) return; requestAnimationFrame(tour); if (a.enPause || document.hidden || gl.isContextLost()) { av = 0; return; } const dt = av ? Math.min(.1, (t - av) / 1000) : 1 / 60; if (av && dt < .0285 && a.limite !== 0) return; av = t; a.pas(dt); a.dessiner(); a.n++; if (a.n > 30 && !a.ecart) { cum += dt; im++; if (cum > 2.5) { a.ips = im / cum; a.cadence.push(Math.round(a.ips)); cum = im = 0; if (!a.fige) { if (a.ips < 22.5 && a.palier < PAL.length - 1) { a.palier++; taille(); } else if (a.ips > 32 && a.palier > 0 && a.limite === 0) { a.palier--; taille(); } } } } };
    // 30 images par seconde visées : régulier sur tablette, et les pantins y gagnent un air d'image par image
    a.lancer = () => requestAnimationFrame(tour); a.taille = taille; a.etat = () => ({ niveau: a.niveau, fenetre: pretes[a.i].n, acte: a.vie.acte, heure: a.vie.heure, zoom: a.zoom, palier: a.palier, ips: a.ips }); ec(1); return a;
  };
})();
