/* Paillasse & Compagnie · pc-fou-chaudron.js : le jouet principal (exp:melangeur). Un chaudron de verre au milieu de l'établi, seize ingrédients
 * imaginaires sur l'étagère de devant. On en prend un (glisser, ou toucher), il tombe : il se passe toujours quelque chose.
 * La logique est dans pc-fou-melangeur.js ; le liquide, ses bulles et ses fumées réalistes dans pc-nappe.js (s'il est chargé). */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, F = PC.fou = PC.fou || {};
if (!F.partie) return;

F.partie('chaudron', (k) => {
  const { T, G, M, W, L, bloc, nu, etat } = k, Mel = () => F.melange, hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
  if (!PC.verres['fou-chaudron']) { const prof = PC.verre.arrondi([[0, 0], [3.2, 0], [6.4, 2.2], [7, 5.4], [5.6, 9], [5.9, 10.2], [6.5, 10.8]], [0, 1.2, 2.4, 2.6, 1.2, .5, 0], 7); PC.verres['fou-chaudron'] = { id: 'fou-chaudron', profil: prof, forme: 'ballon', lisere: .45, bec: 0, h: 10.8, r: 7, capacite_mL: 1000 }; }
  const U0 = 620, base = k.surTable(U0, 706), z = base[2], hp = 100, h = L(hp, z), ech = h / 10.8, r = 7 * ech, x0 = base[0], y0 = base[1] + L(14, z);
  const g = new T.Group(); g.position.set(x0, base[1], z); k.scene.add(g);
  const pied = [M(G.tore(r * .66, L(5, z), 10, 30), '#3c3834', 'metal', [0, L(15, z), 0], [Math.PI / 2, 0, 0])];
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + .5; pied.push(M(G.tube([[Math.cos(a) * r * .66, L(15, z), Math.sin(a) * r * .66], [Math.cos(a) * r * .86, L(2, z), Math.sin(a) * r * .86]], L(4.5, z), 6, 8), '#3c3834', 'metal')); }
  bloc(pied, { ou: g, gras: 2.2 }); const ombre = k.ombre(x0, base[1], z, r * .9, r * .5);
  const lot = k.verres([{ modele: 'fou-chaudron', x: x0, y: y0, z, h }], 32, true);
  /* le liquide d'attente, quand la nappe n'est pas là (et pour la couleur qui reste) */
  const liqT = k.toile(256, 256, (c) => { const pr = PC.verres['fou-chaudron'].profil; c.fillStyle = '#fff'; c.beginPath(); const P = (rr, y) => [128 + rr / 7 * 122, 250 - y / 10.8 * 244]; const sous = pr.filter((q) => q[1] <= 6.4); c.moveTo(...P(-sous[0][0], sous[0][1])); sous.forEach((q) => c.lineTo(...P(-Math.max(0, q[0] - .2), q[1] + .15))); [...sous].reverse().forEach((q) => c.lineTo(...P(Math.max(0, q[0] - .2), q[1] + .15))); c.fill(); });
  const liq = k.plan(liqT, r * 2 * 1.04, h, [x0, y0 + h / 2, z], { melange: true }); liq.renderOrder = -1; liq.material.uniforms.uA.value = .72;
  const teinte = { c: [.45, .75, .8], v: [.45, .75, .8] };
  let nappe = false;
  /* le volume du chaudron, en mL (profil en cm) */
  const CAP = (() => { const p = PC.verres['fou-chaudron'].profil; let v = 0; for (let i = 1; i < p.length; i++) if (p[i][1] < 8.5) v += Math.PI * (p[i][1] - p[i - 1][1]) * (p[i][0] ** 2 + p[i][0] * p[i - 1][0] + p[i - 1][0] ** 2) / 3; return v * (ech * 100) ** 3; })();
  const remplir = (couleur, part, opacite) => PC.nappe.contenu('chaudron', { liquides: [{ couleur, volume: CAP * part, opacite }] });
  const ouvrirNappe = () => {
    const N = PC.nappe, cam = k.camCm; if (!N || !R.LBFX || !R.LBFX.creer || !PC.prise || !cam) return Promise.resolve(false);
    return N.ouvrir({ gl: k.gl, persp: cam, camera: { oeil: cam.position } }, { qualite: k.qualite || 'moyenne', large: 1000, labo: 'fou' }).then(() => {
      N.cadrer({ x: x0 * 100, y0: base[1] * 100 - 4, l: 250, h: 165, z: z * 100, sol: base[1] * 100, tout_de_suite: true });
      N.poser('chaudron', { modele: 'fou-chaudron', x: x0 * 100, y: y0 * 100, z: z * 100, ech: ech * 100 });
      remplir('#8fd0d8', .42, .12); nappe = true; return true; }).catch((e) => { console.warn(e); return false; });
  };

  /* ── l'étagère des seize ingrédients, devant l'établi ── */
  const UI = (i) => 214 + i * 56.6, VI = 800, ZI = .1;
  const planche = []; { const a = W(182, VI, ZI), b = W(1096, VI, ZI); planche.push(M(G.boite(b[0] - a[0], L(13, ZI), .14, .008), '#6e502e', 'bois', [(a[0] + b[0]) / 2, a[1] - L(7, ZI), ZI - .02])); }
  bloc(planche, { gras: 2 });
  const noms = Mel() ? Mel().ingredients : Object.keys(PC.PLAN.etiquettes.melangeur), verres = [], bouchons = [];
  const formes = ['fou-pot', 'fou-col', 'fou-bocal', 'fou-erlen'], HT = [58, 70, 60, 62];
  noms.forEach((id, i) => { const p = W(UI(i), VI, ZI), f = i % 4, hh = L(HT[f], ZI), c = Mel().ING[id].couleur, P = PC.verres[formes[f]];
    verres.push({ modele: formes[f], x: p[0], y: p[1], z: p[2], h: hh, liquide: { t: c.map((v) => Math.max(.08, v)), n: .66 } });
    bouchons.push(M(G.cylindre(P.profil[P.profil.length - 1][0] * hh / P.h * .9, L(9, ZI), 12, .003), '#a9713f', 'bois', [p[0], p[1] + hh + L(3, ZI), p[2]])); });
  k.verres(verres, 18); bloc(bouchons, { gras: 1.4 });
  /* les étiquettes dessinées */
  const etiq = {};
  const CASES = { goutte: [0, 0], flamme: [1, 0], flocon: [2, 0], etoile: [3, 0], feuille: [4, 0], cristal: [5, 0], lune: [0, 1], soleil: [1, 1], eclair: [2, 1], bulle: [3, 1], sel: [4, 1], citron: [5, 1], chou: [0, 2], oeuf: [1, 2], sucre: [2, 2], fleur: [3, 2], racine: [4, 2], coquillage: [5, 2], copeaux: [0, 3], plume: [1, 3], vague: [2, 3], nuage: [3, 3], volcan: [4, 3], serpent: [5, 3], crane: [0, 4], oeil: [1, 4], tentacule: [2, 4], champignon: [3, 4], bouche: [4, 4], explosion: [5, 4] };
  k.image('etiquettes').then((img) => noms.forEach((id, i) => { const nom = PC.PLAN.etiquettes.melangeur[id], [cx, cy] = CASES[nom], X = 48 + cx * 157.4, Y = 63 + cy * 183.3, c = document.createElement('canvas'); c.width = 141; c.height = 167; c.getContext('2d').drawImage(img, X, Y, 141, 167, 0, 0, 141, 167); const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; etiq[id] = t;
    const q = k.plan(t, L(33, ZI + .06), L(39, ZI + .06), W(UI(i), VI - 24, ZI + .06), { ou: k.sceneFixe }); q.userData.id = id; k.garde.sale = true; }));

  /* ── prendre et jeter ── */
  const lances = []; let tenu = null, liste = [], cours = null, attente = 0;
  const carnet = Mel().carnet();
  const paquet = (id, u, v) => { const c = hex(Mel().ING[id].couleur), o = { id, u, v, corps: k.grain({ genre: 'mousse', couleur: c, r: 1, vie: 1e9 }), carte: null };
    o.carte = k.plan(etiq[id] || liqT, L(36, .3), L(43, .3), [0, 0, .3], { melange: true }); o.carte.renderOrder = 8; poser(o, u, v); return o; };
  const poser = (o, u, v) => { o.u = u; o.v = v; const p = W(u, v, .24); if (o.corps) { o.corps.x = p[0]; o.corps.y = p[1]; o.corps.z = p[2]; o.corps.r = L(27, .24); } o.carte.position.set(...W(u, v, .3)); };
  const oter = (o) => { if (o.corps) o.corps.mort = true; k.effets.remove(o.carte); o.carte.geometry.dispose(); o.carte.material.dispose(); };
  const lacher = (o) => { o.de = [o.u, o.v]; o.t = 0; lances.push(o); };
  const bouche = [U0, 706 - hp - 14];
  const quel = (u) => Math.max(0, Math.min(15, Math.round((u - 214) / 56.6)));
  k.zone({ id: 'obj:ingredients', proche: 'etagere', prio: 5, u0: 190, v0: 735, u1: 1088, v1: 812,
    bas: (p) => { const id = noms[quel(p.u)]; tenu = paquet(id, UI(quel(p.u)), VI - 30); k.son('prend', p.u, .4); if (PC.vu) PC.vu('obj:' + id); },
    bouge: (p) => { if (tenu) poser(tenu, p.u, p.v - 30); },
    haut: (p, d, bref) => { if (!tenu) return; const o = tenu; tenu = null; if (bref || Math.hypot(p.u - U0, p.v - 620) < 150) lacher(o); else oter(o); } });
  function ajouter(id) { if (liste.length >= 4) liste = []; liste.push(id); attente = liste.length >= 2 ? 1.1 : 0; k.son('plouf', U0, .7);
    const c = Mel().ING[id].couleur; teinte.v = c.slice(); for (let i = 0; i < 14; i++) k.grainPx({ genre: 'goutte', u: U0 + k.al(-30, 30), v: 600, z: z + .02, r: k.al(5, 10), couleur: hex(c), vu: k.al(-220, 220), vv: -k.al(120, 420), g: 900, vie: .6 });
    if (nappe) remplir(hex(c), .42 + liste.length * .06, .35);
    if (liste.length === 1) effetSeul(id); }
  /* un seul ingrédient : il frémit déjà */
  function effetSeul(id) { const m = Mel().ING[id]; if (nappe) PC.nappe.effet('bulles', { cible: 'chaudron', debit: .6, duree: 2 }); for (let i = 0; i < 10; i++) k.grainPx({ genre: m.matiere === 'etincelle' ? 'etincelle' : m.matiere === 'mousse' ? 'mousse' : 'volute', u: U0 + k.al(-30, 30), v: bouche[1], z: z + .03, r: k.al(8, 17), couleur: hex(m.couleur), vv: -k.al(30, 130), vu: k.al(-30, 30), vie: k.al(.8, 1.8), gonfle: .8 }); }

  /* la chaussette gauche : dessinée (talon, côtes, rayures), pas une boule de mousse */
  const chaussetteT = (c) => k.toile(192, 224, (g) => { const forme = () => { g.beginPath(); g.moveTo(52, 16); g.lineTo(116, 16); g.lineTo(114, 112); g.quadraticCurveTo(118, 134, 144, 144); g.quadraticCurveTo(184, 160, 170, 192); g.quadraticCurveTo(154, 214, 116, 200); g.lineTo(70, 176); g.quadraticCurveTo(36, 158, 50, 126); g.closePath(); };
    forme(); g.fillStyle = c; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(255,248,230,.85)'; for (const y of [52, 80, 108]) g.fillRect(30, y, 110, 12); g.beginPath(); g.arc(52, 160, 26, 0, 7); g.arc(170, 188, 28, 0, 7); g.fill(); g.restore();
    forme(); g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = '#1a0e1e'; g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(54, 36); g.lineTo(115, 36); for (let x = 62; x < 112; x += 10) { g.moveTo(x, 19); g.lineTo(x, 34); } g.stroke(); });

  /* ── jouer un mélange : les ordres de la logique, rendus ici ── */
  const voileT = k.toile(256, 256, (c) => { for (let x = -256; x < 512; x += 40) { c.fillStyle = 'rgba(255,255,255,1)'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 18, 0); c.lineTo(x - 238, 256); c.lineTo(x - 256, 256); c.fill(); } });
  const rayures = k.plan(voileT, L(1900, .6), L(1270, .6), W(624, 416, .6), { melange: true }); rayures.renderOrder = 10; rayures.visible = false; rayures.material.depthTest = false;
  const buee = k.halo([0, 1.5, .55], 4.6, '#dfe6f0', 0, false); buee.material.depthTest = false; buee.renderOrder = 11; buee.visible = false;
  const piece = { nom: null, t: 0 };
  const gerbe = (n, faire) => { for (let i = 0; i < n; i++) faire(i); };
  const P = (o) => k.grainPx(Object.assign({ z: z + .03 }, o));
  const RENDU = {
    fremit: (r, c) => gerbe(8, () => P({ genre: 'bulle', u: U0 + k.al(-40, 40), v: bouche[1] + 26, r: k.al(5, 10), couleur: c, vv: -k.al(20, 90), vie: k.al(.5, 1) })),
    mousse: (r, c, o) => { const n = Math.round(16 * r.ampleur * (o.force || 1) * (1 + etat.demesure)); gerbe(Math.min(280, n), (i) => k.plusTard(((t) => (dt) => { t -= dt; if (t > 0) return false; k.mousse.bulle(U0 + k.al(-30, 30), bouche[1], (i % 2 ? 1 : -1) * k.al(110, 270) * (1 + r.ampleur * .2) * (r.mouvement.tour ? 1.5 : 1), -k.al(150, 250 + r.ampleur * 95), k.al(16, 32), c, i % 3 ? null : '#ffffff'); return true; })(i * .012))); },
    fumee: (r, c) => { F.fumee(k)(U0, bouche[1], z + .03, { couleur: c, debit: .25 * r.ampleur, duree: 3 }); gerbe(5 + r.ampleur * 2 | 0, () => P({ genre: 'volute', u: U0 + k.al(-30, 30), v: bouche[1], r: k.al(16, 34), couleur: c, vv: -k.al(60, 100 + r.ampleur * 35), vu: k.al(-60, 60), vie: k.al(2, 4), gonfle: 1.4, a: .85 })); },
    bouillonne: (r, c) => { if (nappe) { PC.nappe.effet('bulles', { cible: 'chaudron', debit: 1.3, duree: 4, couleur: c }); PC.nappe.effet('transition', { cible: 'chaudron', duree: 1.2 }); } gerbe(10 + r.ampleur * 4 | 0, () => P({ genre: 'goutte', u: U0 + k.al(-40, 40), v: bouche[1] + 8, r: k.al(6, 12), couleur: c, vu: k.al(-50, 50) * r.ampleur, vv: -k.al(120, 220 + r.ampleur * 60), g: 800, vie: k.al(.6, 1.3) })); },
    cristaux: (r, c) => gerbe(14 + r.ampleur * 8 | 0, (i) => { const a = k.al(-Math.PI, 0), d = k.al(20, 60 + r.ampleur * 28); P({ genre: 'charbon', u: U0 + Math.cos(a) * d, v: bouche[1] + Math.sin(a) * d * 1.3, r: k.al(7, 17), couleur: c, vie: k.al(2.5, 4.5), tour: k.al(-1, 1) }); }),
    etincelles: (r, c) => gerbe(Math.min(260, 24 * r.ampleur) | 0, () => { const a = k.al(-Math.PI, 0), s = k.al(150, 300 + r.ampleur * 80); P({ genre: 'etincelle', u: U0, v: bouche[1], r: k.al(3, 8), couleur: c, vu: Math.cos(a) * s, vv: Math.sin(a) * s, g: 500, vie: k.al(.5, 1.6) }); }),
    ondes: (r, c) => gerbe(5, (i) => k.plusTard(((t) => (dt) => { t -= dt; if (t > 0) return false; P({ genre: 'bulle', u: U0, v: bouche[1] - 30, r: 30, couleur: c, vie: 1.1, gonfle: 3 + r.ampleur, a: .8 }); k.son('boing', U0, .6); return true; })(i * .28))),
    monte: (r, c) => gerbe(18, () => P({ genre: 'bulle', u: U0 + k.al(-60, 60), v: bouche[1], r: k.al(7, 20), couleur: c, vv: -k.al(90, 320), vie: k.al(1.2, 2.6) })),
    tourne: (r, c) => gerbe(36, (i) => { const g = P({ genre: 'mousse', u: U0, v: bouche[1], r: k.al(8, 15), couleur: c, vie: 3.6 }); if (g) { const ph = i / 36 * 6.283; g.maj = (q) => { const R_ = 30 + q.t * 36 * (1 + r.ampleur * .2), p = W(U0 + Math.cos(ph + q.t * 4) * R_, bouche[1] - 40 - q.t * 48 - Math.sin(ph + q.t * 4) * R_ * .35, q.z); q.x = p[0]; q.y = p[1]; }; } }),
    etale: (r, c) => gerbe(40, (i) => { const s = i % 2 ? 1 : -1; P({ genre: 'mousse', u: U0 + s * k.al(30, 60), v: bouche[1] + k.al(0, 30), r: k.al(14, 28), couleur: c, vu: s * k.al(60, 230) * (1 + r.ampleur * .2), vv: k.al(-60, 40), g: 260, vie: k.al(1.5, 3) }); }),
    poursuit: (r, c) => gerbe(14, (i) => { const g = P({ genre: 'volute', u: U0, v: bouche[1], r: k.al(14, 24), couleur: c, vie: 4.5 }); if (g) { let u = U0, v = bouche[1]; g.maj = (q, dt) => { const d = etat.doigt, bu = d ? d.u : U0 + Math.sin(q.t * 1.7 + i) * 330, bv = d ? d.v : 330 + Math.cos(q.t * 2.3 + i) * 200, f = Math.min(1, dt * (2.6 - i * .14)); u += (bu - u) * f; v += (bv - v) * f; const p = W(u, v, q.z); q.x = p[0]; q.y = p[1]; }; } }),
    imite: (r, c) => gerbe(3, (i) => k.plusTard(((t) => (dt) => { t -= dt; if (t > 0) return false; RENDU[{ mousse: 'bouillonne', fumee: 'monte', liquide: 'fremit', cristal: 'cristaux', etincelle: 'etincelles', son: 'ondes' }[r.matiere]](r, c, {}); return true; })(i * .7 + .2))),
    dort: () => {}, ronfle: () => { k.son('ronfle', U0, .7); for (let i = 0; i < 3; i++) P({ genre: 'bulle', u: U0 + 40 + i * 22, v: bouche[1] - i * 30, r: 9 + i * 6, couleur: '#dfe6ff', vv: -40, vu: 14, vie: 1.2 }); },
    sursaute: () => { k.son('sursaut', U0, 1); etat.secousse = .6; secousse = 1; },
    geyser: (r, c, o) => { let t = 0; k.plusTard((dt) => { t += dt; const lent = o.lent ? .35 : 1; for (let i = 0; i < (o.lent ? 1 : 3); i++) { const cote = [-1, .5, -.5, 1][(k.hasard() * 4) | 0]; k.mousse.bulle(U0 + k.al(-18, 18), bouche[1], cote * k.al(380, 520), -k.al(700, 1000) * (lent < 1 ? .75 : 1), k.al(16, 30), c, '#ffffff'); } return t > (o.lent ? 3.5 : 1.8); }); },
    secoue: () => { etat.secousse = .9; secousse = 1; k.son('grondement', U0, 1); },
    silence: () => { k.son('silence', U0, 0); }, boum: (r, c) => { RENDU.etincelles(r, '#ffe080'); RENDU.fumee(r, c); etat.secousse = 1; k.son('boum', U0, 1); },
    nuage: (r) => gerbe(20, (i) => P({ genre: 'volute', masse: 'nuage', u: U0 - 150 + (i % 11) * 30 + k.al(-9, 9), v: 318 + (i > 10 ? 30 : 0) - Math.sin((i % 11) / 10 * Math.PI) * (i > 10 ? 4 : 30) + k.al(-7, 7), z: z + .03 + i * .0001, r: k.al(30, 50), couleur: i > 10 ? '#57536e' : '#77738e', vie: 5, gonfle: .12, vu: 6 })),
    eclair: () => { eclairT = .45; k.son('tonnerre', U0, .8); },
    pluie: () => { let t = 0; k.plusTard((dt) => { t += dt; for (let i = 0; i < 2; i++) P({ genre: 'goutte', u: U0 + k.al(-190, 190), v: 700, r: k.al(4, 7), couleur: '#86c6ee', vv: -k.al(330, 520), vie: .8, ech: 2 }); return t > 2.4; }); },
    nuit: (r) => { nuit = 8; }, etoiles: () => gerbe(60, () => P({ genre: 'etincelle', u: U0 + k.al(-200, 200), v: 420 + k.al(-190, 190), r: k.al(4, 11), couleur: '#fff0a0', vv: -k.al(-6, 26), vie: k.al(4, 8) })),
    rejoue: () => { ['plouf', 'boing', 'couic', 'pouet', 'claque'].forEach((s, i) => k.plusTard(((t) => (dt) => { t -= dt; if (t > 0) return false; k.son(s, U0 + i * 60, .7); P({ genre: 'bulle', u: U0 - 120 + i * 60, v: 430 + (i % 2) * 60, r: 24, couleur: '#7ae6d8', vie: 1, gonfle: 2 }); return true; })(i * .45))); },
    'bulle-geante': () => { const b = P({ genre: 'bulle', u: U0, v: bouche[1], r: 30, couleur: '#c8f4ff', vie: 5 }); if (b) { b.maj = (q) => { const f = Math.min(1, q.t / 1.6), p = W(U0 + Math.sin(q.t * 1.3) * 90 * f, bouche[1] - 40 - f * 210, q.z); q.x = p[0]; q.y = p[1]; q.r = L(34 + f * 105, q.z); }; k.geante = b; } },
    canard: () => { const a = k.geante; const c = P({ genre: 'goutte', u: U0, v: bouche[1], r: 26, couleur: '#ffcb24', vie: 3.8, z: z + .05 }); if (c && a) c.maj = (q) => { q.x = a.x + Math.sin(q.t * 3) * .03; q.y = a.y - .02; }; k.son('pouet', U0, .7); },
    volutes: (r, c) => { RENDU.poursuit(r, '#1c1030'); }, poudre: (r, c) => gerbe(70, () => P({ genre: 'charbon', u: U0, v: bouche[1], r: k.al(4, 8), couleur: '#e8b860', vu: k.al(-420, 420), vv: -k.al(80, 420), g: 380, vie: k.al(1.5, 3) })),
    'tout-se-gratte': () => { gratte = 5; }, 'boule-d-etincelles': (r, c) => { let t = 0; k.plusTard((dt) => { t += dt; const d = etat.doigt, u = d ? d.u : U0 + Math.cos(t * 2.4) * 240, v = d ? d.v : 400 + Math.sin(t * 3.1) * 150; for (let i = 0; i < 4; i++) { const a = k.al(0, 6.283); P({ genre: 'etincelle', u: u + Math.cos(a) * 34, v: v + Math.sin(a) * 34, r: k.al(4, 9), couleur: c, vu: -Math.sin(a) * 240, vv: Math.cos(a) * 240, vie: .35 }); } return t > 6; }); },
    remue: () => { secousse = .6; k.son('remue', U0, .6); },
    chaussette: (r, c) => { const q = k.plan(chaussetteT(c), L(96, z), L(112, z), [0, 0, z + .06], { melange: true }); q.renderOrder = 8; let t = 0; k.plusTard((dt) => { t += dt; q.position.set(...W(U0 + t * 120, bouche[1] - 20 - 520 * t + 330 * t * t, z + .06)); q.rotation.z = -t * 3.4; q.material.uniforms.uA.value = Math.max(0, Math.min(1, (3 - t) * 3)); if (t <= 3) return false; k.effets.remove(q); q.geometry.dispose(); q.material.map && q.material.map.dispose(); q.material.uniforms.t.value.dispose(); q.material.dispose(); return true; }); for (let i = 0; i < 14; i++) P({ genre: 'goutte', u: U0 + k.al(-30, 30), v: bouche[1], r: k.al(5, 9), couleur: c, vu: k.al(-200, 200), vv: -k.al(120, 360), g: 800, vie: .7 }); k.son('floc', U0, .8); },
    ralenti: (r, c, o) => { ralenti = o.duree || 8; }, 'goutte-lente': (r, c) => P({ genre: 'goutte', u: U0, v: bouche[1] - 60, r: 22, couleur: c, vv: 8, g: 14, vie: 5, ech: 1.5 }), baille: () => { k.son('baille', U0, .7); RENDU.ronfle(); },
    tasses: () => { etat.secousse = 1; k.son('vaisselle', U0, 1); },
    piece: (r, c, o) => { piece.nom = o.effet; piece.t = o.duree || 8; }, ailleurs: (r) => { k.dire('ailleurs', { lieu: 'cuisine', couleur: hex(r.couleur) }); k.son('fracas-lointain', U0, .6); },
  };
  let eclairT = 0, nuit = 0, gratte = 0, ralenti = 0, secousse = 0;
  k.eclairs(() => { if (eclairT <= 0) return []; const a = W(U0 - 30, 330, z), b = W(U0 + 40, 700 - hp, z); return [{ a, b, w: 1.4, branches: 3 }]; });
  function jouer(noms_, cadran) {
    const r = Mel().preparer(noms_, cadran == null ? etat.demesure : cadran), c = hex(r.couleur);
    cours = { r, c, t: 0, i: 0 }; carnet.noter(r); teinte.v = r.couleur.slice();
    if (nappe) { remplir(c, .66, .4); for (const a of Mel().appels(r, { cible: 'chaudron', x: undefined, y: undefined })) if (a.type === 'bulles' || a.type === 'transition' || a.type === 'cristallisation') cours.appels = (cours.appels || []).concat(a); }
    k.dire('melange', { id: r.id, cle: r.cle }); return r;
  }
  /* le vrai liquide s'ouvre tout seul à la première visite (personne ne l'appelait : le chaudron restait incolore quoi qu'on y jette) */ let demande = 0;
  k.avance((dt, e) => {
    if (demande < 1 && (!PC.lieux || PC.lieux.courant === 'repaire' && !PC.lieux.enRoute)) { demande += dt / .4; if (demande >= 1) ouvrirNappe(); }
    for (let i = lances.length - 1; i >= 0; i--) { const o = lances[i]; o.t += dt / .5; const f = Math.min(1, o.t); poser(o, o.de[0] + (U0 - o.de[0]) * f, o.de[1] + (610 - o.de[1]) * f - Math.sin(f * Math.PI) * 190); o.carte.rotation.z = f * 7; if (o.t >= 1) { oter(o); lances.splice(i, 1); ajouter(o.id); } }
    if (attente > 0 && !lances.length && !tenu) { attente -= dt; if (attente <= 0) jouer(liste.slice()); }
    if (cours) { cours.t += dt * (ralenti > 0 ? .5 : 1); const O = cours.r.ordres; while (cours.i < O.length && O[cours.i].t <= cours.t) { const o = O[cours.i++]; if (RENDU[o.quoi]) RENDU[o.quoi](cours.r, cours.c, o); }
      if (cours.appels) while (cours.appels.length && cours.appels[0].t <= cours.t) { const a = cours.appels.shift(), p = Object.assign({}, a.p); delete p.x; delete p.y; PC.nappe.effet(a.type, p); }
      if (cours.t > Math.min(cours.r.fin, 9)) { cours = null; liste = []; if (nappe) remplir('#8fd0d8', .42, .12); teinte.v = [.45, .75, .8]; } }
    eclairT -= dt; nuit = Math.max(0, nuit - dt); ralenti = Math.max(0, ralenti - dt); gratte = Math.max(0, gratte - dt); secousse = Math.max(0, secousse - dt * 1.5);
    if (nuit > 0) etat.noir = Math.min(.75, etat.noir + dt * 2);
    if (gratte > 0) etat.secousse = Math.max(etat.secousse, .28);
    /* la pièce, quand le cadran est dans le rouge */
    piece.t = Math.max(0, piece.t - dt); const actif = piece.t > 0 ? piece.nom : null, q = Math.min(1, piece.t, 1);
    rayures.visible = actif === 'rayures'; if (rayures.visible) rayures.material.uniforms.uA.value = .16 * q;
    buee.visible = actif === 'buee'; if (buee.visible) buee.material.uniforms.uA.value = .5 * q;
    if (actif === 'neige' && k.hasard() < dt * 50) k.grainPx({ genre: 'bulle', u: k.al(0, 1248), v: 20, z: .2, r: k.al(4, 9), couleur: '#ffffff', vv: k.al(60, 140), vu: k.al(-30, 30), vie: 6 });
    if (actif === 'apesanteur' && k.hasard() < dt * 9) k.grainPx({ genre: ['mousse', 'bulle', 'goutte'][(k.hasard() * 3) | 0], u: k.al(150, 1100), v: k.al(640, 720), z: .15, r: k.al(8, 18), couleur: ['#54e03a', '#b860ff', '#ffcf3a', '#ff6a8a'][(k.hasard() * 4) | 0], vv: -k.al(20, 80), vie: 6 });
    if (actif === 'tailles') for (const n of ['bocaux', 'plante']) { /* la plante et les bêtes changent de taille */ const P_ = k.parties[n]; if (P_ && P_.bocaux) P_.bocaux.forEach((b, i) => b.m && b.m.scale.multiplyScalar(1 + Math.sin(e.t * 3 + i) * .35 * q)); }
    /* le chaudron : il se retire pendant une expérience */
    const parti = k.parties.experiences && k.parties.experiences.enCours() ? 1 : 0; g.userData.p = (g.userData.p || 0) + (parti - (g.userData.p || 0)) * Math.min(1, dt * 7); const dy = -g.userData.p * .75;
    const bouge = secousse > 0 ? Math.sin(e.t * 40) * .012 * secousse : 0; g.position.set(x0 + bouge, base[1] + dy, z); ombre.visible = g.userData.p < .5; lot.cache = g.userData.p > .5; liq.visible = !lot.cache && !nappe; if (nappe) PC.nappe.voir = lot.cache ? 0 : 1;
    for (let i = 0; i < 3; i++) teinte.c[i] += (teinte.v[i] - teinte.c[i]) * Math.min(1, dt * 4); liq.material.uniforms.uL.value = liq.material.uniforms.uL.value === k.teinteCommune.value ? new T.Color() : liq.material.uniforms.uL.value; liq.material.uniforms.uL.value.setRGB(teinte.c[0], teinte.c[1], teinte.c[2]);
    if (!cours && !parti && k.hasard() < dt * 2.5) k.grain({ genre: 'bulle', x: x0 + k.al(-.6, .6) * r, y: y0 + h * .1, z: z + .02, r: L(k.al(3, 6), z), couleur: hex(teinte.c), vy: k.al(.05, .09), vie: h * .45 / .07 });
  });
  return { ouvrirNappe, jouer, ajouter, lacher: (id) => { lacher(paquet(id, UI(noms.indexOf(id)), VI - 30)); }, carnet, liste: () => liste, enCours: () => cours && cours.r, nappe: () => nappe, U0, hp };
});
})(typeof window !== 'undefined' ? window : globalThis);
