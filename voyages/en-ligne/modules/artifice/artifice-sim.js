/* Voyages — briques/artifice · la simulation du feu d'artifice (sans DOM, sans WebGL)
   ARTIFICE_SIM(options) → S
   Monde en mètres : x à droite, y vers le haut (eau ou sol à y = 0), z en profondeur (loin de l'œil).
   - étoiles : tableaux typés (une colonne par grandeur), retirées par échange avec la dernière ;
     traînée lin. + quadratique, pesanteur, vent qui forcit avec l'altitude ; chaque étoile suit une
     « recette » (traînée de persistance courte ou longue, sillage d'étincelles semées le long du
     segment parcouru, scintillement, stroboscope, poisson, abeille, refroidissement du charbon,
     fin en crépitement ou en crossette) ;
   - bombes qui montent (fusée de mise à feu réglée sur l'apogée, queue, sifflet), émetteurs au sol ;
   - groupes : chaque éclat est un groupe dont la lumière (somme des étoiles qui brûlent + éclair de la
     charge) éclaire le ciel, le décor, la fumée et l'eau ;
   - fumée : bouffées qui grandissent, montent un peu et dérivent avec le vent, éclairées par les groupes ;
   - budget : au-delà de 85 % du plafond, les étincelles de sillage naissent de moins en moins.
   Écrit pour Voyages ; idées et nombres repris des archives du lot 4 (voir NOTES.md). */
(function () {
  'use strict';
  const GRAV = 9.81, TAU = Math.PI * 2;
  const rnd = Math.random;
  const ra = (a, b) => a + (b - a) * rnd();

  function ARTIFICE_SIM(opt) {
    opt = opt || {};
    const MAX = opt.max || 36000;
    const C = window.ARTIFICE_COULEURS;
    const S = { t: 0, n: 0, MAX, densite: 1, zDevant: 0, zProche: 150, silence: false, son: null, vent: { x: 2, z: 0.4 }, ventBase: 2.2, sol: 0 };
    // vu de près, un sillage doit être plus serré pour rester un trait (au loin, les étincelles se fondent)
    const proche = (z) => (S.zProche > 0 && z < S.zProche ? Math.min(4, S.zProche / Math.max(z, 1)) : 1);

    // ───── étoiles ─────
    const F = (n) => new Float32Array(n);
    const X = F(MAX), Y = F(MAX), Z = F(MAX), VX = F(MAX), VY = F(MAX), VZ = F(MAX);
    const AGE = F(MAX), VIE = F(MAX), TAI = F(MAX), ECL = F(MAX);
    const R0 = F(MAX), G0 = F(MAX), B0 = F(MAX), R1 = F(MAX), G1 = F(MAX), B1 = F(MAX);
    const TCH = F(MAX), PH = F(MAX), ACC = F(MAX), PSX = F(MAX), PSY = F(MAX), TA = F(MAX), TB = F(MAX), FUM = F(MAX);
    const REC = new Uint16Array(MAX), GRP = new Uint16Array(MAX);
    const cols = [X, Y, Z, VX, VY, VZ, AGE, VIE, TAI, ECL, R0, G0, B0, R1, G1, B1, TCH, PH, ACC, PSX, PSY, TA, TB, FUM, REC, GRP];
    let n = 0;

    // ───── recettes ─────
    const RECS = [], PAR_NOM = {};
    const MODES = { '': 0, strobe: 1, charbon: 2, paillette: 3, poisson: 4, abeille: 5, eclair: 6, flamme: 7, tardive: 8 };
    const FINS = { '': 0, pop: 1, crossette: 2, pluie: 3 };
    function recette(nom, d) {
      if (PAR_NOM[nom] != null) return PAR_NOM[nom];
      const r = {
        nom, drag: d.drag != null ? d.drag : 0.6, qdrag: d.qdrag != null ? d.qdrag : 0.012, grav: d.grav != null ? d.grav : 1,
        vent: d.vent != null ? d.vent : 0.25, pers: d.pers || 0, mode: MODES[d.mode || ''], fin: FINS[d.fin || ''],
        sillage: -1, taux: d.taux || 0, vSil: d.vSil != null ? d.vSil : 2, herit: d.herit != null ? d.herit : 0.15,
        montee: d.montee != null ? d.montee : 0.035, fondu: d.fondu != null ? d.fondu : 0.3, terne: d.terne != null ? d.terne : 0.3,
        scint: d.scint || 0, freq: d.freq || 11, fumee: d.fumee || 0, prio: d.prio != null ? d.prio : 1,
        couleurSil: d.couleurSil || 0, pFin: d.pFin != null ? d.pFin : 1,
        vieSil: d.vieSil || 0.8, tSil: d.tSil || 2300, eclSil: d.eclSil || 0.42, taiSil: d.taiSil || 0.55,
      };
      if (d.sillage) r.sillage = PAR_NOM[d.sillage];
      if (d.sillage && r.sillage == null) throw new Error('recette inconnue ' + d.sillage);
      RECS.push(r); PAR_NOM[nom] = RECS.length - 1;
      return RECS.length - 1;
    }
    S.recette = recette; S.rec = (nom) => PAR_NOM[nom];
    S.recettes = RECS;

    // ───── groupes (lumière de chaque éclat) ─────
    const NG = 256;
    const gE = F(NG), gX = F(NG), gY = F(NG), gZ = F(NG), gQ = F(NG), gR = F(NG), gG = F(NG), gB = F(NG);
    const gFl = F(NG), gFr = F(NG), gFg = F(NG), gFb = F(NG), gFk = F(NG), gFx = F(NG), gFy = F(NG), gFz = F(NG), gRay = F(NG);
    const gN = new Int32Array(NG);
    let gCur = 1;
    function groupe() {
      for (let k = 0; k < NG; k++) {
        gCur = (gCur + 1) % NG; if (gCur === 0) gCur = 1;
        if (gN[gCur] === 0 && gFl[gCur] < 0.01) break;
      }
      gFl[gCur] = 0; gRay[gCur] = 4;
      return gCur;
    }
    // éclair de la charge d'éclatement (ou d'un pétard) : intensité, couleur, constante de temps
    function flash(g, x, y, z, c, I, tau) {
      gFx[g] = x; gFy[g] = y; gFz[g] = z; gFl[g] = Math.max(gFl[g], I);
      gFr[g] = c[0]; gFg[g] = c[1]; gFb[g] = c[2]; gFk[g] = 1 / Math.max(0.02, tau || 0.12);
    }
    S.groupe = groupe; S.flash = flash;

    // ───── naissance d'une étoile ─────
    // o : { c, c2, tch, vie, taille, eclat, t0, t1 } ; renvoie l'indice ou -1
    function etoile(rec, x, y, z, vx, vy, vz, vie, taille, eclat, c, c2, tch, g, t0, t1) {
      if (n >= MAX) return -1;
      const r = RECS[rec];
      if (r.prio === 0 && n > MAX * 0.85 && rnd() < (n - MAX * 0.85) / (MAX * 0.15)) return -1;
      const i = n++;
      X[i] = x; Y[i] = y; Z[i] = z; VX[i] = vx; VY[i] = vy; VZ[i] = vz;
      AGE[i] = 0; VIE[i] = vie; TAI[i] = taille; ECL[i] = eclat;
      R0[i] = c[0]; G0[i] = c[1]; B0[i] = c[2];
      const d = c2 || c; R1[i] = d[0]; G1[i] = d[1]; B1[i] = d[2];
      TCH[i] = tch != null ? tch : 2; PH[i] = rnd() * 100; ACC[i] = rnd(); PSX[i] = NaN; PSY[i] = 0;
      TA[i] = t0 || 2000; TB[i] = t1 || 1200; FUM[i] = r.fumee ? rnd() * r.fumee : 0;
      REC[i] = rec; GRP[i] = g || 0;
      return i;
    }
    S.etoile = etoile;
    function tuer(i) {
      const j = --n;
      if (i !== j) for (let k = 0; k < cols.length; k++) cols[k][i] = cols[k][j];
    }

    // ───── fumée ─────
    const MF = opt.maxFumee || 1500;
    const FX = F(MF), FY = F(MF), FZ = F(MF), FVX = F(MF), FVY = F(MF), FVZ = F(MF), FR = F(MF), FG = F(MF), FA = F(MF), FV = F(MF), FAL = F(MF), FS = F(MF), FW = F(MF);
    const FCR = F(MF), FCG = F(MF), FCB = F(MF), FE = F(MF);   // teinte (albédo) de la bouffée, lueur propre
    const fcols = [FX, FY, FZ, FVX, FVY, FVZ, FR, FG, FA, FV, FAL, FS, FW, FCR, FCG, FCB, FE];
    let nf = 0;
    S.fumeeDensite = 1;
    // une bouffée : rayon initial (m), durée (s), opacité, vitesse, chaleur (teinte de l'éclair qui l'a faite),
    // teinte (fumigènes : [r, g, b] d'albédo), lueur propre (0 à 1 : une fumée colorée se voit un peu dans la nuit)
    function fumee(x, y, z, r, vie, alpha, vx, vy, vz, chaud, teinte, lueur) {
      if (S.fumeeDensite <= 0.01) return;
      if (nf > MF * 0.6 && rnd() < (nf - MF * 0.6) / (MF * 0.4)) return;   // encombrée : on en sème moins
      if (nf >= MF) {          // la plus vieille cède sa place (rarement : la fumée vit 10 à 25 s)
        let k = 0, best = -1;
        for (let j = 0; j < 24; j++) { const q = (rnd() * nf) | 0; const a = FA[q] / FV[q]; if (a > best) { best = a; k = q; } }
        const j = --nf; if (k !== j) for (let c = 0; c < fcols.length; c++) fcols[c][k] = fcols[c][j];
      }
      const i = nf++;
      FX[i] = x; FY[i] = y; FZ[i] = z; FVX[i] = vx || 0; FVY[i] = vy != null ? vy : 0.6; FVZ[i] = vz || 0;
      FR[i] = r; FG[i] = r * ra(0.18, 0.32) + 0.4; FA[i] = 0; FV[i] = vie; FAL[i] = alpha * S.fumeeDensite; FS[i] = rnd() * 64; FW[i] = y < 30 ? (chaud || 0) : 0;   // une bouffée chaude née au ras de l'eau monte (panache), celle du ciel non
      if (teinte) { FCR[i] = teinte[0]; FCG[i] = teinte[1]; FCB[i] = teinte[2]; } else { FCR[i] = 1; FCG[i] = 1; FCB[i] = 1; }
      FE[i] = lueur || 0;
    }
    S.fumee = fumee;

    // ───── bombes qui montent ─────
    const bombes = [];
    // apogée d'une bombe lancée à v0 (traînée quadratique c) : table calculée une fois
    const QB = 0.0016, APO = [];
    for (let v0 = 10; v0 <= 200; v0 += 2) {
      let y = 0, v = v0, t = 0; const dt = 1 / 120;
      while (v > 0) { v -= (GRAV + QB * v * v) * dt; y += v * dt; t += dt; }
      APO.push([v0, y, t]);
    }
    function v0Pour(h) {
      for (let k = 1; k < APO.length; k++) if (APO[k][1] >= h) {
        const a = APO[k - 1], b = APO[k], u = (h - a[1]) / (b[1] - a[1]);
        return [a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u];
      }
      const l = APO[APO.length - 1]; return [l[0], l[2]];
    }
    // o : { x, z, h, dx (dérive), queue (recette), tauxQueue, siffle, eclat(S, x, y, z, g, o), echelle, couleur, discret }
    // o.dir : [dx, dy, dz] direction du tube (pièce inclinée ou renversée) ; sinon o.angle dans le plan de l'écran
    function bombe(o) {
      const [v0, tA] = v0Pour(o.h);
      const fuse = o.tVol != null ? o.tVol : tA * (o.fuse || 0.96);
      const ang = o.angle || 0;
      let dx = Math.sin(ang), dy = Math.cos(ang), dz = 0;
      if (o.dir) { const l = Math.hypot(o.dir[0], o.dir[1], o.dir[2]) || 1; dx = o.dir[0] / l; dy = o.dir[1] / l; dz = o.dir[2] / l; }
      const droit = !o.dir && !o.angle;
      const b = {
        x: o.x - (droit ? S.vent.x * 0.2 * tA : 0), y: o.y0 != null ? o.y0 : 0.5, z: o.z, vx: v0 * dx + (o.dx || 0) / Math.max(1, tA), vy: v0 * dy, vz: v0 * dz,
        age: 0, fuse, o, g: groupe(), acc: 0, fum: 0, psx: NaN, psy: 0,
        queue: o.queue != null ? o.queue : PAR_NOM['queue-discrete'], taux: o.tauxQueue != null ? o.tauxQueue : 26,
        tete: o.tete != null ? o.tete : 1.2, c: o.couleurTete || C.coul('or'), qb: QB, grav: 1, taille: o.tailleTete || 1.3,
      };
      bombes.push(b);
      // la charge propulsive : un éclair bref au ras de l'eau, une bouffée, le coup de départ
      const ech = o.echelleFumee != null ? o.echelleFumee : 1;
      flash(b.g, b.x, b.y + 0.5, b.z, C.coul('or'), (o.discret ? 0.3 : 1.2) * (o.forceDepart != null ? o.forceDepart : 1), 0.06);
      fumee(b.x, b.y + 1.5 * ech, b.z, 3 * ech, ra(6, 10), 0.32, 0, 1.6 * ech, 0, 0.6);
      if (S.son && !S.silence && !o.sansDepart) S.son('depart', b.x, b.y, b.z, { force: o.echelle || 1, siffle: o.siffle ? tA : 0, discret: o.discret });
      return b;
    }
    S.bombe = bombe; S.v0Pour = v0Pour;
    // un projectile sans charge de départ (sous-bombe, comète, boule de chandelle) : mêmes règles que les bombes
    // o : { x, y, z, vx, vy, vz, fuse, qb, grav, queue, taux, tete, couleurTete, tailleTete, eclat, g, sansSon, ... }
    function projectile(o) {
      const b = {
        x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, age: 0, fuse: o.fuse, o, g: o.g || groupe(), acc: rnd(), fum: 0, psx: NaN, psy: 0,
        queue: o.queue != null ? o.queue : -1, taux: o.taux || 0, tete: o.tete != null ? o.tete : 1.5, c: o.couleurTete || C.coul('or'),
        qb: o.qb != null ? o.qb : 0.004, grav: o.grav != null ? o.grav : 1, taille: o.tailleTete || 1.5,
      };
      bombes.push(b);
      return b;
    }
    S.projectile = projectile;

    // ───── émetteurs (pièces au sol, chandelles, rafales) et actions différées ─────
    const emetteurs = [];
    function emetteur(e) { e.age = 0; e.acc = e.acc || 0; e.g = e.g || groupe(); emetteurs.push(e); return e; }
    const differes = [];
    function plusTard(dt, fn) { differes.push({ t: S.t + dt, fn }); }
    S.emetteur = emetteur; S.plusTard = plusTard;

    // ───── grille de chaleur au sol (bac à sable) : les étincelles qui passent près du sol ou y tombent
    // y déposent leur énergie ; elle s'éteint en ≈ 0,2 s. S.grille = { x0, z0, pas, nx, nz, h, d: Float32Array }
    let grille = null;
    S.activerGrille = function (g) {
      grille = g ? Object.assign({ h: 1.6 }, g, { d: new Float32Array(g.nx * g.nz) }) : null; S.grille = grille;
    };
    function chaleur(x, z, e) {
      const i = Math.floor((x - grille.x0) / grille.pas), j = Math.floor((z - grille.z0) / grille.pas);
      if (i < 0 || j < 0 || i >= grille.nx || j >= grille.nz) return;
      grille.d[j * grille.nx + i] += e;
    }
    // énergie reçue autour de (x, z), dans un rayon r (m), par seconde environ
    S.chaleurEn = function (x, z, r) {
      if (!grille) return 0;
      const p = grille.pas, i0 = Math.floor((x - r - grille.x0) / p), i1 = Math.floor((x + r - grille.x0) / p);
      const j0 = Math.floor((z - r - grille.z0) / p), j1 = Math.floor((z + r - grille.z0) / p);
      let s = 0;
      for (let j = Math.max(0, j0); j <= Math.min(grille.nz - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(grille.nx - 1, i1); i++) s += grille.d[j * grille.nx + i];
      return s;
    };

    // ───── mise à jour ─────
    const tmp = new Float32Array(4);
    let popsAcc = 0, popsX = 0, popsY = 0, popsZ = 0;
    function pas(dt) {
      S.t += dt;
      const t = S.t;
      // le vent : une base lente qui respire, des rafales
      S.vent.x = S.ventBase * (0.75 + 0.25 * Math.sin(t * 0.021) + 0.12 * Math.sin(t * 0.093 + 1.3));
      S.vent.z = 0.5 * Math.sin(t * 0.017 + 2);
      const wx = S.vent.x, wz = S.vent.z;

      for (let k = differes.length - 1; k >= 0; k--) if (differes[k].t <= t) { const d = differes[k]; differes.splice(k, 1); d.fn(S); }

      // bombes
      for (let k = bombes.length - 1; k >= 0; k--) {
        const b = bombes[k];
        b.age += dt;
        const sp = Math.hypot(b.vx, b.vy, b.vz), qb = b.qb;
        if (b.o.poussee && b.age < b.o.tPoussee) {        // fusée : la poussée suit la vitesse, avec un peu de jeu
          const k = b.o.poussee * dt / (sp || 1), w = b.o.oscille || 0;
          b.vx += b.vx * k + (w ? Math.sin(b.age * 23 + b.acc * 9) * w * dt : 0); b.vy += b.vy * k; b.vz += b.vz * k;
        }
        b.vx -= qb * sp * b.vx * dt; b.vy -= (GRAV * b.grav + qb * sp * b.vy) * dt; b.vz -= qb * sp * b.vz * dt;
        const ox = b.x, oy = b.y, oz = b.z;
        b.x += (b.vx + wx * 0.05) * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.queue >= 0) {
          b.acc += b.taux * dt * Math.min(1, S.densite * 1.2) * proche(b.z);
          while (b.acc >= 1) {
            b.acc -= 1; const u = rnd(), r = RECS[b.queue];
            const i = etoile(b.queue, ox + (b.x - ox) * u, oy + (b.y - oy) * u, oz + (b.z - oz) * u, b.vx * 0.06 + ra(-1, 1) * r.vSil, b.vy * 0.04 + ra(-1, 1) * r.vSil, ra(-1, 1) * r.vSil,
              ra(0.4, 0.9) * (b.o.vieQueue || 1), b.o.tailleQueue || 1.1, b.o.eclatQueue || 1.1, b.c, null, 2, b.g, b.o.tQueue || 2300, 1300);
            if (i >= 0) AGE[i] = rnd() * dt;
          }
        }
        b.fum += dt;
        if (b.o.fumeeQueue && b.fum > 0.12) { b.fum = 0; fumee(b.x, b.y, b.z, 1.6, ra(4, 7), 0.14, 0, 0.3, 0); }
        const auSol = b.y < S.sol + 0.15 && b.vy < 0 && b.age > 0.05;
        if (auSol) { b.y = S.sol + 0.3; if (b.o.surImpact) b.o.surImpact(S, b); }
        if (b.age >= b.fuse || auSol) {
          bombes.splice(k, 1);
          if (auSol && b.o.eteintAuSol) continue;
          const sc = b.o.echelle || 1;
          if (b.o.eclat) b.o.eclat(S, b.x, b.y, b.z, b.g, b.o, b.vx, b.vy);
          if (S.son && !S.silence && !b.o.sansSon) S.son(b.o.styleSon || 'eclat', b.x, b.y, b.z, { force: sc * (b.o.forceSon || 1) });
        }
      }

      // émetteurs
      for (let k = emetteurs.length - 1; k >= 0; k--) {
        const e = emetteurs[k];
        e.age += dt;
        if (e.age >= e.duree) { emetteurs.splice(k, 1); if (e.fin) e.fin(S, e); continue; }
        e.maj(S, e, dt);
      }

      if (grille) { const k = Math.exp(-dt / 0.2), d = grille.d; for (let q = 0; q < d.length; q++) d[q] *= k; }
      // groupes : remise à zéro, l'éclair décroît
      for (let g = 0; g < NG; g++) {
        gE[g] = 0; gX[g] = 0; gY[g] = 0; gZ[g] = 0; gQ[g] = 0; gR[g] = 0; gG[g] = 0; gB[g] = 0; gN[g] = 0;
        if (gFl[g] > 0) gFl[g] *= Math.exp(-gFk[g] * dt);
      }

      // étoiles
      const dens = S.densite, charge = n / MAX;
      for (let i = n - 1; i >= 0; i--) {
        const r = RECS[REC[i]];
        const age = AGE[i] + dt;
        if (age >= VIE[i]) {
          if (r.fin) finEtoile(i, r);
          tuer(i); continue;
        }
        AGE[i] = age;
        let vx = VX[i], vy = VY[i], vz = VZ[i];
        const sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
        const dmp = Math.exp(-(r.drag + r.qdrag * sp) * dt);
        // le vent entraîne d'autant plus que l'étoile est lente (elle « flotte »)
        const wk = r.vent * (0.5 + Y[i] * 0.004);
        vx = vx * dmp + wx * wk * dt * 0.9; vy = vy * dmp - GRAV * r.grav * dt; vz = vz * dmp + wz * wk * dt * 0.9;
        if (r.mode === 4) {          // poisson : il frétille en travers de sa route (≈ 3 m d'amplitude)
          const l = Math.hypot(vx, vy) || 1, w = Math.sin(age * 9 + PH[i]) * 240;
          vx += (-vy / l) * w * dt; vy += (vx / l) * w * dt;
        } else if (r.mode === 5) {   // abeille : elle tourne en bourdonnant (boucles de ≈ 5 m)
          const om = 10 + (PH[i] % 4), a = age * om + PH[i];
          vx += Math.cos(a) * 5 * om * om * dt; vy += Math.sin(a) * 5 * om * om * dt + 4 * dt;
        }
        const ox = X[i], oy = Y[i], oz = Z[i];
        const x = ox + vx * dt, y = oy + vy * dt, z = oz + vz * dt;
        if (y < S.sol) { if (grille) chaleur(ox, oz, ECL[i] * 0.6 * (1 - age / VIE[i])); tuer(i); continue; }
        if (grille && y < grille.h) chaleur(x, z, ECL[i] * dt * 6 * (1 - age / VIE[i]));
        X[i] = x; Y[i] = y; Z[i] = z; VX[i] = vx; VY[i] = vy; VZ[i] = vz;

        // sillage : des étincelles semées le long du segment parcouru (continu même à faible cadence)
        if (r.sillage >= 0) {
          let taux = r.taux * dens * proche(z);
          const u0 = age / VIE[i];
          taux *= u0 < 0.75 ? 1 : (1 - u0) * 4;
          // budget : au-delà de 40 % du plafond, les sillages s'éclaircissent progressivement
          if (charge > 0.4) { const q = Math.max(0, 1 - (charge - 0.4) / 0.5); taux *= q * q; }
          let acc = ACC[i] + taux * dt;
          if (acc >= 1) {
            const rs = RECS[r.sillage];
            let cr = R0[i], cg = G0[i], cb = B0[i];
            if (r.couleurSil === 1 && TCH[i] < 1 && u0 > TCH[i]) { cr = R1[i]; cg = G1[i]; cb = B1[i]; }
            while (acc >= 1) {
              acc -= 1;
              const u = rnd();
              const j = etoile(r.sillage, ox + (x - ox) * u, oy + (y - oy) * u, oz + (z - oz) * u,
                vx * r.herit + ra(-1, 1) * rs.vSil, vy * r.herit + ra(-1, 1) * rs.vSil, vz * r.herit + ra(-1, 1) * rs.vSil,
                ra(0.6, 1.25) * r.vieSil, TAI[i] * r.taiSil, ECL[i] * r.eclSil, r.couleurSil ? [cr, cg, cb] : C.coul('or'), null, rs.mode === 3 ? ra(0.15, 0.6) : 2, GRP[i],
                r.tSil, 1150);
              if (j >= 0) AGE[j] = rnd() * dt;
            }
          }
          ACC[i] = acc;
        }
        if (r.fumee) {
          let f = FUM[i] + dt;
          if (f > r.fumee) { f -= r.fumee; fumee(x, y, z, 1.4 + TAI[i] * 0.4, ra(9, 16), 0.075, vx * 0.05, 0.4, vz * 0.05, 0.3); }
          FUM[i] = f;
        }
      }
      // les crépitements de cette tranche : un seul message au son
      if (popsAcc > 0 && S.son && !S.silence) { S.son('pop', popsX / popsAcc, popsY / popsAcc, popsZ / popsAcc, { n: popsAcc }); }
      popsAcc = 0; popsX = 0; popsY = 0; popsZ = 0;

      // fumée
      for (let i = nf - 1; i >= 0; i--) {
        const a = FA[i] + dt;
        if (a >= FV[i]) { const j = --nf; if (i !== j) for (let c = 0; c < fcols.length; c++) fcols[c][i] = fcols[c][j]; continue; }
        FA[i] = a;
        const d = Math.exp(-0.9 * dt);
        FVX[i] *= d; FVY[i] = FVY[i] * d + (0.05 + FW[i] * 1.7 * Math.exp(-a / 2.6)) * dt; FVZ[i] *= d;
        const wk = 0.55 + FY[i] * 0.0035;
        FX[i] += (FVX[i] + wx * wk) * dt; FY[i] += FVY[i] * dt; FZ[i] += (FVZ[i] + wz * wk) * dt;
        FR[i] += FG[i] * dt * (1 / (1 + a * 0.08));
      }
    }

    function finEtoile(i, r) {
      if (rnd() > r.pFin) return;
      const x = X[i], y = Y[i], z = Z[i];
      if (r.fin === 1) {          // crépitement : un éclat blanc minuscule, très vif, et son claquement
        const c = C.coul('blanc');
        const k = etoile(PAR_NOM['eclair'], x, y, z, VX[i] * 0.1, VY[i] * 0.1, 0, ra(0.05, 0.09), TAI[i] * ra(1.4, 2.4), ECL[i] * ra(3.5, 6), c, null, 2, GRP[i]);
        if (k >= 0 && rnd() < 0.5) for (let m = 0; m < 3; m++) etoile(PAR_NOM['grain-crepite'], x, y, z, ra(-9, 9), ra(-9, 9), ra(-9, 9), ra(0.08, 0.2), TAI[i] * 0.5, ECL[i] * 1.6, c, null, 2, GRP[i]);
        popsAcc++; popsX += x; popsY += y; popsZ += z;
      } else if (r.fin === 2) {   // crossette : l'étoile se fend en quatre, en croix
        const a0 = rnd() * TAU, sp = ra(20, 26), c = [R1[i], G1[i], B1[i]];
        const rec = PAR_NOM['crossette-fille'];
        for (let m = 0; m < 4; m++) {
          const a = a0 + m * TAU / 4;
          etoile(rec, x, y, z, VX[i] * 0.3 + Math.cos(a) * sp, VY[i] * 0.3 + Math.sin(a) * sp, VZ[i] * 0.3 + ra(-4, 4), ra(0.9, 1.3), TAI[i] * 0.9, ECL[i] * 1.05, c, null, 2, GRP[i], 2300, 1400);
        }
        etoile(PAR_NOM['eclair'], x, y, z, 0, 0, 0, 0.07, TAI[i] * 1.8, ECL[i] * 3, C.coul('blanc'), null, 2, GRP[i]);
        popsAcc++; popsX += x; popsY += y; popsZ += z;
      }
    }

    // un pas de temps : subdivisé à faible cadence pour garder les trajectoires
    S.maj = function (dt) {
      if (!(dt > 0)) return;
      dt = Math.min(dt, 0.1);
      const k = Math.max(1, Math.ceil(dt / (1 / 50)));
      for (let s = 0; s < k; s++) pas(dt / k);
      S.n = n; S.nf = nf;
    };

    /* ───── ce que voit l'œil ─────
       vue : { f, cx, y0, camH, W, H, zref, minW }
       Écrit les étoiles visibles en segments (x0, y0, x1, y1, largeur, r, g, b) : le segment va de la
       position à l'image précédente à la position actuelle ; l'intensité est déjà multipliée.
       court / long : persistance courte (toutes) ou longue (comètes, saules, sillages). */
    const instC = { buf: new Float32Array(MAX * 8 + 4096), n: 0 };
    const instL = { buf: new Float32Array(MAX * 8 + 4096), n: 0 };
    const instS = { buf: new Float32Array(MAX * 8 + 4096), n: 0 };   // étincelles de sillage : persistance longue seule, sans tête
    S.instC = instC; S.instL = instL; S.instS = instS;
    let vueId = -1;
    S.construire = function (vue) {
      const f = vue.f, cx = vue.cx, y0 = vue.y0, cH = vue.camH, zr = vue.zref, W = vue.W, H = vue.H, mW = vue.minW || 1, wMax = vue.wMax || 1e9;
      const reset = vue.id !== vueId; vueId = vue.id;
      let nc = 0, nl = 0, ns = 0; const bc = instC.buf, bl = instL.buf, bs = instS.buf;
      const t = S.t;
      for (let i = 0; i < n; i++) {
        const r = RECS[REC[i]];
        const z = Z[i];
        if (z < 4) continue;
        const iz = 1 / z;
        const sx = cx + f * X[i] * iz, sy = y0 - f * (Y[i] - cH) * iz;
        let px = PSX[i], py = PSY[i];
        if (reset || px !== px) { px = sx; py = sy; }
        PSX[i] = sx; PSY[i] = sy;
        if ((sx < -60 && px < -60) || (sx > W + 60 && px > W + 60) || (sy < -60 && py < -60) || (sy > H + 60 && py > H + 60)) continue;
        const u = AGE[i] / VIE[i];
        // enveloppe : montée brève, éclat qui baisse doucement, fondu final
        let env = Math.min(1, AGE[i] / r.montee);
        env *= 1 - r.terne * u;
        if (u > 1 - r.fondu) { const v = (1 - u) / r.fondu; env *= v * v * (3 - 2 * v); }
        let cr, cg, cb, I = ECL[i] * env;
        const m = r.mode;
        if (m === 2) {          // charbon, titane : il refroidit, rougit et pâlit (corps noir)
          const T = TA[i] + (TB[i] - TA[i]) * Math.pow(u, 0.8);
          C.corpsNoir(T, tmp, 0); cr = tmp[0]; cg = tmp[1]; cb = tmp[2]; I *= tmp[3];
        } else {
          const tc = TCH[i];
          if (tc < 1.5) {
            // étoile changeante : la couleur bascule en 60 ms, avec un petit regain d'éclat
            const k = Math.min(1, Math.max(0, (u - tc) / 0.06));
            const kk = k * k * (3 - 2 * k);
            cr = R0[i] + (R1[i] - R0[i]) * kk; cg = G0[i] + (G1[i] - G0[i]) * kk; cb = B0[i] + (B1[i] - B0[i]) * kk;
            if (m === 3) { // paillette : invisible, puis un éclat bref
              I = u < tc ? 0 : I * 2.6 * Math.exp(-(u - tc) * VIE[i] * 9);
            } else if (m === 8) { // tardive : invisible, puis elle s'allume (pointes colorées d'un saule)
              I = u < tc ? 0 : I * Math.min(1, (u - tc) * VIE[i] / 0.08);
            } else I *= 1 + 0.5 * kk * (1 - kk) * 4;
          } else { cr = R0[i]; cg = G0[i]; cb = B0[i]; }
        }
        if (m === 1) {          // stroboscope : allumé une fraction de période
          const ph = (AGE[i] * r.freq + PH[i]) % 1;
          I *= ph < 0.32 ? 1.9 : 0.015;
        } else if (r.scint > 0) {
          const s = Math.sin(AGE[i] * 37 + PH[i] * 7) * Math.sin(AGE[i] * 23.7 + PH[i] * 3);
          I *= 1 - r.scint * 0.5 + r.scint * 0.9 * s * s;
        }
        if (I < 0.004) continue;
        // groupes : la lumière de l'éclat
        const g = GRP[i];
        if (g) { const e = I * (cr * 0.3 + cg * 0.6 + cb * 0.1 + 0.15); gE[g] += e; gX[g] += X[i] * e; gY[g] += Y[i] * e; gZ[g] += z * e; gQ[g] += (X[i] * X[i] + Y[i] * Y[i]) * e; gR[g] += cr * I; gG[g] += cg * I; gB[g] += cb * I; gN[g]++; }
        const w = Math.max(mW, TAI[i] * Math.min(zr * iz, wMax)) * (z < S.zDevant ? -1 : 1);
        let o;
        if (r.pers === 1 && r.prio === 0) { o = ns * 8; ns++; bs[o] = px; bs[o + 1] = py; bs[o + 2] = sx; bs[o + 3] = sy; bs[o + 4] = w; bs[o + 5] = cr * I; bs[o + 6] = cg * I; bs[o + 7] = cb * I; }
        else if (r.pers === 1) { o = nl * 8; nl++; bl[o] = px; bl[o + 1] = py; bl[o + 2] = sx; bl[o + 3] = sy; bl[o + 4] = w; bl[o + 5] = cr * I; bl[o + 6] = cg * I; bl[o + 7] = cb * I; }
        else { o = nc * 8; nc++; bc[o] = px; bc[o + 1] = py; bc[o + 2] = sx; bc[o + 3] = sy; bc[o + 4] = w; bc[o + 5] = cr * I; bc[o + 6] = cg * I; bc[o + 7] = cb * I; }
      }
      // les bombes qui montent : une tête claire, traînée longue
      for (let k = 0; k < bombes.length; k++) {
        const b = bombes[k];
        if (b.z < 4) continue;
        const iz = 1 / b.z, sx = cx + f * b.x * iz, sy = y0 - f * (b.y - cH) * iz;
        let px = b.psx, py = b.psy; if (reset || px !== px) { px = sx; py = sy; }
        b.psx = sx; b.psy = sy;
        const I = b.tete * (0.8 + 0.2 * Math.sin(t * 40 + k)), c = b.c, o = nl * 8; nl++;
        bl[o] = px; bl[o + 1] = py; bl[o + 2] = sx; bl[o + 3] = sy; bl[o + 4] = Math.max(mW, b.taille * Math.min(zr * iz, wMax)) * (b.z < S.zDevant ? -1 : 1); bl[o + 5] = c[0] * I; bl[o + 6] = c[1] * I; bl[o + 7] = c[2] * I;
      }
      instC.n = nc; instL.n = nl; instS.n = ns;
    };

    /* les lumières : les groupes les plus lumineux (éclairs compris), en coordonnées du monde
       renvoie un tableau [{ x, y, z, r, g, b, I, ray }] trié par énergie, au plus k */
    const lum = [];
    S.lumieres = function (k) {
      lum.length = 0;
      for (let g = 1; g < NG; g++) {
        let E = gE[g] * 0.004, fl = gFl[g];
        if (E < 0.01 && fl < 0.02) continue;
        let x, y, z, r, gg, b, ray = gRay[g];
        if (gE[g] > 0) {
          x = gX[g] / gE[g]; y = gY[g] / gE[g]; z = gZ[g] / gE[g];
          const q = gQ[g] / gE[g] - x * x - y * y; ray = Math.max(z < 150 ? 2 : 12, Math.sqrt(Math.max(0, q)));
          const s = gR[g] + gG[g] + gB[g] || 1; r = gR[g] / s * 3; gg = gG[g] / s * 3; b = gB[g] / s * 3;
        } else { x = gFx[g]; y = gFy[g]; z = gFz[g]; r = gFr[g]; gg = gFg[g]; b = gFb[g]; }
        if (fl > 0.02) {   // l'éclair de la charge, au centre, se mêle à la lumière des étoiles
          const w = fl / (fl + E + 1e-6);
          x += (gFx[g] - x) * w; y += (gFy[g] - y) * w; z += (gFz[g] - z) * w;
          r += (gFr[g] * 1.2 - r) * w; gg += (gFg[g] * 1.2 - gg) * w; b += (gFb[g] * 1.2 - b) * w;
          E += fl;
        }
        lum.push({ x, y, z, r, g: gg, b, I: E, ray });
      }
      lum.sort((a, b) => b.I - a.I);
      if (lum.length > k) lum.length = k;
      return lum;
    };

    /* la fumée vue : (sx, sy, rayon px, opacité, r, g, b, graine, côté éclairé x, y) ; éclairée sur le processeur
       par les lumières (atténuation, diffusion avant quand la lumière est derrière la bouffée) */
    const instF = { buf: new Float32Array(MF * 10), n: 0 };   // le rayon est négatif pour une bouffée « devant »
    S.instF = instF;
    S.construireFumee = function (vue, lums, amb) {
      const f = vue.f, cx = vue.cx, y0 = vue.y0, cH = vue.camH, W = vue.W, H = vue.H, sc = vue.echFumee || 1;
      let m = 0; const o = instF.buf;
      for (let i = 0; i < nf; i++) {
        const z = FZ[i]; if (z < 8) continue;
        const iz = 1 / z, sx = cx + f * FX[i] * iz, sy = y0 - f * (FY[i] - cH) * iz, rp = FR[i] * f * iz * sc;
        if (sx < -rp || sx > W + rp || sy < -rp || sy > H + rp) continue;
        const u = FA[i] / FV[i];
        const a = FAL[i] * Math.min(1, u / 0.06) * Math.pow(1 - u, 1.6) * Math.min(1, 6 / (1 + FR[i] * 0.06));
        if (a < 0.003) continue;
        let lr = amb[0], lg = amb[1], lb = amb[2], dx = 0, dy = 0;
        for (let k = 0; k < lums.length; k++) {
          const L = lums[k];
          const ddx = L.x - FX[i], ddy = L.y - FY[i], ddz = L.z - z, d2 = ddx * ddx + ddy * ddy + ddz * ddz;
          // pleine lumière dans la gerbe et autour (≈ 30 m), puis le carré de la distance : la fumée des barges, à 500 m
          // des éclats, n'en reçoit presque rien (elle faisait des halos orangés au pied des arbres)
          // une pièce au sol (lumière sous 14 m) n'éclaire que sa propre fumée, à quelques mètres (comme le décor, où elle compte ×0,07)
          const att = L.I * Math.min(1, (L.y < 14 ? 30 : 900) / (d2 + 0.3 * L.ray * L.ray + 2));
          // diffusion de Henyey-Greenstein (g = 0,55) : la fumée devant une lumière s'illumine (liseré)
          const d = Math.sqrt(d2) + 1e-3, cosT = -ddz / d;  // lumière derrière la bouffée → cosT > 0 vers l'œil
          const gg = 0.55, ph = (1 - gg * gg) / Math.pow(1 + gg * gg - 2 * gg * cosT, 1.5);
          const e = att * (0.35 + 0.65 * ph);
          lr += L.r * e; lg += L.g * e; lb += L.b * e;
          dx += ddx / d * att; dy += ddy / d * att;
        }
        const dl = Math.hypot(dx, dy) || 1;
        // la fumée diffuse la lumière sans l'émettre : compression douce, elle ne devient jamais un nuage blanc
        const Ls = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb, kk = 0.55 / (1 + Ls * 2.2);
        lr *= kk; lg *= kk; lb *= kk;
        // fumigène : la teinte filtre la lumière reçue, et une faible lueur propre la rend visible dans la nuit
        if (FCR[i] !== 1 || FCG[i] !== 1 || FCB[i] !== 1 || FE[i] > 0) {
          const e = FE[i] * 0.05;
          lr = lr * FCR[i] * 1.6 + FCR[i] * e; lg = lg * FCG[i] * 1.6 + FCG[i] * e; lb = lb * FCB[i] * 1.6 + FCB[i] * e;
        }
        const q = m * 10; m++;
        o[q] = sx; o[q + 1] = sy; o[q + 2] = z < S.zDevant ? -rp : rp; o[q + 3] = a;
        o[q + 4] = lr; o[q + 5] = lg; o[q + 6] = lb; o[q + 7] = FS[i] + FA[i] * 0.02;
        o[q + 8] = dx / dl; o[q + 9] = -dy / dl;
      }
      instF.n = m;
    };

    S.vider = function () { n = 0; nf = 0; bombes.length = 0; emetteurs.length = 0; differes.length = 0; gFl.fill(0); S.n = 0; S.nf = 0; };
    S.stats = () => ({ etoiles: n, fumee: nf, bombes: bombes.length, emetteurs: emetteurs.length, differes: differes.length });
    S.bombes = bombes;
    S._dbg = () => ({ X, Y, Z, REC, n });   // pour les bancs d'essai

    // ───── recettes de base ─────
    recette('eclair', { drag: 2, qdrag: 0, grav: 0, pers: 0, montee: 0.001, fondu: 0.9, terne: 0, prio: 2 });
    recette('grain-crepite', { drag: 4, qdrag: 0.02, grav: 0.4, pers: 0, montee: 0.001, fondu: 0.7, prio: 0 });
    recette('sillage-or', { drag: 3.2, qdrag: 0.02, grav: 0.32, vent: 0.9, pers: 1, mode: 'charbon', montee: 0.02, fondu: 0.5, terne: 0, vSil: 1.6, prio: 0 });
    recette('sillage-saule', { drag: 4.5, qdrag: 0.03, grav: 0.16, vent: 1.1, pers: 1, mode: 'charbon', montee: 0.04, fondu: 0.55, terne: 0, vSil: 0.8, prio: 0 });
    recette('sillage-argent', { drag: 3.5, qdrag: 0.02, grav: 0.3, vent: 0.7, pers: 1, mode: 'charbon', montee: 0.01, fondu: 0.5, terne: 0, vSil: 2.4, prio: 0 });
    recette('sillage-couleur', { drag: 3.4, qdrag: 0.02, grav: 0.3, vent: 0.8, pers: 1, montee: 0.02, fondu: 0.6, terne: 0.2, vSil: 1.4, prio: 0 });
    recette('paillette', { drag: 3.8, qdrag: 0.02, grav: 0.4, vent: 0.8, pers: 0, mode: 'paillette', montee: 0.001, fondu: 0.2, terne: 0, vSil: 2.6, prio: 0 });
    recette('queue-discrete', { drag: 3, qdrag: 0.02, grav: 0.4, pers: 1, mode: 'charbon', montee: 0.02, fondu: 0.6, terne: 0, vSil: 1.5, prio: 0 });
    recette('queue-or', { drag: 2.6, qdrag: 0.02, grav: 0.5, vent: 0.7, pers: 1, mode: 'charbon', montee: 0.02, fondu: 0.6, terne: 0, vSil: 3, prio: 0 });
    recette('crossette-fille', { drag: 0.7, qdrag: 0.012, grav: 0.9, pers: 1, montee: 0.01, fondu: 0.35, sillage: 'sillage-or', taux: 34, herit: 0.1 });
    S.ra = ra;
    return S;
  }
  window.ARTIFICE_SIM = ARTIFICE_SIM;
})();
