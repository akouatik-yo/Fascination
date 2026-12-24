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
  const S = J.structure(m), s = J.scene(); J.toile(true);
  let charges = (J.lire(cle, []) || []).filter((c) => BF.charges[c.type] && BF.accroche(S, c.accroche) && (m.stock[c.type] || 0) > 0);
  let retard = 0, pret = false, an = null, choisi = -1, arme = null, ecoute = null, portee = null, R = 4;
  const hist = [JSON.stringify(charges)]; let ih = 0;
  if (!libre) J.lire('chapitre', m.chapitre);
  const attente = J.attente('Le camion démarre…');

  /* ─── le décor de l'écran ─── */
  const zone = el('div', 'bf-zone', null, racine), calque = el('div', 'bf-calque', null, racine);
  const haut = el('div', 'bf-haut', null, racine);
  J.bouton(haut, 'bf-rond', J.icones.retour, () => libre ? J.aller('constructeur') : J.aller('bureau', m.chapitre), 'Retour');
  const fiche = el('div', 'bf-contrat', `<b>${m.nom}</b><span>${m.phrase || ''}</span><i>${libre ? 'Tout est permis.' : m.etoiles[0].t}</i>`, haut);
  fiche.addEventListener('click', () => { clearTimeout(repli); fiche.classList.toggle('bf-ouverte'); });
  /* au téléphone, la demande se lit d'abord en entier, puis se replie */
  let repli = 0; if (J.petit() && !libre) fiche.classList.add('bf-ouverte');
  const outils = el('div', 'bf-outils', null, haut);
  const bd = J.bouton(outils, 'bf-rond', J.icones.defaire, () => remonter(-1), 'Annuler');
  const br = J.bouton(outils, 'bf-rond', J.icones.refaire, () => remonter(1), 'Refaire');
  J.bouton(outils, 'bf-rond', J.icones.gomme, () => { if (charges.length) { charges = []; choisi = -1; noter(); } }, 'Tout enlever');
  J.boutonSon(outils);
  const palette = el('div', 'bf-palette', null, racine);
  const temps = el('div', 'bf-temps', null, racine);
  const bEc = J.bouton(temps, 'bf-rond bf-turquoise', J.icones.oreille, () => ecouter(), 'Écouter le rythme');
  const ligne = el('div', 'bf-ligne', null, temps), regle = el('div', 'bf-regle', null, ligne), bandes = el('div', 'bf-bandes', null, ligne), pastilles = el('div', 'bf-pastilles', null, ligne), curseur = el('i', 'bf-curseur', null, ligne), loupe = el('div', 'bf-loupe', null, racine);
  const poste = el('div', 'bf-poste', null, racine), cadrans = el('div', 'bf-cadrans', null, poste);
  const cPrix = el('div', 'bf-cadran', cadran('devis'), cadrans), cBruit = el('div', 'bf-cadran', cadran('bruit'), cadrans), cPous = el('div', 'bf-cadran', cadran('poussière'), cadrans);
  const levier = el('div', 'bf-levier', LEVIER + '<span>Tire !</span>', poste), poignee = levier.querySelector('.bf-poignee');
  const anneau = el('div', 'bf-anneau', null, calque), bulleP = el('div', 'bf-portee', null, calque), menu = el('div', 'bf-menu', null, racine), fantome = el('img', 'bf-fantome', null, racine); fantome.alt = '';
  const indice = el('div', 'bf-anneau bf-indice', null, calque);

  /* ─── état ─── */
  const reste = (type) => (m.stock[type] || 0) - charges.filter((c) => c.type === type).length;
  const noter = (sansHist) => { if (!sansHist) { hist.length = ih + 1; hist.push(JSON.stringify(charges)); ih++; if (hist.length > 80) { hist.shift(); ih--; } } J.garder(cle, charges); tout(); };
  const remonter = (d) => { const n = ih + d; if (n < 0 || n >= hist.length) return; ih = n; charges = JSON.parse(hist[n]); choisi = -1; noter(true); };
  const porte = (acc) => !an || !acc.elements || !acc.elements.length ? null : Math.max(...acc.elements.map((id) => an.charge[id] || 0));

  function tout() {
    if (!pret) return;
    s.coupe(S, charges.map((c) => ({ accroche: c.accroche, type: c.type, t: c.t })), null);
    dessinerPalette(); dessinerCalque(); dessinerTemps(); dessinerCadrans(); dessinerMenu();
    bd.disabled = ih <= 0; br.disabled = ih >= hist.length - 1; levier.classList.toggle('bf-pret', charges.length > 0);
    indice.style.display = 'none';
    if (!libre && J.lire('echecs:' + m.id, 0) >= 3 && m.demo && !charges.some((c) => c.accroche === m.demo[0].accroche)) indice.style.display = 'block';
  }
  const items = new Map();
  function dessinerPalette() {
    const types = Object.keys(m.stock).filter((k) => m.stock[k] > 0 && BF.charges[k]);
    if (!items.size) { palette.classList.toggle('bf-deux', types.length > 4); for (const type of types) { const d = el('button', 'bf-charge', `<img alt="" draggable="false" src="${J.vignette(type)}"><i></i><b>${J.nom(type)}</b>`, palette); d.type = 'button'; d.setAttribute('aria-label', BF.charges[type].nom); items.set(type, d); d.addEventListener('pointerdown', (e) => prendre(e, type, -1, d)); } }
    for (const [type, d] of items) { const r = reste(type); d.querySelector('i').textContent = r > 50 ? '∞' : r; d.classList.toggle('bf-vide', r <= 0); d.classList.toggle('bf-arme', arme === type); }
  }
  /* ─── les cibles sur la coupe ─── */
  let cibles = [];
  function dessinerCalque() {
    for (const c of cibles) c.remove();
    cibles = charges.map((c, i) => { const q = el('button', 'bf-cible' + (i === choisi ? ' bf-choisie' : ''), c.sens ? `<i>${c.sens === 'gauche' ? '◀' : '▶'}</i>` : '', calque); q.type = 'button'; q.setAttribute('aria-label', BF.charges[c.type].nom); q.addEventListener('pointerdown', (e) => prendre(e, c.type, i, q)); return q; });
    suivre();
  }
  const ou = (acc) => s.ecran(acc.x, acc.y, S.boite.z1 + .5);
  function suivre() {
    charges.forEach((c, i) => { const q = cibles[i]; if (!q) return; const p = ou(BF.accroche(S, c.accroche)); q.style.transform = `translate(${p.x}px, ${p.y}px)`; });
    if (indice.style.display === 'block') { const p = ou(BF.accroche(S, m.demo[0].accroche)); indice.style.transform = `translate(${p.x}px, ${p.y}px)`; }
    if (choisi >= 0 && charges[choisi] && menu.classList.contains('bf-vu')) { const p = ou(BF.accroche(S, charges[choisi].accroche)); const w = menu.offsetWidth || 120; menu.style.left = borne(p.x - w / 2, 8, innerWidth - w - 8) + 'px'; menu.style.top = (p.y > 150 ? p.y - 96 : p.y + 40) + 'px'; }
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
    bulleP.innerHTML = (acc.classe ? `<b>${acc.classe}</b>` : `<b>${acc.genre === 'toit' ? 'toit' : 'sol'}</b>`) + (k != null ? `<span>porte ${Math.round(k * 100)} %</span><u><s style="width:${Math.round(k * 100)}%;background:${k > .7 ? '#e2553c' : k > .4 ? '#f2b52a' : '#6fb04a'}"></s></u>` : '') + (sourd ? '<em>trop gros pour elle</em>' : lourd ? '<em>elle passera au travers</em>' : '');
    bulleP.style.display = 'block'; const w = bulleP.offsetWidth; bulleP.style.transform = `translate(${borne(p.x + 30 + w > innerWidth - 8 ? p.x - 30 - w : p.x + 30, 8, innerWidth - w - 8)}px, ${borne(p.y - 74, 8, innerHeight - 90)}px)`;
  }
  /* ─── prendre et poser ─── */
  function prendre(e, type, index, noeud) {
    e.preventDefault(); e.stopPropagation(); if (!pret) return; finEcoute();
    if (index < 0 && reste(type) <= 0) { J.bulle('« Il n’en reste plus. »', { qui: 'placide', pose: 'regarde' }); return; }
    const x0 = e.clientX, y0 = e.clientY, lever = e.pointerType === 'mouse' ? 0 : J.petit() ? 40 : 56; let bouge = false, cible = null;
    noeud.setPointerCapture(e.pointerId); oterMain();
    const mv = (ev) => {
      if (!bouge && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 9) return;
      if (!bouge) { bouge = true; fantome.src = J.vignette(type); fantome.style.display = 'block'; fermerMenu(); if (index >= 0) cibles[index].style.opacity = 0; }
      fantome.style.transform = `translate(${ev.clientX}px, ${ev.clientY - lever}px)`;
      cible = viser(ev.clientX, ev.clientY - lever, type); montrerPortee(cible, type);
    };
    const fin = (ev) => {
      noeud.removeEventListener('pointermove', mv); noeud.removeEventListener('pointerup', fin); noeud.removeEventListener('pointercancel', fin);
      fantome.style.display = 'none'; montrerPortee(null);
      if (!bouge) { if (index >= 0) { choisi = choisi === index ? -1 : index; arme = null; dessinerPalette(); dessinerCalque(); dessinerMenu(); dessinerTemps(); J.son('clic'); } else { arme = arme === type ? null : type; choisi = -1; fermerMenu(); dessinerPalette(); J.son('clic'); if (arme) J.bulle('« ' + (BF.charges[type].pose || '').replace(/^« |»$/g, '') + ' »', { duree: 2600 }); } return; }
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
    const c = { accroche: acc.id, type, t }; if (d.fleche) c.sens = acc.x < (S.boite.x0 + S.boite.x1) / 2 ? 'gauche' : 'droite';
    charges.push(c); oterMain(); J.son('pose'); J.garder('appris', true);
    choisi = d.fleche || d.double ? charges.length - 1 : -1; if (reste(type) <= 0) arme = null;
    if (!J.lire('dit:' + type, false)) { J.garder('dit:' + type, true); J.bulle('« ' + d.pose.replace(/^« |»$/g, '') + ' »', { duree: 2600 }); }
    noter();
  }
  zone.addEventListener('pointerup', (e) => {
    if (!pret) return;
    if (choisi >= 0) { if (charges[choisi] && charges[choisi].attendVers) { const acc = viser(e.clientX, e.clientY, charges[choisi].type); if (acc) { charges[choisi].vers = acc.id; delete charges[choisi].attendVers; choisi = -1; noter(); return; } } choisi = -1; fermerMenu(); dessinerCalque(); dessinerTemps(); return; }
    if (arme) { const acc = viser(e.clientX, e.clientY, arme); if (acc && reste(arme) > 0) poser(arme, acc); else { arme = null; dessinerPalette(); } }
  });
  zone.addEventListener('pointermove', (e) => { if (pret && arme && e.pointerType === 'mouse') montrerPortee(viser(e.clientX, e.clientY, arme), arme); });
  zone.addEventListener('pointerleave', () => montrerPortee(null));
  function fermerMenu() { menu.classList.remove('bf-vu'); }
  function dessinerMenu() {
    menu.textContent = ''; const c = charges[choisi]; if (!c) return fermerMenu(); const d = BF.charges[c.type];
    el('b', null, J.nom(c.type), menu);
    const r = el('div', null, null, menu);
    if (d.fleche) for (const [sens, f] of [['gauche', '◀'], ['droite', '▶']]) J.bouton(r, 'bf-rond' + (c.sens === sens ? ' bf-actif' : ''), f, () => { c.sens = sens; noter(); }, 'Pousser à ' + sens);
    if (d.double) J.bouton(r, 'bf-rond bf-turquoise', '∞', () => { c.attendVers = true; fermerMenu(); J.bulle('Touche la seconde pièce.'); }, 'Seconde tête');
    J.bouton(r, 'bf-rond bf-creme', J.icones.gomme, () => { charges.splice(choisi, 1); choisi = -1; noter(); }, 'Retirer');
    menu.classList.add('bf-vu'); suivre();
  }
  /* ─── la ligne de temps ─── */
  const borneR = () => Math.max(4, Math.ceil(charges.reduce((q, c) => Math.max(q, c.t + (BF.charges[c.type].retard ? BF.charges[c.type].retard[1] : 0)), 0) + .9));
  const X = (t) => t / R * 100;
  function dessinerTemps(garde) {
    if (!garde) R = borneR();
    regle.textContent = ''; for (let i = 0; i <= R * 2; i++) { const t = i / 2, k = el('i', i % 2 ? '' : 'bf-entier', !(i % 2) && (R <= 12 || !(t % 2)) ? `<span>${t}</span>` : null, regle); k.style.left = X(t) + '%'; }
    bandes.textContent = ''; pastilles.textContent = '';
    const larg = ligne.clientWidth || 600, rangs = J.petit() ? 2 : 3, fin = [];
    charges.map((c, i) => ({ c, i })).sort((p, q) => p.c.t - q.c.t || p.i - q.i).forEach(({ c, i }) => {
      const d = BF.charges[c.type], x = c.t / R * larg; let r = 0; while (r < rangs - 1 && fin[r] != null && x - fin[r] < 34) r++; let dec = 0; if (fin[r] != null && x - fin[r] < 16) dec = fin[r] + 16 - x; fin[r] = x + dec;
      if (d.retard) { const b = el('i', 'bf-bande', null, bandes); b.style.left = X(c.t + d.retard[0]) + '%'; b.style.width = X(d.retard[1] - d.retard[0]) + '%'; }
      const p = el('button', 'bf-pastille' + (i === choisi ? ' bf-choisie' : ''), `<img alt="" draggable="false" src="${J.vignette(c.type)}">`, pastilles); p.type = 'button'; p.setAttribute('aria-label', d.nom + ' à ' + s1(c.t));
      p.style.left = `calc(${X(c.t)}% + ${dec}px)`; p.style.setProperty('--rang', r); p.style.setProperty('--c', d.couleur); p.dataset.i = i;
      p.addEventListener('pointerdown', (e) => glisser(e, i, p));
    });
  }
  function glisser(e, i, p) {
    e.preventDefault(); e.stopPropagation(); finEcoute(); const c = charges[i]; if (!c) return; const x0 = e.clientX, t0 = c.t, r = ligne.getBoundingClientRect(); let dernier = c.t;
    p.setPointerCapture(e.pointerId); p.classList.add('bf-prise'); montrerLoupe(i, e.clientX);
    const mv = (ev) => { const nt = Math.round(borne(t0 + (ev.clientX - x0) / r.width * R, 0, 20) * 10) / 10; c.t = nt; if (nt !== dernier) { dernier = nt; J.son('tic', { gain: .25, vitesse: 2 }); } p.style.left = X(Math.min(nt, R)) + '%'; const b = BF.charges[c.type].retard; if (b) dessinerBandes(); montrerLoupe(i, ev.clientX); dessinerCadrans(); };
    const fin = () => { p.removeEventListener('pointermove', mv); p.removeEventListener('pointerup', fin); p.removeEventListener('pointercancel', fin); loupe.classList.remove('bf-vu'); if (c.t !== t0) noter(); else { choisi = choisi === i ? -1 : i; dessinerCalque(); dessinerMenu(); dessinerTemps(); } };
    p.addEventListener('pointermove', mv); p.addEventListener('pointerup', fin); p.addEventListener('pointercancel', fin);
  }
  function dessinerBandes() { bandes.textContent = ''; for (const c of charges) { const d = BF.charges[c.type]; if (!d.retard) continue; const b = el('i', 'bf-bande', null, bandes); b.style.left = X(c.t + d.retard[0]) + '%'; b.style.width = X(d.retard[1] - d.retard[0]) + '%'; } }
  function montrerLoupe(i, x) {
    const c = charges[i], d = BF.charges[c.type]; let h = `<b>${d.retard ? 'vers ' : ''}${s1(c.t)}</b><div>`;
    for (let k = -6; k <= 6; k++) { const t = Math.round((c.t + k / 10) * 10) / 10; if (t < 0) continue; h += `<i class="${k ? '' : 'bf-ici'}${Math.round(t * 10) % 5 ? '' : ' bf-fort'}" style="left:${50 + k * 7.6}%"></i>`; }
    charges.forEach((q, j) => { const k = (q.t - c.t) * 10; if (j !== i && Math.abs(k) <= 6.01) h += `<s style="left:${50 + k * 7.6}%;background:${BF.charges[q.type].couleur}"></s>`; });
    loupe.innerHTML = h + '</div>'; loupe.classList.add('bf-vu'); const w = loupe.offsetWidth; loupe.style.left = borne(x - w / 2, 8, innerWidth - w - 8) + 'px'; loupe.style.bottom = (temps.offsetHeight + 8) + 'px';
  }
  function ecouter() {
    if (ecoute) return finEcoute(); if (!charges.length) return; fermerMenu(); bEc.classList.add('bf-actif');
    ecoute = { t: -.35, liste: charges.map((c, i) => ({ i, t: c.t + (BF.charges[c.type].retard ? 1.2 : 0), type: c.type })).sort((p, q) => p.t - q.t), n: 0 };
  }
  function finEcoute() { if (!ecoute) return; ecoute = null; bEc.classList.remove('bf-actif'); curseur.style.display = 'none'; }
  function battre(dt) {
    const e = ecoute; e.t += dt; curseur.style.display = 'block'; curseur.style.left = X(borne(e.t, 0, R)) + '%';
    while (e.n < e.liste.length && e.liste[e.n].t <= e.t) { const q = e.liste[e.n++], b = BF.charges[q.type].bruit; J.son(q.type === 'diva' ? 'diva' : b >= 5 ? 'boum' : 'petit', { gain: .35 + b / 14 }); for (const n of [cibles[q.i], pastilles.querySelector(`[data-i="${q.i}"]`)]) if (n) { n.classList.remove('bf-bat'); void n.offsetWidth; n.classList.add('bf-bat'); } }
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
    const r = { x0: rp.right + (p ? 4 : 14), y0: p ? 72 : 112, x1: rl.left - (p ? 4 : 14), y1: rt.top + (p ? 2 : -8) };
    /* une bâtisse étroite monte entre la fiche et les boutons, jusqu'en haut */
    const b = S.boite, h = b.y1 + 2.2, rond = S.trame && S.trame.rond, l = b.x1 - b.x0 + (rond ? 4 : 2), gauche = fiche.getBoundingClientRect().right + 8, droite = outils.getBoundingClientRect().left - 8, ye = p ? 20 : 24, mil = (r.x0 + r.x1) / 2, demi = l * (r.y1 - ye) / h / 2;
    if (mil - demi > gauche && mil + demi < droite) r.y0 = ye;
    J.cadrer(s, S, m, r);
  }
  (async () => {
    await J.preparerScene(); await J.chargerPlanche(); if (!J.vivant(jet)) return;
    const cs = libre ? 'libre:' + JSON.stringify([m.structure, m.params, m.trous]) : m.id;
    s.coupe(S, [], null, J.decorNeuf(s, m, S)); J.accessoires(s, m, S);
    pret = true; if (fiche.classList.contains('bf-ouverte')) repli = setTimeout(() => fiche.classList.remove('bf-ouverte'), 6000); J.analyser(cs, S).then((r) => { if (!J.vivant(jet)) return; an = r; s.analyse(r); }); dessinerPalette(); cadre(); tout(); s.dessiner(0); suivre(); attente.fin(); montrerMain();
    /* le fils souffle la réponse après cinq échecs */
    const ech = libre ? 0 : J.lire('echecs:' + m.id, 0);
    if (ech >= 5 && m.demo && !charges.length) { poser(m.demo[0].type, BF.accroche(S, m.demo[0].accroche)); J.bulle('« Pardon. » La première est posée.', { qui: 'placide', pose: 'regarde' }); }
    else if (ech >= 3) J.bulle('« Maman, page 212. »', { qui: 'placide', pose: 'panique' });
  })().catch((e) => { console.error(e); g.erreurBF = e.stack || String(e); attente.texte('Le camion a calé.'); });

  s && (s.avantRendu = () => { for (const q of s.ville ? s.ville.equipe : []) q.visible = false; const mpp = 1 / (s._echelle || 10), px = J.petit() ? 31 : 54, k = px * mpp / 2.55; for (const q of s.posees || []) { q.m.scale.setScalar(k); q.m.position.z = q.z + .6; } });
  J._prepa = { get charges() { return charges; }, ecran: (id) => ou(BF.accroche(S, id)), poser: (type, id, t) => { poser(type, BF.accroche(S, id)); if (t != null) { charges[charges.length - 1].t = t; noter(); } }, pret: () => pret };
  return {
    quitter() { J._prepa = null; clearTimeout(repli); finEcoute(); },
    image(dt) { if (!pret) return; if (ecoute) battre(dt); retard += dt; if (retard < .031) return; s.dessiner(retard); retard = 0; suivre(); },
    taille() { if (!pret) return; cadre(); oterMain(); s.dessiner(0); tout(); },
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
