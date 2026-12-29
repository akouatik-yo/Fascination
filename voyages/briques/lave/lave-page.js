/* Voyages — briques/lave · la page autonome (index.html) : commandes, immersion, son, mémoire des réglages */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const memo = (() => { try { return JSON.parse(localStorage.getItem('voyages-lave') || '{}') || {}; } catch (e) { return {}; } })();
  const garder = () => { try { localStorage.setItem('voyages-lave', JSON.stringify(memo)); } catch (e) { /* rien */ } };
  const r = Object.assign({ scene: 'lampe', palette: 'astro', cadrage: 'entiere', vue: 'cire', definition: 'fin', puissance: 1, vitesse: 1, decor: true, outil: 'remuer' }, memo);

  const m = window.LAVE.creer($('scene'), Object.assign({}, r, { banc: /[?&]banc\b/.test(location.search), quandPret: () => { $('attente').style.opacity = 0; } }));
  window.__lave = m; // pour les essais

  /* les scènes (le titre, ce que dit le lecteur d'écran, le réglage de la chaleur) */
  const SCENES = {
    lampe: { titre: 'Lampe à lave', sous: 'cire simulée en trois dimensions', chaleur: 'Ampoule', voir: 'Lampe à lave des années 1970, sa cire qui monte et redescend dans un liquide éclairé par l’ampoule' },
    nappe: { titre: 'La nappe', sous: 'la cire en plein écran', chaleur: 'Chauffe', voir: 'Une nappe de cire chaude en bas de l’écran, d’où montent et où retombent des gouttes, sur fond noir' },
    boule: { titre: 'La boule', sous: 'un cœur chaud au centre', chaleur: 'Cœur', voir: 'Une boule de cire autour d’un cœur chaud, qui lance des lobes et les reprend, sur fond noir' },
    psyche: { titre: 'Psyché', sous: 'lumière liquide, années 1970', chaleur: '', voir: 'Des gouttes de couleur qui tournent, s’étirent et se mêlent sur un fond de lumière projetée' },
  };
  if (!SCENES[r.scene]) r.scene = 'lampe';

  function regler(o) {
    Object.assign(r, o); Object.assign(memo, o); garder();
    m.regler(o);
    montrer();
    if (window.LAVE_PAGE.quandChange) window.LAVE_PAGE.quandChange();
  }
  function montrer() {
    const sc = r.scene, S = SCENES[sc];
    $('tTitre').textContent = S.titre; $('tSous').textContent = S.sous;
    $('scene').setAttribute('aria-label', S.voir);
    document.body.classList.toggle('vide', sc !== 'lampe');
  }
  montrer();
  let enPause = false;
  const pause = (v) => { enPause = v === undefined ? !enPause : !!v; m.regler({ pause: enPause }); };
  const bCadre = () => { if (r.scene === 'lampe') regler({ cadrage: r.cadrage === 'gros' ? 'entiere' : 'gros' }); };

  /* le doigt sur la lampe */
  const sc = $('scene');
  const bulle = $('bulle');
  let bulleT = 0;
  const pos = (e) => { const b = sc.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  sc.addEventListener('pointerdown', (e) => {
    try { sc.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
    const [x, y] = pos(e);
    const lu = m.pointeur('bas', x, y);
    if (lu) {
      bulle.innerHTML = '<b>' + lu.nom + '</b>' + lu.role;
      bulle.style.left = Math.min(Math.max(e.clientX, 150), window.innerWidth - 150) + 'px'; bulle.style.top = e.clientY + 'px'; bulle.style.opacity = 1;
      clearTimeout(bulleT); bulleT = setTimeout(() => { bulle.style.opacity = 0; }, 3500);
    }
  });
  // les points d'un geste rapide (évènements groupés du navigateur) vont au moteur, qui les filtre ; sans eux, le seul évènement reçu.
  // Les points prévus ne servent pas ici : le doigt agit sur la cire, rien n'est dessiné d'avance, donc rien à prévoir.
  sc.addEventListener('pointermove', (e) => {
    if (!(e.buttons || e.pointerType === 'touch')) return;
    const [x, y] = pos(e);
    let l = null; try { l = e.getCoalescedEvents ? e.getCoalescedEvents() : null; } catch (err) { l = null; }
    const b = sc.getBoundingClientRect();
    m.pointeur('bouge', x, y, l && l.length > 1 ? { avant: l.slice(0, -1).map((q) => ({ x: q.clientX - b.left, y: q.clientY - b.top, t: q.timeStamp })) } : undefined);
  });
  const leve = () => m.pointeur('haut');
  sc.addEventListener('pointerup', leve); sc.addEventListener('pointercancel', leve);

  /* immersion : les commandes s'effacent après un moment sans geste */
  let calme = 0;
  const reveil = () => { document.body.classList.remove('calme'); clearTimeout(calme); calme = setTimeout(() => { document.body.classList.add('calme'); }, 5000); };
  ['pointermove', 'pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, reveil, { passive: true }));
  reveil();

  /* son : souffle brun filtré et deux notes graves, fabriqués sur l'appareil (version V5) */
  let son = null;
  function basculerSon(on) {
    try {
      if (!son) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const c = new AC({ latencyHint: 0.1 }), g = c.createGain(); g.gain.value = 0; g.connect(window.SORTIE_AUDIO ? SORTIE_AUDIO.creer(c, { reglages: { ajustement: -0.85 } }).entree : c.destination); // sortie commune (brique son/sortie.js), réglages neutres, ajustement −0,85 dB = le gain de rattrapage du compresseur au repos : niveau inchangé
        const buf = c.createBuffer(1, c.sampleRate * 6, c.sampleRate), d = buf.getChannelData(0);
        let b = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.5; }
        const n = c.createBufferSource(); n.buffer = buf; n.loop = true;
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 460;
        n.connect(f).connect(g); n.start();
        for (const hz of [55, 82.406]) { const o = c.createOscillator(), l = c.createGain(); o.frequency.value = hz; l.gain.value = 0.018; o.connect(l).connect(g); o.start(); }
        son = { c, g, on: false };
      }
      son.on = on; son.c.resume();
      son.g.gain.setTargetAtTime(on && !document.hidden ? 0.17 : 0, son.c.currentTime, 0.65);
    } catch (e) { /* pas de son */ }
  }
  let sonActif = false;
  const majSon = (on) => { sonActif = on; basculerSon(on); };
  document.addEventListener('visibilitychange', () => { if (son) son.g.gain.setTargetAtTime(son.on && !document.hidden ? 0.17 : 0, son.c.currentTime, 0.3); });

  /* l'écran reste allumé pendant la contemplation (si le navigateur le permet) : demandé à l'affichage et au premier geste, repris au retour sur l'onglet */
  let verrou = null;
  async function garderEveille() { try { if (navigator.wakeLock && !verrou && !document.hidden) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } } catch (e) { verrou = null; } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) garderEveille(); });
  addEventListener('pointerdown', garderEveille, { once: true });
  garderEveille();

  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const act = (id) => { if (window.LAVE_PAGE.menu) window.LAVE_PAGE.menu.actionner(id); };
    if (e.key === ' ') { e.preventDefault(); act('pause'); }
    else if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey) act('photo');
    else if (e.key === 'f' || e.key === 'F') act('plein');
    else if (e.key === 'c' || e.key === 'C') bCadre();
    else if (e.key === 'm' || e.key === 'M') act('son');
    else if (/^[1-4]$/.test(e.key)) regler({ scene: ['lampe', 'nappe', 'boule', 'psyche'][+e.key - 1] });
  });
  window.LAVE_PAGE = { m, r, regler, pause, enPause: () => enPause, sonActif: () => sonActif, majSon };
})();
