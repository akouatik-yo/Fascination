/* L'Herbier de l'infini — fr-papier.js : la papeterie des replis.
   Dragon de Heighway (vrai dépliage : la moitié neuve pivote de 0 à 90°), flocon de Koch, courbe de Hilbert,
   et une règle à inventer (grammaire de Lindenmayer lue par une tortue). Toutes les courbes sont calculées. */
(function (g) {
  'use strict';
  const H = g.HERB;
  const PI = Math.PI;
  const MAXI = 40000; /* segments au plus : au-delà, la génération n'est pas proposée */

  const COURBES = {
    dragon: { nom: 'Dragon de Heighway', note: 'une bande pliée qu’on rouvre', gen: 11, max: 15 },
    koch: { nom: 'Flocon de Koch', note: 'une bordure qui se cisèle', axiome: 'F++F++F', regle: 'F-F++F-F', angle: 60, gen: 4, max: 7 },
    hilbert: { nom: 'Courbe de Hilbert', note: 'une ligne qui remplit le carré', axiome: 'X', regles: { X: '+YF-XFX-FY+', Y: '-XF+YFY+FX-' }, angle: 90, gen: 5, max: 7 },
    libre: { nom: 'Ma règle', note: 'change le motif, tout change', axiome: 'F', gen: 4, max: 6 }
  };
  const MATIERES = {
    encre: { nom: 'Encre', fond: '#eee6d2', trait: '#1d2f3f', teintes: ['#1d2f3f', '#2f5d6e', '#7a3b2e', '#8a6a1f'], ep: 2.2 },
    decoupe: { nom: 'Découpe', fond: '#274a63', trait: '#f4ecd8', teintes: ['#f4ecd8', '#ffd9a0', '#c8ecdf', '#f3c0c8'], ep: 3.2, ombre: true },
    gravure: { nom: 'Gravure', fond: '#1b1c19', trait: '#d8bd7c', teintes: ['#d8bd7c', '#b98a4a', '#e9ddb4', '#8fae93'], ep: 1.3 },
    lumiere: { nom: 'Fil lumineux', fond: '#040914', trait: '#8fe8ff', teintes: ['#8fe8ff', '#b69cff', '#ff9ec7', '#ffd27a'], ep: 1.6, lueur: true }
  };
  const etatDe = (id) => {
    const c = COURBES[id];
    return { courbe: id, gen: c.gen, matiere: 'encre', couleur: 1, motif: 'F+F--F+F', angle: id === 'libre' ? 60 : c.angle || 90, echelle: 1 };
  };

  function developper(axiome, regles, gen) {
    let s = axiome;
    for (let n = 0; n < gen; n++) {
      let o = '';
      for (const ch of s) o += regles[ch] === undefined ? ch : regles[ch];
      if (o.length > 400000) return null;
      s = o;
    }
    return s;
  }
  /* la tortue : renvoie des traits séparés (les crochets font des branches) */
  function tortue(s, angle, echelle) {
    const rad = angle * PI / 180, pile = [], brins = [[0, 0]];
    let x = 0, y = 0, a = 0, pas = 1, n = 0, brin = brins[0];
    for (const ch of s) {
      if (ch === 'F') { x += Math.cos(a) * pas; y += Math.sin(a) * pas; brin.push(x, y); if (++n >= MAXI) break; }
      else if (ch === '+') a += rad;
      else if (ch === '-') a -= rad;
      else if (ch === '[') { pile.push([x, y, a, pas]); pas *= echelle; }
      else if (ch === ']' && pile.length) { [x, y, a, pas] = pile.pop(); brin = [x, y]; brins.push(brin); }
    }
    return { brins, segments: n };
  }
  /* dragon : la génération n est la précédente suivie d'elle-même, pivotée autour de son bout ; ouverture 0→1 */
  function dragon(gen, ouverture) {
    let p = [0, 0, 1, 0];
    for (let g2 = 1; g2 <= gen; g2++) {
      const t = (g2 === gen ? ouverture : 1) * PI / 2;
      const c = Math.cos(-t), s = Math.sin(-t), n = p.length, ex = p[n - 2], ey = p[n - 1];
      const q = p.slice();
      for (let i = n - 4; i >= 0; i -= 2) {
        const dx = p[i] - ex, dy = p[i + 1] - ey;
        q.push(ex + c * dx - s * dy, ey + s * dx + c * dy);
      }
      p = q;
    }
    for (let i = 0; i < p.length; i += 2) { const x = p[i]; p[i] = -p[i + 1]; p[i + 1] = x; }
    return { brins: [p], segments: p.length / 2 - 1 };
  }
  function tracer(etat, gen, ouverture) {
    if (etat.courbe === 'dragon') return dragon(gen, ouverture == null ? 1 : ouverture);
    const c = COURBES[etat.courbe];
    const regles = etat.courbe === 'libre' ? { F: etat.motif } : c.regles || { F: c.regle };
    let s = null, g2 = gen;
    while (s === null) s = developper(c.axiome, regles, g2--);
    return tortue(s, etat.courbe === 'libre' ? etat.angle : c.angle, etat.echelle);
  }
  function boite(t) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const b of t.brins) for (let i = 0; i < b.length; i += 2) {
      if (b[i] < x0) x0 = b[i]; if (b[i] > x1) x1 = b[i];
      if (b[i + 1] < y0) y0 = b[i + 1]; if (b[i + 1] > y1) y1 = b[i + 1];
    }
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, l: x1 - x0 || 1, h: y1 - y0 || 1 };
  }

  /* dessine le tracé ; part = fraction du parcours montrée ; vue = {cx, cy, k (pixels par unité)} */
  function dessiner(c, t, vue, o) {
    const W = c.canvas.width, Ht = c.canvas.height, M = o.matiere;
    let reste = Math.ceil(t.segments * (o.part == null ? 1 : o.part)), fait = 0;
    const X = (x) => W / 2 + (x - vue.cx) * vue.k, Y = (y) => Ht / 2 - (y - vue.cy) * vue.k;
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.lineWidth = o.epaisseur;
    if (M.ombre) { c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = o.epaisseur * 2; c.shadowOffsetY = o.epaisseur; }
    /* par paquets : une teinte par paquet, et la lueur se fait en repassant plus large et transparent */
    const passes = M.lueur ? [[3.6, 0.18], [1, 1]] : [[1, 1]];
    const PAQUETS = 96, lot = Math.max(1, Math.ceil(t.segments / PAQUETS));
    for (const [large, alpha] of passes) {
      c.lineWidth = o.epaisseur * large; c.globalAlpha = alpha;
      let r = reste; fait = 0;
      for (const b of t.brins) {
        let i = 0;
        const n = b.length / 2 - 1;
        while (i < n && r > 0) {
          const m = Math.min(lot, n - i, r);
          c.strokeStyle = o.couleur ? melange(M.teintes, fait / Math.max(1, t.segments)) : M.trait;
          c.beginPath();
          c.moveTo(X(b[i * 2]), Y(b[i * 2 + 1]));
          for (let j = i + 1; j <= i + m; j++) c.lineTo(X(b[j * 2]), Y(b[j * 2 + 1]));
          c.stroke();
          i += m; r -= m; fait += m;
        }
      }
    }
    c.globalAlpha = 1; c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
  }
  function melange(teintes, u) {
    const x = Math.min(0.999, u) * (teintes.length - 1), k = x | 0, f = x - k;
    const a = H.hexRgb(teintes[k]), b = H.hexRgb(teintes[k + 1]);
    return 'rgb(' + a.map((v, i) => Math.round(255 * (v * (1 - f) + b[i] * f))).join(',') + ')';
  }

  function peindre(etat, canvas, o) {
    const t = tracer(etat, etat.gen), b = boite(t), W = canvas.width, Ht = canvas.height;
    const vue = { cx: b.cx, cy: b.cy, k: Math.min(W / b.l, Ht / b.h) * 0.9 };
    const c = canvas.getContext('2d');
    const masque = o && o.masque;
    const M = masque ? { trait: '#fff', teintes: ['#fff', '#fff'] } : MATIERES[etat.matiere];
    if (!masque) { c.fillStyle = M.fond; c.fillRect(0, 0, W, Ht); }
    dessiner(c, t, vue, { matiere: M, epaisseur: masque ? Math.max(2.4, Math.min(W / 90, vue.k * 0.4)) : Math.max(1.1, Math.min(W / 150, vue.k * 0.32)), couleur: !masque && etat.couleur });
  }

  function monter(ctx, initial) {
    let etat = Object.assign(etatDe('dragon'), initial ? H.copie(initial) : H.stock.lire('papier', null) || {});
    const canvas = H.h('canvas', { class: 'plein', 'aria-label': 'La courbe' });
    ctx.scene.append(canvas);
    let t = null, vue = null, part = 0, ouv = 0, anime = true, continu = false, attente = 0, raf = 0, prec = 0, sale = true;
    const maxi = () => COURBES[etat.courbe].max;
    const memoriser = () => H.stock.ecrire('papier', etat);

    function cadrer() { const b = boite(tracer(etat, etat.gen)); vue = { cx: b.cx, cy: b.cy, k: Math.min(canvas.width / b.l, canvas.height / b.h) * 0.86, base: 0 }; vue.base = vue.k; sale = true; }
    function calculer(animer) {
      anime = animer; part = animer ? 0 : 1; ouv = animer ? 0 : 1; attente = 0;
      t = tracer(etat, etat.gen, etat.courbe === 'dragon' ? ouv : 1);
      sale = true; legende();
    }
    function legende() {
      ctx.note(COURBES[etat.courbe].nom + ' — pli ' + etat.gen + ', ' + (tracer(etat, etat.gen).segments).toLocaleString('fr-FR') + ' segments.');
    }
    function generation(n, garderVue) {
      n = H.borne(n, 0, maxi());
      if (n === etat.gen) return ctx.toast(n ? 'C’est le dernier pli que je peux tracer finement' : 'C’est le tout premier trait');
      /* l'échelle de la courbe change d'une génération à l'autre : on raccorde la vue sur les boîtes englobantes */
      const a = boite(tracer(etat, etat.gen));
      etat.gen = n;
      if (garderVue) { const b = boite(tracer(etat, n)); const q = Math.hypot(b.l, b.h) / Math.hypot(a.l, a.h); vue.cx = b.cx + (vue.cx - a.cx) * q; vue.cy = b.cy + (vue.cy - a.cy) * q; vue.k /= q; vue.base /= q; }
      else cadrer();
      calculer(!garderVue); memoriser(); ctx.son('papier');
    }
    function choisir(id) { const m = etat.matiere; etat = Object.assign(etatDe(id), { matiere: m }); cadrer(); calculer(true); memoriser(); ctx.son('papier'); }

    H.gestes(canvas, {
      glisser(dx, dy) { vue.cx -= dx * canvas.echelleCss / vue.k; vue.cy += dy * canvas.echelleCss / vue.k; sale = true; },
      pincer(f, x, y, rot, dx, dy) {
        const e = canvas.echelleCss, ux = x * e - canvas.width / 2, uy = y * e - canvas.height / 2;
        const mx = vue.cx + ux / vue.k, my = vue.cy - uy / vue.k;
        vue.k = H.borne(vue.k * f, vue.base * 0.4, vue.base * 80);
        vue.cx = mx - ux / vue.k - dx * e / vue.k; vue.cy = my + uy / vue.k + dy * e / vue.k;
        sale = true;
      },
      fin() {
        /* de près, le pli suivant apparaît */
        if (etat.gen < maxi() && vue.k > vue.base * (etat.courbe === 'dragon' ? 2.6 : 3.5)) { generation(etat.gen + 1, true); vue.base = vue.k; ctx.toast('Détail résolu : pli ' + etat.gen); }
      },
      toucher() { if (part < 1 || ouv < 1) { part = ouv = 1; anime = false; t = tracer(etat, etat.gen); sale = true; } else calculer(true); }
    });

    function reglages() {
      const corps = H.h('div', null);
      corps.append(H.h('p', null, 'Chaque pli remplace chaque segment par un petit motif. Recommencé quelques fois, un trait devient un paysage.'));
      corps.append(ctx.cartes(Object.entries(COURBES).map(([id, c]) => ({ titre: c.nom, note: c.note, actif: id === etat.courbe, choisir: () => { choisir(id); ctx.fermerFeuille(); } }))));
      corps.append(H.h('h3', null, 'Matière du trait'));
      const ids = Object.keys(MATIERES);
      corps.append(ctx.segments(ids.map((i) => MATIERES[i].nom), ids.indexOf(etat.matiere), (i) => { etat.matiere = ids[i]; sale = true; memoriser(); }));
      corps.append(ctx.bascule('Colorer le parcours, du début à la fin', !!etat.couleur, (v) => { etat.couleur = v ? 1 : 0; sale = true; memoriser(); }));
      corps.append(H.h('h3', null, 'Inventer une règle'));
      corps.append(H.h('p', { class: 'petit' }, 'F avance, + et − tournent, [ ] ouvrent et ferment une branche. Exemple de plante : F[+F]F[-F]F avec 25°.'));
      const motif = H.h('input', { type: 'text', value: etat.motif, maxlength: 40, spellcheck: 'false', autocapitalize: 'characters' });
      const angle = H.h('input', { type: 'number', min: 5, max: 175, value: etat.angle });
      const ech = H.h('input', { type: 'number', min: 0.3, max: 1.2, step: 0.05, value: etat.echelle });
      corps.append(H.h('label', { class: 'ligne' }, 'Motif qui remplace F', motif), H.h('label', { class: 'ligne' }, 'Angle (°)', angle), H.h('label', { class: 'ligne' }, 'Taille des branches', ech));
      corps.append(H.h('div', { class: 'rang' }, H.h('button', { onclick: () => {
        const m = motif.value.toUpperCase().replace(/−/g, '-').replace(/[^F+\-\[\]]/g, ''), a = parseFloat(angle.value), e = parseFloat(ech.value);
        let prof = 0; for (const ch of m) { if (ch === '[') prof++; if (ch === ']') prof--; if (prof < 0) break; }
        if ((m.match(/F/g) || []).length < 2 || prof !== 0 || !(a >= 5 && a <= 175) || !(e >= 0.3 && e <= 1.2)) return ctx.toast('Il faut au moins deux F, des crochets par paires, un angle de 5 à 175°');
        Object.assign(etat, { courbe: 'libre', motif: m, angle: a, echelle: e });
        const nf = (m.match(/F/g) || []).length;
        etat.gen = Math.max(1, Math.min(5, Math.floor(Math.log(8000) / Math.log(nf))));
        cadrer(); calculer(true); memoriser(); ctx.fermerFeuille();
      } }, 'Tracer ma règle')));
      return corps;
    }

    ctx.outils([
      { nom: 'Courbes', faire: () => ctx.feuille('La papeterie des replis', reglages()) },
      { nom: 'Pli −', faire: () => { continu = false; generation(etat.gen - 1); } },
      { nom: 'Pli +', faire: () => { continu = false; generation(etat.gen + 1); } },
      { nom: 'Naissance', faire: (b) => { continu = !continu; b.classList.toggle('actif', continu); if (continu) { etat.gen = 0; cadrer(); calculer(true); } } },
      { nom: 'À la planche', faire: () => ctx.confier({ moteur: 'papier', nom: COURBES[etat.courbe].nom, etat: H.copie(etat) }) },
      { nom: 'Image', faire: () => ctx.exporter(canvas, 'pliage.png') }
    ]);

    function boucle(ms) {
      raf = requestAnimationFrame(boucle);
      const dt = Math.min(0.05, (ms - (prec || ms)) / 1000); prec = ms;
      if (!vue) return;
      if (anime) {
        if (etat.courbe === 'dragon') { part = 1; ouv = Math.min(1, ouv + dt / 2.4); t = dragon(etat.gen, ouv < 0.5 ? 2 * ouv * ouv : 1 - 2 * (1 - ouv) * (1 - ouv)); if (ouv >= 1) anime = false; }
        else { part = Math.min(1, part + dt / 3); if (part >= 1) anime = false; }
        sale = true;
      } else if (continu) {
        attente += dt;
        if (attente > 1) { if (etat.gen < Math.min(maxi(), etat.courbe === 'dragon' ? 13 : 6)) { etat.gen++; if (etat.courbe !== 'dragon') cadrer(); else cadrerDoux(); calculer(true); ctx.son('papier'); } else continu = false; }
      }
      if (!sale) return;
      sale = false;
      const c = canvas.getContext('2d'), M = MATIERES[etat.matiere];
      c.fillStyle = M.fond; c.fillRect(0, 0, canvas.width, canvas.height);
      const e = canvas.echelleCss;
      const ep = H.borne(vue.k * 0.3 / (etat.courbe === 'libre' ? 1.6 : 1), 1, M.ep * e * 1.6);
      dessiner(c, t, vue, { matiere: M, epaisseur: ep, couleur: etat.couleur, part });
    }
    function cadrerDoux() { cadrer(); }
    const obs = new ResizeObserver(() => { if (H.toile(canvas, 1500000) || !vue) { cadrer(); if (!t) calculer(true); sale = true; } });
    obs.observe(ctx.scene);
    H.toile(canvas, 1500000); cadrer(); calculer(!initial); boucle(performance.now());
    return {
      demonter() { cancelAnimationFrame(raf); obs.disconnect(); memoriser(); },
      etat: () => H.copie(etat)
    };
  }

  H.papier = { COURBES, etatDe, peindre, tracer };
  H.ateliers.inscrire({
    id: 'papier', nom: 'La papeterie', sous: 'plis et courbes', monter,
    specimen(etat, canvas) { peindre(Object.assign(etatDe(etat.courbe || 'dragon'), etat), canvas, { masque: true }); }
  });
})(window);
