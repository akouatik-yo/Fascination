/* Voyages — briques/blob · la matière de la gélatine en WebAssembly.
 * Particules à liens viscoélastiques qui cèdent, cassent et se reforment (Clavet, Beaudoin et Poulin 2005,
 * « Particle-based Viscoelastic Fluid Simulation ») + relaxation de double densité (même article), écrits ici.
 * Unités : cm, s. `e` = écart moyen entre deux particules ; toute l'échelle en découle.
 * Construction : construire-gel.sh (clang --target=wasm32, aucune bibliothèque). */
#include <wasm_simd128.h>
#define NMAX 8192
#define LMAX (NMAX * 11)
#define PMAX (NMAX * 30)
#define DEG 16
#define CMAX 160000
#define SMAX 128
#define OMAX 24
#define BMAX 96
#define GX 64
#define GZ 40
#define DOIGTS 10
typedef unsigned char u8; typedef unsigned long long u64;
#define X_(n) __attribute__((export_name(#n)))
void *memset(void *d, int c, unsigned long n) { u8 *p = d; while (n--) *p++ = (u8)c; return d; }
void *memcpy(void *d, const void *s, unsigned long n) { u8 *p = d; const u8 *q = s; while (n--) *p++ = *q++; return d; }
static inline float rac(float a) { return __builtin_sqrtf(a); }
static inline float mn(float a, float b) { return a < b ? a : b; }
static inline float mx(float a, float b) { return a > b ? a : b; }
static inline float ab(float a) { return a < 0 ? -a : a; }
static inline float bor(float a, float b, float c) { return a < b ? b : a > c ? c : a; }
static unsigned gr = 12345;
static float alea(void) { gr = gr * 1664525u + 1013904223u; return (float)(gr >> 8) / 16777216.0f; }
static float sinus(float a) { /* période 2π, précision de quelques millièmes */
    a *= 0.15915494f; a -= __builtin_floorf(a); a = a * 2 - 1; float y = -4 * a * (1 - ab(a)); return y * (0.775f + 0.225f * ab(y)); }

static float cubique(float v) { float r = v > 1 ? v * 0.1f + 1 : 1; for (int k = 0; k < 24; k++) r = (2 * r + v / (r * r)) / 3; return r; }
static inline float sdf(int s, float X, float Y, float Z, float *N);
/* ---- état ---- */
static float x[NMAX], y[NMAX], z[NMAX], vx[NMAX], vy[NMAX], vz[NMAX], px[NMAX], py[NMAX], pz[NMAX];
static float ax[NMAX], ay[NMAX], az[NMAX], rho[NMAX], rhn[NMAX], dx_[NMAX], dy_[NMAX], dz_[NMAX];
static float mur[NMAX * 3]; static u8 touche[NMAX]; static float seche[NMAX]; static signed char tenu[NMAX]; static float dec[NMAX * 3], tenir[NMAX];
static int La[LMAX], Lb[LMAX]; static float LL[LMAX]; static int nl;
static int voi[NMAX * DEG]; static u8 deg[NMAX];
static int Pa[PMAX], Pb[PMAX]; static int np_;
static int deb[CMAX + 2], ordre[NMAX], cel[NMAX], tmp[NMAX];
static u64 proche[NMAX][2];
static float sortie[NMAX * 4]; static int fils[4096 * 2]; static int nf;
static int n; static float e = 0.42f, h, RHO0, T;
static float serre_[NMAX], frais[NMAX]; /* frais : plaie ou soudure récente, elle s'arrondit et s'efface en quelques secondes */ static int comp[NMAX], tailleC[NMAX];

/* réglages, lus et écrits par le JS (ordre : voir bl-gel.js) */
static float R[40];
enum { G_, RAID, AMORT, SEUIL, FLUAGE, BULK, NEAR, COH, FROT, COLLE, CASSE, FILMAX, LIER, DEGMAX, CONDUITE, GRIMPE, VIE, FAIM, AIR, DEMIL, DEMIP, RAPPEL, VISC, TENUE };
/* solides : type, cx, cy, cz, a, b, c, cos, sin, id … ; 0 boîte (demi-tailles), 1 cylindre debout (r, demi-h), 2 bocal (profil) */
static float S[SMAX * 12]; static int ns; static float profil[34]; static float py0, py1; static float bx, bz; static int bocal;
/* objets : 0-2 pos, 3-5 vit, 6-9 q, 10-12 rot, 13 densité rel., 14 avalé, 15 actif, 16 nprim, 17 rayon, 18 tenu, 19 profondeur voulue ; prims 4×8 */
static float O[OMAX * 20], OP[OMAX * 4 * 8]; static int no_;
/* doigts : 0 actif, 1-3 centre, 4 rayon, 5 prises */
static float D[DOIGTS * 8];
/* bulles : x y z r + vitesse */
static float B[BMAX * 4], BV[BMAX * 4]; static int nb_;
static float hx_[NMAX], hy_[NMAX], hz_[NMAX]; /* où étaient les grains au dernier pas des bulles */
static float vouloir[GX * GZ], avoir[GX * GZ], lisse[GX * GZ], phi[GX * GZ]; static int cible;
static float stats[24];
static float dodo[OMAX * 4]; /* un objet posé que rien ne touche s'endort : sinon il grelotte sans fin (et le décor serait redessiné pour rien) */

/* ---- le monstre dans un bourg : positions internes × Ech = centimètres du bourg ---- */
#define MX 120
#define MZ 75
#define BUTS 6
#define LOTS 8
static int monstre, chezElle; static float Ech = 1; /* carte des hauteurs à franchir et distance à chaque but, en cm du bourg, une case par cm */
static float haut_[BUTS][MX * MZ], dist_[BUTS][MX * MZ], But[BUTS * 8]; /* but : 0 actif, 1-3 lieu, 4 vitesse cm/s, 5 force, 6 il rentre (il repasse sous la porte par où il est venu) */
static u8 lot[NMAX]; static float mou[NMAX], plaf_[MX * MZ]; /* mou : se coule sous une porte ou contre un mur ; plaf_ : hauteur libre au-dessus du sol */ static float lots[LOTS * 16]; /* morceau : 0 n, 1-3 centre (cm), 4-7 boîte x0 x1 z0 z1, 8 sommet, 9 but (-1 aucun), 10 bas */
static float Rep[8 * 6]; static int nrep; /* repousseurs : x z r force genre(0 pousse, 1 froid) */
static float Riv[8]; /* x0 x1 niveau, pont z0 z1 baissé, rail z max, courant */
static float Obj[OMAX * 4]; /* 0 peut être avalé, 1 lourdeur (0 léger … 1 inébranlable) */
static inline float solM(float X, float Z) { if (!monstre) return 0; X *= Ech; Z *= Ech; if (X < Riv[0] || X > Riv[1] || Z < Riv[6] || (Riv[5] > 0.5f && Z > Riv[3] && Z < Riv[4])) return 0; return Riv[2] / Ech; }
X_(adr) void *adr(int k) {
    void *t[] = { x, y, z, vx, vy, vz, R, S, O, OP, D, B, vouloir, sortie, fils, stats, profil, deg, La, Lb, comp, phi, tenu, LL, haut_, dist_, But, lot, lots, Rep, Riv, Obj, plaf_ };
    return t[k]; }
X_(poser) void poser(int k, float v) {
    if (k == 0) { e = v; h = 1.85f * e; } if (k == 1) gr = (unsigned)v * 2654435761u + 7; if (k == 2) { ns = (int)v; for (int i = 0; i < OMAX; i++) dodo[4 * i + 3] = 0; } if (k == 3) no_ = (int)v;
    if (k == 4) cible = (int)v; if (k == 5) bocal = (int)v; if (k == 6) py0 = v; if (k == 7) py1 = v; if (k == 8) bx = v; if (k == 9) bz = v; if (k == 10) { n = (int)v; nl = 0; } if (k == 11) nb_ = (int)v; if (k == 12) monstre = (int)v; if (k == 13) Ech = v; if (k == 14) nrep = (int)v; if (k == 15) chezElle = (int)v; }
X_(lire) float lire(int k) { return k == 0 ? n : k == 1 ? nl : k == 2 ? nf : k == 3 ? np_ : k == 4 ? RHO0 : k == 5 ? nb_ : k == 6 ? T : 0; }

/* ---- paires (grille dense sur la boîte englobante) ---- */
static void paires(void) {
    float x0 = 1e9f, y0 = 1e9f, z0 = 1e9f, x1 = -1e9f, y1 = -1e9f, z1 = -1e9f;
    for (int i = 0; i < n; i++) { x0 = mn(x0, x[i]); x1 = mx(x1, x[i]); y0 = mn(y0, y[i]); y1 = mx(y1, y[i]); z0 = mn(z0, z[i]); z1 = mx(z1, z[i]); }
    const float m = h * 1.06f, im = 1 / m, m2 = m * m;
    int nx = (int)((x1 - x0) * im) + 1, ny = (int)((y1 - y0) * im) + 1, nz = (int)((z1 - z0) * im) + 1;
    if (nx > 90) nx = 90; if (ny > 40) ny = 40; if (nz > 60) nz = 60; if (nx * ny * nz > CMAX) ny = CMAX / (nx * nz);
    static short cx_[1024], cy_[1024], cz_[1024]; /* des morceaux éloignés : les rangées vides entre eux sont repliées en une seule */
    if (monstre) { for (int k = 0; k < 1024; k++) cx_[k] = cy_[k] = cz_[k] = 0;
        #define RANG(v, v0) ((v - v0) * im < 1023 ? (int)((v - v0) * im) : 1023)
        for (int i = 0; i < n; i++) { cx_[RANG(x[i], x0)] = 1; cy_[RANG(y[i], y0)] = 1; cz_[RANG(z[i], z0)] = 1; }
        #define PLIER(t, m_) { int c = -1, vide = 0; for (int k = 0; k < 1024; k++) { if (t[k]) { c += vide ? 2 : 1; vide = 0; t[k] = (short)c; } else if (c >= 0) vide = 1; } m_ = c + 1; }
        PLIER(cx_, nx) PLIER(cy_, ny) PLIER(cz_, nz) if (ny > 60) ny = 60; while (nx * ny * nz > CMAX) { if (nx > nz) nx = nx * 3 / 4; else nz = nz * 3 / 4; } }
    const int nc = nx * ny * nz;
    for (int c = 0; c <= nc; c++) deb[c] = 0;
    for (int i = 0; i < n; i++) {
        int a = (int)((x[i] - x0) * im), b = (int)((y[i] - y0) * im), c = (int)((z[i] - z0) * im);
        if (monstre) { a = cx_[a > 1023 ? 1023 : a]; b = cy_[b > 1023 ? 1023 : b]; c = cz_[c > 1023 ? 1023 : c]; }
        if (a >= nx) a = nx - 1; if (b >= ny) b = ny - 1; if (c >= nz) c = nz - 1;
        cel[i] = a + nx * (b + ny * c); deb[cel[i] + 1]++; }
    for (int c = 0; c < nc; c++) deb[c + 1] += deb[c];
    static int plein[CMAX + 1]; for (int c = 0; c < nc; c++) plein[c] = deb[c];
    for (int i = 0; i < n; i++) ordre[plein[cel[i]]++] = i;
    int q = 0;
    for (int c = 0; c < nz; c++) for (int b = 0; b < ny; b++) for (int a = 0; a < nx; a++) {
        const int k = a + nx * (b + ny * c); if (deb[k] == deb[k + 1]) continue;
        int s[10], ms = 0; const int a0 = a > 0 ? a - 1 : 0, a1 = a < nx - 1 ? a + 1 : a;
        s[ms++] = -1; s[ms++] = deb[k + (a < nx - 1 ? 2 : 1)];
        if (b < ny - 1) { int r = nx * (b + 1 + ny * c); s[ms++] = deb[r + a0]; s[ms++] = deb[r + a1 + 1]; }
        if (c < nz - 1) for (int bb = b > 0 ? b - 1 : 0; bb <= b + 1 && bb < ny; bb++) { int r = nx * (bb + ny * (c + 1)); s[ms++] = deb[r + a0]; s[ms++] = deb[r + a1 + 1]; }
        for (int u = deb[k]; u < deb[k + 1]; u++) {
            const int i = ordre[u]; const float xi = x[i], yi = y[i], zi = z[i];
            for (int r = 0; r < ms; r += 2) for (int w = r ? s[r] : u + 1; w < s[r + 1]; w++) {
                const int j = ordre[w]; const float dx = x[j] - xi, dy = y[j] - yi, dz = z[j] - zi;
                if (dx * dx + dy * dy + dz * dz < m2 && q < PMAX) { Pa[q] = i; Pb[q] = j; q++; } } } }
    np_ = q;
}

/* une coupe récente : point, normale, rayon, temps restant */
static float Co[8];
static inline float cote(int i) { return (x[i] - Co[0]) * Co[3] + (y[i] - Co[1]) * Co[4] + (z[i] - Co[2]) * Co[5]; }
/* ---- liens : casser, compter, reformer ---- */
static void liens(float dt) {
    for (int i = 0; i < n; i++) { tmp[i] = deg[i]; deg[i] = 0; }
    const float filmax = R[FILMAX] * e, casse = R[CASSE] * e, seuil = R[SEUIL];
    int m = 0;
    for (int l = 0; l < nl; l++) {
        const int a = La[l], b = Lb[l]; const float dx = x[b] - x[a], dy = y[b] - y[a], dz = z[b] - z[a], r = rac(dx * dx + dy * dy + dz * dz);
        const int maigre = tmp[a] < 7 || tmp[b] < 7;
        /* dans la masse un lien trop long glisse ; dans un fil il tient bien plus loin, s'use, puis casse net */
        if (r > (maigre ? filmax : casse)) continue;
        if (maigre && r > 0.62f * filmax && alea() < dt * 5.0f * (r / filmax)) continue;
        float L = LL[l]; const float s = r / L - 1;
        const float pousse = mn(3, rac(ax[a] * ax[a] + az[a] * az[a]) / (R[CONDUITE] + 1));
        const float mo_ = monstre ? mx(mou[a], mou[b]) : 0, su = seuil / (1 + 3 * pousse) * (1 - 0.97f * mo_), fl_ = R[FLUAGE] * (1 + 2 * pousse) * (1 + 6 * mo_);
        if (s > su) L += (r - L * (1 + su)) * mn(1, fl_ * dt);
        else if (s < -su) L += (r - L * (1 - su)) * mn(1, fl_ * dt);
        { const float fr_ = mx(frais[a], frais[b]); if (fr_ > 0.02f) L += (1.02f * e - L) * mn(1, 0.9f * fr_ * dt); }
        L = bor(L, 0.94f * e, filmax); /* on peut l.étirer pour de bon, pas la tasser */
        if (deg[a] >= DEG || deg[b] >= DEG) continue;
        voi[a * DEG + deg[a]++] = b; voi[b * DEG + deg[b]++] = a;
        La[m] = a; Lb[m] = b; LL[m] = L; m++; }
    const float pres = R[LIER] * e, p2 = pres * pres; const int dm = (int)R[DEGMAX];
    for (int k = 0; k < np_ && m < LMAX; k++) {
        const int a = Pa[k], b = Pb[k]; if (deg[a] >= dm || deg[b] >= dm) continue;
        const float dx = x[b] - x[a], dy = y[b] - y[a], dz = z[b] - z[a], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > p2 || seche[a] > 0 || seche[b] > 0) continue;
        if (Co[7] > 0 && cote(a) * cote(b) < 0) continue;
        int deja = 0; for (int q = 0; q < deg[a]; q++) if (voi[a * DEG + q] == b) { deja = 1; break; }
        if (deja || (T > 0.3f && alea() > dt * 20)) continue;
        voi[a * DEG + deg[a]++] = b; voi[b * DEG + deg[b]++] = a;
        La[m] = a; Lb[m] = b; LL[m] = mx(rac(d2), 0.94f * e); m++; if (T > 1) { frais[a] = mn(1, frais[a] + 0.25f); frais[b] = mn(1, frais[b] + 0.25f); } }
    nl = m; for (int i = 0; i < n; i++) frais[i] *= 1 - 0.14f * dt;
}

/* ---- morceaux : composantes connexes des liens (union-find) ---- */
static int rac_(int i) { while (comp[i] != i) { comp[i] = comp[comp[i]]; i = comp[i]; } return i; }
static void morceaux(void) {
    for (int i = 0; i < n; i++) { comp[i] = i; tailleC[i] = 0; }
    for (int l = 0; l < nl; l++) { int a = rac_(La[l]), b = rac_(Lb[l]); if (a != b) comp[a] = b; }
    int nc = 0, gros = 0, qui = 0; for (int i = 0; i < n; i++) { int r = rac_(i); comp[i] = r; if (!tailleC[r]++) nc++; if (tailleC[r] > gros) { gros = tailleC[r]; qui = r; } }
    int nn = 0; for (int i = 0; i < n; i++) if (tailleC[i] > n / 40) nn++;
    stats[0] = nc; stats[1] = gros; stats[2] = nn; stats[3] = qui;
    float sx = 0, sy = 0, sz = 0, ymax = 0; for (int i = 0; i < n; i++) if (comp[i] == qui) { sx += x[i]; sy += y[i]; sz += z[i]; ymax = mx(ymax, y[i]); }
    if (monstre) { /* les huit plus gros, du plus gros au plus petit ; les miettes suivent le plus proche */
        int rg[LOTS], nl_ = 0; for (int k = 0; k < LOTS; k++) { int b = -1; for (int i = 0; i < n; i++) if (comp[i] == i && tailleC[i] > (n / 80 > 12 ? n / 80 : 12)) { int pris = 0; for (int j = 0; j < nl_; j++) if (rg[j] == i) pris = 1; if (!pris && (b < 0 || tailleC[i] > tailleC[b])) b = i; } if (b < 0) break; rg[nl_++] = b; }
        for (int k = 0; k < LOTS; k++) { float *q = lots + 16 * k; for (int j = 0; j < 16; j++) if (j != 9) q[j] = 0; q[4] = q[6] = q[10] = 1e9f; q[5] = q[7] = q[8] = -1e9f; }
        for (int i = 0; i < n; i++) { int k = 0; for (; k < nl_; k++) if (rg[k] == comp[i]) break; if (k == nl_) { lot[i] = 255; continue; } lot[i] = (u8)k; float *q = lots + 16 * k; const float X = x[i] * Ech, Y = y[i] * Ech, Z = z[i] * Ech; q[0]++; q[1] += X; q[2] += Y; q[3] += Z; q[4] = mn(q[4], X); q[5] = mx(q[5], X); q[6] = mn(q[6], Z); q[7] = mx(q[7], Z); q[8] = mx(q[8], Y); q[10] = mn(q[10], Y); }
        for (int k = 0; k < nl_; k++) { float *q = lots + 16 * k; q[1] /= q[0]; q[2] /= q[0]; q[3] /= q[0]; }
        for (int i = 0; i < n; i++) if (lot[i] == 255) { float b = 1e9f; int m = 0; for (int k = 0; k < nl_; k++) { const float *q = lots + 16 * k, X = x[i] * Ech - q[1], Z = z[i] * Ech - q[3], d = X * X + Z * Z; if (d < b) { b = d; m = k; } } lot[i] = (u8)(m | 64); }
        stats[10] = nl_; }
    if (gros) { stats[4] = sx / gros; stats[5] = sy / gros; stats[6] = sz / gros; stats[7] = ymax; }
}

/* ---- conduite : la masse par colonne doit rejoindre la forme voulue ; potentiel de Poisson, force = -grad ---- */
static float maille(float *X0, float *Z0) { *X0 = -R[DEMIL]; *Z0 = -R[DEMIP]; return 2 * R[DEMIL] / GX; }
static inline float lireM(const float *t, float X, float Z) { const float u = bor(X + 0.5f * MX - 0.5f, 0, MX - 1.001f), w = bor(Z + 0.5f * MZ - 0.5f, 0, MZ - 1.001f); const int a = (int)u, b = (int)w; const float p = u - a, q = w - b; t += a + MX * b; return (t[0] * (1 - p) + t[1] * p) * (1 - q) + (t[MX] * (1 - p) + t[MX + 1] * p) * q; }
static inline float caseM(int s, float X, float Z) { const int a = (int)bor(X + 0.5f * MX, 0, MX - 1), b = (int)bor(Z + 0.5f * MZ, 0, MZ - 1); return haut_[s][a + MX * b]; }
static float amo[NMAX]; /* freinage tenu à chaque sous-pas, sans condition de stabilité */ static float mont[NMAX], montF[NMAX]; /* contre une façade, c'est la vitesse qui est tenue, pas la force */ static u8 glisse[NMAX]; static u8 grimpeur[NMAX]; /* 1 : tient à une façade */
static void mener(float dt) {
    const float g = R[G_], fmax = R[CONDUITE], iE = 1 / Ech, es = e * Ech, li = R[VIE] * 22 * (0.6f + 0.4f * sinus(T * 0.53f)), lxv = sinus(T * 0.31f + 1.5708f) * li, lzv = sinus(T * 0.41f) * li * 0.7f, ih_ = 1 / mx(stats[7], e);
    float Dc[LOTS], Ra[LOTS], Rd[LOTS], Co_[LOTS], etal[LOTS], Cx_[LOTS], Cz_[LOTS]; for (int k = 0; k < LOTS; k++) { const float *q = lots + 16 * k; const int b = (int)q[9]; { const float v = mx(q[0], 1) * es * es * es; Ra[k] = 1.05f * cubique(v); Rd[k] = 0.80f * cubique(v); Co_[k] = bor((v - 150) / 470, 0, 1); const float larg = 0.25f * ((q[5] - q[4]) + (q[7] - q[6])); etal[k] = q[0] > 0 ? mx(mn(1, 1.6f * Co_[k]), b >= 0 ? 0 : 0.6f) * bor((larg / Rd[k] - 1.10f) / 0.22f, 0, 1) : 0; } Dc[k] = b >= 0 && b < BUTS ? lireM(dist_[b], q[1], q[3]) : 0;
        /* d'où va le cœur : tant qu'il n'est pas arrivé, toute la masse avance avec lui, même si l'avant a déjà dépassé le but */
        Cx_[k] = Cz_[k] = 0; if (b >= 0 && b < BUTS) { const float *D_ = dist_[b], *B_ = But + 8 * b; float gx = lireM(D_, q[1] + 0.8f, q[3]) - lireM(D_, q[1] - 0.8f, q[3]), gz = lireM(D_, q[1], q[3] + 0.8f) - lireM(D_, q[1], q[3] - 0.8f); const float tx = q[1] - B_[1], tz = q[3] - B_[3], d = rac(tx * tx + tz * tz) + 1e-4f; if (d < 2.5f) { gx = tx / d; gz = tz / d; Dc[k] = d; } const float m = rac(gx * gx + gz * gz) + 1e-5f; Cx_[k] = gx / m; Cz_[k] = gz / m; } }
    for (int i = 0; i < n; i++) {
        ax[i] = ay[i] = az[i] = 0; grimpeur[i] = 0; glisse[i] = 0; montF[i] = 0; amo[i] = 0; mou[i] *= 1 - mn(1, 3 * dt); const int miette = lot[i] & 64, k = lot[i] & 7; const float *L = lots + 16 * k; const int b = (int)L[9]; const float X = x[i] * Ech, Y = y[i] * Ech, Z = z[i] * Ech; float froid = 1;
        for (int j = 0; j < nrep; j++) { const float *q = Rep + 6 * j, dx = X - q[0], dz = Z - q[1], d2 = dx * dx + dz * dz; if (d2 > q[2] * q[2]) continue; const float d = rac(d2) + 1e-4f, w = bor((q[2] - d) / (0.35f * q[2]), 0, 1); if (q[4] > 0.5f) froid = mn(froid, 1 - 0.65f * w); else { const float f = q[3] * w; ax[i] += dx / d * f; az[i] += dz / d * f; } }
                /* la cohésion : au-delà de sa taille de dôme, la matière revient vers le cœur par le plus court (rues, murs, toits) ; d'autant plus tôt et plus fort qu'elle est grosse */
        const int maison = k == 0 && chezElle ? BUTS - 1 : -1, menee = b >= 0 && b < BUTS && But[8 * b] > 0; const float hx = X - L[1], hz = Z - L[3], hd = rac(hx * hx + hz * hz) + 1e-3f, Dm = maison >= 0 ? mx(hd, 0.55f * lireM(dist_[maison], X, Z)) : hd, co = Co_[k], w_ = tenu[i] ? 0 : bor((Dm / Rd[k] - (menee ? 1.95f - 1.0f * co : 1.16f - 0.2f * co)) / (0.4f - 0.12f * co), 0, 1);
        const int retour = w_ > (menee ? 0.3f : 0.02f) && (maison >= 0 || !menee || miette);
        /* étalée, elle se laisse remodeler le temps de se remettre en boule ; ronde, elle retrouve toute sa fermeté */ if (etal[k] > 0) mou[i] = mx(mou[i], etal[k]);
        if (menee || retour) { const int f_ = retour ? maison : b; const float *B_ = But + 8 * (menee ? b : 0), vit = menee ? B_[4] : 3.2f, force = menee ? mx(B_[5], co) : 0.8f + 0.4f * co; float D, gx, gz, dt_ = 99, Hs = 0;
            if (f_ >= 0) { const float *D_ = dist_[f_]; D = lireM(D_, X, Z); gx = lireM(D_, X + 0.6f, Z) - lireM(D_, X - 0.6f, Z); gz = lireM(D_, X, Z + 0.6f) - lireM(D_, X, Z - 0.6f); Hs = caseM(f_, X, Z); } else { D = hd; gx = hx; gz = hz; }
            if (!retour) { const float tx_ = X - B_[1], tz_ = Z - B_[3]; dt_ = rac(tx_ * tx_ + tz_ * tz_) + 1e-4f; if (dt_ < 2.5f && D < 4) { gx = tx_ / dt_; gz = tz_ / dt_; } } const float m = rac(gx * gx + gz * gz) + 1e-5f; gx /= m; gz /= m;
            /* l'avant tire, l'arrière suit : petite, elle s'étire ; grosse, elle roule d'un bloc. Arrivée, elle s'entasse sans se presser */
            const float R_ = Ra[k] + 0.5f; float av, pres; if (retour) { av = 0.7f + 1.1f * w_; pres = 0.3f + 0.7f * w_; } else { av = mx(bor(1 + 0.55f * (1 - 0.75f * co) * (Dc[k] - D) / R_, 0.45f, 1.6f), bor((D - Dc[k]) / R_ - 0.9f + 0.4f * co, 0, 1.7f)) * (1 - w_); pres = bor((D - 0.25f * R_) / (0.9f * R_), 0, 1);
                const float cw = bor((1.7f * R_ - D) / (0.8f * R_), 0, 1) * bor(Dc[k] / 1.6f - 0.25f, 0, 1); if (cw > 0) { const float q_ = 1.5f * es + 0.45f; if (caseM(f_, X - Cx_[k] * q_, Z - Cz_[k] * q_) < mx(Y, Hs + 0.4f)) { gx += (Cx_[k] - gx) * cw; gz += (Cz_[k] - gz) * cw; const float m2 = rac(gx * gx + gz * gz) + 1e-5f; gx /= m2; gz /= m2; pres = mx(pres, cw); av = mx(av, 0.9f * cw * (1 - w_)); } } }
            const float v = vit * iE * av * pres * froid * (miette ? 1.5f : 1);
            const float pas_ = 1.5f * es + 0.45f, Ha = f_ < 0 ? 0 : caseM(f_, X - gx * pas_, Z - gz * pas_), Hb = f_ < 0 ? 0 : caseM(f_, X - gx * 2.4f * pas_, Z - gz * 2.4f * pas_); const float F_ = fmax * force * (0.25f + 0.75f * pres) * mn(1.4f, av) * (retour ? 1 + (menee ? 0.8f : 1.5f) * co : 1), kv = F_ / mx(v, 0.6f); float fx = -F_ * gx, fz = -F_ * gz; amo[i] = kv;
            #define PLAF(d) plaf_[(int)bor(X - gx * (d) + 0.5f * MX, 0, MX - 1) + MX * (int)bor(Z - gz * (d) + 0.5f * MZ, 0, MZ - 1)]
            const float Pl = mn(PLAF(0), mn(PLAF(pas_), mn(PLAF(2 * pas_), PLAF(3.2f * pas_)))), but = dt_ < 3.5f ? bor((B_[2] + 0.8f - Y) / 1.2f, -0.3f, 1) : 1, vm = mx(v, 0.6f * vit * iE * froid);
            if (!retour && B_[6] < 0.5f && Pl < 1.6f && L[0] * es * es * es > 155) { /* trop gros pour cette porte : il s'y cogne, il n'y coule pas */ fx *= 0.12f; fz *= 0.12f; }
            else if (Pl < 6 && Ha < 0.5f && Hb < 0.5f && Pl < Y + 2.5f * es) { /* une porte basse : elle se fait plate et se coule dessous */ mou[i] = 1; if (Y > Pl - 0.55f * es) { ay[i] = -4.5f * g; fx *= 0.6f; fz *= 0.6f; } else { fx *= 1.7f; fz *= 1.7f; amo[i] *= 0.7f; } }
            else if (Ha > Y + 0.2f * es && Ha > Hs + 0.4f) { /* une façade devant : elle s'y colle et monte */
                mou[i] = 1; ay[i] = g; mont[i] = 2.0f * vm * but; montF[i] = 90; grimpeur[i] = 1; fx = -gx * 0.7f * g; fz = -gz * 0.7f * g; amo[i] = 10; }
            else if (Hb > Y + 0.2f * es && Hb > Hs + 0.4f) { mou[i] = mx(mou[i], 0.6f); ay[i] = 0.95f * g; mont[i] = 1.5f * vm * but; montF[i] = 45; }
            else if (Y > Hs + 2.2f * es && L[8] > Hs + 3 * es) ay[i] = 0.45f * g; /* le voile qui suit pèse moins */
            const float f = rac(fx * fx + fz * fz), lim = 2.8f * fmax * mx(force, 1); if (f > lim) { fx *= lim / f; fz *= lim / f; }
            const float s_ = pres > 0.02f || grimpeur[i] ? 1 : 0; glisse[i] = pres > 0.08f || grimpeur[i]; ax[i] += fx * s_; az[i] += fz * s_; }
        /* une grosse bête se tient : son dos pèse moins, elle bombe au lieu de s'étaler */ if (co > 0 && !grimpeur[i] && y[i] > 2.5f * e) ay[i] += (0.42f + 0.22f * etal[k]) * g * co;
        if (froid < 1) { ax[i] -= 5 * (1 - froid) * vx[i]; ay[i] -= 3 * (1 - froid) * vy[i]; az[i] -= 5 * (1 - froid) * vz[i]; }
        { const float s_ = y[i] * ih_; ax[i] += lxv * s_ * s_; az[i] += lzv * s_ * s_; }
        if (Y < -0.35f && Riv[7] != 0) az[i] += 6 * (Riv[7] * iE - vz[i]); }
}
static void conduite(float dt) {
    if (monstre) { mener(dt); return; }
    for (int i = 0; i < n; i++) ax[i] = ay[i] = az[i] = 0;
    if (bocal && !cible) return;
    float X0, Z0; maille(&X0, &Z0); const float cx = 2 * R[DEMIL] / GX, cz = 2 * R[DEMIP] / GZ;
    for (int c = 0; c < GX * GZ; c++) avoir[c] = 0;
    const float un = 1.0f / n;
    for (int i = 0; i < n; i++) {
        const float u = bor((x[i] - X0) / cx - 0.5f, 0, GX - 1.001f), w = bor((z[i] - Z0) / cz - 0.5f, 0, GZ - 1.001f);
        const int a = (int)u, b = (int)w; const float fu = u - a, fw = w - b;
        avoir[a + GX * b] += un * (1 - fu) * (1 - fw); avoir[a + 1 + GX * b] += un * fu * (1 - fw); avoir[a + GX * (b + 1)] += un * (1 - fu) * fw; avoir[a + 1 + GX * (b + 1)] += un * fu * fw; }
    for (int c = 0; c < GX * GZ; c++) { lisse[c] += (avoir[c] - lisse[c]) * (T < 0.05f ? 1 : mn(1, dt * (cible ? 6 : 1.6f))); avoir[c] = lisse[c]; }
    if (!cible) { /* au repos : un dôme là où est le gros de la masse, avec un lobe qui hésite */
        float gx = stats[4], gz = stats[6];
        static float hx, hz; if (T < 0.1f) { hx = gx; hz = gz; }
        hx += (gx - hx) * mn(1, dt * 0.4f); hz += (gz - hz) * mn(1, dt * 0.4f);
        hx = bor(hx, -R[DEMIL] * 0.6f, R[DEMIL] * 0.6f); hz = bor(hz, -R[DEMIP] * 0.45f, R[DEMIP] * 0.45f);
        const float v = n * e * e * e, ray = 0.93f * cubique(v); float tot = 0;
        const float an = T * 0.23f, lob = mx(0, sinus(T * 0.71f)) * mx(0, sinus(T * 0.19f + 1)) * R[VIE];
        const float lx = hx + sinus(an + 1.5708f) * ray * 0.95f, lz = hz + sinus(an) * ray * 0.95f;
        for (int b = 0; b < GZ; b++) for (int a = 0; a < GX; a++) {
            const float dx = X0 + (a + 0.5f) * cx - hx, dz = Z0 + (b + 0.5f) * cz - hz, d2 = (dx * dx + dz * dz) / (ray * ray);
            const float ex = X0 + (a + 0.5f) * cx - lx, ez = Z0 + (b + 0.5f) * cz - lz, f2 = (ex * ex + ez * ez) / (ray * ray * 0.16f);
            float q = d2 < 1 ? rac(1 - d2) : 0; if (f2 < 1) q += 0.55f * lob * (1 - f2); vouloir[a + GX * b] = q; tot += q; }
        if (tot > 0) for (int c = 0; c < GX * GZ; c++) vouloir[c] /= tot; }
    for (int it = 0; it < 14; it++) for (int b = 0; b < GZ; b++) for (int a = 0; a < GX; a++) {
        const int c = a + GX * b;
        const float g = phi[a ? c - 1 : c], d = phi[a < GX - 1 ? c + 1 : c], t = phi[b ? c - GX : c], u = phi[b < GZ - 1 ? c + GX : c];
        phi[c] = 0.9993f * 0.25f * (g + d + t + u) + 0.25f * (avoir[c] - vouloir[c]) * 300; }
    /* ce qui a été tiré loin de la forme voulue y revient par le plus court : distance à la forme, en mailles */
    static float loin[GX * GZ]; if (cible) { const float seu = 0.18f / (GX * GZ); for (int c = 0; c < GX * GZ; c++) loin[c] = vouloir[c] > seu ? 0 : 99;
        for (int b = 0; b < GZ; b++) for (int a = 0; a < GX; a++) { float d = loin[a + GX * b]; if (a) d = mn(d, loin[a - 1 + GX * b] + 1); if (b) { d = mn(d, loin[a + GX * (b - 1)] + 1); if (a) d = mn(d, loin[a - 1 + GX * (b - 1)] + 1.414f); if (a < GX - 1) d = mn(d, loin[a + 1 + GX * (b - 1)] + 1.414f); } loin[a + GX * b] = d; }
        for (int b = GZ - 1; b >= 0; b--) for (int a = GX - 1; a >= 0; a--) { float d = loin[a + GX * b]; if (a < GX - 1) d = mn(d, loin[a + 1 + GX * b] + 1); if (b < GZ - 1) { d = mn(d, loin[a + GX * (b + 1)] + 1); if (a) d = mn(d, loin[a - 1 + GX * (b + 1)] + 1.414f); if (a < GX - 1) d = mn(d, loin[a + 1 + GX * (b + 1)] + 1.414f); } loin[a + GX * b] = d; } }
    float ecart = 0; for (int c = 0; c < GX * GZ; c++) ecart += 0.5f * ab(avoir[c] - vouloir[c]);
    /* posée et d'un seul morceau, rien ne la pousse : elle ne fait que trembler ; éparpillée, elle se rassemble */
    static float porte; const float but_ = cible ? 1 : bor((ecart - 0.30f) * 5, 0, 1); porte += (but_ - porte) * mn(1, dt * 1.5f); stats[8] = ecart; stats[9] = porte;
    const float gain = R[CONDUITE] * porte + 1e-3f, an2 = T * 0.31f, li = R[VIE] * (cible ? 0 : 26 * (0.6f + 0.4f * sinus(T * 0.53f))), lxv = sinus(an2 + 1.5708f) * li, lzv = sinus(an2 * 1.3f) * li * 0.7f, ih_ = 1 / mx(stats[7], e);
    for (int i = 0; i < n; i++) {
        const float u = bor((x[i] - X0) / cx - 0.5f, 1, GX - 2.001f), w = bor((z[i] - Z0) / cz - 0.5f, 1, GZ - 2.001f);
        const int a = (int)u, b = (int)w, c = a + GX * b; const float fu = u - a, fw = w - b;
        float gx = (phi[c + 1] - phi[c]) * (1 - fw) + (phi[c + 1 + GX] - phi[c + GX]) * fw, gz = (phi[c + GX] - phi[c]) * (1 - fu) + (phi[c + GX + 1] - phi[c + 1]) * fu;
        const float g = rac(gx * gx + gz * gz) + 1e-9f, sat = gain * g / (0.35f + g) / g; /* sature : une bête lente, pas un aimant */
        float fx = -gx * sat, fz = -gz * sat;
        /* le bas adhère, le haut avance et déborde : le front gonfle et roule */
        const float ha = bor(y[i] / (3 * e), 0.35f, 1.3f); { const float t = bor((1.55f - serre_[i]) * 3, 0, 1); fx *= ha * t; fz *= ha * t; } /* déjà serrée : on n'écrase pas */
        if (cible && loin[c] > 1.5f) { const float lx = loin[c + 1] - loin[c - 1], lz = loin[c + GX] - loin[c - GX], q = gain * mn(1, (loin[c] - 1.5f) * 0.5f) / (rac(lx * lx + lz * lz) + 0.3f); fx = fx * 0.3f - lx * q; fz = fz * 0.3f - lz * q; }
        const float f = rac(fx * fx + fz * fz);
        if (f > 0.12f * gain && (proche[i][0] | proche[i][1])) { /* un mur devant : la matière s'épaissit contre lui, monte, passe par-dessus */
            float N[3]; const float k = 4.5f * e / f;
            for (int m = 0; m < 2; m++) { u64 q = proche[i][m]; while (q) { const int s = __builtin_ctzll(q) + 64 * m; q &= q - 1; const float d0 = sdf(s, x[i] + fx * k, y[i], z[i] + fz * k, N); if (d0 < 0.3f * e) { sdf(s, x[i], y[i], z[i], N); const float ob = -(fx * N[0] + fz * N[2]) / f; if (ob > 0.2f && N[1] < 0.7f) { ay[i] = mx(ay[i], R[G_] * R[GRIMPE] * mn(1, 1.5f * f / gain) * ob); fx *= 0.5f; fz *= 0.5f; } } } } }
        { /* une bête lente : la poussée s'éteint à l'approche de sa vitesse de marche, elle ne se lance jamais */
            const float vit = 11 * e / 0.42f, f1 = rac(fx * fx + fz * fz), k = f1 / vit; fx -= k * vx[i]; fz -= k * vz[i]; if (ay[i] > 0) ay[i] *= bor(1.2f - vy[i] / vit, 0, 1); }
        { const float s = y[i] * ih_; fx += lxv * s * s; fz += lzv * s * s; }
        ax[i] = fx; az[i] = fz; }
}

/* ---- solides ---- */
static inline float sdf(int s, float X, float Y, float Z, float *N) {
    const float *q = S + s * 12; float dx = X - q[1], dy = Y - q[2], dz = Z - q[3];
    if (q[0] == 0) { const float c = q[7], si = q[8], lx = c * dx + si * dz, lz = -si * dx + c * dz;
        const float qx = ab(lx) - q[4], qy = ab(dy) - q[5], qz = ab(lz) - q[6]; float nx = 0, ny = 0, nz = 0, d;
        const float ux = mx(qx, 0), uy = mx(qy, 0), uz = mx(qz, 0), l2 = ux * ux + uy * uy + uz * uz;
        if (l2 > 0) { d = rac(l2); nx = ux / d * (lx < 0 ? -1 : 1); ny = uy / d * (dy < 0 ? -1 : 1); nz = uz / d * (lz < 0 ? -1 : 1); }
        else if (qy > qx && qy > qz) { d = qy; ny = dy < 0 ? -1 : 1; } else if (qx > qz) { d = qx; nx = lx < 0 ? -1 : 1; } else { d = qz; nz = lz < 0 ? -1 : 1; }
        N[0] = c * nx - si * nz; N[1] = ny; N[2] = si * nx + c * nz; return d; }
    const float r = rac(dx * dx + dz * dz) + 1e-6f, qr = r - q[4], qy = ab(dy) - q[5];
    const float sg = dy < 0 ? -1.f : 1.f;
    if (qr > 0 && qy > 0) { const float d = rac(qr * qr + qy * qy); N[0] = dx / r * qr / d; N[2] = dz / r * qr / d; N[1] = sg * qy / d; return d; }
    if (qr > qy) { N[0] = dx / r; N[1] = 0; N[2] = dz / r; return qr; } N[0] = N[2] = 0; N[1] = sg; return qy; }
static float rayonBocal(float Y) { float u = bor((Y - py0) / (py1 - py0) * 32, 0, 31.999f); int k = (int)u; return profil[k] + (profil[k + 1] - profil[k]) * (u - k); }
static void trier(void) { /* solides proches, une fois par trame */
    const float m = 5.5f * e; for (int i = 0; i < n; i++) proche[i][0] = proche[i][1] = 0;
    for (int s = 0; s < ns; s++) { const float *q = S + s * 12; const float rx = q[0] == 0 ? ab(q[7]) * q[4] + ab(q[8]) * q[6] : q[4], rz = q[0] == 0 ? ab(q[8]) * q[4] + ab(q[7]) * q[6] : q[4];
        const float a = q[1] - rx - m, b = q[1] + rx + m, c = q[3] - rz - m, d = q[3] + rz + m, y1 = q[2] + q[5] + m, y0 = q[2] - q[5] - m;
        for (int i = 0; i < n; i++) if (x[i] > a && x[i] < b && z[i] > c && z[i] < d && y[i] < y1 && y[i] > y0) proche[i][s >> 6] |= 1ull << (s & 63); }
}
/* repousser sans catapulter : la position est corrigée, la vitesse gagnée en sortant est bornée */
static inline void pousser(int i, float nx, float ny, float nz, float pen, float lim) {
    x[i] += nx * pen; y[i] += ny * pen; z[i] += nz * pen; const float dn = (x[i] - px[i]) * nx + (y[i] - py[i]) * ny + (z[i] - pz[i]) * nz - lim; if (dn > 0) { px[i] += nx * dn; py[i] += ny * dn; pz[i] += nz * dn; } }
static inline void contact(int i, float nx, float ny, float nz, float pen, float dt, float frot) {
    pousser(i, nx, ny, nz, pen, 4 * dt);
    /* adhérence : le glissement est freiné comme par un film de sirop, le décollement aussi */
    float dx = x[i] - px[i], dy = y[i] - py[i], dz = z[i] - pz[i]; const float dn = dx * nx + dy * ny + dz * nz;
    const float k = mn(1, frot * dt); dx -= dn * nx; dy -= dn * ny; dz -= dn * nz; x[i] -= dx * k; y[i] -= dy * k; z[i] -= dz * k;
    touche[i] = 1; mur[3 * i] = nx; mur[3 * i + 1] = ny; mur[3 * i + 2] = nz; }

/* ---- objets ---- */
static inline void tourner(const float *q, float X, float Y, float Z, float *o, int inv) {
    const float s = inv ? -1 : 1, a = q[0] * s, b = q[1] * s, c = q[2] * s, w = q[3];
    const float tx = 2 * (b * Z - c * Y), ty = 2 * (c * X - a * Z), tz = 2 * (a * Y - b * X);
    o[0] = X + w * tx + b * tz - c * ty; o[1] = Y + w * ty + c * tx - a * tz; o[2] = Z + w * tz + a * ty - b * tx; }
/* primitives : type (0 sphère r ; 1 disque r, demi-h, axe y ; 2 boîte ; 3 capsule r, demi-l selon x), cx cy cz, a b c */
static float sdfObjet(int o, float X, float Y, float Z, float *N) {
    const float *q = O + o * 20; float l[3], best = 1e9f, m[3] = { 0, 1, 0 }; tourner(q + 6, X - q[0], Y - q[1], Z - q[2], l, 1);
    for (int k = 0; k < (int)q[16]; k++) { const float *p = OP + (o * 4 + k) * 8; const float a = l[0] - p[1], b = l[1] - p[2], c = l[2] - p[3]; float d, u = 0, v = 0, w = 0;
        if (p[0] == 0) { d = rac(a * a + b * b + c * c) + 1e-6f; u = a / d; v = b / d; w = c / d; d -= p[4]; }
        else if (p[0] == 1) { const float r = rac(a * a + c * c) + 1e-6f, qr = r - p[4], qy = ab(b) - p[5], sg = b < 0 ? -1.f : 1.f;
            if (qr > 0 && qy > 0) { d = rac(qr * qr + qy * qy); u = a / r * qr / d; w = c / r * qr / d; v = sg * qy / d; } else if (qr > qy) { d = qr; u = a / r; w = c / r; } else { d = qy; v = sg; } }
        else if (p[0] == 2) { const float A = ab(a) - p[4], C = ab(b) - p[5], E = ab(c) - p[6]; if (A > C && A > E) { d = A; u = a < 0 ? -1 : 1; } else if (C > E) { d = C; v = b < 0 ? -1 : 1; } else { d = E; w = c < 0 ? -1 : 1; } }
        else { const float t = bor(a, -p[5], p[5]), da = a - t; d = rac(da * da + b * b + c * c) + 1e-6f; u = da / d; v = b / d; w = c / d; d -= p[4]; }
        if (d < best) { best = d; m[0] = u; m[1] = v; m[2] = w; } }
    tourner(q + 6, m[0], m[1], m[2], N, 0); return best; }
static float appui(int o, const float *d) { const float *q = O + o * 20; float l[3], best = 0; tourner(q + 6, d[0], d[1], d[2], l, 1);
    for (int k = 0; k < (int)q[16]; k++) { const float *p = OP + (o * 4 + k) * 8; float s = l[0] * p[1] + l[1] * p[2] + l[2] * p[3];
        if (p[0] == 0) s += p[4]; else if (p[0] == 1) s += p[4] * rac(mx(0, 1 - l[1] * l[1])) + p[5] * ab(l[1]); else if (p[0] == 2) s += p[4] * ab(l[0]) + p[5] * ab(l[1]) + p[6] * ab(l[2]); else s += p[4] + p[5] * ab(l[0]); best = mx(best, s); } return best; }
static float couvert(int o) { static const float C[9][3] = { { 0, 1, 0 }, { 0.8f, 0.6f, 0 }, { -0.8f, 0.6f, 0 }, { 0, 0.6f, 0.8f }, { 0, 0.6f, -0.8f }, { 1, 0, 0 }, { -1, 0, 0 }, { 0, 0, 1 }, { 0, 0, -1 } }; const float *q = O + o * 20; float P[9][3]; int vu = 0;
    for (int k = 0; k < 9; k++) { const float s = appui(o, C[k]) + 0.6f * e; for (int c = 0; c < 3; c++) P[k][c] = q[c] + C[k][c] * s; }
    const float p2 = 1.1f * e * e, por = q[17] + 2.5f * e, q2 = por * por;
    for (int i = 0; i < n && vu != 511; i++) { const float a = x[i] - q[0], b = y[i] - q[1], c = z[i] - q[2]; if (a * a + b * b + c * c > q2) continue; for (int k = 0; k < 9; k++) if (!((vu >> k) & 1)) { const float u = x[i] - P[k][0], v = y[i] - P[k][1], w = z[i] - P[k][2]; if (u * u + v * v + w * w < p2) vu |= 1 << k; } }
    return __builtin_popcount(vu) / 9.0f; }
static void objets(float dt) {
    for (int o = 0; o < no_; o++) { float *q = O + o * 20; if (!q[15]) continue; const float ray = q[17];
        /* ce qui l'entoure : vitesse et rotation moyennes, octants couverts */
        float sw = 0, ux = 0, uy = 0, uz = 0, cx = 0, cy = 0, cz = 0, wx = 0, wy = 0, wz = 0, in = 0; const float por = ray + 1.6f * e, p2 = por * por;
        for (int i = 0; i < n; i++) { const float dx = x[i] - q[0], dy = y[i] - q[1], dz = z[i] - q[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > p2) continue;
            const float w = 1 - d2 / p2; sw += w; ux += w * vx[i]; uy += w * vy[i]; uz += w * vz[i]; cx += w * dx; cy += w * dy; cz += w * dz;
            const float a = vx[i] - q[3], b = vy[i] - q[4], c = vz[i] - q[5]; wx += w * (dy * c - dz * b); wy += w * (dz * a - dx * c); wz += w * (dx * b - dy * a); in += w * d2;
            }
        { float *a = dodo + 4 * o; if (sw > 0.5f || ab(q[0] - a[0]) + ab(q[1] - a[1]) + ab(q[2] - a[2]) > 0.09f * ray + 0.03f) { a[0] = q[0]; a[1] = q[1]; a[2] = q[2]; a[3] = 0; } else a[3] += dt;
            if (a[3] > 0.6f) { q[3] = q[4] = q[5] = q[10] = q[11] = q[12] = q[14] = 0; continue; } }
        const float attendu = 0.22f * 4.19f * por * por * por / (e * e * e);
        { const float c = monstre && Obj[4 * o] < 0.5f ? 0 : couvert(o); q[14] += (c * c - q[14]) * mn(1, dt * 1.8f); }
        const float av = q[14], prise = mn(1, sw / attendu) * mn(1, 0.15f + 1.2f * av);
        q[4] -= R[G_] * dt * (1 - mn(1, mx(prise * 1.05f, 1.7f * av)));
        if (sw > 0.5f) { const float i_ = 1 / sw, k = mn(1, dt * 14 * prise); q[3] += (ux * i_ - q[3]) * k; q[4] += (uy * i_ - q[4]) * k; q[5] += (uz * i_ - q[5]) * k;
            const float kw = mn(1, dt * 8 * prise) / (in + 1e-6f); q[10] += (wx * kw - q[10] * mn(1, dt * 8 * prise)); q[11] += (wy * kw - q[11] * mn(1, dt * 8 * prise)); q[12] += (wz * kw - q[12] * mn(1, dt * 8 * prise));
            /* la bouche : attiré vers l'épaisseur, lentement ; à l'intérieur, il flotte à sa hauteur */
            const float f = (monstre ? Obj[4 * o] : 1) * R[FAIM] * prise * (1 - 0.8f * av), d = rac(cx * cx + cy * cy + cz * cz) + 1e-6f; q[3] += cx / d * f * dt; q[4] += cy / d * f * dt * 0.7f; q[5] += cz / d * f * dt;
            q[4] += av * ((q[19] - q[1]) * 34 - q[4] * 2.0f) * dt; if (av > 0.3f) { if (cible) { /* il glisse vers le plus épais, tout près de lui : jamais vers le trou d'un anneau */
                    const float cx_ = 2 * R[DEMIL] / GX, cz_ = 2 * R[DEMIP] / GZ; const int a = (int)bor((q[0] + R[DEMIL]) / cx_, 0, GX - 1), b = (int)bor((q[2] + R[DEMIP]) / cz_, 0, GZ - 1), r_ = 2 + (int)(ray / cx_); float m = 0, mx_ = 0, mz_ = 0;
                    for (int j = -r_; j <= r_; j++) for (int i = -r_; i <= r_; i++) { const int u = a + i, v_ = b + j; if (u < 0 || v_ < 0 || u >= GX || v_ >= GZ) continue; const float w = lisse[u + GX * v_] * lisse[u + GX * v_]; m += w; mx_ += w * i; mz_ += w * j; }
                    if (m > 0) { q[3] += bor(mx_ / m * cx_, -2, 2) * 34 * dt; q[5] += bor(mz_ / m * cz_, -2, 2) * 34 * dt; } }
                else if (monstre) { /* il suit le morceau qui le porte */ float b = 1e9f, X = q[0], Z = q[2]; for (int k = 0; k < LOTS; k++) { const float *w = lots + 16 * k; if (w[0] < 40) continue; const float u = w[1] / Ech - q[0], v_ = w[3] / Ech - q[2], d2 = u * u + v_ * v_; if (d2 < b) { b = d2; X = w[1] / Ech; Z = w[3] / Ech; } } q[3] += bor(X - q[0], -5, 5) * 13 * dt; q[5] += bor(Z - q[2], -5, 5) * 13 * dt; }
                else { q[3] += bor(stats[4] - q[0], -4, 4) * 9 * dt; q[5] += bor(stats[6] - q[2], -4, 4) * 9 * dt; } } }
        const float v = rac(q[3] * q[3] + q[4] * q[4] + q[5] * q[5]), vm = 40 * e / 0.42f; if (v > vm) { q[3] *= vm / v; q[4] *= vm / v; q[5] *= vm / v; }
        /* posé, il frotte : au-dessous d'une certaine poussée il ne bouge pas, et la gelée doit lui passer dessus */
        if (monstre && Obj[4 * o + 1] > 0) { const float a = 1 - Obj[4 * o + 1]; q[3] *= a; q[5] *= a; if (q[4] > 0) q[4] *= a; q[10] *= a; q[11] *= a; q[12] *= a; }
        if (q[18] && q[14] < 0.6f && q[3] * q[3] + q[5] * q[5] < 1600 * e * e) q[3] = q[5] = q[11] = 0;
        q[0] += q[3] * dt; q[1] += q[4] * dt; q[2] += q[5] * dt;
        /* rotation */
        const float a = q[10] * dt * 0.5f, b = q[11] * dt * 0.5f, c = q[12] * dt * 0.5f, X = q[6], Y = q[7], Z = q[8], W = q[9];
        q[6] += a * W + b * Z - c * Y; q[7] += b * W + c * X - a * Z; q[8] += c * W + a * Y - b * X; q[9] -= a * X + b * Y + c * Z;
        int pose = 0;
        /* contacts : points d'appui des primitives contre le sol et les solides */
        for (int k = 0; k < (int)q[16]; k++) { const float *p = OP + (o * 4 + k) * 8; const int np = p[0] == 0 ? 1 : p[0] == 3 ? 2 : 8;
            for (int t = 0; t < np; t++) { float l[3] = { p[1], p[2], p[3] }, mrg = 0, w[3];
                if (p[0] == 0) mrg = p[4]; else if (p[0] == 3) { l[0] += t ? p[5] : -p[5]; mrg = p[4]; }
                else if (p[0] == 1) { static const float C[4] = { 1, 0, -1, 0 }; l[0] += p[4] * C[t & 3]; l[2] += p[4] * C[(t + 1) & 3]; l[1] += t & 4 ? p[5] : -p[5]; }
                else { l[0] += t & 1 ? p[4] : -p[4]; l[1] += t & 2 ? p[5] : -p[5]; l[2] += t & 4 ? p[6] : -p[6]; }
                tourner(q + 6, l[0], l[1], l[2], w, 0); const float X_ = w[0] + q[0], Y_ = w[1] + q[1], Z_ = w[2] + q[2];
                float N[3] = { 0, 1, 0 }, pen = mrg - Y_ + solM(X_, Z_);
                for (int pass = 0; pass <= ns + (bocal ? 1 : 0); pass++) {
                    if (pass == ns + 1) { const float dx = X_ - bx, dz = Z_ - bz, r = rac(dx * dx + dz * dz) + 1e-6f; pen = r + mrg - rayonBocal(Y_); N[0] = -dx / r; N[1] = 0; N[2] = -dz / r; }
                    else if (pass) pen = mrg - sdf(pass - 1, X_, Y_, Z_, N);
                    if (pen <= 0) continue; pose = 1; pen = mn(pen, 0.5f * e);
                    const float I = 0.4f * ray * ray + 1e-3f, cxn = w[1] * N[2] - w[2] * N[1], cyn = w[2] * N[0] - w[0] * N[2], czn = w[0] * N[1] - w[1] * N[0], den = 1 + (cxn * cxn + cyn * cyn + czn * czn) / I;
                    q[0] += N[0] * pen * 0.6f; q[1] += N[1] * pen * 0.6f; q[2] += N[2] * pen * 0.6f;
                    const float vxp = q[3] + q[11] * w[2] - q[12] * w[1], vyp = q[4] + q[12] * w[0] - q[10] * w[2], vzp = q[5] + q[10] * w[1] - q[11] * w[0], vn = vxp * N[0] + vyp * N[1] + vzp * N[2];
                    if (vn < 0) { const float j = -1.15f * vn / den; q[3] += j * N[0]; q[4] += j * N[1]; q[5] += j * N[2]; q[10] += cxn * j / I; q[11] += cyn * j / I; q[12] += czn * j / I;
                        const float f = 0.3f; q[3] -= f * (vxp - vn * N[0]); q[4] -= f * (vyp - vn * N[1]); q[5] -= f * (vzp - vn * N[2]); q[10] *= 0.96f; q[11] *= 0.96f; q[12] *= 0.96f; } } } }
        q[18] = pose; if (pose) { const float a = 1 - 0.25f * (1 - 0.8f * q[14]); q[3] *= a; q[5] *= a; q[10] *= a; q[11] *= a; q[12] *= a; }
        const float im = 1 / rac(q[6] * q[6] + q[7] * q[7] + q[8] * q[8] + q[9] * q[9]); q[6] *= im; q[7] *= im; q[8] *= im; q[9] *= im;
        const float am = 1 - dt * 0.4f; q[10] *= am; q[11] *= am; q[12] *= am;
        const float wm = rac(q[10] * q[10] + q[11] * q[11] + q[12] * q[12]); if (wm > 14) { q[10] *= 14 / wm; q[11] *= 14 / wm; q[12] *= 14 / wm; } }
}

/* ---- un sous-pas ---- */
static v128_t X4[NMAX], V4[NMAX], F4[NMAX];
static inline float pt3(v128_t a, v128_t b) { const v128_t m = wasm_f32x4_mul(a, b); return wasm_f32x4_extract_lane(m, 0) + wasm_f32x4_extract_lane(m, 1) + wasm_f32x4_extract_lane(m, 2); }
static void sousPas(float dt, int serre) {
    const v128_t zero = wasm_f32x4_splat(0); const float K = R[RAID] / e, am = R[AMORT], g = R[G_];
    /* positions, vitesses et forces groupées par quatre : un lien se calcule en quelques instructions SIMD */
    for (int i = 0; i < n; i++) { X4[i] = wasm_f32x4_make(x[i], y[i], z[i], 0); V4[i] = wasm_f32x4_make(vx[i], vy[i], vz[i], 0); F4[i] = zero; }
    { const v128_t AM = wasm_f32x4_splat(am);
      for (int l = 0; l < nl;) { const int a = La[l]; const v128_t xa = X4[a], va = V4[a]; v128_t fa = F4[a];
        for (; l < nl && La[l] == a; l++) { const int b = Lb[l]; const v128_t d = wasm_f32x4_sub(X4[b], xa); const float r = rac(pt3(d, d)) + 1e-9f;
            const v128_t f = wasm_f32x4_add(wasm_f32x4_mul(wasm_f32x4_splat(K * (r - LL[l]) / r), d), wasm_f32x4_mul(AM, wasm_f32x4_sub(V4[b], va)));
            fa = wasm_f32x4_add(fa, f); F4[b] = wasm_f32x4_sub(F4[b], f); }
        F4[a] = fa; } }
    for (int i = 0; i < n; i++) { dx_[i] = wasm_f32x4_extract_lane(F4[i], 0); dy_[i] = wasm_f32x4_extract_lane(F4[i], 1); dz_[i] = wasm_f32x4_extract_lane(F4[i], 2); }
    const float air = 1 - R[AIR] * dt, vm = 140 * e / 0.42f, faim = R[FAIM];
    const float resp = 1 + 0.02f * R[VIE] * sinus(T * 1.25f);
    for (int i = 0; i < n; i++) {
        vx[i] = (vx[i] + (dx_[i] + ax[i]) * dt) * air; vy[i] = (vy[i] + (dy_[i] + ay[i] - g) * dt) * air; vz[i] = (vz[i] + (dz_[i] + az[i]) * dt) * air;
        if (monstre && amo[i] > 0) { const float q = 1 / (1 + amo[i] * dt); vx[i] *= q; vz[i] *= q; }
        if (tenu[i]) { const float *d = D + (tenu[i] - 1) * 8, k = mn(1, R[TENUE] * dt * tenir[i]); vx[i] += ((d[1] + dec[3 * i] - x[i]) * 24 - vx[i]) * k; vy[i] += ((d[2] + dec[3 * i + 1] - y[i]) * 24 - vy[i]) * k; vz[i] += ((d[3] + dec[3 * i + 2] - z[i]) * 24 - vz[i]) * k; }
        if (monstre && montF[i] > 0) vy[i] += (mont[i] - vy[i]) * mn(1, montF[i] * dt);
        const float v2 = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]; if (v2 > vm * vm) { const float k = vm / rac(v2); vx[i] *= k; vy[i] *= k; vz[i] *= k; }
        px[i] = x[i]; py[i] = y[i]; pz[i] = z[i]; x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt; }
    /* double densité */
    for (int i = 0; i < n; i++) rho[i] = rhn[i] = 0;
    static float Q[PMAX], IR[PMAX]; if (serre) {
    const float ih = 1 / h, h2 = h * h; for (int i = 0; i < n; i++) { X4[i] = wasm_f32x4_make(x[i], y[i], z[i], 0); F4[i] = zero; }
    for (int k = 0; k < np_;) { const int a = Pa[k]; const v128_t xa = X4[a]; float ra = rho[a], rn = rhn[a];
        for (; k < np_ && Pa[k] == a; k++) { const int b = Pb[k]; const v128_t D_ = wasm_f32x4_sub(X4[b], xa); const float d2 = pt3(D_, D_);
            if (d2 >= h2) { Q[k] = 0; continue; } const float d = rac(d2) + 1e-7f, q = 1 - d * ih, q2 = q * q, q3 = q2 * q; Q[k] = q; IR[k] = 1 / d; ra += q2; rho[b] += q2; rn += q3; rhn[b] += q3; }
        rho[a] = ra; rhn[a] = rn; }
    const float kb = 2 * R[BULK] * dt * dt, kn = 2 * R[NEAR] * dt * dt, r0 = RHO0 * resp, co = R[COH];
    for (int i = 0; i < n; i++) { float p = rho[i] - r0; const float dens = rho[i]; if (p < 0) p = mx(p * co, -0.5f * co * r0); { const float c = r0 / mx(dens, r0); serre_[i] = dens / r0; rho[i] = kb * p * c; rhn[i] *= kn * c; } dx_[i] = dy_[i] = dz_[i] = 0; }
    for (int k = 0; k < np_;) { const int a = Pa[k]; const v128_t xa = X4[a]; v128_t fa = F4[a]; const float ra = rho[a], rn = rhn[a];
        for (; k < np_ && Pa[k] == a; k++) { const float q = Q[k]; if (q <= 0) continue; const int b = Pb[k];
            float f = 0.5f * ((ra + rho[b]) * q + (rn + rhn[b]) * q * q); f = bor(f, -0.015f * e, 0.08f * e) * IR[k];
            const v128_t F = wasm_f32x4_mul(wasm_f32x4_splat(f), wasm_f32x4_sub(X4[b], xa)); fa = wasm_f32x4_sub(fa, F); F4[b] = wasm_f32x4_add(F4[b], F); }
        F4[a] = fa; }
    for (int i = 0; i < n; i++) { dx_[i] = wasm_f32x4_extract_lane(F4[i], 0); dy_[i] = wasm_f32x4_extract_lane(F4[i], 1); dz_[i] = wasm_f32x4_extract_lane(F4[i], 2); }
    } else for (int i = 0; i < n; i++) dx_[i] = dy_[i] = dz_[i] = 0;
    const float iC = 2.8f / (R[CONDUITE] + 1);
    const float lx = R[DEMIL] - 0.4f * e, lz = R[DEMIP] - 0.4f * e, rp = 0.45f * e, col = R[COLLE] * dt * dt;
    for (int i = 0; i < n; i++) {
        x[i] += dx_[i]; y[i] += dy_[i]; z[i] += dz_[i]; touche[i] = 0;
        /* au repos la base est collée (aucune perte : elle tremble longtemps) ; poussée, elle glisse comme sur du sirop */
        const float ap = monstre && glisse[i] ? 1 : bor(rac(ax[i] * ax[i] + az[i] * az[i]) * iC - 0.2f, 0, 1), fr = 1 / (1 / (R[FROT] * mx(0, 1 - ap) * mx(0, 1 - ap) + 1) * 1 + 1e-4f) + 12;
        const float ys = solM(x[i], z[i]); if (y[i] - ys < rp) contact(i, 0, 1, 0, rp - y[i] + ys, dt, fr); else if (y[i] - ys < 1.3f * e) y[i] -= 4 * col; /* la ventouse : secouée, elle s'étire mais ne décolle pas d'un bloc */
        if (x[i] > lx) contact(i, -1, 0, 0, x[i] - lx, dt, 3); if (x[i] < -lx) contact(i, 1, 0, 0, -lx - x[i], dt, 3);
        if (z[i] > lz) contact(i, 0, 0, -1, z[i] - lz, dt, 3); if (z[i] < -lz) contact(i, 0, 0, 1, -lz - z[i], dt, 3);
        float N[3];
        for (int m = 0; m < 2; m++) { u64 b = proche[i][m]; while (b) { const int s = __builtin_ctzll(b) + 64 * m; b &= b - 1; const float d = sdf(s, x[i], y[i], z[i], N); if (d < rp) contact(i, N[0], N[1], N[2], mn(rp - d, e), dt, monstre && ab(N[1]) < 0.5f ? (grimpeur[i] ? 4 : 16) : fr); else if (d < 1.2f * e) { x[i] -= N[0] * col; y[i] -= N[1] * col; z[i] -= N[2] * col; } } }
        if (bocal) { const float dx = x[i] - bx, dz = z[i] - bz, r = rac(dx * dx + dz * dz) + 1e-6f, rb = rayonBocal(y[i]) - rp, pe = (rayonBocal(y[i] + 0.1f) - rayonBocal(y[i] - 0.1f)) * 5, m = 1 / rac(1 + pe * pe);
            if (r > rb) contact(i, -dx / r * m, pe * m, -dz / r * m, (r - rb) * m, dt, fr); else if (r > rb - 0.8f * e) { x[i] += dx / r * col; z[i] += dz / r * col; }
            if (y[i] > py1 - rp) contact(i, 0, -1, 0, y[i] - py1 + rp, dt, fr); } }
    for (int k = 0; k < DOIGTS; k++) { const float *d = D + 8 * k; if (d[0] <= 0 || d[4] <= 0) continue; const float r = d[4], r2 = r * r;
        for (int i = 0; i < n; i++) { const float a = x[i] - d[5], b = y[i] - d[6], c = z[i] - d[7], q = a * a + b * b + c * c; if (q < r2) { const float l = rac(q) + 1e-6f, p = mn(r - l, 0.25f * e); pousser(i, a / l, b / l, c / l, p, 30 * dt); } } }
    /* objets : la matière les contourne, les pousse, et se referme dessus */
    for (int o = 0; o < no_; o++) { float *q = O + o * 20; if (!q[15]) continue; const float por = q[17] + 2.2f * e, p2 = por * por, mi = 0.006f / (0.3f + q[13]) * (0.42f / e) * (0.42f / e); const float marge = 0.30f * e; float ix = 0, iy = 0, iz = 0;
        for (int i = 0; i < n; i++) { const float dx = x[i] - q[0], dy = y[i] - q[1], dz = z[i] - q[2]; if (dx * dx + dy * dy + dz * dz > p2) continue; float N[3]; const float d = sdfObjet(o, x[i], y[i], z[i], N);
            if (d < marge) { const float p = mn(marge - d, 0.15f * e); pousser(i, N[0], N[1], N[2], p, 8 * dt); ix -= N[0] * p; iy -= N[1] * p; iz -= N[2] * p; }
            else if (q[14] < 0.95f && (!monstre || Obj[4 * o] > 0.5f)) if (d < 1.9f * e) { const float f = faim * dt * dt * (1 - 0.8f * q[14]); x[i] -= N[0] * f; y[i] -= N[1] * f; z[i] -= N[2] * f; if (N[1] < 0.75f && dy < q[17] && vy[i] < 14 * e) y[i] += R[G_] * 2.0f * dt * dt * (1 - q[14]) * (1.9f - d / e) * 0.7f; } }
        const float k = mi / dt * (1 - 0.7f * q[14]), b = 0.5f * e; q[3] += bor(ix * k, -b, b); q[4] += bor(iy * k, -b, b); q[5] += bor(iz * k, -b, b); }
    const float id = 1 / dt; for (int i = 0; i < n; i++) { vx[i] = (x[i] - px[i]) * id; vy[i] = (y[i] - py[i]) * id; vz[i] = (z[i] - pz[i]) * id; }
}

/* viscosité courte portée, une fois par trame : elle éteint le grain à grain, pas le tremblement d'ensemble */
static float agite; /* agitation moyenne de grain à grain ; au-delà de 1, on calme aussi au milieu de la trame */
static void calmer(void) {
    for (int i = 0; i < n; i++) dx_[i] = dy_[i] = dz_[i] = rhn[i] = 0;
    const float ih = 1 / h;
    for (int k = 0; k < np_; k++) { const int a = Pa[k], b = Pb[k]; const float dx = x[b] - x[a], dy = y[b] - y[a], dz = z[b] - z[a], d2 = dx * dx + dy * dy + dz * dz; if (d2 > h * h) continue; const float w = 1 - rac(d2) * ih, ux = w * (vx[b] - vx[a]), uy = w * (vy[b] - vy[a]), uz = w * (vz[b] - vz[a]);
        dx_[a] += ux; dy_[a] += uy; dz_[a] += uz; dx_[b] -= ux; dy_[b] -= uy; dz_[b] -= uz; rhn[a] += w; rhn[b] += w; }
    /* un grain qui s'agite contre ses voisins est calmé d'autant plus fort : sinon une masse malmenée finit par bouillir toute seule */
    const float cal = 0.42f / (2.2f * e); float som = 0; for (int i = 0; i < n; i++) { const float m = 1 / (rhn[i] + 1), rel = rac(dx_[i] * dx_[i] + dy_[i] * dy_[i] + dz_[i] * dz_[i]) * m;
        /* bouillir : bouger surtout contre ses voisins ; trembler : bouger avec eux (intact) */
        const float seul = bor(4 * rel / (rac(vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]) + 1e-3f) - 1.4f, 0, 1), ag = rel * cal * (0.75 + (1 - 0.75) * seul), k = (R[VISC] + (0.95f - R[VISC]) * bor(ag - 1, 0, 1)) * m;
        som += ag; vx[i] += k * dx_[i]; vy[i] += k * dy_[i]; vz[i] += k * dz_[i]; } agite = som / mx(n, 1); }

static void bulles(float dt) {
    for (int b = 0; b < nb_; b++) { float *q = B + 4 * b, *v = BV + 4 * b; float sw = 0, ux = 0, uy = 0, uz = 0; const float p2 = 2.6f * e * e;
        /* elle suit le DÉPLACEMENT de la matière qui l'entoure, pas sa vitesse instantanée (faite de micro-rebonds qui ne mènent nulle part) */
        for (int i = 0; i < n; i++) { const float dx = x[i] - q[0], dy = y[i] - q[1], dz = z[i] - q[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > p2) continue; const float w = (1 - d2 / p2); sw += w; const float a = x[i] - hx_[i], c = y[i] - hy_[i], d = z[i] - hz_[i]; if (a * a + c * c + d * d < 4 * e * e) { ux += w * a; uy += w * c; uz += w * d; } }
        v[3] += dt;
        if (sw < 1.6f || v[3] > 240) { /* crevée à la surface : elle renaît au fond */ const int i = (int)(alea() * n) % n; if (deg[i] < 9 || y[i] > stats[5]) { if (sw < 1.6f) q[3] = 0; continue; } q[0] = x[i]; q[1] = y[i]; q[2] = z[i]; { const float a = alea(); q[3] = e * (0.11f + 0.40f * a * a * a); } v[0] = v[1] = v[2] = 0; v[3] = 0; v[1] = 0; continue; }
        /* dans de la gélatine, une bulle monte à peine : un millimètre par seconde au plus */
        const float k = 1 / sw, mont = 0.55f * q[3] * R[VIE] * (b % 3 == 0 ? 1.0f : 0.25f);
        q[0] += ux * k; q[1] += uy * k + mont * dt; q[2] += uz * k; }
    for (int i = 0; i < n; i++) { hx_[i] = x[i]; hy_[i] = y[i]; hz_[i] = z[i]; }
}

X_(trame) void trame(float dt, int sous) {
    static int tour; tour++; trier(); paires(); liens(dt); if (T < 0.1f || tour % 4 == 0) morceaux(); conduite(dt);
    if (Co[7] > 0) { Co[7] -= dt; const float f = Co[7] > 1.4f ? 480 : 0; if (f > 0) for (int i = 0; i < n; i++) { const float d = cote(i), a = ab(d), X = x[i] - Co[0], Z = z[i] - Co[2]; if (a > 7 * e || X * X + Z * Z > Co[6] * Co[6]) continue; const float k = (d < 0 ? -f : f) * (1 - a / (7 * e)); ax[i] += k * Co[3] - 6 * vx[i]; az[i] += k * Co[5] - 6 * vz[i]; } }
    for (int i = 0; i < n; i++) if (seche[i] > 0) seche[i] -= dt;
    for (int s = 0; s < sous; s++) { sousPas(dt / sous, s & 1); T += dt / sous; if (agite > 0.9f && s % 2 == 1 && s < sous - 1) calmer(); }
    calmer(); objets(dt); if (tour & 1) bulles(2 * dt);
}
/* densité de repos : mesurée sur un réseau cubique centré d'écart e */
X_(caler) void caler(void) { float s = 0; const float a = 1.2599f * e; /* cc : 2 particules par maille a³ */
    for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) for (int k = -3; k <= 3; k++) for (int m = 0; m < 2; m++) { const float X = (i + m * 0.5f) * a, Y = (j + m * 0.5f) * a, Z = (k + m * 0.5f) * a, d = rac(X * X + Y * Y + Z * Z); if (d > 1e-4f && d < h) { const float q = 1 - d / h; s += q * q; } }
    RHO0 = s; T = 0; for (int c = 0; c < GX * GZ; c++) phi[c] = 0; }
X_(ajouter) int ajouter(float X, float Y, float Z, float U, float V, float W) { if (n >= NMAX) return -1; x[n] = px[n] = X; y[n] = py[n] = Y; z[n] = pz[n] = Z; vx[n] = U; vy[n] = V; vz[n] = W; deg[n] = 0; tenu[n] = 0; seche[n] = 0; return n++; }

/* rayon du regard : première matière rencontrée ; renvoie la distance, ou -1 */
X_(viser) float viser(float ox, float oy, float oz, float dx, float dy, float dz) { float best = 1e9f; const float r = 0.95f * e, r2 = r * r;
    for (int i = 0; i < n; i++) { const float a = x[i] - ox, b = y[i] - oy, c = z[i] - oz, t = a * dx + b * dy + c * dz, p2 = a * a + b * b + c * c - t * t; if (p2 < r2) { const float s = t - rac(r2 - p2); if (s < best) best = s; } } return best < 1e8f ? best : -1; }
X_(prendre) int prendre(int d, float X, float Y, float Z, float r) { float *q = D + d * 8; q[0] = 1; q[1] = X; q[2] = Y; q[3] = Z; q[4] = 0; int c = 0;
    for (int i = 0; i < n; i++) { const float a = x[i] - X, b = y[i] - Y, g = z[i] - Z; if (a * a + b * b + g * g < r * r && !tenu[i]) { tenu[i] = (signed char)(d + 1); dec[3 * i] = a; dec[3 * i + 1] = b; dec[3 * i + 2] = g; { const float q2 = 1 - (a * a + b * b + g * g) / (r * r); tenir[i] = q2; } c++; } } return c; }
X_(lacher) void lacher(int d) { D[d * 8] = 0; for (int i = 0; i < n; i++) if (tenu[i] == d + 1) tenu[i] = 0; }
/* coupe : plan (point, normale) limité à un rayon ; les deux lèvres s'écartent et ne se recollent pas tout de suite */
X_(couper) int couper(float X, float Y, float Z, float nx, float ny, float nz, float ray) { int m = 0, c = 0; Co[0] = X; Co[1] = Y; Co[2] = Z; Co[3] = nx; Co[4] = ny; Co[5] = nz; Co[6] = ray; Co[7] = 2.4f;
    for (int l = 0; l < nl; l++) { const int a = La[l], b = Lb[l]; const float da = (x[a] - X) * nx + (y[a] - Y) * ny + (z[a] - Z) * nz, db = (x[b] - X) * nx + (y[b] - Y) * ny + (z[b] - Z) * nz;
        const float mx_ = x[a] - X, my_ = y[a] - Y, mz_ = z[a] - Z; if (da * db < 0 && mx_ * mx_ + my_ * my_ + mz_ * mz_ < ray * ray) { c++; frais[a] = frais[b] = 1; seche[a] = seche[b] = 2.6f; continue; } La[m] = a; Lb[m] = b; LL[m] = LL[l]; m++; } nl = m;
    for (int i = 0; i < n; i++) { const float d = (x[i] - X) * nx + (y[i] - Y) * ny + (z[i] - Z) * nz, a = ab(d); if (a < 2.5f * e) { const float s = (d < 0 ? -1 : 1) * 44 * (1 - a / (2.5f * e)) * e / 0.42f; vx[i] += s * nx; vy[i] += s * ny; vz[i] += s * nz; } } return c; }
X_(secouer) void secouer(float a, float b, float c) { for (int i = 0; i < n; i++) { const float k = mn(1.5f, y[i] / (6 * e)); vx[i] += a * k; vy[i] += b * k; vz[i] += c * k; } }

/* ce que le dessin reçoit : position lissée + rayon d'une goutte, et les liens étirés à dessiner en fils */
X_(montrer) void montrer(void) {
    nf = 0;
    for (int i = 0; i < n; i++) { sortie[4 * i] = x[i]; sortie[4 * i + 1] = y[i]; sortie[4 * i + 2] = z[i]; sortie[4 * i + 3] = deg[i]; }
    for (int l = 0; l < nl && nf < 4096; l++) { const int a = La[l], b = Lb[l]; const int dd = deg[a] < deg[b] ? deg[a] : deg[b]; if (dd > 7) continue; const float dx = x[b] - x[a], dy = y[b] - y[a], dz = z[b] - z[a], r2 = dx * dx + dy * dy + dz * dz; if (r2 > (dd < 6 ? 1.2f : 2.2f) * e * e) { fils[2 * nf] = a; fils[2 * nf + 1] = b; nf++; } }
}
