/* Les maladroits — ml-noyau.js : crée la globale ML (à charger EN PREMIER, juste avant vendor/planck.min.js).
 *
 *  ML.brique(nom, fabrique, {travail})   enregistre et exécute une fabrique `function (ML) {…}` SANS variable extérieure ;
 *                                        `travail:true` : son texte est aussi recopié dans le travailleur (même code, même résultat)
 *  ML.sourceTravail(amorce)              texte du script de travailleur (noyau + planck + briques de travail)
 *  ML.planck                             planck, exécuté avec NOS sinus, cosinus et arc tangente (ML.m)
 *  ML.m.{sin,cos,atan2}                  trigonométrie faite de +, −, ×, ÷ seulement : même bit sur tous les appareils, donc un record
 *                                        appris sous Node se rejoue à l'identique sur une tablette
 *  ML.hasard(graine) → r                 r() dans [0,1[ · r.n() normale (somme de 12 tirages) · r.entre(a,b) · r.entier(n) · r.graine()
 *  ML.graineDe(texte) → entier
 */
(function (g) {
  'use strict';
  function ML_NOYAU(g) {
    'use strict';
    const ML = { v: 1, briques: [], fabriquePlanck: null };

    // ——— trigonométrie reproductible (polynômes de fdlibm, Sun Microsystems, domaine public d'usage ; réécrits ici)
    const P1 = 1.57079632673412561417e+00, P1t = 6.07710050650619224932e-11, INV = 6.36619772367581382433e-01;
    const kSin = (x, y) => {
      const z = x * x, v = z * x;
      const r = 8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06 + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10)));
      return x - ((z * (0.5 * y - v * r) - y) - v * -1.66666666666666324348e-01);
    };
    const kCos = (x, y) => {
      const z = x * x;
      const r = z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05 + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11)))));
      const hz = 0.5 * z, w = 1 - hz;
      return w + (((1 - w) - hz) + (z * r - x * y));
    };
    const trig = (x, q) => {
      if (!(x > -1e6 && x < 1e6)) return NaN;
      const n = Math.floor(x * INV + 0.5), r = x - n * P1, w = n * P1t, y0 = r - w, y1 = (r - y0) - w;
      switch ((((n % 4) + 4) % 4 + q) % 4) {
        case 0: return kSin(y0, y1);
        case 1: return kCos(y0, y1);
        case 2: return -kSin(y0, y1);
        default: return -kCos(y0, y1);
      }
    };
    const AT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01, 9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02, 4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02];
    const atanPetit = (x) => { const z = x * x; let s = 0; for (let i = 10; i >= 0; i--) s = AT[i] + z * s; return x - x * z * s; };
    const PI = Math.PI;
    const atan = (x) => {
      const n = x < 0, a = n ? -x : x;
      let r;
      if (a > 2.4142135623730951) r = PI / 2 - atanPetit(1 / a);
      else if (a > 0.41421356237309503) r = PI / 4 + atanPetit((a - 1) / (a + 1));
      else r = atanPetit(a);
      return n ? -r : r;
    };
    ML.m = {
      sin: (x) => trig(x, 0), cos: (x) => trig(x, 1), atan,
      atan2: (y, x) => (x > 0 ? atan(y / x) : x < 0 ? (y >= 0 ? atan(y / x) + PI : atan(y / x) - PI) : y > 0 ? PI / 2 : y < 0 ? -PI / 2 : 0),
    };

    // ——— hasard à graine (mulberry32)
    ML.hasard = (graine) => {
      let a = (graine >>> 0) || 1;
      const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      r.n = () => { let s = -6; for (let i = 0; i < 12; i++) s += r(); return s; };
      r.entre = (p, q) => p + (q - p) * r();
      r.entier = (n) => Math.floor(r() * n);
      r.graine = () => (r() * 4294967296) >>> 0;
      return r;
    };
    ML.graineDe = (t) => { let h = 2166136261; t = String(t); for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h ^ (h >>> 15)) >>> 0; };
    ML.borne = (x, a, b) => (x < a ? a : x > b ? b : x);
    ML.copie = (o) => JSON.parse(JSON.stringify(o));

    // ——— planck avec notre trigonométrie : planck lit Math.sin/cos/atan2 une fois, à son démarrage
    let planck = null;
    Object.defineProperty(ML, 'planck', {
      get() {
        if (planck) return planck;
        if (ML.fabriquePlanck) {
          const s = Math.sin, c = Math.cos, a = Math.atan2, e = {};
          Math.sin = ML.m.sin; Math.cos = ML.m.cos; Math.atan2 = ML.m.atan2;
          try { ML.fabriquePlanck(e); } finally { Math.sin = s; Math.cos = c; Math.atan2 = a; }
          planck = e;
        } else if (g.planck) planck = g.planck;
        else throw new Error('ML : charger vendor/planck.min.js juste après ml-noyau.js');
        return planck;
      },
    });

    ML.brique = (nom, fabrique, o) => {
      if (ML.finPiege) ML.finPiege();
      ML.briques.push({ nom, fabrique, travail: !!(o && o.travail) });
      return fabrique(ML);
    };
    ML.sourceTravail = (amorce) => {
      if (!ML.fabriquePlanck) return null;
      return '"use strict";\nvar ML = (' + ML_NOYAU.toString() + ')(self);\nML.fabriquePlanck = (' + ML.fabriquePlanck.toString() + ');\n' +
        ML.briques.filter((b) => b.travail).map((b) => 'ML.brique(' + JSON.stringify(b.nom) + ', ' + b.fabrique.toString() + ', {travail:true});').join('\n') + '\n' + (amorce || '') + '\n';
    };
    return ML;
  }

  const ML = ML_NOYAU(g);
  // planck est livré au format « UMD » : on se présente comme un chargeur le temps d'attraper sa fabrique (il en faut le TEXTE pour le travailleur).
  const avant = Object.getOwnPropertyDescriptor(g, 'define');
  ML.finPiege = () => { ML.finPiege = null; if (avant) Object.defineProperty(g, 'define', avant); else delete g.define; };
  const piege = (deps, fabrique) => { ML.fabriquePlanck = fabrique; if (ML.finPiege) ML.finPiege(); };
  piege.amd = {};
  Object.defineProperty(g, 'define', { value: piege, configurable: true, writable: true });
  g.ML = ML;
})(typeof window !== 'undefined' ? window : globalThis);
