/* Microcosmes — mc-carnet.js : le carnet d'observations (brique « coffre ») et le voyage automatique (brique « voyage »).
   Carnet : une page = la photo, ta note, et tout ce qu'il faut pour revoir la même chose (appareil, lame, réglages, place, âge de la culture).
   Voyage : treize observations de vingt-six secondes ; l'appareil se règle tout seul, la lame glisse, la mise au point respire.
   Global MC.carnet, MC.voyage. */
(function () {
  'use strict';
  const MC = window.MC; if (!MC) return; const E = MC.etat, h = window.MCP.h, $ = (s) => document.querySelector(s);
  const nom = (id) => String(id || '').replace(/^pret-[a-z]+-/, '');

  // ───── carnet ─────
  const coffre = window.COFFRE ? COFFRE.creer({ cle: 'microcosmes', version: 1 }) : null;
  const dlg = () => $('#carnet');
  function feuille(titre, corps) {
    const d = dlg(); d.innerHTML = ''; const f = h('button', { class: 'btn', type: 'button' }, 'Fermer'); f.onclick = () => d.close();
    const t = h('h2', {}); t.textContent = titre; d.append(h('div', { class: 'haut' }, t, f), corps); if (!d.open) d.showModal(); d.scrollTop = 0;
  }
  const toast = (t) => { const n = h('p', { class: 'reglages', role: 'status' }); n.textContent = t; const d = dlg(); if (d.open) { d.querySelector('.haut').after(n); setTimeout(() => n.remove(), 3500); } };
  // le petit écrin dont la liste du coffre a besoin
  const ECRIN = { feuille, toast, fermerFeuille: () => dlg().close() };
  const resume = (r) => { const a = MC.appareils[r.app], s = r.S || {}; const c = r.champ ? 'champ de ' + MCOPT.physique.texteLongueur(r.champ) : ''; const m = { phase: 'contraste de phase', fluo: 'fluorescence', relief: 'relief', clair: 'champ clair', sombre: 'fond noir', oblique: 'lumière oblique', pol: 'lumière polarisée' }[s.mode]; return [a ? a.nom : r.app, m, c, r.culture ? 'culture de ' + (r.culture.ageH < 48 ? Math.round(r.culture.ageH) + ' h' : Math.floor(r.culture.ageH / 24) + ' jours') : ''].filter(Boolean).join(' · '); };
  function surPhoto(cv, reglages) {
    const v = document.createElement('canvas'); v.width = v.height = 480; v.getContext('2d').drawImage(cv, 0, 0, 480, 480); const vignette = v.toDataURL('image/jpeg', .82);
    const titre = h('input', { type: 'text', maxlength: '60', id: 'cn-titre' }), note = h('textarea', { id: 'cn-note', maxlength: '1200', placeholder: 'Ce que tu vois, ce qui t’étonne…' }); titre.value = reglages.nom || nom(reglages.scene);
    const p = h('p', { class: 'reglages' }); p.textContent = resume(reglages) + '. Ces réglages seront gardés avec la photo.';
    const garder = h('button', { class: 'e-bouton principal', type: 'button' }, 'Garder dans le carnet'), exporter = h('button', { class: 'e-bouton', type: 'button' }, 'Exporter l’image');
    garder.onclick = async () => { if (garder.disabled) return; garder.disabled = true; const n = titre.value.trim() || 'Observation'; await coffre.sauver(null, { note: note.value.trim(), reglages }, { nom: n, vignette }); ouvrir(); toast('Page ajoutée au carnet.'); };
    exporter.onclick = () => MC.exporterPhoto(cv, reglages.scene);
    feuille('Nouvelle page', h('div', {}, h('img', { class: 'cliche', src: vignette, alt: 'La photo que tu viens de prendre' }), h('label', { for: 'cn-titre' }, 'Titre'), titre, h('label', { for: 'cn-note' }, 'Ta note'), note, p, h('div', { class: 'boutons' }, garder, exporter)));
  }
  function page(c) {
    const r = c.donnees.reglages, t = h('textarea', { id: 'cn-note', maxlength: '1200' }); t.value = c.donnees.note || ''; let att = 0;
    t.addEventListener('input', () => { clearTimeout(att); att = setTimeout(() => coffre.sauver(c.id, { note: t.value.trim(), reglages: r }), 500); });
    const p = h('p', { class: 'reglages' }); p.textContent = resume(r); const rev = h('button', { class: 'e-bouton principal', type: 'button' }, 'Revoir avec ces réglages'), liste = h('button', { class: 'e-bouton', type: 'button' }, 'Toutes les pages');
    rev.onclick = async () => { dlg().close(); const ok = await MC.rejouer(r); if (!ok) { feuille('Carnet', h('p', { class: 'reglages' }, 'Cet appareil n’est pas disponible ici.')); } }; liste.onclick = ouvrir;
    feuille(c.nom, h('div', {}, h('img', { class: 'cliche', src: c.vignette || '', alt: 'Photo : ' + c.nom }), p, h('label', { for: 'cn-note' }, 'Ta note'), t, h('div', { class: 'boutons' }, rev, liste)));
  }
  function ouvrir() { if (coffre) return coffre.ouvrirListe(ECRIN, { titre: 'Carnet d’observations', ouvrir: page }); }
  if (coffre) { MC.surPhoto = surPhoto; MC.carnet = { ouvrir, coffre, page }; }

  // ───── voyage ─────
  const D = 26, FONDU = 1.3, lerp = (a, b, u) => a + (b - a) * u, doux = (u) => u * u * (3 - 2 * u);
  // va(S, u, I, K) : S = état de l'appareil, u = 0..1 dans l'observation, I = la scène, K = z du foyer
  const net = { stereo(S, R) { S.z = R.z0; }, droit(S, R) { S.macro = R.z0 - S.micro; }, inverse(S, R) { S.z = R.z0 - S.fin; }, meb(S) { S.vide = 1; S.ht = true; S.foc = S.foc0; S.fin = 0; S.st = S.st0.slice(); }, met(S) { S.vide = 1; S.ht = true; S.c2 = .5; S.def = .06; } };
  const VUES = [
    { app: 'stereo', sc: 'tete-mouche', titre: 'La tête d’une mouche', sous: 'À la loupe : des milliers de facettes', va(S, u) { S.zoom = lerp(.34, .9, doux(u)); S.ang = lerp(.2, 2.4, u); S.vue = Math.sin(u * 9) * .8; } },
    { app: 'stereo', sc: 'aile-papillon', titre: 'L’aile d’un papillon', sous: 'La couleur est posée en tuiles', va(S, u) { S.zoom = lerp(.9, .3, doux(u)); S.ang = lerp(3.4, .6, u); S.vue = Math.sin(u * 8) * .6; } },
    { app: 'droit', sc: 'elodee', titre: 'Une feuille d’élodée', sous: 'Ses grains verts circulent sans arrêt', S: { obj: 3, huile: true, ouv: .5 }, va(S, u, I) { I.cx = lerp(-26, 34, u); I.cy = 9 * Math.sin(u * 4); } },
    { app: 'droit', sc: 'paramecie', titre: 'Les paramécies', sous: 'Un seul corps, une seule cellule, un millimètre par seconde', S: { obj: 2, mode: 'sombre', ouv: .7 }, lent: true, suivre: true },
    { app: 'droit', sc: 'rotifere', titre: 'Le rotifère', sous: 'Sa couronne de cils brasse l’eau', S: { obj: 2, mode: 'oblique' }, lent: true, suivre: true },
    { app: 'inverse', sc: 'cicatrisation', titre: 'La plaie se referme', sous: 'Une journée en vingt-quatre secondes', S: { mode: 'phase', accel: 3600 }, va(S, u, I) { I.cx = 0; I.cy = lerp(-60, 60, u); } },
    { app: 'inverse', sc: 'fibroblastes', titre: 'Les fibroblastes rampent', sous: 'Une heure par seconde', S: { mode: 'phase', accel: 3600 }, va(S, u, I) { I.cx = lerp(-70, 70, u); I.cy = lerp(40, -40, u); } },
    { app: 'inverse', sc: 'neurones', titre: 'Le réseau des neurones', sous: 'Quand le calcium monte, ils s’allument', fluo: true, age: 190, S: { accel: 60 }, va(S, u, I) { I.cx = lerp(-60, 60, u); I.cy = lerp(-40, 30, u); } },
    { app: 'inverse', sc: 'cardiomyocytes', titre: 'Un tapis de cœur', sous: 'Toutes les cellules battent ensemble', fluo: true, S: { accel: 1 }, va(S, u, I) { I.cx = lerp(20, -20, u); } },
    { app: 'meb', sc: 'pollen', titre: 'Un grain de pollen', sous: 'Au microscope électronique, sans couleur', zoom: [.72, 2.6] },
    { app: 'meb', sc: 'morpho', titre: 'Le bleu du morpho', sous: 'Pas de pigment : des lamelles qui trient la lumière', zoom: [1, 5] },
    { app: 'met', sc: 'chloroplaste', titre: 'Dans un chloroplaste', sous: 'Des piles où la lumière est captée', zoom: [1, 3] },
    { app: 'audela', sc: 'hydrogene', titre: 'Un atome d’hydrogène', sous: 'Un modèle : la place probable d’un électron' },
  ].filter((v) => MC.appareils[v.app]);
  const ident = (v) => (v.app === 'audela' ? v.sc : 'pret-' + v.app + '-' + v.sc);
  let V = null, courant = -1, prete = false, voile = null, cible = null, vit0 = null;
  function poser(i) {
    const v = VUES[i]; courant = i; prete = false; cible = null; vit0 = null; if (voile) voile.style.opacity = 1;
    const n = i; MC.entrer(v.app, ident(v)).then(() => {
      if (courant !== n || !V || !V.enCours()) return; const I = MC.instance(); if (!I) return; prete = true; if (v.app === 'audela') return;
      Object.assign(I.S, v.S || {}); const R = I.reglages(E.t); if (net[v.app]) net[v.app](I.S, R);
      if (v.fluo) { I.S.mode = 'fluo'; I.S.cube = 'tous'; I.S.obtur = true; I.S.intens = .8; I.S.blanch = 0; }
      const vie = E.scene && E.scene.vie; if (v.age && vie && vie.sim && vie.sim.age_s < v.age * 3600) { vie.sim.avancer(v.age * 3600 - vie.sim.age_s, 900); vie.version = 1; }
      if (v.zoom) vit0 = I.S.mag; if (v.lent) E.vitesse = .5; E.sale = true;
    });
  }
  function appliquer(etat, info) {
    if (info.index !== courant) poser(info.index); const v = VUES[info.index], u = Math.min(1, info.local / D); if (!v) return;
    const f = Math.min(1, info.local / FONDU, (D - info.local) / FONDU); if (voile) voile.style.opacity = prete ? 1 - Math.max(0, f) : 1; if (!prete) return;
    const I = MC.instance(); if (!I || v.app === 'audela') return; const S = I.S; if (v.fluo) S.blanch = 0;
    if (v.zoom && vit0) { S.mag = vit0 * lerp(v.zoom[0], v.zoom[1], doux(u)); const w = E.scene.niveaux[0].w_um; E.cx = Math.sin(u * 2.4) * w * .10; E.cy = -Math.sin(u * 1.7) * w * .07; if (v.app === 'meb') { S.rot = u * 24; S.immobile = 0; S.k.length = 0; } }
    if (v.va) v.va(S, u, E);
    if (v.suivre && E.scene && E.scene.agents && E.vue) { // on suit un nageur, comme un doigt patient sur la platine
      const L = E.scene.agents; if (!cible) cible = E.scene.vivants.plusProche ? E.scene.vivants.plusProche(0, 0) : L[0]; if (cible) { const k = 1 - Math.exp(-info.dt * 2.2); E.cx += (cible.x - E.cx) * k; E.cy += (cible.y - E.cy) * k; if (cible.z != null && S.macro != null) { const R = I.reglages(E.t); S.macro += (R.z0 + cible.z * .8 - S.micro - S.macro) * k; } }
    }
    E.sale = true;
  }
  if (window.VOYAGE && window.ETATS) {
    let tPrec = 0;
    V = VOYAGE.creer({
      hote: $('#mc'), nom: 'Microcosmes', album: 'Voyages', boucle: false,
      tableaux: () => VUES.map((v, i) => ({ id: ident(v), titre: v.titre, sous: v.sous, etat: { i }, fondu: 0, maintien: D, style: 'coupe' })),
      appliquer(e, info) { info.dt = Math.max(0, Math.min(.5, info.t - tPrec)); tPrec = info.t; appliquer(e, info); },
      surDebut() { courant = -1; tPrec = 0; document.body.classList.add('mc-voyage'); if (!voile) { voile = h('div', { id: 'mc-voile' }); $('#mc').append(voile); } voile.style.opacity = 1; if (window.MCSON) MCSON.init(); },
      surFin() { document.body.classList.remove('mc-voyage'); if (voile) voile.style.opacity = 0; courant = -1; const r = $('#b-retour'); if (r) r.click(); if (window.SOCLE && SOCLE.veille) SOCLE.veille.garder(); },
    });
    MC.voyage = V; MC.voyage.vues = VUES;
  }
  MC.accueil = (S) => {
    const p = h('div', { class: 'portes' });
    if (V) { const b = h('button', { class: 'porte', type: 'button', id: 'p-voyage' }, 'Voyage', h('small', {}, VUES.length + ' observations, ' + Math.ceil(V.duree() / 60) + ' min')); b.onclick = () => V.demarrer(); p.append(b); }
    if (coffre) { const c = h('button', { class: 'porte', type: 'button', id: 'p-carnet' }, 'Carnet', h('small', {}, 'Tes photos, tes notes')); c.onclick = ouvrir; p.append(c); coffre.liste().then((l) => { if (l.length) c.querySelector('small').textContent = l.length + (l.length > 1 ? ' pages gardées' : ' page gardée'); }); }
    const et = S.querySelector('.etagere'); S.insertBefore(p, et);
  };
  if (window.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(() => { const d = dlg(); if (d && d.open) { d.close(); return true; } return false; });
})();
