/* Microcosmes — mc-coquille.js : la coquille. La salle des appareils, le poste d'observation (oculaire ou écran, appareil, tiroir),
   la boucle de rendu, la platine au doigt, la mesure à deux points, la photo, la fiche. Les appareils (mc-droit.js…) s'enregistrent ici :
   MC.enregistrer(id, { nom, epoque, couleurs:[fond1, fond2, texte], icone, monter(poste) → instance }).
   instance : { reglages(t) → R pour MCOPT.rendre, pas(dt,t), anime() → bool, surScene(sc), lecture() → { titre, grands:[[nom,valeur]] }, rond, vivants, detruire() }.
   Global MC. */
(function () {
  'use strict';
  const MC = (window.MC = window.MC || {});
  const $ = (s) => document.querySelector(s);
  const P = window.MCP, h = P.h;
  const ORDRE = ['stereo', 'droit', 'inverse', 'meb', 'met', 'audela'];
  const E = (MC.etat = { app: null, scene: null, cx: 0, cy: 0, vitesse: 1, sale: true, mesure: null, mesurer: false, t: 0, liste: [] });
  MC.appareils = MC.appareils || {};
  MC.enregistrer = (id, def) => { def.id = id; MC.appareils[id] = def; };
  const enVoyage = () => document.body.classList.contains('mc-voyage');
  let inst = null, poste = null, opt = null, ctxV = null, ctxT = null, budget = matchMedia('(max-height:480px)').matches ? 800 : 900, moyenne = 16, comptes = 0, dernier = 0, tempsEcoule = 0, noteMinuteur = 0;
  Object.assign(MC, { rejouer, releve, vueActuelle: () => derR });
  const gpu = () => $('#gpu'), viv = () => $('#viv'), trait = () => $('#trait'), oc = () => $('#oculaire');
  const fournisseur = () => window.MCSCENES || window.MC_ESSAI;

  // ---------------- la salle ----------------
  const ICONES = {
    stereo: '<svg viewBox="0 0 100 100"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M34 12l-6 34M66 12l6 34"/><rect x="22" y="44" width="56" height="16" rx="5"/><path d="M40 60v14h20V60M30 86h40M50 74v12"/></g></svg>',
    droit: '<svg viewBox="0 0 100 100"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M52 10l12 28M56 22l-18 10 10 24M44 56v12M36 70h16"/><path d="M26 90h50M30 80h40M62 30c18 4 22 36 4 52"/></g></svg>',
    inverse: '<svg viewBox="0 0 100 100"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="36" width="72" height="50" rx="8"/><path d="M30 36V20h40v16M38 20v-8h24v8M26 68h48M50 86V76"/></g></svg>',
    meb: '<svg viewBox="0 0 100 100"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="22" width="48" height="60" rx="5"/><circle cx="36" cy="46" r="13"/><path d="M68 34h20v48H68zM74 46h8M74 56h8M74 66h8"/></g></svg>',
    met: '<svg viewBox="0 0 100 100"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M42 8h16v14H42zM38 22h24l-4 14H42zM40 36h20v36H40zM30 72h40v14H30z"/><path d="M68 50h14M18 50h14"/></g></svg>',
    audela: '<svg viewBox="0 0 100 100"><g fill="none" stroke="currentColor" stroke-width="5"><circle cx="50" cy="50" r="6"/><ellipse cx="50" cy="50" rx="38" ry="14"/><ellipse cx="50" cy="50" rx="38" ry="14" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="38" ry="14" transform="rotate(120 50 50)"/></g></svg>',
  };
  function salle() {
    const S = $('#salle'); S.innerHTML = '';
    S.append(h('h1', {}, 'Microcosmes'), h('p', { class: 'sous' }, 'Choisis un appareil : chacun montre l\u2019invisible à sa façon.'));
    const et = h('div', { class: 'etagere' });
    const ids = ORDRE.filter((i) => MC.appareils[i]).concat(Object.keys(MC.appareils).filter((i) => ORDRE.indexOf(i) < 0));
    for (const id of ids) {
      const a = MC.appareils[id], c = a.couleurs || ['#3a2c1b', '#17120c', '#f3e3b8'];
      const img = window.MC_APP_IMG && window.MC_APP_IMG[id];
      const vit = h('div', { class: 'vitrine', style: 'color:' + c[2] });
      if (img) vit.append(h('img', { src: img, alt: '', draggable: 'false' })); else vit.innerHTML = a.icone || ICONES[id] || '';
      const b = h('button', { class: 'carte', style: '--c1:' + c[0] + ';--c2:' + c[1] + ';--t:' + c[2], 'aria-label': a.nom }, vit, h('div', { class: 'nom' }, a.nom), h('div', { class: 'epoque' }, a.epoque || ''));
      b.addEventListener('click', () => { if (window.MCSON) MCSON.init(); entrer(id); });
      et.append(b);
    }
    S.append(et);
    if (MC.accueil) MC.accueil(S);      // voyage et carnet (mc-carnet.js)
    // l'atlas de tous les sujets (mc-fiches.js) : on peut le feuilleter sans entrer dans un appareil
    if (window.ATLAS && MC.atlas) { const at = h('button', { class: 'btn atlas-salle', type: 'button' }, 'Atlas des sujets'); at.addEventListener('click', () => MC.atlas.ouvrir('')); S.append(at); }
    $('#salle').hidden = false; $('#poste').hidden = true;
  }
  MC.salle = salle;

  // ---------------- le poste ----------------
  function entrer(id, scene) {
    const def = MC.appareils[id]; if (!def) return;
    sortir(true);
    E.app = id; E.cx = E.cy = 0; E.vitesse = 1; E.mesure = null; E.mesurer = false; E.scene = null;
    $('#salle').hidden = true; $('#poste').hidden = false; $('#poste').dataset.app = id;
    $('#b-mesure').classList.remove('on'); $('#b-lent').hidden = true;
    const root = $('#appareil'); root.innerHTML = '';
    if (window.MC_APP_IMG && MC_APP_IMG[id]) root.append(h('img', { class: 'fond-appareil', src: MC_APP_IMG[id], alt: '', draggable: 'false' }));
    poste = fabriquerPoste(root);
    inst = def.monter(poste);
    const o = oc(); o.className = inst.rond ? 'rond' : 'ecran'; if (inst.cadreVert) o.classList.add('cadre-ecran-vert');
    if (!opt) opt = MCOPT.creer(gpu());
    gpu().style.visibility = inst.modele ? 'hidden' : '';
    viv().style.display = inst.vivants === false && !inst.modele ? 'none' : ''; $('#b-mesure').hidden = !!inst.modele;
    ctxV = viv().getContext('2d'); ctxT = trait().getContext('2d');
    dimensionner(); $('#t-titre').innerHTML = ''; $('#t-titre').append(def.nom, h('small', {}, def.epoque || ''));
    tiroir(); if (history.replaceState) { try { history.replaceState(null, '', '#' + id); } catch (e) { /* file:// */ } }
    const l = scene ? { id: scene } : E.liste[0]; let pret = Promise.resolve(null); if (l) pret = chargerScene(l.id);
    E.sale = true; if (!MC._boucle) { MC._boucle = true; requestAnimationFrame(boucle); }
    return pret;
  }
  function sortir(silence) {
    if (inst && inst.detruire) { try { inst.detruire(); } catch (e) { /* rien */ } }
    inst = null; poste = null; clearTimeout(noteMinuteur); $('#note').hidden = true; if (window.MCSON) { MCSON.pompe(false); MCSON.bourdon(false); MCSON.ventilo(false); MCSON.balayage(false); }
    if (!silence) { E.app = null; salle(); if (history.replaceState) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file:// */ } } }
  }
  let pieces = [];                       // toutes les commandes du poste, dans l'ordre de fabrication : le carnet relit et rejoue leurs valeurs
  for (const nom of ['molette', 'revolver', 'levier', 'touches', 'interrupteur']) { const f = P[nom]; P[nom] = (o) => { const k = f(o); pieces.push(k); return k; }; }
  function fabriquerPoste(root) {
    pieces = [];
    const p = {
      hote: root, pieces: P, son: window.MCSON, etat: E,
      bloc(titre, ...kids) { const b = h('div', { class: 'bloc' }); if (titre) b.append(h('div', { class: 't' })), b.firstChild.textContent = titre; const c = h('div', { class: 'cor' }); for (const k of kids) if (k) c.append(k.el || k); b.append(c); return b; },
      rangee(...kids) { const r = h('div', { class: 'rangee' }); for (const k of kids) if (k) r.append(k.el || k); root.append(r); return r; },
      aide(txt) { return h('div', { class: 'aide' }, txt); },
      sale() { E.sale = true; },
      note(txt, ms, petit) { if (enVoyage()) return; const n = $('#note'); n.classList.toggle('petit', !!petit); n.classList.remove('fondu'); n.onclick = () => { n.hidden = true; }; n.textContent = txt || ''; n.hidden = !txt; clearTimeout(noteMinuteur); if (txt) noteMinuteur = setTimeout(() => { n.classList.add('fondu'); setTimeout(() => { if (n.classList.contains('fondu')) n.hidden = true; }, 900); }, ms || 9000); },
      deplacer(dx, dy) { deplacer(dx, dy); },
      centrer() { E.cx = E.cy = 0; E.sale = true; },
      get scene() { return E.scene; },
      taille() { return oc().getBoundingClientRect().width; },
    };
    return p;
  }
  function limites() {
    const sc = E.scene; if (!sc || sc.repete || sc.modele || !sc.niveaux[0]) return [1e7, 1e7];
    const w = sc.niveaux[0].w_um; return [w * .5, w * .5];
  }
  function deplacer(dx, dy) {
    const L = limites(); const a = inst && inst.rotation ? inst.rotation() : 0, c = Math.cos(a), s = Math.sin(a);
    const wx = c * dx - s * dy, wy = s * dx + c * dy;
    E.cx = Math.max(-L[0], Math.min(L[0], E.cx + wx)); E.cy = Math.max(-L[1], Math.min(L[1], E.cy + wy)); E.sale = true;
  }
  // glisser sur le champ = pousser la lame (platine) ; deux points en mode « mesurer »
  function branchementChamp() {
    const o = oc(); let actif = null;
    o.addEventListener('pointerdown', (e) => {
      if (window.MCSON) MCSON.init();
      const r = o.getBoundingClientRect();
      if (E.mesurer) { const pt = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; E.mesure = E.mesure && E.mesure.length < 2 ? E.mesure.concat([pt]) : [pt]; E.sale = true; return; }
      o.setPointerCapture(e.pointerId); actif = { x: e.clientX, y: e.clientY, id: e.pointerId, x0: e.clientX, y0: e.clientY, court: true }; o.classList.add('tenu');
    });
    o.addEventListener('pointermove', (e) => {
      if (!actif || actif.id !== e.pointerId) return; const r = o.getBoundingClientRect(), champ = champActuel();
      if (Math.hypot(e.clientX - actif.x0, e.clientY - actif.y0) > 7) actif.court = false;
      const k = champ / r.width; deplacer(-(e.clientX - actif.x) * k, -(e.clientY - actif.y) * k); actif.x = e.clientX; actif.y = e.clientY;
      if (inst && inst.surGlisse) inst.surGlisse();
    });
    const fin = (e) => {
      if (actif && e.type === 'pointerup' && actif.court && E.scene && E.scene.toucher && E.vue) {
        const r = o.getBoundingClientRect(), V = E.vue;
        const x = V.cx + ((e.clientX - r.left) / r.width - .5) * V.champ_um, y = V.cy + ((e.clientY - r.top) / r.height - .5) * V.champ_um;
        let d = null; try { d = E.scene.toucher(x, y); } catch (er) { d = null; }
        if (d && poste) { let c = ''; try { const k = E.scene.compteur(); c = '  (' + k.trouvees + '/' + k.total + ')'; } catch (er) { /* rien */ } memoriser(d); poste.note((d.nouvelle ? 'Trouv\u00E9 ! ' : '') + d.titre + c, 4500, true); if (window.MCSON && d.nouvelle) MCSON.bip(1175, .18); }
      }
      actif = null; o.classList.remove('tenu');
    };
    o.addEventListener('pointerup', fin); o.addEventListener('pointercancel', fin);
    o.addEventListener('dblclick', () => { if (!E.mesurer) { E.cx = E.cy = 0; E.sale = true; } });
  }
  let derR = null;
  const champActuel = () => (derR && derR.champ) || 500;

  // ---------------- tiroir ----------------
  function tiroir() {
    const f = fournisseur(); let l = inst && inst.liste ? inst.liste() : f ? f.liste().filter((x) => !x.appareils || x.appareils.indexOf(E.app) >= 0) : [];
    if (!l.length && window.MC_ESSAI && f !== window.MC_ESSAI) l = MC_ESSAI.liste().filter((x) => x.appareils.indexOf(E.app) >= 0);
    E.liste = l; const box = $('#lames'); box.innerHTML = '';
    for (const x of l) {
      const v = x.vignette ? h('img', { src: (window.MC_IMG && MC_IMG[x.vignette]) || x.vignette, alt: '', draggable: 'false' }) : h('span', { class: 'vign', style: 'background:' + (x.couleur || '#556') });
      const b = h('button', { class: 'lame', 'data-id': x.id, 'aria-label': x.nom }, v, x.nom); b.addEventListener('click', () => chargerScene(x.id)); box.append(b);
    }
  }
  function chargerScene(id) {
    if (!inst) return Promise.resolve(null);
    if (inst.modele) { document.querySelectorAll('.lame').forEach((b) => b.classList.toggle('on', b.dataset.id === id)); E.scene = { id, nom: id, modele: true, niveaux: [] }; E.trouvailles = {}; inst.charger(id); E.sale = true; return Promise.resolve(E.scene); }
    const f = (window.MCSCENES && E.liste.length && MCSCENES.liste().some((x) => x.id === id)) ? MCSCENES : window.MC_ESSAI;
    const app = E.app;
    document.querySelectorAll('.lame').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
    const jeton = (chargerScene.n = (chargerScene.n || 0) + 1);
    return Promise.resolve(f.creer(id, app)).then((sc) => {
      if (E.app !== app || !inst || jeton !== chargerScene.n) return null;
      E.scene = sc; E.cx = E.cy = 0; E.mesure = null; E.trouvailles = {}; opt.scene(sc);
      $('#b-lent').hidden = !(sc.vivants && inst.vivants !== false);
      if (inst.surScene) inst.surScene(sc);
      if (sc.compat && sc.compat.niveau && sc.compat.niveau !== 'ok' && sc.compat.raisons && sc.compat.raisons.length) poste.note(sc.compat.raisons.join(' '), 12000);
      const l = E.liste.find((x) => x.id === id); $('#t-titre').lastChild.textContent = (MC.appareils[app].epoque || '') + (l ? ' · ' + l.nom : '');
      const bt = document.querySelector('.lame.on'), bx = $('#lames'); if (bt && bx) bx.scrollLeft = bt.offsetLeft - bx.clientWidth / 2 + bt.offsetWidth / 2;
      E.sale = true; return sc;
    }).catch((e) => { console.warn('scène', id, e); });
  }
  MC.chargerScene = chargerScene;

  // ---------------- rendu ----------------
  function dimensionner() {
    const r = oc().getBoundingClientRect(); if (!r.width) return;
    const px = Math.min(window.devicePixelRatio || 1, budget / r.width), n = Math.max(64, Math.round(r.width * px));
    for (const c of [gpu(), viv(), trait()]) if (c.width !== n || c.height !== n) { c.width = n; c.height = n; }
    if (opt) opt.vider(); E.sale = true;
  }
  new ResizeObserver(() => { if (!$('#poste').hidden) dimensionner(); }).observe(document.documentElement);
  function boucle(now) {
    requestAnimationFrame(boucle);
    if (!inst || document.hidden || $('#poste').hidden) { dernier = now; return; }
    const dt = Math.min(.5, (now - dernier) / 1000); dernier = now; tempsEcoule += dt; E.t = tempsEcoule;
    const anime = inst.anime ? inst.anime() : false, vivantsOn = E.scene && E.scene.vivants && inst.vivants !== false;
    if (inst.pas) inst.pas(dt, E.t);
    if (MC.surImage) MC.surImage(dt);
    // culture vivante : on la fait avancer avant de dessiner, et on ne redessine que si elle a changé
    if (E.scene && E.scene.vie && E.vue) { try { if (E.scene.vie.pas(dt * E.vitesse * (E.scene.accel || 1), dt * E.vitesse, E.vue)) { opt.vie(E.scene.vie); E.sale = true; } } catch (e) { console.warn('culture', e); E.scene.vie = null; } }
    if (!E.sale && !anime && !vivantsOn) return;
    if (comptes > 40 && moyenne > 45 && budget > 480) { budget -= 140; comptes = 0; dimensionner(); }   // définition baissée AVANT de dessiner : jamais d'image vide
    const t0 = performance.now();
    if (inst.modele) { const n0 = gpu().width; ctxV.clearRect(0, 0, n0, n0); ctxT.clearRect(0, 0, n0, n0); if (inst.dessiner2D) inst.dessiner2D(ctxV, n0, E.t, dt); const c0 = inst.lecture ? inst.lecture() : null; if (c0) $('#c-hg').textContent = c0.titre || ''; E.sale = false; return; }
    if (!E.scene || !opt) return;
    const R = inst.reglages(E.t); derR = R;
    const sc = E.scene;
    if (R.cx == null) R.cx = E.cx; if (R.cy == null) R.cy = E.cy;
    if (R.relief == null) R.relief = sc.relief_um || 20; if (R.z0 == null) R.z0 = sc.z0_um || 0;
    if (R.hdir == null) R.hdir = sc.hdir != null ? sc.hdir : -1; if (R.bire == null) R.bire = sc.info && sc.info.bire != null ? sc.info.bire : .15;
    if (R.rond == null) R.rond = inst.rond ? 1 : 0; R.t = E.t;
    if (E.sale || anime) opt.rendre(R);
    const n = gpu().width;
    ctxV.clearRect(0, 0, n, n);
    // les vivants suivent l'éclairage : ils brillent en fond noir, s'éteignent en fluorescence (rien ne les marque)
    const fv = filtreVivants(R.modeNom); if (viv().style.filter !== fv) viv().style.filter = fv;
    const pxum = n / R.champ, ON0 = R.ON || .25;
    const vue = { cx: R.cx, cy: R.cy, champ_um: R.champ, px_par_um: pxum, z_um: (R.z || 0) - (R.z0 || 0), pdc_um: MCOPT.physique.profondeurChamp(ON0, R.n || 1), ON: ON0, mode: R.modeNom || 'clair', appareil: E.app, vitesse: E.vitesse, flou: R.flou || 0, largeur_px: n, hauteur_px: n, t_s: E.t };
    if (R.vueExtra) { Object.assign(vue, R.vueExtra); if (sc.regler && (vue.accel != null || vue.temperature_C != null)) { try { sc.regler({ accel: vue.accel, temperature_C: vue.temperature_C }); } catch (e) { /* rien */ } } }
    E.vue = vue;
    if (sc.pas) { try { sc.pas(dt, vue); } catch (e) { /* rien */ } }
    if (sc.dernieresDecouvertes && poste) { try { const d = sc.dernieresDecouvertes(); if (d && d.length) { memoriser(d[0]); poste.note('Trouv\u00E9 ! ' + d[0].titre, 4500, true); if (window.MCSON) MCSON.bip(1175, .18); } } catch (e) { /* rien */ } }
    if (vivantsOn) { try { if (!sc.pas) sc.vivants.pas(dt, vue); sc.vivants.dessiner(ctxV, vue); } catch (e) { /* un vivant ne doit jamais arrêter le poste */ } }
    surimpression(R, n);
    const c = inst.lecture ? inst.lecture() : null; if (c) $('#c-hg').textContent = c.titre || ''; $('#c-bd').textContent = sc.vie ? sc.vie.texte() : '';
    E.sale = false;
    moyenne = moyenne * .92 + (performance.now() - t0) * .08;
    comptes++;
  }
  const filtreVivants = (m) => (m === 'sombre' ? 'brightness(3.4) saturate(0.75) contrast(1.1)' : m === 'fluo' ? 'brightness(0.3)' : 'none');
  function surimpression(R, n) {
    const c = ctxT; c.clearRect(0, 0, n, n);
    const pxum = n / R.champ, rond = inst.rond;
    if (inst.dessiner) inst.dessiner(c, n, R);
    // barre d'échelle
    if (!inst.sansBarre) { const um = MCOPT.physique.ronde(R.champ * .22), L = um * pxum, esp = n * .045;
    const x0 = rond ? n / 2 - L / 2 : n * .05, y0 = rond ? n * .9 : n - esp - 14;
    c.save(); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = Math.max(2, n / 260);
    c.strokeRect(x0, y0, L, Math.max(3, n / 150)); c.fillRect(x0, y0, L, Math.max(3, n / 150));
    c.font = '600 ' + Math.round(n / 34) + 'px ui-monospace,Menlo,monospace'; c.textAlign = rond ? 'center' : 'left'; c.lineJoin = 'round';
    const tx = rond ? n / 2 : x0, ty = y0 - n * .012, txt = MCOPT.physique.texteLongueur(um);
    c.strokeText(txt, tx, ty); c.fillText(txt, tx, ty); c.restore(); }
    if (E.mesure && E.mesure.length) {
      c.save(); const pts = E.mesure.map((p) => [p[0] * n, p[1] * n]); c.lineWidth = Math.max(2, n / 200); c.strokeStyle = '#ffd36a'; c.fillStyle = '#ffd36a';
      if (pts.length === 2) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[1][0], pts[1][1]); c.stroke(); }
      for (const p of pts) { c.beginPath(); c.arc(p[0], p[1], n / 90, 0, 6.2832); c.fill(); }
      let msg = 'Touche le second point';
      if (pts.length === 2 && !E.mesureSignalee) { E.mesureSignalee = true; try { if (E.scene.signaler) E.scene.signaler('mesure'); } catch (e) { /* rien */ } }
      if (pts.length < 2) E.mesureSignalee = false;
      if (pts.length === 2) msg = '\u2248 ' + MCOPT.physique.texteLongueur(Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) / pxum);
      c.font = '700 ' + Math.round(n / 26) + 'px ui-monospace,Menlo,monospace'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#000'; c.strokeText(msg, n / 2, n * .12); c.fillStyle = '#ffd36a'; c.fillText(msg, n / 2, n * .12); c.restore();
    } else if (E.mesurer) { c.save(); c.font = '700 ' + Math.round(n / 26) + 'px ui-monospace,monospace'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#000'; c.strokeText('Touche le premier point', n / 2, n * .12); c.fillStyle = '#ffd36a'; c.fillText('Touche le premier point', n / 2, n * .12); c.restore(); }
  }

  const memoriser = (d) => { E.trouvailles = E.trouvailles || {}; E.trouvailles[(E.scene ? E.scene.id : '') + d.titre] = d; };
  // ---------------- fiche, photo, boutons ----------------
  // la fiche du sujet en cours (planche, preuve, références) : mc-fiches.js ; sans sujet, l'atlas de tous les sujets
  function fiche() {
    const sc = E.scene, cle = sc ? (sc.espece || (sc.modele ? sc.id : null)) : null;
    if (cle) MC.atlas.fiche(cle); else MC.atlas.ouvrir('');
  }
  // les réglages du poste, tels qu'on les rejouera : commandes dans l'ordre + état interne de l'appareil
  function releve() {
    const S = {}, src = (inst && inst.S) || {}; for (const k in src) { const v = src[k]; if (k === 'joy') continue; if (['number', 'string', 'boolean'].indexOf(typeof v) >= 0 || Array.isArray(v)) S[k] = JSON.parse(JSON.stringify(v)); }
    const sc = E.scene, e = sc && sc.echantillon && !/^pret-/.test(sc.echantillon.id) ? sc.echantillon : null;
    return { app: E.app, scene: sc ? sc.id : null, nom: sc ? sc.nom : '', echantillon: e, culture: sc && sc.vie ? sc.vie.etat() : null, cx: E.cx, cy: E.cy, vitesse: E.vitesse, S, pieces: pieces.map((k) => (k.enTransit ? { i: k.valeur() } : k.valeur())), champ: derR ? derR.champ : null };
  }
  function rejouer(r) {
    if (!r || !MC.appareils[r.app]) return Promise.resolve(false);
    if (r.echantillon && window.ECHANTILLON && !ECHANTILLON.sortir(r.echantillon.id)) ECHANTILLON.ranger(r.echantillon);
    return entrer(r.app, r.scene).then(() => {
      if (!inst) return false; (r.pieces || []).forEach((v, i) => { const k = pieces[i]; if (!k || v == null) return; try { if (k.enTransit) k.regler(v.i, true); else k.regler(v); } catch (e) { /* commande disparue : on garde le reste */ } });
      for (const k in r.S || {}) { const v = r.S[k]; if (Array.isArray(v) && Array.isArray(inst.S[k])) { inst.S[k].length = 0; v.forEach((x) => inst.S[k].push(x)); } else inst.S[k] = v; }
      if (r.culture && E.scene && E.scene.vie && E.scene.vie.sim) { const s = E.scene.vie.sim, d = r.culture.ageH * 3600 - s.age_s; if (d > 60) { s.avancer(d, 900); E.scene.vie.version = 1; } }
      E.cx = r.cx || 0; E.cy = r.cy || 0; if (r.vitesse && r.vitesse !== E.vitesse) $('#b-lent').click(); $('#note').hidden = true; E.sale = true; return true;
    });
  }
  function photo() {
    if (!opt || !E.scene) return; const n = gpu().width; E.sale = true;
    const o = document.createElement('canvas'); o.width = o.height = n; const c = o.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, n, n); c.drawImage(gpu(), 0, 0); c.filter = filtreVivants(derR && derR.modeNom); c.drawImage(viv(), 0, 0); c.filter = 'none'; c.drawImage(trait(), 0, 0);
    if (window.MCSON) MCSON.clic(.8, 3000);
    try { if (E.scene.signaler) E.scene.signaler('photo'); } catch (e) { /* rien */ }
    if (MC.surPhoto) { MC.surPhoto(o, releve()); return; }   // le carnet propose de garder la photo, une note et les réglages
    MC.exporterPhoto(o, E.scene.id);
  }
  MC.exporterPhoto = (o, id) => {
    o.toBlob((b) => { if (!b) return; const nom = 'microcosmes-' + String(id || 'vue').replace(/^pret-/, '') + '.png'; if (window.SOCLE && SOCLE.exporter) { SOCLE.exporter(b, nom, 'image/png'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }, 'image/png');
  };
  function boutons() {
    $('#b-retour').onclick = () => sortir(false);
    $('#b-fiche').onclick = fiche;
    $('#b-photo').onclick = photo;
    $('#b-mesure').onclick = () => { E.mesurer = !E.mesurer; E.mesure = null; $('#b-mesure').classList.toggle('on', E.mesurer); E.sale = true; };
    $('#b-lent').onclick = () => { E.vitesse = E.vitesse === 1 ? .25 : 1; $('#b-lent').classList.toggle('on', E.vitesse !== 1); $('#b-lent').textContent = E.vitesse === 1 ? 'Vrai \u25B8 ralenti' : 'Ralenti \u00D74'; };
    $('#b-son').onclick = (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.style.opacity = on ? 1 : .45; if (window.MCSON) MCSON.muet(!on); };
    document.addEventListener('visibilitychange', () => { if (document.hidden && window.MCSON) { MCSON.pompe(false); MCSON.ventilo(false); MCSON.bourdon(false); MCSON.balayage(false); } else E.sale = true; });
  }
  MC.entrer = entrer; MC.instance = () => inst; MC.redessiner = () => { E.sale = true; };
  // Socle commun : écran gardé allumé, plein écran, retour d'Android.
  function socle() {
    const SO = window.SOCLE; if (!SO) return;
    SO.veille.garder();
    SO.plein.bouton($('#b-plein'));
    SO.retour.ajouter(() => {
      const d = $('#fiche'); if (d && d.open) { d.close(); return true; }
      if (!$('#poste').hidden) { sortir(false); return true; }
      return false;
    });
  }
  MC.demarrer = function () {
    boutons(); branchementChamp(); salle(); socle();
    // #inverse ouvre l'appareil ; #inverse=<identifiant> y pose l'échantillon envoyé par Cultures ou par le Laboratoire
    const m = (location.hash || '').replace('#', '').split('='), id = m[1] && decodeURIComponent(m[1]); if (m[0] && MC.appareils[m[0]]) entrer(m[0], id && window.ECHANTILLON && ECHANTILLON.sortir(id) ? id : null);
  };
})();
