/* La Maison Patatras · l'écran titre et la maison en coupe (le menu). Les pièces éclairées ont leur machine ; on touche, la vue plonge, la pièce dit sa tâche.
   S'inscrit dans MP.jeu.ecrans : titre, maison (arg.piece : pièce à rouvrir). Coordonnées des pièces : celles de l'image 1672 × 941. */
(function () {
'use strict';
const R = globalThis, MP = R.MP, J = MP.jeu, U = MP.ui, el = U.el, bouton = U.bouton, icone = U.icone, borne = U.borne;
const IW = 1672, IH = 941;

J.ecrans.titre = function (racine) {
  const f = el('div', 'mp-fond-titre', racine); f.style.backgroundImage = 'url(' + MP.imagesJeu.titre + ')';
  const c = el('div', 'mp-enseigne', racine); el('small', null, c, 'La Maison'); el('b', null, c, 'PATATRAS'); el('span', null, c, 'Vingt mécanismes pour un geste de deux secondes.');
  bouton(c, { texte: 'Entrer', classe: 'mp-plaque mp-grande mp-vert', clic: () => J.aller('maison') });
  f.addEventListener('click', () => J.aller('maison'));
};

/* les pièces de la maison : rectangle dans l'image, nom, et ce qu'elles disent quand l'inventeur n'a pas fini */
const PIECES = [
  { id: 'grenier', nom: 'Le grenier', r: [62, 58, 786, 227], clip: '0% 92%, 14% 30%, 30% 0%, 100% 0%, 100% 100%, 0% 100%', vide: 'Promener un chapeau. Plans retrouvés dans une malle.' },
  { id: 'observatoire', nom: 'L’observatoire', r: [848, 72, 318, 213], clip: '0% 38%, 14% 6%, 40% 0%, 62% 8%, 80% 40%, 100% 66%, 100% 100%, 0% 100%', vide: 'Allumer une bougie avec un rayon de soleil. Il fait nuit.' },
  { id: 'chambre', nom: 'La chambre', r: [62, 312, 400, 156], vide: 'Réveiller l’oie. Il n’a pas osé.' },
  { id: 'bain', nom: 'La salle de bains', r: [465, 312, 308, 156], vide: 'Faire une bulle. Le siphon réfléchit encore.' },
  { id: 'bibliotheque', nom: 'La bibliothèque', r: [778, 312, 382, 156], vide: 'Tourner une page. Il en est au plan numéro 41.' },
  { id: 'entree', nom: 'L’entrée', r: [62, 500, 345, 194], vide: 'Refermer la porte. Elle résiste.' },
  { id: 'cuisine', nom: 'La cuisine', r: [412, 500, 390, 194], vide: 'Beurrer une tartine.' },
  { id: 'salon', nom: 'Le salon', r: [806, 500, 354, 194], vide: 'Donner du fromage à une souris. Presque.' },
  { id: 'cave', nom: 'La cave', r: [62, 728, 560, 190], haut: 1, vide: 'Repasser une chaussette. Douze chevaux-vapeur.' },
  { id: 'chaufferie', nom: 'La chaufferie', r: [630, 728, 530, 190], haut: 1, vide: 'La chaudière tousse. N’insiste pas.' },
  { id: 'jardin', nom: 'La serre', r: [1190, 290, 255, 398], clip: '0% 30%, 50% 0%, 100% 40%, 100% 100%, 0% 100%', dehors: 1, vide: 'Arroser une fleur. La fleur patiente.' },
  { id: 'atelier', nom: 'La cabane', r: [1494, 488, 160, 186], atelier: 1 }
];
/* les fenêtres de l'oie : [x, y, l, h] ; la première est celle où le peintre l'a mise */
const FENETRES = [null, [97, 322, 70, 112], [426, 508, 82, 88], [1064, 526, 46, 108], [1590, 546, 46, 62], [1286, 552, 78, 108]];

J.ecrans.maison = function (racine, arg) {
  arg = arg || {}; let ouverte = null; let voyage = arg.voyage || null;
  const cadre = el('div', 'mp-coupe', racine), img = el('img', null, cadre); img.src = MP.imagesJeu.maison; img.alt = 'La maison en coupe'; img.draggable = false;
  const zones = el('div', 'mp-zones', cadre);
  /* l'oie : jamais deux fois à la même fenêtre (ajoutée après les zones : elle reste éclairée) */
  const vu = U.lire('oie', -1), k = (vu + 1) % FENETRES.length; U.garder('oie', k);
  const pose = (e, r) => { e.style.left = (r[0] / IW * 100) + '%'; e.style.top = (r[1] / IH * 100) + '%'; e.style.width = (r[2] / IW * 100) + '%'; e.style.height = (r[3] / IH * 100) + '%'; };
  const machines = (p) => MP.machines.filter((m) => m.piece === p.id);
  const faites = U.lire('faites', {});
  for (const p of PIECES) {
    const L = machines(p), z = el('button', 'mp-zone' + (p.atelier ? ' mp-atelier-z' : L.length ? ' mp-allumee' : p.dehors ? '' : ' mp-eteinte'), zones); z.type = 'button'; pose(z, p.r); if (p.clip) z.style.clipPath = 'polygon(' + p.clip + ')'; z.setAttribute('aria-label', p.nom);
    if (p.atelier) el('span', 'mp-ecriteau mp-ecriteau-a', z, 'L’ATELIER');
    else if (L.length) { el('span', 'mp-ecriteau' + (p.haut ? ' mp-ecriteau-h' : ''), z, J.nomDe(L[0]) + (L.length > 1 ? '  +' + (L.length - 1) : '')); if (L.some((d) => faites[d.id])) el('i', 'mp-ruban', z, '★'); }
    z.addEventListener('click', (ev) => { ev.stopPropagation(); U.son('prise'); if (p.atelier && !L.length) J.aller('accueilAtelier'); else ouvrir(p); });
  }
  if (k === 0) { const o = el('img', 'mp-oie0', cadre); o.src = MP.imagesJeu.oie0; o.alt = ''; pose(o, [110, 150, 150, 125]); }
  else { const fen = el('div', 'mp-fenetre', cadre); pose(fen, FENETRES[k]); fen.addEventListener('click', (ev) => { ev.stopPropagation(); if (MP.son) try { MP.son.oie(Math.random() < 0.5 ? 'honk' : 'soupir'); } catch (e) { /* muette */ } o.src = MP.imagesJeu['oie-sourcil']; }); const o = el('img', null, fen); o.src = MP.imagesJeu[k % 2 ? 'oie-the' : 'oie-face']; o.alt = ''; }
  /* la pièce ouverte : la vue plonge, une fiche dit la tâche */
  const fiche = el('div', 'mp-fiche', racine); fiche.hidden = true;
  const barre = el('div', 'mp-barre-maison', racine);
  bouton(barre, { icone: 'marteau', texte: 'L’Atelier', classe: 'mp-plaque mp-grande mp-vert', clic: () => J.aller('accueilAtelier') });
  bouton(barre, { icone: 'lecture', texte: 'Tout regarder', classe: 'mp-plaque mp-grande mp-tout', clic: () => J.aller('maison', { voyage: { L: visite(), i: 0 } }) });
  bouton(barre, { icone: 'carnet', texte: 'Mes machines', classe: 'mp-plaque mp-grande', clic: () => J.aller('mesMachines') });
  U.boutonSon(barre);

  let base = { x: 0, y: 0, l: 0, h: 0 };
  function placer() {
    const W = innerWidth, H = innerHeight, sc = Math.min(Math.max(W / IW, H / IH), Math.min(W / 1590, H / 885)), l = IW * sc, h = IH * sc;
    base = { x: (W - l) / 2 - (l > W ? 6 * sc : 0), y: h < H ? 0 : (H - h) / 2, l, h }; Object.assign(cadre.style, { left: base.x + 'px', top: base.y + 'px', width: l + 'px', height: h + 'px' });
    zoomer();
  }
  function zoomer() {
    if (!ouverte) { cadre.style.transform = 'none'; return; }
    const W = innerWidth, H = innerHeight, r = ouverte.r, sc = base.l / IW, libre = W * (voyage ? 1 : 0.6), k = borne(Math.min(libre * 0.94 / (r[2] * sc), H * (voyage ? 0.78 : 0.86) / (r[3] * sc)), 1.3, 3.4);
    let tx = libre / 2 - (base.x + (r[0] + r[2] / 2) * sc * k), ty = H / 2 - (base.y + (r[1] + r[3] / 2) * sc * k);
    tx = borne(tx, libre - base.x - base.l * k, -base.x); /* au bord droit, la fiche couvre ce que l'image ne remplit pas */ ty = borne(ty, H - base.y - base.h * k, -base.y);
    cadre.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + k + ')';
  }
  function fermer() { if (!ouverte) return; ouverte = null; fiche.hidden = true; racine.classList.remove('mp-dedans'); zoomer(); }
  function ouvrir(p) {
    ouverte = p; racine.classList.add('mp-dedans'); zoomer(); fiche.innerHTML = ''; fiche.hidden = false; fiche.style.animation = 'none'; void fiche.offsetWidth; fiche.style.animation = '';
    bouton(fiche, { icone: 'croix', nom: 'Fermer', classe: 'mp-rond mp-fermer', clic: fermer });
    el('small', null, fiche, p.nom); const L = machines(p);
    const construire = () => bouton(fiche, { icone: 'marteau', texte: 'Construire la mienne', classe: 'mp-plaque mp-vert', clic: () => J.aller('accueilAtelier') });
    if (!L.length) { el('p', 'mp-tache', fiche, p.vide); el('p', 'mp-mot', fiche, '« Pas fini. Ne touchez à rien. » ☕'); construire(); return; }
    let def = L[0];
    if (L.length > 1) { const o = el('div', 'mp-onglets', fiche); L.forEach((d, i) => bouton(o, { texte: J.nomDe(d), classe: 'mp-onglet' + (i ? '' : ' mp-actif'), clic: (e, b) => { def = d; o.querySelectorAll('.mp-b').forEach((x) => x.classList.remove('mp-actif')); b.classList.add('mp-actif'); titre.textContent = J.nomDe(d); tache.textContent = J.tacheDe(d); mot.textContent = '« ' + d.mot + ' »'; } })); }
    const titre = el('h2', null, fiche, J.nomDe(def)), tache = el('p', 'mp-tache', fiche, J.tacheDe(def)), mot = el('p', 'mp-mot', fiche, '« ' + def.mot + ' »');
    bouton(fiche, { icone: 'lecture', texte: 'Regarder', classe: 'mp-plaque mp-grande mp-vert mp-regarder', clic: () => J.aller('spectacle', { def }) });
    const r = el('div', 'mp-trois', fiche);
    if (def.reparer) bouton(r, { icone: 'marteau', texte: 'Réparer', classe: 'mp-plaque', clic: () => J.aller('atelier', { mode: 'reparer', def }) });
    if (def.saboter) bouton(r, { icone: 'main', texte: 'Saboter', classe: 'mp-plaque mp-rouge', clic: () => J.aller('atelier', { mode: 'saboter', def }) });
    bouton(r, { icone: 'doubler', texte: 'Copier', nom: 'Copier dans l’atelier', classe: 'mp-plaque', clic: () => J.aller('atelier', { mode: 'copie', def }) });
    if (p.atelier) construire();
  }
  /* ── la machine 13 : par la porte d'entrée, quand on en a vu six ; la cave s'allume alors ── */
  const vues = Object.keys(U.lire('vues', {})).filter((id) => MP.machines.some((q) => q.id === id)).length, grande = (MP.grandes || [])[0];
  if (grande) {
    const ouverteP = vues >= 3, porte = el('button', 'mp-zone mp-porte' + (ouverteP ? ' mp-porte-ouverte' : ''), zones); porte.type = 'button'; pose(porte, [86, 540, 72, 140]); porte.setAttribute('aria-label', 'La porte d’entrée');
    el('span', 'mp-sonnette', porte, ouverteP ? 'SONNE !' : vues + ' / 3');
    if (ouverteP) { zones.querySelectorAll('.mp-eteinte').forEach((z) => z.classList.remove('mp-eteinte')); }
    porte.addEventListener('click', (ev) => { ev.stopPropagation(); U.son('prise'); if (!ouverteP) { annoncer('La porte d’entrée', 'Elle s’ouvrira quand tu auras vu trois machines (' + vues + ' sur 3).', 3.2); return; } ouvrirGrande(); });
  }
  const affiche = el('div', 'mp-affiche', racine); affiche.hidden = true; let tAffiche = 0;
  function annoncer(titre, texte, d) { affiche.innerHTML = ''; el('b', null, affiche, titre); if (texte) el('span', null, affiche, texte); affiche.hidden = false; affiche.style.animation = 'none'; void affiche.offsetWidth; affiche.style.animation = ''; tAffiche = d || 3; }
  function ouvrirGrande() {
    const p = PIECES.find((q) => q.id === 'entree'); ouverte = p; racine.classList.add('mp-dedans'); zoomer(); fiche.innerHTML = ''; fiche.hidden = false; fiche.style.animation = 'none'; void fiche.offsetWidth; fiche.style.animation = '';
    bouton(fiche, { icone: 'croix', nom: 'Fermer', classe: 'mp-rond mp-fermer', clic: fermer }); el('small', null, fiche, 'Toute la maison'); el('h2', null, fiche, grande.nom); el('p', 'mp-tache', fiche, grande.tache || ''); if (grande.mot) el('p', 'mp-mot', fiche, '« ' + grande.mot + ' »');
    const jouer = (G, mode13) => J.aller('spectacle', { grande: G, def: G, mode13, retour: () => J.aller('maison') });
    bouton(fiche, { icone: 'lecture', texte: 'Sonner', classe: 'mp-plaque mp-grande mp-vert mp-regarder', clic: () => jouer(grande) });
    const r = el('div', 'mp-trois', fiche);
    if (grande.reparer) bouton(r, { icone: 'marteau', texte: 'Réparer', classe: 'mp-plaque', clic: () => jouer(J.grandeReparation(), 'reparation') });
    if (grande.saboter) bouton(r, { icone: 'main', texte: 'Saboter', classe: 'mp-plaque mp-rouge', clic: () => { fiche.innerHTML = ''; bouton(fiche, { icone: 'croix', nom: 'Fermer', classe: 'mp-rond mp-fermer', clic: fermer }); el('h2', null, fiche, 'Une seule petite chose'); grande.saboter.forEach((q, i) => bouton(fiche, { texte: '« ' + q.promesse + ' »', classe: 'mp-plaque mp-grande', clic: () => jouer(MP.grandeSabotee(grande, i), 'sabotage') })); } });
    if (grande.reparer && grande.reparer.mot) el('small', null, fiche, grande.reparer.mot);
  }

  /* ── « Tout regarder » : la vue va d'une pièce à l'autre, chaque machine se joue, puis on revient ── */
  function visite() { const ordre = ['entree', 'cuisine', 'salon', 'bibliotheque', 'bain', 'chambre', 'grenier', 'observatoire', 'jardin', 'atelier', 'cave', 'chaufferie']; return ordre.flatMap((id) => MP.machines.filter((q) => q.piece === id)).map((q) => q.id); }
  let tVoyage = [];
  function voyager() {
    const v = voyage, def = MP.machines.find((q) => q.id === v.L[v.i]), p = def && PIECES.find((q) => q.id === def.piece), avant = v.i > 0 && MP.machines.find((q) => q.id === v.L[v.i - 1]), pa = avant && PIECES.find((q) => q.id === avant.piece);
    if (!def || !p) { voyage = null; annoncer('Fin de la visite', 'La maison est encore debout. Presque.', 4); return; }
    racine.classList.add('mp-voyage'); if (pa) { ouverte = pa; cadre.style.transition = 'none'; zoomer(); void cadre.offsetWidth; cadre.style.transition = ''; }
    tVoyage.push(setTimeout(() => { ouverte = p; cadre.style.transitionDuration = '1.5s'; zoomer(); annoncer(J.nomDe(def), J.tacheDe(def), 9); }, pa ? 350 : 500));
    tVoyage.push(setTimeout(() => J.aller('spectacle', { def, tournee: v }), pa ? 2900 : 3200));
  }
  function arreterVoyage() { if (!voyage) return; tVoyage.forEach(clearTimeout); tVoyage = []; voyage = null; racine.classList.remove('mp-voyage'); cadre.style.transitionDuration = ''; affiche.hidden = true; ouverte = null; zoomer(); }
  /* le toucher qui arrête la visite n'ouvre rien */
  let avale = 0; racine.addEventListener('pointerdown', (e) => { if (voyage) { e.stopPropagation(); e.preventDefault(); avale = performance.now() + 600; arreterVoyage(); } }, true); racine.addEventListener('click', (e) => { if (performance.now() < avale) { e.stopPropagation(); e.preventDefault(); avale = 0; } }, true);

  /* la maison vit : la vapeur des cheminées, et la souris qui file d'un bout à l'autre d'un étage */
  for (const [x, y, t] of [[150, 44, 0], [805, 22, 2.1]]) for (let i = 0; i < 3; i++) { const v = el('i', 'mp-vapeur', cadre); pose(v, [x - 16, y - 16, 32, 32]); v.style.animationDelay = (t + i * 1.3) + 's'; }
  let tSouris = 2.5;
  function souris() {
    if (ouverte || !cadre.isConnected) return; const sens = Math.random() < 0.5 ? 1 : -1, y = [462, 690, 916][Math.floor(Math.random() * 3)], o = el('img', 'mp-souris', cadre); o.src = MP.imagesJeu[Math.random() < 0.7 ? 'souris-court' : 'souris-fromage']; o.alt = ''; pose(o, [0, y - 48, 90, 48]);
    const a = sens > 0 ? 66 : 1070, b = sens > 0 ? 1070 : 66, pas = []; for (let i = 0; i <= 10; i++) pas.push({ left: ((a + (b - a) * i / 10) / IW * 100) + '%', transform: 'scaleX(' + sens + ') translateY(' + (i % 2 ? -3 : 0) + 'px)' });
    const an = o.animate(pas, { duration: 4200, easing: 'linear' }); an.onfinish = () => o.remove();
  }
  racine.addEventListener('click', fermer); fiche.addEventListener('click', (e) => e.stopPropagation()); barre.addEventListener('click', (e) => e.stopPropagation());
  cadre.style.transition = 'none'; placer(); void cadre.offsetWidth; cadre.style.transition = '';
  if (voyage) voyager();
  if (arg.piece) { const p = PIECES.find((q) => q.id === arg.piece); if (p) setTimeout(() => ouvrir(p), 30); }
  return { taille: placer, quitter() { tVoyage.forEach(clearTimeout); }, image(dt) { if (tAffiche > 0) { tAffiche -= dt; if (tAffiche <= 0) affiche.hidden = true; } tSouris -= dt; if (tSouris <= 0) { tSouris = 6 + Math.random() * 6; souris(); } } };
};
MP.PIECES_MAISON = PIECES;
})();
