/* La Compagnie du Grenier · les menus communs (../menu). Les commandes sont dans la coquille, l'atelier, le carnet, les cartes et les défis :
   ici on les range. Tableau « ancien → nouveau » : NOTES.md. */
(function (G) {
'use strict';
const GR = G.GR, MENU = G.MENU, d = G.document;
if (!GR || !MENU || !d) return;
const $ = (id) => d.getElementById(id);
const P = () => GR.page, A = () => GR.atelier;
const pret = () => !!(P() && P().ouvert && A() && GR.defis);
const lu = (k) => { try { return JSON.parse(localStorage.getItem('voyages.grenier.' + k)); } catch (e) { return null; } };
const scene = () => (lu('courant') === 'defi' && lu('defiId')) || 'grenier';
const enDefi = () => scene() !== 'grenier';

/* ───────── les dessins du grenier (même trait que les autres : 1,8 sur 24) ───────── */
const ic = MENU.icone;
ic('gr-main', '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V11V5.5a1.5 1.5 0 0 1 3 0V12V8.5a1.5 1.5 0 0 1 3 0V15c0 4-2.6 6.5-6.5 6.5-3.2 0-4.7-1.4-6.6-4.3L3.600 13.800c-.8-1.500 1-2.800 2.200-1.600z"/>');
ic('gr-voie', 'M5 21C5 12 12 14 13 3M11 21c0-7 7-8 8-18M5 17l6 1M7 13.5l6 2M10.5 10.500l6 2M12.500 6.500l6 1.500');
ic('gr-terrain', 'M2.5 19.500c4-9 7-9 10-3 2.500-5 6-5 9 3zM15 3.500l5 4-4.500 1.500-4-3zM13.500 7.500L8 14');
ic('gr-pieces', '<path d="M3.5 10.500h17v10h-17zM3.500 10.500l3-4h11l3 4M9.500 14h5"/><circle cx="8" cy="4.500" r="2.200"/><path d="M13 6l3-4.500L19 6"/>');
ic('gr-train', '<path d="M3 16h15V11h-6V5H4v11M12 11h-8M17 11V7h3v4M18 12.500l3.500 2.500v3H3v-2"/><circle cx="7" cy="19" r="2.200"/><circle cx="15.500" cy="19" r="2.200"/>');
ic('gr-gomme', 'M4 16L14 4l7 6-10 12H8zM4 16l4 6M8.500 10.500l7 6M11 22h10');
ic('gr-grue', 'M5 21V4h15M5 4l5 5M5 10l6-6M17 4v8M17 12c3 0 3 5 0 5s-2.500-2.500-2.500-2.500M2.500 21h9');
ic('gr-folie', 'M12 2l2.200 5 5.300-2.500-1.5 5.500 4.5 2.500-5 3 2 5.500-5.5-2.500L11.500 22l-2-4.800-5.500 2 3-5-4.5-3.700 5.5-.8-1-6 4.500 4zM12 9v4M12 16v.200');
ic('gr-cartes', '<path d="M3.500 6h11v13h-11zM14.500 9l5 1.200-2.500 10-4.5-1.100M6.500 12.500h5M9.500 10l2.500 2.500L9.500 15"/>');
ic('gr-banc', 'M3 11h18M5 11v9M19 11v9M7 11V8h6v3M13 9.500h4l1.500-4M9 8V4.500h2V8');
ic('gr-joue', '<path d="M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM8 14.500c2 3 6 3 8 0M9 9v1.500M15 9v1.500"/>');
ic('gr-regle', 'M4 8h10M18 8h2M4 16h3M11 16h9M14 5.500v5h4v-5zM7 13.500v5h4v-5z');
ic('gr-dirige', 'M5 3v18M19 3v18M5 7h14M5 12h14M5 17h14M8 5.500v3M11 5.500v3M15 10.500v3M9 15.500v3M12 15.500v3');
ic('gr-ciel', '<circle cx="9" cy="10" r="4"/><path d="M9 2.500v1.5M2.500 10H4M4.400 5.400l1 1M13.600 5.400l-1 1M9.500 20.500h8a3.500 3.500 0 0 0 .3-7 4.500 4.500 0 0 0-8.700.5 3.300 3.300 0 0 0 .4 6.500z"/>');
ic('gr-drapeau', 'M5 21.500V3M5 4h13l-3 4.500 3 4.500H5');
ic('gr-depart', 'M7 6v12M19 6l-9 6 9 6z');
ic('gr-nouveau', 'M4 20.500h16M7 17l3-13M17 17L14 4M8 12h8M19 4v5M16.500 6.500h5');
ic('gr-fichier', 'M6 3h8l4 4v14H6zM14 3v4h4M12 11v7M9 15l3 3 3-3');

/* ───────── petites commandes ───────── */
const fermerPages = () => { for (const s of ['#cn header button.rond', '#bc header button', '#df-fermer', '#tp-fermer']) { const b = d.querySelector(s); if (b) b.click(); } if (GR.cartesPage && GR.cartesPage.fermer) GR.cartesPage.fermer(); };
const outil = (id, nom, icone) => ({ id: 'outil-' + id, nom, icone, type: 'outil', lire: () => pret() && A().outil === id, ecrire: () => { fermerPages(); A().choisirOutil(id); } });
const agir = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);
const peut = () => (P().M ? P().M.peut() : { defaire: 0, refaire: 0 });
const annuler = () => agir('annuler', 'Annuler', 'annuler', () => P().annuler(), { inactif: () => !peut().defaire });
const refaire = () => agir('refaire', 'Refaire', 'refaire', () => P().refaire(), { inactif: () => !peut().refaire });
const lieux = { id: 'lieux', nom: 'Lieux', icone: 'lieux', type: 'choix', choix: [{ id: 'table', nom: 'La table' }, { id: 'tapis', nom: 'Le tapis' }, { id: 'piece', nom: 'Tout le grenier' }], lire: () => A().lieu(), ecrire: (v) => { fermerPages(); A().allerVoir(v); } };
const etage = () => (GR.cartesPage && GR.cartesPage.niveau ? GR.cartesPage.niveau() : 1);
const cartes = agir('cartes', 'Cartes', 'gr-cartes', () => GR.cartesPage.panneau(), { visible: () => etage() > 1 });
const grue = agir('grue', 'La grue', 'gr-grue', () => P().grue(), { visible: () => pret() && (P().enFolie() || P().appel), actif: () => !!P().appel });
const VUES = [{ id: 'libre', nom: 'D’ensemble' }, { id: 'cote', nom: 'De côté' }, { id: 'cabine', nom: 'Cabine' }, { id: 'fenetre', nom: 'Fenêtre' }, { id: 'poursuite', nom: 'Poursuite' }, { id: 'promenade', nom: 'Promenade' }];

/* la rangée du bas : ce qu'on peut faire sur l'écran en cours */
function bas() {
  if (!pret()) return [];
  const a = A(), e = a.etat();
  /* les pages (carnet, banc, défis, dépôt) : seulement ce qui sert là ; leurs propres boutons s'effacent alors (index.html, body.gr-outils) */
  const retour = agir('retour', 'Au grenier', 'fermer', () => { if (a.depotOuvert()) a.fermerDepot(); else fermerPages(); });
  const clic = (b) => { if (b) b.click(); };
  if (a.depotOuvert()) return [retour, agir('sur-la-voie', () => $('poser-train').textContent, 'gr-voie', () => clic($('poser-train')))];
  if ($('df-liste')) return [retour, agir('au-carnet', 'Carnet', 'carnet', () => { fermerPages(); GR.carnet.ouvrir(); })];
  if ($('bc')) return [retour].concat(Array.from(d.querySelectorAll('#bc footer button')).map((b, i, L) => (i < L.length - 2
    ? { id: 'banc-' + i, nom: b.textContent, icone: ['vitesse', 'gr-gomme', 'gr-terrain', 'gr-train', 'coude'][i], type: 'outil', lire: () => b.classList.contains('actif'), ecrire: () => b.click() }
    : i === L.length - 2 ? agir('banc-lance', () => b.textContent, 'gr-depart', () => b.click(), { visible: () => !b.hidden })
      : agir('banc-essayer', 'Essayer', 'lecture', () => b.click()))));
  if ($('cn')) {
    const onglets = d.querySelectorAll('#cn header button.gros');
    return [retour].concat([['decouvertes', 'Découvertes', 'carnet'], ['raretes', 'Raretés', 'fiches'], ['photos', 'Photos', 'photo']].map(([id, nom, ic], i) => (
      { id: 'carnet-' + id, nom, icone: ic, type: 'outil', lire: () => !!onglets[i] && onglets[i].classList.contains('actif'), ecrire: () => clic(onglets[i]) })),
    agir('carnet-defis', 'Défis', 'gr-drapeau', () => clic(onglets[3])));
  }
  if (e.conduit) return [
    { id: 'vue', nom: 'Vue', icone: 'camera', type: 'choix', choix: VUES, lire: () => a.etat().vue || 'libre', ecrire: (v) => a.voir(v) },
    agir('auto', 'Tout seul', 'reprendre', () => a.toutSeul()), agir('atelier-train', 'Atelier', 'atelier', () => a.atelierTrain()),
    agir('ranger-train', 'Ranger', 'emporter', () => a.rangerTrain()), annuler(), agir('lacher-train', 'Quitter', 'fermer', () => a.quitterConduite())];
  const J = enDefi() && GR.defis.jeu;
  if (J) return [
    agir('partir', 'Partir !', 'gr-drapeau', () => J.partir()),
    agir('au-depart', 'Au départ', 'gr-depart', () => J.auDepart()),
    outil('main', 'Main', 'gr-main'), outil('voie', 'Voie', 'gr-voie'), outil('terrain', 'Terrain', 'gr-terrain'), outil('poser', 'Pièces', 'gr-pieces'), outil('gomme', 'Gomme', 'gr-gomme'),
    annuler(),
    { id: 'plus', nom: 'Plus', icone: 'plus', type: 'groupe', elements: [
      agir('aide', 'Les étoiles', 'aide', () => J.aide()), outil('train', 'Trains', 'gr-train'), refaire(), lieux, cartes, grue,
      agir('quitter-defi', 'Quitter le défi', 'fermer', () => GR.defis.quitter())] }];
  return [outil('main', 'Main', 'gr-main'), outil('voie', 'Voie', 'gr-voie'), outil('terrain', 'Terrain', 'gr-terrain'), outil('poser', 'Pièces', 'gr-pieces'), outil('train', 'Trains', 'gr-train'), outil('gomme', 'Gomme', 'gr-gomme'),
    annuler(), Object.assign(refaire(), { visible: () => !!peut().refaire }), lieux, cartes, grue];
}

/* ───────── la manette (../manette) : les petites pièces du décor, et la conduite ───────── */
let gesteDe = null, gesteA = 0;
const choisie = () => { if (!pret()) return null; const id = A().etat().selection, o = id && P().M.objets[id]; return o || null; };
/* l'emprise au sol d'un objet, tourné comme il est */
const emprise = (o) => { const m = GR.modeles[o.modele], t = m && m.taille, e = typeof o.ech === 'number' ? o.ech : 1; if (!t) return { l: 0, p: 0 }; const c = Math.abs(Math.cos(o.ry || 0)), s = Math.abs(Math.sin(o.ry || 0)), a = t[0] * e, b = (t[2] == null ? t[0] : t[2]) * e; return { l: a * c + b * s, p: a * s + b * c }; };
const ecranDe = (o) => P().V.projeter(o.x, o.y, o.z);
if (G.MANETTE && G.MANETTE.atelier) G.MANETTE.atelier({
  id: 'grenier', nom: 'Le grenier',
  actif: () => pret() && !A().etat().conduit && !A().depotOuvert() && !d.querySelector('#cn,#bc,#df-liste'),
  choisie: () => { const o = choisie(); return o ? Object.assign({ id: o.id, x: o.x, y: o.y, z: o.z, sol: o.y, ry: (o.ry || 0) * 180 / Math.PI }, emprise(o)) : null; },
  voisins: () => { const o = choisie(); return o ? Object.values(P().M.objets).filter((q) => q.id !== o.id && q.support === o.support && !q.voie && !q.lie).map((q) => Object.assign({ x: q.x, y: q.y, z: q.z }, emprise(q))) : []; },
  axes: { gd: true, prof: true, hb: false, rot: 'y', taille: [0.6, 1.6] }, pas: { move: 1, fin: 0.25, rot: 15, taille: 0.1 }, vitesse: 14,
  bouger: (v) => {
    const o = choisie(), M = P().M; if (!o) return false;
    const c = {};
    if (v.dx || v.dz) {
      if (o.lie || o.voie) { P().toast('Cette pièce tient à la voie : elle ne glisse pas seule.'); return false; }
      const x = o.x + (v.dx || 0), z = o.z + (v.dz || 0);
      let S = M.supports[o.support];
      if (!S || !GR.dansSupport(S, x, z)) S = GR.supportSous(M, x, o.y + 2, z);
      if (!S) return false;
      Object.assign(c, { x, z, support: S.id, y: GR.hauteurSol(M, S.id, x, z) });
    }
    if (v.dry) c.ry = (((o.ry || 0) + v.dry * Math.PI / 180) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    if (v.taille) { const e = o.ech || 1; if (typeof e !== 'number') return false; c.ech = Math.min(1.6, Math.max(0.6, Math.round((e + v.taille) * 100) / 100)); if (c.ech === e) return false; }
    if (Date.now() - gesteA > 600) gesteDe = 'mt' + Date.now();
    gesteA = Date.now();
    const r = M.faire({ op: 'objet=', id: o.id, champs: c, geste: gesteDe });
    if (r.ok) P().V.surligner(o.id);
    return r.ok;
  },
  repere: () => { const a = P().V.camera.etat.az; return { droite: [Math.cos(a), -Math.sin(a)], fond: [-Math.sin(a), -Math.cos(a)] }; },
  projeter: (x, y, z) => { const p = P().V.projeter(x, y, z); return p && [p.x, p.y]; },
  valider: () => A().choisir(null),
  annuler: () => P().annuler(),
  copier: () => $('sel-copier').click(),
  jeter: () => $('sel-ranger').click(),
  cadrer: () => { const o = choisie(); if (o) P().V.camera.viser({ x: o.x, y: o.y, z: o.z, dist: 90 }, 0.8); },
  voisine: (sens) => {
    const o = choisie(); if (!o) return;
    const L = Object.values(P().M.objets).map((q) => ({ q, p: ecranDe(q) })).filter((e) => e.p && e.p.x > 0 && e.p.x < G.innerWidth && e.p.y > 0 && e.p.y < G.innerHeight).sort((a, b) => a.p.x - b.p.x || a.p.y - b.p.y);
    const i = L.findIndex((e) => e.q.id === o.id); if (L.length) A().choisir(L[(i + sens + L.length) % L.length].q.id);
  }
});
/* en conduite : RT accélère, LT freine, X siffle */
const curseur = (v) => { const m = $('manette'); m.value = v; m.dispatchEvent(new G.Event('input')); };
let allure = 0, freine = false;
const tirette = (sens) => (v, dt) => { const m = $('manette'); if (Math.abs(allure - +m.value) > 2) allure = +m.value; allure = Math.max(-100, Math.min(+m.max, allure + sens * v * dt * (sens < 0 ? 160 : 70))); freine = sens < 0; curseur(Math.round(allure)); };
const siffler = (type) => $('sifflet').dispatchEvent(new G.PointerEvent(type, { bubbles: true, pointerId: 990 }));
const manette = () => (pret() && A().etat().conduit ? {
  RT: { nom: 'Accélérer', tenir: tirette(1) },
  LT: { nom: 'Freiner', tenir: tirette(-1), lacher: () => { if (+$('manette').value < 0) { allure = 0; curseur(0); } } },
  X: { nom: 'Siffler', tenir: () => {}, faire: () => siffler('pointerdown'), lacher: () => siffler('pointerup') }
} : {});

/* la colonne de gauche : les grandes fonctions */
const cran = (n, icone) => ({ id: 'etage-' + n, nom: () => GR.textes.etages[n - 1].nom, icone, type: 'outil', lire: () => etage() === n, ecrire: () => { if (!GR.cartesPage) return; GR.cartesPage.etage(n); P().toast(GR.textes.etages[n - 1].bulle); } });
const gauche = () => (pret() ? [
  agir('carnet', 'Carnet', 'carnet', () => { if ($('cn')) return fermerPages(); fermerPages(); GR.carnet.ouvrir(); }, { marque: () => (GR.carnet.neuf ? '●' : '') }),
  agir('banc', 'Banc', 'gr-banc', () => { if ($('bc')) return fermerPages(); fermerPages(); GR.banc.ouvrir(P()); }, { visible: () => !!GR.banc }),
  cran(1, 'gr-joue'), cran(2, 'gr-regle'), cran(3, 'gr-dirige')] : []);

/* les réglages du module */
let choisirFichier = null;
function fichier() {
  if (!choisirFichier) { choisirFichier = d.createElement('input'); choisirFichier.type = 'file'; choisirFichier.accept = '.json,application/json'; choisirFichier.id = 'gr-fichier'; choisirFichier.hidden = true; d.body.appendChild(choisirFichier);
    choisirFichier.onchange = () => { const f = choisirFichier.files[0]; choisirFichier.value = ''; if (f) P().reprendre(f); }; }
  choisirFichier.click();
}
const reglages = [
  agir('ciel', 'Le ciel : heure et saison', 'gr-ciel', () => { N.fermerFeuille(); fermerPages(); if (GR.temps.ouvrir) GR.temps.ouvrir(); }),
  { id: 'folie', nom: 'N’importe quoi !', icone: 'gr-folie', type: 'bascule', lire: () => pret() && P().enFolie(), ecrire: (v) => P().folie(v), note: 'Manette à fond, virages coupés. La grue répare tout.' },
  agir('la-grue', 'La grue remet tout sur les rails', 'gr-grue', () => P().grue())
];
/* les réseaux : dans la feuille « Garder » */
const reseaux = [
  agir('nouveau', 'Repartir du réseau d’ouverture', 'gr-nouveau', () => P().nouveauReseau(null)),
  agir('vide', 'Grenier vide', 'plus', () => P().grenierVide()),
  agir('exporter', 'Exporter ce réseau', 'emporter', () => P().exporter()),
  agir('reprendre-fichier', 'Reprendre un fichier', 'gr-fichier', fichier)
];

function aller(id) {
  if (!pret()) return setTimeout(() => aller(id), 300);
  if (N) N.fermerFeuille();
  if (/^d\d\d$/.test(id)) { if (scene() !== id) GR.defis.lancer(id); }
  else if (enDefi()) GR.defis.quitter();
  else { fermerPages(); if (A().depotOuvert()) A().fermerDepot(); A().choisirOutil('main'); A().allerVoir('ouverture'); }
}

let volume = null;
const N = MENU.creer({
  module: 'grenier', nom: 'La Compagnie du Grenier', icone: 'gr-train',
  peau: { matiere: 'papier', accent: '#ffd23c', fond: '#fff4da', trait: '#2a1c2e' },
  vue: {
    zoom: (f) => { if (pret()) A().zoomer(f); },
    recentrer: () => { if (!pret()) return; fermerPages(); A().recentrer(); },
    photo: () => {
      if (!pret()) return null;
      P().V.dessiner(0); const s = $('gr-toile'), c = d.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); return c;
    },
    oeil: (cache) => d.body.classList.toggle('gr-nu', cache),
    neon: { visible: pret, natif: (oui) => P().V.neon(oui), regles: { liquide: .55 } }
  },
  son: {
    muet: { lire: () => !(P() && P().son), ecrire: (v) => P().sonner(!v) },
    volume: { lire: () => (volume != null ? volume : P() && P().S ? P().S.volume : 0.8), ecrire: (v) => { volume = v; if (P().S) P().S.volume = v; } }
  },
  temps: {
    pause: { lire: () => !!(P() && P().fige), ecrire: (v) => { P().fige = v; } },
    vitesse: { choix: [0.5, 1, 2], lire: () => (P() && P().vitesse) || 1, ecrire: (v) => { P().vitesse = v; } },
    chrono: () => { const J = enDefi() && GR.defis && GR.defis.jeu; return J ? J.arbitre.t : (P() && P().ecoule) || 0; },
    heure: () => (pret() && GR.temps.texte && P().M ? GR.temps.texte() : '')
  },
  reglages,
  sauver: {
    elements: reseaux,
    liste: () => P().reseaux().filter((r) => r.id !== 'defi').sort((a, b) => b.date - a.date).map((r) => ({ id: r.id, nom: r.nom + (r.id === lu('courant') ? ' (ici)' : ''), date: r.date })),
    enregistrer: () => { if (enDefi()) return N.toast('Quitte le défi pour garder ton réseau.'); N.toast(P().garder() ? 'Une copie est gardée.' : 'La mémoire de l’appareil est pleine.'); },
    ouvrir: (id) => { if (id !== lu('courant')) P().changerReseau(id); },
    supprimer: (id) => { if (id === lu('courant')) N.toast('Tu es dans ce réseau : ouvre-en un autre avant de le jeter.'); else P().oublier(id); }
  },
  gauche, bas, scene, aller, manette
});
GR.menu = N;
/* les palettes (pinceaux, caisse de pièces) ne se montrent que menu du bas ouvert : au repos, rien que les deux ronds */
const palettes = () => d.body.classList.toggle('gr-outils', N.ouvert.bas);
MENU.sur('ouvrir', palettes); MENU.sur('fermer', palettes);
})(typeof window !== 'undefined' ? window : globalThis);
