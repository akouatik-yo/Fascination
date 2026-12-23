/* Fourmilière (Voyages) — le nid : graphe borné de chambres et de galeries en coupe (creusé, éboulé, rebouché,
   recreusé : jamais « fini »), vie intérieure des fourmis (livraison, trophallaxie et traceur, soins et déplacement
   du couvain vers les chambres chaudes le jour et profondes la nuit, terrassement par boulettes sorties en déblais,
   éboueuses, reine qui pond, jardin fongique d'Atta), couvain en classes d'âge (coût constant), naissances et morts
   de vieillesse : la population oscille autour de sa consigne.
   Coordonnées de coupe : x en mm le long de la coupe (0 … largeur), y = profondeur en mm (0 = surface).
   Dépend de : fo-outils.js, fo-especes.js, fo-colonie.js. */
(function (FOU) {
  'use strict';
  const { TAU, clamp, lerp } = FOU.outils;
  const K = FOU.colonie, E = K.E, R = K.R, CH = K.CH;

  const BIN_OEUF = 14, BIN_LARVE = 18, BIN_NYMPHE = 16;   // secondes simulées par classe d'âge

  // ---------- Construction du graphe ----------
  function creer(monde, co, opts) {
    const rng = monde.rng, esp = co.E, cmp = esp.comportement;
    const larg = opts.largeur || 300, prof = opts.profondeur || 380;
    const nid = { largeur: larg, profondeur: prof, noeuds: [], aretes: [], suivant: null, version: 1, feuilles: 0, sale: true,
      tCycle: 0, tEboul: 120 + rng() * 200, couvainPoids: null, jardinTotal: 0, dechets: 0 };
    co.nid = nid;
    const N = (x, y, rx, ry, type, etat) => { nid.noeuds.push({ x, y, rx, ry, type, etat, age: 0, couvain: [0, 0, 0], jardin: 0, idx: nid.noeuds.length }); return nid.noeuds.length - 1; };
    const A = (a, b, w, etat) => {
      const na = nid.noeuds[a], nb = nid.noeuds[b];
      const mx = (na.x + nb.x) / 2, my = (na.y + nb.y) / 2, d = Math.hypot(nb.x - na.x, nb.y - na.y);
      const off = (rng() - 0.5) * d * 0.45;
      const nx = -(nb.y - na.y) / (d || 1), ny = (nb.x - na.x) / (d || 1);
      nid.aretes.push({ a, b, w, etat, kx: mx + nx * off, ky: my + ny * off, longueur: d * 1.08 });
      return nid.aretes.length - 1;
    };
    // entrées : x de coupe d'après la position des entrées sur le terrain
    const ex0 = co.entrees[0].x;
    const k = Math.min(1, (larg * 0.6) / Math.max(1, Math.max(...co.entrees.map(e => Math.abs(e.x - ex0))) * 2 + 1));
    const entreesN = co.entrees.map((e, i) => { const x = clamp(larg / 2 + (e.x - ex0) * k + (i ? (i % 2 ? 1 : -1) * 40 : 0), 30, larg - 30); e.coupeX = x; return N(x, 0, 3.5, 3, 'entree', 1); });
    const L = esp.L_mm, rC = (a, b) => (a + rng() * (b - a)) * Math.min(1.25, Math.max(1, L / 4));
    // étages : près de la surface (couvain chaud, réserve), milieu (repos, couvain), fond (reine, déchets)
    const etages = [0.1, 0.24, 0.4, 0.56, 0.72, 0.86];
    const sites = [];
    for (let e = 0; e < etages.length; e++) {
      const n = e === 0 ? 2 : (e % 2 ? 2 : 3) - (e === etages.length - 1 ? 1 : 0);
      for (let j = 0; j < n; j++) {
        const x = larg * (0.14 + (j + 0.5) / n * 0.72) + (rng() - 0.5) * larg * 0.12;
        const y = prof * etages[e] + (rng() - 0.5) * prof * 0.05;
        sites.push({ x: clamp(x, 26, larg - 26), y, e });
      }
    }
    // types
    const typer = (s, idx) => {
      if (s.e === etages.length - 1 && idx % 2 === 0) return 'reine';
      if (co.espece === 'atta-cephalotes') return s.e >= 4 && idx % 3 === 1 ? 'dechets' : (s.e === 0 ? 'reserve' : 'jardin');
      if (cmp.souterrain && s.e <= 1) return 'pucerons';
      if (s.e <= 1) return idx % 2 ? 'reserve' : 'couvain';
      if (s.e <= 3) return idx % 2 ? 'couvain' : 'repos';
      return idx % 2 ? 'repos' : 'couvain';
    };
    const ids = sites.map((s, idx) => N(s.x, s.y, rC(17, 28), rC(7, 10.5) * (co.espece === 'atta-cephalotes' ? 1.6 : 1), typer(s, idx), 0));
    // jamais deux chambres fondues l'une dans l'autre : il reste toujours un pilier de terre entre elles
    for (let it = 0; it < 3; it++) for (let p1 = 0; p1 < ids.length; p1++) for (let p2 = p1 + 1; p2 < ids.length; p2++) {
      const A = nid.noeuds[ids[p1]], B = nid.noeuds[ids[p2]];
      const dx = Math.abs(A.x - B.x), dy = Math.abs(A.y - B.y);
      if (dx >= A.rx + B.rx + 7 || dy >= (A.ry + B.ry) * 1.1 + 5) continue;   // déjà séparées
      if (dx / (A.rx + B.rx) > dy / (A.ry + B.ry)) { const k = Math.max(0.55, (dx - 7) / (A.rx + B.rx)); A.rx *= k; B.rx *= k; }   // côte à côte : on amincit
      else { const k = Math.max(0.55, (dy - 5) / ((A.ry + B.ry) * 1.1)); A.ry *= k; B.ry *= k; }                                  // l'une sur l'autre : on aplatit
    }
        // galeries : entrée → chambre la plus proche de l'étage 0 ; chaque chambre → plus proche de l'étage au-dessus ; quelques boucles
    // deux ouvrières s'y croisent, pas davantage : une grande espèce (coupeuses) ne creuse pas des tunnels larges comme ses chambres
    const g = L > 5 ? Math.max(4.6, L * 0.7) : Math.max(4.2, L * 1.15);
    entreesN.forEach((en) => {
      let best = -1, bd = 1e9; for (const id of ids) { const n = nid.noeuds[id]; if (sites[ids.indexOf(id)].e > 0) continue; const d = Math.abs(n.x - nid.noeuds[en].x); if (d < bd) { bd = d; best = id; } }
      A(en, best, g, 1);
    });
    for (let q = 0; q < ids.length; q++) {
      const s = sites[q]; if (s.e === 0) continue;
      let best = -1, bd = 1e9;
      for (let r = 0; r < ids.length; r++) { if (sites[r].e !== s.e - 1) continue; const d = Math.hypot(sites[r].x - s.x, sites[r].y - s.y); if (d < bd) { bd = d; best = r; } }
      A(ids[best], ids[q], g, 0);
      if (rng() < 0.35) { // boucle vers une voisine du même étage
        for (let r = 0; r < ids.length; r++) if (r !== q && sites[r].e === s.e && Math.abs(sites[r].x - s.x) < larg * 0.45) { A(ids[r], ids[q], g * 0.9, 0); break; }
      }
    }
    // état initial : les deux tiers supérieurs creusés, la chambre royale aussi (avec son chemin)
    const roy = nid.noeuds.findIndex(n => n.type === 'reine');
    const creuserChemin = (cible) => {
      let cur = cible, garde = 0;
      while (garde++ < 20) {
        nid.noeuds[cur].etat = 1;
        const ar = nid.aretes.find(a => a.b === cur); if (!ar) break; ar.etat = 1; cur = ar.a;
      }
    };
    for (const id of ids) if (nid.noeuds[id].y < prof * 0.5 && rng() < 0.85) creuserChemin(id);
    if (roy >= 0) creuserChemin(roy);
    nid.noeuds.forEach(n => { if (n.type === 'jardin' && n.etat > 0.9) n.jardin = 0.4 + rng() * 0.4; });
    recalculer(nid);
    // couvain réparti dans les chambres de couvain
    return nid;
  }

  // prochains sauts (BFS depuis chaque nœud sur les galeries creusées)
  function recalculer(nid) {
    const n = nid.noeuds.length;
    if (!nid.suivant || nid.suivant.length !== n * n) nid.suivant = new Int16Array(n * n);
    const S = nid.suivant; S.fill(-1);
    const voisins = nid.noeuds.map(() => []);
    nid.aretes.forEach((a, k) => { if (a.etat >= 0.97 && nid.noeuds[a.a].etat >= 0.6 && nid.noeuds[a.b].etat >= 0.6) { voisins[a.a].push([a.b, k]); voisins[a.b].push([a.a, k]); } });
    nid.voisins = voisins;
    const file = new Int16Array(n), prem = new Int16Array(n);
    for (let s = 0; s < n; s++) {
      const vu = new Uint8Array(n); let h = 0, t = 0; file[t++] = s; vu[s] = 1; prem[s] = s;
      while (h < t) {
        const u = file[h++];
        for (const [v] of voisins[u]) if (!vu[v]) { vu[v] = 1; prem[v] = u === s ? v : prem[u]; file[t++] = v; S[s * n + v] = prem[v]; }
      }
    }
    nid.version++; nid.sale = true;
  }
  function areteEntre(nid, a, b) { const v = nid.voisins[a]; for (let i = 0; i < v.length; i++) if (v[i][0] === b) return v[i][1]; return -1; }
  function noeudsDe(nid, type) { const r = []; nid.noeuds.forEach((n, i) => { if (n.type === type && n.etat >= 0.6) r.push(i); }); return r; }
  function accessible(nid, a, b) { return a === b || nid.suivant[a * nid.noeuds.length + b] >= 0; }

  // position sur une galerie (courbe de Bézier quadratique), décalée vers le plancher
  function surArete(nid, k, s, sortie) {
    const ar = nid.aretes[k], A = nid.noeuds[ar.a], B = nid.noeuds[ar.b];
    const u = 1 - s;
    const x = u * u * A.x + 2 * u * s * ar.kx + s * s * B.x, y = u * u * A.y + 2 * u * s * ar.ky + s * s * B.y;
    const tx = 2 * u * (ar.kx - A.x) + 2 * s * (B.x - ar.kx), ty = 2 * u * (ar.ky - A.y) + 2 * s * (B.y - ar.ky);
    const l = Math.hypot(tx, ty) || 1;
    let nx = -ty / l, ny = tx / l; if (ny < 0) { nx = -nx; ny = -ny; }
    const off = ar.w * 0.5 - 0.6;
    sortie.x = x + nx * off; sortie.y = y + ny * off; sortie.tx = tx / l; sortie.ty = ty / l;
    return sortie;
  }
  const TMP = { x: 0, y: 0, tx: 0, ty: 0 };
  // le plancher plat d'une chambre, tel que le dessine le champ de distance de la coupe (ellipse creusée à √état, aplatie à 0,78)
  function plancher(n) { return n.y + n.ry * Math.sqrt(Math.max(0.36, Math.min(1, n.etat))) * 0.78 - 0.15; }
  // point du plancher courbe d'une chambre à l'abscisse x (et pente)
  function solChambre(n, x) { const e = Math.sqrt(Math.max(0.36, Math.min(1, n.etat))), rx = n.rx * e, ry = n.ry * e; const u = clamp((x - n.x) / (rx * 0.98), -0.97, 0.97); const r = Math.sqrt(1 - u * u); const yc = n.y + ry * r * 0.95, yp = plancher(n); return { y: Math.min(yc, yp), pente: yc < yp ? Math.atan2(-u * ry, r * rx) : 0 }; }

  // ---------- Placement et trajets ----------
  function placer(monde, co, i) {
    const P = monde.P, nid = co.nid; if (!nid) return;
    let cands = nid.noeuds.map((n, k) => k).filter(k => nid.noeuds[k].etat >= 0.6 && nid.noeuds[k].type !== 'entree');
    if (P.role[i] === R.reine) { const r = noeudsDe(nid, 'reine'); if (r.length) cands = r; }
    else if (P.role[i] === R.nourrice) { const r = noeudsDe(nid, co.espece === 'atta-cephalotes' ? 'jardin' : 'couvain'); if (r.length) cands = r; }
    const k = cands[(monde.rng() * cands.length) | 0];
    if (k == null) return;
    poserDans(monde, co, i, k);
    if (co.coupe) { P.lieu[i] = K.L_NID; P.etat[i] = E.N_REPOS; P.t[i] = monde.rng() * 10; }
  }
  function poserDans(monde, co, i, k) {
    const P = monde.P, n = co.nid.noeuds[k];
    P.noeud[i] = k; P.arete[i] = -1; P.vers[i] = -1;
    P.cx[i] = n.x + (monde.rng() - 0.5) * n.rx * 1.3; P.cy[i] = plancher(n); P.dir[i] = monde.rng() < 0.5 ? 1 : -1;
  }
  function aller(monde, co, i, cible) {
    const P = monde.P; P.vers[i] = cible; P.etat[i] = E.N_VA;
  }

  // entrée par la surface
  function entrer(monde, co, i, k) {
    const P = monde.P, nid = co.nid;
    const nE = (k != null && k < co.entrees.length) ? k : 0;
    P.lieu[i] = K.L_NID; P.noeud[i] = nE; P.arete[i] = -1; P.cx[i] = nid.noeuds[nE].x; P.cy[i] = nid.noeuds[nE].y + 1;
    // tâche : livrer
    const ch = P.charge[i];
    let cible;
    if (ch === CH.FEUILLE) cible = plusProche(nid, nE, 'jardin');
    else if (ch === CH.PROIE || ch === CH.CADAVRE || ch === CH.GRAINE || ch === CH.MIETTE) cible = plusProche(nid, nE, 'reserve') ?? plusProche(nid, nE, 'couvain');
    else if (P.jabot[i] > 0.1) cible = plusProche(nid, nE, 'couvain') ?? plusProche(nid, nE, 'reserve');
    if (cible == null) cible = plusProche(nid, nE, 'repos') ?? nE;
    P.t[i] = 0; P.q[i] = 1;   // q > 0 : a quelque chose à livrer
    aller(monde, co, i, cible);
  }
  function plusProche(nid, de, type) {
    let best = null, bd = 1e9; const n = nid.noeuds.length;
    nid.noeuds.forEach((m, k) => {
      if (m.type !== type || m.etat < 0.6) return;
      if (k !== de && nid.suivant[de * n + k] < 0) return;
      const d = Math.hypot(m.x - nid.noeuds[de].x, m.y - nid.noeuds[de].y); if (d < bd) { bd = d; best = k; }
    });
    return best;
  }

  // ---------- Pas du nid ----------
  function pas(monde, co, dt) {
    const P = monde.P, rng = monde.rng, nid = co.nid;
    // couvain, ponte, naissances, réserve
    couvain(monde, co, dt);
    // les fourmis de la colonie
    const vNid = co.E.vitesse * 0.55;
    if (nid) { if (!nid.occ || nid.occ.length !== nid.noeuds.length) nid.occ = new Uint16Array(nid.noeuds.length); nid.occ.fill(0); for (let i = 0; i < P.n; i++) if (P.col[i] === co.index && P.lieu[i] === K.L_NID && P.arete[i] < 0 && P.noeud[i] >= 0) nid.occ[P.noeud[i]]++; }
    for (let i = 0; i < P.n; i++) {
      if (P.col[i] !== co.index) continue;
      const lieu = P.lieu[i];
      if (lieu === K.L_DANS) { pasAbri(monde, co, i, dt); continue; }
      if (lieu !== K.L_NID || !nid) continue;
      P.px[i] = P.cx[i]; P.py[i] = P.cy[i]; P.pa[i] = P.a[i];
      P.t[i] -= dt; P.age[i] += dt;
      const st = P.etat[i];
      if (st === E.N_VA) {
        if (P.arete[i] < 0) {
          const cur = P.noeud[i], cible = P.vers[i];
          if (cible < 0 || cible === cur) { arrive(monde, co, i); continue; }
          const nx = nid.suivant[cur * nid.noeuds.length + cible];
          if (nx < 0) { P.vers[i] = -1; P.etat[i] = E.N_REPOS; P.t[i] = 3; continue; }
          // d'abord rejoindre le départ de la galerie (le long du plancher de la chambre)
          const k = areteEntre(nid, cur, nx); if (k < 0) { P.etat[i] = E.N_REPOS; continue; }
          const ar = nid.aretes[k];
          const s0 = ar.a === cur ? 0 : 1;
          surArete(nid, k, s0, TMP);
          const dx = TMP.x - P.cx[i];
          if (Math.abs(dx) > 1.2 && nid.noeuds[cur].type !== 'entree') {
            const st2 = Math.sign(dx) * Math.min(Math.abs(dx), vNid * dt);
            P.cx[i] += st2; P.cy[i] = lerp(P.cy[i], plancher(nid.noeuds[cur]), Math.min(1, dt * 4)); P.dir[i] = dx > 0 ? 1 : -1; P.a[i] = 0;
            P.g[i] += Math.abs(st2) / co.E.L_mm * 5.2;
            continue;
          }
          P.arete[i] = k; P.s[i] = s0; P.dir[i] = ar.a === cur ? 1 : -1; P.noeud[i] = cur;
        }
        // le long de la galerie
        const k = P.arete[i], ar = nid.aretes[k];
        const ds = vNid * dt / ar.longueur;
        P.s[i] += ds * P.dir[i];
        P.g[i] += vNid * dt / co.E.L_mm * 5.2;
        const fin = P.dir[i] > 0 ? P.s[i] >= 1 : P.s[i] <= 0;
        P.s[i] = clamp(P.s[i], 0, 1);
        surArete(nid, k, P.s[i], TMP);
        P.cx[i] = TMP.x; P.cy[i] = TMP.y;
        const tx = TMP.tx * P.dir[i], ty = TMP.ty * P.dir[i];
        P.a[i] = Math.atan2(ty, Math.abs(tx)) * (tx >= 0 ? 1 : -1);
        P.h[i] = tx >= 0 ? 1 : -1;   // sens de marche (profil retourné)
        if (fin) {
          P.noeud[i] = P.dir[i] > 0 ? ar.b : ar.a; P.arete[i] = -1;
          if (nid.noeuds[P.noeud[i]].type === 'entree' && P.etat[i] === E.N_VA && P.vers[i] === P.noeud[i]) { arrive(monde, co, i); }
        }
        continue;
      }
      // tâches immobiles ou flâneries dans une chambre
      const n = nid.noeuds[P.noeud[i]];
      if (!n) { P.noeud[i] = 0; continue; }
      if (n.etat < 0.5 && n.type !== 'entree') { // chambre éboulée : on part ailleurs
        const r = plusProche(nid, P.noeud[i], 'repos') ?? plusProche(nid, P.noeud[i], 'couvain');
        if (r != null) aller(monde, co, i, r); else { P.lieu[i] = K.L_DANS; P.t[i] = 5 + rng() * 20; }
        continue;
      }
      if (P.t[i] <= 0 && !versEntreeOk(nid, co, P.noeud[i]) && P.role[i] !== R.reine) { P.lieu[i] = K.L_DANS; P.t[i] = 5 + rng() * 20; continue; }
      // petite flânerie le long du plancher
      if (rng() < dt * 0.4) P.dir[i] = rng() < 0.5 ? 1 : -1;
      const bouge = st !== E.N_PONTE && st !== E.N_DONNE && rng() < 0.7;
      if (bouge) {
        const v = vNid * (st === E.N_REPOS ? 0.15 : 0.35);
        const nx = P.cx[i] + P.dir[i] * v * dt;
        if (Math.abs(nx - n.x) < n.rx * 0.9) { P.cx[i] = nx; P.g[i] += v * dt / co.E.L_mm * 5.2; } else P.dir[i] = -P.dir[i];
        P.h[i] = P.dir[i];
      }
      if (n.type === 'entree') P.cy[i] = lerp(P.cy[i], n.y + 1, Math.min(1, dt * 5));
      else { const sc = solChambre(n, P.cx[i]); P.cy[i] = lerp(P.cy[i], sc.y, Math.min(1, dt * 6)); P.a[i] = sc.pente * (P.h[i] < 0 ? -1 : 1); }
      if (P.t[i] > 0) continue;
      tacheSuivante(monde, co, i);
    }
    // cycle du nid : creusement, abandon, éboulement
    cycle(monde, co, dt);
  }
  function courbure(n, x) { const u = (x - n.x) / n.rx; return -n.ry * 0.5 * Math.min(1, u * u) * 0 + n.ry * 0.25 * u * u; }

  // arrivée à destination
  function arrive(monde, co, i) {
    const P = monde.P, nid = co.nid, rng = monde.rng;
    const k = P.noeud[i], n = nid.noeuds[k];
    P.vers[i] = -1; P.arete[i] = -1;
    if (n.type === 'entree' && P.etat[i] === E.N_VA && P.q[i] === 0) {
      // sortie vers la surface
      if (K.sortir(monde, i, co, k < co.entrees.length ? k : 0)) return;
      P.etat[i] = E.N_REPOS; P.t[i] = 5; return;
    }
    // livraison
    const ch = P.charge[i];
    if (P.q[i] > 0) {
      P.q[i] = 0;
      if (ch === CH.FEUILLE) { n.jardin = Math.min(1.6, n.jardin + 0.03); nid.jardinTotal++; P.charge[i] = 0; P.etat[i] = E.N_JARDINE; P.t[i] = 4 + rng() * 6; return; }
      if (ch && ch !== CH.COUVAIN && ch !== CH.BOULETTE) { P.charge[i] = 0; nid.dechets += ch === CH.PROIE || ch === CH.CADAVRE ? 1 : 0.3; }
      if (P.jabot[i] > 0.1) { P.etat[i] = E.N_DONNE; P.t[i] = 3 + rng() * 3; return; }
    }
    if (ch === CH.COUVAIN && n.type === 'couvain') { // dépose l'élément de couvain porté
      n.couvain[P.chargeV[i]] = (n.couvain[P.chargeV[i]] || 0) + 1; P.charge[i] = 0;
    }
    P.etat[i] = E.N_REPOS; P.t[i] = 2 + rng() * 6;
  }

  // que faire maintenant ?
  function tacheSuivante(monde, co, i) {
    const P = monde.P, nid = co.nid, rng = monde.rng;
    const role = P.role[i], cur = P.noeud[i], st = P.etat[i];
    if (st === E.N_DONNE) { trophallaxie(monde, co, i); P.etat[i] = E.N_REPOS; P.t[i] = 4 + rng() * 10; return; }
    if (st === E.N_CREUSE) {
      // une boulette arrachée au front : on la sort
      const f = nid.front;
      if (f) { avancerFront(monde, co, f, 0.035); }
      P.charge[i] = CH.BOULETTE; P.chargeV[i] = (rng() * 4) | 0;
      versSortie(monde, co, i); return;
    }
    if (role === R.reine) { P.etat[i] = E.N_PONTE; P.t[i] = 6 + rng() * 6; return; }
    const jour = 1 - monde.nuit;
    const pluie = monde.pluie;
    if (P.jabot[i] > 0.3 && role !== R.reine && rng() < 0.45) { P.etat[i] = E.N_DONNE; P.t[i] = 1.5 + rng() * 2; return; }
    if (role === R.nourrice || role === R.minime && co.espece !== 'atta-cephalotes') {
      // déplacer le couvain vers la chambre voulue (chaude le jour, profonde la nuit), sinon soigner
      if (co.espece === 'atta-cephalotes') { const j = plusProche(nid, cur, 'jardin'); if (j != null && j !== cur && rng() < 0.3) { aller(monde, co, i, j); return; } P.etat[i] = E.N_JARDINE; P.t[i] = 6 + rng() * 8; return; }
      const cv = noeudsDe(nid, 'couvain'); if (!cv.length) { P.etat[i] = E.N_SOIGNE; P.t[i] = 8; return; }
      cv.sort((a, b) => nid.noeuds[a].y - nid.noeuds[b].y);
      const voulu = jour > 0.5 ? cv[0] : cv[cv.length - 1];
      const n = nid.noeuds[cur];
      if (n.type === 'couvain' && cur !== voulu && rng() < 0.45) {
        let tp = -1; for (let q = 0; q < 3; q++) if (n.couvain[q] >= 1) { tp = q; if (rng() < 0.5) break; }
        if (tp >= 0 && accessible(nid, cur, voulu)) { n.couvain[tp] -= 1; P.charge[i] = CH.COUVAIN; P.chargeV[i] = tp; aller(monde, co, i, voulu); return; }
      }
      if (n.type !== 'couvain' && rng() < 0.6) { const c = cv[(rng() * cv.length) | 0]; if (accessible(nid, cur, c)) { aller(monde, co, i, c); return; } }
      P.etat[i] = E.N_SOIGNE; P.t[i] = 5 + rng() * 10; co.couvain.faim = Math.max(0, co.couvain.faim - 0.02); return;
    }
    if (role === R.minime) { const j = plusProche(nid, cur, 'jardin'); if (j != null && j !== cur) { aller(monde, co, i, j); return; } if (rng() < 0.25) { versSortie(monde, co, i); return; } P.etat[i] = E.N_JARDINE; P.t[i] = 8; return; }
    if (role === R.creuseuse) {
      if (!nid.front) choisirFront(monde, co);
      const f = nid.front;
      if (f && rng() < 0.8) {
        const cible = f.depuis;
        if (cible === cur) { P.etat[i] = E.N_CREUSE; P.t[i] = 3 + rng() * 4; P.cx[i] = lerp(P.cx[i], f.x, 0.6); P.h[i] = f.x > P.cx[i] ? 1 : -1; return; }
        if (accessible(nid, cur, cible)) { aller(monde, co, i, cible); return; }
      }
      P.etat[i] = E.N_REPOS; P.t[i] = 6 + rng() * 10; return;
    }
    if (role === R.eboueuse && nid.dechets >= 1 && rng() < 0.5) {
      nid.dechets -= 1; P.charge[i] = CH.DECHET; P.chargeV[i] = (rng() * 3) | 0;
      if (co.espece === 'atta-cephalotes') { const d = plusProche(nid, cur, 'dechets'); if (d != null) { P.charge[i] = 0; aller(monde, co, i, d); return; } }
      versSortie(monde, co, i); return;
    }
    // butineuses, gardiennes, soldates : ressortir (pas sous la pluie, rarement la nuit)
    const sortent = role === R.fourrageuse || role === R.eclaireuse || role === R.gardienne || role === R.soldate || role === R.eboueuse;
    const envie = pluie > 0.3 ? 0.02 : (jour > 0.4 ? 0.85 : 0.25 + co.E.comportement.nocturne * 0.5);
    if (sortent && rng() < envie && dehorsOk(monde, co)) { versSortie(monde, co, i); return; }
    // sinon une chambre de repos, puis on recommence
    const r = rng() < 0.5 ? plusProche(nid, cur, 'repos') : null;
    if (r != null && r !== cur) { aller(monde, co, i, r); return; }
    P.etat[i] = E.N_REPOS; P.t[i] = 5 + rng() * 15;
    const nn = nid.noeuds[cur];
    if (co.coupe && nn && nn.type !== 'entree' && (nid.occ[cur] || 0) > nn.rx * 2 / co.E.L_mm * 0.55 && P.role[i] !== R.reine) { P.lieu[i] = K.L_DANS; P.t[i] = 15 + rng() * 40; }
  }
  function versEntreeOk(nid, co, k) { for (let j = 0; j < co.entrees.length; j++) if (accessible(nid, k, j)) return true; return false; }
  function dehorsOk(monde, co) { return co.dehors < co.cible * (monde.dehorsMax || 0.62); }
  function versSortie(monde, co, i) {
    const nid = co.nid, P = monde.P, cur = P.noeud[i];
    let best = -1, bd = 1e9;
    nid.noeuds.forEach((n, k) => { if (n.type !== 'entree') return; if (!co.entrees[k] || !co.entrees[k].ouverte) return; if (!accessible(nid, cur, k)) return; const d = Math.hypot(n.x - P.cx[i], n.y - P.cy[i]); if (d < bd) { bd = d; best = k; } });
    if (best < 0) { P.etat[i] = E.N_REPOS; P.t[i] = 4; return; }
    P.q[i] = 0; aller(monde, co, i, best);
  }

  // trophallaxie : partage du jabot avec une voisine (nourrice de préférence), traceur compris
  function trophallaxie(monde, co, i) {
    const P = monde.P;
    let best = -1, bd = 1e9;
    for (let j = 0; j < P.n; j++) {
      if (j === i || P.col[j] !== co.index || P.lieu[j] !== K.L_NID || P.noeud[j] !== P.noeud[i] || P.arete[j] >= 0) continue;
      if (P.jabot[j] > 0.6) continue;
      const d = Math.abs(P.cx[j] - P.cx[i]) + (P.role[j] === R.nourrice ? 0 : 20); if (d < bd) { bd = d; best = j; }
    }
    if (best < 0) { co.reserve = Math.min(400, co.reserve + P.jabot[i] * 2); P.jabot[i] = 0; P.traceur[i] = 0; return; }
    donner(monde, i, best);
    // la receveuse vient au contact
    P.cx[best] = P.cx[i] + (P.cx[best] > P.cx[i] ? 1 : -1) * co.E.L_mm * 1.05; P.h[best] = P.cx[best] > P.cx[i] ? -1 : 1; P.h[i] = -P.h[best];
    P.etat[best] = E.N_REPOS; P.t[best] = 2 + monde.rng() * 3; P.q[best] = 0;
  }
  function donner(monde, i, j) {
    const P = monde.P;
    const q = Math.min(P.jabot[i] * 0.5, 1 - P.jabot[j]); if (q <= 0) return;
    const conc = P.jabot[i] > 1e-4 ? P.traceur[i] / P.jabot[i] : 0;
    P.jabot[i] -= q; P.jabot[j] += q; P.traceur[i] -= q * conc; P.traceur[j] += q * conc;
    if (conc > 0.01) {
      P.gen[j] = Math.max(P.gen[j], P.gen[i] + 1);
      monde.traceur.partages++; monde.traceur.generations = Math.max(monde.traceur.generations, P.gen[j]);
      monde.traceur.recit.pousser({ t: monde.t, de: i, a: j, quantite: +(q * conc).toFixed(3), gen: P.gen[j] });
      if (monde.traceur.partages % 6 === 1) monde.signal('traceur', monde.colonies[P.col[i]], 0, 0, null, P.gen[j]);
    }
  }

  // colonies sans coupe : temps passé à l'abri, puis sortie
  function pasAbri(monde, co, i, dt) {
    const P = monde.P, rng = monde.rng;
    P.t[i] -= dt; P.age[i] += dt;
    if (P.t[i] > 0) return;
    const role = P.role[i];
    if ((role === R.reine || role === R.male) || (role === R.nourrice && !co.coupe)) { P.t[i] = 20 + rng() * 40; return; }
    const pluie = monde.pluie, jour = 1 - monde.nuit;
    if (co.bivouac) { P.t[i] = 5; return; }
    if (co.coupe && co.nid && (role === R.nourrice || rng() < 0.5)) {
      const cands = []; co.nid.noeuds.forEach((n, k) => { if (n.etat >= 0.6 && n.type !== 'entree' && (co.nid.occ[k] || 0) < n.rx * 2 / co.E.L_mm * 0.45 && versEntreeOk(co.nid, co, k)) cands.push(k); });
      if (cands.length) { const k = cands[(rng() * cands.length) | 0]; poserDans(monde, co, i, k); P.lieu[i] = K.L_NID; P.etat[i] = E.N_REPOS; P.t[i] = 3 + rng() * 10; co.nid.occ[k]++; return; }
    }
    const envie = pluie > 0.3 ? 0.02 : (jour > 0.4 ? 0.7 : 0.15 + co.E.comportement.nocturne * 0.5);
    if (rng() < envie && dehorsOk(monde, co)) {
      if (role === R.creuseuse) { P.charge[i] = CH.BOULETTE; P.chargeV[i] = (rng() * 4) | 0; }
      else if (role === R.eboueuse && rng() < 0.5) { P.charge[i] = CH.DECHET; P.chargeV[i] = (rng() * 3) | 0; }
      if (K.sortir(monde, i, co, null)) return;
    }
    P.t[i] = 6 + rng() * 18;
  }

  // ---------- Couvain (classes d'âge), ponte, naissances, morts ----------
  function couvain(monde, co, dt) {
    const cv = co.couvain, rng = monde.rng;
    if (co.bivouac) { cyclePopulation(monde, co, dt); return; }
    cv.acc = (cv.acc || 0) + dt;
    // ponte de la reine : selon la réserve et l'écart à la consigne
    const ecart = co.total < co.cible ? 1.5 : (co.total > co.cible * 1.1 ? 0.15 : 0.7);
    const taux = 0.12 * ecart * (co.reserve > 15 ? 1 : 0.35) * monde.reglages.population;
    cv.oeufs[0] += taux * dt;
    // les larves mangent
    let nl = 0; for (let k = 0; k < cv.larves.length; k++) nl += cv.larves[k];
    co.reserve = Math.max(0, co.reserve - (nl * 0.004 + co.total * 0.00035) * dt);
    cv.faim = clamp(cv.faim + dt * (co.reserve < 5 ? 0.02 : -0.01), 0, 1);
    // avance des classes
    if (cv.acc >= 2) {
      const step = cv.acc; cv.acc = 0;
      avancer(cv.oeufs, step / BIN_OEUF, (q) => { cv.larves[0] += q * 0.92; });
      avancer(cv.larves, step / BIN_LARVE, (q) => { cv.nymphes[0] += q * (1 - cv.faim * 0.6); });
      avancer(cv.nymphes, step / BIN_NYMPHE, (q) => {
        cv.eclosions = (cv.eclosions || 0) + q;
        while (cv.eclosions >= 1) {
          cv.eclosions -= 1;
          if (co.total < co.cible * 1.15) { const i = K.naitre(monde, co, null, null, false); if (i >= 0) { co.nes++; if (co.nes % 12 === 1) monde.signal('naissance', co, co.x, co.y); } }
        }
      });
      // répartition dans les chambres de couvain (pour la coupe)
      if (co.nid) repartirCouvain(monde, co);
    }
    cyclePopulation(monde, co, dt);
  }
  function avancer(bins, f, sortie) {
    f = Math.min(1, f);
    const n = bins.length;
    const q = bins[n - 1] * f; sortie(q); bins[n - 1] -= q;
    for (let k = n - 2; k >= 0; k--) { const m = bins[k] * f; bins[k] -= m; bins[k + 1] += m; }
  }
  function totalBins(b) { let s = 0; for (let k = 0; k < b.length; k++) s += b[k]; return s; }
  function repartirCouvain(monde, co) {
    const nid = co.nid, cv = co.couvain;
    const tot = [totalBins(cv.oeufs), totalBins(cv.larves), totalBins(cv.nymphes)];
    const ch = nid.noeuds.filter(n => n.type === 'couvain' && n.etat >= 0.6);
    if (!ch.length) return;
    // on garde la répartition relative des chambres (déplacée par les nourrices), on recale le total
    for (let q = 0; q < 3; q++) {
      let s = 0; for (const n of ch) s += Math.max(0, n.couvain[q]);
      if (s < 1e-3) { ch[0].couvain[q] = tot[q]; continue; }
      const k = tot[q] / s; for (const n of ch) n.couvain[q] = Math.max(0, n.couvain[q]) * k;
    }
  }
  // vieillesse : on examine quelques fourmis par pas (coût constant)
  function cyclePopulation(monde, co, dt) {
    const P = monde.P, rng = monde.rng;
    const vie = 2400 / Math.max(0.3, monde.reglages.renouvellement || 1);
    for (let n = 0; n < 6; n++) {
      const i = (rng() * P.n) | 0;
      if (P.col[i] !== co.index || P.lieu[i] === K.L_LIBRE) continue;
      if (P.role[i] === R.reine) continue;
      if (P.age[i] > vie * (0.7 + (i % 13) * 0.05)) {
        if (P.lieu[i] === K.L_NID && co.nid) co.nid.dechets += 1;
        K.mourir(monde, i, P.lieu[i] === K.L_SURF);
      }
    }
    // la légionnaire : la colonie ne fait pas de couvain visible ici ; renouvellement à effectif constant
    if (co.bivouac && co.total < co.cible && rng() < dt * 2) K.naitre(monde, co, null, null, true);
  }

  // ---------- Creusement cyclique ----------
  function choisirFront(monde, co) {
    const nid = co.nid, rng = monde.rng;
    const cands = [];
    nid.aretes.forEach((a, k) => {
      if (a.etat >= 0.97 && nid.noeuds[a.b].etat >= 0.97) return;
      const na = nid.noeuds[a.a], nb = nid.noeuds[a.b];
      if (na.etat >= 0.97 && (a.etat < 0.97 || nb.etat < 0.97)) cands.push(k);
      else if (nb.etat >= 0.97 && a.etat < 0.97 && na.etat < 0.97) cands.push(k);
    });
    if (!cands.length) { nid.front = null; return; }
    const rep = cands.filter(k => nid.noeuds[nid.aretes[k].a].etat >= 0.97 && nid.noeuds[nid.aretes[k].b].etat >= 0.97);
    const k = rep.length ? rep[(rng() * rep.length) | 0] : cands[(rng() * cands.length) | 0], a = nid.aretes[k];
    const depuis = nid.noeuds[a.a].etat >= 0.97 ? a.a : a.b, vers = depuis === a.a ? a.b : a.a;
    nid.front = { arete: k, depuis, vers, x: nid.noeuds[depuis].x, y: nid.noeuds[depuis].y };
  }
  function avancerFront(monde, co, f, q) {
    const nid = co.nid, a = nid.aretes[f.arete], nv = nid.noeuds[f.vers];
    if (a.etat < 0.97) { a.etat = Math.min(1, a.etat + q * 0.7); }
    else { nv.etat = Math.min(1, nv.etat + q * 0.45); }
    const s = a.a === f.depuis ? a.etat * 0.9 : 1 - a.etat * 0.9; surArete(nid, f.arete, clamp(s, 0, 1), TMP); f.x = TMP.x; f.y = TMP.y;
    nid.sale = true;
    if (a.etat >= 0.97 && nv.etat >= 0.97) {
      nid.front = null; recalculer(nid);
      if (nv.type === 'jardin') nv.jardin = 0.15;
      monde.signal('chambre', co, co.x, co.y);
    }
  }
  function cycle(monde, co, dt) {
    const nid = co.nid; if (!nid) return;
    const rng = monde.rng;
    nid.tCycle += dt;
    // les chambres anciennes vieillissent ; les galeries abandonnées se rebouchent doucement
    if (nid.tCycle > 3) {
      const st = nid.tCycle; nid.tCycle = 0;
      let creusees = 0; nid.noeuds.forEach(n => { if (n.type !== 'entree' && n.etat >= 0.97) creusees++; });
      const total = nid.noeuds.length - co.entrees.length;
      // quand le nid est presque complet, une chambre peu utile se rebouche : il restera toujours à creuser
      if (creusees > total * 0.82 && rng() < st / 90) {
        const c = nid.noeuds.map((n, k) => k).filter(k => { const n = nid.noeuds[k]; return n.etat >= 0.97 && n.type !== 'entree' && n.type !== 'reine' && feuille(nid, k); });
        if (c.length) { const k = c[(rng() * c.length) | 0]; nid.noeuds[k].etat = 0.55; const a = nid.aretes.find(x => x.b === k || x.a === k); if (a) a.etat = 0.5; recalculer(nid); }
      }
      // éboulement après la pluie (ou rarement sans)
      nid.tEboul -= st * (monde.pluie > 0.3 ? 4 : 1);
      if (nid.tEboul <= 0) {
        nid.tEboul = 240 + rng() * 360;
        const c = nid.aretes.map((a, k) => k).filter(k => nid.aretes[k].etat >= 0.97 && nid.noeuds[nid.aretes[k].b].type !== 'reine' && !pont(nid, k));
        if (c.length) {
          const k = c[(rng() * c.length) | 0]; nid.aretes[k].etat = 0.35; recalculer(nid);
          nid.eboulement = { x: (nid.noeuds[nid.aretes[k].a].x + nid.noeuds[nid.aretes[k].b].x) / 2, y: (nid.noeuds[nid.aretes[k].a].y + nid.noeuds[nid.aretes[k].b].y) / 2, t: monde.t };
          monde.signal('eboulement', co, co.x, co.y);
        }
      }
    }
  }
  // vrai si retirer la galerie k séparerait des chambres creusées de l'entrée
  function pont(nid, k) {
    const a = nid.aretes[k], e0 = a.etat; a.etat = 0;
    const n = nid.noeuds.length, vu = new Uint8Array(n), file = [];
    for (let j = 0; j < n; j++) if (nid.noeuds[j].type === 'entree') { vu[j] = 1; file.push(j); }
    while (file.length) { const u = file.pop(); nid.aretes.forEach(b => { if (b.etat < 0.97) return; const v = b.a === u ? b.b : b.b === u ? b.a : -1; if (v >= 0 && !vu[v] && nid.noeuds[v].etat >= 0.6) { vu[v] = 1; file.push(v); } }); }
    a.etat = e0;
    for (let j = 0; j < n; j++) if (nid.noeuds[j].etat >= 0.97 && !vu[j]) return true;
    return false;
  }
  function feuille(nid, k) { let d = 0; nid.aretes.forEach(a => { if ((a.a === k || a.b === k) && a.etat >= 0.97) d++; }); return d <= 1; }

  FOU.nid = { creer, recalculer, placer, entrer, pas, surArete, plancher, donner, totalBins, noeudsDe };
})(window.FOU = window.FOU || {});
