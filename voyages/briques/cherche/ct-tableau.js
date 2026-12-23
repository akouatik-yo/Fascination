/* Cherche et trouve · ct-tableau.js : un tableau sous le doigt.
   Deux toiles : « toile » (l'image, redessinée seulement quand la vue bouge) et « calque » (marques, indice, trouvaille, loupe).
   CT.tableau_ (l'écran) : ouvrir(id, depuis?) · fermer() · retour() (bouton retour d'Android : vrai si pris) · redimensionner(). */
(function (g) {
  'use strict';
  const CT = (g.CT = g.CT || {});
  const G = CT.geo, M = CT.memoire, borne = CT.borne;
  const TAU = Math.PI * 2;
  const doux = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(Math.abs(2 - 2 * u), 3) / 2);
  const sortie = (u) => 1 - Math.pow(Math.max(0, 1 - u), 3);
  const el = (tag, cls, parent, texte) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  const toileVide = (l, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(l)); c.height = Math.max(1, Math.round(h)); return c; };

  let racine, toile, calque, ct1, ct2, bande, elRang, elEnigme, elAide, btIndice, bandeau, mot, fete, btLoupe;
  let W = 0, H = 0, DPR = 1;
  const cam = CT.camera();
  const E = { t: null, img: null, pret: false, i: -1, revue: -1, formes: [], trouvaille: null, ronds: [], confettis: [], zone: null, loupe: { on: false, x: 0, y: 0, r: 100 }, vise: null, pliee: false, feteDue: false, celebre: false, sur: 0, jeton: 0 };
  let calquePropre = false, dedans = { gauche: 84, droite: 100 };
  let rafId = 0, dernier = 0, saleImage = true, saleCalque = true, dernierPouls = 0, aRegler = true;
  const cacheImages = new Map(); // deux tableaux décodés au plus

  function charger(src) {
    if (cacheImages.has(src)) return cacheImages.get(src);
    const p = new Promise((ok, non) => {
      const im = new Image(), delai = setTimeout(() => non(new Error('image trop lente : ' + src.slice(0, 80))), 20000);
      // décodée hors du fil d'affichage avant d'être dessinée (ne pas passer par createImageBitmap : deux fois plus lent à redessiner, mesuré)
      im.onload = () => { const fin = () => { clearTimeout(delai); ok(im); }; if (im.decode) im.decode().then(fin, fin); else fin(); };
      im.onerror = () => { clearTimeout(delai); non(new Error('image absente')); };
      // dans le fichier unique, l'image attend dans un bloc de texte
      im.src = src.startsWith('bloc:') ? 'data:image/webp;base64,' + document.getElementById(src.slice(5)).textContent : src;
    });
    cacheImages.set(src, p); p.catch(() => cacheImages.delete(src));
    while (cacheImages.size > 3) cacheImages.delete(cacheImages.keys().next().value);
    return p;
  }

  /* ───────────── mise en place ───────────── */
  function construire() {
    racine = document.getElementById('tableau');
    toile = el('canvas', 'toile', racine); calque = el('canvas', 'toile calque', racine);
    ct1 = toile.getContext('2d'); ct2 = calque.getContext('2d');
    CT.poussieres(racine, 12);
    const rond = (id, nom, svg) => { const b = el('button', 'rond', racine); b.id = id; b.type = 'button'; b.setAttribute('aria-label', nom); b.innerHTML = svg; return b; };
    rond('b-livre', 'Retour au livre', CT.ICONES.livre).addEventListener('click', () => CT.ecran.fermer());
    btLoupe = rond('b-loupe', 'La loupe', CT.ICONES.loupe);
    btLoupe.addEventListener('click', () => { const L = E.loupe; L.on = !L.on; btLoupe.classList.toggle('actif', L.on); if (L.on) { const a = cam.cadre; L.x = a.x + a.l / 2; L.y = a.y + a.h / 2; } CT.son.jouer('ct-tic'); redessiner(false); });
    const bSon = rond('b-son', 'Le son', CT.ICONES.son);
    const peindreSon = () => { bSon.innerHTML = CT.son.muet ? CT.ICONES.muet : CT.ICONES.son; bSon.setAttribute('aria-pressed', String(!CT.son.muet)); };
    bSon.addEventListener('click', () => { M.d.muet = !M.d.muet; M.ecrire(); CT.son.couper(M.d.muet); peindreSon(); CT.son.jouer('ct-tic'); });
    peindreSon();

    bandeau = el('div', 'bandeau', racine);
    bande = el('div', 'bande', racine);
    const bPrec = el('button', 'fleche', bande); bPrec.type = 'button'; bPrec.setAttribute('aria-label', 'Devinette précédente'); bPrec.innerHTML = CT.ICONES.gauche; bPrec.addEventListener('click', () => changer(-1));
    const texte = el('div', 'texte', bande);
    elRang = el('button', 'rang', texte); elRang.type = 'button'; elRang.addEventListener('click', () => plier(!E.pliee));
    elEnigme = el('p', 'enigme', texte); elEnigme.setAttribute('aria-live', 'polite');
    elAide = el('p', 'aide', texte);
    const bSuiv = el('button', 'fleche', bande); bSuiv.type = 'button'; bSuiv.setAttribute('aria-label', 'Devinette suivante'); bSuiv.innerHTML = CT.ICONES.droite; bSuiv.addEventListener('click', () => changer(1));
    btIndice = el('button', 'indice', bande); btIndice.type = 'button'; btIndice.addEventListener('click', indice);
    mot = el('div', 'mot', racine); mot.setAttribute('role', 'status');
    fete = el('div', 'fete', racine); fete.hidden = true;
    brancher();
  }

  /* la place de chacun : boutons à gauche, bandeau des trouvailles à droite, bande de papier en bas */
  function disposer() {
    W = g.innerWidth; H = g.innerHeight; DPR = Math.min(g.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (W * H))); // 3,2 millions de points au plus : assez fin, et léger à repeindre
    for (const c of [toile, calque]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); c.style.width = W + 'px'; c.style.height = H + 'px'; }
    calquePropre = false;
    if (!E.t) return;
    const n = E.t.devinettes.length, petit = H < 560, pas = petit ? 46 : 58;
    const colonnes = Math.ceil(n / Math.max(1, Math.floor((H - 28) / pas)));
    dedans = { gauche: 84, droite: 24 + colonnes * pas + 8 };
    bandeau.style.gridTemplateColumns = 'repeat(' + colonnes + ',' + pas + 'px)';
    bandeau.style.setProperty('--pas', pas + 'px');
    const largeur = Math.min(900, W - dedans.gauche - dedans.droite);
    bande.style.left = Math.round(dedans.gauche + (W - dedans.gauche - dedans.droite - largeur) / 2) + 'px';
    bande.style.width = largeur + 'px';
    mot.style.left = (dedans.gauche + (W - dedans.gauche - dedans.droite) / 2) + 'px';
    E.loupe.r = petit ? 70 : 112;
    cadrer();
  }
  function cadrer() {
    const hb = E.pliee ? 0 : bande.offsetHeight + 14;
    cam.regler({ x: dedans.gauche, y: 10, l: Math.max(100, W - dedans.gauche - dedans.droite), h: Math.max(100, H - 20 - hb) });
    redessiner(true);
  }
  function plier(oui) { E.pliee = oui; bande.classList.toggle('pliee', oui); cadrer(); }

  /* ───────────── ouvrir et fermer ───────────── */
  async function ouvrir(id, depuis) {
    const t = CT.tableau(id); if (!t) return false;
    const jeton = ++E.jeton;
    Object.assign(E, { t, img: null, pret: false, revue: -1, trouvaille: null, ronds: [], confettis: [], zone: null, pliee: false, feteDue: false, celebre: false, sur: 0, vise: null });
    E.formes = t.devinettes.map((d) => CT.formeImage(d, t.l, t.h));
    let i = M.d.courant[id] | 0; if (i >= t.devinettes.length) i = 0;
    E.i = M.suivante(t, i, 1);
    E.loupe.on = false; btLoupe.classList.remove('actif'); bande.classList.remove('pliee'); fete.hidden = true; mot.className = 'mot';
    M.d.dernier = id; M.ecrire();
    racine.hidden = false; racine.setAttribute('aria-label', t.nom);
    remplirBandeau(); afficherDevinette(); disposer();
    cam.image(t.l, t.h, t.o);
    const v = M.d.vues[id];
    const but = v ? { x: v[0] * t.l, y: v[1] * t.h, s: borne(v[2] * cam.smin, cam.smin, cam.smax) } : { x: t.l / 2, y: t.h / 2, s: cam.smin };
    if (depuis && depuis.width > 0) { // le tableau sort de sa vignette
      const s = depuis.width / t.l, a = cam.cadre;
      cam.poser(t.l / 2 - (depuis.left + depuis.width / 2 - a.x - a.l / 2) / s, t.h / 2 - (depuis.top + depuis.height / 2 - a.y - a.h / 2) / s, s);
      cam.aller(but.x, but.y, but.s, 0.6);
    } else cam.poser(but.x, but.y, but.s);
    requestAnimationFrame(() => racine.classList.add('ouvert'));
    // le livre caché dessous ne coûte plus rien
    setTimeout(() => { if (jeton === E.jeton && E.t) document.getElementById('livre').style.visibility = 'hidden'; }, 400);
    majZone(false); redessiner(true);
    g.VOYAGES_PREPARE = { scene: 'tableau', fait: 0, total: 1 };
    charger(t.vig).then((im) => { if (jeton === E.jeton && !E.img) { E.img = im; redessiner(true); } }, () => {});
    try {
      const im = await charger(t.img);
      // la grande image prend la place de la vignette une fois le vol fini : sa première mise en mémoire graphique ne se voit pas
      for (let k = 0; k < 30 && cam.vol && jeton === E.jeton; k++) await new Promise((r) => setTimeout(r, 50));
      if (jeton !== E.jeton) return true;
      E.img = im; E.pret = true; remplirBandeau(); redessiner(true);
    } catch (e) { console.warn(e.message); if (jeton === E.jeton) dire('L’image n’a pas voulu venir. Reviens au livre et rouvre-la.', 6000); }
    if (jeton === E.jeton) g.VOYAGES_PREPARE = null;
    return true;
  }
  function garderVue() {
    if (!E.t || cam.vol) return;
    M.d.vues[E.t.id] = [cam.x / E.t.l, cam.y / E.t.h, borne(cam.s / cam.smin, 1, 20)];
    M.ecrire();
  }
  function fermer() {
    if (!E.t) return;
    garderVue(); finirTrouvaille(); E.vise = null;
    const id = E.t.id; E.jeton++; E.t = null; E.img = null; g.VOYAGES_PREPARE = null;
    racine.classList.remove('ouvert'); racine.hidden = true; document.getElementById('livre').style.visibility = '';
    cancelAnimationFrame(rafId); rafId = 0; dernier = 0;
    if (CT.livre) CT.livre.revenir(id);
  }

  /* ───────────── la bande de papier et le bandeau ───────────── */
  const NIVEAUX = ['Indice', 'Plus chaud', 'Encore', 'Montre-moi', 'Là !'];
  function courante() { return E.revue >= 0 ? E.revue : E.i; }
  function afficherDevinette() {
    const t = E.t, i = courante(), n = t.devinettes.length, faits = M.compte(t);
    elAide.textContent = '';
    bande.classList.toggle('trouvee', E.revue >= 0);
    bande.classList.toggle('complet', i < 0);
    if (i < 0) {
      elRang.textContent = t.nom + ' · tout trouvé'; elEnigme.textContent = 'Plus rien ne se cache ici. Enfin, rien qu’on t’ait demandé.';
      btIndice.textContent = 'Rejouer'; return;
    }
    const d = t.devinettes[i];
    elRang.textContent = E.revue >= 0 ? t.nom + ' · trouvé' : t.nom + ' · ' + faits + ' sur ' + n;
    elEnigme.textContent = d.texte;
    if (E.revue >= 0) btIndice.textContent = 'Revoir';
    else { const k = M.niveau(t.id, d.cle); btIndice.textContent = NIVEAUX[k]; if (k >= 1 && d.indice) elAide.textContent = d.indice; }
    btIndice.dataset.niveau = E.revue >= 0 ? 0 : M.niveau(t.id, d.cle);
    for (const [j, b] of [...bandeau.children].entries()) b.classList.toggle('vise', j === i);
  }
  function changer(sens) {
    const t = E.t; if (!t || E.celebre) return;
    E.revue = -1;
    const j = M.suivante(t, (E.i < 0 ? 0 : E.i) + sens, sens);
    if (j !== E.i) { E.i = j; M.d.courant[t.id] = Math.max(0, j); M.ecrire(); elEnigme.classList.remove('entre'); void elEnigme.offsetWidth; elEnigme.classList.add('entre'); CT.son.jouer('ct-tic'); }
    afficherDevinette(); majZone(false); cadrer();
  }
  function remplirBandeau() {
    const t = E.t; bandeau.textContent = '';
    t.devinettes.forEach((d, j) => {
      const b = el('button', 'case', bandeau); b.type = 'button';
      const ok = M.trouve(t.id, d.cle);
      b.setAttribute('aria-label', (ok ? 'Trouvé : ' : 'À chercher : ') + 'devinette ' + (j + 1));
      if (ok) { b.classList.add('pleine'); if (E.pret) b.appendChild(portrait(j)); } else b.textContent = String(j + 1);
      b.addEventListener('click', () => choisir(j));
    });
    if (E.t) for (const [j, b] of [...bandeau.children].entries()) b.classList.toggle('vise', j === courante());
  }
  function choisir(j) {
    const t = E.t, ok = M.trouve(t.id, t.devinettes[j].cle);
    if (E.celebre) return;
    fete.hidden = true; CT.son.jouer('ct-tic');
    if (!ok) { E.revue = -1; E.i = j; M.d.courant[t.id] = j; M.ecrire(); afficherDevinette(); majZone(false); cadrer(); return; }
    E.revue = j; E.zone = null; if (E.pliee) plier(false); afficherDevinette(); cadrer(); montrer(j);
  }
  function montrer(j) { // la vue va jusqu'à l'objet
    const b = G.boite(E.formes[j]);
    const s = borne(Math.min(cam.cadre.l / (b.l * 4), cam.cadre.h / (b.h * 3)), cam.smin, Math.max(cam.smin, cam.smax * 0.7));
    cam.aller(b.cx, b.cy, s, 0.6); redessiner(true);
  }
  function dire(texte, ms) {
    mot.textContent = texte; mot.className = 'mot visible';
    clearTimeout(dire.t); dire.t = setTimeout(() => { mot.className = 'mot'; }, ms || 2600);
  }

  /* ───────────── l'indice : la zone qui se réchauffe ───────────── */
  function graine(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  function majZone(neuve) {
    const t = E.t; E.zone = null; if (!t || E.i < 0 || E.revue >= 0) { saleCalque = true; return; }
    const d = t.devinettes[E.i], k = M.niveau(t.id, d.cle);
    if (k < 2) { redessiner(false); return; }
    const f = E.formes[E.i], b = G.boite(f), [cx, cy] = G.centre(f), h = graine(d.cle);
    const r = k === 2 ? Math.max(0.19 * t.l, Math.max(b.l, b.h) * 1.3) : k === 3 ? Math.max(0.095 * t.l, Math.max(b.l, b.h) * 0.95) : Math.max(b.l, b.h) * 0.62 + 0.012 * t.l;
    // l'objet n'est jamais au milieu de la zone : il faut encore chercher
    const a = ((h % 1000) / 1000) * TAU, e = k >= 4 ? 0 : r * (0.25 + ((h >>> 10) % 100) / 300);
    E.zone = { x: borne(cx + Math.cos(a) * e, r * 0.3, t.l - r * 0.3), y: borne(cy + Math.sin(a) * e, r * 0.3, t.h - r * 0.3), r, k, age: neuve ? 0 : 9 };
    if (neuve) {
      const Z = E.zone, [sx, sy] = cam.ecran(Z.x, Z.y), R = Z.r * cam.s, a2 = cam.cadre;
      const vue = sx - R * 0.6 > a2.x && sx + R * 0.6 < a2.x + a2.l && sy - R * 0.6 > a2.y && sy + R * 0.6 < a2.y + a2.h;
      if (!vue || R < 34) cam.aller(Z.x, Z.y, borne(Math.min(a2.l, a2.h) / (Z.r * (k >= 4 ? 7 : 3)), cam.smin, cam.smax), 0.8);
    }
    redessiner(true);
  }
  function indice() {
    const t = E.t; if (!t || E.celebre) return;
    CT.son.eveiller();
    if (E.i < 0 && E.revue < 0) { // recommencer efface tout : on le demande deux fois
      if (performance.now() - E.sur < 3500) recommencer(); else { E.sur = performance.now(); btIndice.textContent = 'Sûr ? Encore'; dire('Touche encore pour tout recacher.', 3000); }
      return;
    }
    if (E.revue >= 0) { const j = E.revue; lancerTrouvaille(j, false); return; }
    const d = t.devinettes[E.i];
    if (M.niveau(t.id, d.cle) >= 4) { E.zone ? majZone(true) : majZone(false); return; }
    M.monter(t.id, d.cle);
    if (E.pliee) plier(false);
    CT.son.jouer('ct-indice', { vitesse: 1 + (M.niveau(t.id, d.cle) - 1) * 0.12 });
    afficherDevinette(); cadrer(); majZone(true);
  }
  function recommencer() {
    const t = E.t; M.recommencer(t.id); M.d.dernier = t.id; M.ecrire();
    E.i = 0; E.revue = -1; E.zone = null; fete.hidden = true;
    remplirBandeau(); afficherDevinette(); cam.aller(t.l / 2, t.h / 2, cam.smin, 0.5); cadrer();
  }

  /* ───────────── le toucher qui cherche ───────────── */
  function essayer(sx, sy, ix, iy, grossi) {
    const t = E.t; if (!t || !E.pret || !fete.hidden || E.celebre) return false;
    const ech = cam.s * (grossi || 1), marge = G.tolerance(cam.s / cam.smin) / ech; // à travers une loupe, l'écran voit plus gros
    if (ix < -marge || iy < -marge || ix > t.l + marge || iy > t.h + marge) return false;
    if (E.i >= 0 && E.revue < 0 && G.touche(E.formes, E.i, ix, iy, ech, cam.s / cam.smin)) { trouver(E.i); return true; }
    // un objet déjà trouvé : on le revoit
    for (let j = 0; j < t.devinettes.length; j++) if (M.trouve(t.id, t.devinettes[j].cle) && G.dedans(E.formes[j], ix, iy)) { E.revue = j; E.zone = null; afficherDevinette(); cadrer(); lancerTrouvaille(j, false); return true; }
    if (E.i < 0) return false;
    if (E.revue >= 0) { E.revue = -1; afficherDevinette(); majZone(false); cadrer(); return false; }
    let autre = false;
    for (let j = 0; j < t.devinettes.length; j++) if (j !== E.i && !M.trouve(t.id, t.devinettes[j].cle) && G.dedans(E.formes[j], ix, iy)) autre = true;
    const d = t.devinettes[E.i], [cx, cy] = G.centre(E.formes[E.i]);
    let teinte = '255,246,220', libelle = '';
    if (autre) { libelle = 'Bien vu… mais c’est la réponse d’une autre phrase.'; teinte = '150,210,170'; }
    else if (M.niveau(t.id, d.cle) >= 1) {
      const r = Math.hypot(ix - cx, iy - cy) / t.l;
      [libelle, teinte] = r < 0.05 ? ['Brûlant !', '255,96,40'] : r < 0.12 ? ['Chaud.', '255,158,56'] : r < 0.26 ? ['Tiède.', '240,205,110'] : ['Froid.', '130,185,255'];
    }
    E.ronds.push({ x: ix, y: iy, age: 0, teinte });
    if (libelle) dire(libelle, autre ? 2800 : 1400);
    CT.son.jouer('ct-rate', { gain: 0.7 });
    redessiner(false);
    return false;
  }
  function trouver(j) {
    const t = E.t;
    finirTrouvaille();
    M.noter(t.id, t.devinettes[j].cle);
    E.zone = null; E.celebre = true;
    lancerTrouvaille(j, true);
    const suivant = M.suivante(t, j, 1);
    elAide.textContent = ''; bande.classList.add('gagne'); btIndice.textContent = 'Bravo';
    elRang.textContent = t.nom + ' · ' + M.compte(t) + ' sur ' + t.devinettes.length;
    const jeton = E.jeton;
    setTimeout(() => {
      if (jeton !== E.jeton) return;
      bande.classList.remove('gagne'); E.celebre = false;
      E.i = suivant; if (suivant >= 0) { M.d.courant[t.id] = suivant; M.ecrire(); }
      E.revue = -1; elEnigme.classList.remove('entre'); void elEnigme.offsetWidth; elEnigme.classList.add('entre');
      afficherDevinette(); majZone(false); cadrer();
    }, 1500);
    if (suivant < 0) E.feteDue = true;
    E.i = -1; // on ne peut pas trouver deux fois pendant la célébration
  }

  /* l'objet découpé : un autocollant à liseré blanc, fabriqué une fois */
  function autocollant(j) {
    const t = E.t, f = E.formes[j], b = G.boite(f), m = Math.max(b.l, b.h);
    const bord = m * 0.045 + 2, q = borne(300 / (m + 4 * bord), 0.4, 5);
    const c = toileVide((b.l + 4 * bord) * q, (b.h + 4 * bord) * q), x = c.getContext('2d');
    const chemin = () => { x.beginPath(); f.forEach(([px, py], k) => { const u = (px - b.x0 + 2 * bord) * q, v = (py - b.y0 + 2 * bord) * q; if (k) x.lineTo(u, v); else x.moveTo(u, v); }); x.closePath(); };
    chemin(); x.lineJoin = 'round'; x.lineCap = 'round'; x.strokeStyle = '#fdf7e8'; x.fillStyle = '#fdf7e8'; x.lineWidth = bord * 2 * q; x.stroke(); x.fill();
    x.save(); chemin(); x.clip();
    x.drawImage(E.img, 0, 0, E.img.naturalWidth, E.img.naturalHeight, (2 * bord - b.x0) * q, (2 * bord - b.y0) * q, t.l * q, t.h * q);
    x.restore();
    // l'ombre portée est cuite une fois dans l'image : la flouter à chaque image coûterait trop cher
    const om = 26, o = toileVide(c.width + 2 * om, c.height + 2 * om), y = o.getContext('2d');
    y.shadowColor = 'rgba(10,4,0,.6)'; y.shadowBlur = 18; y.shadowOffsetY = 9; y.drawImage(c, om, om);
    return { c: o, b, bord, q };
  }
  function portrait(j) {
    const a = autocollant(j), c = toileVide(104, 104), x = c.getContext('2d'), k = Math.min(100 / a.c.width, 100 / a.c.height);
    x.drawImage(a.c, 52 - (a.c.width * k) / 2, 52 - (a.c.height * k) / 2, a.c.width * k, a.c.height * k);
    return c;
  }
  function lancerTrouvaille(j, neuve) {
    finirTrouvaille(); if (!E.pret) return;
    const d = E.t.devinettes[j];
    E.trouvaille = { j, neuve, geste: d.geste, age: 0, a: autocollant(j), pose: false };
    CT.son.trouvaille(d.geste, j);
    if (neuve) {
      const [cx, cy] = G.centre(E.formes[j]);
      for (let k = 0; k < 18; k++) { const an = (k / 18) * TAU + Math.random() * 0.3, v = 90 + Math.random() * 150; E.confettis.push({ x: cx, y: cy, dx: 0, dy: 0, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 110, r: Math.random() * TAU, w: (Math.random() - 0.5) * 12, c: CONFETTI[k % CONFETTI.length], age: 0 }); }
    }
    redessiner(false);
  }
  function finirTrouvaille() {
    const T = E.trouvaille; if (!T || !E.t) { E.trouvaille = null; return; }
    E.trouvaille = null;
    if (T.neuve) { remplirBandeau(); const b = bandeau.children[T.j]; if (b) b.classList.add('arrive'); CT.son.jouer('ct-pose', { gain: 0.8 }); }
    if (E.feteDue) { E.feteDue = false; setTimeout(feter, 500); }
    saleCalque = true;
  }
  function feter() {
    const t = E.t; if (!t || !M.fini(t)) return;
    fete.textContent = ''; const c = el('div', 'carte', fete);
    el('div', 'sceau', c).innerHTML = '<span>tout<br>trouvé</span>';
    el('h2', null, c, t.nom);
    el('p', null, c, t.devinettes.length + ' saynètes démasquées. Elles ne t’en veulent pas trop.');
    const l = el('div', 'choix', c);
    const b1 = el('button', 'plein', l, 'Retour au livre'); b1.type = 'button'; b1.addEventListener('click', fermer);
    const b2 = el('button', null, l, 'Admirer encore'); b2.type = 'button'; b2.addEventListener('click', () => { fete.hidden = true; });
    fete.hidden = false; CT.son.jouer('ct-fin');
    for (let k = 0; k < 70; k++) E.confettis.push({ x: null, sx: Math.random() * W, sy: -20 - Math.random() * H * 0.5, dx: 0, dy: 0, vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 90, r: Math.random() * TAU, w: (Math.random() - 0.5) * 8, c: CONFETTI[k % CONFETTI.length], age: 0, long: true });
    cam.aller(t.l / 2, t.h / 2, cam.smin, 0.8); redessiner(true);
  }
  const CONFETTI = ['#e8b04a', '#c7503f', '#f3e6c4', '#5f9d8a', '#8a5a9e'];

  /* la danse de l'objet trouvé : u de 0 à 1 → déplacement, rotation, étirement */
  function danse(geste, u, l, h) {
    const P = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 }, fin = 1 - u;
    if (geste === 'saute') { const p = Math.abs(Math.sin(u * Math.PI * 3)); P.dy = -p * Math.max(34, h * 0.45) * (1 - u * 0.65); const ecrase = Math.max(0, 1 - p * 4) * 0.22 * fin; P.sx = 1 + ecrase; P.sy = 1 - ecrase; }
    else if (geste === 'tourne') { P.rot = doux(Math.min(1, u * 1.15)) * TAU; const k = 1 + Math.sin(u * Math.PI) * 0.18; P.sx = P.sy = k; }
    else if (geste === 'tremble') { P.dx = Math.sin(u * 58) * Math.max(7, l * 0.08) * fin; P.rot = Math.sin(u * 45) * 0.16 * fin; }
    else if (geste === 'cligne') { const c = (m) => Math.max(0, 1 - Math.abs(u - m) / 0.09); P.sy = 1 - 0.86 * Math.max(c(0.28), c(0.55)); P.sx = 1 + 0.1 * Math.max(c(0.28), c(0.55)); }
    else { const p = Math.sin(u * Math.PI * 2) ** 2; P.sx = P.sy = 1 + 0.28 * p; P.dy = -p * 8; }
    return P;
  }

  /* ───────────── dessin ───────────── */
  function redessiner(image) { if (image) saleImage = true; saleCalque = true; if (!rafId && E.t) rafId = requestAnimationFrame(boucle); }
  function dessinerImage() {
    const t = E.t, c = ct1;
    c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    const [x0, y0] = cam.ecran(0, 0), l = t.l * cam.s, h = t.h * cam.s;
    // le montage de l'image : ombre et marge de papier
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x0 - 2, y0 + 3, l + 16, h + 14); c.fillRect(x0 - 8, y0 - 2, l + 16, h + 14);
    c.fillStyle = '#eadcb8'; c.fillRect(x0 - 7, y0 - 7, l + 14, h + 14);
    c.fillStyle = '#2a1c14'; c.fillRect(x0, y0, l, h);
    if (!E.img) return;
    // seulement la partie visible
    const ax = Math.max(0, -x0), ay = Math.max(0, -y0), bx = Math.min(l, W - x0), by = Math.min(h, H - y0);
    if (bx <= ax || by <= ay) return;
    const kx = E.img.naturalWidth / l, ky = E.img.naturalHeight / h;
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'medium';
    c.drawImage(E.img, ax * kx, ay * ky, (bx - ax) * kx, (by - ay) * ky, x0 + ax, y0 + ay, bx - ax, by - ay);
  }
  const contour = (c, f) => { c.beginPath(); f.forEach(([x, y], k) => { const [u, v] = cam.ecran(x, y); if (k) c.lineTo(u, v); else c.moveTo(u, v); }); c.closePath(); };
  function dessinerCalque() {
    const t = E.t, c = ct2;
    const rien = !E.zone && !E.trouvaille && !E.ronds.length && !E.confettis.length && !E.loupe.on && !E.vise && !M.compte(t);
    if (rien && calquePropre) return;
    calquePropre = rien;
    c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    // déjà trouvés : entourés au crayon clair
    if (E.pret) {
      c.lineJoin = 'round';
      t.devinettes.forEach((d, j) => {
        if (!M.trouve(t.id, d.cle) || (E.trouvaille && E.trouvaille.j === j)) return;
        contour(c, E.formes[j]);
        const vise = E.revue === j;
        c.lineWidth = vise ? 5 : 3.5; c.strokeStyle = 'rgba(40,20,8,.45)'; c.stroke();
        c.lineWidth = vise ? 2.6 : 1.6; c.strokeStyle = vise ? '#ffd36b' : 'rgba(255,240,205,.9)'; c.stroke();
      });
    }
    // la zone qui se réchauffe
    const Z = E.zone;
    if (Z) {
      const u = sortie(Math.min(1, Z.age / 1.3)), [x, y] = cam.ecran(Z.x, Z.y), r = Z.r * cam.s * (1 + (1 - u) * 1.6);
      const pouls = 0.5 + 0.5 * Math.sin(Z.age * 2.6);
      const R = Math.round(110 + 145 * u), V = Math.round(170 - 30 * u), B = Math.round(255 - 195 * u);
      c.save(); c.beginPath(); c.rect(0, 0, W, H); c.arc(x, y, r * 1.18, 0, TAU, true); c.fillStyle = 'rgba(18,8,4,' + 0.34 * u + ')'; c.fill(); c.restore();
      const gr = c.createRadialGradient(x, y, r * 0.55, x, y, r * 1.28);
      gr.addColorStop(0, 'rgba(' + R + ',' + V + ',' + B + ',0)'); gr.addColorStop(0.68, 'rgba(' + R + ',' + V + ',' + B + ',' + (0.34 + 0.2 * pouls) + ')'); gr.addColorStop(1, 'rgba(' + R + ',' + V + ',' + B + ',0)');
      c.fillStyle = gr; c.beginPath(); c.arc(x, y, r * 1.28, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,226,160,' + (0.5 + 0.35 * pouls) + ')'; c.lineWidth = 2; c.setLineDash([9, 8]); c.lineDashOffset = -Z.age * 14; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.setLineDash([]);
    }
    // les ronds d'un toucher à côté
    for (const o of E.ronds) {
      const [x, y] = cam.ecran(o.x, o.y), u = o.age / 0.8;
      for (const d of [0, 0.22]) { const v = u - d; if (v <= 0 || v >= 1) continue; c.strokeStyle = 'rgba(' + o.teinte + ',' + (1 - v) + ')'; c.lineWidth = 3.5 * (1 - v) + 1; c.beginPath(); c.arc(x, y, 8 + 34 * sortie(v), 0, TAU); c.stroke(); }
    }
    dessinerTrouvaille(c);
    for (const p of E.confettis) {
      let x, y; if (p.x == null) { x = p.sx + p.dx; y = p.sy + p.dy; } else { const q = cam.ecran(p.x, p.y); x = q[0] + p.dx; y = q[1] + p.dy; }
      c.save(); c.globalAlpha = p.long ? 1 : borne((1.1 - p.age) * 2.5, 0, 1); c.translate(x, y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-5, -3, 10, 6 * Math.abs(Math.cos(p.r * 2)) + 1); c.restore();
    }
    if (E.vise) { const v = E.vise; dessinerLoupe(c, placeVisee(v.x, v.y), ...cam.point(v.x, v.y), true); }
    else if (E.loupe.on) dessinerLoupe(c, E.loupe, ...cam.point(E.loupe.x, E.loupe.y), false);
  }
  function dessinerTrouvaille(c) {
    const T = E.trouvaille; if (!T) return;
    const { a, j } = T, f = E.formes[j], b = a.b;
    const [sx, sy] = cam.ecran(b.cx, b.cy);
    const dim = Math.max(b.l, b.h) * cam.s;
    const gros = borne(Math.min(W, H) * 0.3 / dim, 1.2, 5);
    let k = 1, x = sx, y = sy, P = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 };
    // l'emplacement laissé dans l'image
    const voile = T.age < 1.4 ? Math.min(1, T.age / 0.2) : Math.max(0, 1 - (T.age - 1.4) / 0.5);
    contour(c, f); c.fillStyle = 'rgba(24,12,6,' + 0.55 * voile + ')'; c.fill();
    if (T.age < 0.25) k = 1 + (gros - 1) * sortie(T.age / 0.25);
    else if (T.age < 1.45) { k = gros; P = danse(T.geste, (T.age - 0.25) / 1.2, dim * gros, Math.min(90, b.h * cam.s * gros)); }
    else {
      const u = doux(Math.min(1, (T.age - 1.45) / 0.55));
      if (T.neuve) { // vers sa case du bandeau
        const cible = bandeau.children[j] ? bandeau.children[j].getBoundingClientRect() : { left: W - 60, top: 40, width: 40, height: 40 };
        const tx = cible.left + cible.width / 2, ty = cible.top + cible.height / 2, mx = (sx + tx) / 2, my = Math.min(sy, ty) - 110;
        x = (1 - u) * (1 - u) * sx + 2 * u * (1 - u) * mx + u * u * tx; y = (1 - u) * (1 - u) * sy + 2 * u * (1 - u) * my + u * u * ty;
        k = gros + (Math.min(cible.width, cible.height) / dim - gros) * u;
      } else k = gros + (1 - gros) * u;
    }
    const l = (a.c.width / a.q) * cam.s * k, h = (a.c.height / a.q) * cam.s * k;
    // qu'on le voie en entier, même près d'un bord
    if (T.age < 1.45) { x = borne(x, l / 2 + 8, W - l / 2 - 8); y = borne(y, h / 2 + 40, H - h / 2 - 8); const u = Math.min(1, T.age / 0.25); x = sx + (x - sx) * u; y = sy + (y - sy) * u; }
    c.save();
    c.translate(x + P.dx, y + P.dy);
    c.translate(0, h / 2); c.scale(P.sx, P.sy); c.translate(0, -h / 2); c.rotate(P.rot);
    c.drawImage(a.c, -l / 2, -h / 2, l, h);
    c.restore();
    // étoiles de l'œil qui cligne, souffle
    if (T.age > 0.25 && T.age < 1.5 && (T.geste === 'cligne' || T.geste === 'souffle')) {
      const u = (T.age - 0.25) / 1.25;
      for (let n = 0; n < 7; n++) {
        const an = (n / 7) * TAU + 0.5, d = Math.max(l, h) * (0.5 + 0.35 * sortie(u)), px = x + Math.cos(an) * d, py = y + Math.sin(an) * d, o = Math.max(0, Math.sin(Math.PI * Math.min(1, u * 1.4 - n * 0.05)));
        if (T.geste === 'cligne') { const r = 9 * o; c.fillStyle = 'rgba(255,236,170,' + o + ')'; c.beginPath(); for (let q = 0; q < 8; q++) { const aa = (q / 8) * TAU, rr = q % 2 ? r * 0.3 : r; c.lineTo(px + Math.cos(aa) * rr, py + Math.sin(aa) * rr); } c.fill(); }
        else { c.fillStyle = 'rgba(240,246,255,' + 0.55 * o * (1 - u) + ')'; c.beginPath(); c.arc(px, py, 6 + 16 * u, 0, TAU); c.fill(); }
      }
    }
  }
  // la loupe grossit 2,4 fois, mais jamais au point de ne montrer que de la bouillie
  const grossissement = () => borne((cam.smax * 1.25) / cam.s, 1.5, 2.4);
  /* où poser la loupe du doigt maintenu : au-dessus, sinon à côté, jamais sous le doigt */
  function placeVisee(x, y) {
    const r = E.loupe.r * 0.86, d = r + 44;
    if (y - d - r >= 4) return { x: borne(x, r + 6, W - r - 6), y: y - d, r };
    return { x: x > W / 2 ? x - d : x + d, y: borne(y, r + 6, H - r - 6), r };
  }
  function dessinerLoupe(c, L, ix, iy, visee) {
    const t = E.t, G2 = grossissement();
    c.save();
    // le manche (la loupe du doigt maintenu n'en a pas)
    if (!visee) { c.lineCap = 'round'; c.strokeStyle = '#3a2112'; c.lineWidth = L.r * 0.24; c.beginPath(); c.moveTo(L.x + L.r * 0.74, L.y + L.r * 0.74); c.lineTo(L.x + L.r * 1.36, L.y + L.r * 1.36); c.stroke();
    c.strokeStyle = '#8a5a2c'; c.lineWidth = L.r * 0.11; c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,.2)'; for (const d of [14, 9]) { c.beginPath(); c.arc(L.x, L.y + 8, L.r + d, 0, TAU); c.fill(); }
    c.beginPath(); c.arc(L.x, L.y, L.r, 0, TAU); c.fillStyle = '#2a1c14'; c.fill(); c.save(); c.clip();
    if (E.img) {
      const s = cam.s * G2, x0 = L.x - ix * s, y0 = L.y - iy * s, kx = E.img.naturalWidth / (t.l * s), ky = E.img.naturalHeight / (t.h * s);
      const ax = Math.max(0, L.x - L.r - x0), ay = Math.max(0, L.y - L.r - y0), bx = Math.min(t.l * s, L.x + L.r - x0), by = Math.min(t.h * s, L.y + L.r - y0);
      if (bx > ax && by > ay) c.drawImage(E.img, ax * kx, ay * ky, (bx - ax) * kx, (by - ay) * ky, x0 + ax, y0 + ay, bx - ax, by - ay);
    }
    const refl = c.createLinearGradient(L.x - L.r, L.y - L.r, L.x + L.r * 0.4, L.y + L.r * 0.4); refl.addColorStop(0, 'rgba(255,255,255,.22)'); refl.addColorStop(0.42, 'rgba(255,255,255,0)'); c.fillStyle = refl; c.fillRect(L.x - L.r, L.y - L.r, 2 * L.r, 2 * L.r);
    c.restore();
    c.beginPath(); c.arc(L.x, L.y, L.r, 0, TAU);
    c.lineWidth = 11; c.strokeStyle = '#6b4518'; c.stroke(); c.lineWidth = 6; c.strokeStyle = '#d8a84e'; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = '#fbe4a6'; c.stroke();
    if (visee) { // la mire
      for (const [w, coul] of [[4, 'rgba(30,12,4,.7)'], [1.6, '#fff3cf']]) { c.lineWidth = w; c.strokeStyle = coul; c.beginPath(); c.arc(L.x, L.y, 9, 0, TAU); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(L.x + a * 9, L.y + b * 9); c.lineTo(L.x + a * 17, L.y + b * 17); } c.stroke(); }
    }
    c.restore();
  }

  function boucle(ts) {
    rafId = 0; if (!E.t) return;
    const dt = dernier ? Math.min(0.25, (ts - dernier) / 1000) : 1 / 60; dernier = ts;
    if (aRegler) { aRegler = false; disposer(); saleImage = saleCalque = true; }
    if (cam.avancer(dt)) saleImage = saleCalque = true;
    let vivant = false;
    if (E.trouvaille) { E.trouvaille.age += dt; saleCalque = true; vivant = true; if (E.trouvaille.age >= 2.0) finirTrouvaille(); }
    if (E.ronds.length) { for (const o of E.ronds) o.age += dt; E.ronds = E.ronds.filter((o) => o.age < 1.05); saleCalque = vivant = true; }
    if (E.confettis.length) {
      for (const p of E.confettis) { p.age += dt; p.vy += (p.long ? 12 : 420) * dt; p.dx += p.vx * dt; p.dy += p.vy * dt; p.r += p.w * dt; }
      E.confettis = E.confettis.filter((p) => (p.long ? p.sy + p.dy < H + 30 : p.age < 1.1)); saleCalque = vivant = true;
    }
    if (E.zone) { E.zone.age += dt; vivant = true; if (E.zone.age < 1.4 || ts - dernierPouls > 45) { saleCalque = true; dernierPouls = ts; } }
    if (saleImage) { dessinerImage(); saleImage = false; }
    if (saleCalque) { dessinerCalque(); saleCalque = false; }
    if (vivant || cam.bouge()) rafId = requestAnimationFrame(boucle); else dernier = 0;
  }

  /* ───────────── les doigts ───────────── */
  function brancher() {
    const doigts = new Map();
    let geste = null, dernierTape = null;
    const xy = (e) => [e.clientX, e.clientY];
    calque.addEventListener('pointerdown', (e) => {
      if (!E.t) return;
      e.preventDefault();
      try { calque.setPointerCapture(e.pointerId); } catch (x) { /* doigt déjà parti */ }
      const [x, y] = xy(e);
      doigts.set(e.pointerId, { x, y });
      if (doigts.size === 1) {
        const L = E.loupe, surLoupe = L.on && (Math.hypot(x - L.x, y - L.y) <= L.r + 8 || Math.hypot(x - L.x - L.r, y - L.y - L.r) <= L.r * 0.5);
        geste = { x0: x, y0: y, t0: e.timeStamp, tape: true, loupe: surLoupe ? [L.x - x, L.y - y] : null, traces: [[x, y, e.timeStamp]], arretait: cam.bouge() && Math.hypot(cam.vx, cam.vy) * cam.s > 120 };
        if (!surLoupe) {
          cam.saisir();
          // doigt maintenu sans bouger : une loupe monte au-dessus, on glisse pour viser, on lève pour désigner
          const g1 = geste; g1.minuterie = setTimeout(() => {
            if (geste !== g1 || !g1.tape || doigts.size !== 1 || !E.t || !E.pret) return;
            g1.tape = false; g1.vise = true; E.vise = { x, y }; CT.son.jouer('ct-tic'); redessiner(false);
          }, 450);
        }
      } else if (geste) { clearTimeout(geste.minuterie); geste.tape = false; geste.loupe = null; geste.vise = false; E.vise = null; cam.saisir(); redessiner(false); }
    });
    calque.addEventListener('pointermove', (e) => {
      const d = doigts.get(e.pointerId); if (!d || !geste || !E.t) return;
      const [x, y] = xy(e), dx = x - d.x, dy = y - d.y;
      if (doigts.size === 1 && geste.vise) { E.vise = { x, y }; d.x = x; d.y = y; redessiner(false); return; }
      if (doigts.size === 1) {
        if (geste.tape && Math.hypot(x - geste.x0, y - geste.y0) > 11) { geste.tape = false; if (!geste.loupe) cam.glisser(x - geste.x0 - dx, y - geste.y0 - dy); }
        if (!geste.tape) {
          if (geste.loupe) { E.loupe.x = borne(x + geste.loupe[0], 20, W - 20); E.loupe.y = borne(y + geste.loupe[1], 20, H - 20); redessiner(false); }
          else { cam.glisser(dx, dy); redessiner(true); }
        }
        geste.traces.push([x, y, e.timeStamp]); while (geste.traces.length > 2 && e.timeStamp - geste.traces[0][2] > 90) geste.traces.shift();
        d.x = x; d.y = y;
      } else {
        const [a, b] = [...doigts.values()];
        const avant = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, e: Math.hypot(a.x - b.x, a.y - b.y) };
        d.x = x; d.y = y;
        const apres = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, e: Math.hypot(a.x - b.x, a.y - b.y) };
        cam.glisser(apres.x - avant.x, apres.y - avant.y);
        if (avant.e > 12 && apres.e > 12) cam.pincer(apres.x, apres.y, apres.e / avant.e);
        geste.traces = []; redessiner(true);
      }
    });
    const lever = (e, annule) => {
      if (!doigts.has(e.pointerId)) return;
      doigts.delete(e.pointerId);
      if (!E.t || !geste) return;
      if (doigts.size === 1) { const r = [...doigts.values()][0]; geste.traces = [[r.x, r.y, e.timeStamp]]; return; }
      if (doigts.size) return;
      const g0 = geste; geste = null; clearTimeout(g0.minuterie);
      if (g0.vise) {
        const v = E.vise; E.vise = null; cam.lacher(0, 0); dernierTape = null;
        if (v && !annule) { CT.son.eveiller(); const [ix, iy] = cam.point(v.x, v.y); essayer(v.x, v.y, ix, iy, grossissement()); }
        redessiner(true); return;
      }
      let vx = 0, vy = 0;
      const a = g0.traces[0], z = g0.traces[g0.traces.length - 1];
      if (!g0.tape && !g0.loupe && a && z && z[2] - a[2] > 8 && e.timeStamp - z[2] < 80) { vx = ((z[0] - a[0]) / (z[2] - a[2])) * 1000; vy = ((z[1] - a[1]) / (z[2] - a[2])) * 1000; }
      cam.lacher(vx, vy);
      if (g0.tape && !annule && !g0.arretait) {
        CT.son.eveiller();
        const [x, y] = [g0.x0, g0.y0], L = E.loupe;
        let trouve = false;
        const deux = dernierTape && e.timeStamp - dernierTape.t < 330 && Math.hypot(x - dernierTape.x, y - dernierTape.y) < 36;
        if (g0.loupe && L.on && Math.hypot(x - L.x, y - L.y) <= L.r) { const [ix, iy] = cam.point(L.x, L.y); trouve = essayer(L.x, L.y, ix + (x - L.x) / (cam.s * grossissement()), iy + (y - L.y) / (cam.s * grossissement()), grossissement()); }
        else if (!deux) { const [ix, iy] = cam.point(x, y); trouve = essayer(x, y, ix, iy); }
        if (deux && !g0.loupe) { // double toucher : on s'approche, ou on revient à l'ensemble
          dernierTape = null; E.ronds.pop();
          if (cam.s > cam.smin * 1.9) cam.aller(E.t.l / 2, E.t.h / 2, cam.smin, 0.4);
          else { const [ix, iy] = cam.point(x, y), s = Math.min(cam.smax, cam.smin * 2.6), a2 = cam.cadre; cam.aller(ix - (x - a2.x - a2.l / 2) / s, iy - (y - a2.y - a2.h / 2) / s, s, 0.4); }
        } else dernierTape = trouve ? null : { x, y, t: e.timeStamp };
      }
      redessiner(true);
      clearTimeout(lever.t); lever.t = setTimeout(garderVue, 900);
    };
    calque.addEventListener('pointerup', (e) => lever(e, false));
    calque.addEventListener('pointercancel', (e) => lever(e, true));
    calque.addEventListener('wheel', (e) => { if (!E.t) return; e.preventDefault(); cam.molette(e.clientX, e.clientY, Math.exp(borne(-e.deltaY, -240, 240) * 0.0022)); redessiner(true); }, { passive: false });
  }

  CT.ecran = {
    construire, ouvrir, fermer,
    ouvert: () => !!E.t,
    redimensionner() { if (E.t) { aRegler = true; redessiner(true); } },
    retour() { if (!E.t) return false; if (!fete.hidden) fete.hidden = true; else fermer(); return true; },
    touche(k) { if (!E.t) return; if (k === 'ArrowLeft') changer(-1); else if (k === 'ArrowRight') changer(1); else if (k === 'Escape') CT.ecran.retour(); },
    _essai: { E, cam, essayer, trouver, indice, plier, centre: (j) => { const [x, y] = G.centre(E.formes[j]); return cam.ecran(x, y); } },
  };
})(typeof window !== 'undefined' ? window : globalThis);
