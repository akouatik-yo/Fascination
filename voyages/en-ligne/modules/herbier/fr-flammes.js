/* L'Herbier de l'infini — fr-flammes.js : flammes fractales (S. Draves et E. Reckase, « The Fractal Flame Algorithm »).
   Transformations affines + variations non linéaires, coordonnée de couleur, densité logarithmique, symétrie de rotation.
   Le cadrage est mesuré sur la flamme elle-même (90 % des points au moins), le développement est fait par H.Nuage. */
(function (g) {
  'use strict';
  const H = g.HERB;
  const PI = Math.PI, TAU = 2 * PI;

  const NOMS = ['linear', 'sinusoidal', 'spherical', 'swirl', 'horseshoe', 'polar', 'handkerchief', 'heart', 'disc', 'spiral', 'julia', 'bubble'];
  const FR = ['droite', 'sinus', 'sphère', 'tourbillon', 'fer à cheval', 'polaire', 'mouchoir', 'cœur', 'disque', 'spirale', 'julia', 'bulle'];

  /* transformation : [a, b, e, c, d, f], poids, couleur 0..1, {variation: poids} */
  const X = (m, poids, teinte, v) => ({ m, poids, teinte, v });
  const COMPOSITIONS = [
    { nom: 'Voiles de braise', note: 'or et corail', sym: 1, palette: ['#3a0c3f', '#c2243a', '#ff8a2a', '#ffe08a', '#ff5a7a'],
      f: [X([0.72, -0.25, 0, 0.25, 0.72, 0], 0.62, 0.15, { swirl: 0.7, sinusoidal: 0.3 }), X([-0.45, 0.45, 0.4, 0.45, 0.45, -0.1], 0.25, 0.85, { spherical: 0.6, linear: 0.4 }), X([0.35, 0.1, -0.6, -0.1, 0.35, 0.4], 0.13, 0.55, { horseshoe: 0.8, heart: 0.2 })] },
    { nom: 'Draperie d’indigo', note: 'voiles profonds', sym: 2, palette: ['#140a4a', '#2540c8', '#21b9e6', '#b9f0ff', '#8a4bd8'],
      f: [X([0.81, 0.23, 0.05, -0.23, 0.81, 0], 0.55, 0.2, { julia: 0.35, linear: 0.65 }), X([0.35, -0.55, 0.6, 0.55, 0.35, -0.1], 0.25, 0.75, { sinusoidal: 1 }), X([-0.4, 0.25, -0.3, -0.25, -0.4, 0.5], 0.2, 0.95, { spherical: 0.7, bubble: 0.3 })] },
    { nom: 'Orchidée astrale', note: 'pourpre et cyan', sym: 3, palette: ['#2b0b52', '#8d2bd4', '#ff5fc2', '#ffd1f1', '#35d6e8'],
      f: [X([0.55, -0.45, 0.45, 0.45, 0.55, 0], 0.5, 0.35, { julia: 1 }), X([0.4, 0.15, -0.2, -0.15, 0.4, 0.6], 0.3, 0.8, { linear: 1 }), X([0.62, 0.1, 0.2, -0.1, 0.62, -0.5], 0.2, 0.05, { spherical: 0.55, linear: 0.45 })] },
    { nom: 'Fleur de feu', note: 'six pétales', sym: 6, palette: ['#5a0d2e', '#e23b1f', '#ffa21f', '#fff0b0', '#ff4f8b'],
      f: [X([0.62, 0.32, 0.42, -0.32, 0.62, 0], 0.55, 0.2, { linear: 0.8, swirl: 0.2 }), X([0.3, -0.25, 0.75, 0.25, 0.3, 0], 0.3, 0.75, { sinusoidal: 0.5, linear: 0.5 }), X([0.28, 0, 0.1, 0, 0.28, 0], 0.15, 0.95, { spherical: 1 })] },
    { nom: 'Méduse des fonds', note: 'soie bioluminescente', sym: 1, palette: ['#05204a', '#0e7a9e', '#49e6c4', '#e8fff2', '#7a62ff'],
      f: [X([0.6, 0.2, 0, -0.2, 0.7, -0.35], 0.55, 0.4, { polar: 0.35, linear: 0.65 }), X([-0.7, 0.3, 0.1, -0.3, -0.7, 0.6], 0.25, 0.85, { handkerchief: 0.3, sinusoidal: 0.7 }), X([0.5, -0.4, -0.2, 0.4, 0.5, 0.1], 0.2, 0.1, { julia: 0.8, bubble: 0.2 })] },
    { nom: 'L’herbier céleste', note: 'mousse et or', sym: 2, palette: ['#0c2a1f', '#1f8a5a', '#9fd75a', '#ffe9a3', '#38b8c9'],
      f: [X([0.78, -0.18, 0.1, 0.18, 0.78, 0.12], 0.6, 0.2, { linear: 0.6, spiral: 0.08, sinusoidal: 0.32 }), X([0.36, -0.46, -0.5, 0.46, 0.36, 0.3], 0.22, 0.7, { swirl: 0.5, julia: 0.5 }), X([0.25, 0.4, 0.55, -0.4, 0.25, -0.4], 0.18, 0.95, { disc: 0.6, linear: 0.4 })] }
  ];

  /* variations : entrée (x, y) après l'affine, sortie dans P */
  const P = [0, 0];
  function variation(i, x, y, rng) {
    const r2 = x * x + y * y + 1e-12;
    switch (i) {
      case 0: P[0] = x; P[1] = y; return;
      case 1: P[0] = Math.sin(x); P[1] = Math.sin(y); return;
      case 2: P[0] = x / r2; P[1] = y / r2; return;
      case 3: { const s = Math.sin(r2), c = Math.cos(r2); P[0] = x * s - y * c; P[1] = x * c + y * s; return; }
      case 4: { const r = Math.sqrt(r2); P[0] = (x - y) * (x + y) / r; P[1] = 2 * x * y / r; return; }
      case 5: P[0] = Math.atan2(x, y) / PI; P[1] = Math.sqrt(r2) - 1; return;
      case 6: { const r = Math.sqrt(r2), t = Math.atan2(x, y); P[0] = r * Math.sin(t + r); P[1] = r * Math.cos(t - r); return; }
      case 7: { const r = Math.sqrt(r2), t = Math.atan2(x, y) * r; P[0] = r * Math.sin(t); P[1] = -r * Math.cos(t); return; }
      case 8: { const r = Math.sqrt(r2) * PI, t = Math.atan2(x, y) / PI; P[0] = t * Math.sin(r); P[1] = t * Math.cos(r); return; }
      case 9: { const r = Math.sqrt(r2), t = Math.atan2(x, y); P[0] = (Math.cos(t) + Math.sin(r)) / r; P[1] = (Math.sin(t) - Math.cos(r)) / r; return; }
      case 10: { const r = Math.sqrt(Math.sqrt(r2)), t = Math.atan2(x, y) / 2 + (rng() < 0.5 ? 0 : PI); P[0] = r * Math.cos(t); P[1] = r * Math.sin(t); return; }
      default: { const k = 4 / (r2 + 4); P[0] = k * x; P[1] = k * y; }
    }
  }

  const etatDe = (i) => {
    const c = COMPOSITIONS[i];
    return { preset: i, nom: c.nom, sym: c.sym, palette: c.palette.slice(), f: H.copie(c.f), exposition: 1, gamma: 2.6, eclat: 0.85, zoom: 1, decale: [0, 0], cadre: null, graine: 77123 };
  };

  function preparer(etat) {
    const s = etat.f.reduce((a, t) => a + Math.max(0, t.poids), 0) || 1;
    let c = 0;
    return etat.f.map((t) => ({
      m: t.m, teinte: t.teinte, seuil: (c += Math.max(0, t.poids) / s),
      v: NOMS.map((n, i) => [i, t.v[n] || 0]).filter((p) => p[1] > 0)
    }));
  }
  const depart = (graine) => ({ rng: H.hasard(graine), x: 0.1, y: 0.07, c: 0.5, ordre: 0 });

  /* un pas ; renvoie faux quand le point s'est enfui (il est alors replacé) */
  function pas(s, F) {
    const rng = s.rng, r = rng();
    let k = 0; while (k < F.length - 1 && r > F[k].seuil) k++;
    const t = F[k], m = t.m;
    const ax = m[0] * s.x + m[1] * s.y + m[2], ay = m[3] * s.x + m[4] * s.y + m[5];
    let nx = 0, ny = 0;
    for (let i = 0; i < t.v.length; i++) { variation(t.v[i][0], ax, ay, rng); nx += t.v[i][1] * P[0]; ny += t.v[i][1] * P[1]; }
    s.c = (s.c + t.teinte) * 0.5;
    if (!(nx > -1e4 && nx < 1e4 && ny > -1e4 && ny < 1e4)) { s.x = rng() - 0.5; s.y = rng() - 0.5; s.ordre = 0; return false; }
    s.x = nx; s.y = ny; s.ordre++;
    return true;
  }

  /* cadre [cx, cy, demi-largeur, demi-hauteur] : centiles 1,5 % et 98,5 % (les queues lointaines ne comptent pas) */
  function sonder(etat, n) {
    const F = preparer(etat), s = depart(4451), xs = [], ys = [];
    let fuites = 0;
    const N = n || 30000;
    for (let i = 0; i < N; i++) {
      if (!pas(s, F)) { fuites++; continue; }
      if (s.ordre < 24) continue;
      let x = s.x, y = s.y;
      if (etat.sym > 1) { const a = TAU * (i % etat.sym) / etat.sym, c = Math.cos(a), si = Math.sin(a); [x, y] = [x * c - y * si, x * si + y * c]; }
      xs.push(x); ys.push(y);
    }
    if (xs.length < N * 0.5) return null;
    const tri = (v) => Float64Array.from(v).sort();
    const a = tri(xs), b = tri(ys), q = (t, f) => t[(f * (t.length - 1)) | 0];
    const cadre = [(q(a, 0.015) + q(a, 0.985)) / 2, (q(b, 0.015) + q(b, 0.985)) / 2, (q(a, 0.985) - q(a, 0.015)) / 2, (q(b, 0.985) - q(b, 0.015)) / 2];
    /* part des cases d'une grille 48×48 allumées : écarte les règles qui ne dessinent presque rien */
    const grille = new Uint8Array(48 * 48);
    let cases = 0;
    for (let i = 0; i < xs.length; i++) {
      const gx = ((xs[i] - cadre[0]) / (cadre[2] || 1) * 23 + 24) | 0, gy = ((ys[i] - cadre[1]) / (cadre[3] || 1) * 23 + 24) | 0;
      if (gx >= 0 && gy >= 0 && gx < 48 && gy < 48 && !grille[gy * 48 + gx]) { grille[gy * 48 + gx] = 1; cases++; }
    }
    return { cadre, couverture: cases / (48 * 48), fuites: fuites / N };
  }

  function rampe(palette) {
    const C = palette.map(H.hexRgb), t = new Float32Array(256 * 3);
    for (let i = 0; i < 256; i++) {
      const x = i / 255 * (C.length - 1), k = Math.min(C.length - 2, x | 0), f = x - k;
      for (let j = 0; j < 3; j++) t[i * 3 + j] = C[k][j] * (1 - f) + C[k + 1][j] * f;
    }
    return t;
  }

  /* vivant (facultatif, chapitre du voyage) : {angle, symB, u} tourne l'attracteur et passe d'une symétrie à l'autre
     en tirant au sort la part des points qui suit la nouvelle */
  function tirer(s, etat, F, R, nuage, n, vivant) {
    const W = nuage.w, Ht = nuage.h, c = etat.cadre;
    /* sur un écran haut, la flamme est couchée d'un quart de tour si elle y tient mieux */
    const e0 = Math.min(W / (2 * c[2]), Ht / (2 * c[3])), e1 = Math.min(W / (2 * c[3]), Ht / (2 * c[2]));
    const couche = !vivant && etat.sym === 1 && e1 > e0 * 1.15;
    /* quand l'attracteur tourne, l'échelle vient de son rayon moyen, pas de sa boîte */
    const k = vivant ? (W * 0.5 + Ht * 0.2) / (c[2] + c[3]) * etat.zoom : (couche ? e1 : e0) * 0.94 * etat.zoom;
    const ca = vivant ? Math.cos(vivant.angle) : 1, sa = vivant ? Math.sin(vivant.angle) : 0;
    const ox = W / 2 + etat.decale[0] * W, oy = Ht / 2 + etat.decale[1] * Ht;
    const sym = etat.sym, cs = [], sn = [];
    for (let i = 0; i < sym; i++) { cs.push(Math.cos(TAU * i / sym)); sn.push(Math.sin(TAU * i / sym)); }
    const rng = s.rng;
    const symB = vivant ? vivant.symB : sym, csB = [], snB = [];
    for (let i = 0; i < symB; i++) { csB.push(Math.cos(TAU * i / symB)); snB.push(Math.sin(TAU * i / symB)); }
    for (let q = 0; q < n; q++) {
      if (!pas(s, F) || s.ordre < 24) continue;
      let x = s.x, y = s.y;
      const neuf = vivant && rng() < vivant.u, ns = neuf ? symB : sym;
      if (ns > 1) { const C = neuf ? csB : cs, S = neuf ? snB : sn, j = (rng() * ns) | 0, tx = x * C[j] - y * S[j]; y = x * S[j] + y * C[j]; x = tx; }
      let dx = (x - c[0]) * k, dy = (y - c[1]) * k;
      if (vivant) { const t = dx * ca - dy * sa; dy = dx * sa + dy * ca; dx = t; }
      if (couche) { const t = dx; dx = -dy; dy = t; }
      /* léger tremblé d'un demi-pixel : lisse les arêtes sans suréchantillonnage */
      const px = (ox + dx + rng() - 0.5) | 0, py = (oy + dy + rng() - 0.5) | 0;
      if (px < 0 || py < 0 || px >= W || py >= Ht) continue;
      const i = py * W + px, u = ((s.c * 255) | 0) * 3;
      nuage.d[i] += 1; nuage.r[i] += R[u]; nuage.v[i] += R[u + 1]; nuage.b[i] += R[u + 2];
    }
    nuage.total += n;
  }

  const rendu = (etat, masque) => ({ exposition: etat.exposition, gamma: etat.gamma, eclat: etat.eclat, fond: [5, 6, 12], masque });

  /* Dessin d'un état d'un coup (planche bleue, livre, miniatures, chapitre du voyage). */
  function peindre(etat, canvas, o) {
    const e = Object.assign(etatDe(0), H.copie(etat));
    if (!e.cadre) e.cadre = (sonder(e) || { cadre: [0, 0, 2, 2] }).cadre;
    const nu = new H.Nuage(canvas.width, canvas.height);
    tirer(depart(e.graine), e, preparer(e), rampe(e.palette), nu, Math.min(4000000, canvas.width * canvas.height * 12));
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(canvas.width, canvas.height);
    nu.developper(img, Object.assign(rendu(e, false), o));
    ctx.putImageData(img, 0, 0);
    return e;
  }

  /* mutation contrôlée : petits écarts, refusée si la flamme fuit ou ne dessine presque rien */
  function muter(etat, graine) {
    const rng = H.hasard(graine);
    for (let essai = 0; essai < 25; essai++) {
      const e = H.copie(etat);
      const t = e.f[(rng() * e.f.length) | 0];
      const quoi = rng();
      if (quoi < 0.55) { for (let i = 0; i < 6; i++) t.m[i] += (rng() - 0.5) * 0.28; }
      else if (quoi < 0.8) { const n = NOMS[(rng() * NOMS.length) | 0]; const garde = Object.keys(t.v)[0]; t.v = { [garde]: 0.3 + rng() * 0.5 }; t.v[n] = (t.v[n] || 0) + 0.3 + rng() * 0.6; }
      else if (quoi < 0.9) { t.poids = H.borne(t.poids * (0.5 + rng()), 0.06, 0.8); t.teinte = rng(); }
      else e.sym = 1 + ((rng() * 5) | 0);
      for (const u of e.f) { const s = Object.values(u.v).reduce((a, b) => a + b, 0) || 1; for (const n in u.v) u.v[n] /= s; }
      const s = sonder(e, 12000);
      if (!s || s.fuites > 0.02 || s.couverture < 0.13 || s.couverture > 0.97) continue;
      e.cadre = s.cadre; e.nom = 'Flamme découverte'; e.preset = -1;
      return e;
    }
    return null;
  }

  function monter(ctx, initial) {
    let etat = Object.assign(etatDe(0), initial ? H.copie(initial) : H.stock.lire('flamme', null) || {});
    const canvas = H.h('canvas', { class: 'plein', 'aria-label': 'La flamme fractale' });
    ctx.scene.append(canvas);
    let nuage = null, img = null, F, R, s, raf = 0, images = 0, sale = true, fondu = 0, cible = null, gardee = null;
    const ancien = H.h('canvas', { class: 'plein passant fondu' });
    ctx.scene.append(ancien);

    function relancer(recadrer) {
      if (!nuage) return;
      if (recadrer || !etat.cadre) etat.cadre = (sonder(etat) || { cadre: [0, 0, 2, 2] }).cadre;
      F = preparer(etat); R = rampe(etat.palette); s = depart(etat.graine); nuage.vider(); images = 0; sale = true;
    }
    function dimensionner() {
      if (H.toile(canvas, 700000) || !nuage) {
        nuage = new H.Nuage(canvas.width, canvas.height);
        img = canvas.getContext('2d').createImageData(canvas.width, canvas.height);
        relancer(!etat.cadre);
      }
    }
    /* l'image précédente s'efface lentement pendant que la nouvelle se rassemble */
    function voiler() {
      if (!nuage || !nuage.total) return;
      ancien.width = canvas.width; ancien.height = canvas.height;
      ancien.getContext('2d').drawImage(canvas, 0, 0);
      ancien.style.transition = 'none'; ancien.style.opacity = '1';
      fondu = 2;
    }
    const memoriser = () => H.stock.ecrire('flamme', etat);
    function prendre(e, message) { voiler(); etat = e; relancer(false); memoriser(); if (message) ctx.note(message); ctx.son('papier'); }
    function choisir(i) { const e = etatDe(i); e.cadre = sonder(e).cadre; prendre(e, e.nom + ' — ' + COMPOSITIONS[i].note + '.'); }
    function decouvrir() {
      const e = muter(etat, (Math.random() * 1e9) | 0);
      if (!e) return ctx.toast('Rien de visible cette fois : essaie encore');
      prendre(e, 'Une flamme que personne n’avait réglée ainsi. « Garder » la conserve.');
    }

    H.gestes(canvas, {
      glisser(dx, dy) { etat.decale[0] += dx / canvas.clientWidth; etat.decale[1] += dy / canvas.clientHeight; relancer(false); },
      pincer(f, x, y, rot, dx, dy) {
        const z = H.borne(etat.zoom * f, 0.3, 24), q = z / etat.zoom;
        const u = x / canvas.clientWidth - 0.5, v = y / canvas.clientHeight - 0.5;
        etat.decale[0] = u + (etat.decale[0] - u) * q + dx / canvas.clientWidth;
        etat.decale[1] = v + (etat.decale[1] - v) * q + dy / canvas.clientHeight;
        etat.zoom = z; relancer(false);
      }
    });

    function reglages() {
      const corps = H.h('div', null);
      corps.append(H.h('p', null, 'Quelques règles déforment le plan ; un point les suit au hasard, des millions de fois. Plus il repasse au même endroit, plus la lumière monte.'));
      corps.append(ctx.cartes(COMPOSITIONS.map((c, i) => ({ titre: c.nom, note: c.note, actif: etat.nom === c.nom, choisir: () => choisir(i) }))));
      corps.append(H.h('h3', null, 'Lumière'));
      const curseur = (nom, cle, min, max) => ctx.curseur(nom, etat[cle], min, max, (v) => { etat[cle] = v; sale = true; memoriser(); });
      corps.append(curseur('Exposition', 'exposition', 0.25, 4), curseur('Demi-teintes (gamma)', 'gamma', 1, 4.5), curseur('Vivacité des couleurs', 'eclat', 0, 1));
      corps.append(ctx.curseur('Symétrie de rotation', etat.sym, 1, 8, (v) => { etat.sym = v; etat.zoom = 1; etat.decale = [0, 0]; relancer(true); memoriser(); }, 1));
      const plus = H.h('details', null, H.h('summary', null, 'Les règles de cette flamme'));
      etat.f.forEach((t, i) => {
        const bloc = H.h('div', { class: 'regle' }, H.h('h4', null, 'Règle ' + (i + 1)));
        const change = () => { etat.nom = 'Ma flamme'; voiler(); relancer(true); memoriser(); };
        bloc.append(ctx.curseur('Poids', t.poids, 0.02, 1, (v) => { t.poids = v; change(); }));
        bloc.append(ctx.curseur('Couleur', t.teinte, 0, 1, (v) => { t.teinte = v; change(); }));
        const angle = Math.atan2(t.m[3], t.m[0]);
        let dernier = angle;
        bloc.append(ctx.curseur('Tourner', angle, -PI, PI, (v) => {
          const c = Math.cos(v - dernier), sn = Math.sin(v - dernier), [a, b, e, cc, d, f] = t.m;
          t.m = [c * a - sn * cc, c * b - sn * d, e, sn * a + c * cc, sn * b + c * d, f]; dernier = v; change();
        }));
        const sel = H.h('select', { onchange: (ev) => { t.v = { [ev.target.value]: 1 }; change(); } }, NOMS.map((n, k) => H.h('option', { value: n }, FR[k])));
        sel.value = Object.entries(t.v).sort((a, b) => b[1] - a[1])[0][0];
        bloc.append(H.h('label', { class: 'ligne' }, 'Variation', sel));
        plus.append(bloc);
      });
      corps.append(plus);
      return corps;
    }

    ctx.outils([
      { nom: 'Règles', faire: () => ctx.feuille('L’atelier des flammes', reglages()) },
      { nom: 'Découvrir', faire: decouvrir },
      { nom: 'Garder', faire: () => { gardee = H.copie(etat); H.stock.ecrire('flamme.gardee', gardee); ctx.toast('Règle gardée'); } },
      { nom: 'Reprendre', faire: () => { const e = gardee || H.stock.lire('flamme.gardee', null); if (!e) return ctx.toast('Aucune flamme gardée'); prendre(H.copie(e), 'La règle gardée, exactement.'); } },
      { nom: 'À la planche', faire: () => ctx.confier({ moteur: 'flamme', nom: etat.nom, etat: H.copie(etat) }) },
      { nom: 'Image', faire: () => ctx.exporter(canvas, 'flamme.png') }
    ]);

    function boucle() {
      raf = requestAnimationFrame(boucle);
      if (!nuage) return;
      if (nuage.total < 12000000) {
        const t0 = performance.now();
        do tirer(s, etat, F, R, nuage, 8000); while (performance.now() - t0 < 9);
        images++; if (images <= 4 || images % 6 === 0) sale = true;
      }
      if (sale) { nuage.developper(img, rendu(etat, false)); canvas.getContext('2d').putImageData(img, 0, 0); sale = false; }
      if (fondu && --fondu === 0) { ancien.style.transition = 'opacity 1.8s'; ancien.style.opacity = '0'; }
    }
    const obs = new ResizeObserver(dimensionner);
    obs.observe(ctx.scene);
    dimensionner(); boucle();
    ctx.note('La lumière s’accumule. Pince pour approcher, « Découvrir » pour muter les règles.');
    return {
      demonter() { cancelAnimationFrame(raf); obs.disconnect(); memoriser(); },
      etat: () => H.copie(etat)
    };
  }

  H.flammes = { COMPOSITIONS, etatDe, peindre, sonder, muter, preparer, rampe, tirer, depart };
  H.ateliers.inscrire({
    id: 'flamme', nom: 'Les flammes', sous: 'lumière accumulée', monter,
    specimen(etat, canvas) { const e = H.copie(etat); e.cadre = null; e.zoom = 1; e.decale = [0, 0]; peindre(e, canvas, { masque: true, exposition: 2.6, gamma: 2.8 }); }
  });
})(window);
