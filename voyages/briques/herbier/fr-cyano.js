/* L'Herbier de l'infini — fr-cyano.js : l'atelier de cyanotype virtuel (interprétation graphique du procédé
   d'Anna Atkins et John Herschel). Chaque spécimen est recalculé en masque ; la lumière qui le traverse décide du bleu.
   Mêmes spécimens, mêmes réglages, même graine → même tirage. */
(function (g) {
  'use strict';
  const H = g.HERB;
  const PI = Math.PI;

  /* ---------- Julia et Mandelbrot en masque (calcul direct, double précision : jusqu'à 1e-12 environ) ---------- */
  function masqueEnsemble(etat, canvas, julia) {
    const W = canvas.width, Ht = canvas.height, c = canvas.getContext('2d'), img = c.createImageData(W, Ht), px = img.data;
    const haut = etat.hauteur || (julia ? 2.7 : 2.6), pas = haut / Math.min(W, Ht);
    const cx = etat.x == null ? (julia ? 0 : -0.7) : +etat.x, cy = etat.y == null ? 0 : +etat.y;
    const MAX = Math.min(1500, 260 + Math.max(0, -Math.log10(haut)) * 220) | 0;
    for (let j = 0, k = 0; j < Ht; j++) {
      for (let i = 0; i < W; i++, k += 4) {
        const pr = cx + (i - W / 2) * pas, pi = cy - (j - Ht / 2) * pas;
        let x = julia ? pr : 0, y = julia ? pi : 0, dx = julia ? 1 : 0, dy = 0, n = 0, r2 = 0;
        const ar = julia ? etat.cr : pr, ai = julia ? etat.ci : pi, plus = julia ? 0 : 1;
        for (; n < MAX; n++) {
          const ndx = 2 * (x * dx - y * dy) + plus; dy = 2 * (x * dy + y * dx); dx = ndx;
          const nx = x * x - y * y + ar; y = 2 * x * y + ai; x = nx;
          r2 = x * x + y * y;
          if (r2 > 1e6) break;
        }
        let a;
        if (n >= MAX) a = 0.62;
        else {
          /* distance estimée au bord : la dentelle est faite de ce qui est tout près de l'ensemble */
          const d = Math.sqrt(r2 / (dx * dx + dy * dy || 1e-300)) * 0.5 * Math.log(r2) / pas;
          a = Math.exp(-Math.pow(d / 3, 0.9)) * 1.15 + 0.3 * Math.exp(-d / 14) * (0.5 + 0.5 * Math.cos(n * 0.9));
        }
        px[k] = px[k + 1] = px[k + 2] = 255;
        px[k + 3] = Math.min(1, a) * 255;
      }
    }
    c.putImageData(img, 0, 0);
  }
  H.ateliers.inscrire({ id: 'julia', nom: 'Julia', cache: true, specimen: (e, c) => masqueEnsemble(e, c, true) });
  H.ateliers.inscrire({ id: 'mandelbrot', nom: 'Mandelbrot', cache: true, specimen: (e, c) => masqueEnsemble(e, c, false) });

  /* ---------- la planche ---------- */
  const cacheMasques = new Map();
  function masque(spec, taille) {
    const cle = taille + '|' + spec.moteur + '|' + JSON.stringify(spec.etat);
    let m = cacheMasques.get(cle);
    if (!m) {
      m = H.specimens.masque(spec, taille);
      cacheMasques.set(cle, m);
      if (cacheMasques.size > 24) cacheMasques.delete(cacheMasques.keys().next().value);
    }
    return m;
  }
  /* un spécimen posé : {spec, x, y (fractions de la feuille), l (largeur en fraction), a (angle), o (opacité)} */
  const pose = (spec, x, y, l, a) => ({ spec, x, y, l, a: a || 0, o: 1 });
  const planche = (titre) => ({ id: Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), titre: titre || 'Sans titre', date: new Date().toISOString().slice(0, 10), notes: '', pose: 0.62, fond: 'bleu', graine: (Math.random() * 1e9) | 0, poses: [] });

  /* bruit de valeur, pour le grain du papier et le bord du pinceau */
  function bruit(graine) {
    const rng = H.hasard(graine), N = 256, T = new Float32Array(N * N);
    for (let i = 0; i < T.length; i++) T[i] = rng();
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      let fx = x - xi, fy = y - yi;
      fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
      const a = xi & 255, b = yi & 255, a1 = (a + 1) & 255, b1 = (b + 1) & 255;
      const h = T[b * N + a] + (T[b * N + a1] - T[b * N + a]) * fx, k = T[b1 * N + a] + (T[b1 * N + a1] - T[b1 * N + a]) * fx;
      return h + (k - h) * fy;
    };
  }

  /* la feuille : où le pinceau a passé l'émulsion (0..1) et le grain ; calculé une fois par taille et graine */
  function feuille(W, Ht, graine) {
    const n1 = bruit(graine), n2 = bruit(graine + 7);
    const couche = new Float32Array(W * Ht), grain = new Float32Array(W * Ht), k = 800 / W;
    for (let y = 0, i = 0; y < Ht; y++) for (let x = 0; x < W; x++, i++) {
      const X = x * k, Y = y * k;
      const poils = n1(X * 0.012 + n1(Y * 0.01, 3) * 3, Y * 0.19) - 0.5;
      const bx = Math.min(X, 800 - X) - 44 - poils * 20 - (n2(X * 0.03, Y * 0.03) - 0.5) * 12;
      const by = Math.min(Y, Ht * k - Y) - 42 - (n2(X * 0.05 + 9, Y * 0.02) - 0.5) * 16 - (n1(X * 0.2, Y * 0.012) - 0.5) * 14;
      const b = H.borne(Math.min(bx, by) / 16 + 0.5, 0, 1);
      couche[i] = b * (0.9 + 0.1 * n1(X * 0.006, Y * 0.05) + 0.06 * (n2(X * 0.008, Y * 0.008) - 0.5));
      grain[i] = (n2(X * 0.45, Y * 0.45) - 0.5) * 0.7 + (n1(X * 0.12, Y * 0.12) - 0.5) * 0.5;
    }
    return { W, Ht, couche, grain };
  }

  /* transmission de la lumière à travers les spécimens : 1 = tout passe */
  function transmission(p, W, Ht, mtaille) {
    const c = document.createElement('canvas'); c.width = W; c.height = Ht;
    const x = c.getContext('2d', { willReadFrequently: true });
    for (const q of p.poses) {
      const l = q.l * W;
      x.save(); x.translate(q.x * W, q.y * Ht); x.rotate(q.a); x.globalAlpha = q.o;
      x.drawImage(masque(q.spec, mtaille), -l / 2, -l / 2, l, l);
      x.restore();
    }
    const d = x.getImageData(0, 0, W, Ht).data, T = new Float32Array(W * Ht);
    for (let i = 0; i < T.length; i++) T[i] = 1 - d[i * 4 + 3] / 255;
    return T;
  }

  const PAPIER = [238, 231, 213], SENSIBLE = [186, 188, 92], POSE = [96, 112, 112];
  const BLEUS = { bleu: [[14, 52, 96], [24, 84, 138]], nuit: [[9, 24, 56], [22, 50, 102]], viré: [[52, 36, 30], [116, 78, 50]] };

  /* phases : 'sec' (tirage fini), ou {expo 0..1}, ou {lavage 0..1}, ou {sechage 0..1} */
  function peindre(img, f, T, p, phase) {
    const px = img.data, { W, Ht, couche, grain } = f;
    const temps = 0.35 + p.pose * 3.2;                   /* durée de pose */
    const [fonce, clair] = BLEUS[p.fond] || BLEUS.bleu;
    const expo = phase && phase.expo != null ? phase.expo : null;
    const lav = phase && phase.lavage != null ? phase.lavage : null;
    const sec = phase && phase.sechage != null ? phase.sechage : (expo == null && lav == null ? 1 : 0);
    for (let y = 0, i = 0, j = 0; y < Ht; y++) for (let x = 0; x < W; x++, i++, j += 4) {
      const lum = T[i] * couche[i], gr = grain[i];
      const D = H.borne((1 - Math.exp(-lum * temps * 1.6)) * couche[i] * (1 + gr * 0.1), 0, 1);
      let R, V, B;
      const u = Math.min(1, D * 1.12);
      const br = PAPIER[0] + (clair[0] - PAPIER[0]) * Math.min(1, u * 1.5), bv = PAPIER[1] + (clair[1] - PAPIER[1]) * Math.min(1, u * 1.5), bb = PAPIER[2] + (clair[2] - PAPIER[2]) * Math.min(1, u * 1.5);
      const s = Math.max(0, u * 1.5 - 0.5);
      const fr = br + (fonce[0] - br) * s, fv = bv + (fonce[1] - bv) * s, fb = bb + (fonce[2] - bb) * s;
      if (sec >= 1) { R = fr; V = fv; B = fb; }
      else {
        /* sous la lumière : émulsion jaune-vert qui grise là où elle est éclairée */
        const e = 1 - Math.exp(-lum * temps * (expo == null ? 1 : expo) * 1.6);
        const c = couche[i];
        const mr = PAPIER[0] + (SENSIBLE[0] - PAPIER[0]) * c, mv = PAPIER[1] + (SENSIBLE[1] - PAPIER[1]) * c, mb = PAPIER[2] + (SENSIBLE[2] - PAPIER[2]) * c;
        R = mr + (POSE[0] - mr) * e; V = mv + (POSE[1] - mv) * e; B = mb + (POSE[2] - mb) * e;
        const front = lav == null ? (expo == null ? 1 : 0) : H.borne((lav * 1.5 - (y / Ht) - gr * 0.12 - 0.05 * Math.sin(x / W * 14 + lav * 9)) * 4, 0, 1);
        if (front > 0) {
          /* au bain : un bleu pâle apparaît, qui fonce en séchant */
          const w = 0.62 + 0.38 * sec;
          const lr = PAPIER[0] + (fr - PAPIER[0]) * w, lv = PAPIER[1] + (fv - PAPIER[1]) * w, lb = PAPIER[2] + (fb - PAPIER[2]) * w;
          R += (lr - R) * front; V += (lv - V) * front; B += (lb - B) * front;
        }
      }
      const g2 = gr * (11 + 6 * D);
      px[j] = R + g2; px[j + 1] = V + g2; px[j + 2] = B + g2; px[j + 3] = 255;
    }
  }

  /* tirage complet dans un canvas (au rapport 3:4) */
  function tirer(p, canvas, mtaille) {
    const W = canvas.width, Ht = canvas.height, c = canvas.getContext('2d'), img = c.createImageData(W, Ht);
    peindre(img, feuille(W, Ht, p.graine), transmission(p, W, Ht, mtaille || 420), p, 'sec');
    c.putImageData(img, 0, 0);
    return canvas;
  }

  const FERN = () => ({ moteur: 'fougere', nom: 'Fougère de Barnsley', etat: H.fougere.etatDe(0) });
  const EXEMPLES = () => [
    FERN(),
    { moteur: 'julia', nom: 'Dendrite de Julia', etat: { cr: 0, ci: 1 } },
    { moteur: 'papier', nom: 'Flocon de Koch', etat: H.papier.etatDe('koch') },
    { moteur: 'julia', nom: 'Lapin de Douady', etat: { cr: -0.123, ci: 0.745 } },
    { moteur: 'papier', nom: 'Dragon', etat: H.papier.etatDe('dragon') },
    { moteur: 'mandelbrot', nom: 'La graine', etat: {} },
    { moteur: 'julia', nom: 'Spirales', etat: { cr: -0.7269, ci: 0.1889 } },
    { moteur: 'flamme', nom: 'Voiles de braise', etat: H.flammes.etatDe(0) }
  ];

  function monter(ctx, initial) {
    let p = initial && initial.planche ? H.copie(initial.planche) : H.stock.lire('planche', null);
    if (!p) {
      p = planche('Première lumière');
      const e = EXEMPLES();
      p.poses = [pose(e[0], 0.4, 0.47, 0.82, -0.14), pose(e[2], 0.72, 0.2, 0.34, 0.2), pose(e[1], 0.66, 0.74, 0.46, 0.5)];
      p.graine = 1843;
    }
    const canvas = H.h('canvas', { class: 'feuille', 'aria-label': 'La feuille de cyanotype' });
    ctx.scene.append(canvas);
    ctx.scene.classList.add('table');
    let f = null, T = null, img = null, choisi = -1, anim = null, raf = 0, attente = 0;

    const memoriser = () => H.stock.ecrire('planche', p);
    function dimensionner() {
      const r = ctx.scene.getBoundingClientRect();
      const w = Math.max(100, Math.min(r.width - 24, (r.height - 16) * 3 / 4));
      canvas.style.width = w + 'px'; canvas.style.height = w * 4 / 3 + 'px';
      const W = Math.round(Math.min(720, w * Math.min(2, g.devicePixelRatio || 1))), Ht = Math.round(W * 4 / 3);
      if (canvas.width !== W) { canvas.width = W; canvas.height = Ht; f = feuille(W, Ht, p.graine); img = canvas.getContext('2d').createImageData(W, Ht); }
      redessiner();
    }
    function redessiner() {
      if (anim) return;
      T = transmission(p, canvas.width, canvas.height, 420);
      peindre(img, f, T, p, 'sec');
      const c = canvas.getContext('2d');
      c.putImageData(img, 0, 0);
      const q = p.poses[choisi];
      if (q) {
        const l = q.l * canvas.width;
        c.save(); c.translate(q.x * canvas.width, q.y * canvas.height); c.rotate(q.a);
        c.setLineDash([8, 7]); c.strokeStyle = 'rgba(255,245,215,.85)'; c.lineWidth = 2; c.strokeRect(-l / 2, -l / 2, l, l); c.restore();
      }
    }
    const differe = () => { cancelAnimationFrame(attente); attente = requestAnimationFrame(redessiner); };

    /* quel spécimen sous le doigt ? d'abord celui dont le motif passe là, sinon le plus petit cadre */
    function sous(x, y) {
      const W = canvas.clientWidth, Ht = canvas.clientHeight;
      let cadre = -1, aire = 1e9;
      for (let i = p.poses.length - 1; i >= 0; i--) {
        const q = p.poses[i], l = q.l * W;
        const dx = x - q.x * W, dy = y - q.y * Ht, c = Math.cos(-q.a), s = Math.sin(-q.a);
        const u = (c * dx - s * dy) / l + 0.5, v = (s * dx + c * dy) / l + 0.5;
        if (u < 0 || v < 0 || u > 1 || v > 1) continue;
        const m = masque(q.spec, 420), r = 9;
        const d = m.getContext('2d').getImageData(H.borne(u * 420 - r, 0, 420 - 2 * r) | 0, H.borne(v * 420 - r, 0, 420 - 2 * r) | 0, 2 * r, 2 * r).data;
        for (let k = 3; k < d.length; k += 4) if (d[k] > 60) return i;
        if (l < aire) { aire = l; cadre = i; }
      }
      return cadre;
    }
    H.gestes(canvas, {
      prise(x, y) {
        if (anim) return null;
        const i = sous(x, y);
        if (i < 0) return null;
        choisi = i;
        return { i, dx: x - p.poses[i].x * canvas.clientWidth, dy: y - p.poses[i].y * canvas.clientHeight };
      },
      tirer(o, x, y) { const q = p.poses[o.i]; q.x = H.borne((x - o.dx) / canvas.clientWidth, 0, 1); q.y = H.borne((y - o.dy) / canvas.clientHeight, 0, 1); differe(); },
      lacher() { memoriser(); differe(); },
      pincer(k, x, y, rot, dx, dy) {
        if (anim) return;
        const i = choisi >= 0 ? choisi : sous(x, y);
        if (i < 0) return;
        choisi = i;
        const q = p.poses[i];
        q.l = H.borne(q.l * k, 0.08, 1.8); q.a += rot; q.x += dx / canvas.clientWidth; q.y += dy / canvas.clientHeight;
        differe();
      },
      fin: memoriser,
      toucher(x, y) { if (anim) { anim = null; redessiner(); return; } if (sous(x, y) < 0) { choisi = -1; redessiner(); } }
    });

    function insoler() {
      if (anim) return;
      choisi = -1; redessiner(); anim = { t0: performance.now() }; ctx.son('papier');
      const boucle = (ms) => {
        if (!anim) { redessiner(); return; }
        const t = (ms - anim.t0) / 1000;
        const phase = t < 3.2 ? { expo: t / 3.2 } : t < 6.2 ? { lavage: (t - 3.2) / 3 } : { sechage: Math.min(1, (t - 6.2) / 2.2) };
        ctx.note(t < 3.2 ? 'La lumière agit. Le papier garde la mémoire de l’ombre.' : t < 6.2 ? 'Au bain : le bleu se révèle.' : 'La feuille sèche, le bleu s’approfondit.');
        if (phase.lavage != null && !anim.eau) { anim.eau = 1; ctx.son('eau'); }
        peindre(img, f, T, p, phase);
        canvas.getContext('2d').putImageData(img, 0, 0);
        if (t >= 8.4) { anim = null; redessiner(); ctx.note('Tirée. « Au livre » pour la garder.'); return; }
        raf = requestAnimationFrame(boucle);
      };
      raf = requestAnimationFrame(boucle);
    }

    function ajouter(spec) {
      const n = p.poses.length;
      p.poses.push(pose(H.copie(spec), 0.5 + 0.18 * Math.cos(n * 2.4), 0.5 + 0.2 * Math.sin(n * 2.4), 0.5, 0));
      choisi = p.poses.length - 1; memoriser(); redessiner();
    }
    function boite() {
      const corps = H.h('div', null);
      const recents = H.stock.lire('confies', []);
      const vignettes = (specs) => {
        const grille = H.h('div', { class: 'vignettes' });
        specs.forEach((s) => {
          const c = masque(s, 420), v = H.h('canvas', { width: 120, height: 120 });
          setTimeout(() => { const x = v.getContext('2d'); x.fillStyle = '#163f6b'; x.fillRect(0, 0, 120, 120); x.drawImage(c, 6, 6, 108, 108); }, 0);
          grille.append(H.h('button', { class: 'vignette', onclick: () => { ajouter(s); ctx.fermerFeuille(); } }, v, H.h('span', null, s.nom)));
        });
        return grille;
      };
      if (recents.length) corps.append(H.h('h3', null, 'Tes découvertes'), vignettes(recents));
      else corps.append(H.h('p', { class: 'petit' }, 'Dans chaque atelier, « À la planche » dépose ta découverte ici.'));
      corps.append(H.h('h3', null, 'Spécimens de l’herbier'), vignettes(EXEMPLES()));
      return corps;
    }
    function reglages() {
      const corps = H.h('div', null), q = p.poses[choisi];
      corps.append(ctx.curseur('Temps de pose (les demi-teintes en dépendent)', p.pose, 0, 1, (v) => { p.pose = v; memoriser(); differe(); }));
      const fonds = ['bleu', 'nuit', 'viré'];
      corps.append(H.h('h3', null, 'Bain'), ctx.segments(['Bleu de Prusse', 'Bleu nuit', 'Viré au thé'], fonds.indexOf(p.fond), (i) => { p.fond = fonds[i]; memoriser(); differe(); }));
      if (q) {
        corps.append(H.h('h3', null, 'Le spécimen choisi : ' + q.spec.nom));
        corps.append(ctx.curseur('Taille', q.l, 0.08, 1.6, (v) => { q.l = v; memoriser(); differe(); }));
        corps.append(ctx.curseur('Orientation', q.a, -PI, PI, (v) => { q.a = v; memoriser(); differe(); }));
        corps.append(ctx.curseur('Opacité', q.o, 0.1, 1, (v) => { q.o = v; memoriser(); differe(); }));
        corps.append(H.h('div', { class: 'rang' },
          H.h('button', { onclick: () => { ctx.fermerFeuille(); ctx.ouvrir(q.spec.moteur, q.spec.etat, { nom: 'la feuille', id: 'cyano', etat: { planche: p } }); } }, 'Retourner à son monde'),
          H.h('button', { onclick: () => { p.poses.splice(choisi, 1); choisi = -1; memoriser(); ctx.fermerFeuille(); redessiner(); } }, 'Retirer de la feuille')));
      } else corps.append(H.h('p', { class: 'petit' }, 'Touche un spécimen sur la feuille pour régler sa taille, son angle et son opacité. Deux doigts font la même chose.'));
      corps.append(H.h('div', { class: 'rang' }, H.h('button', { onclick: () => { p = planche('Sans titre'); choisi = -1; f = feuille(canvas.width, canvas.height, p.graine); memoriser(); ctx.fermerFeuille(); redessiner(); } }, 'Feuille neuve')));
      return corps;
    }

    ctx.outils([
      { nom: 'Spécimens', faire: () => ctx.feuille('La boîte à spécimens', boite()) },
      { nom: 'Réglages', faire: () => ctx.feuille('La feuille', reglages()) },
      { nom: 'Insoler', faire: insoler },
      { nom: 'Au livre', faire: () => { H.livre.ranger(H.copie(p)); ctx.toast('Planche reliée dans le livre'); ctx.son('papier'); } },
      { nom: 'Image', faire: () => { const c = document.createElement('canvas'); c.width = 1500; c.height = 2000; tirer(p, c, 900); ctx.exporter(c, 'cyanotype.png'); } }
    ]);
    const obs = new ResizeObserver(dimensionner);
    obs.observe(ctx.scene);
    dimensionner();
    ctx.note('Glisse un spécimen, pince pour le tourner, puis « Insoler ».');
    return {
      demonter() { anim = null; cancelAnimationFrame(raf); cancelAnimationFrame(attente); obs.disconnect(); memoriser(); ctx.scene.classList.remove('table'); },
      etat: () => ({ planche: H.copie(p) })
    };
  }

  H.cyano = { planche, pose, tirer, masque, EXEMPLES };
  H.ateliers.inscrire({ id: 'cyano', nom: 'La planche bleue', sous: 'cyanotype', monter });
})(window);
