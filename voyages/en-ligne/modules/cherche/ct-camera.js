/* Cherche et trouve · ct-camera.js : la vue sur une image (glisser, pincer, inertie, bords élastiques, vols).
   Pas fixe de 1/120 s : le mouvement est le même à 16, 33 ou 120 ms par image. Sans écran : essayable avec Node.
   (x,y) = point de l'image placé au centre du cadre utile ; s = pixels d'écran par pixel d'image. */
(function (g) {
  'use strict';
  const CT = (g.CT = g.CT || {});
  const borne = (a, b, c) => (a < b ? b : a > c ? c : a);
  const PAS = 1 / 120, OMEGA = 15, FROTTE = 0.32, ELASTIQUE = 0.38;

  CT.camera = function () {
    const C = {
      x: 0, y: 0, s: 1, l: 1, h: 1, cadre: { x: 0, y: 0, l: 1, h: 1 },
      smin: 1, smax: 4, vx: 0, vy: 0, vs: 0, tenu: false, ancre: null, vol: null, reste: 0,
    };
    /* o : largeur de l'image d'origine, avant agrandissement (le zoom se borne d'après elle) */
    C.image = (l, h, o) => { C.l = l; C.h = h; C.o = o || l; C.bornes(); };
    C.regler = (cadre) => { C.cadre = cadre; C.bornes(); };
    C.bornes = () => {
      C.smin = Math.min(C.cadre.l / C.l, C.cadre.h / C.h);
      // au plus près : 2 points d'écran par point de l'image d'origine (au-delà, elle devient pâteuse), et toujours au moins 3 fois la vue entière
      C.smax = Math.max(C.smin * 3, (2 * (C.o || C.l)) / C.l);
    };
    const cx = () => C.cadre.x + C.cadre.l / 2, cy = () => C.cadre.y + C.cadre.h / 2;
    C.ecran = (ix, iy) => [cx() + (ix - C.x) * C.s, cy() + (iy - C.y) * C.s];
    C.point = (sx, sy) => [C.x + (sx - cx()) / C.s, C.y + (sy - cy()) / C.s];
    /* où le centre a le droit d'être, à l'échelle s : l'image ne décolle jamais des bords du cadre */
    C.limites = (s) => {
      const dl = C.cadre.l / (2 * s), dh = C.cadre.h / (2 * s);
      return {
        x0: 2 * dl >= C.l ? C.l / 2 : dl, x1: 2 * dl >= C.l ? C.l / 2 : C.l - dl,
        y0: 2 * dh >= C.h ? C.h / 2 : dh, y1: 2 * dh >= C.h ? C.h / 2 : C.h - dh,
      };
    };
    const arret = () => { C.vx = C.vy = C.vs = 0; C.vol = null; C.reste = 0; };
    C.contenir = () => { arret(); C.ancre = null; C.s = C.smin; C.x = C.l / 2; C.y = C.h / 2; };
    C.poser = (x, y, s) => { arret(); C.x = x; C.y = y; C.s = s; };
    C.saisir = () => { arret(); C.tenu = true; };
    /* glisser de (dx,dy) pixels d'écran : au-delà d'un bord, ça résiste */
    C.glisser = (dx, dy) => {
      const L = C.limites(C.s);
      let ux = -dx / C.s, uy = -dy / C.s;
      if ((C.x < L.x0 && ux < 0) || (C.x > L.x1 && ux > 0)) ux *= ELASTIQUE;
      if ((C.y < L.y0 && uy < 0) || (C.y > L.y1 && uy > 0)) uy *= ELASTIQUE;
      C.x += ux; C.y += uy;
    };
    /* changer d'échelle en gardant sous (sx,sy) le même point d'image */
    C.echelle = (sx, sy, s) => {
      const [ix, iy] = C.point(sx, sy);
      C.s = s; C.x = ix - (sx - cx()) / s; C.y = iy - (sy - cy()) / s;
    };
    C.pincer = (sx, sy, facteur) => {
      let f = facteur;
      if ((C.s >= C.smax && f > 1) || (C.s <= C.smin && f < 1)) f = Math.pow(Math.max(f, 0.01), ELASTIQUE);
      C.ancre = [sx, sy];
      C.echelle(sx, sy, borne(C.s * f, C.smin * 0.6, C.smax * 1.6));
    };
    C.lacher = (vx, vy) => { // vitesse du doigt, pixels d'écran par seconde
      C.tenu = false;
      C.vx = borne(-vx / C.s, -5000 / C.s, 5000 / C.s); C.vy = borne(-vy / C.s, -5000 / C.s, 5000 / C.s);
    };
    C.molette = (sx, sy, facteur) => {
      arret(); C.ancre = [sx, sy];
      C.echelle(sx, sy, borne(C.s * facteur, C.smin, C.smax));
      const L = C.limites(C.s); C.x = borne(C.x, L.x0, L.x1); C.y = borne(C.y, L.y0, L.y1);
    };
    /* vol doux vers un cadrage (indice, bandeau, double toucher) ; libre : sans bornes au départ (sortie de la vignette) */
    C.aller = (x, y, s, duree) => {
      arret(); C.tenu = false; C.ancre = null;
      const L = C.limites(s);
      C.vol = { x0: C.x, y0: C.y, s0: C.s, x1: borne(x, L.x0, L.x1), y1: borne(y, L.y0, L.y1), s1: s, t: 0, d: duree || 0.55 };
    };
    function pas() {
      if (C.vol) {
        const v = C.vol; v.t += PAS;
        const u = Math.min(1, v.t / v.d), k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(Math.abs(2 - 2 * u), 3) / 2;
        C.s = v.s0 * Math.exp(Math.log(v.s1 / v.s0) * k); C.x = v.x0 + (v.x1 - v.x0) * k; C.y = v.y0 + (v.y1 - v.y0) * k;
        if (u >= 1) C.vol = null;
        return;
      }
      /* le zoom d'abord : ressort sur le logarithme, autour du point pincé */
      const sc = borne(C.s, C.smin, C.smax);
      const e = Math.log(C.s / sc);
      if (Math.abs(e) > 1e-4 || Math.abs(C.vs) > 1e-3) {
        C.vs += (-OMEGA * OMEGA * e - 2 * OMEGA * C.vs) * PAS;
        const a = C.ancre || [cx(), cy()];
        C.echelle(a[0], a[1], sc * Math.exp(e + C.vs * PAS));
      } else if (C.s !== sc) { const a = C.ancre || [cx(), cy()]; C.echelle(a[0], a[1], sc); C.vs = 0; }
      const L = C.limites(borne(C.s, C.smin, C.smax));
      for (const [p, v, a, b] of [['x', 'vx', L.x0, L.x1], ['y', 'vy', L.y0, L.y1]]) {
        const hors = C[p] < a ? C[p] - a : C[p] > b ? C[p] - b : 0;
        if (hors !== 0) C[v] += (-OMEGA * OMEGA * hors - 2 * OMEGA * C[v]) * PAS;
        else C[v] *= 1 - PAS / FROTTE;
        C[p] += C[v] * PAS;
        if (Math.abs(C[v]) * C.s < 6 && Math.abs(hors) * C.s < 0.4) { C[v] = 0; if (hors) C[p] = borne(C[p], a, b); }
      }
    }
    C.bouge = () => {
      if (C.tenu) return false;
      if (C.vol || C.vx || C.vy || C.vs) return true;
      const L = C.limites(C.s);
      return C.s < C.smin - 1e-9 || C.s > C.smax + 1e-9 || C.x < L.x0 - 1e-6 || C.x > L.x1 + 1e-6 || C.y < L.y0 - 1e-6 || C.y > L.y1 + 1e-6;
    };
    /* avance de dt secondes ; rend vrai tant que ça bouge */
    C.avancer = (dt) => {
      if (!C.bouge()) { C.reste = 0; return false; }
      C.reste += Math.min(dt, 0.25);
      while (C.reste >= PAS) { pas(); C.reste -= PAS; if (!C.bouge()) { C.reste = 0; break; } }
      return true;
    };
    return C;
  };
})(typeof window !== 'undefined' ? window : globalThis);
