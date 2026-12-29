/* Profils · Le Cristal : lit __cr (le lieu et son banc) ; plaques gardées dans le coffre « cristal ». */
(function () {
  'use strict';
  /* le coffre du noyau : liste(module) rend des résumés, lire(module, id) la création entière */
  const plaques = async (coffre) => {
    if (!coffre) return [];
    const l = await coffre.liste('cristal');
    return Promise.all([].concat(l || []).map(async (e) => ({ e, d: ((await coffre.lire('cristal', e.id)) || {}).donnees || {} })));
  };
  const image = () => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#16213a"/><path d="M32 8v48M11 20l42 24M53 20L11 44" stroke="#d6ecff" stroke-width="3"/></svg>');
  const LIEUX = [['rebord', 'La cabane', 'Tout est posé sur le rebord'], ['flocon', 'Le flocon', 'Il pousse'], ['vitre', 'La vitre', 'Le givre gagne'], ['cuve', 'La cuve', 'Plus froid que la glace, et liquide'], ['pierre', 'Les pierres', 'Un caillou fermé'], ['jardin', 'Le jardin de cristaux', 'Des verres et un germe'], ['lanterne', 'La lanterne', 'Des plaques sur le mur']];
  PF.module('cristal', {
    nom: 'Le Cristal',
    decouvertes: LIEUX.map(([id, nom, indice]) => ({ id, nom, groupe: 'Autour de la fenêtre', indice })).concat([
      { id: 'pose', nom: 'Un flocon arrivé', groupe: 'Patience', indice: 'Laisse-le finir sa chute' },
      { id: 'geode', nom: 'Le secret du caillou', groupe: 'Les pierres', indice: 'Ce qui est fermé s’ouvre' },
      { id: 'dedans', nom: 'À l’intérieur', groupe: 'Les pierres', indice: 'Entre' },
      { id: 'plaque', nom: 'Une plaque au cabinet', groupe: 'Souvenirs', indice: 'Garde une forme sur du verre' },
      { id: 'hiver', nom: 'Un hiver', groupe: 'Souvenirs', indice: 'Le spectacle' }
    ]),
    medailles: [
      { id: 'geode', nom: 'C’était donc ça', texte: 'A ouvert un caillou sans le casser (enfin, presque).', secret: true },
      { id: 'collection', nom: 'Vitrier des flocons', texte: 'A rangé cinq plaques au cabinet.' },
      { id: 'mains', nom: 'Les mains au chaud', texte: 'A trouvé la chaufferette au milieu de tout ce froid.', secret: true }
    ],
    records: [{ id: 'plaques', nom: 'Le cabinet le plus fourni', unite: 'plaques', sens: 'plus' }],
    suivre(S) {
      let spie = false, avant = '', pose = 0;
      S.chaque(1100, () => {
        const G = window.__cr, CR = window.CR;
        if (!G) return;
        if (!spie && CR.plaques) {
          spie = true;
          S.espionner(CR.plaques, 'ajouter', () => { S.vu('plaque'); const n = S.compter('plaques'); S.record('plaques', n); if (n >= 5) S.medaille('collection'); });
        }
        if (CR.spectacle && document.body.classList.contains('cr-spectacle')) { S.vu('hiver'); return; }
        const id = G.id;
        if (!id) return;
        pose = id === avant ? pose + 1 : 0; avant = id;
        if (pose >= 3) S.vu(id);
        const i = G.instance;
        if (!i || !i.etat) return;
        if (id === 'flocon') { const e = i.etat(); if (e && e.phase >= 0.995) S.vu('pose'); }
        if (id === 'pierre') { const e = i.etat(); if (e && e.vue && e.vue !== 'caillou') { S.vu('geode'); S.medaille('geode'); } if (e && e.vue === 'dedans') S.vu('dedans'); }
        if (id === 'cuve' && i.reglages && i.reglages().some((r) => r.cle === 'objet' && r.valeur === 'poche')) S.medaille('mains');
      });
      if (S.demande) {
        let fait = false;
        S.chaque(900, async () => {
          const G = window.__cr, CR = window.CR;
          if (fait || !G || !CR.plaques || !G.id) return;
          fait = true;
          try {
            await CR.plaques.charger();
            const c = window.COFFRE && await window.COFFRE.creer({ cle: 'cristal', version: 1 }).lire(String(S.demande).replace(/^cristal\//, ''));
            if (c && c.donnees) G.aller('lanterne', 'plaque', c.donnees);
          } catch (e) { /* la cabane reste ouverte */ }
          S.fini();
        });
      }
    },
    async creations(lire, coffre) {
      return (await plaques(coffre)).filter((x) => x.d.carte && !x.d.essai).map(({ e, d }) => ({ cle: e.id, nom: d.nom || e.nom || 'Plaque', genre: 'objet', vignette: e.vignette || image(), date: d.date || e.cree || null }));
    }
  });
})();
