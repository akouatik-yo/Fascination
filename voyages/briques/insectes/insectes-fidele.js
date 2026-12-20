/* Voyages · insectes — versions FIDÈLES, extraites des modules sources sans les redessiner.
   Fourmis : les sprites cuits de la Fourmilière (src/fo-sprites.js + fo-especes.js + fo-outils.js, copies exactes) : anatomie fine, huit phases de marche en trépieds,
   vue de dessus et de profil, relief par normales ; l'éclairage est celui du nuanceur de fo-rendu.js (diffus enveloppant, reflet de cuticule selon le lustre,
   occlusion, liseré), porté en JavaScript sur l'atlas cuit.
   Araignées : la classe Spider d'Arachnofolies (src/ar-araignee.js + ar-outils.js + ar-physique.js, copies exactes) : corps, huit pattes articulées en cinématique inverse 3D,
   poils, motifs, abdomen articulé ; sans toile, les pattes marchent librement (l'ancrage aux fils reprend dès qu'on lui donne un monde avec des arêtes).
   Charger dans cet ordre : src/fo-outils.js, src/fo-especes.js, src/fo-sprites.js, src/ar-outils.js, src/ar-physique.js, src/ar-araignee.js, puis insectes-fidele.js.
   INSECTES_F.fourmis(especeId, { caste: 'ouvriere', F: 128 }) → f
     f.dessiner(ctx, x, y, L, angle, phase01, { vue: 'dessus' | 'profil', lumiere })   L = longueur du corps en px ; phase01 : 0..1 le long de la marche
     f.especes()   INSECTES_F.ESPECES : identifiants (lasius-niger, lasius-flavus, myrmica-rubra, formica-rufa, atta-cephalotes, eciton-burchellii, linepithema-humile)
     lumiere : { L: [x, y, z], soleil: [r, g, b], amb: [r, g, b] } (défaut : le jour de la Fourmilière à 13 h)
   INSECTES_F.araignee('epeire' | 'argiope' | 'zygielle' | 'uloboride' | 'nephile', { monde? }) → s
     s.poser(x, y, angle)  s.maj(dt, t)  s.dessiner(ctx, x, y, L)  (x, y = centre du corps à l'écran ; L = longueur du corps en px)  s.mode('wait' | …)  s.spider (la vraie instance) */
(function (g) {
  'use strict';
  const FOU = g.FOU, JOUR = { L: (() => { const e = 36 * Math.PI / 180, az = Math.atan2(-0.55, -0.62); return [Math.cos(az) * Math.cos(e), Math.sin(az) * Math.cos(e), Math.sin(e)]; })(), soleil: [1.25, 1.125, 0.9], amb: [0.36, 0.39, 0.47] };
  const BUCKETS = 16, cache = {};
  const hex = (s) => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // éclaire l'atlas pour un cap donné (le nuanceur tourne la normale par le cap de la fourmi)
  function eclairer(A, theta, lustre, lum) {
    const w = A.w, h = A.h, alb = A.albedo.getContext('2d').getImageData(0, 0, w, h).data, N = A.normales, out = new ImageData(w, h), o = out.data;
    const c = Math.cos(theta), s = Math.sin(theta), Lx = lum.L[0], Ly = lum.L[1], Lz = lum.L[2], Ll = Math.hypot(Lx, Ly, Lz), lx = Lx / Ll, ly = Ly / Ll, lz = Lz / Ll;
    const hx = lx, hy = ly, hz = lz + 1, hl = Math.hypot(hx, hy, hz), Hx = hx / hl, Hy = hy / hl, Hz = hz / hl;
    for (let i = 0; i < w * h; i++) {
      const p = i * 4, a = alb[p + 3] / 255; if (a < 0.004) continue;
      const nx0 = N[p] / 255 * 2 - 1, ny0 = N[p + 1] / 255 * 2 - 1, nx = nx0 * c - ny0 * s, ny = nx0 * s + ny0 * c, nz = Math.sqrt(Math.max(0, 1 - (nx0 * nx0 + ny0 * ny0)));
      const ao = 0.45 + 0.55 * sm(0, 0.55, N[p + 2] / 255), gas = sm(0.78, 0.97, N[p + 3] / 255);
      const wr = Math.max(0, Math.min(1, ((nx * lx + ny * ly + nz * lz) + 0.25) / 1.25)), nh = Math.max(0, nx * Hx + ny * Hy + nz * Hz);
      const sp = Math.pow(nh, 14 + (64 - 14) * lustre) * (0.15 + lustre * 1.5), sp2 = Math.pow(nh, 6) * 0.12 * lustre, rim = Math.pow(1 - nz, 2.2);
      for (let k = 0; k < 3; k++) {
        let v = alb[p + k] / 255 * (lum.amb[k] * ao * 0.6 * (0.55 + 0.45 * nz) + lum.soleil[k] * wr * 0.75);
        v += lum.soleil[k] * (sp + sp2) * (0.6 + 0.4 * gas) * a * ao + lum.soleil[k] * rim * 0.22 * a * (1 - N[p + 3] / 255 * 0.4);
        o[p + k] = Math.max(0, Math.min(255, Math.round(Math.pow(Math.min(1, v), 1 / 1.1) * 255)));
      }
      o[p + 3] = alb[p + 3];
    }
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(out, 0, 0); return cv;
  }
  function fourmis(id, opt) {
    opt = opt || {}; const caste = opt.caste || 'ouvriere', F = opt.F || 128, cle = id + ':' + caste + ':' + F;
    if (!cache[cle]) { const A = FOU.sprites.cuire([{ espece: id, caste }], F); cache[cle] = { A, lit: {}, lustre: FOU.ESPECES[id].couleurs.lustre, e: A.morphes[id + ':' + caste] }; }
    const C = cache[cle];
    return {
      especes: () => Object.keys(FOU.ESPECES), L_mm: FOU.ESPECES[id].L_mm, atlas: C.A,
      dessiner(ctx, x, y, L, angle, phase01, o) {
        o = o || {}; const lum = o.lumiere || JOUR, vue = o.vue === 'profil' ? 'profil' : 'dessus', e = C.e, th = vue === 'profil' ? 0 : (angle || 0);
        const b = Math.round(((th % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * BUCKETS) % BUCKETS, kk = (o.lumiere ? 'x' : 'j') + b;
        if (!C.lit[kk] || o.lumiere) C.lit[kk] = eclairer(C.A, b / BUCKETS * 2 * Math.PI, C.lustre, lum);
        const lit = C.lit[kk], liste = vue === 'profil' ? e.profil : e.dessus, uv = liste[Math.floor(((phase01 % 1) + 1) % 1 * liste.length) % liste.length];
        const S = vue === 'profil' ? e.Sp : e.S, cx = vue === 'profil' ? e.cxp : e.cx, cy = vue === 'profil' ? e.cyp : e.cy, k = L / FOU.sprites.UNITES_CORPS * (o.echelle || 1);
        ctx.save(); ctx.translate(x, y); ctx.rotate(vue === 'profil' ? 0 : (angle || 0)); if (vue === 'profil' && o.miroir) ctx.scale(-1, 1);
        ctx.drawImage(lit, uv[0] * C.A.w, uv[1] * C.A.h, uv[2] * C.A.w, uv[3] * C.A.h, cx * k - S * k / 2, cy * k - S * k / 2, S * k, S * k); ctx.restore();
      }
    };
  }
  function araignee(morpho, opt) {
    opt = opt || {}; const monde = opt.monde || { edges: [], hubNode: null, impulse() {} }, sp = ARAIGNEE.creer(morpho || 'epeire', monde), b = ARAIGNEE.pilote(); let t = 0;
    b.cue.angle = 0; sp.snapToCue(b.cue);
    const corpsUnites = () => sp.morpho.corps / 0.7;
    return {
      spider: sp, builder: b, mode(m) { b.cue.mode = m; },
      poser(x, y, angle) { b.cue.x = x; b.cue.y = y; b.cue.angle = angle; },
      maj(dt, tt) { t = tt == null ? t + dt : tt; sp.update(dt, t, b); },
      dessiner(ctx, x, y, L) { const z = L / corpsUnites(); cam.w = 0; cam.h = 0; cam.zoom = z; cam.x = sp.x; cam.y = sp.y; cam.gazeX = cam.gazeY = 0; ctx.save(); ctx.translate(x, y); sp.draw(ctx, t); ctx.restore(); }
    };
  }
  g.INSECTES_F = { fourmis, araignee, JOUR, get ESPECES() { return Object.keys(FOU.ESPECES); }, MORPHOS: () => Object.keys(ARAIGNEE.MORPHOS) };
})(typeof window !== 'undefined' ? window : globalThis);
