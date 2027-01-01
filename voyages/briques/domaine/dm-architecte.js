/* Le domaine · le carnet de l'architecte : noter ce qu'on voit, déplacer un module, tout copier. Gardé sur l'appareil (vy-dm-carnet…). */
(function () {
  'use strict';
  const DM = window.DM, el = DM.el;
  const notes = () => DM.garde.lire('carnet', []);
  const nomVue = (lieu, vue) => { const d = DM.lieux[lieu], v = d && d.vues.find((x) => x.id === vue); return (v && v.nom) || vue; };
  const ou = (n) => DM.nomLieu(n.lieu) + ' · ' + nomVue(n.lieu, n.vue);
  function texte() {
    const l = ['Carnet de l’architecte (maquette du domaine)', ''];
    const N = notes(), D = Object.entries(DM.deplacements);
    l.push('Notes (' + N.length + ') :');
    N.forEach((n, i) => l.push((i + 1) + '. [' + ou(n) + '] (' + n.lieu + '/' + n.vue + ') ' + n.texte));
    l.push('', 'Modules à déplacer (' + D.length + ') :');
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
    const ici = DM.ou();
    const P = DM.panneau('Carnet de l’architecte', 'carnet'); if (!P) return;
    const b = DM.bouton('dm-b', null, 'Tout copier', () => copier(P)); b.dataset.dm = 'copier'; P.tete.insertBefore(b, P.croix);
    const saisie = el('form', 'dm-saisie'); P.p.insertBefore(saisie, P.corps);
    el('label', '', saisie, ici ? 'Ici : ' + ou(ici) : '');
    const champ = el('input', '', saisie); champ.type = 'text'; champ.maxLength = 300; champ.placeholder = 'Écris une phrase'; champ.setAttribute('aria-label', 'Ta note'); champ.enterKeyHint = 'done';
    const ok = DM.bouton('dm-b dm-principal', saisie, 'Noter'); ok.type = 'submit'; ok.dataset.dm = 'ajouter';
    saisie.addEventListener('submit', (ev) => {
      ev.preventDefault(); const t = champ.value.trim(); if (!t || !ici) return;
      DM.garde.ecrire('carnet', notes().concat({ lieu: ici.lieu, vue: ici.vue, texte: t, t: Date.now() }));
      champ.value = ''; champ.blur(); lister(); DM.annoncer('Noté.');
    });
    const liste = el('div', '', P.corps);
    function ligne(titre, corps, aller, oter) {
      const l = el('div', 'dm-ligne', liste), t = el('div', '', l); el('b', '', t, titre); el('span', '', t, corps);
      DM.bouton('dm-b', l, 'Voir', aller);
      const s = DM.bouton('dm-b', l, 'Supprimer', oter); s.dataset.dm = 'supprimer';
    }
    function lister() {
      liste.textContent = '';
      el('h3', '', liste, 'Notes');
      const N = notes(); if (!N.length) el('p', '', liste, 'Rien pour l’instant.');
      N.forEach((n, i) => ligne(ou(n), n.texte, () => { DM.fermerPanneau(); DM.aller(n.lieu + '/' + n.vue); }, () => { const l = notes(); l.splice(i, 1); DM.garde.ecrire('carnet', l); lister(); }));
      el('h3', '', liste, 'Modules déplacés');
      const D = Object.entries(DM.deplacements); if (!D.length) el('p', '', liste, 'Aucun. Touche un module, puis « Déplacer ce module ».');
      for (const [m, vers] of D) ligne(DM.nomModule(m), DM.nomLieu(DM.origineModule(m)) + ' → ' + DM.nomLieu(vers), async () => { DM.fermerPanneau(); if (await DM.aller(vers)) DM.choisirModule(m); }, () => { delete DM.deplacements[m]; DM.garde.ecrire('carnet-places', DM.deplacements); lister(); DM.rafraichir(); DM.annoncer('Remis à sa place.'); });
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
  DM.outils.push({ id: 'noter', nom: 'Noter', faire: () => DM.carnet() });
  DM.carnetTexte = texte;
})();
