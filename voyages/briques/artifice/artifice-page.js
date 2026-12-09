/* Voyages — briques/artifice · la page : décors, catalogue, gestes, réglages, son au premier geste,
   interface qui s'efface, mémoire des réglages (localStorage sous try), écran gardé allumé. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const K = window.ARTIFICE_CATALOGUE, C = window.ARTIFICE_COULEURS;
  const memo = (() => { try { return JSON.parse(localStorage.getItem('voyages-artifice') || '{}') || {}; } catch (e) { return {}; } })();
  const garder = () => { try { localStorage.setItem('voyages-artifice', JSON.stringify(memo)); } catch (e) { /* rien */ } };
  const params = new URLSearchParams(location.search);

  const R = {
    decor: params.get('decor') || memo.decor || 'lac', halo: memo.halo != null ? memo.halo : 1, fumee: memo.fumee != null ? memo.fumee : 1,
    trainee: memo.trainee != null ? memo.trainee : 1, qualite: params.get('qualite') || memo.qualite || 'normale', spectacle: params.get('spectacle') !== '0',
    forcer2D: params.get('rendu') === '2d', sansPrechauffe: params.get('prechauffe') === '0',
  };
  if (!window.ARTIFICE.DECORS[R.decor]) R.decor = 'lac';
  const M = window.ARTIFICE.creer($('scene'), R);
  let piece = memo.piece && K.PAR_ID[memo.piece] ? memo.piece : 'pivoine';
  let sonVoulu = memo.son !== false;

  // ───── vignettes : un petit dessin par sorte de pièce ─────
  function motif(m, c1, c2) {
    const a = C.SELS[c1] ? C.SELS[c1].css : '#ffd27a', b = C.SELS[c2] ? C.SELS[c2].css : a;
    const pts = (n, r, cx, cy, col, s) => { let o = ''; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; o += `<circle cx="${(cx + Math.cos(t) * r).toFixed(1)}" cy="${(cy + Math.sin(t) * r).toFixed(1)}" r="${s || 1.6}" fill="${col}"/>`; } return o; };
    const rays = (n, r0, r1, col, w, cx, cy) => { let o = ''; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; o += `<path d="M${(cx + Math.cos(t) * r0).toFixed(1)} ${(cy + Math.sin(t) * r0).toFixed(1)}L${(cx + Math.cos(t) * r1).toFixed(1)} ${(cy + Math.sin(t) * r1).toFixed(1)}" stroke="${col}" stroke-width="${w || 1.3}" stroke-linecap="round"/>`; } return o; };
    const droop = (n, col) => { let o = ''; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, dx = Math.cos(t) * 13, dy = Math.sin(t) * 8; o += `<path d="M24 18 Q${(24 + dx * 1.2).toFixed(1)} ${(18 + dy - 4).toFixed(1)} ${(24 + dx * 1.3).toFixed(1)} ${(30 + Math.abs(dx) * 0.4).toFixed(1)}" stroke="${col}" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".9"/>`; } return o; };
    let s = '';
    switch (m) {
      case 'sphere': s = pts(14, 13, 24, 22, a, 1.8) + pts(8, 7, 24, 22, a, 1.4); break;
      case 'pistil': s = pts(14, 14, 24, 22, b, 1.7) + pts(7, 5, 24, 22, a, 1.8); break;
      case 'chrys': s = rays(16, 4, 15, a, 1.2, 24, 22) + pts(16, 15, 24, 22, '#fff2cc', 1.3); break;
      case 'dahlia': s = rays(8, 6, 15, a, 2.6, 24, 22); break;
      case 'change': s = rays(14, 4, 9, a, 1.4, 24, 22) + rays(14, 10, 15, b, 1.4, 24, 22); break;
      case 'glitter': s = pts(12, 13, 24, 22, a, 1.6) + pts(20, 9, 24, 24, '#ffffff', 0.7); break;
      case 'crossette': s = rays(4, 3, 10, a, 1.6, 24, 22) + [0, 1, 2, 3].map((i) => { const t = i * Math.PI / 2; return rays(4, 1, 5, b, 1.1, 24 + Math.cos(t) * 11, 22 + Math.sin(t) * 11); }).join(''); break;
      case 'strobe': s = pts(10, 12, 24, 22, '#fff', 2) + pts(6, 6, 24, 22, '#fff', 1.2); break;
      case 'crackle': s = pts(18, 12, 24, 23, a, 1) + pts(10, 6, 24, 23, '#fff', 1.4); break;
      case 'multi': s = [[-8, -5], [8, -6], [0, 6], [-10, 8], [10, 7]].map(([x, y], i) => pts(7, 4, 24 + x, 21 + y, i % 2 ? b : a, 1.2)).join(''); break;
      case 'saule': case 'kamuro': case 'pluie': case 'brocart': s = droop(12, a) + (m === 'kamuro' || m === 'brocart' ? pts(10, 10, 24, 20, '#fff6d8', 0.9) : ''); break;
      case 'palmier': s = `<path d="M24 44 L24 20" stroke="${a}" stroke-width="2"/>` + droop(7, a); break;
      case 'cheval': s = `<path d="M24 40 L24 14" stroke="${a}" stroke-width="1.6"/>` + [-6, -3, 0, 3, 6].map((d) => `<path d="M24 14 Q${24 + d * 2} 12 ${24 + d * 2.2} 38" stroke="${a}" stroke-width="1.1" fill="none"/>`).join(''); break;
      case 'anneau': s = `<ellipse cx="24" cy="22" rx="14" ry="8" stroke="${a}" stroke-width="2" fill="none" stroke-dasharray="1.5 2.5" transform="rotate(-18 24 22)"/>`; break;
      case 'anneaux': s = `<ellipse cx="24" cy="22" rx="14" ry="7" stroke="${a}" stroke-width="2" fill="none" stroke-dasharray="1.5 2.5" transform="rotate(35 24 22)"/><ellipse cx="24" cy="22" rx="14" ry="7" stroke="${b}" stroke-width="2" fill="none" stroke-dasharray="1.5 2.5" transform="rotate(-35 24 22)"/>`; break;
      case 'saturne': s = pts(10, 5, 24, 22, a, 1.4) + `<ellipse cx="24" cy="22" rx="15" ry="4.5" stroke="${b}" stroke-width="2" fill="none" stroke-dasharray="1.5 2.5" transform="rotate(-12 24 22)"/>`; break;
      case 'coeur': s = `<path d="M24 33 C10 24 12 12 19 12 C22 12 24 15 24 16 C24 15 26 12 29 12 C36 12 38 24 24 33Z" stroke="${a}" stroke-width="2.2" fill="none" stroke-dasharray="1.5 2.5"/>`; break;
      case 'etoile': s = `<path d="M24 8 L28 19 L39 19 L30 26 L33 37 L24 30 L15 37 L18 26 L9 19 L20 19Z" stroke="${a}" stroke-width="2" fill="none" stroke-dasharray="1.5 2.5"/>`; break;
      case 'poisson': s = [0, 1, 2, 3, 4].map((i) => `<path d="M${14 + i * 4} ${30 - i * 3} q4 -3 2 -6 q-2 -3 2 -6" stroke="${a}" stroke-width="1.2" fill="none"/>`).join(''); break;
      case 'abeille': s = [[16, 16], [30, 14], [22, 28], [33, 27]].map(([x, y]) => `<path d="M${x} ${y} m-4 0 a4 4 0 1 0 8 0 a3 3 0 1 0 -6 0" stroke="${a}" stroke-width="1.1" fill="none"/>`).join(''); break;
      case 'comete': s = `<path d="M24 44 Q23 26 25 10" stroke="${a}" stroke-width="2" fill="none" opacity=".75"/><circle cx="25" cy="10" r="3" fill="#fff6df"/>`; break;
      case 'eventail': s = [-2, -1, 0, 1, 2].map((i) => `<path d="M24 44 L${24 + i * 8} 12" stroke="${a}" stroke-width="1.5"/><circle cx="${24 + i * 8}" cy="12" r="2" fill="#fff6df"/>`).join(''); break;
      case 'sifflet': s = `<path d="M24 44 q-3 -4 0 -8 q3 -4 0 -8 q-3 -4 0 -8 q3 -4 0 -8" stroke="#cfe3ff" stroke-width="1.3" fill="none"/>` + pts(10, 8, 24, 10, a, 1.2); break;
      case 'chandelle': s = `<rect x="21" y="30" width="6" height="14" rx="1" fill="#6b4b3a"/>` + [12, 18, 24].map((y, i) => `<circle cx="24" cy="${y}" r="2.6" fill="${i % 2 ? b : a}"/>`).join(''); break;
      case 'batterie': s = `<rect x="14" y="34" width="20" height="10" rx="1" fill="#5a4436"/>` + [-6, -2, 2, 6].map((d) => `<path d="M24 34 L${24 + d * 2.4} 12" stroke="${a}" stroke-width="1.1" stroke-dasharray="2 2"/>`).join(''); break;
      case 'marron': s = `<circle cx="24" cy="20" r="9" fill="#ffffff" opacity=".9"/>` + rays(12, 10, 16, '#ffffff', 1.4, 24, 20); break;
      case 'bouquet': s = [-3, -2, -1, 0, 1, 2, 3].map((i) => `<path d="M24 44 L${24 + i * 5} ${16 + Math.abs(i) * 2}" stroke="${a}" stroke-width=".9"/>` + pts(6, 3, 24 + i * 5, 16 + Math.abs(i) * 2, i % 2 ? b : a, 0.9)).join(''); break;
      case 'fontaine': s = [-3, -2, -1, 0, 1, 2, 3].map((i) => `<path d="M24 42 Q${24 + i * 3} ${22} ${24 + i * 5} ${30 + Math.abs(i)}" stroke="${a}" stroke-width="1.2" fill="none"/>`).join(''); break;
      case 'volcan': s = [-2, -1, 0, 1, 2].map((i) => `<path d="M24 42 L${24 + i * 4} 10" stroke="${a}" stroke-width="1.3"/>`).join(''); break;
      case 'cascade': s = `<path d="M8 12 L40 12" stroke="#7a6a5a" stroke-width="1"/>` + Array.from({ length: 9 }, (_, i) => `<path d="M${9 + i * 3.8} 12 L${9 + i * 3.8} ${30 + (i % 3) * 4}" stroke="${a}" stroke-width="1.2" stroke-dasharray="2 1.5"/>`).join(''); break;
      case 'soleil': s = `<circle cx="24" cy="22" r="3" fill="${a}"/>` + [0, 1, 2].map((i) => { const t = i * 2.094; return `<path d="M${24 + Math.cos(t) * 5} ${22 + Math.sin(t) * 5} q${Math.cos(t + 1.6) * 10} ${Math.sin(t + 1.6) * 10} ${Math.cos(t + 2.6) * 14} ${Math.sin(t + 2.6) * 14}" stroke="${i ? a : b}" stroke-width="1.5" fill="none"/>`; }).join(''); break;
      case 'mine': s = [-4, -2, 0, 2, 4].map((i) => `<path d="M24 44 L${24 + i * 3.4} 12" stroke="${a}" stroke-width="1.3" stroke-dasharray="3 2"/>`).join(''); break;
      case 'bengale': s = `<ellipse cx="24" cy="34" rx="5" ry="8" fill="${a}" opacity=".9"/><ellipse cx="24" cy="18" rx="12" ry="9" fill="#6f6a78" opacity=".45"/>`; break;
      case 'eau': s = `<path d="M6 34 L42 34" stroke="#5f7d96" stroke-width="1"/>` + [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const t = Math.PI * (0.06 + i * 0.11); return `<path d="M24 34 L${(24 + Math.cos(t) * 16).toFixed(1)} ${(34 - Math.sin(t) * 16).toFixed(1)}" stroke="${a}" stroke-width="1.3" stroke-linecap="round"/>`; }).join(''); break;
      default: s = pts(12, 12, 24, 22, a);
    }
    return `<svg viewBox="0 0 48 48" aria-hidden="true">${s}</svg>`;
  }

  // ───── catalogue ─────
  let famille = memo.famille || 'spheres';
  function remplirCatalogue() {
    const f = $('familles'); f.innerHTML = '';
    for (const fa of K.FAMILLES) {
      const b = document.createElement('button'); b.textContent = fa.nom; b.dataset.v = fa.id; b.setAttribute('aria-pressed', fa.id === famille);
      b.onclick = () => { famille = fa.id; memo.famille = famille; garder(); remplirCatalogue(); };
      f.appendChild(b);
    }
    const g = $('grille'); g.innerHTML = '';
    const lac = M.reglages().decor === 'lac';
    for (const p of K.PIECES) {
      if (p.famille !== famille) continue;
      const b = document.createElement('button'); b.className = 'carte'; b.dataset.id = p.id; b.setAttribute('aria-pressed', p.id === piece);
      const indispo = p.eau && !lac;
      b.innerHTML = motif(p.motif, p.couleurs[0], p.couleurs[1]) + `<b>${p.nom}</b><span>${indispo ? 'seulement sur le lac' : p.desc}</span>`;
      if (indispo) b.disabled = true;
      b.onclick = () => { choisir(p.id); fermerCatalogue(); essai(p.id); };
      g.appendChild(b);
    }
  }
  function choisir(id) {
    piece = id; memo.piece = id; garder();
    const p = K.PAR_ID[id];
    $('bPiece').innerHTML = motif(p.motif, p.couleurs[0], p.couleurs[1]) + `<span>${p.nom}</span><svg class="chev" viewBox="0 0 24 24"><path d="M7 14l5-5 5 5"/></svg>`;
    aide();
  }
  // un essai à la sélection : la pièce part au milieu du ciel
  function essai(id) {
    const p = K.PAR_ID[id], v = M.vue();
    if (p.sol) M.tirerMonde(id, { u: 0 });
    else M.tirer(id, window.innerWidth / 2, window.innerHeight * (v && v.portrait ? 0.3 : 0.32));
  }
  function ouvrirCatalogue() { remplirCatalogue(); $('catalogue').hidden = false; $('bPiece').setAttribute('aria-expanded', 'true'); $('panneau').hidden = true; $('bReglages').setAttribute('aria-expanded', 'false'); }
  function fermerCatalogue() { $('catalogue').hidden = true; $('bPiece').setAttribute('aria-expanded', 'false'); reveil(); }
  $('bPiece').onclick = () => ($('catalogue').hidden ? ouvrirCatalogue() : fermerCatalogue());
  $('bFermerCat').onclick = fermerCatalogue;

  function aide() {
    const p = K.PAR_ID[piece];
    $('aide').textContent = p.sol ? 'Touchez l’écran : « ' + p.nom + ' » s’allume au sol, à cet endroit' : 'Touchez le ciel : « ' + p.nom + ' » y éclate · gardez le doigt pour une salve';
  }

  // ───── décors ─────
  function majDecor() {
    const d = M.reglages().decor, D = M.decors[d];
    for (const b of $('decors').children) b.setAttribute('aria-checked', b.dataset.v === d);
    $('tTitre').textContent = D.nom;
    document.documentElement.dataset.decor = d;
  }
  for (const b of $('decors').children) b.onclick = () => { M.regler({ decor: b.dataset.v }); memo.decor = b.dataset.v; garder(); majDecor(); if (!$('catalogue').hidden) remplirCatalogue(); bulle(M.decors[b.dataset.v].nom + ' — ' + M.decors[b.dataset.v].sous); };

  // ───── son : il s'allume au premier geste ─────
  function majSon() { const on = M.son && M.son.actif() || (M.son && sonVoulu && premierGeste); $('bSon').setAttribute('aria-pressed', !!on); $('iSon').checked = sonVoulu; }
  let premierGeste = false, vientDAllumer = false;
  // le navigateur n'autorise le son qu'après un geste qui « active » la page : relâcher le doigt, cliquer,
  // une touche (au doigt, poser ne suffit pas) ; on ne crée le contexte audio qu'à ce moment-là
  function activer(e) {
    if (e.type === 'pointerdown' && e.pointerType !== 'mouse') return;
    const nouveau = !premierGeste; premierGeste = true;
    if (sonVoulu && M.son && !M.son.actif()) { M.son.allumer(true); if (nouveau) { vientDAllumer = true; setTimeout(() => { vientDAllumer = false; }, 400); } }
    if (nouveau) veiller();
    majSon();
  }
  ['pointerdown', 'pointerup', 'keydown'].forEach((ev) => document.addEventListener(ev, activer, { capture: true }));
  $('bSon').onclick = () => {
    // le premier toucher est sur ce bouton : le son vient de s'allumer, on ne l'éteint pas aussitôt
    if (vientDAllumer) { vientDAllumer = false; majSon(); bulle('Son : le bruit arrive avec le retard de la distance (≈ 1 s)'); return; }
    premierGeste = true; sonVoulu = !sonVoulu; memo.son = sonVoulu; garder(); if (M.son) M.son.allumer(sonVoulu); majSon(); bulle(sonVoulu ? 'Son : le bruit arrive avec le retard de la distance (≈ 1 s)' : 'Son coupé'); };
  $('iSon').onchange = () => { sonVoulu = $('iSon').checked; memo.son = sonVoulu; garder(); premierGeste = true; if (M.son) M.son.allumer(sonVoulu); majSon(); };
  $('iVol').oninput = () => { if (M.son) M.son.volume(+$('iVol').value); };

  // ───── spectacle ─────
  function majSpect() { const on = M.reglages().spectacle; $('bSpect').setAttribute('aria-pressed', on); $('iSpect').checked = on; }
  $('bSpect').onclick = () => { const on = !M.reglages().spectacle; M.regler({ spectacle: on }); majSpect(); bulle(on ? 'Le spectacle reprend' : 'Spectacle arrêté : à vous de tirer'); };
  $('iSpect').onchange = () => { M.regler({ spectacle: $('iSpect').checked }); majSpect(); };
  $('bFinal').onclick = () => { M.regler({ spectacle: true }); M.spectacle.final(); majSpect(); bulle('Le bouquet final'); };
  $('bAutre').onclick = () => { M.regler({ spectacle: true }); M.spectacle.recommencer(); majSpect(); bulle('Un autre programme'); };

  // ───── réglages ─────
  const lier = (id, cle, fmt) => { const e = $(id); e.value = M.reglages()[cle]; const o = $(id.replace('i', 'o')); const maj = () => { if (o) o.textContent = fmt(+e.value); }; maj();
    e.oninput = () => { M.regler({ [cle]: +e.value }); memo[cle] = +e.value; garder(); maj(); }; };
  lier('iTrainee', 'trainee', (v) => (v < 0.75 ? 'brèves' : v < 1.3 ? 'naturelles' : 'longues'));
  lier('iHalo', 'halo', (v) => (v < 0.05 ? 'sans' : v < 0.7 ? 'léger' : v < 1.4 ? 'normal' : 'fort'));
  lier('iFumee', 'fumee', (v) => (v < 0.05 ? 'sans' : v < 0.7 ? 'légère' : v < 1.3 ? 'normale' : 'épaisse'));
  for (const b of $('segQ').children) b.onclick = () => { M.regler({ qualite: b.dataset.v }); memo.qualite = b.dataset.v; garder(); majQ(); };
  function majQ() { for (const b of $('segQ').children) b.setAttribute('aria-pressed', b.dataset.v === M.reglages().qualite); }
  $('bReglages').onclick = () => { const h = !$('panneau').hidden; $('panneau').hidden = h; $('bReglages').setAttribute('aria-expanded', !h); if (!h) fermerCatalogue(); };
  $('bPause').onclick = () => { const p = !M.reglages().pause; M.regler({ pause: p }); $('bPause').textContent = p ? 'Reprendre' : 'Pause'; };
  $('bPlein').onclick = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { /* refusé */ } };

  // ───── bulle et interface qui s'efface ─────
  let tb = 0;
  function bulle(t) { const b = $('bulle'); b.textContent = t; b.style.opacity = 1; clearTimeout(tb); tb = setTimeout(() => { b.style.opacity = 0; }, 2600); }
  let calme = 0;
  function reveil() { document.body.classList.remove('calme'); clearTimeout(calme); calme = setTimeout(() => { if ($('panneau').hidden && $('catalogue').hidden) document.body.classList.add('calme'); }, 6000); }
  ['pointerdown', 'keydown'].forEach((e) => document.addEventListener(e, reveil, { capture: true }));
  document.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') reveil(); });

  // ───── gestes sur le ciel ─────
  const scene = $('scene');
  let doigt = null;
  scene.addEventListener('pointerdown', (e) => {
    if (!$('catalogue').hidden) { fermerCatalogue(); return; }
    if (!$('panneau').hidden) { $('panneau').hidden = true; $('bReglages').setAttribute('aria-expanded', 'false'); }
    scene.setPointerCapture && scene.setPointerCapture(e.pointerId);
    doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now() };
    M.tirer(piece, e.clientX, e.clientY);
  });
  scene.addEventListener('pointermove', (e) => { if (doigt && e.pointerId === doigt.id) { doigt.x = e.clientX; doigt.y = e.clientY; } });
  const lacher = (e) => { if (doigt && e.pointerId === doigt.id) doigt = null; };
  scene.addEventListener('pointerup', lacher); scene.addEventListener('pointercancel', lacher);
  // garder le doigt : une salve ; le glisser : une traînée de pièces
  (function salve() {
    requestAnimationFrame(salve);
    if (!doigt) return;
    const now = performance.now(), dist = Math.hypot(doigt.x - doigt.lx, doigt.y - doigt.ly);
    if (now - doigt.t > 480 || dist > 70) { M.tirer(piece, doigt.x, doigt.y); doigt.t = now; doigt.lx = doigt.x; doigt.ly = doigt.y; }
  })();

  // ───── clavier ─────
  document.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === '1' || k === '2') { const v = k === '1' ? 'lac' : 'remparts'; M.regler({ decor: v }); memo.decor = v; garder(); majDecor(); }
    else if (k === ' ') { e.preventDefault(); $('bPause').click(); }
    else if (k === 'c') { $('bPiece').click(); }
    else if (k === 'f') { $('bPlein').click(); }
    else if (k === 's') { $('bSon').click(); }
    else if (k === 'n') { $('bFinal').click(); }
    else if (k === 'escape') { fermerCatalogue(); $('panneau').hidden = true; }
  });

  // ───── chapitre du spectacle ─────
  setInterval(() => {
    const ch = M.spectacle && M.reglages().spectacle ? M.spectacle.chapitre() : null;
    $('tSous').textContent = ch ? ch.nom : 'à vous de tirer';
  }, 500);

  // ───── écran gardé allumé ─────
  let verrou = null;
  async function veiller() { try { if (!verrou && navigator.wakeLock && !document.hidden) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } } catch (e) { verrou = null; } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && premierGeste) veiller(); });

  choisir(piece); majDecor(); majSpect(); majQ(); majSon(); reveil();
  if (M.etat().mode !== 'gl') bulle('Rendu simplifié : ce navigateur n’offre pas WebGL2');
  window.__artifice = { M, choisir, essai, motif, ouvrirCatalogue, fermerCatalogue, piece: () => piece };
})();
