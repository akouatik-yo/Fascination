/* Le Blob · le cinéma : la bande-annonce de 25 s tirée de la partie (SAINT-FLOCON.md § 9).
   BL.cinema({ m, j, bourg, hote, bilan, fini }) : salle → plein écran (les extraits rejoués sous d'autres angles) → générique →
   retour dans la salle. fini() est appelé une fois, quoi qu'il arrive. Essais : BL.seance.aller(secondes), .t, .plan. */
(function (R) {
'use strict';
const BL = R.BL = R.BL || {}; if (typeof document === 'undefined') return;
const borne = (v, a, b) => (v < a ? a : v > b ? b : v), doux = (u) => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };

/* le plan d'un événement : sa caméra et son carton */
const PLANS = {
  train_avale: ['rails', 'LE TRAIN AVAIT DU RETARD'], sur_toit: ['monte', 'IL VISE HAUT'], enseigne_entiere: ['face', 'IL COLLECTIONNE'], enseigne_cassee: ['chute', 'PLUS DE « GRUAU »'],
  habitant_avale: ['gros', (e) => (e.nom || 'QUELQU’UN').toUpperCase() + ' ÉTAIT LÀ'], silo: ['bas', '2 000 KILOS D’AVOINE'], escalade: ['vertige', 'RIEN NE L’ARRÊTE'], division: ['dessus', 'ILS SONT DEUX'],
  horloge_sonne: ['macro', 'L’HEURE EST GRAVE'], traversee_riviere: ['ras', 'PERSONNE NE S’Y ATTENDAIT'], sel: ['gros', 'UNE ARME : LE SEL'], cache_ombre: ['passe', 'IL EST MALIN'], baignade: ['ras', 'IL NE SAIT PAS NAGER'], repas: ['macro', 'IL A ENCORE FAIM']
};
/* si la partie a peu donné : des plans pris en direct */
const DIRECT = [['bas', 'IL EST TOUJOURS LÀ'], ['survol', 'SAINT-FLOCON DORMAIT'], ['gros', 'IL NE DEMANDE QU’À AIMER'], ['vertige', 'RIEN N’ÉTAIT PRÉVU']];
BL.cinemaChoix = function (j) {
  const compte = {}; for (const e of j.evenements) compte[e.type] = (compte[e.type] || 0) + 1;
  const c = Object.keys(j.extraits || {}).filter((t) => PLANS[t] && j.extraits[t].x && j.extraits[t].x.images && j.extraits[t].x.images.length > 1).map((t) => ({ type: t, e: j.extraits[t].e, x: j.extraits[t].x, score: j.extraits[t].e.score }));
  const rare = c.slice().sort((a, b) => compte[a.type] - compte[b.type] || b.score - a.score)[0]; if (rare) rare.score += 2;
  return c.sort((a, b) => b.score - a.score).slice(0, 4).sort((a, b) => a.e.t - b.e.t);
};

const CSS = `
.fl.cine>:not(.cn){display:none!important}
.bl:has(.cn)>.bl-droite,.bl:has(.cn)>.bl-scenes{visibility:hidden}
.bl.seance>.bl-outils,.bl.seance>.bl-droite,.bl.seance>.bl-scenes,.bl.seance>.bl-titre,.bl.seance>.bl-mot{visibility:hidden}
.cn{position:absolute;inset:0;pointer-events:auto;overflow:hidden;z-index:9;touch-action:none}
.cn>div{position:absolute;inset:0;pointer-events:none}
.cn-teinte{background:radial-gradient(ellipse at 50% 46%,#ffd99a12 40%,#1a0a14a0 100%)}
.cn-grain{inset:-80px!important;opacity:.075}
.cn-raie{left:0;right:auto!important;width:1.5px;background:linear-gradient(#0000,#fff6 20%,#fff3 70%,#0000);opacity:.3}
.cn-poil{left:0;top:0;right:auto!important;bottom:auto!important;width:3px;height:3px;border-radius:50%;background:#140a10;opacity:.45}
.cn-noir{background:#120810;opacity:0}
.cn-mot{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:0 24px 8vh;opacity:0;transition:opacity .25s}
.cn-mot.la{opacity:1} .cn-mot.milieu{justify-content:center;padding:0 24px}
.cn-mot b{font:bold clamp(24px,8.4vh,66px)/1.14 Georgia,serif;letter-spacing:.04em;text-align:center;color:#fbf0d8;background:#170912cc;padding:.18em .7em .24em;rotate:-1.6deg;text-shadow:3px 3px 0 #a8102e,6px 6px 0 #14040a;box-shadow:0 0 0 2px #fbf0d8,0 0 0 7px #170912cc;max-width:92%}
.cn-mot i{font:italic clamp(16px,4.6vh,34px)/1.3 Georgia,serif;color:#ffd98a;background:#170912cc;padding:.2em .9em;margin-top:14px;text-align:center}
.cn-mot.geant b{white-space:pre;font-size:clamp(26px,min(10vh,5.2vw),86px);color:#ff4a66;text-shadow:3px 3px 0 #fbf0d8,7px 7px 0 #14040a}
.cn-generique{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.6vh;opacity:0;transition:opacity .5s;font:italic clamp(17px,4.6vh,32px)/1.3 Georgia,serif;color:#fbeed0;text-align:center;padding:24px}
.cn-generique.la{opacity:1} .cn-generique b{font-style:normal;color:#ff6a80;letter-spacing:.08em}
.bl .cn button{font:inherit;color:#fbeddc;border:0;cursor:pointer;min-height:48px;padding:0 22px;border-radius:24px;background:#1f100ae8;box-shadow:inset 0 0 0 1px #d58f5eaa,0 3px 10px #0009;pointer-events:auto;touch-action:manipulation}
.cn-boutons{display:flex;gap:10px;align-items:flex-end;justify-content:center;padding:0 24px 24px;opacity:0;visibility:hidden;transition:opacity .3s,visibility .3s}
.cn-boutons.la{opacity:1;visibility:visible}
.cn:has(.cn-boutons.la) .cn-mot,.cn:has(.cn-boutons.la) .cn-generique{padding-bottom:88px}
.cn>div.cn-affiche{display:none;pointer-events:auto;background:#120810f4;align-items:center;justify-content:center;gap:28px;padding:24px}
.cn>div.cn-affiche.la{display:flex}
.cn-affiche canvas{height:100%;width:auto;max-width:62%;object-fit:contain;box-shadow:0 8px 40px #000}
.cn-affiche section{display:flex;flex-direction:column;gap:12px}
.bl .fl .cn-revoir{position:absolute;left:24px;bottom:24px;min-height:48px;padding:0 20px;border-radius:24px;background:#1f100ae8;box-shadow:inset 0 0 0 1px #d58f5eaa;pointer-events:auto}
`;

let pellicule = 1; const PELLICULES = [['neuve', .35], ['usée', 1], ['très usée', 1.9]];

BL.cinema = function (o) {
  const { m, j, bourg: b, hote, bilan = {}, fini } = o || {};
  let rendu = false; const rendre = () => { if (rendu) return; rendu = true; try { fini && fini(); } catch (e) { console.error(e); } };
  if (!m || !m.dessiner || !m.rejouer || !b || !hote) { rendre(); return; }
  try { seance(m, j, b, hote, bilan, rendre); } catch (e) { console.error(e); rendre(); }
};

function seance(m, j, b, hote, bilan, rendre) {
  if (BL.seance && !BL.seance.fini) BL.seance.finir();
  /* sous la façade relevée, qui descend jusqu'à 13 cm : une vue basse ; lui sur le côté, l'écran dégagé */
  const SALLE = { position: { x: 13, y: 11.5, z: 11 }, visee: { x: 13, y: 7.6, z: -27 }, champ: 34 };
  const asseoir = () => { if (m.teleporter) m.teleporter(0, -2.5, -5); };
  const T = R.THREE, toile = hote.toile, bl = toile.parentNode, fl = bl.querySelector('.fl') || bl;
  if (!document.getElementById('cn-css')) { const st = document.createElement('style'); st.id = 'cn-css'; st.textContent = CSS; document.head.append(st); }
  const el = (n, c, p, txt) => { const e = document.createElement(n); if (c) e.className = c; if (txt != null) e.textContent = txt; if (p) p.append(e); return e; };
  const son = (n, gain) => BL.sonsBourg && BL.sonsBourg(n, { gain: gain || .9, priorite: 3, groupe: 0 });
  const obj = (id) => b.objets.find((q) => q.id === id), rayon = (v) => (BL.jeuRayon ? BL.jeuRayon(v) : 8);

  /* ── l'habillage ── */
  const cn = el('div', 'cn'), teinte = el('div', 'cn-teinte'), grain = el('div', 'cn-grain'), raie = el('div', 'cn-raie'), poils = [0, 1, 2, 3].map(() => el('div', 'cn-poil')), noir = el('div', 'cn-noir'), mot = el('div', 'cn-mot'), gen = el('div', 'cn-generique'), boutons = el('div', 'cn-boutons'), eAff = el('div', 'cn-affiche');
  cn.append(noir, teinte, grain, raie, ...poils, mot, gen, boutons, eAff);
  { const c = el('canvas'); c.width = c.height = 192; const x = c.getContext('2d'), d = x.createImageData(192, 192); let g = 7; for (let i = 0; i < d.data.length; i += 4) { g = (g * 1103515245 + 12345) >>> 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = g >>> 24; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); grain.style.backgroundImage = `url(${c.toDataURL()})`; }

  /* ── l'écran du Palace ── */
  const ec = document.createElement('canvas'); ec.width = 640; ec.height = 400; const ex2 = ec.getContext('2d'), texture = new T.CanvasTexture(ec); texture.colorSpace = T.SRGBColorSpace;
  const majEcran = () => { texture.needsUpdate = true; if (m.salir) m.salir(); };
  const texte = (t, y, taille, coul, style = 'bold') => { ex2.font = `${style} ${taille}px Georgia, serif`; const w = ex2.measureText(t).width; if (w > 590) ex2.font = `${style} ${Math.floor(taille * 590 / w)}px Georgia, serif`; ex2.textAlign = 'center'; ex2.textBaseline = 'middle'; ex2.fillStyle = coul; ex2.fillText(t, 320, y); };
  const amorce = (u) => { ex2.fillStyle = '#d9ccac'; ex2.fillRect(0, 0, 640, 400); ex2.strokeStyle = '#3a2a30'; ex2.lineWidth = 6; for (const r of [96, 130]) { ex2.beginPath(); ex2.arc(320, 215, r, 0, 7); ex2.stroke(); } ex2.fillStyle = '#3a2a3040'; ex2.beginPath(); ex2.moveTo(320, 215); ex2.arc(320, 215, 130, -1.57, -1.57 + 6.283 * (u % 1)); ex2.fill(); texte(String(Math.max(1, 3 - Math.floor(u))), 222, 130, '#3a2a30'); texte('LES FILMS DU CYTOPLASME', 48, 38, '#3a2a30'); majEcran(); };
  const ecranTitre = () => { ex2.fillStyle = '#1b0a14'; ex2.fillRect(0, 0, 640, 400); if (affiche) { ex2.drawImage(affiche, 320 - 141, 0, 282, 400); ex2.textAlign = 'center'; ex2.fillStyle = '#ffd98a'; ex2.font = 'italic bold 27px Georgia, serif'; ex2.fillText('CE SOIR', 86, 200); ex2.fillText('ET DEMAIN', 554, 200); } majEcran(); };

  /* ── ce que dit la partie ── */
  const choix = BL.cinemaChoix(j), noms = [...new Set(j.evenements.filter((e) => e.type === 'habitant_avale' && e.nom).map((e) => e.nom))];
  const cran = bilan.cran || m.cran, annonce = cran === 'mignon' ? 'UNE PETITE CHOSE…' : cran === 'inquietant' ? 'UN VOISIN ENCOMBRANT' : 'CETTE FOIS, C’EST MUNICIPAL';
  const degats = j.evenements.some((e) => e.type === 'silo') ? 'La biscuiterie ne s’en remettra pas.' : (bilan.avales || 0) < 12 ? 'Il a payé sa place.' : 'Aucune vitre. Beaucoup de traces.';
  const accroche = ['Il n’a qu’une cellule. Il s’en sert.', 'Gardez vos cuillères.', 'Collant. Très collant.'][((bilan.volume || 0) + (bilan.avales || 0)) % 3];
  const vu = (t) => j.evenements.some((e) => e.type === t), a = (id) => j.dedans && j.dedans.has(id);
  const gag = a('cuillere1') || vu('cuillere_1') ? ['C’EST UNE CUILLÈRE.', '', 'cuillere1'] : vu('cuillere_2') ? ['« FRAMBOISE. »', 'Mme Pichon'] : vu('chapeau') || a('chapeau1') ? ['IL A GARDÉ LE PIRE.', 'à propos du chapeau'] : vu('maire') ? ['« MES CHERS CONCITOYENS. »', 'le morceau oublié'] : ['IL SE TROUVE BIEN.', ''];

  /* ── les caméras : la bête entière, des repères à côté, jamais deux fois de suite au même endroit ── */
  const asp = () => toile.clientWidth / Math.max(1, toile.clientHeight);
  const CHAMP = 50, TG = Math.tan(CHAMP * Math.PI / 360);
  /* la bête dans une image d'extrait (ou en direct) : centre, rayon, hauteur, tout compris */
  const bete = (x) => {
    if (x && x.images) { const im = x.images[x.images.length >> 1], P = im.P, pts = [], X = [], Y = [], Z = []; for (let i = 0; i < im.n; i += 3) { const p = [P[i * 3] / 500, P[i * 3 + 1] / 500, P[i * 3 + 2] / 500]; pts.push(p); X.push(p[0]); Y.push(p[1]); Z.push(p[2]); }
      const tri = (l) => l.sort((u, v) => u - v), at = (l, u) => l[Math.floor(u * (l.length - 1))]; tri(X); tri(Y); tri(Z); const cx = at(X, .5), cz = at(Z, .5), D = tri(pts.map((p) => Math.hypot(p[0] - cx, p[2] - cz)));
      return { x: cx, z: cz, bas: Math.max(-1, at(Y, .02)), haut: at(Y, .995) + .6, r: borne(at(D, .9), 2.4, 14), pts }; }
    const r = m.rayon || rayon(m.volume); return { x: m.centre.x, z: m.centre.z, bas: 0, haut: Math.max(2.5, m.sommet || r), r, pts: null };
  };
  /* le même morceau de film, joué ailleurs dans le bourg : la bête et ce qu'elle a dans le ventre */
  const deplacer = (x, q, dx, dz) => Object.assign({}, x, { images: x.images.map((im) => {
    const P = Int16Array.from(im.P), O = Int16Array.from(im.O), st = Float32Array.from(im.stats);
    for (let i = 0; i < im.n; i++) { P[i * 3] = borne(P[i * 3] + dx * 500, -32000, 32000); P[i * 3 + 2] = borne(P[i * 3 + 2] + dz * 500, -32000, 32000); }
    for (let k = 0; k < b.objets.length; k++) if (Math.hypot(O[k * 8] / 250 - q.x, O[k * 8 + 2] / 250 - q.z) < q.r + 1) { O[k * 8] += dx * 250; O[k * 8 + 2] += dz * 250; }
    st[4] += dx; st[6] += dz; return Object.assign({}, im, { P, O, stats: st, centre: [im.centre[0] + dx, im.centre[1], im.centre[2] + dz] }); }) });
  const mur = (x, z) => (m.hauteur && Math.abs(x) < 60 && Math.abs(z) < 37.5 ? m.hauteur(x, z) : 0);
  const rc = new T.Raycaster(), v0 = new T.Vector3(), v1 = new T.Vector3(); rc.layers.enableAll();
  let decors = null;
  /* quelle part de la silhouette voit-on d'ici ? des rayons sur le vrai décor, enseignes et arbres compris */
  const vue = (p, q, an) => {
    if (!decors) { decors = []; b.groupe.updateMatrixWorld(true); b.groupe.traverse((w) => { if (w.isMesh && w.material && !w.material.transparent && w.material.blending === T.NormalBlending) { let v = w; while (v && v.visible) v = v.parent; if (!v) decors.push(w); } }); }
    for (const w of decors) if (w.isInstancedMesh) w.boundingSphere = null;
    let n = 0;
    for (const k of [-.8, -.4, 0, .4, .8]) for (const hh of [.25, .6, .92]) {
      const l = q.r * (hh > .9 ? .35 : 1) * k; v0.set(p.x, p.y, p.z); v1.set(q.x + Math.cos(an) * l, q.bas + (q.haut - q.bas) * hh, q.z - Math.sin(an) * l).sub(v0); const d = v1.length(); rc.set(v0, v1.divideScalar(d)); rc.near = .5; rc.far = Math.max(1, d - q.r);
      if (!rc.intersectObjects(decors, false).length) n++;
    }
    return n / 15;
  };
  const FRONT = [0, .45, -.45, .9, -.9, 1.35, -1.35, 1.8, -1.8, 2.3, -2.3, 3.14];
  const dedansGelee = (p, q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r + 3;
  /* la meilleure place de l'œil autour de la bête en q, parmi ces hauteurs */
  const oeil = (q, d, angles, ys) => {
    const c = [];
    ys.forEach((y, i) => [1, .82, 1.2].forEach((k) => angles.forEach((an, a) => {
      const p = { x: q.x + Math.sin(an) * d * k, y, z: q.z + Math.cos(an) * d * k };
      if (dedansGelee(p, q) || [[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]].some(([u, v]) => { const h = mur(p.x + u, p.z + v); return h > .3 && y < h + 1.5; })) return;
      /* tri grossier sur les murs, avant les rayons */
      let libre = 1; for (let u = .08; u < 1; u += .04) { if (d * k * (1 - u) < q.r) break; const X = p.x + (q.x - p.x) * u, Z = p.z + (q.z - p.z) * u, h = mur(X, Z); if (h > .3 && y + (q.bas + (q.haut - q.bas) * .5 - y) * u < h) libre -= .2; }
      c.push({ an, p, d: d * k, n: libre - i * .1 - a * .012 - Math.abs(k - 1) * .2 });
    })));
    return c.sort((u, v) => v.n - u.n).slice(0, 5);
  };
  /* les scènes dégagées du bourg */
  const SCENES_ = { place: [13, 7], rue: [-6, -10], quai: [-38, -29], ouest: [-41, 8], sud: [-10, 19], usine: [40, -9], lavoir: [42, 17], mairie: [-7, 4] };
  const TAILLE = { large: .45, moyen: .66, gros: 1.15 };
  let prec = null;

  /* les figurants : des habitants de carton posés là pour qu'on voie comme il est gros */
  const figurants = ['maire', 'anatole', 'pichon'].map((id) => { const h = b.habitants.find((w) => w.id === id), g = new T.Group(); if (h) h.groupe.traverse((c) => { if (c.isMesh) { const k = new T.Mesh(c.geometry, c.material); k.position.copy(c.position); g.add(k); } }); g.visible = false; b.groupe.add(g); return g; });
  const ranger = () => figurants.forEach((g) => { g.visible = false; });

  /* choisir le plan d'une séquence : un petit pas par appel (les places possibles d'un lieu, puis un essai de vue à la fois) ;
     on s'arrête au premier lieu où il tient entier, vu d'en bas. force : finir tout de suite avec ce qu'on a */
  const preparer = (w, force) => {
    if (w.fn) return w.fn; const t0 = performance.now(), fini = () => { cadrage = Math.max(cadrage, performance.now() - t0); };
    if (w.camera) return (w.fn = w.camera);
    if (!w.src) { w.fn = () => ({ position: { x: 13, y: 40, z: 55 }, visee: { x: 0, y: 3, z: -6 }, champ: 36 }); return w.fn; }
    if (!w.file) { const q = bete(w.src); w.q0 = q; const ici = { nom: 'ici', x: q.x, z: q.z }, loin = (s) => !prec || Math.hypot(s.x - prec.x, s.z - prec.z) > 13;
      w.file = (w.lieux || []).map((n) => ({ nom: n, x: SCENES_[n][0], z: SCENES_[n][1] })); w.file.splice(w.iciDabord ? 0 : 1, 0, ici); w.file = w.file.filter(loin); w.best = null; }
    const q0 = w.q0, poserEssai = (e) => { m.rejouer(e.ex, e.ex.duree * .5); b.pas(0); }, rendreEssai = () => { m.rejouer(null); b.pas(0); };
    if (!w.st && w.file.length && !(force && w.best)) {
      const s = w.file.shift(), ex = s.nom === 'ici' ? w.src : deplacer(w.src, q0, s.x - q0.x, s.z - q0.z), q = s.nom === 'ici' ? q0 : Object.assign({}, q0, { x: s.x, z: s.z, pts: null });
      const H = Math.max(3, q.haut - q.bas), f = TAILLE[w.taille], d = w.taille === 'gros' ? H / f / (2 * TG) + q.r * 1.1 : Math.min(46, Math.max(H / f, q.r * 2 / (f * 1.35 * asp())) / (2 * TG) + q.r * .55);
      const c = oeil(q, d, FRONT.map((a) => a + w.tour), [2.2, 4.5, 7.5, 11]);
      if (c.length) w.st = { s, ex, q, H, c, i: 0 };
      if (!force) { fini(); return null; }
    }
    if (w.st && !force) {
      const st = w.st, o = st.c[st.i++]; poserEssai(st); const v = vue(o.p, st.q, o.an); rendreEssai(); const n = v + o.n * .08;
      if (!w.best || n > w.best.n) w.best = { n, v, o, ex: st.ex, q: st.q, s: st.s, H: st.H };
      if (v > .9 || st.i >= st.c.length) w.st = null;
      if (!(w.best.v > .9) && (w.st || w.file.length)) { fini(); return null; }
    }
    if (!w.best && w.st) { const st = w.st; w.best = { o: st.c[0], ex: st.ex, q: st.q, s: st.s, H: st.H }; }
    if (!w.best) { const q = q0, H = Math.max(3, q.haut - q.bas), d = H / .5 / (2 * TG) + q.r; w.best = { o: { an: w.tour, p: { x: q.x + Math.sin(w.tour) * d, y: q.haut + 14, z: q.z + Math.cos(w.tour) * d }, d }, ex: w.src, q, s: { nom: 'ici', x: q.x, z: q.z }, H }; }
    /* aucune vue honnête : on reprend celle d'un autre plan réussi, ailleurs que le plan d'avant */
    if (!((w.best.v || 0) > .6)) { const bon = S.filter((s) => s !== w && s.best && s.best.v > .85 && s.best.s !== prec && (!prec || Math.hypot(s.best.s.x - prec.x, s.best.s.z - prec.z) > 8)).sort((u, v) => v.best.v - u.best.v)[0]; if (bon) w.best = Object.assign({}, bon.best); }
    const { o, ex, q, H } = w.best; prec = w.best.s; w.ex = ex; w.q = q; w.an = o.an; w.oeil = o.p; w.lieu = w.best.s.nom;
    const vy = q.bas + H * (w.taille === 'gros' ? .55 : .5), mouv = (u) => ({ x: q.x + (o.p.x - q.x) * (1.07 - .13 * u), y: o.p.y, z: q.z + (o.p.z - q.z) * (1.07 - .13 * u) });
    w.fn = (u) => {
      let p = mouv(u), ch = CHAMP;
      if (w.genre === 'monte') p.y = o.p.y + u * u * 5;
      if (w.genre === 'vertige') { const k = 1 + doux(u) * .28; p = { x: q.x + (o.p.x - q.x) * k * .93, y: o.p.y, z: q.z + (o.p.z - q.z) * k * .93 }; ch = 2 * Math.atan(TG / k * 1.05) * 180 / Math.PI; }
      return { position: p, visee: { x: q.x, y: vy, z: q.z }, champ: ch };
    };
    fini(); return w.fn;
  };

  /* après le rejeu, avant que le bourg se redessine : ce qu'on met devant, ce qu'il a dans le ventre */
  const habillerPlateau = (w) => {
    ranger(); if (!w.q) return; const q = w.q, P = w.oeil, H = q.haut - q.bas, dx = P.x - q.x, dz = P.z - q.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
    /* rien entre l'œil et lui que nos figurants */
    for (const h of b.habitants.concat(b.objets.filter((o) => o.genre === 'voiture'))) { const g = h.groupe.position, u = (g.x - q.x) * ux + (g.z - q.z) * uz, e = Math.abs((g.x - q.x) * uz - (g.z - q.z) * ux); if (u > q.r * .5 && u < L && e < 4 + (L - u) * .25 && !(m.contient && m.contient(h.id))) h.groupe.visible = false; }
    if (w.taille !== 'gros') { let n = 0; for (const [cote, av] of [[1, .55], [-1, .8], [1, 1.1], [-1, .3], [1, .15], [-1, 1.25]]) { if (n >= (w.taille === 'large' ? 3 : 2)) break; const x = q.x + uz * cote * (q.r + 2.2) + ux * q.r * av, z = q.z - ux * cote * (q.r + 2.2) + uz * q.r * av; if (mur(x, z) > .3 || Math.abs(x) > 58 || Math.abs(z) > 36 || (x > -30 && x < -18)) continue; const g = figurants[(n + w.rang) % 3]; g.visible = true; g.position.set(x, 2.1, z); g.rotation.y = Math.atan2(P.x - x, P.z - z); n++; } }
    if (w.sur) { const o = obj(w.sur); if (o) { const g = o.groupe; g.visible = true; g.position.set(q.x + ux * q.r * .95, q.bas + H * .5, q.z + uz * q.r * .95); g.rotation.set(0, Math.atan2(ux, uz), w.sur === 'cuillere1' ? .5 : 0); g.scale.setScalar(w.sur === 'cuillere1' ? 2.1 : 1.6); } }
  };

  /* ── la séance : des séquences bout à bout ── */
  const direct = DIRECT.slice(0, 4 - choix.length).map(([g, t], i) => ({ genre: g, carton: t, ex: choix.length ? choix[i % choix.length].x : null }));
  const plans = choix.map((c) => { const [genre, t] = PLANS[c.type]; return { genre, carton: typeof t === 'function' ? t(c.e) : t, ex: c.x, type: c.type }; });
  while (plans.length < 4) plans.push(direct.shift());
  const S = [];
  const seq = (nom, duree, d) => S.push(Object.assign({ nom, duree }, d));
  const meilleur = choix.slice().sort((p, q) => q.score - p.score)[0];
  seq('pose', 1.1, { pose: true });
  seq('salle', 3.6, { salle: true });
  seq('caisse', 3, { son: 'bg-film-caisse', carton: 'IL EST ARRIVÉ PAR LE TRAIN.', quand: .7, camera: (u) => ({ position: { x: -32 - u * 3, y: 7.5 - u * 2, z: -18 - u * 4 }, visee: { x: -40, y: 1.5, z: -30.5 }, champ: 34 }) });
  seq('annonce', 2, { son: 'bg-film-annonce', noir: 1, carton: annonce, quand: .1, milieu: true });
  const LIEUX = [['rue', 'quai', 'ouest', 'place'], ['place', 'sud', 'lavoir', 'rue'], ['usine', 'mairie', 'place', 'ouest'], ['sud', 'place', 'rue', 'quai'], ['place', 'lavoir', 'mairie', 'sud', 'rue', 'ouest'], ['place', 'mairie', 'rue', 'sud']];
  const TYPE_LIEU = { train_avale: 'quai', enseigne_cassee: 'usine', enseigne_entiere: 'usine', silo: 'usine', sur_toit: 'place', escalade: 'place' };
  const lieux = (i, type) => [...new Set([TYPE_LIEU[type], ...LIEUX[i]].filter(Boolean))];
  /* un large, un moyen, un seul très gros plan */
  const TOURS = [.5, -.6, .1, .9, -.35, 0], FORMATS = ['moyen', 'large', 'gros', 'moyen'];
  plans.forEach((p, i) => seq('plan' + (i + 1), 3.5, { son: 'bg-film-plan' + (i + 1), carton: p.carton, quand: .8, src: p.ex, genre: p.genre, ralenti: p.genre === 'chute', rang: i, taille: FORMATS[i], tour: TOURS[i], lieux: lieux(i, p.type), iciDabord: !!TYPE_LIEU[p.type], sur: p.type === 'horloge_sonne' ? 'horloge1' : null }));
  seq('gag', 3.5, { src: choix.length ? choix[choix.length - 1].x : null, rang: 4, taille: 'moyen', tour: TOURS[4], lieux: lieux(4), sur: gag[2] || null, son: 'bg-film-gag', quandSon: 1.2, carton: gag[0], sous: gag[1], quand: 1.3 });
  seq('titre', 2.5, { son: 'bg-film-titre', carton: 'PANIQUE À\nSAINT-FLOCON-SUR-LAIT', sous: degats, quand: .1, geant: true, src: meilleur && meilleur.x, rang: 5, taille: 'large', tour: TOURS[5], lieux: lieux(5) });
  seq('generique', 7, { generique: true, noir: .93 });
  seq('retour', 6, { salle: true, retour: true });
  const debut = []; let total = 0; for (const s of S) { debut.push(total); total += s.duree; }
  for (const t of ['Le Blob : lui-même', 'La cuillère : une cuillère', 'Aucun habitant n’a été digéré', 'Sel fourni par Au Bon Cornichon']) { const p = el('div', '', gen); const i = t.indexOf(':'); if (i > 0) { el('b', '', p, t.slice(0, i)); p.append(t.slice(i - 1)); } else p.textContent = t; }

  let t = 0, is = -1, sq = null, dernier = performance.now(), vivantA = dernier, photo = null, affiche = null, finie = false, camFn = null, joue = false, montre = 0, rythme = 1, cadrage = 0;

  const faireAffiche = () => BL.affiche ? BL.affiche(photo, { accroche, degats, mentions: bilan.mentions, noms: noms.slice(0, 3), graine: (bilan.volume || 0) * 31 + (bilan.avales || 0) * 7 + Math.round(bilan.duree || 0), objet: a('cuillere1') && (bilan.avales || 0) % 2 ? 'cuillere' : j.evenements.some((e) => e.type === 'enseigne_entiere') ? 'enseigne' : 'horloge' }) : null;
  const toileNormale = () => { toile.style.width = toile.style.height = ''; };
  /* entrer dans une séquence */
  const entrer = (i) => {
    is = i; sq = S[i]; joue = false; camFn = null; ranger(); if (!sq.pose) montrerBourg();
    if (sq.pose) { noir.style.opacity = 1; b.regler({ facade: 0 }); toile.style.width = '1000px'; toile.style.height = '800px'; if (!sujet) m.rejouer(null); return; }
    toileNormale();
    if (!sq.ex && !sq.src) m.rejouer(null);
    b.regler({ facade: sq.salle ? 1 : 0 });
    if (sq.salle) { m.rejouer(null); asseoir(); b.ecran(texture); if (sq.retour) ecranTitre(); else amorce(0); }
    noir.style.opacity = sq.noir || 0;
    mot.classList.remove('la'); gen.classList.toggle('la', !!sq.generique);
    for (const e of [teinte, grain, raie, ...poils]) e.hidden = !!sq.salle;
    if (sq.retour) montrer(99);
  };

  /* l'affiche : on cache le bourg, on garde la bête et l'horloge dans son ventre, puis on détoure */
  let caches = null, sujet = null;
  { let bn = -1; for (const t of Object.keys(j.extraits || {})) { const x = j.extraits[t].x; if (!x || !x.images || x.images.length < 2) continue; const q = bete(x), tout = q.pts.filter((p) => Math.hypot(p[0] - q.x, p[2] - q.z) < q.r * 1.1).length / q.pts.length, n = Math.min(1.2, (q.haut - q.bas) / q.r) * tout * tout * Math.cbrt(x.images[x.images.length >> 1].volume || 1); if (n > bn) { bn = n; sujet = x; } } }
  /* de quel côté est-il le plus large ? */
  let azimut = 0; if (sujet) { const q = bete(sujet); let large = 0; for (let a = 0; a < 3.14; a += .39) { const l = q.pts.map((p) => (p[0] - q.x) * Math.cos(a) - (p[2] - q.z) * Math.sin(a)).sort((u, v) => u - v), w = l[Math.floor(l.length * .97)] - l[Math.floor(l.length * .03)]; if (w > large) { large = w; azimut = a; } } }
  const entier = (x) => { if (!x) return false; const q = bete(x); return q.bas < 2 && q.pts.filter((p) => Math.hypot(p[0] - q.x, p[2] - q.z) < q.r * 1.1).length / q.pts.length > .8; };
  for (const w of S) if (w.src && sujet && (w.nom === 'titre' || !entier(w.src))) w.src = sujet;
  const montrerBourg = () => { if (!caches) return; for (const w of caches) w.visible = true; caches = null; if (m.salir) m.salir(); };
  const poser = () => {
    if (sujet) m.rejouer(sujet, sujet.duree * .5);
    const q = bete(sujet), H = Math.max(3, q.haut - q.bas), tg = Math.tan(20 * Math.PI / 180), h = obj('horloge1');
    cacher();
    if (h) { const g = h.groupe; g.visible = true; g.position.set(q.x + Math.sin(azimut) * q.r * .62, q.bas + H * .42, q.z + Math.cos(azimut) * q.r * .62); g.rotation.set(0, azimut, -.2); g.scale.setScalar(Math.max(1.3, H / 9)); }
    if (m.salir) m.salir();
    const d = Math.max(H / .74, q.r * 2 / (.86 * 1.25)) / (2 * tg) + q.r;
    m.vue({ position: { x: q.x + Math.sin(azimut) * d, y: q.bas + H * .16, z: q.z + Math.cos(azimut) * d }, visee: { x: q.x, y: q.bas + H * .5, z: q.z }, champ: 40 }, 0);
  };
  const cacher = () => { const h = obj('horloge1'); if (!caches) caches = []; for (const w of b.groupe.children) if (!w.isLight && w.visible && !(h && w === h.groupe)) { w.visible = false; caches.push(w); } };
  const detourer = () => {
    const c = document.createElement('canvas'); c.width = toile.width; c.height = toile.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(toile, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data, f = [d[0], d[1], d[2]]; let x0 = c.width, x1 = 0, y0 = c.height, y1 = 0;
    for (let i = 0; i < d.length; i += 4) { const e = Math.abs(d[i] - f[0]) + Math.abs(d[i + 1] - f[1]) + Math.abs(d[i + 2] - f[2]), a = borne((e - 14) / 40, 0, 1); d[i + 3] = a * 255; if (a > .5) { const px = (i / 4) % c.width, py = (i / 4 / c.width) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; } }
    if (x1 - x0 < 40 || y1 - y0 < 40) return null;
    x.putImageData(im, 0, 0); const r = document.createElement('canvas'); r.width = x1 - x0 + 1; r.height = y1 - y0 + 1; r.getContext('2d').drawImage(c, -x0, -y0); return r;
  };
  /* avant que le monstre avance : où en est le film, que rejoue-t-on, d'où regarde-t-on */
  const tourner = () => {
    const u = borne((t - debut[is]) / sq.duree, 0, 1), dt = t - debut[is];
    if (sq.pose) { poser(); return; }
    const plan = !sq.salle && !sq.generique && sq.nom !== 'annonce';
    if (plan && !camFn) camFn = sq.camera || preparer(sq, true);
    if ((sq.nom === 'salle' && dt > .25) || sq.nom === 'caisse' || sq.nom === 'annonce') { const w = S.find((w) => w.src && !w.fn); if (w) preparer(w); }
    if (sq.ex) { m.rejouer(sq.ex, sq.ex.duree * (sq.ralenti ? .15 + u * .7 : u)); habillerPlateau(sq); }
    if (sq.salle) {
      const p = SALLE;
      if (!sq.retour) { ranger(); amorce(dt); const k = doux((dt - 2.2) / 1.35), mix = (v, w) => v + (w - v) * k; /* on entre dans l'écran */ m.vue({ position: { x: 13, y: p.position.y + (8.4 - p.position.y) * k * k * k, z: mix(p.position.z, -12) }, visee: { x: 13, y: mix(p.visee.y, 8.4), z: mix(p.visee.z, -27.4) }, champ: p.champ }, 0); }
      else { const k = doux(u); m.vue({ position: { x: 13 + 3 * k, y: p.position.y - k, z: p.position.z + 1 - 2 * k }, visee: p.visee, champ: p.champ }, 0); }
      return;
    }
    if (sq.generique || sq.nom === 'annonce') return;
    m.vue(camFn(u), 0);
  };

  /* après le dessin : cartons, musique, pellicule */
  const habiller = () => {
    const dt = t - debut[is];
    if (sq.pose) { if (dt > .7 && !photo && m.pret !== false) { photo = detourer(); affiche = faireAffiche(); } return; }
    if (sq.son && !joue && dt >= (sq.quandSon || 0)) { joue = true; son(sq.son); }
    if (sq.carton && !mot.classList.contains('la') && dt >= sq.quand && dt < sq.duree - .05) { mot.textContent = ''; el('b', '', mot, sq.carton); if (sq.sous) el('i', '', mot, sq.sous); mot.className = 'cn-mot la' + (sq.milieu ? ' milieu' : '') + (sq.geant ? ' geant' : ''); }
    const k = PELLICULES[pellicule][1], n = Math.floor(t * 12);
    grain.style.opacity = .075 * k; grain.style.transform = `translate(${(n * 53) % 71 - 35}px,${(n * 37) % 67 - 33}px)`;
    raie.style.opacity = .22 * k; raie.style.transform = `translateX(${toile.clientWidth * (.18 + .6 * ((Math.floor(t / 2.7) * .618) % 1)) + Math.sin(t * 9) * 2}px)`;
    poils.forEach((p, i) => { const s = Math.floor(t * 2.5 + i * .25) * 7 + i * 13; p.hidden = !!sq.salle || i >= k * 2; p.style.transform = `translate(${(s * 97) % toile.clientWidth}px,${(s * 61) % toile.clientHeight}px) scale(${1 + s % 3})`; });
    /* la saute de la pellicule : toutes les sept secondes, l'image descend d'un cran */
    const saute = !sq.salle && k > .5 && t % 7 > 6.86; toile.style.translate = saute ? `0 ${4 * k | 0}px` : '';
  };

  /* ── on se glisse dans la boucle de la scène ── */
  const pas0 = m.pas, dessiner0 = m.dessiner;
  const avancer = () => { const n = performance.now(), d = Math.min(.25, (n - dernier) / 1000); dernier = n; vivantA = n; if (!eAff.classList.contains('la')) t += d * rythme; if (t >= total) { terminer(); return; } let i = is; while (i < S.length - 1 && t >= debut[i] + S[i].duree) i++; while (i > 0 && t < debut[i]) i--; if (i !== is) entrer(i); tourner(); };
  const casse = (e) => { console.error(e); terminer(); };
  m.pas = function (dt) { if (!finie) { try { avancer(); } catch (e) { casse(e); } } return pas0.apply(this, arguments); };
  m.dessiner = function () { if (!finie && sq && sq.pose) cacher(); const r = dessiner0.apply(this, arguments); if (!finie) { try { habiller(); if (montre && performance.now() > montre) { montre = 0; boutons.classList.remove('la'); } } catch (e) { casse(e); } } return r; };

  /* ── les commandes : invisibles, un toucher les montre ── */
  const montrer = (s) => { boutons.classList.add('la'); montre = performance.now() + s * 1000; };
  const bouton = (nom, p, f) => { const q = el('button', '', p, nom); q.type = 'button'; q.onclick = (e) => { e.stopPropagation(); f(q); }; return q; };
  const revoir = () => { eAff.classList.remove('la'); boutons.classList.remove('la'); t = debut[1]; is = 0; dernier = performance.now(); entrer(1); };
  const voirAffiche = (retour) => {
    eAff.textContent = ''; if (!affiche) affiche = faireAffiche(); if (affiche) eAff.append(affiche); const s = el('section', '', eAff);
    bouton('Enregistrer', s, (q) => { q.textContent = 'Un instant…'; BL.afficheGarder(affiche).then((r) => { q.textContent = r ? 'Enregistrée' : 'Enregistrer'; }, () => { q.textContent = 'Enregistrer'; }); });
    bouton('Revoir', s, retour.revoir); bouton(retour.nom, s, retour.fermer);
    eAff.classList.add('la'); boutons.classList.remove('la');
  };
  bouton('Passer', boutons, () => terminer());
  bouton('Revoir', boutons, revoir);
  bouton('Affiche', boutons, () => voirAffiche({ nom: 'Continuer', revoir, fermer: () => { eAff.classList.remove('la'); dernier = performance.now(); } }));
  bouton('Pellicule : ' + PELLICULES[pellicule][0], boutons, (q) => { pellicule = (pellicule + 1) % 3; q.textContent = 'Pellicule : ' + PELLICULES[pellicule][0]; montrer(5); });
  cn.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target.closest('button') || eAff.classList.contains('la')) return; if (sq && sq.generique) { t = debut[is] + sq.duree; return; } montrer(5); });

  /* ── la sortie, une seule fois ── */
  let garde = 0;
  function terminer() {
    if (finie) return; finie = true; clearInterval(garde);
    const essaie = (f) => { try { f(); } catch (e) { console.error(e); } };
    m.pas = pas0; m.dessiner = dessiner0; essaie(() => { montrerBourg(); ranger(); for (const g of figurants) b.groupe.remove(g); });
    essaie(() => { toileNormale(); toile.style.translate = ''; }); essaie(() => m.rejouer(null));
    essaie(() => { if (!affiche) affiche = faireAffiche(); b.regler({ facade: 1 }); b.ecran(texture); ecranTitre(); asseoir(); m.vue(SALLE, 1.2); });
    cn.remove(); fl.classList.remove('cine'); bl.classList.remove('seance');
    /* la séance finie, l'affiche reste à portée de main */
    if (fl !== bl && fl.isConnected) essaie(() => { const q = el('button', 'cn-revoir', fl, 'L’affiche'); q.type = 'button'; q.onclick = () => { const voile = el('div', 'cn', fl); voile.append(eAff); voirAffiche({ nom: 'Fermer', revoir: () => { voile.remove(); rejouerSeance(); q.remove(); }, fermer: () => voile.remove() }); }; });
    rendre();
  }
  const rejouerSeance = () => BL.cinema({ m, j, bourg: b, hote, bilan, fini: () => {} });
  /* si plus rien ne se dessine (scène fermée, erreur), on rend la main quand même */
  let battu = performance.now(); garde = setInterval(() => { const n = performance.now(); if (document.hidden || n - battu > 3000) vivantA = n; /* page cachée ou endormie : ce temps-là ne compte pas */ battu = n; if (!cn.isConnected || n - vivantA > 15000) terminer(); }, 1000);

  fl.querySelectorAll('.cn,.cn-revoir').forEach((e) => e.remove()); fl.append(cn); fl.classList.add('cine'); bl.classList.add('seance'); entrer(0);
  BL.seance = { get t() { return t - debut[2]; }, get plan() { return sq.nom; }, sequences: S.map((s, i) => [s.nom, +(debut[i] - debut[2]).toFixed(1), s.duree, s.carton || '', s.ex ? 'extrait' : 'direct']), aller(s) { t = debut[2] + s; let i = 0; while (i < S.length - 1 && t >= debut[i] + S[i].duree) i++; dernier = performance.now(); if (i !== is) entrer(i); }, figer(v) { rythme = v ? 0 : 1; }, finir: terminer, get affiche() { return affiche; }, get cadrage() { return Math.round(cadrage); }, get fini() { return finie; }, choix: choix.map((c) => c.type), get lieux() { return S.filter((s) => s.lieu).map((s) => s.nom + ':' + s.lieu + ':' + s.taille + ':' + Math.round((s.best.v || 0) * 100)); } };
}
})(typeof window !== 'undefined' ? window : globalThis);
