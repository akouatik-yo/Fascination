/* Microcosmes — mc-pieces.js : les pièces physiques des appareils, dessinées en SVG et manipulables au doigt
   (molette qu'on tourne, revolver qu'on fait pivoter, levier, touches, interrupteur, joystick, cadran, écran vert).
   Global MCP. Chaque pièce rend { el, valeur(), regler(v, silence), detruire() } ; toutes ≥ 56 px, toutes pilotables au clavier.
   Aucune dépendance. Le son passe par MCSON si présent. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const son = () => window.MCSON || { cran() {}, clic() {}, lourd() {}, crac() {}, init() {} };
  let uid = 0;
  const NS = 'http://www.w3.org/2000/svg';
  function h(tag, attrs, ...enfants) {
    const svg = /^(svg|g|circle|rect|path|line|text|defs|radialGradient|linearGradient|stop|polygon|ellipse)$/.test(tag);
    const e = svg ? document.createElementNS(NS, tag) : document.createElement(tag);
    for (const k in attrs || {}) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'class') e.setAttribute('class', v); else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); }
    for (const c of enfants) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  }
  // matières : trois tons (clair, moyen, sombre) + trait de repère
  const MATIERES = {
    laiton: ['#fbe7a1', '#c79a45', '#5d3f12', '#2a1b06'],
    chrome: ['#ffffff', '#b4bec8', '#4a525b', '#14181c'],
    noir: ['#7b828a', '#383d44', '#0e1114', '#e9eef2'],
    bakelite: ['#f0a14e', '#b4571d', '#3c1a09', '#fff3df'],
    creme: ['#fbf4de', '#d3c59b', '#7f7049', '#2c2512'],
    vert: ['#bfe9c8', '#5a9a6a', '#1c3d27', '#0b1b11'],
  };
  const matiere = (nom) => MATIERES[nom] || MATIERES.laiton;
  function degrade(defs, nom, m, mode) {
    const id = 'g' + (++uid);
    const g = h(mode === 'lin' ? 'linearGradient' : 'radialGradient', mode === 'lin' ? { id, x1: 0, y1: 0, x2: 1, y2: 1 } : { id, cx: '38%', cy: '32%', r: '78%' });
    g.append(h('stop', { offset: '0', 'stop-color': m[0] }), h('stop', { offset: '.55', 'stop-color': m[1] }), h('stop', { offset: '1', 'stop-color': m[2] }));
    defs.append(g); return 'url(#' + id + ')';
  }
  // petit filtre « un euro » : le doigt immobile ne tremble pas, le geste rapide ne traîne pas
  function unEuro(minCut, beta) {
    let x = null, dx = 0, t0 = 0; minCut = minCut || 1.4; beta = beta || 0.02;
    const al = (c, dt) => 1 / (1 + 1 / (TAU * c) / dt);
    return (v, t) => { if (x == null) { x = v; t0 = t; return v; } const dt = Math.max(.001, (t - t0) / 1000); t0 = t;
      const d = (v - x) / dt; dx += al(1, dt) * (d - dx); const c = minCut + beta * Math.abs(dx); x += al(c, dt) * (v - x); return x; };
  }
  const etiquette = (txt, cls) => h('span', { class: 'p-etiq' + (cls ? ' ' + cls : '') }, txt);

  // ================= molette =================
  // opts : { taille=76, valeur, min, max, parTour (unités par tour complet), boucle, matiere, dents=24, cran (unité entre deux clics), etiquette, texte(v) → affichage, surChange(v), pas (clavier) }
  function molette(o) {
    const T = o.taille || 76, m = matiere(o.matiere), dents = o.dents || 24;
    let v = o.valeur != null ? o.valeur : o.min || 0, ang = 0, dernierCran = null;
    const min = o.min != null ? o.min : -Infinity, max = o.max != null ? o.max : Infinity, parTour = o.parTour || 1;
    const defs = h('defs');
    const fond = degrade(defs, 'f', m, 'rad'), face = degrade(defs, 'x', [m[0], m[1], m[1]], 'rad');
    const rot = h('g');
    for (let i = 0; i < dents; i++) rot.append(h('rect', { x: 48.2, y: -2.2, width: 6, height: 4.4, rx: 1.2, fill: i % 2 ? m[2] : m[1], transform: 'rotate(' + (i * 360 / dents) + ' 0 0) translate(0 0)' }));
    rot.append(h('circle', { r: 47, fill: 'none', stroke: m[2], 'stroke-width': 1, opacity: .5 }),
      h('circle', { r: 40, fill: face, stroke: m[2], 'stroke-width': 1.2 }),
      h('circle', { r: 33, fill: 'none', stroke: m[0], 'stroke-width': 1, opacity: .55 }),
      h('line', { x1: 0, y1: -38, x2: 0, y2: -22, stroke: m[3], 'stroke-width': 4.2, 'stroke-linecap': 'round' }),
      h('circle', { r: 7, fill: m[2], opacity: .6 }));
    const svg = h('svg', { viewBox: '-58 -58 116 116', width: T, height: T, class: 'p-svg' }, defs,
      h('circle', { cx: 2, cy: 4, r: 52, fill: '#000', opacity: .38 }), h('circle', { r: 55, fill: fond }), rot);
    const val = h('span', { class: 'p-val' });
    const el = h('div', { class: 'p-molette', role: 'slider', tabindex: 0, 'aria-label': o.etiquette || 'molette' }, svg, o.etiquette ? etiquette(o.etiquette) : null, o.texte ? val : null);
    function dessiner() {
      const plage = max - min;
      ang = isFinite(plage) && !o.boucle && o.parcours ? ((v - min) / plage - .5) * o.parcours : (v / parTour) * 360;
      rot.setAttribute('transform', 'rotate(' + ang.toFixed(1) + ')');
      if (o.texte) val.textContent = o.texte(v);
      el.setAttribute('aria-valuenow', String(+v.toFixed(3)));
    }
    function pousser(nv, silence) {
      nv = o.boucle ? nv : clamp(nv, min, max);
      if (nv === v) return;
      if (o.cran) { const k = Math.floor(nv / o.cran); if (dernierCran == null) dernierCran = k; if (k !== dernierCran) { if (!silence) son().cran(.3); dernierCran = k; } }
      v = nv; dessiner(); if (!silence && o.surChange) o.surChange(v);
    }
    let actif = null;
    el.addEventListener('pointerdown', (e) => {
      son().init(); const r = svg.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      el.setPointerCapture(e.pointerId); actif = { cx, cy, a: Math.atan2(e.clientY - cy, e.clientX - cx), y: e.clientY };
      el.classList.add('p-tenu'); e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
      if (!actif) return; const a = Math.atan2(e.clientY - actif.cy, e.clientX - actif.cx); let da = a - actif.a;
      if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; actif.a = a;
      pousser(v + da / TAU * parTour);
    });
    const fin = () => { actif = null; el.classList.remove('p-tenu'); };
    el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
    el.addEventListener('wheel', (e) => { e.preventDefault(); pousser(v - Math.sign(e.deltaY) * (o.pas || parTour / 36)); }, { passive: false });
    el.addEventListener('keydown', (e) => { const p = o.pas || parTour / 36; if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { pousser(v + p); e.preventDefault(); } if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { pousser(v - p); e.preventDefault(); } });
    dessiner();
    return { el, valeur: () => v, regler(nv, silence) { v = o.boucle ? nv : clamp(nv, min, max); dessiner(); if (!silence && o.surChange) o.surChange(v); }, detruire() { el.remove(); } };
  }

  // ================= revolver =================
  // opts : { objectifs:[{id, etiq, couleur, long}], valeur (indice), matiere, surChange(i), surTransit(enTransit, angleRelatif) }
  function revolver(o) {
    const n = o.objectifs.length, m = matiere(o.matiere || 'laiton'), T = o.taille || 210;
    let idx = o.valeur || 0, ang = -idx * 360 / n, cible = ang, anim = 0, actif = null, transit = false;
    const defs = h('defs'); const fond = degrade(defs, 'f', m, 'rad');
    const rot = h('g');
    o.objectifs.forEach((ob, i) => {
      const a = i * 360 / n, g = h('g', { transform: 'rotate(' + a + ')' });
      const L = ob.long || 32;      // longueur dessinée du fût
      g.append(
        h('rect', { x: -12, y: 26, width: 24, height: L, rx: 3.5, fill: '#2a2b2e', stroke: '#000', 'stroke-width': .8 }),
        h('rect', { x: -12, y: 26 + L - 11, width: 24, height: 6, fill: ob.couleur || '#ccc' }),
        h('rect', { x: -7.5, y: 26 + L, width: 15, height: 6, rx: 1.2, fill: '#b9bec3', stroke: '#555', 'stroke-width': .6 }),
        h('circle', { cx: 0, cy: 26 + L + 8.5, r: 3.2, fill: '#bfe9ff', opacity: .85 }),
        h('text', { x: 0, y: 26 + 14, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: '#f1ece0', 'font-family': 'ui-monospace,Menlo,monospace' }));
      rot.append(g);
    });
    rot.insertBefore(h('circle', { r: 31, fill: fond, stroke: m[2], 'stroke-width': 1.5 }), rot.firstChild);
    rot.append(h('circle', { r: 12, fill: m[2] }), h('circle', { r: 7, fill: m[1] }));
    const svg = h('svg', { viewBox: '-88 -88 176 176', width: T, height: T, class: 'p-svg' }, defs, rot,
      h('polygon', { points: '-6,76 6,76 0,86', fill: '#ff6a3d', opacity: .95 }));
    const el = h('div', { class: 'p-revolver', role: 'slider', tabindex: 0, 'aria-label': 'revolver des objectifs' }, svg);
    const texte = rot.querySelectorAll('text');
    function dessiner() {
      rot.setAttribute('transform', 'rotate(' + ang.toFixed(2) + ')');
      texte.forEach((t, i) => { const a = i * 360 / n; t.textContent = o.objectifs[i].etiq; t.setAttribute('transform', 'rotate(' + (-(a + ang)) + ' 0 40)'); });
    }
    const cran = () => { const k = Math.round(-ang / (360 / n)); return ((k % n) + n) % n; };
    function aller(i, anime) { cible = -i * 360 / n; if (i === idx && !transit && Math.abs(cible - ang) < .5) return; if (!anime) { ang = cible; idx = i; dessiner(); return; } anim = performance.now(); animer(); }
    function animer() {
      if (actif) return; const k = cible - ang;
      if (Math.abs(k) < .4) { ang = cible; fini(); return; }
      ang += k * .22; dessiner(); requestAnimationFrame(animer);
    }
    function fini() {
      dessiner(); const i = cran(); const change = i !== idx || transit;
      transit = false; if (o.surTransit) o.surTransit(false, 0);
      if (change) { idx = i; son().lourd(); if (o.surChange) o.surChange(i); } 
    }
    el.addEventListener('pointerdown', (e) => {
      son().init(); const r = svg.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const a = Math.atan2(e.clientY - cy, e.clientX - cx);
      actif = { cx, cy, a, depart: ang, bouge: false, x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
      if (!actif) return; const a = Math.atan2(e.clientY - actif.cy, e.clientX - actif.cx); let da = a - actif.a;
      if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; actif.a = a;
      if (Math.hypot(e.clientX - actif.x, e.clientY - actif.y) > 6) actif.bouge = true;
      if (!actif.bouge) return;
      ang += da * 180 / Math.PI; dessiner();
      const rel = ((ang - (-idx * 360 / n)) % (360 / n) + 360 / n) % (360 / n); const loin = Math.min(rel, 360 / n - rel);
      const t = loin > 9; if (t !== transit) { transit = t; if (o.surTransit) o.surTransit(t, loin); }
      const k = cran(); if (k !== (actif.k == null ? idx : actif.k)) { actif.k = k; son().cran(.6); }
    });
    const fin = (e) => {
      if (!actif) return; const a = actif; actif = null;
      if (!a.bouge) {                      // un simple toucher : on vise l'objectif touché (l'un des quatre, par sa position)
        const r = svg.getBoundingClientRect(), x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
        let best = idx, d0 = 1e9;
        for (let i = 0; i < n; i++) { const t = (i * 360 / n + ang) * Math.PI / 180, px = -Math.sin(t) * 56 * T / 176, py = Math.cos(t) * 56 * T / 176; const d = Math.hypot(x - px, y - py); if (d < d0) { d0 = d; best = i; } }
        if (d0 < T * .22) { aller(best, true); return; }
        const j = (idx + 1) % n; aller(j, true); return;
      }
      cible = -cran() * 360 / n; animer();
    };
    el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
    el.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { aller((idx + 1) % n, true); e.preventDefault(); } if (e.key === 'ArrowLeft') { aller((idx + n - 1) % n, true); e.preventDefault(); } });
    dessiner();
    return { el, valeur: () => idx, enTransit: () => transit || !!actif, regler: (i, silence) => { if (silence) { idx = i; ang = cible = -i * 360 / n; dessiner(); } else aller(i, true); }, detruire() { el.remove(); } };
  }

  // ================= levier (curseur à poignée) =================
  // opts : { valeur 0..1, longueur=220, vertical, matiere, etiquette, graduations, surChange(v), texte(v) }
  function levier(o) {
    const m = matiere(o.matiere || 'chrome'); let v = o.valeur != null ? o.valeur : .5; let actif = false;
    const rail = h('div', { class: 'p-rail' }), poignee = h('div', { class: 'p-poignee', style: 'background:radial-gradient(circle at 35% 30%,' + m[0] + ',' + m[1] + ' 55%,' + m[2] + ')' });
    rail.append(poignee);
    for (let i = 0; i <= (o.graduations || 8); i++) rail.append(h('i', { class: 'p-grad', style: (o.vertical ? 'top:' : 'left:') + (i / (o.graduations || 8) * 100) + '%' }));
    const val = h('span', { class: 'p-val' });
    const el = h('div', { class: 'p-levier' + (o.vertical ? ' p-vertical' : ''), role: 'slider', tabindex: 0, 'aria-label': o.etiquette || 'levier', style: o.longueur ? (o.vertical ? 'height:' : 'width:') + o.longueur + 'px' : '' }, rail, o.etiquette ? etiquette(o.etiquette) : null, o.texte ? val : null);
    function dessiner() { poignee.style[o.vertical ? 'top' : 'left'] = (v * 100) + '%'; if (o.texte) val.textContent = o.texte(v); el.setAttribute('aria-valuenow', String(+v.toFixed(3))); }
    function depuis(e) { const r = rail.getBoundingClientRect(); const nv = clamp(o.vertical ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width, 0, 1); if (o.cran) { const k = Math.round(nv * o.cran) / o.cran; if (k !== v) son().cran(.2); return k; } return nv; }
    function changer(nv) { if (nv === v) return; if (!o.cran && Math.floor(nv * 10) !== Math.floor(v * 10)) son().cran(.1); v = nv; dessiner(); if (o.surChange) o.surChange(v); }
    el.addEventListener('pointerdown', (e) => { son().init(); actif = true; el.setPointerCapture(e.pointerId); changer(depuis(e)); e.preventDefault(); });
    el.addEventListener('pointermove', (e) => { if (actif) changer(depuis(e)); });
    el.addEventListener('pointerup', () => { actif = false; }); el.addEventListener('pointercancel', () => { actif = false; });
    el.addEventListener('keydown', (e) => { const p = o.cran ? 1 / o.cran : .04; if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { changer(clamp(v + p, 0, 1)); e.preventDefault(); } if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { changer(clamp(v - p, 0, 1)); e.preventDefault(); } });
    dessiner();
    return { el, valeur: () => v, regler(nv, silence) { v = clamp(nv, 0, 1); dessiner(); if (!silence && o.surChange) o.surChange(v); }, detruire() { el.remove(); } };
  }

  // ================= touches (poussoirs lumineux, un seul actif) =================
  // opts : { options:[{id, etiq, sous?}], valeur (id), matiere, surChange(id), multiple? }
  function touches(o) {
    let v = o.valeur; const el = h('div', { class: 'p-touches ' + (o.classe || ''), role: 'radiogroup', 'aria-label': o.etiquette || 'choix' });
    const bs = o.options.map((op) => {
      const b = h('button', { type: 'button', class: 'p-touche', role: 'radio', 'data-id': op.id, title: op.sous || '' }, h('i', { class: 'p-led' }), h('span', {}, op.etiq));
      if (op.couleur) b.style.setProperty('--led', op.couleur);
      b.addEventListener('pointerdown', () => son().init());
      b.addEventListener('click', () => { if (o.multiple) { v = Object.assign({}, v, { [op.id]: !(v || {})[op.id] }); } else { if (v === op.id) return; v = op.id; } son().clic(.6, 1800); dessiner(); if (o.surChange) o.surChange(v); });
      el.append(b); return b;
    });
    function dessiner() { bs.forEach((b) => { const on = o.multiple ? !!(v || {})[b.dataset.id] : b.dataset.id === String(v); b.classList.toggle('p-on', on); b.setAttribute('aria-checked', on); }); }
    dessiner();
    return { el, valeur: () => v, regler(nv, silence) { v = nv; dessiner(); if (!silence && o.surChange) o.surChange(v); }, detruire() { el.remove(); } };
  }

  // ================= interrupteur à bascule =================
  function interrupteur(o) {
    let v = !!o.valeur; const b = h('button', { type: 'button', class: 'p-bascule', 'aria-pressed': v }, h('span', { class: 'p-levierb' }), h('i', { class: 'p-led' }));
    const el = h('div', { class: 'p-interrupteur' }, b, o.etiquette ? etiquette(o.etiquette) : null);
    function dessiner() { el.classList.toggle('p-on', v); b.setAttribute('aria-pressed', v); }
    b.addEventListener('click', () => { son().init(); v = !v; son().clic(.9, 1100); dessiner(); if (o.surChange) o.surChange(v); });
    dessiner();
    return { el, valeur: () => v, regler(nv, silence) { v = !!nv; dessiner(); if (!silence && o.surChange) o.surChange(v); }, detruire() { el.remove(); } };
  }

  // ================= joystick =================
  // opts : { taille=130, matiere, surMove(x,y) -1..1 , rappel (revient au centre), etiquette }
  function joystick(o) {
    const T = o.taille || 130, m = matiere(o.matiere || 'noir'); let x = 0, y = 0, actif = null; const f = unEuro(1.6, .03), g = unEuro(1.6, .03);
    const defs = h('defs'); const bille = degrade(defs, 'b', m, 'rad');
    const svg = h('svg', { viewBox: '-60 -60 120 120', width: T, height: T, class: 'p-svg' }, defs,
      h('circle', { r: 56, fill: '#0b0d10', stroke: m[1], 'stroke-width': 2 }), h('circle', { r: 40, fill: 'none', stroke: m[1], 'stroke-width': 1, opacity: .4, 'stroke-dasharray': '2 4' }),
      h('line', { x1: -56, y1: 0, x2: 56, y2: 0, stroke: m[1], opacity: .25 }), h('line', { x1: 0, y1: -56, x2: 0, y2: 56, stroke: m[1], opacity: .25 }));
    const bg = h('g'); const pastille = h('circle', { r: 21, fill: bille, stroke: m[2], 'stroke-width': 1.4 }); bg.append(h('circle', { r: 22, cx: 2, cy: 3, fill: '#000', opacity: .4 }), pastille); svg.append(bg);
    const el = h('div', { class: 'p-joystick', tabindex: 0, 'aria-label': o.etiquette || 'manette' }, svg, o.etiquette ? etiquette(o.etiquette) : null);
    function dessiner() { bg.setAttribute('transform', 'translate(' + (x * 38) + ' ' + (y * 38) + ')'); }
    function depuis(e) { const r = svg.getBoundingClientRect(); let nx = ((e.clientX - r.left) / r.width - .5) * 2 * (60 / 38), ny = ((e.clientY - r.top) / r.height - .5) * 2 * (60 / 38);
      const d = Math.hypot(nx, ny); if (d > 1) { nx /= d; ny /= d; } x = f(nx, e.timeStamp); y = g(ny, e.timeStamp); dessiner(); if (o.surMove) o.surMove(x, y); }
    el.addEventListener('pointerdown', (e) => { son().init(); actif = e.pointerId; el.setPointerCapture(e.pointerId); depuis(e); e.preventDefault(); });
    el.addEventListener('pointermove', (e) => { if (actif === e.pointerId) depuis(e); });
    const fin = () => { actif = null; if (o.rappel !== false) { x = y = 0; dessiner(); if (o.surMove) o.surMove(0, 0); } };
    el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
    dessiner();
    return { el, valeur: () => [x, y], detruire() { el.remove(); } };
  }

  // ================= cadran à aiguille (lecture seule) =================
  // opts : { min, max, unite, graduations, rouge: [a,b], etiquette, taille, matiere, log }
  function cadran(o) {
    const T = o.taille || 96, m = matiere(o.matiere || 'creme'); let v = o.min;
    const svg = h('svg', { viewBox: '-60 -60 120 120', width: T, height: T, class: 'p-svg' });
    svg.append(h('circle', { r: 58, fill: '#15171a', stroke: m[1], 'stroke-width': 2.5 }), h('circle', { r: 52, fill: m[0] }), h('circle', { r: 52, fill: 'none', stroke: m[2], 'stroke-width': .8 }));
    const A0 = -130, A1 = 130, ng = o.graduations || 5;
    const pos = (x) => { const u = o.log ? Math.log(Math.max(x, o.min) / o.min) / Math.log(o.max / o.min) : (x - o.min) / (o.max - o.min); return A0 + clamp(u, 0, 1) * (A1 - A0); };
    for (let i = 0; i <= ng * 4; i++) { const a = (A0 + (A1 - A0) * i / (ng * 4)) * Math.PI / 180, r1 = i % 4 ? 43 : 38; svg.append(h('line', { x1: Math.sin(a) * 46, y1: -Math.cos(a) * 46, x2: Math.sin(a) * r1, y2: -Math.cos(a) * r1, stroke: m[3], 'stroke-width': i % 4 ? .8 : 1.6 })); }
    if (o.rouge) { const a = pos(o.rouge[0]) * Math.PI / 180, b = pos(o.rouge[1]) * Math.PI / 180, R = 49; svg.append(h('path', { d: 'M' + Math.sin(a) * R + ' ' + -Math.cos(a) * R + ' A' + R + ' ' + R + ' 0 0 1 ' + Math.sin(b) * R + ' ' + -Math.cos(b) * R, fill: 'none', stroke: '#c1453a', 'stroke-width': 3 })); }
    const txt = h('text', { x: 0, y: 24, 'text-anchor': 'middle', 'font-size': 12, 'font-family': 'monospace', fill: m[3] }); txt.textContent = o.unite || '';
    const ai = h('g'); ai.append(h('line', { x1: 0, y1: 6, x2: 0, y2: -42, stroke: '#a3271f', 'stroke-width': 2, 'stroke-linecap': 'round' })); svg.append(txt, ai, h('circle', { r: 4, fill: m[3] }));
    const el = h('div', { class: 'p-cadran' }, svg, o.etiquette ? etiquette(o.etiquette) : null);
    function dessiner() { ai.setAttribute('transform', 'rotate(' + pos(v).toFixed(1) + ')'); }
    dessiner();
    return { el, valeur: () => v, regler(nv) { v = nv; dessiner(); }, detruire() { el.remove(); } };
  }

  // ================= écran vert (texte de console) =================
  function ecran(o) {
    const pre = h('pre', { class: 'p-ecran-txt' }); const el = h('div', { class: 'p-ecran ' + (o.classe || '') }, pre);
    return { el, texte(t) { pre.textContent = t; }, detruire() { el.remove(); } };
  }
  // ================= voyant =================
  function voyant(o) { const i = h('i', { class: 'p-voyant', style: '--led:' + (o.couleur || '#ff5a3c') }); const el = h('div', { class: 'p-voy' }, i, h('span', {}, o.etiquette || '')); let on = false; return { el, regler(v) { on = !!v; el.classList.toggle('p-on', on); }, detruire() { el.remove(); } }; }

  window.MCP = { h, molette, revolver, levier, touches, interrupteur, joystick, cadran, ecran, voyant, unEuro, matiere, clamp, TAU };
})();
