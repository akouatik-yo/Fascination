/* Le Temps des rouages — la grande horloge en DONNÉES (et un petit mécanisme d'essai). Format : CONTRAT.md, « Ajouts (A) ». */
'use strict';
var RO = typeof RO !== 'undefined' ? RO : (typeof globalThis !== 'undefined' && globalThis.RO) || {};
if (typeof globalThis !== 'undefined') globalThis.RO = RO;
if (typeof module !== 'undefined') module.exports = RO;
(function () {
  /* mécanisme d'essai : poids, tambour, centre 64, moyenne 60, pignons de 8, échappement de 30, minuterie, trois aiguilles */
  function simple() {
    const inter = (a, da, b, db, cote) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), l = (da * da - db * db + d * d) / (2 * d), h = Math.sqrt(da * da - l * l) * cote;
      return [a[0] + l * dx / d - h * dy / d, a[1] + l * dy / d + h * dx / d]; };
    const centre = [0, 0], ech = [0, 190], tiers = inter(centre, 108, ech, 88.4, 1), tambour = [-114.55, -114.55], minut = [40 * Math.sin(2.2), 40 * Math.cos(2.2)];
    const arbres = [
      { id: 'centre', p: centre, z0: -40, z1: 46, r: 5 }, { id: 'tiers', p: tiers, z0: -60, z1: -22, r: 4 }, { id: 'echap', p: ech, z0: -60, z1: 34, r: 3 },
      { id: 'tambour', p: tambour, z0: -50, z1: 0, r: 8 }, { id: 'minut', p: minut, z0: 0, z1: 30, r: 3 }, { id: 'heures', p: centre, z0: 16, z1: 40, r: 7, canon: 'centre' },
      { id: 'ancre', p: [0, 290], z0: -90, z1: -40, r: 4, mobile: true }, { id: 'cliquet', p: [tambour[0], tambour[1] + 48], z0: -8, z1: 2, r: 3 }];
    const R = (id, arbre, type, dents, mod_, z, ep, matiere, plus) => Object.assign({ id, arbre, type, dents, module: mod_, z, ep, matiere, rayons: type === 'roue' ? (dents > 40 ? 6 : 4) : 0, etage: Math.round(-z / 20) }, plus);
    const pieces = [
      R('grande-roue', 'tambour', 'roue', 96, 3, -10, 7, 'laiton'), { id: 'barillet', arbre: 'tambour', type: 'tambour', z: -30, ep: 30, matiere: 'laiton-vieux', forme: { r: 26 }, remonte: 8, etage: 2 },
      { id: 'rochet', arbre: 'tambour', type: 'rochet', dents: 36, module: 2, z: -3, ep: 4, matiere: 'acier', remonte: 8, etage: 0 },
      R('pignon-centre', 'centre', 'pignon', 12, 3, -10, 10, 'acier'), R('roue-centre', 'centre', 'roue', 64, 3, -30, 6, 'laiton'),
      R('pignon-tiers', 'tiers', 'pignon', 8, 3, -30, 9, 'acier'), R('roue-tiers', 'tiers', 'roue', 60, 2.6, -50, 5, 'laiton'),
      R('pignon-echap', 'echap', 'pignon', 8, 2.6, -50, 8, 'acier'), R('roue-echap', 'echap', 'echappement', 30, 3.4, -68, 4, 'laiton'),
      { id: 'cliquet', arbre: 'cliquet', type: 'levier', z: -3, ep: 4, matiere: 'acier-bleui', forme: { genre: 'cliquet', L: 14 }, etage: 0 },
      { id: 'ancre', arbre: 'ancre', type: 'levier', z: -68, ep: 6, matiere: 'acier', forme: { genre: 'ancre', entraxe: 100 }, etage: 3 },
      { id: 'balancier', arbre: 'ancre', type: 'balancier', z: -90, ep: 20, matiere: 'or', forme: { L: 993.6, rLentille: 80 }, etage: 5 },
      R('chaussee', 'centre', 'pignon', 10, 2, 8, 6, 'acier'), R('roue-minuterie', 'minut', 'roue', 30, 2, 8, 4, 'laiton'),
      R('pignon-minuterie', 'minut', 'pignon', 8, 2, 20, 6, 'acier'), R('roue-heures', 'heures', 'roue', 32, 2, 20, 4, 'laiton'),
      { id: 'aig-heures', arbre: 'heures', type: 'aiguille', z: 36, ep: 4, matiere: 'bronze-vert', forme: { genre: 'serpent', L: 140 }, etage: -2 },
      { id: 'aig-minutes', arbre: 'centre', type: 'aiguille', z: 44, ep: 3, matiere: 'or', forme: { genre: 'fleche', L: 200 }, etage: -2 },
      { id: 'aig-secondes', arbre: 'echap', type: 'aiguille', z: 34, ep: 2, matiere: 'acier-bleui', forme: { genre: 'secondes', L: 55 }, etage: -2 }];
    const E = (a, b) => ({ type: 'engrene', a, b });
    const liaisons = [E('grande-roue', 'pignon-centre'), E('roue-centre', 'pignon-tiers'), E('roue-tiers', 'pignon-echap'), E('chaussee', 'roue-minuterie'), E('pignon-minuterie', 'roue-heures'),
      { type: 'echappement', roue: 'roue-echap', ancre: 'ancre', balancier: 'balancier', sens: -1, amplitude: 2.4 },
      { type: 'poids', tambour: 'barillet', r: 26, brins: 4, x: -330, y0: -250, z: -30, course: 800 }, { type: 'cliquet', roue: 'rochet', cliquet: 'cliquet' }];
    const cadrans = [{ id: 'cadran', arbre: 'centre', p: centre, z: 26, r: 225, r0: 165, genre: 'heures' }, { id: 'cadran-s', arbre: 'echap', p: ech, z: 28, r: 62, r0: 44, genre: 'secondes' }];
    return { nom: 'essai', battement: 1, arbres, pieces, liaisons, cadrans };
  }

  /* ================= la grande horloge ================= */
  const TAU = 2 * Math.PI, RAD = Math.PI / 180;
  const graine = (n) => { let f = n >>> 0; return () => { f = (f + 0x6D2B79F5) | 0; let t = Math.imul(f ^ (f >>> 15), 1 | f); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const BAT = 0.75; // le balancier bat les trois quarts de seconde (558,9 mm) ; échappement de 40 dents : un tour par minute

  /* --- cames calculées (ciel moyen de l'an 2000, latitude 45°) --- */
  const AN = 365.242190;
  function soleil(d) { // d : jours depuis J2000,0 ; renvoie équation du temps (min) et déclinaison (rad)
    const g = (357.529 + 0.98560028 * d) * RAD, L = 280.466 + 0.98564736 * d, l = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD;
    const ad = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / RAD; let E = ((L - ad) % 360 + 540) % 360 - 180;
    return { eq: E * 4, dec: Math.asin(Math.sin(e) * Math.sin(l)) }; }
  const demiJour = (dec, lat) => { const f = (lat || 45) * RAD; return Math.acos((Math.sin(-0.833 * RAD) - Math.sin(f) * Math.sin(dec)) / (Math.cos(f) * Math.cos(dec))) / RAD / 15; };
  /* profil : r[i] au rayon d'angle i/n tour ; la came fait un tour par an (angle = fraction d'année), le galet est à `dir` tours */
  function profil(n, dir, f) { const r = []; for (let i = 0; i < n; i++) { const tau = (((dir - i / n) % 1) + 1) % 1; r.push(Math.round(f(soleil(tau * AN - 0.5)) * 1000) / 1000); } return r; }

  const PLAN = /*PLAN*/{
    "minuterie": [[0,0,16.2366037,-68.090914962,0,0],[20,-2]],
    "marche": [[0,0,68.514121586,-126.656287421,88.044694516,-325.700394897,42.78667851,-462.403401401,0,-530],[-24,-46]],
    "force": [[-1050,-615,-919.821118456,-827.963890836,-725.038232772,-734.606365994,-695.320591784,-532.782527427,-676.314127201,-341.725587474,-474.166440492,-314.297267105,-375.984391025,-149.299433294,-239.717343811,-31.692920533,-85.470567142,-165.199219588,0,0],[-2,-68]],
    "secteur-eq": [[-443.182909061,305.937430358,-535,255],[-46]],
    "ensoleillement": [[-400,180,-542.121293499,203.184864331,-700.362281415,210.280619654,-880.188269874,179.745821886,-1059.33348793,145.442019655,-1172.738886506,28.081653372,-1146.230138849,-142.672925769,-1007.417208946,-39.761262232,-860,-60],[-222]],
    "secteur-lever": [[-920.66776454,-214.011111111,-860,-240],[20]],
    "secteur-coucher": [[-920.66776454,-214.011111111,-860,-240],[-222]],
    "mensuel": [[535,255,656.640480474,151.059663701,655.501287523,41.065562771,620,-25],[-156]],
    "seculaire": [[535,255,600.831659506,219.066831385,535,255],[-222,-200]],
    "gregorien": [[535,255,469.373295866,218.693861338],[-112]],
    "h24": [[0,0,-6.327715385,65.695966528,-70.159643362,106.945026769,-152.685393253,163.420690597],[-200]],
    "annee": [[-152.685393253,163.420690597,-179.265951359,140.497254318,-216.812808765,123.056110465,-254.179269911,99.634804323,-400,180],[-112,-90,-46,-112]],
    "lune-zodiaque": [[-152.685393253,163.420690597,-64.400691575,140.347460447,27.407890782,103.977875548,190.520285,40.579556547,364.7975525,-35.100256039,509.765094832,-176.488592439,666.029496998,-320.494448625,728.160161409,-489.431657492,894.25650867,-586.736608171,977.232508202,-391.106259039,860,-240],[-134,-156]],
    "dragon": [[860,-240,870.846437625,-306.724169465,952.1261583,-217.22323647,860,-240],[-46,-68]],
    "apside": [[860,-240,913.999070658,-213.844687575,860,-240],[20,-2]],
    "lunaison": [[-152.685393253,163.420690597,-130.642369301,132.467417829,-110.555275896,92.199456886,-81.040828723,23.250944153,-209.408246194,-32.622181156,-246.663536828,-179.985824297,-219.405360485,-313.226177879,0,-255],[-2,20,-90]],
    "montee": [[-152.685393253,163.420690597,-197.492274357,74.020783406,-263.405805662,149.223219475,-254.152581389,248.794188339,-249.35712421,348.679140111,-150,360],[-24]],
    "zodiaque": [[-700.362281415,210.280619654,-526.697105663,257.613554607,-325.504390686,280.586178313,-88.004414958,280.693553169,141.387853362,219.167646145,366.551517655,161.223066746,598.241945313,141.837615196,829.802231906,89.0542497,1063.695739483,47.822258319,1015.15703959,-159.059941526,860,-240],[-178]],
    "temps-vrai": [[-235,-215,-231.754352985,-69.436179717,-120.518332905,-56.376783229,-20.599588647,-92.944590739,0,0],[-222]],
    "entree-a": [[0,0,27.264969919,-116.861548061,-52.70935726,-206.327223,-147.558332912,-132.817551406,-235,-215],[-112]],
    "entree-b": [[-535,255,-614.855210295,135.170348458,-583.646861905,6.912643072,-475.34382208,-28.674595717,-434.434508447,-147.848536065,-360.152093182,-256.963717329,-235,-215],[-2]],
    "age-lune": [[0,-255,128.194991526,-274.031661712,263.822744456,-322.416707288,384.840961271,-212.923186024,450,-305],[-2]],
    "sonnerie": [[1050,-615,887.463281744,-804.425381664],[20]],
    "rouet": [[887.463281744,-804.425381664,780.443412655,-839.10963775],[-90]],
    "volant": [[780.443412655,-839.10963775,740.490151513,-908.418633733],[-24]],
    "compte": [[887.463281744,-804.425381664,943.591963662,-828.943406996,1050.048213563,-861.248659772,1127.319080582,-924.724742749],[-46,-68]],
    "remontoir-barillet": [[-1050,-615,-1052.603157396,-770.978279166,-1063.669331572,-884.439901705,-993.397263622,-958.371197284],[-156,-134]],
    "remontoir-barillet-s": [[1050,-615,1094.595417761,-764.48996192,1066.444941433,-874.959644107,981.495102398,-931.417813117],[-178,-156]],
    "report": [[-150,-120,-82.406002992,-179.422651981,2.401111837,-209.551596111,89.412743055,-186.55211714,150,-120],[424]],
    "t-mercure": [[-150,-120,-127.318125,-99.23717152,0,-120],[440,446]],
    "t-venus": [[-150,-120,-96.849375,-53.027908334,0,-120],[452,458]],
    "t-terre": [[-150,-120,-129.502495659,-156.658591296,-92.189621721,-186.853780292,-63.156642104,-214.004260851,0,-120],[464,470,476]],
    "t-mars": [[150,-120,77.832326202,-100.522080228,97.594110961,-16.361077601,65.414770582,-33.374309297,0,-120],[488,482,494]],
    "t-jupiter": [[150,-120,83.15623085,-158.723029658,91.044500675,-253.645828285,68.028086307,-226.94737946,0,-120],[506,500,512]],
    "t-saturne": [[150,-120,108.368490038,-78.901735094,101.084865207,-17.079317563,25.015824543,-34.327536382,0,-120],[518,524,530,536]],
    "precession": [[0,-120,-190.039302344,-197.408678871,-236.566912327,-268.72280096,-304.051858048,-173.943559557,0,-120],[546,553,560,572]] }/*FIN*/;
  /* --- atelier : pose des arbres et des roues sans qu'aucune n'en traverse une autre --- */
  const COUCHES = [20, -2, -24, -46, -68, -90, -112, -134, -156, -178, -200, -222];
  const JEU = 2.5;
  function grande() {
    grande.cherches = 0; grande.plan = {};
    const alea = graine(1729), arbres = [], pieces = [], liaisons = [], cadrans = [], bati = [];
    const A = new Map(), mondes = { z: { disques: [], axes: [] }, h: { disques: [], axes: [] } };
    function arbre(id, p, o) {
      o = o || {}; const a = { id, p: p ? p.slice() : null, r: o.r || 4, canon: o.canon || null, monde: o.monde || 'z', z0: Infinity, z1: -Infinity, cale: o.cale || 0, mobile: o.mobile || false };
      A.set(id, a); arbres.push(a); mondes[a.monde].axes.push(a); if (o.avant !== undefined) { a.z0 = o.avant - 6; a.z1 = o.avant; } return a; }
    const racine = (a) => (a.canon ? racine(A.get(a.canon)) : a.id);
    const ext = (p) => (p.type === 'came' ? Math.max.apply(null, p.forme.contour) : p.type === 'interieure' ? p.module * (p.dents / 2 + 3) : p.dents ? p.module * (p.dents / 2 + 1) : p.R || 0);
    function zoneLibre(m, x, y, R, opt) { // enveloppe de la composition (vue de face)
      if (m !== 'z' || opt.libre) return true;
      if (Math.abs(x) + R > 1350 || y - R < -1135 || y + R > 455) return false;
      if (y + R > 416 && Math.abs(x) - R < 470) return false; // place du planétaire
      if (!opt.bas) { if (Math.abs(x) - R < 560 && y - R < -440) return false; }
      for (const sx of [-955, 955]) if (Math.hypot(x - sx, y - 385) < R + 115) return false;
      return true; }
    const chevauche = (a0, a1, b0, b1) => a0 < b1 - 0.01 && b0 < a1 - 0.01;
    /* essaie de poser des pièces ; renvoie une fonction d'annulation, ou null */
    const motifs = {}, non = (k) => { motifs[k] = (motifs[k] || 0) + 1; };
    function essayer(liste, opt) {
      opt = opt || {}; const sauvegarde = [], posees = [];
      const annuler = () => { for (let i = posees.length - 1; i >= 0; i--) { const q = posees[i]; mondes[q.m].disques.pop(); pieces.pop(); } for (let i = sauvegarde.length - 1; i >= 0; i--) { const s = sauvegarde[i]; s[0].z0 = s[1]; s[0].z1 = s[2]; } };
      for (const p of liste) {
        const a = A.get(p.arbre), m = a.monde, R = p.type === 'levier' || p.type === 'aiguille' ? 0 : ext(p), z0 = p.z - p.ep / 2, z1 = p.z + p.ep / 2, x = a.p[0], y = a.p[1], ra = racine(a);
        const d = { x, y, R, z0, z1, ra, id: p.id, lie: p.lie || [] };
        if (R && !zoneLibre(m, x, y, R, opt)) { non('zone ' + p.id); annuler(); return null; }
        const M = mondes[m];
        if (R) for (const e of M.disques) { if (!e.R || !chevauche(z0, z1, e.z0, e.z1)) continue; if (e.ra === ra) { non('axe ' + p.id + '~' + e.id); annuler(); return null; } if (e.lie.indexOf(p.id) >= 0 || d.lie.indexOf(e.id) >= 0) continue; if (Math.hypot(x - e.x, y - e.y) < R + e.R + JEU) { non('roue ' + p.id + '~' + e.id); annuler(); return null; } }
        if (R) for (const b of M.axes) { if (!b.p || !chevauche(z0, z1, b.z0, b.z1) || racine(b) === ra) continue; if (Math.hypot(x - b.p[0], y - b.p[1]) < R + b.r + 0.5) { non('tige ' + p.id + '~' + b.id); annuler(); return null; } }
        const bout = m === 'h' ? 0.5 : 2, n0 = Math.min(a.z0, z0 - bout), n1 = Math.max(a.z1, z1 + bout);
        if (n0 !== a.z0 || n1 !== a.z1) {
          for (const e of M.disques) { if (e.ra === ra || !e.R || !chevauche(n0, n1, e.z0, e.z1)) continue; if (Math.hypot(x - e.x, y - e.y) < a.r + e.R + 0.5) { non('arbre ' + a.id + '~' + e.id); annuler(); return null; } }
          for (const b of M.axes) { if (b === a || !b.p || racine(b) === ra || !chevauche(n0, n1, b.z0, b.z1)) continue; if (Math.hypot(x - b.p[0], y - b.p[1]) < a.r + b.r + 1) { non('axes ' + a.id + '~' + b.id); annuler(); return null; } }
          sauvegarde.push([a, a.z0, a.z1]); a.z0 = n0; a.z1 = n1;
        }
        M.disques.push(d); pieces.push(p); posees.push({ m });
      }
      return annuler; }
    const rouage = (id, ar, dents, module_, z, o) => { const pig = dents <= 20; return Object.assign({ id, arbre: ar, type: pig ? 'pignon' : 'roue', dents, module: module_, z, ep: pig ? 14 : 8,
      matiere: pig ? 'acier' : dents > 110 ? 'laiton-vieux' : 'laiton', rayons: pig ? 0 : module_ * dents > 260 ? 6 : module_ * dents > 110 ? 5 : 4, etage: Math.round((20 - z) / 24), lie: [] }, o); };

    /* cercle-cercle */
    function inter(a, da, b, db, pres) { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); if (d > da + db || d < Math.abs(da - db) || !d) return null;
      const l = (da * da - db * db + d * d) / (2 * d), h = Math.sqrt(Math.max(0, da * da - l * l)), mx = a[0] + l * dx / d, my = a[1] + l * dy / d;
      const s1 = [mx - h * dy / d, my + h * dx / d], s2 = [mx + h * dy / d, my - h * dx / d];
      return Math.hypot(s1[0] - pres[0], s1[1] - pres[1]) < Math.hypot(s2[0] - pres[0], s2[1] - pres[1]) ? s1 : s2; }

    /* un train : de l'arbre `de` à l'arbre `vers`. étapes [menante|null (= roue folle), menée, module] */
    function train(nom, de, vers, etapes, opt) {
      opt = opt || {}; const n = etapes.length, D = A.get(de), F = A.get(vers) || arbre(vers, null, opt.fin);
      const modu = []; let courant = 0; for (const e of etapes) { if (e[2]) courant = e[2]; modu.push(courant); }
      const menante = []; for (let i = 0; i < n; i++) menante.push(etapes[i][0] === null ? etapes[i - 1][1] : etapes[i][0]);
      const d = etapes.map((e, i) => modu[i] * (menante[i] + e[1]) / 2);
      const inters = []; for (let i = 1; i < n; i++) inters.push(arbre(nom + '-' + i, null, { r: opt.r || 3.5, monde: D.monde }));
      const echecs = {}, fixe = !!F.p, couches = opt.couches || COUCHES; for (const k in motifs) delete motifs[k]; let meilleur = null, essais = 0, trouves = 0;
      const max = opt.essais || 6000, voulus = opt.trouves || 25;
      const poser = (P, ordre, figees) => {
        for (let i = 0; i < inters.length; i++) inters[i].p = P[i + 1];
        if (!fixe) F.p = P[n];
        const defaire = []; const ids = [];
        const raz = () => { for (let i = defaire.length - 1; i >= 0; i--) defaire[i](); for (const a of inters) a.p = null; if (!fixe) F.p = null; };
        let i = 0; const zs = [];
        while (i < n) {
          let j = i + 1; while (j < n && etapes[j][0] === null) j++; // étapes i..j-1 : un même plan
          const faire = (z) => { const l = []; const id0 = nom + '-m' + i;
            l.push(rouage(id0, i ? inters[i - 1].id : de, menante[i], modu[i], z));
            for (let k = i; k < j; k++) { const id = nom + '-r' + (k + 1); l.push(rouage(id, k < n - 1 ? inters[k].id : vers, etapes[k][1], modu[k], z)); }
            if (D.monde === 'h') for (const q of l) { q.ep = q.dents <= 20 ? 5 : 3.5; q.etage = Math.round((q.z - 430) / 16) + 1; }
            for (let k = 0; k < l.length; k++) { if (k) { l[k].lie.push(l[k - 1].id); l[k - 1].lie.push(l[k].id); } }
            return l; };
          let ok = null, l = null;
          const cs = figees ? [figees[zs.length]] : opt.coucheFin && j === n ? opt.coucheFin : couches;
          const prec = zs.length ? zs[zs.length - 1] : null, ord = figees || (opt.coucheFin && j === n) ? cs.map((_, q) => q) : prec === null ? ordre : ordre.slice().sort((u, v) => Math.abs(couches[u] - prec) - Math.abs(couches[v] - prec)); // tiges courtes
          for (let q = 0; q < ord.length; q++) { const z = cs[ord[q]]; l = faire(z); ok = essayer(l, opt); if (ok) { zs.push(z); break; } }
          if (!ok) { echecs[i] = (echecs[i] || 0) + 1; raz(); return null; }
          defaire.push(ok); for (let k = 1; k < l.length; k++) ids.push([l[k - 1].id, l[k].id]);
          i = j;
        }
        return { raz, ids, zs };
      };
      /* la place trouvée par la recherche est gardée dans PLAN (voir plan-horloge.mjs) : la page s'ouvre sans rien chercher */
      const su = !grande.chercher && PLAN[nom];
      if (su && su[0].length === 2 * (n + 1) && Math.hypot(su[0][0] - D.p[0], su[0][1] - D.p[1]) < 0.01) {
        const P = []; for (let k = 0; k <= n; k++) P.push([su[0][2 * k], su[0][2 * k + 1]]);
        const r0 = poser(P, couches.map((_, i) => i), su[1]); if (r0) { for (const [a, b] of r0.ids) liaisons.push({ type: 'engrene', a, b }); return r0; }
      }
      grande.cherches++;
      while (essais++ < max && trouves < voulus) {
        const P = [D.p.slice()];
        const but = fixe ? F.p : (opt.vers || D.p);
        for (let k = 1; k <= n; k++) { const t = k / n, v = opt.via && opt.via[Math.min(k - 1, opt.via.length - 1)];
          const bruit = opt.bruit || 260;
          P.push(v ? [v[0] + (alea() - 0.5) * bruit, v[1] + (alea() - 0.5) * bruit] : [D.p[0] + (but[0] - D.p[0]) * t + (alea() - 0.5) * bruit * 2, D.p[1] + (but[1] - D.p[1]) * t + (alea() - 0.5) * bruit * 2]); }
        const tendre = (a, b, l) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1; return [a[0] + dx * l / q, a[1] + dy * l / q]; };
        if (fixe) {
          for (let it = 0; it < 40; it++) { P[n] = F.p.slice(); for (let k = n - 1; k >= 1; k--) P[k] = tendre(P[k + 1], P[k], d[k]); P[0] = D.p.slice(); for (let k = 1; k <= n; k++) P[k] = tendre(P[k - 1], P[k], d[k - 1]); }
          P[n] = F.p.slice();
          if (n === 1) { if (Math.abs(Math.hypot(F.p[0] - D.p[0], F.p[1] - D.p[1]) - d[0]) > 0.02) throw new Error('entraxe ' + nom + ' ' + Math.hypot(F.p[0] - D.p[0], F.p[1] - D.p[1]) + ' / ' + d[0]); }
          else { const retour = n === 2 && Math.hypot(F.p[0] - D.p[0], F.p[1] - D.p[1]) < 0.01; // train rentrant, sur le même axe
            const th = alea() * TAU, q = retour ? (Math.abs(d[0] - d[1]) < 0.02 ? [D.p[0] + d[0] * Math.cos(th), D.p[1] + d[0] * Math.sin(th)] : null) : inter(P[n - 2], d[n - 2], F.p, d[n - 1], P[n - 1]); if (!q) continue; P[n - 1] = q; }
        } else for (let k = 1; k <= n; k++) P[k] = tendre(P[k - 1], P[k], d[k - 1]);
        const ordre = couches.map((_, i) => i); if (!opt.ordonne) for (let i = ordre.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); const t = ordre[i]; ordre[i] = ordre[j]; ordre[j] = t; }
        const r = poser(P, ordre); if (!r) continue; trouves++;
        let score = 0; for (let k = 1; k <= n; k++) { const v = opt.via ? opt.via[Math.min(k - 1, opt.via.length - 1)] : null; if (v && (k < n || !fixe)) score += Math.hypot(P[k][0] - v[0], P[k][1] - v[1]); }
        if (!meilleur || score < meilleur.score) meilleur = { score, P: P.map((x) => x.slice()), ordre: ordre.slice() };
        r.raz();
      }
      if (!meilleur) throw new Error('pas de place pour le train ' + nom + ' (' + essais + ' essais) ' + JSON.stringify(echecs) + JSON.stringify(Object.entries(motifs).sort((a, b) => b[1] - a[1]).slice(0, 8)));
      const r = poser(meilleur.P, meilleur.ordre);
      for (const [a, b] of r.ids) liaisons.push({ type: 'engrene', a, b });
      grande.plan[nom] = [[].concat(...meilleur.P).map((x) => Math.round(x * 1e9) / 1e9), r.zs];
      return r;
    }
    /* poser une pièce seule : à la première couche libre */
    function piece(p, opt) { opt = opt || {}; const couches = opt.couches || COUCHES; if (opt.fixe) { if (!essayer([p], opt)) throw new Error('pas de place pour ' + p.id + ' en z=' + p.z); return p; }
      for (const z of couches) { p.z = z; p.etage = Math.round((20 - z) / 24); if (essayer([p], opt)) return p; } throw new Error('pas de place pour ' + p.id); }
    const libre = (id, ar, type, ep, matiere, forme, plus) => Object.assign({ id, arbre: ar, type, z: 0, ep, matiere, forme, etage: 0 }, plus);
    const aiguille = (id, ar, z, genre, L, matiere, plus) => { piece(libre(id, ar, 'aiguille', 3, matiere, Object.assign({ genre, L, longueur: L }, plus), { z, etage: -3 }), { fixe: true, libre: true }); };
    const cadran = (id, ar, genre, r, plus) => cadrans.push(Object.assign({ id, arbre: ar, p: A.get(ar).p.slice(), z: 60, r, r0: 0, genre }, plus));

    const AXE = [0, -120], VERT = [-150, -120];
    /* ---------- les arbres qui portent des aiguilles (leur place est celle des cadrans) ---------- */
    arbre('centre', [0, 0], { r: 6, avant: 98 }); arbre('heures', [0, 0], { r: 8, canon: 'centre', avant: 86 }); arbre('vrai', [0, 0], { r: 10, canon: 'centre', avant: 76 });
    arbre('echap', [0, -530], { r: 4, avant: 70 }); arbre('ancre', [0, -416], { r: 5, mobile: true });
    arbre('semaine', [-455, -305], { avant: 68 }); arbre('quantieme', [-620, -25], { avant: 68 }); arbre('programme', [535, 255], { avant: 68 }); arbre('mois', [620, -25], { avant: 46 });
    arbre('siecle', [535, 255], { r: 8, canon: 'programme', avant: 64 });
    arbre('equation', [-535, 255], { avant: 68 }); arbre('age', [450, -305], { avant: 68 });
    arbre('lune', [0, -255], { avant: 40, cale: 0.097521 });
    arbre('an-z', [860, -240], { avant: 79, cale: (279.973 - 105) / 360 }); arbre('lunesid', [860, -240], { r: 8, canon: 'an-z', avant: 75, cale: (218.316 - 13.176396 * 0.5 - 105) / 360 });
    arbre('volet-l', [-860, -240], { r: 5, avant: 71, cale: 0.25 }); arbre('volet-c', [-860, -240], { r: 8, canon: 'volet-l', avant: 68, cale: -0.25 });
    A.get('semaine').cale = -5 / 7; A.get('age').cale = 0.195042;
    arbre('tambour', [-1050, -615], { r: 14 }); arbre('tambour-s', [1050, -615], { r: 14 });
    arbre('an', [-400, 180], { r: 6 }); arbre('an-s', [-860, -60], { r: 7 });

    /* ---------- échappement et balancier ---------- */
    piece({ id: 'roue-echap', arbre: 'echap', type: 'echappement', dents: 40, module: 4, z: -148, ep: 6, matiere: 'laiton', rayons: 5, etage: 7, lie: [] }, { bas: true, fixe: true });
    piece(libre('ancre', 'ancre', 'levier', 8, 'acier', { genre: 'ancre', entraxe: 114 }, { z: -148, etage: 7 }), { bas: true, fixe: true });
    piece(libre('balancier', 'ancre', 'balancier', 24, 'or', { L: 993.6 * BAT * BAT, longueur: 993.6 * BAT * BAT, rLentille: 150, r: 150 }, { z: -262, etage: 11 }), { bas: true, fixe: true });
    liaisons.push({ type: 'echappement', roue: 'roue-echap', ancre: 'ancre', balancier: 'balancier', sens: -1, amplitude: 3.2 });

    /* ---------- minuterie, 24 heures ---------- */
    train('minuterie', 'centre', 'heures', [[10, 30, 3.5], [8, 32, 3.5]], { libre: true, ordonne: true, couches: [20, -2, -24] });
    train('marche', 'centre', 'echap', [[64, 8, 4], [60, 40, 4], [null, 32], [null, 8]], { bas: true, via: [[120, -110], [110, -330], [60, -450], [0, -530]], bruit: 200, essais: 30000, trouves: 8 });
    train('force', 'tambour', 'centre', [[192, 16, 2.4], [80, 64, 3], [null, 72], [null, 56], [null, 80], [null, 48], [null, 72], [null, 64], [null, 60]],
      { via: [[-880, -890], [-690, -790], [-700, -560], [-620, -350], [-430, -230], [-290, -110], [-190, -40], [-90, -20], [0, 0]], bruit: 240, essais: 40000, trouves: 8 });
    const suiveur = (nom, came, rs, r0, L, pivotArbre, dir, o) => { // dir : angle (rad) du galet vu du centre de la came
      const C = A.get(came.arbre).p, dx = -Math.sin(dir), dy = Math.cos(dir), galet = [C[0] + r0 * dx, C[1] + r0 * dy], piv = [galet[0] - L * dy, galet[1] + L * dx];
      return { piv, galet, dir, r0, L }; };
    const posCame = (idCame, arCame, idLev, arLev, f, r0, L, D, dist, o) => { // le pivot est à `dist` de l'arbre D (pour le secteur) ou libre
      const C = A.get(arCame).p; let choix = [];
      if (D) { const q = inter(C, Math.hypot(r0, L), A.get(D).p, dist, [C[0], C[1] + 500]), q2 = inter(C, Math.hypot(r0, L), A.get(D).p, dist, [C[0], C[1] - 500]); choix = [q, q2].filter(Boolean); }
      else for (let k = 0; k < 24; k++) { const a = k * TAU / 24 + 0.13; choix.push([C[0] + Math.hypot(r0, L) * Math.cos(a), C[1] + Math.hypot(r0, L) * Math.sin(a)]); }
      for (const piv of choix) {
        const th = Math.atan2(-(piv[0] - C[0]), piv[1] - C[1]), dir = th - Math.atan2(L, r0); // pivot = galet + L·(perpendiculaire)
        const galet = [C[0] - r0 * Math.sin(dir), C[1] + r0 * Math.cos(dir)], pv = [galet[0] - L * Math.cos(dir), galet[1] - L * Math.sin(dir)];
        const rs = f(dir / TAU), a = A.get(arLev) || arbre(arLev, pv, { r: 5 }); a.p = pv;
        const came = libre(idCame, arCame, 'came', 10, 'acier', { genre: 'came', contour: rs }, {});
        for (const z of (o.couches || COUCHES)) { came.z = z; came.etage = Math.round((20 - z) / 24);
          const lev = libre(idLev, arLev, 'levier', 6, 'acier-bleui', { genre: o.genre || 'suiveur', longueur: Math.hypot(galet[0] - pv[0], galet[1] - pv[1]), r: 9 }, { z, etage: came.etage, phase: Math.atan2(-(galet[0] - pv[0]), galet[1] - pv[1]) });
          if (essayer([came, lev], o)) { liaisons.push({ type: 'came', came: idCame, levier: idLev, L, r0, dir: ((dir % TAU) + TAU) % TAU }); return { pv, galet }; } }
      }
      throw new Error('pas de place pour ' + idCame);
    };
    posCame('came-equation', 'an', 'lev-equation', 'eq-secteur', (dir) => profil(120, dir, (s) => 75 + 110 * TAU * s.eq / 360), 75, 110, 'equation', 105, {});
    train('secteur-eq', 'eq-secteur', 'equation', [[72, 12, 2.5]], {});
    train('ensoleillement', 'an', 'an-s', [[60, 60, 2.4], [null, 72], [null, 80], [null, 72], [null, 64], [null, 80], [null, 64], [null, 60]],
      { via: [[-620, 310], [-790, 350], [-960, 270], [-1150, 190], [-1210, 10], [-1140, -130], [-990, -70], [-860, -60]], bruit: 200, essais: 60000, trouves: 6 });
    const cl = (s) => demiJour(s.dec) - 6;
    posCame('came-lever', 'an-s', 'lev-lever', 'sec-lever', (dir) => profil(96, dir, (s) => 70 - 150 * TAU * cl(s) / 96), 70, 150, 'volet-l', 66, {});
    posCame('came-coucher', 'an-s', 'lev-coucher', 'sec-coucher', (dir) => profil(96, dir, (s) => 70 + 150 * TAU * cl(s) / 96), 70, 150, 'volet-c', 66, {});
    train('secteur-lever', 'sec-lever', 'volet-l', [[48, 12, 2.2]], {});
    train('secteur-coucher', 'sec-coucher', 'volet-c', [[48, 12, 2.2]], {});

    const dessus = [20, -2, -24, -46, -68, -90];
    piece(libre('etoile-semaine', 'semaine', 'disque', 8, 'acier', { genre: 'etoile', n: 7, r: 40 }, { R: 40 }), { couches: dessus });
    piece(libre('etoile-quantieme', 'quantieme', 'disque', 8, 'acier', { genre: 'etoile', n: 31, r: 62 }, { R: 62 }), { couches: dessus });
    const crans = []; for (let k = 0; k < 48; k++) crans.push([31, k === 1 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][k % 12]);
    piece(libre('came-48', 'programme', 'disque', 10, 'acier-bleui', { genre: 'programme', crans, r: 78 }, { R: 78 }), { couches: [-24, -46, -68, -90, -112] });
    train('mensuel', 'programme', 'mois', [[80, 48, 2.5], [null, 40], [null, 20]], { via: [[700, 180], [690, 60], [620, -25]] });
    train('seculaire', 'programme', 'siecle', [[10, 50, 2.5], [10, 50, 2.5]], { bruit: 200 });
    train('gregorien', 'siecle', 'q400', [[12, 48, 2.5]], { via: [[420, 190]], bruit: 300 });
    piece(libre('came-400', 'q400', 'disque', 10, 'or', { genre: 'programme400', r: 26 }, { R: 26 }));
    liaisons.push({ type: 'saut', de: 'jour24', vers: 'semaine', sur: 7, sens: -1 },
      { type: 'saut', de: 'jour24', vers: 'quantieme', sur: 31, sens: -1, regle: 'perpetuel', programme: 'came-48', arbreProgramme: 'programme', siecle: 'came-400' },
      { type: 'saut', de: 'jour24', vers: 'programme', sur: 48, sens: -1, regle: 'programme' });
    /* la roue des 24 heures : quatre trains en partent (année, lune, zodiaque, planétaire) */
    arbre('jour24', null, { r: 4 });
    train('h24', 'heures', 'jour24', [[30, 36, 2], [null, 40], [null, 60]], { couches: [20, -2, -24, -200, -222], bruit: 340, via: [[-60, 140], [-140, 220], [-240, 250]], essais: 40000, trouves: 8 });
    train('annee', 'jour24', 'an', [[10, 29, 1.8], [12, 34, 1.8], [12, 37, 1.8], [12, 173, 1.8]], { bruit: 420, essais: 80000, trouves: 4 });
    train('lune-zodiaque', 'jour24', 'lunesid', [[9, 64, 2.5], [19, 60, 2.5], [null, 80], [null, 72], [null, 90], [null, 80], [null, 64], [null, 90], [null, 80], [null, 73]],
      { via: [[-80, 130], [120, 80], [330, -60], [520, -200], [650, -400], [700, -640], [890, -760], [990, -560], [960, -380], [860, -240]], bruit: 260, essais: 90000, trouves: 4 });
    /* la ligne des nœuds (le « dragon » des éclipses, un tour à reculons en 18,6 ans) et l'apogée de la lune (8,85 ans) : trains rentrants sur l'axe du zodiaque */
    arbre('noeuds', [860, -240], { r: 10, canon: 'an-z', avant: 71, cale: (125.071 - 105) / 360 }); arbre('apogee', [860, -240], { r: 12, canon: 'an-z', avant: 68, cale: (263.297 - 105) / 360 });
    train('dragon', 'an-z', 'noeuds', [[12, 40, 2.6], [null, 53], [14, 59, 2.6]], { bruit: 320, essais: 30000 });
    train('apside', 'an-z', 'apogee', [[11, 29, 3], [14, 47, 3 * 40 / 61]], { bruit: 320, essais: 30000 });
    train('lunaison', 'jour24', 'lune', [[11, 27, 2], [14, 31, 2], [15, 60, 2], [null, 80], [null, 72], [null, 64], [null, 163]], { bruit: 280, essais: 40000, trouves: 10, bas: true });

    /* renvoi conique : la roue des 24 heures fait tourner l'arbre vertical */
    arbre('renvoi', [VERT[0], 360], { r: 5 });
    piece({ id: 'conique-z', arbre: 'renvoi', type: 'conique', dents: 20, module: 2, z: -100, ep: 10, matiere: 'acier', rayons: 0, etage: 5, lie: ['conique-y'] }, { fixe: true, libre: true });
    train('montee', 'jour24', 'renvoi', [[40, 40, 2.5], [null, 40], [null, 40], [null, 40], [null, 40]], { via: [[-80, 180], [-160, 240], [-230, 300], [-240, 380], [VERT[0], 360]], bruit: 240, essais: 40000, trouves: 8, coucheFin: [20, -2, -24, -46, -68] });
    /* le zodiaque se prend sur un mobile de l'année déjà posé (72 dents, qui tourne à 60/72 an) */
    train('zodiaque', 'ensoleillement-2', 'an-z', [[72, 72, 2.5], [null, 90], [null, 100], [null, 90], [null, 96], [null, 90], [null, 100], [null, 90], [null, 80], [null, 60]],
      { via: [[-700, 200], [-440, 240], [-200, 240], [60, 260], [310, 250], [560, 280], [830, 230], [1070, 90], [1090, -130], [860, -240]], bruit: 280, essais: 90000, trouves: 4 });
    /* différentiel : A = minutes moyennes, B = équation ; la cage fait la demi-somme, doublée vers l'aiguille du temps vrai */
    const DIFF = [-235, -215]; arbre('diff-a', DIFF, { r: 5 });
    arbre('diff-c', DIFF, { r: 11, canon: 'diff-a' });
    train('temps-vrai', 'diff-c', 'vrai', [[64, 40, 2.8], [null, 40], [null, 36], [null, 32]], { essais: 40000, bruit: 300, trouves: 8 });
    piece(libre('cage', 'diff-c', 'cage', 34, 'laiton', { genre: 'differentiel', r: 30 }, { R: 30 }));
    arbre('diff-b', DIFF, { r: 8, canon: 'diff-a' });
    train('entree-a', 'centre', 'diff-a', [[40, 40, 3], [null, 40], [null, 40], [null, 40]], { bruit: 260, essais: 40000, trouves: 8 });
    train('entree-b', 'equation', 'diff-b', [[48, 48, 3], [null, 40], [null, 36], [null, 48], [null, 40], [null, 48]], { essais: 60000, bruit: 300, trouves: 8 });
    pieces.push({ id: 'satellite', arbre: 'diff-c', type: 'conique', dents: 12, module: 2, z: pieces.find((q) => q.id === 'cage').z, ep: 8, matiere: 'acier', rayons: 0, forme: { genre: 'satellite', r: 14 }, etage: 3, lie: [] });
    liaisons.push({ type: 'differentiel', a: 'diff-a', b: 'diff-b', sortie: 'diff-c', satellite: 'satellite' });

    /* ---------- rouage de marche : échappement <- moyenne <- centre <- grand tambour ---------- */
    piece(libre('barillet', 'tambour', 'tambour', 40, 'laiton-vieux', { r: 30 }, { R: 36, remonte: 6 }), { couches: [-24, -46, -68, -90, -112, -134, -156, -178] });
    piece({ id: 'rochet', arbre: 'tambour', type: 'rochet', dents: 40, module: 3, z: 20, ep: 6, matiere: 'acier', remonte: 6, etage: 0, lie: [] });

    /* ---------- 24 h, puis le calendrier par sauts ---------- */

    /* ---------- différentiel du temps vrai ---------- */
    /* (les deux entrées arrivent plus loin, une fois le pignon de l'équation posé) */

    /* ---------- l'année, l'équation du temps ---------- */
    /* ---------- la lune ---------- */
    piece(libre('disque-lune', 'lune', 'disque', 3, 'email-nuit', { genre: 'lune', r: 160 }, { z: 34, etage: -1 }), { fixe: true, libre: true });
    train('age-lune', 'lune', 'age', [[60, 48, 2.4], [null, 72], [null, 64], [null, 30]], { essais: 40000, trouves: 10 });
    /* zodiaque : soleil et lune */
    /* ---------- sonnerie : second poids, chevilles, volant ; limaçons et marteaux ---------- */
    train('sonnerie', 'tambour-s', 'chevilles', [[180, 12, 2.6]], { vers: [850, -800], via: [[850, -800]], bruit: 420 });
    train('rouet', 'chevilles', 'detente', [[80, 10, 2.5]], { via: [[700, -880]], bruit: 420 });
    train('volant', 'detente', 'eventail', [[70, 10, 2]], { via: [[680, -1010]], bruit: 420 });
    /* roue de compte : un tour pour les 78 coups d'un demi-jour */
    train('compte', 'chevilles', 'compte', [[10, 39, 2.5], [null, 50], [16, 64, 2.5]], { via: [[1100, -850], [1230, -900], [1230, -1010]], bruit: 320, essais: 40000 });
    piece(libre('volant', 'eventail', 'disque', 6, 'laiton', { genre: 'volant', r: 55 }, { R: 55 }));
    piece(libre('roue-chevilles', 'chevilles', 'disque', 8, 'acier', { genre: 'chevilles', n: 8, r: 70 }, { R: 70 }));
    piece(libre('barillet-s', 'tambour-s', 'tambour', 40, 'laiton-vieux', { r: 30 }, { R: 36, remonte: 9 }), { couches: [-24, -46, -68, -90, -112, -134, -156, -178] });
    piece({ id: 'rochet-s', arbre: 'tambour-s', type: 'rochet', dents: 40, module: 3, z: 20, ep: 6, matiere: 'acier', remonte: 9, etage: 0, lie: [] });
    /* le remontage : une roue solidaire du barillet et son pignon de manivelle, de chaque côté */
    for (const [b, t, sx] of [['barillet', 'tambour', -1], ['barillet-s', 'tambour-s', 1]]) { const c = A.get(t).p;
      train('remontoir-' + b, t, 'remontoir-' + b + '-axe', [[64, 40, 3], [null, 36], [12, 56, 3]], { via: [[c[0] + sx * 150, c[1] - 220], [c[0] + sx * 90, c[1] - 390], [c[0] - sx * 140, c[1] - 420]], bruit: 320, essais: 40000 }); }
    for (const [t, r, sx] of [['rochet', 'tambour', 1], ['rochet-s', 'tambour-s', -1]]) { const c = A.get(r).p; let fait = false;
      for (let k = 0; k < 24 && !fait; k++) { const a = k * TAU / 24; const id = 'cliquet-' + t; const ar = A.get(id) || arbre(id, null, { r: 4 }); ar.p = [c[0] + 74 * Math.cos(a), c[1] + 74 * Math.sin(a)];
        const p = libre(id, id, 'levier', 6, 'acier-bleui', { genre: 'cliquet', longueur: 18, r: 6 }, { z: pieces.find((x) => x.id === t).z, phase: a + Math.PI / 2 });
        if (essayer([p], {})) fait = true; }
      if (!fait) throw new Error('cliquet ' + t);
      liaisons.push({ type: 'cliquet', roue: t, cliquet: 'cliquet-' + t }); }
    /* limaçons : le profil est fonction de l'heure présentée au palpeur (arbre tournant à droite : i/n - dir tour) */
    const escalier = (n, dir, crans, r0, pas) => { const r = []; for (let i = 0; i < n; i++) { const u = (((i / n - dir) % 1) + 1) % 1; const k = Math.floor(u * crans + 1e-6) % crans; r.push(r0 - pas * (crans === 12 && !k ? 12 : k)); } return r; }; // à midi, douze coups : la marche la plus profonde
    posCame('limacon-heures', 'heures', 'rateau-heures', 'bras-heures', (dir) => escalier(96, dir, 12, 66, 3), 48, 90, null, 0, { genre: 'rateau', libre: true });
    posCame('limacon-quarts', 'centre', 'rateau-quarts', 'bras-quarts', (dir) => escalier(64, dir, 4, 44, 6), 35, 80, null, 0, { genre: 'rateau', libre: true });
    for (const [id, x, y, vx] of [['marteau-heures', -1100, 290, 1], ['marteau-quarts', 1100, 290, -1]]) { arbre('a-' + id, [x, y], { r: 5 });
      piece(libre(id, 'a-' + id, 'levier', 10, 'laiton', { genre: 'marteau', longueur: 106, r: 17, sens: vx }, { phase: Math.atan2(-vx * 70, 95) }), { libre: true }); }
    liaisons.push({ type: 'sonnerie', minute: 'centre', heures: 'heures', chevilles: 'chevilles', nChevilles: 8, marteauHeures: 'marteau-heures', marteauQuarts: 'marteau-quarts', volant: 'volant' },
      { type: 'poids', tambour: 'barillet', r: 30, brins: 6, x: -390, y0: -560, z: 34, course: 390, poulie: [-390, -430] },
      { type: 'poids', tambour: 'barillet-s', r: 30, brins: 14, x: 390, y0: -560, z: 34, course: 390, poulie: [390, -430] });

    /* ---------- le planétaire horizontal (axes verticaux) ---------- */
    const vert = (id, p, o) => { const a = arbre(id, p, Object.assign({ monde: 'h' }, o)); return a; };
    vert('vert', VERT, { r: 3 });
    piece({ id: 'conique-y', arbre: 'vert', type: 'conique', dents: 20, module: 2, z: 380, ep: 10, matiere: 'acier', rayons: 0, etage: 5, lie: ['conique-z'] }, { fixe: true });
    liaisons.push({ type: 'engrene', a: 'conique-z', b: 'conique-y' });
    /* chaque planète a sa bande de hauteurs : ses roues ne peuvent rencontrer que les tubes du centre, qu'elles évitent */
    const PLANETES = [ // nom, bande de hauteurs (la dernière porte la roue centrale), hauteur du bras, rayon du tube, longueur du bras, rayon de l'astre, longitude à l'époque, rouage
      ['mercure', [440, 446], 640, 5, 75, 7, 250.205, [[7, 34, 1.5], [9, 163, 1.5]]],
      ['venus', [452, 458], 630, 7, 115, 10, 181.179, [[7, 107, 1.5], [10, 147]]],
      ['terre', [464, 470, 476], 620, 9, 160, 11, 99.971, [[7, 49, 1.5], [9, 55], [13, 40], [null, 111]]],
      ['mars', [482, 488, 494], 610, 11, 205, 8, 355.191, [[12, 103, 1.3], [12, 121], [16, 40], [null, 127]]],
      ['jupiter', [500, 506, 512], 600, 13, 265, 24, 34.363, [[7, 96, 1.5], [7, 120], [7, 40], [null, 129]]],
      ['saturne', [518, 524, 530, 536], 590, 15, 325, 20, 49.927, [[7, 71, 1.5], [9, 74], [9, 95], [9, 110]]]];
    const sol = vert('soleil', AXE, { r: 3 }); sol.z0 = 436; sol.z1 = 697;
    for (const [nom, bande, bras, rc] of PLANETES) { const a = vert(nom, AXE, { r: rc, canon: 'soleil' }); a.z0 = bande[bande.length - 1] - 2; a.z1 = bras + 2; }
    vert('vert2', [150, -120], { r: 3 });
    train('report', 'vert', 'vert2', [[60, 60, 1.5], [null, 60], [null, 60], [null, 60]], { couches: [424], via: [[-140, -200], [0, -215], [140, -200], [150, -120]], bruit: 90, essais: 40000, trouves: 4 });
    A.get('vert').z1 = Math.max(A.get('vert').z1, 473); A.get('vert2').z1 = Math.max(A.get('vert2').z1, 533); // les arbres moteurs montent jusqu'à leur dernier pignon
    for (const [nom, bande, bras, rc, L, rb, l0, etapes] of PLANETES) { A.get(nom).cale = l0 / 360;
      train('t-' + nom, nom === 'mars' || nom === 'jupiter' || nom === 'saturne' ? 'vert2' : 'vert', nom, etapes, { couches: bande, coucheFin: [bande[bande.length - 1]], bruit: 320, essais: 60000, trouves: 3, r: 2.5 }); }
    arbre('precession', AXE, { r: 17, canon: 'soleil', monde: 'h' }); A.get('precession').z0 = 571; A.get('precession').z1 = 574;
    train('precession', 'terre', 'precession', [[14, 138, 2.7], [10, 121, 1.3], [10, 169, 1.3], [14, 179, 3.2]], { couches: [546, 553, 560], coucheFin: [572], bruit: 420, essais: 90000, trouves: 3, r: 2.5 });
    for (const [nom, haut, bras, rc, L, rb] of PLANETES) piece(libre('astre-' + nom, nom, 'aiguille', 4, 'laiton', { genre: 'planete', astre: nom, L, longueur: L, r: rb, h: 680 - bras }, { z: bras, etage: -2 }), { fixe: true });
    piece(libre('astre-soleil', 'soleil', 'disque', 6, 'or', { genre: 'soleil', r: 34, h: 0 }, { z: 695, etage: -2 }), { fixe: true });

    /* ---------- aiguilles et cadrans ---------- */
    aiguille('aig-vrai', 'vrai', 73, 'simple', 345, 'or', { astre: 'soleil' });
    aiguille('aig-heures', 'heures', 82, 'serpent', 255, 'bronze-vert');
    aiguille('aig-minutes', 'centre', 96, 'fleche', 385, 'or');
    aiguille('aig-secondes', 'echap', 68, 'secondes', 72, 'acier-bleui');
    aiguille('aig-semaine', 'semaine', 66, 'simple', 76, 'acier-bleui');
    aiguille('aig-quantieme', 'quantieme', 66, 'croissant', 118, 'acier-bleui');
    aiguille('aig-bissextile', 'programme', 66, 'simple', 70, 'acier-bleui');
    aiguille('aig-siecle', 'siecle', 62, 'courte', 46, 'or');
    aiguille('aig-equation', 'equation', 66, 'simple', 70, 'acier-bleui');
    aiguille('aig-age', 'age', 66, 'simple', 76, 'acier-bleui');
    aiguille('aig-zod-soleil', 'an-z', 77, 'fleche', 112, 'or', { astre: 'soleil' });
    aiguille('aig-zod-lune', 'lunesid', 73, 'lune', 95, 'argent');
    aiguille('aig-noeuds', 'noeuds', 69, 'simple', 118, 'acier-bleui', { astre: 'dragon' });
    aiguille('aig-apogee', 'apogee', 66, 'simple', 74, 'argent', { astre: 'apogee' });
    /* cadran du soleil sur 24 h (midi en haut) : deux index, lever et coucher, menés par les cames */
    aiguille('volet-lever', 'volet-l', 69, 'volet', 118, 'or', { cote: 'lever' });
    aiguille('volet-coucher', 'volet-c', 66, 'volet', 118, 'acier-bleui', { cote: 'coucher' });
    piece(libre('disque-mois', 'mois', 'disque', 3, 'email-blanc', { genre: 'mois', r: 130, rMedaillon: 88, medaillon: 33 }, { z: 46, etage: -1 }), { fixe: true, libre: true });
    /* `genre` : noms du dessin (heures, secondes, jours, zodiaque, lune, simple…) ; `role` : ce que le cadran indique */
    cadran('cadran', 'centre', 'heures', 415, { role: 'heures', fenetre: { p: [0, -222], l: 340, h: 160 } });
    cadran('cadran-lune', 'lune', 'lune', 160, { role: 'lune', z: 40, tourne: true, suit: 'disque-lune', image: 'img-lune', etage: -1 });
    cadran('cadran-secondes', 'echap', 'secondes', 82, { role: 'secondes', r0: 58 });
    cadran('cadran-semaine', 'semaine', 'jours', 98, { role: 'semaine', divisions: 7 });
    cadran('cadran-quantieme', 'quantieme', 'simple', 140, { role: 'quantieme', divisions: 31 });
    cadran('cadran-mois', 'mois', 'simple', 140, { role: 'mois', divisions: 12, fenetre: { p: [0, 86], l: 110, h: 80 }, guichet: { p: [0, 88], r: 36 } });
    cadran('cadran-siecle', 'programme', 'simple', 92, { role: 'siecle', divisions: 4 });
    cadran('cadran-equation', 'equation', 'minutes', 92, { role: 'equation' });
    cadran('cadran-age', 'age', 'simple', 98, { role: 'lune-age', divisions: 30 });
    cadran('cadran-soleil', 'volet-l', 'simple', 138, { role: 'soleil', divisions: 24 });
    cadran('cadran-zodiaque', 'an-z', 'zodiaque', 145, { role: 'zodiaque', r0: 80 });

    batir(bati, arbres, pieces);
    const sortie = arbres.map((a) => {
      if (a.z0 > a.z1) { a.z0 = -20; a.z1 = 0; }
      const o = a.monde === 'h' ? { id: a.id, p: [a.p[0], 0], z: a.p[1], axe: [0, 1, 0], z0: a.z0, z1: a.z1, r: a.r } : { id: a.id, p: a.p, z0: a.z0, z1: a.z1, r: a.r };
      if (a.canon) o.canon = a.canon; if (a.cale) o.cale = a.cale; if (a.mobile) o.mobile = true; return o; });
    for (const p of pieces) { delete p.lie; delete p.R; }
    return { nom: 'grande', battement: BAT, boite: { x0: -1420, x1: 1420, y0: -1240, y1: 760, z0: -290, z1: 100 }, arbres: sortie, pieces, liaisons, cadrans, bati };
  }

  /* ---------- le bâti, au format de CONTRAT.md : colonnes tournées, socle mouluré, arcs, ponts à rubis et vis, chaînes, poids, timbres ---------- */
  function batir(bati, arbres, pieces) {
    let no = 0; const B = (o) => { o.id = o.id || 'bati-' + o.type + '-' + (no++); o.etage = o.etage === undefined ? Math.round((20 - o.z) / 24) : o.etage; bati.push(o); return o; };
    /* rien de fixe dans les couches des roues : la façade du bâti est en z = +34 à +70, le fond derrière -236 */
    const colonnes = [[-1360, 300, 26], [-1140, 560, 30], [-560, -430, 22], [0, -1130, 24], [560, -430, 22], [1140, 560, 30], [1360, 300, 26]];
    for (const [x, y1, r] of colonnes) for (const [z, m] of [[70, 'laiton'], [-262, 'laiton-vieux']]) B({ type: 'colonne', p: [x, z], y0: -1188, y1, r: z < 0 ? r * 0.8 : r, z, ep: 2 * r, style: 'tournee', matiere: m });
    B({ type: 'socle', boite: [-1420, -1214, 1420, -1180], z0: -260, z1: 20, z: -120, ep: 280, matiere: 'laiton' });
    B({ type: 'socle', boite: [-1400, -1248, 1400, -1218], z0: -250, z1: 10, z: -120, ep: 260, matiere: 'laiton-vieux' });
    const courbe = (de, a, fleche) => { const c = []; for (let i = 0; i <= 12; i++) { const t = i / 12; c.push([de[0] + (a[0] - de[0]) * t, de[1] + (a[1] - de[1]) * t + 4 * fleche * t * (1 - t)]); } return c; };
    const arc = (de, a, fleche, z, l, matiere) => B({ type: 'arc', chemin: courbe(de, a, fleche), l, l2: l, z, ep: 14, matiere: matiere || 'laiton' });
    arc([-560, -520], [560, -520], 110, 34, 46); arc([-560, -520], [560, -520], 110, -236, 40, 'laiton-vieux');
    for (const s of [-1, 1]) { arc([s * 1360, 250], [s * 1140, 330], 110, 34, 26); arc([s * 1140, 500], [s * 760, 440], 90, 34, 26); arc([s * 760, 440], [s * 420, 400], 60, 34, 22);
      arc([s * 1360, -1050], [s * 1140, -880], -80, 34, 40); arc([s * 560, -600], [s * 420, -440], -40, 34, 30);
      for (const y of [300, -240, -860]) arc([s * 1360, y], [s * 560, y], 0, -238, 30, 'laiton-vieux'); }
    arc([-560, -430], [560, -430], 0, -238, 30, 'laiton-vieux');
    B({ type: 'socle', boite: [-300, 338, 300, 354], z0: -268, z1: -238, z: -253, ep: 30, matiere: 'laiton' }); // traverse arrière sous le planétaire
    for (const x of [-300, 300]) B({ type: 'colonne', p: [x, -252], y0: -430, y1: 346, r: 14, z: -252, ep: 28, style: 'tournee', matiere: 'laiton' });
    /* un pont à rubis au bout de chaque arbre de face, vers un montant : seulement s'il ne coupe la route d'aucune roue */
    const A2 = new Map(arbres.map((a) => [a.id, a])), disques = [];
    for (const p of pieces) { const a = A2.get(p.arbre), f = p.forme || {}; if (a.monde !== 'z') continue;
      const R = p.type === 'came' ? Math.max.apply(null, f.contour) : p.dents ? p.module * (p.dents / 2 + 1.1) : (p.type === 'disque' && !['volet', 'mois', 'lune'].includes(f.genre)) || p.type === 'tambour' || p.type === 'cage' ? f.r : 0;
      if (R) disques.push({ x: a.p[0], y: a.p[1], R, z0: p.z - p.ep / 2, z1: p.z + p.ep / 2, id: p.id }); }
    const loin = (d, u, v) => { const dx = v[0] - u[0], dy = v[1] - u[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((d.x - u[0]) * dx + (d.y - u[1]) * dy) / l)); return Math.hypot(d.x - u[0] - t * dx, d.y - u[1] - t * dy); };
    const ancres = []; for (const tx of [-1360, -1140, -560, 560, 1140, 1360]) for (let ty = -1150; ty <= (Math.abs(tx) === 560 ? -430 : 300); ty += 70) ancres.push([tx, ty]);
    for (const ty of [300, -240, -860, -430, 400]) for (let tx = -1340; tx <= 1340; tx += 60) if (ty === -430 || ty === 400 ? Math.abs(tx) <= 560 : Math.abs(tx) > 560) ancres.push([tx, ty]);
    for (const a of arbres) { if (a.monde !== 'z' || a.canon || !a.p || a.z0 > a.z1) continue; const u = [a.p[0], a.p[1]], r = Math.max(8, a.r + 4);
      const z = a.z0 - 4, gene = disques.filter((d) => d.z0 < z + 3 && d.z1 > z - 3);
      const tri = ancres.map((v) => [v, Math.hypot(v[0] - u[0], v[1] - u[1])]).filter((q) => q[1] < 560).sort((p, q) => p[1] - q[1]);
      const c = tri.find((q) => gene.every((d) => loin(d, u, q[0]) > d.R + r + 1));
      if (c) B({ type: 'pont', points: [{ p: u, r: r + 3, rubis: Math.max(4, a.r + 1.5), vis: 0 }, { p: c[0], r, vis: 5 }], liens: [[0, 1]], z, ep: 6, matiere: 'laiton' });
      else B({ type: 'rubis', p: u, r: Math.max(4, a.r + 1.5), z, ep: 4, matiere: 'rubis' }); }
    for (const x of [-955, 955]) { B({ type: 'timbre', p: [x, 470], r: 92, z: -28, ep: 160, matiere: 'bronze' }); }
    for (const [t, x, sx] of [['barillet', -390, -1050], ['barillet-s', 390, 1050]]) {
      B({ type: 'anneau', p: [x, -430], r: 34, r2: 22, z: 34, ep: 14, matiere: 'laiton' });
      arc([sx, -585], [x - 34 * Math.sign(x), -398], 0, 34, 4, 'acier');
      B({ id: 'chaine-' + t, type: 'chaine', p: [x, 34], y0: -430, y1: -700, maille: 22, z: 34, ep: 10, matiere: 'acier', suit: { poids: t } });
      B({ id: 'poids-' + t, type: 'poids', p: [x, 34], y: -700, r: 62, h: 230, z: 34, ep: 124, matiere: 'laiton', suit: { poids: t } }); }
    for (const s of [-1, 1]) B({ type: 'arc', chemin: [[s * 1100, 290], [s * 1100, -80], [s * 900, -420]], l: 7, l2: 7, z: -238, ep: 6, matiere: 'acier' });
  }
  /* ce que montre l'horloge, lu sur les seuls angles des pièces */
  function lire(m) {
    const t = (id) => { const u = (m.angle(id) / TAU) % 1; return u < 0 ? u + 1 : u; }, h = (id) => (1 - t(id)) % 1; // h : sens des aiguilles
    const minutes = h('aig-minutes') * 60, H = t('volet-lever') * 24, H2 = h('volet-coucher') * 24;
    return { heures: h('aig-heures') * 12, minutes, secondes: h('aig-secondes') * 60, jour: Math.round(h('aig-semaine') * 7) % 7, quantieme: Math.round(h('aig-quantieme') * 31) % 31 + 1,
      mois: Math.round(t('disque-mois') * 12) % 12 + 1, anneeDuSiecle: Math.floor(h('aig-siecle') * 100 + 1e-6) % 100, cycle4: Math.floor(h('aig-bissextile') * 4 + 1e-6) % 4,
      equation: ((h('aig-vrai') * 60 - minutes + 90) % 60) - 30, equationCadran: ((h('aig-equation') * 60 + 30) % 60) - 30, lever: 12 - H, coucher: 12 + H2,
      ageLune: h('aig-age') * 29.530589, soleilZodiaque: (t('aig-zod-soleil') * 360 + 105) % 360, luneZodiaque: (t('aig-zod-lune') * 360 + 105) % 360,
      noeuds: (t('aig-noeuds') * 360 + 105) % 360, apogee: (t('aig-apogee') * 360 + 105) % 360,
      planetes: ['mercure', 'venus', 'terre', 'mars', 'jupiter', 'saturne'].map((n) => t('astre-' + n) * 360), precession: m.tours('precession') };
  }
  RO.horloge = Object.assign(RO.horloge || {}, { simple, grande, lire });
})();
