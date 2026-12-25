/* Cherche et trouve · ct-livre.js : le grand livre qu'on feuillette.
   Les pages sont des éléments ordinaires ; une seule « feuille » tourne (rotateY), sous le doigt ou d'elle-même.
   Une page tient un tableau ; la dernière double page réunit les six grands. */
(function (g) {
  'use strict';
  const CT = (g.CT = g.CT || {});
  const M = CT.memoire, borne = CT.borne;
  const el = (tag, cls, parent, texte) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  const bouton = (cls, parent, texte) => { const b = el('button', cls, parent, texte); b.type = 'button'; return b; };
  const ROMAINS = (n) => { let s = ''; for (const [v, r] of [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { s += r; n -= v; } return s; };
  const PAR_PAGE_SOMMAIRE = 16;

  let racine, volume, pageG, pageD, feuille, recto, verso, signets, avant, apres;
  let pages = [], double = 0, pageL = 400, pageH = 500;
  let tour = null; // { de, vers, p, but, v, tire }
  let rafId = 0, dernier = 0;

  const petits = () => CT.tableaux().filter((t) => !t.grand);
  const grands = () => CT.tableaux().filter((t) => t.grand);

  /* la liste des pages : couverture mise à part, chaque entrée fabrique son contenu à la demande */
  function composer() {
    pages = [titre, vedette];
    const P = petits(), somm = Math.max(1, Math.ceil(P.length / PAR_PAGE_SOMMAIRE));
    for (let k = 0; k < somm; k++) pages.push((p) => sommaire(p, k));
    CT.livre.pageSommaire = 1;
    CT.livre.pageDe = {};
    P.forEach((t, i) => { CT.livre.pageDe[t.id] = pages.length; pages.push((p) => planche(p, t, i)); });
    if (pages.length % 2) pages.push(fin);
    CT.livre.pageGrands = pages.length / 2;
    for (const t of grands()) CT.livre.pageDe[t.id] = pages.length;
    pages.push((p) => tuiles(p, 0)); pages.push((p) => tuiles(p, 1));
  }
  const nbDoubles = () => Math.ceil(pages.length / 2);

  function fabriquer(k) {
    if (k === -1) return couverture();
    if (k < 0 || k >= pages.length) return el('div', 'contenu vide');
    const c = el('div', 'contenu ' + (k % 2 ? 'a-droite' : 'a-gauche'));
    pages[k](c);
    if (k > 1) el('span', 'folio', c, String(k - 1));
    return c;
  }

  /* ───── les pages ───── */
  function couverture() {
    const c = el('div', 'contenu couverture'); const k = el('div', 'cadre', c);
    el('div', 'embleme', k).innerHTML = CT.ICONES.embleme;
    el('h1', null, k).innerHTML = 'Le grand livre<br>des trouvailles';
    el('p', null, k, 'Touche pour ouvrir');
    c.addEventListener('click', () => aller(0));
    return c;
  }
  function compteur() {
    let t = 0, n = 0, f = 0;
    for (const x of CT.tableaux()) { const c = M.compte(x); t += c; n += x.devinettes.length; if (M.fini(x)) f++; }
    return { t, n, f };
  }
  function titre(p) {
    p.classList.add('titre');
    el('div', 'embleme', p).innerHTML = CT.ICONES.embleme;
    el('h1', null, p).innerHTML = 'Le grand livre<br>des trouvailles';
    el('div', 'filet', p);
    el('p', 'chapeau', p, 'Des saynètes, des devinettes, et rien qui presse.');
    el('p', 'mode', p, 'Lis la phrase, fouille l’image, touche le coupable. Deux doigts pour s’approcher, un doigt maintenu pour viser.');
    const c = compteur();
    el('p', 'bilan', p, c.n ? (c.t ? c.t + ' trouvailles sur ' + c.n + (c.f ? ' · ' + c.f + (c.f > 1 ? ' tableaux terminés' : ' tableau terminé') : '') : c.n + ' saynètes attendent d’être démasquées.') : 'Les devinettes ne sont pas encore écrites.');
  }
  function photo(parent, t, cls) {
    const ph = el('span', 'photo ' + (cls || ''), parent);
    const im = el('img', null, ph); im.alt = ''; im.draggable = false; im.decoding = 'async'; im.src = t.vig;
    for (const k of ['hg', 'hd', 'bg', 'bd']) el('i', 'coin ' + k, ph);
    if (M.fini(t)) el('span', 'sceau', ph).innerHTML = '<span>tout<br>trouvé</span>';
    return im;
  }
  function points(parent, t) {
    const n = t.devinettes.length, c = M.compte(t), l = el('span', 'points', parent);
    l.setAttribute('aria-label', c + ' trouvailles sur ' + n);
    t.devinettes.forEach((d, i) => el('i', M.trouve(t.id, d.cle) ? 'plein' : null, l));
    el('em', null, l, c + ' sur ' + n);
  }
  function carte(p, t, chapeau, action) {
    el('span', 'numero', p, chapeau);
    el('h2', null, p, t.nom);
    const b = bouton('tirage', p); b.setAttribute('aria-label', 'Ouvrir « ' + t.nom + ' »');
    const im = photo(b, t, 'grande');
    b.addEventListener('click', () => ouvrir(t.id, im));
    points(p, t);
    const a = bouton('ouvrir', p, action);
    a.addEventListener('click', () => ouvrir(t.id, im));
  }
  function vedette(p) {
    p.classList.add('planche');
    const d = M.d.dernier && CT.tableau(M.d.dernier);
    const t = d && !M.fini(d) ? d : CT.tableaux().find((x) => !M.fini(x)) || d || CT.tableaux()[0];
    if (!t) { el('p', 'chapeau', p, 'Le peintre n’a pas fini.'); return; }
    carte(p, t, d === t ? 'Là où tu en étais' : 'Pour commencer', d === t ? 'Reprendre la fouille' : 'Ouvrir ce tableau');
  }
  function planche(p, t, i) {
    p.classList.add('planche');
    carte(p, t, 'Planche ' + ROMAINS(i + 1), M.fini(t) ? 'Revoir' : M.compte(t) ? 'Reprendre' : 'Chercher');
  }
  function sommaire(p, k) {
    p.classList.add('sommaire');
    const P = petits(), lot = P.slice(k * PAR_PAGE_SOMMAIRE, (k + 1) * PAR_PAGE_SOMMAIRE);
    el('h3', null, p, k ? 'Sommaire, suite' : 'Sommaire');
    if (!lot.length) { el('p', 'mode', p, 'Cette page est restée blanche. Elle s’en remettra.'); return; }
    const grille = el('div', 'grille', p);
    lot.forEach((t) => {
      const b = bouton('mini', grille); b.setAttribute('aria-label', t.nom); b.title = t.nom;
      const im = el('img', null, b); im.alt = ''; im.src = t.mini || t.vig; im.draggable = false;
      el('span', 'nom', b, t.nom);
      if (M.fini(t)) el('i', 'cachet', b); else if (M.compte(t)) el('i', 'entame', b, M.compte(t) + '/' + t.devinettes.length);
      b.addEventListener('click', () => aller(CT.livre.pageDe[t.id] >> 1, CT.livre.pageDe[t.id]));
    });
  }
  function fin(p) {
    p.classList.add('titre');
    el('div', 'embleme', p).innerHTML = CT.ICONES.embleme;
    el('p', 'chapeau', p, 'La suite est plus grande. Prévois de t’y perdre.');
    bouton('ouvrir', p, 'Les grands tableaux').addEventListener('click', () => aller(CT.livre.pageGrands));
  }
  function tuiles(p, k) {
    p.classList.add('grands');
    el('h3', null, p, k ? 'Les grands, suite' : 'Les six grands');
    const G = grands(), liste = el('div', 'liste', p);
    for (let j = 0; j < 3; j++) {
      const t = G[k * 3 + j];
      if (!t) { const v = el('div', 'tuile attente', liste); el('span', null, v, 'Le peintre n’a pas fini.'); continue; }
      const b = bouton('tuile', liste); b.setAttribute('aria-label', 'Ouvrir « ' + t.nom + ' »');
      const im = el('img', null, b); im.alt = ''; im.src = t.vig; im.draggable = false; im.decoding = 'async';
      const tx = el('span', 'legende', b); el('strong', null, tx, t.nom); el('em', null, tx, M.fini(t) ? 'tout trouvé' : M.compte(t) + ' sur ' + t.devinettes.length);
      b.addEventListener('click', () => ouvrir(t.id, im));
    }
  }
  function ouvrir(id, im) {
    if (tour) return;
    CT.son.jouer('ct-pose');
    CT.ecran.ouvrir(id, im && im.getBoundingClientRect());
  }

  /* ───── la feuille qui tourne ───── */
  const remplir = (hote, k) => { hote.textContent = ''; hote.appendChild(fabriquer(k)); hote.classList.toggle('absente', k < -1 || k === -2); };
  function statique() {
    feuille.hidden = true; racine.classList.toggle('ferme', double < 0);
    remplir(pageG, double < 0 ? -2 : 2 * double); remplir(pageD, 2 * double + 1);
    volume.style.transform = double < 0 ? 'translateX(' + -pageL / 2 + 'px)' : '';
    avant.disabled = double <= 0; apres.disabled = double >= nbDoubles() - 1;
    for (const s of signets.children) s.classList.toggle('actif', Number(s.dataset.double) === double || (s.dataset.nom === 'sommaire' && double === CT.livre.pageSommaire));
  }
  // une feuille entre les doubles a < b : devant la page de droite de a, derrière la page de gauche de b
  function preparer(de, vers) {
    const a = Math.min(de, vers), b = Math.max(de, vers);
    remplir(pageG, a < 0 ? -2 : 2 * a); remplir(pageD, 2 * b + 1);
    remplir(recto, 2 * a + 1); remplir(verso, 2 * b);
    feuille.hidden = false; racine.classList.toggle('ferme', a < 0);
    tour = { de, vers, a, b, p: de === a ? 0 : 1, but: vers === a ? 0 : 1, v: 0, tire: false, avance: 0 };
    peindreFeuille();
  }
  function peindreFeuille() {
    const p = tour.p;
    feuille.style.transform = 'rotateY(' + (-180 * p).toFixed(2) + 'deg)';
    const ombre = Math.sin(p * Math.PI);
    feuille.style.setProperty('--ombre', (ombre * 0.55).toFixed(3));
    volume.style.setProperty('--ombre-g', (p > 0.5 ? ombre * 0.5 : 0).toFixed(3));
    volume.style.setProperty('--ombre-d', (p <= 0.5 ? ombre * 0.5 : 0).toFixed(3));
    if (tour.a < 0) volume.style.transform = 'translateX(' + (-pageL / 2) * (1 - p) + 'px)';
  }
  function boucle(ts) {
    rafId = 0; if (!tour) return;
    const dt = dernier ? Math.min(0.05, (ts - dernier) / 1000) : 1 / 60; dernier = ts;
    if (!tour.tire) {
      tour.avance = Math.min(1, tour.avance + dt / tour.duree);
      const u = tour.avance, k = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
      tour.p = tour.p0 + (tour.but - tour.p0) * k;
      peindreFeuille();
      if (u >= 1) { poser(); return; }
      rafId = requestAnimationFrame(boucle);
    }
  }
  function poser() {
    const t = tour; tour = null; dernier = 0;
    double = t.but === 1 ? t.b : t.a;
    M.d.double = double; M.ecrire();
    volume.style.setProperty('--ombre-g', '0'); volume.style.setProperty('--ombre-d', '0');
    statique();
  }
  function lancer() {
    tour.tire = false; tour.p0 = tour.p; tour.avance = 0;
    tour.duree = 0.22 + 0.5 * Math.abs(tour.but - tour.p);
    dernier = 0; if (!rafId) rafId = requestAnimationFrame(boucle);
  }
  function aller(cible) {
    cible = borne(cible, 0, nbDoubles() - 1);
    if (tour && !tour.tire) poser(); // qui feuillette vite n'attend pas la fin de la page
    if (tour || cible === double) return;
    CT.son.jouer('ct-page', { gain: 0.8 });
    preparer(double, cible); lancer();
  }

  /* ───── le doigt qui feuillette ───── */
  function brancher() {
    let g0 = null, avale = false;
    racine.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      // un nouveau premier doigt alors qu'un glissé attend encore son lever : ce lever s'est perdu, la feuille se pose au lieu de tout figer
      if (g0 && e.isPrimary) { g0.fin(); g0 = null; if (tour && tour.tire) { tour.but = tour.p > 0.5 ? 1 : 0; lancer(); } }
      if (g0) return;
      avale = false;
      // la page sous le doigt est refaite quand la feuille se soulève : on écoute aussi l'élément touché, qui reçoit la suite même détaché
      const cible = e.target, suite = [['pointermove', bouge], ['pointerup', lever], ['pointercancel', lever]];
      for (const [n, f] of suite) cible.addEventListener(n, f);
      g0 = { id: e.pointerId, x: e.clientX, y: e.clientY, traces: [[e.clientX, e.timeStamp]], sens: 0, fin: () => { for (const [n, f] of suite) cible.removeEventListener(n, f); } };
    });
    const deja = new WeakSet(); // le même évènement passe par l'élément touché puis par la fenêtre
    function bouge(e) {
      if (deja.has(e)) return; deja.add(e);
      if (!g0 || e.pointerId !== g0.id) return;
      const dx = e.clientX - g0.x, dy = e.clientY - g0.y;
      if (!g0.sens) {
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy)) return;
        if (tour && !tour.tire) poser();
        const sens = dx < 0 ? 1 : -1, cible = double + sens;
        if (cible < 0 || cible >= nbDoubles()) { if (!(double < 0 && sens > 0)) return; }
        g0.sens = sens; avale = true;
        preparer(double, cible); tour.tire = true;
      }
      if (!tour) return;
      tour.p = borne((g0.sens > 0 ? -dx : 2 * pageL * 0.85 - dx) / (2 * pageL * 0.85), 0, 1);
      peindreFeuille();
      g0.traces.push([e.clientX, e.timeStamp]); while (g0.traces.length > 2 && e.timeStamp - g0.traces[0][1] > 90) g0.traces.shift();
    }
    function lever(e) {
      if (!g0 || e.pointerId !== g0.id) return;
      const G0 = g0; g0 = null; G0.fin();
      if (!G0.sens || !tour) return;
      const a = G0.traces[0], z = G0.traces[G0.traces.length - 1];
      const v = z[1] > a[1] && e.timeStamp - z[1] < 90 ? (z[0] - a[0]) / (z[1] - a[1]) : 0; // px par ms
      tour.but = v < -0.3 ? 1 : v > 0.3 ? 0 : tour.p > 0.5 ? 1 : 0;
      if (tour.but !== (tour.de === tour.a ? 0 : 1)) CT.son.jouer('ct-page', { gain: 0.8 });
      lancer();
      setTimeout(() => { avale = false; }, 60);
    }
    g.addEventListener('pointermove', bouge); g.addEventListener('pointerup', lever); g.addEventListener('pointercancel', lever);
    racine.addEventListener('click', (e) => { if (avale) { e.stopPropagation(); e.preventDefault(); avale = false; } }, true);
    racine.addEventListener('dragstart', (e) => e.preventDefault());
  }

  function mesurer() {
    const W = g.innerWidth, H = g.innerHeight, petit = H < 560;
    const haut = petit ? H - 72 : Math.min(H - 120, 760);
    const large = Math.min(W - (petit ? 150 : 176), haut * 1.66);
    pageL = Math.floor(large / 2); pageH = Math.floor(haut);
    racine.style.setProperty('--pl', pageL + 'px'); racine.style.setProperty('--ph', pageH + 'px');
    racine.style.setProperty('--u', (Math.min(pageH / 700, pageL / 560)).toFixed(3));
    racine.classList.toggle('petit', petit);
  }

  CT.livre = {
    construire() {
      racine = document.getElementById('livre');
      CT.poussieres(racine, 16);
      volume = el('div', 'volume', racine);
      pageG = el('div', 'page gauche', volume); pageD = el('div', 'page droite', volume);
      feuille = el('div', 'feuille', volume); recto = el('div', 'face recto page droite', feuille); verso = el('div', 'face verso page gauche', feuille);
      signets = el('div', 'signets', volume);
      avant = bouton('tourner avant', racine); avant.innerHTML = CT.ICONES.gauche; avant.setAttribute('aria-label', 'Page précédente'); avant.addEventListener('click', () => { if (tour && !tour.tire) poser(); aller(double - 1); });
      apres = bouton('tourner apres', racine); apres.innerHTML = CT.ICONES.droite; apres.setAttribute('aria-label', 'Page suivante'); apres.addEventListener('click', () => { if (tour && !tour.tire) poser(); aller(double + 1); });
      composer();
      for (const [nom, texte, d] of [['sommaire', 'Sommaire', CT.livre.pageSommaire], ['grands', 'Les six grands', CT.livre.pageGrands]]) {
        const s = bouton('signet ' + nom, signets, texte); s.dataset.nom = nom; s.dataset.double = d;
        s.addEventListener('click', () => aller(d));
      }
      mesurer(); brancher();
    },
    /* premier affichage : le livre fermé, qui s'ouvre tout seul */
    montrer(fermeDAbord) {
      racine.hidden = false;
      double = borne(M.d.double | 0, 0, nbDoubles() - 1);
      if (!fermeDAbord) { statique(); return; }
      double = -1; statique();
      const but = borne(M.d.double | 0, 0, nbDoubles() - 1);
      // derrière l'écran d'attente, le livre reste fermé : il s'ouvrira sous les yeux, pas dans le dos
      const quandVisible = () => {
        if (g.VOYAGES_ATTENTE && g.VOYAGES_ATTENTE.couvre) { setTimeout(quandVisible, 200); return; }
        setTimeout(() => { if (double === -1 && !tour) { preparer(-1, but); lancer(); tour.duree = 0.95; CT.son.jouer('ct-page', { gain: 0.7 }); } }, 550);
      };
      quandVisible();
    },
    revenir(id) { // au retour d'un tableau : la page est à jour
      if (double < 0) double = 0;
      const k = CT.livre.pageDe[id];
      if (k != null && !(double === 0 && M.d.double === 0)) double = k >> 1;
      M.d.double = double; M.ecrire(); statique();
    },
    redimensionner() { mesurer(); if (tour) { tour = null; } statique(); },
    aller, get double() { return double; }, get nbDoubles() { return nbDoubles(); },
    enTrain: () => !!tour,
  };
})(typeof window !== 'undefined' ? window : globalThis);
