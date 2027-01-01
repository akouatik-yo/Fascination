/* Le domaine · le carnet de l'architecte : déplacer un module, le mettre aussi ailleurs, trancher les propositions, tout copier.
   Gardé sur l'appareil (vy-dm-carnet-choix, DM.carnetEtat). Les notes, elles, passent par le bouton orange (briques/remarques, dm-remarques.js). */
(function () {
  'use strict';
  const DM = window.DM, el = DM.el, C = () => DM.carnetEtat;
  const ecrit = (p) => DM.designer(p.m) + ' [' + p.cle + ']';
  const lieu = (id) => '« ' + DM.nomLieu(id) + ' » (' + id + ')';
  /* ce que l'on a choisi, rangé pour être relu et rejoué */
  function choix() {
    const P = DM.places();
    return {
      deplaces: P.filter((p) => p.lieu !== p.origine),
      ajouts: P.filter((p) => p.m.ajout),
      gardees: P.filter((p) => p.m.etat === 'proposition' && p.avis === 'garder'),
      retirees: P.filter((p) => p.m.etat === 'proposition' && p.avis === 'retirer'),
      enAttente: P.filter((p) => p.m.etat === 'proposition' && !p.avis),
    };
  }
  const nombre = () => { const c = choix(); return c.deplaces.length + c.ajouts.length + c.gardees.length + c.retirees.length; };
  function texte() {
    const c = choix(), l = ['Choix sur les modules (disposition ' + DM.DISPOSITION + ')'];
    const bloc = (titre, L, f) => { if (L.length) l.push(titre + ' (' + L.length + ') :', ...L.map((p) => '- ' + f(p))); };
    bloc('Propositions gardées', c.gardees, (p) => ecrit(p) + ' : ' + lieu(p.lieu));
    bloc('Propositions retirées', c.retirees, (p) => ecrit(p) + ' : ' + lieu(p.origine));
    bloc('Déplacés', c.deplaces, (p) => ecrit(p) + ' : de ' + lieu(p.origine) + ' vers ' + lieu(p.lieu));
    bloc('Mis aussi ailleurs', c.ajouts, (p) => ecrit(p) + ' : ' + lieu(p.lieu));
    bloc('Propositions pas encore tranchées', c.enAttente, (p) => ecrit(p) + ' : ' + lieu(p.lieu));
    return l.join('\n');
  }
  const noter = () => DM.noterCarnet();
  function placer(cle, vers) {
    const p = DM.place(cle); if (!p) return;
    const a = p.m.ajout && C().ajouts.find((q) => DM.cle(q) === cle);
    if (a) { a.lieu = vers; delete C().places[cle]; }     // un ajout déplacé reste un ajout, à sa nouvelle place
    else if (vers === p.origine) delete C().places[cle]; else C().places[cle] = vers;
    noter();
  }
  const retirerAjout = (cle) => { C().ajouts = C().ajouts.filter((a) => DM.cle(a) !== cle); delete C().places[cle]; noter(); };
  async function montrer(lieuId, cle, message) {
    DM.fermerPanneau(); await DM.aller(lieuId, { force: true }); DM.choisirModule(cle); if (message) DM.annoncer(message);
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
    const P = DM.panneau('Tes choix sur les modules', 'carnet'); if (!P) return;
    const b = DM.bouton('dm-b', null, 'Tout copier', () => copier(P)); b.dataset.dm = 'copier'; P.tete.insertBefore(b, P.croix);
    const liste = el('div', '', P.corps);
    function lister() {
      liste.textContent = '';
      const c = choix(); if (!nombre()) el('p', '', liste, 'Aucun pour l’instant. Touche un module pour le garder, le retirer, le déplacer ou le mettre aussi ailleurs.');
      const ligne = (p, quoi, defaire, mot, voir = true) => {
        const l = el('div', 'dm-ligne', liste), t = el('div', '', l); el('b', '', t, DM.designer(p.m)); el('span', '', t, quoi);
        if (voir) DM.bouton('dm-b', l, 'Voir', () => montrer(p.lieu, p.cle));
        DM.bouton('dm-b', l, mot, () => { defaire(); lister(); DM.rafraichir(); }).dataset.dm = 'annuler';
      };
      for (const p of c.gardees) ligne(p, 'gardée : ' + DM.nomLieu(p.lieu), () => { delete C().avis[p.cle]; noter(); }, 'Annuler');
      for (const p of c.retirees) ligne(p, 'retirée de : ' + DM.nomLieu(p.origine), () => { delete C().avis[p.cle]; noter(); }, 'Remettre', false);
      for (const p of c.deplaces) ligne(p, DM.nomLieu(p.origine) + ' → ' + DM.nomLieu(p.lieu), () => { delete C().places[p.cle]; noter(); }, 'Remettre');
      for (const p of c.ajouts) ligne(p, 'aussi : ' + DM.nomLieu(p.lieu), () => retirerAjout(p.cle), 'Enlever');
      if (c.enAttente.length) {
        el('h3', '', liste, 'Propositions à trancher (' + c.enAttente.length + ')');
        for (const p of c.enAttente) { const l = el('div', 'dm-ligne', liste), t = el('div', '', l); el('b', '', t, DM.designer(p.m)); el('span', '', t, DM.nomLieu(p.lieu)); DM.bouton('dm-b', l, 'Voir', () => montrer(p.lieu, p.cle)); }
      }
    }
    lister();
  };
  /* le choix d'un lieu, niveau par niveau */
  function lieux(P, la, faire) {
    for (const [n, nom] of DM.NIVEAUX) {
      const ids = Object.keys(DM.NOMS).filter((id) => DM.niveauLieu(id) === n && DM.visitable(id)); if (!ids.length) continue;
      el('h3', '', P.corps, nom); const g = el('div', 'dm-grille', P.corps);
      for (const id of ids) { const b = DM.bouton('dm-b', g, DM.nomLieu(id), () => faire(id)); b.dataset.lieu = id; if (id === la) b.setAttribute('aria-pressed', 'true'); }
    }
  }
  DM.deplacer = (cle) => {
    const p = DM.place(cle); if (!p) return;
    const P = DM.panneau('Déplacer « ' + DM.titre(p.m) + ' »', 'deplacer'); if (!P) return;
    lieux(P, p.lieu, (id) => { placer(cle, id); montrer(id, cle, '« ' + DM.titre(p.m) + ' » : ' + DM.nomLieu(id) + '.'); });
  };
  /* mettre aussi ailleurs : le lieu, puis la scène (une scène déjà posée quelque part ne se pose pas deux fois) */
  DM.ailleurs = (cle) => {
    const p = DM.place(cle); if (!p) return;
    const id = p.m.id, nom = DM.nomModule(id), P = DM.panneau('Mettre aussi « ' + nom + ' » ailleurs', 'ailleurs'); if (!P) return;
    el('p', '', P.corps, 'D’abord le lieu, ensuite la scène.');
    lieux(P, null, (ou) => scenes(ou));
    function scenes(ou) {
      P.corps.textContent = ''; P.corps.scrollTop = 0;
      el('h3', '', P.corps, DM.nomLieu(ou) + ' : quelle scène ?');
      const prises = new Map(DM.places().filter((q) => q.m.id === id && q.avis !== 'retirer').map((q) => [DM.sceneDe(q.m), q.lieu]));
      const g = el('div', 'dm-grille', P.corps);
      for (const [sc, ns] of (DM.SCENES && DM.SCENES[id]) || []) {
        const deja = prises.get(sc), b = DM.bouton('dm-b', g, ns, () => {
          const a = { id, scene: sc, lieu: ou }, k = DM.cle(a);
          /* une proposition retirée de la même scène laisse sa place */
          const vieux = DM.place(k); if (vieux && vieux.avis === 'retirer') { delete C().avis[k]; placer(k, ou); } else { C().ajouts.push(a); noter(); }
          montrer(ou, k, '« ' + ns + ' » : ' + DM.nomLieu(ou) + '.');
        });
        b.dataset.scene = sc; if (deja) { b.disabled = true; el('small', '', b, ' déjà : ' + DM.nomLieu(deja)); }
      }
      DM.bouton('dm-b', P.corps, 'Choisir un autre lieu', () => DM.ailleurs(cle)).dataset.dm = 'autre-lieu';
    }
  };
  function trancher(cle, avis) {
    const p = DM.place(cle); if (!p) return;
    C().avis[cle] = avis; noter(); DM.retour(); DM.rafraichir();
    DM.annoncer('« ' + DM.titre(p.m) + ' » : ' + (avis === 'garder' ? 'gardé.' : 'retiré. Tu peux le remettre depuis le bouton orange.'));
  }
  const propose = (m) => DM.etatModule(m) === 'proposition', pose = (m) => !m.sans && !propose(m);
  DM.actionsModule.push(
    { id: 'garder', nom: 'Garder', si: propose, faire: (cle) => trancher(cle, 'garder') },
    { id: 'retirer', nom: 'Retirer', si: propose, faire: (cle) => trancher(cle, 'retirer') },
    { id: 'deplacer', nom: 'Déplacer', si: pose, faire: (cle) => DM.deplacer(cle) },
    { id: 'ailleurs', nom: 'Mettre aussi ailleurs', si: (m) => pose(m) && !!(DM.SCENES && DM.SCENES[m.id] && DM.SCENES[m.id].length > 1), faire: (cle) => DM.ailleurs(cle) },
  );
  DM.carnetTexte = texte;
  DM.carnetNombre = nombre;
  DM.carnetJoint = () => (nombre() ? { titre: 'Choix sur les modules', texte: texte(), choix: JSON.parse(JSON.stringify(C())) } : null);
})();
