/* La Lutherie impossible — lu-processeur.js : le cœur du son.
 *
 *  LU_MOTEUR(taux) fabrique un moteur complet, SANS variable extérieure : le même texte tourne dans l'AudioWorklet, dans le repli
 *  (ScriptProcessor) et dans Node (essais-son.mjs). Ce qui est mesuré hors ligne est donc exactement ce qu'on entend.
 *
 *  Pas d'oscillateur nu : des cordes en guide d'onde (deux polarisations, archet à frottement, doigt et chevalet posés sur la corde),
 *  des corps en modes propres frappés ou frottés, une voix à impulsions glottiques et formants, un cuivre à lèvres battantes.
 *  moteur.commande({c, id, t, …})   moteur.rendre(G, D, n, image0)   moteur.photo() → état à dessiner
 */
(function (g) {
  'use strict';
  function LU_MOTEUR(SR) {
    'use strict';
    const PI = Math.PI, DPI = 2 * PI, BLOC = 128;
    const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
    const fini = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
    const melange = (a, b, t) => a + (b - a) * t;
    const kLisse = (n, tau) => 1 - Math.exp(-n / (tau * SR));
    let graine = 20241224;
    const alea = () => { graine = (Math.imul(graine, 1664525) + 1013904223) | 0; return graine * 4.656612873077393e-10; };   // -1..1
    const alea01 = () => alea() * 0.5 + 0.5;
    const rayon = (t60) => Math.exp(-6.907755 / (Math.max(0.002, t60) * SR));
    const BRUIT = new Float32Array(65536); for (let i = 0; i < 65536; i++) BRUIT[i] = alea();
    const zero = new Float64Array(BLOC), exc = new Float64Array(BLOC), tmp = new Float64Array(BLOC);
    const busBois = new Float64Array(BLOC), busSymp = new Float64Array(BLOC), busSympAvant = new Float64Array(BLOC);
    const modeles = {};

    /* ——————————————————————————————— voix : ce que toutes partagent ——————————————————————————————— */
    class Voix {
      constructor(id) {
        this.id = id; this.actif = false; this.gain = 1; this.pan = 0; this.piece = 1; this.niveau = 0; this.stereo = false; this.bois = 0;
        this.gG = 0; this.gD = 0; this.gP = 0; this.fondu = 1; this.cede = false; this.priorite = 1; this.volume = 1; this.neuf = true; this.depuis = 0; this.epais = 0;
      }
      commun(r) {
        if (r.gain != null) this.gain = borne(fini(r.gain, 1), 0, 2);
        if (r.pan != null) this.pan = borne(fini(r.pan, 0), -1, 1);
        if (r.piece != null) this.piece = borne(fini(r.piece, 1), 0, 2);
      }
      attaque() {} regler() {} lacher() {} raz() {} tenue() { return false; } photo() { return null; }
    }

    /* ——————————————————————————————— CORDE ———————————————————————————————
       Une seule boucle à retard par polarisation (onde de vitesse). L'aller est lu à d1, le retour à d2 : tout ce qui touche la corde
       (doigt, archet, chevalet, vent) est une force ajoutée aux deux ondes en ce point, donc toujours passif et juste. */
    const TIMBRES = {
      //        T60 à 220 Hz, pente ; T60 à 4 kHz ; raideur ; caisse ; ongle d'office
      boyau: { t: 5.0, p: 0.45, h: 0.60, a: 0.00, bois: 1.0, dur: 0.25 },
      soie: { t: 3.6, p: 0.40, h: 0.36, a: 0.00, bois: 1.1, dur: 0.12 },
      nylon: { t: 5.6, p: 0.50, h: 0.75, a: 0.02, bois: 1.0, dur: 0.30 },
      metal: { t: 9.5, p: 0.42, h: 2.00, a: 0.10, bois: 0.7, dur: 0.45 },
      grave: { t: 7.5, p: 0.35, h: 0.85, a: 0.16, bois: 1.2, dur: 0.30 },
    };
    class Corde extends Voix {
      constructor(id) {
        super(id); this.volume = 1.0; this.f = 220; this.fL = 220; this.T = TIMBRES.boyau; this.duree = 0; this.brillance = 1; this.bois = 1; this.sympathie = 1;
        this.P = [0, 1].map(() => ({ b: new Float32Array(1024), w: 0, lp: 0, x1: 0, y1: 0, x2: 0, y2: 0, d: 0 }));
        this.etouffe = 0; this.etL = 0; this.lache = 0;
        this.archet = 0; this.arL = 0; this.pression = 0.5; this.prL = 0.5; this.posA = 0.12; this.posAL = 0.12; this.colle = false;
        this.vent = 0; this.veL = 0; this.vr = 0; this.vi = 0; this.vn = 0; this.rafale = 1; this.rang = 1;
        this.tPos = 0.5; this.tF = 0; this.tL = 0; this.cPos = 0.5; this.cL = 0; this.cF = 0; this.cPosL = 0.5; this.tPosL = 0.5;
        this.pinces = []; this.acc = 0; this.gT = this.gS = this.gN = this.gB = 0; this.gA = -1; this.sens = 0; this.env2 = 0; this.env = 0; this.hb = this.hc = 0; this.veilleSymp = false; this.recale = true; this.bruitA = 0; 
      }
      taille() {   // la boucle tient dans le plus petit tampon possible (mémoire proche du calcul) ; il ne fait que grandir
        const besoin = SR / Math.min(this.f, this.fL) + 16; let L = this.P[0].b.length; if (besoin > L) { while (L < besoin) L *= 2; for (const p of this.P) { const n = new Float32Array(L), a = p.b, k = a.length; for (let i = 0; i < k; i++) n[k - 1 - i] = a[(p.w - i) & (k - 1)]; p.b = n; p.w = k - 1; } } return L - 1;
      }
      raz() { for (const p of this.P) { p.b.fill(0); p.lp = p.x1 = p.y1 = p.x2 = p.y2 = 0; } this.pinces.length = 0; this.env = 0; this.vr = this.vi = 0; this.colle = false; this.sens = 0; this.acc = 0; this.gT = this.gS = this.gN = 0; this.gA = -1; this.arL = 0; this.veL = 0; this.hb = this.hc = 0; this.recale = true; this.lache = 0; this.etL = this.etouffe; }
      regler(r) {
        this.commun(r);
        if (r.timbre && TIMBRES[r.timbre]) { this.T = TIMBRES[r.timbre]; this.bois = this.T.bois; }
        if (r.f != null) this.f = borne(fini(r.f, 220), 28, 3600);
        if (r.duree != null) this.duree = borne(fini(r.duree, 0), 0, 30);
        if (r.brillance != null) this.brillance = borne(fini(r.brillance, 1), 0.2, 3);
        if (r.etouffe != null) this.etouffe = borne(fini(r.etouffe, 0), 0, 1);
        if (r.pression != null) this.pression = borne(fini(r.pression, 0.5), 0, 1);
        if (r.position != null) this.posA = borne(fini(r.position, 0.12), 0.004, 0.996);
        if (r.sympathie != null) this.sympathie = borne(fini(r.sympathie, 1), 0, 1);
        if (r.archet != null) { this.archet = borne(fini(r.archet, 0), -1, 1); if (this.archet) { this.lache = 0; } }
        if (r.vent != null) { this.vent = borne(fini(r.vent, 0), 0, 1); if (this.vent) this.lache = 0; }
        if (r.touche !== undefined) { if (r.touche) { const p = borne(fini(r.touche.position, 0.5), 0.01, 0.99); if (this.tL < 0.001) this.tPosL = p; this.tPos = p; this.tF = borne(fini(r.touche.force, 0.4), 0, 1); } else this.tF = 0; }
        if (r.chevalet !== undefined) { if (r.chevalet != null && r.chevalet !== false) { const p = borne(fini(r.chevalet, 0.5), 0.02, 0.98); if (this.cL < 0.001) this.cPosL = p; this.cPos = p; this.cF = 1; } else this.cF = 0; }
      }
      attaque(a) {
        if (a.f != null) { this.f = borne(fini(a.f, 220), 28, 3600); if (this.env < 1e-3) this.recale = true; }
        this.lache = 0; const F = borne(fini(a.force, 0.6), 0.01, 1), ongle = borne(fini(a.ongle, this.T.dur), 0, 1), dur = borne(ongle * 0.75 + F * 0.35, 0, 1);
        const pos = borne(fini(a.position, 0.28), 0.015, 0.985), vibre = this.env > 0.02;
        if (this.pinces.length > 3) this.pinces.shift();
        // le doigt se pose (il étouffe un instant ce qui vibrait), tire, puis lâche : c'est le lâcher qui sonne
        this.pinces.push({ pos, amp: 1.15 * Math.pow(F, 1.35) * borne(Math.pow(this.f / 220, 0.28), 0.75, 1.9), k: 1 - Math.exp(-1 / (SR * melange(0.00034, 0.00003, Math.pow(dur, 0.7)) * Math.min(1, Math.pow(220 / this.f, 0.6)))), n: 0, h: new Float64Array(BLOC), b: new Float64Array(BLOC), bb: 0, g: (alea01() * 65000) | 0, pose: vibre ? Math.round(SR * 0.0045) : 0, e1: 0, e2: 0, bruit: (0.05 + 0.16 * ongle) * F, fin: Math.round(SR * 0.16) });
      }
      lacher(d) { this.archet = 0; this.vent = 0; this.lache = Math.max(0.03, fini(d, 0.6)); }
      tenue() { return this.archet !== 0 || this.vent > 0 || this.pinces.length > 0 || Math.abs(this.arL) > 1e-3 || this.veL > 1e-3; }
      bloc(o, o2, n) {
        const T = this.T, kf = this.recale ? 1 : kLisse(n, 0.012), k20 = kLisse(n, 0.02), k6 = kLisse(n, 0.006);
        const f0 = this.fL; this.fL += (this.f - this.fL) * kf; if (Math.abs(this.fL - this.f) < 1e-4 * this.f) this.fL = this.f;
        this.etL += (this.etouffe - this.etL) * k6; this.arL += (this.archet - this.arL) * kLisse(n, Math.max(0.018, 2.6 / this.fL)); if (!this.archet && Math.abs(this.arL) < 2e-3) this.arL = 0;
        this.prL += (this.pression - this.prL) * k20; this.posAL += (this.posA - this.posAL) * k20; this.veL += (this.vent - this.veL) * kLisse(n, 0.12); if (!this.vent && this.veL < 2e-3) this.veL = 0;
        const t0 = this.tL, c0 = this.cL; this.tL += (this.tF - this.tL) * kLisse(n, 0.003); if (!this.tF && this.tL < 1e-3) this.tL = 0;
        this.cL += (this.cF - this.cL) * kLisse(n, 0.004); if (!this.cF && this.cL < 1e-3) this.cL = 0; if (this.cF && this.cL > 0.999) this.cL = 1;
        this.tPosL += (this.tPos - this.tPosL) * k20; this.cPosL += (this.cPos - this.cPosL) * kLisse(n, 0.01);
        const f = this.fL;
        // pertes : durée à la fondamentale et à 4 kHz → un gain et un pôle
        const reg = Math.pow(220 / f, T.p); let t60 = this.duree || T.t * borne(reg, 0.12, 2.2), tH = T.h * this.brillance * Math.pow(220 / f, 0.22);
        if (this.etL > 0.001) { const e = this.etL; t60 = Math.exp(melange(Math.log(t60), Math.log(0.12), e)); tH = Math.exp(melange(Math.log(tH), Math.log(0.03), e)); }
        if (this.lache) { t60 = Math.min(t60, this.lache); tH = Math.min(tH, this.lache * 0.5); }
        if (this.pinces.length && this.pinces[0].pose > this.pinces[0].n) { t60 = Math.min(t60, 0.05); tH = Math.min(tH, 0.02); }
        const ar = Math.abs(this.arL); if (!ar) this.sens = 0; if (ar > 0) { t60 = Math.min(t60, 1.6); tH = Math.min(tH, 0.30); }
        tH = Math.min(tH, t60 * 0.8);
        const wh = DPI * Math.min(4000, SR * 0.2) / SR;
        const pose = this.pinces.length > 0 || this.tL > 0 || this.cL > 0 || t0 > 0 || c0 > 0;
        o.fill(0, 0, n); let crete = 0;
        const glisse = 1 + (ar > 0 ? 0.0004 : 0.0028) * Math.min(1, this.env * this.env * 1.5);          // tension : un son fort monte d'un souffle
        const symp = this.sympathie > 0 && !this.lache && this.etL < 0.2;
        for (const P of this.pinces) {   // force du doigt : montée brève au lâcher, retour très lent ; un peu de peau ou d'ongle
          const H = P.h, Bb = P.b; let e1 = P.e1, e2 = P.e2, bb = P.bb; const k = P.k, a = P.fin * 0.35;
          for (let i = 0; i < n; i++) { const m = P.n + i - P.pose; if (m < 0 || m > P.fin) { H[i] = 0; Bb[i] = 0; continue; } const c = m < a ? P.amp : P.amp * (0.5 + 0.5 * Math.cos(PI * (m - a) / (P.fin - a))); e1 += (c - e1) * k; e2 += (e1 - e2) * k; bb = m < 420 ? bb + (BRUIT[(P.g + m) & 65535] * P.bruit * Math.exp(-m / 70) - bb) * 0.45 : 0; Bb[i] = bb; H[i] = e2 + bb * 0.5; }
          P.e1 = e1; P.e2 = e2; P.bb = bb;
        }
        const M = this.taille();
        // l'archet appuyé fait baisser la note (vrai sur un violon) : l'oreille du musicien corrige, ici aussi, en comptant les décrochements
        if (ar > 0) { if (!this.sens || f >= 1450) this.acc = 13 * borne((f - 600) / 1100, 0, 1) * borne(1.25 * this.prL - 0.15, 0, 1); this.gT += n; this.gS += n / f; } else { this.acc *= Math.exp(-n / (0.06 * SR)); this.gT = 0; this.gS = 0; this.gN = 0; this.gA = -1; }
        const acc = Math.pow(2, this.acc / 1200);
        for (let q = 0; q < 2; q++) {
          if (q && (ar > 0 || this.veL > 0) && !this.pinces.length && this.env2 < 2e-4) { this.P[1].d = 0; continue; }     // l'archet ne pousse que dans son plan
          const p = this.P[q], gq = q ? 1.55 : 1, det = q ? 1.00035 : 0.99985;
          const ap = -T.a * borne(1.2 - f / 1500, 0, 1);
          if (p.kf !== f || p.kt !== t60 || p.kh !== tH) {   // coefficients refaits seulement quand la note ou l'amortissement bouge
            p.kf = f; p.kt = t60; p.kh = tH; const g0 = Math.pow(10, -3 / (f * t60 * gq)), gh = Math.pow(10, -3 / (f * tH * (q ? 1.1 : 1)));
            const r = borne((gh / g0) * (gh / g0), 1e-6, 0.999999), B = (1 - r * Math.cos(wh)) / (1 - r); let pp = B - Math.sqrt(Math.max(0, B * B - 1)); if (!(pp < 0.97)) pp = 0.97; if (!(pp > 0)) pp = 0;
            const w0 = DPI * f / SR, cw = Math.cos(w0), sw = Math.sin(w0), mod = (1 - pp) / Math.sqrt(1 + pp * pp - 2 * pp * cw); p.pp = pp; p.gB = Math.min(0.99998, g0 / mod) * (1 - pp);
            p.Dt = Math.atan2(pp * sw, 1 - pp * cw) / w0 + (ap ? 2 * (-(Math.atan2(-sw, ap + cw) - Math.atan2(-ap * sw, 1 + ap * cw)) / w0) : 0);
          }
          const pp = p.pp, gB = p.gB, Dt = p.Dt;
          const Tp = SR / (f * det * glisse * (q ? 1 : acc)); let dF = Tp - Dt; if (dF < 4) dF = 4; if (dF > M - 8) dF = M - 8;
          let d = p.d && !this.recale ? p.d : dF; const dd = (dF - d) / n; p.d = dF;
          let w = p.w; const b = p.b; let lp = p.lp, x1 = p.x1, y1 = p.y1, x2 = p.x2, y2 = p.y2;
          const cs = symp ? (1 - gB / (1 - pp)) * 0.10 * this.sympathie + (q ? 0 : 2e-6) : 0, gs = q ? 0.55 : 1;
          const base = 1e-18;
          const joue = pose || (!q && (ar > 0 || this.veL > 0)), seul = joue && this.pinces.length === 1 && !ar && !this.veL && !this.tL && !this.cL && !t0 && !c0;
          if (!joue || seul) {
            // corde libre, ou juste pincée : le chemin court (le retard glisse par paliers de seize échantillons)
            let i1 = 0, f1 = 0, i2 = 0, f2 = 0, H = zero, B_ = zero; const Q = seul ? this.pinces[0] : null;
            if (Q) { const l1 = Math.max(1.02, (borne(Q.pos, (Dt + 2.1) / Tp, 1 - 1.2 / Tp) * Tp - Dt) * 0.5), l2 = d - l1; i1 = Math.floor(l1); f1 = l1 - i1; i2 = Math.floor(l2); f2 = l2 - i2; H = Q.h; B_ = Q.b; }
            const kq = q ? 0.21 : 0.5, kb = q ? 0 : 0.7;
            for (let i = 0; i < n;) {
              const fin = Math.abs(dd) < 1e-9 ? n : Math.min(n, i + 16); d += dd * (fin - i);
              const di = Math.floor(d) - 1, a = d - di, c0_ = -(a - 1) * (a - 2) * (a - 3) / 6, c1_ = a * (a - 2) * (a - 3) / 2, c2_ = -a * (a - 1) * (a - 3) / 2, c3_ = a * (a - 1) * (a - 2) / 6;
              for (; i < fin; i++) {
                w = (w + 1) & M; const j = w - di;
                const y = c0_ * b[j & M] + c1_ * b[(j - 1) & M] + c2_ * b[(j - 2) & M] + c3_ * b[(j - 3) & M];
                lp = pp * lp + gB * y + base; let z = lp;
                if (ap !== 0) { const u = ap * (z - y1) + x1; x1 = z; y1 = u; z = ap * (u - y2) + x2; x2 = u; y2 = z; }
                b[w] = z + cs * busSympAvant[i];
                if (seul) { const e = H[i] * kq; b[(w - i1) & M] += e * (1 - f1); b[(w - i1 - 1) & M] += e * f1; b[(w - i2) & M] -= e * (1 - f2); b[(w - i2 - 1) & M] -= e * f2; o[i] += gs * y + B_[i] * kb; }
                else o[i] += gs * y;
              }
            }
          } else {
            const Tb = Tp, posde = (x) => { const l = Math.max(1.02, (x * Tb - Dt) * 0.5); return l; };
            const clampPos = (x) => borne(x, (Dt + 2.1) / Tb, 1 - 1.2 / Tb);
            // archet : sa place est ramenée près du bout le plus proche (0,06 à 0,2 du segment) ; au milieu, une corde ne tient pas la note
            let ax = this.posAL, segA = 0, segB = 1; if (this.cL > 0.5) { if (ax < this.cPosL) segB = this.cPosL; else segA = this.cPosL; }
            let beta = 0.12; { const lg = segB - segA, u = borne((ax - segA) / lg, 0, 1), m = 0.075 + 0.20 * Math.min(u, 1 - u); beta = m; ax = segA + lg * (u < 0.5 ? m : 1 - m); }
            const segT = Tb * (segB - segA);
            const taps = (x) => { const e = clampPos(x), l1 = posde(e), l2 = d - l1; return [Math.floor(l1), l1 - Math.floor(l1), Math.floor(l2), l2 - Math.floor(l2)]; };
            const [ai, af, bi, bf] = taps(ax), aS = 0.5 * ((1 - af) * (1 - af) + af * af + (1 - bf) * (1 - bf) + bf * bf);
            const [ti, tf, ui, uf] = taps(this.tPosL), tS = 0.5 * ((1 - tf) * (1 - tf) + tf * tf + (1 - uf) * (1 - uf) + uf * uf);
            const [ci, cf, ei, ef] = taps(this.cPosL), lag = (x) => [-x * (x - 1) * (x - 2) / 6, (x + 1) * (x - 1) * (x - 2) / 2, -(x + 1) * x * (x - 2) / 2, (x + 1) * x * (x - 1) / 6], [k0, k1, k2, k3] = lag(cf), [m0, m1, m2, m3] = lag(ef), cS = 0.5 * (k0 * k0 + k1 * k1 + k2 * k2 + k3 * k3 + m0 * m0 + m1 * m1 + m2 * m2 + m3 * m3);
            // archet : tout est proportionnel à la vitesse, donc même stabilité du pianissimo au forte ; la pression, elle, change le timbre
            const vb = this.arL * 0.105, va = Math.abs(vb), N = va * (7.0 + 4.6 * this.prL) * borne(0.125 / beta, 0.72, 1.4) * borne(Math.pow(segT / 110, 0.12), 0.7, 1.5), v0 = va * 0.22, mS = 0.8, mD = 0.26, bruitArc = 0.05 + 0.05 * (1 - this.prL);
            const arch = va > 0 && !q;
            // attaque : on dépose sur la corde l'onde de Helmholtz de la vitesse naissante ; l'archet accroche tout de suite au lieu de chercher
            if (arch) { const sens = vb > 0 ? 1 : -1; if (this.sens !== sens) { this.sens = sens; this.colle = false; const J = vb / ((d - (Math.floor(bi) - ai) + Dt) / Tb), N = Math.round(d + Dt); for (let k = 0; k < N; k++) b[(w - k) & M] += J * (k / N - 0.5); } }
            let colle = this.colle, bA = this.bruitA;
            // vent : tourbillons accrochés à un partiel ; plus il souffle, plus le partiel est haut
            const vent = this.veL > 0 && !q; let vr = this.vr, vi = this.vi, vn = this.vn; const vm = 0.35; let vCible = 0, vR = 0, vC = 1, vS = 0, vG = 0, vBr = 0;
            let vi_ = 1, vf_ = 0, xi = 2, xf = 0;
            if (vent) {
              this.rafale += (0.8 + 0.5 * alea01() - this.rafale) * kLisse(n, 0.35); const inten = this.veL * this.rafale, fs = f / (segB - segA), rg = 1 + 7.5 * Math.pow(inten, 1.25);
              if (Math.abs(rg - this.rang) > 0.68) { this.rang = Math.max(1, Math.round(rg)); if (this.rang === 7) this.rang = rg < 7 ? 6 : 8; }   // le septième est faux dans toutes nos gammes
                                // un partiel accroché ne lâche qu'à regret
              while (this.rang > 1 && fs * this.rang > 5200) this.rang--; const nr = this.rang, fv = fs * nr, u = (Math.round(0.36 * nr - 0.5) + 0.5) / nr; [vi_, vf_, xi, xf] = taps(segA + (segB - segA) * u);   // le vent pousse au ventre de ce partiel
              vR = Math.exp(-PI * fs * 0.22 / SR); vC = Math.cos(DPI * fv / SR); vS = Math.sin(DPI * fv / SR); vCible = 0.04 + 0.28 * inten; vG = 0.036 * (1 - Math.min(1.6, this.env / vCible) * 0.98) * borne(300 / fs, 0.8, 2.4); if (vG < 0) vG = 0; vBr = 0.006 * inten;
            }
            const tm0 = t0 * (0.12 + 0.38 * t0), tm1 = this.tL * (0.12 + 0.38 * this.tL), dtm = (tm1 - tm0) / n, dcm = (this.cL - c0) / n; let tm = tm0, cm = c0;
            const tOn = tm0 > 0 || tm1 > 0, cOn = c0 > 0 || this.cL > 0, np = this.pinces.length, pins = this.pinces; let bn = this.bn | 0;
            const pt = []; for (let k = 0; k < np; k++) pt.push(taps(pins[k].pos));
            // archet seul (le cas courant) : même calcul que la boucle générale, sans ses détours
            const court = arch && !np && !vent && !tOn && !cOn; let i0 = 0;
            if (court) {
              const gB1 = p.gB, af1 = 1 - af, bf1 = 1 - bf, s2 = aS, is2 = 1 / s2, Fs = mS, dm = (mS - mD) * v0, gros = va * 0.10, seuil = 0.6 * Tb; const gT0 = this.gT - n; let gA = this.gA, gB = this.gB, gN = this.gN;
              while (i0 < n) {
                const fin = Math.abs(dd) < 1e-9 ? n : Math.min(n, i0 + 16); d += dd * (fin - i0); const di = Math.floor(d) - 1, a = d - di, l0 = -(a - 1) * (a - 2) * (a - 3) / 6, l1 = a * (a - 2) * (a - 3) / 2, l2 = -a * (a - 1) * (a - 3) / 2, l3 = a * (a - 1) * (a - 2) / 6;
                for (; i0 < fin; i0++) {
                  w = (w + 1) & M; const j = w - di, y = l0 * b[j & M] + l1 * b[(j - 1) & M] + l2 * b[(j - 2) & M] + l3 * b[(j - 3) & M]; lp = pp * lp + gB1 * y + base; let z = lp;
                  if (ap !== 0) { const u = ap * (z - y1) + x1; x1 = z; y1 = u; z = ap * (u - y2) + x2; x2 = u; y2 = z; }
                  b[w] = z + cs * busSympAvant[i0]; const p0 = (w - ai) & M, p1 = (w - ai - 1) & M, q0 = (w - bi) & M, q1 = (w - bi - 1) & M, u0 = b[p0], u1 = b[p1], u2 = b[q0], u3 = b[q1], vh = af1 * u0 + af * u1 - bf1 * u2 - bf * u3;
                  bn = (bn + 1) & 65535; bA += (BRUIT[bn] - bA) * 0.35; const NN = N * (1 + bruitArc * bA); let e = (vb - vh) * is2;
                  if (!colle || (e < 0 ? -e : e) > NN * Fs) {
                    const xr = vh - vb, aa = xr < 0 ? -xr : xr, A = aa - s2 * NN * mD, disc = (v0 + A) * (v0 + A) - 4 * s2 * NN * dm, gl = disc > 0 ? 0.5 * (A - v0 + Math.sqrt(disc)) : 0;
                    if (gl > 0) { if (colle) { const x = gT0 + i0; if (gA < 0) gA = gB = x; else { const dt = x - gB; if (dt > seuil) { gB = x; gN++; if (dt > 1.4 * Tb) gN = -9999; } } } colle = false; const fr = NN * (mD + dm / (v0 + gl)); e = xr < 0 ? fr : -fr; } else colle = true;
                  }
                  b[p0] = u0 + e * af1; b[p1] = u1 + e * af; b[q0] = u2 - e * bf1; b[q1] = u3 - e * bf; o[i0] += gs * (y + bA * gros * (colle ? 0.35 : 1));
                }
              }
              this.gA = gA; this.gB = gB; this.gN = gN;
            }
            for (let i = i0; i < n; i++) {
              d += dd; w = (w + 1) & M;
              const di = Math.floor(d) - 1, a = d - di, j = w - di, am1 = a - 1, am2 = a - 2, am3 = a - 3;
              const y = -am1 * am2 * am3 / 6 * b[j & M] + a * am2 * am3 / 2 * b[(j - 1) & M] - a * am1 * am3 / 2 * b[(j - 2) & M] + a * am1 * am2 / 6 * b[(j - 3) & M];
              lp = pp * lp + gB * y + base; let z = lp;
              if (ap) { let u = ap * (z - y1) + x1; x1 = z; y1 = u; z = ap * (u - y2) + x2; x2 = u; y2 = z; }
              b[w] = z + cs * busSympAvant[i]; let s = y;
              for (let k = 0; k < np; k++) {
                const P = pins[k], e1 = P.h[i] * (q ? 0.21 : 0.5); if (!q) s += P.b[i] * 0.7; const q4 = pt[k], i1 = q4[0], f1 = q4[1], i2 = q4[2], f2 = q4[3];
                b[(w - i1) & M] += e1 * (1 - f1); b[(w - i1 - 1) & M] += e1 * f1; b[(w - i2) & M] -= e1 * (1 - f2); b[(w - i2 - 1) & M] -= e1 * f2;
              }
              if (vent) {
                const v = (1 - vf_) * b[(w - vi_) & M] + vf_ * b[(w - vi_ - 1) & M] - (1 - xf) * b[(w - xi) & M] - xf * b[(w - xi - 1) & M];
                const nr = vR * (vC * vr - vS * vi) + (1 - vR) * v, ni = vR * (vS * vr + vC * vi); vr = nr; vi = ni; bn = (bn + 1) & 65535; vn += (BRUIT[bn] - vn) * 0.2;
                const e = vG * vr * 2 + vBr * vn * (vm + vG * 12);
                b[(w - vi_) & M] += e * (1 - vf_); b[(w - vi_ - 1) & M] += e * vf_; b[(w - xi) & M] -= e * (1 - xf); b[(w - xi - 1) & M] -= e * xf;
              }
              if (arch) {
                const vh = (1 - af) * b[(w - ai) & M] + af * b[(w - ai - 1) & M] - (1 - bf) * b[(w - bi) & M] - bf * b[(w - bi - 1) & M];
                bn = (bn + 1) & 65535; bA += (BRUIT[bn] - bA) * 0.35; const NN = N * (1 + bruitArc * bA), s2 = aS, eC = (vb - vh) / s2; let e = eC;
                if (!colle || (eC < 0 ? -eC : eC) > NN * mS) {   // glisse : frottement hyperbolique, résolu exactement
                  const xr = vh - vb, aa = xr < 0 ? -xr : xr, A = aa - s2 * NN * mD, disc = (v0 + A) * (v0 + A) - 4 * s2 * NN * (mS - mD) * v0, gl = disc > 0 ? 0.5 * (A - v0 + Math.sqrt(disc)) : 0;
                  if (gl > 0) { if (colle) { const x = this.gT - n + i; if (this.gA < 0) this.gA = this.gB = x; else { const dt = x - this.gB; if (dt > 0.6 * Tb) { this.gB = x; this.gN++; if (dt > 1.4 * Tb) this.gN = -9999; } } } colle = false; const fr = NN * (mD + (mS - mD) * v0 / (v0 + gl)); e = xr < 0 ? fr : -fr; } else colle = true;
                }
                b[(w - ai) & M] += e * (1 - af); b[(w - ai - 1) & M] += e * af; b[(w - bi) & M] -= e * (1 - bf); b[(w - bi - 1) & M] -= e * bf;
                s += bA * va * 0.10 * (colle ? 0.35 : 1);
              }
              if (tOn) {
                tm += dtm; const v = (1 - tf) * b[(w - ti) & M] + tf * b[(w - ti - 1) & M] - (1 - uf) * b[(w - ui) & M] - uf * b[(w - ui - 1) & M], e = -v * tm / tS;
                b[(w - ti) & M] += e * (1 - tf); b[(w - ti - 1) & M] += e * tf; b[(w - ui) & M] -= e * (1 - uf); b[(w - ui - 1) & M] -= e * uf;
              }
              if (cOn) {
                cm += dcm; const p0 = (w - ci + 1) & M, p1 = (w - ci) & M, p2 = (w - ci - 1) & M, p3 = (w - ci - 2) & M, q0 = (w - ei + 1) & M, q1 = (w - ei) & M, q2 = (w - ei - 1) & M, q3 = (w - ei - 2) & M;
                const v = k0 * b[p0] + k1 * b[p1] + k2 * b[p2] + k3 * b[p3] - m0 * b[q0] - m1 * b[q1] - m2 * b[q2] - m3 * b[q3], e = -v * cm / cS;
                b[p0] += e * k0; b[p1] += e * k1; b[p2] += e * k2; b[p3] += e * k3; b[q0] -= e * m0; b[q1] -= e * m1; b[q2] -= e * m2; b[q3] -= e * m3; s += e * 0.6;
              }
              o[i] += gs * s;
            }
            if (!q) { this.colle = colle; this.bruitA = bA;
              if (arch && this.gT > Math.max(0.09 * SR, 14 * Tb)) { if (this.gN > 3 && f < 1450) { const e = 1200 * Math.log2((this.gB - this.gA) / this.gN / SR / (this.gS / this.gT)); if (e > -45 && e < 45) this.acc = borne(this.acc + (f < 160 ? 0.35 : 0.6) * borne(e, -12, 12), -8, 22); } this.gT = this.gS = this.gN = 0; this.gA = -1; } this.vr = vr; this.vi = vi; this.vn = vn; this.bn = bn; }
          }
          if (q) { let e = 0; for (let k = 0; k < 16; k++) { const v = b[(w - Math.floor(k * d / 16)) & M]; e = Math.max(e, v < 0 ? -v : v); } this.env2 = e; }
          p.w = w; p.lp = lp; p.x1 = x1; p.y1 = y1; p.x2 = x2; p.y2 = y2;
        }
        for (let k = this.pinces.length - 1; k >= 0; k--) { const P = this.pinces[k]; P.n += n; if (P.n > P.fin + P.pose) this.pinces.splice(k, 1); }
        this.recale = false; const kh = 1 - Math.exp(-DPI * f * 0.33 * (1 + 3 * this.tL) / SR); let hb = this.hb, hc = this.hc;
        for (let i = 0; i < n; i++) { hb += (o[i] - hb) * kh; let x = o[i] - hb; hc += (x - hc) * kh; x = (x - hc) * 1.5; o[i] = x; const a = x < 0 ? -x : x; if (a > crete) crete = a; } this.hb = hb; this.hc = hc;
        this.env = Math.max(crete, this.env * Math.exp(-n / (0.05 * SR)));
        return crete;
      }
      photo() {   // déplacement vrai de la corde en 32 points : somme cumulée des ondes de vitesse
        const p = this.P[0], b = p.b, M = b.length - 1, N = Math.min(M, Math.floor(p.d || SR / this.fL)), F = new Float32Array(32), L = N / 2, C = this.cum && this.cum.length > M ? this.cum : (this.cum = new Float64Array(M + 1)); let s = 0;
        for (let k = 0; k <= N; k++) { s += b[(p.w - k) & M]; C[k] = s; }
        const e = 6 / N, tot = C[N]; for (let i = 0; i < 32; i++) { const u = i / 31, d1 = Math.round(u * L), d2 = N - d1; F[i] = (C[d2] - C[d1] - tot * (1 - u)) * e; } return F;
      }
    }
    modeles.corde = Corde;

    /* ——————————————————————————————— VERRE FROTTÉ ———————————————————————————————
       Cinq modes de paroi ; le premier est une paire presque jumelle (d'où le battement qui tourne avec le doigt). Le doigt mouillé frotte :
       la courbe de frottement, proportionnelle à sa vitesse, fait naître et borner la vibration. */
    const RV = [1, 1, 2.32, 4.25, 6.63, 9.38], TV = [1, 1, 0.55, 0.30, 0.16, 0.09], CV = [1, 1, 0.10, 0.035, 0.012, 0.006], AV = [0.6, 0.6, 0.42, 0.34, 0.24, 0.15];
    class Verre extends Voix {
      constructor(id) {
        super(id); this.stereo = true; this.epais = 0.8; this.volume = 1; this.f = 660; this.fL = 660; this.taille = 0.5; this.eau = 0; this.eauL = 0; this.frotte = 0; this.frL = 0; this.pression = 0.5; this.angle = null; this.th = 0; this.thL = 0; this.lache = 0;
        this.re = new Float64Array(6); this.im = new Float64Array(6); this.coups = []; this.recale = true; this.lpF = 0; this.lpF2 = 0; this.hp = 0; this.bn = (alea01() * 60000) | 0; this.b1 = 0; this.b2 = 0; this.b3 = 0; this.env = 0; this.bat = 0;
      }
      raz() { this.re.fill(0); this.im.fill(0); this.coups.length = 0; this.frL = 0; this.lpF = this.lpF2 = this.hp = 0; this.recale = true; this.env = 0; this.lache = 0; }
      regler(r) {
        this.commun(r); if (r.f != null) this.f = borne(fini(r.f, 660), 60, 5000); if (r.taille != null) this.taille = borne(fini(r.taille, 0.5), 0, 1); if (r.eau != null) this.eau = borne(fini(r.eau, 0), 0, 1);
        if (r.frotte != null) { this.frotte = borne(fini(r.frotte, 0), 0, 1); if (this.frotte) this.lache = 0; } if (r.pression != null) this.pression = borne(fini(r.pression, 0.5), 0, 1);
        if (r.angle !== undefined) this.angle = r.angle == null ? null : fini(r.angle, 0);
      }
      attaque(a) { if (a.f != null) { this.f = borne(fini(a.f, 660), 60, 5000); if (this.env < 1e-3) this.recale = true; } this.lache = 0; const F = borne(fini(a.force, 0.5), 0.01, 1), du = Math.max(6, Math.round(SR * melange(0.0011, 0.00035, borne(fini(a.durete, 0.5) * 0.6 + F * 0.4, 0, 1)))); if (this.coups.length < 8) this.coups.push({ n: 0, du, a: 0.42 * Math.pow(F, 1.3) * 2 / du * 1.57, th: this.th + (a.angle != null ? a.angle : 0.4) }); }
      lacher(d) { this.frotte = 0; this.lache = Math.max(0.04, fini(d, 1.2)); }
      tenue() { return this.frotte > 0 || this.frL > 1e-3 || this.coups.length > 0; }
      bloc(oG, oD, n) {
        this.fL += (this.f - this.fL) * (this.recale ? 1 : kLisse(n, 0.03)); this.recale = false;
        this.eauL += (this.eau - this.eauL) * kLisse(n, 0.05); this.frL += (this.frotte - this.frL) * kLisse(n, this.frotte > this.frL ? 0.05 : this.lache ? Math.min(0.09, this.lache * 0.4) : 0.09); if (!this.frotte && this.frL < 1.5e-3) this.frL = 0;
        const f = this.fL, fr = this.frL, re = this.re, im = this.im;
        // le doigt tourne : suivi (angle donné) ou de lui-même à l'allure du frottement
        const v0t = this.thL; if (this.angle != null) { let d = (this.angle - this.th) % DPI; if (d > PI) d -= DPI; if (d < -PI) d += DPI; this.th += d * kLisse(n, 0.03); } else this.th += DPI * 0.55 * fr * n / SR; this.thL = this.th;
        const c2 = Math.cos(2 * this.th), s2 = Math.sin(2 * this.th), c20 = Math.cos(2 * v0t), s20 = Math.sin(2 * v0t);
        const T0 = (this.lache ? Math.min(this.lache, 9) : (2.6 + 2.2 * this.taille) * Math.pow(600 / f, 0.45) * (1 - 0.62 * this.eauL));
        const split = (0.35 + 0.5 * this.taille) * (0.6 + this.eauL);                 // Hz entre les deux jumeaux
        const amp = 0.36 * Math.pow(fr, 0.8), k = 1.0 + 1.1 * this.pression, vS = Math.max(amp * 0.32, 1e-6), eps = Math.max(amp * 0.07, 1e-6), md = 0.35, frotte = fr > 0;
        const tau = melange(0.050, 0.014, this.pression) * borne(Math.pow(600 / f, 0.25), 0.7, 1.4), gF = frotte ? 2 * (1 / tau + 6.9 / Math.max(T0, 1)) / (0.119 * k * SR) : 0;
        const nv = amp * 0.012; let crete = 0, bn = this.bn, lpF = this.lpF, lpF2 = this.lpF2, b1 = this.b1, b2 = this.b2, b3 = this.b3; const kl = 1 - Math.exp(-DPI * Math.min(5200, f * 4.2) / SR);
        const c = this.cc || (this.cc = new Float64Array(6)), s = this.ss || (this.ss = new Float64Array(6));
        let nm = 6; for (let m = 0; m < 6; m++) { const fm = f * RV[m] * (1 - (m > 1 ? 0.02 * m * this.eauL : 0)) + (m === 0 ? -split / 2 : m === 1 ? split / 2 : 0); if (fm > Math.min(15000, SR * 0.44)) { nm = m; break; } const r = rayon(T0 * TV[m] * Math.pow(1, m)), w = DPI * fm / SR; c[m] = r * Math.cos(w); s[m] = r * Math.sin(w); }
        const nc = this.coups.length; let r0 = re[0], i0 = im[0], r1 = re[1], i1 = im[1]; const harm = 0.62 * (0.55 + 0.9 * this.pression);
        exc.fill(0, 0, n); if (nc) for (let q = nc - 1; q >= 0; q--) { const C = this.coups[q]; for (let i = 0; i < n && C.n < C.du; i++, C.n++) { exc[i] += C.a * Math.pow(Math.sin(PI * C.n / C.du), 1.5); } if (C.n >= C.du) this.coups.splice(q, 1); }
        const F = tmp, dn = 1 / n, khv = 1 - Math.exp(-DPI * f * 0.8 / SR); let hpv = this.hp;
        for (let i = 0; i < n; i++) {
          const u_ = i * dn, ca = c20 + (c2 - c20) * u_, sa = s20 + (s2 - s20) * u_; let ff = 0, e = exc[i];
          if (frotte) {
            bn = (bn + 1) & 65535; const wn = BRUIT[bn]; b1 += (wn - b1) * 0.05; b2 += (wn - b2) * 0.28;
            const v = ca * r0 + sa * r1, u = amp - v + nv * b1 * 6, au = u < 0 ? -u : u, t = u / eps, ph = t / (1 + (t < 0 ? -t : t));
            ff = k * (md + (1 - md) * vS / (vS + au)) * ph * (1 + 0.10 * b1);
          }
          F[i] = ff * gF * amp; const inj = F[i] ;
          let a = c[0] * r0 - s[0] * i0 + ca * inj + e * 0.8, b = s[0] * r0 + c[0] * i0; r0 = a; i0 = b;
          a = c[1] * r1 - s[1] * i1 + sa * inj + e * 0.55; b = s[1] * r1 + c[1] * i1; r1 = a; i1 = b;
          // ce que rayonne le frottement lui-même : les harmoniques du glissé-collé, adoucis, et le chuchotement de la peau mouillée
          lpF += (ff - lpF) * kl; lpF2 += (lpF - lpF2) * kl; b3 += (lpF2 - b3) * 0.004; const dir = frotte ? (lpF2 - b3) * amp * harm + (b2 - b1) * nv * 0.55 : 0; const dirH = dir - hpv; hpv += dirH * khv;
          oG[i] = 0.78 * r0 + 0.42 * r1 + dirH; oD[i] = 0.42 * r0 + 0.78 * r1 + dirH;
        }
        re[0] = r0; im[0] = i0; re[1] = r1; im[1] = i1;
        for (let m = 2; m < nm; m++) { let a = re[m], b = im[m]; if (!nc && !frotte && a * a + b * b < 1e-12) { re[m] = im[m] = 0; continue; } const cm = c[m], sm = s[m], ge = AV[m], gf = CV[m] * 3, pg = m & 1 ? 0.9 : 0.6, pd = 1.5 - pg; for (let i = 0; i < n; i++) { const x = exc[i] * ge + F[i] * gf, t = cm * a - sm * b + x; b = sm * a + cm * b; a = t; oG[i] += a * pg; oD[i] += a * pd; } re[m] = a; im[m] = b; }
        for (let i = 0; i < n; i++) { const a = oG[i] < 0 ? -oG[i] : oG[i], b = oD[i] < 0 ? -oD[i] : oD[i]; if (a > crete) crete = a; if (b > crete) crete = b; }
        this.bn = bn; this.lpF = lpF; this.lpF2 = lpF2; this.hp = hpv; this.b1 = b1; this.b2 = b2; this.b3 = b3; this.env = Math.max(crete, this.env * 0.95); for (let m = nm; m < 6; m++) re[m] = im[m] = 0;
        const e0 = Math.sqrt(r0 * r0 + i0 * i0), e1 = Math.sqrt(r1 * r1 + i1 * i1); this.bat = e0 + e1 > 1e-6 ? (r0 * r1 + i0 * i1) / (e0 * e1 + 1e-12) * Math.min(1, 2 * Math.min(e0, e1) / (e0 + e1)) : 0;
        return crete;
      }
    }
    modeles.verre = Verre;
    /* ——————————————————————————————— CORPS FRAPPÉS : lames, cloches, tubes, porcelaine, coquillages, peigne, galets ———————————————————————————————
       Modes propres de chaque matière. Le choc est un contact qui dure (court = dur = brillant) : la force change le timbre, pas que le niveau.
       r : rapports ; t : durée de chaque mode (s) à la fréquence ref ; p : pente de cette durée ; a : amplitudes ; j : jumeaux (désaccord en centièmes) ; c : contact doux, dur (ms) */
    const MATIERES = {
      bois: { r: [1, 3.96, 9.2, 15.6], t: [1.15, 0.34, 0.13, 0.06], a: [1, 0.34, 0.16, 0.07], j: [0, 0, 0, 0], ref: 262, p: 0.75, c: [2.2, 0.35], b: 0.10, v: 0.66 },
      metal: { r: [1, 4.0, 10.1, 17.3], t: [6.5, 2.6, 0.9, 0.35], a: [1, 0.22, 0.10, 0.04], j: [1.6, 0, 0, 0], ref: 262, p: 0.55, c: [1.8, 0.25], b: 0.05, v: 0.62 },
      acier: { r: [1, 2.756, 5.404, 8.933, 13.34], t: [5.0, 2.8, 1.3, 0.6, 0.25], a: [1, 0.38, 0.24, 0.13, 0.05], j: [1.2, 1.8, 0, 0, 0], ref: 523, p: 0.6, c: [0.9, 0.12], b: 0.07, v: 0.55 },
      bronze: { r: [0.5, 1, 1.183, 1.506, 2, 2.514, 2.662, 3.011, 4.166, 5.433, 6.796], t: [9, 6.5, 4.2, 2.8, 4.0, 1.7, 1.5, 1.4, 0.9, 0.55, 0.35], a: [0.42, 0.62, 0.28, 0.17, 0.75, 0.16, 0.18, 0.30, 0.22, 0.14, 0.09], j: [2.4, 3.0, 4.2, 0, 1.8, 0, 0, 0, 0, 0, 0], ref: 392, p: 0.5, c: [1.6, 0.18], b: 0.05, v: 0.42 },
      argent: { r: [1, 3.0, 2.02, 5.35, 7.9, 10.8], t: [5.5, 2.6, 1.6, 1.0, 0.5, 0.25], a: [1, 0.42, 0.12, 0.17, 0.09, 0.05], j: [2.6, 1.8, 0, 0, 0, 0], ref: 784, p: 0.55, c: [0.9, 0.12], b: 0.05, v: 0.52 },
      cuivre: { r: [0.617, 1.21, 2, 2.988, 4.173, 5.556, 7.136], t: [3.2, 4.5, 5.0, 3.4, 2.2, 1.3, 0.7], a: [0.16, 0.30, 0.85, 0.62, 0.40, 0.22, 0.12], j: [0, 1.5, 1.6, 0, 0, 0, 0], ref: 330, p: 0.45, c: [2.0, 0.22], b: 0.07, v: 0.50 },
      porcelaine: { r: [1, 2.37, 3.62, 4.34, 6.18, 8.42], t: [1.7, 0.75, 0.50, 0.33, 0.2, 0.11], a: [1, 0.36, 0.24, 0.20, 0.13, 0.08], j: [5, 7, 0, 0, 0, 0], ref: 988, p: 0.55, c: [0.55, 0.10], b: 0.07, v: 0.50 },
      coquillage: { r: [1, 2.31, 3.4, 4.7, 1.334, 2.92, 4.1, 5.6, 1.501, 2.66, 3.83, 6.1], t: [0.34, 0.12, 0.07, 0.05, 0.28, 0.10, 0.07, 0.04, 0.30, 0.11, 0.06, 0.04], a: [1, 0.5, 0.42, 0.3, 0.8, 0.5, 0.4, 0.25, 0.7, 0.45, 0.4, 0.25], j: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], ref: 1200, p: 0.4, c: [0.35, 0.09], b: 0.16, v: 0.42, grains: 1 },
      peigne: { r: [1, 5.9, 16.2, 2.0], t: [2.6, 0.38, 0.10, 1.1], a: [1, 0.24, 0.09, 0.10], j: [0.8, 0, 0, 0], ref: 523, p: 0.6, c: [0.45, 0.14], b: 0.10, v: 0.52, etouffoir: 0.011 },
      pierre: { r: [1, 2.71, 5.15, 8.43, 3.6], t: [0.55, 0.26, 0.13, 0.06, 0.12], a: [1, 0.42, 0.28, 0.16, 0.2], j: [4, 0, 0, 0, 0], ref: 520, p: 0.55, c: [0.6, 0.12], b: 0.20, v: 0.60 },
    };
    const eB = [new Float64Array(BLOC), new Float64Array(BLOC), new Float64Array(BLOC)];
    class Corps extends Voix {
      constructor(id, mat) { super(id); this.stereo = true; this.epais = mat === 'bronze' || mat === 'cuivre' ? 0 : 1; this.matiere = mat || 'bois'; this.f = 440; this.coups = []; this.grains = []; this.lache = 0; this.etouffe = 0; this.duree = 1; this.np = 0; this.bois = 0; this.am = 0; this.bl = 0; this.env = 0; this.change = true; this.creer({}); }
      creer(r) { const m = r.matiere; if (m && MATIERES[m]) this.matiere = m; const X = this.X = MATIERES[this.matiere], n = X.r.length; let k = 0; for (let i = 0; i < n; i++) k += X.j[i] ? 2 : 1; this.k = k; for (const c of ['a1', 'a2', 'y1', 'y2', 'g', 'pg', 'pd', 'T', 'F']) this[c] = new Float64Array(k); this.gr = new Uint8Array(k); this.change = true; }
      raz() { this.y1.fill(0); this.y2.fill(0); this.coups.length = 0; this.grains.length = 0; this.am = 0; this.env = 0; this.lache = 0; }
      regler(r) { this.commun(r); if (r.matiere && r.matiere !== this.matiere && MATIERES[r.matiere]) this.creer(r); if (r.f != null) { const f = borne(fini(r.f, 440), 30, 8000); if (f !== this.f) { this.f = f; this.change = true; } } if (r.duree != null) { this.duree = borne(fini(r.duree, 1), 0.05, 4); this.change = true; } if (r.etouffe != null) { this.etouffe = borne(fini(r.etouffe, 0), 0, 1); this.change = true; } }
      attaque(a) {
        const X = this.X; if (a.f != null) { const f = borne(fini(a.f, this.f), 30, 8000); if (f !== this.f) { this.f = f; this.change = true; } } if (this.lache) { this.lache = 0; this.change = true; }
        const F = borne(fini(a.force, 0.6), 0.01, 1), D = borne(fini(a.durete, 0.5), 0, 1), ms = X.c[0] * Math.pow(X.c[1] / X.c[0], borne(D * 0.7 + F * 0.4 - 0.05, 0, 1)) * borne(Math.pow(X.ref / this.f, 0.35), 0.45, 1.6), du = Math.max(3, ms * 0.001 * SR);
        const po = a.position == null ? -1 : borne(fini(a.position, 0.5), 0, 1), am = Math.pow(F, 1.35), at = X.etouffoir && this.env > 0.015 ? Math.round(X.etouffoir * SR) : 0; if (at) this.am = at; if (this.coups.length > 9) this.coups.shift();
        if (X.grains) { const n = 3 + Math.round(F * 5 + alea01() * 2); let t = 0; for (let i = 0; i < n; i++) { this.coups.push({ n: -Math.round(t * SR), du: du * (0.8 + 0.5 * alea01()), a: am * (i ? 0.25 + 0.6 * alea01() * Math.exp(-t * 7) : 0.9), gr: i ? (alea01() * 3) | 0 : 0, po: -1 }); t += 0.008 + 0.05 * alea01() * (1 + i * 0.25); } }
        else this.coups.push({ n: -at, du, a: am, gr: 0, po });
        if (po >= 0) this.poids(po); else if (this.po) this.poids(-1);
      }
      poids(po) { this.po = po >= 0; this.w = po; this.change = true; }      // frapper près d'un bout ou au centre : chaque mode a ses ventres
      lacher(d) { this.lache = Math.max(0.03, fini(d, 0.25)); this.change = true; }
      tenue() { return this.coups.length > 0; }
      calculer() {
        this.change = false; const X = this.X, n = X.r.length; let k = 0; const e = Math.pow(X.ref / this.f, X.p) * this.duree;
        for (let i = 0; i < n; i++) {
          const nj = X.j[i] ? 2 : 1; for (let q = 0; q < nj; q++, k++) {
            const fi = this.f * X.r[i] * (nj === 2 ? Math.pow(2, (q ? 0.5 : -0.5) * X.j[i] / 1200) : 1); let T = X.t[i] * e; T = T / (1 + Math.pow(fi / 9000, 2)); if (this.etouffe) T = Math.exp(melange(Math.log(T), Math.log(0.06), this.etouffe)); if (this.lache) T = Math.min(T, this.lache);
            const w = DPI * fi / SR, r = rayon(T); this.gr[k] = X.grains ? (i / 4) | 0 : 0; const ok = fi < Math.min(16500, SR * 0.45); this.a1[k] = ok ? 2 * r * Math.cos(w) : 0; this.a2[k] = ok ? -r * r : 0;
            const po = this.po ? 0.25 + 0.95 * Math.abs(i === 0 ? Math.sin(PI * (0.15 + 0.7 * this.w)) : Math.cos(PI * (i + 1) * (this.w - 0.5))) : 1;
            this.g[k] = ok ? X.a[i] * (nj === 2 ? (q ? 0.42 : 0.62) : 1) * Math.sin(w) * po : 0; const s = i === 0 ? (nj === 2 ? (q ? 0.22 : -0.12) : 0) : ((i * 37) % 7 / 6 - 0.5) * 0.8; this.pg[k] = 1 - s * 0.5; this.pd[k] = 1 + s * 0.5; this.T[k] = T; this.F[k] = fi;
          }
        }
      }
      bloc(oG, oD, n) {
        if (this.change) this.calculer(); const X = this.X, nc = this.coups.length, ng = X.grains ? 3 : 1; oG.fill(0, 0, n); oD.fill(0, 0, n);
        if (nc) {
          for (let q = 0; q < ng; q++) eB[q].fill(0, 0, n);
          for (let q = nc - 1; q >= 0; q--) { const C = this.coups[q], B = eB[C.gr], du = C.du, nor = 1.9 * C.a * PI / (2 * du), br = X.b * C.a; for (let i = 0; i < n; i++) { const m = C.n + i; if (m < 0) continue; if (m <= du) { const s = Math.sin(PI * m / du); B[i] += nor * s * Math.sqrt(s > 0 ? s : 0) * (1 + 0.25 * BRUIT[(m * 7 + q * 911) & 65535]); } if (m < 700) { const b = BRUIT[(m + q * 3571 + (this.id * 977)) & 65535] * br * Math.exp(-m / (30 + du * 1.6)); const x = b - this.bl; this.bl += x * 0.12; oG[i] += x * 0.42; oD[i] += x * 0.42; } } C.n += n; if (C.n > 720) this.coups.splice(q, 1); }
        }
        let am = 0; if (this.am > 0) { am = Math.pow(0.02, n / (X.etouffoir * SR)); this.am -= n; }
        const { a1, a2, y1, y2, g: gg, pg, pd, gr } = this; let crete = 0;
        for (let k = 0; k < this.k; k++) {
          let u = y1[k], v = y2[k]; const A = a1[k], B = a2[k], g_ = gg[k]; if (A === 0 && B === 0) continue; const l = pg[k], r = pd[k];
          if (nc && !this.coupsFinis) { const E = eB[gr[k]]; for (let i = 0; i < n; i++) { const y = A * u + B * v + E[i] * g_; v = u; u = y; oG[i] += y * l; oD[i] += y * r; } }
          else { if ((u < 0 ? -u : u) + (v < 0 ? -v : v) < 2e-7) { y1[k] = y2[k] = 0; continue; } for (let i = 0; i < n; i++) { const y = A * u + B * v; v = u; u = y; oG[i] += y * l; oD[i] += y * r; } }
          if (am) { u *= am; v *= am; } y1[k] = u; y2[k] = v;
        }
        if (am) { for (let i = 0; i < n; i++) { const z = BRUIT[(i * 3 + this.am) & 65535] * 0.05 * this.env; oG[i] += z; oD[i] += z; } }
        const V = X.v; for (let i = 0; i < n; i++) { const x = oG[i] *= V, y = oD[i] *= V, a = x < 0 ? -x : x, b = y < 0 ? -y : y; if (a > crete) crete = a; if (b > crete) crete = b; }
        this.env = Math.max(crete, this.env * Math.exp(-n / (0.05 * SR))); return crete;
      }
    }
    const corps = (mat) => class extends Corps { constructor(id) { super(id, mat); } };
    modeles.lame = corps('bois'); modeles.cloche = corps('bronze'); modeles.tube = corps('cuivre'); modeles.porcelaine = corps('porcelaine'); modeles.coquillage = corps('coquillage'); modeles.peigne = corps('peigne'); modeles.galet = corps('pierre');

    /* ——————————————————————————————— BILLE : l'acier lui-même (petit claquement aigu) et son roulement sur une surface ——————————————————————————————— */
    const SURF = { bois: [[190, 5, 1], [430, 6, .8], [880, 6, .55], [1750, 5, .3]], metal: [[620, 14, .5], [1480, 26, .8], [2900, 30, .6], [5100, 26, .35]], verre: [[900, 20, .5], [2300, 34, .8], [4100, 30, .5], [6700, 20, .25]], pierre: [[340, 8, .8], [1100, 10, .8], [2500, 10, .5], [4600, 8, .3]] };
    class Bille extends Voix {
      constructor(id) { super(id); this.surface = 'bois'; this.taille = 0.5; this.roule = 0; this.roL = 0; this.s = new Float64Array(8); this.c = new Float64Array(6); this.coups = []; this.ph = 0; this.lp = 0; this.bn = 0; this.nu = 1; this.cl = new Float64Array(6); this.bt = 0; }
      raz() { this.s.fill(0); this.cl.fill(0); this.coups.length = 0; this.roL = 0; this.lp = 0; this.bt = 0; }
      regler(r) { this.commun(r); if (r.surface && SURF[r.surface]) this.surface = r.surface; if (r.taille != null) this.taille = borne(fini(r.taille, 0.5), 0, 1); if (r.roule != null) this.roule = borne(fini(r.roule, 0), 0, 1); }
      attaque(a) { const F = borne(fini(a.force, 0.5), 0.01, 1); this.nu = 1 + 0.05 * alea(); if (this.coups.length < 8) this.coups.push({ n: 0, du: Math.max(3, SR * melange(0.00022, 0.00007, F)), a: Math.pow(F, 1.3) }); }
      lacher() { this.roule = 0; } tenue() { return this.roule > 0 || this.roL > 1e-3 || this.coups.length > 0; }
      bloc(o, o2, n) {
        this.roL += (this.roule - this.roL) * kLisse(n, 0.03); if (!this.roule && this.roL < 1e-3) this.roL = 0; o.fill(0, 0, n); let crete = 0; const s = this.s, S = SURF[this.surface], v = this.roL, tm = (1.35 - 0.7 * this.taille) * this.nu;
        if (v > 0) { const bosse = 0.0016 * (0.3 + v) * 48000 / SR, kl = 0.05 + 0.45 * v, w = DPI * (3 + 26 * v) / (0.6 + this.taille) / SR, am = 0.55 * Math.pow(v, 0.9); let lp = this.lp, bn = this.bn, ph = this.ph, bt = this.bt; for (let i = 0; i < n; i++) { bn = (bn + 1) & 65535; const b = BRUIT[bn]; ph += w; if (BRUIT[(bn * 5 + 11) & 65535] * 0.5 + 0.5 < bosse) bt += b * 1.6; bt *= 0.93; lp += (b * 0.35 * (0.75 + 0.35 * Math.sin(ph)) + bt - lp) * kl; tmp[i] = lp * am * 0.22; } this.lp = lp; this.bn = bn; this.ph = ph % DPI; this.bt = bt; } else tmp.fill(0, 0, n);
        for (let k = 0; k < 4; k++) { const f = S[k][0] * (0.8 + tm * 0.25), r = Math.exp(-PI * f / S[k][1] / SR), w = DPI * f / SR, a = 2 * r * Math.cos(w), b = -r * r, g_ = (1 - r) * S[k][2] * 1.8 * 2 * Math.sin(w) * 5; let u = s[k * 2], z = s[k * 2 + 1]; for (let i = 0; i < n; i++) { const y = a * u + b * z + g_ * tmp[i] + 1e-20; z = u; u = y; o[i] += y; } s[k * 2] = u; s[k * 2 + 1] = z; }
        if (this.coups.length || this.clVif) { exc.fill(0, 0, n); for (let q = this.coups.length - 1; q >= 0; q--) { const C = this.coups[q]; for (let i = 0; i < n && C.n < C.du; i++, C.n++) exc[i] += C.a * 1.57 / C.du * Math.sin(PI * C.n / C.du) * 1.3; if (C.n >= C.du) this.coups.splice(q, 1); } let m = 0; const F_ = [4300, 7100, 10400]; for (let k = 0; k < 3; k++) { const f = F_[k] * tm, r = rayon([0.055, 0.035, 0.02][k]), w = DPI * Math.min(f, SR * 0.44) / SR, a = 2 * r * Math.cos(w), b = -r * r, g_ = [0.30, 0.22, 0.12][k] * Math.sin(w); let u = this.cl[k * 2], z = this.cl[k * 2 + 1]; for (let i = 0; i < n; i++) { const y = a * u + b * z + g_ * exc[i]; z = u; u = y; o[i] += y; } this.cl[k * 2] = u; this.cl[k * 2 + 1] = z; m += Math.abs(u); } this.clVif = m > 1e-7; }
        for (let i = 0; i < n; i++) { const a = o[i] < 0 ? -o[i] : o[i]; if (a > crete) crete = a; } return crete;
      }
    }
    modeles.bille = Bille;

    /* ——————————————————————————————— EAU : bulles (Minnaert), pour une goutte ou un filet qu'on transvase ——————————————————————————————— */
    class Eau extends Voix {
      constructor(id) { super(id); this.debit = 0; this.deL = 0; this.hauteur = 0.5; this.b = []; this.lp = 0; this.bn = 0; this.lp2 = 0; }
      raz() { this.b.length = 0; this.deL = 0; this.lp = this.lp2 = 0; }
      regler(r) { this.commun(r); if (r.debit != null) this.debit = borne(fini(r.debit, 0), 0, 1); if (r.hauteur != null) this.hauteur = borne(fini(r.hauteur, 0.5), 0, 1); }
      bulle(f, a) { const T = 0.13 / (3.26 / f) + 0.0072 * Math.pow(3.26 / f, -1.5); if (this.b.length < 14) this.b.push({ f, a, p: 0, d: Math.exp(-T / SR), m: Math.pow(2, (0.4 + 1.2 * alea01()) * T * 0.1 / SR), g: 0 }); }
      attaque(a) { const F = borne(fini(a.force, 0.5), 0.01, 1), f = a.f ? borne(fini(a.f, 220), 200, 6000) : 700 + 900 * alea01(); this.bulle(f, 0.45 * F); this.bulle(f * (1.7 + 0.6 * alea01()), 0.16 * F); }
      lacher() { this.debit = 0; } tenue() { return this.debit > 0 || this.deL > 1e-3 || this.b.length > 0; }
      bloc(o, o2, n) {
        this.deL += (this.debit - this.deL) * kLisse(n, 0.06); if (!this.debit && this.deL < 1e-3) this.deL = 0; o.fill(0, 0, n); const d = this.deL; let crete = 0;
        if (d > 0) { const tx = (25 + 130 * d) * n / SR; if (alea01() < tx) { const f = (420 + 900 * this.hauteur) * Math.pow(2, 1.9 * alea01() - 0.4); this.bulle(f, (0.05 + 0.16 * alea01() * alea01()) * (0.4 + 0.6 * d)); } const kl = 0.10 + 0.12 * this.hauteur; for (let i = 0; i < n; i++) { this.bn = (this.bn + 1) & 65535; this.lp += (BRUIT[this.bn] - this.lp) * kl; this.lp2 += (this.lp - this.lp2) * 0.04; o[i] += (this.lp - this.lp2) * 0.030 * d; } }
        for (let q = this.b.length - 1; q >= 0; q--) { const B = this.b[q]; let a = B.a, p = B.p, f = B.f, g_ = B.g; for (let i = 0; i < n; i++) { p += DPI * f / SR; f *= B.m; a *= B.d; g_ += (1 - g_) * 0.02; o[i] += Math.sin(p) * a * g_; } B.a = a; B.p = p % DPI; B.f = Math.min(f, 9000); B.g = g_; if (a < 2e-5) this.b.splice(q, 1); }
        for (let i = 0; i < n; i++) { const a = o[i] < 0 ? -o[i] : o[i]; if (a > crete) crete = a; } return crete;
      }
    }
    modeles.eau = Eau;

    /* ——————————————————————————————— VOIX CHANTÉE : impulsions glottiques → conduit à cinq formants ———————————————————————————————
       consonnes par lieux d'articulation, portamento, vibrato qui s'installe, tremblement, souffle ; un à trois chanteurs par voix. */
    const VOY = { ou: [300, 760, 2350], 'ô': [400, 800, 2500], o: [540, 980, 2550], a: [710, 1230, 2600], 'è': [560, 1780, 2560], 'é': [390, 2050, 2700], i: [285, 2250, 3050], u: [290, 1820, 2300], eu: [410, 1450, 2400], m: [260, 1050, 2250] };
    const CHEMIN = ['m', 'ou', 'ô', 'o', 'a', 'è', 'é', 'i'];
    const CONS = {   // lieu (F1,F2,F3), durée tenue, voisement, niveau, bruit (Hz, largeur, niveau), souffle après, transition
      m: { F: [255, 1000, 2200], d: 0.085, v: 0.34, t: 0.035 }, n: { F: [260, 1500, 2500], d: 0.075, v: 0.34, t: 0.035 }, l: { F: [340, 1250, 2750], d: 0.065, v: 0.5, t: 0.030 },
      b: { F: [220, 700, 2200], d: 0.055, v: 0.10, e: [500, 1.2, 0.5], t: 0.028 }, d: { F: [230, 1700, 2700], d: 0.050, v: 0.10, e: [3300, 1.6, 0.5], t: 0.030 }, g: { F: [230, 1900, 2100], d: 0.055, v: 0.10, e: [1700, 3, 0.6], t: 0.038 },
      p: { F: [250, 700, 2200], d: 0.045, v: 0, e: [600, 1, 0.9], s: 0.030, t: 0.025 }, t: { F: [260, 1750, 2700], d: 0.040, v: 0, e: [3900, 1.5, 0.8], s: 0.030, t: 0.028 }, k: { F: [260, 1900, 2200], d: 0.045, v: 0, e: [1800, 3, 0.9], s: 0.040, t: 0.034 },
      w: { F: [280, 640, 2200], d: 0.050, v: 0.6, t: 0.060 }, y: { F: [270, 2200, 3000], d: 0.050, v: 0.6, t: 0.050 }, h: { F: null, d: 0.055, v: 0, s: 0.055, t: 0.02 }, r: { F: [450, 1250, 1800], d: 0.110, v: 0.7, roule: 27, t: 0.025 },
      ch: { F: [300, 1700, 2500], d: 0.100, v: 0, f: [2700, 1.6, 0.35], t: 0.03 }, v: { F: [230, 1000, 2300], d: 0.070, v: 0.3, f: [1400, 0.8, 0.06], t: 0.03 }, z: { F: [240, 1700, 2600], d: 0.080, v: 0.3, f: [4800, 1.5, 0.12], t: 0.03 },
    };
    const TESS = {
      basse: { k: 0.93, n: 1, vib: 4.9, pv: 26, oq: 0.55, sf: 0.018, trem: 3, tilt: 1700 }, tenor: { k: 1.0, n: 1, vib: 5.3, pv: 30, oq: 0.55, sf: 0.018, trem: 3, tilt: 2200 }, alto: { k: 1.13, n: 1, vib: 5.5, pv: 28, oq: 0.62, sf: 0.028, trem: 3, tilt: 2000 }, soprano: { k: 1.19, n: 1, vib: 5.8, pv: 30, oq: 0.66, sf: 0.030, trem: 3, tilt: 2200 },
      choral: { k: 1.04, n: 3, vib: 5.2, pv: 18, oq: 0.62, sf: 0.035, trem: 5, tilt: 1800 },
      // les cinq galets : le doyen, le nasillard, le chevrotant, la petite, le bougon
      galet1: { k: 0.80, n: 1, vib: 3.6, pv: 34, oq: 0.68, sf: 0.045, trem: 7, tilt: 1100, pierre: [310, 1180, 0.30], port: 0.085 }, galet2: { k: 0.98, n: 1, vib: 5.0, pv: 16, oq: 0.42, sf: 0.014, trem: 5, tilt: 3000, nez: 0.75, pierre: [620, 1900, 0.22], port: 0.03 }, galet3: { k: 1.10, n: 1, vib: 7.4, pv: 62, oq: 0.60, sf: 0.040, trem: 10, tilt: 1900, pierre: [540, 1500, 0.22], port: 0.05 },
      galet4: { k: 1.36, n: 1, vib: 6.2, pv: 22, oq: 0.66, sf: 0.050, trem: 6, tilt: 2300, pierre: [900, 2600, 0.22], port: 0.022 }, galet5: { k: 0.88, n: 1, vib: 4.2, pv: 14, oq: 0.48, sf: 0.030, trem: 8, tilt: 2300, grogne: 0.45, pierre: [260, 900, 0.32], port: 0.06 },
    };
    class Chant extends Voix {
      constructor(id) {
        super(id); this.T = TESS.choral; this.volume = 1.4; this.f = 220; this.fL = 220; this.voy = VOY.a.slice(); this.F = [600, 1200, 2600, 3500, 4500]; this.ouv = 1; this.ouL = 1; this.chant = 0; this.amp = 0; this.eff = 0.5; this.efL = 0.5; this.lache = 0; this.vibD = 1; this.tN = 0;
        this.src = [0, 1, 2].map((i) => ({ p: 0.37 * i, inc: 0, j: 0, jt: 0, vp: 2.1 * i, d: [0, -7, 6][i], sh: 1, sub: 0 })); this.z = new Float64Array(16); this.co = new Float64Array(15); this.tl = 0; this.cons = null; this.cn = 0; this.finA = 0; this.nz = 0; this.nz2 = 0; this.no = 1; this.noL = 1; this.bn = 0; this.asp = 0; this.asL = 0; this.pz = new Float64Array(8); this.aff = { ouverture: 0, F1: 0, F2: 0, consonne: '' }; this.fr = new Float64Array(4); this.dep = 0; this.resp = 0; this.kFmt = 0; this.hp = 0;
      }
      raz() { this.z.fill(0); this.pz.fill(0); this.fr.fill(0); this.tl = 0; this.amp = 0; this.cons = null; this.nz = this.nz2 = 0; this.asL = 0; this.hp = 0; this.tN = 0; this.fL = this.f; }
      voyelle(v) { if (typeof v === 'number') { if (!isFinite(v)) return; const u = borne(v, 0, 1) * (CHEMIN.length - 1), i = Math.min(CHEMIN.length - 2, Math.floor(u)), a = VOY[CHEMIN[i]], b = VOY[CHEMIN[i + 1]]; for (let k = 0; k < 3; k++) this.voy[k] = a[k] * Math.pow(b[k] / a[k], u - i); this.nasale = u < 1 ? 1 - u : 0; } else if (VOY[v]) { this.voy = VOY[v].slice(); this.nasale = v === 'm' ? 1 : 0; } else if (Array.isArray(v)) for (let k = 0; k < 3; k++) this.voy[k] = borne(fini(v[k], this.voy[k]), 200, 3600); }
      regler(r) {
        this.commun(r); if (r.voix && TESS[r.voix]) this.T = TESS[r.voix]; if (r.f != null) this.f = borne(fini(r.f, 220), 40, 1400); if (r.voyelle != null) this.voyelle(r.voyelle); if (r.ouverture != null) this.ouv = borne(fini(r.ouverture, 1), 0, 1); if (r.effort != null) this.eff = borne(fini(r.effort, 0.5), 0, 1); if (r.vibrato != null) this.vibD = borne(fini(r.vibrato, 1), 0, 3);
        if (r.chant != null) { const c = borne(fini(r.chant, 0), 0, 1); if (c > 0 && !this.chant && !this.amp) { this.tN = 0; this.fL = this.f; } this.chant = c; if (c) { this.lache = 0; this.finA = 0; } }
      }
      attaque(a) {
        if (a.respire) { this.resp = Math.round(SR * borne(fini(+a.respire, 0.4), 0.15, 1.2)); this.resN = 0; return; }
        const neuf = this.amp < 0.02; if (a.f != null) this.f = borne(fini(a.f, 220), 40, 1400); if (neuf) this.fL = this.f * 0.965; if (a.voyelle != null) this.voyelle(a.voyelle); const F = borne(fini(a.force, 0.6), 0.02, 1); this.chant = 0.10 + 0.90 * F; this.eff = a.effort != null ? borne(fini(a.effort, 0.5), 0, 1) : F * 0.85; if (neuf) this.efL = this.eff; this.lache = 0; this.tN = 0; this.finA = a.duree ? Math.round(SR * borne(fini(a.duree, 1), 0.05, 30)) : 0;
        this.cons = a.consonne && CONS[a.consonne] ? CONS[a.consonne] : null; this.cNom = this.cons ? a.consonne : ''; this.cn = 0; this.dep = neuf ? 1 : 0; if (this.cons && this.cons.F) for (let k = 0; k < 3; k++) if (neuf) this.F[k] = this.cons.F[k] * (k ? this.T.k : 1);
      }
      lacher(d) { this.chant = 0; this.finA = 0; this.lache = Math.max(0.04, fini(d, 0.25)); }
      tenue() { return this.chant > 0 || this.amp > 1e-4 || this.resp > 0; }
      bloc(o, o2, n) {
        const T = this.T, z = this.z, C = this.cons, dt = n / SR; this.tN += n; if (this.finA) { this.finA -= n; if (this.finA <= 0) { this.finA = 0; this.lacher(0.18); } }
        let voise = 1, asp = 0, lieu = null, tr = 0.045; const bru = [0, 0, 0]; let tremolo = 1;
        if (C) { const t = this.cn / SR; this.cn += n; if (t < C.d) { voise = C.v; lieu = C.F; tr = 0.010; if (C.s && !C.F) asp = 0.7; if (C.f) { bru[0] = C.f[0]; bru[1] = C.f[1]; bru[2] = C.f[2]; } if (C.roule) tremolo = 0.45 + 0.55 * Math.max(0, Math.cos(DPI * C.roule * t)); } else { tr = C.t; if (C.e && t < C.d + 0.012) { bru[0] = C.e[0] * (C.e[0] > 1500 ? T.k : 1); bru[1] = C.e[1]; bru[2] = C.e[2]; } if (C.s && t < C.d + C.s) { asp = 0.8; voise = 0.12; } if (t > C.d + 0.25) this.cons = null; } }
        // hauteur : portamento, départ par-dessous, vibrato qui s'installe
        this.fL += (this.f - this.fL) * kLisse(n, T.port || 0.040); this.efL += (this.eff - this.efL) * kLisse(n, 0.06); this.ouL += (this.ouv - this.ouL) * kLisse(n, 0.03);
        const cib = this.chant * voise, kA = kLisse(n, cib > this.amp ? (C && C.v < 0.2 ? 0.012 : 0.035) : this.lache ? this.lache * 0.28 : 0.022), a0 = this.amp; this.amp += (cib - this.amp) * kA; if (!this.chant && this.amp < 1e-4) this.amp = 0; const a1 = this.amp;
        const pv = T.pv * this.vibD * borne((this.tN / SR - 0.28) / 0.55, 0, 1), f = this.fL, ns = T.n;
        // formants : cibles, F1 suit la note quand elle monte plus haut que lui, comme une soprano
        const ou = this.ouL, kv = kLisse(n, tr), nas = Math.max(T.nez || 0, this.nasale || 0, C && (this.cNom === 'm' || this.cNom === 'n') && lieu ? 1 : 0); this.naL = (this.naL || 0) + (nas - (this.naL || 0)) * kLisse(n, 0.02);
        const F = this.F; let bouge = this.kFmt++ < 2; for (let k = 0; k < 3; k++) { let c = lieu ? lieu[k] : this.voy[k]; if (k === 0) { if (!lieu) c = melange(250, c, 0.15 + 0.85 * ou); c = c * (0.6 + 0.4 * T.k); if (c < f * 1.04) c = f * 1.04; } else c *= T.k; const d = (c - F[k]) * kv; if (Math.abs(d) > 0.3) bouge = true; F[k] += d; } F[3] = Math.max(F[2] + 350, 3350 * T.k); F[4] = 4300 * T.k;
        const co = this.co; if (bouge || (this.kFmt & 7) === 0) {
          const B = [60 + 0.05 * F[0] + 90 * this.naL + 40 * (1 - ou), 70 + 0.02 * F[1] + 80 * this.naL, 110, 160, 260]; let nor = 0;
          for (let k = 0; k < 5; k++) { const fk = Math.min(F[k], SR * 0.44), r = Math.exp(-PI * B[k] / SR), b = 2 * r * Math.cos(DPI * fk / SR), c = -r * r; co[k * 3] = 1 - b - c; co[k * 3 + 1] = b; co[k * 3 + 2] = c; }
          for (let h = 1; h <= 14; h++) { const fh = h * f; if (fh > 4500) break; let g2 = 1; for (let k = 0; k < 4; k++) { const u = fh / F[k], v = B[k] / F[k]; g2 /= (1 - u * u) * (1 - u * u) + u * u * v * v; } nor += g2 / (h * h) / (1 + (fh / T.tilt) * (fh / T.tilt)); } this.no = Math.min(3, 0.55 / Math.sqrt(nor + 1e-6)); if (this.kFmt < 3) this.noL = this.no;
        }
        this.noL += (this.no - this.noL) * kLisse(n, 0.03); const g_ = this.noL * 1.35, eff = this.efL, oq0 = borne(T.oq + 0.16 - 0.30 * eff, 0.3, 0.85), kT = 1 - Math.exp(-DPI * T.tilt * (0.45 + 1.5 * eff * eff) / SR), sf = T.sf * (1.25 - 0.7 * eff), rate = [0, 0, 0], drate = [0, 0, 0];
        for (let q = 0; q < ns; q++) { const S = this.src[q]; S.vp += DPI * T.vib * (1 + 0.05 * q) * dt; S.jt += (alea() - S.jt) * kLisse(n, 0.02); S.j += (S.jt * T.trem * 3 - S.j) * kLisse(n, 0.05); S.sh += (1 + 0.12 * alea() - S.sh) * kLisse(n, 0.03); const c = pv * Math.sin(S.vp) + S.j + (ns > 1 ? S.d : 0), i = f * Math.pow(2, c / 1200) / SR; rate[q] = S.inc || i; drate[q] = (i - rate[q]) / n; S.inc = i; }
        this.asL += (asp * this.chant - this.asL) * kLisse(n, 0.008); let ar0 = 0; if (this.resp > 0) { const u = this.resN / (this.resN + this.resp); ar0 = 0.55 * Math.sin(PI * Math.min(1, u)) * (0.4 + 0.6 * u); this.resN += n; this.resp -= n; }
        const vg = 1 / Math.sqrt(ns), gro = T.grogne || 0; let tl = this.tl, bn = this.bn, nz = this.nz, crete = 0; const asL = this.asL + ar0, bg0 = this.bg || 0; if (bru[2] > 0) { const w = DPI * Math.min(bru[0], SR * 0.42) / SR, r = Math.exp(-w / (2 * bru[1])); this.bc = 2 * r * Math.cos(w); this.bb = -r * r; this.bg = bg0 + ((1 - r) * 2 * Math.sin(w) * 1.15 * bru[2] * this.chant * 2.2 - bg0) * kLisse(n, 0.0025); } else this.bg = bg0 > 1e-5 ? bg0 * Math.exp(-n / (0.006 * SR)) : 0; const bruit = bg0 > 0 || this.bg > 0, bc = this.bc || 0, bb = this.bb || 0, dbg = (this.bg - bg0) / n, air = sf * 0.55 * (0.4 + eff); let bg = bg0; let u1 = this.fr[0], u2 = this.fr[1];
        const src = this.src, oq = oq0, da = (a1 - a0) / n;
        // sources
        for (let i = 0; i < n; i++) {
          let s = 0, ouvert = 0; for (let q = 0; q < ns; q++) {
            const S = src[q], inc = rate[q] += drate[q]; let p = S.p + inc; if (p >= 1) { p -= 1; S.sub ^= 1; } S.p = p; let e = 0; const am = S.sh * (gro && S.sub ? 1 - gro : 1);
            if (p < oq) { const u = p / oq; e = u * (2 - 3 * u); ouvert += u * (1 - u) * 4; } const x = p - oq; if (x < inc && x > -inc) { const y = x / inc; e += y < 0 ? 0.5 * (1 + y) * (1 + y) : -0.5 * (1 - y) * (1 - y); }
            s += e * am; }
          tl += (s * vg - tl) * kT; bn = (bn + 1) & 65535; const b = BRUIT[bn]; nz += (b - nz) * 0.6; const a = (a0 + da * i) * tremolo;
          tmp[i] = (tl * (1 + 0.4 * eff) + (sf * (0.25 + ouvert * vg)) * nz * 1.4) * a + asL * nz * 0.11; let q = (b - nz) * air * (0.2 + ouvert * vg) * a; if (bruit) { bg += dbg; const y = bc * u1 + bb * u2 + bg * b; u2 = u1; u1 = y; q += y; } exc[i] = q;
        }
        this.fr[0] = bruit ? u1 : 0; this.fr[1] = bruit ? u2 : 0; this.tl = tl; this.bn = bn; this.nz = nz;
        // conduit : cinq résonances en cascade
        for (let k = 0; k < 5; k++) { const A = co[k * 3], B = co[k * 3 + 1], D = co[k * 3 + 2]; let y1 = z[k * 2], y2 = z[k * 2 + 1]; for (let i = 0; i < n; i++) { const y = A * tmp[i] + B * y1 + D * y2 + 1e-20; y2 = y1; y1 = y; tmp[i] = y; } z[k * 2] = y1; z[k * 2 + 1] = y2; }
        // le nez (creux à 900 Hz) et, pour les galets, la pierre qui résonne autour de la voix
        if (this.naL > 0.01) { const m = this.naL * 0.8; let y1 = z[10], y2 = z[11]; const r = 0.96, w = DPI * 900 / SR, B = 2 * r * Math.cos(w), D = -r * r, G = (1 - r * r) * 0.5; let x1 = z[12], x2 = z[13]; for (let i = 0; i < n; i++) { const x = tmp[i], y = G * (x - x2) + B * y1 + D * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; tmp[i] = x - m * y; } z[10] = y1; z[11] = y2; z[12] = x1; z[13] = x2; }
        if (T.pierre) { const P = T.pierre, pz = this.pz; for (let k = 0; k < 2; k++) { const w = DPI * P[k] / SR, r = Math.exp(-w / 14), B = 2 * r * Math.cos(w), D = -r * r, G = (1 - r * r) * P[2] * 2.2, q = k * 4; let y1 = pz[q], y2 = pz[q + 1], x1 = pz[q + 2], x2 = pz[q + 3]; for (let i = 0; i < n; i++) { const x = tmp[i], y = G * (x - x2) + B * y1 + D * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = (k ? o[i] : x) + y; } pz[q] = y1; pz[q + 1] = y2; pz[q + 2] = x1; pz[q + 3] = x2; } } else for (let i = 0; i < n; i++) o[i] = tmp[i];
        for (let i = 0; i < n; i++) { let x = o[i] * g_ * 0.62 + exc[i] * 0.5; o[i] = x; const a = x < 0 ? -x : x; if (a > crete) crete = a; }
        this.aff.ouverture = borne((F[0] - 230) / 520, 0, 1) * borne(this.amp * 1.6, 0, 1); this.aff.F1 = F[0]; this.aff.F2 = F[1]; this.aff.consonne = C ? this.cNom : ''; return crete;
      }
    }
    modeles.formants = Chant;

    /* ——————————————————————————————— CUIVRE : lèvres battantes et colonne d'air. Il accroche un partiel, et dérape si les lèvres s'écartent ——————————————————————————————— */
    class Cuivre extends Voix {
      constructor(id) { super(id); this.b = new Float64Array(4096); this.w = 0; this.f = 147; this.fL = 147; this.souffle = 0; this.soL = 0; this.levres = 0; this.leL = 0; this.grogne = 0; this.sourdine = 0; this.suL = 0; this.y1 = this.y2 = this.x1 = this.x2 = 0; this.lp = 0; this.dc = 0; this.dx = 0; this.bn = 0; this.nz = 0; this.gp = 0; this.env = 0; this.w1 = this.w2 = 0; this.pou = 0; this.lache = 0; this.finA = 0; this.vp = 0; this.tN = 0; this.hp = 0; this.hx = 0; this.bo = 0; this.aff = { levres: 0, souffle: 0 }; }
      raz() { this.b.fill(0); this.y1 = this.y2 = this.x1 = this.x2 = this.lp = this.dc = this.dx = this.w1 = this.w2 = this.hp = this.hx = this.bo = this.soL = this.env = 0; this.fL = this.f; }
      regler(r) { this.commun(r); if (r.f != null) this.f = borne(fini(r.f, 147), 40, 900); if (r.souffle != null) { this.souffle = borne(fini(r.souffle, 0), 0, 1); if (this.souffle) this.lache = 0; } if (r.levres != null) this.levres = borne(fini(r.levres, 0), -1, 1); if (r.grogne != null) this.grogne = borne(fini(r.grogne, 0), 0, 1); if (r.sourdine != null) this.sourdine = borne(fini(r.sourdine, 0), 0, 1); }
      attaque(a) { if (a.f != null) this.f = borne(fini(a.f, 147), 40, 900); if (this.env < 0.01) this.fL = this.f; this.souffle = 0.16 + 0.84 * borne(fini(a.force, 0.6), 0, 1); this.pou = 1; this.lache = 0; this.tN = 0; this.finA = a.duree ? Math.round(borne(fini(a.duree, 1), 0.05, 30) * SR) : 0; if (a.levres != null) this.leL = this.levres = borne(fini(a.levres, 0), -1, 1); }
      lacher(d) { this.souffle = 0; this.lache = Math.max(0.03, fini(d, 0.12)); this.finA = 0; }
      tenue() { return this.souffle > 0 || this.soL > 1e-3; }
      bloc(o, o2, n) {
        this.tN += n; if (this.finA) { this.finA -= n; if (this.finA <= 0) this.lacher(0.1); } const s0 = this.soL; this.soL += (this.souffle - this.soL) * kLisse(n, this.souffle > this.soL ? 0.022 : (this.lache || 0.09) * 0.4); if (!this.souffle && this.soL < 1e-3) this.soL = 0; const ds = (this.soL - s0) / n;
        this.fL += (this.f - this.fL) * kLisse(n, 0.022); this.leL += (this.levres - this.leL) * kLisse(n, 0.03); this.suL += (this.sourdine - this.suL) * kLisse(n, 0.03); this.vp += DPI * 5.1 * n / SR; const vib = 1 + 0.0045 * Math.sin(this.vp) * borne(this.tN / SR - 0.35, 0, 1);
        const f = this.fL * vib, b = this.b, fl = Math.min(f * Math.pow(2, this.leL * 1.15) * (1 + 0.012 * this.pou), SR * 0.2); this.pou *= Math.exp(-n / (0.05 * SR));
        // lèvres : résonateur à la fréquence où elles sont tendues ; colonne : boucle à la longueur de la note
        const r = 1 - PI * fl / 7 / SR, w0 = DPI * fl / SR, a1 = 2 * r * Math.cos(w0), a2 = -r * r, gl = (1 - r * r) * 0.5; let y1 = this.y1, y2 = this.y2, x1 = this.x1, x2 = this.x2, w = this.w, lp = this.lp, dc = this.dc, dx = this.dx, bn = this.bn, nz = this.nz, gp = this.gp, crete = 0, hp = this.hp, hx = this.hx, bo = this.bo;
        const kDc = 1 - 0.0015 * 48000 / SR, raide = 0.17 * SR / f * this.soL * this.soL, r0 = raide * 1.1 + 2; const kl = 1 - Math.exp(-DPI * Math.min(1500 + f * 2.5, 5200) / SR), d = this.dL = Math.min(4090, SR / f - (1 - kl) / kl + 9.4e-4 / ((DPI * f / SR) * (DPI * f / SR)) * (48000 / SR) - 0.55), D = d < 4 ? 4 : d, di = Math.floor(D), df = D - di, grg = this.grogne, wg = DPI * (24 + 9 * grg) / SR;
        const wf = 420 * Math.pow(6, 1 - this.suL), wq = 2.6, wr = Math.exp(-PI * wf / wq / SR), wa = 2 * wr * Math.cos(DPI * wf / SR), wb = -wr * wr, wG = (1 - wr) * 2.2 * 2 * Math.sin(DPI * wf / SR), mS = this.suL > 0.002 ? 1 : 0; let v1 = this.w1, v2 = this.w2;
        for (let i = 0; i < n; i++) {
          const s = s0 + ds * i; bn = (bn + 1) & 65535; nz += (BRUIT[bn] - nz) * 0.35; gp += wg; const g_ = grg ? 1 - grg * 0.55 * (0.5 + 0.5 * Math.sin(gp + 0.8 * Math.sin(gp * 0.31))) : 1, pm = s * g_ * (1 + 0.05 * nz) * 0.62;
          const ret = b[(w - di) & 4095] * (1 - df) + b[(w - di - 1) & 4095] * df; lp += (ret - lp) * kl; const bore = lp * 0.965;
          const dp = bore + pm * 0.06 * nz, y = gl * (dp - x2) * 5.2 + a1 * y1 + a2 * y2; x2 = x1; x1 = dp; y2 = y1; y1 = y; let q = (y + s * 0.32); q = q < 0 ? 0 : q; q = q * q * 2.6; if (q > 1) q = 1;
          let e = q * pm + (1 - q) * bore; const h = e - dx + kDc * dc; dx = e; dc = h; e = h; w = (w + 1) & 4095; b[w] = e;
          // pavillon : les aigus sortent, les graves restent ; plus on souffle, plus l'onde se raidit (cuivré)
          const lu = r0 - raide * (e > 1 ? 1 : e < -1 ? -1 : e), li = lu | 0, lf = lu - li; let x = b[(w - li) & 4095] * (1 - lf) + b[(w - li - 1) & 4095] * lf; x *= (0.35 + 1.5 * s) * s / (s + 0.12); bo += (x - bo) * 0.5; hp = 0.955 * (hp + bo - hx); hx = bo; x = hp * 1.25 + bo * 0.20; if (mS) { const u = wa * v1 + wb * v2 + wG * x; v2 = v1; v1 = u; x = x * (1 - this.suL * 0.75) + u * this.suL * 3.0; } x += nz * s * 0.006;
          x *= 0.50; o[i] = x; const a = x < 0 ? -x : x; if (a > crete) crete = a;
        }
        this.y1 = y1; this.y2 = y2; this.x1 = x1; this.x2 = x2; this.w = w; this.lp = lp; this.dc = dc; this.dx = dx; this.bn = bn; this.nz = nz; this.gp = gp % (DPI * 100); this.w1 = v1; this.w2 = v2; this.hp = hp; this.hx = hx; this.bo = bo; this.env = Math.max(crete, this.env * 0.97); this.aff.levres = this.leL; this.aff.souffle = this.soL; return crete;
      }
    }
    modeles.cuivre = Cuivre;

    /* ——————————————————————————————— MÉDUSE : un chœur de lumière. Chaque partiel est une paire qui flotte, une oreille chacune ——————————————————————————————— */
    const HM = [1, 2, 3, 4.01, 5.02, 6.03, 8.06];
    class Meduse extends Voix {
      constructor(id) { super(id); this.stereo = true; this.epais = 0.7; this.f = 294; this.fL = 294; this.chant = 0; this.chL = 0; this.lueur = 0.4; this.luL = 0.4; this.n = 7; this.c = new Float64Array(28); this.a = new Float64Array(14); this.at = new Float64Array(14); this.ds = new Float64Array(14); for (let i = 0; i < 14; i++) { const p = alea() * PI; this.c[i * 2] = Math.cos(p); this.c[i * 2 + 1] = Math.sin(p); } this.pul = 0; this.lache = 0; this.nz = 0; this.nz1 = 0; this.nz2 = 0; this.bn = (alea01() * 60000) | 0; this.vp = alea() * 3; this.aff = { pulse: 0 }; }
      raz() { this.chL = 0; this.pul = 0; this.fL = this.f; this.a.fill(0); }
      regler(r) { this.commun(r); if (r.f != null) this.f = borne(fini(r.f, 294), 50, 2400); if (r.chant != null) { this.chant = borne(fini(r.chant, 0), 0, 1); if (this.chant) this.lache = 0; } if (r.lueur != null) this.lueur = borne(fini(r.lueur, 0.4), 0, 1); }
      attaque(a) { if (a.f != null) this.f = borne(fini(a.f, 294), 50, 2400); if (this.chL < 0.01) this.fL = this.f; this.pul = Math.max(this.pul, borne(fini(a.force, 0.6), 0, 1)); this.puA = this.puA || 0; }
      lacher(d) { this.chant = 0; this.lache = Math.max(0.05, fini(d, 1.5)); } tenue() { return this.chant > 0 || this.chL > 1e-3 || this.pul > 1e-3; }
      bloc(oG, oD, n) {
        this.chL += (this.chant - this.chL) * kLisse(n, this.chant > this.chL ? 0.16 : (this.lache || 1.1) * 0.3); if (!this.chant && this.chL < 1e-3) this.chL = 0; this.luL += (this.lueur - this.luL) * kLisse(n, 0.08); this.fL += (this.f - this.fL) * kLisse(n, 0.07); this.pul *= Math.exp(-n / (0.55 * SR)); if (this.pul < 1e-3) this.pul = 0; this.puA = (this.puA || 0) + (this.pul - (this.puA || 0)) * kLisse(n, 0.03);
        this.vp += DPI * 4.6 * n / SR; const niv = Math.min(1.15, this.chL + this.puA * 0.85), f = this.fL * (1 + 0.0028 * Math.sin(this.vp) * this.chL), lu = borne(this.luL + 0.35 * this.puA, 0, 1), pic_ = 480 + 1500 * lu, c = this.c; oG.fill(0, 0, n); oD.fill(0, 0, n); let crete = 0;
        for (let h = 0; h < 7; h++) for (let e = 0; e < 2; e++) {
          const k = h * 2 + e, fh = f * HM[h] * (1 + (e ? 1 : -1) * (0.0007 + 0.0002 * h) + this.ds[k] * 0.0016); this.ds[k] += (alea() - this.ds[k]) * kLisse(n, 0.25); this.at[k] += (alea() * 0.9 - this.at[k]) * kLisse(n, 0.05);
          let g_ = Math.pow(h + 1, -(1.9 - 1.0 * lu)) * (1 + 1.6 * Math.exp(-Math.pow(Math.log2(fh / pic_) * 1.7, 2))) * (1 + this.at[k]) * niv * (h ? 1 : 0.8) * borne(Math.pow(330 / f, 0.15), 0.7, 1.3) * 0.20; if (fh > 9000) g_ = 0; const g0 = this.a[k]; this.a[k] += (g_ - g0) * kLisse(n, 0.02); const dg = (this.a[k] - g0) / n; if (g0 < 1e-6 && this.a[k] < 1e-6) continue;
          const w = DPI * fh / SR, cw = Math.cos(w), sw = Math.sin(w); let x = c[k * 2], y = c[k * 2 + 1], g1 = g0; const P = e ? oD : oG, S = e ? oG : oD; for (let i = 0; i < n; i++) { const t = cw * x - sw * y; y = sw * x + cw * y; x = t; g1 += dg; const v = x * g1; P[i] += v; S[i] += v * 0.35; } const m = 1.5 - 0.5 * (x * x + y * y); c[k * 2] = x * m; c[k * 2 + 1] = y * m;
        }
        // un voile de souffle accordé à la note
        { const w = DPI * Math.min(f * 2, 9000) / SR, r = Math.exp(-PI * f * 0.05 / SR), a = 2 * r * Math.cos(w), b = -r * r, g_ = (1 - r) * 0.34 * 2 * Math.sin(w) * 6.5 * niv; let u = this.nz1, v = this.nz2, bn = this.bn; for (let i = 0; i < n; i++) { bn = (bn + 1) & 65535; const y = a * u + b * v + g_ * BRUIT[bn] + 1e-20; v = u; u = y; oG[i] += y; oD[i] += y * 0.8; const q = oG[i] < 0 ? -oG[i] : oG[i]; if (q > crete) crete = q; } this.nz1 = u; this.nz2 = v; this.bn = bn; } this.aff.pulse = this.puA; return crete;
      }
    }
    modeles.meduse = Meduse;

    /* ——————————————————————————————— LE MANÈGE : Shepard, Risset, note fantôme, battement ——————————————————————————————— */
    const cloche = (f) => { const u = Math.log2(f / 440) / 2.15; return Math.exp(-u * u * 2.2); };
    class Shepard extends Voix {      // regler({hauteur (demi-tons, sans fin), vitesse (demi-tons/s), marche 0..1}) ; attaque({hauteur, force}) : une note de manège
      constructor(id) { super(id); this.stereo = true; this.hauteur = 0; this.hL = 0; this.vitesse = 0; this.viL = 0; this.marche = 0; this.maL = 0; this.notes = []; this.c = this.neufs(); this.aff = { hauteur: 0 }; }
      neufs() { const c = new Float64Array(36); for (let i = 0; i < 18; i++) { const p = alea() * PI; c[i * 2] = Math.cos(p); c[i * 2 + 1] = Math.sin(p); } return c; }
      raz() { this.notes.length = 0; this.maL = 0; }
      regler(r) { this.commun(r); if (r.hauteur != null) { this.hauteur = borne(fini(r.hauteur, 0), -6000, 6000); if (!this.maL) this.hL = this.hauteur; } if (r.vitesse != null) this.vitesse = borne(fini(r.vitesse, 0), -24, 24); if (r.marche != null) this.marche = borne(fini(r.marche, 0), 0, 1); }
      attaque(a) { if (this.notes.length > 5) this.notes.shift(); this.notes.push({ h: borne(fini(a.hauteur, this.hauteur), -6000, 6000), a: Math.pow(borne(fini(a.force, 0.6), 0.01, 1), 1.3), n: 0, c: this.neufs(), T: borne(fini(a.duree, 1.6), 0.1, 8) }); }
      lacher() { this.marche = 0; for (const x of this.notes) x.T = Math.min(x.T, 0.4); } tenue() { return this.marche > 0 || this.maL > 1e-3 || this.notes.length > 0; }
      couche(oG, oD, n, c, h0, h1, a0, a1, T, age) {
        const base = 27.5, p0 = h0 / 12, p1 = h1 / 12, w0 = Math.floor(p0);
        for (let k = 0; k < 9; k++) for (let e = 0; e < 2; e++) {     // chaque octave : une hauteur et sa douzième, pour le bois du timbre
          const q = ((k - w0) % 9 + 9) % 9, x0 = k + (p0 - w0), f0 = base * Math.pow(2, x0) * (e ? 3 : 1), f1 = f0 * Math.pow(2, p1 - p0); if (f0 > 13000) continue; const j = (q * 2 + e) * 2, m = e ? 0.16 : 1;
          const T1 = T ? Math.exp(-6.9 * age / (T * borne(Math.pow(500 / f0, 0.45), 0.35, 2.2))) : 1, g0 = a0 * cloche(f0 / (e ? 3 : 1)) * m * T1 * 0.29, g1 = a1 * cloche(f1 / (e ? 3 : 1)) * m * T1 * 0.29; if (g0 + g1 < 1e-6) continue;
          const w = DPI * (f0 + f1) * 0.5 / SR, cw = Math.cos(w), sw = Math.sin(w), dg = (g1 - g0) / n, pan = 0.5 + 0.22 * ((q * 5) % 3 - 1); let x = c[j], y = c[j + 1], g_ = g0; for (let i = 0; i < n; i++) { const t = cw * x - sw * y; y = sw * x + cw * y; x = t; g_ += dg; const v = x * g_; oG[i] += v * (1 - pan) * 2; oD[i] += v * pan * 2; } const u = 1.5 - 0.5 * (x * x + y * y); c[j] = x * u; c[j + 1] = y * u;
        }
      }
      bloc(oG, oD, n) {
        oG.fill(0, 0, n); oD.fill(0, 0, n); const m0 = this.maL; this.maL += (this.marche - this.maL) * kLisse(n, 0.12); if (!this.marche && this.maL < 1e-3) this.maL = 0; this.viL += (this.vitesse - this.viL) * kLisse(n, 0.35); const h0 = this.hL; this.hauteur += this.viL * n / SR; this.hL += (this.hauteur - this.hL) * kLisse(n, 0.05) ; if (m0 > 0 || this.maL > 0) this.couche(oG, oD, n, this.c, h0, this.hL, m0, this.maL, 0, 0);
        for (let q = this.notes.length - 1; q >= 0; q--) { const N = this.notes[q], t = N.n / SR, at = Math.min(1, t / 0.006), at1 = Math.min(1, (t + n / SR) / 0.006); this.couche(oG, oD, n, N.c, N.h, N.h, N.a * at * 1.5, N.a * at1 * 1.5, N.T, t); N.n += n; if (t > N.T * 2.2) this.notes.splice(q, 1); }
        let crete = 0; for (let i = 0; i < n; i++) { const a = oG[i] < 0 ? -oG[i] : oG[i]; if (a > crete) crete = a; } this.aff.hauteur = this.hL; return crete;
      }
    }
    modeles.shepard = Shepard;

    class Risset extends Voix {       // regler({marche 0..1, vitesse (doublements par seconde, signée), pouls (coups/s de la couche du milieu)})
      constructor(id) { super(id); this.stereo = true; this.marche = 0; this.maL = 0; this.vitesse = 0.05; this.viL = 0.05; this.pouls = 2; this.phi = 0; this.ph = new Float64Array(6); this.k = []; for (let i = 0; i < 6; i++) { const c = new Corps(id * 100 + i, i % 2 ? 'pierre' : 'bois'); c.f = 294; this.k.push(c); } this.compte = new Int32Array(6); this.g = new Float64Array(BLOC); this.d = new Float64Array(BLOC); this.f = 294; this.aff = { phi: 0, phases: [0, 0, 0, 0, 0, 0] }; }
      raz() { this.maL = 0; this.phi = 0; this.ph.fill(0.999); this.compte.fill(-1); for (const c of this.k) c.raz(); }
      regler(r) { this.commun(r); if (r.marche != null) this.marche = borne(fini(r.marche, 0), 0, 1); if (r.vitesse != null) this.vitesse = borne(fini(r.vitesse, 0.05), -1, 1); if (r.pouls != null) this.pouls = borne(fini(r.pouls, 2), 0.3, 6); if (r.f != null) this.f = borne(fini(r.f, 294), 60, 2000); }
      lacher() { this.marche = 0; } tenue() { return this.marche > 0 || this.maL > 1e-3; }
      bloc(oG, oD, n) {
        oG.fill(0, 0, n); oD.fill(0, 0, n); this.maL += (this.marche - this.maL) * kLisse(n, 0.08); if (!this.marche && this.maL < 1e-3) this.maL = 0; this.viL += (this.vitesse - this.viL) * kLisse(n, 0.4); let crete = 0; const dt = n / SR, N = 6; this.phi += this.viL * dt;
        // une couche sort au sommet, une autre entre en bas (ou l'inverse), à la même place dans la mesure
        if (this.phi >= 1) { this.phi -= 1; for (let i = N - 1; i > 0; i--) { this.ph[i] = this.ph[i - 1]; this.compte[i] = this.compte[i - 1]; } this.ph[0] = (this.ph[1] + (this.compte[1] & 1)) / 2; this.compte[0] = this.compte[1] >> 1; const c = this.k.pop(); this.k.unshift(c); }
        if (this.phi < 0) { this.phi += 1; for (let i = 0; i < N - 1; i++) { this.ph[i] = this.ph[i + 1]; this.compte[i] = this.compte[i + 1]; } const p = this.ph[N - 2] * 2; this.ph[N - 1] = p % 1; this.compte[N - 1] = this.compte[N - 2] * 2 + (p >= 1 ? 1 : 0); const c = this.k.shift(); this.k.push(c); }
        for (let i = 0; i < N; i++) {
          const x = i + this.phi, u = (x - 3) / 3, g_ = Math.pow(Math.max(0, Math.cos(PI / 2 * borne(u, -1, 1))), 1.6), tx = this.pouls * Math.pow(2, x - 3); this.ph[i] += tx * dt;
          if (this.ph[i] >= 1) { this.ph[i] -= 1; this.compte[i]++; if (this.maL > 0.01 && g_ > 0.02) { const c = this.k[i], ac = this.compte[i] & 1 ? 0.62 : 1, F = g_ * ac * this.maL * 0.85; c.f = this.f * ((this.compte[i] & 3) === 0 ? 1 : (this.compte[i] & 1) ? 1.5 : 2); c.change = true; c.attaque({ force: Math.max(0.05, F), durete: 0.35 }); impacts.push({ voix: this.id, quand: (maintenant) / SR, force: F, couche: i, temps: this.compte[i] }); } }
          this.aff.phases[i] = this.ph[i]; const q = this.k[i].bloc(this.g, this.d, n); for (let j = 0; j < n; j++) { oG[j] += this.g[j] * 0.7; oD[j] += this.d[j] * 0.7; } if (q > crete) crete = q;
        } this.aff.phi = this.phi; return crete;
      }
    }
    modeles.risset = Risset;

    class Fantome extends Voix {      // regler({jeu 0..1, f, tirettes: [h1..h10] 0..1}) : un petit orgue à anches dont on retire les harmoniques, la fondamentale d'abord
      constructor(id) { super(id); this.f = 196; this.fL = 196; this.jeu = 0; this.jL = 0; this.t = new Float64Array(10).fill(1); this.a = new Float64Array(10); this.c = new Float64Array(20); for (let i = 0; i < 10; i++) { this.c[i * 2] = 1; } this.sf = 0; this.sfT = 0; }
      raz() { this.jL = 0; this.a.fill(0); this.fL = this.f; }
      regler(r) { this.commun(r); if (r.f != null) this.f = borne(fini(r.f, 196), 50, 1000); if (r.jeu != null) this.jeu = borne(fini(r.jeu, 0), 0, 1); if (Array.isArray(r.tirettes)) for (let i = 0; i < 10; i++) if (r.tirettes[i] != null) this.t[i] = borne(fini(+r.tirettes[i], 1), 0, 1); }
      attaque(a) { if (a.f != null) this.f = borne(fini(a.f, 220), 50, 1000); this.jeu = 0.3 + 0.7 * borne(fini(a.force, 0.7), 0, 1); } lacher() { this.jeu = 0; } tenue() { return this.jeu > 0 || this.jL > 1e-3; }
      bloc(o, o2, n) { o.fill(0, 0, n); this.jL += (this.jeu - this.jL) * kLisse(n, this.jeu > this.jL ? 0.05 : 0.10); if (!this.jeu && this.jL < 1e-3) this.jL = 0; this.fL += (this.f - this.fL) * kLisse(n, 0.03); this.sfT += (alea() - this.sfT) * kLisse(n, 0.05); this.sf += (this.sfT - this.sf) * kLisse(n, 0.08); let crete = 0; const c = this.c;
        for (let h = 0; h < 10; h++) { const fh = this.fL * (h + 1) * (1 + 0.0012 * this.sf), g0 = this.a[h], g1 = fh > 9000 ? 0 : this.t[h] * this.jL * (1 + 0.25 * this.sf) * 0.26 / Math.pow(h + 1, 0.55) / (1 + Math.pow(fh / 2600, 2)); this.a[h] += (g1 - g0) * kLisse(n, 0.03); const dg = (this.a[h] - g0) / n; if (g0 < 1e-6 && this.a[h] < 1e-6 && !this.jeu) continue; const w = DPI * fh / SR, cw = Math.cos(w), sw = Math.sin(w); let x = c[h * 2], y = c[h * 2 + 1], g_ = g0; for (let i = 0; i < n; i++) { const t = cw * x - sw * y; y = sw * x + cw * y; x = t; g_ += dg; o[i] += x * g_; } const m = 1.5 - 0.5 * (x * x + y * y); c[h * 2] = x * m; c[h * 2 + 1] = y * m; }
        for (let i = 0; i < n; i++) { const a = o[i] < 0 ? -o[i] : o[i]; if (a > crete) crete = a; } return crete; }
    }
    modeles.fantome = Fantome;

    class Battement extends Voix {    // regler({jeu 0..1, f, ecart (Hz), melange 0 = une fréquence par oreille, 1 = les deux partout}) : jamais de pièce, elle mélangerait les oreilles
      constructor(id) { super(id); this.stereo = true; this.piece = 0; this.f = 220; this.fL = 220; this.ecart = 4; this.eL = 4; this.mel = 0; this.mL = 0; this.jeu = 0; this.jL = 0; this.c = new Float64Array([1, 0, 1, 0, 1, 0, 1, 0]); }
      commun(r) { super.commun(r); this.piece = 0; } raz() { this.jL = 0; this.fL = this.f; }
      regler(r) { this.commun(r); if (r.f != null) this.f = borne(fini(r.f, 220), 60, 900); if (r.ecart != null) this.ecart = borne(fini(r.ecart, 4), 0, 30); if (r.melange != null) this.mel = borne(fini(r.melange, 0), 0, 1); if (r.jeu != null) this.jeu = borne(fini(r.jeu, 0), 0, 1); }
      attaque(a) { this.jeu = 0.3 + 0.7 * borne(fini(a.force, 0.6), 0, 1); } lacher() { this.jeu = 0; } tenue() { return this.jeu > 0 || this.jL > 1e-3; }
      bloc(oG, oD, n) { const j0 = this.jL; this.jL += (this.jeu - this.jL) * kLisse(n, 0.12); if (!this.jeu && this.jL < 1e-3) this.jL = 0; this.fL += (this.f - this.fL) * kLisse(n, 0.05); this.eL += (this.ecart - this.eL) * kLisse(n, 0.05); this.mL += (this.mel - this.mL) * kLisse(n, 0.05); const dj = (this.jL - j0) / n, c = this.c, m = this.mL * 0.5; let crete = 0; const W = [this.fL - this.eL / 2, this.fL + this.eL / 2].map((f) => DPI * f / SR), C = W.map(Math.cos), S = W.map(Math.sin); let a = c[0], b = c[1], d = c[2], e = c[3];
        for (let i = 0; i < n; i++) { let t = C[0] * a - S[0] * b; b = S[0] * a + C[0] * b; a = t; t = C[1] * d - S[1] * e; e = S[1] * d + C[1] * e; d = t; const j = (j0 + dj * i) * 0.20, x = (a + 0.22 * (2 * a * a - 1) + 0.10 * a * (4 * a * a - 3)) * j, y = (d + 0.22 * (2 * d * d - 1) + 0.10 * d * (4 * d * d - 3)) * j; oG[i] = x * (1 - m) + y * m; oD[i] = y * (1 - m) + x * m; const q = oG[i] < 0 ? -oG[i] : oG[i]; if (q > crete) crete = q; }
        const u = 1.5 - 0.5 * (a * a + b * b), v = 1.5 - 0.5 * (d * d + e * e); c[0] = a * u; c[1] = b * u; c[2] = d * v; c[3] = e * v; return crete; }
    }
    modeles.battement = Battement;

    /* ——————————————————————————————— SOUFFLE : vent, bouche, soufflet ——————————————————————————————— */
    const SOU = { vent: [[420, 7, .5], [980, 9, .32], [2100, 6, .10]], bouche: [[700, 2.2, .8], [1500, 3, .7], [3100, 2.5, .35]], soufflet: [[210, 3, .40], [480, 3, .42], [1250, 2.5, .22]] };
    class Souffle extends Voix {
      constructor(id) { super(id); this.stereo = true; this.genre2 = 'vent'; this.souffle = 0; this.soL = 0; this.hauteur = 0.5; this.haL = 0.5; this.s = new Float64Array(12); this.bn = 0; this.r1 = 0; this.r2 = 0; this.pul = 0; }
      raz() { this.s.fill(0); this.soL = 0; this.pul = 0; }
      regler(r) { this.commun(r); if (r.type && SOU[r.type]) this.genre2 = r.type; if (r.souffle != null) this.souffle = borne(fini(r.souffle, 0), 0, 1); if (r.hauteur != null) this.hauteur = borne(fini(r.hauteur, 0.5), 0, 1); }
      attaque(a) { this.pul = borne(fini(a.force, 0.5), 0, 1); } lacher() { this.souffle = 0; } tenue() { return this.souffle > 0 || this.soL > 1e-3 || this.pul > 1e-3; }
      bloc(oG, oD, n) {
        this.pul *= Math.exp(-n / (0.22 * SR)); if (this.pul < 1e-3) this.pul = 0; const c = Math.max(this.souffle, this.pul), s0 = this.soL; this.soL += (c - this.soL) * kLisse(n, c > this.soL ? 0.05 : 0.15); if (!c && this.soL < 1e-3) this.soL = 0; this.haL += (this.hauteur - this.haL) * kLisse(n, 0.08); this.r1 += (alea() - this.r1) * kLisse(n, 0.35); this.r2 += (alea() - this.r2) * kLisse(n, 0.5); oG.fill(0, 0, n); oD.fill(0, 0, n); const B = SOU[this.genre2], s = this.s, d0 = (this.soL - s0) / n; let crete = 0;
        for (let e = 0; e < 2; e++) for (let k = 0; k < 3; k++) { const f = Math.min(9000, B[k][0] * Math.pow(2, 1.6 * (this.haL - 0.5) + 0.5 * this.soL + 0.8 * (k & 1 ? this.r1 : this.r2))), r = Math.exp(-PI * f / B[k][1] / SR), w = DPI * f / SR, a = 2 * r * Math.cos(w), b = -r * r, g_ = Math.sqrt(1 - r) * B[k][2] * 0.085 * 0.7, j = (e * 3 + k) * 2, o = e ? oD : oG; let u = s[j], v = s[j + 1], bn = (this.bn + e * 20011 + k * 7001) & 65535, z = s0; for (let i = 0; i < n; i++) { bn = (bn + 1) & 65535; z += d0; const y = a * u + b * v + g_ * (BRUIT[bn] - BRUIT[(bn - 2) & 65535]) * z + 1e-20; v = u; u = y; o[i] += y; } s[j] = u; s[j + 1] = v; }
        this.bn = (this.bn + n) & 65535; for (let i = 0; i < n; i++) { const a = oG[i] < 0 ? -oG[i] : oG[i]; if (a > crete) crete = a; } return crete;
      }
    }
    modeles.souffle = Souffle;

    /* ——————————————————————————————— SIFFLET : flûte à coulisse. Un tuyau que le souffle entretient : lancé par le bruit, borné par lui-même, et la bille d'un sifflet d'arbitre ——————————————————————————————— */
    class Sifflet extends Voix {
      constructor(id) { super(id); this.f = 900; this.fL = 900; this.souffle = 0; this.soL = 0; this.vib = 1; this.grelot = 0; this.grL = 0; this.x = 0; this.y = 0; this.bn = (alea01() * 60000) | 0; this.vp = 0; this.gp = 0; this.gv = 1; this.tN = 0; this.n1 = this.n2 = 0; this.a1 = this.a2 = 0; this.lb = 0; this.lache = 0; this.finA = 0; this.der = 0; this.dt = 0; this.bi = 0; this.env = 0; this.aff = { bille: 0 }; }
      raz() { this.x = this.y = this.n1 = this.n2 = this.a1 = this.a2 = this.lb = this.soL = this.bi = this.env = 0; this.fL = this.f; this.tN = 0; }
      regler(r) { this.commun(r); if (r.f != null) this.f = borne(fini(r.f, 900), 150, 4000); if (r.souffle != null) { const s = borne(fini(r.souffle, 0), 0, 1); if (s && !this.souffle && this.soL < 0.02) this.tN = 0; this.souffle = s; this.finA = 0; if (s) this.lache = 0; } if (r.vibrato != null) this.vib = borne(fini(r.vibrato, 1), 0, 2); if (r.grelot != null) this.grelot = borne(fini(r.grelot, 0), 0, 1); }
      attaque(a) { if (a.f != null) this.f = borne(fini(a.f, 900), 150, 4000); if (this.soL < 0.02) { this.fL = this.f; this.tN = 0; } this.souffle = 0.2 + 0.8 * borne(fini(a.force, 0.6), 0, 1); this.lache = 0; this.finA = a.duree ? Math.round(borne(fini(a.duree, 0.4), 0.03, 30) * SR) : 0; }
      lacher(d) { this.souffle = 0; this.finA = 0; this.lache = Math.max(0.03, fini(d, 0.08)); } tenue() { return this.souffle > 0 || this.soL > 1e-3; }
      bloc(o, o2, n) {
        this.tN += n; if (this.finA) { this.finA -= n; if (this.finA <= 0) this.lacher(0.07); } const s0 = this.soL; this.soL += (this.souffle - this.soL) * kLisse(n, this.souffle > this.soL ? 0.014 : (this.lache || 0.07) * 0.45); if (!this.souffle && this.soL < 1e-3) this.soL = 0; const ds = (this.soL - s0) / n, t = this.tN / SR;
        this.grL += (this.grelot - this.grL) * kLisse(n, 0.03); const f0 = this.fL; this.fL += (this.f - this.fL) * kLisse(n, 0.010); if (Math.abs(this.f - this.fL) < 1e-4 * this.f) this.fL = this.f;
        this.dt += (alea() - this.dt) * kLisse(n, 0.03); this.der += (this.dt * 9 - this.der) * kLisse(n, 0.06); this.gv += (alea() * 0.35 - (this.gv - 1) * 0.12) * (n / 128) * 0.5; this.gv = borne(this.gv, 0.6, 1.5);
        const vit = DPI * (19 + 15 * this.soL) * this.gv / SR; this.vp += DPI * 5.6 * n / SR; const vb = this.vib * 28 * Math.sin(this.vp) * borne((t - 0.22) / 0.35, 0, 1), dep = -70 * Math.exp(-t / 0.028), mont = 26 * (this.soL - 0.6);
        const ct = vb + dep + mont * borne(this.vib + 0.2, 0, 1) * 0.4 + this.der, k1 = Math.pow(2, ct / 1200), dw = DPI * (this.fL - f0) * k1 / SR / n; let w = DPI * f0 * k1 / SR;
        const wb = DPI * Math.min(this.fL * 1.02, SR * 0.42) / SR, rb = Math.exp(-wb / 26), ba = 2 * rb * Math.cos(wb), bb = -rb * rb, bg = (1 - rb) * 2 * Math.sin(wb) * 6, chif = 0.9 * Math.exp(-t / 0.022), gr = this.grL; let x = this.x, y = this.y, n1 = this.n1, n2 = this.n2, bn = this.bn, gp = this.gp, lb = this.lb, crete = 0, bi = this.bi;
        const lim = 0.0045 * borne(this.fL / 900, 0.7, 2);
        for (let i = 0; i < n; i++) {
          const s = s0 + ds * i; bn = (bn + 1) & 65535; const b = BRUIT[bn]; gp += vit; let am = 1, wi = w; w += dw; if (gr > 0.001) { const c = Math.sin(gp), q = c > 0 ? c : 0; am = 1 - gr * 0.86 * q * q; wi *= 1 + gr * 0.020 * (c - 0.3); if (gp > DPI) { gp -= DPI; bi = 0.10 * gr * s; } }
          // le tuyau : rotation juste, entretenue par le souffle, bornée par sa propre amplitude ; le bruit y entre et la fait frémir
          const cible = s * am * (1 + 0.10 * b), r2 = x * x + y * y, g_ = 1 + lim * (cible * cible - r2) / (cible * cible + 0.02), c1 = 1 - wi * wi * 0.5 * (1 - wi * wi / 12), s1 = wi * (1 - wi * wi / 6 * (1 - wi * wi / 20)); const u = g_ * (c1 * x - s1 * y) + b * s * 0.004; y = g_ * (s1 * x + c1 * y); x = u;
          const nb = ba * n1 + bb * n2 + bg * b; n2 = n1; n1 = nb; lb += (b - lb) * 0.35; bi *= 0.93;
          let z = x + 0.12 * (x * x - y * y) + 0.10 * x * (x * x * 1.6 - y * y) * 0.8; z = z * 0.30 + (nb * (0.10 + 0.5 * chif) + (b - lb) * (0.010 + 0.05 * chif)) * s + bi * b; o[i] = z; const a = z < 0 ? -z : z; if (a > crete) crete = a;
        }
        this.x = x; this.y = y; this.n1 = n1; this.n2 = n2; this.bn = bn; this.gp = gp % DPI; this.lb = lb; this.bi = bi; this.env = Math.max(crete, this.env * 0.97); this.aff.bille = this.grL > 0.01 ? this.gp / DPI : 0; return crete;
      }
    }
    modeles.sifflet = Sifflet;
    /* ——————————————————————————————— la caisse de bois commune, la pièce, la sortie ——————————————————————————————— */
    const CAISSE = [[96, 6, .28, .28], [171, 7, .21, .18], [236, 8, .15, .20], [318, 9, .27, .21], [408, 11, .25, .33], [505, 12, .31, .23], [634, 13, .23, .33], [790, 14, .30, .21], [985, 15, .20, .28], [1250, 15, .20, .15], [1610, 14, .14, .20], [2170, 12, .17, .14], [2900, 9, .12, .16]];
    const nB = CAISSE.length, bA1 = new Float64Array(nB), bA2 = new Float64Array(nB), bG = new Float64Array(nB), bGG = new Float64Array(nB), bGD = new Float64Array(nB), by1 = new Float64Array(nB), by2 = new Float64Array(nB);
    CAISSE.forEach(([f, Q, a, b], i) => { const w = DPI * f / SR, r = Math.exp(-w / (2 * Q)); bA1[i] = 2 * r * Math.cos(w); bA2[i] = -r * r; bG[i] = (1 - r * r) * 0.5; bGG[i] = a * (i & 1 ? -1 : 1); bGD[i] = b * (i % 3 ? 1 : -1); });
    let bx1 = 0, bx2 = 0, boisVif = 0;

    const PIECES = { sec: { t: 0.25, g: 0, lp: 0.5, pre: 0.004, e: 0 }, atelier: { t: 1.25, g: 0.30, lp: 0.46, pre: 0.009, e: 0.5 }, salle: { t: 2.3, g: 0.34, lp: 0.42, pre: 0.018, e: 0.4 }, nef: { t: 4.6, g: 0.42, lp: 0.33, pre: 0.032, e: 0.28 } };
    let piece = PIECES.atelier, dose = 1, doseL = 1;
    const LG = [1511, 1783, 2069, 2423, 2801, 3299, 3853, 4523].map((x) => Math.round(x * SR / 48000)), RM = 8191, RT = LG.map(() => new Float64Array(RM + 1)), rl = new Float64Array(8), rg = new Float64Array(8);
    const PRE = new Float64Array(8192), DIF = [new Float64Array(1024), new Float64Array(1024), new Float64Array(1024)], DL = [211, 367, 557].map((x) => Math.round(x * SR / 48000)); let rw = 0; const rP = [0, 1.6, 3.1, 4.4], rV = [9, 17, 9, 1], rD = [0, 0, 0, 0]; let revVif = 0, rh = 0;
    const calcPiece = () => { for (let i = 0; i < 8; i++) rg[i] = Math.pow(10, -3 * LG[i] / (SR * piece.t)); }; calcPiece();
    const lire = (b, x) => { const i = Math.floor(x), f = x - i; return b[i & RM] * (1 - f) + b[(i + 1) & RM] * f; };
    const TAPS = [0.0043, 0.0091, 0.0137, 0.0193, 0.0261, 0.0337], TG = [.8, -.55, .5, -.42, .34, -.28];

    const eG = new Float64Array(BLOC), eD = new Float64Array(BLOC), eR = new Float64Array(BLOC), vG = new Float64Array(BLOC), vD = new Float64Array(BLOC);
    const LA = Math.round(0.0016 * SR), LM = 255, lG = new Float64Array(256), lD = new Float64Array(256); let lw = 0, lEnv = 0, lHold = 0, lGain = 1, rms = 0, cGain = 1;
    let hG = 0, hD = 0, hG1 = 0, hD1 = 0, vol = 1, volL = 1, sl1 = 0, sl2 = 0, sg1 = 0, sg2 = 0, creteSortie = 0, sG1 = 0, sD1 = 0;
    const kSub = 1 - Math.exp(-DPI * 105 / SR), kSh = 1 - Math.exp(-DPI * 150 / SR), kSl = 1 - Math.exp(-DPI * 520 / SR), kAir = 1 - Math.exp(-DPI * 7500 / SR), kHp = Math.exp(-DPI * 28 / SR);

    /* ——————————————————————————————— conduite des voix ——————————————————————————————— */
    const voix = new Map(), actives = []; let MAX = 28, plein = 0, volees = 0; const file = []; let maintenant = 0; const impacts = [];
    function reveiller(v, faible) {
      if (v.actif && !v.cede) return true;
      let vivantes = 0; for (const a of actives) if (!a.cede) vivantes++;
      if (vivantes >= MAX) {
        if (faible) return false; let pire = null, pn = Infinity;
        for (const a of actives) { if (a.cede || a === v) continue; const q = (a.niveau + 1e-5) * a.priorite * (a.tenue() ? 6 : 1) * (maintenant - a.depuis < SR * 0.05 ? 20 : 1); if (q < pn) { pn = q; pire = a; } }
        if (pire) { pire.cede = true; volees++; }
      }
      if (v.cede) v.cede = false; else { v.raz(); v.fondu = 1; v.neuf = true; } if (!v.actif) { v.actif = true; actives.push(v); } v.depuis = maintenant; return true;
    }
    function sympathiser(v) {   // les cordes au repos dont un partiel coïncide s'éveillent
      if (!v.f || !(v instanceof Corde)) return; let n = 0;
      for (const o of voix.values()) {
        if (o === v || !(o instanceof Corde) || !o.sympathie || o.lache || o.etouffe > 0.2 || (o.actif && !o.cede)) continue; if (n >= 6 || actives.length > MAX * 0.6) break;
        const r = v.f / o.f; let ok = false; for (let i = 1; i <= 5 && !ok; i++) { const k = Math.round(i * r) || 1; if (k <= 5 && Math.abs(i * r / k - 1) < 0.005) ok = true; }
        if (ok && reveiller(o, true)) { o.priorite = 0.3; n++; }
      }
    }
    function executer(m) {
      if (m.c === 'voix') { const K = modeles[m.modele]; if (!K) return; const v = new K(m.id); voix.set(m.id, v); v.genre = m.modele; if (v.creer) v.creer(m.r || {}); v.regler(m.r || {}); if (v.tenue()) { v.priorite = 1; reveiller(v); v.regler(m.r || {}); } return; }
      if (m.c === 'piece') { piece = PIECES[m.nom] || piece; if (m.dose != null) dose = borne(m.dose, 0, 2); calcPiece(); return; }
      if (m.c === 'volume') { vol = borne(m.v, 0, 1.5); return; }
      if (m.c === 'max') { MAX = m.n; let k = actives.filter((a) => !a.cede).length; while (k-- > MAX) { let pire = null; for (const a of actives) if (!a.cede && (!pire || a.niveau < pire.niveau)) pire = a; if (pire) pire.cede = true; } return; }
      if (m.c === 'silence') { file.length = 0; for (const a of voix.values()) { a.lacher(0.12); if (a.actif) a.cede = true; } return; }
      const v = voix.get(m.id); if (!v) return;
      if (m.c === 'attaque') { v.priorite = 1; reveiller(v); v.attaque(m.r || {}); v.commun(m.r || {}); sympathiser(v); }
      else if (m.c === 'regler') { v.regler(m.r || {}); if (!v.actif || v.cede) { if (v.tenue()) { v.priorite = 1; reveiller(v); v.regler(m.r || {}); sympathiser(v); } } }
      else if (m.c === 'lacher') { v.lacher(m.d); }
      else if (m.c === 'oublier') { v.lacher(0.05); if (v.actif) { v.cede = true; v.oubli = true; } else voix.delete(m.id); }
    }
    function commande(m) {
      if (Array.isArray(m)) { for (const x of m) commande(x); return; }
      const t = m.t == null ? -1 : Math.round(m.t * SR); if (t <= maintenant) { m.i = t; if (!file.length || t < 0) { executer(m); return; } }
      m.i = t; let k = file.length; while (k > 0 && file[k - 1].i > t) k--; file.splice(k, 0, m);
    }

    // un petit haut-parleur ne rend pas la fondamentale d'une lame grave : on lui en donne les harmoniques, tirés de la voix elle-même (pas du mélange)
    function epaissir(v, G, D, n) {
      const f = v.fL || v.f, p = borne((320 - f) / 150, 0, 1) * v.epais; if (!(p > 0)) return; const s = v.ep || (v.ep = new Float64Array(5)), k = 1 - Math.exp(-DPI * f * 1.1 / SR), rel = Math.exp(-1 / (SR * 2.2 / f)), a = 1.10 + 0.34 * borne((f - 80) / 200, 0, 1), q = Math.sqrt(a * a - 1), g_ = p * q * 0.42 / (a - q), kh = 1 - Math.exp(-DPI * f * 1.5 / SR); let l1 = s[0], l2 = s[1], e = s[2], h = s[3], h2 = s[4];
      for (let i = 0; i < n; i++) { l1 += ((G[i] + D[i]) * 0.5 - l1) * k; l2 += (l1 - l2) * k; const m = l2 < 0 ? -l2 : l2; e = m > e ? e + (m - e) * 0.2 : e * rel; let u = l2 / (e + 1e-7); if (u > 1) u = 1; const y = e * g_ * (1 / (a - u) - 1 / q); h += (y - h) * kh; const z = y - h; h2 += (z - h2) * kh; const x = (z - h2) * 1.6; G[i] += x; D[i] += x; }
      s[0] = l1; s[1] = l2; s[2] = e; s[3] = h; s[4] = h2;
    }

    function sousBloc(G, D, o, n) {
      eG.fill(0, 0, n); eD.fill(0, 0, n); eR.fill(0, 0, n); busBois.fill(0, 0, n); busSymp.fill(0, 0, n); let ns = 0;
      for (let k = actives.length - 1; k >= 0; k--) {
        const v = actives[k]; let crete = v.bloc(vG, vD, n); if (!(crete < 60)) { v.raz(); crete = 0; vG.fill(0, 0, n); vD.fill(0, 0, n); v.defaut = (v.defaut || 0) + 1; }
        if (v.epais) epaissir(v, vG, vD, n);
        v.niveau = Math.max(crete * v.volume, v.niveau * Math.exp(-n / (0.12 * SR)));
        const f0 = v.fondu; if (v.cede) v.fondu = Math.max(0, v.fondu - n / (0.03 * SR)); else if (v.fondu < 1) v.fondu = Math.min(1, v.fondu + n / (0.012 * SR)); const f1 = v.fondu;
        const p = (v.pan + 1) * PI / 4, tG = v.gain * v.volume * Math.cos(p) * 1.2, tD = v.gain * v.volume * Math.sin(p) * 1.2, tP = v.piece * v.gain * v.volume, kk = v.neuf ? 1 : kLisse(n, 0.015); v.neuf = false;
        const g0 = v.gG * 1, d0 = v.gD, p0 = v.gP; v.gG += (tG - v.gG) * kk; v.gD += (tD - v.gD) * kk; v.gP += (tP - v.gP) * kk;
        const a0 = (kk === 1 ? v.gG : g0) * f0, a1 = (v.gG * f1 - a0) / n, b0 = (kk === 1 ? v.gD : d0) * f0, b1 = (v.gD * f1 - b0) / n, c0 = (kk === 1 ? v.gP : p0) * f0, c1 = (v.gP * f1 - c0) / n;
        if (v.stereo) for (let i = 0; i < n; i++) { const x = vG[i], y = vD[i]; eG[i] += x * (a0 + a1 * i); eD[i] += y * (b0 + b1 * i); eR[i] += (x + y) * 0.5 * (c0 + c1 * i); }
        else if (v.bois) { const sb = 1.0 * v.bois; ns++; for (let i = 0; i < n; i++) { const x = vG[i], c = x * (c0 + c1 * i); eG[i] += x * (a0 + a1 * i) * 0.62; eD[i] += x * (b0 + b1 * i) * 0.62; busBois[i] += c * sb; busSymp[i] += x * f1; } }
        else for (let i = 0; i < n; i++) { const x = vG[i]; eG[i] += x * (a0 + a1 * i); eD[i] += x * (b0 + b1 * i); eR[i] += x * (c0 + c1 * i); }
        if (v.cede && v.fondu <= 0) { v.actif = false; v.cede = false; v.fondu = 1; v.niveau = 0; v.raz(); actives.splice(k, 1); if (v.oubli) voix.delete(v.id); }
        else if (crete < 1.6e-5 && !v.tenue()) { v.calme = (v.calme || 0) + n; if (v.calme > 0.06 * SR) { v.actif = false; v.niveau = 0; v.calme = 0; v.raz(); actives.splice(k, 1); if (v.oubli) voix.delete(v.id); } } else v.calme = 0;
      }
      busSympAvant.set(busSymp);
      // caisse
      if (ns || boisVif > 1e-7) {
        let m = 0; for (let j = 0; j < nB; j++) { const a1 = bA1[j], a2 = bA2[j], g_ = bG[j] * 3.4, gg = bGG[j], gd = bGD[j]; let y1 = by1[j], y2 = by2[j], x1 = bx1, x2 = bx2; for (let i = 0; i < n; i++) { const x = busBois[i], y = a1 * y1 + a2 * y2 + g_ * (x - x2) + 1e-20; x2 = x1; x1 = x; y2 = y1; y1 = y; eG[i] += y * gg; eD[i] += y * gd; if (j < 9) eR[i] += y * 0.22 * (j & 1 ? -1 : 1); } by1[j] = y1; by2[j] = y2; m += Math.abs(y1); if (j === nB - 1) { bx1 = x1; bx2 = x2; } }
        for (let i = 0; i < n; i++) eR[i] += busBois[i] * 0.30; boisVif = m;
      }
      // pièce : premières réflexions, diffusion, puis huit retards croisés
      doseL += (dose - doseL) * kLisse(n, 0.05); const pg = piece.g * doseL; let e2 = 0; for (let i = 0; i < n; i++) e2 += eR[i] * eR[i];
      if (pg > 0.001 && (e2 > 1e-14 || revVif > 1e-9)) {
        const pre = Math.round(piece.pre * SR), lp = 1 - piece.lp, eTot = piece.e, t0 = TAPS.map((x) => Math.round((x + piece.pre * 0.3) * SR)); for (let k = 0; k < 4; k++) { rP[k] += n / SR * [0.23, 0.37, 0.53, 0.71][k] * DPI; if (rP[k] > DPI) rP[k] -= DPI; const c = 9 + 8 * Math.sin(rP[k]); rD[k] = (c - rV[k]) / n; } let v0 = rV[0], v1 = rV[1], v2 = rV[2], v3 = rV[3]; const d0 = rD[0], d1 = rD[1], d2 = rD[2], d3 = rD[3]; 
        let maxi = 0; const [r0, r1, r2, r3, r4, r5, r6, r7] = RT, [L0, L1, L2, L3, L4, L5, L6, L7] = LG, [D0, D1, D2] = DIF, [Q0, Q1, Q2] = DL;
        for (let i = 0; i < n; i++) {
          rw = (rw + 1) & RM; PRE[rw] = eR[i] + 1e-20; let x = PRE[(rw - pre) & RM]; rh += (x - rh) * 0.02; x -= rh * 0.85;
          const er = PRE[(rw - t0[0]) & RM] * TG[0] + PRE[(rw - t0[2]) & RM] * TG[2] + PRE[(rw - t0[4]) & RM] * TG[4], er2 = PRE[(rw - t0[1]) & RM] * TG[1] + PRE[(rw - t0[3]) & RM] * TG[3] + PRE[(rw - t0[5]) & RM] * TG[5];
          const w = rw & 1023; let a = D0[(w - Q0) & 1023], y = x - 0.68 * a; D0[w] = y; x = a + 0.68 * y; a = D1[(w - Q1) & 1023]; y = x - 0.62 * a; D1[w] = y; x = a + 0.62 * y; a = D2[(w - Q2) & 1023]; y = x - 0.55 * a; D2[w] = y; x = a + 0.55 * y;
          v0 += d0; v1 += d1; v2 += d2; v3 += d3;
          const y0 = rl[0] += (r0[(rw - L0) & RM] - rl[0]) * lp, y1 = rl[1] += (r1[(rw - L1) & RM] - rl[1]) * lp, y2 = rl[2] += (r2[(rw - L2) & RM] - rl[2]) * lp, y3 = rl[3] += (r3[(rw - L3) & RM] - rl[3]) * lp, y4 = rl[4] += (lire(r4, rw - L4 + v0) - rl[4]) * lp, y5 = rl[5] += (lire(r5, rw - L5 + v1) - rl[5]) * lp, y6 = rl[6] += (lire(r6, rw - L6 + v2) - rl[6]) * lp, y7 = rl[7] += (lire(r7, rw - L7 + v3) - rl[7]) * lp;
          const s = (y0 + y1 + y2 + y3 + y4 + y5 + y6 + y7) * 0.25, xi = x * 0.35;
          r0[rw] = (y0 - s) * rg[0] + xi; r1[rw] = (y1 - s) * rg[1] - xi; r2[rw] = (y2 - s) * rg[2] + xi; r3[rw] = (y3 - s) * rg[3] + xi; r4[rw] = (y4 - s) * rg[4] - xi; r5[rw] = (y5 - s) * rg[5] + xi; r6[rw] = (y6 - s) * rg[6] - xi; r7[rw] = (y7 - s) * rg[7] - xi;
          const wg = y0 - y2 + y4 - y6 + 0.4 * (y1 + y3), wd = y1 - y3 + y5 - y7 + 0.4 * (y0 + y2); eG[i] += pg * (wg + er * eTot); eD[i] += pg * (wd + er2 * eTot); const q = wg < 0 ? -wg : wg; if (q > maxi) maxi = q;
        } revVif = maxi; rV[0] = v0; rV[1] = v1; rV[2] = v2; rV[3] = v3;
      }
      // sortie : grave rendu par ses harmoniques, compression lente, limiteur à anticipation, plafond doux
      const kV = kLisse(n, 0.03), v0 = volL; volL += (vol - volL) * kV; const dv = (volL - v0) / n, relL = Math.exp(-1 / (0.14 * SR)), kA = 1 - Math.exp(-4.2 / LA); let pic = 0, som = 0; const PRE_ = 0.8;
      for (let i = 0; i < n; i++) {
        const vv = (v0 + dv * i) * PRE_; let x = eG[i] * vv, y = eD[i] * vv;
        const m = (x + y) * 0.5; sl1 += (m - sl1) * kSub; sl2 += (sl1 - sl2) * kSub; const nl = sl2 * 3.2, u = nl / (1 + (nl < 0 ? -nl * 0.7 : nl * 1.6)); sg1 += (u - sg1) * kSh; sg2 += ((u - sg1) - sg2) * kSl; x += sg2 * 0.42; y += sg2 * 0.42;
        hG1 = kHp * (hG1 + x - hG); hG = x; x = hG1; hD1 = kHp * (hD1 + y - hD); hD = y; y = hD1;
        sG1 += (x - sG1) * kAir; x = sG1 + (x - sG1) * 0.72; sD1 += (y - sD1) * kAir; y = sD1 + (y - sD1) * 0.72;      // aigus adoucis
        som += x * x + y * y; x *= cGain; y *= cGain;
        const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, p = ax > ay ? ax : ay; if (p >= lEnv) { lEnv = p; lHold = LA + 24; } else if (lHold > 0) lHold--; else lEnv *= relL;
        const cib = lEnv > 0.82 ? 0.82 / lEnv : 1; lGain += (cib - lGain) * (cib < lGain ? kA : 0.002); lw = (lw + 1) & LM; lG[lw] = x; lD[lw] = y; x = lG[(lw - LA) & LM] * lGain; y = lD[(lw - LA) & LM] * lGain;
        let q = x < 0 ? -x : x; if (q > 0.86) { const t = (q - 0.86) / 0.1; q = 0.86 + 0.1 * t / (1 + t); x = x < 0 ? -q : q; } if (q > pic) pic = q; q = y < 0 ? -y : y; if (q > 0.86) { const t = (q - 0.86) / 0.1; q = 0.86 + 0.1 * t / (1 + t); y = y < 0 ? -q : q; } if (q > pic) pic = q;
        G[o + i] = x; D[o + i] = y;
      }
      rms += (som / (2 * n) - rms) * kLisse(n, som / (2 * n) > rms ? 0.05 : 0.35); const niv = Math.sqrt(rms), cc = niv > 0.14 ? Math.pow(0.14 / niv, 0.34) : 1; cGain += (cc - cGain) * kLisse(n, 0.06);
      creteSortie = Math.max(pic, creteSortie * Math.exp(-n / (0.3 * SR))); if (actives.length > plein) plein = actives.length;
    }

    function rendre(G, D, n, image0) {
      if (image0 != null) maintenant = image0; let o = 0;
      while (o < n) {
        while (file.length && file[0].i <= maintenant) executer(file.shift());
        let k = Math.min(BLOC, n - o); if (file.length) k = Math.max(1, Math.min(k, file[0].i - maintenant));
        sousBloc(G, D, o, k); o += k; maintenant += k;
      }
    }
    function photo() {   // ce que le dessin a besoin de savoir, environ 40 fois par seconde
      const v = []; for (const a of actives) { const e = { id: a.id, n: a.niveau }; const f = a.photo(); if (f) e.forme = f; if (a.bat != null) e.bat = a.bat; if (a.aff) e.aff = a.aff; v.push(e); }
      return { v, crete: creteSortie, actives: actives.length, plein, volees, impacts: impacts.splice(0), t: maintenant / SR, limite: lGain * cGain, defauts: 0 };
    }
    return { commande, rendre, photo, get actives() { return actives.length; }, voix };
  }

  const LU = g.LU = g.LU || {};
  LU.moteur = LU_MOTEUR;
  // le texte du module d'AudioWorklet, fabriqué à partir du même code
  LU.sourceProcesseur = () => 'const LU_MOTEUR = ' + LU_MOTEUR.toString() + `;
class LuProcesseur extends AudioWorkletProcessor {
  constructor() { super(); this.m = LU_MOTEUR(sampleRate); this.k = 0; this.ms = 0; this.bl = 0; this.port.onmessage = (e) => { try { this.m.commande(e.data); } catch (x) { this.port.postMessage({ erreur: String(x && x.message || x) }); } }; this.port.postMessage({ pret: true }); }
  process(entrees, sorties) {
    const s = sorties[0], G = s[0], D = s[1] || s[0]; const a = Date.now();
    try { this.m.rendre(G, D, G.length, currentFrame); } catch (x) { G.fill(0); D.fill(0); if (!this.dit) { this.dit = true; this.port.postMessage({ erreur: String(x && x.stack || x) }); } }
    this.ms += Date.now() - a; this.bl += G.length; this.k += G.length;
    if (this.k >= sampleRate / 40) { this.k = 0; const p = this.m.photo(); if (this.bl > sampleRate * 2) { p.charge = this.ms / 1000 / (this.bl / sampleRate); this.ms = 0; this.bl = 0; } this.port.postMessage(p); }
    return true;
  }
}
registerProcessor('lu-moteur', LuProcesseur);`;
  if (typeof module !== 'undefined' && module.exports) module.exports = LU;
})(typeof window !== 'undefined' ? window : globalThis);
