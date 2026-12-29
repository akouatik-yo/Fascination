/* Le Blob · Panique à Saint-Flocon : la scène. Le bourg (bl-bourg), le monstre (BL.monstre, ou des sphères roses en
   attendant), la partie (bl-jeu) et l'habillage : un objectif, une jauge, des bulles, « Au secours ! ». */
(function (R) {
'use strict';
const BL = R.BL = R.BL || {}; if (typeof document === 'undefined') return;
const TAU = Math.PI * 2, borne = (v, a, b) => (v < a ? a : v > b ? b : v);

/* les bruits du bourg dont les gags ont besoin */
const note = (duree, f, env) => ({ duree, variantes: 1, calcul(T, taux) { const d = T[0]; let p = 0; for (let n = 0; n < d.length; n++) { const t = n / taux; p += TAU * f(t) / taux; d[n] = env(t, p); } } });
BL.sons = Object.assign(BL.sons || {}, {
  'bl-j-sifflet': note(.55, (t) => 2100 + 60 * Math.sin(t * 190), (t, p) => .22 * Math.sin(p) * Math.min(1, t * 60, (.55 - t) * 12)),
  'bl-j-theremine': note(2.4, (t) => 440 + 130 * Math.sin(Math.min(t, 1.6) * 2.1) + 9 * Math.sin(t * 34), (t, p) => .2 * (Math.sin(p) + .2 * Math.sin(2 * p)) * Math.min(1, t * 2.5, (2.4 - t) * 1.6)),
  'bl-j-klaxon': note(.6, () => 311, (t, p) => .16 * (Math.sin(p) + .6 * Math.sin(p * 1.26) + .3 * Math.sin(p * 2)) * Math.min(1, t * 80, (.6 - t) * 14) * (t > .24 && t < .3 ? .1 : 1)),
  'bl-j-tictac': note(4, (t) => ((t * 2 | 0) % 2 ? 1500 : 2100), (t, p) => .35 * Math.sin(p) * Math.exp(-((t * 2) % 1) * 45)),
  'bl-j-midi': note(5.4, () => 523, (t, p) => .26 * (Math.sin(p) + .5 * Math.sin(p * 2.76) * Math.exp(-(t % .45) * 14)) * Math.exp(-(t % .45) * 6))
});

const CSS = `
.fl{position:absolute;inset:0;pointer-events:none;z-index:2;overflow:hidden}
.fl-capte{position:absolute;inset:0;pointer-events:auto;touch-action:none;display:none}
.bl .fl button{pointer-events:auto;font:inherit;color:inherit;border:0;cursor:pointer;touch-action:manipulation}
.fl-but{position:absolute;left:50%;top:24px;transform:translateX(-50%);white-space:nowrap;padding:7px 18px;border-radius:20px;background:#1f100ad8;box-shadow:inset 0 0 0 1px #d58f5e66,0 3px 12px #0008;font:italic 19px/1.2 Georgia,serif;transition:opacity .5s,transform .5s}
.fl-but i{font:14px "Trebuchet MS",sans-serif;font-style:normal;color:#ffc89c;margin-left:9px}
.fl-but.neuf{transform:translateX(-50%) scale(1.14)} .fl-but.fait{color:#ffd9a0;text-shadow:0 0 12px #ff9a5c}
.fl-jauge{position:absolute;left:24px;top:24px;min-width:178px;padding:7px 12px 9px;border-radius:16px;background:#1f100ad0;box-shadow:inset 0 0 0 1px #d58f5e55}
.fl-jauge b{display:block;font-size:15px} .fl-jauge span{display:block;font-size:12px;color:#f3cfb4;white-space:nowrap}
.fl-jauge u{display:block;position:relative;height:7px;margin-top:5px;border-radius:4px;background:#ffffff22;text-decoration:none}
.fl-jauge u i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:var(--gel);transition:width .8s cubic-bezier(.3,1.6,.5,1)}
.fl-jauge u em{position:absolute;top:-2px;width:2px;height:11px;background:#fbeddc88}
.fl-bulle{position:absolute;left:0;top:0;width:max-content;max-width:250px;padding:7px 14px 8px;border-radius:17px;background:#fbf3e2;color:#2a1812;font:bold 16px/1.2 "Trebuchet MS",sans-serif;text-align:center;box-shadow:0 4px 14px #0008;transition:opacity .25s,scale .25s cubic-bezier(.3,1.8,.5,1)}
.fl-bulle small{display:block;font-size:10px;font-weight:normal;letter-spacing:.06em;text-transform:uppercase;color:#8c4c3c}
.fl-bulle::after{content:"";position:absolute;left:var(--q,50%);bottom:-8px;margin-left:-8px;border:8px solid transparent;border-bottom:0;border-top-color:#fbf3e2}
.fl-bulle.recit{background:#1f100ae8;color:#fbeddc;font:italic 18px/1.25 Georgia,serif;box-shadow:inset 0 0 0 1px #d58f5e77,0 4px 14px #0008}
.fl-bulle.recit::after{display:none}
.fl-bulle.sort{opacity:0;scale:.7}
.fl-carton{z-index:3;position:absolute;inset:0;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .35s}
.fl-carton b{font:bold clamp(30px,8vh,62px)/1.15 Georgia,serif;letter-spacing:.05em;color:#fbf0d8;background:#140a10e8;padding:.35em 1em;border:2px solid #fbf0d8;outline:6px solid #140a10e8;max-width:76%;text-align:center}
.fl-carton.la{opacity:1}
.fl-panneau{position:absolute;left:0;top:0;padding:3px 9px;background:#e8d8b0;color:#4c2818;border:2px solid #6c4020;font:bold 13px/1.2 Georgia,serif;white-space:nowrap;transition:rotate .5s,translate .9s cubic-bezier(.6,0,1,1),opacity .9s}
.fl-panneau.tombe{rotate:74deg;translate:0 90px;opacity:0}
.bl .fl-sec{position:absolute;right:24px;bottom:24px;min-height:52px;padding:0 20px;border-radius:26px;background:#c8342c;box-shadow:inset 0 0 0 2px #ffd9c0,0 4px 16px #0009;font:bold 17px "Trebuchet MS",sans-serif!important}
.bl .fl-sec.retour{background:var(--gel)}
.fl-outils{position:absolute;left:24px;top:96px;display:flex;flex-direction:column;gap:6px}
.bl .fl-outils button{position:relative;width:96px;min-height:48px;border-radius:15px;background:#1f100ae0;box-shadow:inset 0 0 0 1px #d58f5e77;font-size:14px;overflow:hidden}
.bl .fl-outils button.oui{background:#c8342c;box-shadow:inset 0 0 0 2px #fff}
.fl-outils button i{position:absolute;left:0;bottom:0;height:4px;background:#ffc070}
.fl-outils button.vide{opacity:.4}
.bl .fl-passer{position:absolute;right:24px;bottom:24px;min-height:44px;padding:0 18px;border-radius:22px;background:#1f100acc;box-shadow:inset 0 0 0 1px #d58f5e77}
.fl-fin{position:absolute;inset:0;pointer-events:none}
.fl-fin svg{position:absolute;width:34px;height:74px;transition:translate 2.2s cubic-bezier(.2,.7,.3,1),opacity .8s;opacity:0}
.bl .fl-fin button{position:absolute;right:24px;bottom:24px;min-height:48px;padding:0 24px;border-radius:24px;background:var(--gel);pointer-events:auto}
@media (max-height:480px){.bl .fl-outils button{min-height:44px}.fl-but{font-size:16px;padding:5px 14px}.fl-jauge{min-width:152px;padding:5px 10px 7px}.fl-jauge b{font-size:13px}.fl-jauge span{font-size:11px}.fl-bulle{font-size:14px}.fl-bulle.recit{font-size:15px}.fl-outils{top:88px}}
`;

function ouvrir(hote) {
  const T = R.THREE, toile = hote.toile, TX = BL.jeuTextes;
  if (!document.getElementById('fl-css')) { const st = document.createElement('style'); st.id = 'fl-css'; st.textContent = CSS; document.head.append(st); }
  const el = (b, c, p, txt) => { const e = document.createElement(b); if (c) e.className = c; if (txt != null) e.textContent = txt; if (p) p.append(e); return e; };
  const fl = el('div', 'fl', toile.parentNode), capte = el('div', 'fl-capte', fl);
  const eBut = el('div', 'fl-but', fl), eJauge = el('div', 'fl-jauge', fl), jNom = el('b', '', eJauge), jComme = el('span', '', eJauge), jBarre = el('u', '', eJauge), jPlein = el('i', '', jBarre);
  for (const v of [150, 600]) el('em', '', jBarre).style.left = (Math.log(v / 30) / Math.log(1800 / 30) * 100) + '%';
  const eCarton = el('div', 'fl-carton', fl), cTexte = el('b', '', eCarton), eOutils = el('div', 'fl-outils', fl), eFin = el('div', 'fl-fin', fl);
  const ePasser = el('button', 'fl-passer', fl, 'Passer'), eSec = el('button', 'fl-sec', fl, 'Au secours !'); ePasser.type = eSec.type = 'button';
  eBut.hidden = eJauge.hidden = eSec.hidden = ePasser.hidden = eOutils.hidden = true;

  const s = { pause: false }; let ferme = false, b = null, m = null, j = null, scene3 = null, cam = null, faux = false, o3 = null;
  let tout = false, vueFx = null, tCarton = 0, tBut = 0, derniere = performance.now(), dtImage = 1 / 60, horloge = 0, outil = 'projecteur', dansCinema = false, dansSalle = false;
  const bulles = [], doigts = new Map(), jetables = [];
  const petitEcran = () => toile.clientHeight < 520;

  const monter = async () => {
    b = await BL.bourgParTranches({ qualite: petitEcran() || hote.qualite && hote.qualite() === 'eco' ? 'basse' : 'haute' }); if (ferme) return;
    const W = () => toile.clientWidth, H = () => toile.clientHeight;
    if (BL.monstre) m = BL.monstre(toile, { bourg: b, qualite: petitEcran() ? 'basse' : 'haute', volume: 40, centre: [-40, -29.5], couleur: hote.couleur() });
    else {
      faux = true; m = BL.monstreFaux({ bourg: b }); o3 = BL.outilToile ? BL.outilToile(toile) : { R: new T.WebGLRenderer({ canvas: toile, antialias: true }) };
      b.preparer(o3.R); scene3 = new T.Scene(); scene3.background = new T.Color('#171022'); scene3.add(b.groupe);
      const mat = new T.MeshPhongMaterial({ color: 0xee2d70, emissive: 0x500820, shininess: 90, transparent: true, opacity: .84 }), geo = new T.SphereGeometry(1, 28, 18); jetables.push(mat, geo);
      m.boules = [0, 1, 2].map(() => { const q = new T.Mesh(geo, mat); q.visible = false; b.groupe.add(q); return q; }); m.matiere = mat;
    }
    j = BL.jeu({ monde: b, monstre: m, graine: (Date.now() % 100000) + 1 });
    decor(); j.ecouter(effet);
    eJauge.hidden = false; ePasser.hidden = false;
    j.toucher(); BL.partie = { j, m, b, s };
  };

  /* ── les accessoires : camion du laitier, remorque à biscuits, sel, miettes, lait du nuage ── */
  let camion, remorque, pluie, tPluie = 0; const sels = new Map(), miettes = [];
  const boite = (l, h, p, c, x, y, z, par, lum) => { const q = new T.Mesh(new T.BoxGeometry(l, h, p), lum ? new T.MeshBasicMaterial({ color: c }) : new T.MeshLambertMaterial({ color: c })); q.position.set(x, y, z); q.castShadow = false; par.add(q); jetables.push(q.geometry, q.material); return q; };
  const roues = (g, l, p) => { for (const x of [-l, l]) for (const z of [-p, p]) { const q = new T.Mesh(new T.CylinderGeometry(.8, .8, .6, 12).rotateX(Math.PI / 2), new T.MeshLambertMaterial({ color: 0x1c1a20 })); q.position.set(x, .8, z); g.add(q); jetables.push(q.geometry, q.material); } };
  const decor = () => {
    camion = new T.Group(); boite(4.6, 3, 3, 0xe8f0f8, -.8, 2.6, 0, camion); boite(2, 2.2, 2.8, 0x4c78b0, 2.6, 2.2, 0, camion); boite(4.7, .5, 3.1, 0x70a8e0, -.8, 2.8, 0, camion); roues(camion, 2.2, 1.4); camion.position.set(43, 0, 18); b.groupe.add(camion);
    remorque = new T.Group(); boite(5.5, 1.2, 3.4, 0xa85c30, 0, 1.7, 0, remorque); for (let i = 0; i < 9; i++) boite(1.3, .5, 1.3, i % 2 ? 0xe0a850 : 0xc88838, (i % 3 - 1) * 1.6, 2.5 + (i % 2) * .4, (Math.floor(i / 3) - 1) * .9, remorque); boite(2.4, .25, .25, 0x2c2830, 3.8, 1.4, 0, remorque); roues(remorque, 1.8, 1.8); remorque.position.set(31.5, 0, 8); remorque.rotation.y = Math.PI / 2; b.groupe.add(remorque);
    pluie = new T.Group(); for (let i = 0; i < 70; i++) boite(.18, 1.1, .18, 0xf8f4ff, 0, 0, 0, pluie, true).userData.u = [Math.random(), Math.random(), Math.random()]; pluie.visible = false; b.groupe.add(pluie);
  };
  const majDecor = () => {
    const c = j.camion; camion.visible = true; const dx = c.x - camion.position.x, dz = c.z - camion.position.z; if (Math.hypot(dx, dz) > .02) camion.rotation.y = Math.atan2(-dz, dx); camion.position.x = c.x; camion.position.z = c.z;
    const l = j.outils.leurre; if (l) { remorque.position.x = l.x; remorque.position.z = l.z; } remorque.visible = !j.outils.leurreUse;
    for (const sel of j.outils.sels) { if (!sels.has(sel)) { const g = new T.Group(); for (let i = 1; i < sel.pts.length; i++) { const [x0, z0] = sel.pts[i - 1], [x1, z1] = sel.pts[i], L = Math.hypot(x1 - x0, z1 - z0); for (let u = 0; u < L; u += .55) { const k = u / (L || 1); boite(.55, .35, .55, u % 1.1 < .55 ? 0xffffff : 0xdce8ff, x0 + (x1 - x0) * k + (Math.random() - .5) * .5, .2, z0 + (z1 - z0) * k + (Math.random() - .5) * .5, g, true).rotation.y = Math.random() * 3; } } b.groupe.add(g); sels.set(sel, g); } }
    for (const [sel, g] of sels) { const reste = sel.fin - j.t; if (reste <= 0 || !j.outils.sels.includes(sel)) { b.groupe.remove(g); sels.delete(sel); } else g.scale.y = Math.min(1, reste / 6); }
    while (miettes.length < j.miettes.length) miettes.push(boite(1, .6, 1, 0x8c6470, 0, .4, 0, b.groupe));
    miettes.forEach((q, i) => { const d = j.miettes[i]; q.visible = !!d; if (d) q.position.set(d.x, .4, d.z); });
    pluie.visible = tPluie > horloge; if (pluie.visible) { const e = j.etat.centre; pluie.children.forEach((q) => { const u = q.userData.u; q.position.set(e.x + (u[0] - .5) * 18, 22 - ((horloge * (.9 + u[2] * .4) + u[2]) % 1) * 22, e.z + (u[1] - .5) * 14); }); }
    if (faux) { const l_ = m.morceaux; m.boules.forEach((q, i) => { const d = l_[i]; q.visible = !!d; if (!d) return; const r = BL.jeuRayon(d.volume), h = 1 + r * .16, v = Math.sin(horloge * 5 + i * 2) * .04, x = d.x, z = d.z; q.scale.set(r * (1 + v), h * (1 - v), r * (1 - v * .5)); q.position.set(x, h * .55 + j.etat.escalade * 17, z - j.etat.escalade * 5); if (j.etat.salle) { q.scale.set(4.2 * (1 + v), 2.6, 2.4); q.position.set(13 + i * 3, 3.6, -22.5); } }); if (m.brille > horloge) m.matiere.emissive.setHex(0xa02050); else m.matiere.emissive.setHex(m.propre ? 0x702838 : 0x500820); }
  };

  /* ── la caméra ── */
  const visee = { x: -30, y: 3, z: -12 }; let zoom = 1.3;
  const planVue = (x, y, z, d) => { const a = 46 * Math.PI / 180; return { position: { x, y: y + Math.sin(a) * d * 1.9, z: z + Math.cos(a) * d * 1.9 }, visee: { x, y, z }, champ: 30 }; };
  const suivre = () => !tout && petitEcran() && j.etat.V < 600;
  const camera = (dt) => {
    const e = j.etat.centre, k = 1 - Math.exp(-dt * 2.4);
    if (vueFx && horloge > vueFx.fin) { vueFx = null; if (!faux) m.vue(suivre() ? 'suivre' : 'bourg', 1.2); }
    if (!faux) { if (dansSalle) return; if (!vueFx && !!s.suit !== suivre()) { s.suit = suivre(); m.vue(s.suit ? 'suivre' : 'bourg', 1); } return; }
    const W = toile.clientWidth, H = toile.clientHeight;
    if (j.etat.salle) { const p = b.plan('salle'); if (!cam || !cam.salle) { cam = new T.PerspectiveCamera(p.champ, W / H, 1, 600); cam.salle = 1; cam.position.copy(p.position); } cam.aspect = W / H; cam.updateProjectionMatrix(); cam.position.lerp(p.position, k); cam.lookAt(p.visee); cam.updateMatrixWorld(); return; }
    const cible = vueFx ? vueFx : suivre() ? { x: borne(e.x, -44, 44), y: 1, z: borne(e.z, -24, 24), zoom: 1.8 } : { x: 0, y: 3, z: 1.5, zoom: 1 };
    const zc = vueFx ? 178 / (vueFx.recul * 3.4) : cible.zoom;
    visee.x += (cible.x - visee.x) * k; visee.y += ((cible.y || 0) - visee.y) * k; visee.z += (cible.z - visee.z) * k; zoom += (zc - zoom) * k;
    cam = b.camera(W, H, visee, zoom);
  };
  const ecran = (x, y, z) => { if (!faux) return m.ecran(x, y, z); const v = new T.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * toile.clientWidth, (1 - v.y) / 2 * toile.clientHeight]; };
  const ray = () => (s.ray = s.ray || new T.Raycaster());
  const sol = (px, py) => { const r = toile.getBoundingClientRect(); if (!faux) return m.sol(px - r.left, py - r.top); const q = ray(); q.setFromCamera(new T.Vector2((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2), cam); const u = -q.ray.origin.y / q.ray.direction.y; return { x: q.ray.origin.x + q.ray.direction.x * u, z: q.ray.origin.z + q.ray.direction.z * u }; };

  /* ── les effets du jeu ── */
  const effet = (e) => {
    if (e.genre === 'salle') { dansSalle = true; vueFx = null; if (!faux) { /* il va s'asseoir au fond : on regarde le film par-dessus lui */ if (m.gelee) m.gelee().placer(13, -10); m.vue('salle', 2); } }
    else if (e.genre === 'objectif') { eBut.hidden = false; eBut.classList.remove('fait'); eBut.classList.add('neuf'); tBut = horloge + .6; ePasser.hidden = true; eSec.hidden = false; }
    else if (e.genre === 'reussi') eBut.classList.add('fait');
    else if (e.genre === 'bulle') bulle(e);
    else if (e.genre === 'carton') { cTexte.textContent = e.texte; eCarton.classList.add('la'); tCarton = horloge + e.duree; }
    else if (e.genre === 'son') hote.son(e.nom, e.p);
    else if (e.genre === 'vue') { if (dansCinema) return; vueFx = { x: e.x, y: e.y, z: e.z, recul: e.recul, fin: horloge + e.duree }; if (!faux) m.vue(planVue(e.x, e.y, e.z, e.recul), .9); }
    else if (e.genre === 'panneau') panneau(e.texte);
    else if (e.genre === 'pluie') tPluie = horloge + e.duree;
    else if (e.genre === 'brille' && faux) m.brille = horloge + e.duree;
    else if (e.genre === 'propre' && faux) m.propre = true;
    else if (e.genre === 'fin') { eSec.hidden = true; eBut.hidden = true; eOutils.hidden = true; capte.style.display = 'none'; setTimeout(() => { if (!ferme) finir(e.bilan); }, 6500); }
  };
  const bulle = (e) => {
    const d = el('div', 'fl-bulle' + (e.qui ? '' : ' recit') + ' sort', fl);
    if (e.qui) el('small', '', d, TX.noms[e.qui]); d.append(document.createTextNode(e.texte));
    while (bulles.length > 2) bulles.shift().d.remove();
    bulles.push({ d, e, fin: horloge + e.duree, ou: e.ou, suit: e.ou && e.ou.suit }); setTimeout(() => d.classList.remove('sort'), 20);
  };
  const placer = () => {
    const W = toile.clientWidth, H = toile.clientHeight;
    for (let i = bulles.length - 1; i >= 0; i--) {
      const q = bulles[i]; if (horloge > q.fin) { q.d.classList.add('sort'); if (horloge > q.fin + .3) { q.d.remove(); bulles.splice(i, 1); } continue; }
      const w = q.d.offsetWidth, h = q.d.offsetHeight; let x, y, px = null;
      if (q.ou && q.e.qui !== null) { let o = q.ou; if (q.suit) { const hab = b.habitants.find((k) => k.id === q.suit); if (hab) o = { x: hab.groupe.position.x, y: hab.groupe.position.y + 3, z: hab.groupe.position.z }; } [px, y] = ecran(o.x, o.y, o.z); x = px - w / 2; y -= h + 12; }
      else { x = (W - w) / 2; y = H - 88 - h - (bulles.length - 1 - i) * (h + 6); }
      x = borne(x, 24, W - w - 82); y = borne(y, 66, H - h - 84);
      for (const d of doigts.values()) if (d.x > x - 60 && d.x < x + w + 60 && d.y > y - 50 && d.y < y + h + 90) y = d.y - h - 120 > 66 ? d.y - h - 120 : Math.min(d.y + 100, H - h - 84);
      q.d.style.transform = `translate(${x | 0}px,${y | 0}px)`; if (px != null) q.d.style.setProperty('--q', borne(px - x, 16, w - 16) + 'px');
    }
  };
  /* le panneau des silos */
  let ePan = null;
  const panneau = (texte) => { if (!ePan) ePan = el('div', 'fl-panneau', fl); if (texte) ePan.textContent = texte; else { ePan.classList.add('tombe'); } };

  const jauge = () => {
    const e = j.etat; let comme = TX.jauge[0][1]; for (const [v, n] of TX.jauge) if (e.V >= v) comme = n;
    const t = TX.crans[e.cran] + ' · ' + Math.round(e.V) + ' cm³'; if (jNom.textContent !== t) { jNom.textContent = t; jComme.textContent = 'gros comme ' + comme; jPlein.style.width = borne(Math.log(e.V / 30) / Math.log(60) * 100, 4, 100) + '%'; }
    const c = j.but(), txt = c.texte + (c.total > 1 ? '|' + c.n + ' / ' + c.total : ''); if (eBut.dataset.t !== txt) { eBut.dataset.t = txt; eBut.textContent = c.texte; if (c.total > 1) el('i', '', eBut, c.n + ' / ' + c.total); }
  };

  /* ── « Au secours ! » ── */
  const OUTILS = [['projecteur', 'Projecteur'], ['volets', 'Volets'], ['sel', 'Sel'], ['leurre', 'Biscuits']], boutons = {};
  for (const [id, nom] of OUTILS) { const q = el('button', '', eOutils, nom); q.type = 'button'; el('i', '', q); q.onclick = () => choisir(id, true); boutons[id] = q; }
  const AIDE = { projecteur: 'Glisse : il fuit la lumière.', volets: 'Touche une maison.', sel: 'Trace une ligne de sel.', leurre: 'Traîne la remorque : appâte-le.' };
  const choisir = (id, dire) => { outil = id; for (const k in boutons) boutons[k].classList.toggle('oui', k === id); if (dire) hote.message(AIDE[id]); };
  const majOutils = () => {
    const o = j.outils, k = (id, v, vide) => { boutons[id].lastChild.style.width = borne(v, 0, 1) * 100 + '%'; boutons[id].classList.toggle('vide', !!vide); };
    k('projecteur', o.repos > j.t ? (o.repos - j.t) / 3 : o.chaud / 8, o.repos > j.t); k('volets', 0); const n = o.sels.filter((q) => !q.mairie && q.fin > j.t).length; k('sel', (3 - n) / 3, n >= 3); k('leurre', 0, o.leurreUse);
  };
  eSec.onclick = () => {
    if (!j) return; const oui = !j.secours(); j.secours(oui); eSec.textContent = oui ? 'Revenir au monstre' : 'Au secours !'; eSec.classList.toggle('retour', oui); eOutils.hidden = !oui; capte.style.display = oui ? 'block' : 'none'; if (oui) { choisir(outil); hote.message(AIDE[outil]); tout = true; if (!faux) { m.doigts = false; m.vue('bourg', .8); s.suit = false; } } else { tout = false; if (!faux) m.doigts = true; doigts.clear(); trace = null; } hote.actualiser();
  };
  ePasser.onclick = () => { j.passer(); ePasser.hidden = true; };
  let trace = null;
  const outilA = (p, type) => {
    const q = sol(p.clientX, p.clientY);
    if (outil === 'projecteur') { if (type === 'fin') j.projecteur(null); else j.projecteur(q); }
    else if (outil === 'leurre') { if (type !== 'fin') j.leurre(q.x, q.z); }
    else if (outil === 'sel') { if (type === 'debut') trace = [[q.x, q.z]]; else if (trace) { const d = trace[trace.length - 1]; if (Math.hypot(q.x - d[0], q.z - d[1]) > 1.2) trace.push([q.x, q.z]); if (type === 'fin') { j.sel(trace); trace = null; } } }
    else if (type === 'debut') { let best = null, bd = 6; for (const so of b.solides) { if (so.genre !== 'boite' || so.volet || !so.qui || so.qui === 'pont') continue; const d = Math.hypot(Math.max(0, Math.abs(q.x - so.x) - so.l / 2), Math.max(0, Math.abs(q.z - so.z) - so.p / 2)); if (d < bd) { bd = d; best = so.qui; } } if (best && !j.volet(best)) hote.message('Les volets soufflent un peu.'); }
  };
  capte.addEventListener('pointerdown', (e) => { if (!j) return; capte.setPointerCapture(e.pointerId); doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); outilA(e, 'debut'); });
  capte.addEventListener('pointermove', (e) => { if (!doigts.has(e.pointerId)) return; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); outilA(e, 'bouge'); });
  const leve = (e) => { if (doigts.delete(e.pointerId) && j && j.secours()) outilA(e, 'fin'); };
  capte.addEventListener('pointerup', leve); capte.addEventListener('pointercancel', leve);

  /* les doigts sur le monstre : la gelée a les siens ; les sphères, ceux-ci */
  const pose = (e) => { if (!j) return; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); j.toucher(); };
  const glisse = (e) => { const d = doigts.get(e.pointerId); if (!d || !j) return; d.x = e.clientX; d.y = e.clientY; j.toucher(); };
  const lache = (e) => { doigts.delete(e.pointerId); };
  const ecoutes = [['pointerdown', pose], ['pointermove', glisse], ['pointerup', lache], ['pointercancel', lache]]; for (const [n, f] of ecoutes) toile.addEventListener(n, f);

  /* ── la fin : la petite cuillère, puis cent (la bande-annonce, si bl-cinema est là, passe d'abord) ── */
  const CUILLERE = '<ellipse cx="17" cy="17" rx="12" ry="16" fill="#e8ecf8" stroke="#6c7488" stroke-width="2"/><ellipse cx="14" cy="13" rx="5" ry="8" fill="#fff"/><path d="M15 32h4l2 36a4 4 0 0 1-8 0z" fill="#c8d0e0" stroke="#6c7488" stroke-width="2"/>';
  const finir = (bilan) => {
    const rideau = () => {
      if (ferme) return; const W = toile.clientWidth, H = toile.clientHeight;
      for (let i = 0; i < 46; i++) { const a = i === 0 ? Math.PI * .5 : i * 2.4, x = W / 2 + Math.cos(a) * W * (.2 + (i % 7) * .045), y = H / 2 + Math.abs(Math.sin(a)) * H * (.14 + (i % 5) * .07); const d = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); d.setAttribute('viewBox', '0 0 34 74'); d.innerHTML = CUILLERE; d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.translate = (Math.cos(a) * W * .6) + 'px ' + (H * .5) + 'px'; d.style.rotate = (-Math.cos(a) * 40) + 'deg'; eFin.append(d); setTimeout(() => { d.style.opacity = 1; d.style.translate = '0px 0px'; }, i === 0 ? 100 : 2400 + i * 70); }
      setTimeout(() => { if (ferme) return; bulle({ qui: null, texte: TX.gags.cuilleres[1], duree: 4 }); const r = el('button', '', eFin, 'Rejouer'); r.type = 'button'; r.onclick = () => hote.scene('saint-flocon'); }, 4200);
    };
    if (BL.cinema) { dansCinema = true; BL.cinema({ m, j, bourg: b, hote, bilan, fini: () => { dansCinema = false; rideau(); } });
      /* la séance reste au plan tant que le bourg est là */
      BL.rejouerSeance = () => { if (dansCinema) return; dansCinema = true; BL.cinema({ m, j, bourg: b, hote, bilan, fini: () => { dansCinema = false; } }); };
      if (R.MENU) R.MENU.reussir('saint-flocon'); } else rideau();
  };

  /* ── chaque image ── */
  s.pas = (dt) => {
    if (!j) return; dtImage = s.pause ? 0 : dt; horloge += dtImage;
    if (faux) { const W = toile.clientWidth, H = toile.clientHeight, q = o3.R, pr = Math.min(R.devicePixelRatio || 1, petitEcran() ? 1.25 : 1); if (s.W !== W || s.H !== H) { s.W = W; s.H = H; q.setPixelRatio(pr); q.setSize(W, H, false); } }
    if (!dtImage) return;
    j.pas(dtImage);
    if (faux && !j.secours() && cam) { for (const d of doigts.values()) { const q = sol(d.x, d.y); if (Math.abs(q.x) < 62 && Math.abs(q.z) < 40) m.attirer(q.x, 1, q.z, 1); } }
    camera(dtImage); m.pas(dtImage); majDecor();
    if (faux) b.ajourer(j.etat.salle ? [] : m.morceaux.map((q) => ({ x: q.x, y: 2 + j.etat.escalade * 17, z: q.z, r: BL.jeuRayon(q.volume) * .8 })));
    jauge(); if (tCarton && horloge > tCarton) { eCarton.classList.remove('la'); tCarton = 0; } if (tBut && horloge > tBut) { eBut.classList.remove('neuf'); tBut = 0; }
    if (j.secours()) majOutils();
  };
  s.dessiner = () => {
    if (!j) return false;
    let ok = true;
    if (faux) { if (!cam) return false; const q = o3.R, avant = q.outputColorSpace; q.outputColorSpace = T.SRGBColorSpace; q.setRenderTarget(null); q.render(scene3, cam); q.outputColorSpace = avant; }
    else { m.dt = dtImage || 1 / 60; ok = m.dessiner(); }
    placer(); if (ePan) { const [x, y] = ecran(55.5, 24, -21); ePan.style.left = borne(x - 40, 24, toile.clientWidth - 140) + 'px'; ePan.style.top = borne(y, 66, toile.clientHeight - 90) + 'px'; }
    return ok;
  };
  s.stopper = (oui) => { if (m && m.stopper) m.stopper(oui); };
  s.boutons = [
    { nom: 'Tout le bourg', icone: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" d="M3 11l5-5 4 4 3-3 6 5v7H3zM8 19v-4h3v4"/></svg>', oui: () => tout, f: () => { tout = !tout; if (j && !faux) { s.suit = false; m.vue('bourg', 1); } hote.actualiser(); }, si: () => petitEcran() },
      ];
  /* page cachée : la gelée, qui vit dans son travailleur, doit s'arrêter aussi */
  s.veille = (cache) => { if (m && m.stopper) m.stopper(cache || s.pause); };
  s.fermer = () => { BL.rejouerSeance = null; ferme = true; fl.remove(); for (const [n, f] of ecoutes) toile.removeEventListener(n, f); if (m && m.liberer) m.liberer(); for (const q of jetables) q.dispose(); if (o3) { o3.R.resetState(); o3.R.setPixelRatio(1); } R.VOYAGES_PREPARE = null; };
  monter().catch((e) => { console.error(e); hote.message('Le bourg boude : ' + e.message, 12); });
  return s;
}

/* sans la partie (bl-jeu), la scène ne se propose pas */
if (BL.jeu) (BL.scenes = BL.scenes || []).push({ id: 'saint-flocon', nom: 'Panique à Saint-Flocon', court: 'Saint-Flocon', phrase: 'Il est arrivé par le train.', outils: [], ouvrir });
})(typeof window !== 'undefined' ? window : globalThis);
