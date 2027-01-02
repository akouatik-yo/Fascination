/* Lucarnes · le système : démarrage, bureau, fenêtres, boîtes polies, corbeille qui soupire, horloge en retard, veille.
   Tout est dessiné sur la toile 640 × 480 ; les zones à toucher sont refaites à chaque dessin. */
(function (g) {
  'use strict';
  const LU = g.LU;
  const P = (LU.police = (t, gras) => (gras ? 'bold ' : '') + t + 'px "DejaVu Sans Mono", "Droid Sans Mono", ui-monospace, monospace');
  let zones = [];
  const ui = (LU.ui = {
    zone(x, y, l, h, o) { zones.push({ x, y, l, h, o }); },
    chercher(x, y) { for (let i = zones.length - 1; i >= 0; i--) { const z = zones[i]; if (x >= z.x && y >= z.y && x < z.x + z.l && y < z.y + z.h) return z.o; } return null; },
    vider() { zones = []; },
    relief(c, x, y, l, h, fond, creux) {
      c.fillStyle = fond; c.fillRect(x, y, l, h);
      c.fillStyle = creux ? '#5a4a44' : '#fff6e2'; c.fillRect(x, y, l, 2); c.fillRect(x, y, 2, h);
      c.fillStyle = creux ? '#fff6e2' : '#5a4a44'; c.fillRect(x, y + h - 2, l, 2); c.fillRect(x + l - 2, y, 2, h);
    },
    texte(c, s, x, y, taille, col, o) {
      o = o || {};
      c.font = P(taille, o.gras); c.fillStyle = col || '#2a2030'; c.textAlign = o.a || 'left'; c.textBaseline = 'middle';
      c.fillText(s, x, y, o.max);
    },
    lignes(c, s, x, y, large, taille, col, o) {
      c.font = P(taille);
      let l = '', n = 0;
      for (const m of s.split(' ')) {
        if (l && c.measureText(l + ' ' + m).width > large) { ui.texte(c, l, x, y + n * (taille + 5), taille, col, o); l = m; n++; }
        else l = l ? l + ' ' + m : m;
      }
      ui.texte(c, l, x, y + n * (taille + 5), taille, col, o);
      return n + 1;
    },
    bouton(c, x, y, l, h, libelle, agir, o) {
      o = o || {};
      ui.relief(c, x, y, l, h, o.actif ? '#f3d58e' : '#e4d5ba', o.actif);
      ui.texte(c, libelle, x + l / 2, y + h / 2 + 1, o.taille || 17, o.gris ? '#9a8c7c' : '#2a2030', { a: 'center', gras: true, max: l - 8 });
      if (!o.gris) ui.zone(x, y, l, h, { tap: () => { LU.son.jouer('clic'); agir(); } });
    },
  });

  /* ── dessins au pixel : icônes 24 × 24 agrandies ── */
  const cache = {};
  function icone(nom) {
    if (cache[nom]) return cache[nom];
    const t = document.createElement('canvas'); t.width = t.height = 24;
    const c = t.getContext('2d');
    const r = (x, y, l, h, f) => { c.fillStyle = f; c.fillRect(x, y, l, h); };
    if (nom === 'lucarne') { for (let i = 0; i < 9; i++) r(11 - i, 2 + i, 2 + i * 2, 1, '#c0364f'); r(4, 11, 16, 11, '#3b2a4c'); r(7, 12, 10, 9, '#ffd873'); r(11, 12, 2, 9, '#3b2a4c'); r(7, 16, 10, 1, '#3b2a4c'); r(3, 22, 18, 1, '#8a6a52'); }
    else if (nom === 'solitaire') { r(3, 4, 11, 16, '#5a4a44'); r(4, 5, 9, 14, '#31386f'); r(6, 9, 5, 5, '#e0b45a'); r(9, 2, 12, 17, '#5a4a44'); r(10, 3, 10, 15, '#fffaee'); r(12, 5, 2, 2, '#b8233f'); r(13, 9, 2, 1, '#b8233f'); r(16, 9, 2, 1, '#b8233f'); r(13, 10, 5, 2, '#b8233f'); r(14, 12, 3, 1, '#b8233f'); r(15, 13, 1, 1, '#b8233f'); }
    else if (nom === 'coeurs') { r(4, 2, 16, 20, '#5a4a44'); r(5, 3, 14, 18, '#fffaee'); const s = '#1d2147'; r(11, 6, 2, 1, s); r(10, 7, 4, 1, s); r(9, 8, 6, 1, s); r(8, 9, 8, 1, s); r(7, 10, 10, 3, s); r(8, 13, 3, 1, s); r(13, 13, 3, 1, s); r(11, 13, 2, 4, s); r(9, 17, 6, 1, s); r(9, 4, 1, 2, '#e0b45a'); r(11, 3, 2, 3, '#e0b45a'); r(14, 4, 1, 2, '#e0b45a'); }
    else if (nom === 'mines') { r(9, 7, 6, 1, '#2a2430'); r(7, 8, 10, 2, '#2a2430'); r(6, 10, 12, 8, '#2a2430'); r(7, 18, 10, 2, '#2a2430'); r(9, 20, 6, 1, '#2a2430'); r(8, 10, 3, 3, '#8d86a8'); r(11, 4, 2, 3, '#8a6a52'); r(13, 2, 3, 2, '#8a6a52'); r(16, 1, 2, 2, '#ff9b2e'); r(17, 0, 1, 1, '#ffe27a'); r(9, 13, 2, 2, '#fff'); r(14, 13, 2, 2, '#fff'); }
    else if (nom === 'vie') { r(1, 1, 22, 22, '#0d1a2e'); for (const [x, y] of [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]) { r(3 + x * 6, 3 + y * 6, 5, 5, '#8fffd0'); r(4 + x * 6, 4 + y * 6, 2, 2, '#fff'); } }
    else if (nom === 'corbeille') { r(6, 8, 12, 14, '#5a4a44'); r(7, 9, 10, 12, '#b9a58c'); r(9, 10, 1, 10, '#7a6a5c'); r(12, 10, 1, 10, '#7a6a5c'); r(15, 10, 1, 10, '#7a6a5c'); r(5, 6, 14, 2, '#8a7a6a'); r(10, 4, 4, 2, '#8a7a6a'); r(8, 2, 5, 3, '#fffaee'); }
    else if (nom === 'traces') { r(4, 3, 16, 18, '#7b2f45'); r(6, 4, 13, 16, '#fffaee'); for (let i = 0; i < 5; i++) r(8, 7 + i * 3, 9 - (i % 2) * 3, 1, '#7a6a5c'); r(15, 15, 5, 5, '#e0b45a'); r(16, 20, 1, 3, '#c0364f'); r(18, 20, 1, 3, '#c0364f'); }
    return (cache[nom] = t);
  }
  LU.icone = (c, nom, x, y, t) => { c.imageSmoothingEnabled = false; c.drawImage(icone(nom), x, y, t, t); c.imageSmoothingEnabled = true; };

  let fond = null;
  function papierPeint() {
    if (fond) return fond;
    fond = document.createElement('canvas'); fond.width = 320; fond.height = 240;
    const c = fond.getContext('2d'), r = LU.alea(7);
    const r2 = (x, y, l, h, f) => { c.fillStyle = f; c.fillRect(x | 0, y | 0, l, h); };
    ['#141a3d', '#1a2149', '#222a57', '#2c3265', '#3a3a70', '#4d4278'].forEach((f, i) => r2(0, i * 34, 320, 36, f));
    for (let i = 0; i < 130; i++) r2(r() * 320, r() * 150, r() > 0.93 ? 2 : 1, 1, r() > 0.8 ? '#ffe9a8' : '#cfd6ff');
    for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(${i % 2 ? '120,240,190' : '150,190,250'},${(.16 * (1 - i / 46)).toFixed(3)})`; c.fillRect(150 + i * 4, 30 + Math.round(9 * Math.sin(i * .22)), 4, 26 + Math.round(8 * Math.sin(i * .5))); } for (let i = 0; i < 22; i++) { c.fillStyle = `rgba(247,237,194,${(1 - i / 22).toFixed(2)})`; c.fillRect(246 + i * 2, 50 - i, i < 3 ? 3 : 2, i < 3 ? 3 : 1); }   // une aurore et une comète (jamais de lune : règle du récit)
    for (let y = 0; y < 72; y++) r2(70 - y * 1.6, 150 + y, 180 + y * 3.2, 1, y % 8 < 1 ? '#3a1f33' : '#57293f');
    r2(0, 222, 320, 18, '#1b1428');
    r2(210, 110, 26, 60, '#3b2a4c'); for (let i = 0; i < 20; i++) r2(223 - i * 0.8, 90 + i, 1 + i * 1.6, 1, '#57293f'); r2(218, 122, 9, 12, '#ffd873');
    for (const [x, y] of [[92, 172], [146, 160], [184, 188], [48, 202]]) {
      for (let i = 0; i < 12; i++) r2(x + 12 - i, y - 12 + i, 2 + i * 2, 1, '#7d3650');
      r2(x + 2, y, 22, 20, '#2a1d38'); r2(x + 5, y + 2, 16, 15, '#ffcf6a'); r2(x + 12, y + 2, 2, 15, '#2a1d38'); r2(x + 5, y + 9, 16, 1, '#2a1d38');
    }
    r2(152, 168, 4, 5, '#241a2e'); r2(150, 172, 7, 6, '#241a2e'); r2(151, 165, 2, 3, '#241a2e'); r2(155, 165, 2, 3, '#241a2e'); r2(157, 175, 5, 1, '#241a2e');
    return fond;
  }

  /* ── poissons de veille ── */
  const poissons = [];
  function unPoisson(x) {
    const r = Math.random, sens = r() < 0.5 ? -1 : 1;
    return { x: x != null ? x : sens > 0 ? -40 : 680, y: 40 + r() * 400, v: (28 + r() * 40) * sens, t: 14 + r() * 24, p: r() * 7, col: ['#ff9d5c', '#7fd4c1', '#e8637f', '#f5d25c', '#a894f0'][(r() * 5) | 0] };
  }
  LU.dessinerPoisson = function (c, x, y, t, sens, col, p) {
    c.save(); c.translate(x, y); c.scale(sens, 1);
    const q = Math.sin(p) * 0.35;
    c.fillStyle = col; c.beginPath(); c.moveTo(-t * 0.8, 0); c.lineTo(-t * 1.6, -t * 0.6 + q * t); c.lineTo(-t * 1.6, t * 0.6 + q * t); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(0, 0, t, t * 0.6, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(0, t * 0.22, t * 0.7, t * 0.25, 0, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(t * 0.5, -t * 0.12, t * 0.17, 0, 7); c.fill();
    c.fillStyle = '#1b1420'; c.beginPath(); c.arc(t * 0.55, -t * 0.12, t * 0.09, 0, 7); c.fill();
    c.restore();
  };

  const S = (LU.systeme = {
    etat: 'demarrage', t: 0, depuis: 0, repos: 0, app: null, appId: null, boite: null, menu: false, soupir: 0, sorti: null, prochaineSortie: 14,
    rallumer() { S.etat = 'demarrage'; S.depuis = 0; S.app = S.appId = null; S.boite = null; S.menu = false; LU.son.jouer('demarrage'); },
    lancer(id) {
      const a = LU.apps[id];
      if (!a) return;
      S.fermerApp();
      S.app = a; S.appId = id; S.etat = 'app'; S.menu = false;
      a.ouvrir();
    },
    fermerApp() { if (S.app && S.app.fermer) S.app.fermer(); S.app = null; S.appId = null; if (S.etat === 'app') S.etat = 'bureau'; S.boite = null; },
    dire(titre, texte, boutons) { S.boite = { titre, texte, boutons: boutons || [['Bien sûr', null]] }; LU.son.jouer('dialogue'); },
    veiller() { S.etat = 'veille'; S.menu = false; poissons.length = 0; for (let i = 0; i < 7; i++) poissons.push(unPoisson(Math.random() * 640)); },
    toucheUtile() { S.repos = 0; if (S.etat === 'veille') { S.etat = S.app ? 'app' : 'bureau'; S.sorti = null; return false; } if (S.etat === 'demarrage') { S.etat = 'bureau'; return false; } return true; },
    pas(dt) {
      S.t += dt; S.depuis += dt; S.repos += dt; S.soupir = Math.max(0, S.soupir - dt);
      if (S.etat === 'demarrage' && S.depuis > 3) S.etat = 'bureau';
      if (S.etat === 'bureau' && S.repos > 60) S.veiller();
      if (S.etat === 'veille') {
        for (let i = 0; i < poissons.length; i++) {
          const f = poissons[i];
          f.x += f.v * dt; f.p += dt * 7; f.y += Math.sin(f.p * 0.2) * dt * 6;
          if (f.x < -60 || f.x > 700) poissons[i] = unPoisson();
        }
        S.prochaineSortie -= dt;
        if (S.prochaineSortie <= 0 && LU.faireSortir) {            // l'un d'eux sort de l'écran
          const i = poissons.findIndex((f) => (f.v > 0 ? f.x > 470 : f.x < 170));
          if (i >= 0) { LU.faireSortir(poissons[i]); poissons.splice(i, 1); poissons.push(unPoisson()); S.prochaineSortie = 16 + Math.random() * 14; }
        }
      }
      if (S.app && S.etat === 'app' && S.app.pas) S.app.pas(dt);
    },
    dessiner(c) {
      ui.vider();
      if (S.etat === 'demarrage') return demarrage(c);
      if (S.etat === 'veille') return veille(c);
      if (S.app) { S.app.dessiner(c, S.t); barreTitre(c); }
      else bureau(c);
      if (S.boite) boite(c);
    },
  });

  function demarrage(c) {
    const d = S.depuis;
    c.fillStyle = '#0d0b1c'; c.fillRect(0, 0, 640, 480);
    const o = LU.borne(d / 0.8, 0, 1);
    c.globalAlpha = o; LU.icone(c, 'lucarne', 320 - 72, 82, 144); c.globalAlpha = 1;
    ui.texte(c, 'LUCARNES', 320, 262, 46, '#ffd873', { a: 'center', gras: true });
    ui.texte(c, 'édition des combles', 320, 298, 16, '#b9a9e0', { a: 'center' });
    ui.relief(c, 170, 336, 300, 22, '#231d3a', true);
    const x = 174 + LU.borne(d / 2.8, 0, 1) * 262;                // l'escargot du chargement
    c.fillStyle = '#6a5a9a'; c.fillRect(174, 349, x - 174, 5);
    c.fillStyle = '#b9d08a'; c.fillRect(x, 347, 26, 7); c.fillRect(x + 22, 338, 3, 10); c.fillStyle = '#c05a22'; c.beginPath(); c.arc(x + 10, 343, 9, 0, 7); c.fill();
    const msg = ['On réveille les pixels…', 'On compte les cartes (il en faut 52)…', 'On fait comme si tout était prêt…'];
    ui.texte(c, msg[Math.min(2, (d) | 0)], 320, 386, 16, '#cfc4ec', { a: 'center' });
    ui.texte(c, 'Toucher l’écran pour être pressé', 320, 452, 13, '#7d70a8', { a: 'center' });
    ui.zone(0, 0, 640, 480, { tap() {} });
  }
  function veille(c) {
    const d = c.createLinearGradient(0, 0, 0, 480); d.addColorStop(0, '#0b1a36'); d.addColorStop(1, '#050a1a'); c.fillStyle = d; c.fillRect(0, 0, 640, 480);
    for (let i = 0; i < 16; i++) { const y = 480 - ((S.t * (14 + (i % 5) * 5) + i * 97) % 500); c.strokeStyle = 'rgba(180,220,255,.3)'; c.beginPath(); c.arc((i * 131) % 630 + Math.sin(S.t + i) * 5, y, 2 + (i % 3), 0, 7); c.stroke(); }
    for (const f of poissons) LU.dessinerPoisson(c, f.x, f.y, f.t, Math.sign(f.v), f.col, f.p);
    ui.zone(0, 0, 640, 480, { tap() {} });
  }

  const ICONES = [['solitaire', 'Solitaire'], ['coeurs', 'Dame de pique'], ['mines', 'Démineur'], ['vie', 'Jeu de la vie']];
  function bureau(c) {
    c.imageSmoothingEnabled = false; c.drawImage(papierPeint(), 0, 0, 640, 480); c.imageSmoothingEnabled = true;
    const pose = (id, nom, x, y, agir) => {
      LU.icone(c, id, x + 24, y, 72);
      c.fillStyle = 'rgba(16,12,34,.78)'; c.font = P(14, true); const l = Math.min(c.measureText(nom).width + 12, 132); c.fillRect(x + 60 - l / 2, y + 74, l, 20);
      ui.texte(c, nom, x + 60, y + 85, 14, '#fff4d6', { a: 'center', gras: true, max: 128 });
      ui.zone(x + 6, y - 4, 108, 102, { tap: () => { LU.son.jouer('clic'); agir(); } });
    };
    ICONES.forEach(([id, nom], i) => pose(id, nom, 12 + (i % 2) * 124, 18 + ((i / 2) | 0) * 112, () => S.lancer(id)));
    pose('traces', 'Mes traces', 12, 242, traces);
    const b = S.soupir > 0 ? Math.sin(S.soupir * 14) * S.soupir * 3 : 0;
    pose('corbeille', 'Corbeille', 500 + b, 330, corbeille);
    if (S.soupir > 0) { ui.relief(c, 478, 298, 120, 28, '#fffaee'); ui.texte(c, '…pfffff.', 538, 313, 15, '#2a2030', { a: 'center' }); }
    ui.relief(c, 0, 436, 640, 44, '#c9b394');
    ui.relief(c, 4, 440, 132, 36, S.menu ? '#f3d58e' : '#e4d5ba', S.menu); LU.icone(c, 'lucarne', 10, 443, 30); ui.texte(c, 'Lanterne', 46, 459, 16, '#2a2030', { gras: true });
    ui.zone(0, 434, 150, 46, { tap: () => { LU.son.jouer('clic'); S.menu = !S.menu; } });
    const h = new Date(Date.now() - 7 * 60000);
    ui.relief(c, 492, 440, 144, 36, '#d8c6a6', true);
    ui.texte(c, h.getHours() + ':' + String(h.getMinutes()).padStart(2, '0') + ' environ', 564, 459, 15, '#2a2030', { a: 'center' });
    ui.zone(492, 434, 148, 46, { tap: () => S.dire('Horloge', 'Toutes mes excuses : j’ai environ sept minutes de retard. Je les rattraperai dès que possible, c’est-à-dire jamais.') });
    if (S.menu) {
      const L = ICONES.map(([id, nom]) => [nom, () => S.lancer(id)]).concat([['Mettre en veille', () => S.veiller()], ['Redémarrer', () => S.rallumer()]]);
      ui.zone(0, 0, 640, 434, { tap: () => { S.menu = false; } });
      ui.relief(c, 4, 434 - L.length * 46 - 8, 250, L.length * 46 + 8, '#e4d5ba');
      L.forEach(([nom, agir], i) => { const y = 430 - (L.length - i) * 46; ui.texte(c, nom, 22, y + 23, 17, '#2a2030', { gras: true }); ui.zone(4, y, 250, 46, { tap: () => { LU.son.jouer('clic'); S.menu = false; agir(); } }); });
    }
  }
  function corbeille() {
    S.n = (S.n || 0) + 1;
    if (S.n % 2) { S.soupir = 1.8; LU.son.jouer('soupir'); }
    else S.dire('Corbeille', 'La corbeille préférerait ne pas être vidée. Elle s’est attachée à ses papiers.', [['La laisser tranquille', null], ['Vider quand même', () => S.dire('Avec toutes nos excuses', 'Les papiers ont été vidés, puis sont revenus. Ils habitent ici.')]]);
  }
  function traces() {
    const r = LU.traces.lire('records', {}), n = (k) => (r[k] == null ? '—' : r[k]);
    S.dire('Mes traces', ['Solitaires finis : ' + n('solitaire-gagnes'), 'Meilleur score : ' + n('solitaire-score'), 'Démineur, en secondes :', '  petit ' + n('mines-petite') + ', moyen ' + n('mines-moyenne') + ', grand ' + n('mines-grande'), 'Dames de pique gagnées : ' + n('coeurs-gagnes')].join('\n'));
  }
  function barreTitre(c) {
    const d = c.createLinearGradient(0, 0, 640, 0); d.addColorStop(0, '#4b2350'); d.addColorStop(1, '#1f4a55'); c.fillStyle = d; c.fillRect(0, 0, 640, 34);
    c.fillStyle = '#e0b45a'; c.fillRect(0, 32, 640, 2);
    LU.icone(c, S.appId, 6, 3, 28);
    ui.texte(c, S.app.titre, 42, 18, 17, '#ffeec2', { gras: true });
    if (S.app.entete) S.app.entete(c);
    ui.relief(c, 598, 3, 38, 28, '#c0364f'); ui.texte(c, '✕', 617, 18, 18, '#fff', { a: 'center', gras: true });
    ui.zone(584, 0, 56, 42, { tap: () => { LU.son.jouer('clic'); S.fermerApp(); } });
  }
  function boite(c) {
    const b = S.boite;
    ui.zone(0, 0, 640, 480, { tap() {} });
    c.fillStyle = 'rgba(10,6,20,.45)'; c.fillRect(0, 0, 640, 480);
    c.font = P(17);
    const x = 90, l = 460;
    const parts = b.texte.split('\n');
    let n = 0;
    for (const part of parts) { let s = ''; n++; for (const m of part.split(' ')) { if (s && c.measureText(s + ' ' + m).width > l - 40) { n++; s = m; } else s = s ? s + ' ' + m : m; } }
    const h = 34 + n * 22 + 92, y = 230 - h / 2;
    ui.relief(c, x, y, l, h, '#eadcc0');
    c.fillStyle = '#4b2350'; c.fillRect(x + 3, y + 3, l - 6, 28);
    ui.texte(c, b.titre, x + 14, y + 18, 16, '#ffeec2', { gras: true });
    let yl = y + 52;
    for (const part of parts) yl += 22 * ui.lignes(c, part, x + 20, yl, l - 40, 17, '#2a2030');
    const lb = (l - 20 - b.boutons.length * 10) / b.boutons.length;
    b.boutons.forEach(([nom, agir], i) => ui.bouton(c, x + 15 + i * (lb + 10), y + h - 58, lb, 46, nom, () => { S.boite = null; if (agir) agir(); }));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
