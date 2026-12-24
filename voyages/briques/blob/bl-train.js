/* Le Blob · les voies tirées des veines et l'autorail rouge et crème.
 * La logique est sans DOM (essayée dans Node) : w = BL.voies(corps.graphe()) ; a = BL.autorail() ; a.voies(w) ; a.poser(x,z) ; a.aller({x,z}) ; a.pas(dt).
 * Il ne roule que sur une veine vivante : ni sur le mucus, ni à travers une coupure. BL.autorailModele(THREE) donne la maquette (longueur 1). */
(function (racine) {
  'use strict';
  const BL = racine.BL = racine.BL || {};
  const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const croise = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };

  /* Graphe fin : un sommet par point de veine ; poids = longueur, les grosses veines sont préférées. */
  BL.voies = function (g) {
    const S = [], cle = new Map(), A = [];
    const som = (p) => { const k = p[0].toFixed(3) + ',' + p[1].toFixed(3); let i = cle.get(k); if (i === undefined) { i = S.length; cle.set(k, i); S.push([p[0], p[1]]); A.push(new Map()); } return i; };
    let comp = null, gros = null;
    const lier = (i, j, r) => { if (i === j) return; comp = null; const w = d2(S[i], S[j]) * (1 + 0.035 / (r + 0.01)), o = A[i].get(j); if (o === undefined || w < o) { A[i].set(j, w); A[j].set(i, w); } };
    for (const a of g.aretes) { if (a.vivante === false) continue; let av = -1; for (const p of a.points) { const i = som(p); if (av >= 0) lier(av, i, a.rayon || 0.05); av = i; } }
    const w = { s: S, a: A, lier, som };
    const composantes = () => { comp = new Int32Array(S.length).fill(-1); gros = []; for (let i = 0; i < S.length; i++) { if (comp[i] >= 0) continue; const n = gros.length, file = [i]; comp[i] = n; for (let u = 0; u < file.length; u++) for (const j of A[file[u]].keys()) if (comp[j] < 0) { comp[j] = n; file.push(j); } gros.push(file.length); } };
    /* le sommet le plus proche ; une grande voie l'emporte sur un bout de veine isolé, même un peu plus près */
    w.proche = (x, z, rayon) => { if (!comp) composantes(); const R = rayon == null ? 1e9 : rayon; let b = -1, bs = -1, bd = R; for (let i = 0; i < S.length; i++) { if (!A[i].size) continue; const d = Math.hypot(S[i][0] - x, S[i][1] - z); if (d >= R) continue; const n = Math.min(gros[comp[i]], 40); if (n > bs || (n === bs && d < bd)) { b = i; bs = n; bd = d; } } return b; };
    /* Dijkstra depuis un sommet ; rend {cout, avant} */
    w.depuis = (src, but) => {
      const d = new Float64Array(S.length).fill(Infinity), av = new Int32Array(S.length).fill(-1), tas = [[0, src]]; d[src] = 0;
      const sortir = () => { const t = tas[0], f = tas.pop(); if (tas.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= tas.length) break; if (k + 1 < tas.length && tas[k + 1][0] < tas[k][0]) k++; if (tas[k][0] >= f[0]) break; tas[i] = tas[k]; i = k; } tas[i] = f; } return t; };
      const mettre = (e) => { let i = tas.length; tas.push(e); while (i) { const m = (i - 1) >> 1; if (tas[m][0] <= e[0]) break; tas[i] = tas[m]; i = m; } tas[i] = e; };
      while (tas.length) { const [c, i] = sortir(); if (c > d[i]) continue; if (i === but) break; for (const [j, p] of A[i]) { const v = c + p; if (v < d[j]) { d[j] = v; av[j] = i; mettre([v, j]); } } }
      return { cout: d, avant: av };
    };
    w.chemin = (i, j) => { if (i < 0 || j < 0) return null; const r = w.depuis(i, j); if (!isFinite(r.cout[j])) return null; const c = []; for (let k = j; k >= 0; k = r.avant[k]) c.push(k); return c.reverse(); };
    /* la lame passe : tout ce qu'elle croise est retiré tout de suite, sans attendre le prochain relevé */
    w.couper = (x1, z1, x2, z2) => { let n = 0; for (let i = 0; i < S.length; i++) for (const j of [...A[i].keys()]) if (j > i && croise([x1, z1], [x2, z2], S[i], S[j])) { A[i].delete(j); A[j].delete(i); n++; } comp = null; return n; };
    return w;
  };
  const longueurDe = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += d2(pts[i - 1], pts[i]); return L; };
  /* lissage léger : la maille du corps zigzague, pas la voie */
  const lisser = (pts, n) => { let q = pts; for (let k = 0; k < (n || 4); k++) q = q.map((p, i) => i && i < q.length - 1 ? [(q[i - 1][0] + 2 * p[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * p[1] + q[i + 1][1]) / 4] : p); return q; };
  BL.voies.lisser = lisser; BL.voies.longueur = longueurDe;

  BL.autorail = function (o) {
    o = o || {}; const VMAX = o.vmax || 1.1, ACC = 0.7, FREIN = 2.6;
    const a = { x: 0, z: 0, cap: 0, v: 0, etat: 'arret', but: null, pose: false, km: 0, surEvenement: null };
    let w = null, route = [], k = 1;                       // route : points lissés devant le train, route[0] = sa position
    const dire = (type, plus) => { if (a.surEvenement) a.surEvenement(Object.assign({ type, x: a.x, z: a.z }, plus)); };
    const etat = (e) => { if (e !== a.etat) { const avant = a.etat; a.etat = e; dire(e, { avant }); } };
    a.route = () => route.slice(k - 1);
    function tracer() {
      if (!a.but || !w) return false; const i = w.proche(a.x, a.z, 0.7), j = w.proche(a.but.x, a.but.z, 0.75);
      const c = i < 0 || j < 0 ? null : w.chemin(i, j); if (!c) { route = []; return false; }
      let pts = c.map((s) => w.s[s].slice());
      // ne pas repartir en arrière pour rejoindre le premier sommet
      if (pts.length > 1 && d2([a.x, a.z], pts[1]) <= d2(pts[0], pts[1]) + 0.02) pts.shift();
      pts = lisser([[a.x, a.z]].concat(pts), 3);
      const fourches = c.filter((s) => w.a[s].size > 2).map((s) => w.s[s]);
      route = pts; k = 1; a.fourches = fourches; return true;
    }
    /* la voie devant lui est-elle encore faite de veines, jusqu'au bout ? */
    function intacte() {
      if (!route.length || k >= route.length) return false; let p = [a.x, a.z];
      for (let i = k; i < route.length; i++) { const q = route[i], n = Math.max(1, Math.ceil(d2(p, q) / 0.15)); for (let s = 1; s <= n; s++) if (w.proche(p[0] + (q[0] - p[0]) * s / n, p[1] + (q[1] - p[1]) * s / n, 0.22) < 0) return false; p = q; }
      return Math.hypot(p[0] - a.but.x, p[1] - a.but.z) < 0.8;
    }
    a.voies = function (nw) {
      w = nw; if (!a.pose || !a.but || a.etat === 'arrive') return;
      if (a.etat === 'roule' && intacte()) return;          // tant que sa voie tient, il ne change pas d'idée
      const avant = route.length ? [route[Math.min(k, route.length - 1)][0] - a.x, route[Math.min(k, route.length - 1)][1] - a.z] : null;
      if (!tracer()) { if (a.etat === 'roule') { dire('coupee'); etat('freine'); } else if (a.etat !== 'freine') etat('attente'); return; }
      if (avant && a.v > 0.15 && route.length > 2) { const p = route[Math.min(3, route.length - 1)]; if ((p[0] - a.x) * avant[0] + (p[1] - a.z) * avant[1] < 0 && Math.hypot(avant[0], avant[1]) > 0.01) { a.v = 0; dire('rebrousse'); } }
      if (a.etat === 'attente' || a.etat === 'arret') { dire('repart', { avant: a.etat }); etat('roule'); } else if (a.etat === 'freine') { dire('detour'); etat('roule'); }
    };
    a.poser = function (x, z) { const i = w ? w.proche(x, z, 0.9) : -1; a.x = i >= 0 ? w.s[i][0] : x; a.z = i >= 0 ? w.s[i][1] : z; a.pose = true; a.v = 0; route = []; a.but = null; etat('arret'); return i >= 0; };
    a.aller = function (but) { a.but = but; if (tracer()) { etat('roule'); return true; } etat('attente'); return false; };
    a.couper = function (x1, z1, x2, z2) {
      if (w) w.couper(x1, z1, x2, z2); let devant = false;
      for (let i = k; i < route.length; i++) if (croise([x1, z1], [x2, z2], i === k ? [a.x, a.z] : route[i - 1], route[i])) { route.length = i; devant = true; break; }
      if (devant) { dire('coupee'); etat('freine'); }
      return devant;
    };
    a.pas = function (dt) {
      if (a.etat !== 'roule' && a.etat !== 'freine') { a.v = 0; return; }
      let reste = 0, p = [a.x, a.z]; for (let i = k; i < route.length; i++) { reste += d2(p, route[i]); p = route[i]; }
      let cible = VMAX; if (a.etat === 'freine') cible = 0; else if ((a.fourches || []).some((f) => Math.hypot(f[0] - a.x, f[1] - a.z) < 0.3)) cible = VMAX * 0.55;
      cible = Math.min(cible, Math.sqrt(2 * FREIN * 0.4 * Math.max(0, reste - 0.02)) + 0.12);
      a.v = a.v < cible ? Math.min(cible, a.v + ACC * dt) : Math.max(cible, a.v - FREIN * dt);
      let s = a.v * dt;
      while (s > 0 && k < route.length) { const q = route[k], d = Math.hypot(q[0] - a.x, q[1] - a.z); if (d > 1e-6) { let dc = Math.atan2(q[1] - a.z, q[0] - a.x) - a.cap; dc = Math.atan2(Math.sin(dc), Math.cos(dc)); if (Math.abs(dc) > Math.PI / 2) dc = Math.atan2(Math.sin(dc + Math.PI), Math.cos(dc + Math.PI)); a.cap += dc * Math.min(1, s * 6); }
        if (d <= s) { a.x = q[0]; a.z = q[1]; s -= d; a.km += d; k++; } else { a.x += (q[0] - a.x) * s / d; a.z += (q[1] - a.z) * s / d; a.km += s; s = 0; } }
      if (k >= route.length) {
        if (a.etat === 'freine') { if (route.length) a.v = 0; etat('attente'); }
        else if (a.but && Math.hypot(a.x - a.but.x, a.z - a.but.z) < 0.8) { a.v = 0; etat('arrive'); }
        else etat('attente');
      } else if (a.etat === 'freine' && a.v < 0.02) etat('attente');
    };
    return a;
  };

  /* ── mesures d'un réseau sur des villes : longueur de la partie utile, détour moyen, tenue à une coupure ── */
  BL.mesures = function (w, villes, km, rayon) {
    const som = villes.map((v) => w.proche(v.x, v.z, rayon || 0.75)), desservies = villes.filter((v, i) => som[i] >= 0);
    const utiles = new Map(); let sd = 0, nd = 0;                     // arêtes empruntées par au moins un trajet
    for (let i = 0; i < villes.length; i++) { if (som[i] < 0) continue; const r = w.depuis(som[i]);
      for (let j = i + 1; j < villes.length; j++) { if (som[j] < 0 || !isFinite(r.cout[som[j]])) continue; const c = []; for (let s = som[j]; s >= 0; s = r.avant[s]) c.push(s);
        for (let q = 1; q < c.length; q++) { const x = Math.min(c[q], c[q - 1]), y = Math.max(c[q], c[q - 1]); utiles.set(x + '-' + y, [x, y]); }
        const vol = Math.hypot(villes[i].x - villes[j].x, villes[i].z - villes[j].z), L = longueurDe(lisser(c.map((s) => w.s[s]), 6)); if (vol > 1) { sd += Math.max(1, L / vol); nd++; } } }
    // la partie utile, découpée en lignes (de carrefour à carrefour ou de ville à ville)
    const V = new Map(), voisin = (x, y) => { if (!V.has(x)) V.set(x, []); V.get(x).push(y); }; for (const [x, y] of utiles.values()) { voisin(x, y); voisin(y, x); }
    const gare = new Set(som.filter((s) => s >= 0)), noeud = (s) => gare.has(s) || V.get(s).length !== 2, vu = new Set(), lignes = [], k = (x, y) => Math.min(x, y) + '-' + Math.max(x, y);
    for (const s of V.keys()) if (noeud(s)) for (let t of V.get(s)) { if (vu.has(k(s, t))) continue; const c = [s]; let av = s; for (;;) { vu.add(k(av, t)); c.push(t); if (noeud(t)) break; const n = V.get(t).find((u) => u !== av); av = t; t = n; } lignes.push({ a: s, b: t, L: longueurDe(lisser(c.map((u) => w.s[u]), 6)) }); }
    let longueur = 0; for (const l of lignes) longueur += l.L;
    const paires = (sauf) => { const P = new Map(), f = (x) => { if (!P.has(x)) P.set(x, x); while (P.get(x) !== x) { P.set(x, P.get(P.get(x))); x = P.get(x); } return x; }; lignes.forEach((l, i) => { if (i !== sauf) P.set(f(l.a), f(l.b)); }); const n = new Map(); for (const s of som) if (s >= 0) n.set(f(s), (n.get(f(s)) || 0) + 1); let t = 0; for (const v of n.values()) t += v * (v - 1) / 2; return t; };
    const tot = paires(-1); let tenue = 0, poids = 0; lignes.forEach((l, i) => { tenue += paires(i) / (tot || 1) * l.L; poids += l.L; });
    return { desservies: desservies.length, total: villes.length, manquantes: villes.filter((v, i) => som[i] < 0).map((v) => v.nom || v.id), longueur: longueur * (km || 1), detour: nd ? sd / nd : 0, tenue: poids ? tenue / poids : 0, lignes: lignes.length };
  };
  /* le vrai réseau, sur les mêmes villes, sous la même forme */
  BL.reseauReel = function (carte, villes) {
    const V = new Map(villes.map((v) => [v.id, v])), aretes = [];
    for (const [x, y] of carte.reseau) { const a = V.get(x), b = V.get(y); if (!a || !b) continue; const n = Math.max(2, Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 0.3)), points = []; for (let i = 0; i <= n; i++) points.push([a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n]); aretes.push({ points, rayon: 0.1 }); }
    return BL.voies({ aretes });
  };

  /* Pour la gelée d'un réseau : elle gonfle le long des veines au lieu de tout recouvrir (la forme suit im.tubes, le voile ne compte qu'un peu). */
  BL.champVeines = function (im, l, p, voile, lignes) {
    const A = 64, B = 40, M = new Float32Array(A * B), t = new Float32Array(A * B), T = im.tubes, nx = im.nx, nz = im.nz;
    /* lignes connues (le réseau utile) : la gelée n'est plus qu'elles et les gares, le reste du corps ne pèse rien */
    if (lignes) { voile = 0; for (const [x1, z1, x2, z2] of lignes) { const a = Math.floor(((x1 + x2) / 2 + l / 2) / l * A), b = Math.floor(((z1 + z2) / 2 + p / 2) / p * B); if (a >= 0 && b >= 0 && a < A && b < B) M[b * A + a] = 0.6; } }
    for (let i = 0; i < (lignes ? 0 : T.nb); i++) { const o = i * 12, d = T.donnees, r = (Math.abs(d[o + 8]) + Math.abs(d[o + 9])) / 2; if (r < 0.035) continue; const w = Math.min(0.5, r * r * 25);
      for (let k = 0; k < 4; k++) { const u = (k + 0.5) / 4, a = Math.floor((d[o] + (d[o + 2] - d[o]) * u + l / 2) / l * A), b = Math.floor((d[o + 1] + (d[o + 3] - d[o + 1]) * u + p / 2) / p * B); if (a >= 0 && b >= 0 && a < A && b < B) M[b * A + a] = Math.min(1.2, M[b * A + a] + w); } }
    for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) { const i = Math.floor((a + 0.5) / A * nx), j = Math.floor((b + 0.5) / B * nz); M[b * A + a] += voile * (1 - Math.exp(-4 * Math.min(1.5, im.masse[j * nx + i]))); }
    for (const f of im.flocons) if (f.couvert > 0.35) { const a = Math.floor((f.x + l / 2) / l * A), b = Math.floor((f.z + p / 2) / p * B); if (a >= 0 && b >= 0 && a < A && b < B) M[b * A + a] += lignes ? 0.5 : 1.2; }
    const flou = (src, but, pas, n, m) => { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = pas === 1 ? j * A + i : i * A + j, q = pas === 1 ? 1 : A; but[k] = 0.5 * src[k] + 0.25 * ((i > 0 ? src[k - q] : 0) + (i < n - 1 ? src[k + q] : 0)); } };
    flou(M, t, 1, A, B); flou(t, M, A, B, A);
    let s = 0, n = 0; for (const x of M) if (x > 0.02) { s += x; n++; } const h = n ? 1.5 * s / n : 1; for (let i = 0; i < M.length; i++) M[i] = Math.max(0, M[i] - 0.02) / (1 + M[i] / h);
    return M;
  };
  /* à brancher sur un vivarium : la gelée suit alors les veines (rappelé à chaque image tant que la gelée n'est pas née) */
  BL.geleeEnVeines = function (v, l, p, voile) { const G = v.gelee && v.gelee(); if (!G || G.enVeines || !G.cible) return; const cible = G.cible; G.enVeines = true; G.cible = (M, a, b) => cible(v.corps.image && v.aspect() !== 'vrai' && M ? BL.champVeines(v.corps.image, l, p, voile, v.lignesGelee) : M, a || 64, b || 40); };

  /* ── la maquette : autorail rouge et crème, longueur 1 sur l'axe x, posé sur y = 0 ── */
  BL.autorailModele = function (T) {
    const toile = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
    const fond = (x, w, h) => { x.fillStyle = '#f4e4b4'; x.fillRect(0, 0, w, h); x.fillStyle = '#b4221c'; x.fillRect(0, h * 0.64, w, h); x.fillRect(0, 0, w, h * 0.08); x.fillStyle = '#f0c040'; x.fillRect(0, h * 0.6, w, h * 0.04); };
    const vitre = (x, X, Y, w, h) => { x.fillStyle = '#6c2418'; x.beginPath(); x.roundRect(X - 5, Y - 5, w + 10, h + 10, 12); x.fill(); const g = x.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, '#fff2b8'); g.addColorStop(1, '#f2a03c'); x.fillStyle = g; x.beginPath(); x.roundRect(X, Y, w, h, 9); x.fill(); };
    const cote = toile(1024, 256, (x, w, h) => { fond(x, w, h); for (let i = 0; i < 6; i++) { const X = 40 + i * 162; vitre(x, X, 40, 126, 92); if (i % 2 === 0) { x.fillStyle = '#5a3048'; x.beginPath(); x.arc(X + 62, 92, 18, 0, 7); x.fill(); x.fillRect(X + 36, 104, 52, 28); } } x.fillStyle = '#fbeab4'; x.font = '700 34px Georgia, serif'; x.textAlign = 'center'; x.fillText('AUTORAIL DU PÉRIGORD', w / 2, h * 0.86); });
    const nez = toile(256, 256, (x, w, h) => { fond(x, w, h); vitre(x, 30, 44, 84, 88); vitre(x, 142, 44, 84, 88); x.fillStyle = '#fbeab4'; x.font = '700 26px Georgia, serif'; x.textAlign = 'center'; x.fillText('PÉRIGORD', w / 2, h * 0.84); });
    const g = new T.Group(), mat = (o) => new T.MeshStandardMaterial(Object.assign({ roughness: 0.35, metalness: 0.1 }, o));
    const mc = mat({ map: cote, emissiveMap: cote, emissive: 0x404040 }), mn = mat({ map: nez, emissiveMap: nez, emissive: 0x404040 }), rouge = mat({ color: 0xa8241c }), noir = mat({ color: 0x24222a, roughness: 0.6 }), acier = mat({ color: 0xc4c8d4, metalness: 0.8, roughness: 0.3 }), feu = new T.MeshBasicMaterial({ color: 0xfff4c0 });
    const add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); g.add(o); return o; };
    add(new T.BoxGeometry(0.9, 0.2, 0.24), [mn, mn, rouge, noir, mc, mc], 0, 0.19, 0);
    const toit = new T.CylinderGeometry(0.12, 0.12, 0.9, 20, 1, false, 0, Math.PI); toit.rotateZ(Math.PI / 2); const t = add(toit, rouge, 0, 0.29, 0); t.scale.set(1, 0.5, 1);
    for (const x of [-0.22, 0, 0.22]) add(new T.BoxGeometry(0.09, 0.02, 0.08), mat({ color: 0xd8d4c4 }), x, 0.355, 0);
    add(new T.BoxGeometry(0.98, 0.035, 0.2), noir, 0, 0.075, 0);
    const roue = new T.CylinderGeometry(0.045, 0.045, 0.03, 16); roue.rotateX(Math.PI / 2);
    for (const x of [-0.34, -0.22, 0.22, 0.34]) for (const z of [-0.105, 0.105]) { add(roue, noir, x, 0.045, z); add(new T.CylinderGeometry(0.016, 0.016, 0.035, 8).rotateX(Math.PI / 2), acier, x, 0.045, z); }
    for (const s of [-1, 1]) for (const z of [-0.08, 0.08]) { add(new T.SphereGeometry(0.022, 10, 8), feu, s * 0.455, 0.135, z); add(new T.CylinderGeometry(0.012, 0.012, 0.05, 8).rotateZ(Math.PI / 2), acier, s * 0.49, 0.085, z); add(new T.CylinderGeometry(0.026, 0.026, 0.012, 10).rotateZ(Math.PI / 2), acier, s * 0.515, 0.085, z); }
    return g;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BL;
})(typeof globalThis !== 'undefined' ? globalThis : this);
