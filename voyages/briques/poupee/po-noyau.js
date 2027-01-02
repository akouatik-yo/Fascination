/* Poupée · le noyau, sans écran (globale PO) : le plan de la maison, les cadrages, la plongée sans fin, l'état partagé et son retard.
   Une « pièce » est une boîte de 8 × 4,5 × 5 (x centré, y depuis le sol, z de 0 à −5). La salle de jeu est cette boîte ; la maison qu'elle contient
   a pour pièces la même boîte réduite K fois : T(p) = K·p + CASE. Une image dans la petite salle est donc exactement la grande : la plongée reboucle. */
(function (r) {
  'use strict';
  const PO = r.PO = r.PO || {};
  const K = PO.K = 1 / 8, ZM = PO.ZM = -3.4;   // plan de la façade de la maison
  /* les pièces : [id, x, rang, sorte] ; sorte = vue du manoir (vraie pièce), 'jeu' (la boucle) ou petite scène */
  PO.CASES = [
    ['cathedrale', -2.2, 0, 'vraie'], ['salon', -1.1, 0, 'vraie'], ['hall', 0, 0, 'vraie'], ['bibliotheque', 1.1, 0, 'vraie'], ['verriere', 2.2, 0, 'vraie'],
    ['jeu', -1.1, 1, 'jeu'], ['galerie', 0, 1, 'volume'], ['chambre', 1.1, 1, 'volume'],
    ['bains', -1.1, 2, 'volume'], ['horloge', 0, 2, 'volume'], ['cuisine', 1.1, 2, 'volume'], ['observatoire', -2.2, 2, 'volume'],
  ].map(([id, x, rang, sorte]) => ({ id, x, y: .55 + rang * .62, z: ZM, sorte }));
  PO.case = (id) => PO.CASES.find((c) => c.id === id);
  PO.JEU = PO.case('jeu');
  PO.T = (p) => [p[0] * K + PO.JEU.x, p[1] * K + PO.JEU.y, p[2] * K + PO.JEU.z];
  /* un cadrage : le rectangle (centre cx, cy, demi-largeur w) du plan z que l'écran doit montrer exactement */
  PO.salle = (a) => ({ cx: 0, cy: 2.25, z: 0, w: Math.min(4, 2.25 * a) });
  PO.facade = (a) => ({ cx: 0, cy: 1.98, z: ZM, w: Math.min(PO.salle(a).w * .86, Math.max(3.1, 1.65 * a)) });
  PO.piece = (id, a) => { const c = PO.case(id), s = PO.salle(a); return { cx: c.x, cy: c.y + s.cy * K, z: c.z, w: s.w * K }; };
  PO.descendre = (f) => { const J = PO.JEU; return { cx: f.cx * K + J.x, cy: f.cy * K + J.y, z: f.z * K + J.z, w: f.w * K }; };
  PO.remonter = (f) => { const J = PO.JEU; return { cx: (f.cx - J.x) / K, cy: (f.cy - J.y) / K, z: (f.z - J.z) / K, w: f.w / K }; };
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
    u() { return Math.log(this.f.w / PO.salle(this.a).w) / Math.log(K); }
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
      const s = PO.salle(this.a), j = PO.piece('jeu', this.a);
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
          const s = PO.salle(this.a), f = this.f, bout = PO.descendre(s);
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
      g = g || {}; this.t = 0; this.v = { b0: g.b0 ?? 1, b1: g.b1 ?? 1, b2: g.b2 ?? 1, b3: g.b3 ?? 1, rideau: g.rideau ?? 0, lustre: g.lustre ?? 0, train: 0, secousse: 0 };
      this.elan = .12; this.hist = []; this.source = {}; this.ecoutes = []; this.tchou = 0; this.noter();
    }
    noter() { this.hist.push({ t: this.t, ...this.v }); while (this.hist.length > 2 && this.hist[1].t < this.t - 2.5) this.hist.shift(); }
    /* effet : 'bougie' (0..3), 'rideau', 'lustre', 'train', 'secousse' ; prof = niveau où le doigt l'a fait (0 = la vraie pièce) ; dehors : vient de l'hôte */
    effet(nom, val, prof = 0, dehors) {
      const v = this.v; let cle = nom;
      if (nom === 'bougie') { cle = 'b' + (val.i | 0); v[cle] = val.on === undefined ? 1 - v[cle] : (val.on ? 1 : 0); val = { i: val.i | 0, on: !!v[cle] }; }
      else if (nom === 'rideau') { v.rideau = val === undefined ? (v.rideau > .5 ? 0 : 1) : +val; val = v.rideau; }
      else if (nom === 'lustre') { this.elan = Math.max(-7, Math.min(7, this.elan + (val === undefined ? 3 : +val))); }
      else if (nom === 'train') { if (this.tchou > 0) return false; this.tchou = 1; }
      else if (nom === 'secousse') v.secousse = 1;
      else return false;
      this.source[cle] = prof; if (!dehors) for (const f of this.ecoutes) f(nom, val, prof); return true;
    }
    pas(dt) {
      const v = this.v; this.t += dt; this.elan += (.12 - this.elan) * (1 - Math.exp(-dt / 2.5)); v.lustre += this.elan * dt;
      if (this.tchou > 0) { this.tchou = Math.max(0, this.tchou - dt / 7); v.train = 1 - this.tchou; }
      v.secousse *= Math.exp(-dt / .45); if (v.secousse < .002) v.secousse = 0; this.noter();
    }
    lire(cle, prof) {
      const t = this.t - Math.min(1.4, .22 * Math.abs(prof - (this.source[cle] ?? 0))); const h = this.hist;
      for (let i = h.length - 1; i >= 0; i--) if (h[i].t <= t + 1e-6) return h[i][cle];
      return h[0][cle];
    }
    garder() { const v = this.v; return { b0: v.b0, b1: v.b1, b2: v.b2, b3: v.b3, rideau: v.rideau, lustre: +(v.lustre % (2 * Math.PI)).toFixed(3) }; }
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
