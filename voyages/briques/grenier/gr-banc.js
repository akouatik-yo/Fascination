/* La Compagnie du Grenier · le banc d'essai : une planche au sol, une locomotive assemblée, une mesure, on la regarde passer,
   puis deux colonnes comparées à l'essai d'avant. À côté, la chaudière ouverte en coupe.
   GR.banc.mesurer(assemblage, mesure, wagons) → { valeur, v, unite } (sans écran) : mêmes règles que la marche des trains.
   GR.banc.ouvrir(P) dans la page ; GR.banc.apres = (mesure, assemblage, resultat) pour le carnet. */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {}, B = GR.banc = {}, borne = (v, a, b) => v < a ? a : v > b ? b : v;

B.MESURES = [
  { id: 'vitesse', nom: 'Vitesse', unite: 'cm/s', question: 'Qui file le plus vite ?' },
  { id: 'frein', nom: 'Freinage', unite: 'cm', question: 'Deux fois plus vite : combien de place en plus pour s’arrêter ?', petit: true },
  { id: 'pente', nom: 'Pente', unite: '%', question: 'Des petites ou des grandes roues pour grimper ?' },
  { id: 'wagons', nom: 'Wagons tirés', unite: 'wagons', question: 'Combien en côte douce ?' },
  { id: 'courbe', nom: 'Virage', unite: 'cm/s', question: 'À quelle vitesse se couche-t-elle ?' }
];
const MW = 60; // un wagon chargé

B.mesurer = function (a, mesure, wagons, lance) {
  const f = GR.mecanique({ assemblage: a }), g = GR.G, m = f.masse + (wagons || 0) * MW;
  /* comme la marche : une force se compare à la masse (fraction de la pesanteur), l'adhérence plafonne */
  const adh = f.adherence * f.masse, force = v => Math.min(f.force * 1.7, f.puissance / Math.max(12, v), adh), res = v => m * (.012 + .0006 * v * v / g);
  if (mesure === 'vitesse') { let v = f.vmax; while (v > 1 && force(v) < res(v)) v -= .5; return { valeur: Math.round(v), v }; }
  if (mesure === 'frein') { const v = lance || 30, x = v * v / (2 * f.adherence * g * .7); return { valeur: Math.round(x * 10) / 10, v }; }
  if (mesure === 'pente') { const s = borne(force(12) / m - .012, 0, 1); return { valeur: Math.round(s * 1000) / 10, v: 14 }; }
  if (mesure === 'wagons') { const n = Math.max(0, Math.floor((force(18) / (.012 + .03) - f.masse) / MW)); return { valeur: n, v: 18 }; }
  const v = Math.sqrt(1.2 * g * 14 / f.hcg); return { valeur: Math.round(v), v };
};

/* ═════════ dans la page ═════════ */
if (!G.document) return;
const d = G.document;
const el = (t, c, h, p) => { const e = d.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; if (p) p.appendChild(e); return e; };
const css = '#bc header{padding-right:max(0px,54px - var(--mn-droite,0px))}#bc footer{padding-left:max(0px,54px - var(--mn-gauche,0px))}body #bc{padding:max(var(--mn-haut,0px),8px) max(10px,var(--mn-droite,0px)) max(var(--mn-bas,0px),8px) max(10px,var(--mn-gauche,0px))}#bc{position:fixed;inset:0;z-index:12;background:#f7dfae;display:grid;grid-template-columns:150px 1fr 230px;grid-template-rows:auto 1fr auto;gap:6px;padding:8px max(10px,env(safe-area-inset-right)) 8px max(10px,env(safe-area-inset-left))}@media(min-width:1000px){#bc{grid-template-columns:150px 1fr 320px}}#bc header{grid-column:1/4;display:flex;gap:8px;align-items:center}#bc header b{flex:1;font-size:18px}#bc-locos{overflow:auto;display:flex;flex-direction:column;gap:5px;min-height:0}#bc-locos button{flex:0 0 auto;min-height:44px;font-size:13px;padding:2px}#bc canvas{width:100%;height:100%;display:block;min-height:0}#bc-piste{background:#fff4da;border:2.5px solid #2a1c2e;border-radius:16px;min-height:0;overflow:hidden}#bc-chaudiere{background:#fff4da;border:2.5px solid #2a1c2e;border-radius:16px;min-height:0;overflow:hidden}#bc footer{grid-column:1/4;display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center}#bc footer button{padding:0 12px}#bc footer .va{background:#8fd66b}';

B.ouvrir = function (P) {
  if (d.getElementById('bc')) return; if (!d.getElementById('bc-css')) el('style', '', css, d.head).id = 'bc-css';
  const C = GR.catalogue, f = el('div', '', '', d.body); f.id = 'bc';
  const tete = el('header', '', '', f), titre = el('b', '', 'Le banc d’essai', tete), ferme = el('button', 'rond', '✕', tete);
  const liste = el('div', '', '', f); liste.id = 'bc-locos'; const piste = el('canvas', '', '', el('div', '', '', f)); piste.parentNode.id = 'bc-piste';
  const chaud = el('canvas', '', '', el('div', '', '', f)); chaud.parentNode.id = 'bc-chaudiere'; const pied = el('footer', '', '', f);
  /* les locomotives : celles du joueur d'abord */
  const choix = [], vus = new Set();
  if (P && P.M) for (const t of Object.values(P.M.trains)) for (const v of t.vehicules) if (v.assemblage && !vus.has(JSON.stringify(v.assemblage))) { vus.add(JSON.stringify(v.assemblage)); choix.push({ nom: t.nom, assemblage: v.assemblage, couleurs: v.couleurs, numero: v.numero }); }
  for (const l of C.locomotives) if (!vus.has(JSON.stringify(l.assemblage))) choix.push(l);
  let loco = choix[0], mesure = B.MESURES[0], lance = 30, essai = null, avant = {}, der = {}, image = null, raf = 0;
  /* la loco peinte puis rognée au plus juste : ses roues sont au bord du bas, donc posées sur le rail */
  const rogner = (cv) => { try { const x = cv.getContext('2d'), D = x.getImageData(0, 0, cv.width, cv.height).data; let a = cv.width, b = 0, h = cv.height, bas = 0; for (let j = 0; j < cv.height; j++) for (let i = 0; i < cv.width; i++) if (D[(j * cv.width + i) * 4 + 3] > 40) { if (i < a) a = i; if (i > b) b = i; if (j < h) h = j; if (j > bas) bas = j; } if (b <= a) return cv; const c = d.createElement('canvas'); c.width = b - a + 1; c.height = bas - h + 1; c.getContext('2d').drawImage(cv, a, h, c.width, c.height, 0, 0, c.width, c.height); return c; } catch (e) { return cv; } };
  const vignette = () => { let cv = d.createElement('canvas'); cv.width = 640; cv.height = 340; if (P && P.peindre) try { P.peindre(cv, [{ modele: GR.vehicule({ assemblage: loco.assemblage, couleurs: loco.couleurs, numero: loco.numero }), couleurs: loco.couleurs }], { yaw: 0, pitch: .06, garder: false }); } catch (e) { console.warn('banc', e.message); } image = rogner(cv); };
  choix.forEach((l, i) => { const b = el('button', i ? '' : 'actif', l.nom, liste); b.onclick = () => { loco = l; essai = null; for (const q of liste.children) q.classList.toggle('actif', q === b); vignette(); }; });
  const boutons = B.MESURES.map((m, i) => { const b = el('button', i ? '' : 'actif', m.nom, pied); b.onclick = () => { mesure = m; essai = null; vite.hidden = !m.petit; boutons.forEach(q => q.classList.toggle('actif', q === b)); }; return b; });
  const vite = el('button', '', 'Lancée à 30', pied); vite.hidden = true; vite.onclick = () => { lance = lance === 30 ? 60 : 30; vite.textContent = 'Lancée à ' + lance; essai = null; };
  const va = el('button', 'va', 'Essayer', pied);
  va.onclick = () => {
    const r = B.mesurer(loco.assemblage, mesure.id, 0, lance); if (der[mesure.id]) avant[mesure.id] = der[mesure.id];
    der[mesure.id] = { valeur: r.valeur, nom: loco.nom + (mesure.petit ? ' à ' + lance : '') };
    essai = { r, t: 0, m: mesure.id, ass: loco.assemblage, lance }; if (P && P.jouer) P.jouer('sifflet');
  };
  ferme.onclick = () => { cancelAnimationFrame(raf); f.remove(); };
  vignette();

  function toile(cv) { const r = cv.parentNode.getBoundingClientRect(), k = Math.min(2, G.devicePixelRatio || 1), w = Math.max(10, r.width - 5), h = Math.max(10, r.height - 5); if (cv.width !== (w * k | 0) || cv.height !== (h * k | 0)) { cv.width = w * k | 0; cv.height = h * k | 0; } const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); return { x, w, h }; }
  const rond = (x, a, b, r, c, trait) => { x.beginPath(); x.arc(a, b, r, 0, 6.2832); x.fillStyle = c; x.fill(); if (trait !== 0) { x.lineWidth = trait || 2; x.strokeStyle = '#2a1c2e'; x.stroke(); } };
  const boite = (x, a, b, w, h, c, r) => { x.beginPath(); x.roundRect(a, b, Math.max(0, w), Math.max(0, h), r || 4); x.fillStyle = c; x.fill(); x.lineWidth = 2; x.strokeStyle = '#2a1c2e'; x.stroke(); };
  let roue = 0;
  /* l'atelier : un mur à outils, une étagère, la lampe, l'établi et le plancher */
  function atelier(x, w, h, sol) {
    x.fillStyle = '#e9c48d'; x.fillRect(0, 0, w, h); x.fillStyle = '#c99a6b'; for (let i = 18; i < w; i += 26) for (let j = 40; j < sol - 14; j += 26) { x.beginPath(); x.arc(i, j, 2, 0, 7); x.fill(); }
    x.lineCap = 'round'; const os = (a, b, c, e, l, col) => { x.strokeStyle = '#2a1c2e'; x.lineWidth = l + 3; x.beginPath(); x.moveTo(a, b); x.lineTo(c, e); x.stroke(); x.strokeStyle = col; x.lineWidth = l; x.stroke(); };
    const u = Math.min(1.5, w / 420), y = 46;
    os(30 * u, y + 8, 30 * u, y + 56 * u, 6, '#d99a5b'); boite(x, 30 * u - 14, y, 28, 13, '#9fb4c4', 3); os(66 * u, y + 2, 66 * u, y + 52 * u, 6, '#9fb4c4'); rond(x, 66 * u, y + 54 * u, 8, '#9fb4c4'); rond(x, 66 * u, y + 57 * u, 4, '#e9c48d', 1.5); os(96 * u, y, 96 * u, y + 24 * u, 8, '#e2463b'); os(96 * u, y + 24 * u, 96 * u, y + 52 * u, 3, '#cfd8e3');
    const ex = w - 150 * u, ey = y + 34 * u; boite(x, ex, ey, 134 * u, 7, '#9a5f38', 2); ['#3f8fd8', '#77c857', '#f2c14e', '#e2463b'].forEach((c, i) => { boite(x, ex + 8 + i * 31 * u, ey - 24 * u, 21 * u, 24 * u, '#dff0fa', 5); x.fillStyle = c; x.fillRect(ex + 10 + i * 31 * u, ey - (8 + i * 3) * u, 21 * u - 4, (7 + i * 3) * u); boite(x, ex + 9 + i * 31 * u, ey - 29 * u, 19 * u, 6, '#9a5f38', 2); });
    os(w * .5, 0, w * .5, 38, 3, '#33465a'); x.beginPath(); x.moveTo(w * .5 - 26, 54); x.quadraticCurveTo(w * .5, 24, w * .5 + 26, 54); x.closePath(); x.fillStyle = '#e2463b'; x.fill(); x.lineWidth = 2; x.strokeStyle = '#2a1c2e'; x.stroke(); x.fillStyle = 'rgba(255,240,170,.22)'; x.beginPath(); x.moveTo(w * .5 - 24, 54); x.lineTo(w * .5 + 24, 54); x.lineTo(w * .5 + w * .28, sol); x.lineTo(w * .5 - w * .28, sol); x.fill();
    x.fillStyle = '#b97c4c'; x.fillRect(0, sol + 8, w, h - sol - 8); x.strokeStyle = '#8a5432'; x.lineWidth = 2; for (let j = sol + 34; j < h; j += 26) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
    x.fillStyle = 'rgba(255,244,218,.82)'; x.beginPath(); x.roundRect(w * .14, sol + 18, w * .72, h - sol - 22, 12); x.fill();
  }
  function dessinerPiste(dt) {
    const { x, w, h } = toile(piste), sol = Math.round(h * .6), iw = image && image.width || 2, ih = image && image.height || 1, L = Math.min(w * .36, (h * .3) * iw / ih), H = L * ih / iw;
    atelier(x, w, h, sol);
    const m = essai && essai.m || mesure.id, t = essai ? essai.t : 0, r = essai ? essai.r : null;
    let px = 10, py = sol, ang = 0, vit = 0, dit = mesure.question;
    if (essai) essai.t += dt;
    /* la planche dessinée ne sort jamais du cadre : au-delà, seul le chiffre monte */
    const pente = m === 'pente' && r ? Math.atan(Math.min(r.valeur / 100, Math.max(.05, Math.min((sol - 24) / (w - 12), (sol - H - 44) / ((w - L - 20) * .7 + L))))) : 0;
    if (essai) {
      const course = w - L - 20;
      if (m === 'vitesse') { const k = course / 120; px = 10 + Math.min(course, r.v * t * k); vit = px < 10 + course ? r.v : 0; dit = vit ? '…' : r.valeur + ' cm par seconde'; }
      else if (m === 'frein') { const k = course / 110, v = r.v, a = v * v / (2 * r.valeur), ta = 30 / v, tt = v / a; const u = Math.min(tt, Math.max(0, t - ta)), x0 = v * Math.min(t, ta); px = 10 + (x0 + v * u - a * u * u / 2) * k; vit = t < ta ? v : v - a * u; dit = t < ta ? 'Lancée…' : vit > .5 ? 'FREINE !' : r.valeur + ' cm pour s’arrêter'; x.strokeStyle = '#e8452f'; x.lineWidth = 5; x.beginPath(); x.moveTo(10 + L + 30 * k, sol + 14); x.lineTo(10 + L + (30 + (t > ta ? v * u - a * u * u / 2 : 0)) * k, sol + 14); x.stroke(); }
      else if (m === 'pente') { const u = Math.min(1, t / 4); px = 10 + u * course * .7; py = sol - Math.tan(pente) * (px - 10); ang = -pente; vit = u < 1 ? 14 : 0; dit = u < 1 ? '…' : 'Grimpe jusqu’à ' + r.valeur + ' %'; }
      else if (m === 'wagons') { const n = r.valeur, u = Math.min(1, t / 4); px = 10 + Math.min(course, (w * .45) + u * w * .15); const lw = Math.min(34, (px - 14) / Math.max(1, n)); for (let i = 0; i < Math.min(n, Math.floor(t * 8)); i++) { const a = px - (i + 1) * lw; boite(x, a + 2, sol - 24, lw - 4, 18, ['#3f8fd8', '#f2c14e', '#e2463b', '#77c857'][i % 4], 3); rond(x, a + lw * .28, sol - 5, 4, '#33465a'); rond(x, a + lw * .72, sol - 5, 4, '#33465a'); } vit = u < 1 ? 8 : 0; dit = n + ' wagon' + (n > 1 ? 's' : '') + ' en côte à 3 %'; }
      else { const u = t / 2.2; px = 10 + Math.min(1, u) * course * .7; ang = -Math.min(1.45, Math.max(0, u - .65) * 2.6); vit = u < 1.1 ? r.v : 0; dit = u < .65 ? 'Elle entre dans le virage…' : 'Couchée ! À partir de ' + r.valeur + ' cm/s'; }
    }
    /* la planche et les rails */
    x.save(); if (pente) { x.translate(10, sol); x.rotate(-pente); x.translate(-10, -sol); }
    boite(x, 4, sol + 2, w - 8, 10, '#d99a5b', 3); x.strokeStyle = '#2a1c2e'; x.lineWidth = 3; x.beginPath(); x.moveTo(6, sol); x.lineTo(w - 6, sol); x.stroke(); for (let a = 12; a < w - 10; a += 26) { x.fillStyle = '#7a4b33'; x.fillRect(a, sol + 3, 9, 4); } x.restore();
    roue += vit * dt / 6;
    /* en pente elle pivote sur l'essieu arrière, au virage elle se couche sur la roue de dehors ; le bas du dessin est toujours sur le rail */
    const piv = m === 'courbe' ? L : 0;
    x.save(); x.translate(px + piv, py); x.rotate(ang); x.translate(-piv, 0); if (image) x.drawImage(image, 0, -H, L, H);
    if (vit) for (let i = 0; i < 4; i++) { const u = (roue * .25 + i / 4) % 1; x.globalAlpha = .7 * (1 - u); rond(x, L * .72 - u * L * .5, -H - 4 - u * H * .25, 4 + u * L * .08, '#fff', 1.5); } x.globalAlpha = 1; x.restore();
    x.textAlign = 'center'; x.font = 'bold ' + Math.min(19, w / 24) + 'px sans-serif'; boite(x, w / 2 - Math.min(w - 12, x.measureText(dit).width + 24) / 2, 5, Math.min(w - 12, x.measureText(dit).width + 24), 26, '#fff4da', 12); x.fillStyle = '#2a1c2e'; x.fillText(dit, w / 2, 23, w - 30);
    /* les deux colonnes */
    const cols = [avant[mesure.id], der[mesure.id]], fini = !essai || essai.t > (mesure.id === 'courbe' ? 2.2 : 4);
    const haut = h - sol - 52, max = Math.max(1, ...cols.map(c => c ? c.valeur : 0)), U = mesure.unite;
    cols.forEach((c, i) => { const cx = w * (i ? .68 : .32), bas = h - 18; x.fillStyle = '#2a1c2e'; x.font = '12px sans-serif'; if (!c || (i === 1 && !fini)) { x.fillText(i ? 'cet essai' : 'l’essai d’avant', cx, bas + 13); return; } const hh = Math.max(3, haut * c.valeur / max); boite(x, cx - 28, bas - hh, 56, hh, i ? '#ff8a3c' : '#9fb4c4', 5); x.fillStyle = '#2a1c2e'; x.font = 'bold 14px sans-serif'; x.fillText(c.valeur + ' ' + U, cx, bas - hh - 5); x.font = '12px sans-serif'; x.fillText(c.nom, cx, bas + 13, w * .34); });
  }
  let phase = 0;
  function dessinerChaudiere(dt) {
    const { x, w, h } = toile(chaud), a = loco.assemblage, m = a.moteur, v = essai ? Math.min(60, essai.r.v) : 8, k = Math.min(w / 220, h / 230);
    phase += dt * (1.2 + v / 9); x.save(); x.translate((w - 220 * k) / 2, (h - 230 * k) / 2); x.scale(k, k);
    const rx = 168, ry = 182, R = 34, c = Math.cos(phase), s = Math.sin(phase);
    if (m === 'vapeur' || m === 'souffle') {
      boite(x, 8, 40, 190, 82, '#c0563c', 40); boite(x, 18, 50, 170, 62, '#fff4da', 30);
      /* l'eau et ses bulles */
      x.save(); x.beginPath(); x.roundRect(18, 50, 170, 62, 30); x.clip(); x.fillStyle = '#4fc0ee'; x.beginPath(); x.moveTo(0, 130); for (let a2 = 0; a2 <= 220; a2 += 11) x.lineTo(a2, 76 + Math.sin(a2 * .08 + phase * .7) * 2.5); x.lineTo(220, 130); x.fill(); for (let i = 0; i < 12; i++) { const u = (phase * .22 + i * .083) % 1; rond(x, 66 + (i * 47) % 108, 110 - u * 32, 1.5 + u * 2.5, '#fff', 0); } x.restore();
      /* la vapeur en haut */
      for (let i = 0; i < 9; i++) { const u = (phase * .09 + i / 9) % 1; x.globalAlpha = .8; rond(x, 30 + u * 140, 62 + Math.sin(i * 2.3 + phase) * 5, 6, '#e9eef5', 0); x.globalAlpha = 1; }
      /* le foyer : des flammes qui ondulent lentement */
      boite(x, 6, 112, 62, 52, '#33465a', 8); for (let i = 0; i < 3; i++) { const fx = 20 + i * 17, fh = 24 + Math.sin(phase * .9 + i * 2) * 5 + v / 6; x.beginPath(); x.moveTo(fx - 9, 158); x.quadraticCurveTo(fx - 9, 158 - fh * .5, fx + Math.sin(phase + i) * 3, 158 - fh); x.quadraticCurveTo(fx + 9, 158 - fh * .5, fx + 9, 158); x.fillStyle = i % 2 ? '#ffd23c' : '#ff7f2a'; x.fill(); }
      boite(x, 150, 8, 22, 36, '#33465a', 3); for (let i = 0; i < 4; i++) { const u = (phase * .16 + i / 4) % 1; x.globalAlpha = 1 - u; rond(x, 161 - u * 50, 6 - u * 6, 6 + u * 10, '#fff', 1.5); } x.globalAlpha = 1;
      /* tuyau, cylindre, piston */
      x.strokeStyle = '#e9eef5'; x.lineWidth = 7; x.beginPath(); x.moveTo(104, 60); x.lineTo(104, 160); x.stroke();
      const piston = 92 + c * 18; boite(x, 66, 164, 74, 36, '#9fb4c4', 4); x.fillStyle = '#e9eef5'; x.fillRect(c > 0 ? 68 : piston + 9, 167, c > 0 ? piston - 68 : 138 - piston - 9, 30);
      boite(x, piston, 166, 9, 32, '#f2c14e', 2);
      x.strokeStyle = '#2a1c2e'; x.lineWidth = 7; x.beginPath(); x.moveTo(piston + 9, ry); x.lineTo(rx + c * 18, ry + s * 18); x.stroke();
    } else {
      /* électrique, diesel, ressort, souris, fusée : une réserve, un moteur qui tourne, la même roue */
      const teint = { electrique: '#ffe36e', diesel: '#8a6a4a', ressort: '#cfd8e3', souris: '#f4d2a0', fusee: '#ff8a75' }[m] || '#cfd8e3';
      boite(x, 14, 40, 180, 96, teint, 18); x.save(); x.translate(80, 88);
      if (m === 'ressort') { x.strokeStyle = '#2a1c2e'; x.lineWidth = 4; x.beginPath(); for (let t = 0; t < 30; t += .2) { const r = 6 + t * 1.2; x.lineTo(Math.cos(t + phase) * r, Math.sin(t + phase) * r); } x.stroke(); }
      else if (m === 'souris') { rond(x, 0, 0, 40, '#fff4da'); x.strokeStyle = '#2a1c2e'; x.lineWidth = 2; for (let i = 0; i < 8; i++) { const g = phase + i * .785; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(g) * 40, Math.sin(g) * 40); x.stroke(); } rond(x, 2, 26, 11, '#9a9aa6'); rond(x, 13, 20, 7, '#9a9aa6'); }
      else { rond(x, 0, 0, 36, '#fff4da'); for (let i = 0; i < 3; i++) { const g = phase * 1.4 + i * 2.094; x.strokeStyle = m === 'electrique' ? '#2f74d0' : '#33465a'; x.lineWidth = 12; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(g) * 26, Math.sin(g) * 26); x.stroke(); } rond(x, 0, 0, 8, '#f2c14e'); }
      x.restore(); x.strokeStyle = '#2a1c2e'; x.lineWidth = 6; x.beginPath(); x.moveTo(80, 136); x.lineTo(rx + c * 18, ry + s * 18); x.stroke();
    }
    x.strokeStyle = '#2a1c2e'; x.lineWidth = 3; x.beginPath(); x.moveTo(4, ry + R + 4); x.lineTo(216, ry + R + 4); x.stroke();
    rond(x, rx, ry, R, '#e2463b', 4); x.strokeStyle = '#2a1c2e'; x.lineWidth = 3; for (let i = 0; i < 6; i++) { const g = phase + i * 1.047; x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx + Math.cos(g) * R, ry + Math.sin(g) * R); x.stroke(); } rond(x, rx + c * 18, ry + s * 18, 6, '#f2c14e');
    x.restore();
  }
  let t0 = performance.now(), dit = null;
  (function boucle(t) {
    if (!f.isConnected) return; const dt = borne((t - t0) / 1000, 0, .3); t0 = t; /* l'essai dure le même temps même si l'image peine */ dessinerPiste(dt); dessinerChaudiere(dt);
    if (essai && essai !== dit && essai.t > 4) { dit = essai; if (B.apres) B.apres(essai.m, essai.ass, essai.r, essai.lance); }
    raf = requestAnimationFrame(boucle);
  })(t0);
};
})(typeof window !== 'undefined' ? window : globalThis);
