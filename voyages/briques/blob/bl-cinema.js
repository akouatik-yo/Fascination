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

  /* ── les caméras ── */
  const asp = () => toile.clientWidth / Math.max(1, toile.clientHeight);
  /* la bête dans une image d'extrait, ou en direct : centre, demi-largeur, hauteur */
  const bete = (x) => {
    if (x) { const im = x.images[x.images.length >> 1], P = im.P, pts = [], cases = new Map(); for (let i = 0; i < im.n; i += 4) { const p = [P[i * 3] / 500, P[i * 3 + 1] / 500, P[i * 3 + 2] / 500]; pts.push(p); const k = Math.floor(p[0] / 4) + ',' + Math.floor(p[2] / 4); cases.set(k, (cases.get(k) || 0) + 1); }
      /* là où il y en a le plus (ses voisines comprises) */
      let best = null, bn = 0; for (const k of cases.keys()) { const [a, c] = k.split(',').map(Number); let n = 0; for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) n += cases.get((a + u) + ',' + (c + w)) || 0; if (n > bn) { bn = n; best = [a * 4 + 2, c * 4 + 2]; } }
      const coeur = pts.filter((p) => Math.hypot(p[0] - best[0], p[2] - best[1]) < 10), l = coeur.length || 1, cx = coeur.reduce((v, p) => v + p[0], 0) / l, cz = coeur.reduce((v, p) => v + p[2], 0) / l, D = coeur.map((p) => Math.hypot(p[0] - cx, p[2] - cz)).sort((u, v) => u - v), Y = coeur.map((p) => p[1]).sort((u, v) => u - v);
      return { x: cx, z: cz, bas: Y[Math.floor(l * .03)] || 0, haut: (Y[Math.floor((l - 1) * .98)] || 4) + .5, r: borne(D[Math.floor(l * .7)] || 3, 2.4, 8), pts }; }
    const r = m.rayon || rayon(m.volume); return { x: m.centre.x, z: m.centre.z, bas: 0, haut: Math.max(2.5, m.sommet || r), r };
  };
  const objetDans = (x, id) => { const i = b.objets.findIndex((w) => w.id === id); if (i < 0 || !x) return null; const im = x.images[x.images.length >> 1], O = im.O; if (!O[i * 8 + 7]) return null; const q = { x: O[i * 8] / 250, y: O[i * 8 + 1] / 250, z: O[i * 8 + 2] / 250 }, c = bete(x); return Math.hypot(q.x - c.x, q.z - c.z) < c.r * 2.5 ? { x: q.x, z: q.z, bas: Math.max(0, q.y - 3), haut: q.y + 3, r: 4.5, pts: c.pts } : null; };
  /* la vue : quelle part de la bête voit-on d'ici ? (les murs, et ce qui stationne devant) */
  const gene = () => b.objets.concat(b.habitants).filter((w) => w.groupe.visible && w.taille && w.taille[1] > 1.5 && !(m.contient && m.contient(w.id))).map((w) => ({ x: w.groupe.position.x, z: w.groupe.position.z, r: Math.max(w.taille[0], w.taille[2]) * .5, h: w.groupe.position.y + w.taille[1] / 2 })).concat(j.camion ? [{ x: j.camion.x, z: j.camion.z, r: 3.5, h: 4.5 }] : []);
  const mur = (x, z) => (m.hauteur && Math.abs(x) < 60 && Math.abs(z) < 37.5 ? m.hauteur(x, z) : 0);
  const vue = (px, py, pz, q, an, obstacles) => {
    for (const [dx, dz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { const h = mur(px + dx, pz + dz); if (h > .3 && py < h + 1.5) return 0; }
    let n = 0;
    for (const k of [-.75, 0, .75]) for (const hh of [.18, .55, .9]) {
      const tx = q.x + Math.cos(an) * k * q.r, ty = q.bas + (q.haut - q.bas) * hh, tz = q.z - Math.sin(an) * k * q.r, d = Math.hypot(tx - px, tz - pz), pas = Math.min(.04, .8 / (d || 1));
      let ok = true;
      for (let u = .02; u < 1 && ok; u += pas) { if (d * (1 - u) < q.r * .45) break; const X = px + (tx - px) * u, Y = py + (ty - py) * u, Z = pz + (tz - pz) * u, h = mur(X, Z); if (h > .3 && Y < h + .5) ok = false; else for (const w of obstacles) if (Y < w.h && Math.hypot(X - w.x, Z - w.z) < w.r && Math.hypot(w.x - q.x, w.z - q.z) > q.r * .8) { ok = false; break; } }
      if (ok) n++;
    }
    return n / 9;
  };
  const FRONT = [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.57, -1.57, 2, -2, 2.4, -2.4, 2.8, -2.8, 3.14];
  const rc = new T.Raycaster(), v0 = new T.Vector3(), v1 = new T.Vector3(); rc.layers.enableAll();
  let decors = null;
  const vraie = (px, py, pz, q, an, ks = [-.7, 0, .7], hs = [.3, .85]) => {
    if (!decors) { decors = []; b.groupe.updateMatrixWorld(true); b.groupe.traverse((w) => { if (w.isMesh && w.material && !w.material.transparent && w.material.blending === T.NormalBlending) { let v = w; while (v && v.visible) v = v.parent; if (!v) decors.push(w); } }); }
    for (const w of decors) if (w.isInstancedMesh) w.boundingSphere = null;
    let n = 0;
    for (const k of ks) for (const hh of hs) {
      v0.set(px, py, pz); v1.set(q.x + Math.cos(an) * k * q.r, q.bas + (q.haut - q.bas) * hh, q.z - Math.sin(an) * k * q.r).sub(v0); const d = v1.length(); rc.set(v0, v1.divideScalar(d)); rc.near = .5; rc.far = Math.max(1, d - q.r * .9);
      if (!rc.intersectObjects(decors, false).length) n++;
    }
    return n / (ks.length * hs.length);
  };
  const dedans = (x, y, z, q) => !!q.pts && q.pts.some((p) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) < 2.5);
  /* le plus bas possible, et de face si la rue le permet : on ne monte que pour voir */
  const chercher = (q, d, angles, ...fin) => {
    const grille = fin.length ? fin : [[-.7, -.25, .25, .7], [.3, .6, .85]];
    const ob = gene(), ys = [1.4, 2 + (q.haut - q.bas) * .45, q.haut + 2, q.haut + 7, q.haut + 13, q.haut + 22], c = [];
    for (let i = 0; i < ys.length; i++) for (const k of [1, .8, 1.25]) for (let a = 0; a < angles.length; a++) {
      const an = angles[a], D = d * k, x = q.x + Math.sin(an) * D, z = q.z + Math.cos(an) * D; if (dedans(x, ys[i], z, q)) continue;
      const v = vue(x, ys[i], z, q, an, ob); if (v > .3) c.push({ a: an, y: ys[i], d: D, n: v - i * .09 - a * .006 - Math.abs(k - 1) * .2 });
    }
    c.sort((u, v) => v.n - u.n);
    let best = c[0] || { a: angles[0], y: q.haut + 22, d }, bn = -1e9;
    for (const w of c.slice(0, 16)) { const v = vraie(q.x + Math.sin(w.a) * w.d, w.y, q.z + Math.cos(w.a) * w.d, q, w.a, ...grille), n = v + w.n * .25; if (n > bn) { bn = n; best = w; } if (v > (fin.length ? .93 : .85)) return w; }
    return best;
  };
  /* prépare un plan : on choisit l'angle une fois, la caméra glisse ensuite ; grand angle et de près : il est énorme */
  const cadrer = (genre, q, tour = 0) => {
    const h = Math.max(2.5, q.haut - q.bas), champ = 46, tg = Math.tan(champ * Math.PI / 360);
    const dist = (part) => Math.max(h / part, q.r * 2 / (part * 1.2 * asp())) / (2 * tg) + q.r * .8;
    const cam = (an, d, y, vy, ch = champ, dx = 0) => ({ position: { x: q.x + Math.sin(an) * d + Math.cos(an) * dx, y, z: q.z + Math.cos(an) * d - Math.sin(an) * dx }, visee: { x: q.x + Math.cos(an) * dx, y: vy, z: q.z - Math.sin(an) * dx }, champ: ch });
    if (genre === 'dessus') return (u) => cam(0, q.r * 1.1 + 5, q.haut + q.r * 2.6 + 14 - u * 5, 0, 38);
    if (genre === 'survol') return (u) => ({ position: { x: -34 + u * 30, y: 17 - u * 4, z: 46 }, visee: { x: -14 + u * 18, y: 4, z: -8 }, champ: 36 });
    const part = { gros: .8, macro: .8, bas: .72, rails: .75, ras: .75, face: .75, chute: .7, monte: .7, vertige: .75, passe: .7 }[genre] || .75;
    const s = chercher(q, dist(part), genre === 'rails' ? [1.2, -1.2, 1.57, -1.57, .8, -.8, .4, -.4, 0] : FRONT.map((a) => a + tour));
    const d = s.d, y = s.y, an = s.a, vy = q.bas + h * .55;
    if (genre === 'monte') return (u) => cam(an, d * (1.08 - .12 * u), y + u * u * 6, vy - h * .15 + u * h * .3);
    if (genre === 'vertige') return (u) => { const k = 1 + doux(u) * .35; return cam(an, d * k, y + doux(u), vy, 2 * Math.atan(tg / k * 1.02) * 180 / Math.PI); };
    if (genre === 'passe') return (u) => cam(an, d, y, vy, champ, (u - .5) * q.r);
    if (genre === 'rails') return (u) => cam(an + (u - .5) * .2, d * (1.1 - .18 * u), y, vy);
    return (u) => cam(an + (u - .5) * .18, d * (1.12 - .2 * u), y, vy);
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
  plans.forEach((p, i) => seq('plan' + (i + 1), 3.5, { son: 'bg-film-plan' + (i + 1), carton: p.carton, quand: .8, ex: p.ex, genre: p.genre, ralenti: p.genre === 'chute', tour: [0, .8, -.8, 1.5][i], sur: p.type === 'horloge_sonne' ? 'horloge1' : null }));
  seq('gag', 3.5, { ex: choix.length ? choix[choix.length - 1].x : null, tour: -1.2, son: 'bg-film-gag', quandSon: 1.2, carton: gag[0], sous: gag[1], quand: 1.3, gag: gag[2] || true });
  seq('titre', 2.5, { son: 'bg-film-titre', carton: 'PANIQUE À\nSAINT-FLOCON-SUR-LAIT', sous: degats, quand: .1, geant: true, genre: 'bas', ex: meilleur && meilleur.x, tour: .4 });
  seq('generique', 7, { generique: true, noir: .78 });
  seq('retour', 6, { salle: true, retour: true });
  const debut = []; let total = 0; for (const s of S) { debut.push(total); total += s.duree; }
  for (const t of ['Le Blob : lui-même', 'La cuillère : une cuillère', 'Aucun habitant n’a été digéré', 'Sel fourni par Au Bon Cornichon']) { const p = el('div', '', gen); const i = t.indexOf(':'); if (i > 0) { el('b', '', p, t.slice(0, i)); p.append(t.slice(i - 1)); } else p.textContent = t; }

  let t = 0, is = -1, sq = null, dernier = performance.now(), vivantA = dernier, photo = null, affiche = null, finie = false, camFn = null, joue = false, montre = 0, rythme = 1, cadrage = 0;

  const faireAffiche = () => BL.affiche ? BL.affiche(photo, { accroche, degats, mentions: bilan.mentions, noms: noms.slice(0, 3) }) : null;
  const toileNormale = () => { toile.style.width = toile.style.height = ''; };
  /* entrer dans une séquence */
  const entrer = (i) => {
    is = i; sq = S[i]; joue = false; camFn = null;
    if (sq.pose) { noir.style.opacity = 1; b.regler({ facade: 0 }); /* la toile à la taille de l'affiche, derrière le noir */ toile.style.width = '900px'; toile.style.height = '1280px';
      if (meilleur) m.rejouer(meilleur.x, meilleur.x.duree * .45); else m.rejouer(null); return; }
    toileNormale();
    if (!sq.ex) m.rejouer(null);
    b.regler({ facade: sq.salle ? 1 : 0 });
    if (sq.salle) { m.rejouer(null); asseoir(); b.ecran(texture); if (sq.retour) ecranTitre(); else amorce(0); }
    noir.style.opacity = sq.noir || 0;
    mot.classList.remove('la'); gen.classList.toggle('la', !!sq.generique);
    for (const e of [teinte, grain, raie, ...poils]) e.hidden = !!sq.salle;
    if (sq.retour) montrer(99);
  };

  const preparer = (w) => {
    if (w.fn) return w.fn; const t0 = performance.now(), id = typeof w.gag === 'string' ? w.gag : w.sur, o1 = id && w.ex ? objetDans(w.ex, id) : null;
    /* le décor dans l'état de l'extrait, le temps de choisir */
    if (w.ex) { m.rejouer(w.ex, w.ex.duree * .5); b.pas(0); }
    w.fn = w.camera || (o1 ? cadrer('macro', o1, w.tour) : cadrer(w.gag ? 'face' : w.genre, bete(w.ex), w.tour)); if (w.ex) { m.rejouer(null); b.pas(0); } cadrage = Math.max(cadrage, performance.now() - t0); return w.fn;
  };
  /* avant que le monstre avance : où en est le film, que rejoue-t-on, d'où regarde-t-on */
  const tourner = () => {
    const u = borne((t - debut[is]) / sq.duree, 0, 1), dt = t - debut[is];
    if (sq.pose) { if (!camFn) { if (meilleur) { m.rejouer(meilleur.x, meilleur.x.duree * .45); b.pas(0); } const q = bete(meilleur && meilleur.x), h = Math.max(3, q.haut - q.bas), tg = Math.tan(24 * Math.PI / 180), s = chercher(q, q.r * 2 / (.95 * .703 * 2 * tg) + q.r * .6, FRONT, [-.8, -.4, 0, .4, .8], [.25, .55, .9]);
        camFn = () => ({ position: { x: q.x + Math.sin(s.a) * s.d, y: s.y, z: q.z + Math.cos(s.a) * s.d }, visee: { x: q.x, y: q.bas + h * .55 + s.d * tg * .3, z: q.z }, champ: 48 }); }
      if (meilleur) m.rejouer(meilleur.x, meilleur.x.duree * .45); const c = camFn(); m.vue(c, 0);
      /* sur l'affiche, personne ne pose devant lui */
      const q = c.visee, P = c.position, D = Math.hypot(q.x - P.x, q.z - P.z); for (const w of b.habitants.concat(b.objets.filter((w) => w.genre === 'voiture'))) { const g = w.groupe.position, dx = g.x - P.x, dz = g.z - P.z, u = (dx * (q.x - P.x) + dz * (q.z - P.z)) / D, e = Math.abs(dx * (q.z - P.z) - dz * (q.x - P.x)) / D; if (u > 0 && u < D - 2 && e < 3 + u * .35 && !(m.contient && m.contient(w.id))) w.groupe.visible = false; } return; }
    if (!camFn && !sq.salle && !sq.generique && sq.nom !== 'annonce' && !sq.pose) camFn = preparer(sq);
    if (sq.ex) m.rejouer(sq.ex, sq.ex.duree * (sq.ralenti ? .15 + u * .7 : u));
    if (sq.salle) {
      const p = SALLE;
      if (!sq.retour) { const w = S.find((w) => w.ex && !w.fn); if (w && dt > .3) preparer(w); amorce(dt); const k = doux((dt - 2.2) / 1.35), mix = (v, w) => v + (w - v) * k; /* on entre dans l'écran */ m.vue({ position: { x: 13, y: p.position.y + (8.4 - p.position.y) * k * k * k, z: mix(p.position.z, -12) }, visee: { x: 13, y: mix(p.visee.y, 8.4), z: mix(p.visee.z, -27.4) }, champ: p.champ }, 0); }
      else { const k = doux(u); m.vue({ position: { x: 13 + 3 * k, y: p.position.y - k, z: p.position.z + 1 - 2 * k }, visee: p.visee, champ: p.champ }, 0); }
      return;
    }
    if (sq.generique || sq.nom === 'annonce') return;
    m.vue(camFn(u), 0);
  };

  /* après le dessin : cartons, musique, pellicule */
  const habiller = () => {
    const dt = t - debut[is];
    if (sq.pose) { if (dt > .7 && !photo && m.pret !== false) { photo = document.createElement('canvas'); photo.width = toile.width; photo.height = toile.height; photo.getContext('2d').drawImage(toile, 0, 0); affiche = faireAffiche(); } return; }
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
  const ajourer0 = b.ajourer; b.ajourer = () => ajourer0.call(b, null); b.ajourer(); if (m.salir) m.salir();
  const pas0 = m.pas, dessiner0 = m.dessiner;
  const avancer = () => { const n = performance.now(), d = Math.min(.25, (n - dernier) / 1000); dernier = n; vivantA = n; if (!eAff.classList.contains('la')) t += d * rythme; if (t >= total) { terminer(); return; } let i = is; while (i < S.length - 1 && t >= debut[i] + S[i].duree) i++; while (i > 0 && t < debut[i]) i--; if (i !== is) entrer(i); tourner(); };
  const casse = (e) => { console.error(e); terminer(); };
  m.pas = function (dt) { if (!finie) { try { avancer(); } catch (e) { casse(e); } } return pas0.apply(this, arguments); };
  m.dessiner = function () { const r = dessiner0.apply(this, arguments); if (!finie) { try { habiller(); if (montre && performance.now() > montre) { montre = 0; boutons.classList.remove('la'); } } catch (e) { casse(e); } } return r; };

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
    m.pas = pas0; m.dessiner = dessiner0; b.ajourer = ajourer0;
    essaie(() => { toileNormale(); toile.style.translate = ''; }); essaie(() => m.rejouer(null));
    essaie(() => { if (!affiche) affiche = faireAffiche(); b.regler({ facade: 1 }); b.ecran(texture); ecranTitre(); asseoir(); m.vue(SALLE, 1.2); });
    cn.remove(); fl.classList.remove('cine'); bl.classList.remove('seance');
    /* la séance finie, l'affiche reste à portée de main */
    if (fl !== bl && fl.isConnected) essaie(() => { const q = el('button', 'cn-revoir', fl, 'L’affiche'); q.type = 'button'; q.onclick = () => { const voile = el('div', 'cn', fl); voile.append(eAff); voirAffiche({ nom: 'Fermer', revoir: () => { voile.remove(); rejouerSeance(); q.remove(); }, fermer: () => voile.remove() }); }; });
    rendre();
  }
  const rejouerSeance = () => BL.cinema({ m, j, bourg: b, hote, bilan, fini: () => {} });
  /* si plus rien ne se dessine (scène fermée, erreur), on rend la main quand même */
  garde = setInterval(() => { if (!cn.isConnected || (!document.hidden && performance.now() - vivantA > 15000)) terminer(); }, 1000);

  fl.querySelectorAll('.cn,.cn-revoir').forEach((e) => e.remove()); fl.append(cn); fl.classList.add('cine'); bl.classList.add('seance'); entrer(0);
  BL.seance = { get t() { return t - debut[2]; }, get plan() { return sq.nom; }, sequences: S.map((s, i) => [s.nom, +(debut[i] - debut[2]).toFixed(1), s.duree, s.carton || '', s.ex ? 'extrait' : 'direct']), aller(s) { t = debut[2] + s; let i = 0; while (i < S.length - 1 && t >= debut[i] + S[i].duree) i++; dernier = performance.now(); if (i !== is) entrer(i); }, figer(v) { rythme = v ? 0 : 1; }, finir: terminer, get affiche() { return affiche; }, get cadrage() { return Math.round(cadrage); }, get fini() { return finie; }, choix: choix.map((c) => c.type) };
}
})(typeof window !== 'undefined' ? window : globalThis);
