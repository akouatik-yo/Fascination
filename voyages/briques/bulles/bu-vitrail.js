/* La peau du ciel · le vitrail : les cellules d'un tirage deviennent des verres teintés sertis de plomb.
   BU.vitrail.toile (512 de large) et BU.vitrail.texture (WebGL) sont refaites quand une pièce change :
   les bulles pourront les refléter. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  /* les verres : lait, ambre, rubis profond, vert bouteille, cobalt, miel, violet, eau (la ruelle) */
  const VERRES = [[0.93, 0.90, 0.82], [0.92, 0.46, 0.04], [0.66, 0.03, 0.07], [0.05, 0.42, 0.17], [0.06, 0.17, 0.72], [0.98, 0.72, 0.20], [0.42, 0.13, 0.58], [0.46, 0.76, 0.74]];
  const PARTS = [0.15, 0.17, 0.18, 0.14, 0.18, 0.11, 0.07];
  const V = BU.vitrail = {
    mousse: null, teintes: [], texture: null, toile: null, version: 0, VERRES,
    /* composer à partir d'un tirage (ou de la mousse du moment) : pas deux voisines de la même couleur vive */
    composer(json, graine) {
      const m = this.mousse = BU.mousse.Mousse.importer(json), r = BU.mousse.hasard(graine || 12);
      this.teintes = [];
      const cel = m.cellules().sort((u, v) => v.a0 - u.a0);
      const grand = [2, 0, 4, 1, 3, 5, 6, 0, 2, 4];
      let rang = 0;
      for (const C of cel) {
        /* les grandes places alternent les couleurs ; ailleurs le hasard, avec beaucoup de clair */
        if (C.a0 > 30) { this.teintes[C.id] = grand[rang++ % grand.length]; continue; }
        const prises = new Set(m.voisines(C.id).map((o) => this.teintes[o]));
        let k = 0;
        for (let essai = 0; essai < 8; essai++) {
          let t = r(); k = 0; while (k < PARTS.length - 1 && t > PARTS[k]) { t -= PARTS[k]; k++; }
          if (k === 0 || !prises.has(k)) break;
        }
        this.teintes[C.id] = k;
      }
      this.rafraichir();
      return m;
    },
    couleur(id) { return VERRES[this.teintes[id] || 0]; },
    /* toucher une pièce : le verre suivant */
    toucher(x, y) {
      if (!this.mousse) return -1;
      const c = this.mousse.celluleEn(x, y);
      if (c >= 0) { this.teintes[c] = ((this.teintes[c] || 0) + 1) % (VERRES.length - 1); this.rafraichir(); }
      return c;
    },
    rafraichir() {
      const m = this.mousse, L = 512, H = Math.min(512, Math.round(L * m.b / m.a)), k = L / (2 * m.a);
      const t = this.toile || (this.toile = document.createElement('canvas'));
      t.width = L; t.height = H;
      const c = t.getContext('2d');
      c.fillStyle = '#17120e'; c.fillRect(0, 0, L, H);
      for (const C of m.cellules()) {
        const p = m.contour(C.id).pts, v = this.couleur(C.id);
        c.beginPath();
        for (let i = 0; i < p.length; i += 2) { const x = L / 2 + p[i] * k, y = H / 2 - p[i + 1] * k; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.closePath();
        c.fillStyle = 'rgb(' + v.map((u) => Math.round(u * 255)).join(',') + ')'; c.fill();
        c.strokeStyle = '#17120e'; c.lineWidth = Math.max(1.4, k * 0.45); c.stroke();
      }
      this.version++;
      const gl = BU.gl;
      if (gl) {
        if (!this.texture) this.texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, t); gl.generateMipmap(gl.TEXTURE_2D);
      }
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BU;
})(typeof window !== 'undefined' ? window : globalThis);
