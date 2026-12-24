/* L’Orchestre impossible · les capteurs (LU.capteurs).
   Tout est analysé sur l'appareil ; ni son ni image ne sont gardés ni envoyés. Rien ne s'ouvre sans un geste.
   La partie calcul (hauteur, souffle, ombres, main, boussole) est pure : LU.capteurs.outils, essayée sous Node
   (essais-capteurs.mjs). La partie « appareil » ne fait que lui fournir des échantillons et des pixels. */
'use strict';
(function () {
  const W = typeof window !== 'undefined' ? window : globalThis;
  const LU = W.LU = W.LU || {}; LU.instruments = LU.instruments || [];
  const borne = (x, a, b) => Math.max(a == null ? 0 : a, Math.min(b == null ? 1 : b, x));
  const lisse = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ════ outils purs ════ */

  /* ── voix et souffle ──
     analyseur(fe) → traiter(bloc, sortie) : bloc = les derniers échantillons (≥ 4096 à 48 kHz), appelé toutes les ~16 ms.
     La voix a une hauteur nette ET stable ; le souffle est du bruit (spectre plat ou grondement grave) sans hauteur. */
  function analyseurVoix(fe) {
    const pas = Math.max(1, Math.round(fe / 16000)), fr = fe / pas, N = 1024, NF = 512;
    const x = new Float32Array(N), re = new Float32Array(NF), im = new Float32Array(NF), fen = new Float32Array(NF);
    for (let i = 0; i < NF; i++) fen[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / NF);
    const lagMin = Math.floor(fr / 1200), lagMax = Math.ceil(fr / 65), nsdf = new Float32Array(lagMax + 2);
    const E = { plancher: 0.004, histo: [], f: 0, sur: false, force: 0, souffle: 0, rms: 0, clarte: 0, plat: 0, grave: 0, depuis: 0, temps: 0 };

    function hauteur() {
      let debut = false, meilleur = 0; const cretes = [];
      let pic = -1, val = 0;
      for (let tau = 1; tau <= lagMax; tau++) {
        let acf = 0, m = 0;
        for (let i = 0, n = N - tau; i < n; i++) { const a = x[i], b = x[i + tau]; acf += a * b; m += a * a + b * b; }
        const v = m > 1e-12 ? 2 * acf / m : 0; nsdf[tau] = v;
        if (!debut) { if (v <= 0) debut = true; continue; }
        if (v > 0) { if (v > val) { val = v; pic = tau; } }
        else if (pic > 0) { cretes.push([pic, val]); if (val > meilleur) meilleur = val; pic = -1; val = 0; }
      }
      if (pic > 0 && pic < lagMax) { cretes.push([pic, val]); if (val > meilleur) meilleur = val; }
      for (const [t, v] of cretes) {
        if (v < meilleur * 0.88 || t < lagMin) continue;
        const a = nsdf[t - 1], b = nsdf[t], c = nsdf[t + 1], d = a - 2 * b + c;
        const dec = d ? borne(0.5 * (a - c) / d, -1, 1) : 0;
        return [fr / (t + dec), v];
      }
      return [0, 0];
    }
    function fft() {
      for (let i = 1, j = 0; i < NF; i++) {
        let b = NF >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b;
        if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
      }
      for (let L = 2; L <= NF; L <<= 1) {
        const ang = -2 * Math.PI / L, cr = Math.cos(ang), ci = Math.sin(ang);
        for (let d = 0; d < NF; d += L) {
          let wr = 1, wi = 0;
          for (let k = 0; k < L / 2; k++) {
            const a = d + k, b = a + L / 2, tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
            re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
            const w = wr * cr - wi * ci; wi = wr * ci + wi * cr; wr = w;
          }
        }
      }
    }
    /* fuite = niveau de ce que l'application joue (0..1) : les seuils montent avec lui */
    return function traiter(bloc, dt, fuite) {
      dt = dt || 0.016; E.temps += dt;
      const n = bloc.length, debut = n - N * pas;
      let s = 0, moy = 0;
      for (let i = 0; i < N; i++) { let a = 0; for (let k = 0; k < pas; k++) a += bloc[Math.max(0, debut + i * pas + k)]; x[i] = a / pas; moy += x[i]; }
      moy /= N;
      for (let i = 0; i < N; i++) x[i] -= moy;
      for (let i = N - NF; i < N; i++) s += x[i] * x[i];
      const rms = Math.sqrt(s / NF); E.rms = rms;
      /* plancher de la pièce : il descend vite, remonte lentement, et vite au tout début */
      if (rms < E.plancher) E.plancher += (rms - E.plancher) * Math.min(1, dt * 8);
      else E.plancher += (Math.min(rms, E.plancher * 2) - E.plancher) * Math.min(1, dt * (E.temps < 0.6 ? 6 : rms < E.plancher * 2 ? 0.3 : 0.015));
      E.plancher = borne(E.plancher, 0.0006, 0.04);
      const seuil = E.plancher * 2 + 0.003 + (fuite || 0) * 0.03;
      let f = 0, clarte = 0, plat = 0, grave = 0;
      if (rms > seuil) {
        [f, clarte] = hauteur();
        for (let i = 0; i < NF; i++) { re[i] = x[N - NF + i] * fen[i]; im[i] = 0; }
        fft();
        let lg = 0, som = 0, nb = 0, bas = 0, tout = 0;
        for (let k = 1; k < NF / 2; k++) {
          const hz = k * fr / NF, p = re[k] * re[k] + im[k] * im[k] + 1e-12;
          tout += p; if (hz < 220) bas += p;
          if (hz > 300 && hz < 5000) { lg += Math.log(p); som += p; nb++; }
        }
        plat = Math.exp(lg / nb) / (som / nb + 1e-12); grave = bas / (tout + 1e-12);
      }
      E.clarte = clarte; E.plat = plat; E.grave = grave;
      /* la voix : trois trames de suite proches d'un demi-ton */
      const bonne = rms > seuil && clarte > 0.83 && f >= 70 && f <= 1100;
      E.histo.push(bonne ? f : 0); if (E.histo.length > 5) E.histo.shift();
      const trois = E.histo.slice(-3);
      const stable = trois.length === 3 && trois.every((v) => v > 0) && Math.max(...trois) / Math.min(...trois) < 1.07;
      if (stable) {
        const tri = E.histo.filter((v) => v > 0 && v / f < 1.07 && f / v < 1.07).sort((a, b) => a - b);
        const m = tri[tri.length >> 1];
        /* saut d'octave isolé : on attend qu'il se confirme */
        const octave = E.f && Math.abs(Math.abs(Math.log2(m / E.f)) - 1) < 0.08;
        if (!octave || ++E.depuis > 5) { E.f = m; E.depuis = 0; }
        E.sur = true;
      } else if (!bonne) { E.sur = false; }
      const force = borne(Math.log2(Math.max(1, rms / seuil)) / 3.5);
      E.force += (force - E.force) * Math.min(1, dt * (force > E.force ? 30 : 10));
      /* le souffle : du bruit fort, sans hauteur tenue */
      const bruit = Math.max(lisse(0.12, 0.4, plat), lisse(0.55, 0.85, grave) * (1 - lisse(0.9, 0.96, clarte)));
      const brut = E.sur || rms <= seuil ? 0 : borne(Math.log2(rms / seuil) / 3.2) * bruit;
      E.souffle += (brut - E.souffle) * (1 - Math.exp(-dt * (brut > E.souffle ? 16 : 6)));
      return { f: E.sur ? E.f : 0, sur: E.sur, force: E.sur ? E.force : 0, souffle: E.souffle < 0.02 ? 0 : E.souffle, rms, clarte, plat, grave, plancher: E.plancher };
    };
  }

  /* ── ombres ──
     Image grise (0..255) l × h. On garde la clarté de repos sur une grille de 16 × 12 cases. La dérive d'exposition est le
     rapport au repos que partagent le plus de cases (le fond, tant que la main en couvre moins de la moitié). L'écart
     compte dans les deux sens : plus sombre (ombre) ou plus clair (main éclairée devant un fond sombre). Le repos ne suit
     que les petites dérives ; une case restée longtemps immobile est réapprise : aucune note ne reste coincée. */
  function lecteurOmbres() {
    const GX = 16, GY = 12, N = GX * GY, ref = new Float32Array(N), cur = new Float32Array(N), r = new Float32Array(N);
    const ancre = new Float32Array(N), calme = new Uint16Array(N), IMMOBILE = 1200; /* environ quarante secondes */
    let vues = 0, gain = 1;
    function grille(img, l, h) {
      for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
        const x0 = (i * l / GX) | 0, x1 = ((i + 1) * l / GX) | 0, y0 = (j * h / GY) | 0, y1 = ((j + 1) * h / GY) | 0;
        let s = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += img[y * l + x];
        cur[j * GX + i] = s / Math.max(1, (x1 - x0) * (y1 - y0));
      }
    }
    /* le paquet de rapports le plus serré et le plus fourni (à ±5 %) ; à égalité, le plus clair */
    function fond() {
      const tri = Array.from(r).sort((a, b) => a - b);
      let mieux = 0, de = 0, a = 0;
      for (let i = 0, j = 0; i < N; i++) {
        while (j < N && tri[j] <= tri[i] * 1.1 + 0.005) j++;
        if (j - i >= mieux) { mieux = j - i; de = i; a = j; }
      }
      return tri[(de + a) >> 1];
    }
    return {
      calibrer() { vues = 0; gain = 1; calme.fill(0); },
      get pret() { return vues >= 12; },
      get gain() { return gain; },
      image(img, l, h, regions) {
        grille(img, l, h);
        if (vues < 12) { /* le repos : moyenne des douze premières images */
          for (let k = 0; k < N; k++) { ref[k] = vues === 0 ? cur[k] : ref[k] + (cur[k] - ref[k]) / (vues + 1); ancre[k] = ref[k]; }
          vues++; return regions.map(() => 0);
        }
        for (let k = 0; k < N; k++) r[k] = cur[k] / Math.max(8, ref[k]);
        gain = borne(fond(), 0.2, 3);
        const noir = gain < 0.3; /* la pièce s'est éteinte : silence, pas de note coincée */
        if (!noir) for (let k = 0; k < N; k++) {
          const q = r[k] / gain, v = cur[k] / gain;
          if (Math.abs(v - ancre[k]) > Math.max(2.5, ancre[k] * 0.015)) { ancre[k] = v; calme[k] = 0; } else if (calme[k] < IMMOBILE) calme[k]++;
          if (Math.abs(q - 1) < 0.08) ref[k] += (v - ref[k]) * 0.004;                 /* lente dérive de la lumière */
          else if (calme[k] >= IMMOBILE) ref[k] += (v - ref[k]) * 0.02;                /* immobile depuis longtemps : c'est le décor */
        }
        return regions.map((g) => {
          if (noir) return 0;
          const x0 = borne(Math.floor(g.x * GX + 1e-4), 0, GX - 1), x1 = borne(Math.ceil((g.x + g.l) * GX - 1e-4), x0 + 1, GX);
          const y0 = borne(Math.floor(g.y * GY + 1e-4), 0, GY - 1), y1 = borne(Math.ceil((g.y + g.h) * GY - 1e-4), y0 + 1, GY);
          let s = 0, n = 0;
          for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const q = r[j * GX + i] / gain; s += borne(Math.max(1 - q, (q - 1) * 0.6)); n++; }
          return borne((s / n - 0.06) / 0.4);
        });
      }
    };
  }

  /* ── main devant la caméra ── fond appris, avant-plan par écart, centre de masse (x en miroir si caméra avant) */
  function lecteurMain() {
    let fond = null, vues = 0;
    const S = { x: 0.5, y: 0.5, presence: 0 };
    return {
      calibrer() { fond = null; vues = 0; },
      image(img, l, h, miroir) {
        const n = l * h;
        if (!fond || fond.length !== n) { fond = Float32Array.from(img); vues = 1; return { x: 0.5, y: 0.5, presence: 0 }; }
        let sf = 0, si = 0, k = 0;
        for (let i = 0; i < n; i += 7) { sf += fond[i]; si += img[i]; k++; }
        /* gain d'exposition : médiane des rapports, insensible à la main tant qu'elle couvre moins de la moitié */
        const q = []; for (let i = 0; i < n; i += 11) q.push(img[i] / Math.max(8, fond[i]));
        q.sort((a, b) => a - b);
        const g = borne(q[q.length >> 1], 0.4, 2.5);
        let mx = 0, my = 0, m = 0, compte = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
          const i = y * l + x, d = Math.abs(img[i] - fond[i] * g), av = d > 22;
          if (av) { const w = Math.min(80, d - 16); mx += x * w; my += y * w; m += w; compte++; }
          fond[i] += (img[i] / g - fond[i]) * (vues < 20 ? 0.2 : av ? 0.0015 : 0.04);
        }
        vues++;
        const p = vues < 12 ? 0 : borne((compte / n - 0.012) / 0.1);
        S.presence += (p - S.presence) * 0.4;
        if (p > 0 && m > 0) {
          let cx = (mx / m + 0.5) / l; const cy = (my / m + 0.5) / h; if (miroir) cx = 1 - cx;
          /* la course utile est le milieu de l'image */
          const tx = borne((cx - 0.5) * 1.35 + 0.5), ty = borne((cy - 0.5) * 1.35 + 0.5), a = 0.55;
          S.x += (tx - S.x) * a; S.y += (ty - S.y) * a;
        }
        return { x: S.x, y: S.y, presence: S.presence < 0.02 ? 0 : S.presence };
      }
    };
  }

  /* ── boussole ── cap du « devant » : haut de l'écran quand la tablette est à plat, dos de l'appareil quand elle est
     debout ; la somme des deux vecteurs projetés à l'horizontale couvre toutes les inclinaisons. */
  function capDepuis(alpha, beta, gamma, angleEcran) {
    const R = Math.PI / 180, cA = Math.cos(alpha * R), sA = Math.sin(alpha * R), cB = Math.cos(beta * R), sB = Math.sin(beta * R), cG = Math.cos(gamma * R), sG = Math.sin(gamma * R);
    const colX = [cA * cG - sA * sB * sG, cG * sA + cA * sB * sG], colY = [-cB * sA, cA * cB], colZ = [cG * sA * sB + cA * sG, sA * sG - cA * cG * sB];
    const a = ((angleEcran % 360) + 360) % 360;
    const haut = a === 90 ? colX : a === 180 ? [-colY[0], -colY[1]] : a === 270 ? [-colX[0], -colX[1]] : colY;
    const e = haut[0] - colZ[0], n = haut[1] - colZ[1];
    if (Math.hypot(e, n) < 0.15) return null;
    return (Math.atan2(e, n) / R + 360) % 360;
  }
  /* lissage circulaire : on filtre le vecteur unité, avec une coupure qui monte quand on tourne */
  function filtreCap() {
    let x = 0, y = 0, neuf = true;
    return function (cap, dt) {
      if (cap == null) return neuf ? null : (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
      const c = Math.cos(cap * Math.PI / 180), s = Math.sin(cap * Math.PI / 180);
      if (neuf) { x = c; y = s; neuf = false; }
      else {
        const ecart = Math.acos(borne((x * c + y * s) / (Math.hypot(x, y) || 1), -1, 1));
        const k = 1 - Math.exp(-(dt || 0.02) * (2.5 + ecart * 25));
        x += (c - x) * k; y += (s - y) * k;
      }
      return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    };
  }

  /* ════ l'appareil ════ */
  const ecouteurs = { secousse: new Set(), etat: new Set() };
  const emettre = (nom, v) => ecouteurs[nom].forEach((f) => { try { f(v); } catch (e) { console.error(e); } });
  const vide = () => ({ x: 0, y: 0 });
  const C = {
    outils: { analyseurVoix, lecteurOmbres, lecteurMain, capDepuis, filtreCap },
    pente: vide(), rotation: { x: 0, y: 0, z: 0, vitesse: 0 }, secousse: 0, cap: null, capAbsolu: false,
    souffle: 0, voix: { f: 0, sur: false, force: 0 }, main: { x: 0.5, y: 0.5, presence: 0 }, cameraFace: null,
    etat: { micro: 'repli', camera: 'repli', mouvement: 'repli' },
    erreur: {},
    sur(nom, f) { ecouteurs[nom].add(f); return () => ecouteurs[nom].delete(f); }
  };
  const poserEtat = (nom, e) => { if (C.etat[nom] !== e) { C.etat[nom] = e; emettre('etat', { nom, etat: e }); } };
  const sim = {};

  /* ── l'ouverture d'un flux : par la brique des autorisations (carte d'explication, témoin) quand elle est là ── */
  const parDefaut = {
    micro: { titre: 'Le micro', raison: 'Pour que cet instrument réponde à ton souffle et à ta voix, il faut que je les entende.', sans: 'Sans micro, tout se joue au doigt.' },
    camera: { titre: 'La caméra', raison: 'Pour que cet instrument suive tes gestes sans que tu le touches, il faut que je les voie.', sans: 'Sans caméra, tout se joue au doigt.' }
  };
  const generation = { micro: 0, camera: 0 }, enCours = { micro: null, camera: null };
  async function obtenir(quoi, options, contraintes) {
    const o = options || {};
    if (W.AUTORISATIONS) {
      const d = C.contexte || {}, textes = (d.raisons && d.raisons[quoi]) || parDefaut[quoi];
      return W.AUTORISATIONS.ouvrir(Object.assign({ module: 'orchestre' }, textes, { quoi, contraintes, encore: !!o.encore, surCoupure: () => C.relacher(quoi) }));
    }
    try { return { etat: 'accordee', flux: await W.navigator.mediaDevices.getUserMedia(contraintes) }; }
    catch (e) { return { etat: /NotAllowed|Security|Permission/.test(e && e.name) ? 'refusee' : 'absente', flux: null }; }
  }
  const ETAT_REFUS = { refusee: 'refusé', sans: 'repli', absente: 'repli' };

  /* ── micro ── */
  let M = null, sourdineJusqua = 0;
  /* l'instrument qui répond suspend l'écoute de la voix (il s'entendrait lui-même) */
  const sourdine = (s) => { sourdineJusqua = Math.max(sourdineJusqua, performance.now() + s * 1000); };
  function ouvrirMicro(options) {
    if (M) return Promise.resolve('actif');
    if (!enCours.micro) enCours.micro = lancerMicro(options).finally(() => { enCours.micro = null; });
    return enCours.micro;
  }
  async function lancerMicro(options) {
    const md = W.navigator && W.navigator.mediaDevices;
    if (!md || !md.getUserMedia) { poserEtat('micro', 'repli'); return 'repli'; }
    const mienne = ++generation.micro;
    const obtenu = await obtenir('micro', options, { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
    const flux = obtenu.flux;
    if (!flux) { const r = ETAT_REFUS[obtenu.etat] || 'repli'; poserEtat('micro', r); return r; }
    if (mienne !== generation.micro) { flux.getTracks().forEach((t) => t.stop()); return 'repli'; } /* parti entre-temps */
    if (LU.son && LU.son.reveiller) LU.son.reveiller(); /* un seul contexte audio dans la page */
    const partage = LU.son && (typeof LU.son.contexte === 'function' ? LU.son.contexte() : LU.son.contexte || LU.son.ctx);
    const ctx = partage || new (W.AudioContext || W.webkitAudioContext)();
    if (ctx.state === 'suspended') { try { await ctx.resume(); } catch (e) { /* le prochain toucher */ } }
    const src = ctx.createMediaStreamSource(flux), an = ctx.createAnalyser();
    an.fftSize = 4096; src.connect(an); /* jamais vers la sortie : aucun écho */
    const tampon = new Float32Array(an.fftSize), traiter = analyseurVoix(ctx.sampleRate);
    let avant = performance.now(), vu = false;
    const debut = avant;
    const minuterie = setInterval(() => {
      const t = performance.now(), dt = Math.min(0.1, (t - avant) / 1000); avant = t;
      an.getFloatTimeDomainData(tampon);
      const fuite = LU.son && LU.son.niveau ? +LU.son.niveau() || 0 : 0;
      const v = traiter(tampon, dt, fuite);
      if (v.rms > 1e-5) { if (!vu) { vu = true; poserEtat('micro', 'actif'); } } else if (!vu && t - debut > 1500) poserEtat('micro', 'muet');
      if (sim.souffle == null) C.souffle = v.souffle;
      if (sim.voix == null) { const sourd = t < sourdineJusqua; C.voix.f = sourd ? 0 : v.f; C.voix.sur = !sourd && v.sur; C.voix.force = sourd ? 0 : v.force; }
    }, 16);
    M = { flux, ctx, src, an, minuterie, propre: !partage };
    poserEtat('micro', 'actif');
    return 'actif';
  }
  function fermerMicro() {
    generation.micro++;
    if (!M) return;
    clearInterval(M.minuterie); M.flux.getTracks().forEach((t) => t.stop());
    try { M.src.disconnect(); if (M.propre) M.ctx.close(); } catch (e) { /* rien */ }
    M = null; C.souffle = 0; C.voix.f = 0; C.voix.sur = false; C.voix.force = 0; poserEtat('micro', 'repli');
  }

  /* ── caméra ── */
  let K = null;
  const omb = lecteurOmbres(), mainL = lecteurMain();
  let regionsVoulues = [], ombresLues = [];
  function ouvrirCamera(options) {
    const face = (options && options.face) || 'user';
    if (K && K.face === face) return Promise.resolve('actif');
    if (!enCours.camera) enCours.camera = lancerCamera(face, options).finally(() => { enCours.camera = null; });
    return enCours.camera;
  }
  async function lancerCamera(face, options) {
    if (K) fermerCamera();
    const md = W.navigator && W.navigator.mediaDevices;
    if (!md || !md.getUserMedia) { poserEtat('camera', 'repli'); return 'repli'; }
    const mienne = ++generation.camera;
    const obtenu = await obtenir('camera', options, { video: { facingMode: face, width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 30 } }, audio: false });
    const flux = obtenu.flux;
    if (!flux) { const r = ETAT_REFUS[obtenu.etat] || 'repli'; poserEtat('camera', r); return r; }
    if (mienne !== generation.camera) { flux.getTracks().forEach((t) => t.stop()); return 'repli'; }
    const video = document.createElement('video'); video.muted = true; video.playsInline = true; video.srcObject = flux;
    try { await video.play(); } catch (e) { /* le prochain toucher */ }
    const L = 80, H = 60, toile = document.createElement('canvas'); toile.width = L; toile.height = H;
    const g = toile.getContext('2d', { willReadFrequently: true }), gris = new Uint8Array(L * H);
    omb.calibrer(); mainL.calibrer();
    let dernier = -1, images = 0; const debut = performance.now();
    const minuterie = setInterval(() => {
      if (video.readyState < 2 || video.currentTime === dernier) { if (!images && performance.now() - debut > 2500) poserEtat('camera', 'muet'); return; }
      dernier = video.currentTime; images++; poserEtat('camera', 'actif');
      g.drawImage(video, 0, 0, L, H);
      const d = g.getImageData(0, 0, L, H).data;
      for (let i = 0; i < L * H; i++) gris[i] = (d[4 * i] * 54 + d[4 * i + 1] * 183 + d[4 * i + 2] * 19) >> 8;
      if (regionsVoulues.length) ombresLues = omb.image(gris, L, H, regionsVoulues);
      if (sim.main == null) Object.assign(C.main, mainL.image(gris, L, H, face === 'user'));
    }, 33);
    K = { flux, video, minuterie, face, toile }; C.cameraFace = face;
    poserEtat('camera', 'actif');
    return 'actif';
  }
  function fermerCamera() {
    generation.camera++;
    if (!K) return;
    clearInterval(K.minuterie); K.flux.getTracks().forEach((t) => t.stop()); K.video.srcObject = null;
    K = null; C.cameraFace = null; ombresLues = []; C.main.presence = 0; poserEtat('camera', 'repli');
  }

  /* ── mouvement : pente, rotation, secousse, boussole ── */
  let V = null;
  const angleEcran = () => (W.screen && screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (typeof W.orientation === 'number' ? W.orientation : 0);
  async function ouvrirMouvement() {
    if (V) return C.etat.mouvement;
    if (!W.DeviceOrientationEvent && !W.DeviceMotionEvent) { poserEtat('mouvement', 'repli'); return 'repli'; }
    /* les deux demandes partent dans le même geste ; une réponse négative n'est pas crue sur parole : on écoute quand même */
    const demandes = [W.DeviceMotionEvent, W.DeviceOrientationEvent].filter((E) => E && typeof E.requestPermission === 'function').map((E) => E.requestPermission().catch(() => 'denied'));
    const refuse = (await Promise.all(demandes)).some((r) => r !== 'granted');
    let ref = null, recu = false, g = null, avant = 0, pics = [], absolu = false, avantCap = 0, gyro = false;
    const fcap = filtreCap();
    const vivant = () => { if (!recu) { recu = true; poserEtat('mouvement', 'actif'); } };
    const surOrientation = (e) => {
      if (e.beta == null || e.gamma == null) return;
      vivant();
      if (W.INCLINAISON) {
        const v = INCLINAISON.depuisOrientation(e.beta, e.gamma, angleEcran(), ref, 26);
        if (!ref) ref = { gx: v.gx, gy: v.gy };
        if (sim.pente == null) {
          let x = v.x, y = v.y; const n = Math.hypot(x, y);
          if (n < 0.035) { x = 0; y = 0; } else if (n > 1) { x /= n; y /= n; }
          C.pente.x += (x - C.pente.x) * 0.45; C.pente.y += (y - C.pente.y) * 0.45;
        }
      }
      const estAbsolu = e.type === 'deviceorientationabsolute' || e.absolute === true;
      let brut = null;
      if (typeof e.webkitCompassHeading === 'number') { brut = (e.webkitCompassHeading + angleEcran()) % 360; absolu = true; }
      else if (e.alpha != null) { if (estAbsolu) absolu = true; if (estAbsolu || !absolu) brut = capDepuis(e.alpha, e.beta, e.gamma, angleEcran()); }
      if (brut != null && sim.cap == null) {
        const t = e.timeStamp || performance.now(), dt = avantCap ? Math.min(0.2, (t - avantCap) / 1000) : 0.02; avantCap = t;
        C.cap = fcap(brut, dt); C.capAbsolu = absolu;
      }
    };
    const surMouvement = (e) => {
      const rr = e.rotationRate, a = e.acceleration, ag = e.accelerationIncludingGravity;
      if (rr && rr.alpha != null) {
        gyro = true;
        /* beta : autour de x de l'appareil, gamma : autour de y, alpha : autour de z ; ramenés au repère de l'écran */
        let x = rr.beta || 0, y = rr.gamma || 0; const z = rr.alpha || 0, o = ((angleEcran() % 360) + 360) % 360;
        if (o === 90) [x, y] = [-y, x]; else if (o === 180) [x, y] = [-x, -y]; else if (o === 270) [x, y] = [y, -x];
        if (sim.rotation == null) { C.rotation.x = x; C.rotation.y = y; C.rotation.z = z; C.rotation.vitesse = Math.hypot(x, y, z); }
      }
      let ax, ay, az;
      if (a && a.x != null) { ax = a.x; ay = a.y; az = a.z; }
      else if (ag && ag.x != null) { if (!g) g = [ag.x, ag.y, ag.z]; g = g.map((v, i) => v + ([ag.x, ag.y, ag.z][i] - v) * 0.08); ax = ag.x - g[0]; ay = ag.y - g[1]; az = ag.z - g[2]; }
      else return;
      vivant();
      const t = e.timeStamp || performance.now(), m = Math.hypot(ax, ay, az); avant = t;
      if (m > 9) {
        pics = pics.filter((p) => t - p.t < 700);
        const dernierPic = pics[pics.length - 1];
        if (!dernierPic || t - dernierPic.t > 60) {
          /* une secousse : deux à-coups de sens contraires rapprochés */
          if (dernierPic && dernierPic.v[0] * ax + dernierPic.v[1] * ay + dernierPic.v[2] * az < 0) {
            const f = borne((m - 6) / 18, 0.15, 1); C.secousse = Math.max(C.secousse, f); emettre('secousse', f); pics = [];
          }
          pics.push({ t, v: [ax, ay, az] });
        }
      }
    };
    W.addEventListener('deviceorientation', surOrientation, true);
    W.addEventListener('deviceorientationabsolute', surOrientation, true);
    W.addEventListener('devicemotion', surMouvement, true);
    V = {
      arreter() {
        W.removeEventListener('deviceorientation', surOrientation, true); W.removeEventListener('deviceorientationabsolute', surOrientation, true);
        W.removeEventListener('devicemotion', surMouvement, true);
      },
      calibrer() { ref = null; }
    };
    /* l'état vient des mesures reçues : sans aucune en 1,2 s, refusé ou muet */
    const moi = V;
    return new Promise((r) => {
      const t0 = performance.now(), attendre = () => {
        if (V !== moi) return r(C.etat.mouvement);
        if (recu) return r('actif');
        if (performance.now() - t0 < 1200) return setTimeout(attendre, 60);
        poserEtat('mouvement', refuse ? 'refusé' : 'muet'); r(C.etat.mouvement);
      };
      attendre();
    });
  }
  function fermerMouvement() {
    if (!V) return;
    V.arreter(); V = null; C.pente.x = C.pente.y = 0; C.rotation.x = C.rotation.y = C.rotation.z = C.rotation.vitesse = 0; C.cap = null; poserEtat('mouvement', 'repli');
  }
  /* la secousse retombe seule */
  if (typeof W.addEventListener === 'function') setInterval(() => { if (C.secousse > 0) { C.secousse *= 0.82; if (C.secousse < 0.02) C.secousse = 0; } }, 50);

  /* ── l'interface commune ── */
  C.demander = async function (nom, options) {
    try {
      if (nom === 'micro') return await ouvrirMicro(options);
      if (nom === 'camera') return await ouvrirCamera(options);
      if (nom === 'mouvement') return await ouvrirMouvement();
    } catch (e) { console.error(e); poserEtat(nom, 'repli'); }
    return 'repli';
  };
  C.relacher = function (nom) {
    if (!nom || nom === 'micro') fermerMicro();
    if (!nom || nom === 'camera') fermerCamera();
    if (!nom || nom === 'mouvement') fermerMouvement();
    if (!nom) for (const k of Object.keys(sim)) C.simuler(k, null);
  };
  C.sourdine = sourdine;
  C.calibrer = function () { if (V) V.calibrer(); omb.calibrer(); mainL.calibrer(); };
  C.ombres = function (regions) {
    regionsVoulues = regions;
    if (sim.ombres != null) return sim.ombres.slice(0, regions.length);
    return regions.map((_, i) => ombresLues[i] || 0);
  };
  /* valeur imposée (repli tactile, essais, démonstration) ; null rend la main au capteur */
  C.simuler = function (nom, v) {
    if (v == null) delete sim[nom]; else sim[nom] = v;
    if (nom === 'pente') Object.assign(C.pente, v || vide());
    else if (nom === 'souffle') C.souffle = v || 0;
    else if (nom === 'voix') Object.assign(C.voix, v || { f: 0, sur: false, force: 0 });
    else if (nom === 'main') Object.assign(C.main, v || { x: 0.5, y: 0.5, presence: 0 });
    else if (nom === 'cap') { C.cap = v; C.capAbsolu = false; }
    else if (nom === 'rotation') Object.assign(C.rotation, v || { x: 0, y: 0, z: 0, vitesse: 0 });
    else if (nom === 'secousse' && v) { C.secousse = v; delete sim.secousse; emettre('secousse', v); }
  };
  /* application en arrière-plan : tout se ferme (voyants éteints) */
  if (W.document) document.addEventListener('visibilitychange', () => { if (document.hidden) { fermerMicro(); fermerCamera(); } });
  LU.capteurs = C;
})();
