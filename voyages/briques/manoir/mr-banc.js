/* Le manoir · « Mesurer » : chaque vue, avec et sans chaque chose, à pleine cadence. Une minute et demie au plus. Résultat : un tableau de texte à copier. */
(function (racine) {
  'use strict';
  const MR = racine.MR, MANOIR = racine.MANOIR; let enCours = false;
  const CAS = [['tout', {}, 1], ['sans sablier', { sablier: false }, 1], ['sans flammes', { flammes: false }, 1], ['sans poussière', { poussiere: false }, 1], ['lumière fixe', { module: false }, 1], ['définition ×0,7', {}, .7]];
  const med = (l) => { if (!l.length) return NaN; const a = l.slice().sort((x, y) => x - y); return a[a.length >> 1]; }, haut = (l) => { const a = l.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * .95))] : NaN; };
  const fr = (x, n = 1) => (Number.isFinite(x) ? x.toFixed(n).replace('.', ',') : '–'), dans = (ms) => new Promise((ok) => setTimeout(ok, ms));
  /* mesure pendant ms : intervalle entre images, calcul du processeur, temps de la puce graphique (chronomètre si l'appareil l'offre, sinon attente de la fin du dessin une image sur quatre) */
  const mesurer = (ms) => new Promise((ok) => {
    const gl = MR.gl, x = MR.sait.chrono, I = [], P = [], G = [], file = []; let avant = 0, n = 0; const t0 = performance.now(), px = new Uint8Array(4);
    MANOIR.sonder((image, sable) => {
      const t = performance.now(); if (avant && n > 3) I.push(t - avant); avant = t; n++; let q = null; if (x && file.length < 6) { q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); }
      image(); if (q) { gl.endQuery(x.TIME_ELAPSED_EXT); file.push(q); } if (n > 3) P.push(performance.now() - t + sable);
      if (!x && n % 4 === 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (n > 3) G.push(performance.now() - t); avant = 0; }
      while (file.length && gl.getQueryParameter(file[0], gl.QUERY_RESULT_AVAILABLE)) { const f = file.shift(); if (!gl.getParameter(x.GPU_DISJOINT_EXT) && n > 4) G.push(gl.getQueryParameter(f, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(f); }
      if (performance.now() - t0 > ms && I.length > 2) { MANOIR.sonder(null); ok({ ips: 1000 / med(I), pire: haut(I), cpu: med(P), gpu: med(G), n }); }
    });
  });
  MR.banc = async (hote, o = {}) => {
    if (enCours) return null; enCours = true; const R = MANOIR.reglages, garde = { c: R.cadence, e: R.echelle, o: { ...MANOIR.options } }, e0 = MANOIR.etat(), debut = performance.now(), limite = o.limite || 88000;
    const b = document.createElement('div'); b.className = 'mr-banc court'; b.setAttribute('role', 'status'); b.innerHTML = '<h2>Mesure…</h2>'; hote.append(b); const titre = b.firstChild, lignes = []; R.cadence = 0; MANOIR.fixe = true; const L = [], ids = MANOIR.etat().toutes, n = ids.length * CAS.length, duree = o.duree || Math.min(3100, (limite - 2500 * ids.length) / n - 150);
    try {
      for (const id of ids) {
        if (MANOIR.etat().vue !== id && limite - (performance.now() - debut) > 2500) { await MANOIR.aller(id); for (let i = 0; i < 100 && (MANOIR.etat().occupe || MANOIR.etat().vue !== id); i++) await dans(100); }
        if (MANOIR.etat().vue !== id) { lignes.push([id, 'vue non ouverte']); continue; }
        for (const [nom, sans, q] of CAS) { const reste = limite - (performance.now() - debut); if (reste < 1200) { lignes.push([id, nom, null]); continue; } titre.textContent = `Mesure : ${id}, ${nom}`; Object.assign(MANOIR.options, garde.o, sans); MANOIR.echelle(q); await dans(120); const m = await mesurer(Math.min(duree, reste)); lignes.push([id, nom, m]); }
        Object.assign(MANOIR.options, garde.o); MANOIR.echelle(garde.e);
      }
    } finally { R.cadence = garde.c; Object.assign(MANOIR.options, garde.o); MANOIR.echelle(garde.e); MANOIR.sonder(null); MANOIR.fixe = false; enCours = false; }
    const gl = MR.gl, d = gl.getExtension('WEBGL_debug_renderer_info'), puce = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), g = (s, n) => String(s).padEnd(n), dr = (s, n) => String(s).padStart(n);
    L.push(`Manoir, hall : écran ${hote.clientWidth}×${hote.clientHeight} à ${fr(racine.devicePixelRatio || 1, 2)}, image ${e0.L}×${e0.H}, lissage ×${MR.sait.ech || 1}`, `Puce : ${puce}`, `Temps de l’image : ${MR.sait.chrono ? 'chronomètre de la puce' : 'attente de la fin du dessin'} ; durée ${Math.round((performance.now() - debut) / 1000)} s`, '', g('vue', 9) + g('réglage', 17) + dr('img/s', 7) + dr('pire ms', 9) + dr('calcul', 8) + dr('image', 8));
    for (const [v, n, m] of lignes) L.push(g(v, 9) + g(n, 17) + (m ? dr(fr(m.ips), 7) + dr(fr(m.pire, 0), 9) + dr(fr(m.cpu), 8) + dr(fr(m.gpu), 8) : dr('non mesuré', 14)));
    const texte = L.join('\n'); b.className = 'mr-banc'; b.innerHTML = '<h2>Mesures</h2><pre tabindex="0"></pre><div><button type="button">Copier</button><button type="button">Fermer</button></div>'; b.querySelector('pre').textContent = texte; const [c, f] = b.querySelectorAll('button');
    c.onclick = async () => { try { await navigator.clipboard.writeText(texte); } catch (x) { const s = getSelection(), r = document.createRange(); r.selectNodeContents(b.querySelector('pre')); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); } catch (y) { /* la sélection reste, à copier à la main */ } } c.textContent = 'Copié'; }; f.onclick = () => b.remove(); MR.dernierBanc = texte; if (e0.vue !== MANOIR.etat().vue) MANOIR.aller(e0.vue); return texte;
  };
})(typeof window !== 'undefined' ? window : globalThis);
