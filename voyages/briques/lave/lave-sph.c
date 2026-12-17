/* Voyages — briques/lave · le cœur SPH en WebAssembly (SIMD 128 bits)
 *
 * Portage en C de trois fonctions de lave-noyau.js, elles-mêmes reprises de @cesarvenzac/lava 1.0.0
 * (MIT, Copyright (c) 2026 César Venzac, https://github.com/cesarvenzac/lava ; voir LICENCE-lava-MIT.txt) :
 *   - findPairs (sim.js)      → paires ;
 *   - step, sans relabel ni currentsAt, qui restent en JS (sim.js) → pas ;
 *   - fieldOf, sans deepOf (field.js) → champ.
 * Mêmes équations, mêmes paramètres, même ordre des opérations : le pas se calcule en double précision et
 * chaque écriture dans un tableau arrondit en simple précision, exactement comme le JS qui lit et écrit des
 * Float32Array ; le pas en wasm est identique au pas en JS, bit à bit (vérifié : voir NOTES.md, « Le cœur
 * en WebAssembly »). Ce qui le rend plus rapide sans rien changer au résultat : les sommes d'une particule
 * gardées en variables le temps de ses paires, et un tri préalable des paires candidates en SIMD f32x4
 * (quatre distances à la fois, avec une marge), chaque candidat retenu étant jugé ensuite en double.
 * Le champ, qui ne sert qu'à l'image, est fait en SIMD f32x4 (voir `champ`).
 *
 * Construction : voir construire-wasm.sh. Aucune bibliothèque C : clang --target=wasm32, -nostdlib.
 */
#include <wasm_simd128.h>

typedef unsigned char u8;

void *memset(void *d, int c, unsigned long n) { u8 *p = (u8 *)d; while (n--) *p++ = (u8)c; return d; }
void *memcpy(void *d, const void *s, unsigned long n) { u8 *p = (u8 *)d; const u8 *q = (const u8 *)s; while (n--) *p++ = *q++; return d; }

static inline double mn(double a, double b) { return a < b ? a : b; }
static inline double mx(double a, double b) { return a > b ? a : b; }
static inline double sqr(double a) { return __builtin_sqrt(a); }
static inline double flo(double a) { return __builtin_floor(a); }
static inline double cei(double a) { return __builtin_ceil(a); }
/* Math.round : l'entier le plus proche, les moitiés vers le haut. */
static inline double rnd(double a) { double r = cei(a); if (r - 0.5 > a) r -= 1; return r; }
/* Math.hypot à trois termes comme V8 : division par le plus grand, somme de Kahan, racine. */
static double hypot3(double x, double y, double z) {
    double v[3] = { __builtin_fabs(x), __builtin_fabs(y), __builtin_fabs(z) };
    double m = mx(v[0], mx(v[1], v[2]));
    if (m == 0) return 0;
    double c = 0, s = 0;
    for (int i = 0; i < 3; i++) { double k = v[i] / m, a = k * k - c, p = s + a; c = (p - s) - a; s = p; }
    return sqr(s) * m;
}

/* La cuve : pointeurs dans la mémoire du module, remplis par le JS (32 bits chacun). */
typedef struct {
    int n, count, cap, nx, ny, nz, cells, ncoils, steps, floorOn, pad0, pad1;
    float *x, *y, *z, *vx, *vy, *vz, *t, *full;
    int *body; u8 *floored;
    int *start, *order, *cellOf, *fill;
    int *a, *b; float *q;
    float *rho, *near, *tw, *ts, *heat, *wv, *sx, *sy, *sz, *px, *py, *pz, *mx, *my, *mz, *nX, *nY, *nZ, *fX, *fY, *fZ, *cuX, *cuY, *cuZ;
    float *flRho, *flNear, *flUp, *flUp2;
    double *coils;
    /* le champ */
    float *dens, *hot, *best, *bestHot, *warm, *weight, *line;
    u8 *wax, *heatB, *haut, *colonne;
    int *ford, *ftmp;
} Lamp;

/* Les paramètres, tous en double (les drapeaux valent 0 ou 1). */
typedef struct {
    double reach, rest, flat, sp, dt, W, D, slide, tension, share, cool, skinCool, warm, cold, heat, hottest,
        coilHeight, coil, crossover, spread, most, lift, settle, drag, skinDrag, viscosity, stiff, near, bin,
        boule, cx, cy, cz, coeur, coquille, rappel, froid, flow;
} Params;

/* Mesure du temps passé dans chaque partie (construction de mise au point seulement : -DPROFIL). */
#ifdef PROFIL
extern double now(void);
double chrono[16];
#define TOP(k) { double _t = now(); chrono[k] += _t - _t0; _t0 = _t; }
#define T0 double _t0 = now();
#else
#define TOP(k)
#define T0
#endif

#define BINS 64
#define THINNEST 10

static inline double floorAt(const float *table, double bin, double y) {
    double at = mx(0, y) * bin;
    if (at >= BINS) return 0;
    double k = flo(at), f = at - k;
    int K = (int)k;
    return table[K] + ((double)table[K + 1] - table[K]) * f;
}

/* Every pair within reach, each once (findPairs). Renvoie le nombre de paires ; au-delà de `cap`, rien
 * n'est écrit et le JS agrandit la mémoire puis recommence. */
int paires(Lamp *L, double reach) {
    const int n = L->n, nx = L->nx, ny = L->ny, nz = L->nz, cells = nx * ny * nz, cap = L->cap;
    float *x = L->x, *y = L->y, *z = L->z;
    int *start = L->start, *order = L->order, *cellOf = L->cellOf, *fill = L->fill;
    for (int c = 0; c < cells + 2; c++) start[c] = 0;
    for (int i = 0; i < n; i++) {
        int cx = (int)mn(nx - 1, mx(0, flo(x[i] / reach)));
        int cy = (int)mn(ny - 1, mx(0, flo(y[i] / reach)));
        int cz = (int)mn(nz - 1, mx(0, flo(z[i] / reach)));
        int c = cx + nx * (cy + ny * cz);
        cellOf[i] = c;
        start[c + 1]++;
    }
    for (int c = 0; c < cells; c++) start[c + 1] += start[c];
    start[cells + 1] = start[cells];
    for (int c = 0; c < cells; c++) fill[c] = start[c];
    for (int i = 0; i < n; i++) order[fill[cellOf[i]]++] = i;
    float *ox = L->mx, *oy = L->my, *oz = L->mz;
    for (int k = 0; k < n; k++) { int i = order[k]; ox[k] = x[i]; oy[k] = y[i]; oz[k] = z[i]; }
    int *a = L->a, *b = L->b; float *q = L->q;
    int count = 0;
    const double r2 = reach * reach;
    /* tri préalable en simple précision, quatre candidats à la fois, avec une marge (les arrondis de la
     * simple précision ne peuvent écarter une vraie paire) ; chaque candidat retenu est ensuite jugé
     * exactement comme en JS, en double précision */
    const v128_t R2F = wasm_f32x4_splat((float)(r2 * 1.0001));
    int runs[12];
    for (int cz = 0; cz < nz; cz++)
        for (int cy = 0; cy < ny; cy++)
            for (int cx = 0; cx < nx; cx++) {
                const int c = cx + nx * (cy + ny * cz);
                const int from = start[c], to = start[c + 1];
                if (from == to) continue;
                int m = 0;
                const int x0 = cx > 0 ? cx - 1 : 0, x1 = cx < nx - 1 ? cx + 1 : nx - 1;
                if (cx < nx - 1) { runs[m++] = start[c + 1]; runs[m++] = start[c + 2]; }
                if (cy < ny - 1) { int row = nx * (cy + 1 + ny * cz); runs[m++] = start[row + x0]; runs[m++] = start[row + x1 + 1]; }
                if (cz < nz - 1)
                    for (int ky = cy > 0 ? cy - 1 : 0; ky <= (cy < ny - 1 ? cy + 1 : ny - 1); ky++) {
                        int row = nx * (ky + ny * (cz + 1));
                        runs[m++] = start[row + x0];
                        runs[m++] = start[row + x1 + 1];
                    }
                for (int k = from; k < to; k++) {
                    const double xi = ox[k], yi = oy[k], zi = oz[k];
                    const int i = order[k];
                    const v128_t XI = wasm_f32x4_splat(ox[k]), YI = wasm_f32x4_splat(oy[k]), ZI = wasm_f32x4_splat(oz[k]);
                    /* la cellule elle-même (les suivants seulement), puis les cinq suites devant elle */
                    for (int r = -2; r < m; r += 2) {
                        int k2 = r < 0 ? k + 1 : runs[r];
                        const int e = r < 0 ? to : runs[r + 1];
                        for (; k2 < e; k2 += 4) {
                            const v128_t dx = wasm_f32x4_sub(wasm_v128_load(ox + k2), XI);
                            const v128_t dy = wasm_f32x4_sub(wasm_v128_load(oy + k2), YI);
                            const v128_t dz = wasm_f32x4_sub(wasm_v128_load(oz + k2), ZI);
                            const v128_t d2 = wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(dx, dx), wasm_f32x4_mul(dy, dy)), wasm_f32x4_mul(dz, dz));
                            int bits = wasm_i32x4_bitmask(wasm_f32x4_lt(d2, R2F));
                            if (e - k2 < 4) bits &= (1 << (e - k2)) - 1; /* au-delà de la suite : rien */
                            while (bits) {
                                const int l = __builtin_ctz(bits), kk = k2 + l;
                                bits &= bits - 1;
                                const double ddx = ox[kk] - xi, ddy = oy[kk] - yi, ddz = oz[kk] - zi;
                                const double dd = ddx * ddx + ddy * ddy + ddz * ddz;
                                if (dd >= r2) continue;
                                if (count < cap) { a[count] = i; b[count] = order[kk]; q[count] = (float)(1 - sqr(dd) / reach); }
                                count++;
                            }
                        }
                    }
                }
            }
    L->count = count;
    return count;
}

/* Moves the lamp on a step (step), après paires, relabel et currentsAt faits ailleurs. */
void pas(Lamp *L, const Params *p) {
    const int n = L->n, count = L->count;
    float *x = L->x, *y = L->y, *z = L->z, *vx = L->vx, *vy = L->vy, *vz = L->vz, *t = L->t, *full = L->full;
    const int *body = L->body; const u8 *floored = L->floored;
    const int *a = L->a, *b = L->b; float *q = L->q;
    float *rho = L->rho, *near = L->near, *tw = L->tw, *ts = L->ts, *heat = L->heat, *wv = L->wv;
    float *sx = L->sx, *sy = L->sy, *sz = L->sz, *px = L->px, *py = L->py, *pz = L->pz, *mX = L->mx, *mY = L->my, *mZ = L->mz;
    float *nX = L->nX, *nY = L->nY, *nZ = L->nZ, *fX = L->fX, *fY = L->fY, *fZ = L->fZ;
    const float *cuX = L->cuX, *cuY = L->cuY, *cuZ = L->cuZ;
    const double dt = p->dt, W = p->W, D = p->D, sp = p->sp, reach = p->reach, rest = p->rest;
    const int floorOn = L->floorOn; const double bin = p->bin;
    T0
    for (int i = 0; i < n; i++) {
        rho[i] = 0; tw[i] = 1; ts[i] = t[i]; heat[i] = 0; wv[i] = 0; sx[i] = 0; sy[i] = 0; sz[i] = 0;
    }
    /* Les paires d'un même `a` se suivent (findPairs les écrit particule par particule) : ses sommes restent
     * dans des variables le temps de sa suite, arrondies en simple à chaque ajout comme dans le tableau. */
    for (int k = 0; k < count;) {
        const int i = a[k], bi = body[i];
        const double ti = t[i], vxi = vx[i], vyi = vy[i], vzi = vz[i];
        float rhoi = rho[i], twi = tw[i], tsi = ts[i], heati = heat[i], wvi = wv[i], sxi = sx[i], syi = sy[i], szi = sz[i];
        for (; k < count && a[k] == i; k++) {
            const int j = b[k];
            const double w = q[k], w2 = w * w;
            rhoi = (float)(rhoi + w2);
            rho[j] = (float)(rho[j] + w2);
            twi = (float)(twi + w2);
            tw[j] = (float)(tw[j] + w2);
            tsi = (float)(tsi + w2 * t[j]);
            ts[j] = (float)(ts[j] + w2 * ti);
            const double dT = w * ((double)t[j] - ti);
            heati = (float)(heati + dT);
            heat[j] = (float)(heat[j] - dT);
            wvi = (float)(wvi + w);
            wv[j] = (float)(wv[j] + w);
            const double v = bi != body[j] ? w * p->slide : w;
            const double ux = v * ((double)vx[j] - vxi), uy = v * ((double)vy[j] - vyi), uz = v * ((double)vz[j] - vzi);
            sxi = (float)(sxi + ux); syi = (float)(syi + uy); szi = (float)(szi + uz);
            sx[j] = (float)(sx[j] - ux); sy[j] = (float)(sy[j] - uy); sz[j] = (float)(sz[j] - uz);
        }
        rho[i] = rhoi; tw[i] = twi; ts[i] = tsi; heat[i] = heati; wv[i] = wvi; sx[i] = sxi; sy[i] = syi; sz[i] = szi;
    }
    if (floorOn)
        for (int i = 0; i < n; i++) {
            if (y[i] * bin < BINS) rho[i] = (float)(rho[i] + floorAt(L->flRho, bin, y[i]));
            if (x[i] * bin < BINS) rho[i] = (float)(rho[i] + floorAt(L->flRho, bin, x[i]));
            if ((W - x[i]) * bin < BINS) rho[i] = (float)(rho[i] + floorAt(L->flRho, bin, W - x[i]));
        }
    TOP(0)
    const int tense = p->tension > 0;
    if (tense) {
        for (int i = 0; i < n; i++) { nX[i] = 0; nY[i] = 0; nZ[i] = 0; fX[i] = 0; fY[i] = 0; fZ[i] = 0; }
        for (int k = 0; k < count;) {
            const int i = a[k], bi = body[i];
            const double xi = x[i], yi = y[i], zi = z[i];
            float nxi = nX[i], nyi = nY[i], nzi = nZ[i];
            for (; k < count && a[k] == i; k++) {
                const int j = b[k];
                if (bi != body[j]) continue;
                const double w = q[k];
                const double d = (1 - w) * reach;
                if (d < 1e-9) continue;
                const double ux = (xi - x[j]) / d, uy = (yi - y[j]) / d, uz = (zi - z[j]) / d;
                nxi = (float)(nxi - w * ux); nyi = (float)(nyi - w * uy); nzi = (float)(nzi - w * uz);
                nX[j] = (float)(nX[j] + w * ux); nY[j] = (float)(nY[j] + w * uy); nZ[j] = (float)(nZ[j] + w * uz);
            }
            nX[i] = nxi; nY[i] = nyi; nZ[i] = nzi;
        }
        if (floorOn)
            for (int i = 0; i < n; i++) {
                if (y[i] * bin < BINS) nY[i] = (float)(nY[i] - floorAt(L->flUp, bin, y[i]));
                if (x[i] * bin < BINS) nX[i] = (float)(nX[i] - floorAt(L->flUp, bin, x[i]));
                if ((W - x[i]) * bin < BINS) nX[i] = (float)(nX[i] + floorAt(L->flUp, bin, W - x[i]));
            }
        const double f = 1 / p->flat;
        for (int i = 0; i < n; i++) { nX[i] = (float)(nX[i] * f); nY[i] = (float)(nY[i] * f); nZ[i] = (float)(nZ[i] * f); }
        const double g = p->tension;
        for (int k = 0; k < count;) {
            const int i = a[k], bi = body[i];
            const double xi = x[i], yi = y[i], zi = z[i], rhoi = rho[i], nxi = nX[i], nyi = nY[i], nzi = nZ[i];
            float fxi = fX[i], fyi = fY[i], fzi = fZ[i];
            for (; k < count && a[k] == i; k++) {
                const int j = b[k];
                if (bi != body[j]) continue;
                const double w = q[k];
                const double r = 1 - w, d = r * reach;
                if (d < 1e-9) continue;
                const double K = mn(THINNEST, (2 * rest) / (rhoi + rho[j] + 1e-9));
                const double r3 = r * r * r, o3 = w * w * w;
                const double c = r > 0.5 ? 64 * o3 * r3 : 128 * o3 * r3 - 1;
                const double ux = (xi - x[j]) / d, uy = (yi - y[j]) / d, uz = (zi - z[j]) / d;
                const double gk = -g * K;
                const double ex = gk * (c * ux + (nxi - nX[j]));
                const double ey = gk * (c * uy + (nyi - nY[j]));
                const double ez = gk * (c * uz + (nzi - nZ[j]));
                fxi = (float)(fxi + ex); fyi = (float)(fyi + ey); fzi = (float)(fzi + ez);
                fX[j] = (float)(fX[j] - ex); fY[j] = (float)(fY[j] - ey); fZ[j] = (float)(fZ[j] - ez);
            }
            fX[i] = fxi; fY[i] = fyi; fZ[i] = fzi;
        }
    }
    TOP(1)
    /* Heat, lift, viscosity, drag; then where each would go. */
    const double cz = D / 2, reachOf = p->coil * p->coil;
    const int flow = p->flow > 0, boule = p->boule > 0;
    const double C0 = p->cx, C1 = p->cy, C2 = p->cz, coeur2 = boule ? p->coeur * p->coeur : 0;
    for (int i = 0; i < n; i++) {
        full[i] = (float)mn(1, rho[i] / rest);
        const double skin = 1 - (double)full[i];
        double liquid;
        if (boule) liquid = p->warm + (p->cold - p->warm) * mn(1, hypot3(x[i] - C0, y[i] - C1, z[i] - C2) / p->froid);
        else liquid = p->warm + (p->cold - p->warm) * mn(1, mx(0, y[i]));
        double rate = (p->share * heat[i]) / (1 + (double)wv[i]) + (p->cool + p->skinCool * skin * skin) * (liquid - t[i]);
        if (boule) {
            const double ax = x[i] - C0, ay = y[i] - C1, az = z[i] - C2;
            const double d2 = ax * ax + ay * ay + az * az, r2 = d2 / coeur2;
            if (r2 < 1 && t[i] < p->hottest) rate += p->heat * (1 - r2);
            if (d2 > p->coquille * p->coquille) rate += 0.25 * (p->cold - t[i]) * mn(1, (sqr(d2) - p->coquille) / 0.08);
        } else if (y[i] < p->coilHeight && t[i] < p->hottest) {
            const double dz = z[i] - cz;
            for (int c = 0; c < L->ncoils; c++) {
                const double dx = x[i] - L->coils[c];
                const double r2 = (dx * dx + dz * dz) / reachOf;
                if (r2 < 1) rate += p->heat * (1 - r2);
            }
        }
        t[i] = (float)(t[i] + rate * dt);
        const double warmth = ((double)ts[i] / tw[i] - p->crossover) / p->spread;
        const double lift = mx(-p->most, mn(p->most, warmth));
        if (boule) {
            const double dx = x[i] - C0, dy = y[i] - C1, dz = z[i] - C2, r = sqr(dx * dx + dy * dy + dz * dz) + 1e-9;
            const double g = ((p->lift * lift * mn(1, r / 0.05) - p->rappel * r - 2 * mx(0, r - p->coquille)) * dt) / r;
            vx[i] = (float)(vx[i] + g * dx); vy[i] = (float)(vy[i] + g * dy); vz[i] = (float)(vz[i] + g * dz);
        } else
            vy[i] = (float)(vy[i] + p->lift * (lift < 0 && floored[i] ? p->settle : 1) * lift * dt);
        if (tense) {
            vx[i] = (float)(vx[i] + fX[i] * dt); vy[i] = (float)(vy[i] + fY[i] * dt); vz[i] = (float)(vz[i] + fZ[i] * dt);
        }
        if (wv[i] > 0) {
            const double v = p->viscosity / wv[i];
            vx[i] = (float)(vx[i] + v * sx[i]); vy[i] = (float)(vy[i] + v * sy[i]); vz[i] = (float)(vz[i] + v * sz[i]);
        }
        const double fx = flow ? cuX[i] : 0, fy = flow ? cuY[i] : 0, fz = flow ? cuZ[i] : 0;
        const double drag = 1 / (1 + (p->drag + p->skinDrag * skin) * dt);
        vx[i] = (float)(fx + (vx[i] - fx) * drag);
        vy[i] = (float)(fy + (vy[i] - fy) * drag);
        vz[i] = (float)(fz + (vz[i] - fz) * drag);
        px[i] = x[i]; py[i] = y[i]; pz[i] = z[i];
        x[i] = (float)(x[i] + vx[i] * dt);
        y[i] = (float)(y[i] + vy[i] * dt);
        z[i] = (float)(z[i] + vz[i] * dt);
    }
    TOP(2)
    /* Double density relaxation. */
    for (int i = 0; i < n; i++) { rho[i] = 0; near[i] = 0; mX[i] = 0; mY[i] = 0; mZ[i] = 0; }
    for (int k = 0; k < count;) {
        const int i = a[k];
        const double xi = x[i], yi = y[i], zi = z[i];
        float rhoi = rho[i], neari = near[i];
        for (; k < count && a[k] == i; k++) {
            const int j = b[k];
            const double dx = x[j] - xi, dy = y[j] - yi, dz = z[j] - zi;
            const double d = sqr(dx * dx + dy * dy + dz * dz);
            const double w = d < reach ? 1 - d / reach : 0;
            q[k] = (float)w;
            const double w2 = w * w;
            rhoi = (float)(rhoi + w2);
            rho[j] = (float)(rho[j] + w2);
            neari = (float)(neari + w2 * w);
            near[j] = (float)(near[j] + w2 * w);
        }
        rho[i] = rhoi; near[i] = neari;
    }
    if (floorOn)
        for (int i = 0; i < n; i++) {
            const double hs[3] = { y[i], x[i], W - x[i] };
            for (int h = 0; h < 3; h++) {
                if (hs[h] * bin >= BINS) continue;
                rho[i] = (float)(rho[i] + floorAt(L->flRho, bin, hs[h]));
                near[i] = (float)(near[i] + floorAt(L->flNear, bin, hs[h]));
            }
        }
    for (int i = 0; i < n; i++) {
        rho[i] = (float)((p->stiff * (rho[i] - rest)) / rest);
        near[i] = (float)((p->stiff * p->near * near[i]) / rest);
    }
    if (floorOn)
        for (int i = 0; i < n; i++) {
            const double hs[3] = { y[i], x[i], W - x[i] };
            double pu[3];
            for (int h = 0; h < 3; h++)
                pu[h] = hs[h] * bin >= BINS ? 0 : 0.5 * sp * (mx(0, rho[i]) * floorAt(L->flUp, bin, hs[h]) + 2 * near[i] * floorAt(L->flUp2, bin, hs[h]));
            mY[i] = (float)(mY[i] + pu[0]);
            mX[i] = (float)(mX[i] + (pu[1] - pu[2]));
        }
    for (int k = 0; k < count;) {
        const int i = a[k], bi = body[i];
        const double xi = x[i], yi = y[i], zi = z[i], rhoi = rho[i], neari = near[i];
        float mxi = mX[i], myi = mY[i], mzi = mZ[i];
        for (; k < count && a[k] == i; k++) {
            const double w = q[k];
            if (w <= 0) continue;
            const int j = b[k];
            const double dx = x[j] - xi, dy = y[j] - yi, dz = z[j] - zi;
            const double d = sqr(dx * dx + dy * dy + dz * dz);
            if (d < 1e-9) continue;
            const double P = bi != body[j] ? mx(0, rhoi + rho[j]) : rhoi + rho[j];
            const double Dd = (0.5 * sp * (P * w + (neari + near[j]) * w * w)) / d;
            mX[j] = (float)(mX[j] + Dd * dx); mY[j] = (float)(mY[j] + Dd * dy); mZ[j] = (float)(mZ[j] + Dd * dz);
            mxi = (float)(mxi - Dd * dx); myi = (float)(myi - Dd * dy); mzi = (float)(mzi - Dd * dz);
        }
        mX[i] = mxi; mY[i] = myi; mZ[i] = mzi;
    }
    TOP(3)
    const double pad = 0.5 * sp;
    for (int i = 0; i < n; i++) {
        const double xi = mn(W - pad, mx(pad, (double)x[i] + mX[i]));
        const double yi = mn(1 - pad, mx(pad, (double)y[i] + mY[i]));
        const double zi = mn(D - pad, mx(pad, (double)z[i] + mZ[i]));
        x[i] = (float)xi; y[i] = (float)yi; z[i] = (float)zi;
        vx[i] = (float)((xi - px[i]) / dt); vy[i] = (float)((yi - py[i]) / dt); vz[i] = (float)((zi - pz[i]) / dt);
    }
}

/* Le champ (fieldOf) : boules de chaque goutte à part, la plus épaisse gardée ; puis octets, flou de la
 * chaleur et colonne. `gx, gy, gz` : la grille ; `deep` : deepOf ; `perleMin` : 0 ou la plus petite goutte
 * montrée ; `warmL, coldL` : le liquide, pour les cellules vides.
 * Le champ ne sert qu'à l'image (rien n'en revient dans la simulation) : les boules y sont posées en simple
 * précision, quatre cellules à la fois, et chaque goutte note la boîte qu'elle occupe plutôt que chaque
 * cellule touchée ; octets, flou et chaleur se font aussi en simple précision,
 * quatre cellules à la fois (le flou en somme directe des cinq voisines plutôt qu'en somme glissante) ; dans une goutte, les boules sont posées dans l'ordre des
 * cellules (le JS : dans l'ordre des particules), ce qui ne change que l'ordre des additions. */
static void radix(const int *key, int *ord, int *tmp, int n) {
    /* tri stable de ord selon key (entiers >= 0), par passes de 8 bits (celles dont tous les chiffres
     * sont nuls sautées) */
    int cnt[257];
    for (int shift = 0; shift < 32; shift += 8) {
        for (int c = 0; c < 257; c++) cnt[c] = 0;
        int any = 0;
        for (int i = 0; i < n; i++) { unsigned v = ((unsigned)key[ord[i]] >> shift) & 0xff; cnt[v + 1]++; any |= v; }
        if (!any) continue;
        for (int c = 0; c < 256; c++) cnt[c + 1] += cnt[c];
        for (int i = 0; i < n; i++) { unsigned v = ((unsigned)key[ord[i]] >> shift) & 0xff; tmp[cnt[v]++] = ord[i]; }
        for (int i = 0; i < n; i++) ord[i] = tmp[i];
    }
}

/* Une rangée de `count` lignes contiguës de `w` cellules : out[p] = (in[p-2] + … + in[p+2]) / 5, les termes hors
 * de la rangée comptés nuls, comme le flou en boîte du JS (somme glissante divisée par 2r + 1). Quatre
 * cellules à la fois le long des lignes. */
static void box5(float *out, const float *in, int count, int stride, int w) {
    const v128_t k5 = wasm_f32x4_splat(0.2f);
    for (int p = 0; p < count; p++) {
        const int d0 = p >= 2 ? -2 : -p, d1 = p + 2 < count ? 2 : count - 1 - p;
        float *o = out + p * stride;
        int c = 0;
        for (; c + 4 <= w; c += 4) {
            v128_t s = wasm_v128_load(in + (p + d0) * stride + c);
            for (int d = d0 + 1; d <= d1; d++) s = wasm_f32x4_add(s, wasm_v128_load(in + (p + d) * stride + c));
            wasm_v128_store(o + c, wasm_f32x4_mul(s, k5));
        }
        for (; c < w; c++) {
            float s = 0;
            for (int d = d0; d <= d1; d++) s += in[(p + d) * stride + c];
            o[c] = s * 0.2f;
        }
    }
}
/* Le flou de deux cellules de rayon le long de x, puis y, puis z ; de `f` vers `tmp` et retour : le résultat
 * est dans `tmp`, `f` est abîmé. */
static void blur(float *f, float *tmp, int gx, int gy, int gz) {
    const v128_t k5 = wasm_f32x4_splat(0.2f);
    const int rows = gy * gz;
    for (int r = 0; r < rows; r++) {
        const float *in = f + r * gx;
        float *o = tmp + r * gx;
        int c = 0;
        for (; c < gx && c < 2; c++) { float s = 0; for (int d = -c; d <= 2 && c + d < gx; d++) s += in[c + d]; o[c] = s * 0.2f; }
        for (; c + 4 <= gx - 2; c += 4) {
            v128_t s = wasm_f32x4_add(wasm_f32x4_add(wasm_v128_load(in + c - 2), wasm_v128_load(in + c - 1)),
                                      wasm_f32x4_add(wasm_v128_load(in + c), wasm_f32x4_add(wasm_v128_load(in + c + 1), wasm_v128_load(in + c + 2))));
            wasm_v128_store(o + c, wasm_f32x4_mul(s, k5));
        }
        for (; c < gx; c++) { float s = 0; for (int d = -2; d <= 2; d++) if (c + d >= 0 && c + d < gx) s += in[c + d]; o[c] = s * 0.2f; }
    }
    for (int k = 0; k < gz; k++) box5(f + k * gx * gy, tmp + k * gx * gy, gy, gx, gx);
    box5(tmp, f, gz, gx * gy, gx * gy);
}

void champ(Lamp *L, int gx, int gy, int gz, double W, double D, double radius, double deep, int perleMin, double warmL, double coldL) {
    const int n = L->n, size = gx * gy * gz;
    const double c0 = W / gx, c1 = 1.0 / gy, c2 = D / gz;
    const double rx = radius / c0, ry = radius / c1, rz = radius / c2;
    const float irx = (float)(1 / rx), iry = (float)(1 / ry), irz = (float)(1 / rz);
    float *dens = L->dens, *hot = L->hot, *best = L->best, *bestHot = L->bestHot, *warm = L->warm, *weight = L->weight;
    u8 *wax = L->wax, *heatB = L->heatB;
    int *order = L->ford;
    const float *x = L->x, *y = L->y, *z = L->z, *t = L->t;
    const int *body = L->body;
    T0
    for (int c = 0; c < size; c++) { best[c] = 0; bestHot[c] = 0; }
    /* les particules par goutte, comme le JS ; dans chaque goutte, par cellule de la recherche des paires
     * (celle du dernier pas), pour que les boules qui se suivent touchent les mêmes rangées de la grille */
    for (int i = 0; i < n; i++) order[i] = i;
    radix(L->cellOf, order, L->ftmp, n);
    radix(body, order, L->ftmp, n);
    TOP(5)
    const v128_t lane = wasm_f32x4_make(0, 1, 2, 3), zero = wasm_f32x4_splat(0), one = wasm_f32x4_splat(1);
    const v128_t IRX = wasm_f32x4_splat(irx);
    for (int o0 = 0; o0 < n;) {
        int o1 = o0 + 1;
        while (o1 < n && body[order[o1]] == body[order[o0]]) o1++;
        /* la boîte de la goutte : rangées et cellules qu'elle a pu toucher */
        int bi0 = gx, bi1 = -1, bj0 = gy, bj1 = -1, bk0 = gz, bk1 = -1;
        if (!(perleMin && o1 - o0 < perleMin))
            for (int o = o0; o < o1; o++) {
                const int i = order[o];
                const double X = x[i] / c0 - 0.5, Y = y[i] / c1 - 0.5, Z = z[i] / c2 - 0.5;
                const int k0 = (int)mx(0, cei(Z - rz)), k1 = (int)mn(gz - 1, flo(Z + rz));
                const int j0 = (int)mx(0, cei(Y - ry)), j1 = (int)mn(gy - 1, flo(Y + ry));
                const int i0 = (int)mx(0, cei(X - rx)), i1 = (int)mn(gx - 1, flo(X + rx));
                if (i0 > i1 || j0 > j1 || k0 > k1) continue;
                if (i0 < bi0) bi0 = i0; if (i1 > bi1) bi1 = i1;
                if (j0 < bj0) bj0 = j0; if (j1 > bj1) bj1 = j1;
                if (k0 < bk0) bk0 = k0; if (k1 > bk1) bk1 = k1;
                const float Xf = (float)X, Yf = (float)Y, Zf = (float)Z;
                const v128_t XV = wasm_f32x4_splat(Xf), TI = wasm_f32x4_splat(t[i]);
                const v128_t LO = wasm_f32x4_splat((float)i0), HI = wasm_f32x4_splat((float)i1);
                for (int k = k0; k <= k1; k++) {
                    const float dz = (k - Zf) * irz;
                    for (int j = j0; j <= j1; j++) {
                        const float dy = (j - Yf) * iry;
                        const float base = dy * dy + dz * dz;
                        if (base >= 1) continue;
                        const int at = gx * (j + gy * k);
                        const v128_t B = wasm_f32x4_splat(base);
                        /* par blocs de quatre cellules alignés sur 16 octets : deux boules voisines écrivent et relisent
                         * les mêmes blocs, jamais des blocs qui se chevauchent (le processeur ferait attendre la
                         * lecture) ; hors de la boule ou de [i0, i1], les voies ajoutent 0 */
                        for (int ii = i0 - ((at + i0) & 3); ii <= i1; ii += 4) {
                            const v128_t I = wasm_f32x4_add(wasm_f32x4_splat((float)ii), lane);
                            const v128_t dx = wasm_f32x4_mul(wasm_f32x4_sub(I, XV), IRX);
                            v128_t f = wasm_f32x4_pmax(zero, wasm_f32x4_sub(one, wasm_f32x4_add(wasm_f32x4_mul(dx, dx), B)));
                            f = wasm_v128_and(f, wasm_v128_and(wasm_f32x4_ge(I, LO), wasm_f32x4_le(I, HI)));
                            f = wasm_f32x4_mul(wasm_f32x4_mul(f, f), f);
                            float *dp = dens + at + ii, *hp = hot + at + ii;
                            wasm_v128_store(dp, wasm_f32x4_add(wasm_v128_load(dp), f));
                            wasm_v128_store(hp, wasm_f32x4_add(wasm_v128_load(hp), wasm_f32x4_mul(f, TI)));
                        }
                    }
                }
            }
        /* flush : la goutte gardée là où elle est la plus épaisse ; ailleurs dans sa boîte, dens = 0 ne change rien */
        for (int k = bk0; k <= bk1; k++)
            for (int j = bj0; j <= bj1; j++) {
                const int at = gx * (j + gy * k);
                int c = bi0;
                for (; c + 3 <= bi1; c += 4) {
                    float *dp = dens + at + c, *hp = hot + at + c, *bp = best + at + c, *bh = bestHot + at + c;
                    const v128_t d = wasm_v128_load(dp), b = wasm_v128_load(bp);
                    const v128_t m = wasm_f32x4_gt(d, b);
                    wasm_v128_store(bp, wasm_v128_bitselect(d, b, m));
                    wasm_v128_store(bh, wasm_v128_bitselect(wasm_f32x4_div(wasm_v128_load(hp), d), wasm_v128_load(bh), m));
                    wasm_v128_store(dp, zero);
                    wasm_v128_store(hp, zero);
                }
                for (; c <= bi1; c++) {
                    const int a2 = at + c;
                    if (dens[a2] > best[a2]) { best[a2] = dens[a2]; bestHot[a2] = hot[a2] / dens[a2]; }
                    dens[a2] = 0; hot[a2] = 0;
                }
            }
        o0 = o1;
    }
    TOP(6)
    /* octets de cire, et chaleur pondérée à flouter (f32, quatre cellules à la fois) */
    const v128_t inv = wasm_f32x4_splat((float)(1 / (0.75 * deep))), k255 = wasm_f32x4_splat(255), half = wasm_f32x4_splat(0.5f);
    const v128_t tiny = wasm_f32x4_splat(1e-4f), tiny6 = wasm_f32x4_splat(1e-6f);
    int c = 0;
    for (; c + 4 <= size; c += 4) {
        const v128_t bv = wasm_v128_load(best + c);
        const v128_t share = wasm_f32x4_pmin(one, wasm_f32x4_mul(bv, inv));
        const v128_t w8 = wasm_i32x4_trunc_sat_f32x4(wasm_f32x4_add(wasm_f32x4_mul(share, k255), half));
        const v128_t has = wasm_f32x4_gt(bv, tiny);
        wasm_v128_store(warm + c, wasm_v128_and(wasm_f32x4_mul(wasm_v128_load(bestHot + c), share), has));
        wasm_v128_store(weight + c, wasm_v128_and(share, has));
        const v128_t b16 = wasm_u16x8_narrow_i32x4(w8, w8);
        wasm_v128_store32_lane(wax + c, wasm_u8x16_narrow_i16x8(b16, b16), 0);
    }
    for (; c < size; c++) {
        const float share = best[c] * wasm_f32x4_extract_lane(inv, 0) < 1 ? best[c] * wasm_f32x4_extract_lane(inv, 0) : 1;
        wax[c] = (u8)(int)(share * 255 + 0.5f);
        warm[c] = best[c] > 1e-4f ? bestHot[c] * share : 0;
        weight[c] = best[c] > 1e-4f ? share : 0;
    }
    TOP(7)
    float *tmp = L->line;
    blur(warm, tmp, gx, gy, gz);   /* chaleur floutée dans tmp */
    blur(weight, warm, gx, gy, gz); /* poids flouté dans warm */
    TOP(8)
    const v128_t k20 = wasm_f32x4_splat(20), k51 = wasm_f32x4_splat(255.0f / 50);
    for (int k = 0, cc = 0; k < gz; k++)
        for (int j = 0; j < gy; j++) {
            const float liquid = (float)(warmL + (coldL - warmL) * mn(1, mx(0, (j + 0.5) / gy)));
            const v128_t LQ = wasm_f32x4_splat(liquid);
            int i = 0;
            for (; i + 4 <= gx; i += 4, cc += 4) {
                const v128_t wt = wasm_v128_load(warm + cc);
                const v128_t ok = wasm_v128_and(wasm_f32x4_gt(wasm_v128_load(best + cc), tiny), wasm_f32x4_gt(wt, tiny6));
                const v128_t T = wasm_v128_bitselect(wasm_f32x4_div(wasm_v128_load(tmp + cc), wt), LQ, ok);
                const v128_t h = wasm_i32x4_trunc_sat_f32x4(wasm_f32x4_add(wasm_f32x4_mul(wasm_f32x4_sub(T, k20), k51), half));
                const v128_t h16 = wasm_i16x8_narrow_i32x4(h, h);
                wasm_v128_store32_lane(heatB + cc, wasm_u8x16_narrow_i16x8(h16, h16), 0);
            }
            for (; i < gx; i++, cc++) {
                const float T = best[cc] > 1e-4f && warm[cc] > 1e-6f ? tmp[cc] / warm[cc] : liquid;
                const float h = (T - 20) * (255.0f / 50) + 0.5f;
                heatB[cc] = (u8)(h < 0 ? 0 : h > 255 ? 255 : (int)h);
            }
        }
    const int plan = gx * gy;
    u8 *haut = L->haut, *colonne = L->colonne;
    for (int cc = 0; cc < plan; cc++) haut[cc] = 0;
    for (int k = 0; k < gz; k++) {
        const u8 *wk = wax + k * plan;
        int cc = 0;
        for (; cc + 16 <= plan; cc += 16) wasm_v128_store(haut + cc, wasm_u8x16_max(wasm_v128_load(haut + cc), wasm_v128_load(wk + cc)));
        for (; cc < plan; cc++) if (wk[cc] > haut[cc]) haut[cc] = wk[cc];
    }
    for (int j = 0; j < gy; j++)
        for (int i = 0; i < gx; i++) {
            int m = 0;
            for (int v = j > 0 ? j - 1 : 0; v <= (j < gy - 1 ? j + 1 : gy - 1); v++)
                for (int u = i > 0 ? i - 1 : 0; u <= (i < gx - 1 ? i + 1 : gx - 1); u++)
                    if (haut[u + gx * v] > m) m = haut[u + gx * v];
            colonne[i + gx * j] = (u8)m;
        }
    TOP(9)
}

/* Pour vérifier depuis le JS que les deux côtés décrivent les mêmes structures. */
int tailles(void) { return (int)(sizeof(Lamp) * 1000 + sizeof(Params)); }
