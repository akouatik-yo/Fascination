/* Voyages — briques/lave · la page autonome (index.html) : commandes, immersion, son, mémoire des réglages */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const memo = (() => { try { return JSON.parse(localStorage.getItem('voyages-lave') || '{}') || {}; } catch (e) { return {}; } })();
  const garder = () => { try { localStorage.setItem('voyages-lave', JSON.stringify(memo)); } catch (e) { /* rien */ } };
  const r = Object.assign({ palette: 'astro', cadrage: 'entiere', vue: 'cire', definition: 'fin', puissance: 1, vitesse: 1, decor: true, outil: 'remuer' }, memo);

  const m = window.LAVE.creer($('scene'), Object.assign({}, r, { quandPret: () => { $('attente').style.opacity = 0; } }));
  window.__lave = m; // pour les essais

  /* couleurs */
  const teintes = $('teintes');
  for (const [id, p] of Object.entries(window.LAVE.PALETTES)) {
    const b = document.createElement('button');
    b.className = 'teinte'; b.dataset.v = id; b.title = p.nom + ' — ' + p.sous; b.setAttribute('aria-label', p.nom);
    b.style.background = `radial-gradient(circle at 35% 35%, ${p.swatch[0]}, ${p.swatch[1]})`;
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
  function montrer() {
    teintes.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === r.palette)));
    for (const [el, cle] of [[$('segOutil'), 'outil'], [$('segVue'), 'vue'], [$('segDef'), 'definition']]) el.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === r[cle])));
    $('iPuis').value = r.puissance; $('oPuis').textContent = Math.round(35 * r.puissance) + ' W';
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
  sc.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') { const [x, y] = pos(e); m.pointeur('bouge', x, y); } });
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
        const c = new AC(), g = c.createGain(); g.gain.value = 0; g.connect(c.destination);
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
  $('iSon').onchange = (e) => basculerSon(e.target.checked);
  document.addEventListener('visibilitychange', () => { if (son) son.g.gain.setTargetAtTime(son.on && !document.hidden ? 0.17 : 0, son.c.currentTime, 0.3); });

  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') { e.preventDefault(); pause(); }
    else if (e.key === 'f' || e.key === 'F') plein();
    else if (e.key === 'c' || e.key === 'C') $('bCadre').click();
    else if (e.key === 'm' || e.key === 'M') { $('iSon').checked = !$('iSon').checked; basculerSon($('iSon').checked); }
    else if (e.key === 'Escape') $('panneau').hidden = true;
  });
})();
