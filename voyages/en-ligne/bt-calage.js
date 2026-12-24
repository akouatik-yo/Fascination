/* Voyages · boutique — le mode de calage (?calage=1) : placer et ajuster les points chauds et les calques sur les vraies images.
   - un sélecteur de lieu (les vues de recoin comprises), deux modes (points / calques) ;
   - on touche une boîte pour la choisir, on la glisse pour la déplacer, on glisse une de ses poignées (coins) pour la redimensionner ;
     partout ailleurs, un doigt fait glisser la vue ; les flèches du clavier ajustent au millième (Maj : au centième), + et − la taille ;
   - les corrections s'appliquent aussitôt, restent dans la mémoire locale (elles survivent au rechargement) et « Exporter » donne
     le SCENES.json complet, corrigé (coordonnées normalisées, comme l'original), à copier ou à enregistrer.
   Aucun point chaud n'agit pendant le calage. */
(function () {
  'use strict';
  const BT = window.BT, { $, el } = BT;
  const C = (BT.calage = { mode: 'points', sel: null, drag: null });
  let panneau, info, boites = [], conteneur;
  const arrondi = (x) => Math.round(x * 10000) / 10000;

  C.init = () => {
    const V = BT.vue; V.calage = C;
    document.body.classList.add('en-calage'); $('#interface').classList.add('masque');
    conteneur = el('div', 'cal-boites', $('#monde'));
    panneau = el('div', 'cal-panneau', document.body);
    const ligne = () => el('div', 'cal-ligne', panneau);
    let l = ligne(); const sel = el('select', '', l); sel.setAttribute('aria-label', 'Lieu');
    for (const lieu of V.donnees.lieux) { const o = el('option', '', sel, (lieu.vue ? '   ↳ ' : '') + lieu.id); o.value = lieu.id; }
    sel.onchange = async () => { C.sel = null; await V.aller(sel.value, { transition: 'coupe', sansHistoire: true, force: true }); C.rafraichir(); };
    C.liste = sel;
    const b = (txt, f, ligneEl) => { const x = el('button', '', ligneEl || l, txt); x.type = 'button'; x.onclick = f; return x; };
    C.bPoints = b('Points', () => C.regler('points')); C.bCalques = b('Calques', () => C.regler('calques'));
    l = ligne(); info = el('span', 'cal-info', l, 'Touche une boîte.');
    l = ligne(); b('◀', () => C.pousser(-1, 0)); b('▲', () => C.pousser(0, -1)); b('▼', () => C.pousser(0, 1)); b('▶', () => C.pousser(1, 0)); b('−', () => C.taille(-1)); b('+', () => C.taille(1));
    l = ligne(); b('Ratio image', C.ratio); b('Exporter', C.exporter); b('Remise à zéro', () => { BT.stock.ecrire('calage', null); location.reload(); });
    document.addEventListener('keydown', (e) => {
      if (!C.sel || /input|textarea|select/i.test((e.target.tagName || ''))) return; const k = e.shiftKey ? 10 : 1;
      const m = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key]; if (m) { C.pousser(m[0], m[1]); e.preventDefault(); } else if (e.key === '+') C.taille(1); else if (e.key === '-') C.taille(-1);
    });
    BT.ecouteursLieu.push((l2) => { C.sel = null; setTimeout(C.rafraichir, 0); sel.value = l2.id; });
    C.regler('points');
  };

  C.regler = (m) => { C.mode = m; C.sel = null; C.bPoints.classList.toggle('actif', m === 'points'); C.bCalques.classList.toggle('actif', m === 'calques'); C.rafraichir(); };

  // les objets modifiables du lieu : { id, rect (monde), src (objet JSON), maj(rectMonde) }
  function elements() {
    const V = BT.vue, W = V.W, H = V.H, res = [];
    if (C.mode === 'points') for (const p of V.points) {
      const s = p.def._src; if (!s) continue;
      const ob = V.calques.find((q) => q.id === 'obj-' + p.id);
      res.push({ id: p.id, rect: p.rect, W: p.def._W, H: p.def._H, type: s.type, ratio: ob && ob.def.imgRatio, maj(r) {
        p.rect = r.slice(); p.cx = r[0] + r[2] / 2; p.cy = r[1] + r[3] / 2; p.aire = r[2] * r[3]; p.def.zone = r.slice(); if (p.def.zoneObjet) p.def.zoneObjet = r.slice();
        const z = [arrondi(r[0] / p.def._W), arrondi(r[1] / p.def._H), arrondi(r[2] / p.def._W), arrondi(r[3] / p.def._H)];
        s.zone = z; if (s.placement) for (const k of Object.keys(s.placement)) if (k === 'tous' || k === 'endormi') s.placement[k] = z.slice();
        const ob = V.calques.find((q) => q.id === 'obj-' + p.id); if (ob) placerCalque(ob, r);
      } });
    }
    else for (const k of V.calques) {
      const s = k.def._src; if (!s || !s.zone) continue;
      res.push({ id: k.id, rect: [k.def.x, k.def.y, k.def.l, k.def.h], W, H, type: k.def.role, ratio: k.def.imgRatio, maj(r) { k.def.x = r[0]; k.def.y = r[1]; k.def.l = r[2]; k.def.h = r[3]; placerCalque(k, r); s.zone = [arrondi(r[0] / W), arrondi(r[1] / H), arrondi(r[2] / W), arrondi(r[3] / H)]; } });
    }
    return res;
  }
  function placerCalque(k, r) { k.el.style.left = r[0] + 'px'; k.el.style.top = r[1] + 'px'; k.el.style.width = r[2] + 'px'; k.el.style.height = r[3] + 'px'; }

  C.rafraichir = () => {
    if (!conteneur) return; const V = BT.vue; if (!conteneur.isConnected) $('#monde').appendChild(conteneur);
    conteneur.textContent = ''; boites = elements();
    for (const e of boites) {
      const d = el('div', 'cal-boite t-' + (e.type || 'x') + (C.sel === e.id ? ' choisie' : ''), conteneur); d.dataset.id = e.id; e.el = d; place(e);
      el('span', '', d, e.id);
      if (C.sel === e.id) for (const c of ['nw', 'ne', 'sw', 'se']) el('i', 'poignee ' + c, d);
    }
    info.textContent = C.sel ? `${C.sel} · ${fmt(boites.find((b) => b.id === C.sel))}` : `${boites.length} ${C.mode === 'points' ? 'points' : 'calques'} — touche une boîte`;
  };
  const fmt = (e) => (e ? `[${[e.rect[0] / e.W, e.rect[1] / e.H, e.rect[2] / e.W, e.rect[3] / e.H].map((x) => x.toFixed(3)).join(', ')}]` + (e.ratio ? ` · image ${e.ratio.toFixed(2)}, boîte ${(e.rect[2] / e.rect[3]).toFixed(2)}` : '') : '');
  function place(e) { e.el.style.left = e.rect[0] + 'px'; e.el.style.top = e.rect[1] + 'px'; e.el.style.width = e.rect[2] + 'px'; e.el.style.height = e.rect[3] + 'px'; }
  const cour = () => boites.find((b) => b.id === C.sel);
  function sauver() { BT.stock.ecrire('calage', BT.source); }
  C.pousser = (dx, dy) => { const e = cour(); if (!e) return; const k = 0.001; e.rect = [e.rect[0] + dx * k * e.W, e.rect[1] + dy * k * e.H, e.rect[2], e.rect[3]]; e.maj(e.rect); place(e); info.textContent = `${e.id} · ${fmt(e)}`; sauver(); };
  // remet la boîte aux proportions de son image (la hauteur suit la largeur) : un objet ne doit jamais être étiré
  C.ratio = () => { const e = cour(); if (!e || !e.ratio) { info.textContent = 'pas d’image liée'; return; } e.rect = [e.rect[0], e.rect[1], e.rect[2], e.rect[2] / e.ratio]; e.maj(e.rect); place(e); info.textContent = `${e.id} · ${fmt(e)}`; sauver(); };
  C.taille = (s) => { const e = cour(); if (!e) return; const k = 0.002 * s; e.rect = [e.rect[0] - k * e.W / 2, e.rect[1] - k * e.H / 2, Math.max(4, e.rect[2] + k * e.W), Math.max(4, e.rect[3] + k * e.H)]; e.maj(e.rect); place(e); info.textContent = `${e.id} · ${fmt(e)}`; sauver(); };

  /* choix par toucher : la plus petite boîte sous le doigt */
  C.choisir = (px, py) => {
    const [wx, wy] = BT.vue.versMonde(px, py); const tol = 10 / BT.vue.cam.s;
    const sous = boites.filter((e) => wx >= e.rect[0] - tol && wx <= e.rect[0] + e.rect[2] + tol && wy >= e.rect[1] - tol && wy <= e.rect[1] + e.rect[3] + tol).sort((a, b) => a.rect[2] * a.rect[3] - b.rect[2] * b.rect[3]);
    C.sel = sous.length ? (sous[0].id === C.sel && sous[1] ? sous[1].id : sous[0].id) : null; C.rafraichir();
  };

  /* glisser : déplacer ou redimensionner la boîte choisie ; sinon la vue glisse (renvoie false) */
  let pan = null;
  C.geste = (type, e) => {
    const V = BT.vue, e0 = cour();
    if (type === 'down') {
      if (e.target.closest && e.target.closest('.cal-panneau')) return true;
      if (!e0) return false;
      const [wx, wy] = V.versMonde(e.clientX, e.clientY), s = V.cam.s, [x, y, w, h] = e0.rect, tol = 26 / s;
      const coin = [[x, y, 'nw'], [x + w, y, 'ne'], [x, y + h, 'sw'], [x + w, y + h, 'se']].find((c) => Math.hypot(wx - c[0], wy - c[1]) < tol);
      if (coin) C.drag = { id: e.pointerId, mode: coin[2], x0: wx, y0: wy, r0: e0.rect.slice() };
      else if (wx >= x && wx <= x + w && wy >= y && wy <= y + h) C.drag = { id: e.pointerId, mode: 'deplace', x0: wx, y0: wy, r0: e0.rect.slice() };
      else return false;
      try { $('#scene').setPointerCapture(e.pointerId); } catch (er) { /* */ } return true;
    }
    if (!C.drag || e.pointerId !== C.drag.id) return false;
    if (type === 'move') {
      const [wx, wy] = V.versMonde(e.clientX, e.clientY), dx = wx - C.drag.x0, dy = wy - C.drag.y0, r = C.drag.r0.slice();
      if (C.drag.mode === 'deplace') { r[0] += dx; r[1] += dy; }
      else { if (/w/.test(C.drag.mode)) { r[0] += dx; r[2] -= dx; } if (/e/.test(C.drag.mode)) r[2] += dx; if (/n/.test(C.drag.mode)) { r[1] += dy; r[3] -= dy; } if (/s/.test(C.drag.mode)) r[3] += dy; }
      if (r[2] < 4 || r[3] < 4) return true;
      e0.rect = r; e0.maj(r); place(e0); info.textContent = `${e0.id} · ${fmt(e0)}`; return true;
    }
    if (type === 'up') { C.drag = null; sauver(); C.rafraichir(); return true; }
    return false;
  };

  C.exporter = () => {
    const json = JSON.stringify(BT.source, null, 1), fond = el('div', 'cal-export', document.body), z = el('textarea', '', fond); z.value = json; z.readOnly = true;
    const l = el('div', 'cal-ligne', fond);
    const b = (t, f) => { const x = el('button', '', l, t); x.type = 'button'; x.onclick = f; };
    b('Tout sélectionner', () => { z.focus(); z.select(); });
    b('Copier', async () => { z.select(); try { await navigator.clipboard.writeText(json); info.textContent = 'Copié.'; } catch (e) { document.execCommand && document.execCommand('copy'); } });
    const a = el('a', '', l, 'Enregistrer'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = 'SCENES.json';
    b('Fermer', () => { fond.remove(); URL.revokeObjectURL(a.href); });
  };
})();
