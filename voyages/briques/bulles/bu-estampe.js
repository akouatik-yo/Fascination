/* La peau du ciel · l'estampe : l'encre court le long des parois et s'attarde aux carrefours, le papier se pose,
   se soulève par un coin, et garde l'empreinte INVERSÉE. Chaque tirage conserve contours, identités et voisinages.
   L'encre est portée par les parois (8 cases de leur longueur) et par les jonctions. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const CASES = 9, PORTEE = 9;
  const h = (x) => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); };

  const est = BU.estampe = {
    tirages: [], vive: false,
    lire(p, u) { if (!p.encre) return 0; const k = u * (CASES - 1), i = Math.min(CASES - 2, Math.floor(k)); return p.encre[i] + (p.encre[i + 1] - p.encre[i]) * (k - i); },
    /* le doigt ou le pinceau dépose ; rend vrai si une paroi a été touchée */
    poser(m, x, y, r) {
      let touche = false;
      m.P.forEach((p) => {
        if (!p || p.rive === 1) return;
        const q = p.q, n = p.n;
        for (let k = 0; k < CASES; k++) {
          const v = k / (CASES - 1) * (n - 1), i = Math.min(n - 2, Math.floor(v)), t = v - i;
          const px = q[2 * i] + (q[2 * i + 2] - q[2 * i]) * t, py = q[2 * i + 1] + (q[2 * i + 3] - q[2 * i + 1]) * t;
          const d = Math.hypot(px - x, py - y);
          if (d < r) { if (!p.encre) p.encre = new Float32Array(CASES); p.encre[k] = Math.max(p.encre[k], 1.25 - 0.4 * d / r); touche = true; }
        }
      });
      if (touche) this.vive = 90;
      return touche;
    },
    /* un bond : l'encre avance d'une case, en s'épuisant avec la distance parcourue */
    couler(m) {
      if (!this.vive) return;
      let change = 0;
      for (const S of m.S) if (S) {
        let haut = 0, somme = 0;
        for (const e of S.par) { const p = m.P[e]; if (p.encre) { const v = p.encre[m.S[p.a] === S ? 0 : CASES - 1]; haut = Math.max(haut, v); somme += v; } }
        /* ce qui repart du carrefour n'est jamais plus que ce qui est arrivé ; ce qu'il retient, lui, s'accumule */
        if (haut > (S.flux || 0)) { S.flux = haut; change++; }
        const but = Math.min(1.5, Math.max(S.flux || 0, S.encre || 0, haut + somme * 0.14));
        if (but > (S.encre || 0) + 0.004) { S.encre = (S.encre || 0) + (but - (S.encre || 0)) * 0.35; change++; }
      }
      for (const p of m.P) {
        if (!p || p.rive === 1) continue;
        const va = m.S[p.a].flux || 0, vb = m.S[p.b].flux || 0;
        if (!p.encre) { if (va < 0.16 && vb < 0.16) continue; p.encre = new Float32Array(CASES); }
        const d = Math.exp(-p.long / (CASES - 1) / PORTEE), c = p.encre;
        const avant = c.slice();
        for (let k = 0; k < CASES; k++) {
          const g = (k ? avant[k - 1] : va) * d, dr = (k < CASES - 1 ? avant[k + 1] : vb) * d, v = Math.max(g, dr);
          if (v > 0.16 && v > c[k] + 0.004) { c[k] = v; change++; }
        }
      }
      this.vive = change ? 90 : this.vive - 1;
    },
    encreTotale(m) { let s = 0; for (const p of m.P) if (p && p.encre) for (const v of p.encre) s += v; return s; },

    /* ---- le tirage ---- */
    tirer(m, disparues) {
      const L = 1200, H = Math.round(L * (m.b + 1.6) / (m.a + 1.6)), ech = L / (2 * (m.a + 1.6));
      const contact = this._dessiner(m, L, H, ech, this.tirages.length);
      const epreuve = document.createElement('canvas'); epreuve.width = L; epreuve.height = H;
      const c = epreuve.getContext('2d');
      this._papier(c, L, H, 3 + this.tirages.length);
      c.save(); c.translate(L, 0); c.scale(-1, 1); c.globalCompositeOperation = 'multiply'; c.drawImage(contact, 0, 0); c.restore();
      /* grain : le papier boit inégalement */
      for (let i = 0; i < 5200; i++) { c.fillStyle = 'rgba(244,234,210,' + (0.25 + 0.5 * h(i + 0.3)) + ')'; c.fillRect(h(i) * L, h(i + 9.1) * H, 1 + h(i + 2) * 2, 1 + h(i + 5)); }
      const cellules = {};
      for (const C of m.cellules()) { const t = m.contour(C.id); cellules[C.id] = { contour: t.pts, voisines: m.voisines(C.id), centre: m.centre(C.id) }; }
      const t = { numero: this.tirages.length + 1, a: m.a, b: m.b, L, H, ech, contact, epreuve, cellules, json: m.exporter(), date: m.temps };
      this.tirages.push(t);
      if (this.tirages.length > 6) this.tirages.shift();
      /* le papier emporte l'encre : ce qui reste ne donnera qu'un fantôme */
      for (const p of m.P) if (p && p.encre) for (let k = 0; k < CASES; k++) p.encre[k] *= 0.3;
      for (const S of m.S) if (S) { if (S.encre) S.encre *= 0.3; if (S.flux) S.flux *= 0.3; }
      this.vive = 0;
      return t;
    },
    _papier(c, L, H, graine) {
      c.fillStyle = '#f3e8cf'; c.fillRect(0, 0, L, H);
      for (let i = 0; i < 2600; i++) {
        const x = h(i * 1.7 + graine) * L, y = h(i * 3.1 + graine) * H, a = h(i + 0.7) * 6.28, l = 3 + h(i + 0.2) * 14;
        c.strokeStyle = h(i) > 0.5 ? 'rgba(150,120,80,.10)' : 'rgba(255,252,240,.45)'; c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
      }
      const g = c.createRadialGradient(L / 2, H / 2, H * 0.3, L / 2, H / 2, L * 0.65);
      g.addColorStop(0, 'rgba(160,120,60,0)'); g.addColorStop(1, 'rgba(160,120,60,.16)'); c.fillStyle = g; c.fillRect(0, 0, L, H);
    },
    /* la face encrée telle qu'elle touche la plaque (endroit) : parois, carrefours, bavures */
    _dessiner(m, L, H, ech, numero) {
      const t = document.createElement('canvas'); t.width = L; t.height = H;
      const c = t.getContext('2d');
      const X = (x) => L / 2 + x * ech, Y = (y) => H / 2 - y * ech;
      c.lineCap = 'round';
      const encre = (a) => 'rgba(34,24,66,' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
      m.P.forEach((p, e) => {
        if (!p || p.rive === 1 || !p.encre) return;
        const q = p.q, pas = (p.n - 1) * 4;
        let x0 = X(q[0]), y0 = Y(q[1]);
        for (let j = 1; j <= pas; j++) {
          const i = Math.min(p.n - 2, Math.floor((j - 1) / 4)), u = (j - i * 4) / 4, s = j / pas;
          const x = X(q[2 * i] + (q[2 * i + 2] - q[2 * i]) * u), y = Y(q[2 * i + 1] + (q[2 * i + 3] - q[2 * i + 1]) * u);
          const v = this.lire(p, s), bout = Math.exp(-Math.min(s, 1 - s) * p.long / 0.3);
          c.strokeStyle = encre(Math.pow(Math.min(v, 1), 1.5) * (0.78 + 0.34 * h(e * 3 + j + numero)));
          c.lineWidth = ech * 0.2 * (0.8 + 0.45 * Math.min(v, 1.2)) * (1 + 0.9 * bout) * (0.85 + 0.3 * h(e + j * 7.3));
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.stroke();
          x0 = x; y0 = y;
        }
      });
      m.S.forEach((S, i) => {
        if (!S || S.bord === 1 || !(S.encre > 0.05)) return;
        const v = S.encre, x = X(S.x), y = Y(S.y), r = ech * 0.2 * (0.6 + v * 0.75);
        c.fillStyle = encre(Math.pow(Math.min(v, 1), 1.3));
        c.beginPath();
        for (let k = 0; k <= 14; k++) { const a = k / 14 * 6.283, rr = r * (0.75 + 0.6 * h(i + (k % 14) * 1.3 + numero)); if (k) c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        c.fill();
        /* bavures */
        if (v > 0.55) for (let k = 0; k < 5; k++) {
          const a = h(i * 2 + k) * 6.283, d = r * (1.2 + 1.8 * h(i + k * 5.7));
          c.fillStyle = encre(0.5 * Math.min(v, 1) * h(i + k)); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.22 * (0.4 + h(k + i * 3)), 0, 7); c.fill();
        }
      });
      return t;
    },

    /* ---- le papier : posé, pressé, soulevé par un coin, retourné. r = rectangle de la plaque à l'écran ; u en secondes ---- */
    DUREE: 3.9,
    animer(c, t, r, u) {
      const L = r.l, H = r.h, lisse = (a, b) => { const k = Math.max(0, Math.min(1, (u - a) / (b - a))); return k * k * (3 - 2 * k); };
      c.save(); c.translate(r.x, r.y);
      if (u < 3.0) {
        const pose = lisse(0, 0.55), presse = lisse(0.6, 1.0), leve = lisse(1.15, 2.7);
        /* la ligne du pli part du coin en bas à droite et remonte : n pointe vers ce coin */
        const nx = 0.8, ny = 0.6, dmax = L * nx + H * ny, d = dmax * (1 - 0.56 * leve);
        const poly = (garder) => {
          const coins = [[0, 0], [L, 0], [L, H], [0, H]], out = [];
          for (let i = 0; i < 4; i++) {
            const p = coins[i], q = coins[(i + 1) % 4], dp = p[0] * nx + p[1] * ny - d, dq = q[0] * nx + q[1] * ny - d;
            if ((dp <= 0) === garder) out.push(p);
            if ((dp <= 0) !== (dq <= 0)) { const k = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
          }
          c.beginPath(); out.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath();
        };
        c.save(); c.translate(0, -(1 - pose) * H * 0.55);
        c.globalAlpha = Math.min(1, pose * 1.6);
        c.shadowColor = 'rgba(50,30,10,.35)'; c.shadowBlur = 8 + 50 * (1 - pose); c.shadowOffsetY = 4 + 40 * (1 - pose);
        poly(true); c.fillStyle = '#efe3c8'; c.fill(); c.shadowColor = 'transparent';
        c.save(); poly(true); c.clip();
        c.globalAlpha = 0.14 * presse; c.drawImage(t.contact, 0, 0, L, H);      /* l'encre transparaît sous la pression */
        c.globalAlpha = 1;
        const g = c.createLinearGradient(0, 0, L, H); g.addColorStop(0, 'rgba(255,250,232,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(150,110,60,.25)');
        c.fillStyle = g; c.fillRect(0, 0, L, H);
        c.restore(); c.restore();
        if (leve > 0.002) {
          /* le coin retourné : symétrie par rapport au pli, on voit donc l'empreinte inversée */
          c.save();
          const k = 2 * d;
          c.transform(1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * ny, 1 - 2 * ny * ny, k * nx, k * ny);
          c.shadowColor = 'rgba(40,20,0,.5)'; c.shadowBlur = 36; c.shadowOffsetX = -10; c.shadowOffsetY = -6;
          poly(false); c.fillStyle = '#f5ebd4'; c.fill(); c.shadowColor = 'transparent';
          c.clip(); c.globalCompositeOperation = 'multiply'; c.drawImage(t.contact, 0, 0, L, H); c.globalCompositeOperation = 'source-over';
          const px = nx * d, py = ny * d, w = L * 0.13;
          const om = c.createLinearGradient(px, py, px + nx * w, py + ny * w);
          om.addColorStop(0, 'rgba(120,85,40,.42)'); om.addColorStop(0.18, 'rgba(255,250,232,.6)'); om.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = om; poly(false); c.fill();
          c.restore();
        }
      } else {
        /* la feuille finit de se retourner et se présente */
        const k = lisse(3.0, 3.85), sx = Math.abs(Math.cos(Math.PI * k));
        c.translate(L / 2, H / 2); c.scale(Math.max(0.02, sx), 1 - 0.04 * Math.sin(Math.PI * k));
        c.shadowColor = 'rgba(40,20,0,.45)'; c.shadowBlur = 30; c.shadowOffsetY = 14;
        if (k < 0.5) { c.fillStyle = '#efe3c8'; c.fillRect(-L / 2, -H / 2, L, H); }
        else c.drawImage(t.epreuve, -L / 2, -H / 2, L, H);
      }
      c.restore();
    },
    /* ---- le volet : à gauche du trait le tirage A, à droite le tirage B ---- */
    volet(c, A, B, r, trait) {
      const x = r.x + r.l * trait;
      c.save();
      c.shadowColor = 'rgba(40,20,0,.5)'; c.shadowBlur = 34; c.shadowOffsetY = 12; c.fillStyle = '#f3e8cf'; c.fillRect(r.x, r.y, r.l, r.h); c.shadowColor = 'transparent';
      c.drawImage(B.epreuve, r.x, r.y, r.l, r.h);
      c.beginPath(); c.rect(r.x, r.y, r.l * trait, r.h); c.clip(); c.drawImage(A.epreuve, r.x, r.y, r.l, r.h);
      c.restore();
      c.save();
      c.fillStyle = 'rgba(120,85,40,.25)'; c.fillRect(x - 5, r.y, 10, r.h);
      const g = c.createLinearGradient(x - 3, 0, x + 3, 0); g.addColorStop(0, '#8a632b'); g.addColorStop(0.45, '#fbe6a8'); g.addColorStop(1, '#8a632b');
      c.fillStyle = g; c.fillRect(x - 3, r.y - 8, 6, r.h + 16);
      c.beginPath(); c.arc(x, r.y + r.h - 34, 23, 0, 7); c.fill(); c.strokeStyle = '#5c3f18'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#4a3210';
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 15, r.y + r.h - 34); c.lineTo(x + s * 6, r.y + r.h - 42); c.lineTo(x + s * 6, r.y + r.h - 26); c.fill(); }
      /* un seul et deux petits points : lequel est lequel */
      c.fillStyle = 'rgba(70,45,20,.8)';
      c.beginPath(); c.arc(r.x + 18, r.y + 18, 4.5, 0, 7); c.fill();
      for (const d of [0, 13]) { c.beginPath(); c.arc(r.x + r.l - 18 - d, r.y + 18, 4.5, 0, 7); c.fill(); }
      c.restore();
    },
    /* point de l'écran sur le volet -> la cellule de A (ou B) qui s'y trouve (l'épreuve est inversée) */
    trouver(t, r, x, y) {
      const mx = -((x - r.x) / r.l - 0.5) * t.L / t.ech, my = -((y - r.y) / r.h - 0.5) * t.H / t.ech;
      for (const id in t.cellules) {
        const p = t.cellules[id].contour; let d = false;
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > my) !== (p[j + 1] > my) && mx < p[i] + (p[j] - p[i]) * (my - p[i + 1]) / (p[j + 1] - p[i + 1])) d = !d;
        if (d) return +id;
      }
      return -1;
    },
    /* une copie du tirage A prête à rejouer la disparition de la cellule id */
    rejouer(t, id, disparue) {
      const m = BU.mousse.Mousse.importer(t.json);
      if (!m.C[id]) return null;
      let fait = false;
      if (disparue && disparue.type === 'rupture' && m.C[disparue.avec]) {
        for (const e of m.C[id].par) if (m._borde(e, disparue.avec)) { fait = m.rompre(e) >= 0; break; }
      }
      if (!fait) { m.C[id].coin = false; m.percer(id, 0.6); }
      return m;
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BU;
})(typeof window !== 'undefined' ? window : globalThis);
