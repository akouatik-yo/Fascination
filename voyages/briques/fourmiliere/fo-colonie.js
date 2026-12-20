/* Fourmilière (Voyages) — colonies : la réserve de fourmis (tableaux typés de taille fixe, aucune allocation par
   pas), leurs états à la surface (recherche, piste, récolte, retour, traite des pucerons, découpe des feuilles,
   chasse, fuite, duel, raid), les phéromones (une piste et une odeur de nid par colonie, une alarme commune) sur la
   grille à tuiles actives, la grille spatiale des rencontres, la trophallaxie et le traceur (goutte marquée).
   La vie dans le nid est dans fo-nid.js ; le terrain, les objets et les visiteurs dans fo-terrain.js.
   Modèle de fourragement : Fascinations (« La Fourmilière » : deux antennes qui sentent la piste à gauche et à droite,
   piste déposée au retour, odeur du nid, évaporation et diffusion), complété des machines à états de la première
   fourmilière (jabot, traceur, déblais, proie portée à plusieurs).
   Dépend de : fo-outils.js, fo-especes.js. */
(function (FOU) {
  'use strict';
  const { TAU, clamp, angleDiff } = FOU.outils;

  // lieux
  const L_SURF = 0, L_NID = 1, L_DANS = 2, L_VOL = 3, L_MORT = 4, L_LIBRE = 5;
  // états de surface
  const E = {
    SORT: 1, CHERCHE: 2, BOIT: 3, RENTRE: 4, TRAITE: 5, COUPE: 6, CHASSE: 7, FUIT: 8, DUEL: 9, GARDE: 10,
    DEBLAI: 11, EBOUEUSE: 12, RAID: 13, BIVOUAC: 14, PORTE_PROIE: 15, VOL: 16, PERCHEE: 17, RAMASSE: 18,
    // états dans le nid (fo-nid.js)
    N_VA: 30, N_TACHE: 31, N_SORTIR: 32, N_REPOS: 33, N_DONNE: 34, N_CREUSE: 35, N_SOIGNE: 36, N_PONTE: 37, N_JARDINE: 38
  };
  const NOM_ETAT = {};
  NOM_ETAT[E.SORT] = 'sort'; NOM_ETAT[E.CHERCHE] = 'cherche'; NOM_ETAT[E.BOIT] = 'boit'; NOM_ETAT[E.RENTRE] = 'rentre';
  NOM_ETAT[E.TRAITE] = 'traite'; NOM_ETAT[E.COUPE] = 'coupe'; NOM_ETAT[E.CHASSE] = 'chasse'; NOM_ETAT[E.FUIT] = 'fuit';
  NOM_ETAT[E.DUEL] = 'duel'; NOM_ETAT[E.GARDE] = 'garde'; NOM_ETAT[E.DEBLAI] = 'deblai'; NOM_ETAT[E.EBOUEUSE] = 'porte';
  NOM_ETAT[E.RAID] = 'raid'; NOM_ETAT[E.BIVOUAC] = 'bivouac'; NOM_ETAT[E.PORTE_PROIE] = 'porte'; NOM_ETAT[E.VOL] = 'vole';
  NOM_ETAT[E.PERCHEE] = 'perchee'; NOM_ETAT[E.RAMASSE] = 'porte';
  NOM_ETAT[E.N_VA] = 'circule'; NOM_ETAT[E.N_TACHE] = 'repos'; NOM_ETAT[E.N_SORTIR] = 'sort'; NOM_ETAT[E.N_REPOS] = 'repos';
  NOM_ETAT[E.N_DONNE] = 'partage'; NOM_ETAT[E.N_CREUSE] = 'creuse'; NOM_ETAT[E.N_SOIGNE] = 'soigne'; NOM_ETAT[E.N_PONTE] = 'pond';
  NOM_ETAT[E.N_JARDINE] = 'soigne';
  // rôles
  const ROLES = ['fourrageuse', 'eclaireuse', 'nourrice', 'creuseuse', 'eboueuse', 'soldate', 'gardienne', 'minime', 'reine', 'male'];
  const R = {}; ROLES.forEach((r, i) => { R[r] = i; });
  // castes (morphes de l'atlas)
  const CASTES = ['ouvriere', 'reine', 'male', 'minime', 'major', 'soldat'];
  const C = {}; CASTES.forEach((c, i) => { C[c] = i; });
  // charges
  const CH = { RIEN: 0, SUCRE: 1, GRAINE: 2, PROIE: 3, FEUILLE: 4, BOULETTE: 5, DECHET: 6, COUVAIN: 7, MIETTE: 8, CADAVRE: 9 };

  // ---------- Réserve ----------
  function Reserve(N) {
    this.N = N; this.n = 0;   // n : nombre d'emplacements utilisés (haute eau) ; les morts sont recyclées
    const F32 = () => new Float32Array(N), U8 = () => new Uint8Array(N), I32 = () => new Int32Array(N);
    this.x = F32(); this.y = F32(); this.px = F32(); this.py = F32(); this.a = F32(); this.pa = F32();
    this.v = F32(); this.w = F32(); this.nz = F32(); this.g = F32(); this.t = F32(); this.vie = F32(); this.age = F32();
    this.jabot = F32(); this.traceur = F32(); this.q = F32(); this.alarme = F32(); this.taille = F32(); this.h = F32();
    this.hx = F32(); this.hy = F32(); this.fa = F32();          // vecteur de retour (intégration du chemin) : position de l'entrée visée
    this.col = U8(); this.caste = U8(); this.role = U8(); this.etat = U8(); this.lieu = U8(); this.charge = U8(); this.chargeV = U8();
    this.gen = U8();                           // génération du traceur (nombre de bouches traversées)
    this.cible = I32(); this.entree = U8(); this.perchee = I32();
    // dans le nid
    this.noeud = I32(); this.vers = I32(); this.arete = I32(); this.s = F32(); this.cx = F32(); this.cy = F32(); this.dir = new Int8Array(N);
    this.libres = new Int32Array(N); this.nLibres = 0;
    this.lieu.fill(L_LIBRE); this.cible.fill(-1); this.perchee.fill(-1);
  }
  Reserve.prototype.prendre = function () {
    let i;
    if (this.nLibres > 0) i = this.libres[--this.nLibres];
    else if (this.n < this.N) i = this.n++;
    else return -1;
    this.cible[i] = -1; this.perchee[i] = -1; this.charge[i] = 0; this.chargeV[i] = 0; this.jabot[i] = 0; this.traceur[i] = 0; this.gen[i] = 0;
    this.q[i] = 0; this.alarme[i] = 0; this.v[i] = 0; this.w[i] = 0; this.nz[i] = 0; this.t[i] = 0; this.vie[i] = 0; this.age[i] = 0; this.h[i] = 0;
    this.noeud[i] = -1; this.vers[i] = -1; this.arete[i] = -1; this.s[i] = 0;
    return i;
  };
  Reserve.prototype.rendre = function (i) { this.lieu[i] = L_LIBRE; this.libres[this.nLibres++] = i; };

  // ---------- Grille spatiale (tri par comptage, sans allocation) ----------
  function Hachage(l, h, cell, N) {
    this.cell = cell; this.W = Math.ceil(l / cell) + 1; this.H = Math.ceil(h / cell) + 1;
    this.debut = new Int32Array(this.W * this.H + 1); this.liste = new Int32Array(N); this.cle = new Int32Array(N);
  }
  Hachage.prototype.construire = function (P) {
    const W = this.W, H = this.H, d = this.debut; d.fill(0);
    for (let i = 0; i < P.n; i++) {
      if (P.lieu[i] !== L_SURF) { this.cle[i] = -1; continue; }
      const cx = clamp((P.x[i] / this.cell) | 0, 0, W - 1), cy = clamp((P.y[i] / this.cell) | 0, 0, H - 1);
      const k = cy * W + cx; this.cle[i] = k; d[k + 1]++;
    }
    for (let k = 0; k < W * H; k++) d[k + 1] += d[k];
    const pos = this.pos || (this.pos = new Int32Array(W * H));
    pos.set(d.subarray(0, W * H));
    for (let i = 0; i < P.n; i++) { const k = this.cle[i]; if (k >= 0) this.liste[pos[k]++] = i; }
  };

  // ---------- Colonie ----------
  // donnees : { espece, x, y (mm), ouvrieres, couvain, coupe, bivouac, index }
  function creerColonie(monde, d, index) {
    const esp = FOU.ESPECES[d.espece];
    const co = {
      index, espece: d.espece, E: esp, x: d.x, y: d.y, coupe: !!d.coupe, bivouac: !!(d.bivouac || esp.comportement.raid),
      entrees: [], cible: Math.round(d.ouvrieres), reserve: 40, livraisons: 0, tLivraison: 0, morts: 0, nes: 0,
      couvain: { oeufs: new Float32Array(6), larves: new Float32Array(8), nymphes: new Float32Array(6), faim: 0 },
      canPiste: index * 2, canNid: index * 2 + 1, reines: [], raid: null, perso: {}, dehors: 0, total: 0,
      rayon: (esp.L_mm * 4)
    };
    // entrées : une à trois, en grappe ; le dôme de L. flavus et le nid de Formica en ont plusieurs
    const nE = co.bivouac ? 1 : (esp.comportement.dome ? 3 : 2);
    const r = monde.rng;
    for (let k = 0; k < nE; k++) {
      const an = k * 2.4 + r() * 0.7, dd = k === 0 ? 0 : esp.L_mm * (5 + r() * 6);
      co.entrees.push({ x: d.x + Math.cos(an) * dd, y: d.y + Math.sin(an) * dd * 0.6, ouverte: true, trafic: 0, coupeX: 0 });
    }
    return co;
  }

  // ---------- Création d'une fourmi ----------
  function tirerRole(esp, rng) {
    const roles = esp.roles; let u = rng(), acc = 0;
    for (const k in roles) { acc += roles[k]; if (u <= acc) return R[k] != null ? R[k] : R.fourrageuse; }
    return R.fourrageuse;
  }
  function naitre(monde, co, roleForce, casteForce, dehors) {
    const P = monde.P, i = P.prendre(); if (i < 0) return -1;
    const rng = monde.rng, esp = co.E;
    P.col[i] = co.index;
    let role = roleForce != null ? roleForce : tirerRole(esp, rng);
    let caste = casteForce != null ? casteForce : C.ouvriere;
    if (casteForce == null) {
      if (role === R.soldate) caste = esp.castes.soldat ? C.soldat : (esp.castes.major ? C.major : C.ouvriere);
      if (role === R.minime) caste = C.minime;
      if (co.espece === 'atta-cephalotes' && role === R.fourrageuse && rng() < 0.22) caste = C.major;
    }
    P.role[i] = role; P.caste[i] = caste;
    const k = esp.castes[CASTES[caste]] || 1;
    P.taille[i] = k * (0.92 + rng() * 0.16);
    P.g[i] = rng() * TAU; P.a[i] = rng() * TAU; P.age[i] = rng() * 400;
    P.vie[i] = 0;
    if (dehors) {
      const en = co.entrees[0];
      P.lieu[i] = L_SURF; P.x[i] = en.x + (rng() - 0.5) * 30; P.y[i] = en.y + (rng() - 0.5) * 30; P.px[i] = P.x[i]; P.py[i] = P.y[i];
      P.etat[i] = co.bivouac ? E.BIVOUAC : E.CHERCHE; P.hx[i] = en.x; P.hy[i] = en.y;
    } else {
      P.lieu[i] = L_DANS; P.etat[i] = E.N_REPOS; P.t[i] = rng() * 20;
      P.x[i] = co.x; P.y[i] = co.y; P.px[i] = co.x; P.py[i] = co.y;
      if (co.nid && FOU.nid) FOU.nid.placer(monde, co, i);
    }
    co.total++;
    return i;
  }
  function mourir(monde, i, cadavre) {
    const P = monde.P, co = monde.colonies[P.col[i]];
    if (cadavre && P.lieu[i] === L_SURF && monde.terrain) monde.terrain.cadavre(P.x[i], P.y[i], P.a[i], P.col[i], P.taille[i]);
    if (P.perchee[i] >= 0) P.perchee[i] = -1;
    if (monde.suivi === i) { monde.suivi = -1; monde.emettre('choix', null); }
    P.rendre(i); co.total--; co.morts++;
  }

  // ---------- Capteurs ----------
  let SL = 0, SC = 0, SR = 0;
  const CAPT = new Float32Array(3);
  function sentir(G, k, x, y, a, d) {
    const c1 = Math.cos(a - 0.62), s1 = Math.sin(a - 0.62), c2 = Math.cos(a + 0.62), s2 = Math.sin(a + 0.62);
    SL = lireB(G, k, x + c1 * d, y + s1 * d); SC = lireB(G, k, x + Math.cos(a) * d, y + Math.sin(a) * d); SR = lireB(G, k, x + c2 * d, y + s2 * d);
    CAPT[0] = SL; CAPT[1] = SC; CAPT[2] = SR;
    return SL + SC + SR;
  }
  // lecture bilinéaire (sinon toutes les antennes penchent du même côté)
  function lireB(G, k, x, y) {
    const fx = x / G.cell - 0.5, fy = y / G.cell - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy);
    if (x0 < 0 || y0 < 0 || x0 >= G.W - 1 || y0 >= G.H - 1) return 0;
    const tx = fx - x0, ty = fy - y0, a = G.c[k], i = y0 * G.W + x0;
    return (a[i] * (1 - tx) + a[i + 1] * tx) * (1 - ty) + (a[i + G.W] * (1 - tx) + a[i + G.W + 1] * tx) * ty;
  }
  const gauss = (r) => (r() + r() + r() + r() - 2) * 1.22;

  // ---------- Un pas pour toutes les fourmis de surface ----------
  function pasSurface(monde, dt) {
    const P = monde.P, G = monde.G, T = monde.terrain, rng = monde.rng, cols = monde.colonies;
    const nuit = monde.nuit, pluie = monde.pluie;
    const AL = monde.canAlarme;
    const hash = monde.hash;
    for (let i = 0; i < P.n; i++) {
      const lieu = P.lieu[i];
      if (lieu !== L_SURF && lieu !== L_VOL) continue;
      P.px[i] = P.x[i]; P.py[i] = P.y[i]; P.pa[i] = P.a[i];
      const co = cols[P.col[i]], esp = co.E, cmp = esp.comportement;
      const Lmm = esp.L_mm * P.taille[i];
      P.vie[i] += dt; P.age[i] += dt; P.t[i] -= dt;
      P.alarme[i] = Math.max(0, P.alarme[i] - dt * 0.3);
      if (lieu === L_VOL) { pasVol(monde, i, dt); continue; }
      let st = P.etat[i];
      let wd = 0, vf = 1, wan = 1, dirige = true;
      const x = P.x[i], y = P.y[i], a = P.a[i];
      const sd = Math.max(2.2 * Lmm, G.cell * 2.3);

      if (st === E.BOIT || st === E.TRAITE || st === E.COUPE || st === E.DUEL || st === E.RAMASSE) {
        dirige = false; vf = 0;
        if (st === E.DUEL) {
          P.a[i] += Math.sin(monde.t * 9 + i) * 0.04; P.alarme[i] = 1;
          if (P.t[i] <= 0) { P.etat[i] = P.q[i] > 0 || P.charge[i] ? E.RENTRE : E.CHERCHE; if (rng() < 0.015) { mourir(monde, i, true); continue; } }
        } else if (st === E.COUPE) {
          P.a[i] = P.pa[i] + Math.sin(monde.t * 7 + i) * 0.03;
          if (P.t[i] <= 0) { if (T.couper(i)) { P.etat[i] = E.RENTRE; P.q[i] = 1; demiTour(P, i, rng); } else P.etat[i] = E.CHERCHE; }
        } else if (P.t[i] <= 0) {
          if (st === E.RAMASSE) { P.etat[i] = E.RENTRE; P.q[i] = P.charge[i] === CH.MIETTE || P.charge[i] === CH.GRAINE ? 0.7 : 1; demiTour(P, i, rng); }
          else { P.etat[i] = E.RENTRE; P.q[i] = st === E.TRAITE ? 0.8 : 1; demiTour(P, i, rng); }
        } else if (st === E.BOIT || st === E.TRAITE) {
          P.jabot[i] = Math.min(1, P.jabot[i] + dt * (st === E.TRAITE ? 0.12 : 0.35));
        }
      } else {
        // --- comportements dirigés ---
        if (st === E.SORT) { if (P.vie[i] > 1.2) P.etat[i] = st = E.CHERCHE; wd += angleDiff(a, Math.atan2(y - co.y, x - co.x)) * 0.8; }
        if (st === E.CHERCHE) {
          let trouve = false;
          // nourriture, pucerons, feuilles, proies (fo-terrain : recherche dans la grille des objets)
          const o = T.chercher(i, x + Math.cos(a) * Lmm * 0.6, y + Math.sin(a) * Lmm * 0.6, co, P.role[i]);
          if (o) {
            trouve = true; wan = 0.25;
            wd += angleDiff(a, Math.atan2(o.y - y, o.x - x)) * 4;
            const d = Math.hypot(o.x - x, o.y - y);
            if (d < o.r + Lmm * 0.55) T.atteindre(i, o);
          }
          if (!trouve) {
            const s = sentir(G, co.canPiste, x, y, a, sd);
            if (s > 0.04) {
              const k = cmp.piste * (monde.pont ? 6.5 : 4.5);
              wd += ((SR - SL) / (s + (monde.pont ? 0.15 : 0.4))) * k; wan = 1 / (1 + s * (monde.pont ? 2.5 : 0.8));
            } else if (P.role[i] !== R.eclaireuse) wd -= angleDiff(a, Math.atan2(co.y - y, co.x - x)) * 0.06;
          }
          G.deposer(co.canNid, x, y, 0.9 * dt);
          if (cmp.allerMarque) G.deposer(co.canPiste, x, y, 0.45 * dt * cmp.allerMarque);
          const fatigue = P.role[i] === R.eclaireuse ? 260 : 150;
          if (P.vie[i] > fatigue * (0.6 + (i % 7) * 0.08) || (pluie > 0.4 && rng() < dt * 0.2) || (nuit > 0.7 && rng() < dt * 0.02 * (1 - cmp.nocturne))) { P.etat[i] = st = E.RENTRE; P.q[i] = 0; }
        } else if (st === E.RENTRE || st === E.DEBLAI || st === E.EBOUEUSE) {
          const en = co.entrees[P.entree[i]] || co.entrees[0];
          let hx = en.x, hy = en.y;
          if (st !== E.RENTRE && P.charge[i]) { // terrassière ou éboueuse : vers le tas, à quelques longueurs de l'entrée
            hx = P.hx[i]; hy = P.hy[i];
          }
          const s = sentir(G, co.canNid, x, y, a, sd);
          if (s > 0.04) wd += ((SR - SL) / (s + 0.4)) * 0.8;
          if (st === E.RENTRE) {
            const s2 = sentir(G, co.canPiste, x, y, a, sd);
            if (s2 > 0.04) { wd += ((SR - SL) / (s2 + (monde.pont ? 0.15 : 0.4))) * (monde.pont ? 5 : 1.6); if (monde.pont) wan = 1 / (1 + s2 * 2.5); }
          }
          wd += angleDiff(a, Math.atan2(hy - y, hx - x)) * (st === E.RENTRE ? 1.15 : 1.6); wan = Math.min(wan, 0.55);
          if (P.q[i] > 0.02) { G.deposer(co.canPiste, x, y, 5.5 * P.q[i] * dt * cmp.recrutement); P.q[i] *= Math.exp(-dt * 0.025); }
          const d = Math.hypot(hx - x, hy - y);
          if (st === E.RENTRE && d < Math.max(2.2, Lmm * 0.8)) {
            if (!en.ouverte) { // entrée bouchée : on en cherche une autre
              const k = autreEntree(co, P.entree[i]);
              if (k !== P.entree[i]) { P.entree[i] = k; monde.signal('detour', co, x, y); }
              else { P.t[i] = 2; wd += 3; }
            } else { entrer(monde, i, co, en); continue; }
          } else if (st !== E.RENTRE && d < 3) {
            // dépose la boulette (déblais) ou le déchet
            if (P.charge[i] === CH.BOULETTE) T.deblai(x, y, co); else T.dechet(x, y, co, P.chargeV[i]);
            P.charge[i] = 0; P.etat[i] = E.RENTRE; demiTour(P, i, rng);
          }
        } else if (st === E.FUIT) {
          wan = 0.4; if (P.t[i] <= 0) P.etat[i] = st = (P.charge[i] || P.jabot[i] > 0.2) ? E.RENTRE : E.CHERCHE;
        } else if (st === E.CHASSE) {
          const v = T.proieVivante(P.cible[i]);
          if (!v || P.t[i] <= 0) { P.etat[i] = st = E.CHERCHE; P.cible[i] = -1; }
          else {
            wd += angleDiff(a, Math.atan2(v.y - y, v.x - x)) * 5; wan = 0.3; vf = 1.25;
            if (Math.hypot(v.x - x, v.y - y) < Lmm * 0.9 + v.L * 0.4) T.capturer(i, v);
          }
        } else if (st === E.PORTE_PROIE) {
          // transport à plusieurs : la proie avance vers le nid, les porteuses l'entourent
          const pr = T.proie(P.cible[i]);
          if (!pr || P.t[i] <= 0) { P.etat[i] = st = E.CHERCHE; P.cible[i] = -1; }
          else {
            dirige = false; vf = 0;
            const ang = pr.a + (i % 5) * 1.256 + Math.PI, rr = pr.L * 0.45 + Lmm * 0.35;
            P.x[i] = pr.x + Math.cos(ang) * rr; P.y[i] = pr.y + Math.sin(ang) * rr;
            P.a[i] = Math.atan2(pr.y - P.y[i], pr.x - P.x[i]);
            P.g[i] += pr.v * dt / Lmm * 5.2;
            G.deposer(co.canPiste, P.x[i], P.y[i], 2.5 * dt);
          }
        } else if (st === E.GARDE) {
          const en = co.entrees[P.entree[i]] || co.entrees[0];
          const d = Math.hypot(en.x - x, en.y - y);
          wd += angleDiff(a, Math.atan2(en.y - y, en.x - x)) * (d > Lmm * 5 ? 2 : 0.2); vf = 0.35; wan = 1.6;
          if (P.t[i] <= 0) { P.etat[i] = st = E.RENTRE; }
        } else if (st === E.RAID || st === E.BIVOUAC) {
          wd += FOU.terrain.pilotageRaid(monde, co, i, dt); wan = monde._wan;
          if (P.lieu[i] !== L_SURF) continue;
          vf = monde._vf;
        } else if (st === E.PERCHEE) {
          // minime perchée sur une charge : suit sa porteuse
          const h = P.perchee[i];
          if (h < 0 || P.lieu[h] !== L_SURF || P.charge[h] !== CH.FEUILLE) { P.perchee[i] = -1; P.etat[i] = E.RENTRE; }
          else {
            const hl = co.E.L_mm * P.taille[h];
            P.x[i] = P.x[h] + Math.cos(P.a[h]) * hl * 0.62; P.y[i] = P.y[h] + Math.sin(P.a[h]) * hl * 0.62; P.h[i] = hl * 0.5;
            P.a[i] += Math.sin(monde.t * 1.3 + i) * 0.02; continue;
          }
        }
        // alarme (sauf la légionnaire, qui n'y prête pas attention) : les soldates y vont, les autres s'écartent
        if (!co.bivouac) {
          const s = sentir(G, AL, x, y, a, sd);
          if (s > 0.25) {
            P.alarme[i] = Math.max(P.alarme[i], Math.min(1, s * 0.2));
            wd += ((SR - SL) / (s + 0.5)) * (P.role[i] === R.soldate || P.role[i] === R.gardienne || cmp.agressivite > 0.75 ? 4 : -3.5);
          }
        }
      }
      // bruit de marche (corrélé), obstacles, bords, peur
      if (dirige && P.lieu[i] === L_SURF) {
        P.nz[i] += -P.nz[i] * 1.6 * dt + gauss(rng) * 3.2 * Math.sqrt(dt);
        wd += P.nz[i] * wan;
        wd += T.eviter(i, P.x[i], P.y[i], P.a[i], Lmm);
        const m = 8;
        if (P.x[i] < m || P.x[i] > monde.l - m || P.y[i] < m || P.y[i] > monde.h - m) wd += angleDiff(P.a[i], Math.atan2(monde.h / 2 - P.y[i], monde.l / 2 - P.x[i])) * 2.5;
        if (P.etat[i] === E.FUIT) wd += angleDiff(P.a[i], P.fa[i]) * 4;
        wd = clamp(wd, -7, 7);
        P.w[i] += (wd - P.w[i]) * Math.min(1, dt * 8);
        P.a[i] += P.w[i] * dt;
      }
      if (P.lieu[i] !== L_SURF) continue;
      // vitesse : charge, alarme, nuit, pluie, sol battu (sentier : un peu plus vite)
      const ch = P.charge[i];
      let vt = esp.vitesse * Math.sqrt(P.taille[i]) * vf * (1 + P.alarme[i] * 0.7)
        * (ch === CH.FEUILLE ? 0.68 : ch ? 0.82 : 1) * (P.jabot[i] > 0.5 ? 0.85 : 1)
        * (1 - nuit * 0.35 * (1 - cmp.nocturne)) * (1 - pluie * 0.3)
        * (1 + monde.usureLue(P.x[i], P.y[i]) * 0.25);
      if (P.etat[i] === E.FUIT) vt *= 1.6;
      P.v[i] += (vt - P.v[i]) * Math.min(1, dt * 6);
      const ds = P.v[i] * dt;
      const nx = P.x[i] + Math.cos(P.a[i]) * ds, ny = P.y[i] + Math.sin(P.a[i]) * ds;
      if (T.bloque(nx, ny)) { P.a[i] += (rng() < 0.5 ? 1 : -1) * (0.8 + rng()); P.w[i] = 0; }
      else { P.x[i] = clamp(nx, 1, monde.l - 1); P.y[i] = clamp(ny, 1, monde.h - 1); }
      P.g[i] += (ds / Lmm) * 5.2;
      monde.user(P.x[i], P.y[i], ds * (co.espece === 'atta-cephalotes' ? 0.006 : 0.0022));
    }
  }

  function demiTour(P, i, rng) { P.a[i] += Math.PI * (0.85 + rng() * 0.3) * (rng() < 0.5 ? 1 : -1); P.w[i] = 0; P.nz[i] = 0; }
  function autreEntree(co, k) {
    for (let j = 1; j <= co.entrees.length; j++) { const m = (k + j) % co.entrees.length; if (co.entrees[m].ouverte) return m; }
    return k;
  }

  // entrer dans le nid : livraison, puis vie intérieure (fo-nid) ou temps passé à l'abri
  function entrer(monde, i, co, en) {
    const P = monde.P;
    en.trafic += 1;
    const ch = P.charge[i];
    if (ch || P.jabot[i] > 0.15) {
      co.livraisons++; co.tLivraison = monde.t;
      co.reserve = Math.min(400, co.reserve + (ch === CH.PROIE ? 6 : ch === CH.FEUILLE ? 3 : ch ? 2 : 0) + P.jabot[i] * 3);
      monde.emettre('_livraison', { col: co.index, charge: ch, traceur: P.traceur[i] });
    }
    if (ch === CH.FEUILLE && co.nid) co.nid.feuilles = (co.nid.feuilles || 0) + 1;
    P.q[i] = 0;
    if (co.nid && co.coupe && FOU.nid) { FOU.nid.entrer(monde, co, i, P.entree[i]); }
    else {
      P.lieu[i] = L_DANS; P.etat[i] = E.N_REPOS; P.t[i] = 4 + monde.rng() * 14;
      if (ch !== CH.FEUILLE && ch !== CH.BOULETTE) { P.charge[i] = 0; }
      P.charge[i] = 0; P.jabot[i] *= 0.3;
    }
  }

  // sortir du nid (appelé par fo-nid ou par le compte à rebours des colonies sans coupe)
  function sortir(monde, i, co, k) {
    const P = monde.P, rng = monde.rng;
    if (k == null || !co.entrees[k] || !co.entrees[k].ouverte) { k = 0; for (let j = 0; j < co.entrees.length; j++) if (co.entrees[j].ouverte) { k = j; if (rng() < 0.5) break; } }
    const en = co.entrees[k]; if (!en.ouverte) return false;
    P.entree[i] = k; P.lieu[i] = L_SURF;
    P.x[i] = en.x + (rng() - 0.5) * 2; P.y[i] = en.y + (rng() - 0.5) * 2; P.px[i] = P.x[i]; P.py[i] = P.y[i];
    P.a[i] = rng() * TAU; P.pa[i] = P.a[i]; P.vie[i] = 0; P.v[i] = 0; P.w[i] = 0; P.q[i] = 0; P.h[i] = 0;
    P.hx[i] = en.x; P.hy[i] = en.y;
    const role = P.role[i];
    if (P.charge[i] === CH.BOULETTE || P.charge[i] === CH.DECHET) {
      P.etat[i] = P.charge[i] === CH.BOULETTE ? E.DEBLAI : E.EBOUEUSE;
      const an = rng() * TAU, d = P.charge[i] === CH.BOULETTE ? co.E.L_mm * (2.2 + rng() * 2.2) : co.E.L_mm * (14 + rng() * 10);
      P.hx[i] = en.x + Math.cos(an) * d; P.hy[i] = en.y + Math.sin(an) * d;
    } else if (role === R.gardienne) { P.etat[i] = E.GARDE; P.t[i] = 20 + rng() * 40; }
    else P.etat[i] = E.SORT;
    en.trafic += 1;
    return true;
  }

  // vol nuptial : la fourmi ailée grimpe, s'envole en spirale, ombre qui s'éloigne
  function pasVol(monde, i, dt) {
    const P = monde.P, rng = monde.rng;
    P.g[i] += dt * 60;   // battements
    P.h[i] += dt * (6 + P.vie[i] * 3);
    P.a[i] += Math.sin(monde.t * 1.7 + i) * dt * 1.4;
    const v = 18 + P.h[i] * 0.4;
    P.x[i] += Math.cos(P.a[i]) * v * dt; P.y[i] += Math.sin(P.a[i]) * v * dt - dt * 4;
    if (P.h[i] > 160 || P.x[i] < -50 || P.y[i] < -50 || P.x[i] > monde.l + 50 || P.y[i] > monde.h + 50) mourir(monde, i, false);
    void rng;
  }

  // ---------- Rencontres (grille spatiale) ----------
  function rencontres(monde, dt) {
    const P = monde.P, H = monde.hash, cols = monde.colonies, rng = monde.rng, RT = FOU.RENCONTRES;
    const W = H.W, Hh = H.H, d = H.debut, L = H.liste, cell = H.cell;
    for (let i = 0; i < P.n; i++) {
      if (P.lieu[i] !== L_SURF) continue;
      const st = P.etat[i];
      if (st === E.DUEL || st === E.PORTE_PROIE || st === E.PERCHEE || st === E.BIVOUAC) continue;
      if ((i + monde.pasN) % 3) continue;   // un tiers des fourmis par pas : assez pour des rencontres crédibles
      const ci = P.col[i], ei = cols[ci].espece, Li = cols[ci].E.L_mm * P.taille[i];
      const cx = clamp((P.x[i] / cell) | 0, 0, W - 1), cy = clamp((P.y[i] / cell) | 0, 0, Hh - 1);
      let fait = false;
      for (let yy = Math.max(0, cy - 1); yy <= Math.min(Hh - 1, cy + 1) && !fait; yy++) {
        for (let xx = Math.max(0, cx - 1); xx <= Math.min(W - 1, cx + 1) && !fait; xx++) {
          const k = yy * W + xx;
          for (let m = d[k]; m < d[k + 1]; m++) {
            const j = L[m]; if (j === i) continue;
            const cj = P.col[j]; if (cj === ci) continue;
            const dx = P.x[j] - P.x[i], dy = P.y[j] - P.y[i], dd = dx * dx + dy * dy;
            const Lj = cols[cj].E.L_mm * P.taille[j], lim = (Li + Lj) * 0.9;
            if (dd > lim * lim) continue;
            const ej = cols[cj].espece, rel = RT[ei][ej];
            if (rel === 'ignore') continue;
            const ang = Math.atan2(dy, dx);
            fait = true;
            if (rel === 'fuit' || rel === 'evite') {
              P.etat[i] = E.FUIT; P.t[i] = rel === 'fuit' ? 2.5 + rng() * 2 : 0.8; P.fa[i] = ang + Math.PI; P.alarme[i] = rel === 'fuit' ? 1 : 0.4;
            } else if (rel === 'alarme') {
              monde.G.deposer(monde.canAlarme, P.x[i], P.y[i], 0.8); P.alarme[i] = 1;
              P.etat[i] = E.FUIT; P.t[i] = 1.2; P.fa[i] = ang + Math.PI;
              monde.signal('alarme', cols[ci], P.x[i], P.y[i]);
            } else if (rel === 'duel') {
              if (P.etat[j] !== E.DUEL) {
                P.etat[i] = E.DUEL; P.etat[j] = E.DUEL; const tt = 1.5 + rng() * 3.5; P.t[i] = tt; P.t[j] = tt;
                P.a[i] = ang; P.a[j] = ang + Math.PI; P.pa[i] = P.a[i]; P.pa[j] = P.a[j];
                monde.G.deposer(monde.canAlarme, P.x[i], P.y[i], 0.5);
                monde.signal('duel', cols[ci], P.x[i], P.y[i], cols[cj]);
              }
            } else if (rel === 'chasse') {
              if (P.charge[i] === 0 && P.jabot[i] < 0.5) {
                // la proie est une fourmi : elle fuit, la chasseuse la saisit parfois
                P.etat[j] = E.FUIT; P.t[j] = 2; P.fa[j] = ang; P.alarme[j] = 1;
                if (rng() < 0.12 * dt * 30 * 0.1) { mourir(monde, j, true); monde.signal('rencontre', cols[ci], P.x[i], P.y[i], cols[cj]); }
              }
            }
            break;
          }
        }
      }
    }
  }

  FOU.colonie = {
    L_SURF, L_NID, L_DANS, L_VOL, L_MORT, L_LIBRE, E, NOM_ETAT, ROLES, R, CASTES, C, CH,
    Reserve, Hachage, CAPT, creerColonie, naitre, mourir, pasSurface, rencontres, entrer, sortir, demiTour, sentir, lireB
  };
})(window.FOU = window.FOU || {});
