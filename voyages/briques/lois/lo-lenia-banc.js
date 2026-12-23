/* L'Aquarium des lois minuscules · banc « menagerie » (LO.bancs.menagerie), voir CONTRAT.md §5.
   Un moteur Lenia, sa matière de verre, une caméra qui suit une forme sans jamais la toucher, et les gestes. */
(function (LO) {
  'use strict';
  const mod = (a, n) => ((a % n) + n) % n, pres = (d, n) => d - n * Math.round(d / n), borne = (v, a, b) => Math.max(a, Math.min(b, v));

  const DEPARTS = [
    { id: 'raie', nom: 'Une raie, seule', phrase: 'Elle nage dans l’eau noire, et sa queue ondule. Personne n’a dessiné la raie.', especes: ['raie'], poses: [[0, 0.5, 0.5, -2.05]], large: 10.6, suivre: true },
    // un seul être par loi : dans une même couche, deux êtres finissent par se heurter, et le choc remplit parfois toute la cuve
    { id: 'quatre', nom: 'Quatre lois, une seule eau', phrase: 'Chaque espèce obéit à sa propre loi. Elles se croisent sans se sentir.', especes: ['raie', 'papillon', 'croissant', 'carapace'], R: 15, poses: [[0, 0.5, 0.6, -1.9], [1, 0.74, 0.34, -0.9], [2, 0.26, 0.36, -2.2], [3, 0.3, 0.86, -1.3]], large: 17 },
    { id: 'cuve', nom: 'La cuve vivante', phrase: 'Six espèces, six lois, six profondeurs d’une même eau. Elles se croisent et ne se heurtent jamais.', especes: ['raie', 'papillon', 'orbium', 'croissant', 'carapace', 'eventail'], R: 15, cuve: [256, 256], groupe: true, poses: [[0, 0.5, 0.6, -1.9], [1, 0.74, 0.28, -0.9], [2, 0.2, 0.62, -0.4], [3, 0.3, 0.3, -2.2], [4, 0.3, 0.9, -1.3], [5, 0.76, 0.88, -1.75]], large: 12.6 },
    { id: 'rencontre', nom: 'Les rencontres', phrase: 'Cinq orbiums sous une même loi. Quand deux se touchent, ils se dévient, se soudent, ou s’éteignent.', especes: ['orbium'], R: 15, chauffe: 40, poses: [[0, 0.5, 0.86, -1.57], [0, 0.2, 0.62, -0.5], [0, 0.82, 0.5, -2.6], [0, 0.3, 0.26, 1.2], [0, 0.75, 0.12, 2.3]], large: 15.5 },
    { id: 'choc', nom: 'Le choc', phrase: 'Deux croissants se heurtent. Leur loi ne sait plus s’arrêter : un labyrinthe pousse jusqu’à remplir l’eau.', especes: ['croissant'], R: 15, chauffe: 40, poses: [[0, 0.5, 0.68, -1.57], [0, 0.55, 0.34, 1.57]], large: 14 },
    { id: 'eventail', nom: 'L’éventail', especes: ['eventail'], poses: [[0, 0.5, 0.5, -1.4]], large: 8.4, suivre: true },
    { id: 'orbium', nom: 'L’orbium', especes: ['orbium'], poses: [[0, 0.5, 0.5, -2.1]], large: 5.6, suivre: true },
    { id: 'papillon', nom: 'Le papillon', especes: ['papillon'], poses: [[0, 0.5, 0.5, -1.9]], large: 6.4, suivre: true },
    { id: 'peigne', nom: 'Le peigne', especes: ['peigne'], poses: [[0, 0.5, 0.5, -1.5]], large: 9, suivre: true },
    { id: 'carapace', nom: 'La carapace', especes: ['carapace'], poses: [[0, 0.5, 0.5, -1.7]], large: 8.6, suivre: true },
    { id: 'croissant', nom: 'Le croissant', especes: ['croissant'], poses: [[0, 0.5, 0.5, -2]], large: 5.4, suivre: true },
    { id: 'anneau', nom: 'L’anneau qui respire', especes: ['anneau'], poses: [[0, 0.5, 0.5]], large: 7.2 },
    { id: 'roue', nom: 'La roue', especes: ['roue'], poses: [[0, 0.5, 0.5]], large: 4.6 },
    { id: 'spirale', nom: 'La spirale', especes: ['spirale'], poses: [[0, 0.5, 0.5]], large: 6 },
    { id: 'etoile', nom: 'L’étoile', especes: ['etoile'], poses: [[0, 0.5, 0.5]], large: 5.2, suivre: true },
  ];
  const ICONES = {
    regarder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    deposer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 9c3-3 6-3 9 0 3-3 6-3 9 0-3 5-6 6-9 6s-6-1-9-6Zm9 6v6"/></svg>',
    matiere: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3s6 6.7 6 11a6 6 0 0 1-12 0c0-4.3 6-11 6-11Z"/></svg>',
    greffon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="9" stroke-dasharray="2.6 2.6"/></svg>',
    avant: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 5v5h5M4.6 10A8 8 0 1 1 4 14"/></svg>',
    gomme: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m8 19-4-4 10-10 6 6-8 8H8Zm0 0h12M9 10l6 6"/></svg>',
  };

  function creer(hote, ctx) {
    const toile = ctx.noyau.toile(hote), canvas = toile.canvas;
    canvas.style.touchAction = 'none';
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) { hote.textContent = 'Cet appareil ne sait pas dessiner l’aquarium (WebGL 2 absent).'; return null; }
    const C = LO.noyau.vgl(gl), ME = LO.matieres.lenia;
    let cssL = Math.max(1, hote.clientWidth || 390), cssH = Math.max(1, hote.clientHeight || 844), k = 1, W = 2, H = 2;
    const paysage = cssL > cssH;
    let m = LO.moteurs.lenia.creer(gl, { l: paysage ? 512 : 256, h: paysage ? 256 : 512, lois: LO.especes.loi('raie') });
    let r = ME.creer(gl), perdu = false, secours = null;
    let vue = { cx: 128, cy: 128, zoom: 2 }, style = 'gelee', vitesse = 24, plancton = 1, enPause = false, actif = true, reste = 0, temps = 0, noms = ['raie'];
    let pret = false, outil = 'regarder', aPoser = 'raie', pinceau = 9, densite = 0.5, suivre = true, cible = null, attente = 0, depart = 'raie', demande = 0, avant = null, alerte = null, prevenu = false, greffe = null, labo = null, bague = null, etale = false, groupe = false;

    /* ── la petite carte des êtres : le champ réduit de seize fois, relu sans attendre le GPU ── */
    let carte = null, etres = [];
    function monterCarte() {
      const l = m.l >> 2, h = m.h >> 2;
      carte = { l, h, pl: m.canaux > 4 ? 2 : 1, c: C.cible(l * (m.canaux > 4 ? 2 : 1), h, { format: 'rgba8', filtre: 'proche' }), pbo: gl.createBuffer(), attend: null, v: new Uint8Array(l * h * 4 * (m.canaux > 4 ? 2 : 1)), gen: -99 };
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, carte.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, carte.v.length, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      carte.P = C.programme(null, `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D u0, u1, u2, u3;
void main(){ o = vec4(textureLod(u0, vUv, 1.).x, textureLod(u1, vUv, 1.).x, textureLod(u2, vUv, 1.).x, textureLod(u3, vUv, 1.).x); }`, 'carte');
    }
    function relever() {
      if (!carte || carte.l !== m.l >> 2 || carte.h !== m.h >> 2 || carte.pl !== (m.canaux > 4 ? 2 : 1)) { if (carte) { C.liberer(carte.c); C.liberer(carte.P); gl.deleteBuffer(carte.pbo); } monterCarte(); }
      if (carte.attend) {
        const s = gl.clientWaitSync(carte.attend, 0, 0);
        if (s === gl.TIMEOUT_EXPIRED && performance.now() - carte.quand < 3000) return; gl.deleteSync(carte.attend); carte.attend = null;   // jamais signalée : on refait le relevé
        if (s !== gl.WAIT_FAILED && s !== gl.TIMEOUT_EXPIRED) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, carte.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, carte.v); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); etres = compter(); }
      }
      if (Math.abs(m.generation - carte.gen) < 3 || !r.champ(0)) return;
      carte.gen = m.generation; const n = m.canaux, ch = (i) => r.champ(i < n ? i : 0);
      for (let q = 0; q < carte.pl; q++) C.passe(carte.P, carte.c, { u0: ch(q * 4), u1: ch(q * 4 + 1), u2: ch(q * 4 + 2), u3: ch(q * 4 + 3) }, { vue: [q * carte.l, 0, carte.l, carte.h] });
      gl.bindFramebuffer(gl.FRAMEBUFFER, carte.c.f); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, carte.pbo); gl.readPixels(0, 0, carte.l * carte.pl, carte.h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      carte.attend = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); carte.quand = performance.now(); gl.flush();
    }
    /* taches réunies quand elles se touchent à deux cases près : une forme ajourée compte pour une */
    function compter() {
      const { l, h, pl } = carte, n = Math.min(8, m.canaux), res = [], pile = [];
      for (let c = 0; c < n; c++) {
        const vu = new Uint8Array(l * h), v = new Uint8Array(l * h); for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) v[y * l + x] = carte.v[(y * l * pl + x + (c >> 2) * l) * 4 + (c & 3)];
        for (let i = 0; i < l * h; i++) {
          if (vu[i] || v[i] < 14) continue;
          let s = 0, sx = 0, sy = 0, sr = 0; const x0 = i % l, y0 = (i / l) | 0; vu[i] = 1; pile.push(i);
          while (pile.length) {
            const j = pile.pop(), x = j % l, y = (j / l) | 0, p = v[j], dx = pres(x - x0, l), dy = pres(y - y0, h); s += p; sx += p * dx; sy += p * dy; sr += p * (dx * dx + dy * dy);
            for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = mod(y + b, h) * l + mod(x + a, l); if (!vu[q] && v[q] >= 14) { vu[q] = 1; pile.push(q); } }
          }
          const mx = sx / s, my = sy / s;
          if (s > 60) res.push({ canal: c, x: mod((x0 + mx + 0.5) * 4, m.l), y: mod((y0 + my + 0.5) * 4, m.h), masse: s * 16 / 255, rayon: 4 * Math.sqrt(Math.max(0, sr / s - mx * mx - my * my)) });
        }
      }
      return res;
    }

    /* ── cadrage ── */
    // la cuve n'est montrée qu'une fois : au-delà de ses bords l'eau s'assombrit (la matière reçoit `unique`), on peut donc voir un peu plus large qu'elle
    const zoomMin = () => { const a = cssL / m.l, b = cssH / m.h; return Math.max(Math.min(a, b), 0.45 * Math.max(a, b)); }, zoomMax = () => Math.max(zoomMin() * 1.5, 26);
    const recadrer = () => { vue.zoom = borne(vue.zoom, zoomMin(), zoomMax()); vue.cx = mod(vue.cx, m.l); vue.cy = mod(vue.cy, m.h); };
    const versCellule = (px, py) => ({ x: vue.cx + (px - cssL / 2) / vue.zoom, y: vue.cy + (py - cssH / 2) / vue.zoom });
    function choisirCible(x, y, rayon) { let b = null, d0 = rayon; for (const e of etres) { const d = Math.hypot(pres(e.x - x, m.l), pres(e.y - y, m.h)); if (d < d0) { d0 = d; b = e; } } return b; }
    /* plusieurs êtres : la caméra glisse sans hâte vers là où ils sont le plus nombreux (moyenne pondérée de proche en proche, donc sans saut) */
    function suivreGroupe(dt) {
      if (!etres.length) return; const sx = cssL / vue.zoom * 0.5, sy = cssH / vue.zoom * 0.32, b = (ctx.marges ? ctx.marges().bas - ctx.marges().haut : 0) / 2 / vue.zoom, cx = vue.cx, cy = vue.cy - b; let p = 0, x = 0, y = 0;
      for (const e of etres) { const dx = pres(e.x - cx, m.l), dy = pres(e.y - cy, m.h), w = Math.sqrt(e.masse) * Math.exp(-(dx * dx) / (2 * sx * sx) - (dy * dy) / (2 * sy * sy)); p += w; x += w * dx; y += w * dy; }
      const f = (1 - Math.exp(-dt / 1.6)); if (p > 0) { vue.cx = mod(vue.cx + x / p * f, m.l); vue.cy = mod(vue.cy + y / p * f, m.h); }
    }
    function suivreCible(dt) {
      if (groupe) { suivreGroupe(dt); return; }
      if (!suivre || !cible || cible.perdue) return;
      const e = etres.filter((q) => q.canal === cible.canal).map((q) => ({ q, d: Math.hypot(pres(q.x - cible.x, m.l), pres(q.y - cible.y, m.h)) })).sort((a, b) => a.d - b.d)[0];
      if (e && e.q !== cible.vu) {
        // forme disparue ou envahissement : la caméra s'arrête, elle ne fait pas semblant
        if (e.d > m.R * 4 || e.q.masse > m.l * m.h * 0.12) { cible.perdue = true; return; }
        const g = Math.max(1, carte.gen - cible.gen), a = cible.gen < 0 ? 0 : 0.18;
        cible.vx += a * (pres(e.q.x - cible.x, m.l) / g - cible.vx); cible.vy += a * (pres(e.q.y - cible.y, m.h) / g - cible.vy);
        cible.x = e.q.x; cible.y = e.q.y; cible.gen = carte.gen; cible.vu = e.q;
      }
      if (attente > 0) { attente -= dt; return; }
      cible.doux = Math.min(1, (cible.doux || 0) + dt / 4);
      // elle respire dans le cadre : la caméra la laisse prendre un peu d'avance, puis la rejoint
      const av = 14, b = (ctx.marges ? ctx.marges().bas - ctx.marges().haut : 0) / 2 / vue.zoom;
      const tx = cible.x + cible.vx * av + Math.sin(temps * 0.17) * m.R * 0.35, ty = cible.y + cible.vy * av + b + Math.sin(temps * 0.13 + 1) * m.R * 0.45, vif = 1.5 * borne(vue.zoom * m.R * 10 / Math.min(cssL, cssH), 1, 4), f = 1 - Math.exp(-dt * vif * cible.doux * cible.doux);   // de près, elle la serre davantage
      vue.cx = mod(vue.cx + pres(tx - vue.cx, m.l) * f, m.l); vue.cy = mod(vue.cy + pres(ty - vue.cy, m.h) * f, m.h);
    }

    /* ── départs ── */
    function appliquer(id) {
      const d = DEPARTS.find((x) => x.id === id); if (!d) return false;
      depart = id; noms = d.especes.slice(); avant = null; alerte = null; greffe = null; fermerLabo();
      // nouveau départ : la cuve prend le sens de l'écran (en cours de partie, elle ne change jamais)
      const [cl, ch] = d.cuve || (cssL > cssH ? [512, 256] : [256, 512]);
      if (cl !== m.l || ch !== m.h) m.revenir({ l: cl, h: ch, generation: 0, lois: LO.especes.loi('raie'), donnees: new Float32Array(cl * ch) });
      m.changer(d.especes.length === 1 ? Object.assign(LO.especes.loi(d.especes[0]), d.R ? { R: d.R } : {}) : LO.especes.couches(d.especes, d.R));
      m.vider();
      for (const [c, x, y, cap] of d.poses) LO.especes.poser(m, d.especes[c], x * m.l, y * m.h, { canal: c, cap });
      // la forme de départ est rééchantillonnée : on la laisse se remettre en place avant de l'éclairer
      if (r.preparer) r.preparer(m);
      chauffe = d.chauffe || 120; reste = 0; etres = [];   // étalée : quelques pas par image, l'ancienne vue reste à l'écran if (carte) carte.gen = -99;
      vue.zoom = Math.min(cssL, cssH) / (d.large * m.R); vue.cx = m.l / 2; vue.cy = m.h / 2; recadrer(); if (d.cuve && ctx.marges) { const mg = ctx.marges(); vue.cy = m.h / 2 + (mg.bas - mg.haut) / 2 / vue.zoom; }
      suivre = !!d.suivre; groupe = !!d.groupe; cible = null; attente = 0;
      if (d.suivre) {
        const [c, x, y, cap] = d.poses[0], e = LO.especes.trouver(d.especes[c]), v = e.allure || 0;
        cible = { canal: c, x: mod(x * m.l + Math.cos(cap || 0) * v * m.R * 120, m.l), y: mod(y * m.h + Math.sin(cap || 0) * v * m.R * 120, m.h), vx: 0, vy: 0, gen: -1 };
        // la caméra attend un peu plus loin : la forme entre dans l'image, puis la caméra part avec elle
        vue.cx = mod(cible.x + Math.cos(cap || 0) * (v ? m.R * 1.3 : 0), m.l); vue.cy = mod(cible.y + Math.sin(cap || 0) * (v ? m.R * 1.3 : 0), m.h); attente = v ? 1.5 : 0;
      }
      garder(); ctx.emettre('reglages'); return true;
    }
    let voulu = 0;   // la copie de secours est lue sans arrêter la page : seule la dernière demande compte
    let chauffe = 0;
    function chauffer(n) { if (!chauffe) return; n = Math.min(n, chauffe); m.pas(n); chauffe -= n; if (!chauffe) { if (carte) carte.gen = -99; garder(); } }
    function garder() {
      if (perdu) return;
      const moi = ++voulu, lu = m.demander(), attendre = () => { const v = lu(); if (v === null) { setTimeout(attendre, 50); return; } if (v && moi === voulu) secours = v; };
      setTimeout(attendre, 50);
    }

    /* une loi de plus dans la même eau : la matière des autres couches n'est pas touchée */
    const memeLoi = (x, q) => x.b.length === q.b.length && x.b.every((v, i) => Math.abs(v - q.b[i]) < 1e-6) && Math.abs(x.m - q.m) < 1e-6 && Math.abs(x.s - q.s) < 1e-6;
    function coucheDe(q, nom) {
      const lois = m.lois, i = lois.noyaux.findIndex((x) => memeLoi(x, q));
      if (i >= 0) return lois.noyaux[i].c[1];
      if (lois.canaux >= 6) { ctx.toast('Six lois au plus dans la même eau.'); return -1; }
      const inst = m.instantane(), n = m.l * m.h, d = new Float32Array(n * (lois.canaux + 1)); d.set(inst.donnees);
      inst.lois.noyaux.push(Object.assign({}, q, { c: [lois.canaux, lois.canaux] })); inst.lois.noms = (inst.lois.noms || lois.noyaux.map((_, k) => 'loi ' + (k + 1))).concat(nom); inst.lois.canaux++; inst.donnees = d;
      m.revenir(inst); noms.push(nom); ctx.toast(nom + ' apporte sa loi : une couche de plus, que les autres ne sentent pas.'); ctx.emettre('reglages');
      return inst.lois.canaux - 1;
    }
    /* de quoi revenir juste avant un geste risqué ; proposé parmi les outils tant qu'il n'a pas servi */
    function retenir() { avant = { i: m.instantane(), noms: noms.slice(), vue: Object.assign({}, vue), cible: cible && Object.assign({}, cible), suivre }; prevenu = false; ctx.emettre('reglages'); }
    function revenirAvant() {
      if (!avant) return; m.revenir(avant.i); noms = avant.noms; Object.assign(vue, avant.vue); recadrer(); cible = avant.cible && Object.assign(avant.cible, { gen: -1, vu: null, perdue: false }); suivre = avant.suivre; avant = null; reste = 0; etres = []; if (carte) carte.gen = -99;
      action(); ctx.emettre('reglages'); ctx.toast('Te revoilà juste avant.');
    }
    // seuls les orbiums se heurtent sans danger (30 chocs essayés) ; ailleurs, un choc peut remplir la cuve
    function risque(id) { const q = LO.especes.trouver(id).loi.noyaux[0], i = m.lois.noyaux.findIndex((x) => memeLoi(x, q)); return id !== 'orbium' && i >= 0 && etres.some((e) => e.canal === m.lois.noyaux[i].c[1]); }
    function deposer(id, x, y, cap, insiste) {
      const e = LO.especes.trouver(id);
      if (risque(id) && !insiste && !(alerte && alerte.id === id && temps - alerte.t < 8)) { alerte = { id, t: temps }; ctx.toast('S’ils se heurtent, deux êtres de même loi peuvent envahir toute l’eau. Touche encore pour déposer quand même.'); return false; }
      if (alerte || insiste) retenir(); alerte = null;
      const c = coucheDe(e.loi.noyaux[0], e.nom); if (c < 0) return false;
      LO.especes.poser(m, id, x, y, { canal: c, cap: cap == null ? -Math.PI / 2 : cap }); action(); return true;
    }
    function action() { garder(); ctx.emettre('action'); demande++; }

    /* ── gestes : un doigt selon l'outil, deux doigts toujours pour le cadre ── */
    const doigts = new Map(); let pince = null, trait = null;
    const local = (e) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    function peindre(a, b) {
      const p = versCellule(a.x, a.y), q = versCellule(b.x, b.y), n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / (pinceau * 0.4)));
      for (let i = 1; i <= n; i++) m.peindre(p.x + (q.x - p.x) * i / n, p.y + (q.y - p.y) * i / n, pinceau, outil === 'gomme' ? 0.9 : densite * 0.35, { gomme: outil === 'gomme', canal: outil === 'gomme' ? -1 : 0, durete: 0 });
      trait.peint = true;
    }
    function bas(e) {
      e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      const p = local(e); doigts.set(e.pointerId, p);
      if (doigts.size === 1 && outil === 'greffon') { trait = { p, debut: p, t: performance.now(), bouge: false, peint: false }; }
      else if (doigts.size === 1) { trait = { p, debut: p, t: performance.now(), bouge: false, peint: false }; if (outil === 'matiere' || outil === 'gomme') { trait.differe = true; } }
      else if (doigts.size === 2) { if (trait && trait.peint) action(); trait = null; montrerBague(null); const [a, b] = [...doigts.values()], mi = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; pince = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: vue.zoom, c: versCellule(mi.x, mi.y) }; }
    }
    function mouvement(e) {
      if (!doigts.has(e.pointerId)) return; const p = local(e), av = doigts.get(e.pointerId); doigts.set(e.pointerId, p);
      if (pince && doigts.size >= 2) {
        const [a, b] = [...doigts.values()], mi = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        vue.zoom = borne(pince.zoom * Math.hypot(a.x - b.x, a.y - b.y) / pince.d, zoomMin(), zoomMax());
        if (!suivre || !cible) { vue.cx = pince.c.x - (mi.x - cssL / 2) / vue.zoom; vue.cy = pince.c.y - (mi.y - cssH / 2) / vue.zoom; recadrer(); }
        return;
      }
      if (!trait) return;
      if (!trait.bouge && Math.hypot(p.x - trait.debut.x, p.y - trait.debut.y) > 8) { trait.bouge = true; if (trait.differe) ctx.emettre('geste'); }
      if (!trait.bouge) return;
      if (outil === 'matiere' || outil === 'gomme') peindre(av, p);
      else if (outil === 'greffon' && !greffe) montrerBague(trait.debut, Math.hypot(p.x - trait.debut.x, p.y - trait.debut.y));
      else if (outil === 'regarder') { groupe = false; if (suivre) { suivre = false; ctx.emettre('reglages'); } vue.cx -= (p.x - av.x) / vue.zoom; vue.cy -= (p.y - av.y) / vue.zoom; recadrer(); }
    }
    function haut(e) {
      if (!doigts.has(e.pointerId)) return; doigts.delete(e.pointerId);
      if (pince) { if (doigts.size < 2) pince = null; return; }
      const f = trait; trait = null; montrerBague(null); if (!f) return;
      if (f.peint) { action(); return; }
      if (e.type === 'pointercancel') return;
      const c = versCellule(f.debut.x, f.debut.y);
      if (outil === 'greffon') {
        if (greffe) { ctx.emettre('geste'); poserGreffon(greffe, c.x, c.y); return; }
        if (f.bouge) { const p = local(e); feuilleGreffon(prelever(c.x, c.y, Math.hypot(p.x - f.debut.x, p.y - f.debut.y) / vue.zoom)); return; }
        const b = choisirCible(c.x, c.y, m.R * 4);
        if (b) feuilleGreffon(prelever(b.x, b.y, b.rayon * 1.9)); else ctx.toast('Touche une forme, ou trace un cercle autour d’elle.');
        return;
      }
      if (!f.bouge) {
        if (outil === 'matiere' || outil === 'gomme') { ctx.emettre('geste'); trait = f; peindre(f.debut, f.debut); trait = null; action(); }
        else if (outil === 'deposer') { ctx.emettre('geste'); deposer(aPoser, c.x, c.y); }
        else {
          const b = choisirCible(c.x, c.y, m.R * 2.6);
          if (b) { cible = { canal: b.canal, x: b.x, y: b.y, vx: 0, vy: 0, gen: -1, doux: 0.4 }; suivre = true; groupe = false; attente = 0; ctx.emettre('reglages'); }
        }
      } else if (outil === 'deposer') { const p = local(e); ctx.emettre('geste'); deposer(aPoser, c.x, c.y, Math.atan2(p.y - f.debut.y, p.x - f.debut.x)); }
    }
    function molette(e) { e.preventDefault(); const p = local(e), c = versCellule(p.x, p.y); vue.zoom = borne(vue.zoom * Math.exp(-e.deltaY * 0.0015), zoomMin(), zoomMax()); if (!suivre) { vue.cx = c.x - (p.x - cssL / 2) / vue.zoom; vue.cy = c.y - (p.y - cssH / 2) / vue.zoom; } recadrer(); }
    const ecoutes = [['pointerdown', bas], ['pointermove', mouvement], ['pointerup', haut], ['pointercancel', haut], ['wheel', molette]];
    ecoutes.forEach(([t, f]) => canvas.addEventListener(t, f, { passive: false }));

    /* ── le greffon : un disque du champ, sa marge (un rayon de regard) comprise, valeurs exactes ── */
    function montrerBague(p, r) {
      if (!p) { if (bague) { bague.remove(); bague = null; } return; }
      if (!bague) { bague = document.createElement('div'); bague.style.cssText = 'position:absolute;pointer-events:none;border-radius:50%;border:1.5px solid rgba(170,235,255,.85);transform:translate(-50%,-50%)'; const x = document.createElement('div'); x.style.cssText = 'position:absolute;border-radius:50%;border:1px dashed rgba(170,235,255,.4)'; bague.appendChild(x); hote.appendChild(bague); }
      const mg = m.R * vue.zoom; bague.style.left = p.x + 'px'; bague.style.top = p.y + 'px'; bague.style.width = bague.style.height = 2 * r + 'px'; bague.firstChild.style.inset = -mg + 'px';
    }
    function prelever(cx, cy, rayon) {
      const lois = m.lois, R = m.R, demi = Math.min((Math.min(m.l, m.h) >> 1) - 1, Math.ceil(rayon + R)), n = 2 * demi + 1, x0 = Math.floor(cx) - demi, y0 = Math.floor(cy) - demi, C0 = [];
      for (let c = 0; c < lois.canaux; c++) {
        const v = m.lireTore(x0, y0, n, n, c); let s = 0;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; if (Math.hypot(x - demi, y - demi) > demi + 0.5) v[i] = 0; else s += v[i]; }
        const q = lois.noyaux.find((k) => k.c[1] === c); if (s > 1 && q) C0.push({ valeurs: v, masse: s, nom: (lois.noms && lois.noms[c]) || 'Forme', noyau: Object.assign({}, q, { c: [0, 0] }) });
      }
      if (!C0.length) return null; C0.sort((a, b) => b.masse - a.masse);
      return { type: 'greffon', v: 1, cote: n, marge: R, R, dt: lois.dt, gn: lois.gn, generation: m.generation, couches: C0 };
    }
    const coderGreffon = (g) => g && Object.assign({}, g, { couches: g.couches.map((c) => Object.assign({}, c, { valeurs: ctx.noyau.coder(c.valeurs) })) });
    const decoderGreffon = (g) => Object.assign({}, g, { couches: g.couches.map((c) => Object.assign({}, c, { valeurs: ctx.noyau.decoder(c.valeurs) })) });
    /* dans l'eau présente : chaque forme du greffon retrouve la couche de sa loi */
    function poserGreffon(g, x, y) {
      if (!g) return false; retenir();
      for (const k of g.couches) { const c = coucheDe(k.noyau, k.nom); if (c < 0) return false; m.poser(Math.floor(x) + 0.5, Math.floor(y) + 0.5, g.cote, g.cote, k.valeurs, { canal: c }); }
      if (g.R !== m.R) ctx.toast('Ici le regard porte à ' + m.R + ' cellules au lieu de ' + g.R + '. Les valeurs sont intactes, mais la forme ne s’y reconnaîtra peut-être pas.');
      action(); return true;
    }
    /* dans une cuve neuve, sous la loi qu'on veut ; valeurs et rayon inchangés */
    function transplanter(g, noyau, nom) {
      retenir(); const k = g.couches[0];
      m.changer({ R: g.R, dt: g.dt, gn: g.gn, bord: 'tore', canaux: 1, noyaux: [Object.assign({}, noyau, { c: [0, 0] })], noms: [nom] }); m.vider(); noms = [nom];
      m.poser(m.l / 2 + 0.5, m.h / 2 + 0.5, g.cote, g.cote, k.valeurs, { canal: 0 });
      vue.cx = m.l / 2; vue.cy = m.h / 2; recadrer(); etres = []; if (carte) carte.gen = -99; reste = 0;
      cible = { canal: 0, x: m.l / 2, y: m.h / 2, vx: 0, vy: 0, gen: -1, doux: 0.3 }; suivre = true; groupe = false; attente = 0; greffe = null; outil = 'regarder'; action(); ctx.emettre('reglages');
    }

    /* ── le petit laboratoire : une à six cuves calculées ensemble (une couche chacune), jugées sur la durée ── */
    const JUGE = 2000;
    function ouvrirLabo(g, essais, toiles, dire) {
      fermerLabo(); const n = g.cote + 2 * g.R > 128 ? 256 : 128, k = g.couches[0];
      const lm = LO.moteurs.lenia.creer(gl, { l: n, h: n, lois: { R: g.R, dt: g.dt, gn: g.gn, bord: 'tore', canaux: essais.length, noyaux: essais.map((e, c) => Object.assign({}, e.noyau, { c: [c, c] })), noms: essais.map(() => k.nom) } });
      essais.forEach((_, c) => lm.poser(n / 2 + 0.5, n / 2 + 0.5, g.cote, g.cote, k.valeurs, { canal: c }));
      labo = { m: lm, r: ME.creer(gl), n, g, essais, toiles, dire, tour: 0, mesure: -1e9, etats: essais.map(() => ({ m0: k.masse, x: n / 2, y: n / 2, route: 0, bas: 1e9, haut: 0, mort: 0 })), cible: C.cible(200, 200, { format: 'rgba8' }), px: new Uint8Array(200 * 200 * 4) };
    }
    function fermerLabo() { if (!labo) return; if (!perdu) { labo.r.detruire(); labo.m.detruire(); C.liberer(labo.cible); } labo = null; }
    function juger() {
      const { m: lm, n, etats } = labo;
      etats.forEach((e, c) => {
        if (e.mort) return; const v = lm.lire(0, 0, n, n, c); let s = 0, a = 0, b = 0, p = 0, q = 0;
        for (let i = 0; i < v.length; i++) if (v[i]) { const x = (i % n) * 2 * Math.PI / n, y = ((i / n) | 0) * 2 * Math.PI / n; s += v[i]; a += v[i] * Math.cos(x); b += v[i] * Math.sin(x); p += v[i] * Math.cos(y); q += v[i] * Math.sin(y); }
        if (s < e.m0 * 0.12) { e.mort = lm.generation; e.verdict = 'S’éteint après ' + e.mort + ' pas'; return; }
        if (s > e.m0 * 2.6) { e.mort = lm.generation; e.verdict = 'Envahit tout dès ' + e.mort + ' pas'; e.fixe = true; return; }
        const x = mod(Math.atan2(b, a) * n / 2 / Math.PI, n), y = mod(Math.atan2(q, p) * n / 2 / Math.PI, n); e.route += Math.hypot(pres(x - e.x, n), pres(y - e.y, n)); e.x = x; e.y = y;
        e.verdict = lm.generation >= JUGE ? 'Tient ' + JUGE + ' pas, ' + (e.route / lm.generation > g0(lm.R) ? 'et nage' : 'sur place') : lm.generation + ' pas…'; e.tient = lm.generation >= JUGE;
      });
      labo.dire(etats);
    }
    const g0 = (R) => R * 0.008;
    function imageLabo() {
      const L = labo; if (L.toiles[0] && !L.toiles[0].isConnected) { L.absent = (L.absent || 0) + 1; if (L.absent > 3) fermerLabo(); return; } L.absent = 0;
      if (L.toiles[0] && !L.toiles[0].getClientRects().length) { fermerLabo(); return; }
      if (L.m.generation < JUGE) L.m.pas(4); else L.m.pas(1);
      if (L.m.generation - L.mesure >= 40) { L.mesure = L.m.generation; juger(); }
      // un aperçu par image, chacun son tour : c'est la vraie matière, dessinée depuis le vrai champ
      const c = L.tour++ % L.essais.length, e = L.etats[c]; if (e.fini) return; if (e.mort) e.fini = true;
      L.r.dessiner(L.m, { cible: L.cible.f, vue: [0, 0, 200, 200], centre: [e.x, e.y], zoom: 200 / (L.g.cote * 0.95), style: style === 'valeurs' ? 'valeurs' : style, couches: [c], fixe: true, unique: true, t: temps, dt: 0 });
      gl.bindFramebuffer(gl.FRAMEBUFFER, L.cible.f); gl.readPixels(0, 0, 200, 200, gl.RGBA, gl.UNSIGNED_BYTE, L.px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const im = new ImageData(200, 200); for (let y = 0; y < 200; y++) im.data.set(L.px.subarray((199 - y) * 800, (200 - y) * 800), y * 800); L.toiles[c].getContext('2d').putImageData(im, 0, 0);
    }
    const elem = (t, css, txt) => { const e = document.createElement(t); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
    const puce = (txt, fn) => { const b = elem('button', '', txt); b.type = 'button'; b.className = 'lo-puce'; b.onclick = fn; return b; };
    const toileApercu = () => { const c = elem('canvas', 'width:100%;aspect-ratio:1;border-radius:14px;background:#01050a;display:block'); c.width = c.height = 200; return c; };
    function feuilleGreffon(g) {
      if (!g) { ctx.toast('Ce cercle ne contient que de l’eau.'); return; }
      const B = elem('div', 'display:flex;flex-direction:column;gap:12px'), haut = elem('div', 'display:flex;gap:14px;align-items:center'), ap = toileApercu(); ap.style.width = '128px'; ap.style.flex = 'none';
      const t = elem('div'); t.append(elem('b', '', g.couches.map((c) => c.nom).join(', ')), elem('p', 'margin:.4em 0 0', 'Un disque de ' + g.cote + ' cellules, avec une marge de ' + g.marge + ' : la portée du regard. Chaque valeur est gardée telle quelle.')); haut.append(ap, t);
      const L = elem('div', 'display:flex;flex-wrap:wrap;gap:8px');
      L.append(puce('Poser dans cette eau', () => { greffe = g; outil = 'greffon'; ctx.fermerFeuille(); ctx.emettre('reglages'); ctx.toast('Touche l’eau, là où tu veux le poser.'); }), puce('Porter dans une autre cuve', () => feuilleMilieux(g)), puce('Faire muter', () => feuilleMutations(g, 1)));
      B.append(haut, L); ctx.feuille('Le greffon', B); ouvrirLabo(g, [{ noyau: g.couches[0].noyau }], [ap], () => {});
    }
    function feuilleMilieux(g) {
      fermerLabo(); const B = elem('div', 'display:flex;flex-wrap:wrap;gap:8px'), k = g.couches[0]; B.append(elem('p', 'margin:0;width:100%', 'Même greffon, même regard, autre loi. S’y fera-t-il ?'));
      B.append(puce('Eau vide, sa propre loi', () => { ctx.fermerFeuille(); transplanter(g, k.noyau, k.nom); }));
      LO.especes.liste.filter((e) => !memeLoi(e.loi.noyaux[0], k.noyau)).forEach((e) => B.append(puce('Loi de : ' + e.nom, () => { ctx.fermerFeuille(); transplanter(g, Object.assign({}, e.loi.noyaux[0]), e.nom); ctx.toast(k.nom + ', sous une loi qui n’est pas la sienne.'); })));
      ctx.feuille('Porter dans une autre cuve', B);
    }
    /* six voisines de la même loi : seules la foule idéale et la tolérance changent, de quelques pour cent (tirage à graine) */
    function mutations(g, graine) {
      const al = ctx.noyau.alea(graine * 7919), k = g.couches[0].noyau;
      return [...Array(6).keys()].map((i) => { const a = (i + al() * 0.7) * Math.PI / 3, d = 0.012 + 0.05 * al(), pm = Math.round(Math.cos(a) * d * 1000) / 1000, ps = Math.round(Math.sin(a) * d * 2200) / 1000; return { pm, ps, noyau: Object.assign({}, k, { m: k.m * (1 + pm), s: k.s * (1 + ps) }) }; });
    }
    function feuilleMutations(g, graine) {
      const B = elem('div', 'display:flex;flex-direction:column;gap:10px'), G = elem('div', 'display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px'), E = mutations(g, graine), toiles = [], dits = [], pc = (v) => (v < 0 ? '−' : '+') + Math.abs(v * 100).toFixed(1).replace('.', ',') + ' %';
      E.forEach((e, c) => { const b = elem('button', 'all:unset;cursor:pointer;display:block'), T = toileApercu(), d = elem('div', 'font-size:12px;line-height:1.35;margin-top:5px'); b.type = 'button'; toiles.push(T); dits.push(d); b.append(T, d); b.setAttribute('aria-label', 'Garder la mutation ' + (c + 1)); b.onclick = () => garderMutation(c); G.append(b); });
      B.append(elem('p', 'margin:0', 'Même départ, six lois voisines. Attends de voir qui tient, puis touche celle que tu gardes.'), G, puce('Six autres', () => feuilleMutations(g, graine + 1))); ctx.feuille('Mutations', B);
      ouvrirLabo(g, E, toiles, (etats) => etats.forEach((e, c) => { dits[c].textContent = 'foule ' + pc(E[c].pm) + ', tolérance ' + pc(E[c].ps); const v = elem('div', 'font-weight:700;color:' + (e.tient ? '#8ff0d8' : e.mort ? '#e7a08c' : '#9fb8c6'), e.verdict || ''); dits[c].append(v); }));
    }
    /* on garde l'être tel qu'il est devenu : ses valeurs du moment, et sa loi */
    function garderMutation(c) {
      const L = labo; if (!L) return; const g = L.g, e = L.etats[c], n = g.cote, k = g.couches[0], v = L.m.lireTore(Math.floor(e.x) - (n >> 1), Math.floor(e.y) - (n >> 1), n, n, c), no = Object.assign({}, L.essais[c].noyau);
      const g2 = Object.assign({}, g, { couches: [Object.assign({}, k, { valeurs: v, noyau: no, nom: k.nom.replace(/ \(mutée\)$/, '') + ' (mutée)' })] }); ctx.fermerFeuille(); fermerLabo(); transplanter(g2, no, g2.couches[0].nom);
    }

    /* perte de contexte : VGL recrée ses capacités (il s'est inscrit avant nous), nous recréons le reste depuis l'instantané gardé */
    const surPerte = () => { perdu = true; labo = null; };
    const surRetour = () => { perdu = false; carte = null; m.renaitre(); r = ME.creer(gl); if (secours) m.revenir(secours); demande++; };
    canvas.addEventListener('webglcontextlost', surPerte); canvas.addEventListener('webglcontextrestored', surRetour);

    const definition = (w, h) => Math.min(1, Math.sqrt(({ eco: 0.42e6, normal: 0.85e6, beau: 1.7e6 }[ctx.qualite.niveau] || 0.85e6) / (w * h))) * (ctx.qualite.echelle || 1);
    function dessiner(t, dt, o) {
      o = o || {};
      r.dessiner(m, { cible: o.cible || null, vue: [0, 0, o.w || W, o.h || H], centre: [vue.cx, vue.cy], zoom: vue.zoom * (o.k || k), style, t, dt, unique: true, melange: enPause || vitesse > 60 ? 1 : Math.min(1, reste), plancton, chrono: inst.chrono, echelle: o.echelle || definition(W, H), fige: enPause });
    }

    const inst = {
      get moteur() { return m; }, canvas, chrono: null,   // chrono(nom) : appelé après chaque poste du dessin, pour les mesures
      taille(l, h, dpr) {
        // rotation : la forme garde sa taille par rapport au petit côté de l'écran, et reste au centre
        const avantCote = Math.min(cssL, cssH); cssL = l; cssH = h; if (pret) vue.zoom *= Math.min(l, h) / avantCote;
        if (pret && suivre && cible) { const dx = pres(vue.cx - cible.x, m.l), dy = pres(vue.cy - cible.y, m.h), ax = l * 0.2 / vue.zoom, ay = h * 0.16 / vue.zoom; vue.cx = cible.x + borne(dx, -ax, ax); vue.cy = cible.y + borne(dy, -ay, ay); cible.doux = Math.max(cible.doux || 0, 0.6); }
        const d = toile.tailler(l, h, dpr, 1); W = d.w; H = d.h; k = d.k; recadrer(); demande++; },
      image(t, dt) {
        if (!actif || perdu) return;
        dt = Math.min(0.5, dt || 0); temps += dt;
        if (labo) { imageLabo(); return; }   // la feuille couvre l'eau : elle attend, et reprend où elle en était
        if (chauffe) { chauffer(8); if (chauffe) return; }
        if (!enPause) {
          const avantPas = m.generation; reste += dt * vitesse; let n = Math.floor(reste);
          // plusieurs blocs de lois : tant qu'on va lentement, chacun avance à son tour, une image chacun, pendant que l'image glisse vers l'état déjà calculé
          if (m.blocs > 1 && vitesse <= 30) { if (reste >= 1 || etale) { etale = !m.avancerBloc(); if (!etale) reste -= 1; } reste = Math.min(reste, 1.6); n = 0; }
          else { etale = false; reste -= n; }
          // un appareil trop lent ralentit le temps, il ne saute pas de génération
          n = Math.min(n, 6); if (n) m.pas(n); n = m.generation - avantPas;
          if (n && Math.floor(m.generation / 256) !== Math.floor((m.generation - n) / 256)) garder();
        }
        dessiner(temps, dt); relever(); suivreCible(dt);
        if (avant && !prevenu && etres.some((e) => e.masse > m.l * m.h * 0.12)) { prevenu = true; ctx.toast('L’eau se remplit. « Revenir avant » te ramène juste avant ton geste.'); }
      },
      pause(oui) { enPause = !!oui; if (enPause) { m.achever(); etale = false; reste = Math.min(reste, 0.999); } }, enPause: () => enPause,
      avancer(n) { m.pas(n == null ? 1 : n); reste = 0; demande++; },
      reglages() {
        const L = [
          { cle: 'vitesse', nom: 'Vitesse', type: 'curseur', min: 1, max: 120, pas: 1, valeur: vitesse, unite: 'pas/s', groupe: 'temps' },
          { cle: 'style', nom: 'Matière', type: 'choix', options: ME.styles, valeur: style, groupe: 'matiere' },
          { cle: 'plancton', nom: 'Plancton', type: 'curseur', min: 0, max: 1, pas: 0.05, valeur: plancton, unite: '', groupe: 'matiere' },
          { cle: 'suivre', nom: 'Suivre la forme', type: 'bascule', valeur: suivre, groupe: 'avance' },
        ];
        if (outil === 'matiere' || outil === 'gomme') L.push({ cle: 'pinceau', nom: 'Pinceau', type: 'curseur', min: 2, max: 30, pas: 1, valeur: pinceau, unite: 'cellules', groupe: 'outil' });
        if (outil === 'matiere') L.push({ cle: 'densite', nom: 'Densité', type: 'curseur', min: 0.05, max: 1, pas: 0.05, valeur: densite, unite: '', groupe: 'outil' });
        return L.concat(m.reglages());
      },
      regler(cle, v) {
        if (cle === 'vitesse') vitesse = borne(+v, 0.1, 400); else if (cle === 'style') style = v; else if (cle === 'plancton') plancton = +v; else if (cle === 'pinceau') pinceau = +v; else if (cle === 'densite') densite = +v;
        else if (cle === 'suivre') { suivre = !!v; groupe = false; if (suivre && (!cible || cible.perdue)) { const b = choisirCible(vue.cx, vue.cy, 1e9); cible = b ? { canal: b.canal, x: b.x, y: b.y, vx: 0, vy: 0, gen: -1, doux: 0.3 } : null; } }
        else if (cle === 'espece') aPoser = v;
        else { const ok = m.regler(cle, v); if (ok) garder(); return ok; }
        demande++; return true;
      },
      prereglages: () => DEPARTS.map((d) => ({ id: d.id, nom: d.nom, phrase: d.phrase || LO.especes.trouver(d.especes[0]).phrase })),
      appliquer,
      etat: () => (chauffer(chauffe), { v: 1, banc: 'menagerie', moteur: m.etat(), vue: Object.assign({}, vue), style, vitesse, plancton, depart, noms: noms.slice(), suivre, groupe, cible: cible && { canal: cible.canal, x: cible.x, y: cible.y } }),
      restaurer(e) {
        if (!e) return; chauffe = 0; if (e.moteur) { m.restaurer(e.moteur); reste = 0; etres = []; if (carte) carte.gen = -99; }
        if (e.vue) Object.assign(vue, e.vue); if (e.style) style = e.style; if (e.vitesse) vitesse = e.vitesse; if (e.plancton != null) plancton = e.plancton; if (e.depart) depart = e.depart; if (e.noms) noms = e.noms.slice();
        if (e.suivre != null) suivre = e.suivre; groupe = !!e.groupe; if (e.cible !== undefined) cible = e.cible ? Object.assign({ vx: 0, vy: 0, gen: -1, doux: 0.3 }, e.cible) : null;
        recadrer(); garder(); ctx.emettre('reglages');
      },
      actif(oui) { actif = !!oui; if (!actif && !perdu) garder(); },
      photo(largeur) {
        chauffer(chauffe);
        const w = Math.max(16, Math.round(largeur || 1600)), h = Math.round(w * cssH / cssL), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const c = C.cible(w, h, { format: 'rgba8' }), v = new Uint8Array(w * h * 4);
        dessiner(temps, 0, { cible: c.f, w, h, k: w / cssL, echelle: Math.min(1, Math.sqrt(4e6 / (w * h))) });
        gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, v); gl.bindFramebuffer(gl.FRAMEBUFFER, null); C.liberer(c);
        const im = new ImageData(w, h); for (let y = 0; y < h; y++) im.data.set(v.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
        cv.getContext('2d').putImageData(im, 0, 0); demande++; return Promise.resolve(cv);
      },
      sonder(px, py) { const c = versCellule(px, py); return { x: Math.floor(mod(c.x, m.l)), y: Math.floor(mod(c.y, m.h)) }; },
      ecran(x, y) { return { px: cssL / 2 + pres(x - vue.cx, m.l) * vue.zoom, py: cssH / 2 + pres(y - vue.cy, m.h) * vue.zoom, cote: vue.zoom }; },
      outils: () => [['regarder', 'Regarder'], ['deposer', 'Déposer'], ['greffon', 'Greffon'], ['matiere', 'Matière'], ['gomme', 'Gomme']].concat(avant ? [['avant', 'Revenir avant']] : []).map(([id, nom]) => ({ id, nom, icone: ICONES[id], actif: outil === id })),
      outil(id) {
        if (id === 'avant') { revenirAvant(); return; }
        outil = id; greffe = null; ctx.emettre('reglages'); if (id === 'greffon') ctx.toast('Touche une forme pour la recueillir, ou trace un cercle autour d’elle.');
        if (id === 'deposer') {
          const L = document.createElement('div'); L.className = 'lo-departs';
          LO.especes.liste.forEach((e) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'lo-puce'; b.setAttribute('aria-pressed', String(e.id === aPoser)); b.innerHTML = '<b>' + e.nom + '</b> <i>' + e.latin + '</i>'; b.onclick = () => { aPoser = e.id; ctx.fermerFeuille(); ctx.toast('Touche l’eau pour la déposer. Glisse pour lui donner un cap.'); }; L.appendChild(b); });
          const B = elem('div', 'display:flex;flex-direction:column;gap:12px'); B.append(L, elem('p', 'margin:0;font-size:13px;opacity:.75', ME.note)); ctx.feuille('Quelle forme déposer ?', B);
        }
      },
      /* en plus du contrat : ce que la caméra voit (taches réelles du champ, relues au fil de l'eau), et la pose directe */
      matiere: () => r, etres: () => etres.slice(), deposer, revenirAvant,
      /* le greffon en JSON (valeurs exactes en base64), pour le carnet ; `rendreGreffon(j)` puis un toucher le repose */
      prelever: (x, y, r) => coderGreffon(prelever(x, y, r)), poserGreffon: (j, x, y) => poserGreffon(decoderGreffon(j), x, y), ouvrirGreffon: (j) => feuilleGreffon(decoderGreffon(j)), rendreGreffon(j) { greffe = decoderGreffon(j); outil = 'greffon'; ctx.emettre('reglages'); },
      muter: (j, graine) => feuilleMutations(decoderGreffon(j), graine || 1), labo: () => labo && { generation: labo.m.generation, etats: labo.etats.map((e) => Object.assign({}, e)) }, garderMutation,
      vue: () => Object.assign({}, vue), cadrer(v) { Object.assign(vue, v); recadrer(); },
      detruire() {
        actif = false; ecoutes.forEach(([t, f]) => canvas.removeEventListener(t, f)); canvas.removeEventListener('webglcontextlost', surPerte); canvas.removeEventListener('webglcontextrestored', surRetour);
        fermerLabo(); montrerBague(null);
        if (!perdu) { r.detruire(); m.detruire(); if (carte) { C.liberer(carte.c); C.liberer(carte.P); gl.deleteBuffer(carte.pbo); } const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
        canvas.remove();
      },
    };
    inst.taille(cssL, cssH, window.devicePixelRatio || 1);
    appliquer('raie'); pret = true;
    return inst;
  }

  LO.bancs.menagerie = { id: 'menagerie', nom: 'La ménagerie', phrase: 'Des êtres translucides nagent tout seuls. Aucun n’a été dessiné.', moteur: 'lenia', creer };
})(window.LO);
