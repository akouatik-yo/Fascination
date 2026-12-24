/* Cherche et trouve · ct-noyau.js : données, géométrie des formes, mémoire de la partie. Sans écran : essayable avec Node. */
(function (g) {
  'use strict';
  const CT = (g.CT = g.CT || {});
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  CT.borne = borne;

  /* ───── formes : [[x,y],…] en pixels d'image ───── */
  const G = (CT.geo = {});
  G.dedans = (f, x, y) => {
    let d = false;
    for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
      const [xi, yi] = f[i], [xj, yj] = f[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
    }
    return d;
  };
  G.distance = (f, x, y) => { // au bord le plus proche
    let m = Infinity;
    for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
      const [ax, ay] = f[j], [bx, by] = f[i], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
      const t = l > 0 ? borne(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0;
      m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    }
    return m;
  };
  G.boite = (f) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of f) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return { x0, y0, x1, y1, l: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  G.centre = (f) => { // centre de gravité de la surface ; boîte si la forme est plate
    let a = 0, cx = 0, cy = 0;
    for (let i = 0, j = f.length - 1; i < f.length; j = i++) { const k = f[j][0] * f[i][1] - f[i][0] * f[j][1]; a += k; cx += (f[j][0] + f[i][0]) * k; cy += (f[j][1] + f[i][1]) * k; }
    if (Math.abs(a) < 1e-6) { const b = G.boite(f); return [b.cx, b.cy]; }
    return [cx / (3 * a), cy / (3 * a)];
  };
  G.eloignement = (f, x, y) => (G.dedans(f, x, y) ? 0 : G.distance(f, x, y)); // 0 dedans, sinon au bord
  /* tolérance autour du contour, en pixels d'écran : 22 en vue entière, de moins en moins quand on s'approche (10 au plus près) */
  G.tolerance = (zoom) => Math.max(10, 22 / Math.sqrt(Math.max(1, zoom || 1)));
  /* le doigt a-t-il touché la saynète `i` ? (x,y) en pixels d'image, ech = pixels d'écran par pixel d'image, zoom = fois la vue entière.
     Dedans : oui. À côté : oui dans la tolérance, sauf si une autre saynète du tableau est plus près du doigt. */
  G.touche = (formes, i, x, y, ech, zoom) => {
    const d = G.eloignement(formes[i], x, y);
    if (d === 0) return true;
    if (d * ech > G.tolerance(zoom)) return false;
    return !formes.some((f, j) => j !== i && G.eloignement(f, x, y) < d);
  };

  /* ───── données : CT_DONNEES (ct-donnees.js, fabriqué par construire.mjs) ───── */
  CT.GESTES = ['saute', 'tourne', 'tremble', 'cligne', 'souffle'];
  CT.tableaux = () => (g.CT_DONNEES && g.CT_DONNEES.tableaux) || [];
  CT.tableau = (id) => CT.tableaux().find((t) => t.id === id) || null;
  CT.formeImage = (dev, l, h) => dev.forme.map(([x, y]) => [x * l, y * h]);

  /* ───── mémoire : tout est rangé par tableau ; une devinette est désignée par sa clé (tirée de son texte), pas par son rang ───── */
  const CLE = 'cherche.v1';
  const vide = () => ({ v: 1, trouves: {}, courant: {}, indices: {}, vues: {}, dernier: null, muet: false });
  const M = (CT.memoire = { d: vide() });
  M.lire = () => {
    try { const x = JSON.parse(g.localStorage.getItem(CLE) || 'null'); if (x && x.v === 1) M.d = Object.assign(vide(), x); } catch (e) { M.d = vide(); }
    return M.d;
  };
  M.ecrire = () => { try { g.localStorage.setItem(CLE, JSON.stringify(M.d)); } catch (e) { /* stockage refusé ou plein : la partie continue sans mémoire */ } };
  M.trouve = (id, cle) => !!(M.d.trouves[id] && M.d.trouves[id][cle]);
  M.noter = (id, cle) => { (M.d.trouves[id] = M.d.trouves[id] || {})[cle] = 1; M.ecrire(); };
  M.compte = (t) => t.devinettes.reduce((n, d) => n + (M.trouve(t.id, d.cle) ? 1 : 0), 0);
  M.fini = (t) => t.devinettes.length > 0 && M.compte(t) === t.devinettes.length;
  M.niveau = (id, cle) => (M.d.indices[id] && M.d.indices[id][cle]) || 0;
  M.monter = (id, cle) => { const o = (M.d.indices[id] = M.d.indices[id] || {}); o[cle] = Math.min(4, (o[cle] || 0) + 1); M.ecrire(); return o[cle]; };
  M.recommencer = (id) => { delete M.d.trouves[id]; delete M.d.indices[id]; delete M.d.vues[id]; delete M.d.courant[id]; M.ecrire(); };
  /* la devinette suivante à chercher, à partir de `i` dans le sens `sens` (±1) ; -1 si tout est trouvé */
  M.suivante = (t, i, sens) => {
    const n = t.devinettes.length;
    for (let k = 0; k < n; k++) { const j = ((i + sens * k) % n + n) % n; if (!M.trouve(t.id, t.devinettes[j].cle)) return j; }
    return -1;
  };
})(typeof window !== 'undefined' ? window : globalThis);
