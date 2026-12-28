/* Le phare — le banc : bouton « Mesurer » de la page autonome. Absent d'index.html, donc de l'application.
   Joue deux vues de mer et la lanterne avec des passes coupées une à une, puis le film au palier libre ; un seul tableau, à capturer. Environ deux minutes. */
'use strict';
if (typeof document !== 'undefined') (function () {
  const M = PH.mer, L = PH.lumiere, B = PH.bateau, REPOS = window.BANC_REPOS || 350, DUREE = window.BANC_DUREE || 2000, FILM = window.BANC_FILM || 16000;
  const st = document.createElement('style'); st.textContent = '#phb{position:fixed;left:8px;bottom:8px;z-index:26;min-height:40px;padding:0 14px;border-radius:20px;border:1px solid #a07e4699;background:#0e0b09b0;color:#e9d8ad;font:13px Georgia,serif;opacity:.75}body.ph-film #phb.repos{display:none}#pht{position:fixed;inset:0;z-index:60;background:#0b0a09f5;color:#f3e4c0;font:12.5px/1.36 monospace;padding:8px 14px;overflow:auto;white-space:pre}#pht[hidden]{display:none}'; document.head.append(st);
  const b = document.createElement('button'); b.id = 'phb'; b.className = 'repos'; b.textContent = 'Mesurer (2 min)'; const t = document.createElement('div'); t.id = 'pht'; t.hidden = true; document.body.append(b, t);
  const dodo = (ms) => new Promise((r) => setTimeout(r, ms)), med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
  const longues = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) longues.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { /* non mesuré */ }
  PH.ecouter('pas', () => { const h = PH.vue !== 'mer' && !b.disabled; if (b.hidden !== h) b.hidden = h; });
  let pret = 0; PH.ecouter('pret', () => { pret = performance.now(); });
  let ext = null, file = [], carte = [], js = [], suit = false, attend = false; const v0 = PH.peindre;
  PH.peindre = () => { if (!suit) return v0(); const gl = PH.gl, d = performance.now(); let q = null; if (ext && file.length < 6) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); } v0(); if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); file.push(q); } js.push(performance.now() - d);
    /* sans chronomètre de carte : le temps entre l'envoi et la fin du travail, au plus près de 4 ms */
    if (!ext && !attend) { attend = true; const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); const lire = () => { if (gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - d < 1500) return setTimeout(lire, 1); gl.deleteSync(s); attend = false; carte.push(performance.now() - d); }; setTimeout(lire, 1); }
    while (file.length && gl.getQueryParameter(file[0], gl.QUERY_RESULT_AVAILABLE)) { const a = file.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) carte.push(gl.getQueryParameter(a, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(a); } };
  const compter = (ms, tours) => new Promise((ok) => { let t0 = 0, av = 0, n = 0; const d = []; js = []; carte = []; suit = true; const f = (x) => { if (!t0) t0 = x; else { n++; d.push(x - av); } av = x; if (tours) tours(); if (x - t0 < ms || n < 3) requestAnimationFrame(f); else { suit = false; d.sort((p, q) => p - q); ok({ ms: (x - t0) / n, haut: d[Math.floor(d.length * 0.95)], js: med(js), carte: med(carte) }); } }; requestAnimationFrame(f); });
  const P = PH.PALIERS, N = P.normal;
  const MER = [['entier (définition 1)', P.plein], ['beau (0,85)', P.beau], ['normal (0,7)', N], ['sobre (0,6)', P.sobre], ['léger (0,5)', P.leger], ['normal, sans lissage au fil', N, { fil: 1 }], ['normal, reflet à chaque image', N, { tout: 1 }], ['normal, sans faisceau', N, { faisceau: 1 }], ['normal, sans reflet', N, { reflet: 1 }],
    ['normal, sans gouttes', N, { gouttes: 1 }], ['normal, sans mer', N, { mer: 1 }], ['normal, sans profondeur d’abord', N, { avant: 1 }], ['normal, matières lues droit', { ...N, aniso: 1 }], ['normal, à la fin', N]];
  const LAN = [['au repos, normal', N], ['sculpture qui tourne, entier', P.plein, 1], ['sculpture qui tourne, normal', N, 1], ['sculpture qui tourne, léger', P.leger, 1]];
  const vues = [['mer et phare', () => { const c = M.cam; c.az = 1.2; c.el = 0.3; c.dist = 23.5; c.cible = [-0.6, 2.9, 1]; c.champ = 0.64; }], ['jetée', () => { const c = M.cam; c.az = 0.7; c.el = 0.24; c.dist = 6; c.cible = PH.ile.versMonde([0, 1, -2.6]); c.champ = 0.52; }]];
  const aller = async (nom) => { const a = performance.now(); while (PH.passage && performance.now() - a < 20000) await dodo(50); if (PH.vue !== nom) PH.aller(nom); while ((PH.passage || PH.vue !== nom) && performance.now() - a < 40000) await dodo(50); };
  /* l'étape en cours au début d'un arrêt, et celles qu'il a traversées */
  const etapesDe = (a, z) => { const E = PH.etapes; let i = -1; while (i + 1 < E.length && E[i + 1][0] <= a + 1) i++; const l = [i < 0 ? 'avant la préparation' : E[i][1]]; for (let k = i + 1; k < E.length && E[k][0] < z; k++) if (E[k][1] !== l[l.length - 1]) l.push(E[k][1]); return 'pendant ' + (l.length > 4 ? l.slice(0, 2).concat('…', l.slice(-2)) : l).join(' puis '); };
  async function mesurer() {
    b.disabled = true; b.className = ''; ext = PH.gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (PH.film.actif) PH.film.quitter(); PH.final.fin(); if (PH.guide.actif) PH.guide.arreter(); const paliers0 = PH.palier + ' ' + Math.round(PH.finesse * 100) + ' %';
    const R = MER.map(() => []), RL = []; let film = null; const c = M.cam, av = { az: c.az, el: c.el, dist: c.dist, cible: c.cible, champ: c.champ };
    try {
      await aller('mer'); PH.fixe = true; let k = 0; const total = MER.length * 2 + LAN.length + 1;
      for (const [nom, poser] of vues) { poser(); c.libre = false; for (let i = 0; i < MER.length; i++) { b.textContent = nom + ' ' + ++k + '/' + total; PH.banc = MER[i][2] || null; PH.regler(MER[i][1]); PH.phare.azimut = 1.1; await dodo(REPOS); R[i].push(await compter(DUREE)); } }
      PH.banc = null; Object.assign(c, av, { libre: true }); await aller('lanterne'); const e = PH.vues.lanterne.etat, y0 = e.yaw;
      for (const [nom, r, tourne] of LAN) { b.textContent = nom + ' ' + ++k + '/' + total; PH.regler(r); await dodo(REPOS); RL.push(await compter(DUREE, tourne ? () => { e.yaw += 0.02; e.sale = true; } : null)); }
      e.yaw = y0; e.sale = true; await aller('mer'); PH.fixe = false; PH.regler(); b.textContent = 'le film, palier libre'; PH.film.lancer(27); await dodo(1500); film = await compter(FILM); film.palier = PH.palier + ' ' + Math.round(PH.finesse * 100) + ' %'; PH.film.quitter(); PH.film.suspendu = false;
    } catch (err) { console.error(err); } finally { PH.banc = null; PH.fixe = false; PH.regler(); }
    const p = (x, n) => String(x).padStart(n), n1 = (x) => (x === x && x !== undefined ? x.toFixed(x < 100 ? 1 : 0) : '-'), ligne = (nom, l) => nom.padEnd(36) + l.map((m) => p(m ? n1(m.ms) + ' ' : '-', 9) + p(m ? '(' + n1(m.carte) + ')' : '', 9) + p(m ? n1(m.haut) : '', 8) + ' ').join('') + '\n';
    let o = 'Le phare, banc 2 — ' + new Date().toLocaleString('fr-FR') + ' · ' + PH.l + ' × ' + PH.h + (ext ? '' : ' · carte estimée') + ' · palier au départ : ' + paliers0 + '\n';
    o += 'ms par image, (carte seule), 95 %'.padEnd(36) + vues.map((v) => v[0].padStart(17).padEnd(27)).join('') + '\n'; MER.forEach((m, i) => { o += ligne(m[0], R[i]); });
    o += '\nlanterne\n'; LAN.forEach((m, i) => { o += ligne(m[0], [RL[i]]); }); o += '\n' + ligne('film, palier libre' + (film ? ' : ' + film.palier : ''), [film]);
    const avantPret = longues.filter((l) => l[0] < pret), long = avantPret.reduce((a, l) => (l[1] > a[1] ? l : a), [0, 0]), pire = Math.round(long[1]), apres = Math.round(Math.max(0, ...longues.filter((l) => l[0] >= pret && l[0] < pret + 8000).map((l) => l[1])));
    o += 'calcul (ms, sans la carte) : mer ' + n1(R[2][0] && R[2][0].js) + ' · jetée ' + n1(R[2][1] && R[2][1].js) + ' · lanterne ' + n1(RL[0] && RL[0].js) + '     ouverture : prête en ' + (pret / 1000).toFixed(1) + ' s, plus long arrêt ' + pire + ' ms, puis ' + apres + ' ms\n';
    if (pire) o += 'plus long arrêt : à ' + (long[0] / 1000).toFixed(1) + ' s, ' + etapesDe(long[0], long[0] + long[1]) + '\n';
    let g = ''; try { const e = PH.gl.getExtension('WEBGL_debug_renderer_info'); g = PH.gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : PH.gl.RENDERER); } catch (e) { /* tu */ }
    o += g + '\nFais une capture de cet écran, puis touche-le pour revenir.'; t.textContent = o; t.hidden = false; b.textContent = 'Mesurer (2 min)'; b.className = 'repos'; b.disabled = false; try { localStorage.setItem('phare-banc2', o); } catch (e) { /* plein */ }
  }
  b.onclick = mesurer; t.onclick = () => { t.hidden = true; }; PH.mesure = { mesurer };
})();
