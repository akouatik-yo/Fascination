/* La peau du ciel · la coquille : un canevas WebGL (plus le papier de la ville), la boucle, les doigts, les lieux, le fondu, la qualité, les mesures.
   Un lieu (bu-lieu-<id>.js) pose BU.lieux.<id> = { … }, tout est facultatif sauf dessiner :
     images: { nom: 'images/x.webp' }   chargées dans BU.images.nom (noms uniques)
     programmes(), async preparer()     à la première visite seulement (l'ancienne image reste à l'écran)
     entrer(o), sortir()                o = ce qui a été passé à BU.aller
     simuler(dt) à pas fixe ; dessiner(dt, tVrai) : dt = durée réelle de l'image ; pose tout sur BU.canevas
     doigt(phase, d)                    'pose' | 'bouge' | 'leve' | 'annule' ; d = { id,x,y,x0,y0,dx,dy,t,duree,vx,vy,cible } (px CSS, px/ms), le même objet du début à la fin
     pince(k, x, y, dx, dy)             si elle existe : au 2e doigt, les doigts en cours reçoivent 'annule' et seule la pince parle (k = écart nouveau / ancien).
                                        Sans pince, les dix doigts passent par doigt(). Rendre 'etabli' = reculer jusqu'à l'établi.
     outils: [{ id, icone (<svg> ou son contenu, repère 24), action(), actif(), visible(), possible() }]   colonne de droite
     mesures: [{ nom, faire() }]        faire() prépare la situation (peut être async) et peut rendre des colonnes en plus
     kMax: 1.25, lMax: 1600             pixels du canevas par pixel CSS au plus, largeur du canevas au plus
     tailler()                          la taille ou la qualité a changé (BU.ecran, BU.qualite sont à jour)
     bouton: false                      pas de bouton de retour (l'établi)
   BU.aller(id, { apres: s }) change de lieu (fondu) dès qu'il est prêt, au plus tôt après s secondes. Un lieu absent ou raté ne change rien. */
(function (racine) {
  'use strict';
  const BU = racine.BU;
  const $ = (i) => document.getElementById(i);
  const C = BU.coquille = { id: null, lieu: null, vers: null, tVrai: 0, mesure: false, erreurs: [] };
  let scene, papier, voile, colonne, boucle = null, Q = null, prochain = null, image = 0, manuel = false;
  const prets = Object.create(null), doigts = new Map();
  let ecart = null, signature = '';

  const noter = (e) => { console.error(e); C.erreurs.push(String(e && e.message || e)); };
  const sur = (f, ...a) => { try { return f && f.apply(C.lieu, a); } catch (e) { noter(e); } };

  /* ---- préparer un lieu, une fois ---- */
  C.premier = {};                                       /* durée du premier passage de chaque lieu (préparation), ms */
  const preparer = (id) => prets[id] || (prets[id] = (async () => {
    const L = BU.lieux[id], t0 = performance.now();
    if (!L) throw new Error('lieu absent : ' + id);
    if (L.images) { const liste = {}; for (const n in L.images) if (!BU.images[n]) liste[n] = BU.src(L.images[n]); await BU.images.charger(liste); }
    if (L.programmes) L.programmes.call(L);
    await BU.programmesPrets();
    if (L.preparer) await L.preparer.call(L);
    BU.prepare(null); C.premier[id] = Math.round(performance.now() - t0);
    return L;
  })().catch((e) => { delete prets[id]; BU.prepare(null); throw e; }));
  C.preparer = preparer;

  BU.aller = (id, o) => {
    if (id === C.id && !C.vers) return Promise.resolve(true);
    const d = { id, o: o || {}, t0: performance.now() }; C.vers = d; prochain = null;
    return new Promise((ok) => {
      preparer(id).then(() => {
        const attente = Math.max(0, (d.o.apres || 0) * 1000 - (performance.now() - d.t0));
        setTimeout(() => { if (C.vers !== d) return ok(false); prochain = d; d.fini = ok; if (manuel) boucle.pas(0, 1); }, attente);
      }).catch((e) => { noter(e); if (C.vers === d) C.vers = null; if (d.o.sinon) d.o.sinon(e); ok(false); });
    });
  };

  /* ---- la taille : le canevas ne change que juste avant un dessin ---- */
  const tailler = () => {
    const L = C.lieu || {}, l = innerWidth, h = innerHeight;
    let k = Math.min(devicePixelRatio || 1, L.kMax || 1.25); k = Math.min(k, (L.lMax || 1600) / l) * BU.qualite.echelle;
    const cl = Math.max(2, Math.round(l * k)), ch = Math.max(2, Math.round(h * k)), sig = cl + 'x' + ch + '|' + l + 'x' + h + '|' + BU.qualite.niveau;
    if (sig === signature) return; signature = sig;
    BU.ecran.l = l; BU.ecran.h = h; BU.ecran.k = k;
    scene.width = cl; scene.height = ch; papier.width = cl; papier.height = ch; papier.getContext('2d').setTransform(cl / l, 0, 0, ch / h, 0, 0);
    sur(L.tailler);
  };

  /* ---- entrer, sortir, fondu ---- */
  const lacher = () => { for (const d of doigts.values()) sur(C.lieu && C.lieu.doigt, 'annule', d); doigts.clear(); ecart = null; };
  const changer = () => {
    const d = prochain, L = BU.lieux[d.id]; prochain = null;
    if (C.lieu) {
      /* la dernière image reste posée dessus, le temps du fondu */
      const c = voile.getContext('2d'); voile.width = scene.width; voile.height = scene.height; c.drawImage(scene, 0, 0);
      if (papier.style.display !== 'none') c.drawImage(papier, 0, 0);
      voile.style.transition = 'none'; voile.style.opacity = 1;
      lacher(); sur(C.lieu.sortir);
    }
    BU.temps.facteur = 1; if (BU.rendu) Object.assign(BU.rendu, { sansAnneau: false, ajout: null, dedans: 0 }); if (BU.film) { BU.film.tour = 0; BU.film.gain = 1.3; }
    C.id = d.id; C.lieu = L; C.vers = null; signature = '';
    papier.style.display = 'none'; papier.getContext('2d').clearRect(0, 0, papier.width, papier.height);
    $('retour').hidden = L.bouton === false || !BU.lieux.etabli;
    remettre(); tailler(); sur(L.entrer, d.o); outils(true);
    void voile.offsetWidth;
    requestAnimationFrame(() => { voile.style.transition = 'opacity ' + (d.o.fondu || 0.45) + 's ease'; voile.style.opacity = 0; });
    if (d.fini) d.fini(true);
  };
  const remettre = () => {
    const gl = BU.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, scene.width, scene.height);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.activeTexture(gl.TEXTURE0);
  };

  /* ---- les boutons de laiton ---- */
  let cles = '';
  const outils = (tout) => {
    const liste = (C.lieu && C.lieu.outils) || [], k = C.id + ':' + liste.map((o) => o.id).join(',');
    if (tout || k !== cles) {
      cles = k; colonne.textContent = '';
      for (const o of liste) {
        const b = document.createElement('button'); b.id = 'o-' + o.id; b.setAttribute('aria-label', o.nom || o.id);
        const s = String(o.icone || ''); b.innerHTML = s.indexOf('<svg') === 0 ? s : '<svg viewBox="0 0 24 24">' + s + '</svg>';
        b.onclick = () => { sur(o.action); outils(); };
        colonne.appendChild(b);
      }
    }
    liste.forEach((o, i) => {
      const b = colonne.children[i]; if (!b) return;
      try {
        b.hidden = o.visible ? !o.visible() : false; b.disabled = o.possible ? !o.possible() : false;
        if (o.actif) b.setAttribute('aria-pressed', !!o.actif());
      } catch (e) { noter(e); }
    });
  };

  /* ---- les doigts ---- */
  const brancher = (z) => {
    z.addEventListener('pointerdown', (e) => {
      try { z.setPointerCapture(e.pointerId); } catch (err) { /* évènement d'essai */ }
      const d = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, t: e.timeStamp, t0: e.timeStamp, duree: 0, vx: 0, vy: 0, cible: C.id };
      const L = C.lieu; if (!L) return;
      doigts.set(d.id, d);
      if (L.pince && doigts.size >= 2) {
        const [a, b] = [...doigts.values()];
        if (ecart === null) { for (const q of doigts.values()) if (!q.pince) { if (q !== d) sur(L.doigt, 'annule', q); q.pince = true; } ecart = Math.hypot(a.x - b.x, a.y - b.y); }
        d.pince = true; return;
      }
      sur(L.doigt, 'pose', d);
    });
    z.addEventListener('pointermove', (e) => {
      const d = doigts.get(e.pointerId); if (!d) return;
      const dt = Math.max(1, e.timeStamp - d.t); d.dx = e.clientX - d.x; d.dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.t = e.timeStamp; d.duree = e.timeStamp - d.t0;
      d.vx += (d.dx / dt - d.vx) * 0.4; d.vy += (d.dy / dt - d.vy) * 0.4;
      const L = C.lieu; if (!L) return;
      if (d.pince) {
        if (doigts.size < 2 || ecart === null) return;
        const [a, b] = [...doigts.values()], q = Math.hypot(a.x - b.x, a.y - b.y);
        const r = sur(L.pince, ecart > 20 ? Math.max(20, q) / ecart : 1, (a.x + b.x) / 2, (a.y + b.y) / 2, d.dx / 2, d.dy / 2); ecart = q;
        if (r === 'etabli') { doigts.clear(); ecart = null; BU.aller('etabli'); }
        return;
      }
      sur(L.doigt, 'bouge', d);
    });
    const lever = (phase) => (e) => {
      const d = doigts.get(e.pointerId); if (!d) return; doigts.delete(e.pointerId); d.duree = e.timeStamp - d.t0; d.t = e.timeStamp;
      if (d.pince) { if (!doigts.size) ecart = null; return; }
      sur(C.lieu && C.lieu.doigt, phase, d);
    };
    z.addEventListener('pointerup', lever('leve')); z.addEventListener('pointercancel', lever('annule'));
    z.addEventListener('wheel', (e) => { e.preventDefault(); if (C.lieu && C.lieu.pince && sur(C.lieu.pince, Math.exp(-e.deltaY * 0.001), e.clientX, e.clientY, 0, 0) === 'etabli') BU.aller('etabli'); }, { passive: false });
  };

  /* ---- la boucle ---- */
  const simuler = (dt) => { if (C.lieu) sur(C.lieu.simuler, dt); };
  const dessiner = (dt) => {
    C.tVrai += dt; if (!C.lieu && !prochain) return;
    if (C.lieu) { tailler(); remettre(); sur(C.lieu.dessiner, dt, C.tVrai); }
    if (prochain) { changer(); remettre(); sur(C.lieu.dessiner, 0, C.tVrai); }
    if (++image % 8 === 0) outils();
    if (Q && !C.mesure && !manuel && !C.vers) Q.image();
  };

  /* ---- mesurer : tous les lieux présents, l'un après l'autre ; un tableau, une capture ---- */
  const trame = () => new Promise(requestAnimationFrame);
  C.mesurer = async (o) => {
    if (C.mesure) return; C.mesure = true; o = o || {};
    const z = $('tableau'), retour = C.id, res = [], debut = performance.now(), total = (o.total || 80) * 1000;
    z.hidden = false; z.textContent = 'mesure…';
    const ORDRE = ['bulle', 'etabli', 'ville', 'sculptures', 'gel', 'geantes', 'defouloir'];
    const ids = Object.keys(BU.lieux).sort((a, b) => (ORDRE.indexOf(a) + 100 * (ORDRE.indexOf(a) < 0)) - (ORDRE.indexOf(b) + 100 * (ORDRE.indexOf(b) < 0)));
    let restants = ids.reduce((s, id) => s + Math.max(1, (BU.lieux[id].mesures || []).length), 0);
    for (const id of ids) {
      if (!(await BU.aller(id))) { res.push([id, 'absent ou raté']); continue; }
      const L = BU.lieux[id], essais = L.mesures && L.mesures.length ? L.mesures : [{ nom: 'au repos', faire() {} }];
      for (const e of essais) {
        z.textContent = 'mesure : ' + id + ', ' + e.nom + '…';
        try {
          const plus = await e.faire.call(L);
          /* le temps qui reste est partagé entre les essais qui restent : 90 s au plus en tout */
          const part = Math.max(900, Math.min(o.part || 2800, (total - (performance.now() - debut)) / Math.max(1, restants--)));
          let t = performance.now(); const t0 = t; while (t - t0 < part * 0.35) { await trame(); t = performance.now(); }
          const d = []; let calcul = 0; const t1 = t; while ((t - t1 < part * 0.65 && d.length < 90) || d.length < 5) { await trame(); const n = performance.now(); d.push(n - t); t = n; calcul += BU.temps.calcul; }
          d.sort((a, b) => a - b);
          res.push([id, e.nom, d[d.length >> 1].toFixed(1), d[Math.floor(d.length * 0.95)].toFixed(1), (calcul / d.length).toFixed(1), C.premier[id] === undefined ? '' : (C.premier[id] / 1000).toFixed(1) + ' s', plus && typeof plus === 'object' ? Object.entries(plus).map(([k, v]) => k + ' ' + v).join(', ') : '']);
        } catch (err) { noter(err); res.push([id, e.nom, 'raté']); }
      }
    }
    const tete = BU.canevas.width + ' × ' + BU.canevas.height + ' · écran ' + innerWidth + ' × ' + innerHeight + ' · ' + Math.round((performance.now() - debut) / 1000) + ' s de mesure' + ' · qualité ' + BU.qualite.niveau + ' / ' + BU.qualite.echelle.toFixed(2);
    z.innerHTML = '<table><tr><th>lieu</th><th>essai</th><th>image</th><th>95 %</th><th>calcul</th><th>1er passage</th><th></th></tr>' + res.map((l) => '<tr>' + l.map((v) => '<td>' + v + '</td>').join('') + '</tr>').join('') + '</table>' + tete + ' · ms · touche pour fermer';
    try { localStorage.setItem('bulles-mesures', JSON.stringify({ quand: new Date().toISOString(), tete, res })); } catch (e) { /* stockage fermé */ }
    C.mesure = false; await BU.aller(retour); return res;
  };

  const demarrer = () => {
    scene = $('scene'); papier = BU.papier = $('papier'); voile = $('voile'); colonne = $('outils');
    if (!BU.ouvrir(scene)) { $('panne').hidden = false; $('panne').textContent = 'Il faut WebGL 2.'; return; }
    if (racine.QUALITE) {
      Q = BU.juge = racine.QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-bulles', depart: 'auto', mode: 'auto', cible: 30, echelleMin: 0.875 /* 0,7 de la toile de la tablette */, prudence: true, seuils: { med: 0.038 / 1.9, lent: 0.062 / 1.6, medHaut: 0.0225 / 1.9, lentHaut: 0.036 / 1.9 }, /* sans seuils, la brique ne descend que sous 14 images par seconde */
        surChange: (n, i) => { BU.qualite.niveau = i.index; BU.qualite.echelle = i.echelle; } });
      BU.qualite.niveau = Q.index; BU.qualite.echelle = Q.echelle;
    }
    brancher($('toucher'));
    addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('visibilitychange', () => { if (document.hidden) lacher(); });
    $('retour').onclick = () => BU.aller('etabli');
    /* le son : muet au départ, le même bouton au même endroit partout */
    $('son').onclick = () => { if (BU.sons) { BU.sons.muet(); $('son').setAttribute('aria-pressed', !BU.sons.estMuet); } };
    $('mesurer').onclick = () => C.mesurer();
    /* le banc de mesure ne se montre que sur demande : bulles-autonome.html?mesurer */
    $('mesurer').hidden = !new URLSearchParams(location.search).has('mesurer');
    $('tableau').onclick = () => { if (!C.mesure) $('tableau').hidden = true; };
    boucle = C.boucle = BU.boucle(simuler, dessiner);
    const demande = new URLSearchParams(location.search).get('lieu') || (location.hash || '').slice(1) || 'bulle';
    BU.aller(demande, { sinon: () => BU.aller('bulle', { sinon: () => BU.aller('etabli') }) });
  };
  /* essais : BU.coquille.manuel(true) puis BU.coquille.pas(n, dt) */
  C.manuel = (oui) => { manuel = oui; boucle.manuel(oui); };
  C.pas = (n, dt) => boucle.pas(dt || 1 / 30, n || 1);
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', demarrer); else setTimeout(demarrer, 0);
})(window);
