/* Le Blob · scène « Le labyrinthe » : il occupe tout le dédale, se retire des impasses et garde un chemin (d'après Nakagaki, 2000).
 * La partie BL.labyrinthe (dédales, plus court chemin, chemin du blob) est sans DOM : essayée dans Node. */
(function (g) {
  'use strict';
  const BL = g.BL = g.BL || {};
  const L = 32, P = 20, X0 = -10.5, X1 = 10.5, Z0 = -7.5, Z1 = 7.5, E = 0.34;
  const cadre = [[[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1], [X0, Z0]]];
  const hasard = (s) => () => (s = s * 48271 % 2147483647) / 2147483647;
  /* dédale en cases, creusé en profondeur, puis deux portes de plus : il y a plusieurs chemins, dont un meilleur */
  function grille(nx, nz, graine, portes) {
    const h = hasard(graine), cx = (X1 - X0) / nx, cz = (Z1 - Z0) / nz, vu = new Set(['0,0']), ouvert = new Set(), pile = [[0, 0]], cle = (a, b) => [a, b].map((q) => q.join(',')).sort().join('|');
    while (pile.length) { const [i, j] = pile[pile.length - 1], v = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < nx && b < nz && !vu.has(a + ',' + b)); if (!v.length) { pile.pop(); continue; } const n = v[h() * v.length | 0]; ouvert.add(cle([i, j], n)); vu.add(n.join(',')); pile.push(n); }
    const fermes = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const n of [[i + 1, j], [i, j + 1]]) if (n[0] < nx && n[1] < nz && !ouvert.has(cle([i, j], n))) fermes.push([[i, j], n]);
    for (let k = 0; k < portes; k++) fermes.splice(h() * fermes.length | 0, 1);
    return fermes.map(([[i, j], [a]]) => a > i ? [[X0 + (i + 1) * cx, Z0 + j * cz], [X0 + (i + 1) * cx, Z0 + (j + 1) * cz]] : [[X0 + i * cx, Z0 + (j + 1) * cz], [X0 + (i + 1) * cx, Z0 + (j + 1) * cz]]);
  }
  const DEDALES = [
    { id: 'classique', nom: 'Le classique', A: [-9, -6], B: [9, 6], murs: () => grille(7, 5, 11, 3), mot: 'Deux repas, un dédale. Il va tout remplir, puis faire le ménage.' },
    { id: 'routes', nom: 'Deux routes', A: [-8.6, 0.4], B: [8.6, 0.4], mot: 'En haut, c’est court. En bas, c’est le détour. Il n’a pas de GPS.',
      murs: () => [[[-6.5, -1], [6.5, -1], [6.5, 5], [-6.5, 5], [-6.5, -1]], [[-10.5, -4], [10.5, -4]], [[-10.5, 6.9], [10.5, 6.9]]] },
    { id: 'u', nom: 'Le piège en U', A: [-9, 0], B: [8.6, 0], mot: 'Le repas sent bon, tout droit. Tout droit, il y a un mur.',
      murs: () => [[[-2, -4.6], [3.5, -4.6], [3.5, 3], [-2, 3]], [[-10.5, 5.6], [-4, 5.6]], [[6, -7.5], [6, -3.5]]] }
  ];
  function monde(d) {
    const pas = Math.max(0.1, Math.sqrt(L * P / 64000)), nx = Math.round(L / pas), nz = Math.round(P / pas), interdit = new Float32Array(nx * nz);
    const murs = cadre.concat(d.lignes || d.murs()).map((l) => ({ ligne: l, e: E }));
    /* tout ce qu'on ne peut pas atteindre depuis le premier repas est fermé : pas de blob enfermé dans un recoin */
    const plein = new Uint8Array(nx * nz), mx = (i) => (i + 0.5) / nx * L - L / 2, mz = (j) => (j + 0.5) / nz * P - P / 2;
    for (const w of murs) for (let k = 1; k < w.ligne.length; k++) { const a = w.ligne[k - 1], b = w.ligne[k], m = 0.3, i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - m + L / 2) / L * nx)), i1 = Math.min(nx - 1, Math.ceil((Math.max(a[0], b[0]) + m + L / 2) / L * nx)), j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - m + P / 2) / P * nz)), j1 = Math.min(nz - 1, Math.ceil((Math.max(a[1], b[1]) + m + P / 2) / P * nz)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (distSeg(mx(i), mz(j), a, b) <= E / 2) plein[j * nx + i] = 1; }
    const vu = new Uint8Array(nx * nz), file = [Math.floor((d.A[1] + P / 2) / P * nz) * nx + Math.floor((d.A[0] + L / 2) / L * nx)]; vu[file[0]] = 1;
    for (let u = 0; u < file.length; u++) { const k = file[u], i = k % nx, j = k / nx | 0; for (const q of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, j > 0 ? k - nx : -1, j < nz - 1 ? k + nx : -1]) if (q >= 0 && !vu[q] && !plein[q]) { vu[q] = 1; file.push(q); } }
    for (let k = 0; k < nx * nz; k++) if (!vu[k]) interdit[k] = 1;
    return { l: L, p: P, interdit, murs, flocons: [{ id: 'A', x: d.A[0], z: d.A[1], r: 0.6, eternel: true }, { id: 'B', x: d.B[0], z: d.B[1], r: 0.6, eternel: true }] };
  }
  const distSeg = (x, z, a, b) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - a[0] - u * t, z - a[1] - v * t); };
  /* le plus court chemin calculé : grille de 2 mm, puis tendu comme une ficelle */
  function court(d) {
    const h = 0.2, nx = Math.round((X1 - X0) / h) + 1, nz = Math.round((Z1 - Z0) / h) + 1, lignes = cadre.concat(d.lignes || d.murs()), plein = new Uint8Array(nx * nz);
    for (const l of lignes) for (let k = 1; k < l.length; k++) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (distSeg(X0 + i * h, Z0 + j * h, l[k - 1], l[k]) < E / 2 + 0.12) plein[j * nx + i] = 1;
    const idx = (p) => Math.round((p[1] - Z0) / h) * nx + Math.round((p[0] - X0) / h), src = idx(d.A), but = idx(d.B), dist = new Float64Array(nx * nz).fill(Infinity), av = new Int32Array(nx * nz).fill(-1), tas = [[0, src]]; dist[src] = 0;
    const sortir = () => { const t = tas[0], f = tas.pop(); if (tas.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= tas.length) break; if (k + 1 < tas.length && tas[k + 1][0] < tas[k][0]) k++; if (tas[k][0] >= f[0]) break; tas[i] = tas[k]; i = k; } tas[i] = f; } return t; };
    const mettre = (e) => { let i = tas.length; tas.push(e); while (i) { const m = (i - 1) >> 1; if (tas[m][0] <= e[0]) break; tas[i] = tas[m]; i = m; } tas[i] = e; };
    while (tas.length) { const [c, k] = sortir(); if (c > dist[k]) continue; if (k === but) break; const i = k % nx, j = k / nx | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj, q = b * nx + a; if ((!di && !dj) || a < 0 || b < 0 || a >= nx || b >= nz || plein[q]) continue; const v = c + h * Math.hypot(di, dj); if (v < dist[q]) { dist[q] = v; av[q] = k; mettre([v, q]); } } }
    if (!isFinite(dist[but])) return null;
    const c = []; for (let k = but; k >= 0; k = av[k]) c.push([X0 + (k % nx) * h, Z0 + (k / nx | 0) * h]); c.reverse();
    const libre = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.08); for (let s = 1; s < n; s++) if (plein[idx([a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n])]) return false; return true; };
    const tendu = [c[0]]; for (let i = 0; i < c.length - 1;) { let j = c.length - 1; while (j > i + 1 && !libre(c[i], c[j])) j--; tendu.push(c[j]); i = j; }
    return { points: tendu, longueur: BL.voies.longueur(tendu) };
  }
  /* le chemin que le blob tient à cet instant, et la part de ses veines restées ailleurs */
  function chemin(graphe, d) {
    const w = BL.voies(graphe), c = w.chemin(w.proche(d.A[0], d.A[1], 0.9), w.proche(d.B[0], d.B[1], 0.9)); if (!c) return null;
    const pts = BL.voies.lisser(c.map((i) => w.s[i]), 6); let tout = 0, loin = 0;
    for (const a of graphe.aretes) for (let i = 1; i < a.points.length; i++) { const p = a.points[i - 1], q = a.points[i], n = Math.hypot(q[0] - p[0], q[1] - p[1]) * a.rayon * a.rayon, x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; let m = 9; for (let k = 1; k < pts.length && m > 1.5; k++) m = Math.min(m, distSeg(x, z, pts[k - 1], pts[k])); tout += n; if (m > 1.5) loin += n; }
    return { points: pts, longueur: BL.voies.longueur(pts), ailleurs: tout ? loin / tout : 1 };
  }
  BL.labyrinthe = { dedales: DEDALES, monde, court, chemin, depart: [{ x: 0, z: 0, r: 16, e: 0.42 }], X0, X1, Z0, Z1 };
  if (typeof module !== 'undefined' && module.exports) module.exports = BL;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* ── la scène ── */
(function (g) {
  'use strict';
  const BL = g.BL; if (!g.document) return; const Lb = BL.labyrinthe;
  const sv = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
  const ICO = { suivant: sv('<path d="M4 4h16v16H9M4 4v11h7v-5h5v6"/>'), dessin: sv('<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>'), encore: sv('<path d="M19 12a7 7 0 1 1-2.2-5.1M19 3v5h-5"/>'), court: sv('<path d="M4 18 10 8l5 6 5-9" stroke-dasharray="2.5 2.5"/>'), vite: sv('<path d="M4 6l7 6-7 6zM13 6l7 6-7 6z"/>'), lacher: sv('<path d="M7 4l13 8-13 8z"/>') };
  const sec = (t) => (t < 60 ? Math.round(t) + ' s' : (t / 60 | 0) + ' min ' + String(Math.round(t % 60) % 60).padStart(2, '0'));
  const fr = (x) => x.toFixed(1).replace('.', ',');

  const S = { id: 'labyrinthe', nom: 'Le labyrinthe', court: 'Labyrinthe', phrase: 'Il occupe tout, puis il ne garde que le bon chemin. Comme un vrai.', outils: ['main', 'sel', 'gomme', 'lampe', 'ciseaux', 'avoine'],
    ouvrir(H) {
      const T3 = g.THREE, s = { v: null, boutons: [] }; let n = 0, d = Lb.dedales[0], best = null, temps = 0, trouve = 0, tG = 0, h = null, montre = false, vite = false, dessin = false, traits = [], enCours = new Map(), groupe = null, ferme = false, gen = 0, accalmie = 0;
      const hud = document.createElement('div'); hud.className = 'bl-mot la'; hud.style.cssText = 'top:24px;bottom:auto;padding:5px 14px;font-size:13px;max-width:calc(100vw - 440px)'; (H.toile.parentNode || document.body).append(hud);
      const ruban = (pts, larg, y, mat, tirets) => { const P = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, px = -uz * larg / 2, pz = ux * larg / 2; for (let t = 0; t < L; t += tirets ? 0.5 : L) { const u = tirets ? Math.min(L, t + 0.28) : L, x0 = a[0] + ux * t, z0 = a[1] + uz * t, x1 = a[0] + ux * u, z1 = a[1] + uz * u; P.push(x0 + px, y, z0 + pz, x1 - px, y, z1 - pz, x1 + px, y, z1 + pz, x0 + px, y, z0 + pz, x0 - px, y, z0 - pz, x1 - px, y, z1 - pz); } } const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); return new T3.Mesh(geo, mat); };
      /* sous la gélatine : un émail crème tout uni (la rosace du plateau n'a rien à faire dans un dédale) */
      const email = Object.assign(document.createElement('canvas'), { width: 512, height: 320 }); { const x = email.getContext('2d'), f = x.createRadialGradient(256, 160, 40, 256, 160, 300); f.addColorStop(0, '#efe6d2'); f.addColorStop(1, '#cdbfa3'); x.fillStyle = f; x.fillRect(0, 0, 512, 320); let k = 7; const h = () => (k = k * 48271 % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { x.fillStyle = h() < 0.5 ? 'rgba(120,96,60,.10)' : 'rgba(255,252,240,.16)'; x.fillRect(h() * 512, h() * 320, 1.5, 1.5); } }
      const matCourt = new T3.MeshBasicMaterial({ color: 0x35d6c8, side: T3.DoubleSide }), matBois = new T3.MeshStandardMaterial({ color: 0xc79a63, roughness: 0.6 });
      const vider = () => { while (groupe && groupe.children.length) { const m = groupe.children.pop(); m.geometry.dispose(); } };
      const trace = () => { if (!s.v) return; vider(); if (montre && best && !dessin) groupe.add(ruban(best.points, 0.14, 1.0, matCourt, true)); if (dessin) for (const l of traits.concat([...enCours.values()])) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = new T3.Mesh(new T3.BoxGeometry(L + 0.34, 0.9, 0.34), matBois); m.position.set((a[0] + b[0]) / 2, 0.45, (a[1] + b[1]) / 2); m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); m.castShadow = true; groupe.add(m); } s.v.salir(); };
      const lancer = () => {
        if (s.v) { vider(); s.v.liberer(); s.v = null; } gen++; temps = 0; trouve = 0; h = null; tG = 0; best = dessin ? null : Lb.court(d);
        const m = Lb.monde(dessin ? { A: d.A, B: d.B, lignes: traits } : d); for (const w of m.murs) w.h = 0.9;
        const v = s.v = H.vivarium({ nom: 'labyrinthe', email, graine: 3 + n, monde: m, fragments: dessin ? [] : Lb.depart, volume: 130, mursVisibles: true, elevation: 1.12, marge: [0.93, 0.86] });
        groupe = new T3.Group(); v.surcouche(groupe); if (dessin) { v.surDoigt(doigt); } trace(); H.actualiser(); H.outil(H.outil()); };
      const doigt = (e) => { if (!dessin || e.type !== 'debut' && !enCours.has(e.id)) return false; const p = [Math.max(Lb.X0, Math.min(Lb.X1, e.x)), Math.max(Lb.Z0, Math.min(Lb.Z1, e.z))];
        if (e.type === 'debut') enCours.set(e.id, [p]); else { const l = enCours.get(e.id), q = l[l.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.7) { l.push(p); trace(); } if (e.type === 'fin' || e.type === 'annule') { enCours.delete(e.id); if (l.length > 1 && e.type === 'fin') { traits.push(l); H.son('clic', { gain: 0.4 }); } trace(); H.actualiser(); } } return true; };
      const bouton = (nom, icone, f, plus) => Object.assign({ nom, icone, f }, plus);
      s.boutons = [
        bouton('Dédale suivant', ICO.suivant, () => { dessin = false; n = (n + 1) % Lb.dedales.length; d = Lb.dedales[n]; lancer(); H.message(d.nom + '. ' + d.mot); }, { si: () => !dessin }),
        bouton('Lâcher le blob', ICO.lacher, () => { dessin = false; d = { id: 'tien', nom: 'Le tien', A: d.A, B: d.B, lignes: traits.slice() }; lancer(); if (!best) H.message('Tu as tout bouché : aucun chemin. Il va bouder.'); else H.message('Voyons ce qu’il pense de ton dédale.'); }, { si: () => dessin }),
        bouton('Dessine le tien', ICO.dessin, () => { dessin = !dessin; if (dessin) { traits = []; d = Lb.dedales[0]; lancer(); H.message('Dessine des cloisons au doigt, entre les deux flocons. Puis lâche la bête.', 7); } else { d = Lb.dedales[n]; lancer(); } }, { oui: () => dessin }),
        bouton('Effacer la dernière cloison', ICO.encore, () => { traits.pop(); trace(); }, { si: () => dessin }),
        bouton('Recommencer', ICO.encore, () => { lancer(); H.message('Même dédale, on efface sa mémoire.'); }, { si: () => !dessin }),
        bouton('Montrer le plus court chemin', ICO.court, () => { montre = !montre; trace(); H.actualiser(); if (montre) H.message('En pointillés : le plus court, calculé par une machine qui, elle, a triché : elle voit le plan.'); }, { oui: () => montre, si: () => !dessin }),
        bouton('Avance rapide', ICO.vite, () => { vite = !vite; H.actualiser(); H.message(vite ? 'On accélère. Il ne s’en plaindra pas.' : 'Retour à son allure.'); }, { oui: () => vite, si: () => !dessin })
      ];
      const releve = () => { const v = s.v, mien = gen; v.corps.graphe().then((gr) => { if (ferme || mien !== gen || dessin) return; h = Lb.chemin(gr, d); if (h && best && !trouve && h.ailleurs < 0.28 && temps > 8) { if (++accalmie >= 3) { trouve = temps; if (g.MENU) g.MENU.reussir('labyrinthe'); H.son('fanfare', { gain: 0.5 }); H.message(`Trouvé en ${sec(trouve)} : ${fr(h.longueur)} cm. Le plus court en fait ${fr(best.longueur)}.` + (h.longueur < best.longueur * 1.12 ? ' Sans cerveau, donc.' : ' Il a pris le chemin des écoliers.'), 9); } } else accalmie = 0; }); };
      s.pas = (dt) => { const v = s.v; if (!v) return; v.pas(dt); if (dessin) { hud.textContent = 'Dessine ton dédale'; return; } if (!v.corps.image) return; BL.geleeEnVeines(v, 32, 20, 0.12);
        if (!v.pause) { temps += dt; for (let k = 0; k < (vite ? 5 : 2); k++) v.corps.pas(Math.min(0.1, dt) * v.vitesse); }
        /* personne ne touche : une fois le chemin trouvé (ou après quatre minutes), le dédale suivant */
        if (d.id !== 'tien' && v.temps - v.dernierGeste > 30 && (trouve ? temps - trouve > 25 : temps > 240)) { n = (n + 1) % Lb.dedales.length; d = Lb.dedales[n]; lancer(); H.message(d.nom + '. ' + d.mot); return; }
        tG += dt; if (tG > 1) { tG = 0; releve(); }
        hud.textContent = (trouve ? 'trouvé en ' + sec(trouve) : sec(temps)) + (h && best ? ' · son chemin ' + fr(h.longueur) + ' cm · le plus court ' + fr(best.longueur) + ' cm' : ''); };
      s.dessiner = () => (s.v ? s.v.dessiner() : false);
      s.fermer = () => { ferme = true; gen++; hud.remove(); vider(); if (s.v) s.v.liberer(); s.v = null; matCourt.dispose(); matBois.dispose(); };
      lancer(); H.message(d.mot, 6);
      return s;
    } };
  BL.scenes = BL.scenes || []; BL.scenes.push(S);
})(typeof globalThis !== 'undefined' ? globalThis : this);
