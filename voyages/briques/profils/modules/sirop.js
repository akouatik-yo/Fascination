/* Profils · La Lettre dans le sirop : lit __si (la coquille) ; planches gardées dans le coffre « sirop ». */
(function () {
  'use strict';
  /* le coffre du noyau : liste(module) rend des résumés, lire(module, id) la création entière */
  const planches = async (coffre) => {
    if (!coffre) return [];
    const l = await coffre.liste('sirop');
    return Promise.all([].concat(l || []).map(async (e) => ({ e, d: ((await coffre.lire('sirop', e.id)) || {}).donnees || {} })));
  };
  const CUVES = [['lettre', 'La lettre', 'Une manivelle'], ['deux-lettres', 'Les deux lettres', 'Une seule différence'], ['sillage', 'L’allée de tourbillons', 'Un galet dans le courant'], ['rivieres', 'Les deux rivières', 'Elles s’enroulent'], ['champignons', 'Les champignons d’encre', 'Le lourd tombe'], ['aquarium', 'L’aquarium', 'Une goutte'], ['presse', 'La presse', 'Du papier sur l’instant']];
  PF.module('sirop', {
    nom: 'La Lettre dans le sirop',
    decouvertes: CUVES.map(([id, nom, indice]) => ({ id, nom, groupe: 'Les cuves', indice })).concat([
      { id: 'perdu', nom: 'Plus rien à lire', groupe: 'Le mystère de la lettre', indice: 'Tourne, tourne' },
      { id: 'retrouve', nom: 'La lettre revient', groupe: 'Le mystère de la lettre', indice: 'Et si l’on tournait à l’envers ?' },
      { id: 'planche', nom: 'Une page dans le petit livre', groupe: 'Souvenirs', indice: 'Tire une feuille et garde-la' },
      { id: 'spectacle', nom: 'Le grand spectacle des encres', groupe: 'Souvenirs', indice: 'Dix minutes à regarder' }
    ]),
    medailles: [
      { id: 'touille', nom: 'Ça ne prendra jamais', texte: 'A tourné la manivelle au-delà du raisonnable.' },
      { id: 'magie', nom: 'Sans les mains', texte: 'A retrouvé un mot que tout le monde croyait perdu.', secret: true },
      { id: 'dix', nom: 'Bibliothèque collante', texte: 'A relié dix planches, toutes un peu sucrées.', secret: true }
    ],
    records: [{ id: 'tours', nom: 'La lettre la plus emmêlée', unite: 'tours', sens: 'plus' }],
    suivre(S) {
      let haut = 0, quand = 0;
      /* le fil des annonces est court : un record au plus toutes les 15 s */
      const record = (id, v) => { if (v > haut && Date.now() - quand > 15000) { haut = v; quand = Date.now(); S.record(id, v); } };
      let spie = false, avant = '', pose = 0, perdu = false;
      /* la cuve s'ouvre en faisant tourner la lettre toute seule : rien ne compte avant qu'une main ait tourné */
      let joue = false, depart = null;
      const tourne = () => { try { const G = window.__si; return G.app.banc() === 'lettre' ? G.instance.etat().cuves[0].phi / (2 * Math.PI) : null; } catch (e) { return null; } };
      document.addEventListener('pointerdown', () => { depart = tourne(); }, true);
      for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { const t = tourne(); if (depart !== null && t !== null && Math.abs(t - depart) > 0.25) joue = true; depart = null; }, true);
      S.chaque(1500, () => {
        const G = window.__si, SI = window.SI;
        if (!G || !G.app) return;
        if (!spie && SI.livre && SI.livre.ajouter) {
          spie = true;
          S.espionner(SI.livre, 'ajouter', () => { S.vu('planche'); if (S.compter('planches') >= 10) S.medaille('dix'); });
        }
        if (SI.spectacle && SI.spectacle.actif()) { S.vu('spectacle'); return; }
        const b = G.app.banc();
        pose = b === avant ? pose + 1 : 0; avant = b;
        if (pose >= 2) S.vu(b);
        const i = G.instance;
        if (b === 'lettre' && i && i.etat) {
          const c = i.etat().cuves;
          const tours = c && c[0] ? Math.abs(c[0].phi) / (2 * Math.PI) : 0;
          if (!joue) return;
          if (tours >= 2.5) { S.vu('perdu'); perdu = true; record('tours', Math.floor(tours)); }
          if (tours >= 8) S.medaille('touille');
          if (perdu && tours < 0.05) { S.vu('retrouve'); S.medaille('magie'); perdu = false; }
        }
      });
      if (S.demande) {
        let fait = false;
        S.chaque(900, async () => {
          const G = window.__si, SI = window.SI;
          if (fait || !G || !window.COFFRE) return;
          fait = true;
          try {
            const c = await window.COFFRE.creer({ cle: 'sirop', version: 1 }).lire(String(S.demande).replace(/^sirop\//, ''));
            const d = c && c.donnees;
            if (d && d.serre) {
              const etat = d.serre.json ? JSON.parse(d.serre.json) : JSON.parse(await new Response(new Blob([SI.noyau.decoder(d.serre.gz)]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
              G.app.rouvrir(Object.assign({}, d, { etat }));
            }
          } catch (e) { /* la cuve reste comme elle est */ }
          S.fini();
        });
      }
    },
    async creations(lire, coffre) {
      return (await planches(coffre)).filter((x) => x.d.image).map(({ e, d }) => ({ cle: e.id, nom: e.nom || d.titre || 'Planche', genre: 'image', vignette: e.vignette || d.image, date: d.date || e.cree || null }));
    }
  });
})();
