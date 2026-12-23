/* Le Cristal · les pierres, le banc (voir CONTRAT.md) : le caillou fermé, la coupe choisie, l'ouverture, les cristaux de près, la
   cavité vue de l'intérieur à la taille d'un grain de sable, un germe retiré ou planté puis comparé, « Glace et quartz ».
   Demande cr-pierre-croissance.js, cr-pierre-atelier.js, cr-pierre-depart.js, cr-pierre-mineraux.js, cr-quartz-glsl.js, cr-quartz-rendu.js. */
(function (CR) {
  'use strict';
  const borne = (v, a, b) => Math.min(b, Math.max(a, v)), mel = (a, b, t) => a + (b - a) * t;
  const doux = (t) => { t = borne(t, 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };
  const SVG = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';

  CR.bancs.pierre = { id: 'pierre', nom: 'Les pierres', phrase: 'Un caillou quelconque. À l’intérieur, des cristaux que personne n’a jamais vus.', creer };

  function creer(hote, ctx) {
    const P = CR.pierreCroissance, { unit, croix, scal: dot, tourner, mulQ } = P; CR.pierreCouleurs();
    const T = CR.noyau.toile(hote, { budget: 1.25e6, dprMax: 1.5 }), M = CR.quartzRendu.creer(T.canvas, { restaure() { remuer(); } }), A = CR.pierreAtelier(), PIERRES = CR.pierreMineraux, pierreDe = (id) => PIERRES.find((p) => p.id === id);
    let mort = false, l = 2, h = 2, dprVu = 1, actif = true, enPause = false, outil = 'tourner', calme = false, montre = false, aRetailler = false;
    const E = { pierre: 'geode', q: P.versAxe(unit([0.25, 0.9, 0.35]), 0.6), angle: null, decal: 0, ouvert: 0, vue: 'caillou', temps: 1, teinte: 1, lait: 1, iris: 1, aube: 1, uv: false, sym: false, matiere: null, retires: [], ajoutes: [], lentille: false, contre: false, volet: 0, compare: false,
      qp: P.versAxe(unit([0.10, 0.96, 0.22]), 0.35), tourAxe: 0, cam: { az: 0, el: 0.40, d: 6, c: [0, 0.8, 0] }, lampe: [-0.55, 0.62] };
    let niveau = 0, detoure = null, hVoisine = null, lentille = 0, ouvert = 0, immobile = 0, repos = 0, G = null, N1 = null, F = P.forme(7), demande = 0, tourAxe = 0, regrandit = 0, secret = null, trouve = false, uvK = 0, vueMontree = 'caillou'; const cam = { az: 0, el: 0.40, d: 6, c: [0, 0.8, 0] }, lampe = [-0.55, 0.62];
    const remuer = () => { immobile = 0; }, mat = () => E.matiere || pierreDe(E.pierre).matiere;

    /* l'image de départ, cuite d'avance : la même vue, montrée tant que la carte graphique se prépare */
    const depart = CR.noyau.el('img', 'cr-pierre-depart', null, { alt: '', 'aria-hidden': 'true' }); depart.style.cssText = 'position:absolute;pointer-events:none;transition:opacity .45s;max-width:none'; if (CR.images['pierre-depart']) { depart.src = CR.images['pierre-depart']; hote.appendChild(depart); }
    const noms = ['Quartz', 'Glace'].map((t) => { const e = CR.noyau.el('div', 'cr-etiquette', t); e.style.cssText = 'position:absolute;transform:translateX(-50%);pointer-events:none;opacity:0;transition:opacity .5s'; hote.appendChild(e); return e; });
    const lues = []; let peauVue = null; const peauPrete = new Promise((ok) => { peauVue = ok; });
    for (const [k, n] of [['roche', 'pierre-roche'], ['decor', 'pierre-decor'], ['bois', 'cuve-chene'], ['agate', 'pierre-agate'], ['voile', 'pierre-voile']]) lues.push(CR.noyau.image(n).then((i) => { if (i && !mort) { M.image(k, i); remuer(); } }));

    /* ── la pierre du moment : sa peau d'abord (le caillou fermé se montre), ses cristaux ensuite ── */
    const recette = (r, a) => { const p = pierreDe(E.pierre); return { mineral: p.mineral, graine: p.graine, retires: r || [], ajoutes: a || [] }; };
    function pousser() {
      const p = pierreDe(E.pierre); niveau = 0;      // les nuanceurs de cette pierre-ci sont peut-être encore à faire
      if (p.bloc) {        // les deux roches massives, toujours côte à côte
        const v = pierreDe(p.voisine); A.oublier(demande); G = N1 = null; secret = null; E.compare = false; M.vider(1); M.vider(0); F = P.forme(p.graine); SURF = null; M.fissures(CR.pierreBloc.fissures(p.graine), 0); M.fissures(CR.pierreBloc.fissures(v.graine), 1); hVoisine = P.forme(v.graine);
        demande = A.peau(p.graine, (x) => { if (!mort && E.pierre === p.id) { M.peau(x, 0); remuer(); fige = false; peauVue(); } }); A.peau(v.graine, (x) => { if (!mort && E.pierre === p.id) { M.peau(x, 1); remuer(); fige = false; } }); return;
      } A.oublier(demande); G = N1 = null; secret = null; E.compare = false; E.volet = 0; M.vider(1); M.vider(0); F = P.forme(p.graine, P.MINERAUX[p.mineral].forme); SURF = null;
      demande = A.pousser(recette(), 0, { peau(x) { if (!mort) { M.peau(x, 0); remuer(); peauVue(); } }, corps(x) { if (mort) return; G = x; M.corps(x, 0); choisirSecret(); remuer(); if (E.retires.length || E.ajoutes.length) repousser(false); } });
    }
    /* la même pierre avec un germe en moins ou en plus : elle repousse à côté de la première, et on compare */
    function repousser(montrer) {
      A.oublier(demande); const n = (demande = A.pousser(recette(E.retires, E.ajoutes), 1, { peau(x) { if (!mort) M.peau(x, 1); }, corps(x) { if (mort || n !== demande) return; N1 = x; M.corps(x, 1); if (montrer) { E.compare = true; E.volet = 0.5; regrandit = 0.0001; } ctx.emettre('reglages'); remuer(); } }));
      if (montrer) ctx.toast('La pierre repousse…');
    }
    /* la surprise : dans un grand cristal, un creux plat à six branches, qui ne brille que sous un seul angle */
    function choisirSecret() {
      if (!G || pierreDe(E.pierre).mineral !== 'quartz') { secret = null; return; } let b = null; G.L.forEach((c, i) => { if (c.genre === 1 && c.tip > 0.22 && (!b || c.tip * c.d[0] > b.c.tip * b.c.d[0])) b = { i, c }; });
      if (b) { const n = unit([0.38, -0.27, 0.62]); secret = { u: [b.i, 0.38, -0.27, 1], c: b.c, x: [0, 1, 2].map((k) => b.c.p[k] + b.c.Z[k] * b.c.tip * 0.6), n: tourner(b.c.q, n) }; }
    }

    /* ── poses : la pierre fermée sur le bois, puis les deux moitiés couchées face à nous ── */
    const DIRS = Array.from({ length: 500 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 500, a = i * 2.399963, s = Math.sqrt(1 - y * y); return [s * Math.cos(a), y, s * Math.sin(a)]; }); let SURF = null;
    /* hauteur du centre pour que la pièce touche le bois (moitié : seulement ce qui reste du côté gardé) */
    function appui(q, N) {
      if (!SURF) SURF = DIRS.map((d) => { const r = F.exterieur(d); return [d[0] * r, d[1] * r, d[2] * r]; });
      const b = tourner([-q[0], -q[1], -q[2], q[3]], [0, -1, 0]); let m = -9; for (const s of SURF) { if (N && dot(N, s) > N[3]) continue; m = Math.max(m, dot(b, s)); } return m - 0.015;
    }
    const matrice = (q, p) => new Float32Array([...tourner(q, [1, 0, 0]), 0, ...tourner(q, [0, 1, 0]), 0, ...tourner(q, [0, 0, 1]), 0, ...p, 1]);
    const arc = (a, b) => { const c = croix(a, b), w = 1 + dot(a, b), n = Math.hypot(...c, w); return n < 1e-4 ? [1, 0, 0, 0] : [...c.map((v) => v / n), w / n]; };
    const fraction = (q, t) => { const s = q[3] < 0 ? -1 : 1, a = Math.acos(borne(q[3] * s, -1, 1)), k = a < 1e-4 ? t : Math.sin(a * t) / Math.sin(a); return [q[0] * s * k, q[1] * s * k, q[2] * s * k, Math.cos(a * t)]; };
    const portrait = () => l < h * 1.05, angle = () => (E.angle == null ? (portrait() ? 0.16 : 1.36) : E.angle);
    function coupeG() { const t = angle(), Nw = unit([-Math.sin(t), Math.cos(t), 0.10]), N = tourner([-E.q[0], -E.q[1], -E.q[2], E.q[3]], Nw); return { Nw, N: [...N, E.decal] }; }
    function moities(o) {
      const { Nw, N } = coupeG(), h0 = appui(E.q, null); if (o < 0.001) return { L: [{ M: matrice(E.q, [0, h0, 0]), coupe: null }], ombres: [[0, h0, 0, 0.98]], trait: N, h0 };
      const port = portrait(), t = doux(o), out = [], ombres = [];
      for (const s of [1, -1]) {            // s = 1 : la moitié gardée sous la normale N
        const n = Nw.map((v) => v * s), devant = port ? n[1] > 0 : n[0] > 0;
        const but = port ? (devant ? unit([0.05, 0.70, 0.71]) : unit([-0.06, 0.14, 0.98])) : (devant ? unit([0.20, 0.46, 0.86]) : unit([-0.20, 0.36, 0.92])), place = port ? (devant ? [0.05, 1.10] : [-0.06, -1.22]) : (devant ? [-1.03, 0.22] : [1.03, 0.02]);
        const q = mulQ(fraction(arc(n, but), t), E.q), Ns = N.map((v) => v * s), y1 = appui(q, Ns), leve = Math.sin(Math.PI * t) * (port ? (devant ? 0 : 0.55) : 0.10), fente = 0.10 * doux(o * 6) * (1 - t);
        const p = [place[0] * t + n[0] * -fente, Math.max(y1, mel(h0, y1, t)) + leve + Math.max(0, -n[1]) * fente * 1.6, place[1] * t];
        out.push({ M: matrice(q, p), coupe: Ns, miroir: s }); ombres.push([p[0] - but[0] * 0.35 * t, p[1] - but[1] * 0.35 * t, p[2] - but[2] * 0.35 * t, 0.94]);
      }
      return { L: out, ombres, trait: N, h0 };
    }

    /* ── caméra ── */
    function camera(c, bruitX, bruitY, ouverture, mise) {
      const m = ctx.marges(), fov = c.fov || 0.62, as = l / h, ty = Math.tan(fov / 2), tx = ty * as, dy = (m.bas - m.haut) / h; let o, z, x, y;
      if (c.oeil) { o = c.oeil.slice(); z = c.dir.map((v) => -v); x = unit(croix(c.haut || [0, 1, 0], z)); y = croix(z, x); }
      else { const ce = Math.cos(c.el), dv = [ce * Math.sin(c.az), Math.sin(c.el), ce * Math.cos(c.az)]; o = [c.c[0] + c.d * dv[0], Math.max(0.05, c.c[1] + c.d * dv[1]), c.c[2] + c.d * dv[2]]; z = unit([o[0] - c.c[0], o[1] - c.c[1], o[2] - c.c[2]]); x = unit(croix([0, 1, 0], z)); y = croix(z, x); }
      let dx2 = bruitX * 2 / T.canvas.width, dy2 = bruitY * 2 / T.canvas.height + dy;
      if (ouverture) { const a = ouverture[0], b = ouverture[1]; o = o.map((v, i) => v + a * x[i] + b * y[i]); dx2 += a / (mise * tx); dy2 += b / (mise * ty); }   // petit déplacement de l'œil : le plan de mise au point ne bouge pas
      const n = c.oeil ? 0.004 : 0.03, f = c.oeil ? 6 : 40, W = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, o), -dot(y, o), -dot(z, o), 1]), Pr = new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, -dx2, -dy2, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
      return { vp: M.mul(Pr, W), oeil: o, regard: new Float32Array([...x, ...y, ...z]), champ: [tx, ty], decal: [dx2, dy2], x, y, z, ty };
    }
    const cadrer = (larg, haut) => { const m = ctx.marges(), t = Math.tan(0.31), u = Math.max(0.4, 1 - (m.haut + m.bas) / h); return Math.max(larg / (t * l / h), haut / (t * u)); };
    function viser(vue) {
      const port = portrait();
      if (vue === 'duo') return { az: 0, el: 0.10, d: cadrer(0.92, 0.80), c: [0, 1.05, 0] };
      if (vue === 'ouverte') return port ? { az: 0, el: 0.54, d: cadrer(1.06, 1.95), c: [0, 0.80, -0.05] } : { az: 0, el: 0.54, d: cadrer(2.12, 1.0), c: [0, 0.66, -0.02] };
      if (vue === 'pres') { const s = moities(1), m = s.L.find((a) => (port ? a.M[14] > 0 : a.M[12] < 0)) || s.L[0]; return { az: 0.16, el: 0.98, d: 1.36, c: [m.M[12] + 0.10, m.M[13] - 0.30, m.M[14] - 0.16] }; }
      return { az: 0, el: 0.36, d: cadrer(1.16, 1.16), c: [0, 0.80, 0] };
    }
    let dansAz = 0, dansEl = 0;

    /* ── la vue à dessiner ── */
    const halton = (i, b) => { let f = 1, r = 0; i++; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
    /* la nef : on est au centre de la cavité, la voûte s'ouvre devant (une coupe, comme une rosace) sur la fenêtre de la cabane.
       L'œil se pose au point le plus dégagé près de l'axe ; la pierre est tournée pour que l'ouverture regarde la fenêtre. */
    const NEF = { az: 0, el: -0.10, temps: 0.84, teinte: 1.9, aube: 1, fovP: 1.75, fovL: 1.25, flou: 0.003, net: 0.5, lz: 0.38, lx: 0.24, lr: 0.008, li: 2600, lk: 0.0008, ll: 0.010, amb: 0.004, lait: 0.10, ouv: 0.62, recul: 0.30, lieu: [-0.4, 2.9, 0.2], pente: 0.14, ag: [0.3, 1, 0.2] };
    let nefVue = null;
    function nef(K) {
      const cle = JSON.stringify([K.ouv, K.recul, K.lieu, K.pente, K.temps, K.ag]); if (nefVue && nefVue.G === G && nefVue.cle === cle) return nefVue;
      const a = K.ag ? unit(K.ag) : G.lieu.dir, q = arc(a, unit([0, K.pente, -1])), t1 = unit(croix(a, G.lieu.haut)), t2 = croix(t1, a), T0 = G.duree * K.temps; let mieux = null;
      const L = G.L.filter((c) => c.t0 < T0).map((c) => { const s = Math.min(1, (T0 - c.t0) / c.tau), z = tourner(c.q, [0, 0, 1]); return { p: c.p, z, h: c.tip * s, r: (c.d ? Math.max(...c.d.slice(0, 3)) : c.rayon * 0.3) * s }; });
      for (let i = 0; i < 60; i++) {
        const w = [halton(i, 2) - 0.5, halton(i, 3) - 0.5, halton(i, 5) - 0.5].map((v) => v * 0.36), o = [0, 1, 2].map((j) => a[j] * (w[0] - K.recul) + t1[j] * w[1] + t2[j] * w[2]); let m = 9;
        for (const c of L) { const v = [o[0] - c.p[0], o[1] - c.p[1], o[2] - c.p[2]], k = borne(dot(v, c.z), 0, c.h); m = Math.min(m, Math.hypot(v[0] - k * c.z[0], v[1] - k * c.z[1], v[2] - k * c.z[2]) - c.r); if (mieux && m - Math.hypot(...w) * 0.3 < mieux.note) break; }
        const note = m - Math.hypot(...w) * 0.3; if (!mieux || note > mieux.note) mieux = { note, m, o };
      }
      const e = tourner(q, mieux.o); return (nefVue = { G, cle, M: matrice(q, K.lieu), coupe: [...a, K.ouv], oeil: e.map((v, j) => v + K.lieu[j]), libre: mieux.m });
    }
    const calee = (c, r, i) => ({ p: [0, 1, 2].map((j) => cam.c[j] + 3.4 * (c.x[j] * lampe[0] + c.y[j] * lampe[1] + c.z[j] * Math.sqrt(Math.max(0.12, 1 - lampe[0] * lampe[0] - lampe[1] * lampe[1])))), r, i });
    function vue(n) {       // n : numéro de la passe posée, ou -1 en mouvement
      const pose = n >= 0, v = vueMontree, jx = pose ? halton(n, 2) - 0.5 : 0, jy = pose ? halton(n, 3) - 0.5 : 0, rl = pose ? Math.sqrt(halton(n, 5)) : 0, al = 6.2832 * halton(n, 7), flou = (f) => (pose ? [f * rl * Math.cos(al), f * rl * Math.sin(al)] : null);
      const D = (G && G.duree) || 1, tps = regrandit > 0 ? 0.12 + 0.88 * doux(regrandit) : E.temps, V = { matiere: mat(), temps: D * (0.02 + 0.98 * tps), teinte: E.teinte, lait: E.lait, iris: E.iris, aube: E.aube, disp: pose ? [-0.007, 0, 0.009][n % 3] : 0, uv: uvK, secret: secret ? secret.u : null };
      if (v === 'duo') {
        const ec = portrait() ? 0.42 : 0.62; V.seul = true; V.matiere = 'roche'; V.temps = 1; V.lait = E.lait * 0.35; V.iris = 1; V.uv = 0; V.sym = E.sym ? 1 : 0; V.camera = camera(cam, jx, jy, flou(0.012), cam.d);
        V.moities = [0, 1].map((i) => { const q = mulQ(E.qp, [0, 0, Math.sin(tourAxe / 2), Math.cos(tourAxe / 2)]), b = tourner(q, [0, 0, i ? 0 : -0.34]); return { M: matrice(q, [(i ? ec : -ec) + b[0], 1.05 + b[1], b[2]]), coupe: null, seul: i }; });
        V.ombres = [[-ec, 0.45, 0, 0.36], [ec, 0.45, 0, 0.36]]; V.lampe = calee(V.camera, 0.2, 110);
      } else if (v === 'dedans' && G && G.lieu) {
        const K = NEF, n = nef(K), el = dansEl + (portrait() ? K.el : 0.03), ce = Math.cos(el), az = dansAz + K.az, d = [ce * Math.sin(az), Math.sin(el), -ce * Math.cos(az)];
        V.temps *= K.temps; V.teinte *= pierreDe(E.pierre).mineral === 'quartz' ? K.teinte : 1; V.aube *= K.aube; V.camera = camera({ oeil: n.oeil, dir: d, haut: [0, 1, 0], fov: portrait() ? K.fovP : K.fovL }, jx, jy, flou(K.flou), K.net);
        const c = V.camera, p = n.oeil.map((o, j) => o + d[j] * K.lz + c.x[j] * lampe[0] * K.lx + c.y[j] * lampe[1] * K.lx);
        V.lampe = { p, r: K.lr, i: K.li, c: [1, 0.80, 0.56], lueur: [K.lk, K.ll] }; V.dedans = true; V.ambiance = K.amb; V.lait = E.lait * K.lait; V.moities = [{ M: n.M, coupe: n.coupe, miroir: 1 }];
      } else {
        const s = moities(ouvert); V.moities = s.L; V.ombres = s.ombres; V.trait = s.trait; V.craie = 1 - doux(ouvert * 8); V.fermee = ouvert < 0.001; V.camera = camera(cam, jx, jy, flou(v === 'pres' ? 0.007 : 0.010), cam.d * (v === 'pres' ? 0.98 : 0.95));
        V.lampe = calee(V.camera, 0.24, 95); V.lampe.p[1] = Math.max(0.7, V.lampe.p[1]); V.ambiance = 0.018; if (E.contre) { const c = V.camera, m = portrait() && ouvert > 0 ? 1.0 : 0; V.lampe.p = [cam.c[0] + lampe[0] * 1.3 * c.x[0] + 0.35, 1.5 + 0.5 * lampe[1], -1.75 + m]; V.lampe.r = 0.16; } if (E.compare && N1 && ouvert > 0) V.autre = { x: E.volet };
        const pb = pierreDe(E.pierre); if (pb.bloc) { const w = pierreDe(pb.voisine), c = portrait(), s = pb.bloc === 1 ? 1 : -1, x = c ? 1.55 * s : 1.95 * s, z = ouvert > 0 ? mel(c ? -1.7 : -0.5, c ? -3.0 : -2.6, doux(ouvert)) : (c ? -1.7 : -0.5); V.voisine = { M: matrice(QV, [x, basVoisine(), z]), coupe: null, matiere: w.matiere, bloc: w.bloc }; V.ombres = V.ombres.slice(0, 1).concat(ouvert > 0 ? V.ombres.slice(1) : [[x, 0.7, z, 0.95]]); if (E.lentille && ouvert >= 1) V.lentille = [0.06, -0.10, v === 'pres' ? 0.19 : 0.32, lentille]; }
      }
      if (V.uv > 0) { const k = V.uv; V.lampe.c = [mel(1, 0.30, k), mel(0.90, 0.10, k), mel(0.76, 0.75, k)]; V.lampe.i *= mel(1, 0.30, k); V.aube *= mel(1, 0.22, k); }
      if (detoure != null) { V.voisine = null; V.craie = 0; V.sansTable = detoure; }
      V.pixH = 2 * V.camera.ty; return V;
    }
    const QV = P.versAxe(unit([0.5, 0.7, -0.4]), 1.1); let hv = null; const basVoisine = () => { if (!hv || hv.f !== hVoisine) { const b = tourner([-QV[0], -QV[1], -QV[2], QV[3]], [0, -1, 0]); let m = -9; for (const d of DIRS) m = Math.max(m, dot(b, d) * hVoisine.exterieur(d)); hv = { f: hVoisine, h: m - 0.015 }; } return hv.h; };
    const ID = matrice([0, 0, 0, 1], [0, 0, 0]);
    const tirage = () => ({ expo: vueMontree === 'dedans' ? 1.75 : vueMontree === 'pres' ? 1.4 : 1.12, halo: detoure != null ? 0 : vueMontree === 'dedans' ? 0.6 : 0.75, vignette: detoure != null ? 0 : 0.36, trait: E.compare && N1 && ouvert > 0 && vueMontree !== 'dedans' && vueMontree !== 'duo' ? [E.volet, 1.1 / T.canvas.width] : [0, 0] });

    /* ── le temps qui passe ── */
    let fige = false; const cristauxPrets = () => (pierreDe(E.pierre).bloc ? M.a(0).peau && niveau >= 2 : !!G && M.a(0).corps && niveau >= 2);
    function suivre(dt) {
      let b = 0; const f = 1 - Math.exp(-dt * 5), g = 1 - Math.exp(-dt * 9), c = E.cam, vers = (o, k, but, r) => { const e = but - o[k]; b = Math.max(b, Math.abs(e)); o[k] = Math.abs(e) < 2e-4 ? but : o[k] + e * r; };
      for (const j of ['az', 'el', 'd']) vers(cam, j, c[j], f); for (let j = 0; j < 3; j++) vers(cam.c, j, c.c[j], f); for (let j = 0; j < 2; j++) vers(lampe, j, E.lampe[j], g);
      if (ouvert !== E.ouvert && (cristauxPrets() || E.ouvert < ouvert)) { const s = Math.sign(E.ouvert - ouvert); if (ouvert === 0) { ctx.son.jouer('ouvre', { force: 0.9 }); ctx.vibrer && ctx.vibrer(30); } ouvert = borne(ouvert + s * dt / (calme ? 2 : 4.2), 0, 1); if ((E.ouvert - ouvert) * s <= 0) ouvert = E.ouvert; if (!ouvert) ctx.son.jouer('pierre', { force: 0.9 }); b = 1; }
      if (tourAxe !== E.tourAxe) { const e = E.tourAxe - tourAxe; tourAxe = Math.abs(e) < 0.002 ? E.tourAxe : tourAxe + e * (1 - Math.exp(-dt * 3)); b = 1; }
      if (regrandit > 0) { regrandit = Math.min(1, regrandit + dt / 6); if (regrandit >= 1) regrandit = 0; b = 1; }
      const uv = E.uv && pierreDe(E.pierre).uv ? 1 : 0; if (uvK !== uv) { uvK = borne(uvK + Math.sign(uv - uvK) * dt / 0.7, 0, 1); b = 1; }
      if (E.lentille && ouvert >= 1 && !calme && !enPause) { lentille += dt * 0.16; }
      return b > 1e-3;
    }
    /* la lampe est-elle sous le seul angle où le flocon caché s'allume ? */
    function guetter(V) {
      if (trouve || !secret || !G || V.dedans || V.seul || V.fermee) return; const m = V.moities.find((a) => !a.coupe || dot(a.coupe, secret.c.p) < a.coupe[3]); if (!m) return;
      const o = M.inv(m.M, V.camera.oeil), L = M.inv(m.M, V.lampe.p), d = unit([0, 1, 2].map((k) => secret.x[k] - o[k])), k = 2 * dot(d, secret.n), r = [0, 1, 2].map((j) => d[j] - k * secret.n[j]), v = unit([0, 1, 2].map((j) => L[j] - secret.x[j]));
      if (Math.hypot(o[0] - secret.x[0], o[1] - secret.x[1], o[2] - secret.x[2]) < 3.4 && dot(r, v) > 0.965 && dot(d, secret.c.Z) < -0.05) { trouve = true; ctx.toast('Un flocon dormait dans la pierre : un creux à six branches, vieux comme elle.'); ctx.son.jouer('tinte', { force: 0.6, hauteur: 0.8 }); }
    }
    const FINI = { eco: 12, normal: 26, beau: 56 }, BORNES = { eco: [0.6, 0.95], normal: [0.5, 0.8], beau: [0.5, 1] };
    function image(t, dt) {
      if (!actif || mort || M.perdu) return; if (aRetailler) { aRetailler = false; tailler(); remuer(); }
      M.battre(); let b = suivre(dt); repos += dt; const vive = (repos > 7 || (E.lentille && ouvert >= 1)) && !enPause && !calme;
      /* sans personne, la lampe reprend un lent voyage ; l'image posée la suit, sans redevenir floue */
      if (vive) { E.lampe[0] = lampe[0] = borne(lampe[0] + Math.cos(repos * 0.21) * dt * 0.030, -0.85, 0.85); E.lampe[1] = lampe[1] = borne(lampe[1] + Math.sin(repos * 0.29) * dt * 0.016, 0.1, 0.8); }
      if (E.vue === 'duo') { duo(); if (M.pret({ seul: true, matiere: 'roche' }) >= 1) vueMontree = 'duo'; } else if (E.vue !== 'dedans' || cristauxPrets()) vueMontree = E.vue;
      const seul = vueMontree === 'duo'; if (!M.a(0).peau && !seul) return; niveau = M.pret({ matiere: mat(), seul }); if (niveau < 1) return;
      if (b) immobile = 0; else immobile += dt; const ferme = !seul && vueMontree !== 'dedans' && ouvert === 0; let fait = false; if (!ferme && !seul && niveau < 2) return;
      if (ferme) { if (immobile < 0.2 || vive || !fige) { const V = vue(-1); fait = M.vif(V, tirage()); if (fait) fige = immobile > 0.1; } }      // le caillou fermé : une image légère suffit
      else if (immobile > 0.14 && niveau >= 3) { fige = false; if (M.passes() < (FINI[ctx.qualite.niveau] || 26) || vive) M.pose((n) => { const V = vue(n); guetter(V); return V; }, tirage(), { memoire: vive ? 12 : 0 }); }
      else { fige = false; const V = vue(-1); fait = M.vif(V, tirage()); if (fait) guetter(V); }
      if (fait && !montre) { montre = true; depart.style.opacity = '0'; setTimeout(() => depart.remove(), 600); }
      etiqueter();
    }
    function etiqueter() { const on = vueMontree === 'duo' && E.vue === 'duo'; noms.forEach((e, i) => { e.style.opacity = on ? '0.9' : '0'; if (on) { const m = ctx.marges(), ec = portrait() ? 0.42 : 0.62, k = h / 2 / (Math.tan(0.31) * cam.d); e.style.left = l / 2 + (i ? ec : -ec) * k + 'px'; e.style.top = (h + m.haut - m.bas) / 2 + 0.80 * k + 'px'; } }); }
    function duo() { if (M.a(2).corps) return; const D = P.duo(3), s = P.sommets(D.cristaux, true); M.corps({ L: D.cristaux.map(P.alleger), duree: 1, seul: true, d: P.donnees(D.cristaux), s, g: { cote: 1, B: 1, tete: new Uint32Array(2), lS: 1, hS: 1, corps: new Uint16Array(1) } }, 2); }

    /* ── ce qu'il y a sous le doigt ── */
    function toucher(p) {
      if (!G || ouvert < 1 || vueMontree === 'duo' || vueMontree === 'dedans') return null; const V = vue(-1), c = V.camera, u = (2 * p[0] / l - 1 - c.decal[0]) * c.champ[0], v = (1 - 2 * p[1] / h - c.decal[1]) * c.champ[1], D = unit([0, 1, 2].map((j) => c.x[j] * u + c.y[j] * v - c.z[j])), L = (E.compare && N1 && p[0] / l > E.volet ? N1 : G).L; let best = null;
      for (const m of V.moities) {
        const o = M.inv(m.M, c.oeil), b = M.inv(m.M, [0, 1, 2].map((j) => c.oeil[j] + D[j])), d = [0, 1, 2].map((j) => b[j] - o[j]), N = m.coupe, k = dot(N, d); if (k >= 0) continue; const tp = (N[3] - dot(N, o)) / k, q = [0, 1, 2].map((j) => o[j] + d[j] * tp); if (tp < 0 || Math.hypot(...q) > F.interieur(unit(q)) + 0.02) continue;
        for (const x of L) { if (x.genre === 2) continue; const e = P.percer(x, o, d); if (!e || e[1] < tp) continue; const t = Math.max(e[0], tp); if (!best || t < best.t) best = { t, c: x, x: [0, 1, 2].map((j) => o[j] + d[j] * t) }; }
      }
      return best;
    }
    function retirer(p) { const s = toucher(p); if (!s) return; if (s.c.id >= 60000) E.ajoutes.splice(s.c.id - 60000, 1); else E.retires.push(s.c.id); ctx.son.jouer('tinte', { force: 0.5 }); ctx.emettre('action'); repousser(true); }
    function planter(p) { const s = toucher(p); if (!s) return; const d = unit(s.x), R = F.interieur(d); E.ajoutes.push({ p: d.map((v) => v * R), n: unit(d.map((v, j) => -v + 0.35 * Math.sin(7 * v + j))), graine: 100 + E.ajoutes.length * 7 }); ctx.son.jouer('germe', { force: 0.6 }); ctx.vibrer && ctx.vibrer(20); ctx.emettre('action'); repousser(true); }

    /* ── gestes : tourner (la pierre fermée, sinon le regard), lampe, trait, germe ; deux doigts pour approcher et déplacer ── */
    const doigts = new Map(), cv = T.canvas, pos = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let pince = 0, milieu = null, prise = null, appuiLong = 0;
    const viserLampe = (p) => { const m = ctx.marges(), w = Math.min(l, h) * 0.55; E.lampe = [borne((p[0] - l / 2) / w, -0.92, 0.92), borne(-(p[1] - (h + m.haut - m.bas) / 2) / w, -0.6, 0.92)]; };
    const bas = (e) => {
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } const p = pos(e); doigts.set(e.pointerId, p); pince = 0; milieu = null; repos = 0; clearTimeout(appuiLong); prise = doigts.size === 1 ? { p, t: e.timeStamp, bouge: false, volet: E.compare && N1 && Math.abs(p[0] - E.volet * l) < 26 } : null; if (!prise || prise.volet) return;
      if (outil === 'lampe') viserLampe(p); if (outil === 'germe') appuiLong = setTimeout(() => { if (prise && !prise.bouge) { prise.bouge = true; planter(p); } }, 550);
    };
    const va = (e) => {
      const a = doigts.get(e.pointerId); if (!a) return; const p = pos(e), dx = p[0] - a[0], dy = p[1] - a[1]; doigts.set(e.pointerId, p); repos = 0; if (prise && Math.hypot(p[0] - prise.p[0], p[1] - prise.p[1]) > 8) { prise.bouge = true; clearTimeout(appuiLong); }
      if (doigts.size === 1) {
        if (prise && prise.volet) { E.volet = borne(p[0] / l, 0.03, 0.97); return remuer(); } if (outil === 'lampe') return viserLampe(p); const s = 2.6 / Math.min(l, h), rouler = (q) => { const y = [0, Math.sin(dx * s / 2), 0, Math.cos(dx * s / 2)], x = [Math.sin(dy * s / 2), 0, 0, Math.cos(dy * s / 2)], r = mulQ(mulQ(y, x), q), n = Math.hypot(...r); return r.map((v) => v / n); };
        if (outil === 'coupe' && ouvert === 0) { E.angle = angle() - dx * s * 0.5; E.decal = borne(E.decal - dy * s * 0.35, -0.4, 0.4); ctx.emettre('action'); return remuer(); }
        if (vueMontree === 'duo') { E.qp = rouler(E.qp); return remuer(); }
        if (vueMontree === 'dedans') { dansAz = borne(dansAz - dx * s * 0.5, -2.6, 2.6); dansEl = borne(dansEl + dy * s * 0.5, -1.2, 1.2); return remuer(); }
        if (ouvert === 0 && E.ouvert === 0) { E.q = rouler(E.q); return remuer(); }
        E.cam.az = borne(E.cam.az - dx * s * 0.6, -1.3, 1.3); E.cam.el = borne(E.cam.el + dy * s * 0.6, 0.12, 1.45);
      } else if (doigts.size === 2) {
        const [u, v] = [...doigts.values()], d = Math.max(20, Math.hypot(u[0] - v[0], u[1] - v[1])), c0 = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; if (pince) E.cam.d = borne(E.cam.d * pince / d, 0.75, 14); pince = d;
        if (milieu && vueMontree !== 'dedans') { const c = camera(cam, 0, 0), s = 2 * cam.d * c.ty / h; for (let j = 0; j < 3; j++) E.cam.c[j] = borne(E.cam.c[j] + (-(c0[0] - milieu[0]) * c.x[j] + (c0[1] - milieu[1]) * c.y[j]) * s, -3, 3); } milieu = c0;
      }
    };
    const leve = (e) => { const a = doigts.get(e.pointerId); doigts.delete(e.pointerId); pince = 0; milieu = null; clearTimeout(appuiLong); if (e.type === 'pointerup' && a && prise && !prise.bouge && !prise.volet && e.timeStamp - prise.t < 500 && outil === 'germe') retirer(a); prise = null; };
    const roue = (e) => { e.preventDefault(); repos = 0; E.cam.d = borne(E.cam.d * Math.exp(e.deltaY * 0.0012), 0.75, 14); };
    cv.addEventListener('pointerdown', bas); cv.addEventListener('pointermove', va); cv.addEventListener('pointerup', leve); cv.addEventListener('pointercancel', leve); cv.addEventListener('wheel', roue, { passive: false });

    const eclairer = (a, b) => { E.lampe = [a, b]; lampe[0] = a; lampe[1] = b; }, caler = () => Object.assign(cam, E.cam, { c: E.cam.c.slice() });
    function aller(v) {
      if (v === E.vue) return; repos = 0; remuer(); const avant = E.vue; if (avant === 'dedans' || avant === 'duo') eclairer(-0.55, 0.62); E.vue = v;
      if (v === 'dedans') { eclairer(-0.62, 0.45); dansAz = dansEl = 0; ctx.son.jouer('tinte', { force: 0.4 }); }
      else if (v === 'duo') { eclairer(-0.4, 0.55); E.sym = false; Object.assign(E.cam, viser('duo')); caler(); ctx.son.jouer('verre', { force: 0.4 }); }
      else { E.ouvert = v === 'caillou' ? 0 : 1; Object.assign(E.cam, viser(v)); if (avant === 'duo') caler(); }
      if ((v === 'caillou' && outil === 'germe') || (v !== 'caillou' && outil === 'coupe')) outil = 'tourner'; ctx.emettre('reglages'); ctx.emettre('neuf');
    }
    function changer(id) { if (!pierreDe(id)) id = 'geode'; if (id === E.pierre && demande) return; E.pierre = id; E.matiere = null; E.retires = []; E.ajoutes = []; E.uv = false; E.lentille = E.contre = false; E.temps = 1; trouve = false; ouvert = E.ouvert = 0; E.vue = vueMontree = 'caillou'; Object.assign(E.cam, viser('caillou')); caler(); pousser(); remuer(); }
    const texteDe = () => (E.matiere && E.matiere !== pierreDe(E.pierre).matiere ? 'Le même quartz sous une autre couleur : un peu de fer, de l’aluminium ou rien du tout.' : pierreDe(E.pierre).texte);
    const CLES = ['pierre', 'matiere', 'q', 'angle', 'decal', 'temps', 'teinte', 'lait', 'aube', 'uv', 'lampe', 'vue', 'retires', 'ajoutes'], copie = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);

    const inst = {
      taille(a, b, d) { l = a; h = b; dprVu = d; tailler(); Object.assign(E.cam, viser(E.vue)); caler(); poserDepart(); remuer(); fige = false; },
      image, actif(o) { actif = !!o; if (o) { repos = 0; fige = false; remuer(); } }, pause(o) { enPause = !!o; }, enPause: () => enPause, doux(o) { calme = !!o; },
      actions() {
        if (E.vue === 'duo') return [{ id: 'duo', nom: 'Revenir', actif: false }, { id: 'sym', nom: 'Voir la symétrie', actif: E.sym }, { id: 'soixante', nom: 'Tourner de 60°' }]; const p = pierreDe(E.pierre);
        if (p.bloc) return [{ id: 'ouvrir', nom: E.ouvert ? 'Refermer' : 'Ouvrir' }, { id: 'pres', nom: 'De près', actif: E.vue === 'pres' }, p.bloc === 1 ? { id: 'filtres', nom: 'Filtres croisés', actif: E.lentille } : { id: 'contre', nom: 'À contre-jour', actif: E.contre }, { id: 'voisine', nom: p.bloc === 1 ? 'La blanche' : 'La noire' }];
        return [{ id: 'ouvrir', nom: E.ouvert ? 'Refermer' : 'Ouvrir' }, { id: 'pres', nom: 'De près', actif: E.vue === 'pres' }, { id: 'dedans', nom: 'Entrer', actif: E.vue === 'dedans' }, N1 ? { id: 'comparer', nom: 'Comparer', actif: E.compare } : p.uv ? { id: 'uv', nom: 'Lumière noire', actif: E.uv } : { id: 'duo', nom: 'Glace et quartz' }];
      },
      action(id) {
        repos = 0; if (id === 'ouvrir') aller(E.ouvert ? 'caillou' : 'ouverte'); else if (id === 'uv') { E.uv = !E.uv; ctx.son.jouer('clic', { force: 0.4 }); remuer(); } else if (id === 'sym') { E.sym = !E.sym; remuer(); } else if (id === 'soixante') { E.tourAxe += Math.PI / 3; ctx.son.jouer('touche'); }
        else if (id === 'filtres') { E.lentille = !E.lentille; if (E.lentille && !E.ouvert) aller('ouverte'); remuer(); } else if (id === 'contre') { E.contre = !E.contre; M.sonderTout(); fige = false; remuer(); } else if (id === 'voisine') { changer(pierreDe(E.pierre).voisine); ctx.emettre('neuf'); } else if (id === 'comparer') { E.compare = !E.compare; E.volet = 0.5; remuer(); } else if (id === 'duo') aller(E.vue === 'duo' ? (E.ouvert ? 'ouverte' : 'caillou') : 'duo'); else aller(E.vue === id ? 'ouverte' : id); ctx.emettre('reglages');
      },
      outils: () => [{ id: 'tourner', nom: 'Tourner', icone: SVG('<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"/>'), actif: outil === 'tourner' }, { id: 'lampe', nom: 'Lampe', icone: SVG('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>'), actif: outil === 'lampe' },
        E.ouvert && E.vue !== 'duo' && !pierreDe(E.pierre).bloc ? { id: 'germe', nom: 'Germe', icone: SVG('<path d="M12 21V9M12 3l4 6v7l-4 5-4-5V9z"/>'), actif: outil === 'germe' } : { id: 'coupe', nom: 'Trait de coupe', icone: SVG('<circle cx="12" cy="12" r="8"/><path d="M2 14 22 10" stroke-dasharray="3 2"/>'), actif: outil === 'coupe' }],
      outil(id) { outil = id; if (id === 'germe') ctx.toast('Touche un cristal : son germe n’a jamais existé. Doigt posé : tu en plantes un.'); },
      reglages() {
        const q = pierreDe(E.pierre).mineral === 'quartz', L = [{ cle: 'pierre', nom: 'La pierre', type: 'choix', valeur: E.pierre, options: PIERRES.map((p) => ({ id: p.id, nom: p.nom })), groupe: 'matiere' }];
        if (q) L.push({ cle: 'matiere', nom: 'La couleur du quartz', type: 'choix', valeur: mat(), options: ['amethyste', 'roche', 'fume', 'citrine'].map((id) => ({ id, nom: CR.quartzRendu.MATIERES[id].nom })), groupe: 'matiere' });
        if (!pierreDe(E.pierre).bloc) L.push({ cle: 'temps', nom: 'Remonter le temps', type: 'curseur', min: 0, max: 1, pas: 0.01, valeur: E.temps, groupe: 'temps' }, { cle: 'teinte', nom: 'Profondeur de la couleur', type: 'curseur', min: 0, max: 1.6, pas: 0.05, valeur: E.teinte, groupe: 'matiere' });
        if (q) L.push({ cle: 'lait', nom: 'Racine laiteuse', type: 'curseur', min: 0, max: 1.6, pas: 0.05, valeur: E.lait, groupe: 'matiere' }); L.push({ cle: 'aube', nom: 'Lumière de l’aube', type: 'curseur', min: 0, max: 2, pas: 0.05, valeur: E.aube, groupe: 'avance' }); return L;
      },
      regler(c, v) { if (c === 'pierre') { changer(v); ctx.emettre('neuf'); } else if (['matiere', 'temps', 'teinte', 'lait', 'aube'].includes(c)) { E[c] = c === 'matiere' ? v : +v; M.sonderTout(); } repos = 0; fige = false; remuer(); if (c === 'pierre' || c === 'matiere') ctx.emettre('reglages'); },
      prereglages: () => PIERRES.map((p) => ({ id: p.id, nom: p.nom, phrase: p.phrase })), appliquer(id) { changer(id); ctx.emettre('reglages'); ctx.emettre('neuf'); },
      legende: () => (E.vue === 'duo' ? { titre: 'Glace et quartz', texte: 'Tous deux montrent six côtés. Tourne de 60° : la glace retombe sur elle-même ; le quartz échange ses trois grandes faces et ses trois petites, il lui faut 120°.' } : E.vue === 'dedans' ? { titre: 'Dans la cavité', texte: 'Tu es grand comme un grain de sable. Déplace la lampe : chaque facette renvoie la pointe d’en face.' } : E.compare && N1 ? { titre: 'Deux pierres jumelles', texte: 'À gauche la première, à droite celle au germe changé. Glisse le trait : seuls les voisins ont poussé autrement.' } : pierreDe(E.pierre).bloc ? { titre: pierreDe(E.pierre).nom + ' · ' + pierreDe(E.pierre).vrai, texte: pierreDe(E.pierre).texte } : ouvert || E.ouvert ? { titre: pierreDe(E.pierre).nom, texte: texteDe() } : { titre: 'Un caillou', texte: 'Fais-le tourner, choisis le trait de coupe, puis ouvre-le.' }),
      ouvrirSur(c) { changer(c); aller(c === 'geode' ? 'ouverte' : 'caillou'); ctx.emettre('reglages'); },
      async plaque() {
        const seul = E.vue === 'duo', cote = 320; let r; if (seul) r = await A.profil({ graine: 3, cote }); else { if (!G) return null; const N = coupeG().N, [a, b] = M.repere(N); r = await A.lame({ place: E.compare && N1 ? 1 : 0, N, A: a, B: b, cote }); } if (!r) return null; const p = pierreDe(E.pierre), nom = seul ? 'Pointe de quartz' : 'Lame : ' + (E.matiere ? CR.quartzRendu.MATIERES[mat()].nom : p.nom).toLowerCase();
        return CR.noyau.plaqueCreer({ type: seul || p.mineral === 'quartz' ? 'quartz' : p.mineral === 'pyrite' ? 'pyrite' : 'fluorite', nom, graine: p.graine, l: cote, h: cote, epaisseur: r.ep, orientation: r.ori, age: r.age, etat: inst.etat() });
      },
      etat: () => { const e = { v: 1, banc: 'pierre' }; for (const c of CLES) e[c] = copie(E[c]); return e; },
      restaurer(e) {
        if (!e) return; const cle = () => JSON.stringify([E.pierre, E.retires, E.ajoutes]), avant = cle(); for (const c of CLES) if (e[c] !== undefined) E[c] = copie(e[c]); if (!pierreDe(E.pierre)) E.pierre = 'geode'; if (cle() !== avant) pousser();
        E.ouvert = E.vue === 'caillou' ? 0 : 1; if (E.ouvert === 0 || cristauxPrets()) ouvert = E.ouvert; else ouvert = 0; if (E.vue !== 'dedans') { Object.assign(E.cam, viser(E.vue)); caler(); } lampe[0] = E.lampe[0]; lampe[1] = E.lampe[1]; fige = false; remuer(); M.sonderTout(); ctx.emettre('reglages');
      },
      async photo(largeur) {
        const w = cv.width, hh = cv.height, r = Math.min(largeur || 1600, 2400) / w, c = document.createElement('canvas'), avant = actif, seul = vueMontree === 'duo'; c.width = Math.round(w * r); c.height = Math.round(hh * r); actif = false;
        try {
          await M.fini({ matiere: mat(), seul }, seul || ouvert > 0 || vueMontree === 'dedans' ? 3 : 1); cv.width = c.width; cv.height = c.height; M.taille(c.width, c.height); M.recommencer(); const g = c.getContext('2d');
          if (vue(-1).fermee) { const p = M.part; M.part = 1; M.vif(vue(-1), tirage()); g.drawImage(cv, 0, 0); M.part = p; } else for (let fini = false; !fini && !mort;) { M.pose(vue, tirage(), { brut: true }); if (M.passes() >= 32) { M.remontrer(tirage()); g.drawImage(cv, 0, 0); fini = true; } while (M.occupee()) await new Promise((o) => setTimeout(o, 3)); }
        } finally { if (!mort) { cv.width = w; cv.height = hh; M.taille(w, hh); M.recommencer(); actif = avant; fige = false; remuer(); } } return c;
      },
      pretes: () => Promise.all([...lues, peauPrete]),
      detruire() { mort = true; clearTimeout(appuiLong); A.detruire(); M.detruire(); depart.remove(); noms.forEach((e) => e.remove()); cv.remove(); },
      _: { E, M, A, cam, tirage, get G() { return G; }, get N1() { return N1; }, get niveau() { return niveau; }, get ouvert() { return ouvert; }, get secret() { return secret; }, get trouve() { return trouve; }, viser, vue, moities, toucher, retirer, planter,
        /* essais : attendre que tout soit prêt, puis dessiner n passes entières sans attendre la boucle */
        async pret() { for (let i = 0; i < 3000 && !(pierreDe(E.pierre).bloc ? M.a(0).peau && M.a(1).peau : G && M.a(0).corps); i++) await new Promise((o) => setTimeout(o, 10)); duo(); await M.fini({ matiere: mat() }); await M.fini({ seul: true, matiere: 'roche' }); niveau = 3; },
        montrer(v, o) { E.vue = vueMontree = v; E.ouvert = ouvert = o == null ? (v === 'caillou' ? 0 : 1) : o; if (v !== 'dedans') Object.assign(E.cam, viser(v)); caler(); lampe[0] = E.lampe[0]; lampe[1] = E.lampe[1]; uvK = E.uv ? 1 : 0; tourAxe = E.tourAxe; regrandit = 0; remuer(); M.sonderTout(); }, regarder(a, b) { dansAz = a; dansEl = b; }, caler, detourer(k) { detoure = k; },
        NEF, nef: () => nef(NEF), async rendre(n, brut) { const libre = async () => { while (M.occupee()) await new Promise((o) => setTimeout(o, 2)); }; await libre(); M.recommencer(); M.scelle = true; if (!n) { M.vif(vue(-1), tirage()); await libre(); } else while (M.passes() < n) { M.pose(vue, tirage(), { brut: brut !== false, entier: true }); await libre(); await new Promise((o) => setTimeout(o, 0)); } M.scelle = false; } }
    };
    function poserDepart() { if (!depart.parentNode) return; const H = h * CR.pierreDepartEchelle / viser('caillou').d, m = ctx.marges(); depart.style.height = depart.style.width = H + 'px'; depart.style.left = (l - H) / 2 + 'px'; depart.style.top = (h + m.haut - m.bas) / 2 - H / 2 + 'px'; }
    function tailler() { const n = ctx.qualite.niveau; M.bornes = BORNES[n] || BORNES.normal; M.part = borne(M.part, M.bornes[0], M.bornes[1]); const r = T.tailler(l, h, dprVu, ctx.qualite.echelle); M.taille(r.w, r.h); }
    ctx.qualite.ecouter && ctx.qualite.ecouter(() => { if (!mort) aRetailler = true; });
    pousser(); return inst;
  }
  CR.pierreDepartEchelle = 14;      // côté de l'image de départ, en hauteurs d'écran, quand la caméra est à une unité
})(window.CR);
