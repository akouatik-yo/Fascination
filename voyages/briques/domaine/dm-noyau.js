/* Le domaine · la visite : caméra fixe par vue, regard libre et lent, déplacement d'un toucher, modules, scènes finies.
   DM.ouvrir(hote, { lieu, vue, surModule(id, scene, m), surMenu() }) ; .aller('lieu/vue') ; .pause() ; .reprendre() ; .fermer() ; .etat() ; .retour().
   Les lieux viennent de dm-ile.js et dm-pieces.js (DM.lieu) ; three.js reçoit (x, h, y). Rien ne se dessine tant que rien ne bouge. */
(function () {
  'use strict';
  const DM = (window.DM = window.DM || {}), T = window.THREE;
  DM.lieux = DM.lieux || {}; DM.finies = DM.finies || {};
  /* les pièces dont la vraie scène peut exister (brique manoir) : montrée à la place des volumes si ses fichiers sont là */
  for (const id of ['hall', 'salon', 'bibliotheque', 'verriere', 'cathedrale', 'salle-de-jeu']) if (DM.finies[id] === undefined) DM.finies[id] = { scene: id };
  let ICI; try { ICI = new URL('.', (document.currentScript && document.currentScript.src) || location.href).href; } catch (e) { ICI = 'file:///'; }   // (page unique : rien à lire à côté)
  const q = new URLSearchParams(location.search);
  DM.cheminScenes = DM.cheminScenes || new URL(q.get('scenes') && /^[\w./-]+$/.test(q.get('scenes')) ? q.get('scenes').replace(/\/?$/, '/') : '../manoir/scenes/', ICI).href;

  /* ---------- noms ---------- */
  DM.NIVEAUX = [['ile', 'L’île'], ['rdc', 'Rez-de-chaussée'], ['etage', 'Premier étage'], ['combles', 'Combles et tours'], ['sous-sol', 'Sous-sol']];
  const N = (nom, niveau) => ({ nom, niveau });
  DM.NOMS = { jetee: N('La jetée et le phare', 'ile'), lagon: N('Le lagon', 'ile'), dunes: N('Les dunes', 'ile'), marais: N('Le marais', 'ile'), bois: N('Le bois tordu', 'ile'), jardins: N('Les jardins et le labyrinthe', 'ile'),
    hall: N('Le hall du sablier', 'rdc'), salon: N('Le salon du feu', 'rdc'), 'salle-a-manger': N('La salle à manger', 'rdc'), cuisine: N('La cuisine', 'rdc'), bibliotheque: N('La grande bibliothèque', 'rdc'), cathedrale: N('La cathédrale', 'rdc'), verriere: N('La grande verrière', 'rdc'),
    couloir: N('Le couloir des chambres', 'etage'), galerie: N('La galerie des portraits', 'etage'), 'chambre-joueur': N('Ta chambre', 'etage'), 'chambre-hiver': N('La chambre d’hiver', 'etage'), tisserand: N('La chambre du tisserand', 'etage'), 'chambre-qui-ment': N('La chambre qui ment', 'etage'), 'salle-de-bains': N('La salle de bains', 'etage'), 'salle-de-jeu': N('La salle de jeu', 'etage'),
    combles: N('Les combles', 'combles'), horloge: N('La tour de l’horloge', 'combles'), observatoire: N('L’observatoire', 'combles'), foudre: N('La tour de la foudre', 'combles'), caves: N('Les caves et la champignonnière', 'sous-sol'), porte: N('La porte aux sept clés', 'sous-sol'), cube: N('La salle du cube', 'sous-sol') };
  /* module → [nom, vignette (scène du plan des menus)] */
  const M = (s) => Object.fromEntries(s.split(';').map((x) => { const [id, nom, v] = x.split('|'); return [id, { nom, vignette: v }]; }));
  DM.MODULES = M('phare|Le phare aux trois ombres|mer;eau|L’Eau|cote;abysses|Les abysses|l0;artifice|Les feux d’artifice|spectacle;sable|Le sable|dunes;murmuration|La Murmuration|marais;refuge|Le refuge vivant|refuge;fourmiliere|La Fourmilière|jardin;lucioles|Les lucioles|vallee;ruche|Ruche|ruche;arachnofolies|Arachnofolies|epeire;feu|Le feu|foyer;lave|La lampe à lave|lampe;cymatique|La Note qu’on peut ramasser|plaque;iles|Les Îles de la casserole|ile;sirop|La Lettre dans le sirop|lettre;cherche|Le grand livre des trouvailles|livre;herbier|L’Herbier de l’infini|explorer;graveur|Le Graveur à deux mains|pendules;kaleidoscope|La Cathédrale de poche|nef;resonance|Résonance|salle;lumiere|Lumière|console;sillage|Sillage|nacre;lutherie|L’Orchestre impossible|arche;aquareve|Aquarêve|isle;lois|L’Aquarium des lois minuscules|menagerie;paillasse|Paillasse & Compagnie|piece;blob|Le Blob|nourrir;ferrofluide|Le ferrofluide|foret;cristal|Le Cristal|flocon;chaos|Le Tisserand du chaos|deux-fils;auberge|L’Auberge des témoins|vestibule;bulles|La peau du ciel|bulle;fracas|Fracas !|fete;badaboum|Badaboum & Fils|mimosas;patatras|La Maison Patatras|maison;maladroits|Les maladroits|table;grenier|La Compagnie du Grenier|grenier;rouages|Le Temps des rouages|horloge;asteria|Astéria|m31;nimbus|Nimbus|nuages;egide|Égide|iris;mycelium|Le Mycélium|colonisation');
  DM.nomLieu = (id) => (DM.lieux[id] && DM.lieux[id].nom) || (DM.NOMS[id] && DM.NOMS[id].nom) || id;
  DM.niveauLieu = (id) => (DM.lieux[id] && DM.lieux[id].niveau) || (DM.NOMS[id] && DM.NOMS[id].niveau) || 'rdc';
  DM.visitable = (id) => !!(DM.lieux[id] && DM.lieux[id].vues.length);

  /* ---------- mémoire de l'appareil ---------- */
  DM.garde = {
    lire(k, d) { try { const v = JSON.parse(localStorage.getItem('vy-dm-' + k)); return v == null ? d : v; } catch (e) { return d; } },
    ecrire(k, v) { try { localStorage.setItem('vy-dm-' + k, JSON.stringify(v)); } catch (e) { /* refusé : tant pis */ } },
  };
  /* ---------- une scène, un lieu ----------
     Un module peut être à plusieurs endroits, jamais deux fois sur la même scène. Une « place » a pour clé « module » (entrée normale) ou « module:scene ».
     Le carnet (DM.carnetEtat) : places = { clé: lieu } (déplacées), ajouts = [{ id, scene, lieu }], avis = { clé: 'garder' | 'retirer' } (propositions). */
  DM.DISPOSITION = 2;     // numéro de la disposition bâtie dans la maquette : les choix faits sur une version ancienne sont archivés, jamais rejoués
  const NEUF = () => ({ v: DM.DISPOSITION, places: {}, ajouts: [], avis: {} });
  (function archiver() {
    try {
      const vieux = localStorage.getItem('vy-dm-carnet-places');
      if (vieux) { localStorage.setItem('vy-dm-carnet-places-v1', vieux); localStorage.removeItem('vy-dm-carnet-places'); }
      const c = localStorage.getItem('vy-dm-carnet-choix');
      if (c && JSON.parse(c).v !== DM.DISPOSITION) { localStorage.setItem('vy-dm-carnet-choix-v' + JSON.parse(c).v, c); localStorage.removeItem('vy-dm-carnet-choix'); }
    } catch (e) { /* mémoire refusée */ }
  })();
  DM.carnetEtat = Object.assign(NEUF(), DM.garde.lire('carnet-choix', {}));
  DM.noterCarnet = () => DM.garde.ecrire('carnet-choix', DM.carnetEtat);
  DM.cle = (m) => (m.scene ? m.id + ':' + m.scene : m.id);
  /* la scène qu'ouvre l'entrée normale : celle de la vignette du module */
  DM.sceneDe = (m) => m.scene || (DM.MODULES[m.id] && DM.MODULES[m.id].vignette) || '';
  DM.nomModule = (id) => (DM.MODULES[id] ? DM.MODULES[id].nom : id);
  DM.nomScene = (id, sc) => { const x = ((DM.SCENES && DM.SCENES[id]) || []).find((q) => q[0] === sc); return x ? x[1] : sc; };
  /* ce qu'on écrit sur la carte : le nom de la scène (ou le nom propre du lieu), et dessous celui du module */
  DM.titre = (m) => m.nom || (m.scene ? DM.nomScene(m.id, m.scene) : DM.nomModule(m.id));
  DM.sousTitre = (m) => (DM.titre(m) !== DM.nomModule(m.id) && DM.MODULES[m.id] ? DM.nomModule(m.id) : '');
  DM.designer = (m) => DM.titre(m) + (DM.sousTitre(m) ? ' (' + DM.sousTitre(m) + ')' : '');
  /* comment on y entre (dm-entrees.js) : la façon, écrite sur la carte, et le geste, écrit sur le bouton */
  const FACONS = { 'sur-place': 'se joue sur place', approche: 'on s’approche', traverse: 'on traverse l’objet' };
  DM.entree = (m) => { const T = DM.ENTREES || {}, [entree, geste] = T[DM.cle(m)] || T[m.id] || []; return { entree, geste: geste || 'Y aller', facon: FACONS[entree] || '' }; };
  /* toutes les places, où qu'elles soient : celles de la maquette, puis les ajouts */
  DM.places = () => {
    const l = [];
    for (const k in DM.lieux) for (const m of DM.lieux[k].modules) l.push({ m, origine: k, cle: DM.cle(m) });
    for (const a of DM.carnetEtat.ajouts) if (DM.MODULES[a.id]) { const m = { id: a.id, scene: a.scene, ajout: true, taille: 1.4 }; l.push({ m, origine: a.lieu, cle: DM.cle(m) }); }
    const C = DM.carnetEtat;
    return l.map((p) => Object.assign(p, { lieu: C.places[p.cle] || p.origine, avis: C.avis[p.cle] }));
  };
  DM.place = (cle) => DM.places().find((p) => p.cle === cle);
  /* « proposition » tant qu'elle n'est pas gardée */
  DM.etatModule = (m) => (m.etat === 'proposition' && DM.carnetEtat.avis[DM.cle(m)] === 'garder' ? undefined : m.etat);
  /* les modules d'un lieu : ceux du lieu, moins les partis et les retirés, plus les arrivés (sans place : « libre ») */
  DM.modulesDe = (id) => DM.places().filter((p) => p.lieu === id && p.avis !== 'retirer')
    .map((p) => Object.assign({}, p.m, { cle: p.cle, libre: p.m.ajout || p.origine !== id }));

  /* ---------- outils ---------- */
  const RAD = Math.PI / 180, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const el = (tag, cls, parent, texte) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  DM.el = el;
  const bouton = (cls, parent, texte, faire) => { const b = el('button', cls, parent, texte); b.type = 'button'; if (faire) b.addEventListener('click', (ev) => { ev.stopPropagation(); faire(ev); }); return b; };
  DM.bouton = bouton;
  DM.interne = () => E;
  /* lire un fichier voisin : file:// (application Android) ne connaît pas fetch */
  const lireBlob = (url) => new Promise((ok, non) => { const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'blob'; x.onload = () => ((x.status === 200 || x.status === 0) && x.response && x.response.size ? ok(x.response) : non(new Error('absent'))); x.onerror = () => non(new Error('absent')); x.send(); });
  DM.lireBlob = lireBlob;

  DM.outils = DM.outils || [];          // boutons en haut à droite : { id, nom, faire }
  DM.actionsModule = DM.actionsModule || []; // boutons de la fiche d'un module : { id, nom, faire(moduleId) }
  const ecouteurs = [];
  DM.sur = (f) => ecouteurs.push(f);
  const dire = (quoi, d) => ecouteurs.forEach((f) => { try { f(quoi, d); } catch (e) { console.error(e); } });

  let E = null;

  /* ---------- la scène en volumes ---------- */
  function monterMoteur() {
    if (E.r) return;
    const c = el('canvas', 'dm-toile'); c.setAttribute('aria-label', 'Le domaine en volumes simples'); E.hote.insertBefore(c, E.hote.firstChild);
    const r = E.r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    E.scene = new T.Scene(); DM.lumieres(E.scene); E.cam = new T.PerspectiveCamera(50, 1, .08, 2500); E.cam.rotation.order = 'YXZ';
    E.modules = new T.Group(); E.scene.add(E.modules);
    c.addEventListener('webglcontextlost', (x) => x.preventDefault()); c.addEventListener('webglcontextrestored', () => salir());
    tailler();
  }
  const jeterGroupe = (g) => g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  function libererMoteur() {
    if (!E.r) return;
    viderModules();
    for (const [, g] of E.cache) { E.scene.remove(g); jeterGroupe(g); g.traverse((o) => { if (o.material) o.material.dispose(); }); }
    E.cache.clear(); E.r.dispose(); E.r.forceContextLoss(); E.r.domElement.remove(); E.r = E.scene = E.cam = E.modules = null;
  }
  function batir(id) {
    let g = E.cache.get(id);
    if (g) { E.cache.delete(id); E.cache.set(id, g); return g; }
    const d = DM.lieux[id]; if (!d) return null;
    const V = new DM.Volumes();
    try { d.batir(V); g = V.groupe(); } catch (e) { console.error('lieu ' + id, e); return null; }
    g.visible = false; g.userData.lieu = id; g.userData.gens = V.gens; E.cache.set(id, g); E.scene.add(g); g.updateMatrixWorld(true);
    return g;
  }
  /* on montre le lieu et ceux qu'on voit par les ouvertures ; on n'en garde que quelques-uns en mémoire */
  function montrerLieux(id) {
    const vus = [id, ...DM.lieux[id].voir].filter((x) => DM.lieux[x]);
    for (const x of vus) batir(x);
    for (const [k, g] of E.cache) g.visible = vus.includes(k);
    for (const [k, g] of E.cache) { if (E.cache.size <= Math.max(6, vus.length)) break; if (!vus.includes(k)) { E.scene.remove(g); jeterGroupe(g); E.cache.delete(k); } }
  }

  /* ---------- les modules : un socle et une carte ---------- */
  function viderModules() {
    if (!E.modules) return;
    for (const o of [...E.modules.children]) { E.modules.remove(o); o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }
    E.cartes = [];
  }
  const ETIQUETTES = { proposition: ['proposition', '#7a4fb0'], 'a-creer': ['à créer', '#b4532f'] };
  function toileCarte(m) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 420; const x = c.getContext('2d'), etat = DM.etatModule(m), sous = DM.sousTitre(m);
    const ecrire = (texte, y, grand, petit, gras) => { let t = grand; do { x.font = gras + t + 'px system-ui, sans-serif'; t -= 2; } while (x.measureText(texte).width > 480 && t > petit); x.fillText(texte, 256, y); };
    const peindre = (im) => {
      x.fillStyle = '#fbf6ec'; x.fillRect(0, 0, 512, 420);
      x.fillStyle = '#d8cbb2'; x.fillRect(12, 12, 488, 300);
      if (im) x.drawImage(im, 12, 12, 488, 300);
      x.fillStyle = '#3b3128'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const facon = DM.entree(m).facon;
      if (sous) { ecrire(DM.titre(m), 333, 38, 24, '600 '); x.fillStyle = '#6d6258'; ecrire(sous, 365, 26, 18, ''); } else ecrire(DM.titre(m), facon ? 346 : 366, 46, 24, '600 ');
      if (facon) { x.fillStyle = '#8a5a2b'; ecrire(facon, sous ? 392 : 386, 25, 18, 'italic '); }
      x.lineWidth = 8;
      if (etat) {
        const [mot, teinte] = ETIQUETTES[etat]; x.strokeStyle = teinte; x.setLineDash([26, 16]); x.strokeRect(6, 6, 500, 408); x.setLineDash([]);
        x.font = '700 34px system-ui, sans-serif'; const l = x.measureText(mot).width + 36; x.fillStyle = teinte; x.fillRect(12, 12, l, 54); x.fillStyle = '#fff'; x.fillText(mot, 12 + l / 2, 40);
      } else { x.strokeStyle = '#8a7960'; x.strokeRect(4, 4, 504, 412); }
    };
    peindre(null); return { c, peindre };
  }
  /* la page autonome porte ses vignettes en données (DM.vignettes, « module/scène ») ; sinon on lit le fichier de la brique des menus */
  function vignette(m) {
    const f = m.page ? m.page + '/' + m.page : m.id + '/' + DM.sceneDe(m);
    if (DM.vignettes) { const im = new Image(); if (!DM.vignettes[f]) return Promise.reject(new Error('sans vignette')); im.src = DM.vignettes[f]; return im.decode().then(() => im); }
    return lireBlob(new URL('../menu/vignettes/' + f + '.webp', ICI).href).then(createImageBitmap);
  }
  /* une borne d'arcade : caisson, écran penché qui porte la carte, pupitre, enseigne lumineuse */
  function poserBorne(g, m, ou, mat) {
    const [x, y, h] = ou.pos, a = (180 - ou.az) * RAD, l = m.taille || .95, ht = l * 420 / 512, axe = new T.Vector3(Math.sin(a), 0, Math.cos(a)), au = (v, haut) => new T.Vector3(x, h + haut, y).addScaledVector(axe, v);
    const bloc = (lx, ly, lz, v, haut, couleur, penche = 0) => { const b = new T.Mesh(new T.BoxGeometry(lx, ly, lz), couleur.isMaterial ? couleur : new T.MeshLambertMaterial({ color: couleur })); b.rotation.set(penche, a, 0, 'YXZ'); b.position.copy(au(v, haut)); g.add(b); };
    bloc(l + .16, .95, .74, 0, .475, 0x4a4152);                                   // le caisson
    bloc(l + .16, ht + .14, .12, -.16, .95 + ht / 2, 0x2f2a38, -.2);              // le dos de l'écran, penché
    for (const s of [-1, 1]) { const q = au(-.02, 1.2); q.addScaledVector(new T.Vector3(axe.z, 0, -axe.x), s * (l / 2 + .1)); const f = new T.Mesh(new T.BoxGeometry(.05, 1.9, .6), new T.MeshLambertMaterial({ color: 0x4a4152 })); f.rotation.y = a; f.position.set(q.x, h + .95, q.z); g.add(f); }
    bloc(l + .1, .07, .34, .32, .98, 0xd8cbb2, .22);                              // le pupitre
    for (const [dx, c] of [[-.2, 0xd05a4e], [.06, 0xd9a441], [.22, 0x6f9bd1]]) { const b = new T.Mesh(new T.CylinderGeometry(.045, .045, .07, 10), new T.MeshBasicMaterial({ color: c })); b.position.copy(au(.34, 1.04)).addScaledVector(new T.Vector3(axe.z, 0, -axe.x), dx); g.add(b); }
    bloc(l + .18, .24, .42, -.14, 1.07 + ht, new T.MeshBasicMaterial({ color: { rouge: 0xff6b57, bleu: 0x5fc4ff, vert: 0x8fe06a }[m.borne] || 0xffc94d }));   // l'enseigne
    const e = new T.Mesh(new T.PlaneGeometry(l, ht), mat); e.rotation.set(-.2, a, 0, 'YXZ'); e.position.copy(au(-.085, .95 + ht / 2)); g.add(e);
    return e.position.clone();
  }
  function poserCarte(m, ou) {
    const g = new T.Group(); g.userData.module = m.cle; const taille = m.taille || 1.6, ht = taille * 420 / 512, pos = ou.pos, az = ou.az;
    const { c, peindre } = toileCarte(m), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new T.MeshBasicMaterial({ map: tex });
    let centre = new T.Vector3(pos[0], pos[2] + .36 + ht / 2, pos[1]);
    if (m.borne) centre = poserBorne(g, m, ou, mat);
    else {
      const socle = new T.Mesh(new T.CylinderGeometry(.5, .58, .34, 20), new T.MeshLambertMaterial({ color: 0xd9a441 })); socle.position.set(pos[0], pos[2] + .17, pos[1]); g.add(socle);
      for (const k of [0, 180]) { const p = new T.Mesh(new T.PlaneGeometry(taille, ht), mat); const a = (180 - az + k) * RAD; p.rotation.y = a; p.position.copy(centre).add(new T.Vector3(Math.sin(a) * .006, 0, Math.cos(a) * .006)); g.add(p); }
    }
    E.modules.add(g);
    if (DM.MODULES[m.id] || m.page) vignette(m).then((im) => { if (!E || !g.parent) return; peindre(im); tex.needsUpdate = true; salir(); }).catch(() => {});
    return { id: m.cle, m, centre, taille, ht, az, g };
  }
  /* une place libre pour un module arrivé d'ailleurs : devant la première vue, sur le sol, sans mur entre, loin des autres */
  function placeLibre(id, pris) {
    const d = DM.lieux[id], rc = new T.Raycaster();
    /* dehors, le sol est celui de l'île (un autre lieu dessiné) : on prend tout ce qui est montré avec le lieu */
    const solide = [id, ...d.voir].map((k) => E.cache.get(k)).filter(Boolean).flatMap((g) => g.children.filter((o) => o.isMesh));
    let secours = null;
    for (const ecart of [.45, 1.3]) for (const v of d.vues) for (const dist of [4.5, 3.2, 6, 8]) for (const e of [0, -22, 22, -40, 40, -60, 60]) {
      const a = (v.az + e) * RAD, x = v.pos[0] + Math.sin(a) * dist, y = v.pos[1] - Math.cos(a) * dist, az = (v.az + e + 180) % 360;
      rc.set(new T.Vector3(x, v.pos[2], y), new T.Vector3(0, -1, 0)); rc.far = 5;
      const sol = rc.intersectObjects(solide, false)[0];
      const h = sol ? sol.point.y : v.pos[2] - 1.65, place = { pos: [x, y, h], az };
      secours = secours || place;
      if (!sol || Math.abs(h - (v.pos[2] - 1.65)) > ecart || pris.some((p) => Math.hypot(p[0] - x, p[1] - y) < 2.2 && Math.abs(p[2] - h) < 2)) continue;
      /* le haut et le bas de la carte, depuis la vue puis de près (d'où on la regardera) : ni mur ni butte devant */
      const bouche = (de, vers) => { const dir = vers.clone().sub(de); rc.set(de, dir.clone().normalize()); rc.far = dir.length() - .3; return rc.intersectObjects(solide, false).length > 0; };
      const o = new T.Vector3(v.pos[0], v.pos[2], v.pos[1]), pres = new T.Vector3(x - Math.sin(a) * 3.8, h + 1.1, y + Math.cos(a) * 3.8);
      if ([.4, 1.4].some((k) => bouche(o, new T.Vector3(x, h + k, y)) || bouche(pres, new T.Vector3(x, h + k, y)))) continue;
      return place;
    }
    return secours || { pos: [d.vues[0].pos[0], d.vues[0].pos[1] - 3, d.sol], az: 180 };
  }
  function poserModules(id) {
    viderModules();
    for (const k of [id, ...DM.lieux[id].voir].filter((x) => DM.lieux[x])) {
      const L = DM.modulesDe(k), pris = L.filter((m) => !m.libre).map((m) => m.pos);
      for (const m of L) {
        const ou = m.libre ? placeLibre(k, pris) : m;
        if (m.libre) pris.push(ou.pos);
        const c = poserCarte(m, ou);
        if (k === id) E.cartes.push(c);
      }
    }
  }

  /* ---------- la vue et le regard ---------- */
  const vueDe = (id, vid) => { const d = DM.lieux[id]; return d.vues.find((v) => v.id === vid) || d.vues[0]; };
  const fovV = (champ, a) => borne(2 * Math.atan(Math.tan(champ * RAD) / a) / RAD, 24, 78);
  const pos3 = (p) => new T.Vector3(p[0], p[2], p[1]);
  const pose = (pos, az, el) => ({ p: pos, az, el });
  function poseVue() { const v = E.vue, r = E.regard; return pose(pos3(v.pos), v.az + r.az, (v.el || 0) + r.el); }
  function poseModule(c) {
    const n = new T.Vector3(Math.sin(c.az * RAD), 0, -Math.cos(c.az * RAD)), depuis = pos3(E.vue.pos);
    if (depuis.clone().sub(c.centre).dot(n) < 0) n.negate();
    const a = E.cam.aspect, tv = Math.tan(E.cam.fov * RAD / 2), d = Math.max(c.taille / 2 / (tv * a), c.ht / 2 / tv) * 1.9;
    const p = c.centre.clone().addScaledVector(n, d); p.y -= d * tv * .02;
    return pose(p, Math.atan2(-n.x, n.z) / RAD, Math.atan2(c.centre.y - p.y - d * tv * .08, d) / RAD);
  }
  function placerCamera() {
    let P = poseVue();
    const a = E.approche;
    if (a) {
      const k = a.k * a.k * (3 - 2 * a.k), C = a.cible, daz = ((C.az - P.az) % 360 + 540) % 360 - 180;
      P = pose(P.p.clone().lerp(C.p, k), P.az + daz * k, P.el + (C.el - P.el) * k);
    }
    E.cam.position.copy(P.p); E.cam.rotation.set(P.el * RAD, -P.az * RAD, 0); E.cam.updateMatrixWorld(true);
  }
  function tailler() {
    if (!E) return;
    E.w = E.hote.clientWidth || innerWidth; E.h = E.hote.clientHeight || innerHeight;
    if (!E.r) return;
    E.r.setSize(E.w, E.h, false); E.cam.aspect = E.w / E.h;
    E.cam.fov = fovV((E.vue && E.vue.champ) || 45, E.cam.aspect); E.cam.updateProjectionMatrix(); salir();
  }

  /* ---------- la boucle : seulement tant que quelque chose bouge ---------- */
  function salir() { if (!E) return; E.sale = true; if (!E.raf && !E.enPause) { E.avant = 0; E.raf = requestAnimationFrame(image); } }
  function image(t) {
    if (!E) return;
    E.raf = 0;
    if (E.enPause || !E.r || !E.vue) return;
    const dt = E.avant ? Math.min(.08, (t - E.avant) / 1000) : 1 / 60; E.avant = t;
    const r = E.regard; let bouge = false;
    for (const [c, b] of [['az', 'baz'], ['el', 'bel']]) {
      const e = r[b] - r[c];
      if (Math.abs(e) > .04) { const pas = borne(e * (1 - Math.exp(-dt / .22)), -35 * dt, 35 * dt); r[c] += pas; bouge = true; } else if (e) { r[c] = r[b]; bouge = true; }
    }
    const a = E.approche;
    if (a) {
      const k = borne(a.k + (a.recule ? -dt : dt) / .7, 0, 1);
      if (k !== a.k) { a.k = k; bouge = true; }
      if (a.recule && !a.k) { E.approche = null; bouge = true; }
    }
    if (bouge || E.sale) { E.sale = false; dessiner(); E.images++; }
    if (bouge) E.raf = requestAnimationFrame(image);
  }
  function dessiner() { placerCamera(); E.r.render(E.scene, E.cam); placerReperes(); }

  /* ---------- les repères : cercles au sol, passages, cartes ---------- */
  function poserReperes() {
    E.reperes.textContent = ''; E.marques = [];
    if (E.mode !== 'volumes') return;
    const d = DM.lieux[E.lieu], v = E.vue;
    const marque = (cls, nom, point, faire, plus) => {
      const b = bouton('dm-cercle ' + cls, E.reperes, null, faire); b.setAttribute('aria-label', nom); const i = el('i', '', b); const s = el('span', '', b, nom);
      E.marques.push(Object.assign({ b, i, s, point, largeur: 0 }, plus));
    };
    const proches = DM.voisines(E.lieu)[v.id];
    for (const w of d.vues) {
      if (!proches.includes(w.id)) continue;
      let x = w.pos[0], y = w.pos[1], h = w.pos[2] - 1.65;
      if (Math.hypot(x - v.pos[0], y - v.pos[1]) < 1.2) { x = v.pos[0] + Math.sin(w.az * RAD) * 2.2; y = v.pos[1] - Math.cos(w.az * RAD) * 2.2; h = v.pos[2] - 1.65; }
      marque('dm-vue', w.nom || w.id, new T.Vector3(x, h, y), () => DM.aller(E.lieu + '/' + w.id), { vers: E.lieu + '/' + w.id });
    }
    for (const p of d.passages) {
      if (p.de && ![].concat(p.de).includes(v.id)) continue;
      marque('dm-passage' + (p.secret ? ' dm-secret' : ''), p.nom, pos3(p.pos), () => { if (DM.portes) DM.portes.passer(E.lieu, p.vers); DM.aller(p.vers); }, { vers: p.vers, passage: true, secret: !!p.secret });
    }
    /* un module du lieu hors champ se signale au bord, lui aussi */
    for (const c of E.cartes) marque('dm-module', DM.titre(c.m), c.centre, () => choisir(c.id), { vers: 'module:' + c.id, module: true, passage: true });
    for (const c of E.cartes) {
      const b = bouton('dm-carte', E.reperes, null, () => choisir(c.id)); b.setAttribute('aria-label', DM.titre(c.m)); b.dataset.module = c.id;
      E.marques.push({ b, carte: c });
    }
  }
  const P = T ? new T.Vector3() : null;
  function ecran(point) {
    P.copy(point).applyMatrix4(E.cam.matrixWorldInverse);
    const devant = P.z < -.1, cx = P.x, cy = P.y;
    P.applyMatrix4(E.cam.projectionMatrix);
    return { devant, cx, cy, x: (P.x + 1) / 2 * E.w, y: (1 - P.y) / 2 * E.h };
  }
  /* tout est posé sans jamais se recouvrir, ni recouvrir un bouton : cercles d'abord, puis les noms (les passages sont toujours nommés,
     les autres vues seulement s'il reste de la place) */
  const croise = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
  function boutonsPoses() {
    const h = E.hote.getBoundingClientRect(), l = [];
    for (const e of [E.haut, E.choix, E.fiche, ...E.hote.querySelectorAll('.mr-tourner,.dm-portes,.dm-repere-porte')]) { if (!e || e.hidden) continue; const r = e.getBoundingClientRect(); if (r.width) l.push([r.left - h.left - 4, r.top - h.top - 4, r.width + 8, r.height + 8]); }
    const rm = document.querySelector('.rm-racine:not([hidden]) .rm-bouton');   // le bouton orange (briques/remarques), en haut à gauche
    if (rm) { const r = rm.getBoundingClientRect(); l.push([r.left - h.left - 10, r.top - h.top - 10, r.width + 20, r.height + 20]); }
    return l;
  }
  /* la place libre la plus proche du point voulu, dans l'écran */
  function caser(x, y, l, h, prises, loin) {
    const W = E.w, H = E.h;
    for (let r = 0; r <= loin; r += 12) for (let n = 0, N = r ? Math.max(8, Math.round(r / 5)) : 1; n < N; n++) {
      const a = -Math.PI / 2 + n * 2 * Math.PI / N, b = [borne(x + r * Math.cos(a) * 1.4, 4, W - l - 4), borne(y + r * Math.sin(a), 4, H - h - 4), l, h];
      if (!prises.some((q) => croise(b, q))) return b;
    }
    return null;
  }
  function placerReperes() {
    const w = E.w, h = E.h, tv = Math.tan(E.cam.fov * RAD / 2), haut = 66, cote = 30, bas = h - 30;
    const prises = boutonsPoses(), liste = [];
    for (const m of E.marques) {
      if (!m.carte) continue;
      const c = m.carte, p = ecran(c.centre), d = E.cam.position.distanceTo(c.centre), px = c.taille / d / tv * h / 2;
      const la = Math.max(44, px), ha = Math.max(44, px * c.ht / c.taille), vu = p.devant && p.x > 0 && p.x < w && p.y > 0 && p.y < h && !E.approche;
      m.b.hidden = !vu;
      /* une carte passée sous un bouton (sélecteur de vues, menu) ne se touche plus : son signal reste */
      const boutons = boutonsPoses(); c.atteignable = vu && !boutons.some(([bx, by, bl, bh]) => p.x > bx && p.x < bx + bl && p.y > by && p.y < by + bh);
      if (vu) { m.b.style.transform = `translate(${(p.x - la / 2).toFixed(1)}px,${(p.y - ha / 2).toFixed(1)}px)`; m.b.style.width = la + 'px'; m.b.style.height = ha + 'px'; prises.push([p.x - la / 2, p.y - ha / 2, la, ha]); }
    }
    const rang = (m) => (m.module ? 1 : m.passage ? 0 : 2);
    /* les cercles */
    for (const m of E.marques.filter((m) => !m.carte).sort((a, b) => rang(a) - rang(b))) {
      if (E.approche) { m.b.hidden = true; continue; }
      const p = ecran(m.point);
      let x = p.x, y = p.y, dehors = !p.devant || x < cote || x > w - cote || y < haut - 20 || y > bas;
      if (dehors) {
        let dx = p.cx, dy = -p.cy; if (!p.devant && Math.abs(dx) < 1e-3 && Math.abs(dy) < 1e-3) dy = 1;
        if (!p.devant) dy = Math.abs(dy) * .3;
        const k = Math.min((w / 2 - cote) / (Math.abs(dx) || 1e-6), (h / 2 - haut) / (Math.abs(dy) || 1e-6));
        x = w / 2 + dx * k; y = borne(h / 2 + dy * k, haut, bas);
      }
      /* pas de signal au bord pour un secret ; un module à l'image n'a pas besoin de son signal */
      const carte = m.module && E.cartes.find((c) => 'module:' + c.id === m.vers);
      m.b.hidden = (dehors && m.secret) || (!dehors && m.module && (!carte || carte.atteignable));
      if (m.b.hidden) continue;
      const d = E.cam.position.distanceTo(m.point), r = dehors ? 11 : borne(.5 / d / tv * h / 2, 15, 30), pente = dehors ? 1 : borne((E.cam.position.y - m.point.y) / d * 1.6, .32, .85);
      const la = Math.max(28, 2 * r), ha = Math.max(28, 2 * r * pente), place = caser(x - la / 2, y - ha / 2, la, ha, prises, 160);
      if (!place) { m.b.hidden = true; continue; }
      x = place[0] + la / 2; y = place[1] + ha / 2; prises.push(place);
      m.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      m.b.classList.toggle('dm-dehors', dehors);
      m.i.style.width = 2 * r + 'px'; m.i.style.height = 2 * r * pente + 'px';
      Object.assign(m, { x, y, r, pente, dehors }); liste.push(m);
    }
    /* les noms */
    for (const m of liste) {
      const vu = m.passage || !m.dehors;
      m.s.hidden = !vu; if (!vu) continue;
      if (!m.largeur) { m.largeur = m.s.offsetWidth || 90; m.hauteur = m.s.offsetHeight || 22; }
      const la = m.largeur, ha = m.hauteur, ry = Math.max(14, m.r * m.pente), rx = Math.max(14, m.r);
      const pres = [[m.x - la / 2, m.y - ry - ha - 2], [m.x - la / 2, m.y + ry + 2], [m.x + rx + 2, m.y - ha / 2], [m.x - rx - 2 - la, m.y - ha / 2]]
        .map(([x, y]) => [borne(x, 4, w - la - 4), borne(y, 4, h - ha - 4), la, ha]);
      let b = pres.find((q) => !prises.some((o) => croise(q, o)));
      if (!b && m.passage) b = caser(pres[0][0], pres[0][1], la, ha, prises, Math.max(w, h)) || pres[0];
      m.s.hidden = !b; if (!b) continue;
      prises.push(b);
      m.s.style.transform = `translate(${(b[0] - m.x).toFixed(1)}px,${(b[1] - m.y).toFixed(1)}px)`;
    }
  }

  /* ---------- les vues d'un lieu : quatre voisines au plus en cercles, toutes par le sélecteur du bas ---------- */
  /* un arbre des plus courts liens (jamais plus de quatre par vue), complété par les plus proches : d'une vue, on arrive partout */
  const liens = new Map();
  DM.voisines = (id) => {
    if (liens.has(id)) return liens.get(id);
    const V = DM.lieux[id].vues, g = Object.fromEntries(V.map((v) => [v.id, []])), groupe = V.map((_, i) => i), paires = [];
    const chef = (i) => (groupe[i] === i ? i : (groupe[i] = chef(groupe[i])));
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) paires.push([Math.hypot(V[i].pos[0] - V[j].pos[0], V[i].pos[1] - V[j].pos[1], (V[i].pos[2] - V[j].pos[2]) * 2), i, j]);
    paires.sort((a, b) => a[0] - b[0]);
    const lier = (i, j) => { g[V[i].id].push(V[j].id); g[V[j].id].push(V[i].id); };
    const libre = (i, j) => g[V[i].id].length < 4 && g[V[j].id].length < 4;
    for (const [, i, j] of paires) if (chef(i) !== chef(j) && libre(i, j)) { groupe[chef(i)] = chef(j); lier(i, j); }
    for (const [, i, j] of paires) if (libre(i, j) && !g[V[i].id].includes(V[j].id)) lier(i, j);
    liens.set(id, g); return g;
  };
  const vuesIci = () => (E.mode === 'scene' ? (E.vuesScene || []).filter((v) => { const m = window.MANOIR.interne(); return !m || !m.reve || m.scene.vues.has(v.id); })   /* en rêve : les vues qui ont le leur */
    : DM.lieux[E.lieu].vues.map((v) => ({ id: v.id, nom: v.nom || v.id }))) || [];
  const vueIci = () => { if (E.mode === 'scene') { const s = window.MANOIR.etat(); return s && s.vue; } return E.vue && E.vue.id; };
  function majChoix() {
    if (!E || !E.lieu) return;
    const L = vuesIci(), i = Math.max(0, L.findIndex((v) => v.id === vueIci()));
    E.choix.hidden = L.length < 2 || !E.fiche.hidden;
    if (L[i]) E.choixTexte.textContent = L[i].nom + ' · ' + (i + 1) + '/' + L.length;
  }
  DM.vueSuivante = (pas) => {
    if (!E || !E.lieu || E.occupe || (E.mode === 'scene' && window.MANOIR.etat().occupe)) return Promise.resolve(false);
    const L = vuesIci(); if (L.length < 2) return Promise.resolve(false);
    const i = Math.max(0, L.findIndex((v) => v.id === vueIci()));
    return DM.aller(E.lieu + '/' + L[(i + pas + L.length) % L.length].id);
  };
  /* dans une scène finie, les noms des sorties ne se recouvrent pas et ne couvrent aucun bouton */
  function etiqueter() {
    if (!E || E.mode !== 'scene' || E.enPause) return;
    majChoix();
    const h = E.hote.getBoundingClientRect(), prises = boutonsPoses(), L = [...E.hote.querySelectorAll('.mr-sortie span')];
    for (const s of L) {
      const avant = s.style.translate.split(' ').map((v) => parseFloat(v) || 0), r = s.getBoundingClientRect();
      const b = caser(r.left - h.left - avant[0], r.top - h.top - (avant[1] || 0), r.width, r.height, prises, 220);
      if (!b) continue;
      prises.push(b);
      const t = `${Math.round(b[0] - (r.left - h.left - avant[0]))}px ${Math.round(b[1] - (r.top - h.top - (avant[1] || 0)))}px`;
      if (s.style.translate !== t) s.style.translate = t;
    }
  }

  /* ---------- la fiche d'un module ---------- */
  /* un jeu de la pièce (une borne) : sa page s'ouvre comme depuis sa carte */
  DM.jouer = (id) => { const p = E && DM.places().find((x) => x.m.id === id && x.lieu === E.lieu), m = p && Object.assign({}, p.m, { cle: p.cle }); if (m && E.surModule) E.surModule(m.id, m.scene, m); return !!(m && E.surModule); };
  function choisir(cle) {
    if (!E || E.occupe) return;
    const c = E.cartes.find((x) => x.id === cle), p = DM.place(cle), m = c ? c.m : p && Object.assign({}, p.m, { cle });
    if (!m) return;
    E.choisi = cle;
    if (c && E.mode === 'volumes') { E.approche = { k: 0, cible: null, recule: false }; E.approche.cible = poseModule(c); salir(); }
    const f = E.fiche; f.textContent = ''; f.hidden = false; E.choix.hidden = true;
    const etat = DM.etatModule(m), t = el('div', 'dm-fiche-nom', f);
    el('strong', '', t, DM.titre(m));
    const sous = [DM.sousTitre(m), etat && ETIQUETTES[etat][0], !m.sans && DM.entree(m).facon].filter(Boolean).join(' · '); if (sous) el('small', '', t, sous);
    if (!m.sans) {
      const entrer = bouton('dm-b dm-principal', f, DM.entree(m).geste, () => { const s = E.surModule; if (s) s(m.id, m.scene, m); else DM.annoncer('« ' + DM.titre(m) + ' » se jouera ici.'); });
      entrer.dataset.dm = 'entrer';
    } else if (m.page && E.surPage) bouton('dm-b dm-principal', f, DM.entree(m).geste, () => E.surPage(m.page)).dataset.dm = 'entrer';   // (une page à part, dans briques/)
    for (const a of DM.actionsModule) if (!a.si || a.si(m)) bouton('dm-b', f, a.nom, () => a.faire(cle)).dataset.dm = a.id;
    bouton('dm-b', f, 'Reculer', () => lacher()).dataset.dm = 'reculer';
    const premier = f.querySelector('button'); if (premier) premier.focus({ preventScroll: true });
    dire('module', cle);
  }
  function lacher() {
    if (!E || !E.choisi) return false;
    E.choisi = null; E.fiche.hidden = true; majChoix();
    if (E.approche) { E.approche.recule = true; salir(); }
    return true;
  }

  /* ---------- nom du lieu, message ---------- */
  function annoncerLieu(nom, sous) {
    const t = E.titre; t.textContent = ''; el('b', '', t, nom); if (sous) el('i', '', t, sous);
    t.classList.add('dm-vu'); clearTimeout(E.tTitre); E.tTitre = setTimeout(() => t.classList.remove('dm-vu'), 2600);
  }
  DM.annoncer = (texte) => { if (!E) return; const m = E.message; m.textContent = texte; m.classList.add('dm-vu'); clearTimeout(E.tMsg); E.tMsg = setTimeout(() => m.classList.remove('dm-vu'), 2800); };

  /* ---------- les scènes finies (brique manoir) ---------- */
  const presentes = new Map();
  function sceneFinie(id) {
    const f = DM.finies[id];
    if (!f || !window.MANOIR) return Promise.resolve(null);
    /* l'application sait d'avance quelles scènes elle emporte (DM_SCENES, écrit par l'assembleur) : on ne cherche pas les autres */
    if (window.DM_SCENES && !window.DM_SCENES.includes(f.scene)) return Promise.resolve(null);
    if (!presentes.has(id)) presentes.set(id, lireBlob(DM.cheminScenes + f.scene + '/lieux.json').then((b) => b.text()).then((t) => { const L = JSON.parse(t).vues; return { f, vues: L.map((v) => v.id), noms: Object.fromEntries(L.map((v) => [v.id, v.nom])) }; }).catch(() => null));
    return presentes.get(id);
  }
  DM.sceneFinie = sceneFinie;
  const versScene = (S, vid) => { const x = (DM.pieces && DM.pieces.vueDe(S.id, vid)) || vid, v = (S.f.vues && S.f.vues[x]) || x; return S.vues.includes(v) ? v : S.vues[0]; };
  /* les pièces finies vivent dans UN manoir qui reste ouvert (même contexte, mêmes programmes) : la pièce suivante s'y prépare en cachette,
     deux pièces au plus en mémoire, et l'on passe de l'une à l'autre en grains, sans écran ni noir */
  const chemin = (S) => DM.cheminScenes + S.f.scene;
  const reveDe = (S) => (window.DM_SCENES && !window.DM_SCENES.includes(S.f.scene + '-reve') ? undefined : chemin(S) + '-reve');
  const enFile = (f) => { const p = (E.file || Promise.resolve()).then(f, f); E.file = p.catch(() => {}); return p; };
  function hoteScene() {
    if (!E.sceneHote) { E.sceneHote = el('div', 'dm-scene'); E.hote.insertBefore(E.sceneHote, E.reperes); E.sceneHote.addEventListener('manoir-touche', (ev) => objetTouche(ev.detail)); E.sceneHote.addEventListener('manoir-vitrine', (ev) => { if (window.VTB && E && E.lieu && !DM.pieces.dedans()) window.VTB.ouvrir(E.lieu, ev.detail); }); }
    return E.sceneHote;
  }
  /* le manoir ouvert sur cette pièce (caché, endormi, s'il vient de naître) */
  async function assurerManoir(S, vid) {
    const M = window.MANOIR, h = hoteScene();
    if (M.interne() && M.interne().hote === h) return false;
    await M.ouvrir(h, { scene: chemin(S), vue: versScene(S, vid), seul: true, marges: { bas: 104 } });
    M.pause(true); E.piece = null; return true;
  }
  const preparer = (id, S, vid) => enFile(async () => {
    const e = E; if (!e || e !== E) return;
    await DM.pieces.preparer(id);
    if (!(await assurerManoir(S, vid)) && e === E) { await window.MANOIR.charger(chemin(S), versScene(S, vid)); window.MANOIR.oublier([chemin(S)]); }
  });
  DM.preparer = async (id) => { const S = await sceneFinie(id); if (S && E) await preparer(id, S, DM.lieux[id].vues[0].id); return !!S; };
  /* les sorties d'une pièce finie : ses portes (celles de la scène, du domaine, ou du lieu), et les cartes qu'on y a posées de sa main */
  function sortiesDe(id, S, lieux) {
    const d = DM.lieux[id], dans = (de) => (de ? [].concat(de).map((x) => (S.f.vues && S.f.vues[x]) || x).filter((x) => S.vues.includes(x)) : undefined);
    let l = DM.pieces[id] || lieux.sorties ? DM.pieces.sorties(id, lieux) : d.passages.map((p) => ({ vers: p.vers, nom: p.nom, pos: [p.pos[0], p.pos[2], p.pos[1]], de: dans(p.de), classe: p.secret ? 'dm-secret' : 'dm-passage' }));
    const o = lieux.origine || (DM.pieces[id] && DM.pieces[id].origine) || [0, 0, 0];
    for (const m of DM.modulesDe(id)) if (m.libre) {
      const v = d.vues[0], x = v.pos[0] + Math.sin(v.az * RAD) * 4, y = v.pos[1] - Math.cos(v.az * RAD) * 4;
      l = l.concat({ vers: 'module:' + m.cle, nom: DM.titre(m), pos: [x - o[0], .9, y - o[2]], de: [versScene(S, v.id)], classe: 'dm-module' });
    }
    return l;
  }
  /* mettre le manoir sur cette pièce, avec son expérience ; grains : le fondu depuis la pièce d'avant */
  const installer = (id, S, vid, grains) => enFile(async () => {
    const e = E, M = window.MANOIR, h = hoteScene();
    await assurerManoir(S, vid); if (e !== E) return false;
    const x = await DM.pieces.options(id, h, versScene(S, vid)); if (e !== E) return false;
    const o = Object.assign(x.opts, { scene: chemin(S), vue: versScene(S, vid), grains, marges: x.opts.marges || { bas: 104 },
      surSortie: (vers) => { if (vers.startsWith('module:')) return choisir(vers.slice(7)); if (DM.portes) DM.portes.passer(E.lieu, vers); return DM.aller(vers); }, titre: x.opts.titre || DM.nomLieu(id) });
    o.reve = reveDe(S);
    o.retoucher = (L) => {
      if (o.retoucherXp) o.retoucherXp(L);
      if (L.experiences && !L.retouche) { L.retouche = true; L.touches = (L.touches || []).concat(L.experiences); }   // les objets des expériences se touchent aussi
      o.sorties = sortiesDe(id, S, L);
    };
    if (window.VTB) { await window.VTB.preparer(id); o.plus = () => window.VTB.zones(id); if (e !== E) return false; }
    DM.pieces.revenir(id);
    if (!(await M.changer(o)) || e !== E) return false;
    e.piece = id; await x.entrer(); M.oublier([chemin(S)].concat(e.avantPiece ? [e.avantPiece] : [])); e.avantPiece = chemin(S);
    return true;
  });
  /* toucher un objet dont l'expérience ne se joue pas là où l'on est : on s'en approche, puis son geste est proposé */
  async function objetTouche(t) {
    const e = E; if (!e || e.mode !== 'scene' || !t) return;
    const q = DM.pieces[e.lieu] && DM.pieces[e.lieu].objets && DM.pieces[e.lieu].objets[t.id]; if (!q) return;
    await attendre(0); if (e !== E || DM.pieces.dedans()) return;
    const [cle, vue] = q;
    if (window.MANOIR.etat().vue !== vue) await DM.aller(e.lieu + '/' + vue);
    majChoix();
    if (cle) { const p = DM.places().find((x) => x.m.id === cle && x.lieu === e.lieu); if (p) choisir(p.cle); }
  }
  /* les vues de la pièce, pour le sélecteur : celles de la scène, avec ses noms */
  const vuesDe = (id, S) => S.vues.map((x) => ({ id: x, nom: S.noms[x] || (DM.lieux[id].vues.find((v) => v.id === x) || {}).nom || x }));
  /* la porte qu'on a devant soi mène à une pièce finie : on la prépare sans le dire */
  async function devancer() {
    const e = E; if (!e || !e.lieu || e.occupe) return;
    const vid = vueIci();
    const sorties = e.mode === 'scene' ? ((window.MANOIR.interne() || {}).o || {}).sorties || [] : DM.lieux[e.lieu].passages.map((p) => ({ vers: p.vers, de: p.de, classe: p.secret ? 'dm-secret' : '' }));
    for (const s of sorties) {
      if (s.classe === 'dm-secret' || s.vers.startsWith('module:') || (s.de && ![].concat(s.de).includes(vid))) continue;
      const [id, v] = s.vers.split('/'); if (id === e.lieu) continue;
      const S = await sceneFinie(id); if (!S) continue;
      if (e !== E || e.occupe || vueIci() !== vid || e.prete === id) return;
      e.prete = id; await preparer(id, S, v || DM.lieux[id].vues[0].id).catch((x) => console.warn(x)); return;
    }
  }
  const dansUnCreux = () => { clearTimeout(E.tDevant); E.tDevant = setTimeout(() => devancer().catch((x) => console.warn(x)), 900); };
  function suivreScene() { clearInterval(E.suivi); E.vueVue = null; E.suivi = setInterval(() => { memoriser(); etiqueter(); const v = vueIci(); if (v !== E.vueVue) { E.vueVue = v; dansUnCreux(); } if (window.VTB && !E.enPause) window.VTB.regarder(E.lieu, v); }, 350); }
  function endormirScene() { if (!E.sceneHote) return; clearInterval(E.suivi); E.sceneHote.classList.remove('dm-vu'); if (window.MANOIR.interne()) window.MANOIR.pause(true); DM.pieces.quitter(); }
  function fermerScene() {
    if (!E.sceneHote) return;
    clearInterval(E.suivi); clearTimeout(E.tDevant); DM.pieces.oublier(); try { window.MANOIR.fermer(); } catch (e) { console.warn(e); } E.sceneHote.remove(); E.sceneHote = null; E.piece = E.prete = E.avantPiece = null;
  }

  function memoriser() {
    if (!E || !E.lieu || DM.sansMemoire) return;   // (l'accueil montre la jetée : il ne déplace pas le visiteur)
    let vid = E.vue && E.vue.id;
    if (E.mode === 'scene') { const s = window.MANOIR.etat(); if (s && s.vue) vid = s.vue; }
    const k = E.lieu + '/' + vid; if (k === E.garde) return; E.garde = k;
    DM.garde.ecrire('ou', { lieu: E.lieu, vue: vid });
  }

  /* ---------- se déplacer ---------- */
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const voile = async (oui) => { E.voile.classList.toggle('dm-vu', oui); if (oui) await attendre(240); };
  DM.aller = async (adresse, opts = {}) => {
    const e = E; if (!e || e.occupe) return false;
    let [id, vid] = String(adresse).split('/');
    if (!DM.visitable(id)) { DM.annoncer('« ' + DM.nomLieu(id) + ' » n’est pas encore bâti.'); return false; }
    e.occupe = true; if (window.MR) window.MR.urgence = (window.MR.urgence || 0) + 1;   // (le visiteur attend : plus de créneaux)
    try {
      if (DM.pieces && DM.pieces.dedans()) { DM.pieces.reculer(); for (let i = 0; i < 100 && DM.pieces.dedans(); i++) await attendre(50); }
      lacher(); e.approche = null;
      const change = id !== e.lieu || opts.force;
      /* d'une vue à l'autre d'une scène finie : c'est elle qui voyage */
      if (!change && e.mode === 'scene') {
        const S = await sceneFinie(id), cible = versScene(S, vid), m = window.MANOIR.interne();
        /* une vue sans rêve : on revient d'abord au réel (jamais d'impasse) */
        if (m.reve && !m.scene.vues.has(cible)) { await window.MANOIR.retourner(); for (let i = 0; i < 200 && (m.passage || m.sablier.occupe); i++) await attendre(50); }
        await window.MANOIR.aller(cible); memoriser(); majChoix(); return true;
      }
      const S = await sceneFinie(id);
      if (e !== E) return false;
      const avant = e.mode;
      let fini = false;
      if (S) {
        /* une pièce finie : prête d'abord, pendant qu'on regarde encore où l'on est */
        try {
          await preparer(id, S, vid);
          if (avant === 'scene') DM.pieces.quitter();
          if (!(await installer(id, S, vid || DM.lieux[id].vues[0].id, avant === 'scene' && !opts.sansVoile))) throw new Error('pièce non installée');
          fini = true;
        } catch (x) { console.warn('scène finie ' + id + ' : ' + x.message); if (e !== E) return false; presentes.set(id, Promise.resolve(null)); }
      }
      if (e !== E) return false;
      if (fini) {
        e.lieu = id; e.mode = 'scene'; e.vue = vueDe(id, vid); e.vuesScene = vuesDe(id, S); e.prete = null;
        e.reperes.textContent = ''; e.marques = []; e.cartes = [];
        window.MANOIR.pause(false); await attendre(avant === 'scene' ? 60 : 140);
        e.sceneHote.classList.add('dm-vu'); e.hote.dataset.mode = 'scene';
        if (avant !== 'scene') { await attendre(460); libererMoteur(); }
        majChoix(); suivreScene();
      } else {
        if (avant !== 'scene' && e.vue && !opts.sansVoile) await voile(true);
        if (e !== E) return false;
        e.lieu = id; e.mode = 'volumes'; e.vue = vueDe(id, vid); Object.assign(e.regard, { az: 0, el: 0, baz: 0, bel: 0 });
        e.reperes.textContent = ''; e.marques = [];
        monterMoteur(); montrerLieux(id); poserModules(id); majChoix(); tailler(); poserReperes(); dessiner(); e.images++;
        e.hote.dataset.mode = 'volumes';
        /* la maquette est là, dessous : la pièce finie s'efface sur elle */
        if (avant === 'scene') { endormirScene(); await attendre(460); }
        dansUnCreux();
      }
      const vus = DM.garde.lire('vus', {}); if (!vus[id] && !DM.sansMemoire) { vus[id] = 1; DM.garde.ecrire('vus', vus); }
      if (change && !opts.discret) annoncerLieu(DM.nomLieu(id), (DM.NIVEAUX.find((n) => n[0] === DM.niveauLieu(id)) || [])[1]);
      memoriser(); await voile(false);
      dire('arrivee', { lieu: id, vue: e.vue.id, mode: e.mode });
      return true;
    } catch (x) { console.error(x); e.voile.classList.remove('dm-vu'); return false; } finally { e.occupe = false; if (window.MR) { window.MR.urgence--; if (window.MR.laisser) window.MR.laisser(1200); } }
  };

  /* redessiner le lieu après un changement (module déplacé) */
  DM.rafraichir = () => (E && E.lieu ? DM.aller(E.lieu + '/' + ((E.mode === 'scene' && window.MANOIR.etat()) ? window.MANOIR.etat().vue : E.vue.id), { force: true }) : Promise.resolve(false));

  /* ---------- le regard ---------- */
  DM.tourner = (daz, del) => { if (!E || E.mode !== 'volumes' || E.approche) return; const r = E.regard; r.baz = borne(r.baz + daz, -70, 70); r.bel = borne(r.bel + del, -25, 35); salir(); };

  function ecouter() {
    const h = E.hote, sur = (c, n, f, o) => { c.addEventListener(n, f, o); E.fin.push(() => c.removeEventListener(n, f, o)); };
    let pris = null, glisse = 0;
    sur(h, 'pointerdown', (ev) => { glisse = 0; if (ev.target.closest('.dm-haut,.dm-fiche,.dm-panneau,.dm-scene,.dm-vues') || E.mode !== 'volumes') return; pris = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY }; });
    sur(window, 'pointermove', (ev) => {
      if (!pris || pris.id !== ev.pointerId) return;
      glisse = Math.max(glisse, Math.hypot(ev.clientX - pris.x0, ev.clientY - pris.y0));
      if (glisse > 8) { const k = E.cam.fov * E.cam.aspect / E.w; DM.tourner(-(ev.clientX - pris.x) * k * .9, (ev.clientY - pris.y) * E.cam.fov / E.h * .9); }
      pris.x = ev.clientX; pris.y = ev.clientY;
    });
    const fin = (ev) => { if (pris && pris.id === ev.pointerId) pris = null; };
    sur(window, 'pointerup', fin); sur(window, 'pointercancel', fin);
    sur(h, 'click', (ev) => { if (glisse > 9) { ev.preventDefault(); ev.stopPropagation(); glisse = 0; } }, true);   // un glisser n'est pas un toucher
    sur(window, 'keydown', (ev) => {
      if (!E || E.enPause || (ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) || E.hote.querySelector('.dm-panneau')) return;
      const k = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[ev.key];
      if (k && E.mode === 'volumes') { DM.tourner(...k); ev.preventDefault(); }
    });
    const ro = new ResizeObserver(() => { tailler(); if (E && E.mode === 'volumes' && E.vue && !E.enPause) { dessiner(); } }); ro.observe(h); E.fin.push(() => ro.disconnect());
  }

  /* ---------- ouvrir, fermer ---------- */
  DM.ouvrir = (hote, o = {}) => {
    if (E) DM.fermer();
    E = { hote, cache: new Map(), cartes: [], marques: [], fin: [], regard: { az: 0, el: 0, baz: 0, bel: 0 }, images: 0, surModule: o.surModule, surPage: o.surPage, surMenu: o.surMenu };
    hote.classList.add('dm-hote'); hote.textContent = '';
    E.reperes = el('div', 'dm-reperes', hote);
    E.titre = el('div', 'dm-titre', hote); E.titre.setAttribute('aria-live', 'polite');
    const haut = E.haut = el('div', 'dm-haut', hote);
    for (const t of DM.outils) bouton('dm-b', haut, t.nom, () => t.faire()).dataset.dm = t.id;
    if (o.surMenu) bouton('dm-b', haut, 'Menu', () => { lacher(); E.surMenu(); }).dataset.dm = 'menu';
    E.fiche = el('div', 'dm-fiche', hote); E.fiche.hidden = true;
    const c = E.choix = el('div', 'dm-vues', hote); c.hidden = true;
    const av = bouton('dm-b', c, '‹', () => DM.vueSuivante(-1)); av.setAttribute('aria-label', 'Vue précédente'); av.dataset.dm = 'vue-avant';
    E.choixTexte = el('span', '', c); E.choixTexte.setAttribute('aria-live', 'polite');
    const ap = bouton('dm-b', c, '›', () => DM.vueSuivante(1)); ap.setAttribute('aria-label', 'Vue suivante'); ap.dataset.dm = 'vue-apres';
    E.message = el('div', 'dm-message', hote); E.message.setAttribute('role', 'status');
    E.voile = el('div', 'dm-voile', hote);
    ecouter();
    let adresse = o.lieu ? o.lieu + '/' + (o.vue || '') : null;
    if (!adresse) { const g = DM.garde.lire('ou', null); adresse = g && DM.visitable(g.lieu) ? g.lieu + '/' + g.vue : 'jetee'; }
    if (!DM.visitable(adresse.split('/')[0])) adresse = Object.keys(DM.lieux).find(DM.visitable) || adresse;
    return DM.aller(adresse);
  };
  DM.pause = () => {
    if (!E) return; E.enPause = true; memoriser(); if (E.raf) cancelAnimationFrame(E.raf); E.raf = 0;
    if (E.mode === 'scene') { window.MANOIR.pause(true); DM.pieces.quitter(); }
    E.hote.classList.add('dm-pause');
  };
  /* rendre toute la mémoire graphique pendant qu'un module vit ; reprendre() rebâtit la même vue */
  /* (le manoir des pièces finies reste ouvert, endormi, réduit à la pièce où l'on est : ses expériences y restent comme on les a laissées) */
  DM.liberer = () => { if (!E || E.libere || !E.lieu) return; if (window.VTB) window.VTB.oublier(); E.libere = DM.ou(); DM.pause(); E.approche = null; E.choisi = null; E.fiche.hidden = true; if (E.sceneHote && window.MANOIR.interne()) { window.MANOIR.oublier(); E.prete = E.avantPiece = null; } libererMoteur(); };
  DM.reprendre = async () => {
    if (!E) return; E.enPause = false; E.hote.classList.remove('dm-pause');
    const l = E.libere; E.libere = null;
    if (l && E.mode !== 'scene') await DM.aller(l.lieu + '/' + l.vue, { force: true, sansVoile: true });
    else if (E.mode === 'scene') { DM.pieces.revenir(E.lieu); window.MANOIR.pause(false); majChoix(); } else { tailler(); salir(); }
  };
  DM.fermer = () => {
    if (!E) return; memoriser(); E.enPause = true; if (E.raf) cancelAnimationFrame(E.raf);
    if (window.VTB) window.VTB.oublier(); fermerScene(); libererMoteur(); E.fin.forEach((f) => f()); E.hote.textContent = ''; E.hote.classList.remove('dm-hote', 'dm-pause'); E = null;
  };
  /* le retour : la fiche d'abord */
  DM.retour = () => (window.VT && window.VT.ouverte && window.VT.ouverte() && (window.VT.retour(), true)) || (DM.portes && DM.portes.fermer()) || (DM.pieces && DM.pieces.reculer()) || lacher() || !!(DM.fermerPanneau && DM.fermerPanneau());
  DM.hote = () => E && E.hote;
  DM.ou = () => (E && E.lieu ? { lieu: E.lieu, vue: E.mode === 'scene' && window.MANOIR.etat() ? window.MANOIR.etat().vue : E.vue.id } : null);
  DM.choisirModule = choisir;
  /* un panneau (plan, carnet) : un seul à la fois, fermé par sa croix ou par le retour */
  DM.panneau = (titre, id) => {
    if (!E) return null;
    DM.fermerPanneau(); lacher();
    const p = el('div', 'dm-panneau', E.hote); p.dataset.panneau = id; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', titre);
    const tete = el('div', 'dm-tete', p); el('h2', '', tete, titre);
    const x = bouton('dm-b', tete, '✕', () => DM.fermerPanneau()); x.setAttribute('aria-label', 'Fermer'); x.dataset.dm = 'fermer';
    p.addEventListener('keydown', (ev) => ev.stopPropagation());
    x.focus({ preventScroll: true });
    return { p, tete, croix: x, corps: el('div', 'dm-corps', p) };
  };
  DM.fermerPanneau = () => { const p = E && E.hote.querySelector('.dm-panneau'); if (!p) return false; p.remove(); return true; };
  DM.etat = () => E && {
    lieu: E.lieu, vue: DM.ou() && DM.ou().vue, mode: E.mode, occupe: !!E.occupe, choisi: E.choisi || null, az: E.regard.az, el: E.regard.el, images: E.images, pause: !!E.enPause,
    reperes: E.marques.filter((m) => !m.carte).map((m) => ({ vers: m.vers, x: m.x, y: m.y, dehors: !!m.dehors, cache: !!m.b.hidden })),
    cartes: E.cartes.map((c) => c.id),
    memoire: E.r ? { lieux: [...E.cache.keys()], geometries: E.r.info.memory.geometries, textures: E.r.info.memory.textures, triangles: E.r.info.render.triangles, appels: E.r.info.render.calls } : null,
  };
  /* pour les remarques : redessiner tout de suite (le canevas se relit dans la même tâche), et ce qu'il faut pour viser */
  DM.redessiner = () => { if (E && E.r && E.vue && E.mode === 'volumes' && !E.enPause) dessiner(); };
  DM.scene3d = () => (E && E.r && E.vue && E.mode === 'volumes' ? { scene: E.scene, camera: E.cam, toile: E.r.domElement } : null);
  /* pour les mesures : redessine n fois, rend les millisecondes par image */
  DM.mesurer = (n = 60) => { if (!E || !E.r) return null; const gl = E.r.getContext(), px = new Uint8Array(4), t0 = performance.now(); for (let i = 0; i < n; i++) { E.r.render(E.scene, E.cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t0) / n; };
})();
