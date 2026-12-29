/* La Lettre dans le sirop · le petit livre des courants : une reliure de toile, des pages qui se tournent.
   Chaque planche garde son image, son titre, son instant, ses réglages et l'état compact de la cuve (compressé).
   Toucher une planche rouvre la vraie cuve à cet instant ; deux planches se superposent pour montrer ce qui diffère.
   SI.livre : ouvrir(app) · fermer() · ajouter(planche) → Promise<id> · superposer(a, b) · liste() (essais).
   Persistance : brique `coffre` (IndexedDB, repli en mémoire) ; au plus 36 planches, les plus anciennes s'en vont. */
(function (SI) {
  'use strict';
  const N = SI.noyau, el = N.el, esc = N.esc;
  const MAX = 36;
  const TECH = { monotype: 'monotype', vents: 'les deux vents', passages: 'écriture des passages' };
  let coffre = null, memoire = [], app = null, vue = null, courante = 0, retour = null, ajouts = Promise.resolve();
  const K = () => coffre || (window.COFFRE && (coffre = window.COFFRE.creer({ cle: 'sirop', version: 1 })));

  /* ── l'état, compressé ── */
  async function serrer(etat) {
    const s = JSON.stringify(etat);
    if (!window.CompressionStream) return { json: s };
    const o = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    return { gz: N.coder(o) };
  }
  async function desserrer(d) {
    if (!d) return null;
    if (d.json) return JSON.parse(d.json);
    return JSON.parse(await new Response(new Blob([N.decoder(d.gz)]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }

  function ajouter(pl) {
    ajouts = ajouts.then(async () => {
      const d = Object.assign({}, pl, { etat: undefined, serre: pl.etat ? await serrer(pl.etat) : null });
      delete d.etat; delete d.id;
      const k = K();
      if (!k) { pl.id = 'm' + pl.date; memoire.push(Object.assign({}, pl)); if (memoire.length > MAX) memoire.shift(); return pl.id; }
      pl.id = await k.sauver(null, d, { nom: pl.titre });
      const tout = await planches();
      for (const vieux of tout.slice(0, Math.max(0, tout.length - MAX))) await k.supprimer(vieux.id);
      return pl.id;
    }).catch((e) => { console.warn(e); app && app.toast('La planche n’a pas pu être rangée.'); return null; });
    return ajouts;
  }
  /* toutes les planches, de la plus ancienne à la plus récente */
  async function planches() {
    const k = K();
    if (!k) return memoire.slice();
    const resumes = await k.liste(), tout = [];
    for (const r of resumes) { const c = await k.lire(r.id); if (c && c.donnees && c.donnees.image) tout.push(Object.assign({ id: c.id }, c.donnees)); }
    return tout.sort((a, b) => a.date - b.date);
  }
  async function rouvrir(pl) {
    const etat = pl.etat || await desserrer(pl.serre);
    if (!etat) { app.toast('Cette planche n’a pas gardé sa cuve.'); return; }
    fermer();
    app.rouvrir(Object.assign({}, pl, { etat }));
  }

  /* ── les pages ── */
  const quand = (pl) => new Date(pl.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const bouton = (ou, nom, fn, cls) => { const b = el('button', 'si-puce' + (cls ? ' ' + cls : ''), esc(nom), { type: 'button' }); b.addEventListener('click', (e) => { e.stopPropagation(); fn(b); }); ou.appendChild(b); return b; };
  function couverture(n) {
    return el('div', 'si-page si-couverture', '<div class="si-titre"><b>Le petit livre<br>des courants</b><small>' + (n ? n + (n > 1 ? ' planches' : ' planche') : 'encore vierge') + '</small></div><small class="si-feuilleter">Tourne la page</small>');
  }
  function pageImage(pl) {
    const p = el('div', 'si-page si-page-image');
    const img = el('img', '', null, { src: pl.image, alt: pl.titre, draggable: 'false' });
    img.addEventListener('click', () => { if (!vue.glisse) rouvrir(pl); });
    p.appendChild(img);
    return p;
  }
  function pageTexte(pl, num, tout) {
    const p = el('div', 'si-page si-page-texte', '<h3>' + esc(pl.titre) + '</h3><p class="si-sous">' + esc(TECH[pl.technique] || pl.technique) + ' · t = ' + N.nombre(pl.instant || 0, .1) + ' s · ' + esc(quand(pl)) + '</p>' +
      (pl.resume ? '<p class="si-reg">' + esc(pl.resume) + '</p>' : '') + (pl.parent ? '<p class="si-reg">Reprise d’une planche précédente.</p>' : ''));
    const r = el('div', 'si-page-actions');
    if (pl.serre || pl.etat) bouton(r, 'Rouvrir la cuve', () => rouvrir(pl), 'si-fort');
    if (tout.length > 1) bouton(r, 'Superposer', () => choisir(pl, tout));
    bouton(r, 'Retirer', async (b) => {
      if (b.dataset.sur !== '1') { b.dataset.sur = '1'; b.textContent = 'Vraiment retirer ?'; return; }
      const k = K(); if (k) await k.supprimer(pl.id); else memoire = memoire.filter((x) => x.id !== pl.id);
      montrer(Math.max(0, num - 1));
    });
    p.appendChild(r);
    p.appendChild(el('span', 'si-folio', String(num)));
    return p;
  }
  function pageVide() { return el('div', 'si-page si-page-texte', '<p class="si-sous">La reliure attend ses premières planches.</p><p class="si-reg">Pose une feuille sur une cuve, soulève-la, puis touche « Garder ».</p>'); }
  /* les deux faces d'une vue : en paysage, texte à gauche et image à droite ; en portrait, une seule page */
  function faces(i) {
    const t = vue.tout;
    if (i <= 0) return { g: el('div', 'si-page si-garde'), d: couverture(t.length) };
    if (!t.length) return { g: el('div', 'si-page si-garde'), d: pageVide() };
    const pl = t[i - 1];
    if (vue.double) return { g: pageTexte(pl, i, t), d: pageImage(pl) };
    const seule = pageImage(pl); seule.classList.add('si-seule');
    seule.appendChild(pageTexte(pl, i, t));
    return { g: null, d: seule };
  }
  const dernier = () => Math.max(1, vue.tout.length);
  function poser() {
    const f = faces(courante);
    vue.gauche.replaceChildren(...(f.g ? [f.g] : [])); vue.droite.replaceChildren(f.d);
    vue.livre.classList.toggle('ferme', courante === 0);
    vue.prec.disabled = courante <= 0; vue.suiv.disabled = courante >= dernier();
  }
  /* un feuillet tourne autour de la reliure ; k = 0 : à plat à droite, k = 1 : à plat à gauche */
  function feuillet(sens) {
    const de = sens > 0 ? courante : courante - 1, vers = de + 1, a = faces(de), b = faces(vers);
    const f = el('div', 'si-feuillet'), recto = el('div', 'si-face'), verso = el('div', 'si-face si-verso');
    recto.appendChild(a.d); verso.appendChild(vue.double && b.g ? b.g : el('div', 'si-page'));
    f.append(recto, verso);
    vue.droite.replaceChildren(b.d);
    vue.gauche.replaceChildren(...(a.g ? [a.g] : []));
    vue.livre.classList.remove('ferme');
    vue.droite.appendChild(f);
    return { f, sens, k: sens > 0 ? 0 : 1 };
  }
  function plier(t, k) {
    t.k = k;
    t.f.style.transform = 'rotateY(' + (-180 * k) + 'deg)';
    t.f.style.setProperty('--ombre', String(Math.sin(Math.PI * k)));
    if (!vue.double) t.f.style.opacity = k > .5 ? String(Math.max(0, 1 - (k - .5) * 2.4)) : '1';
  }
  function finir(t, aller) {
    const cible = aller ? 1 - (t.sens > 0 ? 0 : 1) : (t.sens > 0 ? 0 : 1), d0 = t.k, t0 = performance.now(), duree = app.reduit ? 1 : 420 * Math.max(.3, Math.abs(cible - d0));
    vue.anime = true;
    const pas = (now) => {
      if (!vue) return;
      const u = Math.min(1, (now - t0) / duree), e = u * u * (3 - 2 * u);
      plier(t, d0 + (cible - d0) * e);
      if (u < 1) { requestAnimationFrame(pas); return; }
      if (aller) courante += t.sens;
      vue.anime = false; poser();
    };
    requestAnimationFrame(pas);
    if (aller && app.son) app.son.jouer('feuille', { force: .4 });
  }
  function tourner(sens) {
    if (!vue || vue.anime || courante + sens < 0 || courante + sens > dernier()) return;
    const t = feuillet(sens); plier(t, t.k); finir(t, true);
  }
  async function montrer(i) {
    if (!vue) return;
    vue.tout = await planches();
    if (!vue) return;
    courante = Math.max(0, Math.min(Math.max(1, vue.tout.length), i));
    poser();
  }
  function disposer() { if (!vue) return; vue.double = window.innerWidth > window.innerHeight * 1.15; vue.racine.classList.toggle('double', vue.double); poser(); }

  async function ouvrir(a) {
    app = a || app;
    if (vue) return;
    app.endormir(true);
    const racine = el('div', 'si-livre', '', { role: 'dialog', 'aria-label': 'Le petit livre des courants' });
    const livre = el('div', 'si-reliure'), gauche = el('div', 'si-cote si-gauche'), droite = el('div', 'si-cote si-droite');
    livre.append(gauche, droite);
    const pied = el('div', 'si-livre-pied');
    const prec = bouton(pied, '‹', () => tourner(-1)); prec.setAttribute('aria-label', 'Page précédente');
    bouton(pied, 'Refermer le livre', () => fermer());
    const suiv = bouton(pied, '›', () => tourner(1)); suiv.setAttribute('aria-label', 'Page suivante');
    racine.append(livre, pied);
    document.body.appendChild(racine);
    vue = { racine, livre, gauche, droite, prec, suiv, tout: [], double: false, anime: false, glisse: false };
    /* la page suit le doigt */
    let g = null;
    livre.addEventListener('pointerdown', (e) => { vue.glisse = false; if (vue.anime || e.target.closest('button')) return; g = { id: e.pointerId, x: e.clientX, t: null }; });
    livre.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x;
      if (!g.t) {
        const sens = dx < 0 ? 1 : -1;
        if (Math.abs(dx) < 14 || courante + sens < 0 || courante + sens > dernier()) return;
        vue.glisse = true; g.t = feuillet(sens);
        try { livre.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      }
      const k = Math.min(1, Math.abs(dx) / (droite.clientWidth * 1.1));
      plier(g.t, g.t.sens > 0 ? (dx < 0 ? k : 0) : 1 - (dx > 0 ? k : 0));
    });
    const lacher = (e) => {
      if (!g || e.pointerId !== g.id) return;
      if (g.t) finir(g.t, e.type === 'pointerup' && (g.t.sens > 0 ? g.t.k > .2 : g.t.k < .8));
      g = null;
    };
    livre.addEventListener('pointerup', lacher); livre.addEventListener('pointercancel', lacher);
    window.addEventListener('resize', disposer);
    if (window.SOCLE && window.SOCLE.retour) retour = window.SOCLE.retour.ajouter(() => fermer());
    vue.tout = await ajouts.then(planches);
    if (!vue) return;
    courante = Math.min(courante || 0, dernier());
    disposer();
  }
  function fermer() {
    fermerCalque();
    if (!vue) return false;
    vue.racine.remove(); vue = null;
    window.removeEventListener('resize', disposer);
    if (typeof retour === 'function') retour(); retour = null;
    app.endormir(false);
    return true;
  }

  /* ── superposer deux feuilles ── */
  let calque = null;
  const fermerCalque = () => { if (calque) { calque.remove(); calque = null; } };
  function cadreCalque(titre) {
    fermerCalque();
    calque = el('div', 'si-calque', '', { role: 'dialog', 'aria-label': titre });
    const tete = el('div', 'si-calque-tete', '<b>' + esc(titre) + '</b>');
    bouton(tete, 'Fermer', fermerCalque);
    calque.appendChild(tete);
    document.body.appendChild(calque);
    return calque;
  }
  function choisir(pl, tout) {
    const autres = tout.filter((x) => x.id !== pl.id).sort((a, b) => (b.id === pl.parent) - (a.id === pl.parent) || (b.banc === pl.banc) - (a.banc === pl.banc) || b.date - a.date);
    if (autres.length === 1) { superposer(autres[0], pl); return; }
    const c = cadreCalque('Avec quelle feuille ?'), g = el('div', 'si-choix-planches');
    for (const a of autres) {
      const b = el('button', '', '<img alt="" src="' + a.image + '"><small>' + esc(TECH[a.technique] || '') + ' · t = ' + N.nombre(a.instant || 0, .1) + ' s</small>', { type: 'button' });
      b.addEventListener('click', () => superposer(a, pl)); g.appendChild(b);
    }
    c.appendChild(g);
  }
  const charger = (src) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });
  /* l'image d'une planche remise dans le repère de la cuve de `ref` (miroir, quarts de tour et sens de l'écran défaits) */
  async function redresser(pl, ref, W, H) {
    const im = await charger(pl.image), c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const s = g.getImageData(0, 0, im.width, im.height).data, out = new Uint8ClampedArray(W * H * 4), k = pl.cadre;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let u = (i + .5) / W, v = (j + .5) / H, t;
      if (ref.rot) { t = u; u = v; v = 1 - t; }                  // repère de l'image de référence → cuve
      if (pl.rot) { t = u; u = 1 - v; v = t; }                    // cuve → image de cette planche, avant tour
      if (pl.tour === 1) { t = u; u = 1 - v; v = t; } else if (pl.tour === 2) { u = 1 - u; v = 1 - v; } else if (pl.tour === 3) { t = u; u = v; v = 1 - t; }
      if (pl.miroir) u = 1 - u;
      const x = Math.min(im.width - 1, ((k[0] + u * k[2]) * im.width) | 0), y = Math.min(im.height - 1, ((k[1] + v * k[3]) * im.height) | 0);
      const a = (y * im.width + x) * 4, b = (j * W + i) * 4;
      out[b] = s[a]; out[b + 1] = s[a + 1]; out[b + 2] = s[a + 2]; out[b + 3] = 255;
    }
    return new ImageData(out, W, H);
  }
  /* commun en gris, ce qui n'est que sur la première en vermillon, que sur la seconde en bleu */
  function differences(A, B) {
    const d = new ImageData(A.width, A.height), a = A.data, b = B.data, o = d.data;
    let encre = 0, pareil = 0;
    const noir = (s, i) => Math.max(0, Math.min(1, (232 - (.3 * s[i] + .55 * s[i + 1] + .15 * s[i + 2])) / 190));
    for (let i = 0; i < o.length; i += 4) {
      const x = noir(a, i), y = noir(b, i), teinte = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 765;
      const commun = Math.min(x, y), sx = Math.max(0, x - y), sy = Math.max(0, y - x);
      if (Math.max(x, y) > .12) { encre++; if (Math.abs(x - y) < .14 && teinte < .12) pareil++; }
      o[i] = 250 - commun * 140 - sx * 20 - sy * 225; o[i + 1] = 244 - commun * 140 - sx * 185 - sy * 160; o[i + 2] = 230 - commun * 135 - sx * 200 - sy * 70; o[i + 3] = 255;
    }
    return { image: d, part: encre ? pareil / encre : 1 };
  }
  async function superposer(a, b) {
    if (!a || !b) return;
    const c = cadreCalque('Deux feuilles superposées');
    const attente = el('p', 'si-calque-note', 'Les deux feuilles se posent l’une sur l’autre…'); c.appendChild(attente);
    const k = a.cadre, im = await charger(a.image), ratio = (k[2] * im.width) / (k[3] * im.height);
    const W = ratio >= 1 ? 760 : Math.round(760 * ratio), H = ratio >= 1 ? Math.round(760 / ratio) : 760;
    const A = await redresser(a, a, W, H), B = await redresser(b, a, W, H);
    if (calque !== c) return;
    const diff = differences(A, B);
    const toile = el('canvas', 'si-calque-toile'); toile.width = W; toile.height = H;
    const g = toile.getContext('2d');
    const ca = document.createElement('canvas'), cb = document.createElement('canvas');
    ca.width = cb.width = W; ca.height = cb.height = H; ca.getContext('2d').putImageData(A, 0, 0); cb.getContext('2d').putImageData(B, 0, 0);
    let mode = 'diff', volet = .5;
    const note = el('p', 'si-calque-note');
    const peindre = () => {
      if (mode === 'diff') g.putImageData(diff.image, 0, 0);
      else {
        g.drawImage(cb, 0, 0);
        const x = Math.round(volet * W);
        if (x > 0) g.drawImage(ca, 0, 0, x, H, 0, 0, x, H);
        g.fillStyle = '#7a4a1c'; g.fillRect(x - 1, 0, 3, H);
      }
      note.innerHTML = mode === 'diff' ? '<i class="commun"></i>les deux <i class="un"></i>la première seule <i class="deux"></i>la seconde seule<br><b>' + Math.round(diff.part * 100) + ' %</b> de l’encre est à la même place.'
        : 'À gauche du trait : la première (t = ' + N.nombre(a.instant || 0, .1) + ' s). À droite : la seconde (t = ' + N.nombre(b.instant || 0, .1) + ' s).';
    };
    attente.remove();
    const rang = el('div', 'si-page-actions');
    const curseur = el('input', '', null, { type: 'range', min: 0, max: 1, step: .005, 'aria-label': 'Volet entre les deux feuilles' }); curseur.value = volet; curseur.hidden = true;
    curseur.addEventListener('input', () => { volet = +curseur.value; peindre(); });
    const md = bouton(rang, 'Différences', () => changer('diff')), mv = bouton(rang, 'Volet', () => changer('volet'));
    const changer = (m) => { mode = m; md.setAttribute('aria-pressed', String(m === 'diff')); mv.setAttribute('aria-pressed', String(m === 'volet')); curseur.hidden = m !== 'volet'; peindre(); };
    c.append(toile, note, curseur, rang);
    changer('diff');
  }

  /* pour la feuille « Garder » des menus communs */
  const reprendre = (a, pl) => { app = a; return rouvrir(pl); };
  SI.livre = { coffre: K, reprendre, ouvrir, fermer, ajouter, superposer, liste: () => ajouts.then(planches), tourner };
})(window.SI);
