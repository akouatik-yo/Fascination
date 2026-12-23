/* Le Cristal · la pierre, le banc (voir CONTRAT.md) : le caillou fermé, la coupe choisie, l'ouverture, les cristaux de près, la
   cavité vue de l'intérieur à la taille d'un grain de sable. Demande cr-pierre-croissance.js et cr-quartz-rendu.js. */
(function (CR) {
  'use strict';
  const borne = (v, a, b) => Math.min(b, Math.max(a, v)), mel = (a, b, t) => a + (b - a) * t, mel3 = (a, b, t) => a.map((v, i) => mel(v, b[i], t));
  const doux = (t) => { t = borne(t, 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };

  CR.bancs.pierre = { id: 'pierre', nom: 'La géode', phrase: 'Un caillou quelconque. À l’intérieur, des cristaux que personne n’a jamais vus.', creer };

  function creer(hote, ctx) {
    const P = CR.pierreCroissance, { unit, croix, tourner, mulQ } = P, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const T = CR.noyau.toile(hote, { budget: 1.15e6, dprMax: 1.6 }), M = CR.quartzRendu.creer(T.canvas, { restaure() { remuer(); } });
    for (const n of ['roche', 'agate', 'bois', 'voile']) CR.noyau.image('pierre-' + n).then((i) => { if (i && !mort) { M.image(n, i); remuer(); } });
    let mort = false, l = 2, h = 2, k = 1, dprVu = 1, actif = true, enPause = false, outil = 'tourner';
    const E = { graine: 7, matiere: 'amethyste', q: P.versAxe(unit([0.25, 0.9, 0.35]), 0.6), angle: null, decal: 0, ouvert: 0, qp: [0, 0.2, 0, 0.98], vue: 'caillou', temps: 1, teinte: 1, lait: 1, iris: 1, aube: 1,
      cam: { az: 0, el: 0.45, d: 6, c: [0, 0.8, 0] }, lampe: [-0.55, 0.62] };
    let ouvert = 0, vitesse = 0, immobile = 0, repos = 0, G = null, lieu = null; const cam = { az: 0, el: 0.45, d: 6, c: [0, 0.8, 0] }, lampe = [-0.55, 0.62];
    const remuer = () => { immobile = 0; };

    function pousser() { G = P.pousser({ graine: E.graine }); M.charger(G); lieu = null; appuis.clear(); remuer(); }

    /* ── poses : la pierre fermée sur le bois, puis les deux moitiés couchées face à nous ── */
    const appuis = new Map(), DIRS = Array.from({ length: 700 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 700, a = i * 2.399963, s = Math.sqrt(1 - y * y); return [s * Math.cos(a), y, s * Math.sin(a)]; });
    let SURF = null;
    /* hauteur du centre pour que la pièce touche le bois (moitié : seulement ce qui reste du côté gardé) */
    function appui(q, N) {
      if (!SURF || SURF.G !== G) { SURF = DIRS.map((d) => { const r = G.forme.exterieur(d); return [d[0] * r, d[1] * r, d[2] * r]; }); SURF.G = G; }
      const b = tourner([-q[0], -q[1], -q[2], q[3]], [0, -1, 0]); let m = -9;
      for (const s of SURF) { if (N && dot(N, s) > N[3]) continue; m = Math.max(m, dot(b, s)); } return m - 0.015;
    }
    const matrice = (q, p) => { const x = tourner(q, [1, 0, 0]), y = tourner(q, [0, 1, 0]), z = tourner(q, [0, 0, 1]); return new Float32Array([...x, 0, ...y, 0, ...z, 0, ...p, 1]); };
    const arc = (a, b) => { const c = croix(a, b), w = 1 + dot(a, b); const n = Math.hypot(...c, w); return n < 1e-4 ? [1, 0, 0, 0] : [...c.map((v) => v / n), w / n]; };
    const fraction = (q, t) => { const s = q[3] < 0 ? -1 : 1, a = Math.acos(borne(q[3] * s, -1, 1)), k2 = a < 1e-4 ? t : Math.sin(a * t) / Math.sin(a); return [q[0] * s * k2, q[1] * s * k2, q[2] * s * k2, Math.cos(a * t)]; };
    const portrait = () => l < h * 1.05;
    const angle = () => (E.angle == null ? (portrait() ? 0.16 : 1.36) : E.angle);
    function coupeG() { const t = angle(), Nw = unit([-Math.sin(t), Math.cos(t), 0.10]), N = tourner([-E.q[0], -E.q[1], -E.q[2], E.q[3]], Nw); return { Nw, N: [...N, E.decal] }; }
    function moities(o) {
      const { Nw, N } = coupeG(), h0 = appui(E.q, null);
      if (o < 0.001) return { L: [{ M: matrice(E.q, [0, h0, 0]), coupe: null }], ombres: [[0, h0, 0, 0.98]], trait: N, h0 };
      const port = portrait(), t = doux(o), out = [], ombres = [];
      for (const s of [1, -1]) {            // s = 1 : la moitié gardée sous la normale N
        const n = Nw.map((v) => v * s), devant = port ? n[1] > 0 : n[0] > 0;
        const but = port ? (devant ? unit([0.05, 0.74, 0.67]) : unit([-0.06, 0.20, 0.98])) : (devant ? unit([0.20, 0.52, 0.83]) : unit([-0.20, 0.40, 0.90]));
        const place = port ? (devant ? [0.05, 1.10] : [-0.06, -1.22]) : (devant ? [-1.03, 0.22] : [1.03, 0.02]);
        const q = mulQ(fraction(arc(n, but), t), E.q), Ns = N.map((v) => v * s), y1 = appui(q, Ns), leve = Math.sin(Math.PI * t) * (port ? (devant ? 0 : 0.55) : 0.10), fente = 0.10 * doux(o * 6) * (1 - t);
        const p = [place[0] * t + n[0] * -fente, Math.max(y1, mel(h0, y1, t)) + leve + Math.max(0, -n[1]) * fente * 1.6, place[1] * t];
        out.push({ M: matrice(q, p), coupe: Ns, miroir: s }); ombres.push([p[0] - but[0] * 0.35 * t, p[1] - but[1] * 0.35 * t, p[2] - but[2] * 0.35 * t, 0.94]);
      }
      return { L: out, ombres, trait: N, h0 };
    }

    /* ── caméra ── */
    function camera(c, bruitX, bruitY, ouverture, mise) {
      const m = ctx.marges(), fov = c.fov || 0.62, as = l / h, ty = Math.tan(fov / 2) * (as < 1 ? 1 : 1), tx = ty * as, dy = (m.bas - m.haut) / h;
      let o, z, x, y;
      if (c.oeil) { o = c.oeil.slice(); z = c.dir.map((v) => -v); x = unit(croix(c.haut || [0, 1, 0], z)); y = croix(z, x); }
      else { const ce = Math.cos(c.el), dv = [ce * Math.sin(c.az), Math.sin(c.el), ce * Math.cos(c.az)]; o = [c.c[0] + c.d * dv[0], Math.max(0.05, c.c[1] + c.d * dv[1]), c.c[2] + c.d * dv[2]]; z = unit([o[0] - c.c[0], o[1] - c.c[1], o[2] - c.c[2]]); x = unit(croix([0, 1, 0], z)); y = croix(z, x); }
      let dx2 = bruitX * 2 / T.canvas.width, dy2 = bruitY * 2 / T.canvas.height + dy;
      if (ouverture) { const a = ouverture[0], b = ouverture[1]; o = o.map((v, i) => v + a * x[i] + b * y[i]); dx2 += a / (mise * tx); dy2 += b / (mise * ty); }   // petit déplacement de l'œil : le plan de mise au point ne bouge pas
      const n = c.oeil ? 0.004 : 0.03, f = c.oeil ? 6 : 40, W = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, o), -dot(y, o), -dot(z, o), 1]), Pr = new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, -dx2, -dy2, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
      return { vp: M.mul(Pr, W), oeil: o, regard: new Float32Array([...x, ...y, ...z]), champ: [tx, ty], decal: [dx2, dy2], x, y, z, ty };
    }
    /* distance qui fait tenir une largeur et une hauteur données */
    const cadrer = (larg, haut) => { const m = ctx.marges(), t = Math.tan(0.31), u = Math.max(0.4, 1 - (m.haut + m.bas) / h); return Math.max(larg / (t * l / h), haut / (t * u)); };
    function viser(vue) {
      const port = portrait();
      if (vue === 'caillou') return { az: 0, el: 0.40, d: cadrer(1.16, 1.16), c: [0, 0.80, 0] };
      if (vue === 'ouverte') return port ? { az: 0, el: 0.62, d: cadrer(1.06, 2.0), c: [0, 0.72, -0.05] } : { az: 0, el: 0.62, d: cadrer(2.12, 1.0), c: [0, 0.62, -0.02] };
      if (vue === 'pointe') return { az: 0, el: 0.20, d: cadrer(0.5, 0.72), c: [0, 0.52, 0] };
      if (vue === 'pres') { const s = moities(1), m = s.L.find((a) => (portrait() ? a.M[14] > 0 : a.M[12] < 0)) || s.L[0]; return { az: 0.16, el: 0.98, d: 1.36, c: [m.M[12] + 0.10, m.M[13] - 0.30, m.M[14] - 0.16] }; }
      return Object.assign({}, cam);
    }
    /* un belvédère dans la cavité : au-dessus des pointes, le regard rasant vers le grand vide. On lance quelques rayons par candidat :
       rien de collé à l'œil, des pointes proches qui se dressent, et le fond de la cavité au loin. */
    function belvedere() {
      if (lieu) return lieu; const L = G.cristaux, r = P.alea(E.graine * 31 + 5); let mieux = null;
      let pied = 0; const voir = (o, d) => { let t = Infinity, q = null; for (const c of L) { const e = P.percer(c, o, d); if (e < t) { t = e; q = c; } } pied = q && P.local(q, [0, 1, 2].map((j) => o[j] + d[j] * t))[2] < q.hb * 0.75 ? 1 : 0; return t; };
      for (let i = 0; i < 46; i++) {
        const n = unit([r() * 2 - 1, r() * 1.2 - 1.05, r() * 2 - 1]), R = G.forme.interieur(n) - 0.27 - 0.12 * r(), o = n.map((v) => v * R), up = n.map((v) => -v), t1 = unit(croix(up, [r() - 0.5, r() - 0.5, r() - 0.5])), d = unit([0, 1, 2].map((j) => t1[j] * 0.80 + up[j] * 0.22)), x = unit(croix(up, d.map((v) => -v))), y = croix(d.map((v) => -v), x);
        let note = 0, court = 9;
        for (let a = -2; a <= 2; a++) for (let b = -3; b <= 3; b++) { const t = voir(o, unit([0, 1, 2].map((j) => d[j] + x[j] * a * 0.14 + y[j] * b * 0.18))); if (t === Infinity) continue; court = Math.min(court, t); note -= pied * (t < 0.42 ? 1.6 : 0.4); note += t < 0.13 ? -3 : t < 0.42 ? (b < 0 ? 1 : 0.4) : t > 0.7 ? 0.5 : 0.3; }
        if (court < 0.045) note -= 20; for (const c of L) if (c.grand) { const w = [0, 1, 2].map((j) => c.p[j] + tourner(c.q, c.pointe)[j] - o[j]), e = Math.hypot(...w); if (dot(w, d) / e > 0.88 && e > 0.12 && e < 0.7) note += 3; }
        if (!mieux || note > mieux.note) mieux = { note, oeil: o, dir: d, haut: up };
      }
      return (lieu = mieux);
    }
    let dansAz = 0, dansEl = 0;

    pousser(); Object.assign(cam, viser('caillou'));

    /* ── une image ── */
    const halton = (i, b) => { let f = 1, r = 0; i++; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
    let nPose = 0;
    function vue(pose, brut) {
      const dedans = E.vue === 'dedans', jx = pose ? halton(nPose, 2) - 0.5 : 0, jy = pose ? halton(nPose, 3) - 0.5 : 0, rl = pose ? Math.sqrt(halton(nPose, 5)) : 0, al = 6.2832 * halton(nPose, 7);
      if (!nPose) M.recommencer();
      const V = { matiere: E.matiere, temps: G.duree * (0.02 + 0.98 * E.temps), teinte: E.teinte, lait: E.lait, iris: E.iris, aube: E.aube, brut, disp: pose ? [-0.007, 0, 0.009][nPose % 3] : 0 };
      if (E.vue === 'pointe') {
        V.moities = [{ M: matrice(E.qp, [0, 0.05, 0]), coupe: null }]; V.ombres = [[0, 0.25, 0, 0.26]]; V.camera = camera(cam, jx, jy, pose ? [0.008 * rl * Math.cos(al), 0.008 * rl * Math.sin(al)] : null, cam.d); V.pixH = 2 * V.camera.ty; const c = V.camera;
        V.lampe = { p: [0, 1, 2].map((j) => cam.c[j] + 3.2 * (c.x[j] * lampe[0] + c.y[j] * lampe[1] + c.z[j] * Math.sqrt(Math.max(0.12, 1 - lampe[0] * lampe[0] - lampe[1] * lampe[1])))), r: 0.2, i: 110 }; V.temps = 1; V.teinte = E.teinte * 0.16; V.lait = E.lait * 0.3; V.ambiance = 0.02;
      } else if (dedans) {
        const b = belvedere(), v = b.dir, x = unit(croix(v, b.haut)), y = croix(x, v), ce = Math.cos(dansEl), d = unit([0, 1, 2].map((j) => v[j] * ce * Math.cos(dansAz) + x[j] * ce * Math.sin(dansAz) + y[j] * Math.sin(dansEl)));
        const c = { oeil: b.oeil, dir: d, haut: b.haut, fov: portrait() ? 1.25 : 0.95 }, f = 0.0006; V.camera = camera(c, jx, jy, pose ? [f * rl * Math.cos(al), f * rl * Math.sin(al)] : null, 0.30);
        const z = 0.12 + 0.16 * (0.5 - 0.5 * lampe[1]), p = b.oeil.map((o, j) => o + d[j] * z + V.camera.x[j] * lampe[0] * 0.26 + V.camera.y[j] * lampe[1] * 0.26);
        V.lampe = { p, r: 0.012, i: 450, c: [1, 0.90, 0.76], lueur: [0.012, 0.03] }; V.dedans = true; V.sansTable = true; V.ambiance = 0.012; V.lait = E.lait * 0.3; V.moities = [{ M: matrice([0, 0, 0, 1], [0, 0, 0]), coupe: null }]; V.pixH = 2 * V.camera.ty; V.aube = 0.5 * E.aube;
      } else {
        const s = moities(ouvert), f = E.vue === 'pres' ? 0.007 : 0.010; V.moities = s.L; V.ombres = s.ombres; V.trait = s.trait; V.craie = 1 - doux(ouvert * 8); V.fermee = ouvert < 0.001;
        V.camera = camera(cam, jx, jy, pose ? [f * rl * Math.cos(al), f * rl * Math.sin(al)] : null, cam.d * (E.vue === 'pres' ? 0.98 : 0.95)); V.pixH = 2 * V.camera.ty;
        const c = V.camera; V.lampe = { p: [0, 1, 2].map((j) => cam.c[j] + 3.4 * (c.x[j] * lampe[0] + c.y[j] * lampe[1] + c.z[j] * Math.sqrt(Math.max(0.12, 1 - lampe[0] * lampe[0] - lampe[1] * lampe[1])))), r: 0.24, i: 95 }; V.lampe.p[1] = Math.max(0.7, V.lampe.p[1]);
        V.ambiance = 0.018;
      }
      return V;
    }
    const suivre = (dt) => {
      let bouge = 0; const f = 1 - Math.exp(-dt * 5), g = 1 - Math.exp(-dt * 9), c = E.cam;
      for (const j of ['az', 'el', 'd']) { const e = c[j] - cam[j]; bouge = Math.max(bouge, Math.abs(e)); cam[j] += e * f; if (Math.abs(e) < 2e-4) cam[j] = c[j]; }
      for (let j = 0; j < 3; j++) { const e = c.c[j] - cam.c[j]; bouge = Math.max(bouge, Math.abs(e)); cam.c[j] += e * f; if (Math.abs(e) < 2e-4) cam.c[j] = c.c[j]; }
      for (let j = 0; j < 2; j++) { const e = E.lampe[j] - lampe[j]; bouge = Math.max(bouge, Math.abs(e)); lampe[j] += e * g; if (Math.abs(e) < 2e-4) lampe[j] = E.lampe[j]; }
      if (ouvert !== E.ouvert) { const s = Math.sign(E.ouvert - ouvert); ouvert = borne(ouvert + s * dt / (ctx.reduit ? 2 : 4.2), 0, 1); if ((E.ouvert - ouvert) * s <= 0) ouvert = E.ouvert; bouge = 1; }
      return bouge > 1e-3;
    };
    const FINI = { eco: 24, normal: 48, beau: 96 };
    function image(t, dt) {
      if (!actif || mort || M.perdu) return;
      let b = suivre(dt); repos += dt;
      /* la lampe reprend son lent voyage quand personne ne touche à rien : la vue posée se remet alors à scintiller */
      if (!enPause && repos > 9) { const u = (repos - 9) % 22; if (u < 9) { E.lampe[0] += Math.cos(repos * 0.23) * dt * 0.055; E.lampe[1] = borne(E.lampe[1] + Math.sin(repos * 0.31) * dt * 0.03, 0.1, 0.8); E.lampe[0] = borne(E.lampe[0], -0.8, 0.8); b = true; } }
      if (b) immobile = 0; else immobile += dt;
      if (immobile > 0.12) { if (nPose >= FINI[ctx.qualite.niveau]) return; M.dessiner(vue(true), true, tirage()); nPose++; }
      else { nPose = 0; M.dessiner(vue(false), false, tirage()); }
    }
    const tirage = () => (E.vue === 'dedans' ? { expo: 1.15, halo: 0.9 } : { expo: E.vue === 'pres' ? 1.4 : 1.1 });

    /* ── gestes : tourner (la pierre fermée, sinon le regard), lampe, deux doigts pour approcher ── */
    const doigts = new Map(); let pince = 0;
    const cv = T.canvas, pos = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const bas = (e) => { try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } doigts.set(e.pointerId, pos(e)); pince = 0; repos = 0; if (outil === 'lampe' && doigts.size === 1) viserLampe(pos(e)); };
    const viserLampe = (p) => { const m = ctx.marges(), w = Math.min(l, h) * 0.55; E.lampe = [borne((p[0] - l / 2) / w, -0.92, 0.92), borne(-(p[1] - (h + m.haut - m.bas) / 2) / w, -0.6, 0.92)]; };
    const va = (e) => {
      const a = doigts.get(e.pointerId); if (!a) return; const p = pos(e), dx = p[0] - a[0], dy = p[1] - a[1]; doigts.set(e.pointerId, p); repos = 0;
      if (doigts.size === 1) {
        if (outil === 'lampe') return viserLampe(p); const s = 2.6 / Math.min(l, h);
        if (outil === 'coupe' && ouvert === 0) { E.angle = angle() - dx * s * 0.5; E.decal = borne(E.decal - dy * s * 0.35, -0.4, 0.4); ctx.emettre('action'); return remuer(); }
        if (E.vue === 'dedans') { dansAz = borne(dansAz - dx * s * 0.5, -2.6, 2.6); dansEl = borne(dansEl + dy * s * 0.5, -1.2, 1.2); return remuer(); }
        if (ouvert === 0 && E.ouvert === 0) { const x = [0, 0, 0, 1]; const qy = [0, Math.sin(dx * s / 2), 0, Math.cos(dx * s / 2)], qx = [Math.sin(dy * s / 2), 0, 0, Math.cos(dy * s / 2)]; E.q = mulQ(mulQ(qy, qx), E.q); const n = Math.hypot(...E.q); E.q = E.q.map((v) => v / n); return remuer(x); }
        E.cam.az = borne(E.cam.az - dx * s * 0.6, -1.3, 1.3); E.cam.el = borne(E.cam.el + dy * s * 0.6, 0.12, 1.45);
      } else if (doigts.size === 2) {
        const [u, v] = [...doigts.values()], d = Math.hypot(u[0] - v[0], u[1] - v[1]); if (pince) { E.cam.d = borne(E.cam.d * pince / d, 0.75, 14); } pince = d;
        const c = camera(cam, 0, 0), s = cam.d * c.ty / h; for (let j = 0; j < 3; j++) E.cam.c[j] += (-dx * c.x[j] + dy * c.y[j]) * s;
      }
    };
    const leve = (e) => { doigts.delete(e.pointerId); pince = 0; };
    const roue = (e) => { e.preventDefault(); repos = 0; E.cam.d = borne(E.cam.d * Math.exp(e.deltaY * 0.0012), 0.75, 14); };
    cv.addEventListener('pointerdown', bas); cv.addEventListener('pointermove', va); cv.addEventListener('pointerup', leve); cv.addEventListener('pointercancel', leve); cv.addEventListener('wheel', roue, { passive: false });

    function aller(v) {
      if (v === E.vue) return; repos = 0; remuer();
      if (v === 'dedans') { E.vue = v; E.lampe = [-0.62, 0.45]; lampe[0] = -0.62; lampe[1] = 0.45; dansAz = dansEl = 0; ctx.son.jouer('tinte', { force: 0.4 }); }
      else { if (E.vue === 'dedans') { E.lampe = [-0.55, 0.62]; lampe[0] = -0.55; lampe[1] = 0.62; } E.vue = v; const o = v === 'caillou' ? 0 : 1; if (E.ouvert !== o) { E.ouvert = o; ctx.son.jouer(o ? 'ouvre' : 'pierre', { force: 0.9 }); ctx.vibrer && ctx.vibrer(30); } Object.assign(E.cam, viser(v)); }
      ctx.emettre('reglages');
    }
    const inst = {
      taille(a, b, d) { l = a; h = b; dprVu = d; k = 0; tailler(); Object.assign(E.cam, viser(E.vue)); Object.assign(cam, E.cam, { c: E.cam.c.slice() }); remuer(); },
      image, actif(o) { actif = !!o; if (o) { repos = 0; remuer(); } }, pause(o) { enPause = !!o; }, enPause: () => enPause,
      actions: () => [{ id: 'ouvrir', nom: E.ouvert ? 'Refermer' : 'Ouvrir' }, { id: 'pres', nom: 'De près', actif: E.vue === 'pres' }, { id: 'dedans', nom: 'Entrer', actif: E.vue === 'dedans' }],
      action(id) { if (id === 'ouvrir') aller(E.ouvert ? 'caillou' : 'ouverte'); else aller(E.vue === id ? 'ouverte' : id); },
      outils: () => [{ id: 'tourner', nom: 'Tourner', icone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"/></svg>', actif: outil === 'tourner' }, { id: 'lampe', nom: 'Lampe', icone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></svg>', actif: outil === 'lampe' }, { id: 'coupe', nom: 'Trait de coupe', icone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8"/><path d="M2 14 22 10" stroke-dasharray="3 2"/></svg>', actif: outil === 'coupe' }],
      outil(id) { outil = id; },
      reglages: () => [
        { cle: 'matiere', nom: 'Le quartz', type: 'choix', valeur: E.matiere, options: Object.keys(CR.quartzRendu.MATIERES).map((id) => ({ id, nom: CR.quartzRendu.MATIERES[id].nom })), groupe: 'matiere' },
        { cle: 'temps', nom: 'Remonter le temps', type: 'curseur', min: 0, max: 1, pas: 0.01, valeur: E.temps, groupe: 'temps' },
        { cle: 'teinte', nom: 'Profondeur de la couleur', type: 'curseur', min: 0, max: 1.6, pas: 0.05, valeur: E.teinte, groupe: 'matiere' },
        { cle: 'lait', nom: 'Racine laiteuse', type: 'curseur', min: 0, max: 1.6, pas: 0.05, valeur: E.lait, groupe: 'matiere' },
        { cle: 'aube', nom: 'Lumière de l’aube', type: 'curseur', min: 0, max: 2, pas: 0.05, valeur: E.aube, groupe: 'avance' }],
      regler(c, v) { if (!(c in E)) return; E[c] = v; repos = 0; remuer(); M.sonderTout(); ctx.emettre('reglages'); },
      prereglages: () => [{ id: '7', nom: 'Le premier caillou', phrase: 'Améthyste, violet profond' }, { id: '11', nom: 'Le deuxième', phrase: 'Une autre pierre, d’autres cristaux' }],
      appliquer(id) { E.graine = +id || 7; pousser(); aller('caillou'); },
      legende: () => (E.vue === 'dedans' ? { titre: 'Dans la cavité', texte: 'Tu es grand comme un grain de sable. Chaque facette renvoie la pointe d’en face.' } : ouvert || E.ouvert ? { titre: CR.quartzRendu.MATIERES[E.matiere].nom, texte: E.matiere === 'roche' ? 'Le même quartz, sans rien pour le teinter : limpide aux pointes, laiteux près de la roche.' : 'La couleur est venue à la fin : pâle près de la roche, profonde aux pointes.' } : { titre: 'Un caillou', texte: 'Fais-le tourner, choisis le trait de coupe, puis ouvre-le.' }),
      ouvrirSur(c) { aller(c === 'geode' ? 'ouverte' : 'caillou'); },
      etat: () => ({ v: 1, banc: 'pierre', graine: E.graine, matiere: E.matiere, q: E.q.slice(), angle: E.angle, decal: E.decal, vue: E.vue, temps: E.temps, teinte: E.teinte, lait: E.lait, aube: E.aube, lampe: E.lampe.slice() }),
      restaurer(e) { if (!e) return; const g = E.graine; for (const c of ['graine', 'matiere', 'q', 'angle', 'decal', 'temps', 'teinte', 'lait', 'aube', 'lampe', 'vue']) if (e[c] !== undefined) E[c] = Array.isArray(e[c]) ? e[c].slice() : e[c]; if (E.graine !== g) pousser(); E.ouvert = ouvert = E.vue === 'caillou' ? 0 : 1; if (E.vue !== 'dedans') { Object.assign(E.cam, viser(E.vue)); Object.assign(cam, E.cam, { c: E.cam.c.slice() }); } remuer(); M.sonderTout(); ctx.emettre('reglages'); },
      async photo(largeur) { const w = cv.width, hh = cv.height, r = Math.min(largeur || 1600, 2400) / w, c = document.createElement('canvas'); c.width = Math.round(w * r); c.height = Math.round(hh * r); try { cv.width = c.width; cv.height = c.height; M.taille(c.width, c.height); for (nPose = 0; nPose < 40; nPose++) { M.dessiner(vue(true, true), true, tirage()); if (nPose % 4 === 3) await new Promise((o) => setTimeout(o, 0)); } M.remontrer(tirage()); c.getContext('2d').drawImage(cv, 0, 0); } finally { cv.width = w; cv.height = hh; M.taille(w, hh); remuer(); } return c; },
      detruire() { mort = true; M.detruire(); cv.remove(); },
      _: { E, M, seule(g, o) { E.vue = 'pointe'; M.charger(P.pointeSeule(g || 3, o)); Object.assign(E.cam, viser('pointe')); Object.assign(cam, E.cam, { c: E.cam.c.slice() }); }, cam, get G() { return G; }, poser(o) { ouvert = E.ouvert = o; }, sauter() { Object.assign(cam, E.cam, { c: E.cam.c.slice() }); lampe[0] = E.lampe[0]; lampe[1] = E.lampe[1]; }, viser, rendre(n, brut) { nPose = 0; if (!n) { M.dessiner(vue(false), false, tirage()); return; } for (; nPose < n; nPose++) M.dessiner(vue(true, brut !== false), true, tirage()); }, regarder(a, b) { dansAz = a; dansEl = b; }, vue, moities }
    };
    function tailler() { M.part = { eco: 0.55, normal: 0.66, beau: 0.85 }[ctx.qualite.niveau] || 0.66; const r = T.tailler(l, h, dprVu, ctx.qualite.echelle); k = r.k; M.taille(r.w, r.h); }
    ctx.qualite.ecouter && ctx.qualite.ecouter(() => { if (!mort) { aRetailler = true; } }); let aRetailler = false;
    const image0 = inst.image; inst.image = (t, dt) => { if (aRetailler) { aRetailler = false; tailler(); remuer(); } image0(t, dt); };
    return inst;
  }
})(window.CR);
