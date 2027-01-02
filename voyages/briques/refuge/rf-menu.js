/* Le refuge vivant · les menus communs (../menu). Le menu qui s'ouvre sur une créature par appui long reste (rf-toucher.js) ;
   tout le reste passe ici. Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  /* après la mise en route de l'interface (elle attend la page) : son retour d'Android passe alors sous celui des menus */
  const brancher = () => {
  const RF = window.RF, MENU = window.MENU;
  if (!RF || !RF.ui || !RF.ui.api || !MENU) return;
  const A = RF.ui.api, S = A.S, $ = (s) => document.querySelector(s);
  for (const n of ['village', 'fruit', 'pluie', 'etoile', 'lune', 'soleil', 'film', 'maison']) MENU.icone('rf-' + n, RF.ui.trace(n));
  MENU.icone('rf-bauge', '<path d="M3 12h18c0 5-4 8-9 8s-9-3-9-8Z"/><circle cx="8.500" cy="10" r="2"/><circle cx="13" cy="9" r="2.200"/>');

  const reg = () => RF.etat.racine.reglages;
  const village = () => (RF.monde ? RF.monde.village : 'refuge');
  const dehors = () => village() !== 'refuge';
  const page = () => !!((RF.carnet && RF.carnet.estOuvert()) || (RF.atelier && RF.atelier.estOuvert()));
  const NOMS = { refuge: 'Le refuge', desert: 'Les grès', foret: 'Les terriers' };
  const villages = () => ({ id: 'villages', nom: 'Villages', icone: 'rf-maison', type: 'choix', choix: Object.entries(NOMS).map(([id, nom]) => ({ id, nom })), lire: village, ecrire: aller });
  const vue = (id, nom, icone, faire) => ({ id, nom, icone, type: 'outil', lire: () => S.vue === id, ecrire: () => { RF.ui.clic(); A.fermerFiche(); faire(); } });
  const geste = (id, type, nom, icone, visible) => ({ id, nom, icone, type: 'action', visible, inactif: () => A.auRepos(type), faire: () => { A.geste(type); N.rafraichir(); } });
  function bas() {
    if (page()) return [];
    const nuit = { id: 'nuit', nom: () => (A.nuit() ? 'Le jour' : 'La nuit'), icone: () => (A.nuit() ? 'rf-soleil' : 'rf-lune'), type: 'action', faire: () => { RF.ui.clic(); A.basculerNuit(); N.rafraichir(); } };
    if (!dehors()) return [nuit, villages()];
    return [
      vue('village', 'Village', 'rf-village', () => A.changerVue('village')),
      vue('bauge', 'Bauge', 'rf-bauge', () => A.changerVue('bauge', { position: S.decor && S.decor.bauge && S.decor.bauge.centre })),
      geste('fruit', 'fruit-bauge', 'Un fruit', 'rf-fruit', () => S.vue === 'bauge'),
      geste('pluie', 'pluie', 'Pluie', 'rf-pluie'),
      geste('lucioles', 'lucioles', 'Lucioles', 'rf-etoile', () => A.nuit()),
      nuit,
      { id: 'realisateur', nom: 'Promenade', icone: 'rf-film', type: 'bascule', lire: () => !!S.realisateur, ecrire: () => { RF.ui.clic(); A.basculerRealisateur(!S.realisateur); } },
      villages()
    ];
  }

  /* ── aller à un village : attendre que le refuge soit prêt ── */
  let voulu = null, essai = 0;
  function aller(id) {
    N.fermerFeuille();
    voulu = id;
    clearInterval(essai);
    const tenter = () => {
      if (!RF.monde || !S.decor) return;
      clearInterval(essai);
      if (RF.monde.village !== voulu) RF.ui.allerA(voulu);
      N.rafraichir();
    };
    essai = setInterval(tenter, 200);
    tenter();
  }

  /* ── les réglages du refuge ── */
  let aConfirmer = null;
  const oublier = (v) => ({
    id: 'oublier-' + v, icone: 'corbeille', type: 'action',
    nom: () => (aConfirmer === v ? 'Vraiment ? Touche encore' : 'Oublier ' + NOMS[v].toLowerCase()),
    visible: () => !!(RF.etat.racine && RF.etat.racine.mondes[v]),
    faire: () => {
      if (aConfirmer !== v) { aConfirmer = v; return; }
      aConfirmer = null; const ici = village() === v; RF.etat.oublier(v); if (ici) aller('refuge');
    }
  });
  function apropos(h) {
    const d = document.createElement('div');
    for (const t of ['Des petites boules de poils qui vivent en familles, inventent leurs coutumes et se parlent dans leur propre langue. Écoute-les : il n’y a pas de traduction, c’est en regardant et en écoutant longtemps qu’on finit par les comprendre.',
      'Dans les villages, à vitesse normale, une journée dure une minute et demie. Le refuge reste au jour doré.',
      'Crédits : three.js (licence MIT, © les auteurs de three.js). Tout le reste (créatures, décors, sons, pictogrammes) est fait maison.']) { const p = document.createElement('p'); p.textContent = t; d.appendChild(p); }
    h.appendChild(d);
  }
  const lireFichier = () => {
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json';
    f.addEventListener('change', () => { const x = f.files && f.files[0]; if (!x) return; x.text().then((t) => { RF.etat.importer(t); N.toast('Fichier ouvert.'); aller('refuge'); }).catch(() => N.toast('Ce fichier ne contient pas de refuge.')); });
    f.click();
  };
  const ecrireFichier = () => {
    RF.etat.sauver();
    if (window.SOCLE && window.SOCLE.exporter) { window.SOCLE.exporter(RF.etat.exporter(), 'refuge-vivant.json', 'application/json'); return; }
    const url = URL.createObjectURL(new Blob([RF.etat.exporter()], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = 'refuge-vivant.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  let secondes = 0, ici = null;
  setInterval(() => { if (document.hidden) return; if (village() !== ici) { ici = village(); secondes = 0; } else if (!S.pause) secondes++; S.menuOuvert = !!(N && (N.ouvert.bas || N.ouvert.haut)); }, 1000);

  let N = null;
  /* ouvert tout droit sur un village (#scene=…, depuis le manoir) : un seul « retour » en sort */
  { const x = /(?:^#|&)scene=(desert|foret)\b/.exec(location.hash); if (x) RF.porte = x[1]; }
  N = MENU.creer({
    module: 'refuge', nom: 'Le refuge vivant', icone: 'rf-maison',
    peau: { matiere: 'bois', accent: '#f2b6a0', fond: '#2c241c', trait: '#f8ecd8' },
    vue: { photo: () => { RF.ui.photo(); }, oeil: (cache) => document.body.classList.toggle('cache', cache) },
    son: { muet: { lire: () => !reg().son, ecrire: (v) => A.son(!v) } },
    temps: {
      pause: { lire: () => !!S.pause, ecrire: (v) => A.basculerPause(v) },
      vitesse: { choix: [{ id: 0.5, nom: 'Lente' }, { id: 1, nom: 'Normale' }, { id: 3, nom: 'Rapide' }], lire: () => reg().vitesse, ecrire: (v) => { reg().vitesse = v; if (RF.monde) RF.monde.temps.vitesse = v; RF.etat.sauver(); } },
      chrono: () => secondes,
      heure: () => (dehors() ? 'Jour ' + Math.floor(RF.monde.temps.jour) : '')
    },
    sauver: { elements: [
      { id: 'exporter', nom: 'Enregistrer un fichier', icone: 'emporter', type: 'action', faire: ecrireFichier },
      { id: 'importer', nom: 'Ouvrir un fichier', icone: 'plus', type: 'action', faire: lireFichier }
    ] },
    reglages: [
      { id: 'habitants', nom: 'Habitants d’un nouveau village', icone: 'rf-village', type: 'curseur', min: 10, max: 24, pas: 1, lire: () => Math.min(24, reg().habitants), ecrire: (v) => { reg().habitants = +v; RF.etat.sauver(); }, texte: (v) => String(Math.round(v)) },
      { id: 'photohd', nom: 'Photo en haute définition', icone: 'photo', type: 'bascule', lire: () => !!reg().photoHD, ecrire: () => { reg().photoHD = !reg().photoHD; RF.etat.sauver(); } },
      oublier('desert'), oublier('foret'),
      { id: 'apropos', nom: 'À propos', icone: 'aide', type: 'feuille', titre: 'Le refuge vivant', contenu: apropos }
    ],
    gauche: [{ id: 'carnet', nom: 'Carnet', icone: 'carnet', type: 'action', actif: () => !!(RF.carnet && RF.carnet.estOuvert()), faire: () => {
      if (!RF.carnet) return;
      if (RF.carnet.estOuvert()) RF.carnet.fermer(); else { RF.ui.clic('ouvrir'); A.fermerFiche(); if (RF.atelier && RF.atelier.estOuvert()) RF.atelier.fermer(); RF.carnet.ouvrir(); }
      N.rafraichir();
    } }],
    bas, scene: village, aller
  });
  RF.ui.reglages = () => { N.ouvrir('haut'); N.actionner('reglages'); };
  RF.ui.quandChange = () => N.rafraichir();

  /* les réglages généraux commandent l'image, les mouvements et l'écran allumé */
  const suivre = (v) => {
    const r = reg();
    r.qualite = v.qualite === 'eco' ? 'reduite' : v.qualite === 'beau' ? 'fine' : 'auto';
    r.mouvementReduit = !!v.calme || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    r.ecranAllume = v.veille !== false;
    document.body.classList.toggle('reduit', r.mouvementReduit);
    if (S.moteur) { if (S.moteur.qualite) S.moteur.qualite(r.qualite); if (S.moteur.reglages) S.moteur.reglages({ mouvementReduit: r.mouvementReduit }); }
    A.majVeille();
  };
  MENU.sur('general', suivre);
  suivre(MENU.general.lire());
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', brancher); else brancher();
})();
