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

  async function basculerMicro() {
    if (microActif) { arreterMicro(); montrer(); return; }
    if (!window.SABLE_SON || !window.SABLE_SON.Souffle) return;
    micro = new window.SABLE_SON.Souffle();
    const res = await micro.demarrer(() => { arreterMicro(); montrer(); });
    microActif = !!res.ok; if (!res.ok) { micro = null; dire(res.erreur, 4500); } else dire('Souffle doucement vers l’appareil.', 2500);
    montrer();
  }
  function avalanche() { m.action('avalanche'); if (son && son.actif) son.geste('breche', 'bas', 0); vibre('breche', 'bas', 0); }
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
    $('scene').setAttribute('aria-label', S.voir);
    if (window.SABLE_PAGE && window.SABLE_PAGE.quandChange) window.SABLE_PAGE.quandChange();
  }
  function aller(id) {
    if (id === r.scene || !SCENES[id]) return;
    const o = { scene: id }; if (!SCENES[id].outils.includes(r.outil)) o.outil = 'sculpter';
    regler(o); dire(SCENES[r.scene].note, 5200);
  }
  let sonActif = false;
  const majSon = (on) => { sonActif = on; if (son) son.allumer(on); };
  addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const act = (id) => { if (window.SABLE_PAGE.menu) window.SABLE_PAGE.menu.actionner(id); };
    if (e.key === '1') aller('dunes');
    else if (e.key === '2') aller('archipel');
    else if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey) act('photo');
    else if (e.key === ' ') { e.preventDefault(); act('pause'); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') aller(r.scene === 'dunes' ? 'archipel' : 'dunes');
    reveiller();
  });

  /* le doigt sur le sable */
  const el = $('scene');
  let actif = null;
  el.addEventListener('pointerdown', (e) => {
    if (actif !== null) return;
    reveiller();
    if (son && !son.dejaPropose) son.dejaPropose = true;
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
  function reveiller() { document.body.classList.remove('calme'); clearTimeout(calmeT); calmeT = setTimeout(() => { document.body.classList.add('calme'); }, 6500); }
  ['pointerdown', 'pointermove', 'keydown'].forEach((t) => addEventListener(t, (e) => { if (t !== 'pointermove' || e.pointerType !== 'mouse' || e.buttons) reveiller(); }, { passive: true }));
  addEventListener('mousemove', reveiller, { passive: true });
  let verrou = null;
  async function garderEveille() { try { if (navigator.wakeLock && !verrou) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } } catch (e) { /* rien */ } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) garderEveille(); else if (microActif) { arreterMicro(); montrer(); } });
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
  window.SABLE_PAGE = { m, r, regler, SCENES, AIDE, dire, aller, ciel, avalanche, micro: basculerMicro, microActif: () => microActif, sonActif: () => sonActif, majSon, eveiller: garderEveille };
})();
