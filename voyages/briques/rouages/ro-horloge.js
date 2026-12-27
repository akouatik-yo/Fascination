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
    "force": [[-1050,-615,-805.053244363,-567.028686666,-691.931821148,-411.891509917,-537.689010421,-345.309565374,-485.993348093,-135.586990298,-292.743405505,-39.096266963,-155.225606315,-135.599401141,-99.406196116,22.85625021,0,0],[-68,-90]],
    "secteur-eq": [[-443.182909061,305.937430358,-535,255],[-178]],
    "ensoleillement": [[-400,180,-462.011391706,-46.670658222,-722.393894214,171.963630918,-917.885139647,50.789487805,-860,-60],[-134]],
    "secteur-lever": [[-920.66776454,-214.011111111,-860,-240],[20]],
    "secteur-coucher": [[-920.66776454,-214.011111111,-860,-240],[-222]],
    "mensuel": [[535,255,626.533862844,136.165863688,639.902112288,42.111146067,620,-25],[20]],
    "seculaire": [[535,255,507.055710479,185.400311185,535,255],[-200,-178]],
    "gregorien": [[535,255,472.263033333,213.901666537],[-68]],
    "h24": [[0,0,-31.921495087,57.766929566,-86.709316125,110.438503169,-165.648425865,171.827565333],[-200]],
    "annee": [[-165.648425865,171.827565333,-200.527716265,175.757590932,-238.933206585,191.216514351,-236.768818106,147.169659497,-400,180],[-46,-68,-90,-222]],
    "lune-zodiaque": [[-165.648425865,171.827565333,-74.820419411,163.061965326,147.810526313,130.497229708,363.729439794,124.579223175,614.877425831,205.946840257,670.223625362,-52.186455149,860,-240],[-300,-324]],
    "dragon": [[860,-240,892.789376249,-299.115284024,938.980255102,-187.386985412,860,-240],[-46,-68]],
    "apside": [[860,-240,839.848825524,-296.514866781,860,-240],[-222,-200]],
    "lunaison": [[-165.648425865,171.827565333,-158.934780742,134.425333192,-171.246264529,91.142226014,-118.387687931,37.935357284,-243.784396683,-24.319485371,-256.842262624,-175.757565579,-220.977137324,-306.943284266,0,-255],[-90,-112,-68]],
    "montee": [[-165.648425865,171.827565333,-243.316062913,108.837580769,-316.123050697,177.387872743,-248.304363312,250.876821853,-249.582220169,350.868656929,-150,360],[-2]],
    "zodiaque": [[-722.393894214,171.963630918,-319.048642966,-99.161078941,-6.447560772,39.563696824,328.841155801,106.983846177,669.350685718,138.878360367,956.24086142,113.619162325,1051.895120952,-158.031831844,1047.098731847,-364.976255909,860,-240],[-348]],
    "temps-vrai": [[-235,-215,-167.741026243,-98.640254172,-81.597592913,-73.993370107,6.676446177,-89.350909712,0,0],[-134]],
    "entree-a": [[0,0,-117.73289116,23.215648581,-183.542089588,-77.129502783,-298.081146171,-112.917832126,-235,-215],[-222]],
    "entree-b": [[-535,255,-468.396916951,131.857686686,-443.773924281,1.15685183,-335.746684969,-48.754224763,-397.750055601,-158.44279313,-346.557303322,-273.57446607,-235,-215],[-46]],
    "age-lune": [[0,-255,149.862876684,-248.587653169,221.494357118,-318.365378919,267.194438412,-235.079710465,337.732192412,-171.444615897,422.657788173,-214.019763397,450,-305],[-134]],
    "or": [[535,255,706.691115621,139.366264365],[-300]],
    "solaire": [[535,255,777.023353996,98.895239917],[-2]],
    "indiction": [[535,255,578.354144941,134.565710379,630.988822113,17.888417134,683.081419077,-99.031903348,713.659525373,-223.325826833,764.16446077,-445.661724745],[-90,-112]],
    "saros": [[-400,180,-559.143915957,67.313647615,-733.602142519,-65.069611088],[-300,-324]],
    "meton": [[-400,180,-474.963520728,50.075134943,-522.810851938,-59.973185789],[-24,-2]],
    "maree": [[-1050,-615,-1080.581751264,-485.820593787,-1115.315217696,-261.240655213],[-90,-112]],
    "eclipses": [[860,-240,948.232391542,-164.693658416,1093.35149761,46.200734715],[20,-24]],
    "sonnerie": [[1050,-615,856.178134851,-772.268066022],[-2]],
    "rouet": [[856.178134851,-772.268066022,766.742348984,-840.513873265],[-112]],
    "volant": [[766.742348984,-840.513873265,722.072721366,-906.881217407],[-90]],
    "compte": [[856.178134851,-772.268066022,911.409455505,-798.745673898,980.228606501,-825.259575087,1058.443077276,-887.569257812],[-156,-134]],
    "remontoir-barillet": [[-1050,-615,-1083.564658588,-755.033616299,-1049.503174325,-886.699159589,-991.205179107,-1018.370507094],[-156,-178]],
    "remontoir-barillet-s": [[1050,-615,1124.686829204,-738.117332425,1099.109193167,-871.69047544,996.97410712,-973.201185211],[-222,-200]],
    "report": [[-150,-120,-86.427642385,-183.706792003,-0.843053026,-211.550607551,83.804760985,-180.976965583,150,-120],[424]],
    "t-mercure": [[-150,-120,-127.318125,-99.23717152,0,-120],[440,446]],
    "t-venus": [[-150,-120,-96.849375,-186.972091666,0,-120],[452,458]],
    "t-terre": [[-150,-120,-126.211064133,-154.613386577,-84.590830045,-178.524808836,-65.011807768,-193.664966916,0,-120],[470,464,476]],
    "t-mars": [[150,-120,79.159762513,-96.141599953,53.282761262,-13.655338635,42.471763159,-34.408225663,0,-120],[488,482,494]],
    "t-jupiter": [[150,-120,151.716684697,-197.23092317,63.313603958,-232.691574825,46.30227983,-221.706250459,0,-120],[500,506,512]],
    "t-saturne": [[150,-120,93.725517492,-135.98225949,90.945999713,-198.170174561,13.594651581,-208.208548046,0,-120],[530,524,518,536]],
    "precession": [[0,-120,45.805032663,80.022346209,-25.904919044,125.937543324,77.711419394,178.86179966,0,-120],[546,553,560,572]] }/*FIN*/;
  /* --- atelier : pose des arbres et des roues sans qu'aucune n'en traverse une autre --- */
  const COUCHES = [20, -2, -24, -46, -68, -90, -112, -134, -156, -178, -200, -222];
  const FOND = [-300, -324, -348]; // plan arrière : les très grandes roues lentes, derrière le bâti, à demi cachées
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
      if (!opt.fond && y + R > 416 && Math.abs(x) - R < 470) return false; // place du planétaire
      if (!opt.bas) { if (Math.abs(x) - R < 560 && y - R < -440) return false; }
      if (!opt.fond) for (const sx of [-955, 955]) if (Math.hypot(x - sx, y - 385) < R + 115) return false;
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
      const echecs = {}, fixe = !!F.p, couches = opt.couches || (opt.fond ? FOND.concat(COUCHES) : COUCHES); for (const k in motifs) delete motifs[k]; let meilleur = null, essais = 0, trouves = 0;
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
            const teint = () => { if (z < -250) for (const q of l) { if (q.dents > 20) { q.rayons = 6; q.ep = 10; q.matiere = (q.id.length + i) % 3 ? 'laiton-vieux' : 'acier'; } } };
            l.push(rouage(id0, i ? inters[i - 1].id : de, menante[i], modu[i], z));
            for (let k = i; k < j; k++) { const id = nom + '-r' + (k + 1); l.push(rouage(id, k < n - 1 ? inters[k].id : vers, etapes[k][1], modu[k], z)); }
            teint(); if (D.monde === 'h') for (const q of l) { q.ep = q.dents <= 20 ? 5 : 3.5; q.etage = Math.round((q.z - 430) / 16) + 1; }
            for (let k = 0; k < l.length; k++) { if (k) { l[k].lie.push(l[k - 1].id); l[k - 1].lie.push(l[k].id); } }
            return l; };
          let ok = null, l = null;
          const cs = figees ? [figees[zs.length]] : opt.coucheFin && j === n ? opt.coucheFin : couches;
          const prec = zs.length ? zs[zs.length - 1] : null, ord = figees || opt.fond || (opt.coucheFin && j === n) ? cs.map((_, q) => q) : prec === null ? ordre : ordre.slice().sort((u, v) => Math.abs(couches[u] - prec) - Math.abs(couches[v] - prec)); // tiges courtes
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
        const ordre = couches.map((_, i) => i); if (!opt.ordonne && !opt.fond) for (let i = ordre.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); const t = ordre[i]; ordre[i] = ordre[j]; ordre[j] = t; }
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
    train('force', 'tambour', 'centre', [[144, 12, 3.2], [24, 40, 6], [null, 16], [null, 56], [null, 16], [null, 40], [null, 16], [null, 18]],
      { via: [[-850, -760], [-690, -520], [-540, -330], [-380, -180], [-220, -90], [-100, -30], [0, 0]], bruit: 320, essais: 60000, trouves: 6 });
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
    train('ensoleillement', 'an', 'an-s', [[30, 64, 5], [null, 72], [null, 20], [null, 30]],
      { via: [[-640, 200], [-900, 180], [-930, 0], [-860, -60]], bruit: 320, essais: 60000, trouves: 6 });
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
    train('mensuel', 'programme', 'mois', [[40, 20, 5], [null, 18], [null, 10]], { via: [[700, 180], [690, 60], [620, -25]] });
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
    train('lune-zodiaque', 'jour24', 'lunesid', [[9, 64, 2.5], [19, 56, 6], [null, 16], [null, 72], [null, 16], [null, 73]],
      { fond: true, via: [[-120, 200], [200, 100], [420, -20], [620, -120], [760, -200], [860, -240]], bruit: 420, essais: 90000, trouves: 4 });
    /* la ligne des nœuds (le « dragon » des éclipses, un tour à reculons en 18,6 ans) et l'apogée de la lune (8,85 ans) : trains rentrants sur l'axe du zodiaque */
    arbre('noeuds', [860, -240], { r: 10, canon: 'an-z', avant: 71, cale: (125.071 - 105) / 360 }); arbre('apogee', [860, -240], { r: 12, canon: 'an-z', avant: 68, cale: (263.297 - 105) / 360 });
    train('dragon', 'an-z', 'noeuds', [[12, 40, 2.6], [null, 53], [14, 59, 2.6]], { bruit: 320, essais: 30000 });
    train('apside', 'an-z', 'apogee', [[11, 29, 3], [14, 47, 3 * 40 / 61]], { bruit: 320, essais: 30000 });
    train('lunaison', 'jour24', 'lune', [[11, 27, 2], [14, 31, 2], [15, 60, 2], [null, 80], [null, 72], [null, 64], [null, 163]], { bruit: 280, essais: 40000, trouves: 10, bas: true });

    /* renvoi conique : la roue des 24 heures fait tourner l'arbre vertical */
    arbre('renvoi', [VERT[0], 360], { r: 5 });
    piece({ id: 'conique-z', arbre: 'renvoi', type: 'conique', dents: 20, module: 2, z: -100, ep: 10, matiere: 'acier', rayons: 0, etage: 5, lie: ['conique-y'] }, { fixe: true, libre: true });
    train('montee', 'jour24', 'renvoi', [[20, 20, 5], [null, 20], [null, 20], [null, 20], [null, 20]], { via: [[-80, 180], [-160, 240], [-230, 300], [-240, 380], [VERT[0], 360]], bruit: 240, essais: 40000, trouves: 8, coucheFin: [20, -2, -24, -46, -68] });
    /* le zodiaque se prend sur un mobile de l'année déjà posé (72 dents, qui tourne à 60/72 an) */
    train('zodiaque', 'ensoleillement-2', 'an-z', [[48, 60, 9], [null, 16], [null, 60], [null, 16], [null, 48], [null, 16], [null, 30], [null, 20]],
      { fond: true, via: [[-600, 60], [-300, 80], [100, 100], [460, 40], [760, -100], [860, -240]], bruit: 500, essais: 90000, trouves: 4 });
    /* différentiel : A = minutes moyennes, B = équation ; la cage fait la demi-somme, doublée vers l'aiguille du temps vrai */
    const DIFF = [-235, -215]; arbre('diff-a', DIFF, { r: 5 });
    arbre('diff-c', DIFF, { r: 11, canon: 'diff-a' });
    train('temps-vrai', 'diff-c', 'vrai', [[32, 16, 5.6], [null, 16], [null, 16], [null, 16]], { essais: 40000, bruit: 300, trouves: 8 });
    piece(libre('cage', 'diff-c', 'cage', 34, 'laiton', { genre: 'differentiel', r: 30 }, { R: 30 }));
    arbre('diff-b', DIFF, { r: 8, canon: 'diff-a' });
    train('entree-a', 'centre', 'diff-a', [[20, 20, 6], [null, 20], [null, 20], [null, 20]], { bruit: 260, essais: 40000, trouves: 8 });
    train('entree-b', 'equation', 'diff-b', [[20, 20, 7], [null, 18], [null, 16], [null, 20], [null, 16], [null, 20]], { essais: 60000, bruit: 300, trouves: 8 });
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
    train('age-lune', 'lune', 'age', [[40, 20, 5], [null, 20], [null, 18], [null, 20], [null, 18], [null, 20]], { essais: 40000, trouves: 10 });
    /* zodiaque : soleil et lune */
    /* ---------- le comput, au fond : de grandes roues lentes qui comptent vraiment ---------- */
    train('or', 'programme', 'nombre-or', [[12, 57, 6]], { fond: true, via: [[820, 60]], bruit: 600, essais: 30000 });             // 19 ans
    train('solaire', 'programme', 'cycle-solaire', [[12, 84, 6]], { fond: true, via: [[900, 20]], bruit: 600, essais: 30000 });   // 28 ans
    train('indiction', 'programme', 'cycle-indiction', [[16, 16, 8], [null, 16], [null, 16], [null, 16], [12, 45, 8]], { via: [[620, 120], [660, -30], [720, -170], [760, -320], [720, -500]], bruit: 200, essais: 60000, trouves: 6 });        // 15 ans
    train('saros', 'an', 'noeuds-fond', [[12, 53, 6], [14, 59, 6]], { fond: true, via: [[-640, 60], [-920, -220]], bruit: 600, essais: 30000 });  // les nœuds, 18,6 ans
    train('meton', 'an', 'metonique', [[10, 50, 5], [10, 38, 5]], { via: [[-620, -200], [-720, -430]], bruit: 500, essais: 60000, ordonne: true });    // 19 ans
    train('maree', 'tambour', 'maree', [[33, 26, 4.5], [34, 67, 4.5]], { via: [[-1180, -250], [-1180, 20]], bruit: 600, essais: 30000, ordonne: true });    // jour lunaire, 24 h 50
    train('eclipses', 'an-z', 'saros', [[14, 44, 4], [19, 109, 4]], { via: [[1150, -60], [1140, 180]], bruit: 600, essais: 30000, ordonne: true });              // 18,03 ans
    /* ---------- sonnerie : second poids, chevilles, volant ; limaçons et marteaux ---------- */
    train('sonnerie', 'tambour-s', 'chevilles', [[120, 8, 3.9]], { vers: [850, -800], via: [[850, -800]], bruit: 420, couches: [-2, -24, -46, 20, -68, -90, -112, -134], ordonne: true });
    train('rouet', 'chevilles', 'detente', [[80, 10, 2.5]], { via: [[700, -880]], bruit: 420 });
    train('volant', 'detente', 'eventail', [[70, 10, 2]], { via: [[680, -1010]], bruit: 420 });
    /* roue de compte : un tour pour les 78 coups d'un demi-jour */
    train('compte', 'chevilles', 'compte', [[10, 39, 2.5], [null, 20], [16, 64, 2.5]], { via: [[1100, -850], [1230, -900], [1230, -1010]], bruit: 320, essais: 40000 });
    piece(libre('volant', 'eventail', 'disque', 6, 'laiton', { genre: 'volant', r: 55 }, { R: 55 }));
    piece(libre('roue-chevilles', 'chevilles', 'disque', 8, 'acier', { genre: 'chevilles', n: 8, r: 70 }, { R: 70 }));
    piece(libre('barillet-s', 'tambour-s', 'tambour', 40, 'laiton-vieux', { r: 30 }, { R: 36, remonte: 9 }), { couches: [-24, -46, -68, -90, -112, -134, -156, -178] });
    piece({ id: 'rochet-s', arbre: 'tambour-s', type: 'rochet', dents: 40, module: 3, z: 20, ep: 6, matiere: 'acier', remonte: 9, etage: 0, lie: [] });
    /* le remontage : une roue solidaire du barillet et son pignon de manivelle, de chaque côté */
    for (const [b, t, sx] of [['barillet', 'tambour', -1], ['barillet-s', 'tambour-s', 1]]) { const c = A.get(t).p;
      train('remontoir-' + b, t, 'remontoir-' + b + '-axe', [[18, 18, 8], [null, 16], [12, 24, 8]], { via: [[c[0] + sx * 150, c[1] - 220], [c[0] + sx * 90, c[1] - 390], [c[0] - sx * 140, c[1] - 420]], bruit: 320, essais: 40000 }); }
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
      ['mercure', [440, 446], 640, 5, 110, 10, 250.205, [[7, 34, 1.5], [9, 163, 1.5]]],
      ['venus', [452, 458], 630, 7, 170, 16, 181.179, [[7, 107, 1.5], [10, 147]]],
      ['terre', [464, 470, 476], 620, 9, 235, 17, 99.971, [[7, 49, 1.5], [9, 55], [13, 20], [null, 111]]],
      ['mars', [482, 488, 494], 610, 11, 300, 13, 355.191, [[12, 103, 1.3], [12, 121], [16, 20], [null, 127]]],
      ['jupiter', [500, 506, 512], 600, 13, 390, 42, 34.363, [[7, 96, 1.5], [7, 120], [7, 20], [null, 129]]],
      ['saturne', [518, 524, 530, 536], 590, 15, 480, 34, 49.927, [[7, 71, 1.5], [9, 74], [9, 95], [9, 110]]]];
    const sol = vert('soleil', AXE, { r: 3 }); sol.z0 = 436; sol.z1 = 697;
    for (const [nom, bande, bras, rc] of PLANETES) { const a = vert(nom, AXE, { r: rc, canon: 'soleil' }); a.z0 = bande[bande.length - 1] - 2; a.z1 = bras + 2; }
    vert('vert2', [150, -120], { r: 3 });
    train('report', 'vert', 'vert2', [[20, 20, 4.5], [null, 20], [null, 20], [null, 20]], { couches: [424], via: [[-140, -200], [0, -215], [140, -200], [150, -120]], bruit: 90, essais: 40000, trouves: 4 });
    A.get('vert').z1 = Math.max(A.get('vert').z1, 473); A.get('vert2').z1 = Math.max(A.get('vert2').z1, 533); // les arbres moteurs montent jusqu'à leur dernier pignon
    for (const [nom, bande, bras, rc, L, rb, l0, etapes] of PLANETES) { A.get(nom).cale = l0 / 360;
      train('t-' + nom, nom === 'mars' || nom === 'jupiter' || nom === 'saturne' ? 'vert2' : 'vert', nom, etapes, { couches: bande, coucheFin: [bande[bande.length - 1]], bruit: 320, essais: 60000, trouves: 3, r: 2.5 }); }
    arbre('precession', AXE, { r: 17, canon: 'soleil', monde: 'h' }); A.get('precession').z0 = 571; A.get('precession').z1 = 574;
    train('precession', 'terre', 'precession', [[14, 138, 2.7], [10, 121, 1.3], [10, 169, 1.3], [14, 179, 3.2]], { couches: [546, 553, 560], coucheFin: [572], bruit: 420, essais: 90000, trouves: 3, r: 2.5 });
    for (const [nom, haut, bras, rc, L, rb] of PLANETES) piece(libre('astre-' + nom, nom, 'aiguille', 4, 'laiton', { genre: 'planete', astre: nom, L, longueur: L, r: rb, h: 690 - bras }, { z: bras, etage: -2 }), { fixe: true });
    piece(libre('astre-soleil', 'soleil', 'disque', 6, 'or', { genre: 'soleil', r: 66, h: 0 }, { z: 695, etage: -2 }), { fixe: true });

    for (const [nom, , , , L] of PLANETES.slice(3)) pieces.push({ id: 'orbite-' + nom, arbre: 'soleil', type: 'disque', z: 652, ep: 2.5, alesage: L - 13, matiere: 'or', forme: { genre: 'orbite', r: L - 9 }, etage: -2, lie: [] });
    /* ---------- aiguilles et cadrans ---------- */
    aiguille('aig-vrai', 'vrai', 73, 'simple', 205, 'or', { astre: 'soleil' });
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
    const colonnes = [[-1265, 300, 26], [-1140, 560, 30], [-560, -430, 22], [560, -430, 22], [1140, 560, 30], [1265, 300, 26]];
    for (const [x, y1, r] of colonnes) for (const [z, m] of [[70, 'laiton']]) B({ type: 'colonne', p: [x, z], y0: -1188, y1, r: z < 0 ? r * 0.8 : r, z, ep: 2 * r, style: 'tournee', matiere: m });
    B({ type: 'socle', boite: [-1420, -1214, 1420, -1180], z0: -260, z1: 20, z: -120, ep: 280, matiere: 'laiton' });
    B({ type: 'socle', boite: [-1400, -1248, 1400, -1218], z0: -250, z1: 10, z: -120, ep: 260, matiere: 'laiton-vieux' });
    const courbe = (de, a, fleche) => { const c = []; for (let i = 0; i <= 12; i++) { const t = i / 12; c.push([de[0] + (a[0] - de[0]) * t, de[1] + (a[1] - de[1]) * t + 4 * fleche * t * (1 - t)]); } return c; };
    const arc = (de, a, fleche, z, l, matiere, rivets) => B({ type: 'arc', chemin: courbe(de, a, fleche), l, l2: l, z, ep: 14, matiere: matiere || 'laiton', rivets: rivets || 0 });
    arc([-560, -520], [560, -520], 110, 34, 46, null, 3); arc([-560, -520], [560, -520], 110, -236, 40, 'laiton-vieux');
    for (const s of [-1, 1]) { arc([s * 1265, 250], [s * 1140, 330], 110, 34, 26, null, 0); arc([s * 1140, 500], [s * 760, 440], 90, 34, 26, null, 0); arc([s * 760, 440], [s * 285, 300], 130, 34, 24, null, 4); // jusque derrière le grand cadran
      arc([s * 1265, -1050], [s * 1140, -880], -80, 34, 40, null, 0); arc([s * 560, -600], [s * 420, -440], -40, 34, 30, null, 0);
      for (const y of [300, -240, -860]) arc([s * 1265, y], [s * 560, y], 0, -238, 30, 'laiton-vieux');
    }
    arc([-560, -430], [560, -430], 0, -238, 30, 'laiton-vieux');
    B({ type: 'socle', boite: [-300, 338, 300, 354], z0: -268, z1: -238, z: -253, ep: 30, matiere: 'laiton' }); // traverse arrière sous le planétaire
    /* consoles d'émail bleu étoilé dans les écoinçons de l'arche et aux pieds, cernées de laiton */
    const etoile = (x, y, r, z) => { const c = []; for (let i = 0; i < 16; i++) { const a = i * TAU / 16, q = i % 2 ? r * 0.28 : i % 4 ? r * 0.55 : r; c.push([x - q * Math.sin(a), y + q * Math.cos(a)]); } B({ type: 'platine', contour: c, z, ep: 3, matiere: 'or' }); };
    const console_ = (A0, B0, C0, z) => { const g = [(A0[0] + B0[0] + C0[0]) / 3, (A0[1] + B0[1] + C0[1]) / 3], ech = (q, k) => [g[0] + (q[0] - g[0]) * k, g[1] + (q[1] - g[1]) * k];
      const hyp = []; for (let i = 0; i <= 8; i++) { const t = i / 8, m = ech([(B0[0] + C0[0]) / 2, (B0[1] + C0[1]) / 2], 0.25); hyp.push([(1 - t) * (1 - t) * B0[0] + 2 * t * (1 - t) * m[0] + t * t * C0[0], (1 - t) * (1 - t) * B0[1] + 2 * t * (1 - t) * m[1] + t * t * C0[1]]); }
      const c = [A0].concat(hyp);
      B({ type: 'platine', contour: c.map((q) => ech(q, 1.16)), z: z - 5, ep: 5, matiere: 'laiton' }); B({ type: 'platine', contour: c, z, ep: 4, matiere: 'email-nuit' });
      etoile(g[0] + (A0[0] - g[0]) * 0.3, g[1] + (A0[1] - g[1]) * 0.3, 26, z + 4);
      for (const q of c.filter((_, i) => i === 9)) B({ type: 'vis', p: ech(q, 1.03), r: 9, z: z + 3, ep: 6, matiere: 'acier-bleui' }); };
    for (const s of [-1, 1]) { console_([s * 548, -486], [s * 548, -690], [s * 352, -486], 47); console_([s * 1112, -1180], [s * 1112, -890], [s * 850, -1180], 47); console_([s * 590, -1180], [s * 590, -960], [s * 760, -1180], 47);
      /* platines de pied, à grands jours */
      const c = [[s * 590, -1182], [s * 590, -1120], [s * 740, -1085], [s * 850, -1100], [s * 970, -1085], [s * 1112, -1120], [s * 1112, -1182]];
      B({ type: 'platine', contour: c, trous: [{ p: [s * 690, -1140], r: 28 }, { p: [s * 770, -1128], r: 34 }, { p: [s * 855, -1142], r: 26 }, { p: [s * 935, -1128], r: 34 }, { p: [s * 1025, -1140], r: 30 }], z: 38, ep: 8, matiere: 'laiton' }); }
    /* ponts d'acier à deux ou trois rubis, devant les mobiles : l'arbre vient jusqu'au pont si rien ne tourne devant lui */
    const A2 = new Map(arbres.map((a) => [a.id, a])), disques = [];
    for (const p of pieces) { const a = A2.get(p.arbre), f = p.forme || {}; if (a.monde !== 'z') continue;
      const R = p.type === 'came' ? Math.max.apply(null, f.contour) : p.dents ? p.module * (p.dents / 2 + 1.1) : (p.type === 'disque' && !['volet', 'mois', 'lune'].includes(f.genre)) || p.type === 'tambour' || p.type === 'cage' ? f.r : 0;
      if (R) disques.push({ x: a.p[0], y: a.p[1], R, z0: p.z - p.ep / 2, z1: p.z + p.ep / 2, ar: a.id }); }
    const cadr = [[0, 0, 425], [-620, -25, 148], [620, -25, 148], [-535, 255, 100], [535, 255, 100], [-455, -305, 106], [450, -305, 106], [-860, -240, 146], [860, -240, 152], [0, -530, 90]];
    const libre_ = (x, y, m) => !cadr.some((c) => Math.hypot(x - c[0], y - c[1]) < c[2] + m);
    /* un pont passe entre deux couches de roues : 11 mm devant la roue la plus avancée de son arbre, il n'en rencontre aucune */
    const poids_ = (a) => Math.max(0, ...disques.filter((d) => d.ar === a.id).map((d) => d.R));
    const haut = (a) => Math.max(-999, ...disques.filter((d) => d.ar === a.id).map((d) => (d.z0 + d.z1) / 2)) + 11;
    const passe = (u, v, z, r) => !disques.some((d) => d.z0 < z + 3 && d.z1 > z - 3 && Math.hypot(u[0] - v[0], u[1] - v[1]) >= 0 && loin(d, u, v) < d.R + r + 0.5);
    const loin = (d, u, v) => { const dx = v[0] - u[0], dy = v[1] - u[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((d.x - u[0]) * dx + (d.y - u[1]) * dy) / l)); return Math.hypot(d.x - u[0] - t * dx, d.y - u[1] - t * dy); };
    const bons = arbres.filter((a) => a.monde === 'z' && !a.canon && a.p && a.z0 <= a.z1 && !a.mobile && haut(a) > -900 && libre_(a.p[0], a.p[1], -16)).sort((u, v) => poids_(v) + 2 * haut(v) - poids_(u) - 2 * haut(u));
    const montants = []; for (const tx of [-1265, -1140, 1140, 1265, -560, 560]) for (let ty = -1100; ty <= (Math.abs(tx) === 560 ? -440 : 300); ty += 60) montants.push([tx, ty]);
    const pris = new Set(); let nPonts = 0;
    for (const a of bons) { if (pris.has(a.id) || nPonts >= 25) continue; const u = a.p, z = haut(a);
      const d = (q) => Math.hypot(q[0] - u[0], q[1] - u[1]);
      const clair = (q) => { for (let t = 0; t <= 1; t += 0.125) if (!libre_(u[0] + (q[0] - u[0]) * t, u[1] + (q[1] - u[1]) * t, 0)) return false; return true; };
      const rb = Math.max(15, a.r + 11), frere = bons.filter((o) => o !== a && !pris.has(o.id) && Math.abs(haut(o) - z) < 1 && d(o.p) > 60 && d(o.p) < 380 && clair(o.p) && passe(u, o.p, z, 14)).sort((p, q) => d(p.p) - d(q.p)).slice(0, 2);
      const fixe = montants.filter((q) => d(q) < 560 && Math.hypot((u[0] + q[0]) / 2, (u[1] + q[1]) / 2) > 430 && passe(u, q, z, 14)).sort((p, q) => d(p) - d(q))[0];
      if (!frere.length && !fixe) continue;
      const liste = [a].concat(frere.slice(0, fixe ? 1 : 2));
      const points = liste.map((o) => ({ p: o.p, r: Math.max(24, o.r + 18), rubis: Math.max(9, o.r + 5), vis: 0 }));
      if (fixe) points.push({ p: fixe, r: 20, vis: 9 }); else points.push({ p: [(u[0] + liste[1].p[0]) / 2, (u[1] + liste[1].p[1]) / 2], r: 18, vis: 8 });
      const liens = []; for (let i = 1; i < liste.length; i++) liens.push([0, i]); if (fixe) liens.push([0, points.length - 1]);
      if (liste.length < 2) { const q = points[points.length - 1].p; points.push({ p: [(u[0] + q[0]) / 2, (u[1] + q[1]) / 2], r: 17, rubis: 8, vis: 0 }); } // jamais moins de deux rubis
      for (const o of liste) { pris.add(o.id); o.z1 = Math.max(o.z1, z + 3); }
      B({ type: 'pont', points, liens, z, ep: 6, matiere: 'acier', fini: 7 }); nPonts++; }
    for (const x of [-955, 955]) { B({ type: 'timbre', p: [x, 470], r: 92, z: -28, ep: 160, matiere: 'bronze' }); }
    for (const [t, x, sx] of [['barillet', -390, -1050], ['barillet-s', 390, 1050]]) {
      B({ type: 'anneau', p: [x, -430], r: 34, r2: 22, z: 34, ep: 14, matiere: 'laiton' });
      arc([sx, -585], [x - 34 * Math.sign(x), -398], 0, 34, 4, 'acier');
      B({ id: 'chaine-' + t, type: 'chaine', p: [x, 34], y0: -430, y1: -700, maille: 22, z: 34, ep: 10, matiere: 'acier', suit: { poids: t } });
      B({ id: 'poids-' + t, type: 'poids', p: [x, 34], y: -700, r: 62, h: 230, z: 34, ep: 124, matiere: 'laiton', suit: { poids: t } }); }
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
