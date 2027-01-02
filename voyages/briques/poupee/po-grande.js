/* Poupée · ce que la grande pièce fait de ce qu'on touche en petit (sans écran, sans DOM : la pièce l'emploie quand elle sera réunie).
   const grande = new PO.Grande({ effet: PO.effet, son: (nom) => {} });
   PO.hote.surEffet = (nom, val, prof) => grande.recevoir(nom, val, prof);
   à chaque image : grande.pas(dt) ; les parts de lumière de la vue sont multipliées par grande.lumiere() : { bougies (part R), maison (part V), guirlande (les ampoules vives) } ;
   grande.tremble() (0 à 1), grande.train (0 au repos, sinon l'avancée du tour). Un toucher dans la grande pièce : grande.toucher(nom, val). */
(function (r) {
  'use strict';
  const PO = r.PO = r.PO || {};
  const vers = (a, b, dt, tau) => a + (b - a) * (1 - Math.exp(-dt / tau));
  PO.Grande = class {
    constructor(o = {}) { this.o = o; this.b = [1, 1, 1, 1]; this.gu = 1; this.vb = 1; this.vg = 1; this.sable = 0; this.secousse = 0; this.train = 0; this.part = 0; }
    son(n) { if (this.o.son) this.o.son(n); }
    appliquer(nom, val) {
      if (nom === 'bougie' && val && val.i >= 0 && val.i < 4) this.b[val.i] = val.on ? 1 : 0;
      else if (nom === 'guirlande') this.gu = val ? 1 : 0;
      else if (nom === 'sablier') this.sable = 1;
      else if (nom === 'secousse') this.secousse = 1;
      else if (nom === 'train') { if (!this.part) this.part = 1e-4; }
      else return false;
      return true;
    }
    /* venu de la petite : on l'applique et on le fait entendre */
    recevoir(nom, val) { if (this.appliquer(nom, val)) this.son(nom === 'bougie' ? (val.on ? 'allume' : 'souffle') : nom); }
    /* touché en grand : on l'applique et la petite suit (elle ne renvoie pas d'écho) */
    toucher(nom, val) { if (this.appliquer(nom, val) && this.o.effet) this.o.effet(nom, val); }
    pas(dt) {
      this.vb = vers(this.vb, .32 + .17 * (this.b[0] + this.b[1] + this.b[2] + this.b[3]), dt, .18);   // quatre bougies : jamais le noir complet
      this.vg = vers(this.vg, this.gu, dt, .15); this.sable *= Math.exp(-dt / 2.2); this.secousse *= Math.exp(-dt / .45);
      if (this.part) { this.part += dt / 7; if (this.part >= 1) this.part = 0; } this.train = this.part;
    }
    lumiere() { const v = (x) => Math.round(x * 1000) / 1000; return { bougies: v(this.vb), maison: v(1 + .8 * this.sable), guirlande: v(this.vg) }; }
    tremble() { return this.secousse < .002 ? 0 : this.secousse; }
  };
  if (typeof module !== 'undefined') module.exports = PO;
})(typeof window !== 'undefined' ? window : globalThis);
