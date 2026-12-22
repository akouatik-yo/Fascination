/* Le Tisserand du chaos · le regard : tourner, s'approcher, glisser, et les voyages de caméra (commun aux volumes de fils).
   const R = CH.fils.regard(hote, ctx, { azimut, elevation, roulis, portrait: { azimut, elevation, roulis }, balance })
   R.taille(l, h)  R.nuage(fn(i, out) → bool, n)  R.camera(dt) → caméra du noyau  R.voyage(fn | null)
   R.aller({ azimut, elevation, zoom, cible }, duree)
   Le cadrage se mesure sur la forme elle-même (R.nuage donne ses points), écran debout ou couché ; debout, la vue peut être
   penchée (roulis) pour que la forme prenne toute la hauteur. Un voyage est une fonction (t) → { oeil, cible } ; le moindre
   geste rend la main. */
(function (CH) {
  'use strict';
  const doux = (x) => x * x * (3 - 2 * x), borner = (x, a, b) => Math.max(a, Math.min(b, x));

  /* caméra du noyau, penchée autour de l'axe du regard ; même objet, mêmes champs */
  function pencher(N, o, roulis) {
    const c = N.camera(o); c.roulis = roulis || 0; if (!roulis) return c;
    const s = Math.sin(roulis), k = Math.cos(roulis), a = c.droite, b = c.haut, S = N.vec.scal;
    c.droite = a.map((x, i) => k * x + s * b[i]); c.haut = b.map((x, i) => k * x - s * a[i]);
    const f = 1 / Math.tan(c.fov / 2), z = c.avant.map((x) => -x), p = o.pres || 0.02, l = o.loin || 40, d = c.decalage, m = c.vp;
    const X = [...c.droite, -S(c.droite, c.oeil)], Y = [...c.haut, -S(c.haut, c.oeil)], Z = [...z, -S(z, c.oeil)];
    for (let i = 0; i < 4; i++) { const u = i === 3 ? 1 : 0; m[i * 4] = f / c.aspect * X[i] - d[0] * Z[i]; m[i * 4 + 1] = f * Y[i] - d[1] * Z[i]; m[i * 4 + 2] = (l + p) / (p - l) * Z[i] + 2 * l * p / (p - l) * u; m[i * 4 + 3] = -Z[i]; }
    return c;
  }

  function regard(hote, ctx, o) {
    o = o || {};
    const N = CH.noyau, fov = o.fov || 0.7;
    const v = { az: 0, el: 0, ro: 0, zoom: 1, c: [0, 0, 0] }, but = { az: 0, el: 0, zoom: 1, c: [0, 0, 0] };
    const R = { balance: o.balance === undefined ? 0.55 : o.balance, tourne: ctx.reduit ? 0 : 0.05, touche: 0, bas: 0, debord: o.debord || 1 };
    let vues = { l: o, p: o.portrait || o }, phase = 0, decal = null, l = 1, h = 1, base = 4, centre = [0, 0, 0], nuage = null, voyage = null, tv = 0, mel = 0, trajet = null, derniere = null, inertie = [0, 0], change = false;
    const zMin = 0.03, zMax = 2.2, ptrs = new Map(); let prec = null, surTape = null, tape = null, dernierTape = 0;
    const debout = () => h > l * 1.05, vue = () => (debout() ? vues.p : vues.l);
    const lire = () => { const q = vue(); v.az = but.az = q.azimut || 0; v.el = but.el = q.elevation || 0; v.ro = q.roulis || 0; };
    lire();

    /* centre et distance qui font tenir la forme entre les marges, le long du balancement ; un léger débord est voulu */
    function encadrer() {
      const m = ctx.marges(), libre = borner(1 - (m.haut + m.bas + R.bas) / h, 0.35, 1), t = Math.tan(fov / 2), tx = t * l / h, ty = t * (R.bas ? libre : 0.35 + 0.65 * libre - 0.65 * Math.abs(m.bas - m.haut) / h * (debout() ? 0 : 1)), q = vue(), deb = q.debord || (debout() ? 0.9 : 1.04);
      if (!nuage) { centre = [0, 0, 0]; base = Math.max(1 / Math.sin(Math.atan(ty)), 0.96 / Math.sin(Math.atan(tx))) * 0.96; return; }
      const el = q.elevation || 0, ro = q.roulis || 0, A = debout() || o.balance ? Math.min(R.balance, 0.6) : 0.4;
      const axes = (az) => pencher(N, { azimut: az, elevation: el, distance: 3, fov, aspect: 1 }, ro);
      const e = [0, 0, 0], P = []; for (let i = 0; i < 1600; i++) if (nuage(i, e)) P.push(e.slice());
      if (P.length < 50) return;
      const S = N.vec.scal, qt = (a, u) => { a.sort((x, y) => x - y); return a[Math.floor(u * (a.length - 1))]; };
      const k = axes(q.azimut || 0), U = P.map((x) => S(x, k.droite)), V = P.map((x) => S(x, k.haut)), D = P.map((x) => S(x, k.avant));
      const cu = (qt(U, 0.015) + qt(U, 0.985)) / 2, cv = (qt(V, 0.015) + qt(V, 0.985)) / 2, cd = qt(D, 0.5);
      centre = [0, 1, 2].map((i) => cu * k.droite[i] + cv * k.haut[i] + cd * k.avant[i]);
      let max = 0, ici = 0;
      for (const da of [-A, 0, A]) { const g = axes((q.azimut || 0) + da), d = qt(P.map((x) => { const y = [x[0] - centre[0], x[1] - centre[1], x[2] - centre[2]]; return Math.max(Math.abs(S(y, g.droite)) / tx, Math.abs(S(y, g.haut)) / ty) - S(y, g.avant); }), 0.98); max = Math.max(max, d); if (!da) ici = d; }
      base = (0.5 * max + 0.5 * ici) * deb * R.debord;
    }
    function bary() { let x = 0, y = 0; for (const p of ptrs.values()) { x += p.x; y += p.y; } const n = ptrs.size; x /= n; y /= n; let d = 0; for (const p of ptrs.values()) d += Math.hypot(p.x - x, p.y - y); return { x, y, d: d / n, n }; }
    function prendre() { if (voyage) { recopier(); voyage = null; o.pris && o.pris(); } trajet = null; R.touche = 6; }
    function recopier() { if (!derniere) return; v.az = but.az = derniere.azimut; v.el = but.el = derniere.elevation; v.ro = derniere.roulis || 0; v.c = derniere.cible.map((x, i) => x - centre[i]); but.c = v.c.slice(); v.zoom = but.zoom = derniere.distance / base; }
    const enBas = (e) => { try { hote.setPointerCapture(e.pointerId); } catch (x) { /* pointeur simulé */ } ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); prec = bary(); inertie = [0, 0]; R.touche = Math.max(R.touche, 3); tape = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; };
    const bouge = (e) => {
      const p = ptrs.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
      const b = bary(); if (!prec || prec.n !== b.n) { prec = b; return; }
      const dx = b.x - prec.x, dy = b.y - prec.y;
      if (tape && Math.hypot(b.x - tape.x, b.y - tape.y) > 9) tape = null;
      if (tape) return;
      prendre();
      if (b.n === 1) {
        const k = 3.4 / Math.min(l, h) * Math.min(1, 0.35 + but.zoom), c = Math.cos(v.ro), s = Math.sin(v.ro), gx = c * dx - s * dy, gy = s * dx + c * dy;   // le doigt entraîne la forme, même vue penchée
        but.az -= gx * k; but.el = borner(but.el + gy * k, -1.5, 1.5); inertie = [-gx * k, gy * k];
      } else {
        if (prec.d > 4 && b.d > 4) but.zoom = borner(but.zoom * prec.d / b.d, zMin, zMax);
        const c = derniere; if (c) { const u = 2 * Math.tan(fov / 2) * c.distance / h; for (let i = 0; i < 3; i++) but.c[i] += (-dx * c.droite[i] + dy * c.haut[i]) * u; const r = Math.hypot(...but.c); if (r > 1.1) but.c = but.c.map((x) => x * 1.1 / r); }
      }
      prec = b;
    };
    const fin = (e) => {
      if (!ptrs.delete(e.pointerId)) return;
      if (tape && e.type === 'pointerup' && performance.now() - tape.t < 350) {
        const n = performance.now(), b = hote.getBoundingClientRect(), deux = n - dernierTape < 340;
        surTape && surTape(tape.x - b.left, tape.y - b.top, deux); dernierTape = deux ? 0 : n;
      }
      if (e.type !== 'pointerup') inertie = [0, 0];
      tape = null; prec = ptrs.size ? bary() : null;
    };
    const molette = (e) => { e.preventDefault(); prendre(); but.zoom = borner(but.zoom * Math.exp(e.deltaY * 0.0012), zMin, zMax); };
    const ev = [['pointerdown', enBas], ['pointermove', bouge], ['pointerup', fin], ['pointercancel', fin], ['wheel', molette, { passive: false }]];
    ev.forEach((a) => hote.addEventListener(...a));

    return Object.assign(R, {
      taille(a, b) { const avant = l > 1 ? debout() : null; l = Math.max(1, a); h = Math.max(1, b); if (avant !== debout() && !voyage) { lire(); if (trajet) trajet.reprendre = true; } encadrer(); decal = null; },
      reculer: encadrer,
      /* la forme à cadrer : fn(i, out) remplit out avec le i-ème point (monde) et rend vrai s'il existe */
      nuage(fn) { nuage = fn; encadrer(); },
      tape(fn) { surTape = fn; },
      get libre() { return !voyage; }, get zoom() { return v.zoom; }, get base() { return base; }, get debout() { return debout(); },
      /* nouvelle forme : ses vues, écran couché et debout */
      cadrer(q) { vues = { l: q, p: q.portrait || q }; phase = 0; lire(); v.zoom = but.zoom = 1; v.c = [0, 0, 0]; but.c = [0, 0, 0]; trajet = null; voyage = null; inertie = [0, 0]; encadrer(); },
      poser(e) { v.az = but.az = e.azimut; v.el = but.el = e.elevation; if (e.roulis !== undefined) v.ro = e.roulis; v.zoom = but.zoom = e.zoom || 1; v.c = (e.cible || [0, 0, 0]).slice(); but.c = v.c.slice(); trajet = null; voyage = null; },
      lire() { return { azimut: v.az, elevation: v.el, roulis: v.ro, zoom: v.zoom, cible: v.c.slice() }; },
      centre: () => centre.slice(),
      aller(e, duree) { const q = vue(); trajet = { de: { az: v.az, el: v.el, z: v.zoom, c: v.c.slice() }, a: Object.assign({ azimut: q.azimut || 0, elevation: q.elevation || 0, zoom: 1, cible: [0, 0, 0] }, e), t: 0, d: duree || 2.5 }; voyage = null; },
      voyage(fn) { if (fn) { recopier(); voyage = fn; tv = 0; mel = 0; trajet = null; } else if (voyage) { recopier(); voyage = null; trajet = null; R.aller({}, 3); } },
      camera(dt) {
        dt = dt || 0; R.touche = Math.max(0, R.touche - dt);
        if (trajet) {
          const g = trajet; g.t = Math.min(1, g.t + dt / g.d); const k = doux(g.t);
          v.az = g.de.az + (g.a.azimut - g.de.az) * k; v.el = g.de.el + (g.a.elevation - g.de.el) * k; v.zoom = Math.exp(Math.log(g.de.z) * (1 - k) + Math.log(g.a.zoom) * k);
          for (let i = 0; i < 3; i++) v.c[i] = g.de.c[i] + (g.a.cible[i] - g.de.c[i]) * k;
          but.az = v.az; but.el = v.el; but.zoom = v.zoom; but.c = v.c.slice(); if (g.t >= 1) { trajet = null; phase = 0; }
        } else if (!voyage) {
          if (!ptrs.size) {
            if (inertie[0] || inertie[1]) { but.az += inertie[0]; but.el = borner(but.el + inertie[1], -1.5, 1.5); const f = Math.exp(-dt * 4); inertie = Math.hypot(...inertie) < 2e-5 ? [0, 0] : [inertie[0] * f, inertie[1] * f]; }
            // balancier : la vue va et vient autour de l'endroit choisi, sans jamais passer par la tranche
            const u = R.touche > 0 ? 0 : 1; phase += dt * u * R.tourne / Math.max(0.1, R.balance);
            but.az += (R.balance ? Math.cos(phase) : 1) * R.tourne * dt * u * Math.min(1, 0.25 + v.zoom);
          }
          const s = 1 - Math.exp(-dt * 11), vers = (a, b, eps) => (Math.abs(b - a) < eps ? b : a + (b - a) * s);
          v.az = vers(v.az, but.az, 1e-5); v.el = vers(v.el, but.el, 1e-5); v.zoom = Math.abs(but.zoom / v.zoom - 1) < 1e-5 ? but.zoom : v.zoom * Math.pow(but.zoom / v.zoom, s); for (let i = 0; i < 3; i++) v.c[i] = vers(v.c[i], but.c[i], 1e-5);
        }
        const m = ctx.marges(), vise = R.bas ? (m.bas + R.bas - m.haut) / h : 0.65 * (m.bas - m.haut) / h; decal = decal === null || !dt ? (decal === null ? vise : decal) : Math.abs(vise - decal) < 1e-5 ? vise : decal + (vise - decal) * (1 - Math.exp(-dt * 4));
        let az = v.az, el = v.el, ro = v.ro, d = base * v.zoom, c = v.c.map((x, i) => x + centre[i]), dec = decal;
        if (voyage) {
          tv += dt; mel = Math.min(1, mel + dt / 3.5);
          const e = voyage(tv, dt), k = doux(mel);
          const o0 = [c[0] + d * Math.cos(el) * Math.sin(az), c[1] + d * Math.sin(el), c[2] + d * Math.cos(el) * Math.cos(az)];
          const oe = o0.map((x, i) => x + (e.oeil[i] - x) * k); c = c.map((x, i) => x + (e.cible[i] - x) * k);
          const u = [oe[0] - c[0], oe[1] - c[1], oe[2] - c[2]]; d = Math.hypot(...u) || 1e-3; el = Math.asin(borner(u[1] / d, -1, 1)); az = Math.atan2(u[0], u[2]); ro *= 1 - k; dec *= 1 - k;
        }
        derniere = pencher(N, { azimut: az, elevation: el, distance: d, cible: c, fov, aspect: l / h, decalage: [0, dec], pres: 0.008, loin: 60 }, ro);
        return derniere;
      },
      detruire() { ev.forEach((a) => hote.removeEventListener(a[0], a[1])); }
    });
  }

  /* le juge de fluidité des fils (brique `qualite`) : il ne touche ni aux états ni au temps, seulement au nombre de fils montrés
     et à la finesse des tronçons. Partagé par les bancs de fils ; il s'ajoute à ctx.qualite, que règle la coquille. */
  let Q = null; const coquille = () => !!(window.__ch && window.__ch.E);      // dans la coquille, c'est son juge qui décide
  function juge() {
    if (!Q && window.QUALITE && !coquille()) Q = window.QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'chaos-fils', echelleMin: 0.7 });
    const table = { eco: { part: 0.38, tolerance: 1.2, echelle: 0.75, long: 0.72 }, normal: { part: 0.58, tolerance: 0.85, echelle: 1, long: 0.86 }, beau: { part: 1, tolerance: 0.5, echelle: 1, long: 1 } };
    let part = null, long = 1;
    return {
      image() { Q && !coquille() && Q.image(); },
      lire(ctx, dt) {
        const n = ['eco', 'normal', 'beau'], seul = Q && !coquille(), i = seul ? Q.index : Math.max(0, n.indexOf(ctx.qualite.niveau)), r = table[n[i]];
        part = part === null || !dt ? r.part : part + (r.part - part) * (1 - Math.exp(-dt * 1.2)); if (Math.abs(part - r.part) < 0.002) part = r.part; long = part === r.part || !dt ? r.long : long + (r.long - long) * (1 - Math.exp(-dt * 1.2));        // les fils s'effacent en fondu
        return { part, long, tolerance: r.tolerance, echelle: r.echelle * (seul ? Q.echelle : 1) * ctx.qualite.echelle };
      },
      niveau: () => (Q ? Q.niveau : 'normal')
    };
  }
  CH.fils = Object.assign(CH.fils || {}, { regard, pencher, juge });
})(window.CH);
