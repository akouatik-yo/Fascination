/* La vraie manette (type Xbox), dans toute l'application. Contrat : CONTRAT.md § 2 ; mode d'emploi : NOTES.md.
   Script classique, sans dépendance ; chargé après ../menu/menu.js s'il est là. */
(function (g) {
'use strict';
const d = g.document;
if (!d || g.MANETTE) return;
const M = g.MANETTE = {};
const dansCadre = g.parent && g.parent !== g;
const ZM = 0.18, ID = 990, IDV = 991;
const NOMS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'vue', 'menu', 'LS', 'RS', 'haut', 'bas', 'gauche', 'droite'];
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
/* zone morte 0,18, courbe douce, sur la longueur du manche (pas axe par axe) */
const manche = (x, y) => { const l = Math.hypot(x, y); if (l <= ZM) return [0, 0]; const k = Math.pow(Math.min(1, (l - ZM) / (1 - ZM)), 1.6) / l; return [x * k, y * k]; };

let natif = null, distant = 0, horloge = 0, avant = 0;
let ancien = {}, utilise = false;
const doigt = { x: 0, y: 0, el: null, vu: 0, appui: null };

/* ───────── lire ───────── */
function lire() {
  if (natif) return natif;
  const L = (g.navigator.getGamepads && g.navigator.getGamepads()) || [];
  for (const p of L) if (p && p.connected !== false) return { b: p.buttons.map((x) => (typeof x === 'number' ? x : x.value || (x.pressed ? 1 : 0))), a: Array.from(p.axes) };
  return null;
}
function tourner(t) {
  horloge = 0;
  const e = distant ? null : lire();
  if (!e) return;                                   // plus de manette : plus rien ne tourne
  const dt = Math.min(0.05, Math.max(0.001, (t - (avant || t - 16)) / 1000)); avant = t;
  const cadre = M.relais && M.relais();
  if (cadre) { cacherDoigt(); try { cadre.postMessage({ voyages: 'manette', etat: e }, '*'); } catch (x) { /* */ } ancien = e; }
  else traiter(e, dt);
  boucler();
}
const boucler = () => { if (!horloge && !d.hidden) horloge = g.requestAnimationFrame(tourner); };
M.reveiller = () => { avant = 0; boucler(); };
g.addEventListener('gamepadconnected', M.reveiller);
g.addEventListener('gamepaddisconnected', () => { lacherTout(); });
d.addEventListener('visibilitychange', () => { if (d.hidden) lacherTout(); else M.reveiller(); });
/* le pont de l'application Android : MainActivity appelle MANETTE.natif({ b, a }) à chaque changement */
M.natif = (etat) => { natif = etat; M.reveiller(); };
/* dans un module ouvert par la boutique : c'est elle qui lit et transmet */
if (dansCadre) {
  let dernier = 0, veille = 0;
  g.addEventListener('message', (ev) => {
    if (ev.source !== g.parent || !ev.data || ev.data.voyages !== 'manette') return;
    const t = performance.now(); distant = 1;
    traiter(ev.data.etat, Math.min(0.05, dernier ? (t - dernier) / 1000 : 0.016)); dernier = t;
    clearTimeout(veille); veille = setTimeout(() => { distant = 0; lacherTout(); M.reveiller(); }, 600);
  });
  g.parent.postMessage({ voyages: 'manette-pret' }, '*');
}

/* ───────── le doigt lumineux : de vrais événements pointer ───────── */
const captures = {};
for (const nom of ['setPointerCapture', 'releasePointerCapture', 'hasPointerCapture']) {
  const vrai = g.Element && g.Element.prototype[nom]; if (!vrai) continue;
  g.Element.prototype[nom] = function (id) {
    if (id !== ID && id !== IDV) return vrai.call(this, id);
    if (nom === 'setPointerCapture') captures[id] = this; else if (nom === 'releasePointerCapture') delete captures[id]; else return captures[id] === this;
  };
}
function envoyer(type, cible, x, y, o) {
  if (!cible) return;
  const k = Object.assign({ bubbles: true, cancelable: true, composed: true, view: g, clientX: x, clientY: y, screenX: x, screenY: y, pointerId: ID, pointerType: 'touch', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, width: 20, height: 20, pressure: type === 'pointerup' ? 0 : 0.5 }, o);
  cible.dispatchEvent(new g.PointerEvent(type, k));
}
const sous = (x, y) => d.elementFromPoint(x, y);
M.doigt = doigt;
function montrerDoigt() {
  if (!doigt.el) {
    doigt.el = d.createElement('div'); doigt.el.className = 'mt-doigt'; d.body.appendChild(doigt.el);
    if (!doigt.x && !doigt.y) { doigt.x = g.innerWidth / 2; doigt.y = g.innerHeight / 2; }
  }
  doigt.vu = performance.now(); doigt.el.classList.add('mt-vu'); placerDoigt();
}
const placerDoigt = () => { if (doigt.el) doigt.el.style.transform = 'translate(' + doigt.x + 'px,' + doigt.y + 'px)'; };
const cacherDoigt = () => { if (doigt.el) doigt.el.classList.remove('mt-vu', 'mt-appui'); };
function bougerDoigt(x, y) {
  doigt.x = borne(x, 2, g.innerWidth - 2); doigt.y = borne(y, 2, g.innerHeight - 2); montrerDoigt();
  const a = doigt.appui; if (!a) return;
  if (Math.hypot(doigt.x - a.x, doigt.y - a.y) > 10) a.glisse = true;
  envoyer('pointermove', captures[ID] || a.cible, doigt.x, doigt.y);
}
function appuyer() {
  if (doigt.appui) return;
  if (!doigt.el || !doigt.el.classList.contains('mt-vu')) { montrerDoigt(); }
  const cible = sous(doigt.x, doigt.y); if (!cible) return;
  doigt.appui = { cible, x: doigt.x, y: doigt.y, glisse: false }; doigt.el.classList.add('mt-appui');
  envoyer('pointerdown', cible, doigt.x, doigt.y);
}
function relacher(annule) {
  const a = doigt.appui; if (!a) return; doigt.appui = null; if (doigt.el) doigt.el.classList.remove('mt-appui');
  const c = captures[ID] || a.cible; delete captures[ID];
  envoyer(annule ? 'pointercancel' : 'pointerup', c, doigt.x, doigt.y);
  if (annule || a.glisse) return;
  const fin = sous(doigt.x, doigt.y);
  if (fin && (a.cible === fin || a.cible.contains(fin) || fin.contains(a.cible))) a.cible.dispatchEvent(new g.MouseEvent('click', { bubbles: true, cancelable: true, view: g, clientX: doigt.x, clientY: doigt.y }));
}
g.addEventListener('pointerdown', (e) => { if (e.isTrusted) { cacherDoigt(); d.documentElement.classList.remove('mt-manette'); } }, true);

/* un glisser synthétique : vue (bouton droit de souris) et manches au pouce de la brique pilotage */
const tenus = {};
function glisser(cle, cible, x, y, o) {
  let t = tenus[cle];
  if (!t) { if (!cible) return; t = tenus[cle] = { cible, x, y, o }; envoyer('pointerdown', cible, x, y, o); return t; }
  t.x = x; t.y = y; envoyer('pointermove', captures[t.o.pointerId] || t.cible, x, y, t.o); return t;
}
function lacher(cle) { const t = tenus[cle]; if (!t) return; delete tenus[cle]; const c = captures[t.o.pointerId] || t.cible; delete captures[t.o.pointerId]; envoyer('pointerup', c, t.x, t.y, t.o); }
const grandeToile = () => { let best = null, s = 0; for (const c of d.querySelectorAll('canvas')) { const r = c.getBoundingClientRect(), a = r.width * r.height; if (a > s && c.offsetParent !== undefined && g.getComputedStyle(c).visibility !== 'hidden') { s = a; best = c; } } return best; };
const visible = (e) => { if (!e || !e.getClientRects().length) return false; const s = g.getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
const DISQUES = '.mn-disque,.pad';
function disque(cle, i, v) {
  const L = Array.from(d.querySelectorAll(DISQUES)).filter(visible), e = L[i];
  if (!e || (!v[0] && !v[1])) { lacher(cle); return !!e; }
  const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width * 0.34;
  const o = { pointerId: cle === 'dg' ? 992 : 993 };
  if (!tenus[cle]) glisser(cle, e, cx, cy, o);
  glisser(cle, e, cx + v[0] * R, cy + v[1] * R, o);
  return true;
}

/* ───────── le contexte ───────── */
const N = () => g.MENU && g.MENU.courant;
const dansMenu = () => !!d.querySelector('.mn .mn-bulle,.mn .mn-feuille');
const menuOuvert = () => { const n = N(); return dansMenu() || !!(n && (n.ouvert.haut || n.ouvert.bas)); };
/* ce que le module (ou la boutique : M.ecran) change sur cet écran */
function duModule() {
  const n = N(), f = M.ecran || (n && n.cfg && n.cfg.manette);
  if (!f || menuOuvert()) return {};
  try { return f() || {}; } catch (e) { console.warn(e); return {}; }
}
const atelier = () => (M.atelierActif && !menuOuvert() ? M.atelierActif() : null);

/* ───────── les boutons de l'écran (croix) ───────── */
function boutons() {
  const n = N(), racine = menuOuvert() && n ? n.racine : d;
  return Array.from(racine.querySelectorAll('button,input,select,a[href],[role="button"],[data-mn]')).filter((e) => {
    if (e.disabled || !visible(e)) return false;
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = sous(x, y);
    return r.width > 4 && !!h && (h === e || e.contains(h) || h.contains(e));
  });
}
const VERS = { haut: [0, -1], bas: [0, 1], gauche: [-1, 0], droite: [1, 0] };
function voisinBouton(dir) {
  const [ux, uy] = VERS[dir], cur = sous(doigt.x, doigt.y);
  if (cur && cur.type === 'range' && ux) { cur[ux > 0 ? 'stepUp' : 'stepDown'](); cur.dispatchEvent(new g.Event('input', { bubbles: true })); cur.dispatchEvent(new g.Event('change', { bubbles: true })); return true; }
  let best = null, s = 1e9;
  const cibles = boutons().filter((e) => e !== cur).map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, e]; }).concat((!menuOuvert() && M.points && M.points()) || []);
  for (const [cx, cy, e] of cibles) {
    const dx = cx - doigt.x, dy = cy - doigt.y, long = dx * ux + dy * uy, cote = Math.abs(dx * uy - dy * ux);
    if (long < 6) continue;
    const v = long + cote * 2.2; if (v < s) { s = v; best = [cx, cy, e]; }
  }
  if (!best) return false;
  const e = best[2]; if (!e) { bougerDoigt(best[0], best[1]); return true; }
  if (e.scrollIntoView) e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const r = e.getBoundingClientRect(); bougerDoigt(r.left + r.width / 2, r.top + r.height / 2); return true;
}

/* ───────── les gestes généraux ───────── */
function actionner(id) { const n = N(); return !!(n && n.actionner(id)); }
function revenir() {
  const n = N();
  if (doigt.appui) return relacher(true);
  if (n) {
    if (dansMenu()) { if (g.voyagesBack) g.voyagesBack(); return; }
    if (n.ouvert.bas) return n.fermer('bas');
    if (n.ouvert.haut) return n.fermer('haut');
  }
  if (g.voyagesBack && g.voyagesBack() === true) return;
  if (dansCadre) g.parent.postMessage({ voyages: 'retour' }, '*'); else if (g.voyagesRetour) g.voyagesRetour();
}
function basculer(cote) { const n = N(); if (!n) return false; if (n.ouvert[cote]) n.fermer(cote); else n.ouvrir(cote); return true; }
function principal() { const n = N(); if (!n) return; const it = n.elements('bas')[0]; if (it) n.actionner(it.id); }

/* ───────── vibration ───────── */
M.vibrer = (force, ms) => {
  const r = g.MENU && g.MENU.general && g.MENU.general.lire(); if (r && r.vibrations === false) return;
  const L = (g.navigator.getGamepads && g.navigator.getGamepads()) || [];
  for (const p of L) if (p && p.vibrationActuator) { p.vibrationActuator.playEffect('dual-rumble', { duration: ms || 60, strongMagnitude: borne(force || 0.3, 0, 1), weakMagnitude: borne(force || 0.3, 0, 1) }).catch(() => {}); return; }
  if (g.navigator.vibrate) try { g.navigator.vibrate(ms || 20); } catch (e) { /* */ }
};

/* ───────── l'aide : une bande discrète, avec les vraies couleurs ───────── */
let bande = null, tBande = 0;
M.aide = () => {
  const m = duModule(), a = atelier(), n = N(), L = [];
  const nom = (k, def) => (m[k] ? m[k].nom : def);
  if (a) L.push(['A', 'Valider'], ['B', 'Annuler'], ['X', 'Copier'], ['✚', 'Un pas'], ['LB RB', 'Pièce voisine'], ['LT', 'Fin'], ['RT', 'Tourner la vue']);
  else if (menuOuvert()) L.push(['A', 'Valider'], ['B', 'Revenir'], ['✚', 'Choisir']);
  else {
    L.push(['A', nom('A', 'Toucher')], ['B', nom('B', 'Revenir')]);
    if (m.X || n) L.push(['X', nom('X', (n && n.elements('bas')[0] && String(typeof n.elements('bas')[0].nom === 'function' ? n.elements('bas')[0].nom() : n.elements('bas')[0].nom)) || 'Action')]);
    if (m.Y || n) L.push(['Y', nom('Y', 'Pause')]);
    for (const k of ['RT', 'LT']) if (m[k]) L.push([k, m[k].nom]);
    if (m.stickG) L.push(['L', m.stickG.nom]);
    if (n) L.push(['☰', 'Menu']);
  }
  if (!bande) { bande = d.createElement('div'); bande.className = 'mt-aide'; d.body.appendChild(bande); }
  bande.innerHTML = L.filter((x) => x[1]).map(([k, t]) => '<span><b class="mt-b mt-b-' + (/^[ABXY]$/.test(k) ? k : 'n') + '">' + k + '</b>' + String(t).replace(/</g, '&lt;') + '</span>').join('');
  placerBande(); bande.classList.add('mt-vu'); clearTimeout(tBande); tBande = setTimeout(() => bande.classList.remove('mt-vu'), 5000);
};

/* en haut au centre, sous la rangée du haut ; plus bas tant qu'un panneau ou un bouton est dessous */
function placerBande() {
  const haut = parseFloat(d.documentElement.style.getPropertyValue('--mn-haut')) || 0;
  const pris = (x, y) => { let e = sous(x, y); for (; e && e !== d.body && e !== d.documentElement && e.tagName !== 'CANVAS'; e = e.parentElement) { const r = e.getBoundingClientRect(); if (r.width * r.height > g.innerWidth * g.innerHeight * 0.6) continue; if (/^(BUTTON|INPUT|SELECT)$/.test(e.tagName) || !/rgba\(.*, 0\)$|transparent/.test(g.getComputedStyle(e).backgroundColor) || g.getComputedStyle(e).backgroundImage !== 'none') return true; } return false; };
  let y = haut + 8;
  for (; y < g.innerHeight * 0.55; y += 12) {
    bande.style.top = y + 'px';
    const r = bande.getBoundingClientRect(); let libre = true;
    for (let i = 0; i <= 8 && libre; i++) for (const v of [r.top + 2, r.top + r.height / 2, r.bottom - 2]) if (pris(r.left + r.width * i / 8, v)) { libre = false; break; }
    if (libre) return;
  }
  bande.style.top = haut + 8 + 'px';
}

/* ───────── une image ───────── */
function lacherTout() {
  relacher(true); for (const k in tenus) lacher(k);
  for (const k in tenue) { const t = tenue[k]; delete tenue[k]; if (t.lacher) t.lacher(); }
  ancien = {};
}
const tenue = {};
let menuDepuis = 0;
function traiter(e, dt) {
  const b = e.b || [], a = e.a || [];
  const v = {}; NOMS.forEach((k, i) => { v[k] = b[i] || 0; });
  const g1 = manche(a[0] || 0, a[1] || 0), d1 = manche(a[2] || 0, a[3] || 0);
  const bas = (k) => v[k] > (k === 'LT' || k === 'RT' ? 0.12 : 0.5);
  const av = ancien.bouton || {};
  const presse = (k) => bas(k) && !av[k], lache = (k) => !bas(k) && av[k];
  const actif = NOMS.some(bas) || g1[0] || g1[1] || d1[0] || d1[1];
  ancien = { bouton: {} }; for (const k of NOMS) ancien.bouton[k] = bas(k);
  if (actif) {
    d.documentElement.classList.add('mt-manette');
    if (!utilise) { utilise = true; M.aide(); }
    if (N() && N()._reveiller) N()._reveiller();
  }
  if (!doigt.x && !doigt.y) { doigt.x = g.innerWidth / 2; doigt.y = g.innerHeight / 2; }
  const m = duModule();
  if (presse('menu')) { menuDepuis = performance.now(); if (!m.menu) basculer('haut'); else m.menu.faire(); }
  if (bas('menu') && menuDepuis && performance.now() - menuDepuis > 700) { menuDepuis = 0; const n = N(); if (n) n.fermer('haut'); M.aide(); }
  if (presse('vue')) { if (m.vue) m.vue.faire(); else basculer('bas'); }
  const at = atelier();
  if (at && M.atelierManette) { cacherDoigt(); M.atelierManette(at, { v, g: g1, d: d1, presse, bas, dt, revenir, vue }); return; }
  /* les boutons que le module a pris */
  const pris = {};
  for (const k of ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT']) {
    const c = m[k]; if (!c) continue; pris[k] = true;
    if (presse(k) && c.faire) c.faire();
    if (bas(k) && c.tenir) { tenue[k] = c; c.tenir(v[k], dt); }
  }
  for (const k in tenue) if (!bas(k) || !m[k]) { const t = tenue[k]; delete tenue[k]; if (t.lacher) t.lacher(); }
  if (!pris.A) { if (presse('A')) appuyer(); if (lache('A')) relacher(); }
  if (!pris.B && presse('B')) revenir();
  if (!pris.X && presse('X')) principal();
  if (!pris.Y && presse('Y')) actionner('pause');
  if (!pris.LB && presse('LB')) actionner('precedent');
  if (!pris.RB && presse('RB')) actionner('suivant');
  /* la croix : de bouton en bouton ; hors menu, elle ouvre le bas */
  for (const k of ['haut', 'bas', 'gauche', 'droite']) {
    if (!presse(k)) continue;
    if (m.croix) { m.croix.faire(k); continue; }
    const n = N();
    if (n && !menuOuvert()) {
      n.ouvrir('bas');
      const z = n.racine.querySelector(k === 'gauche' || k === 'haut' ? '.mn-gauche [data-mn]' : '.mn-bas [data-mn]') || n.racine.querySelector('.mn-bas [data-mn]');
      if (z) { const r = z.getBoundingClientRect(); bougerDoigt(r.left + r.width / 2, r.top + r.height / 2); }
    } else voisinBouton(k);
  }
  /* stick gauche : le module, sinon les manches au pouce, sinon le doigt */
  if (m.stickG) m.stickG.bouger(g1[0], g1[1], dt);
  else if (!(doigt.appui === null && !menuOuvert() && disque('dg', 0, g1)) && (g1[0] || g1[1])) {
    const h = sous(doigt.x, doigt.y), pres = h && h.closest && h.closest('button,[role="button"],input,a[href]');
    const vit = Math.max(g.innerWidth, 700) * 0.75 * (pres && !doigt.appui ? 0.45 : 1);
    bougerDoigt(doigt.x + g1[0] * vit * dt, doigt.y + g1[1] * vit * dt);
  }
  /* stick droit et gâchettes : la vue */
  if (m.stickD) m.stickD.bouger(d1[0], d1[1], dt);
  else if (!(!menuOuvert() && disque('dd', 1, d1))) vue(d1, dt);
  const z = (pris.RT ? 0 : v.RT > 0.12 ? v.RT : 0) - (pris.LT ? 0 : v.LT > 0.12 ? v.LT : 0);
  if (z && !menuOuvert()) zoom(z, dt);
  if (doigt.el && !doigt.appui && performance.now() - doigt.vu > 4000) cacherDoigt();
}
function vue(s, dt) {
  if (!s[0] && !s[1]) { lacher('vue'); return; }
  const o = { pointerId: IDV, pointerType: 'mouse', button: 2, buttons: 2 };
  let t = tenus.vue;
  /* on repart du milieu quand le glisser arrive au bord */
  if (t && (t.x < 40 || t.x > g.innerWidth - 40 || t.y < 40 || t.y > g.innerHeight - 40)) { lacher('vue'); t = null; }
  if (!t) t = glisser('vue', grandeToile(), g.innerWidth / 2, g.innerHeight / 2, o);
  if (t) glisser('vue', null, t.x + s[0] * 420 * dt, t.y + s[1] * 420 * dt, o);
}
function zoom(z, dt) {
  const c = grandeToile(); if (!c) return;
  c.dispatchEvent(new g.WheelEvent('wheel', { bubbles: true, cancelable: true, view: g, deltaY: -z * 700 * dt, clientX: g.innerWidth / 2, clientY: g.innerHeight / 2 }));
}
if (lire()) M.reveiller();
})(typeof window !== 'undefined' ? window : globalThis);
