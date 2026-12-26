/* Astéria — les confins du système solaire : ceinture d'astéroïdes, ceinture de Kuiper et disque épars,
   planètes naines lointaines, comètes, choc terminal, héliopause, nuage d'Oort.
   Global : CONFINS (script classique, three 0.187 ; échelle : asteria-echelle.js). Contrat : S/systeme/FORMAT.md §5.

   const c = CONFINS.creer({ echelle: ECHELLE.scene, versScene: ECHELLE.placer, date });
   racine.add(c.objet);                  // repère héliocentrique, Soleil à l'origine
   c.majour(e);                          // { camera, date, t, dt, hauteur, reduit }
   c.astres : [{ id, nom, kind ("dwarf"|"comet"), rayonKm, rayonAffiche, position, description, incertain }]
   c.dispose();

   Positions : éléments des orbites des planètes naines et des comètes, JPL Small-Body Database (ssd-api.jpl.nasa.gov).
   Les populations (ceintures, disque épars, Oort) sont tirées au sort selon leurs distributions connues : ce ne sont
   pas des corps réels. La forme de l'héliosphère est discutée (queue de comète, croissant ou bulle) ; on montre une
   queue courte. Le nuage d'Oort n'a jamais été observé : il est déduit des comètes à longue période. */
const CONFINS = (() => {
  const RAD = Math.PI / 180, JD2000 = 2451545.0;
  const jdDe = (date) => date.getTime() / 86400000 + 2440587.5;

  /* a (UA), e, i, nœud, argument du périhélie (deg), anomalie moyenne (deg) à l'époque ; diamètre (km) */
  const NAINS = [
    { id: "orcus", nom: "Orcus", el: [39.4, 0.221, 20.6, 268, 73.6, 189], d: 910, couleur: [0.62, 0.64, 0.68], description: "Un « anti-Pluton » gris, à la glace d’eau, avec sa lune Vanth." },
    { id: "haumea", nom: "Hauméa", el: [43.1, 0.194, 28.2, 122, 241, 223], d: 1600, couleur: [0.92, 0.93, 0.96], forme: [1.0, 0.8, 0.51], tour: 3.9154, anneau: [[2.6, 0.02, 0.55]], description: "Allongée par sa rotation de 3,9 heures, avec un fin anneau." },
    { id: "quaoar", nom: "Quaoar", el: [43.2, 0.0352, 7.99, 189, 163, 293], d: 1090, couleur: [0.7, 0.45, 0.33], anneau: [[4.6, 0.012, 0.3], [7.4, 0.015, 0.42]], description: "Ses anneaux se tiennent étonnamment loin de lui." },
    { id: "makemake", nom: "Makémaké", el: [45.6, 0.159, 29.0, 79.3, 297, 170], d: 1430, couleur: [0.86, 0.66, 0.5], description: "Couverte de méthane gelé, d’un brun rosé." },
    { id: "gonggong", nom: "Gonggong", el: [66.9, 0.504, 30.9, 337, 207, 112], d: 1230, couleur: [0.66, 0.32, 0.22], description: "Rouge sombre, sur une longue orbite très penchée." },
    { id: "eris", nom: "Éris", el: [67.9, 0.438, 43.9, 36.0, 151, 212], d: 2326, couleur: [0.93, 0.92, 0.88], description: "Presque aussi grande que Pluton, et plus massive." },
    { id: "sedna", nom: "Sedna", el: [544, 0.86, 11.9, 145, 311, 359], d: 1000, couleur: [0.68, 0.26, 0.17], description: "Ne s’approche jamais à moins de 76 UA : un tour en 11 000 ans environ." },
  ];
  const EPOQUE_NAINS = 2461200.5;
  /* comètes : a (UA), e, i, nœud, argument ; date du périhélie (JJ) */
  const COMETES = [
    { id: "halley", nom: "Comète de Halley", el: [17.9, 0.968, 162, 59.1, 112], tp: 2446469.97, d: 11, description: "Près de son point le plus lointain ; retour en 2061." },
    { id: "halebopp", nom: "Comète Hale-Bopp", el: [177, 0.995, 89.3, 283, 130], tp: 2450537.14, d: 60, description: "La grande comète de 1997, repartie vers le large." },
    { id: "neowise", nom: "Comète NEOWISE", el: [358, 0.999, 129, 61.0, 37.3], tp: 2459034.18, d: 5, description: "Visible à l’œil nu en 2020 ; retour dans des milliers d’années." },
    { id: "encke", nom: "Comète d’Encke", el: [2.22, 0.847, 11.3, 334, 187], tp: 2460240.07, d: 4.8, description: "Un tour en 3,3 ans seulement." },
    { id: "67p", nom: "67P Tchourioumov-Guérassimenko", el: [3.46, 0.641, 7.04, 50.1, 12.8], tp: 2457247.59, d: 3.4, description: "Le noyau à deux lobes où repose Philae." },
  ];

  /* ---------- mécanique ---------- */
  function kepler(M, e) {
    M = ((M % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    let E = e > 0.8 ? Math.PI * Math.sign(M || 1) : M;
    for (let k = 0; k < 30; k++) {
      const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= d;
      if (Math.abs(d) < 1e-7) break;
    }
    return E;
  }
  /* base du plan orbital : P vers le périhélie, Q à 90° */
  function base(i, om, w) {
    const ci = Math.cos(i * RAD), si = Math.sin(i * RAD), co = Math.cos(om * RAD), so = Math.sin(om * RAD), cw = Math.cos(w * RAD), sw = Math.sin(w * RAD);
    return [co * cw - so * sw * ci, so * cw + co * sw * ci, sw * si, -co * sw - so * cw * ci, -so * sw + co * cw * ci, cw * si];
  }
  function surOrbite(a, e, B, E) {
    const u = a * (Math.cos(E) - e), v = a * Math.sqrt(1 - e * e) * Math.sin(E);
    return [B[0] * u + B[3] * v, B[1] * u + B[4] * v, B[2] * u + B[5] * v];
  }
  const periodeJ = (a) => 365.25 * Math.pow(a, 1.5);

  /* ---------- hasard reproductible ---------- */
  function hasard(graine) {
    let s = graine >>> 0;
    const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.g = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283185 * r());
    r.entre = (a, b) => a + (b - a) * r();
    return r;
  }

  /* ---------- nuages de points ---------- */
  const VS_POINTS = `
    attribute vec3 teinte; attribute float taille;
    uniform float uPx, uMax, uMin, uOpacite;
    varying vec3 vC; varying float vA;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float d = taille * uPx / max(0.001, -mv.z);
      gl_PointSize = clamp(d, uMin, uMax);
      /* sous la taille minimale, on perd de l'éclat au lieu de scintiller ; les points frôlés s'effacent */
      float f = d / uMin;
      vA = uOpacite * clamp(f * f, 0.22, 1.0) * clamp(uMax / max(d, 1.0), 0.2, 1.0);
      vC = teinte;
    }`;
  const FS_POINTS = `
    precision mediump float;
    varying vec3 vC; varying float vA;
    void main(){
      vec2 p = gl_PointCoord * 2.0 - 1.0;
      float r = dot(p, p);
      if (r > 1.0) discard;
      float k = 1.0 - r;
      gl_FragColor = vec4(vC * k * vA, 1.0);
    }`;
  function matPoints(max, min) {
    return new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 800 }, uMax: { value: max }, uMin: { value: min }, uOpacite: { value: 1 } },
      vertexShader: VS_POINTS, fragmentShader: FS_POINTS,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
  }
  function nuage(n, remplir, mat, travaux) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), tai = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("teinte", new THREE.BufferAttribute(col, 3));
    g.setAttribute("taille", new THREE.BufferAttribute(tai, 1));
    g.setDrawRange(0, 0);
    for (let debut = 0; debut < n; debut += 1000)
      travaux.push(() => {
        const fin = Math.min(n, debut + 1000);
        for (let k = debut; k < fin; k++) {
          const s = remplir(k);
          pos.set([s.p.x, s.p.y, s.p.z], k * 3); col.set(s.c, k * 3); tai[k] = s.t;
        }
        for (const a in g.attributes) g.attributes[a].needsUpdate = true;
        g.setDrawRange(0, fin);
      });
    const p = new THREE.Points(g, mat);
    p.frustumCulled = false;
    return p;
  }
  const teinte = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const adouci = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function creer(opt = {}) {
    const echelle = opt.echelle || ECHELLE.scene, placer = opt.versScene || ECHELLE.placer;
    const date0 = opt.date || new Date(Date.UTC(2026, 11, 26, 12));
    const jd0 = jdDe(date0);
    const objet = new THREE.Group();
    objet.name = "confins";
    const aJeter = [];
    const garde = (o) => (aJeter.push(o), o);
    /* rien de long d'un bloc : les nuages et les textures se font par tranches d'environ 8 ms après la création */
    const travaux = [];
    let minuteur = 0;
    const avancer = () => {
      const t = performance.now();
      while (travaux.length && performance.now() - t < 8) travaux.shift()();
      minuteur = travaux.length ? setTimeout(avancer, 12) : 0;
    };
    const place = (e, cible = new THREE.Vector3()) => placer(e[0], e[1], e[2], cible);
    /* L'échelle resserrée écrase Kuiper sur une unité : on l'étale un peu (rien ne change au nez de l'héliopause).
       Vaut pour la poussière, les petits corps et les planètes naines, de façon continue et sans croisement. */
    const etale = (r) => r + 1.9 * adouci(18.4, 20.1, r) * (1 - adouci(20.1, 25.4, r));
    const loin = (e, cible) => { const p = place(e, cible), r = p.length(); return r > 1e-6 ? p.multiplyScalar(etale(r) / r) : p; };

    /* longitudes de Jupiter et Neptune à la date (pour les résonances) */
    const longitude = (nom, L2000, P) => {
      if (typeof Astronomy !== "undefined") {
        const v = Astronomy.RotateVector(Astronomy.Rotation_EQJ_ECL(), Astronomy.HelioVector(Astronomy.Body[nom], date0));
        return Math.atan2(v.y, v.x) / RAD;
      }
      return L2000 + (360 * (jd0 - JD2000)) / P;
    };
    const lJ = longitude("Jupiter", 34.4, 4332.6), lN = longitude("Neptune", 304.9, 60190);
    const corps = (a, e, i, om, w, M) => (a > 20 ? loin : place)(surOrbite(a, e, base(i, om, w), kepler(M * RAD, e)));

    /* ----- ceinture d'astéroïdes : lacunes de Kirkwood, Hildas, troyens de Jupiter ----- */
    const mCeinture = garde(matPoints(2.8, 1.2));
    const ceinture = nuage(5200, (k) => {
      const r = hasard(1000 + k * 7);
      let p, c;
      if (k < 4300) {
        let a;
        do a = r.entre(2.1, 3.3);
        while (Math.abs(a - 2.5) < 0.04 || Math.abs(a - 2.82) < 0.03 || Math.abs(a - 2.96) < 0.025 || r() > 0.35 + 0.65 * Math.exp(-(((a - 2.65) / 0.45) ** 2)));
        p = corps(a, Math.min(0.3, Math.abs(r.g()) * 0.11), Math.abs(r.g()) * 7, r() * 360, r() * 360, r() * 360);
        c = a < 2.55 ? [0.6, 0.52, 0.42] : [0.42, 0.41, 0.4];
      } else {
        /* troyens : de part et d'autre de Jupiter, à 60° ; Hildas : triangle à la résonance 3:2 */
        if (k < 4950) {
          const L = lJ + (k % 3 ? 60 : -60) + r.g() * 12, om = r() * 360;
          p = corps(5.2 + r.g() * 0.06, Math.abs(r.g()) * 0.06, Math.abs(r.g()) * 11, om, 0, L - om);
        } else {
          const vp = r() * 360, L = (Math.round(r() * 2) * 360 + 2 * lJ + vp + r.g() * 25) / 3;
          p = corps(3.97 + r.g() * 0.03, 0.18 + r.g() * 0.04, Math.abs(r.g()) * 6, 0, vp, L - vp);
        }
        c = [0.5, 0.36, 0.29];
      }
      return { p, c: teinte(c, 0.45 + 0.75 * r() ** 2), t: 0.014 + 0.04 * r() ** 4 };
    }, mCeinture, travaux);
    objet.add(ceinture);

    /* ----- ceinture de Kuiper : classiques froids et chauds, plutinos (3:2), 2:1, disque épars, détachés ----- */
    const mKuiper = garde(matPoints(5.0, 1.35));
    const N_K = 14000;
    const kuiper = nuage(N_K, (k) => {
      const r = hasard(90000 + k * 11), f = k / N_K;
      let p, c;
      if (f < 0.24) { /* classiques froids : assez plats */
        const a = r() < 0.55 ? 44.0 + r.g() * 1.3 : r.entre(40.5, 48);
        p = corps(a, Math.abs(r.g()) * 0.07, Math.abs(r.g()) * 3, r() * 360, r() * 360, r() * 360);
        c = [0.86, 0.66, 0.54];
      } else if (f < 0.46) { /* classiques chauds : épais, bord interne flou, lacunes des résonances */
        let a; do a = r.entre(37, 49) + r.g() * 0.8; while (Math.abs(a - 39.4) < 0.45 || Math.abs(a - 47.8) < 0.25 || (a < 40.5 && r() > (a - 36) / 4.5));
        p = corps(a, Math.abs(r.g()) * 0.1, Math.abs(r.g()) * 16, r() * 360, r() * 360, r() * 360);
        c = [0.66, 0.7, 0.8];
      } else if (f < 0.6) { /* plutinos : φ = 3λ − 2λN − ϖ oscille autour de 180° */
        const vp = r() * 360, om = r() * 360, L = (180 + r.g() * 55 + 2 * lN + vp + 360 * Math.floor(r() * 3)) / 3;
        p = corps(39.4 + r.g() * 0.2, 0.1 + r() * 0.2, Math.abs(r.g()) * 13, om, vp - om, L - vp);
        c = [0.8, 0.7, 0.62];
      } else if (f < 0.66) { /* 2:1 */
        const vp = r() * 360, om = r() * 360, L = ((r() < 0.5 ? 80 : 280) + r.g() * 25 + lN + vp + 360 * Math.floor(r() * 2)) / 2;
        p = corps(47.8 + r.g() * 0.2, 0.1 + r() * 0.2, Math.abs(r.g()) * 11, om, vp - om, L - vp);
        c = [0.74, 0.66, 0.64];
      } else if (f < 0.975) { /* disque épars : périhélie 30 à 40 UA, apoastre lointain, très incliné */
        const q = r.entre(31, 40), a = q + 12 + 170 * r() ** 2;
        p = corps(a, 1 - q / a, Math.min(55, Math.abs(r.g()) * 21), r() * 360, r() * 360, r() * 360);
        c = [0.6, 0.72, 0.92];
      } else { /* objets détachés */
        const q = r.entre(45, 78), a = r.entre(150, 600);
        p = corps(a, 1 - q / a, Math.abs(r.g()) * 15, r() * 360, r() * 360, r.g() * 20);
        c = [0.85, 0.55, 0.45];
      }
      /* teintes mêlées dans chaque famille : glaces grises, bleutées, rousses */
      const u = r();
      if (u < 0.22) c = [0.86, 0.88, 0.9]; else if (u < 0.3) c = [0.9, 0.52, 0.38]; else if (u < 0.38) c = [0.62, 0.76, 1.0];
      const v = r(), gros = v > 0.988, moyen = v > 0.93;
      return { p, c: teinte(c, gros ? 1.7 : moyen ? 1.15 : 0.3 + 0.75 * r() ** 2), t: gros ? 0.15 : moyen ? 0.085 : 0.018 + 0.04 * r() ** 3 };
    }, mKuiper, travaux);
    objet.add(kuiper);

    /* ----- poussière : lueur en trois feuillets, profil radial et grain cuits, une lecture par pixel ----- */
    const R1 = etale(echelle(75));
    const toile = document.createElement("canvas");
    toile.width = toile.height = 512;
    {
      const x = toile.getContext("2d"), img = x.createImageData(512, 512), D = img.data;
      const r = hasard(5);
      const T = new Float32Array(64 * 64); for (let k = 0; k < T.length; k++) T[k] = r();
      const h = (p, q) => T[((q & 63) << 6) | (p & 63)];
      const bruit = (u, v) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, fa = a * a * (3 - 2 * a), fb = b * b * (3 - 2 * b);
        return (h(i, j) * (1 - fa) + h(i + 1, j) * fa) * (1 - fb) + (h(i, j + 1) * (1 - fa) + h(i + 1, j + 1) * fa) * fb; };
      /* rayon de scène -> UA, par dichotomie */
      const ua = new Float32Array(400);
      for (let k = 0; k < 400; k++) { let a = 0, b = 400; for (let n = 0; n < 24; n++) { const m = (a + b) / 2; etale(echelle(m)) < (k / 399) * R1 ? (a = m) : (b = m); } ua[k] = a; }
      const g = (v, m, s) => Math.exp(-(((v - m) / s) ** 2));
      const bande = (j0) => {
      for (let j = j0; j < j0 + 32; j++)
        for (let i = 0; i < 512; i++) {
          const px = (i - 255.5) / 256, py = (j - 255.5) / 256, rr = Math.hypot(px, py);
          if (rr >= 1) continue;
          const u = ua[(rr * 399) | 0], an = Math.atan2(py, px);
          const d = 0.6 * g(u, 43.5, 6.5) + 0.2 * g(u, 39.4, 2.5) + 0.3 * g(u, 52, 17) + 0.14 * g(u, 2.7, 0.45);
          /* grain étiré le long des orbites */
          const n = 0.5 * bruit(rr * 55, an * 9 + 40) + 0.3 * bruit(rr * 140, an * 22 + 90) + 0.2 * bruit(i * 0.3, j * 0.3);
          const v = Math.min(1, d * (0.15 + 1.9 * n * n));
          const o = (j * 512 + i) * 4;
          D[o] = 255 * v * 0.88; D[o + 1] = 255 * v * 0.84; D[o + 2] = 255 * v * 0.86; D[o + 3] = 255;
        }
        if (j0 === 480) { x.putImageData(img, 0, 0); if (texPoussiere) texPoussiere.needsUpdate = true; }
      };
      for (let j0 = 0; j0 < 512; j0 += 32) travaux.push(() => bande(j0));
    }
    var texPoussiere = garde(new THREE.CanvasTexture(toile));
    const mPoussiere = garde(new THREE.ShaderMaterial({
      uniforms: { uT: { value: texPoussiere }, uOpacite: { value: 0.1 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform sampler2D uT; uniform float uOpacite; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(uT, vUv).rgb * uOpacite, 1.0); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    const gDisque = garde(new THREE.CircleGeometry(R1, 96));
    gDisque.rotateX(-Math.PI / 2);
    const feuillets = [-1, 0, 1].map((k) => {
      const m = new THREE.Mesh(gDisque, mPoussiere);
      m.position.y = k * echelle(43) * 0.07;
      m.scale.setScalar(k ? 0.96 : 1);
      m.rotation.y = k * 2.1;
      objet.add(m);
      return m;
    });

    /* ----- héliosphère : choc terminal et héliopause, surfaces de révolution vues sur la tranche ----- */
    const NEZ = place([Math.cos(255 * RAD) * Math.cos(5 * RAD), Math.sin(255 * RAD) * Math.cos(5 * RAD), Math.sin(5 * RAD)]).normalize();
    function coquille(rayonUA, couleur, force, stries) {
      const g = garde(new THREE.SphereGeometry(1, 96, 64));
      const P = g.attributes.position, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), NEZ), v = new THREE.Vector3();
      const axe = new Float32Array(P.count);
      for (let k = 0; k < P.count; k++) {
        v.fromBufferAttribute(P, k);
        const c = v.y; /* cos de l'angle au nez */
        v.multiplyScalar(echelle(rayonUA(c))).applyQuaternion(q);
        P.setXYZ(k, v.x, v.y, v.z);
        axe[k] = c;
      }
      g.setAttribute("axe", new THREE.BufferAttribute(axe, 1));
      g.computeVertexNormals();
      const m = garde(new THREE.ShaderMaterial({
        uniforms: { uC: { value: new THREE.Vector3(...couleur) }, uForce: { value: force }, uOpacite: { value: 0 }, uT: { value: 0 }, uStries: { value: stries } },
        vertexShader: `
          attribute float axe; varying vec3 vN, vV, vP; varying float vAxe;
          void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalMatrix * normal; vV = -mv.xyz; vP = position; vAxe = axe;
            gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `
          uniform vec3 uC; uniform float uForce, uOpacite, uT, uStries; varying vec3 vN, vV, vP; varying float vAxe;
          void main(){
            float c = abs(dot(normalize(vN), normalize(vV)));
            float bord = 1.0 - c; bord *= bord * bord;
            float voile = smoothstep(0.02, 0.22, c);
            /* rides lentes qui coulent du nez vers la queue */
            float s = sin(vP.x * 0.37 + sin(vP.z * 0.29) * 2.0) * sin(vP.y * 0.43 + sin(vP.x * 0.21) * 2.0);
            float f = 0.5 + 0.5 * sin(vAxe * 17.0 + s * 4.0 + uT);
            float nez = 0.5 + 0.5 * smoothstep(-0.2, 1.0, vAxe);
            float queue = smoothstep(-1.02, -0.45, vAxe);
            float a = (bord * bord * (0.3 + 0.7 * voile) * 1.1 + bord * 0.1 + 0.014) * (1.0 - uStries + uStries * f * f * 1.9) * nez * (0.2 + 0.8 * queue) * smoothstep(0.0, 0.3, c);   /* la silhouette se perd au lieu de trancher */
            gl_FragColor = vec4(uC * a * uForce * uOpacite, 1.0);
          }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }));
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      objet.add(mesh);
      return mesh;
    }
    /* nez à 120 UA ; flancs plus larges ; queue allongée (forme discutée). Choc terminal : 84 à 94 UA mesurés au nez. */
    const pause = coquille((c) => 120 * (1 + 0.55 * (1 - c) * 0.5 + 2.6 * Math.max(0, -c) ** 3), [0.29, 0.62, 0.85], 0.4, 0.8);
    const choc = coquille((c) => 89 * (1 + 0.12 * (1 - c) + 0.3 * Math.max(0, -c) ** 2), [0.75, 0.54, 0.36], 0.14, 0.5);

    /* ----- nuage d'Oort : coquille interne aplatie (2 000 à 20 000 UA), puis sphère (jusqu'à 100 000 UA) ----- */
    const mOort = garde(matPoints(3.4, 1.15));
    const R_OORT = echelle(100000);
    /* bruit 3D grossier : voiles et trouées, pour que le nuage ait une matière */
    const rb = hasard(12), TB = new Float32Array(4096); for (let k = 0; k < 4096; k++) TB[k] = rb();
    const grain = (x, y, z) => {
      const i = Math.floor(x), j = Math.floor(y), l = Math.floor(z), a = x - i, b = y - j, c = z - l;
      const h = (p, q, o) => TB[((o & 15) << 8) | ((q & 15) << 4) | (p & 15)], m = (u, v, t) => u + (v - u) * t * t * (3 - 2 * t);
      return m(m(m(h(i, j, l), h(i + 1, j, l), a), m(h(i, j + 1, l), h(i + 1, j + 1, l), a), b), m(m(h(i, j, l + 1), h(i + 1, j, l + 1), a), m(h(i, j + 1, l + 1), h(i + 1, j + 1, l + 1), a), b), c);
    };
    const oort = nuage(22000, (k) => {
      const r = hasard(400000 + k * 13);
      const dedans = k < 8000;
      let u, x, y, z, g;
      for (let essai = 0; ; essai++) {
        u = dedans ? 1500 * Math.pow(20000 / 1500, r() ** 0.9) : 20000 * Math.pow(5, r() ** 1.15);
        const lon = r() * 2 * Math.PI;
        z = r.entre(-1, 1);
        if (dedans) { const k2 = Math.log(u / 1500) / Math.log(20000 / 1500); z *= 0.12 + 0.88 * k2 * k2; }
        const c = Math.sqrt(1 - z * z);
        x = Math.cos(lon) * c; y = Math.sin(lon) * c;
        const q = u / 40000;
        g = 0.65 * grain(x * 3.2 + q, y * 3.2 + 7, z * 3.2 + 3) + 0.35 * grain(x * 8 + 2, y * 8 + q * 3, z * 8 + 9);
        if (essai > 6 || r() < (g - 0.3) * 2.4) break;
      }
      const rayon = u * Math.exp(r.g() * (dedans ? 0.12 : 0.32));
      const p = place([x * rayon, y * rayon, z * rayon]);
      const col = dedans ? [0.68, 0.76, 0.94] : r() < 0.14 ? [0.95, 0.8, 0.64] : [0.55, 0.7, 1.0];
      const gros = r() > 0.975;
      return { p, c: teinte(col, (gros ? 1.1 : 0.3 + 0.65 * r() ** 3) * (0.3 + 1.4 * g)), t: (gros ? 6 : 1.5 + 3 * r() ** 4) * (dedans ? 0.4 : 1) };
    }, mOort, travaux);
    objet.add(oort);
    /* lueur : un disque face à la caméra, densité de colonne calculée (aucune lecture) */
    /* lueur très faible, dense vers le centre, qui s'éteint sans bord (aucune lecture de texture) */
    const mLueur = garde(new THREE.ShaderMaterial({
      uniforms: { uOpacite: { value: 0 }, uInt: { value: echelle(15000) / R_OORT }, uNord: { value: new THREE.Vector2(0, 1) }, uPlat: { value: 0.5 } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; vec4 c = modelViewMatrix * vec4(0.0,0.0,0.0,1.0);
          c.xy += position.xy * ${(R_OORT * 1.6).toFixed(3)}; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `
        uniform float uOpacite, uInt, uPlat; uniform vec2 uNord; varying vec2 vP;
        void main(){
          float b = length(vP) * 1.6;
          float bord = clamp(1.0 - b / 1.6, 0.0, 1.0);
          float h = dot(vP, uNord) * 1.6, l = dot(vP, vec2(uNord.y, -uNord.x)) * 1.6;
          float disque = exp(-(l*l + h*h * (1.0 + 7.0 * uPlat)) * 2.2 / (uInt*uInt));
          float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          vec3 c = vec3(0.055, 0.075, 0.12) * exp(-b * b * 3.2) * bord + vec3(0.075, 0.085, 0.12) * disque * bord + vec3(0.2, 0.16, 0.11) * exp(-b * b * 120.0) * 0.5;
          gl_FragColor = vec4(max(vec3(0.0), c * uOpacite + (grain - 0.5) / 255.0), 1.0);
        }`,
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    }));
    const lueur = new THREE.Mesh(garde(new THREE.PlaneGeometry(2, 2)), mLueur);
    lueur.frustumCulled = false; lueur.renderOrder = -2;
    objet.add(lueur);

    /* ----- planètes naines ----- */
    const astres = [];
    const texNain = (n, graine) => {
      const c = document.createElement("canvas"); c.width = 512; c.height = 256;
      const x = c.getContext("2d"), r = hasard(graine);
      const css = (k) => `rgb(${n.couleur.map((v) => Math.min(255, (v * k * 255) | 0)).join(",")})`;
      x.fillStyle = css(0.92); x.fillRect(0, 0, 512, 256);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = THREE.RepeatWrapping;
      const tache = (X, Y, R, col, alpha) => {
        const st = 1 / Math.max(0.18, Math.sin((Math.PI * Y) / 256));
        for (const dx of [-512, 0, 512]) {
          if (X + dx + R * st < 0 || X + dx - R * st > 512) continue;
          const g = x.createRadialGradient(0, 0, R * 0.2, 0, 0, R);
          g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)");
          x.save(); x.translate(X + dx, Y); x.scale(st, 1); x.globalAlpha = alpha; x.fillStyle = g;
          x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill(); x.restore();
        }
      };
      travaux.push(() => {
      for (let k = 0; k < 90; k++) tache(r() * 512, 10 + r() * 236, 14 + r() ** 2 * 60, css(r.entre(0.55, 1.3)), 0.3);
      /* cratères : très discrets sur les glaces fraîches (claires), marqués sur les corps sombres */
      const usure = Math.max(0.3, 1.15 - (n.couleur[0] + n.couleur[1] + n.couleur[2]) / 3);
      for (let k = 0; k < 1300; k++) {
        const X = r() * 512, Y = 8 + r() * 240, R = 0.7 + r() ** 6 * 9;
        tache(X, Y, R, css(0.6), 0.34 * usure); tache(X - R * 0.3, Y - R * 0.3, R * 0.7, css(1.3), 0.26 * usure);
      }
      if (n.id === "haumea") tache(150, 140, 46, "#a8574a", 0.8);
      t.needsUpdate = true;
      });
      return garde(t);
    };
    const matAstre = (tex) => garde(new THREE.ShaderMaterial({
      uniforms: { uT: { value: tex }, uSoleil: { value: new THREE.Vector3(1, 0, 0) } },
      vertexShader: "varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 m = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = cameraPosition - m.xyz; gl_Position = projectionMatrix*viewMatrix*m; }",
      fragmentShader: "uniform sampler2D uT; uniform vec3 uSoleil; varying vec2 vUv; varying vec3 vN, vV; void main(){ vec3 n = normalize(vN); float d = dot(n, uSoleil); float j = smoothstep(-0.1, 0.3, d) * (0.4 + 0.75*max(d,0.0)); float l = 1.0 - max(0.0, dot(n, normalize(vV))); gl_FragColor = vec4(texture2D(uT, vUv).rgb * (j + 0.05) + vec3(0.25,0.3,0.42)*l*l*l*(0.04+0.14*j), 1.0); }",
    }));
    const gSphere = garde(new THREE.SphereGeometry(1, 48, 32));
    const orbites = new Map();
    const tracer = (id, a, e, B, place, c) => {
      const g = garde(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 361 }, (_, j) => place(surOrbite(a, e, B, (j / 360) * 2 * Math.PI)))));
      const l = new THREE.Line(g, garde(new THREE.LineBasicMaterial({ color: new THREE.Color().setRGB(...c), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })));
      l.visible = false; l.frustumCulled = false;
      objet.add(l);
      orbites.set(id, l);
    };
    const nains = NAINS.map((n, k) => {
      const [a, e, i, om, w] = n.el, B = base(i, om, w);
      tracer(n.id, a, e, B, loin, teinte(n.couleur, 0.6));
      const rayon = 0.045 + 0.15 * Math.pow(n.d / 2 / 2600, 0.52);
      const g = new THREE.Group();
      const boule = new THREE.Mesh(gSphere, matAstre(texNain(n, 77 + k)));
      const f = n.forme || [1, 1, 1];
      boule.scale.set(f[0], f[2], f[1]).multiplyScalar(rayon * (n.forme ? 1.3 : 1));
      g.add(boule);
      for (const [rr, larg, al] of n.anneau || []) {
        const an = new THREE.Mesh(garde(new THREE.RingGeometry(rayon * rr * (1 - larg), rayon * rr * (1 + larg), 128, 1)), garde(new THREE.MeshBasicMaterial({ color: 0x8c93a0, transparent: true, opacity: al, side: THREE.DoubleSide, depthWrite: false })));
        an.rotation.x = -Math.PI / 2 + 0.3;
        g.add(an);
      }
      objet.add(g);
      astres.push({ id: n.id, nom: n.nom, kind: "dwarf", rayonKm: n.d / 2, rayonAffiche: rayon, position: g.position, description: n.description, incertain: true });
      return { n, g, boule, B };
    });

    /* ----- comètes réelles : noyau, chevelure et queues quand elles sont près du Soleil ----- */
    const toileQ = document.createElement("canvas"); toileQ.width = 64; toileQ.height = 256;
    {
      const x = toileQ.getContext("2d"), img = x.createImageData(64, 256), r = hasard(31);
      const fils = Array.from({ length: 16 }, () => [r.entre(-0.75, 0.75), r.entre(0.3, 1)]);
      for (let j = 0; j < 256; j++) for (let i = 0; i < 64; i++) {
        const v = j / 255, u = (i / 63) * 2 - 1, l = 0.08 + 0.92 * v;
        let f = 0.5; for (const [c, a] of fils) f += a * 0.35 * Math.exp(-(((u - c * l) / (0.045 * l + 0.012)) ** 2));
        const a = Math.exp(-((u / l) ** 2) * 3) * Math.pow(1 - v, 1.6) * f * (1 - u * u);
        const o = (j * 64 + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.min(255, 255 * a); img.data[o + 3] = 255;
      }
      x.putImageData(img, 0, 0);
    }
    const texQueue = garde(new THREE.CanvasTexture(toileQ));
    texQueue.flipY = false;
    const gQueue = garde(new THREE.PlaneGeometry(1, 1, 1, 8)); gQueue.translate(0, 0.5, 0);
    const queue = (c) => {
      const m = garde(new THREE.ShaderMaterial({
        uniforms: { uT: { value: texQueue }, uC: { value: new THREE.Vector3(...c) }, uA: { value: new THREE.Vector3(0, 1, 0) }, uL: { value: 1 } },
        vertexShader: `uniform vec3 uA; uniform float uL; varying vec2 vUv;
          void main(){ vUv = vec2(uv.x, position.y);
            vec3 o = (modelMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
            vec3 cote = normalize(cross(uA, cameraPosition - o));
            vec3 p = o + uA * position.y * uL + cote * position.x * uL * 0.32;
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
        fragmentShader: "uniform sampler2D uT; uniform vec3 uC; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(uT, vUv).r * uC, 1.0); }",
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }));
      const q = new THREE.Mesh(gQueue, m); q.frustumCulled = false; return q;
    };
    const gNoyau = garde(new THREE.IcosahedronGeometry(1, 12));
    const noyau = (bilobe, graine) => {
      const g = gNoyau.clone(), P = g.attributes.position, v = new THREE.Vector3(), r = hasard(graine);
      const bosses = Array.from({ length: 40 }, () => [new THREE.Vector3(r.g(), r.g(), r.g()).normalize(), r.entre(-0.16, 0.13), r.entre(8, 60)]);
      for (let k = 0; k < P.count; k++) {
        v.fromBufferAttribute(P, k).normalize();
        let h = 1; for (const [d, a, s] of bosses) h += a * Math.exp((v.dot(d) - 1) * s);
        P.setXYZ(k, v.x * h, v.y * h * 0.8, v.z * h * 0.76);
      }
      g.computeVertexNormals();
      const mat = matAstre(texNain({ couleur: [0.36, 0.32, 0.29], id: "noyau" }, graine)), gr = new THREE.Group();
      const a = new THREE.Mesh(garde(g), mat); gr.add(a);
      if (bilobe) { const b = new THREE.Mesh(g, mat); b.scale.setScalar(0.64); b.position.set(1.12, 0.5, 0); b.rotation.set(0.4, 1.3, 0.2); gr.add(b); }
      gr.userData.mat = mat;
      return gr;
    };
    const chevelure = (() => {
      const c = document.createElement("canvas"); c.width = c.height = 64;
      const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(225,245,255,0.9)"); g.addColorStop(0.2, "rgba(140,200,225,0.35)"); g.addColorStop(1, "rgba(80,140,180,0)");
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      return garde(new THREE.CanvasTexture(c));
    })();
    const comete = () => {
      const g = new THREE.Group();
      const halo = new THREE.Sprite(garde(new THREE.SpriteMaterial({ map: chevelure, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })));
      const ions = queue([0.37, 0.62, 1.0]), poussiere = queue([1.0, 0.85, 0.66]);
      g.add(halo, ions, poussiere);
      g.userData = { halo, ions, poussiere };
      return g;
    };
    const tmpA = new THREE.Vector3();
    const habiller = (g, eUA, avant, d) => {
      /* activité : forte près du Soleil, nulle au-delà de Jupiter environ */
      const rUA = Math.hypot(eUA[0], eUA[1], eUA[2]), act = Math.max(0, Math.min(1, (4.5 - rUA) / 3.5));
      const { halo, ions, poussiere } = g.userData;
      /* la chevelure s'efface quand on est tout près, pour laisser voir le noyau */
      halo.scale.setScalar(Math.min(0.09 + 0.55 * act, d * 0.04));
      halo.material.opacity = (0.45 + 0.55 * act) * adouci(0.15, 0.9, d);
      ions.visible = poussiere.visible = act > 0.01;
      if (!ions.visible) return;
      const anti = place(eUA, tmpA).normalize();
      ions.material.uniforms.uA.value.copy(anti);
      ions.material.uniforms.uL.value = 3.4 * act;
      poussiere.material.uniforms.uA.value.copy(anti).addScaledVector(avant, -0.55).normalize();
      poussiere.material.uniforms.uL.value = 2.4 * act;
    };
    const cometes = COMETES.map((c, k) => {
      const [a, e, i, om, w] = c.el, B = base(i, om, w);
      tracer(c.id, a, e, B, place, [0.3, 0.55, 0.75]);
      const g = comete(), n = noyau(c.id === "67p", 300 + k);
      const rayon = c.id === "67p" ? 0.03 : 0.035;
      n.scale.setScalar(rayon);
      g.add(n);
      objet.add(g);
      astres.push({ id: c.id, nom: c.nom, kind: "comet", rayonKm: c.d / 2, rayonAffiche: rayon * 1.5, position: g.position, description: c.description });
      return { c, g, n, B };
    });
    /* comètes à longue période tombant du nuage d'Oort (illustration : trajectoires plausibles, non réelles) */
    const chutes = Array.from({ length: 7 }, (_, k) => {
      const r = hasard(777 + k), q = r.entre(0.6, 2.5), a = r.entre(8000, 30000), e = 1 - q / a;
      const B = base(r.entre(20, 160), r() * 360, r() * 360);
      const g = comete();
      objet.add(g);
      return { a, e, B, g, phase: r() };
    });

    /* ----- positions à une date ----- */
    let jdVu = null;
    function dater(jd) {
      jdVu = jd;
      for (const { n, g, B } of nains) {
        const [a, e, , , , M0] = n.el;
        loin(surOrbite(a, e, B, kepler(M0 * RAD + (2 * Math.PI * (jd - EPOQUE_NAINS)) / periodeJ(a), e)), g.position);
      }
      for (const co of cometes) {
        const [a, e] = co.c.el, E = kepler((2 * Math.PI * (jd - co.c.tp)) / periodeJ(a), e);
        co.u = surOrbite(a, e, co.B, E);
        place(co.u, co.g.position);
        co.avant = place(surOrbite(a, e, co.B, E + 0.01)).sub(co.g.position).normalize();
      }
    }
    dater(jd0);
    minuteur = setTimeout(avancer, 0);

    const tmp = new THREE.Vector3(), rel = new THREE.Vector3(), nord = new THREE.Vector3(0, 1, 0);
    let temps = 0;
    const etatVisuel = { poussiere: 0, helio: 0, oort: 0 };
    function majour(etat) {
      const cam = etat.camera, dt = etat.dt || 0.016;
      if (!etat.reduit) temps += dt;
      const jd = etat.date ? jdDe(etat.date) : jd0;
      if (Math.abs(jd - jdVu) > 0.5) dater(jd);
      cam.updateMatrixWorld();
      objet.updateWorldMatrix(true, false);
      /* position de la caméra dans le repère héliocentrique (la scène déplace sa racine) */
      rel.setFromMatrixPosition(cam.matrixWorld);
      objet.worldToLocal(rel);
      const d = rel.length();
      const uPx = (etat.hauteur || 800) / (2 * Math.tan((cam.fov * RAD) / 2));
      mCeinture.uniforms.uPx.value = mKuiper.uniforms.uPx.value = mOort.uniforms.uPx.value = uPx;
      /* chaque couche apparaît quand on recule assez pour la lire, puis s'efface devant la suivante */
      const loinK = 1 - 0.96 * adouci(70, 320, d);
      mCeinture.uniforms.uOpacite.value = 0.9 * loinK;
      mKuiper.uniforms.uOpacite.value = (0.4 + 0.55 * adouci(30, 52, d)) * loinK;
      mPoussiere.uniforms.uOpacite.value = (0.03 + 0.025 * adouci(30, 60, d)) * loinK * adouci(3, 14, d);
      const h = adouci(36, 70, d) * (1 - 0.85 * adouci(180, 600, d));
      pause.material.uniforms.uOpacite.value = h;
      choc.material.uniforms.uOpacite.value = h;
      pause.visible = choc.visible = h > 0.003;
      pause.material.uniforms.uT.value = temps * 0.35;
      choc.material.uniforms.uT.value = -temps * 0.22;
      const o = adouci(120, 480, d);
      mOort.uniforms.uOpacite.value = o;
      oort.visible = lueur.visible = o > 0.003;
      mLueur.uniforms.uOpacite.value = o * adouci(250, 1500, d) * 1.15;
      /* normale de l'écliptique projetée à l'écran, pour aplatir la lueur interne */
      tmp.copy(nord).transformDirection(cam.matrixWorldInverse);
      const l = Math.hypot(tmp.x, tmp.y);
      mLueur.uniforms.uNord.value.set(l > 1e-3 ? tmp.x / l : 0, l > 1e-3 ? tmp.y / l : 1);
      mLueur.uniforms.uPlat.value = l;
      /* l'orbite de l'astre choisi, seulement de loin (de près elle le traverserait) */
      for (const [id, l] of orbites) {
        const a = etat.choisi === id && astres.find((x) => x.id === id);
        l.visible = !!a && rel.distanceTo(a.position) > 3;
      }
      etatVisuel.helio = h; etatVisuel.oort = o;

      for (const { n, g, boule } of nains) {
        boule.material.uniforms.uSoleil.value.copy(g.position).negate().normalize();
        boule.rotation.y += (dt * 0.5) / ((n.tour || 14) / 4);
      }
      for (const co of cometes) {
        habiller(co.g, co.u, co.avant, rel.distanceTo(co.g.position));
        co.n.userData.mat.uniforms.uSoleil.value.copy(co.g.position).negate().normalize();
      }
      for (const ch of chutes) {
        const f = (ch.phase + temps / 90) % 1;
        const E = Math.PI * Math.pow(1 - f, 2.2);
        const u = surOrbite(ch.a, ch.e, ch.B, E);
        place(u, ch.g.position);
        const av = place(surOrbite(ch.a, ch.e, ch.B, Math.max(0, E - 0.01))).sub(ch.g.position).normalize();
        habiller(ch.g, u, av, rel.distanceTo(ch.g.position) * (0.1 + 0.9 * adouci(0.6, 1, f)));
      }
    }

    return {
      objet, majour, astres, etatVisuel, get pret() { return !travaux.length; },
      rayonOort: R_OORT,
      couches: { ceinture, kuiper, feuillets, pause, choc, oort, lueur }, orbites,
      dispose() { clearTimeout(minuteur); travaux.length = 0; for (const o of aJeter) o.dispose(); objet.removeFromParent(); },
    };
  }
  return { creer, NAINS, COMETES };
})();
