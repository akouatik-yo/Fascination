/* L'Herbier de l'infini — fr-scenes.js : les chapitres « flammes » et « fougère » du voyage (contrat, § 7).
   Des grains de lumière partent des filaments de la fractale et vont se poser sur la figure nouvelle, pendant que
   celle-ci se rassemble ; au retour ils la quittent. Le fondu est piloté par le moteur.
   La figure ne reste jamais en place : la flamme passe d'un génome au suivant en tournant, la fougère pousse puis se
   métamorphose. Tout se déduit du temps du voyage (o.t, dt), et la densité ancienne s'efface pour suivre. */
(function (g) {
  'use strict';
  const H = g.HERB;
  const FR = (g.FR = g.FR || {});
  FR.scenes = FR.scenes || {};
  const N = 2600;
  const doux = (x) => { x = H.borne(x, 0, 1); return x * x * (3 - 2 * x); };

  const PAR_IMAGE = 55000;          /* points par image à 30 images par seconde */
  const EFFACE = 0.9;               /* ce qui reste de la densité d'une image à la suivante, à 30 i/s */
  const FLAMMES = [0, 3, 2, 1, 4, 5], DUREE_FLAMME = 17;
  const FOUGERES = [1, 0, 2], POUSSE = 20, DUREE_FOUGERE = 22;
  const lin = (a, b, u) => a + (b - a) * u;

  /* effacement progressif ; les traces infimes sont remises à zéro pour ne pas fausser l'exposition */
  function effacer(nu, f) {
    const { d, r, v, b } = nu;
    for (let i = 0; i < d.length; i++) {
      if (d[i] === 0) continue;
      if (d[i] * f < 0.12) { d[i] = r[i] = v[i] = b[i] = 0; continue; }
      d[i] *= f; r[i] *= f; v[i] *= f; b[i] *= f;
    }
  }

  /* ---------- flammes : d'un génome au suivant ---------- */
  function melangerFlammes(A, B, u) {
    const f = A.f.map((a, i) => {
      const b = B.f[i % B.f.length], vari = {};
      for (const k in a.v) vari[k] = a.v[k] * (1 - u);
      for (const k in b.v) vari[k] = (vari[k] || 0) + b.v[k] * u;
      return { m: a.m.map((x, j) => lin(x, b.m[j], u)), poids: lin(a.poids, b.poids, u), teinte: lin(a.teinte, b.teinte, u), v: vari };
    });
    const hex = (c) => '#' + c.map((x) => Math.round(255 * H.borne(x, 0, 1)).toString(16).padStart(2, '0')).join('');
    const palette = A.palette.map((c, i) => { const x = H.hexRgb(c), y = H.hexRgb(B.palette[i]); return hex(x.map((z, j) => lin(z, y[j], u))); });
    return { f, palette, sym: A.sym, zoom: 1, decale: [0, 0], cadre: null };
  }
  /* rotation de teinte d'une rampe de couleurs (matrice de rotation autour du gris) */
  function tournerTeinte(R, a) {
    const c = Math.cos(a), s = Math.sin(a) / Math.sqrt(3), g = (1 - c) / 3, out = new Float32Array(R.length);
    for (let i = 0; i < R.length; i += 3) {
      const r = R[i], v = R[i + 1], b = R[i + 2];
      out[i] = H.borne(r * (c + g) + v * (g - s) + b * (g + s), 0, 1);
      out[i + 1] = H.borne(r * (g + s) + v * (c + g) + b * (g - s), 0, 1);
      out[i + 2] = H.borne(r * (g - s) + v * (g + s) + b * (c + g), 0, 1);
    }
    return out;
  }
  function meneurFlammes(premier) {
    const genomes = FLAMMES.map((i) => { const e = H.flammes.etatDe(i); e.cadre = H.flammes.sonder(e, 12000).cadre; return e; });
    const s = H.flammes.depart(genomes[0].graine);
    let angle = null, teinte = 0, cadre = null, mesure = null, compte = 0;
    return function (nuage, t, dt, o, points) {
      const x = t / DUREE_FLAMME, i = Math.floor(x), p = x - i, u = 0.55 * p + 0.45 * doux(p);
      const A = genomes[(premier + i) % genomes.length], B = genomes[(premier + i + 1) % genomes.length];
      const e = melangerFlammes(A, B, u);
      if (angle === null) angle = t * 6 * Math.PI / 180;
      angle += dt * (4 + 4 * (o.houle == null ? 0.5 : o.houle)) * Math.PI / 180;
      teinte += dt * (4 + 26 * (o.intensite || 0)) * Math.PI / 180;
      /* le cadrage suit la forme réelle, mesurée de temps en temps puis rejointe en douceur */
      const vise = A.cadre.map((v, j) => lin(v, B.cadre[j], u));
      if (compte++ % 20 === 0) { e.sym = u < 0.5 ? A.sym : B.sym; const m = H.flammes.sonder(e, 2500); mesure = m ? m.cadre : vise; e.sym = A.sym; }
      const but = vise.map((v, j) => lin(v, H.borne(mesure[j], j < 2 ? v - 1 : v * 0.5, j < 2 ? v + 1 : v * 1.8), 0.6));
      const k = cadre ? 1 - Math.exp(-dt * 1.2) : 1;
      cadre = cadre ? cadre.map((v, j) => lin(v, but[j], k)) : but;
      e.cadre = cadre;
      const R = tournerTeinte(H.flammes.rampe(e.palette), teinte);
      H.flammes.tirer(s, e, H.flammes.preparer(e), R, nuage, points, { angle, symB: B.sym, u });
    };
  }

  /* ---------- fougère : de la crosse à la fronde, puis d'un réglage à l'autre ---------- */
  /* tourne et agrandit la partie linéaire d'une règle */
  function retoucher(t, a, k) {
    const c = Math.cos(a) * k, s = Math.sin(a) * k;
    return { a: c * t.a - s * t.c, b: c * t.b - s * t.d, c: s * t.a + c * t.c, d: s * t.b + c * t.d, e: t.e, f: t.f, p: t.p };
  }
  function meneurFougere(premier, w, h, palette) {
    const etats = FOUGERES.map((i) => {
      const e = H.fougere.etatDe(i);
      e.vue = H.fougere.cadre(e.regles, w, h);
      if (palette) e.couleurs = palette;
      return e;
    });
    const s = H.fougere.depart(etats[0].graine);
    let vue = null, mesure = null, compte = 0;
    return function (nuage, t, dt, o, points) {
      const g1 = doux(t / POUSSE);
      const x = Math.max(0, t - POUSSE) / DUREE_FOUGERE, i = Math.floor(x), u = doux(x - i);
      const A = etats[(premier + i) % etats.length], B = etats[(premier + i + 1) % etats.length];
      /* le vent : la houle penche toute la fronde, les deux ailes battent un peu plus */
      const vent = Math.sin(2 * Math.PI * (o.houle || 0)) * 0.016 + Math.sin(t * 0.8) * 0.004;
      const regles = A.regles.map((a, j) => {
        const b = B.regles[j], r = {};
        for (const k of ['a', 'b', 'c', 'd', 'e', 'f', 'p']) r[k] = lin(a[k], b[k], u);
        /* jeune pousse : la règle du haut est très tournée (crosse) et courte, les ailes à peine sorties */
        if (j === 1) return retoucher(r, -0.62 * (1 - g1) + vent, lin(0.8, 1, g1));
        if (j >= 2) return retoucher(r, (j === 2 ? 1 : -1) * (0.5 * (1 - g1) + vent * 1.8), lin(0.45, 1, g1));
        return r;
      });
      /* jeune, elle est vue dans le cadre de la plante adulte ; adulte, le cadre suit sa forme réelle, en douceur */
      if (compte++ % 12 === 0) mesure = H.fougere.cadre(regles, w, h);
      const but = A.vue.map((v, j) => lin(lin(v, B.vue[j], u), mesure[j], g1));
      const k = vue ? 1 - Math.exp(-dt * 1.5) : 1;
      vue = vue ? vue.map((v, j) => lin(v, but[j], k)) : but;
      H.fougere.tirer(s, { regles, couleurs: A.couleurs, vue, adresse: '', masquer: false, mode: 0 }, nuage, null, points);
    };
  }

  function scene(genre) {
    const canvas = H.h('canvas', { class: 'scene-voyage', 'aria-hidden': 'true' });
    canvas.style.opacity = '0';
    const grains = H.h('canvas', { class: 'scene-voyage', 'aria-hidden': 'true' });
    let nuage = null, img = null, mener = null, depuis, vers, teinte, t = 0, n = 0, actif = false, plein = false, sorti = false, rng = null;
    const eclaircir = (c) => '#' + c.map((v) => Math.round(255 * (0.3 + 0.7 * H.borne(v, 0, 1))).toString(16).padStart(2, '0')).join('');

    /* les grains de lumière se posent sur des points allumés de la figure telle qu'elle est à cet instant */
    function viser() {
      const allumes = [];
      for (let i = 0; i < nuage.d.length; i++) if (nuage.d[i] > 1) allumes.push(i);
      for (let i = 0; i < N; i++) {
        const p = allumes.length ? allumes[(rng() * allumes.length) | 0] : 0;
        vers[i * 2] = p % canvas.width; vers[i * 2 + 1] = (p / canvas.width) | 0;
      }
    }
    function peindre() {
      nuage.developper(img, { exposition: genre === 'flammes' ? 1 : 1.2, gamma: genre === 'flammes' ? 2.6 : 2.2, fond: [5, 6, 12] });
      canvas.getContext('2d').putImageData(img, 0, 0);
    }
    /* un pas de temps : l'ancien s'efface, le nouveau se dépose ; rien ne bouge si le voyage est en pause */
    function avancer(dt, o) {
      const pas = dt * 30;
      /* la fougère, fine et dense, garde moins longtemps sa trace : ses bords restent nets quand elle bouge */
      effacer(nuage, Math.pow(genre === 'flammes' ? EFFACE : 0.78, pas));
      mener(nuage, t, dt, o, Math.round(PAR_IMAGE * H.borne(pas, 0.3, 1.6)));
    }

    return {
      canvas,
      entrer(o) {
        o = o || {};
        const hote = canvas.parentNode || document.getElementById('fr-scenes') || document.body;
        if (!canvas.parentNode) hote.append(canvas);
        if (!grains.parentNode) hote.append(grains);
        const w = Math.max(2, canvas.clientWidth || g.innerWidth), h = Math.max(2, canvas.clientHeight || g.innerHeight);
        const k = Math.min(1, Math.sqrt(280000 / (w * h)));
        canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
        grains.width = canvas.width; grains.height = canvas.height;
        nuage = new H.Nuage(canvas.width, canvas.height);
        img = canvas.getContext('2d').createImageData(canvas.width, canvas.height);
        this.palette = o.palette || [[1, 0.8, 0.4], [0.5, 0.9, 1], [1, 0.5, 0.7]];
        /* d'un passage à l'autre du voyage, on ne commence pas par la même figure */
        const premier = n++;
        mener = genre === 'flammes' ? meneurFlammes(premier)
          : meneurFougere(premier, canvas.width, canvas.height, o.palette && o.palette.length ? [0, 1, 2, 3].map((i) => eclaircir(o.palette[(i + 1) % o.palette.length])) : null);
        t = 0; actif = true; plein = false; sorti = false;
        for (let i = 0; i < 8; i++) { effacer(nuage, EFFACE); mener(nuage, 0, 0, {}, PAR_IMAGE); }
        /* départs : les filaments de la fractale (ou un anneau s'ils manquent) */
        rng = H.hasard(5 + n);
        const f = o.filaments, nf = f ? (f.length / 3) | 0 : 0, ex = canvas.width / w, ey = canvas.height / h;
        depuis = new Float32Array(N * 2); vers = new Float32Array(N * 2); teinte = new Uint8Array(N);
        for (let i = 0; i < N; i++) {
          if (nf) { const j = (rng() * nf) | 0; depuis[i * 2] = f[j * 3] * ex; depuis[i * 2 + 1] = f[j * 3 + 1] * ey; }
          else { const a = rng() * 6.283, r = canvas.width * (0.35 + 0.2 * rng()); depuis[i * 2] = canvas.width / 2 + r * Math.cos(a); depuis[i * 2 + 1] = canvas.height / 2 + r * Math.sin(a); }
          teinte[i] = (rng() * 3) | 0;
        }
        viser(); peindre();
      },
      dessiner(dt, o) {
        if (!actif) return;
        o = o || {};
        const fondu = H.borne(o.fondu == null ? 1 : o.fondu, 0, 1);
        const avant = t;
        t = o.t == null ? t + dt : o.t;
        dt = H.borne(dt || 0, 0, 0.1);
        if (dt > 0 || Math.abs(t - avant) > 0.5) { avancer(dt || 1 / 30, o); peindre(); }
        /* au départ, les grains quittent la figure devenue autre : on vise de nouveau, une fois */
        if (fondu >= 0.999) plein = true;
        else if (plein && !sorti) { sorti = true; viser(); }
        canvas.style.opacity = String(doux(fondu * 1.25 - 0.25));
        const e = 1 + 0.015 * Math.sin((o.houle || 0) * 6.283);
        canvas.style.transform = grains.style.transform = 'scale(' + e.toFixed(4) + ')';
        const c = grains.getContext('2d');
        c.clearRect(0, 0, grains.width, grains.height);
        const visibles = Math.sin(Math.PI * fondu);
        if (visibles <= 0.01) return;
        c.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 3; k++) {
          const col = this.palette[k % this.palette.length];
          c.fillStyle = 'rgba(' + col.map((v) => Math.round(120 + 135 * H.borne(v, 0, 1))).join(',') + ',' + (0.75 * visibles).toFixed(3) + ')';
          c.beginPath();
          for (let i = 0; i < N; i++) {
            if (teinte[i] !== k) continue;
            const retard = (i % 97) / 97 * 0.3, u = doux((fondu - retard) / 0.7), tour = Math.sin(Math.PI * u) * 14 * ((i & 1) ? 1 : -1);
            const x = depuis[i * 2] + (vers[i * 2] - depuis[i * 2]) * u + tour * Math.sin(i), y = depuis[i * 2 + 1] + (vers[i * 2 + 1] - depuis[i * 2 + 1]) * u + tour * Math.cos(i);
            c.rect(x, y, 1.6, 1.6);
          }
          c.fill();
        }
      },
      instantane() {
        if (!actif) return null;
        const c = H.h('canvas', { width: canvas.width, height: canvas.height });
        c.getContext('2d').drawImage(canvas, 0, 0);
        return c;
      },
      sortir() { return { image: this.instantane() }; },
      liberer() {
        actif = false; canvas.style.opacity = '0'; canvas.remove(); grains.remove();
        nuage = null; img = null; mener = null; depuis = vers = null;
      }
    };
  }
  FR.scenes.flammes = scene('flammes');
  FR.scenes.fougere = scene('fougere');
})(window);
