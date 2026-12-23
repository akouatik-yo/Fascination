/* Voyages — briques/artifice · la page : quatre espaces (Spectacle, Magasin, Bac à sable, Compositeur)
   - Spectacle : le programme sans fin sur l'étang ; toucher le ciel tire la pièce choisie ; l'interface s'efface.
   - Magasin : les familles, les cartes aux vignettes RENDUES par un second moteur (petit, hors écran, pas à pas),
     la fiche d'une pièce avec son aperçu animé, ses couleurs, son calibre, sa hauteur, sa densité ; essais seuls,
     ensemble ou enchaînés ; « poser au bac ».
   - Bac à sable : la plage, les outils (choisir, poser, mèche, briquet, forme, ordre), les actions.
   - Compositeur : la frise du temps (compositeur.js) liée aux feux (artifice-compo.js), la scène en aperçu au-dessus.
   Réglages et mémoire sous try (localStorage) ; son au premier geste ; écran gardé allumé. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const MAG = window.ARTIFICE_MAGASIN, PZ = window.ARTIFICE_PIECES, C = window.ARTIFICE_COULEURS;
  const memo = (() => { try { return JSON.parse(localStorage.getItem('voyages-artifice-2') || '{}') || {}; } catch (e) { return {}; } })();
  const garder = () => { try { localStorage.setItem('voyages-artifice-2', JSON.stringify(memo)); } catch (e) { /* stockage refusé */ } };
  memo.cfg = memo.cfg || {};
  const params = new URLSearchParams(location.search);
  const R = {
    decor: params.get('decor') === 'baie' || (memo.decor === 'baie' && !params.get('decor')) ? 'baie' : 'etang', halo: memo.halo != null ? memo.halo : 1, fumee: memo.fumee != null ? memo.fumee : 1, nuit: memo.nuit != null ? memo.nuit : 0.42,
    trainee: memo.trainee != null ? memo.trainee : 1, qualite: params.get('qualite') || memo.qualite || 'normale', spectacle: params.get('spectacle') !== '0',
    forcer2D: params.get('rendu') === '2d', sansPrechauffe: params.get('prechauffe') === '0',
    lune: params.get('lune') || memo.lune || 'reelle',
  };
  const M = window.ARTIFICE.creer($('scene'), R);
  let decorCour = R.decor;
  const decorVoulu = () => decorCour;
  let pieceCour = memo.piece && MAG.PAR_ID[memo.piece] ? memo.piece : 'pivoine';
  let sonVoulu = memo.son !== false;
  let espace = 'spectacle';

  // ───── réglages d'une pièce (couleurs, calibre, hauteur relative, densité), mémorisés ─────
  const cfg = (id) => Object.assign({ couleurs: MAG.PAR_ID[id].couleurs.slice(), calibre: MAG.PAR_ID[id].calibre || PZ.normaliser(MAG.PAR_ID[id]).calibre, hauteur: 1, densite: 1 }, MAG.PAR_ID[id].texte != null ? { texte: MAG.PAR_ID[id].texte } : {}, memo.cfg[id] || {});
  const placementDe = (id, o) => {
    const c = cfg(id), p = PZ.normaliser(MAG.PAR_ID[id]);
    const q = Object.assign({ couleurs: c.couleurs, calibre: c.calibre, densite: c.densite, hauteur: c.hauteur !== 1 ? PZ.hauteur(c.calibre) * c.hauteur : undefined, texte: c.texte }, o || {}, { _type: p.type });
    // dans le magasin, les essais évitent la feuille : à gauche d'elle en paysage, plus haut au-dessus d'elle en portrait
    if (espace === 'magasin' && !$('magasin').hidden && q.u != null && q.x == null) {
      const large = innerWidth > innerHeight && innerWidth > 700;
      if (large) { const f = Math.max(0.4, (innerWidth - 470) / innerWidth); q.u = -1 + f + q.u * f * 0.9; }
      else if (aerien(id)) q.hauteur = PZ.hauteur(c.calibre) * c.hauteur * 1.3;
    }
    return q;
  };
  const aerien = (id) => { const t = PZ.normaliser(MAG.PAR_ID[id]).type; return t === 'bombe' || t === 'salve' || t === 'fusee'; };
  const TYPES_NOMS = { bombe: 'bombe', salve: 'salve de mortiers', fusee: 'fusée', chandelle: 'chandelle', batterie: 'batterie', mine: 'mine', comete: 'comète', fontaine: 'fontaine', rampe: 'rampe', cascade: 'cascade', roue: 'roue', tourbillon: 'tourbillon', girandole: 'girandole', bengale: 'bengale', cierge: 'cierge', petard: 'pétard', chapelet: 'chapelet', fumigene: 'fumigène', lance: 'lances' };

  // ───── les vignettes : un second moteur, minuscule et hors écran, rend chaque pièce pas à pas ─────
  const V = (function () {
    // Ce second moteur n'est monté qu'à la première vignette, une fois la scène en route : le créer à l'ouverture (programmes, textures)
    // figeait l'écran. Ses programmes partent sans attendre (differe) ; les vignettes patientent derrière eux.
    let E = null, rate = false;
    function moteur() {
      if (E || rate) return E;
      try { E = window.ARTIFICE.creer($('vignettes'), { decor: 'noir', manuel: true, differe: true, sansSon: true, sansSpectacle: true, spectacle: false, pxFixe: 1, capture: true, maxEtoiles: 14000, maxFumee: 300, halo: 0.55 }); } catch (e) { E = null; console.warn('vignettes', e && e.message); }
      if (E && E.etat().mode !== 'gl') { try { E.detruire(); } catch (e) { /* rien */ } E = null; }
      if (!E) { rate = true; file.length = 0; attente.clear(); }
      return E;
    }
    const cache = new Map(), file = [], attente = new Set();
    let occupe = false, anime = null, suspendu = false;
    // cadrer la pièce : les bombes au centre, les pièces au sol posées en bas
    function cadrer(p, c, w, h) {
      const k = PZ.echelle(p.calibre), t = p.type, H = (c.hauteur || 1) * PZ.hauteur(p.calibre);
      const R = 62 * Math.pow(k, 0.8) * (p.couches.some((q) => q.etoile === 'saule' || q.etoile === 'kamuro' || q.etoile === 'kamuro-argent') ? 1.25 : 1);
      if (t === 'bombe' || t === 'salve' || t === 'fusee') return { cam: { hauteur: H - R * 0.12, cible: 400, largeur: Math.max(40, R * 2.6 * (w / h > 1.2 ? 1.25 : 1)), horizon: 0.5, zref: 200 }, o: { x: 0, z: 400, y0: 0 } };
      const hautes = { chandelle: 45, batterie: 40, mine: 30, comete: 70, girandole: 18, rampe: 10, cascade: 6, roue: 6, lance: 7, fumigene: 10, fontaine: 9 };
      const Hm = (hautes[t] || 5) * Math.sqrt(k / 0.5);
      return { cam: { hauteur: Hm * 0.48, cible: 60, largeur: Math.max(8, Hm * 1.15 * (w / h)), horizon: 0.5, zref: 60 }, o: { x: 0, z: 60, y0: 0, largeur: 6, hauteurCascade: 3, tailleLance: 4 } };
    }
    function instant(p) {    // quand prendre la vue : la gerbe ouverte
      const t = p.type, vieLongue = p.couches.some((q) => /saule|kamuro|pluie|palmier|brocart/.test(q.etoile || q.effet || ''));
      if (t === 'bombe' || t === 'fusee') return PZ.premierEffet(p, {}) + (vieLongue ? 2.0 : p.couches.some((q) => q.retard) ? 2.6 : 1.05);
      if (t === 'salve') return PZ.premierEffet(p, {}) + (p.coups || 5) * (p.cadence || 0.3) * 0.6 + 1;
      if (t === 'chandelle' || t === 'batterie') return Math.min(6, (p.coups || 8) * (p.cadence || 0.5) * 0.6 + 1.6);
      if (t === 'mine') return 1.1; if (t === 'comete') return 1.6; if (t === 'petard') return 0.06; if (t === 'chapelet') return 1.2;
      if (t === 'lance') return 6; if (t === 'fumigene') return 6; if (t === 'girandole') return 2.2;
      return 3.2;
    }
    function* rendre(id, w, h, couleurs, reg) {      // par tranches de 6 ms : la scène continue de tourner
      const desc = typeof id === 'string' ? MAG.PAR_ID[id] : id, c = reg ? Object.assign({ hauteur: 1, couleurs: desc.couleurs, calibre: desc.calibre || PZ.normaliser(desc).calibre }, reg) : cfg(id);
      const p = PZ.normaliser(Object.assign({}, desc, { calibre: c.calibre }));
      if (E.taille2 !== w + 'x' + h) { E.taille(w, h); E.taille2 = w + 'x' + h; }
      const cad = cadrer(p, c, w, h);
      E.regler({ camera: cad.cam }); E.sim.vider(); E.effacerTraces();
      E.tirerPiece(desc, Object.assign({}, cad.o, { couleurs: couleurs || c.couleurs, calibre: c.calibre, hauteur: c.hauteur !== 1 ? PZ.hauteur(c.calibre) * c.hauteur : undefined, poste: 'ciel' }));
      const T = instant(p), dt = 1 / 30;
      let t = 0, t0 = performance.now();
      while (t < T) {
        if (t < T - 1.4) E.avancer(dt); else E.pas(dt);
        t += dt;
        if (performance.now() - t0 > 6) { yield; t0 = performance.now(); }
      }
      return E.canvas();
    }
    function* faire(job) {
      if (job.cle) {          // une vignette demandée par le compositeur (réglages propres à l'élément)
        if (!cache.has(job.cle)) { const cv = yield* rendre(job.id, 96, 96, null, job.reg); const img = document.createElement('canvas'); img.width = 96; img.height = 96; img.getContext('2d').drawImage(cv, 0, 0, 96, 96); cache.set(job.cle, img); }
        attente.delete(job.cle); if (job.pret) job.pret();
      } else if (job.canvas.isConnected) {
        const key = job.id + JSON.stringify(cfg(job.id));
        let img = cache.get(key);
        if (!img) { const cv = yield* rendre(job.id, 160, 160); img = document.createElement('canvas'); img.width = 160; img.height = 160; img.getContext('2d').drawImage(cv, 0, 0); cache.set(key, img); }
        job.canvas.getContext('2d').drawImage(img, 0, 0, job.canvas.width, job.canvas.height);
      }
    }
    const pret = () => moteur() && E.compile();
    function suivant() {
      if (occupe || anime || suspendu || !file.length) return;
      occupe = true;
      // pas avant que la scène elle-même soit prête
      if (!E && !(M.compile() && performance.now() > 2500)) { setTimeout(() => { occupe = false; suivant(); }, 200); return; }
      let job = null, travail = null;
      const tour = () => {
        if (anime || suspendu) { if (job) file.unshift(job); occupe = false; return; }     // l'aperçu prend le moteur : on reprendra
        if (!pret()) { if (rate) { occupe = false; return; } setTimeout(tour, 50); return; }
        if (!job) { job = file.shift(); if (!job) { occupe = false; return; } travail = faire(job); }
        let fait = true;
        try { fait = travail.next().done; } catch (e) { console.warn('vignette', job.id, e && e.message); }
        if (fait) { occupe = false; suivant(); } else requestAnimationFrame(tour);
      };
      requestAnimationFrame(tour);
    }
    return {
      demander(id, canvas) {
        if (rate || M.etat().mode !== 'gl') { dessinerSymbole(canvas, id); return; }
        const key = id + JSON.stringify(cfg(id)), img = cache.get(key);
        if (img) { canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height); return; }
        dessinerSymbole(canvas, id);
        file.push({ id, canvas }); suivant();
      },
      vider() { for (let i = file.length - 1; i >= 0; i--) if (!file[i].cle) file.splice(i, 1); },
      // la vignette d'une pièce avec des réglages donnés (couleurs, calibre) : prête, ou demandée (pret() à la fin)
      obtenir(id, reg, pret) {
        if (rate || M.etat().mode !== 'gl') return null;
        const cle = 'c:' + (typeof id === 'string' ? id : JSON.stringify(id)) + JSON.stringify(reg || {}), img = cache.get(cle);
        if (img) return img;
        if (!attente.has(cle)) { attente.add(cle); file.push({ id, reg: reg || {}, cle, pret }); suivant(); }
        return null;
      },
      suspendre(on) { suspendu = !!on; if (!on) suivant(); },
      oublier(id) { for (const k of [...cache.keys()]) if (k.startsWith(id + '{')) cache.delete(k); },
      // l'aperçu animé de la fiche : la pièce tirée en boucle dans un canevas
      animer(id, canvas) {
        this.arreter(); if (M.etat().mode !== 'gl' || !moteur()) { dessinerSymbole(canvas, id); return; }
        const w = canvas.width, h = canvas.height;
        const a = { id, canvas, t: 0, fin: 0, actif: true };
        anime = a;
        const tour = () => {
          if (!a.actif || !canvas.isConnected) { if (anime === a) anime = null; suivant(); return; }
          if (!E.compile()) { requestAnimationFrame(tour); return; }
          if (a.t >= a.fin) {
            const desc = MAG.PAR_ID[id], c = cfg(id), p = PZ.normaliser(Object.assign({}, desc, { calibre: c.calibre }));
            if (E.taille2 !== w + 'x' + h) { E.taille(w, h); E.taille2 = w + 'x' + h; }
            const cad = cadrer(p, c, w, h); E.regler({ camera: cad.cam }); E.sim.vider(); E.effacerTraces();
            E.tirerPiece(desc, Object.assign({}, cad.o, { couleurs: c.couleurs, calibre: c.calibre, hauteur: c.hauteur !== 1 ? PZ.hauteur(c.calibre) * c.hauteur : undefined }));
            a.t = 0; a.fin = Math.min(14, PZ.duree(p, {}) * 0.85 + 0.6);
            const saut = Math.max(0, PZ.premierEffet(p, {}) - 0.9); for (let s = 0; s < saut; s += 1 / 30) { E.avancer(1 / 30); a.t += 1 / 30; }
            a.der = performance.now();
          }
          const now = performance.now(), dtr = Math.min(0.1, Math.max(1 / 60, (now - (a.der || now)) / 1000)); a.der = now;
          E.pas(dtr); a.t += dtr;
          canvas.getContext('2d').drawImage(E.canvas(), 0, 0, w, h);
          requestAnimationFrame(tour);
        };
        requestAnimationFrame(tour);
      },
      arreter() { if (anime) anime.actif = false; anime = null; },
    };
  })();
  // en l'absence de rendu (repli 2D) : un symbole dessiné
  function dessinerSymbole(cv, id) {
    const c = cv.getContext('2d'), w = cv.width, h = cv.height, p = MAG.PAR_ID[id], cs = cfg(id).couleurs.map((k) => (C.SELS[k] ? C.SELS[k].css : '#ffd27a'));
    c.fillStyle = '#020308'; c.fillRect(0, 0, w, h);
    const t = PZ.normaliser(p).type, a = cs[0], b = cs[1] || a;
    c.lineCap = 'round';
    if (t === 'bombe' || t === 'salve' || t === 'fusee') {
      for (let i = 0; i < 18; i++) { const an = i / 18 * Math.PI * 2; c.strokeStyle = i % 2 ? b : a; c.lineWidth = w / 70; c.globalAlpha = 0.85;
        c.beginPath(); c.moveTo(w / 2 + Math.cos(an) * w * 0.08, h * 0.45 + Math.sin(an) * w * 0.08); c.lineTo(w / 2 + Math.cos(an) * w * 0.33, h * 0.45 + Math.sin(an) * w * 0.33 + w * 0.04); c.stroke(); }
    } else {
      for (let i = 0; i < 9; i++) { const an = -Math.PI / 2 + (i - 4) * 0.12; c.strokeStyle = i % 2 ? b : a; c.lineWidth = w / 80; c.globalAlpha = 0.85;
        c.beginPath(); c.moveTo(w / 2, h * 0.85); c.quadraticCurveTo(w / 2 + Math.cos(an) * w * 0.3, h * 0.85 + Math.sin(an) * h * 0.6, w / 2 + Math.cos(an) * w * 0.42, h * 0.55); c.stroke(); }
    }
    c.globalAlpha = 1;
  }

  // ───── les espaces ─────
  const AB = window.ARTIFICE_BAC.creer(M, $('scene'), { surSelection: () => majActionsBac(), surChange: () => majActionsBac() });
  AB.activer(false);
  let AC = null;      // le compositeur (créé plus bas, quand bulle et cfg existent)
  let AR = null;      // la régie (créée après le compositeur : la prise devient un programme)
  function allerA(e) {
    const avant = espace; espace = e;
    for (const b of document.querySelectorAll('.nav button')) b.setAttribute('aria-current', b.dataset.espace === e ? 'page' : 'false');
    fermerTout();
    $('zSpectacle').hidden = e !== 'spectacle';
    $('zBac').hidden = e !== 'bac'; $('vueBac').hidden = e !== 'bac';
    if (e === 'magasin') ouvrirMagasin();
    if (e === 'bac' && avant !== 'bac') entrerBac();
    if (e !== 'bac' && avant === 'bac') { AB.activer(false); M.regler({ decor: decorVoulu(), spectacle: memo.spectacleAuto !== false && e === 'spectacle' }); }
    if (e !== 'compositeur' && avant === 'compositeur') AC.activer(false);
    if (e !== 'regie' && avant === 'regie') AR.activer(false);
    if (e === 'regie' && avant !== 'regie') { M.regler({ spectacle: false, pause: false }); AR.activer(true); }
    if (e === 'compositeur' && avant !== 'compositeur') { M.regler({ spectacle: false, pause: false }); M.sim.vider(); M.effacerTraces(); AC.activer(true); }
    if (e === 'spectacle') M.regler({ spectacle: memo.spectacleAuto !== false });
    if (e === 'magasin') M.regler({ spectacle: false });
    majTitre(); reveil();
  }
  for (const b of document.querySelectorAll('.nav button')) b.onclick = () => allerA(b.dataset.espace);
  function majTitre() {
    const T = { spectacle: 'L’étang', magasin: 'Le magasin', bac: 'Le bac à sable', compositeur: 'Le compositeur', regie: 'La régie' };
    $('tTitre').textContent = T[espace] || 'L’étang';
  }

  // ───── panneaux ─────
  const PANNEAUX = ['panneau', 'infos'];
  function ouvrir(id) { for (const p of PANNEAUX) $(p).hidden = p !== id; $('bReglages').setAttribute('aria-expanded', id === 'panneau'); $('bInfos').setAttribute('aria-expanded', id === 'infos'); fermerMenu(); }
  function fermerTout() { for (const p of PANNEAUX) $(p).hidden = true; $('bReglages').setAttribute('aria-expanded', 'false'); $('bInfos').setAttribute('aria-expanded', 'false'); if (espace !== 'magasin') fermerMagasin(); fermerMenu(); }
  for (const b of document.querySelectorAll('[data-fermer]')) b.onclick = () => { $(b.dataset.fermer).hidden = true; $('bReglages').setAttribute('aria-expanded', 'false'); $('bInfos').setAttribute('aria-expanded', 'false'); reveil(); };
  // [Lot 5] photo de la scène seule (sans les commandes), PNG nommé d'après la scène, la date et l'heure de l'appareil
  async function photographier() {
    try {
      const c = await M.photo(), d = new Date(), z = (n) => String(n).padStart(2, '0');
      const nom = 'voyages-artifice-' + ({ spectacle: 'spectacle', magasin: 'magasin', bac: 'bac-a-sable', compositeur: 'compositeur', regie: 'regie' }[espace] || 'scene') + '-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + 'h' + z(d.getMinutes()) + '.png';
      c.toBlob((b) => {
        if (!b) { bulle('Impossible de créer l’image'); return; }
        SOCLE.exporter(b, nom, 'image/png', { message: false }).then((ok) => { if (ok) bulle('Image enregistrée'); });
      }, 'image/png');
    } catch (e) { bulle('Impossible de créer l’image'); }
  }
  $('bPhoto').onclick = photographier;
  $('bReglages').onclick = () => ($('panneau').hidden ? ouvrir('panneau') : fermerTout());
  $('bInfos').onclick = () => ($('infos').hidden ? ouvrir('infos') : fermerTout());

  // ───── le magasin ─────
  let famille = memo.famille || 'pivoines', multi = false, choisis = new Set(), pourBac = false, pourFn = null, ficheId = null;
  // ouvrirMagasin() : le magasin ; ouvrirMagasin(true) : choisir une pièce à poser au bac ; ouvrirMagasin(fn) : la pièce touchée est rendue à fn
  function ouvrirMagasin(pourLeBac) {
    pourFn = typeof pourLeBac === 'function' ? pourLeBac : null; pourBac = !!pourLeBac;
    if (pourFn && multi) { multi = false; choisis.clear(); $('bChoixMulti').setAttribute('aria-pressed', false); }
    $('magasin').hidden = false; $('magTitre').textContent = pourFn ? 'Choisir une pièce' : pourBac ? 'Choisir une pièce à poser' : 'Le magasin';
    $('bChoixMulti').hidden = !!pourFn;
    remplirFamilles(); remplirGrille();
  }
  function fermerMagasin() { $('magasin').hidden = true; V.arreter(); V.vider(); ficheId = null; pourFn = null; $('bChoixMulti').hidden = false; $('fiche').hidden = true; $('grille').hidden = false; }
  $('bFermerMag').onclick = () => { if (ficheId) { fermerFiche(); return; } fermerMagasin(); if (espace === 'magasin') allerA('spectacle'); else if (pourBac) majOutilsBac(); };
  function remplirFamilles() {
    const f = $('familles'); f.innerHTML = '';
    for (const fa of MAG.FAMILLES) {
      const b = document.createElement('button'); b.textContent = fa.court; b.title = fa.nom; b.setAttribute('aria-pressed', fa.id === famille);
      b.onclick = () => { famille = fa.id; memo.famille = famille; garder(); fermerFiche(); remplirFamilles(); remplirGrille(); $('magDefile').scrollTop = 0; };
      f.appendChild(b);
    }
    const sel = f.querySelector('[aria-pressed="true"]'); if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  function carte(p) {
    const b = document.createElement('button'); b.className = 'carte'; b.dataset.id = p.id;
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 160;
    const n = PZ.normaliser(p), c = cfg(p.id);
    b.appendChild(cv);
    const t = document.createElement('div'); t.className = 'txt';
    t.innerHTML = `<b>${p.nom}</b><span>${TYPES_NOMS[n.type] || n.type}${n.type === 'bombe' || n.type === 'salve' ? ' · ' + c.calibre + ' mm' : n.coups && n.type !== 'chapelet' ? ' · ' + n.coups + ' coups' : ''}</span>`;
    b.appendChild(t);
    if (multi) { const k = document.createElement('span'); k.className = 'coche'; k.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'; b.appendChild(k); }
    b.setAttribute('aria-pressed', multi ? choisis.has(p.id) : (!pourBac && p.id === pieceCour));
    b.onclick = () => {
      if (multi) { if (choisis.has(p.id)) choisis.delete(p.id); else choisis.add(p.id); b.setAttribute('aria-pressed', choisis.has(p.id)); majBarreChoix(); return; }
      if (pourFn) { const f = pourFn; fermerMagasin(); f(p.id); bulle('« ' + p.nom + ' » choisie'); return; }
      if (pourBac) { AB.bac.outil('poser', { donnees: donneesBac(p.id) }); memo.pieceBac = p.id; garder(); fermerMagasin(); majOutilsBac(); bulle('Touche la plage pour poser « ' + p.nom + ' »'); return; }
      choisir(p.id); essai(p.id); ouvrirFiche(p.id);
    };
    V.demander(p.id, cv);
    return b;
  }
  function remplirGrille() {
    V.vider();
    const g = $('grille'); g.innerHTML = '';
    for (const p of MAG.PIECES) if (p.famille === famille) g.appendChild(carte(p));
    majBarreChoix();
  }
  $('bChoixMulti').onclick = () => { multi = !multi; $('bChoixMulti').setAttribute('aria-pressed', multi); if (!multi) choisis.clear(); fermerFiche(); remplirGrille(); bulle(multi ? 'Touche plusieurs pièces, puis tire-les ensemble ou à la suite' : 'Une pièce à la fois'); };
  function majBarreChoix() {
    $('barreChoix').hidden = !multi;
    const n = choisis.size; $('compteChoix').textContent = n ? n + ' pièce' + (n > 1 ? 's' : '') + ' choisie' + (n > 1 ? 's' : '') : 'Touche des pièces';
    for (const id of ['bEnsemble', 'bEnchainer', 'bVersBac']) $(id).disabled = !n;
  }
  // essais de groupe : ensemble (réparties sur la largeur) ou enchaînées
  $('bEnsemble').onclick = () => { const l = [...choisis]; l.forEach((id, i) => M.tirerPiece(id, placementDe(id, { u: l.length > 1 ? -0.7 + 1.4 * i / (l.length - 1) : 0 }))); bulle(l.length + ' pièces ensemble'); };
  $('bEnchainer').onclick = () => {
    const l = [...choisis], pas = memo.intervalle || 1.4; let t = 0;
    l.forEach((id, i) => { setTimeout(() => M.tirerPiece(id, placementDe(id, { u: ((i % 3) - 1) * 0.45 })), t * 1000); t += pas; });
    bulle(l.length + ' pièces à la suite, toutes les ' + pas.toString().replace('.', ',') + ' s');
  };
  $('bVersBac').onclick = () => { const l = [...choisis]; poserAuBac(l); };
  function poserAuBac(ids) {
    allerA('bac');
    const B = AB.bac, n = ids.length, z = 52;
    B.memoriser();
    const nv = ids.map((id, i) => B.poser(donneesBac(id), (i - (n - 1) / 2) * 3.2, z + (i % 2) * 1.5, { sansMemo: true }));
    B.selection(nv.map((o) => o.id)); B.outil('choisir'); majOutilsBac(); majActionsBac();
    bulle(n > 1 ? n + ' pièces posées sur la plage' : 'Pièce posée sur la plage');
  }
  const donneesBac = (id) => { const c = cfg(id); return { id, couleurs: c.couleurs, calibre: c.calibre }; };

  // la fiche d'une pièce
  function ouvrirFiche(id) {
    ficheId = id; const p = MAG.PAR_ID[id], n = PZ.normaliser(p), c = cfg(id);
    $('grille').hidden = true; const f = $('fiche'); f.hidden = false; f.innerHTML = '';
    const ap = document.createElement('div'); ap.className = 'apercu'; const cv = document.createElement('canvas'); cv.width = 320; cv.height = 200; ap.appendChild(cv); f.appendChild(ap);
    const tete = document.createElement('div');
    const dur = PZ.duree(n, {}), H = Math.round(PZ.hauteur(c.calibre) * c.hauteur);
    const tech = [TYPES_NOMS[n.type] || n.type, c.calibre + ' mm'];
    if (n.type === 'bombe' || n.type === 'salve') tech.push('éclate à ' + H + ' m');
    if (n.coups && n.type !== 'chapelet') tech.push(n.coups + ' coups');
    tech.push('≈ ' + Math.round(dur) + ' s'); if (n.meche.retard >= 1) tech.push('mèche ' + n.meche.retard.toString().replace('.', ',') + ' s');
    tete.innerHTML = `<h3>${p.nom}</h3><p>${p.desc}</p><div class="tech" style="margin-top:8px">${tech.map((t) => `<span>${t}</span>`).join('')}</div>`;
    f.appendChild(tete);
    // couleurs
    if (p.choix > 0) {
      for (let k = 0; k < Math.min(p.choix, 3); k++) {
        const r = document.createElement('div'); r.className = 'reglage';
        r.innerHTML = `<h4>${p.choix > 1 ? (k === 0 ? 'Première couleur' : k === 1 ? 'Deuxième couleur' : 'Troisième couleur') : 'Couleur'}</h4>`;
        const l = document.createElement('div'); l.className = 'teintes';
        const choix = MAG.PALETTE.sels.concat(MAG.PALETTE.metaux, MAG.PALETTE.speciales);
        for (const nom of choix) {
          const b = document.createElement('button'); b.title = nom === 'hasard' ? 'au hasard' : nom === 'arcenciel' ? 'arc-en-ciel' : nom + ' — ' + C.SELS[nom].sel;
          if (nom === 'hasard' || nom === 'arcenciel') { b.className = 'mot'; b.textContent = nom === 'hasard' ? 'hasard' : 'arc-en-ciel'; if (nom === 'arcenciel') b.style.background = 'linear-gradient(90deg,#d33,#e93,#ee3,#3c3,#39e,#93e)'; }
          else b.style.background = C.SELS[nom].css;
          b.setAttribute('aria-pressed', (c.couleurs[k] || c.couleurs[0]) === nom);
          b.onclick = () => { const cc = cfg(id); const cs = cc.couleurs.slice(); while (cs.length <= k) cs.push(cs[0]); cs[k] = nom; regler(id, { couleurs: cs }); for (const x of l.children) x.setAttribute('aria-pressed', x === b); essai(id); };
          l.appendChild(b);
        }
        r.appendChild(l); f.appendChild(r);
      }
    }
    // le texte écrit en étoiles
    if (p.texte != null) {
      const r = document.createElement('div'); r.className = 'reglage';
      r.innerHTML = '<h4>Ton texte</h4><div class="ligne"><input type="text" maxlength="16" autocomplete="off" style="flex:1;min-width:0;font:inherit;font-size:16px;color:var(--encre);background:rgba(255,255,255,.07);border:1px solid var(--bord);border-radius:10px;padding:9px 10px"><button class="btn plein">Écrire</button></div><p class="note">Lettres, chiffres, ♥ : jusqu’à 16 signes. Plus c’est court, plus c’est grand.</p>';
      const inp = r.querySelector('input'); inp.value = c.texte || '';
      const ok = () => { regler(id, { texte: inp.value.trim().slice(0, 16) || p.texte }); essai(id); };
      r.querySelector('button').onclick = ok; inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); ok(); } };
      f.appendChild(r);
    }
    // calibre
    const cals = MAG.PALETTE.calibres[n.type] || [n.calibre];
    const rc = document.createElement('div'); rc.className = 'reglage'; rc.innerHTML = '<h4>Calibre</h4>';
    const sg = document.createElement('div'); sg.className = 'seg';
    for (const v of cals) { const b = document.createElement('button'); b.textContent = v + ' mm'; b.setAttribute('aria-pressed', v === c.calibre); b.onclick = () => { regler(id, { calibre: v }); for (const x of sg.children) x.setAttribute('aria-pressed', x === b); essai(id); }; sg.appendChild(b); }
    rc.appendChild(sg); f.appendChild(rc);
    // hauteur et densité
    const rg = document.createElement('div'); rg.className = 'reglage';
    rg.innerHTML = `<h4>Réglages</h4>
      <div class="ligne"><label>Hauteur</label><input type="range" min="0.7" max="1.3" step="0.05" value="${c.hauteur}" data-k="hauteur"><output>${Math.round(c.hauteur * 100)} %</output></div>
      <div class="ligne"><label>Densité</label><input type="range" min="0.5" max="1.6" step="0.05" value="${c.densite}" data-k="densite"><output>${Math.round(c.densite * 100)} %</output></div>`;
    for (const inp of rg.querySelectorAll('input')) { inp.oninput = () => { inp.nextElementSibling.textContent = Math.round(+inp.value * 100) + ' %'; }; inp.onchange = () => { regler(id, { [inp.dataset.k]: +inp.value }); essai(id); }; }
    f.appendChild(rg);
    const ac = document.createElement('div'); ac.className = 'actions';
    ac.innerHTML = `<button class="btn plein" data-a="essai"><svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><circle cx="12" cy="12" r="2.5"/></svg>Essayer</button><button class="btn" data-a="bac">Poser au bac à sable</button><button class="btn" data-a="defaut">Réglages d’origine</button><button class="btn" data-a="retour">Toutes les pièces</button>`;
    ac.onclick = (e) => { const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'essai') essai(id); else if (k === 'bac') poserAuBac([id]); else if (k === 'retour') fermerFiche(); else if (k === 'defaut') { delete memo.cfg[id]; garder(); V.oublier(id); ouvrirFiche(id); } };
    f.appendChild(ac);
    $('magDefile').scrollTop = 0;
    V.animer(id, cv);
  }
  function fermerFiche() { if (!ficheId) return; ficheId = null; V.arreter(); $('fiche').hidden = true; $('grille').hidden = false; remplirGrille(); }
  function regler(id, o) { memo.cfg[id] = Object.assign(cfg(id), o); garder(); V.oublier(id); if (id === pieceCour) majPuce(); if (ficheId === id) { V.animer(id, $('fiche').querySelector('canvas')); } }

  // ───── le spectacle : la pièce choisie, tirée au doigt ─────
  function choisir(id) { pieceCour = id; memo.piece = id; garder(); majPuce(); aide(); }
  function majPuce() {
    const p = MAG.PAR_ID[pieceCour];
    $('bPiece').innerHTML = `<canvas width="80" height="80"></canvas><span>${p.nom}</span><svg class="chev" viewBox="0 0 24 24"><path d="M7 14l5-5 5 5"/></svg>`;
    V.demander(pieceCour, $('bPiece').querySelector('canvas'));
  }
  function essai(id) { M.tirerPiece(id, placementDe(id, { u: 0 })); }
  function aide() {
    const p = MAG.PAR_ID[pieceCour];
    $('aide').textContent = aerien(pieceCour) ? 'Touche le ciel : « ' + p.nom + ' » y éclate · garde le doigt pour une salve' : 'Touche l’écran : « ' + p.nom + ' » part de la barque ou de la barge la plus proche';
  }
  $('bPiece').onclick = () => allerA('magasin');

  // ───── le bac à sable : outils et actions ─────
  const ICONES = {
    choisir: '<path d="M6 3.5l12 8.2-5.2 1.1 3.3 6.2-2.4 1.3-3.3-6.3L6.5 18z"/>',
    meche: '<path d="M4 18c3-1 3-6 6-7s5 3 8 1"/><circle cx="19.5" cy="11.5" r="1.6" fill="currentColor"/><path d="M19 7.5l.8-2M21.5 9l1.6-1.2"/>',
    briquet: '<path d="M8.5 21h7a1 1 0 0 0 1-1v-7h-9v7a1 1 0 0 0 1 1z"/><path d="M12 13V9.5"/><path d="M12 9.5c-2-1.5-1.5-3.7 0-6 1.5 2.3 2 4.5 0 6z"/>',
    forme: '<circle cx="7" cy="17" r="1.6"/><circle cx="12" cy="10" r="1.6"/><circle cx="17" cy="17" r="1.6"/><circle cx="9.5" cy="13.5" r="1.6"/><circle cx="14.5" cy="13.5" r="1.6"/>',
    ordre: '<circle cx="6.5" cy="7" r="2.5"/><circle cx="12" cy="16" r="2.5"/><circle cx="18" cy="8" r="2.5"/><path d="M8.5 8.5l2 5M14 15l2.6-5"/>',
  };
  const FORMES = [['ligne', 'Ligne'], ['arc', 'Arc'], ['cercle', 'Cercle'], ['grille', 'Grille'], ['V', 'V'], ['coeur', 'Cœur'], ['trace', 'Tracé libre']];
  const AIDES = {
    choisir: 'Touche une pièce pour la choisir, glisse pour la déplacer ; trace un lasso dans le vide ; deux doigts pour pivoter',
    poser: 'Touche la plage pour poser la pièce ; touche « Poser » à nouveau pour en changer',
    meche: 'Trace une mèche d’une pièce à une autre (ou depuis le sable jusqu’à une pièce)',
    briquet: 'Passe le briquet sur une pièce ou un bout de mèche pour l’allumer',
    forme: 'Trace la forme sur la plage : les pièces choisies s’y rangent, ou la pièce à poser la remplit',
    ordre: 'Touche les pièces dans l’ordre de mise à feu, puis « Allumer dans l’ordre »',
  };
  function majOutilsBac() {
    const o = $('outilsBac'); o.innerHTML = '';
    const cour = AB.bac.outilCour;
    const ajoute = (nom, html, lab, fn) => { const b = document.createElement('button'); b.className = 'outil'; b.setAttribute('aria-pressed', cour === nom); b.innerHTML = html + lab; b.onclick = fn; o.appendChild(b); return b; };
    ajoute('choisir', `<svg viewBox="0 0 24 24">${ICONES.choisir}</svg>`, 'Choisir', () => outil('choisir'));
    const idP = memo.pieceBac && MAG.PAR_ID[memo.pieceBac] ? memo.pieceBac : 'fontaine';
    const bp = ajoute('poser', '<canvas width="52" height="52"></canvas>', 'Poser', () => { if (AB.bac.outilCour === 'poser') ouvrirMagasin(true); else outil('poser'); });
    V.demander(idP, bp.querySelector('canvas'));
    ajoute('meche', `<svg viewBox="0 0 24 24">${ICONES.meche}</svg>`, 'Mèche', () => outil('meche'));
    ajoute('briquet', `<svg viewBox="0 0 24 24">${ICONES.briquet}</svg>`, 'Briquet', () => outil('briquet'));
    ajoute('forme', `<svg viewBox="0 0 24 24">${ICONES.forme}</svg>`, (FORMES.find((f) => f[0] === AB.bac.forme) || FORMES[0])[1], (e) => { if (AB.bac.outilCour === 'forme') menuFormes(e.currentTarget); else outil('forme'); });
    ajoute('ordre', `<svg viewBox="0 0 24 24">${ICONES.ordre}</svg>`, 'Ordre', () => outil('ordre'));
    aideBac();
  }
  function aideBac() { bulle(AIDES[AB.bac.outilCour] || ''); }
  function outil(nom) {
    const idP = memo.pieceBac && MAG.PAR_ID[memo.pieceBac] ? memo.pieceBac : 'fontaine';
    AB.bac.outil(nom, nom === 'poser' || nom === 'forme' ? { donnees: donneesBac(idP) } : {});
    majOutilsBac(); majActionsBac(); fermerMenu();
    if (nom === 'forme') menuFormes(document.querySelector('#outilsBac .outil:nth-child(5)'));
  }
  function menuFormes(ancre) {
    const m = $('menuFlottant'); m.innerHTML = ''; m.hidden = false;
    for (const [k, nom] of FORMES) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = nom; if (AB.bac.forme === k) b.classList.add('plein'); b.onclick = () => { AB.bac.forme = k; fermerMenu(); majOutilsBac(); bulle('Trace « ' + nom.toLowerCase() + ' » sur la plage'); }; m.appendChild(b); }
    const esp = document.createElement('div'); esp.className = 'ligne'; esp.style.width = '100%';
    esp.innerHTML = `<label>Espacement</label><input type="range" min="0.8" max="4" step="0.2" value="${AB.bac.espacement}"><output>${AB.bac.espacement.toFixed(1)} m</output>`;
    const inp = esp.querySelector('input'); inp.oninput = () => { AB.bac.espacement = +inp.value; esp.querySelector('output').textContent = (+inp.value).toFixed(1).replace('.', ',') + ' m'; };
    m.appendChild(esp);
    placerMenu(ancre);
  }
  function placerMenu(ancre) {
    const m = $('menuFlottant'), r = ancre ? ancre.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight - 200, width: 0 };
    const w = Math.min(420, innerWidth - 16); m.style.width = w + 'px';
    m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    m.style.top = 'auto'; m.style.bottom = (innerHeight - r.top + 8) + 'px';
  }
  function fermerMenu() { $('menuFlottant').hidden = true; }
  function majActionsBac() {
    if (espace !== 'bac') return;
    const B = AB.bac, a = $('actionsBac'); a.innerHTML = '';
    const btn = (lab, fn, cls, dis) => { const b = document.createElement('button'); b.className = 'btn' + (cls ? ' ' + cls : ''); b.innerHTML = lab; b.disabled = !!dis; b.onclick = fn; a.appendChild(b); return b; };
    const n = B.sel.size;
    if (n) {
      btn('Allumer', () => { B.allumer(); bulle('La mèche brûle…'); }, 'plein');
      btn('Dupliquer', () => B.dupliquer());
      if (n > 1) btn('En tas', () => { B.empiler(); bulle('Un tas : allumes-en une, le reste suivra peut-être'); });
      btn('Miroir', () => { const nv = B.miroir(); if (nv.length) bulle('Une copie en miroir : ' + nv.length + ' pièce' + (nv.length > 1 ? 's' : '')); });
      btn('Palette', (e) => menuPalette(e.currentTarget));
      btn('Pivoter', () => B.pivoter(30));
      btn('Incliner', (e) => menuIncliner(e.currentTarget));
      btn('Supprimer', () => B.supprimer());
      btn('Aucune', () => B.rien());
    } else {
      if (B.ordre.length) btn('Allumer dans l’ordre', () => { B.allumerOrdre(memo.intervalleBac || 1.2); bulle('Mise à feu : ' + B.ordre.length + ' pièces, dans l’ordre'); }, 'plein');
      btn('Tout allumer', () => { B.allumer(B.objets.map((o) => o.id), { intervalle: 0.6 }); }, B.ordre.length ? '' : 'plein', !B.objets.length);
      btn('Tout faire péter', () => { B.allumerTout({ souffle: 3 }); bulle('Tout part !'); }, 'fort', !B.objets.length);
      if (B.aRemettre()) btn('Remettre en place', () => { B.remettre(); M.sim.vider(); M.effacerTraces(); bulle('Tout est remis comme avant la mise à feu'); });
      if (B.objets.length) btn('Tout choisir', () => B.tout());
    }
    btn('<svg viewBox="0 0 24 24"><path d="M9 7L4.5 11.5 9 16"/><path d="M5 11.5h9.5a5 5 0 0 1 0 10H11"/></svg>', () => { B.annuler(); M.sim.vider(); }, '', !B.peutAnnuler()).title = 'Annuler';
    btn('<svg viewBox="0 0 24 24"><path d="M15 7l4.5 4.5L15 16"/><path d="M19 11.5H9.5a5 5 0 0 0 0 10H13"/></svg>', () => B.refaire(), '', !B.peutRefaire()).title = 'Refaire';
    btn('Plus…', (e) => menuPlus(e.currentTarget));
  }
  function menuIncliner(ancre) {
    const m = $('menuFlottant'); m.innerHTML = ''; m.hidden = false;
    for (const [d, nom] of [[0, 'Droite'], [20, '20°'], [40, '40°'], [65, '65°'], [90, 'Couchée']]) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = nom; b.onclick = () => { AB.bac.incliner(d, 0); fermerMenu(); }; m.appendChild(b); }
    const n = document.createElement('p'); n.className = 'note'; n.style.width = '100%'; n.textContent = 'Ou tire la poignée au-dessus de la pièce. Une pièce couchée tire de travers.'; m.appendChild(n);
    placerMenu(ancre);
  }
  // les palettes de « Composer » (Lumière), en sels : appliquées à la sélection de gauche à droite
  const PALETTES_BAC = [['Lagune', ['bleu', 'turquoise', 'violet']], ['Brasier', ['rouge', 'orange', 'or']], ['Velours', ['rose', 'pourpre', 'violet']], ['Crépuscule', ['or', 'lilas', 'bleu']], ['Glacier', ['argent', 'bleu', 'turquoise']], ['Prairie', ['vert', 'citron', 'or']]];
  function menuPalette(ancre) {
    const m = $('menuFlottant'); m.innerHTML = ''; m.hidden = false;
    for (const [nom, sels] of PALETTES_BAC) {
      const b = document.createElement('button'); b.className = 'btn';
      b.innerHTML = '<span style="display:inline-flex;gap:3px;margin-right:6px">' + sels.map((k) => '<i style="width:12px;height:12px;border-radius:50%;display:inline-block;background:' + (window.ARTIFICE_COULEURS.SELS[k] || {}).css + '"></i>').join('') + '</span>';
      b.appendChild(document.createTextNode(nom));
      b.onclick = () => { AB.bac.palette(sels, (d, v) => { const c = cfg(d.id); const n = Math.max(1, (MAG.PAR_ID[d.id] || {}).choix || 1); const l = (d.couleurs || c.couleurs).slice(0, n); l[0] = v; if (n > 1) l[1] = sels[(sels.indexOf(v) + 1) % sels.length]; d.couleurs = l; return d; }); fermerMenu(); bulle('Palette « ' + nom + ' » sur ' + AB.bac.sel.size + ' pièce' + (AB.bac.sel.size > 1 ? 's' : '')); };
      m.appendChild(b);
    }
    placerMenu(ancre);
  }
  function menuPlus(ancre) {
    const B = AB.bac, m = $('menuFlottant'); m.innerHTML = ''; m.hidden = false;
    const btn = (lab, fn, cls) => { const b = document.createElement('button'); b.className = 'btn' + (cls ? ' ' + cls : ''); b.textContent = lab; b.onclick = () => { fn(); fermerMenu(); }; m.appendChild(b); };
    btn('Sauver ce bac', () => { const l = B.sauvegardes(); const nom = 'Bac ' + (l.length + 1); B.sauver(nom); bulle('Sauvé : ' + nom); });
    for (const nom of B.sauvegardes().slice(-4)) btn('Ouvrir « ' + nom + ' »', () => { B.charger(nom); M.sim.vider(); bulle('Ouvert : ' + nom); });
    btn('Exemple : un tas', () => exemple('tas'));
    btn('Exemple : une ligne de proche en proche', () => exemple('ligne'));
    btn('Exemple : un petit spectacle', () => exemple('scene'));
    btn('Mèche lente', () => { B.vitesseMeche = 0.5; bulle('Les nouvelles mèches brûlent lentement'); });
    btn('Mèche rapide', () => { B.vitesseMeche = 2.5; bulle('Les nouvelles mèches brûlent vite'); });
    btn('Vider la plage', () => { B.vider(); M.sim.vider(); }, 'fort');
    placerMenu(ancre);
  }
  // des exemples prêts à allumer
  function exemple(nom) {
    const B = AB.bac; B.vider(); M.sim.vider(); M.effacerTraces();
    const P = (id, x, z, o) => B.poser(donneesBac(id), x, z, Object.assign({ sansMemo: true }, o || {}));
    if (nom === 'tas') {
      const l = ['batterie-z', 'fontaine', 'mine', 'chandelle', 'petard-gros', 'compact-final', 'fontaine-crepitante', 'batterie', 'chapelet', 'fusee', 'mine-crepitante', 'chandelle-crepitante'].map((id, i) => P(id, (i % 4) * 0.4, 54 + Math.floor(i / 4) * 0.4));
      B.selection(l.map((o) => o.id)); B.empiler(); B.rien();
      bulle('Un tas de douze pièces : passe le briquet sur une seule');
    } else if (nom === 'ligne') {
      for (let i = 0; i < 12; i++) P(i % 4 === 3 ? 'mine-crepitante' : 'fontaine-crepitante', -10.5 + i * 1.9, 50 + Math.sin(i * 0.6) * 0.6);
      bulle('Douze pièces serrées : allume la première, les étincelles allument la suivante');
    } else {
      const a = P('batterie-w', -10, 58), b = P('fontaine-argent', -4, 52), c = P('soleil', 2, 55), d = P('batterie-z', 8, 58), e = P('mine-comete', 0, 64);
      B.relier(a.id, b.id); B.relier(b.id, c.id); B.relier(c.id, d.id); B.relier(d.id, e.id);
      B.selection([]); bulle('Cinq pièces reliées par une mèche : allume la première');
    }
    B.outil('choisir'); majOutilsBac(); majActionsBac();
  }
  function entrerBac() {
    AB.activer(true);
    if (!AB.bac.objets.length && !AB.bac.reprendre()) exemple('scene');
    AB.bac.outil(AB.bac.outilCour || 'choisir'); majOutilsBac(); majActionsBac();
  }
  $('bZoomPlus').onclick = () => AB.zoom(0.8);
  $('bZoomMoins').onclick = () => AB.zoom(1.25);

  // ───── son : il s'allume au premier geste ─────
  function majSon() { const on = M.son && M.son.actif() || (M.son && sonVoulu && premierGeste); $('bSon').setAttribute('aria-pressed', !!on); $('iSon').checked = sonVoulu; }
  let premierGeste = false, vientDAllumer = false;
  function activer(e) {
    if (e.type === 'pointerdown') vientDAllumer = false; // un nouveau geste commence
    if (e.type === 'pointerdown' && e.pointerType !== 'mouse') return;
    const nouveau = !premierGeste; premierGeste = true;
    if (sonVoulu && M.son && !M.son.actif()) { M.son.allumer(true); if (nouveau) vientDAllumer = true; }
    if (nouveau) veiller();
    majSon();
  }
  ['pointerdown', 'pointerup', 'keydown'].forEach((ev) => document.addEventListener(ev, activer, { capture: true }));
  $('bSon').onclick = () => {
    if (vientDAllumer) { vientDAllumer = false; majSon(); bulle('Son : le bruit arrive avec le retard de la distance'); return; }
    premierGeste = true; sonVoulu = !sonVoulu; memo.son = sonVoulu; garder(); if (M.son) M.son.allumer(sonVoulu); majSon(); bulle(sonVoulu ? 'Son : le bruit arrive avec le retard de la distance' : 'Son coupé'); };
  $('iSon').onchange = () => { sonVoulu = $('iSon').checked; memo.son = sonVoulu; garder(); premierGeste = true; if (M.son) M.son.allumer(sonVoulu); majSon(); };
  $('iVol').oninput = () => { if (M.son) M.son.volume(+$('iVol').value); };

  // ───── réglages ─────
  $('iSpect').checked = memo.spectacleAuto !== false;
  $('iSpect').onchange = () => { memo.spectacleAuto = $('iSpect').checked; garder(); if (espace === 'spectacle') M.regler({ spectacle: memo.spectacleAuto }); };
  $('bFinal').onclick = () => { allerA('spectacle'); M.regler({ spectacle: true }); M.spectacle.final(); bulle('Le bouquet final'); };
  $('bAutre').onclick = () => { allerA('spectacle'); M.regler({ spectacle: true }); M.spectacle.recommencer(); bulle('Un autre programme'); };
  const lier = (id, cle, fmt) => { const e = $(id); e.value = M.reglages()[cle]; const o = $(id.replace('i', 'o')); const maj = () => { if (o) o.textContent = fmt(+e.value); }; maj();
    e.oninput = () => { M.regler({ [cle]: +e.value }); memo[cle] = +e.value; garder(); maj(); }; };
  lier('iNuit', 'nuit', (v) => (v < 0.32 ? 'profonde' : v < 0.55 ? 'nuit' : 'claire'));
  lier('iTrainee', 'trainee', (v) => (v < 0.75 ? 'brèves' : v < 1.3 ? 'naturelles' : 'longues'));
  lier('iHalo', 'halo', (v) => (v < 0.05 ? 'sans' : v < 0.7 ? 'léger' : v < 1.4 ? 'normal' : 'fort'));
  lier('iFumee', 'fumee', (v) => (v < 0.05 ? 'sans' : v < 0.7 ? 'légère' : v < 1.3 ? 'normale' : 'épaisse'));
  // [Lot 5] la Lune : réelle (Astronomy Engine, heure de l'appareil) ou d'origine ; la note dit ce que le ciel montre en ce moment (lot 6 : et les planètes)
  const CARD = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];
  function majLune() {
    for (const b of $('segLune').children) b.setAttribute('aria-pressed', b.dataset.v === M.reglages().lune);
    const c = M.ciel(), n = $('nLune'), H = window.CIEL_REEL && window.CIEL_REEL.heure;
    if (!c || !H) { n.textContent = ''; return; }
    const dir = CARD[Math.round(c.az / 45) % 8], hauteur = Math.round(c.alt);
    n.textContent = (M.reglages().lune === 'origine' ? 'Croissant d’origine, fixe. ' : '') + 'Dans le ciel du ' + c.lieu + ' (heure de l’appareil) : ' + c.nom + ', ' + c.pct + ' % éclairée, ' +
      (c.visible ? 'à ' + hauteur + '° au-dessus de l’horizon, vers le ' + dir + '.' : 'sous l’horizon' + (c.leve ? ' ; elle se lève à ' + H(c.leve) + '.' : '.'));
    if (M.reglages().lune !== 'origine' && c.planetes && c.planetes.length) n.textContent += ' Planètes à l’œil nu au-dessus de l’horizon : ' +
      c.planetes.map((q) => q.nom + ' (' + String(q.mag.toFixed(1)).replace('.', ',') + ', ' + Math.round(q.alt) + '°, ' + CARD[Math.round(q.az / 45) % 8] + ')').join(', ') + '.';
    return c;
  }
  for (const b of $('segLune').children) b.onclick = () => {
    M.regler({ lune: b.dataset.v }); memo.lune = b.dataset.v; garder();
    const c = majLune();
    if (b.dataset.v === 'reelle' && c && !c.visible && espace !== 'compositeur') bulle('La Lune est couchée' + (c.leve ? ' : elle se lèvera à ' + window.CIEL_REEL.heure(c.leve) : ''));
  };
  majLune(); setInterval(() => { if (!$('panneau').hidden) majLune(); }, 30000);
  // [Images générées, déc. 2026] le décor des feux : l'étang ou la baie (le bac à sable garde sa plage)
  function majDecor() { for (const b of $('segDecor').children) b.setAttribute('aria-pressed', b.dataset.v === decorVoulu()); }
  for (const b of $('segDecor').children) b.onclick = () => {
    decorCour = memo.decor = b.dataset.v; garder(); majDecor();
    if (espace !== 'bac') M.regler({ decor: decorVoulu() });
    bulle(b.dataset.v === 'baie' ? 'La baie : une petite ville de l’autre côté de l’eau' : 'L’étang : la forêt, les barques et le ponton');
  };
  majDecor();
  for (const b of $('segQ').children) b.onclick = () => { M.regler({ qualite: b.dataset.v }); memo.qualite = b.dataset.v; garder(); majQ(); };
  function majQ() { for (const b of $('segQ').children) b.setAttribute('aria-pressed', b.dataset.v === M.reglages().qualite); }
  $('bPause').onclick = () => { const p = !M.reglages().pause; M.regler({ pause: p }); $('bPause').textContent = p ? 'Reprendre' : 'Pause'; };
  $('bPlein').onclick = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { /* refusé */ } };

  // ───── bulle et interface qui s'efface (seulement dans le spectacle) ─────
  let tb = 0;
  function bulle(t) { const b = $('bulle'); if (!t) { b.style.opacity = 0; return; } b.textContent = t; b.style.opacity = 1; clearTimeout(tb); tb = setTimeout(() => { b.style.opacity = 0; }, 3200); }
  let calme = 0;
  function reveil() {
    document.body.classList.remove('calme'); clearTimeout(calme);
    calme = setTimeout(() => { if (espace === 'spectacle' && PANNEAUX.every((p) => $(p).hidden) && $('magasin').hidden) document.body.classList.add('calme'); }, 6000);
  }
  ['pointerdown', 'keydown'].forEach((e) => document.addEventListener(e, reveil, { capture: true }));
  document.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') reveil(); });

  // ───── gestes sur le ciel (spectacle et magasin) ─────
  const scene = $('scene');
  let doigt = null;
  scene.addEventListener('pointerdown', (e) => {
    if (espace === 'bac' || espace === 'compositeur' || espace === 'regie') { fermerMenu(); if (!$('magasin').hidden && (espace === 'compositeur' || espace === 'regie')) { fermerMagasin(); e.stopImmediatePropagation(); } return; }   // ce toucher ferme le magasin, il ne pose rien
    fermerMenu();
    if (!PANNEAUX.every((p) => $(p).hidden)) { fermerTout(); return; }
    try { scene.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
    doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), pts: [] };
    const id = espace === 'magasin' && ficheId ? ficheId : pieceCour;
    M.tirer(id, e.clientX, e.clientY, placementDe(id));
  });
  // tous les points d'un geste rapide (évènements groupés du navigateur) ; sans eux, le seul évènement reçu
  const echantillons = (e) => { let l = null; try { l = e.getCoalescedEvents ? e.getCoalescedEvents() : null; } catch (x) { l = null; } return l && l.length ? l : [e]; };
  scene.addEventListener('pointermove', (e) => {
    if (!doigt || e.pointerId !== doigt.id) return;
    for (const q of echantillons(e)) doigt.pts.push(q.clientX, q.clientY);
    if (doigt.pts.length > 64) doigt.pts.splice(0, doigt.pts.length - 64);
    doigt.x = e.clientX; doigt.y = e.clientY;
  });
  const lacher = (e) => { if (doigt && e.pointerId === doigt.id) doigt = null; };
  scene.addEventListener('pointerup', lacher); scene.addEventListener('pointercancel', lacher);
  (function salve() {
    requestAnimationFrame(salve);
    if (!doigt || espace === 'bac' || espace === 'compositeur' || espace === 'regie') return;
    const now = performance.now(), id = espace === 'magasin' && ficheId ? ficheId : pieceCour;
    // même règle qu'avant (plus de 70 px depuis le dernier tir, ou plus de 520 ms), appliquée à chaque point reçu depuis la dernière image :
    // un geste rapide tire le long de son tracé au lieu de sauter d'un bout à l'autre
    const pts = doigt.pts; doigt.pts = [];
    if (!pts.length) pts.push(doigt.x, doigt.y);
    let tirs = 0;
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i], y = pts[i + 1], dernier = i + 2 >= pts.length;
      if ((now - doigt.t > 520 && dernier) || Math.hypot(x - doigt.lx, y - doigt.ly) > 70) {
        if (tirs++ >= 4) break;
        M.tirer(id, x, y, placementDe(id)); doigt.t = now; doigt.lx = x; doigt.ly = y;
      }
    }
  })();

  // ───── clavier ─────
  document.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (espace === 'compositeur' && $('magasin').hidden && AC.clavier(e)) { e.preventDefault(); return; }
    const k = e.key.toLowerCase();
    if (espace === 'regie') { if (k === 'escape') { fermerTout(); } return; }      // les touches sont les pads (la brique régie les lit)
    if (k === '1') allerA('spectacle'); else if (k === '2') allerA('magasin'); else if (k === '3') allerA('bac'); else if (k === '4') allerA('compositeur'); else if (k === '5') allerA('regie');
    else if (k === ' ') { e.preventDefault(); $('bPause').click(); }
    else if (k === 'p' && !e.ctrlKey && !e.metaKey) photographier(); else if (k === 'f') $('bPlein').click(); else if (k === 's') $('bSon').click(); else if (k === 'n') $('bFinal').click();
    else if (k === 'escape') { fermerTout(); if (espace === 'magasin') allerA('spectacle'); }
    else if (espace === 'bac') {
      const B = AB.bac;
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) B.refaire(); else B.annuler(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); B.refaire(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); B.dupliquer(); }
      else if (k === 'delete' || k === 'backspace') B.supprimer();
    }
  });

  // ───── chapitre du spectacle ─────
  setInterval(() => {
    let t = '';
    if (espace === 'spectacle') { const ch = M.spectacle && M.reglages().spectacle ? M.spectacle.chapitre() : null; t = ch ? ch.nom : 'à toi de tirer'; }
    else if (espace === 'magasin') t = MAG.PIECES.length + ' pièces · ' + MAG.FAMILLES.length + ' familles';
    else if (espace === 'compositeur') { const P = AC.comp.programme; t = P.titre + ' · ' + P.elements.length + ' pièces'; }
    else if (espace === 'regie') { const r = AR.regie.etat(); t = r.prise ? 'prise en cours' : 'joue au doigt · ' + AR.pads().length + ' pads'; }
    else if (espace === 'bac') { const B = AB.bac, n = B.objets.length, f = B.objets.filter((o) => o.etat !== 'pret').length; t = n + ' pièce' + (n > 1 ? 's' : '') + (f ? ' · ' + f + ' allumée' + (f > 1 ? 's' : '') : '') + (B.meches.length ? ' · ' + B.meches.length + ' mèche' + (B.meches.length > 1 ? 's' : '') : ''); }
    $('tSous').textContent = t;
    if (espace === 'bac') { const B = AB.bac; const sig = B.sel.size + ':' + B.aRemettre() + ':' + B.peutAnnuler() + ':' + B.peutRefaire() + ':' + B.ordre.length + ':' + B.objets.length; if (sig !== majActionsBac.sig) { majActionsBac.sig = sig; majActionsBac(); } }
  }, 400);

  // ───── écran gardé allumé ─────
  let verrou = null;
  async function veiller() { try { if (!verrou && navigator.wakeLock && !document.hidden) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } } catch (e) { verrou = null; } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && premierGeste) veiller(); });

  AC = window.ARTIFICE_COMPO.creer({ M, V, AB, scene: $('scene'), panneau: $('compo'), page: { bulle, cfg, ouvrirMagasin, allerA } });
  AC.activer(false);
  AR = window.ARTIFICE_REGIE.creer({ M, AC, scene: $('scene'), panneau: $('regieFeux'), page: { bulle, cfg, ouvrirMagasin, allerA } });
  AR.activer(false);
  choisir(pieceCour); majQ(); majSon(); majTitre(); reveil();
  const e0 = params.get('espace'); if (e0 === 'magasin' || e0 === 'bac' || e0 === 'compositeur' || e0 === 'regie') allerA(e0);
  // une « copie HTML avec mon programme » : elle s'ouvre sur son programme et le rejoue en plein écran
  if (AC.comp.embarque() && !e0) { allerA('compositeur'); const em = AC.comp.embarque().embarque || {}; if (em.lecture !== false) setTimeout(() => { AC.plein(true); bulle('« ' + AC.comp.programme.titre + ' » — touche l’écran pour les commandes'); }, 400); }
  if (M.etat().mode !== 'gl') bulle('Rendu simplifié : ce navigateur n’offre pas WebGL2');
  window.__artifice = { M, AB, V, AC, AR, allerA, choisir, essai, ouvrirFiche, fermerFiche, exemple, poserAuBac, espace: () => espace, cfg, ouvrirMagasin, remplirGrille };
  // le retour (Android, languette de la boutique) ferme d'abord ce qui est ouvert, puis revient au spectacle
  SOCLE.retour.ajouter(() => {
    if (!PANNEAUX.every((p) => $(p).hidden)) { fermerTout(); return true; }
    if (!$('menuFlottant').hidden) { fermerMenu(); return true; }
    if (espace !== 'spectacle') { allerA('spectacle'); return true; }
    return false;
  });
})();
