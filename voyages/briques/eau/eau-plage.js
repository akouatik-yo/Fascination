/* L'Eau — « La plage » : les lieux célèbres (EAU_LIEUX) sur le noyau de houle 2D (HOULE.creer dans le travailleur) et le rendu de l'eau de B.
   - La simulation : HOULE.creer({ fond (EAU_LIEUX.fond), houle, maree }) ; champs() et cretes() (CONTRAT § 2 et 3) ; pinceaux et formes prêtes par H.toucher / FOND.poser.
   - La vue du ciel : dessinée ici en 2D d'après les champs du noyau (profondeur, écume, déferlement, crêtes, rayons de houle). Elle marche pour tous les lieux.
   - Le rendu de B (EAU_RENDU, vue « depuis la plage ») : branché pour le lagon. Il sait aujourd'hui dessiner UNE scène (le lagon du prototype P0) avec des crêtes qu'il fabrique
     lui-même ; on lui passe déjà `champs` et `lames` du noyau dans les options de R.rendre, il les ignorera jusqu'à ce que B les lise (voir le compte rendu de C).
   Un seul contexte graphique à la fois : le canvas GL n'existe que dans les caméras qui le demandent. */
(function (g) {
  'use strict';
  const fr = (v, n) => (+v).toFixed(n == null ? 1 : n).replace('.', ',');
  const bornes = (v, a, b) => Math.max(a, Math.min(b, v));
  const CAM_B = { rivage: 'rivage', plage: 'plage', motu: 'dune', ras: 'ras', falaise: 'dune', dune: 'dune', chenal: 'chenal', bateau: 'chenal', promontoire: 'dune' };   // caméras de D → caméras du prototype de B
  const OUTILS = [['relever', 'Relever'], ['creuser', 'Creuser'], ['aplanir', 'Aplanir'], ['lisser', 'Lisser'], ['sillon', 'Sillon'], ['digue', 'Digue']];
  const FORMES = [['banc', 'Banc'], ['recif', 'Récif'], ['canyon', 'Canyon'], ['chenal', 'Chenal'], ['digue', 'Digue']];

  function creer(ctx) {
    const { hote, E, EAU } = ctx, ui = EAU.ui, h = ui.h, L = g.EAU_LIEUX;
    const cv = h('canvas', 'eau-cv eau-plage-ciel', '', { 'aria-label': 'La mer vue du ciel : la simulation de la houle' });
    hote.appendChild(cv); const c2 = cv.getContext('2d');
    const S = { id: null, lieu: null, camera: 'plage', outil: 'relever', forme: null, rayon: 0, enMouvement: false, facteurH: 1, facteurV: 1, maree01: 0.5, clarte: 1, heure: 'conseillee', rayons: false,
      pause: false, vitesse: 1, onglet: null, mort: false, pret: false, qualite: 'normal', echelle: 1 };
    let H = null, fondInit = null, fondCourant = null, rayonsR = null, aGL = null, glCv = null, C = null, R = null, imgsGL = null, img = null, tmp = null, t = 0, lect = null, tLect = 0, pile = [], geste = null, lastDrop = 0;
    const ordre = L.ordre.map((i) => L.lieu(i));
    const lieuxListe = ordre.map((l) => ({ id: l.id, nom: l.nom, court: l.nomCourt, note: l.pays, groupe: l.id === 'baie' ? 'Un tsunami' : 'Plages et vagues célèbres', actif: false }));
    const maree = (l, k) => (((l.maree && l.maree.marnage) || 0) * (k - 0.5));
    const rendu3D = () => S.lieu && g.EAU_RENDU && g.EAU_RENDU.imagesPour && g.VGL && g.EAU_CIEL && g.CIEL_REEL && !S.sansGL;
    let son = null, enSon = false;

    // ───────────── le lieu ─────────────
    function monter(id) {
      const lieu = L.lieu(id) && L.lieu(id).espace !== 'bassin' ? L.lieu(id) : L.lieu(L.ouverture);
      if (H) { try { H.detruire(); } catch (x) { /* rien */ } }
      S.id = lieu.id; S.lieu = lieu; S.pret = false; S.chauffe = null; S.vif = false; S.cy = null; S.rayon = Math.max(8, lieu.grille.nx * lieu.grille.dx * 0.03); pile = []; rayonsR = null;
      fondInit = L.fond(lieu); fondCourant = FOND.copier(fondInit);
      S.facteurH = 1; S.maree01 = lieu.maree && lieu.maree.phase != null ? 0.5 : 0.5; S.clarte = lieu.clarte != null ? lieu.clarte : 1;
      S.heure = lieu.heure && lieu.heure.doree ? 'doree' : 'conseillee';
      H = HOULE.creer({ fond: fondInit, houle: lieu.houle, maree: maree(lieu, S.maree01), qualite: 'auto' });
      H.pret.then(() => { if (!S.mort) S.pret = true; });
      S.camera = rendu3D() ? 'plage' : 'dessus';
      lieuxListe.forEach((l) => { l.actif = l.id === lieu.id; });
      EAU.ecrire('plage', lieu.id);
      libererGL(); S.camera = rendu3D() ? (S.lieu.cameras.some((c) => c.id === 'plage') ? 'plage' : S.lieu.cameras[0].id) : 'dessus'; majGL(); H.pause(S.pause); ambiance();
    }

    // ───────────── le rendu de B (caméras « depuis la plage ») ─────────────
    function prechauffe(ch) {   // la houle met une minute à traverser le domaine : on l'avance vite au début, puis la vitesse de la personne reprend
      if (S.chauffe == null) S.chauffe = 1; if (S.chauffe <= 0) return;
      const fini = ch.t > 220 || (ch.t > 45 && H.cretes().length > 0);
      if (!fini) { if (!S.vif) { S.vif = true; H.vitesse = 12; } } else { S.chauffe = 0; S.vif = false; H.vitesse = S.vitesse; }
    }
    function libererGL() {
      if (!glCv) return;
      try { R && R.liberer(); } catch (x) { /* rien */ } R = null;
      try { C && C.garde && C.garde.detruire(); C && C.toutLiberer && C.toutLiberer(); const x = glCv.getContext('webgl2'); x && x.getExtension('WEBGL_lose_context') && x.getExtension('WEBGL_lose_context').loseContext(); } catch (x) { /* rien */ }
      glCv.remove(); glCv = null; C = null;
    }
    function camLieu() {
      const l = S.lieu, c = l.cameras.find((q) => q.id === S.camera); if (c) return c;
      // « Au bord de l'eau » : au rivage, l'œil à 1,8 m, face au large
      const gr = l.grille, z = fondCourant.z, ic = Math.floor(gr.nx / 2); let jr = 0; for (let j = 0; j < gr.ny; j++) if (z[j * gr.nx + ic] < 0) { jr = j; break; }
      const x = gr.nx * gr.dx * 0.5, y = jr * gr.dx;
      return { id: 'rivage', nom: 'Au bord de l’eau', pos: [x, y + 2, 1.8], cible: [x + 4, y + 60, 0.6], focale: 28 };
    }
    function majGL() {
      const veut = rendu3D() && S.camera !== 'dessus';
      if (veut && !glCv) {
        glCv = h('canvas', 'eau-cv eau-plage-gl', '', { 'aria-label': 'Le lagon vu de la plage' }); hote.insertBefore(glCv, cv);
        C = VGL.creer(glCv, { nom: 'eau-plage', restaure: () => { R && R.restaurer(); } });
        if (!C) { glCv.remove(); glCv = null; S.sansGL = true; S.camera = 'dessus'; E.toast('Ce rendu demande WebGL 2 : voici la vue du ciel.'); return majGL(); }
        const lieu = S.lieu, ids = EAU_RENDU.imagesPour(lieu), cles = Object.keys(ids);
        const faire = (im) => { if (S.mort || !glCv || lieu !== S.lieu) return; imgsGL = im; const images = {}; cles.forEach((k) => { images[k] = im[ids[k]]; });
          try { R = EAU_RENDU.creer(C, { qualite: S.qualite === 'eco' ? 'eco' : 'beau', lieu, images }); } catch (x) { console.error(x); S.sansGL = true; S.camera = 'dessus'; majGL(); } };
        EAU.images(cles.map((k) => ids[k])).then(faire);
      } else if (!veut && glCv) { libererGL(true); }
      if (false) { try { R && R.liberer(); } catch (x) { /* rien */ } R = null; try { C && C.garde && C.garde.detruire(); C && C.toutLiberer && C.toutLiberer(); const x = glCv.getContext('webgl2'); x && x.getExtension('WEBGL_lose_context') && x.getExtension('WEBGL_lose_context').loseContext(); } catch (x) { /* rien */ } glCv.remove(); glCv = null; C = null; }
      cv.style.visibility = veut && glCv ? 'hidden' : 'visible';
      if (H) H.pause(S.pause);
    }
    function dateCiel() {
      const lieu = S.lieu, ciel = lieu.ciel || { lat: -17.5, lng: -149.8 }, now = new Date();
      const decal = (-now.getTimezoneOffset() / 60 - ciel.lng / 15) * 3600e3, ici = new Date(now.valueOf() + decal);
      if (S.heure === 'reelle') return ici;
      if (S.heure === 'doree') { const I = CIEL_REEL.instants(ici, ciel); if (I && I.heureDoree) return new Date(I.heureDoree.valueOf() + 18 * 60e3); }
      const [hh, mm] = (lieu.heure.conseillee || '12:00').split(':').map(Number), m = new Date(ici); m.setUTCHours(0, 0, 0, 0);
      return new Date(m.valueOf() + (hh + mm / 60 - ciel.lng / 15) * 3600e3);
    }
    function rendreGL(dt) {
      if (!R) return;
      const lieu = S.lieu, e = CIEL_REEL.etatCiel(dateCiel(), lieu.ciel || { lat: -17.5, lng: -149.8 });
      t += dt;
      R.rendre(dt, { t, e, lieu, cam: camLieu(), champs: H.champs(), lames: H.cretes(), fond: fondCourant, clarte: S.clarte, vent: (lieu.vent ? lieu.vent.vitesse : 4) * S.facteurV });
      if (son && enSon) { const r = R.sons(); son.niveau(r.niveau); son.evenements(r.evenements); } else R.sons();
    }
    function ambiance() { if (!son || !S.lieu) return; const vie = S.lieu.vie || []; son.ambiance({ vent: (S.lieu.vent ? S.lieu.vent.vitesse : 4) * S.facteurV, oiseaux: vie.indexOf('sternes') >= 0 ? 'sternes' : vie.indexOf('goelands') >= 0 ? 'goelands' : null }); }

    // ───────────── la vue du ciel ─────────────
    // Le rivage est horizontal, la terre en bas, la mer en haut. La fenêtre COUVRE l'écran : elle montre moins que le domaine simulé
    // (on retire 10 % de chaque côté, où les crêtes se courbent) et se centre sur le rivage ; la forme de l'écran décide de la hauteur montrée.
    let sable = null, motifSable = null;
    EAU.images(['eau-sable-coquillier']).then((im) => { sable = im['eau-sable-coquillier'] || null; });
    const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    function fenetre(ch, W2, H2) {
      const W = ch.nx * ch.dx, Hh = ch.ny * ch.dx, asp = H2 / W2, marge = 0.1, cad = S.lieu.cadre && S.lieu.cadre.y;
      let wm = W * (1 - 2 * marge), hm = wm * asp;
      if (cad) { const ext = Math.max(cad[1] - cad[0], 40); if (hm > ext * 1.15) { hm = ext * 1.15; wm = hm / asp; if (wm > W * 0.8) { wm = W * 0.8; hm = wm * asp; } } }   // le cadre de D : on zoome sur ce qui casse
      if (hm > Hh) { hm = Hh; wm = hm / asp; }
      const x0 = (W - wm) / 2;
      if (cad) { const y0 = Math.max(0, Math.min(Hh - hm, (cad[0] + cad[1]) / 2 - hm / 2)); return { x0, y0, wm, hm }; }
      let jr = 0; const ic = Math.floor(ch.nx / 2); for (let j = 0; j < ch.ny; j++) { if (ch.h[j * ch.nx + ic] > 0.05) { jr = j; break; } }
      const yr = jr * ch.dx; let y0 = yr - hm * 0.14; y0 = Math.max(0, Math.min(Hh - hm, y0));
      return { x0, y0, wm, hm };
    }
    function dessiner(ch) {
      const W = ch.nx, Hh = ch.ny;
      if (!img || img.width !== W || img.height !== Hh) { img = c2.createImageData(W, Hh); tmp = document.createElement('canvas'); tmp.width = W; tmp.height = Hh; }
      const d = img.data, k0 = S.clarte;
      const PEU = [112, 208, 200], MOY = [30, 160, 188], PROF = [8, 56, 110];
      for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i, o = ((Hh - 1 - j) * W + i) * 4, prof = ch.h[k];
        if (prof < 2e-3) {   // terre : transparente (le sable généré est dessous), assombrie par le mouillé
          const m = ch.mouille ? ch.mouille[k] : 0; d[o] = 70; d[o + 1] = 52; d[o + 2] = 30; d[o + 3] = Math.round(150 * m); continue;
        }
        const e = ch.eta0[k] + (ch.eta[k] - ch.eta0[k]) * ch.poids;
        const t1 = bornes(1 - Math.exp(-prof / (0.9 + 2.2 * k0)), 0, 1), t2 = bornes((prof - 3) / 28, 0, 1);
        let c = mixc(mixc(PEU, MOY, t1), PROF, t2);
        const ex = (i < W - 1 && ch.h[k + 1] > 2e-3 ? ch.eta[k + 1] : ch.eta[k]) - (i > 0 && ch.h[k - 1] > 2e-3 ? ch.eta[k - 1] : ch.eta[k]), ey = (j < Hh - 1 && ch.h[k + W] > 2e-3 ? ch.eta[k + W] : ch.eta[k]) - (j > 0 && ch.h[k - W] > 2e-3 ? ch.eta[k - W] : ch.eta[k]);
        const luis = bornes(e * 0.5, -0.6, 0.6) * 34 + bornes((ex + ey) * 520 / ch.dx, -55, 55);
        const f = Math.min(1, ch.ecume[k] * 1.15 + (ch.deferle ? ch.deferle[k] * 0.45 : 0));
        const r = c[0] + luis, g2 = c[1] + luis, b2 = c[2] + luis;
        d[o] = r + (248 - r) * f; d[o + 1] = g2 + (251 - g2) * f; d[o + 2] = b2 + (252 - b2) * f; d[o + 3] = 255;
      }
      tmp.getContext('2d').putImageData(img, 0, 0);
      const r = cv.getBoundingClientRect(), W2 = Math.max(2, Math.round(r.width * S.echelle)), H2 = Math.max(2, Math.round(r.height * S.echelle));
      if (cv.width !== W2 || cv.height !== H2) { cv.width = W2; cv.height = H2; }
      const v = fenetre(ch, W2, H2), pxm = W2 / v.wm;
      // le sable : l'image générée, une tuile pour environ 24 m
      c2.setTransform(1, 0, 0, 1, 0, 0); c2.fillStyle = '#d9c7a0'; c2.fillRect(0, 0, W2, H2);
      if (sable) { if (!motifSable) motifSable = c2.createPattern(sable, 'repeat'); if (motifSable) { const k = (24 * pxm) / (sable.naturalWidth || 1024); c2.save(); c2.scale(k, k); c2.fillStyle = motifSable; c2.fillRect(0, 0, W2 / k, H2 / k); c2.restore(); } }
      // l'eau et le mouillé : la fenêtre découpée dans la carte (la rangée 0 de la carte est en haut = le large)
      c2.imageSmoothingEnabled = true; c2.imageSmoothingQuality = 'high';
      const sx = v.x0 / ch.dx, sw = v.wm / ch.dx, sy = (ch.ny * ch.dx - (v.y0 + v.hm)) / ch.dx, sh = v.hm / ch.dx;
      c2.drawImage(tmp, sx, sy, sw, sh, 0, 0, W2, H2);
      const X = (x) => (x - v.x0) * pxm, Y = (y) => H2 - (y - v.y0) * pxm;
      if (S.rayons && rayonsR) { c2.save(); c2.strokeStyle = 'rgba(255,240,150,.85)'; c2.lineWidth = Math.max(1.2, S.echelle * 1.4); rayonsR.rayons.forEach((ry) => { c2.beginPath(); for (let n = 0; n < ry.x.length; n++) { n ? c2.lineTo(X(ry.x[n]), Y(ry.y[n])) : c2.moveTo(X(ry.x[n]), Y(ry.y[n])); } c2.stroke(); if (ry.casse >= 0) { c2.fillStyle = '#ff9a4a'; c2.beginPath(); c2.arc(X(ry.x[ry.casse]), Y(ry.y[ry.casse]), 3 * S.echelle, 0, 7); c2.fill(); } }); c2.restore(); }
      if (S.rayons) for (const l of H.cretes()) { c2.strokeStyle = l.age >= 0 ? '#ff8c3a' : 'rgba(255,255,255,.6)'; c2.lineWidth = Math.max(1.5, 2 * S.echelle); c2.beginPath(); l.points.forEach((p, n) => { n ? c2.lineTo(X(p.x), Y(p.y)) : c2.moveTo(X(p.x), Y(p.y)); }); c2.stroke(); }
      const long = [10, 20, 50, 100, 200, 500, 1000, 2000].filter((m) => m * pxm > 60 * S.echelle)[0] || 2000, k2 = S.echelle;
      c2.fillStyle = 'rgba(255,255,255,.92)'; c2.fillRect(14 * k2, H2 - 90 * k2, long * pxm, 3 * k2); c2.font = (13 * k2) + 'px "Voyages Sans", system-ui, sans-serif'; c2.fillText(long >= 1000 ? long / 1000 + ' km' : long + ' m', 14 * k2, H2 - 98 * k2);
      cv._v = v; cv._W2 = W2; cv._H2 = H2;
    }
    const mondeDe = (e) => { const r = cv.getBoundingClientRect(), v = cv._v; if (!v) return null; const k = cv.width / Math.max(1, r.width), px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k, pxm = cv._W2 / v.wm; return { x: v.x0 + px / pxm, y: v.y0 + (cv._H2 - py) / pxm }; };
    function recalculerRayons() { if (!g.EAU_RAYONS || !S.lieu.houle) { rayonsR = null; return; } try { rayonsR = EAU_RAYONS.calculer(fondCourant, S.lieu.houle, { n: 60, maree: maree(S.lieu, S.maree01) }); } catch (x) { console.error(x); rayonsR = null; } }

    // ───────────── gestes (vue du ciel) ─────────────
    const doigts = new Map();
    function poserForme(p) {
      const nom = S.forme, taille = Math.max(30, S.lieu.grille.nx * S.lieu.grille.dx * 0.06);
      const f = FOND.copier(fondCourant); const z = H.champs() && H.champs().b; if (z) f.z.set(z);
      FOND.poser(f, L.formes[nom](p.x, p.y, taille)); empiler(); fondCourant = f; H.fond(f); if (S.rayons) setTimeout(recalculerRayons, 50);
    }
    function empiler() { const ch = H.champs(); if (ch) { pile.push(Float32Array.from(ch.b)); if (pile.length > 8) pile.shift(); } }
    function annuler() { const z = pile.pop(); if (!z) return E.toast('Rien à annuler.'); const f = FOND.copier(fondCourant); f.z.set(z); fondCourant = f; H.fond(f); }
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => {
      if (S.camera !== 'dessus' || !H) return; cv.setPointerCapture(e.pointerId); E.reveiller && E.reveiller();
      const p = mondeDe(e); if (!p) return; doigts.set(e.pointerId, p);
      if (S.onglet === 'faconner') { if (S.forme) { poserForme(p); return; } empiler(); geste = true; H.toucher({ outil: S.outil, x: p.x, y: p.y, rayon: S.rayon, force: 1, enMouvement: S.enMouvement }); }
      else H.toucher({ outil: 'goutte', x: p.x, y: p.y, rayon: Math.max(6, S.rayon * 0.7), force: 1 });
    });
    cv.addEventListener('pointermove', (e) => {
      const q = doigts.get(e.pointerId); if (!q) return; const p = mondeDe(e); if (!p) return;
      if (S.onglet === 'faconner' && !S.forme && geste) H.toucher({ outil: S.outil, x: p.x, y: p.y, rayon: S.rayon, force: 0.6, enMouvement: S.enMouvement });
      else if (S.onglet !== 'faconner') H.toucher({ outil: 'pousser', x: p.x, y: p.y, rayon: Math.max(6, S.rayon * 0.7), force: 0.6, dx: bornes((p.x - q.x) * 0.5, -3, 3), dy: bornes((p.y - q.y) * 0.5, -3, 3) });
      doigts.set(e.pointerId, p);
    });
    const fin = (e) => { doigts.delete(e.pointerId); if (!doigts.size) { geste = null; if (S.rayons && S.onglet === 'faconner') setTimeout(() => { const ch = H.champs(); if (ch) { fondCourant.z.set(ch.b); recalculerRayons(); } }, 80); } };
    cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);

    // ───────────── panneaux ─────────────
    function lectureTexte() {
      const m = H.mesure() || {}, l = H.cretes().filter((x) => x.age >= 0);
      const t = [S.lieu.nom + ' : houle ' + fr(S.lieu.houle.Hs * S.facteurH, 1) + ' m, période ' + fr(S.lieu.houle.Tp, 0) + ' s'];
      t.push(l.length ? 'Ça déferle : ' + l.map((x) => x.famille + ' (ξ = ' + fr(x.xi, 2) + ')').join(', ') : 'Pas de déferlement en ce moment.');
      if (m.runupMax != null && m.runupMax > -1e8) t.push('Plus haute montée de l’eau : ' + fr(m.runupMax * 100, 0) + ' cm au-dessus du niveau moyen');
      t.push('Calcul : ' + (H.coeur || '…') + (H.dansLaPage ? ' (dans la page)' : ' (en arrière-plan)'));
      return t.join('\n');
    }
    function panneau(onglet, r) {
      const lieu = S.lieu;
      if (onglet === 'regarder') {
        const v = ui.sect('Caméra');
        const cams = []; if (rendu3D()) { const l2 = lieu.cameras.filter((c) => c.id !== 'sous'); const riv = { id: 'rivage', nom: 'Au bord de l’eau' }; l2.splice(Math.min(1, l2.length), 0, riv); l2.forEach((c) => cams.push([c.id, c.id === 'drone' ? 'Large (en l’air)' : c.nom])); }
        cams.push(['dessus', 'Vue du ciel (simulation)']);
        v.appendChild(ui.puces(cams, S.camera, (c) => { S.camera = c; majGL(); }));
        v.appendChild(ui.note(rendu3D() ? 'Les vues en 3D montrent la vraie simulation de la houle ; la vue du ciel la montre d’en haut.' : 'Le rendu en trois dimensions n’est pas disponible ici : tu vois la simulation de la houle vue du ciel.'));
        r.appendChild(v);
        const m = ui.sect('Mer et lumière');
        m.appendChild(ui.rang({ nom: 'Houle', min: 0.3, max: 1.6, pas: 0.05, val: S.facteurH, fmt: (x) => '× ' + fr(x, 2) + ' (' + fr(lieu.houle.Hs * x, 1) + ' m)', change: (x) => { S.facteurH = x; facteurHoule(x); } }));
        m.appendChild(ui.rang({ nom: 'Vent de terre', min: 0, max: 2.5, pas: 0.1, val: S.facteurV, fmt: (x) => '× ' + fr(x, 1), change: (x) => { S.facteurV = x; } }));
        m.appendChild(ui.rang({ nom: 'Marée', min: 0, max: 1, pas: 0.02, val: S.maree01, fmt: (x) => (x < 0.25 ? 'basse' : x > 0.75 ? 'haute' : 'mi-marée') + ' (' + fr(maree(lieu, x), 2) + ' m)', change: (x) => { maree01(x); } }));
        m.appendChild(ui.rang({ nom: 'Clarté de l’eau', min: 0, max: 1, pas: 0.05, val: S.clarte, fmt: (x) => (x > 0.8 ? 'limpide' : x > 0.45 ? 'claire' : 'chargée'), change: (x) => { S.clarte = x; } }));
        m.appendChild(ui.puces([['reelle', 'Heure réelle'], ['conseillee', 'Lumière conseillée ' + (lieu.heure ? lieu.heure.conseillee.replace(':', ' h ') : '')], ['doree', 'Heure dorée']], S.heure, (x) => { S.heure = x; }));
        r.appendChild(m);
        const t = ui.sect('Temps');
        t.appendChild(ui.puces([[0.25, '× 0,25'], [0.5, '× 0,5'], [1, 'normal'], [2, '× 2']], S.vitesse, (x) => { S.vitesse = x; H.vitesse = x; }));
        t.appendChild(ui.boutons([[S.pause ? 'Reprendre' : 'Pause', (b) => { S.pause = !S.pause; H.pause(S.pause); b.textContent = S.pause ? 'Reprendre' : 'Pause'; }], ['Remettre au repos', () => H.redemarrer()]]));
        r.appendChild(t);
        const e = ui.sect('Tsunami', 'Un soulèvement du fond au large : l’eau monte et avance sans s’enrouler. Dans la grande baie, c’est l’exemple complet.');
        e.appendChild(ui.boutons([['Déclencher un tsunami', () => { evenement('tsunami'); E.tiroir(null); }, true], ['Un tsunami ne déferle pas', () => EAU.atlas && EAU.atlas.fiche('tsunami')]]));
        r.appendChild(e);
      } else if (onglet === 'faconner') {
        const p = ui.sect('Pinceaux', 'Va sur la vue du ciel, touche la mer et glisse : le fond monte ou descend sous ton doigt et la vague change avec lui.');
        p.appendChild(ui.puces(OUTILS, S.forme ? null : S.outil, (o) => { S.outil = o; S.forme = null; fp.choisir(null); if (S.camera !== 'dessus') { S.camera = 'dessus'; majGL(); } }));
        p.appendChild(ui.rang({ nom: 'Taille', min: 4, max: Math.max(40, lieu.grille.nx * lieu.grille.dx * 0.1), pas: 1, val: S.rayon, fmt: (x) => Math.round(x) + ' m', change: (x) => { S.rayon = x; } }));
        p.appendChild(ui.bascule('L’eau suit le fond', S.enMouvement, (x) => { S.enMouvement = x; }, 'Au repos : la mer reste plate pendant que tu modèles. Activé : l’eau est vraiment poussée et fait des vagues.'));
        r.appendChild(p);
        const f = ui.sect('Formes prêtes', 'Choisis une forme, puis touche la mer pour la poser.');
        const fp = ui.puces(FORMES, S.forme, (k) => { S.forme = k; if (S.camera !== 'dessus') { S.camera = 'dessus'; majGL(); } E.toast('Touche la mer pour poser la forme.'); }); f.appendChild(fp); r.appendChild(f);
        const u = ui.sect();
        u.appendChild(ui.boutons([['Annuler', annuler], ['Retour au fond d’origine', () => { fondCourant = FOND.copier(fondInit); H.fond(fondInit); pile = []; if (S.rayons) setTimeout(recalculerRayons, 50); E.toast('Le fond d’origine est revenu.'); }]]));
        u.appendChild(ui.boutons([['Garder mon fond', () => garder()], ['Mes fonds', () => liste()]]));
        r.appendChild(u);
      } else if (onglet === 'mesurer') {
        const q = ui.sect('Rayons de houle', 'Des lignes qui suivent la houle et se courbent vers l’eau peu profonde : là où elles se resserrent, la vague grossit. Ce n’est pas la vague elle-même, c’est la lentille du fond.');
        q.appendChild(ui.bascule('Montrer les rayons', S.rayons, (x) => { S.rayons = x; rayons(x); }));
        r.appendChild(q);
        const m = ui.sect('Ce que mesure le noyau'); lect = ui.lecture(null, lectureTexte()); m.appendChild(lect);
        m.appendChild(ui.boutons([['Fiche du lieu', () => EAU.atlas && EAU.atlas.fiche('lieu-' + lieu.id)]])); r.appendChild(m);
        if (lieu.fiche && lieu.fiche.danger) r.appendChild(ui.note('Danger : ' + lieu.fiche.danger));
      }
    }

    // ───────────── ce que le voyage et les expériences appellent ─────────────
    function facteurHoule(f) { S.facteurH = f; ambiance(); if (H && S.lieu.houle) H.batteur({ type: 'houle', H: S.lieu.houle.Hs * f, T: S.lieu.houle.Tp, dir: S.lieu.houle.dir || 0, regularite: S.lieu.houle.regularite, etalement: S.lieu.houle.etalement }); }
    function maree01(k) { S.maree01 = k; if (H) H.maree(maree(S.lieu, k)); }
    function rayons(b) { S.rayons = !!b; if (b && !rayonsR) recalculerRayons(); if (b && S.camera !== 'dessus' && S.onglet === 'mesurer') { S.camera = 'dessus'; majGL(); } }
    function evenement(id) {
      if (id !== 'tsunami') return; const l = S.lieu, ev = l.evenements && l.evenements[0];
      const gx = l.grille.nx * l.grille.dx, gy = l.grille.ny * l.grille.dx;
      H.tsunami(ev ? ev.appel : { x: gx / 2, y: gy * 0.8, rayon: gx * 0.12, soulevement: 1.5, retrait: true, duree: 4 });
      if (rendu3D() && S.camera !== 'dessus') { S.camera = 'dessus'; majGL(); E.toast('Le tsunami se voit du ciel : la montée de l’eau.'); }
      S.pause = false; H.pause(false);
    }
    function appliquer(a) {
      if (a.lieu) { if (L.lieu(a.lieu) && L.lieu(a.lieu).espace !== 'bassin') { monter(a.lieu); } }
      else if (a.camera) camera(a.camera);
      else if (a.rayons != null) rayons(a.rayons);
      else if (a.houle) { S.facteurH = (a.houle.Hs || S.lieu.houle.Hs) / S.lieu.houle.Hs; H.batteur({ type: 'houle', H: a.houle.Hs || S.lieu.houle.Hs, T: a.houle.Tp || S.lieu.houle.Tp, dir: S.lieu.houle.dir || 0, regularite: S.lieu.houle.regularite, etalement: S.lieu.houle.etalement }); }
      else if (a.vent != null) S.facteurV = a.vent;
      else if (a.forme) { const gr = S.lieu.grille, f = FOND.copier(fondCourant), z = H.champs() && H.champs().b; if (z) f.z.set(z); FOND.poser(f, L.formes[a.forme](a.x * gr.nx * gr.dx, a.y * gr.ny * gr.dx, a.taille, a.hauteur)); empiler(); fondCourant = f; H.fond(f); }
      else if (a.aplatir) { const gr = S.lieu.grille; H.toucher({ outil: 'aplanir', x: a.aplatir.x * gr.nx * gr.dx, y: a.aplatir.y * gr.ny * gr.dx, rayon: a.aplatir.rayon, force: 1 }); }
      else if (a.evenement) evenement(a.evenement);
    }
    function camera(id) { const ok = rendu3D() && (id === 'rivage' || S.lieu.cameras.some((c) => c.id === id)); S.camera = ok ? id : 'dessus'; majGL(); }
    const lire = () => ({ cretes: H.cretes(), mesure: H.mesure() });

    // ───────────── mon fond ─────────────
    async function garder() { if (!EAU.coffre) return E.toast('La sauvegarde n’est pas disponible ici.'); try { const ch = H.champs(); const f = FOND.copier(fondCourant); if (ch) f.z.set(ch.b); await EAU.coffre.sauver(null, { lieu: S.id, fond: FOND.exporter(f) }, { nom: S.lieu.nomCourt + ' — mon fond', vignette: null }); E.toast('Fond gardé dans « Mes fonds ».'); } catch (x) { E.toast('Le fond n’a pas pu être gardé.'); } }
    function liste() { EAU.coffre ? EAU.coffre.ouvrirListe(E, { capturer: () => ({ donnees: { lieu: S.id, fond: FOND.exporter(Object.assign(FOND.copier(fondCourant), { z: Float32Array.from((H.champs() || { b: fondCourant.z }).b) })) }, nom: S.lieu.nomCourt + ' — mon fond' }), ouvrir: (c) => { const d = c.donnees; if (!d || !d.fond) return; if (d.lieu !== S.id) monter(d.lieu); const f = FOND.importer(d.fond); fondCourant = f; setTimeout(() => H.fond(f), 400); E.fermerFeuille(); E.toast('Fond rétabli.'); } }) : E.toast('La sauvegarde n’est pas disponible ici.'); }

    monter(ctx.sous || EAU.lire('plage', L.ouverture));
    return {
      titreLieux: 'Plages et vagues célèbres', lieux: lieuxListe,
      ouvrirLieu(id) { monter(id); E.toast(L.lieu(id).nom + '.'); },
      lieu(id) { monter(id); }, camera, maree01, facteurHoule, facteurVent(f) { S.facteurV = f; }, rayons, evenement, appliquer, lire,
      heure(m) { S.heure = m === 'conseillee' || m === 'doree' ? m : 'reelle'; },
      onglet(id) { S.onglet = id; }, panneau,
      qualite(q) { S.qualite = q.niveau; S.echelle = bornes(q.echelle || 1, 0.5, 1) * (q.niveau === 'eco' ? 0.75 : 1); },
      tsunami() { evenement('tsunami'); },
      son(actif) { enSon = !!actif; if (!son && g.EAU_SON) { try { son = EAU_SON.creer(); } catch (x) { console.error(x); } } if (son) { son.activer(!!actif); ambiance(); } },
      fiche: () => 'lieu-' + S.id,
      photo: () => (glCv || cv),
      image(dt) {
        if (!H) return;
        if (glCv && R) { const c0 = H.champs(); if (c0) prechauffe(c0); try { rendreGL(dt * S.vitesse); } catch (x) { console.error(x); S.sansGL = true; S.camera = 'dessus'; majGL(); E.toast('Le rendu en 3D ne démarre pas ici : voici la vue du ciel.'); } }
        else if (S.camera === 'dessus') { const ch = H.champs(); if (ch) { prechauffe(ch); dessiner(ch); } }
        tLect += dt; if (tLect > 0.5) { tLect = 0; if (lect && S.onglet === 'mesurer') lect.textContent = lectureTexte(); }
      },
      detruire() { S.mort = true; try { son && son.detruire(); } catch (x) { /* rien */ } try { C && C.garde && C.garde.detruire(); R && R.liberer(); } catch (x) { /* rien */ } try { H && H.detruire(); } catch (x) { /* rien */ } cv.remove(); if (glCv) { try { const x = glCv.getContext('webgl2'); x && x.getExtension('WEBGL_lose_context') && x.getExtension('WEBGL_lose_context').loseContext(); } catch (e) { /* rien */ } glCv.remove(); } },
      _H: () => H, _S: S, _R: () => R
    };
  }

  (window.EAU_ESPACES = window.EAU_ESPACES || []).push({
    id: 'plage', nom: 'La plage', court: 'Plage', resume: 'Le lagon, Teahupoʻo, Jaws, Nazaré, Belharra… et leur fond à sculpter.',
    icone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 15c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/><path d="M2 20c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1" opacity=".55"/><circle cx="17" cy="6" r="2.4"/></svg>',
    creer
  });
})(typeof window !== 'undefined' ? window : globalThis);
