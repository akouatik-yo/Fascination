/* La Cathédrale de poche · les menus communs (../menu). La poignée de cuivre et les établis propres à un espace (bain,
   orgue, nuit) restent : ce sont les outils du module. Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const KC = window.KC, MENU = window.MENU, d = document;
  if (!KC || !KC.interface || !MENU) return;
  const UI = KC.interface;
  MENU.icone('tube', '<path d="M7 4h10l4 5-9 11L3 9zM3 9h18M7 4l5 16 5-16"/>');
  MENU.icone('miroirs', '<path d="M12 21L4 4M12 21l8-17M8 12l4-4 4 4"/>');
  MENU.icone('chambre', '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>');
  MENU.icone('promenade', '<path d="M8.5 15.5c-2.2 0-4-1.6-4-3.5s1.8-3.5 4-3.5c3.5 0 3.5 7 7 7 2.2 0 4-1.6 4-3.5s-1.8-3.5-4-3.5c-3.5 0-3.5 7-7 7z"/>');
  MENU.icone('orgue', '<path d="M5 20V8M9.5 20V4M14.5 20V6M19 20V10M3 20h18"/>');
  MENU.icone('nef', '<path d="M5 21V11c0-4 3-7 7-8 4 1 7 4 7 8v10zM12 7v14M5 13h14"/>');

  const e = () => KC.etat;
  const nuit = () => !!(KC.nuit && KC.nuit.actif);
  const orgue = () => !!(KC.orgue && KC.orgue.ouvert);
  const tube = () => e().espace === 'tube' && e().recul < 0.05 && !nuit();
  let N = null;
  const rafraichir = () => { if (N) N.rafraichir(); };
  const act = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);

  /* ── les lieux ── */
  const CHARGES = [['eclats', 'Le verre coulé', 'tube'], ['perles', 'Les perles', 'chambre'], ['huile', 'L’huile', 'verser'], ['doreur', 'Le doreur', 'soleil'], ['phosphore', 'Le phosphore', 'spectacle']];
  const ESPACES = [['nef', 'La nef', 'nef'], ['lanterne', 'La lanterne', 'soleil'], ['nuit', 'La nuit des verriers', 'spectacle'], ['bain', 'Le bain marbré', 'matiere'], ['neon', 'Le néon', 'neon'], ['orgue', 'L’orgue', 'orgue']]
    .filter((x) => ({ nef: KC.nef, lanterne: KC.lumiere, nuit: KC.nuit, bain: KC.bain, neon: KC.neon, orgue: KC.orgue })[x[0]]);
  MENU.icone('verser', '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>');
  MENU.icone('matiere', '<path d="M3 8c3-3 6 3 9 0s6-3 9 0M3 13c3-3 6 3 9 0s6-3 9 0M3 18c3-3 6 3 9 0s6-3 9 0"/>');
  const scene = () => (nuit() ? 'nuit' : orgue() ? 'orgue' : e().espace !== 'tube' ? e().espace : e().charge);
  function aller(id) {
    if (!KC.canvas) return setTimeout(() => aller(id), 150);
    if (N) N.fermerFeuille();
    if (nuit() && id !== 'nuit') KC.nuit.arreter();
    if (orgue() && id !== 'orgue') KC.orgue.fermer();
    if (CHARGES.some((c) => c[0] === id)) { UI.aller('tube'); KC.regler({ charge: id }); }
    else if (id === 'nuit') { if (!nuit()) KC.nuit.demarrer(0); }
    else if (id === 'orgue') { UI.aller('tube'); if (!orgue()) KC.orgue.ouvrir(); }
    else UI.aller(id);
    setTimeout(rafraichir, 0);
  }
  const lieux = () => ({ id: 'lieux', nom: 'Lieux', icone: 'lieux', type: 'choix',
    choix: CHARGES.concat(ESPACES).map((x) => ({ id: x[0], nom: x[1], icone: x[2] })), lire: scene, ecrire: aller });

  /* ── la rangée du bas ── */
  const feuille = (id, nom, icone, cle, nomFeuille) => act(id, nom, icone, () => { if (N) UI.feuilles[cle](); }, { actif: () => UI.feuille === nomFeuille });
  const revenir = () => act('tube', 'Au tube', 'tube', () => aller(e().charge));
  function bas() {
    if (e().ouvert) {
      const l = [act('refermer', 'Refermer', 'fermer', () => KC.regler({ ouvert: false }))];
      if (KC.ecorche) for (const [id, nom] of [['chambre', 'Chambre'], ['ecorche', 'Écorché']]) l.push({ id, nom, icone: id === 'chambre' ? 'chambre' : 'squelette', type: 'outil', lire: () => e().ouvert === id, ecrire: () => KC.regler({ ouvert: id }) });
      return l;
    }
    if (nuit()) return [act('arreter', 'Arrêter', 'fermer', () => { KC.nuit.arreter(); aller(e().charge); }), feuille('mouvements', 'Mouvements', 'spectacle', 'nuit', 'nuit'), lieux()];
    if (e().espace === 'neon' || e().espace === 'bain') return [revenir(), lieux()];
    if (e().recul > 0.95) {
      const liste = (KC.nef && KC.nef.boutons && KC.nef.boutons()) || [];
      const el = liste.map((b) => act('nef-' + b.id, b.nom, 'angles', () => { const x = KC.nef.boutons().find((y) => y.id === b.id); if (x) x.faire(); rafraichir(); }, { actif: () => !!b.actif }));
      return [revenir()].concat(el.length > 6 ? [{ id: 'regards', nom: 'Regards', icone: 'angles', type: 'groupe', elements: el }] : el, lieux());
    }
    return [
      feuille('verrerie', 'Verrerie', 'tube', 'verrerie', 'verre'),
      feuille('miroirs', 'Miroirs', 'miroirs', 'miroirs', 'miroirs'),
      act('ouvrir', 'Ouvrir', 'chambre', () => UI.basculerOuvert()),
      { id: 'promenade', nom: 'Promenade', icone: 'promenade', type: 'bascule', lire: () => e().promenade, ecrire: () => KC.regler({ promenade: !e().promenade }) },
      KC.nef && act('reculer', 'Reculer', 'nef', () => aller('nef')),
      lieux()].filter(Boolean);
  }
  const gauche = () => [
    KC.nuit && act('nuit', 'La Nuit', 'spectacle', () => UI.feuilles.nuit(), { actif: () => UI.feuille === 'nuit' }),
    KC.orgue && act('orgue', 'Orgue', 'orgue', () => { if (orgue()) KC.orgue.fermer(); else aller('orgue'); rafraichir(); }, { actif: orgue })
  ].filter(Boolean);

  /* ── les feuilles du module sont celles des menus ── */
  let ouverte = null, fini = null;
  KC.surFeuille = (nom, titre, corps, fermee) => {
    if (!N) return;
    N.fermerFeuille();
    ouverte = nom; fini = fermee;
    N.feuille({ id: 'kc-' + nom, titre, cote: 'gauche', contenu: (h) => { corps.classList.add('kc-dans-menu'); h.appendChild(corps); }, fermer: () => { const f = fini; fini = null; ouverte = null; if (f) f(); } });
  };
  KC.fermeFeuille = (nom) => { if (N && ouverte === nom) N.fermerFeuille(); };

  /* ── garder : les compositions du coffre ── */
  const S = KC.sauvegarde;
  async function garder() { const id = await UI.garder(); if (id) MENU.reussir(scene()); return id; }
  const fichier = d.createElement('input'); fichier.type = 'file'; fichier.accept = '.json,application/json'; fichier.hidden = true; d.body.appendChild(fichier);
  fichier.addEventListener('change', () => { const f = fichier.files[0]; fichier.value = ''; if (f) S.importer(f).then(() => UI.toast('Importé.'), (x) => UI.toast(x.message)); });

  N = MENU.creer({
    module: 'kaleidoscope', nom: 'La Cathédrale de poche', icone: 'miroirs',
    peau: { matiere: 'laiton', accent: '#d8ac5c', fond: '#1b110b', trait: '#f3e9d4' },
    vue: {
      zoom: { visible: tube, faire: (f) => { if (f < 1 && e().zoom <= 1.001) return aller('nef'); KC.regler({ zoom: Math.min(2.5, Math.max(1, e().zoom * f)) }); } },
      recentrer: { visible: () => !nuit(), faire: () => { KC.regler({ zoom: 1 }); aller(e().charge); } },
      photo: () => new Promise((ok) => KC.capturer(ok)),
      neon: { lire: () => e().espace === 'neon', ecrire: (v) => aller(v ? 'neon' : e().charge), visible: () => !!KC.neon },
      oeil: (cache) => { d.getElementById('kc-couche').style.visibility = cache ? 'hidden' : ''; }
    },
    son: KC.son && { muet: { lire: () => !!KC.son.muet, ecrire: (v) => { if (!!KC.son.muet !== v) KC.son.basculer(); } } },
    sauver: S ? {
      liste: async () => (await S.liste()).map((c) => ({ id: c.id, nom: c.nom, date: c.modifie, vignette: c.vignette && /^data:image\//.test(c.vignette) ? c.vignette : null })),
      enregistrer: garder,
      ouvrir: (id) => S.charger(id).then((ok) => { if (ok) { UI.aller('tube'); rafraichir(); } else UI.toast('Composition illisible.'); }),
      supprimer: (id) => S.supprimer(id),
      elements: [act('exporter', 'Exporter', 'emporter', () => S.exporter()), act('importer', 'Importer', 'reprendre', () => fichier.click())]
    } : undefined,
    reglages: [
      { id: 'jour', nom: 'Lumière du jour', icone: 'soleil', type: 'bascule', lire: () => e().fond !== 'noir', ecrire: () => KC.regler({ fond: e().fond === 'noir' ? 'jour' : 'noir' }) },
      act('aide', 'Gestes et crédits', 'aide', () => UI.feuilles.aide())
    ],
    manette: () => (tube() ? { stickD: { nom: 'Tourner le tube', bouger: (x, y, dt) => { if (Math.abs(x) > 0.05) KC.regler({ angle: e().angle + x * 2 * dt }); } } } : {}),
    gauche, bas, scene, aller
  });
  KC.surChange = () => setTimeout(rafraichir, 0);
})();
