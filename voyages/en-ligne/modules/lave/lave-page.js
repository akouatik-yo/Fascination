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

  /* couleurs */
  const teintes = $('teintes');
  for (const [id, p] of Object.entries(window.LAVE.PALETTES)) {
    const b = document.createElement('button');
    b.className = 'teinte'; b.dataset.v = id; b.title = p.nom + ' — ' + p.sous; b.setAttribute('aria-label', p.nom);
    b.style.setProperty('--sw', `radial-gradient(circle at 35% 35%, ${p.swatch[0]}, ${p.swatch[1]})`);
    b.onclick = () => regler({ palette: id });
    teintes.appendChild(b);
  }
  function regler(o) {
    Object.assign(r, o); Object.assign(memo, o); garder();
    m.regler(o);
    montrer();
  }
  function seg(el, cle) {
    el.querySelectorAll('button').forEach((b) => { b.onclick = () => regler({ [cle]: b.dataset.v }); });
  }
  seg($('segOutil'), 'outil'); seg($('segVue'), 'vue'); seg($('segDef'), 'definition');
  $('scenes').querySelectorAll('button').forEach((b) => { b.onclick = () => regler({ scene: b.dataset.v }); });
  function montrer() {
    const sc = r.scene, S = SCENES[sc], outils = (window.LAVE.SCENES[sc] || {}).outils;
    $('scenes').querySelectorAll('button').forEach((b) => { b.setAttribute('aria-checked', String(b.dataset.v === sc)); b.tabIndex = b.dataset.v === sc ? 0 : -1; });
    $('tTitre').textContent = S.titre; $('tSous').textContent = S.sous;
    $('scene').setAttribute('aria-label', S.voir);
    document.body.classList.toggle('vide', sc !== 'lampe');
    document.querySelectorAll('[data-pour]').forEach((el) => { el.hidden = el.dataset.pour !== sc; });
    document.querySelectorAll('[data-sauf]').forEach((el) => { el.hidden = el.dataset.sauf === sc; });
    $('bCadre').hidden = $('sepCadre').hidden = sc !== 'lampe';
    teintes.hidden = sc === 'psyche';
    teintes.previousElementSibling.hidden = sc === 'psyche';
    $('lOutil').hidden = !!outils && outils.length < 2;
    $('segOutil').querySelectorAll('button').forEach((b) => { b.hidden = !!outils && !outils.includes(b.dataset.v); });
    $('lPuis').textContent = S.chaleur || 'Ampoule';
    $('panneau').querySelector('h2').textContent = sc === 'lampe' ? 'La lampe' : S.titre;
    teintes.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === r.palette)));
    for (const [el, cle] of [[$('segOutil'), 'outil'], [$('segVue'), 'vue'], [$('segDef'), 'definition']]) el.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === r[cle])));
    $('iPuis').value = r.puissance; $('oPuis').textContent = sc === 'lampe' ? Math.round(35 * r.puissance) + ' W' : Math.round(100 * r.puissance) + ' %';
    $('iVit').value = r.vitesse; $('oVit').textContent = '×' + (Math.round(r.vitesse * 100) / 100).toString().replace('.', ',');
    $('iDecor').checked = r.decor;
  }
  montrer();
  $('iPuis').oninput = (e) => regler({ puissance: +e.target.value });
  $('iVit').oninput = (e) => regler({ vitesse: +e.target.value });
  $('iDecor').onchange = (e) => regler({ decor: e.target.checked });
  $('iOn').onchange = (e) => m.regler({ allumee: e.target.checked });
  $('bCadre').onclick = () => regler({ cadrage: r.cadrage === 'gros' ? 'entiere' : 'gros' });
  $('bRecom').onclick = () => m.recommencer();
  let enPause = false;
  const pause = () => {
    enPause = !enPause; m.regler({ pause: enPause });
    $('bPause').innerHTML = enPause ? '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg>';
    $('bPause').setAttribute('aria-label', enPause ? 'Reprendre' : 'Pause');
  };
  $('bPause').onclick = pause;
  // [Lot 5] photo de la scène seule (sans les commandes), PNG nommé d'après la scène, la date et l'heure de l'appareil
  async function photographier() {
    try {
      const c = await m.photo(); if (!c) { signaler('Pas encore prête : réessaie dans un instant'); return; }
      const d = new Date(), z = (n) => String(n).padStart(2, '0');
      const nom = 'voyages-lave-' + r.scene + '-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + 'h' + z(d.getMinutes()) + '.png';
      c.toBlob((b) => {
        if (!b) { signaler('Impossible de créer l’image'); return; }
        SOCLE.exporter(b, nom, 'image/png', { message: false }).then((ok) => { if (ok) signaler('Image enregistrée'); });
      }, 'image/png');
    } catch (e) { signaler('Impossible de créer l’image'); }
  }
  function signaler(t) { const b = $('bulle'); b.textContent = t; b.style.left = '50%'; b.style.top = '40%'; b.style.opacity = 1; clearTimeout(bulleT); bulleT = setTimeout(() => { b.style.opacity = 0; }, 3200); }
  $('bPhoto').onclick = photographier;
  $('bReglages').onclick = () => { const p = $('panneau'); p.hidden = !p.hidden; $('bReglages').setAttribute('aria-expanded', String(!p.hidden)); };
  const plein = () => { const d = document; if (d.fullscreenElement) d.exitFullscreen && d.exitFullscreen(); else d.documentElement.requestFullscreen && d.documentElement.requestFullscreen().catch(() => {}); };
  $('bPlein').onclick = plein;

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
  const reveil = () => { document.body.classList.remove('calme'); clearTimeout(calme); calme = setTimeout(() => { if ($('panneau').hidden) document.body.classList.add('calme'); }, 5000); };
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
  // le bouton de la barre : le premier appui se voit (haut-parleur à ondes, teinte chaude)
  function majSon(on) {
    const b = $('bSon'); $('iSon').checked = on; b.setAttribute('aria-pressed', String(on)); b.style.color = on ? '#ffd9a0' : '';
    b.querySelector('.ondes').style.display = on ? '' : 'none'; b.querySelector('.croix').style.display = on ? 'none' : '';
  }
  $('iSon').onchange = (e) => { majSon(e.target.checked); basculerSon(e.target.checked); };
  $('bSon').onclick = () => { const on = !$('iSon').checked; majSon(on); basculerSon(on); };
  document.addEventListener('visibilitychange', () => { if (son) son.g.gain.setTargetAtTime(son.on && !document.hidden ? 0.17 : 0, son.c.currentTime, 0.3); });

  /* l'écran reste allumé pendant la contemplation (si le navigateur le permet) : demandé à l'affichage et au premier geste, repris au retour sur l'onglet */
  let verrou = null;
  async function garderEveille() { try { if (navigator.wakeLock && !verrou && !document.hidden) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } } catch (e) { verrou = null; } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) garderEveille(); });
  addEventListener('pointerdown', garderEveille, { once: true });
  garderEveille();

  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') { e.preventDefault(); pause(); }
    else if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey) photographier();
    else if (e.key === 'f' || e.key === 'F') plein();
    else if (e.key === 'c' || e.key === 'C') $('bCadre').click();
    else if (e.key === 'm' || e.key === 'M') $('bSon').click();
    else if (e.key === 'Escape') $('panneau').hidden = true;
    else if (/^[1-4]$/.test(e.key)) regler({ scene: ['lampe', 'nappe', 'boule', 'psyche'][+e.key - 1] });
    else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && document.activeElement && document.activeElement.closest && document.activeElement.closest('#scenes')) {
      const ids = ['lampe', 'nappe', 'boule', 'psyche'], i = (ids.indexOf(r.scene) + (e.key === 'ArrowRight' ? 1 : 3)) % 4;
      regler({ scene: ids[i] }); $('scenes').querySelector('[data-v="' + ids[i] + '"]').focus();
    }
  });
  // le retour (Android, languette de la boutique) ferme d'abord le panneau ouvert
  SOCLE.retour.ajouter(() => { const p = $('panneau'); if (p && !p.hidden) { p.hidden = true; $('bReglages').setAttribute('aria-expanded', 'false'); return true; } return false; });
})();
