/* La peau du ciel · page de preuve « la ville » : gestes, encrage, tirages, volet, vitrail, mesures.
   window.PV sert aux essais. */
(async function () {
  'use strict';
  const $ = (s) => document.getElementById(s);
  const scene = $('scene'), papier = $('papier'), cx = papier.getContext('2d');
  window.VOYAGES_PREPARE = { scene: 'ville', fait: 0, total: 4 };
  const gl = BU.ouvrir(scene);
  if (!gl) { document.body.textContent = 'Il faut WebGL 2.'; return; }
  const R = BU.mousseRendu.creer(), E = BU.estampe, V = BU.vitrail;
  await BU.images.charger({ fond: window.BU_FOND });
  await BU.programmesPrets();

  let W = 0, H = 0, m = null, ratio = 1;
  const colonne = () => (innerHeight < 500 ? 56 : 66);
  function tailler() {
    W = innerWidth; H = innerHeight; ratio = Math.min(devicePixelRatio || 1, 1600 / W);
    scene.width = Math.round(W * ratio); scene.height = Math.round(H * ratio);
    papier.width = scene.width; papier.height = scene.height; cx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!m) return;
    R.cadrer(W, H, m, colonne()); R.peindreFond(BU.images.fond, m, ratio, window.BU_FOND_FLOU);
  }
  W = innerWidth; H = innerHeight;
  /* la plaque prend la forme de l'écran ; la ville se calme avant d'être montrée, par tranches */
  const b = 21, a = Math.round(b * Math.max(1.4, Math.min(2.1, (W - colonne()) / H)) * 10) / 10;
  m = BU.mousse.ville(a, b, 5, H < 500 ? 2.6 : 2.15);
  for (let i = 0; i < 6; i++) { for (let k = 0; k < 100; k++) m.pas(); window.VOYAGES_PREPARE = { scene: 'ville', fait: i, total: 6 }; await new Promise((ok) => setTimeout(ok, 0)); }
  m.evenements.length = 0;
  tailler(); addEventListener('resize', tailler);

  const etat = { outil: 'doigt', mode: 'mousse', anim: null, u: 0, trait: 0.5, A: null, B: null, ralenti: null, ru: 0, dernier: null, fige: false };
  const boutons = () => {
    for (const n of ['doigt', 'bulles', 'encre']) $('b-' + n).setAttribute('aria-pressed', etat.outil === n && etat.mode === 'mousse');
    $('b-vitrail').setAttribute('aria-pressed', etat.mode === 'vitrail');
    $('b-volet').disabled = E.tirages.length < 2;
    $('b-volet').setAttribute('aria-pressed', etat.mode === 'volet');
  };
  const rect = (marge) => {
    const k = R.vue.ech * R.vue.zoom, t = E.tirages[E.tirages.length - 1];
    const l = 2 * (m.a + 1.6) * k * marge, h = 2 * (m.b + 1.6) * k * marge;
    return { x: R.vue.px - l / 2, y: R.vue.py - h / 2, l, h };
  };
  const ouvrirMousse = (outil) => { etat.mode = 'mousse'; etat.outil = outil; etat.anim = null; etat.ralenti = null; cx.clearRect(0, 0, W, H); boutons(); };
  const tirer = () => {
    if (etat.mode === 'anim') return;
    etat.mode = 'mousse'; etat.ralenti = null;
    etat.dernier = E.tirer(m); etat.mode = 'anim'; etat.u = 0; boutons();
  };
  const volet = () => {
    if (E.tirages.length < 2) return;
    const n = E.tirages.length; etat.A = E.tirages[n - 2]; etat.B = E.tirages[n - 1];
    etat.mode = 'volet'; etat.ralenti = null; boutons();
  };
  const vitrail = () => {
    if (etat.mode === 'vitrail') return ouvrirMousse(etat.outil);
    const t = etat.mode === 'volet' ? etat.B : E.tirages[E.tirages.length - 1];
    V.composer(t ? t.json : m.exporter());
    etat.mode = 'vitrail'; etat.ralenti = null; cx.clearRect(0, 0, W, H); boutons();
  };
  $('b-doigt').onclick = () => ouvrirMousse('doigt');
  $('b-bulles').onclick = () => ouvrirMousse('bulles');
  $('b-encre').onclick = () => ouvrirMousse('encre');
  $('b-tirer').onclick = () => { if (etat.mode === 'vitrail') ouvrirMousse(etat.outil); tirer(); };
  $('b-volet').onclick = () => (etat.mode === 'volet' ? ouvrirMousse(etat.outil) : volet());
  $('b-vitrail').onclick = vitrail;

  /* ---- les doigts ---- */
  const doigts = new Map();
  let ecart = 0;
  const semer = (p) => (m.cellules().length < 560 ? m.semer(p.x, p.y, 0.85, 7) : -1);
  const viser = (x, y) => {
    const p = R.versMonde(x, y), v = m.viser(p.x, p.y, Math.max(0.38, 9 / (R.vue.ech * R.vue.zoom)));
    if (!v) return;
    if (v.type === 'paroi') m.rompre(v.id); else m.percer(v.id);
  };
  function volettoucher(x, y) {
    const r = rect(1), id = E.trouver(etat.A, r, x, y);
    if (id < 0 || etat.B.cellules[id]) return false;
    const c = E.rejouer(etat.A, id, m.disparues[id]);
    if (!c) return false;
    etat.ralenti = c; etat.ru = 0; etat.mode = 'ralenti'; cx.clearRect(0, 0, W, H); boutons();
    return true;
  }
  papier.addEventListener('pointerdown', (ev) => {
    papier.setPointerCapture(ev.pointerId);
    doigts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, t: performance.now(), bouge: false, long: false, seul: doigts.size === 0 });
    if (doigts.size === 2) { const [p, q] = [...doigts.values()]; ecart = Math.hypot(p.x - q.x, p.y - q.y); p.seul = q.seul = false; }
    if (etat.mode === 'mousse' && doigts.size === 1) {
      const p = R.versMonde(ev.clientX, ev.clientY);
      if (etat.outil === 'encre') E.poser(m, p.x, p.y, 1.6);
      if (etat.outil === 'bulles') semer(p);
    }
  });
  papier.addEventListener('pointermove', (ev) => {
    const d = doigts.get(ev.pointerId); if (!d) return;
    const dx = ev.clientX - d.x, dy = ev.clientY - d.y;
    d.x = ev.clientX; d.y = ev.clientY;
    if (Math.hypot(d.x - d.x0, d.y - d.y0) > 9) d.bouge = true;
    const k = R.vue.ech * R.vue.zoom, p = R.versMonde(d.x, d.y);
    if (etat.mode === 'volet') { const r = rect(1); if (d.bouge) etat.trait = Math.max(0.02, Math.min(0.98, (d.x - r.x) / r.l)); return; }
    if (etat.mode !== 'mousse') return;
    if (doigts.size === 2) {
      const [u, v] = [...doigts.values()], e = Math.hypot(u.x - v.x, u.y - v.y), c = R.versMonde((u.x + v.x) / 2, (u.y + v.y) / 2);
      m.comprimer(c.x, c.y, (ecart - e) / k * 0.02, Math.max(8, e / k));
      ecart = e; return;
    }
    if (!d.bouge) return;
    if (etat.outil === 'encre') E.poser(m, p.x, p.y, 1.6);
    else if (etat.outil === 'bulles') { if (!d.semis || Math.hypot(p.x - d.semis.x, p.y - d.semis.y) > 1.5) if (semer(p) >= 0) d.semis = p; }
    else m.pousser(p.x, p.y, dx / k, -dy / k, 5.5);
  });
  const lever = (ev) => {
    const d = doigts.get(ev.pointerId); if (!d) return;
    doigts.delete(ev.pointerId);
    const bref = !d.bouge && !d.long && d.seul && performance.now() - d.t < 450;
    if (!bref || ev.type === 'pointercancel') return;
    const p = R.versMonde(d.x, d.y);
    if (etat.mode === 'mousse' && etat.outil === 'doigt') viser(d.x, d.y);
    else if (etat.mode === 'vitrail') V.toucher(p.x, p.y);
    else if (etat.mode === 'volet') { if (!volettoucher(d.x, d.y)) { const r = rect(1); if (d.x < r.x || d.x > r.x + r.l || d.y < r.y || d.y > r.y + r.h) ouvrirMousse(etat.outil); } }
    else if (etat.mode === 'anim' && etat.u > E.DUREE) { if (E.tirages.length > 1) volet(); else ouvrirMousse('encre'); }
    else if (etat.mode === 'ralenti') { etat.mode = 'volet'; etat.ralenti = null; boutons(); }
  };
  papier.addEventListener('pointerup', lever); papier.addEventListener('pointercancel', lever);

  /* ---- la boucle ---- */
  function simuler(dt) {
    for (const d of doigts.values()) {
      if (etat.mode === 'mousse' && etat.outil === 'doigt' && doigts.size === 1 && d.seul && !d.bouge && performance.now() - d.t > 420) {
        d.long = true; const p = R.versMonde(d.x, d.y), c = m.celluleEn(p.x, p.y);
        if (c >= 0) m.gonfler(c, (6 + m.C[c].a0 * 0.5) * dt);
      }
    }
    if (etat.mode === 'ralenti') {
      etat.ru += dt;
      if (etat.ru > 0.7) etat.ralenti.avancer(dt * 0.28);
      if (etat.ru > 5.5) { etat.mode = 'volet'; etat.ralenti = null; boutons(); }
    } else if (etat.mode === 'mousse' || etat.mode === 'anim') {
      if (etat.mode === 'mousse') m.avancer(dt);
      E.couler(m);
    }
    if (etat.mode === 'anim') etat.u += dt;
  }
  const temps = { sim: 0, rendu: 0 };
  function dessiner(dt) {
    const t0 = performance.now();
    const vit = etat.mode === 'vitrail', mm = vit ? V.mousse : etat.mode === 'ralenti' ? etat.ralenti : m;
    R.encreDe = (p, u) => E.lire(p, u); R.encreSommet = (S) => S.encre || 0; R.couleurDe = (id) => V.couleur(id);
    R.effets(mm, etat.mode === 'ralenti' ? dt * 0.28 : dt); mm.evenements.length = 0;
    if (etat.mode === 'volet') { /* la plaque reste, immobile, sous les épreuves */ }
    R.dessiner(mm, vit);
    cx.clearRect(0, 0, W, H);
    if (etat.mode === 'anim') {
      if (etat.u > 3.0) { cx.fillStyle = 'rgba(40,24,8,' + Math.min(0.4, (etat.u - 3) * 0.6) + ')'; cx.fillRect(0, 0, W, H); }
      E.animer(cx, etat.dernier, rect(1), etat.u);
    } else if (etat.mode === 'volet') {
      cx.fillStyle = 'rgba(40,24,8,.38)'; cx.fillRect(0, 0, W, H);
      E.volet(cx, etat.A, etat.B, rect(1), etat.trait);
    }
    temps.rendu = temps.rendu * 0.9 + (performance.now() - t0) * 0.1;
  }
  const boucle = BU.boucle(simuler, dessiner);
  boutons();
  window.VOYAGES_PREPARE = null;

  /* ---- mesures ---- */
  let mesure = false;
  $('mesurer').onclick = async () => {
    const z = $('mesures');
    if (z.style.display === 'block') { z.style.display = 'none'; return; }
    if (mesure) return; mesure = true; z.style.display = 'block'; z.textContent = 'mesure en cours…';
    const durees = []; let avant = 0;
    await new Promise((fin) => { const t0 = performance.now(); const f = (t) => { if (avant) durees.push(t - avant); avant = t; if (t - t0 < 4000) requestAnimationFrame(f); else fin(); }; requestAnimationFrame(f); });
    const c = BU.mousse.Mousse.importer(m.exporter());
    let t0 = performance.now(); for (let i = 0; i < 120; i++) c.pas(); const sim = (performance.now() - t0) / 30;
    durees.sort((u, v) => u - v);
    const ligne = { image_ms: +durees[durees.length >> 1].toFixed(1), pire95_ms: +durees[Math.floor(durees.length * 0.95)].toFixed(1), simulation_ms: +sim.toFixed(2), dessin_cpu_ms: +temps.rendu.toFixed(2), cellules: m.cellules().length, pixels: scene.width + '×' + scene.height };
    z.textContent = Object.entries(ligne).map(([k, v]) => k.padEnd(14) + v).join('\n');
    try { localStorage.setItem('bulles-ville-mesures', JSON.stringify(ligne)); } catch (e) {}
    mesure = false;
  };

  /* ---- pour les essais ---- */
  window.PV = {
    R, E, V, etat, temps, boucle, get m() { return m; },
    manuel(n, dt) { boucle.manuel(true); boucle.pas(dt || 1 / 30, n || 1); },
    point: (x, y) => R.versEcran(x, y), tirer, volet, vitrail, ouvrirMousse, volettoucher,
    expo(e) { R.expo = e; R.peindreFond(BU.images.fond, m, ratio, window.BU_FOND_FLOU); },
    vue(x, y, z) { R.vue.cx = x; R.vue.cy = y; R.vue.zoom = z; R.peindreFond(BU.images.fond, m, ratio, window.BU_FOND_FLOU); }
  };
})();
