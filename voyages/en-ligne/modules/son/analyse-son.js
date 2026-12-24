/* Voyages — analyse musicale (brique générique, hors ligne et en direct, sans bibliothèque)
   D'après le moteur d'écoute de Sillage, réécrit sans dépendance : la transformée de Fourier, les MFCC (calculés
   comme Meyda : banc de 26 filtres mel, logarithme, DCT) et la hauteur par la méthode de McLeod (comme pitchy :
   fonction de différence normalisée, seuil de clarté 0,9) sont écrits ici.

   HORS LIGNE — ANALYSE_SON.analyser(audioBuffer, { progression(p), signal }) → Promise<analyse>
     tempo et temps (pulsation par autocorrélation de la nouveauté, carte du tempo par fenêtres de 6 s, temps
     calés en phase), attaques (flux spectral), crêtes, pauses, sections (nouveauté sur des descripteurs de 0,5 s)
     et leurs RETOURS (états qui reviennent), classes (musique, voix, impacts, ambiance, silence) avec confiance,
     hauteur (médiane, étendue), tonalité (profils de Krumhansl), stéréo, sonie, résumé en clair.
   EN DIRECT — const d = ANALYSE_SON.direct(contexte, { entree, analyse? })
     d.echantillonner(t) → trame (niveaux, spectre, bandes, centroïde, planéité, stéréo, sonie, hauteur, attaque…)
     d.utiliser(analyse) d.pouls() d.phase(t) d.ecart(t) d.classes() d.etats() d.evenements() d.pauseOuverte()
     d.historique d.reinitialiser() d.detruire()
   OUTILS — ANALYSE_SON.note(hz) → { nom, cents }   ANALYSE_SON.versSillage(analyse)   ANALYSE_SON.temps(s)
   Champs détaillés : NOTES.md.
*/
(function () {
  'use strict';
  const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const enDb = (x) => (x > 1e-9 ? 20 * Math.log10(x) : -180);
  function moyenne(t, a = 0, b = t.length) { let s = 0; const n = Math.max(0, b - a); for (let i = a; i < b; i++) s += t[i]; return n ? s / n : 0; }
  function ecartType(t) { const m = moyenne(t); let s = 0; for (let i = 0; i < t.length; i++) s += (t[i] - m) ** 2; return t.length ? Math.sqrt(s / t.length) : 0; }
  function quantile(t, q) { if (!t.length) return 0; const s = Float64Array.from(t).sort(); return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1))))]; }
  const mediane = (t) => (t.length ? quantile(t, 0.5) : 0);
  const NOTES = ['do', 'do♯', 'ré', 'mi♭', 'mi', 'fa', 'fa♯', 'sol', 'la♭', 'la', 'si♭', 'si'];
  const COULEURS_ETATS = ['#7d857c', '#ffb27b', '#a8eacd', '#d9c7a3', '#8ab8c8', '#c9df91', '#ff866d', '#c6a6e8', '#f2d59f', '#6fc2b0', '#e8a0b8'];
  const pause0 = () => new Promise((r) => setTimeout(r, 0));

  // ───── transformée de Fourier (base 2, en place) ─────
  const TABLES = new Map();
  function tables(n) {
    let t = TABLES.get(n);
    if (t) return t;
    const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), inv = new Uint32Array(n), bits = Math.log2(n);
    for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((-2 * Math.PI * i) / n); sin[i] = Math.sin((-2 * Math.PI * i) / n); }
    for (let i = 0; i < n; i++) { let h = i, v = 0; for (let b = 0; b < bits; b++) { v = (v << 1) | (h & 1); h >>= 1; } inv[i] = v; }
    t = { cos, sin, inv }; TABLES.set(n, t);
    return t;
  }
  function fft(re, im) {
    const n = re.length, { cos, sin, inv } = tables(n);
    for (let i = 0; i < n; i++) { const j = inv[i]; if (j > i) { let x = re[i]; re[i] = re[j]; re[j] = x; x = im[i]; im[i] = im[j]; im[j] = x; } }
    for (let taille = 2; taille <= n; taille <<= 1) {
      const demi = taille >> 1, pas = n / taille;
      for (let d = 0; d < n; d += taille) for (let k = 0; k < demi; k++) {
        const c = cos[k * pas], s = sin[k * pas], a = d + k, b = a + demi;
        const xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
  const hann = (n) => { const w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)); return w; };

  // ───── MFCC (comme Meyda 5 : fenêtre de Hann, spectre d'amplitude, puissance, 26 filtres mel, log(x + 1), DCT ×2) ─────
  function creerMfcc(n, fe, nFiltres = 26, nCoef = 13) {
    const mel = (f) => 1125 * Math.log(1 + f / 700), hz = (m) => 700 * (Math.exp(m / 1125) - 1);
    const pas = (mel(fe / 2) - mel(0)) / (nFiltres + 1), bins = [];
    for (let i = 0; i < nFiltres + 2; i++) bins.push(Math.floor(((n + 1) * hz(mel(0) + i * pas)) / fe));
    const filtres = [];
    for (let f = 0; f < nFiltres; f++) {
      const w = new Float32Array(n / 2 + 1);
      for (let g = bins[f]; g < bins[f + 1]; g++) w[g] = (g - bins[f]) / (bins[f + 1] - bins[f]);
      for (let g = bins[f + 1]; g < bins[f + 2]; g++) w[g] = (bins[f + 2] - g) / (bins[f + 2] - bins[f + 1]);
      filtres.push(w);
    }
    const dct = new Float32Array(nFiltres * nFiltres);
    for (let k = 0; k < nFiltres; k++) for (let j = 0; j < nFiltres; j++) dct[j + k * nFiltres] = Math.cos((Math.PI / nFiltres) * (j + 0.5) * k);
    const fen = hann(n), re = new Float64Array(n), im = new Float64Array(n), puiss = new Float32Array(n / 2), log = new Float32Array(nFiltres), sortie = new Float32Array(nCoef);
    return function (signal) {
      for (let i = 0; i < n; i++) { re[i] = signal[i] * fen[i]; im[i] = 0; }
      fft(re, im);
      for (let i = 0; i < n / 2; i++) puiss[i] = re[i] * re[i] + im[i] * im[i];
      for (let f = 0; f < nFiltres; f++) { let s = 0; const w = filtres[f]; for (let i = 0; i < n / 2; i++) s += w[i] * puiss[i]; log[f] = Math.log(s + 1); }
      for (let k = 0; k < nCoef; k++) { let s = 0; for (let j = 0; j < nFiltres; j++) s += log[j] * dct[j + k * nFiltres]; sortie[k] = 2 * s; }
      return sortie;
    };
  }

  // ───── hauteur : méthode de McLeod (fonction de différence normalisée), comme pitchy 4 ─────
  function creerHauteur(n) {
    let taille = 1; while (taille < 2 * n) taille <<= 1;
    const re = new Float64Array(taille), im = new Float64Array(taille), nsdf = new Float32Array(n);
    function maxima() {
      const res = []; let dedans = false, vmax = -Infinity, imax = -1;
      for (let r = 1; r < n - 1; r++) {
        if (nsdf[r - 1] <= 0 && nsdf[r] > 0) { dedans = true; imax = r; vmax = nsdf[r]; }
        else if (nsdf[r - 1] > 0 && nsdf[r] <= 0) { dedans = false; if (imax !== -1) res.push(imax); }
        else if (dedans && nsdf[r] > vmax) { vmax = nsdf[r]; imax = r; }
      }
      return res;
    }
    return function (x, fe) {
      // autocorrélation par la transformée (signal complété de zéros)
      for (let i = 0; i < taille; i++) { re[i] = i < n ? x[i] : 0; im[i] = 0; }
      fft(re, im);
      for (let i = 0; i < taille; i++) { re[i] = re[i] * re[i] + im[i] * im[i]; im[i] = 0; }
      // transformée inverse par conjugaison
      for (let i = 0; i < taille; i++) im[i] = -im[i];
      fft(re, im);
      for (let i = 0; i < n; i++) nsdf[i] = re[i] / taille;
      let m = 2 * nsdf[0], t = 0;
      for (; t < n && m > 0; t++) { nsdf[t] = (2 * nsdf[t]) / m; m -= x[t] ** 2 + x[n - t - 1] ** 2; }
      for (; t < n; t++) nsdf[t] = 0;
      const pics = maxima();
      if (!pics.length) return [0, 0];
      let haut = -Infinity; for (const p of pics) if (nsdf[p] > haut) haut = nsdf[p];
      const r = pics.find((p) => nsdf[p] >= 0.9 * haut);
      // sommet de la parabole par trois points
      const a = r - 1, b = r, c = r + 1, ya = nsdf[a], yb = nsdf[b], yc = nsdf[c];
      const A = ya / 2 - yb + yc / 2, B = -(ya / 2) * (b + c) + yb * (a + c) - (yc / 2) * (a + b), C = (ya * b * c) / 2 - yb * a * c + (yc * a * b) / 2;
      const xs = -B / (2 * A), ys = A * xs * xs + B * xs + C;
      return [fe / xs, Math.min(ys, 1)];
    };
  }

  // ───── pulsation : autocorrélation d'une courbe de nouveauté (fe trames/s) avec préférence vers 120 BPM ─────
  function pulsation(nouv, fe, a, b, nbAttaques) {
    const r = b - a, lmin = Math.floor((60 / 200) * fe), lmax = Math.min(Math.ceil((60 / 50) * fe), Math.floor(r / 2));
    const rien = { bpm: null, confiance: 0, clarte: 0 };
    if (r < fe * 3 || lmax <= lmin + 2) return rien;
    const v = new Float32Array(r), m = moyenne(nouv, a, b);
    for (let i = 0; i < r; i++) v[i] = nouv[a + i] - m;
    let e = 0; for (let i = 0; i < r; i++) e += v[i] * v[i];
    if (e < 1e-9) return rien;
    const ac = new Float32Array(lmax + 2);
    for (let l = lmin - 1; l <= lmax + 1; l++) { let s = 0; for (let i = 0; i + l < r; i++) s += v[i] * v[i + l]; ac[l] = (s / e) * (r / (r - l)); }
    let meilleur = -1, lag = 0;
    for (let l = lmin; l <= lmax; l++) {
      const bpm = (60 * fe) / l, prior = Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.9) ** 2);
      const double = l * 2 <= lmax + 1 ? 0.5 * Math.max(0, ac[Math.min(ac.length - 1, l * 2)]) : 0, score = (ac[l] + double) * prior;
      if (ac[l] >= ac[l - 1] && ac[l] >= ac[l + 1] && score > meilleur) { meilleur = score; lag = l; }
    }
    if (!lag) return rien;
    const g = ac[lag - 1], y = ac[lag], d = ac[lag + 1], dec = (g - d) / (2 * (g - 2 * y + d) || 1);
    let L = lag + borne(dec, -0.5, 0.5);
    const moitie = Math.round(lag / 2);
    if (moitie >= lmin && (60 * fe) / L < 95 && ac[moitie] > 0.28 * ac[lag] && ac[moitie] >= ac[moitie - 1] && ac[moitie] >= ac[moitie + 1]) L /= 2;
    const clarte = Math.max(y, ac[Math.round(L)] ?? 0), confiance = borne((clarte - 0.2) / 0.32) * borne((nbAttaques - 4) / 6), bpm = Math.round(((60 * fe) / L) * 2) / 2;
    return confiance < 0.25 ? { bpm: null, confiance, clarte } : { bpm, confiance, clarte };
  }
  // autocorrélation normalisée à un retard fractionnaire (interpolation entre les deux retards entiers)
  function autocorr(nouv, a, b, lag) {
    const r = b - a, m = moyenne(nouv, a, b), l0 = Math.floor(lag), w = lag - l0;
    if (l0 + 1 >= r) return 0;
    let e = 0, s0 = 0, s1 = 0;
    for (let i = 0; i < r; i++) { const v = nouv[a + i] - m; e += v * v; if (i + l0 < r) s0 += v * (nouv[a + i + l0] - m); if (i + l0 + 1 < r) s1 += v * (nouv[a + i + l0 + 1] - m); }
    if (e < 1e-12) return 0;
    return ((1 - w) * (s0 / e) * (r / (r - l0)) + w * (s1 / e) * (r / (r - l0 - 1)));
  }
  function octave(nouv, fe, bpm) {
    const n = nouv.length, scores = {};
    for (const f of [0.5, 1, 2]) {
      const c = bpm * f;
      if (c < 50 || c > 200) continue;
      const lag = (60 * fe) / c;
      // le tempo estimé peut être faux de quelques pour cent : on prend le meilleur retard à ±4 % de chaque multiple
      let s = 0;
      for (let k = 1; k <= 3; k++) { let m = 0; for (let l = lag * k * 0.96; l <= lag * k * 1.04; l += 0.5) m = Math.max(m, autocorr(nouv, 0, n, l)); s += m; }
      scores[f] = (s / 3) * Math.exp(-0.5 * (Math.log2(c / 120) / 0.6) ** 2);   // préférence plus serrée que pour la recherche
    }
    let mieux = 1;
    for (const f of [0.5, 2]) if (scores[f] != null && scores[f] > (scores[mieux] || 0) * 1.08) mieux = f;
    return mieux;
  }
  // profils de tonalité (Krumhansl-Kessler), majeur et mineur
  const PROFIL_MAJEUR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const PROFIL_MINEUR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  function correlation(a, b) {
    const ma = moyenne(a), mb = moyenne(b); let s = 0, va = 0, vb = 0;
    for (let i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; }
    return s / (Math.sqrt(va * vb) || 1);
  }
  function note(hz) {
    if (!hz || hz <= 0) return null;
    const m = Math.round(69 + 12 * Math.log2(hz / 440)), cents = Math.round(1200 * Math.log2(hz / (440 * 2 ** ((m - 69) / 12))));
    return { nom: NOTES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1), cents, midi: m };
  }
  function temps(s) { if (!Number.isFinite(s) || s < 0) s = 0; const m = Math.floor(s / 60); return m + ':' + String(Math.floor(s - m * 60)).padStart(2, '0'); }

  // ════════════════ HORS LIGNE ════════════════
  const TRAME = 1024, NB_BANDES = 48, TRAME_HAUTEUR = 2048, NB_MFCC = 13;
  let file = Promise.resolve();           // une analyse à la fois (les tampons sont partagés)
  function analyser(buffer, options) {
    const r = file.then(() => analyserMaintenant(buffer, options || {}));
    file = r.catch(() => {});
    return r;
  }

  async function analyserMaintenant(buf, opt) {
    const progression = opt.progression, signal = opt.signal;
    const fe = buf.sampleRate, n = buf.length, duree = buf.duration;
    const G = buf.getChannelData(0), D = buf.numberOfChannels > 1 ? buf.getChannelData(1) : G;
    const mono = new Float32Array(n);
    for (let i = 0; i < n; i++) mono[i] = (G[i] + D[i]) * 0.5;

    // 1. enveloppe à 100 Hz : niveau (dB) et nouveauté (montées d'énergie et de rugosité)
    const pas100 = Math.round(fe / 100), n100 = Math.max(1, Math.floor(n / pas100));
    const nouvBrute = new Float32Array(n100), db100 = new Float32Array(n100);
    let lePrec = -20, ldPrec = -20;
    for (let q = 0; q < n100; q++) {
      let e = 0, ed = 0; const d0 = q * pas100;
      for (let i = d0; i < d0 + pas100 && i < n; i++) { const x = mono[i], dx = x - (i > 0 ? mono[i - 1] : 0); e += x * x; ed += dx * dx; }
      const le = Math.log(e / pas100 + 1e-10), ld = Math.log(ed / pas100 + 1e-10);
      db100[q] = 10 * Math.log10(e / pas100 + 1e-12);
      nouvBrute[q] = Math.max(0, le - lePrec) * 0.4 + Math.max(0, ld - ldPrec);
      lePrec = le; ldPrec = ld;
    }
    const plancher100 = quantile(db100, 0.1);
    for (let q = 0; q < n100; q++) nouvBrute[q] *= borne((db100[q] - Math.max(plancher100 + 8, -62)) / 12);
    const nouveaute = new Float32Array(n100);
    { let s = 0; const W = 50; for (let i = 0; i < n100; i++) { s += nouvBrute[i]; if (i >= W) s -= nouvBrute[i - W]; nouveaute[i] = Math.max(0, nouvBrute[i] - s / Math.min(i + 1, W)); } }

    // 2. trames spectrales (1024 points ; pas adapté pour rester sous ~9 000 trames)
    const saut = Math.max(512, Math.ceil((n - TRAME) / 9000 / 128) * 128), N = Math.max(1, Math.floor((n - TRAME) / saut) + 1), cadence = fe / saut;
    const tT = new Float32Array(N), efficace = new Float32Array(N), cretes = new Float32Array(N), centroide = new Float32Array(N), planeite = new Float32Array(N),
      flux = new Float32Array(N), hauteur = new Float32Array(N), clarte = new Float32Array(N), largeur = new Float32Array(N), graves = new Float32Array(N),
      chroma = new Float32Array(N * 12), bandes = new Float32Array(N * NB_BANDES), mfcc = new Float32Array(N * NB_MFCC);
    const pasHauteur = N > 4500 ? 2 : 1, pasMfcc = N > 5000 ? 2 : 1;
    const bords = [];
    for (let b = 0; b <= NB_BANDES; b++) bords.push(Math.max(1, Math.round((40 * (16000 / 40) ** (b / NB_BANDES) * TRAME) / fe)));
    const fen = hann(TRAME), re = new Float64Array(TRAME), im = new Float64Array(TRAME), brut = new Float32Array(TRAME);
    const amp = new Float32Array(TRAME / 2), logAmp = new Float32Array(TRAME / 2), logPrec = new Float32Array(TRAME / 2), bloc = new Float32Array(TRAME_HAUTEUR);
    const calcMfcc = creerMfcc(TRAME, fe), calcHauteur = creerHauteur(TRAME_HAUTEUR);
    for (let q = 0; q < N; q++) {
      if (q % 200 === 0) {
        if (signal && signal.aborted) throw new Error('analyse interrompue');
        if (progression) progression((q / N) * 0.85);
        await pause0();
      }
      const d0 = q * saut;
      let e = 0, crete = 0, eMono = 0, eCote = 0;
      for (let i = 0; i < TRAME; i++) {
        const k = d0 + i, x = k < n ? mono[k] : 0;
        re[i] = x * fen[i]; im[i] = 0; brut[i] = x; e += x * x;
        const ax = Math.abs(x); if (ax > crete) crete = ax;
        if (k < n) { const c = (G[k] - D[k]) * 0.5; eMono += x * x; eCote += c * c; }
      }
      fft(re, im);
      for (let i = 0; i < TRAME / 2; i++) amp[i] = Math.hypot(re[i], im[i]) / (TRAME / 4);
      tT[q] = (d0 + TRAME / 2) / fe; efficace[q] = Math.sqrt(e / TRAME); cretes[q] = crete;
      largeur[q] = borne((Math.sqrt(eCote) / (Math.sqrt(eMono) + Math.sqrt(eCote) + 1e-9)) * 2);
      let tot = 0, pond = 0, sLog = 0, nLog = 0, sLin = 0, bas = 0, fl = 0;
      const ch = new Float32Array(12);
      for (let i = 1; i < TRAME / 2; i++) {
        const a = amp[i], p = a * a, f = (i * fe) / TRAME;
        tot += p; pond += f * p;
        if (f > 150 && f < 11000) { sLog += Math.log(p + 1e-12); nLog++; sLin += p; }
        if (f < 250) bas += p;
        logAmp[i] = Math.log(1 + 120 * a);
        fl += Math.max(0, logAmp[i] - Math.max(logPrec[i - 1] ?? 0, logPrec[i], logPrec[i + 1] ?? 0));
        if (f > 55 && f < 5000) ch[((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12] += a;
      }
      logPrec.set(logAmp);
      flux[q] = fl / (TRAME / 2);
      centroide[q] = tot > 1e-12 ? pond / tot : 0;
      planeite[q] = borne(Math.exp(sLog / Math.max(1, nLog)) / (sLin / Math.max(1, nLog) + 1e-12));
      graves[q] = bas / (tot + 1e-12);
      const sc = ch.reduce((s, x) => s + x, 0) + 1e-9;
      for (let k = 0; k < 12; k++) chroma[q * 12 + k] = ch[k] / sc;
      for (let b = 0; b < NB_BANDES; b++) {
        let s = 0; const a = bords[b], z = Math.max(a + 1, bords[b + 1]);
        for (let i = a; i < z && i < TRAME / 2; i++) s += amp[i];
        bandes[q * NB_BANDES + b] = borne((enDb(s / (z - a)) - 12 + 92) / 86) ** 1.35;
      }
      if (q % pasMfcc === 0 && efficace[q] > 1e-5) {
        const m = calcMfcc(brut);
        for (let k = 0; k < NB_MFCC; k++) mfcc[q * NB_MFCC + k] = Number.isFinite(m[k]) ? m[k] : 0;
      } else if (q > 0) for (let k = 0; k < NB_MFCC; k++) mfcc[q * NB_MFCC + k] = mfcc[(q - 1) * NB_MFCC + k];
      if (q % pasHauteur === 0 && efficace[q] > 0.002) {
        const c0 = Math.max(0, d0 + TRAME / 2 - TRAME_HAUTEUR / 2);
        for (let i = 0; i < TRAME_HAUTEUR; i++) bloc[i] = c0 + i < n ? mono[c0 + i] : 0;
        const [hz, cl] = calcHauteur(bloc, fe);
        if (hz > 50 && hz < 1500) { hauteur[q] = hz; clarte[q] = cl; }
      } else if (q > 0 && pasHauteur > 1) { hauteur[q] = hauteur[q - 1]; clarte[q] = clarte[q - 1]; }
    }

    // 3. seuils, attaques, crêtes, pauses
    const dbT = Array.from(efficace, (x) => enDb(x)), plancher = quantile(dbT, 0.1);
    const seuilSilence = Math.min(-48, Math.max(-62, plancher + 8)), seuilActif = plancher < -50 ? Math.max(seuilSilence + 6, plancher + 10) : seuilSilence + 6;
    const actif = dbT.map((x) => x > seuilActif), nbActifs = actif.filter(Boolean).length, partActive = nbActifs / N;
    const partSilence = dbT.filter((x) => x < seuilSilence).length / N;
    const evenements = [], attaques = [];
    const voisinage = Math.max(3, Math.round(0.35 * cadence)), local = Math.max(1, Math.round(0.04 * cadence)), fluxHaut = quantile(flux, 0.995) || 1, ecartMin = Math.max(1, Math.round(0.06 * cadence));
    for (let q = 1; q < N - 1; q++) {
      const v = flux[q];
      if (v < fluxHaut * 0.07 || !actif[q]) continue;
      let pic = true;
      for (let k = Math.max(0, q - local); k <= Math.min(N - 1, q + local); k++) if (flux[k] > v) pic = false;
      if (!pic) continue;
      const autour = [];
      for (let k = Math.max(0, q - voisinage); k <= Math.min(N - 1, q + voisinage); k++) autour.push(flux[k]);
      const seuil = mediane(autour) * 1.5 + fluxHaut * 0.05;
      if (v < seuil || (attaques.length && q - attaques[attaques.length - 1].q < ecartMin)) continue;
      attaques.push({ t: tT[q], q, force: borne(v / fluxHaut) });
    }
    for (const a of attaques) {
      let m = a.q;
      for (let k = a.q; k < Math.min(N, a.q + Math.round(0.08 * cadence)); k++) if (efficace[k] > efficace[m]) m = k;
      const niveau = dbT[m];
      let declin = 0;
      for (let k = m; k < Math.min(N, m + Math.round(4 * cadence)); k++) { declin = (k - m) / cadence; if (dbT[k] < niveau - 20 || (k > m + 2 && flux[k] > flux[a.q] * 0.8)) break; }
      const franche = a.force > 0.45 || (m - a.q) / cadence < 0.02;
      evenements.push({ t: a.t, genre: 'attaque', intensite: borne(a.force * 0.8 + borne((niveau + 50) / 50) * 0.3), nom: franche ? 'Attaque franche' : 'Attaque douce', note: niveau.toFixed(0) + ' dB · déclin ' + (declin < 4 ? declin.toFixed(2) + ' s' : '> 4 s') });
      if (declin > 1.1 && niveau > seuilActif + 10) evenements.push({ t: a.t + 0.05, genre: 'resonance', intensite: borne(declin / 4), nom: 'Résonance longue', note: 'déclin de 20 dB en ' + declin.toFixed(1) + ' s' });
    }
    const cadenceAttaques = attaques.length / Math.max(1, duree * Math.max(0.15, partActive));
    const creteHaute = Math.max(0.5, quantile(cretes, 0.985));
    let derCrete = -1e9;
    for (let q = 1; q < N - 1; q++) {
      if (cretes[q] >= creteHaute && cretes[q] >= cretes[q - 1] && cretes[q] >= cretes[q + 1] && tT[q] - derCrete > 0.5) {
        evenements.push({ t: tT[q], genre: 'crete', intensite: borne(cretes[q]), nom: cretes[q] > 0.98 ? 'Crête à la limite' : 'Crête', note: enDb(cretes[q]).toFixed(1) + ' dBFS' });
        derCrete = tT[q];
      }
    }
    const pauses = [];
    {
      const W = 300, maxLocal = new Float32Array(n100);
      for (let i = 0; i < n100; i++) { let m = -120; for (let k = Math.max(0, i - W); k < Math.min(n100, i + W); k += 10) m = Math.max(m, db100[k]); maxLocal[i] = m; }
      let debut = -1, prof = 0, genre = 'silence';
      for (let i = 0; i <= n100; i++) {
        const v = i < n100 ? db100[i] : 0, sil = v < seuilSilence, creux = v < maxLocal[Math.min(n100 - 1, i)] - 24 && v < seuilActif + 6, dedans = i < n100 && (sil || creux);
        if (dedans && debut < 0) { debut = i; prof = 0; genre = sil ? 'silence' : 'creux'; }
        if (dedans) { prof = Math.max(prof, maxLocal[i] - v); if (sil) genre = 'silence'; }
        if (!dedans && debut >= 0) { if ((i - debut) / 100 >= 0.12) pauses.push({ debut: debut / 100, fin: i / 100, profondeur: borne(prof / 50), genre }); debut = -1; }
      }
    }
    for (const p of pauses) if (p.fin - p.debut > 0.6) evenements.push({ t: p.debut, genre: 'silence', intensite: 0.2, nom: p.genre === 'silence' ? 'Silence' : 'Respiration', note: (p.fin - p.debut).toFixed(1) + ' s' });

    // 4. tempo, carte du tempo, temps
    const global = pulsation(nouveaute, 100, 0, n100, attaques.length), carte = [], fenT = 6;
    if (duree >= 8) for (let t = 0; t + fenT <= duree + 0.01; t += 2) {
      const a = Math.floor(t * 100), b = Math.min(n100, Math.floor((t + fenT) * 100)), na = attaques.filter((x) => x.t >= t && x.t < t + fenT).length, p = pulsation(nouveaute, 100, a, b, na);
      carte.push({ debut: t, fin: t + fenT, bpm: p.bpm, confiance: p.confiance });
    }
    const avecBpm = carte.filter((c) => c.bpm);
    let tempo = { bpm: global.bpm, confiance: global.confiance, alternatives: [], variable: false };
    if (avecBpm.length >= 2) {
      const groupes = [];
      for (const c of avecBpm) { const g = groupes.find((x) => Math.abs(Math.log2(c.bpm / x.bpm)) < 0.07); if (g) { g.bpm = (g.bpm * g.n + c.bpm) / (g.n + 1); g.n++; } else groupes.push({ bpm: c.bpm, n: 1 }); }
      groupes.sort((a, b) => b.n - a.n);
      const g = groupes[0];
      tempo = { bpm: Math.round(g.bpm * 2) / 2, confiance: borne(moyenne(avecBpm.map((c) => c.confiance)) * (g.n / Math.max(avecBpm.length, carte.length * 0.6))), alternatives: groupes.slice(1, 3).map((x) => Math.round(x.bpm)), variable: groupes.length > 1 && groupes[1].n >= 2 };
      if (tempo.confiance < 0.2 && !global.bpm) tempo = { bpm: null, confiance: tempo.confiance, alternatives: [], variable: false };
    } else if (carte.length > 2 && !avecBpm.length) tempo = { bpm: null, confiance: Math.min(global.confiance, 0.15), alternatives: [], variable: false };
    // octave : le pic choisi peut être le double ou la moitié du pouls perçu ; on compare les trois candidats par
    // un peigne (autocorrélation aux 1, 2 et 3 périodes) pondéré par la préférence vers 120 BPM, et l'on recale la carte
    if (tempo.bpm) {
      const f = octave(nouveaute, 100, tempo.bpm);
      if (f !== 1) {
        tempo.bpm = Math.round(tempo.bpm * f * 2) / 2; tempo.octave = f;
        for (const c of carte) if (c.bpm && Math.abs(Math.log2((c.bpm * f) / tempo.bpm)) < 0.3) c.bpm = Math.round(c.bpm * f * 2) / 2;
        tempo.alternatives = tempo.alternatives.map((x) => (Math.abs(Math.log2((x * f) / tempo.bpm)) < 0.3 ? Math.round(x * f) : x));
      }
    }
    for (let i = 1; i < carte.length; i++) {
      const a = carte[i - 1], b = carte[i];
      if (a.bpm && b.bpm) {
        const d = Math.abs(Math.log2(b.bpm / a.bpm));
        if (d > 0.09 && Math.abs(d - 1) > 0.06 && !evenements.some((e) => e.genre === 'rupture' && Math.abs(e.t - (b.debut + 4)) < 4))
          evenements.push({ t: b.debut + 4, genre: 'rupture', intensite: 0.85, nom: 'Changement de rythme', note: Math.round(a.bpm) + ' → ' + Math.round(b.bpm) + ' BPM' });
      }
    }
    const tempsBattus = [];
    {
      const regions = [];
      if (carte.length) for (const c of carte) {
        if (!c.bpm) continue;
        const der = regions[regions.length - 1];
        if (der && Math.abs(Math.log2(c.bpm / der.bpm)) < 0.05 && c.debut <= der.fin) der.fin = c.fin;
        else regions.push({ debut: der ? Math.max(c.debut, der.fin - 2) : c.debut, fin: c.fin, bpm: c.bpm });
      }
      else if (tempo.bpm) regions.push({ debut: 0, fin: duree, bpm: tempo.bpm });
      for (let i = 0; i < regions.length; i++) {
        const R = regions[i], d0 = i > 0 ? Math.max(R.debut, regions[i - 1].fin - 3) : R.debut, per = 60 / R.bpm;
        let phase = 0, mieux = -1;
        for (let ph = 0; ph < per; ph += 0.01) { let s = 0; for (let t = d0 + ph; t < R.fin; t += per) s += nouveaute[Math.min(n100 - 1, Math.round(t * 100))] ?? 0; if (s > mieux) { mieux = s; phase = ph; } }
        for (let t = d0 + phase; t < R.fin; t += per) if (!tempsBattus.length || t - tempsBattus[tempsBattus.length - 1] > per * 0.6) tempsBattus.push(t);
      }
    }

    // 5. hauteur, glissement, tonalité, modulation syllabique
    const nettes = [];
    for (let q = 0; q < N; q++) if (actif[q] && clarte[q] > 0.9 && hauteur[q] > 0) nettes.push(q);
    const harmonicite = nbActifs ? nettes.length / nbActifs : 0, hz = nettes.map((q) => hauteur[q]);
    let hauteurGlobale = { medianeHz: null, etendue: 0, nom: null, confiance: harmonicite };
    if (harmonicite > 0.25 && hz.length > 8) {
      const m = mediane(hz), b = quantile(hz, 0.1), h = quantile(hz, 0.9);
      hauteurGlobale = { medianeHz: m, etendue: 12 * Math.log2(h / b), nom: note(m) ? note(m).nom : null, confiance: borne(harmonicite * 1.4) };
    }
    let sGlisse = 0, nGlisse = 0;
    for (let i = 1; i < nettes.length; i++) if (nettes[i] - nettes[i - 1] === 1) { sGlisse += Math.abs(12 * Math.log2(hauteur[nettes[i]] / hauteur[nettes[i - 1]])); nGlisse++; }
    const glissement = nGlisse ? (sGlisse / nGlisse) * cadence : 0;
    const chromaTotal = new Array(12).fill(0); let nTonales = 0;
    for (let q = 0; q < N; q++) if (actif[q] && planeite[q] <= 0.3) { nTonales++; for (let k = 0; k < 12; k++) chromaTotal[k] += chroma[q * 12 + k]; }
    let tonalite = { nom: null, confiance: 0, mode: null };
    const classesNettes = new Array(12).fill(0);
    for (const h of hz) classesNettes[((Math.round(69 + 12 * Math.log2(h / 440)) % 12) + 12) % 12]++;
    const nbClasses = classesNettes.filter((x) => x >= cadence * 0.3).length;
    if (nTonales > cadence * 2.5 && nbClasses >= 3) {
      const haut = Math.max(...chromaTotal), fortes = chromaTotal.filter((x) => x >= haut * 0.5).length;
      let mieux = { r: -1, nom: '', mode: '' }, second = -1;
      for (let tonique = 0; tonique < 12; tonique++) for (const mode of ['majeur', 'mineur']) {
        const rot = chromaTotal.map((x, k) => chromaTotal[(tonique + k) % 12]), r = correlation(rot, mode === 'majeur' ? PROFIL_MAJEUR : PROFIL_MINEUR);
        if (r > mieux.r) { second = mieux.r; mieux = { r, nom: NOTES[tonique] + ' ' + mode, mode }; } else if (r > second) second = r;
      }
      const conf = borne((mieux.r - 0.55) / 0.3) * borne((mieux.r - second) / 0.08) * borne((harmonicite - 0.2) / 0.3) * (fortes >= 3 && fortes <= 8 ? 1 : 0.25) * (glissement > 25 ? 0.4 : 1);
      tonalite = conf >= 0.2 ? { nom: mieux.nom, confiance: conf, mode: mieux.mode } : { nom: null, confiance: conf, mode: null };
    }
    let syllabique = 0;
    {
      const env = []; for (let i = 0; i < n100; i++) env.push(Math.max(0, db100[i] - seuilSilence));
      const m = moyenne(env); let bande = 0, tout = 0;
      for (let f = 0.5; f <= 15; f += 0.25) {
        let c = 0, s = 0; for (let i = 0; i < env.length; i++) { const ph = (2 * Math.PI * f * i) / 100; c += (env[i] - m) * Math.cos(ph); s += (env[i] - m) * Math.sin(ph); }
        const p = c * c + s * s; tout += p; if (f >= 2.5 && f <= 7) bande += p;
      }
      syllabique = tout ? bande / tout : 0;
    }
    const pausesCourtes = pauses.filter((p) => p.fin - p.debut < 1).length / Math.max(1, duree / 10);
    if (tonalite.nom && !global.bpm && pausesCourtes > 3) tonalite = { nom: null, confiance: tonalite.confiance * 0.3, mode: null };

    // 6. sections : descripteurs par fenêtres de 0,5 s, nouveauté (noyau en damier), frontières
    const FEN = 0.5, nF = Math.max(1, Math.ceil(duree / FEN)), parF = Math.max(1, Math.round(FEN * cadence)), DIM = 18;
    const descr = [], niveauF = [], densiteF = [], planF = [], centF = [], harmF = [], silF = [];
    for (let f = 0; f < nF; f++) {
      const a = Math.min(N - 1, f * parF), b = Math.min(N, a + parF);
      let e = 0, pl = 0, ce = 0, ha = 0, gr = 0; const mf = new Array(12).fill(0);
      for (let q = a; q < b; q++) {
        e += efficace[q] ** 2; pl += planeite[q]; ce += Math.log2(Math.max(50, centroide[q])); if (clarte[q] > 0.9) ha++; gr += graves[q];
        for (let k = 1; k <= 12; k++) mf[k - 1] += mfcc[q * NB_MFCC + k];
      }
      const c = Math.max(1, b - a), niv = enDb(Math.sqrt(e / c)), t0 = f * FEN;
      const dens = attaques.filter((x) => x.t >= t0 - 0.75 && x.t < t0 + FEN + 0.75).length / (FEN + 1.5);
      niveauF.push(niv); densiteF.push(dens); planF.push(pl / c); centF.push(ce / c); harmF.push(ha / c); silF.push(niv < seuilSilence + 2);
      descr.push([...mf.map((x) => x / c), niv / 6, (pl / c) * 8, ce / c, Math.sqrt(dens) * 2, (ha / c) * 3, (gr / c) * 3]);
    }
    const sonores = descr.filter((d, i) => !silF[i]), moy = new Array(DIM).fill(0), et = new Array(DIM).fill(1);
    if (sonores.length > 1) for (let k = 0; k < DIM; k++) { moy[k] = moyenne(sonores.map((d) => d[k])); et[k] = ecartType(sonores.map((d) => d[k])) || 1; }
    const poids = [...new Array(12).fill(0.55), 1.2, 1, 1, 1.2, 0.9, 0.7];
    const norm = descr.map((d) => d.map((x, k) => ((x - moy[k]) / et[k]) * poids[k]));
    const distance = (a, b) => { let s = 0; for (let k = 0; k < DIM; k++) s += (a[k] - b[k]) ** 2; return Math.sqrt(s / DIM); };
    const R = 4, nouvSections = new Float32Array(nF);
    for (let f = R; f < nF - R; f++) {
      let croise = 0, meme = 0, nc = 0, nm = 0;
      for (let a = f - R; a < f + R; a++) for (let b = a + 1; b < f + R; b++) {
        const d = silF[a] !== silF[b] ? 2 : distance(norm[a], norm[b]);
        if ((a < f) !== (b < f)) { croise += d; nc++; } else { meme += d; nm++; }
      }
      nouvSections[f] = Math.max(0, croise / nc - meme / nm);
    }
    const mN = moyenne(nouvSections), eN = ecartType(nouvSections), frontieres = [0];
    for (let f = 2; f < nF - 2; f++) {
      let pic = true; for (let k = f - 3; k <= f + 3; k++) if (k !== f && nouvSections[k] > nouvSections[f]) pic = false;
      if (pic && nouvSections[f] > Math.max(0.12, mN + eN * 0.9) && f - frontieres[frontieres.length - 1] >= 4) frontieres.push(f);
    }
    frontieres.push(nF);
    const COUL_SECTIONS = { silence: '#6c716b', rythmique: '#ffbb82', bruité: '#9adfc7', dense: '#e8ddc2', mélodique: '#b6cf8c', calme: '#77a9a1' };
    const sections = [];
    for (let s = 0; s < frontieres.length - 1; s++) {
      const a = frontieres[s], b = frontieres[s + 1];
      const niv = moyenne(niveauF.slice(a, b)), pl = moyenne(planF.slice(a, b)), dens = moyenne(densiteF.slice(a, b)), ha = moyenne(harmF.slice(a, b)), sil = silF.slice(a, b).filter(Boolean).length / (b - a);
      let nom = 'Nappe calme', car = 'calme', conf = 0.6;
      if (sil > 0.7) { nom = 'Silence habité'; car = 'silence'; conf = 0.6 + sil * 0.35; }
      else if (dens > 1.6 && pl < 0.35) { nom = 'Motif rythmique'; car = 'rythmique'; conf = borne(0.5 + dens / 8); }
      else if (pl > 0.3) { nom = 'Matière bruitée'; car = 'bruité'; conf = borne(0.5 + pl); }
      else if (ha > 0.35) { nom = 'Ligne harmonique'; car = 'mélodique'; conf = borne(0.45 + ha * 0.6); }
      else if (niv > -20) { nom = 'Corps dense'; car = 'dense'; conf = 0.65; }
      sections.push({ debut: a * FEN, fin: Math.min(duree, b * FEN), nom, caractere: car, confiance: conf, couleur: COUL_SECTIONS[car], niveau: niv, energie: 0 });
      if (s > 0) {
        const p = sections[s - 1], change = p.caractere !== car;
        evenements.push({ t: a * FEN, genre: change ? 'texture' : 'rupture', intensite: borne(nouvSections[a] / (mN + eN * 3 || 1)), nom: change ? 'Changement de texture' : 'Rupture de matière', note: p.nom + ' → ' + nom });
      }
    }
    // énergie relative de chaque section (0 = la plus calme, 1 = la plus forte) : utile pour habiller un morceau
    { const nv = sections.map((s) => s.niveau), lo = Math.min(...nv), hi = Math.max(...nv); sections.forEach((s) => { s.energie = hi > lo ? (s.niveau - lo) / (hi - lo) : 0.5; }); }

    // 7. états (regroupement en ligne des fenêtres) et retours
    const sauts = [];
    for (let f = 1; f < nF; f++) if (!silF[f] && !silF[f - 1]) sauts.push(distance(norm[f], norm[f - 1]));
    const rayon = borne(quantile(sauts, 0.75) * 2.1, 0.55, 1.25);
    const etats = [{ id: 0, nom: 'Silence', couleur: COULEURS_ETATS[0], nombre: 0, centre: new Array(DIM).fill(0), niveau: seuilSilence, planeite: 0, densite: 0, harmonique: 0, premier: -1, visites: 0 }];
    const suite = new Int8Array(nF), sommes = [new Array(DIM).fill(0)];
    for (let f = 0; f < nF; f++) {
      if (silF[f]) { suite[f] = 0; etats[0].nombre++; if (etats[0].premier < 0) etats[0].premier = f * FEN; continue; }
      let k = -1, dmin = Infinity;
      for (let e = 1; e < etats.length; e++) { const d = distance(norm[f], etats[e].centre); if (d < dmin) { dmin = d; k = e; } }
      if (k < 0 || (dmin > rayon && etats.length < 10)) {
        k = etats.length;
        etats.push({ id: k, nom: '', couleur: COULEURS_ETATS[k % COULEURS_ETATS.length], nombre: 0, centre: norm[f].slice(), niveau: 0, planeite: 0, densite: 0, harmonique: 0, premier: f * FEN, visites: 0 });
        sommes.push(new Array(DIM).fill(0));
      }
      const E = etats[k]; E.nombre++;
      for (let d = 0; d < DIM; d++) { sommes[k][d] += norm[f][d]; E.centre[d] = sommes[k][d] / E.nombre; }
      E.niveau += niveauF[f]; E.planeite += planF[f]; E.densite += densiteF[f]; E.harmonique += harmF[f]; suite[f] = k;
    }
    for (let e = 1; e < etats.length; e++) {        // les états trop rares rejoignent le plus proche
      if (etats[e].nombre >= 3 || etats[e].nombre === 0) continue;
      let k = -1, dmin = Infinity;
      for (let o = 1; o < etats.length; o++) { if (o === e || etats[o].nombre < 3) continue; const d = distance(etats[e].centre, etats[o].centre); if (d < dmin) { dmin = d; k = o; } }
      if (k > 0) {
        for (let f = 0; f < nF; f++) if (suite[f] === e) suite[f] = k;
        for (const c of ['nombre', 'niveau', 'planeite', 'densite', 'harmonique']) etats[k][c] += etats[e][c];
        etats[e].nombre = 0;
      }
    }
    for (const E of etats) {
      if (E.id === 0 || !E.nombre) continue;
      E.niveau /= E.nombre; E.planeite /= E.nombre; E.densite /= E.nombre; E.harmonique /= E.nombre;
      E.nom = E.densite > 1.6 ? (E.niveau > -22 ? 'Pulsé dense' : 'Pulsé léger') : E.planeite > 0.3 ? 'Grain bruité' : E.harmonique > 0.35 ? (glissement > 25 ? 'Voix / glissement' : 'Tenue harmonique') : E.niveau > -22 ? 'Masse sonore' : 'Fond calme';
    }
    const retours = [];
    {
      let cour = -1, debut = 0; const vu = new Map();
      for (let f = 0; f <= nF; f++) {
        const s = f < nF ? suite[f] : -2;
        if (s !== cour) {
          if (cour >= 0 && f - debut >= 2) {
            etats[cour].visites++;
            const fin = vu.get(cour);
            if (fin !== undefined && cour !== 0 && debut * FEN - fin > 3) retours.push({ de: etats[cour].premier, a: debut * FEN, similarite: 0.85, etat: cour, nom: 'Retour : ' + etats[cour].nom.toLowerCase() });
            vu.set(cour, (f - 1) * FEN);
          }
          cour = s; debut = f;
        }
      }
    }
    for (const r of retours) evenements.push({ t: r.a, genre: 'retour', intensite: 0.6, nom: 'Retour d’un état', note: r.nom.replace('Retour : ', '') });
    // un retour qui tombe dans une section la marque comme reprise
    for (const s of sections) { const r = retours.find((x) => x.a >= s.debut - 0.25 && x.a < s.fin); if (r) s.retourDe = r.de; }

    // 8. contraste : les deux passages les plus différents à niveau égal
    let contraste = null;
    {
      const pass = [];
      for (let f = 0; f + 4 <= nF; f += 2) {
        if (silF.slice(f, f + 4).some(Boolean)) continue;
        const niv = moyenne(niveauF.slice(f, f + 4)); if (niv < seuilActif + 6) continue;
        const od = moyenne(densiteF.slice(f, f + 4)), fl = moyenne(planF.slice(f, f + 4)), hm = moyenne(harmF.slice(f, f + 4)), ce = moyenne(centF.slice(f, f + 4));
        pass.push({ debut: f * FEN, niveau: niv, v: [Math.sqrt(od), fl * 4, hm * 2, ce / 2], od, fl, hm, ce });
      }
      let mieux = 0;
      const decrire = (p) => p.od.toFixed(1) + ' attaques/s · ' + (p.fl > 0.3 ? 'bruitée' : p.hm > 0.35 ? 'harmonique' : 'mixte') + ' · centre ' + Math.round(2 ** p.ce) + ' Hz';
      for (let i = 0; i < pass.length; i++) for (let j = i + 1; j < pass.length; j++) {
        const A = pass[i], B = pass[j];
        if (Math.abs(A.niveau - B.niveau) > 2 || B.debut - A.debut < 4) continue;
        let d = 0; for (let k = 0; k < 4; k++) d += (A.v[k] - B.v[k]) ** 2;
        if (d > mieux) {
          mieux = d;
          const diff = [];
          if (Math.abs(A.od - B.od) > 0.8) diff.push(A.od > B.od ? 'A est découpé en attaques, B s’écoule' : 'B est découpé en attaques, A s’écoule');
          if (Math.abs(A.fl - B.fl) > 0.1) diff.push(A.fl > B.fl ? 'A est plus granuleux (bruit large)' : 'B est plus granuleux (bruit large)');
          if (Math.abs(A.hm - B.hm) > 0.15) diff.push(A.hm > B.hm ? 'A porte une hauteur nette' : 'B porte une hauteur nette');
          if (Math.abs(A.ce - B.ce) > 0.5) diff.push(A.ce > B.ce ? 'A est plus clair' : 'B est plus clair');
          contraste = { a: { debut: A.debut, fin: A.debut + 2, niveau: A.niveau, description: decrire(A) }, b: { debut: B.debut, fin: B.debut + 2, niveau: B.niveau, description: decrire(B) }, distance: Math.sqrt(d), differences: diff };
        }
      }
      if (mieux < 0.25) contraste = null;
    }

    // 9. classes, mesures, résumé
    const planActive = moyenne(planeite.filter((x, q) => actif[q]));
    const effActive = Math.sqrt(moyenne(Array.from(efficace).filter((x, q) => actif[q]).map((x) => x * x)));
    const creteMax = quantile(cretes, 0.999), facteurCrete = enDb(creteMax) - enDb(effActive || 1e-9);
    const poulsSur = tempo.bpm ? tempo.confiance : 0;
    const sc = {
      Silence: borne((0.1 - partActive) * 12) + borne((-55 - enDb(effActive || 1e-9)) / 10) * 0.5,
      Impacts: (borne((facteurCrete - 12) / 12) * 0.45 + borne((1.5 - cadenceAttaques) / 1.5) * 0.25 + borne(1 - poulsSur * 2) * 0.1) * borne((1 - partActive) * 2.5) + borne((0.85 - partActive) * 1.4) * 0.3,
      Voix: borne(harmonicite * 4) * borne((syllabique - 0.2) / 0.3) * 0.35 + borne(harmonicite * 1.6) * 0.2 + borne(glissement / 30) * 0.15 + borne(pausesCourtes / 4) * 0.3 - poulsSur * 0.3,
      Musique: (poulsSur * 0.6 + borne(harmonicite * 1.5) * 0.2 * borne(1 - glissement / 50) + (tonalite.nom ? 0.2 : 0) + borne((0.25 - planActive) * 3) * 0.1) * (poulsSur < 0.2 && pausesCourtes > 3 ? 0.55 : 1),
      Ambiance: borne((planActive - 0.05) / 0.2) * 0.4 + (partActive > 0.85 && cadenceAttaques < 1 ? 0.25 : 0) + borne((14 - facteurCrete) / 10) * 0.15 + borne(1 - poulsSur * 2) * 0.15 + borne(1 - harmonicite * 3) * 0.2 - borne(harmonicite * 2) * 0.15,
    };
    if (partActive < 0.05) { sc.Impacts *= 0.2; sc.Voix *= 0.1; sc.Musique *= 0.1; sc.Ambiance *= 0.3; }
    const notesClasses = {
      Silence: 'presque aucune trame au-dessus du plancher',
      Impacts: 'crête ' + facteurCrete.toFixed(0) + ' dB au-dessus du corps, attaques isolées',
      Voix: 'modulation syllabique ' + (syllabique * 100).toFixed(0) + ' %, hauteur glissante',
      Musique: tempo.bpm ? 'pulsation ' + Math.round(tempo.bpm) + ' BPM' + (tonalite.nom ? ', tonalité lisible' : '') : 'organisation harmonique',
      Ambiance: 'planéité ' + (planActive * 100).toFixed(0) + ' %, pas de pouls stable',
    };
    const brutes = Object.entries(sc).map(([nom, v]) => ({ nom, v: Math.max(0.01, v) })), somme = brutes.reduce((s, x) => s + x.v, 0);
    const classes = brutes.map((x) => ({ nom: x.nom, confiance: Math.round((x.v / somme) * 100), note: notesClasses[x.nom] })).sort((a, b) => b.confiance - a.confiance);
    evenements.sort((a, b) => a.t - b.t);
    const courts = [];
    for (let i = 0; i < n100; i += 50) { let s = 0, c = 0; for (let k = Math.max(0, i - 150); k < Math.min(n100, i + 150); k++) { s += 10 ** (db100[k] / 10); c++; } const l = 10 * Math.log10(s / Math.max(1, c) + 1e-12); if (l > seuilActif) courts.push(l); }
    const effTotal = Math.sqrt(moyenne(Array.from(efficace, (x) => x * x)));
    const avert = [];
    if (!tempo.bpm) avert.push('Pouls trop irrégulier ou trop faible : tempo laissé indéterminé.');
    if (tempo.variable) avert.push('Tempo variable : ' + tempo.bpm + ' BPM dominant, autres régions à ' + tempo.alternatives.join(', ') + ' BPM.');
    if (!tonalite.nom) avert.push('Pas assez de notes stables : tonalité laissée indéterminée.');
    if (!hauteurGlobale.medianeHz) avert.push('Hauteur rarement nette : fondamentale globale indéterminée.');
    if (enDb(creteMax) > -0.3) avert.push('Crêtes à 0 dBFS : écrêtage possible dans la source.');
    if (N >= 8950) avert.push('Fichier long : trames spectrales espacées pour rester fluide (tempo calculé à pleine résolution).');
    if (buf.numberOfChannels < 2) avert.push('Source mono : largeur stéréo nulle par construction.');
    const c0 = classes[0];
    const resume = [
      partActive < 0.05 ? 'Le fichier se tient presque entièrement sous ' + seuilSilence.toFixed(0) + ' dB : un silence habité par un fond de ' + plancher.toFixed(0) + ' dB.' : c0.nom + ' probable (' + c0.confiance + ' %) : ' + c0.note + '.',
      tempo.bpm ? 'Pouls ' + (tempo.variable ? 'dominant' : 'estimé') + ' à ' + Math.round(tempo.bpm) + ' BPM (' + Math.round(tempo.confiance * 100) + ' %).' : 'Aucun pouls assez stable.',
      hauteurGlobale.medianeHz ? 'Fondamentale médiane ' + Math.round(hauteurGlobale.medianeHz) + ' Hz (' + hauteurGlobale.nom + '), étendue ' + hauteurGlobale.etendue.toFixed(0) + ' demi-tons.' : '',
      tonalite.nom ? 'Couleur tonale : ' + tonalite.nom + '.' : '',
      sections.length + ' section' + (sections.length > 1 ? 's' : '') + ', ' + etats.filter((e) => e.nombre && e.id).length + ' états distincts, ' + retours.length + ' retour' + (retours.length > 1 ? 's' : '') + ', ' + pauses.length + ' pause' + (pauses.length > 1 ? 's' : '') + '.',
    ].filter(Boolean).join(' ');
    if (progression) progression(1);
    return {
      duree, frequence: fe, canaux: buf.numberOfChannels,
      cadence, nbTrames: N, tempsTrames: tT, efficace, cretes, centroide, planeite, hauteur, clarte, largeur, flux, chroma, bandes, nbBandes: NB_BANDES,
      nouveaute, cadenceNouveaute: 100,
      evenements: evenements.slice(0, 500), sections, retours: retours.slice(0, 8), classes,
      tempo, carteTempo: carte, temps: Float32Array.from(tempsBattus), tonalite, hauteurGlobale, pauses,
      etats: etats.filter((e) => e.nombre > 0 || e.id === 0), suiteEtats: suite, fenetreEtats: FEN, niveauFenetres: Float32Array.from(niveauF),
      contraste,
      mesures: {
        creteDb: enDb(creteMax), efficaceDb: enDb(effTotal), facteurCreteDb: facteurCrete, dynamiqueDb: courts.length ? quantile(courts, 0.95) - quantile(courts, 0.1) : 0,
        partSilence, brillance: moyenne(centroide.filter((x, q) => actif[q])), harmonicite, largeurStereo: moyenne(largeur), cadenceAttaques, plancherDb: plancher, syllabique, glissement,
      },
      resume, avertissements: avert,
    };
  }

  // ════════════════ EN DIRECT ════════════════
  const CADENCE_HISTO = 30, LONG_HISTO = 360, NB_SPECTRE = 96, NB_BANDES_MS = 32;
  const freqSpectre = (i) => 30 * (16000 / 30) ** (i / (NB_SPECTRE - 1));
  const ECHELLE_MFCC = 1 / 18;

  function direct(ctx, options) {
    const o = options || {};
    const entree = o.entree;
    if (!entree) throw new Error('ANALYSE_SON.direct : il faut un nœud entree');
    const analyseur = (taille, lissage) => { const a = ctx.createAnalyser(); a.fftSize = taille; a.smoothingTimeConstant = lissage; a.minDecibels = -100; a.maxDecibels = -10; return a; };
    // le même graphe d'écoute que Sillage : principal, brut, gauche, droite, milieu, côté, pondéré K
    const A = { principal: analyseur(2048, 0.6), brut: analyseur(1024, 0), gauche: analyseur(2048, 0), droite: analyseur(2048, 0), milieu: analyseur(2048, 0.55), cote: analyseur(2048, 0.55), k: analyseur(2048, 0) };
    const tete = ctx.createGain(); tete.channelCount = 2; tete.channelCountMode = 'explicit';
    entree.connect(tete);
    tete.connect(A.principal); tete.connect(A.brut);
    const sep = ctx.createChannelSplitter(2); tete.connect(sep); sep.connect(A.gauche, 0); sep.connect(A.droite, 1);
    const somme = (gg, gd) => { const m = ctx.createGain(); m.channelCount = 1; m.channelCountMode = 'explicit'; const a = ctx.createGain(), b = ctx.createGain(); a.gain.value = gg; b.gain.value = gd; sep.connect(a, 0); sep.connect(b, 1); a.connect(m); b.connect(m); return m; };
    const milieu = somme(0.5, 0.5), cote = somme(0.5, -0.5);
    milieu.connect(A.milieu); cote.connect(A.cote);
    const etagere = ctx.createBiquadFilter(); etagere.type = 'highshelf'; etagere.frequency.value = 1681; etagere.gain.value = 4;
    const passeHaut = ctx.createBiquadFilter(); passeHaut.type = 'highpass'; passeHaut.frequency.value = 38; passeHaut.Q.value = 0.5;
    milieu.connect(etagere).connect(passeHaut).connect(A.k);
    const fe = ctx.sampleRate, nyquist = fe / 2;
    const freqDb = new Float32Array(1024), spectre = new Float32Array(1024), brutDb = new Float32Array(512), brutPrec = new Float32Array(512), milieuDb = new Float32Array(1024), coteDb = new Float32Array(1024);
    const ondeG = new Float32Array(2048), ondeD = new Float32Array(2048), ondeK = new Float32Array(2048), ondeMono = new Float32Array(2048), blocMfcc = new Float32Array(1024);
    const bandesMilieu = new Float32Array(NB_BANDES_MS), bandesCote = new Float32Array(NB_BANDES_MS), spectreLisse = new Float32Array(NB_SPECTRE), mfccDirect = new Float32Array(12);
    const calcHauteur = creerHauteur(2048), calcMfcc = creerMfcc(1024, fe);
    const H = { max: LONG_HISTO, nb: 0, tete: 0 };
    for (const c of ['temps', 'niveaux', 'cretesG', 'cretesD', 'graves', 'mediums', 'aigus', 'largeur', 'flux', 'centroide', 'planeite', 'hauteur', 'rugosite', 'sonie']) H[c] = new Float32Array(LONG_HISTO);
    H.spectres = new Float32Array(LONG_HISTO * NB_SPECTRE); H.chroma = new Float32Array(LONG_HISTO * 12); H.nbSpectre = NB_SPECTRE;
    let analyse = o.analyse || null, S;
    function reinitialiser() {
      S = {
        fluxRecents: [], derAttaque: -10, derCrete: -10, attaques: [], pauses: [], debutPause: -1, profPause: 0, genrePause: 'silence', maxLocaux: [], evts: [],
        momentanee: 1e-9, courte: 1e-9, plancher: -60, etats: [], trace: [], transitions: new Map(), derFenetre: -1,
        stats: { n: 0, moy: new Array(18).fill(0), m2: new Array(18).fill(0) }, entendu: 0, interp: { actif: 0, tonal: 0, plat: 0, crete: 0, glisse: 0, derHauteur: 0 },
        classes: { Voix: 0.2, Musique: 0.2, Impacts: 0.2, Ambiance: 0.2, Silence: 0.2 }, pouls: { bpm: null, periode: 0.5, confiance: 0, ref: 0, source: 'aucune' },
        derT: 0, derHisto: 0, acc: nouvelAcc(), trame: null,
      };
      H.nb = 0; H.tete = 0; spectreLisse.fill(0);
    }
    function nouvelAcc() { return { n: 0, db: 0, plat: 0, cent: 0, harm: 0, bas: 0, mfcc: new Array(12).fill(0) }; }
    reinitialiser();
    const pousser = (e) => { S.evts.push(e); if (S.evts.length > 24) S.evts.shift(); if (o.surEvenement) o.surEvenement(e); };

    // pouls tiré de l'analyse hors ligne (lecture d'un fichier analysé)
    function poulsAnalyse(t) {
      const a = analyse;
      if (!a || a.temps.length < 3) { if (a) S.pouls = { bpm: null, periode: 0.5, confiance: a.tempo.confiance, ref: 0, source: 'aucune' }; return; }
      let i = 0; while (i < a.temps.length - 1 && a.temps[i + 1] <= t) i++;
      const j = Math.min(a.temps.length - 1, Math.max(1, i + 1)), per = a.temps[j] - a.temps[j - 1], c = a.carteTempo.find((x) => t >= x.debut && t < x.fin);
      if (!(Math.abs(a.temps[i] - t) < per * 4 || (a.temps[i] <= t && a.temps[a.temps.length - 1] >= t)) || per <= 0.2 || per > 1.4) { S.pouls = { bpm: null, periode: 0.5, confiance: c ? c.confiance : 0, ref: 0, source: 'aucune' }; return; }
      S.pouls = { bpm: 60 / per, periode: per, confiance: c ? Math.max(c.confiance, a.tempo.confiance * 0.8) : a.tempo.confiance, ref: a.temps[i], source: 'analyse' };
    }
    // pouls estimé sur les attaques des dix dernières secondes (micro, clavier)
    function poulsDirect(t) {
      const l = S.attaques.filter((e) => e.t > t - 10);
      if (l.length < 6) { if (S.pouls.source === 'direct' && t - (l.length ? l[l.length - 1].t : -99) > 4) S.pouls = Object.assign({}, S.pouls, { bpm: null, confiance: 0, source: 'aucune' }); return; }
      const h = new Float32Array(151);
      for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) {
        const d = l[b].t - l[a].t; if (d > 2.6) break;
        for (const div of [1, 2, 3]) {
          const p = d / div; if (p < 0.3 || p > 1.2) continue;
          const bpm = 60 / p, w = (l[a].force + l[b].force) / div;
          for (let k = Math.max(0, Math.round(bpm - 3) - 50); k <= Math.min(150, Math.round(bpm + 3) - 50); k++) h[k] += w * Math.exp(-0.5 * ((k + 50 - bpm) / 1.5) ** 2);
        }
      }
      const prior = (k) => Math.exp(-0.5 * (Math.log2((k + 50) / 120) / 0.9) ** 2);
      let m = 0; for (let k = 1; k < 151; k++) if (h[k] * prior(k) > h[m] * prior(m)) m = k;
      const bpm = m + 50, per = 60 / bpm;
      let c = 0, s = 0, w = 0;
      for (const e of l) { const p = e.force * Math.exp(-(t - e.t) / 6), ph = (2 * Math.PI * e.t) / per; c += p * Math.cos(ph); s += p * Math.sin(ph); w += p; }
      const R = Math.sqrt(c * c + s * s) / (w || 1), dec = (((Math.atan2(s, c) / (2 * Math.PI)) * per) + per) % per;
      const tot = h.reduce((a, b) => a + b, 0) || 1, pic = (h[m] * 4) / tot;
      const conf = borne(R * 1.2 - 0.2) * borne(pic * 2.5) * borne((l.length - 4) / 6), ref = Math.floor(t / per) * per + dec;
      S.pouls = conf > 0.3 ? { bpm, periode: per, confiance: conf, ref, source: 'direct' } : { bpm: null, periode: per, confiance: conf, ref, source: 'aucune' };
    }
    function ecart(t) { if (!S.pouls.bpm) return null; const x = (t - S.pouls.ref) / S.pouls.periode; return x - Math.round(x); }
    function phase(t) { const p = S.pouls; if (!p.bpm) return null; const x = (t - p.ref) / p.periode; return x - Math.floor(x); }

    function etatDirect(id, nom, centre, t) { return { id, nom, couleur: COULEURS_ETATS[id % COULEURS_ETATS.length], nombre: 0, centre: centre.slice(), somme: new Array(18).fill(0), niveau: -60, planeite: 0, densite: 0, harmonique: 0, premier: t, visites: 1 }; }
    function fenetreEtat(t) {
      const a = S.acc; if (!a.n) return;
      const niv = a.db / a.n, silence = niv < Math.min(-48, Math.max(-62, S.plancher + 8)) + 2;
      let id = 0;
      if (silence) { if (!S.etats.length) S.etats.push(etatDirect(0, 'Silence', new Array(18).fill(0), t)); S.etats[0].nombre++; }
      else {
        const dens = S.attaques.filter((x) => x.t > t - 1.25).length / 1.25;
        const v = [...a.mfcc.map((x) => (x / a.n) * ECHELLE_MFCC * 6), niv / 6, (a.plat / a.n) * 8, a.cent / a.n, Math.sqrt(dens) * 2, (a.harm / a.n) * 3, (a.bas / a.n) * 3];
        const st = S.stats; st.n++;
        for (let k = 0; k < 18; k++) { const d = v[k] - st.moy[k]; st.moy[k] += d / st.n; st.m2[k] += d * (v[k] - st.moy[k]); }
        const z = v.map((x, k) => (x - st.moy[k]) / (st.n > 4 ? Math.sqrt(st.m2[k] / (st.n - 1)) || 1 : 3));
        let k = -1, dmin = Infinity;
        S.etats.forEach((e, i) => { if (e.id === 0) return; let s = 0; for (let d = 0; d < 18; d++) s += (z[d] - e.centre[d]) ** 2; const dd = Math.sqrt(s / 18); if (dd < dmin) { dmin = dd; k = i; } });
        if (k < 0 || (dmin > 0.95 && S.etats.length < 10)) {
          const nid = S.etats.length || 1;
          if (!S.etats.length) S.etats.push(etatDirect(0, 'Silence', new Array(18).fill(0), t));
          S.etats.push(etatDirect(nid, '', z, t)); k = S.etats.length - 1;
        }
        const e = S.etats[k]; e.nombre++;
        for (let d = 0; d < 18; d++) { e.somme[d] += z[d]; e.centre[d] = e.somme[d] / e.nombre; }
        const moyIn = (ancien, x) => (ancien * (e.nombre - 1) + x) / e.nombre;
        e.niveau = moyIn(e.niveau, niv); e.planeite = moyIn(e.planeite, a.plat / a.n); e.densite = moyIn(e.densite, dens); e.harmonique = moyIn(e.harmonique, a.harm / a.n);
        e.nom = e.densite > 1.6 ? (e.niveau > -22 ? 'Pulsé dense' : 'Pulsé léger') : e.planeite > 0.3 ? 'Grain bruité' : e.harmonique > 0.35 ? 'Tenue harmonique' : e.niveau > -22 ? 'Masse sonore' : 'Fond calme';
        id = e.id;
      }
      const der = S.trace[S.trace.length - 1];
      if (der && der.s !== id) { const cle = der.s + '>' + id; S.transitions.set(cle, (S.transitions.get(cle) || 0) + 1); const e = S.etats.find((x) => x.id === id); if (e) e.visites++; }
      S.trace.push({ t, s: id }); if (S.trace.length > 600) S.trace.shift();
      S.acc = nouvelAcc();
    }
    function interpreter(t, dt, f) {
      const I = S.interp, m = Math.exp(-dt / 10), act = f.silence ? 0 : 1;
      I.actif = I.actif * m + act * (1 - m);
      I.tonal = I.tonal * m + (act && f.clarte > 0.9 ? 1 : 0) * (1 - m);
      I.plat = I.plat * m + (act ? f.planeite : I.plat) * (1 - m);
      const cr = act ? enDb(Math.max(f.creteG, f.creteD)) - enDb(f.efficace) : I.crete;
      I.crete = I.crete * m + cr * (1 - m);
      if (f.hauteur && f.clarte > 0.9 && I.derHauteur) I.glisse = I.glisse * m + Math.min(80, Math.abs(12 * Math.log2(f.hauteur / I.derHauteur)) / Math.max(dt, 0.008)) * (1 - m);
      I.derHauteur = f.hauteur && f.clarte > 0.9 ? f.hauteur : 0;
      if (act) S.entendu += dt;
      const dens = S.attaques.filter((x) => x.t > t - 8).length / 8, courtes = S.pauses.filter((x) => x.debut > t - 15 && x.fin - x.debut < 1).length;
      const pulse = S.pouls.bpm ? S.pouls.confiance : 0, ton = I.actif > 0.05 ? I.tonal / I.actif : 0;
      const u = {
        Silence: borne((0.12 - I.actif) * 10),
        Impacts: borne((I.crete - 12) / 12) * 0.45 + borne((1.5 - dens) / 1.5) * 0.25 * (dens > 0.05 ? 1 : 0.3) + borne((0.85 - I.actif) * 1.4) * 0.3,
        Voix: borne(courtes / 6) * 0.3 + borne(ton * 1.6) * 0.25 + borne(I.glisse / 40) * 0.3 - pulse * 0.25,
        Musique: pulse * 0.6 + borne(ton * 1.5) * 0.2 * borne(1 - I.glisse / 50) + borne((0.25 - I.plat) * 3) * 0.1,
        Ambiance: borne((I.plat - 0.12) / 0.25) * 0.45 + borne(I.actif * 1.2) * 0.2 + borne((14 - I.crete) / 10) * 0.2 - ton * 0.2,
      };
      const k = 1 - Math.exp(-dt / 1.5);
      for (const c in u) S.classes[c] = S.classes[c] * (1 - k) + Math.max(0.01, u[c]) * k;
    }

    function echantillonner(t) {
      if (t == null) t = ctx.currentTime;
      const dt = borne(t - S.derT, 0.001, 0.1); S.derT = t;
      A.principal.getFloatFrequencyData(freqDb); A.brut.getFloatFrequencyData(brutDb);
      A.gauche.getFloatTimeDomainData(ondeG); A.droite.getFloatTimeDomainData(ondeD);
      A.milieu.getFloatFrequencyData(milieuDb); A.cote.getFloatFrequencyData(coteDb); A.k.getFloatTimeDomainData(ondeK);
      const n = ondeG.length;
      let eg = 0, ed = 0, cg = 0, cd = 0, x = 0, zc = 0;
      for (let i = 0; i < n; i++) {
        const g = ondeG[i], d = ondeD[i]; eg += g * g; ed += d * d; x += g * d;
        if (Math.abs(g) > cg) cg = Math.abs(g); if (Math.abs(d) > cd) cd = Math.abs(d);
        const m = (g + d) * 0.5; if (i && (m >= 0) !== (ondeMono[i - 1] >= 0)) zc++; ondeMono[i] = m;
      }
      const effG = Math.sqrt(eg / n), effD = Math.sqrt(ed / n), eff = (effG + effD) / 2, corr = x / (Math.sqrt(eg * ed) + 1e-12);
      let ek = 0; for (let i = 0; i < ondeK.length; i++) ek += ondeK[i] * ondeK[i];
      ek = (ek / ondeK.length) * 2;
      S.momentanee += (ek - S.momentanee) * (1 - Math.exp(-dt / 0.4));
      S.courte += (ek - S.courte) * (1 - Math.exp(-dt / 3));
      const sonieM = -0.691 + 10 * Math.log10(S.momentanee + 1e-12), sonieC = -0.691 + 10 * Math.log10(S.courte + 1e-12);
      const nb = freqDb.length;
      let gr = 0, me = 0, ai = 0, p = 0, pf = 0, lp = 0;
      for (let i = 0; i < nb; i++) {
        const v = borne((freqDb[i] + 92) / 86); spectre[i] = v ** 1.35;
        const pw = 10 ** (freqDb[i] / 10), f = (i / nb) * nyquist;
        if (i > 0) { p += pw; pf += f * pw; lp += Math.log(pw + 1e-14); }
        if (f < 250) gr += v; else if (f < 2200) me += v; else if (f < 14000) ai += v;
      }
      const centr = p > 1e-14 ? pf / p : 0, plat = borne(Math.exp(lp / (nb - 1)) / (p / (nb - 1) + 1e-14)), tot = gr + me + ai + 1e-6;
      const nm = milieuDb.length;
      for (let b = 0; b < NB_BANDES_MS; b++) {
        const f0 = 40 * 400 ** (b / NB_BANDES_MS), f1 = 40 * (16000 / 40) ** ((b + 1) / NB_BANDES_MS);
        const i0 = Math.max(1, Math.floor((f0 / nyquist) * nm)), i1 = Math.max(i0 + 1, Math.ceil((f1 / nyquist) * nm));
        let sm = 0, sc = 0; for (let i = i0; i < i1 && i < nm; i++) { sm += 10 ** (milieuDb[i] / 10); sc += 10 ** (coteDb[i] / 10); }
        bandesMilieu[b] = borne((10 * Math.log10(sm + 1e-14) + 95) / 80); bandesCote[b] = borne((10 * Math.log10(sc + 1e-14) + 95) / 80);
      }
      let fl = 0;
      for (let i = 2; i < brutDb.length - 1; i++) { const v = Math.log(1 + 100 * 10 ** (brutDb[i] / 20)), pr = Math.max(brutPrec[i - 1], brutPrec[i], brutPrec[i + 1]); fl += Math.max(0, v - pr); brutPrec[i] = v; }
      fl /= brutDb.length;
      const niv = enDb(eff);
      S.plancher = niv < S.plancher ? niv * 0.3 + S.plancher * 0.7 : S.plancher + dt * 0.4;
      S.plancher = borne(S.plancher, -100, -10);
      const seuilSil = Math.min(-48, Math.max(-62, S.plancher + 8)), silence = niv < seuilSil;
      S.fluxRecents.push(fl); if (S.fluxRecents.length > 24) S.fluxRecents.shift();
      const medFlux = S.fluxRecents.slice().sort((a, b) => a - b)[Math.floor(S.fluxRecents.length / 2)] || 0;
      let attaque = 0;
      if (!silence && fl > medFlux * 1.6 + 0.012 && t - S.derAttaque > 0.07 && niv > S.plancher + 9) {
        attaque = borne(fl * 8); S.derAttaque = t;
        if (S.pouls.source !== 'analyse' || !analyse) poulsDirect(t); else poulsAnalyse(t);
        S.attaques.push({ t, force: attaque, ecart: ecart(t) }); if (S.attaques.length > 120) S.attaques.shift();
        pousser({ t, genre: 'attaque', intensite: attaque, nom: attaque > 0.45 ? 'Attaque franche' : 'Attaque douce', note: niv.toFixed(0) + ' dBFS' });
      }
      if (analyse && Math.floor(t * 4) !== Math.floor((t - dt) * 4)) poulsAnalyse(t);
      if (Math.max(cg, cd) > 0.95 && t - S.derCrete > 0.3) { S.derCrete = t; pousser({ t, genre: 'crete', intensite: 1, nom: 'Crête à la limite', note: enDb(Math.max(cg, cd)).toFixed(1) + ' dBFS' }); }
      S.maxLocaux.push({ t, v: niv }); while (S.maxLocaux.length && S.maxLocaux[0].t < t - 3) S.maxLocaux.shift();
      const maxL = S.maxLocaux.reduce((m, e) => Math.max(m, e.v), -120), creux = niv < maxL - 24 && niv < seuilSil + 20, enPause = silence || creux;
      if (enPause && S.debutPause < 0) { S.debutPause = t; S.profPause = 0; S.genrePause = silence ? 'silence' : 'creux'; }
      if (enPause) { S.profPause = Math.max(S.profPause, maxL - niv); if (silence) S.genrePause = 'silence'; }
      else if (S.debutPause >= 0) {
        if (t - S.debutPause >= 0.12) {
          S.pauses.push({ debut: S.debutPause, fin: t, profondeur: borne(S.profPause / 50), genre: S.genrePause }); if (S.pauses.length > 200) S.pauses.shift();
          if (t - S.debutPause > 0.6) pousser({ t: S.debutPause, genre: 'silence', intensite: 0.2, nom: S.genrePause === 'silence' ? 'Silence' : 'Respiration', note: (t - S.debutPause).toFixed(1) + ' s' });
        }
        S.debutPause = -1;
      }
      let hz = null, cl = 0;
      if (!silence && eff > 0.003) { const [h, c] = calcHauteur(ondeMono, fe); cl = c; if (c > 0.85 && h > 50 && h < 1500) hz = h; }
      let rug = 0;
      if (!silence) {
        const env = []; let e = 0;
        for (let i = 0; i < n; i++) { e += (Math.abs(ondeMono[i]) - e) * 0.08; if (i % 24 === 0) env.push(e); }
        const m = moyenne(env); let d2 = 0; for (let i = 2; i < env.length; i++) d2 += Math.abs(env[i] - 2 * env[i - 1] + env[i - 2]);
        rug = borne((d2 / env.length / (m + 1e-6)) * 3.2);
      }
      const f = {
        efficace: eff, efficaceG: effG, efficaceD: effD, creteG: cg, creteD: cd, spectre, ondeG, ondeD,
        graves: gr / tot, mediums: me / tot, aigus: ai / tot, centroide: centr, nyquist, frequence: fe, planeite: plat,
        largeur: borne((Math.sqrt(Math.max(0, (eg + ed) / 2 - x)) / (Math.sqrt((eg + ed) / 2) + 1e-9)) * 1.4), correlation: corr, passagesZero: zc / n,
        hauteur: hz, clarte: cl, attaque, silence, bandesMilieu, bandesCote, sonieMomentanee: sonieM, sonieCourte: sonieC, rugosite: rug, mfcc: mfccDirect, temps: t,
      };
      S.trame = f;
      interpreter(t, dt, f);
      const mur = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (mur - S.derHisto >= 1000 / CADENCE_HISTO - 2) {
        S.derHisto = mur;
        const i = H.tete;
        if (!silence) { blocMfcc.set(ondeMono.subarray(n - 1024)); const m = calcMfcc(blocMfcc); for (let k = 0; k < 12; k++) mfccDirect[k] = Number.isFinite(m[k + 1]) ? m[k + 1] : 0; }
        H.temps[i] = t; H.niveaux[i] = borne(eff * 2.2); H.cretesG[i] = cg; H.cretesD[i] = cd; H.graves[i] = f.graves; H.mediums[i] = f.mediums; H.aigus[i] = f.aigus;
        H.largeur[i] = f.largeur; H.flux[i] = borne(fl * 9); H.centroide[i] = borne(centr / 12000); H.planeite[i] = plat; H.hauteur[i] = hz || 0; H.rugosite[i] = rug; H.sonie[i] = sonieM;
        let sch = 0; H.chroma.fill(0, i * 12, i * 12 + 12);
        for (let b = Math.ceil((55 * nb) / nyquist); b < Math.min(nb, (5200 * nb) / nyquist); b++) { const m = Math.round(69 + 12 * Math.log2((b * nyquist) / nb / 440)); const v = spectre[b] ** 3; H.chroma[i * 12 + (m % 12)] += v; sch += v; }
        for (let k = 0; k < 12; k++) H.chroma[i * 12 + k] /= sch + 1e-8;
        for (let b = 0; b < NB_SPECTRE; b++) {
          const f0 = freqSpectre(b - 0.5), f1 = freqSpectre(b + 0.5), i0 = Math.max(1, Math.floor((f0 / nyquist) * nb)), i1 = Math.max(i0 + 1, Math.ceil((f1 / nyquist) * nb));
          let v = 0; for (let k = i0; k < i1 && k < nb; k++) if (spectre[k] > v) v = spectre[k];
          spectreLisse[b] = spectreLisse[b] * 0.35 + v * 0.65; H.spectres[i * NB_SPECTRE + b] = spectreLisse[b];
        }
        H.tete = (H.tete + 1) % LONG_HISTO; H.nb = Math.min(LONG_HISTO, H.nb + 1);
        const a = S.acc; a.n++; a.db += niv; a.plat += plat; a.cent += Math.log2(Math.max(50, centr)); a.harm += cl > 0.9 ? 1 : 0; a.bas += f.graves;
        for (let k = 0; k < 12; k++) a.mfcc[k] += mfccDirect[k];
        const fen = Math.floor(t / 0.5);
        if (fen !== S.derFenetre) { if (S.derFenetre >= 0 && !analyse) fenetreEtat(t); else S.acc = nouvelAcc(); S.derFenetre = fen; }
      }
      return f;
    }

    return {
      echantillonner, reinitialiser,
      utiliser(a) { analyse = a || null; if (analyse) S.pouls.source = 'analyse'; },
      pouls: () => S.pouls, ecart, phase,
      trame: () => S.trame,
      classes() { const e = Object.entries(S.classes), s = e.reduce((a, [, v]) => a + v, 0) || 1; return { classes: e.map(([nom, v]) => ({ nom, confiance: Math.round((v / s) * 100) })).sort((a, b) => b.confiance - a.confiance), entendu: S.entendu, stabilite: borne(S.entendu / 8) }; },
      etats(t) {
        if (analyse && t != null) {
          const w = analyse.fenetreEtats, m = Math.min(analyse.suiteEtats.length - 1, Math.floor(t / w)), trace = [], trans = new Map();
          for (let h = 0; h <= m; h++) { trace.push({ t: h * w, s: analyse.suiteEtats[h] }); if (h > 0 && analyse.suiteEtats[h] !== analyse.suiteEtats[h - 1]) { const c = analyse.suiteEtats[h - 1] + '>' + analyse.suiteEtats[h]; trans.set(c, (trans.get(c) || 0) + 1); } }
          return { etats: analyse.etats, trace, courant: m >= 0 ? analyse.suiteEtats[Math.max(0, m)] : 0, transitions: trans, fenetre: w, source: 'analyse' };
        }
        return { etats: S.etats, trace: S.trace, courant: S.trace.length ? S.trace[S.trace.length - 1].s : 0, transitions: S.transitions, fenetre: 0.5, source: 'direct' };
      },
      evenements() { const e = S.evts.slice(); S.evts = []; return e; },
      attaques: () => S.attaques.slice(),
      pauseOuverte: () => (S.debutPause >= 0 ? { debut: S.debutPause, genre: S.genrePause, profondeur: borne(S.profPause / 50) } : null),
      historique: H,
      analyseurs: A,
      detruire() { try { entree.disconnect(tete); } catch (e) { /* déjà débranché */ } },
    };
  }

  // ───── passerelle vers la forme d'analyse de Sillage (noms anglais) ─────
  function versSillage(a) {
    const genres = { attaque: 'attack', crete: 'peak', retour: 'return', resonance: 'resonance', silence: 'silence', rupture: 'rupture', texture: 'texture' };
    return {
      duration: a.duree, sampleRate: a.frequence, channels: a.canaux, frameTime: a.tempsTrames, rmsCurve: a.efficace, peaks: a.cretes, centroidCurve: a.centroide,
      flatnessCurve: a.planeite, pitchCurve: a.hauteur, clarityCurve: a.clarte, widthCurve: a.largeur, fluxCurve: a.flux, chromaCurve: a.chroma, bandFrames: a.bandes,
      bandCount: a.nbBandes, frameCount: a.nbTrames, fps: a.cadence,
      events: a.evenements.map((e) => ({ t: e.t, kind: genres[e.genre] || e.genre, intensity: e.intensite, label: e.nom, note: e.note })),
      sections: a.sections.map((s) => ({ start: s.debut, end: s.fin, label: s.nom, character: s.caractere, confidence: s.confiance, color: s.couleur })),
      recurrences: a.retours.map((r) => ({ from: r.de, to: r.a, similarity: r.similarite, label: r.nom })),
      classes: a.classes.map((c) => ({ label: c.nom, confidence: c.confiance, note: c.note })),
      tempo: { bpm: a.tempo.bpm, confidence: a.tempo.confiance, alternatives: a.tempo.alternatives, variable: a.tempo.variable },
      tempoMap: a.carteTempo.map((c) => ({ start: c.debut, end: c.fin, bpm: c.bpm, confidence: c.confiance })),
      beats: a.temps, key: { label: a.tonalite.nom, confidence: a.tonalite.confiance, mode: a.tonalite.mode },
      pitch: { medianHz: a.hauteurGlobale.medianeHz, rangeSemitones: a.hauteurGlobale.etendue, label: a.hauteurGlobale.nom, confidence: a.hauteurGlobale.confiance },
      pauses: a.pauses.map((p) => ({ start: p.debut, end: p.fin, depth: p.profondeur, kind: p.genre === 'creux' ? 'dip' : p.genre })),
      states: a.etats.map((e) => ({ id: e.id, label: e.nom, color: e.couleur, count: e.nombre, centroid: e.centre, level: e.niveau, flatness: e.planeite, onsetRate: e.densite, harmonic: e.harmonique, firstAt: e.premier, visits: e.visites })),
      stateSeq: a.suiteEtats, stateWindow: a.fenetreEtats,
      contrast: a.contraste && { a: { start: a.contraste.a.debut, end: a.contraste.a.fin, level: a.contraste.a.niveau, description: a.contraste.a.description }, b: { start: a.contraste.b.debut, end: a.contraste.b.fin, level: a.contraste.b.niveau, description: a.contraste.b.description }, distance: a.contraste.distance, differences: a.contraste.differences },
      metrics: { peakDb: a.mesures.creteDb, rmsDb: a.mesures.efficaceDb, crestDb: a.mesures.facteurCreteDb, dynamicDb: a.mesures.dynamiqueDb, silenceRatio: a.mesures.partSilence, brightness: a.mesures.brillance, harmonicity: a.mesures.harmonicite, stereoWidth: a.mesures.largeurStereo, attackRate: a.mesures.cadenceAttaques, noiseFloorDb: a.mesures.plancherDb, syllabic: a.mesures.syllabique, glideRate: a.mesures.glissement },
      summary: a.resume, warnings: a.avertissements,
    };
  }

  const ANALYSE_SON = { analyser, direct, note, temps, versSillage, fft, creerMfcc, creerHauteur, NOTES };
  if (typeof window !== 'undefined') window.ANALYSE_SON = ANALYSE_SON;
  if (typeof module !== 'undefined' && module.exports) module.exports = ANALYSE_SON;
})();
