/* L'Aquarium des lois minuscules · le jardin : Conway et ses huit cousins (banc « jardin »).
   Dix grands tableaux calculés à la taille de l'écran, les univers cousins, les horlogers, les graines (motifs
   authentiques), la soupe reproductible, l'édition de la loi.

   Les tableaux occupent un tore à la mesure de l'écran : ce qui sort d'un côté revient de l'autre. Ceux de Conway
   sont composés d'unités indépendantes : chaque unité (oscillateur, canon et son mangeur, porte, voie de vaisseaux)
   occupe une emprise — toutes les cases qu'elle touche au cours de sa vie, plus un pas autour — et deux emprises ne se
   recouvrent jamais. Deux cases vivantes de deux unités sont donc toujours à trois pas au moins : aucune ne peut
   changer le sort de l'autre, et l'ensemble vit pour toujours. verif-automates.mjs le mesure sur cinq minutes. */
(function (LO) {
  'use strict';
  const A = (LO.automate = LO.automate || {});
  const L = 1024;

  /* ── outils de composition ── */
  const mod = (a, n) => ((a % n) + n) % n;
  function normer(cells) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of cells) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    return { cells: cells.map(([x, y, s]) => [x - x0, y - y0, s === undefined ? 1 : s]), l: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  /* toutes les cases touchées pendant `gens` générations, élargies de `marge` */
  function emprise(cells, gens, marge) {
    const c = A.creux('B3/S23').poser(cells), vu = new Set();
    for (let g = 0; g <= gens; g++) {
      for (const [x, y] of c.cellules()) vu.add((y + 500) * 4096 + x + 500);
      if (g < gens) c.pas(1);
    }
    const large = new Set();
    for (const k of vu) for (let j = -marge; j <= marge; j++) for (let i = -marge; i <= marge; i++) large.add(k + j * 4096 + i);
    return [...large].map((k) => [(k % 4096) - 500, Math.floor(k / 4096) - 500]);
  }
  const caches = new Map();
  /* une unité : ses cellules (coin en 0,0) et son emprise ; calculée une fois */
  function unite(cle, fabriquer, gens, marge) {
    let u = caches.get(cle);
    if (!u) { const n = normer(fabriquer()); u = { cells: n.cells, l: n.l, h: n.h, emprise: emprise(n.cells, gens, marge) }; caches.set(cle, u); }
    return u;
  }
  const motif = (id, q = 0, mir = false, marge = 1) => unite(['m', id, q, mir, marge].join(), () => LO.motifs.forme(id, q, mir).cellules, Math.min(100, LO.motifs.info(id).periode || 1), marge);

  /* un canon suivi, k cases plus loin, d'un mangeur qui avale son flux (position vérifiée) ; tourné d'un bloc */
  A.canonBorne = function (k, q, mir) {
    const cells = LO.motifs.forme('canon').cellules.slice();
    for (const [x, y] of LO.motifs.forme('mangeur').cellules) cells.push([x + 21 + k, y + 7 + k, 1]);
    const r = LO.rle.rogner(cells), t = LO.rle.tourner(r, q, mir);
    const coin = LO.rle.tourner({ l: r.l, h: r.h, cellules: [[0, 0, 1], [35, 8, 1]] }, q, mir).cellules;
    return { cellules: t.cellules, l: t.l, h: t.h, canon: { x: Math.min(coin[0][0], coin[1][0]), y: Math.min(coin[0][1], coin[1][1]) } };
  };
  const canon = (k, q, mir) => unite(['c', k, q, mir].join(), () => A.canonBorne(k, q, mir).cellules, 4 * k + 160, 1);
  /* la porte par collision : deux canons qui détruisent mutuellement leurs planeurs (aucun débris) */
  const porte = (q, mir) => unite(['p', q, mir].join(), () => {
    const n = LO.rle.rogner(LO.horlogers.monter('porte-non', { B: 1 }).cellules.filter(([x]) => x < 100));
    return LO.rle.tourner(n, q, mir).cellules;
  }, 420, 1);

  /* le tore à remplir : on y place des unités sans que leurs emprises se touchent */
  function tore(l, h) {
    const pris = new Uint8Array(l * h), cellules = [];
    const T = {
      l, h, cellules,
      libre(e, ox, oy) { for (let i = 0; i < e.length; i++) if (pris[mod(oy + e[i][1], h) * l + mod(ox + e[i][0], l)]) return false; return true; },
      marquer(e, ox, oy) { for (let i = 0; i < e.length; i++) pris[mod(oy + e[i][1], h) * l + mod(ox + e[i][0], l)] = 1; },
      bande(y0, y1) { for (let y = y0; y <= y1; y++) for (let x = 0; x < l; x++) pris[mod(y, h) * l + x] = 1; },
      bandeLibre(y0, y1) { for (let y = y0; y <= y1; y++) for (let x = 0; x < l; x++) if (pris[mod(y, h) * l + x]) return false; return true; },
      ajouter(cells, ox, oy) { for (const [x, y, s] of cells) cellules.push([mod(x + ox, l), mod(y + oy, h), s === undefined ? 1 : s]); },
      poser(u, ox, oy) {
        if (u.l + 2 > l || u.h + 2 > h || !T.libre(u.emprise, ox, oy)) return false;
        T.marquer(u.emprise, ox, oy); T.ajouter(u.cells, ox, oy); return true;
      },
      /* parcourt des positions dans un ordre tiré au sort (mais toujours le même pour la même graine) */
      remplir(a, pas, choisir, max = 1e9) {
        const pos = [];
        for (let y = 0; y < h; y += pas) for (let x = 0; x < l; x += pas) pos.push([x + Math.floor(a() * pas), y + Math.floor(a() * pas)]);
        for (let i = pos.length - 1; i > 0; i--) { const j = Math.floor(a() * (i + 1)); const t = pos[i]; pos[i] = pos[j]; pos[j] = t; }
        let n = 0;
        for (const [x, y] of pos) { if (n >= max) break; const u = choisir(n); if (!u) break; if (T.poser(u, x, y)) n++; }
        return n;
      },
    };
    return T;
  }

  /* une voie de vaisseaux : une bande horizontale sur tout le tour, des vaisseaux identiques qui ne se rattrapent pas */
  const VAISSEAUX = ['leger', 'moyen', 'lourd', 'flaneur', 'tisserand', 'cuivre'];
  function vaisseau(id, versLaDroite) {
    const cle = 'v' + id + versLaDroite;
    let v = caches.get(cle);
    if (v) return v;
    const i = LO.motifs.info(id);
    let q = 0;
    if (i.vitesse[0] === 0) q = 1;                  /* ceux qui montent sont couchés d'un quart de tour */
    let f = LO.motifs.forme(id, q);
    const va = q ? -i.vitesse[1] : i.vitesse[0];   /* sens après le quart de tour */
    if ((va > 0) !== versLaDroite) f = LO.rle.tourner(f, 0, true);
    const c = A.creux('B3/S23').poser(f.cellules);
    let y0 = 0, y1 = 0;
    for (let g = 0; g <= i.periode; g++) { const b = c.boite(); y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y + b.h - 1); c.pas(1); }
    v = { cells: f.cellules, l: f.l, y0, y1 };
    caches.set(cle, v);
    return v;
  }
  /* pose une voie dont la première ligne est y ; renvoie la hauteur réservée, ou 0 */
  function voie(T, a, y, id, droite, espace) {
    const v = vaisseau(id, droite), haut = v.y1 - v.y0 + 1;
    if (!T.bandeLibre(y, y + haut + 3)) return 0;
    const n = Math.max(1, Math.floor(T.l / espace)), dx = Math.floor(a() * T.l);
    for (let k = 0; k < n; k++) T.ajouter(v.cells, dx + Math.round((k * T.l) / n), y + 2 - v.y0);
    T.bande(y, y + haut + 3);
    return haut + 4;
  }

  const prendre = (a, liste) => liste[Math.floor(a() * liste.length)];
  /* quatre reflets (deux miroirs par le centre) d'un quart tiré au sort : les lois explosives dessinent des kaléidoscopes */
  function reflets(a, l, h, taches) {
    const c = [];
    for (const [cx, cy, r, d] of taches) {
      for (let y = 0; y < r; y++) for (let x = 0; x < r; x++) {
        if (a() >= d) continue;
        const X = Math.floor(cx) + x, Y = Math.floor(cy) + y;
        for (const [p, q] of [[X, Y], [l - 1 - X, Y], [X, h - 1 - Y], [l - 1 - X, h - 1 - Y]]) c.push([mod(p, l), mod(q, h), 1]);
      }
    }
    return c;
  }
  /* un départ tiré au sort est ESSAYÉ d'avance : on garde le premier qui vit encore après cinq minutes (référence rapide,
     mêmes règles que le moteur). Le choix ne dépend que de la taille et de la graine. */
  function choisir(l, h, regle, gens, fabrique, ok, essais = 8) {
    let premier = null;
    for (let e = 0; e < essais; e++) {
      const c = fabrique(LO.noyau.alea(9173 + e * 7919));
      if (!premier) premier = c;
      const R = A.rapide(l, h, regle).poser(c);
      const releves = [];
      for (const g of [gens / 6, gens / 3, gens / 2, gens]) { R.pas(Math.round(g) - R.generation); releves.push([R.population, R.changements]); if (!R.population) break; }
      if (releves.length === 4 && ok(releves, l * h)) return c;
    }
    return premier;
  }

  /* ── les dix grands tableaux ── */
  const TABLEAUX = [
    { id: 'archipels', nom: 'Les archipels de lumière', phrase: 'Des îles qui respirent, traversées par des vaisseaux.', regle: 'B3/S23', vitesse: 8, maille: 5.5,
      composer(l, h, graine) {
        const a = LO.noyau.alea(graine * 31 + 1), T = tore(l, h);
        const voies = Math.max(2, Math.round(h / 36));
        for (let i = 0; i < voies; i++) voie(T, a, Math.round(((i + 0.5) * h) / voies), prendre(a, ['leger', 'moyen', 'lourd']), i % 2 === 0, 34);
        const grands = ['pulsar', 'pulsar', 'navette', 'pentadecathlon', 'octogone', 'huit', 'culbuto'];
        const petits = ['horloge', 'balise', 'crapaud', 'clignotant', 'unix', 'huit', 'bloc', 'ruche', 'mare', 'octogone'];
        T.remplir(a, 3, () => motif(prendre(a, grands), a() < 0.5 ? 1 : 0, false, 2));
        T.remplir(a, 2, () => motif(prendre(a, petits), Math.floor(a() * 4), false, 1));
        return T.cellules;
      } },
    { id: 'constellation', nom: 'La constellation de pulsars', phrase: 'Des fleurs qui battent toutes les trois générations, et leurs satellites.', regle: 'B3/S23', vitesse: 6, maille: 5.5,
      composer(l, h) {
        const T = tore(l, h);
        const nx = Math.max(2, Math.round(l / 22)), ny = Math.max(2, Math.round(h / 22)), sx = l / nx, sy = h / ny;
        const P = motif('pulsar'), autres = [motif('pentadecathlon', 1), motif('octogone'), motif('huit'), motif('pentadecathlon')];
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const cx = Math.round((i + 0.5) * sx), cy = Math.round((j + 0.5) * sy);
          const d = Math.min(i, nx - 1 - i) + Math.min(j, ny - 1 - j);     /* symétrique par rapport au centre */
          const u = d % 2 === 0 || (nx < 4 && (i + j) % 2 === 0) ? P : autres[(Math.min(i, nx - 1 - i) + 2 * Math.min(j, ny - 1 - j)) % autres.length];
          if (!T.poser(u, cx - (u.l >> 1), cy - (u.h >> 1))) T.poser(P, cx - 6, cy - 6);
        }
        /* les interstices : de petites lumières aux quatre coins de chaque maille */
        const petits = [motif('horloge'), motif('balise'), motif('clignotant'), motif('crapaud')];
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const u = petits[(Math.min(i, nx - 1 - i) + Math.min(j, ny - 1 - j)) % petits.length];
          T.poser(u, Math.round(i * sx) - (u.l >> 1), Math.round(j * sy) - (u.h >> 1));
        }
        return T.cellules;
      } },
    { id: 'ballet', nom: 'Le ballet des canons', phrase: 'Chaque canon lance ses planeurs vers un mangeur qui les attend.', regle: 'B3/S23', vitesse: 14, maille: 4,
      composer(l, h, graine) {
        const a = LO.noyau.alea(graine * 31 + 3), T = tore(l, h);
        /* par paires en miroir : la chorégraphie se répond de part et d'autre de l'axe */
        const tour = [];
        for (const k of [30, 24, 20, 16, 12]) for (let q = 0; q < 4; q++) tour.push([k, q]);
        const pos = [];
        for (let y = 0; y < h; y += 4) for (let x = 0; x < l / 2; x += 4) pos.push([x, y]);
        for (let i = pos.length - 1; i > 0; i--) { const j = Math.floor(a() * (i + 1)); const t = pos[i]; pos[i] = pos[j]; pos[j] = t; }
        let essais = 0;
        for (const [x, y] of pos) {
          if (essais > 500) break;
          const [k, q] = tour[Math.floor(a() * tour.length)];
          const u = canon(k, q, false), m = canon(k, q % 2 ? 4 - q : q, true), xm = l - x - u.l;
          if (u.l + 2 > l || u.h + 2 > h || !T.libre(u.emprise, x, y)) continue;
          essais++;
          T.poser(u, x, y);
          if (T.libre(m.emprise, xm, y)) T.poser(m, xm, y);
        }
        for (const k of [10, 9, 8]) for (let q = 0; q < 4; q++) T.remplir(a, 5, () => canon(k, q, a() < 0.5), 2);
        T.remplir(a, 3, () => motif(prendre(a, ['pulsar', 'pentadecathlon', 'octogone', 'huit']), a() < 0.5 ? 1 : 0, false, 2));
        T.remplir(a, 3, () => motif(prendre(a, ['horloge', 'balise', 'crapaud', 'clignotant']), 0, false, 2));
        return T.cellules;
      } },
    { id: 'rivieres', nom: 'Les grandes rivières', phrase: 'Six vaisseaux différents, chacun son allure, à contre-courant.', regle: 'B3/S23', vitesse: 9, maille: 5,
      composer(l, h, graine) {
        /* en hauteur, les rivières coulent de haut en bas : on compose couché puis on échange x et y */
        const couche = h > l * 1.2, ll = couche ? h : l, hh = couche ? l : h;
        const a = LO.noyau.alea(graine * 31 + 5), T = tore(ll, hh);
        const ordre = ['leger', 'flaneur', 'lourd', 'cuivre', 'moyen', 'tisserand'];
        let y = 1, i = 0;
        while (y < hh - 6) {
          const id = ordre[i % ordre.length], v = vaisseau(id, i % 2 === 0), haut = v.y1 - v.y0 + 5;
          if (y + haut > hh) break;
          y += voie(T, a, y, id, i % 2 === 0, id === 'cuivre' || id === 'tisserand' ? 30 : 24) + 1;
          i++;
        }
        T.remplir(a, 2, () => motif(prendre(a, ['clignotant', 'balise', 'horloge', 'crapaud']), 0, false, 2), 12);
        return couche ? T.cellules.map(([x, yy, s]) => [yy, x, s]) : T.cellules;
      } },
    { id: 'migration', nom: 'La grande migration', phrase: 'Une nuée de planeurs glisse sans fin, tous dans le même sens.', regle: 'B3/S23', vitesse: 12, maille: 5,
      composer(l, h, graine) {
        const a = LO.noyau.alea(graine * 31 + 7), c = [];
        const phases = [];
        const g = A.creux('B3/S23').poser(LO.motifs.forme('planeur').cellules);
        for (let p = 0; p < 4; p++) { phases.push(g.cellules()); g.pas(1); }
        const nx = Math.max(3, Math.floor(l / 9)), ny = Math.max(3, Math.floor(h / 9)), sx = l / nx, sy = h / ny;
        const ph = [a() * 6, a() * 6, a() * 6];
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          /* des vols : des bancs serrés et des vides, dessinés par deux ondes */
          const u = i / nx, v = j / ny;
          const d = Math.sin(6.283 * (u * 1 + v * 2) + ph[0]) + Math.sin(6.283 * (u * 2 - v * 1) + ph[1]) * 0.7;
          if (d < -0.55) continue;
          /* un peu de désordre (un pas au plus : les planeurs restent hors de portée les uns des autres) */
          const x = Math.round(i * sx + (j % 2) * sx * 0.5) + Math.floor(a() * 3) - 1, y = Math.round(j * sy) + Math.floor(a() * 3) - 1;
          for (const [dx, dy] of phases[(i + 2 * j + (d > 0.9 ? 2 : 0)) % 4]) c.push([mod(x + dx, l), mod(y + dy, h), 1]);
        }
        return c;
      } },
    { id: 'collisions', nom: 'Les collisions', phrase: 'Des canons face à face : leurs planeurs s’annulent sans laisser une cellule.', regle: 'B3/S23', vitesse: 12, maille: 4,
      composer(l, h, graine) {
        const a = LO.noyau.alea(graine * 31 + 9), T = tore(l, h);
        const debout = porte(0, false).l + 2 > l;
        let q = debout ? 1 : 0;
        for (let y = 2; y < h; y += 6) for (let x = 2; x < l; x += 6) {
          const u = porte(q % 4, false);
          if (T.poser(u, x, y)) { const m = porte(q % 4, true), xm = l - x - u.l; if (T.libre(m.emprise, xm, y)) T.poser(m, xm, y); q += 2; }
        }
        for (const k of [20, 16, 12]) for (let r = 0; r < 4; r++) T.remplir(a, 5, () => canon(k, r, a() < 0.5), 1);
        T.remplir(a, 3, () => motif(prendre(a, ['pulsar', 'pentadecathlon', 'octogone', 'huit']), a() < 0.5 ? 1 : 0, false, 2));
        T.remplir(a, 3, () => motif(prendre(a, ['horloge', 'balise', 'crapaud', 'clignotant']), 0, false, 2));
        return T.cellules;
      } },
    { id: 'kaleidoscope', nom: 'Feux d’artifice en miroir', phrase: 'Dans la loi des Graines, rien ne survit : tout explose, à quatre reflets.', regle: 'B2/S', vitesse: 4, maille: 6,
      composer(l, h, graine) {
        return choisir(l, h, 'B2/S', 1200, (a) => reflets(a, l, h, [[l / 2 - 3, h / 2 - 3, 3, 0.5], [l / 4, h / 6, 2, 0.6], [l / 6, h / 3, 2, 0.6]]),
          (r, aire) => r.every(([p, c]) => p > aire * 0.01 && p < aire * 0.4 && c > aire * 0.01));
      } },
    { id: 'etincelles', nom: 'La nuit des étincelles', phrase: 'Le Cerveau de Brian : allumé, fatigué, éteint. Rien ne s’arrête jamais.', regle: 'B2/S/C3', vitesse: 7, maille: 4.5,
      composer(l, h, graine) {
        return choisir(l, h, 'B2/S/C3', 2100, (a) => { const c = []; for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) if (a() < 0.18) c.push([x, y, 1]); return c; },
          (r, aire) => r.every(([p, c]) => p > aire * 0.006 && c > aire * 0.012), 10);
      } },
    { id: 'flottes', nom: 'Les flottes', phrase: 'La Guerre des étoiles : des rails se forment, des vaisseaux les empruntent.', regle: 'B2/S345/C4', vitesse: 8, maille: 4.5,
      composer(l, h, graine) {
        return choisir(l, h, 'B2/S345/C4', 2400, (a) => reflets(a, l, h, [[l / 2 - 9, h / 2 - 9, 9, 0.35], [l / 8, h / 10, 12, 0.35], [l / 5, h / 3.3, 9, 0.3]]),
          (r, aire) => r.every(([p, c]) => p > aire * 0.02 && p < aire * 0.5 && c > aire * 0.008));
      } },
    { id: 'cathedrale', nom: 'La cathédrale', phrase: 'Un dédale se construit sous tes yeux, pierre après pierre, en miroir.', regle: 'B3/S12345', vitesse: 2, maille: 2.5,
      composer(l, h, graine) {
        /* une seule graine au centre : le front a tout l'écran à parcourir ; on retient celle qui bâtit encore à la cinquième minute */
        return choisir(l, h, 'B3/S12345', 600, (a) => reflets(a, l, h, [[l / 2 - 4, h / 2 - 4, 4, 0.5]]),
          (r) => r[1][0] > r[0][0] * 1.3 && r[3][0] > r[2][0] * 1.25, 14);
      } },
  ];

  /* ── les cousins (plus lents à se figer qu'à naître) et la soupe ── */
  const soupe = (a, l, h, c, x0, y0, ll, hh, d, rond) => {
    for (let y = 0; y < hh; y++) for (let x = 0; x < ll; x++) {
      if (rond) { const dx = (x - ll / 2) / (ll / 2), dy = (y - hh / 2) / (hh / 2); if (dx * dx + dy * dy > 1) continue; }
      if (a() < d) c.push([mod(x0 + x, l), mod(y0 + y, h), 1]);
    }
  };
  const semer = (c, l, h, id, x, y, q) => { const f = LO.motifs.forme(id, q || 0); for (const [a, b, s] of f.cellules) c.push([mod(Math.round(x) + a, l), mod(Math.round(y) + b, h), s]); };
  const COUSINS = [
    { id: 'highlife', nom: 'HighLife : le réplicateur', phrase: 'Douze cellules qui se recopient.', regle: 'B36/S23', vitesse: 12, maille: 5.5,
      composer(l, h) {
        const c = [];
        semer(c, l, h, 'repliqueur', l / 2 - 2, h / 2 - 2);
        semer(c, l, h, 'repliqueur96', l / 2 - 17, h * 0.12); semer(c, l, h, 'repliqueur96', l / 2 - 17, h * 0.8);
        semer(c, l, h, 'hl-p10', l * 0.12, h * 0.34); semer(c, l, h, 'hl-p7', l * 0.8, h * 0.62);
        return c;
      } },
    { id: 'daynight', nom: 'Jour et nuit : continents', phrase: 'La vie et le vide jouent le même rôle.', regle: 'B3678/S34678', vitesse: 10, maille: 3.5,
      composer(l, h, graine) { const c = reflets(LO.noyau.alea(graine * 31 + 11), l, h, [[2, 2, Math.floor(Math.min(l, h) / 2) - 2, 0.5], [2, h / 2 - l / 3, Math.floor(l / 3), 0.5]]); return c; } },
    { id: 'corail', nom: 'Corail : le récif', phrase: 'Des massifs qui poussent lentement.', regle: 'B3/S45678', vitesse: 6, maille: 4,
      composer(l, h, graine) { const a = LO.noyau.alea(graine * 31 + 13), r = Math.floor(Math.min(l, h) * 0.42); return reflets(a, l, h, [[l / 2 - r, h / 2 - r, r, 0.52], [l / 6, h / 8, Math.floor(r / 2), 0.55]]); } },
    { id: 'diamoeba', nom: 'Diamoeba : amibes', phrase: 'Des losanges vivants qui hésitent.', regle: 'B35678/S5678', vitesse: 8, maille: 4,
      composer(l, h, graine) { const a = LO.noyau.alea(graine * 31 + 17), r = Math.floor(Math.min(l, h) * 0.3); return reflets(a, l, h, [[l / 2 - r, h / 2 - r, r, 0.5], [l / 8, h / 9, Math.floor(r * 0.7), 0.52]]); } },
    { id: 'soupe', nom: 'La soupe', phrase: 'Du hasard, puis l’ordre : regarde ce qui survit.', regle: 'B3/S23', vitesse: 14, maille: 5, graine: true,
      composer(l, h, graine, densite) { const c = []; soupe(LO.noyau.alea(graine * 7919 + 17), l, h, c, 0, 0, l, h, densite); return c; } },
    { id: 'page', nom: 'La page blanche', phrase: 'Un million de cases vides : à toi.', regle: 'B3/S23', vitesse: 9, grand: true, composer: () => [] },
  ];
  const HORLOGERS = [
    { id: 'canon', vitesse: 14, centre: [30, 20], cadre: [62, 52] },
    { id: 'mangeur', vitesse: 12, centre: [24, 14], cadre: [50, 40] },
    { id: 'porte-non', vitesse: 20, centre: [42, 26], cadre: [91, 84] },
  ];
  /* les noms des départs d'avant les grands tableaux (carnet, spectacle, sauvegardes) */
  /* la matière de chaque départ ; « La soupe » et « La page blanche » gardent celle qu'on a choisie */
  const MATIERES = {
    archipels: 'phosphorescence', constellation: 'broderie', ballet: 'phosphorescence', rivieres: 'phosphorescence', migration: 'encre',
    collisions: 'vitrail', kaleidoscope: 'microscope', etincelles: 'phosphorescence', flottes: 'broderie', cathedrale: 'encre',
    canon: 'phosphorescence', mangeur: 'phosphorescence', 'porte-non': 'phosphorescence',
    highlife: 'encre', daynight: 'vitrail', corail: 'vitrail', diamoeba: 'phosphorescence',
  };
  const ANCIENS = { jardin: 'archipels', canons: 'ballet', rencontres: 'collisions', mathusalems: 'archipels', brain: 'etincelles', starwars: 'flottes', seeds: 'kaleidoscope', labyrinthe: 'cathedrale' };
  const trouver = (id) => A.departs.find((x) => x.id === (ANCIENS[id] || id)) || null;
  A.tableaux = TABLEAUX;
  A.departs = TABLEAUX.concat(HORLOGERS.map((h) => Object.assign({ regle: 'B3/S23', meca: true }, h)), COUSINS);

  /* les cellules d'un départ pour une grille l × h : mêmes taille, graine et densité → mêmes cellules */
  A.composer = function (id, l, h, graine = 7, densite = 0.35) {
    const d = trouver(id);
    if (!d) throw new Error('départ inconnu : ' + id);
    return d.composer(l, h, graine, densite);
  };

  /* ── le profil du banc ── */
  const libre = (api) => { const g = api.marges(); return Math.max(120, api.taille.h - g.haut - g.bas); };
  const couvrir = (api) => { const m = api.moteur; return Math.max(api.taille.l / m.l, api.taille.h / m.h); };

  function appliquer(api, id) {
    const m = api.moteur, e = api.etat;
    const d = trouver(id);
    if (!d) throw new Error('départ inconnu : ' + id);
    api.meca = null; api.ecran = null;
    e.vitesse = d.vitesse;
    if (MATIERES[d.id]) e.style = MATIERES[d.id];
    if (d.meca) {
      const meca = LO.horlogers.monter(d.id), x0 = L / 2 - d.centre[0], y0 = L / 2 - d.centre[1];
      m.redimensionner(L, L); m.regler('regle', d.regle); m.regler('bord', 'tore');
      m.poser(meca.cellules, x0, y0);
      api.meca = { id: d.id, x0, y0, B: meca.B, voulu: meca.B, passages: meca.lignes.map(() => []), present: meca.lignes.map(() => false), m: meca };
      api.vue.cx = L / 2; api.vue.cy = L / 2;
      api.vue.zoom = Math.max(3, Math.min(18, Math.min(api.taille.l / d.cadre[0], libre(api) / d.cadre[1])));
    } else {
      const g = d.grand ? { l: L, h: L } : A.grille(api.taille.l, api.taille.h, d.maille);
      m.redimensionner(g.l, g.h); m.regler('regle', d.regle); m.regler('bord', 'tore');
      m.poser(A.composer(d.id, g.l, g.h, e.graine, e.densite / 100));
      api.vue.cx = m.l / 2; api.vue.cy = m.h / 2;
      api.vue.zoom = d.grand ? 12 : couvrir(api);
      api.ecran = d.grand ? null : { l: g.l, h: g.h };
    }
    api.oublierTraces();
  }
  /* rotation : un tableau qu'on n'a pas touché est recomposé pour la nouvelle forme de l'écran ; sinon on garde le
     monde tel qu'il est et on le recadre */
  function tourner(api) {
    const e = api.etat, t = api.taille;
    if (api.ecran) {
      const forme = Math.abs(Math.log((t.h / t.l) / (api.ecran.h / api.ecran.l)));
      if (!e.touche && forme > 0.25 && e.preset) {
        const v = e.vitesse, st = e.style;
        appliquer(api, e.preset);
        e.vitesse = v; e.style = st;
        api.neuf(); api.reglagesChanges();
      } else api.vue.zoom = couvrir(api);   /* le centre reste celui que la personne regarde */
    } else if (api.meca) {
      const d = A.departs.find((x) => x.id === api.meca.id);
      api.vue.cx = L / 2; api.vue.cy = L / 2;
      api.vue.zoom = Math.max(3, Math.min(18, Math.min(t.l / d.cadre[0], libre(api) / d.cadre[1])));
    }
  }

  /* ── les horlogers : lecture génération par génération, et bascule de l'entrée B au bon instant ── */
  function pasMecanique(api, n) {
    const m = api.moteur, M = api.meca;
    if (M.vu !== undefined && m.generation < M.vu) { /* on a remonté le temps : relire l'entrée dans l'état lui-même */
      M.passages = M.m.lignes.map(() => []); M.present = M.m.lignes.map(() => false);
      if (M.id === 'porte-non') M.B = M.voulu = bouchee(api) ? 0 : 1;
    }
    while (n-- > 0) {
      m.pas(1);
      M.m.lignes.forEach((ligne, k) => {
        const la = m.lire(M.x0 + ligne.x, M.y0 + ligne.y, ligne.l, ligne.h).some((s) => s === 1);
        /* un planeur clignote dans le carré pendant qu'il le traverse : on le compte une fois */
        const v = M.passages[k];
        if (la && !M.present[k] && (!v.length || m.generation - v[v.length - 1] > 18)) { v.push(m.generation); if (v.length > 60) v.shift(); }
        M.present[k] = la;
      });
      if (M.id === 'porte-non' && M.voulu !== M.B) basculerB(api);
    }
    M.vu = m.generation;
  }
  /* la bouche du canon B : le mangeur en miroir */
  function bouche(M) {
    const forme = LO.motifs.forme('mangeur', 0, true), k = 45 + 36 - 29 - 4, ky = -4 + 15;
    return { forme, k, ky, cells: forme.cellules.map(([x, y]) => [M.x0 + k + x, M.y0 + ky + y]) };
  }
  const bouchee = (api) => bouche(api.meca).cells.every(([x, y]) => api.moteur.lire(x, y, 1, 1)[0] === 1);
  function basculerB(api) {
    const m = api.moteur, M = api.meca, { k, ky, cells } = bouche(M);
    /* la bouche est un volet : ce qui s'y trouve (un planeur au passage) est retiré en entier, sans débris, puis le
       mangeur est posé, ou ôté */
    const x0 = M.x0 + k - 9, y0 = M.y0 + ky - 9, n = 22, v = m.lire(x0, y0, n, n);
    const pres = (x, y) => cells.some(([a, b]) => Math.abs(a - x0 - x) <= 2 && Math.abs(b - y0 - y) <= 2);
    const vu = new Uint8Array(n * n), efface = [];
    for (let i = 0; i < n * n; i++) {
      if (!v[i] || vu[i]) continue;
      const amas = [i]; vu[i] = 1;
      for (let q = 0; q < amas.length; q++) {
        const x = amas[q] % n, y = Math.floor(amas[q] / n);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy;
          if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
          const j = Y * n + X;
          if (v[j] && !vu[j]) { vu[j] = 1; amas.push(j); }
        }
      }
      if (amas.length <= 20 && amas.some((j) => pres(j % n, Math.floor(j / n)))) for (const j of amas) efface.push([x0 + (j % n), y0 + Math.floor(j / n), 0]);
    }
    api.avantDeModifier();
    if (efface.length) m.poser(efface);
    if (M.voulu === 0) m.poser(cells.map(([x, y]) => [x, y, 1])); else m.poser(cells.map(([x, y]) => [x, y, 0]));
    M.B = M.voulu;
    api.action();
  }

  /* ── la mise en scène : phrase, ligne de lecture, repères et bande des passages ── */
  function etiquette(sc, x, y, texte, fort) {
    sc.font = (fort ? '700 ' : '400 ') + '13px "Voyages Sans", system-ui, sans-serif';
    const w = sc.measureText(texte).width + 14;
    sc.fillStyle = 'rgba(2,14,20,.80)'; sc.strokeStyle = fort ? 'rgba(150,255,225,.75)' : 'rgba(150,220,235,.35)'; sc.lineWidth = 1;
    sc.beginPath(); sc.rect(x - w / 2, y - 12, w, 24); sc.fill(); sc.stroke();
    sc.fillStyle = fort ? '#d6fff4' : '#bfe4ee'; sc.textAlign = 'center'; sc.textBaseline = 'middle'; sc.fillText(texte, x, y + 0.5);
  }
  function paragraphe(sc, texte, x, y, large) {
    sc.font = '400 14px "Voyages Serif", Georgia, serif';
    const mots = texte.split(' '), lignes = [''];
    for (const m of mots) { const essai = (lignes[lignes.length - 1] + ' ' + m).trim(); if (sc.measureText(essai).width > large && lignes[lignes.length - 1]) lignes.push(m); else lignes[lignes.length - 1] = essai; }
    sc.fillStyle = 'rgba(2,12,18,.80)'; sc.fillRect(x - large / 2 - 10, y - 6, large + 20, lignes.length * 19 + 10);
    sc.fillStyle = '#e2f6f4'; sc.textAlign = 'center'; sc.textBaseline = 'top';
    lignes.forEach((t, i) => sc.fillText(t, x, y + i * 19));
  }
  function scene(api, sc) {
    const M = api.meca;
    if (!M) return;
    const E = (x, y) => api.versEcran(M.x0 + x, M.y0 + y), z = api.vue.zoom, gen = api.moteur.generation, t = api.taille, g = api.marges();
    const info = LO.horlogers.liste.find((q) => q.id === M.id);
    paragraphe(sc, info.phrase, t.l / 2, g.haut + 12, Math.min(420, t.l - 40));
    /* les lignes de lecture : en travers du trajet des planeurs */
    M.m.lignes.forEach((ligne, k) => {
      const c = E(ligne.x + ligne.l / 2, ligne.y + ligne.h / 2), v = M.passages[k], dernier = v.length ? v[v.length - 1] : -1e9;
      const passe = gen >= dernier && gen - dernier < 8, d = 6 * z;
      sc.strokeStyle = passe ? '#eafff9' : 'rgba(150,235,225,.6)'; sc.lineWidth = passe ? 3 : 1.5;
      sc.setLineDash(passe ? [] : [5, 4]); sc.beginPath(); sc.moveTo(c.px - d, c.py + d); sc.lineTo(c.px + d, c.py - d); sc.stroke(); sc.setLineDash([]);
      const recent = gen >= dernier && gen - dernier < 31;
      const texte = M.id === 'porte-non' ? 'sortie = ' + (recent ? '1' : '0') : ligne.nom === 'après' ? 'après : ' + v.filter((q) => q <= gen).length : ligne.nom === 'avant' ? 'avant : ' + v.filter((q) => q <= gen).length : 'ligne de lecture';
      etiquette(sc, c.px - d - 30, c.py + d + 16, texte, recent);
    });
    if (M.id === 'porte-non') {
      const pa = E(12, -6); etiquette(sc, pa.px, pa.py, 'canon A');
      const pb = E(68, -10); etiquette(sc, pb.px, pb.py, 'canon B');
      const bk = E(45 + 36 - 29 - 2, -4 + 17), r = Math.max(20, z * 4);
      sc.beginPath(); sc.arc(bk.px, bk.py, r, 0, 7); sc.setLineDash([4, 4]); sc.strokeStyle = 'rgba(255,205,150,.9)'; sc.lineWidth = 1.5; sc.stroke(); sc.setLineDash([]);
      etiquette(sc, Math.min(t.l - 100, bk.px + r + 40), bk.py + r + 16, M.voulu ? 'B = 1 · touche : boucher' : 'B = 0 · touche : ouvrir', true);
    } else {
      const c = E(10, -4); etiquette(sc, c.px, c.py, 'canon');
      if (M.id === 'mangeur') { const m2 = E(37, 14); etiquette(sc, m2.px, m2.py, 'mangeur'); }
    }
    /* la bande des passages : un trait par planeur vu par la première ligne, les 360 dernières générations */
    const larg = Math.min(360, t.l - 40), x0 = (t.l - larg) / 2, y = t.h - g.bas - 34;
    sc.fillStyle = 'rgba(2,12,18,.80)'; sc.fillRect(x0 - 10, y - 20, larg + 20, 48);
    sc.strokeStyle = 'rgba(150,225,225,.35)'; sc.lineWidth = 1; sc.beginPath(); sc.moveTo(x0, y + 14); sc.lineTo(x0 + larg, y + 14); sc.stroke();
    sc.strokeStyle = '#bfffee'; sc.lineWidth = 2;
    for (const q of M.passages[0]) { if (q > gen || gen - q > 360) continue; const x = x0 + larg * (1 - (gen - q) / 360); sc.beginPath(); sc.moveTo(x, y); sc.lineTo(x, y + 14); sc.stroke(); }
    sc.font = '400 12px "Voyages Sans", system-ui, sans-serif'; sc.textAlign = 'left'; sc.textBaseline = 'middle'; sc.fillStyle = 'rgba(200,235,235,.75)';
    sc.fillText('passages au fil du temps', x0, y - 9);
  }
  function toucher(api, g) {
    const M = api.meca;
    if (!M || M.id !== 'porte-non') return;
    const x = g.x - M.x0 - (45 + 36 - 29 - 2), y = g.y - M.y0 - (-4 + 17);
    if (Math.hypot(x, y) * api.vue.zoom < Math.max(34, api.vue.zoom * 5)) { M.voulu = 1 - M.voulu; api.ctx.son.jouer('clic', { force: 0.4 }); }
  }

  /* ── la bibliothèque des graines ── */
  function el(tag, cls, texte) { const e = document.createElement(tag); if (cls) e.className = cls; if (texte !== undefined) e.textContent = texte; return e; }
  function fiche(i) {
    const p = [];
    if (i.type === 'vaisseau' && i.periode) p.push('vitesse ' + i.c, 'période ' + i.periode);
    else if (i.type === 'mathusalem') p.push(i.duree + ' générations');
    else if (i.type === 'mangeur' || i.type === 'stable') p.push('immobile');
    else if (i.periode) p.push('période ' + i.periode);
    if (i.auteur) p.push(i.auteur + (i.an ? ', ' + i.an : ''));
    return p.join(' · ');
  }
  function bibliotheque(api) {
    const m = api.moteur, regle = m.lois.regle, racine = el('div', 'lo-bib');
    const liste = LO.motifs.liste.filter((i) => i.regle === regle);
    const u = A.universDe(regle);
    racine.appendChild(el('p', '', liste.length ? 'Choisis une graine, puis pose-la du doigt (' + (u ? u.nom : regle) + ').' : 'Aucune graine connue pour cette loi : dessine ou sème, ou reprends celles de Conway.'));
    for (const t of LO.motifs.types) {
      const v = (liste.length ? liste : LO.motifs.liste.filter((i) => i.regle === 'B3/S23')).filter((i) => i.type === t.id);
      if (!v.length) continue;
      racine.appendChild(el('h4', '', t.nom));
      const grille = el('div', 'lo-bib-grille');
      for (const i of v) {
        const b = el('button'); b.type = 'button'; b.title = i.phrase;
        const f = LO.motifs.forme(i.id);
        b.appendChild(A.vignette(f.cellules, f.l, f.h));
        b.appendChild(el('span', '', i.nom));
        b.appendChild(el('small', '', fiche(i)));
        b.addEventListener('click', () => { api.etat.motif = i.id; api.etat.outil = 'motif'; api.ctx.fermerFeuille(); api.ctx.toast(i.nom + ' : pose-le du doigt'); api.reglagesChanges(); });
        grille.appendChild(b);
      }
      racine.appendChild(grille);
    }
    /* importer et exporter au format RLE */
    racine.appendChild(el('h4', '', 'Format RLE'));
    const zone = el('textarea'); zone.placeholder = 'Colle ici un motif RLE (x = 3, y = 3, rule = B3/S23 …)'; zone.setAttribute('aria-label', 'Motif au format RLE');
    const ligne = el('div', 'lo-bib-ligne');
    const lire = el('button', '', 'Prendre ce motif'); lire.type = 'button';
    lire.addEventListener('click', () => {
      try {
        const p = LO.rle.lire(zone.value), r = p.regle || regle;
        if (LO.automate.lireRegle(r).type !== 'bs') throw new Error('ce motif est un circuit : va le poser sur le damier');
        if (r !== m.lois.regle) { api.avantDeModifier(); m.regler('regle', r); api.action(); }
        api.etat.importe = { regle: r, l: p.l, h: p.h, cellules: p.cellules };
        api.etat.motif = 'importe'; api.etat.outil = 'motif'; api.ctx.fermerFeuille(); api.ctx.toast(p.cellules.length + ' cellules lues : pose-les'); api.reglagesChanges();
      } catch (e) { api.ctx.toast('Impossible : ' + e.message); }
    });
    const ecrire = el('button', '', 'Écrire ce que je vois'); ecrire.type = 'button';
    ecrire.addEventListener('click', () => {
      const t = api.taille, a = api.versGrille(0, 0), b = api.versGrille(t.l, t.h);
      const x0 = Math.floor(a.x), y0 = Math.floor(a.y), ll = Math.min(m.l, Math.ceil(b.x) - x0), hh = Math.min(m.h, Math.ceil(b.y) - y0);
      const r = LO.rle.rogner(api.lireZone(x0, y0, ll, hh));
      if (!r.cellules.length) { api.ctx.toast('Rien à écrire ici.'); return; }
      if (r.l > LO.rle.limites.cote || r.h > LO.rle.limites.cote) { api.ctx.toast('Zone trop grande : zoome un peu.'); return; }
      zone.value = LO.rle.ecrire({ l: r.l, h: r.h, cellules: r.cellules, regle: m.lois.regle }); zone.select();
    });
    const fichier = el('button', '', 'Enregistrer le fichier'); fichier.type = 'button';
    fichier.addEventListener('click', () => {
      if (!zone.value.trim()) ecrire.click();
      if (zone.value.trim() && window.SOCLE && window.SOCLE.exporter) window.SOCLE.exporter(zone.value, 'motif.rle');
    });
    ligne.append(lire, ecrire, fichier);
    racine.append(zone, ligne);
    api.ctx.feuille('Graines', racine);
  }

  function selection(api, s, fermer) {
    const racine = el('div', 'lo-bib'), ligne = el('div', 'lo-bib-ligne');
    racine.appendChild(el('p', '', s.cellules.length + ' cellules dans un cadre de ' + s.l + ' × ' + s.h + '.'));
    const bouton = (nom, fn) => { const b = el('button', '', nom); b.type = 'button'; b.addEventListener('click', () => { fn(); api.ctx.fermerFeuille(); fermer(); api.reglagesChanges(); }); ligne.appendChild(b); };
    const effacer = () => api.moteur.poser(s.cellules.map(([x, y]) => [x + s.x, y + s.y, 0]));
    const garder = () => { const r = LO.rle.rogner(s.cellules); api.etat.importe = { regle: api.moteur.lois.regle, l: r.l, h: r.h, cellules: r.cellules }; api.etat.motif = 'importe'; api.etat.outil = 'motif'; };
    if (s.cellules.length) {
      bouton('Copier', garder);
      bouton('Déplacer', () => { garder(); api.avantDeModifier(); effacer(); api.action(); });
      bouton('Effacer', () => { api.avantDeModifier(); effacer(); api.action(); });
    }
    bouton('Annuler', () => {});
    racine.appendChild(ligne);
    api.ctx.feuille('Sélection', racine);
  }

  /* les vignettes : le départ composé sur une petite grille 3:4, dessiné sans le faire tourner */
  function vignette(d) {
    if (d.vignette) return d.vignette;
    let cellules, l = 96, h = 72;
    if (d.meca) {
      const m = LO.horlogers.monter(d.id);
      l = d.cadre[0]; h = d.cadre[1];
      cellules = m.cellules.map(([x, y, s]) => [x - d.centre[0] + l / 2, y - d.centre[1] + h / 2, s]).filter(([x, y]) => x >= 0 && y >= 0 && x < l && y < h);
    } else if (d.grand) cellules = [];
    else if (['kaleidoscope', 'etincelles', 'flottes', 'cathedrale'].includes(d.id)) {
      /* les lois explosives se reconnaissent à ce qu'elles deviennent */
      const c = d.id === 'etincelles' ? (() => { const a = LO.noyau.alea(5), v = []; soupe(a, l, h, v, 0, 0, l, h, 0.18); return v; })() : reflets(LO.noyau.alea(5), l, h, [[42, 30, 6, 0.4], [10, 8, 8, 0.35]]);
      const R = A.rapide(l, h, d.regle).poser(c);
      R.pas(d.id === 'cathedrale' ? 60 : 40);
      cellules = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const s = R.un(x, y); if (s) cellules.push([x, y, s]); }
    } else cellules = d.composer(l, h, 7, 0.35);
    return (d.vignette = A.vignette(cellules, l, h).toDataURL());
  }

  const PROFIL = {
    id: 'jardin', type: 'automate', l: L, h: L, regle: 'B3/S23', vitesse: 8, vitesseMax: 240, pasMax: 48, motifDepart: 'planeur',
    outils: [
      { id: 'main', nom: 'Main' }, { id: 'pinceau', nom: 'Dessiner' }, { id: 'soupe', nom: 'Semer' }, { id: 'gomme', nom: 'Gomme' },
      { id: 'motif', nom: 'Graines' }, { id: 'cadre', nom: 'Cadre' },
    ],
    ouverture(api) { appliquer(api, 'archipels'); api.etat.preset = 'archipels'; api.sauver(); },
    tourner, appliquer,
    pas(api, n) { if (api.meca) pasMecanique(api, n); else api.moteur.pas(n); },
    scene, toucher, bibliotheque, selection,
    prereglages() {
      return A.departs.map((d) => {
        const i = d.meca ? LO.horlogers.liste.find((q) => q.id === d.id) : d;
        return { id: d.id, nom: i.nom, phrase: i.phrase, vignette: vignette(d) };
      });
    },
    reglages(api) {
      const m = api.moteur, loi = m.loi(), e = api.etat;
      const out = [
        { cle: 'densite', nom: 'Densité du semis', type: 'curseur', min: 5, max: 90, pas: 5, valeur: e.densite, unite: '%', groupe: 'outil' },
        { cle: 'graine', nom: 'Numéro du hasard', type: 'curseur', min: 1, max: 999, pas: 1, valeur: e.graine, unite: '', groupe: 'avance' },
        { cle: 'regle', nom: 'Univers', type: 'choix', valeur: loi.regle, groupe: 'loi', options: A.univers.map((u) => ({ id: u.regle, nom: u.nom })) },
        { cle: 'etats', nom: 'États (repos compris)', type: 'curseur', min: 2, max: 9, pas: 1, valeur: loi.etats, unite: '', groupe: 'loi' },
      ];
      for (let k = 0; k <= 8; k++) out.push({ cle: 'n' + k, nom: 'Naît avec ' + k, type: 'bascule', valeur: loi.naissance.includes(k), groupe: 'loi' });
      for (let k = 0; k <= 8; k++) out.push({ cle: 's' + k, nom: 'Survit avec ' + k, type: 'bascule', valeur: loi.survie.includes(k), groupe: 'loi' });
      return out;
    },
    regler(api, cle, v) {
      const m = api.moteur;
      let r = null, c;
      if (cle === 'regle') r = String(v);
      else if (cle === 'etats' || (c = /^([ns])([0-8])$/.exec(cle))) {
        const loi = m.loi(), n = A.masque(loi.naissance), s = A.masque(loi.survie);
        const nn = c && c[1] === 'n' ? (v ? n | (1 << c[2]) : n & ~(1 << c[2])) : n;
        const ss = c && c[1] === 's' ? (v ? s | (1 << c[2]) : s & ~(1 << c[2])) : s;
        r = A.ecrireRegle({ type: 'bs', naissance: nn, survie: ss, etats: cle === 'etats' ? Math.max(2, Math.min(9, +v)) : loi.etats });
      }
      if (!r) return;
      api.meca = null;
      api.avantDeModifier(); m.regler('regle', r); api.action(); api.reglagesChanges();
    },
    etat(api) {
      const M = api.meca;
      return Object.assign(M ? { meca: { id: M.id, x0: M.x0, y0: M.y0, B: M.B, voulu: M.voulu, passages: M.passages } } : {}, api.ecran ? { plein: api.ecran } : {});
    },
    restaurer(api, e) {
      if (e.moteur === undefined) return;
      api.ecran = e.plein || null;
      const M = e.meca;
      api.meca = null;
      if (M) {
        const m = LO.horlogers.monter(M.id);
        api.meca = Object.assign({ m, present: m.lignes.map(() => false) }, M, { passages: m.lignes.map((q, k) => (M.passages && M.passages[k] ? M.passages[k].slice() : [])) });
      }
    },
    completer(api, instance) {
      /* lecture simple des populations (extension : instance.statistiques()) */
      const courbe = [];
      let derniere = -1;
      instance.statistiques = function () {
        const m = api.moteur, p = m.populations();
        if (m.generation !== derniere) { courbe.push([m.generation, p.vivantes, p.mourantes]); if (courbe.length > 240) courbe.shift(); derniere = m.generation; }
        return Object.assign({ generation: m.generation, courbe: courbe.slice() }, p);
      };
    },
  };

  LO.bancs.jardin = {
    id: 'jardin', nom: 'Le jardin', phrase: 'Des cellules naissent, meurent et voyagent, selon une seule phrase.', moteur: 'automate',
    creer(hote, ctx) {
      let api0 = null;
      const profil = Object.assign({}, PROFIL, {
        forme(id, quarts, miroir) {
          if (id === 'importe') { const p = api0.etat.importe; return p ? LO.rle.tourner(p, quarts, miroir) : null; }
          return LO.motifs.forme(id, quarts, miroir);
        },
        completer(api, instance) { api0 = api; PROFIL.completer(api, instance); },
      });
      return A.banc(hote, ctx, profil);
    },
  };
})(window.LO);
