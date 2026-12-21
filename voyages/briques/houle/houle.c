/* Voyages — briques/houle · le noyau de houle en C (WebAssembly ; repli JS produit du même code par wasm2js)
 *
 * Bassin 1D (canal, ny = 1) : équations de Green-Naghdi (Serre) à dispersion améliorée, résolues par une méthode
 * hybride volumes finis / différences finies :
 *   - partie hyperbolique (Saint-Venant) : flux HLL, reconstruction MUSCL d'ordre 2 de (h, ζ, u), reconstruction
 *     hydrostatique d'Audusse et al. (2004) d'ordre 2 (lac au repos exact, h ≥ 0), estran (cases sèches),
 *     vitesses désingularisées de Kurganov et Petrova (2007), frottement de Manning semi-implicite ;
 *     ces choix sont ceux du solveur 2D reçu avec le module (« L'Eau », solver.js), étendus à l'ordre 2 ;
 *   - partie dispersive : (1 + αT)φ = T(g ∂ζ) − Q1(u), système tridiagonal résolu à chaque étape
 *     (Bonneton, Chazel, Lannes, Marche, Tissier, J. Comput. Phys. 230, 2011 ; α = 1,159 : dispersion linéaire
 *     juste jusqu'à kh ≈ 3) ; termes de fond de Lannes et Bonneton (2009) ;
 *   - déferlement : la dispersion s'éteint là où la surface monte trop vite (∂ζ/∂t > γ √(g h), Tissier et al.,
 *     Coastal Eng. 67, 2012 ; Kennedy et al. 2000), avec hystérésis ; la vague devient alors un ressaut
 *     (Saint-Venant) qui dissipe son énergie de lui-même ;
 *   - temps : Runge-Kutta SSP d'ordre 3 (Shu et Osher), pas réglé par le nombre de Courant ;
 *   - batteur : zone de relaxation à gauche (cible analytique : composantes linéaires, onde solitaire exacte du
 *     modèle, onde en N, impulsion), zone absorbante facultative à droite, soulèvement du fond (Hammack).
 * Côte et plage 2D : voir la seconde partie du fichier (« 2D »).
 *
 * Tout en double précision, déterministe (mêmes entrées, mêmes sorties, au bit près, en wasm comme dans le repli).
 * Aucune bibliothèque : clang --target=wasm32 -nostdlib ; exp, log, sin, cos écrits ici.
 * Écrit pour Voyages (dépôt GPL-3.0). Construction : construire-wasm.sh.
 */

typedef unsigned long usize;
typedef unsigned char u8;

void *memset(void *d, int c, usize n) { u8 *p = (u8 *)d; while (n--) *p++ = (u8)c; return d; }
void *memcpy(void *d, const void *s, usize n) { u8 *p = (u8 *)d; const u8 *q = (const u8 *)s; while (n--) *p++ = *q++; return d; }

/* ───────────── mathématiques (sans libm) ───────────── */
static inline double ab(double x) { return __builtin_fabs(x); }
static inline double rc(double x) { return __builtin_sqrt(x); }
static inline double mn(double a, double b) { return a < b ? a : b; }
static inline double mx(double a, double b) { return a > b ? a : b; }
static inline double fl(double x) { return __builtin_floor(x); }
static inline double clampd(double x, double a, double b) { return x < a ? a : (x > b ? b : x); }

typedef union { double d; unsigned long long u; } bits;

static double ex(double x) {
  if (x != x) return x;
  if (x > 709.0) x = 709.0;
  if (x < -745.0) return 0.0;
  double k = fl(x * 1.4426950408889634 + 0.5);
  double r = (x - k * 6.93147180369123816490e-01) - k * 1.90821492927058770002e-10;
  double p = 1.0 + r * (1.0 + r * (1.0 / 2 + r * (1.0 / 6 + r * (1.0 / 24 + r * (1.0 / 120 + r * (1.0 / 720 + r * (1.0 / 5040 +
             r * (1.0 / 40320 + r * (1.0 / 362880 + r * (1.0 / 3628800 + r * (1.0 / 39916800 + r * (1.0 / 479001600 +
             r * (1.0 / 6227020800.0)))))))))))));
  long long ik = (long long)k;
  bits s;
  if (ik < -1000) { s.u = (unsigned long long)(ik + 1000 + 1023) << 52; return p * s.d * 9.332636185032189e-302; /* 2^-1000 */ }
  s.u = (unsigned long long)(ik + 1023) << 52;
  return p * s.d;
}

static double ln(double x) {
  if (!(x > 0)) return -1e300;
  bits b; b.d = x;
  int e = (int)((b.u >> 52) & 0x7ff) - 1023;
  if (e == -1023) { b.d = x * 4503599627370496.0; e = (int)((b.u >> 52) & 0x7ff) - 1023 - 52; } /* sous-normaux */
  b.u = (b.u & 0x000fffffffffffffULL) | 0x3ff0000000000000ULL;
  double m = b.d;
  if (m > 1.4142135623730951) { m *= 0.5; e += 1; }
  double s = (m - 1.0) / (m + 1.0), s2 = s * s;
  double t = s2 * (1.0 / 3 + s2 * (1.0 / 5 + s2 * (1.0 / 7 + s2 * (1.0 / 9 + s2 * (1.0 / 11 + s2 * (1.0 / 13 + s2 * (1.0 / 15 +
             s2 * (1.0 / 17 + s2 * (1.0 / 19 + s2 * (1.0 / 21 + s2 * (1.0 / 23)))))))))));
  return 2.0 * s * (1.0 + t) + e * 6.93147180559945309417e-01;
}

static double pw(double x, double y) { return x > 0 ? ex(y * ln(x)) : 0.0; }

/* sin et cos : réduction de Cody et Waite par π/2 (trois morceaux), polynômes de Taylor sur |r| ≤ π/4 */
static double sincos_r(double r, int cosinus) {
  double r2 = r * r;
  if (!cosinus)
    return r * (1.0 - r2 / 6 * (1.0 - r2 / 20 * (1.0 - r2 / 42 * (1.0 - r2 / 72 * (1.0 - r2 / 110 * (1.0 - r2 / 156 * (1.0 - r2 / 210 * (1.0 - r2 / 272))))))));
  return 1.0 - r2 / 2 * (1.0 - r2 / 12 * (1.0 - r2 / 30 * (1.0 - r2 / 56 * (1.0 - r2 / 90 * (1.0 - r2 / 132 * (1.0 - r2 / 182 * (1.0 - r2 / 240)))))));
}
static double trig(double x, int cosinus) {
  double n = fl(x * 0.63661977236758134 + 0.5);
  double r = ((x - n * 1.57079632673412561417e+00) - n * 6.07710050650619224932e-11) - n * 2.02226624879595063154e-21;
  long long q = (long long)n;
  q = ((q % 4) + 4) % 4;
  if (cosinus) q = (q + 1) % 4;
  switch (q) {
    case 0: return sincos_r(r, 0);
    case 1: return sincos_r(r, 1);
    case 2: return -sincos_r(r, 0);
    default: return -sincos_r(r, 1);
  }
}
static inline double sn(double x) { return trig(x, 0); }
static inline double cs(double x) { return trig(x, 1); }
static double th(double x) { if (x > 20) return 1.0; if (x < -20) return -1.0; double e = ex(2 * x); return (e - 1) / (e + 1); }
static double sech2(double x) { x = ab(x); if (x > 300) return 0.0; double e = ex(-2 * x); return 4 * e / ((1 + e) * (1 + e)); }

/* ───────────── tas : mémoire du module, qui grandit à la demande ───────────── */
extern u8 __heap_base;
static usize tas_debut = 0, tas = 0;
static void tas_reinit(void) { tas_debut = (usize)&__heap_base; tas = (tas_debut + 15) & ~(usize)15; }
static void *alloue(usize n) {
  n = (n + 15) & ~(usize)15;
  usize p = tas;
  tas += n;
  usize a = (usize)__builtin_wasm_memory_size(0) * 65536;
  if (tas > a) {
    usize pages = (tas - a + 65535) / 65536;
    if (__builtin_wasm_memory_grow(0, pages) == (usize)-1) return 0;
  }
  memset((void *)p, 0, n);
  return (void *)p;
}
static double *tab(int n) { return (double *)alloue((usize)n * sizeof(double)); }
static int Factif = 0;           /* fenêtre de particules active (voir la fin du fichier) */
static usize tas_f2 = 0;         /* début de sa mémoire, après celle du canal */
static void f2_avance(double dt);

/* ───────────── paramètres communs (lus et écrits par houle_param) ───────────── */
enum {
  P_G, P_ALPHA, P_GAMMA_I, P_GAMMA_F, P_HDISP, P_HSEC, P_KPEPS, P_CFL, P_DISP, P_DEFERLE, P_MANNING, P_NIVEAU,
  P_BORD_G, P_BORD_D, P_RELAX_L, P_ABS_L, P_RELAX_TAUX, P_TEMPS, P_ECUME_VIE, P_ECUME_GAIN, P_HRUN, P_LIMITEUR,
  P_TERMES_FOND, P_DTMAX, P_SECHAGE, P_ORDRE, P_VMAX, P_PENTE_MAX, P_BATTEUR_BORD, P_RELAX_EXP, P_NB
};
static double P[P_NB];

/* sorties (statistiques du dernier pas) */
enum { S_SOUSPAS, S_DT, S_RUNUP, S_RUNUP_MAX, S_RIVAGE_X, S_VOLUME, S_ENERGIE_DEF, S_VMAX, S_NB_DEF, S_NB };
static double S[S_NB];

/* ───────────── batteur (cible de la zone de relaxation) ───────────── */
#define NCOMP 96
enum { GEN_RIEN = 0, GEN_COMPOSANTES = 1, GEN_SOLITAIRE = 2, GEN_ONDE_N = 3, GEN_IMPULSION = 4 };
static int gen_type = GEN_RIEN;
static int gen_n = 0;
static double gen_a[NCOMP], gen_k[NCOMP], gen_w[NCOMP], gen_ph[NCOMP];
static double gen_H = 0, gen_x0 = 0, gen_c = 0, gen_kappa = 0, gen_d = 1, gen_signe = 1, gen_t0 = 0, gen_duree = 1;
static double gen_rampe = 0;   /* s : montée douce des composantes */

/* soulèvement du fond (tsunami de laboratoire, Hammack 1973) */
static int sou_actif = 0;
static double sou_x0, sou_x1, sou_bord, sou_dz, sou_t0, sou_duree, sou_fait;

/* ═════════════════════════════ 1D ═════════════════════════════ */
#define GH 2           /* cases fantômes de chaque côté */
static int N1 = 0;     /* cases réelles */
static double dx1 = 1;
static double *B, *Hh, *Qq, *H0, *Q0, *Hk, *Qk, *dH, *dQ, *Uu, *Zt, *Phi, *Ta, *Tb, *Tc, *Td, *Msk, *Brk, *Foam, *FoamT,
              *Wet, *MaxEta, *Man, *Age, *Gen, *Abs, *Bx, *Bxx;
static double *bL, *bR, *hLf, *hRf;   /* valeurs reconstruites aux faces (N1 + 1 faces) : fond et hauteur, pour la source d'ordre 2 */

static void p_defaut(void) {
  P[P_G] = 9.81; P[P_ALPHA] = 1.159; P[P_GAMMA_I] = 0.6; P[P_GAMMA_F] = 0.3; P[P_HDISP] = 0.05; P[P_HSEC] = 1e-6;
  P[P_KPEPS] = 0.01; P[P_CFL] = 0.45; P[P_DISP] = 1; P[P_DEFERLE] = 1; P[P_MANNING] = 0.0; P[P_NIVEAU] = 0;
  P[P_BORD_G] = 0; P[P_BORD_D] = 0; P[P_RELAX_L] = 0; P[P_ABS_L] = 0; P[P_RELAX_TAUX] = 40; P[P_TEMPS] = 0;
  P[P_ECUME_VIE] = 8; P[P_ECUME_GAIN] = 1.5; P[P_HRUN] = 1e-3; P[P_LIMITEUR] = 1; P[P_TERMES_FOND] = 1; P[P_DTMAX] = 0.05;
  P[P_SECHAGE] = 30; P[P_ORDRE] = 3; P[P_VMAX] = 50; P[P_PENTE_MAX] = 0.3; P[P_BATTEUR_BORD] = 1; P[P_RELAX_EXP] = 2;
}

__attribute__((export_name("houle_param"))) double houle_param(int k, double v, int ecrire) {
  if (k < 0 || k >= P_NB) return 0;
  if (ecrire) P[k] = v;
  return P[k];
}
__attribute__((export_name("houle_stat"))) double houle_stat(int k) { return (k >= 0 && k < S_NB) ? S[k] : 0; }

/* n cases de dx mètres ; rend 1 si la mémoire a suffi */
__attribute__((export_name("h1_init"))) int h1_init(int n, double dx) {
  tas_reinit();
  p_defaut();
  N1 = n; dx1 = dx;
  int m = n + 2 * GH;
  double **t[] = { &B, &Hh, &Qq, &H0, &Q0, &Hk, &Qk, &dH, &dQ, &Uu, &Zt, &Phi, &Ta, &Tb, &Tc, &Td, &Msk, &Brk, &Foam, &FoamT,
                   &Wet, &MaxEta, &Man, &Age, &Gen, &Abs, &Bx, &Bxx };
  for (usize i = 0; i < sizeof(t) / sizeof(t[0]); i++) { *t[i] = tab(m); if (!*t[i]) return 0; }
  bL = tab(n + 1); bR = tab(n + 1); hLf = tab(n + 1); hRf = tab(n + 1);
  if (!hRf) return 0;
  for (int i = 0; i < m; i++) MaxEta[i] = -1e30;
  gen_type = GEN_RIEN; gen_n = 0; sou_actif = 0;
  for (int k = 0; k < S_NB; k++) S[k] = 0;
  S[S_RUNUP_MAX] = -1e30;
  Factif = 0; tas_f2 = tas;
  return 1;
}

/* pointeurs vers les tableaux (case réelle 0 = indice GH) : 0 fond, 1 h, 2 q, 3 u, 4 écume, 5 déferlement, 6 mouillé,
 * 7 surface max, 8 Manning par case, 9 masque de dispersion, 10 ∂ζ/∂t, 11 âge du déferlement */
__attribute__((export_name("h1_ptr"))) double *h1_ptr(int k) {
  double *a[] = { B, Hh, Qq, Uu, Foam, Brk, Wet, MaxEta, Man, Msk, Zt, Age };
  if (k < 0 || k >= (int)(sizeof(a) / sizeof(a[0]))) return 0;
  return a[k] + GH;
}

/* vitesse désingularisée (Kurganov-Petrova) */
static inline double vit(double h, double q) {
  if (h <= P[P_HSEC]) return 0.0;
  double e = P[P_KPEPS], e4 = e * e * e * e, h4 = h * h * h * h;
  return 1.4142135623730951 * h * q / rc(h4 + (h4 > e4 ? h4 : e4));
}

/* cases fantômes : mur (miroir) des deux côtés ; la zone absorbante et le batteur travaillent à l'intérieur */
static double t_bord = 0;   /* temps de l'étape de Runge-Kutta en cours (pour le batteur au bord) */
static void cible(double x, double t, double d, double *eta, double *u);
static void fantomes(double *h, double *q) {
  /* le bord ne sert de batteur que sans zone de relaxation (sinon les deux ensemble pompent de l'eau dans le canal) */
  int batteur = gen_type != GEN_RIEN && P[P_BATTEUR_BORD] > 0.5 && P[P_RELAX_L] <= 0;
  double d = P[P_NIVEAU] - B[GH];
  for (int g = 0; g < GH; g++) {
    int a = GH - 1 - g, s = GH + g;                 /* gauche */
    B[a] = B[s];
    if (batteur && d > 0.001) {
      /* batteur à piston au bord : l'état visé (surface et vitesse) entre par les cases fantômes */
      double e, u;
      cible(-(g + 0.5) * dx1, t_bord, d, &e, &u);
      h[a] = mx(0.0, d + e); q[a] = h[a] * u;
    } else { h[a] = h[s]; q[a] = -q[s]; }
    int c = GH + N1 + g, r = GH + N1 - 1 - g;       /* droite */
    h[c] = h[r]; q[c] = -q[r]; B[c] = B[r];
  }
}

static inline double limite(double a, double b) {
  /* limiteurs : 0 minmod, 1 van Albada (doux, peu diffusif), 2 MC */
  int l = (int)P[P_LIMITEUR];
  if (a * b <= 0) return 0.0;
  if (l == 0) return ab(a) < ab(b) ? a : b;
  if (l == 2) { double c = 0.5 * (a + b); double m = 2 * (ab(a) < ab(b) ? a : b); return ab(c) < ab(m) ? c : m; }
  return (a * b * (a + b)) / (a * a + b * b);
}

/* HLL entre deux états (h, u) */
static inline void hll(double hl, double ul, double hr, double ur, double *fh, double *fq) {
  double g = P[P_G];
  double cl = rc(g * hl), cr = rc(g * hr);
  double sl, sr;
  if (hr <= P[P_HSEC]) { sl = ul - cl; sr = ul + 2 * cl; }        /* front sur fond sec : vitesse u + 2c */
  else if (hl <= P[P_HSEC]) { sl = ur - 2 * cr; sr = ur + cr; }
  else { sl = mn(ul - cl, ur - cr); sr = mx(ul + cl, ur + cr); }
  double ql = hl * ul, qr = hr * ur;
  double fl1 = ql, fl2 = ql * ul + 0.5 * g * hl * hl;
  double fr1 = qr, fr2 = qr * ur + 0.5 * g * hr * hr;
  if (sl >= 0) { *fh = fl1; *fq = fl2; }
  else if (sr <= 0) { *fh = fr1; *fq = fr2; }
  else {
    double is = 1.0 / (sr - sl);
    *fh = (sr * fl1 - sl * fr1 + sl * sr * (hr - hl)) * is;
    *fq = (sr * fl2 - sl * fr2 + sl * sr * (qr - ql)) * is;
  }
}

/* partie hyperbolique : dH, dQ = −∂F/∂x + source de fond (Audusse ordre 2) */
static void hyperbolique(const double *h, const double *q) {
  double g = P[P_G], hs = P[P_HSEC];
  int ordre2 = P[P_ORDRE] >= 2, lisse3 = P[P_ORDRE] >= 3 && P[P_DISP] > 0.5;
  for (int i = 0; i < N1 + 2 * GH; i++) Uu[i] = vit(h[i], q[i]);
  /* faces f = 0..N1 entre les cases réelles GH+f−1 et GH+f */
  for (int f = 0; f <= N1; f++) {
    int l = GH + f - 1, r = GH + f;
    double hl = h[l], hr = h[r], ul = Uu[l], ur = Uu[r], zl = h[l] + B[l], zr = h[r] + B[r];
    double bl, br;
    if (ordre2) {
      /* MUSCL : pentes limitées de h, ζ, u ; ordre 1 si une case voisine est sèche (positivité, estran) */
      int okl = h[l - 1] > hs && h[l] > hs && h[l + 1] > hs;
      int okr = h[r - 1] > hs && h[r] > hs && h[r + 1] > hs;
      /* zone lisse (dispersion pleine autour) : reconstruction d'ordre 3 sans limiteur (κ = 1/3), qui ne rabote pas les crêtes ;
       * ailleurs (déferlement, estran) : pentes limitées (van Albada), qui gardent les ressauts sans oscillation */
      if (okl) {
        double zm = h[l - 1] + B[l - 1], zp = h[l + 1] + B[l + 1];
        if (lisse3 && Msk[l - 1] >= 1 && Msk[l] >= 1 && Msk[l + 1] >= 1) {
          double hh = h[l] + (h[l] - h[l - 1]) / 6 + (h[l + 1] - h[l]) / 3;
          if (hh > 0) {
            hl = hh; zl = zl + (zl - zm) / 6 + (zp - zl) / 3; ul = ul + (ul - Uu[l - 1]) / 6 + (Uu[l + 1] - ul) / 3;
            goto faitG;
          }
        }
        double dh = limite(h[l] - h[l - 1], h[l + 1] - h[l]);
        double dz = limite(zl - zm, zp - zl);
        double du = limite(ul - Uu[l - 1], Uu[l + 1] - ul);
        hl = h[l] + 0.5 * dh; zl = zl + 0.5 * dz; ul = ul + 0.5 * du;
      }
    faitG:
      if (okr) {
        double zm = h[r - 1] + B[r - 1], zp = h[r + 1] + B[r + 1];
        if (lisse3 && Msk[r - 1] >= 1 && Msk[r] >= 1 && Msk[r + 1] >= 1) {
          double hh = h[r] - (h[r + 1] - h[r]) / 6 - (h[r] - h[r - 1]) / 3;
          if (hh > 0) {
            hr = hh; zr = zr - (zp - zr) / 6 - (zr - zm) / 3; ur = ur - (Uu[r + 1] - ur) / 6 - (ur - Uu[r - 1]) / 3;
            goto faitD;
          }
        }
        double dh = limite(h[r] - h[r - 1], h[r + 1] - h[r]);
        double dz = limite(zr - zm, zp - zr);
        double du = limite(ur - Uu[r - 1], Uu[r + 1] - ur);
        hr = h[r] - 0.5 * dh; zr = zr - 0.5 * dz; ur = ur - 0.5 * du;
      }
    faitD:
      if (hl < 0) hl = 0;
      if (hr < 0) hr = 0;
    }
    bl = zl - hl; br = zr - hr;
    bL[f] = bl; bR[f] = br; hLf[f] = hl; hRf[f] = hr;
    double bs = mx(bl, br);
    double hsl = mx(0.0, hl + bl - bs), hsr = mx(0.0, hr + br - bs);
    double fh = 0, fq = 0;
    if (hsl > hs || hsr > hs) hll(hsl, hl > hs ? ul : 0, hsr, hr > hs ? ur : 0, &fh, &fq);
    else fq = 0.5 * g * hsl * hsl;  /* face barrée : pression seule (nulle ou presque) */
    /* flux vus de gauche (F⁻) et de droite (F⁺) : corrections hydrostatiques d'Audusse */
    double fqm = fq + 0.5 * g * (hl * hl - hsl * hsl);
    double fqp = fq + 0.5 * g * (hr * hr - hsr * hsr);
    /* rangés dans Ta (masse), Tb (quantité de mouvement vue de gauche), Tc (vue de droite) : indice f */
    Ta[f] = fh; Tb[f] = fqm; Tc[f] = fqp;
  }
  double idx = 1.0 / dx1;
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    /* source centrée : −g h̄ (b_{i+1/2−} − b_{i−1/2+}) */
    double hbar = 0.5 * (hRf[i] + hLf[i + 1]);
    double sc = -g * hbar * (bL[i + 1] - bR[i]);
    dH[c] = -(Ta[i + 1] - Ta[i]) * idx;
    dQ[c] = -(Tb[i + 1] - Tc[i]) * idx + sc * idx;
  }
}

/* partie dispersive (Green-Naghdi, α amélioré) : dQ += m h φ, (h + α hT)φ = hT(g ζx) − hQ1(u) */
static void dispersive(const double *h, const double *q) {
  if (P[P_DISP] < 0.5) return;
  double g = P[P_G], al = P[P_ALPHA], fond = P[P_TERMES_FOND];
  double i2 = 1.0 / (dx1 * dx1), i1 = 0.5 / dx1;
  int m = N1 + 2 * GH;
  for (int i = 0; i < m; i++) Uu[i] = vit(h[i], q[i]);
  /* ζ dans Phi provisoirement */
  double *Z = Phi;
  for (int i = 0; i < m; i++) Z[i] = h[i] + B[i];
  /* pentes du fond vues par la dispersion, bornées : le modèle de Green-Naghdi suppose un fond peu pentu ; sur une marche
   * de récif ou une falaise, l'opérateur perdrait sa dominance diagonale et amplifierait le bruit d'arrondi */
  double smax = P[P_PENTE_MAX];
  for (int c = 1; c < m - 1; c++) {
    double bx = fond * (B[c + 1] - B[c - 1]) * i1;
    Bx[c] = clampd(bx, -smax, smax);
  }
  Bx[0] = Bx[1]; Bx[m - 1] = Bx[m - 2];
  for (int c = 1; c < m - 1; c++) {
    double hh = mx(h[c], P[P_HDISP]);
    Bxx[c] = clampd((Bx[c + 1] - Bx[c - 1]) * i1, -smax / hh, smax / hh);
  }
  Bxx[0] = Bxx[1]; Bxx[m - 1] = Bxx[m - 2];
  int actives = 0;
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    double mk = Msk[c];
    if (mk <= 0 || i < 1 || i > N1 - 2) { Ta[c] = 0; Tb[c] = 1; Tc[c] = 0; Td[c] = 0; continue; }
    actives++;
    double hc = h[c];
    double hp = 0.5 * (h[c] + h[c + 1]), hm = 0.5 * (h[c] + h[c - 1]);
    double hp3 = hp * hp * hp, hm3 = hm * hm * hm;
    double bx = Bx[c];
    /* opérateur L φ = h(1 + α bx²)φ − (α/3)(h³ φx)x + (α/2)[(h² bx φ)x − h² bx φx] */
    double hbx_p = h[c + 1] * h[c + 1] * Bx[c + 1];
    double hbx_m = h[c - 1] * h[c - 1] * Bx[c - 1];
    double h2bx = hc * hc * bx;
    double a = -(al / 3) * hm3 * i2 - (al / 2) * hbx_m * i1 + (al / 2) * h2bx * i1;
    double cc = -(al / 3) * hp3 * i2 + (al / 2) * hbx_p * i1 - (al / 2) * h2bx * i1;
    double bb = hc * (1 + al * bx * bx) + (al / 3) * (hp3 + hm3) * i2;
    /* second membre : −(1/3)(h³ (g ζxx + 2 ux²))x + (1/2)[(h² bx gζx)x − h² bx (gζx)x] + h bx² gζx
     *                 − h² bx ux² − (1/2)(h² u² bxx)x − h u² bxx bx  (termes de fond de Q1) */
    double zxx_p = (Z[c + 2] - Z[c + 1] - Z[c] + Z[c - 1]) * 0.5 * i2;
    double zxx_m = (Z[c + 1] - Z[c] - Z[c - 1] + Z[c - 2]) * 0.5 * i2;
    double ux_p = (Uu[c + 1] - Uu[c]) / dx1, ux_m = (Uu[c] - Uu[c - 1]) / dx1;
    double rhs = -(1.0 / 3) * (hp3 * (g * zxx_p + 2 * ux_p * ux_p) - hm3 * (g * zxx_m + 2 * ux_m * ux_m)) / dx1;
    if (fond > 0) {
      double zx_c = (Z[c + 1] - Z[c - 1]) * i1;
      double zx_p1 = (Z[c + 2] - Z[c]) * i1, zx_m1 = (Z[c] - Z[c - 2]) * i1;
      double zxx_c = (Z[c + 1] - 2 * Z[c] + Z[c - 1]) * i2;
      double t1 = 0.5 * ((hbx_p * g * zx_p1 - hbx_m * g * zx_m1) * i1 - h2bx * g * zxx_c);
      double t2 = hc * bx * bx * g * zx_c;
      double ux_c = (Uu[c + 1] - Uu[c - 1]) * i1;
      double t3 = -h2bx * ux_c * ux_c;
      double t4 = -0.5 * (h[c + 1] * h[c + 1] * Uu[c + 1] * Uu[c + 1] * Bxx[c + 1] - h[c - 1] * h[c - 1] * Uu[c - 1] * Uu[c - 1] * Bxx[c - 1]) * i1;
      double t5 = -hc * Uu[c] * Uu[c] * Bxx[c] * bx;
      rhs += t1 + t2 + t3 + t4 + t5;
    }
    Ta[c] = a; Tb[c] = bb; Tc[c] = cc; Td[c] = rhs;
  }
  if (!actives) return;
  /* Thomas sur les cases réelles ; les cases éteintes sont des lignes identité (φ = 0) */
  int c0 = GH, c1 = GH + N1 - 1;
  Ta[c0] = 0; Tc[c1] = 0;
  for (int c = c0 + 1; c <= c1; c++) {
    double w = Ta[c] / Tb[c - 1];
    Tb[c] -= w * Tc[c - 1];
    Td[c] -= w * Td[c - 1];
  }
  double *ph = Phi;   /* ζ n'est plus utile */
  ph[c1] = Td[c1] / Tb[c1];
  for (int c = c1 - 1; c >= c0; c--) ph[c] = (Td[c] - Tc[c] * ph[c + 1]) / Tb[c];
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    double mk = Msk[c];
    if (mk > 0) dQ[c] += mk * h[c] * ph[c];
  }
}

/* frottement de Manning semi-implicite et bornes, sur l'état (h, q) après une étape */
static void frottement(double *h, double *q, double dt) {
  double g = P[P_G], hs = P[P_HSEC], vmax = P[P_VMAX];
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    if (h[c] <= hs) { if (h[c] < 0) h[c] = 0; q[c] = 0; continue; }
    double n = Man[c] > 0 ? Man[c] : P[P_MANNING];
    double u = vit(h[c], q[c]);
    if (n > 0) {
      double he = h[c] > 0.01 ? h[c] : 0.01;
      double drag = g * n * n * ab(u) * pw(he, -4.0 / 3.0);
      u /= (1.0 + dt * drag);
    }
    if (u > vmax) u = vmax;
    if (u < -vmax) u = -vmax;
    q[c] = h[c] * u;
  }
}

/* masque de dispersion : profondeur suffisante, pas de déferlement à proximité */
static void masque(void) {
  double hd = P[P_HDISP];
  int deferle = P[P_DEFERLE] > 0.5;
  /* étendue de l'extinction autour d'une case qui déferle : ~ une demi-profondeur, au moins 2 cases */
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    double h = Hh[c];
    double m = h <= hd ? 0.0 : (h >= 2 * hd ? 1.0 : (h - hd) / hd);
    /* jamais à moins de deux cases d'une case trop mince ou sèche : le gabarit des dérivées y verrait le fond nu */
    for (int k = -2; k <= 2 && m > 0; k++) if (Hh[c + k] <= hd) m = 0;
    Msk[c] = m;
  }
  if (!deferle) return;
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    if (Brk[c] < 0.5) continue;
    int r = (int)(0.5 * Hh[c] / dx1); if (r < 2) r = 2; if (r > 40) r = 40;
    for (int k = -r - 2; k <= r + 2; k++) {
      int j = c + k;
      if (j < GH || j >= GH + N1) continue;
      int d = k < 0 ? -k : k;
      double w = d <= r ? 0.0 : (double)(d - r) / 3.0;   /* raccord doux sur 2 cases */
      if (w < Msk[j]) Msk[j] = w;
    }
  }
}

/* critère de déferlement : ∂ζ/∂t = −∂q/∂x ; début si > γi √(gh), suite tant que > γf √(gh) près d'une case déjà en déferlement */
static void deferlement(double dt) {
  double g = P[P_G], gi = P[P_GAMMA_I], gf = P[P_GAMMA_F], hs = P[P_HSEC];
  int on = P[P_DEFERLE] > 0.5;
  int nb = 0;
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    Zt[c] = -(Qq[c + 1] - Qq[c - 1]) / (2 * dx1);
  }
  /* Tb sert de copie de l'état précédent */
  for (int i = 0; i < N1 + 2 * GH; i++) Tb[i] = Brk[i];
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    double h = Hh[c];
    if (!on || h <= 10 * hs) { Brk[c] = 0; Age[c] = 0; continue; }
    double s = rc(g * h);
    int avant = Tb[c] > 0.5 || Tb[c - 1] > 0.5 || Tb[c + 1] > 0.5 || (c >= 2 && Tb[c - 2] > 0.5) || Tb[c + 2] > 0.5;
    int b = Zt[c] > gi * s || (avant && Zt[c] > gf * s);
    if (b) {
      if (!(Tb[c] > 0.5)) {
        /* l'âge suit la crête : on reprend celui de la voisine la plus âgée */
        double a = 0;
        for (int k = -2; k <= 2; k++) if (Tb[c + k] > 0.5 && Age[c + k] > a) a = Age[c + k];
        Age[c] = a;
      }
      Age[c] += dt;
      Brk[c] = 1; nb++;
    } else { Brk[c] = 0; Age[c] = 0; }
  }
  S[S_NB_DEF] = nb;
}

/* cible du batteur à l'abscisse x (m depuis le bord gauche), temps t : surface et vitesse moyenne */
static void cible(double x, double t, double d, double *eta, double *u) {
  double e = 0, v = 0, g = P[P_G];
  if (gen_type == GEN_COMPOSANTES) {
    double r = gen_rampe > 0 ? clampd((t - gen_t0) / gen_rampe, 0, 1) : 1;
    r = r * r * (3 - 2 * r);
    for (int n = 0; n < gen_n; n++) {
      double ph = gen_k[n] * x - gen_w[n] * (t - gen_t0) + gen_ph[n];
      double a = gen_a[n] * cs(ph);
      e += a;
      v += a * (gen_w[n] / gen_k[n]);   /* débit q = c η : moyenne nulle (pas d'eau ajoutée par la dérive de Stokes) */
    }
    e *= r; v *= r;
    v /= mx(1e-3, d + e);
  } else if (gen_type == GEN_SOLITAIRE) {
    double xi = x - gen_x0 - gen_c * (t - gen_t0);
    e = gen_H * sech2(gen_kappa * xi);
    v = gen_c * e / (d + e);
  } else if (gen_type == GEN_ONDE_N) {
    double xi = x - gen_x0 - gen_c * (t - gen_t0);
    double s2 = sech2(gen_kappa * xi);
    e = gen_signe * 2.598076211353316 * gen_H * s2 * th(gen_kappa * xi);   /* (3√3/2) H sech² tanh : sommet = H */
    v = gen_c * e / (d + e);
  } else if (gen_type == GEN_IMPULSION) {
    /* bosse gaussienne qui entre : longueur = célérité × durée du coup de volet */
    double l = mx(1e-3, 0.35 * gen_c * gen_duree);
    double xi = (x - gen_x0 - gen_c * (t - gen_t0)) / l;
    e = gen_H * ex(-xi * xi);
    v = gen_c * e / (d + e);
  }
  (void)g;
  *eta = e; *u = v;
}

/* zone de relaxation (batteur, à gauche) et zone absorbante (à droite) */
static void relaxation(double dt) {
  double L = P[P_RELAX_L], La = P[P_ABS_L], niv = P[P_NIVEAU], t = P[P_TEMPS];
  double taux = P[P_RELAX_TAUX];
  if (L > 0 && gen_type != GEN_RIEN) {
    for (int i = 0; i < N1; i++) {
      double x = (i + 0.5) * dx1;
      if (x >= L) break;
      int c = GH + i;
      double chi = 1.0 - x / L;                     /* 1 au mur, 0 au bout de la zone */
      double w = (ex(pw(chi, P[P_RELAX_EXP])) - 1.0) / (2.718281828459045 - 1.0);
      double f = 1.0 - ex(-dt * taux * w);
      double d = niv - B[c];
      if (d <= 0.01) continue;
      double e, u;
      cible(x, t, d, &e, &u);
      double ht = mx(0.0, d + e);
      Hh[c] += (ht - Hh[c]) * f;
      Qq[c] += (ht * u - Qq[c]) * f;
    }
  } else if (L > 0) {
    /* zone sans batteur : absorbe ce qui revient */
    for (int i = 0; i < N1; i++) {
      double x = (i + 0.5) * dx1;
      if (x >= L) break;
      int c = GH + i;
      double chi = 1.0 - x / L;
      double w = (ex(pw(chi, P[P_RELAX_EXP])) - 1.0) / (2.718281828459045 - 1.0);
      double f = 1.0 - ex(-dt * taux * w);
      double d = mx(0.0, niv - B[c]);
      Hh[c] += (d - Hh[c]) * f;
      Qq[c] += (0 - Qq[c]) * f;
    }
  }
  if (La > 0) {
    for (int i = N1 - 1; i >= 0; i--) {
      double x = (N1 - i - 0.5) * dx1;
      if (x >= La) break;
      int c = GH + i;
      double chi = 1.0 - x / La;
      double w = (ex(pw(chi, P[P_RELAX_EXP])) - 1.0) / (2.718281828459045 - 1.0);
      double f = 1.0 - ex(-dt * taux * w);
      double d = mx(0.0, niv - B[c]);
      Hh[c] += (d - Hh[c]) * f;
      Qq[c] += (0 - Qq[c]) * f;
    }
  }
}

/* soulèvement du fond : l'eau garde son épaisseur, la surface monte avec le fond */
static void soulevement(double dt) {
  if (!sou_actif) return;
  double t = P[P_TEMPS] + dt - sou_t0;
  double p = clampd(t / sou_duree, 0, 1);
  double f = 0.5 - 0.5 * cs(3.141592653589793 * p);   /* demi-cosinus (Hammack : soulèvement en ~durée) */
  double df = f - sou_fait;
  sou_fait = f;
  if (df != 0) {
    for (int i = 0; i < N1; i++) {
      double x = (i + 0.5) * dx1;
      double w;
      if (x < sou_x0 - sou_bord || x > sou_x1 + sou_bord) continue;
      if (x < sou_x0) w = 0.5 + 0.5 * cs(3.141592653589793 * (sou_x0 - x) / sou_bord);
      else if (x > sou_x1) w = 0.5 + 0.5 * cs(3.141592653589793 * (x - sou_x1) / sou_bord);
      else w = 1;
      B[GH + i] += sou_dz * w * df;
    }
  }
  if (p >= 1) sou_actif = 0;
}

static void ecume(double dt) {
  double g = P[P_G], vie = P[P_ECUME_VIE], gain = P[P_ECUME_GAIN], hs = P[P_HSEC];
  double dec = ex(-dt / vie), decSec = ex(-dt / (0.25 * vie));
  double E = 0;
  /* advection semi-lagrangienne par u */
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    double u = Uu[c];
    double p = i - u * dt / dx1;
    if (p < 0) p = 0;
    if (p > N1 - 1.000001) p = N1 - 1.000001;
    int i0 = (int)p;
    double tt = p - i0;
    double f = Foam[GH + i0] * (1 - tt) + Foam[GH + i0 + 1] * tt;
    FoamT[c] = f * (Hh[c] > 0.01 * P[P_HDISP] ? dec : decSec);
  }
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    double f = FoamT[c];
    if (Brk[c] > 0.5) {
      double s = rc(g * mx(Hh[c], hs));
      double r = Zt[c] / s;                       /* intensité : vitesse de montée de la surface */
      f += dt * gain * clampd(r, 0, 2);
      E += Zt[c] * Hh[c] * g;                     /* indicateur de puissance dissipée (W/m par m) */
    }
    Foam[c] = clampd(f, 0, 1);
  }
  S[S_ENERGIE_DEF] = E * dx1;
}

/* une étape de RK : (h, q) ← a·(h0, q0) + b·((hk, qk) + dt L(hk, qk)) */
static void etape(double dt, double a, double b) {
  fantomes(Hk, Qk);
  hyperbolique(Hk, Qk);
  dispersive(Hk, Qk);
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    double hn = Hk[c] + dt * dH[c], qn = Qk[c] + dt * dQ[c];
    Hh[c] = a * H0[c] + b * hn;
    Qq[c] = a * Q0[c] + b * qn;
    if (Hh[c] < 0) Hh[c] = 0;
  }
  frottement(Hh, Qq, b * dt);
}

static double dt_cfl(void) {
  double g = P[P_G], smax = 1e-3;
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    double h = Hh[c];
    if (h <= P[P_HSEC]) continue;
    double s = ab(vit(h, Qq[c])) + rc(g * h);
    if (s > smax) smax = s;
  }
  return P[P_CFL] * dx1 / smax;
}

static void un_pas(double dt) {
  t_bord = P[P_TEMPS];
  fantomes(Hh, Qq);
  deferlement(dt);
  masque();
  for (int i = 0; i < N1 + 2 * GH; i++) { H0[i] = Hh[i]; Q0[i] = Qq[i]; Hk[i] = Hh[i]; Qk[i] = Qq[i]; }
  soulevement(dt);
  /* SSP-RK3 (temps des étapes : t, t + dt, t + dt/2) */
  double t = P[P_TEMPS];
  t_bord = t; etape(dt, 0.0, 1.0);
  for (int i = 0; i < N1 + 2 * GH; i++) { Hk[i] = Hh[i]; Qk[i] = Qq[i]; }
  t_bord = t + dt; etape(dt, 0.75, 0.25);
  for (int i = 0; i < N1 + 2 * GH; i++) { Hk[i] = Hh[i]; Qk[i] = Qq[i]; }
  t_bord = t + 0.5 * dt; etape(dt, 1.0 / 3.0, 2.0 / 3.0);
  relaxation(dt);
  t_bord = t + dt; fantomes(Hh, Qq);
  for (int i = 0; i < N1 + 2 * GH; i++) Uu[i] = vit(Hh[i], Qq[i]);
  ecume(dt);
  P[P_TEMPS] += dt;
}

static void apres_pas(double dt) {
  double hr = P[P_HRUN], niv = P[P_NIVEAU], vol = 0, vm = 0, sech = ex(-dt / P[P_SECHAGE]);
  int rivage = -1;
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    double h = Hh[c], z = h + B[c];
    vol += h;
    if (h > P[P_HSEC] && z > MaxEta[c]) MaxEta[c] = z;
    Wet[c] = h > hr ? 1.0 : Wet[c] * sech;
    double u = ab(Uu[c]);
    if (u > vm) vm = u;
  }
  /* rivage : première case sèche en venant du large (gauche), au-delà de la zone du batteur */
  int i0 = (int)(P[P_RELAX_L] / dx1);
  for (int i = i0; i < N1; i++) if (Hh[GH + i] <= hr) { rivage = i; break; }
  if (rivage > 0) {
    int c = GH + rivage;
    /* interpolation entre la dernière case mouillée et la première sèche, sur la cote du fond */
    double h1 = Hh[c - 1], h2 = Hh[c];
    double t = (h1 - hr) / mx(1e-12, h1 - h2);
    t = clampd(t, 0, 1);
    double zb = B[c - 1] + t * (B[c] - B[c - 1]);
    S[S_RUNUP] = zb - niv;
    S[S_RIVAGE_X] = (rivage - 0.5 + t) * dx1;
    if (S[S_RUNUP] > S[S_RUNUP_MAX]) S[S_RUNUP_MAX] = S[S_RUNUP];
  }
  S[S_VOLUME] = vol * dx1;
  S[S_VMAX] = vm;
}

/* avance de dt secondes (sous-pas réglés par le nombre de Courant) ; rend le nombre de sous-pas */
__attribute__((export_name("h1_pas"))) int h1_pas(double dt) {
  double reste = dt;
  int n = 0;
  while (reste > 1e-12 && n < 10000) {
    double d = mn(mn(dt_cfl(), P[P_DTMAX]), reste);
    /* évite un dernier sous-pas minuscule */
    if (reste - d < 0.2 * d) d = reste;
    un_pas(d);
    apres_pas(d);
    reste -= d;
    n++;
  }
  /* la fenêtre de particules suit le canal, au même temps, avec ses propres sous-pas (souvent plus longs que ceux du canal) */
  if (Factif) f2_avance(dt);
  S[S_SOUSPAS] = n;
  S[S_DT] = n ? dt / n : 0;
  return n;
}

/* prépare l'état au repos : h = max(0, niveau − b), q = 0 ; les tableaux de fond et de Manning ont été écrits par JS */
__attribute__((export_name("h1_repos"))) void h1_repos(void) {
  double niv = P[P_NIVEAU];
  for (int i = 0; i < N1; i++) {
    int c = GH + i;
    Hh[c] = mx(0.0, niv - B[c]);
    Qq[c] = 0; Foam[c] = 0; Brk[c] = 0; Age[c] = 0; MaxEta[c] = -1e30;
    Wet[c] = Hh[c] > P[P_HRUN] ? 1 : 0;
  }
  fantomes(Hh, Qq);
  for (int i = 0; i < N1 + 2 * GH; i++) Uu[i] = vit(Hh[i], Qq[i]);
  S[S_RUNUP_MAX] = -1e30;
  P[P_TEMPS] = 0;
}

__attribute__((export_name("h1_ralentir"))) void h1_ralentir(void) { for (int k = 0; k < S_NB; k++) if (k == S_RUNUP_MAX) S[k] = -1e30; for (int i = 0; i < N1 + 2 * GH; i++) MaxEta[i] = -1e30; }

/* batteur : composantes (a, k, ω, φ) écrites une à une, puis gen_regler */
__attribute__((export_name("gen_comp"))) void gen_comp(int n, double a, double k, double w, double ph) {
  if (n < 0 || n >= NCOMP) return;
  gen_a[n] = a; gen_k[n] = k; gen_w[n] = w; gen_ph[n] = ph;
}
/* type, nombre de composantes, H, x0, c, κ, profondeur, signe, t0, durée, rampe */
__attribute__((export_name("gen_regler"))) void gen_regler(int type, int n, double H, double x0, double c, double kappa,
                                                            double d, double signe, double t0, double duree, double rampe) {
  gen_type = type; gen_n = n < NCOMP ? n : NCOMP; gen_H = H; gen_x0 = x0; gen_c = c; gen_kappa = kappa; gen_d = d;
  gen_signe = signe; gen_t0 = t0; gen_duree = duree > 1e-3 ? duree : 1e-3; gen_rampe = rampe;
}
__attribute__((export_name("sou_regler"))) void sou_regler(double x0, double x1, double bord, double dz, double duree) {
  sou_actif = 1; sou_x0 = x0; sou_x1 = x1; sou_bord = bord > 1e-6 ? bord : 1e-6; sou_dz = dz; sou_t0 = P[P_TEMPS];
  sou_duree = duree > 1e-3 ? duree : 1e-3; sou_fait = 0;
}

/* état scalaire (A / B, rejouable au bit près) : temps, batteur, soulèvement, statistiques ; les tableaux sont copiés par JS */
static double EB[64 + 4 * NCOMP];
__attribute__((export_name("etat_ptr"))) double *etat_ptr(void) { return EB; }
__attribute__((export_name("etat_lire"))) int etat_lire(void) {
  int k = 0;
  EB[k++] = gen_type; EB[k++] = gen_n; EB[k++] = gen_H; EB[k++] = gen_x0; EB[k++] = gen_c; EB[k++] = gen_kappa; EB[k++] = gen_d;
  EB[k++] = gen_signe; EB[k++] = gen_t0; EB[k++] = gen_duree; EB[k++] = gen_rampe;
  EB[k++] = sou_actif; EB[k++] = sou_x0; EB[k++] = sou_x1; EB[k++] = sou_bord; EB[k++] = sou_dz; EB[k++] = sou_t0; EB[k++] = sou_duree; EB[k++] = sou_fait;
  for (int i = 0; i < S_NB; i++) EB[k++] = S[i];
  k = 64;
  for (int n = 0; n < NCOMP; n++) { EB[k++] = gen_a[n]; EB[k++] = gen_k[n]; EB[k++] = gen_w[n]; EB[k++] = gen_ph[n]; }
  return k;
}
__attribute__((export_name("etat_ecrire"))) void etat_ecrire(void) {
  int k = 0;
  gen_type = (int)EB[k++]; gen_n = (int)EB[k++]; gen_H = EB[k++]; gen_x0 = EB[k++]; gen_c = EB[k++]; gen_kappa = EB[k++]; gen_d = EB[k++];
  gen_signe = EB[k++]; gen_t0 = EB[k++]; gen_duree = EB[k++]; gen_rampe = EB[k++];
  sou_actif = (int)EB[k++]; sou_x0 = EB[k++]; sou_x1 = EB[k++]; sou_bord = EB[k++]; sou_dz = EB[k++]; sou_t0 = EB[k++]; sou_duree = EB[k++]; sou_fait = EB[k++];
  for (int i = 0; i < S_NB; i++) S[i] = EB[k++];
  k = 64;
  for (int n = 0; n < NCOMP; n++) { gen_a[n] = EB[k++]; gen_k[n] = EB[k++]; gen_w[n] = EB[k++]; gen_ph[n] = EB[k++]; }
}
/* pointeurs vers les paramètres et les statistiques (lecture et écriture directes depuis JS) */
__attribute__((export_name("param_ptr"))) double *param_ptr(void) { return P; }
__attribute__((export_name("stat_ptr"))) double *stat_ptr(void) { return S; }

/* ═════════════════════════════ 2D : la côte du reçu, en WebAssembly ═════════════════════════════
 * Portage fidèle du pas de ShallowWaterSolver._substep (solver.js du module reçu « L'Eau ») : flux HLL selon x puis z,
 * reconstruction hydrostatique d'Audusse, vitesses de Kurganov-Petrova, murs, mise à jour avec Manning semi-implicite,
 * mémoire du mouillé, énergies de déferlement, de ressac et de galets, run-up, advection de l'écume, éponges du large et
 * des côtés. Mêmes expressions, dans le même ordre, mêmes tableaux (Float64 et Float32 comme dans le reçu) : la classe
 * du reçu garde tout le reste (relief, sculpture, bouées, A / B, tsunami, mode « houle courte ») et confie ces boucles
 * au module (voir houle-recu.js). Les valeurs visées des éponges sont calculées en JS par le reçu (_waveMakerElevation)
 * et passées dans r2_cible_large et r2_cible_cotes.
 * Une option (R_ECUME_DEFERLE = 1) remplace la naissance de l'écume « par faible profondeur » du reçu, cause de l'écume
 * collée au rivage, par la seule naissance au déferlement, avec le critère du bassin (∂η/∂t > γ √(g h)). */
static int RNX = 0, RNZ = 0, RN = 0;
static double *Rb, *Rh, *Rhu, *Rhv, *Ru, *Rv, *Reta, *Rdh, *Rdhu, *Rdhv, *RcibleL, *RcibleC, *RetaAv;
static double *Ssh, *Sse, *Ssu, *Ssv, *Th, *Thu, *Thv, *Dh0, *Dhu0, *Dhv0, *Tu, *Tv;
static float *Rmat, *Rwet, *Rfoam, *RfoamT, *Rbrk, *RmaxEta, *Rrun;
enum { R_G, R_DX, R_DZ, R_HALFW, R_HALFD, R_ETA0, R_MANNING, R_TEMPS, R_SINA, R_FORCAGE, R_HOULE, R_DECAY, R_DECAY_SEC,
       R_COSA, R_CELLAREA, R_ECUME_DEFERLE, R_GAMMA_I, R_GAMMA_F, R_COTES, R_HCOTE, R_NB };
enum { RS_VOL, RS_MAXSPD, RS_BREAKE, RS_BREAKCX, RS_SWASHE, RS_SWASHCX, RS_RECE, RS_RECCX, RS_CLIP, RS_FLUXBORD, RS_NB };
static double RP[R_NB], RS[RS_NB];
#define H_EPS 1e-6
#define KP_EPS 0.015
#define SQRT2 1.4142135623730951

/* Math.hypot de V8 pour deux termes : division par le plus grand, somme compensée, racine */
static double hypot2(double x, double y) {
  double a = ab(x), b = ab(y);
  double m = a > b ? a : b;
  if (m == 0) return 0;
  double c = 0, s = 0, k, t, p;
  k = a / m; t = k * k - c; p = s + t; c = (p - s) - t; s = p;
  k = b / m; t = k * k - c; p = s + t; c = (p - s) - t; s = p;
  return rc(s) * m;
}
/* Math.cbrt : celle de fdlibm (FreeBSD s_cbrt.c), que V8 reprend */
static double cbrt_(double x) {
  bits u; u.d = x;
  unsigned int hx = (unsigned int)(u.u >> 32), low = (unsigned int)u.u, sign = hx & 0x80000000u, high;
  double r, s, t = 0.0, w;
  hx ^= sign;
  if (hx >= 0x7ff00000u) return x + x;
  if (hx < 0x00100000u) {
    if ((hx | low) == 0) return x;
    bits v; v.u = (unsigned long long)0x43500000u << 32; t = v.d; t *= x;
    v.d = t; high = (unsigned int)(v.u >> 32);
    v.u = (unsigned long long)(sign | ((high & 0x7fffffffu) / 3 + 696219795u)) << 32; t = v.d;
  } else { bits v; v.u = (unsigned long long)(sign | (hx / 3 + 715094163u)) << 32; t = v.d; }
  r = (t * t) * (t / x);
  t = t * ((1.87595182427177009643 + r * (-1.88497979543377169875 + r * 1.621429720105354466140)) +
           ((r * r) * r) * (-0.758397934778766047437 + r * 0.145996192886612446982));
  { bits v; v.d = t; v.u = (v.u + 0x80000000ULL) & 0xffffffffc0000000ULL; t = v.d; }
  s = t * t; r = x / s; w = t + t; r = (r - t) / (w + r); t = t + t * r;
  return t;
}
static inline double sstep(double e0, double e1, double x) { double t = (x - e0) / (e1 - e0); t = t < 0 ? 0 : (t > 1 ? 1 : t); return t * t * (3 - 2 * t); }

__attribute__((export_name("r2_init"))) int r2_init(int nx, int nz) {
  tas_reinit();
  RNX = nx; RNZ = nz; RN = nx * nz;
  double **d[] = { &Rb, &Rh, &Rhu, &Rhv, &Ru, &Rv, &Reta, &Rdh, &Rdhu, &Rdhv, &RetaAv,
                   &Ssh, &Sse, &Ssu, &Ssv, &Th, &Thu, &Thv, &Dh0, &Dhu0, &Dhv0, &Tu, &Tv };
  for (usize i = 0; i < sizeof(d) / sizeof(d[0]); i++) { *d[i] = tab(RN); if (!*d[i]) return 0; }
  float **f[] = { &Rmat, &Rwet, &Rfoam, &RfoamT, &Rbrk, &RmaxEta };
  for (usize i = 0; i < sizeof(f) / sizeof(f[0]); i++) { *f[i] = (float *)alloue((usize)RN * 4); if (!*f[i]) return 0; }
  Rrun = (float *)alloue((usize)nx * 4);
  RcibleL = tab(nx); RcibleC = tab(nz * 16);
  if (!RcibleC) return 0;
  RP[R_GAMMA_I] = 0.6; RP[R_GAMMA_F] = 0.3;
  return 1;
}
/* 0 b, 1 h, 2 hu, 3 hv, 4 u, 5 v, 6 eta, 7 dh, 8 dhu, 9 dhv (Float64) ; 10 mat, 11 mouillé, 12 écume, 13 écume (tampon),
 * 14 déferlement, 15 surface max (Float32) ; 16 run-up par colonne (Float32, nx) ; 17 cible du large (nx), 18 cibles des côtés (8 nz) */
__attribute__((export_name("r2_ptr"))) void *r2_ptr(int k) {
  void *a[] = { Rb, Rh, Rhu, Rhv, Ru, Rv, Reta, Rdh, Rdhu, Rdhv, Rmat, Rwet, Rfoam, RfoamT, Rbrk, RmaxEta, Rrun, RcibleL, RcibleC, RetaAv };
  return (k >= 0 && k < (int)(sizeof(a) / sizeof(a[0]))) ? a[k] : 0;
}
__attribute__((export_name("r2_param_ptr"))) double *r2_param_ptr(void) { return RP; }
__attribute__((export_name("r2_stat_ptr"))) double *r2_stat_ptr(void) { return RS; }

/* étapes 1 à 3 du pas du reçu : flux, murs, mise à jour (le soulèvement du tsunami, étape 0, reste en JS) */
/* 3) mise à jour conservative + Manning semi-implicite + bornes, à partir des incréments dh, dhu, dhv */
static void r2_maj(double dt) {
  int nx = RNX, nz = RNZ;
  double g = RP[R_G], dx = RP[R_DX], dz = RP[R_DZ], invDx = 1.0 / dx, invDz = 1.0 / dz;
  double *b = Rb, *h = Rh, *hu = Rhu, *hv = Rhv, *u = Ru, *v = Rv, *eta = Reta, *dh = Rdh, *dhu = Rdhu, *dhv = Rdhv;
  const double kp4 = KP_EPS * KP_EPS * KP_EPS * KP_EPS;
  double gManning2 = g * RP[R_MANNING] * RP[R_MANNING];
  double maxSpd = 0, vol = 0, breakE = 0, breakCX = 0, swashE = 0, swashCX = 0, recE = 0, recCX = 0;
  double eta0 = RP[R_ETA0], halfW = RP[R_HALFW], halfD = RP[R_HALFD];
  int deferleSeul = RP[R_ECUME_DEFERLE] > 0.5;
  double gi = RP[R_GAMMA_I], gf = RP[R_GAMMA_F];
  for (int j = 0; j < nz; j++) {
    double z = -halfD + (j + 0.5) * dz;
    int row = j * nx;
    for (int i = 0; i < nx; i++) {
      int idx = row + i;
      double oldH = h[idx];
      double newH = oldH + dh[idx], newHu = hu[idx] + dhu[idx], newHv = hv[idx] + dhv[idx];
      if (newH < 0.0) { if (newH < -1e-5) RS[RS_CLIP] += 1; newH = 0.0; }
      if (newH <= H_EPS) { newHu = 0.0; newHv = 0.0; u[idx] = 0.0; v[idx] = 0.0; }
      else {
        double h2 = newH * newH, h4 = h2 * h2;
        double invDen = (SQRT2 * newH) / rc(h4 + (h4 > kp4 ? h4 : kp4));
        double ux = newHu * invDen, vz = newHv * invDen;
        double spd = hypot2(ux, vz);
        double hEff = newH > 0.015 ? newH : 0.015;
        double matBoost = Rmat[idx] > 0.5 ? 1.55 : 1.0;
        double invH43 = 1.0 / (hEff * cbrt_(hEff));
        double drag = gManning2 * matBoost * spd * invH43;
        double damp = 1.0 / (1.0 + dt * drag);
        double filmDamp = newH < 0.04 ? mx(0.88, newH / 0.04) : 1.0;
        double totalDamp = damp * (1.0 - (1.0 - filmDamp) * dt * 2.5);
        ux *= totalDamp; vz *= totalDamp;
        const double maxAllow = 7.5;
        double sAfter = hypot2(ux, vz);
        if (sAfter > maxAllow) { double sc = maxAllow / sAfter; ux *= sc; vz *= sc; }
        if (sAfter > maxSpd) maxSpd = sAfter;
        newHu = newH * ux; newHv = newH * vz;
        u[idx] = ux; v[idx] = vz;
      }
      h[idx] = newH; hu[idx] = newHu; hv[idx] = newHv;
      double newEta = b[idx] + newH;
      eta[idx] = newEta;
      if (newEta > RmaxEta[idx]) RmaxEta[idx] = (float)newEta;
      vol += newH;
      if (newH > 0.0045) Rwet[idx] = 1.0f;
      else Rwet[idx] = (float)mx(0.0, Rwet[idx] - dt * 0.036);
      if (newH > 0.008 && i > 0 && i < nx - 1 && j > 0 && j < nz - 1) {
        double detax = (eta[idx + 1] - eta[idx - 1]) * (0.5 * invDx);
        double detaz = (eta[idx + nx] - eta[idx - nx]) * (0.5 * invDz);
        double slope = hypot2(detax, detaz);
        double hRatio = (newEta - eta0) / mx(0.25, newH);
        double spd = hypot2(u[idx], v[idx]);
        double brk, sw;
        if (!deferleSeul) {
          brk = sstep(0.065, 0.20, slope) * sstep(0.06, 0.34, hRatio) * sstep(0.22, 1.15, spd);
          sw = (newH < 0.28 && spd > 0.20) ? sstep(0.20, 1.05, spd) * (1.0 - newH / 0.28) : 0.0;
        } else {
          /* [Voyages] déferlement seulement : la surface monte plus vite que γ √(g h) (hystérésis : γf si la case déferlait déjà) */
          double detadt = (newEta - RetaAv[idx]) / dt, c = rc(g * newH);
          double seuil = (Rbrk[idx] > 0.3 ? gf : gi) * c;
          brk = sstep(seuil, 1.6 * seuil, detadt) * sstep(0.03, 0.1, slope);
          /* sur une grille grossière (1 à 2 m) le front ne devient jamais assez raide : on y ajoute le critère de la crête haute
           * sur le fond (crête à ~0,6 H au-dessus du repos, H/h ≈ 0,78 : η/h ≈ 0,45), front montant ; le ressaut se garde tant que η/h > 0,2 */
          double prof = eta0 - b[idx];   /* profondeur au repos */
          double rap = (newEta - eta0) / mx(0.05, prof);
          double haute = (detadt > 0.05 * c && prof > 0.1) ? sstep(0.42, 0.6, rap) : 0.0;
          double garde = (Rbrk[idx] > 0.3 && detadt > 0.0) ? 0.9 * sstep(0.12, 0.25, rap) : 0.0;
          brk = mx(brk, mx(haute, garde));
          /* pas de déferlement dans les bandes où le batteur et les côtés forcent la surface */
          if (j >= nz - 8 || (RP[R_COTES] > 0.5 && (i < 8 || i >= nx - 8))) brk = 0.0;
          sw = 0.0;
        }
        double foamGen = mx(brk * 2.1, sw * 1.15);
        Rbrk[idx] = (float)mx(Rbrk[idx] * (1.0 - dt * 2.6), brk);
        Rfoam[idx] = (float)mn(1.0, Rfoam[idx] + foamGen * dt * 3.1);
        double wx = -halfW + (i + 0.5) * dx;
        if (brk > 0.05) { breakE += brk * newH; breakCX += wx * brk * newH; }
        if (!deferleSeul) {
          if (sw > 0.08 && v[idx] < -0.15) { swashE += sw; swashCX += wx * sw; }
        } else if (newH < 0.28 && spd > 0.2 && v[idx] < -0.15) {
          /* le son du ressac garde son énergie, sans faire d'écume */
          double s2 = sstep(0.20, 1.05, spd) * (1.0 - newH / 0.28);
          if (s2 > 0.08) { swashE += s2; swashCX += wx * s2; }
        }
        if (newH < 0.16 && v[idx] > 0.18 && Rwet[idx] > 0.5) {
          double rec = sstep(0.18, 0.95, v[idx]) * (1.0 - newH / 0.16);
          recE += rec; recCX += wx * rec;
        }
      } else {
        Rbrk[idx] = (float)mx(0.0, Rbrk[idx] - dt * 3.5);
      }
      if (newH > 0.015 && z < Rrun[i] && z < 4.0) Rrun[i] = (float)z;
    }
  }
  RS[RS_VOL] = vol; RS[RS_MAXSPD] = maxSpd; RS[RS_BREAKE] = breakE; RS[RS_BREAKCX] = breakCX;
  RS[RS_SWASHE] = swashE; RS[RS_SWASHCX] = swashCX; RS[RS_RECE] = recE; RS[RS_RECCX] = recCX;
}

__attribute__((export_name("r2_flux"))) void r2_flux(double dt) {
  int nx = RNX, nz = RNZ, N = RN;
  double g = RP[R_G], dx = RP[R_DX], dz = RP[R_DZ], invDx = 1.0 / dx, invDz = 1.0 / dz;
  double *b = Rb, *h = Rh, *hu = Rhu, *hv = Rhv, *u = Ru, *v = Rv, *eta = Reta, *dh = Rdh, *dhu = Rdhu, *dhv = Rdhv;
  const double halfG = 0.5 * g;
  for (int i = 0; i < N; i++) { dh[i] = 0; dhu[i] = 0; dhv[i] = 0; }
  if (RP[R_ECUME_DEFERLE] > 0.5) for (int i = 0; i < N; i++) RetaAv[i] = eta[i];
  const double cDx = dt * invDx;
  const double kp4 = KP_EPS * KP_EPS * KP_EPS * KP_EPS;
  for (int j = 0; j < nz; j++) {
    int row = j * nx;
    for (int i = 0; i < nx - 1; i++) {
      int L = row + i, R = L + 1;
      double hL = h[L], hR = h[R];
      if (hL <= H_EPS && hR <= H_EPS) continue;
      double bL = b[L], bR = b[R], bStar = bL > bR ? bL : bR;
      double hStarL = hL + bL - bStar, hStarR = hR + bR - bStar;
      double hsL = hStarL > 0.0 ? hStarL : 0.0, hsR = hStarR > 0.0 ? hStarR : 0.0;
      double pOrigL = halfG * hL * hL, pOrigR = halfG * hR * hR;
      if (hsL <= H_EPS && hsR <= H_EPS) { dhu[L] -= pOrigL * cDx; dhu[R] += pOrigR * cDx; continue; }
      double uL = 0.0, vL = 0.0, uR = 0.0, vR = 0.0;
      if (hL > H_EPS) { double hL2 = hL * hL, hL4 = hL2 * hL2; double invDenL = (SQRT2 * hL) / rc(hL4 + (hL4 > kp4 ? hL4 : kp4)); uL = hu[L] * invDenL; vL = hv[L] * invDenL; }
      if (hR > H_EPS) { double hR2 = hR * hR, hR4 = hR2 * hR2; double invDenR = (SQRT2 * hR) / rc(hR4 + (hR4 > kp4 ? hR4 : kp4)); uR = hu[R] * invDenR; vR = hv[R] * invDenR; }
      double cL = rc(g * hsL), cR = rc(g * hsR);
      double sL = uL - cL < uR - cR ? uL - cL : uR - cR;
      double sR = uL + cL > uR + cR ? uL + cL : uR + cR;
      double pL = halfG * hsL * hsL, pR = halfG * hsR * hsR, qxL = hsL * uL, qxR = hsR * uR;
      double fH, fHU, fHV;
      if (sL >= 0.0) { fH = qxL; fHU = qxL * uL + pL; fHV = qxL * vL; }
      else if (sR <= 0.0) { fH = qxR; fHU = qxR * uR + pR; fHV = qxR * vR; }
      else {
        double invS = 1.0 / (sR - sL), sLsR = sL * sR;
        fH = (sR * qxL - sL * qxR + sLsR * (hsR - hsL)) * invS;
        fHU = (sR * (qxL * uL + pL) - sL * (qxR * uR + pR) + sLsR * (qxR - qxL)) * invS;
        fHV = (sR * (qxL * vL) - sL * (qxR * vR) + sLsR * (hsR * vR - hsL * vL)) * invS;
      }
      dh[L] -= fH * cDx; dh[R] += fH * cDx;
      dhu[L] -= (fHU - pL + pOrigL) * cDx; dhu[R] += (fHU - pR + pOrigR) * cDx;
      dhv[L] -= fHV * cDx; dhv[R] += fHV * cDx;
    }
  }
  const double cDz = dt * invDz;
  for (int j = 0; j < nz - 1; j++) {
    int row = j * nx, rowN = row + nx;
    for (int i = 0; i < nx; i++) {
      int L = row + i, R = rowN + i;
      double hL = h[L], hR = h[R];
      if (hL <= H_EPS && hR <= H_EPS) continue;
      double bL = b[L], bR = b[R], bStar = bL > bR ? bL : bR;
      double hStarL = hL + bL - bStar, hStarR = hR + bR - bStar;
      double hsL = hStarL > 0.0 ? hStarL : 0.0, hsR = hStarR > 0.0 ? hStarR : 0.0;
      double pOrigL = halfG * hL * hL, pOrigR = halfG * hR * hR;
      if (hsL <= H_EPS && hsR <= H_EPS) { dhv[L] -= pOrigL * cDz; dhv[R] += pOrigR * cDz; continue; }
      double uL = 0.0, vL = 0.0, uR = 0.0, vR = 0.0;
      if (hL > H_EPS) { double hL2 = hL * hL, hL4 = hL2 * hL2; double invDenL = (SQRT2 * hL) / rc(hL4 + (hL4 > kp4 ? hL4 : kp4)); uL = hu[L] * invDenL; vL = hv[L] * invDenL; }
      if (hR > H_EPS) { double hR2 = hR * hR, hR4 = hR2 * hR2; double invDenR = (SQRT2 * hR) / rc(hR4 + (hR4 > kp4 ? hR4 : kp4)); uR = hu[R] * invDenR; vR = hv[R] * invDenR; }
      double cL = rc(g * hsL), cR = rc(g * hsR);
      double sL = vL - cL < vR - cR ? vL - cL : vR - cR;
      double sR = vL + cL > vR + cR ? vL + cL : vR + cR;
      double pL = halfG * hsL * hsL, pR = halfG * hsR * hsR, qzL = hsL * vL, qzR = hsR * vR;
      double gH, gHU, gHV;
      if (sL >= 0.0) { gH = qzL; gHU = qzL * uL; gHV = qzL * vL + pL; }
      else if (sR <= 0.0) { gH = qzR; gHU = qzR * uR; gHV = qzR * vR + pR; }
      else {
        double invS = 1.0 / (sR - sL), sLsR = sL * sR;
        gH = (sR * qzL - sL * qzR + sLsR * (hsR - hsL)) * invS;
        gHU = (sR * (qzL * uL) - sL * (qzR * uR) + sLsR * (hsR * uR - hsL * uL)) * invS;
        gHV = (sR * (qzL * vL + pL) - sL * (qzR * vR + pR) + sLsR * (qzR - qzL)) * invS;
      }
      dh[L] -= gH * cDz; dh[R] += gH * cDz;
      dhu[L] -= gHU * cDz; dhu[R] += gHU * cDz;
      dhv[L] -= (gHV - pL + pOrigL) * cDz; dhv[R] += (gHV - pR + pOrigR) * cDz;
    }
  }
  for (int j = 0; j < nz; j++) {
    int iL = j * nx, iR = iL + nx - 1;
    if (h[iL] > H_EPS) dhu[iL] += halfG * h[iL] * h[iL] * cDx;
    if (h[iR] > H_EPS) dhu[iR] -= halfG * h[iR] * h[iR] * cDx;
  }
  int lastRow = (nz - 1) * nx;
  for (int i = 0; i < nx; i++) {
    if (h[i] > H_EPS) dhv[i] += halfG * h[i] * h[i] * cDz;
    int idxS = lastRow + i;
    if (h[idxS] > H_EPS) dhv[idxS] -= halfG * h[idxS] * h[idxS] * cDz;
  }

  r2_maj(dt);
}

/* étapes 5 et 6 : advection de l'écume, éponges du large (batteur) et des côtés ; RS[RS_VOL] est complété */
__attribute__((export_name("r2_bords"))) void r2_bords(double dt) {
  int nx = RNX, nz = RNZ;
  double g = RP[R_G], dx = RP[R_DX], dz = RP[R_DZ], invDx = 1.0 / dx, invDz = 1.0 / dz;
  double *b = Rb, *h = Rh, *hu = Rhu, *hv = Rhv, *u = Ru, *v = Rv, *eta = Reta;
  double decay = RP[R_DECAY], decaySec = RP[R_DECAY_SEC];
  float *foam = Rfoam, *foamTmp = RfoamT;
  for (int j = 0; j < nz; j++) {
    int row = j * nx;
    for (int i = 0; i < nx; i++) {
      int idx = row + i;
      double f0 = foam[idx];
      if (f0 < 0.002 && h[idx] <= H_EPS) { foamTmp[idx] = 0.0f; continue; }
      double px = mx(0, mn(nx - 1.001, i - u[idx] * dt * invDx));
      double pz = mx(0, mn(nz - 1.001, j - v[idx] * dt * invDz));
      int i0 = (int)fl(px), j0 = (int)fl(pz);
      double tx = px - i0, tz = pz - j0;
      double fAdv = foam[j0 * nx + i0] * (1 - tx) * (1 - tz) + foam[j0 * nx + (i0 + 1)] * tx * (1 - tz) +
                    foam[(j0 + 1) * nx + i0] * (1 - tx) * tz + foam[(j0 + 1) * nx + (i0 + 1)] * tx * tz;
      double localDecay = h[idx] < 0.01 ? decay * decaySec : decay;
      foamTmp[idx] = (float)(fAdv * localDecay);
    }
  }
  for (int i = 0; i < RN; i++) foam[i] = foamTmp[i];

  double eta0 = RP[R_ETA0], cellArea = RP[R_CELLAREA], halfD = RP[R_HALFD];
  int hasForcing = RP[R_FORCAGE] > 0.5, waveOn = RP[R_HOULE] > 0.5;
  double sa = RP[R_SINA], ca = RP[R_COSA];   /* Math.sin et Math.cos de la direction, calculés par JS */
  double vol = 0, flux = 0;
  const int spongeRows = 7;
  for (int j = nz - spongeRows; j < nz; j++) {
    double s = (double)(j - (nz - spongeRows)) / (spongeRows - 1);
    double damp = s * s * (hasForcing ? 0.58 : 0.34);
    int row = j * nx;
    for (int i = 0; i < nx; i++) {
      int idx = row + i;
      if (b[idx] >= eta0 - 0.05) continue;
      double targetEta = hasForcing ? (eta0 + RcibleL[i]) : eta0;
      double targetH = mx(0.0, targetEta - b[idx]);
      double hOld = h[idx];
      double hMix = hOld + (targetH - hOld) * damp;
      double cWave = rc(g * mx(0.2, targetH));
      double targetEtaPert = targetEta - eta0;
      double targetU = targetEtaPert * cWave * sa / mx(0.4, targetH);
      double targetV = -targetEtaPert * cWave * ca / mx(0.4, targetH);
      flux += (hMix - hOld) * cellArea;
      h[idx] = hMix;
      hu[idx] = hu[idx] + (targetH * targetU - hu[idx]) * damp * 0.72;
      hv[idx] = hv[idx] + (targetH * targetV - hv[idx]) * damp * 0.72;
      u[idx] = hMix > H_EPS ? hu[idx] / hMix : 0;
      v[idx] = hMix > H_EPS ? hv[idx] / hMix : 0;
      eta[idx] = b[idx] + hMix;
      vol += (hMix - hOld);
    }
  }
  if (RP[R_COTES] > 0.5) {
    /* [Voyages] côtés de la plage : bande de 8 colonnes où la surface ET les vitesses sont ramenées vers la houle incidente
     * (cibles calculées en chaque case de la bande) : les crêtes restent droites jusqu'au bord, sans réflexion en V */
    const int bande = 8;
    for (int j = 2; j < nz - 1; j++) {
      int row = j * nx;
      for (int k = 0; k < bande; k++) {
        double q = (double)(bande - k) / bande, damp = q * q * 0.3;
        for (int c = 0; c < 2; c++) {
          int i = c == 0 ? k : nx - 1 - k, idx = row + i;
          if (b[idx] >= eta0 - mx(0.05, RP[R_HCOTE])) continue;   /* près du bord, la houle a changé : on ne la force plus */
          double e = waveOn ? RcibleC[(j * 2 + c) * bande + k] : 0;
          double tH = mx(0.0, eta0 + e - b[idx]);
          double cw = rc(g * mx(0.2, tH));
          double tU = e * cw * sa / mx(0.4, tH), tV = -e * cw * ca / mx(0.4, tH);
          double hOld = h[idx], hMix = hOld + (tH - hOld) * damp;
          flux += (hMix - hOld) * cellArea; vol += hMix - hOld;
          h[idx] = hMix;
          hu[idx] += (tH * tU - hu[idx]) * damp;
          hv[idx] += (tH * tV - hv[idx]) * damp;
          u[idx] = hMix > H_EPS ? hu[idx] / hMix : 0; v[idx] = hMix > H_EPS ? hv[idx] / hMix : 0;
          eta[idx] = b[idx] + hMix;
        }
      }
    }
    RS[RS_VOL] += vol;
    RS[RS_FLUXBORD] = flux;
    return;
  }
  const int sideSponge = 4;
  for (int j = 2; j < nz - 1; j++) {
    int row = j * nx;
    double z = -halfD + (j + 0.5) * dz;
    (void)z;
    for (int k = 0; k < sideSponge; k++) {
      double q = (double)(sideSponge - k) / sideSponge;
      double damp = q * q * 0.14;
      for (int c = 0; c < 2; c++) {
        int i = c == 0 ? k : nx - 1 - k;
        int idx = row + i;
        if (b[idx] >= eta0 - 0.05) continue;
        double bgEta = waveOn ? RcibleC[j * 8 + c * 4 + k] : 0;
        double targetH = mx(0, eta0 + bgEta - b[idx]);
        if (ab(eta[idx] - eta0) > 1e-4 && !hasForcing) {
          double dhS = (eta0 - b[idx] - h[idx]) * damp;
          flux += dhS * cellArea;
          h[idx] += dhS;
          hu[idx] *= (1 - damp * 0.8);
          hv[idx] *= (1 - damp * 0.8);
          eta[idx] = b[idx] + h[idx];
          vol += dhS;
        } else if (hasForcing && ab(h[idx] - targetH) > 0.02) {
          double dhS = (targetH - h[idx]) * damp * 0.25;
          flux += dhS * cellArea;
          h[idx] += dhS;
          eta[idx] = b[idx] + h[idx];
          vol += dhS;
        }
      }
    }
  }
  RS[RS_VOL] += vol;
  RS[RS_FLUXBORD] = flux;
}

/* pas de temps sûr (nombre de Courant), comme _computeSafeDt du reçu */
__attribute__((export_name("r2_dtcfl"))) double r2_dtcfl(double cfl) {
  double g = RP[R_G], maxWaveSpeed = 0.5;
  for (int i = 0; i < RN; i++) {
    double hi = Rh[i];
    if (hi <= H_EPS) continue;
    double invH = 1.0 / hi, ux = Rhu[i] * invH, vz = Rhv[i] * invH, c = rc(g * hi);
    double sx = ab(ux) + c, sz = ab(vz) + c;
    if (sx > maxWaveSpeed) maxWaveSpeed = sx;
    if (sz > maxWaveSpeed) maxWaveSpeed = sz;
  }
  return mx(0.004, cfl * mn(RP[R_DX], RP[R_DZ]) / maxWaveSpeed);
}

/* ───── ordre 2 en espace et en temps (côte et plage du module) ─────
 * Reconstruction MUSCL de (h, η, u, v) par direction (minmod sur h : positivité ; van Albada ailleurs), ordre 1 près des
 * cases sèches, reconstruction hydrostatique d'Audusse d'ordre 2 (terme source centré −g h (Δη − Δh)), schéma de Heun
 * (Runge-Kutta SSP d'ordre 2). Même mise à jour finale que le reçu (r2_maj : frottement, mouillé, écume, run-up). */
static inline double mm2(double a, double b) { return a * b <= 0 ? 0.0 : (ab(a) < ab(b) ? a : b); }
static inline double va2(double a, double b) { return a * b <= 0 ? 0.0 : (a * b * (a + b)) / (a * a + b * b); }
static void flux2(const double *h, const double *hu, const double *hv, double dt) {
  int nx = RNX, nz = RNZ, N = RN;
  double g = RP[R_G], halfG = 0.5 * g, cDx = dt / RP[R_DX], cDz = dt / RP[R_DZ];
  const double kp4 = KP_EPS * KP_EPS * KP_EPS * KP_EPS;
  double *b = Rb, *dh = Rdh, *dhu = Rdhu, *dhv = Rdhv;
  for (int k = 0; k < N; k++) {
    dh[k] = 0; dhu[k] = 0; dhv[k] = 0;
    double hk = h[k];
    if (hk > H_EPS) { double h2 = hk * hk, h4 = h2 * h2, inv = (SQRT2 * hk) / rc(h4 + (h4 > kp4 ? h4 : kp4)); Tu[k] = hu[k] * inv; Tv[k] = hv[k] * inv; }
    else { Tu[k] = 0; Tv[k] = 0; }
  }
  for (int dir = 0; dir < 2; dir++) {
    int st = dir == 0 ? 1 : nx;                    /* pas d'indice vers la voisine */
    double cD = dir == 0 ? cDx : cDz;
    double *dqn = dir == 0 ? dhu : dhv, *dqt = dir == 0 ? dhv : dhu;   /* normale et tangente à la face */
    const double *un = dir == 0 ? Tu : Tv, *ut = dir == 0 ? Tv : Tu;
    /* pentes limitées */
    for (int j = 0; j < nz; j++) for (int i = 0; i < nx; i++) {
      int k = j * nx + i;
      int bord = dir == 0 ? (i == 0 || i == nx - 1) : (j == 0 || j == nz - 1);
      if (bord || h[k] <= H_EPS || h[k - st] <= H_EPS || h[k + st] <= H_EPS) { Ssh[k] = Sse[k] = Ssu[k] = Ssv[k] = 0; continue; }
      double em = h[k - st] + b[k - st], e0 = h[k] + b[k], ep = h[k + st] + b[k + st];
      Ssh[k] = mm2(h[k] - h[k - st], h[k + st] - h[k]);
      Sse[k] = va2(e0 - em, ep - e0);
      Ssu[k] = va2(un[k] - un[k - st], un[k + st] - un[k]);
      Ssv[k] = va2(ut[k] - ut[k - st], ut[k + st] - ut[k]);
    }
    int jmax = dir == 0 ? nz : nz - 1, imax = dir == 0 ? nx - 1 : nx;
    for (int j = 0; j < jmax; j++) for (int i = 0; i < imax; i++) {
      int L = j * nx + i, R = L + st;
      double hfL = h[L] + 0.5 * Ssh[L], hfR = h[R] - 0.5 * Ssh[R];
      if (hfL <= H_EPS && hfR <= H_EPS) continue;
      double efL = h[L] + b[L] + 0.5 * Sse[L], efR = h[R] + b[R] - 0.5 * Sse[R];
      double bfL = efL - hfL, bfR = efR - hfR, bS = bfL > bfR ? bfL : bfR;
      double hsL = mx(0.0, hfL + bfL - bS), hsR = mx(0.0, hfR + bfR - bS);
      double pOL = halfG * hfL * hfL, pOR = halfG * hfR * hfR;
      if (hsL <= H_EPS && hsR <= H_EPS) { dqn[L] -= pOL * cD; dqn[R] += pOR * cD; continue; }
      double uL = h[L] > H_EPS ? un[L] + 0.5 * Ssu[L] : 0, vL = h[L] > H_EPS ? ut[L] + 0.5 * Ssv[L] : 0;
      double uR = h[R] > H_EPS ? un[R] - 0.5 * Ssu[R] : 0, vR = h[R] > H_EPS ? ut[R] - 0.5 * Ssv[R] : 0;
      double cL = rc(g * hsL), cR = rc(g * hsR), sL, sR;
      if (hsR <= H_EPS) { sL = uL - cL; sR = uL + 2 * cL; }
      else if (hsL <= H_EPS) { sL = uR - 2 * cR; sR = uR + cR; }
      else { sL = mn(uL - cL, uR - cR); sR = mx(uL + cL, uR + cR); }
      double pL = halfG * hsL * hsL, pR = halfG * hsR * hsR, qL = hsL * uL, qR = hsR * uR;
      double fH, fN, fT;
      if (sL >= 0.0) { fH = qL; fN = qL * uL + pL; fT = qL * vL; }
      else if (sR <= 0.0) { fH = qR; fN = qR * uR + pR; fT = qR * vR; }
      else {
        double iS = 1.0 / (sR - sL), sLR = sL * sR;
        fH = (sR * qL - sL * qR + sLR * (hsR - hsL)) * iS;
        fN = (sR * (qL * uL + pL) - sL * (qR * uR + pR) + sLR * (qR - qL)) * iS;
        fT = (sR * (qL * vL) - sL * (qR * vR) + sLR * (hsR * vR - hsL * vL)) * iS;
      }
      dh[L] -= fH * cD; dh[R] += fH * cD;
      dqn[L] -= (fN - pL + pOL) * cD; dqn[R] += (fN - pR + pOR) * cD;
      dqt[L] -= fT * cD; dqt[R] += fT * cD;
    }
    /* source centrée d'Audusse d'ordre 2, et pression contre les murs extérieurs */
    for (int k = 0; k < N; k++) if (h[k] > H_EPS) dqn[k] += -g * h[k] * (Sse[k] - Ssh[k]) * cD;
    if (dir == 0) for (int j = 0; j < nz; j++) { int iL = j * nx, iR = iL + nx - 1; if (h[iL] > H_EPS) dhu[iL] += halfG * h[iL] * h[iL] * cD; if (h[iR] > H_EPS) dhu[iR] -= halfG * h[iR] * h[iR] * cD; }
    else { int last = (nz - 1) * nx; for (int i = 0; i < nx; i++) { if (h[i] > H_EPS) dhv[i] += halfG * h[i] * h[i] * cD; if (h[last + i] > H_EPS) dhv[last + i] -= halfG * h[last + i] * h[last + i] * cD; } }
  }
}

__attribute__((export_name("r2_pas2"))) void r2_pas2(double dt) {
  int N = RN;
  for (int k = 0; k < N; k++) RetaAv[k] = Reta[k];
  flux2(Rh, Rhu, Rhv, dt);
  for (int k = 0; k < N; k++) {
    Dh0[k] = Rdh[k]; Dhu0[k] = Rdhu[k]; Dhv0[k] = Rdhv[k];
    double hn = Rh[k] + Rdh[k];
    if (hn <= H_EPS) { Th[k] = hn > 0 ? hn : 0; Thu[k] = 0; Thv[k] = 0; }
    else { Th[k] = hn; Thu[k] = Rhu[k] + Rdhu[k]; Thv[k] = Rhv[k] + Rdhv[k]; }
  }
  flux2(Th, Thu, Thv, dt);
  for (int k = 0; k < N; k++) { Rdh[k] = 0.5 * (Dh0[k] + Rdh[k]); Rdhu[k] = 0.5 * (Dhu0[k] + Rdhu[k]); Rdhv[k] = 0.5 * (Dhv0[k] + Rdhv[k]); }
  r2_maj(dt);
}

#ifndef SANS_FENETRE
/* ═════════════════════════════ fenêtre de particules (FLIP 2D) au déferlement, dans le bassin ═════════════════════════════
 * Une tranche verticale (x, z) du canal, là où la vague casse, simulée en fluide incompressible à surface libre :
 * méthode FLIP (Zhu et Bridson, SIGGRAPH 2005 ; Brackbill et Ruppel 1986) sur grille décalée (MAC). Écrite ici d'après
 * la méthode publiée (aucun code repris) :
 *   particules → grille (poids bilinéaires), gravité, murs et fond (vitesse normale nulle), projection incompressible par
 *   Gauss-Seidel sur les vitesses (sur-relaxation, compensation de la dérive de densité des particules), vitesses prolongées
 *   dans l'air, grille → particules (mélange FLIP 0,95 / PIC 0,05), déplacement, rebond sur le fond réel (pas en escalier).
 * Couture avec le canal 1D : bande à gauche où la grille est ramenée vers la solution de Green-Naghdi (u uniforme sur la
 * verticale, w linéaire) et où l'eau est ajoutée ou retirée pour suivre la surface du canal ; le bord gauche est un batteur
 * à vitesse imposée. Poches d'air (cases d'air sans chemin vers le ciel), bulles (nées quand une poche se referme et là où la
 * lèvre frappe), embruns (particules isolées). */
static int FX = 0, FZ = 0, Fn = 0, Fnmax = 0, Qn = 0, Qnmax = 0;
static double Fh = 0.02, Fx0 = 0, Fz0 = 0, Fbande = 0.3, Fflip = 0.95, Frho0 = 4, Fdrift = 1.0, Ft = 0, Fd0 = 0.5;
static int Fiter = 50;
static double *FU, *FW, *FUo, *FWo, *FUs, *FWs, *Frho, *Fbot, *Fsurf;
static u8 *FT, *Fair, *FairAv, *Fpf;
static double *Fpx, *Fpz, *Fpu, *Fpw, *Qx, *Qz, *Qr, *Qa;
static int *Fpile, *Fcnt, *Fdeb, *Fidx;
static unsigned int Fgraine = 12345u;
static double Fstat[8];   /* 0 ms (non mesuré ici), 1 particules, 2 bulles, 3 cases d'eau, 4 poche d'air (cases), 5 sous-pas, 6 vitesse max, 7 embruns */
#define FCELL(i, j) ((j) * FX + (i))
#define FUI(i, j) ((j) * (FX + 1) + (i))
#define FWI(i, j) ((j) * FX + (i))

static void f_types(void);
static double f_hasard(void) { Fgraine = Fgraine * 1664525u + 1013904223u; return (Fgraine >> 8) * (1.0 / 16777216.0); }
/* le canal 1D au point x (m depuis le batteur) : surface, vitesse, fond, pente du fond, dérivée de u */
static void f_canal(double x, double *eta, double *u, double *b, double *bx, double *ux) {
  double fi = x / dx1 - 0.5;
  if (fi < 0) fi = 0;
  if (fi > N1 - 1.000001) fi = N1 - 1.000001;
  int i = (int)fi; double t = fi - i;
  int c = GH + i;
  double h0 = Hh[c], h1 = Hh[c + 1];
  *b = B[c] + (B[c + 1] - B[c]) * t;
  *eta = (h0 > P[P_HSEC] ? h0 + B[c] : B[c]) * (1 - t) + (h1 > P[P_HSEC] ? h1 + B[c + 1] : B[c + 1]) * t;
  *u = Uu[c] * (1 - t) + Uu[c + 1] * t;
  *bx = (B[c + 1] - B[c]) / dx1;
  *ux = (Uu[c + 1] - Uu[c]) / dx1;
}
static double f_fond(double xl) { double e, u, b, bx, ux; f_canal(Fx0 + xl, &e, &u, &b, &bx, &ux); return b - Fz0; }

static void f_ajouter(double x, double z, double u, double w) {
  if (Fn >= Fnmax) return;
  Fpx[Fn] = x; Fpz[Fn] = z; Fpu[Fn] = u; Fpw[Fn] = w; Fpf[Fn] = 0; Fn++;
}
static void f_cible(double xl, double zl, double *ut, double *wt, double *etal) {
  double e, u, b, bx, ux; f_canal(Fx0 + xl, &e, &u, &b, &bx, &ux);
  *ut = u; *wt = -((zl + Fz0) - b) * ux - u * bx; *etal = e - Fz0;
}

/* x0, x1 : étendue dans le canal (m) ; z0, z1 : bas et haut de la fenêtre (m, altitudes) ; h : taille des cases */
__attribute__((export_name("f2_init"))) int f2_init(double x0, double x1, double z0, double z1, double h, int nmax) {
  tas = tas_f2;
  Factif = 0;
  Fh = h; Fx0 = x0; Fz0 = z0;
  FX = (int)((x1 - x0) / h); FZ = (int)((z1 - z0) / h);
  if (FX < 8 || FZ < 4) return 0;
  int nc = FX * FZ;
  FU = tab((FX + 1) * FZ); FUo = tab((FX + 1) * FZ); FUs = tab((FX + 1) * FZ);
  FW = tab(FX * (FZ + 1)); FWo = tab(FX * (FZ + 1)); FWs = tab(FX * (FZ + 1));
  Frho = tab(nc); Fbot = tab(FX); Fsurf = tab(FX);
  FT = (u8 *)alloue(nc); Fair = (u8 *)alloue(nc); FairAv = (u8 *)alloue(nc); Fpile = (int *)alloue((usize)nc * 4);
  Fcnt = (int *)alloue((usize)(nc + 1) * 4); Fdeb = (int *)alloue((usize)(nc + 1) * 4); Fidx = (int *)alloue((usize)nmax * 4);
  Fnmax = nmax; Fpx = tab(nmax); Fpz = tab(nmax); Fpu = tab(nmax); Fpw = tab(nmax); Fpf = (u8 *)alloue(nmax);
  Qnmax = 4000; Qx = tab(Qnmax); Qz = tab(Qnmax); Qr = tab(Qnmax); Qa = tab(Qnmax);
  if (!Qa) return 0;
  Fn = 0; Qn = 0; Ft = 0; Fgraine = 12345u;
  Fd0 = mx(0.05, P[P_NIVEAU] - z0);
  Fbande = mx(4 * h, 0.08 * (x1 - x0));
  /* remplissage : 2 × 2 particules par case sous la surface du canal, vitesses du canal */
  for (int i = 0; i < FX; i++) for (int j = 0; j < FZ; j++) {
    for (int a = 0; a < 2; a++) for (int b2 = 0; b2 < 2; b2++) {
      double x = (i + 0.25 + 0.5 * a + 0.1 * (f_hasard() - 0.5)) * h, z = (j + 0.25 + 0.5 * b2 + 0.1 * (f_hasard() - 0.5)) * h;
      double ut, wt, el; f_cible(x, z, &ut, &wt, &el);
      if (z < el && z > f_fond(x)) f_ajouter(x, z, ut, wt);
    }
  }
  Frho0 = 4;
  f_types();
  for (int i = 0; i < FX; i++) Fsurf[i] = Fbot[i] > 0 ? Fbot[i] : 0;
  for (int p = 0; p < Fn; p++) { int i = (int)(Fpx[p] / Fh); if (i >= 0 && i < FX && Fpz[p] > Fsurf[i]) Fsurf[i] = Fpz[p]; }
  Factif = 1;
  return Fn;
}
__attribute__((export_name("f2_fin"))) void f2_fin(void) { Factif = 0; }
static int Fsep = 2;
__attribute__((export_name("f2_param"))) void f2_param(double flip, int iter, double drift, int sep) { Fflip = flip; Fiter = iter; Fdrift = drift; Fsep = sep; }
/* 0 x, 1 z, 2 u, 3 w (particules, Float64), 4 drapeaux (octets : 0 eau, 1 embrun), 5 densité par case (Float64, FX·FZ),
 * 6 poche d'air (octets, FX·FZ), 7 surface par colonne (Float64, FX), 8 bulles x, 9 bulles z, 10 bulles rayon, 11 statistiques */
__attribute__((export_name("f2_ptr"))) void *f2_ptr(int k) {
  void *a[] = { Fpx, Fpz, Fpu, Fpw, Fpf, Frho, Fair, Fsurf, Qx, Qz, Qr, Fstat };
  return (k >= 0 && k < 12) ? a[k] : 0;
}
__attribute__((export_name("f2_info"))) double f2_info(int k) {
  double v[] = { FX, FZ, Fh, Fx0, Fz0, Fn, Qn, Ft, Factif };
  return (k >= 0 && k < 9) ? v[k] : 0;
}

static void f_types(void) {
  int nc = FX * FZ;
  for (int k = 0; k < nc; k++) { Frho[k] = 0; }
  for (int i = 0; i < FX; i++) Fbot[i] = f_fond((i + 0.5) * Fh);
  for (int j = 0; j < FZ; j++) for (int i = 0; i < FX; i++) FT[FCELL(i, j)] = ((j + 0.5) * Fh < Fbot[i]) ? 2 : 0;
  for (int p = 0; p < Fn; p++) {
    int i = (int)(Fpx[p] / Fh), j = (int)(Fpz[p] / Fh);
    if (i < 0 || j < 0 || i >= FX || j >= FZ) continue;
    int k = FCELL(i, j);
    Frho[k] += 1;
    if (FT[k] == 0) FT[k] = 1;
  }
  /* trous d'une case dans l'eau (particules mal réparties) : comptés comme de l'eau, pas comme de l'air */
  for (int j = 1; j < FZ - 1; j++) for (int i = 1; i < FX - 1; i++) {
    int k = FCELL(i, j);
    if (FT[k] != 0) continue;
    int n = (FT[k - 1] != 0) + (FT[k + 1] != 0) + (FT[k - FX] != 0) + (FT[k + FX] != 0);
    if (n >= 4 || (n == 3 && FT[k + FX] != 0)) FT[k] = 1;
  }
}
/* séparation : les particules trop proches s'écartent (répartition régulière, moins de trous ; Müller, méthode publiée) */
static void f_separer(int iter) {
  int nc = FX * FZ;
  double r = 0.4 * Fh, r2 = r * r, ih = 1.0 / Fh;
  for (int it = 0; it < iter; it++) {
    for (int k = 0; k <= nc; k++) Fcnt[k] = 0;
    for (int p = 0; p < Fn; p++) { int i = (int)(Fpx[p] * ih), j = (int)(Fpz[p] * ih); if (i < 0) i = 0; if (j < 0) j = 0; if (i >= FX) i = FX - 1; if (j >= FZ) j = FZ - 1; Fcnt[FCELL(i, j)]++; }
    int a = 0; for (int k = 0; k < nc; k++) { Fdeb[k] = a; a += Fcnt[k]; } Fdeb[nc] = a;
    for (int k = 0; k < nc; k++) Fcnt[k] = 0;
    for (int p = 0; p < Fn; p++) { int i = (int)(Fpx[p] * ih), j = (int)(Fpz[p] * ih); if (i < 0) i = 0; if (j < 0) j = 0; if (i >= FX) i = FX - 1; if (j >= FZ) j = FZ - 1; int k = FCELL(i, j); Fidx[Fdeb[k] + Fcnt[k]++] = p; }
    for (int p = 0; p < Fn; p++) {
      int i0 = (int)(Fpx[p] * ih), j0 = (int)(Fpz[p] * ih);
      for (int dj = -1; dj <= 1; dj++) for (int di = -1; di <= 1; di++) {
        int i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= FX || j >= FZ) continue;
        int k = FCELL(i, j);
        for (int m = Fdeb[k]; m < Fdeb[k + 1]; m++) {
          int q = Fidx[m]; if (q <= p) continue;
          double dx_ = Fpx[q] - Fpx[p], dz_ = Fpz[q] - Fpz[p], d2 = dx_ * dx_ + dz_ * dz_;
          if (d2 >= r2 || d2 < 1e-24) continue;
          double d = rc(d2), c = 0.5 * (r - d) / d;
          Fpx[p] -= dx_ * c; Fpz[p] -= dz_ * c; Fpx[q] += dx_ * c; Fpz[q] += dz_ * c;
        }
      }
    }
  }
}
/* particules → grille (u sur les faces verticales, w sur les horizontales) */
static void f_p2g(void) {
  int nu = (FX + 1) * FZ, nw = FX * (FZ + 1);
  for (int k = 0; k < nu; k++) { FU[k] = 0; FUs[k] = 0; }
  for (int k = 0; k < nw; k++) { FW[k] = 0; FWs[k] = 0; }
  double ih = 1.0 / Fh;
  for (int p = 0; p < Fn; p++) {
    /* u : faces en (i h, (j + ½) h) */
    double fx = Fpx[p] * ih, fz = Fpz[p] * ih - 0.5;
    int i = (int)fl(fx), j = (int)fl(fz); double tx = fx - i, tz = fz - j;
    for (int a = 0; a < 2; a++) for (int b2 = 0; b2 < 2; b2++) {
      int ii = i + a, jj = j + b2; if (ii < 0 || jj < 0 || ii > FX || jj >= FZ) continue;
      double w = (a ? tx : 1 - tx) * (b2 ? tz : 1 - tz);
      FU[FUI(ii, jj)] += w * Fpu[p]; FUs[FUI(ii, jj)] += w;
    }
    fx = Fpx[p] * ih - 0.5; fz = Fpz[p] * ih;
    i = (int)fl(fx); j = (int)fl(fz); tx = fx - i; tz = fz - j;
    for (int a = 0; a < 2; a++) for (int b2 = 0; b2 < 2; b2++) {
      int ii = i + a, jj = j + b2; if (ii < 0 || jj < 0 || ii >= FX || jj > FZ) continue;
      double w = (a ? tx : 1 - tx) * (b2 ? tz : 1 - tz);
      FW[FWI(ii, jj)] += w * Fpw[p]; FWs[FWI(ii, jj)] += w;
    }
  }
  for (int k = 0; k < nu; k++) if (FUs[k] > 1e-9) FU[k] /= FUs[k];
  for (int k = 0; k < nw; k++) if (FWs[k] > 1e-9) FW[k] /= FWs[k];
}
static inline int f_solide(int i, int j) { return i < 0 || i >= FX || j < 0 || FT[FCELL(i, j)] == 2; }
static void f_murs(void) {
  for (int j = 0; j < FZ; j++) for (int i = 1; i <= FX; i++) if (f_solide(i - 1, j) || f_solide(i, j)) FU[FUI(i, j)] = 0;
  for (int i = 0; i < FX; i++) for (int j = 0; j <= FZ; j++) {
    if (j == 0 || (j < FZ && f_solide(i, j)) || f_solide(i, j - 1)) { if (j == 0 || f_solide(i, j - 1) || (j < FZ && f_solide(i, j))) FW[FWI(i, j)] = 0; }
  }
}
/* bande de couture : la grille va vers le canal 1D (poids 1 au bord gauche, 0 au bout de la bande) */
static void f_couture(void) {
  for (int j = 0; j < FZ; j++) for (int i = 0; i <= FX; i++) {
    double x = i * Fh; if (x > Fbande) break;
    double z = (j + 0.5) * Fh, ut, wt, el; f_cible(x, z, &ut, &wt, &el);
    if (z > el + Fh) continue;
    double a = 1.0 - x / Fbande; a = a * a;
    if (i == 0) a = 1;
    FU[FUI(i, j)] += (ut - FU[FUI(i, j)]) * a;
  }
  for (int j = 0; j <= FZ; j++) for (int i = 0; i < FX; i++) {
    double x = (i + 0.5) * Fh; if (x > Fbande) break;
    double z = j * Fh, ut, wt, el; f_cible(x, z, &ut, &wt, &el);
    if (z > el + Fh) continue;
    double a = 1.0 - x / Fbande; a = a * a;
    FW[FWI(i, j)] += (wt - FW[FWI(i, j)]) * a;
  }
}
/* projection : Gauss-Seidel sur les vitesses des cases d'eau, faces vers l'air ouvertes (pression nulle à la surface) */
static void f_projection(void) {
  for (int it = 0; it < Fiter; it++) {
    for (int coul = 0; coul < 2; coul++)
    for (int j = 0; j < FZ; j++) for (int i = 0; i < FX; i++) {
      if (((i + j) & 1) != coul) continue;
      int k = FCELL(i, j);
      if (FT[k] != 1) continue;
      double sl = (i == 0 || f_solide(i - 1, j)) ? 0 : 1, sr = f_solide(i + 1, j) ? 0 : 1;
      double sb = f_solide(i, j - 1) ? 0 : 1, st = (j == FZ - 1) ? 1 : (f_solide(i, j + 1) ? 0 : 1);
      double ss = sl + sr + sb + st;
      if (ss <= 0) continue;
      double d = FU[FUI(i + 1, j)] - FU[FUI(i, j)] + FW[FWI(i, j + 1)] - FW[FWI(i, j)];
      /* compensation de dérive : seulement là où les particules s'entassent nettement (le comptage par case est bruité) */
      if (Fdrift > 0 && Frho[k] > 1.3 * Frho0) d -= Fdrift * (Frho[k] - 1.3 * Frho0) / Frho0;
      double pr = -1.9 * d / ss;
      FU[FUI(i, j)] -= sl * pr; FU[FUI(i + 1, j)] += sr * pr;
      FW[FWI(i, j)] -= sb * pr; FW[FWI(i, j + 1)] += st * pr;
    }
  }
}
/* vitesses prolongées dans l'air (deux couches), pour que les particules de surface lisent une vitesse juste */
static void f_prolonger(void) {
  for (int pass = 0; pass < 2; pass++) {
    for (int j = 0; j < FZ; j++) for (int i = 1; i < FX; i++) {
      int a = FT[FCELL(i - 1, j)], b2 = FT[FCELL(i, j)];
      if (a == 1 || b2 == 1 || a == 2 || b2 == 2) continue;
      double s = 0; int n = 0;
      if (i > 1) { s += FU[FUI(i - 1, j)]; n++; }
      if (i < FX - 1) { s += FU[FUI(i + 1, j)]; n++; }
      if (j > 0) { s += FU[FUI(i, j - 1)]; n++; }
      if (j < FZ - 1) { s += FU[FUI(i, j + 1)]; n++; }
      if (n) FU[FUI(i, j)] = s / n;
    }
    for (int j = 1; j < FZ; j++) for (int i = 0; i < FX; i++) {
      int a = FT[FCELL(i, j - 1)], b2 = FT[FCELL(i, j)];
      if (a == 1 || b2 == 1 || a == 2 || b2 == 2) continue;
      double s = 0; int n = 0;
      if (i > 0) { s += FW[FWI(i - 1, j)]; n++; }
      if (i < FX - 1) { s += FW[FWI(i + 1, j)]; n++; }
      if (j > 1) { s += FW[FWI(i, j - 1)]; n++; }
      if (j < FZ) { s += FW[FWI(i, j + 1)]; n++; }
      if (n) FW[FWI(i, j)] = s / n;
    }
  }
}
static double f_interp(const double *g, int nxg, int nzg, double fx, double fz) {
  int i = (int)fl(fx), j = (int)fl(fz);
  if (i < 0) { i = 0; fx = 0; } if (j < 0) { j = 0; fz = 0; }
  if (i > nxg - 2) { i = nxg - 2; fx = nxg - 1; } if (j > nzg - 2) { j = nzg - 2; fz = nzg - 1; }
  double tx = fx - i, tz = fz - j;
  return g[j * nxg + i] * (1 - tx) * (1 - tz) + g[j * nxg + i + 1] * tx * (1 - tz) + g[(j + 1) * nxg + i] * (1 - tx) * tz + g[(j + 1) * nxg + i + 1] * tx * tz;
}
static inline double f_u(const double *g, double x, double z) { return f_interp(g, FX + 1, FZ, x / Fh, z / Fh - 0.5); }
static inline double f_w(const double *g, double x, double z) { return f_interp(g, FX, FZ + 1, x / Fh - 0.5, z / Fh); }

/* poches d'air : air sans chemin vers le haut de la fenêtre (remplissage depuis le ciel) */
static void f_poches(void) {
  int nc = FX * FZ, sp = 0, n = 0;
  for (int k = 0; k < nc; k++) { FairAv[k] = Fair[k]; Fair[k] = FT[k] == 0 ? 1 : 0; }
  for (int i = 0; i < FX; i++) { int k = FCELL(i, FZ - 1); if (Fair[k] == 1) { Fair[k] = 2; Fpile[sp++] = k; } }
  while (sp) {
    int k = Fpile[--sp], i = k % FX, j = k / FX;
    int v[4] = { i > 0 ? k - 1 : -1, i < FX - 1 ? k + 1 : -1, j > 0 ? k - FX : -1, j < FZ - 1 ? k + FX : -1 };
    for (int q = 0; q < 4; q++) if (v[q] >= 0 && Fair[v[q]] == 1) { Fair[v[q]] = 2; Fpile[sp++] = v[q]; }
  }
  /* une poche d'air vraie fait au moins trois cases ; les trous isolés n'en sont pas */
  for (int k0 = 0; k0 < nc; k0++) {
    if (Fair[k0] != 1) continue;
    int deb = 0, fin = 0; Fpile[fin++] = k0; Fair[k0] = 3;
    while (deb < fin) {
      int k = Fpile[deb++], i = k % FX, j = k / FX;
      int v[4] = { i > 0 ? k - 1 : -1, i < FX - 1 ? k + 1 : -1, j > 0 ? k - FX : -1, j < FZ - 1 ? k + FX : -1 };
      for (int q = 0; q < 4; q++) if (v[q] >= 0 && Fair[v[q]] == 1) { Fair[v[q]] = 3; Fpile[fin++] = v[q]; }
    }
    u8 val = fin >= 3 ? 4 : 0;
    for (int q = 0; q < fin; q++) Fair[Fpile[q]] = val;
  }
  for (int k = 0; k < nc; k++) { Fair[k] = Fair[k] == 4 ? 1 : 0; n += Fair[k]; }
  Fstat[4] = n;
}
static void f_bulle(double x, double z, double r) {
  if (Qn >= Qnmax) return;
  Qx[Qn] = x; Qz[Qn] = z; Qr[Qn] = r; Qa[Qn] = 0; Qn++;
}

static void f2_un_pas(double dt) {
  double g = P[P_G];
  f_types();
  f_p2g();
  int nu = (FX + 1) * FZ, nw = FX * (FZ + 1);
  for (int k = 0; k < nu; k++) FUo[k] = FU[k];
  for (int k = 0; k < nw; k++) FWo[k] = FW[k];
  for (int k = 0; k < nw; k++) FW[k] -= g * dt;
  f_couture();
  f_murs();
  f_projection();
  f_prolonger();
  f_murs();
  /* grille → particules (FLIP), déplacement, rebond sur le fond réel */
  double vmax = 0;
  for (int p = 0; p < Fn; p++) {
    double x = Fpx[p], z = Fpz[p];
    double un = f_u(FU, x, z), wn = f_w(FW, x, z);
    double uo = f_u(FUo, x, z), wo = f_w(FWo, x, z);
    Fpu[p] = (1 - Fflip) * un + Fflip * (Fpu[p] + un - uo);
    Fpw[p] = (1 - Fflip) * wn + Fflip * (Fpw[p] + wn - wo);
    double sp = Fpu[p] * Fpu[p] + Fpw[p] * Fpw[p]; if (sp > vmax) vmax = sp;
  }
  for (int p = 0; p < Fn; p++) {
    double x = Fpx[p] + Fpu[p] * dt, z = Fpz[p] + Fpw[p] * dt;
    double xmax = FX * Fh - 1e-4 * Fh;
    if (x > xmax) { x = xmax; if (Fpu[p] > 0) Fpu[p] = 0; }
    double bf = f_fond(x);
    if (z < bf + 0.01 * Fh) {
      double e, u, b, bx, ux; f_canal(Fx0 + x, &e, &u, &b, &bx, &ux);
      double nn = rc(1 + bx * bx), nx_ = -bx / nn, nz_ = 1 / nn, vn = Fpu[p] * nx_ + Fpw[p] * nz_;
      if (vn < 0) { Fpu[p] -= vn * nx_; Fpw[p] -= vn * nz_; }
      z = bf + 0.01 * Fh;
    }
    Fpx[p] = x; Fpz[p] = z;
  }
  if (Fsep > 0) f_separer(Fsep);
  /* personne ne sort à gauche par la séparation : l'eau en trop dans la bande s'en va par le haut (couture) */
  for (int p = 0; p < Fn; p++) { if (Fpx[p] < 0.01 * Fh) Fpx[p] = 0.01 * Fh; double bf = f_fond(Fpx[p]); if (Fpz[p] < bf + 0.01 * Fh) Fpz[p] = bf + 0.01 * Fh; if (Fpx[p] > FX * Fh - 1e-4 * Fh) Fpx[p] = FX * Fh - 1e-4 * Fh; }
  /* retirer ce qui sort (à gauche, en haut) ; couture : ajouter ou retirer l'eau de la bande pour suivre le canal */
  int q = 0;
  for (int p = 0; p < Fn; p++) {
    double x = Fpx[p], z = Fpz[p];
    if (x < 0 || z > FZ * Fh || z < 0) continue;
    if (x < 0.5 * Fbande) { double ut, wt, el; f_cible(x, z, &ut, &wt, &el); if (z > el + Fh) continue; }
    Fpx[q] = x; Fpz[q] = z; Fpu[q] = Fpu[p]; Fpw[q] = Fpw[p]; q++;
  }
  Fn = q;
  f_types();
  for (int i = 0; i < FX; i++) {
    double xc = (i + 0.5) * Fh; if (xc > 0.5 * Fbande) break;
    for (int j = 0; j < FZ; j++) {
      int k = FCELL(i, j); if (FT[k] == 2 || Frho[k] >= 3) continue;   /* cases appauvries de la bande seulement */
      double zc = (j + 0.5) * Fh, ut, wt, el; f_cible(xc, zc, &ut, &wt, &el);
      if (zc > el - 0.5 * Fh) continue;
      for (int a = (int)Frho[k]; a < 3; a++) {
        double x = (i + f_hasard()) * Fh, z = (j + f_hasard()) * Fh; f_cible(x, z, &ut, &wt, &el);
        if (z < el && z > f_fond(x)) f_ajouter(x, z, ut, wt);
      }
    }
  }
  /* poches d'air, bulles, embruns */
  f_types();
  f_poches();
  double cimp = 0.7 * rc(g * Fd0);
  for (int j = 1; j < FZ - 1; j++) for (int i = 1; i < FX - 1; i++) {
    int k = FCELL(i, j);
    if (FairAv[k] == 1 && FT[k] == 1) for (int a = 0; a < 2; a++) f_bulle((i + f_hasard()) * Fh, (j + f_hasard()) * Fh, Fh * (0.08 + 0.12 * f_hasard()));
    /* impact de la lèvre : eau qui descend vite sur de l'eau, de l'air juste au-dessus */
    if (FT[k] == 1 && FT[k - FX] == 1 && FT[k + FX] == 0 && FW[FWI(i, j)] < -cimp && f_hasard() < 0.05)
      f_bulle((i + f_hasard()) * Fh, (j + 0.3 * f_hasard()) * Fh, Fh * (0.05 + 0.1 * f_hasard()));
  }
  double remonte = 0.25 * rc(Fd0);   /* vitesse de remontée des bulles, à l'échelle du canal */
  int qb = 0;
  for (int b2 = 0; b2 < Qn; b2++) {
    double x = Qx[b2], z = Qz[b2];
    x += f_u(FU, x, z) * dt; z += (f_w(FW, x, z) + remonte * (0.5 + Qr[b2] / Fh)) * dt;
    Qa[b2] += dt;
    int i = (int)(x / Fh), j = (int)(z / Fh);
    if (i < 0 || j < 0 || i >= FX || j >= FZ || Qa[b2] > 4 || (FT[FCELL(i, j)] == 0 && Fair[FCELL(i, j)] == 0)) continue;
    if (z < f_fond(x)) z = f_fond(x) + 0.05 * Fh;
    Qx[qb] = x; Qz[qb] = z; Qr[qb] = Qr[b2]; Qa[qb] = Qa[b2]; qb++;
  }
  Qn = qb;
  int nemb = 0, nfl = 0;
  for (int k = 0; k < FX * FZ; k++) nfl += FT[k] == 1;
  for (int p = 0; p < Fn; p++) {
    int i = (int)(Fpx[p] / Fh), j = (int)(Fpz[p] / Fh); double s = 0;
    for (int dj = -1; dj <= 1; dj++) for (int di = -1; di <= 1; di++) { int ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < FX && jj < FZ) s += Frho[FCELL(ii, jj)]; }
    Fpf[p] = s <= 4 ? 1 : 0; nemb += Fpf[p];
  }
  for (int i = 0; i < FX; i++) { double m = Fbot[i] > 0 ? Fbot[i] : 0; Fsurf[i] = m; }
  for (int p = 0; p < Fn; p++) if (!Fpf[p]) { int i = (int)(Fpx[p] / Fh); if (i >= 0 && i < FX && Fpz[p] > Fsurf[i]) Fsurf[i] = Fpz[p]; }
  Fstat[1] = Fn; Fstat[2] = Qn; Fstat[3] = nfl; Fstat[6] = rc(vmax); Fstat[7] = nemb;
  Ft += dt;
}

static void f2_avance(double dt) {
  /* sous-pas : une case au plus par sous-pas pour la particule la plus rapide */
  double reste = dt; int n = 0;
  while (reste > 1e-12 && n < 200) {
    double vm = rc(P[P_G] * Fd0);   /* au moins la célérité des ondes : la couture et la surface restent calmes */
    for (int p = 0; p < Fn; p++) { double v = ab(Fpu[p]) + ab(Fpw[p]); if (v > vm) vm = v; }
    double d = mn(reste, 0.9 * Fh / vm);
    if (reste - d < 0.2 * d) d = reste;
    f2_un_pas(d);
    reste -= d; n++;
  }
  Fstat[5] = n;
}

#else
static void f2_avance(double dt) { (void)dt; }   /* repli sans fenêtre : un appareil sans WebAssembly est trop lent pour elle */
#endif
