/* Lucarnes · les règles, sans dessin ni DOM : solitaire (Klondike), dame de pique, démineur.
   Éprouvées par essais.mjs. Cartes : 0..51, enseigne = n / 13 | 0 (0 pique, 1 cœur, 2 trèfle, 3 carreau), rang = n % 13 + 1. */
(function (g) {
  'use strict';
  const LU = g.LU;
  const ens = (n) => (n / 13) | 0, rang = (n) => (n % 13) + 1, rouge = (n) => ens(n) % 2 === 1;

  /* ════ Solitaire ════
     état : { pioche, defausse, f: [4 × cartes], t: [7 × { c: cartes, v: nombre de cartes visibles }], tirage: 1|3, coups, score }
     coup : { de: 'd'|'t0'..'t6'|'f0'..'f3', n: nombre de cartes, vers: 't0'..|'f0'.. } ou { pioche: true } */
  const S = (LU.sol = {});
  S.donner = function (graine, tirage) {
    const p = LU.melanger([...Array(52).keys()], LU.alea(graine));
    const t = [];
    for (let i = 0; i < 7; i++) t.push({ c: p.splice(0, i + 1), v: 1 });
    return { graine, pioche: p, defausse: [], f: [[], [], [], []], t, tirage: tirage || 1, coups: 0, score: 0, hist: [] };
  };
  const pile = (s, id) => (id === 'd' ? s.defausse : id[0] === 'f' ? s.f[+id[1]] : s.t[+id[1]].c);
  S.pile = pile;
  S.peut = function (s, carte, vers, n) {
    const p = pile(s, vers), haut = p[p.length - 1];
    if (vers[0] === 'f') return n === 1 && ens(carte) === +vers[1] && rang(carte) === p.length + 1;
    if (vers[0] === 't') return haut == null ? rang(carte) === 13 : rouge(haut) !== rouge(carte) && rang(haut) === rang(carte) + 1;
    return false;
  };
  S.prenable = function (s, de, n) {
    if (de[0] === 't') return n >= 1 && n <= s.t[+de[1]].v;
    return n === 1 && pile(s, de).length > 0;
  };
  const photo = (s) => JSON.stringify([s.pioche, s.defausse, s.f, s.t, s.score]);
  S.jouer = function (s, coup) {
    const avant = photo(s);
    if (coup.pioche) {
      if (!s.pioche.length) { if (!s.defausse.length) return false; s.pioche = s.defausse.reverse(); s.defausse = []; }
      else for (let i = 0; i < s.tirage && s.pioche.length; i++) s.defausse.push(s.pioche.pop());
    } else {
      const { de, vers } = coup, n = coup.n || 1;
      if (de === vers || !S.prenable(s, de, n)) return false;
      const a = pile(s, de), carte = a[a.length - n];
      if (!S.peut(s, carte, vers, n)) return false;
      pile(s, vers).push(...a.splice(a.length - n, n));
      if (vers[0] === 't') s.t[+vers[1]].v += n;
      if (de[0] === 't') {
        const col = s.t[+de[1]];
        col.v -= n;
        if (col.v === 0 && col.c.length) { col.v = 1; s.score += 5; }
      }
      s.score += vers[0] === 'f' ? 10 : de[0] === 'f' ? -15 : de === 'd' ? 5 : 0;
      if (s.score < 0) s.score = 0;
    }
    s.coups++;
    s.hist.push(avant);
    if (s.hist.length > 300) s.hist.shift();
    return true;
  };
  S.annuler = function (s) {
    const a = s.hist.pop();
    if (!a) return false;
    [s.pioche, s.defausse, s.f, s.t, s.score] = JSON.parse(a);
    s.coups++;
    return true;
  };
  S.gagne = (s) => s.f.every((p) => p.length === 13);
  S.toutVisible = (s) => !s.pioche.length && !s.defausse.length && s.t.every((t) => t.v === t.c.length);
  /* tous les coups utiles, du plus intéressant au moins intéressant */
  S.coups = function (s) {
    const L = [];
    const sources = ['d', 't0', 't1', 't2', 't3', 't4', 't5', 't6'];
    for (const de of sources) {
      const p = pile(s, de);
      if (!p.length) continue;
      const c = p[p.length - 1];
      if (S.peut(s, c, 'f' + ens(c), 1)) L.push({ de, n: 1, vers: 'f' + ens(c), poids: rang(c) <= 2 ? 100 : 60 });
    }
    for (let i = 0; i < 7; i++) {
      const col = s.t[i], k = col.c.length - col.v;
      for (let n = col.v; n >= 1; n--) {
        const c = col.c[col.c.length - n];
        for (let j = 0; j < 7; j++) {
          if (i === j || !S.peut(s, c, 't' + j, n)) continue;
          const decouvre = n === col.v && k > 0, vide = n === col.v && k === 0;
          const attendue = n < col.v && S.peut(s, col.c[col.c.length - n - 1], 'f' + ens(col.c[col.c.length - n - 1]), 1);
          if (vide && rang(c) === 13) continue;
          if (decouvre) L.push({ de: 't' + i, n, vers: 't' + j, poids: 80 + k });
          else if (vide) L.push({ de: 't' + i, n, vers: 't' + j, poids: 40 });
          else if (attendue) L.push({ de: 't' + i, n, vers: 't' + j, poids: 30 });
        }
      }
    }
    if (s.defausse.length) { const c = s.defausse[s.defausse.length - 1]; for (let j = 0; j < 7; j++) if (S.peut(s, c, 't' + j, 1)) { L.push({ de: 'd', n: 1, vers: 't' + j, poids: 50 }); break; } }
    L.sort((a, b) => b.poids - a.poids);
    if (s.pioche.length || s.defausse.length > (s.tirage === 1 ? 0 : 1)) L.push({ pioche: true, poids: 1 });
    return L;
  };
  /* le meilleur endroit pour les n cartes du dessus de « de » (double toucher) */
  S.meilleur = function (s, de, n) {
    const p = pile(s, de), c = p[p.length - n];
    if (c == null) return null;
    if (n === 1 && de[0] !== 'f' && S.peut(s, c, 'f' + ens(c), 1)) return { de, n, vers: 'f' + ens(c) };
    let vide = null;
    for (let j = 0; j < 7; j++) if (de !== 't' + j && S.peut(s, c, 't' + j, n)) { if (s.t[j].c.length) return { de, n, vers: 't' + j }; vide = vide || { de, n, vers: 't' + j }; }
    return vide && !(de[0] === 't' && n === s.t[+de[1]].c.length) ? vide : null;
  };

  /* ════ Dame de pique ════ */
  const H = (LU.coeurs = {});
  const DAME = 11;                                       // dame de pique : enseigne 0, rang 12
  H.DAME = DAME;
  H.points = (c) => (ens(c) === 1 ? 1 : c === DAME ? 13 : 0);
  const force = (c) => (rang(c) === 1 ? 14 : rang(c));
  H.force = force;
  const DEUX_TREFLE = 27;
  H.trier = (m) => m.sort((a, b) => [0, 1, 2, 3][ens(a)] - ens(b) || force(a) - force(b));
  H.nouvelle = (graine) => ({ graine, manche: 0, totaux: [0, 0, 0, 0], phase: 'donne' });
  H.donner = function (p) {
    const r = LU.alea(p.graine + p.manche * 7919);
    const j = LU.melanger([...Array(52).keys()], r);
    p.mains = [0, 1, 2, 3].map((i) => H.trier(j.slice(i * 13, i * 13 + 13)));
    p.sens = [1, 3, 2, 0][p.manche % 4];                 // gauche, droite, en face, sans passe
    p.phase = p.sens ? 'passe' : 'jeu';
    p.pli = []; p.plis = 0; p.brise = false; p.pris = [0, 0, 0, 0]; p.vues = [];
    p.tour = p.mains.findIndex((m) => m.includes(DEUX_TREFLE));
    p.dernier = null;
  };
  H.passer = function (p, choix) {                       // choix : 4 listes de 3 cartes
    if (p.phase !== 'passe') return false;
    for (let i = 0; i < 4; i++) if (new Set(choix[i]).size !== 3 || !choix[i].every((c) => p.mains[i].includes(c))) return false;
    for (let i = 0; i < 4; i++) p.mains[i] = p.mains[i].filter((c) => !choix[i].includes(c));
    for (let i = 0; i < 4; i++) p.mains[(i + p.sens) % 4].push(...choix[i]);
    p.mains.forEach(H.trier);
    p.phase = 'jeu';
    p.tour = p.mains.findIndex((m) => m.includes(DEUX_TREFLE));
    return true;
  };
  H.legales = function (p, i) {
    const m = p.mains[i];
    if (!p.pli.length) {
      if (p.plis === 0) return m.filter((c) => c === DEUX_TREFLE);
      if (!p.brise) { const s = m.filter((c) => ens(c) !== 1); if (s.length) return s; }
      return m.slice();
    }
    const d = ens(p.pli[0].c);
    let l = m.filter((c) => ens(c) === d);
    if (l.length) return l;
    if (p.plis === 0) { l = m.filter((c) => !H.points(c)); if (l.length) return l; }
    return m.slice();
  };
  H.meneur = (pli) => pli.reduce((a, b) => (ens(b.c) === ens(a.c) && force(b.c) > force(a.c) ? b : a));
  H.jouer = function (p, c) {
    if (p.phase !== 'jeu' || p.pli.length >= 4 || !H.legales(p, p.tour).includes(c)) return false;
    const i = p.tour;
    p.mains[i].splice(p.mains[i].indexOf(c), 1);
    p.pli.push({ j: i, c }); p.vues.push(c);
    if (ens(c) === 1) p.brise = true;
    p.tour = (i + 1) % 4;
    return true;
  };
  H.ramasser = function (p) {
    if (p.pli.length !== 4) return null;
    const g2 = H.meneur(p.pli).j, pts = p.pli.reduce((s, x) => s + H.points(x.c), 0);
    p.pris[g2] += pts; p.dernier = p.pli; p.pli = []; p.plis++; p.tour = g2;
    if (p.plis === 13) H.finir(p);
    return { gagnant: g2, points: pts };
  };
  H.finir = function (p) {
    const lune = p.pris.indexOf(26);
    p.lune = lune;
    p.marques = lune >= 0 ? p.pris.map((_, i) => (i === lune ? 0 : 26)) : p.pris.slice();
    p.totaux = p.totaux.map((t, i) => t + p.marques[i]);
    p.phase = p.totaux.some((t) => t >= 100) ? 'fin' : 'manche';
    p.manche++;
  };

  /* les natures : 'blaireau' prudent, 'mousse' distrait, 'loutre' qui bluffe */
  H.choisirPasse = function (main, nature, r) {
    const note = (c) => {
      let v = force(c);
      if (ens(c) === 0) v = c === DAME ? 40 : force(c) > 12 ? 30 : 0;
      if (ens(c) === 1) v = force(c) + 5;
      const n = main.filter((x) => ens(x) === ens(c)).length;
      if (ens(c) !== 0 && n <= 2) v += 10;               // se faire une coupe
      if (nature === 'mousse') v += r() * 22;
      return v;
    };
    if (nature === 'loutre' && H.tenteLune(main)) return main.slice().sort((a, b) => force(a) - force(b)).slice(0, 3);
    return main.map((c) => [note(c), c]).sort((a, b) => b[0] - a[0]).slice(0, 3).map((x) => x[1]);
  };
  H.tenteLune = (main) => main.filter((c) => force(c) >= 12).length >= 5 && main.filter((c) => ens(c) === 1 && force(c) >= 11).length >= 2;
  H.choisir = function (p, i, nature, r) {
    const l = H.legales(p, i);
    if (l.length === 1) return l[0];
    if (nature === 'mousse' && r() < 0.18) return l[(r() * l.length) | 0];
    const bas = (a) => a.reduce((x, y) => (force(y) < force(x) ? y : x));
    const haut = (a) => a.reduce((x, y) => (force(y) > force(x) ? y : x));
    const lune = nature === 'loutre' && p.pris.every((v, k) => k === i || v === 0) && (H.tenteLune(p.mains[i]) || p.pris[i] >= 14);
    const dameDehors = !p.vues.includes(DAME) && !p.mains[i].includes(DAME);
    if (!p.pli.length) {
      if (lune) return haut(l);
      const sures = l.filter((c) => !(ens(c) === 0 && (c === DAME || (dameDehors && force(c) > 12))));
      const a = sures.length ? sures : l;
      if (dameDehors && nature !== 'mousse') { const p2 = a.filter((c) => ens(c) === 0 && force(c) < 12); if (p2.length) return bas(p2); }
      if (nature === 'loutre' && p.plis < 4 && r() < 0.35) return haut(a.filter((c) => ens(c) !== 1 && c !== DAME).concat(bas(a)));
      return bas(a);
    }
    const d = ens(p.pli[0].c), m = H.meneur(p.pli), pts = p.pli.reduce((s, x) => s + H.points(x.c), 0);
    if (ens(l[0]) === d && l.every((c) => ens(c) === d)) {
      if (lune) { const g2 = l.filter((c) => force(c) > force(m.c)); if (g2.length) return haut(g2); return bas(l); }
      const dessous = l.filter((c) => force(c) < force(m.c));
      if (l.includes(DAME) && force(m.c) > 12) return DAME;
      if (dessous.length) return haut(dessous);
      const sansDame = l.filter((c) => c !== DAME), a = sansDame.length ? sansDame : l;
      if (p.pli.length === 3) return haut(a);
      if (p.plis < 2 && pts === 0) return haut(a);
      return bas(a);
    }
    if (lune) { const s = l.filter((c) => !H.points(c)); return bas(s.length ? s : l); }
    if (l.includes(DAME)) return DAME;
    const grosses = l.filter((c) => ens(c) === 0 && force(c) > 12);
    if (grosses.length && dameDehors) return haut(grosses);
    const c = l.filter((x) => ens(x) === 1);
    return haut(c.length ? c : l);
  };

  /* ════ Démineur ════ */
  const D = (LU.mines = {});
  D.tailles = { petite: { l: 9, h: 8, m: 10 }, moyenne: { l: 13, h: 9, m: 22 }, grande: { l: 18, h: 12, m: 45 } };
  D.voisines = function (l, h, i) {
    const x = i % l, y = (i / l) | 0, v = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < l && Y < h) v.push(Y * l + X);
    }
    return v;
  };
  D.nouvelle = (taille) => { const t = D.tailles[taille]; return { taille, l: t.l, h: t.h, m: t.m, mines: null, vu: new Array(t.l * t.h).fill(0), drapeau: new Array(t.l * t.h).fill(0), etat: 'attente', temps: 0 }; };
  D.nombre = (p, i) => D.voisines(p.l, p.h, i).reduce((s, j) => s + p.mines[j], 0);
  function decouvrir(p, i) {
    const pile2 = [i];
    while (pile2.length) {
      const j = pile2.pop();
      if (p.vu[j] || p.drapeau[j]) continue;
      p.vu[j] = 1;
      if (!p.mines[j] && D.nombre(p, j) === 0) pile2.push(...D.voisines(p.l, p.h, j));
    }
  }
  /* le raisonneur : peut-on finir la grille sans jamais deviner, en partant de i0 ? */
  D.resoluble = function (p, i0) {
    const { l, h } = p, N = l * h, q = { l, h, mines: p.mines, vu: new Array(N).fill(0), drapeau: new Array(N).fill(0) };
    const vois = p._vois || (p._vois = [...Array(N).keys()].map((i) => D.voisines(l, h, i)));
    decouvrir(q, i0);
    const su = new Array(N).fill(0);                      // 1 : mine certaine
    for (;;) {
      let avance = false;
      const contraintes = [];
      for (let i = 0; i < N; i++) {
        if (!q.vu[i]) continue;
        let n = D.nombre(q, i); const inc = [];
        for (const j of vois[i]) { if (su[j]) n--; else if (!q.vu[j]) inc.push(j); }
        if (!inc.length) continue;
        if (n === 0) { inc.forEach((j) => decouvrir(q, j)); avance = true; }
        else if (n === inc.length) { inc.forEach((j) => { su[j] = 1; }); avance = true; }
        else contraintes.push({ n, inc });
      }
      if (avance) continue;
      const par = new Map();
      for (const c of contraintes) for (const j of c.inc) { let a = par.get(j); if (!a) par.set(j, (a = [])); a.push(c); }
      for (const a of contraintes) {
        const proches = new Set(); a.inc.forEach((j) => par.get(j).forEach((c) => proches.add(c)));
        for (const b of proches) {
          if (b === a || b.inc.length <= a.inc.length || !a.inc.every((j) => b.inc.includes(j))) continue;
          const reste = b.inc.filter((j) => !a.inc.includes(j)), n = b.n - a.n;
          if (n === 0) { reste.forEach((j) => decouvrir(q, j)); avance = true; }
          else if (n === reste.length) { reste.forEach((j) => { su[j] = 1; }); avance = true; }
          if (avance) break;
        }
        if (avance) break;
      }
      if (avance) continue;
      const libres = []; let connues = 0, caches = 0;
      for (let i = 0; i < N; i++) { if (su[i]) connues++; else if (!q.vu[i]) { libres.push(i); caches++; } }
      if (!caches) return true;
      if (connues === p.m) { libres.forEach((j) => decouvrir(q, j)); continue; }
      if (p.m - connues === caches) { libres.forEach((j) => { su[j] = 1; }); continue; }
      return false;
    }
  };
  D.semer = function (p, i0, graine) {
    const r = LU.alea(graine), N = p.l * p.h;
    const interdit = new Set([i0, ...D.voisines(p.l, p.h, i0)]);
    const libres = [...Array(N).keys()].filter((i) => !interdit.has(i));
    for (let essai = 0; essai < 600; essai++) {
      LU.melanger(libres, r);
      p.mines = new Array(N).fill(0);
      for (let k = 0; k < p.m; k++) p.mines[libres[k]] = 1;
      if (D.resoluble(p, i0)) { p.sur = true; p.essais = essai + 1; break; }
      p.sur = false;
    }
    delete p._vois;
  };
  /* rend 'perdu', 'gagne' ou 'jeu' ; p.explose = la mine touchée */
  D.toucher = function (p, i, graine) {
    if (p.etat === 'perdu' || p.etat === 'gagne' || p.drapeau[i]) return p.etat;
    if (!p.mines) { D.semer(p, i, graine == null ? LU.hasard() : graine); p.etat = 'jeu'; }
    let cibles = [i];
    if (p.vu[i]) {                                        // ouverture des voisines
      const v = D.voisines(p.l, p.h, i);
      if (v.filter((j) => p.drapeau[j]).length !== D.nombre(p, i)) return p.etat;
      cibles = v.filter((j) => !p.drapeau[j] && !p.vu[j]);
    }
    for (const j of cibles) {
      if (p.mines[j]) { p.etat = 'perdu'; p.explose = j; return p.etat; }
      decouvrir(p, j);
    }
    if (p.vu.reduce((s, v) => s + v, 0) === p.l * p.h - p.m) { p.etat = 'gagne'; p.mines.forEach((m, k) => { if (m) p.drapeau[k] = 1; }); }
    return p.etat;
  };
  D.marquer = function (p, i) { if (p.vu[i] || p.etat === 'perdu' || p.etat === 'gagne') return false; p.drapeau[i] = p.drapeau[i] ? 0 : 1; return true; };
})(typeof globalThis !== 'undefined' ? globalThis : this);
