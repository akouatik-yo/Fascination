/* L'Herbier de l'infini · les menus communs (../menu). Les outils des ateliers restent déclarés par les ateliers (ctx.outils) :
   la rangée du bas les actionne. Tableau « ancien → nouveau » : NOTES.md. */
(function (g) {
  'use strict';
  const H = g.HERB, MENU = g.MENU;
  if (!H || !H.commandes || !MENU) return;
  const C = H.commandes, I = H.interface, M = H.moteur;
  MENU.icone('tourbillon', '<path d="M12 12a2 2 0 1 1 2 2 4 4 0 1 1-4-4 6 6 0 1 1 6 6 8 8 0 0 1-12-6"/>');
  MENU.icone('matieres', '<path d="M12 3a9 9 0 1 0 0 18c2 0 2-1.500 1.500-2.500s0-2 1.500-2h3c2 0 3-1.500 3-3.500 0-5.500-4-10-9-10z"/><circle cx="7.500" cy="11" r="1"/><circle cx="10.500" cy="7.500" r="1"/><circle cx="15.500" cy="8" r="1"/>');
  MENU.icone('epingle', '<path d="M9 3h6l-1 6 3 4H7l3-4zM12 13v8"/>');
  MENU.icone('feuille', '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-15 14zM5 19l9-9"/>');

  let N = null;
  const rafraichir = () => { if (N) N.rafraichir(); };
  const act = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);
  const julia = () => { const v = M && M.vue(); return !!v && v.fam === 'J'; };
  const voyage = () => !!M && !C.courant && M.mode === 'voyage';
  const explore = () => !!M && !C.courant && M.mode !== 'voyage';

  /* ── les lieux ── */
  const ATELIERS = H.ateliers.tous().filter((a) => !a.cache).map((a) => ({ id: a.id, nom: a.nom }));
  const DESSINS = { fougere: 'feuille', flamme: 'spectacle', papier: 'atelier', cyano: 'soleil', livre: 'carnet', chou: 'recentrer', jeux: 'hasard' };
  const scene = () => C.courant || (voyage() ? 'voyage' : julia() ? 'julia' : 'explorer');
  function aller(id) {
    if (N) N.fermerFeuille();
    if (id === 'voyage' || id === 'explorer' || id === 'julia') {
      if (!M) return;
      I.fermerAtelier();
      if (id === 'voyage') { if (M.mode !== 'voyage') M.voyage.demarrer({ a: M.voyage.etat.t || 0 }); else M.voyage.reprendre(); }
      else { M.explorer(); if (id === 'julia') C.carteJulia(); else if (julia()) M.famille('M'); }
    } else I.ouvrirAtelier(id);
    setTimeout(rafraichir, 0);
  }
  const lieux = () => ({ id: 'lieux', nom: 'Lieux', icone: 'lieux', type: 'choix',
    choix: (M ? [{ id: 'voyage', nom: 'Le grand voyage', icone: 'spectacle' }, { id: 'explorer', nom: 'Explorer', icone: 'guider' }, { id: 'julia', nom: 'La carte de Julia', icone: 'tourbillon' }] : [])
      .concat(ATELIERS.map((a) => ({ id: a.id, nom: a.nom, icone: DESSINS[a.id] }))), lire: scene, ecrire: aller });

  /* ── la rangée du bas ── */
  const ICONES = [[/règles|courbes|réglages/i, 'reglages'], [/image/i, 'photo'], [/planche/i, 'feuille'], [/livre|sommaire/i, 'carnet'], [/‹|−/, 'precedent'], [/›|\+/, 'suivant'],
    [/découvrir/i, 'hasard'], [/garder/i, 'sauver'], [/reprendre/i, 'reprendre'], [/plonger/i, 'approcher'], [/triangle/i, 'triptyque'], [/insoler/i, 'soleil'], [/spécimen/i, 'lieux'], [/toute/i, 'recentrer'], [/fiche/i, 'aide'], [/vert|ivoire|songe/i, 'matieres']];
  const idOutil = (t) => 'hb-' + t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace('−', 'moins').replace('+', 'plus').replace('‹', 'avant').replace('›', 'apres').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const bouton = (nom) => Array.from(C.outils.children).find((b) => b.textContent === nom);
  function outils() {
    return Array.from(C.outils.children).map((b) => {
      const nom = b.textContent, i = ICONES.find((x) => x[0].test(nom));
      return act(idOutil(nom), nom, i ? i[1] : 'outils', () => { const x = bouton(nom); if (x) x.click(); rafraichir(); },
        nom === 'Triangles' ? { actif: () => { const x = bouton(nom); return !!x && x.classList.contains('actif'); } } : null);
    });
  }
  function bas() {
    if (C.courant) return [act('retour', () => (C.retourVers ? 'Revenir' : M ? 'Retour' : 'Accueil'), 'annuler', () => { N.fermerFeuille(); C.reculer(); }), lieux()].concat(outils()).slice(0, 9);
    if (!M) return [lieux()];
    const matieres = act('matieres', 'Matières', 'matieres', () => bascule('Les matières', C.matieres));
    if (voyage()) return [act('explorer', 'Explorer', 'guider', () => { N.fermerFeuille(); M.explorer(); I.toast('Un doigt déplace, deux doigts plongent, double toucher approche'); rafraichir(); }), matieres, lieux()];
    return [
      act('voyage', 'Voyage', 'spectacle', () => aller('voyage')),
      act('surprendre', 'Surprends-moi', 'hasard', () => M.surprendre()),
      act('julia', 'Julia', 'tourbillon', () => bascule('La carte de Julia', C.carteJulia), { actif: () => ouverte === 'La carte de Julia' }),
      matieres,
      act('epingles', 'Épingles', 'epingle', () => bascule('Les lieux', C.lieux)),
      act('planche', 'À la planche', 'feuille', () => C.confierVue()),
      lieux()];
  }

  /* ── les feuilles du module sont celles des menus ── */
  let ouverte = null, suite = null;
  H.surFeuille = (titre, corps, fermeture) => {
    if (!N) return;
    N.fermerFeuille();
    suite = fermeture || null; ouverte = titre;
    N.feuille({ id: 'hb', titre, cote: 'droite', contenu: (h) => { h.appendChild(corps); }, fermer: () => { const f = suite; suite = null; ouverte = null; if (f) f(); } });
  };
  H.fermeFeuille = () => { if (!N || !ouverte) return false; N.fermerFeuille(); return true; };
  const bascule = (titre, faire) => { if (ouverte === titre) N.fermerFeuille(); else faire(); };

  /* ── garder : les épingles et les planches du livre ── */
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#10365f"/><path d="M32 58C31 40 34 24 42 8M33 46q-10-2-16-10M34 36q10-1 14-9M35 28q-8-3-11-10" stroke="#dce8f4" stroke-width="3" fill="none"/></svg>');
  const epingles = () => H.stock.lire('epingles', []) || [];
  const pages = () => (H.livre && H.livre.pages()) || [];
  function epingler() {
    const l = epingles();
    l.unshift({ nom: 'Découverte ' + (l.length + 1), vue: M.vue() });
    H.stock.ecrire('epingles', l.slice(0, 24)); I.toast('Endroit épinglé'); MENU.reussir(julia() ? 'julia' : 'explorer');
  }
  const sauver = {
    liste: () => epingles().map((p, i) => ({ id: 'epingle:' + i, nom: p.nom || 'Découverte', vignette }))
      .concat(pages().filter((p) => p.poses && p.poses.length && !String(p.id).startsWith('demo')).map((p) => ({ id: 'livre:' + p.id, nom: p.titre || 'Planche', vignette, date: p.date || null }))),
    enregistrer: () => {
      const at = C.courant;
      if (!at) return M ? epingler() : I.toast('Rien à garder ici');
      const nom = { cyano: 'Au livre', flamme: 'Garder', fougere: 'À la planche', papier: 'À la planche' }[at], b = nom && bouton(nom);
      if (!b) return I.toast('Ici, rien à garder : épingle un lieu en explorant');
      b.click(); if (at === 'cyano') MENU.reussir('livre');
    },
    ouvrir: (id) => {
      if (id.startsWith('epingle:')) { const p = epingles()[+id.slice(8)]; if (p && M) { I.fermerAtelier(); M.explorer(); M.allerA(H.copie(p.vue), { duree: 5 }); } }
      else I.ouvrirAtelier('livre', { page: Math.max(0, pages().findIndex((p) => 'livre:' + p.id === id)) });
      rafraichir();
    },
    supprimer: (id) => {
      if (!id.startsWith('epingle:')) return I.toast('Une planche se retire depuis sa fiche, dans le livre');
      const l = epingles(); l.splice(+id.slice(8), 1); H.stock.ecrire('epingles', l);
    }
  };

  /* ── gauche et réglages ── */
  let fichier = null;
  function musique() {
    if (!fichier) {
      fichier = H.h('input', { type: 'file', accept: 'audio/*', class: 'cache', onchange: (e) => { if (!e.target.files[0]) return; if (!H.son.actif) H.son.basculer(); H.son.ecouter(e.target.files[0], M); I.toast('Le voyage suit ta musique'); rafraichir(); } });
      document.body.appendChild(fichier);
    }
    fichier.click();
  }
  const regl = () => (M && M.reglages) || {};
  const gauche = () => [
    { id: 'ateliers', nom: 'Ateliers', icone: 'atelier', type: 'choix', choix: ATELIERS.map((a) => ({ id: a.id, nom: a.nom, icone: DESSINS[a.id] })), lire: () => C.courant, ecrire: aller },
    act('livre', 'Le livre', 'carnet', () => aller('livre')),
    M && { id: 'musique', nom: 'Ma musique', icone: 'son', type: 'groupe', elements: [act('choisir-musique', 'Voyager sur ma musique', 'son', musique),
      act('arreter-musique', 'Arrêter la musique', 'fermer', () => H.son.ecouter(null), { visible: () => !!H.son.musique })] },
    M && { id: 'expert', nom: 'Expert', icone: 'expert', type: 'groupe', elements: [{ id: 'diagnostic', nom: 'Diagnostic (relevé)', icone: 'calculer', type: 'bascule', lire: () => !!regl().hud, ecrire: (v) => M.regler({ hud: v }) }] }
  ].filter(Boolean);
  const reglages = (M ? [
    { id: 'miroir', nom: 'Miroirs', icone: 'deux', type: 'choix', choix: [{ id: 0, nom: 'Sans miroir' }, { id: 2, nom: '2' }, { id: 3, nom: '3' }, { id: 4, nom: '4' }, { id: 6, nom: '6' }], lire: () => regl().miroir || 0, ecrire: (v) => M.regler({ miroir: v }) },
    { id: 'drost', nom: 'Spirale sans fin', icone: 'tourbillon', type: 'bascule', lire: () => !!regl().drost, ecrire: (v) => M.regler({ drost: v }) }
  ] : []).concat([{ id: 'aide', nom: 'Aide', icone: 'aide', type: 'action', faire: () => { N.fermerFeuille(); C.aide(); } }]);

  N = MENU.creer({
    module: 'herbier', nom: 'L’Herbier de l’infini', icone: 'feuille',
    peau: { matiere: 'papier', accent: '#e6c272', fond: '#14161f', trait: '#f3ecdc' },
    vue: {
      zoom: { visible: explore, faire: (f) => M.zoomer(f) },
      recentrer: { visible: explore, faire: () => M.remonter({ duree: 3 }) },
      photo: { visible: () => !!M && !C.courant, faire: () => { I.toast('Je calcule une grande image…'); return M.photo({ largeur: 3000 }); } },
      oeil: (cache) => document.body.classList.toggle('hb-cache', cache)
    },
    son: {
      muet: { lire: () => !H.son.actif, ecrire: (v) => { if (v === H.son.actif) H.son.basculer(); } },
      volume: { lire: () => H.son.volume, ecrire: (v) => H.son.regler(v) }
    },
    temps: M ? {
      pause: { visible: voyage, lire: () => !!M.voyage.etat.enPause, ecrire: (v) => { if (!!M.voyage.etat.enPause !== v) M.voyage.basculer(); rafraichir(); } },
      vitesse: { visible: voyage, choix: [0.5, 1, 1.5, 2], lire: () => regl().vitesse || 1, ecrire: (v) => M.regler({ vitesse: v }) },
    } : undefined,
    sauver, reglages, gauche, bas,
    manette: M ? () => (C.courant ? {} : { stickD: { nom: 'Se déplacer', bouger: (x, y, dt) => { if (Math.hypot(x, y) > 0.05) M.deplacer(-x * 600 * dt, -y * 600 * dt); } } }) : undefined,
    scene, aller
  });
  H.surChange = () => setTimeout(rafraichir, 0);
  if (M) {
    M.sur('mode', H.surChange);
    const finesse = (v) => M.regler({ qualite: v.qualite === 'eco' || v.qualite === 'beau' ? v.qualite : 'auto' });
    MENU.sur('general', finesse); finesse(MENU.general.lire());
  }
  let trouvailles = H.stock.lire('trouvailles', 0);
  setInterval(() => { const n = H.stock.lire('trouvailles', 0); if (n > trouvailles) MENU.reussir('jeux'); trouvailles = n; }, 2000);
})(window);
