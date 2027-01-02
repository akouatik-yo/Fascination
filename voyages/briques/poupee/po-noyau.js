/* Poupée · le noyau, sans écran (globale PO) : le plan de la maison, les cadrages, la plongée sans fin, l'état partagé et son retard.
   La petite salle de jeu de la maison contient l'image de la salle elle-même, réduite : T(p) = K·p + décalage. La descente reboucle donc exactement. */
(function (r) {
  'use strict';
  const PO = r.PO = r.PO || {};
  /* Les cadrages sont des rectangles du plan de la façade, en mètres (u vers la droite, v en haut) : { cx, cy, w = demi-largeur }.
     L'image de la salle (I) a la forme de l'ouverture de la petite salle : T(I) = cette ouverture. Les mesures viennent du rendu (plan.json) ; celles-ci sont les mêmes, pour les essais sans lui. */
  PO.regler = (P) => {
    const boite = (p) => { const x = p.map((q) => q[0]), y = p.map((q) => q[1]); return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) }; };
    PO.plan = P; PO.K = P.k;
    PO.CASES = Object.entries(P.niches).map(([id, p]) => { const b = boite(p); return { id, ...b, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0, poly: p }; });
    const J = PO.case('jeu'); PO.JEU = { x: J.x - PO.K * P.image.c[0], y: J.y - PO.K * P.image.c[1], z: 0 };
  };
  PO.case = (id) => PO.CASES.find((c) => c.id === id);
  PO.T = (p) => [p[0] * PO.K + PO.JEU.x, p[1] * PO.K + PO.JEU.y];
  PO.salle = (a) => ({ cx: PO.plan.depart[0], cy: PO.plan.depart[1], z: 0, w: Math.min(PO.plan.image.w / 2, 2.45 * a) });
  PO.facade = (a) => ({ cx: 0, cy: 2.62, z: 0, w: Math.min(PO.salle(a).w * .86, Math.max(3.9, 2.02 * a)) });
  PO.piece = (id, a) => { const c = PO.case(id); return { cx: c.x, cy: c.y, z: 0, w: Math.max(c.w / 2, c.h / 2 * a) * (id === 'hall' ? 1.02 : 1.08) }; };
  PO.descendre = (f) => { const K = PO.K, J = PO.JEU; return { cx: f.cx * K + J.x, cy: f.cy * K + J.y, z: 0, w: f.w * K }; };
  PO.remonter = (f) => { const K = PO.K, J = PO.JEU; return { cx: (f.cx - J.x) / K, cy: (f.cy - J.y) / K, z: 0, w: f.w / K }; };
  const arc = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1 - .2], [(x0 + x1) / 2, y1], [x0, y1 - .2]];
  PO.regler({ k: .1333, image: { c: [0, 3], w: 10, h: 7.92 }, depart: [0, 2.75], niches: { salon: arc(-2.4, -1.07, .82, 1.88), jeu: arc(-2.407, -1.074, 1.99, 3.046), cuisine: arc(-2.4, -1.07, 3.16, 4.22), bibliotheque: arc(1.07, 2.4, .82, 1.88), cathedrale: arc(1.07, 2.4, 1.99, 3.05), bains: arc(1.07, 2.4, 3.16, 4.22), hall: arc(-.93, .93, .82, 3.97), chambre: arc(-2.05, -1.43, 4.1, 4.77), galerie: arc(1.32, 2.16, 4.1, 4.9), horloge: arc(-3.24, -2.8, 4.18, 4.6), observatoire: arc(-.73, .73, 4.22, 4.75), verriere: arc(2.55, 3.9, .91, 2.55) } });
  /* ce qui ne bouge pas avec les cadrages : la hauteur z reste nulle (un seul plan) */
  /* entre deux cadrages : la largeur en logarithme, le reste au prorata de la largeur (homothétie : la trajectoire d'un zoom exact) */
  PO.entre = (a, b, t) => {
    const w = a.w * Math.pow(b.w / a.w, t), m = Math.abs(b.w - a.w) < 1e-6 * a.w ? t : (w - a.w) / (b.w - a.w);
    return { cx: a.cx + (b.cx - a.cx) * m, cy: a.cy + (b.cy - a.cy) * m, z: a.z + (b.z - a.z) * m, w };
  };
  const lisse = (t) => t * t * (3 - 2 * t);

  /* ---- la visite : où l'on regarde et à quelle profondeur ---- */
  PO.Visite = class {
    constructor(aspect = 2) { this.a = aspect; this.prof = 0; this.f = PO.salle(aspect); this.ou = 'salle'; this.tr = null; this.plonge = 0; this.vit = 0; this.profMax = 0; }
    aspect(a) { if (a === this.a) return; this.a = a; if (!this.tr && !this.plonge) this.f = this.cadre(this.ou); }
    /* où l'on en est de la descente : 0 devant toute la salle, 1 dans la petite (la même chose) */
    u() { return Math.log(this.f.w / PO.salle(this.a).w) / Math.log(PO.K); }
    cadre(ou) { return ou === 'salle' ? PO.salle(this.a) : ou === 'facade' ? PO.facade(this.a) : PO.piece(ou, this.a); }
    /* ou : 'salle' (toute la petite salle), 'facade' (la maison), id d'une pièce ; 'jeu' mène au niveau d'en dessous */
    aller(ou, duree) {
      const b = ou === 'jeu' ? PO.descendre(PO.salle(this.a)) : this.cadre(ou), de = { ...this.f };
      this.tr = { de, b, t: 0, bosse: Math.max(0, Math.min(Math.hypot(b.cx - de.cx, b.cy - de.cy) / Math.max(de.w, b.w) - 1, (PO.salle(this.a).w * .8) / Math.max(de.w, b.w) - 1)), d: duree || Math.max(.9, Math.min(2.6, .55 + .75 * Math.abs(Math.log(b.w / de.w)) + .12 * Math.hypot(b.cx - de.cx, b.cy - de.cy) + .16 * Math.hypot(b.cx - de.cx, b.cy - de.cy) / Math.max(de.w, b.w))), ou };
      this.ou = ou; this.plonge = 0; this.vit = 0;
    }
    plonger(oui) { if (oui && this.ou !== 'salle' && this.ou !== 'facade' && this.ou !== 'jeu') return; this.plonge = oui ? 1 : 0; if (oui) this.tr = null; }
    /* un pas en arrière ; faux s'il n'y a plus rien derrière (on ressort de la maison) */
    reculer() {
      this.plonge = 0; this.vit = 0;
      if (this.ou === 'salle' && !this.tr && this.u() > .06) { this.aller('facade'); return true; }   // arrêté en pleine descente
      if (this.ou === 'salle') {
        if (this.prof === 0) return false;
        this.prof--; this.f = PO.descendre(this.f); this.aller('facade'); return true;
      }
      this.aller(this.ou === 'facade' ? 'salle' : 'facade'); return true;
    }
    boucler() {
      const s = PO.salle(this.a), K = PO.K, j = PO.descendre(s);
      if (this.f.w <= s.w * K * 1.0005 && Math.abs(this.f.cx - j.cx) < j.w * .25 && Math.abs(this.f.z - j.z) < .05) { this.f = PO.remonter(this.f); this.prof++; this.profMax = Math.max(this.profMax, this.prof); return true; }
      return false;
    }
    pas(dt) {
      let bouge = false;
      if (this.tr) {
        const T = this.tr; T.t = Math.min(1, T.t + dt / T.d); this.f = PO.entre(T.de, T.b, lisse(T.t)); if (T.bosse) this.f.w *= 1 + T.bosse * Math.sin(Math.PI * T.t); bouge = true; /* d'une pièce à l'autre : on se recule un peu */
        if (T.t >= 1) { this.tr = null; if (T.ou === 'jeu') { this.f = { ...T.b }; this.boucler(); this.f = PO.salle(this.a); this.ou = 'salle'; } }
      } else {
        this.vit += ((this.plonge ? .42 : 0) - this.vit) * (1 - Math.exp(-dt / .45));
        if (this.vit > .002) {
          /* la plongée d'un seul mouvement : on avance de u sur la droite d'homothétie, l'écart au chemin s'efface */
          const s = PO.salle(this.a), f = this.f, bout = PO.descendre(s), K = PO.K;
          let u = Math.log(f.w / s.w) / Math.log(K); const ch = PO.entre(s, bout, u), ex = (f.cx - ch.cx) / f.w, ey = (f.cy - ch.cy) / f.w, ez = (f.z - ch.z) / f.w, q = Math.exp(-dt / .5);
          u += this.vit * dt; const n = PO.entre(s, bout, u); this.f = { cx: n.cx + ex * q * n.w, cy: n.cy + ey * q * n.w, z: n.z + ez * q * n.w, w: n.w };
          if (u >= 1) { this.f = PO.remonter(this.f); this.prof++; this.profMax = Math.max(this.profMax, this.prof); }
          this.ou = 'salle'; bouge = true;
        }
      }
      return bouge;
    }
  };

  /* ---- ce qui se touche en petit arrive en grand : un seul état pour tous les niveaux, chacun le lit avec un petit retard ---- */
  PO.Etat = class {
    constructor(g) {
      g = g || {}; this.t = 0; this.v = { guirlande: g.guirlande ?? 1, sablier: 0, b0: g.b0 ?? 1, b1: g.b1 ?? 1, b2: g.b2 ?? 1, b3: g.b3 ?? 1, train: 0, secousse: 0 };
      this.hist = []; this.source = {}; this.ecoutes = []; this.tchou = 0; this.noter();
    }
    noter() { this.hist.push({ t: this.t, ...this.v }); while (this.hist.length > 2 && this.hist[1].t < this.t - 2.5) this.hist.shift(); }
    /* effet : 'bougie' (0..3), 'rideau', 'lustre', 'train', 'secousse' ; prof = niveau où le doigt l'a fait (0 = la vraie pièce) ; dehors : vient de l'hôte */
    effet(nom, val, prof = 0, dehors) {
      const v = this.v; let cle = nom;
      if (nom === 'bougie') { cle = 'b' + (val.i | 0); v[cle] = val.on === undefined ? 1 - v[cle] : (val.on ? 1 : 0); val = { i: val.i | 0, on: !!v[cle] }; }
      else if (nom === 'guirlande') { v.guirlande = val === undefined ? (v.guirlande > .5 ? 0 : 1) : +val; val = v.guirlande; }
      else if (nom === 'sablier') v.sablier = 1;
      else if (nom === 'train') { if (this.tchou > 0) return false; this.tchou = 1; }
      else if (nom === 'secousse') v.secousse = 1;
      else return false;
      this.source[cle] = prof; if (!dehors) for (const f of this.ecoutes) f(nom, val, prof); return true;
    }
    pas(dt) {
      const v = this.v; this.t += dt; v.sablier *= Math.exp(-dt / 2.2); if (v.sablier < .002) v.sablier = 0;
      if (this.tchou > 0) { this.tchou = Math.max(0, this.tchou - dt / 7); v.train = 1 - this.tchou; }
      v.secousse *= Math.exp(-dt / .45); if (v.secousse < .002) v.secousse = 0; this.noter();
    }
    lire(cle, prof) {
      const t = this.t - Math.min(1.4, .22 * Math.abs(prof - (this.source[cle] ?? 0))); const h = this.hist;
      for (let i = h.length - 1; i >= 0; i--) if (h[i].t <= t + 1e-6) return h[i][cle];
      return h[0][cle];
    }
    garder() { const v = this.v; return { b0: v.b0, b1: v.b1, b2: v.b2, b3: v.b3, guirlande: v.guirlande }; }
  };
  /* ce que fait le personnage : nos gestes, une demi-seconde plus tard */
  PO.Retard = class {
    constructor(s = .5) { this.s = s; this.t = 0; this.h = [[0, 0, 0, 0]]; }
    pas(dt, x, y, z) { this.t += dt; this.h.push([this.t, x, y, z]); while (this.h.length > 2 && this.h[1][0] < this.t - this.s - .2) this.h.shift(); const q = this.t - this.s; for (let i = this.h.length - 1; i >= 0; i--) if (this.h[i][0] <= q) return this.h[i].slice(1); return this.h[0].slice(1); }
  };
  /* trois niveaux plus bas, à peine quelque chose : la profondeur absolue choisit le détail */
  PO.variante = (d) => (d < 3 ? '' : ['regard', 'bleue', 'chat', 'rosace', 'chaussette'][(d - 3) % 5]);
  if (typeof module !== 'undefined') module.exports = PO;
})(typeof window !== 'undefined' ? window : globalThis);
