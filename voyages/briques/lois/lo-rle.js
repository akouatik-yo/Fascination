/* L'Aquarium des lois minuscules · le format RLE (Run Length Encoded) des collections de motifs, lecture et écriture.
   Deux états : « b » vide, « o » vivante. Plusieurs états (Generations, Wireworld, convention de Golly) : « . » vide,
   « A » à « X » pour les états 1 à 24. « $ » passe à la ligne, « ! » termine.
   Motif : { nom, auteur, commentaires, regle ('B3/S23', 'WireWorld' ou null), l, h, cellules: [[x, y, état], …] }.
   Tout ce qui vient de l'extérieur est vérifié et borné : une erreur explique en français ce qui ne va pas. */
(function (LO) {
  'use strict';
  const R = (LO.rle = LO.rle || {});
  const LIMITES = (R.limites = { texte: 1500000, cote: 2048, cellules: 400000, suite: 100000 });

  R.lire = function (texte, o) {
    o = o || {};
    if (typeof texte !== 'string' || !texte.trim()) throw new Error('motif vide');
    if (texte.length > LIMITES.texte) throw new Error('motif trop gros (plus de 1,5 million de caractères)');
    const m = { nom: '', auteur: '', commentaires: [], regle: null, l: 0, h: 0, cellules: [] };
    let corps = '', entete = false;
    for (const brute of texte.split(/\r?\n/)) {
      const ligne = brute.trim();
      if (!ligne) continue;
      if (ligne[0] === '#') {
        const v = ligne.slice(2).trim().slice(0, 300);
        if (ligne[1] === 'N') m.nom = v; else if (ligne[1] === 'O') m.auteur = v; else if (ligne[1] === 'C' || ligne[1] === 'c') m.commentaires.push(v);
        continue;
      }
      if (!entete && !corps && /^x\s*=/i.test(ligne)) {
        entete = true;
        const g = /^x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)\s*(?:,\s*rule\s*=\s*([^\s,]+))?/i.exec(ligne);
        if (!g) throw new Error('première ligne illisible (attendu : x = 3, y = 3, rule = B3/S23)');
        if (+g[1] > LIMITES.cote || +g[2] > LIMITES.cote) throw new Error('motif plus grand que ' + LIMITES.cote + ' cases');
        if (g[3]) m.regle = LO.automate.lireRegle(g[3].replace(/:.*$/, '')).texte; // « :T100,100 » (tore de Golly) ignoré
        m.l = +g[1]; m.h = +g[2];
        continue;
      }
      corps += ligne;
      if (ligne.indexOf('!') >= 0) break;
    }
    let x = 0, y = 0, n = 0, xmax = 0, ymax = 0;
    for (let i = 0; i < corps.length; i++) {
      const c = corps[i];
      if (c >= '0' && c <= '9') { n = n * 10 + (c.charCodeAt(0) - 48); if (n > LIMITES.suite) throw new Error('répétition démesurée dans le motif'); continue; }
      if (c === ' ' || c === '\t') continue;
      const k = n || 1; n = 0;
      if (c === '!') break;
      if (c === '$') { y += k; x = 0; if (y >= LIMITES.cote + 1) throw new Error('motif trop haut'); continue; }
      let s;
      if (c === 'b' || c === '.') s = 0;
      else if (c === 'o') s = 1;
      else if (c >= 'A' && c <= 'X') s = c.charCodeAt(0) - 64;
      else throw new Error('caractère inattendu dans le motif : « ' + c + ' »');
      if (x + k > LIMITES.cote || y >= LIMITES.cote) throw new Error('motif plus grand que ' + LIMITES.cote + ' cases');
      if (s) {
        if (m.cellules.length + k > LIMITES.cellules) throw new Error('trop de cellules dans le motif');
        for (let j = 0; j < k; j++) m.cellules.push([x + j, y, s]);
        if (x + k > xmax) xmax = x + k; if (y + 1 > ymax) ymax = y + 1;
      }
      x += k;
    }
    m.l = Math.max(m.l, xmax); m.h = Math.max(m.h, ymax);
    if (!m.cellules.length && !o.videPermis) throw new Error('aucune cellule dans ce motif');
    if (m.regle) {
      const r = LO.automate.lireRegle(m.regle);
      if (m.cellules.some((c) => c[2] >= r.etats)) throw new Error('le motif contient un état que la règle ' + m.regle + ' ne connaît pas');
    }
    return m;
  };

  R.ecrire = function (m) {
    const regle = m.regle || 'B3/S23';
    const multi = LO.automate.lireRegle(regle).etats > 2;
    const code = (s) => (multi ? (s ? String.fromCharCode(64 + s) : '.') : (s ? 'o' : 'b'));
    const tri = m.cellules.filter((c) => c[2] !== 0).slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const jetons = [];
    const poser = (n, c) => jetons.push((n > 1 ? n : '') + c);
    let y = 0, x = 0;
    for (let i = 0; i < tri.length;) {
      const [cx, cy] = tri[i], s = tri[i][2] === undefined ? 1 : tri[i][2];
      if (cy > y) { poser(cy - y, '$'); y = cy; x = 0; }
      if (cx > x) poser(cx - x, code(0));
      let n = 1;
      while (i + n < tri.length && tri[i + n][1] === cy && tri[i + n][0] === cx + n && (tri[i + n][2] === undefined ? 1 : tri[i + n][2]) === s) n++;
      poser(n, code(s)); x = cx + n; i += n;
    }
    jetons.push('!');
    let l = m.l, h = m.h;
    if (!l || !h) { l = 0; h = 0; for (const [cx, cy] of tri) { l = Math.max(l, cx + 1); h = Math.max(h, cy + 1); } }
    let out = (m.nom ? '#N ' + m.nom + '\n' : '') + (m.auteur ? '#O ' + m.auteur + '\n' : '') + 'x = ' + l + ', y = ' + h + ', rule = ' + regle + '\n';
    let ligne = '';
    for (const j of jetons) { if (ligne.length + j.length > 70) { out += ligne + '\n'; ligne = ''; } ligne += j; }
    return out + ligne + '\n';
  };

  /* rogne à la boîte des cellules (coin en 0,0) */
  R.rogner = function (cellules) {
    if (!cellules.length) return { l: 0, h: 0, cellules: [] };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of cellules) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    return { l: x1 - x0 + 1, h: y1 - y0 + 1, cellules: cellules.map(([x, y, s]) => [x - x0, y - y0, s === undefined ? 1 : s]) };
  };

  /* quarts de tour (sens des aiguilles) puis miroir gauche-droite ; renvoie un nouveau motif rogné à la même taille */
  R.tourner = function (m, quarts, miroir) {
    let l = m.l, h = m.h, c = m.cellules.map(([x, y, s]) => [x, y, s === undefined ? 1 : s]);
    if (miroir) c = c.map(([x, y, s]) => [l - 1 - x, y, s]);
    for (let q = 0; q < ((quarts % 4) + 4) % 4; q++) { c = c.map(([x, y, s]) => [h - 1 - y, x, s]); const t = l; l = h; h = t; }
    return Object.assign({}, m, { l, h, cellules: c });
  };
})(window.LO);
