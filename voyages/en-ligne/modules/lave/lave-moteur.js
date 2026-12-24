/* Voyages — briques/lave · le moteur : simulation en worker, rendu, cadrage, doigt, repli 2D
 *
 *   const m = LAVE.creer(hote, { scene: 'lampe', palette: 'astro', cadrage: 'entiere' });
 *   m.regler({ vue: 'chaleur' }); m.regler({ scene: 'boule' }); m.regler({ pause: true }); m.detruire();
 *
 * Scènes : 'lampe' (la lampe dans sa pièce, la cire vue à travers le verre), 'nappe' (la cire plein écran
 * posée en bas), 'boule' (une boule de cire autour d'un cœur chaud), 'psyche' (gouttes teintes en lumière
 * liquide). Une seule simulation à la fois : changer de scène abandonne la précédente dans le worker.
 *
 * Le moteur pose un canevas dans `hote` (qui doit avoir une taille) et tourne seul (requestAnimationFrame),
 * ou image par image si on lui passe { externe: true } et qu'on appelle m.image(maintenant, dtSimulé) :
 * c'est ce qui servira à l'adapter au contrat des machines de Fascinations (voir NOTES.md).
 *
 * Origines : le pilotage du worker, le mélange des deux derniers champs et la baisse de résolution
 * « tôt et au plus deux fois » viennent de @cesarvenzac/lava (lava.js, runner.js ; MIT) ; le filtre
 * One Euro du doigt et l'idée d'agir sur la cire à travers le verre viennent de la version V4 ; le
 * repli 2D par ellipses à rythmes premiers entre eux vient de la version V5. Le reste est écrit ici, dont
 * les trois scènes sans lampe (idée et noms repris de la version V4, technique différente : voir NOTES.md).
 */
(function () {
  'use strict';
  const G = window.LAVE_GEO;
  const R = window.LAVE_RENDU;

  /* ───────── couleurs ───────── */
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const L = (h) => hex(h).map(lin);
  // OKLCH → sRGB (les palettes amont sont données en OKLCH ; calculé ici pour ne dépendre d'aucun moteur CSS)
  function lch(Lr, C, h) {
    const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
    const l = (Lr + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (Lr - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (Lr - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const g = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((v) => Math.min(1, Math.max(0, g(v))));
  }
  const O = (Lr, C, h) => lch(Lr, C, h).map(lin);
  const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
  // métal : aluminium, laiton, cuivre (réflectances linéaires usuelles, un peu assombries pour le brossé)
  const ALU = [0.80, 0.80, 0.80], LAITON = [0.86, 0.68, 0.40], CUIVRE = [0.86, 0.52, 0.38], CHROME = [0.62, 0.62, 0.64];
  // Les lampes. wax : la cire ; hot : sa couleur chaude, mince et éclairée ; liquid : le liquide ; light :
  // la lumière de l'ampoule dans le liquide ; metal, wall, wood : la lampe et la pièce.
  const PALETTES = {
    astro: { nom: 'Astro', sous: 'cire rouge, liquide ambre', wax: L('#d8380a'), hot: L('#ffd27a'), liquid: L('#1c0900'), light: L('#a8560c'), metal: ALU, swatch: ['#ffcf6a', '#e0400a'] },
    ambre: { nom: 'Ambre', sous: 'cire orange, liquide prune', wax: O(0.58, 0.2, 38), hot: O(0.88, 0.15, 82), liquid: O(0.15, 0.06, 325), light: O(0.44, 0.19, 340), metal: ALU, swatch: ['#ff8a3c', '#5a1e5c'] },
    magenta: { nom: 'Magenta', sous: 'cire rose, liquide bleu nuit', wax: O(0.55, 0.24, 355), hot: O(0.86, 0.12, 30), liquid: O(0.14, 0.05, 270), light: O(0.42, 0.16, 265), metal: CHROME, swatch: ['#ff4d9a', '#1f2a6b'] },
    braise: { nom: 'Braise', sous: 'cire rubis, liquide cognac', wax: O(0.52, 0.2, 30), hot: O(0.86, 0.14, 65), liquid: O(0.14, 0.045, 25), light: O(0.36, 0.13, 32), metal: CUIVRE, swatch: ['#e04a2a', '#3a1208'] },
    fougere: { nom: 'Fougère', sous: 'cire verte, liquide pétrole', wax: O(0.7, 0.19, 138), hot: O(0.95, 0.15, 112), liquid: O(0.15, 0.04, 215), light: O(0.42, 0.09, 200), metal: LAITON, swatch: ['#7ad04a', '#0d3a44'] },
    violet: { nom: 'Violet', sous: 'cire mauve, liquide indigo', wax: O(0.52, 0.2, 302), hot: O(0.86, 0.1, 330), liquid: O(0.13, 0.035, 282), light: O(0.44, 0.12, 240), metal: ALU, swatch: ['#a35ad8', '#1a1640'] },
  };
  for (const p of Object.values(PALETTES)) {
    p.wall = [0.010, 0.0085, 0.0095];
    p.wood = [0.11, 0.055, 0.03];
    // vue « chaleur » : froid bleu, la cire, puis sa couleur chaude (amont : dots.js)
    p.dots = { cold: lch(0.6, 0.13, 250), mid: p.wax.map((v) => Math.pow(v, 1 / 2.2)), hot: p.hot.map((v) => Math.pow(v, 1 / 2.2)) };
  }
  // l'allure : réglages du rendu (amont : options.js), calés pour la lampe entière ou le gros plan
  const ALLURE = {
    entiere: { glow: 1.1, gloss: 1, haze: 0.7, heat: 1, aperture: 0.45, focus: 0, bloom: 0.4, exposure: 1.0, grain: 0.55, room: 1 },
    gros: { glow: 1.2, gloss: 1, haze: 1, heat: 1, aperture: 1, focus: 0, bloom: 1, exposure: 1.05, grain: 0.8, room: 1 },
    // [Voyages] les scènes sans lampe : pas de profondeur de champ pour la nappe (cuve mince, vue de près),
    // un peu pour la boule et la psyché ; plus de halo, rien autour
    nappe: { glow: 1.15, gloss: 1, haze: 0.6, heat: 1, aperture: 0, focus: 0, bloom: 0.75, exposure: 1.0, grain: 0.5, room: 1 },
    boule: { glow: 1.2, gloss: 1, haze: 0.9, heat: 1, aperture: 0.35, focus: 0, bloom: 0.9, exposure: 1.0, grain: 0.5, room: 1 },
    psyche: { glow: 0.95, gloss: 1.2, haze: 0.5, heat: 0, aperture: 0.2, focus: 0, bloom: 0.85, exposure: 1.0, grain: 0.6, room: 1 },
  };
  /* [Voyages] les scènes : la lampe (à travers son verre) et trois cuves vues de face, sans verre ni pièce.
     Une seule simulation tourne à la fois : changer de scène la remplace (la précédente est abandonnée). */
  const SCENES = {
    lampe: { mode: 0 },
    nappe: { mode: 1, outils: ['remuer', 'chauffer', 'refroidir', 'observer'], r: 0.08, tire: 40 },
    boule: { mode: 2, outils: ['remuer', 'chauffer', 'refroidir', 'observer'], r: 0.08, tire: 40 },
    psyche: { mode: 3, outils: ['remuer'], r: 0.1, tire: 30 },
  };
  let CUVES = null; // les cuves du noyau (largeur, profondeur, centre), lues une fois
  const cuves = () => CUVES || (CUVES = window.LAVE_NOYAU().MOODS);

  /* ───────── filtre One Euro (Casiez, Roussel et Vogel, CHI 2012), tel que la version V4 l'emploie ───────── */
  function unEuro(minCutoff, beta, dCutoff) {
    let x = null, dx = 0, t0 = null;
    const alpha = (c, dt) => 1 / (1 + 1 / (2 * Math.PI * c * dt));
    return {
      reset() { x = null; dx = 0; t0 = null; },
      filtre(v, t) {
        const dt = t0 === null ? 1 / 60 : Math.min(1, Math.max(1e-4, t - t0));
        t0 = t;
        if (x === null) { x = v; return v; }
        const d = (v - x) / dt;
        dx += (d - dx) * alpha(dCutoff, dt);
        x += (v - x) * alpha(minCutoff + beta * Math.abs(dx), dt);
        return x;
      },
    };
  }

  /* ───────── la simulation : un worker fait de la source du noyau, ou la page ───────── */
  function coureur(recevoir) {
    let worker = null, url = '', page = null, dernier = null, entendu = false, veille = 0;
    // un worker parti mais muet (bridé par la vue intégrée…) : passé 8 s sans rien, la simulation tourne dans la page
    const guetter = () => { clearTimeout(veille); if (worker && !entendu) veille = setTimeout(() => { if (entendu || !worker) return; if (document.hidden) guetter(); else versPage(); }, 8000); };
    const versPage = () => {
      if (worker) worker.terminate();
      worker = null;
      if (page) return;
      page = window.LAVE_NOYAU().loopOf(recevoir, 6);
      if (dernier) page.handle(dernier);
    };
    try {
      const src = '"use strict";\n' + window.LAVE_NOYAU.toString() +
        '\nconst N = LAVE_NOYAU(' + JSON.stringify(window.LAVE_WASM || '') + ');\nconst loop = N.loopOf((s) => postMessage(s, s.kind === "particles" ? [s.positions.buffer, s.colour.buffer, s.warmth.buffer] : [s.wax.buffer, s.heat.buffer, s.colonne.buffer]));\nonmessage = (e) => loop.handle(e.data);\n';
      url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = (e) => { entendu = true; recevoir(e.data); };
      worker.onerror = (e) => { if (e.preventDefault) e.preventDefault(); if (!entendu) versPage(); };
    } catch (e) { versPage(); }
    const envoyer = (m) => { if (page) page.handle(m); else if (worker) worker.postMessage(m); };
    return {
      demarrer(m) { dernier = m; envoyer(m); guetter(); },
      regler(m) { if (dernier) Object.assign(dernier, m); envoyer({ type: 'set', ...m }); },
      get dansLaPage() { return !!page; },
      detruire() { clearTimeout(veille); if (worker) worker.terminate(); if (page) page.stop(); if (url) URL.revokeObjectURL(url); },
    };
  }

  /* ───────── le moteur ───────── */
  const DEFAUT = { scene: 'lampe', palette: 'astro', cadrage: 'entiere', vue: 'cire', definition: 'fin', allumee: true, puissance: 1, vitesse: 1, decor: true, pause: false, outil: 'remuer', fond: [0.004, 0.0035, 0.005] };
  const JUGE = 90, LENT = 45, BAISSE = 0.8, BAISSES = 2;
  const CIRE_MAX = 800000, COMP_MAX = 2400000;

  function creer(hote, options) {
    const cfg = Object.assign({}, DEFAUT, options || {});
    const externe = !!cfg.externe;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'none' });
    hote.appendChild(canvas);
    let toile = canvas; // le canevas affiché (remplacé par un neuf au passage au repli 2D)
    let detruit = false, raf = 0, repli = null, rendu = null;
    let pret = false, etatRendu = 'waiting';
    // champs reçus : chacun dans l'emplacement où n'est pas le précédent ; l'image glisse de l'un à l'autre
    let champs = 0, recent = 1, arrive = 0, ecart = 1 / 20, temps = 0, cadence = 0, coeur = '';
    let derniersParticules = null;
    let qualite = 1, juges = 0, baisses = 0, ips = 60, avant = 0, index = 0;
    // juge commun (briques/qualite) : la définition du rendu baisse si les images viennent lentement, et REMONTE quand l'appareil respire ;
    // à pleine définition (qualite = 1) le rendu est celui d'avant. Sans la brique : l'ancien juge (deux baisses, jamais de retour).
    // Banc : cfg.banc = true laisse juger même sous automate (navigator.webdriver).
    const juge = window.QUALITE ? window.QUALITE.creer({ niveaux: ['unique'], cle: 'voyages-lave', echelleMin: BAISSE * BAISSE, pasEchelle: BAISSE,
      surChange(n, i) { if (!detruit && Math.abs(i.echelle - qualite) > 1e-6) { qualite = i.echelle; if (cam) cadrer(); } } }) : null;
    if (juge && juge.echelle !== 1 && !navigator.webdriver) qualite = juge.echelle;
    let allume = cfg.allumee ? 1 : 0; // lumière de l'ampoule, qui monte et descend en douceur
    let taille = { w: 1, h: 1, dpr: 1 };
    let cam = null;
    // [Voyages] la scène : sa cuve (mood du noyau) est choisie à chaque démarrage ; la nappe prend la cuve
    // étroite sur un écran en hauteur, la large sur un écran en largeur
    let mood = 'fin', amb = null, onde = null;
    const scene = () => SCENES[cfg.scene] || SCENES.lampe;
    const chaleur = () => cfg.vue === 'chaleur' && !scene().mode;
    function moodOf() {
      if (cfg.scene === 'nappe') return taille.w < taille.h ? 'nappe-etroite' : 'nappe-large';
      if (cfg.scene === 'boule' || cfg.scene === 'psyche') return cfg.scene;
      return cfg.definition;
    }
    const cuve = () => cuves()[mood] || cuves().leger;

    try { rendu = R.rendererFor(canvas, () => demander()); } catch (e) { rendu = null; }

    const run = coureur((s) => {
      if (detruit) return;
      const genre = chaleur() ? 'particles' : 'field';
      if (s.kind !== genre || (s.mood && s.mood !== mood)) return;
      amb = s.amb || null;
      const slot = recent === 0 ? 1 : 0;
      if (s.kind === 'field') {
        if (rendu) { rendu.upload(slot, s.wax, s.heat, s.dims, s.colonne); if (!champs) rendu.upload(recent, s.wax, s.heat, s.dims, s.colonne); }
      } else {
        derniersParticules = s;
        if (rendu) { if (!champs) rendu.uploadDots(recent, s); rendu.uploadDots(slot, s); }
      }
      const t = performance.now();
      if (champs) ecart = Math.max(0.02, Math.min(0.5, (t - arrive) / 1000));
      arrive = t; recent = slot; champs++;
      temps = s.time; cadence = s.rate; coeur = s.coeur || 'js';
      demander();
    });
    const vivante = () => !detruit && !repli && !document.hidden && !cfg.pause;
    let enMarche = vivante();
    function demarrer() {
      champs = 0; amb = null; onde = null;
      enMarche = vivante();
      mood = moodOf();
      const chaud = window.LAVE_CHAUD && window.LAVE_CHAUD[mood];
      run.demarrer({ type: 'start', mood, warm: chaud || null, speed: cfg.vitesse, running: enMarche, view: chaleur() ? 'warmth' : 'wax', power: cfg.allumee ? cfg.puissance : 0 });
    }
    /* cadrage : la lampe entière posée sur la table, ou le verre plein cadre */
    function cadrer() {
      const { w, h, dpr } = taille;
      const cw = Math.max(1, Math.round(w * dpr * qualite)), ch = Math.max(1, Math.round(h * dpr * qualite));
      const k = cw / w; // pixels de rendu par pixel CSS
      const v = cfg.vue_cadre || { x0: 0, x1: w, y0: 0, y1: h };
      const vw = (v.x1 - v.x0) * k, vh = (v.y1 - v.y0) * k, vx = v.x0 * k, vyBas = (h - v.y1) * k;
      let scale, ox, oy;
      const md = scene().mode;
      if (md) {
        // [Voyages] la cuve vue de face. La nappe remplit l'écran, posée sur son bord bas (un peu des côtés
        // et, au besoin, du haut tombent hors champ, ce qui cache les parois) ; la boule et la psyché sont
        // centrées et tiennent dans l'écran.
        const C = cuve(), W = C.width;
        if (md === 1) {
          const m = 0.025 * W;
          scale = Math.max(vh / 1, vw / (W - 2 * m));
          ox = vx + vw / 2 - (W / 2) * scale;
          oy = vyBas;
        } else {
          scale = Math.min(vw, vh) / (md === 2 ? 0.86 : 0.82);
          ox = vx + vw / 2 - C.centre[0] * scale;
          oy = vyBas + vh / 2 - C.centre[1] * scale;
        }
        cam = { ox, oy, scale, k, cw, ch };
        const x0 = Math.max(0, -ox / scale), x1 = Math.min(W, (cw - ox) / scale);
        const y0 = Math.max(0, -oy / scale), y1 = Math.min(1, (ch - oy) / scale);
        cam.box = [x0, y0, Math.max(x1, x0 + 1e-3), Math.max(y1, y0 + 1e-3)];
        // psyché : toute la cuve, même hors champ, pour que les reflets tournés aient une source
        if (md === 3) cam.box = [0, 0, W, 1];
      } else if (cfg.cadrage === 'gros') {
        scale = Math.min(vh / ((G.fluid1 - G.fluid0) * 1.04), vw / (G.irMax * 2 * 0.9));
        ox = vx + vw / 2;
        oy = vyBas + vh / 2 - ((G.fluid0 + G.fluid1) / 2) * scale;
      } else {
        scale = Math.min((vh * 0.8) / G.cap1, (vw * 0.9) / 0.9);
        ox = vx + vw / 2;
        oy = vyBas + vh * 0.12;
      }
      if (!md) {
        cam = { ox, oy, scale, k, cw, ch };
        // l'image de cire couvre l'intérieur du verre, coupé à l'écran
        const x0 = Math.max(-G.irMax, (0 - ox) / scale), x1 = Math.min(G.irMax, (cw - ox) / scale);
        const y0 = Math.max(G.fluid0, (0 - oy) / scale), y1 = Math.min(G.fluid1, (ch - oy) / scale);
        cam.box = [x0, y0, Math.max(x1, x0 + 1e-3), Math.max(y1, y0 + 1e-3)];
      }
      let ww = Math.max(2, (cam.box[2] - cam.box[0]) * scale), wh = Math.max(2, (cam.box[3] - cam.box[1]) * scale);
      const f = Math.min(1, Math.sqrt(CIRE_MAX / (ww * wh)));
      cam.ww = Math.max(2, Math.round(ww * f)); cam.wh = Math.max(2, Math.round(wh * f));
      if (rendu) rendu.size(cw, ch, cam.ww, cam.wh);
      else if (repli) { toile.width = cw; toile.height = ch; }
    }
    function mesurer() {
      const r = hote.getBoundingClientRect();
      let dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      if (w * h * dpr * dpr > COMP_MAX) dpr = Math.sqrt(COMP_MAX / (w * h));
      const avant = taille;
      taille = { w, h, dpr };
      // [Voyages] la nappe change de cuve quand l'écran passe de la hauteur à la largeur
      if (cfg.scene === 'nappe' && (avant.w < avant.h) !== (w < h) && moodOf() !== mood) demarrer();
      cadrer();
      demander();
    }
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(mesurer) : null;
    if (ro) ro.observe(hote); else window.addEventListener('resize', mesurer);
    { const r0 = hote.getBoundingClientRect(); taille = { w: Math.max(1, Math.round(r0.width)), h: Math.max(1, Math.round(r0.height)), dpr: 1 }; }
    demarrer();
    mesurer();
    if (!rendu || !rendu.gl) passerAuRepli('WebGL2 indisponible');

    function suivre() {
      const v = vivante();
      if (v !== enMarche) { enMarche = v; run.regler({ running: v }); }
    }
    const onVis = () => { suivre(); demander(); };
    document.addEventListener('visibilitychange', onVis);

    /* le regard : une image */
    function dessiner(now) {
      if (repli) { repli.image(now); if (!pret) { pret = true; if (cfg.quandPret) cfg.quandPret(); } return; }
      etatRendu = rendu.poll();
      if (etatRendu === 'unavailable') { passerAuRepli('rendu indisponible'); return; }
      if (etatRendu !== 'ready' || !champs) return;
      const vers = Math.min(1, (now - arrive) / 1000 / ecart);
      const P = PALETTES[cfg.palette] || PALETTES.astro;
      const md = scene().mode;
      const A = md ? ALLURE[cfg.scene] : ALLURE[cfg.cadrage] || ALLURE.entiere;
      const look = Object.assign({}, A, P, { plain: cfg.fond });
      const C = cuve();
      rendu.draw({
        cam, waxBox: cam.box, look, view: chaleur() ? 'chaleur' : 'cire', decor: md ? false : cfg.decor, on: 0.04 + 0.96 * allume,
        blend: recent === 1 ? vers : 1 - vers, time: now / 1000, index,
        dotSize: Math.max(1.5, 0.006 * cam.scale * 0.55), crossover: C.crossover,
        mode: md, centre: C.centre, trip: amb,
        onde: onde ? [onde.x, onde.y, (now - onde.t0) / 1000, onde.e] : null,
      });
      if (!pret) { pret = true; if (cfg.quandPret) cfg.quandPret(); }
    }
    function image(now, dtSim) {
      if (detruit) return;
      index++;
      const rawDt = avant ? (now - avant) / 1000 : 0, dt = Math.min(0.1, rawDt);
      avant = now;
      if (externe && dtSim !== undefined) {
        // piloté de l'extérieur : la simulation suit le temps qu'on lui donne
        const marche = dtSim > 0 && !document.hidden;
        if (dt > 0) {
          const v = Math.max(0, Math.min(8, dtSim / dt));
          if (Math.abs(v - cfg.vitesse) > 0.02) { cfg.vitesse = v; run.regler({ speed: v }); }
        }
        if (marche !== enMarche) { enMarche = marche; run.regler({ running: marche }); }
      } else suivre();
      allume += ((cfg.allumee ? 1 : 0) - allume) * Math.min(1, dt * 1.6);
      if (dt > 0 && enMarche && pret) {
        ips += (1 / dt - ips) * 0.05;
        // plus petit, tôt et au plus deux fois, si les images viennent lentement : jamais en pleine contemplation
        if (juge) { if (!navigator.webdriver || cfg.banc) juge.mesurer(rawDt); }
        else if (++juges === JUGE && baisses < BAISSES && ips < LENT && !navigator.webdriver) {
          qualite *= BAISSE; baisses++; juges = 0; cadrer();
        }
      }
      if (doigt.actif) envoyerDoigt(now);
      dessiner(now);
    }
    function boucle(now) {
      raf = 0;
      if (detruit) return;
      image(now);
      const encore = !repli ? (enMarche || (champs && (now - arrive) / 1000 < ecart * 1.2) || etatRendu !== 'ready') : !cfg.pause;
      if (encore && !document.hidden) raf = requestAnimationFrame(boucle);
    }
    function demander() { if (!externe && !raf && !detruit) raf = requestAnimationFrame(boucle); }

    /* ───────── le doigt ───────── */
    const fx = unEuro(2.4, 0.42, 1), fy = unEuro(2.4, 0.42, 1);
    const doigt = { actif: false, x: 0, y: 0, px: null, py: null, t: 0, file: [] };   // file : les points reçus depuis la dernière image (évènements groupés)
    // pixel CSS → monde (axe de la lampe, hauteur)
    function versMonde(x, y) {
      const k = cam.k;
      return { X: (x * k - cam.ox) / cam.scale, Y: ((taille.h - y) * k - cam.oy) / cam.scale };
    }
    function versCuve(x, y) {
      const m = versMonde(x, y);
      if (scene().mode) {
        // [Voyages] sans verre : le monde est la cuve
        const W = cuve().width;
        return m.X >= 0 && m.X <= W && m.Y >= 0 && m.Y <= 1 ? { x: m.X, y: m.Y } : null;
      }
      return G.versCuve(m.X, m.Y);
    }
    const outilDe = () => { const o = scene().outils; return o && !o.includes(cfg.outil) ? o[0] : cfg.outil; };
    function envoyerDoigt(now) {
      const t = now / 1000;
      // les points intermédiaires reçus depuis la dernière image : filtrés dans l'ordre, à leur heure, avant le point d'arrivée
      let chem = null;
      if (doigt.file.length) {
        chem = [];
        for (const q of doigt.file) {
          const tq = Math.min(t, Math.max(q.t / 1000, doigt.t));
          const cq = versCuve(fx.filtre(q.x, tq), fy.filtre(q.y, tq));
          if (cq) chem.push(cq.x, cq.y);
        }
        doigt.file = [];
      }
      const X = fx.filtre(doigt.x, t), Y = fy.filtre(doigt.y, t);
      const c = versCuve(X, Y);
      if (!c) { run.regler({ touch: null }); doigt.px = null; return; }
      let vx = 0, vy = 0;
      if (doigt.px !== null && t > doigt.t) { const d = Math.max(1 / 120, t - doigt.t); vx = (c.x - doigt.px) / d; vy = (c.y - doigt.py) / d; }
      doigt.px = c.x; doigt.py = c.y; doigt.t = t;
      // un geste vif entraîne la cire 11 % plus fort (le filtre et le tracé réparti l'avaient adouci) ; un geste lent ne change pas
      const vif = 1 + 0.11 * Math.max(0, Math.min(1, (Math.hypot(vx, vy) - 0.2) / 0.4));
      const vmax = 0.6 * vif;
      const outil = outilDe() === 'observer' ? null : outilDe();
      if (!outil) return;
      if (onde && scene().mode === 3) { onde.x = c.x; onde.y = c.y; }
      run.regler({ touch: { x: c.x, y: c.y, r: scene().r || 0.07, vx: Math.max(-vmax, Math.min(vmax, vx * 0.8 * vif)), vy: Math.max(-vmax, Math.min(vmax, vy * 0.8 * vif)), mode: outil, k: 5, tire: scene().tire || 0, chemin: chem && chem.length ? chem : undefined } });
    }
    // [Voyages] lire dans une cuve sans verre : la cire sous le doigt, la plus proche du regard
    function lireCuve(x, y) {
      const c = versCuve(x, y), md = scene().mode;
      if (!c) return null;
      const h = rendu && rendu.held(recent), C = cuve();
      const tLiq = md === 2 ? null : 46 + (38 - 46) * Math.min(1, Math.max(0, c.y));
      const liq = { nom: 'Liquide', role: md === 2 ? 'chaud près du cœur, frais au loin' : Math.round(tLiq) + ' °C · plus chaud en bas' };
      if (!h) return liq;
      const [gx, gy, gz] = h.dims;
      const i = Math.min(gx - 1, Math.max(0, Math.floor((c.x / C.width) * gx))), j = Math.min(gy - 1, Math.max(0, Math.floor(c.y * gy)));
      for (let k = gz - 1; k >= 0; k--) {
        const a = i + gx * (j + gy * k);
        if (h.wax[a] > 127) {
          const T = 20 + (50 * h.heat[a]) / 255, cross = C.crossover;
          const sens = md === 2
            ? (T > cross ? 'plus légère que le liquide : s’éloigne du cœur' : 'plus lourde : retombe vers le cœur')
            : c.y < 0.12 && T < cross ? 'repose au fond' : T > cross ? 'plus légère que le liquide : monte' : 'plus lourde que le liquide : descend';
          return { nom: 'Cire', role: Math.round(T) + ' °C · ' + sens, T };
        }
      }
      return liq;
    }
    function lire(x, y) {
      if (scene().mode) return lireCuve(x, y);
      const m = versMonde(x, y);
      const yt = (m.Y - G.fluid0) / (G.fluid1 - G.fluid0);
      if (m.Y > G.cap0 && m.Y < G.cap1 + 0.05 && Math.abs(m.X) < G.capR(Math.min(m.Y, G.cap1)) + 0.02) return { nom: 'Chapeau', role: 'métal tourné' };
      if (m.Y < G.baseTop && m.Y > -0.02 && Math.abs(m.X) < G.baseR(Math.max(0, m.Y)) + 0.02) return { nom: 'Socle', role: 'ampoule de 25 à 40 W, sous le verre' };
      const c = G.versCuve(m.X, m.Y);
      if (!c) return Math.abs(m.X) < G.glassR(Math.min(Math.max(m.Y, G.glass0), G.glass1)) && m.Y > G.glass0 && m.Y < G.glass1 ? { nom: 'Verre', role: 'paroi de la bouteille' } : null;
      const h = rendu && rendu.held(recent);
      const tLiq = 46 + (38 - 46) * Math.min(1, Math.max(0, yt));
      if (!h) return { nom: 'Liquide', role: Math.round(tLiq) + ' °C' };
      const [gx, gy, gz] = h.dims;
      const i = Math.min(gx - 1, Math.max(0, Math.floor((c.x / R.BOX[0]) * gx))), j = Math.min(gy - 1, Math.max(0, Math.floor(c.y * gy)));
      for (let k = gz - 1; k >= 0; k--) {
        const a = i + gx * (j + gy * k);
        if (h.wax[a] > 127) {
          const T = 20 + (50 * h.heat[a]) / 255, cross = cfg.definition === 'leger' ? 49.2 : 50;
          const sens = yt < 0.1 && T < cross ? 'repose au fond' : T > cross ? 'plus légère que le liquide : monte' : 'plus lourde que le liquide : descend';
          return { nom: 'Cire', role: Math.round(T) + ' °C · ' + sens, T };
        }
      }
      return { nom: 'Liquide', role: Math.round(tLiq) + ' °C · plus chaud en bas, plus frais en haut' };
    }
    // ex (facultatif) : { avant: [{ x, y, t }] les points intermédiaires reçus depuis le dernier évènement (t : leur heure en ms)}
    function pointeur(type, x, y, ex) {
      if (!cam) return null;
      const o = outilDe();
      if (type === 'bas') {
        doigt.actif = o !== 'observer'; doigt.x = x; doigt.y = y; doigt.px = null; doigt.file = []; fx.reset(); fy.reset();
        // psyché : le doigt posé lance une onde de couleur
        if (scene().mode === 3) { const c = versCuve(x, y); if (c) onde = { x: c.x, y: c.y, t0: performance.now(), e: 1 }; }
        return o === 'observer' ? lire(x, y) : null;
      }
      if (type === 'bouge') {
        if (ex && ex.avant && doigt.actif) { for (const q of ex.avant) doigt.file.push(q); if (doigt.file.length > 8) doigt.file.splice(0, doigt.file.length - 8); }
        doigt.x = x; doigt.y = y; return null;
      }
      if (doigt.actif && scene().mode === 3 && onde) onde = { x: onde.x, y: onde.y, t0: performance.now(), e: 0.85 };
      doigt.actif = false; run.regler({ touch: null });
      return null;
    }

    /* ───────── repli 2D (sans WebGL2) ───────── */
    function passerAuRepli(pourquoi) {
      if (repli) return;
      console.info('Lampe à lave : rendu simplifié (' + pourquoi + ')');
      if (rendu) { try { rendu.destroy(); } catch (e) { /* rien */ } rendu = null; }
      // un canevas neuf : celui-ci porte peut-être déjà un contexte WebGL
      const c2 = canvas.cloneNode();
      canvas.replaceWith(c2);
      toile = c2;
      repli = repli2D(c2, cfg, () => cam);
      suivre(); // la simulation 3D ne sert plus : arrêtée
      if (cam) cadrer();
      demander();
    }

    function regler(o) {
      const av = Object.assign({}, cfg);
      Object.assign(cfg, o);
      if (cfg.scene !== av.scene || moodOf() !== mood) demarrer();
      else {
        if (cfg.vitesse !== av.vitesse) run.regler({ speed: cfg.vitesse });
        if (cfg.vue !== av.vue) { champs = 0; run.regler({ view: chaleur() ? 'warmth' : 'wax' }); }
        if (cfg.allumee !== av.allumee || cfg.puissance !== av.puissance) run.regler({ power: cfg.allumee ? cfg.puissance : 0 });
      }
      if (cfg.cadrage !== av.cadrage || cfg.vue_cadre !== av.vue_cadre || cfg.scene !== av.scene) cadrer();
      suivre();
      demander();
    }

    return {
      get canvas() { return toile; },
      // [Lot 5] photo de la scène seule : on redessine l'état courant puis on copie le canevas dans la même tâche
      // (le tampon WebGL n'est pas gardé) ; les commandes sont des éléments HTML, elles n'y sont jamais
      photo() {
        if (detruit || !pret) return Promise.resolve(null);
        dessiner(performance.now());
        const c = document.createElement('canvas'); c.width = toile.width; c.height = toile.height;
        c.getContext('2d').drawImage(toile, 0, 0);
        return Promise.resolve(c);
      },
      image,
      regler,
      pointeur,
      lire,
      recommencer() { demarrer(); demander(); },
      get reglages() { return Object.assign({}, cfg); },
      // pour les essais : le cadrage (pixels de rendu) et le dernier champ reçu
      get sonde() { return { cam: cam && { ox: cam.ox, oy: cam.oy, scale: cam.scale, k: cam.k }, h: taille.h, champ: rendu && rendu.held(recent), boite: rendu && rendu.boite }; },
      get etat() { return { scene: cfg.scene, mood, ambiance: amb, temps, cadence, coeur, ips: Math.round(ips), qualite, juge: juge ? juge.stats() : null, repli: !!repli, pret, dansLaPage: run.dansLaPage, cire: cam ? [cam.ww, cam.wh] : null, image: cam ? [cam.cw, cam.ch] : null }; },
      detruire() {
        if (detruit) return;
        detruit = true;
        if (raf) cancelAnimationFrame(raf);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', mesurer);
        document.removeEventListener('visibilitychange', onVis);
        if (juge) juge.detruire();
        run.detruire();
        if (rendu) rendu.destroy();
        toile.remove();
      },
    };
  }

  /* Le repli 2D : la lampe dessinée au canevas, la cire en ellipses fondues qui montent et descendent à des
     rythmes différents (V5) — une approximation périodique, signalée comme telle, seulement sans WebGL2. */
  function repli2D(canvas, cfg, camOf) {
    const ctx = canvas.getContext('2d');
    let t0 = null;
    const css = (c) => toHex(c.map((v) => Math.pow(Math.min(1, v), 1 / 2.2)));
    return {
      image(now) {
        const cam = camOf(); if (!cam || !ctx) return;
        if (t0 === null) t0 = now;
        const t = ((now - t0) / 1000) * (cfg.pause ? 0 : cfg.vitesse) + 26;
        const P = PALETTES[cfg.palette] || PALETTES.astro;
        const W = canvas.width, H = canvas.height, s = cam.scale;
        const sx = (X) => cam.ox + X * s, sy = (Y) => H - (cam.oy + Y * s);
        ctx.fillStyle = cfg.decor ? '#0b0709' : css(cfg.fond); ctx.fillRect(0, 0, W, H);
        const lum = css(P.light.map((v) => v * 3));
        const halo = ctx.createRadialGradient(sx(0), sy(1.6), 0, sx(0), sy(1.6), s * 1.6);
        halo.addColorStop(0, lum + '55'); halo.addColorStop(1, lum + '00');
        ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
        // le verre
        const path = new Path2D();
        for (let y = G.fluid0; y <= G.fluid1; y += 0.02) path.lineTo(sx(G.glassIR(y)), sy(y));
        for (let y = G.fluid1; y >= G.fluid0; y -= 0.02) path.lineTo(sx(-G.glassIR(y)), sy(y));
        path.closePath();
        ctx.save(); ctx.clip(path);
        const liq = ctx.createLinearGradient(0, sy(G.fluid0), 0, sy(G.fluid1));
        liq.addColorStop(0, css(P.light.map((v) => v * 2.2))); liq.addColorStop(1, css(P.liquid.map((v) => v * 2)));
        ctx.fillStyle = liq; ctx.fillRect(0, 0, W, H);
        const wax = css(P.wax.map((v) => v * 1.6)), hot = css(P.hot);
        ctx.filter = 'blur(' + Math.max(1, s * 0.012) + 'px)';
        for (let i = 0; i < 7; i++) {
          const ph = t / (58 + i * 8.7) + i * 0.197;
          const yy = G.fluid0 + 0.12 + 0.62 * (1 - Math.cos(ph * Math.PI * 2)) * 0.5 * (G.fluid1 - G.fluid0 - 0.2) / 0.62;
          const r = (i < 3 ? 0.13 + i * 0.02 : 0.05 + i * 0.006);
          const st = 1 + 0.27 * Math.sin(ph * Math.PI * 4 + i);
          const xx = Math.sin(ph * Math.PI * 2.17 + i) * (G.glassIR(yy) - r) * 0.7;
          const g = ctx.createRadialGradient(sx(xx), sy(yy - r * 0.4), r * s * 0.1, sx(xx), sy(yy), r * s * 1.3);
          g.addColorStop(0, hot); g.addColorStop(0.55, wax); g.addColorStop(1, css(P.wax.map((v) => v * 0.5)));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.ellipse(sx(xx), sy(yy), (r * s) / Math.sqrt(st), r * s * st, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = wax; ctx.fillRect(0, sy(G.fluid0 + 0.07), W, H);
        ctx.filter = 'none';
        ctx.restore();
        // le métal
        const metal = (y0, y1, rf) => {
          const g = ctx.createLinearGradient(sx(-0.42), 0, sx(0.42), 0);
          g.addColorStop(0, '#1d1d22'); g.addColorStop(0.3, '#9a9aa4'); g.addColorStop(0.42, '#e6e6ee'); g.addColorStop(0.62, '#55555e'); g.addColorStop(1, '#141418');
          ctx.fillStyle = g; ctx.beginPath();
          for (let y = y0; y <= y1; y += 0.01) ctx.lineTo(sx(rf(y)), sy(y));
          for (let y = y1; y >= y0; y -= 0.01) ctx.lineTo(sx(-rf(y)), sy(y));
          ctx.fill();
        };
        metal(0, G.baseTop, G.baseR); metal(G.cap0, G.cap1, G.capR);
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = Math.round(11 * cam.k) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.fillText('Rendu simplifié : WebGL2 indisponible', W / 2, H - 92 * cam.k); ctx.textAlign = 'start';
      },
    };
  }

  window.LAVE = { creer, PALETTES, ALLURE, SCENES, unEuro };
})();
