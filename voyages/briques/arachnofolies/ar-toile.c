/* Arachnofolies : cœur du pas de calcul de la toile, en vecteurs de quatre (WebAssembly SIMD). Appelé par ar-physique.js, qui garde la
   même méthode en JavaScript quand l'appareil ne sait pas faire. Le binaire est rangé en base64 dans TOILE_WASM (ar-physique.js) :
     clang --target=wasm32 -O3 -msimd128 -nostdlib -ffp-contract=off -Wl,--no-entry -Wl,--export-dynamic -Wl,--strip-all \
       -Wl,--initial-memory=1048576 -o /tmp/toile.wasm ar-toile.c && base64 -w0 /tmp/toile.wasm
   Nœud (16 réels simples) : x y z masse inverse · position d'avant · poussée du pas · amortissement.
   Groupe de quatre arêtes sans nœud commun : décalages des nœuds a, des nœuds b (octets), longueurs de repos, souplesses, glu (0 ou −1). */
#include <wasm_simd128.h>
#define X __attribute__((visibility("default")))
#define L wasm_v128_load
#define S wasm_v128_store
#define K wasm_f32x4_splat
#define mul wasm_f32x4_mul
#define add wasm_f32x4_add
#define sub wasm_f32x4_sub

X void predire(char *n, const int *act, int nb) {
  for (int i = 0; i < nb; i++) {
    float *o = (float *)(n + act[i]);
    v128_t p = L(o), v = mul(sub(p, L(o + 4)), L(o + 12)), q = mul(v, v);
    float v2 = wasm_f32x4_extract_lane(q, 0) + wasm_f32x4_extract_lane(q, 1) + wasm_f32x4_extract_lane(q, 2);
    if (v2 > 49.f) v = mul(v, K(7.f / __builtin_sqrtf(v2)));
    S(o + 4, p);
    S(o, add(p, add(v, L(o + 8))));       /* l'amortissement et la poussée valent 0 en quatrième place : la masse reste */
  }
}

X void relacher(char *n, const char *g, int nb, int envers) {
  const v128_t z = K(0.f), un = K(1.f);
  for (int k = 0; k < nb; k++) {
    const char *e = g + 80 * (envers ? nb - 1 - k : k);
    const int *I = (const int *)e;
    float *a0 = (float *)(n + I[0]), *a1 = (float *)(n + I[1]), *a2 = (float *)(n + I[2]), *a3 = (float *)(n + I[3]);
    float *b0 = (float *)(n + I[4]), *b1 = (float *)(n + I[5]), *b2 = (float *)(n + I[6]), *b3 = (float *)(n + I[7]);
#define T(r0, r1, r2, r3, x, y, zz, w) { \
      v128_t l = wasm_i32x4_shuffle(r0, r1, 0, 4, 1, 5), m = wasm_i32x4_shuffle(r2, r3, 0, 4, 1, 5); \
      v128_t h = wasm_i32x4_shuffle(r0, r1, 2, 6, 3, 7), q = wasm_i32x4_shuffle(r2, r3, 2, 6, 3, 7); \
      x = wasm_i64x2_shuffle(l, m, 0, 2); y = wasm_i64x2_shuffle(l, m, 1, 3); zz = wasm_i64x2_shuffle(h, q, 0, 2); w = wasm_i64x2_shuffle(h, q, 1, 3); }
    v128_t ax, ay, az, aw, bx, by, bz, bw;
    { v128_t r0 = L(a0), r1 = L(a1), r2 = L(a2), r3 = L(a3); T(r0, r1, r2, r3, ax, ay, az, aw) }
    { v128_t r0 = L(b0), r1 = L(b1), r2 = L(b2), r3 = L(b3); T(r0, r1, r2, r3, bx, by, bz, bw) }
    v128_t dx = sub(bx, ax), dy = sub(by, ay), dz = sub(bz, az);
    v128_t repos = L(e + 32), souple = L(e + 48), glu = L(e + 64);
    v128_t len = wasm_f32x4_sqrt(wasm_f32x4_pmax(K(1e-8f), add(add(mul(dx, dx), mul(dy, dy)), mul(dz, dz))));
    v128_t C = sub(len, repos), F = un;
    v128_t mou = wasm_f32x4_le(C, z);
    /* fil sec détendu : il ne pousse jamais. Glu : elle enroule le mou et garde une petite tension presque constante */
    v128_t enroule = wasm_v128_and(glu, wasm_f32x4_lt(C, K(-0.001f)));
    /* soie de capture très étirée : elle se raidit */
    v128_t ext = sub(wasm_f32x4_div(C, repos), K(0.35f)), raide = wasm_v128_and(glu, wasm_f32x4_gt(ext, z));
    F = wasm_v128_bitselect(add(un, mul(mul(ext, ext), K(7.5f))), F, raide);
    F = wasm_v128_bitselect(K(0.35f), F, enroule);
    C = wasm_v128_andnot(C, mou);
    C = wasm_v128_bitselect(mul(len, K(0.014f)), C, enroule);
    v128_t c = wasm_f32x4_div(mul(C, F), mul(add(mul(add(aw, bw), F), souple), len));
    v128_t ca = mul(c, aw), cb = mul(c, bw);
    ax = add(ax, mul(dx, ca)); ay = add(ay, mul(dy, ca)); az = add(az, mul(dz, ca));
    bx = sub(bx, mul(dx, cb)); by = sub(by, mul(dy, cb)); bz = sub(bz, mul(dz, cb));
    { v128_t r0, r1, r2, r3; T(ax, ay, az, aw, r0, r1, r2, r3) S(a0, r0); S(a1, r1); S(a2, r2); S(a3, r3); }
    { v128_t r0, r1, r2, r3; T(bx, by, bz, bw, r0, r1, r2, r3) S(b0, r0); S(b1, r1); S(b2, r2); S(b3, r3); }
  }
}
