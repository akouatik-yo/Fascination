/* Badaboum & Fils · la préparation : la coupe au centre, les charges à visage sur le côté (on les glisse sur une pièce),
   la ligne de temps en bas (0,1 s près), trois petits cadrans et le levier à tirer. */
(function (g) {
'use strict';
const BF = g.BF = g.BF || {};
if (typeof document === 'undefined') return;
const J = BF.jeu, { el, borne } = J;
const s1 = (t) => t.toFixed(1).replace('.', ',') + ' s';
/* bruit des charges seules : deux bruits égaux dans les mêmes 0,3 s font +1 */
BF.bruitPrevu = (ch) => ch.reduce((m, c) => { let q = 0; for (const d of ch) if (Math.abs(d.t - c.t) < .3) { const b = BF.charges[d.type].bruit; if (b) q += 2 ** b; } return Math.max(m, q > 1 ? Math.log2(q) : 0); }, 0);

const MAIN = '<svg viewBox="0 0 60 74" aria-hidden="true"><path d="M20 4c5 0 7 3 7 7v22l3-8c2-4 10-2 9 3l3-3c3-2 9 0 8 5l1-1c3-2 8 0 7 6l-3 20c-1 9-8 16-18 16h-6c-8 0-12-4-17-12L4 46c-3-6 4-10 8-5l3 4V11c0-4 2-7 5-7z" fill="#fff3d0" stroke="#241a22" stroke-width="3.5" stroke-linejoin="round"/></svg>';
const cadran = (nom, classe) => `<svg viewBox="0 0 80 52"><path d="M8 46a32 32 0 0 1 64 0z" fill="#fff8e4" stroke="#241a22" stroke-width="3.5"/><path class="bf-rouge" d="" fill="#e2553c"/><path d="M14 46a26 26 0 0 1 4-14M30 23a26 26 0 0 1 20 0M62 32a26 26 0 0 1 4 14" fill="none" stroke="#241a22" stroke-width="2"/><g class="bf-aiguille"><path d="M40 46V19" stroke="#c22e28" stroke-width="3.5" stroke-linecap="round"/></g><circle cx="40" cy="46" r="4.500" fill="#241a22"/></svg><b></b><small>${nom}</small>`;
const LEVIER = '<svg viewBox="0 0 110 160" aria-hidden="true"><g stroke="#241a22" stroke-width="4" stroke-linejoin="round"><g class="bf-poignee"><path d="M49 30h12v66H49z" fill="#c8ccd0"/><rect x="16" y="14" width="78" height="22" rx="10" fill="#d8762c"/><path d="M28 18v14M82 18v14" stroke-width="3"/></g><rect x="12" y="88" width="86" height="66" rx="7" fill="#d5231c"/><path d="M14 112h82v24H14z" fill="#f2c21c"/><path d="M24 112l-10 20v-20zM46 112l-14 24h-14l14-24zM74 112l-14 24H46l14-24zM96 116v10l-6 10H74l14-24z" fill="#241a22" stroke="none"/><circle cx="28" cy="88" r="7" fill="#c8ccd0"/><circle cx="82" cy="88" r="7" fill="#c8ccd0"/></g></svg>';

BF.ecrans.prepa = function (racine, a, jet) {
  const libre = !!a.libre, m = libre ? BF.constructeur.mission() : a.mission, cle = 'prep:' + m.id;
  const S = J.structure(m); let s = null;
  let charges = (J.lire(cle, []) || []).filter((c) => BF.charges[c.type] && BF.accroche(S, c.accroche) && (m.stock[c.type] || 0) > 0);
  let suite = 1 + charges.reduce((q, c) => Math.max(q, c.id || 0), 0); for (const c of charges) if (c.id == null) c.id = suite++; let relier = null;
  const auSignal = (c) => !!c.choc || (c.chef != null && charges.some((q) => q.id === c.chef));
  let retard = 0, pret = false, an = null, choisi = -1, arme = null, ecoute = null, portee = null, R = 4;
  const hist = [JSON.stringify(charges)]; let ih = 0;
  if (!libre) J.lire('chapitre', m.chapitre);
  const attente = J.attente('Le camion démarre…');

  /* ─── le décor de l'écran ─── */
  const zone = el('div', 'bf-zone', null, racine), calque = el('div', 'bf-calque', null, racine);
  const haut = el('div', 'bf-haut', null, racine);
  const fiche = el('div', 'bf-contrat', `<b>${m.nom}</b><span>${m.phrase || ''}</span><i>${libre ? 'Tout est permis.' : m.etoiles[0].t}</i>`, haut);
  fiche.addEventListener('click', () => { clearTimeout(repli); fiche.classList.toggle('bf-ouverte'); });
  /* au téléphone, la demande se lit d'abord en entier, puis se replie */
  let repli = 0; if (J.petit() && !libre) fiche.classList.add('bf-ouverte');
  const palette = el('div', 'bf-palette', null, racine);
  const temps = el('div', 'bf-temps', null, racine);
  const bEc = J.bouton(temps, 'bf-rond bf-turquoise', J.icones.oreille, () => ecouter(), 'Écouter le rythme');
  const ligne = el('div', 'bf-ligne', null, temps), regle = el('div', 'bf-regle', null, ligne), bandes = el('div', 'bf-bandes', null, ligne), pastilles = el('div', 'bf-pastilles', null, ligne), curseur = el('i', 'bf-curseur', null, ligne), loupe = el('div', 'bf-loupe', null, racine), fan = el('div', 'bf-eventail', null, racine), signal = el('button', 'bf-signal', '', temps); signal.type = 'button'; signal.setAttribute('aria-label', 'Au signal'); signal.style.display = 'none';
  const poste = el('div', 'bf-poste', null, racine), cadrans = el('div', 'bf-cadrans', null, poste);
  const cPrix = el('div', 'bf-cadran', cadran('devis'), cadrans), cBruit = el('div', 'bf-cadran', cadran('bruit'), cadrans), cPous = el('div', 'bf-cadran', cadran('poussière'), cadrans);
  const levier = el('div', 'bf-levier', LEVIER + '<span>Tire !</span>', poste), poignee = levier.querySelector('.bf-poignee');
  const anneau = el('div', 'bf-anneau', null, calque), bulleP = el('div', 'bf-portee', null, calque), menu = el('div', 'bf-menu', null, racine), fantome = el('img', 'bf-fantome', null, racine); fantome.alt = '';
  const indice = el('div', 'bf-anneau bf-indice', null, calque);
  const but = J.zone(m, S), trou = but ? el('div', 'bf-trou', '<span>' + (m.zoneAbs ? 'le champ' : 'le trou') + '</span>', calque) : null;

  /* ─── état ─── */
  const reste = (type) => (m.stock[type] || 0) - charges.filter((c) => c.type === type).length;
  const noter = (sansHist) => { if (!sansHist) { hist.length = ih + 1; hist.push(JSON.stringify(charges)); ih++; if (hist.length > 80) { hist.shift(); ih--; } } J.garder(cle, charges); tout(); };
  const remonter = (d) => { const n = ih + d; if (n < 0 || n >= hist.length) return; ih = n; charges = JSON.parse(hist[n]); choisi = -1; noter(true); };
  const porte = (acc) => !an || !acc.elements || !acc.elements.length ? null : Math.max(...acc.elements.map((id) => an.charge[id] || 0));

  /* qui ne fera pas son travail tel qu'elle est posée : elle fait déjà la tête */
  let boudeuses = [];
  const sourde = (c) => { const d = BF.charges[c.type], a = BF.accroche(S, c.accroche); if (d.classe && a.classe && !BF.coupe(c.type, a.classe)) return true;
    return c.type === 'timide' && charges.some((q) => { if (q === c || BF.charges[q.type].bruit < 5 || q.t >= c.t || BF.charges[q.type].retard) return false; const b = BF.accroche(S, q.accroche); return Math.hypot(a.x - b.x, a.y - b.y) < 5; }); };
  function tout() {
    if (!pret) return;
    boudeuses = charges.map((c) => c).sort((p, q) => p.t - q.t).map(sourde);
    s.coupe(S, charges.map((c) => ({ accroche: c.accroche, type: c.type, t: auSignal(c) ? 0 : c.t })), null);
    dessinerPalette(); dessinerCalque(); dessinerTemps(); dessinerCadrans(); dessinerMenu();
    menuMaj(); levier.classList.toggle('bf-pret', charges.length > 0);
    indice.style.display = 'none';
    if (!libre && J.lire('echecs:' + m.id, 0) >= 3 && m.demo && !charges.some((c) => c.accroche === m.demo[0].accroche)) indice.style.display = 'block';
  }
  const menuMaj = () => { const N = g.MENU && g.MENU.courant; if (N) N.rafraichir(); };
  const items = new Map();
  function dessinerPalette() {
    const types = Object.keys(m.stock).filter((k) => m.stock[k] > 0 && BF.charges[k]);
    if (!items.size) { palette.classList.toggle('bf-deux', types.length > 4); for (const type of types) { const d = el('button', 'bf-charge', `<img alt="" draggable="false" src="${J.vignette(type)}"><i></i><b>${J.nom(type)}</b>`, palette); d.type = 'button'; d.setAttribute('aria-label', BF.charges[type].nom); items.set(type, d); d.addEventListener('pointerdown', (e) => prendre(e, type, -1, d)); } }
    for (const [type, d] of items) { const r = reste(type); d.querySelector('i').textContent = r > 50 ? '∞' : r; d.classList.toggle('bf-vide', r <= 0); d.classList.toggle('bf-arme', arme === type); const im = d.querySelector('img'), u = arme === type ? J.etat(type, 'depart') : J.vignette(type); if (im.src !== u) im.src = u; }
  }
  /* ─── les cibles sur la coupe ─── */
  let cibles = [];
  function dessinerCalque() {
    for (const c of cibles) c.remove();
    cibles = charges.map((c, i) => { const q = el('button', 'bf-cible' + (i === choisi ? ' bf-choisie' : '') + (relier != null && c.chef === relier ? ' bf-liee' : ''), (c.sens ? `<i>${c.sens === 'gauche' ? '◀' : '▶'}</i>` : '') + (auSignal(c) ? '<u></u>' : ''), calque); q.type = 'button'; q.setAttribute('aria-label', BF.charges[c.type].nom); q.addEventListener('pointerdown', (e) => prendre(e, c.type, i, q)); return q; });
    suivre();
  }
  const ou = (acc) => s.ecran(acc.x, acc.y, S.boite.z1 + .5);
  /* le rendu range ses charges par heure et écarte les voisines : on lit leur place chez lui */
  function place(i) { const ordre = charges.map((c, k) => ({ c, k, t: auSignal(c) ? 0 : c.t })).sort((p, q) => p.t - q.t), r = ordre.findIndex((o) => o.k === i), q = s.posees && s.posees.length === charges.length ? s.posees[r] : null; return q ? s.ecran(q.m.position.x, q.m.position.y, q.m.position.z) : ou(BF.accroche(S, charges[i].accroche)); }
  function suivre() {
    if (trou) { const z = S.boite.z1 + .5, p = s.ecran(Math.max(but.x0, S.boite.x1 + .6), 0, z), q = s.ecran(but.x1, 0, z), x0 = borne(p.x, 0, innerWidth - 70), x1 = borne(q.x, x0 + 60, innerWidth - (J.petit() ? 130 : 160)); trou.style.transform = `translate(${x0}px, ${p.y + 3}px)`; trou.style.width = Math.max(60, x1 - x0) + 'px'; }
    charges.forEach((c, i) => { const q = cibles[i]; if (!q) return; const p = place(i); q.style.transform = `translate(${p.x}px, ${p.y}px)`; });
    if (indice.style.display === 'block') { const p = ou(BF.accroche(S, m.demo[0].accroche)); indice.style.transform = `translate(${p.x}px, ${p.y}px)`; }
    if (choisi >= 0 && charges[choisi] && menu.classList.contains('bf-vu')) { const p = place(choisi); const w = menu.offsetWidth || 120; menu.style.left = borne(p.x - w / 2, 8, innerWidth - w - 8) + 'px'; menu.style.top = (p.y > 150 ? p.y - 96 : p.y + 40) + 'px'; }
  }
  /* la pièce la plus proche du doigt ; pour les charges qui ne coupent pas, aussi le toit et le sol */
  function viser(px, py, type) {
    let best = null, bd = J.petit() ? 34 : 52;
    for (const acc of S.accroches) { const p = ou(acc), d = Math.hypot(p.x - px, p.y - py); if (d < bd) { bd = d; best = acc; } }
    if (BF.charges[type].classe == null) {
      const z = S.boite.z1 + .5, g0 = s.ecran(S.boite.x0, 0, z), g1 = s.ecran(S.boite.x1, S.boite.y1, z), mil = (S.boite.x0 + S.boite.x1) / 2, x = S.boite.x0 + (px - g0.x) / (g1.x - g0.x) * (S.boite.x1 - S.boite.x0), dx = Math.round(x - mil), nom = (k) => k + (dx >= 0 ? '+' : '-') + Math.abs(dx);
      if (py < g1.y - 6 && py > g1.y - 90 && px > g0.x && px < g1.x) return BF.accroche(S, nom('toit'));
      if (!best && Math.abs(py - g0.y) < 44 && (px < g0.x || px > g1.x) && Math.abs(dx) < S.boite.x1 + 24) return BF.accroche(S, nom('sol'));
    }
    return best;
  }
  function montrerPortee(acc, type) {
    if (!acc) { anneau.style.display = bulleP.style.display = 'none'; return; }
    const p = ou(acc), k = porte(acc), d = BF.charges[type];
    anneau.style.display = 'block'; anneau.style.transform = `translate(${p.x}px, ${p.y}px)`;
    const sourd = d.classe && acc.classe && !BF.coupe(type, acc.classe), lourd = type === 'costaude' && acc.genre === 'dalle';
    anneau.classList.toggle('bf-non', !!sourd);
    bulleP.innerHTML = (acc.classe ? `<b>${{ S: 'mince', M: 'moyen', L: 'gros' }[acc.classe] || acc.classe}</b>` : `<b>${acc.genre === 'toit' ? 'toit' : 'sol'}</b>`) + (k != null ? `<span>porte ${Math.round(k * 100)} %</span><u><s style="width:${Math.round(k * 100)}%;background:${k > .7 ? '#e2553c' : k > .4 ? '#f2b52a' : '#6fb04a'}"></s></u>` : '') + (sourd ? '<em>trop gros pour elle</em>' : lourd ? '<em>elle passera au travers</em>' : '');
    bulleP.style.display = 'block'; const w = bulleP.offsetWidth; bulleP.style.transform = `translate(${borne(p.x + 30 + w > innerWidth - 8 ? p.x - 30 - w : p.x + 30, 8, innerWidth - w - 8)}px, ${borne(p.y - 74, 8, innerHeight - 90)}px)`;
  }
  /* ─── prendre et poser ─── */
  function prendre(e, type, index, noeud) {
    e.preventDefault(); e.stopPropagation(); if (!pret) return; finEcoute();
    /* on relie : un toucher sur une charge noue ou dénoue son cordon */
    if (relier != null && index >= 0) { const c = charges[index], p = charges.find((q) => q.id === relier); if (p && c !== p && c.type !== 'patronne') { const a = BF.accroche(S, c.accroche), b = BF.accroche(S, p.accroche); if (c.chef === relier) delete c.chef; else if (Math.hypot(a.x - b.x, a.y - b.y) > 50) J.bulle('« Cordon trop court. Cinquante mètres. »', { qui: 'placide' }); else if (charges.filter((q) => q.chef === relier).length >= 8) J.bulle('« Huit, pas plus. »', { qui: 'solange' }); else { c.chef = relier; c.t = 0; delete c.choc; J.son('pose'); } noter(); return; } relier = null; }
    /* un second doigt posé sur une charge sert au zoom */
    if (index >= 0 && doigts.size) return poserDoigt(e);
    if (index < 0 && reste(type) <= 0) { J.bulle('« Il n’en reste plus. »', { qui: 'placide', pose: 'regarde' }); return; }
    const x0 = e.clientX, y0 = e.clientY, lever = e.pointerType === 'mouse' ? 0 : J.petit() ? 40 : 56; let bouge = false, cible = null;
    noeud.setPointerCapture(e.pointerId); oterMain();
    const mv = (ev) => {
      if (!bouge && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 9) return;
      if (!bouge) { bouge = true; fantome.src = J.etat(type, 'depart'); fantome.style.display = 'block'; fermerMenu(); if (index >= 0) cibles[index].style.opacity = 0; }
      fantome.style.transform = `translate(${ev.clientX}px, ${ev.clientY - lever}px)`;
      cible = viser(ev.clientX, ev.clientY - lever, type); montrerPortee(cible, type); const sourd = cible && BF.charges[type].classe && cible.classe && !BF.coupe(type, cible.classe), u = J.etat(type, sourd ? 'contrariee' : 'depart'); if (fantome.src !== u) fantome.src = u;
    };
    const fin = (ev) => {
      noeud.removeEventListener('pointermove', mv); noeud.removeEventListener('pointerup', fin); noeud.removeEventListener('pointercancel', fin);
      fantome.style.display = 'none'; montrerPortee(null);
      if (!bouge) { if (index >= 0) { choisi = choisi === index ? -1 : index; arme = null; dessinerPalette(); dessinerCalque(); dessinerMenu(); dessinerTemps(); J.son('clic'); } else { arme = arme === type ? null : type; choisi = -1; fermerMenu(); dessinerPalette(); J.son('clic'); if (arme) J.bulle('<b>' + BF.charges[type].nom + '.</b> « ' + (BF.charges[type].pose || '').replace(/^« |»$/g, '') + ' » Touche où la mettre.', { duree: 3600 }); } return; }
      if (ev.type === 'pointercancel') { tout(); return; }
      if (index < 0) { if (cible) poser(type, cible); }
      else if (cible) { const autre = charges.findIndex((c, i) => i !== index && c.accroche === cible.id); if (autre >= 0) charges[autre].accroche = charges[index].accroche; charges[index].accroche = cible.id; choisi = -1; J.son('pose'); noter(); }
      else { charges.splice(index, 1); choisi = -1; J.son('petit'); noter(); }
    };
    noeud.addEventListener('pointermove', mv); noeud.addEventListener('pointerup', fin); noeud.addEventListener('pointercancel', fin);
  }
  function poser(type, acc) {
    const d = BF.charges[type], deja = charges.findIndex((c) => c.accroche === acc.id), t = deja >= 0 ? charges[deja].t : 0;
    if (deja >= 0) charges.splice(deja, 1);
    const c = { accroche: acc.id, type, t, id: suite++ }; if (d.fleche) c.sens = acc.x < (S.boite.x0 + S.boite.x1) / 2 ? 'gauche' : 'droite';
    const premiere = !J.lire('appris', false);
    charges.push(c); oterMain(); J.son('pose'); if (J.sonne()) BF.son.voix(type); J.garder('appris', true);
    choisi = d.fleche || d.double ? charges.length - 1 : -1; if (reste(type) <= 0) arme = null;
    if (d.double) { c.attendVers = true; J.bulle('« On se voit d’ici. » Touche la seconde pièce.'); }
    const paquet = charges.filter((q) => !auSignal(q) && Math.abs(q.t - c.t) < .05).length > 1;
    if (!d.double && premiere) J.bulle('En bas, son heure : glisse-la. À droite, tire le levier vers le bas.', { duree: 5500 });
    else if (!d.double && paquet && !J.lire('dit:paquet', false)) { J.garder('dit:paquet', true); J.bulle('En bas, touche le paquet : chacune peut avoir son heure.', { duree: 4500 }); }
    else if (!d.double && !J.lire('dit:' + type, false)) { J.garder('dit:' + type, true); J.bulle('« ' + d.pose.replace(/^« |»$/g, '') + ' »', { duree: 2600 }); }
    noter();
  }
  function toucher(e) {
    if (relier != null) { relier = null; choisi = -1; fermerMenu(); dessinerCalque(); return; }
    if (choisi >= 0) { if (charges[choisi] && charges[choisi].attendVers) { const acc = viser(e.clientX, e.clientY, charges[choisi].type); if (acc) { charges[choisi].vers = acc.id; delete charges[choisi].attendVers; choisi = -1; noter(); return; } } choisi = -1; fermerMenu(); dessinerCalque(); dessinerTemps(); return; }
    if (arme) { const acc = viser(e.clientX, e.clientY, arme); if (acc && reste(arme) > 0) poser(arme, acc); else { arme = null; dessinerPalette(); } }
  }
  /* zoom : la coupe est cadrée par s.marge dans la place libre ; on agrandit cette place autour des doigts */
  const zMax = borne((S.boite.x1 - S.boite.x0) / 30, 4, 8), vue = { z: 1, x: 0, y: 0 }, doigts = new Map(); let libre0 = null, geste = null, dernier = null;
  function appliquer() {
    const R2 = libre0; if (!R2) return; vue.z = borne(vue.z, 1, zMax);
    vue.x = borne(vue.x, R2.x1 * (1 - vue.z), R2.x0 * (1 - vue.z)); vue.y = borne(vue.y, R2.y1 * (1 - vue.z), R2.y0 * (1 - vue.z));
    const m2 = { gauche: R2.x0 * vue.z + vue.x, haut: R2.y0 * vue.z + vue.y, droite: innerWidth - (R2.x1 * vue.z + vue.x), bas: innerHeight - (R2.y1 * vue.z + vue.y) };
    s.libre = null; s.marge(m2); s.plan('coupe'); J.marge = m2;
  }
  const zoomer = (z, x, y) => { vue.x = x - (x - vue.x) * z / vue.z; vue.y = y - (y - vue.y) * z / vue.z; vue.z = z; appliquer(); };
  function poserDoigt(e) {
    if (!pret) return; zone.setPointerCapture(e.pointerId); doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); oterMain();
    const d = [...doigts.values()];
    if (d.length === 1) geste = { x: e.clientX, y: e.clientY, vx: vue.x, vy: vue.y, bouge: false };
    else if (d.length === 2) { geste = { pince: true, bouge: true, d: Math.hypot(d[0].x - d[1].x, d[0].y - d[1].y) || 1, mx: (d[0].x + d[1].x) / 2, my: (d[0].y + d[1].y) / 2, z: vue.z, vx: vue.x, vy: vue.y }; montrerPortee(null); }
  }
  zone.addEventListener('pointerdown', poserDoigt);
  zone.addEventListener('wheel', (e) => { if (!pret) return; e.preventDefault(); zoomer(borne(vue.z * Math.exp(-e.deltaY * 0.0012), 1, zMax), e.clientX, e.clientY); }, { passive: false }); // souris
  zone.addEventListener('pointermove', (e) => {
    if (!pret) return; const q = doigts.get(e.pointerId);
    if (!q) { if (arme && e.pointerType === 'mouse') montrerPortee(viser(e.clientX, e.clientY, arme), arme); return; }
    q.x = e.clientX; q.y = e.clientY; const d = [...doigts.values()]; if (!geste) return;
    if (geste.pince && d.length >= 2) { const l = Math.hypot(d[0].x - d[1].x, d[0].y - d[1].y), mx = (d[0].x + d[1].x) / 2, my = (d[0].y + d[1].y) / 2, z = borne(geste.z * l / geste.d, 1, zMax); vue.z = z; vue.x = mx - (geste.mx - geste.vx) * z / geste.z; vue.y = my - (geste.my - geste.vy) * z / geste.z; appliquer(); }
    else if (!geste.pince) { if (!geste.bouge && Math.hypot(e.clientX - geste.x, e.clientY - geste.y) < 12) return; geste.bouge = true; if (vue.z > 1.01) { vue.x = geste.vx + e.clientX - geste.x; vue.y = geste.vy + e.clientY - geste.y; appliquer(); } }
  });
  const leve = (e) => {
    if (!doigts.delete(e.pointerId)) return; const g2 = geste; if (doigts.size) return; geste = null; if (!g2 || g2.bouge || e.type !== 'pointerup') { montrerPortee(null); return; }
    const t = performance.now(), double = dernier && t - dernier.t < 340 && Math.hypot(e.clientX - dernier.x, e.clientY - dernier.y) < 36;
    dernier = double ? null : { t, x: e.clientX, y: e.clientY };
    if (double && !arme && choisi < 0) zoomer(vue.z > 1.05 ? 1 : 2.3, e.clientX, e.clientY); else toucher(e);
  };
  zone.addEventListener('pointerup', leve); zone.addEventListener('pointercancel', leve);
  zone.addEventListener('pointerleave', () => montrerPortee(null));
  function fermerMenu() { menu.classList.remove('bf-vu'); }
  function dessinerMenu() {
    menu.textContent = ''; const c = charges[choisi]; if (!c) return fermerMenu(); const d = BF.charges[c.type];
    el('b', null, J.nom(c.type), menu);
    const r = el('div', null, null, menu);
    if (d.fleche) for (const [sens, f] of [['gauche', '◀'], ['droite', '▶']]) J.bouton(r, 'bf-rond' + (c.sens === sens ? ' bf-actif' : ''), f, () => { c.sens = sens; noter(); }, 'Pousser à ' + sens);
    if (d.double) J.bouton(r, 'bf-rond bf-turquoise', '∞', () => { c.attendVers = true; fermerMenu(); J.bulle('Touche la seconde pièce.'); }, 'Seconde tête');
    if (c.type === 'patronne') J.bouton(r, 'bf-rond bf-jaune', '<svg viewBox="0 0 24 24"><path d="M4 20c0-9 16-7 16-16M4 20a2 2 0 1 0 .1 0M20 4a2 2 0 1 0 .1 0" fill="none" stroke-width="3"/></svg>', () => { relier = c.id; choisi = -1; fermerMenu(); dessinerCalque(); J.bulle('« Qui obéit ? » Touche les charges à relier.'); }, 'Relier des charges');
    if (d.choc) J.bouton(r, 'bf-rond' + (c.choc ? ' bf-actif' : ''), '<svg viewBox="0 0 24 24"><path d="M14 2 4 14h7l-2 8 11-13h-7z" stroke-width="1.500"/></svg>', () => { if (c.choc) delete c.choc; else { c.choc = true; delete c.chef; c.t = 0; } noter(); }, 'Au premier choc');
    J.bouton(r, 'bf-rond bf-creme', J.icones.gomme, () => { charges.splice(choisi, 1); choisi = -1; noter(); }, 'Retirer');
    menu.classList.add('bf-vu'); suivre();
  }
  /* ─── la ligne de temps ─── */
  const borneR = () => Math.max(4, Math.ceil(charges.reduce((q, c) => auSignal(c) ? q : Math.max(q, c.t + (BF.charges[c.type].retard ? BF.charges[c.type].retard[1] : 0)), 0) + .9));
  const X = (t) => t / R * 100;
  let eventail = null;
  function pastille(c, i, parent, cls) {
    const d = BF.charges[c.type], p = el('button', 'bf-pastille' + (i === choisi ? ' bf-choisie' : '') + (cls || ''), `<img alt="" draggable="false" src="${J.vignette(c.type)}">`, parent);
    p.type = 'button'; p.setAttribute('aria-label', d.nom + ' à ' + s1(c.t)); p.style.setProperty('--c', d.couleur); p.dataset.i = i; return p;
  }
  function dessinerTemps(garde) {
    if (!garde) R = borneR();
    regle.textContent = ''; for (let i = 0; i <= R * 2; i++) { const t = i / 2, k = el('i', i % 2 ? '' : 'bf-entier', !(i % 2) && (R <= 12 || !(t % 2)) ? `<span>${t}</span>` : null, regle); k.style.left = X(t) + '%'; }
    dessinerBandes(); pastilles.textContent = ''; fan.textContent = ''; fan.classList.remove('bf-vu');
    const larg = ligne.clientWidth || 600, groupes = [];
    charges.map((c, i) => ({ c, i })).filter((o) => !auSignal(o.c)).sort((p, q) => p.c.t - q.c.t || p.i - q.i).forEach((o) => { const x = o.c.t / R * larg, g2 = groupes[groupes.length - 1]; if (g2 && x - g2.x < 34) g2.l.push(o); else groupes.push({ x, l: [o] }); });
    groupes.forEach((g2, n) => {
      const { c, i } = g2.l[0];
      if (g2.l.length === 1) { const p = pastille(c, i, pastilles); p.style.left = X(c.t) + '%'; p.addEventListener('pointerdown', (e) => glisser(e, i, p)); return; }
      const ids = g2.l.map((o) => o.i), p = el('button', 'bf-pastille bf-groupe' + (ids.includes(choisi) ? ' bf-choisie' : ''), `<img alt="" draggable="false" src="${J.vignette(c.type)}"><b>${g2.l.length}</b>`, pastilles);
      p.type = 'button'; p.setAttribute('aria-label', g2.l.length + ' charges à ' + s1(c.t)); p.style.left = X(c.t) + '%'; p.dataset.groupe = ids.join(' ');
      p.addEventListener('pointerdown', (e) => glisserGroupe(e, ids, p, n));
      if (eventail && ids.some((k) => eventail.includes(k))) ouvrirEventail(ids, p);
    });
    /* au signal : ce qui part sur ordre d'une Patronne ou au premier choc, rangé au bout de la ligne */
    const sig = charges.map((c, i) => (auSignal(c) ? i : -1)).filter((i) => i >= 0);
    signal.style.display = sig.length ? '' : 'none';
    if (sig.length) { signal.innerHTML = `<img alt="" draggable="false" src="${J.vignette(charges[sig[0]].type)}"><b>${sig.length}</b><span>au signal</span>`; signal.dataset.groupe = sig.join(' '); signal.onclick = () => { J.son('clic'); if (fan.classList.contains('bf-vu')) { eventail = null; fan.classList.remove('bf-vu'); } else ouvrirEventail(sig, signal); }; if (eventail && sig.some((k) => eventail.includes(k))) ouvrirEventail(sig, signal); }
  }
  /* l'éventail : chaque charge du paquet, à part ; on la tire pour changer son heure, on la touche pour la choisir */
  function ouvrirEventail(ids, p) {
    eventail = ids.slice(); fan.textContent = ''; fan.classList.add('bf-vu');
    for (const i of ids) { const c = charges[i], q = el('div', 'bf-brin', null, fan), b = pastille(c, i, q); el('span', null, (auSignal(c) ? '+' : '') + s1(c.t), q); b.addEventListener('pointerdown', (e) => glisser(e, i, b)); }
    const r = p.getBoundingClientRect(), w = fan.offsetWidth; fan.style.left = borne(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px'; fan.style.bottom = (innerHeight - temps.getBoundingClientRect().top + 6) + 'px';
  }
  function glisserGroupe(e, ids, p) {
    e.preventDefault(); e.stopPropagation(); finEcoute(); const x0 = e.clientX, t0 = ids.map((i) => charges[i].t), r = ligne.getBoundingClientRect(), bas = Math.min(...t0); let bouge = false;
    p.setPointerCapture(e.pointerId);
    const mv = (ev) => { if (!bouge && Math.abs(ev.clientX - x0) < 10) return; bouge = true; const dt = Math.max(-bas, Math.round((ev.clientX - x0) / r.width * R * 10) / 10); ids.forEach((i, k) => { charges[i].t = Math.round((t0[k] + dt) * 10) / 10; }); p.style.left = X(Math.min(R, charges[ids[0]].t)) + '%'; dessinerBandes(); montrerLoupe(ids[0], ev.clientX); dessinerCadrans(); };
    const fin = (ev) => { p.removeEventListener('pointermove', mv); p.removeEventListener('pointerup', fin); p.removeEventListener('pointercancel', fin); loupe.classList.remove('bf-vu'); if (bouge) { eventail = null; noter(); } else if (ev.type === 'pointerup') { J.son('clic'); if (fan.classList.contains('bf-vu') && eventail && eventail.includes(ids[0])) { eventail = null; fan.classList.remove('bf-vu'); } else ouvrirEventail(ids, p); } };
    p.addEventListener('pointermove', mv); p.addEventListener('pointerup', fin); p.addEventListener('pointercancel', fin);
  }
  function glisser(e, i, p) {
    e.preventDefault(); e.stopPropagation(); finEcoute(); const c = charges[i]; if (!c) return; const enFan = fan.contains(p); const x0 = e.clientX, t0 = c.t, r = ligne.getBoundingClientRect(); let dernier = c.t;
    p.setPointerCapture(e.pointerId); p.classList.add('bf-prise'); montrerLoupe(i, e.clientX);
    const mv = (ev) => { const nt = Math.round(borne(t0 + (ev.clientX - x0) / r.width * R, 0, 20) * 10) / 10; c.t = nt; boudeuses = charges.map((q) => q).sort((p, q) => p.t - q.t).map(sourde); if (nt !== dernier) { dernier = nt; J.son('tic', { gain: .25, vitesse: 2 }); } if (!enFan) p.style.left = X(Math.min(nt, R)) + '%'; else p.nextSibling.textContent = (auSignal(c) ? '+' : '') + s1(nt); if (BF.charges[c.type].retard) dessinerBandes(); montrerLoupe(i, ev.clientX); dessinerCadrans(); };
    const fin = () => { p.removeEventListener('pointermove', mv); p.removeEventListener('pointerup', fin); p.removeEventListener('pointercancel', fin); loupe.classList.remove('bf-vu'); if (c.t !== t0) { eventail = null; noter(); } else { choisi = choisi === i ? -1 : i; dessinerCalque(); dessinerMenu(); dessinerTemps(); } };
    p.addEventListener('pointermove', mv); p.addEventListener('pointerup', fin); p.addEventListener('pointercancel', fin);
  }
  function dessinerBandes() { bandes.textContent = ''; for (const c of charges) { const d = BF.charges[c.type]; if (!d.retard || auSignal(c)) continue; const b = el('i', 'bf-bande', null, bandes); b.style.left = X(c.t + d.retard[0]) + '%'; b.style.width = X(d.retard[1] - d.retard[0]) + '%'; } }
  function montrerLoupe(i, x) {
    const c = charges[i], d = BF.charges[c.type]; let h = `<b>${d.retard ? 'vers ' : ''}${s1(c.t)}</b><div>`;
    for (let k = -6; k <= 6; k++) { const t = Math.round((c.t + k / 10) * 10) / 10; if (t < 0) continue; h += `<i class="${k ? '' : 'bf-ici'}${Math.round(t * 10) % 5 ? '' : ' bf-fort'}" style="left:${50 + k * 7.6}%"></i>`; }
    charges.forEach((q, j) => { const k = (q.t - c.t) * 10; if (j !== i && Math.abs(k) <= 6.01) h += `<s style="left:${50 + k * 7.6}%;background:${BF.charges[q.type].couleur}"></s>`; });
    loupe.innerHTML = h + '</div>'; loupe.classList.add('bf-vu'); const w = loupe.offsetWidth; loupe.style.left = borne(x - w / 2, 8, innerWidth - w - 8) + 'px'; loupe.style.bottom = (temps.offsetHeight + 8) + 'px';
  }
  function ecouter() {
    if (ecoute) return finEcoute(); if (!charges.length) { J.bulle('« Rien à écouter. Glisse d’abord une charge sur un poteau. »', { qui: 'placide' }); return; } fermerMenu(); bEc.classList.add('bf-actif');
    ecoute = { t: -.35, liste: charges.map((c, i) => ({ i, t: c.t + (BF.charges[c.type].retard ? 1.2 : 0), type: c.type })).sort((p, q) => p.t - q.t), n: 0 };
  }
  function finEcoute() { if (!ecoute) return; ecoute = null; bEc.classList.remove('bf-actif'); curseur.style.display = 'none'; }
  function battre(dt) {
    const e = ecoute; e.t += dt; curseur.style.display = 'block'; curseur.style.left = X(borne(e.t, 0, R)) + '%';
    while (e.n < e.liste.length && e.liste[e.n].t <= e.t) { const q = e.liste[e.n++], b = BF.charges[q.type].bruit; if (BF.son && !J.muet()) { BF.son.voix(q.type); BF.son.bruit(b); } for (const n of [cibles[q.i], pastilles.querySelector(`[data-i="${q.i}"]`) || [...pastilles.querySelectorAll('[data-groupe]')].find((n) => n.dataset.groupe.split(' ').includes(String(q.i)))]) if (n) { n.classList.remove('bf-bat'); void n.offsetWidth; n.classList.add('bf-bat'); } }
    if (e.n >= e.liste.length && e.t > e.liste[e.liste.length - 1].t + .9) finEcoute();
  }
  /* ─── cadrans ─── */
  function regler(c, part, texte, seuil) {
    c.querySelector('.bf-aiguille').setAttribute('transform', `rotate(${-80 + borne(part, 0, 1) * 160} 40 46)`); c.querySelector('b').textContent = texte;
    if (seuil != null) { const a = Math.PI * (1 - borne(seuil, 0, .98)), x = 40 + 31 * Math.cos(a), y = 46 - 31 * Math.sin(a); c.querySelector('.bf-rouge').setAttribute('d', `M40 46L${x.toFixed(1)} ${y.toFixed(1)}A31 31 0 0 1 71 46z`); }
  }
  function dessinerCadrans() {
    const prix = BF.prix(charges), seuil = libre ? null : (m.etoiles.find((e) => / F /.test(e.t + ' ')) ? parseInt(m.etoiles.find((e) => / F /.test(e.t + ' ')).t.replace(/\s/g, ''), 10) : null), max = Math.max(1200, (m.prix || 1000) * 1.6);
    regler(cPrix, prix / max, prix + ' F', seuil ? seuil / max : null);
    const b = BF.bruitPrevu(charges); regler(cBruit, b / 10, b.toFixed(0), m.bruitMax != null ? m.bruitMax / 10 : null); cBruit.classList.toggle('bf-trop', m.bruitMax != null && b > m.bruitMax);
    const p = charges.length ? borne(5 + charges.reduce((q, c) => q + BF.charges[c.type].poussiere, 0), 0, 10) : 0; regler(cPous, p / 10, p.toFixed(0));
  }
  /* toucher le cadran du bruit le fait entendre */
  cBruit.addEventListener('click', () => { if (BF.son && !J.muet()) BF.son.bruit(BF.bruitPrevu(charges)); });
  /* ─── le levier : on le tire pour de vrai ─── */
  let tire = null;
  levier.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!pret) return; finEcoute(); fermerMenu(); tire = { y: e.clientY, k: 0 }; levier.setPointerCapture(e.pointerId); levier.classList.add('bf-tenu'); J.son('clic'); });
  levier.addEventListener('pointermove', (e) => { if (!tire) return; tire.k = borne((e.clientY - tire.y) / (J.petit() ? 46 : 70), 0, 1); poignee.style.transform = `translateY(${tire.k * 46}px)`; });
  const lacher = () => {
    if (!tire) return; const k = tire.k; tire = null; levier.classList.remove('bf-tenu');
    if (k >= .92) { if (!charges.length) J.bulle('« Il n’y a rien à faire descendre. »', { qui: 'solange', pose: 'regarde' }); else if (charges.some((c) => c.attendVers)) J.bulle('« La Jumelle cherche sa moitié. »', { qui: 'placide' }); else { J.aller('tir', { mission: m, S, charges: charges.map((c) => Object.assign({}, c)), libre }); return; } } else if (k < .15) { levier.classList.remove('bf-montre'); void levier.offsetWidth; levier.classList.add('bf-montre'); }
    poignee.style.transform = '';
  };
  levier.addEventListener('pointerup', lacher); levier.addEventListener('pointercancel', lacher);

  /* ─── un toucher à côté ferme le menu ─── */
  racine.addEventListener('pointerdown', (e) => { if (eventail && !fan.contains(e.target) && !e.target.closest('.bf-groupe, .bf-menu, .bf-signal')) { eventail = null; fan.classList.remove('bf-vu'); } }, true);
  racine.addEventListener('pointerdown', (e) => { if (choisi < 0 || !menu.classList.contains('bf-vu') || menu.contains(e.target) || e.target === zone || e.target.closest('.bf-cible, .bf-pastille')) return; choisi = -1; fermerMenu(); dessinerCalque(); dessinerTemps(); }, true);
  /* ─── la main de la première fois ─── */
  let main = null;
  const oterMain = () => { if (main) { main.remove(); main = null; } };
  function montrerMain() {
    if (J.lire('appris', false)) return; const d = items.values().next().value; if (!d) return; const acc = S.accroches.find((q) => q.id === (m.demo ? m.demo[0].accroche : 'A0')) || S.accroches[0];
    const r = d.getBoundingClientRect(), p = ou(acc); main = el('div', 'bf-main', MAIN, racine);
    main.style.setProperty('--x0', r.left + r.width / 2 + 'px'); main.style.setProperty('--y0', r.top + r.height / 2 + 'px'); main.style.setProperty('--x1', p.x + 'px'); main.style.setProperty('--y1', p.y + 'px');
  }
  /* ─── mise en place ─── */
  function cadre() {
    const p = J.petit(), rp = palette.getBoundingClientRect(), rl = poste.getBoundingClientRect(), rt = temps.getBoundingClientRect();
    const r = { x0: rp.right + (p ? 2 : 8), y0: p ? 70 : 108, x1: rl.left - (p ? 2 : 8), y1: rt.top + (p ? 0 : -2) };
    /* une bâtisse étroite monte entre la fiche et les boutons, jusqu'en haut */
    const b = S.boite, h = b.y1 + 3, l = b.x1 - b.x0, rond = S.trame && S.trame.rond, gauche = fiche.getBoundingClientRect().left + (p ? fiche.querySelector('b').offsetWidth + 26 : fiche.offsetWidth) + 4, droite = innerWidth - 70, ye = p ? 4 : 12, sx = Math.max(r.x0, innerWidth - r.x1), mil = innerWidth / 2, demi = (l + (rond ? 2 : .6)) * Math.min((r.y1 - ye) / h, (innerWidth - 2 * sx) / (l + 15)) / 2;
    if (mil - demi > gauche && mil + demi < droite) { r.y0 = ye; r.x0 = sx; r.x1 = innerWidth - sx; }
    libre0 = r; vue.z = 1; vue.x = vue.y = 0; appliquer();
  }
  /* la rue au téléphone : une petite carte, un ouvrage à la fois */
  const ouvrages = J.petit() && S.groupes && S.groupes.rue1 ? Object.keys(S.groupes).filter((k) => /^rue\d$/.test(k)).sort().map((k) => { const b = { x0: 1e9, x1: -1e9, y1: 0 }; for (const e of S.elements) if (e.groupe === k) { const l = (e.l || 1) / 2; b.x0 = Math.min(b.x0, e.x - l); b.x1 = Math.max(b.x1, e.x + l); b.y1 = Math.max(b.y1, e.y + (e.h || 1) / 2); } return b; }) : [];
  let carte = null, ouvrage = J.ouvrage || 0;
  if (ouvrages.length) {
    carte = el('div', 'bf-carte-rue', null, racine);
    const hm = Math.max(...ouvrages.map((b) => b.y1));
    ouvrages.forEach((b, k) => { const q = J.bouton(carte, '', `<i style="height:${Math.round(8 + b.y1 / hm * 22)}px"></i><b>${k + 1}</b>`, () => { if (pret) { oterMain(); montrerOuvrage(ouvrage === k ? -1 : k); } }, 'Ouvrage ' + (k + 1)); if (k === 3) el('u', null, null, carte).title = 'Odette'; });
  }
  function montrerOuvrage(k) {
    if (!carte) return; ouvrage = J.ouvrage = k; [...carte.querySelectorAll('button')].forEach((q, i) => q.classList.toggle('bf-actif', i === k));
    vue.z = 1; vue.x = vue.y = 0; appliquer(); s.dessiner(0);
    if (k >= 0) {
      /* la caméra n'est pas tout à fait à l'échelle : on approche, on mesure, on corrige */
      const R2 = libre0, b = ouvrages[k], z1 = S.boite.z1 + .5, lire = () => [s.ecran(b.x0 - 2, b.y1 + 3, z1), s.ecran(b.x1 + 2, 0, z1)];
      for (let n = 0; n < 4; n++) {
        const [p, q] = lire(), r = Math.min((R2.x1 - R2.x0) / (q.x - p.x), (R2.y1 - R2.y0 - 22) / (q.y - p.y)), z = borne(vue.z * r, 1, zMax), f = z / vue.z, cx = (R2.x0 + R2.x1) / 2, cy = R2.y1 - 20;
        vue.x = cx - ((p.x + q.x) / 2 - vue.x) * f; vue.y = cy - (q.y - vue.y) * f; vue.z = z; appliquer(); s.dessiner(0);
      }
    }
    suivre();
  }
  if (BF.prechauffer) BF.prechauffer(); /* le travailleur du tir est gardé prêt */
  (async () => {
    /* l'attente se peint d'abord ; la scène (longue la première fois) se monte derrière elle */
    await J.peint(); if (!J.vivant(jet)) return; s = J.scene(); J.toile(true); s.libre = null; s.avantRendu = () => { for (const q of s.ville ? s.ville.equipe : []) q.visible = false; }; s.humeurCharge = (q) => boudeuses[q.i] ? 'contrariee' : null;
    await J.preparerScene(); await J.chargerPlanche(); if (!J.vivant(jet)) return;
    const cs = libre ? 'libre:' + JSON.stringify([m.structure, m.params, m.trous]) : m.id;
    s.coupe(S, [], null, J.decorNeuf(s, m, S)); J.accessoires(s, m, S);
    s.marge(J.marge || { haut: 40, bas: 40, gauche: 40, droite: 40 }); await J.preparerScene(); if (!J.vivant(jet)) return; /* les nuanceurs de CE chantier, avant sa première image */
    pret = true; if (fiche.classList.contains('bf-ouverte')) repli = setTimeout(() => fiche.classList.remove('bf-ouverte'), 6000); J.analyser(cs, S).then((r) => { if (!J.vivant(jet)) return; an = r; s.analyse(r); }); dessinerPalette(); cadre(); tout(); s.dessiner(0); suivre(); attente.fin(); if (carte) montrerOuvrage(ouvrage); montrerMain();
    if (main) J.bulle('Glisse la charge sur un poteau.', { duree: 6000, cls: 'bf-aide' });
    else if (carte && !J.lire('dit:carte', false)) { J.garder('dit:carte', true); J.bulle('La carte, en haut, saute d’un ouvrage à l’autre.', { duree: 5000 }); }
    else if (!carte && S.boite.x1 - S.boite.x0 > 150 && !J.lire('dit:zoom', false)) { J.garder('dit:zoom', true); J.bulle(matchMedia('(pointer: fine)').matches ? 'Tout petit ? Tourne la molette sur le dessin.' : 'Tout petit ? Écarte deux doigts sur le dessin.', { duree: 5000 }); }
    /* le fils souffle la réponse après cinq échecs */
    const ech = libre ? 0 : J.lire('echecs:' + m.id, 0);
    if (ech >= 5 && m.demo && !charges.length) { poser(m.demo[0].type, BF.accroche(S, m.demo[0].accroche)); J.bulle('« Pardon. » La première est posée.', { qui: 'placide', pose: 'regarde' }); }
    else if (ech >= 3) J.bulle('« Maman, page 212. »', { qui: 'placide', pose: 'panique' });
  })().catch((e) => { console.error(e); g.erreurBF = e.stack || String(e); attente.texte('Le camion a calé.'); });

  /* ── pour les menus communs et la manette (bf-menu.js) ── */
  const choisie = () => { const c = pret && choisi >= 0 ? charges[choisi] : null; return c || null; };
  let ax = 0, ay = 0, ar = 0, tGeste = 0;
  const petitGeste = () => { const t = performance.now(), neuf = t - tGeste > 600; tGeste = t; if (neuf) { ax = ay = ar = 0; } return neuf; };
  /* une suite de petits gestes ne fait qu'un seul « annuler » */
  const garderGeste = (neuf) => { if (!neuf && ih > 0) { hist[ih] = JSON.stringify(charges); hist.length = ih + 1; noter(true); } else noter(); };
  const rechoisir = (id) => { choisi = charges.findIndex((c) => c.id === id); tout(); };
  /* la pièce voisine dans la direction voulue (sx vers la droite, sy vers le haut) */
  function voisinAccroche(c, sx, sy) {
    const a = BF.accroche(S, c.accroche); let best = null, score = 1e9;
    for (const q of S.accroches) {
      const d = BF.charges[c.type]; if (q.id === a.id || (d.classe && q.classe && !BF.coupe(c.type, q.classe)) || charges.some((o) => o.accroche === q.id)) continue;
      const dx = q.x - a.x, dy = q.y - a.y, av = dx * sx + dy * sy, cote = Math.abs(dx * sy - dy * sx); if (av < 0.05 || cote > av * 2) continue;
      if (av + cote * 3 < score) { score = av + cote * 3; best = q; }
    }
    return best;
  }
  const commandes = {
    pret: () => pret, libre, mission: m, id: () => (libre ? 'constructeur' : m.id),
    retour: () => (libre ? J.aller('constructeur') : J.aller('bureau', m.chapitre)),
    peutAnnuler: () => ih > 0, peutRefaire: () => ih < hist.length - 1, annuler: () => remonter(-1), refaire: () => remonter(1),
    peutVider: () => !!charges.length, vider: () => { if (charges.length) { charges = []; choisi = -1; noter(); } },
    ecouter: () => ecouter(), zoomer: (f) => { if (pret) zoomer(borne(vue.z * f, 1, zMax), innerWidth / 2, innerHeight / 2); }, recentrer: () => { if (pret) { vue.z = 1; vue.x = vue.y = 0; appliquer(); } },
    tirer() { if (!pret) return; finEcoute(); fermerMenu(); if (!charges.length) J.bulle('« Il n’y a rien à faire descendre. »', { qui: 'solange', pose: 'regarde' }); else if (charges.some((c) => c.attendVers)) J.bulle('« La Jumelle cherche sa moitié. »', { qui: 'placide' }); else J.aller('tir', { mission: m, S, charges: charges.map((c) => Object.assign({}, c)), libre }); },
    fermerCharge() { if (!menu.classList.contains('bf-vu')) return false; choisi = -1; relier = null; fermerMenu(); tout(); return true; },
    piece: {
      choisie: () => { const c = choisie(); if (!c) return null; const a = BF.accroche(S, c.accroche); return { id: c.id, nom: BF.charges[c.type].nom, x: a.x, y: a.y, z: S.boite.z1 + .5, sol: 0 }; },
      fleche: () => { const c = choisie(); return !!c && !!BF.charges[c.type].fleche; },
      temps: () => { const c = choisie(); return !!c && !auSignal(c); },
      bouger(v) {
        const c = choisie(); if (!c) return false; const neuf = petitGeste(); let fait = false;
        ax += v.dx || 0; ay += v.dy || 0;
        if (Math.abs(ax) >= .99 || Math.abs(ay) >= .99) { const h = Math.abs(ax) >= Math.abs(ay), q = voisinAccroche(c, h ? Math.sign(ax) : 0, h ? 0 : Math.sign(ay)); ax = ay = 0; if (q) { c.accroche = q.id; fait = true; } else return false; }
        if (v.dry && BF.charges[c.type].fleche) { const sens = v.dry > 0 ? 'droite' : 'gauche'; if (c.sens !== sens) { c.sens = sens; fait = true; } }
        if (v.taille && !auSignal(c)) { ar += v.taille; const n = Math.trunc(ar / .0199); if (n) { ar = 0; const t = Math.max(0, Math.round((c.t + n * .02) * 50) / 50); if (t !== c.t) { c.t = t; fait = true; } } }
        if (fait) { const id = c.id; garderGeste(neuf); rechoisir(id); }
        return true;
      },
      valider() { choisi = -1; fermerMenu(); tout(); },
      annuler() { const c = choisie(), id = c && c.id; tGeste = 0; remonter(-1); if (id != null) rechoisir(id); },
      copier() { const c = choisie(); if (!c || reste(c.type) <= 0) return; const q = voisinAccroche(c, 1, 0) || voisinAccroche(c, -1, 0) || voisinAccroche(c, 0, 1); if (!q) return; const n = Object.assign({}, c, { accroche: q.id, id: suite++ }); delete n.vers; delete n.chef; charges.push(n); choisi = charges.length - 1; noter(); },
      jeter() { if (choisie()) { charges.splice(choisi, 1); choisi = -1; noter(); } },
      voisine(sens) { if (!pret || !charges.length) return; const l = charges.map((c, i) => ({ i, p: place(i) })).sort((a, b) => a.p.x - b.p.x || a.p.y - b.p.y), k = l.findIndex((o) => o.i === choisi); choisi = l[(k + sens + l.length) % l.length].i; tout(); },
      projeter: (x, y, z) => { if (!pret) return null; const q = s.ecran(x, y, z == null ? S.boite.z1 + .5 : z); return [q.x, q.y]; }
    }
  };

  J._prepa = { get charges() { return charges; }, get vue() { return vue; }, ecran: (id) => ou(BF.accroche(S, id)), poser: (type, id, t) => { poser(type, BF.accroche(S, id)); if (t != null) { charges[charges.length - 1].t = t; noter(); } }, pret: () => pret };
  return {
    menu: commandes,
    quitter() { J._prepa = null; if (s) s.humeurCharge = null; clearTimeout(repli); finEcoute(); },
    image(dt) { if (!pret) return; if (ecoute) battre(dt); retard += dt; if (retard < .031) return; s.dessiner(retard); retard = 0; suivre(); },
    taille() { if (!pret) return; cadre(); oterMain(); if (carte) montrerOuvrage(ouvrage); s.dessiner(0); tout(); },
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
