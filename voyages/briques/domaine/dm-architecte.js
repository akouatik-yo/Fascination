/* Le domaine · le carnet de l'architecte : déplacer un module, tout copier. Gardé sur l'appareil (vy-dm-carnet-places).
   Les notes, elles, passent par le bouton orange (briques/remarques, dm-remarques.js). */
(function () {
  'use strict';
  const DM = window.DM, el = DM.el;
  function texte() {
    const D = Object.entries(DM.deplacements), l = ['Modules à déplacer (' + D.length + ') :'];
    for (const [m, vers] of D) { const de = DM.origineModule(m); l.push('- ' + DM.nomModule(m) + ' (' + m + ') : de « ' + DM.nomLieu(de) + ' » vers « ' + DM.nomLieu(vers) + ' » (' + vers + ')'); }
    return l.join('\n');
  }
  function placer(mid, vers) {
    if (vers === DM.origineModule(mid)) delete DM.deplacements[mid]; else DM.deplacements[mid] = vers;
    DM.garde.ecrire('carnet-places', DM.deplacements);
  }
  async function copier(P) {
    const t = texte();
    let fait = false;
    try { await navigator.clipboard.writeText(t); fait = true; } catch (e) { /* repli plus bas */ }
    let z = P.corps.querySelector('.dm-copie');
    if (!z) { z = el('textarea', 'dm-copie'); P.corps.insertBefore(z, P.corps.firstChild); z.readOnly = true; z.setAttribute('aria-label', 'Texte à copier'); }
    z.value = t; z.focus(); z.select();
    if (!fait) { try { fait = document.execCommand('copy'); } catch (e) { /* */ } }
    DM.annoncer(fait ? 'Copié. Tu peux le coller où tu veux.' : 'Sélectionne le texte, puis copie-le.');
  }
  DM.carnet = () => {
    const P = DM.panneau('Modules déplacés', 'carnet'); if (!P) return;
    const b = DM.bouton('dm-b', null, 'Tout copier', () => copier(P)); b.dataset.dm = 'copier'; P.tete.insertBefore(b, P.croix);
    const liste = el('div', '', P.corps);
    function lister() {
      liste.textContent = '';
      const D = Object.entries(DM.deplacements); if (!D.length) el('p', '', liste, 'Aucun. Touche un module, puis « Déplacer ce module ».');
      for (const [m, vers] of D) {
        const l = el('div', 'dm-ligne', liste), t = el('div', '', l); el('b', '', t, DM.nomModule(m)); el('span', '', t, DM.nomLieu(DM.origineModule(m)) + ' → ' + DM.nomLieu(vers));
        DM.bouton('dm-b', l, 'Voir', async () => { DM.fermerPanneau(); if (await DM.aller(vers)) DM.choisirModule(m); });
        DM.bouton('dm-b', l, 'Supprimer', () => { delete DM.deplacements[m]; DM.garde.ecrire('carnet-places', DM.deplacements); lister(); DM.rafraichir(); DM.annoncer('Remis à sa place.'); }).dataset.dm = 'supprimer';
      }
    }
    lister();
  };
  DM.deplacer = (mid) => {
    const P = DM.panneau('Déplacer « ' + DM.nomModule(mid) + ' »', 'deplacer'); if (!P) return;
    const la = DM.deplacements[mid] || DM.origineModule(mid);
    for (const [n, nom] of DM.NIVEAUX) {
      const ids = Object.keys(DM.NOMS).filter((id) => DM.niveauLieu(id) === n && DM.visitable(id)); if (!ids.length) continue;
      el('h3', '', P.corps, nom); const g = el('div', 'dm-grille', P.corps);
      for (const id of ids) {
        const b = DM.bouton('dm-b', g, DM.nomLieu(id), async () => { placer(mid, id); DM.fermerPanneau(); await DM.aller(id, { force: true }); DM.choisirModule(mid); DM.annoncer('« ' + DM.nomModule(mid) + ' » : ' + DM.nomLieu(id) + '.'); });
        b.dataset.lieu = id; if (id === la) b.setAttribute('aria-pressed', 'true');
      }
    }
  };
  DM.actionsModule.push({ id: 'deplacer', nom: 'Déplacer ce module', faire: (id) => DM.deplacer(id) });
  DM.carnetTexte = texte;
})();
