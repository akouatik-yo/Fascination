/* Voyages — briques/salle (préfixe sj-) · la salle de jeu d'un seul tenant : chaque jeu est posé dans sa vue, sans page qui s'ouvre.
   SALLE.ouvrir(hote, { vue }) → promesse.  SALLE.reculer() → vrai si l'on a reculé d'un pas.  SALLE.aller(vue).  SALLE.fermer().
   Un seul jeu éveillé à la fois ; on ne calcule que lui (le décor se fige). Les places viennent de objets-de-jeu.json. Voir NOTES.md. */
(function (r) {
  'use strict';
  const SALLE = r.SALLE = r.SALLE || {};
  const SCENE = 'scenes/salle-de-jeu', RAD = Math.PI / 180;
  SALLE.BASE = SALLE.BASE || '../';

  /* ---------- les fichiers : portés dans la page (SJ_DONNEES), ou lus à côté (même en file://) ---------- */
  const urls = new Map();
  const lire = (u, type) => new Promise((ok, non) => { const x = new XMLHttpRequest(), rate = () => non(new Error('absent : ' + u)); x.open('GET', u); x.responseType = type; x.onload = () => ((x.status === 0 || x.status === 200) && x.response ? ok(x.response) : rate()); x.onerror = rate; x.send(); });
  SALLE.src = (rel) => {
    if (r.SJ_DONNEES && r.SJ_DONNEES[rel]) return Promise.resolve(r.SJ_DONNEES[rel]);
    if (!urls.has(rel)) urls.set(rel, lire(SALLE.BASE + rel, 'blob').then((b) => URL.createObjectURL(b)).catch((e) => { urls.delete(rel); throw e; }));
    return urls.get(rel);
  };
  const essai = (rel) => SALLE.src(rel).catch(() => null);
  const dossier = () => { const e = r.MANOIR.interne(); return (e && e.scene && e.scene.chemin.replace(/\/$/, '')) || SCENE; };
  const scene = (f) => r.MR.image(dossier() + '/' + f);
  const json = async (u) => JSON.parse(await (await lire(u, 'blob')).text());
  const texte = async (rel) => json(await SALLE.src(rel));
  const jsonScene = (f) => json(r.MR.src(dossier() + '/' + f));

  /* ---------- les postes : la vue, et ce qui s'y joue ---------- */
  const POSTES = {
    billard: { jeu: 'billard', objet: 'billard' },
    echecs: { jeu: 'echecs', objet: 'echecs', baisse: 5 },   // le regard un peu plus bas que la vue peinte : le premier rang entier
    peche: { jeu: 'peche', objet: 'peche' },
    pince: { jeu: 'pince', objet: 'pince', options: { meuble: false } },
    diable: { jeu: 'timide', objet: 'diable', options: { meuble: false } },
    flipper: { jeu: 'insomnie', objet: 'flipper', propre: true },   // sa caméra suit la bille : « on s'approche »
    ordinateur: { ecran: true },
    bornes: { bornes: true },
  };
  /* ce qu'on touche dans la pièce → la vue où l'on se rend */
  const VERS = { billard: 'billard', echecs: 'echecs', peche: 'peche', ordinateur: 'ordinateur', fracas: 'bornes', badaboum: 'bornes', patatras: 'bornes', pince: 'pince', flipper: 'flipper', diable: 'diable', maison: 'poupee', 'petite-salle': 'petite', 'petit-monde': 'monde', cabine: 'monde' };
  /* et ce qui s'ouvre quand on y est déjà et qu'on le touche : « on traverse » */
  const TRAVERSE = { poupee: { maison: 'poupee', 'petite-salle': 'poupee' }, petite: { maison: 'poupee', 'petite-salle': 'poupee' }, monde: { 'petit-monde': 'monde', cabine: 'cabine' } };
  const BORNES = [['fracas', 'fracas/index.html', '#ff5a8a', '#ffd35a'], ['badaboum', 'badaboum/index.html', '#ffb02e', '#5ad1ff'], ['patatras', 'patatras/index.html', '#7bffb0', '#c58bff']];

  let S = null;
  const E = () => r.MANOIR.interne();
  const ici = () => { const e = E(); return !!(S && e && e.scene && /salle-de-jeu\/?$/.test(e.scene.chemin)); };
  const el = (classe, parent, avant) => { const d = document.createElement('div'); d.className = classe; if (avant) parent.insertBefore(d, avant); else parent.appendChild(d); return d; };

  /* ---------- les points de la pièce à l'écran ---------- */
  const tourne = (p, az) => { const c = Math.cos(-az * RAD), s = Math.sin(-az * RAD); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };
  const coin = (o, az, p) => { const q = tourne(p, az); return [o[0] + q[0], o[1] + q[1], o[2] + q[2]]; };
  const ecran = (p) => { const e = E(), q = e.C.ecran(p); return [q[0] * e.w, (1 - q[1]) * e.hh, q[2]]; };

  /* ---------- le calque d'un jeu ---------- */
  const decor = async (vue, autres) => {
    const [loin, env] = await Promise.all([vue ? scene(vue + '-loin.webp') : null, scene('env.webp')]);
    return Object.assign({ env, loin, flammes: S.lieux.flammes }, autres);
  };
  function poserCouche() { const e = E(); const c = el('sj-jeu', e.hote, e.pts); return c; }
  function jeter() {   // ce qui était là : endormi, puis rendu (on le voit s'effacer, jamais de noir)
    if (!S) return;
    const j = r.JX.courant(); if (j) r.JX.fermer();
    if (S.lu) { r.LU.endormir(); S.lu = false; }
    if (S.couche) { S.couche.remove(); S.couche = null; }
    S.jeu = null; S.pret = 0; S.suit = false; S.bornes = null;
  }
  const attendre = (cond, ms = 15000) => new Promise((ok) => { const t0 = performance.now(), f = () => (cond() || performance.now() - t0 > ms ? ok() : requestAnimationFrame(f)); f(); });

  /* ---------- les images d'un jeu : décodées d'abord, dès la téléportation ; on ne montre qu'une image juste ---------- */
  const decoder = async (url) => { if (!url) return null; const i = new Image(); i.src = url; try { await i.decode(); } catch (e) { return null; } return i; };
  const decodees = {};
  const preparerImages = (P) => {
    if (!P || P.jeu !== 'peche') return null;
    return decodees.peche || (decodees.peche = Promise.all(['tapis', 'carpes', 'prises'].map(async (n) => decoder(await essai('peche/images/' + n + '.webp')))).then((im) => { if (!im[0]) delete decodees.peche; return im; }));
  };
  const deuxImages = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  async function juste(j) {   // les textures du jeu arrivées, puis une image refaite avec elles
    await attendre(() => j.images > 0); if (j.pret) await j.pret; const n = j.images; j.demander(); await attendre(() => j.images > n, 1500); await deuxImages();
  }

  /* ---------- un jeu posé dans sa vue ---------- */
  async function ouvrirPoste(vid, P, lui) {
    const o = P.objet && S.objets[P.objet], vue = o && o.camera;
    const couche = S.couche = poserCouche();
    if (P.jeu === 'peche') {
      const [tapis, carpes, prises] = await preparerImages(P);
      if (carpes) r.PE.planche = carpes; if (prises) r.PE.planche2 = prises; P.options = { image: tapis };
    }
    let d;
    if (P.propre) d = await decor(null, { fond: await flou() });
    else d = await decor(vid);
    if (lui !== S.lui) return;
    const opts = Object.assign({ pose: { pos: o.origine, cap: o.az }, decor: d }, P.options);
    if (!P.propre) opts.vue = { pos: vue.pos, az: vue.az, el: vue.el - (P.baisse || 0), champ: vue.champ };
    if (P.jeu === 'pince') opts.assise = () => { S.gagnes = null; };
    const j = await (P.jeu === 'peche' ? r.PE.ouvrir(couche, opts) : r.JX.ouvrir(P.jeu, couche, opts));
    S.jeu = j; await juste(j); if (lui !== S.lui) return;
    couche.classList.add('sj-pret'); S.pret = performance.now();
  }
  /* la pièce floue derrière un jeu dont la caméra bouge : ce qu'on avait sous les yeux */
  async function flou() {
    const e = E(), c = document.createElement('canvas'), l = c.width = 480, h = c.height = Math.round(480 * e.hh / e.w);
    await attendre(() => !E().trans, 4000); r.MANOIR.pas(0); const g = c.getContext('2d'); g.filter = 'blur(7px) brightness(.72)'; g.drawImage(E().toile, -14, -14, l + 28, h + 28);
    const url = c.toDataURL('image/jpeg', .8); await decoder(url); return url;
  }

  /* ---------- le vieil ordinateur : Lucarnes dans son écran ---------- */
  const VIDE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  function cadreEcran() {
    const o = S.objets.ordinateur, e = E(), q = [[-.18, .135], [.18, .135], [.18, -.135], [-.18, -.135]].map(([x, y]) => ecran(coin(o.origine, o.az, [x, y, 0])));
    const x0 = (q[0][0] + q[3][0]) / 2, x1 = (q[1][0] + q[2][0]) / 2, y0 = (q[0][1] + q[1][1]) / 2, y1 = (q[2][1] + q[3][1]) / 2;
    return { x: x0 / e.w, y: y0 / e.hh, l: (x1 - x0) / e.w, h: (y1 - y0) / e.hh };
  }
  async function ouvrirEcran(lui) {
    await attendre(() => !E().trans, 4000); if (lui !== S.lui) return;
    r.MANOIR.pas(0);
    const couche = S.couche = poserCouche(); couche.classList.add('sj-pret', 'sj-ecran');
    const cadre = cadreEcran(); S.lu = true; S.grand = false;
    r.LU.sorties(S.dessus);
    r.LU.ouvrir(couche, { image: VIDE, cadre, voirEnGrand: () => grand(!S.grand) });
    S.pret = performance.now();
  }
  function grand(oui) { S.grand = oui; r.LU.options.cadre = oui ? undefined : cadreEcran(); S.couche.classList.toggle('sj-grand', oui); r.dispatchEvent(new Event('resize')); }

  /* ---------- les trois bornes : elles s'allument dans leur écran, puis on traverse ---------- */
  function ecranBorne(i) {
    const o = S.objets[BORNES[i][0]], c = Math.cos(16 * RAD), s = Math.sin(16 * RAD);
    return [[-.28, .23], [.28, .23], [-.28, -.23], [.28, -.23]].map(([x, y]) => ecran(coin(o.origine, o.az, [x, 1.305 + y * c, .078 - y * s])));
  }
  function dessinerBorne(g, i, t) {
    const [, , a, b] = BORNES[i], W = g.canvas.width, H = g.canvas.height;
    const f = g.createRadialGradient(W / 2, H * .55, 10, W / 2, H / 2, W * .7); f.addColorStop(0, '#2a1c58'); f.addColorStop(1, '#0a0720'); g.fillStyle = f; g.fillRect(0, 0, W, H);
    if (i === 0) {   // une boule qui brise un mur
      for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { const parti = ((t * .5 + x * 1.7 + y * 2.3) % 6) < 1.4; g.fillStyle = (x + y) % 2 ? a : b; if (!parti) g.fillRect(118 + x * 19, 62 + y * 19, 17, 17); }
      const u = (t * .55) % 1, x = 30 + u * 96, y = 150 - Math.sin(u * 2.6) * 70; g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill();
    } else if (i === 1) {   // une tour qui s'affaisse et se relève
      const u = (t * .22) % 1, k = u < .55 ? 0 : Math.min(1, (u - .55) / .25);
      for (let n = 0; n < 8; n++) { g.fillStyle = n % 2 ? a : '#f3ead2'; g.save(); g.translate(W / 2 + Math.sin(n * 2.7) * k * 70, H - 22 - n * 17 * (1 - k * .86)); g.rotate(Math.sin(n * 4.1) * k * 1.2); g.fillRect(-32 + n * 2, -15, 64 - n * 4, 15); g.restore(); }
      g.fillStyle = b; if (u > .55 && u < .75) for (let n = 0; n < 14; n++) { const q = (u - .55) * 5; g.beginPath(); g.arc(W / 2 + Math.cos(n) * q * 110, H - 60 + Math.sin(n) * q * 70, 4, 0, 7); g.fill(); }
    } else {   // des dominos qui se couchent de proche en proche
      const u = (t * 3.2) % 16; for (let n = 0; n < 10; n++) { const k = Math.max(0, Math.min(1, u - n)); g.save(); g.translate(30 + n * 21, H - 45 - Math.sin(n * .7) * 22); g.rotate(k * 1.15); g.fillStyle = n % 2 ? a : b; g.fillRect(-7, -44, 10, 44); g.restore(); }
    }
    g.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 2);
  }
  async function ouvrirBornes(lui) {
    await attendre(() => !E().trans, 4000); if (lui !== S.lui) return;
    const couche = S.couche = poserCouche(); couche.classList.add('sj-bornes');
    S.bornes = BORNES.map((b, i) => {
      const c = document.createElement('canvas'); c.width = 280; c.height = 230; c.className = 'sj-borne'; c.setAttribute('role', 'button'); c.tabIndex = 0; c.setAttribute('aria-label', 'Jouer à ' + b[0].charAt(0).toUpperCase() + b[0].slice(1));
      couche.appendChild(c); const aller = () => { if (!(SALLE.ouvrirModule && SALLE.ouvrirModule(b[0]))) traverser('page', b, c); }; c.onclick = aller; c.onkeydown = (ev) => { if (ev.key === 'Enter') aller(); };
      return { c, g: c.getContext('2d') };
    });
    S.bornes.forEach((b, i) => dessinerBorne(b.g, i, i)); placerBornes(); S.pret = performance.now(); requestAnimationFrame(() => couche.classList.add('sj-pret'));
  }
  function placerBornes() {
    r.MANOIR.pas(0);
    S.bornes.forEach((b, i) => { const q = ecranBorne(i); b.c.style.transform = r.RACCORD.matrice(280, 230, q.map((p) => [p[0], p[1]])); });
  }

  /* ---------- « on traverse » : une autre image par-dessus la pièce ---------- */
  async function traverser(quoi, borne, depuis) {
    if (S.travers) return;
    const e = E(), t = S.travers = { quoi, boite: el('sj-travers', S.dessus) };
    const z = depuis ? depuis.getBoundingClientRect() : null, h = e.hote.getBoundingClientRect();
    t.boite.style.transformOrigin = z ? ((z.left + z.width / 2 - h.left) / e.w * 100) + '% ' + ((z.top + z.height / 2 - h.top) / e.hh * 100) + '%' : '50% 45%';
    if (r.JX.courant()) jeter();
    try {
      if (quoi === 'poupee') await ouvrirPoupee(t);
      else {
        const cible = quoi === 'page' ? borne[1] : 'cabine/index.html' + (quoi === 'cabine' ? '?arrivee=cabine' : '');
        const f = document.createElement('iframe'); f.title = quoi === 'page' ? borne[0] : 'Le petit monde'; f.allow = 'autoplay';
        const pret = new Promise((ok) => { f.onload = ok; setTimeout(ok, 8000); });
        f.src = (r.SJ_PAGES && r.SJ_PAGES[cible.split('?')[0]]) || SALLE.BASE + cible; t.boite.appendChild(f); await pret;
      }
      if (S.travers === t) t.boite.classList.add('sj-pret');
    } catch (x) { console.warn('traversée', x); fermerTraverse(); }
  }
  function fermerTraverse() {
    const t = S.travers; if (!t) return false; S.travers = null;
    t.boite.classList.remove('sj-pret');
    if (t.quoi === 'poupee') r.JX.fermer();
    setTimeout(() => t.boite.remove(), 380);
    if (S.mode === 'bornes' && S.couche) S.couche.classList.add('sj-pret');
    return true;
  }

  /* ---------- la maison de poupée ---------- */
  let poupee = null;
  async function imagesPoupee() {
    const D = 'poupee/images/', plan = await texte(D + 'plan.json'), images = { plan, calques: {}, pieces: {} }, vues = {};
    const trois = async (n) => { const img = await essai(D + n + '.webp'); if (!img) return null; const o = { img }; const [parts, loin] = await Promise.all([essai(D + n + '-parts.webp'), essai(D + n + '-loin.png')]); if (parts) o.parts = parts; if (loin) o.loin = loin; return o; };
    for (const n of ['a0', 'a1', 'a2', 'maison', 'n-hall']) { const o = await trois(n); if (o) images.calques[n] = o; }
    for (const n of ['cuisine', 'bains', 'chambre', 'horloge', 'observatoire', 'galerie', 'dos']) { const o = await trois(n); if (o) images.pieces[n] = Object.assign(o, await texte(D + n + '.json')); }
    for (const [id, sc, vue] of [['salon', 'salon', 'tapis'], ['bibliotheque', 'bibliotheque', 'entree'], ['cathedrale', 'cathedrale', 'nef'], ['verriere', 'verriere', 'verrerie']]) {
      const d = 'manoir/scenes/' + sc + '/', pano = await essai(d + vue + '.webp'), loin = await essai(d + vue + '-loin.webp'); if (!pano || !loin) continue;
      const v = (await texte(d + 'lieux.json')).vues.find((x) => x.id === vue); vues[id] = { champ: (v && v.champ) || 47, pano, loin };
    }
    return { images, vues };
  }
  async function ouvrirPoupee(t) {
    poupee = poupee || (await imagesPoupee());
    const PO = r.PO; Object.assign(PO.hote, { images: poupee.images, vues: poupee.vues, surSortie: () => reculer(), surEffet: (n, v, d) => S && S.grande.recevoir(n, v, d) });
    const hote = el('sj-poupee', t.boite), j = await r.JX.ouvrir('poupee', hote);
    if (PO.essai.g() && PO.essai.g().pret) await PO.essai.g().pret; await juste(j);
  }

  /* ---------- dans les vues d'ensemble : les escargots sur leur moulure, la peluche cachée, les gagnées assises ---------- */
  /* la cymaise du lambris (hauteur 1,70 m, à 13 cm du mur) : murs nord, est puis sud */
  const MOULURE = [[[-8.87, -6.87], [8.87, -6.87]], [[8.87, -6.87], [8.87, 6.87]], [[8.87, 6.87], [-8.87, 6.87]]];
  function chemin(s) {
    const L = MOULURE.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1])), tot = L.reduce((x, y) => x + y, 0); let d = (((s / r.ES.TOUR) % 1) + 1) % 1 * tot, i = 0;
    while (i < 2 && d > L[i]) d -= L[i++];
    const [a, b] = MOULURE[i], k = Math.min(1, d / L[i]), dx = (b[0] - a[0]) / L[i], dz = (b[1] - a[1]) / L[i];
    return { pos: [a[0] + dx * L[i] * k, 1.705, a[1] + dz * L[i] * k], dir: [dx, 0, dz] };
  }
  SALLE.chemin = chemin;
  /* les cinq cachettes, dans la vue d'où on les voit : direction et distance calées derrière un objet peint (carte des distances) */
  const CACHETTES = [
    ['cabane', { az: 36.81, el: -7.83, dist: 4.00, taille: 0.32, sortie: [0.35, 0], penche: -0.3, sol: 0 }],
    ['cabane', { az: 26.72, el: -3.78, dist: 7.05, taille: 0.42, sortie: [-0.35, 0], penche: 0.3, sol: 0 }],
    ['ras', { az: -85.05, el: 3.12, dist: 1.93, taille: 0.2, sortie: [-0.35, 0], penche: 0.3, sol: 0 }],
    ['ras', { az: -51.22, el: 1.76, dist: 2.09, taille: 0.2, sortie: [0.35, 0], penche: -0.3, sol: 0 }],
    ['monde', { az: 153.17, el: -8.58, dist: 3.83, taille: 0.34, sortie: [0.35, 0], penche: -0.3, sol: 0.78 }],
  ];
  function cacher() {
    for (const k of Object.keys(r.CC.cachettes)) delete r.CC.cachettes[k];
    for (const [vid, k] of CACHETTES) r.CC.ajouter(vid, [k]);
  }
  async function ouvrirEnsemble(vid, lui) {
    const v = S.lieux.vues.find((x) => x.id === vid), couche = S.couche = poserCouche(); couche.classList.add('sj-ensemble');
    if (!S.cachees) { S.cachees = true; cacher(); }
    const d = await decor(vid); if (lui !== S.lui) return;
    const j = await r.CC.ouvrir(couche, { vue: { pos: v.pos, az: v.az, el: v.el, champ: v.champ }, vueId: vid, decor: d });
    const T = r.THREE, monde = new T.Group(); j.objet.add(monde);
    const esc = r.ES.surChemin(T, chemin, 1.6); esc.maj(); monde.add(esc.groupe);
    for (const id of r.PI.gagnes()) { const p = r.PI.PLACES[id]; if (!p) continue; const m = r.CC.coudre(T, id, p.haut * .8); m.position.set(p.pos[0], p.pos[2], -p.pos[1]); m.rotation.y = Math.atan2(v.pos[0] - m.position.x, v.pos[2] - m.position.z); monde.add(m); }
    monde.traverse((m) => { if (m.material && !m.material.isShaderMaterial) r.JX.cachable(m.material); });
    S.jeu = j; S.suit = true; S.escargots = esc; S.majEsc = 0;
    /* un doigt sur un escargot : on va le voir de près */
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sj-escargot'; b.setAttribute('aria-label', 'Voir la course d’escargots de près'); couche.appendChild(b); b.onclick = () => traverserEscargots(); S.bouton = b;
    if (E().C) j.camera(E().C);
    j.demander(); await attendre(() => j.images > 0); if (lui !== S.lui) return;
    couche.classList.add('sj-pret'); S.pret = performance.now();
  }
  function placerBouton(C) {
    const b = S.bouton, e = E(); let meilleur = null;
    for (const m of S.escargots.betes) { const p = [m.position.x, m.position.y + .06, m.position.z], q = ecran(p); if (q[2] <= 0 || q[0] < 30 || q[0] > e.w - 30 || q[1] < 30 || q[1] > e.hh - 30) continue; const d = Math.hypot(q[0] - e.w / 2, q[1] - e.hh / 2); if (!meilleur || d < meilleur.d) meilleur = { q, d }; }
    b.hidden = !meilleur; if (meilleur) b.style.transform = 'translate(' + meilleur.q[0].toFixed(0) + 'px,' + meilleur.q[1].toFixed(0) + 'px)';
  }
  async function traverserEscargots() {
    if (S.travers) return;
    const t = S.travers = { quoi: 'escargots', boite: el('sj-travers', S.dessus) }, lui = ++S.lui;
    jeter();
    r.ES.images = r.ES.images || (await imagesEscargots());
    const hote = el('sj-poupee', t.boite), env = await scene('env.webp');
    const j = await r.ES.ouvrir(hote, { seul: true, decor: { env, flammes: S.lieux.flammes } });
    await attendre(() => r.ES.courant() && r.ES.courant().pret); await juste(j); if (lui === S.lui) t.boite.classList.add('sj-pret');
  }
  SALLE.listeEscargots = SALLE.listeEscargots || [];
  async function imagesEscargots() {
    const o = {}; await Promise.all(SALLE.listeEscargots.map(async (n) => { const u = await essai('escargots/images/' + n + '.webp'); if (u) o[n] = u; })); return o;
  }

  /* ---------- la vue change ---------- */
  function changer(vid) {
    const lui = ++S.lui, P = POSTES[vid], d = S.vue;
    if (d && d !== vid && !S.retourne) { if (S.pile[S.pile.length - 1] === vid) S.pile.pop(); else S.pile.push(d); if (S.pile.length > 8) S.pile.shift(); }
    S.retourne = false; preparerImages(P);
    S.mode = P ? (P.bornes ? 'bornes' : P.ecran ? 'ecran' : 'jeu') : 'piece'; S.vue = vid; S.calme = 0; S.retour.dataset.vue = vid;
    if (S.couche) S.couche.classList.remove('sj-pret');
    /* une chose après l'autre : on ne charge jamais deux jeux à la fois */
    S.file = S.file.then(async () => {
      if (!S || lui !== S.lui) return;
      if (S.couche) await new Promise((ok) => setTimeout(ok, 260));   // (il s'efface d'abord)
      if (!S || lui !== S.lui) return;
      jeter();
      if (P && P.jeu) await ouvrirPoste(vid, P, lui);
      else if (P && P.ecran) await ouvrirEcran(lui);
      else if (P && P.bornes) await ouvrirBornes(lui);
      else await ouvrirEnsemble(vid, lui);
    }).catch((x) => console.warn('salle, vue ' + vid, x));
  }

  /* ---------- se lever, se rasseoir, reculer ---------- */
  function lever() {   // le jeu s'endort, reste en place comme on l'a laissé ; la pièce reprend vie
    S.mode = 'debout'; r.JX.endormir(); S.couche.classList.add('sj-debout');
  }
  function asseoir() { S.mode = 'jeu'; S.calme = 0; S.couche.classList.remove('sj-debout'); r.JX.reveiller(); S.pret = performance.now(); }
  function reculer() {
    if (!S || !ici()) return false;
    if (S.travers) { const q = S.travers.quoi; fermerTraverse(); if (q === 'poupee' || q === 'escargots') changer(S.vue); return true; }
    if (S.mode === 'ecran' && S.grand) { grand(false); return true; }
    if (S.mode === 'jeu' && S.jeu && !POSTES[S.vue].propre) { lever(); return true; }
    const avant = S.pile.pop() || (S.vue !== 'seuil' ? 'seuil' : null);
    if (!avant) return false;
    SALLE.aller(avant, true); return true;
  }
  SALLE.reculer = reculer;
  SALLE.dedans = () => !!(S && ici() && S.travers);
  SALLE.aller = async (vid, retour) => {
    if (!S) return false; S.retourne = !!retour;
    const ok = await r.MANOIR.aller(vid); if (!ok) S.retourne = false;
    return ok;
  };
  function toucher(ev) {
    if (!ici() || S.travers || E().trans) return;
    const id = ev.detail.id, t = TRAVERSE[S.vue] && TRAVERSE[S.vue][id], v = VERS[id];
    if (t) { traverser(t); return; }
    if (v && v !== S.vue) SALLE.aller(v);
    else if (v === S.vue && S.mode === 'debout') asseoir();
  }

  /* ---------- chaque image de la pièce ---------- */
  function avant(dt) {
    const e = E(); if (!e || !e.vue) return;
    if (!ici()) { if (S.vue) quitter(); return; }
    if (!S.objets) return;
    if (S.vue !== e.vue.id) changer(e.vue.id);
    const poste = !!POSTES[S.vue];
    if (poste) { r.MANOIR.poser([0, 0, 0]); r.MANOIR.regarder(0, -(POSTES[S.vue].baisse || 0)); r.MANOIR.viserTout(); S.posee = true; }
    else if (S.posee) { r.MANOIR.poser(null); S.posee = false; }
    S.grande.pas(dt);
    if (S.bornes && !S.travers && (S.majBorne += dt) > .06) { S.majBorne = 0; S.t += .066; S.bornes.forEach((b, i) => dessinerBorne(b.g, i, S.t)); }
    if (e.L !== S.L || e.H !== S.H) {   // l'écran a changé de taille : on redessine avant de refiger
      const premier = !S.L; S.L = e.L; S.H = e.H; S.calme = 0;
      if (!premier) { if (S.lu) grand(S.grand); if (S.bornes) placerBornes(); if (S.mode === 'debout') { r.JX.reveiller(); S.pret = performance.now(); } }
    }
    const j = r.JX.courant();
    if (S.mode === 'debout' && j && j.eveil && performance.now() - S.pret > 250) r.JX.endormir();
    S.calme = e.trans ? 0 : S.calme + 1;
    if (S.escargots && S.suit && (S.majEsc += dt) > 2) { S.majEsc = 0; S.escargots.maj(); if (j) j.demander(); }
    S.retour.hidden = S.travers ? S.travers.quoi === 'poupee' : !(S.mode !== 'piece' || S.vue !== 'seuil');   // (la maison a ses propres boutons)
    const libre = !S.travers && (S.mode === 'debout' || S.mode === 'piece'); if (libre !== S.libre) S.retour.classList.toggle('sj-bas', (S.libre = libre));
  }
  function apres(C) {
    if (!S || !ici()) return;
    if (S.suit && S.jeu && r.JX.courant() === S.jeu) { S.jeu.camera(C); placerBouton(C); }
  }
  /* pendant qu'on joue : le décor se fige sur sa dernière image, ni sable ni boutons */
  const joue = () => !!(S && ici() && (S.travers || ((S.mode === 'jeu' || S.mode === 'ecran') && S.pret && performance.now() - S.pret > 500)));
  const sansCercles = () => { const v = !!(S && ici() && (S.mode === 'jeu' || S.mode === 'ecran')); document.documentElement.classList.toggle('sj-joue', v); return v; };   // (la page hôte efface aussi ses boutons)
  function quitter() { if (!S) return; document.documentElement.classList.remove('sj-joue'); S.lui++; if (S.travers) fermerTraverse(); jeter(); S.vue = null; S.pile.length = 0; S.retour.hidden = true; if (S.posee && r.MANOIR.interne()) { r.MANOIR.poser(null); S.posee = false; } }
  SALLE.quitter = quitter;

  /* les options de la pièce */
  SALLE.options = (o = {}) => ({
    scene: SCENE, vue: o.vue || 'seuil', titre: 'La salle de jeu',
    avant, apres, couvert: () => joue() && S.calme > 20, sansCercles,
    lumiere: () => { const g = S && S.grande.lumiere(); return g && (g.bougies < .999 || g.maison > 1.001) ? { mult: [g.bougies, g.maison] } : null; },
  });

  SALLE.ouvrir = async (hote, o = {}) => {
    SALLE.fermer();
    S = { hote, vue: null, mode: 'piece', lui: 0, file: Promise.resolve(), pile: [], calme: 0, ecoutes: [], t: 0, majBorne: 0 };
    S.grande = new r.PO.Grande({ effet: r.PO.effet, son: () => {} });
    /* ce qui passe au-dessus de toute la pièce (traversées, cartes de l'ordinateur) et le bouton « reculer d'un pas » */
    const dessus = S.dessus = el('sj-dessus', hote);
    const retour = S.retour = document.createElement('button'); retour.type = 'button'; retour.className = 'sj-retour'; retour.hidden = true; retour.setAttribute('aria-label', 'Reculer d’un pas');
    retour.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6l-6 6 6 6M4 12h11a5 5 0 015 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    retour.onclick = (ev) => { ev.stopPropagation(); reculer(); }; hote.appendChild(retour);
    const moi = S, ecouter = (cible, n, f) => { cible.addEventListener(n, f); moi.ecoutes.push([cible, n, f]); };
    ecouter(hote, 'manoir-touche', toucher);
    ecouter(document, 'keydown', (ev) => { if (ev.key === 'Escape' && ici()) reculer(); });
    await r.MANOIR.ouvrir(hote, SALLE.options(o));
    if (S !== moi) return SALLE;
    /* la toile de la pièce est posée par le manoir : nos calques viennent après elle */
    hote.append(dessus, retour);
    S.ancien = r.voyagesBack; r.voyagesBack = () => (reculer() ? true : !!(moi.ancien && moi.ancien()));
    S.lieux = r.MANOIR.interne().scene.lieux; S.objets = await jsonScene('objets-de-jeu.json');
    return SALLE;
  };
  SALLE.fermer = () => {
    if (!S) return; quitter(); S.ecoutes.forEach(([c, n, f]) => c.removeEventListener(n, f)); S.dessus.remove(); S.retour.remove(); r.voyagesBack = S.ancien; S = null;
  };
  SALLE.interne = () => S;
  SALLE.etat = () => S && ({ vue: S.vue, mode: S.mode, pret: !!S.pret, travers: S.travers && S.travers.quoi, fige: joue() && S.calme > 20, pile: S.pile.slice() });
})(window);
