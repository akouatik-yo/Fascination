/* Profils · la liste de Fracas ! */
(function () {
  'use strict';
  const P = 'voyages.fracas.';
  /* [chapitre, [[id, nom] × 10]] : recopié de fracas/chapitres.js */
  const CHAPITRES = [
    ['La fête d’Anatole', [
      ['anniversaire', 'Joyeux anniversaire, Anatole'], ['ag-rangee', 'La rangée de flûtes'], ['accident', 'Un accident'], ['pinata', 'La piñata'], ['ag-pont', 'Le pont de chêne'], ['chat', 'Le chat sur le buffet'], ['ag-cachette', 'Cache-cache'], ['artifice', 'Le bouquet final'], ['arm-banquet', 'Banquet à volonté'], ['ar-piece-montee', 'La pièce montée']]],
    ['La cuisine de l’oncle', [
      ['tartine', 'La tartine'], ['ag-tabouret', 'Le tabouret'], ['aquarium', 'L’aquarium de tante Odette'], ['balance', 'La balance ment'], ['ag-carillon', 'Le carillon'], ['soupe', 'La soupe est froide'], ['ag-maneges', 'Le plateau à étages'], ['glacons', 'Trois glaçons, un sirop'], ['arm-conserves', 'La conserverie'], ['ar-reserve', 'La réserve de l’oncle']]],
    ['La salle de bains', [
      ['canard', 'Le canard surgelé'], ['ag-cage', 'La cage'], ['chut', 'Chut !'], ['bonde', 'Le grand toboggan'], ['ag-cascade', 'La cascade'], ['rasoir', 'Le bain aux chandelles'], ['ag-lustre', 'Le lustre'], ['flottille', 'La flottille'], ['arm-docks', 'Les docks en toc'], ['ar-lavoir', 'La grande lessive']]],
    ['La foire', [
      ['chevalier', 'Le chevalier de mauvaise foi'], ['ag-pyramide', 'La table des fragiles'], ['lune', 'Le canard et la lune'], ['manege', 'Le tir forain'], ['ag-mobile', 'Le grand mobile'], ['force', 'Le chamboule-tout'], ['ag-butoirs', 'Les butoirs'], ['ballons', 'Le marchand de ballons'], ['arm-cyclone', 'Les yeux du cyclone'], ['ar-foraine', 'La baraque à tout']]],
    ['La banquise', [
      ['curling', 'Curling de salon'], ['ag-gel', 'Le premier gel'], ['pingouin', 'Le pingouin en retard'], ['banquise-pont', 'Le gué'], ['ag-patinoire', 'La patinoire'], ['igloo', 'Le sauna du pingouin'], ['ag-pont-glace', 'Le pont de glace'], ['avalanche', 'L’avalanche'], ['arm-glaces', 'Le palais des glaces'], ['ar-glacier', 'Le glacier']]],
    ['Le laboratoire', [
      ['piano', 'Le piano de Damoclès'], ['ag-pendule', 'Le pendule'], ['corneille', 'La corneille et la cruche'], ['circuit', 'Le court-circuit'], ['ag-contacts', 'Les trois boutons'], ['robot', 'Le robot de ménage'], ['ag-aimant', 'La tournante aimantée'], ['paratonnerre', 'Le paratonnerre'], ['arm-radio', 'Radio panique'], ['ar-centrale', 'La centrale']]],
    ['Le grenier', [
      ['train', 'Le 8 h 47'], ['ag-banquet', 'Le banquet en équilibre'], ['pharaon', 'La sieste du pharaon'], ['meche', 'La mèche lente'], ['ag-etages', 'Les deux étages'], ['souris', 'La souris et l’horloge'], ['ag-poudriere', 'La poudrière'], ['malle', 'La malle aux secrets'], ['arm-tours', 'Les tours infernales'], ['ar-demenagement', 'Le grand débarras']]],
    ['Le théâtre d’Odette', [
      ['souffleur', 'Le trou du souffleur'], ['ag-liege', 'Le coussin de liège'], ['machiniste', 'Les cintres'], ['orage', 'L’orage en coulisses'], ['ag-degel', 'Le grand dégel'], ['dragon', 'Le dragon en carton'], ['ag-tour', 'La tour finale'], ['odette', 'Elle arrive !'], ['arm-inventaire', 'Le grand inventaire'], ['ar-final', 'Tout doit disparaître']]]
  ];
  const lireIci = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#f3e3b8"/><circle cx="62" cy="38" r="17" fill="#2b2630"/><path d="M14 70l34-18 8 14-34 14z" fill="#8a5a34" stroke="#2b2630" stroke-width="4"/><circle cx="24" cy="78" r="9" fill="#d8202c"/></svg>');

  function releve(S, lire) {
    const pr = lire(P + 'progression'), et = (pr && pr.etoiles) || {}, ar = lire(P + 'armageddon') || {};
    let total = 0, facture = 0;
    for (const [, l] of CHAPITRES) for (const [id] of l) if (et[id] > 0 || (ar[id] && ar[id].etoiles > 0)) S.vu(id);
    for (const k in ar) { total = Math.max(total, ar[k].total || 0); if (ar[k].total > 0) facture++; }
    if (total > 0) S.record('facture', total);
    if (facture) S.medaille('vautour');
    const carnet = lire(P + 'carnet') || [], fusions = carnet.filter((x) => String(x).indexOf('fusion:') === 0).length, regles = carnet.length - fusions;
    if (fusions >= 1) S.vu('creuset');
    if (fusions >= 8) S.medaille('marmite');
    if (regles >= 10) S.vu('reactions-10');
    if (regles >= 25) S.vu('reactions-25');
    if (regles >= 45) S.vu('reactions-45');
    if ((lire(P + 'atelier-liste') || []).length) S.vu('atelier-garde');
  }

  const decouvertes = [];
  CHAPITRES.forEach(([chapitre, l], c) => l.forEach(([id, nom], i) => decouvertes.push({ id, nom, groupe: chapitre, indice: 'Chapitre ' + (c + 1) + ', case ' + (i + 1), poids: 1 })));
  decouvertes.push(
    { id: 'creuset', nom: 'Deux boules en une', groupe: 'Hors des chapitres', indice: 'Le creuset aime les mélanges', poids: 1 },
    { id: 'reactions-10', nom: 'Dix réactions au carnet', groupe: 'Hors des chapitres', indice: 'Le feu, l’eau, le froid : essaie-les sur tout', poids: 1 },
    { id: 'reactions-25', nom: 'Vingt-cinq réactions au carnet', groupe: 'Hors des chapitres', indice: 'Le carnet a encore beaucoup de pages', poids: 1 },
    { id: 'reactions-45', nom: 'Quarante-cinq réactions au carnet', groupe: 'Hors des chapitres', indice: 'Savant, et un peu décoiffé', poids: 1 },
    { id: 'atelier-garde', nom: 'Mon montage à moi', groupe: 'Hors des chapitres', indice: 'À l’atelier, il y a un bouton « Enregistrer »', poids: 1 },
    { id: 'cinema', nom: 'Une séance de cinéma', groupe: 'Hors des chapitres', indice: 'Pour regarder sans lever le petit doigt', poids: 1 }
  );

  PF.module('fracas', {
    nom: 'Fracas !',
    decouvertes,
    medailles: [
      { id: 'tartine', nom: 'Biscotte', texte: 'A raté la tartine neuf fois. La tartine va bien.', secret: true },
      { id: 'marmite', nom: 'Tout dans la même marmite', texte: 'Huit recettes au creuset. Aucune n’est comestible.' },
      { id: 'vautour', nom: 'Bon client du vautour', texte: 'A reçu sa première facture, et l’a trouvée très jolie.' },
      { id: 'defaire', nom: 'On n’a rien vu', texte: 'A annulé un tir avec un air parfaitement innocent.', secret: true }
    ],
    records: [{ id: 'facture', nom: 'La plus grosse facture', unite: 'écus', sens: 'plus' }],
    deja(S, lire) { releve(S, lire); },
    async creations(lire) {
      return (lire(P + 'atelier-liste') || []).map((x) => ({ cle: 'montage:' + x.nom, nom: x.nom, genre: 'objet', vignette, date: 0 }));
    },
    suivre(S) {
      const FC = window.FC; if (!FC) return;
      releve(S, lireIci);
      S.stock(P, () => releve(S, lireIci));
      let rate = null;
      S.chaque(900, () => {
        const J = FC.jeu; if (!J) return;
        if (FC.cinema && FC.cinema.actif && FC.cinema.actif()) S.vu('cinema');
        const f = document.querySelector('.fc-fin.fc-rate');
        if (f && f !== rate && J.niveau && J.niveau.id === 'tartine' && S.compter('tartine-ratee') >= 9) S.medaille('tartine');
        rate = f;
      });
      S.touche('.fc-fin .fc-btn', (b) => { if (/Annuler/.test(b.textContent || '')) S.medaille('defaire'); });
      S.touche('.mn [data-mn="reculer"]', () => S.medaille('defaire'));   // « reculer » du menu du haut : le dernier tir annulé
      /* rouvrir un montage gardé : on le remet en brouillon et l'atelier s'ouvre dessus */
      const d = String(S.demande || '');
      if (d.indexOf('montage:') === 0) {
        const x = (lireIci(P + 'atelier-liste') || []).find((q) => 'montage:' + q.nom === d);
        const aller = () => { if (!FC.jeu.pret) return setTimeout(aller, 700); try { localStorage.setItem(P + 'atelier-brouillon', JSON.stringify(x.doc)); const carte = [...document.querySelectorAll('.fc-accueil button')].find((b) => /atelier/i.test(b.textContent)), m = (FC.modes || []).find((q) => q.id === 'atelier'); if (carte) carte.click(); else if (m) m.ouvrir(); } catch (e) { /* le module reste sur son titre */ } S.fini(); };
        if (x) aller(); else S.fini();
      }
    }
  });
})();
