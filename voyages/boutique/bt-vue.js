/* Voyages · boutique — la vue : lieux faits de calques, caméra (glisser, cadrer, zoom vers un recoin), parallaxe,
   points chauds tactiles, transitions de lieu, petites réactions au toucher.
   Tout le mouvement passe par des transformations (translate3d / scale) posées en une fois par image :
   pas de mise en page recalculée pendant qu'on glisse. Format des scènes : FORMAT.md. */
(function () {
  'use strict';
  const BT = window.BT;
  const { $, el, clamp, lerp } = BT;
  const V = (BT.vue = {
    donnees: null, lieu: null, lieuId: null, W: 1000, H: 1000, vw: 390, vh: 844, cam: { x: 500, y: 500, s: 1 }, base: 1,
    calques: [], points: [], recoin: null, histoire: [], occupe: false, vitesse: { x: 0, y: 0 }, sale: true, inclinaison: { x: 0, y: 0, cx: 0, cy: 0 },
    revele: 0, dernierGeste: 0, drapeaux: new Set(BT.stock.lire('drapeaux', [])), eveilles: new Set(BT.stock.lire('eveilles', [])), endormis: new Set(BT.stock.lire('endormis', [])), merveilles: new Set(BT.stock.lire('merveilles', [])), visites: new Set(BT.stock.lire('lieux', [])), ouverts: new Set(BT.stock.lire('objets', [])),
  });
  const MIN_CIBLE = 48; // taille minimale d'une cible tactile, en pixels d'écran
  let racine, monde, fx, voile, legende, bulle, carte;

  /* ---------- amorçage ---------- */
  V.init = (donnees) => {
    V.donnees = donnees;
    racine = $('#scene'); monde = $('#monde'); fx = $('#fx'); voile = $('#voile'); legende = $('#legende'); bulle = $('#bulle'); carte = $('#carte');
    BT.ambiance.init(fx);
    BT.ambiance.indices = indices;
    BT.ambiance.surQualite = () => { BT.ambiance.taille(V.vw, V.vh); V.sale = true; }; // la qualité change, pas la vue : la caméra ne bouge pas
    V.mesurer();
    new ResizeObserver(() => V.mesurer()).observe(racine);
    gestes();
    inclinaison();
    BT.horloge.ajouter(tick);
  };

  V.mesurer = () => {
    const r = racine.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; // cachée (un module est ouvert) : on garde les dernières mesures
    V.vw = r.width; V.vh = r.height;
    BT.ambiance.taille(V.vw, V.vh);
    const avant = V.base; V.base = echelleBase();
    if (V.recoin) { V.cam = cadrer(V.recoin.cadre); } else { V.cam.s = V.base; bornes(); }
    V.sale = true; return avant !== V.base;
  };
  // Jamais de bande : une vue remplit toujours l'écran (échelle « cover »). Elle remplit la hauteur et se fait glisser en largeur quand elle est plus large
  // (portrait comme paysage, panorama 32:9 compris) ; si l'écran est plus large que la plaque (rare), c'est la largeur qui remplit et la vue glisse en hauteur.
  function echelleBase() { return Math.max(V.vw / V.W, V.vh / V.H); }
  function bornes() {
    const s = V.cam.s, hw = V.vw / (2 * s), hh = V.vh / (2 * s);
    V.cam.x = V.W <= hw * 2 ? V.W / 2 : clamp(V.cam.x, hw, V.W - hw);
    V.cam.y = V.H <= hh * 2 ? V.H / 2 : clamp(V.cam.y, hh, V.H - hh);
  }
  function cadrer(r, marge) {
    marge = marge || 1.06; const s = Math.min(V.vw / (r[2] * marge), V.vh / (r[3] * marge));
    const c = { x: r[0] + r[2] / 2, y: r[1] + r[3] / 2, s }; return c;
  }
  const versEcran = (x, y) => [V.vw / 2 + (x - V.cam.x) * V.cam.s, V.vh / 2 + (y - V.cam.y) * V.cam.s];
  const versMonde = (px, py) => [V.cam.x + (px - V.vw / 2) / V.cam.s, V.cam.y + (py - V.vh / 2) / V.cam.s];
  V.versEcran = versEcran; V.versMonde = versMonde;

  // décalage de parallaxe d'un plan : p > 0 plus loin (bouge moins), p < 0 plus près ; la caméra « respire » et suit l'inclinaison
  let derive = { x: 0, y: 0 };
  V.decalage = (p) => [(V.cam.x + derive.x - V.W / 2) * p, (V.cam.y + derive.y - V.H / 2) * p * 0.6];

  /* ---------- chargement d'un lieu ---------- */
  /* Mémoire des images. Une plaque ×2 décodée pèse 3344 × 1882 × 4 ≈ 25 Mo : la grande salle (deux plaques) en pèse 50.
     On ne garde décodés que le lieu courant, le lieu d'où l'on vient (s'il s'agit d'un recoin) et ses voisins, tant que leur total
     reste sous un budget (selon la mémoire de l'appareil) ; tout le reste est libéré (src vidée). Pendant l'ouverture d'un module,
     seule la pièce courante reste (V.suspendre, V.reprendre). */
  const images = new Map(); // src → Image gardée (décodée)
  const octets = (src) => { const v = BT.inv && BT.inv(src); return v ? v.l * v.h * 4 : 2e6; };
  const dm = navigator.deviceMemory || 4;
  BT.memoire = { budget: (dm >= 6 ? 240 : dm >= 4 ? 170 : 110) * 1048576, courant: 0, pic: 0,
    estimer() { let n = 0; for (const src of images.keys()) n += octets(src); return n; } };
  const decoder = (src) => {
    let im = images.get(src);
    if (!im) { im = new Image(); im.decoding = 'async'; im.src = src; images.set(src, im); }
    return im.decode ? im.decode().catch(() => {}) : new Promise((r) => { im.onload = im.onerror = r; });
  };
  /* un voisin est lu du disque, pas encore décodé : le décodage d'une grande plaque bloque la page (300 à 600 ms sur tablette) ;
     il se fait à l'arrivée, derrière le voile, plutôt qu'en pleine promenade */
  const charger = (src) => {
    if (images.has(src)) return Promise.resolve();
    const im = new Image(); im.decoding = 'async'; images.set(src, im);
    return new Promise((r) => { im.onload = im.onerror = r; im.src = src; setTimeout(r, 4000); });
  };
  const srcsDe = (lieu) => { const r = []; for (const c of lieu.calques || []) { if (c.src) r.push(c.src); if (c.etats) r.push(...Object.values(c.etats)); } return r; };
  const lieuDe = (id) => V.donnees.lieux.find((l) => l.id === id);
  const voisins = (lieu) => { // les lieux atteignables d'ici (liens), plus le parent d'une vue de recoin
    const ids = []; if (lieu.vue) ids.push(lieu.parent);
    for (const p of lieu.points || []) if (p.action && p.action.type === 'lieu' && !ids.includes(p.action.vers)) ids.push(p.action.vers);
    return ids.map(lieuDe).filter(Boolean);
  };
  V.limites = (cam) => { const hw = V.vw / (2 * cam.s), hh = V.vh / (2 * cam.s); return { x: V.W <= hw * 2 ? V.W / 2 : clamp(cam.x, hw, V.W - hw), y: V.H <= hh * 2 ? V.H / 2 : clamp(cam.y, hh, V.H - hh), s: cam.s }; };
  V.liberer = (garder) => { for (const [src, im] of Array.from(images)) if (!garder.has(src)) { im.src = ''; images.delete(src); } };
  function precharger(lieu) {
    const garder = new Set(srcsDe(lieu)); let total = 0; for (const s of garder) total += octets(s);
    const parent = lieu.vue ? lieuDe(lieu.parent) : null; if (parent) for (const s of srcsDe(parent)) { if (!garder.has(s)) total += octets(s); garder.add(s); }
    const aCharger = [];
    for (const v of voisins(lieu)) {
      if (v === parent) continue; const liste = srcsDe(v).filter((s) => !garder.has(s)), cout = liste.reduce((n, s) => n + octets(s), 0);
      if (total + cout > BT.memoire.budget) continue; // pas de place : ce voisin se chargera derrière le voile, à l'arrivée
      total += cout; for (const s of liste) { garder.add(s); aCharger.push(s); }
    }
    V.liberer(garder); BT.memoire.courant = total; BT.memoire.pic = Math.max(BT.memoire.pic, total);
    // un voisin à la fois, sans gêner l'animation en cours
    (async () => { for (const s of aCharger) { if (V.lieu !== lieu || (BT.modules && BT.modules.courant)) return; // un module s'est ouvert : plus rien à préparer
      while (V.occupe || V.glisse) await BT.attendre(500); await charger(s); await BT.attendre(60); } })();
  }
  /* Pendant qu'un module vit, seule la pièce courante reste décodée (la grande salle, la plus lourde : ≈ 75 Mo) : le retour est immédiat,
     au lieu de tout relire et redécoder. Les voisines sont libérées, puis relues au repos après le retour. */
  V.suspendre = () => { V.liberer(new Set(V.lieu ? srcsDe(V.lieu) : [])); };
  V.reprendre = async () => { // le navigateur peut avoir jeté des pixels : rien n'est montré avant que tout soit décodé
    const att = []; for (const im of monde.querySelectorAll('img[src]')) if (im.decode) att.push(im.decode().catch(() => {}));
    await Promise.race([Promise.all(att), BT.attendre(3000)]);
    const lieu = V.lieu; setTimeout(() => { if (lieu && V.lieu === lieu && !BT.modules.courant) precharger(lieu); }, 2500);
  };

  function creerCalque(d) {
    const c = el('div', 'calque'), corps = el('div', 'corps', c);
    c.style.left = (d.x || 0) + 'px'; c.style.top = (d.y || 0) + 'px'; c.style.width = (d.l || V.W) + 'px'; c.style.height = (d.h || V.H) + 'px';
    if (d.id) c.dataset.id = d.id;
    if (d.opacite != null) c.style.opacity = d.opacite;
    if (d.bord) { const b = d.bord + 'px', m = `linear-gradient(90deg,transparent,#000 ${b},#000 calc(100% - ${b}),transparent),linear-gradient(180deg,transparent,#000 ${b},#000 calc(100% - ${b}),transparent)`; corps.style.webkitMaskImage = corps.style.maskImage = m; corps.style.webkitMaskComposite = 'source-in'; corps.style.maskComposite = 'intersect'; }
    if (d.mode === 'add') c.style.mixBlendMode = 'screen';
    if (d.cache) { c.classList.add('cache'); c.style.opacity = 0; }
    if (d.src && !d.sprite) {
      const im = el('img', '', corps); im.alt = ''; im.draggable = false; im.decoding = 'async'; im.src = d.src; im.addEventListener('error', () => manque(im, corps, d));
      if (d.decoupe) { // seule la partie [x, y, l, h] (normalisée) de l'image source est montrée, agrandie pour remplir la boîte du calque
        const q = d.decoupe; corps.style.overflow = 'hidden'; im.style.position = 'absolute'; im.style.maxWidth = 'none';
        im.style.width = (100 / q[2]) + '%'; im.style.height = (100 / q[3]) + '%'; im.style.left = (-100 * q[0] / q[2]) + '%'; im.style.top = (-100 * q[1] / q[3]) + '%';
      }
    }
    if (d.etats) { // un objet à plusieurs images (endormi, éveillé, réaction) superposées : on montre celle de l'état courant
      for (const [nom, src] of Object.entries(d.etats)) { const im = el('img', 'etat etat-' + nom, corps); im.alt = ''; im.draggable = false; im.decoding = 'async'; im.src = src; im.style.opacity = nom === 'endormi' ? 1 : 0;
      const er = d.etatsRect && d.etatsRect[nom]; if (er) { im.style.position = 'absolute'; im.style.left = er[0] * 100 + '%'; im.style.top = er[1] * 100 + '%'; im.style.width = er[2] * 100 + '%'; im.style.height = er[3] * 100 + '%'; }
      else if (nom !== 'endormi') { im.style.position = 'absolute'; im.style.inset = 0; im.style.objectFit = 'contain'; im.style.objectPosition = '50% 100%'; } // sans zone propre : ses proportions, ancrée en bas au centre
      if (d.etatsAdd && d.etatsAdd[nom]) im.style.mixBlendMode = 'screen'; im.addEventListener('error', () => im.remove()); }
    }
    if (d.jouet) { // les pièces d'un jouet, chargées d'avance et cachées : elles remplacent l'image le temps du jeu
      const boite = el('div', 'jouet', corps); boite.style.cssText = 'position:absolute;inset:0;visibility:hidden';
      for (const q of d.jouet.pieces) { const im = el('img', 'piece', boite), z = q.zone || [0, 0, 1, 1]; im.alt = ''; im.draggable = false; im.src = q.src;
        im.style.cssText = `position:absolute;max-width:none;left:${z[0] * 100}%;top:${z[1] * 100}%;width:${z[2] * 100}%;height:${z[3] * 100}%;transform-origin:${q.origine || '50% 100%'}`; if (q.opacite != null) im.style.opacity = q.opacite; }
    }
    if (d.degrade) {
      const stops = d.degrade.join(','); corps.style.background = d.radial ? `radial-gradient(${d.radial}, ${stops})` : `linear-gradient(${d.angle == null ? 180 : d.angle}deg, ${stops})`;
    } else if (d.couleur) corps.style.background = d.couleur;
    if (d.forme === 'ellipse') corps.style.borderRadius = '50%';
    else if (d.forme === 'arrondi') corps.style.borderRadius = (d.rayon || 24) + 'px';
    if (d.ombre) corps.style.boxShadow = d.ombre;
    if (d.sprite) { // planche de dessins : { cols, images, cadence } ; la planche fait cols × lignes cases de l × h
      const sp = d.sprite, lignes = Math.ceil(sp.images / sp.cols);
      corps.style.backgroundImage = `url(${sp.src})`; corps.style.backgroundSize = `${sp.cols * 100}% ${lignes * 100}%`; corps.classList.add('sprite');
      sprite(corps, sp);
    }
    if (d.animSrc) animer(corps, d.animSrc);
    if (d.scintille) corps.animate([{ opacity: 1 }, { opacity: 0.25 }, { opacity: 0.9 }, { opacity: 0.1 }, { opacity: 1 }, { opacity: 0.5 }], { duration: 900, iterations: Infinity, easing: 'steps(1)', delay: -Math.random() * 900 });
    const a = d.anim;
    if (a) {
      corps.classList.add('a-' + a.type);
      corps.style.setProperty('--d', (a.periode || 6) + 's'); corps.style.setProperty('--a', a.amp == null ? 2 : a.amp);
      corps.style.animationDelay = -(a.phase == null ? Math.random() * (a.periode || 6) : a.phase) + 's';
      if (a.origine) corps.style.transformOrigin = a.origine;
    }
    return c;
  }
  // une image manquante (pas encore générée) : le fond prend une teinte sourde, les objets restent invisibles ; le calage voit quand même les zones
  function manque(im, corps, d) {
    im.style.display = 'none'; if (!d.fond) return; let h = 0; for (const ch of d.id || '') h = (h * 31 + ch.charCodeAt(0)) % 360;
    corps.style.background = `linear-gradient(180deg,hsl(${h},22%,17%),hsl(${(h + 30) % 360},26%,9%))`;
  }
  // mouvements de calque décrits par la conception (balancier, oscillation, rotation, trajet, respiration), par l'API d'animations du navigateur
  function animer(corps, a) {
    const o = { iterations: Infinity, easing: 'ease-in-out', direction: 'alternate', delay: -(a.phase == null ? Math.random() * (a.periode || 6) : a.phase) * 1000 };
    if (a.origine) corps.style.transformOrigin = a.origine;
    const d = (a.periode || 6) * 1000;
    if (a.type === 'rot') corps.animate([{ transform: `rotate(${-a.amp}deg)` }, { transform: `rotate(${a.amp}deg)` }], { ...o, duration: d });
    else if (a.type === 'x' || a.type === 'y') corps.animate([{ transform: `translate${a.type.toUpperCase()}(${-a.amp}px)` }, { transform: `translate${a.type.toUpperCase()}(${a.amp}px)` }], { ...o, duration: d });
    else if (a.type === 'tour') corps.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 360 / Math.max(1, a.vitesse) * 1000, iterations: Infinity, easing: 'linear' });
    else if (a.type === 'tourv') corps.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(-1)' }], { ...o, easing: 'ease-in-out', duration: d / 2 });
    else if (a.type === 'eclair') corps.animate([{ opacity: 1 }, { opacity: 0.15 }, { opacity: 0.9 }, { opacity: 0.1 }, { opacity: 0.8 }, { opacity: 0 }, { opacity: 0 }], { duration: 1600 + a.periode * 120, iterations: Infinity, easing: 'steps(1)', delay: -Math.random() * 1500 });
    else if (a.type === 'resp') corps.animate([{ transform: 'scale(1)' }, { transform: `scale(${1 + a.amp / 100})` }], { ...o, duration: d });
    else if (a.type === 'trajet' && a.chemin.length > 1) { // le centre du calque suit le chemin, attend, repart ; hors champ pendant l'attente
      const n = a.chemin.length, kf = a.chemin.map((q, i) => ({ transform: `translate(${q[0]}px,${q[1]}px)`, offset: i / (n - 1) }));
      corps.animate(kf, { duration: d, iterations: Infinity, easing: 'ease-in-out', delay: (a.attente || 0) * 1000, endDelay: a.rare ? d * 2 : (a.attente || 0) * 1000, fill: 'both' });
    }
  }
  // un sprite se joue sur l'horloge commune (un changement de position de fond par case)
  function sprite(corps, sp) {
    let i = 0; const l = sp.cols, lignes = Math.ceil(sp.images / sp.cols), dt = 1 / (sp.cadence || 8); let acc = 0;
    const stop = BT.horloge.ajouter((d) => { if (!corps.isConnected) { stop(); return; } acc += d; if (acc < dt) return; acc -= dt; i = (i + 1) % sp.images; corps.style.backgroundPosition = `${l > 1 ? (i % l) / (l - 1) * 100 : 0}% ${lignes > 1 ? Math.floor(i / l) / (lignes - 1) * 100 : 0}%`; });
  }

  V.chargerLieu = async (id, o) => {
    o = o || {};
    const lieu = V.donnees.lieux.find((l) => l.id === id); if (!lieu) throw new Error('lieu inconnu : ' + id);
    // les images du nouveau lieu sont prêtes avant qu'il apparaisse
    const srcs = srcsDe(lieu);
    await Promise.race([Promise.all(srcs.map(decoder)), BT.attendre(5000)]);
    // et l'ancien lieu est démonté : ses images sont détachées, puis seules celles du lieu courant, de son parent et de ses voisins restent décodées
    for (const im of monde.querySelectorAll('img')) im.removeAttribute('src');
    monde.textContent = ''; V.calques = [];
    V.lieu = lieu; V.lieuId = id; V.W = lieu.largeur || 2400; V.H = lieu.hauteur || 1350; V.recoin = null;
    monde.style.width = V.W + 'px'; monde.style.height = V.H + 'px';
    const fond = lieu.fond || '#07060b'; racine.style.background = fond; monde.style.background = fond;
    for (const d of lieu.calques || []) { const c = creerCalque(d); monde.appendChild(c); V.calques.push({ el: c, def: d, p: d.profondeur || 0, id: d.id }); }
    V.points = (lieu.points || []).map(normaliser);
    V.base = echelleBase();
    const dep = o.arrivee || lieu.depart || [V.W / 2, V.H / 2];
    V.cam = { x: dep[0], y: dep[1], s: V.base * (o.zoom || 1) }; bornes();
    V.vitesse = { x: 0, y: 0 }; V.sale = true; V.dernierGeste = performance.now();
    BT.ambiance.charger(lieu.ambiance, { l: V.W, h: V.H });
    if (lieu.son) BT.son.ambiance(lieu.son, id);
    for (const k of V.calques) { // objets éveillés restent éveillés ; chiffon relevé ; états cachés
      if (k.def.objet && V.eveilles.has(k.def.objet)) { V.etat(k.id, 'eveille', 0); }
      if (k.def.role === 'chiffon' && V.eveilles.has(k.id.replace('chiffon-', ''))) k.el.style.display = 'none';
    }
    V.visites.add(id); BT.stock.ecrire('lieux', Array.from(V.visites)); if (!lieu.vue) BT.stock.ecrire('dernier', id);
    if (BT.surLieu) BT.surLieu(lieu);
    for (const f of BT.ecouteursLieu) { try { f(lieu); } catch (e) { console.error(e); } }
    // les voisins s'y préparent en arrière-plan, dans la limite du budget mémoire
    setTimeout(() => { if (V.lieu === lieu && !(BT.modules && BT.modules.courant)) precharger(lieu); }, 1200);
    return lieu;
  };
  function normaliser(d) {
    const p = { def: d, id: d.id, dans: d.dans || null, plan: d.plan || 0 };
    if (d.poly) { p.poly = d.poly; const xs = d.poly.map((q) => q[0]), ys = d.poly.map((q) => q[1]); p.rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; }
    else p.rect = d.zone;
    p.cx = p.rect[0] + p.rect[2] / 2; p.cy = p.rect[1] + p.rect[3] / 2; p.aire = p.rect[2] * p.rect[3];
    return p;
  }
  const actifs = () => V.points.filter((p) => (V.recoin ? p.dans === V.recoin.id || p.dans === '*' : !p.dans) && (!p.def.condition || V.drapeaux.has(p.def.condition)));

  /* ---------- le tick : caméra, inertie, parallaxe, effets ---------- */
  let tourne = 0;
  function tick(dt, t) {
    if (!V.lieu) return;
    // inertie du glissé
    if (!V.glisse && (Math.abs(V.vitesse.x) > 2 || Math.abs(V.vitesse.y) > 2) && !V.tweenCam && !V.recoin) {
      V.cam.x += V.vitesse.x * dt; V.cam.y += V.vitesse.y * dt; const k = Math.exp(-dt * 4.2); V.vitesse.x *= k; V.vitesse.y *= k; bornes(); V.sale = true;
    }
    // la caméra respire et suit l'inclinaison de l'appareil
    const T = V.inclinaison; T.cx += (T.x - T.cx) * Math.min(1, dt * 4); T.cy += (T.y - T.cy) * Math.min(1, dt * 4);
    const dx = Math.sin(t * 0.21) * V.W * 0.004 + T.cx * V.W * 0.014, dy = Math.cos(t * 0.17) * V.H * 0.004 + T.cy * V.H * 0.01;
    if (Math.abs(dx - derive.x) > 0.01 || Math.abs(dy - derive.y) > 0.01) { derive.x = dx; derive.y = dy; V.sale = true; }
    if (V.sale) appliquer();
    BT.ambiance.dessiner(dt, t, { x: V.cam.x, y: V.cam.y, s: V.cam.s, vw: V.vw, vh: V.vh, decalage: V.decalage });
    if (V.bulleSuit) V.bulleSuit();
  }
  function appliquer() {
    V.sale = false; const c = V.cam; if (c.s !== V.sPose) { V.sPose = c.s; monde.style.setProperty('--s', c.s); } // lue par les flèches et le calage
    monde.style.transform = `translate3d(${V.vw / 2 - c.x * c.s}px,${V.vh / 2 - c.y * c.s}px,0) scale(${c.s})`;
    for (const k of V.calques) if (k.p) { const [dx, dy] = V.decalage(k.p); k.el.style.transform = `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0)`; }
  }
  function inclinaison() {
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma == null) return; const r = screen.orientation && screen.orientation.angle || 0;
      let g = e.gamma, b = e.beta; if (r === 90) { const x = g; g = b; b = -x; } else if (r === 270) { const x = g; g = -b; b = x; }
      V.inclinaison.x = clamp(g / 25, -1, 1); V.inclinaison.y = clamp((b - 45) / 30, -1, 1);
    }, { passive: true });
  }

  /* ---------- caméra : trajets animés ---------- */
  V.camVers = (cible, ms, fac) => {
    if (V.tweenCam) V.tweenCam.annuler();
    const a = { x: V.cam.x, y: V.cam.y, ls: Math.log(V.cam.s) }, b = { x: cible.x, y: cible.y, ls: Math.log(cible.s) };
    V.vitesse = { x: 0, y: 0 };
    const p = BT.tween({ duree: ms, facilite: fac || 'douce', pas: (e) => { V.cam.x = lerp(a.x, b.x, e); V.cam.y = lerp(a.y, b.y, e); V.cam.s = Math.exp(lerp(a.ls, b.ls, e)); V.sale = true; } });
    V.tweenCam = p; p.then(() => { if (V.tweenCam === p) V.tweenCam = null; });
    return p;
  };
  V.cadreSur = (rect, marge) => cadrer(rect, marge);
  // le rectangle d'un point, tel qu'il est à l'écran maintenant (pixels) — sert aux transitions d'entrée dans un module
  V.rectEcran = (pt) => {
    const [dx, dy] = pt.plan ? V.decalage(pt.plan) : [0, 0], [x0, y0] = versEcran(pt.rect[0] + dx, pt.rect[1] + dy);
    return { x: x0, y: y0, l: pt.rect[2] * V.cam.s, h: pt.rect[3] * V.cam.s, cx: x0 + pt.rect[2] * V.cam.s / 2, cy: y0 + pt.rect[3] * V.cam.s / 2 };
  };

  /* ---------- recoins : un zoom animé vers un coin du lieu ---------- */
  V.entrerRecoin = async (id) => {
    const r = (V.lieu.recoins || []).find((q) => q.id === id); if (!r || V.occupe) return;
    V.occupe = true; V.histoire.push({ type: 'recoin', lieu: V.lieuId, cam: { ...V.cam } });
    V.recoin = r;
    await V.camVers(cadrer(r.cadre), 760, 'douce');
    V.occupe = false; if (BT.surNav) BT.surNav();
  };
  V.sortirRecoin = async () => {
    if (!V.recoin || V.occupe) return false;
    V.occupe = true; const h = V.histoire.pop(); V.recoin = null;
    const b = V.base, cible = h && h.cam ? { ...h.cam, s: b } : { x: V.cam.x, y: V.cam.y, s: b };
    const hw = V.vw / (2 * b), hh = V.vh / (2 * b); cible.x = V.W <= hw * 2 ? V.W / 2 : clamp(cible.x, hw, V.W - hw); cible.y = V.H <= hh * 2 ? V.H / 2 : clamp(cible.y, hh, V.H - hh);
    await V.camVers(cible, 620, 'douce'); V.occupe = false; if (BT.surNav) BT.surNav(); return true;
  };

  /* ---------- voile et transitions de lieu ---------- */
  V.voile = (a, ms, couleur) => {
    if (couleur) voile.style.background = couleur;
    const de = parseFloat(getComputedStyle(voile).opacity) || 0;
    const anim = voile.animate([{ opacity: de }, { opacity: a }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
    voile.style.pointerEvents = a > 0.5 ? 'auto' : 'none';
    return anim.finished.then(() => { voile.style.opacity = a; anim.cancel(); }).catch(() => {});
  };

  // noms de transition de la conception → mouvement de base, petit bruit, couleur du voile
  const TRANSITIONS = {
    'porte-clochette': { base: 'travelling', son: 'tintement' }, 'rideau-perles': { base: 'travelling', son: 'tintement' }, escalier: { base: 'travelling', son: 'tic' },
    descente: { base: 'travelling', son: 'souffle' }, 'passage-secret': { base: 'fondu', son: 'grincement', voile: '#0a0710' }, 'fondu-vert': { base: 'fondu', voile: '#07140e' },
  };
  V.aller = async (id, o) => {
    o = o || {}; if (V.occupe && !o.force) return; V.occupe = true;
    const tr0 = o.transition || 'fondu', tr = TRANSITIONS[tr0] ? TRANSITIONS[tr0].base : tr0, pt = o.depuis;
    if (TRANSITIONS[tr0] && TRANSITIONS[tr0].son) BT.son.jouer(TRANSITIONS[tr0].son, { niveau: 0.35 });
    const veilCol = (TRANSITIONS[tr0] && TRANSITIONS[tr0].voile) || '#07060b';
    if (!o.sansHistoire) V.histoire.push({ type: 'lieu', lieu: V.lieuId, cam: { x: V.cam.x, y: V.cam.y }, centre: o.depuisRect ? [o.depuisRect[0] + o.depuisRect[2] / 2, o.depuisRect[1] + o.depuisRect[3] / 2] : null });
    cacherLegende();
    if (tr === 'travelling' && (pt || o.depuisRect)) {
      const r = o.depuisRect || pt.rect, f = cadrer(o.depuisRect ? r : [r[0] - r[2] * 0.4, r[1] - r[3] * 0.2, r[2] * 1.8, r[3] * 1.4], 1);
      await Promise.all([V.camVers({ x: f.x, y: f.y, s: Math.max(f.s, V.cam.s * 1.5) }, 640, 'entree'), BT.attendre(380).then(() => V.voile(1, 300, veilCol))]);
    } else if (tr !== 'coupe') await V.voile(1, 320, veilCol);
    await V.chargerLieu(id, { arrivee: o.arrivee, zoom: o.zoomDepart || (tr === 'travelling' ? 0.78 : 1.04) });
    V.arriveeVue = V.lieu.vue;
    if (BT.surNav) BT.surNav();
    await BT.attendre(60);
    const p = V.voile(0, tr === 'coupe' ? 1 : 520);
    V.camVers({ x: V.cam.x, y: V.cam.y, s: V.base }, tr === 'travelling' ? 1100 : 900, 'sortie');
    await p; V.occupe = false; montrerLegende(V.lieu.nom);
  };

  V.retour = async () => { // un pas en arrière : note, recoin, puis lieu précédent. Rend true si quelque chose a été fait
    if (BT.modules.present) { BT.modules.fermerNote(); return true; }
    if (V.occupe) return true;
    if (V.recoin) { await V.sortirRecoin(); return true; }
    const h = V.histoire.pop(); if (!h) return false;
    if (h.type === 'recoin') { return V.retour(); }
    // on ressort d'un recoin comme on y est entré : la plaque du lieu revient d'abord de près, puis recule
    if (h.centre) await V.aller(h.lieu, { arrivee: h.centre, sansHistoire: true, transition: 'fondu', zoomDepart: 2.2 });
    else await V.aller(h.lieu, { arrivee: [h.cam.x, h.cam.y], sansHistoire: true, transition: 'fondu' });
    return true;
  };

  /* ---------- légendes et bulles ---------- */
  let tLeg = 0;
  function montrerLegende(txt) { if (!txt) return; legende.textContent = txt; legende.classList.add('visible'); clearTimeout(tLeg); tLeg = setTimeout(cacherLegende, 2600); }
  function cacherLegende() { legende.classList.remove('visible'); }
  V.legende = montrerLegende;
  let tBulle = 0;
  V.bulle = (txt, x, y) => {
    bulle.textContent = txt; bulle.classList.add('visible'); const pos = () => { const [px, py] = versEcran(x, y), l = bulle.offsetWidth; bulle.style.transform = `translate3d(${clamp(px - l / 2, 8, V.vw - l - 8)}px,${clamp(py - 56, 70, V.vh - 80)}px,0)`; };
    pos(); V.bulleSuit = pos; clearTimeout(tBulle); tBulle = setTimeout(() => { bulle.classList.remove('visible'); V.bulleSuit = null; }, 2300);
  };
  V.carte = (src, txt) => {
    carte.textContent = ''; const c = el('div', 'carte-corps', carte); if (src) { const im = el('img', '', c); im.src = src; im.alt = ''; } if (txt) el('p', '', c, txt);
    carte.classList.add('visible'); carte.onclick = () => carte.classList.remove('visible');
  };

  /* ---------- gestes : glisser, toucher ---------- */
  function gestes() {
    let id = null, x0 = 0, y0 = 0, xl = 0, yl = 0, tl = 0, bouge = false, t0 = 0;
    racine.addEventListener('pointerdown', (e) => {
      if (V.calage && V.calage.geste('down', e)) { return; }
      if (id !== null || e.button > 0) return; id = e.pointerId; x0 = xl = e.clientX; y0 = yl = e.clientY; tl = e.timeStamp; t0 = tl; bouge = false; V.glisse = false;
      V.vitesse = { x: 0, y: 0 }; V.dernierGeste = performance.now(); BT.son.eveiller(); try { racine.setPointerCapture(id); } catch (er) { /* */ }
    });
    racine.addEventListener('pointermove', (e) => {
      V.pointeur = [e.clientX, e.clientY];
      if (V.calage && V.calage.geste('move', e)) return;
      if (e.pointerId !== id) return;
      if (!bouge && Math.hypot(e.clientX - x0, e.clientY - y0) > 9) { bouge = true; V.glisse = true; bulle.classList.remove('visible'); V.bulleSuit = null; }
      if (!bouge) return;
      const dx = e.clientX - xl, dy = e.clientY - yl, dt = Math.max(1, e.timeStamp - tl) / 1000; xl = e.clientX; yl = e.clientY; tl = e.timeStamp;
      V.dernierGeste = performance.now();
      if (V.occupe || V.recoin || V.fige) return;
      V.cam.x -= dx / V.cam.s; V.cam.y -= dy / V.cam.s; bornes();
      V.vitesse.x = lerp(V.vitesse.x, -dx / V.cam.s / dt, 0.5); V.vitesse.y = lerp(V.vitesse.y, -dy / V.cam.s / dt, 0.5); V.sale = true;
    });
    const fin = (e) => {
      if (V.calage && V.calage.geste('up', e)) return;
      if (e.pointerId !== id) return; id = null; V.glisse = false; V.dernierGeste = performance.now();
      if (e.type === 'pointerup' && !bouge && e.timeStamp - t0 < 900) V.toucher(e.clientX, e.clientY);
      else if (performance.now() - (tl ? performance.now() : 0) > 120) V.vitesse = { x: 0, y: 0 };
    };
    racine.addEventListener('pointerup', fin); racine.addEventListener('pointercancel', fin);
    racine.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* ---------- points chauds ---------- */
  function dans(p, wx, wy, tol) {
    const [dx, dy] = p.plan ? V.decalage(p.plan) : [0, 0]; wx -= dx; wy -= dy;
    const r = p.rect; let [x, y, w, h] = r;
    if (w * V.cam.s < MIN_CIBLE) { const e = (MIN_CIBLE / V.cam.s - w) / 2; x -= e; w += 2 * e; }
    if (h * V.cam.s < MIN_CIBLE) { const e = (MIN_CIBLE / V.cam.s - h) / 2; y -= e; h += 2 * e; }
    x -= tol; y -= tol; w += 2 * tol; h += 2 * tol;
    if (wx < x || wx > x + w || wy < y || wy > y + h) return false;
    if (!p.poly) return true;
    let c = false, P = p.poly; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i][1] > wy) !== (P[j][1] > wy) && wx < (P[j][0] - P[i][0]) * (wy - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; }
    return c || Math.hypot(wx - p.cx, wy - p.cy) < MIN_CIBLE / V.cam.s;
  }
  V.trouver = (px, py) => {
    const [wx, wy] = versMonde(px, py), liste = actifs();
    let hit = liste.filter((p) => dans(p, wx, wy, 0)); if (!hit.length) hit = liste.filter((p) => dans(p, wx, wy, 10 / V.cam.s));
    if (!hit.length) return null;
    // la plus petite zone l'emporte (un détail posé sur un recoin ou un module reste jouable) ; le type ne départage qu'à aire égale
    return hit.sort((a, b) => a.aire - b.aire || (b.def.z || 0) - (a.def.z || 0))[0];
  };

  V.toucher = (px, py) => {
    if (V.calage) { V.calage.choisir(px, py); return; }
    if (BT.modules.present) { if (V.trouver(px, py) !== BT.modules.present.pt) BT.modules.fermerNote(); return; } // la note est ouverte : toucher ailleurs, c'est dézoomer
    if (V.occupe || BT.bloque && BT.bloque()) return;
    const [wx, wy] = versMonde(px, py), pt = V.trouver(px, py);
    if (!pt) { if (V.recoin) { V.sortirRecoin(); return; } BT.ambiance.jaillir('poussiere', wx, wy, { couleur: '#ffe6b8' }); return; }
    V.activer(pt, wx, wy);
  };

  V.poserDrapeau = (nom) => { if (V.drapeaux.has(nom)) return; V.drapeaux.add(nom); BT.stock.ecrire('drapeaux', Array.from(V.drapeaux)); if (BT.surDrapeau) BT.surDrapeau(nom); };
  V.activer = (pt, wx, wy) => {
    const d = pt.def; pulse.push({ x: pt.cx, y: pt.cy, plan: pt.plan, age: 0, r: Math.max(40, Math.min(pt.rect[2], pt.rect[3]) * 0.55) });
    V.ouverts.add(pt.id); reagir(pt, wx == null ? pt.cx : wx, wy == null ? pt.cy : wy);
    if (d.drapeau) V.poserDrapeau(d.drapeau);
    if (pt.id === 'carte' && !V.drapeaux.has('carte-grenier')) V.poserDrapeau('carte-grenier'); // le jeu de piste : la carte du grenier montre une croix rouge
    if (d._src && d._src.type === 'detail' && !V.merveilles.has(pt.id + '@' + (V.lieuId || ''))) { V.merveilles.add(pt.id + '@' + V.lieuId); BT.stock.ecrire('merveilles', Array.from(V.merveilles)); if (BT.carnet) BT.carnet.pastille(); }
    if (d.futur) { V.endormis.add(pt.id); BT.stock.ecrire('endormis', Array.from(V.endormis)); }
    V.jouerJouet('obj-' + pt.id);
    if (BT.essais && BT.essais.surPoint(pt)) return; // le registre du comptoir : accès direct à tous les modules (période de tests)
    const a = d.action; if (!a) return;
    const go = () => {
      if (a.type === 'lieu') V.aller(a.vers, { transition: a.transition || 'fondu', depuis: pt, depuisRect: a.depuis, arrivee: a.arrivee });
      else if (a.type === 'recoin') V.entrerRecoin(a.vers);
      else if (a.type === 'module') BT.modules.presenter(a.module, pt);
      else if (a.type === 'retour') V.retour();
    };
    setTimeout(go, a.type === 'module' || a.type === 'lieu' ? 160 : 0);
  };

  /* la petite réaction : son, étincelles, texte, un calque qui joue ou qui apparaît, une carte-image, une vibration */
  function reagir(pt, x, y) {
    const r = pt.def.reaction || {};
    if (r.son) BT.son.jouer(r.son, { niveau: r.niveau, hauteur: r.hauteur });
    if (r.effet) { const e = typeof r.effet === 'string' ? { type: r.effet } : r.effet; BT.ambiance.jaillir(e.type, e.x == null ? x : e.x, e.y == null ? y : e.y, e); }
    if (r.anim && !r.joue) reagirAnim(r.anim, pt, x, y);
    for (const c of [].concat(r.joue || [])) joue(c, r.preset);
    for (const c of [].concat(r.montre || [])) montre(c, true);
    for (const c of [].concat(r.cache || [])) montre(c, false);
    for (const c of [].concat(r.bascule || [])) { const k = V.calques.find((q) => q.id === c); if (k) montre(c, k.el.classList.contains('cache') && k.el.style.opacity === '0'); }
    if (r.texte && !r.image) V.bulle(r.texte, pt.cx, pt.rect[1]);
    if (r.image) V.carte(r.image, r.texte);
    if (r.vibre && navigator.vibrate) { try { navigator.vibrate(r.vibre); } catch (e) { /* */ } }
    if (r.type && BT.reactions[r.type]) BT.reactions[r.type]({ pt, x, y, V });
  }
  V.reagir = reagir;
  /* la réaction « anim » d'un détail de la conception : appliquée au calque qui recouvre la zone s'il y en a un, sinon sur place */
  function calqueSous(pt) {
    let meilleur = null, aire = 1e18; const [x, y, w, h] = pt.rect, a0 = (w * h) || 1;
    for (const k of V.calques) {
      const d = k.def; if (d.fond || d.l == null || d.role === 'avant-plan') continue;
      const ix = Math.max(0, Math.min(d.x + d.l, x + w) - Math.max(d.x, x)), iy = Math.max(0, Math.min(d.y + d.h, y + h) - Math.max(d.y, y));
      if (ix * iy / a0 > 0.4 && d.l * d.h < aire) { meilleur = k; aire = d.l * d.h; }
    }
    return meilleur;
  }
  const PRESETS = { balancier: 'bascule', oscillation: 'secousse', rideau: 'bascule', trajet: 'saut', respiration: 'gonfle', clignement: 'gonfle', sprite: 'saut', regard: 'gonfle', zoom: 'gonfle' };
  function reagirAnim(type, pt, x, y) {
    if (type === 'aucun') return;
    const k = calqueSous(pt), A = BT.ambiance, cx = pt.cx, cy = pt.cy, r = Math.max(pt.rect[2], pt.rect[3]);
    if (k && k.def.etats && type === 'etat') return; // un objet à plusieurs images : bt-modules montre sa réaction puis le rendort, il ne se cache jamais
    if (k && (type === 'etat' || k.def.role === 'etat')) { montre(k.id, true); setTimeout(() => montre(k.id, false), 3600); return; }
    if (k && BT.vie && BT.vie.anim(type, k, pt)) return;
    if (k && PRESETS[type]) { joue(k.id, PRESETS[type]); return; }
    if (k && (type === 'rotation' || type === 'pivot')) { k.el.firstChild.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 900, easing: 'ease-in-out' }); return; }
    switch (type) {
      case 'scintillement': A.jaillir('etincelles', cx, cy, { couleur: '#fff1c0' }); break;
      case 'lueur': A.jaillir('onde', cx, cy, { couleur: '#ffd890', rayon: r }); break;
      case 'etincelles': case 'flamme': A.jaillir('etincelles', cx, cy, { couleur: '#ffb060' }); break;
      case 'bulles': A.jaillir('bulle', cx, cy, {}); break;
      case 'vapeur': A.jaillir('poussiere', cx, cy, { couleur: '#e8e4f0' }); break;
      case 'gouttes': A.jaillir('onde', cx, cy, { couleur: '#cfe4ff', rayon: r * 0.6 }); break;
      case 'voile': A.jaillir('onde', cx, cy, { couleur: '#ffffff', rayon: r * 2 }); break;
      default: A.jaillir('onde', cx, cy, { couleur: '#ffe6b0', rayon: r * 0.8 }); A.jaillir('etincelles', cx, cy, { couleur: '#fff1c0' }); // repli : une pulsation et un scintillement
    }
  }
  // l'état d'un objet à plusieurs images : endormi, éveillé, réaction
  V.etat = (id, nom, ms) => {
    const k = V.calques.find((q) => q.id === id); if (!k) return; ms = ms == null ? 600 : ms;
    const ims = k.el.querySelectorAll('img.etat'); if (!ims.length) return;
    const cible = k.el.querySelector('img.etat-' + nom); if (!cible) return;
    for (const im of ims) {
      const entre = im === cible, deja = im.style.opacity === (entre ? '1' : '0'); if (deja) continue;
      // les deux images ne se recouvrent pas toujours : l'ancienne se dissout dans un flou lumineux, la nouvelle s'en dégage
      im.style.transition = ms ? `opacity ${ms / 1000}s ease-in-out, filter ${ms / 1000}s ease-in-out` : 'none';
      im.style.filter = entre ? 'none' : (ms ? 'blur(6px) brightness(1.7)' : 'none'); im.style.opacity = entre ? 1 : 0;
      if (entre && ms) { im.animate([{ filter: 'blur(8px) brightness(1.8)', transform: 'scale(1.04)' }, { filter: 'none', transform: 'scale(1)' }], { duration: ms, easing: 'ease-out' }); }
    }
    if (ms >= 150) { const d = k.def; BT.ambiance.jaillir('onde', d.x + d.l / 2, d.y + d.h / 2, { couleur: nom === 'eveille' ? '#ffd890' : '#cfe4ff', rayon: Math.max(d.l, d.h) * 0.7 }); if (nom === 'eveille') BT.ambiance.jaillir('etincelles', d.x + d.l / 2, d.y + d.h * 0.4, { couleur: '#ffe6a0' }); }
  };
  /* le jouet : chaque pièce joue ses images-clés (transform et opacité, au compositeur), puis l'image au repos revient */
  V.jouerJouet = (id) => {
    const k = V.calques.find((q) => q.id === id), j = k && k.def.jouet; if (!j || k.joueJouet) return false;
    const boite = k.el.querySelector('.jouet'), etats = k.el.querySelectorAll('img.etat'), pieces = Array.from(boite.children);
    k.joueJouet = true; boite.style.visibility = 'visible'; for (const im of etats) im.style.visibility = 'hidden';
    j.pieces.forEach((q, i) => { if (q.cles) pieces[i].animate(q.cles, { duration: j.duree, easing: 'linear' }); });
    for (const s of j.sons || []) setTimeout(() => { if (V.calques.includes(k)) BT.son.jouer(s[1], { niveau: s[2], hauteur: s[3] }); }, s[0]);
    for (const b of j.nuages || []) setTimeout(() => { if (V.calques.includes(k)) BT.ambiance.jaillir('poussiere', k.def.x + b[1] * k.def.l, k.def.y + b[2] * k.def.h, { couleur: '#e8d6b4' }); }, b[0]);
    BT.horloge.demarrer();
    setTimeout(() => { boite.style.visibility = 'hidden'; for (const im of etats) im.style.visibility = ''; k.joueJouet = false; }, j.duree);
    return true;
  };
  function joue(id, preset) {
    const k = V.calques.find((q) => q.id === id); if (!k) return;
    const nom = preset || k.def.toucher || 'secousse', c = k.el.firstChild;
    c.classList.remove('joue-' + nom); void c.offsetWidth; c.classList.add('joue-' + nom);
    c.addEventListener('animationend', () => c.classList.remove('joue-' + nom), { once: true });
  }
  function montre(id, oui) { const k = V.calques.find((q) => q.id === id); if (!k) return; k.el.style.transition = 'opacity .5s'; k.el.style.opacity = oui ? (k.def.opacite == null ? 1 : k.def.opacite) : 0; }
  V.joue = joue; V.montre = montre; V.calqueSous = calqueSous; V.actifs = actifs;

  /* ---------- indices discrets : « révéler », halo lent d'un objet pas encore touché, retour de touche ---------- */
  const pulse = [];
  let vedette = null, vedetteT = 0;
  V.reveler = () => { V.revele = 3.4; document.body.classList.add('revele'); setTimeout(() => document.body.classList.remove('revele'), 3400); BT.son.jouer('tintement', { niveau: 0.25 }); BT.horloge.demarrer(); };
    function indices(c, t, dt) {
    const liste = actifs(), repos = (performance.now() - V.dernierGeste) / 1000;
    // un objet pas encore touché brille doucement de temps en temps, quand rien ne se passe
    if (repos > 7 && !V.occupe && !V.revele) {
      vedetteT -= dt;
      if (vedetteT <= 0 && V.drapeaux.has('carte-grenier') && !V.drapeaux.has('cle-etoile') && liste.some((p) => p.id === 'coffre')) { vedette = liste.find((p) => p.id === 'coffre'); vedette.depart = t; vedetteT = 3.5; }
      else if (vedetteT <= 0) { const nouveaux = liste.filter((p) => !V.ouverts.has(p.id) && !p.def.discret); const ch = nouveaux.length ? nouveaux : liste; vedette = ch.length ? ch[Math.floor(Math.random() * ch.length)] : null; vedetteT = 4.5; vedette && (vedette.depart = t); }
    } else if (repos <= 7) vedette = null;
    c.globalCompositeOperation = 'lighter';
    if (vedette && !V.occupe) {
      const k = (t - vedette.depart) / 3.2; if (k >= 0 && k <= 1) { const [dx, dy] = vedette.plan ? V.decalage(vedette.plan) : [0, 0]; const a = Math.sin(k * Math.PI); c.globalAlpha = a * 0.55; const r = Math.max(26, Math.min(vedette.rect[2], vedette.rect[3]) * 0.4); c.drawImage(BT.ambiance.lueur('#ffe0a0'), vedette.cx + dx - r * 1.6, vedette.cy + dy - r * 1.6, r * 3.2, r * 3.2); }
    }
    if (V.revele > 0) {
      V.revele -= dt; const f = Math.min(1, V.revele / 0.6, (3.4 - V.revele) / 0.25);
      for (const p of liste) {
        const [dx, dy] = p.plan ? V.decalage(p.plan) : [0, 0], r = Math.max(24 / V.cam.s * 1.2, Math.min(p.rect[2], p.rect[3]) * 0.5), k = ((t * 0.9 + p.cx * 0.002) % 1);
        c.globalAlpha = f * 0.8 * (1 - k); c.strokeStyle = '#ffe3a6'; c.lineWidth = 2.2 / V.cam.s; c.beginPath(); c.arc(p.cx + dx, p.cy + dy, r * (0.6 + k * 0.7), 0, 6.283); c.stroke();
        c.globalAlpha = f * 0.9; c.drawImage(BT.ambiance.lueur('#ffe3a6'), p.cx + dx - r * 0.7, p.cy + dy - r * 0.7, r * 1.4, r * 1.4);
      }
    }
    for (let i = pulse.length - 1; i >= 0; i--) { const q = pulse[i]; q.age += dt; const k = q.age / 0.55; if (k >= 1) { pulse.splice(i, 1); continue; } const [dx, dy] = q.plan ? V.decalage(q.plan) : [0, 0]; c.globalAlpha = (1 - k) * 0.8; c.strokeStyle = '#fff3d0'; c.lineWidth = 3 / V.cam.s; c.beginPath(); c.arc(q.x + dx, q.y + dy, q.r * (0.5 + k), 0, 6.283); c.stroke(); }
  }
})();
