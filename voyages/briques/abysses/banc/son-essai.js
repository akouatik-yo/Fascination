// Banc du son (côté page) : rend l'hydrophone HORS LIGNE (OfflineAudioContext) en jouant un scénario sur le vrai code
// (sndToggle, music, SON.evenement), puis mesure : crête, échantillons écrêtés, sonie, bandes d'énergie, valeurs non numériques.
// Le son n'est jamais écouté : tout se juge sur ces mesures. Injecté par son-essai.mjs.
window.__sonEssai = async (cfg) => {
  const sr = 44100, N = Math.ceil(cfg.dur * sr);
  const off = new OfflineAudioContext(2, N, sr);
  const reprise = OfflineAudioContext.prototype.resume;
  off.resume = () => Promise.resolve();                      // sndToggle appelle resume() : sans effet hors ligne
  window.AudioContext = function () { return off; };
  broken = true;                                              // la boucle de l'application s'arrête : seul le banc pilote music()
  install(cfg.site || 0);
  AC = null; sndOn = false; sndToggle();
  master.gain.value = cfg.volume == null ? 0.5 : cfg.volume;  // pas de montée en 2 s : on mesure le régime établi
  vol = master.gain.value;
  if (cfg.sans) { const T = { bed: nappe.noeuds.eau, breath: nappe.noeuds.souffle, drone: nappe.noeuds.pression, moteur: nappe.noeuds.grondement }; for (const k of cfg.sans) if (T[k]) T[k].disconnect(); if (cfg.sans.includes('phrases')) soundLine = () => {}; }
  if (cfg.sansLit) for (const n of Object.values(nappe.noeuds)) if (n.disconnect && n !== nappe.noeuds.bruit) n.disconnect();   // les évènements seuls
  if (cfg.patch) (0, eval)(cfg.patch);   // pour les essais : code évalué dans la page (désactiver un timbre…)
  const interp = (a, t) => { if (!a || !a.length) return 0; if (t <= a[0][0]) return a[0][1]; for (let i = 1; i < a.length; i++) if (t <= a[i][0]) { const [t0, v0] = a[i - 1], [t1, v1] = a[i]; return v0 + (v1 - v0) * (t - t0) / (t1 - t0 || 1); } return a[a.length - 1][1]; };
  if (cfg.pod) pod = [{ p: relPt(-6, 1, 20) }, { p: relPt(-12, 2, 24) }];
  const evts = (cfg.events || []).map((e) => ({ t: e[0], nom: e[1], pos: e[2], fait: false }));
  const journal = [];
  for (let t = 0.2; t < cfg.dur - 0.05; t += 0.2) {
    off.suspend(t).then(() => {
      const T = off.currentTime;
      dir.depth = interp(cfg.depth, T); velocity = [interp(cfg.speed, T), 0, 0]; turn = interp(cfg.turn, T); lampEff = cfg.lamp ? interp(cfg.lamp, T) : 1;
      dir.sparkRate = cfg.sparkRate == null ? 0.12 : cfg.sparkRate;
      for (const e of evts) if (!e.fait && e.t <= T + 1e-6) { e.fait = true; journal.push([+T.toFixed(2), e.nom, typeof SON === 'undefined' ? 'sans SON' : SON.evenement(e.nom, e.pos)]); }
      music();
      reprise.call(off);
    });
  }
  const buf = await off.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  let pic = 0, ecretes = 0, nan = 0, somme = 0;
  const fenetre = Math.round(sr * (cfg.fenetre || 5)), rms = [], pfen = []; let pw = 0;
  let sf = 0, nf = 0;
  for (let i = 0; i < N; i++) {
    const a = L[i], b = R[i];
    if (!(isFinite(a) && isFinite(b))) { nan++; continue; }
    const m = Math.max(Math.abs(a), Math.abs(b)); if (m > pic) { pic = m; var tpic = i / sr; } if (m > pw) pw = m; if (m >= 0.999) ecretes++;
    sf += a * a + b * b; nf += 2; somme += a * a + b * b;
    if ((i + 1) % fenetre === 0) { rms.push(+(10 * Math.log10(sf / nf + 1e-15)).toFixed(1)); pfen.push(+(20 * Math.log10(pw + 1e-12)).toFixed(1)); pw = 0; sf = 0; nf = 0; }
  }
  // spectre moyen par bandes (FFT de 8192 points, fenêtre de Hann, pas de 4096, canal gauche)
  const n = 8192, re = new Float32Array(n), im = new Float32Array(n), puis = new Float64Array(n / 2);
  const hann = new Float32Array(n); for (let i = 0; i < n; i++) hann[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n);
  function fft(re, im) {
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) { const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr; re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  }
  let nfft = 0;
  for (let d = Math.round(sr * 3); d + n <= N; d += 4096) { for (let i = 0; i < n; i++) { re[i] = L[d + i] * hann[i]; im[i] = 0; } fft(re, im); for (let k = 0; k < n / 2; k++) puis[k] += re[k] * re[k] + im[k] * im[k]; nfft++; }
  const bornes = [20, 100, 300, 1000, 3000, 8000, 20000], bandes = [];
  const tot = puis.reduce((a, b) => a + b, 0) || 1;
  for (let b = 0; b < bornes.length - 1; b++) { let s = 0; for (let k = 0; k < n / 2; k++) { const f = k * sr / n; if (f >= bornes[b] && f < bornes[b + 1]) s += puis[k]; } bandes.push([bornes[b] + '-' + bornes[b + 1], +(10 * Math.log10(s / tot + 1e-15)).toFixed(1)]); }
  // par évènement : crête et sonie à court terme (fenêtres de 1 s) dans les 14 s qui suivent, et écart avec le lit d'eau des 2 s d'avant
  const parEvt = [];
  // « tablette » : passe-haut du second ordre à 250 Hz (les haut-parleurs d'une tablette ne rendent presque rien dessous)
  const hp = (x) => { const y = new Float32Array(x.length), a = Math.exp(-2 * Math.PI * 250 / sr); let x1 = 0, y1 = 0, z1 = 0, w1 = 0; for (let i = 0; i < x.length; i++) { const u = a * (y1 + x[i] - x1); x1 = x[i]; y1 = u; const v = a * (w1 + u - z1); z1 = u; w1 = v; y[i] = v; } return y; };
  const Lh = hp(L), Rh = hp(R);
  const rmsH = (a, b) => { let z = 0, c = 0; for (let i = Math.max(0, Math.round(a * sr)); i < Math.min(N, Math.round(b * sr)); i++) { z += Lh[i] * Lh[i] + Rh[i] * Rh[i]; c += 2; } return 10 * Math.log10(z / Math.max(1, c) + 1e-15); };
  const rmsDe = (a, b) => { let z = 0, c = 0; for (let i = Math.max(0, Math.round(a * sr)); i < Math.min(N, Math.round(b * sr)); i++) { z += L[i] * L[i] + R[i] * R[i]; c += 2; } return 10 * Math.log10(z / Math.max(1, c) + 1e-15); };
  if (cfg.mesureEvenements) for (const e of evts) {
    let pe = 0, mx = -99; for (let i = Math.round(e.t * sr); i < Math.min(N, Math.round((e.t + 14) * sr)); i++) { const m = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (m > pe) pe = m; }
    for (let a = e.t; a < e.t + 14; a += 1) mx = Math.max(mx, rmsDe(a, a + 1));
    let mh = -99; for (let a = e.t; a < e.t + 14; a += 1) mh = Math.max(mh, rmsH(a, a + 1));
    parEvt.push([e.nom, +(20 * Math.log10(pe + 1e-12)).toFixed(1), +mx.toFixed(1), +(mx - rmsDe(e.t - 2.5, e.t - 0.5)).toFixed(1), 'tablette', +mh.toFixed(1), +(mh - rmsH(e.t - 2.5, e.t - 0.5)).toFixed(1)]);
  }
  let detail = null; if (cfg.detail) { detail = []; for (let a = cfg.detail[0]; a < cfg.detail[1]; a += 0.01) { let m = 0; for (let i = Math.round(a * sr); i < Math.round((a + 0.01) * sr); i++) m = Math.max(m, Math.abs(L[i])); detail.push(+m.toFixed(3)); } }
  const lit = { tablette_dB: +rmsH(3, cfg.dur).toFixed(1) };
  // planche : spectrogramme (fréquences en échelle logarithmique de 40 Hz à 16 kHz, intensité en dB) et enveloppe, avec les évènements
  let planche = null;
  if (cfg.planche) {
    const W = 1400, H = 460, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    g.fillStyle = '#05070b'; g.fillRect(0, 0, W, H);
    const nn = 2048, hop = Math.floor(N / W), im = new Float32Array(nn), rr = new Float32Array(nn), hn = new Float32Array(nn);
    for (let i = 0; i < nn; i++) hn[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / nn);
    const fftN = (re, imv) => { const n2 = nn; for (let i = 1, j = 0; i < n2; i++) { let bit = n2 >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [imv[i], imv[j]] = [imv[j], imv[i]]; } } for (let len = 2; len <= n2; len <<= 1) { const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang); for (let i = 0; i < n2; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = imv[i + k], vr = re[i + k + len / 2] * cr - imv[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + imv[i + k + len / 2] * cr; re[i + k] = ur + vr; imv[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; imv[i + k + len / 2] = ui - vi; const t2 = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t2; } } } };
    const hs = 400;
    for (let x = 0; x < W; x++) {
      const d0 = Math.min(N - nn, x * hop); for (let i = 0; i < nn; i++) { rr[i] = (L[d0 + i] + R[d0 + i]) * 0.5 * hn[i]; im[i] = 0; } fftN(rr, im);
      for (let y = 0; y < hs; y++) {
        const f = 40 * Math.pow(400, y / hs), k = Math.round(f * nn / sr), db = 10 * Math.log10(rr[k] * rr[k] + im[k] * im[k] + 1e-12) - 20 * Math.log10(nn / 4);
        const v = Math.max(0, Math.min(1, (db + 105) / 85));
        g.fillStyle = `rgb(${Math.round(255 * Math.pow(v, 2.2))},${Math.round(210 * Math.pow(v, 1.5))},${Math.round(60 + 190 * v)})`; g.fillRect(x, hs - y, 1, 1);
      }
      let m = 0; for (let i = d0; i < d0 + hop && i < N; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i]));
      const h = Math.min(50, Math.round(50 * Math.pow(m, 0.5))); g.fillStyle = '#8fb8d8'; g.fillRect(x, H - h, 1, h);
    }
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '12px sans-serif';
    for (const [f, nom] of [[100, '100 Hz'], [250, '250 Hz (tablette)'], [1000, '1 kHz'], [4000, '4 kHz'], [16000, '16 kHz']]) { const y = hs - Math.round(hs * Math.log(f / 40) / Math.log(400)); g.fillRect(0, y, 6, 1); g.fillText(nom, 8, y + 4); }
    for (const e of evts) { const x = Math.round(e.t * sr / hop); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, 0, 1, hs); g.save(); g.translate(x + 3, 12); g.rotate(Math.PI / 2); g.fillStyle = '#fff'; g.fillText(e.nom, 0, 0); g.restore(); }
    planche = cv.toDataURL('image/png');
  }
  let sonie = null;
  try { sonie = SORTIE_AUDIO.sonie(buf); } catch (e) { /* sortie.js absent */ }
  const pics = {}; try { pics.compression = sortieSon ? sortieSon.mesures().compression : null; } catch (e) { /* rien */ }
  return { dur: cfg.dur, pic_dBFS: +(20 * Math.log10(pic + 1e-12)).toFixed(2), ecretes, nan, rms_dB_par_fenetre: rms, pic_dB_par_fenetre: pfen, t_pic: +(tpic || 0).toFixed(3), rms_global_dB: +(10 * Math.log10(somme / (2 * N) + 1e-15)).toFixed(1), sonie_LUFS: sonie == null ? null : +sonie.toFixed(1), bandes, journal, detail, planche, parEvt, lit, etat: typeof SON === 'undefined' ? null : SON.etat(), ...pics, voix_fin: typeof voixActives === 'number' ? voixActives : null };
};
