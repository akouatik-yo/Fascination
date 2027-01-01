/* Le manoir · « Mesurer » : une minute au plus, un tableau de texte à copier.
   1. Par image : on attend que la puce ait FINI chaque image avant de commencer la suivante ; durée moyenne et pire. Une seule chose retirée à la fois.
   2. Cadence réelle : la boucle ordinaire, sans rien attendre, tête au repos puis regard en mouvement ; images montrées par seconde et plus long trou.
   Si la page contient aussi l'ancien dessin (mr-ancien.js), il est mesuré au même endroit, de la même façon. */
(function (racine) {
  'use strict';
  const MR = racine.MR, MANOIR = racine.MANOIR, BASE = 2; let enCours = false;
  /* [nom, options retirées, palier, regard en mouvement] */
  const PRINCIPAL = [['complet, repos', {}, BASE, 0], ['complet, regard bouge', {}, BASE, 1]], ANCIEN = [['ANCIEN, repos', { ancien: true }, BASE, 0]];
  const DETAIL = [['sans sablier', { sablier: false }, BASE], ['sans verre', { verre: false }, BASE], ['sans sable', { sable: false }, BASE], ['sans monture', { monture: false }, BASE], ['sans recomposition', { recomposition: false }, BASE], ['sans halo', { halo: false }, BASE], ['sans flammes ni grains', { flammes: false, poussiere: false, grains: false }, BASE], ['décor refait à chaque fois', { reserve: false }, BASE], ['sablier en 1 tranche', {}, 1], ['sablier fin (0,8)', {}, 0], ['sablier petit (0,47)', {}, 4]];
  const ANCIEN_DETAIL = [['ANCIEN, sans sablier', { ancien: true, sablier: false }, BASE], ['ANCIEN, lissage ×1', { ancien: true }, BASE, 0, 1]];
  const fr = (x, n = 1) => (Number.isFinite(x) ? x.toFixed(n).replace('.', ',') : '–'), dans = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const bouger = (t) => { MANOIR.regarder(20 * Math.sin(t * 1.1), 4 + 7 * Math.sin(t * .7)); MANOIR.viserTout(); };
  /* durée de chaque image finie ; les premières, qui remplissent les mémoires, ne comptent pas */
  const parImage = (ms, bouge) => new Promise((ok) => {
    const gl = MR.gl, D = [], P = [], px = new Uint8Array(4); let n = 0; const t0 = performance.now();
    MANOIR.sonder((image, sable) => { if (bouge) bouger(n * .034); const t = performance.now(); image(); const c = performance.now(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const f = performance.now(); if (++n > 2) { D.push(f - t + sable); P.push(c - t + sable); }
      if (f - t0 > ms && D.length >= 4 && !(D.length & 1)) { MANOIR.sonder(null); const s = (l) => l.reduce((a, b) => a + b, 0) / l.length; ok({ moy: s(D), pire: Math.max(...D), calcul: s(P) }); } });
  });
  /* la boucle telle que la personne la voit, à trente images par seconde au plus */
  const cadence = (ms, bouge) => new Promise((ok) => {
    let t0 = 0, avant = 0, n = 0, trou = 0; const debut = performance.now(); MANOIR.reglages.cadence = 30;
    MANOIR.sonder((image) => { const t = performance.now(); if (bouge) bouger((t - debut) / 1000); image(); MR.gl.flush(); if (t - debut < 500) return; if (!t0) { t0 = avant = t; return; } n++; trou = Math.max(trou, t - avant); avant = t; if (t - t0 > ms) { MANOIR.sonder(null); MANOIR.reglages.cadence = 0; ok({ ips: n / (t - t0) * 1000, trou }); } });
  });
  MR.banc = async (hote, o = {}) => {
    if (enCours) return null; enCours = true; const R = MANOIR.reglages, e0 = MANOIR.etat(), garde = { c: R.cadence, o: { ...MANOIR.options }, n: e0.palier }, debut = performance.now(), limite = o.limite || 58000, reste = () => limite - (performance.now() - debut), A = MR.Ancien || null, duree = o.duree || 650;
    const b = document.createElement('div'); b.className = 'mr-banc court'; b.setAttribute('role', 'status'); b.innerHTML = '<h2>Mesure…</h2>'; hote.append(b); const titre = b.firstChild, lignes = [], vraies = []; R.cadence = 0; MANOIR.fixe = true;
    const regler = async (sans, q, lisse) => { Object.assign(MANOIR.options, { ancien: false }, garde.o, sans); if (MANOIR.etat().palier !== q) MANOIR.palier(q); if (A) { A.lisse = lisse || 4; if (!sans.ancien) A.jeter(); } MANOIR.regarder(e0.az, e0.el); MANOIR.viserTout(); await dans(60); };
    const serie = async (id, L) => { for (const [nom, sans, q, bouge, lisse] of L) { if (reste() < 900) { lignes.push([id, nom, null]); continue; } titre.textContent = `Mesure : ${id}, ${nom}`; await regler(sans, q, lisse); lignes.push([id, nom, await parImage(duree, bouge)]); } };
    try {
      const ouvrir = async (id) => { if (MANOIR.etat().vue !== id && reste() > 2500) { titre.textContent = `On va : ${id}`; await regler({}, BASE); await MANOIR.aller(id); for (let i = 0; i < 120 && (MANOIR.etat().occupe || MANOIR.etat().vue !== id); i++) await dans(50); } return MANOIR.etat().vue === id; }, toutes = MANOIR.etat().toutes;
      /* d'abord l'essentiel partout, puis le détail, tant qu'il reste du temps */
      for (const id of toutes) {
        if (!(await ouvrir(id))) { lignes.push([id, 'vue non ouverte', null]); continue; }
        await serie(id, PRINCIPAL); if (A) { titre.textContent = `Mesure : ${id}, ancien dessin en préparation`; await A.preparer([MANOIR.interne().vue]); await serie(id, ANCIEN); }
        for (const [nom, sans, bouge] of [['au repos', {}, 0], ['regard en mouvement', {}, 1], ...(A ? [['ANCIEN, en mouvement', { ancien: true }, 1]] : [])]) { if (reste() < 2200) { vraies.push([id, nom, null]); continue; } titre.textContent = `Cadence : ${id}, ${nom}`; await regler(sans, BASE); vraies.push([id, nom, await cadence(1300, bouge)]); }
      }
      const fin = toutes[toutes.length - 1]; for (const id of fin === toutes[0] ? [fin] : [fin, toutes[0]]) { if (reste() < 4000 || !(await ouvrir(id))) { lignes.push([id, 'détail', null]); continue; } await serie(id, DETAIL); if (A) await serie(id, ANCIEN_DETAIL); }
    } finally { R.cadence = garde.c; Object.assign(MANOIR.options, { ancien: false }, garde.o); MANOIR.palier(garde.n); MANOIR.sonder(null); MANOIR.fixe = false; if (A) { A.lisse = 4; A.jeter(); } enCours = false; }
    const gl = MR.gl, d = gl.getExtension('WEBGL_debug_renderer_info'), puce = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), g = (s, n) => String(s).padEnd(n), dr = (s, n) => String(s).padStart(n), L = [];
    L.push(`Manoir, hall · version ${racine.MR_VERSION || 'non construite'}`, `Écran ${hote.clientWidth}×${hote.clientHeight} à ${fr(racine.devicePixelRatio || 1, 2)}, image ${e0.L}×${e0.H}, sablier ×0,67 en 2 tranches · ${puce} · ${Math.round((performance.now() - debut) / 1000)} s`, '', 'CADENCE RÉELLE (30 au plus)', g('vue', 9) + g('', 27) + dr('img/s', 7) + dr('trou ms', 9));
    for (const [v, n, m] of vraies) L.push(g(v, 9) + g(n, 27) + (m ? dr(fr(m.ips), 7) + dr(fr(m.trou, 0), 9) : dr('non mesuré', 16)));
    L.push('', 'DURÉE D’UNE IMAGE FINIE (ms ; but : 33, 40 au plus)', g('vue', 9) + g('réglage', 27) + dr('moyenne', 8) + dr('pire', 7) + dr('calcul', 8)); for (const [v, n, m] of lignes) L.push(g(v, 9) + g(n, 27) + (m ? dr(fr(m.moy), 8) + dr(fr(m.pire, 0), 7) + dr(fr(m.calcul), 8) : dr('non mesuré', 15)));
    const texte = L.join('\n'); b.className = 'mr-banc'; b.innerHTML = '<h2>Mesures</h2><pre tabindex="0"></pre><div><button type="button">Copier</button><button type="button">Fermer</button></div>'; b.querySelector('pre').textContent = texte; const [c, f] = b.querySelectorAll('button');
    c.onclick = async () => { try { await navigator.clipboard.writeText(texte); } catch (x) { const s = getSelection(), r = document.createRange(); r.selectNodeContents(b.querySelector('pre')); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); } catch (y) { /* la sélection reste, à copier à la main */ } } c.textContent = 'Copié'; }; f.onclick = () => b.remove(); MR.dernierBanc = texte; if (e0.vue !== MANOIR.etat().vue) MANOIR.aller(e0.vue); return texte;
  };
})(typeof window !== 'undefined' ? window : globalThis);
