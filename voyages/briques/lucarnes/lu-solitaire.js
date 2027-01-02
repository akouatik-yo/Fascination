/* Lucarnes · Solitaire (la vue) : toucher ou tirer, double toucher pour ranger ; à la fin, les cartes sortent. */
(function (g) {
  'use strict';
  const LU = g.LU, ui = LU.ui, S = LU.sol, C = LU.cartes;
  const L = 80, H = 112, X = (i) => 10 + i * 90, Y0 = 40, YT = 160, BAS = 430;
  let s = null, choix = null, tire = null, dernier = { cle: '', t: 0 }, indice = null, vols = [], auto = 0, fin = null, gagne = false, trace = null;

  const garder = () => { if (s) LU.traces.ecrire('solitaire', Object.assign({}, s, { hist: s.hist.slice(-40) })); };
  function neuve(tirage) {
    s = S.donner(LU.hasard(), tirage || (s && s.tirage) || LU.traces.lire('tirage', 1));
    choix = tire = indice = fin = null; vols = []; gagne = false;
    s.t.forEach((col, i) => col.c.forEach((c, k) => vols.push({ c, de: [10, Y0], t: -(i + k) * 0.03, cache: 't' + i + ':' + k })));
    LU.son.jouer('carte'); garder();
  }
  /* où est la carte d'indice k de la pile id */
  function place(id, k) {
    if (id === 'p') return [X(0), Y0];
    if (id === 'd') { const n = s.defausse.length, m = Math.min(s.tirage, n); return [X(1) + Math.max(0, k - (n - m)) * 20, Y0]; }
    if (id[0] === 'f') return [X(3 + +id[1]), Y0];
    const col = s.t[+id[1]], caches = col.c.length - col.v;
    let a = 12, b = 23;
    const total = caches * a + Math.max(0, col.v - 1) * b + H;
    if (total > BAS - YT) { const f = (BAS - YT - H) / (total - H); a *= f; b *= f; }
    return [X(+id[1]), YT + (k < caches ? k * a : caches * a + (k - caches) * b)];
  }
  function jouer(coup) {
    const de = coup.de, n = coup.n || 1;
    let depart = null, cartes = null;
    if (!coup.pioche) { const p = S.pile(s, de); cartes = p.slice(p.length - n); depart = cartes.map((_, i) => (tire ? [tire.x - tire.dx, tire.y - tire.dy + i * 23] : place(de, p.length - n + i))); }
    if (!S.jouer(s, coup)) { LU.son.jouer('non'); return false; }
    indice = choix = null;
    if (cartes) {
      cartes.forEach((c, i) => vols.push({ c, de: depart[i], t: 0 }));
      LU.son.jouer(coup.vers[0] === 'f' ? 'range' : 'pose');
    } else LU.son.jouer('carte');
    garder();
    if (S.gagne(s)) victoire();
    return true;
  }
  function victoire() {
    gagne = true; auto = 0;
    LU.traces.ecrire('records', Object.assign(LU.traces.lire('records', {}), {}));
    LU.traces.record('solitaire-gagnes', (LU.traces.lire('records', {})['solitaire-gagnes'] || 0) + 1, 'plus');
    LU.traces.record('solitaire-score', s.score, 'plus');
    LU.traces.effacer('solitaire');
    LU.son.jouer('gagne');
    setTimeout(() => spectacle(), 900);
  }

  /* douze auréoles préparées d'avance : un flou par carte et par image coûterait trop cher */
  const halos = [];
  function aureole(k) {
    if (halos[k]) return halos[k];
    const t = (halos[k] = document.createElement('canvas')); t.width = L + 40; t.height = H + 40;
    const c = t.getContext('2d'), col = 'hsl(' + k * 30 + ',95%,62%)';
    c.shadowColor = col; c.shadowBlur = 14; c.fillStyle = col; c.beginPath(); c.roundRect(20, 20, L, H, 7); c.fill();
    return t;
  }
  const toutRanger = () => { s.f = [0, 1, 2, 3].map((e) => [...Array(13)].map((_, r) => e * 13 + r)); s.pioche = []; s.defausse = []; s.t.forEach((t) => { t.c = []; t.v = 0; }); s.hist = []; gagne = true; LU.traces.effacer('solitaire'); };

  /* ════ le spectacle, premier temps : les cascades dans l'écran ════ */
  function spectacle() {
    if (LU.systeme.appId !== 'solitaire' || fin) return;
    trace = trace || document.createElement('canvas'); trace.width = 640 * LU.k; trace.height = 480 * LU.k;
    trace.getContext('2d').setTransform(LU.k, 0, 0, LU.k, 0, 0);
    const ordre = [];
    for (let r = 13; r >= 1; r--) for (let e = 0; e < 4; e++) ordre.push(e * 13 + r - 1);
    fin = { t: 0, n: 0, prochain: 0.3, ordre, vols: [], eclats: [], dehors: false, fini: false };
    gagne = true; choix = tire = indice = null; vols = [];
    LU.final.commencer();
  }
  function avancerFin(dt) {
    const F = fin, tc = trace.getContext('2d');
    F.t += dt;
    while (F.n < 52 && F.t >= F.prochain) {
      const c = F.ordre[F.n], e = C.enseigne(c), r = Math.random;
      F.vols.push({ c, x: X(3 + e), y: Y0, vx: (r() < 0.55 ? -1 : 1) * (90 + r() * 200), vy: -r() * 260, age: 0, vie: F.n < 3 ? 2.6 : F.n < 10 ? 1.7 : 0.75 + r() * 0.6, dx: -99, dy: -99 });
      F.n++;
      F.prochain += F.n < 3 ? 0.65 : F.n < 10 ? 0.34 : 0.15;
      LU.son.jouer('carte');
    }
    for (let i = F.vols.length - 1; i >= 0; i--) {
      const v = F.vols[i];
      for (let k = 0; k < 2; k++) {
        const d = dt / 2;
        v.age += d; v.vy += 900 * d; v.x += v.vx * d; v.y += v.vy * d;
        if (v.y > BAS - H) { v.y = BAS - H; v.vy = -Math.abs(v.vy) * 0.82; if (Math.abs(v.vy) > 90) LU.son.jouer('rebond'); }
        if (v.x < 0 || v.x > 640 - L) { v.vx = -v.vx; v.x = LU.borne(v.x, 0, 640 - L); }
        if (Math.hypot(v.x - v.dx, v.y - v.dy) > 13) {             // la traîne : chaque pose reste, auréolée
          v.dx = v.x; v.dy = v.y;
          tc.drawImage(aureole((((F.t * 70 + v.c * 7) % 360) / 30) | 0), v.x - 20, v.y - 20);
          C.poser(tc, v.c, v.x, v.y);
        }
      }
      if (v.age > v.vie) {                                          // elle traverse le verre
        LU.final.sortir(v.c, v.x + L / 2, v.y + H / 2, v.vx, v.vy);
        F.eclats.push({ x: v.x + L / 2, y: v.y + H / 2, t: 0 });
        LU.ondes.push({ x: v.x + L / 2, y: v.y + H / 2, age: 0 });
        F.vols.splice(i, 1); F.dehors = true;
        LU.son.jouer('or');
      }
    }
    F.eclats = F.eclats.filter((e) => (e.t += dt) < 0.6);
    if (F.n >= 52 && !F.vols.length) { F.fini = true; }
  }

  const app = (LU.apps.solitaire = {
    titre: 'Solitaire',
    ouvrir() {
      const g2 = LU.traces.lire('solitaire', null);
      if (g2 && g2.t) { s = g2; s.hist = s.hist || []; choix = tire = indice = fin = null; vols = []; gagne = false; } else neuve();
    },
    fermer() { if (fin) { LU.final.arreter(); fin = null; } if (gagne) s = null; else garder(); },
    entete(c) {
      ui.texte(c, 'score ' + s.score, 560, 18, 14, '#ffeec2', { a: 'right' });
      // le bouton caché : la petite rosace du titre rejoue le final
      c.save(); c.translate(172, 17); for (let i = 0; i < 6; i++) { c.fillStyle = ['#c0364f', '#e09b3a', '#3f8f6a', '#2f7fa8', '#7b4aa0', '#d6603a'][i]; c.beginPath(); c.arc(Math.cos(i * 1.047) * 6, Math.sin(i * 1.047) * 6, 3, 0, 7); c.fill(); } c.restore();
      ui.zone(150, 0, 46, 36, { tap: () => { if (!fin) { toutRanger(); spectacle(); } } });
    },
    rejouer() { if (s) { fin = null; toutRanger(); spectacle(); } },
    pas(dt) {
      for (const v of vols) v.t += dt / 0.16;
      vols = vols.filter((v) => v.t < 1);
      if (fin && !fin.fini) avancerFin(dt);
      else if (fin) fin.eclats = fin.eclats.filter((e) => (e.t += dt) < 0.6);
      if (fin) return;
      if (!gagne && !vols.length && S.toutVisible(s)) {            // plus rien de caché : on range tout seul
        auto -= dt;
        if (auto <= 0) { auto = 0.09; const c = S.coups(s).find((x) => !x.pioche && x.vers[0] === 'f'); if (c) jouer(c); }
      }
    },
    dessiner(c) {
      const d = c.createRadialGradient(320, 200, 40, 320, 240, 420); d.addColorStop(0, '#2b6a5c'); d.addColorStop(1, '#0f2f33'); c.fillStyle = d; c.fillRect(0, 0, 640, 480);
      c.strokeStyle = 'rgba(255,230,170,.28)'; c.lineWidth = 2;
      const vide = (x, y, signe) => { c.beginPath(); c.roundRect(x + 1, y + 1, L - 2, H - 2, 7); c.stroke(); if (signe) ui.texte(c, signe, x + L / 2, y + H / 2, 34, 'rgba(255,230,170,.32)', { a: 'center' }); };
      const volant = new Set(vols.map((v) => v.c));
      const enMain = new Set(tire && tire.parti ? S.pile(s, tire.de).slice(-tire.n) : []);
      const carte = (id, k, n, face) => {
        const [x, y] = place(id, k);
        if (volant.has(n) || enMain.has(n)) return;
        C.poser(c, face ? n : null, x, y);
        if (choix && choix.de === id && S.pile(s, id).length - k <= choix.n) { c.strokeStyle = '#ffd34d'; c.lineWidth = 3; c.strokeRect(x + 1, y + 1, L - 2, H - 2); }
      };
      vide(X(0), Y0, '↻');
      s.pioche.slice(-3).forEach((n, i) => C.poser(c, null, X(0) + i * 1.5, Y0 - i * 1.5));
      vide(X(1), Y0);
      s.defausse.forEach((n, k) => { if (k >= s.defausse.length - 4) carte('d', k, n, true); });
      for (let e = 0; e < 4; e++) {
        const p = s.f[e], x = X(3 + e);
        vide(x, Y0, C.signe[e]);
        const n = fin ? 13 - Math.ceil(Math.max(0, fin.n - e) / 4) : p.length;
        if (n > 1) carte('f' + e, n - 2, p[n - 2], true);
        if (n > 0) carte('f' + e, n - 1, p[n - 1], true);
      }
      s.t.forEach((col, i) => { vide(X(i), YT, col.c.length ? '' : 'R'); col.c.forEach((n, k) => carte('t' + i, k, n, k >= col.c.length - col.v)); });
      for (const v of vols) {
        let cible = null, face = true;
        s.t.forEach((col, i) => { const k = col.c.indexOf(v.c); if (k >= 0) { cible = place('t' + i, k); face = k >= col.c.length - col.v; } });
        if (!cible) { const e = s.f.findIndex((p) => p.includes(v.c)); cible = e >= 0 ? place('f' + e, 0) : place('d', s.defausse.indexOf(v.c)); }
        const t = LU.borne(v.t, 0, 1), q = t * (2 - t);
        C.poser(c, face ? v.c : null, v.de[0] + (cible[0] - v.de[0]) * q, v.de[1] + (cible[1] - v.de[1]) * q);
      }
      if (indice && !vols.length) {
        const a = 0.5 + 0.5 * Math.sin(LU.systeme.t * 7);
        c.strokeStyle = 'rgba(255,240,120,' + (0.4 + a * 0.6) + ')'; c.lineWidth = 4;
        const cadre = (id, n) => { const p = id === 'p' ? s.pioche : S.pile(s, id), [x, y] = place(id, Math.max(0, p.length - n)); const [, y2] = place(id, Math.max(0, p.length - 1)); c.strokeRect(x, y, L, y2 - y + H); };
        if (indice.pioche) cadre('p', 1); else { cadre(indice.de, indice.n); cadre(indice.vers, 1); }
      }
      if (tire && tire.parti) S.pile(s, tire.de).slice(-tire.n).forEach((n, i) => { c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 12; C.poser(c, n, tire.x - tire.dx, tire.y - tire.dy + i * 23); c.shadowBlur = 0; });

      /* les zones : la pioche, puis chaque pile */
      if (!fin && !gagne) {
        ui.zone(X(0) - 4, Y0 - 6, L + 8, H + 12, { tap: () => jouer({ pioche: true }) });
        const saisir = (id, n, x, y, l, h) => ui.zone(x, y, l, h, {
          tap: () => toucher(id, n),
          debut: (px, py) => {
            if (!S.pile(s, id).length || !S.prenable(s, id, n)) return null;
            const [cx, cy] = place(id, S.pile(s, id).length - n);
            tire = { de: id, n, x: px, y: py, dx: px - cx, dy: py - cy, parti: false };
            return {
              glisse: (a, b) => { tire.parti = true; tire.x = a; tire.y = b; choix = null; },
              fin: () => { lacher(); tire = null; },
              tap: () => { tire = null; toucher(id, n); },
            };
          },
        });
        if (s.defausse.length) { const [x, y] = place('d', s.defausse.length - 1); saisir('d', 1, x, y, L, H); }
        else saisir('d', 1, X(1), Y0, L, H);
        for (let e = 0; e < 4; e++) saisir('f' + e, 1, X(3 + e), Y0, L, H);
        s.t.forEach((col, i) => {
          const id = 't' + i;
          saisir(id, 0, X(i) - 4, YT - 6, L + 8, BAS - YT + 6);
          col.c.forEach((_, k) => { if (k >= col.c.length - col.v) { const [x, y] = place(id, k); const h = k === col.c.length - 1 ? H : place(id, k + 1)[1] - y; saisir(id, col.c.length - k, x - 4, y, L + 8, h); } });
        });
      }

      if (fin) {
        c.drawImage(trace, 0, 0, 640, 480);
        const noir = LU.final.formation;                           // quand les figures se forment, l'écran se fait discret
        if (noir) { c.fillStyle = 'rgba(6,8,22,' + 0.78 * noir + ')'; c.fillRect(0, 34, 640, 446); }
        for (const v of fin.vols) C.poser(c, v.c, v.x, v.y);
        for (const e of fin.eclats) { c.strokeStyle = 'rgba(255,245,200,' + (1 - e.t / 0.6) + ')'; c.lineWidth = 6 * (1 - e.t / 0.6); c.beginPath(); c.ellipse(e.x, e.y, 30 + e.t * 190, 40 + e.t * 190, 0, 0, 7); c.stroke(); }
        if (fin.fini && !LU.final.actif) {
          ui.zone(0, 0, 640, 480, { tap() {} });
          ui.relief(c, 150, 150, 340, 190, '#eadcc0');
          ui.texte(c, 'Toutes sorties !', 320, 185, 24, '#4b2350', { a: 'center', gras: true });
          ui.texte(c, 'Elles rentreront pour le dîner.', 320, 216, 15, '#2a2030', { a: 'center' });
          ui.bouton(c, 170, 240, 145, 48, 'Revoir', () => app.rejouer(), {});
          ui.bouton(c, 325, 240, 145, 48, 'Rejouer', () => neuve());
          ui.texte(c, 'Score : ' + s.score, 320, 315, 15, '#2a2030', { a: 'center' });
        }
        return;
      }
      ui.relief(c, 0, 434, 640, 46, '#c9b394');
      ui.bouton(c, 6, 437, 150, 41, 'Nouvelle', () => neuve());
      ui.bouton(c, 166, 437, 150, 41, 'Annuler', () => { if (S.annuler(s)) { vols = []; choix = indice = null; garder(); } }, { gris: !s.hist.length });
      ui.bouton(c, 326, 437, 150, 41, 'Indice', () => {
        const l = S.coups(s); indice = l[0] || null; choix = null;
        if (!indice) LU.systeme.dire('Indice', 'Je regrette sincèrement : je ne vois plus rien. Les cartes non plus.', [['Continuer', null], ['Nouvelle partie', () => neuve()]]);
      });
      ui.bouton(c, 486, 437, 148, 41, s.tirage === 1 ? '1 carte' : '3 cartes', () => { const t = s.tirage === 1 ? 3 : 1; LU.traces.ecrire('tirage', t); LU.systeme.dire('Tirage', 'Passer à ' + t + ' carte' + (t > 1 ? 's' : '') + ' commence une nouvelle partie.', [['Garder celle-ci', null], ['Nouvelle partie', () => neuve(t)]]); });
    },
    /* pour les essais */
    essai: { etat: () => s, place: (id, k) => place(id, k), final: () => { toutRanger(); spectacle(); } },
  });

  function toucher(id, n) {
    const t = LU.systeme.t, cle = id + ':' + n, double = dernier.cle === cle && t - dernier.t < 0.45;
    dernier = { cle, t };
    if (choix && choix.de !== id && id !== 'd') {
      if (S.peut(s, S.pile(s, choix.de)[S.pile(s, choix.de).length - choix.n], id, choix.n)) { jouer({ de: choix.de, n: choix.n, vers: id }); return; }
    }
    if (!n || !S.pile(s, id).length || !S.prenable(s, id, n)) { choix = null; return; }
    if (double) { const m = S.meilleur(s, id, n); if (m) jouer(m); else LU.son.jouer('non'); choix = null; return; }
    choix = choix && choix.de === id && choix.n === n ? null : { de: id, n };
    LU.son.jouer('clic');
  }
  function lacher() {
    if (!tire || !tire.parti) return;
    const cx = tire.x - tire.dx + L / 2, cy = tire.y - tire.dy + H / 3;
    const carte = S.pile(s, tire.de)[S.pile(s, tire.de).length - tire.n];
    let mieux = null, d = 110;
    for (const id of ['f0', 'f1', 'f2', 'f3', 't0', 't1', 't2', 't3', 't4', 't5', 't6']) {
      if (id === tire.de || !S.peut(s, carte, id, tire.n)) continue;
      const [x, y] = place(id, Math.max(0, S.pile(s, id).length - 1));
      const dd = Math.hypot((cx - x - L / 2) * 1.4, cy - y - H / 2);
      if (dd < d) { d = dd; mieux = id; }
    }
    if (mieux) jouer({ de: tire.de, n: tire.n, vers: mieux });
    else vols.push(...S.pile(s, tire.de).slice(-tire.n).map((c, i) => ({ c, de: [tire.x - tire.dx, tire.y - tire.dy + i * 23], t: 0 })));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
