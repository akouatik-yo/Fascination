/* Le domaine · la visite : caméra fixe par vue, regard libre et lent, déplacement d'un toucher, modules, scènes finies.
   DM.ouvrir(hote, { lieu, vue, surModule(id), surMenu() }) ; .aller('lieu/vue') ; .pause() ; .reprendre() ; .fermer() ; .etat() ; .retour().
   Les lieux viennent de dm-ile.js et dm-pieces.js (DM.lieu) ; three.js reçoit (x, h, y). Rien ne se dessine tant que rien ne bouge. */
(function () {
  'use strict';
  const DM = (window.DM = window.DM || {}), T = window.THREE;
  DM.lieux = DM.lieux || {}; DM.finies = DM.finies || {};
  /* les pièces dont la vraie scène peut exister (brique manoir) : montrée à la place des volumes si ses fichiers sont là */
  for (const id of ['hall', 'salon', 'bibliotheque']) if (DM.finies[id] === undefined) DM.finies[id] = { scene: id };
  const ICI = new URL('.', (document.currentScript && document.currentScript.src) || location.href).href;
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
  DM.nomModule = (id) => (DM.MODULES[id] ? DM.MODULES[id].nom : id);

  /* ---------- mémoire de l'appareil ---------- */
  DM.garde = {
    lire(k, d) { try { const v = JSON.parse(localStorage.getItem('vy-dm-' + k)); return v == null ? d : v; } catch (e) { return d; } },
    ecrire(k, v) { try { localStorage.setItem('vy-dm-' + k, JSON.stringify(v)); } catch (e) { /* refusé : tant pis */ } },
  };
  DM.deplacements = DM.garde.lire('carnet-places', {});   // module → lieu choisi par l'architecte
  /* où sont les modules : ceux du lieu, moins les partis, plus les arrivés (sans place : « libre ») */
  DM.modulesDe = (id) => {
    const l = [];
    for (const k in DM.lieux) for (const m of DM.lieux[k].modules) {
      const ou = DM.deplacements[m.id] || k;
      if (ou !== id) continue;
      l.push(k === id ? m : Object.assign({}, m, { libre: true }));
    }
    return l;
  };
  DM.origineModule = (mid) => Object.keys(DM.lieux).find((k) => DM.lieux[k].modules.some((m) => m.id === mid));

  /* ---------- outils ---------- */
  const RAD = Math.PI / 180, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const el = (tag, cls, parent, texte) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  DM.el = el;
  const bouton = (cls, parent, texte, faire) => { const b = el('button', cls, parent, texte); b.type = 'button'; if (faire) b.addEventListener('click', (ev) => { ev.stopPropagation(); faire(ev); }); return b; };
  DM.bouton = bouton;
  /* lire un fichier voisin : file:// (application Android) ne connaît pas fetch */
  const lireBlob = (url) => new Promise((ok, non) => { const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'blob'; x.onload = () => ((x.status === 200 || x.status === 0) && x.response && x.response.size ? ok(x.response) : non(new Error('absent'))); x.onerror = () => non(new Error('absent')); x.send(); });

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
    g.visible = false; E.cache.set(id, g); E.scene.add(g); g.updateMatrixWorld(true);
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
  function toileCarte(id) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 420; const x = c.getContext('2d');
    const peindre = (im) => {
      x.fillStyle = '#fbf6ec'; x.fillRect(0, 0, 512, 420);
      x.fillStyle = '#d8cbb2'; x.fillRect(12, 12, 488, 300);
      if (im) x.drawImage(im, 12, 12, 488, 300);
      x.fillStyle = '#3b3128'; x.textAlign = 'center'; x.textBaseline = 'middle';
      let t = 46; const nom = DM.nomModule(id); do { x.font = '600 ' + t + 'px system-ui, sans-serif'; t -= 2; } while (x.measureText(nom).width > 484 && t > 24);
      x.fillText(nom, 256, 366); x.strokeStyle = '#8a7960'; x.lineWidth = 8; x.strokeRect(4, 4, 504, 412);
    };
    peindre(null); return { c, peindre };
  }
  function poserCarte(m, ou) {
    const g = new T.Group(), taille = m.taille || 1.6, ht = taille * 420 / 512, pos = ou.pos, az = ou.az;
    const socle = new T.Mesh(new T.CylinderGeometry(.5, .58, .34, 20), new T.MeshLambertMaterial({ color: 0xd9a441 })); socle.position.set(pos[0], pos[2] + .17, pos[1]); g.add(socle);
    const { c, peindre } = toileCarte(m.id), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new T.MeshBasicMaterial({ map: tex }), centre = new T.Vector3(pos[0], pos[2] + .36 + ht / 2, pos[1]);
    for (const k of [0, 180]) { const p = new T.Mesh(new T.PlaneGeometry(taille, ht), mat); const a = (180 - az + k) * RAD; p.rotation.y = a; p.position.copy(centre).add(new T.Vector3(Math.sin(a) * .006, 0, Math.cos(a) * .006)); g.add(p); }
    E.modules.add(g);
    const v = DM.MODULES[m.id];
    if (v) lireBlob(new URL('../menu/vignettes/' + m.id + '/' + v.vignette + '.webp', ICI).href).then(createImageBitmap).then((im) => { if (!E || !g.parent) return; peindre(im); tex.needsUpdate = true; salir(); }).catch(() => {});
    return { id: m.id, centre, taille, ht, az, g };
  }
  /* une place libre pour un module arrivé d'ailleurs : devant la première vue, sur le sol, sans mur entre, loin des autres */
  function placeLibre(id, pris) {
    const d = DM.lieux[id], rc = new T.Raycaster(), g = E.cache.get(id), solide = g.children.filter((o) => o.isMesh);
    let secours = null;
    for (const v of d.vues) for (const dist of [4.5, 3.2, 6, 8]) for (const e of [0, -22, 22, -40, 40, -60, 60]) {
      const a = (v.az + e) * RAD, x = v.pos[0] + Math.sin(a) * dist, y = v.pos[1] - Math.cos(a) * dist, az = (v.az + e + 180) % 360;
      rc.set(new T.Vector3(x, v.pos[2], y), new T.Vector3(0, -1, 0)); rc.far = 5;
      const sol = rc.intersectObjects(solide, false)[0];
      const h = sol ? sol.point.y : v.pos[2] - 1.65, place = { pos: [x, y, h], az };
      secours = secours || place;
      if (!sol || Math.abs(h - (v.pos[2] - 1.65)) > .45 || pris.some((p) => Math.hypot(p[0] - x, p[1] - y) < 2.2 && Math.abs(p[2] - h) < 2)) continue;
      const o = new T.Vector3(v.pos[0], v.pos[2], v.pos[1]), c = new T.Vector3(x, h + 1.1, y), dir = c.clone().sub(o);
      rc.set(o, dir.clone().normalize()); rc.far = dir.length() - .3;
      if (rc.intersectObjects(solide, false).length) continue;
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
    for (const w of d.vues) {
      if (w === v) continue;
      let x = w.pos[0], y = w.pos[1], h = w.pos[2] - 1.65;
      if (Math.hypot(x - v.pos[0], y - v.pos[1]) < 1.2) { x = v.pos[0] + Math.sin(w.az * RAD) * 2.2; y = v.pos[1] - Math.cos(w.az * RAD) * 2.2; h = v.pos[2] - 1.65; }
      marque('dm-vue', w.nom || w.id, new T.Vector3(x, h, y), () => DM.aller(E.lieu + '/' + w.id), { vers: E.lieu + '/' + w.id });
    }
    for (const p of d.passages) {
      if (p.de && ![].concat(p.de).includes(v.id)) continue;
      marque('dm-passage' + (p.secret ? ' dm-secret' : ''), p.nom, pos3(p.pos), () => DM.aller(p.vers), { vers: p.vers, passage: true, secret: !!p.secret });
    }
    /* un module du lieu hors champ se signale au bord, lui aussi */
    for (const c of E.cartes) marque('dm-module', DM.nomModule(c.id), c.centre, () => choisir(c.id), { vers: 'module:' + c.id, module: true, passage: true });
    for (const c of E.cartes) {
      const b = bouton('dm-carte', E.reperes, null, () => choisir(c.id)); b.setAttribute('aria-label', DM.nomModule(c.id)); b.dataset.module = c.id;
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
  function placerReperes() {
    const w = E.w, h = E.h, tv = Math.tan(E.cam.fov * RAD / 2), places = [], haut = 66, cote = 30, bas = h - 30;
    const cartes = [];
    for (const m of E.marques) {
      if (!m.carte) continue;
      const c = m.carte, p = ecran(c.centre), d = E.cam.position.distanceTo(c.centre), px = c.taille / d / tv * h / 2;
      const la = Math.max(44, px), ha = Math.max(44, px * c.ht / c.taille), vu = p.devant && p.x > 0 && p.x < w && p.y > 0 && p.y < h && !E.approche;
      m.b.hidden = !vu;
      if (vu) { m.b.style.transform = `translate(${(p.x - la / 2).toFixed(1)}px,${(p.y - ha / 2).toFixed(1)}px)`; m.b.style.width = la + 'px'; m.b.style.height = ha + 'px'; cartes.push([p.x - la / 2, p.y - ha / 2, la, ha]); }
    }
    /* d'abord les passages, puis les vues ; ce qui est hors champ se signale au bord */
    for (const m of E.marques) {
      if (m.carte) continue;
      if (E.approche) { m.b.hidden = true; continue; }
      const p = ecran(m.point);
      let x = p.x, y = p.y, dehors = !p.devant || x < cote || x > w - cote || y < haut - 20 || y > bas;
      if (dehors) {
        let dx = p.cx, dy = -p.cy; if (!p.devant && Math.abs(dx) < 1e-3 && Math.abs(dy) < 1e-3) dy = 1;
        if (!p.devant) dy = Math.abs(dy) * .3;
        const k = Math.min((w / 2 - cote) / (Math.abs(dx) || 1e-6), (h / 2 - haut) / (Math.abs(dy) || 1e-6));
        x = w / 2 + dx * k; y = borne(h / 2 + dy * k, haut, bas);
      }
      /* pas de signal au bord pour un secret ni pour une simple vue hors champ derrière soi */
      m.b.hidden = (dehors && m.secret) || (!dehors && m.module);
      if (m.b.hidden) continue;
      const d = E.cam.position.distanceTo(m.point), r = dehors ? 11 : borne(.5 / d / tv * h / 2, 15, 46), pente = dehors ? 1 : borne((E.cam.position.y - m.point.y) / d * 1.6, .32, .85);
      /* deux repères jamais l'un sur l'autre */
      for (let n = 0; n < 6 && places.some((q) => Math.hypot(q[0] - x, q[1] - y) < 44); n++) y += y > h / 2 ? -46 : 46;
      places.push([x, y]);
      m.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      m.b.classList.toggle('dm-dehors', dehors);
      m.b.classList.toggle('dm-agauche', dehors && x < w * .25); m.b.classList.toggle('dm-adroite', dehors && x > w * .75);
      m.i.style.width = 2 * r + 'px'; m.i.style.height = 2 * r * pente + 'px';
      m.x = x; m.y = y; m.r = r; m.pente = pente; m.dehors = dehors;
    }
    /* les étiquettes : lisibles, sans chevauchement */
    const prises = cartes.slice();
    for (const m of E.marques) if (!m.carte && !m.b.hidden && !E.approche) { const ry = Math.max(7, m.r * m.pente), rx = Math.max(11, m.r); prises.push([m.x - rx, m.y - ry, 2 * rx, 2 * ry]); }
    for (const m of E.marques) {
      if (m.carte || m.b.hidden || E.approche) continue;
      const vu = !(m.dehors && !m.passage);
      m.s.hidden = !vu; if (!vu) continue;
      if (!m.largeur) { m.largeur = m.s.offsetWidth || 90; m.hauteur = m.s.offsetHeight || 22; }
      const la = m.largeur, ha = m.hauteur;
      const lx = borne(m.x - la / 2, 6, w - la - 6); let ly = m.y - m.r * m.pente - ha - 4;
      const libre = (yy) => yy > 52 && yy + ha < h - 4 && !prises.some((q) => lx < q[0] + q[2] && lx + la > q[0] && yy < q[1] + q[3] && yy + ha > q[1]);
      if (!libre(ly)) { const essais = [m.y + m.r * m.pente + 4]; for (let n = 1; n < 6; n++) essais.push(ly - n * (ha + 3), m.y + m.r * m.pente + 4 + n * (ha + 3)); ly = essais.find(libre) ?? borne(ly, 54, h - ha - 4); }
      prises.push([lx, ly, la, ha]);
      m.s.style.transform = `translate(${(lx - m.x).toFixed(1)}px,${(ly - m.y).toFixed(1)}px)`;
    }
  }

  /* ---------- la fiche d'un module ---------- */
  function choisir(id) {
    if (!E || E.occupe) return;
    const c = E.cartes.find((x) => x.id === id);
    E.choisi = id;
    if (c && E.mode === 'volumes') { E.approche = { k: 0, cible: null, recule: false }; E.approche.cible = poseModule(c); salir(); }
    const f = E.fiche; f.textContent = ''; f.hidden = false;
    el('strong', '', f, DM.nomModule(id));
    const entrer = bouton('dm-b dm-principal', f, 'Entrer', () => { const s = E.surModule; if (s) s(id); else DM.annoncer('Ici s’ouvrirait « ' + DM.nomModule(id) + ' ».'); });
    entrer.dataset.dm = 'entrer';
    for (const a of DM.actionsModule) bouton('dm-b', f, a.nom, () => a.faire(id)).dataset.dm = a.id;
    bouton('dm-b', f, 'Reculer', () => lacher()).dataset.dm = 'reculer';
    entrer.focus({ preventScroll: true });
    dire('module', id);
  }
  function lacher() {
    if (!E || !E.choisi) return false;
    E.choisi = null; E.fiche.hidden = true;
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
    if (!presentes.has(id)) presentes.set(id, lireBlob(DM.cheminScenes + f.scene + '/lieux.json').then((b) => b.text()).then((t) => ({ f, vues: JSON.parse(t).vues.map((v) => v.id) })).catch(() => null));
    return presentes.get(id);
  }
  DM.sceneFinie = sceneFinie;
  const versScene = (S, vid) => { const v = (S.f.vues && S.f.vues[vid]) || vid; return S.vues.includes(v) ? v : S.vues[0]; };
  async function ouvrirScene(id, vid, S) {
    libererMoteur();
    const d = DM.lieux[id], hote = el('div', 'dm-scene'); E.hote.insertBefore(hote, E.hote.firstChild);
    /* les passages et les modules deviennent les sorties de la scène ; notre repère (x, y, h) → celui de l'appareil (x, h, y) */
    const dans = (de) => { if (!de) return undefined; const l = [].concat(de).map((x) => (S.f.vues && S.f.vues[x]) || x).filter((x) => S.vues.includes(x)); return l.length ? l : [S.vues[0]]; };   // (vues pas encore rendues : la sortie reste à l'arrivée)
    const sorties = d.passages.map((p) => ({ vers: p.vers, nom: p.nom, pos: [p.pos[0], p.pos[2], p.pos[1]], de: dans(p.de), classe: p.secret ? 'dm-secret' : 'dm-passage' }));
    for (const m of DM.modulesDe(id)) {
      const v = d.vues[0], pos = m.libre ? [v.pos[0] + Math.sin(v.az * RAD) * 4, v.pos[1] - Math.cos(v.az * RAD) * 4, d.sol] : m.pos;
      sorties.push({ vers: 'module:' + m.id, nom: DM.nomModule(m.id), pos: [pos[0], pos[2] + .9, pos[1]], classe: 'dm-module' });
    }
    E.sceneHote = hote;
    try {
      await window.MANOIR.ouvrir(hote, { scene: DM.cheminScenes + S.f.scene, reve: window.DM_SCENES && !window.DM_SCENES.includes(S.f.scene + '-reve') ? undefined : DM.cheminScenes + S.f.scene + '-reve', vue: versScene(S, vid), sorties,
        surSortie: (vers) => (vers.startsWith('module:') ? choisir(vers.slice(7)) : DM.aller(vers)) });
    } catch (e) { console.warn('scène finie ' + id + ' : ' + e.message); fermerScene(); presentes.set(id, Promise.resolve(null)); return false; }
    E.suivi = setInterval(memoriser, 900);
    return true;
  }
  function fermerScene() {
    if (!E.sceneHote) return;
    clearInterval(E.suivi); try { window.MANOIR.fermer(); } catch (e) { console.warn(e); } E.sceneHote.remove(); E.sceneHote = null;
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
    e.occupe = true;
    try {
      lacher(); e.approche = null;
      const change = id !== e.lieu || opts.force;
      /* d'une vue à l'autre d'une scène finie : c'est elle qui voyage */
      if (!change && e.mode === 'scene') { const S = await sceneFinie(id); await window.MANOIR.aller(versScene(S, vid)); memoriser(); return true; }
      if (e.vue && !opts.sansVoile) await voile(true);
      if (e !== E) return false;
      const S = await sceneFinie(id);
      if (change) { fermerScene(); e.lieu = id; e.mode = S ? 'scene' : 'volumes'; }
      e.vue = vueDe(id, vid); Object.assign(e.regard, { az: 0, el: 0, baz: 0, bel: 0 });
      e.reperes.textContent = ''; e.marques = [];
      if (e.mode === 'scene') { const ok = await ouvrirScene(id, e.vue.id, S); if (e !== E) return false; if (!ok) e.mode = 'volumes'; }
      if (e.mode === 'volumes') { monterMoteur(); montrerLieux(id); poserModules(id); tailler(); poserReperes(); dessiner(); e.images++; }
      e.hote.dataset.mode = e.mode;
      const vus = DM.garde.lire('vus', {}); if (!vus[id] && !DM.sansMemoire) { vus[id] = 1; DM.garde.ecrire('vus', vus); }
      if (change) annoncerLieu(DM.nomLieu(id), (DM.NIVEAUX.find((n) => n[0] === DM.niveauLieu(id)) || [])[1]);
      memoriser(); await voile(false);
      dire('arrivee', { lieu: id, vue: e.vue.id, mode: e.mode });
      return true;
    } catch (x) { console.error(x); e.voile.classList.remove('dm-vu'); return false; } finally { e.occupe = false; }
  };

  /* redessiner le lieu après un changement (module déplacé) */
  DM.rafraichir = () => (E && E.lieu ? DM.aller(E.lieu + '/' + ((E.mode === 'scene' && window.MANOIR.etat()) ? window.MANOIR.etat().vue : E.vue.id), { force: true }) : Promise.resolve(false));

  /* ---------- le regard ---------- */
  DM.tourner = (daz, del) => { if (!E || E.mode !== 'volumes' || E.approche) return; const r = E.regard; r.baz = borne(r.baz + daz, -70, 70); r.bel = borne(r.bel + del, -25, 35); salir(); };

  function ecouter() {
    const h = E.hote, sur = (c, n, f, o) => { c.addEventListener(n, f, o); E.fin.push(() => c.removeEventListener(n, f, o)); };
    let pris = null, glisse = 0;
    sur(h, 'pointerdown', (ev) => { glisse = 0; if (ev.target.closest('.dm-haut,.dm-fiche,.dm-panneau,.dm-scene') || E.mode !== 'volumes') return; pris = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY }; });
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
    E = { hote, cache: new Map(), cartes: [], marques: [], fin: [], regard: { az: 0, el: 0, baz: 0, bel: 0 }, images: 0, surModule: o.surModule, surMenu: o.surMenu };
    hote.classList.add('dm-hote'); hote.textContent = '';
    E.reperes = el('div', 'dm-reperes', hote);
    E.titre = el('div', 'dm-titre', hote); E.titre.setAttribute('aria-live', 'polite');
    const haut = E.haut = el('div', 'dm-haut', hote);
    for (const t of DM.outils) bouton('dm-b', haut, t.nom, () => t.faire()).dataset.dm = t.id;
    if (o.surMenu) bouton('dm-b', haut, 'Menu', () => { lacher(); E.surMenu(); }).dataset.dm = 'menu';
    E.fiche = el('div', 'dm-fiche', hote); E.fiche.hidden = true;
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
    if (E.mode === 'scene' && window.MANOIR.pause) window.MANOIR.pause(true);
    E.hote.classList.add('dm-pause');
  };
  /* rendre toute la mémoire graphique pendant qu'un module vit ; reprendre() rebâtit la même vue */
  DM.liberer = () => { if (!E || E.libere || !E.lieu) return; E.libere = DM.ou(); DM.pause(); E.approche = null; E.choisi = null; E.fiche.hidden = true; fermerScene(); libererMoteur(); };
  DM.reprendre = async () => {
    if (!E) return; E.enPause = false; E.hote.classList.remove('dm-pause');
    const l = E.libere; E.libere = null;
    if (l) await DM.aller(l.lieu + '/' + l.vue, { force: true, sansVoile: true });
    else if (E.mode === 'scene') window.MANOIR.pause(false); else { tailler(); salir(); }
  };
  DM.fermer = () => {
    if (!E) return; memoriser(); E.enPause = true; if (E.raf) cancelAnimationFrame(E.raf);
    fermerScene(); libererMoteur(); E.fin.forEach((f) => f()); E.hote.textContent = ''; E.hote.classList.remove('dm-hote', 'dm-pause'); E = null;
  };
  /* le retour : la fiche d'abord */
  DM.retour = () => lacher() || !!(DM.fermerPanneau && DM.fermerPanneau());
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
  /* pour les mesures : redessine n fois, rend les millisecondes par image */
  DM.mesurer = (n = 60) => { if (!E || !E.r) return null; const gl = E.r.getContext(), px = new Uint8Array(4), t0 = performance.now(); for (let i = 0; i < n; i++) { E.r.render(E.scene, E.cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t0) / n; };
})();
