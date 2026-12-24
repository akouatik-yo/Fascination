/*
 * « L'Eau » — La Mer Croisée & Le Piano des Marées
 *
 * Un SEUL champ d'onde commun (CrossSeaField) gouverne simultanément :
 * - les crêtes, les reflets au soleil rasant et l'écume de la Mer Croisée (damier !),
 * - les mouvements verticaux η(x,y,t) & vitesses ∂η/∂t des 10 flotteurs du Piano des Marées,
 * - l'atténuation réelle derrière une digue / île (ombre directionnelle pour chaque houle).
 */
(function (root) {
  'use strict';

  const SCALES = {
    pentatonic: { name: 'Pentatonique Do', freqs: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00] },
    lydian:     { name: 'Lydienne Fa',     freqs: [261.63, 293.66, 329.63, 369.99, 392.00, 440.00, 493.88, 523.25, 587.33, 659.25] },
    minor:      { name: 'Mineure Ré',      freqs: [293.66, 329.63, 349.23, 392.00, 440.00, 466.16, 523.25, 587.33, 659.25, 698.46] },
    hirajoshi:  { name: 'Hirajoshi',       freqs: [261.63, 293.66, 311.13, 392.00, 415.30, 523.25, 587.33, 622.25, 783.99, 830.61] }
  };

  class CrossSeaField {
    constructor() {
      this.time = 0;
      this.mode = 'cross';     // 'cross' | 'piano'
      this.view = 'skimming';  // 'skimming' (ras de l'eau) | 'top' (verticale damier)

      // Deux houles réglables (par défaut : damier net à 90° !).
      this.w1 = { dirDeg: 25,  period: 3.4, amp: 0.55 };
      this.w2 = { dirDeg: 115, period: 3.7, amp: 0.52 };   // périodes voisines, pas égales : la mer ne se répète pas toutes les 3,4 s
      this.dusk = 0.25;        // 0 = soleil rasant doré, 1 = crépuscule profond

      // Digue interactive qui fait taire / réveille un groupe de touches du Piano des Marées !
      this.dike = { enabled: false, x: -0.5, z: 0.0, halfLen: 2.2, angleDeg: 0 };

      // Piano des Marées : 10 flotteurs accordés posés sur ce même champ d'onde
      this.scaleKey = 'pentatonic';
      this.layout = 'line';    // 'line' | 'pass' | 'island'
      this.spacing = 1.0;
      this.threshold = 0.16;   // seuil de franchissement montant (m)
      this.keysVisible = true;
      this.soloIndex = -1;     // -1 = toutes actives
      this.concertActive = false;
      this.concertTime = 0;
      this.floats = [];
      this.notesPlayedCount = 0;
      this.buildFloats('line');
    }

    buildFloats(layout = 'line') {
      this.layout = layout;
      this.floats = [];
      const n = 10;
      for (let i = 0; i < n; i++) {
        const t = (i / (n - 1)) * 2 - 1; // [-1..1]
        let x = 0, z = 0;
        if (layout === 'line') {
          x = t * 5.8 * this.spacing;
          z = 0;
        } else if (layout === 'pass') {
          // Tendu en travers d'une passe étroite (arc doux)
          x = t * 4.6 * this.spacing;
          z = Math.sin(t * 1.4) * 1.45;
        } else if (layout === 'island') {
          // Refermé en cercle autour d'une petite île centrale
          const a = (i / n) * Math.PI * 2;
          x = Math.cos(a) * 3.6 * this.spacing;
          z = Math.sin(a) * 3.0 * this.spacing;
        }
        this.floats.push({
          idx: i, x, z,
          y: 0, vy: 0, prevY: 0,
          armed: true,
          cooldown: 0,
          glow: 0,
          mutedByDike: false
        });
      }
      // En disposition "pass" ou "island", la digue protège élégamment le centre / côté !
      if (layout === 'pass') {
        this.dike.enabled = true; this.dike.x = -2.4; this.dike.z = -2.1; this.dike.halfLen = 2.0; this.dike.angleDeg = 18;
      } else if (layout === 'island') {
        this.dike.enabled = true; this.dike.x = 0.0; this.dike.z = 0.0; this.dike.halfLen = 1.1; this.dike.angleDeg = 0;
      }
    }

    // Facteur d'ombre physique de la digue par rapport à la direction de propagation d'une houle
    _dikeTransmission(x, z, kDirX, kDirZ) {
      if (!this.dike.enabled) return 1.0;
      const d = this.dike;
      if (this.layout === 'island') {
        // Petite île circulaire centrale de rayon d.halfLen
        const dx = x - d.x, dz = z - d.z;
        const proj = dx * kDirX + dz * kDirZ;
        if (proj <= 0) return 1.0;
        const perp = Math.abs(-dx * kDirZ + dz * kDirX);
        if (perp < d.halfLen * 0.92) {
          const edge = Math.min(1, (d.halfLen * 0.92 - perp) / 0.45);
          return 1.0 - edge * 0.88;
        }
        return 1.0;
      }
      // Segment de digue linéaire orienté par angleDeg
      const ca = Math.cos((d.angleDeg * Math.PI) / 180);
      const sa = Math.sin((d.angleDeg * Math.PI) / 180);
      const ax = d.x - ca * d.halfLen, az = d.z - sa * d.halfLen;
      const bx = d.x + ca * d.halfLen, bz = d.z + sa * d.halfLen;
      // Le point (x,z) est-il en aval de la digue le long de kDir ?
      // Intersection rayon (x,z) -> (-kDir) avec segment [a,b]
      const rdx = -kDirX, rdz = -kDirZ;
      const sdx = bx - ax, sdz = bz - az;
      const denom = rdx * sdz - rdz * sdx;
      if (Math.abs(denom) < 1e-5) return 1.0;
      const t = ((ax - x) * sdz - (az - z) * sdx) / denom;
      const u = ((ax - x) * rdz - (az - z) * rdx) / denom;
      if (t > 0.05 && u >= -0.05 && u <= 1.05) {
        const edge = Math.min(1, Math.min(u + 0.05, 1.05 - u) / 0.16);
        const decay = Math.exp(-t * 0.05);
        return 1.0 - 0.88 * edge * decay;
      }
      return 1.0;
    }

    // Évaluation exacte continue du champ d'onde commun (hauteur η et dérivée temporelle ∂η/∂t)
    sample(x, z, t = this.time) {
      const kScale = 0.52;
      const evalWave = (w) => {
        if (w.amp <= 0.001) return { e: 0, de: 0, trans: 1 };
        const rad = (w.dirDeg * Math.PI) / 180;
        const dx = Math.cos(rad), dz = Math.sin(rad);
        const omega = (2 * Math.PI) / Math.max(1.2, w.period);
        // Relation de dispersion en eau intermédiaire/profonde (k ≈ ω²/g normalisé)
        const k = omega * omega * kScale;
        const phase = k * (x * dx + z * dz) - omega * t;
        const trans = this._dikeTransmission(x, z, dx, dz);
        const a = w.amp * trans;
        // Légère forme trochoïdale/cnoïdale (crêtes un peu plus aiguës que les creux !)
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        return {
          e: a * (s + 0.18 * Math.sin(2 * phase)),
          de: a * omega * (-c - 0.36 * Math.cos(2 * phase)),
          trans
        };
      };
      const a1 = evalWave(this.w1);
      const a2 = evalWave(this.w2);
      return {
        eta: a1.e + a2.e,
        vy: a1.de + a2.de,
        minTrans: Math.min(a1.trans, a2.trans)
      };
    }

    step(dt, audio = null) {
      this.time += dt;

      // Concert autonome au crépuscule (fait lentement respirer les 2 houles, la gamme et la lumière)
      if (this.concertActive) {
        this.concertTime += dt;
        this.dusk = 0.72 + 0.24 * Math.sin(this.concertTime * 0.08);
        this.w1.dirDeg = 22 + Math.sin(this.concertTime * 0.09) * 28;
        this.w2.dirDeg = 112 + Math.cos(this.concertTime * 0.07) * 32;
        this.w2.amp = 0.28 + 0.28 * (0.5 + 0.5 * Math.sin(this.concertTime * 0.12 - 1.2));
        this.w1.period = 3.2 + 0.9 * Math.sin(this.concertTime * 0.06);
        this.w2.period = 3.6 + 1.1 * Math.cos(this.concertTime * 0.05);
      }

      // Mise à jour des 10 flotteurs du Piano des Marées sur ce MÊME champ d'onde !
      const freqs = SCALES[this.scaleKey].freqs;
      for (const f of this.floats) {
        f.prevY = f.y;
        const st = this.sample(f.x, f.z, this.time);
        f.y = st.eta;
        f.vy = st.vy;
        f.mutedByDike = st.minTrans < 0.45;
        f.cooldown = Math.max(0, f.cooldown - dt);
        f.glow = Math.max(0, f.glow - dt * 1.45);

        // Hystérésis anti-rebond : doit redescendre sous le seuil - 0.05 avant de réarmer !
        if (f.y < this.threshold - 0.05) f.armed = true;

        const isAllowed = this.soloIndex < 0 || this.soloIndex === f.idx;
        // Déclenchement STRICTEMENT physique : franchissement montant + vitesse verticale !
        if (this.mode === 'piano' && this.keysVisible && isAllowed && f.armed && f.cooldown <= 0 && f.prevY <= this.threshold && f.y > this.threshold) {
          const vel = Math.max(0.14, Math.min(1.0, Math.abs(f.vy) / 1.35));
          f.armed = false;
          f.cooldown = 0.34;
          f.glow = 0.55 + vel * 0.45;
          this.notesPlayedCount++;
          if (audio && audio.triggerPianoNote) {
            audio.triggerPianoNote(freqs[f.idx], vel, Math.max(-0.85, Math.min(0.85, f.x / 6.0)));
          }
        }
      }
    }
  }

  // ── Renderer 3D perspectif + verticale (La Mer Croisée + Le Piano des Marées) ──
  class CrossSeaRenderer {
    constructor(canvas, field) {
      this.canvas = canvas;
      this.field = field;
      this.ctx = canvas.getContext('2d');
      this.off = document.createElement('canvas');
      this.off.width = 160;
      this.off.height = 120;
      this.offCtx = this.off.getContext('2d');
      this.img = this.offCtx.createImageData(160, 120);
      // le beau rendu (eau-labo-eau.js) ; sans WebGL 2, le dessin 2D ci-dessous
      this.gl = null; this.echelle = 1;
      try { this.gl = root.EAU_LABO_GL ? root.EAU_LABO_GL.croisee(field) : null; } catch (e) { this.gl = null; }
      this.resize();
    }

    detruire() { if (this.gl) { this.gl.detruire(); this.gl = null; } }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const r = this.canvas.getBoundingClientRect();
      const w = Math.max(2, Math.floor(r.width * dpr));
      const h = Math.max(2, Math.floor(r.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w; this.canvas.height = h;
      }
    }

    screenToWorldTop(clientX, clientY) {
      const r = this.canvas.getBoundingClientRect();
      if (this.gl) return this.gl.sol(clientX - r.left, clientY - r.top) || { x: 1e3, z: 1e3 };
      const u = (clientX - r.left) / Math.max(1, r.width);
      const v = (clientY - r.top) / Math.max(1, r.height);
      return { x: (u - 0.5) * 16.0, z: (v - 0.5) * 11.0 };
    }

    worldToScreenTop(x, z, W, H) {
      return { px: (x / 16.0 + 0.5) * W, py: (z / 11.0 + 0.5) * H };
    }

    render() {
      this.resize();
      const ctx = this.ctx;
      const W = this.canvas.width, H = this.canvas.height;
      const f = this.field;
      if (this.gl) {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5), l = W / dpr, h = H / dpr;
        if (this.gl.dessiner(l, h, this.echelle)) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(this.gl.cv, 0, 0, W, H); if (f.mode === 'piano' && f.keysVisible) this._noms(ctx, dpr); }
        return;   // contexte perdu : on garde la dernière image, le socle s'occupe du retour
      }
      if (f.view === 'top' || f.mode === 'piano') {
        this._renderTop(ctx, W, H);
      } else {
        this._renderSkimmingPerspective(ctx, W, H);
      }
    }

    // le nom de chaque note, sous sa boule de verre
    _noms(ctx, dpr) {
      const f = this.field, noms = this.nomsNotes();
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = "600 13px 'Voyages Sans', system-ui, sans-serif"; ctx.lineJoin = 'round';
      for (const fl of f.floats) {
        const e = this.gl.ecran(fl.x, fl.y, fl.z); if (!e) continue;
        const muet = fl.mutedByDike || (f.soloIndex >= 0 && f.soloIndex !== fl.idx), y = e.py + this.gl.rayon * e.e * 0.9 + 12;
        ctx.strokeStyle = 'rgba(4,14,22,0.75)'; ctx.lineWidth = 3; ctx.strokeText(noms[fl.idx], e.px, y);
        ctx.fillStyle = muet ? 'rgba(170,186,196,0.6)' : fl.glow > 0.25 ? '#ffe2a0' : 'rgba(236,246,250,0.92)'; ctx.fillText(noms[fl.idx], e.px, y);
      }
      ctx.restore();
    }
    nomsNotes() { return ['Do', 'Ré', 'Mi', 'Sol', 'La', 'Do+', 'Ré+', 'Mi+', 'Sol+', 'La+']; }

    _skyColors() {
      const d = this.field.dusk;
      // Interpolation douce entre soleil rasant doré (mer croisée) et crépuscule violet-ambre (concert !)
      const lerp = (a, b, t) => Math.round(a + (b - a) * t);
      return {
        zenith: `rgb(${lerp(42, 18, d)}, ${lerp(82, 28, d)}, ${lerp(132, 68, d)})`,
        horizon: `rgb(${lerp(245, 224, d)}, ${lerp(196, 122, d)}, ${lerp(132, 92, d)})`,
        sunCol: [lerp(255, 255, d), lerp(226, 165, d), lerp(165, 108, d)]
      };
    }

    _renderSkimmingPerspective(ctx, W, H) {
      const f = this.field;
      const sky = this._skyColors();
      const horizY = H * 0.34;
      const sg = ctx.createLinearGradient(0, 0, 0, horizY + 20);
      sg.addColorStop(0, sky.zenith);
      sg.addColorStop(1, sky.horizon);
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);

      // Disque solaire rasant
      const sunX = W * 0.62, sunY = horizY - H * 0.04;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, W * 0.28);
      sunGlow.addColorStop(0, 'rgba(255,244,210,0.92)');
      sunGlow.addColorStop(0.18, 'rgba(255,206,132,0.45)');
      sunGlow.addColorStop(1, 'rgba(255,180,110,0)');
      ctx.fillStyle = sunGlow; ctx.fillRect(0, 0, W, horizY + H * 0.15);

      // Rendu du damier mouvant en rubans perspectifs (du fond vers l'avant !)
      const baseSea = ctx.createLinearGradient(0, horizY, 0, H);
      baseSea.addColorStop(0, '#184256');
      baseSea.addColorStop(1, '#081b28');
      ctx.fillStyle = baseSea; ctx.fillRect(0, horizY, W, H - horizY);

      const rows = 58, cols = 68;
      const camZ = -9.5, camY = 2.75;
      const fov = H * 0.86;
      const proj = (x, y, z) => {
        const dz = z - camZ;
        if (dz <= 0.3) return null;
        return { px: W * 0.5 + (x / dz) * fov, py: horizY + ((camY - y) / dz) * fov };
      };

      const pts = [];
      for (let r = 0; r <= rows; r++) {
        const rowArr = [];
        const z = -6.0 + Math.pow(r / rows, 1.55) * 34.0;
        for (let c = 0; c <= cols; c++) {
          const x = ((c / cols) - 0.5) * (16.0 + z * 1.45);
          const st = f.sample(x, z, f.time);
          const p = proj(x, st.eta * 0.92, z);
          rowArr.push({ x, z, eta: st.eta, px: p ? p.px : 0, py: p ? p.py : H });
        }
        pts.push(rowArr);
      }

      // Dessin lissé du damier mouvant (normales centrées + brouillard d'horizon doré !)
      for (let r = rows - 1; r >= 0; r--) {
        const fog = Math.pow(r / rows, 2.2) * 0.58;
        for (let c = 0; c < cols; c++) {
          const p00 = pts[r][c], p10 = pts[r][c + 1];
          const p01 = pts[r + 1][c], p11 = pts[r + 1][c + 1];
          const avgEta = (p00.eta + p10.eta + p01.eta + p11.eta) * 0.25;
          const dxEta = (p10.eta - p00.eta + p11.eta - p01.eta) * 0.5;
          const dzEta = (p01.eta - p00.eta + p11.eta - p10.eta) * 0.5;
          const lit = Math.max(0, Math.min(1, 0.44 + dxEta * 0.72 - dzEta * 0.92));
          const gl = Math.pow(Math.max(0, 0.25 + dxEta * 1.1 - dzEta * 1.45), 4.0);
          const foam = Math.max(0, (avgEta - 0.80) * 3.0);
          const R0 = Math.min(255, Math.round(12 + lit * 38 + gl * sky.sunCol[0] * 0.88 + foam * 215));
          const G0 = Math.min(255, Math.round(44 + lit * 82 + gl * sky.sunCol[1] * 0.82 + foam * 215));
          const B0 = Math.min(255, Math.round(68 + lit * 94 + gl * sky.sunCol[2] * 0.72 + foam * 210));
          const R = Math.round(R0 * (1 - fog) + sky.sunCol[0] * 0.55 * fog);
          const G = Math.round(G0 * (1 - fog) + sky.sunCol[1] * 0.50 * fog);
          const B = Math.round(B0 * (1 - fog) + sky.sunCol[2] * 0.48 * fog);
          ctx.fillStyle = `rgb(${R},${G},${B})`;
          ctx.beginPath();
          ctx.moveTo(p00.px, p00.py);
          ctx.lineTo(p10.px, p10.py);
          ctx.lineTo(p11.px, p11.py);
          ctx.lineTo(p01.px, p01.py);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    _renderTop(ctx, W, H) {
      const f = this.field;
      const sky = this._skyColors();
      const data = this.img.data;
      const ow = this.off.width, oh = this.off.height;
      const dusk = f.dusk;

      for (let py = 0; py < oh; py++) {
        const z = (py / oh - 0.5) * 11.0;
        for (let px = 0; px < ow; px++) {
          const x = (px / ow - 0.5) * 16.0;
          const st = f.sample(x, z, f.time);
          const stX = f.sample(x + 0.14, z, f.time);
          const stZ = f.sample(x, z + 0.14, f.time);
          const gx = (stX.eta - st.eta) * 3.2;
          const gz = (stZ.eta - st.eta) * 3.2;
          // Éclairage soleil rasant -> révèle immédiatement le damier de la Mer Croisée !
          const spec = Math.max(0, (gx * 0.65 - gz * 0.55));
          const crest = Math.max(0, (st.eta - 0.68) * 2.2);
          const o = (py * ow + px) * 4;
          const baseR = 12 + (1 - dusk) * 14 + dusk * 12;
          const baseG = 48 + (1 - dusk) * 34;
          const baseB = 72 + (1 - dusk) * 34 + dusk * 18;
          data[o]     = Math.min(255, Math.round(baseR + st.eta * 26 + spec * sky.sunCol[0] * 0.48 + crest * 180));
          data[o + 1] = Math.min(255, Math.round(baseG + st.eta * 48 + spec * sky.sunCol[1] * 0.44 + crest * 180));
          data[o + 2] = Math.min(255, Math.round(baseB + st.eta * 52 + spec * sky.sunCol[2] * 0.36 + crest * 175));
          data[o + 3] = 255;
        }
      }
      this.offCtx.putImageData(this.img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.off, 0, 0, W, H);

      // Digue / île physique visible (qui fait réellement taire les touches derrière elle !)
      if (f.dike.enabled) {
        if (f.layout === 'island') {
          const c = this.worldToScreenTop(f.dike.x, f.dike.z, W, H);
          const rx = (f.dike.halfLen / 16.0) * W;
          const ry = (f.dike.halfLen / 11.0) * H;
          ctx.fillStyle = '#3b4b38';
          ctx.strokeStyle = 'rgba(220,210,185,0.65)';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(c.px, c.py, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else {
          const ca = Math.cos((f.dike.angleDeg * Math.PI) / 180);
          const sa = Math.sin((f.dike.angleDeg * Math.PI) / 180);
          const a = this.worldToScreenTop(f.dike.x - ca * f.dike.halfLen, f.dike.z - sa * f.dike.halfLen, W, H);
          const b = this.worldToScreenTop(f.dike.x + ca * f.dike.halfLen, f.dike.z + sa * f.dike.halfLen, W, H);
          ctx.save();
          ctx.strokeStyle = '#6f7476'; ctx.lineWidth = 18; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
          ctx.strokeStyle = '#b9b2a2'; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
          ctx.restore();
        }
      }

      // Touches flottantes accordées du Piano des Marées
      if (f.mode === 'piano' && f.keysVisible) {
        const noteNames = ['Do','Ré','Mi','Sol','La','Do+','Ré+','Mi+','Sol+','La+'];
        for (const fl of f.floats) {
          const sp = this.worldToScreenTop(fl.x, fl.z, W, H);
          const R = Math.max(18, Math.min(W, H) * 0.036) * (0.92 + fl.y * 0.22);
          const isMuted = fl.mutedByDike || (f.soloIndex >= 0 && f.soloIndex !== fl.idx);
          // Anneau de seuil montant
          if (fl.glow > 0.02) {
            ctx.strokeStyle = `rgba(255, 224, 130, ${fl.glow * 0.9})`;
            ctx.lineWidth = 3.5;
            ctx.beginPath(); ctx.arc(sp.px, sp.py, R + (1 - fl.glow) * 26, 0, Math.PI * 2); ctx.stroke();
          }
          // Corps du flotteur accordé
          ctx.fillStyle = isMuted
            ? 'rgba(70, 88, 102, 0.52)'
            : (fl.y > f.threshold ? '#ffd978' : 'rgba(232, 246, 250, 0.88)');
          ctx.strokeStyle = isMuted ? 'rgba(180,195,205,0.35)' : '#0f3d4e';
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(sp.px, sp.py, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          // Petite jauge de hauteur verticale par rapport au seuil
          ctx.fillStyle = isMuted ? '#b8c8d2' : '#0f2433';
          ctx.font = `700 ${Math.max(12, Math.round(R * 0.48))}px 'Voyages Sans', system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(noteNames[fl.idx], sp.px, sp.py);
        }
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      }
    }
  }

  root.CrossSeaField = CrossSeaField;
  root.CrossSeaRenderer = CrossSeaRenderer;
  root.CROSS_SEA_SCALES = SCALES;
})(typeof globalThis !== 'undefined' ? globalThis : window);
