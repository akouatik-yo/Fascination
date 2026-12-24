'use strict';
/* Arachnofolies — toiles non orbiculaires (2/2) : ar-terriers.js
   TERRIERS : atype (Atypus affinis, tube-chaussette en coupe du talus), théridion des maisons
   (Parasteatoda tepidariorum, fouillis tridimensionnel et fils à ressort gluants), argyronète
   (Argyroneta aquatica, cloche d'air sous l'eau).
   Dépend de ar-nappes.js (ARN, NAPPES). Même interface que les nappes (voir NOTES-N.md).
   Unités : millimètres ; y vers le haut. */

const TERRIERS = (() => {
  const { TAU, PI, clamp, lerp, smooth, alea, gauss, bruit2, h2, V, Gestes, Lumiere, LotFils, couleurSoie, LotGouttes, scintille, Araignee, insecte } = ARN;

  // courbe de Bézier cubique 3D : point et tangente
  function bez(P, s) {
    const u = 1 - s, b0 = u * u * u, b1 = 3 * u * u * s, b2 = 3 * u * s * s, b3 = s * s * s;
    const c = [0, 1, 2].map(k => b0 * P[0][k] + b1 * P[1][k] + b2 * P[2][k] + b3 * P[3][k]);
    const d = [0, 1, 2].map(k => 3 * u * u * (P[1][k] - P[0][k]) + 6 * u * s * (P[2][k] - P[1][k]) + 3 * s * s * (P[3][k] - P[2][k]));
    return { c, T: V.norm(d) };
  }
  // point le plus proche sur un segment
  function procheSeg(p, a, b) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1;
    const t = clamp(((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / l2, 0, 1);
    return [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t, t];
  }

  // ══ Atype (Atypus affinis), la « mygale à chaussette » ════════════
  // Un tube de soie tapisse un terrier vertical (15 à 25 cm) et se prolonge dehors par une « chaussette »
  // couchée sur le talus, fermée au bout et couverte de grains de terre. L'atype attend dedans. Quand un insecte
  // marche sur la chaussette, elle accourt sous lui et le transperce à travers la soie avec ses longues
  // chélicères, découpe une fente, tire la proie à l'intérieur, recoud la fente, puis descend manger au fond.
  class Atype extends ARN.SceneN {
    constructor(opts) {
      super(opts, { rosee: 0.25, vent: 0.15 });
      this.nom = 'Atype, la mygale à chaussette'; this.latin = 'Atypus affinis'; this.cle = 'atype';
      this.actions = [{ id: 'insecte', nom: 'Insecte' }, { id: 'effleurer', nom: 'Effleurer' }];
      this.lum = Lumiere.creer([0.5, 0.75, -0.3], false);
      // la photo de coupe est ancrée dans le plan de coupe (mm) : largeur, et hauteur relative de la ligne du sol dans l'image
      // pente : pente moyenne du talus (la ligne du sol de la photo doit la suivre)
      // calé sur ar-atype-coupe (1024×1536) : surface du sol à 25,5 % de la hauteur au centre, montant un peu vers la droite
      this.imgMonde = Object.assign({ largeur: 340, sol: 0.255, x0: -12, pente: 0.13 }, (opts && opts.imageCoupe) || {});
      this.batir();
      this.gestes = new Gestes(this.cam, { lmin: -0.35, lmax: 0.35, tmin: -0.15, tmax: 0.3, dmin: 50, dmax: 300 }, (x, y) => this.toucher(x, y));
      this.araignee = new Araignee('atype'); this.araignee.etal = 0.42; this.araignee.haut = 2.2;
      this.araignee.sol = (x, y, z) => this.paroi([x, y, z]);
      this.s = 0.14; this.etat = 'attente'; this.te = 0; this.proies = []; this.prochaine = 3; this.fente = null; this.crocs = 0; this.dir = 1;
      this.majAraignee(0); this.araignee.placer();
    }
    lumiere() { this.lum = this.reg.nuit ? Lumiere.creer([-0.3, 0.8, -0.4], true) : Lumiere.creer([0.5, 0.75, -0.3], false); }
    cadrer() {
      const portrait = this.h > this.w, g = this.yg(-12);
      if (!this._cadre) { this.cam.orbite([-12, g - (portrait ? 62 : 55), 0], 0, 0, portrait ? 190 : 240, 40); this.gestes.viser(0, 0, portrait ? 190 : 240); this._cadre = true; }
      else this.cam.orbite(this.cam.cible, this.cam.lacet, this.cam.tangage, this.cam.dist, 40);
    }
    yg(x) { return 20 + this.imgMonde.pente * x + 3 * Math.sin(x * 0.045 + 1) + 1.2 * Math.sin(x * 0.13); } // ligne du sol du talus
    batir() {
      const R = this.R, x0 = 22, g0 = this.yg(x0);
      this.S = [x0, g0 - 3, 0];
      // terrier oblique et un peu sinueux (15 à 25 cm), qui s'élargit en chambre au fond
      this.sousP = [this.S, [x0 + 3, g0 - 48, 0], [x0 + 22, g0 - 108, 0], [x0 + 26, g0 - 172, 0]];
      this.rT = 5.6; this.rS = 6.0; // rayons (mm) : terrier ≈ 11 mm, chaussette ≈ 12 mm de diamètre
      // chaussette : couchée sur le sol vers le haut de la pente, puis appuyée contre la base d'une touffe
      this.touffe = [x0 - 66, 0, 4]; this.touffe[1] = this.yg(this.touffe[0]);
      this.aer = []; this.nCouche = 20;
      for (let i = 0; i <= 30; i++) {
        const u = i / 30;
        if (i <= this.nCouche) { const x = x0 - 5 - 62 * (u / (this.nCouche / 30)); this.aer.push([x, this.yg(x) + this.rT * 0.62 + Math.sin(u * 7) * 0.6, 2]); }
        else { const k = (i - this.nCouche) / (30 - this.nCouche), b = this.aer[this.nCouche], x = b[0] - 11 * k - 5 * k * k, y = b[1] + 19 * Math.sin(k * PI * 0.62); this.aer.push([x, y, 2 + k * 3]); } // relevée contre la touffe, le bout retombe
      }
      // grains de terre et débris collés sur la chaussette
      this.grains = []; for (let i = 0; i < 1500; i++) this.grains.push([R(), (R() - 0.5) * 2, 0.12 + R() * R() * R() * 1.3, 0, R() * TAU]);
      // herbe et mousse au sommet du talus ; touffe contre laquelle s'appuie la chaussette
      this.herbes = []; for (let i = 0; i < 70; i++) { const x = -190 + R() * 330; if (Math.abs(x - this.touffe[0]) < 8) continue; this.herbes.push({ x, z: (R() - 0.5) * 30, h: 12 + R() * 45, a: (R() - 0.5) * 0.7, k: 0.6 + R() * 0.6, ep: 0.7 + R() * 0.9 }); }
      for (let i = 0; i < 16; i++) this.herbes.push({ x: this.touffe[0] + (R() - 0.5) * 7, z: -3 + R() * 10, h: 35 + R() * 45, a: (R() - 0.5) * 0.9, k: 0.5 + R() * 0.5, ep: 1.1 + R() * 0.9, base: true });
      this.mousse = []; for (let i = 0; i < 140; i++) { const x = -220 + R() * 440; this.mousse.push([x, R(), 0.8 + R() * 2.2, R()]); }
      // cailloux irréguliers (pas sur le terrier)
      this.cailloux = []; for (let i = 0; i < 120 && this.cailloux.length < 30; i++) { const x = -220 + R() * 440, y = this.yg(x) - 12 - R() * 260, r = 2 + R() * R() * 15;
        let libre = true; for (let k = 0; k <= 20; k++) { const c = bez(this.sousP, k / 20).c; if (Math.hypot(c[0] - x, c[1] - y) < r + this.rT + 3) libre = false; } for (const c of this.cailloux) if (Math.hypot(c[0] - x, c[1] - y) < r + c[2]) libre = false;
        if (libre) { const pts = []; const n = 7 + (R() * 5 | 0); for (let k = 0; k < n; k++) pts.push(r * (0.72 + 0.32 * R())); this.cailloux.push([x, y, r, 0.55 + R() * 0.4, R() * TAU, R(), pts]); } }
      // racines et radicelles : quelques racines brunes, beaucoup de radicelles fines qui se ramifient
      this.racines = [];
      const pousser = (x, y, a, L, ep, gen) => { const pts = [[x, y]]; const n = Math.max(3, L / 5 | 0);
        for (let k = 0; k < n; k++) { a += (R() - 0.5) * 0.5 + (-PI / 2 - a) * 0.04; x += Math.cos(a) * 5; y += Math.sin(a) * 5; pts.push([x, y]);
          if (gen < 2 && R() < 0.18) pousser(x, y, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.7), L * (0.3 + R() * 0.3), ep * 0.5, gen + 1); }
        this.racines.push({ pts, ep, gen }); };
      for (let i = 0; i < 9; i++) { const x = -200 + R() * 400; pousser(x, this.yg(x) - 2, -PI / 2 + (R() - 0.5) * 0.8, 70 + R() * 110, 0.8 + R() * 1.2, 0); }
      for (let i = 0; i < 70; i++) { const x = -210 + R() * 420; pousser(x, this.yg(x) - 1, -PI / 2 + (R() - 0.5) * 1.2, 15 + R() * 50, 0.18 + R() * 0.25, 1); }
      // limites des horizons du sol (ondulées) : litière, horizon humifère, horizon d'altération, cailloutis
      this.horizons = [[0, '#2a1d12', '#3b2a1a'], [22, '#4a3420', '#5a3f26'], [70, '#7a5634', '#8a6238'], [165, '#8e7250', '#9a8060']];
    }
    // chemin de l'araignée : s ≥ 0 dans le terrier (0 = sortie au sol, 1 = chambre du fond) ; s < 0 dans la chaussette (-1 = bout fermé)
    chemin(s) {
      if (s >= 0) { const b = bez(this.sousP, s); return { c: b.c, T: b.T, r: this.rT * (s > 0.88 ? 1 + (s - 0.88) * 3 : 1) }; }
      const f = clamp(-s, 0, 1) * (this.aer.length - 1), i = Math.min(this.aer.length - 2, f | 0), u = f - i, a = this.aer[i], b = this.aer[i + 1];
      const P0 = this.S, P1 = this.aer[0];
      if (-s < 0.03) { const k = -s / 0.03; return { c: V.lerp(P0, P1, k), T: V.norm(V.sub(P1, P0)), r: this.rT }; }
      return { c: V.lerp(a, b, u), T: V.norm(V.sub(b, a)), r: this.rT * (f > this.aer.length - 3 ? 0.85 : 1) };
    }
    haut(c) { const n = [-c.T[1], c.T[0], 0]; return n[1] < 0 ? [-n[0], -n[1], 0] : n; } // normale vers le dessus du tube
    // projette un point sur la paroi du tube le plus proche (pour poser les pattes)
    paroi(p) {
      let best = null, bd = 1e9;
      for (let k = -30; k <= 30; k++) { const s = this.s + k * 0.006; if (s < -1 || s > 1) continue; const c = this.chemin(s), d = V.dist(p, c.c); if (d < bd) { bd = d; best = c; } }
      const d = V.sub(p, best.c), l = V.len(d) || 1; return V.madd(best.c, d, best.r * 0.92 / l);
    }
    majAraignee(dt, vit) {
      const A = this.araignee, c = this.chemin(this.s);
      const f = this.s >= 0 ? V.mul(c.T, -this.dir) : V.mul(c.T, this.dir);
      A.pos = c.c.slice(); A.pos[2] = -1; A.repere(f, [0, 0, -1]);
      if (dt) A.pas(dt, vit || 0); else A.ik();
    }
    surChaussette(x) { const xa = this.aer[0][0], xb = this.aer[this.nCouche][0]; return x <= xa + 2 && x >= xb - 2; } // partie couchée
    // hauteur où marche une proie : le sol, ou le dessus de la chaussette
    marche(x) { if (this.surChaussette(x)) { let best = this.aer[0]; for (const a of this.aer.slice(0, this.nCouche + 1)) if (Math.abs(a[0] - x) < Math.abs(best[0] - x)) best = a; return best[1] + this.rS * 0.8; } return this.yg(x); }
    toucher(sx, sy) {
      const d = this.cam.rayon(sx, sy), p = this.cam.p, t = -p[2] / (d[2] || 1e-6), x = p[0] + d[0] * t, y = p[1] + d[1] * t;
      if (Math.abs(y - this.marche(x)) > 30) return;
      if (this.mode === 'effleurer') { if (this.surChaussette(x)) this.alerte(x, false); return; }
      this.lacher(x);
    }
    lacher(x) {
      if (this.proies.length > 1) return; const R = this.R, types = ['carabe', 'fourmi', 'cloporte'];
      this.proies.push({ type: types[(R() * 3) | 0], x, y: this.marche(x), v: (8 + R() * 8) * (x > this.S[0] - 46 ? -1 : 1), etat: 'marche', t: 0, pause: 0 });
    }
    // position x d'une proie -> paramètre s dans la chaussette
    sDe(x) { let bi = 0; for (let i = 0; i <= this.nCouche; i++) if (Math.abs(this.aer[i][0] - x) < Math.abs(this.aer[bi][0] - x)) bi = i; return -bi / (this.aer.length - 1) - 0.0; }
    alerte(x, proie) { if (this.etat === 'attente') { this.etat = 'monte'; this.te = 0; this.cibleS = Math.min(-0.04, this.sDe(x)); this.alerteProie = proie; } }
    pas(dt) {
      dt = Math.min(dt, 0.05); this.t += dt; const R = this.R; this.gestes.pas(dt); this.te += dt;
      if (this.auto) { this.prochaine -= dt; if (this.prochaine <= 0 && !this.proies.length && this.etat === 'attente') { this.prochaine = 8 + R() * 8; this.lacher(R() < 0.5 ? -110 : 110); } }
      for (const p of this.proies) {
        p.t += dt;
        if (p.etat === 'marche') {
          if (p.pause > 0) p.pause -= dt; else { p.x += p.v * dt; if (R() < dt * 0.4) p.pause = 0.4 + R(); }
          p.y = this.marche(p.x);
          if (this.surChaussette(p.x) && this.etat === 'attente') this.alerte(p.x, true);
          if (p.x < -170 || p.x > 170) p.mort = true;
        }
      }
      this.proies = this.proies.filter(p => !p.mort);
      if (this.fente && this.fente.reprise) { this.fente.l -= dt * 1.5; if (this.fente.l <= 0) this.fente = null; }
      this.comportement(dt);
    }
    comportement(dt) {
      let vit = 0; const vers = (s, v) => { const d = s - this.s, k = Math.min(Math.abs(d), v * dt); this.s += Math.sign(d) * k; vit = v * 120; return Math.abs(d); };
      const pr = this.proies.find(p => p.etat === 'marche' && this.surChaussette(p.x));
      switch (this.etat) {
        case 'attente': this.txt = this.reg.nuit ? 'La nuit aussi, elle guette sous sa chaussette' : 'Dans son tube, juste sous la surface, elle attend'; this.dir = 1; vers(0.14, 0.1); this.crocs = Math.max(0, this.crocs - dt * 2); break;
        case 'monte': {
          this.txt = 'Des pas sur la chaussette : elle accourt dessous'; this.dir = 1;
          if (pr) this.cibleS = Math.min(-0.04, this.sDe(pr.x));
          const d = vers(this.cibleS, 1.1);
          if (this.alerteProie && !pr) { this.etat = 'redescend'; break; }
          if (d < 0.01) { if (this.alerteProie && pr) { this.etat = 'frappe'; this.te = 0; this.proie = pr; pr.etat = 'piquee'; pr.t = 0; this.fente = { s: this.s, l: 6, reprise: false }; this.signaler('morsure', { type: pr.type }); } else if (!this.alerteProie) { this.etat = 'redescend'; this.te = 0; } }
          break;
        }
        case 'frappe': this.txt = 'Elle transperce la soie de ses chélicères'; this.crocs = Math.min(1, this.te * 6); if (this.te > 1.4) { this.etat = 'tire'; this.te = 0; } break;
        case 'tire': {
          this.txt = 'Elle découpe une fente et tire la proie dans le tube'; const p = this.proie, c = this.chemin(this.s);
          const k = Math.min(1, this.te / 1.2); p.x = lerp(p.x, c.c[0], 0.1); p.y = lerp(this.marche(p.x), c.c[1], k); p.dedans = k; this.crocs = 1 - k * 0.6;
          if (this.te > 1.4) { this.etat = 'recoud'; this.te = 0; this.fente.reprise = true; }
          break;
        }
        case 'recoud': this.txt = 'Elle recoud la fente, de l’intérieur'; this.crocs = 0; if (this.te > 3.5) { this.etat = 'descend'; this.te = 0; } this.porter(); break;
        case 'descend': { this.txt = 'Elle emporte sa proie au fond du terrier'; this.dir = -1; const d = vers(0.93, 0.5); this.porter(); if (d < 0.01) { this.etat = 'repas'; this.te = 0; } break; }
        case 'repas': this.txt = 'Repas dans la chambre du fond'; this.porter(); if (this.te > 10) { this.proie.mort = true; this.proie = null; this.etat = 'remonte'; } break;
        case 'remonte': { this.txt = 'Elle remonte guetter'; this.dir = 1; if (vers(0.14, 0.45) < 0.01) this.etat = 'attente'; break; }
        case 'redescend': { this.txt = 'Rien à saisir : elle redescend'; this.dir = 1; if (vers(0.14, 0.5) < 0.01) this.etat = 'attente'; break; }
      }
      this.majAraignee(dt, vit);
    }
    porter() { const p = this.proie; if (!p) return; const A = this.araignee, q = V.madd(A.pos, A.f, A.m.ceph[0] + 4); p.x = q[0]; p.y = q[1]; p.dedans = 1; }
    // ── rendu ──
    construireCouches() {
      const cam = this.cam, w = this.w, h = this.h, nuit = this.reg.nuit, o = {}, q = {};
      let g = this.couche('fond');
      const P = (x, y, z) => cam.proj(x, y, z || 0, {});
      const im = this.fond, photo = im && im.naturalWidth;
      {
        // coupe provisoire : ciel ; horizons du sol en strates ondulées ; grains ; radicelles ; cailloux ombrés
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, nuit ? '#0b1422' : '#b4bca2'); gr.addColorStop(1, nuit ? '#0a0c12' : '#6a7656'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
        const X0 = -480, X1 = 480, prof = (x, d) => this.yg(x) - d - (d > 0 ? 6 * bruit2(x * 0.02, d * 0.1) + 3 * Math.sin(x * 0.07 + d) : 0);
        const s0 = P(0, 0).s;
        this.horizons.forEach((hz, k) => {
          const d0 = hz[0], d1 = k + 1 < this.horizons.length ? this.horizons[k + 1][0] : 600;
          g.beginPath(); for (let x = X0; x <= X1; x += 6) { const p = P(x, prof(x, d0)); x === X0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y); }
          for (let x = X1; x >= X0; x -= 6) { const p = P(x, prof(x, d1)); g.lineTo(p.x, p.y); } g.closePath();
          const a = P(0, this.yg(0) - d0), b = P(0, this.yg(0) - Math.min(d1, d0 + 120)), gg = g.createLinearGradient(0, a.y, 0, b.y); gg.addColorStop(0, hz[1]); gg.addColorStop(1, hz[2]); g.fillStyle = gg; g.fill();
        });
        // masque du sol
        g.save(); g.beginPath(); for (let x = X0; x <= X1; x += 4) { const p = P(x, this.yg(x)); x === X0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y); } { const a = P(X1, -600), b = P(X0, -600); g.lineTo(a.x, a.y); g.lineTo(b.x, b.y); } g.closePath(); g.clip();
        const R = alea(13);
        // marbrures et taches d'oxydation dans l'horizon d'altération
        for (let i = 0; i < 90; i++) { const x = X0 + R() * (X1 - X0), d = 60 + R() * 200, p = P(x, this.yg(x) - d), r = (3 + R() * 12) * p.s, gg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          gg.addColorStop(0, R() < 0.5 ? 'rgba(150,90,40,0.25)' : 'rgba(60,40,26,0.25)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gg; g.fillRect(p.x - r, p.y - r, 2 * r, 2 * r); }
        // grains : sables sombres et clairs, quelques grains de quartz qui accrochent la lumière
        for (let i = 0; i < 7000; i++) { const x = X0 + R() * (X1 - X0), d = Math.pow(R(), 1.3) * 300, p = P(x, this.yg(x) - d), z = R(), r = Math.max(0.4, (0.15 + z * z * 0.9) * p.s);
          g.fillStyle = z < 0.45 ? 'rgba(20,12,6,' + (0.25 + 0.3 * R()) + ')' : z < 0.85 ? 'rgba(' + (140 + 60 * R() | 0) + ',' + (110 + 40 * R() | 0) + ',' + (70 + 30 * R() | 0) + ',0.35)' : 'rgba(235,225,205,0.6)';
          g.beginPath(); g.ellipse(p.x, p.y, r, r * (0.6 + 0.4 * R()), R() * 3, 0, TAU); g.fill(); }
        // petits pores et galeries de lombric
        for (let i = 0; i < 160; i++) { const x = X0 + R() * (X1 - X0), d = 10 + R() * 200, p = P(x, this.yg(x) - d); g.fillStyle = 'rgba(12,8,4,0.55)'; g.beginPath(); g.ellipse(p.x, p.y, (0.4 + R()) * p.s, (0.3 + R() * 0.6) * p.s, R() * 3, 0, TAU); g.fill(); }
        // racines et radicelles : brun pâle, bord sombre, s'affinent
        for (const r of this.racines) {
          const pts = r.pts.map(pt => P(pt[0], pt[1]));
          for (let k = 0; k < pts.length - 1; k++) { const t = k / (pts.length - 1), w = Math.max(0.35, r.ep * (1 - t * 0.7) * s0);
            g.strokeStyle = 'rgba(40,26,14,0.45)'; g.lineWidth = w + 0.8; g.beginPath(); g.moveTo(pts[k].x, pts[k].y); g.lineTo(pts[k + 1].x, pts[k + 1].y); g.stroke();
            g.strokeStyle = r.gen ? 'rgba(214,192,156,0.75)' : 'rgba(176,138,96,0.95)'; g.lineWidth = w; g.stroke(); }
        }
        // cailloux : contour irrégulier, ombre portée, modelé, fissures et grain
        for (const c of this.cailloux) {
          const p = P(c[0], c[1]), n = c[6].length, sc = p.s;
          const forme = (dx, dy, k) => { g.beginPath(); c[6].forEach((r, i) => { const a = c[4] + i / n * TAU; g.lineTo(p.x + dx + Math.cos(a) * r * sc * k, p.y + dy + Math.sin(a) * r * c[3] * sc * k); }); g.closePath(); };
          forme(c[2] * 0.2 * sc, c[2] * 0.25 * sc, 1.08); g.fillStyle = 'rgba(15,10,5,0.35)'; g.fill();
          const t = c[5], base = t < 0.33 ? [168, 160, 146] : t < 0.66 ? [190, 176, 150] : [130, 120, 110];
          forme(0, 0, 1); const gg = g.createLinearGradient(p.x - c[2] * sc, p.y - c[2] * sc, p.x + c[2] * sc, p.y + c[2] * sc);
          gg.addColorStop(0, 'rgb(' + base.map(v => Math.min(255, v + 45)).join(',') + ')'); gg.addColorStop(0.5, 'rgb(' + base.join(',') + ')'); gg.addColorStop(1, 'rgb(' + base.map(v => v * 0.45 | 0).join(',') + ')');
          g.fillStyle = gg; g.fill(); g.strokeStyle = 'rgba(30,22,14,0.55)'; g.lineWidth = 0.7; g.stroke();
          g.save(); forme(0, 0, 1); g.clip();
          for (let k = 0; k < 30; k++) { g.fillStyle = R() < 0.5 ? 'rgba(40,34,26,0.25)' : 'rgba(250,245,235,0.25)'; g.fillRect(p.x + (R() - 0.5) * 2 * c[2] * sc, p.y + (R() - 0.5) * 2 * c[2] * c[3] * sc, 0.8, 0.8); }
          if (c[2] > 6) { g.strokeStyle = 'rgba(40,30,20,0.4)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(p.x - c[2] * 0.6 * sc, p.y - c[2] * 0.1 * sc); g.quadraticCurveTo(p.x, p.y + c[2] * 0.2 * sc, p.x + c[2] * 0.5 * sc, p.y - c[2] * 0.3 * sc); g.stroke(); }
          g.restore();
        }
        // ombrage d'ensemble : la coupe est éclairée d'en haut à gauche, plus sombre en profondeur
        const og = g.createLinearGradient(0, P(0, this.yg(0)).y, 0, P(0, this.yg(0) - 300).y); og.addColorStop(0, 'rgba(0,0,0,0)'); og.addColorStop(1, 'rgba(0,0,0,0.28)'); g.fillStyle = og; g.fillRect(0, 0, w, h);
        g.restore();
        // litière et mousse le long de la surface
        if (!photo) for (const m of this.mousse) { const p = P(m[0], this.yg(m[0]) + 0.5); g.fillStyle = m[3] < 0.5 ? 'rgba(70,90,40,0.85)' : m[3] < 0.8 ? 'rgba(96,76,46,0.85)' : 'rgba(130,120,70,0.8)'; g.beginPath(); g.ellipse(p.x, p.y, m[2] * p.s, m[2] * 0.5 * p.s, m[1] * 0.4, 0, TAU); g.fill(); }
      }
      if (photo) { // photo posée dans le plan de coupe : elle suit la caméra comme le terrier
        const M = this.imgMonde, H = M.largeur * im.naturalHeight / im.naturalWidth;
        ARN.fondPlan(g, cam, im, { cx: M.x0, haut: this.yg(M.x0) - M.pente * 0 + M.sol * H, z: 0, largeur: M.largeur }, this.dpr);
      }
      if (nuit) { g.fillStyle = 'rgba(4,8,22,0.55)'; g.fillRect(0, 0, w, h); }
      // cavité du terrier, vue en coupe : parois irrégulières, soie brune collée de terre (pas un tube lisse)
      const gauche = [], droite = [], NS = 60;
      for (let i = 0; i <= NS; i++) { const s = i / NS, c = this.chemin(s), n = [-c.T[1], c.T[0], 0], kg = 1 + 0.2 * bruit2(s * 14, 1.7) + 0.06 * bruit2(s * 60, 4), kd = 1 + 0.2 * bruit2(s * 14, 6.3) + 0.06 * bruit2(s * 60, 8);
        cam.proj(...V.madd(c.c, n, c.r * kg), o); cam.proj(...V.madd(c.c, n, -c.r * kd), q); gauche.push([o.x, o.y]); droite.push([q.x, q.y]); }
      const tracerCavite = () => { g.beginPath(); gauche.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); for (let i = droite.length - 1; i >= 0; i--) g.lineTo(droite[i][0], droite[i][1]); g.closePath(); };
      tracerCavite();
      { const c0 = cam.proj(...this.chemin(0.5).c, {}), n0 = this.chemin(0.5), nn = [-n0.T[1], n0.T[0], 0], e = cam.proj(...V.madd(n0.c, nn, n0.r), {});
        const gx = g.createLinearGradient(e.x, e.y, 2 * c0.x - e.x, 2 * c0.y - e.y);
        gx.addColorStop(0, nuit ? '#0c0c10' : '#1c130c'); gx.addColorStop(0.3, nuit ? '#262830' : '#3e3024'); gx.addColorStop(0.5, nuit ? '#30333c' : '#56463a'); gx.addColorStop(0.7, nuit ? '#262830' : '#3c2e22'); gx.addColorStop(1, nuit ? '#0c0c10' : '#1a120b');
        g.fillStyle = gx; g.fill(); }
      g.save(); g.clip(); const R2 = alea(31);
      // grains de terre pris dans la soie de la paroi, voile de soie brunâtre, quelques fils
      for (let i = 0; i < 520; i++) { const s = R2(), c = this.chemin(s), n = [-c.T[1], c.T[0], 0], p0 = V.madd(c.c, n, (R2() - 0.5) * 2.1 * c.r); cam.proj(...p0, o); const r = Math.max(0.4, (0.15 + R2() * R2() * 0.7) * o.s);
        g.fillStyle = R2() < 0.55 ? 'rgba(14,9,5,0.5)' : 'rgba(' + (110 + 50 * R2() | 0) + ',' + (84 + 40 * R2() | 0) + ',' + (56 + 30 * R2() | 0) + ',0.55)'; g.beginPath(); g.ellipse(o.x, o.y, r, r * 0.7, R2() * 3, 0, TAU); g.fill(); }
      g.strokeStyle = nuit ? 'rgba(170,180,210,0.14)' : 'rgba(220,206,180,0.16)'; g.lineWidth = 0.5; g.beginPath();
      for (let i = 0; i < 180; i++) { const s = R2(), c = this.chemin(s), n = [-c.T[1], c.T[0], 0], a = (R2() - 0.5) * 2, p0 = V.madd(c.c, n, a * c.r), p1 = V.madd(V.madd(c.c, c.T, 3 + R2() * 7), n, (a + (R2() - 0.5) * 0.7) * c.r); cam.proj(...p0, o); cam.proj(...p1, q); g.moveTo(o.x, o.y); g.lineTo(q.x, q.y); }
      g.stroke(); g.restore();
      // la soie coupée : un liseré brun pâle, irrégulier, de chaque côté
      for (const side of [gauche, droite]) for (let k = 0; k < 3; k++) { g.beginPath(); side.forEach((p, i) => { const j = (h2(i, k + 7) - 0.5) * 1.2; i ? g.lineTo(p[0] + j, p[1] + j * 0.3) : g.moveTo(p[0] + j, p[1]); }); g.strokeStyle = nuit ? 'rgba(150,160,190,0.25)' : 'rgba(196,176,146,' + (0.38 - k * 0.1) + ')'; g.lineWidth = 0.6; g.stroke(); }
      // herbe du sommet du talus (premier plan)
      // la touffe contre laquelle s'appuie la chaussette est derrière elle ; le reste de l'herbe passe devant
      const herbe = (g, hb) => { const y = this.yg(hb.x), p = P(hb.x, y, hb.z), t = P(hb.x + Math.sin(hb.a) * hb.h, y + Math.cos(hb.a) * hb.h, hb.z);
        g.strokeStyle = nuit ? 'rgba(40,60,70,0.9)' : 'rgb(' + Math.round(80 * hb.k) + ',' + Math.round(110 * hb.k) + ',' + Math.round(50 * hb.k) + ')'; g.lineWidth = hb.ep * p.s; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(lerp(p.x, t.x, 0.3), lerp(p.y, t.y, 0.6), t.x, t.y); g.stroke(); };
      if (!photo) for (const hb of this.herbes) if (hb.base) herbe(g, hb);
      g = this.couche('haut');
      if (!photo) for (const hb of this.herbes) if (!hb.base) { const y = this.yg(hb.x), p = P(hb.x, y, hb.z), t = P(hb.x + Math.sin(hb.a) * hb.h, y + Math.cos(hb.a) * hb.h, hb.z);
        g.strokeStyle = nuit ? 'rgba(40,60,70,0.9)' : 'rgb(' + Math.round(80 * hb.k) + ',' + Math.round(110 * hb.k) + ',' + Math.round(50 * hb.k) + ')'; g.lineWidth = hb.ep * p.s; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(lerp(p.x, t.x, 0.3), lerp(p.y, t.y, 0.6), t.x, t.y); g.stroke(); }
    }
    dessinerChaussette(ctx) {
      // chaussette : tube de soie souple, un peu affaissé, plus large que l'araignée, couvert de grains de terre et de débris
      // végétaux qui la camouflent ; elle sort du terrier sans rupture (son pied commence dans la cavité).
      const cam = this.cam, nuit = this.reg.nuit, o = {}, q = {}, A = this.aer, rS = this.rS;
      const brut = [this.chemin(0.07).c, this.chemin(0.025).c, this.S, ...A], pts = [];
      for (let i = 0; i < brut.length - 1; i++) for (let k = 0; k < 2; k++) pts.push(V.lerp(brut[i], brut[i + 1], k / 2)); pts.push(brut[brut.length - 1]);
      const n = pts.length, haut = [], bas = [], cadre = [];
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], T = V.norm(V.sub(b, a)); let nn = [-T[1], T[0], 0]; if (nn[1] < 0) nn = [-nn[0], -nn[1], 0];
        const fin = n - 1 - i, kf = fin < 6 ? [0.25, 0.55, 0.75, 0.88, 0.95, 0.99][fin] : 1, pied = i < 6 ? 0.82 + 0.03 * i : 1;
        const couche = Math.abs(T[1]) < 0.6, kb = 1 + 0.14 * bruit2(i * 0.31, 2.2) + 0.05 * bruit2(i * 1.7, 5), kh = (couche ? 0.78 : 1) * (1 + 0.14 * bruit2(i * 0.31, 7.4) + 0.05 * bruit2(i * 1.9, 9));
        const P1 = V.madd(pts[i], nn, rS * kf * pied * kh), P2 = V.madd(pts[i], nn, -rS * kf * pied * kb);
        cam.proj(...P1, o); cam.proj(...P2, q); haut.push([o.x, o.y]); bas.push([q.x, q.y]); cadre.push({ p: pts[i], T, nn, r: rS * kf * pied });
      }
      this._chaussette = cadre;
      const contour = () => { ctx.beginPath(); haut.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let i = n - 1; i >= 0; i--) ctx.lineTo(bas[i][0], bas[i][1]); ctx.closePath(); };
      // ombre de contact sur le sol
      ctx.beginPath(); bas.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] + 1.5) : ctx.moveTo(p[0], p[1] + 1.5)); ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 3; ctx.stroke();
      contour();
      const c0 = cam.proj(...this.S, {}), gr = ctx.createLinearGradient(0, c0.y - rS * c0.s, 0, c0.y + rS * c0.s);
      if (nuit) { gr.addColorStop(0, 'rgba(70,72,82,0.96)'); gr.addColorStop(0.5, 'rgba(42,42,50,0.97)'); gr.addColorStop(1, 'rgba(18,18,22,0.98)'); }
      else { gr.addColorStop(0, 'rgb(104,80,58)'); gr.addColorStop(0.35, 'rgb(84,62,44)'); gr.addColorStop(0.75, 'rgb(56,40,28)'); gr.addColorStop(1, 'rgb(36,25,17)'); }
      ctx.fillStyle = gr; ctx.fill();
      // grains : terre de la photo (bruns, ocres), quelques graviers gris, brins de mousse ; ils débordent un peu du contour
      const pal = nuit ? [[40, 40, 46], [60, 60, 68], [80, 80, 90], [30, 30, 34]] : [[38, 26, 18], [52, 36, 24], [66, 47, 32], [84, 61, 41], [104, 78, 54], [58, 40, 27], [128, 104, 78], [70, 72, 44]];
      const grain = (u, v, r, cl, rot) => { const f = u * (n - 1), k = Math.min(n - 2, f | 0), m = f - k, c = cadre[k], p = V.lerp(c.p, cadre[k + 1].p, m);
        cam.proj(...V.madd(p, c.nn, v * c.r), o); const rr = Math.max(0.4, r * o.s); ctx.fillStyle = cl; ctx.beginPath(); ctx.ellipse(o.x, o.y, rr, rr * 0.72, rot, 0, TAU); ctx.fill(); return o; };
      ctx.save(); contour(); ctx.clip();
      for (const gq of this.grains) { const cl = pal[(gq[4] * 997 | 0) % pal.length]; grain(gq[0], gq[1] * 0.98, gq[2], 'rgba(' + cl.join(',') + ',0.9)', gq[4]); }
      // moucheture fine (texture de terre) : points d'un pixel
      for (let i = 0; i < 1800; i++) { const f = h2(i, 51) * (n - 1), k = Math.min(n - 2, f | 0), c = cadre[k]; cam.proj(...V.madd(V.lerp(c.p, cadre[k + 1].p, f - k), c.nn, (h2(i, 52) - 0.5) * 2 * c.r), o);
        ctx.fillStyle = h2(i, 53) < 0.5 ? 'rgba(20,13,8,0.5)' : 'rgba(150,120,86,0.4)'; ctx.fillRect(o.x, o.y, 1, 1); }
      // modelé : dessus éclairé, dessous dans l'ombre
      ctx.globalCompositeOperation = 'multiply'; ctx.strokeStyle = nuit ? 'rgba(10,10,14,0.5)' : 'rgba(30,20,12,0.45)'; ctx.lineWidth = rS * c0.s * 0.7;
      ctx.beginPath(); bas.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      // soie à nu par endroits : voile gris clair fibreux
      ctx.strokeStyle = nuit ? 'rgba(170,180,210,0.16)' : 'rgba(214,202,182,0.2)'; ctx.lineWidth = 0.5; ctx.beginPath();
      for (let i = 0; i < 70; i++) { const u0 = h2(i, 1) * 0.95, k = (u0 * (n - 2)) | 0, c = cadre[k], v = (h2(i, 2) - 0.5) * 1.6;
        cam.proj(...V.madd(c.p, c.nn, v * c.r), o); cam.proj(...V.madd(V.madd(c.p, c.T, 2 + h2(i, 3) * 5), c.nn, (v + (h2(i, 4) - 0.5) * 0.4) * c.r), q); ctx.moveTo(o.x, o.y); ctx.lineTo(q.x, q.y); }
      ctx.stroke(); ctx.restore();
      // grains en saillie sur le bord (silhouette irrégulière) et débris végétaux collés (brins secs, mousse)
      for (let i = 0; i < 220; i++) { const u = h2(i, 21), v = (h2(i, 22) < 0.5 ? -1 : 1) * (0.9 + 0.12 * h2(i, 23)), cl = pal[(i * 7) % pal.length]; grain(u, v, 0.2 + 0.45 * h2(i, 24) * h2(i, 25), 'rgba(' + cl.join(',') + ',0.95)', i); }
      ctx.lineCap = 'round';
      for (let i = 0; i < 18; i++) { const u = h2(i, 31) * 0.96, f = u * (n - 1), k = Math.min(n - 2, f | 0), c = cadre[k], v = (h2(i, 32) - 0.5) * 1.9, a = h2(i, 33) * PI, L = 2.5 + 5 * h2(i, 34);
        const p = V.madd(c.p, c.nn, v * c.r), d = [Math.cos(a) * c.T[0] - Math.sin(a) * c.nn[0], Math.cos(a) * c.T[1] - Math.sin(a) * c.nn[1], 0];
        cam.proj(...V.madd(p, d, -L / 2), o); cam.proj(...V.madd(p, d, L / 2), q); const t = h2(i, 35);
        ctx.strokeStyle = nuit ? 'rgba(80,84,90,0.8)' : t < 0.4 ? 'rgba(142,122,84,0.85)' : t < 0.7 ? 'rgba(100,76,50,0.9)' : 'rgba(82,92,44,0.9)'; ctx.lineWidth = Math.max(0.6, (0.3 + 0.4 * h2(i, 36)) * o.s);
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
    }
    dessinerFente(ctx) {
      const cam = this.cam, rS = this.rS;
      // fente découpée pour faire entrer la proie
      if (this.fente) { const c = this.chemin(this.fente.s), n = this.haut(c), l = this.fente.l, a = cam.proj(...V.madd(V.madd(c.c, n, rS * 0.72), c.T, -l / 2), {}), b = cam.proj(...V.madd(V.madd(c.c, n, rS * 0.72), c.T, l / 2), {});
        ctx.strokeStyle = 'rgba(15,10,6,0.9)'; ctx.lineWidth = Math.max(1, 0.9 * a.s); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    dessinerCrocs(ctx) {
      if (this.crocs <= 0.02 || this.s >= 0) return;
      const c = this.chemin(this.s), n = this.haut(c), cam = this.cam;
      for (const sd of [-1.2, 1.2]) {
        const base = V.madd(V.madd(c.c, n, this.rT * 0.55), c.T, sd), tip = V.madd(base, n, 3.4 * this.crocs + 1.6), mid = V.madd(V.madd(base, n, 2 * this.crocs), c.T, sd * 0.6);
        const a = cam.proj(...base, {}), m = cam.proj(...mid, {}), b = cam.proj(...tip, {});
        ctx.strokeStyle = '#1a0e08'; ctx.lineWidth = Math.max(1.2, 1.0 * a.s); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(m.x, m.y, b.x, b.y); ctx.stroke();
        ctx.strokeStyle = 'rgba(200,120,90,0.5)'; ctx.lineWidth = Math.max(0.5, 0.3 * a.s); ctx.stroke();
      }
    }
    dessiner(ctx) {
      const cam = this.cam, nuit = this.reg.nuit;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (!this.cachesValides()) this.construireCouches();
      this.poser(ctx, 'fond');
      // proie emportée et araignée : dans la coupe, on les voit ; dans la chaussette, à travers la soie
      const A = this.araignee, dans = this.s < 0;
      const dessinerProie = (p) => { const o = cam.proj(p.x, p.y + (p.dedans ? 0 : 2), p.dedans ? -1 : 3, {}); ctx.save(); ctx.translate(o.x, o.y); ctx.scale(1, p.dedans ? 1 : 0.6); insecte(ctx, p.type, 0, 0, o.s, p.dedans ? -PI / 2 * this.araignee.f[1] : (p.v > 0 ? 0 : PI), this.t, { marche: p.etat === 'marche' ? 1 : 0 }); ctx.restore(); };
      const tracerAraignee = () => { if (this.masquee()) { const o = cam.proj(...A.pos, {}); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45; const r = 6; ctx.drawImage(ARN.preparerSprites().halo, o.x - r, o.y - r, 2 * r, 2 * r); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } else { A.sombre = nuit ? 0.4 : 0; A.dessiner(ctx, cam, this.lum, { amb: nuit ? 0.7 : 1.15 }); } };
      for (const p of this.proies) if (p.dedans && (this.s >= 0 || !dans)) dessinerProie(p);
      if (!dans) tracerAraignee();
      if (dans) { for (const p of this.proies) if (p.dedans) dessinerProie(p); tracerAraignee(); }
      if (this.chausVer !== this._ver) { this.dessinerChaussette(this.couche('chaussette')); this.chausVer = this._ver; }
      this.poser(ctx, 'chaussette'); this.dessinerFente(ctx);
      if (dans) { ctx.globalAlpha = 0.18; tracerAraignee(); ctx.globalAlpha = 1; } // silhouette devinée à travers la soie
      this.dessinerCrocs(ctx);
      for (const p of this.proies) if (!p.dedans) dessinerProie(p);
      this.poser(ctx, 'haut');
    }
  }

  // ══ Théridion des maisons (Parasteatoda tepidariorum) ═══════════════
  // Fouillis de fils secs en trois dimensions sous une poutre, autour d'une retraite (feuille morte roulée) ;
  // de ce fouillis descendent jusqu'au sol des « fils à ressort » tendus, gluants sur leur dernier centimètre et
  // à peine collés au sol. Une fourmi qui en touche un le décroche : le fil se rétracte et la soulève en l'air.
  // L'araignée descend, lui jette de la soie gluante avec ses pattes arrière (peigne du tarse IV), la mord, puis la hisse.
  class Theridion extends NAPPES.Nappe {
    constructor(opts) {
      super(opts, { rosee: 0.08, vent: 0.05 });
      this.nom = 'Théridion des maisons'; this.latin = 'Parasteatoda tepidariorum'; this.cle = 'theridion';
      this.actions = [{ id: 'insecte', nom: 'Fourmi' }, { id: 'cloporte', nom: 'Cloporte' }, { id: 'effleurer', nom: 'Effleurer' }];
      this.modes = ['insecte', 'cloporte', 'effleurer']; this.filGain = 2.1; this.tailleRoseeFil = 0.18; this.largeurFil = 0.8;
      this.mem = { hauteur: () => 0, vitesse: () => 0, energie: 0 };
      this.lumiere(); this.batir();
      this.gestes = new Gestes(this.cam, { lmin: -0.6, lmax: 0.6, tmin: -0.05, tmax: 0.7, dmin: 60, dmax: 520 }, (x, y) => this.toucher(x, y));
      this.araignee = new Araignee('theridion'); this.araignee.haut = 1.2;
      this.araignee.sol = (x, y, z) => this.surFils([x, y, z]);
      this.pos = this.repos.slice(); this.etat = 'repos'; this.te = 0; this.jets = [];
      this.majAraignee(0); this.araignee.placer();
    }
    lumiere() { this.lum = this.reg.nuit ? Lumiere.creer([-0.2, 0.7, 0.6], true) : Lumiere.creer([-0.6, 0.55, 0.58], false); }
    cadrer() {
      const portrait = this.h > this.w, v = portrait ? { lacet: 0.22, tangage: 0.12, dist: 212 } : { lacet: 0.25, tangage: 0.1, dist: 380 };
      // en portrait la toile n'occupe qu'une bande étroite : on s'approche, et chaque fil prend un peu de corps et d'éclat
      this.largeurFil = portrait ? 0.98 : 0.8; this.filGain = portrait ? 2.3 : 2.1; this.corpsFil = portrait ? 1 : 0;
      if (!this._cadre) { this.cam.orbite([-8, portrait ? 66 : 80, 118], v.lacet, v.tangage, v.dist, portrait ? 46 : 38); this.gestes.viser(v.lacet, v.tangage, v.dist); this._cadre = true; }
      else this.cam.orbite(this.cam.cible, this.cam.lacet, this.cam.tangage, this.cam.dist, portrait ? 46 : 38);
    }
    dedans() { return false; }
    batir() {
      const R = this.R; this.yPoutre = 150; this.zMur = 170;
      // décor ar-theridion : poutre en haut (dessous à 13,5 % de la hauteur au centre, en pente vers la droite), plan de la photo à z = zMur
      this.plan = Object.assign({ largeur: 1000, cx: -8, dessous: 0.135, pente: 0.16 }, (this.opts && this.opts.imagePoutre) || {});
      this.repos = [-8, 128, 128]; this.retraite = [-12, 141, 134];
      // nœuds du fouillis : denses près de la retraite, plus lâches en bas
      const N = []; for (let i = 0; i < 95; i++) { const k = R(); N.push([this.retraite[0] + gauss(R) * (25 + 45 * k), lerp(146, 62, Math.pow(R(), 0.8)), this.retraite[2] + gauss(R) * (18 + 35 * k)]); }
      N.forEach(p => { p[1] = Math.min(p[1], this.yPoutre - 1); p[2] = Math.min(p[2], this.zMur - 1); });
      // attaches à la poutre et au mur
      const att = []; for (let i = 0; i < 30; i++) { const x = this.retraite[0] + (R() - 0.5) * 200; att.push([x, this.dessousPoutre(x), 120 + R() * 48]); }
      for (let i = 0; i < 16; i++) att.push([this.retraite[0] + (R() - 0.5) * 200, 70 + R() * 80, this.zMur]);
      this.noeuds = N;
      for (let i = 0; i < 260; i++) { const a = N[R() * N.length | 0]; let b = null; for (let j = 0; j < 30; j++) { const c = N[R() * N.length | 0], d = V.dist(a, c); if (d > 8 && d < 60) { b = c; break; } } if (b) this.ajouterFil(a, b, false, 0.004, 'fouillis'); }
      for (const p of att) { let best = null, bd = 1e9; for (const n of N) { const d = V.dist(p, n); if (d < bd) { bd = d; best = n; } } if (best) this.ajouterFil(p, best, false, 0.003, 'amarre'); }
      // fils à ressort (gumfoot) : du bas du fouillis jusqu'au sol, gluants sur le dernier centimètre
      this.ressorts = [];
      const bas = N.filter(p => p[1] < 100);
      for (let i = 0; i < 24 && bas.length; i++) {
        const a = bas[R() * bas.length | 0], B = [a[0] + (R() - 0.5) * 30, 0, a[2] + (R() - 0.5) * 30];
        const f = this.ajouterFil(a, B, false, 0, 'ressort'); f.B = B.slice(); f.sol = B.slice(); f.etat = 'tendu'; f.vy = 0; f.glu = 12;
        f.gt = new Float32Array(9 * 3); for (let j = 0; j < 9; j++) { const L = V.dist(a, B); f.gt[j * 3] = 1 - (j * 1.4 + 0.6) / L; f.gt[j * 3 + 1] = (j % 2 ? 0.5 : 1) * (0.9 + R() * 0.3); f.gt[j * 3 + 2] = -1; }
        this.ressorts.push(f);
      }
      this.preparerRosee(0, 0.05, false);
      for (const f of this.ressorts) { const L = V.dist(f.A, f.B), n = 9; f.gt = new Float32Array(n * 3); for (let j = 0; j < n; j++) { f.gt[j * 3] = 1 - (j * 1.35 + 0.5) / L; f.gt[j * 3 + 1] = (j % 2 ? 0.45 : 1) * (0.9 + R() * 0.3); f.gt[j * 3 + 2] = -1; } }
      // segments statiques pour poser les pattes
      this.segs = this.fils.map(f => [f.A, f.B]);
      this.fourmis = []; this.prochaine = 2; this.poussiere = []; for (let i = 0; i < 90; i++) this.poussiere.push([(R() - 0.5) * 300, R() * 220, R() * 220, R() * TAU, 0.3 + R() * 0.8]);
      this.debris = []; for (let i = 0; i < 12; i++) this.debris.push([this.retraite[0] + gauss(R) * 9, this.retraite[1] - 4 - R() * 10, this.retraite[2] + gauss(R) * 8, R(), R() * TAU]);
    }
    // dessous de la poutre : celle de la photo (en pente) si elle est là, sinon la poutre dessinée
    dessousPoutre(x) { const P = this.plan, H = P.largeur * 2 / 3; return this.yPoutre - P.pente * H * (x - P.cx) / P.largeur; }
    surFils(p) {
      let best = null, bd = 1e9;
      for (const s of this.segs) { const q = procheSeg(p, s[0], s[1]), d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < bd) { bd = d; best = q; } }
      return bd < 400 ? [best[0], best[1], best[2]] : p;
    }
    majAraignee(dt, vit) {
      const A = this.araignee; A.pos = this.pos.slice();
      // tête en bas : le dos vers le sol ; tournée vers la cible
      const tgt = this.cibleP || [this.pos[0] + 1, this.pos[1] - 2, this.pos[2]], d = V.sub(tgt, this.pos);
      A.repere([d[0] || 0.01, 0, d[2] || 0.01], [0, -1, 0]);
      if (dt) A.pas(dt, vit || 0); else A.ik();
    }
    toucher(sx, sy) {
      const d = this.cam.rayon(sx, sy), p = this.cam.p; if (d[1] >= 0) return; const t = -p[1] / d[1], x = p[0] + d[0] * t, z = p[2] + d[2] * t;
      if (Math.abs(x) > 260 || z < -80 || z > this.zMur) return;
      if (this.mode === 'effleurer') { let best = null, bd = 1e9; for (const f of this.ressorts) { const dd = Math.hypot(f.B[0] - x, f.B[2] - z); if (dd < bd) { bd = dd; best = f; } } if (best && bd < 30) best.sec = 1; return; }
      this.lacher(x, z, this.mode === 'cloporte' ? 'cloporte' : 'fourmi');
    }
    lacher(x, z, type) {
      if (this.fourmis.length > 2) return; const R = this.R;
      const cible = this.ressorts.filter(f => f.etat === 'tendu'), c = cible[R() * cible.length | 0];
      this.fourmis.push({ type, x, z, y: 0, ang: c ? Math.atan2(c.B[2] - z, c.B[0] - x) + (R() - 0.5) * 0.4 : R() * TAU, v: type === 'fourmi' ? 22 : 9, etat: 'marche', t: 0 });
    }
    agir(id) { return false; }
    pas(dt) {
      dt = Math.min(dt, 0.05); this.t += dt; const R = this.R; this.gestes.pas(dt);
      if (this.auto) { this.prochaine -= dt; if (this.prochaine <= 0 && !this.fourmis.length && this.etat === 'repos') { this.prochaine = 6 + R() * 8; const a = R() * TAU; this.lacher(Math.cos(a) * 160, 70 + Math.sin(a) * 90, R() < 0.75 ? 'fourmi' : 'cloporte'); } }
      for (const f of this.fourmis) {
        f.t += dt;
        if (f.etat === 'marche') {
          f.ang += (bruit2(f.t * 0.8, f.x * 0.01) * 0.6) * dt; f.x += Math.cos(f.ang) * f.v * dt; f.z += Math.sin(f.ang) * f.v * dt;
          for (const g of this.ressorts) if (g.etat === 'tendu' && Math.hypot(g.B[0] - f.x, g.B[2] - f.z) < 4) { g.etat = 'decroche'; g.vy = 260; g.proie = f; f.etat = 'collee'; f.fil = g; this.alerte(f); this.signaler('ressort', { type: f.type }); break; }
          if (Math.hypot(f.x, f.z - 80) > 330) f.mort = true;
        } else if (f.etat === 'collee' || f.etat === 'hissee') { f.x = f.fil.B[0]; f.y = f.fil.B[1]; f.z = f.fil.B[2]; }
      }
      this.fourmis = this.fourmis.filter(f => !f.mort);
      // dynamique des fils décrochés : ressort amorti, la proie pend et se débat
      for (const g of this.ressorts) {
        if (g.etat === 'decroche') {
          const L = V.dist(g.A, g.sol), cible = 14 + (g.proie && g.proie.type === 'cloporte' ? -4 : 6);
          g.vy += ((cible - g.B[1]) * 70 - g.vy * 5) * dt; g.B[1] += g.vy * dt;
          g.B[0] = g.sol[0] + Math.sin(this.t * 7 + g.ph) * 1.6 * Math.exp(-(this.t % 100) * 0); g.B[2] = g.sol[2] + Math.cos(this.t * 6 + g.ph) * 1.2;
          g.sec = Math.max(g.sec, 0.3);
        } else if (g.etat === 'hisse') { g.B[1] = lerp(g.B[1], g.haut, dt * 0.25); }
        else if (g.etat === 'neuf') { g.age += dt; if (g.age > 6) { g.etat = 'tendu'; g.B[0] = g.sol[0]; g.B[1] = g.sol[1]; g.B[2] = g.sol[2]; } }
      }
      for (const j of this.jets) j.age += dt; this.jets = this.jets.filter(j => j.age < 8);
      this.comportement(dt);
      for (const f of this.fils) f.sec *= Math.exp(-dt * 2);
    }
    alerte(f) { if (this.etat === 'repos') { this.etat = 'descend'; this.te = 0; this.proie = f; } }
    comportement(dt) {
      this.te += dt; let vit = 0; const aller = (p, v) => { const d = V.sub(p, this.pos), l = V.len(d); if (l < 0.5) return l; const k = Math.min(l, v * dt); this.pos = V.madd(this.pos, d, k / l); vit = v; return l; };
      const f = this.proie;
      switch (this.etat) {
        case 'repos': this.txt = this.reg.nuit ? 'Tête en bas dans son fouillis, elle attend dans le noir' : 'Tête en bas près de sa retraite, elle attend'; this.cibleP = null; aller(this.repos, 20); break;
        case 'descend': {
          this.txt = 'Un fil s’est décroché : la fourmi est soulevée !'; const g = f.fil, q = [g.B[0], g.B[1] + 9, g.B[2]]; this.cibleP = g.B;
          if (aller(q, this.te < 0.6 ? 0 : 70) < 1.5) { this.etat = 'jette'; this.te = 0; }
          break;
        }
        case 'jette': {
          this.txt = 'Elle lui jette de la soie gluante avec ses pattes arrière';
          if (this.jets.length < 14 && this.R() < dt * 9) this.jets.push({ off: [(this.R() - 0.5) * 3, (this.R() - 0.5) * 2, (this.R() - 0.5) * 3], age: 0 });
          if (this.te > 2.2) { this.etat = 'mord'; this.te = 0; } break;
        }
        case 'mord': this.txt = 'Morsure : le venin agit'; f.emmaillote = true; if (this.te > 1) { this.etat = 'hisse'; this.te = 0; f.etat = 'hissee'; f.fil.etat = 'hisse'; f.fil.haut = Math.min(72, f.fil.A[1] - 8); this.jets = []; } break;
        case 'hisse': { this.txt = 'Elle hisse sa proie dans le fouillis'; const g = f.fil; this.pos = [g.B[0], g.B[1] + 8, g.B[2]]; vit = 12; if (this.te > 9) { this.etat = 'repas'; this.te = 0; } break; }
        case 'repas': this.txt = 'Repas suspendu'; if (this.te > 8) { const g = f.fil; g.etat = 'neuf'; g.age = 0; f.mort = true; this.proie = null; this.etat = 'remonte'; this.te = 0; this.jets = []; } break;
        case 'remonte': { this.txt = 'Elle regagne sa retraite… et tendra un nouveau fil'; if (aller(this.repos, 30) < 1) this.etat = 'repos'; break; }
      }
      this.majAraignee(dt, vit);
    }
    construireCouches() {
      const cam = this.cam, w = this.w, h = this.h, nuit = this.reg.nuit, o = {}, P = (x, y, z) => cam.proj(x, y, z, {});
      Lumiere.ecran(this.lum, cam);
      let g = this.couche('fond');
      const im = this.fond, Pl = this.plan, photo = !!(im && im.naturalWidth);
      if (photo) { // fond (bord de l'image) puis photo posée sur le plan du mur, sa poutre au-dessus de la toile
        g.fillStyle = '#2a2018'; g.fillRect(0, 0, w, h);
        const H = Pl.largeur * im.naturalHeight / im.naturalWidth; ARN.fondPlan(g, cam, im, { cx: Pl.cx, haut: this.yPoutre + Pl.dessous * H, z: this.zMur, largeur: Pl.largeur }, this.dpr);
      }
      if (!photo) ARN.fondProvisoire(g, w, h, nuit ? { ciel: ['#0a0e16', '#10141c', '#0c0e12'], taches: ['rgba(120,140,190,A)'] } : { ciel: ['#5c5246', '#4a4238', '#3a332a', '#2a251f'], taches: ['rgba(255,220,160,A)', 'rgba(160,130,100,A)'] }, 41);
      if (nuit) { g.fillStyle = 'rgba(4,8,20,0.5)'; g.fillRect(0, 0, w, h); }
      // pénombre de la grange : fond assombri et vignetage, pour que la soie ressorte
      { const vg = g.createRadialGradient(w * 0.5, h * 0.4, Math.min(w, h) * 0.45, w * 0.5, h * 0.42, Math.max(w, h) * 0.72);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,5,2,0.45)'); g.fillStyle = vg; g.fillRect(0, 0, w, h); }
      // derrière le fouillis, un léger voile sombre pour que la soie claire se détache du bois flou
      { const c = P(this.retraite[0], 105, this.retraite[2]), r = 150 * c.s, vg = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
        vg.addColorStop(0, 'rgba(16,10,5,0.32)'); vg.addColorStop(1, 'rgba(16,10,5,0)'); g.fillStyle = vg; g.fillRect(0, 0, w, h); }
      // rai de lumière de la lucarne
      if (!nuit && !photo) { const a = P(-260, 260, 160), b = P(60, 0, 40), c = P(160, 0, 60), d = P(-160, 260, 170);
        const gr = g.createLinearGradient(a.x, a.y, (b.x + c.x) / 2, (b.y + c.y) / 2); gr.addColorStop(0, 'rgba(255,230,170,0.22)'); gr.addColorStop(1, 'rgba(255,220,160,0.04)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill(); }
      // sol de pierre (dalle) en perspective
      const sol = [[-320, 0, -120], [320, 0, -120], [320, 0, this.zMur], [-320, 0, this.zMur]].map(p => P(...p));
      g.beginPath(); sol.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath();
      // avec la photo, le sol se fond vers le fond (pas de raccord net) ; sans elle, il va jusqu'au mur
      const gs = g.createLinearGradient(0, sol[2].y, 0, sol[0].y);
      gs.addColorStop(0, nuit ? (photo ? 'rgba(21,22,26,0)' : '#15161a') : (photo ? 'rgba(106,96,82,0)' : '#6a6052')); gs.addColorStop(photo ? 0.45 : 0.01, nuit ? '#15161a' : '#6a6052'); gs.addColorStop(1, nuit ? '#0c0c0e' : '#4a4238'); g.fillStyle = gs; g.fill();
      g.save(); g.clip(); const R = alea(17);
      for (let i = 0; i < 2200; i++) { const x = -320 + R() * 640, z = -120 + R() * (this.zMur + 120); cam.proj(x, 0, z, o); if (!o.ok) continue; g.fillStyle = R() < 0.5 ? 'rgba(20,16,12,0.22)' : 'rgba(200,186,160,0.14)'; g.fillRect(o.x, o.y, Math.max(0.6, R() * 2.4 * o.s), Math.max(0.5, R() * 1.2 * o.s)); }
      g.strokeStyle = nuit ? 'rgba(0,0,0,0.4)' : 'rgba(30,24,18,0.45)'; g.lineWidth = 1.2;
      if (!photo) for (const zz of [10, 95]) { const a = P(-320, 0, zz), b = P(320, 0, zz + 8); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
      g.restore();
      // mur du fond (pierre) et poutre au-dessus
      const mur = [[-320, 0, this.zMur], [320, 0, this.zMur], [320, 300, this.zMur], [-320, 300, this.zMur]].map(p => P(...p));
      if (!photo) { g.beginPath(); mur.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.fillStyle = nuit ? 'rgba(18,18,24,0.75)' : 'rgba(96,86,72,0.55)'; g.fill(); }
      if (!photo) { g.save(); g.clip(); for (let i = 0; i < 46; i++) { const x = -320 + R() * 640, y = R() * 300, a = P(x, y, this.zMur), r = (12 + R() * 24) * a.s, k = R();
        g.beginPath(); for (let j = 0; j < 7; j++) { const t = j / 7 * TAU, rr = r * (0.75 + 0.25 * h2(i, j)); g.lineTo(a.x + Math.cos(t) * rr, a.y + Math.sin(t) * rr * 0.62); } g.closePath();
        g.fillStyle = nuit ? 'rgba(30,30,36,0.5)' : 'rgba(' + Math.round(110 + 40 * k) + ',' + Math.round(98 + 34 * k) + ',' + Math.round(80 + 26 * k) + ',0.45)'; g.fill(); g.strokeStyle = 'rgba(20,16,12,0.4)'; g.lineWidth = 1.2; g.stroke(); } g.restore(); }
      const boite = (x0, x1, y0, y1, z0, z1, c) => {
        const f = [[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]];
        f.forEach((fa, k) => { const pts = fa.map(p => P(...p)); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.fillStyle = c[k]; g.fill();
          g.save(); g.clip(); g.strokeStyle = 'rgba(30,18,10,0.35)'; g.lineWidth = 0.8; for (let i = 0; i < 26; i++) { const t = i / 26, a = P(x0, lerp(y0, y1, k ? 0 : t), lerp(z0, z1, k ? t : 0)), b = P(x1, lerp(y0, y1, k ? 0 : t) + (k ? 0 : Math.sin(i) * 0.6), lerp(z0, z1, k ? t : 0)); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } g.restore(); });
      };
      if (!photo) boite(-320, 320, this.yPoutre, this.yPoutre + 34, 30, this.zMur, nuit ? ['#1a1612', '#141210'] : ['#6e5236', '#4e3a26']);
      // retraite : feuille morte roulée et débris pris dans la soie
      const rt = P(...this.retraite);
      g.save(); g.translate(rt.x, rt.y); g.rotate(-0.5); const rr = 6 * rt.s;
      const gl = g.createLinearGradient(0, -rr, 0, rr); gl.addColorStop(0, nuit ? '#2a2018' : '#9a7040'); gl.addColorStop(0.45, nuit ? '#3a2a1c' : '#c09058'); gl.addColorStop(1, nuit ? '#1a140e' : '#4e3418');
      // cornet de feuille morte : bord enroulé, nervures, extrémité recroquevillée
      g.fillStyle = gl; g.beginPath(); g.moveTo(-rr * 1.5, -rr * 0.2); g.bezierCurveTo(-rr * 0.6, -rr * 1.1, rr * 0.9, -rr * 0.9, rr * 1.5, -rr * 0.1); g.bezierCurveTo(rr * 1.1, rr * 0.5, rr * 0.2, rr * 0.9, -rr * 0.5, rr * 0.6); g.bezierCurveTo(-rr * 1.1, rr * 0.4, -rr * 1.6, rr * 0.2, -rr * 1.5, -rr * 0.2); g.fill();
      g.fillStyle = nuit ? 'rgba(0,0,0,0.6)' : 'rgba(30,18,8,0.75)'; g.beginPath(); g.ellipse(-rr * 1.2, rr * 0.05, rr * 0.28, rr * 0.4, 0.2, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(50,30,12,0.6)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-rr * 1.3, 0); g.quadraticCurveTo(0, -rr * 0.45, rr * 1.4, -rr * 0.1); for (let i = 0; i < 4; i++) { const x = -rr * 0.8 + i * rr * 0.55; g.moveTo(x, -rr * 0.3); g.lineTo(x + rr * 0.3, -rr * 0.75); } g.stroke();
      g.strokeStyle = nuit ? 'rgba(170,180,210,0.25)' : 'rgba(240,232,214,0.35)'; g.lineWidth = 0.5; g.beginPath(); for (let i = 0; i < 26; i++) { const a = h2(i, 3) * TAU, b = h2(i, 4) * TAU; g.moveTo(Math.cos(a) * rr * 1.4, Math.sin(a) * rr * 0.8); g.lineTo(Math.cos(b) * rr * 1.6, Math.sin(b) * rr * 1.0); } g.stroke(); g.restore();
      for (const d of this.debris) { const p = P(d[0], d[1], d[2]); g.fillStyle = d[3] < 0.5 ? 'rgba(60,44,30,0.85)' : 'rgba(110,90,60,0.8)'; g.beginPath(); g.ellipse(p.x, p.y, (0.8 + d[3] * 2) * p.s, 0.7 * p.s, d[4], 0, TAU); g.fill(); }
    }
    dessiner(ctx) {
      const cam = this.cam, nuit = this.reg.nuit;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (!this.cachesValides()) this.construireCouches();
      this.poser(ctx, 'fond');
      // poussière qui danse dans le rai de lumière
      const S = ARN.preparerSprites(), o = {};
      if (!nuit) { ctx.globalCompositeOperation = 'lighter';
        for (const d of this.poussiere) { const x = d[0] + Math.sin(this.t * 0.2 + d[3]) * 12, y = (d[1] + this.t * 2 * d[4]) % 220, z = d[2]; cam.proj(x, y, z, o); if (!o.ok) continue;
          const inBeam = Math.exp(-(((x + y * 0.9 - 40) / 120) ** 2)); if (inBeam < 0.05) continue; const r = (0.4 + d[4]) * o.s * 1.5; ctx.globalAlpha = 0.5 * inBeam; ctx.drawImage(S.halo, o.x - r, o.y - r, 2 * r, 2 * r); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      // fourmis au sol (ombre) avant les fils
      for (const f of this.fourmis) if (f.etat === 'marche') { cam.proj(f.x, 0.5, f.z, o); const d = cam.proj(f.x + Math.cos(f.ang), 0.5, f.z + Math.sin(f.ang), {}); insecte(ctx, f.type, o.x, o.y, o.s, Math.atan2(d.y - o.y, d.x - o.x), this.t, { marche: 1 }); }
      this.gouttes.vider();
      this.dessinerFils(ctx);
      // fils plus épais près de la retraite (soie renforcée, souvent poussiéreuse), qui accrochent la lumière de la lucarne
      if (!this.filsEpais) this.filsEpais = this.fils.filter(f => f.role !== 'ressort' && V.dist(V.lerp(f.A, f.B, 0.5), this.retraite) < 38);
      ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter'; ctx.beginPath();
      for (const f of this.filsEpais) { const a = cam.proj(...f.A, {}), b = cam.proj(...f.B, {}); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      ctx.strokeStyle = nuit ? 'rgba(150,170,220,0.22)' : 'rgba(255,214,150,0.3)'; ctx.lineWidth = this.corpsFil ? 1.3 : 1.1; ctx.stroke();
      if (this.corpsFil) { ctx.strokeStyle = nuit ? 'rgba(140,165,225,0.05)' : 'rgba(255,205,135,0.05)'; ctx.lineWidth = 5; ctx.stroke(); }   // la poussière prise dans la soie diffuse un halo
      ctx.globalCompositeOperation = 'source-over';
      // jets de soie gluante
      if (this.jets.length && this.proie) { // soie gluante lancée des filières vers la proie, avec ses perles de glu
        const A = this.araignee, f = this.proie, src = V.madd(A.pos, A.f, -A.m.abdo[0] - 0.5), a = cam.proj(...src, {});
        ctx.strokeStyle = 'rgba(255,240,200,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath();
        for (const j of this.jets) { const b = cam.proj(f.x + j.off[0], f.y + j.off[1], f.z + j.off[2], {}); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
        ctx.stroke(); }
      this.gouttes.tracer(ctx, nuit, false);
      for (const f of this.fourmis) if (f.etat !== 'marche') { cam.proj(f.x, f.y, f.z, o); insecte(ctx, f.type, o.x, o.y, o.s, PI / 2 + Math.sin(this.t * 9) * (f.etat === 'collee' ? 0.4 : 0.05), this.t, { marche: f.etat === 'collee' ? 1 : 0.1, emmaillote: f.emmaillote, long: f.type === 'fourmi' ? 7 : 8, larg: f.type === 'fourmi' ? 3 : 4.5 }); }
      if (this.masquee()) this.lueur(ctx, this.araignee.pos); else { this.araignee.sombre = nuit ? 0.4 : 0; this.araignee.dessiner(ctx, cam, this.lum, { amb: nuit ? 0.7 : 1.1 }); }
    }
  }
  // perles de glu ambrées sur les fils à ressort (les autres fils, secs, restent nus à l'intérieur)
  Theridion.prototype.preparerRosee = function () { this.rosNappe = new Float32Array(0); this.tailleRosee = 0.05; for (const f of this.fils) if (f.role !== 'ressort') f.gt = null; };

  // ══ Argyronète (Argyroneta aquatica) ═══════════════════════════
  // La seule araignée qui vit sous l'eau. Entre les tiges d'une mare, elle tisse une nappe de soie sous laquelle
  // elle accumule de l'air rapporté de la surface, bulle après bulle, entre ses pattes arrière et son abdomen
  // velu : une cloche de plongée, qui sert aussi de branchie (l'oxygène de l'eau y diffuse). Des fils d'amarrage
  // la tiennent aux plantes et l'avertissent quand une proie (aselle, larve) les touche.
  class Argyronete extends NAPPES.Nappe {
    constructor(opts) {
      super(opts, { rosee: 0, vent: 0.1 });
      this.nom = 'Argyronète, l’araignée d’eau'; this.latin = 'Argyroneta aquatica'; this.cle = 'argyronete';
      this.actions = [{ id: 'insecte', nom: 'Aselle' }, { id: 'larve', nom: 'Larve' }, { id: 'effleurer', nom: 'Effleurer' }];
      this.modes = ['insecte', 'larve', 'effleurer']; this.filGain = 1.7;
      this.mem = { hauteur: () => 0, vitesse: () => 0, energie: 0 };
      this.lumiere(); this.batir();
      this.gestes = new Gestes(this.cam, { lmin: -0.6, lmax: 0.6, tmin: -0.25, tmax: 0.45, dmin: 50, dmax: 420 }, (x, y) => this.toucher(x, y));
      this.araignee = new Araignee('argyronete'); this.araignee.haut = 1.5;
      this.araignee.sol = (x, y, z) => this.surCloche([x, y, z]);
      this.vol = 0.6; this.pos = V.madd(this.Bc, [0, 1, 0], 0); this.etat = 'cloche'; this.te = 0; this.bulle = 0; this.proies = []; this.prochaine = 6; this.cycle = 2;
      this.majAraignee(0); this.araignee.placer();
    }
    lumiere() { this.lum = this.reg.nuit ? Lumiere.creer([0.1, 0.95, 0.3], true) : Lumiere.creer([0.25, 0.92, 0.3], false); }
    cadrer() {
      const portrait = this.h > this.w, v = portrait ? { lacet: 0.15, tangage: 0.02, dist: 170 } : { lacet: 0.2, tangage: 0.02, dist: 330 };
      if (!this._cadre) { this.cam.orbite([6, 80, 62], v.lacet, v.tangage, v.dist, portrait ? 48 : 40); this.gestes.viser(v.lacet, v.tangage, v.dist); this._cadre = true; }
      else this.cam.orbite(this.cam.cible, this.cam.lacet, this.cam.tangage, this.cam.dist, portrait ? 48 : 40);
    }
    dedans() { return false; }
    rb() { return 4 + 8 * Math.sqrt(this.vol); } // taille de la cloche (mm), croît avec l'air apporté
    // dôme d'air aplati et irrégulier : rayon horizontal selon l'angle, hauteur ; Bc = centre du ménisque (interface plate)
    domeR(th) { const g = 1 + 0.05 * (this.gonfle || 0) * Math.sin(this.t * 30); return this.rb() * 1.25 * g * (1 + 0.09 * Math.sin(2 * th + 1) + 0.07 * bruit2(Math.cos(th) * 1.5 + 3, Math.sin(th) * 1.5) + 0.04 * Math.sin(5 * th + 2)); }
    domeH() { return this.rb() * 0.82 * (1 + 0.04 * (this.gonfle || 0) * Math.sin(this.t * 30 + 1)); }
    domeP(th, ph, k) { const R = this.domeR(th) * (k || 1), H = this.domeH() * (k || 1), c = Math.cos(ph); return [this.Bc[0] + Math.cos(th) * R * c, this.Bc[1] + H * Math.sin(ph), this.Bc[2] + Math.sin(th) * R * c]; }
    batir() {
      const R = this.R; this.surf = 165; this.fondY = -30; this.Bc = [6, 52, 64];
      // tiges de myriophylle : verticales souples, verticilles de feuilles fines
      this.tiges = []; for (let i = 0; i < 9; i++) { const x = -110 + i * 28 + (R() - 0.5) * 16, z = 40 + R() * 110, H = this.surf - 8 - this.fondY - R() * 40; const P = [[x, this.fondY, z], [x + (R() - 0.5) * 30, this.fondY + H * 0.33, z + (R() - 0.5) * 20], [x + (R() - 0.5) * 40, this.fondY + H * 0.66, z + (R() - 0.5) * 20], [x + (R() - 0.5) * 40, this.fondY + H, z + (R() - 0.5) * 20]]; this.tiges.push({ P, ph: R() * TAU }); }
      // amarrage : fils de la cloche vers les tiges voisines (en haut, sur les côtés, en bas)
      const pts = []; for (const t of this.tiges) for (let k = 2; k <= 18; k++) pts.push(bez(t.P, k / 20).c);
      for (let i = 0; i < 22; i++) {
        const a = R() * TAU, b = R() * 0.9 - 0.2, d = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
        let best = null, bd = 1e9; for (const p of pts) { const q = V.sub(p, this.Bc), l = V.len(q), al = V.dot(q, d) / l; const sc = l * (2 - al); if (l > 20 && l < 110 && sc < bd) { bd = sc; best = p; } }
        if (best) { const f = this.ajouterFil(V.madd(this.Bc, d, 10), best, false, 0.004, 'amarre'); f.dir = d; }
      }
      this.preparerRosee(0, 0.05, false); for (const f of this.fils) f.gt = null;
      this.particules = []; for (let i = 0; i < 140; i++) this.particules.push([(R() - 0.5) * 400, this.fondY + R() * (this.surf - this.fondY), -40 + R() * 300, R() * TAU, 0.2 + R() * 0.6]);
      this.feuilles = []; for (const t of this.tiges) for (let k = 1; k < 26; k++) { const s = k / 26; for (let j = 0; j < 5; j++) this.feuilles.push({ t, s, a: j / 5 * TAU + k * 0.7, l: 7 + R() * 6 }); }
    }
    // pied posé sur la paroi intérieure de la cloche (quand elle y est)
    surCloche(p) { // pattes posées sur la soie, à l'intérieur du dôme
      if (this.etat !== 'cloche' && this.etat !== 'repas') return p;
      const d = V.sub(p, this.Bc), th = Math.atan2(d[2], d[0]), R = this.domeR(th), H = this.domeH(), h = Math.hypot(d[0], d[2]) / R, v = Math.max(0, d[1]) / H, l = Math.hypot(h, v) || 1;
      return this.domeP(th, Math.atan2(v / l, h / l), 0.93);
    }
    // l'amarre se tend depuis le bord de la cloche, qui grossit
    pointFil(f, t, out) { if (f.dir) { const th = Math.atan2(f.dir[2], f.dir[0]); f.A = this.domeP(th, Math.max(0, Math.asin(clamp(f.dir[1], -1, 1))), 1); } return NAPPES.Nappe.prototype.pointFil.call(this, f, t, out); }
    majAraignee(dt, vit) {
      const A = this.araignee; A.pos = this.pos.slice();
      const nage = this.etat !== 'cloche' && this.etat !== 'repas';
      const tgt = this.cibleP || V.add(this.pos, [0, -1, 0.3]), d = V.sub(tgt, this.pos);
      if (nage) { const f = V.norm(V.len(d) > 0.01 ? d : [1, 0, 0]); A.repere(f, Math.abs(f[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1]); }
      else A.repere([0.9, -0.15, 0.4], [0, -1, 0]); // dans la cloche : suspendue sous le plafond de soie, dos vers le bas
      A.argent = this.reg.nuit ? 0.5 : (nage ? 0.95 : 0.35);
      for (const p of A.pattes) {
        p.libre = nage;
        if (nage) { // pattes qui rament (les paires III et IV, poilues, poussent l'eau)
          const H = A.hanche(p), ph = this.t * 9 + p.pr * 1.3 + (p.cote > 0 ? PI : 0), sw = p.pr >= 2 ? Math.sin(ph) * 0.5 : Math.sin(ph) * 0.15;
          const a = p.ang + sw * p.cote, R = p.L * 0.78;
          p.pied = [H[0] + (A.f[0] * Math.cos(a) + A.r[0] * Math.sin(a)) * R - A.u[0] * 2, H[1] + (A.f[1] * Math.cos(a) + A.r[1] * Math.sin(a)) * R - A.u[1] * 2, H[2] + (A.f[2] * Math.cos(a) + A.r[2] * Math.sin(a)) * R - A.u[2] * 2];
        }
      }
      if (dt) A.pas(dt, vit || 0); else A.ik();
    }
    toucher(sx, sy) {
      const d = this.cam.rayon(sx, sy), p = this.cam.p, t = (this.Bc[2] - p[2]) / (d[2] || 1e-6), q = V.madd(p, d, t);
      if (this.mode === 'effleurer') { let best = null, bd = 1e9; for (const f of this.fils) { const m = V.lerp(f.A, f.B, 0.5), dd = V.dist(m, q); if (dd < bd) { bd = dd; best = f; } } if (best && bd < 40) { best.sec = 1; this.alerte(null, best); } return; }
      this.lacher(q, this.mode === 'larve' ? 'larve' : 'aselle');
    }
    lacher(q, type) {
      if (this.proies.length > 1) return; const R = this.R;
      if (type === 'larve') { this.proies.push({ type: 'larve', p: [q[0], this.surf - 6, q[2]], etat: 'nage', t: 0, v: [(R() - 0.5) * 6, 0, 0] }); return; }
      // l'aselle marche le long d'une tige proche
      let best = null, bd = 1e9; for (const t of this.tiges) { const c = bez(t.P, 0.4).c, d = Math.hypot(c[0] - q[0], c[2] - q[2]); if (d < bd) { bd = d; best = t; } }
      this.proies.push({ type: 'aselle', tige: best, s: clamp((q[1] - this.fondY) / (this.surf - this.fondY), 0.1, 0.9), sens: q[1] > this.Bc[1] ? -1 : 1, etat: 'marche', t: 0, p: [0, 0, 0] });
    }
    alerte(pr, fil) { if (this.etat === 'cloche') { this.etat = 'sortie'; this.te = 0; this.proie = pr; this.filAlerte = fil; } }
    pas(dt) {
      dt = Math.min(dt, 0.05); this.t += dt; const R = this.R; this.gestes.pas(dt);
      if (this.auto) { this.prochaine -= dt; if (this.prochaine <= 0 && !this.proies.length && this.etat === 'cloche') { this.prochaine = 14 + R() * 10; const t = this.tiges[R() * this.tiges.length | 0]; this.lacher(bez(t.P, 0.35).c, R() < 0.7 ? 'aselle' : 'larve'); } }
      for (const p of this.proies) {
        p.t += dt; if ((p.etat === 'marche' || p.etat === 'nage') && p.t > 45) p.mort = true;
        if (p.etat === 'marche') { p.s = clamp(p.s + p.sens * dt * 0.025, 0.05, 0.95); if (p.s <= 0.05 || p.s >= 0.95) p.sens *= -1; p.p = bez(p.tige.P, p.s).c; }
        else if (p.etat === 'nage') { p.p = V.madd(p.p, p.v, dt); p.p[1] = this.surf - 6 + Math.sin(p.t * 2) * 2 - Math.max(0, Math.sin(p.t * 0.3)) * 40; p.p[0] += Math.sin(p.t * 9) * 0.3; }
        // une proie qui frôle un fil d'amarrage le fait vibrer : l'argyronète le sent depuis sa cloche
        if (p.etat === 'marche' || p.etat === 'nage') for (const f of this.fils) { const a = this.pointFil(f, 0, [0, 0, 0]), q = procheSeg(p.p, a, f.B); if (V.dist(q, p.p) < 3) { f.sec = 1; this.alerte(p, f); break; } }
      }
      this.proies = this.proies.filter(p => !p.mort);
      this.comportement(dt);
      for (const f of this.fils) f.sec *= Math.exp(-dt * 3);
    }
    comportement(dt) {
      this.te += dt; let vit = 0; const aller = (q, v) => { const d = V.sub(q, this.pos), l = V.len(d); this.cibleP = q; if (l < 0.6) return l; const k = Math.min(l, v * dt); this.pos = V.madd(this.pos, d, k / l); vit = v; return l; };
      const coeur = V.madd(this.Bc, [0, 1, 0], this.domeH() * 0.62), surface = [this.Bc[0] + 26, this.surf - 2, this.Bc[2] - 14];
      switch (this.etat) {
        case 'cloche': {
          this.txt = this.vol < 0.98 ? 'Dans sa cloche d’air, elle se repose' : 'Cloche pleine : une branchie qui respire pour elle';
          aller(coeur, 15); this.cycle -= dt;
          if (this.vol < 0.98 && this.cycle <= 0) { this.etat = 'monte'; this.te = 0; }
          break;
        }
        case 'monte': this.txt = 'Elle monte chercher de l’air à la surface'; if (aller(surface, 45) < 1) { this.etat = 'surface'; this.te = 0; } break;
        case 'surface': this.txt = 'L’abdomen et les pattes arrière percent la surface : une bulle reste piégée dans les poils'; this.bulle = Math.min(1, this.te / 0.8); if (this.te > 1.3) { this.etat = 'plonge'; this.te = 0; } break;
        case 'plonge': this.txt = 'Elle redescend, sa bulle d’argent entre les pattes'; if (aller(V.madd(this.Bc, [0, -1, 0], 4), 40) < 1) { this.etat = 'libere'; this.te = 0; } break;
        case 'libere': {
          this.txt = 'Elle lâche la bulle sous la nappe : la cloche gonfle'; this.bulle = Math.max(0, 1 - this.te / 0.6);
          if (this.te > 0.6) { this.vol = Math.min(1, this.vol + 0.09); this.gonfle = 1; this.etat = 'cloche'; this.cycle = 1.2 + this.R() * 1.5; this.signaler('bulle', { volume: this.vol }); }
          break;
        }
        case 'sortie': {
          const p = this.proie; this.txt = 'Un fil d’amarrage a vibré : elle sort chasser';
          if (!p) { if (this.te > 1.2) { this.etat = 'rentre'; } aller(V.madd(this.Bc, this.filAlerte.dir || [1, 0, 0], this.rb() + 12), 50); break; }
          if (aller(p.p, 80) < 3) { this.etat = 'rentre'; p.etat = 'prise'; this.signaler('morsure', { type: p.type }); }
          break;
        }
        case 'rentre': { this.txt = this.proie ? 'Elle rapporte sa proie dans la cloche' : 'Rien : elle rentre'; const p = this.proie; if (p) p.p = V.madd(this.pos, this.araignee.f, this.araignee.m.ceph[0] + 3);
          if (aller(coeur, 45) < 1.2) { this.etat = p ? 'repas' : 'cloche'; this.te = 0; } break; }
        case 'repas': { this.txt = 'Repas au sec, dans la cloche'; const p = this.proie; aller(coeur, 10); p.p = V.madd(this.pos, this.araignee.f, this.araignee.m.ceph[0] + 3); if (this.te > 10) { p.mort = true; this.proie = null; this.etat = 'cloche'; this.cycle = 2; } break; }
      }
      if (this.gonfle) this.gonfle = Math.max(0, this.gonfle - dt * 1.5);
      this.majAraignee(dt, vit);
    }
    construireCouches() {
      const cam = this.cam, w = this.w, h = this.h, nuit = this.reg.nuit;
      let g = this.couche('fond');
      const fo = ARN.focus('argyronete', 0.5, 0.5), photo = ARN.fondImage(g, this.fond, w, h, fo[0], fo[1]); this.photo = photo;
      if (!photo) {
        const gr = g.createLinearGradient(0, 0, 0, h);
        if (nuit) { gr.addColorStop(0, '#0e1c2a'); gr.addColorStop(1, '#03070a'); } else { gr.addColorStop(0, '#6fa09a'); gr.addColorStop(0.45, '#2f5e58'); gr.addColorStop(1, '#0b201c'); }
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        const R = alea(29); for (let i = 0; i < 40; i++) { const x = R() * w, y = h * (0.3 + R() * 0.7), r = 20 + R() * 60; const gg = g.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, nuit ? 'rgba(40,70,90,0.12)' : 'rgba(120,170,110,0.12)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gg; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
      }
      if (nuit) { g.fillStyle = 'rgba(2,6,16,0.55)'; g.fillRect(0, 0, w, h); }
      // fond vaseux
      const o = {}, P = (x, y, z) => cam.proj(x, y, z, {});
      const v0 = P(-400, this.fondY, -60), v1 = P(400, this.fondY, -60), v2 = P(400, this.fondY, 500), v3 = P(-400, this.fondY, 500);
      if (!photo && v0.ok && v1.ok) { g.beginPath(); g.moveTo(v0.x, v0.y); g.lineTo(v1.x, v1.y); g.lineTo(v2.x, v2.y); g.lineTo(v3.x, v3.y); g.closePath(); const gv = g.createLinearGradient(0, v2.y, 0, v0.y); gv.addColorStop(0, nuit ? 'rgba(6,10,10,0.5)' : 'rgba(40,50,30,0.55)'); gv.addColorStop(1, nuit ? 'rgba(4,6,6,0.9)' : 'rgba(30,34,20,0.9)'); g.fillStyle = gv; g.fill(); }
      // tiges lointaines floues
      const fl = ARN.coucheFloue(w, h, this.dpr, 0.2), R = alea(7); fl.g.lineCap = 'round';
      if (!photo) for (let i = 0; i < 22; i++) { const x = (R() - 0.5) * 900, z = 250 + R() * 500; const a = P(x, this.fondY, z), b = P(x + (R() - 0.5) * 80, this.surf, z); if (!a.ok || !b.ok) continue; fl.g.strokeStyle = nuit ? 'rgba(20,40,50,0.6)' : 'rgba(40,80,50,0.55)'; fl.g.lineWidth = 3 * a.s + 2; fl.g.beginPath(); fl.g.moveTo(a.x, a.y); fl.g.quadraticCurveTo((a.x + b.x) / 2 + 20, (a.y + b.y) / 2, b.x, b.y); fl.g.stroke(); }
      g.drawImage(fl.c, 0, 0, w, h);
    }
    dessinerSurface(ctx) {
      // dessous de la surface : miroir argenté (réflexion totale) ondulant, avec la fenêtre de Snell plus claire
      const cam = this.cam, nuit = this.reg.nuit, o = {};
      ctx.beginPath(); let first = true;
      for (let x = -500; x <= 500; x += 10) { const y = this.surf + Math.sin(x * 0.05 + this.t * 1.3) * 0.8; cam.proj(x, y, 260, o); if (!o.ok) continue; first ? ctx.moveTo(o.x, o.y) : ctx.lineTo(o.x, o.y); first = false; }
      for (let x = 500; x >= -500; x -= 10) { const y = this.surf + Math.sin(x * 0.05 + this.t * 1.3) * 0.8; cam.proj(x, y, -30, o); if (!o.ok) continue; ctx.lineTo(o.x, o.y); }
      ctx.closePath(); const a = cam.proj(0, this.surf, -30, {}), b = cam.proj(0, this.surf, 260, {}); ctx.globalAlpha = this.photo ? 0.5 : 1;
      const gr = ctx.createLinearGradient(0, Math.min(a.y, b.y) - 30, 0, Math.max(a.y, b.y));
      gr.addColorStop(0, nuit ? 'rgba(120,150,190,0.25)' : 'rgba(230,245,240,0.55)'); gr.addColorStop(1, nuit ? 'rgba(60,90,120,0.15)' : 'rgba(170,210,200,0.3)');
      ctx.fillStyle = gr; ctx.fill(); ctx.globalAlpha = 1;
      // rides lumineuses (caustiques) sous la surface
      ctx.strokeStyle = nuit ? 'rgba(170,200,240,0.18)' : 'rgba(255,255,240,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath();
      for (let k = 0; k < 9; k++) { const z = -20 + k * 32; first = true; for (let x = -400; x <= 400; x += 12) { const y = this.surf - 0.5 + Math.sin(x * 0.07 + k * 1.7 + this.t * 1.1) * 1.2; cam.proj(x, y, z, o); if (!o.ok) continue; first ? ctx.moveTo(o.x, o.y) : ctx.lineTo(o.x, o.y); first = false; } }
      ctx.stroke();
      // rais de lumière qui descendent dans l'eau
      if (!nuit && !this.photo) { ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 7; k++) { const x = -160 + k * 55 + Math.sin(this.t * 0.3 + k) * 12, top = cam.proj(x, this.surf, 120, {}), bot = cam.proj(x + 50, this.fondY, 140, {}); if (!top.ok || !bot.ok) continue;
          const wdt = (10 + (k % 3) * 8) * top.s, gg = ctx.createLinearGradient(top.x, top.y, bot.x, bot.y); gg.addColorStop(0, 'rgba(220,255,230,' + (0.14 + 0.08 * Math.sin(this.t * 0.7 + k)) + ')'); gg.addColorStop(1, 'rgba(220,255,230,0)');
          ctx.fillStyle = gg; for (const k2 of [1, 0.6, 0.3]) { ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.moveTo(top.x - wdt * k2, top.y); ctx.lineTo(top.x + wdt * k2, top.y); ctx.lineTo(bot.x + wdt * 2 * k2, bot.y); ctx.lineTo(bot.x - wdt * 2 * k2, bot.y); ctx.closePath(); ctx.fill(); } ctx.globalAlpha = 1; }
        ctx.globalCompositeOperation = 'source-over'; }
    }
    dessinerTiges(ctx, devant) {
      const cam = this.cam, nuit = this.reg.nuit, o = {}, q = {};
      ctx.lineCap = 'round';
      for (const t of this.tiges) {
        const dz = bez(t.P, 0.5).c[2]; if ((dz < this.Bc[2]) !== devant) continue;
        const sw = Math.sin(this.t * 0.6 + t.ph) * 3;
        ctx.strokeStyle = nuit ? 'rgba(30,50,50,0.95)' : 'rgba(70,110,60,0.95)'; ctx.beginPath();
        for (let k = 0; k <= 24; k++) { const s = k / 24, c = bez(t.P, s).c; cam.proj(c[0] + sw * s * s, c[1], c[2], o); k ? ctx.lineTo(o.x, o.y) : ctx.moveTo(o.x, o.y); ctx.lineWidth = Math.max(0.8, 1.3 * o.s); }
        ctx.stroke();
      }
      ctx.strokeStyle = nuit ? 'rgba(30,60,60,0.75)' : 'rgba(90,140,70,0.8)'; ctx.beginPath();
      for (const f of this.feuilles) { const t = f.t, dz = bez(t.P, 0.5).c[2]; if ((dz < this.Bc[2]) !== devant) continue; const sw = Math.sin(this.t * 0.6 + t.ph) * 3 * f.s * f.s, c = bez(t.P, f.s).c;
        cam.proj(c[0] + sw, c[1], c[2], o); cam.proj(c[0] + sw + Math.cos(f.a) * f.l, c[1] + 2 + Math.sin(this.t + f.a) * 0.5, c[2] + Math.sin(f.a) * f.l, q); ctx.moveTo(o.x, o.y); ctx.lineTo(q.x, q.y); ctx.lineWidth = Math.max(0.5, 0.4 * o.s); }
      ctx.stroke();
    }
    dessinerCloche(ctx, partie) {
      // la cloche : un dôme d'air aplati, irrégulier, sous une nappe de soie accrochée aux tiges. Vu de l'eau, l'air
      // renvoie la lumière comme un miroir (réflexion totale) : argent, reflets du fond et de la surface, ménisque doux.
      if (partie === 'fond') return;
      const cam = this.cam, nuit = this.reg.nuit, o = {}, N = 40, TH = [];
      for (let i = 0; i < N; i++) TH.push(i / N * TAU);
      // silhouette : union de tranches horizontales du dôme (garde le contour irrégulier)
      const chemin = (k) => { ctx.beginPath(); for (const ph of [0, 0.35, 0.7, 1.05, 1.35]) { TH.forEach((th, i) => { cam.proj(...this.domeP(th, ph, k), o); i ? ctx.lineTo(o.x, o.y) : ctx.moveTo(o.x, o.y); }); ctx.closePath(); } };
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const th of TH) for (const ph of [0, 0.7, 1.5]) { cam.proj(...this.domeP(th, ph), o); x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); y0 = Math.min(y0, o.y); y1 = Math.max(y1, o.y); }
      const cx = (x0 + x1) / 2, hh = Math.max(4, y1 - y0), ww = Math.max(4, x1 - x0);
      ctx.save(); chemin(1); ctx.clip('nonzero');
      // miroir : haut acier (reflet du fond sombre), bande claire (reflet de la surface lumineuse), bas plus clair près du ménisque
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      if (nuit) { g.addColorStop(0, 'rgba(70,90,120,0.78)'); g.addColorStop(0.35, 'rgba(150,170,205,0.8)'); g.addColorStop(0.62, 'rgba(40,55,80,0.78)'); g.addColorStop(1, 'rgba(170,190,225,0.82)'); }
      else { g.addColorStop(0, 'rgba(120,150,146,0.62)'); g.addColorStop(0.3, 'rgba(214,230,226,0.7)'); g.addColorStop(0.45, 'rgba(238,246,242,0.78)'); g.addColorStop(0.66, 'rgba(84,112,104,0.55)'); g.addColorStop(0.9, 'rgba(200,222,216,0.7)'); g.addColorStop(1, 'rgba(236,246,242,0.8)'); }
      ctx.fillStyle = g; ctx.fillRect(x0 - 2, y0 - 2, ww + 4, hh + 4);
      // reflets déformés des tiges et des rais : traînées verticales qui suivent la courbure
      ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = nuit ? 'rgba(30,40,60,0.35)' : 'rgba(60,90,70,0.28)';
      for (let k = 0; k < 5; k++) { const u = h2(k, 41), xx = x0 + u * ww, w2 = ww * (0.03 + 0.04 * h2(k, 42)); ctx.beginPath(); ctx.ellipse(xx, y0 + hh * 0.55, w2, hh * 0.35, (u - 0.5) * 0.6, 0, TAU); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
      // bord sombre et doux (Fresnel) : le dôme fondu dans l'eau, sans contour dessiné
      const rg = ctx.createRadialGradient(cx, y1, Math.min(ww, hh) * 0.2, cx, y1 - hh * 0.2, Math.max(ww, hh) * 0.75);
      rg.addColorStop(0, 'rgba(255,255,255,0)'); rg.addColorStop(0.8, 'rgba(255,255,255,0)'); rg.addColorStop(1, nuit ? 'rgba(10,20,40,0.35)' : 'rgba(20,50,45,0.3)');
      ctx.fillStyle = rg; ctx.fillRect(x0 - 2, y0 - 2, ww + 4, hh + 4);
      // point de soleil et filet clair sur l'épaule tournée vers la lumière
      const hx = cx - ww * 0.22, hy = y0 + hh * 0.28, hl = ctx.createRadialGradient(hx, hy, 0, hx, hy, ww * 0.18);
      hl.addColorStop(0, nuit ? 'rgba(230,240,255,0.8)' : 'rgba(255,255,255,0.95)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = hl; ctx.fillRect(x0, y0, ww, hh);
      ctx.restore();
      // ménisque : l'interface air-eau, plate, lumineuse et douce sur le devant
      ctx.save(); ctx.beginPath(); TH.forEach((th, i) => { cam.proj(...this.domeP(th, 0, 0.98), o); i ? ctx.lineTo(o.x, o.y) : ctx.moveTo(o.x, o.y); }); ctx.closePath();
      const mg = ctx.createLinearGradient(x0, 0, x1, 0); mg.addColorStop(0, 'rgba(255,255,255,0)'); mg.addColorStop(0.3, nuit ? 'rgba(200,215,245,0.3)' : 'rgba(250,255,252,0.38)'); mg.addColorStop(0.7, nuit ? 'rgba(200,215,245,0.25)' : 'rgba(250,255,252,0.3)'); mg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = mg; ctx.fill(); ctx.restore();
      // nappe de soie tissée sur le dôme : fils qui le parcourent, se croisent, et débordent au bord
      ctx.strokeStyle = nuit ? 'rgba(200,215,255,0.28)' : 'rgba(255,255,248,0.34)'; ctx.lineWidth = 0.5; ctx.beginPath();
      for (let i = 0; i < 90; i++) {
        const a = h2(i, 7) * TAU, b = a + PI * (0.4 + 0.8 * h2(i, 8)), top = 0.5 + 0.9 * h2(i, 9);
        for (let k = 0; k <= 8; k++) { const t = k / 8, th = lerp(a, b, t), ph = Math.sin(t * PI) * top + 0.03; cam.proj(...this.domeP(th, ph, 1.01), o); k ? ctx.lineTo(o.x, o.y) : ctx.moveTo(o.x, o.y); }
      }
      for (let i = 0; i < 40; i++) { const th = h2(i, 11) * TAU, l = 1.08 + 0.25 * h2(i, 12); cam.proj(...this.domeP(th, 0.05, 1), o); ctx.moveTo(o.x, o.y); cam.proj(...this.domeP(th + 0.1, -0.15, l), o); ctx.lineTo(o.x, o.y); }
      ctx.stroke();
    }
    dessiner(ctx) {
      const cam = this.cam, nuit = this.reg.nuit, A = this.araignee, o = {};
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (!this.cachesValides()) this.construireCouches();
      this.poser(ctx, 'fond');
      this.dessinerSurface(ctx);
      this.dessinerTiges(ctx, false);
      // particules en suspension
      ctx.fillStyle = nuit ? 'rgba(150,180,210,0.3)' : 'rgba(230,240,210,0.45)';
      for (const p of this.particules) { const x = p[0] + Math.sin(this.t * 0.2 + p[3]) * 8, y = p[1] + Math.sin(this.t * 0.13 + p[3] * 2) * 5; cam.proj(x, y, p[2], o); if (!o.ok) continue; const r = Math.max(0.4, p[4] * o.s * 0.5); ctx.fillRect(o.x - r, o.y - r, 2 * r, 2 * r); }
      this.gouttes.vider(); this.dessinerFils(ctx);
      const dansCloche = this.etat === 'cloche' || this.etat === 'repas';
      this.dessinerCloche(ctx, 'fond');
      const tracerAraignee = () => {
        if (this.masquee()) { this.lueur(ctx, A.pos); return; }
        A.sombre = nuit ? 0.35 : 0; A.dessiner(ctx, cam, this.lum, { amb: nuit ? 0.7 : 1.05 });
        // bulle d'air portée entre les pattes arrière
        if (this.bulle > 0.02 || this.etat === 'libere') { const q0 = V.madd(V.madd(A.pos, A.f, -A.m.abdo[0] - 1), A.u, -1), k = this.etat === 'libere' ? Math.min(1, this.te / 0.6) : 0;
          const q = V.lerp(q0, V.madd(this.Bc, [0, 1, 0], this.domeH() * 0.3), k * k), b = cam.proj(...q, {}), r = 2.4 * (this.etat === 'libere' ? 1 - k * 0.5 : this.bulle) * b.s;
          // bulle : petit miroir d'argent (haut sombre, bande claire, bas lumineux), sans contour
          const g = ctx.createLinearGradient(b.x, b.y - r, b.x, b.y + r); g.addColorStop(0, 'rgba(120,150,150,0.85)'); g.addColorStop(0.4, 'rgba(240,248,246,0.95)'); g.addColorStop(0.65, 'rgba(90,120,115,0.8)'); g.addColorStop(1, 'rgba(240,250,248,0.9)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.fill(); }
      };
      for (const p of this.proies) { cam.proj(...p.p, o); insecte(ctx, p.type === 'larve' ? 'larve' : 'aselle', o.x, o.y, o.s, p.type === 'larve' ? PI / 2 : -PI / 2, this.t, { marche: p.etat === 'marche' ? 1 : 0 }); }
      tracerAraignee();
      this.dessinerCloche(ctx, 'devant');
      this.dessinerTiges(ctx, true);
      if (nuit) { ctx.fillStyle = 'rgba(4,10,30,0.15)'; ctx.fillRect(0, 0, this.w, this.h); }
    }
  }

  for (const C of [Atype, Theridion, Argyronete]) ARN.SceneN.proteger(C);
  return { Atype, Theridion, Argyronete };
})();
