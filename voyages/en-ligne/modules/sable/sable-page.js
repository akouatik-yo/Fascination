/* Voyages — briques/sable · la page autonome : scènes, outils, réglages, son, souffle au micro, immersion.
   Conventions de page reprises de briques/lave et briques/feu (titre, sélecteur en pilule, barre d'outils,
   panneau, bulle, interface qui s'efface, réglages mémorisés sous try, écran gardé allumé). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const memo = (() => { try { return JSON.parse(localStorage.getItem('voyages-sable') || '{}') || {}; } catch (e) { return {}; } })();
  const garder = () => { try { localStorage.setItem('voyages-sable', JSON.stringify(memo)); } catch (e) { /* rien */ } };
  const prm = new URLSearchParams(location.search);
  const r = Object.assign({ scene: 'dunes', outil: 'sculpter', vent: 1, debit: 1, auto: true, lumiere: 'reelle', lunea: 'reelle', halo: 1, poussiere: 1, profondeur: 1, eclats: 1, son: false, pluie: 'auto' }, memo);
  if (prm.get('scene')) r.scene = prm.get('scene');
  if (prm.get('lumiere')) r.lumiere = prm.get('lumiere');
  if (prm.get('lune')) r.lunea = prm.get('lune');
  r.son = false; // le son ne démarre que sur un geste

  const SCENES = {
    dunes: { titre: 'Dune vivante', sous: 'un filet de sable au couchant', voir: 'Un filet de sable tombe sur des dunes en lumière rasante et construit un relief qui s’effondre en avalanches', note: 'Le filet construit une crête ; la pente se charge entre ~31° et ~37°, puis une langue de coulée descend et laisse une trace striée, plus sombre. Le vent fait migrer les dunes ; la couleur du filet change lentement et révèle des couches.', outils: ['sculpter', 'digue', 'mouiller', 'souffler', 'filet'] },
    archipel: { titre: 'Archipel', sous: 'des plateaux suspendus, la nuit', voir: 'Cinq plateaux de bronze pendus à des chaînes, les uns sous les autres ; le sable s’y accumule, ils penchent, grincent, puis basculent et se vident en cascade dans une vitrine où le sable écrit des strates', note: 'Chaque plateau pivote sur son anse ; un loquet le retient. Le sable s’accumule, le plateau penche à petits coups, grince, quelques grains filent au bord bas… puis il bascule et se vide sur ceux du dessous, qui peuvent céder à leur tour. Un nuage arrose : le sable mouillé tient en tours, en surplombs, puis s’effondre. La vitrine garde chaque basculement en une couche colorée ; elle se vide lentement par le fond et un tourbillon remonte le sable.', outils: ['pousser', 'arroser', 'sculpter', 'mouiller', 'souffler', 'filet'] },
  };
  const AIDE = {
    pousser: 'Pousser · touche un plateau pour appuyer dessus, glisse pour le balancer',
    arroser: 'Arroser · glisse pour déplacer le nuage ; un toucher lance une averse',
    sculpter: 'Sculpter · glisse lentement pour creuser un sillon, vite pour balayer la pente',
    digue: 'Digue · trace un bourrelet qui retient le sable jusqu’à ce qu’il cède',
    breche: 'Brèche · touche une terrasse : sa corniche cède, la cascade descend',
    mouiller: 'Mouiller · le sable mouillé tient debout ; en séchant, il s’effondre',
    souffler: 'Souffler · glisse pour soulever le sable et le pousser',
    filet: 'Filet · glisse pour déplacer le point de chute',
  };
  if (!SCENES[r.scene]) r.scene = 'dunes';
  if (!SCENES[r.scene].outils.includes(r.outil)) r.outil = 'sculpter';

  /* le son */
  const son = window.SABLE_SON ? window.SABLE_SON.creer() : null;
  let micro = null, microActif = false;

  /* le moteur */
  const m = window.SABLE.creer($('scene'), Object.assign({}, r, {
    quandImage(img) { if (son && son.actif) son.maj(img.son, img.filet[4], img.stats); },
    quandGeste(outil, phase, v) { if (son && son.actif) son.geste(outil, phase, v); vibre(outil, phase, v); },
  }));
  window.__sable = m; // pour les essais
  setTimeout(() => { $('attente').style.opacity = 0; }, 400);

  let bulleT = 0;
  function dire(t, ms) { const b = $('bulle'); b.textContent = t; b.style.opacity = 1; clearTimeout(bulleT); bulleT = setTimeout(() => { b.style.opacity = 0; }, ms || 3800); }
  function regler(o) {
    if (o.scene && SCENES[o.scene] && !SCENES[o.scene].outils.includes(o.outil || r.outil)) o.outil = 'sculpter';
    Object.assign(r, o); for (const k in o) if (k !== 'son' && k !== 'pause') memo[k] = o[k]; garder(); m.regler(o); montrer();
  }

  // retour au toucher, discret, là où l'appareil vibre (Android) ; rien ailleurs
  let vibreT = 0;
  function vibre(outil, phase, v) {
    try {
      if (!navigator.vibrate) return;
      const t = performance.now();
      if (outil === 'breche' && phase === 'bas') { navigator.vibrate([35, 60, 45, 90, 65]); vibreT = t; return; }
      if (outil === 'pousser' && phase === 'bas') { navigator.vibrate(18); vibreT = t; return; }
      if (phase !== 'bouge' || t - vibreT < (v > 1.25 ? 140 : 90)) return;
      vibreT = t;
      navigator.vibrate(outil === 'sculpter' ? (v > 1.25 ? 22 : 7) : outil === 'digue' ? 14 : 0);
    } catch (e) { /* rien */ }
  }

  /* la rangée de contexte */
  function montrerCtx() {
    const c = $('ctx'); c.innerHTML = '';
    const bouton = (html, titre, fn, cls) => { const b = document.createElement('button'); b.className = 'bouton' + (cls ? ' ' + cls : ''); b.innerHTML = html; b.title = titre; b.onclick = fn; c.appendChild(b); return b; };
    if (r.outil === 'souffler') {
      const b = bouton('<svg viewBox="0 0 24 24"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3"/></svg>' + (microActif ? 'Micro actif' : 'Souffler au micro'),
        'Souffle vers l’appareil : une rafale soulève le sable. Le navigateur te demande d’abord l’autorisation du micro.', async () => {
          if (microActif) { arreterMicro(); montrerCtx(); return; }
          if (!window.SABLE_SON || !window.SABLE_SON.Souffle) return;
          b.disabled = true;
          micro = new window.SABLE_SON.Souffle();
          const res = await micro.demarrer(() => { arreterMicro(); montrerCtx(); });
          b.disabled = false;
          microActif = !!res.ok; if (!res.ok) { micro = null; dire(res.erreur, 4500); } else dire('Souffle doucement vers l’appareil.', 2500);
          montrerCtx();
        });
      b.setAttribute('aria-pressed', String(microActif));
    }
    bouton('<svg viewBox="0 0 24 24"><path d="M3 20.5h18"/><path d="M4 20c2.5-7 5-11 8-11 1.6 0 2.6 1.2 3.4 3"/><path d="M15 11.5l2 3.5 2.5-1 1 3.5"/></svg>' + (r.scene === 'archipel' ? 'Basculer' : 'Avalanche'),
      r.scene === 'archipel' ? 'Le plateau le plus chargé lâche : la cascade descend' : 'La pente sous le filet cède d’un coup', () => { m.action('avalanche'); if (son && son.actif) son.geste('breche', 'bas', 0); vibre('breche', 'bas', 0); }, 'fort');
  }
  function arreterMicro() { if (micro) micro.arreter(); micro = null; microActif = false; m.regler({ micro: 0 }); }

  // [Lot 5] ce que dit le ciel réel (heure de l'appareil, lieu par défaut) : la note sous le réglage de lumière
  const CARD = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];
  const H = (d) => window.CIEL_REEL.heure(d);
  function ciel(C) {
    const so = C.soleil, lu = C.lune, dir = (az) => CARD[Math.round(az / 45) % 8];
    const phase = lu.nom + ', ' + Math.round(lu.fraction * 100) + ' % éclairée, ' + (lu.alt > -0.8 ? 'à ' + Math.round(lu.alt) + '° vers le ' + dir(lu.az) : 'sous l’horizon' + (C.leve ? ' (lever à ' + H(C.leve) + ')' : ''));
    if (r.scene === 'archipel') return (r.lunea === 'origine' ? 'Lune d’origine. ' : '') + 'Ciel du ' + C.lieu + ' à l’heure de l’appareil : ' + phase + '.';
    if (r.lumiere !== 'reelle') return 'Pour l’heure de l’appareil, choisis « à l’heure » : ' + C.regime + ', Soleil à ' + Math.round(so.alt) + '°.';
    return 'Ciel du ' + C.lieu + ' à l’heure de l’appareil : ' + C.regime + '. Soleil à ' + Math.round(so.alt) + '° vers le ' + dir(so.az) + '. Lune : ' + phase + '. Le ciel est celui de Nimbus, à la même heure ; la hauteur du Soleil sur les dunes est adoucie au-dessus de 12° pour garder les ombres longues.';
  }
  function montrer() {
    const S = SCENES[r.scene];
    document.title = S.titre;
    $('tTitre').textContent = S.titre;
    const C = m.ciel && m.ciel();
    const nuitD = r.lumiere === 'lune' || (r.lumiere === 'reelle' && C && C.regime.startsWith('nuit'));
    $('tSous').textContent = r.scene === 'dunes' && nuitD ? 'un filet de sable sous la lune' : r.scene === 'dunes' && r.lumiere === 'reelle' && C && C.soleil.alt > 14 ? 'un filet de sable en plein jour' : S.sous;
    $('nCiel').textContent = C ? ciel(C) : '';
    $('scene').setAttribute('aria-label', S.voir);
    $('nScene').textContent = S.note;
    for (const b of $('scenes').children) b.setAttribute('aria-checked', String(b.dataset.v === r.scene));
    for (const b of $('outils').children) { b.hidden = !S.outils.includes(b.dataset.v); b.setAttribute('aria-pressed', String(b.dataset.v === r.outil)); }
    for (const b of $('segVent').children) b.setAttribute('aria-pressed', String(+b.dataset.v === r.vent));
    for (const b of $('segDebit').children) b.setAttribute('aria-pressed', String(+b.dataset.v === r.debit));
    for (const b of $('segLum').children) b.setAttribute('aria-pressed', String(b.dataset.v === r.lumiere));
    for (const b of $('segLuneA').children) b.setAttribute('aria-pressed', String(b.dataset.v === r.lunea));
    for (const b of $('segPluie').children) b.setAttribute('aria-pressed', String(b.dataset.v === r.pluie));
    document.querySelectorAll('[data-pour]').forEach((e) => { e.hidden = e.dataset.pour !== r.scene; });
    $('iAuto').checked = r.auto; $('iSon').checked = !!(son && son.actif);
    $('iHalo').value = r.halo; $('oHalo').textContent = Math.round(r.halo * 100) + ' %';
    $('iPous').value = r.poussiere; $('oPous').textContent = Math.round(r.poussiere * 100) + ' %';
    $('iProf').value = r.profondeur; $('oProf').textContent = Math.round(r.profondeur * 100) + ' %';
    $('iEclats').checked = r.eclats > 0;
    $('aide').textContent = AIDE[r.outil] || '';
    $('bPause').textContent = r.pause ? 'Reprendre' : 'Pause';
    montrerCtx();
  }

  /* les commandes */
  for (const b of $('scenes').children) b.onclick = () => { if (b.dataset.v !== r.scene) { const o = { scene: b.dataset.v }; if (!SCENES[b.dataset.v].outils.includes(r.outil)) o.outil = 'sculpter'; regler(o); dire(SCENES[r.scene].note, 5200); } };
  for (const b of $('outils').children) b.onclick = () => { regler({ outil: b.dataset.v }); };
  for (const b of $('segVent').children) b.onclick = () => regler({ vent: +b.dataset.v });
  for (const b of $('segDebit').children) b.onclick = () => regler({ debit: +b.dataset.v });
  for (const b of $('segLum').children) b.onclick = () => regler({ lumiere: b.dataset.v });
  for (const b of $('segLuneA').children) b.onclick = () => regler({ lunea: b.dataset.v });
  for (const b of $('segPluie').children) b.onclick = () => regler({ pluie: b.dataset.v });
  $('iAuto').onchange = (e) => regler({ auto: e.target.checked });
  $('iSon').onchange = (e) => { if (son) son.allumer(e.target.checked); montrer(); };
  $('iHalo').oninput = (e) => regler({ halo: +e.target.value });
  $('iPous').oninput = (e) => regler({ poussiere: +e.target.value });
  $('iProf').oninput = (e) => regler({ profondeur: +e.target.value });
  $('iEclats').onchange = (e) => regler({ eclats: e.target.checked ? 1 : 0 });
  $('bPause').onclick = () => regler({ pause: !r.pause });
  $('bNouveau').onclick = () => { m.regler({ nouveau: true }); dire('Un nouveau paysage se forme…', 2200); };
  $('bPlein').onclick = async () => {
    try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); else await document.exitFullscreen(); } catch (e) { /* rien */ }
    garderEveille();
  };
  // [Lot 5] photo de la scène seule (sans les commandes), PNG nommé d'après la scène, la date et l'heure de l'appareil
  async function photographier() {
    try {
      const c = await m.photo(); if (!c) { dire('Pas encore prête : réessaie dans un instant'); return; }
      const d = new Date(), z = (n) => String(n).padStart(2, '0');
      const nom = 'voyages-sable-' + r.scene + '-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + 'h' + z(d.getMinutes()) + '.png';
      c.toBlob((b) => {
        if (!b) { dire('Impossible de créer l’image'); return; }
        SOCLE.exporter(b, nom, 'image/png', { message: false }).then((ok) => { if (ok) dire('Image enregistrée', 2600); });
      }, 'image/png');
    } catch (e) { dire('Impossible de créer l’image'); }
  }
  $('bPhoto').onclick = photographier;
  $('bReglages').onclick = () => { const p = $('panneau'); p.hidden = !p.hidden; $('bReglages').setAttribute('aria-expanded', String(!p.hidden)); };
  addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.key === '1') regler({ scene: 'dunes' });
    else if (e.key === '2') regler({ scene: 'archipel' });
    else if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey) photographier();
    else if (e.key === ' ') { e.preventDefault(); regler({ pause: !r.pause }); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') regler({ scene: r.scene === 'dunes' ? 'archipel' : 'dunes' });
    reveiller();
  });

  /* le doigt sur le sable */
  const el = $('scene');
  let actif = null;
  el.addEventListener('pointerdown', (e) => {
    if (actif !== null) return;
    reveiller();
    if (son && !son.dejaPropose) son.dejaPropose = true;
    if (!$('panneau').hidden) { $('panneau').hidden = true; $('bReglages').setAttribute('aria-expanded', 'false'); }
    if (m.pointeur('bas', e.clientX, e.clientY)) { actif = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } }
  });
  // les points d'un tracé rapide (évènements groupés) sont donnés au moteur, qui les filtre ; le point prévu ne sert qu'au curseur affiché.
  // Sans ces méthodes, le seul évènement reçu : comportement d'avant.
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== actif) return;
    let l = null, pr = null;
    try { l = e.getCoalescedEvents ? e.getCoalescedEvents() : null; } catch (x) { l = null; }
    try { pr = e.getPredictedEvents ? e.getPredictedEvents() : null; } catch (x) { pr = null; }
    const ex = {};
    if (l && l.length > 1) ex.avant = l.slice(0, -1).map((q) => ({ x: q.clientX, y: q.clientY, dt: Math.max(0, e.timeStamp - q.timeStamp) / 1000 }));
    if (pr && pr.length) { const q = pr[pr.length - 1]; ex.predit = { x: q.clientX, y: q.clientY }; }
    m.pointeur('bouge', e.clientX, e.clientY, ex);
  });
  const fin = (e) => { if (e.pointerId !== actif) return; m.pointeur('haut', e.clientX, e.clientY); actif = null; };
  el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);

  /* l'interface s'efface, l'écran reste allumé */
  let calmeT = 0;
  function reveiller() { document.body.classList.remove('calme'); clearTimeout(calmeT); calmeT = setTimeout(() => { if ($('panneau').hidden) document.body.classList.add('calme'); }, 6500); }
  ['pointerdown', 'pointermove', 'keydown'].forEach((t) => addEventListener(t, (e) => { if (t !== 'pointermove' || e.pointerType !== 'mouse' || e.buttons) reveiller(); }, { passive: true }));
  addEventListener('mousemove', reveiller, { passive: true });
  let verrou = null;
  async function garderEveille() { try { if (navigator.wakeLock && !verrou) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } } catch (e) { /* rien */ } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) garderEveille(); else if (microActif) { arreterMicro(); montrerCtx(); } });
  addEventListener('pointerdown', garderEveille, { once: true });

  /* le souffle au micro, lu à chaque image */
  let tPrec = performance.now();
  (function souffleBoucle(t) {
    requestAnimationFrame(souffleBoucle);
    const dt = Math.min(0.1, (t - tPrec) / 1000); tPrec = t;
    if (micro && microActif) { const n = micro.niveau(dt); m.regler({ micro: n }); }
  })(tPrec);

  if (!m.rendu && !m.repli) dire('Cet appareil ne peut pas afficher le sable.', 8000);
  else if (!m.rendu) dire('Affichage simplifié : WebGL2 manque sur cet appareil.', 5000);
  montrer(); reveiller();
  // le retour (Android, languette de la boutique) ferme d'abord le panneau ouvert
  SOCLE.retour.ajouter(() => { const p = $('panneau'); if (p && !p.hidden) { p.hidden = true; $('bReglages').setAttribute('aria-expanded', 'false'); return true; } return false; });
})();
