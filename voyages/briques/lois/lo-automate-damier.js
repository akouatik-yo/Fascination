/* L'Aquarium des lois minuscules · le damier : Wireworld sur une plaque de verre et de cuivre (banc « damier »).
   Les montages viennent de lo-circuits.js. La « sortie lue » est relevée dans l'état du moteur, génération par
   génération : rien n'est calculé à côté. En portrait, le montage est tourné d'un quart de tour (la loi ne change
   pas : elle traite pareil les huit directions) et le courant descend.
   Au doigt : le fil suit le doigt (diagonales comprises), l'étincelle part dans le sens du glissé, les pièces
   s'accrochent au bout des fils. */
(function (LO) {
  'use strict';
  const A = (LO.automate = LO.automate || {});
  const L = 384, NB = 6, NADD = 4;

  const DEPARTS = [
    { id: 'ville', nom: 'La ville de cuivre', phrase: 'Des manèges, des horloges et des portes à perte de vue.', vitesse: 12 },
    { id: 'add', nom: 'L’additionneur', phrase: 'Pose deux nombres : le cuivre les additionne, retenue comprise.', vitesse: 45 },
    { id: 'carrousel', nom: 'Le carrousel', phrase: 'Des manèges d’électrons et une porte nourrie par deux horloges.', vitesse: 10 },
    { id: 'demi', nom: 'Le demi-additionneur', phrase: 'Six additions d’un chiffre : une somme, une retenue.', vitesse: 12 },
    { id: 'xou', nom: 'La porte OU exclusif', phrase: 'Une entrée, ou l’autre, mais pas les deux.', vitesse: 9 },
    { id: 'et', nom: 'La porte ET', phrase: 'Il faut les deux à la fois.', vitesse: 9 },
    { id: 'ou', nom: 'La porte OU', phrase: 'Une entrée suffit.', vitesse: 9 },
    { id: 'etnon', nom: 'La porte ET-NON', phrase: 'A passe, sauf si B arrive en même temps.', vitesse: 9 },
    { id: 'diode', nom: 'La diode', phrase: 'Un sens seulement.', vitesse: 9 },
    { id: 'boucle', nom: 'L’horloge', phrase: 'Un tour, une impulsion.', vitesse: 8 },
    { id: 'page', nom: 'L’établi vide', phrase: 'Du verre nu : trace tes fils, pose tes pièces.', vitesse: 10 },
  ];
  const BITS = { A: [1, 1, 0, 1, 0, 1], B: [1, 0, 0, 1, 1, 0] };
  const BITS_ADD = { A: [1, 1, 0, 1], B: [0, 1, 1, 0] };   /* 11 + 6 */

  /* quart de tour : le courant qui allait vers la droite descend */
  const tourne = (M, x, y) => (M.q ? [M.h - 1 - y, x] : [x, y]);
  const monter = (id, bits) => (id === 'carrousel' ? LO.circuits.carrousel()
    : id === 'add' ? LO.circuits.additionneur(bits || BITS_ADD, { n: NADD })
      : LO.circuits.monter(id, bits || BITS, { n: NB, sortie: 26 }));
  const retards = (id) => (id === 'carrousel' || id === 'boucle' ? [] : LO.circuits.retards(id, id === 'add' ? { n: NADD } : { n: NB, sortie: 26 }));

  /* le relevé : sa hauteur (avec la phrase ou l'addition qui l'accompagne) */
  const hautReleve = (M) => {
    if (!M || !M.entrees.length) return 0;
    if (M.id === 'add') return 3 * 28 + 92;
    return (M.id === 'diode' ? 3 : 2 + M.sorties.length) * 28 + 46;
  };
  /* écran couché et bas : le relevé passe à droite et le montage prend toute la hauteur */
  const COTE = 356;
  const aCote = (t, M) => !!(M && M.entrees.length && t.l >= 640 && t.l > t.h * 1.3 && t.h < 640);
  /* le cadrage : le montage entier entre ce que couvre l'interface et le relevé ; le banc se charge des marges */
  function ajuster(api) {
    const M = api.montage, t = api.taille, m = api.moteur;
    if (!M) return;
    if (M.id === 'ville' || M.id === 'page') {
      api.vue.cx = m.l / 2; api.vue.cy = m.h / 2;
      api.vue.zoom = M.id === 'page' ? 12 : Math.max(t.l / m.l, t.h / m.h);
      return;
    }
    const c = M.cadre || { x: 0, y: 0, l: M.l, h: M.h };
    const cx0 = M.q ? M.h - c.y - c.h : c.x, cy0 = M.q ? c.x : c.y, l = M.q ? c.h : c.l, h = M.q ? c.l : c.h, g = api.marges();
    const cote = aCote(t, M) ? COTE : 0, releveH = cote ? 0 : hautReleve(M), noms = M.entrees.length ? 48 : 16;
    /* de la place pour les noms des bandes et des points de lecture, à côté du fil */
    const large = (M.entrees.length && M.id !== 'diode' ? t.l - (M.q ? 130 : 110) : t.l - 20) - cote;
    api.vue.zoom = Math.max(1.5, Math.min(22, large / l, (t.h - g.haut - g.bas - releveH - noms - 8) / h));
    api.vue.cx = M.x0 + cx0 + l / 2 + cote / 2 / api.vue.zoom;
    api.vue.cy = M.y0 + cy0 + h / 2 + (releveH - noms) / 2 / api.vue.zoom;
  }

  function charger(api, id, bits) {
    const m = api.moteur, t = api.taille;
    let M;
    if (id === 'ville' || id === 'page') {
      const g = id === 'page' ? { l: L, h: L } : LO.automate.grille(t.l, t.h, 4);
      m.redimensionner(g.l, g.h); m.regler('bord', 'mort');
      M = id === 'page' ? { id, l: g.l, h: g.h, cellules: [], entrees: [], sorties: [], n: 0, bits: {} } : LO.circuits.ville(g.l, g.h, api.etat.graine);
      M.q = 0; M.x0 = 0; M.y0 = 0;
    } else {
      M = monter(id, bits);
      M.q = t.h > t.l * 1.15 ? 1 : 0;
      const l = M.q ? M.h : M.l, h = M.q ? M.l : M.h;
      const gl_ = Math.max(L, Math.ceil((l + 320) / 32) * 32), gh = Math.max(L, h + 40);   /* le bord du monde reste hors champ */
      m.redimensionner(gl_, gh); m.regler('bord', 'mort');
      M.x0 = Math.floor((gl_ - l) / 2); M.y0 = Math.floor((gh - h) / 2);
    }
    m.poser(M.cellules.map(([x, y, s]) => { const p = tourne(M, x, y); return [p[0] + M.x0, p[1] + M.y0, s]; }));
    M.retards = M.sorties.length ? retards(id) : [];
    M.lu = M.sorties.map(() => []);
    M.dernier = M.sorties.map(() => -1e9);
    api.montage = M;
    api.oublierTraces();
  }

  function appliquer(api, id) {
    const d = DEPARTS.find((x) => x.id === id) || DEPARTS[0];
    charger(api, d.id);
    api.etat.vitesse = d.vitesse;
    ajuster(api);
  }

  /* génération par génération tant qu'un montage attend sa lecture */
  function pas(api, n) {
    const m = api.moteur, M = api.montage;
    if (!M || !M.sorties.length) { m.pas(n); return; }
    while (n-- > 0) {
      m.pas(1);
      M.sorties.forEach((s, k) => {
        const p = tourne(M, s.x, s.y);
        if (m.lire(M.x0 + p[0], M.y0 + p[1], 1, 1)[0] !== 1) return;
        M.dernier[k] = m.generation;
        if (M.retards[k] !== undefined) {
          const i = Math.round((m.generation - M.retards[k]) / M.periode);
          if (i >= 0 && i < (s.nbits || M.n)) M.lu[k][i] = m.generation;   /* quand il a été lu : en remontant le temps, il s'efface */
        }
      });
    }
  }
  /* le chiffre i de la sortie k : 1 lu, 0 (son instant est passé sans impulsion), ou null (pas encore) */
  function chiffre(api, k, i) {
    const M = api.montage, gen = api.moteur.generation;
    if (M.lu[k][i] && M.lu[k][i] <= gen) return 1;
    const fin = M.retards[k] !== undefined ? M.retards[k] + i * M.periode + 2 : M.l + i * M.periode + 40;
    return gen > fin ? 0 : null;
  }
  const valeur = (bits) => bits.reduce((v, b, i) => v + (b ? 1 << i : 0), 0);
  function resultat(api) {
    const M = api.montage, bits = [];
    for (let i = 0; i <= M.n; i++) { const c = chiffre(api, 0, i); if (c === null) return null; bits.push(c); }
    return valeur(bits);
  }

  /* ── ce qui s'écrit par-dessus la plaque : noms des bandes, points de lecture, et le relevé ── */
  function etiquette(sc, x, y, texte, couleur) {
    sc.font = '700 13px "Voyages Sans", system-ui, sans-serif';
    const w = sc.measureText(texte).width + 10;
    sc.fillStyle = 'rgba(2,14,18,.82)'; sc.strokeStyle = couleur || 'rgba(160,220,225,.4)'; sc.lineWidth = 1;
    sc.beginPath(); sc.rect(x - w / 2, y - 12, w, 24); sc.fill(); sc.stroke();
    sc.fillStyle = couleur || '#d9f2f2'; sc.textAlign = 'center'; sc.textBaseline = 'middle'; sc.fillText(texte, x, y + 0.5);
  }
  const TEINTE = { A: '#8ff0ff', B: '#ffd089' };
  function releve(api) {
    const M = api.montage;
    if (!M || !M.entrees.length) return null;
    const t = api.taille, g = api.marges();
    if (M.id === 'add') {
      /* écriture ordinaire : le plus grand poids à gauche */
      const rangs = [{ nom: 'A', bits: M.bits.A, saisie: true }, { nom: 'B', bits: M.bits.B, saisie: true }, { nom: 'lu', k: 0 }];
      const c = Math.min(34, (t.l - 110) / (M.n + 1)), larg = 70 + c * (M.n + 1);
      return { rangs, c, marge: 70, nb: M.n + 1, poids: true, x: aCote(t, M) ? t.l - (COTE + larg) / 2 : (t.l - larg) / 2, y: t.h - g.bas - 3 * 28 - 12, larg };
    }
    const voies = [...new Set(M.entrees.map((e) => e.voie))];
    const rangs = voies.map((v) => ({ nom: v, bits: M.bits[v], saisie: true }));
    if (M.id !== 'diode') M.sorties.forEach((s, k) => rangs.push({ nom: s.nom, k }));
    else M.sorties.forEach((s, k) => rangs.push({ nom: k ? 'contresens' : 'passé', k }));
    const c = Math.min(30, (t.l - 130) / M.n), larg = 100 + c * M.n;
    return { rangs, c, marge: 100, nb: M.n, x: aCote(t, M) ? t.l - (COTE + larg) / 2 : (t.l - larg) / 2, y: t.h - g.bas - rangs.length * 28 - 10, larg };
  }
  /* la colonne (à l'écran) du chiffre i : dans l'addition, le poids 1 est à droite */
  const colonne = (R, i) => (R.poids ? R.nb - 1 - i : i);

  function scene(api, sc) {
    const M = api.montage;
    if (!M) return;
    const m = api.moteur, E = (x, y) => { const p = tourne(M, x, y); return api.versEcran(M.x0 + p[0] + 0.5, M.y0 + p[1] + 0.5); };
    /* le nom de chaque bande, au bout ; une sur deux un peu plus loin pour qu'ils ne se touchent pas */
    if (M.id !== 'diode') M.entrees.forEach((e, i) => {
      const serre = i % 2 && api.vue.zoom * (M.q ? 5 : 6) < (M.q ? 30 : 24);   /* bandes voisines : un nom sur deux plus loin */
      const a = E(M.cadre ? M.cadre.x + 4 : 1, e.y), d = Math.max(16, api.vue.zoom * 2.5) + (serre ? 24 : 0);
      etiquette(sc, a.px - (M.q ? 0 : d), a.py - (M.q ? d : 0), e.voie, TEINTE[e.voie]);
    });
    if (M.id === 'diode') for (const e of M.entrees) { const a = E(M.q ? 8 : 14, e.y); etiquette(sc, a.px + (M.q ? 0 : 20), a.py - (M.q ? 0 : 26), e.nom, 'rgba(200,235,235,.8)'); }
    M.sorties.forEach((s, k) => {
      const a = E(s.x, s.y), recent = m.generation >= M.dernier[k] && m.generation - M.dernier[k] < 6, z = api.vue.zoom;
      sc.beginPath(); sc.arc(a.px, a.py, Math.max(7, z * 1.1), 0, 7);
      sc.strokeStyle = recent ? '#d8fff6' : 'rgba(160,230,225,.55)'; sc.lineWidth = recent ? 2.5 : 1.2; sc.stroke();
      if (M.id !== 'diode' && M.id !== 'carrousel') {
        const nom = M.id === 'add' ? 'sortie' : s.nom, teinte = recent ? '#bfffee' : 'rgba(160,230,225,.6)';
        if (M.q) etiquette(sc, a.px + Math.max(42, z * 5), a.py, nom, teinte);
        else etiquette(sc, a.px, a.py - Math.max(24, z * 2.6), nom, teinte);
      }
    });
    const R = releve(api);
    if (!R) return;
    const hautAdd = M.id === 'add' ? 58 : 0;
    sc.fillStyle = 'rgba(2,12,18,.88)'; sc.strokeStyle = 'rgba(150,225,225,.22)'; sc.lineWidth = 1;
    sc.beginPath(); sc.rect(R.x - 8, R.y - 8 - hautAdd, R.larg + 16, R.rangs.length * 28 + 12 + hautAdd); sc.fill(); sc.stroke();
    if (M.id === 'add') {
      /* l'addition en grand : le résultat est celui qu'on LIT dans le fil */
      const va = valeur(M.bits.A), vb = valeur(M.bits.B), r = resultat(api), cx = R.x + R.larg / 2, y = R.y - 36;
      sc.textBaseline = 'middle'; sc.textAlign = 'center'; sc.font = '700 30px "Voyages Serif", Georgia, serif';
      const morceaux = [[String(va), TEINTE.A], ['+', '#cfeeee'], [String(vb), TEINTE.B], ['=', '#cfeeee'], [r === null ? '…' : String(r), '#ffffff']];
      const larg = morceaux.map(([t]) => Math.max(sc.measureText(t).width, 22)), total = larg.reduce((a, b) => a + b, 0) + 4 * 16;
      let x = cx - total / 2;
      morceaux.forEach(([t, c], i) => { sc.fillStyle = c; sc.fillText(t, x + larg[i] / 2, y); x += larg[i] + 16; });
    }
    R.rangs.forEach((r, j) => {
      const y = R.y + j * 28 + 12;
      sc.font = '700 13px "Voyages Sans", system-ui, sans-serif'; sc.textAlign = 'left'; sc.textBaseline = 'middle';
      sc.fillStyle = r.saisie ? TEINTE[r.nom] : '#bfffee'; sc.fillText(r.nom, R.x + 4, y);
      for (let i = 0; i < R.nb; i++) {
        if (r.saisie && i >= r.bits.length) continue;
        const x = R.x + R.marge + colonne(R, i) * R.c + R.c / 2;
        const v = r.saisie ? r.bits[i] : chiffre(api, r.k, i);
        if (r.saisie) { sc.strokeStyle = 'rgba(160,220,225,.28)'; sc.strokeRect(x - R.c / 2 + 2, y - 11, R.c - 4, 22); }
        sc.textAlign = 'center';
        sc.fillStyle = v === null ? 'rgba(190,230,230,.35)' : v ? (r.saisie ? TEINTE[r.nom] : '#ffffff') : 'rgba(200,230,230,.6)';
        sc.font = (v ? '700 ' : '400 ') + '15px "Voyages Sans", system-ui, sans-serif';
        sc.fillText(v === null ? '·' : String(v), x, y);
      }
    });
    sc.font = '400 12px "Voyages Sans", system-ui, sans-serif'; sc.textAlign = 'center'; sc.fillStyle = 'rgba(200,232,232,.65)';
    sc.fillText(M.id === 'add' ? 'Touche un 0 ou un 1 (8, 4, 2, 1). La retenue fait le tour.' : 'Touche un chiffre de A ou de B : le montage repart.', R.x + R.larg / 2, R.y - 20 - hautAdd);
  }
  /* toucher un chiffre du relevé : on réécrit la bande et le montage repart (c'est dit à l'écran).
     Sur la ville, un toucher n'importe où lance une étincelle sur le fil le plus proche. */
  function toucher(api, g, p) {
    const M = api.montage, R = releve(api);
    if (M && M.id === 'ville') {
      const tete = cuivreProche(api.moteur, g, 12);
      if (!tete) return;
      api.avantDeModifier(); api.moteur.poser([[tete[0], tete[1], 1]]); api.action();
      api.ctx.son.jouer('clic', { force: 0.6 });
      return;
    }
    if (!R) return;
    const j = Math.floor((p.py - R.y + 2) / 28), col = Math.floor((p.px - R.x - R.marge) / R.c);
    const r = R.rangs[j], i = R.poids ? R.nb - 1 - col : col;
    if (!r || !r.saisie || i < 0 || i >= r.bits.length) return;
    const bits = { A: M.bits.A.slice(), B: M.bits.B.slice() };
    bits[r.nom][i] = 1 - bits[r.nom][i];
    charger(api, M.id, bits); api.neuf(); api.ctx.son.jouer('clic', { force: 0.4 });
  }

  /* ── l'étincelle : un toucher l'allume (elle part de tous côtés) ; un glissé lui donne un sens ── */
  function cuivreProche(m, g, rayon) {
    const x0 = Math.floor(g.x) - rayon, y0 = Math.floor(g.y) - rayon, c = 2 * rayon + 1, v = m.lire(x0, y0, c, c);
    let best = null, bd = 1e9;
    for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) {
      if (v[j * c + i] !== 3) continue;
      const d = (x0 + i + 0.5 - g.x) ** 2 + (y0 + j + 0.5 - g.y) ** 2;
      if (d < bd) { bd = d; best = [x0 + i, y0 + j]; }
    }
    return best;
  }
  function etincelle(api, a, b) {
    const m = api.moteur, tete = cuivreProche(m, a, 2);
    if (!tete) { api.ctx.toast('Touche un fil de cuivre.'); return; }
    const poses = [[tete[0], tete[1], 1]];
    const vx = b.x - a.x, vy = b.y - a.y;
    if (Math.hypot(vx, vy) > 1.5) {
      /* la queue derrière la tête, du côté opposé au glissé : le courant ne peut aller que devant */
      let queue = null, best = 1e9;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = tete[0] + dx, y = tete[1] + dy;
        if ((!dx && !dy) || x < 0 || y < 0 || x >= m.l || y >= m.h || m.lire(x, y, 1, 1)[0] !== 3) continue;
        const s = (dx * vx + dy * vy) / Math.hypot(dx, dy);
        if (s < best) { best = s; queue = [x, y]; }
      }
      if (queue) poses.push([queue[0], queue[1], 2]);
    }
    m.poser(poses);
    api.ctx.son.jouer('clic', { force: 0.6 });
  }

  /* ── les accroches ── les bouts de fil (une seule voisine) dans un rectangle */
  function bouts(m, x0, y0, l, h) {
    const X0 = Math.max(0, x0 - 1), Y0 = Math.max(0, y0 - 1), X1 = Math.min(m.l, x0 + l + 1), Y1 = Math.min(m.h, y0 + h + 1);
    if (X1 - X0 < 2 || Y1 - Y0 < 2) return [];
    const ll = X1 - X0, v = m.lire(X0, Y0, ll, Y1 - Y0), out = [];
    for (let y = Math.max(y0, Y0); y < Math.min(y0 + h, Y1); y++) for (let x = Math.max(x0, X0); x < Math.min(x0 + l, X1); x++) {
      if (!v[(y - Y0) * ll + x - X0]) continue;
      let n = 0, vx = 0, vy = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const i = x + dx - X0, j = y + dy - Y0;
        if ((dx || dy) && i >= 0 && j >= 0 && i < ll && j < Y1 - Y0 && v[j * ll + i]) { n++; vx = dx; vy = dy; }
      }
      if (n === 1) out.push({ x, y, dx: -vx, dy: -vy });   /* (dx, dy) : la direction dans laquelle le fil se prolonge */
    }
    return out;
  }
  function boutProche(api, g) {
    const x = Math.floor(g.x), y = Math.floor(g.y), r = Math.max(1, Math.min(4, Math.round(14 / api.vue.zoom)));
    let best = null, bd = (r + 0.6) ** 2;
    for (const b of bouts(api.moteur, x - r, y - r, 2 * r + 1, 2 * r + 1)) {
      const d = (b.x + 0.5 - g.x) ** 2 + (b.y + 0.5 - g.y) ** 2;
      if (d < bd) { bd = d; best = [b.x, b.y]; }
    }
    return best;
  }
  /* la pièce glisse jusqu'à ce qu'un de ses branchements prolonge un bout de fil (au plus 4 cases de correction) */
  function accrocher(api, f, x, y) {
    if (!f.ports || !f.ports.length) return null;
    const R = 5, E = bouts(api.moteur, x - R, y - R, f.l + 2 * R, f.h + 2 * R);
    if (!E.length) return null;
    let choix = null, cout = 1e9;
    for (const [px, py, pdx, pdy] of f.ports) for (const e of E) {
      const face = e.dx * pdx + e.dy * pdy;
      if (face > 0) continue;                                /* un fil qui part du même côté ne peut pas se brancher */
      const sx = e.x - pdx - (x + px), sy = e.y - pdy - (y + py);
      if (Math.abs(sx) > 4 || Math.abs(sy) > 4) continue;
      const c = sx * sx + sy * sy + (face < 0 ? 0 : 6);     /* de préférence un fil qui arrive en face */
      if (c < cout) { cout = c; choix = { x: x + sx, y: y + sy }; }
    }
    if (!choix) return null;
    /* tous les branchements qui se trouvent alors joints */
    choix.liens = [];
    for (const [px, py, pdx, pdy] of f.ports) for (const e of E) if (e.x - pdx === choix.x + px && e.y - pdy === choix.y + py) choix.liens.push([e.x, e.y]);
    return choix;
  }

  function el(tag, cls, texte) { const e = document.createElement(tag); if (cls) e.className = cls; if (texte !== undefined) e.textContent = texte; return e; }
  function bibliotheque(api) {
    const racine = el('div', 'lo-bib'), grille = el('div', 'lo-bib-grille');
    racine.appendChild(el('p', '', 'Choisis un composant, puis pose-le du doigt : il s’accroche au bout des fils.'));
    for (const c of LO.circuits.composants) {
      const f = LO.circuits.composant(c.id), b = el('button'); b.type = 'button';
      b.appendChild(A.vignette(f.cellules, f.l, f.h, 176, 112, ['', '#9ff4ff', '#ff9a3c', '#c9774a']));
      b.appendChild(el('span', '', f.nom)); b.appendChild(el('small', '', f.phrase));
      b.addEventListener('click', () => { api.etat.motif = c.id; api.etat.outil = 'motif'; api.ctx.fermerFeuille(); api.ctx.toast(f.nom + ' : pose-le du doigt'); api.reglagesChanges(); });
      grille.appendChild(b);
    }
    racine.appendChild(grille);
    api.ctx.feuille('Composants', racine);
  }
  function selection(api, s, fermer) {
    const racine = el('div', 'lo-bib'), ligne = el('div', 'lo-bib-ligne');
    racine.appendChild(el('p', '', s.cellules.length + ' cases dans un cadre de ' + s.l + ' × ' + s.h + '.'));
    const bouton = (nom, fn) => { const b = el('button', '', nom); b.type = 'button'; b.addEventListener('click', () => { fn(); api.ctx.fermerFeuille(); fermer(); api.reglagesChanges(); }); ligne.appendChild(b); };
    const effacer = () => api.moteur.poser(s.cellules.map(([x, y]) => [x + s.x, y + s.y, 0]));
    const garder = () => { const r = LO.rle.rogner(s.cellules); api.etat.importe = { l: r.l, h: r.h, cellules: r.cellules }; api.etat.motif = 'importe'; api.etat.outil = 'motif'; };
    if (s.cellules.length) {
      bouton('Copier', garder);
      bouton('Déplacer', () => { garder(); api.avantDeModifier(); effacer(); api.action(); });
      bouton('Effacer', () => { api.avantDeModifier(); effacer(); api.action(); });
    }
    bouton('Annuler', () => {});
    racine.appendChild(ligne);
    api.ctx.feuille('Sélection', racine);
  }

  const PROFIL = {
    id: 'damier', type: 'wireworld', l: L, h: L, vitesse: 12, vitesseMax: 60, pasMax: 8, motifDepart: 'c-diode',
    outils: [
      { id: 'main', nom: 'Main' }, { id: 'fil', nom: 'Fil' }, { id: 'electron', nom: 'Étincelle' }, { id: 'gomme', nom: 'Gomme' },
      { id: 'motif', nom: 'Composants' }, { id: 'cadre', nom: 'Cadre' },
    ],
    ouverture(api) { appliquer(api, 'ville'); api.etat.preset = 'ville'; api.sauver(); },
    /* rotation : sans intervention de la personne, le montage est recomposé pour l'écran ; sinon on recadre */
    tourner(api) {
      const M = api.montage, t = api.taille, m = api.moteur;
      if (M && !api.etat.touche && M.id !== 'page') {
        const debout = t.h > t.l * 1.15 ? 1 : 0;
        const autre = M.id === 'ville' ? Math.abs(Math.log((t.h / t.l) / (m.h / m.l))) > 0.25 : M.q !== debout;
        if (autre) { charger(api, M.id, M.bits && M.bits.A && M.bits.A.length ? M.bits : null); api.neuf(); }
      }
      /* ville et page touchées : le centre reste celui que la personne regarde */
      const garde = M && api.etat.touche && (M.id === 'ville' || M.id === 'page') ? [api.vue.cx, api.vue.cy] : null;
      ajuster(api);
      if (garde) [api.vue.cx, api.vue.cy] = garde;
    },
    appliquer, pas, scene, toucher, bibliotheque, selection, electron: etincelle, boutProche, accrocher,
    prereglages() {
      return DEPARTS.map((d) => {
        if (!d.vignette) {
          let cellules = [], l = 72, h = 54;
          if (d.id === 'ville') cellules = LO.circuits.ville(96, 72, 7).cellules, l = 96, h = 72;
          else if (d.id !== 'page') {
            const M = monter(d.id);
            /* le cœur du montage : la porte et ses fils */
            const x0 = M.cadre ? M.cadre.x : d.id === 'carrousel' || d.id === 'boucle' ? 0 : M.sorties[0].x - 40;
            l = M.cadre ? M.cadre.l : d.id === 'carrousel' ? M.l : 52; h = Math.max(M.h, l * 0.62);
            cellules = M.cellules.filter(([x]) => x >= x0 && x < x0 + l).map(([x, y, s]) => [x - x0, y, s]);
          }
          d.vignette = A.vignette(cellules, l, h, 176, 112, ['', '#9ff4ff', '#ff9a3c', '#c9774a']).toDataURL();
        }
        return { id: d.id, nom: d.nom, phrase: d.phrase, vignette: d.vignette };
      });
    },
    etat(api) {
      const M = api.montage;
      return M ? { montage: { id: M.id, q: M.q, x0: M.x0, y0: M.y0, bits: M.bits, lu: M.lu } } : {};
    },
    restaurer(api, e) {
      if (e.moteur === undefined) return;
      api.montage = null;
      const s = e.montage;
      if (!s) return;
      const M = s.id === 'ville' || s.id === 'page' ? { id: s.id, entrees: [], sorties: [], n: 0, bits: {} } : monter(s.id, s.bits);
      Object.assign(M, { q: s.q, x0: s.x0, y0: s.y0, lu: (s.lu || []).map((v) => v.slice()), dernier: M.sorties.map(() => -1e9) });
      M.retards = M.sorties.length ? retards(s.id) : [];
      api.montage = M;
    },
    completer(api, instance) {
      /* la sortie lue (extension) : [{ nom, bits: [0|1…] }], et pour l'additionneur instance.resultat() (null tant qu'il calcule) */
      instance.sorties = () => (api.montage ? api.montage.sorties.map((s, k) => ({ nom: s.nom, bits: Array.from({ length: s.nbits || api.montage.n }, (_, i) => (chiffre(api, k, i) === 1 ? 1 : 0)) })) : []);
      instance.resultat = () => (api.montage && api.montage.id === 'add' ? resultat(api) : null);
    },
  };

  LO.bancs.damier = {
    id: 'damier', nom: 'Le damier', phrase: 'Des électrons courent sur des fils : de quoi calculer.', moteur: 'wireworld',
    creer(hote, ctx) {
      let api0 = null;
      const profil = Object.assign({}, PROFIL, {
        forme(id, quarts, miroir) {
          if (id === 'importe') { const f = api0.etat.importe; return f ? LO.rle.tourner(f, quarts, miroir) : null; }
          const f = LO.circuits.composant(id);
          return f ? LO.circuits.tourner(f, quarts, miroir) : null;
        },
        completer(api, instance) { api0 = api; PROFIL.completer(api, instance); },
      });
      return A.banc(hote, ctx, profil);
    },
  };
})(window.LO);
