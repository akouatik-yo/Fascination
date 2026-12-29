/* Fracas — fc-armageddon.js : les huit salles à raser, les trois engins, la facture du vautour, le choix du décor.
 *  La première moitié (engins, facture) tourne aussi dans Node ; la seconde habille le jeu.
 *  FC.armageddon (niveaux-armageddon/*.js) ; FC.facture.releve(m) / .calculer(m, releve) ; FC.choixDecor(...) ; FC.surCharge */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  const DT = 1 / 60;

  /* ───────── 1. les engins : trois munitions qui ne se fondent pas ───────── */
  const ENGINS = {
    rafale: { nom: 'La Rafale', caractere: 'bavarde', effet: 'Neuf petites billes à la file. Elle ne sait pas se taire.', matiere: 'metal', masse: 1.1, rayon: .15, rebond: .25, frottement: .5, couleur: '#f2b32a', engin: 1 },
    scie: { nom: 'La Scie', caractere: 'tranchante, sans opinion', effet: 'File tout droit, tranche ce qu’elle touche et coupe les cordes.', matiere: 'metal', masse: 8, rayon: .36, rebond: .2, frottement: .4, portance: .55, couleur: '#c9d6e2', engin: 1 },
    vortex: { nom: 'Le Trou noir', caractere: 'gourmand', effet: 'Se pose, avale tout le voisinage, puis recrache.', matiere: 'metal', masse: 2, rayon: .24, rebond: 0, frottement: .9, couleur: '#8a4bd8', engin: 1 },
  };
  if (FC.munitions) {
    for (const k in ENGINS) FC.munitions[k] = Object.assign({ id: k }, ENGINS[k]);
    const ratee = FC.fusionRatee;
    FC.fusionRatee = (a, b) => (ENGINS[a] || ENGINS[b] ? 'Un engin dans le creuset ? Le creuset n’est pas assuré pour ça.' : ratee(a, b));
  }
  FC.engins = ENGINS;

  /* le travail des engins, à chaque pas (tout est rangé dans m.e et dans les objets : « annuler » le rend tel quel) */
  function engins(m) {
    const e = m.e, L = m.objets;
    const files = e.rafales || (e.rafales = []);
    for (let i = 0; i < L.length; i++) {
      const o = L[i];
      if (o.mort || !o.projectile) continue;
      if (o.projectile === 'rafale' && !o.fille) { o.fille = 1; files.push({ x: o.x0 === undefined ? o.x : o.x - o.vx * DT, y: o.y - o.vy * DT, z: o.z - o.vz * DT, vx: o.vx, vy: o.vy, vz: o.vz, reste: 8, t: 0 }); }
      else if (o.projectile === 'scie') scie(m, o);
      else if (o.projectile === 'vortex') vortex(m, o);
      // en Armageddon, les vieilles boules posées sont ramassées : le plateau reste vif
      if (!o.mort && m.niveau.armageddon && (e.t - o.ne > (o.projectile === 'rafale' ? 3 : 7)) && !(o.compte >= 0) && !o.groupe && o.projectile !== 'vortex' && Math.hypot(o.vx, o.vy, o.vz) < 1.2) m._retirer(o, 'effet');
    }
    for (let i = files.length - 1; i >= 0; i--) {
      const f = files[i];
      if (++f.t < 6) continue;
      f.t = 0; f.reste--;
      const b = m._boule('rafale', f.x, f.y, f.z, f.vx + m._ha(-.9, .9), f.vy + m._ha(-.6, .9), f.vz + m._ha(-.4, .4), 1);
      b.fille = 1;
      m._ev('tir', f.x, f.y, f.z, .35, { id: b.id, munition: 'rafale', nx: 0, ny: .2, nz: -1, rafale: true });
      if (f.reste <= 0) files.splice(i, 1);
    }
  }

  function scie(m, o) {
    if (o.scieFinie) return;
    const age = m.e.t - o.ne, v = Math.hypot(o.vx, o.vy, o.vz), r = .5;
    if (age > 2.2 || v < 2 || (o.tranches || 0) >= 10) { o.scieFinie = 1; const b = m.corps.get(o.num); if (b) b.setGravityScale(1, true); return; }
    for (let i = 0; i < m.liens.length; i++) { const l = m.liens[i]; if (!l.coupe && (l.matiere === 'corde' || l.type === 'corde') && !l.incoupable && m._distCorde(l, o.x, o.y, o.z) < r) { m._couper(l, 'scie'); m._ev('coupe', o.x, o.y, o.z, .8, { id: l.id }); } }
    // un coup d'avance : la lame tranche avant de rebondir
    const ax = o.x + o.vx * DT * 2, ay = o.y + o.vy * DT * 2, az = o.z + o.vz * DT * 2, L = m.objets;
    for (let i = L.length - 1; i >= 0; i--) {
      const a = L[i];
      if (a.mort || a.fixe || a.projectile || a.debris || a.temoin || a.solidite === Infinity) continue;
      if (m._distBoite(a, ax, ay, az) > o.hx + .04) continue;
      o.tranches = (o.tranches || 0) + 1;
      m._casser(a, a.x, a.y, a.z, .9, o);
      if ((o.tranches || 0) >= 10) break;
    }
  }

  function vortex(m, o) {
    const b = m.corps.get(o.num); if (!b) return;
    if (!o.ouvre_) {
      if (!(o.touches > 0) && !(m.e.t - o.ne > 1.5)) return;
      o.ouvre_ = m.e.t; o.cx = o.x; o.cy = Math.max(1.5, o.y + 1.1); o.cz = o.z;
      b.setGravityScale(0, true); b.setLinearDamping(4);
      m._ev('effet', o.x, o.y, o.z, 1, { id: o.id, munition: 'vortex', quoi: 'vortex' });
      m._ajoutVent({ genre: 'tourbillon', x: o.cx, y: 0, z: o.cz, dx: 0, dy: 1, dz: 0, force: 7, portee: 4, rayon: 2.4, reste: 1.7 });
    }
    m.e.bouge = 0; o.dort = false;
    const age = m.e.t - o.ouvre_;
    b.setLinvel({ x: (o.cx - o.x) * 5, y: (o.cy - o.y) * 5, z: (o.cz - o.z) * 5 }, true);
    const L = m.objets, R = 3.6;
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      if (a.mort || a.fixe || a === o || a.temoin) continue;
      const dx = o.cx - a.x, dy = o.cy - a.y, dz = o.cz - a.z, d = Math.hypot(dx, dy, dz);
      if (d > R || d < .05) continue;
      const c = m.corps.get(a.num); if (!c) continue;
      const k = .34 * (1 - d / R * .55) * Math.min(1, 14 / Math.max(1, a.masse));
      c.applyImpulse({ x: (dx / d * k - dz / d * k * .5) * a.masse, y: (dy / d * k + .15 * Math.min(1, 14 / Math.max(1, a.masse))) * a.masse, z: (dz / d * k + dx / d * k * .5) * a.masse }, true);
    }
    for (let i = 0; i < m.liens.length; i++) { const l = m.liens[i]; if (!l.coupe && l.type === 'corde' && !l.incoupable && age > .5 && m._distCorde(l, o.cx, o.cy, o.cz) < 1.4) m._couper(l, 'vortex'); }
    if (age > 1.6 && !o.mort) { const x = o.cx, y = o.cy, z = o.cz; m._retirer(o, 'effet'); m._explose(x, y, z, 15, 3.2, { source: o.id }); }
  }
  if (FC.mecanismes) FC.mecanismes.push({ id: 'engins', pas: (m) => engins(m) });
  // en Armageddon il n'y a ni but ni défaite : seule la facture compte
  if (FC.Monde) { const P = FC.Monde.prototype, juger = P._juger; P._juger = function (dt) { if (this.niveau.armageddon || this.niveau.libre) return; return juger.call(this, dt); }; }

  /* ───────── 2. la facture ───────── */
  // [au singulier, au pluriel, prix en écus]
  const PRIX = {
    'coupe-cristal': ['coupe en cristal', 'coupes en cristal', 140], 'plateau-verre': ['plateau de verre', 'plateaux de verre', 90], coupe: ['coupe', 'coupes', 45], vase: ['vase « de famille »', 'vases « de famille »', 320], bouteille: ['bouteille', 'bouteilles', 25], bocal: ['bocal', 'bocaux', 30], aquarium: ['aquarium', 'aquariums', 650], miroir: ['miroir (7 ans compris)', 'miroirs (7 ans chacun)', 210], vitre: ['vitre', 'vitres', 80], ampoule: ['ampoule', 'ampoules', 12], lampe: ['lampe à huile', 'lampes à huile', 75],
    table: ['table', 'tables', 180], tabouret: ['tabouret', 'tabourets', 40], chaise: ['chaise', 'chaises', 55], caisse: ['caisse', 'caisses', 35], 'petite-caisse': ['petite caisse', 'petites caisses', 22], carton: ['carton', 'cartons', 8], 'grand-carton': ['grand carton', 'grands cartons', 12], tonneau: ['tonneau', 'tonneaux', 95], planche: ['planche', 'planches', 15], quille: ['quille', 'quilles', 18], domino: ['domino géant', 'dominos géants', 24], brique: ['brique', 'briques', 6],
    statue: ['statue (copie)', 'statues (copies)', 480], gateau: ['gâteau', 'gâteaux', 70], 'gateau-anniversaire': ['gâteau d’anniversaire', 'gâteaux d’anniversaire', 130], piano: ['piano', 'pianos', 4200], 'piano-queue': ['piano à queue', 'pianos à queue', 9800], couronne: ['couronne', 'couronnes', 2500], cloche: ['cloche', 'cloches', 260], boulet: ['lustre de fonte', 'lustres de fonte', 190], enclume: ['enclume', 'enclumes', 120],
    'bloc-glace': ['bloc de glace', 'blocs de glace', 60], 'bonhomme-neige': ['bonhomme de neige', 'bonshommes de neige', 90], 'jarre-huile': ['jarre d’huile', 'jarres d’huile', 150], 'bidon-huile': ['bidon d’huile', 'bidons d’huile', 65], baril: ['baril de poudre', 'barils de poudre', 40], dynamite: ['dynamite', 'dynamites', 15], 'boite-feux': ['boîte de feux d’artifice', 'boîtes de feux d’artifice', 85], fusee: ['fusée', 'fusées', 300], 'poudre-trainee': ['traînée de poudre', 'traînées de poudre', 5], bougie: ['bougie', 'bougies', 4],
    brasero: ['brasero', 'braseros', 80], chaudiere: ['chaudière', 'chaudières', 1900], bouilloire: ['bouilloire', 'bouilloires', 150], marmite: ['marmite', 'marmites', 90], seau: ['seau', 'seaux', 14], bassine: ['bassine', 'bassines', 45], silo: ['trémie de sable', 'trémies de sable', 160], pile: ['grosse pile', 'grosses piles', 75], bobine: ['bobine', 'bobines', 900], robot: ['petit robot', 'petits robots', 1100], pingouin: ['pingouin', 'pingouins', 0], ventilateur: ['ventilateur', 'ventilateurs', 130], montgolfiere: ['montgolfière', 'montgolfières', 3600], 'ballon-helium': ['ballon', 'ballons', 6],
  };
  const PAR_MATIERE = { verre: 60, ceramique: 80, bois: 30, carton: 8, metal: 90, or: 1500, pierre: 25, platre: 70, glace: 40, neige: 20, tissu: 30, plastique: 10, gateau: 40, caoutchouc: 15 };
  const SANS_VALEUR = /^(crochet|foyer|prise|multiprise|potence|socle|mur|etagere|rail|cible|bouton|levier|poulie)/;
  const prixDe = (o) => PRIX[o.type] || [(FC.types[o.type] || {}).nom || o.type, ((FC.types[o.type] || {}).nom || o.type) + ' (lot)', PAR_MATIERE[o.matiere] || 25];
  const penche = (o) => 1 - 2 * (o.qx * o.qx + o.qz * o.qz);

  const F = (FC.facture = {});
  /* l'état des lieux, avant le premier tir */
  F.releve = (m) => m.objets.filter((o) => !o.projectile && !o.debris && !(o.fixe && !o.temoin) && !SANS_VALEUR.test(o.type) && (!o.temoin || o.type === 'nain' || o.type === 'canard' || o.type === 'pingouin'))
    .map((o) => ({ id: o.id, type: o.type, temoin: !!o.temoin, x: o.x, y: o.y, z: o.z, niveau: o.niveau || 0, droit: penche(o), prix: prixDe(o) }));
  /* la part abîmée d'un objet, de 0 à 1 */
  F.degat = (m, a) => {
    const o = m.parId.get(a.id);
    if (!o) return 1;
    let d = Math.max(1 - (o.vie === undefined ? 1 : o.vie), o.affaisse || 0, (o.noir || 0) * .9, o.fond === undefined ? 0 : 1 - o.fond, o.fele ? .6 : 0);
    if (o.matiere === 'metal' && o.vie <= .5) d = Math.max(d, .9);           // cabossé : bon pour la casse
    const vole = a.type === 'montgolfiere' || a.type === 'ballon-helium', attise = o.role === 'foyer' || o.role === 'bougie';
    const loin = vole ? 0 : Math.hypot(o.x - a.x, o.y - a.y, o.z - a.z);
    if (loin > 2) d = Math.max(d, .6); else if (loin > .8) d = Math.max(d, .45); else if (loin > .25) d = Math.max(d, .2);
    if (penche(o) < a.droit - .45) d = Math.max(d, .45);
    if (a.niveau - (o.niveau || 0) > .2) d = Math.max(d, .5);
    if (o.feu > .1 && !attise) d = Math.max(d, .5); else if (o.mouille > .5) d = Math.max(d, .15);
    if (o.gele > .5) d = Math.max(d, .2);
    return Math.min(1, d);
  };
  F.calculer = (m, releve, compte) => {
    const groupes = new Map();
    let total = 0, plein = 0, nain = 0, casses = 0;
    for (const a of releve) {
      const d = F.degat(m, a);
      if (a.temoin) { if (d > .1) nain++; continue; }
      plein += a.prix[2];
      if (d < .2) continue;                                   // une goutte d'eau n'est pas un sinistre
      total += a.prix[2] * d;
      const entier = d >= .99; if (entier) casses++;
      const cle = a.type + (entier ? '' : '~');
      let l = groupes.get(cle); if (!l) groupes.set(cle, (l = { n: 0, somme: 0, prix: a.prix, entier: entier }));
      l.n++; l.somme += a.prix[2] * d;
    }
    const part = plein ? total / plein : 0;
    let lignes = [...groupes.values()].map((l) => ({ n: l.n, texte: (l.n > 1 ? l.prix[1] : l.prix[0]) + (l.entier ? '' : ', à réparer'), montant: Math.round(l.somme) })).sort((a, b) => b.montant - a.montant);
    if (lignes.length > 9) { const reste = lignes.slice(8); lignes = lignes.slice(0, 8); lignes.push({ n: reste.reduce((s, l) => s + l.n, 0), texte: 'bricoles diverses', montant: reste.reduce((s, l) => s + l.montant, 0) }); }
    const frais = [], c = compte || {};
    if (c.explosions) frais.push({ texte: 'Tapage : ' + c.explosions + ' explosion' + (c.explosions > 1 ? 's' : ''), montant: c.explosions * 35 });
    if (c.feux) frais.push({ texte: 'Ramonage : ' + c.feux + ' départ' + (c.feux > 1 ? 's' : '') + ' de feu', montant: c.feux * 20 });
    const n = m.nappe; let flaque = 0; if (n) for (let i = 0; i < n.eau.length; i++) if (n.eau[i] > .08 || n.huile[i] > .08) flaque++;
    if (flaque > 12) frais.push({ texte: 'Serpillière (grand modèle)', montant: flaque * 2 });
    if (nain) frais.push({ texte: nain > 1 ? 'Préjudice moral des témoins' : 'Préjudice moral d’un témoin', montant: 250 * nain });
    const sous = lignes.reduce((s, l) => s + l.montant, 0) + frais.reduce((s, l) => s + l.montant, 0);
    if (sous) frais.push({ texte: 'Honoraires du vautour (12 %)', montant: Math.round(sous * .12) });
    return { lignes, frais, total: Math.round(sous * 1.12), part, casses, objets: releve.filter((a) => !a.temoin).length };
  };
  F.MENTIONS = [[.9, 'ARMAGEDDON CERTIFIÉ'], [.72, 'CATASTROPHE HOMOLOGUÉE'], [.5, 'BEAU SINISTRE'], [.3, 'DÉGÂTS DES EAUX'], [0, 'PETIT ACCROC']];
  // une étoile à 55 %, deux à 85 %, trois à 93 % en ne tirant qu'un tiers des boules (mesuré : viser au petit bonheur y arrive rarement).
  // Une salle trop fragile peut exiger mieux : etoile3 = { part, tirs }.
  F.trois = (munitions, salle) => Object.assign({ part: .93, tirs: Math.ceil(Object.values(munitions || {}).reduce((a, b) => a + b, 0) / 3) }, salle && salle.etoile3);
  F.etoiles = (part, tirs, munitions, salle) => { const t = F.trois(munitions, salle); return part >= t.part && tirs <= t.tirs ? 3 : part >= .85 ? 2 : part >= .55 ? 1 : 0; };

  /* ───────── 3. l'habillage (navigateur seulement) ───────── */
  if (typeof document === 'undefined') return;

  /* les modèles des engins, pour le râtelier et pour le vol */
  if (g.THREE && FC.maille) {
    const avant = FC.fabriqueMunition;
    const corps = {
      rafale: (r) => [FC.maille(FC.geo.boule(r, r, r, 18), { couleur: 'laiton', matiere: 'metal' }), FC.maille(FC.geo.tore(r * .98, r * .2, 20, 8), { couleur: 'rouge', matiere: 'lisse' }, [0, 0, 0], [Math.PI / 2, 0, 0])],
      scie: (r) => [FC.maille(FC.geo.engrenage(r * .92, 16, r * .24, r * .2, r * .16, 0), { couleur: '#cdd9e6', matiere: 'metal' }), FC.maille(FC.geo.cylindre(r * .34, r * .3, 20, r * .04), { couleur: 'rouge', matiere: 'lisse' }, [0, 0, 0], [Math.PI / 2, 0, 0]), FC.maille(FC.geo.rivet(r * .14), { couleur: 'laiton', matiere: 'metal' }, [0, 0, r * .16])],
      vortex: (r) => [FC.maille(FC.geo.boule(r * .72, r * .72, r * .72, 20), { couleur: '#160f22', matiere: 'lisse' }), FC.maille(FC.geo.tore(r, r * .09, 28, 8), { couleur: '#b36bff', matiere: 'lumineux', lumineux: .8 }, [0, 0, 0], [1.2, .2, 0]), FC.maille(FC.geo.tore(r * 1.25, r * .06, 28, 8), { couleur: '#6de8ff', matiere: 'lumineux', lumineux: .8 }, [0, 0, 0], [1.9, -.5, 0])],
    };
    FC.fabriqueMunition = (id) => (corps[id] ? () => FC.groupe([FC.groupe(corps[id](ENGINS[id].rayon))]) : avant && avant(id));
  }

  const J = FC.jeu;
  const el = (balise, classe, texte, parent) => { const e = document.createElement(balise); if (classe) e.className = classe; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  const bouton = (parent, classe, texte, f) => { const b = el('button', 'fc-btn ' + classe, texte, parent); b.type = 'button'; b.onclick = (e) => { e.preventDefault(); if (FC.son && FC.son.allumer) FC.son.allumer(FC.son.voulu ? FC.son.voulu() : true); f(b); }; return b; };
  const lire = (k, d) => { try { const v = localStorage.getItem('voyages.fracas.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const garder = (k, v) => { try { localStorage.setItem('voyages.fracas.' + k, JSON.stringify(v)); } catch (e) { /* mémoire fermée */ } };
  const ecus = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' écus';
  FC.ui = { el, bouton, lire, garder, ecus };

  /* à la fin de chaque chargement de niveau : chacun de mes modules s'inscrit ici */
  FC.surCharge = FC.surCharge || [];
  if (J) J.surCharge = (n) => { for (const f of FC.surCharge) { try { f(n); } catch (e) { console.warn(e); } } };

  /* une fenêtre pleine page, avec son en-tête et sa croix */
  function livre(titre, classe, surFermer) {
    const v = el('div', 'fc-voile fc-mien', null, document.body), b = el('div', 'fc-livre ' + (classe || ''), null, v);
    const t = el('header', null, null, b); el('h2', null, titre, t);
    const fermer = () => { v.remove(); if (surFermer) surFermer(); };
    bouton(t, '', '✕', fermer).setAttribute('aria-label', 'Fermer');
    return { v, b, tete: t, fermer };
  }
  FC.ui.livre = livre;

  /* ───── le décor, au choix (Armageddon et atelier) ───── */
  const DECORS = { theatre: 'Théâtre', salon: 'Salon', labo: 'Laboratoire', cuisine: 'Cuisine', banquise: 'Banquise', foire: 'Foire', bain: 'Salle de bain', bazar: 'Bazar', buanderie: 'Buanderie', cabinet: 'Cabinet', chambre: 'Chambre', chateau: 'Château', fete: 'Fête', grenier: 'Grenier', tombeau: 'Tombeau', lune: 'Sur la Lune' };
  FC.decors = DECORS;
  const vignettes = {};
  function vignette(nom, toile) {
    const x = toile.getContext('2d'), src = FC.images && FC.images['decor-' + nom];
    if (vignettes[nom]) { x.drawImage(vignettes[nom], 0, 0); return; }
    x.fillStyle = '#7c5a86'; x.fillRect(0, 0, toile.width, toile.height);
    if (!src) return;
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = toile.width; c.height = toile.height; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); vignettes[nom] = c; x.drawImage(c, 0, 0); };
    im.src = src;
  }
  /* une bande à faire défiler ; surChoix(nom ou null = « celui d'origine ») */
  FC.choixDecor = function (parent, courant, surChoix, origine) {
    const bande = el('div', 'fc-decors', null, parent), tous = [];
    const carte = (nom, texte) => {
      const b = bouton(bande, 'fc-decor' + ((courant || null) === nom ? ' fc-ici' : ''), '', () => { for (const t of tous) t.classList.remove('fc-ici'); b.classList.add('fc-ici'); courant = nom; surChoix(nom); });
      if (nom) { const c = el('canvas', null, null, b); c.width = 128; c.height = 72; vignette(nom, c); } else el('i', null, '✦', b);
      el('span', null, texte, b); tous.push(b);
    };
    if (origine !== false) carte(null, 'D’origine');
    for (const k in DECORS) if (!FC.images || FC.images['decor-' + k]) carte(k, DECORS[k]);
    requestAnimationFrame(() => { const ici = bande.querySelector('.fc-ici'); if (ici) bande.scrollLeft = ici.offsetLeft - bande.clientWidth / 2; });
    return bande;
  };

  /* ───── la salle en cours ───── */
  let salle = null;   // { n, releve, compte, facture, montre, finie, t }
  let hud = null, panneau = null, ecoute = false;
  function retirer() { if (hud) { hud.remove(); hud = null; } if (panneau) { panneau.remove(); panneau = null; } salle = null; document.body.classList.remove('fc-arma'); }
  function ecouter() {
    if (ecoute || !J.s) return; ecoute = true;
    const ev = J.s.evenement;
    J.s.evenement = function (e) {
      if (salle && J.m && J.m.tirs) { if (e.type === 'explose') salle.compte.explosions++; else if (e.type === 'feu') salle.compte.feux++; }
      return ev.apply(this, arguments);
    };
  }
  FC.surCharge.push((n) => {
    retirer();
    if (!n.armageddon) return;
    ecouter();
    document.body.classList.add('fc-arma');
    salle = { n, releve: F.releve(J.m), compte: { explosions: 0, feux: 0 }, montre: 0, t: 0, dernierTir: 0, tirs: 0 };
    hud = el('div', 'fc-degats', null, document.body);
    el('small', null, 'Dégâts', hud);
    salle.chiffre = el('b', null, '0 écus', hud);
    const jauge = el('div', 'fc-jauge', null, hud); salle.barre = el('i', null, null, jauge); salle.pourcent = el('em', null, '0 %', jauge);
  });
  const resteDe = () => Object.values(J.m.stock || {}).reduce((a, b) => a + (b > 0 ? b : 0), 0);
  setInterval(() => {
    if (!salle || !J.m || J.niveau !== salle.n || document.hidden || (FC.cinema && FC.cinema.actif())) return;
    const f = F.calculer(J.m, salle.releve, salle.compte);
    salle.montre += (f.total - salle.montre) * .5; if (Math.abs(f.total - salle.montre) < 5) salle.montre = f.total;
    salle.chiffre.textContent = ecus(salle.montre);
    salle.barre.style.width = Math.round(f.part * 100) + '%'; salle.pourcent.textContent = Math.round(f.part * 100) + ' %';
    // plus de boules : la facture arrive quand le vacarme est fini
    if (J.m.tirs !== salle.tirs) { if (J.m.tirs < salle.tirs) salle.finie = false; salle.tirs = J.m.tirs; salle.dernierTir = 0; salle.t = 0; }
    salle.dernierTir += .25;
    if (salle.finie || !J.m.tirs) return;
    if (!resteDe() || f.part > .97) {
      salle.t = J.m.calme ? salle.t + .25 : 0;
      if (salle.t >= 1.5 || salle.dernierTir > 13) { salle.finie = true; montrerFacture(); }
    }
  }, 250);

  const VAUTOUR = '<svg viewBox="0 0 200 250" aria-hidden="true"><g stroke="#241a22" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">'
    + '<path d="M40 232C14 190 22 128 66 106c34-17 78-6 92 26 16 36 10 82-12 100z" fill="#4a3148"/>'
    + '<path d="M44 150c-18 22-20 52-6 74l14-18 6 24 14-22 10 22 6-30z" fill="#38243a"/>'
    + '<path d="M62 112c-4 14 10 24 24 18 10 14 30 14 40 2 14 8 28-2 24-18-22 6-64 6-88-4z" fill="#fff3e0"/>'
    + '<path d="M86 112c-6-24-6-44 6-62l30 6c-2 18-2 34 6 52z" fill="#e59a8c"/>'
    + '<ellipse cx="108" cy="54" rx="38" ry="36" fill="#eda596"/>'
    + '<path d="M126 52c30-6 56 6 58 28 1 12-5 20-14 24 3-14-4-22-18-22-14 0-24-2-30-10z" fill="#f6c23a"/>'
    + '<path d="M94 20c4-14 16-16 18-4 8-10 20-4 14 8" fill="none"/>'
    + '<circle cx="96" cy="50" r="13" fill="#fff"/><circle cx="128" cy="48" r="13" fill="#fff"/><path d="M109 49h6M83 46l-12-6" fill="none"/>'
    + '<circle cx="99" cy="52" r="4.5" fill="#241a22" stroke="none"/><circle cx="131" cy="50" r="4.5" fill="#241a22" stroke="none"/>'
    + '<path d="M82 33l24 6M142 30l-22 8" fill="none"/>'
    + '<path d="M70 246l8-18 8 18M118 246l8-18 8 18" fill="none"/>'
    + '<path d="M134 150c22 0 40 8 50 22l-16 4 10 14-30-8z" fill="#4a3148"/></g></svg>';

  function montrerFacture() {
    if (!salle || panneau) return;
    const n = salle.n, f = F.calculer(J.m, salle.releve, salle.compte), reste = resteDe();
    const etoiles = F.etoiles(f.part, J.m.tirs, n.munitions, n), mention = F.MENTIONS.find((x) => f.part >= x[0])[1];
    const scores = lire('armageddon', {}), ancien = scores[n.id] || { total: 0, etoiles: 0 };
    const record = f.total > ancien.total;
    if (etoiles && window.MENU && window.MENU.reussir) window.MENU.reussir(FC.chapitreId && FC.chapitreId(n.id));
    if (J.m.tirs) { scores[n.id] = { total: Math.max(f.total, ancien.total), etoiles: Math.max(etoiles, ancien.etoiles) }; garder('armageddon', scores); }
    panneau = el('div', 'fc-voile fc-mien fc-voile-facture', null, document.body);
    const boite = el('div', 'fc-facture', null, panneau);
    const oiseau = el('div', 'fc-oiseau', null, boite); oiseau.innerHTML = VAUTOUR;
    el('p', 'fc-parole', f.part > .82 ? 'Du travail d’artiste. Par chèque ou en liquide ?' : f.part > .45 ? 'J’ai tout noté. Surtout les zéros.' : 'C’est tout ? Je me suis déplacé pour ça ?', oiseau);
    const feuille = el('div', 'fc-feuille', null, boite);
    el('h2', null, 'Facture', feuille);
    el('p', 'fc-entete', 'Vautour et Neveux, sinistres en tous genres · ' + n.nom, feuille);
    const liste = el('div', 'fc-lignes', null, feuille);
    const ligne = (texte, montant, classe) => { const l = el('div', classe || null, null, liste); el('span', null, texte, l); el('i', null, null, l); el('b', null, ecus(montant).replace(' écus', ''), l); l.style.animationDelay = liste.childElementCount * .07 + 's'; };
    if (!f.lignes.length) el('p', 'fc-vide', 'Rien de cassé. Le décor te remercie.', liste);
    for (const l of f.lignes) ligne(l.n + ' × ' + l.texte, l.montant);
    for (const l of f.frais) ligne(l.texte, l.montant, 'fc-frais');
    const tot = el('div', 'fc-total', null, feuille); el('span', null, 'Total', tot); el('b', null, ecus(f.total), tot);
    el('div', 'fc-tampon', mention, feuille);
    el('p', 'fc-bilan', '★★★'.slice(0, etoiles) + '☆☆☆'.slice(0, 3 - etoiles) + '  ' + Math.round(f.part * 100) + ' % démoli' + (record && J.m.tirs && ancien.total ? ' · nouveau record !' : ''), feuille);
    if (etoiles < 3) { const t = F.trois(n.munitions, n); el('p', 'fc-astuce', '★★★ : ' + Math.round(t.part * 100) + ' % démoli avec ' + t.tirs + ' boules au plus.', feuille); }
    const act = el('div', 'fc-actions', null, feuille);
    const fermer = () => { if (panneau) { panneau.remove(); panneau = null; } };
    if (reste) bouton(act, 'fc-large', 'Continuer à casser', fermer);
    else bouton(act, 'fc-large', 'Admirer', fermer);
    bouton(act, 'fc-large', '↻ Recommencer', () => { fermer(); J.charger(J.niveau); });
    const i = FC.armageddon.findIndex((x) => x.id === n.id);
    bouton(act, 'fc-large fc-fort', 'Salle suivante ▶', () => { fermer(); entrer(FC.armageddon[(i + 1) % FC.armageddon.length]); });
    bouton(act, 'fc-large', 'Les salles', () => { fermer(); ouvrir(); });
    if (FC.son && FC.son.commande) FC.son.commande(etoiles ? 'gagne' : 'page');
  }
  FC.montrerFacture = montrerFacture;

  /* ───── le choix de la salle ───── */
  function entrer(n) {
    const d = lire('decor-armageddon', null);
    return J.charger(Object.assign({}, n, d ? { decor: d } : null));
  }
  FC.entrerArmageddon = entrer;
  function ouvrir() {
    const w = livre('Armageddon', 'fc-salles'), scores = lire('armageddon', {});
    el('p', 'fc-sous', 'Aucune énigme. Casse le plus cher possible : le vautour fait les comptes.', w.b);
    const gr = el('div', 'fc-niveaux', null, w.b);
    FC.armageddon.forEach((n, i) => {
      const c = bouton(gr, 'fc-carte', '', () => { w.fermer(); entrer(n); });
      el('b', null, String(i + 1), c); el('span', null, n.nom, c);
      const s = scores[n.id];
      el('em', null, s ? '★★★'.slice(0, s.etoiles) + '☆☆☆'.slice(0, 3 - s.etoiles) : '☆☆☆', c);
      el('small', null, s ? ecus(s.total) : 'intacte', c);
    });
    el('p', 'fc-sous', 'Le décor', w.b);
    FC.choixDecor(w.b, lire('decor-armageddon', null), (nom) => garder('decor-armageddon', nom));
  }
  FC.ouvrirArmageddon = ouvrir;
  (FC.modes = FC.modes || []).push({ id: 'armageddon', nom: 'Armageddon', phrase: 'Huit salles à raser, des engins, et la facture à la sortie.', ouvrir });
})(typeof window !== 'undefined' ? window : globalThis);
