/*
 * L'Eau — le bassin vu de profil (agent D). Global `CANAL_VUE`. Script classique, Canvas 2D, aucune dépendance.
 *
 * Un long canal de laboratoire derrière une vitre : documentaire d'abord (belle eau, lumière dans l'eau, béton de la coupe,
 * règle graduée), les instruments en couches par-dessus (canal-instruments.js). Le canal fait 100 m : la vue suit l'onde,
 * une mini-carte montre tout le canal et l'enveloppe des vagues.
 *
 *   const V = CANAL_VUE.creer(canvas, { fond: FOND (ny = 1), niveau: 0, decor?: Image });
 *   V.dessiner(champs, t, dt)     // à chaque image ; champs : { nx, dx, b, h, ecume?, deferle?, u? } (Float32/64Array, bassin 1D)
 *   V.regler({ suivi: true|false, fenetre: 18 (m), centre: x, exag: 'auto'|1..4, res: 0.5 (0,35 à 1 : définition de l'eau) })
 *   V.repere                      // { x2px, z2px, px2x, px2z, x0, x1, z0, z1, sx, sz, rect } : pour les couches
 *   V.couches.push(fn(ctx, V.repere, champs, t))   // couche d'instruments, dessinée après la vitre
 *   V.surToucher(fn(x, z, evt))   // toucher dans l'eau (pose d'une sonde)   V.surCarte(fn(x))
 *   V.redimensionner()  V.detruire()
 *
 * La physique n'est pas ici : la vue lit la surface (b + h) du noyau. Le rendu de l'eau est celui d'un coup d'œil de côté :
 * lumière du soleil qui descend (Beer-Lambert : le rouge disparaît d'abord), rais qui suivent les lentilles de la surface
 * (focalisation ∝ 1 − h·∂²η/∂x²), caustiques sur le fond vu en plongée légère, écume et bulles là où le noyau dit « déferle ».
 * Honnêteté : l'échelle verticale est amplifiée au besoin (affichée en bas à gauche, « hauteurs ×N »).
 */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  // bruit de valeur déterministe (pas d'aléa visible d'une image à l'autre)
  function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function bruit(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(hash(i, j), hash(i + 1, j), sx), lerp(hash(i, j + 1), hash(i + 1, j + 1), sx), sy); }

  // Absorption de l'eau pure (m⁻¹) pour R, V, B : ordre de grandeur d'après Pope et Fry (1997) à 620, 550, 450 nm.
  const KD = [0.28, 0.064, 0.011];
  const SOLEIL_PENTE = 0.35;                       // tan de l'angle du faisceau réfracté avec la verticale

  function creer(canvas, cfg) {
    cfg = cfg || {};
    const ctx = canvas.getContext('2d');
    const eau = document.createElement('canvas'), ectx = eau.getContext('2d');   // eau à définition réduite
    let dpr = 1, W = 300, H = 200, cw = 0, ch = 0, img = null;
    const S = { suivi: true, fenetre: cfg.fenetre || 18, centre: 0, exag: 'auto', res: cfg.res || 0.5, exagCourant: 1, zhaut: 1.5, zbas: -3, carte: true, reglage: true };
    const surToucherFns = [], surCarteFns = [];
    const couches = [];
    let fond = cfg.fond, niveau = cfg.niveau || 0, env = null, lisse = null, tPrec = 0, derniersChamps = null, vitreReflet = null, fondHall = null;
    const decor = cfg.decor || null;

    function redimensionner() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(200, Math.round(r.width || canvas.width)); H = Math.max(160, Math.round(r.height || canvas.height));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      cw = Math.max(80, Math.round(W * S.res)); ch = Math.max(60, Math.round(H * S.res));
      eau.width = cw; eau.height = ch; img = ectx.createImageData(cw, ch);
      fondHall = null; vitreReflet = null;
    }

    // ─── géométrie de la vue ───
    const rep = { x0: 0, x1: 20, z0: -3, z1: 2, sx: 20, sz: 20, rect: { x: 0, y: 0, w: 100, h: 100 }, x2px: null, z2px: null, px2x: null, px2z: null, exag: 1 };
    rep.x2px = (x) => rep.rect.x + (x - rep.x0) * rep.sx;
    rep.z2px = (z) => rep.rect.y + (rep.z1 - z) * rep.sz;
    rep.px2x = (p) => rep.x0 + (p - rep.rect.x) / rep.sx;
    rep.px2z = (p) => rep.z1 - (p - rep.rect.y) / rep.sz;

    function surface(c, x) {                         // surface libre en x (m), le fond si la case est sèche
      const f = x / c.dx - 0.5, i = clamp(Math.floor(f), 0, c.nx - 2), t = clamp(f - i, 0, 1);
      const s0 = c.h[i] > 1e-3 ? c.b[i] + c.h[i] : c.b[i], s1 = c.h[i + 1] > 1e-3 ? c.b[i + 1] + c.h[i + 1] : c.b[i + 1];
      return lerp(s0, s1, t);
    }
    function lit(arr, x, dx, n) { const f = x / dx - 0.5, i = clamp(Math.floor(f), 0, n - 2), t = clamp(f - i, 0, 1); return lerp(arr[i], arr[i + 1], t); }

    function cadrage(c, dt) {
      const L = c.nx * c.dx;
      // enveloppe des vagues pour la mini-carte
      if (!env || env.length !== c.nx) { env = new Float32Array(c.nx); lisse = { x: L * 0.25, zh: 1.5, zb: -3 }; }
      for (let i = 0; i < c.nx; i++) {
        const e = c.h[i] > 1e-3 ? Math.abs(c.b[i] + c.h[i] - niveau) : 0;
        env[i] = Math.max(env[i] * Math.pow(0.97, dt * 60), e);
      }
      // suivi : la crête la plus haute, glissée sans à-coup (vitesse limitée), sinon on garde la place
      let cible = S.centre;
      if (S.suivi) {
        let best = 0.03, xb = -1;
        for (let i = 1; i < c.nx - 1; i++) { if (c.h[i] <= 1e-3) continue; const e = c.b[i] + c.h[i] - niveau; if (e > best) { best = e; xb = (i + 0.5) * c.dx; } }
        cible = xb >= 0 ? xb : (lisse.xcible != null ? lisse.xcible : L * 0.25);
        lisse.xcible = cible;
      }
      lisse.x = lerp(lisse.x, cible, 1 - Math.exp(-dt * 1.6));
      S.centre = S.suivi ? lisse.x : S.centre;
      const fen = clamp(S.fenetre, 3, L);
      let x0 = (S.suivi ? lisse.x : S.centre) - fen * 0.42, x1 = x0 + fen;
      if (x0 < -1.2) { x1 += -1.2 - x0; x0 = -1.2; }
      if (x1 > L + 1.2) { x0 -= x1 - L - 1.2; x1 = L + 1.2; }
      // verticale : du fond le plus bas visible à la crête la plus haute, avec de l'air au-dessus
      let zb = 1e9, zh = -1e9;
      for (let x = Math.max(0, x0); x <= Math.min(L, x1); x += c.dx * 2) { const i = clamp(Math.floor(x / c.dx), 0, c.nx - 1); zb = Math.min(zb, c.b[i]); zh = Math.max(zh, c.h[i] > 1e-3 ? c.b[i] + c.h[i] : c.b[i]); }
      if (zb > 1e8) { zb = -3; zh = niveau + 0.5; }
      zh = Math.max(zh, niveau + 0.35) + 0.35;
      zb = Math.min(zb, niveau - 0.5) - 0.35;
      lisse.zh = lerp(lisse.zh, zh, 1 - Math.exp(-dt * 1.5)); lisse.zb = lerp(lisse.zb, zb, 1 - Math.exp(-dt * 1.5));
      return { x0, x1, zh: lisse.zh, zb: lisse.zb };
    }

    function viser(c, dt) {
      const g = cadrage(c, dt);
      const mapH = S.carte ? Math.round(Math.max(44, H * 0.1)) + 8 : 0, bas = 22, haut = mapH + 10;
      const r = { x: 0, y: haut, w: W, h: H - haut - bas };
      const sxm = r.w / (g.x1 - g.x0);
      let exag = S.exag === 'auto' ? clamp((r.h / (g.zh - g.zb)) / sxm, 1, 3.2) : clamp(+S.exag || 1, 1, 6);
      // si l'exagération ne remplit pas, on garde la hauteur utile centrée sur le niveau de l'eau
      const szm = sxm * exag, span = r.h / szm, cen = (g.zh + g.zb) / 2;
      let z1 = cen + span / 2;
      if (z1 < g.zh) z1 = g.zh;                                           // jamais couper la crête
      rep.x0 = g.x0; rep.x1 = g.x1; rep.z1 = z1; rep.z0 = z1 - span; rep.sx = sxm; rep.sz = szm; rep.rect = r; rep.exag = exag; S.exagCourant = exag;
      rep.mapH = mapH;
    }

    // ─── fond de salle : un hall sombre, lumières douces hors foyer (documentaire) ───
    function dessinerHall() {
      if (!fondHall) {
        const o = document.createElement('canvas'); o.width = Math.round(W * dpr); o.height = Math.round(H * dpr);
        const g = o.getContext('2d'); g.scale(dpr, dpr);
        const grd = g.createLinearGradient(0, 0, 0, H);
        grd.addColorStop(0, '#0d1620'); grd.addColorStop(0.55, '#16232f'); grd.addColorStop(1, '#0a1016');
        g.fillStyle = grd; g.fillRect(0, 0, W, H);
        if (decor && decor.complete && decor.naturalWidth) {
          g.globalAlpha = 0.45; g.filter = 'blur(6px) brightness(0.5)';
          const k = Math.max(W / decor.naturalWidth, H / decor.naturalHeight); g.drawImage(decor, (W - decor.naturalWidth * k) / 2, (H - decor.naturalHeight * k) / 2, decor.naturalWidth * k, decor.naturalHeight * k);
          g.filter = 'none'; g.globalAlpha = 1;
        }
        // plafonniers hors foyer (disques doux, déterministes)
        for (let i = 0; i < 9; i++) {
          const x = (0.06 + 0.115 * i + hash(i, 3) * 0.04) * W, y = (0.08 + hash(i, 7) * 0.16) * H, r = (0.025 + hash(i, 9) * 0.03) * W;
          const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, 'rgba(210,235,255,0.20)'); rg.addColorStop(1, 'rgba(210,235,255,0)');
          g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        }
        fondHall = o;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(fondHall, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // ─── l'eau et la coupe de béton, pixel par pixel à définition réduite ───
    function dessinerEau(c, t) {
      const r = rep.rect, d = img.data, sxLow = cw / r.w, szLow = ch / r.h;
      const nCol = cw;
      const eta = new Float32Array(nCol), bed = new Float32Array(nCol), foam = new Float32Array(nCol), def = new Float32Array(nCol), lens = new Float32Array(nCol), slope = new Float32Array(nCol);
      const dxm = (rep.x1 - rep.x0) / nCol;
      for (let k = 0; k < nCol; k++) {
        const x = rep.x0 + (k + 0.5) * dxm;
        eta[k] = x < 0 || x > c.nx * c.dx ? niveau : surface(c, x);
        bed[k] = x < 0 || x > c.nx * c.dx ? c.b[0] : lit(c.b, x, c.dx, c.nx);
        foam[k] = c.ecume ? lit(c.ecume, x, c.dx, c.nx) : 0;
        def[k] = c.deferle ? lit(c.deferle, x, c.dx, c.nx) : 0;
      }
      for (let k = 2; k < nCol - 2; k++) {
        const e2 = (eta[k + 2] - 2 * eta[k] + eta[k - 2]) / (4 * dxm * dxm);
        const prof = Math.max(0.05, eta[k] - bed[k]);
        lens[k] = clamp(1 - Math.min(prof, 4) * 0.9 * e2, 0.25, 2.2);            // focalisation par la surface
        slope[k] = (eta[k + 2] - eta[k - 2]) / (4 * dxm);
      }
      lens[0] = lens[1] = lens[2]; lens[nCol - 1] = lens[nCol - 2] = lens[nCol - 3]; slope[0] = slope[1] = slope[2]; slope[nCol - 1] = slope[nCol - 2] = slope[nCol - 3];
      for (let k = 1; k < nCol - 1; k++) lens[k] = (lens[k - 1] + 2 * lens[k] + lens[k + 1]) / 4;
      const zTop = rep.z1, dz = (rep.z1 - rep.z0) / ch;
      const dCol = c.nx * c.dx;
      const ecl = 1;                                                                // éclairement de la surface
      for (let cy = 0; cy < ch; cy++) {
        const z = zTop - (cy + 0.5) * dz;
        for (let cx = 0; cx < nCol; cx++) {
          const p = (cy * nCol + cx) * 4, e = eta[cx], b = bed[cx];
          const x = rep.x0 + (cx + 0.5) * dxm;
          let R = 0, G = 0, B = 0, A = 0;
          const dSurf = e - z;                                                       // profondeur sous la surface
          if (dSurf < -dz) { d[p + 3] = 0; continue; }                               // air
          const aaSurf = clamp(dSurf / dz + 0.5, 0, 1);                              // bord de l'eau adouci d'un pixel
          if (z < b - 0.02) {
            // coupe de béton : gris chaud, grain, joints tous les 5 m, assombri en descendant
            const n1 = bruit(x * 9, z * 9) * 0.6 + bruit(x * 31, z * 31) * 0.4;
            const joint = (Math.abs(((x + 2.5) % 5 + 5) % 5 - 2.5) < 0.02) ? 0.55 : 1;
            const v = (0.30 + 0.14 * n1) * joint * (1 - clamp((b - z) * 0.05, 0, 0.45));
            R = v * 0.98 * 255; G = v * 0.96 * 255; B = v * 0.93 * 255; A = 255;
            if (z > b - 0.06) { R *= 0.7; G *= 0.7; B *= 0.7; }                      // arête du fond
          } else {
            const dBed = z - b, plan = 0.28;                                         // le fond vu en plongée légère : bande de 0,28 m
            // lumière dans l'eau : transmission par couleur et rais
            const dd = Math.max(0, dSurf);
            const kx = Math.round(SOLEIL_PENTE * dd / dxm);                          // rais inclinés : on lit la lentille plus haut dans le faisceau
            const lc = lens[clamp(cx - kx, 0, nCol - 1)];
            const tr = [Math.exp(-KD[0] * dd), Math.exp(-KD[1] * dd), Math.exp(-KD[2] * dd)];
            // diffusion de volume : turquoise près de la surface, bleu profond plus bas (la couleur de l'eau vient de l'absorption)
            const diff = [0.05, 0.46, 0.56], ambiant = [0.01, 0.08, 0.14];
            R = (diff[0] * tr[0] * ecl * (0.78 + 0.22 * lc) + ambiant[0]) * 255 * 1.0;
            G = (diff[1] * tr[1] * ecl * (0.78 + 0.22 * lc) + ambiant[1]) * 255 * 1.0;
            B = (diff[2] * tr[2] * ecl * (0.80 + 0.20 * lc) + ambiant[2]) * 255 * 1.0;
            // rais de lumière, plus nets près de la surface
            const rais = (lc - 1) * Math.exp(-0.18 * dd) * 0.35;
            R += rais * 255 * 0.55; G += rais * 255 * 0.95; B += rais * 255 * 1.0;
            // le fond (plongée légère) : béton clair éclairé par les caustiques
            if (dBed < plan && dBed >= 0) {
              const dprof = e - b, caust = Math.pow(clamp(lens[clamp(cx - Math.round(SOLEIL_PENTE * dprof / dxm), 0, nCol - 1)], 0.2, 2.2), 2.2);
              const g0 = 0.52 + 0.1 * bruit(x * 14, 3);
              const th = [Math.exp(-KD[0] * dprof), Math.exp(-KD[1] * dprof), Math.exp(-KD[2] * dprof)];
              const w = (1 - dBed / plan) * 0.92;
              R = lerp(R, g0 * 255 * th[0] * caust * 0.95 + 8, w); G = lerp(G, g0 * 255 * th[1] * caust * 0.98 + 22, w); B = lerp(B, g0 * 255 * th[2] * caust * 1.02 + 44, w);
            }
            // reflet interne sous la surface (angle limite) : liseré clair sur 4 cm
            if (dd < 0.05) { const f = 1 - dd / 0.05; R += 40 * f; G += 60 * f; B += 70 * f; }
            // écume et bulles : épaisseur ∝ écume du noyau, plus mince en profondeur
            const f = foam[cx], dfm = def[cx];
            if (f > 0.02 || dfm > 0.2) {
              const nz = bruit(x * 16 + t * 0.8, z * 16) * 0.6 + bruit(x * 40, z * 40 - t) * 0.4;
              const wv = clamp((f * 1.4 + dfm * 0.7) * Math.exp(-dd / (0.18 + 0.5 * f)) * (0.35 + nz * 1.1), 0, 0.95);
              R = lerp(R, 236, wv); G = lerp(G, 246, wv); B = lerp(B, 250, wv);
            }
            A = 255;
          }
          d[p] = clamp(R, 0, 255); d[p + 1] = clamp(G, 0, 255); d[p + 2] = clamp(B, 0, 255); d[p + 3] = Math.round(A * (z < b - 0.02 ? 1 : aaSurf));
        }
      }
      ectx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(eau, r.x, r.y, r.w, r.h);
      return { eta, bed, foam };
    }

    // surface : ligne brillante et embruns de crête (cercles doux, déterministes)
    function dessinerSurface(c, t, cols) {
      const r = rep.rect, n = cols.eta.length, dxm = (rep.x1 - rep.x0) / n;
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      let on = false;
      for (let k = 0; k < n; k++) { const x = rep.x2px(rep.x0 + (k + 0.5) * dxm), y = rep.z2px(cols.eta[k]); if (!on) { ctx.moveTo(x, y); on = true; } else ctx.lineTo(x, y); }
      ctx.strokeStyle = 'rgba(214,244,255,0.9)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 4; ctx.stroke();
      // écume au-dessus de la crête
      for (let k = 0; k < n; k++) {
        const f = cols.foam[k]; if (f < 0.12) continue;
        const x = rep.x0 + (k + 0.5) * dxm, nb = 1 + Math.floor(f * 3);
        for (let q = 0; q < nb; q++) {
          const h1 = hash(k, q), h2 = hash(k + 77, q), ph = (t * 0.6 + h1) % 1;
          const px = rep.x2px(x) + (h2 - 0.5) * 8, py = rep.z2px(cols.eta[k]) - ph * 10 * f - h1 * 2, rr = (1.2 + h2 * 2.6) * (1 - ph * 0.5);
          ctx.fillStyle = 'rgba(245,252,255,' + (0.8 * (1 - ph) * Math.min(1, f * 1.6)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill();
        }
      }
      ctx.restore();
    }

    // ─── vitre, cadre, règles, mini-carte ───
    function texte(s, x, y, o) {
      o = o || {}; ctx.font = (o.gras ? '600 ' : '') + (o.t || 12) + 'px "Voyages Sans", system-ui, sans-serif';
      ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,12,18,0.7)'; ctx.strokeText(s, x, y);
      ctx.fillStyle = o.couleur || 'rgba(232,244,250,0.92)'; ctx.fillText(s, x, y);
    }
    function pasRegle(pxParM) { const cands = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20]; for (const c of cands) if (c * pxParM >= 46) return c; return 50; }

    function dessinerRegles(c) {
      const r = rep.rect;
      // règle verticale à gauche (hauteurs, en m par rapport au niveau de repos)
      const pz = pasRegle(rep.sz);
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      ctx.fillStyle = 'rgba(10,20,28,0.55)'; ctx.fillRect(r.x, r.y, 34, r.h);
      const zmin = Math.ceil((rep.z0 - niveau) / pz) * pz;
      for (let z = zmin; z <= rep.z1 - niveau + 1e-9; z += pz) {
        const y = rep.z2px(z + niveau), maj = Math.abs(z / (pz * 5) - Math.round(z / (pz * 5))) < 1e-6 || pz >= 1;
        ctx.strokeStyle = 'rgba(235,245,250,0.85)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(r.x + (maj ? 14 : 22), y); ctx.lineTo(r.x + 34, y); ctx.stroke();
        if (maj || pz >= 0.5) texte((z > 0 ? '+' : '') + (Math.abs(z) < 1e-9 ? '0' : (pz < 1 ? z.toFixed(1) : z.toFixed(0))).replace('.', ','), r.x + 4, y - 3, { t: 12 });
      }
      // niveau de repos
      ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(235,245,250,0.55)'; ctx.beginPath(); ctx.moveTo(r.x + 34, rep.z2px(niveau)); ctx.lineTo(r.x + r.w, rep.z2px(niveau)); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      // règle horizontale en bas (distance au batteur), sur le cadre
      const px = pasRegle(rep.sx), y0 = r.y + r.h;
      ctx.fillStyle = 'rgba(10,20,28,0.78)'; ctx.fillRect(r.x, y0, r.w, 22);
      const xmin = Math.ceil(rep.x0 / px) * px;
      for (let x = xmin; x <= rep.x1; x += px) {
        const X = rep.x2px(x); ctx.strokeStyle = 'rgba(235,245,250,0.85)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X, y0); ctx.lineTo(X, y0 + 6); ctx.stroke();
        const mid = px / 5; for (let q = 1; q < 5; q++) { const X2 = X + q * mid * rep.sx; ctx.beginPath(); ctx.moveTo(X2, y0); ctx.lineTo(X2, y0 + 3); ctx.stroke(); }
        texte((px < 1 ? x.toFixed(1) : x.toFixed(0)).replace('.', ',') + ' m', X + 3, y0 + 18, { t: 12 });
      }
      if (rep.exag > 1.05) texte('hauteurs ×' + rep.exag.toFixed(1).replace('.', ','), r.x + r.w - 6, r.y + r.h - 6, { align: 'right', t: 12, couleur: 'rgba(255,220,150,0.95)' });
    }

    function dessinerVitre() {
      const r = rep.rect;
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      // reflets en diagonale sur la vitre, très discrets, et vignettage
      const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h * 0.6);
      g.addColorStop(0, 'rgba(255,255,255,0.07)'); g.addColorStop(0.18, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,0.025)'); g.addColorStop(0.62, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.05)');
      ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
      const v = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * 0.35, r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.75);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,6,12,0.5)'); ctx.fillStyle = v; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.restore();
      // cadre d'acier brossé autour de la vitre
      ctx.fillStyle = '#2b3640'; ctx.fillRect(0, r.y - 6, W, 6); ctx.fillRect(0, r.y + r.h + 22, W, 3);
      ctx.fillStyle = 'rgba(190,205,215,0.35)'; ctx.fillRect(0, r.y - 6, W, 1);
    }

    function dessinerBatteur(c, bat) {
      if (rep.x0 > 0.2) return;
      const r = rep.rect, x = rep.x2px(0), pos = bat && bat.position != null ? bat.position : 0;
      const w = Math.max(6, 0.35 * rep.sx);
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      const g = ctx.createLinearGradient(x - w, 0, x, 0); g.addColorStop(0, '#7e8a94'); g.addColorStop(1, '#4c5762');
      ctx.fillStyle = g; ctx.fillRect(x - w + pos * rep.sx, r.y, w, r.h);
      ctx.restore();
    }

    function dessinerCarte(c) {
      if (!S.carte) return;
      const m = rep.mapH, x = 10, y = 6, w = W - 20, h = m;
      const L = c.nx * c.dx;
      ctx.fillStyle = 'rgba(10,20,28,0.72)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(200,220,230,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      let zmin = 1e9, zmax = -1e9; for (let i = 0; i < c.nx; i += 4) { zmin = Math.min(zmin, c.b[i]); zmax = Math.max(zmax, c.b[i], c.b[i] + Math.max(0, c.h[i])); }
      zmax = Math.max(zmax, niveau + 0.6);
      const X = (m1) => x + 2 + (m1 / L) * (w - 4), Z = (z) => y + h - 4 - ((z - zmin) / (zmax - zmin)) * (h - 10);
      // fond
      ctx.beginPath(); ctx.moveTo(X(0), y + h - 2);
      for (let i = 0; i < c.nx; i += 4) ctx.lineTo(X((i + 0.5) * c.dx), Z(c.b[i]));
      ctx.lineTo(X(L), y + h - 2); ctx.closePath(); ctx.fillStyle = 'rgba(140,150,150,0.8)'; ctx.fill();
      // enveloppe des vagues
      ctx.beginPath(); for (let i = 0; i < c.nx; i += 4) { const px = X((i + 0.5) * c.dx), py = Z(niveau + env[i]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      for (let i = c.nx - 1; i >= 0; i -= 4) ctx.lineTo(X((i + 0.5) * c.dx), Z(niveau - env[i]));
      ctx.closePath(); ctx.fillStyle = 'rgba(90,200,230,0.45)'; ctx.fill();
      // surface actuelle
      ctx.beginPath(); for (let i = 0; i < c.nx; i += 3) { const s = c.h[i] > 1e-3 ? c.b[i] + c.h[i] : c.b[i]; const px = X((i + 0.5) * c.dx), py = Z(s); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.strokeStyle = 'rgba(230,248,255,0.95)'; ctx.lineWidth = 1.2; ctx.stroke();
      // fenêtre de la vue
      ctx.strokeStyle = 'rgba(255,214,130,0.95)'; ctx.lineWidth = 1.5; ctx.strokeRect(X(Math.max(0, rep.x0)), y + 1.5, X(Math.min(L, rep.x1)) - X(Math.max(0, rep.x0)), h - 3);
      texte('0', x + 4, y + 12, { t: 12 }); texte(Math.round(L) + ' m', x + w - 4, y + 12, { t: 12, align: 'right' });
      rep.carte = { x, y, w, h, L };
    }

    // ─── la boucle de dessin ───
    function dessiner(champs, t, dt) {
      if (!champs) return;
      dt = dt != null ? dt : Math.max(0.001, Math.min(0.1, t - tPrec)); tPrec = t; derniersChamps = champs;
      if (!img) redimensionner();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      viser(champs, dt);
      dessinerHall();
      const cols = dessinerEau(champs, t);
      dessinerBatteur(champs, cfg.batteur);
      dessinerSurface(champs, t, cols);
      dessinerVitre();
      dessinerRegles(champs);
      for (const f of couches) f(ctx, rep, champs, t);
      dessinerCarte(champs);
    }

    // ─── toucher ───
    function ptr(e) { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
    function enCarte(px, py) { const k = rep.carte; return k && px >= k.x && px <= k.x + k.w && py >= k.y && py <= k.y + k.h; }
    function sousClic(e) {
      const [px, py] = ptr(e);
      if (enCarte(px, py)) { const x = (px - rep.carte.x - 2) / (rep.carte.w - 4) * rep.carte.L; S.suivi = false; S.centre = x; surCarteFns.forEach(f => f(x)); return; }
      const r = rep.rect; if (px < r.x || px > r.x + r.w || py < r.y || py > r.y + r.h) return;
      surToucherFns.forEach(f => f(rep.px2x(px), rep.px2z(py), e));
    }
    canvas.addEventListener('pointerdown', sousClic);

    redimensionner();
    const V = {
      dessiner, redimensionner, couches, repere: rep, etat: S,
      regler(o) {
        Object.assign(S, o); if (o.res) redimensionner();
        if (o.centre != null && o.suivi == null) S.suivi = false;
        if (o.centre != null && lisse) lisse.x = o.centre;
      },
      fond(f, n) { fond = f; if (n != null) niveau = n; env = null; },
      surToucher(f) { surToucherFns.push(f); }, surCarte(f) { surCarteFns.push(f); },
      detruire() { canvas.removeEventListener('pointerdown', sousClic); couches.length = 0; }
    };
    return V;
  }

  const API = { creer, KD };
  root.CANAL_VUE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
