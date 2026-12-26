/* Fracas · « Mesurer » : un casse-tête, une agilité, un Armageddon au repos puis en pleine destruction ; images par seconde,
   pire image, définition réellement rendue et corps en mouvement, dans un tableau qui tient sur une capture. */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  if (typeof document === 'undefined' || !FC.jeu || !FC.ui) return;
  const J = FC.jeu, { el, bouton } = FC.ui;
  const dormir = (ms) => new Promise((f) => setTimeout(f, ms));
  let enCours = false, bt = null;
  const actifs = () => J.m.objets.filter((o) => !o.fixe && !o.dort && !o.temoin).length;
  function compter(duree) {
    return new Promise((fini) => {
      let t0 = 0, av = 0, n = 0, pire = 0, somme = 0, corps = 0;
      const tic = (t) => {
        if (!t0) { t0 = av = t; requestAnimationFrame(tic); return; }
        const d = t - av; av = t; n++; pire = Math.max(pire, d); somme += d; corps = Math.max(corps, actifs());
        if (t - t0 < duree) requestAnimationFrame(tic); else fini({ ips: n * 1000 / somme, pire, corps, px: J.s.pixels.slice(), palier: J.s.palier(), pieces: J.m.objets.length });
      };
      requestAnimationFrame(tic);
    });
  }
  const premier = (liste, f) => liste.find(f);
  async function mesurer() {
    if (enCours) return; enCours = true; bt.textContent = 'Mesure en cours… ne touche à rien'; bt.disabled = true;
    const avant = J.niveau, avantIndex = J.index, lignes = [];
    const N = FC.niveaux || [];
    const cas = [
      ['Casse-tête', premier(N, (n) => n.id === 'aquarium') || premier(N, (n) => !n.mode)],
      ['Agilité', premier(N, (n) => n.mode === 'agilite')],
      ['Armageddon, au repos', premier(N, (n) => n.mode === 'armageddon')]
    ];
    const ouvrir = async (n) => { const i = N.indexOf(n); await J.charger(i >= 0 ? i : n); if (FC.chapitresEcran) FC.chapitresEcran.fermer(); };
    try {
      for (const [nom, n] of cas) { if (!n) continue; await ouvrir(n); await dormir(3000); lignes.push([nom + ' (' + n.nom + ')', await compter(5000)]); }
      if (J.niveau.mode === 'armageddon') {
        J.choisirMunition(J.armesDuNiveau()[0]); J.M.gachette = true;
        const bal = setInterval(() => { J.M.valeurs.inclinaison = 2 + 12 * Math.abs(Math.sin(performance.now() / 900)); }, 100);
        await dormir(600); const r = await compter(7000); clearInterval(bal); J.M.gachette = false;
        lignes.push(['Armageddon, en pleine destruction', r]);
      }
    } catch (e) { console.error(e); lignes.push(['Erreur : ' + e.message, null]); }
    montrer(lignes);
    try { await J.charger(avantIndex >= 0 ? avantIndex : avant); } catch (e) { /* rien */ }
    bt.textContent = '● Mesurer'; bt.disabled = false; enCours = false;
  }
  function montrer(lignes) {
    const v = el('div', 'fc-mesures', null, document.body);
    const t = el('div', 'fc-mes-boite', null, v);
    el('h2', null, 'Mesures de Fracas', t);
    el('p', null, 'Écran ' + innerWidth + '×' + innerHeight + ' à ' + (g.devicePixelRatio || 1).toFixed(2) + ' · fais une capture de ce tableau', t);
    const tab = el('table', null, null, t), tete = el('tr', null, null, tab);
    for (const x of ['', 'Images/s', 'Pire image', 'Définition', 'Corps actifs', 'Pièces']) el('th', null, x, tete);
    for (const [nom, r] of lignes) {
      const tr = el('tr', null, null, tab); el('td', null, nom, tr);
      if (!r) continue;
      el('td', r.ips < 30 ? 'fc-mal' : null, r.ips.toFixed(0), tr); el('td', r.pire > 100 ? 'fc-mal' : null, r.pire.toFixed(0) + ' ms', tr);
      el('td', null, r.px[0] + '×' + r.px[1] + (r.palier ? ' (palier ' + r.palier + ')' : ''), tr); el('td', null, String(r.corps), tr); el('td', null, String(r.pieces), tr);
    }
    bouton(t, 'fc-mes-x', 'Fermer', () => v.remove());
  }
  FC.mesurer = mesurer;
  bt = bouton(document.body, 'fc-mesurer', '● Mesurer', mesurer);
})(typeof window !== 'undefined' ? window : globalThis);
