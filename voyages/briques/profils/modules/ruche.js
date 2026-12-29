/* Profils · Ruche : découvertes, médailles, record. Observe RU (état et carnet des fins) sans rien changer. */
(function () {
  'use strict';
  const JALONS = [
    ['a1-danse', 'La première danse', 'Le premier printemps', 'Une butineuse a quelque chose à raconter'],
    ['a1-cire', 'La cire', 'Le premier printemps', 'De quoi bâtir'],
    ['a1-fauxbourdons', 'Les faux-bourdons', 'Le premier printemps', 'De drôles de messieurs'],
    ['a1-frelon', 'Le frelon', 'Le premier printemps', 'Une visite dont on se passerait'],
    ['a1-essaimage', 'L’essaimage', 'Le premier printemps', 'Quand la maison devient trop petite'],
    ['a1-plansocial', 'Une décision difficile', 'Le premier printemps', 'Il faut choisir qui reste'],
    ['a2-automne', 'L’automne en avance', 'Les saisons dérangées', 'Le temps change trop tôt'],
    ['a2-hivertiede', 'L’hiver tiède', 'Les saisons dérangées', 'Un hiver qui n’en est pas un'],
    ['a2-silences', 'Les silences', 'Les saisons dérangées', 'On entend moins de choses'],
    ['a2-depart', 'Partir ou rester', 'Les saisons dérangées', 'La grande question'],
    ['a2-hiverquidure', 'L’hiver qui dure', 'Les saisons dérangées', 'Tenir'],
    ['a3-traversee', 'La traversée', 'Le dernier acte', 'Si l’on part'],
    ['a3-siege', 'Le siège', 'Le dernier acte', 'Si l’on reste'],
    ['a3-cratere', 'Le cratère', 'Le dernier acte', 'Au bout du chemin'],
    ['a3-chambre', 'La chambre froide', 'Le dernier acte', 'Au fond de la maison'],
    ['a3-fleur', 'La dernière fleur', 'Le dernier acte', 'Il en reste une'],
    ['epilogue', 'Le printemps suivant', 'Le dernier acte', 'Après la fin']
  ];
  const FINS = [['zone', 'La Zone'], ['cratere', 'Le Cratère'], ['couronne', 'La Couronne'], ['arche', 'L’Arche'], ['direction', 'La Direction']];
  const meta = (S, m) => {
    if (!m) return;
    for (const f of m.finsVues || []) S.vu('fin-' + f);
    if ((m.champs || []).length) S.vu('champ');
    if (m.champs && m.champs.includes('champ-lavoir')) S.medaille('lavoir');
    if ((m.finsVues || []).length >= FINS.length) S.medaille('cinq-printemps');
  };
  PF.module('ruche', {
    nom: 'Ruche',
    decouvertes: JALONS.map(([id, nom, groupe, indice]) => ({ id, nom, groupe, indice })).concat(
      [{ id: 'champ', nom: 'Un champ secret', groupe: 'Les à-côtés', indice: 'Danse, puis montre du doigt le paysage' },
       { id: 'fleur', nom: 'Une fleur au catalogue', groupe: 'Les à-côtés', indice: 'Fais signer une fleur' }],
      FINS.map(([id, nom]) => ({ id: 'fin-' + id, nom: 'Fin : ' + nom, groupe: 'Les cinq fins', indice: 'Il y a cinq façons de finir' }))),
    medailles: [
      { id: 'cinq-printemps', nom: 'Cinq fois le printemps', texte: 'A vu toutes les fins, et a quand même recommencé.' },
      { id: 'carnet', nom: 'Laisse ce carnet', texte: 'A tant touché le carnet qu’il s’est mis à parler.', secret: true },
      { id: 'bug', nom: 'Service après-vente', texte: 'A signalé sept fois que le compteur déraillait.', secret: true },
      { id: 'lavoir', nom: 'Il ne se passe rien ici', texte: 'A trouvé le vieux tilleul du lavoir.' }
    ],
    records: [{ id: 'colonie', nom: 'La plus grande colonie', unite: 'abeilles', sens: 'plus' }],
    deja(S, lire) {
      const fiche = (cle) => { const c = lire && lire('coffre:ruche/' + cle); try { return c && c.donnees ? (typeof c.donnees === 'string' ? JSON.parse(c.donnees) : c.donnees) : null; } catch (e) { return null; } };
      meta(S, fiche('meta'));
      /* la partie en cours : les jalons déjà passés, les fleurs signées, les champs trouvés */
      const E = (fiche('partie') || {}).etat;
      if (!E) return;
      for (const [id] of JALONS) if (E.vus && E.vus[id]) S.vu(id);
      if (Object.keys(E.fleursSignees || {}).length) S.vu('fleur');
      if ((E.champs || []).length) S.vu('champ');
    },
    suivre(S) {
      let haut = 0, quand = 0;
      /* le fil des annonces est court : un record au plus toutes les 15 s */
      const record = (id, v) => { if (v > haut && Date.now() - quand > 15000) { haut = v; quand = Date.now(); S.record(id, v); } };
      S.chaque(1200, () => {
        const RU = window.RU, E = RU && RU.etat;
        if (!E) return;
        for (const [id] of JALONS) if (E.vus && E.vus[id]) S.vu(id);
        if (E.fin) S.vu('fin-' + E.fin.id);
        if (Object.keys(E.fleursSignees || {}).length) S.vu('fleur');
        if ((E.champs || []).length) S.vu('champ');
        if ((E.champs || []).includes('champ-lavoir')) S.medaille('lavoir');
        if (E.bugTouches >= 7) S.medaille('bug');
        const n = ((RU.donnees || {}).cache || {}).carnetTouches || 20;
        if (E.carnetTouches >= n) S.medaille('carnet');
        if (E.pop >= 1) record('colonie', Math.floor(E.pop));
        meta(S, RU.meta);
      });
    }
  });
})();
