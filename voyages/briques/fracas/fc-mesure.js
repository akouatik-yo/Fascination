/* Fracas · « Mesurer » (page autonome seulement) : un casse-tête, un Armageddon au repos puis en pleine destruction, avec une dizaine
   de réglages coupés un à un, deux secondes chacun ; un seul tableau, lisible sur une capture : millisecondes par image, puis le temps
   du processeur découpé en physique, mise à jour (pièces, effets, machine) et dessin (appels à la carte), et le temps de la carte
   graphique quand la tablette sait le dire. Dernière ligne : ce que le réglage automatique choisit tout seul en une dizaine de secondes. */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  if (typeof document === 'undefined' || !FC.jeu || !FC.ui) return;
  const J = FC.jeu, { el, bouton } = FC.ui;
  const dormir0 = (ms) => new Promise((f) => setTimeout(f, ms));
  const mediane = (l) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1] : null);
  const REGLAGES = [
    ['comme en jeu', {}], ['définition 1,00', { k: 1 }], ['définition 0,87', { k: 0.87 }], ['définition 0,76', { k: 0.76 }], ['définition 0,60', { k: 0.6 }],
    ['0,76, bords ×4 (avant)', { k: 0.76, ech: 4 }], ['sans ombres', { sansOmbre: true }], ['sans lissage', { sansLissage: true }],
    ['tout réuni, 0,60', { k: 0.6, sansOmbre: true, sansLissage: true, ech: 0 }], ['plancher (0,20)', { k: 0.2, ech: 0 }],
  ];
  let enCours = false, bt = null, physique = 0, trace = 0;
  function compter0(duree) {
    const s = J.s, gl = s.rendu.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), dess = s.dessiner, R = s.rendu, rend = R.render, carte = [], phy = [], maj = [], des = [], images = [], attente = [];
    R.render = function () { const t = performance.now(); try { return rend.apply(R, arguments); } finally { trace += performance.now() - t; } };
    let pas = null;
    const lire = () => { while (attente.length && gl.getQueryParameter(attente[0], gl.QUERY_RESULT_AVAILABLE)) { const q = attente.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) carte.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } };
    s.dessiner = function (a, dt) {
      if (J.m && J.m !== pas) { pas = J.m; const p = J.m.pas; if (!p.mesure) { J.m.pas = function () { const t = performance.now(); try { return p.apply(this, arguments); } finally { physique += performance.now() - t; } }; J.m.pas.mesure = true; } }
      let q = null; if (ext && attente.length < 6) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); }
      const t = performance.now(); trace = 0; try { dess.call(s, a, dt); } finally { des.push(trace); maj.push(performance.now() - t - trace); phy.push(physique); physique = 0; if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); attente.push(q); } if (ext) lire(); }
    };
    return new Promise((fini) => {
      let t0 = 0, av = 0;
      const tic = (t) => {
        if (!t0) { t0 = av = t; requestAnimationFrame(tic); return; }
        images.push(t - av); av = t;
        if (t - t0 < duree || images.length < 4) requestAnimationFrame(tic);
        else { s.dessiner = dess; R.render = rend; for (const q of attente) gl.deleteQuery(q); const moy = (t - t0) / images.length; fini({ ms: moy, pire: Math.max(...images), carte: mediane(carte), phy: mediane(phy), maj: mediane(maj), des: mediane(des) }); }
      };
      requestAnimationFrame(tic);
    });
  }
  function regler(r) { const s = J.s; s.essai = r; FC.U.uOmbOn.value = r.sansOmbre ? 0 : 1; s._neuf = true; }
  async function mesurer(q) {
    const v = typeof q === 'number' ? q : 1, dormir = (ms) => dormir0(ms * v), compter = (d) => compter0(d * v); /* q : pour les essais, tout plus court */
    if (enCours) return; enCours = true; bt.disabled = true; bt.hidden = false;
    const s = J.s, avant = J.niveau, avantIndex = J.index, N = FC.niveaux || [];
    const palier = s.palier(), scenes = [
      ['Casse-tête', N.find((n) => n.id === 'aquarium') || N.find((n) => !n.mode), false],
      ['Armageddon repos', N.find((n) => n.id === 'ar-piece-montee') || N.find((n) => n.mode === 'armageddon'), false],
      ['Armageddon destruction', N.find((n) => n.id === 'ar-piece-montee') || N.find((n) => n.mode === 'armageddon'), true],
    ];
    const ouvrir = async (n) => { const i = N.indexOf(n); await J.charger(i >= 0 ? i : n); if (FC.chapitresEcran) FC.chapitresEcran.fermer(); };
    const res = REGLAGES.map(() => []), fin = performance.now() + 130000; let toile = '';
    const juge = s.juge; s.juge = null;   // le palier ne bouge pas pendant la mesure
    try {
      for (let c = 0; c < scenes.length; c++) {
        const [, n, feu] = scenes[c]; if (!n) continue;
        if (!feu) { regler({}); await ouvrir(n); await dormir(1500); }
        for (let i = 0; i < REGLAGES.length && performance.now() < fin; i++) {
          bt.textContent = 'Mesure ' + (c * REGLAGES.length + i + 1) + ' / ' + scenes.length * REGLAGES.length + '… ne touche à rien';
          regler(REGLAGES[i][1]);
          if (feu) { await ouvrir(n); J.choisirMunition(J.armesDuNiveau()[0]); J.M.gachette = true; }
          await dormir(feu ? 700 : 350);
          const bal = feu ? setInterval(() => { J.M.valeurs.inclinaison = 2 + 12 * Math.abs(Math.sin(performance.now() / 900)); }, 100) : 0;
          res[i][c] = await compter(2000);
          if (feu) { clearInterval(bal); J.M.gachette = false; }
          if (!i) toile = s.toile.join(' × ') + ', calcul ' + s.pixels.join(' × ');
        }
      }
    } catch (e) { console.error(e); toile += ' · erreur : ' + e.message; }
    regler({}); s.juge = juge; J.M.gachette = false;
    const seul = [];
    try { /* le réglage automatique, laissé à lui-même */
      for (let c = 0; c < scenes.length; c += 2) {
        const [, n, feu] = scenes[c]; if (!n) continue; bt.textContent = 'Réglage automatique… ne touche à rien';
        await ouvrir(n); let bal = 0; if (feu) { J.choisirMunition(J.armesDuNiveau()[0]); J.M.gachette = true; bal = setInterval(() => { J.M.valeurs.inclinaison = 2 + 12 * Math.abs(Math.sin(performance.now() / 900)); }, 100); }
        await dormir(8000); seul[c] = await compter(2000); seul[c].k = s.pixels[0] / s.toile[0]; clearInterval(bal); J.M.gachette = false;
      }
    } catch (e) { console.error(e); }
    montrer(scenes, res, toile, palier, seul);
    try { await J.charger(avantIndex >= 0 ? avantIndex : avant); } catch (e) { /* rien */ }
    bt.textContent = '● Mesurer'; bt.disabled = false; bt.hidden = true; enCours = false;
  }
  function montrer(scenes, res, toile, palier, seul) {
    const v = el('div', 'fc-mesures', null, document.body), t = el('div', 'fc-mes-boite', null, v);
    el('h2', null, 'Mesures de Fracas, banc 2', t);
    el('p', null, 'Écran ' + innerWidth + '×' + innerHeight + ' à ' + (g.devicePixelRatio || 1).toFixed(2) + ' · toile ' + toile + ' · palier ' + palier + ' · ms par image | processeur : physique + mise à jour + dessin · 33 = 30 images par seconde · fais une capture', t);
    const tab = el('table', null, null, t), tete = el('tr', null, null, tab);
    for (const x of [''].concat(scenes.map((q) => q[0]))) el('th', null, x, tete);
    const case_ = (tr, m) => el('td', m && m.ms > 34 ? 'fc-mal' : null, m ? m.ms.toFixed(0) + (m.k ? ' à ' + m.k.toFixed(2).replace('.', ',') : '') + ' | ' + [m.phy, m.maj, m.des].map((x) => (x == null ? '-' : x.toFixed(0))).join(' + ') + (m.carte == null ? '' : ' (carte ' + m.carte.toFixed(0) + ')') : '-', tr);
    REGLAGES.forEach((r, i) => { const tr = el('tr', null, null, tab); el('td', null, r[0], tr); for (let c = 0; c < scenes.length; c++) case_(tr, res[i][c]); });
    { const tr = el('tr', null, null, tab); el('td', null, 'réglage automatique', tr); for (let c = 0; c < scenes.length; c++) case_(tr, seul[c]); }
    bouton(t, 'fc-mes-x', 'Fermer', () => v.remove());
  }
  FC.mesurer = mesurer;
  bt = bouton(document.body, 'fc-mesurer', '● Mesurer', mesurer);
  bt.hidden = true;          // lancé depuis « Expert » (menus) : le bouton ne sert qu'à montrer l'avancement
})(typeof window !== 'undefined' ? window : globalThis);
