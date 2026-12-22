/* L'Aquarium des lois minuscules · « Le grand aquarium de nuit » : six actes, onze minutes, tout est calculé.
   I la pluie (jeu de la vie) · II la chorégraphie (oscillateurs et canons) · III la ménagerie (Lenia) · IV les deux histoires
   (les destins) · V les signaux (WireWorld) · VI carte blanche : une même eau symétrique, la loi change, le monde se souvient.
   Chaque acte fait avancer son monde d'après SA propre horloge ; tout ce qui intervient (gouttes, visiteurs, changement de
   loi) tombe à une génération précise, donc chaque instant se revérifie (LO.spectacle.controle, employé par banc.mjs).
   Barre, titres, pause, verrou d'écran : brique voyage. */
(function (LO) {
  'use strict';
  const N = LO.noyau, el = N.el;
  const doux = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

  /* un état de départ pris à un banc, sans l'afficher : le spectacle garde la main sur la caméra et la matière */
  const cacheEtats = new Map();
  function etatDe(app, banc, preset, l, h) {
    const cle = [banc, preset, l, h].join('/');
    if (!cacheEtats.has(cle)) {
      const hote = el('div'); hote.style.cssText = 'position:fixed;left:-9999px;top:0;overflow:hidden;width:' + l + 'px;height:' + h + 'px'; document.body.appendChild(hote);
      let inst = null, e = null;
      try {
        inst = app.def(banc).creer(hote, N.creerCtx({ marges: () => ({ haut: 0, bas: 0 }), toast() {} }));
        inst.taille(l, h, 1); inst.appliquer(preset); e = inst.etat();
      } finally { if (inst) inst.detruire(); hote.remove(); }
      cacheEtats.set(cle, e);
    }
    return cacheEtats.get(cle);
  }
  function poserCellules(m, cellules, x0, y0) {
    for (const [x, y, s] of cellules) m.ecrire((x0 + x + m.l) % m.l, (y0 + y + m.h) % m.h, 1, 1, new Uint8Array([s === undefined ? 1 : s]));
  }
  /* un carré de hasard reproductible, ajouté à ce qui est là */
  function goutte(m, x, y, cote, alea, densite, miroirs) {
    const v = [];
    for (let j = 0; j < cote; j++) for (let i = 0; i < cote; i++) if (alea() < densite) v.push([i, j, 1]);
    poserCellules(m, v, x, y);
    if (miroirs) {
      poserCellules(m, v.map(([i, j]) => [-i, j, 1]), m.l - 1 - x, y); poserCellules(m, v.map(([i, j]) => [i, -j, 1]), x, m.h - 1 - y);
      poserCellules(m, v.map(([i, j]) => [-i, -j, 1]), m.l - 1 - x, m.h - 1 - y);
    }
  }
  const population = (m) => m.masse();
  const l0 = (s) => s.m.l;
  /* combien de cases changent en deux générations (contrôles : le monde n'est pas figé) */
  const bouge = (m) => { const a = m.lire().slice(); m.pas(2); const b = m.lire(); let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };

  /* la caméra : clés [seconde, x, y, cases visibles sur le petit côté], x et y en fraction de la grille */
  function cadrage(cles, t, m, W, H) {
    let i = 0;
    while (i < cles.length - 2 && t > cles[i + 1][0]) i++;
    const a = cles[i], b = cles[Math.min(cles.length - 1, i + 1)], k = doux((t - a[0]) / Math.max(1e-3, b[0] - a[0]));
    const x = a[1] + (b[1] - a[1]) * k, y = a[2] + (b[2] - a[2]) * k, n = a[3] * Math.pow(b[3] / a[3], k);
    return { centre: [x * m.l, y * m.h], zoom: Math.min(W, H) / n };
  }

  /* ───────────── les six actes ─────────────
     preparer(s) crée s.m (moteur) et s.mat (matière) ; cadence : générations par seconde ; evenement(s) avant chaque pas ;
     instant : ce qui doit être vrai à la seconde t de l'acte. */
  const style = (type, id) => { const M = LO.matieres[type], l = (M && M.styles) || []; return (l.find((x) => x.id === id) || l[0] || {}).id; };
  /* autour du cadrage choisi par le banc d'origine : clés [seconde, grossissement], avec une lente dérive */
  function autour(s, t, cles, W, H) {
    let i = 0;
    while (i < cles.length - 2 && t > cles[i + 1][0]) i++;
    const a = cles[i], b = cles[Math.min(cles.length - 1, i + 1)], k = doux((t - a[0]) / Math.max(1e-3, b[0] - a[0]));
    const v = s.vue || { cx: s.m.l / 2, cy: s.m.h / 2, zoom: 4 }, derive = v.zoom > 0 ? 9 / v.zoom : 0;
    /* jamais au point de voir deux fois la même eau : le tore couvre au moins la fenêtre */
    return { centre: [v.cx + Math.sin(t * 0.07) * derive, v.cy + Math.cos(t * 0.053) * derive], zoom: Math.max(W / s.m.l, H / s.m.h, v.zoom * (W / s.ecran) * a[1] * Math.pow(b[1] / a[1], k)) };
  }
  /* écran debout : reculer jusqu'à la cuve entière laisserait le bas vide. La fenêtre reste dans l'eau, plus serrée, et
     glisse lentement là où les êtres occupent le plus de hauteurs (lu dans le champ ; la caméra seule en dépend) */
  function enHauteur(s, t, W, H, couvre) {
    const m = s.m, z = couvre * 1.32, lv = W / z, hv = H / z, C = 8, nx = Math.floor(m.l / C), ny = Math.floor(m.h / C);
    if (s.cible == null || t - s.cible.t > 1.2 || t < s.cible.t) {
      const g = new Float32Array(nx * ny);
      for (let c = 0; c < (m.canaux || 1); c++) {
        const v = m.lire(0, 0, m.l, m.h, c);
        for (let y = 0; y < ny * C; y++) for (let x = 0; x < nx * C; x++) g[((y / C) | 0) * nx + ((x / C) | 0)] += v[y * m.l + x];
      }
      const bl = Math.max(1, Math.round(lv / C)), bh = Math.max(3, Math.round(hv / C));
      let mieux = -1, x0 = 0, y0 = 0;
      for (let j = 0; j + bh <= ny; j++) for (let i = 0; i + bl <= nx; i++) {
        const bande = [0, 0, 0];
        for (let y = 0; y < bh; y++) for (let x = 0; x < bl; x++) bande[Math.min(2, Math.floor((y * 3) / bh))] += g[(j + y) * nx + i + x];
        /* chaque hauteur est plafonnée : trois hauteurs habitées valent mieux qu'une seule très remplie ; le bas compte davantage */
        const vu = (v) => Math.min(v, 500), note = vu(bande[0]) + vu(bande[1]) + 1.5 * vu(bande[2]) + 0.02 * (bande[0] + bande[1] + bande[2]);
        if (note > mieux) { mieux = note; x0 = i; y0 = j; }
      }
      s.cible = { t, x: Math.max(lv / 2, Math.min(m.l - lv / 2, (x0 + bl / 2) * C)), y: Math.max(hv / 2, Math.min(m.h - hv / 2, (y0 + bh / 2) * C)) };
    }
    const dt = s.tCam == null ? 1e3 : Math.max(0, t - s.tCam); s.tCam = t;
    if (s.cam == null) s.cam = { x: s.cible.x, y: s.cible.y };
    const p = Math.min(1, dt * 0.22);
    s.cam.x += (s.cible.x - s.cam.x) * p; s.cam.y += (s.cible.y - s.cam.y) * p;
    const k = doux((t - 8) / 40);
    return { centre: [m.l * 0.5 + (s.cam.x - m.l * 0.5) * k, m.h * 0.62 + (s.cam.y - m.h * 0.62) * k], zoom: couvre * 1.5 * Math.pow(z / (couvre * 1.5), k) };
  }
  const ACTES = [
    {
      titre: 'La pluie', sous: 'Des gouttes de hasard, puis des archipels de lumière', duree: 100, cadence: (t) => (t < 46 ? 12 : 8),
      preparer(s) {
        s.creer('automate', { l: 256, h: 256 }); s.m.regler('regle', 'B3/S23');
        s.alea = N.alea(41); s.style = style('automate', 'phosphorescence'); s.suite = false;
        goutte(s.m, 124, 124, 8, s.alea, 0.5);
      },
      evenement(s) {
        const g = s.m.generation;
        if (!s.suite && g % 12 === 0 && g > 0 && g <= 480) goutte(s.m, 78 + ((s.alea() * 92) | 0), 78 + ((s.alea() * 92) | 0), 7, s.alea, 0.46);
      },
      /* après la pluie, le grand tableau des archipels : le même jeu, à perte de vue */
      tableau(s, t) { if (!s.suite && t >= 46) { s.suite = true; s.depuis(s.etatDe('jardin', 'archipels')); } },
      voile: (t) => Math.max(0, 1 - Math.abs(t - 46) / 2),
      cadre(s, t, W, H) {
        if (s.suite) return autour(s, t, [[46, 1.7], [100, 1]], W, H);
        return cadrage([[0, 0.5, 0.5, 30], [6, 0.5, 0.5, 76], [19, 0.5, 0.5, 112], [46, 0.5, 0.5, 134]], t, s.m, W, H);
      },
      doigt(s, x, y) { goutte(s.m, x - 4, y - 4, 8, s.alea, 0.45); },
      instant: { t: 70, quoi: 'la pluie a conduit à des archipels vivants', ok: (s) => s.suite && population(s.m) > 250 && bouge(s.m) > 40 }
    },
    {
      titre: 'La chorégraphie', sous: 'Des oscillateurs, puis des canons qui tirent en cadence', duree: 115, cadence: (t) => (t < 55 ? 6 : 14),
      preparer(s) { s.depuis(s.etatDe('jardin', 'constellation')); s.suite = false; },
      tableau(s, t) { if (!s.suite && t >= 55) { s.suite = true; s.depuis(s.etatDe('jardin', 'ballet')); } },
      voile: (t) => Math.max(0, 1 - Math.abs(t - 55) / 2),
      cadre(s, t, W, H) { return autour(s, t, t < 55 ? [[0, 1.8], [30, 1], [55, 0.95]] : [[55, 1.7], [66, 1.6], [115, 1]], W, H); },
      doigt(s, x, y) { poserCellules(s.m, LO.motifs.forme('planeur', (s.n = (s.n || 0) + 1) % 4).cellules, x - 1, y - 1); },
      instant: { t: 90, quoi: 'les canons tirent', ok: (s) => s.suite && bouge(s.m) > 100 }
    },
    {
      titre: 'La ménagerie', sous: 'Six espèces, six lois, une seule eau', duree: 130, cadence: () => 14,
      preparer(s) { s.depuis(s.etatDe('menagerie', 'cuve')); s.style = style('lenia', 'gelee'); s.unique = true; },
      /* de près sur la raie, puis on recule jusqu'à voir toute la cuve */
      cadre(s, t, W, H) {
        const k = doux((t - 8) / 55), couvre = Math.max(W / s.m.l, H / s.m.h);
        if (H > W * 1.2) return enHauteur(s, t, W, H, couvre);
        const loin = Math.min(couvre, 1.25 * Math.min(W / s.m.l, H / s.m.h));
        return { centre: [s.m.l * 0.5 + Math.sin(t * 0.05) * 4, s.m.h * (0.62 - 0.12 * k) + Math.cos(t * 0.041) * 4], zoom: couvre * 1.5 * Math.pow(loin / (couvre * 1.5), k) };
      },
      /* un visiteur de plus, dans la couche des orbiums */
      doigt(s, x, y) { LO.especes.poser(s.m, 'orbium', x, y, { canal: Math.min(2, (s.m.canaux || 1) - 1), cap: Math.atan2(s.m.h / 2 - y, s.m.l / 2 - x) }); },
      instant: { t: 75, quoi: 'les êtres de la cuve nagent toujours', ok: (s) => (s.m.canaux || 1) >= 4 && Array.from({ length: s.m.canaux }, (_, c) => s.m.masse(c)).every((v) => v > 20) }
    },
    {
      titre: 'Deux histoires', sous: 'Le même monde, une seule différence', duree: 105, banc: 'destins',
      preparer(s) { s.ouvrirBanc('destins', 'papillon'); s.suite = 0; },
      tableau(s, t) { if (s.suite === 0 && t >= 55 && s.inst.prereglages().some((p) => p.id === 'raie')) { s.suite = 1; s.inst.appliquer('raie'); } },
      voile: (t) => Math.max(0, 1 - Math.abs(t - 55) / 1.6),
      instant: { t: 40, quoi: 'l’écart s’est propagé depuis une seule cellule', ok: (s) => s.inst.verifier().ecart > 100 }
    },
    {
      titre: 'Les signaux', sous: 'Des électrons courent sur le cuivre. Touche un fil : une étincelle', duree: 105, cadence: () => 11,
      preparer(s) { s.depuis(s.etatDe('damier', 'ville')); s.suite = false; },
      /* puis l'additionneur, avec son relevé : le vrai établi, qui lit ses sorties */
      tableau(s, t) { if (!s.suite && t >= 79 && !s.inst) { s.suite = true; s.ouvrirBanc('damier', 'add'); } },
      voile: (t) => Math.max(0, 1 - Math.abs(t - 79) / 2),
      cadre(s, t, W, H) { return autour(s, t, [[0, 1], [14, 1], [32, 2.1], [52, 2.1], [68, 1.3], [79, 1]], W, H); },
      doigt(s, x, y) {
        const r = 12, c = 2 * r + 1, v = s.m.lire(x - r, y - r, c, c);
        let tete = null, bd = 1e9;
        for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) {
          if (v[j * c + i] !== 3) continue;
          const d = (i - r) * (i - r) + (j - r) * (j - r);
          if (d < bd) { bd = d; tete = [x - r + i, y - r + j]; }
        }
        if (tete) s.m.ecrire((tete[0] + s.m.l) % s.m.l, (tete[1] + s.m.h) % s.m.h, 1, 1, new Uint8Array([1]));
      },
      instant: { t: 30, quoi: 'des têtes d’électrons parcourent la ville', ok: (s) => s.m.lire().includes(1) }
    },
    {
      titre: 'Même eau, autre loi', sous: 'Une graine symétrique ; seule la règle change', duree: 105, cadence: () => 7,
      lois: [[0, 'B3/S23', 'Conway'], [150, 'B36/S23', 'HighLife'], [260, 'B2/S345/C4', 'Guerre des étoiles'], [430, 'B3/S45678', 'Corail'], [560, 'B3678/S34678', 'Jour et nuit']],
      preparer(s) {
        s.creer('automate', { l: 192, h: 192 }); s.m.regler('regle', 'B3/S23');
        s.alea = N.alea(1977); s.style = style('automate', 'broderie'); s.loi = -1;
        goutte(s.m, 82, 82, 12, s.alea, 0.42, true);
      },
      evenement(s) {
        const g = s.m.generation;
        for (let i = this.lois.length - 1; i >= 0; i--) if (g >= this.lois[i][0]) {
          if (s.loi !== i) {
            s.loi = i; s.m.regler('regle', this.lois[i][1]); s.legende(this.lois[i][2] + ' · ' + this.lois[i][1]);
            /* la même petite graine en miroir relance chaque loi : la symétrie, elle, ne se perd jamais */
            if (i > 0) goutte(s.m, 86 - i * 3, 90 - i * 2, 7, s.alea, 0.5, true);
          }
          break;
        }
      },
      /* la caméra suit l'étendue de la figure (elle reste au centre : la symétrie le garantit), en douceur */
      cadre(s, t, W, H) {
        if (s.boite == null || t - s.boite.t > 0.6 || t < s.boite.t) {
          const v = s.m.lire(), l = s.m.l; let dx = 0, dy = 0;
          for (let y = 0; y < l; y++) for (let x = 0; x < l; x++) if (v[y * l + x] === 1) { const a = Math.abs(x + 0.5 - l / 2), b = Math.abs(y + 0.5 - l / 2); if (a > dx) dx = a; if (b > dy) dy = b; }
          s.boite = { t, dx, dy };
        }
        const but = Math.max(Math.min(W / l0(s), H / l0(s)), Math.min(W / Math.max(34, 2 * s.boite.dx + 8), H / Math.max(56, 2.3 * s.boite.dy + 14)));
        const dt = s.tCam == null ? 1e3 : Math.max(0, t - s.tCam); s.tCam = t;
        s.zoomCam = s.zoomCam == null ? but : s.zoomCam * Math.pow(but / s.zoomCam, Math.min(1, dt * 0.5));
        return { centre: [s.m.l / 2, s.m.h / 2], zoom: s.zoomCam };
      },
      doigt(s, x, y) { goutte(s.m, x - 2, y - 2, 4, s.alea, 0.6, true); },
      instant: { t: 45, quoi: 'la loi a changé et la symétrie est intacte', ok: (s) => { const v = s.m.lire(), l = s.m.l; if (s.loi < 2) return false; for (let y = 0; y < l; y += 3) for (let x = 0; x < l / 2; x += 3) if (v[y * l + x] !== v[y * l + l - 1 - x]) return false; return population(s.m) > 50; } }
    }
  ];
  const DUREE = ACTES.reduce((s, a) => s + a.duree, 0);

  /* ───────────── la scène d'un acte ───────────── */
  function creerScene(app, gl, voileBanc, legende) {
    let s = null;
    function vider() {
      if (!s) return;
      try { if (s.inst) s.inst.detruire(); if (s.mat) s.mat.detruire(); if (s.m && !s.inst) s.m.detruire(); } catch (e) { console.warn(e); }
      voileBanc.innerHTML = ''; voileBanc.hidden = true; s = null;
    }
    function monter(i, taille) {
      vider();
      const acte = ACTES[i];
      s = {
        app, i, acte, t: 0, accu: 0, m: null, mat: null, inst: null, style: undefined, vue: null, ecran: taille.l,
        legende: (t) => { legende.textContent = t; legende.classList.remove('vu'); void legende.offsetWidth; legende.classList.add('vu'); },
        creer(type, o) {
          if (s.m) s.m.detruire();
          if (s.matType !== type) { if (s.mat) s.mat.detruire(); s.mat = LO.matieres[type].creer(gl); s.matType = type; }
          else if (s.mat.oublier) s.mat.oublier();
          s.m = LO.moteurs[type].creer(gl, o);
        },
        depuis(e) {
          if (!e) throw new Error('départ indisponible');
          s.creer(e.moteur.type, { l: e.moteur.l, h: e.moteur.h }); s.m.restaurer(e.moteur); s.vue = e.vue || null;
          if (e.style) s.style = style(e.moteur.type, e.style);    // la matière que ce départ choisit sur son banc
        },
        etatDe: (banc, preset) => { s.ecran = taille.l; return etatDe(app, banc, preset, taille.l, taille.h); },
        ouvrirBanc(id, preset) {
          if (s.m) { s.m.detruire(); s.m = null; }
          voileBanc.hidden = false;
          s.inst = app.def(id).creer(voileBanc, N.creerCtx({ marges: () => ({ haut: 12, bas: id === 'damier' ? 168 : 96 }), toast() {} }));
          s.inst.taille(taille.l, taille.h, taille.dpr); s.inst.appliquer(preset);
        }
      };
      legende.textContent = ''; legende.classList.remove('vu');
      acte.preparer.call(acte, s);
      return s;
    }
    /* avance le monde de dt secondes (sans dessiner) */
    function avancer(dt) {
      s.t += dt;
      const a = s.acte;
      if (a.tableau) a.tableau(s, s.t);
      if (s.inst) return;
      s.accu += dt * a.cadence(s.t);
      let n = Math.floor(s.accu); s.accu -= n;
      while (n-- > 0) { if (a.evenement) a.evenement(s); s.m.pas(1); }
    }
    return { monter, avancer, vider, get s() { return s; } };
  }

  /* ───────────── le spectacle ───────────── */
  let enCours = null;
  function lancer(app, depuis) {
    if (enCours) return enCours;
    if (!window.VOYAGE || !window.ETATS) { app.toast('Le voyage n’est pas disponible ici.'); return null; }
    app.endormir(true);
    const boite = el('div', 'lo-spec');
    boite.innerHTML = '<canvas class="lo-toile"></canvas><div class="lo-spec-banc" hidden></div><div class="lo-spec-voile"></div><div class="lo-spec-legende" aria-live="polite"></div><div class="lo-spec-actes" role="group" aria-label="Choisir un acte"></div>';
    document.body.appendChild(boite);
    const canvas = boite.querySelector('canvas'), voileBanc = boite.querySelector('.lo-spec-banc'), voile = boite.querySelector('.lo-spec-voile'), legende = boite.querySelector('.lo-spec-legende'), actes = boite.querySelector('.lo-spec-actes');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
    gl.getExtension('EXT_color_buffer_float');
    const taille = { l: 1, h: 1, dpr: 1, W: 2, H: 2 };
    function tailler() {
      taille.l = boite.clientWidth; taille.h = boite.clientHeight; taille.dpr = window.devicePixelRatio || 1;
      let k = Math.min(taille.dpr, 1.5);
      if (taille.l * taille.h * k * k > 1.6e6) k = Math.sqrt(1.6e6 / (taille.l * taille.h));
      taille.W = Math.round(taille.l * k); taille.H = Math.round(taille.h * k); canvas.width = taille.W; canvas.height = taille.H;
      const s = scene.s; if (s && s.inst) s.inst.taille(taille.l, taille.h, taille.dpr);
    }
    const scene = creerScene(app, gl, voileBanc, legende);
    let courant = -1, tPrec = null, epingle = false, fige = false, tActe = 0, horloge = 0, repos = 0, garde = null, porte = false;

    function dessiner(dt) {
      const s = scene.s;
      if (!s || s.inst) return;
      const a = s.acte, c = a.cadre ? a.cadre(s, s.t, taille.W, taille.H) : cadrage(a.camera, s.t, s.m, taille.W, taille.H);
      s.mat.dessiner(s.m, { cible: null, vue: [0, 0, taille.W, taille.H], centre: c.centre, zoom: c.zoom, style: s.style, t: horloge, dt, unique: !!s.unique });
      s.camera = c;
    }
    function changer(i) {
      courant = i; tActe = 0;
      [...actes.children].forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      try { scene.monter(i, taille); }
      catch (e) { console.warn(e); app.toast('Cet acte ne peut pas se jouer ici.', 3000); setTimeout(() => V.suivant(), 1200); }
    }

    const V = window.VOYAGE.creer({
      hote: boite, nom: 'Le grand aquarium de nuit', boucle: true,
      tableaux: () => ACTES.map((a, i) => ({ id: 'acte' + i, titre: a.titre, sous: a.sous, etat: { a: i }, fondu: 4, maintien: a.duree - 4, style: 'velours' })),
      appliquer(etat, info) {
        const maintenant = performance.now(), dt = tPrec == null ? 0 : Math.min(0.1, (maintenant - tPrec) / 1000);
        tPrec = maintenant; horloge += dt;
        if (info.index !== courant) changer(info.index);
        if (!scene.s) return;
        fige = tActe > 0 && info.local === tActe;    // le voyage est en pause
        tActe = info.local;
        const a = scene.s.acte;
        if (!fige || epingle) {
          scene.avancer(dt);
          if (scene.s.inst) scene.s.inst.image(horloge, dt);
        } else if (scene.s.inst) scene.s.inst.image(horloge, 0);
        dessiner(dt);
        const bords = Math.max(0, 1 - info.local / 2.6, epingle ? 0 : 1 - (a.duree - info.local) / 2.4);
        voile.style.opacity = porte ? '0' : Math.min(1, Math.max(bords, a.voile && !epingle ? a.voile(scene.s.t) : 0)).toFixed(3);
      },
      surFin() { fermer(); }
    });
    const reveiller = () => { boite.classList.remove('repos'); clearTimeout(repos); repos = setTimeout(() => boite.classList.add('repos'), 7000); };
    ACTES.forEach((a, i) => {
      const b = el('button', 'lo-puce', ['I', 'II', 'III', 'IV', 'V', 'VI'][i], { type: 'button', 'aria-label': 'Acte ' + (i + 1) + ' : ' + a.titre, title: a.titre });
      b.addEventListener('click', () => { epingle = false; porte = false; punaise.setAttribute('aria-pressed', 'false'); courant = -1; V.pause(false); V.aller(i); });
      actes.appendChild(b);
    });
    const punaise = el('button', 'lo-puce lo-epingle', 'Épingler', { type: 'button', 'aria-pressed': 'false', title: 'Rester dans cet acte' });
    punaise.addEventListener('click', () => { epingle = !epingle; punaise.setAttribute('aria-pressed', String(epingle)); V.pause(epingle); });
    actes.appendChild(punaise);
    /* intervenir : toucher le monde ajoute quelque chose, à sa place */
    canvas.addEventListener('pointerdown', (e) => {
      reveiller();
      const s = scene.s;
      if (!s || s.inst || !s.acte.doigt || !s.camera || boite.classList.contains('neuf')) return;
      const r = canvas.getBoundingClientRect(), k = taille.W / r.width, mod = (v, n) => ((v % n) + n) % n;
      const x = mod(Math.floor(s.camera.centre[0] + ((e.clientX - r.left) * k - taille.W / 2) / s.camera.zoom), s.m.l);
      const y = mod(Math.floor(s.camera.centre[1] + ((e.clientY - r.top) * k - taille.H / 2) / s.camera.zoom), s.m.h);
      try { s.acte.doigt(s, x, y); } catch (x2) { console.warn(x2); }
    });
    boite.addEventListener('pointerdown', reveiller);
    window.addEventListener('resize', tailler);
    function fermer() {
      if (!enCours) return false;
      enCours = null; clearTimeout(repos); window.removeEventListener('resize', tailler);
      scene.vider(); V.detruire(); if (garde) garde.detruire(); boite.remove();
      const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
      app.endormir(false); app.E.reveiller();
      return true;
    }
    if (window.SOCLE && window.SOCLE.retour) window.SOCLE.retour.ajouter(fermer);
    garde = window.SOCLE && window.SOCLE.gardeGL ? window.SOCLE.gardeGL(canvas, {
      perdu() { scene.vider(); },
      restaure() { gl.getExtension('EXT_color_buffer_float'); courant = -1; }     // l'acte en cours se remonte à l'image suivante
    }) : null;
    tailler(); reveiller();
    V.demarrer(depuis || 0);
    enCours = {
      fermer, voyage: V, get scene() { return scene.s; }, get acte() { return courant; },
      /* essais : monter un acte et le porter à sa seconde t, sans attendre */
      porter(i, t) {
        V.pause(true); epingle = false; porte = true; V.aller(i); courant = i; tActe = -1;
        scene.monter(i, taille);
        for (let u = 0; u < t; u += 0.1) { scene.avancer(0.1); if (scene.s.inst) scene.s.inst.image(u, 0.1); }
        dessiner(0.05); voile.style.opacity = '0';
        return scene.s;
      },
      /* essais : continuer l'acte porté de t secondes, comme s'il s'était joué */
      poursuivre(t) {
        for (let u = 0; u < t; u += 0.1) { scene.avancer(0.1); if (scene.s.inst) scene.s.inst.image(scene.s.t, 0.1); }
        dessiner(0.05); voile.style.opacity = '0';
        return scene.s.t;
      }
    };
    return enCours;
  }

  /* l'instant contrôlé de chaque acte */
  function controle(i) {
    if (!enCours) return null;
    const a = ACTES[i], s = enCours.porter(i, a.instant.t);
    return { acte: i, titre: a.titre, t: a.instant.t, quoi: a.instant.quoi, ok: !!a.instant.ok(s) };
  }

  LO.spectacle = {
    lancer, controle, ACTES, duree: DUREE,
    resume: () => 'Six actes, ' + Math.round(DUREE / 60) + ' minutes, à regarder ou à toucher.',
    get enCours() { return enCours; }
  };
})(window.LO);
