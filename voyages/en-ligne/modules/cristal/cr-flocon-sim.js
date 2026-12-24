/* Le Cristal · le flocon : la croissance (agent A). Aucun dessin ici.
   Automate hexagonal de C. A. Reiter (2005), d'après l'adaptation de snowflake-grower (Olivier Giulieri, MIT, voir
   LICENCES.txt) : une cellule réceptive (glace, ou voisine de la glace) garde son eau et gagne γ ; les autres
   diffusent (α) sur sept cellules ; à 1 elle gèle. Le seuil propre à chaque cellule vient de la graine : les six bras
   se ressemblent sans être des copies. S'y ajoutent :
   - les facettes : une face plane accroche plus mal la vapeur qu'une marche ou un creux (c'est l'idée des seuils
     d'attache de Gravner et Griffeath, 2006) ; sans cela l'automate ne fait que des fougères ;
   - la météo d'un voyage (température, sursaturation) → β, γ, α ; le rayon du cristal date les couches ;
   - la couche limite : au-delà de quelques cellules des pointes, l'air est celui de la couche traversée (dans la version
     d'origine il ne changeait qu'au bord lointain de la grille, et dessiner le ciel n'avait presque pas d'effet) ;
   - le journal : pas de naissance de chaque cellule, et météo de chaque pas ; instantanés pour rejouer un jumeau.
   CR.floconNoyau est une fabrique sans dépendance : son texte est recopié dans un travailleur. */
(function (CR) {
  'use strict';

  CR.floconNoyau = function floconNoyau() {
    const C = 236, N = 2 * C + 1, R = 232, BUT = 206, TOTAL = N * N, SQ3 = Math.sqrt(3) / 2;
    const DIR = [1, -1, N, -N, 1 - N, N - 1];
    const borne = (v, a, b) => (v < a ? a : v > b ? b : v), mele = (a, b, t) => a + (b - a) * t;
    const dist = new Float32Array(TOTAL);
    for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) dist[r * N + q] = Math.hypot(q - C + (r - C) / 2, (r - C) * SQ3);

    function alea(graine) {
      let a = graine >>> 0 || 1;
      return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    /* ── (température, sursaturation) → β, γ, facette. Ce que dit le diagramme de Nakaya, pour des formes plates :
       peu de vapeur → plaque nue ; davantage → plaque à secteurs ; beaucoup → étoile, puis fougère. Vers −15 °C il faut
       peu de vapeur pour ramifier ; vers −2 °C et sous −18 °C il en faut bien plus. ── */
    const SEUILS = [[-1, 110], [-2, 105], [-4, 140], [-5.5, 170], [-8, 130], [-10, 95], [-12.5, 70], [-14.5, 58], [-16, 72], [-18, 105], [-22, 130]];
    const FORMES = [[0, 0.50, 0.0070, 3], [0.3, 0.80, 0.0030, 3], [0.6, 0.52, 0.0010, 0.4], [0.75, 0.45, 0.0006, 0], [1, 0.60, 0.0004, 0.35]];
    const COLONNES = [-8, -3.5];      // domaine des colonnes : hors d'un modèle plan, l'interface le signale
    function ramure(T, sigma) {
      let i = 1; while (i < SEUILS.length - 1 && T < SEUILS[i][0]) i++;
      const a = SEUILS[i - 1], b = SEUILS[i];
      return borne(sigma / mele(a[1], b[1], borne((T - a[0]) / (b[0] - a[0]), 0, 1)), 0, 1);
    }
    function regime(T, sigma) {
      const x = ramure(T, sigma); let i = 1; while (i < FORMES.length - 1 && x > FORMES[i][0]) i++;
      const a = FORMES[i - 1], b = FORMES[i], t = (x - a[0]) / (b[0] - a[0]);
      return { beta: mele(a[1], b[1], t), gamma: Math.exp(mele(Math.log(a[2]), Math.log(b[2]), t)), facette: mele(a[3], b[3], t), alpha: 1 };
    }
    function decrire(T, sigma) {
      if (T > COLONNES[0] && T < COLONNES[1]) return 'colonnes';
      const x = ramure(T, sigma); return x < 0.16 ? 'plaque' : x < 0.48 ? 'secteurs' : x < 0.86 ? 'etoile' : 'fougere';
    }

    /* ── météo : deux courbes de points { t: 0..1, v } ── */
    const point = (pts, f) => {
      if (f <= pts[0].t) return pts[0].v;
      for (let i = 1; i < pts.length; i++) if (f <= pts[i].t) { const a = pts[i - 1], b = pts[i]; return mele(a.v, b.v, (f - a.t) / Math.max(1e-9, b.t - a.t)); }
      return pts[pts.length - 1].v;
    };
    const meteoLire = (m, f) => ({ T: point(m.temp, f), sigma: point(m.vap, f) });

    /* ── le moteur ── */
    function Moteur(o) {
      this.graine = o.graine >>> 0; this.meteo = o.meteo; this.total = o.total || 60000; this.force = o.force || null;
      this.marge = o.marge || 16;
      this.s = new Float32Array(TOTAL); this.u = new Float32Array(TOTAL);
      this.gel = new Uint8Array(TOTAL); this.rec = new Uint8Array(TOTAL);
      this.ne = new Int32Array(TOTAL); this.seuil = new Float32Array(TOTAL);
      const h = alea(this.graine), ecart = o.ecart == null ? 0.012 : o.ecart;
      for (let i = 0; i < TOTAL; i++) this.seuil[i] = 1 - ecart / 2 + h() * ecart;
      this.journal = [];      // par pas : phase, T, σ (3 nombres)
      this.gestes = o.gestes || [];      // [pas, x, y, rayon, force, sec] : le doigt fait partie du passé, un jumeau le rejoue
      this.germer();
    }
    Moteur.prototype = {
      germer() {
        const w = meteoLire(this.meteo, 0), p = this.regime(w, 0);
        this.s.fill(p.beta); this.u.fill(0); this.gel.fill(0); this.rec.fill(0); this.ne.fill(-1);
        this.pas = 0; this.ig = 0; this.rayon = 0; this.nombre = 0; this.fini = false; this.air = Object.assign({}, w, p); this.journal.length = 0;
        const i = C * N + C; this.s[i] = 1.05; this.geler(i);
      },
      regime(w, f) { return this.force ? this.force(f, w) : regime(w.T, w.sigma); },
      geler(i) {
        this.gel[i] = 1; this.ne[i] = this.pas; this.nombre++; this.rec[i] = 1;
        for (let k = 0; k < 6; k++) this.rec[i + DIR[k]] = 1;
        if (dist[i] > this.rayon) this.rayon = dist[i];
      },
      phase() { return borne(Math.max(this.rayon / BUT, this.pas / this.total), 0, 1); },
      avancer() {
        if (this.fini) return false;
        while (this.ig < this.gestes.length && this.gestes[this.ig][0] <= this.pas) { const g = this.gestes[this.ig++]; if (g[0] === this.pas) this.souffler(g[1], g[2], g[3], g[4], g[5]); }
        const f = this.phase(), w = meteoLire(this.meteo, f), p = this.regime(w, f);
        this.air = { T: w.T, sigma: w.sigma, beta: p.beta, gamma: p.gamma, alpha: p.alpha };
        this.journal.push(f, w.T, w.sigma);
        const { s, u, rec, gel, seuil } = this, g = p.gamma, fa = p.facette || 0, k = p.alpha / 2, beta = p.beta;
        // couche limite : l'air de la couche traversée commence à `marge` cellules des pointes
        const rc = Math.min(R, this.rayon + this.marge), re = Math.min(R + 2, rc + 3), rc2 = rc * rc, re2 = re * re;
        const r0 = Math.ceil(C - re / SQ3), r1 = Math.floor(C + re / SQ3);
        for (let r = Math.max(1, r0); r <= Math.min(N - 2, r1); r++) {
          const y = (r - C) * SQ3, demi = Math.sqrt(Math.max(0, re2 - y * y)), m = C - (r - C) / 2;
          const a = Math.max(1, Math.ceil(m - demi)), b = Math.min(N - 2, Math.floor(m + demi)), L = r * N;
          const d2 = rc2 - y * y, dd = d2 > 0 ? Math.sqrt(d2) : -1;
          for (let q = a; q <= b; q++) { const i = L + q, x = q - m; if (x > dd || x < -dd) { s[i] = beta; u[i] = beta; } else u[i] = rec[i] ? 0 : s[i]; }
        }
        const nes = [];
        for (let r = Math.max(1, Math.ceil(C - rc / SQ3)); r <= Math.min(N - 2, Math.floor(C + rc / SQ3)); r++) {
          const y = (r - C) * SQ3, demi = Math.sqrt(Math.max(0, rc2 - y * y)), m = C - (r - C) / 2, L = r * N;
          const a = L + Math.max(1, Math.ceil(m - demi)), b = L + Math.min(N - 2, Math.floor(m + demi));
          for (let i = a; i <= b; i++) {
            const c = u[i], n = c + k * ((c + u[i + 1] + u[i - 1] + u[i + N] + u[i - N] + u[i + 1 - N] + u[i + N - 1]) / 7 - c);
            if (rec[i]) {
              const v = s[i] + g * seuil[i] + n; s[i] = v;
              // une face plane (1 ou 2 voisines de glace) accroche plus mal qu'un creux ou une marche : les facettes naissent là
              if (v >= seuil[i] && !gel[i]) { const v6 = gel[i + 1] + gel[i - 1] + gel[i + N] + gel[i - N] + gel[i + 1 - N] + gel[i + N - 1]; if (v >= seuil[i] * (v6 < 3 ? 1 + fa : v6 === 3 ? 1 + 0.25 * fa : 1)) nes.push(i); }
            } else s[i] = n;
          }
        }
        this.pas++;
        for (let j = 0; j < nes.length; j++) this.geler(nes[j]);
        if (this.rayon >= BUT || this.pas > this.total * 1.1) this.fini = true;
        return true;
      },
      /* le doigt : raréfie ou apporte la vapeur, en cellules (x, y) autour du germe */
      souffler(x, y, rayon, force, sec) {
        const rr = y / SQ3, qq = x - rr / 2, e = Math.ceil(rayon * 1.3);
        for (let r = Math.max(1, Math.floor(rr) + C - e); r <= Math.min(N - 2, Math.ceil(rr) + C + e); r++) for (let q = Math.max(1, Math.floor(qq) + C - e); q <= Math.min(N - 2, Math.ceil(qq) + C + e); q++) {
          const i = r * N + q; if (this.gel[i]) continue;
          const d = Math.hypot(q - C + (r - C) / 2 - x, (r - C) * SQ3 - y) / rayon; if (d >= 1) continue;
          const c = Math.cos(d * Math.PI / 2) * force;
          this.s[i] = sec ? this.s[i] * Math.exp(-1.15 * c) : Math.min(1.7, this.s[i] + 0.11 * c);
        }
      },
      /* une cellule racontée : naissance, météo du moment, épaisseur du modèle */
      lire(x, y) {
        const rr = y / SQ3, q = Math.round(x - rr / 2) + C, r = Math.round(rr) + C, i = r * N + q;
        if (q < 0 || r < 0 || q >= N || r >= N || !this.gel[i]) return null;
        const p = this.ne[i], j = Math.max(0, Math.min(p, this.journal.length / 3 - 1)) * 3;
        return { pas: p, phase: this.journal[j] || 0, T: this.journal[j + 1], sigma: this.journal[j + 2], rayon: dist[i], eau: this.s[i] };
      },
      /* les cellules pour l'image : quatre nombres de 16 bits (présence, hauteur, naissance, réserve) */
      cellules(out) {
        const { s, gel, rec, ne, seuil } = this, fa = this.air.facette || 0, j = this.journal, bord = this.rayon + 4;
        const r0 = Math.max(1, Math.floor(C - bord / SQ3)), r1 = Math.min(N - 2, Math.ceil(C + bord / SQ3)), pas = Math.max(1, this.pas);
        for (let i = r0 * N, o = i * 4; i < (r1 + 1) * N; i++, o += 4) {
          if (gel[i]) {
            const p = ne[i];
            out[o] = 65535; out[o + 1] = Math.min(1, (1.2 * Math.log(1 + Math.max(0, s[i] - 1)) + 0.9 * Math.sqrt((pas - p) / pas)) / 5) * 65535;
            out[o + 2] = p ? j[(p < j.length / 3 ? p : j.length / 3 - 1) * 3] * 65535 : 0; out[o + 3] = 0;
          } else {
            let v = 0;
            if (rec[i]) { const v6 = gel[i + 1] + gel[i - 1] + gel[i + N] + gel[i - N] + gel[i + 1 - N] + gel[i + N - 1]; v = Math.min(1, s[i] / (seuil[i] * (v6 < 3 ? 1 + fa : v6 === 3 ? 1 + 0.25 * fa : 1))); }
            out[o] = v * v * 45000; out[o + 1] = out[o + 2] = out[o + 3] = 0;
          }
        }
        return [r0, r1];
      },
      /* l'état, serré en octets : de quoi reprendre la croissance et relire le journal */
      serrer() {
        const bord = Math.min(R, this.rayon + this.marge + 4); let n = 0;
        for (let i = 0; i < TOTAL; i++) if (dist[i] <= bord) n++;
        const o = new Uint8Array(n * 3);
        for (let i = 0, k = 0, d = 0; i < TOTAL; i++) if (dist[i] <= bord) {
          const s = this.s[i], p = this.gel[i] ? this.ne[i] + 1 : 0, e = (p - d) & 65535; d = p;
          o[k] = this.gel[i] ? Math.round(borne(Math.log(1 + Math.max(0, s - 1)) / 5, 0, 1) * 255) : Math.round(borne(s / (this.rec[i] ? 4 : 1), 0, 1) * 255);
          o[n + k] = e >> 8; o[2 * n + k] = e & 255; k++;
        }
        return { bord, pas: this.pas, octets: o };
      },
      desserrer(e) {
        const n = e.octets.length / 3, o = e.octets, beta = this.air.beta; let k = 0, d = 0;
        this.s.fill(beta); this.gel.fill(0); this.rec.fill(0); this.ne.fill(-1); this.nombre = 0; this.rayon = 0; this.pas = e.pas;
        const naissances = new Float32Array(e.pas + 1);
        for (let i = 0; i < TOTAL && k < n; i++) if (dist[i] <= e.bord) {
          d = (d + (o[n + k] << 8) + o[2 * n + k]) & 65535; const v = o[k++] / 255;
          if (d) { this.gel[i] = 1; this.ne[i] = d - 1; this.nombre++; this.s[i] = Math.exp(v * 5); if (dist[i] > this.rayon) this.rayon = dist[i]; if (dist[i] > naissances[d - 1]) naissances[d - 1] = dist[i]; } else this.s[i] = v;
        }
        for (let i = N; i < TOTAL - N; i++) if (this.gel[i]) { this.rec[i] = 1; for (let q = 0; q < 6; q++) this.rec[i + DIR[q]] = 1; }
        for (let i = 0; i < TOTAL; i++) if (this.rec[i] && !this.gel[i]) this.s[i] *= 4;
        // le journal se relit dans les naissances : le rayon atteint à chaque pas donne la phase, la phase donne l'air
        this.journal.length = 0; let ray = 0;
        for (let p = 0; p < e.pas; p++) { if (naissances[p] > ray) ray = naissances[p]; const f = borne(Math.max(ray / BUT, p / this.total), 0, 1), w = meteoLire(this.meteo, f); this.journal.push(f, w.T, w.sigma); }
        this.ig = 0; while (this.ig < this.gestes.length && this.gestes[this.ig][0] < this.pas) this.ig++;
        this.fini = this.rayon >= BUT; const f = this.phase(), w = meteoLire(this.meteo, f); this.air = Object.assign({}, w, this.regime(w, f));
      },
      empreinte() { let h = 0x811c9dc5; for (let i = 0; i < TOTAL; i += 7) { h ^= this.gel[i] * 131 + Math.round(borne(this.s[i], 0, 3) * 40); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); },
      /* instantané exact, limité à la zone vivante (au-delà, l'air est celui de la couche) */
      zone(bord) { const z = []; for (let i = 0; i < TOTAL; i++) if (dist[i] <= bord) z.push(i); return Uint32Array.from(z); },
      instantane() {
        const z = this.zone(Math.min(R + 3, this.rayon + this.marge + 4)), s = new Float32Array(z.length), ne = new Int32Array(z.length);
        for (let k = 0; k < z.length; k++) { s[k] = this.s[z[k]]; ne[k] = this.gel[z[k]] ? this.ne[z[k]] : -1; }
        return { pas: this.pas, phase: this.phase(), z, s, ne, journal: Float32Array.from(this.journal) };
      },
      reprendre(e) {
        this.s.fill(this.air.beta); this.u.fill(0); this.gel.fill(0); this.rec.fill(0); this.ne.fill(-1); this.rayon = 0; this.nombre = 0;
        for (let k = 0; k < e.z.length; k++) { const i = e.z[k]; this.s[i] = e.s[k]; if (e.ne[k] >= 0) { this.gel[i] = 1; this.ne[i] = e.ne[k]; this.nombre++; if (dist[i] > this.rayon) this.rayon = dist[i]; } }
        for (let i = N; i < TOTAL - N; i++) if (this.gel[i]) { this.rec[i] = 1; for (let k = 0; k < 6; k++) this.rec[i + DIR[k]] = 1; }
        this.pas = e.pas; this.journal = Array.from(e.journal); this.fini = this.rayon >= BUT; this.ig = 0;
        while (this.ig < this.gestes.length && this.gestes[this.ig][0] < this.pas) this.ig++;
        const f = this.phase(), w = meteoLire(this.meteo, f); this.air = Object.assign({}, w, this.regime(w, f));
      }
    };

    /* ── la boucle : dans le travailleur, ou dans la page en repli. On demande une allure en « part du voyage par
       seconde » ; elle avance en temps réel, bornée par un budget de calcul, et n'accumule jamais de retard.
       Deux flocons au plus : le sien (0) et son jumeau (1), rejoué depuis un instantané avec un autre air. ── */
    function boucle(poster, budget) {
      let A = null, J = null, F = null, allure = 0, gen = 0, minuteur = 0, prec = 0, serre = 0, mort = false, veille = false, doigts = [], attente = null, pose = [];
      const libres = [new Uint16Array(TOTAL * 4), new Uint16Array(TOTAL * 4), new Uint16Array(TOTAL * 4)];
      const coureur = (m, qui) => ({ m, qui, dette: 0, cout: 12000, phase0: m.phase(), pas0: m.pas, sale: true, poste: 0 });
      function courir(c, al, dt, fin, jusqu) {
        const m = c.m;
        // la phase avance par couronnes : on compte en pas, au nombre de pas que coûte la couronne en cours
        // (une facette avance dix fois moins vite qu'une branche)
        c.dette = Math.min(c.dette + al * dt * c.cout, al * 0.4 * c.cout + 8);
        while (c.dette >= 1 && !m.fini && m.phase() <= jusqu && Date.now() < fin) for (let k = 0; k < 8 && c.dette >= 1 && !m.fini; k++) {
          if (c.qui === 0 && doigts.length && m.pas % 4 === 0) for (const d of doigts) m.gestes.push([m.pas, d.x, d.y, d.r, d.f, d.sec ? 1 : 0]);
          m.avancer(); c.dette--; c.sale = true; if (c.qui === 0 && exact) garder(m);
          const f = m.phase(); if (f > c.phase0) { c.cout += ((m.pas - c.pas0) / (f - c.phase0) - c.cout) * 0.35; c.phase0 = f; c.pas0 = m.pas; } else c.cout = Math.max(c.cout, (m.pas - c.pas0) * BUT * 0.8);
        }
      }
      function montrer(c) {
        // une croissance lente n'a pas besoin de dix images par seconde : chacune coûte au dessin
        const t = Date.now(); if (!c || !c.sale || !libres.length || t - c.poste < (allure > 0.02 || (J && c === J && !J.la) ? 95 : allure > 0.006 ? 140 : 230)) return;
        const o = libres.pop(), m = c.m; o.fill(0); const l = m.cellules(o); c.poste = t; c.sale = false;
        poster({ type: 'image', gen, qui: c.qui, cellules: o, lignes: l, phase: m.phase(), rayon: m.rayon, pas: m.pas, fini: m.fini, air: m.air }, [o.buffer]);
      }
      /* les instantanés du passé, tous les 1/16 de voyage. Un flocon rouvert n'en a pas (son état a été arrondi) :
         on le refait pousser à part, exactement, le temps que la main dessine le ciel. */
      let exact = false;
      function garder(m) { const n = Math.floor(m.phase() * 16); if (n > (pose.length ? Math.floor(pose[pose.length - 1].phase * 16) : -1)) pose.push(m.instantane()); }
      function preparer(fin) {
        const m = F.m; while (Date.now() < fin && m.pas < A.m.pas && !m.fini) { for (let k = 0; k < 8 && m.pas < A.m.pas && !m.fini; k++) { m.avancer(); garder(m); } }
        if (m.pas >= A.m.pas || m.fini) { A.m = m; A.sale = true; F = null; exact = true; poster({ type: 'pret', gen }); if (attente) jumeau(attente); }
      }
      function lancer() { if (exact || F || !A) return; pose = []; F = { m: new Moteur({ graine: A.m.graine, meteo: A.m.meteo, gestes: A.m.gestes }) }; garder(F.m); }
      function jumeau(e) {
        if (!exact) { attente = e; lancer(); return; }
        attente = null; let s = pose[0]; for (const x of pose) if (x.phase <= e.depuis) s = x;
        const m = new Moteur({ graine: A.m.graine, meteo: e.meteo, gestes: A.m.gestes.filter((g) => g[0] < A.m.pas) }); if (s) m.reprendre(s);
        J = coureur(m, 1); J.la = false; prec = Date.now();
      }
      function tour() {
        if (mort) return; minuteur = setTimeout(tour, 33);
        const t = Date.now(), dt = Math.min(0.3, (t - prec) / 1000); prec = t; if (!A || veille) return;
        const fin = t + budget;
        if (F) preparer(t + budget * (attente ? 1.2 : 0.8));
        if (J && !J.la) { courir(J, 0.07, dt, fin, A.m.phase() - 1e-6); if (J.m.fini || J.m.phase() >= A.m.phase()) { J.la = true; J.dette = A.dette = 0; } }
        else if (allure > 0 && !attente) { courir(A, allure, dt, fin, 2); if (J) courir(J, allure, dt, fin, A.m.fini ? 2 : A.m.phase()); }
        montrer(A); montrer(J);
        if (t - serre > 5000 && !F && A.serre !== A.m.pas) { serre = t; poser(); }
      }
      function poser(id) { A.serre = A.m.pas; const o = A.m.serrer(); poster({ type: 'etat', id, gen, graine: A.m.graine, meteo: A.m.meteo, gestes: A.m.gestes, phase: A.m.phase(), etat: o }); }
      function recevoir(e) {
        if (e.type === 'semer') {
          gen = e.gen; const m = new Moteur({ graine: e.graine, meteo: e.meteo, gestes: e.gestes || [] }); if (e.etat) m.desserrer(e.etat);
          A = coureur(m, 0); J = F = attente = null; pose = []; exact = !e.etat; if (exact) garder(m); allure = e.allure || 0; doigts = []; prec = Date.now(); serre = prec - 3500; montrer(A);
        } else if (e.type === 'allure') allure = e.v;
        else if (e.type === 'veille') { veille = e.oui; prec = Date.now(); if (veille && A && !F) poser(); }
        else if (e.type === 'doigts') doigts = e.liste;
        else if (e.type === 'meteo' && A) { A.m.meteo = e.meteo; if (F) F.m.meteo = e.meteo; if (J) J.m.meteo = e.meteo; }
        else if (e.type === 'preparer') lancer();
        else if (e.type === 'jumeau' && A) { J = null; jumeau(e); }
        else if (e.type === 'finJumeau') { if (e.garder && J) { A = J; A.qui = 0; A.sale = true; A.serre = -1; serre = 0; pose = pose.filter((x) => x.phase <= e.depuis); if (!pose.length) exact = false; } J = attente = null; }
        else if (e.type === 'rendre') libres.push(e.cellules);
        else if (e.type === 'lire' && A) poster({ type: 'lu', id: e.id, r: (e.qui && J ? J : A).m.lire(e.x, e.y) });
        else if (e.type === 'etat' && A) poser(e.id);
      }
      prec = Date.now(); minuteur = setTimeout(tour, 5);
      return { handle: recevoir, stop() { mort = true; clearTimeout(minuteur); } };
    }
    return { N, C, R, BUT, TOTAL, SQ3, DIR, COLONNES, dist, alea, ramure, regime, decrire, meteoLire, Moteur, boucle };
  };

  /* ── les voyages : chaque couche [part du chemin, température, sursaturation] ── */
  const couches = (l) => { const temp = [], vap = []; let a = 0; for (const [b, T, v] of l) { for (const t of [a, b]) { temp.push({ t, v: T }); vap.push({ t, v }); } a = b + 0.014; } return { temp, vap }; };
  CR.floconVoyages = {
    couches,
    liste: [
      { id: 'voyage', nom: 'La lettre du nuage', phrase: 'Six couches d’air, six écritures.', graine: 42, meteo: couches([[0.08, -15, 5], [0.35, -14.5, 40], [0.38, -15, 5], [0.7, -14.5, 42], [0.73, -15, 5], [1, -14.5, 42]]) },
      { id: 'dentelle', nom: 'La rosace', phrase: 'Plaque, branches, plaque encore : une écriture serrée.', graine: 11, meteo: couches([[0.2, -15, 4], [0.45, -14.5, 44], [0.57, -15, 6], [0.83, -14.5, 46], [1, -15, 5]]) },
      { id: 'plaque', nom: 'Plaque', phrase: 'Un air presque sec, vers −15 °C : une vitre à six côtés.', graine: 4, meteo: couches([[1, -15.5, 4]]) },
      { id: 'secteurs', nom: 'Plaque à secteurs', phrase: 'Un peu plus de vapeur : six éventails.', graine: 9, meteo: couches([[1, -15, 17]]) },
      { id: 'etoile', nom: 'Étoile', phrase: '−14,5 °C et beaucoup de vapeur : les pointes partent devant.', graine: 7, meteo: couches([[0.1, -14.5, 6], [1, -14.5, 42]]) },
      { id: 'fougere', nom: 'Fougère', phrase: 'Air saturé : chaque branche se couvre de rameaux.', graine: 21, meteo: couches([[0.06, -15, 20], [1, -14.5, 60]]) }
    ],
    surprise(graine) {
      const h = CR.floconNoyau ? CR.floconVoyages.alea(graine) : Math.random, l = []; let a = 0, sec = h() < 0.7;
      while (a < 0.97) { a = Math.min(1, a + (sec ? 0.08 + h() * 0.14 : 0.14 + h() * 0.22)); if (a > 0.9) a = 1; const T = sec ? -13 - h() * 6 : -12.5 - h() * 3.5; l.push([a, T, sec ? 3 + h() * 14 : (36 + h() * 20)]); sec = !sec; }
      return couches(l);
    },
    alea(graine) { let a = graine >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  };
})(typeof window !== 'undefined' ? window.CR : (globalThis.CR = globalThis.CR || {}));
