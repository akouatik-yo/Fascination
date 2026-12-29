/* Fracas — fc-atelier.js : ton montage, au doigt. Objets, matières, liens, but, boules ; essayer, revenir, enregistrer, échanger.
 *  La brique « bac à sable » (objets au sol en 2D, sa propre physique) n'a pas convenu : ici les objets sont ceux du moteur,
 *  empilés en hauteur et reliés. On en garde les principes : clichés pour annuler / refaire, liste de sauvegardes, export JSON.
 *  FC.atelier.{ ouvrir, doc, niveau(mode), poser(type, x, z, y), lier(type, a, b), essayer, revenir, importer(obj), exporter } */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  const MAX = 48;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const cm = (x) => Math.round(x * 100) / 100;

  const FAMILLES = [
    ['Bois', ['caisse', 'petite-caisse', 'planche', 'poutre', 'tonneau', 'table', 'tabouret', 'chaise', 'domino', 'quille', 'echelle', 'bascule', 'rampe', 'etagere', 'piquet']],
    ['Verre', ['aquarium', 'bocal', 'vase', 'bouteille', 'coupe', 'coupe-cristal', 'plateau-verre', 'vitre', 'miroir', 'ampoule']],
    ['Eau, huile, sable', ['seau', 'bassine', 'bassin', 'marmite', 'bonbonne', 'bidon-huile', 'jarre-huile', 'sac-sable', 'silo', 'tas-sable', 'bain-mousse']],
    ['Feu', ['bougie', 'brasero', 'foyer', 'lampe', 'baril', 'dynamite', 'poudre-trainee', 'boite-feux', 'fusee', 'bouilloire', 'chaudiere']],
    ['Courant', ['prise', 'pile', 'cable', 'bobine', 'electro-aimant', 'aimant', 'ventilateur', 'moteur', 'resistance', 'bouton', 'levier']],
    ['Lourd et malin', ['boulet', 'bille', 'enclume', 'piano', 'cloche', 'moulin', 'engrenage', 'trampoline', 'ressort', 'tapis', 'chariot', 'ballon', 'ballon-helium', 'montgolfiere']],
    ['Murs', ['brique', 'mur', 'socle', 'paroi', 'porte', 'porte-metal', 'grille', 'potence', 'crochet']],
    ['Mou et froid', ['carton', 'grand-carton', 'journal', 'livre', 'coussin', 'matelas', 'eponge', 'savon', 'gateau', 'gateau-anniversaire', 'bloc-glace', 'bonhomme-neige']],
    ['Trésors et témoins', ['coffre', 'cle', 'couronne', 'statue', 'oeuf', 'cible', 'cage', 'canard', 'nain', 'vautour', 'poisson', 'poule', 'souris', 'pingouin', 'chat', 'momie', 'robot']],
  ];
  const MATIERES = [['bois', 'Bois'], ['carton', 'Carton'], ['verre', 'Verre'], ['ceramique', 'Céramique'], ['metal', 'Métal'], ['pierre', 'Pierre'], ['glace', 'Glace'], ['neige', 'Neige'], ['caoutchouc', 'Caoutchouc'], ['platre', 'Plâtre'], ['gateau', 'Gâteau'], ['or', 'Or']];
  const LIENS = [['corde', 'Corde', 'Touche l’objet à suspendre, puis un autre objet… ou le vide au-dessus.'], ['charniere', 'Charnière', 'Touche l’objet qui doit pivoter, puis son support (ou le vide).'], ['tuyau', 'Tuyau', 'Touche le récipient plein, puis celui qui reçoit.'], ['fil', 'Fil', 'Touche la source de courant, puis l’objet à alimenter.'], ['meche', 'Mèche', 'Touche le départ du feu, puis l’arrivée.']];
  const BUTS = [['libre', 'Juste pour voir', 'Aucun but : tu casses, tu regardes.'], ['casser', 'Tout casser', 'Au moins neuf objets sur dix.'], ['cible-casser', 'Casser la cible', 'Marque une ou plusieurs cibles.'], ['cible-toucher', 'Toucher la cible', 'Une boule doit la toucher.'], ['cible-allumer', 'Allumer la cible', 'Elle doit prendre feu.']];

  const neuf = () => ({ format: 'fracas-atelier', v: 1, nom: 'Mon montage', decor: 'theatre', objets: [], liens: [], munitions: { boule: 5, bombe: 2, braise: 1 }, but: 'libre' });

  /* ───── le montage devient un niveau ───── */
  function niveau(doc, mode) {
    const objets = doc.objets.map((o) => {
      const d = { id: o.id, type: o.type, x: o.x, y: o.y, z: o.z };
      for (const k of ['ry', 'rz', 'matiere']) if (o[k]) d[k] = o[k];
      if (o.cloue) d.fixe = true;
      if (o.feu) { d.feu = 1; d.temp = 600; }
      if (o.mouille) d.mouille = .85;
      if (o.gele) { d.gele = 1; d.temp = -20; }
      return d;
    });
    const n = { id: 'atelier', atelier: mode, nom: doc.nom || 'Mon montage', decor: doc.decor || 'theatre', phrase: (BUTS.find((b) => b[0] === doc.but) || BUTS[0])[1], objets, liens: doc.liens.map((l) => Object.assign({}, l)), munitions: Object.assign({}, doc.munitions), buts: [], temoins: [], vue: { x: 0, y: 1.75, l: 12.4, h: 5.4, tangage: .17 } };
    const cibles = doc.objets.filter((o) => o.cible).map((o) => o.id);
    if (doc.but === 'casser') { const ids = doc.objets.filter((o) => !o.cloue && !((FC.types[o.type] || {}).fixe || (FC.types[o.type] || {}).temoin || (FC.types[o.type] || {}).solidite === Infinity)).map((o) => o.id); if (ids.length) n.buts.push({ type: 'casser', objets: ids, faut: Math.max(1, Math.ceil(ids.length * .9)), texte: 'Casser presque tout' }); }
    else if (doc.but === 'cible-casser' && cibles.length) n.buts.push({ type: 'casser', objets: cibles, texte: cibles.length > 1 ? 'Casser les cibles' : 'Casser la cible' });
    else if (doc.but === 'cible-toucher') cibles.forEach((id) => n.buts.push({ type: 'toucher', objet: id, texte: 'Toucher la cible' }));
    else if (doc.but === 'cible-allumer') cibles.forEach((id) => n.buts.push({ type: 'allumer', objet: id, texte: 'Allumer la cible' }));
    const ep = doc.objets.filter((o) => o.epargne).map((o) => o.id);
    if (ep.length && n.buts.length) n.epargner = ep;
    if (!n.buts.length) { n.libre = true; n.sansJuge = true; }
    if (mode === 'plan') { n.calage = 0; n.munitions = {}; n.buts = []; n.epargner = undefined; n.libre = true; n.sansJuge = true; }
    return n;
  }

  /* un fichier reçu est relu champ par champ : rien n'est pris tel quel */
  function relire(d) {
    if (!d || d.format !== 'fracas-atelier' || !Array.isArray(d.objets)) return null;
    const n = neuf(), vus = new Set(), nombre = (v, a, b) => (Number.isFinite(+v) ? cm(borne(+v, a, b)) : 0);
    n.nom = String(d.nom || 'Montage reçu').slice(0, 40);
    if (FC.decors ? Object.prototype.hasOwnProperty.call(FC.decors, d.decor) : typeof d.decor === 'string') n.decor = d.decor;
    for (const o of d.objets.slice(0, MAX)) {
      if (!o || !Object.prototype.hasOwnProperty.call(FC.types, o.type) || o.type.charAt(0) === '_') continue;
      let id = String(o.id || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20); if (!id || vus.has(id)) id = 'x' + vus.size; vus.add(id);
      const q = { id, type: o.type, x: nombre(o.x, -6.3, 6.3), y: nombre(o.y, 0, 7), z: nombre(o.z, -3.8, 2.4) };
      if (o.ry) q.ry = nombre(o.ry, -180, 180); if (o.rz) q.rz = nombre(o.rz, -180, 180);
      if (o.matiere && Object.prototype.hasOwnProperty.call(FC.matieres, o.matiere)) q.matiere = o.matiere;
      for (const k of ['cloue', 'feu', 'mouille', 'gele', 'cible', 'epargne']) if (o[k]) q[k] = 1;
      n.objets.push(q);
    }
    (Array.isArray(d.liens) ? d.liens.slice(0, 40) : []).forEach((l, i) => {
      if (!l || !LIENS.some((x) => x[0] === l.type) || !vus.has(l.a)) return;
      const q = { id: 'l' + i, type: l.type, a: l.a };
      if (l.b && vus.has(l.b) && l.b !== l.a) q.b = l.b;
      else if (Array.isArray(l.monde)) q.monde = [nombre(l.monde[0], -7, 7), nombre(l.monde[1], 0, 9), nombre(l.monde[2], -4, 3)];
      else if (l.type !== 'charniere') return;
      if (l.type === 'corde') { q.pa = [0, .5, 0]; if (l.longueur) q.longueur = nombre(l.longueur, .1, 9); }
      if (l.type === 'charniere') q.axe = 'z';
      n.liens.push(q);
    });
    n.munitions = {};
    for (const k in d.munitions || {}) if (FC.munitions[k]) { const v = Math.round(nombre(d.munitions[k], 0, 20)); if (v) n.munitions[k] = v; }
    if (!Object.keys(n.munitions).length) n.munitions = { boule: 5 };
    if (BUTS.some((b) => b[0] === d.but)) n.but = d.but;
    return n;
  }
  FC.atelier = { relire, niveau, neuf, FAMILLES };

  if (typeof document === 'undefined' || !FC.jeu || !FC.ui) return;

  const J = FC.jeu, { el, bouton, lire, garder, livre } = FC.ui;
  let doc = relire(lire('atelier-brouillon', null)) || neuf();
  const pile = [], refaits = [];
  let etat = null;            // l'éditeur ouvert : { ui, choisi, lien, depuis, famille, pose, z, n }
  const dernier = () => J.m && J.niveau && J.niveau.atelier === 'plan';
  const cliche = () => JSON.stringify(doc);
  const noter = () => { pile.push(cliche()); if (pile.length > 80) pile.shift(); refaits.length = 0; };
  const sauver = () => garder('atelier-brouillon', doc);
  const objet = (id) => doc.objets.find((o) => o.id === id);
  const nomDe = (type) => { const n = (FC.types[type] || {}).nom || type; return n.charAt(0).toUpperCase() + n.slice(1); };
  const dire = (t) => { if (!etat) return; etat.aide.textContent = t; etat.aide.classList.add('fc-vu'); clearTimeout(etat.tAide); etat.tAide = setTimeout(() => etat && etat.aide.classList.remove('fc-vu'), 3400); };

  /* ───── le monde du plan : on ne le fait jamais avancer, on le retouche ───── */
  function retirerDuMonde(id) {
    const m = J.m, o = m.parId.get(id); if (!o) return;
    m.objets = m.objets.filter((x) => x !== o); m.parId.delete(id); m.parNum.delete(o.num);
    const v = J.s.objets.get(id); if (v && FC.retirerObjet) { FC.retirerObjet(v, J.s); J.s.objets.delete(id); }
  }
  function mettreAuMonde(q) {
    const m = J.m, d = niveau({ objets: [q], liens: [], munitions: {}, but: 'libre' }, 'test').objets[0];
    retirerDuMonde(q.id);
    try { m._creer(d); } catch (e) { console.warn(e); }
  }
  function refaireLiens() {
    const m = J.m; m.liens.length = 0;
    for (const l of doc.liens) { try { m._lier(Object.assign({}, l)); } catch (e) { console.warn(e); } }
    m._bouts();
  }
  function rafraichir(id) { mettreAuMonde(objet(id)); refaireLiens(); }
  function toutReposer() { for (const o of J.m.objets.slice()) retirerDuMonde(o.id); for (const q of doc.objets) mettreAuMonde(q); refaireLiens(); if (J.s.effets) J.s.effets.vider(); }
  function deplacer(q) {
    const o = J.m.parId.get(q.id); if (!o) return;
    o.x = o.x0 = q.x; o.z = o.z0 = q.z; o.y = o.y0 = q.y + o.ey;
    J.m._bouts();
  }

  /* ───── poser, choisir, déplacer ───── */
  const demi = (q) => { const o = J.m && J.m.parId.get(q.id); if (o) return [o.ex, o.ey, o.ez]; const t = (FC.types[q.type] || {}).taille || [.5, .5, .5]; return [t[0] / 2, t[1] / 2, t[2] / 2]; };
  const fixeDeNature = (q) => q.cloue || (FC.types[q.type] || {}).fixe;
  /* la hauteur du support sous (x, z) : ce qui se chevauche s'empile, sauf ce qui est suspendu plus haut
     que la base visée, ou un meuble sous lequel on peut se glisser */
  function appui(q, x, z, vise) {
    const [ex, ey, ez] = demi(q); let h = 0;
    for (const a of doc.objets) {
      if (a.id === q.id) continue;
      const [bx, by, bz] = demi(a);
      if (Math.abs(a.x - x) > (ex + bx) * .8 || Math.abs(a.z - z) > (ez + bz) * .8 || a.y > vise + .3) continue;
      const haut = a.y + by * 2;
      if ((FC.types[a.type] || {}).forme === 'compose' && vise + ey < a.y + by && ey * 2 < by * 1.7) continue;
      if (haut > h) h = haut;
    }
    return cm(h);
  }
  const pendu = (q) => doc.liens.some((l) => l.type === 'corde' && l.a === q.id);
  function viser(px, py) {
    const r = J.s.rayon(px, py);
    let mieux = null, t0 = 1e9;
    for (const o of J.m.objets) {
      let t1 = 0, t2 = 1e9, ok = true;
      for (const [c, k, e] of [[o.x, 'x', o.ex], [o.y, 'y', o.ey], [o.z, 'z', o.ez]]) {
        const h = Math.max(e, .22), a = (c - h - r.o[k]) / r.d[k], b = (c + h - r.o[k]) / r.d[k];
        t1 = Math.max(t1, Math.min(a, b)); t2 = Math.min(t2, Math.max(a, b)); if (t1 > t2) { ok = false; break; }
      }
      if (ok && t1 < t0) { t0 = t1; mieux = o; }
    }
    return mieux;
  }
  const surPlan = (px, py, z) => { const r = J.s.rayon(px, py), t = (z - r.o.z) / r.d.z; return { x: r.o.x + r.d.x * t, y: r.o.y + r.d.y * t }; };

  function poser(type, x, z, y) {
    if (doc.objets.length >= MAX) { dire('Le plateau est plein : ' + MAX + ' objets au plus.'); return null; }
    noter();
    let k = 1; while (objet('o' + k)) k++;
    const q = { id: 'o' + k, type, x: cm(borne(x, -6.2, 6.2)), y: 0, z: cm(borne(z, -3.7, 2.2)) };
    const t = (FC.types[type] || {}).taille || [.5, .5, .5], vise = y === undefined ? 6 : Math.max(0, y - t[1] / 2);
    q.y = fixeDeNature(q) ? cm(borne(y === undefined ? 0 : y - t[1] / 2, 0, 6)) : appui(q, q.x, q.z, vise);
    doc.objets.push(q); sauver();
    if (dernier()) { mettreAuMonde(q); refaireLiens(); if (etat) choisir(q.id); }
    return q.id;
  }
  function lier(type, a, b, monde) {
    if (!objet(a) || (b && (!objet(b) || a === b))) return null;
    if (!b && !monde && type !== 'charniere') return null;
    noter();
    let k = 1; while (doc.liens.some((l) => l.id === 'l' + k)) k++;
    const l = { id: 'l' + k, type, a };
    if (b) l.b = b; else if (monde) l.monde = monde.map(cm);
    if (type === 'corde') l.pa = [0, .5, 0];
    if (type === 'charniere') l.axe = 'z';
    doc.liens.push(l); sauver();
    if (dernier()) refaireLiens();
    return l.id;
  }
  function supprimer(id) {
    noter();
    doc.objets = doc.objets.filter((o) => o.id !== id);
    doc.liens = doc.liens.filter((l) => l.a !== id && l.b !== id);
    sauver(); if (dernier()) { retirerDuMonde(id); refaireLiens(); }
    if (etat) choisir(null);
  }

  /* ───── la sélection ───── */
  function choisir(id) {
    if (!etat) return;
    etat.choisi = id && objet(id) ? id : null;
    barreChoix(); cadrer();
  }
  function cadrer() {
    if (!etat) return;
    const q = etat.choisi && objet(etat.choisi), o = q && J.m && J.m.parId.get(q.id), c = etat.cadre;
    if (!o || !J.s.ecran) { c.style.display = 'none'; return; }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { const p = J.s.ecran(o.x + i * o.ex, o.y + j * o.ey, o.z + k * o.ez); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    c.style.display = 'block'; c.style.left = x0 - 6 + 'px'; c.style.top = y0 - 6 + 'px'; c.style.width = x1 - x0 + 12 + 'px'; c.style.height = y1 - y0 + 12 + 'px';
  }
  function barreChoix() {
    const b = etat.sel; b.textContent = '';
    const q = etat.choisi && objet(etat.choisi);
    b.style.display = q ? 'flex' : 'none';
    if (!q) return;
    el('b', null, nomDe(q.type), b);
    const agir = (texte, titre, f, actif) => { const x = bouton(b, actif ? 'fc-ici' : '', texte, () => { f(); }); x.title = titre; x.setAttribute('aria-label', titre); return x; };
    const changer = (f) => { noter(); f(); sauver(); rafraichir(q.id); barreChoix(); cadrer(); };
    agir('⟲', 'Pencher à gauche', () => changer(() => { q.rz = ((q.rz || 0) + 15) % 180; }));
    agir('⟳', 'Pencher à droite', () => changer(() => { q.rz = ((q.rz || 0) - 15) % 180; }));
    agir('⤿', 'Tourner sur lui-même', () => changer(() => { q.ry = ((q.ry || 0) + 45) % 180; }));
    agir('▲', 'Vers le fond', () => changer(() => { q.z = cm(borne(q.z - .35, -3.7, 2.2)); }));
    agir('▼', 'Vers l’avant', () => changer(() => { q.z = cm(borne(q.z + .35, -3.7, 2.2)); }));
    agir('Matière', 'Changer de matière', () => choisirMatiere(q, changer));
    agir('Mouillé', 'Mouillé', () => changer(() => { q.mouille = q.mouille ? 0 : 1; }), q.mouille);
    agir('En feu', 'En feu', () => changer(() => { q.feu = q.feu ? 0 : 1; }), q.feu);
    agir('Gelé', 'Gelé', () => changer(() => { q.gele = q.gele ? 0 : 1; }), q.gele);
    agir('Cloué', 'Cloué : ne tombe pas', () => changer(() => { q.cloue = q.cloue ? 0 : 1; if (!fixeDeNature(q)) q.y = appui(q, q.x, q.z, q.y); }), q.cloue);
    agir('Cible', 'C’est une cible', () => { changer(() => { q.cible = q.cible ? 0 : 1; if (q.cible) q.epargne = 0; }); if (q.cible && !doc.but.startsWith('cible')) { doc.but = 'cible-casser'; sauver(); dire('But : casser la cible. Change-le avec « But ».'); } }, q.cible);
    agir('Épargner', 'Il ne faut pas l’abîmer', () => changer(() => { q.epargne = q.epargne ? 0 : 1; if (q.epargne) q.cible = 0; }), q.epargne);
    if (doc.liens.some((l) => l.a === q.id || l.b === q.id)) agir('✂', 'Couper ses liens', () => changer(() => { doc.liens = doc.liens.filter((l) => l.a !== q.id && l.b !== q.id); }));
    agir('Copier', 'Copier', () => { const [ex] = demi(q), id = poser(q.type, q.x + ex * 2 + .05, q.z); if (id) { const c = objet(id); for (const k of ['ry', 'rz', 'matiere', 'mouille', 'feu', 'gele', 'cloue', 'cible', 'epargne']) if (q[k]) c[k] = q[k]; if (q.cloue) c.y = q.y; sauver(); rafraichir(id); choisir(id); } });
    agir('🗑', 'Retirer', () => supprimer(q.id));
  }

  /* ───── les petites fenêtres ───── */
  function choisirMatiere(q, changer) {
    const w = livre('En quoi ?', 'fc-petitlivre'), gr = el('div', 'fc-grille', null, w.b);
    const base = (FC.types[q.type] || {}).matiere;
    for (const [id, nom] of MATIERES) bouton(gr, (q.matiere || base) === id ? 'fc-ici' : '', nom, () => { w.fermer(); changer(() => { q.matiere = id === base ? undefined : id; }); });
  }
  function choisirBut() {
    const w = livre('Le but', 'fc-petitlivre'), gr = el('div', 'fc-grille fc-une', null, w.b);
    for (const [id, nom, txt] of BUTS) { const b = bouton(gr, doc.but === id ? 'fc-ici' : '', '', () => { noter(); doc.but = id; sauver(); w.fermer(); if (id.startsWith('cible') && !doc.objets.some((o) => o.cible)) dire('Choisis un objet, puis « Cible ».'); }); el('b', null, nom, b); el('span', null, txt, b); }
  }
  function choisirBoules() {
    const w = livre('Les boules', 'fc-petitlivre fc-boules', sauver), gr = el('div', 'fc-grille', null, w.b);
    for (const id of (FC.munitionsBase || []).concat(Object.keys(FC.engins || {}))) {
      const mu = FC.munitions[id]; if (!mu) continue;
      const c = el('div', 'fc-compte', null, gr); el('span', null, mu.nom, c);
      let n = doc.munitions[id] || 0; let v;
      const mettre = (d) => { n = borne(n + d, 0, 12); if (n) doc.munitions[id] = n; else delete doc.munitions[id]; v.textContent = n; c.classList.toggle('fc-ici', !!n); };
      bouton(c, '', '−', () => mettre(-1)); v = el('b', null, '', c); bouton(c, '', '+', () => mettre(1)); mettre(0);
    }
  }
  function fichiers() {
    const w = livre('Mes montages', 'fc-petitlivre'), corps = el('div', 'fc-fichiers', null, w.b);
    const ligne = el('div', 'fc-rang', null, corps), nom = el('input', null, null, ligne); nom.type = 'text'; nom.maxLength = 40; nom.value = doc.nom; nom.onchange = () => { doc.nom = nom.value.trim() || 'Mon montage'; sauver(); };
    bouton(ligne, 'fc-large fc-fort', 'Enregistrer', () => { nom.onchange(); const l = lire('atelier-liste', []).filter((x) => x.nom !== doc.nom); l.unshift({ nom: doc.nom, doc: JSON.parse(cliche()) }); garder('atelier-liste', l.slice(0, 30)); if (g.MENU && g.MENU.reussir) g.MENU.reussir('atelier'); w.fermer(); dire('« ' + doc.nom + ' » est au chaud.'); });
    const liste = el('div', 'fc-liste', null, corps);
    const montrer = () => {
      liste.textContent = '';
      const l = lire('atelier-liste', []);
      if (!l.length) el('p', 'fc-sous', 'Rien d’enregistré pour l’instant.', liste);
      l.forEach((x, i) => { const r = el('div', 'fc-rang', null, liste); bouton(r, 'fc-large fc-nom', x.nom, () => { const d = relire(x.doc); if (d) { remplacer(d); w.fermer(); } }); bouton(r, '', '🗑', () => { l.splice(i, 1); garder('atelier-liste', l); montrer(); }).setAttribute('aria-label', 'Jeter ' + x.nom); });
    };
    montrer();
    const bas = el('div', 'fc-rang', null, corps);
    bouton(bas, 'fc-large', '⇩ En fichier', () => exporter('enregistrer'));
    if (g.VoyagesAndroid || (navigator.canShare && navigator.share)) bouton(bas, 'fc-large', '➚ Envoyer', () => exporter('partager'));
    const entree = el('input', null, null, bas); entree.type = 'file'; entree.accept = '.json,application/json'; entree.style.display = 'none';
    const recevoir = (texte) => { const ok = importer(texte); if (ok) w.fermer(); dire(ok ? 'Montage reçu.' : 'Ce n’est pas un montage de Fracas.'); return ok; };
    entree.onchange = () => {
      const f = entree.files && entree.files[0]; if (!f) return;
      if (f.size > 200000) { dire('Ce fichier est bien trop gros pour un montage.'); return; }
      const r = new FileReader(); r.onload = () => recevoir(String(r.result)); r.readAsText(f);
    };
    bouton(bas, 'fc-large', '⇧ Ouvrir un fichier', () => entree.click());
    // là où le choix d'un fichier n'est pas permis : on colle le texte du montage
    const colle = el('div', 'fc-rang fc-colle', null, corps); colle.style.display = 'none';
    const zone = el('textarea', null, null, colle); zone.rows = 3; zone.placeholder = 'Colle ici le texte d’un montage reçu'; zone.setAttribute('aria-label', 'Texte du montage');
    bouton(colle, 'fc-large fc-fort', 'Charger', () => { if (zone.value.length < 200000) recevoir(zone.value); });
    bouton(bas, 'fc-large', 'Coller un texte', () => { colle.style.display = colle.style.display === 'none' ? 'flex' : 'none'; if (colle.style.display === 'flex') zone.focus(); });
    bouton(bas, 'fc-large', 'Tout effacer', () => { const d = neuf(); d.decor = doc.decor; remplacer(d); w.fermer(); });
  }
  function exporter(mode) {
    const texte = JSON.stringify(doc, null, 1), nom = (doc.nom.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'montage') + '.fracas.json', type = 'application/json';
    const app = g.VoyagesAndroid;
    if (g.SOCLE && g.SOCLE.exporter) g.SOCLE.exporter(texte, nom, type, { mode: mode || 'enregistrer' });
    else if (app && (app.enregistrer || app.partager)) {          // le pont de l'application (voir briques/socle/exporter.js)
      const b64 = btoa(Array.from(new TextEncoder().encode(texte), (c) => String.fromCharCode(c)).join(''));
      if (mode === 'partager' && app.partager) app.partager(b64, nom, type); else (app.enregistrer || app.partager).call(app, b64, nom, type);
    } else {
      const fichier = mode === 'partager' && navigator.canShare ? new File([texte], nom, { type }) : null;
      if (fichier && navigator.canShare({ files: [fichier] })) navigator.share({ files: [fichier], title: nom }).catch(() => {});
      else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], { type })); a.download = nom;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
    }
    dire('« ' + nom + ' » est parti.');
    return texte;
  }
  function importer(texte) {
    let d = null; try { d = relire(typeof texte === 'string' ? JSON.parse(texte) : texte); } catch (e) { d = null; }
    if (!d) return false;
    remplacer(d); return true;
  }
  function remplacer(d) { noter(); const autreDecor = d.decor !== doc.decor; doc = d; sauver(); if (dernier()) { if (autreDecor) J.s.decor(doc.decor); toutReposer(); choisir(null); } }
  function remonter(de, vers) {
    if (!de.length) return;
    vers.push(cliche()); const d = JSON.parse(de.pop()), autreDecor = d.decor !== doc.decor; doc = d; sauver();
    if (dernier()) { if (autreDecor) J.s.decor(doc.decor); toutReposer(); choisir(etat && etat.choisi); }
  }
  function choisirDecorAtelier() {
    const w = livre('Le décor', 'fc-petitlivre');
    FC.choixDecor(w.b, doc.decor, (nom) => { noter(); doc.decor = nom; sauver(); J.s.decor(nom); w.fermer(); }, false);
  }

  /* ───── l'habillage de l'éditeur ───── */
  const petite = () => innerHeight < 500;
  const PLAN = { x: 0, y: 1.7, z: 0, l: 12.4, h: 5.4, tangage: .17, lacet: 0, zoom: 1 };
  let cameraLibre = null;
  function marges() {
    if (!etat || !J.s) return;
    // pendant qu'on construit, le plateau entier reste sous les yeux : le jeu ne recadre pas
    if (!cameraLibre) { cameraLibre = J.s.camera; J.s.camera = function (p) { return etat && p && !p.atelier ? cameraLibre.call(this) : cameraLibre.apply(this, arguments); }; }
    J.s.marge({ haut: petite() ? 56 : 72, droite: petite() ? 236 : 300, bas: petite() ? 58 : 82, gauche: 0 });
    if (J.s.vueBase) Object.assign(J.s.vueBase, PLAN);
    J.s.camera(Object.assign({ coupe: true, atelier: true }, PLAN));
    setTimeout(cadrer, 80);
  }
  /* repli sans dessin 3D : une silhouette */
  function puce(type) {
    const t = FC.types[type] || {}, c = ((FC.couleurMatiere || {})[t.matiere] || ['#c9a06a'])[0];
    const f = t.forme === 'boule' ? '<circle cx="14" cy="14" r="11"/>' : t.forme === 'cylindre' ? '<path d="M6 7c0-5 16-5 16 0v14c0 5-16 5-16 0z"/><path d="M6 7c0 5 16 5 16 0" fill="none"/>' : t.forme === 'cone' ? '<path d="M14 3l11 22H3z"/>' : t.forme === 'bac' ? '<path d="M3 6h4v16h14V6h4v20H3z"/>' : t.forme === 'compose' ? '<path d="M3 8h22v5H3zM6 13h3v12H6zM19 13h3v12h-3z"/>' : '<path d="M4 9l5-4h15v14l-5 4H4z"/><path d="M4 9h15v14M19 9l5-4" fill="none"/>';
    return '<svg viewBox="0 0 28 28" aria-hidden="true" style="fill:' + c + '">' + f + '</svg>';
  }
  /* les vraies vignettes : chaque modèle est photographié une fois par le rendu du jeu, hors écran, puis gardé en mémoire.
     Une par image au plus : la palette s'ouvre tout de suite et les photos arrivent une à une. */
  const PHOTO = { l: 192, h: 128, fond: 0xfff6dd }, photos = new Map(), attente = [];
  let pellicule = null, enCours = false;
  function photographier(type) {
    const T = g.THREE, s = J.s, R = s && s.rendu, U = FC.U; if (!T || !R || !FC.modele || !U) return null;
    const def = FC.types[type] || {};
    const mod = FC.modele(type, { taille: def.taille, matiere: def.matiere, forme: def.forme });
    if (!pellicule) pellicule = { rt: new T.WebGLRenderTarget(PHOTO.l, PHOTO.h, { samples: 4, depthBuffer: true }), sc: new T.Scene(), cam: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100), px: new Uint8Array(PHOTO.l * PHOTO.h * 4) };
    const { rt, sc, cam, px } = pellicule;
    // le verre du jeu regarde à travers le décor : pour la photo, un verre teinté tout simple et son trait
    const verre = FC.formeVerre && FC.formeVerre(type, (def.taille || [0.5, 0.5, 0.5]).slice());
    if (verre) {
      const teinte = new T.Color(verre[1]).convertLinearToSRGB();
      mod.add(new T.Mesh(verre[0], new T.MeshBasicMaterial({ color: teinte.clone().multiplyScalar(0.86), transparent: true, opacity: 0.6, depthWrite: false })));
      const bord = new T.Mesh(verre[0], new T.MeshBasicMaterial({ color: 0x241a22, side: T.BackSide })); bord.scale.setScalar(1.05); mod.add(bord);
    }
    sc.add(mod); mod.updateMatrixWorld(true);
    const boite = new T.Box3().setFromObject(mod), c = boite.getCenter(new T.Vector3());
    cam.position.set(0.45, 0.42, 1).normalize().multiplyScalar(30).add(c); cam.up.set(0, 1, 0); cam.lookAt(c); cam.updateMatrixWorld(true); cam.layers.enableAll();
    let x = 0, y = 0; const v = new T.Vector3();
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? boite.max.x : boite.min.x, i & 2 ? boite.max.y : boite.min.y, i & 4 ? boite.max.z : boite.min.z).applyMatrix4(cam.matrixWorldInverse); x = Math.max(x, Math.abs(v.x)); y = Math.max(y, Math.abs(v.y)); }
    const demi = Math.max(y, x * PHOTO.h / PHOTO.l, 0.05) * 1.07;
    cam.left = -demi * PHOTO.l / PHOTO.h; cam.right = -cam.left; cam.top = demi; cam.bottom = -demi; cam.updateProjectionMatrix();
    // le trait d'encre se règle sur la taille de la photo, l'ombre portée et les lueurs de la scène ne comptent pas
    const avant = { res: U.uRes.value.clone(), px: U.uPx.value, cam: U.uCam.value.clone(), omb: U.uOmbOn && U.uOmbOn.value, lp: U.uLp && U.uLp.value.map((q) => q.w), cible: R.getRenderTarget(), coul: R.getClearColor(new T.Color()), a: R.getClearAlpha() };
    U.uRes.value.set(PHOTO.l, PHOTO.h); U.uPx.value = 1; U.uCam.value.copy(cam.position);
    if (U.uOmbOn) U.uOmbOn.value = 0; if (U.uLp) for (const q of U.uLp.value) q.w = 0;
    R.setRenderTarget(rt); R.setClearColor(new T.Color(PHOTO.fond).convertLinearToSRGB(), 1); R.clear(); R.render(sc, cam);
    R.readRenderTargetPixels(rt, 0, 0, PHOTO.l, PHOTO.h, px);
    R.setRenderTarget(avant.cible); R.setClearColor(avant.coul, avant.a);
    U.uRes.value.copy(avant.res); U.uPx.value = avant.px; U.uCam.value.copy(avant.cam); if (U.uOmbOn) U.uOmbOn.value = avant.omb; if (U.uLp) U.uLp.value.forEach((q, i) => { q.w = avant.lp[i]; });
    sc.remove(mod);
    // le fond de la photo devient transparent (la carte peut être crème ou jaune)
    const f0 = px[0], f1 = px[1], f2 = px[2], toile = document.createElement('canvas'); toile.width = PHOTO.l; toile.height = PHOTO.h;
    const ctx = toile.getContext('2d'), im = ctx.createImageData(PHOTO.l, PHOTO.h); let pleins = 0;
    for (let j = 0; j < PHOTO.h; j++) for (let i = 0; i < PHOTO.l; i++) {
      const k = ((PHOTO.h - 1 - j) * PHOTO.l + i) * 4, q = (j * PHOTO.l + i) * 4, fond = Math.abs(px[k] - f0) + Math.abs(px[k + 1] - f1) + Math.abs(px[k + 2] - f2) < 4;
      im.data[q] = px[k]; im.data[q + 1] = px[k + 1]; im.data[q + 2] = px[k + 2]; im.data[q + 3] = fond ? 0 : 255; if (!fond) pleins++;
    }
    if (pleins < 40) return null;               // rien de visible : la silhouette fera l'affaire
    ctx.putImageData(im, 0, 0);
    return toile;
  }
  function developper() {
    if (enCours) return; enCours = true;
    const suite = () => {
      const t = attente.shift(); if (!t) { enCours = false; return; }
      if (!photos.has(t.type)) { let p = null; try { p = photographier(t.type); } catch (e) { console.warn('Fracas, vignette « ' + t.type + ' » : ' + e.message); } photos.set(t.type, p); }
      if (t.b.isConnected) montrerPhoto(t.b, t.type);
      requestAnimationFrame(suite);
    };
    requestAnimationFrame(suite);
  }
  function montrerPhoto(b, type) {
    const p = photos.get(type), ancien = b.querySelector('svg'); if (!p || !ancien) return;
    const c = document.createElement('canvas'); c.width = p.width; c.height = p.height; c.getContext('2d').drawImage(p, 0, 0); c.setAttribute('aria-hidden', 'true');
    ancien.replaceWith(c);
  }
  function vignetter(b, type) { if (photos.has(type)) montrerPhoto(b, type); else { attente.push({ b, type }); developper(); } }
  FC.atelierVignette = (type) => { if (!photos.has(type)) photos.set(type, photographier(type)); return photos.get(type); };
  function palette() {
    const p = etat.pan; p.textContent = '';
    const tete = el('div', 'fc-at-fam', null, p);
    bouton(tete, '', '◀', () => { etat.famille = (etat.famille + FAMILLES.length - 1) % FAMILLES.length; palette(); }).setAttribute('aria-label', 'Famille précédente');
    el('b', null, FAMILLES[etat.famille][0], tete);
    bouton(tete, '', '▶', () => { etat.famille = (etat.famille + 1) % FAMILLES.length; palette(); }).setAttribute('aria-label', 'Famille suivante');
    const gr = el('div', 'fc-at-objets', null, p);
    for (const type of FAMILLES[etat.famille][1]) {
      if (!FC.types[type]) continue;
      const b = bouton(gr, etat.pose === type ? 'fc-ici' : '', '', () => { etat.pose = etat.pose === type ? null : type; etat.lien = null; for (const x of gr.children) x.classList.remove('fc-ici'); if (etat.pose) { b.classList.add('fc-ici'); choisir(null); dire('Touche la scène pour poser, ou glisse l’objet depuis ici.'); } });
      b.innerHTML = puce(type) + '<span></span>'; b.lastChild.textContent = nomDe(type);
      vignetter(b, type);
      // glisser depuis la palette
      b.addEventListener('pointerdown', (e) => { etat.tire = { type, x: e.clientX, y: e.clientY, parti: false }; });
    }
  }

  function gestes(surface) {
    let geste = null;
    const depart = (e) => {
      if (!etat) return;
      e.preventDefault(); try { surface.setPointerCapture(e.pointerId); } catch (x) { /* pointeur simulé */ }
      const o = viser(e.clientX, e.clientY);
      if (etat.lien) { lienTouche(o, e.clientX, e.clientY); return; }
      if (etat.pose) { const p = surPlan(e.clientX, e.clientY, etat.z), id = poser(etat.pose, p.x, etat.z, p.y); if (id) geste = { id, dx: 0, dy: 0, bouge: true, note: true }; etat.pose = null; palette(); return; }
      choisir(o ? o.id : null);
      if (o) { const q = objet(o.id), p = surPlan(e.clientX, e.clientY, q.z); geste = { id: q.id, dx: q.x - p.x, dy: q.y - p.y, x0: e.clientX, y0: e.clientY, bouge: false }; }
    };
    const bouge = (e) => {
      if (!etat || !geste) return;
      const q = objet(geste.id); if (!q) return;
      if (!geste.bouge) { if (Math.hypot(e.clientX - geste.x0, e.clientY - geste.y0) < 9) return; geste.bouge = true; }
      if (!geste.note) { noter(); geste.note = true; }
      const p = surPlan(e.clientX, e.clientY, q.z);
      q.x = cm(borne(p.x + geste.dx, -6.2, 6.2)); q.y = cm(borne(p.y + geste.dy, 0, 6));
      deplacer(q); cadrer();
    };
    const fin = () => {
      if (!etat || !geste) return;
      const q = objet(geste.id);
      if (q && geste.bouge) { if (!fixeDeNature(q) && !pendu(q)) q.y = appui(q, q.x, q.z, q.y); deplacer(q); sauver(); cadrer(); }
      geste = null;
    };
    surface.addEventListener('pointerdown', depart); surface.addEventListener('pointermove', bouge);
    surface.addEventListener('pointerup', fin); surface.addEventListener('pointercancel', fin);
  }
  function lienTouche(o, px, py) {
    const type = etat.lien;
    if (!etat.depuis) {
      if (!o) { dire('Commence par toucher un objet.'); return; }
      etat.depuis = o.id; choisir(o.id); dire('… puis le second objet' + (type === 'corde' || type === 'charniere' ? ', ou le vide.' : '.'));
      return;
    }
    const a = etat.depuis, qa = objet(a);
    let fait = null;
    if (o && o.id !== a) fait = lier(type, a, o.id);
    else if (!o && (type === 'corde' || type === 'charniere')) { const p = surPlan(px, py, qa.z); fait = lier(type, a, null, [p.x, Math.max(0, p.y), qa.z]); }
    if (fait) { etat.depuis = null; etat.lien = null; choisir(a); dire('Attaché.'); }
    else dire('Il faut un second objet.');
  }
  function choisirLien() {
    const w = livre('Relier', 'fc-petitlivre'), gr = el('div', 'fc-grille fc-une', null, w.b);
    for (const [id, nom, txt] of LIENS) { const b = bouton(gr, '', '', () => { w.fermer(); etat.lien = id; etat.depuis = null; etat.pose = null; palette(); choisir(null); dire(txt); }); el('b', null, nom, b); el('span', null, txt, b); }
  }

  function montrerEditeur() {
    retirer();
    document.body.classList.add('fc-atelier');
    const ui = el('div', 'fc-at', null, document.body);
    const surface = el('div', 'fc-at-surface', null, ui), cadre = el('div', 'fc-at-cadre', null, ui);
    const pan = el('div', 'fc-at-pan', null, ui), sel = el('div', 'fc-at-sel', null, ui), aide = el('div', 'fc-at-aide', null, ui);
    etat = { ui, cadre, pan, sel, aide, choisi: null, lien: null, depuis: null, famille: etat && etat.famille || 0, pose: null, z: -1.2, tire: null };
    gestes(surface);
    palette(); barreChoix(); marges();
    etat.horloge = setInterval(cadrer, 250);
    if (!doc.objets.length) dire('Choisis un objet à droite, puis touche la scène.');
  }
  // glisser un objet depuis la palette jusque sur la scène
  addEventListener('pointerup', (e) => {
    const t = etat && etat.tire; if (!t) return; etat.tire = null;
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < 30 || !etat) return;
    const sur = document.elementFromPoint(e.clientX, e.clientY);
    if (!sur || !sur.classList.contains('fc-at-surface')) return;
    const p = surPlan(e.clientX, e.clientY, etat.z); etat.pose = null; poser(t.type, p.x, etat.z, p.y); palette();
  });
  // un doigt parti faire défiler la palette ne pose rien
  addEventListener('pointercancel', () => { if (etat) etat.tire = null; });
  addEventListener('resize', () => { if (etat) setTimeout(marges, 60); });

  function retirer() {
    if (etat) { clearInterval(etat.horloge); etat.ui.remove(); }
    const f = etat && etat.famille; etat = null; if (f) etat0 = f;
    document.body.classList.remove('fc-atelier');
  }
  let etat0 = 0;

  FC.surCharge.push((n) => {
    if (n.atelier === 'plan') {
      J.pause(true); J.M.visible(false); montrerEditeur(); etat.famille = etat0; palette(); refaireLiens();
      return;
    }
    const venait = !!etat;
    retirer();
    if (venait || J.enAtelier) { J.pause(false); J.M.visible(true); J.M.taille(innerWidth, innerHeight); J.enAtelier = false; }
  });

  function ouvrir() { J.enAtelier = true; return J.charger(niveau(doc, 'plan')); }
  function revenir() { return ouvrir(); }
  function essayer() {
    if (!doc.objets.length) { dire('Pose au moins un objet.'); return; }
    if (doc.but.startsWith('cible') && !doc.objets.some((o) => o.cible)) { dire('Ce but demande une cible : choisis un objet, puis « Cible ».'); return; }
    J.enAtelier = true;
    return J.charger(niveau(doc, 'test'));
  }
  function quitter() { J.charger(lire('progression', {}).courant || 0); }

  /* les commandes de l'éditeur, pour la rangée du bas des menus communs (fracas-menu.js) */
  const montages = () => lire('atelier-liste', []);
  let gesteA = 0;
  FC.atelier.menu = {
    edition: () => !!etat,
    annuler: () => remonter(pile, refaits), refaire: () => remonter(refaits, pile),
    lien: () => !!(etat && etat.lien),
    /* pour la manette (fracas-menu.js) : la pièce choisie, la déplacer, ses voisines */
    choisie: () => { const q = etat && etat.choisi && objet(etat.choisi); if (!q) return null; const e = demi(q); return { id: q.id, x: q.x, y: q.y, z: q.z, ry: q.ry || 0, rz: q.rz || 0, l: e[0] * 2, p: e[2] * 2 }; },
    voisins: () => doc.objets.filter((q) => !etat || q.id !== etat.choisi).map((q) => { const e = demi(q); return { x: q.x, y: q.y, z: q.z, l: e[0] * 2, p: e[2] * 2 }; }),
    bouger(v) {
      const q = etat && etat.choisi && objet(etat.choisi); if (!q) return false;
      if (Date.now() - gesteA > 600) noter(); gesteA = Date.now();
      q.x = cm(borne(q.x + (v.dx || 0), -6.2, 6.2)); q.z = cm(borne(q.z + (v.dz || 0), -3.7, 2.2));
      if (v.dry) q.ry = (((q.ry || 0) + v.dry) % 180 + 180) % 180;
      if (v.drz) q.rz = (((q.rz || 0) - v.drz) % 180 + 180) % 180;
      if (v.dy) q.y = cm(borne(q.y + v.dy, 0, 6)); else if ((v.dx || v.dz) && !fixeDeNature(q)) q.y = appui(q, q.x, q.z, q.y);
      sauver(); rafraichir(q.id); cadrer(); return true;
    },
    poserDessus() { const q = etat && etat.choisi && objet(etat.choisi); if (!q) return; noter(); q.y = appui(q, q.x, q.z, q.y); sauver(); rafraichir(q.id); cadrer(); },
    copier() { const b = etat && etat.sel.querySelector('[title="Copier"]'); if (b) b.click(); },
    jeter() { if (etat && etat.choisi) supprimer(etat.choisi); },
    lacher() { choisir(null); },
    voisine(sens) {
      const L = doc.objets.map((q) => ({ q, p: J.s.ecran(q.x, q.y, q.z) })).sort((a, b) => a.p.x - b.p.x || a.p.y - b.p.y), i = L.findIndex((e) => e.q.id === (etat && etat.choisi));
      if (L.length) choisir(L[(i + sens + L.length) % L.length].q.id);
    },
    lier: () => { if (etat.lien) { etat.lien = null; etat.depuis = null; } else choisirLien(); },
    but: choisirBut, boules: choisirBoules, decor: choisirDecorAtelier, fichiers, quitter,
    liste: () => montages().map((x) => ({ id: x.nom, nom: x.nom })),
    enregistrer() { const l = montages().filter((x) => x.nom !== doc.nom); l.unshift({ nom: doc.nom, doc: JSON.parse(cliche()) }); garder('atelier-liste', l.slice(0, 30)); if (g.MENU && g.MENU.reussir) g.MENU.reussir('atelier'); dire('« ' + doc.nom + ' » est au chaud.'); },
    charger(nom) { const x = montages().find((q) => q.nom === nom), d = x && relire(x.doc); if (d) remplacer(d); },
    jeter(nom) { garder('atelier-liste', montages().filter((x) => x.nom !== nom)); },
  };
  Object.assign(FC.atelier, { ouvrir, essayer, revenir, poser, lier, supprimer, choisir, importer, exporter: () => cliche(), doc: () => doc });
  (FC.modes = FC.modes || []).push({ id: 'atelier', nom: 'Atelier', phrase: 'Construis ton montage, essaie-le, échange-le.', ouvrir });
})(typeof window !== 'undefined' ? window : globalThis);
