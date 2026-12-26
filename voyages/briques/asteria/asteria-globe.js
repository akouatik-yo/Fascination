/* Astéria — terrain en relief générique, puis la Terre et la Lune.
   ═══════════════════════════════ MODE D'EMPLOI (P3, P5, P6) ═══════════════════════════════
   const moteur = GLOBE.terrain({ ... });  GLOBE.offrir("mars", moteur);
   Le moteur respecte le contrat d'asteria-accroche.js (preparer, pret, dessiner, cacher, oublier, hauteur, objet) et ajoute
   reperes(liste), regler({...}), position(lat, lon, alt), uniformes.

   OPTIONS (seul rayonM est obligatoire, avec donnees OU fabrique)
   rayonM        rayon moyen, en mètres
   donnees       objet cuit par cuire.py, ou fonction qui le rend (ou sa promesse) : () => chargerDonnees("…").then(() => GLOBE.donnees.mars)
   fabrique      { n: 512 à 1024, params, hauteur(d, p, B), couleur(d, h, pente, p, B, o) } : astre inventé, calculé hors du fil
                 principal. Les deux fonctions partent en texte dans un travailleur : elles n'utilisent QUE leurs arguments.
                 d = [x, y, z] unitaire (repère du corps), rend des mètres ; o[0..2] = couleur 0 à 255, o[3] = masque 0 à 255 ;
                 pente de 0 (plat) à 1. B = { bruit(x,y,z), fbm(x,y,z,octaves), crete(x,y,z,octaves), cellules(x,y,z) -> [d1,d2,hasard],
                 cratere(x,y,z,densite) -> profil -1 à 0,3, lisse(a,b,x), hasard(graine) } ; semer par p.graine : B.semer(p.graine) est fait pour vous.
   exageration   relief multiplié (45 pour la Terre ; 8 à 25 pour Mars et la Lune, dont les pentes sont fortes)
   souplesse     0 à 1 (0,45) : part gardée des petites bosses. Les massifs gardent toute l'exagération, les pentes fines non :
                 de près, des montagnes et pas des aiguilles.
   plancher      mètres : niveau d'une mer (géométrie plate dessous). Absent : pas de mer.
   grain         { genre: "bruit" (roche) | "crateres" | "mixte" (roche et cratères) | "glace" | "lave" | "sable" | "aucun", force: 0.2 } :
                 détail sans fin, de 1 à 100 pixels à toute altitude (3 lectures), en relief et en valeur ; rien de flou de près.
   ombre         0 à 1 (0,86) : noirceur des ombres portées
   photometrie   "lambert" (défaut) ou "poudre" (astres sans air : bord aussi clair que le centre, éclat d'opposition)
   air           { couleur: [r,g,b], soir: [r,g,b], epaisseur: 0.012, force: 1, brume: 0.5 } ou absent. epaisseur : hauteur
                 caractéristique en rayons ; brume : voile sur le sol à l'oblique.
   ambiance      [r,g,b] lumière du ciel le jour ; nuit : [r,g,b] lumière de la nuit (défaut presque noir)
   exposition    1
   glsl          { entete: "", matiere: "", emission: "" } + uniformes: { uNom: { value } }. `matiere` s'exécute après la lecture
                 des cartes ; variables à lire ou modifier : vec3 alb (couleur LINÉAIRE), vec3 n (normale), vec3 N (verticale),
                 float masque, float creux (-1 vallée, +1 crête), float pente, float haut (mètres affichés, par sommet),
                 float lat (radians), vec4 g1, g2, g3 (grain : r valeur, gba pente), float eclat (reflet), float mat (rugosité 0,05 à 1),
                 vec3 emi (lumière propre), float mu (hauteur du Soleil), float fp (taille d'un pixel, en rayons), vec3 V, S.
                 Pas de `texture()` de plus sans raison : le budget est de 8 lectures.
   encarts       les régions fines de donnees.encarts : { places: 2, n: 1024 } gardées à la fois (chargées en approchant)
   GLOBE.carte({ fabrique, rayonM, exageration, l: 512 }) -> promesse { l, h, couleur, normale } : la même en plate carrée, pour l'astre lointain.
   objets        fonction(moteur) appelée une fois prêt, pour ajouter les vôtres à moteur.objet (nuages, geysers…)

   DONNÉES : S/systeme/P1/cuire.py (en-tête) : cube gnomonique, relief = base 16 bits réduite 8 fois + reste 8 bits.
   Python : d = cuire.monde(hauteurs=alt_m, couleurs=rgb, n=1024) ; cuire.ecrire("asteria-roches-donnees-mars.js", "mars", d)
   puis, dans la page, GLOBE.donnees.mars. n = 1024 : environ 1,3 Mo ; 512 : 0,35 Mo. Mémoire graphique : 1024 -> 72 Mo, 512 -> 18 Mo.

   REPÈRE DU CORPS : +Y pôle Nord, +X longitude 0, -Z 90° E (celui des SphereGeometry d'Astéria). GLOBE.direction(lat, lon).
   (À l'intérieur du terrain et du GLSL, N est dans le repère du TERRAIN : +Z longitude 0, +X 90° E ; `fabrique` reçoit le repère du corps.)
   REPÈRES AU SOL : moteur.reperes([{ id, lat, lon, objet, taille (m), cap (°), vuPx, pres, altitude (m) }]) ; objet : +Y = verticale,
   -Z = nord, unités = mètres. GLOBE.reperes(astre, liste) marche même si l'astre n'est pas encore offert.
   GLOBE.brancher(renderer) à la création de la scène : les textures partent alors avant la première image. Sinon, dès dessiner().
   GLOBE.sobre = true avant preparer() : cartes de 2048 ramenées à 1024 (la Terre passe d'environ 340 Mo de mémoire graphique à 140 Mo).
   COÛT compté : un appel (deux avec l'air), 150 000 à 275 000 triangles (moins de 200 000 si etat.qualite = "tablet"), 2 lectures par pixel de loin, 5 de près (la Terre : 6 ou 7) ; 2 de plus dans la bordure fondue d'un encart.
   ═════════════════════════════════════════════════════════════════════════════════════════ */
(() => {
  "use strict";
  GLOBE.donnees = GLOBE.donnees || {};
  const D2R = Math.PI / 180;

  /* ───────────────────────── travailleur : décodage, relief, normales, grain ───────────────────────── */
  function atelier() {
    const CF = [[[1,0,0],[0,0,-1],[0,-1,0]],[[-1,0,0],[0,0,1],[0,-1,0]],[[0,1,0],[1,0,0],[0,0,1]],
                [[0,-1,0],[1,0,0],[0,0,-1]],[[0,0,1],[1,0,0],[0,-1,0]],[[0,0,-1],[-1,0,0],[0,-1,0]]];
    const demi = (() => {              // flottant -> demi-flottant
      const f = new Float32Array(1), u = new Uint32Array(f.buffer);
      return (v) => {
        f[0] = v; const x = u[0], s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112, m = x & 0x7fffff;
        return e <= 0 ? (e < -10 ? s : s | (((m | 0x800000) >> (1 - e)) + 0x1000 >> 13)) : e >= 31 ? s | 0x7bff : (s | (e << 10) | (m >> 13)) + ((m >> 12) & 1);
      };
    })();
    async function pixels(txt, w, h) {
      const bin = atob(txt), u = new Uint8Array(bin.length);
      for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
      const bmp = await createImageBitmap(new Blob([u], { type: "image/webp" }), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
      const c = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(bmp, 0, 0); bmp.close();
      const d = g.getImageData(0, 0, w, h).data;
      c.width = c.height = 1;
      return d;
    }
    async function relief(o, N) {      // base 16 bits + reste (voir cuire.py)
      const nb = N / 8, B = await pixels(o.b, nb, nb), R = await pixels(o.r, N, N), h = new Float32Array(N * N);
      const base = new Float32Array(nb * nb);
      for (let i = 0; i < base.length; i++) base[i] = (B[i * 4] * 256 + B[i * 4 + 1]) * o.pas + o.z0;
      const J = new Int32Array(N), W = new Float32Array(N), rq = new Float32Array(256);
      for (let i = 0; i < N; i++) { const x = Math.min(nb - 1, Math.max(0, (i + 0.5) / 8 - 0.5)); J[i] = Math.min(nb - 2, x | 0); W[i] = x - J[i]; }
      for (let i = 0; i < 256; i++) { const v = (i - 128) / 127; rq[i] = v * Math.abs(v) * o.a; }
      for (let y = 0; y < N; y++) {
        const a = J[y] * nb, w = W[y];
        for (let x = 0; x < N; x++) {
          const j = J[x], v = W[x], p = base[a + j] + (base[a + j + 1] - base[a + j]) * v, q = base[a + nb + j] + (base[a + nb + j + 1] - base[a + nb + j]) * v;
          h[y * N + x] = p + (q - p) * w + rq[R[(y * N + x) * 4]];
        }
      }
      return h;
    }
    function flou(src, N, r) {         // deux passes de moyenne : la forme des massifs
      let a = src;
      for (let k = 0; k < 2; k++) {
        const t = new Float32Array(N * N), o = new Float32Array(N * N), n = 2 * r + 1, col = new Float32Array(N);
        for (let y = 0; y < N; y++) {
          const L = y * N; let s = 0;
          for (let x = -r; x <= r; x++) s += a[L + Math.min(N - 1, Math.max(0, x))];
          for (let x = 0; x < N; x++) { t[L + x] = s / n; s += a[L + Math.min(N - 1, x + r + 1)] - a[L + Math.max(0, x - r)]; }
        }
        for (let y = -r; y <= r; y++) { const L = Math.min(N - 1, Math.max(0, y)) * N; for (let x = 0; x < N; x++) col[x] += t[L + x]; }
        for (let y = 0; y < N; y++) {
          const L = y * N, P = Math.min(N - 1, y + r + 1) * N, M = Math.max(0, y - r) * N;
          for (let x = 0; x < N; x++) { o[L + x] = col[x] / n; col[x] += t[P + x] - t[M + x]; }
        }
        a = o;
      }
      return a;
    }
    /* direction d'un point : face du cube (repère du terrain) ou rectangle en degrés */
    function lieu(job, N, m) {
      if (job.rect) {
        const r = job.rect, n = N;
        const lo = new Float64Array(N * 2), la = new Float64Array(N * 2);
        for (let i = 0; i < N; i++) {
          const a = (r.lon0 + (i + 0.5) / n * (r.lon1 - r.lon0)) * Math.PI / 180, b = (r.lat1 - (i + 0.5) / n * (r.lat1 - r.lat0)) * Math.PI / 180;
          lo[i * 2] = Math.sin(a); lo[i * 2 + 1] = Math.cos(a); la[i * 2] = Math.sin(b); la[i * 2 + 1] = Math.cos(b);
        }
        return (x, y, o, k) => { const c = la[y * 2 + 1]; o[k] = c * lo[x * 2]; o[k + 1] = la[y * 2]; o[k + 2] = c * lo[x * 2 + 1]; };
      }
      const [F, C, L] = CF[job.face], n = N - 2 * m;
      return (x, y, o, k) => {
        const s = (x - m + 0.5) / n * 2 - 1, t = (y - m + 0.5) / n * 2 - 1;
        const X = F[0] + C[0] * s + L[0] * t, Y = F[1] + C[1] * s + L[1] * t, Z = F[2] + C[2] * s + L[2] * t, l = 1 / Math.sqrt(X * X + Y * Y + Z * Z);
        o[k] = X * l; o[k + 1] = Y * l; o[k + 2] = Z * l;
      };
    }
    function finir(h, N, m, job, sortie, transfert) {
      const n = N - 2 * m, k = job.exageration / job.rayonM, garde = job.souplesse, r = job.rayonFlou;
      if (job.plancher !== undefined) for (let i = 0; i < h.length; i++) if (h[i] < job.plancher) h[i] = job.plancher;
      const bas = flou(h, N, r), haut = new Float32Array(N * N);
      for (let i = 0; i < h.length; i++) {
        let v = bas[i] + (h[i] - bas[i]) * garde;
        if (job.plancher !== undefined) v = h[i] <= job.plancher ? job.plancher : Math.max(v, job.plancher + Math.min(h[i] - job.plancher, 60) * garde);
        haut[i] = v;
      }
      // normales du relief affiché, dans le repère du terrain ; alpha : creux et crêtes
      const nor = new Uint8Array(n * n * 4), dir = lieu(job, N, m), L = [new Float64Array(N * 3), new Float64Array(N * 3), new Float64Array(N * 3)];
      const ligne = (y, T) => { for (let x = 0; x < N; x++) { dir(x, y, T, x * 3); const q = 1 + haut[y * N + x] * k; T[x * 3] *= q; T[x * 3 + 1] *= q; T[x * 3 + 2] *= q; } };
      const e = Math.max(1, m), bord = (v) => Math.min(N - 1, Math.max(0, v));
      const crx = 1 / job.creux;
      ligne(bord(m - 1), L[0]); ligne(m, L[1]);
      for (let y = 0; y < n; y++) {
        ligne(bord(y + m + 1), L[2]);
        const A = L[0], C = L[1], B = L[2];
        for (let x = 0; x < n; x++) {
          const i = (x + m) * 3, i1 = bord(x + m + 1) * 3, i0 = bord(x + m - 1) * 3;
          const ux = C[i1] - C[i0], uy = C[i1 + 1] - C[i0 + 1], uz = C[i1 + 2] - C[i0 + 2], vx = B[i] - A[i], vy = B[i + 1] - A[i + 1], vz = B[i + 2] - A[i + 2];
          let X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx;
          const s = (X * C[i] + Y * C[i + 1] + Z * C[i + 2] < 0 ? -127 : 127) / Math.sqrt(X * X + Y * Y + Z * Z);
          const o = (y * n + x) * 4, j = (y + m) * N + x + m;
          nor[o] = X * s + 128; nor[o + 1] = Y * s + 128; nor[o + 2] = Z * s + 128;
          const c = (h[j] - bas[j]) * crx; nor[o + 3] = 127.5 + 127 * (c > 1 ? 1 : c < -1 ? -1 : c);
        }
        L.push(L.shift());
      }
      sortie.normales = nor; transfert.push(nor.buffer);
      // hauteurs pour les sommets, avec leurs niveaux réduits, et copie pour le processeur
      let c = n, f = new Float32Array(n * n);
      // les sommets lisent un relief à peine adouci : un pic d'un seul point ferait une épine
      for (let k = 0; k < 2; k++) {
        const t = new Float32Array(N * N), cl = (v) => v < 0 ? 0 : v >= N ? N - 1 : v;
        for (let y = 0; y < N; y++) for (let x = 0, L = y * N; x < N; x++) t[L + x] = (haut[L + cl(x - 1)] + 2 * haut[L + x] + haut[L + cl(x + 1)]) / 4;
        for (let y = 0; y < N; y++) for (let x = 0, L = y * N, H = cl(y - 1) * N, G = cl(y + 1) * N; x < N; x++) haut[L + x] = (t[H + x] + 2 * t[L + x] + t[G + x]) / 4;
      }
      for (let y = 0; y < n; y++) f.set(haut.subarray((y + m) * N + m, (y + m) * N + m + n), y * n);
      const reduit = () => { const q = c >> 1, g = new Float32Array(q * q); for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) { const i = y * 2 * c + x * 2; g[y * q + x] = (f[i] + f[i + 1] + f[i + c] + f[i + c + 1]) / 4; } f = g; c = q; };
      while (c > job.maille) reduit();
      const cpu = new Float32Array(f); sortie.cpu = cpu; sortie.cote = c; transfert.push(cpu.buffer);
      sortie.hauteurs = [];
      for (;;) { const u = new Uint16Array(f.length); for (let i = 0; i < u.length; i++) u[i] = demi(f[i]); sortie.hauteurs.push(u); transfert.push(u.buffer); if (c === 1) break; reduit(); }
      return haut;
    }
    /* bruits pour les astres inventés : simplex 3D, semé */
    const B = (() => {
      const P = new Uint8Array(512), G = [1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1];
      const hasard = (s) => { let a = (s | 0) + 0x6d2b79f5 | 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
      const semer = (s) => { const r = hasard(s), p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0, t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; };
      semer(1);
      const coin = (g, x, y, z) => { let t = 0.6 - x * x - y * y - z * z; if (t < 0) return 0; t *= t; const k = (P[g] % 12) * 3; return t * t * (G[k] * x + G[k + 1] * y + G[k + 2] * z); };
      const bruit = (x, y, z) => {
        const s = (x + y + z) / 3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s), t = (i + j + k) / 6;
        const a = x - i + t, b = y - j + t, c = z - k + t;
        let i1, j1, k1, i2, j2, k2;
        if (a >= b) { if (b >= c) { i1=1;j1=0;k1=0;i2=1;j2=1;k2=0; } else if (a >= c) { i1=1;j1=0;k1=0;i2=1;j2=0;k2=1; } else { i1=0;j1=0;k1=1;i2=1;j2=0;k2=1; } }
        else if (b < c) { i1=0;j1=0;k1=1;i2=0;j2=1;k2=1; } else if (a < c) { i1=0;j1=1;k1=0;i2=0;j2=1;k2=1; } else { i1=0;j1=1;k1=0;i2=1;j2=1;k2=0; }
        const I = i & 255, J = j & 255, K = k & 255, q = 1 / 6;
        return 32 * (coin(I + P[J + P[K]], a, b, c) + coin(I + i1 + P[J + j1 + P[K + k1]] & 511, a - i1 + q, b - j1 + q, c - k1 + q)
          + coin(I + i2 + P[J + j2 + P[K + k2]] & 511, a - i2 + 2 * q, b - j2 + 2 * q, c - k2 + 2 * q) + coin(I + 1 + P[J + 1 + P[K + 1]] & 511, a - 0.5, b - 0.5, c - 0.5));
      };
      const fbm = (x, y, z, o) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * bruit(x, y, z); const t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2 + 3.7; x = t + 1.3; z = z * 2.03 + 7.1; a *= 0.5; } return s; };
      const crete = (x, y, z, o) => { let s = 0, a = 0.5, w = 1; for (let i = 0; i < o; i++) { let v = 1 - Math.abs(bruit(x, y, z)); v *= v * w; s += a * v; w = Math.min(1, v * 1.8); const t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2 + 3.7; x = t + 1.3; z = z * 2.03 + 7.1; a *= 0.5; } return s; };
      const u32 = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 - 1640531) ^ P[0] * 7919 ^ P[1] * 104729; h = Math.imul(h ^ h >>> 13, 1274126177); return (h ^ h >>> 16) >>> 0; };
      const R = [0, 0, 0];
      const cellules = (x, y, z) => {
        const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let d1 = 9, d2 = 9, id = 0;
        for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
          const h = u32(i + a, j + b, k + c), X = i + a + (h & 1023) / 1023 - x, Y = j + b + (h >>> 10 & 1023) / 1023 - y, Z = k + c + (h >>> 20 & 1023) / 1023 - z, d = X * X + Y * Y + Z * Z;
          if (d < d1) { d2 = d1; d1 = d; id = h; } else if (d < d2) d2 = d;
        }
        R[0] = Math.sqrt(d1); R[1] = Math.sqrt(d2); R[2] = (id % 9973) / 9973; return R;
      };
      /* cuvette, rempart, éjectas : -1 au fond, +0,3 au rempart, 0 ailleurs ; densite : part des cases occupées */
      const cratere = (x, y, z, densite) => {
        const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let v = 0;
        for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
          const h = u32(i + a, j + b, k + c); if ((h >>> 5 & 1023) / 1023 > densite) continue;
          const g = Math.imul(h, 2654435761) >>> 0, X = i + a + 0.2 + 0.6 * (g & 1023) / 1023 - x, Y = j + b + 0.2 + 0.6 * (g >>> 10 & 1023) / 1023 - y, Z = k + c + 0.2 + 0.6 * (g >>> 20 & 1023) / 1023 - z;
          const t = (h >>> 16 & 255) / 255, r = 0.12 + 0.5 * t * t * t, q = Math.sqrt(X * X + Y * Y + Z * Z) / r;
          if (q < 1.9) v += (q < 1 ? -1 + 1.3 * q * q * q : 0.3 * Math.exp(-(q - 1) * (q - 1) * 14) * (1.9 - q) / 0.9) * (0.3 + r);
        }
        return v;
      };
      const lisse = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
      return { bruit, fbm, crete, cellules, cratere, lisse, hasard, semer };
    })();
    /* grain : volume périodique 128³, r = valeur, gba = pente ; coupé par la sphère, une boule y dessine un cratère parfaitement rond */
    function grain(genre) {
      const n = 128, v = new Float32Array(n * n * n), r = B.hasard(genre.length * 77 + 5), M = (a) => a & 127;
      const boules = (nb, r0, r1, force, vif = 9) => {          // cuvettes à bord vif : beaucoup de petites, peu de grandes
        for (let q = 0; q < nb; q++) {
          const t = r(), R = Math.min(r1, r0 / Math.pow(1 - t * 0.985, 0.42)), cx = r() * n, cy = r() * n, cz = r() * n, E = Math.ceil(R * 1.7), age = r(), prof = force * R * (0.35 + 0.65 * age), w = vif * (0.5 + 1.5 * age);
          for (let z = -E; z <= E; z++) for (let y = -E; y <= E; y++) for (let x = -E; x <= E; x++) {
            const X = Math.floor(cx) + x, Y = Math.floor(cy) + y, Z = Math.floor(cz) + z, d = Math.hypot(X - cx, Y - cy, Z - cz) / R;
            if (d < 1.7) v[(M(Z) * n + M(Y)) * n + M(X)] += prof * (d < 1 ? -0.72 + d * d * (0.55 * d * d + 0.42) : 0.25 * Math.exp(-(d - 1) * w * 0.55) * (1.7 - d) / 0.7);
          }
        }
      };
      const pierres = (nb, r0, r1, force) => {                  // cailloux : petites bosses franches
        for (let q = 0; q < nb; q++) {
          const R = r0 + (r1 - r0) * r() ** 4, cx = r() * n, cy = r() * n, cz = r() * n, E = Math.ceil(R + 1);
          for (let z = -E; z <= E; z++) for (let y = -E; y <= E; y++) for (let x = -E; x <= E; x++) {
            const X = Math.floor(cx) + x, Y = Math.floor(cy) + y, Z = Math.floor(cz) + z, d = Math.hypot(X - cx, Y - cy, Z - cz) / R;
            if (d < 1.15) v[(M(Z) * n + M(Y)) * n + M(X)] += force * R * Math.sqrt(Math.max(0, 1.33 - d * d));
          }
        }
      };
      const valeurs = (pas, force, pli) => {                    // bruit de valeur périodique ; pli : arêtes vives
        const g = n / pas, T = new Float32Array(g * g * g), S = (x) => x * x * x * (x * (x * 6 - 15) + 10); for (let i = 0; i < T.length; i++) T[i] = r() * 2 - 1;
        const I = new Int32Array(n), W = new Float32Array(n); for (let i = 0; i < n; i++) { I[i] = i / pas | 0; W[i] = S(i / pas - I[i]); }
        for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) {
          const k = I[z], j = I[y], b = W[y], c = W[z], j1 = (j + 1) % g, k1 = (k + 1) % g, A = (k * g + j) * g, D = (k * g + j1) * g, E = (k1 * g + j) * g, F = (k1 * g + j1) * g, o = (z * n + y) * n;
          for (let x = 0; x < n; x++) {
            const i = I[x], i1 = (i + 1) % g, a = W[x];
            const p = T[A + i] + (T[A + i1] - T[A + i]) * a, q = T[D + i] + (T[D + i1] - T[D + i]) * a, P = T[E + i] + (T[E + i1] - T[E + i]) * a, Q = T[F + i] + (T[F + i1] - T[F + i]) * a;
            const u = p + (q - p) * b, w = u + (P + (Q - P) * b - u) * c;
            v[o + x] += force * (pli ? (0.5 - Math.abs(w)) * 2 : w);
          }
        }
      };
      let pente = 55, teinte = 42;
      if (genre === "crateres") { boules(900, 2.2, 17, 0.6); pierres(5200, 0.9, 2.3, 0.45); valeurs(2, 0.34); valeurs(4, 0.4); valeurs(8, 0.4, true); }
      else if (genre === "mixte") { boules(240, 2.4, 14, 0.55); pierres(3500, 0.9, 2.6, 0.45); valeurs(2, 0.4); valeurs(4, 0.8, true); valeurs(8, 1.5, true); valeurs(16, 1.6); }
      else if (genre === "craquelures" || genre === "glace") { valeurs(16, 2.2, true); valeurs(32, 3.2, true); valeurs(8, 0.9, true); valeurs(2, 0.22); for (let i = 0; i < v.length; i++) v[i] = -Math.pow(Math.max(0, v[i] / 5), 5) * 4 + v[i] * 0.25; }
      else if (genre === "lave") { valeurs(16, 2.4, true); valeurs(8, 1.7, true); valeurs(4, 1, true); valeurs(2, 0.5); pierres(1600, 1, 3, 0.5); }
      else if (genre === "dunes" || genre === "sable") {
        for (let i = 0; i < v.length; i++) { const x = i & 127, y = i >> 7 & 127, z = i >> 14, f = 2 * Math.PI / n, ph = (x * 7 + y * 6) * f + 1.7 * Math.sin((y * 2 - z) * f) + 1.2 * Math.sin((z * 3 + x) * f), c = ((ph / (2 * Math.PI)) % 1 + 1) % 1; v[i] = 3.2 * (c < 0.7 ? c / 0.7 : (1 - c) / 0.3); }
        valeurs(2, 0.22); valeurs(8, 0.4); valeurs(32, 1.4);
      } else { valeurs(2, 0.45); valeurs(4, 0.9, true); valeurs(8, 1.6, true); valeurs(16, 2.4, true); valeurs(32, 2.2); }
      let a = 0, s = 0; for (const x of v) a += x; a /= v.length; for (const x of v) s += (x - a) * (x - a); s = 1 / Math.sqrt(s / v.length);
      const o = new Uint8Array(n * n * n * 4);
      for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) { const L = (z * n + y) * n, Y1 = (z * n + M(y + 1)) * n, Y0 = (z * n + M(y - 1)) * n, Z1 = (M(z + 1) * n + y) * n, Z0 = (M(z - 1) * n + y) * n;
        for (let x = 0; x < n; x++) {
          const i = (L + x) * 4;
          o[i] = Math.max(0, Math.min(255, 127.5 + (v[L + x] - a) * s * teinte));
          o[i + 1] = Math.max(0, Math.min(255, 127.5 + (v[L + M(x + 1)] - v[L + M(x - 1)]) * pente)); o[i + 2] = Math.max(0, Math.min(255, 127.5 + (v[Y1 + x] - v[Y0 + x]) * pente)); o[i + 3] = Math.max(0, Math.min(255, 127.5 + (v[Z1 + x] - v[Z0 + x]) * pente));
        } }
      return o;
    }
    const moitie = (a, n) => { const q = n >> 1, o = new Uint8Array(q * q * 4), L = n * 4; for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) { const i = y * 2 * L + x * 8, k = (y * q + x) * 4; for (let c = 0; c < 4; c++) o[k + c] = (a[i + c] + a[i + 4 + c] + a[i + L + c] + a[i + L + 4 + c] + 2) >> 2; } return o; };
    const faire = async (job) => {
      const s = {}, T = [];
      if (job.genre) { s.grain = grain(job.genre); T.push(s.grain.buffer); return [s, T]; }
      if (job.gris) {
        const d = await pixels(job.gris, job.n, job.n), g = new Uint8Array(job.n * job.n);
        for (let i = 0; i < g.length; i++) g[i] = d[i * 4];
        s.gris = g; T.push(g.buffer); return [s, T];
      }
      if (job.fabrique) {
        const m = 16, n = job.n, N = n + 2 * m, h = new Float32Array(N * N), dir = lieu(job, N, m), t = [0, 0, 0], d = [0, 0, 0], p = job.params || {};
        const lireF = (t) => (0, eval)(/^(function|\(?[\w\s,]*\)?\s*=>)/.test(t) ? "(" + t + ")" : "(function " + t + ")");
        const H = lireF(job.fabrique.hauteur), C = job.fabrique.couleur && lireF(job.fabrique.couleur);
        B.semer(p.graine | 0 || 1);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { dir(x, y, t, 0); d[0] = t[2]; d[1] = t[1]; d[2] = -t[0]; h[y * N + x] = H(d, p, B); }
        const brut = new Float32Array(h);
        finir(h, N, m, job, s, T);
        const o = [128, 128, 128, 255], c = new Uint8Array(n * n * 4);
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          dir(x + m, y + m, t, 0); d[0] = t[2]; d[1] = t[1]; d[2] = -t[0];
          const i = (y * n + x) * 4, q = s.normales, pente = 1 - Math.max(0, ((q[i] - 128) * t[0] + (q[i + 1] - 128) * t[1] + (q[i + 2] - 128) * t[2]) / 127);
          if (C) C(d, brut[(y + m) * N + x + m], pente, p, B, o);
          c[i] = Math.min(255, Math.max(0, o[0])); c[i + 1] = Math.min(255, Math.max(0, o[1])); c[i + 2] = Math.min(255, Math.max(0, o[2])); c[i + 3] = Math.min(255, Math.max(0, o[3]));
        }
        s.couleurs = c; s.nc = n; T.push(c.buffer);
        return [s, T];
      }
      const o = job.donnee, nc = job.nc;
      if (job.rect) { const h = await relief(o.h, job.n); finir(h, job.n, 0, job, s, T); }
      else { const N = job.n + 2 * job.marge, h = o.h ? await relief(o.h, N) : new Float32Array(N * N); finir(h, N, job.marge, job, s, T); }
      const c = o.c ? await pixels(o.c, nc, nc) : new Uint8ClampedArray(nc * nc * 4).fill(150);
      if (o.m) { const d = await pixels(o.m, nc, nc); for (let i = 0; i < c.length; i += 4) c[i + 3] = d[i]; }
      s.couleurs = new Uint8Array(c.buffer); s.nc = nc;
      if (job.sobre) { s.couleurs = moitie(s.couleurs, nc); s.normales = moitie(s.normales, job.n); }
      T.push(s.couleurs.buffer); if (job.sobre) T.push(s.normales.buffer);
      return [s, T];
    };
    return faire;
  }
  const ATELIER = "const faire=(" + atelier.toString() + ")();self.onmessage=async(e)=>{try{const [s,T]=await faire(e.data.job);self.postMessage({id:e.data.id,s},T)}catch(x){self.postMessage({id:e.data.id,erreur:String(x&&x.stack||x)})}};";

  /* file commune : deux travailleurs, congédiés quand ils ne servent plus */
  const file = [], attente = new Map(), ouvriers = [];
  let numero = 0, repos = 0, local = null;
  function distribuer() {
    clearTimeout(repos);
    while (file.length) {
      let w = ouvriers.find((o) => !o.pris);
      if (!w && ouvriers.length < 2) {
        try {
          const url = URL.createObjectURL(new Blob([ATELIER], { type: "text/javascript" }));
          w = { t: new Worker(url), pris: null };
          w.t.onmessage = ({ data }) => { const a = attente.get(data.id); attente.delete(data.id); w.pris = null; distribuer(); if (a) data.erreur ? a.non(new Error(data.erreur)) : a.oui(data.s); };
          w.t.onerror = (e) => { const a = w.pris && attente.get(w.pris); if (a) { attente.delete(w.pris); a.non(new Error("travailleur : " + e.message)); } w.pris = null; };
          ouvriers.push(w);
        } catch (e) {                    // travailleurs refusés par le navigateur : sur place, faute de mieux
          local = local || atelier();
          for (const { job, oui, non } of file.splice(0)) local(job).then((r) => oui(r[0]), non);
          return;
        }
      }
      if (!w) return;
      const { job, oui, non } = file.shift(), id = ++numero;
      attente.set(id, { oui, non }); w.pris = id; w.t.postMessage({ id, job });
    }
    repos = setTimeout(() => { if (!attente.size && !file.length) { for (const o of ouvriers.splice(0)) o.t.terminate(); } }, 15000);
  }
  const demander = (job, urgent) => new Promise((oui, non) => { file[urgent ? "unshift" : "push"]({ job, oui, non }); distribuer(); });

  /* ───────────────────────── carte graphique : textures versées bande par bande ───────────────────────── */
  let rendu = null, versements = [], enCours = false, dernierVers = 0;
  function verser() {
    enCours = false;
    if (!rendu || !versements.length) return;
    // trois millisecondes par image, davantage si les images sont déjà longues : le chargement ne traîne pas
    const t0 = performance.now(), temps = Math.min(12, Math.max(3, (t0 - dernierVers) * 0.12)); dernierVers = t0;
    try { while (versements.length && performance.now() - t0 < temps) versements.shift()(); }
    catch (e) { console.warn("[globe] versement", e); }
    if (versements.length) { enCours = true; requestAnimationFrame(verser); }
  }
  const relancer = () => { if (!enCours && rendu && versements.length) { enCours = true; requestAnimationFrame(verser); } };
  function brancher(r) { if (r && r !== rendu) { rendu = r; } relancer(); }
  /* genre : "cube" | "couches" | "volume" ; format : "rgba" | "gris" | "demi" */
  function texture(genre, format, n, couches = 1, reduits = true) {
    const t = genre === "cube" ? new THREE.CubeTexture() : genre === "couches" ? new THREE.DataArrayTexture(null, 1, 1, 1) : new THREE.Data3DTexture(null, 1, 1, 1);
    const niveaux = reduits ? Math.floor(Math.log2(n)) + 1 : 1;
    let gl, cible, brut = null, vivant = true, F, T;
    const lier = () => { rendu.state.activeTexture(gl.TEXTURE0); rendu.state.bindTexture(cible, brut);
      const s = rendu.state, p = s.pixelStorei ? (k, v) => s.pixelStorei(k, v) : (k, v) => gl.pixelStorei(k, v);
      p(gl.UNPACK_FLIP_Y_WEBGL, false); p(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); p(gl.UNPACK_ALIGNMENT, 1); p(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      p(gl.UNPACK_ROW_LENGTH, 0); p(gl.UNPACK_SKIP_PIXELS, 0); p(gl.UNPACK_SKIP_ROWS, 0); p(gl.UNPACK_IMAGE_HEIGHT, 0); p(gl.UNPACK_SKIP_IMAGES, 0); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); };
    const ouvrir = () => {
      if (!vivant || brut) return;
      gl = rendu.getContext(); brut = gl.createTexture();
      cible = genre === "cube" ? gl.TEXTURE_CUBE_MAP : genre === "couches" ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_3D;
      const I = format === "rgba" ? gl.RGBA8 : format === "gris" ? gl.R8 : gl.R16F;
      F = format === "rgba" ? gl.RGBA : gl.RED; T = format === "demi" ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
      const P = rendu.properties.get(t); P.__webglTexture = brut; P.__webglInit = true;
      lier();
      if (genre === "cube") gl.texStorage2D(cible, niveaux, I, n, n); else gl.texStorage3D(cible, niveaux, I, n, n, couches);
      const bord = genre === "volume" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(cible, gl.TEXTURE_WRAP_S, bord); gl.texParameteri(cible, gl.TEXTURE_WRAP_T, bord); gl.texParameteri(cible, gl.TEXTURE_WRAP_R, bord);
      gl.texParameteri(cible, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(cible, gl.TEXTURE_MIN_FILTER, reduits ? (genre === "volume" ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR) : gl.LINEAR);
      const an = genre !== "volume" && format === "rgba" && gl.getExtension("EXT_texture_filter_anisotropic");
      if (an) gl.texParameterf(cible, an.TEXTURE_MAX_ANISOTROPY_EXT, 2);
    };
    t.verser = (couche, data, niveau = 0) => {
      const c = Math.max(1, n >> niveau), par = format === "rgba" ? 4 : 1, pas = Math.max(1, Math.floor((format === "demi" ? 262144 : 786432) / (c * par)));
      if (genre === "volume") { for (let z = 0; z < c; z += 24) versements.push(() => { ouvrir(); if (!vivant) return; lier(); const h = Math.min(24, c - z); gl.texSubImage3D(cible, 0, 0, 0, z, c, c, h, F, T, data.subarray(z * c * c * 4, (z + h) * c * c * 4)); }); }
      else for (let y = 0; y < c; y += pas) versements.push(() => {
        ouvrir(); if (!vivant) return; lier();
        const h = Math.min(pas, c - y), d = data.subarray(y * c * par, (y + h) * c * par);
        if (genre === "cube") gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + couche, niveau, 0, y, c, h, F, T, d);
        else gl.texSubImage3D(cible, niveau, 0, y, couche, c, h, 1, F, T, d);
      });
      relancer();
    };
    t.fermer = (niveauxPrets) => new Promise((ok) => { versements.push(() => { if (vivant && brut && !niveauxPrets && reduits) { lier(); gl.generateMipmap(cible); } ok(); }); relancer(); });
    t.oublier = () => { vivant = false; if (brut && rendu) { const g = gl, b = brut; rendu.state.unbindTexture?.(); g.deleteTexture(b); rendu.properties.remove(t); brut = null; } };
    return t;
  }

  /* grain partagé entre les astres */
  const grains = new Map();
  function lireGrain(genre) {
    if (!grains.has(genre)) {
      const t = texture("volume", "rgba", 128, 128);
      grains.set(genre, { t, pret: demander({ genre }, true).then((s) => { t.verser(0, s.grain); return t.fermer(); }) });
    }
    return grains.get(genre);
  }

  /* ───────────────────────── maillage : une grille, des tuiles, un appel ───────────────────────── */
  const SEG = 32, NIVEAUX = 9, TUILES = 640, PAS = 19;
  const FACES = [[[0,0,1],[1,0,0],[0,1,0]],[[1,0,0],[0,0,-1],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]]];
  const dirFace = (f, s, t) => { const [F, R, U] = FACES[f], a = Math.tan(s * Math.PI / 4), b = Math.tan(t * Math.PI / 4), x = F[0]+R[0]*a+U[0]*b, y = F[1]+R[1]*a+U[1]*b, z = F[2]+R[2]*a+U[2]*b, l = Math.hypot(x, y, z); return [x/l, y/l, z/l]; };
  let grille = null, tangentes = null;
  function faireGrille() {
    if (grille) return grille;
    const idx = [], n = SEG + 1, bord = [];
    for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) { const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
    for (let i = 0; i < SEG; i++) bord.push(i);
    for (let j = 0; j < SEG; j++) bord.push(j * n + SEG);
    for (let i = SEG; i > 0; i--) bord.push(SEG * n + i);
    for (let j = SEG; j > 0; j--) bord.push(j * n);
    const base = n * n;
    bord.forEach((b, k) => { const k2 = (k + 1) % bord.length; idx.push(b, base + k, bord[k2], bord[k2], base + k, base + k2); });
    const ij = new Float32Array((base + bord.length) * 3);
    for (let k = 0; k < base; k++) ij.set([k % n, Math.floor(k / n), 0], k * 3);
    bord.forEach((b, k) => ij.set([b % n, Math.floor(b / n), 1], (base + k) * 3));
    const tan = new Float32Array(n * (NIVEAUX + 1));
    for (let l = 0; l <= NIVEAUX; l++) for (let i = 0; i <= SEG; i++) tan[l * n + i] = Math.tan((i / SEG) * (2 / 2 ** l) * Math.PI / 4);
    // au niveau 0 la moitié de la face passe par l'infini : ce niveau n'est jamais dessiné
    tangentes = new THREE.DataTexture(tan, n, NIVEAUX + 1, THREE.RedFormat, THREE.FloatType); tangentes.needsUpdate = true;
    return (grille = { idx: new THREE.Uint16BufferAttribute(idx, 1), ij: new THREE.BufferAttribute(ij, 3) });
  }

  const SOMMETS = (p) => `
precision highp float; precision highp samplerCube; precision highp sampler2DArray;
const vec3 FF[6]=vec3[6](vec3(0,0,1),vec3(1,0,0),vec3(0,0,-1),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0));
const vec3 FR[6]=vec3[6](vec3(1,0,0),vec3(0,0,-1),vec3(-1,0,0),vec3(0,0,1),vec3(1,0,0),vec3(1,0,0));
const vec3 FU[6]=vec3[6](vec3(0,1,0),vec3(0,1,0),vec3(0,1,0),vec3(0,1,0),vec3(0,0,-1),vec3(0,0,1));
in vec3 aIJ; in vec4 iA; in vec4 iB; in vec4 iC; in vec4 iD; in vec3 iE;
uniform highp sampler2D uTan; uniform samplerCube uHaut; uniform float uExR; uniform vec3 uSoleil; uniform float uTexel;uniform float uCoupe;
${p ? `uniform sampler2DArray uEncH; uniform vec4 uEncC[${p}]; uniform vec4 uEncK[${p}]; out vec2 vP; flat out int vE;` : ""}
out vec3 vN; out vec3 vRel; out float vOmbre; out float vHaut; out float vJupe;
vec3 lieu(vec2 ij){
  int f=int(iA.x+.5),l=int(iA.y+.5);
  vec2 d=vec2(texelFetch(uTan,ivec2(int(ij.x),l),0).r,texelFetch(uTan,ivec2(int(ij.y),l),0).r);
  vec2 t=(iC.xy+d)/(1.-iC.xy*d);
  return normalize(FF[f]+FR[f]*t.x+FU[f]*t.y);
}
${p ? `vec2 encUv(vec3 d,int p){
  vec4 c=uEncC[p];
  float a=clamp((d.x*c.y-d.z*c.x)/max(d.z*c.y+d.x*c.x,1e-3),-.6,.6),a2=a*a;
  float lo=a*(1.-a2*(1./3.-a2*(.2-a2*(1./7.-a2/9.))));
  float s=d.y*c.w-length(d.xz)*c.z,s2=s*s;
  float la=s*(1.+s2*(1./6.+s2*(.075+s2*.0446429)));
  return vec2(.5+lo*uEncK[p].x,.5-la*uEncK[p].y);
}` : ""}
void main(){
  vec2 ij=aIJ.xy,ip=ij-mod(ij,2.);
  vec3 d0=lieu(ij),dir=d0,dm=vec3(0.),p0=d0-iD.xyz;
  // la distance du fondu compte l'altitude (lue au large, donc pareille des deux côtés d'un bord)
  float fin=iC.z*(uCoupe-.25),k=fin<=0.?0.:smoothstep(fin*.72,fin,length(p0+iE+d0*(textureLod(uHaut,d0,5.).r*uExR)));
  if(k>0.&&ij!=ip){dm=lieu(ip)-d0;dir=normalize(d0+dm*k);}
  float lod=max(0.,iD.w+k),h=textureLod(uHaut,dir,lod).r;
  ${p ? `vE=int(iA.z+.5)-1;vP=vec2(-9.);
  if(vE>=0){
    vP=encUv(dir,vE);
    float e=min(min(vP.x,1.-vP.x),min(vP.y,1.-vP.y)),w=smoothstep(0.,.14,e)*uEncK[vE].z;
    if(w>0.)h=mix(h,textureLod(uEncH,vec3(vP,float(vE)),max(0.,iD.w+k+uEncK[vE].w)).r,w);
  }` : ""}
  float alt=h*uExR;
  vec3 pos=p0+dm*k+dir*(alt-aIJ.z*iB.w);
  // ombre portée du relief, seulement sous un Soleil bas : 8 pas, de plus en plus larges et de plus en plus flous
  float mu=dot(dir,uSoleil),sh=1.;
  if(mu>-.12&&mu<.55){
    vec3 st=normalize(uSoleil-dir*mu+vec3(1e-6));
    float te=mu/sqrt(max(1.-mu*mu,1e-4)),a=.0035,pire=0.;
    for(int i=0;i<8;i++){
      float th=textureLod(uHaut,normalize(dir+st*a),log2(max(1.,a*.22/uTexel))).r*uExR;
      pire=max(pire,(th-alt-a*te-a*a*.5-a*.015)/(a*.30));
      a*=1.62;
    }
    sh=1.-clamp(pire,0.,1.);
  }
  vOmbre=sh;vHaut=h;vJupe=aIJ.z;vN=dir;
  vec3 w=pos+iE;vRel=w;
  gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*w,1.);
}`;

  const LUMIERE = `
vec3 enAffichage(vec3 c){c=max(c,0.);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 airTeinte(float s){return mix(uAirSoir,uAir,smoothstep(-.08,.17,s))*smoothstep(-.22,.12,s);}`;

  const POINTS = (o, p) => `
precision highp float; precision highp int; precision mediump samplerCube; precision mediump sampler2DArray; precision mediump sampler3D;
in vec3 vN; in vec3 vRel; in float vOmbre; in float vHaut; in float vJupe;
${p ? `uniform sampler2DArray uEncN,uEncT; uniform vec4 uEncK[${p}]; in vec2 vP; flat in int vE;` : ""}
uniform samplerCube uNor,uTeinte; uniform sampler3D uGrain;
uniform vec3 uSoleil,uSol2,uTeinte1,uTeinte2,uAmbiance,uNuit,uAir,uAirSoir,uCam;
uniform float uOmbre,uForceN,uGrainF,uTexelN,uExpo,uFondu,uBrume,uT;
${Object.entries(o.uniformes || {}).map(([k, u]) => `uniform ${u.type || (u.value?.isVector3 || u.value?.isColor ? "vec3" : u.value?.isVector2 ? "vec2" : u.value?.isVector4 ? "vec4" : u.value?.isCubeTexture ? "samplerCube" : u.value?.isTexture ? "sampler2D" : "float")} ${k};`).join("\n")}
${(o.couches || []).map((k) => `uniform samplerCube ${k};`).join("\n")}
out vec4 sortie;
${LUMIERE}
vec4 lireGrain(vec3 q,float b){return textureLod(uGrain,q*exp2(b)/128.+fract(b*vec3(.37,.61,.83)),0.);}   // le décalage suit l'étage : aucune coupure quand il change
${o.glsl?.entete || ""}
void main(){
  vec3 N=normalize(vN),V=-normalize(vRel),S=uSoleil;
  float fp=max(length(fwidth(vN)),1e-7);
  float mu=dot(N,S);
  vec4 T,Q;float w=0.;
  ${p ? `if(vE>=0){float e=min(min(vP.x,1.-vP.x),min(vP.y,1.-vP.y));w=smoothstep(0.,.14,e)*uEncK[vE].z;}
  vec3 dNx=dFdx(vN),dNy=dFdy(vN);vec2 dPx=dFdx(vP),dPy=dFdy(vP);
  if(w<.999){T=textureGrad(uTeinte,N,dNx,dNy);Q=textureGrad(uNor,N,dNx,dNy);}
  if(w>.001){vec4 t2=textureGrad(uEncT,vec3(vP,float(vE)),dPx,dPy),q2=textureGrad(uEncN,vec3(vP,float(vE)),dPx,dPy);
    if(w<.999){T=mix(T,t2,w);Q=mix(Q,q2,w);}else{T=t2;Q=q2;}}`
  : `T=texture(uTeinte,N);Q=texture(uNor,N);`}
  vec3 n=Q.xyz*2.-1.-.0039;
  float creux=Q.a*2.-1.,masque=T.a,haut=vHaut,lat=asin(clamp(N.y,-1.,1.));
  n=normalize(N+(n/max(dot(n,N),.05)-N)*uForceN);
  float pente=1.-clamp(dot(n,N),0.,1.);
  vec3 alb=pow(T.rgb,vec3(2.2)),emi=vec3(0.);
  float eclat=0.,mat=.6;
  // grain sans fin : trois étages dont la taille suit celle du pixel ; aucun n'est plus gros que ce que montrent les cartes
  vec4 g1=vec4(.5),g2=g1,g3=g1;
  float rug=0.;
  if(uGrainF>0.){
    float px=sqrt(max(length(dFdx(vN))*length(dFdy(vN)),1e-14)),L=log2(1./px),b=floor(L),t=L-b,F=exp2(b),fd=.35/uTexelN${p ? "*mix(1.,uEncK[max(vE,0)].x*uTexelN*1024.,w)" : ""};
    vec3 q=vec3(dot(N,vec3(.36,.48,-.8)),dot(N,vec3(-.8,.6,0.)),dot(N,vec3(.48,.64,.6)));
    float w1=t*smoothstep(fd*.5,fd*2.,F),w2=smoothstep(fd*.5,fd*2.,F*.5),w3=(1.-t)*smoothstep(fd*.5,fd*2.,F*.25);
    if(w1+w2+w3>.01){
      g1=mix(g1,lireGrain(q,b),w1);g2=mix(g2,lireGrain(q,b-1.),w2);g3=mix(g3,lireGrain(q,b-2.),w3);
      vec3 gr=(g1.gba+g2.gba+g3.gba)*2.-3.;
      gr=vec3(.36,.48,-.8)*gr.x+vec3(-.8,.6,0.)*gr.y+vec3(.48,.64,.6)*gr.z;
      rug=(g1.r+g2.r+g3.r-1.5);
      gr-=N*dot(gr,N);
      n=normalize(n-gr*uGrainF*(1.+5.*min(pente,.4)));
    }
  }
  ${o.glsl?.matiere || "alb*=1.+rug*.22;"}
  // lumière : le Soleil passe l'horizon du lieu, pas seulement celui de la pente
  float d=dot(n,S),jour=smoothstep(-.09,.09,mu+pente*.04),nl=d>.13?d:d<-.13?0.:(d+.13)*(d+.13)/.52;   // l'ombre propre s'ouvre en douceur
  ${o.photometrie === "poudre" ? `
  float nv=max(dot(n,V),.05),ph=dot(S,V);
  float dif=mix(nl,1.15*nl/max(nl+nv*.75,.08),.5)*(1.+.16*exp(-(1.-ph)*12.))*smoothstep(-.02,.03,mu);`
  : `float dif=nl*jour+max(d*.6+.4,0.)*.07*jour;`}
  float om=mix(1.,vOmbre*vOmbre*(3.-2.*vOmbre),uOmbre);
  vec3 col=alb*(uTeinte1*dif*om*2.6+uAmbiance*jour*(.62+.38*dot(n,N))*(1.+.28*creux)+uNuit);
  if(uTeinte2.r+uTeinte2.g+uTeinte2.b>0.)col+=alb*uTeinte2*max(dot(n,uSol2),0.)*smoothstep(-.05,.1,dot(N,uSol2))*2.6;
  if(eclat>0.){
    vec3 H=normalize(S+V);float nh=max(dot(n,H),0.),a2=mat*mat,q=nh*nh*(a2-1.)+1.,fr=.02+.98*pow(1.-max(dot(n,V),0.),5.);
    col+=uTeinte1*eclat*min(a2/(3.1416*q*q),60.)*(.05+fr)*jour*om*nl*2.;
  }
  col+=emi;
  ${o.air ? `{ // voile d'air : plus long à l'oblique, éclairé comme le lieu
    float vx=max(dot(N,V),0.),ch=1./(vx+.12*exp(-vx*7.)+.03),k=1.-exp(-uBrume*.085*ch);
    col=mix(col,airTeinte(mu)*.85,clamp(k,0.,.93)*(1.-.5*smoothstep(0.,.05,haut*0.)));
  }` : ""}
  ${o.glsl?.apres || ""}
  sortie=vec4(enAffichage(col*uExpo),uFondu);
}`;

  /* l'air au-delà du bord : la densité au plus près du sol, sans marche */
  const AIR_S = `out vec3 vRel;uniform vec3 uCam;void main(){vRel=position-uCam;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*vRel,1.);}`;
  const AIR_P = `precision highp float;in vec3 vRel;out vec4 sortie;uniform vec3 uCam,uSoleil,uAir,uAirSoir;uniform float uH,uForceAir,uFondu,uExpo,uSommet;
${LUMIERE}
void main(){
  vec3 r=normalize(vRel);float t=-dot(uCam,r);vec3 p=t>0.?uCam+r*t:uCam;float b=length(p),x=max(b-1.,0.);
  float part=t>0.?1.:.5;
  float d=1.-exp(-uForceAir*part*2.2*exp(-x/uH)*smoothstep(uSommet,uSommet*.72+.28,b));
  vec3 u=p/b;float s=dot(u,uSoleil),c=max(dot(r,uSoleil),0.);
  vec3 col=airTeinte(s)*(.9+.5*c*c)+uAirSoir*pow(c,24.)*.9*smoothstep(-.3,.0,s);
  col=enAffichage(col*d*uExpo);
  float a=max(col.r,max(col.g,col.b));
  sortie=vec4(col,a)*uFondu;
}`;

  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
  const v3 = (a, d) => { const c = a || d; return new THREE.Vector3(c[0], c[1], c[2]); };

  /* taille à l'écran (pixels CSS) d'un rayon de l'astre vu de face à la distance 1 : champ et hauteur réels */
  const vEcran = new THREE.Vector2();
  function pxParRayon(e, L) { return e.renderer && e.camera ? e.camera.projectionMatrix.elements[5] * e.renderer.getSize(vEcran).y / 2 : e.pxRayon * L; }

  function terrain(o) {
    const exRef = o.exageration ?? 20, places = o.encarts ? o.encarts.places || 2 : 0;
    const groupe = new THREE.Group(), local = new THREE.Group();
    local.rotation.y = Math.PI / 2;          // repère du terrain (+Z = longitude 0) -> repère du corps (+X)
    groupe.add(local);
    let exag = exRef, etape = 0, tour = 0, D = null, tex = null, cpu = null, cote = 0, matieres = [], maille = null, geo = null, buf = null, inst = null;
    let enc = [], poses = [], finesse = 1, dernier = 0;
    const U = {
      uTan: { value: null }, uHaut: { value: null }, uExR: { value: exRef / o.rayonM }, uTexel: { value: 0.002 }, uTexelN: { value: 0.002 }, uCoupe: { value: 2.4 },
      uSoleil: { value: new THREE.Vector3(0, 0, 1) }, uSol2: { value: new THREE.Vector3(0, 0, 1) }, uTeinte1: { value: new THREE.Vector3(1, 1, 1) }, uTeinte2: { value: new THREE.Vector3() },
      uNor: { value: null }, uTeinte: { value: null }, uGrain: { value: null }, uCam: { value: new THREE.Vector3() }, uT: { value: 0 },
      uAmbiance: { value: v3(o.ambiance, o.air ? [0.16, 0.2, 0.28] : [0.004, 0.004, 0.005]) }, uNuit: { value: v3(o.nuit, [0.004, 0.005, 0.008]) },
      uAir: { value: v3(o.air?.couleur, [0.3, 0.55, 1]) }, uAirSoir: { value: v3(o.air?.soir, [1, 0.45, 0.18]) }, uBrume: { value: o.air?.brume ?? 0.5 },
      uH: { value: o.air?.epaisseur ?? 0.012 }, uForceAir: { value: o.air?.force ?? 1 }, uSommet: { value: 1 + 7 * (o.air?.epaisseur ?? 0.012) },
      uForceN: { value: 1 }, uOmbre: { value: o.ombre ?? 0.86 }, uGrainF: { value: o.grain?.genre === "aucun" ? 0 : o.grain?.force ?? 0.2 }, uExpo: { value: o.exposition ?? 1 }, uFondu: { value: 1 },
      uEncH: { value: null }, uEncN: { value: null }, uEncT: { value: null },
      uEncC: { value: Array.from({ length: places }, () => new THREE.Vector4()) }, uEncK: { value: Array.from({ length: places }, () => new THREE.Vector4(1, 1, 0, 0)) },
      ...(o.uniformes || {}),
    };
    const M = {
      objet: groupe, local, uniformes: U, options: o, erreur: null, tuiles: 0,
      get pret() { return etape === 2; }, get exageration() { return exag; }, get donnees() { return D; }, get textures() { return tex; },
      preparer() { if (etape === 0) { etape = 1; lancer(++tour).catch((e) => { M.erreur = e; console.warn("[globe] " + (o.id || "") + " : " + e.message); etape = 3; }); } },
      cacher() { groupe.visible = false; },
      oublier() {
        tour++; etape = 0; groupe.visible = false;
        if (tex) for (const t of Object.values(tex)) t && t.oublier && t.oublier();
        tex = null; cpu = null; enc = []; matieres.forEach((m) => m.dispose()); matieres = [];
        local.remove(maille); geo?.dispose(); maille = geo = null;
        M.surOubli?.();
      },
      hauteur(dir) { return lireHauteur(-dir.z, dir.y, dir.x) * exag / o.rayonM; },
      metres(lat, lon) { const d = GLOBE.direction(lat, lon, v1); return lireHauteur(-d.z, d.y, d.x); },
      position(lat, lon, alt = 0, cible = new THREE.Vector3()) { const d = GLOBE.direction(lat, lon, cible); return d.multiplyScalar(1 + (lireHauteur(-d.z, d.y, d.x) + alt) * exag / o.rayonM); },
      regler(r) {
        if (r.exageration !== undefined) { exag = r.exageration; U.uExR.value = exag / o.rayonM; U.uForceN.value = exag / exRef; enc.forEach((e) => (e.posee = false)); poses.forEach((p) => (p.fait = false)); racines = null; }
        if (r.grain !== undefined) U.uGrainF.value = r.grain;
        if (r.finesse !== undefined) finesse = r.finesse;
        if (r.exposition !== undefined) U.uExpo.value = r.exposition;
      },
      reperes(liste) {
        for (const p of poses) groupe.remove(p.porte);
        poses = (liste || []).map((r) => {
          const porte = new THREE.Group(); porte.visible = false; porte.name = "repere-" + r.id; if (r.objet) porte.add(r.objet); groupe.add(porte);
          return Object.assign(r, { porte, fait: false });
        });
        return poses;
      },
      dessiner,
    };

    /* altitude en mètres (exagération et souplesse comprises dans la donnée) dans le repère du terrain */
    function lireHauteur(x, y, z) {
      let h = 0;
      if (cpu) {
        const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z);
        let f, s, t, k;
        if (a >= b && a >= c) { k = a; f = x > 0 ? 0 : 1; s = x > 0 ? -z : z; t = -y; }
        else if (b >= c) { k = b; f = y > 0 ? 2 : 3; s = x; t = y > 0 ? z : -z; }
        else { k = c; f = z > 0 ? 4 : 5; s = z > 0 ? x : -x; t = -y; }
        h = bil(cpu[f], cote, (s / k * 0.5 + 0.5) * cote - 0.5, (t / k * 0.5 + 0.5) * cote - 0.5);
      }
      if (enc.length) {
        const l = Math.hypot(x, y, z), lat = Math.asin(y / l) / D2R, lon = Math.atan2(x, z) / D2R;
        for (const e of enc) if (e.cpu) {
          const u = (lon - e.lon0) / (e.lon1 - e.lon0), v = (e.lat1 - lat) / (e.lat1 - e.lat0), m = Math.min(u, 1 - u, v, 1 - v);
          if (m > 0) { let w = Math.min(1, m / 0.14); w = w * w * (3 - 2 * w) * e.fondu; h += (bil(e.cpu, e.cote, u * e.cote - 0.5, v * e.cote - 0.5) - h) * w; }
        }
      }
      return h;
    }
    function bil(a, n, x, y) {
      x = Math.min(n - 1.001, Math.max(0, x)); y = Math.min(n - 1.001, Math.max(0, y));
      const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * n + i, p = a[k] + (a[k + 1] - a[k]) * u, q = a[k + n] + (a[k + n + 1] - a[k + n]) * u;
      return p + (q - p) * v;
    }
    const recette = (n) => ({ rayonM: o.rayonM, exageration: exRef, souplesse: o.souplesse ?? 0.45, plancher: o.plancher, creux: o.creux ?? o.rayonM * 0.0002, maille: Math.min(n, o.maille ?? 1024), rayonFlou: Math.max(2, Math.round((o.flou ?? 0.006) * n / 1.57 / 1)) });

    async function lancer(tr) {
      const vif = () => tr === tour;
      groupe.visible = false;
      D = typeof o.donnees === "function" ? await o.donnees() : o.donnees;
      if (!vif()) return;
      if (!D && !o.fabrique) throw new Error("données absentes");
      const n = o.fabrique ? o.fabrique.n || 512 : D.n, nc = o.fabrique ? n : D.nc, R = recette(n), sobre = !!GLOBE.sobre && !o.fabrique && n > 1024, kd = sobre ? 2 : 1;
      R.rayonFlou = Math.min(R.rayonFlou, 7);
      const g = lireGrain(!o.grain?.genre || o.grain.genre === "aucun" ? "bruit" : o.grain.genre);
      const T = (tex = { haut: texture("cube", "demi", R.maille), nor: texture("cube", "rgba", n / kd), teinte: texture("cube", "rgba", nc / kd) });
      const couches = D && D.nx ? Object.keys(D.nx) : [];
      for (const k of couches) T["x_" + k] = texture("cube", "gris", D.nx[k]);
      const faces = [];
      await Promise.all([0, 1, 2, 3, 4, 5].map(async (f) => {
        const s = await demander(o.fabrique
          ? { fabrique: { hauteur: String(o.fabrique.hauteur), couleur: o.fabrique.couleur && String(o.fabrique.couleur) }, params: o.fabrique.params, face: f, n, ...R }
          : { donnee: { h: D.faces[f].h, c: D.faces[f].c, m: D.faces[f].m }, face: f, n, nc, marge: D.marge, sobre, ...R });
        if (!vif()) return;
        faces[f] = s.cpu; cote = s.cote;
        s.hauteurs.forEach((h, i) => T.haut.verser(f, h, i));
        T.nor.verser(f, s.normales); T.teinte.verser(f, s.couleurs);
      }));
      await Promise.all(couches.map((k) => Promise.all(D.faces.map((F, f) => demander({ gris: F.x[k], n: D.nx[k] }).then((s) => vif() && T["x_" + k].verser(f, s.gris))))));
      if (!vif()) return;
      cpu = faces;
      if (places) { const k = o.encarts.n || D?.encarts?.[0]?.n || 1024; T.encH = texture("couches", "demi", k, places); T.encN = texture("couches", "rgba", k, places); T.encT = texture("couches", "rgba", k, places); }
      await Promise.all([g.pret, T.haut.fermer(true), T.nor.fermer(), T.teinte.fermer(), ...couches.map((k) => T["x_" + k].fermer())]);
      if (!vif()) return;
      const P = T.encH ? places : 0;
      const gr = faireGrille();
      Object.assign(U, { uTan: { value: tangentes }, uHaut: { value: T.haut }, uNor: { value: T.nor }, uTeinte: { value: T.teinte }, uGrain: { value: g.t }, uEncH: { value: T.encH }, uEncN: { value: T.encN }, uEncT: { value: T.encT } });
      for (const k of couches) U[k] = { value: T["x_" + k] };
      U.uTexel.value = 2 / cote; U.uTexelN.value = 2 * kd / Math.max(n, nc);
      inst = new Float32Array(TUILES * PAS); buf = new THREE.InstancedInterleavedBuffer(inst, PAS); buf.setUsage(THREE.DynamicDrawUsage);
      geo = new THREE.InstancedBufferGeometry(); geo.setIndex(gr.idx); geo.setAttribute("aIJ", gr.ij);
      ["iA", "iB", "iC", "iD"].forEach((k, i) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
      geo.setAttribute("iE", new THREE.InterleavedBufferAttribute(buf, 3, 16)); geo.instanceCount = 0;
      const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: SOMMETS(P), fragmentShader: POINTS({ ...o, couches }, P), transparent: false });
      maille = new THREE.Mesh(geo, mat); maille.frustumCulled = false; maille.renderOrder = 1; matieres.push(mat); local.add(maille);
      if (o.air) {
        const am = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: AIR_S, fragmentShader: AIR_P, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
        const air = new THREE.Mesh(new THREE.SphereGeometry(U.uSommet.value * 1.004, 72, 48), am); air.frustumCulled = false; air.renderOrder = 3; matieres.push(am); local.add(air); M.air = air;
        const oubli = M.surOubli; M.surOubli = () => { local.remove(air); air.geometry.dispose(); oubli?.(); };
      }
      enc = [];
      o.objets?.(M);
      await compiler(groupe);
      if (vif()) etape = 2;
    }

    /* encarts : on ne garde que les plus proches, versés sans bruit puis fondus */
    let encEnCours = false;
    function suivreEncarts(cam, dist, dt) {
      if (!tex?.encH || !D?.encarts) return;
      for (const e of enc) if (e.cpu) { const but = e.voulu ? 1 : 0; e.fondu += Math.max(-dt * 1.5, Math.min(dt * 1.5, but - e.fondu)); U.uEncK.value[e.place].z = e.fondu * e.fondu * (3 - 2 * e.fondu); }
      dernier -= dt; if (dernier > 0) return; dernier = 0.25;
      const lat = Math.asin(cam.y / dist) / D2R, lon = Math.atan2(cam.x, cam.z) / D2R;
      const pr = dist < 2.2 ? D.encarts.map((e) => {
        const dx = Math.max(0, Math.abs(((lon - (e.lon0 + e.lon1) / 2 + 540) % 360) - 180) - (e.lon1 - e.lon0) / 2) * Math.cos(lat * D2R), dy = Math.max(0, Math.abs(lat - (e.lat0 + e.lat1) / 2) - (e.lat1 - e.lat0) / 2);
        return { e, d: Math.hypot(dx, dy) };
      }).filter((p) => p.d < 8 + 30 * (dist - 1)).sort((a, b) => a.d - b.d).slice(0, places) : [];
      for (const e of enc) e.voulu = pr.some((p) => p.e === e.source);
      if (encEnCours) return;
      const neuf = pr.find((p) => !enc.some((e) => e.source === p.e)); if (!neuf) return;
      let place = 0; while (enc.some((e) => e.place === place)) place++;
      if (place >= places) { const v = enc.find((e) => !e.voulu && e.fondu <= 0); if (!v) return; place = v.place; enc.splice(enc.indexOf(v), 1); racines = null; }
      encEnCours = true;
      const s = neuf.e, tr = tour;
      const R = recette(s.n), km = (s.lat1 - s.lat0) * D2R / s.n; R.maille = s.n; R.rayonFlou = Math.min(s.n >> 3, Math.max(2, Math.round(Math.min(7, Math.max(2, Math.round((o.flou ?? 0.006) * D.n / 1.57))) * (2 / D.n) / km)));
      demander({ donnee: { h: s.h, c: s.c, m: s.m }, rect: { lat0: s.lat0, lat1: s.lat1, lon0: s.lon0, lon1: s.lon1 }, n: s.n, nc: s.n, ...R }, true).then(async (r) => {
        if (tr !== tour) return;
        r.hauteurs.forEach((h, i) => tex.encH.verser(place, h, i)); tex.encN.verser(place, r.normales); tex.encT.verser(place, r.couleurs);
        await Promise.all([tex.encH.fermer(true), tex.encN.fermer(), tex.encT.fermer()]);
        if (tr !== tour) return;
        const lo = (s.lon0 + s.lon1) / 2 * D2R, la = (s.lat0 + s.lat1) / 2 * D2R;
        U.uEncC.value[place].set(Math.sin(lo), Math.cos(lo), Math.sin(la), Math.cos(la));
        U.uEncK.value[place].set(1 / ((s.lon1 - s.lon0) * D2R), 1 / ((s.lat1 - s.lat0) * D2R), 0, Math.log2((2 / cote) / km));
        enc.push({ ...s, h: null, c: null, m: null, source: s, place, cpu: r.cpu, cote: r.cote, fondu: 0, voulu: true }); racines = null;
      }).catch((e) => console.warn("[globe] encart " + s.id + " : " + e.message)).finally(() => { encEnCours = false; });
    }

    /* arbre des tuiles */
    let racines = null; const vues = [], loins = [], ordre = [], boule = new THREE.Sphere(), cone = new THREE.Frustum(), cam = new THREE.Vector3();
    function noeud(face, niveau, s0, t0, cote2) {
      const c = dirFace(face, s0 + cote2 / 2, t0 + cote2 / 2); let angle = 0;
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const d = dirFace(face, s0 + a * cote2, t0 + b * cote2); angle = Math.max(angle, Math.acos(Math.min(1, d[0] * c[0] + d[1] * c[1] + d[2] * c[2]))); }
      const alt = lireHauteur(c[0], c[1], c[2]) * exag / o.rayonM;
      return { face, niveau, s0, t0, cote: cote2, c, angle, r: 2 * Math.sin(angle / 2), alt, sous: null, d: null };
    }
    function decrire(n) {
      let e = 0;
      if (n.niveau >= 3 && enc.length) {
        const lat = Math.asin(n.c[1]) / D2R, lon = Math.atan2(n.c[0], n.c[2]) / D2R, m = n.angle / D2R * 0.8; let mieux = 0;
        for (const p of enc) { const w = m / Math.max(0.2, Math.cos(lat * D2R)), x = Math.min(lon + w, p.lon1) - Math.max(lon - w, p.lon0), y = Math.min(lat + m, p.lat1) - Math.max(lat - m, p.lat0); if (x > 0 && y > 0 && x * y > mieux) { mieux = x * y; e = p.place + 1; } }
      }
      const arc = Math.PI / 4 * n.cote, lod = Math.log2(arc / SEG / (1.35 / cote));
      return new Float32Array([n.face, n.niveau, e, 0, n.s0, n.t0, n.cote, Math.min(0.02, arc * 0.05), Math.tan(n.s0 * Math.PI / 4), Math.tan(n.t0 * Math.PI / 4), n.niveau <= 2 ? 0 : 2 * arc, 0, n.c[0], n.c[1], n.c[2], lod, 0, 0, 0]);
    }
    let coupe = 2;
    function visiter(n, L, horizon) {
      const c = n.c, a = Math.acos(Math.max(-1, Math.min(1, (c[0] * cam.x + c[1] * cam.y + c[2] * cam.z) / L)));
      if (a - n.angle > horizon) return;
      const k = 1 + n.alt; boule.center.set(c[0] * k, c[1] * k, c[2] * k); boule.radius = n.r + relief * Math.min(1, n.angle * 4 + 0.08);
      if (!cone.intersectsSphere(boule)) return;
      const arc = Math.PI / 4 * n.cote, dist = Math.max(0, Math.hypot(boule.center.x - cam.x, boule.center.y - cam.y, boule.center.z - cam.z) - n.r * 0.75);
      if (n.niveau < 2 || (n.niveau < NIVEAUX && dist < arc * coupe)) {
        if (!n.sous) { const h = n.cote / 2, l = n.niveau + 1; n.sous = [noeud(n.face, l, n.s0, n.t0, h), noeud(n.face, l, n.s0 + h, n.t0, h), noeud(n.face, l, n.s0, n.t0 + h, h), noeud(n.face, l, n.s0 + h, n.t0 + h, h)]; }
        for (const s of n.sous) visiter(s, L, horizon);
        return;
      }
      if (vues.length >= TUILES) return;
      ordre.push(vues.length); vues.push(n); loins.push(dist);
    }
    let relief = 0;

    function dessiner(e) {
      if (e.renderer) brancher(e.renderer);
      if (etape !== 2) return;
      groupe.visible = true; groupe.updateWorldMatrix(true, true);
      U.uFondu.value = e.fondu ?? 1; U.uT.value = e.t ?? U.uT.value + (e.dt || 0);
      const mat = maille.material, tr = U.uFondu.value < 0.999; if (mat.transparent !== tr) mat.transparent = tr;   // pas de recompilation : seul le mélange change
      m1.copy(local.matrixWorld).invert();
      const camera = e.camera || e.cam;
      if (camera.isCamera) cam.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(m1); else cam.copy(e.cam).applyMatrix4(m1);
      const C = camera.isCamera ? camera : M.camera;
      U.uCam.value.copy(cam);
      local.getWorldQuaternion(q1).invert();
      U.uSoleil.value.copy(e.soleil).applyQuaternion(q1).normalize();
      const l1 = e.lumieres?.[0], l2 = e.lumieres?.[1];
      if (l1) U.uTeinte1.value.set(l1.couleur.r, l1.couleur.g, l1.couleur.b).multiplyScalar(l1.force ?? 1);
      if (l2) { U.uSol2.value.copy(l2.direction).applyQuaternion(q1).normalize(); U.uTeinte2.value.set(l2.couleur.r, l2.couleur.g, l2.couleur.b).multiplyScalar(l2.force ?? 1); } else U.uTeinte2.value.set(0, 0, 0);
      const L = cam.length();
      suivreEncarts(cam, L, e.dt || 0.016);
      // tuiles visibles, de la plus proche à la plus lointaine
      // la finesse suit un budget de triangles (2 304 par tuile) : 175 000 au palier tablette, 275 000 d'ordinaire, 480 000 au mieux
      const but = Math.round((e.qualite === "tablet" ? 76 : e.qualite === "high" ? 208 : 120) * finesse), haute = e.qualite === "high" ? 3 : 2.7;
      if (M.tuiles > but) coupe = Math.max(1.05, coupe * (M.tuiles > but * 1.25 ? 0.93 : 0.985)); else if (M.tuiles < but * 0.88 && coupe < haute) coupe = Math.min(haute, coupe * 1.01);
      U.uCoupe.value = coupe;
      if (!racines) { racines = [0, 1, 2, 3, 4, 5].map((f) => noeud(f, 0, -1, -1, 2)); }
      relief = (o.hautMax ?? o.rayonM * 0.0014) * exag / o.rayonM;
      cone.setFromProjectionMatrix(m2.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse).multiply(local.matrixWorld));
      cone.planes[4].constant = 1e9;                               // le plan proche ou lointain ne retire aucune tuile
      cone.planes[5].constant = 1e9;
      vues.length = loins.length = ordre.length = 0;
      const horizon = Math.acos(Math.min(1, 0.985 / L)) + Math.acos(1 / (1 + relief));
      for (const r of racines) visiter(r, L, horizon);
      ordre.sort((a, b) => loins[a] - loins[b]);
      let k = 0;
      for (const i of ordre) { const n = vues[i], d = (n.d ??= decrire(n)); inst.set(d, k); inst[k + 16] = d[12] - cam.x; inst[k + 17] = d[13] - cam.y; inst[k + 18] = d[14] - cam.z; k += PAS; }
      M.tuiles = geo.instanceCount = ordre.length; buf.clearUpdateRanges(); if (k) buf.addUpdateRange(0, k); buf.needsUpdate = true;
      poser(e, L);
      M.suite?.(e, cam, L);
    }

    function poser(e, L) {
      if (!poses.length) return;
      const haut = pxParRayon(e, L);                                 // pixels par rayon, à la distance 1
      const cx = cam.z, cy = cam.y, cz = -cam.x;                     // caméra, repère du corps
      for (const p of poses) {
        if (!p.fait) {
          p.fait = true; p.sol = M.position(p.lat, p.lon, p.altitude || 0, new THREE.Vector3()); p.verticale = GLOBE.direction(p.lat, p.lon);
          const est = v1.set(-Math.sin(p.lon * D2R), 0, -Math.cos(p.lon * D2R)), nord = v2.crossVectors(p.verticale, est);
          p.porte.quaternion.setFromRotationMatrix(m1.makeBasis(est, p.verticale, nord.negate())).multiply(q1.setFromAxisAngle(v2.set(0, 1, 0), -(p.cap || 0) * D2R));
          p.porte.position.copy(p.sol);
        }
        const dx = cx - p.sol.x, dy = cy - p.sol.y, dz = cz - p.sol.z, d = Math.hypot(dx, dy, dz), pres = p.pres ?? 0.5;
        const vu = (dx * p.verticale.x + dy * p.verticale.y + dz * p.verticale.z) / d;
        const a = Math.min(1, Math.max(0, (pres - (d - 0)) / (pres * 0.35))) * (vu > 0.02 ? 1 : 0);
        p.porte.visible = a > 0.01; if (!p.porte.visible) continue;
        const T = p.taille || 5, s = Math.max((p.vuPx ?? 46) * d / haut / T, 1 / o.rayonM) * (e.fondu ?? 1) * a * (2 - a);
        p.porte.scale.setScalar(s);
        if (p.objet) { const w = p.objet.userData.soleilLocal || (p.objet.userData.soleilLocal = new THREE.Vector3()); w.copy(e.soleil).applyQuaternion(p.porte.getWorldQuaternion(q1).invert()); }
      }
    }
    groupe.visible = false;
    return M;
  }

  /* programmes compilés sans figer, dans une cible semblable à celle de la scène */
  async function compiler(objet) {
    if (!rendu || !rendu.compileAsync) return;
    const cible = new THREE.WebGLRenderTarget(4, 4), avant = rendu.getRenderTarget(), vu = objet.visible, c = new THREE.PerspectiveCamera(), s = new THREE.Scene(), pere = objet.parent;
    objet.visible = true;
    const copie = new THREE.Group(); objet.traverse((x) => { if (x.material) { const m = new THREE.Mesh(x.geometry, x.material); copie.add(m); } }); s.add(copie);
    let p;
    try { rendu.setRenderTarget(cible); p = rendu.compileAsync(s, c); } finally { rendu.setRenderTarget(avant); objet.visible = vu; }
    await Promise.race([p, new Promise((ok) => setTimeout(ok, 6000))]).catch(() => {});
    cible.dispose();
  }

  /* carte plate d'un astre inventé, par les mêmes fonctions que son terrain : la version lointaine. Ligne 0 = pôle Nord, colonne 0 = 180° O.
     Rend { l, h, couleur (RVBA, alpha = masque), normale (RVBA, repère du corps, alpha = creux) }. */
  async function carte(o) {
    const l = o.l || 512, h = l / 2, m = 16, d = 360 / l * m, F = o.fabrique;
    const s = await demander({ fabrique: { hauteur: String(F.hauteur), couleur: F.couleur && String(F.couleur) }, params: F.params, n: l,
      rect: { lon0: -180 - d, lon1: 180 + d, lat0: -90 - d / 2, lat1: 90 + d / 2 }, rayonM: o.rayonM, exageration: o.exageration ?? 20, souplesse: o.souplesse ?? 0.45,
      plancher: o.plancher, creux: o.creux ?? o.rayonM * 0.0002, maille: l, rayonFlou: Math.max(2, Math.min(7, Math.round(0.006 * l / 6.28))) });
    const C = new Uint8Array(l * h * 4), N = new Uint8Array(l * h * 4), c = s.couleurs, n = s.normales, L = l * 4;
    for (let y = 0; y < h; y++) for (let x = 0; x < L; x += 4) {
      const i = y * 2 * L + x, j = i + L, k = y * L + x;
      for (let q = 0; q < 4; q++) C[k + q] = (c[i + q] + c[j + q] + 1) >> 1;
      N[k] = (n[i + 2] + n[j + 2] + 1) >> 1; N[k + 1] = (n[i + 1] + n[j + 1] + 1) >> 1; N[k + 2] = 255 - ((n[i] + n[j]) >> 1); N[k + 3] = (n[i + 3] + n[j + 3] + 1) >> 1;
    }
    return { l, h, couleur: C, normale: N };
  }

  const avantBranchement = new Map(), offrir = GLOBE.offrir;
  GLOBE.offrir = (id, m) => { offrir.call(GLOBE, id, m); if (avantBranchement.has(id) && m.reperes) { m.reperes(avantBranchement.get(id)); avantBranchement.delete(id); } };
  Object.assign(GLOBE, {
    terrain, pxParRayon, carte, brancher, texture, demander, lireGrain, compiler,
    direction(lat, lon, v = new THREE.Vector3()) { const c = Math.cos(lat * D2R); return v.set(c * Math.cos(lon * D2R), Math.sin(lat * D2R), -c * Math.sin(lon * D2R)); },
    reperes(id, liste) { const m = GLOBE.de(id); if (m?.reperes) return m.reperes(liste); avantBranchement.set(id, liste); return liste; },
  });
})();

/* ═════════════════════════════ La Terre et la Lune ═════════════════════════════
   GLOBE_TERRE.regler({ relief: 45, nuages: true, noms: true, villes: true }) ; GLOBE_LUNE.regler({ relief }).
   Données : asteria-globe-donnees-terre.js, -encarts.js (douze régions fines et les noms, après), -lune.js. */
const [GLOBE_TERRE, GLOBE_LUNE] = (() => {
  "use strict";
  const charger = (f) => typeof chargerDonnees === "function" ? chargerDonnees(f) : new Promise((ok, non) => { const s = document.createElement("script"); s.src = f; s.onload = ok; s.onerror = () => non(new Error(f)); document.head.append(s); });
  const D2R = Math.PI / 180, reglages = { nuages: true, noms: true, villes: true };
  const U = { uHiver: { value: 0.5 }, uSN: { value: 1 }, uTourN: { value: new THREE.Vector2(1, 0) }, uVoile: { value: 1 }, uLampes: { value: 1 }, uFin: { value: 720 } };

  const HASARD = `
float hz(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;return float(n)*(1./4294967295.);}`;
  const NUAGE = `
vec3 tourN(vec3 d){return vec3(d.x*uTourN.x-d.z*uTourN.y,d.y,d.x*uTourN.y+d.z*uTourN.x);}`;
  const terre = GLOBE.terrain({
    id: "earth", rayonM: 6371000, exageration: 45, souplesse: 0.4, plancher: 0, creux: 700, exposition: 0.56,
    donnees: () => (GLOBE.donnees.earth?.faces ? Promise.resolve() : charger("asteria-globe-donnees-terre.js")).then(() => GLOBE.donnees.earth),
    grain: { genre: "bruit", force: 0.1 }, encarts: { places: 2 },
    air: { couleur: [0.23, 0.48, 1], soir: [1, 0.42, 0.16], epaisseur: 0.0085, force: 1.25, brume: 0.42 },
    ambiance: [0.29, 0.34, 0.42], nuit: [0.012, 0.018, 0.034],
    uniformes: U,
    glsl: {
      entete: HASARD + NUAGE,
      matiere: `
  float pas=mix(6200.,uFin,w),rive=(masque*255.-128.)/16.*pas;
  float lr=max(fp*6371000.*.6,40.),sol=smoothstep(-lr,lr,rive+rug*pas*.45);
  float gn=clamp(rug,-1.,1.);
  // neige de l'hiver, posée d'abord sur les hauteurs
  float hiv=N.y>0.?uHiver:1.-uHiver,ng=texture(uNeige,N).r*hiv,nv=smoothstep(.30,.62,ng+gn*.10+creux*.10-pente*.25);
  float brillant=smoothstep(.45,.7,min(alb.r,alb.b));
  // terres : matière sèche, plus claire sur les crêtes, plus sombre au creux des vallées
  vec3 te=alb*(1.+gn*.34*(1.-brillant))*(1.+creux*(creux>0.?.55:.42)*(1.-brillant));
  te=mix(te,vec3(.205,.165,.125)*(1.+gn*.6),smoothstep(.40,.80,pente)*(1.-brillant)*(.15+.45*smoothstep(700.,2000.,haut)));
  te=mix(te,vec3(.46,.37,.23),(1.-smoothstep(200.,1500.,rive))*(1.-smoothstep(150.,400.,haut))*.55*(1.-smoothstep(.0012,.004,fp)));
  te=mix(vec3(dot(te,vec3(.3,.59,.11))),te,.87);
  // la Terre entière : les déserts, très clairs dans la carte, sont un peu rabattus
  te*=1.-.24*smoothstep(.16,.40,te.r)*smoothstep(1.1,1.5,te.r/max(te.b,.01))*(1.-brillant)*smoothstep(.0002,.0016,fp);
  te=mix(te,vec3(.80,.84,.90)*(1.+gn*.06),nv);
  // mers : fond lu à travers l'eau, houle fine, écume au rivage
  vec3 me=alb*(1.+gn*.05)*(1.-.28*smoothstep(.12,.45,alb.g));
  float gel=smoothstep(.45,.7,min(alb.r,alb.b));
  me=mix(me,vec3(.70,.78,.85)*(1.+gn*.2),nv);
  me+=vec3(.34,.40,.40)*(1.-smoothstep(0.,900.+lr,-rive))*smoothstep(.02,.35,gn+.12*sin(uT*.7+rug*9.))*clamp(1500./lr,0.,1.);
  alb=mix(me,te,sol);
  n=normalize(mix(normalize(N+(n-N)*.16),n,max(sol,max(nv,gel)*.4)));
  eclat=(1.-sol)*(1.-max(nv,gel));mat=.23+.10*smoothstep(.0005,.004,fp);
  // ombre des nuages
  if(mu>.05&&uVoile>.02){vec3 st=S-N*mu;alb*=1.-.55*uVoile*smoothstep(.05,.2,mu)*smoothstep(.25,.9,textureLod(uNuages,tourN(normalize(N+st*.011/max(mu,.25))),log2(max(fp*512.,1.))).r);}
  // villes, allumées une à une au crépuscule
  float nuit=smoothstep(.05,-.10,mu);
  if(mu<.05&&uLampes>0.){
    float v=texture(uVilles,N).r;v*=smoothstep(-.4,.3,rive/pas+.4);
    if(v>.012){
      vec3 am=vec3(0.);
      for(int k=0;k<2;k++){
        float fq=k==0?1500.:6000.;vec3 p=N*fq,c=floor(p);float r1=hz(c+17.),r2=hz(c+53.),r3=hz(c+91.);
        vec3 q=p-c-(vec3(.1)+.8*vec3(r1,fract(r2*7.31),fract(r3*5.17)));q-=N*dot(q,N);
        float pied=fp*fq,ra=.09+.12*r2*r2,dx=max(ra,pied*.6),on=step(r3,pow(v,1.1)*1.25)*smoothstep(.0,-.05,mu-(r2-.5)*.08);
        vec3 te2=mix(vec3(1.,.50,.16),vec3(1.,.82,.58),r1*r1);
        am+=mix(te2*exp(-dot(q,q)/(dx*dx))*(ra*ra)/(dx*dx)*on*(.3+1.7*r1)*(k==0?5.:3.2),vec3(1.,.62,.26)*v*.10*nuit,smoothstep(.35,.9,pied));
      }
      emi+=(am+vec3(1.,.56,.2)*(v*v*1.1+.05*v)*nuit)*uLampes;
    }
  }`,
    },
    objets(M) { nuages(M); },
  });

  /* nuages : une image satellite réelle (cube 1024), déchirée de près par le grain ; ils s'écartent quand on descend vers le relief */
  function nuages(M) {
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: M.uniformes, transparent: true, depthWrite: false, side: THREE.FrontSide,
      vertexShader: "out vec3 vN;out vec3 vRel;uniform vec3 uCam;void main(){vN=normalize(position);vRel=position-uCam;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*vRel,1.);}",
      fragmentShader: `precision highp float;precision mediump samplerCube;precision mediump sampler3D;in vec3 vN,vRel;out vec4 sortie;
uniform samplerCube uNuages;uniform sampler3D uGrain;uniform vec3 uSoleil,uAir,uAirSoir,uTeinte1;uniform vec2 uTourN;uniform float uVoile,uFondu,uExpo;
vec3 enAffichage(vec3 c){c=max(c,0.);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
${NUAGE}
vec4 lireGrain(vec3 q,float b){return textureLod(uGrain,q*exp2(b)/128.+fract(b*vec3(.37,.61,.83)),0.);}
void main(){
  vec3 N=normalize(vN),V=-normalize(vRel),S=uSoleil;float mu=dot(N,S),vx=max(dot(N,V),0.);
  vec3 q=tourN(N);float c=texture(uNuages,q).r;
  if(c<.03)discard;
  float fp=max(length(fwidth(vN)),1e-7),L=log2(1./(fp*1.6)),b=floor(L),t=L-b,pr=smoothstep(.0028,.0008,fp);
  float g=0.;
  if(pr>0.){vec4 g1=lireGrain(q,b),g2=lireGrain(q,b-1.);float g3=lireGrain(q,b-2.).r;g=((g1.r-.5)*t+(g2.r-.5)+(g3-.5)*(1.-t)*1.4)*pr;}
  // relief des nuages : la densité un peu plus loin vers le Soleil fait l'ombre
  vec3 st=S-N*mu;float o=texture(uNuages,tourN(normalize(N+st*.0045))).r;
  float ec=(1.-uVoile)*.55,d=smoothstep(.08+ec,.78+ec*.7,c+g*.75*(1.-c*.5)),omb=clamp(1.-(o-c*.6)*.75+(c-o)*.9,.42,1.12);
  float jour=smoothstep(-.12,.22,mu);
  vec3 so=mix(vec3(1.,.52,.28),vec3(1.,.985,.96),smoothstep(.0,.30,mu));
  vec3 col=vec3(.86,.89,.93)*(so*uTeinte1*(max(mu,0.)*.82+.18*jour)*omb*(1.+g*.35)*2.1+vec3(.17,.22,.32)*jour)+vec3(.012,.016,.028);
  col=mix(col,mix(uAirSoir,uAir,smoothstep(-.02,.32,mu))*jour*.8,.55*pow(1.-vx,4.));
  sortie=vec4(enAffichage(col*uExpo),d*(.94-.25*(1.-d))*min(1.,uVoile*1.6)*uFondu*smoothstep(.0,.10,vx));
}`,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(1.0105, 128, 64), m); s.renderOrder = 2; s.frustumCulled = false; s.name = "nuages"; M.local.add(s); M.nuages = s;
    const oubli = M.surOubli; M.surOubli = () => { M.local.remove(s); s.geometry.dispose(); m.dispose(); oubli?.(); };
  }

  /* noms : quinze au plus, de près seulement, posés en transparence ; du plus connu au plus petit */
  const noms = (() => {
    const g = new THREE.Group(), cache = new Map(), actifs = new Map(); let liste = null, attente = 0; g.name = "noms";
    const GENRE = { mer: ["italic 500 26px Georgia, serif", "rgba(196,226,240,.92)"], mont: ["600 21px Georgia, serif", "rgba(255,240,214,.94)"], region: ["italic 500 22px Georgia, serif", "rgba(246,226,186,.9)"], iles: ["italic 500 22px Georgia, serif", "rgba(222,236,232,.92)"], sommet: ["500 20px system-ui, sans-serif", "rgba(255,255,255,.95)"], ville: ["500 20px system-ui, sans-serif", "rgba(255,255,255,.92)"] };
    function image(n) {
      let t = cache.get(n); if (t) { cache.delete(n); cache.set(n, t); return t; }
      const [nom, , , , genre] = n, [police, teinte] = GENRE[genre] || GENRE.ville, c = document.createElement("canvas"), x = c.getContext("2d"), texte = genre === "mont" ? nom.toUpperCase() : (genre === "ville" ? "• " : genre === "sommet" ? "▲ " : "") + nom;
      x.font = police; if ("letterSpacing" in x) x.letterSpacing = genre === "mont" ? "3px" : genre === "mer" ? "2px" : "0px";
      c.width = Math.min(1024, Math.ceil(x.measureText(texte).width) + 20); c.height = 40;
      x.font = police; if ("letterSpacing" in x) x.letterSpacing = genre === "mont" ? "3px" : genre === "mer" ? "2px" : "0px";
      x.textBaseline = "middle"; x.shadowColor = "rgba(0,8,18,.95)"; x.shadowBlur = 6; x.fillStyle = teinte; x.fillText(texte, 10, 20); x.fillText(texte, 10, 20);
      const T = new THREE.CanvasTexture(c); T.generateMipmaps = false; T.minFilter = THREE.LinearFilter; t = { T, l: c.width, h: 40, gauche: genre === "ville" || genre === "sommet" };
      cache.set(n, t);
      if (cache.size > 60) for (const [k, v] of cache) { if (!actifs.has(k)) { v.T.dispose(); cache.delete(k); break; } }
      return t;
    }
    const v = new THREE.Vector3(), w = new THREE.Vector3(), p = new THREE.Vector3(), tailleEcran = new THREE.Vector2();
    const o = new THREE.Vector3();
    const cache3 = (M, cam) => { for (const k of [0.06, 0.13, 0.22, 0.35, 0.5]) { o.set(cam.z, cam.y, -cam.x).lerp(p, 1 - k); const l = o.length(); if (l < 1 + M.hauteur(o.divideScalar(l)) - 0.0015) return true; } return false; };
    return {
      groupe: g,
      suivre(M, e, cam, L) {
        liste = liste || GLOBE.donnees.earth?.noms || null;
        const alt = e.altitude ?? L - 1, C = e.camera; g.visible = !!(reglages.noms && liste && C && alt < 1.1); if (!g.visible) return;
        const kx = GLOBE.pxParRayon(e, L), C5 = e.renderer ? e.renderer.getSize(tailleEcran) : tailleEcran.set(e.largeur || 1280, e.hauteur || 720), larg = C5.x, haut = C5.y;
        const place = (n) => { M.position(n[1], n[2], n[4] === "mer" ? 0 : 300, p); w.set(cam.z, cam.y, -cam.x).sub(p); const d = w.length(); return [w.dot(v.copy(p).normalize()) / d, d]; };
        if ((attente -= e.dt || 0.016) < 0) {
          attente = 0.35; const rang = alt > 0.55 ? 0 : alt > 0.3 ? 1 : alt > 0.17 ? 2 : alt > 0.1 ? 4 : 6, prises = [], garde = new Set();
          for (const n of liste) {
            if (garde.size >= 15) break;
            if (n[3] > rang || (n[4] === "ville" && alt > 0.42)) continue;
            const [vu, d] = place(n); if (vu < 0.22 || d > 1.6) continue;
            if (alt < 0.5 && cache3(M, cam)) continue;             // derrière une montagne
            v.copy(p).applyMatrix4(M.objet.matrixWorld).project(C); if (Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.92 || v.z > 1) continue;
            const X = v.x * larg / 2, Y = v.y * haut / 2, im = n[0].length * 5.2 + 24; if (prises.some((q) => Math.abs(q[0] - X) < (q[2] + im) * 0.62 && Math.abs(q[1] - Y) < 24)) continue;
            prises.push([X, Y, im]); garde.add(n);
          }
          for (const n of garde) if (!actifs.has(n)) { const t = image(n), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t.T, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); s.center.set(t.gauche ? 8 / t.l : 0.5, t.gauche ? 0.5 : 0.5); s.renderOrder = 6; s.userData.t = t; g.add(s); actifs.set(n, s); }
          for (const [n, s] of actifs) s.userData.but = garde.has(n) ? 0.9 : 0;
        }
        for (const [n, s] of actifs) {
          const [vu, d] = place(n), t = s.userData.t, k = 0.62 * d / kx, m = s.material;
          m.opacity += Math.max(-0.06, Math.min(0.06, s.userData.but * Math.min(1, Math.max(0, (vu - 0.14) * 9)) * (e.fondu ?? 1) - m.opacity));
          if (m.opacity <= 0.01 && !s.userData.but) { g.remove(s); m.dispose(); actifs.delete(n); continue; }
          s.position.copy(p); s.scale.set(t.l * k, t.h * k, 1);
        }
      },
      vider() { for (const [n, s] of actifs) { g.remove(s); s.material.dispose(); } actifs.clear(); for (const t of cache.values()) t.T.dispose(); cache.clear(); liste = null; },
    };
  })();
  terre.objet.add(noms.groupe);

  let encartsDemandes = false;
  terre.suite = (e, cam, L) => {
    const alt = Math.max(0, L - 1), j = e.date ? (Date.UTC(e.date.getUTCFullYear(), e.date.getUTCMonth(), e.date.getUTCDate()) - Date.UTC(e.date.getUTCFullYear(), 0, 1)) / 864e5 : 172;
    U.uHiver.value = 0.5 + 0.5 * Math.cos((j - 32) / 365.25 * 2 * Math.PI);
    const a = -(e.t || 0) * 0.0006; U.uTourN.value.set(Math.cos(a), Math.sin(a));
    const v = Math.min(1, Math.max(0, (alt - 0.09) / 0.55)); U.uVoile.value = reglages.nuages ? v * v * (3 - 2 * v) : 0;
    if (terre.nuages) terre.nuages.visible = U.uVoile.value > 0.02;
    U.uLampes.value = reglages.villes ? 1 : 0;
    if (!encartsDemandes && !GLOBE.donnees.earth.encarts) { encartsDemandes = true; charger("asteria-globe-donnees-encarts.js").catch((x) => console.warn("[globe] encarts : " + x.message)); }
    noms.suivre(terre, e, cam, L);
  };
  const oubliT = terre.oublier; terre.oublier = () => { oubliT(); noms.vider(); };
  const reglerT = terre.regler; terre.regler = (r) => { Object.assign(reglages, r); reglerT(r.relief !== undefined ? { ...r, exageration: r.relief } : r); };
  terre.brancher = GLOBE.brancher;

  /* La Lune : poudre sans air, clair de Terre sur la face visible (longitude 0 regarde la Terre) */
  const lune = GLOBE.terrain({
    id: "moon", rayonM: 1737400, exageration: 4.5, souplesse: 0.5, creux: 500, exposition: 0.44, ombre: 0.8, photometrie: "poudre",
    donnees: () => (GLOBE.donnees.moon?.faces ? Promise.resolve() : charger("asteria-globe-donnees-lune.js")).then(() => GLOBE.donnees.moon),
    grain: { genre: "crateres", force: 0.26 }, ambiance: [0.05, 0.05, 0.054], nuit: [0.0022, 0.0024, 0.003],
    glsl: { matiere: `
  float lu=dot(alb,vec3(.3,.59,.11));float au=smoothstep(.0008,.0030,fp);float mr=1.-smoothstep(.06,.34,lu);alb=max(lu*vec3(1.035,1.,.95)+(alb-lu)*.85*au,0.)*mix(1.12,mix(1.3,.72,au),mr);   // de près : gris à peine chaud, mers relevées
  alb*=(1.+rug*(.36+.26*mr*(1.-au)))*(1.+creux*.22);
  n=normalize(n+(n-N)*.45*mr*(1.-au));
  // clair de Terre : la Terre est pleine quand la Lune est nouvelle
  emi+=alb*vec3(.055,.078,.115)*max(dot(n,vec3(0.,0.,1.))*.85+.15,0.)*(.5-.5*S.z);` },
  });
  const reglerL = lune.regler; lune.regler = (r) => reglerL(r.relief !== undefined ? { ...r, exageration: r.relief } : r);
  GLOBE.offrir("earth", terre); GLOBE.offrir("moon", lune);
  return [terre, lune];
})();
