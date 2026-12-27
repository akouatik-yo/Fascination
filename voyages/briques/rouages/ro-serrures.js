/* Le Temps des rouages — les serrures et le coffre.
   1. Le calcul (pur, essayable dans Node : essai-serrures.mjs). 2. Les scènes (pièces bâties avec ro-formes.js, rendues par ro-metal.js).
   Sons annoncés, jamais fabriqués ici : RO.dire('son', { genre, force, hauteur }) ; genres : frottement, declic, accroche, retombee, pene, volant, masse.
   Serrures idéalisées : le doigt et l'oreille, rien d'autre. */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
{
const S = RO.serrures = { liste: ['goupilles', 'cadenas', 'gorges', 'coffre'], etat: null, calcul: {} }, Q = S.calcul, PI = Math.PI, T = 2 * PI;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, modu = (x, n) => ((x % n) + n) % n;
const ecartAngle = (a) => modu(a + PI, T) - PI, vers = (x, but, pas) => (x < but ? Math.min(but, x + pas) : Math.max(but, x - pas));
const graine = (n) => { let f = n >>> 0; return () => { f = (f + 0x6D2B79F5) | 0; let t = Math.imul(f ^ (f >>> 15), 1 | f); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const melange = (n, r) => { const o = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const son = (genre, force, hauteur) => { if (RO.dire) RO.dire('son', { genre, force: force === undefined ? 0.5 : force, hauteur: hauteur === undefined ? 1 : hauteur }); };

/* ================= 1. LE CALCUL ================= */
/* Une seule accroche à la fois : sous une légère tension, le jeu fait que seul le premier élément (ordre tiré de la graine) non posé coince.
   n éléments, cibles = hauteur juste de chacun, tol = jeu ; au-delà de la cible il reste pris trop haut jusqu'au relâchement. */
const accroches = (n, cibles, tol, r) => { const A = { ordre: melange(n, r), pose: new Array(n).fill(false), trop: -1, tension: false };
  A.coince = () => (A.tension && A.trop < 0 ? A.ordre.find((i) => !A.pose[i]) : undefined);
  A.pousser = (i, h) => { /* h = hauteur sous le doigt ; rend la résistance ressentie (0..1) */ if (!A.tension) return 0.15; if (A.pose[i]) return 1; if (A.coince() !== i) return 0.15;
    if (h > cibles[i] + tol) { A.trop = i; son('retombee', 0.3, 0.6); return 1; } if (h >= cibles[i] - tol) { A.pose[i] = true; son('accroche', 0.7, 0.9 + 0.08 * i); } return 0.8; };
  A.tendre = (t) => { if (t === A.tension) return; A.tension = t; if (!t) { if (A.trop >= 0 || A.pose.some(Boolean)) son('retombee', 0.6, 0.8); A.pose.fill(false); A.trop = -1; } };
  A.tout = () => A.pose.every(Boolean); A.nombre = () => A.pose.filter(Boolean).length; return A; };

/* ---- 1. goupilles ---- */
const G = Q.G = { n: 5, x: [-104, -52, 0, 52, 104], pas: 9, haut: -30, bas: -92, avant: -150, bout: 150, tol: 2, ld: 40, sommet: 184, course: 300, jeu: 0.035 };
/* le dessus d'une clé, à l'abscisse u (clé à fond) : une ébauche limée cran par cran, pentes à 45 degrés */
Q.profil = (coups, u) => { let y = G.haut; for (let j = 0; j < G.n; j++) y = Math.min(y, G.haut - coups[j] * G.pas + Math.max(0, Math.abs(u - G.x[j]) - 7)); return Math.max(G.bas + 4, Math.min(y, G.bas + 14 + (G.bout - u) * 1.15)); };
Q.goupilles = (n) => { const r = graine(n * 7919 + 1); let code; do code = G.x.map(() => Math.floor(r() * 5)); while (new Set(code).size < 3);
  const bonne = Math.floor(r() * 4), cles = []; for (let k = 0; k < 4; k++) { let c; do c = G.x.map(() => Math.floor(r() * 5)); while (c.join() === code.join() || cles.some((d) => d.join() === c.join())); cles.push(k === bonne ? code.slice() : c); } cles.push([0, 0, 0, 0, 0]); // la dernière : l'ébauche
  const L = { code, cles, bonne, cle: (bonne + 1) % 4, ins: 0, insVers: 0, angle: 0, couple: 0, ouverte: false, essais: 0 };
  L.lk = code.map((c) => c * G.pas - G.haut); // longueur de la goupille du bas : juste quand son pied est à -lk
  L.a = accroches(G.n, code.map((_, i) => -L.lk[i] - G.bas), G.tol, r); // hauteur à pousser depuis le fond
  L.levee = new Array(G.n).fill(0); L.tenu = -1;
  L.pied = (i) => { if (L.cle >= 0 && L.ins > 0.001) { const d = (1 - L.ins) * G.course, u = G.x[i] + d; if (u <= G.bout) return Q.profil(L.cles[L.cle], u); return G.bas; } return G.bas + L.levee[i]; };
  L.alignee = (i) => (L.cle >= 0 && L.ins > 0.001 ? Math.abs(L.pied(i) + L.lk[i]) <= G.tol : L.a.pose[i]);
  L.prendre = (k) => { if (L.ins > 0.02 || L.angle > 0.02) return false; L.cle = k; L.a.tendre(false); L.levee.fill(0); return true; };
  L.tailler = (j) => { const c = L.cles[4]; if (c[j] >= 4 || (L.cle === 4 && L.ins > 0.02)) return false; c[j]++; son('frottement', 0.7, 1.4); return true; };
  L.enfoncer = (v) => { if (L.cle < 0 || L.angle > L.jeu0) return; if (L.a.tension) L.a.tendre(false); L.insVers = borne(v, 0, 1); }; L.jeu0 = G.jeu + 0.005;
  L.tourner = (c) => { L.couple = c; };
  L.tension = (t) => { if (L.ins > 0.02) return; L.a.tendre(t); if (!t) L.levee.fill(0); };
  L.pousser = (i, h) => { if (L.ins > 0.02 || L.angle > L.jeu0 + 0.1) return 0; h = borne(h, 0, G.sommet - G.ld - 40 - L.lk[i] - G.bas); L.tenu = i; const res = L.a.pousser(i, h); if (L.a.pose[i] && L.tenu === i) L.levee[i] = h; if (!L.a.pose[i]) { L.levee[i] = L.a.trop === i ? Math.max(h, -L.lk[i] - G.bas + G.tol + 2) : h; son('frottement', res * 0.4, 0.8 + h / 100); } return res; };
  L.lacher = () => { const i = L.tenu; L.tenu = -1; if (i >= 0 && !L.a.pose[i] && L.a.trop !== i) { L.levee[i] = 0; son('retombee', 0.2, 1.3); } };
  L.pas = (dt) => { const av = L.ins; L.ins = vers(L.ins, L.insVers, dt * 0.9); if (L.ins !== av) { for (let i = 0; i < G.n; i++) { const a = L.ins, p = L.pied(i); L.ins = av; const q = L.pied(i); L.ins = a; if (Math.abs(p - q) > 0.01 && Math.floor(p / 4) !== Math.floor(q / 4)) { son('declic', 0.2, 1 + i * 0.05); break; } } }
    if (L.cle >= 0 && L.ins < 0.001 && L.insVers === 0) L.levee.fill(0);
    for (let i = 0; i < G.n; i++) { if (L.a.pose[i]) { if (L.tenu !== i) L.levee[i] = vers(L.levee[i], 0, dt * 220); } /* la contre-goupille reste perchée, la goupille retombe */ else if (L.a.trop < 0 && L.tenu !== i && !L.a.tension) L.levee[i] = 0; }
    const avecCle = L.ins > 0.999, libre = avecCle ? G.x.every((_, i) => L.alignee(i)) : L.a.tension && L.a.tout(), tend = (avecCle && L.couple > 0) || (!avecCle && L.a.tension);
    const but = tend ? (libre ? PI / 2 : avecCle ? G.jeu : G.jeu * 0.25 * L.a.nombre()) : 0, an = L.angle; L.angle = vers(L.angle, but, dt * (libre || an > G.jeu ? 1.3 : 0.5));
    if (tend && !libre && an < but && L.angle >= but && avecCle) { son('accroche', 0.4, 0.55); L.essais++; }
    if (L.angle > PI / 2 - 0.001 && !L.ouverte) { L.ouverte = true; son('pene', 0.8, 1.1); } if (L.angle < 0.3) L.ouverte = false; };
  L.ouvreAvec = (coups) => G.x.every((x, i) => Math.abs(Q.profil(coups, x) + L.lk[i]) <= G.tol);
  return L; };

/* ---- 2. cadenas à combinaison ---- */
const C = Q.C = { n: 4, x: [-300, -100, 100, 300], cran: T / 10, prof: 18, faux: 7 };
Q.cadenas = (n) => { const r = graine(n * 104729 + 3), code = C.x.map(() => Math.floor(r() * 10)), faux = code.map((c) => (c + 2 + Math.floor(r() * 7)) % 10);
  const L = { code, faux, roue: [0, 0, 0, 0], vers: [0, 0, 0, 0], tenu: -1, tire: false, anse: 0, barre: 0, ouverte: false, voile: false };
  do for (let i = 0; i < 4; i++) L.roue[i] = L.vers[i] = -Math.floor(r() * 10) * C.cran; while (L.roue.every((a, i) => modu(Math.round(-a / C.cran), 10) === code[i]));
  L.chiffre = (i) => modu(Math.round(-L.roue[i] / C.cran), 10);
  /* enfoncement du doigt à ressort dans la came : pleine encoche au bon chiffre, encoche feinte peu profonde */
  L.creux = (i) => { const d = -L.roue[i] / C.cran, q = (c, p) => p * (1 - lisse(0.12, 0.42, Math.abs(modu(d - c + 5, 10) - 5))); return Math.max(q(code[i], C.prof), q(faux[i], C.faux)); };
  L.tourner = (i, a) => { if (L.ouverte) return; L.tenu = i; L.vers[i] = a; };
  L.lacher = () => { const i = L.tenu; L.tenu = -1; if (i >= 0) L.vers[i] = Math.round(L.vers[i] / C.cran) * C.cran; };
  L.composer = (i, c) => { L.vers[i] = L.roue[i] + ecartAngle(-c * C.cran - L.roue[i]); };
  L.tirer = (t) => { L.tire = t; };
  L.alignee = () => L.roue.every((_, i) => L.creux(i) > C.prof - 0.5);
  L.pas = (dt) => { for (let i = 0; i < 4; i++) { const av = L.roue[i], c0 = L.creux(i); L.roue[i] = vers(av, L.vers[i], dt * 5); if (av === L.roue[i]) continue; if (Math.floor(av / C.cran + 0.5) !== Math.floor(L.roue[i] / C.cran + 0.5)) son('declic', 0.25, 0.9 + i * 0.07); const c1 = L.creux(i); if (c1 > C.faux - 0.5 && c0 <= C.faux - 0.5) son('accroche', 0.3, 1.2); if (c1 > C.prof - 0.5 && c0 <= C.prof - 0.5) son('accroche', 0.65, 0.75 + i * 0.05); }
    const libre = L.alignee(), b = L.barre; L.barre = vers(b, L.tire && libre ? 1 : L.ouverte ? 1 : 0, dt * 2.5); if (L.tire && !libre && !L.secoue) son('retombee', 0.4, 0.7); L.secoue = L.tire && !libre;
    if (L.barre > 0.95 && !L.ouverte) { L.ouverte = true; son('pene', 0.8, 1.3); } const butA = L.ouverte ? 1 : L.tire ? 0.05 : 0; L.anse = vers(L.anse, butA, dt * (L.ouverte ? 2.2 : 0.6)); };
  L.fermer = () => { L.ouverte = false; L.tire = false; };
  return L; };

/* ---- 3. serrure à gorges ---- */
const H = Q.H = { n: 5, K: [0, -55], rb: 70, pas: 10, tol: 3, pivot: [185, 112], ys: 72, xs: 62, xg: 30, course: 80, arc: 0.37 };
H.angleDe = (lev) => lev / (H.pivot[0] - H.K[0]); // rotation d'une gorge soulevée de lev au droit de la clé
H.auStump = (lev) => H.angleDe(lev) * (H.pivot[0] - H.xg);
Q.gorges = (n) => { const r = graine(n * 15485863 + 5); let code; do code = [0, 1, 2, 3, 4].map(() => 1 + Math.floor(r() * 4)); while (new Set(code).size < 3);
  const bonne = Math.floor(r() * 3), cles = []; for (let k = 0; k < 3; k++) { let c; do c = [0, 1, 2, 3, 4].map(() => 1 + Math.floor(r() * 4)); while (c.join() === code.join() || cles.some((d) => d.join() === c.join())); cles.push(k === bonne ? code.slice() : c); }
  const L = { code, cles, bonne, cle: -1, entree: 0, entreeVers: 0, angle: -PI, angleVers: -PI, pene: 0, lev: [0, 0, 0, 0, 0], doigt: [0, 0, 0, 0, 0], tenu: -1, ouverte: false };
  L.a = accroches(5, code.map((c) => c * H.pas), H.tol, r);
  /* levée d'une gorge par le panneton : constante tant que la clé passe sous son ventre, centré sur elle */
  L.levee = (k, angle) => k * H.pas * (1 - lisse(H.arc + 0.08, H.arc + 0.5, Math.abs(ecartAngle(angle))));
  L.passe = (coups) => coups.every((c, i) => Math.abs(H.auStump(c * H.pas) - H.auStump(code[i] * H.pas)) <= H.tol);
  L.prendre = (k) => { if (L.entree > 0.01) return false; L.cle = k; L.a.tendre(false); return true; };
  L.enfoncer = (v) => { if (L.cle < 0 || Math.abs(ecartAngle(L.angle + PI)) > 0.03) return; L.entreeVers = borne(v, 0, 1); if (v > 0) L.a.tendre(false); };
  L.tourner = (a) => { if (L.entree < 0.999) return; L.angleVers = borne(a, -PI, PI); };
  L.tension = (t) => { if (L.entree > 0.01) return; if (L.ouverte && !t) return; L.a.tendre(t); };
  L.pousser = (i, h) => { if (L.entree > 0.01 || L.ouverte) return 0; h = borne(h, 0, 48); L.tenu = i; const res = L.a.pousser(i, h); if (!L.a.pose[i]) { L.doigt[i] = h; son('frottement', res * 0.4, 0.6 + h / 80); } return res; };
  L.lacher = () => { const i = L.tenu; L.tenu = -1; if (i >= 0 && !L.a.pose[i] && L.a.trop !== i && L.doigt[i] > 2) { L.doigt[i] = 0; son('retombee', 0.35, 0.8); } };
  L.pas = (dt) => { const av = L.entree; L.entree = vers(av, L.entreeVers, dt * 1.1); if (L.entree !== av && (L.entree === 0 || L.entree === 1)) son('declic', 0.4, 0.6);
    if (L.entree > 0.999) { let but = L.angleVers; const c = L.cles[L.cle], bon = L.passe(c), lim = -H.arc + 0.06;
      /* les gorges mal levées retiennent l'ergot : la clé bute au début de la course (ou à la fin, en refermant) */
      if (!bon) { if (L.pene < 0.5) but = Math.min(but, lim); else but = Math.max(but, -lim); }
      const a0 = L.angle; L.angle = vers(a0, but, dt * 2.2); if (!bon && a0 !== L.angle && L.angle === but && but !== L.angleVers) son('accroche', 0.5, 0.5);
      if (bon) { const s = borne((L.angle + H.arc) / (2 * H.arc), 0, 1); const dans = Math.abs(L.angle) <= H.arc + 0.05 || Math.abs(a0) <= H.arc + 0.05; if (dans) { const p0 = L.pene; L.pene = s; if ((p0 < 1 && s >= 1) || (p0 > 0 && s <= 0)) son('pene', 0.8, 0.7); else if (p0 !== s) son('frottement', 0.5, 0.5); } } }
    else if (L.a.tension) { const b = L.a.tout() ? 1 : 0.012 * L.a.nombre(), p0 = L.pene; L.pene = vers(p0, b, dt * 0.8); if (p0 < 1 && L.pene >= 1) son('pene', 0.8, 0.7); }
    else if (L.pene < 0.2) L.pene = vers(L.pene, 0, dt);
    for (let i = 0; i < 5; i++) { const a0 = L.lev[i]; let b = 0; if (L.entree > 0.999) b = L.levee(L.cles[L.cle][i], L.angle); else if (L.a.pose[i]) b = L.code[i] * H.pas; else if (L.a.trop === i) b = Math.max(L.doigt[i], L.code[i] * H.pas + 5); else b = L.tenu === i ? L.doigt[i] : 0; if (L.pene > 0.05 && L.pene < 0.95) b = L.code[i] * H.pas; L.lev[i] = vers(a0, b, dt * 200); if (!L.a.tension && a0 > 3 && L.lev[i] <= 0.01) son('retombee', 0.25, 0.9 + i * 0.1); }
    const o = L.pene > 0.999; if (!o && L.pene < 0.01) L.ouverte = false; else if (o) L.ouverte = true; };
  L.refermer = () => { L.a.tendre(false); L.pene = 0; L.ouverte = false; L.angle = L.angleVers = -PI; };
  return L; };

/* ---- 4. le coffre ---- */
const P = Q.P = { u: T / 100, J: T * 344 / 360, tol: 1.3, porte: 0, Rc: 200, Lb: 150, rapport: 0.25, couronne: 28 * PI / 180, n: 24, zs: 18, zp: 27, zr: 72, m: 5 };
P.volant = P.couronne / P.rapport; P.coulisse = (a) => P.Rc * Math.cos(a) + Math.sqrt(P.Lb * P.Lb - P.Rc * P.Rc * Math.sin(a) * Math.sin(a));
Q.coffre = (n) => { const r = graine(n * 32452843 + 7), entre = (a, b) => { const d = modu(a - b, 100); return d >= 12 && d <= 78; }; let a, b, c;
  do { a = Math.floor(r() * 100); b = Math.floor(r() * 100); c = Math.floor(r() * 100); } while (!entre(a, b) || !entre(c, b) || !entre(c, 0));
  const L = { comb: [a, b, c], cadran: 0, vers: 0, roue: [0, 0, 0], mu: [false, false, false], barre: 0, volant: 0, volantVers: 0, porte: 0, porteVers: 0, ouverte: false, saut: 0 };
  L.cible = [a * P.u - 3 * P.J, b * P.u, c * P.u - P.J]; // place de l'encoche sous la barre, roue 1 (la plus loin) à roue 3
  /* l'entraînement avec son jeu : chaque plateau ne pousse le suivant qu'en le rattrapant, d'un côté ou de l'autre */
  const suivre = (m, f) => (m - f > P.J ? m - P.J : m - f < 0 ? m : f);
  L.entrainer = (cad) => { L.cadran = cad; L.roue[2] = suivre(cad, L.roue[2]); L.roue[1] = suivre(L.roue[2], L.roue[1]); L.roue[0] = suivre(L.roue[1], L.roue[0]); };
  /* départ brouillé, aucun plateau près de son encoche */ do { let x = 0; for (let k = 0; k < 5; k++) { x += (k % 2 ? -1 : 1) * (1 + r() * 4) * T; L.entrainer(x); } x = ecartAngle(x) + 37 * P.u; L.cadran = L.vers = x; for (let i = 0; i < 3; i++) { L.roue[i] = x - r() * P.J; } L.roue[1] = L.roue[2] - r() * P.J; L.roue[0] = L.roue[1] - r() * P.J; } while (L.cible.some((c, i) => Math.abs(ecartAngle(L.roue[i] - c)) < 9 * P.u));
  L.nombre = () => modu(Math.round(L.cadran / P.u), 100);
  L.face = (i) => Math.abs(ecartAngle(L.roue[i] - L.cible[i])) <= P.tol * P.u;
  L.faceCame = () => Math.abs(ecartAngle(L.cadran)) <= P.tol * P.u;
  L.alignee = () => L.face(0) && L.face(1) && L.face(2) && L.faceCame();
  L.tourner = (a) => { if (L.volant > 0.01) return; L.vers = a; };
  /* aller au nombre v après avoir fait k passages, à gauche (sens +1) ou à droite (-1) */
  L.composer = (v, sens, k) => { const d = modu((v * P.u - L.vers) * sens, T); L.vers += sens * ((d < 1e-6 ? T : d) + (k - 1) * T); return L.vers; };
  L.manoeuvre = () => [[L.comb[0], 1, 4], [L.comb[1], -1, 3], [L.comb[2], 1, 2], [0, -1, 1]];
  L.tournerVolant = (v) => { L.volantVers = borne(v, 0, P.volant); };
  L.ouvrirPorte = (v) => { if (L.volant >= P.volant - 0.01) L.porteVers = borne(v, 0, 1); };
  L.sauter = () => { if (L.saut <= 0) { L.saut = 1; son('declic', 0.6, 1.6); } };
  L.pas = (dt) => { if (L.saut > 0) { L.saut = Math.max(0, L.saut - dt * 0.9); if (L.saut === 0) son('retombee', 0.3, 1.8); } const av = L.cadran;
    if (L.cadran !== L.vers) { let reste = vers(av, L.vers, dt * 4) - av; const h = P.u * 0.8; while (Math.abs(reste) > 1e-9) { const q = borne(reste, -h, h), r0 = L.roue.slice(), c0 = L.cadran; L.entrainer(c0 + q); reste -= q;
          for (let i = 0; i < 3; i++) { if (r0[i] === L.roue[i]) continue; if (Math.abs(ecartAngle(L.roue[i] - L.cible[i])) < 0.5 || Math.abs(ecartAngle(r0[i] - L.cible[i])) < 0.5) { const p = ecartAngle(r0[i] - L.cible[i]), s = ecartAngle(L.roue[i] - L.cible[i]); if (p * s <= 0 && p !== s) son('declic', 0.6, 0.8 + i * 0.18); } }
          for (let i = 0; i < 3; i++) { const m = r0[i] !== L.roue[i]; if (m && !L.mu[i]) son('accroche', 0.35, 0.55 + i * 0.1); L.mu[i] = m; } } /* un plateau rattrapé se sent sous le doigt */
      if (Math.floor(av / (5 * P.u)) !== Math.floor(L.cadran / (5 * P.u))) son('frottement', 0.25, 1.1); }
    const b = L.barre, tombe = L.alignee() || L.volant > 0.06; L.barre = vers(b, tombe ? 1 : 0, dt * 3); if (tombe && b < 1 && L.barre >= 1) son('accroche', 1, 0.5);
    const v0 = L.volant; if (L.porte < 0.001) L.volant = vers(v0, L.barre >= 1 ? L.volantVers : Math.min(L.volantVers, 0.035), dt * 0.9); if (L.volant !== v0) { if (L.barre >= 1) { if (Math.floor(v0 * 9) !== Math.floor(L.volant * 9)) son('volant', 0.6, 0.6); if (L.volant >= P.volant - 1e-6 || L.volant <= 1e-6) son('pene', 1, 0.45); } else if (L.volant >= 0.034) son('retombee', 0.7, 0.4); }
    const p0 = L.porte; L.porte = vers(p0, L.porteVers, dt * 0.11); if (L.porte !== p0) { if (Math.floor(p0 * 14) !== Math.floor(L.porte * 14) || p0 === 0) son('masse', 0.8, 0.3); } L.ouverte = L.porte > 0.999; };
  return L; };

/* ================= 2. LES SCÈNES ================= */
if (RO.formes) {
const F = RO.formes, N = F.FINIS;
/* matrices 3×4 en lignes */
const tr = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z], mul = (a, b) => { const o = new Array(12); for (let l = 0; l < 3; l++) for (let c = 0; c < 4; c++) o[l * 4 + c] = a[l * 4] * b[c] + a[l * 4 + 1] * b[4 + c] + a[l * 4 + 2] * b[8 + c] + (c === 3 ? a[l * 4 + 3] : 0); return o; };
const rz = (a) => [Math.cos(a), -Math.sin(a), 0, 0, Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0], rx = (a) => [1, 0, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, 0, Math.sin(a), Math.cos(a), 0], ry = (a) => [Math.cos(a), 0, Math.sin(a), 0, 0, 1, 0, 0, -Math.sin(a), 0, Math.cos(a), 0], ech = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
const autour = (x, y, z, m) => mul(tr(x, y, z), mul(m, tr(-x, -y, -z)));
/* outils de forme (coordonnées absolues de la scène) */
const mat = (M, n, f) => { M.mat = F.mat(n); M.fini = f === undefined ? N.trait : N[f] === undefined ? f : N[f]; };
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const rond = (x0, y0, x1, y1, r, k) => { const o = []; k = k || 6; for (const [cx, cy, a] of [[x1 - r, y0 + r, -PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, PI / 2], [x0 + r, y0 + r, PI]]) for (let i = 0; i <= k; i++) { const t = a + PI / 2 * i / k; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return o; };
const cercle = (x, y, r, k) => { const o = []; for (let i = 0; i < (k || 48); i++) { const a = T * i / (k || 48); o.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } return o; };
const trou = (x, y, r, k) => cercle(x, y, r, k || 20).reverse();
const plaque = (M, boucles, z0, z1, c, fin) => F.plaque(M, boucles, z0, z1, fin ? c || 0 : 0, fin > 1 ? (c || 0) * 0.5 : 0);
/* cylindre chanfreiné le long de z, y ou x */
const profilCyl = (r, a, b, c) => [[0, b, 0], [r - c, b, 0], [r, b - c, 1], [r, a + c, 0], [r - c, a, 1], [0, a, 0]];
const seg = (fin, n) => (fin > 1 ? n : fin ? Math.max(12, n >> 1) : Math.max(8, n >> 2));
const cylZ = (M, x, y, r, z0, z1, fin, c) => F.revolution(M, profilCyl(r, z0, z1, c === undefined ? r * 0.12 : c), seg(fin, 48), { x, y });
const cylY = (M, x, z, r, y0, y1, fin, c) => F.vers(M, F.debout(x, 0, z), () => F.revolution(M, profilCyl(r, y0, y1, c === undefined ? r * 0.12 : c), seg(fin, 40)));
const cylX = (M, y, z, r, x0, x1, fin, c) => F.vers(M, [0, 0, -1, 0, 1, 0, 1, 0, 0, 0, y, z], () => F.revolution(M, profilCyl(r, x0, x1, c === undefined ? r * 0.12 : c), seg(fin, 40)));
const vis = (M, x, y, z, r, fin) => F.vis(M, x, y, z, r, fin, (x * 0.07 + y * 0.13) % 3);
/* ressort à boudin vertical, de y = 0 à h (on l'écrase en changeant son échelle) */
const boudin = (M, x, y, z, r, h, tours, fil, fin) => { const k = fin > 1 ? 16 : fin ? 10 : 6, L = []; for (let i = 0; i <= tours * k; i++) { const a = T * i / k; L.push([x + Math.cos(a) * r, y + h * i / (tours * k), z + Math.sin(a) * r]); } F.tube(M, L, fil, fin > 1 ? 8 : fin ? 6 : 4, false); };
/* chiffres gravés : traits dans une boîte de 2 × 4 */
const CH = ['00 20 24 04 00', '03 14 10', '03 04 24 23 00 20', '04 24 12 21 20 00', '14 01 21|13 10', '24 04 02 12 21 20 00', '24 04 00 20 22 02', '04 24 10', '00 20 24 04 00|02 22', '22 02 04 24 20 00'].map((s) => s.split('|').map((t) => t.split(' ').map((p) => [+p[0] - 1, +p[1] - 2])));
const chiffre = (M, d, place, taille, fil, fin) => { for (const t of CH[d]) { const L = []; t.forEach((p, i) => { if (i) { const a = t[i - 1]; for (let k = 1; k <= 3; k++) L.push(place((a[0] + (p[0] - a[0]) * k / 3) * taille / 4, (a[1] + (p[1] - a[1]) * k / 3) * taille / 4)); } else L.push(place(p[0] * taille / 4, p[1] * taille / 4)); }); F.tube(M, L, fil, fin > 1 ? 6 : 4, false, 1); } };

/* surface tournée autour d'un axe parallèle à x (hauteur yc, z = 0), entre deux angles : y = yc + r·sin a, z = r·cos a ; profil [x, r, usure] ;
   les deux tranches de la coupe (jusqu'au rayon ri) sont polies */
const secteur = (M, yc, profil, ri, a0, a1, fin, mm) => { const n = fin > 1 ? 40 : fin ? 22 : 12; mat(M, mm, 'trait');
  for (let j = 0; j < profil.length - 1; j++) { const [x0, r0, u0] = profil[j], [x1, r1, u1] = profil[j + 1], l = Math.hypot(x1 - x0, r1 - r0) || 1, nx = -(r1 - r0) / l, nr = (x1 - x0) / l, d = M.n;
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, sa = Math.sin(a), ca = Math.cos(a); M.s(x0, yc + r0 * sa, r0 * ca, nx, nr * sa, nr * ca, u0 || 0, 1, 0, 0); M.s(x1, yc + r1 * sa, r1 * ca, nx, nr * sa, nr * ca, u1 || 0, 1, 0, 0); }
    for (let i = 0; i < n; i++) { const u = d + i * 2; M.t(u, u + 1, u + 3); M.t(u, u + 3, u + 2); } }
  mat(M, mm, 'poli'); for (const [a, s] of [[a0, -1], [a1, 1]]) { const sa = Math.sin(a), ca = Math.cos(a); for (let j = 0; j < profil.length - 1; j++) { const [x0, r0] = profil[j], [x1, r1] = profil[j + 1], d = M.n; for (const [x, r] of [[x0, ri], [x0, r0], [x1, r1], [x1, ri]]) M.s(x, yc + r * sa, r * ca, 0, s * ca, -s * sa, 0.25, 1, 0, 0); M.t(d, d + 1, d + 2); M.t(d, d + 2, d + 3); } } };
/* le socle : la même famille sous chaque objet (noyer mouluré, filet et pieds de laiton) */
const socle = (Sc, x0, x1, y) => Sc.ajoute('socle', -0.4, (M, fin) => { mat(M, 'noyer', 'poli'); plaque(M, [rond(x0, y - 34, x1, y, 7)], -96, 84, 8, fin); plaque(M, [rond(x0 - 14, y - 50, x1 + 14, y - 34, 6)], -108, 96, 5, fin);
  mat(M, 'laiton', 'poli'); plaque(M, [rect(x0 + 10, y - 27, x1 - 10, y - 21)], 84, 87, 1.5, fin); for (const x of [x0 + 24, x1 - 24]) F.vers(M, F.debout(x, y - 76, 50), () => F.revolution(M, [[0, 26, 0], [17, 25, 0], [21, 17, 1], [15, 10, -0.6], [24, 3, 0.5], [22, 0, 0], [0, 0, 0]], seg(fin, 40))); });
/* une ferrure d'angle : laiton chantourné, émail bleu à étoile d'or, comme sous les arches de la grande horloge ; (sx, sy) vers l'intérieur */
const ferrure = (M, x, y, sx, sy, t, z0, z1, fin) => { const q = (u, v) => [x + sx * u * t, y + sy * v * t], bord = (pts) => { const o = F.lisser(pts.map(([u, v]) => q(u, v)), fin > 1 ? 7 : 3); return F.aire(o) < 0 ? o.reverse() : o; };
  mat(M, 'laiton', 'poli'); plaque(M, [bord([[0, 0], [0.55, 0], [1, 0], [0.92, 0.14], [0.68, 0.15], [0.42, 0.24], [0.24, 0.42], [0.15, 0.68], [0.14, 0.92], [0, 1], [0, 0.55], [0, 0]])], z0, z1, 3, fin);
  mat(M, 'email-nuit', 'poli'); plaque(M, [[q(0.05, 0.05), q(0.42, 0.06), q(0.2, 0.2), q(0.06, 0.42)]], z1, z1 + 1.5, 0.8, fin); mat(M, 'or', 'poli'); const c = q(0.16, 0.16); F.facettes(M, F.etoile(c[0], c[1], t * 0.075, 8, 0.35), c[0], c[1], z1 + 2, t * 0.03); for (const [u, v] of [[0.7, 0.07], [0.07, 0.7]]) { const k = q(u, v); vis(M, k[0], k[1], z1, t * 0.045, fin); } };
/* ---- une pièce de scène : dessin(M, fin) en coordonnées de la scène (ou autour de l'origine si « local ») ; pose() rend sa matrice ---- */
const scene = () => { const Sc = { pieces: [] }; Sc.ajoute = (id, couche, dessin, pose, local) => { const M = F.maille(); dessin(M, 0); const g = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < M.P.length; i += 3) for (let k = 0; k < 3; k++) { g[k] = Math.min(g[k], M.P[i + k]); g[k + 3] = Math.max(g[k + 3], M.P[i + k]); }
    const c = local ? [0, 0, 0] : [(g[0] + g[3]) / 2, (g[1] + g[4]) / 2, (g[2] + g[5]) / 2], R = Math.max(8, Math.hypot(g[3] - g[0], g[4] - g[1]) / 2);
    Sc.pieces.push({ id, couche, c, pose, local, R, donnee: { id, type: 'surmesure', p: [c[0], c[1]], z: c[2], ep: Math.max(2, (g[5] - g[2]) / 2), r: R, module: Math.max(1, Math.min(14, R * 0.05)), dessin: (Mm, fin) => { const d = Mm.n; dessin(Mm, fin); for (let i = d; i < Mm.n; i++) { Mm.P[i * 3] -= c[0]; Mm.P[i * 3 + 1] -= c[1]; Mm.P[i * 3 + 2] -= c[2]; } for (let i = 0; i < Mm.D.length; i++) Mm.I.push(Mm.D[i]); Mm.D.length = 0; } } }); }; return Sc; };
F.surmesure = (M, o, fin) => o.dessin(M, fin);
const CACHE = ech(0, 0, 0);

/* ================= goupilles : un cylindre coupé en deux ================= */
const sG = (L) => { const Sc = scene(), A = -66, HS = G.sommet; // axe du barillet
  const plug = () => autour(0, A, 0, rx(-L.angle)), murs = (x0, x1) => { const o = []; let a = x0; for (const x of G.x) { o.push([a, x - 17]); a = x + 17; } o.push([a, x1]); return o; };
  /* le corps fixe : moitié arrière ronde, quart avant sous le barillet, deux colliers ronds aux bouts, chapeau rond au-dessus des ressorts */
  Sc.ajoute('corps-rond', -1.2, (M, fin) => { secteur(M, A, [[-148, 78, 0], [-142, 84, 1], [154, 84, 1], [160, 78, 0]], 67, PI / 2, 2 * PI - 0.85, fin, 'laiton'); });
  Sc.ajoute('rosette', -0.2, (M, fin) => { mat(M, 'laiton', 'poli'); F.vers(M, [0, 0, -1, 0, 1, 0, 1, 0, 0, 0, A, 0], () => F.revolution(M, [[44, -162, 0], [50, -168, 1], [62, -169, 0.6], [70, -163, -0.6], [82, -164, 1], [94, -160, 1], [96, -152, 0], [90, -146, 0.8], [66, -145, 0]], seg(fin, 72))); });
  Sc.ajoute('fond-de-course', -0.2, (M, fin) => { mat(M, 'laiton', 'poli'); F.vers(M, [0, 0, -1, 0, 1, 0, 1, 0, 0, 0, A, 0], () => F.revolution(M, [[20, 158, 0], [86, 158, 0], [93, 163, 1], [93, 172, 0.6], [84, 176, -0.6], [80, 182, 1], [44, 184, 0], [34, 190, 1], [20, 190, 0]], seg(fin, 72))); });
  Sc.ajoute('fond', -1.6, (M, fin) => { mat(M, 'laiton', 'trait'); plaque(M, [rond(-150, 2, 164, HS + 26, 20)], -54, -34, 6, fin); });
  Sc.ajoute('corps', -0.6, (M, fin) => { mat(M, 'laiton', 'poli'); const q = [[-146, 1]]; for (const x of G.x) q.push([x - 17, 1], [x - 17, HS], [x + 17, HS], [x + 17, 1]); q.push([160, 1], [160, HS + 26], [-146, HS + 26]); plaque(M, [q], -34, -6, 4, fin);
    for (const x of G.x) { mat(M, 'acier', 'rond'); cylZ(M, x, HS + 13, 10, -8, 0, fin); F.vis(M, x, HS + 13, 0, 8, fin, 0.4 + x); } });
  Sc.ajoute('rondeurs', -0.3, (M, fin) => { mat(M, 'laiton', 'trait'); for (const x of [-148, 162]) cylY(M, x, -24, 17, 0, HS + 28, fin, 5); mat(M, 'laiton', 'poli'); cylX(M, HS + 36, -24, 24, -160, 174, fin, 12); mat(M, 'or', 'poli'); for (const x of [-112, 126]) cylX(M, HS + 36, -24, 26, x, x + 9, fin, 3); });
  /* le barillet : un vrai cylindre ; la coupe (polie) montre les chambres, le reste (brossé) le fait voir rond quand il tourne */
  Sc.ajoute('barillet-rond', 0.3, (M, fin) => { secteur(M, A, [[-146, 58, 0], [-140, 64, 1], [150, 64, 1], [156, 58, 0]], 20, PI / 2, 2 * PI - 0.49, fin, 'laiton'); mat(M, 'or', 'poli'); const g = 2 * PI - 0.95; for (const x of G.x) { const l = []; for (let k = 0; k <= 24; k++) { const a = T * k / 24, da = Math.sin(a) * 9 / 64; l.push([x + Math.cos(a) * 9, A + 65 * Math.sin(g + da), 65 * Math.cos(g + da)]); } F.tube(M, l, 1.8, 6, false); } }, plug);
  Sc.ajoute('barillet', 0, (M, fin) => { mat(M, 'laiton', 'poli'); for (const [a, b] of murs(-146, 156)) plaque(M, [rect(a, -96, b, -1.5)], -28, -8, 2.5, fin); plaque(M, [rect(-146, -124, 156, -95)], -28, -8, 3, fin); mat(M, 'acier', 'poli'); cylX(M, A, 0, 16, 150, 204, fin); }, plug);
  const Hr = HS - 37;
  G.x.forEach((x, i) => { const haut = () => Math.max(L.pied(i) + L.lk[i], L.a.pose[i] ? 1.5 : -200), tourne = () => L.angle > 0.06;
    Sc.ajoute('pointe-' + i, 0.5, (M, fin) => { mat(M, i % 2 ? 'acier' : 'laiton', 'poli'); const l = L.lk[i]; F.vers(M, F.debout(x, 0, 0), () => F.revolution(M, [[0, l, 0], [13, l, 0], [15, l - 2.5, 1], [15, 19, 0], [14.2, 14, 0], [12, 8.5, 0], [8.5, 3.8, 0.4], [4, 0.9, 0.6], [0, 0, 0]], seg(fin, 40), { vif: 0.3 })); }, () => mul(plug(), tr(0, tourne() ? -L.lk[i] : L.pied(i), 0)));
    Sc.ajoute('contre-' + i, 0.5, (M, fin) => { mat(M, i % 2 ? 'laiton' : 'acier', 'poli'); F.vers(M, F.debout(x, 0, 0), () => F.revolution(M, [[0, G.ld, 0], [8, G.ld - 1.5, 0], [13, G.ld - 6, 0.6], [15, G.ld - 11, 0], [15, 3, 0], [12, 0, 1], [0, 0, 0]], seg(fin, 40), { vif: 0.3 })); }, () => tr(0, Math.max(tourne() ? 1.5 : haut(), -100), 0));
    Sc.ajoute('ressort-' + i, 0.5, (M, fin) => { mat(M, 'acier', 'poli'); boudin(M, x, 0, 0, 11, Hr, 10, 2.4, fin); }, () => { const b = Math.min(HS - 12, (tourne() ? 1.5 : haut()) + G.ld - 7); return autour(x, 0, 0, mul(tr(0, b, 0), ech(1, (HS - b) / Hr, 1))); }); });
  /* le pêne : une coulisse que mène le maneton du bout du barillet */
  Sc.ajoute('maneton', 0.7, (M, fin) => { mat(M, 'acier', 'rond'); cylX(M, A, 0, 22, 192, 206, fin); plaque(M, [rond(194, A - 9, 214, A + 9, 4)], -50, 6, 2, fin); cylX(M, A, -44, 8, 206, 240, fin); }, plug);
  Sc.ajoute('pene', -0.7, (M, fin) => { mat(M, 'acier', 'poli'); plaque(M, [rond(222, -116, 262, 188, 8)], -34, -16, 5, fin); mat(M, 'laiton', 'poli'); plaque(M, [rect(212, A - 26, 272, A - 11)], -54, -34, 2.5, fin); plaque(M, [rect(212, A + 11, 272, A + 26)], -54, -34, 2.5, fin); }, () => tr(0, -55 * Math.sin(L.angle), 0));
  Sc.ajoute('platine', -1.5, (M, fin) => { mat(M, 'laiton', 'poli'); plaque(M, [rond(176, -150, 296, 228, 34)], -74, -58, 6, fin); mat(M, 'acier', 'rond'); for (const y of [-126, 206]) vis(M, 274, y, -58, 10, fin); });
  Sc.ajoute('gache', -0.9, (M, fin) => { mat(M, 'laiton', 'poli'); plaque(M, [[[204, 136], [220, 136], [220, 196], [264, 196], [264, 136], [280, 136], [280, 214], [204, 214]]], -58, -6, 4, fin); for (const x of [210, 264]) { plaque(M, [rect(x, -102, x + 10, -74)], -58, -8, 2, fin); plaque(M, [rect(x, 80, x + 10, 110)], -58, -8, 2, fin); } });
  Sc.ajoute('doigt-tension', 0.9, (M, fin) => { mat(M, 'rubis', 'poli'); cylZ(M, 250, -122, 13, -58, -20, fin); mat(M, 'or', 'rond'); F.revolution(M, [[14, -34, 0], [20, -30, 1], [14, -24, 0]], seg(fin, 40), { x: 250, y: -122 }); }, () => (L.a.tension ? autour(250, -122, -58, ech(1.25, 1.25, 1.4)) : tr(0, 0, 0)));
  /* les clés : laiton poli, anneau galbé et percé, gravure, taillage net */
  const cle = (M, fin, coups) => { mat(M, 'laiton', 'poli'); const x0 = -158, pts = [[x0, G.bas + 2], [G.bout - 14, G.bas + 2], [G.bout, G.bas + 14]]; for (let u = G.bout - 1; u > -146; u -= fin > 1 ? 1.5 : 3) pts.push([u, Q.profil(coups, u)]); pts.push([-146, G.haut], [x0, G.haut]); plaque(M, [pts], -7, 7, 3, fin);
    mat(M, 'or', 'poli'); cylX(M, A - 15, 6.5, 2.4, -146, G.bout - 30, fin); cylX(M, A - 7, 6.5, 1.2, -146, G.bout - 50, fin);
    mat(M, 'laiton', 'poli'); plaque(M, [rond(-172, G.bas - 8, -156, G.haut + 8, 6)], -11, 11, 4, fin);
    const bx = -238, gal = (k, a) => k * (1 + 0.075 * Math.cos(4 * a)), tour = (k, z, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = T * i / n; o.push([bx + Math.cos(a) * gal(k, a), A + Math.sin(a) * gal(k, a), z]); } return o; }, nb = fin > 1 ? 96 : fin ? 56 : 28;
    plaque(M, [tour(68, 0, nb).slice(0, -1).map((q) => [q[0], q[1]]), trou(bx - 6, A, 27, fin ? 40 : 20), trou(bx + 41, A, 8), trou(bx - 6, A + 45, 6.5), trou(bx - 6, A - 45, 6.5)], -8, 8, 5, fin);
    F.tube(M, tour(61, 8, nb), 4.5, fin > 1 ? 12 : 6, false); mat(M, 'or', 'poli'); const c = []; for (let i = 0; i <= 40; i++) { const a = T * i / 40; c.push([bx - 6 + Math.cos(a) * 34, A + Math.sin(a) * 34, 8]); } F.tube(M, c, 2.6, 8, false); };
  if (L.cle >= 0) Sc.ajoute('cle', 0.2, (M, fin) => cle(M, fin, L.cles[L.cle]), () => mul(plug(), tr(-(1 - L.ins) * G.course, 0, 0)));
  S.trousseau = []; for (let k = 0; k < 5; k++) { const x = k < 3 ? -566 + k * 164 : -484 + (k - 3) * 164, y = k < 3 ? -178 : -246; S.trousseau.push([x, y]); Sc.ajoute('trousseau-' + k, 0, (M, fin) => { const n = M.n; cle(M, fin, L.cles[k]); for (let i = n; i < M.n; i++) { M.P[i * 3] = x + (M.P[i * 3] + 80) * 0.33; M.P[i * 3 + 1] = y + (M.P[i * 3 + 1] - A) * 0.42; M.P[i * 3 + 2] *= 0.5; } }, () => (L.cle === k ? tr(0, 0, 22) : tr(0, 0, 0))); }
  socle(Sc, -150, 290, -200);
  Sc.ajoute('pied', -0.5, (M, fin) => { mat(M, 'laiton', 'poli'); for (const x of [-96, 110]) plaque(M, [[[x - 34, -200], [x + 34, -200], [x + 22, -140], [x - 22, -140]]], -60, -20, 6, fin); });
  Sc.boites = [[-642, -272, -20, -150, 40, 12], [-150, -276, -100, 300, 256, 90], [-600, -275, -20, -60, -150, 10]];
  return Sc; };

/* ================= cadenas : un vieux ventru à quatre molettes ================= */
const sC = (L) => { const Sc = scene(), R = 87, rc = 54;
  const galbe = (k, fin) => { const d = [[0, 148], [200, 150], [356, 146], [414, 108], [446, 30], [450, -70], [424, -170], [350, -246], [210, -292], [0, -306]], p = d.concat(d.slice(1, -1).reverse().map(([x, y]) => [-x, y])); p.push(p[0]); const o = F.lisser(p, fin > 1 ? 9 : fin ? 5 : 3).slice(0, -1).map(([x, y]) => [x * k, (y + 75) * k - 75]); return F.aire(o) < 0 ? o.reverse() : o; };
  const fil = (M, pts, z, r, fin) => { const l = pts.map(([x, y]) => [x, y, z]); l.push(l[0]); F.tube(M, l, r, fin > 1 ? 10 : 5, false); };
  Sc.ajoute('boitier-dos', -1.5, (M, fin) => { mat(M, 'laiton', 'perle'); plaque(M, [galbe(0.985, fin)], -66, -42, 9, fin); });
  Sc.ajoute('boitier-flanc', -0.6, (M, fin) => { mat(M, 'laiton', 'trait'); plaque(M, [galbe(1, fin), galbe(0.94, fin).reverse()], -42, 36, 8, fin); });
  /* la plaque de face, ajourée et gravée */
  Sc.ajoute('plaque', 1.9, (M, fin) => { const jours = C.x.map((x) => rond(x - 58, -232, x + 58, -112, 40, fin ? 8 : 4).reverse()); mat(M, 'laiton', 'poli'); plaque(M, [galbe(0.995, fin), ...C.x.map((x) => trou(x, 0, 93, fin ? 72 : 32)), ...jours], 36, 48, 5, fin);
    mat(M, 'or', 'poli'); fil(M, galbe(0.955, fin), 49, 3.2, fin); for (const x of C.x) { fil(M, cercle(x, 0, 96.5, fin ? 72 : 32), 49, 2.2, fin); fil(M, rond(x - 66, -240, x + 66, -104, 46, fin ? 8 : 4), 49, 2, fin); }
    for (const x of [-200, 0, 200]) { F.facettes(M, F.etoile(x, 118, 18, 8, 0.36), x, 118, 49, 7); F.facettes(M, F.etoile(x, -104, 15, 6, 0.36), x, -104, 49, 6); for (const s of [-1, 1]) { const l = []; for (let k = 0; k <= 30; k++) { const t = k / 30, a = t * 2.6 * PI, q = 22 * (1 - 0.72 * t); l.push([x + s * (34 + 22 - Math.cos(a) * q), 118 + Math.sin(a) * q * 0.7 * s, 49]); } F.tube(M, l, 2.2, 6, false); } }
    mat(M, 'acier', 'rond'); for (const [x, y] of [[-396, 70], [396, 70], [-372, -188], [372, -188], [0, -268]]) vis(M, x, y, 48, 15, fin); });
  for (const s of [-1, 1]) Sc.ajoute('guide' + s, -0.4, (M, fin) => { mat(M, 'laiton', 'poli'); for (const k of [-1, 1]) plaque(M, [rect(s * 332 + k * 46 - 11, 140, s * 332 + k * 46 + 11, 196)], -36, 16, 4, fin); });
  Sc.ajoute('anse', -0.9, (M, fin) => { mat(M, 'acier', 'poli'); const l = [[-332, -16, -16]]; for (let y = 20; y <= 200; y += 30) l.push([-332, y, -16]); for (let i = 0; i <= 32; i++) { const a = PI - PI * i / 32; l.push([332 * Math.cos(a), 208 + 152 * Math.sin(a), -16]); } for (let y = 184; y >= 92; y -= 23) l.push([332, y, -16]); F.tube(M, l, 34, fin > 1 ? 32 : fin ? 18 : 10, false);
      mat(M, 'acier', 'rond'); cylY(M, 332, -16, 19, 72, 94, fin); cylY(M, 332, -16, 34, 92, 104, fin); cylY(M, -332, -16, 44, -32, -14, fin); mat(M, 'laiton', 'poli'); for (const x of [-332, 332]) cylY(M, x, -16, 40, 196, 214, fin, 7); }, () => tr(0, 6 * L.barre + 104 * lisse(0, 1, L.anse), 0));
  C.x.forEach((x, i) => { const cam = -15;
    Sc.ajoute('molette-' + i, 1.1, (M, fin) => { mat(M, 'laiton', 'poli'); const n = fin > 1 ? 8 : 4, z = 50, out = []; for (let k = 0; k < z * n; k++) { const a = T * k / (z * n), q = R + (k % n < n / 2 ? 4 : 0); out.push([Math.cos(a) * q, Math.sin(a) * q]); } plaque(M, [out, trou(0, 0, 54, fin ? 64 : 28)], -11, 11, 3, fin);
        mat(M, 'email-blanc', 'poli'); F.revolution(M, [[55, 11, 0], [57, 15, 1], [83, 15, 0], [85, 11, 0]], seg(fin, 96)); mat(M, 'or', 'poli'); for (const q of [55.5, 84.5]) F.revolution(M, [[q - 2, 14, 0], [q, 17.5, 1], [q + 2, 14, 0]], seg(fin, 72));
        mat(M, 'email-nuit', 'satin'); for (let d = 0; d < 10; d++) { const a = d * C.cran, c = Math.cos(a), s = Math.sin(a); chiffre(M, d, (u, v) => [c * u - s * (70 + v), s * u + c * (70 + v), 16], 21, 3.3, fin); }
        mat(M, 'acier', 'trait'); for (let k = 0; k < 3; k++) { const a = T * k / 3 + 0.5; F.vers(M, F.tourne(a), () => plaque(M, [rect(-5, rc - 8, 5, 62)], -13, -7, 1, fin)); } },
      () => mul(tr(x, 0, 20), rz(L.roue[i])), true);
    Sc.ajoute('came-' + i, -0.9, (M, fin) => { mat(M, i % 2 ? 'or' : 'acier', 'soleil'); const pts = [], n = 200; for (let k = 0; k < n; k++) { const a = T * k / n, d = (c) => Math.abs(ecartAngle(a - (PI + c * C.cran))), q = (c, p) => p * (1 - lisse(0.15, 0.24, d(c))), r = rc - Math.max(q(L.code[i], C.prof), q(L.faux[i], C.faux)); pts.push([-Math.sin(a) * r, Math.cos(a) * r]); } plaque(M, [pts], cam - 10, cam + 10, 3, fin); mat(M, 'acier', 'rond'); cylZ(M, 0, 0, 17, cam - 14, cam + 17, fin); mat(M, 'rubis', 'poli'); cylZ(M, 0, 0, 7, cam + 16, cam + 21, fin); }, () => mul(tr(x, 0, 20), rz(L.roue[i])), true);
    Sc.ajoute('doigt-' + i, 0.6, (M, fin) => { mat(M, 'acier', 'poli'); plaque(M, [[[x - 9, -63], [x, -rc], [x + 9, -63], [x + 9, -138], [x - 9, -138]]], 0, 14, 2.5, fin); mat(M, 'laiton', 'poli'); plaque(M, [rect(x - 20, -148, x + 20, -136)], -2, 16, 2, fin); }, () => tr(0, L.creux(i), 0));
    Sc.ajoute('ressort-' + i, 0.6, (M, fin) => { mat(M, 'acier', 'poli'); boudin(M, x, 0, 7, 13, 44, 6, 2.6, fin); }, () => { const a = -192 + 16 * L.barre, b = -148 + L.creux(i); return mul(tr(0, a, 0), ech(1, (b - a) / 44, 1)); });
    Sc.ajoute('repere-' + i, 2.3, (M, fin) => { mat(M, 'rubis', 'poli'); plaque(M, [[[x, 88], [x + 15, 116], [x - 15, 116]]], 49, 57, 3, fin); });
    Sc.ajoute('voile-' + i, 2.7, (M, fin) => { mat(M, 'acier', 'soleil'); plaque(M, [cercle(x, 0, 60, fin ? 64 : 28), trou(x, 0, 10)], 37, 46, 3, fin); vis(M, x, 0, 46, 13, fin); }, () => (L.voile ? tr(0, 0, 0) : CACHE)); });
  Sc.ajoute('barre', 0.5, (M, fin) => { mat(M, 'acier', 'poli'); plaque(M, [rect(-352, -218, 326, -192)], -16, 18, 5, fin); plaque(M, [rect(-352, -218, -312, -44)], -18, 2, 4, fin); plaque(M, [rect(-334, -54, -296, -30)], -20, 2, 3, fin); mat(M, 'laiton', 'rond'); for (const x of C.x) cylZ(M, x, -205, 12, 18, 24, fin); }, () => tr(0, 16 * L.barre, 0));
  socle(Sc, -330, 330, -310);
  Sc.boites = [[-452, -306, -70, 452, 150, 60], [-368, 150, -52, 368, 462, 18], [-348, -386, -100, 348, -306, 90]];
  Sc.vueEclatee = [-0.08, 0.42]; Sc.pieces.find((q) => q.id === 'plaque').bas = 330; Sc.eclateBas = 200;
  return Sc; };

/* ================= gorges : fer forgé bleui, cinq gorges en éventail, ressorts en lames ================= */
const sH = (L) => { const Sc = scene(), [kx, ky] = H.K, [px, py] = H.pivot, z = (i) => 4 + i * 13, rb = H.rb, beta = (i) => (33 - 6.6 * i) * PI / 180;
  Sc.ajoute('coffre-fond', -2, (M, fin) => { mat(M, 'acier-bleui', 'perle'); plaque(M, [rond(-266, -226, 270, 286, 30), trou(kx, ky, 26, 32)], -72, -48, 6, fin); });
  Sc.ajoute('coffre-bords', -0.8, (M, fin) => { mat(M, 'acier-bleui', 'poli'); plaque(M, [[[-266, -226], [270, -226], [270, 22], [246, 22], [246, -202], [-242, -202], [-242, 262], [246, 262], [246, 104], [270, 104], [270, 286], [-266, 286]]], -48, 22, 7, fin); mat(M, 'or', 'poli'); for (const [a, b] of [[[-254, -214], [258, -214]], [[-254, -214], [-254, 274]], [[-254, 274], [258, 274]]]) F.tube(M, [[a[0], a[1], 23], [b[0], b[1], 23]], 2.6, 8, false); });
  Sc.ajoute('ferrures', 1.0, (M, fin) => { ferrure(M, -268, -228, 1, 1, 122, 22, 32, fin); ferrure(M, 272, -228, -1, 1, 122, 22, 32, fin); ferrure(M, -268, 288, 1, -1, 122, 22, 32, fin); ferrure(M, 272, 288, -1, -1, 122, 22, 32, fin); });
  Sc.ajoute('entree', -1.4, (M, fin) => { mat(M, 'laiton', 'poli'); F.revolution(M, [[27, -48, 0], [30, -40, 1], [42, -41, 0], [46, -37, 1], [54, -44, 0], [58, -48, 0]], seg(fin, 72), { x: kx, y: ky }); for (let k = 0; k < 6; k++) { const a = T * k / 6 + 0.5; vis(M, kx + Math.cos(a) * 68, ky + Math.sin(a) * 68, -46, 6, fin); } });
  Sc.ajoute('pene', -0.5, (M, fin) => { mat(M, 'acier', 'poli'); plaque(M, [[[-104, 46], [-68, 46], [-58, 66], [-42, 66], [-34, 46], [34, 46], [42, 66], [58, 66], [68, 46], [232, 46], [232, 30], [330, 30], [344, 44], [344, 90], [330, 104], [-104, 104]]], -36, -6, 9, fin); mat(M, 'or', 'poli'); for (const x of [252, 272]) plaque(M, [rect(x, 40, x + 8, 94)], -6, -3, 1.5, fin); for (const x of [-82, 150]) vis(M, x, 86, -6, 11, fin);
      mat(M, 'acier', 'poli'); cylZ(M, H.xs + 16, H.ys, 8, -10, 78, fin, 2); }, () => tr(-H.course * L.pene, 0, 0));
  Sc.ajoute('gache', -0.4, (M, fin) => { mat(M, 'laiton', 'poli'); plaque(M, [[[294, -2], [366, -2], [366, 136], [294, 136], [294, 110], [348, 110], [348, 24], [294, 24]]], -42, 0, 6, fin); vis(M, 330, 11, 0, 8, fin); vis(M, 330, 123, 0, 8, fin); });
  const xs = H.xs + 16, ya = 250; // hauteur des ancrages des lames
  L.code.forEach((c, i) => { const g = H.ys - H.auStump(c * H.pas), dem = 8 + H.tol, b0 = beta(i), coin = [px - 262 * Math.cos(b0), py + 262 * Math.sin(b0)], ta = 0.8 - 0.055 * i, appui = [px - 10 + (coin[0] - px + 10) * ta, py + 24 + (coin[1] - py - 24) * ta]; const pose = () => autour(px, py, 0, rz(-H.angleDe(L.lev[i])));
    Sc.ajoute('gorge-' + i, i * 1.0, (M, fin) => { mat(M, ['acier', 'laiton', 'acier', 'or', 'laiton'][i], 'poli'); const b = []; for (let k = 0; k <= 16; k++) { const a = -H.arc - 0.06 + (2 * H.arc + 0.12) * k / 16; b.push([kx + Math.sin(a) * rb, ky + Math.cos(a) * rb]); }
        const ext = [[-64, 28], [-60, 10], ...b, [58, 8], [130, 26], [px - 4, py - 22], [px + 14, py - 12], [px + 18, py + 6], [px + 8, py + 20], [px - 10, py + 24], coin, [coin[0] - 8, coin[1] - 17], [-72, 112]];
        const x0 = xs - H.course - 14, x1 = xs - 62, x2 = xs - 20, x3 = xs + 12, bas = H.ys - 50, ht = H.ys + 13;
        const fen = [[x0, bas], [x1, bas], [x1, g - dem], [x2, g - dem], [x2, bas], [x3, bas], [x3, ht], [x2, ht], [x2, g + dem], [x1, g + dem], [x1, ht], [x0, ht]];
        plaque(M, [ext, fen.reverse(), trou(px, py, 11)], z(i), z(i) + 9, 2.8, fin); mat(M, 'acier-bleui', 'poli'); cylZ(M, appui[0], appui[1] - 3, 6, z(i), z(i) + 11, fin); }, pose);
    /* la lame : encastrée en haut, elle pèse sur la queue de sa gorge ; on la couche en l'écrasant vers son ancrage */
    const ax = -128 + 34 * i, fin0 = [appui[0], appui[1] + 7];
    Sc.ajoute('ressort-' + i, i * 1.0, (M, fin) => { mat(M, 'acier', 'poli'); const l = [], n = fin > 1 ? 36 : 18; for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; l.push([u * u * ax + 2 * u * t * (fin0[0] - 10) + t * t * fin0[0], u * u * ya + 2 * u * t * (ya + 10) + t * t * fin0[1]]); } F.vers(M, F.place(0, 0, z(i) + 4.5), () => F.lame(M, l, 7, 9)); mat(M, 'acier', 'rond'); cylZ(M, ax, ya, 7, z(i) - 1, z(i) + 11, fin); },
      () => { const a = -H.angleDe(L.lev[i]), dx = appui[0] - px, dy = appui[1] - py, y = py + dx * Math.sin(a) + dy * Math.cos(a) + 7; /* bas de la lame */ return autour(0, ya, 0, ech(1, (ya - y) / (ya - fin0[1]), 1)); }); });
  Sc.ajoute('axe-gorges', 5.6, (M, fin) => { mat(M, 'acier', 'rond'); cylZ(M, px, py, 10, -40, 72, fin); mat(M, 'or', 'poli'); cylZ(M, px, py, 19, 72, 80, fin, 5); vis(M, px, py, 80, 12, fin); });
  /* la clé de fer poli : anneau en trèfle ouvragé, tige annelée, panneton à six redans (cinq gorges et le pêne) */
  const trefle = (M, fin, cx, cy, zz, k, e) => { const lobes = [0, 1, 2].map((j) => { const a = T * j / 3 + PI; return [cx - Math.sin(a) * 33 * k, cy + Math.cos(a) * 33 * k]; }); const f = (x, y) => Math.min(Math.hypot(x - cx, y - cy) - 24 * k, ...lobes.map((q) => Math.hypot(x - q[0], y - q[1]) - 27 * k)); const c = F.contours(f, [cx - 66 * k, cy - 66 * k, cx + 66 * k, cy + 66 * k], k * (fin > 1 ? 2.2 : fin ? 4 : 7)); const dehors = c.sort((u, v) => Math.abs(F.aire(v)) - Math.abs(F.aire(u)))[0]; if (F.aire(dehors) < 0) dehors.reverse();
    mat(M, 'laiton', 'poli'); plaque(M, [dehors, trou(cx, cy, 11 * k), ...lobes.map((q) => trou(q[0], q[1], 13 * k))], zz - e, zz + e, e * 0.6, fin); mat(M, 'or', 'poli'); for (const q of lobes) { const l = []; for (let j = 0; j <= 28; j++) { const a = T * j / 28; l.push([q[0] + Math.cos(a) * 18 * k, q[1] + Math.sin(a) * 18 * k, zz + e]); } F.tube(M, l, 2.8 * k, 8, false); } F.boule(M, cx, cy, zz + e, 9 * k, fin); };
  const cle = (M, fin, coups) => { mat(M, 'acier', 'poli'); F.revolution(M, [[0, 150, 0], [13, 150, 0], [13, 134, 0], [22, 130, 1], [22, 124, 0], [13, 120, -0.6], [13, 104, 0], [19, 101, 1], [19, 96, 0], [13, 93, -0.6], [13, 80, 0], [22, 76, 1], [22, 68, 0], [15, 64, -0.6], [15, -40, 0], [10, -42, 0], [10, -56, 1], [0, -58, 0]], seg(fin, 40));
    mat(M, 'acier', 'poli'); const redan = (r, a, b) => plaque(M, [[[-11, 0], [11, 0], [11, r - 6], [6, r], [-6, r], [-11, r - 6]]], a, b, 2.5, fin); coups.forEach((c, i) => redan(rb + c * H.pas, z(i) - 1, z(i) + 10)); redan(112, -32, -8); trefle(M, fin, 0, 0, 158, 1, 8); };
  if (L.cle >= 0) Sc.ajoute('cle', 0.0, (M, fin) => cle(M, fin, L.cles[L.cle]), () => (L.entree < 0.002 ? CACHE : mul(tr(kx, ky, (1 - L.entree) * 260), rz(L.angle))), true);
  S.trousseau = []; for (let k = 0; k < 3; k++) { const x = -392, y = 196 - k * 148; S.trousseau.push([x, y]); Sc.ajoute('trousseau-' + k, 0, (M, fin) => { const c = L.cles[k]; mat(M, 'acier', 'poli'); cylX(M, y, 0, 8, x - 42, x + 72, fin); for (const u of [-28, -18]) cylX(M, y, 0, 12, x + u, x + u + 5, fin, 2); plaque(M, [[[x + 8, y], ...c.flatMap((v, i) => [[x + 8 + i * 10.5, y - 18 - v * 8], [x + 17 + i * 10.5, y - 18 - v * 8]]), [x + 61, y - 56], [x + 70, y - 56], [x + 70, y]]], -5, 5, 2, fin); trefle(M, fin, x - 76, y, 0, 0.66, 5); }, () => (L.cle === k ? tr(16, 0, 14) : tr(0, 0, 0))); }
  Sc.ajoute('doigt-tension', 0.9, (M, fin) => { mat(M, 'rubis', 'poli'); cylZ(M, 190, -140, 17, -44, -18, fin); mat(M, 'or', 'rond'); F.revolution(M, [[18, -40, 0], [27, -34, 1], [18, -26, 0]], seg(fin, 40), { x: 190, y: -140 }); }, () => (L.a.tension ? autour(190, -140, -44, ech(1.2, 1.2, 1.6)) : tr(0, 0, 0)));
  socle(Sc, -230, 240, -234);
  Sc.boites = [[-268, -228, -72, 366, 288, 40], [-500, -160, -10, -310, 244, 10], [-244, -310, -100, 254, -228, 90], [-60, -110, 40, 50, 0, 166]];
  return Sc; };

/* ================= le coffre ================= */
const sP = (L) => { const Sc = scene(), cx = -180, Rc = P.Rc, m = P.m, phase = (b) => modu(0.5 - modu(b / (T / P.zs), 1), 1);
  const beta = [0, T / 3, 2 * T / 3].map((a) => a + PI), thP0 = beta.map((b) => b + PI - (T / P.zp) * phase(b)), thR0 = beta[0] - (T / P.zr) * phase(beta[0]); P.phases = { beta, thP0, thR0 };
  const psi = () => -L.volant * P.rapport, pt = (r, a) => [-Math.sin(a) * r, Math.cos(a) * r];
  const HX = cx - 560, porte = () => autour(HX, 0, 40, ry(-1.75 * lisse(0, 1, L.porte))), P_ = (mm) => () => mul(porte(), mm());
  const fixe = P_(() => tr(0, 0, 0)), au = (x, y, a) => mul(tr(x, y, 0), rz(a));
  /* le dormant : anneau coupé à mi-épaisseur, vingt-quatre gâches */
  Sc.ajoute('dormant', -1.0, (M, fin) => { const dedans = []; for (let i = 0; i < P.n; i++) { const b = T * (i + 0.5) / P.n; const d = 0.082, e = T / P.n / 2; for (const [r, a] of [[502, b - e], [502, b - d], [556, b - d * 0.92], [556, b + d * 0.92], [502, b + d]]) dedans.push([cx + Math.cos(a) * r, Math.sin(a) * r]); }
      mat(M, 'bronze', 'geneve'); plaque(M, [cercle(cx, 0, 604, fin ? 144 : 72), dedans.reverse()], -46, 4, 6, fin); mat(M, 'acier', 'rond'); F.revolution(M, [[566, 2, 0], [572, 18, 1], [594, 18, 0], [606, 2, 0]], seg(fin, 144), { x: cx, y: 0 }); for (let i = 0; i < 12; i++) { const a = T * i / 12 + 0.13; vis(M, cx + Math.cos(a) * 583, Math.sin(a) * 583, 18, 11, fin); } });
  Sc.ajoute('dormant-fond', -2.2, (M, fin) => { mat(M, 'laiton-vieux', 'rond'); plaque(M, [cercle(cx, 0, 600, fin ? 144 : 72), cercle(cx, 0, 499, fin ? 144 : 72).reverse()], -70, -48, 4, fin); });
  Sc.ajoute('gonds', -0.5, (M, fin) => { mat(M, 'acier', 'trait'); for (const y of [-230, 230]) { cylY(M, HX, 40, 34, y - 90, y - 32, fin); cylY(M, HX, 40, 34, y + 32, y + 90, fin); plaque(M, [rect(HX - 74, y - 80, HX - 24, y + 80)], -20, 20, 6, fin); } });
  Sc.ajoute('charnieres', -0.3, (M, fin) => { mat(M, 'laiton-vieux', 'trait'); for (const y of [-230, 230]) { cylY(M, HX, 40, 36, y - 30, y + 30, fin); plaque(M, [rect(HX + 6, y - 24, cx - 470, y + 24)], 10, 40, 5, fin); } }, fixe);
  Sc.ajoute('porte', -1.8, (M, fin) => { mat(M, 'bronze', 'perle'); plaque(M, [cercle(cx, 0, 496, fin ? 144 : 72)], -74, -46, 8, fin); mat(M, 'acier', 'rond'); F.revolution(M, [[222, -46, 0], [228, -30, 1], [246, -30, 0], [252, -46, 0]], seg(fin, 120), { x: cx, y: 0 }); }, fixe);
  Sc.ajoute('guides', -0.2, (M, fin) => { for (let i = 0; i < P.n; i++) { const b = T * (i + 0.5) / P.n, q = []; const r0 = 402, r1 = 494, w0 = T / P.n / 2 - 40 / r0, w1 = T / P.n / 2 - 40 / r1; for (const [r, a] of [[r0, b - w0], [r1, b - w1], [r1, b + w1], [r0, b + w0]]) q.push([cx + Math.cos(a) * r, Math.sin(a) * r]); mat(M, 'acier', 'trait'); plaque(M, [q], -46, 32, 5, fin); mat(M, 'laiton', 'rond'); vis(M, cx + Math.cos(b) * 450, Math.sin(b) * 450, 32, 8, fin); } }, fixe);
  for (let i = 0; i < P.n; i++) { const b = T * i / P.n;
    const glisse = () => { const s = P.coulisse(psi()); const q = pt(s, b); return au(cx + q[0], q[1], b); };
    Sc.ajoute('pene-' + i, 0.6, (M, fin) => { mat(M, 'acier', 'poli'); F.vers(M, F.debout(0, 0, 22), () => F.revolution(M, [[0, 190, 0], [31, 190, 0], [37, 183, 1], [37, 132, 0], [34, 129, -1], [37, 126, 1], [37, 62, 0], [30, 54, 1], [17, 50, -0.6], [15, 30, 0], [0, 30, 0]], seg(fin, 48))); mat(M, 'acier', 'trait'); plaque(M, [[[-12, -10], [-6, -15], [6, -15], [12, -10], [13, 34], [-13, 34]]], 30, 42, 3, fin); mat(M, 'laiton', 'rond'); cylZ(M, 0, 0, 7, 16, 48, fin, 1.5); }, () => mul(porte(), glisse()), true);
    Sc.ajoute('bielle-' + i, 0.9, (M, fin) => { mat(M, 'acier', 'trait'); const w = 9; plaque(M, [[...cercle(0, 0, 12, 20).filter((p) => p[1] < 8), [w * 0.8, 20], [w * 0.8, P.Lb - 20], ...cercle(0, P.Lb, 12, 20).filter((p) => p[1] > P.Lb - 8), [-w * 0.8, P.Lb - 20], [-w * 0.8, 20]].sort((u, v) => Math.atan2(u[0], u[1] - P.Lb / 2) - Math.atan2(v[0], v[1] - P.Lb / 2)).reverse()], 30, 42, 2.5, fin); mat(M, 'laiton', 'rond'); vis(M, 0, 0, 42, 7.5, fin); vis(M, 0, P.Lb, 42, 7.5, fin); },
      () => { const p = pt(Rc, b + psi()), q = pt(P.coulisse(psi()), b), dx = q[0] - p[0], dy = q[1] - p[1]; return mul(porte(), au(cx + p[0], p[1], Math.atan2(-dx, dy))); }, true); }
  Sc.ajoute('couronne', -0.1, (M, fin) => { mat(M, 'laiton', 'rond'); F.interieure(M, { module: m, dents: P.zr, ep: 26, r: 214 }, fin); mat(M, 'acier', 'rond'); for (let i = 0; i < P.n; i++) { const q = pt(Rc, T * i / P.n - thR0); cylZ(M, q[0], q[1], 8, 10, 40, fin); }
      mat(M, 'acier', 'trait'); const e = -PI / 2 - thR0; F.vers(M, F.tourne(e), () => plaque(M, [[[-22, 210], [-9, 210], [-9, 228], [-22, 232]]], -13, 13, 2, fin)); F.vers(M, F.tourne(e), () => plaque(M, [[[9, 210], [22, 210], [22, 232], [9, 228]]], -13, 13, 2, fin)); }, () => mul(porte(), au(cx, 0, thR0 + psi())), true);
  Sc.ajoute('soleil', 0.0, (M, fin) => { mat(M, 'acier', 'rond'); F.pignon(M, { module: m, dents: P.zs, ep: 26 }, fin); }, () => mul(porte(), au(cx, 0, L.volant)), true);
  beta.forEach((b, i) => { const q = pt(112.5, b); Sc.ajoute('satellite-' + i, 0.0, (M, fin) => { mat(M, 'laiton', 'rond'); F.roue(M, { module: m, dents: P.zp, ep: 22, rayons: 5, alesage: 9 }, fin); mat(M, 'acier', 'rond'); cylZ(M, 0, 0, 9, -20, 18, fin); vis(M, 0, 0, 18, 12, fin); }, () => mul(porte(), au(cx + q[0], q[1], thP0[i] - L.volant * P.zs / P.zp)), true); });
  Sc.ajoute('volant', 2.4, (M, fin) => { mat(M, 'acier', 'poli'); const l = []; for (let k = 0; k <= 72; k++) { const a = T * k / 72; l.push([Math.cos(a) * 158, Math.sin(a) * 158, 118]); } F.tube(M, l, 14, fin > 1 ? 24 : fin ? 14 : 8, false); for (let k = 0; k < 6; k++) { const a = T * k / 6; F.tube(M, [[Math.cos(a) * 24, Math.sin(a) * 24, 118], [Math.cos(a) * 90, Math.sin(a) * 90, 118], [Math.cos(a) * 156, Math.sin(a) * 156, 118]], 8.5, fin > 1 ? 16 : 8, false); }
      mat(M, 'acier', 'rond'); F.revolution(M, [[0, 140, 0], [22, 138, 0], [34, 130, 1], [36, 108, 0], [20, 100, -0.5], [16, 14, 0], [0, 14, 0]], seg(fin, 56)); mat(M, 'or', 'rond'); cylZ(M, 0, 0, 13, 136, 150, fin); }, () => mul(porte(), au(cx, 0, L.volant)), true);
  /* la combinaison, sur sa stèle : le cadran devant, la came et les trois plateaux derrière lui sur le même axe, chacun plus grand que le précédent ;
     la barre porte un téton par plateau et ne tombe que si les quatre encoches sont en haut. Sa tringle cale la couronne. */
  const X0 = 690, Y0 = -40, RR = [240, 206, 172, 138], ZZ = [-10, 16, 42, 68], au0 = (a) => () => mul(tr(X0, Y0, 0), rz(a()));
  const plateau = (M, fin, angle, rayon, z, mm) => { const pts = [], n = 240, demi = 17 / rayon; for (let k = 0; k < n; k++) { const a = T * k / n, d = Math.abs(ecartAngle(a - angle)), r = rayon - 24 * (1 - lisse(demi, demi + 0.04, d)); pts.push([-Math.sin(a) * r, Math.cos(a) * r]); } mat(M, mm, 'soleil'); plaque(M, [pts, trou(0, 0, 16)], z - 9, z + 9, 3.5, fin);
    mat(M, 'acier-bleui', 'poli'); const q = angle + PI; cylZ(M, -Math.sin(q) * (rayon - 17), Math.cos(q) * (rayon - 17), 8, z, z + 15, fin); };
  [[0, 'laiton'], [1, 'acier'], [2, 'laiton-vieux']].forEach(([i, mm]) => Sc.ajoute('plateau-' + i, i * 0.55 - 0.9, (M, fin) => plateau(M, fin, -L.cible[i], RR[i], ZZ[i], mm), au0(() => L.roue[i]), true));
  Sc.ajoute('came', 0.75, (M, fin) => plateau(M, fin, 0, RR[3], ZZ[3], 'bronze'), au0(() => L.cadran), true);
  Sc.ajoute('cadran', 1.7, (M, fin) => { mat(M, 'acier', 'rond'); cylZ(M, 0, 0, 14, -60, 100, fin); mat(M, 'laiton', 'rond'); F.revolution(M, [[0, 112, 0], [108, 112, 0], [114, 106, 1], [114, 96, 0], [118, 92, 1], [118, 84, 0], [0, 84, 0]], seg(fin, 96)); mat(M, 'email-nuit', 'poli'); F.revolution(M, [[30, 114, 0], [105, 113, 0], [107, 111, 0]], seg(fin, 96)); mat(M, 'argent', 'poli');
      for (let k = 0; k < 100; k++) { const a = k * P.u, g = k % 10 === 0, r0 = g ? 91 : k % 5 ? 99 : 95; if (fin || !(k % 5)) F.tube(M, [[Math.sin(a) * r0, Math.cos(a) * r0, 114], [Math.sin(a) * 103, Math.cos(a) * 103, 114]], g ? 1.7 : 0.9, 4, false); if (g) { const n0 = Math.cos(a), n1 = -Math.sin(a), ecrit = (d, dec) => chiffre(M, d, (u, v) => [Math.sin(a) * (75 + v) + n0 * (u + dec), Math.cos(a) * (75 + v) + n1 * (u + dec), 114.5], 20, 1.8, fin); if (k) { ecrit(k / 10, -7); ecrit(0, 7); } else ecrit(0, 0); } }
      mat(M, 'or', 'rond'); F.revolution(M, [[0, 156, 0], [26, 153, 0], [38, 144, 1], [38, 116, 0], [32, 112, -0.5]], seg(fin, 56)); mat(M, 'acier', 'poli'); for (let k = 0; k < 16; k++) { const a = T * k / 16; cylZ(M, Math.cos(a) * 37, Math.sin(a) * 37, 3.4, 118, 144, fin); } }, au0(() => L.cadran), true);
  Sc.ajoute('repere', 2.0, (M, fin) => { mat(M, 'rubis', 'poli'); plaque(M, [[[X0, Y0 + 116], [X0 - 13, Y0 + 134], [X0 + 13, Y0 + 134]]], 108, 122, 3, fin); });
  Sc.ajoute('barre', 1.2, (M, fin) => { mat(M, 'acier', 'trait'); plaque(M, [rond(X0 - 11, Y0 + RR[3] - 10, X0 + 11, Y0 + RR[0] + 52, 8)], 80, 96, 4, fin); mat(M, 'acier-bleui', 'poli'); RR.forEach((r, i) => cylZ(M, X0, Y0 + r + 1, 9, ZZ[i] - 6, 82, fin)); mat(M, 'or', 'rond'); for (const r of RR) vis(M, X0, Y0 + r + 1, 96, 7, fin); }, () => tr(0, -22 * L.barre, 0));
  Sc.ajoute('glissiere', 1.4, (M, fin) => { mat(M, 'laiton-vieux', 'trait'); for (const s of [-1, 1]) plaque(M, [rect(X0 + s * 13 - (s < 0 ? 16 : 0), Y0 + 262, X0 + s * 13 + (s > 0 ? 16 : 0), Y0 + 296)], 70, 104, 4, fin); plaque(M, [rect(X0 - 40, Y0 + 262, X0 + 40, Y0 + 296)], -40, 70, 4, fin); });
  Sc.ajoute('support', -1.6, (M, fin) => { mat(M, 'bronze', 'trait'); plaque(M, [[[X0 - 110, Y0 - 330], [X0 + 110, Y0 - 330], [X0 + 44, Y0], [X0 - 44, Y0]]], -40, -24, 5, fin); plaque(M, [rect(X0 - 13, Y0, X0 + 13, Y0 + 290)], -44, -26, 3, fin); mat(M, 'noyer', 'poli'); plaque(M, [rond(X0 - 190, Y0 - 372, X0 + 190, Y0 - 326, 8)], -80, 150, 6, fin); });
  /* la tringle : quand la barre tombe, elle recule et le doigt sort de la mâchoire de la couronne */
  Sc.ajoute('tringle', 0.8, (M, fin) => { mat(M, 'acier', 'trait'); plaque(M, [rect(cx + 214, -8, cx + 530, 8)], 44, 56, 3, fin); plaque(M, [rect(cx + 192, -8, cx + 240, 8)], -8, 56, 3, fin); mat(M, 'laiton', 'rond'); vis(M, cx + 522, 0, 56, 11, fin); }, P_(() => tr(34 * L.barre, 0, 0)));
  Sc.ajoute('guide-tringle', 1.0, (M, fin) => { mat(M, 'laiton-vieux', 'trait'); for (const x of [cx + 300, cx + 410]) { plaque(M, [rect(x - 14, 9, x + 14, 30)], 20, 64, 4, fin); plaque(M, [rect(x - 14, -30, x + 14, -9)], 20, 64, 4, fin); vis(M, x, 20, 64, 7, fin); vis(M, x, -20, 64, 7, fin); } }, fixe);
  Sc.ajoute('renvoi', 0.2, (M, fin) => { mat(M, 'acier', 'trait'); F.tube(M, F.lisser([[cx + 564, 0, 62], [X0 - 270, 30, 90], [X0 - 200, Y0 + 270, 90], [X0 - 90, Y0 + 290, 88], [X0 - 8, Y0 + 278, 88]], fin > 1 ? 10 : 5), 7, fin > 1 ? 12 : 6, false); }, () => tr(0, -12 * L.barre, 0));
  /* derrière la porte : un écrin immense et vide ; au centre, sur son coussin, un bouton de nacre */
  const dedans = (id, f) => Sc.ajoute(id, 0, f, () => (L.porte < 0.001 ? CACHE : tr(0, 0, 0)));
  dedans('ecrin', (M, fin) => { mat(M, 'acier-bleui', 'satin'); F.revolution(M, [[520, -1500, 0], [496, -1490, 0], [496, -120, 0], [505, -90, 0]].reverse().map((p) => [p[0], p[1], p[2]]), seg(fin, 120), { x: cx, y: 0 }); plaque(M, [cercle(cx, 0, 510, 72)], -1530, -1500, 0, fin);
      mat(M, 'or', 'rond'); for (const z of [-170, -420, -720, -1060, -1440]) F.revolution(M, [[496, z - 8, 0], [486, z - 3, 1], [486, z + 3, 1], [496, z + 8, 0]].reverse(), seg(fin, 120), { x: cx, y: 0 }); F.revolution(M, [[498, -78, 0], [480, -62, 1], [500, -46, 0]], seg(fin, 144), { x: cx, y: 0 }); });
  dedans('socle', (M, fin) => { mat(M, 'noyer', 'poli'); F.vers(M, F.debout(cx, -500, -520), () => F.revolution(M, [[0, 350, 0], [112, 350, 0], [120, 340, 1], [108, 322, -0.6], [58, 300, 0], [44, 190, 0], [56, 80, 0], [100, 30, 1], [132, 16, 0], [140, 0, 1], [0, 0, 0]], seg(fin, 64))); mat(M, 'or', 'rond'); F.vers(M, F.debout(cx, -154, -520), () => F.revolution(M, [[114, 8, 0], [124, 3, 1], [114, -4, 0]], seg(fin, 64))); });
  dedans('coussin', (M, fin) => { mat(M, 'email-nuit', 'satin'); F.vers(M, F.debout(cx, -112, -520), () => F.revolution(M, [[0, 24, 0], [40, 30, 0], [82, 38, 0.3], [112, 30, 0.5], [128, 10, 0.2], [122, -12, 0], [96, -34, 0], [0, -38, 0]], seg(fin, 72), { vif: 0.2 })); mat(M, 'or', 'poli'); const l = []; for (let k = 0; k <= 64; k++) { const a = T * k / 64; l.push([cx + Math.cos(a) * 127, -108, -520 + Math.sin(a) * 127]); } F.tube(M, l, 5, 8, false); for (let k = 0; k < 4; k++) { const a = T * k / 4 + PI / 4; F.boule(M, cx + Math.cos(a) * 134, -112, -520 + Math.sin(a) * 134, 13, fin); } });
  Sc.ajoute('bouton', 0, (M, fin) => { mat(M, 'email-blanc', 'poli'); const t = [[-12, -12], [12, -12], [-12, 12], [12, 12]].map(([u, v]) => trou(cx + u, -34 + v, 7)); plaque(M, [cercle(cx, -34, 52, fin ? 64 : 32), ...t], -520, -504, 5, fin); F.revolution(M, [[34, -504, 0], [40, -496, 0.6], [48, -496, 0.6], [53, -505, 0]], seg(fin, 72), { x: cx, y: -34 });
      mat(M, 'or', 'poli'); for (const [a, b] of [[0, 3], [1, 2]]) { const q = [[-12, -12], [12, -12], [-12, 12], [12, 12]]; F.tube(M, [[cx + q[a][0], -34 + q[a][1], -508], [cx, -34, -498 + a * 2], [cx + q[b][0], -34 + q[b][1], -508]], 2.4, 8, false); } },
    () => { if (L.porte < 0.001) return CACHE; const u = 1 - L.saut; /* touché, il fait un petit tour sur lui-même et retombe */ return L.saut > 0 ? mul(tr(0, 90 * Math.sin(PI * u), 0), autour(cx, -34, -512, ry(T * lisse(0, 1, u)))) : tr(0, 0, 0); });
  Sc.cadre = { x: 75, y: -80, l: 1740, h: 1390, z: 20, az: -0.1, el: 0.07 };
  /* la porte ouverte, on avance vers le bouton */
  Sc.camera = () => { const k = lisse(0.45, 1, L.porte); return k > 0 ? { k, x: cx, y: -60, z: -510, l: 780, h: 520, az: 0, el: 0.13 } : null; };
  return Sc; };

/* ================= la vue ================= */
const BATIR = { goupilles: sG, cadenas: sC, gorges: sH, coffre: sP }, V = S.vue = { n: null, L: null, sc: null, eclate: 0, eclateVers: 0, sale: false, cam: { oeil: [0, 0, 1000], vise: [0, 0, 0], fov: 0.42, studio: { c: [0, 0, 0], e: 300 } } };
const faux = { angle: () => 0 };
S.batir = () => { const sc = V.sc = BATIR[V.n](V.L); V.posee = { pieces: sc.pieces.map((p) => p.donnee), arbres: [], cadrans: [], bati: [] }; RO.metal.poser(V.posee, faux); V.entrees = sc.pieces.map((p) => { const e = RO.metal.scene.liste.find((q) => q.id === p.id); e.matrice = new Float32Array(12); return [p, e]; }); V.sale = false; V.forme = S.signature(); };
S.signature = () => (V.n === 'goupilles' ? V.L.cle + ':' + V.L.cles[4].join() : V.n === 'gorges' ? '' + V.L.cle : '');
/* ouvrir(n) : n = indice ou nom. Chaque serrure garde son état (ouverte, essai en cours) ; une graine donnée, ou la rechoisir une fois ouverte, en tire une neuve. */
const gardees = {};
S.ouvrir = (n, g) => { const nom = typeof n === 'number' ? S.liste[n] : n, neuve = g !== undefined || !gardees[nom] || (V.n === nom && V.L && V.L.ouverte); if (neuve) gardees[nom] = Q[nom](g === undefined ? 1 + Math.floor(Math.random() * 1e6) : g);
  V.n = nom; V.L = gardees[nom]; S.etat = V.L; V.sc = null; V.eclate = V.eclateVers = 0; if (RO.metal && RO.gl) S.batir(); S.mot(); return V.L; };
/* une ligne, à chaque serrure : quoi toucher */
const MOTS = { goupilles: 'Touche la clé pour la pousser, encore pour la tourner.', cadenas: 'Fais rouler les molettes, puis tire l’anse.', gorges: 'Choisis une clé, puis fais-la tourner du doigt.', coffre: 'Tourne le cadran, puis le volant.' };
S.mot = () => { if (RO.mot) RO.mot(MOTS[V.n], 5); };
/* en partant : les doigts lâchent, les pièces posées sont rendues (le moteur de rendu jette tampons et texture de places quand on pose autre chose) ; il ne reste que les quelques nombres du jeu */
S.sortir = () => { const L = V.L; if (L) { if (L.lacher) L.lacher(); if (V.n === 'cadenas') L.tirer(false); if (V.n === 'goupilles') L.tourner(L.angle > 1 ? 1 : 0); }
  prise = null; if (V.posee && RO.metal.scene && RO.metal.scene.meca === V.posee) RO.metal.poser({ pieces: [{ id: 'rien', type: 'boule', r: 1, z: 0, ep: 1 }], arbres: [], cadrans: [], bati: [] }, faux); V.posee = V.sc = V.entrees = null; S.trousseau = null; };
S.eclater = (v) => { V.eclateVers = v === undefined ? (V.eclateVers ? 0 : 1) : v; };
S.pas = (dt) => { if (!V.L) return; if (!prise) V.tps = (V.tps || 0) + dt; /* un balancement très lent, arrêté sous le doigt */ V.L.pas(dt); V.eclate += (V.eclateVers - V.eclate) * Math.min(1, dt * 2.5); if (V.demo) V.demo(dt); };
const placer = () => { const ec = V.eclate, pas = V.n === 'coffre' ? 150 : 70; for (const [p, e] of V.entrees) { let m = p.pose ? p.pose() : tr(p.c[0], p.c[1], p.c[2]); if (p.pose && !p.local) m = mul(m, tr(p.c[0], p.c[1], p.c[2])); if (ec) m = mul(tr(0, -(p.bas || 0) * ec, p.couche * ec * pas), m); e.matrice.set(m); e.cx = m[3]; e.cy = m[7]; e.z = m[11]; e.z0 = m[11] - p.donnee.ep; e.z1 = m[11] + p.donnee.ep; } };
/* la distance et le visé qui logent les boîtes dans l'image : 85 % de la hauteur, au-dessus de la place du menu */
const ajuster = (boites, ez, az, el, a, t) => { const f = [-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el)], r = [Math.cos(az), 0, -Math.sin(az)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], pts = [];
  for (const b of boites) for (let k = 0; k < 8; k++) { const p = [b[k & 1 ? 3 : 0], b[k & 2 ? 4 : 1], k & 4 ? b[5] + ez : b[2] - ez]; pts.push([dot(p, r), dot(p, u), dot(p, f)]); }
  const sz = pts.reduce((s, p) => s + p[2], 0) / pts.length, place = (d) => { let x0 = -1e9, x1 = 1e9, y0 = -1e9, y1 = 1e9; for (const [x, y, z] of pts) { const D = d + z - sz; if (D < 20) return null; x0 = Math.max(x0, x - 0.965 * t * a * D); x1 = Math.min(x1, x + 0.965 * t * a * D); y0 = Math.max(y0, y - ((RO.hp || 800) < 500 ? 0.84 : 0.955) * t * D); /* téléphone : une ligne libre en haut */ y1 = Math.min(y1, y + 0.745 * t * D); } return x0 <= x1 && y0 <= y1 ? [(x0 + x1) / 2, (y0 + y1) / 2] : null; };
  let bas = 50, haut = 30000; for (let k = 0; k < 40; k++) { const m = (bas + haut) / 2; if (place(m)) haut = m; else bas = m; } const q = place(haut), v = [0, 1, 2].map((i) => q[0] * r[i] + q[1] * u[i] + sz * f[i]); return { d: haut, v, f }; };
/* la place de la caméra : le cadre de la scène tient dans l'écran, à tout format */
S.camera = () => { const c = V.cam, a = RO.l / RO.h || 1.6, t = Math.tan(c.fov / 2), sc = V.sc; let d, x, y, z, az, el, l, h;
  const [da, de] = sc.vueEclatee || [-0.5, 0.12];
  const vague = 0.05 * Math.sin((V.tps || 0) * 0.23);
  if (sc.boites) { az = -0.17 + vague + da * V.eclate; el = 0.1 + de * V.eclate; if (V.angle) { az = V.angle[0]; el = V.angle[1]; }
    const q = ajuster(V.eclate && sc.eclateBas ? sc.boites.map((b) => [b[0], b[1] - sc.eclateBas * V.eclate, b[2], b[3], b[4], b[5]]) : sc.boites, V.eclate * 210, az, el, a, t); d = q.d; [x, y, z] = q.v; l = 0; h = 0; for (const b of sc.boites) { l = Math.max(l, b[3] - b[0]); h = Math.max(h, b[4] - b[1]); } l = Math.max(l, 800); }
  else { let k = sc.cadre; const d0 = (q) => Math.max(q.h / 2 / t, q.l / 2 / t / a) * 1.02 + 70; d = d0(k) * (1 + 0.22 * V.eclate); x = k.x; y = k.y; z = k.z; az = k.az + da * V.eclate; const bal = vague; el = k.el + de * V.eclate; l = k.l; h = k.h;
    const q = sc.camera && sc.camera(); if (q) { const u = q.k, m = (p, r) => p + (r - p) * u; d = m(d, d0(q)); x = m(x, q.x); y = m(y, q.y); z = m(z, q.z); az = m(az, q.az); el = m(el, q.el); l = m(l, q.l); h = m(h, q.h); }
    az += bal;
    if (V.angle) { az = V.angle[0]; el = V.angle[1]; } }
  c.vise[0] = x; c.vise[1] = y; c.vise[2] = z; c.oeil[0] = x + Math.sin(az) * Math.cos(el) * d; c.oeil[1] = y + Math.sin(el) * d; c.oeil[2] = z + Math.cos(az) * Math.cos(el) * d; c.net = d; c.ouverture = 0.06; const R = Math.max(l, h) * 0.55; c.studio.c[0] = x; c.studio.c[1] = y; c.studio.c[2] = z; c.studio.e = R; c.echelle = R * 0.35; return c; };
S.rendre = (o) => { if (!V.L) return; if (!V.sc || !V.entrees || V.sale || V.forme !== S.signature()) S.batir(); placer(); RO.metal.rendre(S.camera(), Object.assign({ flou: 1, eclat: V.n === 'coffre' ? 0.92 : 1 }, o || {})); };
/* ---- les doigts ---- */
const rayon = (x, y) => { const c = V.cam, E = c.oeil, W = c.vise; let f = [W[0] - E[0], W[1] - E[1], W[2] - E[2]]; const n = Math.hypot(...f); f = f.map((v) => v / n); let r = [-f[2], 0, f[0]]; const nr = Math.hypot(...r); r = r.map((v) => v / nr); const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], t = Math.tan(c.fov / 2), a = RO.lp / RO.hp, X = (x / RO.lp * 2 - 1) * t * a, Y = (1 - y / RO.hp * 2) * t; return (z) => { const d = [0, 1, 2].map((i) => f[i] + X * r[i] + Y * u[i]), k = (z - E[2]) / d[2]; return [E[0] + d[0] * k, E[1] + d[1] * k]; }; };
S.viser = rayon;
let prise = null;
S.doigt = (type, x, y, id) => { if (!V.L || !V.sc) return; const L = V.L; if (type === 'pose') S.camera(); /* juste, même avant la première image */ const ray = rayon(x, y);
  if (type === 'pose') { if (prise) return; const p = ray(0), pres = (cx, cy, r) => Math.hypot(p[0] - cx, p[1] - cy) < r; prise = { id, x, y, t: 0 };
    if (V.n === 'goupilles') { const k = (S.trousseau || []).findIndex(([a, b]) => Math.abs(p[0] - a) < 82 && Math.abs(p[1] - b) < 34);
      const lime = L.cle === 4 && L.ins < 0.02 ? G.x.findIndex((v) => Math.abs(p[0] - (v - G.course)) < 24 && p[1] < G.haut + 40 && p[1] > G.bas - 34) : -1;
      if (lime >= 0) { L.tailler(lime); prise.quoi = null; }
      else if (k >= 0) { if (L.cle === k && k === 4) { prise.quoi = null; } else if (!L.prendre(k)) L.enfoncer(0); }
      else if (pres(250, -122, 40)) { L.tension(!L.a.tension); }
      else { const i = G.x.findIndex((v) => Math.abs(p[0] - v) < 25); if (i >= 0 && p[1] < G.sommet && p[1] > -140 && L.ins < 0.02) { prise.quoi = 'goupille'; prise.i = i; prise.y0 = p[1]; prise.h0 = L.levee[i]; } else if (L.cle >= 0 && p[0] < -150 && p[1] > -190) { prise.quoi = 'cle'; prise.x0 = p[0]; prise.ins0 = L.insVers; } } }
    else if (V.n === 'cadenas') { const i = C.x.findIndex((v) => pres(v, 0, 99)); if (L.ouverte) L.fermer(); else if (i >= 0) { prise.quoi = 'roue'; prise.i = i; prise.y0 = p[1]; prise.a0 = L.roue[i]; } else if (p[1] > 140) { prise.quoi = 'anse'; L.tirer(true); } else if (p[1] < -110) L.voile = !L.voile; }
    else if (V.n === 'gorges') { const [kx, ky] = H.K, k = (S.trousseau || []).findIndex(([a, b]) => Math.abs(p[0] - a) < 115 && Math.abs(p[1] - b + 20) < 70);
      if (k >= 0) { if (!L.prendre(k)) return; L.enfoncer(1); }
      else if (pres(190, -140, 42)) L.tension(!L.a.tension);
      else if (L.entree > 0.5 && pres(kx, ky, 140)) { if (L.entree > 0.99) { prise.quoi = 'clef'; prise.a = Math.atan2(-(p[0] - kx), p[1] - ky); prise.bouge = 0; } }
      else if (p[0] > -70 && p[0] < 150 && p[1] > -10 && p[1] < 190) { prise.quoi = 'gorge'; prise.i = borne(Math.floor((p[0] + 70) / 44), 0, 4); prise.y0 = p[1]; prise.h0 = L.lev[prise.i]; }
      else if (p[0] > 280) L.refermer(); }
    else { const cx = -180, pc = ray(112);
      if (L.porte > 0.5) { const pb = ray(-512); if (L.porte > 0.9 && Math.hypot(pb[0] - cx, pb[1] + 34) < 90) L.sauter(); else { L.porteVers = 0; L.volantVers = 0; } }
      else if (Math.hypot(pc[0] - 690, pc[1] + 40) < 260) { prise.quoi = 'cadran'; prise.c = [690, -40, 112]; prise.a = Math.atan2(-(pc[0] - 690), pc[1] + 40); }
      else { const pv = ray(118); if (Math.hypot(pv[0] - cx, pv[1]) < 210) { prise.quoi = 'volant'; prise.a = Math.atan2(-(pv[0] - cx), pv[1]); if (L.volant >= P.volant - 0.02) prise.tire = true; } } }
  } else if (prise && prise.id === id) { if (type === 'glisse') { prise.t++; const p = ray(prise.c ? prise.c[2] : prise.quoi === 'volant' ? 118 : 0);
      if (prise.quoi === 'goupille') L.pousser(prise.i, prise.h0 + p[1] - prise.y0);
      else if (prise.quoi === 'cle') { const dx = p[0] - prise.x0; if (L.ins > 0.999 && p[1] - (-66) > 50 + Math.abs(dx) * 0.5) L.tourner(1); else { L.tourner(0); L.enfoncer(prise.ins0 + dx / G.course); } }
      else if (prise.quoi === 'roue') L.tourner(prise.i, prise.a0 - (p[1] - prise.y0) / 55);
      else if (prise.quoi === 'gorge') L.pousser(prise.i, prise.h0 + p[1] - prise.y0);
      else if (prise.quoi === 'clef') { const [kx, ky] = H.K, a = Math.atan2(-(p[0] - kx), p[1] - ky), d = ecartAngle(a - prise.a); prise.a = a; prise.bouge += Math.abs(d); L.tourner(L.angleVers + d); }
      else if (prise.quoi === 'cadran') { const a = Math.atan2(-(p[0] - prise.c[0]), p[1] - prise.c[1]), d = ecartAngle(a - prise.a); prise.a = a; L.tourner(L.vers + d); }
      else if (prise.quoi === 'volant') { const a = Math.atan2(-(p[0] + 180), p[1]), d = ecartAngle(a - prise.a); prise.a = a; if (prise.tire && d > 0) L.ouvrirPorte(1); else L.tournerVolant(L.volantVers + d); } }
    else if (type === 'leve') { const touche = Math.hypot(x - prise.x, y - prise.y) < 10; /* un simple toucher : la clé avance d'un temps, la molette d'un cran */
      if (prise.quoi === 'goupille') L.lacher(); else if (prise.quoi === 'cle') { if (!touche) L.tourner(L.ins > 0.999 && L.angle > 1 ? 1 : 0); else if (L.ins < 0.999) L.enfoncer(1); else if (L.angle > 1) L.tourner(0); else if (L.couple > 0) { L.tourner(0); L.enfoncer(0); } else L.tourner(1); } else if (prise.quoi === 'roue') { if (touche) L.tourner(prise.i, (Math.round(L.roue[prise.i] / C.cran) - 1) * C.cran); L.lacher(); } else if (prise.quoi === 'gorge') L.lacher(); else if (prise.quoi === 'anse') L.tirer(false);
      else if (prise.quoi === 'clef') { if (Math.abs(ecartAngle(L.angle + PI)) < 0.12 && prise.bouge < 0.05) { L.angle = L.angleVers = -PI; L.enfoncer(0); } else if (Math.abs(ecartAngle(L.angle + PI)) < 0.25) { L.angleVers = L.angle < 0 ? -PI : PI; if (L.angleVers === PI) L.angle = L.angleVers = -PI; } }
      else if (prise.quoi === 'volant' && prise.tire && prise.t < 6) L.ouvrirPorte(1); prise = null; } } };
S.serrure = () => V.L;
/* la vue s'inscrit au démarrage, après celles du module : elle ne prend pas la première place */
if (RO.preparer) RO.preparer(() => { RO.vues.serrures = { entrer: (o) => { if (o && o.n !== undefined) S.ouvrir(o.n, o.graine); else if (!V.L) S.ouvrir(0); else { S.batir(); S.mot(); } }, sortir: () => S.sortir(), pas: (dt) => S.pas(dt), rendre: () => S.rendre(), doigt: (t, x, y, id) => S.doigt(t, x, y, id) }; });
}
}
