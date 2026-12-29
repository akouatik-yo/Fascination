/* Profils · Le refuge vivant : écoute le bus RF et le monde. */
(function () {
  'use strict';
  const CLE = 'refuge-vivant.v4';
  const NOMS = { refuge: 'Le refuge', desert: 'Le désert', foret: 'La forêt' };
  const image = (fond, poil) => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="' + fond + '"/><ellipse cx="32" cy="40" rx="20" ry="17" fill="' + poil + '"/></svg>');
  const TYPES = { fusion: 'fusion', naissance: 'naissance', rite: 'rite', 'festin:debut': 'festin', decouverte: 'trouvaille', conseil: null };
  const monde = (S, v, m) => {
    if (!m) return;
    if (v !== 'refuge') S.vu(v);
    if ((m.decouvertes || []).length) S.vu('trouvaille');
    for (const l of m.chronique || []) { const id = TYPES[l.type]; if (id) S.vu(id); }
    if (m.ouverture && m.ouverture.lumi) S.vu('lumi');
  };
  PF.module('refuge', {
    nom: 'Le refuge vivant',
    decouvertes: [
      { id: 'caresse', nom: 'Une caresse', groupe: 'Avec Nouk', indice: 'Le doigt glisse doucement', poids: 1 },
      { id: 'chatouille', nom: 'Des chatouilles', groupe: 'Avec Nouk', indice: 'Va et vient, vite' },
      { id: 'fruit', nom: 'Un fruit offert', groupe: 'Avec Nouk', indice: 'Il roule sous ton doigt' },
      { id: 'lumi', nom: 'Une visite', groupe: 'Avec Nouk', indice: 'Sois patient et doux' },
      { id: 'menu', nom: 'Le rond des envies', groupe: 'Avec Nouk', indice: 'Reste appuyé sans bouger' },
      { id: 'pelage', nom: 'Un nouveau pelage', groupe: 'Avec Nouk', indice: 'Change sa robe' },
      { id: 'desert', nom: 'Le village des grès', groupe: 'Les villages', indice: 'Là où il fait sec' },
      { id: 'foret', nom: 'Le village des terriers', groupe: 'Les villages', indice: 'Sous les arbres' },
      { id: 'trouvaille', nom: 'Une trouvaille', groupe: 'La vie des villages', indice: 'Quelqu’un a eu une idée' },
      { id: 'rite', nom: 'Un rite', groupe: 'La vie des villages', indice: 'Ils le font tous ensemble' },
      { id: 'festin', nom: 'Le grand festin', groupe: 'La vie des villages', indice: 'Remplis la bauge' },
      { id: 'fusion', nom: 'Deux qui n’en font qu’un', groupe: 'La vie des villages', indice: 'Ils s’aiment beaucoup' },
      { id: 'naissance', nom: 'Un petit', groupe: 'La vie des villages', indice: 'Attends, cela arrive' }
    ],
    medailles: [
      { id: 'fou-rire', nom: 'Ennemi public du sérieux', texte: 'A chatouillé jusqu’au fou rire général.' },
      { id: 'cantine', nom: 'Chef de cantine', texte: 'A servi le fruit qui a déclenché le festin.' },
      { id: 'insomnie', nom: 'Tu dors ?', texte: 'A réveillé quelqu’un pour un câlin en pleine nuit.', secret: true },
      { id: 'coiffeur', nom: 'Salon de toilettage', texte: 'A rendu une boule de poils méconnaissable.', secret: true }
    ],
    records: [{ id: 'village', nom: 'Le village le plus peuplé', unite: 'habitants', sens: 'plus' }],
    deja(S, lire) {
      const r = lire(CLE);
      if (!r || !r.mondes) return;
      for (const v of Object.keys(r.mondes)) monde(S, v, r.mondes[v]);
    },
    suivre(S) {
      const RF = window.RF;
      if (!RF || !RF.on) return;
      let nourri = 0, gratte = 0, retouches = 0, peuple = 0;
      /* une création rouverte : aller au village demandé (le module s'ouvre toujours au refuge) */
      if (S.demande) {
        const v = String(S.demande);
        let essais = 0;
        const stop = S.chaque(800, () => {
          const m = RF.monde;
          if (m && m.village === v) { stop(); S.fini(); return; }
          if (++essais > 8) { stop(); S.fini(); return; }
          if (essais === 1 && RF.ui && RF.ui.allerA) RF.ui.allerA(v);
        });
      }
      const nuit = () => { const m = RF.monde, h = m && m.temps && m.temps.heure; return h != null && (h > 0.82 || h < 0.2); };
      RF.on('enfant:caresse', () => { S.vu('caresse'); if (nuit() && RF.monde.village !== 'refuge') S.medaille('insomnie'); });
      RF.on('enfant:chatouille', () => { S.vu('chatouille'); if (++gratte >= 6) S.medaille('fou-rire'); });
      RF.on('enfant:fruit', () => S.vu('fruit'));
      RF.on('enfant:fruit-bauge', () => { S.vu('fruit'); nourri = Date.now(); });
      RF.on('festin:debut', () => { S.vu('festin'); if (Date.now() - nourri < 60000) S.medaille('cantine'); });
      RF.on('interface:menu', (e) => { if (e.ouvert) S.vu('menu'); });
      RF.on('profil:change', () => { S.vu('pelage'); if (++retouches >= 12) S.medaille('coiffeur'); });
      RF.on('rite', () => S.vu('rite'));
      RF.on('fusion', () => S.vu('fusion'));
      RF.on('naissance', () => S.vu('naissance'));
      RF.on('decouverte', () => S.vu('trouvaille'));
      S.chaque(1500, () => {
        const m = RF.monde;
        if (!m) return;
        monde(S, m.village, m);
        if (m.village !== 'refuge' && m.creatures.length > peuple) { peuple = m.creatures.length; S.record('village', peuple); }
      });
    },
    async creations(lire) {
      const r = lire(CLE);
      if (!r || !r.mondes) return [];
      return Object.keys(r.mondes).filter((v) => NOMS[v] && (r.mondes[v].creatures || []).length).map((v) => ({
        cle: v, nom: NOMS[v] + ' : ' + r.mondes[v].creatures.length + (r.mondes[v].creatures.length > 1 ? ' habitants' : ' habitant'), genre: 'objet',
        vignette: v === 'desert' ? image('#d9a86c', '#f4e3c8') : v === 'foret' ? image('#35503a', '#c9b79a') : image('#4a3428', '#e8c9a0'),
        date: r.cree || null
      }));
    }
  });
})();
