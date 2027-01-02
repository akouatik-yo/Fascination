/* Lucarnes · Démineur (la vue) : nos boules pour mines, de tout petits nouks pour tenir les drapeaux, et une défaite
   splendide (réaction en chaîne, l'écran tremble, se fend un instant et se recoud). */
(function (g) {
  'use strict';
  const LU = g.LU, ui = LU.ui, D = LU.mines;
  const NOMS = { petite: 'Petite', moyenne: 'Moyenne', grande: 'Grande' };
  /* les boules : [nom, couleur, signe, couleur de l'explosion] */
  const BOULES = {
    bombe: ['La Bombe', '#3a3550', 'meche', '#ff9b2e'], braise: ['La Braise', '#a8371f', 'braise', '#ff5a2a'], neige: ['La Boule de neige', '#e8f4ff', '', '#bfe6ff'],
    eau: ['Le Ballon d’eau', '#3d86d8', 'noeud', '#6fc0ff'], retard: ['Le Réveil', '#c9a24a', 'reveil', '#ffd34d'], foudre: ['La Décoiffée', '#6f58b8', 'eclair', '#fff36b'],
    plume: ['La Plume', '#f3ead8', 'plume', '#ffffff'], grappe: ['La Grappe', '#4d7a5c', 'trois', '#9dffb0'], colle: ['La Gluante', '#8cc63f', 'goutte', '#c6f25a'],
    rebond: ['Le Ressort', '#e0557a', 'raie', '#ff8fb0'], mousse: ['La Savonnette', '#f2b8d8', 'bulles', '#ffd6ee'], sable: ['La Dormeuse', '#d8b56c', 'dort', '#f2d89a'],
  };
  const IDS = Object.keys(BOULES);
  const nomDe = (id) => (g.FC && g.FC.munitions && g.FC.munitions[id] ? g.FC.munitions[id].nom : BOULES[id][0]);
  const rond = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

  function boule(c, x, y, r, id) {
    const [, col, signe] = BOULES[id];
    const ligne = (p, f, l) => { c.strokeStyle = f; c.lineWidth = l; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + p[0] * r, y + p[1] * r); for (let i = 2; i < p.length; i += 2) c.lineTo(x + p[i] * r, y + p[i + 1] * r); c.stroke(); };
    if (signe === 'trois') { rond(c, x - r * 0.4, y + r * 0.3, r * 0.58, col); rond(c, x + r * 0.45, y + r * 0.3, r * 0.58, col); rond(c, x, y - r * 0.4, r * 0.58, col); }
    else rond(c, x, y, r, col);
    if (signe === 'meche') { ligne([0.3, -0.8, 0.5, -1.3, 0.85, -1.25], '#b98a5a', r * 0.18); rond(c, x + r * 0.9, y - r * 1.2, r * 0.2, '#ffd34d'); }
    if (signe === 'reveil') { rond(c, x - r * 0.65, y - r * 0.8, r * 0.3, col); rond(c, x + r * 0.65, y - r * 0.8, r * 0.3, col); }
    if (signe === 'eclair') ligne([-0.4, -0.9, -0.1, -1.4, 0.1, -1, 0.5, -1.4], '#fff36b', r * 0.16);
    if (signe === 'noeud') ligne([-0.25, 1.15, 0, 0.95, 0.25, 1.15], col, r * 0.2);
    if (signe === 'plume') ligne([-0.6, -0.9, -0.1, -0.6, 0.4, -1.3], '#c9bda4', r * 0.2);
    if (signe === 'raie') ligne([-0.9, -0.2, 0, 0.1, 0.9, -0.2], '#ffd34d', r * 0.22);
    if (signe === 'braise') { for (const [a, b] of [[-0.5, 0.5], [0.4, 0.6], [0.6, -0.3]]) rond(c, x + a * r, y + b * r, r * 0.16, '#ffb02e'); }
    if (signe === 'goutte') rond(c, x + r * 0.5, y + r * 0.9, r * 0.28, col);
    if (signe === 'bulles') { rond(c, x + r * 0.8, y - r * 0.8, r * 0.28, '#fff'); rond(c, x + r * 1.05, y - r * 0.3, r * 0.15, '#fff'); }
    rond(c, x - r * 0.38, y - r * 0.42, r * 0.22, 'rgba(255,255,255,.6)');
    const clair = id === 'neige' || id === 'plume' || id === 'mousse' || id === 'sable';
    if (signe === 'dort') { ligne([-0.45, -0.05, -0.25, 0.08, -0.08, -0.05], '#4a3a20', r * 0.12); ligne([0.12, -0.05, 0.3, 0.08, 0.48, -0.05], '#4a3a20', r * 0.12); }
    else for (const s of [-0.28, 0.3]) { rond(c, x + s * r, y, r * 0.2, clair ? '#2a2430' : '#fff'); rond(c, x + s * r, y + r * 0.02, r * 0.1, clair ? '#fff' : '#1b1420'); }
  }
  function nouk(c, x, y, t, k) {                                     // le porte-drapeau
    const col = ['#ff9db4', '#9ad7ff', '#c4f08a', '#ffd27a'][k % 4];
    const b = Math.sin(LU.systeme.t * 3 + k) * t * 0.03;
    c.strokeStyle = '#6b4a32'; c.lineWidth = Math.max(2, t * 0.06); c.beginPath(); c.moveTo(x + t * 0.2, y + t * 0.3); c.lineTo(x + t * 0.2, y - t * 0.36); c.stroke();
    c.fillStyle = '#e0354f'; c.beginPath(); c.moveTo(x + t * 0.2, y - t * 0.37); c.lineTo(x - t * 0.18, y - t * 0.24 + b); c.lineTo(x + t * 0.2, y - t * 0.08); c.fill();
    /* une boule de poils : ni yeux, ni bouche, ni membres ; elle respire, penche et se blottit contre la hampe */
    const cx = x - t * 0.04, cy = y + t * 0.17 + b, r = t * 0.2, l = 1 + 0.07 * Math.sin(LU.systeme.t * 2 + k * 1.7), N = 22;
    for (const [e, teinte] of [[1.34, col], [1.0, '#ffffff66']]) {
      c.fillStyle = teinte; c.beginPath();
      for (let i = 0; i <= N * 2; i++) { const a = i * Math.PI / N + 0.05 * Math.sin(LU.systeme.t * 2.3 + i), f = (i % 2 ? e : e * 0.8) * r * (e > 1.1 ? 1 : 0.62); c.lineTo(cx + Math.cos(a) * f * l - (e > 1.1 ? 0 : r * 0.22), cy + Math.sin(a) * f / l - (e > 1.1 ? 0 : r * 0.26)); }
      c.fill();
    }
  }

  let p = null, chute = null, mode = false, loupe = false, vue = { x: 0, y: 0 }, chrono = 0, message = '';
  const sortes = (i) => IDS[(i * 7 + p.graine) % IDS.length];
  const garder = () => LU.traces.ecrire('mines', p);
  function neuve(taille) {
    p = D.nouvelle(taille || (p && p.taille) || 'petite'); p.graine = LU.hasard() % 997;
    chute = null; loupe = false; vue = { x: 0, y: 0 }; message = '';
    garder();
  }
  function cadre() {
    const base = Math.min(46, Math.floor(624 / p.l), Math.floor(388 / p.h));
    const t = loupe ? 50 : base;
    const l = p.l * t, h = p.h * t;
    const x = l <= 636 ? (640 - l) / 2 : LU.borne(vue.x, 636 - l, 4);
    const y = h <= 390 ? 38 + (392 - h) / 2 : LU.borne(vue.y, 430 - h, 38);
    return { t, x, y };
  }
  function toucher(i, drapeau) {
    if (chute || p.etat === 'gagne') return;
    if (drapeau && !p.vu[i]) { if (D.marquer(p, i)) { LU.son.jouer(p.drapeau[i] ? 'pose' : 'clic'); garder(); } return; }
    const avant = p.etat, r = D.toucher(p, i);
    if (r === 'perdu' && avant !== 'perdu') defaite();
    else if (r === 'gagne' && avant !== 'gagne') {
      LU.son.jouer('gagne');
      const s = Math.round(p.temps);
      message = LU.traces.record('mines-' + p.taille, s, 'moins') ? 'Record : ' + s + ' secondes !' : 'Gagné en ' + s + ' secondes.';
    } else LU.son.jouer('clic');
    garder();
  }
  function defaite() {
    const x0 = p.explose % p.l, y0 = (p.explose / p.l) | 0;
    const L = p.mines.map((m, i) => (m ? i : -1)).filter((i) => i >= 0).map((i) => ({ i, d: Math.hypot(i % p.l - x0, ((i / p.l) | 0) - y0) })).sort((a, b) => a.d - b.d);
    L.forEach((m, k) => { m.quand = k === 0 ? 0.05 : 0.45 + k * Math.min(0.11, 2.4 / L.length) + Math.random() * 0.05; });
    const r = LU.alea(p.explose + 5), c = cadre(), cx = c.x + (x0 + 0.5) * c.t, cy = c.y + (y0 + 0.5) * c.t;
    const fentes = [];
    for (let i = 0; i < 9; i++) {
      let a = i * 0.7 + r() * 0.4, x = cx, y = cy; const pts = [[x, y]];
      for (let k = 0; k < 9; k++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * (22 + r() * 36); y += Math.sin(a) * (22 + r() * 36); pts.push([x, y]); }
      fentes.push(pts);
    }
    chute = { t: 0, L, fentes, part: [], secousse: 0, qui: nomDe(sortes(p.explose)) };
  }
  function avancer(dt) {
    const C = chute, c = cadre();
    C.t += dt; C.secousse = Math.max(0, C.secousse - dt * 22);
    for (const m of C.L) {
      if (m.fait || C.t < m.quand) continue;
      m.fait = true;
      const id = sortes(m.i), x = c.x + (m.i % p.l + 0.5) * c.t, y = c.y + (((m.i / p.l) | 0) + 0.5) * c.t;
      C.secousse = Math.min(13, C.secousse + 5);
      LU.son.jouer('boum'); if (id === 'retard') LU.son.jouer('dialogue'); if (id === 'eau' || id === 'mousse') LU.son.jouer('bulle');
      C.part.push({ x, y, onde: true, age: 0, vie: 0.5, col: BOULES[id][3] });
      for (let k = 0; k < 16 && C.part.length < 700; k++) {
        const a = Math.random() * 6.283, v = 40 + Math.random() * 210;
        C.part.push({ x, y, id, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, age: 0, vie: 0.6 + Math.random() * 1.2, t: 2 + Math.random() * 5, col: Math.random() < 0.3 ? '#fff4c4' : BOULES[id][3], a });
      }
    }
    for (const q of C.part) {
      q.age += dt;
      if (q.onde) continue;
      const vole = q.id === 'plume' || q.id === 'mousse' || q.id === 'neige';
      q.vy += (vole ? 40 : 320) * dt; if (vole) { q.vx *= 1 - 2 * dt; q.vy *= 1 - 2 * dt; }
      q.x += q.vx * dt; q.y += q.vy * dt;
    }
    C.part = C.part.filter((q) => q.age < q.vie);
  }
  function eclats(c) {
    for (const q of chute.part) {
      const u = q.age / q.vie;
      c.globalAlpha = 1 - u * u;
      if (q.onde) { c.strokeStyle = q.col; c.lineWidth = 8 * (1 - u); c.beginPath(); c.arc(q.x, q.y, 8 + u * 70, 0, 7); c.stroke(); continue; }
      if (q.id === 'foudre') { c.strokeStyle = q.col; c.lineWidth = 2; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + 7, q.y + 3); c.lineTo(q.x + 3, q.y + 9); c.lineTo(q.x + 11, q.y + 13); c.stroke(); }
      else if (q.id === 'mousse' || q.id === 'eau') { c.strokeStyle = q.col; c.lineWidth = 1.5; c.beginPath(); c.arc(q.x, q.y, q.t * 1.3, 0, 7); c.stroke(); }
      else if (q.id === 'plume') { c.fillStyle = q.col; c.beginPath(); c.ellipse(q.x, q.y, q.t * 2.2, q.t * 0.6, q.a + Math.sin(q.age * 6), 0, 7); c.fill(); }
      else rond(c, q.x, q.y, q.t * (1 - u * 0.6), q.col);
    }
    c.globalAlpha = 1;
  }
  function fentes(c) {
    const t = chute.t;
    const part = t < 0.35 ? t / 0.35 : t < 1.7 ? 1 : Math.max(0, 1 - (t - 1.7) / 1.1);
    if (part <= 0) return;
    for (const pts of chute.fentes) {
      const n = part * (pts.length - 1);
      const trace = (dx, col, l) => {
        c.strokeStyle = col; c.lineWidth = l; c.beginPath(); c.moveTo(pts[0][0] + dx, pts[0][1]);
        for (let i = 1; i <= Math.ceil(n); i++) { const u = Math.min(1, n - i + 1), a = pts[i - 1], b = pts[i]; c.lineTo(a[0] + (b[0] - a[0]) * u + dx, a[1] + (b[1] - a[1]) * u); }
        c.stroke();
      };
      trace(2, 'rgba(10,5,20,.85)', 3); trace(0, 'rgba(235,245,255,.9)', 1.4);
      if (t > 1.7) { const i = Math.min(pts.length - 1, Math.floor(n)); rond(c, pts[i][0], pts[i][1], 3, '#ffe27a'); }   // la petite aiguille qui recoud
    }
  }

  LU.apps.mines = {
    titre: 'Démineur',
    ouvrir() {
      const q = LU.traces.lire('mines', null);
      if (q && q.vu && q.etat !== 'perdu' && q.etat !== 'gagne') { p = q; chute = null; message = ''; loupe = false; } else neuve(q && q.taille);
    },
    fermer() { if (p) garder(); },
    entete(c) {
      const reste = p.m - p.drapeau.reduce((a, b) => a + b, 0);
      ui.texte(c, '● ' + reste + '   ⏱ ' + Math.floor(p.temps), 560, 18, 15, '#ffeec2', { a: 'right', gras: true });
    },
    pas(dt) {
      if (chute) { if (chute.t < 7) avancer(dt); }
      else if (p.etat === 'jeu') { p.temps += dt; chrono += dt; if (chrono > 5) { chrono = 0; garder(); } }
    },
    dessiner(c) {
      c.fillStyle = '#1c2147'; c.fillRect(0, 0, 640, 480);
      const Q = cadre(), t = Q.t;
      c.save();
      if (chute && chute.secousse > 0) c.translate((Math.random() - 0.5) * chute.secousse * 1.6, (Math.random() - 0.5) * chute.secousse * 1.6);
      const saute = new Set(chute ? chute.L.filter((m) => m.fait).map((m) => m.i) : []);
      const NC = ['', '#1f5fc4', '#1f7a3c', '#c0263c', '#5a2b8c', '#8c4a12', '#0f6f75', '#222', '#666'];
      for (let i = 0; i < p.l * p.h; i++) {
        const x = Q.x + (i % p.l) * t, y = Q.y + ((i / p.l) | 0) * t;
        if (x > 640 || y > 434 || x + t < 0 || y + t < 34) continue;
        const ouvert = p.vu[i] || saute.has(i);
        if (ouvert) {
          c.fillStyle = saute.has(i) ? '#5a2a3a' : '#e9ddc4'; c.fillRect(x, y, t, t);
          c.fillStyle = 'rgba(90,70,60,.25)'; c.fillRect(x, y, t, 1); c.fillRect(x, y, 1, t);
          if (p.vu[i]) { const n = D.nombre(p, i); if (n) ui.texte(c, String(n), x + t / 2, y + t / 2 + 1, t * 0.6, NC[n], { a: 'center', gras: true }); }
        } else {
          ui.relief(c, x + 0.5, y + 0.5, t - 1, t - 1, (i % p.l + ((i / p.l) | 0)) % 2 ? '#8a76b4' : '#806cab');
          if (chute && p.mines[i]) boule(c, x + t / 2, y + t / 2, t * 0.31, sortes(i));
          else if (p.drapeau[i]) { if (p.etat === 'gagne') boule(c, x + t / 2, y + t / 2 + 2, t * 0.22, sortes(i)); nouk(c, x + t / 2, y + t / 2, t, i); }
        }
        if (chute && saute.has(i)) rond(c, x + t / 2, y + t / 2, t * 0.28, 'rgba(20,8,18,.6)');
      }
      if (chute) { fentes(c); eclats(c); }
      c.restore();
      ui.zone(0, 34, 640, 400, {
        debut(x, y) {
          const q = cadre(), i = Math.floor((x - q.x) / q.t), j = Math.floor((y - q.y) / q.t), k = i >= 0 && j >= 0 && i < p.l && j < p.h ? j * p.l + i : -1;
          let bouge = false, long = false;
          const v0 = { x: q.x, y: q.y };
          const minuteur = setTimeout(() => { if (!bouge && k >= 0) { long = true; toucher(k, true); } }, 380);
          return {
            glisse(a, b) { bouge = true; clearTimeout(minuteur); if (loupe) { vue.x = v0.x + a - x; vue.y = v0.y + b - y; } },
            fin() { clearTimeout(minuteur); },
            tap() { clearTimeout(minuteur); if (!long && k >= 0) toucher(k, mode); },
          };
        },
      });
      ui.relief(c, 0, 434, 640, 46, '#c9b394');
      ui.bouton(c, 6, 437, 104, 41, NOMS[p.taille], () => neuve({ petite: 'moyenne', moyenne: 'grande', grande: 'petite' }[p.taille]));
      ui.bouton(c, 116, 437, 150, 41, 'Nouvelle', () => neuve());
      ui.bouton(c, 272, 437, 200, 41, mode ? 'Je pose un nouk' : 'Je découvre', () => { mode = !mode; }, { actif: mode });
      ui.bouton(c, 478, 437, 156, 41, loupe ? 'Tout voir' : 'Loupe', () => { loupe = !loupe; vue = { x: (640 - p.l * 50) / 2, y: 38 }; }, { gris: p.taille === 'petite', actif: loupe });
      if ((chute && chute.t > 3.2) || p.etat === 'gagne') {
        ui.relief(c, 150, 180, 340, 132, '#eadcc0');
        ui.texte(c, chute ? 'Oh. Pardon.' : 'Bravo !', 320, 208, 22, '#4b2350', { a: 'center', gras: true });
        ui.texte(c, chute ? chute.qui + ' s’excuse platement.' : message, 320, 236, 14, '#2a2030', { a: 'center', max: 320 });
        ui.bouton(c, 230, 256, 180, 46, 'Rejouer', () => neuve());
      }
    },
    essai: {
      etat: () => p,
      jouer(i, d) { toucher(i, d); },
      perdre() { if (!p.mines) toucher((p.l * (p.h >> 1)) + (p.l >> 1)); const i = p.mines.findIndex((m, k) => m && !p.drapeau[k]); if (p.etat === 'jeu') toucher(i); },
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
