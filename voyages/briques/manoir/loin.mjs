// Cartes de chaque vue, tirées de la vraie géométrie (decor.glb) : ce que l'appareil calculait à chaque ouverture, fait une fois pour toutes.
// Usage : node loin.mjs <dossier de la scène> [--refaire]     (appelé aussi par construire.mjs pour ce qui manque)
//   <vue>-loin.webp   2048 × 1147, sans perte : q = 4095·√(1 / (2·distance)), R = q >> 4, V = (q & 15) × 16 ; le plus proche des 3 × 3 voisins (distance depuis l'endroit du rendu, 0,5 m au moins)
//   <vue>-devant.webp 4096 × 2294 : R = part du point cachée par le décor qui passe DEVANT le sablier au repos ; V = la même, devant tout le passage du retournement.
//                     Faite ici seulement si elle manque : celle de Cycles (mêmes définitions) est meilleure et n'est jamais écrasée.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MR = createRequire(import.meta.url)('./mr-base.js'), { V3, RAD } = MR, LARGE = 150 * RAD, HAUT = 84 * RAD;
/* enveloppes, repère de l'appareil, axe du sablier à l'origine : le cylindre du sablier au repos, et le disque épais que balaie son retournement (col à 6,8 m, plan du mouvement perpendiculaire à l'azimut 60°) */
export const ENVELOPPE = { rayon: 3.7, haut: 13.7, col: 6.8, passage: 7.1, demi: 3.45, axe: [Math.sin(60 * RAD), 0, -Math.cos(60 * RAD)] };

const webp = (sortie, l, h, px, perte) => { const r = spawnSync('python3', ['-I', '-c', 'import sys;from PIL import Image;l,h,s,q=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3],int(sys.argv[4]);im=Image.frombytes("RGB",(l,h),sys.stdin.buffer.read());im.save(s,"WEBP",**({"lossless":True,"quality":90,"method":4} if q==0 else {"quality":q,"method":4}))', String(l), String(h), sortie, String(perte)], { input: px, maxBuffer: 1 << 20 }); if (r.status !== 0) throw new Error('webp : ' + r.stderr); };

/* une face de 90° : inverse de la profondeur, le plus proche gagne */
const face = (G, pos, [d, h, f], n) => {
  const Z = new Float32Array(n * n), { pos: P, ind: I } = G, N = P.length / 3, X = new Float32Array(N), Y = new Float32Array(N), W = new Float32Array(N), pres = .04;
  for (let i = 0; i < N; i++) { const a = P[3 * i] - pos[0], b = P[3 * i + 1] - pos[1], c = P[3 * i + 2] - pos[2]; X[i] = a * d[0] + b * d[1] + c * d[2]; Y[i] = a * h[0] + b * h[1] + c * h[2]; W[i] = a * f[0] + b * f[1] + c * f[2]; }
  const tri = (ax, ay, aw, bx, by, bw, cx, cy, cw) => {
    const k = n / 2, x0 = (ax / aw + 1) * k, y0 = (ay / aw + 1) * k, x1 = (bx / bw + 1) * k, y1 = (by / bw + 1) * k, x2 = (cx / cw + 1) * k, y2 = (cy / cw + 1) * k, S = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(S) < 1e-9) return;
    const a = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - .5)), b = Math.min(n - 1, Math.floor(Math.max(x0, x1, x2) - .5)), c = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - .5)), e = Math.min(n - 1, Math.floor(Math.max(y0, y1, y2) - .5)), i0 = 1 / aw, i1 = 1 / bw, i2 = 1 / cw;
    const ux = (y2 - y0) / S, uy = -(x2 - x0) / S, vx = -(y1 - y0) / S, vy = (x1 - x0) / S;
    for (let j = c; j <= e; j++) { const q = j + .5 - y0; for (let i = a; i <= b; i++) { const p = i + .5 - x0, u = p * ux + q * uy, v = p * vx + q * vy; if (u < 0 || v < 0 || u + v > 1) continue; const z = i0 + (i1 - i0) * u + (i2 - i0) * v, o = j * n + i; if (z > Z[o]) Z[o] = z; } }
  };
  for (let t = 0; t < I.length; t += 3) {
    const s = [I[t], I[t + 1], I[t + 2]], dedans = s.filter((i) => W[i] > pres).length; if (!dedans) continue; const [a, b, c] = s;
    if ((X[a] > W[a] && X[b] > W[b] && X[c] > W[c]) || (X[a] < -W[a] && X[b] < -W[b] && X[c] < -W[c]) || (Y[a] > W[a] && Y[b] > W[b] && Y[c] > W[c]) || (Y[a] < -W[a] && Y[b] < -W[b] && Y[c] < -W[c])) continue;
    if (dedans === 3) { tri(X[a], Y[a], W[a], X[b], Y[b], W[b], X[c], Y[c], W[c]); continue; }
    const q = []; for (let k = 0; k < 3; k++) { const i = s[k], j = s[(k + 1) % 3]; if (W[i] > pres) q.push([X[i], Y[i], W[i]]); if ((W[i] > pres) !== (W[j] > pres)) { const u = (pres * 1.0001 - W[i]) / (W[j] - W[i]); q.push([X[i] + (X[j] - X[i]) * u, Y[i] + (Y[j] - Y[i]) * u, pres * 1.0001]); } } for (let k = 1; k < q.length - 1; k++) tri(...q[0], ...q[k], ...q[k + 1]);
  }
  return Z;
};
/* lecteur : inverse de la distance dans la direction (x à droite, y en haut, z devant) du repère incliné de la vue */
const lecteur = (G, v, n) => {
  const B = MR.base(v.az * RAD, v.el * RAD), m = (x) => x.map((y) => -y), faces = [[B.d, B.h, B.f], [m(B.f), B.h, B.d], [B.f, B.h, m(B.d)], [B.d, m(B.f), B.h], [B.d, B.f, m(B.h)]].map((x) => face(G, v.pos, x, n));
  return (x, y, z) => {
    const X = Math.abs(x), Y = Math.abs(y); let f, a, b, c; if (z >= X && z >= Y) { f = 0; a = x; b = y; c = z; } else if (X >= Y) { c = X; b = y; if (x > 0) { f = 1; a = -z; } else { f = 2; a = z; } } else { c = Y; a = x; if (y > 0) { f = 3; b = -z; } else { f = 4; b = z; } }
    const i = Math.min(n - 1, Math.max(0, Math.floor((a / c * .5 + .5) * n))), j = Math.min(n - 1, Math.max(0, Math.floor((b / c * .5 + .5) * n))); return faces[f][j * n + i] * c; /* direction unitaire : 1/distance = c / profondeur */
  };
};
/* distance d'entrée d'un rayon dans le cylindre (repos) et dans le disque balayé ; Infinity s'il n'y entre pas */
const entrees = (o, d) => {
  const E = ENVELOPPE, coupe = (t0, t1, a, b, bas, haut) => { if (Math.abs(b) < 1e-9) return a >= bas && a <= haut ? [t0, t1] : [1, 0]; const u = (bas - a) / b, v = (haut - a) / b; return [Math.max(t0, Math.min(u, v)), Math.min(t1, Math.max(u, v))]; };
  const rond = (a, b, c) => { const q = b * b - a * c; if (q < 0 || a < 1e-9) return [1, 0]; const r = Math.sqrt(q); return [Math.max(0, (-b - r) / a), (-b + r) / a]; };
  let [t0, t1] = rond(d[0] * d[0] + d[2] * d[2], o[0] * d[0] + o[2] * d[2], o[0] * o[0] + o[2] * o[2] - E.rayon * E.rayon); if (t1 > t0) [t0, t1] = coupe(t0, t1, o[1], d[1], .05, E.haut); const repos = t1 > t0 ? t0 : Infinity;
  const q = [o[0], o[1] - E.col, o[2]], oa = V3.dot(q, E.axe), da = V3.dot(d, E.axe), p = V3.plus(q, E.axe, -oa), e = V3.plus(d, E.axe, -da); let [s0, s1] = rond(V3.dot(e, e), V3.dot(p, e), V3.dot(p, p) - E.passage * E.passage); if (s1 > s0) [s0, s1] = coupe(s0, s1, oa, da, -E.demi, E.demi); return [repos, Math.min(repos, s1 > s0 ? s0 : Infinity)];
};
export const fabriquer = (dossier, o = {}) => {
  const glb = join(dossier, 'decor.glb'), lieux = JSON.parse(readFileSync(join(dossier, 'lieux.json'), 'utf8')), vieux = (f) => o.refaire || !existsSync(f) || (existsSync(glb) && statSync(f).mtimeMs < statSync(glb).mtimeMs); let G = null;
  for (const v of lieux.vues) {
    if (!existsSync(join(dossier, v.id + '.webp'))) continue; const fl = join(dossier, v.id + '-loin.webp'), fd = join(dossier, v.id + '-devant.webp'), t0 = Date.now(); if (!vieux(fl) && existsSync(fd) && !o.refaire) continue;
    if (!G) { const b = readFileSync(glb); G = MR.glb(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
    const lire = lecteur(G, v, 3072), dir = (x, y, l, h) => { const a = ((x + .5) / l - .5) * LARGE, b = (.5 - (y + .5) / h) * HAUT, c = Math.cos(b); return [Math.sin(a) * c, Math.sin(b), Math.cos(a) * c]; };
    if (vieux(fl)) {
      const l = 2048, h = 1147, W = new Float32Array(l * h), px = Buffer.alloc(l * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) W[y * l + x] = lire(...dir(x, y, l, h));
      for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { let m = 0; for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(l - 1, x + 1); i++) m = Math.max(m, W[j * l + i]); const q = Math.round(4095 * Math.sqrt(Math.min(1, m / 2))), k = (y * l + x) * 3; px[k] = q >> 4; px[k + 1] = (q & 15) * 16; }
      webp(fl, l, h, px, 0);
    }
    if (!existsSync(fd) || (o.refaire && !o.garderDevant)) {
      const l = 4096, h = 2294, px = Buffer.alloc(l * h * 3), B = MR.base(v.az * RAD, v.el * RAD), K = 3;
      for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
        /* quatre coins et le milieu d'accord : tout le point est pareil ; sinon neuf prises */
        const un = (s) => { const q = dir(x + ((s % K) + .5) / K - .5, y + (Math.floor(s / K) + .5) / K - .5, l, h), w = lire(...q); if (w <= 0) return 0; const e = entrees(v.pos, [0, 1, 2].map((c) => B.d[c] * q[0] + B.h[c] * q[1] + B.f[c] * q[2])), t = 1 / w; return (t < e[0] && e[0] < 1e9 ? 1 : 0) + (t < e[1] && e[1] < 1e9 ? 16 : 0); };
        let r = un(4); if (r === un(0) && r === un(2) && r === un(6) && r === un(8)) r *= 9; else { r = 0; for (let s = 0; s < 9; s++) r += un(s); } const g = r >> 4; r &= 15;
        const k = (y * l + x) * 3; px[k] = Math.round(255 * r / (K * K)); px[k + 1] = Math.round(255 * g / (K * K));
      }
      webp(fd, l, h, px, 92);
    }
    console.log(`${v.id} : cartes faites en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
};
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const d = process.argv[2]; if (!d) throw new Error('usage : node loin.mjs <dossier de la scène> [--refaire]'); fabriquer(resolve(d), { refaire: process.argv.includes('--refaire') }); }
