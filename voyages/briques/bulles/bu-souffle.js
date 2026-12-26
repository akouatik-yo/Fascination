/* La peau du ciel · souffler vraiment. BU.souffle.basculer() ouvre ou coupe le micro (la carte d'autorisation n'apparaît qu'à ce moment-là,
   brique autorisations). Rien n'est enregistré ni envoyé : on regarde vingt millièmes de seconde, on en tire un nombre, on les oublie.
   Un souffle = un bruit grave, sans hauteur, qui DURE. La parole a une hauteur, un claquement ne dure pas : ni l'une ni l'autre ne souffle.
   doux → la poche à l'anneau gonfle (une grosse bulle) ; fort → une rafale. Ailleurs qu'au lieu « bulle », le micro se coupe. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const N = 2048;

  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let l = 2; l <= n; l <<= 1) {
      const a = -6.283185307 / l, wr = Math.cos(a), wi = Math.sin(a);
      for (let i = 0; i < n; i += l) { let cr = 1, ci = 0; for (let k = 0; k < l / 2; k++) { const p = i + k, q = p + l / 2, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; const c = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = c; } }
    }
  }

  /* le détecteur, sans micro : voir(x, fe, dt) → { souffle, force 0..1, rms, grave, plat, clarte, crete } (essais Node) */
  function detecteur() {
    const re = new Float64Array(N), im = new Float64Array(N);
    let plancher = 0.008, tenu = 0, voix = 0, force = 0, trou = 0;
    return function voir(x, fe, dt) {
      let s = 0, max = 0; for (let i = 0; i < N; i++) { const v = x[i] || 0; s += v * v; if (Math.abs(v) > max) max = Math.abs(v); re[i] = v * (0.5 - 0.5 * Math.cos(6.283185307 * i / (N - 1))); im[i] = 0; }
      const rms = Math.sqrt(s / N), crete = max / Math.max(rms, 1e-6);
      fft(re, im);
      const hz = fe / N, P = (k) => re[k] * re[k] + im[k] * im[k];
      let bas = 0, tout = 1e-12; for (let k = Math.ceil(30 / hz); k < 6000 / hz; k++) { const p = P(k); tout += p; if (k * hz < 1000) bas += p; }
      const grave = bas / tout;
      /* platitude entre 80 et 1200 Hz : des harmoniques la font tomber */
      let lg = 0, ar = 0, n = 0; for (let k = Math.ceil(80 / hz); k < 1200 / hz; k++) { const p = P(k) + 1e-12; lg += Math.log(p); ar += p; n++; }
      const plat = Math.exp(lg / n) / (ar / n);
      /* clarté de hauteur (McLeod) : le plus haut pic de la ressemblance à soi-même, après le premier passage par zéro */
      let clarte = 0;
      if (rms > 0.006) {
        const pas = Math.max(1, Math.round(fe / 12000)), M = Math.floor(N / pas), a = new Float32Array(M); for (let i = 0; i < M; i++) { let v = 0; for (let j = 0; j < pas; j++) v += x[i * pas + j]; a[i] = v / pas; }
        const f2 = fe / pas, tMax = Math.min(M >> 1, Math.round(f2 / 70)); let passe = false;
        for (let t = 1; t <= tMax; t++) { let c = 0, m = 1e-12; for (let i = 0; i + t < M; i++) { c += a[i] * a[i + t]; m += a[i] * a[i] + a[i + t] * a[i + t]; } const r = 2 * c / m; if (r < 0) passe = true; else if (passe && t >= f2 / 800 && r > clarte) clarte = r; }
      }
      const air = rms > Math.max(0.017, plancher * 2.8) && grave > 0.55 && clarte < 0.6 && plat > 0.1 && crete < 7;
      if (!air) plancher += (Math.min(rms, 0.05) - plancher) * Math.min(1, dt * (rms < plancher ? 4 : 0.3));
      if (clarte > 0.68 && rms > 0.015) voix = 0.45; else voix = Math.max(0, voix - dt);      /* quelqu'un parle : on attend qu'il ait fini */
      if (air && voix <= 0) { tenu += dt; trou = 0; } else { trou += dt; if (trou > 0.09 || voix > 0) tenu = 0; }
      const souffle = tenu >= 0.2;
      const brut = souffle ? borne((20 * Math.log10(rms + 1e-9) + 32) / 24, 0.05, 1) : 0;
      force += (brut - force) * Math.min(1, dt * (brut > force ? 12 : 8));
      return { souffle: souffle && force > 0.03, force, rms, grave, plat, clarte, crete };
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { detecteur, N };
  if (!racine.document) return;

  let monContexte = null, flux = null, source = null, analyseur = null, horloge = 0, occupe = false, voir = null, avant = 0, gonfle = false, rafale = 0, temps = new Float32Array(N), fe = 48000;
  const ici = () => (BU.coquille ? BU.coquille.id : null);

  function relacher() { const B = BU.bulles; if (gonfle && B) B.souffler(false); gonfle = false; }
  function arreter() {
    clearInterval(horloge); horloge = 0; relacher();
    if (source) { try { source.disconnect(); } catch (e) { /* déjà fait */ } }
    if (flux) flux.getTracks().forEach((p) => p.stop());
    flux = source = analyseur = null; S.force = 0;
  }
  function tour() {
    if (!analyseur) return;
    if (BU.coquille && ici() !== 'bulle') return arreter();
    const t = performance.now(), dt = Math.min(0.1, (t - avant) / 1000); avant = t;
    analyseur.getFloatTimeDomainData(temps);
    const r = voir(temps, fe, dt); S.force = r.souffle ? r.force : 0;
    if (!r.souffle) return relacher();
    agir(r.force, dt);
  }
  function agir(force, dt) {
    BU.dire('souffle', { force, micro: true });      /* micro : le son ne rejoue pas ce qu'il entend */
    const B = BU.bulles; if (!B || (BU.coquille && ici() !== 'bulle')) return;
    if (force < 0.62) { if (!gonfle) { gonfle = true; B.souffler(true); } return; }
    if (gonfle) { B.poche.V = 0; B.souffler(false); gonfle = false; }
    rafale -= dt; if (rafale > 0) return; rafale = 0.22;
    const h = () => Math.random() - 0.5, p = [h() * 6, 2.5 + h() * 3, 3], d = [h() * 0.7, 0.35 + h() * 0.3, -0.75];
    B.rafale(p, d, 2 + Math.round(force * 3)); B.brise(p, d.map((v) => v * 30 * force));
  }

  async function ouvrir() {
    if (flux || occupe) return !!flux; occupe = true;
    try {
      const contraintes = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false };
      /* le son peut être coupé : l'écoute a alors son propre contexte */
      const AC = racine.AudioContext || racine.webkitAudioContext, c = (BU.sons && BU.sons.contexte && BU.sons.contexte()) || monContexte || (AC && (monContexte = new AC())); if (!c) return false;
      let f = null;
      if (racine.AUTORISATIONS) {
        const r = await racine.AUTORISATIONS.ouvrir({ quoi: 'micro', module: 'bulles', encore: true, contraintes, titre: 'Le micro',
          raison: 'Pour que ton souffle fasse naître des bulles, la tablette doit l’entendre.', sans: 'Sans micro, tu souffles du bout du doigt.', surCoupure: () => arreter() });
        f = r.flux;
      } else if (navigator.mediaDevices) f = await navigator.mediaDevices.getUserMedia(contraintes).catch(() => null);
      if (!f) return false;
      if (BU.coquille && ici() !== 'bulle') { f.getTracks().forEach((p) => p.stop()); return false; }
      if (c.state === 'suspended') c.resume().catch(() => {});
      flux = f; source = c.createMediaStreamSource(f); analyseur = c.createAnalyser(); analyseur.fftSize = N; source.connect(analyseur);      /* jamais vers la sortie */
      fe = c.sampleRate; voir = detecteur(); avant = performance.now(); horloge = setInterval(tour, 33);
      return true;
    } catch (e) { console.warn(e); arreter(); return false; } finally { occupe = false; }
  }

  const S = BU.souffle = {
    force: 0, detecteur, agir,
    get actif() { return !!flux; },
    basculer() { if (flux) { arreter(); return Promise.resolve(false); } return ouvrir(); },
    arreter
  };
  if (racine.addEventListener) racine.addEventListener('pagehide', arreter);
})(typeof window !== 'undefined' ? window : globalThis);
