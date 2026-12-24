/* La Note qu'on peut ramasser — un plateau : une plaque, sa réponse à la note et ses grains (global CY.plateau).
   La note (une ou plusieurs composantes) pousse la plaque au bouton rouge ; chaque mode propre répond selon son accord, son
   amortissement et sa valeur sous le bouton ; leur somme complexe donne la vitesse de vibration en tout point ; les grains en vivent.
   Vitesse modale : V_n = iω F φ_n(x_s) / (ω_n² − ω² + 2iζωω_n), rejointe avec l'inertie propre du mode (τ = 1/ζω_n).
   Poussée réglée en vitesse, course limitée comme un vrai excitateur (compression douce) : deux conventions, dites dans les notes. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {}), TAU = Math.PI * 2, { FORMES, MATIERES, hertz, distance, demande } = CY.formes;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, k) => a + (b - a) * k;
  const V0 = 420, VLIM = 270, ZREF = 0.006, TABLE = 46, GR = 160, G2 = GR * GR;   // mm/s : poussée, course limite ; amortissement de référence ; hauteur au-dessus de la table (mm)
  // hasard reproductible : deux plateaux semés avec la même graine partent exactement du même sable
  function hasard(g) { let a = g >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // K : { forme, ratio, taille, matiere, vis, source: [x, y] mm, dessin: { rayons, taille } | null }
  function creer(C, K, o) {
    const G = CY.grains.creer(C, { tas: o.tas }), S = {}; let sdfT = null, champT = null, M = null, b = 1, sdf = () => -1, ticket = 0, mort = false, omegas = null, champ = null, phiS = null, phiCle = '', phiM = null, sale = true, guideSale = true, tasAge = 9, reste = 0, aVerser = 0, suivant = 0, pluie = 0, vider = 0, visN = null, visT = 0, calme = 0;
    const bancs = new Map(), frappe = { v: null, actif: false };
    const F = () => (K.forme === 'dessin' && K.dessin ? { type: 'contour', rayons: K.dessin.rayons, symetrique: false } : FORMES[K.forme] || FORMES.carre), mat = () => MATIERES[K.matiere], large = () => (K.forme === 'dessin' && K.dessin ? K.dessin.taille : K.taille);
    function textures() { champT = C.texture(GR, GR, { format: 'rgba16f', donnees: new Float32Array(G2 * 4) }); sdfT = null; }
    textures();

    /* ── forme et modes ── */
    function poser() {
      b = K.forme === 'rectangle' ? K.ratio : 1; const f = F(), T = large(), libre = K.forme === 'dessin', d = libre ? { type: 'contour', nu: mat().nu, vis: K.vis ? .028 : 0, grille: GR, max: 90, demi: .54, rayons: f.rayons, symetrique: false, degre: 22, angles: 200 } : demande(K.forme, { nu: mat().nu, vis: K.vis, b, max: 120 });
      S.D = d.demi * T; sdf = distance(f, b); S.f = f; S.T = T; G.S.D = S.D; G.S.table = TABLE;
      const n = 256, t = new Float32Array(n * n * 4), s = new Float32Array(n * n); let dedans = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = (s[j * n + i] = sdf(((i + .5) / n * 2 - 1) * d.demi, ((j + .5) / n * 2 - 1) * d.demi) * T); if (v < 0) dedans++; }
      S.aire = dedans / (n * n) * 4 * S.D * S.D;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = 4 * (j * n + i), a = s[j * n + Math.min(n - 1, i + 1)] - s[j * n + Math.max(0, i - 1)], c = s[Math.min(n - 1, j + 1) * n + i] - s[Math.max(0, j - 1) * n + i], l = Math.hypot(a, c) || 1; t[q] = s[j * n + i]; t[q + 1] = a / l; t[q + 2] = c / l; }
      if (sdfT) C.liberer(sdfT); sdfT = C.texture(n, n, { format: 'rgba16f', donnees: t }); guideSale = true; tasAge = 9; P_.version++;
      const moi = ++ticket; P_.calcul = true;
      return CY.modes.calculer(d).then((r) => {
        if (mort || moi !== ticket) return false; M = r; P_.calcul = false; const nb = r.lam.length, h = hertz(mat(), S.T);
        P_.freqs = Float64Array.from(r.lam, (l) => Math.max(l * h, 7)); omegas = P_.freqs.map((x) => TAU * x);   // mouvements d'ensemble : la suspension, vers 7 Hz
        bancs.clear(); frappe.v = new Float64Array(nb); frappe.actif = false; champ = champ || { r: new Float32Array(G2), i: new Float32Array(G2), e: new Float32Array(G2), t: new Float32Array(G2 * 4) }; sale = true; return true;
      });
    }
    // valeur des modes en un point (mm)
    function phiEn(x, y) {
      const n = GR, u = borne((x / (2 * S.D) + .5) * n - .5, 0, n - 1.001), v = borne((y / (2 * S.D) + .5) * n - .5, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, c = v - j, r = new Float64Array(M.lam.length), f = M.phi;
      for (let m = 0; m < r.length; m++) { const k = m * G2 + j * n + i; r[m] = (f[k] * (1 - a) + f[k + 1] * a) * (1 - c) + (f[k + n] * (1 - a) + f[k + n + 1] * a) * c; }
      return r;
    }
    function couplage() { const k = K.source.join(); if (k !== phiCle || phiM !== M) { phiS = phiEn(K.source[0], K.source[1]); phiCle = k; phiM = M; } return phiS; }
    // réponse établie à une composante : écrit Re et Im ; rend la vitesse efficace avant compression
    function etablie(f, amp, re, im) {
      const w = TAU * f, z = mat().zeta, ph = couplage(), F0 = V0 * amp * 2 * ZREF * w; let s = 0;
      for (let n = 0; n < ph.length; n++) { const wn = omegas[n], a = wn * wn - w * w, c = 2 * z * w * wn, k = w * F0 * ph[n] / (a * a + c * c), r = k * c, i = k * a; if (re) { re[n] = r; im[n] = i; } s += r * r + i * i; }
      return Math.sqrt(s);
    }
    const compresse = (v) => 1 / (1 + v / VLIM);
    const R2 = {};
    function vibrer(comps, dt) {
      if (!M) return; const nb = M.lam.length, z = mat().zeta, vus = new Set(); let bouge = false, tot = 0;
      if (!R2.r || R2.r.length !== nb) { R2.r = new Float64Array(nb); R2.i = new Float64Array(nb); } const re = R2.r, im = R2.i;
      comps.forEach((c, rang) => {
        vus.add(c.id); let B = bancs.get(c.id); if (!B) { B = { r: new Float64Array(nb), i: new Float64Array(nb), w: 0 }; bancs.set(c.id, B); }
        const g = compresse(etablie(c.freq, c.amplitude, re, im)); B.w = TAU * c.freq; if (!rang) P_.omega = B.w; B.rang = rang;
        for (let n = 0; n < nb; n++) {
          const k = Math.exp(-z * omegas[n] * dt), a = borne((omegas[n] - B.w) * dt, -40, 40), cs = Math.cos(a) * k, sn = Math.sin(a) * k, dr = B.r[n] - re[n] * g, di = B.i[n] - im[n] * g;
          const nr = re[n] * g + dr * cs - di * sn, ni = im[n] * g + dr * sn + di * cs; if (Math.abs(nr - B.r[n]) + Math.abs(ni - B.i[n]) > .25) bouge = true; B.r[n] = nr; B.i[n] = ni; tot += nr * nr + ni * ni;
        }
      });
      for (const [id, B] of bancs) if (!vus.has(id)) {
        let s = 0; for (let n = 0; n < nb; n++) { const k = Math.exp(-z * omegas[n] * dt); B.r[n] *= k; B.i[n] *= k; s += B.r[n] ** 2 + B.i[n] ** 2; } B.rang = 9; bouge = true; tot += s; if (s < .5) bancs.delete(id);
      }
      if (frappe.actif) { let s = 0; for (let n = 0; n < nb; n++) { frappe.v[n] *= Math.exp(-z * omegas[n] * dt); s += frappe.v[n] ** 2; } bouge = true; tot += s; if (s < .5) frappe.actif = false; }
      P_.energie = Math.sqrt(tot);
      if (bouge || sale) { calculerChamp(); sale = false; }
    }
    const dominante = () => { let d = null; for (const B of bancs.values()) if (!d || B.rang < d.rang) d = B; return d; };
    const forts = (B, seuil, max) => { const L = []; let m = 0; for (let n = 0; n < B.r.length; n++) { const a = Math.hypot(B.r[n], B.i[n]); if (a > m) m = a; L.push([a, n]); } return L.filter((x) => x[0] > m * seuil && x[0] > .02).sort((x, y) => y[0] - x[0]).slice(0, max).map((x) => x[1]); };
    function calculerChamp() {
      const { r, i, e, t } = champ, ph = M.phi, dom = dominante(); r.fill(0); i.fill(0); e.fill(0);
      if (dom) for (const n of forts(dom, .012, 28)) { const a = dom.r[n], c = dom.i[n], q = n * G2; for (let k = 0; k < G2; k++) { const f = ph[q + k]; r[k] += a * f; i[k] += c * f; } }
      for (const B of bancs.values()) if (B !== dom) {   // composantes de fréquences différentes : leurs énergies s'ajoutent
        const x = R2.x || (R2.x = new Float32Array(G2)), y = R2.y || (R2.y = new Float32Array(G2)); x.fill(0); y.fill(0);
        for (const n of forts(B, .05, 10)) { const a = B.r[n], c = B.i[n], q = n * G2; for (let k = 0; k < G2; k++) { const f = ph[q + k]; x[k] += a * f; y[k] += c * f; } }
        for (let k = 0; k < G2; k++) e[k] += x[k] * x[k] + y[k] * y[k];
      }
      if (frappe.actif) for (const n of forts({ r: frappe.v, i: frappe.v }, .08, 24)) { const a = frappe.v[n] ** 2, q = n * G2; for (let k = 0; k < G2; k++) { const f = ph[q + k]; e[k] += a * f * f; } }
      let m = 1; for (let k = 0; k < G2; k++) { t[4 * k] = r[k]; t[4 * k + 1] = i[k]; t[4 * k + 2] = Math.sqrt(e[k]); const v = r[k] * r[k] + i[k] * i[k]; if (v > m) m = v; }
      P_.Vmax = Math.sqrt(m); C.envoyer(champT, t); guideSale = true; P_.champs++;
    }
    const reponse = (f) => { if (!M) return 0; const v = etablie(f, .7); return borne(v * compresse(v) / 190, 0, 1); };
    function resonances() {
      if (!M) return []; const L = [];
      for (let n = 0; n < P_.freqs.length; n++) { const f = P_.freqs[n]; if (f < 12) continue; const s = reponse(f); if (s < .12 || s < reponse(f * 1.004) * .999 || s < reponse(f * .996) * .999) continue; const d = L[L.length - 1]; if (d && f / d.freq < 1.008) { if (s > d.force) L[L.length - 1] = { freq: f, force: s, mode: n }; } else L.push({ freq: f, force: s, mode: n }); }
      return L;
    }
    // la résonance la plus franche près d'une fréquence réduite
    function accord(lam) { const c = lam * hertz(mat(), S.T || large()); let m = null, s = -1; for (const r of resonances()) { const k = r.force * Math.exp(-(Math.log(r.freq / c) ** 2) / .01); if (k > s) { s = k; m = r; } } return m && s > 1e-6 ? m.freq : c; }
    function placerSource(x, y) { const T = S.T, d = (a, c) => sdf(a / T, c / T) * T; for (let i = 0; i < 60 && d(x, y) > -7; i++) { x *= .97; y *= .97; } if (K.vis) { const l = Math.hypot(x, y); if (l < 16) { const n = l > .5 ? 16 / l : 0; x = n ? x * n : 16; y *= n; } } else if (Math.hypot(x, y) < 5) x = y = 0; K.source = [x, y]; }
    function frapper(x, y, force) {
      if (!M || sdf(x / S.T, y / S.T) > 0) return null; const ph = phiEn(x, y), L = []; let s = 0; for (let n = 0; n < ph.length; n++) { const f = P_.freqs[n], a = ph[n] * Math.exp(-((f / 1500) ** 2)) * (f < 8 ? 0 : 1); s += a * a; L.push([a, n]); }
      const g = 1000 * force / Math.sqrt(s || 1); for (const [a, n] of L) frappe.v[n] = Math.hypot(frappe.v[n], a * g); frappe.actif = true;
      const p = L.filter((c) => Math.abs(c[0]) > .02).sort((a, c) => Math.abs(c[0]) - Math.abs(a[0])).slice(0, 12), m = Math.abs(p[0] ? p[0][0] : 1); return p.map(([a, n]) => ({ freq: P_.freqs[n], amplitude: Math.abs(a) / m, tau: 1 / (mat().zeta * omegas[n]) }));
    }

    /* ── grains ── */
    const juste = () => Math.min(1, 1.2 * S.aire / 90000) * .8;     // la quantité de sable suit la surface
    // tous les grains existent dès le départ : une part sur la plaque, un sur cinq (au moins) dans le flacon
    function semer(n, graine, vide) {
      n = G.arrondi(n); const p = new Float32Array(n * 4), v = new Float32Array(n * 4), al = hasard(graine), part = juste() / .8; suivant = 0; pluie = 0; vider = 0;
      for (let i = 0; i < n; i++) {
        const q = 4 * i; p[q + 3] = al(); const garde = al(); if (i % 5 === 4 || garde > part || vide) { p[q + 2] = -999; continue; }
        let x, y, essais = 0; do { x = (al() * 2 - 1) * S.D; y = (al() * 2 - 1) * S.D; essais++; } while (essais < 80 && (sdf(x / S.T, y / S.T) * S.T > -1.5 || al() > .55 + .45 * Math.sin(x * .021 + 1.3 * Math.sin(y * .017)) * Math.cos(y * .019 + 1.1 * Math.sin(x * .013))));
        p[q] = x; p[q + 1] = y; p[q + 2] = .3 + al() * .4; v[q + 3] = 1;
      }
      G.charger(p, v); G.semence(graine); visN = null; tasAge = 9; reste = 0;
    }
    // qualité : on glisse vers n grains en quatre secondes, à volume de sable constant
    function viser(n, dm) { n = G.arrondi(n); if (visN && visN.n === n) return; if (n === G.N && !visN) { G.S.dm = dm; return; } const monte = n > G.N; visN = { n, dm, de: G.N, dm0: G.S.dm, monte }; visT = 0; if (monte) G.hausser(n); }
    function glisser(dt) {
      if (!visN) return; visT = Math.min(1, visT + dt / 4); const k = visN.monte ? 1 - visT : visT, haut = visN.monte ? visN.n : visN.de, bas = visN.monte ? visN.de : visN.n, bande = 1 + (haut - bas) * .5 * (1 - k);
      G.S.fonte = [mix(haut + bande, bas + 1, k), bande]; G.S.dm = mix(visN.dm0, visN.dm, visT); tasAge = 9; if (visT >= 1) { G.garder(visN.n); G.S.dm = visN.dm; suivant %= G.N; visN = null; }
    }
    // doigts : [{ a: [x, y], p: [x, y], rayon }] en mm ; bec : [x, y] | null
    function avancer(m, dt, allure, doigts, bec, bord) {
      const change = guideSale; if (guideSale) { G.guider(champT, sdfT); guideSale = false; } glisser(dt);
      reste += dt * allure * 60; const n = Math.min(allure > 1 ? 4 : 3, Math.floor(reste + .02)); reste = borne(reste - n, 0, 1); if (n <= 0) return 0;
      const V2 = doigts.slice(0, 2).map((d) => { const vx = (d.p[0] - d.a[0]) / Math.max(dt, .008), vy = (d.p[1] - d.a[1]) / Math.max(dt, .008), s = Math.hypot(vx, vy), k = s > 900 ? 900 / s : 1; return [vx * k, vy * k, d.rayon, 1]; });
      let N1 = 0; if (pluie > 0) { N1 = Math.min(pluie, Math.ceil(G.N * dt / 1.6)); pluie -= N1; } else if (bec) { aVerser += 9000 * dt * (G.N / 80000); N1 = Math.floor(aVerser); aVerser -= N1; }
      calme = change || V2.length || bec || pluie > 0 ? 0 : calme + dt; const pas = calme > 7 ? 6 : 3 /* figure posée : le tas change lentement */; if ((tasAge += n) >= (V2.length || bec || pluie ? 1 : pas)) { G.entasser(m); tasAge = 0; }
      P_.pas += n; for (let i = 0; i < n; i++) {
        const f0 = i / n, f1 = (i + 1) / n, dg = new Float32Array(8), dv = new Float32Array(8); V2.forEach((v, k) => { const { a, p } = doigts[k]; dg.set([mix(a[0], p[0], f0), mix(a[1], p[1], f0), mix(a[0], p[0], f1), mix(a[1], p[1], f1)], 4 * k); dv.set(v, 4 * k); });
        const nv = i === 0 ? N1 : 0; G.pas(m, { uS: sdfT, uOmega: P_.omega, uVis: K.vis ? 7 : 0, uBord: bord ? 1 : 0, uVeille: calme > 4 ? .22 : 1, uVide: vider, uDoigt: dg, uDoigtV: dv, uVerse: pluie > 0 || !bec ? [0, 0, S.T * .5, 60] : [bec[0], bec[1], 5, 40], uVerseN: [suivant, nv] }); suivant = (suivant + nv) % G.N; vider = 0;
      }
      let s = 0; for (const v of V2) s = Math.max(s, Math.hypot(v[0], v[1])); return s;
    }
    // empreinte : un bit par grain (sur la plaque ou au flacon), puis x et y sur 12 bits (0,08 mm pour une plaque de 30 cm) pour ceux de la plaque, dans l'ordre
    function quantifier() {
      const { p, v } = G.lire(), n = G.N, ici = new Uint8Array(Math.ceil(n / 8)); let k = 0; for (let i = 0; i < n; i++) if (Math.floor(v[4 * i + 3]) === 1) { ici[i >> 3] |= 1 << (i & 7); k++; }
      const o = new Uint8Array(k * 3), c = (x) => borne(Math.round((x / (2 * S.D) + .5) * 4095), 0, 4095); let q = 0;
      for (let i = 0; i < n; i++) if (ici[i >> 3] & (1 << (i & 7))) { const x = c(p[4 * i]), y = c(p[4 * i + 1]); o[q++] = x >> 4; o[q++] = ((x & 15) << 4) | (y >> 8); o[q++] = y & 255; }
      return { f: 2, n, D: +S.D.toFixed(3), suivant, dm: G.S.dm, ici: CY.b64(ici), p12: CY.b64(o) };
    }
    function quantifier16() {   // ancienne forme (16 bits), gardée pour l'essai de lecture
      const { p, v } = G.lire(), n = G.N, u = new Uint16Array(n * 2), z = new Uint8Array(n * 2), c = (x) => borne(Math.round((x / (4 * S.D) + .5) * 65535), 0, 65535);
      for (let i = 0; i < n; i++) { u[2 * i] = c(p[4 * i]); u[2 * i + 1] = c(p[4 * i + 1]); z[2 * i] = borne(Math.round(p[4 * i + 3] * 255), 0, 255); z[2 * i + 1] = Math.floor(v[4 * i + 3]) % 4; } return { n, D: S.D, suivant, dm: G.S.dm, xy: CY.b64(u), z: CY.b64(z) };
    }
    function reprendre(g) {
      if (g.f === 2) {
        const ici = CY.deB64(g.ici, Uint8Array), o = CY.deB64(g.p12, Uint8Array), n = G.arrondi(g.n), p = new Float32Array(n * 4), v = new Float32Array(n * 4), al = hasard(g.n); let q = 0;
        for (let i = 0; i < n; i++) { p[4 * i + 3] = al(); p[4 * i + 2] = -999; if (i >= g.n || !(ici[i >> 3] & (1 << (i & 7)))) continue; const a = o[q++], b2 = o[q++], c = o[q++]; p[4 * i] = (((a << 4) | (b2 >> 4)) / 4095 - .5) * 2 * g.D; p[4 * i + 1] = ((((b2 & 15) << 8) | c) / 4095 - .5) * 2 * g.D; p[4 * i + 2] = .3; v[4 * i + 3] = 1; }
        suivant = g.suivant || 0; pluie = 0; vider = 0; if (g.dm) G.S.dm = g.dm; visN = null; G.charger(p, v); tasAge = 9; calme = 0; return;
      }
      const u = CY.deB64(g.xy, Uint16Array), z = CY.deB64(g.z, Uint8Array), n = G.arrondi(g.n), p = new Float32Array(n * 4), v = new Float32Array(n * 4);
      for (let i = 0; i < Math.min(n, g.n); i++) { const e = z[2 * i + 1]; p[4 * i] = (u[2 * i] / 65535 - .5) * 4 * g.D; p[4 * i + 1] = (u[2 * i + 1] / 65535 - .5) * 4 * g.D; p[4 * i + 2] = e === 1 ? .3 : e === 0 ? -999 : -TABLE + .3; p[4 * i + 3] = z[2 * i] / 255; v[4 * i + 3] = e === 2 ? 3 : e; }
      suivant = g.suivant || 0; pluie = 0; vider = 0; if (g.dm) G.S.dm = g.dm; visN = null; G.charger(p, v); tasAge = 9;
    }
    const P_ = {
      K, G, S, TABLE, freqs: null, omega: TAU * 440, pas: 0, version: 0, champs: 0, get calme() { return calme; }, Vmax: 200, energie: 0, calcul: false, bancs, poser, vibrer, avancer, semer, viser, reponse, resonances, accord, placerSource, frapper, quantifier, quantifier16, reprendre,
      get M() { return M; }, get champ() { return champ; }, get sdfT() { return sdfT; }, get champT() { return champT; }, sdf: (x, y) => sdf(x / S.T, y / S.T) * S.T, F, mat, large,
      vider() { vider = 1; }, pleuvoir(k) { pluie = Math.round(G.N * (k == null ? juste() + .0 : k)); }, get pluie() { return pluie; },
      plage() { const f = P_.freqs && P_.freqs.filter((x) => x > 8); return f && f.length ? { min: Math.max(20, f[0] * .8), max: Math.max(f[0] * 4, f[f.length - 1] * .96) } : null; },
      enJeu() { const d = dominante(); if (!d) return 0; let m = 0, n = 0; for (let i = 0; i < d.r.length; i++) m = Math.max(m, Math.hypot(d.r[i], d.i[i])); for (let i = 0; i < d.r.length; i++) if (Math.hypot(d.r[i], d.i[i]) > m * .2) n++; return n; },
      restaurerGL() { textures(); G.restaurer(); sale = true; guideSale = true; },
      liberer() { mort = true; G.liberer(); C.liberer(sdfT); C.liberer(champT); },
    };
    return P_;
  }

  /* ── un trait du doigt → un contour que le solveur accepte ── */
  // pts : [[x, y]…] en mm. Rend { centre, rayons (720, max 0,5), taille (mm), net } ou null si trop petit.
  // Le solveur veut un contour vu en entier depuis un point (r(θ)) : on cherche le meilleur centre, puis on adoucit les angles trop vifs.
  function contourDe(pts) {
    if (pts.length < 8) return null; const P = []; let L = 0; const ferme = pts.concat([pts[0]]); for (let i = 1; i < ferme.length; i++) { const [a, b] = [ferme[i - 1], ferme[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(l / 2)); L += l; for (let j = 0; j < k; j++) P.push([mix(a[0], b[0], j / k), mix(a[1], b[1], j / k)]); }
    let A = 0, cx = 0, cy = 0; const n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], c = a[0] * b[1] - b[0] * a[1]; A += c; cx += (a[0] + b[0]) * c; cy += (a[1] + b[1]) * c; } if (Math.abs(A) / 2 < 2200 || L < 150) return null; cx /= 3 * A; cy /= 3 * A;
    const NA = 180, rayonsDe = (x, y) => { const r = new Float64Array(NA), pas = new Uint8Array(NA); for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; let t0 = Math.atan2(a[1] - y, a[0] - x), dt = Math.atan2(b[1] - y, b[0] - x) - t0; if (dt > Math.PI) dt -= TAU; if (dt < -Math.PI) dt += TAU; const u0 = t0 / TAU * NA, u1 = (t0 + dt) / TAU * NA, lo = Math.ceil(Math.min(u0, u1)), hi = Math.floor(Math.max(u0, u1) - 1e-9); for (let k = lo; k <= hi; k++) { const f = Math.abs(u1 - u0) < 1e-9 ? 0 : (k - u0) / (u1 - u0), q = ((k % NA) + NA) % NA, d = Math.hypot(mix(a[0], b[0], f) - x, mix(a[1], b[1], f) - y); if (d > r[q]) r[q] = d; pas[q]++; } } let net = 0, mn = 1e9, mx = 0; for (let k = 0; k < NA; k++) { if (pas[k] === 1) net++; mn = Math.min(mn, r[k]); mx = Math.max(mx, r[k]); } return { r, net: net / NA, mn, mx }; };
    let best = null; const boite = [1e9, 1e9, -1e9, -1e9]; for (const p of P) { boite[0] = Math.min(boite[0], p[0]); boite[1] = Math.min(boite[1], p[1]); boite[2] = Math.max(boite[2], p[0]); boite[3] = Math.max(boite[3], p[1]); }
    const essai = (x, y, bonus) => { const e = rayonsDe(x, y), s = e.net + .35 * e.mn / e.mx + bonus; if (!best || s > best.s) best = Object.assign(e, { s, x, y }); };
    essai(cx, cy, .03); for (let j = 1; j < 10; j++) for (let i = 1; i < 10; i++) essai(mix(boite[0], boite[2], i / 10), mix(boite[1], boite[3], j / 10), 0);
    const r = best.r; let moy = 0; for (const v of r) moy += v / NA; for (let i = 0; i < NA; i++) r[i] = Math.max(r[i], moy * .3);
    const rayons = new Float64Array(720), H = 22; for (let k = 0; k <= H; k++) { let a = 0, b = 0; for (let i = 0; i < NA; i++) { a += r[i] * Math.cos(k * i / NA * TAU); b += r[i] * Math.sin(k * i / NA * TAU); } const f = (k ? 2 : 1) / NA * Math.exp(-((k / 15) ** 2)); for (let i = 0; i < 720; i++) rayons[i] += f * (a * Math.cos(k * i / 720 * TAU) + b * Math.sin(k * i / 720 * TAU)); }
    let m = 0; for (const v of rayons) m = Math.max(m, v); if (Math.min(...rayons) < 4) return null; for (let i = 0; i < 720; i++) rayons[i] *= .5 / m; return { centre: [best.x, best.y], rayons, taille: 2 * m, net: best.net };
  }
  CY.plateau = { creer, contourDe, TABLE };
})();
