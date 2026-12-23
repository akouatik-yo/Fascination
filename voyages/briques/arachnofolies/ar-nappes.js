'use strict';
/* Arachnofolies — toiles non orbiculaires (1/2) : ar-nappes.js
   ARN     : outils communs aux scènes de nappes et de terriers (caméra 3D en orbite, lumière rasante,
             lots de fils sous le pixel éclairés à la Kajiya-Kay, rosée en sprites, membrane vibrante,
             araignée articulée générique, insectes, bruyère et herbes, fonds).
   NAPPES  : agélène à labyrinthe (Agelena labyrinthica) et linyphie triangulaire (Linyphia triangularis).
   Unités : millimètres réels ; y vers le haut ; la caméra regarde vers +z par défaut.
   Scripts classiques ; tout est enfermé dans des IIFE pour ne rien partager avec le moteur orbiculaire.
   ar-terriers.js dépend de ce fichier (ARN). */

const ARN = (() => {
  const TAU = Math.PI * 2, PI = Math.PI;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ── Hasard reproductible et bruit ────────────────────────────────
  function alea(seed) {
    let a = seed >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function gauss(R) { let u = 0; while (!u) u = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * R()); }
  function h2(i, j) { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }
  function bruit2(x, y) {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(h2(i, j), h2(i + 1, j), ux), lerp(h2(i, j + 1), h2(i + 1, j + 1), ux), uy) * 2 - 1;
  }
  // vent : champ lent + rafales (renvoie une force horizontale en x et z, unité arbitraire ~[-1,1])
  function vent(t, x, z, force) {
    const g = 0.55 + 0.45 * bruit2(t * 0.13, 7.1);
    return [force * g * (0.6 * bruit2(x * 0.004 + t * 0.35, z * 0.004) + 0.4 * Math.sin(t * 1.7 + x * 0.01)),
            force * g * 0.6 * bruit2(z * 0.004 - t * 0.3, x * 0.004 + 3.3)];
  }

  // ── Vecteurs (petits tableaux ; hors boucles chaudes) ────────────
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: a => Math.hypot(a[0], a[1], a[2]),
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    madd: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  };

  // ── Caméra en orbite (sténopé) ───────────────────────────────────
  class Camera {
    constructor() {
      this.w = 1; this.h = 1; this.dpr = 1; this.fov = 40;
      this.cible = [0, 0, 0]; this.lacet = 0; this.tangage = 0.5; this.dist = 400;
      this.p = [0, 0, -400]; this.r = [1, 0, 0]; this.u = [0, 1, 0]; this.f = [0, 0, 1]; this.F = 1;
      this.version = 0; this.o = { x: 0, y: 0, s: 1, z: 1, ok: true };
    }
    taille(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.maj(); }
    orbite(cible, lacet, tangage, dist, fov) {
      this.cible = cible.slice(); this.lacet = lacet; this.tangage = tangage; this.dist = dist; if (fov) this.fov = fov; this.maj();
    }
    maj() {
      const cp = Math.cos(this.tangage), sp = Math.sin(this.tangage), cy = Math.cos(this.lacet), sy = Math.sin(this.lacet);
      // la caméra recule de dist dans la direction opposée à son regard
      const f = [sy * cp, -sp, cy * cp];
      this.p = [this.cible[0] - f[0] * this.dist, this.cible[1] - f[1] * this.dist, this.cible[2] - f[2] * this.dist];
      this.f = f; this.r = V.norm(V.cross([0, 1, 0], f)); this.u = V.cross(f, this.r);
      this.F = Math.min(this.w, this.h) * 0.5 / Math.tan(this.fov * PI / 360);
      this.version++;
    }
    // projection en pixels CSS ; o.s = pixels par millimètre à cette profondeur
    proj(x, y, z, o) {
      o = o || this.o;
      const dx = x - this.p[0], dy = y - this.p[1], dz = z - this.p[2], f = this.f, r = this.r, u = this.u;
      const z0 = dx * f[0] + dy * f[1] + dz * f[2], zc = Math.max(2, z0);
      // derrière l'œil : ok = false, mais des coordonnées toujours finies (aucun dégradé non fini)
      const s = this.F / zc;
      o.x = this.w * 0.5 + (dx * r[0] + dy * r[1] + dz * r[2]) * s;
      o.y = this.h * 0.5 - (dx * u[0] + dy * u[1] + dz * u[2]) * s;
      o.s = s; o.z = z0; o.ok = z0 >= 2; return o;
    }
    rayon(sx, sy) {
      const a = (sx - this.w * 0.5) / this.F, b = -(sy - this.h * 0.5) / this.F;
      return V.norm([this.f[0] + this.r[0] * a + this.u[0] * b, this.f[1] + this.r[1] * a + this.u[1] * b, this.f[2] + this.r[2] * a + this.u[2] * b]);
    }
  }

  // Gestes de caméra communs : glisser = tourner (bornes), pincer / molette = rapprocher, toucher bref = action.
  class Gestes {
    constructor(cam, bornes, onTap) {
      this.cam = cam; this.b = bornes; this.onTap = onTap; this.pts = new Map(); this.moved = 0; this.span = 0; this.t0 = 0;
      this.vise = { lacet: cam.lacet, tangage: cam.tangage, dist: cam.dist };
    }
    viser(lacet, tangage, dist) { this.vise = { lacet, tangage, dist }; }
    down(id, x, y, ts) {
      this.pts.set(id, { x, y }); this.moved = 0; this.t0 = ts ?? performance.now();
      if (this.pts.size === 2) { const [a, b] = this.pts.values(); this.span = Math.hypot(a.x - b.x, a.y - b.y) || 1; }
    }
    move(id, x, y) {
      const p = this.pts.get(id); if (!p) return;
      const dx = x - p.x, dy = y - p.y; p.x = x; p.y = y; this.moved += Math.abs(dx) + Math.abs(dy);
      const b = this.b, v = this.vise;
      if (this.pts.size >= 2) {
        const [a, c] = this.pts.values(), s = Math.hypot(a.x - c.x, a.y - c.y) || 1;
        v.dist = clamp(v.dist * this.span / s, b.dmin, b.dmax); this.span = s; return;
      }
      if (this.moved > 8) {
        v.lacet = clamp(v.lacet - dx * 0.004, b.lmin, b.lmax);
        v.tangage = clamp(v.tangage + dy * 0.003, b.tmin, b.tmax);
      }
    }
    up(id, x, y, ts) {
      const had = this.pts.has(id); this.pts.delete(id);
      if (had && this.pts.size === 0 && this.moved < 10 && (ts ?? performance.now()) - this.t0 < 600 && this.onTap) this.onTap(x, y);
    }
    roue(dy) { const b = this.b; this.vise.dist = clamp(this.vise.dist * Math.exp(dy * 0.0012), b.dmin, b.dmax); }
    pas(dt, cible) {
      const k = 1 - Math.exp(-dt * 6), c = this.cam, v = this.vise;
      const nl = lerp(c.lacet, v.lacet, k), nt = lerp(c.tangage, v.tangage, k), nd = lerp(c.dist, v.dist, k);
      const moved = Math.abs(nl - c.lacet) + Math.abs(nt - c.tangage) + Math.abs(nd - c.dist) / c.dist;
      if (moved > 2e-5 || cible) { c.orbite(cible || c.cible, nl, nt, nd); }
    }
  }

  // ── Lumière : soleil rasant derrière la scène (contre-jour) ou lune ─
  const Lumiere = {
    creer(dir, nuit) { const L = V.norm(dir); return { L, nuit: !!nuit, sx: 0, sy: 0, vis: false }; },
    // position du soleil à l'écran (pour le halo du fond)
    ecran(lum, cam) {
      const far = 6000, p = cam.proj(cam.p[0] + lum.L[0] * far, cam.p[1] + lum.L[1] * far, cam.p[2] + lum.L[2] * far, {});
      lum.vis = p.ok; lum.sx = p.ok ? p.x : cam.w * 0.8; lum.sy = p.ok ? p.y : -cam.h * 0.2;
    }
  };
  // éclat d'un fil (cylindre fin) : cône de diffusion + diffusion avant ; t = tangente unitaire, v = vers l'œil
  function eclatFil(tx, ty, tz, vx, vy, vz, L, net) {
    const tl = tx * L[0] + ty * L[1] + tz * L[2], tv = tx * vx + ty * vy + tz * vz;
    const cone = tl + tv, glint = Math.exp(-cone * cone * (net || 60));
    const fw = Math.max(0, -(L[0] * vx + L[1] * vy + L[2] * vz));
    const sinTL = Math.sqrt(Math.max(0, 1 - tl * tl));
    return 0.16 + 0.22 * sinTL + glint * (0.35 + 1.3 * fw * fw * fw) + 0.25 * fw * fw;
  }

  // ── Lots de fils : segments regroupés par niveau de brillance, un trait par niveau ─
  class LotFils {
    constructor(niveaux) { this.n = niveaux || 12; this.buf = []; this.cnt = new Int32Array(this.n); for (let i = 0; i < this.n; i++) this.buf.push(new Float32Array(4096)); }
    vider() { this.cnt.fill(0); }
    ajouter(x0, y0, x1, y1, b) {
      if (b <= 0.02) return;
      const i = Math.min(this.n - 1, (b * this.n) | 0); let a = this.buf[i], c = this.cnt[i];
      if (c * 4 + 4 > a.length) { const nb = new Float32Array(a.length * 2); nb.set(a); this.buf[i] = a = nb; }
      a[c * 4] = x0; a[c * 4 + 1] = y0; a[c * 4 + 2] = x1; a[c * 4 + 3] = y1; this.cnt[i] = c + 1;
    }
    // couleur(i) -> 'r,g,b' ; alpha(i) ; largeur en px CSS ; seuil : niveaux tracés en mode « lighter »
    tracer(ctx, couleur, alpha, largeur, seuil) {
      ctx.lineCap = 'round';
      for (let i = 0; i < this.n; i++) {
        const c = this.cnt[i]; if (!c) continue; const a = this.buf[i];
        ctx.globalCompositeOperation = i >= seuil ? 'lighter' : 'source-over';
        ctx.beginPath();
        for (let k = 0; k < c; k++) { const o = k * 4; ctx.moveTo(a[o], a[o + 1]); ctx.lineTo(a[o + 2], a[o + 3]); }
        ctx.strokeStyle = 'rgba(' + couleur(i) + ',' + alpha(i).toFixed(3) + ')';
        ctx.lineWidth = typeof largeur === 'function' ? largeur(i) : largeur; ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  // palette commune de la soie : argent froid -> or chaud (aube), argent bleuté (nuit)
  function couleurSoie(nuit) {
    return nuit ? (i, n) => { const k = i / (n - 1); return [Math.round(150 + 80 * k), Math.round(180 + 65 * k), 255].join(','); }
                : (i, n) => { const k = i / (n - 1); return [Math.round(205 + 50 * k), Math.round(220 + 22 * k - 10 * k * k), Math.round(215 - 40 * k)].join(','); };
  }

  // ── Sprites : goutte réfractive, scintillement, bokeh, halo ──────
  const sprites = {};
  function toile(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function preparerSprites() {
    if (sprites.ok) return sprites;
    // goutte en contre-jour : bord sombre (Fresnel), image renversée (clair en bas), point du soleil, petite caustique
    for (const nuit of [0, 1]) {
      const S = 64, c = toile(S, S), g = c.getContext('2d'), R = S / 2 - 1;
      g.translate(S / 2, S / 2);
      let gr = g.createLinearGradient(0, -R, 0, R);
      if (nuit) { gr.addColorStop(0, 'rgba(10,18,40,0.85)'); gr.addColorStop(0.55, 'rgba(40,70,120,0.7)'); gr.addColorStop(1, 'rgba(190,215,255,0.9)'); }
      else { gr.addColorStop(0, 'rgba(14,24,16,0.85)'); gr.addColorStop(0.5, 'rgba(70,82,44,0.7)'); gr.addColorStop(0.82, 'rgba(225,196,120,0.88)'); gr.addColorStop(1, 'rgba(255,246,214,0.95)'); }
      g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = gr; g.fill();
      gr = g.createRadialGradient(0, 0, R * 0.55, 0, 0, R);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.85, nuit ? 'rgba(4,8,20,0.35)' : 'rgba(10,14,6,0.4)'); gr.addColorStop(1, nuit ? 'rgba(150,190,255,0.5)' : 'rgba(255,240,200,0.55)');
      g.fillStyle = gr; g.fill();
      gr = g.createRadialGradient(-R * 0.32, -R * 0.38, 0, -R * 0.32, -R * 0.38, R * 0.3);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,250,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(-R * 0.32, -R * 0.38, R * 0.3, 0, TAU); g.fill();
      gr = g.createRadialGradient(R * 0.2, R * 0.55, 0, R * 0.2, R * 0.55, R * 0.35);
      gr.addColorStop(0, nuit ? 'rgba(220,235,255,0.7)' : 'rgba(255,250,225,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(R * 0.2, R * 0.55, R * 0.35, 0, TAU); g.fill();
      sprites[nuit ? 'goutteNuit' : 'goutte'] = c;
    }
    { // scintillement : étoile à quatre branches très fines + cœur
      const S = 64, c = toile(S, S), g = c.getContext('2d'); g.translate(S / 2, S / 2);
      let gr = g.createRadialGradient(0, 0, 0, 0, 0, S / 2);
      gr.addColorStop(0, 'rgba(255,255,245,1)'); gr.addColorStop(0.08, 'rgba(255,246,210,0.9)'); gr.addColorStop(0.25, 'rgba(255,220,150,0.25)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = gr; g.fillRect(-S / 2, -S / 2, S, S);
      g.globalCompositeOperation = 'lighter';
      for (const a of [0, PI / 2, PI / 4, -PI / 4]) {
        g.save(); g.rotate(a); const L = a % (PI / 2) ? S * 0.22 : S * 0.48;
        gr = g.createLinearGradient(-L, 0, L, 0); gr.addColorStop(0, 'rgba(255,240,200,0)'); gr.addColorStop(0.5, 'rgba(255,250,235,0.9)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
        g.fillStyle = gr; g.fillRect(-L, -0.7, 2 * L, 1.4); g.restore();
      }
      sprites.eclat = c;
    }
    { // halo doux (lucioles, soleil, araignée masquée)
      const S = 64, c = toile(S, S), g = c.getContext('2d');
      const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.45)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, S, S); sprites.halo = c;
    }
    { // disque de bokeh (goutte hors plan) : bord légèrement plus clair, hexagonal adouci
      const S = 64, c = toile(S, S), g = c.getContext('2d'); g.translate(S / 2, S / 2);
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.3; g.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); } g.closePath();
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, 'rgba(255,250,235,0.35)'); gr.addColorStop(0.8, 'rgba(255,248,230,0.5)'); gr.addColorStop(1, 'rgba(255,248,230,0.8)');
      g.fillStyle = gr; g.fill(); sprites.bokeh = c;
    }
    sprites.ok = true; return sprites;
  }

  // ── Rosée : tampon de gouttes projetées puis tracé groupé ─────────
  // chaque entrée : x, y (px CSS), r (px), b (brillance 0..1.5), e (scintillement 0..1), f (flou 0..1)
  class LotGouttes {
    constructor() { this.a = new Float32Array(6 * 4096); this.n = 0; }
    vider() { this.n = 0; }
    ajouter(x, y, r, b, e, f) {
      if (this.n * 6 + 6 > this.a.length) { const nb = new Float32Array(this.a.length * 2); nb.set(this.a); this.a = nb; }
      const o = this.n++ * 6, a = this.a; a[o] = x; a[o + 1] = y; a[o + 2] = r; a[o + 3] = b; a[o + 4] = e; a[o + 5] = f || 0;
    }
    tracer(ctx, nuit, eclats) {
      const S = preparerSprites(), sp = nuit ? S.goutteNuit : S.goutte, a = this.a, n = this.n;
      // 1) micro-perles : points groupés par brillance
      const lv = 6;
      for (let L = 0; L < lv; L++) {
        ctx.beginPath(); let any = false;
        for (let i = 0; i < n; i++) {
          const o = i * 6, r = a[o + 2]; if (r >= 1.1) continue;
          const b = Math.min(lv - 1, (a[o + 3] * lv / 1.5) | 0); if (b !== L) continue;
          const q = Math.max(0.45, r); ctx.rect(a[o] - q, a[o + 1] - q, 2 * q, 2 * q); any = true;
        }
        if (any) { ctx.fillStyle = nuit ? 'rgba(200,220,255,' + (0.18 + L * 0.13).toFixed(2) + ')' : 'rgba(255,246,222,' + (0.18 + L * 0.13).toFixed(2) + ')'; ctx.fill(); }
      }
      // 2) perles visibles : sprite réfractif (ou bokeh si hors plan)
      for (let i = 0; i < n; i++) {
        const o = i * 6, r = a[o + 2]; if (r < 1.1) continue;
        const f = a[o + 5];
        if (f > 0.35) { const R = r * (1 + f * 3); ctx.globalAlpha = clamp(0.5 * a[o + 3] / (1 + f * 2), 0.04, 0.6); ctx.drawImage(S.bokeh, a[o] - R, a[o + 1] - R, 2 * R, 2 * R); }
        else { ctx.globalAlpha = clamp(0.45 + a[o + 3] * 0.45, 0.2, 1); ctx.drawImage(sp, a[o] - r, a[o + 1] - r, 2 * r, 2 * r); }
      }
      ctx.globalAlpha = 1;
      // 3) scintillements
      if (eclats !== false) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < n; i++) {
          const o = i * 6, e = a[o + 4]; if (e < 0.04) continue;
          const R = (2.5 + a[o + 2] * 3.2) * (0.5 + e); ctx.globalAlpha = clamp(e, 0, 1);
          ctx.drawImage(S.eclat, a[o] - R, a[o + 1] - R, 2 * R, 2 * R);
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
    }
  }
  // scintillement d'une goutte : normale propre (n) qui se balance avec le fil
  function scintille(nx, ny, nz, L, vx, vy, vz, seuil) {
    const S = seuil || 0.985;
    // demi-vecteur entre soleil et œil, et voie réfractée (contre-jour)
    let hx = L[0] + vx, hy = L[1] + vy, hz = L[2] + vz; let hl = Math.hypot(hx, hy, hz) || 1;
    const a = (nx * hx + ny * hy + nz * hz) / hl;
    hx = vx - L[0] * 0.75; hy = vy - L[1] * 0.75; hz = vz - L[2] * 0.75; hl = Math.hypot(hx, hy, hz) || 1;
    const b = (nx * hx + ny * hy + nz * hz) / hl;
    const s = Math.max(a, b);
    return s > S ? Math.pow((s - S) / (1 - S), 2) : 0;
  }

  // ── Membrane vibrante (hauteur sur une grille) : ondes amorties dans une nappe tendue ─
  class Membrane {
    constructor(nu, nv, x0, z0, x1, z1, dedans, c, amort) {
      this.nu = nu; this.nv = nv; this.x0 = x0; this.z0 = z0; this.dx = (x1 - x0) / (nu - 1); this.dz = (z1 - z0) / (nv - 1);
      this.h = new Float32Array(nu * nv); this.v = new Float32Array(nu * nv); this.f = new Float32Array(nu * nv);
      this.fixe = new Uint8Array(nu * nv); this.c = c || 900; this.amort = amort || 5; this.energie = 0;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const x = x0 + i * this.dx, z = z0 + j * this.dz;
        this.fixe[j * nu + i] = (i === 0 || j === 0 || i === nu - 1 || j === nv - 1 || !dedans(x, z)) ? 1 : 0;
      }
    }
    pas(dt) {
      const n = Math.max(1, Math.ceil(dt * this.c * 1.6 / Math.min(this.dx, this.dz))), h = dt / n;
      const cx = this.c * this.c / (this.dx * this.dx), cz = this.c * this.c / (this.dz * this.dz), nu = this.nu, nv = this.nv;
      const H = this.h, Vv = this.v, F = this.f, X = this.fixe, damp = Math.exp(-this.amort * h);
      for (let s = 0; s < n; s++) {
        for (let j = 1; j < nv - 1; j++) for (let i = 1; i < nu - 1; i++) {
          const k = j * nu + i; if (X[k]) continue;
          const lap = cx * (H[k - 1] + H[k + 1] - 2 * H[k]) + cz * (H[k - nu] + H[k + nu] - 2 * H[k]);
          Vv[k] = (Vv[k] + (lap - 30 * H[k] + F[k]) * h) * damp;
        }
        let e = 0;
        for (let k = 0; k < H.length; k++) { if (X[k]) continue; H[k] += Vv[k] * h; e += Vv[k] * Vv[k]; }
        this.energie = e / H.length;
      }
      F.fill(0);
    }
    _ij(x, z) { return [(x - this.x0) / this.dx, (z - this.z0) / this.dz]; }
    // force verticale (mm/s²) répartie autour d'un point
    pousser(x, z, a, rayon) {
      const [fi, fj] = this._ij(x, z), rr = (rayon || 8) / this.dx, nu = this.nu;
      const i0 = Math.max(1, Math.floor(fi - rr * 2)), i1 = Math.min(nu - 2, Math.ceil(fi + rr * 2));
      const j0 = Math.max(1, Math.floor(fj - rr * 2)), j1 = Math.min(this.nv - 2, Math.ceil(fj + rr * 2));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const d2 = ((i - fi) ** 2 + (j - fj) ** 2) / (rr * rr); if (d2 > 4) continue; this.f[j * nu + i] += a * Math.exp(-d2);
      }
    }
    // impulsion de vitesse (mm/s)
    frapper(x, z, a, rayon) {
      const [fi, fj] = this._ij(x, z), rr = (rayon || 8) / this.dx, nu = this.nu;
      for (let j = Math.max(1, Math.floor(fj - rr * 2)); j <= Math.min(this.nv - 2, Math.ceil(fj + rr * 2)); j++)
        for (let i = Math.max(1, Math.floor(fi - rr * 2)); i <= Math.min(nu - 2, Math.ceil(fi + rr * 2)); i++) {
          const k = j * nu + i; if (this.fixe[k]) continue; const d2 = ((i - fi) ** 2 + (j - fj) ** 2) / (rr * rr); if (d2 < 4) this.v[k] += a * Math.exp(-d2);
        }
    }
    hauteur(x, z) {
      let fi = (x - this.x0) / this.dx, fj = (z - this.z0) / this.dz;
      if (fi < 0 || fj < 0 || fi >= this.nu - 1 || fj >= this.nv - 1) return 0;
      const i = fi | 0, j = fj | 0, u = fi - i, w = fj - j, k = j * this.nu + i, H = this.h;
      return (H[k] * (1 - u) + H[k + 1] * u) * (1 - w) + (H[k + this.nu] * (1 - u) + H[k + this.nu + 1] * u) * w;
    }
    vitesse(x, z) {
      let fi = (x - this.x0) / this.dx, fj = (z - this.z0) / this.dz;
      if (fi < 0 || fj < 0 || fi >= this.nu - 1 || fj >= this.nv - 1) return 0;
      return this.v[(Math.round(fj)) * this.nu + Math.round(fi)];
    }
  }

  // ── Araignée articulée générique (taille réelle, en mm) ──────────
  // Corps : céphalothorax + abdomen ellipsoïdes ; 8 pattes (fémur, tibia, métatarse) en cinématique inverse ;
  // marche en tétrapode alterné ; les pieds se posent par la fonction sol(x,y,z) fournie par la scène.
  const PAIRES = [{ ang: 0.55, port: 0.86 }, { ang: 1.18, port: 0.74 }, { ang: 1.95, port: 0.66 }, { ang: 2.55, port: 0.82 }];
  const MORPHOS = {
    agelene: { ceph: [5.6, 4.2, 2.6], abdo: [6.6, 4.0, 3.4], pattes: [17, 15.5, 14, 19.5], ep: 0.62, filieres: 1.8, cheliceres: 1.1,
      teinte: { ceph: [150, 112, 72], abdo: [124, 92, 62], pattes: [150, 110, 70], ventre: [60, 44, 32], motif: [70, 48, 30], clair: [222, 196, 150] }, motif: 'agelene', anneaux: true },
    linyphie: { ceph: [2.5, 1.9, 1.3], abdo: [3.5, 2.3, 2.6], pattes: [11.5, 9.5, 7, 9], ep: 0.26, filieres: 0, cheliceres: 0.45,
      teinte: { ceph: [140, 104, 66], abdo: [226, 214, 190], pattes: [176, 142, 96], ventre: [70, 52, 36], motif: [96, 58, 34], clair: [240, 232, 214] }, motif: 'linyphie', anneaux: false },
    atype: { ceph: [5.4, 4.6, 2.5], abdo: [6.4, 5.0, 4.4], pattes: [10.5, 9.2, 8.2, 11.5], ep: 0.95, filieres: 2.2, cheliceres: 4.6,
      teinte: { ceph: [52, 38, 32], abdo: [74, 54, 52], pattes: [56, 42, 34], ventre: [30, 22, 18], motif: [40, 30, 28], clair: [120, 96, 90] }, motif: 'uni', anneaux: false },
    theridion: { ceph: [2.4, 2.0, 1.3], abdo: [4.2, 4.0, 4.3], pattes: [11, 6.8, 5.2, 7.8], ep: 0.3, filieres: 0, cheliceres: 0.4,
      teinte: { ceph: [118, 92, 64], abdo: [112, 92, 70], pattes: [176, 146, 104], ventre: [70, 54, 40], motif: [62, 44, 30], clair: [214, 196, 168] }, motif: 'theridion', anneaux: true },
    argyronete: { ceph: [5.2, 3.6, 2.6], abdo: [6.2, 3.8, 3.4], pattes: [14.5, 13.5, 11.5, 13.5], ep: 0.6, filieres: 0.6, cheliceres: 1.2,
      teinte: { ceph: [92, 64, 40], abdo: [72, 70, 68], pattes: [96, 70, 46], ventre: [40, 36, 34], motif: [56, 52, 50], clair: [130, 126, 120] }, motif: 'argyronete', anneaux: false },
  };

  class Araignee {
    constructor(morpho) {
      this.m = typeof morpho === 'string' ? MORPHOS[morpho] : morpho;
      this.pos = [0, 0, 0]; this.f = [1, 0, 0]; this.u = [0, 1, 0]; this.r = [0, 0, 1];
      this.sol = (x, y, z) => [x, 0, z]; this.haut = this.m.pattes[0] * 0.14;
      this.etal = 1; this.vis = 1; this.argent = 0; this.sombre = 0; this.clip = null; this.t = 0; this.respire = 0;
      this.pattes = [];
      for (let i = 0; i < 8; i++) {
        const pr = i >> 1, cote = (i & 1) ? 1 : -1, L = this.m.pattes[pr];
        this.pattes.push({ pr, cote, L, l1: L * 0.4, l2: L * 0.6, g: (pr + (cote > 0 ? 1 : 0)) & 1, pied: [0, 0, 0], de: [0, 0, 0], vers: [0, 0, 0], t: 1, dur: 0.1,
          ang: PAIRES[pr].ang * cote, port: PAIRES[pr].port, H: [0, 0, 0], K: [0, 0, 0], M: [0, 0, 0], cible: null, libre: false });
      }
      this._p = [{}, {}, {}, {}];
    }
    repere(f, u) { // f : avant ; u : dos ; orthonormalise
      u = V.norm(u); f = V.norm(V.madd(f, u, -V.dot(f, u))); this.f = f; this.u = u; this.r = V.cross(f, u);
    }
    hanche(p) {
      const m = this.m, C = V.madd(this.pos, this.f, m.ceph[0] * 0.5);
      return [C[0] + this.f[0] * m.ceph[0] * (0.28 - p.pr * 0.18) + this.r[0] * p.cote * m.ceph[1] * 0.4 + this.u[0] * m.ceph[2] * 0.12,
              C[1] + this.f[1] * m.ceph[0] * (0.28 - p.pr * 0.18) + this.r[1] * p.cote * m.ceph[1] * 0.4 + this.u[1] * m.ceph[2] * 0.12,
              C[2] + this.f[2] * m.ceph[0] * (0.28 - p.pr * 0.18) + this.r[2] * p.cote * m.ceph[1] * 0.4 + this.u[2] * m.ceph[2] * 0.12];
    }
    ideal(p) {
      const H = this.hanche(p), a = p.ang, ca = Math.cos(a), sa = Math.sin(a), R = p.L * p.port * this.etal;
      const d = [this.f[0] * ca + this.r[0] * sa, this.f[1] * ca + this.r[1] * sa, this.f[2] * ca + this.r[2] * sa];
      const q = [H[0] + d[0] * R - this.u[0] * this.haut * 1.6, H[1] + d[1] * R - this.u[1] * this.haut * 1.6, H[2] + d[2] * R - this.u[2] * this.haut * 1.6];
      return p.cible ? p.cible(q, p) : this.sol(q[0], q[1], q[2], p);
    }
    placer() { for (const p of this.pattes) { const q = this.ideal(p); p.pied = q.slice(); p.t = 1; } this.ik(); }
    // vit : vitesse actuelle (mm/s) pour régler le pas
    pas(dt, vit) {
      this.t += dt; this.respire += dt;
      const seuil = vit > 5 ? 0.2 : 0.32, dur = clamp(5.5 / (vit + 30), 0.045, 0.16);
      let swing = [0, 0];
      for (const p of this.pattes) if (p.t < 1) swing[p.g]++;
      for (const p of this.pattes) {
        if (p.libre) { p.t = 1; continue; }
        const q = this.ideal(p);
        if (p.t < 1) {
          p.t = Math.min(1, p.t + dt / p.dur); const e = p.t * p.t * (3 - 2 * p.t);
          p.vers = q; const lift = Math.sin(p.t * PI) * p.L * 0.12;
          p.pied = [lerp(p.de[0], q[0], e) + this.u[0] * lift, lerp(p.de[1], q[1], e) + this.u[1] * lift, lerp(p.de[2], q[2], e) + this.u[2] * lift];
        } else {
          const d = V.dist(p.pied, q);
          if (d > p.L * seuil && swing[1 - p.g] === 0) { p.de = p.pied.slice(); p.t = 0; p.dur = dur * (0.85 + 0.3 * h2(p.pr, p.cote + 9)); swing[p.g]++; }
          else if (d > p.L * 0.9) { p.pied = q.slice(); }
        }
      }
      this.ik();
    }
    ik() {
      for (const p of this.pattes) {
        const H = this.hanche(p), F = p.pied; p.H = H;
        let vx = F[0] - H[0], vy = F[1] - H[1], vz = F[2] - H[2], d = Math.hypot(vx, vy, vz) || 1e-3;
        vx /= d; vy /= d; vz /= d;
        const dm = (p.l1 + p.l2) * 0.985; const dd = clamp(d, Math.abs(p.l1 - p.l2) + 0.2, dm);
        // pli du genou : vers le dos, un peu vers l'extérieur
        let bx = this.u[0] * 1 + this.r[0] * p.cote * 0.15, by = this.u[1] + this.r[1] * p.cote * 0.15, bz = this.u[2] + this.r[2] * p.cote * 0.15;
        const k = bx * vx + by * vy + bz * vz; bx -= vx * k; by -= vy * k; bz -= vz * k; const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
        const a = (p.l1 * p.l1 - p.l2 * p.l2 + dd * dd) / (2 * dd), hh = Math.sqrt(Math.max(0, p.l1 * p.l1 - a * a));
        p.K = [H[0] + vx * a + bx * hh, H[1] + vy * a + by * hh, H[2] + vz * a + bz * hh];
        const Fe = [H[0] + vx * dd, H[1] + vy * dd, H[2] + vz * dd];
        p.M = [lerp(p.K[0], Fe[0], 0.5) + bx * p.l2 * 0.05, lerp(p.K[1], Fe[1], 0.5) + by * p.l2 * 0.05, lerp(p.K[2], Fe[2], 0.5) + bz * p.l2 * 0.05];
        p.Fe = Fe;
      }
    }
    // ellipse écran d'un ellipsoïde (centre C, demi-axes vecteurs A1..A3) — projection quasi orthographique locale
    _ellipse(cam, C, A1, A2, A3) {
      const o = cam.proj(C[0], C[1], C[2], {}); if (!o.ok) return null; const s = o.s;
      const P = [A1, A2, A3].map(A => [s * (A[0] * cam.r[0] + A[1] * cam.r[1] + A[2] * cam.r[2]), -s * (A[0] * cam.u[0] + A[1] * cam.u[1] + A[2] * cam.u[2])]);
      let a = 0, b = 0, c = 0; for (const q of P) { a += q[0] * q[0]; b += q[0] * q[1]; c += q[1] * q[1]; }
      const tr = (a + c) / 2, di = Math.sqrt(Math.max(0, tr * tr - (a * c - b * b)));
      return { x: o.x, y: o.y, rx: Math.sqrt(tr + di), ry: Math.sqrt(Math.max(0.01, tr - di)), rot: 0.5 * Math.atan2(2 * b, a - c), P, s, z: o.z };
    }
    // dessin ; lum : { L, nuit } ; options : couleur d'ambiance
    dessiner(ctx, cam, lum, opt) {
      if (this.vis <= 0.01) return;
      const m = this.m, f = this.f, u = this.u, r = this.r, T = m.teinte;
      const toEye = V.norm(V.sub(cam.p, this.pos)), dos = V.dot(u, toEye);
      const C = V.madd(this.pos, f, m.ceph[0] * 0.5);
      const A = V.madd(V.madd(this.pos, f, -m.abdo[0] * 0.5 - 0.2), u, m.abdo[2] * 0.12 + Math.sin(this.respire * 2.2) * 0.04);
      const eC = this._ellipse(cam, C, V.mul(f, m.ceph[0] / 2), V.mul(r, m.ceph[1] / 2), V.mul(u, m.ceph[2] / 2));
      const eA = this._ellipse(cam, A, V.mul(f, m.abdo[0] / 2), V.mul(r, m.abdo[1] / 2), V.mul(u, m.abdo[2] / 2));
      if (!eC || !eA) return;
      const s = eC.s, sombre = this.sombre, amb = (opt && opt.amb) || 1;
      const col = (c, k) => 'rgb(' + Math.round(c[0] * k * (1 - sombre)) + ',' + Math.round(c[1] * k * (1 - sombre)) + ',' + Math.round(c[2] * k * (1 - sombre)) + ')';
      const lsx = -lum.L[0] * cam.r[0] - lum.L[1] * cam.r[1] - lum.L[2] * cam.r[2], lsy = lum.L[0] * cam.u[0] + lum.L[1] * cam.u[1] + lum.L[2] * cam.u[2];
      ctx.save(); ctx.globalAlpha *= this.vis;
      if (this.clip) this.clip(ctx);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const legs = this.pattes.map(p => ({ p, z: cam.proj(p.K[0], p.K[1], p.K[2], {}).z }));
      const zc = eC.z;
      const jambe = (p) => {
        const pts = [p.H, p.K, p.M, p.Fe || p.pied].map(q => cam.proj(q[0], q[1], q[2], {}));
        if (pts.some(q => !q.ok)) return;
        const w = m.ep * s * (p.pr === 0 || p.pr === 3 ? 1 : 0.9), ws = [1, 0.78, 0.5], cl = T.pattes;
        for (let k = 0; k < 3; k++) {
          const a = pts[k], b = pts[k + 1];
          ctx.strokeStyle = col(cl, 0.42 * amb); ctx.lineWidth = Math.max(0.5, w * ws[k] * 1.25);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          if (w > 0.8) { ctx.strokeStyle = col(cl, 0.95 * amb); ctx.lineWidth = w * ws[k] * 0.55;
            ctx.beginPath(); ctx.moveTo(a.x + lsx * w * 0.15, a.y - lsy * w * 0.15); ctx.lineTo(b.x + lsx * w * 0.15, b.y - lsy * w * 0.15); ctx.stroke(); }
          if (m.anneaux && w > 0.7) { ctx.strokeStyle = col(T.ventre, 0.9 * amb); ctx.lineWidth = w * ws[k] * 1.3;
            for (const t of [0.35, 0.75]) { const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t), ex = (b.x - a.x) * 0.06, ey = (b.y - a.y) * 0.06; ctx.beginPath(); ctx.moveTo(x - ex, y - ey); ctx.lineTo(x + ex, y + ey); ctx.stroke(); } }
        }
        if (this.argent > 0.01 && (p.pr >= 2)) { // poils nageurs argentés (argyronète)
          ctx.strokeStyle = 'rgba(230,240,255,' + (0.5 * this.argent) + ')'; ctx.lineWidth = Math.max(0.4, w * 0.35);
          ctx.beginPath(); ctx.moveTo(pts[1].x, pts[1].y); ctx.lineTo(pts[3].x, pts[3].y); ctx.stroke();
        }
      };
      for (const L of legs) if (L.z > zc) jambe(L.p);
      // filières (agélène : deux longues filières postérieures)
      if (m.filieres > 0) {
        for (const sd of [-1, 1]) {
          const b0 = V.madd(V.madd(A, f, -m.abdo[0] * 0.46), r, sd * m.abdo[1] * 0.12), b1 = V.madd(V.madd(b0, f, -m.filieres), r, sd * m.filieres * 0.22);
          const a0 = cam.proj(b0[0], b0[1], b0[2], {}), a1 = cam.proj(b1[0], b1[1], b1[2], {});
          ctx.strokeStyle = col(T.pattes, 0.7 * amb); ctx.lineWidth = Math.max(0.5, m.ep * s * 0.55); ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke();
        }
      }
      const corps = (e, base, isAbdo) => {
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot);
        const k = dos > -0.1 ? 1 : 0.55;
        const g = ctx.createRadialGradient(lsx * e.rx * 0.35, -lsy * e.ry * 0.35, 0, 0, 0, Math.max(e.rx, e.ry) * 1.15);
        g.addColorStop(0, col(dos > -0.1 ? base : T.ventre, 1.35 * amb)); g.addColorStop(0.55, col(dos > -0.1 ? base : T.ventre, 0.9 * amb)); g.addColorStop(1, col(T.ventre, 0.55 * amb));
        ctx.beginPath(); ctx.ellipse(0, 0, e.rx, e.ry, 0, 0, TAU); ctx.fillStyle = g; ctx.fill();
        ctx.restore();
        if (dos > -0.35) { ctx.save(); ctx.globalAlpha *= clamp((dos + 0.35) / 0.4, 0, 1); this._motif(ctx, e, isAbdo, col, amb, k); ctx.restore(); }
        if (this.argent > 0.01 && isAbdo) { // manteau d'air (argyronète sous l'eau)
          ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot);
          // pellicule d'air retenue par les poils : un miroir d'argent (bande claire, ventre sombre, bord lumineux doux)
          const a = this.argent, g2 = ctx.createLinearGradient(0, -e.ry * 1.15, 0, e.ry * 1.15);
          g2.addColorStop(0, 'rgba(150,175,180,' + 0.7 * a + ')'); g2.addColorStop(0.35, 'rgba(240,248,250,' + 0.85 * a + ')'); g2.addColorStop(0.6, 'rgba(70,95,100,' + 0.6 * a + ')'); g2.addColorStop(1, 'rgba(225,240,242,' + 0.75 * a + ')');
          ctx.beginPath(); ctx.ellipse(0, 0, e.rx * 1.1, e.ry * 1.13, 0, 0, TAU); ctx.fillStyle = g2; ctx.fill();
          const g3 = ctx.createRadialGradient(-e.rx * 0.35, -e.ry * 0.4, 0, -e.rx * 0.35, -e.ry * 0.4, e.rx * 0.45); g3.addColorStop(0, 'rgba(255,255,255,' + 0.9 * a + ')'); g3.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g3; ctx.fill(); ctx.restore();
        }
        // liseré de contre-jour (poils fins)
        if (!lum.nuit && e.rx > 2) {
          ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(255,214,150,' + (0.22 * amb) + ')'; ctx.lineWidth = Math.max(0.6, e.rx * 0.12);
          const a0 = Math.atan2(-lsy, lsx) - e.rot; ctx.beginPath(); ctx.ellipse(0, 0, e.rx, e.ry, 0, a0 - 1.1, a0 + 1.1); ctx.stroke(); ctx.restore();
        }
      };
      const abdoDevant = V.dot(V.sub(A, C), cam.f) < 0;
      if (abdoDevant) { corps(eC, T.ceph, false); corps(eA, T.abdo, true); } else { corps(eA, T.abdo, true); corps(eC, T.ceph, false); }
      // chélicères (atype : énormes, dirigées vers l'avant)
      if (m.cheliceres > 0) {
        for (const sd of [-1, 1]) {
          const c0 = V.madd(V.madd(V.madd(C, f, m.ceph[0] * 0.48), r, sd * m.ceph[1] * 0.14), u, -m.ceph[2] * 0.15);
          const c1 = V.madd(V.madd(c0, f, m.cheliceres * 0.8), u, -m.cheliceres * (m.cheliceres > 2 ? 0.1 : 0.4));
          const a0 = cam.proj(c0[0], c0[1], c0[2], {}), a1 = cam.proj(c1[0], c1[1], c1[2], {});
          ctx.strokeStyle = col(T.ceph, 0.6 * amb); ctx.lineWidth = Math.max(0.6, m.ceph[1] * 0.22 * s); ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke();
        }
      }
      // yeux : petits reflets à l'avant
      if (eC.rx > 3 && dos > 0) {
        const E = V.madd(V.madd(C, f, m.ceph[0] * 0.42), u, m.ceph[2] * 0.42), o = cam.proj(E[0], E[1], E[2], {});
        ctx.fillStyle = 'rgba(10,8,6,0.9)'; ctx.beginPath(); ctx.arc(o.x, o.y, Math.max(0.5, eC.rx * 0.12), 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,250,235,0.85)'; ctx.beginPath(); ctx.arc(o.x - eC.rx * 0.04, o.y - eC.rx * 0.04, Math.max(0.3, eC.rx * 0.04), 0, TAU); ctx.fill();
      }
      for (const L of legs) if (L.z <= zc) jambe(L.p);
      ctx.restore();
    }
    _motif(ctx, e, isAbdo, col, amb, k) {
      const m = this.m, T = m.teinte, P = e.P; // P[0] : avant, P[1] : côté
      ctx.save();
      ctx.transform(P[0][0], P[0][1], P[1][0], P[1][1], e.x, e.y);
      ctx.beginPath(); ctx.arc(0, 0, 0.98, 0, TAU); ctx.clip();
      const sombre = col(T.motif, 0.9 * amb), clair = col(T.clair, 1.0 * amb);
      ctx.lineCap = 'round';
      if (m.motif === 'agelene') {
        if (!isAbdo) { ctx.fillStyle = sombre; ctx.fillRect(-1, -0.75, 2, 0.42); ctx.fillRect(-1, 0.33, 2, 0.42); ctx.fillStyle = clair; ctx.fillRect(-1, -0.12, 2, 0.24); }
        else {
          ctx.fillStyle = sombre; ctx.fillRect(-1, -1, 2, 2);
          ctx.fillStyle = clair; ctx.fillRect(-1, -0.2, 2, 0.4);
          ctx.strokeStyle = clair; ctx.lineWidth = 0.16;
          for (let i = 0; i < 5; i++) { const x = 0.55 - i * 0.36; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, sd * 0.2); ctx.lineTo(x - 0.22, sd * 0.62); ctx.stroke(); } }
        }
      } else if (m.motif === 'linyphie') {
        if (!isAbdo) { ctx.strokeStyle = sombre; ctx.lineWidth = 0.22; ctx.beginPath(); ctx.moveTo(-0.9, 0); ctx.lineTo(0.1, 0); ctx.lineTo(0.8, -0.35); ctx.moveTo(0.1, 0); ctx.lineTo(0.8, 0.35); ctx.stroke(); }
        else { // folium brun bordé de sombre, dentelé, sur fond blanchâtre
          ctx.fillStyle = col(T.motif, 1.1 * amb); ctx.beginPath();
          for (let i = 0; i <= 12; i++) { const x = 0.95 - i * 0.16, w = (0.5 - 0.25 * (i / 12)) * (i % 2 ? 0.75 : 1); ctx.lineTo(x, -w); }
          for (let i = 12; i >= 0; i--) { const x = 0.95 - i * 0.16, w = (0.5 - 0.25 * (i / 12)) * (i % 2 ? 0.75 : 1); ctx.lineTo(x, w); }
          ctx.fill(); ctx.strokeStyle = col([30, 20, 14], amb); ctx.lineWidth = 0.08; ctx.stroke();
        }
      } else if (m.motif === 'theridion') {
        if (isAbdo) {
          ctx.fillStyle = sombre;
          for (let i = 0; i < 4; i++) { const x = 0.5 - i * 0.38; ctx.beginPath(); ctx.moveTo(x + 0.12, 0); ctx.lineTo(x - 0.12, -0.5 + i * 0.08); ctx.lineTo(x - 0.02, 0); ctx.lineTo(x - 0.12, 0.5 - i * 0.08); ctx.closePath(); ctx.fill(); }
          ctx.fillStyle = clair; for (let i = 0; i < 14; i++) { const a = i * 2.4, rr = 0.3 + 0.55 * h2(i, 3); ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 0.06, 0, TAU); ctx.fill(); }
        }
      } else if (m.motif === 'argyronete') {
        if (isAbdo) { ctx.fillStyle = col(T.motif, 0.7 * amb); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0.4 - i * 0.3, 0, 0.08, 0, TAU); ctx.fill(); } }
      }
      ctx.restore();
    }
  }

  // ── Insectes (proies), dessin 2D orienté, taille réelle ──────────
  // type : 'mouche', 'moucheron', 'fourmi', 'cloporte', 'carabe', 'aselle', 'larve', 'criquet'
  function insecte(ctx, type, x, y, s, ang, t, o) {
    o = o || {}; const a = o.alpha == null ? 1 : o.alpha; if (a <= 0.01) return;
    // fourmis cuites et insectes détourés des briques (ar-proies.js) ; le dessin à la main ci-dessous reste le repli (images pas encore décodées, larves, aselles)
    if (typeof ARPROIES !== 'undefined') { ctx.save(); ctx.globalAlpha *= a; const ok = ARPROIES.dessiner(ctx, type, x, y, s, ang, t, o); ctx.restore(); if (ok) return; }
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s); ctx.lineCap = 'round';
    const pat = (n, L, w, ph, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
      const bx = 0.8 - i * 0.8, sw = Math.sin(t * 18 + i * 2 + (sd > 0 ? PI : 0)) * ph; ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx + 0.4 + sw, sd * L * 0.55); ctx.lineTo(bx + 0.2 + sw * 1.5 - i * 0.5, sd * L); ctx.stroke(); } };
    if (o.emmaillote) { // proie enveloppée de soie
      const g = ctx.createRadialGradient(-0.5, -0.6, 0, 0, 0, 4); g.addColorStop(0, 'rgba(255,255,250,0.95)'); g.addColorStop(1, 'rgba(200,200,190,0.75)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, (o.long || 6) * 0.5, (o.larg || 3) * 0.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.12; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(-2.6 + i * 0.6, -1.4); ctx.lineTo(-2.2 + i * 0.6, 1.4); ctx.stroke(); }
      ctx.restore(); return;
    }
    if (type === 'mouche' || type === 'moucheron') {
      const k = type === 'mouche' ? 1 : 0.42, f = o.ailes == null ? 0 : o.ailes;
      ctx.scale(k, k);
      pat(3, 3.2, 0.32, f * 0.2 + (o.debat ? 0.5 : 0), '#1a140e');
      for (const sd of [-1, 1]) { // ailes
        const flap = f > 0 ? Math.sin(t * 160 + sd) * 0.9 * f : 0;
        ctx.save(); ctx.rotate(sd * (0.35 + flap * 0.4)); ctx.fillStyle = 'rgba(225,235,245,' + (f > 0.5 ? 0.25 : 0.5) + ')'; ctx.strokeStyle = 'rgba(80,80,90,0.5)'; ctx.lineWidth = 0.08;
        ctx.beginPath(); ctx.ellipse(-2.2, sd * 1.5, 2.8, 1.1, sd * 0.25, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = '#2a241c'; ctx.beginPath(); ctx.ellipse(-1.6, 0, 2.2, 1.4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3c3428'; ctx.beginPath(); ctx.ellipse(0.6, 0, 1.3, 1.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7a2a18'; ctx.beginPath(); ctx.ellipse(1.9, -0.55, 0.55, 0.6, 0, 0, TAU); ctx.ellipse(1.9, 0.55, 0.55, 0.6, 0, 0, TAU); ctx.fill();
    } else if (type === 'fourmi') {
      pat(3, 3.4, 0.22, 0.25 * (o.marche || 0), '#24140c');
      ctx.fillStyle = '#3a1e12'; ctx.beginPath(); ctx.ellipse(-2.1, 0, 1.5, 1.05, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0.1, 0, 1.0, 0.5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#4a2616'; ctx.beginPath(); ctx.ellipse(1.6, 0, 0.75, 0.7, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#24140c'; ctx.lineWidth = 0.15; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(2.1, sd * 0.3); ctx.lineTo(2.8, sd * 0.8); ctx.lineTo(3.4, sd * 0.5); ctx.stroke(); }
    } else if (type === 'cloporte' || type === 'aselle') {
      const aq = type === 'aselle';
      pat(4, aq ? 3.6 : 2.4, 0.18, 0.2 * (o.marche || 0), aq ? '#4a4038' : '#3a3634');
      ctx.fillStyle = aq ? '#6b5e50' : '#5c5a58'; ctx.beginPath(); ctx.ellipse(0, 0, aq ? 4.5 : 4, aq ? 1.6 : 2.1, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = aq ? 'rgba(30,24,18,0.6)' : 'rgba(25,25,25,0.55)'; ctx.lineWidth = 0.12;
      for (let i = 0; i < 7; i++) { const xx = -3.2 + i * 1.0; ctx.beginPath(); ctx.moveTo(xx, -1.9); ctx.quadraticCurveTo(xx + 0.3, 0, xx, 1.9); ctx.stroke(); }
      ctx.strokeStyle = aq ? '#4a4038' : '#3a3634'; ctx.lineWidth = 0.14; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(3.8, sd * 0.4); ctx.quadraticCurveTo(5, sd * 1.4, 6.2 + (aq ? 1.5 : 0), sd * 1.8); ctx.stroke(); }
      if (aq) for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-4.3, sd * 0.4); ctx.lineTo(-5.6, sd * 0.9); ctx.stroke(); }
    } else if (type === 'carabe') {
      pat(3, 3.8, 0.3, 0.25 * (o.marche || 0), '#14100c');
      const g = ctx.createLinearGradient(0, -2, 0, 2); g.addColorStop(0, '#1d2a22'); g.addColorStop(0.4, '#3e6a4e'); g.addColorStop(1, '#0e1410');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(-1.4, 0, 3.2, 2.0, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#16201a'; ctx.beginPath(); ctx.ellipse(1.9, 0, 1.2, 1.3, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(3.3, 0, 0.7, 0.8, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.1; ctx.beginPath(); ctx.moveTo(1.8 - 3.2, 0); ctx.lineTo(1.6, 0); ctx.stroke();
    } else if (type === 'larve') { // larve de moustique (tête, thorax, abdomen segmenté, siphon)
      const w = Math.sin(t * 9) * 0.25;
      ctx.strokeStyle = 'rgba(70,64,50,0.9)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(0.6, 0);
      for (let i = 1; i <= 8; i++) ctx.lineTo(0.6 - i * 0.75, Math.sin(i * 0.8 + t * 9) * w * i * 0.3); ctx.stroke();
      ctx.fillStyle = 'rgba(90,82,66,0.95)'; ctx.beginPath(); ctx.ellipse(1.2, 0, 0.9, 0.8, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(2.3, 0, 0.45, 0.45, 0, 0, TAU); ctx.fill();
    } else if (type === 'criquet') {
      pat(2, 2.6, 0.3, 0.2 * (o.marche || 0), '#4a4220');
      ctx.strokeStyle = '#5a5226'; ctx.lineWidth = 0.6; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-0.5, sd * 0.8); ctx.lineTo(-4, sd * 2.0); ctx.lineTo(-6.2, sd * 1.0); ctx.stroke(); }
      ctx.fillStyle = '#6e6630'; ctx.beginPath(); ctx.ellipse(-1.8, 0, 4.4, 1.2, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#7d7438'; ctx.beginPath(); ctx.ellipse(2.4, 0, 1.4, 1.1, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // ── Fonds ────────────────────────────────────────────────────────
  // image en « cover » avec point d'intérêt (fx, fy en 0..1)
  function fondImage(ctx, img, w, h, fx, fy, zoom) {
    if (!img || !img.naturalWidth) return false;
    const iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(w / iw, h / ih) * (zoom || 1);
    const dw = iw * k, dh = ih * k, x = clamp(w * 0.5 - dw * (fx == null ? 0.5 : fx), w - dw, 0), y = clamp(h * 0.5 - dh * (fy == null ? 0.5 : fy), h - dh, 0);
    ctx.drawImage(img, x, y, dw, dh); return true;
  }
  // photo posée sur un plan vertical du monde (face à la caméra par défaut) : elle suit la caméra avec la scène.
  // plan = { cx (mm, centre horizontal), haut (y du bord supérieur), z, largeur (mm) } ; ctx est en pixels CSS × dpr
  function fondPlan(ctx, cam, img, plan, dpr) {
    if (!img || !img.naturalWidth) return false;
    const W = plan.largeur, H = W * img.naturalHeight / img.naturalWidth, z = plan.z || 0;
    const a = cam.proj(plan.cx - W / 2, plan.haut, z, {}), b = cam.proj(plan.cx + W / 2, plan.haut, z, {}), c = cam.proj(plan.cx - W / 2, plan.haut - H, z, {});
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.transform((b.x - a.x) / img.naturalWidth, (b.y - a.y) / img.naturalWidth, (c.x - a.x) / img.naturalHeight, (c.y - a.y) / img.naturalHeight, a.x, a.y);
    ctx.drawImage(img, 0, 0); ctx.restore(); return true;
  }
  // point d'intérêt d'un décor : IMAGES_AR.focus[id] (assemblage) s'il existe, sinon la valeur de la scène
  function focus(id, fx, fy) {
    try { const I = (typeof IMAGES_AR !== 'undefined' && IMAGES_AR) || window.IMAGES_AR; const f = I && I.focus && I.focus[id]; if (f) return f; } catch (e) {}
    return [fx, fy];
  }
  // fond provisoire : dégradé d'aube + bokeh flou (en attendant les décors)
  function fondProvisoire(ctx, w, h, pal, seed) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    pal.ciel.forEach((c, i) => g.addColorStop(i / (pal.ciel.length - 1), c)); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const R = alea(seed || 7);
    for (let i = 0; i < 60; i++) {
      const x = R() * w, y = h * (0.15 + 0.85 * R()), r = (12 + 70 * R() * R()) * Math.min(w, h) / 600;
      const gg = ctx.createRadialGradient(x, y, 0, x, y, r); const c = pal.taches[i % pal.taches.length];
      gg.addColorStop(0, c.replace('A', (0.10 + 0.18 * R()).toFixed(2))); gg.addColorStop(1, c.replace('A', '0'));
      ctx.fillStyle = gg; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }
  // halo du soleil (ou de la lune) + voile de lumière
  function halo(ctx, w, h, sx, sy, nuit, force) {
    const R = Math.max(w, h) * 0.9, g = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
    if (nuit) { g.addColorStop(0, 'rgba(200,215,255,' + 0.25 * force + ')'); g.addColorStop(0.25, 'rgba(90,120,190,' + 0.08 * force + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); }
    else { g.addColorStop(0, 'rgba(255,246,214,' + 0.85 * force + ')'); g.addColorStop(0.06, 'rgba(255,214,140,' + 0.45 * force + ')'); g.addColorStop(0.3, 'rgba(240,170,90,' + 0.14 * force + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); }
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
  }
  // couche floue : rendu à basse résolution puis agrandi (flou bon marché, sans ctx.filter)
  function coucheFloue(w, h, dpr, k) {
    const c = toile(Math.max(4, Math.round(w * dpr * k)), Math.max(4, Math.round(h * dpr * k))); const g = c.getContext('2d'); g.setTransform(dpr * k, 0, 0, dpr * k, 0, 0); return { c, g };
  }

  // ── Végétation : bruyère (Calluna), genêt, herbes ────────────────
  // une plante = liste de rameaux (polylignes 3D) ; r = épaisseur (mm) ; feuilles = rameau feuillu ; fleurs
  function bruyere(R, x, z, yBas, yHaut) {
    const ram = [];
    const pousse = (p, dir, L, ep, gen) => {
      const pts = [p.slice()]; let q = p.slice(), d = dir.slice(); const n = Math.max(3, Math.round(L / 12));
      for (let i = 0; i < n; i++) {
        d = V.norm([d[0] + (R() - 0.5) * 0.35, d[1] + 0.06, d[2] + (R() - 0.5) * 0.35]);
        q = V.madd(q, d, L / n); pts.push(q.slice());
        if (gen < 2 && i > 0 && R() < 0.32) {
          const a = R() * TAU, nd = V.norm([d[0] + Math.cos(a) * 0.9, d[1] * 0.7 + 0.25, d[2] + Math.sin(a) * 0.9]);
          pousse(q, nd, L * (0.35 + R() * 0.35), ep * 0.62, gen + 1);
        }
      }
      ram.push({ pts, ep, feuille: gen >= 1 || L < 60, fleur: gen >= 1 && R() < 0.16 });
    };
    const H = yHaut - yBas, tiges = 1 + (R() * 2 | 0);
    for (let k = 0; k < tiges; k++) {
      const p = [x + (R() - 0.5) * 18, yBas, z + (R() - 0.5) * 18];
      pousse(p, V.norm([(R() - 0.5) * 0.5, 1, (R() - 0.5) * 0.5]), H * (0.75 + R() * 0.35), 2.4 + R(), 0);
    }
    return ram;
  }
  function herbe(R, x, z, yBas, yHaut) {
    const ram = []; const n = 3 + (R() * 4 | 0);
    for (let k = 0; k < n; k++) {
      const p = [x + (R() - 0.5) * 14, yBas, z + (R() - 0.5) * 14], H = (yHaut - yBas) * (0.6 + R() * 0.5), a = R() * TAU, b = 0.25 + R() * 0.6;
      const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([p[0] + Math.cos(a) * b * H * t * t * 0.6, p[1] + H * t - b * H * t * t * 0.25, p[2] + Math.sin(a) * b * H * t * t * 0.6]); }
      ram.push({ pts, ep: 1.1 + R() * 1.3, lame: true, epi: R() < 0.25, k: 0.6 + R() * 0.6 });
    }
    return ram;
  }
  // tracé d'une plante ; ton : [r,g,b] du bois / des feuilles ; brume : 0..1 vers la couleur d'air
  function dessinerPlante(ctx, cam, plante, pal, brume, coupe, net) {
    const o = {}, q = {}; let k0 = 1;
    for (const rm of plante) {
      const pts = rm.pts;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        if (coupe && !coupe(a, b)) continue;
        cam.proj(a[0], a[1], a[2], o); cam.proj(b[0], b[1], b[2], q); if (!o.ok || !q.ok) continue;
        const t = i / (pts.length - 1), w = rm.lame ? rm.ep * (1 - t * 0.85) : rm.ep * (1 - t * 0.5);
        const c = rm.lame ? pal.herbe : rm.feuille ? pal.feuille : (rm.tige || rm.ombelle) ? (pal.tige || pal.bois) : pal.bois;
        if (net && o.s > net * 1.9) { // trop près : flou de mise au point
          const k = Math.min(4, o.s / net - 0.9); ctx.globalAlpha = 0.5 / k;
          ctx.strokeStyle = 'rgb(' + Math.round(lerp(c[0] * 0.8, pal.air[0], brume + 0.2)) + ',' + Math.round(lerp(c[1] * 0.8, pal.air[1], brume + 0.2)) + ',' + Math.round(lerp(c[2] * 0.8, pal.air[2], brume + 0.2)) + ')';
          ctx.lineWidth = Math.max(1, w * o.s * (1 + k) + (rm.feuille ? 3 * o.s : 0)); ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.globalAlpha = 1; continue;
        }
        if (rm.k) k0 = rm.k; else k0 = 1;
        const mix = (k) => (k *= k0, 'rgb(') + Math.round(lerp(c[0] * k, pal.air[0], brume)) + ',' + Math.round(lerp(c[1] * k, pal.air[1], brume)) + ',' + Math.round(lerp(c[2] * k, pal.air[2], brume)) + ')';
        ctx.strokeStyle = mix(0.75); ctx.lineWidth = Math.max(0.6, w * o.s); ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        if (w * o.s > 1.6) { ctx.strokeStyle = mix(1.25); ctx.lineWidth = w * o.s * 0.35; ctx.beginPath(); ctx.moveTo(o.x - 0.3 * w * o.s, o.y - 0.2 * w * o.s); ctx.lineTo(q.x - 0.3 * w * o.s, q.y - 0.2 * w * o.s); ctx.stroke(); }
        if (pal.lisere && brume < 0.4) { // contre-jour : un fil de lumière sur le bord tourné vers le soleil
          const ox = pal.lisere[0] * w * o.s * 0.45, oy = pal.lisere[1] * w * o.s * 0.45;
          ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = pal.lisere[2]; ctx.lineWidth = Math.max(0.5, w * o.s * 0.22);
          ctx.beginPath(); ctx.moveTo(o.x + ox, o.y + oy); ctx.lineTo(q.x + ox, q.y + oy); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
        }
        if (rm.feuille && !rm.lame) { // écailles de bruyère : petites touches de part et d'autre
          const n = Math.max(1, Math.round(Math.hypot(q.x - o.x, q.y - o.y) / Math.max(1.1, 1.1 * o.s)));
          ctx.strokeStyle = mix(0.9); ctx.lineWidth = Math.max(0.5, 0.8 * o.s);
          ctx.beginPath();
          for (let k = 0; k < n; k++) { const tt = (k + 0.5) / n, x = lerp(o.x, q.x, tt), y = lerp(o.y, q.y, tt), l = 1.5 * o.s, sd = k & 1 ? 1 : -1;
            ctx.moveTo(x, y); ctx.lineTo(x + sd * l * 0.7, y - l * 0.8); }
          ctx.stroke();
          if (rm.fleur && t > 0.6) { ctx.fillStyle = mix(1) === '' ? '' : 'rgb(' + Math.round(lerp(pal.fleur[0], pal.air[0], brume)) + ',' + Math.round(lerp(pal.fleur[1], pal.air[1], brume)) + ',' + Math.round(lerp(pal.fleur[2], pal.air[2], brume)) + ')';
            for (let k = 0; k < n; k += 2) { const tt = (k + 0.5) / n, x = lerp(o.x, q.x, tt), y = lerp(o.y, q.y, tt); ctx.beginPath(); ctx.arc(x + (k & 2 ? 1 : -1) * 1.1 * o.s, y, Math.max(0.5, 0.9 * o.s), 0, TAU); ctx.fill(); } }
        }
        if (rm.epi && i === pts.length - 2) { ctx.fillStyle = mix(1.1); ctx.beginPath(); ctx.ellipse(q.x, q.y, Math.max(1, 2 * q.s), Math.max(2, 9 * q.s), Math.atan2(q.y - o.y, q.x - o.x) + PI / 2, 0, TAU); ctx.fill(); }
      }
    }
  }

  // file d'attente d'images (décors) : chargées si présentes, sinon fond provisoire
  function chargerImage(src) {
    if (!src) return null; if (typeof src !== 'string') return src;
    const im = new Image(); im.decoding = 'async'; im.src = src; return im;
  }

  return { TAU, PI, clamp, lerp, smooth, alea, gauss, bruit2, h2, vent, V, Camera, Gestes, Lumiere, eclatFil, LotFils, couleurSoie, LotGouttes, scintille,
    preparerSprites, sprites, Membrane, Araignee, MORPHOS, insecte, fondImage, fondPlan, focus, fondProvisoire, halo, coucheFloue, toile, bruyere, herbe, dessinerPlante, chargerImage };
})();

// ── Scène de base commune aux scènes N (nappes et terriers) ────────
// Interface (voir NOTES-N.md) : redim(w,h,dpr), pas(dt), dessiner(ctx), pointeur(type,id,x,y), roue(dy),
// action(id), regler(cle,val), statut(), actions, detruire().
ARN.SceneN = class SceneN {
  constructor(opts, defauts) {
    opts = opts || {};
    this.opts = opts; this.R = ARN.alea(opts.graine || 1234);
    this.cam = new ARN.Camera(); this.t = 0; this.w = 1; this.h = 1; this.dpr = 1;
    this.reg = Object.assign({ rosee: 0.55, vent: 0.25, nuit: false, masquer: false, qualite: 1 }, defauts || {}, opts.reglages || {});
    this.fond = ARN.chargerImage(opts.fond); this.mode = 'insecte'; this.txt = ''; this.auto = opts.auto !== false;
    this._ver = ''; this.caches = {}; this.gestes = null; this.modes = ['insecte', 'effleurer'];
    // qualité : 0, 1, 2 (banc) ou facteur 0,5..1,5 (interface) -> indice 0..2
    const q = +this.reg.qualite; this.reg.qualite = q <= 0.75 ? 0 : q >= 1.25 ? 2 : 1;
    this.reg.nuit = this.reg.nuit === true || this.reg.nuit > 0.5;
  }
  // masquage : réglage de la scène, ou réglage commun du moteur s'il est chargé
  masquee() { try { if (typeof ARAIGNEE !== 'undefined' && ARAIGNEE.masquee && ARAIGNEE.masquee()) return true; } catch (e) {} return !!this.reg.masquer; }
  redim(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr || 1; this.cam.taille(w, h, this.dpr); if (this.cadrer) this.cadrer(); this._ver = ''; }
  regler(k, v) {
    if (k === 'qualite') return; // fixée à la construction
    if (k === 'nuit') v = v === true || v > 0.5;
    this.reg[k] = v;
    if (k === 'nuit') { if (this.lumiere) this.lumiere(); this._ver = ''; }
    if (k === 'rosee' && this.surRosee) this.surRosee();
  }
  pointeur(type, id, x, y, ts) { const g = this.gestes; if (!g) return; if (type === 'down') g.down(id, x, y, ts); else if (type === 'move') g.move(id, x, y); else if (type === 'cancel') g.pts.delete(id); else g.up(id, x, y, ts); }
  roue(dy) { if (this.gestes) this.gestes.roue(dy); }
  statut() { return this.txt; }
  // évènement de scène (proie, course, morsure, capture…) : rappel opts.surEvenement et évènement « arachno:n » sur document
  signaler(nom, detail) {
    const d = Object.assign({ scene: this.cle || '', nom }, detail || {});
    try { if (this.opts.surEvenement) this.opts.surEvenement(d); } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('arachno:n', { detail: d })); } catch (e) {}
  }
  action(id) { if (this.modes.includes(id)) { this.mode = id; return true; } return this.agir ? this.agir(id) : false; }
  detruire() { this.caches = {}; }
  // vrai si les couches mises en cache (fond, végétation) sont encore valables
  cachesValides() {
    const f = this.fond, v = this.cam.version + ':' + this.w + ':' + this.h + ':' + this.reg.nuit + ':' + (f && f.complete && f.naturalWidth ? 1 : 0);
    if (v !== this._ver) { this._ver = v; return false; } return true;
  }
  couche(nom, k) { // toile hors écran à la résolution de l'écran (k < 1 : floue)
    const w = Math.max(4, Math.round(this.w * this.dpr * (k || 1))), h = Math.max(4, Math.round(this.h * this.dpr * (k || 1)));
    let c = this.caches[nom]; if (!c || c.width !== w || c.height !== h) { c = ARN.toile(w, h); this.caches[nom] = c; }
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(this.dpr * (k || 1), 0, 0, this.dpr * (k || 1), 0, 0); return g;
  }
  poser(ctx, nom) { const c = this.caches[nom]; if (c) ctx.drawImage(c, 0, 0, this.w, this.h); }
  // filet de sécurité : une image ratée (cas limite de caméra) est signalée une fois et n'interrompt pas la scène
  static proteger(C) {
    const d = C.prototype.dessiner;
    C.prototype.dessiner = function (ctx) {
      try { d.call(this, ctx); this._err = 0; }
      catch (e) { if (ctx.reset) ctx.reset(); else ctx.canvas.width = ctx.canvas.width; if (!this._errVu) { console.warn('[' + this.nom + ']', e); this._errVu = true; } if (++this._err > 120) throw e; }
    };
    return C;
  }
};

const NAPPES = (() => {
  const { TAU, PI, clamp, lerp, smooth, alea, gauss, bruit2, h2, V, Gestes, Lumiere, eclatFil, LotFils, couleurSoie, LotGouttes, scintille, Membrane, Araignee, insecte } = ARN;

  // direction (écran) du soleil pour le liseré de contre-jour des tiges
  function lisere(lum, w, h, nuit) { const dx = lum.sx - w / 2, dy = lum.sy - h / 2, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l, nuit ? 'rgba(150,180,240,0.2)' : 'rgba(255,214,150,0.32)']; }

  // ══ Nappe : base commune aux toiles en nappe (fibres, feutre, fils, rosée, proies) ══
  class Nappe extends ARN.SceneN {
    constructor(opts, defauts) {
      super(opts, defauts);
      this.proies = []; this.prochaine = 4; this.lots = new LotFils(12); this.lotsT = new LotFils(12); this.gouttes = new LotGouttes();
      this.feutreVer = -1; this.feutreAge = 0; this.trous = []; this.fils = []; this.charge = 0;
    }
    hauteur(x, z) { return this.y0(x, z) + this.mem.hauteur(x, z) - this.charge * (1 - Math.min(1, this.bord(x, z)) ** 2) * 3; }
    normale(x, z) { const e = 3, a = this.hauteur(x - e, z), b = this.hauteur(x + e, z), c = this.hauteur(x, z - e), d = this.hauteur(x, z + e); return V.norm([(a - b) / (2 * e), 1, (c - d) / (2 * e)]); }
    // forme au repos et poids de la rosée pour des points fixes (fibres, perles) : calculés une fois
    _repos(F, pas, ix, iz) {
      const n = F.length / pas, c = new Float32Array(n * 2 * (ix.length));
      for (let i = 0; i < n; i++) for (let k = 0; k < ix.length; k++) {
        const x = F[i * pas + ix[k]], z = F[i * pas + iz[k]], o = (i * ix.length + k) * 2;
        c[o] = this.y0(x, z); c[o + 1] = (1 - Math.min(1, this.bord(x, z)) ** 2) * 3;
      }
      return c;
    }
    haut2(x, z, c, o) { return c[o] + this.mem.hauteur(x, z) - this.charge * c[o + 1]; }
    troue(x, z) { for (const t of this.trous) if ((x - t.x) ** 2 + (z - t.z) ** 2 < t.r * t.r) return true; return false; }
    // tirage de fibres : dens(x,z) dans [0,1] ; orient(x,z) -> angle préféré ou null ; renvoie [x0,z0,x1,z1,couche,brillance,alea,0]*
    tirerFibres(n, Lmed, Lsig, dens, orient, ext) {
      const R = this.R, out = new Float32Array(n * 8), e = ext || [-200, -90, 200, 220]; let k = 0, guard = 0;
      while (k < n && guard++ < n * 40) {
        const x = e[0] + R() * (e[2] - e[0]), z = e[1] + R() * (e[3] - e[1]); if (!this.dedans(x, z)) continue;
        if (R() > dens(x, z)) continue;
        const L = Math.exp(Math.log(Lmed) + gauss(R) * Lsig);
        const o = orient ? orient(x, z) : null, a = o === null ? R() * TAU : o + gauss(R) * 0.45;
        const x1 = x + Math.cos(a) * L, z1 = z + Math.sin(a) * L; if (!this.dedans(x1, z1)) continue;
        out.set([x, z, x1, z1, R() * R() * 2.2, R() * 0.6 + 0.4, R(), 0], k * 8); k++;
      }
      return out.subarray(0, k * 8);
    }
    ajouterFil(A, B, nappeA, sag, role) { const f = { A, B, nappeA, sag, role, L: V.dist(A, B), ph: this.R() * TAU, sec: 0 }; this.fils.push(f); return f; }
    // rosée : micro-perles sur les fibres de la nappe ; perles sur les fils (colliers plus réguliers si regulier)
    preparerRosee(nNappe, taille, regulier) {
      const R = this.R, f = this.fibres; this.rosNappe = new Float32Array(nNappe * 6); this.tailleRosee = taille || 0.09;
      for (let i = 0; i < nNappe; i++) {
        const k = (R() * f.length / 8 | 0) * 8, t = R();
        this.rosNappe.set([lerp(f[k], f[k + 2], t), lerp(f[k + 1], f[k + 3], t), f[k + 4], R(), Math.exp(gauss(R) * 0.5), R() * TAU], i * 6);
      }
      for (const fl of this.fils) {
        const pas = regulier ? 1.6 + R() * 0.8 : 2.5 + R() * 4, n = Math.round(fl.L / pas); fl.gt = new Float32Array(n * 3);
        for (let j = 0; j < n; j++) { fl.gt[j * 3] = regulier ? (j + 0.5 + gauss(R) * 0.12) / n : R(); fl.gt[j * 3 + 1] = (regulier ? (j % 2 ? 0.45 : 1) * Math.exp(gauss(R) * 0.25) : Math.exp(gauss(R) * 0.55)) * (fl.role === 'amarre' ? 1.1 : 0.9); fl.gt[j * 3 + 2] = R(); }
      }
    }
    // éclat d'un segment de soie, vu depuis la caméra
    eclat(x0, y0, z0, x1, y1, z1, net) {
      let tx = x1 - x0, ty = y1 - y0, tz = z1 - z0; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      const cp = this.cam.p; let vx = cp[0] - x0, vy = cp[1] - y0, vz = cp[2] - z0; const lv = Math.hypot(vx, vy, vz); vx /= lv; vy /= lv; vz /= lv;
      return eclatFil(tx, ty, tz, vx, vy, vz, this.lum.L, net);
    }
    dessinerFeutre() {
      const g = this.couche('feutre'), cam = this.cam, F = this.feutre, L = this.lotsF || (this.lotsF = new LotFils(8)), a = {}, b = {};
      L.vider(); const ros = this.reg.rosee, tr = this.trous.length, kf = this.feutreGain || 1;
      const C = this._cFeutre || (this._cFeutre = this._repos(F, 8, [0, 2], [1, 3]));
      for (let k = 0; k < F.length; k += 8) {
        const x0 = F[k], z0 = F[k + 1], x1 = F[k + 2], z1 = F[k + 3];
        if (tr && this.troue((x0 + x1) / 2, (z0 + z1) / 2)) continue;
        const y0 = this.haut2(x0, z0, C, k / 2) + F[k + 4], y1 = this.haut2(x1, z1, C, k / 2 + 2) + F[k + 4];
        cam.proj(x0, y0, z0, a); cam.proj(x1, y1, z1, b); if (!a.ok || !b.ok) continue;
        L.ajouter(a.x, a.y, b.x, b.y, clamp(this.eclat(x0, y0, z0, x1, y1, z1, 25) * (0.55 + ros * 0.5) * F[k + 5] * kf, 0, 0.999));
      }
      const col = couleurSoie(this.reg.nuit);
      L.tracer(g, i => col(i, 8), i => 0.07 + i * 0.04, 0.5, 99);
    }
    // contour de la nappe (pour le voile laiteux)
    contour() {
      if (this._contour) return this._contour; const pts = [], c = this.centreNappe || [0, 0, 0];
      for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, dx = Math.cos(a), dz = Math.sin(a); let lo = 0, hi = 400;
        for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (this.bord(c[0] + dx * m, c[2] + dz * m) < 1) lo = m; else hi = m; }
        pts.push([c[0] + dx * lo * 0.985, c[2] + dz * lo * 0.985]); }
      return (this._contour = pts);
    }
    // voile : la soie trop fine pour être résolue, qui blanchit la nappe (plus dense vers son cœur, plus blanche avec la rosée)
    voile(ctx) {
      const cam = this.cam, o = {}, C = this.coeurVoile || this.centreNappe || [0, 0, 0], M = this.centreNappe || C, ros = this.reg.rosee, nuit = this.reg.nuit;
      const c = cam.proj(C[0], this.hauteur(C[0], C[2]) + 2, C[2], {}), r = Math.max(this.w, this.h) * 0.45;
      const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r), k = (this.voileGain || 1) * (0.5 + 0.7 * ros) * 0.4;
      g.addColorStop(0, nuit ? 'rgba(170,190,240,' + (0.16 * k) + ')' : 'rgba(250,244,226,' + (0.2 * k) + ')');
      g.addColorStop(1, nuit ? 'rgba(120,140,200,' + (0.05 * k) + ')' : 'rgba(236,230,210,' + (0.06 * k) + ')');
      ctx.fillStyle = g;
      // bord effiloché : trois contours de plus en plus resserrés, chacun ajoute un peu de voile
      for (const e of [1, 0.93, 0.84]) {
        ctx.beginPath(); let n = 0;
        for (const p of this.contour()) { const x = M[0] + (p[0] - M[0]) * e, z = M[2] + (p[1] - M[2]) * e; cam.proj(x, this.hauteur(x, z), z, o); n++ === 0 ? ctx.moveTo(o.x, o.y) : ctx.lineTo(o.x, o.y); }
        ctx.closePath(); ctx.fill();
      }
    }
    // nappe : voile + feutre (mis en cache) + fibres individuelles + micro-perles de rosée (ajoutées au lot de gouttes)
    dessinerNappe(ctx) {
      const cam = this.cam, col = couleurSoie(this.reg.nuit), ros = this.reg.rosee;
      this.voile(ctx);
      this.feutreAge++;
      if (this.feutreVer !== cam.version || (this.mem.energie > 60 && this.feutreAge > 2) || this.feutreAge > 30) { this.dessinerFeutre(); this.feutreVer = cam.version; this.feutreAge = 0; }
      this.poser(ctx, 'feutre');
      const L = this.lots, F = this.fibres, a = {}, b = {}, tr = this.trous.length, kb = this.fibreGain || 0.62; L.vider();
      const C = this._cFibres || (this._cFibres = this._repos(F, 8, [0, 2], [1, 3]));
      for (let k = 0; k < F.length; k += 8) {
        const x0 = F[k], z0 = F[k + 1], x1 = F[k + 2], z1 = F[k + 3];
        if (tr && this.troue((x0 + x1) / 2, (z0 + z1) / 2)) continue;
        const y0 = this.haut2(x0, z0, C, k / 2) + F[k + 4], y1 = this.haut2(x1, z1, C, k / 2 + 2) + F[k + 4];
        cam.proj(x0, y0, z0, a); cam.proj(x1, y1, z1, b); if (!a.ok || !b.ok) continue;
        L.ajouter(a.x, a.y, b.x, b.y, clamp(this.eclat(x0, y0, z0, x1, y1, z1, 70) * F[k + 5] * kb, 0, 0.999));
      }
      L.tracer(ctx, i => col(i, 12), i => 0.1 + i * 0.07, 0.55, 8);
      const G = this.gouttes, RN = this.rosNappe, nMax = Math.round(RN.length / 6 * Math.min(1, ros * 1.15)), Lm = this.lum.L, cp = cam.p, ts = this.tailleRosee;
      const CR = this._cRosee || (this._cRosee = this._repos(RN, 6, [0], [1]));
      for (let i = 0; i < nMax; i++) {
        const o = i * 6, x = RN[o], z = RN[o + 1]; if (tr && this.troue(x, z)) continue;
        const y = this.haut2(x, z, CR, i * 2) + RN[o + 2] + 0.15;
        cam.proj(x, y, z, a); if (!a.ok || a.x < -5 || a.y < -5 || a.x > this.w + 5 || a.y > this.h + 5) continue;
        let vx = cp[0] - x, vy = cp[1] - y, vz = cp[2] - z; const lv = Math.hypot(vx, vy, vz); vx /= lv; vy /= lv; vz /= lv;
        const th = RN[o + 5] + this.mem.vitesse(x, z) * 0.004, nx = Math.sin(th) * 0.6, nz = Math.cos(th) * 0.6;
        const r = ts * RN[o + 4] * (0.6 + ros) * a.s;
        G.ajouter(a.x, a.y, r, 0.6 + 0.6 * Math.max(0, -(Lm[0] * vx + Lm[1] * vy + Lm[2] * vz)), scintille(nx, 0.55, nz, Lm, vx, vy, vz, this.seuilEclat) * 0.9, this.flou ? this.flou(a.s) : 0);
      }
    }
    // position d'un point d'un fil (chaînette + balancement au vent)
    pointFil(f, t, out) {
      const A = f.A, B = f.B, vt = this.t, wv = this.reg.vent, sw = Math.sin(t * PI);
      if (f._t !== vt) { f._t = vt; f._g = ARN.vent(vt, A[0] + B[0], A[2] + B[2], wv); f._ya = f.nappeA ? this.hauteur(A[0], A[2]) : A[1]; }
      const g = f._g, ya = f._ya, yb = f.nappeB ? this.hauteur(B[0], B[2]) : B[1];
      const amp = f.L * (0.025 * wv + 0.004) * sw + f.sec * 3 * Math.sin(vt * 40 + f.ph) * sw;
      out[0] = lerp(A[0], B[0], t) + g[0] * amp * 1.4; out[1] = lerp(ya, yb, t) - f.L * f.sag * (1 + this.reg.rosee) * 4 * t * (1 - t); out[2] = lerp(A[2], B[2], t) + g[1] * amp * 1.4 + f.sec * 2 * sw;
      return out;
    }
    dessinerFils(ctx) {
      const cam = this.cam, col = couleurSoie(this.reg.nuit), ros = this.reg.rosee, G = this.gouttes, Lm = this.lum.L, cp = cam.p, kr = this.tailleRoseeFil || 0.28;
      const LT = this.lotsT, a = {}, b = {}, kf = this.filGain || 1; LT.vider(); const P0 = [0, 0, 0], P1 = [0, 0, 0];
      for (const f of this.fils) {
        const n = Math.max(3, Math.min(10, Math.round(f.L / 18)));
        this.pointFil(f, 0, P0); cam.proj(P0[0], P0[1], P0[2], a);
        for (let j = 1; j <= n; j++) {
          this.pointFil(f, j / n, P1); cam.proj(P1[0], P1[1], P1[2], b);
          if (a.ok && b.ok) LT.ajouter(a.x, a.y, b.x, b.y, clamp(this.eclat(P0[0], P0[1], P0[2], P1[0], P1[1], P1[2], 90) * (f.role === 'amarre' ? 0.7 : 0.6) * kf, 0, 0.999));
          P0[0] = P1[0]; P0[1] = P1[1]; P0[2] = P1[2]; a.x = b.x; a.y = b.y; a.ok = b.ok; a.s = b.s;
        }
        if ((ros > 0.02 || f.glu) && f.gt) {
          const gt = f.gt;
          for (let j = 0; j < gt.length; j += 3) {
            if (gt[j + 2] > ros * 1.1) continue;
            this.pointFil(f, gt[j], P1); cam.proj(P1[0], P1[1], P1[2], b); if (!b.ok) continue;
            let vx = cp[0] - P1[0], vy = cp[1] - P1[1], vz = cp[2] - P1[2]; const lv = Math.hypot(vx, vy, vz); vx /= lv; vy /= lv; vz /= lv;
            const r = (f.glu ? 0.3 : kr * (0.5 + ros)) * gt[j + 1] * b.s, /* perles de glu des fils à ressort : visibles même sans rosée */ th = gt[j + 2] * 40 + Math.sin(this.t * 2 + f.ph) * 0.15 * this.reg.vent + f.sec * Math.sin(this.t * 30);
            G.ajouter(b.x, b.y + r * 0.3, r, 0.7 + 0.5 * Math.max(0, -(Lm[0] * vx + Lm[1] * vy + Lm[2] * vz)), scintille(Math.sin(th) * 0.7, 0.3, Math.cos(th) * 0.7, Lm, vx, vy, vz, this.seuilEclat), this.flou ? this.flou(b.s) : 0);
          }
        }
      }
      LT.tracer(ctx, i => col(i, 12), i => 0.1 + i * 0.06, this.largeurFil || 0.55, 9);
    }
    rayonNappe(sx, sy) {
      const d = this.cam.rayon(sx, sy), p = this.cam.p; let tPrev = 0, fPrev = p[1] - this.hauteur(p[0], p[2]);
      for (let t = 20; t < 2500; t += 6) {
        const x = p[0] + d[0] * t, y = p[1] + d[1] * t, z = p[2] + d[2] * t, f = y - this.hauteur(x, z);
        if (f < 0 && fPrev >= 0) { let a = tPrev, b = t; for (let k = 0; k < 12; k++) { const m = (a + b) / 2, X = p[0] + d[0] * m, Z = p[2] + d[2] * m; if (p[1] + d[1] * m - this.hauteur(X, Z) > 0) a = m; else b = m; } const X = p[0] + d[0] * a, Z = p[2] + d[2] * a; return this.dedans(X, Z) ? [X, Z] : null; }
        tPrev = t; fPrev = f;
      }
      return null;
    }
    dessinerProie(ctx, p) {
      const o = this.cam.proj(p.x, p.y, p.z, {}); if (!o.ok) return;
      const dir = this.cam.proj(p.x + Math.sin(p.ang) * 5, p.y, p.z + Math.cos(p.ang) * 5, {});
      const ang = Math.atan2(dir.y - o.y, dir.x - o.x);
      if (p.dans > 0) { if (p.dans > 0.15) return; ctx.save(); const e = this._bouche; if (e) { ctx.beginPath(); ctx.ellipse(e.x, e.y, e.rx, e.ry, e.rot, 0, TAU); ctx.clip(); } ctx.globalAlpha = 1 - p.dans * 6; }
      insecte(ctx, p.type, o.x, o.y, o.s, ang, this.t, { ailes: p.ailes, marche: p.etat === 'pose' ? 1 : 0, alpha: p.alpha });
      if (p.dans > 0) ctx.restore();
    }
    // lueur qui remplace l'araignée masquée
    lueur(ctx, pos) {
      const o = this.cam.proj(pos[0], pos[1], pos[2], {}); if (!o.ok) return;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; const R = 6 + 2 * Math.sin(this.t * 2);
      ctx.drawImage(ARN.preparerSprites().halo, o.x - R, o.y - R, 2 * R, 2 * R); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }

  // ══ Agélène à labyrinthe (Agelena labyrinthica) ══════════════════
  // Nappe de soie sèche, dense et désordonnée, tendue sur la bruyère ; au fond, l'entonnoir : un tube de soie
  // qui s'enfonce dans la végétation et s'ouvre à l'arrière (sortie de secours) ; au-dessus, un labyrinthe de fils
  // d'interception où les insectes se heurtent avant de tomber sur la nappe. L'araignée attend à l'entrée du tube,
  // pattes antérieures posées sur la nappe, sent la vibration, jaillit, mord, et rentre à reculons avec sa proie.
  class Agelene extends Nappe {
    constructor(opts) {
      super(opts, { rosee: 0.6, vent: 0.25 });
      this.nom = 'Agélène à labyrinthe'; this.latin = 'Agelena labyrinthica'; this.cle = 'agelene';
      this.actions = [{ id: 'insecte', nom: 'Insecte' }, { id: 'effleurer', nom: 'Effleurer' }, { id: 'criquet', nom: 'Criquet' }];
      this.modes = ['insecte', 'effleurer', 'criquet'];
      this.batir();
      this.lumiere();
      this.gestes = new Gestes(this.cam, { lmin: -0.75, lmax: 0.75, tmin: 0.2, tmax: 1.05, dmin: 70, dmax: 620 }, (x, y) => this.toucher(x, y));
      this.araignee = new Araignee('agelene');
      this.araignee.sol = (x, y, z) => this.solAraignee(x, y, z);
      this.etat = 'affut'; this.te = 0; this.s = 0; this.cap = Math.atan2(this.axe[0], this.axe[2]); this.proie = null;
      this.placerAffut(true);
    }
    lumiere() { this.lum = this.reg.nuit ? Lumiere.creer([-0.35, 0.55, 0.75], true) : Lumiere.creer([0.42, 0.26, 0.86], false); }
    cadrer() {
      const portrait = this.h > this.w;
      this.vue = portrait ? { lacet: -0.12, tangage: 0.78, dist: 430 } : { lacet: -0.1, tangage: 0.66, dist: 560 };
      if (!this._cadre) { this.cam.orbite([-40, 0, 100], this.vue.lacet, this.vue.tangage, this.vue.dist, portrait ? 44 : 38); this.gestes.viser(this.vue.lacet, this.vue.tangage, this.vue.dist); this._cadre = true; }
      else this.cam.orbite(this.cam.cible, this.cam.lacet, this.cam.tangage, this.cam.dist, portrait ? 44 : 38);
    }

    // ── géométrie ──
    bord(x, z) { // rayon réduit par rapport au contour irrégulier de la nappe (1 = bord)
      const X = x / 168, Z = (z - 62) / 128, th = Math.atan2(Z, X);
      const rb = 1 + 0.11 * bruit2(Math.cos(th) * 1.6 + 4, Math.sin(th) * 1.6 + 2) + 0.05 * Math.sin(3 * th + 1.3);
      return Math.hypot(X, Z) / rb;
    }
    loc(x, z) { const dx = x - this.M[0], dz = z - this.M[2]; return [dx * this.axe[0] + dz * this.axe[2], dx * this.lat[0] + dz * this.lat[2]]; } // [le long de l'axe, latéral]
    dedans(x, z) { const [al, la] = this.loc(x, z); if (al < -4 && Math.abs(la) < 52) return false; return this.bord(x, z) < 1; }
    // forme au repos (hamac qui remonte vers les bords et en capuchon autour de l'entrée du tube)
    y0(x, z) {
      const b = this.bord(x, z); let y = 16 * b * b - 4;
      const [al, la] = this.loc(x, z), aa = Math.abs(la);
      y += 30 * Math.exp(-(((aa - 24) / 17) ** 2)) * Math.exp(-Math.max(0, al) / 34) * smooth(-30, 2, al + 25);
      y += 7 * Math.exp(-Math.max(0, al) / 26) * Math.exp(-((la / 22) ** 2));
      for (const p of this.percees) { const d2 = (x - p[0]) ** 2 + (z - p[2]) ** 2; y += 5 * Math.exp(-d2 / 70); }
      return y;
    }
    // tube : axe de Bézier depuis l'entrée vers l'arrière et le bas ; rayon qui se resserre après le pavillon
    tube(s) {
      const P = this.tubeP, u = 1 - s, b0 = u * u * u, b1 = 3 * u * u * s, b2 = 3 * u * s * s, b3 = s * s * s;
      const c = [0, 1, 2].map(k => b0 * P[0][k] + b1 * P[1][k] + b2 * P[2][k] + b3 * P[3][k]);
      const d = [0, 1, 2].map(k => 3 * u * u * (P[1][k] - P[0][k]) + 6 * u * s * (P[2][k] - P[1][k]) + 3 * s * s * (P[3][k] - P[2][k]));
      const T = V.norm(d), N = V.norm(V.madd([0, 1, 0], T, -T[1])), B = V.cross(T, N);
      return { c, T, N, B, r: 8.5 + 19 * Math.exp(-s / 0.06) + 0.8 * Math.sin(s * 17) + 0.5 * Math.sin(s * 41) };
    }
    batir() {
      const R = this.R;
      this.M = [-72, 0, 170]; this.axe = V.norm([0.55, 0, -0.84]); this.lat = [-this.axe[2], 0, this.axe[0]];
      this.centreNappe = [0, 0, 62]; this.coeurVoile = [-55, 0, 145]; this.voileGain = 1.1;
      // brins de bruyère qui percent la nappe
      this.percees = [];
      for (let i = 0; i < 3; i++) {
        let x, z; do { x = (R() - 0.5) * 280; z = 62 + (R() - 0.5) * 210; } while (this.bord(x, z) > 0.8 || this.loc(x, z)[0] < 30 && Math.abs(this.loc(x, z)[1]) < 60);
        this.percees.push([x, 0, z]);
      }
      this.mem = new Membrane(46, 36, -200, -90, 200, 220, (x, z) => this.dedans(x, z), 1000, 4.5);
      this.M[1] = this.y0(this.M[0] + this.axe[0] * 2, this.M[2] + this.axe[2] * 2);
      const Hc = [this.M[0] - this.axe[0] * 8, this.M[1] + 15, this.M[2] - this.axe[2] * 8]; this.Hc = Hc;
      // le tube file vers l'arrière puis tourne à gauche et plonge dans la bruyère (on le voit de profil)
      const back = V.mul(this.axe, -1);
      this.tubeP = [Hc, V.add(V.madd(Hc, back, 40), [-6, -2, 0]), V.add(V.madd(Hc, back, 62), [-52, -18, 0]), V.add(V.madd(Hc, back, 58), [-118, -58, 0])];
      this.anneaux = []; for (let i = 0; i <= 44; i++) this.anneaux.push(this.tube(i / 44));
      // ── fibres de la nappe : orientées vers l'entonnoir près de lui, au hasard ailleurs, plus denses vers le tube
      const q = this.reg.qualite, NF = [1500, 2600, 3600][q], NFe = [6000, 12000, 17000][q];
      const dM = (x, z) => Math.hypot(x - this.M[0], z - this.M[2]);
      // pistes : bandes rayonnantes plus denses et mieux alignées, là où l'araignée court le plus souvent
      this.pistes = []; for (let i = 0; i < 9; i++) this.pistes.push(Math.atan2(-this.axe[2], -this.axe[0]) + PI + (i / 8 - 0.5) * 2.3 + (R() - 0.5) * 0.15);
      const piste = (x, z) => { const a = Math.atan2(z - this.M[2], x - this.M[0]); let m = 0; for (const p of this.pistes) { const d = Math.atan2(Math.sin(a - p), Math.cos(a - p)); m = Math.max(m, Math.exp(-(d * d) / 0.006)); } return m * smooth(20, 60, dM(x, z)); };
      const dens = (x, z) => (0.3 + 2.4 * Math.exp(-dM(x, z) / 55) + 0.5 * smooth(0.75, 1, this.bord(x, z)) + 1.1 * piste(x, z)) / 4.3;
      const orient = (x, z) => this.R() < 0.35 + 0.45 * Math.exp(-dM(x, z) / 90) + 0.5 * piste(x, z) ? Math.atan2(this.M[2] - z, this.M[0] - x) : null;
      this.fibres = this.tirerFibres(NF, 16, 0.5, dens, orient); this.feutre = this.tirerFibres(NFe, 7, 0.45, dens, orient);
      // ── végétation
      const plantes = [], P = (pl, bas, haut) => plantes.push({ ram: pl, bas, haut });
      for (let i = 0; i < 16; i++) { // pourtour : bas devant (ne masque pas la nappe), plus haut derrière
        const th = i / 16 * TAU + (R() - 0.5) * 0.3, k = 1.06 + R() * 0.22, x = Math.cos(th) * 168 * k, z = 62 + Math.sin(th) * 128 * k;
        const dos = smooth(-40, 180, z), haut = lerp(-45 + R() * 30, 30 + R() * 80, dos);
        const ram = ARN.bruyere(R, x, z, -170, haut); P(ram, true, false);
      }
      for (const p of this.percees) { const ram = ARN.bruyere(R, p[0], p[2], -170, 25 + R() * 45); ram.forEach(r => r.pts.forEach(pt => { pt[0] = lerp(pt[0], p[0], 0.6); pt[2] = lerp(pt[2], p[2], 0.6); })); P(ram, true, true); }
      // genêts plus hauts derrière (portent le haut du labyrinthe)
      for (let i = 0; i < 5; i++) { const x = -150 + i * 75 + (R() - 0.5) * 30, z = 205 + R() * 40; const ram = ARN.bruyere(R, x, z, -170, 120 + R() * 50); ram.forEach(r => { r.genet = true; r.feuille = false; r.ep *= 0.8; }); P(ram, true, false); }
      // brins dans le tube : la végétation qui l'entoure
      for (let i = 0; i < 3; i++) { const a = this.anneaux[14 + (R() * 26 | 0)]; const ram = ARN.bruyere(R, a.c[0] + (R() - 0.5) * 50, a.c[2] + (R() - 0.2) * 40, -170, a.c[1] + 15 + R() * 30); P(ram, false, false); plantes[plantes.length - 1].devantTube = true; }
      this.plantes = plantes;
      this.loin = []; for (let i = 0; i < 34; i++) { const x = (R() - 0.5) * 900, z = 280 + R() * 420; this.loin.push(ARN.bruyere(R, x, z, -200, 40 + R() * 160)); }
      this.avant = []; for (let i = 0; i < 2; i++) { const x = (i < 1 ? -1 : 1) * (150 + R() * 60), z = -150 + R() * 40; this.avant.push(ARN.bruyere(R, x, z, -260, -60 + R() * 40)); }
      // points d'accroche sur les rameaux
      const acc = []; for (const pl of plantes) for (const rm of pl.ram) for (let i = 1; i < rm.pts.length; i++) acc.push(rm.pts[i]);
      // ── amarres du bord vers les rameaux voisins
      const ajouterFil = (A, B, nappeA, sag, role) => this.ajouterFil(A, B, nappeA, sag, role);
      for (let i = 0; i < 90; i++) {
        const th = R() * TAU; let k = 0.98, x, z; do { x = Math.cos(th) * 168 * k; z = 62 + Math.sin(th) * 128 * k; k -= 0.02; } while (!this.dedans(x, z) && k > 0.5);
        if (!this.dedans(x, z)) continue;
        let best = null, bd = 1e9; for (let j = 0; j < 40; j++) { const p = acc[R() * acc.length | 0], d = Math.hypot(p[0] - x, p[2] - z) + Math.abs(p[1] - this.y0(x, z)) * 0.5; if (d < bd && d > 8) { bd = d; best = p; } }
        if (best && bd < 90) ajouterFil([x, 0, z], best, true, 0.02, 'amarre');
      }
      // ── labyrinthe : fils d'interception entre rameaux au-dessus de la nappe, et fils qui descendent sur la nappe
      const hauts = acc.filter(p => p[1] > 12 && p[1] < 140 && this.bord(p[0], p[2]) < 1.35);
      // nœuds libres du labyrinthe : les fils se croisent et s'attachent entre eux au-dessus de la nappe
      const noeuds = hauts.slice();
      for (let i = 0; i < 60; i++) { let x, z; do { x = (R() - 0.5) * 300; z = 62 + (R() - 0.5) * 230; } while (!this.dedans(x, z)); noeuds.push([x, this.y0(x, z) + 25 + R() * R() * 80, z]); }
      for (let i = 0; i < 220 && noeuds.length > 2; i++) {
        const a = noeuds[R() * noeuds.length | 0]; let b = null;
        for (let j = 0; j < 30; j++) { const c = noeuds[R() * noeuds.length | 0], d = V.dist(a, c); if (d > 18 && d < 95) { b = c; break; } }
        if (b) ajouterFil(a, b, false, 0.01 + R() * 0.025, 'labyrinthe');
      }
      for (let i = 0; i < 120 && noeuds.length; i++) {
        let x, z; do { x = (R() - 0.5) * 320; z = 62 + (R() - 0.5) * 240; } while (!this.dedans(x, z));
        let b = null; for (let j = 0; j < 40; j++) { const c = noeuds[R() * noeuds.length | 0]; if (Math.hypot(c[0] - x, c[2] - z) < 45 && c[1] > this.y0(x, z) + 15) { b = c; break; } }
        if (b) ajouterFil([x, 0, z], b, true, 0.005, 'labyrinthe');
      }
      // bordure effilochée : fils courts qui débordent du contour
      for (let i = 0; i < 160; i++) {
        const th = R() * TAU; let k = 0.99, x, z; do { x = Math.cos(th) * 168 * k; z = 62 + Math.sin(th) * 128 * k; k -= 0.02; } while (!this.dedans(x, z) && k > 0.5);
        if (!this.dedans(x, z)) continue; const L = 6 + R() * 22, a = th + (R() - 0.5) * 1.2;
        this.ajouterFil([x, 0, z], [x + Math.cos(a) * L, this.y0(x, z) + (R() - 0.6) * 10, z + Math.sin(a) * L], true, 0.04 + R() * 0.06, 'bord');
      }
      // ── rosée : micro-perles sur la nappe ; perles irrégulières sur les fils secs
      this.preparerRosee(4200, 0.09, false);
    }
    // pied de l'araignée : sur la nappe, ou sur le plancher du tube quand il est derrière l'entrée
    solAraignee(x, y, z) {
      const [al] = this.loc(x, z);
      if (al < -3) { const s = clamp(-al / 100, 0, 1), a = this.tube(s); return [x, a.c[1] - a.r * 0.82, z]; }
      return [x, this.hauteur(x, z) + 0.3, z];
    }
    placerAffut(immediat) {
      const A = this.araignee, nuit = this.reg.nuit;
      const d = nuit ? 38 : -5; const x = this.M[0] + this.axe[0] * d, z = this.M[2] + this.axe[2] * d;
      this.but = [x, z]; if (immediat) { this.px = x; this.pz = z; this.cap = Math.atan2(this.axe[0], this.axe[2]); this.majAraignee(0); A.placer(); }
    }
    majAraignee(dt, vit) {
      const A = this.araignee; let y, n;
      if (this.s > 0) { const a = this.tube(this.s); y = a.c[1] - a.r * 0.82 + A.haut; n = a.N; this.px = a.c[0]; this.pz = a.c[2]; }
      else { y = this.hauteur(this.px, this.pz) + A.haut; n = this.normale(this.px, this.pz); }
      A.pos = [this.px, y, this.pz]; A.repere([Math.sin(this.cap), 0, Math.cos(this.cap)], n);
      if (dt) A.pas(dt, vit || 0); else A.ik();
      // l'araignée pèse sur la nappe
      if (this.s <= 0) this.mem.pousser(this.px, this.pz, -900, 6);
    }

    // ── interaction ──
    toucher(sx, sy) {
      const q = this.rayonNappe(sx, sy); if (!q) return;
      if (this.mode === 'effleurer') { this.mem.frapper(q[0], q[1], -260, 7); this.alerte(q[0], q[1], false); }
      else this.lacher(q[0], q[1], this.mode === 'criquet' ? 'criquet' : 'mouche');
    }
    lacher(x, z, type) {
      if (this.proies.length > 2) return;
      const R = this.R, ty = type || (R() < 0.7 ? 'mouche' : 'criquet'), cote = R() < 0.5 ? -1 : 1;
      // la mouche arrive en vol de côté, heurte un fil du labyrinthe, tombe ; le criquet saute sur la nappe
      this.proies.push({ type: ty, x: x + cote * 260, z: z - 60, y: this.hauteur(x, z) + 70, vy: ty === 'criquet' ? 420 : 0, etat: 'vol', t: 0, ang: cote > 0 ? PI : 0, vie: 6 + R() * 4, ailes: 1, touche: false, bx: x, bz: z, x0: x + cote * 260, z0: z - 60 });
      this.signaler('arrivee', { type: ty });
    }
    alerte(x, z, proie) { if (this.etat === 'affut' || this.etat === 'repos') { this.etat = 'alerte'; this.te = 0; this.cibleV = [x, z]; this.alerteProie = proie; } }

    // ── pas de simulation ──
    pas(dt) {
      dt = Math.min(dt, 0.05); this.t += dt; const R = this.R, A = this.araignee;
      this.gestes.pas(dt);
      // vent : souffle lent sur la nappe ; rosée : poids
      const vf = this.reg.vent; this.charge = this.reg.rosee * 0.8;
      if (vf > 0.01) for (let k = 0; k < 3; k++) { const x = (R() - 0.5) * 300, z = 62 + (R() - 0.5) * 220; this.mem.pousser(x, z, 1400 * vf * bruit2(this.t * 0.7 + k, x * 0.01), 40); }
      // arrivées spontanées
      if (this.auto) { this.prochaine -= dt; if (this.prochaine <= 0 && !this.proies.length && (this.etat === 'affut' || this.etat === 'repos')) { this.prochaine = 9 + R() * 12; let x, z; do { x = (R() - 0.5) * 240; z = 40 + (R() - 0.5) * 160; } while (!this.dedans(x, z)); this.lacher(x, z); } }
      // proies
      for (const p of this.proies) {
        p.t += dt;
        if (p.etat === 'vol') { // approche : vol ondulant (ou saut parabolique du criquet) jusqu'au-dessus du point visé
          const k = Math.min(1, p.t / (p.type === 'criquet' ? 0.7 : 1.4)), e = k * k * (3 - 2 * k);
          p.x = lerp(p.x0, p.bx, e) + (p.type === 'criquet' ? 0 : Math.sin(p.t * 11) * 6); p.z = lerp(p.z0, p.bz, e);
          p.y = this.hauteur(p.bx, p.bz) + (p.type === 'criquet' ? 30 + 90 * Math.sin(k * PI) : 70 + Math.sin(p.t * 7) * 5);
          p.ang = Math.atan2(p.bx - p.x0, p.bz - p.z0); p.ailes = 1;
          if (k >= 1) { p.etat = 'chute'; p.t = 0; p.vy = p.type === 'criquet' ? -200 : 0; }
        } else if (p.etat === 'chute') {
          p.vy -= 2400 * dt; p.y += p.vy * dt; p.ang += dt * 6;
          if (!p.touche && p.y < this.hauteur(p.x, p.z) + 55) { p.touche = true; p.vy *= 0.3; for (const f of this.fils) if (f.role === 'labyrinthe' && Math.abs(f.B[0] - p.x) + Math.abs(f.B[2] - p.z) < 90) f.sec = 1; }
          const hy = this.hauteur(p.x, p.z);
          if (p.y <= hy) { p.y = hy; p.etat = 'pose'; p.t = 0; this.mem.frapper(p.x, p.z, -520 * (p.type === 'criquet' ? 1.5 : 1), 6); this.signaler('chute', { type: p.type }); }
        } else if (p.etat === 'pose') {
          // la proie se débat : battements d'ailes, petits sauts, tentatives de marche
          const fort = p.type === 'criquet' ? 1.6 : 1;
          if (Math.sin(p.t * 3.1 + p.ang) > -0.2) { this.mem.pousser(p.x, p.z, Math.sin(p.t * 120) * 5200 * fort, 5); p.ailes = 1; } else p.ailes = 0.2;
          p.x += Math.cos(p.ang) * dt * 3; p.z += Math.sin(p.ang) * dt * 3; if (!this.dedans(p.x, p.z)) p.ang += PI;
          p.y = this.hauteur(p.x, p.z) + 0.5;
          if (p.t > p.vie && this.proie !== p) { p.etat = 'envol'; p.t = 0; }
        } else if (p.etat === 'envol') { p.y += dt * 90; p.x += dt * 40; p.ailes = 1; if (p.t > 1.6) p.mort = true; }
        else if (p.etat === 'prise') { p.ailes = Math.max(0, 1 - p.t * 0.8) * (Math.sin(p.t * 20) > 0 ? 1 : 0); if (p.t < 1.2) this.mem.pousser(p.x, p.z, Math.sin(p.t * 90) * 2500 * (1 - p.t / 1.2), 5); }
      }
      this.proies = this.proies.filter(p => !p.mort);
      // la vibration atteint l'araignée : elle lit la nappe sous ses pattes avant
      if (this.etat === 'affut' || this.etat === 'repos') {
        let sens = 0; for (const p of A.pattes) if (p.pr < 2) sens = Math.max(sens, Math.abs(this.mem.vitesse(p.pied[0], p.pied[2])));
        if (sens > 9) { const pr = this.proies.find(p => p.etat === 'pose'); if (pr) this.alerte(pr.x, pr.z, true); }
      }
      this.comportement(dt);
      this.mem.pas(dt);
      for (const f of this.fils) f.sec *= Math.exp(-dt * 3);
    }
    comportement(dt) {
      const A = this.araignee; this.te += dt; let vit = 0;
      const tourner = (cible, k) => { const d = Math.atan2(Math.sin(cible - this.cap), Math.cos(cible - this.cap)); this.cap += d * Math.min(1, dt * k); return Math.abs(d); };
      const aller = (x, z, v, recul) => {
        const dx = x - this.px, dz = z - this.pz, d = Math.hypot(dx, dz); if (d < 0.5) return d;
        const k = Math.min(d, v * dt); this.px += dx / d * k; this.pz += dz / d * k; vit = v;
        if (!recul) tourner(Math.atan2(dx, dz), 14); return d;
      };
      const nuit = this.reg.nuit;
      switch (this.etat) {
        case 'affut': case 'repos': {
          this.txt = nuit ? 'La nuit, elle guette hors du tube, sur la nappe' : 'À l’affût à l’entrée du tube, pattes avant sur la nappe';
          this.placerAffut(false); if (this.s > 0) { this.s = Math.max(0, this.s - dt * 0.4); vit = 40; }
          else { const d = aller(this.but[0], this.but[1], 60, true); if (d < 1) tourner(Math.atan2(this.axe[0], this.axe[2]), 4); }
          break;
        }
        case 'alerte': {
          this.txt = 'Une vibration…'; const [x, z] = this.cibleV; tourner(Math.atan2(x - this.px, z - this.pz), 10);
          if (this.te > 0.18 + this.R() * 0.1) { this.etat = 'course'; this.te = 0; this.elan = 0; this.signaler('course'); }
          break;
        }
        case 'course': {
          this.txt = 'Course sur la nappe';
          const pr = this.alerteProie ? this.proies.find(p => p.etat === 'pose') : null;
          const cx = pr ? pr.x : this.cibleV[0], cz = pr ? pr.z : this.cibleV[1];
          // départ explosif, petites haltes pour relire la nappe
          this.elan += dt; const halte = (this.elan % 0.42) > 0.32;
          const d = halte ? Math.hypot(cx - this.px, cz - this.pz) : aller(cx, cz, 300, false);
          if (halte) tourner(Math.atan2(cx - this.px, cz - this.pz), 8);
          if (!pr && this.alerteProie) { this.etat = 'retour'; this.te = 0; break; }
          if (!this.alerteProie && (d < 30 || this.te > 0.8)) { this.etat = 'retour'; this.te = 0; break; }
          if (pr && d < A.m.ceph[0] + 3) { this.etat = 'morsure'; this.te = 0; this.proie = pr; pr.etat = 'prise'; pr.t = 0; this.signaler('morsure', { type: pr.type }); }
          break;
        }
        case 'morsure': {
          this.txt = 'Morsure : le venin agit en quelques secondes'; const p = this.proie; tourner(Math.atan2(p.x - this.px, p.z - this.pz), 10);
          if (this.te > 0.9) { this.etat = 'emporte'; this.te = 0; }
          break;
        }
        case 'emporte': {
          this.txt = 'Retour à reculons dans le tube, la proie aux chélicères';
          const p = this.proie; const fx = Math.sin(this.cap), fz = Math.cos(this.cap);
          if (this.s <= 0) {
            const d = aller(this.M[0], this.M[2], 120, true); tourner(Math.atan2(this.px - this.M[0], this.pz - this.M[2]), 3);
            if (d < 2) this.s = 0.001;
          } else { this.s += dt * 0.22; vit = 60; tourner(Math.atan2(this.axe[0], this.axe[2]), 4); if (this.s > 0.42) { this.etat = 'repas'; this.te = 0; p.mort = true; this.proie = null; } }
          const L = A.m.ceph[0] + 3.5; p.x = this.px + fx * L; p.z = this.pz + fz * L;
          p.y = (this.s > 0 ? A.pos[1] - A.haut * 0.4 : this.hauteur(p.x, p.z) + 1.2); p.dans = this.s > 0.02 ? this.s : 0; p.ang = this.cap;
          break;
        }
        case 'repas': {
          this.txt = 'Repas au fond du tube'; if (this.te > 12) { this.etat = 'affut'; this.te = 0; }
          break;
        }
        case 'retour': {
          this.txt = 'Fausse alerte : elle regagne l’entrée';
          const d = aller(this.but[0], this.but[1], 140, false); if (d < 3) { this.etat = 'demi'; this.te = 0; }
          break;
        }
        case 'demi': { const e = tourner(Math.atan2(this.axe[0], this.axe[2]), 6); if (e < 0.1) { this.etat = 'affut'; this.te = 0; } break; }
      }
      this.majAraignee(dt, vit);
    }

    // ── rendu ──
    pal() {
      return this.reg.nuit ? { bois: [40, 44, 60], feuille: [30, 44, 56], fleur: [70, 62, 96], herbe: [40, 60, 70], air: [16, 26, 44] }
                           : { bois: [84, 64, 48], feuille: [64, 74, 40], fleur: [168, 128, 150], herbe: [120, 128, 70], air: [120, 110, 76] };
    }
    construireCouches() {
      const cam = this.cam, w = this.w, h = this.h, nuit = this.reg.nuit, pal = this.pal();
      Lumiere.ecran(this.lum, cam); pal.lisere = lisere(this.lum, w, h, nuit);
      // fond : décor ou fond provisoire, puis végétation lointaine floue
      let g = this.couche('fond');
      const fo = ARN.focus('agelene', 0.5, 0.45);
      if (!ARN.fondImage(g, this.fond, w, h, fo[0], fo[1])) ARN.fondProvisoire(g, w, h, nuit ? { ciel: ['#050b18', '#0b1628', '#101c22'], taches: ['rgba(120,150,210,A)', 'rgba(60,90,130,A)'] }
        : { ciel: ['#5a5232', '#3e3e24', '#2c3019', '#1d2213'], taches: ['rgba(255,226,160,A)', 'rgba(190,160,90,A)', 'rgba(110,120,60,A)', 'rgba(200,120,160,A)'] }, 11);
      if (nuit) { g.fillStyle = 'rgba(4,10,26,0.55)'; g.fillRect(0, 0, w, h); }
      ARN.halo(g, w, h, this.lum.sx, this.lum.sy, nuit, nuit ? 0.5 : 0.75);
      const photo = this.fond && this.fond.naturalWidth;
      if (!photo) { // la photo porte déjà la végétation lointaine
        const fl = ARN.coucheFloue(w, h, this.dpr, 0.18); fl.g.lineCap = 'round';
        for (const pl of this.loin) ARN.dessinerPlante(fl.g, cam, pl, pal, 0.55);
        g.globalAlpha = 0.85; g.drawImage(fl.c, 0, 0, w, h); g.globalAlpha = 1;
      }
      // voile de brume au sol
      const gr = g.createLinearGradient(0, h * 0.25, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, nuit ? 'rgba(10,20,40,0.35)' : 'rgba(60,50,30,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // plantes derrière la nappe et parties basses des brins qui la percent
      g.lineCap = 'round';
      const sous = (a, b) => (a[1] + b[1]) / 2 < this.y0((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
      const net = cam.F / cam.dist;
      for (const pl of this.plantes) if (pl.bas && !pl.devantTube) ARN.dessinerPlante(g, cam, pl.ram, pal, 0.12, pl.haut ? sous : null, net);
      // plantes devant (après la nappe) et parties hautes des brins
      g = this.couche('haut'); g.lineCap = 'round';
      for (const pl of this.plantes) if (!pl.bas || pl.haut || pl.devantTube) ARN.dessinerPlante(g, cam, pl.ram, pal, 0.05, pl.haut ? (a, b) => !sous(a, b) : null, net);
      // premier plan flou
      g = this.couche('avant');
      const fa = ARN.coucheFloue(w, h, this.dpr, 0.08); fa.g.lineCap = 'round'; for (const pl of this.avant) ARN.dessinerPlante(fa.g, cam, pl, pal, 0.25);
      g.drawImage(fa.c, 0, 0, w, h);
    }
    dessinerTube(ctx) {
      const cam = this.cam, A = this.anneaux, nuit = this.reg.nuit, o = {}, q = {};
      const viewDir = (c) => V.norm(V.sub(c, cam.p));
      const gauche = [], droite = [];
      // silhouette irrégulière : la paroi se gonfle et se creuse différemment de chaque côté (tube feutré, pas un tuyau)
      A.forEach((a, i) => { const W = V.norm(V.cross(a.T, viewDir(a.c))), s = i / (A.length - 1), kg = 1 + 0.13 * bruit2(s * 7, 3.1), kd = 1 + 0.13 * bruit2(s * 7, 8.7);
        cam.proj(...V.madd(a.c, W, a.r * kg), o); cam.proj(...V.madd(a.c, W, -a.r * kd), q); gauche.push([o.x, o.y]); droite.push([q.x, q.y]); });
      // corps feutré du tube
      ctx.beginPath(); gauche.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let i = droite.length - 1; i >= 0; i--) ctx.lineTo(droite[i][0], droite[i][1]); ctx.closePath();
      const c0 = cam.proj(...A[0].c, {}), c1 = cam.proj(...A[A.length - 1].c, {});
      const gr = ctx.createLinearGradient(c0.x, c0.y, c1.x, c1.y);
      gr.addColorStop(0, nuit ? 'rgba(120,140,180,0.32)' : 'rgba(196,188,166,0.46)'); gr.addColorStop(0.4, nuit ? 'rgba(80,96,130,0.34)' : 'rgba(150,140,116,0.5)'); gr.addColorStop(1, nuit ? 'rgba(30,40,60,0.4)' : 'rgba(80,70,52,0.55)');
      ctx.fillStyle = gr; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = nuit ? 'rgba(120,140,190,0.08)' : 'rgba(230,222,200,0.1)'; ctx.stroke();
      // fibres longitudinales légèrement hélicoïdales sur la face visible
      if (!this.fibTube) { const R = alea(77); this.fibTube = []; for (let i = 0; i < 1300; i++) { const s0 = Math.pow(R(), 1.3) * 0.97; this.fibTube.push([s0, Math.min(1, s0 + 0.03 + R() * 0.1), (R() - 0.5) * 3.0, (R() - 0.5) * 1.6, R()]); } }
      const LT = this.lotsT; LT.vider();
      for (const f of this.fibTube) {
        let px = null, py;
        for (let k = 0; k <= 3; k++) {
          const s = lerp(f[0], f[1], k / 3), a = this.tube(s), vd = viewDir(a.c), W = V.norm(V.cross(a.T, vd)), Nf = V.cross(W, a.T);
          const phi = f[2] + f[3] * k / 3, P = V.madd(V.madd(a.c, W, Math.sin(phi) * a.r * 1.02), Nf, -Math.cos(phi) * a.r * 1.02);
          cam.proj(P[0], P[1], P[2], o);
          if (px !== null) LT.ajouter(px, py, o.x, o.y, clamp((0.15 + 0.75 * Math.pow(Math.abs(Math.sin(phi)), 3) * f[4] + 0.2 * f[4]) * (1 - 0.55 * smooth(0.15, 0.9, s)), 0, 0.99));
          px = o.x; py = o.y;
        }
      }
      const col = couleurSoie(nuit); LT.tracer(ctx, i => col(i, 12), i => 0.05 + i * 0.035, 0.55, 11);
      // liserés de contre-jour sur les bords
      ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.1; ctx.strokeStyle = nuit ? 'rgba(140,170,230,0.25)' : 'rgba(255,230,180,0.35)';
      for (const side of [gauche, droite]) { ctx.beginPath(); side.slice(2).forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); }
      ctx.globalCompositeOperation = 'source-over';
      // débris collés à la soie (brindilles, grains)
      if (!this.debris) { const R = alea(91); this.debris = []; for (let i = 0; i < 46; i++) this.debris.push([0.12 + R() * 0.86, (R() - 0.5) * 2.4, R()]); }
      for (const d of this.debris) { const a = this.tube(d[0]), W = V.norm(V.cross(a.T, viewDir(a.c))), Nf = V.cross(W, a.T); const P = V.madd(V.madd(a.c, W, Math.sin(d[1]) * a.r), Nf, -Math.cos(d[1]) * a.r); cam.proj(P[0], P[1], P[2], o);
        ctx.fillStyle = d[2] < 0.5 ? 'rgba(70,52,34,0.8)' : 'rgba(120,100,70,0.7)'; ctx.beginPath(); ctx.ellipse(o.x, o.y, Math.max(0.6, o.s * (0.6 + d[2] * 1.4)), Math.max(0.4, o.s * 0.5), d[2] * 6, 0, TAU); ctx.fill(); }
      // sortie arrière : l'autre bout du tube, ouvert sur la végétation
      this.dessinerOuverture(ctx, A[A.length - 1], true);
      // entrée
      this.dessinerOuverture(ctx, A[0], false);
    }
    ellipseAnneau(a, k) { // ellipse projetée d'un anneau du tube
      const cam = this.cam, c = cam.proj(a.c[0], a.c[1], a.c[2], {}), P1 = cam.proj(...V.madd(a.c, a.N, a.r * k), {}), P2 = cam.proj(...V.madd(a.c, a.B, a.r * k), {});
      const ux = P1.x - c.x, uy = P1.y - c.y, vx = P2.x - c.x, vy = P2.y - c.y;
      const A_ = ux * ux + vx * vx, B_ = ux * uy + vx * vy, C_ = uy * uy + vy * vy, tr = (A_ + C_) / 2, di = Math.sqrt(Math.max(0, tr * tr - (A_ * C_ - B_ * B_)));
      return { x: c.x, y: c.y, rx: Math.sqrt(tr + di), ry: Math.sqrt(Math.max(0.01, tr - di)), rot: 0.5 * Math.atan2(2 * B_, A_ - C_) };
    }
    dessinerOuverture(ctx, a, arriere) {
      const e = this.ellipseAnneau(a, 0.92), nuit = this.reg.nuit;
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot);
      const g = ctx.createRadialGradient(0, e.ry * 0.25, 0, 0, 0, Math.max(e.rx, e.ry));
      g.addColorStop(0, arriere ? 'rgba(40,34,24,0.85)' : 'rgba(6,5,3,0.97)'); g.addColorStop(0.6, arriere ? 'rgba(60,50,36,0.8)' : 'rgba(22,18,12,0.95)'); g.addColorStop(0.92, nuit ? 'rgba(80,96,130,0.8)' : 'rgba(150,138,110,0.85)'); g.addColorStop(1, nuit ? 'rgba(150,170,210,0.6)' : 'rgba(235,228,205,0.7)');
      const bord = (t) => 0.9 + 0.1 * Math.sin(t * 3 + 1) * Math.sin(t * 5 + (arriere ? 2 : 0)) + 0.05 * h2((t * 9) | 0, 3);
      ctx.beginPath(); for (let i = 0; i <= 48; i++) { const t = i / 48 * TAU, k = bord(t); ctx.lineTo(Math.cos(t) * e.rx * k, Math.sin(t) * e.ry * k); } ctx.closePath(); ctx.fillStyle = g; ctx.fill();
      // bordure en soie : fils courts qui suivent la lèvre, et paroi intérieure qui plonge dans l'ombre
      const n = arriere ? 30 : 90; ctx.lineWidth = 0.5; ctx.beginPath();
      for (let i = 0; i < n; i++) { const t = h2(i, 11) * TAU, d = 0.25 + 0.5 * h2(i, 12), k = bord(t) * (0.92 + 0.14 * h2(i, 13)), k2 = bord(t + d) * (0.92 + 0.14 * h2(i, 14));
        ctx.moveTo(Math.cos(t) * e.rx * k, Math.sin(t) * e.ry * k); ctx.quadraticCurveTo(Math.cos(t + d / 2) * e.rx * (k + 0.06), Math.sin(t + d / 2) * e.ry * (k + 0.06), Math.cos(t + d) * e.rx * k2, Math.sin(t + d) * e.ry * k2); }
      ctx.strokeStyle = nuit ? 'rgba(170,190,240,0.4)' : 'rgba(250,240,215,0.5)'; ctx.stroke();
      if (!arriere) {
        ctx.beginPath(); for (let i = 0; i < 46; i++) { const t = h2(i, 21) * TAU, r2 = 0.3 + 0.3 * h2(i, 22); ctx.moveTo(Math.cos(t) * e.rx * 0.9, Math.sin(t) * e.ry * 0.9); ctx.lineTo(Math.cos(t + 0.2) * e.rx * r2, Math.sin(t + 0.2) * e.ry * r2 + e.ry * 0.12); }
        ctx.strokeStyle = nuit ? 'rgba(150,170,220,0.16)' : 'rgba(255,236,200,0.18)'; ctx.stroke();
        ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = h2(i, 31) * TAU, b = a + 2 + h2(i, 32) * 2; ctx.moveTo(Math.cos(a) * e.rx * 0.9, Math.sin(a) * e.ry * 0.9); ctx.lineTo(Math.cos(b) * e.rx * 0.9, Math.sin(b) * e.ry * 0.9); }
        ctx.strokeStyle = nuit ? 'rgba(170,190,240,0.22)' : 'rgba(255,245,220,0.3)'; ctx.lineWidth = 0.45; ctx.stroke();
      }
      ctx.restore();
      this._bouche = arriere ? this._bouche : e;
    }
    dessiner(ctx) {
      const nuit = this.reg.nuit;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (!this.cachesValides()) { this.construireCouches(); this.feutreVer = -1; }
      this.poser(ctx, 'fond');
      // le tube ne bouge pas : il est redessiné seulement quand la vue change
      if (this.tubeVer !== this._ver) { this.dessinerTube(this.couche('tube')); this.tubeVer = this._ver; }
      this.poser(ctx, 'tube');
      this.gouttes.vider();
      this.dessinerNappe(ctx);
      this.dessinerFils(ctx);
      this.gouttes.tracer(ctx, nuit);
      // proies posées, araignée, proie emportée
      for (const p of this.proies) if (p.etat !== 'chute' && p.etat !== 'vol') this.dessinerProie(ctx, p);
      this.dessinerAraignee(ctx);
      this.poser(ctx, 'haut');
      for (const p of this.proies) if (p.etat === 'chute' || p.etat === 'vol') this.dessinerProie(ctx, p);
      this.poser(ctx, 'avant');
      if (nuit) { ctx.fillStyle = 'rgba(10,20,50,0.12)'; ctx.fillRect(0, 0, this.w, this.h); }
    }
    dessinerAraignee(ctx) {
      const A = this.araignee, cam = this.cam;
      if (this.etat === 'repas') return;
      if (this.masquee()) { if (this.s < 0.15) this.lueur(ctx, A.pos); return; } // présence suggérée par une lueur
      if (this.s > 0.004) { // dans le tube : visible seulement par l'ouverture, et de plus en plus sombre
        const e = this._bouche; if (this.s > 0.2 || !e) return;
        A.clip = (c) => { c.beginPath(); c.ellipse(e.x, e.y, e.rx, e.ry, e.rot, 0, TAU); c.clip(); }; A.sombre = clamp(this.s * 4.5, 0, 0.92);
      } else { A.clip = null; A.sombre = this.reg.nuit ? 0.45 : 0; }
      A.dessiner(ctx, cam, this.lum, { amb: this.reg.nuit ? 0.6 : 1 });
    }
  }


  // ══ Linyphie triangulaire (Linyphia triangularis) ═══════════════
  // Nappe horizontale un peu bombée (ou en hamac selon l'appui), fine et serrée, tendue entre les herbes ;
  // au-dessus, un fouillis de fils de rabattage où les insectes en vol se cognent et tombent sur la nappe.
  // L'araignée se tient DESSOUS, tête en bas, au centre ; elle court sous la nappe, mord à travers la soie,
  // tire la proie à travers, la mange au centre, puis reprise le trou. À l'aube, la prairie est couverte de
  // nappes perlées de rosée : chaque fibre porte ses perles (instabilité de Plateau-Rayleigh du film d'eau).
  function tigeSeche(R, x, z, yBas, yHaut) {
    const pts = [], a = R() * TAU, b = 0.05 + R() * 0.12, H = yHaut - yBas;
    for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([x + Math.cos(a) * b * H * t * t, yBas + H * t, z + Math.sin(a) * b * H * t * t]); }
    const ram = [{ pts, ep: 1.6 + R(), lame: false, feuille: false, tige: true }];
    // petite ombelle sèche ou épi au sommet
    const top = pts[10];
    if (R() < 0.6) for (let k = 0; k < 7; k++) { const c = R() * TAU, l = 8 + R() * 10; ram.push({ pts: [top, [top[0] + Math.cos(c) * l, top[1] + 4 + R() * 6, top[2] + Math.sin(c) * l]], ep: 0.6, lame: false, feuille: false, ombelle: true }); }
    else ram[0].epi = true;
    return ram;
  }
  class Linyphie extends Nappe {
    constructor(opts) {
      super(opts, { rosee: 0.9, vent: 0.12 });
      this.nom = 'Linyphie triangulaire'; this.latin = 'Linyphia triangularis'; this.cle = 'linyphie';
      this.actions = [{ id: 'insecte', nom: 'Moucheron' }, { id: 'effleurer', nom: 'Effleurer' }];
      this.feutreGain = 1.0; this.fibreGain = 0.5; this.tailleRoseeFil = 0.22; this.filGain = 0.42; this.seuilEclat = 0.972;
      this.batir(); this.lumiere();
      this.gestes = new Gestes(this.cam, { lmin: -0.7, lmax: 0.7, tmin: 0.12, tmax: 0.95, dmin: 60, dmax: 520 }, (x, y) => this.toucher(x, y));
      this.araignee = new Araignee('linyphie'); this.araignee.haut = 1.6;
      this.araignee.sol = (x, y, z) => [x, this.hauteur(x, z) - 0.25, z];
      this.etat = 'attente'; this.te = 0; this.px = this.C[0]; this.pz = this.C[2]; this.cap = 0.6; this.proie = null;
      this.majAraignee(0); this.araignee.placer();
    }
    lumiere() { this.lum = this.reg.nuit ? Lumiere.creer([0.3, 0.6, 0.74], true) : Lumiere.creer([0.34, 0.2, 0.92], false); }
    cadrer() {
      const portrait = this.h > this.w;
      const v = portrait ? { lacet: -0.1, tangage: 0.42, dist: 330 } : { lacet: -0.12, tangage: 0.34, dist: 420 };
      if (!this._cadre) { this.cam.orbite([0, -6, 40], v.lacet, v.tangage, v.dist, portrait ? 46 : 38); this.gestes.viser(v.lacet, v.tangage, v.dist); this._cadre = true; }
      else this.cam.orbite(this.cam.cible, this.cam.lacet, this.cam.tangage, this.cam.dist, portrait ? 46 : 38);
    }
    bord(x, z) {
      const X = x / 118, Z = (z - 40) / 92, th = Math.atan2(Z, X);
      const rb = 1 + 0.09 * bruit2(Math.cos(th) * 1.4 + 9, Math.sin(th) * 1.4 + 5) + 0.06 * Math.sin(4 * th + 0.4);
      return Math.hypot(X, Z) / rb;
    }
    dedans(x, z) { return this.bord(x, z) < 1; }
    // dôme léger, festons entre les points d'attache du bord, petits cônes autour des herbes qui la traversent
    y0(x, z) {
      const b = this.bord(x, z), th = Math.atan2((z - 40) / 92, x / 118);
      let y = 11 * (1 - b * b) - 2 * b * b * (0.5 + 0.5 * Math.cos(th * 7 + 1));
      for (const p of this.percees) { const d2 = (x - p[0]) ** 2 + (z - p[2]) ** 2; y += 4 * Math.exp(-d2 / 40); }
      return y;
    }
    flou(s) { const net = this.cam.F / this.cam.dist; return clamp((s / net - 1.6) / 2.2, 0, 1); }
    batir() {
      const R = this.R; this.C = [8, 0, 46]; this.centreNappe = [0, 0, 40]; this.coeurVoile = [8, 0, 46]; this.voileGain = 0.55;
      this.percees = []; for (let i = 0; i < 4; i++) { let x, z; do { x = (R() - 0.5) * 200; z = 40 + (R() - 0.5) * 160; } while (this.bord(x, z) > 0.8 || Math.hypot(x - 8, z - 46) < 35); this.percees.push([x, 0, z]); }
      this.mem = new Membrane(42, 34, -150, -70, 150, 160, (x, z) => this.dedans(x, z), 1100, 5);
      const q = this.reg.qualite, NF = [1400, 2400, 3400][q], NFe = [7000, 13000, 18000][q];
      const dens = (x, z) => 0.55 + 0.45 * (1 - this.bord(x, z));
      this.fibres = this.tirerFibres(NF, 11, 0.45, dens, null, [-150, -70, 150, 160]);
      this.feutre = this.tirerFibres(NFe, 5, 0.4, dens, null, [-150, -70, 150, 160]);
      // herbes et tiges sèches : appuis de la nappe et du fouillis
      const plantes = [], acc = [];
      const P = (ram, bas, haut) => { plantes.push({ ram, bas, haut }); for (const rm of ram) for (let i = 2; i < rm.pts.length; i++) acc.push(rm.pts[i]); };
      for (let i = 0; i < 22; i++) { const th = i / 22 * TAU + (R() - 0.5) * 0.3, k = 1.02 + R() * 0.25, x = Math.cos(th) * 118 * k, z = 40 + Math.sin(th) * 92 * k;
        const dos = smooth(-60, 140, z); P(ARN.herbe(R, x, z, -160, lerp(-20 + R() * 30, 40 + R() * 90, dos)), true, false); }
      for (const p of this.percees) P(ARN.herbe(R, p[0], p[2], -160, 30 + R() * 50).map(r => { r.pts.forEach(pt => { pt[0] = lerp(pt[0], p[0], 0.8); pt[2] = lerp(pt[2], p[2], 0.8); }); return r; }), true, true);
      for (let i = 0; i < 7; i++) { const x = (R() - 0.5) * 300, z = 60 + R() * 140; P(tigeSeche(R, x, z, -160, 80 + R() * 110), true, false); }
      this.plantes = plantes;
      this.loin = []; for (let i = 0; i < 60; i++) { const x = (R() - 0.5) * 1100, z = 220 + R() * 700; this.loin.push(R() < 0.8 ? ARN.herbe(R, x, z, -200, 40 + R() * 200) : tigeSeche(R, x, z, -200, 120 + R() * 200)); }
      this.avant = []; for (let i = 0; i < 5; i++) { const x = (i - 2) * 90 + (R() - 0.5) * 40, z = -130 + R() * 30; this.avant.push(ARN.herbe(R, x, z, -240, -40 + R() * 90)); }
      // nappes voisines dans la prairie (arrière-plan flou)
      this.voisines = []; for (let i = 0; i < 11; i++) this.voisines.push({ x: (R() - 0.5) * 900, y: -60 + R() * 120, z: 260 + R() * 800, ax: 60 + R() * 90, az: 45 + R() * 60, dome: R() < 0.6 ? 1 : -1, g: R() * 1000 });
      // amarres : du bord vers les herbes, et quelques fils sous la nappe vers le bas
      for (let i = 0; i < 110; i++) {
        const th = R() * TAU; let k = 0.99, x, z; do { x = Math.cos(th) * 118 * k; z = 40 + Math.sin(th) * 92 * k; k -= 0.02; } while (!this.dedans(x, z) && k > 0.5);
        if (!this.dedans(x, z)) continue;
        let best = null, bd = 1e9; for (let j = 0; j < 50; j++) { const p = acc[R() * acc.length | 0], d = Math.hypot(p[0] - x, p[2] - z) + Math.abs(p[1] - this.y0(x, z)) * 0.7; if (d < bd && d > 6) { bd = d; best = p; } }
        if (best && bd < 80) this.ajouterFil([x, 0, z], best, true, 0.02, 'amarre');
      }
      for (let i = 0; i < 26; i++) { let x, z; do { x = (R() - 0.5) * 220; z = 40 + (R() - 0.5) * 170; } while (!this.dedans(x, z)); this.ajouterFil([x, 0, z], [x + (R() - 0.5) * 60, -40 - R() * 70, z + (R() - 0.5) * 60], true, 0.01, 'dessous'); }
      // fouillis de rabattage au-dessus : nœuds libres, fils croisés, fils verticaux jusqu'à la nappe
      const hauts = acc.filter(p => p[1] > 20 && this.bord(p[0], p[2]) < 1.5), noeuds = hauts.slice();
      for (let i = 0; i < 70; i++) { let x, z; do { x = (R() - 0.5) * 220; z = 40 + (R() - 0.5) * 170; } while (!this.dedans(x, z)); noeuds.push([x, this.y0(x, z) + 20 + R() * R() * 110, z]); }
      for (let i = 0; i < 240 && noeuds.length > 2; i++) {
        const a = noeuds[R() * noeuds.length | 0]; let b = null;
        for (let j = 0; j < 30; j++) { const c = noeuds[R() * noeuds.length | 0], d = V.dist(a, c); if (d > 15 && d < 90) { b = c; break; } }
        if (b) this.ajouterFil(a, b, false, 0.006 + R() * 0.02, 'rabattage');
      }
      for (let i = 0; i < 150 && noeuds.length; i++) {
        let x, z; do { x = (R() - 0.5) * 230; z = 40 + (R() - 0.5) * 180; } while (!this.dedans(x, z));
        let b = null; for (let j = 0; j < 40; j++) { const c = noeuds[R() * noeuds.length | 0]; if (Math.hypot(c[0] - x, c[2] - z) < 30 && c[1] > this.y0(x, z) + 12) { b = c; break; } }
        if (b) this.ajouterFil([x, 0, z], b, true, 0.003, 'rabattage');
      }
      this.preparerRosee([5000, 9000, 12000][q], 0.11, true);
    }
    majAraignee(dt, vit) {
      const A = this.araignee, n = this.normale(this.px, this.pz), y = this.hauteur(this.px, this.pz);
      A.pos = [this.px - n[0] * A.haut, y - n[1] * A.haut, this.pz - n[2] * A.haut];
      A.repere([Math.sin(this.cap), 0, Math.cos(this.cap)], [-n[0], -n[1], -n[2]]);
      if (dt) A.pas(dt, vit || 0); else A.ik();
      this.mem.pousser(this.px, this.pz, -500, 5);
    }
    toucher(sx, sy) {
      const q = this.rayonNappe(sx, sy); if (!q) return;
      if (this.mode === 'effleurer') { this.mem.frapper(q[0], q[1], -220, 6); if (this.etat === 'attente') { this.etat = 'alerte'; this.te = 0; this.cibleV = q; this.alerteProie = false; } }
      else this.lacher(q[0], q[1]);
    }
    lacher(x, z) {
      if (this.proies.length > 2) return;
      this.proies.push({ type: 'moucheron', x, z, y: this.hauteur(x, z) + 100, vy: 0, etat: 'chute', t: 0, ang: this.R() * TAU, vie: 8 + this.R() * 4, ailes: 1, touche: false, dessous: false });
    }
    pas(dt) {
      dt = Math.min(dt, 0.05); this.t += dt; const R = this.R, A = this.araignee;
      this.gestes.pas(dt);
      const vf = this.reg.vent; this.charge = this.reg.rosee * 1.2;
      if (vf > 0.01) for (let k = 0; k < 2; k++) { const x = (R() - 0.5) * 220, z = 40 + (R() - 0.5) * 170; this.mem.pousser(x, z, 1300 * vf * bruit2(this.t * 0.8 + k, x * 0.01), 35); }
      if (this.auto) { this.prochaine -= dt; if (this.prochaine <= 0 && !this.proies.length && this.etat === 'attente') { this.prochaine = 10 + R() * 12; let x, z; do { x = (R() - 0.5) * 180; z = 40 + (R() - 0.5) * 130; } while (!this.dedans(x, z)); this.lacher(x, z); } }
      for (const p of this.proies) {
        p.t += dt;
        if (p.etat === 'chute') {
          // le moucheron heurte le fouillis, rebondit de fil en fil, et finit sur la nappe
          if (!p.touche) { p.y -= dt * 160; p.x += Math.cos(p.ang) * dt * 30; if (p.y < this.hauteur(p.x, p.z) + 60) { p.touche = true; for (const f of this.fils) if (f.role === 'rabattage' && Math.abs(f.B[0] - p.x) + Math.abs(f.B[2] - p.z) < 50) f.sec = 1; } }
          else { p.vy -= 1500 * dt; p.y += p.vy * dt; }
          const hy = this.hauteur(p.x, p.z); if (p.y <= hy) { p.y = hy; p.etat = 'pose'; p.t = 0; this.mem.frapper(p.x, p.z, -260, 5); this.signaler('chute', { type: p.type }); }
        } else if (p.etat === 'pose') {
          if (Math.sin(p.t * 2.7 + p.ang) > 0) { this.mem.pousser(p.x, p.z, Math.sin(p.t * 140) * 3200, 4); p.ailes = 1; } else p.ailes = 0.2;
          p.x += Math.cos(p.ang) * dt * 2; p.z += Math.sin(p.ang) * dt * 2; if (!this.dedans(p.x, p.z)) p.ang += PI;
          p.y = this.hauteur(p.x, p.z) + 0.3;
          if (p.t > p.vie && this.proie !== p) { p.etat = 'envol'; p.t = 0; }
        } else if (p.etat === 'envol') { p.y += dt * 70; p.x += dt * 30; if (p.t > 1.6) p.mort = true; }
        else if (p.etat === 'prise') { p.ailes = Math.max(0, 1 - p.t) * (Math.sin(p.t * 25) > 0 ? 1 : 0); }
      }
      this.proies = this.proies.filter(p => !p.mort);
      if (this.etat === 'attente') {
        let sens = 0; for (const p of A.pattes) sens = Math.max(sens, Math.abs(this.mem.vitesse(p.pied[0], p.pied[2])));
        if (sens > 7) { const pr = this.proies.find(p => p.etat === 'pose'); if (pr) { this.etat = 'alerte'; this.te = 0; this.cibleV = [pr.x, pr.z]; this.alerteProie = true; } }
      }
      // le trou se referme peu à peu (reprise)
      for (const t of this.trous) if (t.reprise) t.r = Math.max(0, t.r - dt * 1.6);
      this.trous = this.trous.filter(t => t.r > 0.2);
      this.comportement(dt);
      this.mem.pas(dt);
      for (const f of this.fils) f.sec *= Math.exp(-dt * 3);
    }
    comportement(dt) {
      const A = this.araignee; this.te += dt; let vit = 0;
      const tourner = (c, k) => { const d = Math.atan2(Math.sin(c - this.cap), Math.cos(c - this.cap)); this.cap += d * Math.min(1, dt * k); return Math.abs(d); };
      const aller = (x, z, v) => { const dx = x - this.px, dz = z - this.pz, d = Math.hypot(dx, dz); if (d < 0.5) return d; const k = Math.min(d, v * dt); this.px += dx / d * k; this.pz += dz / d * k; vit = v; tourner(Math.atan2(dx, dz), 10); return d; };
      switch (this.etat) {
        case 'attente': {
          this.txt = this.reg.nuit ? 'Sous la nappe, tête en bas, elle veille toute la nuit' : 'Tête en bas, sous la nappe, au centre : elle attend';
          const d = aller(this.C[0], this.C[2], 25); if (d < 1) tourner(0.6 + Math.sin(this.t * 0.3) * 0.3, 1); break;
        }
        case 'alerte': { this.txt = 'Un frémissement sur la nappe…'; tourner(Math.atan2(this.cibleV[0] - this.px, this.cibleV[1] - this.pz), 8); if (this.te > 0.3) { this.etat = 'course'; this.te = 0; } break; }
        case 'course': {
          this.txt = 'Elle court sous la nappe, à l’envers';
          const pr = this.alerteProie ? this.proies.find(p => p.etat === 'pose') : null;
          const cx = pr ? pr.x : this.cibleV[0], cz = pr ? pr.z : this.cibleV[1], d = aller(cx, cz, 130);
          if (this.alerteProie && !pr) { this.etat = 'retour'; break; }
          if (!this.alerteProie && (d < 25 || this.te > 1)) { this.etat = 'retour'; break; }
          if (pr && d < 3) { this.etat = 'morsure'; this.te = 0; this.proie = pr; pr.etat = 'prise'; pr.t = 0; this.signaler('morsure', { type: pr.type }); }
          break;
        }
        case 'morsure': { this.txt = 'Elle mord à travers la soie'; if (this.te > 0.8) { this.etat = 'tirer'; this.te = 0; this.trous.push({ x: this.proie.x, z: this.proie.z, r: 4.5, reprise: false }); } break; }
        case 'tirer': {
          this.txt = 'Et tire sa proie à travers la nappe'; const p = this.proie;
          p.dessous = true; p.y = this.hauteur(p.x, p.z) - Math.min(1, this.te / 0.6) * 3.5;
          if (this.te > 0.7) { this.etat = 'emporte'; this.te = 0; this.trouOuvert = this.trous[this.trous.length - 1]; }
          break;
        }
        case 'emporte': {
          this.txt = 'Elle l’emporte au centre pour la manger'; const p = this.proie, d = aller(this.C[0], this.C[2], 60);
          p.x = this.px + Math.sin(this.cap) * 3.2; p.z = this.pz + Math.cos(this.cap) * 3.2; p.y = this.hauteur(p.x, p.z) - 3.2; p.ang = this.cap;
          if (d < 1) { this.etat = 'repas'; this.te = 0; }
          break;
        }
        case 'repas': { this.txt = 'Repas sous la nappe'; if (this.te > 9) { this.proie.mort = true; this.proie = null; this.etat = 'reprise'; this.te = 0; } break; }
        case 'reprise': {
          const t = this.trouOuvert; if (!t || t.r <= 0.2) { this.etat = 'attente'; break; }
          this.txt = 'Elle reprise le trou laissé dans la nappe';
          const d = aller(t.x, t.z, 60); if (d < 2) t.reprise = true; break;
        }
        case 'retour': { this.txt = 'Fausse alerte'; const d = aller(this.C[0], this.C[2], 70); if (d < 2) this.etat = 'attente'; break; }
      }
      this.majAraignee(dt, vit);
    }
    pal() {
      return this.reg.nuit ? { bois: [40, 48, 60], feuille: [30, 44, 56], fleur: [70, 70, 90], herbe: [42, 60, 72], air: [18, 28, 46] }
                           : { bois: [126, 110, 78], feuille: [90, 100, 60], fleur: [200, 190, 160], herbe: [112, 124, 74], air: [176, 176, 160] };
    }
    construireCouches() {
      const cam = this.cam, w = this.w, h = this.h, nuit = this.reg.nuit, pal = this.pal();
      Lumiere.ecran(this.lum, cam); pal.lisere = lisere(this.lum, w, h, nuit);
      let g = this.couche('fond');
      const fo = ARN.focus('linyphie', 0.5, 0.42);
      if (!ARN.fondImage(g, this.fond, w, h, fo[0], fo[1])) ARN.fondProvisoire(g, w, h, nuit ? { ciel: ['#0a1426', '#0e1a2c', '#101a20'], taches: ['rgba(140,170,220,A)', 'rgba(70,100,140,A)'] }
        : { ciel: ['#7c7c68', '#59604c', '#3a4232', '#20271c'], taches: ['rgba(255,240,200,A)', 'rgba(220,220,200,A)', 'rgba(140,150,100,A)'] }, 23);
      if (nuit) { g.fillStyle = 'rgba(4,10,26,0.5)'; g.fillRect(0, 0, w, h); }
      ARN.halo(g, w, h, this.lum.sx, this.lum.sy, nuit, nuit ? 0.45 : 0.6);
      // prairie lointaine floue, nappes voisines perlées (taches de soie blanche)
      const fl = ARN.coucheFloue(w, h, this.dpr, 0.2); fl.g.lineCap = 'round';
      if (!(this.fond && this.fond.naturalWidth)) for (const pl of this.loin) ARN.dessinerPlante(fl.g, cam, pl, pal, 0.6);
      const R = alea(5), o = {};
      for (const v of this.voisines) {
        fl.g.fillStyle = nuit ? 'rgba(190,210,255,0.16)' : 'rgba(255,250,235,0.2)';
        for (let i = 0; i < 700; i++) { const a = R() * TAU, r = Math.sqrt(R()), x = v.x + Math.cos(a) * r * v.ax, z = v.z + Math.sin(a) * r * v.az, y = v.y + v.dome * 12 * (1 - r * r);
          cam.proj(x, y, z, o); if (!o.ok) continue; const q = Math.max(0.5, o.s * 1.2); fl.g.fillRect(o.x - q, o.y - q, 2 * q, 2 * q); }
      }
      g.globalAlpha = 0.9; g.drawImage(fl.c, 0, 0, w, h); g.globalAlpha = 1;
      // éclats des nappes voisines : disques de bokeh
      const S = ARN.preparerSprites(); g.globalCompositeOperation = 'lighter';
      for (const v of this.voisines) for (let i = 0; i < 26; i++) { const a = R() * TAU, r = Math.sqrt(R()); cam.proj(v.x + Math.cos(a) * r * v.ax, v.y + 6, v.z + Math.sin(a) * r * v.az, o); if (!o.ok) continue;
        const Rb = 2 + R() * 6; g.globalAlpha = 0.06 + R() * 0.12; g.drawImage(S.bokeh, o.x - Rb, o.y - Rb, 2 * Rb, 2 * Rb); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.lineCap = 'round';
      const net = cam.F / cam.dist, sous = (a, b) => (a[1] + b[1]) / 2 < this.y0((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
      for (const pl of this.plantes) ARN.dessinerPlante(g, cam, pl.ram, pal, 0.15, pl.haut ? sous : null, net);
      g = this.couche('haut'); g.lineCap = 'round';
      for (const pl of this.plantes) if (pl.haut) ARN.dessinerPlante(g, cam, pl.ram, pal, 0.05, (a, b) => !sous(a, b), net);
      g = this.couche('avant');
      const fa = ARN.coucheFloue(w, h, this.dpr, 0.08); fa.g.lineCap = 'round'; for (const pl of this.avant) ARN.dessinerPlante(fa.g, cam, pl, pal, 0.3);
      g.globalAlpha = 0.85; g.drawImage(fa.c, 0, 0, w, h); g.globalAlpha = 1;
    }
    // brume qui dérive au ras de la prairie
    brume(ctx) {
      if (!this.caches.brume) { const c = ARN.toile(512, 96), g = c.getContext('2d'), R = alea(3);
        for (let i = 0; i < 70; i++) { const x = 40 + R() * 432, y = 36 + R() * 24, r = 14 + R() * 22, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
        this.caches.brume = c; }
      const c = this.caches.brume, W = this.w * 1.6, H = this.h * 0.28, dx = (this.t * 6) % W;
      ctx.globalAlpha = this.reg.nuit ? 0.2 : 0.4 * (0.6 + 0.4 * this.reg.rosee);
      for (const [y, k] of [[this.h * 0.38, 1], [this.h * 0.62, 1.4]]) { ctx.drawImage(c, -dx * k % W - W * 0.2, y - H / 2, W, H); ctx.drawImage(c, -dx * k % W + W * 0.8, y - H / 2, W, H); }
      ctx.globalAlpha = 1;
    }
    dessiner(ctx) {
      const nuit = this.reg.nuit;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (!this.cachesValides()) { this.construireCouches(); this.feutreVer = -1; }
      this.poser(ctx, 'fond');
      this.brume(ctx);
      // sous la nappe : l'araignée et ses proies, voilées par la soie
      for (const p of this.proies) if (p.dessous) this.dessinerProie(ctx, p);
      if (this.masquee()) this.lueur(ctx, this.araignee.pos); else this.araignee.dessiner(ctx, this.cam, this.lum, { amb: nuit ? 0.6 : 1 });
      this.gouttes.vider();
      this.dessinerNappe(ctx);
      this.dessinerFils(ctx);
      this.gouttes.tracer(ctx, nuit);
      for (const p of this.proies) if (!p.dessous) this.dessinerProie(ctx, p);
      this.poser(ctx, 'haut');
      this.poser(ctx, 'avant');
      if (nuit) { ctx.fillStyle = 'rgba(10,20,50,0.12)'; ctx.fillRect(0, 0, this.w, this.h); }
    }
  }

  ARN.SceneN.proteger(Agelene); ARN.SceneN.proteger(Linyphie);
  return { Agelene, Linyphie, Nappe };
})();
