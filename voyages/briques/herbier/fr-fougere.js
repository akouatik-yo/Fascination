/* L'Herbier de l'infini — fr-fougere.js : la fougère aux quatre gestes (système de fonctions itérées, M. Barnsley).
   Le doigt déplace les triangles posés sur l'image ; toucher une feuille révèle sa lignée (adresse de composition).
   L'adresse se lit du geste le plus récent au plus ancien : « 2·3 » désigne f2(f3(A)), une sous-copie de la plante. */
(function (g) {
  'use strict';
  const H = g.HERB;
  const PI = Math.PI;

  const T = (a, b, c, d, e, f, p) => ({ a, b, c, d, e, f, p });
  const barnsley = () => [T(0, 0, 0, 0.16, 0, 0, 0.01), T(0.85, 0.04, -0.04, 0.85, 0, 1.6, 0.85), T(0.2, -0.26, 0.23, 0.22, 0, 1.6, 0.07), T(-0.15, 0.28, 0.26, 0.24, 0, 0.44, 0.07)];
  const PRESETS = [
    { nom: 'Fougère de Barnsley', note: 'la référence, quatre règles', couleurs: ['#7ec98f', '#4fa8d8', '#e0b261', '#d0779a'], regles: barnsley() },
    { nom: 'Fougère d’azur', note: 'inventée : nervures serrées, bleu profond', couleurs: ['#2f5fd0', '#3d9be0', '#63d4ee', '#b9c4ff'],
      regles: [T(0, 0, 0, 0.2, 0, -0.12, 0.02), T(0.84, 0.05, -0.05, 0.84, 0, 1.5, 0.83), T(0.26, -0.24, 0.22, 0.26, 0.03, 1.2, 0.08), T(-0.21, 0.26, 0.25, 0.22, -0.03, 0.7, 0.07)] },
    { nom: 'La crosse d’évêque', note: 'inventée : elle s’enroule sur elle-même', couleurs: ['#c4e86b', '#53c99a', '#e8c35a', '#8fd8c2'],
      regles: [T(0, 0, 0, 0.2, 0, 0, 0.03), T(0.82, 0.2, -0.2, 0.82, 0, 1.45, 0.81), T(0.22, -0.28, 0.27, 0.2, 0, 1.0, 0.09), T(-0.16, 0.26, 0.25, 0.2, 0, 0.6, 0.07)] },
    { nom: 'Arbre ramifié', note: 'géométrie, pas botanique', couleurs: ['#b98a5a', '#7fc36b', '#d7c060', '#57a58c'],
      regles: [T(0.04, 0, 0, 0.5, 0, 0, 0.1), T(0.44, -0.4, 0.4, 0.44, 0, 1, 0.42), T(0.42, 0.42, -0.42, 0.42, 0, 1, 0.42), T(0.55, 0, 0, 0.55, 0, 1.05, 0.06)] },
    { nom: 'Dentelle', note: 'quatre contractions tournantes', couleurs: ['#6fb3ff', '#b58cff', '#f2b36a', '#5fe0c8'],
      regles: [T(0.5, 0.2, -0.2, 0.5, 0, 0.5, 0.25), T(0.5, -0.2, 0.2, 0.5, 0, -0.5, 0.25), T(-0.5, 0.2, -0.2, -0.5, 0.6, 0, 0.25), T(0.3, 0, 0, 0.3, -0.7, 0, 0.25)] },
    { nom: 'Triangle de Sierpiński', note: 'trois règles, la quatrième dort', couleurs: ['#f0a35a', '#5ab7ff', '#a98cff', '#66d99a'],
      regles: [T(0.5, 0, 0, 0.5, 0, 0, 1 / 3), T(0.5, 0, 0, 0.5, 0.5, 0, 1 / 3), T(0.5, 0, 0, 0.5, 0.25, 0.433, 1 / 3), T(0.25, 0, 0, 0.25, 0, 0, 0)] }
  ];

  /* plus grand étirement de la partie linéaire : il reste sous 0,97 pour que la règle soit contractante */
  function etirement(t) {
    const s = t.a * t.a + t.b * t.b + t.c * t.c + t.d * t.d, det = t.a * t.d - t.b * t.c;
    return Math.sqrt((s + Math.sqrt(Math.max(0, s * s - 4 * det * det))) / 2);
  }
  function contracter(t) {
    const n = etirement(t);
    if (n > 0.97) { const k = 0.97 / n; t.a *= k; t.b *= k; t.c *= k; t.d *= k; }
  }
  function cumul(regles) {
    const s = regles.reduce((a, t) => a + Math.max(0, t.p), 0);
    let c = 0;
    return regles.map((t) => (c += s > 0 ? Math.max(0, t.p) / s : 0.25));
  }
  const etatDe = (i) => ({ preset: i, nom: PRESETS[i].nom, regles: H.copie(PRESETS[i].regles), couleurs: PRESETS[i].couleurs.slice(), adresse: '', masquer: false, mode: 0, graine: 1234567, vue: null });

  function cadre(regles, w, h) {
    const P = cumul(regles), rng = H.hasard(991);
    let x = 0, y = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let n = 0; n < 12000; n++) {
      const r = rng();
      let i = 0; while (i < 3 && r > P[i]) i++;
      const t = regles[i], nx = t.a * x + t.b * y + t.e;
      y = t.c * x + t.d * y + t.f; x = nx;
      if (n > 30) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    const haut = Math.max((y1 - y0) || 1, (x1 - x0) * h / w || 1) * 1.14;
    return [(x0 + x1) / 2, (y0 + y1) / 2, haut];
  }

  /* Calcule des points dans un nuage. L'état du tirage est gardé dans s (reprise progressive, graine fixe). */
  function tirer(s, etat, nuage, lignes, n) {
    const R = etat.regles, P = cumul(R), rng = s.rng;
    const C = etat.couleurs.map(H.hexRgb);
    const [cx, cy, haut] = etat.vue, W = nuage.w, Ht = nuage.h, k = Ht / haut;
    const ad = etat.adresse, L = ad.length;
    let cible = 0;
    for (let i = 0; i < L; i++) cible = (cible << 2) | (+ad[i] - 1);
    const dec = 2 * (8 - L);
    let x = s.x, y = s.y, code = s.code, ordre = s.ordre;
    for (let q = 0; q < n; q++) {
      const r = rng();
      const i = r <= P[0] ? 0 : r <= P[1] ? 1 : r <= P[2] ? 2 : 3;
      const t = R[i], nx = t.a * x + t.b * y + t.e;
      y = t.c * x + t.d * y + t.f; x = nx;
      code = (code >>> 2) | (i << 14);            /* les 8 derniers gestes, le plus récent en tête */
      if (!(x > -1e6 && x < 1e6 && y > -1e6 && y < 1e6)) { x = 0; y = 0; continue; }
      if (++ordre < 30) continue;
      const px = (W / 2 + (x - cx) * k) | 0, py = (Ht / 2 - (y - cy) * k) | 0;
      if (px < 0 || py < 0 || px >= W || py >= Ht) continue;
      const idx = py * W + px;
      let poids = 1, ci = i;
      if (L) {
        const dedans = (code >>> dec) === cible;
        if (!dedans) { if (etat.masquer) continue; poids = 0.22; } else poids = 1.9;
      }
      if (etat.mode === 1) ci = (code >>> 12) & 3;       /* l'avant-dernier geste : la filiation */
      const col = C[ci];
      nuage.d[idx] += poids > 1 ? 1.4 : 1;
      nuage.r[idx] += col[0] * poids; nuage.v[idx] += col[1] * poids; nuage.b[idx] += col[2] * poids;
      if (lignes) lignes[idx] = code;
    }
    s.x = x; s.y = y; s.code = code; s.ordre = ordre;
    nuage.total += n;
  }
  const depart = (graine) => ({ rng: H.hasard(graine), x: 0, y: 0, code: 0, ordre: 0 });

  /* Dessin d'un état dans un canvas, d'un coup (planche bleue, livre, miniatures). */
  function peindre(etat, canvas, o) {
    const e = Object.assign(etatDe(0), H.copie(etat));
    const w = canvas.width, h = canvas.height;
    if (!e.vue || (o && o.recadrer)) e.vue = cadre(e.regles, w, h);
    const nu = new H.Nuage(w, h);
    tirer(depart(e.graine), e, nu, null, Math.min(3000000, w * h * 7));
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(w, h);
    nu.developper(img, Object.assign({ exposition: 1.1 }, o));
    ctx.putImageData(img, 0, 0);
    return e;
  }

  function monter(ctx, initial) {
    const etat = Object.assign(etatDe(0), initial ? H.copie(initial) : H.stock.lire('fougere', null) || {});
    const canvas = H.h('canvas', { class: 'plein', 'aria-label': 'La fougère et ses quatre triangles' });
    const sur = H.h('canvas', { class: 'plein passant' });
    ctx.scene.append(canvas, sur);
    let nuage = null, lignes = null, img = null, etatTirage = null, choisi = 1, poignees = true, raf = 0, images = 0, sale = true, refA = null, refB = null, compare = null;

    /* Deux finesses : pendant le geste, un nuage léger ; au repos, un nuage plus fin s'accumule à part puis remplace l'image d'un coup. */
    const LEGER = 700000, FIN = 1600000;
    let affine = false, fin = null, repos = 0;
    function poser(c, w, h) { c.width = w; c.height = h; c.echelleCss = w / Math.max(2, c.clientWidth); }
    function alleger() {
      repos = performance.now(); fin = null;
      if (!affine) return;
      affine = false; H.toile(canvas, LEGER); H.toile(sur, LEGER);
      nuage = new H.Nuage(canvas.width, canvas.height); lignes = new Uint16Array(canvas.width * canvas.height);
      img = canvas.getContext('2d').createImageData(canvas.width, canvas.height);
    }
    function affiner() {
      if (!fin) {
        const c = { clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight };
        H.toile(c, FIN);
        if (c.width * c.height < nuage.w * nuage.h * 1.2) { affine = true; return; }   // l'écran est petit : rien à gagner
        fin = { nu: new H.Nuage(c.width, c.height), l: new Uint16Array(c.width * c.height), s: depart(etat.graine), but: 6000000 * c.width * c.height / (nuage.w * nuage.h) };
      }
      const t0 = performance.now();
      do tirer(fin.s, etat, fin.nu, fin.l, 20000); while (performance.now() - t0 < 8 && fin.nu.total < fin.but);
      if (fin.nu.total < fin.but) return;
      nuage = fin.nu; lignes = fin.l; affine = true; fin = null;
      poser(canvas, nuage.w, nuage.h); poser(sur, nuage.w, nuage.h);
      img = canvas.getContext('2d').createImageData(nuage.w, nuage.h);
      nuage.developper(img, { exposition: 1.1 }); canvas.getContext('2d').putImageData(img, 0, 0);
      dessinerGuides();
    }
    function relancer(recadrer) {
      if (!nuage) return;
      alleger();
      if (recadrer || !etat.vue) etat.vue = cadre(etat.regles, nuage.w, nuage.h);
      nuage.vider(); lignes.fill(0); etatTirage = depart(etat.graine); sale = true; images = 0;
    }
    function dimensionner() {
      const c = { clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight };
      H.toile(c, affine ? FIN : LEGER);
      if (!nuage || c.width !== canvas.width || c.height !== canvas.height) {
        affine = false; fin = null; H.toile(canvas, LEGER); H.toile(sur, LEGER);
        nuage = new H.Nuage(canvas.width, canvas.height);
        lignes = new Uint16Array(canvas.width * canvas.height);
        img = canvas.getContext('2d').createImageData(canvas.width, canvas.height);
        relancer(!initial);
      }
    }
    const k = () => canvas.clientHeight / etat.vue[2];
    const ecran = (x, y) => [canvas.clientWidth / 2 + (x - etat.vue[0]) * k(), canvas.clientHeight / 2 - (y - etat.vue[1]) * k()];
    const plan = (x, y) => [(x - canvas.clientWidth / 2) / k() + etat.vue[0], (canvas.clientHeight / 2 - y) / k() + etat.vue[1]];
    const coins = (t) => [[t.e, t.f], [t.a + t.e, t.c + t.f], [t.b + t.e, t.d + t.f]];

    /* le repère : un triangle posé sur la plante entière ; chaque règle en donne une image */
    function repere() {
      const [cx, cy, haut] = etat.vue, u = haut * 0.22;
      return [[cx - u / 2, cy - u / 2], [cx + u / 2, cy - u / 2], [cx - u / 2, cy + u / 2]];
    }
    const appliquer = (t, p) => [t.a * p[0] + t.b * p[1] + t.e, t.c * p[0] + t.d * p[1] + t.f];
    function dessinerGuides() {
      const c = sur.getContext('2d'), e = sur.echelleCss;
      c.clearRect(0, 0, sur.width, sur.height);
      if (!poignees || compare) return;
      c.save(); c.scale(e, e);
      const tri = (pts, coul, plein, ep) => {
        c.beginPath();
        pts.forEach((p, i) => { const q = ecran(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); });
        c.closePath(); c.strokeStyle = coul; c.lineWidth = ep; c.stroke();
        if (plein) { c.globalAlpha = 0.13; c.fillStyle = coul; c.fill(); c.globalAlpha = 1; }
      };
      const ref = repere();
      c.setLineDash([4, 4]); tri(ref, 'rgba(240,232,215,.45)', false, 1); c.setLineDash([]);
      etat.regles.forEach((t, i) => {
        if (t.p <= 0) return;
        c.globalAlpha = i === choisi ? 1 : 0.45;
        const pts = ref.map((p) => appliquer(t, p));
        tri(pts, etat.couleurs[i], i === choisi, i === choisi ? 2 : 1.2);
        const q = ecran(pts[0][0], pts[0][1]);
        c.fillStyle = etat.couleurs[i]; c.font = '600 12px system-ui,sans-serif'; c.globalAlpha = 1;
        c.fillText('f' + (i + 1), q[0] - 18, q[1] + 16);
        if (i === choisi) pts.forEach((p, j) => {
          const s = ecran(p[0], p[1]);
          c.beginPath(); c.arc(s[0], s[1], j ? 9 : 12, 0, 2 * PI); c.fillStyle = 'rgba(8,10,14,.75)'; c.fill(); c.stroke();
          c.beginPath(); c.arc(s[0], s[1], 3, 0, 2 * PI); c.fillStyle = etat.couleurs[i]; c.fill();
        });
      });
      c.restore();
    }
    /* les trois poignées du triangle choisi → nouveaux coefficients (résolution du système affine) */
    function deplacer(j, x, y) {
      const t = etat.regles[choisi], ref = repere(), img3 = ref.map((p) => appliquer(t, p));
      const m = plan(x, y);
      if (j === 0) { const dx = m[0] - img3[0][0], dy = m[1] - img3[0][1]; t.e += dx; t.f += dy; }
      else {
        img3[j] = m;
        const u = ref[1][0] - ref[0][0];
        t.a = (img3[1][0] - img3[0][0]) / u; t.c = (img3[1][1] - img3[0][1]) / u;
        t.b = (img3[2][0] - img3[0][0]) / u; t.d = (img3[2][1] - img3[0][1]) / u;
        contracter(t);
        t.e = img3[0][0] - t.a * ref[0][0] - t.b * ref[0][1];
        t.f = img3[0][1] - t.c * ref[0][0] - t.d * ref[0][1];
      }
      etat.nom = 'Ma fougère';
      relancer(false); dessinerGuides();
    }

    H.gestes(canvas, {
      prise(x, y) {
        if (!poignees || compare) return null;
        const t = etat.regles[choisi];
        const pts = repere().map((p) => appliquer(t, p));
        let mieux = null, dmin = 30;
        pts.forEach((p, j) => { const q = ecran(p[0], p[1]), d = Math.hypot(q[0] - x, q[1] - y); if (d < dmin) { dmin = d; mieux = { j }; } });
        return mieux;
      },
      tirer(p, x, y) { deplacer(p.j, x, y); },
      lacher() { ctx.son('geste', choisi); memoriser(); },
      glisser(dx, dy) { etat.vue[0] -= dx / k(); etat.vue[1] += dy / k(); relancer(false); dessinerGuides(); },
      pincer(f, x, y, rot, dx, dy) {
        const avant = plan(x, y);
        etat.vue[2] = H.borne(etat.vue[2] / f, 0.002, 60);
        const apres = plan(x, y);
        etat.vue[0] += avant[0] - apres[0] - dx / k(); etat.vue[1] += avant[1] - apres[1] + dy / k();
        relancer(false); dessinerGuides();
      },
      toucher(x, y) {
        if (compare) { quitterComparaison(); return; }
        const e = canvas.echelleCss;
        const px = (x * e) | 0, py = (y * e) | 0;
        let code = -1;
        for (let r = 0; r < 14 && code < 0; r++) for (let a = 0; a < 8; a++) {
          const qx = px + Math.round(r * Math.cos(a * PI / 4)), qy = py + Math.round(r * Math.sin(a * PI / 4));
          if (qx >= 0 && qy >= 0 && qx < nuage.w && qy < nuage.h && nuage.d[qy * nuage.w + qx] > 0) { code = lignes[qy * nuage.w + qx]; break; }
        }
        if (code < 0) { etat.adresse = ''; ctx.note('Toute la plante. Touche une feuille pour suivre sa lignée.'); }
        else {
          /* chaque nouveau toucher descend d'un rang : une branche, puis une branchette… */
          const long = etat.adresse.length >= 4 ? 1 : etat.adresse.length + 1;
          let a = '';
          for (let i = 0; i < long; i++) a += 1 + ((code >>> (14 - 2 * i)) & 3);
          etat.adresse = a;
          choisi = +a[0] - 1;
          ctx.note('Lignée ' + a.split('').map((n) => 'f' + n).join(' ∘ ') + ' : la règle f' + a[0] + ' redessine ' + (long > 1 ? 'un morceau de ce morceau.' : 'toute la plante en plus petit.') + ' Touche encore pour descendre d’un rang.');
          ctx.son('geste', choisi);
        }
        relancer(false); dessinerGuides();
      }
    });

    const memoriser = () => H.stock.ecrire('fougere', etat);
    function choisirPreset(i) {
      Object.assign(etat, etatDe(i));
      choisi = 1; quitterComparaison(); relancer(true); dessinerGuides(); memoriser();
      ctx.note(PRESETS[i].nom + ' — ' + PRESETS[i].note + '.');
      ctx.son('papier');
    }
    function quitterComparaison() { if (compare) { compare = null; sale = true; dessinerGuides(); } }
    function capturer() { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); return c; }

    function reglages() {
      const corps = H.h('div', null);
      corps.append(H.h('p', null, 'Quatre règles, appliquées au hasard des millions de fois à un seul point : la plante apparaît. Chaque règle pose une copie réduite de la plante entière à l’endroit de son triangle.'));
      corps.append(ctx.cartes(PRESETS.map((p, i) => ({ titre: p.nom, note: p.note, actif: etat.nom === p.nom, choisir: () => choisirPreset(i) }))));
      corps.append(H.h('h3', null, 'Couleur'));
      corps.append(ctx.segments(['Dernière règle', 'Filiation'], etat.mode, (i) => { etat.mode = i; relancer(false); memoriser(); }));
      corps.append(ctx.bascule('Masquer ce qui n’est pas dans la lignée choisie', etat.masquer, (v) => { etat.masquer = v; relancer(false); }));
      corps.append(H.h('h3', null, 'Comparer deux états'));
      corps.append(H.h('div', { class: 'rang' },
        H.h('button', { onclick: () => { refA = capturer(); ctx.toast('État A gardé'); } }, 'Garder A'),
        H.h('button', { onclick: () => { refB = capturer(); ctx.toast('État B gardé'); } }, 'Garder B'),
        H.h('button', { onclick: () => { if (!refA || !refB) return ctx.toast('Garde d’abord un état A et un état B'); compare = [refA, refB]; sale = true; dessinerGuides(); ctx.fermerFeuille(); ctx.note('A à gauche, B à droite. Touche l’image pour revenir.'); } }, 'Voir A | B'),
        H.h('button', { onclick: () => choisirPreset(etat.preset) }, 'Revenir à l’original')));
      const plus = H.h('details', null, H.h('summary', null, 'Les nombres de chaque règle'));
      plus.append(H.h('p', { class: 'petit' }, 'x’ = a·x + b·y + e ; y’ = c·x + d·y + f ; p = chance d’être tirée. Une règle reste toujours contractante, sinon la plante s’enfuit.'));
      etat.regles.forEach((t, i) => {
        const bloc = H.h('div', { class: 'coefs' }, H.h('b', { style: 'color:' + etat.couleurs[i] }, 'f' + (i + 1)));
        for (const c of ['a', 'b', 'c', 'd', 'e', 'f', 'p']) bloc.append(H.h('label', null, c, H.h('input', {
          type: 'number', step: c === 'p' ? '0.01' : '0.02', value: (+t[c]).toFixed(3),
          onchange: (ev) => { const v = parseFloat(ev.target.value); if (!isFinite(v)) return; t[c] = c === 'p' ? H.borne(v, 0, 1) : H.borne(v, -20, 20); contracter(t); ev.target.value = t[c].toFixed(3); etat.nom = 'Ma fougère'; relancer(false); dessinerGuides(); memoriser(); }
        })));
        plus.append(bloc);
      });
      corps.append(plus);
      return corps;
    }

    ctx.outils([
      { nom: 'Règles', faire: () => ctx.feuille('La fougère aux quatre gestes', reglages()) },
      { nom: 'Triangles', actif: true, faire: (b) => { poignees = !poignees; b.classList.toggle('actif', poignees); dessinerGuides(); } },
      { nom: 'Toute la plante', faire: () => { etat.adresse = ''; relancer(true); dessinerGuides(); } },
      { nom: 'À la planche', faire: () => ctx.confier({ moteur: 'fougere', nom: etat.nom, etat: H.copie(etat) }) },
      { nom: 'Image', faire: () => ctx.exporter(canvas, 'fougere.png') }
    ]);

    function boucle() {
      raf = requestAnimationFrame(boucle);
      if (!nuage) return;
      if (compare) {
        if (!sale) return;
        const c = canvas.getContext('2d'), W = canvas.width, Ht = canvas.height;
        compare.forEach((im, i) => c.drawImage(im, im.width / 4, 0, im.width / 2, im.height, i * W / 2, 0, W / 2, Ht));
        c.fillStyle = 'rgba(240,232,215,.6)'; c.fillRect(W / 2 - 1, 0, 2, Ht);
        sale = false; return;
      }
      if (!affine && nuage.total >= 6000000 && performance.now() - repos > 800) affiner();
      else if (!affine && nuage.total < 6000000) {
        const t0 = performance.now();
        do tirer(etatTirage, etat, nuage, lignes, 20000); while (performance.now() - t0 < 8 && nuage.total < 6000000);
        images++; if (images <= 3 || images % 5 === 0 || nuage.total >= 6000000) sale = true;
      }
      if (sale) { nuage.developper(img, { exposition: 1.1 }); canvas.getContext('2d').putImageData(img, 0, 0); sale = false; }
    }

    const obs = new ResizeObserver(() => { dimensionner(); dessinerGuides(); });
    obs.observe(ctx.scene);
    dimensionner(); dessinerGuides(); boucle();
    ctx.note('Tire un sommet du triangle coloré : toute la plante change. Touche une feuille pour suivre sa lignée.');
    return {
      demonter() { cancelAnimationFrame(raf); obs.disconnect(); memoriser(); },
      etat: () => H.copie(etat)
    };
  }

  H.fougere = { PRESETS, peindre, cadre, tirer, depart, etatDe };
  H.ateliers.inscrire({
    id: 'fougere', nom: 'La fougère', sous: 'quatre gestes', monter,
    specimen(etat, canvas) { peindre(etat, canvas, { masque: true, recadrer: true, exposition: 5, gamma: 3.4 }); }
  });
})(window);
