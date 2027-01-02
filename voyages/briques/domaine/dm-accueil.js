/* Le domaine · l'accueil : par-dessus la jetée, entrer dans le manoir, ou aller droit à un module.
   DM.accueil.montrer({ surListe(), plus: [[nom, repère, faire]], surEntree() }) ; .cacher() ; .visible() */
(function () {
  'use strict';
  const DM = window.DM, el = DM.el;
  let boite = null;
  const A = (DM.accueil = {});
  A.visible = () => !!boite;
  A.cacher = () => { if (!boite) return; boite.remove(); boite = null; DM.sansMemoire = false; const h = DM.hote(); if (h) h.classList.remove('dm-accueillant'); };
  A.montrer = async (o = {}) => {
    const h = DM.hote(); if (!h) return;
    DM.fermerPanneau(); DM.retour();
    A.cacher(); DM.sansMemoire = true; h.classList.add('dm-accueillant');
    const b = (boite = el('div', 'dm-accueil', h)), c = el('div', 'dm-accueil-carte', b);
    el('h1', '', c, 'Le domaine'); el('p', '', c, 'Une maquette : l’île et son manoir, en volumes simples.');
    const g = DM.garde.lire('ou', null), reprise = g && DM.visitable(g.lieu);
    const entrer = DM.bouton('dm-b dm-principal', c, 'Entrer dans le manoir', async () => {
      A.cacher();
      if (reprise) await DM.aller(g.lieu + '/' + g.vue); else await DM.aller('jetee');
      if (o.surEntree) o.surEntree();
    });
    entrer.dataset.dm = 'entrer-manoir';
    if (reprise) el('small', '', c, 'Tu reprends ici : ' + DM.nomLieu(g.lieu));
    DM.bouton('dm-b', c, 'Tous les modules et expériences', () => (o.surListe ? o.surListe() : DM.annoncer('La liste s’ouvre dans l’application.'))).dataset.dm = 'liste';
    const r = el('div', 'dm-accueil-rang', c);
    for (const [nom, repere, faire] of o.plus || []) DM.bouton('dm-b dm-petit', r, nom, faire).dataset.dm = repere;
    const maj = window.VoyagesMaj; // application Android : mises à jour légères
    if (maj && maj.choisir) { DM.bouton('dm-b dm-petit', r, 'Mettre à jour (version ' + maj.version() + ')', () => maj.choisir()).dataset.dm = 'maj'; try { maj.pret(); } catch (e) { /* rien */ } }
    const ou = DM.ou(); if (!ou || ou.lieu !== 'jetee') await DM.aller('jetee');
    entrer.focus({ preventScroll: true });
  };
})();
