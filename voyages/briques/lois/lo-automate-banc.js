/* L'Aquarium des lois minuscules · ce que le jardin et le damier ont en commun : la toile, le moteur et sa matière,
   la vue (indépendante du calcul), les gestes, la pose de motifs avec aperçu, la photo, l'état, la perte de contexte.
   Contrat : CONTRAT.md §5. Un banc précis (lo-automate-jardin.js, lo-automate-damier.js) fournit un « profil ». */
(function (LO) {
  'use strict';
  const A = (LO.automate = LO.automate || {});

  const svg = (d) => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  A.icones = {
    main: svg('<path d="M8 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1.5V4.5a1.5 1.5 0 0 1 3 0V10m0-4a1.5 1.5 0 0 1 3 0v6c0 5-2.5 8-6.5 8-3 0-4.5-1.500-6.500-5L3 12.500c1-1.5 3-1 5 1.500"/>'),
    pinceau: svg('<path d="M4 20c4 0 5-2 5-4a2.500 2.500 0 0 0-5 0c0 2 0 3 0 4zm5.500-6L19 4.500a1.500 1.500 0 0 1 2 2L11.500 16"/>'),
    soupe: svg('<circle cx="6" cy="7" r="1.6"/><circle cx="13" cy="5" r="1.6"/><circle cx="18" cy="11" r="1.6"/><circle cx="9" cy="13" r="1.6"/><circle cx="6" cy="19" r="1.6"/><circle cx="15" cy="18" r="1.6"/>'),
    gomme: svg('<path d="M9 20h11M4.500 15.500l9-10 6 5.500-8.500 9H8z"/><path d="M9 10.500l6 5.500"/>'),
    motif: svg('<rect x="9" y="3" width="6" height="6" rx="1"/><rect x="15" y="9" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><rect x="9" y="15" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/>'),
    cadre: svg('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/>'),
    fil: svg('<path d="M3 17h6l6-10h6"/><circle cx="3.500" cy="17" r="1.6"/><circle cx="20.500" cy="7" r="1.6"/>'),
    electron: svg('<circle cx="15" cy="12" r="3.500"/><path d="M3 12h6M5 8.500h3M5 15.500h3"/>'),
  };

  let styleMis = false;
  A.style = function () {
    if (styleMis) return; styleMis = true;
    const s = document.createElement('style');
    s.textContent = '.lo-banc{position:absolute;inset:0;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;overflow:hidden}'
      + '.lo-banc>canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block;touch-action:none}'
      + '.lo-banc>canvas.lo-scene{pointer-events:none}'
      + '.lo-bib h4{margin:14px 0 8px;font:700 15px/1.2 var(--v-serif,serif)}'
      + '.lo-bib-grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}'
      + '.lo-bib button,.lo-bib textarea{font:inherit;color:inherit;border:1px solid rgba(160,220,230,.22);border-radius:12px;background:rgba(120,200,220,.06)}'
      + '.lo-bib button{min-height:44px;padding:6px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center}'
      + '.lo-bib button canvas{width:88px;height:56px}.lo-bib button small{opacity:.65;font-size:12px;line-height:1.25}'
      + '.lo-bib textarea{width:100%;box-sizing:border-box;min-height:88px;padding:8px;font:13px/1.35 ui-monospace,monospace}'
      + '.lo-bib .lo-bib-ligne{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.lo-bib .lo-bib-ligne button{flex:1;flex-direction:row;justify-content:center}'
      + '.lo-bib p{margin:6px 0;font-size:13px;opacity:.75}';
    document.head.appendChild(s);
  };

  /* vignette d'un ensemble de cellules (pour la bibliothèque et les départs) */
  A.vignette = function (cellules, l, h, larg = 176, haut = 112, couleurs) {
    const c = document.createElement('canvas'); c.width = larg; c.height = haut;
    const g = c.getContext('2d');
    g.fillStyle = '#031018'; g.fillRect(0, 0, larg, haut);
    const pas = Math.min(12, (larg - 10) / l, (haut - 10) / h), ox = (larg - l * pas) / 2, oy = (haut - h * pas) / 2;
    const teintes = couleurs || ['', '#7dfbe0', '#ff9a55', '#c03a86', '#8a3f9a', '#5a3f9a', '#3a3f8a'];
    g.shadowColor = 'rgba(90,240,220,.8)'; g.shadowBlur = pas > 3 ? pas : 3;
    for (const [x, y, s] of cellules) {
      g.fillStyle = teintes[s === undefined ? 1 : s] || '#7dfbe0';
      if (pas > 4) { g.beginPath(); g.arc(ox + (x + 0.5) * pas, oy + (y + 0.5) * pas, pas * 0.46, 0, 7); g.fill(); }
      else g.fillRect(ox + x * pas, oy + y * pas, Math.max(1.4, pas), Math.max(1.4, pas));
    }
    return c;
  };

  /* la grille d'un monde qui remplit un écran de l × h px CSS : largeur multiple de 32, mailles d'environ `maille` px */
  A.grille = function (ecranL, ecranH, maille) {
    const l = Math.max(64, Math.min(1024, 32 * Math.round(ecranL / maille / 32)));
    return { l, h: Math.max(48, Math.min(1024, Math.round((ecranH * l) / ecranL))) };
  };

  A.banc = function (hote, ctx, profil) {
    A.style();
    const boite = document.createElement('div'); boite.className = 'lo-banc'; hote.appendChild(boite);
    const toile = LO.noyau.toile(boite), canvas = toile.canvas;
    const scene = document.createElement('canvas'); scene.className = 'lo-scene'; boite.appendChild(scene);
    const sc = scene.getContext('2d');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL 2 indisponible');

    const etat = {
      vitesse: profil.vitesse, style: LO.matieres[profil.type].styles[0].id, outil: 'main', pinceau: 1, densite: 35,
      motif: profil.motifDepart, rotation: 0, miroir: false, graine: 7, preset: null,
      touche: false,   /* la personne a-t-elle dessiné ou déplacé la vue depuis le départ ? (rotation : recomposer ou recadrer) */
    };
    const vue = { cx: profil.l / 2, cy: profil.h / 2, zoom: 12 };
    let m = null, r = null, L = 0, H = 0, K = 1, actif = true, arret = false, acc = 0, phase = 1, anim = 0, perdu = false, secours = null, depuisSecours = 0;
    let apercu = null, cadre = null, tPrec = 0, dy = 0, sousCouvercle = false;
    /* ce que l'interface couvre en haut et en bas : le monde remplit tout, mais se centre entre les deux */
    const marges = () => (ctx.marges ? ctx.marges() : { haut: 0, bas: 64 });
    const decalage = () => { const g = marges(); return (g.haut - g.bas) / 2; };

    function monter() {
      m = LO.moteurs[profil.type].creer(gl, { l: profil.l, h: profil.h, regle: profil.regle });
      r = LO.matieres[profil.type].creer(gl);
    }
    monter();
    const garde = window.SOCLE && window.SOCLE.gardeGL ? window.SOCLE.gardeGL(canvas, {
      perdu() { perdu = true; },
      restaure() { perdu = false; monter(); if (secours) m.revenir(secours); },
    }) : null;
    function sauver() { if (m && !gl.isContextLost()) { secours = m.instantane(); depuisSecours = 0; } }
    function action() { etat.touche = true; sauver(); ctx.emettre('action'); }
    const avantDeModifier = () => ctx.emettre('geste');    /* toujours AVANT de toucher à l'état : le temps reste exact */
    function neuf() { sauver(); ctx.emettre('neuf'); }
    const reglagesChanges = () => ctx.emettre('reglages');

    /* ── la vue : du point de l'écran à la cellule et retour ; elle ne touche jamais au calcul ── */
    const zoomMin = () => Math.max(0.2, Math.min(L / m.l, H / m.h) * 0.8), zoomMax = 72;
    function borner() {
      vue.zoom = Math.max(zoomMin(), Math.min(zoomMax, vue.zoom));
      if (m.lois.bord === 'tore') { vue.cx = ((vue.cx % m.l) + m.l) % m.l; vue.cy = ((vue.cy % m.h) + m.h) % m.h; }
      else { vue.cx = Math.max(0, Math.min(m.l, vue.cx)); vue.cy = Math.max(0, Math.min(m.h, vue.cy)); }
    }
    const versGrille = (px, py) => ({ x: vue.cx + (px - L / 2) / vue.zoom, y: vue.cy + (py - H / 2 - dy) / vue.zoom });
    const versEcran = (x, y) => ({ px: L / 2 + (x - vue.cx) * vue.zoom, py: H / 2 + dy + (y - vue.cy) * vue.zoom });
    /* sur le tore, la copie du point la plus proche du centre de la vue */
    function proche(x, y) {
      if (m.lois.bord !== 'tore') return versEcran(x, y);
      return versEcran(x - Math.round((x - vue.cx) / m.l) * m.l, y - Math.round((y - vue.cy) / m.h) * m.h);
    }
    function sonder(px, py) {
      const g = versGrille(px, py);
      let x = Math.floor(g.x), y = Math.floor(g.y);
      if (m.lois.bord === 'tore') { x = ((x % m.l) + m.l) % m.l; y = ((y % m.h) + m.h) % m.h; }
      else if (x < 0 || y < 0 || x >= m.l || y >= m.h) return null;
      return { x, y };
    }

    /* ── les outils du dessin ── */
    function formeMotif() {
      if (!etat.motif) return null;
      return profil.forme(etat.motif, etat.rotation / 90, etat.miroir);
    }
    function disque(x, y, rayon, fn) {
      const R = Math.ceil(rayon);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= (rayon - 0.5) * (rayon - 0.5) + 0.25) fn(x + i, y + j);
    }
    function trait(a, b, outil, alea) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
      const vus = new Map();
      for (let k = 0; k <= n; k++) {
        const x = Math.floor(a.x + ((b.x - a.x) * k) / n), y = Math.floor(a.y + ((b.y - a.y) * k) / n);
        const rayon = outil === 'gomme' ? etat.pinceau * 1.6 + 0.4 : outil === 'soupe' ? etat.pinceau * 2.5 + 1.5 : outil === 'fil' ? 1 : etat.pinceau * 0.75 + 0.25;
        disque(x, y, rayon, (cx, cy) => {
          const cle = cx + ',' + cy;
          if (vus.has(cle)) return;
          if (outil === 'gomme') vus.set(cle, [cx, cy, 0]);
          else if (outil === 'soupe') { if (alea() < etat.densite / 100 * 0.45) vus.set(cle, [cx, cy, 1]); }
          else vus.set(cle, [cx, cy, outil === 'fil' ? 3 : 1]);
        });
      }
      if (vus.size) m.poser([...vus.values()]);
    }
    /* où tombe la pièce tenue : centrée sous le doigt, puis accrochée au fil le plus proche si le banc le propose */
    function emplacement(g, f) {
      const x = Math.floor(g.x - f.l / 2 + 0.5), y = Math.floor(g.y - f.h / 2 + 0.5);
      return (profil.accrocher && profil.accrocher(api, f, x, y)) || { x, y, liens: [] };
    }
    function poserMotif(g) {
      const f = formeMotif();
      if (!f) return;
      const { x, y } = emplacement(g, f);
      m.poser(f.cellules, x, y);
      ctx.son.jouer('pose', { force: 0.5, pan: (g.x - vue.cx) * vue.zoom / (L / 2 || 1) });
    }

    /* le fil suit le doigt : un trait mince de cases qui se touchent, diagonales comprises. Un coude en équerre
       (trois cases en L) est aussitôt raboté : en Wireworld il laisserait le courant prendre deux chemins. */
    function prolonger(G, vers) {
      const changes = new Map();
      const origine = (c) => m.valeur(G.avant, c[0], c[1]);
      const colle = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) <= 1;
      const dedans = (c) => c[0] >= 0 && c[1] >= 0 && c[0] < m.l && c[1] < m.h;
      const x1 = Math.floor(vers.x), y1 = Math.floor(vers.y);
      let [x, y] = G.chemin[G.chemin.length - 1];
      let garde = 4096;
      while ((x !== x1 || y !== y1) && garde--) {
        const dx = x1 - x, dy_ = y1 - y, d = Math.max(Math.abs(dx), Math.abs(dy_));
        x += Math.round(dx / d); y += Math.round(dy_ / d);
        const c = [x, y];
        if (!dedans(c)) break;
        const ch = G.chemin;
        while (ch.length >= 2 && colle(c, ch[ch.length - 2])) {
          const q = ch.pop();
          changes.set(q[0] + ',' + q[1], [q[0], q[1], origine(q)]);
        }
        const fin = ch[ch.length - 1];
        if (fin[0] === c[0] && fin[1] === c[1]) continue;
        ch.push(c);
        changes.set(x + ',' + y, [x, y, origine(c) || 3]);
      }
      if (changes.size) m.poser([...changes.values()]);
    }

    /* ── les gestes ── */
    const doigts = new Map();
    let geste = null;   // { type: 'trait'|'vue'|'motif'|'cadre'|'toucher', … }
    const pt = (e) => { const b = boite.getBoundingClientRect(); return { px: e.clientX - b.left, py: e.clientY - b.top }; };
    function deuxDoigts() {
      const [a, b] = [...doigts.values()];
      return { px: (a.px + b.px) / 2, py: (a.py + b.py) / 2, d: Math.hypot(a.px - b.px, a.py - b.py) || 1 };
    }
    function debutVue() {
      etat.touche = true;
      const c = doigts.size > 1 ? deuxDoigts() : { ...[...doigts.values()][0], d: 1 };
      geste = { type: 'vue', g: versGrille(c.px, c.py), d: c.d, zoom: vue.zoom, n: doigts.size };
    }
    function down(e) {
      if (e.button > 1) return;
      e.preventDefault();
      try { boite.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      const p = pt(e);
      doigts.set(e.pointerId, p);
      if (doigts.size >= 2) {
        /* deux doigts : toujours la vue. Un trait à peine commencé est repris. */
        if (geste && (geste.type === 'trait' || geste.type === 'fil')) { if (e.timeStamp - geste.t0 < 280) m.revenir(geste.avant); action(); }
        apercu = null; cadre = null;
        debutVue();
        return;
      }
      const g = versGrille(p.px, p.py), o = e.button === 1 ? 'main' : etat.outil;
      if (o === 'pinceau' || o === 'soupe' || o === 'gomme' || o === 'fil' || o === 'electron') avantDeModifier();
      if (o === 'main') { if (profil.toucher) geste = { type: 'toucher', p, t0: e.timeStamp }; else debutVue(); }
      else if (o === 'motif') { geste = { type: 'motif' }; apercu = g; }
      else if (o === 'cadre') { geste = { type: 'cadre', a: g }; cadre = { a: g, b: g }; }
      else if (o === 'electron') { geste = { type: 'electron', a: g, b: g }; }
      else if (o === 'fil') {
        const depart = (profil.boutProche && profil.boutProche(api, g)) || [Math.floor(g.x), Math.floor(g.y)];
        geste = { type: 'fil', t0: e.timeStamp, avant: m.instantane(), chemin: [depart] };
        if (depart[0] >= 0 && depart[1] >= 0 && depart[0] < m.l && depart[1] < m.h) m.poser([[depart[0], depart[1], m.valeur(geste.avant, depart[0], depart[1]) || 3]]);
        prolonger(geste, g);
      } else {
        geste = { type: 'trait', outil: o, dernier: g, t0: e.timeStamp, avant: m.instantane(), alea: ctx.noyau.alea(etat.graine * 65537 + m.generation) };
        trait(g, g, o, geste.alea);
      }
    }
    function move(e) {
      const p = pt(e);
      if (!doigts.has(e.pointerId)) {
        if (etat.outil === 'motif' && e.pointerType === 'mouse') apercu = versGrille(p.px, p.py);
        return;
      }
      e.preventDefault();
      doigts.set(e.pointerId, p);
      if (!geste) return;
      if (geste.type === 'vue') {
        const c = doigts.size > 1 ? deuxDoigts() : { ...p, d: 1 };
        if (doigts.size > 1) vue.zoom = Math.max(zoomMin(), Math.min(zoomMax, geste.zoom * c.d / geste.d));
        vue.cx = geste.g.x - (c.px - L / 2) / vue.zoom; vue.cy = geste.g.y - (c.py - H / 2 - dy) / vue.zoom;
        borner();
        return;
      }
      const g = versGrille(p.px, p.py);
      if (geste.type === 'toucher') { if (Math.hypot(p.px - geste.p.px, p.py - geste.p.py) > 10) debutVue(); }
      else if (geste.type === 'motif') apercu = g;
      else if (geste.type === 'cadre') cadre.b = g;
      else if (geste.type === 'trait') { trait(geste.dernier, g, geste.outil, geste.alea); geste.dernier = g; }
      else if (geste.type === 'fil') prolonger(geste, g);
      else if (geste.type === 'electron') geste.b = g;
    }
    function up(e) {
      if (!doigts.has(e.pointerId)) return;
      const p = doigts.get(e.pointerId);
      doigts.delete(e.pointerId);
      const annule = e.type === 'pointercancel';
      if (!geste) return;
      if (geste.type === 'vue') { if (doigts.size) debutVue(); else geste = null; return; }
      if (geste.type === 'trait' || geste.type === 'fil') action();
      else if (geste.type === 'motif') { if (!annule && apercu) { avantDeModifier(); poserMotif(apercu); action(); } apercu = null; }
      else if (geste.type === 'cadre') { if (!annule) finCadre(); else cadre = null; }
      else if (geste.type === 'electron') { if (!annule) profil.electron(api, geste.a, geste.b); action(); }
      else if (geste.type === 'toucher' && !annule && e.timeStamp - geste.t0 < 600) profil.toucher(api, versGrille(p.px, p.py), p);
      geste = null;
    }
    function molette(e) {
      e.preventDefault();
      etat.touche = true;
      const p = pt(e), g = versGrille(p.px, p.py);
      vue.zoom = Math.max(zoomMin(), Math.min(zoomMax, vue.zoom * Math.exp(-e.deltaY * 0.0016)));
      vue.cx = g.x - (p.px - L / 2) / vue.zoom; vue.cy = g.y - (p.py - H / 2 - dy) / vue.zoom;
      borner();
    }
    boite.addEventListener('pointerdown', down);
    boite.addEventListener('pointermove', move);
    boite.addEventListener('pointerup', up);
    boite.addEventListener('pointercancel', up);
    boite.addEventListener('wheel', molette, { passive: false });
    boite.addEventListener('contextmenu', (e) => e.preventDefault());

    /* ── sélection ── */
    function finCadre() {
      const x0 = Math.floor(Math.min(cadre.a.x, cadre.b.x)), y0 = Math.floor(Math.min(cadre.a.y, cadre.b.y));
      const ll = Math.min(1024, Math.floor(Math.max(cadre.a.x, cadre.b.x)) - x0 + 1), hh = Math.min(1024, Math.floor(Math.max(cadre.a.y, cadre.b.y)) - y0 + 1);
      if (ll < 2 && hh < 2) { cadre = null; return; }
      const cellules = lireZone(x0, y0, ll, hh);
      if (profil.selection) profil.selection(api, { x: x0, y: y0, l: ll, h: hh, cellules }, () => { cadre = null; });
    }
    function lireZone(x0, y0, ll, hh) {
      const tore = m.lois.bord === 'tore', out = [];
      /* par morceaux quand la zone franchit le bord du tore */
      for (let y = y0; y < y0 + hh;) {
        const Y = tore ? ((y % m.h) + m.h) % m.h : y, h1 = tore ? Math.min(y0 + hh - y, m.h - Y) : y0 + hh - y;
        for (let x = x0; x < x0 + ll;) {
          const X = tore ? ((x % m.l) + m.l) % m.l : x, l1 = tore ? Math.min(x0 + ll - x, m.l - X) : x0 + ll - x;
          const v = m.lire(X, Y, l1, h1);
          for (let j = 0; j < h1; j++) for (let i = 0; i < l1; i++) if (v[j * l1 + i]) out.push([x - x0 + i, y - y0 + j, v[j * l1 + i]]);
          x += l1;
        }
        y += h1;
      }
      return out;
    }

    /* ── ce qui se dessine par-dessus la scène : aperçu du motif, cadre, étiquettes ── */
    function dessinerScene(t) {
      const k = scene.width / (L || 1);
      sc.setTransform(k, 0, 0, k, 0, 0);
      sc.clearRect(0, 0, L, H);
      if (apercu && etat.outil === 'motif') {
        const f = formeMotif();
        if (f) {
          const pl = emplacement(apercu, f), z = vue.zoom, a = versEcran(pl.x, pl.y);
          for (const [lx, ly] of pl.liens) { const q = versEcran(lx + 0.5, ly + 0.5); sc.beginPath(); sc.arc(q.px, q.py, Math.max(9, z * 1.4), 0, 7); sc.strokeStyle = '#d9fff6'; sc.lineWidth = 2.5; sc.stroke(); }
          sc.strokeStyle = 'rgba(160,255,235,.45)'; sc.lineWidth = 1; sc.setLineDash([4, 5]);
          sc.strokeRect(a.px - 4, a.py - 4, f.l * z + 8, f.h * z + 8); sc.setLineDash([]);
          sc.fillStyle = 'rgba(190,255,240,.55)'; sc.strokeStyle = 'rgba(255,255,255,.85)';
          for (const [x, y] of f.cellules) {
            const px = a.px + x * z, py = a.py + y * z;
            if (z > 5) { sc.beginPath(); sc.arc(px + z / 2, py + z / 2, z * 0.34, 0, 7); sc.fill(); sc.stroke(); } else sc.fillRect(px, py, Math.max(1.5, z), Math.max(1.5, z));
          }
        }
      }
      if (cadre) {
        const a = versEcran(Math.floor(Math.min(cadre.a.x, cadre.b.x)), Math.floor(Math.min(cadre.a.y, cadre.b.y)));
        const b = versEcran(Math.floor(Math.max(cadre.a.x, cadre.b.x)) + 1, Math.floor(Math.max(cadre.a.y, cadre.b.y)) + 1);
        sc.fillStyle = 'rgba(120,220,255,.10)'; sc.strokeStyle = 'rgba(170,240,255,.9)'; sc.lineWidth = 1.5; sc.setLineDash([6, 4]);
        sc.fillRect(a.px, a.py, b.px - a.px, b.py - a.py); sc.strokeRect(a.px, a.py, b.px - a.px, b.py - a.py); sc.setLineDash([]);
      }
      if (geste && geste.type === 'electron' && Math.hypot(geste.b.x - geste.a.x, geste.b.y - geste.a.y) > 1) {
        const p = versEcran(geste.a.x, geste.a.y), q = versEcran(geste.b.x, geste.b.y), an = Math.atan2(q.py - p.py, q.px - p.px);
        sc.strokeStyle = '#c9f8ff'; sc.lineWidth = 2.5; sc.beginPath(); sc.moveTo(p.px, p.py); sc.lineTo(q.px, q.py);
        sc.moveTo(q.px - 11 * Math.cos(an - 0.5), q.py - 11 * Math.sin(an - 0.5)); sc.lineTo(q.px, q.py); sc.lineTo(q.px - 11 * Math.cos(an + 0.5), q.py - 11 * Math.sin(an + 0.5)); sc.stroke();
      }
      if (profil.scene && !sousCouvercle) profil.scene(api, sc, t);
    }

    function dessiner(cible, vueGL, zoom, t, haut = dy) {
      r.dessiner(m, { cible, vue: vueGL, centre: [vue.cx, vue.cy - haut / vue.zoom], zoom, style: etat.style, t, dt: 0, phase, qualite: ctx.qualite && ctx.qualite.niveau });
    }

    const api = {
      etat, vue, ctx,
      get moteur() { return m; },
      get matiere() { return r; },
      get taille() { return { l: L, h: H }; },
      versEcran: proche, versGrille, sonder, lireZone, action, avantDeModifier, neuf, reglagesChanges, sauver, marges,
      oublierTraces() { r.oublier(); acc = 0; phase = 1; anim = 0; },
      poserMotif,
    };

    const instance = {
      get moteur() { return m; },
      taille(l, h, dpr) {
        const premiere = !L;
        /* à la rotation, le centre et le zoom restent : seule la fenêtre change */
        L = l; H = h;
        const t = toile.tailler(l, h, dpr, ctx.qualite ? ctx.qualite.echelle : 1);
        K = t.w / l;
        scene.width = Math.round(l * Math.min(dpr || 1, 2)); scene.height = Math.round(h * Math.min(dpr || 1, 2));
        if (premiere) dy = decalage();
        if (premiere && profil.ouverture) profil.ouverture(api); else if (profil.tourner) profil.tourner(api);
        borner();
      },
      image(t, dt) {
        if (!actif || perdu || !L) return;
        tPrec = t;
        const cible = decalage();    /* le couvercle s'ouvre : le monde remonte doucement */
        dy = ctx.reduit || Math.abs(cible - dy) < 0.5 ? cible : dy + (cible - dy) * Math.min(1, dt * 9);
        if (!arret) {
          acc += etat.vitesse * Math.min(0.1, dt);
          let n = Math.floor(acc);
          if (n > 0) {
            acc -= n;
            n = Math.min(n, profil.pasMax || 48);   // jamais de génération sautée : au pire, le temps ralentit
            if (profil.pas) profil.pas(api, n); else m.pas(n);
          }
          phase = etat.vitesse <= 16 ? Math.min(1, acc) : 1;
          depuisSecours += dt;
          if (depuisSecours > 4) sauver();
        } else if (anim > 0) { anim = Math.max(0, anim - dt / 0.7); phase = 1 - anim; }
        else phase = 1;
        dessiner(null, [0, 0, canvas.width, canvas.height], vue.zoom * K, t);
        dessinerScene(t);
      },
      pause(oui) { arret = !!oui; anim = 0; acc = 0; },
      enPause: () => arret,
      avancer(n = 1) {
        if (profil.pas) profil.pas(api, n); else m.pas(n);
        anim = ctx.reduit ? 0 : 1; phase = ctx.reduit ? 1 : 0; sauver();
      },
      regler(cle, v) {
        if (cle === 'vitesse') etat.vitesse = Math.max(1, Math.min(profil.vitesseMax, +v || 1));
        else if (cle === 'style') { etat.style = v; }
        else if (cle === 'pinceau') etat.pinceau = Math.max(1, Math.min(8, +v));
        else if (cle === 'densite') etat.densite = +v;
        else if (cle === 'rotation') etat.rotation = +v;
        else if (cle === 'miroir') etat.miroir = !!v;
        else if (cle === 'graine') etat.graine = Math.max(1, Math.round(+v));
        else if (cle === 'bord') { avantDeModifier(); m.regler('bord', v); r.oublier(); action(); }
        else if (profil.regler) profil.regler(api, cle, v);
      },
      reglages() {
        const L2 = [
          { cle: 'vitesse', nom: 'Vitesse', type: 'curseur', min: 1, max: profil.vitesseMax, pas: 1, valeur: etat.vitesse, unite: 'gén./s', groupe: 'temps' },
          { cle: 'style', nom: 'Matière', type: 'choix', valeur: etat.style, groupe: 'matiere', options: LO.matieres[profil.type].styles.map((s) => ({ id: s.id, nom: s.nom })) },
          { cle: 'pinceau', nom: 'Pinceau et gomme', type: 'curseur', min: 1, max: 8, pas: 1, valeur: etat.pinceau, unite: '', groupe: 'outil' },
          { cle: 'rotation', nom: 'Tourner le motif', type: 'choix', valeur: etat.rotation, groupe: 'outil', options: [0, 90, 180, 270].map((a) => ({ id: a, nom: a + '°' })) },
          { cle: 'miroir', nom: 'Motif en miroir', type: 'bascule', valeur: etat.miroir, groupe: 'outil' },
        ];
        return L2.concat(profil.reglages ? profil.reglages(api) : [], m.reglages().filter((x) => x.cle === 'bord'));
      },
      prereglages() { return profil.prereglages(api); },
      appliquer(id) {
        profil.appliquer(api, id);
        etat.preset = id; etat.touche = false; arret = false; acc = 0; phase = 1; anim = 0; cadre = null; apercu = null;
        borner(); neuf(); reglagesChanges();
      },
      etat() {
        const e = {
          v: 1, banc: profil.id, moteur: m.etat(), vue: { cx: vue.cx, cy: vue.cy, zoom: vue.zoom }, style: etat.style, vitesse: etat.vitesse,
          outils: { pinceau: etat.pinceau, densite: etat.densite, motif: etat.motif, rotation: etat.rotation, miroir: etat.miroir, graine: etat.graine }, preset: etat.preset,
        };
        if (profil.etat) Object.assign(e, profil.etat(api));
        return e;
      },
      restaurer(e) {
        if (!e) return;
        if (e.moteur) { m.restaurer(e.moteur); r.oublier(); }
        if (e.vue) Object.assign(vue, e.vue);
        if (e.style) etat.style = e.style;
        if (e.vitesse) etat.vitesse = e.vitesse;
        if (e.outils) Object.assign(etat, e.outils);
        if (e.preset !== undefined) etat.preset = e.preset;
        if (profil.restaurer) profil.restaurer(api, e);
        etat.touche = true;   /* un monde repris se garde tel quel */
        acc = 0; phase = 1; anim = 0;
        if (L) borner();
        if (e.moteur) neuf(); else sauver();
        reglagesChanges();
      },
      actif(oui) { actif = !!oui; if (!oui) { doigts.clear(); geste = null; apercu = null; cadre = null; sauver(); } },
      async photo(largeur) {
        const w = Math.max(64, Math.min(4096, Math.round(largeur || 1600))), h = Math.round(w * (H || 1) / (L || 1));
        const tex = gl.createTexture(), fb = gl.createFramebuffer();
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.bindTexture(gl.TEXTURE_2D, null);
        const ph = phase; phase = 1;
        dessiner(fb, [0, 0, w, h], vue.zoom * w / (L || w), tPrec, 0);
        phase = ph;
        const px = new Uint8ClampedArray(w * h * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px.buffer));
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(tex);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'), im = g.createImageData(w, h);
        for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
        g.putImageData(im, 0, 0);
        return c;
      },
      sonder,
      couvercle(ouvert) { sousCouvercle = !!ouvert; apercu = null; cadre = null; },
      ecran(x, y) { const p = proche(x, y); return { px: p.px, py: p.py, cote: vue.zoom }; },
      outils() { return profil.outils.map((o) => ({ id: o.id, nom: o.nom, icone: A.icones[o.icone || o.id], actif: etat.outil === o.id })); },
      outil(id) {
        etat.outil = id; apercu = null; cadre = null; reglagesChanges();
        if (id === 'motif') profil.bibliotheque(api);   /* la bibliothèque s'ouvre ; la choisir arme la pose */
      },
      detruire() {
        actif = false;
        if (garde) garde.detruire();
        r.detruire(); m.detruire();
        const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
        boite.remove();
      },
    };
    if (profil.completer) profil.completer(api, instance);
    return instance;
  };
})(window.LO);
