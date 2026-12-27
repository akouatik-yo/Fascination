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
    "marche": [[0,0,67.363455829,-127.272011136,83.112950727,-326.650930309,48.598887394,-466.453574891,0,-530],[-68,-90]],
    "force": [[-842,-640,-670.155057031,-438.009021053,-530.928782567,-323.921140457,-411.935282645,-223.042267662,-407.125776,-67.116424243,-252.551786842,-88.16118311,-176.169772234,47.860094065,-74.089950346,-70.104773431,0,0],[52,-24]],
    "secteur-eq": [[-443.182909061,305.937430358,-535,255],[-112]],
    "entree-b": [[-535,255,-522.031403421,135.702826929,-419.570065143,85.726090758,-478.712668658,2.622826987,-495.431201187,-104.075301722,-425.219651609,-186.138315961,-436.086449106,-293.590224795,-334.338444093,-257.377747995,-235,-215],[-90]],
    "ensoleillement": [[-400,180,-438.052938777,-51.898628393,-698.929238158,166.146221171,-901.811180922,57.799936969,-860,-60],[-178]],
    "secteur-lever": [[-920.66776454,-214.011111111,-860,-240],[20]],
    "secteur-coucher": [[-920.66776454,-214.011111111,-860,-240],[-178]],
    "mensuel": [[535,255,626.740915751,136.325637237,639.600103776,42.199969732,620,-25],[-200]],
    "seculaire": [[535,255,556.624767984,183.185172773,535,255],[-46,-68]],
    "gregorien": [[535,255,472.410359086,213.677647087],[-134]],
    "h24": [[0,0,-22.107462222,62.187298656,-87.739968494,100.506668697,-180.952267073,136.720856438],[-200]],
    "annee": [[-180.952267073,136.720856438,-215.619361695,131.225171728,-252.538110907,112.491086303,-272.354473054,73.094109373,-400,180],[-178,-156,-134,-200]],
    "lune-zodiaque": [[-180.952267073,136.720856438,-92.715126926,159.975309745,131.76602327,144.703990001,334.0905934,69.068229134,408.765103214,-184.150485782,649.488924708,-75.762101878,860,-240],[-300,-324]],
    "dragon": [[860,-240,858.751270778,-307.588465549,954.713200418,-234.048557611,860,-240],[-46,-68]],
    "apside": [[860,-240,910.915339818,-208.25684056,860,-240],[-178,-200]],
    "lunaison": [[-180.952267073,136.720856438,-174.187739616,99.327793334,-168.924041638,65.737713197,-160.73715126,-13.842276913,-148.414603986,-92.887547668,-161.495383176,-171.810885254,-174.753723364,-261.839860676,0,-228],[-90,-112,-46]],
    "montee": [[-180.952267073,136.720856438,-86.228035068,168.772687448,-150.570625373,245.32352724,-250.570553427,245.443482355,-248.932892366,345.430071787,-150,360],[-46]],
    "zodiaque": [[-698.929238158,166.146221171,-320.690796929,-139.028616548,-22.509895759,28.459144729,318.787308179,50.373034938,660.40745756,34.258645828,943.88480454,85.097545787,1065.940346429,-175.759588856,1035.70854737,-380.540052587,860,-240],[-348]],
    "temps-vrai": [[-235,-215,-152.36344565,-109.006793212,-155.656294303,-19.467320644,-83.203516384,33.246576686,0,0],[-156]],
    "entree-a": [[0,0,-29.01163761,-116.440220213,-8.150394693,-234.61301126,-124.84232547,-262.595028545,-235,-215],[-178]],
    "age-lune": [[0,-228,147.765097972,-253.796818046,241.630822511,-219.311665345,331.74290399,-249.391771254,280.576348923,-329.435407119,371.17325861,-358.022116534,450,-305],[-24]],
    "or": [[535,255,704.022633119,135.499583709],[-300]],
    "saros": [[-400,180,-550.19167979,55.631759192,-755.999157046,-19.229995433],[-300,-324]],
    "maree": [[-842,-640,-891.68897264,-516.900168571,-1007.666075602,-321.472754709],[-112,-200]],
    "sonnerie": [[842,-640,926.512817681,-885.03514778],[52]],
    "rouet": [[926.512817681,-885.03514778,825.202411013,-933.947840415],[-46]],
    "volant": [[825.202411013,-933.947840415,757.557713081,-976.658434437],[-222]],
    "compte": [[926.512817681,-885.03514778,987.721008322,-887.297867042,1026.336629024,-950.130154425,1062.702723301,-1043.283292789],[-178,-200]],
    "remontoir-barillet": [[-842,-640,-897.690895476,-507.204954305,-765.934240668,-473.497627005,-706.429772991,-360.169703144,-664,-302],[-68,52]],
    "remontoir-barillet-s": [[842,-640,889.43482184,-504.036998867,792.554124005,-408.589995839,735.552260799,-293.982894877,664,-302],[-112,52]],
    "meton": [[-860,-60,-875.823318133,14.845658547,-844.970751707,155.50168986,-752,206],[-24,52]],
    "octaeteride": [[-400,180,-479.089846305,276.797707677,-625.263419416,310.462028905,-640,384],[-134,52]],
    "jubile": [[535,255,608.594003363,302.330462379,640,384],[-178,52]],
    "solaire": [[-860,-60,-984.43979295,-71.821079923,-952,52],[-90,52]],
    "indiction": [[620,-25,644.298348798,56.452994087,788.924348266,124.887782593,756,214],[-24,52]],
    "eclipses": [[860,-240,985.317481598,-80.298626162,950,56],[-134,52]],
    "report-g": [[-535,255,-484.397115735,350.411467361,-544.61526427,455.938831523,-619.430145625,533.828070369,-722.846547988,537.98712341,-792.809497557,474.462044209],[52]],
    "report-d": [[535,255,483.130196693,349.728683644,533.138508829,460.45997424,618.107412312,527.12544837,721.22160575,536.053668325,795.841715692,478.070143146],[52]],
    "quarts-vus": [[-842,-640,-748.359604092,-816.724294465,-734.377114043,-1016.234920678],[-222,-200]],
    "heures-vues": [[-842,-640,-997.405754402,-816.278335308,-1029.282922106,-1008.655169098],[-90]],
    "renvoi-g": [[-1029.282922106,-1008.655169098,-1052.650193772,-906.28832576,-1104.029537989,-809.024956562,-1142.776289731,-722.285754182,-1167.384233945,-625.360787938,-1190.50188287,-512.708338749,-1200.642063159,-403.176714349,-1198.301289295,-308.205556739,-1204.742998906,-208.413250537,-1199.787529341,-113.542584251],[-2]],
    "renvoi-d": [[926.512817681,-885.03514778,991.483654391,-802.550055932,1082.480064512,-740.746711806,1145.654110998,-669.795743874,1152.78580415,-570.05037329,1174.693079887,-457.156302278,1196.908287022,-349.422906471,1194.416519479,-254.455590544,1206.914955752,-155.23971938,1200.398809361,-60.463457393],[-2]],
    "ailes-g": [[-792.809497557,474.462044209,-847.818890616,514.436619571],[66]],
    "ailes-d": [[795.841715692,478.070143146,862.430690993,491.850867669],[66]],
    "remontoir-eg": [[0,-530,-131.802326266,-584.954406473],[20]],
    "ailettes": [[131.802326266,-584.954406473,191.49678184,-639.999951013],[-68]],
    "vif-d": [[0,-530,107.189209225,-497.527343415,217.258610554,-419.36260142,294.961772041,-308.96686466,296.44863465,-173.975052909,389.748539145,-76.403910551,501.470261077,-0.619632176,558.001715969,121.973983513,535,255],[-200,-222]],
    "vif-g": [[389.748539145,-76.403910551,226.205455202,-54.525617787,157.21945639,95.360779087,25.848092233,195.193462511,-118.933437107,116.052393767,-213.593087409,-19.094010567,-360.983782762,55.074600877,-522.135514544,90.502264411,-535,255],[-2]],
    "report": [[-150,-120,-80.683358133,-177.403860152,5.816097141,-202.260332895,95.153202881,-191.357051829,150,-120],[424]],
    "t-mercure": [[-150,-120,-123.681758333,-104.096772165,0,-120],[440,446]],
    "t-venus": [[-150,-120,-77.797752083,-74.206055031,0,-120],[452,458]],
    "t-terre": [[-150,-120,-109.42761506,-109.142671588,-78.066406605,-84.313764962,-64.134622431,-69.105345756,0,-120],[464,470,476]],
    "t-mars": [[150,-120,78.707879039,-142.472115807,35.685086463,-201.632590949,17.966776471,-195.054483998,0,-120],[488,482,494]],
    "t-jupiter": [[150,-120,88.128531548,-73.74544464,17.57168357,-30.89414707,-9.503475011,-16.635963881,0,-120],[506,500,512]],
    "t-saturne": [[150,-120,93.70331941,-104.096108825,48.396562812,-89.096994465,8.988796364,-55.170191733,0,-120],[532,527,522,537]],
    "report2": [[-150,-120,-109.380562495,-164.159498375,-83.586058372,-218.33184886,-23.685835713,-214.873044828,0,-270],[414]],
    "p1": [[0,-270,0,-370],[546]],
    "p2": [[0,-370,0,-270],[553]],
    "p3": [[0,-270,0,-370],[560]],
    "p4": [[0,-370,0,-270],[567]],
    "p5": [[0,-270,0,-370],[574]],
    "p6": [[0,-370,0,-270],[581]],
    "precession": [[0,-270,-62.748709717,-296.203042359,-133.76858422,-333.029356668,-195.726661438,-383.637623458,0,-120],[589,600]] }/*FIN*/;
  /* --- atelier : pose des arbres et des roues sans qu'aucune n'en traverse une autre --- */
  const COUCHES = [20, -2, -24, -46, -68, -90, -112, -134, -156, -178, -200, -222];
  const FOND = [-300, -324, -348]; // plan arrière : les très grandes roues lentes, derrière le bâti, à demi cachées
  const FACADE = 52; // les belles roues entières de chaque flanc : devant les ponts, derrière les cadrans
  const CADRANS_F = [[0, 0, 425], [-620, -25, 142], [620, -25, 178], [-535, 255, 94], [535, 255, 94], [-455, -305, 100], [450, -305, 100], [-860, -240, 140], [860, -240, 147], [0, -530, 84]];
  const COLONNES = [[1140, -1182, 560, 44, 76], [1252, -1182, 300, 14, 76], [560, -1182, -430, 30, 76], [1352, -1182, -80, 30, 76]]; // x (des deux côtés), y0, y1, rayon, z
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
      if (Math.abs(x) + R > 1350 || y - R < -1135 || y + R > (opt.z > 30 ? 645 : 455)) return false;
      if (!opt.fond && !(opt.z > 30) && y + R > 416 && Math.abs(x) - R < 470) return false; // place du planétaire
      if (!opt.bas) { if (Math.abs(x) - R < 560 && y - R < -440) return false; }
      if (!opt.fond && !(opt.z > 30)) for (const sx of [-955, 955]) if (Math.hypot(x - sx, y - 385) < R + 100) return false;
      if (opt.z > 30 && opt.dents >= 14 && !opt.libre) {
        for (const [x0, x1, y0, y1] of [[860, 1052, 345, 500], [872, 1040, 188, 350], [930, 1140, 505, 625]]) // timbres, marteaux, cols de cygne
          if (Math.hypot(Math.max(x0 - Math.abs(x), 0, Math.abs(x) - x1), Math.max(y0 - y, 0, y - y1)) < R) return false; // en façade, une grande roue reste entière : ni cadran ni colonne devant elle
        for (const c of CADRANS_F) if (!(opt.sauf && c[0] === opt.sauf[0] && c[1] === opt.sauf[1]) && Math.hypot(x - c[0], y - c[1]) < R + c[2]) return false;
        for (const c of COLONNES) if (y - R < c[2] && y + R > c[1] && Math.abs(Math.abs(x) - c[0]) < R + c[3]) return false; }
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
        if (R && !zoneLibre(m, x, y, R, Object.assign({ z: p.z, dents: p.dents || (p.forme && p.forme.r > 40 ? 24 : 0) }, opt))) { non('zone ' + p.id); annuler(); return null; }
        const M = mondes[m];
        if (R && opt.ecart && z1 > opt.ecart.z && z0 < 16 && Math.hypot(x - opt.ecart.x, y - opt.ecart.y) < R + opt.ecart.r) { non('regard ' + p.id); annuler(); return null; } // la place du regard, au début de l'ouverture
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
      opt = opt || {}; const hasard = opt.graine ? graine(opt.graine) : alea; // les trains ajoutés ont leur propre hasard : les autres gardent leur place
      const n = etapes.length, D = A.get(de), F = A.get(vers) || arbre(vers, null, opt.fin);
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
          const debut = opt.coucheDebut && i === 0, cs = figees ? [figees[zs.length]] : opt.coucheFin && j === n ? opt.coucheFin : debut ? opt.coucheDebut : couches;
          const prec = zs.length ? zs[zs.length - 1] : null, ord = figees || opt.fond || debut || (opt.coucheFin && j === n) ? cs.map((_, q) => q) : prec === null ? ordre : ordre.slice().sort((u, v) => Math.abs(couches[u] - prec) - Math.abs(couches[v] - prec)); // tiges courtes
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
          P.push(v ? [v[0] + (hasard() - 0.5) * bruit, v[1] + (hasard() - 0.5) * bruit] : [D.p[0] + (but[0] - D.p[0]) * t + (hasard() - 0.5) * bruit * 2, D.p[1] + (but[1] - D.p[1]) * t + (hasard() - 0.5) * bruit * 2]); }
        const tendre = (a, b, l) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1; return [a[0] + dx * l / q, a[1] + dy * l / q]; };
        if (fixe) {
          for (let it = 0; it < 40; it++) { P[n] = F.p.slice(); for (let k = n - 1; k >= 1; k--) P[k] = tendre(P[k + 1], P[k], d[k]); P[0] = D.p.slice(); for (let k = 1; k <= n; k++) P[k] = tendre(P[k - 1], P[k], d[k - 1]); }
          P[n] = F.p.slice();
          if (n === 1) { if (Math.abs(Math.hypot(F.p[0] - D.p[0], F.p[1] - D.p[1]) - d[0]) > 0.02) throw new Error('entraxe ' + nom + ' ' + Math.hypot(F.p[0] - D.p[0], F.p[1] - D.p[1]) + ' / ' + d[0]); }
          else { const retour = n === 2 && Math.hypot(F.p[0] - D.p[0], F.p[1] - D.p[1]) < 0.01; // train rentrant, sur le même axe
            const th = hasard() * TAU, q = retour ? (Math.abs(d[0] - d[1]) < 0.02 ? [D.p[0] + d[0] * Math.cos(th), D.p[1] + d[0] * Math.sin(th)] : null) : inter(P[n - 2], d[n - 2], F.p, d[n - 1], P[n - 1]); if (!q) continue; P[n - 1] = q; }
        } else for (let k = 1; k <= n; k++) P[k] = tendre(P[k - 1], P[k], d[k - 1]);
        const ordre = couches.map((_, i) => i); if (!opt.ordonne && !opt.fond) for (let i = ordre.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); const t = ordre[i]; ordre[i] = ordre[j]; ordre[j] = t; }
        const r = poser(P, ordre); if (!r) continue; trouves++;
        let score = 0; for (let k = 1; k <= n; k++) { const g = opt.compact ? [opt.compact] : opt.via, v = g ? g[Math.min(k - 1, g.length - 1)] : null; if (v && (k < n || !fixe)) score += Math.hypot(P[k][0] - v[0], P[k][1] - v[1]); }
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
    arbre('lune', [0, -228], { avant: 40, cale: 0.097521 });
    arbre('an-z', [860, -240], { avant: 79, cale: (279.973 - 105) / 360 }); arbre('lunesid', [860, -240], { r: 8, canon: 'an-z', avant: 75, cale: (218.316 - 13.176396 * 0.5 - 105) / 360 });
    arbre('volet-l', [-860, -240], { r: 5, avant: 71, cale: 0.25 }); arbre('volet-c', [-860, -240], { r: 8, canon: 'volet-l', avant: 68, cale: -0.25 });
    A.get('semaine').cale = -5 / 7; A.get('age').cale = 0.195042;
    arbre('tambour', [-842, -640], { r: 14 }); arbre('tambour-s', [842, -640], { r: 14 });
    arbre('an', [-400, 180], { r: 6 }); arbre('an-s', [-860, -60], { r: 7 });

    /* ---------- échappement et balancier ---------- */
    piece({ id: 'roue-echap', arbre: 'echap', type: 'echappement', dents: 40, module: 4, z: -148, ep: 6, matiere: 'laiton', rayons: 5, etage: 7, lie: [] }, { bas: true, fixe: true });
    piece(libre('ancre', 'ancre', 'levier', 8, 'acier', { genre: 'ancre', entraxe: 114 }, { z: -148, etage: 7 }), { bas: true, fixe: true });
    piece(libre('balancier', 'ancre', 'balancier', 24, 'or', { L: 993.6 * BAT * BAT, longueur: 993.6 * BAT * BAT, rLentille: 150, r: 150 }, { z: -262, etage: 11 }), { bas: true, fixe: true });
    liaisons.push({ type: 'echappement', roue: 'roue-echap', ancre: 'ancre', balancier: 'balancier', sens: -1, amplitude: 4.8 });

    /* ---------- minuterie, 24 heures ---------- */
    train('minuterie', 'centre', 'heures', [[10, 30, 3.5], [8, 32, 3.5]], { libre: true, ordonne: true, couches: [20, -2, -24] });
    train('marche', 'centre', 'echap', [[64, 8, 4], [60, 40, 4], [null, 32], [null, 8]], { bas: true, couches: [-68, -90, -112, -134, -156, -178, -200, -222], via: [[120, -110], [110, -330], [60, -450], [0, -530]], bruit: 200, essais: 30000, trouves: 8 });
    train('force', 'tambour', 'centre', [[144, 12, 3.4], [24, 36, 6], [null, 16], [null, 36], [null, 16], [null, 36], [null, 16], [null, 18]],
      { coucheDebut: [FACADE], via: [[-640, -470], [-520, -330], [-430, -230], [-330, -150], [-220, -90], [-130, -50], [-60, -20], [0, 0]], bruit: 320, essais: 90000, trouves: 4 });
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
    const DIFF = [-235, -215]; arbre('diff-a', DIFF, { r: 5 });
    arbre('diff-b', DIFF, { r: 8, canon: 'diff-a' });
    train('entree-b', 'equation', 'diff-b', [[20, 20, 6], [null, 18], [null, 16], [null, 20], [null, 16], [null, 20], [null, 16], [null, 20]], { essais: 60000, bruit: 300, trouves: 8 });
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
    train('lunaison', 'jour24', 'lune', [[11, 27, 2], [14, 20, 2], [null, 60], [null, 20], [null, 60], [null, 31], [15, 163, 2]], { coucheFin: [20, -2, -24, -46], bruit: 340, essais: 40000, trouves: 10, bas: true });

    /* renvoi conique : la roue des 24 heures fait tourner l'arbre vertical */
    arbre('renvoi', [VERT[0], 360], { r: 5 });
    piece({ id: 'conique-z', arbre: 'renvoi', type: 'conique', dents: 20, module: 2, z: -100, ep: 10, matiere: 'acier', rayons: 0, etage: 5, lie: ['conique-y'] }, { fixe: true, libre: true });
    train('montee', 'jour24', 'renvoi', [[20, 20, 5], [null, 20], [null, 20], [null, 20], [null, 20]], { via: [[-80, 180], [-160, 240], [-230, 300], [-240, 380], [VERT[0], 360]], bruit: 240, essais: 40000, trouves: 8, coucheFin: [20, -2, -24, -46, -68] });
    /* le zodiaque se prend sur un mobile de l'année déjà posé (72 dents, qui tourne à 60/72 an) */
    train('zodiaque', 'ensoleillement-2', 'an-z', [[48, 60, 9], [null, 16], [null, 60], [null, 16], [null, 48], [null, 16], [null, 30], [null, 20]],
      { fond: true, via: [[-600, 60], [-300, 80], [100, 100], [460, 40], [760, -100], [860, -240]], bruit: 500, essais: 90000, trouves: 4 });
    /* différentiel : A = minutes moyennes, B = équation ; la cage fait la demi-somme, doublée vers l'aiguille du temps vrai */
    arbre('diff-c', DIFF, { r: 11, canon: 'diff-a' });
    train('temps-vrai', 'diff-c', 'vrai', [[32, 16, 5.6], [null, 16], [null, 16], [null, 16]], { essais: 40000, bruit: 300, trouves: 8 });
    piece(libre('cage', 'diff-c', 'cage', 34, 'laiton', { genre: 'differentiel', r: 30 }, { R: 30 }));
    train('entree-a', 'centre', 'diff-a', [[20, 20, 6], [null, 20], [null, 20], [null, 20]], { bruit: 260, essais: 40000, trouves: 8 });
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
    piece(libre('disque-lune', 'lune', 'disque', 3, 'email-nuit', { genre: 'lune', r: 190 }, { z: 34, etage: -1 }), { fixe: true, libre: true });
    train('age-lune', 'lune', 'age', [[40, 20, 5], [null, 20], [null, 18], [null, 20], [null, 18], [null, 20]], { essais: 40000, trouves: 10 });
    /* zodiaque : soleil et lune */
    /* ---------- le comput, au fond : de grandes roues lentes qui comptent vraiment ---------- */
    train('or', 'programme', 'nombre-or', [[12, 57, 6]], { fond: true, via: [[820, 60]], bruit: 600, essais: 30000 });             // 19 ans
    train('saros', 'an', 'noeuds-fond', [[12, 53, 6], [14, 59, 6]], { fond: true, via: [[-640, 60], [-920, -220]], bruit: 600, essais: 30000 });  // les nœuds, 18,6 ans
    train('maree', 'tambour', 'maree', [[33, 26, 4.5], [34, 67, 4.5]], { via: [[-1180, -250], [-1180, 20]], bruit: 600, essais: 60000 });    // jour lunaire, 24 h 50
    /* ---------- sonnerie : second poids, chevilles, volant ; limaçons et marteaux ---------- */
    train('sonnerie', 'tambour-s', 'chevilles', [[120, 8, 4.05]], { coucheDebut: [FACADE], vers: [920, -900], via: [[920, -900]], bruit: 500, essais: 40000 });
    train('rouet', 'chevilles', 'detente', [[80, 10, 2.5]], { via: [[780, -970]], bruit: 500, essais: 40000 });
    train('volant', 'detente', 'eventail', [[70, 10, 2]], { via: [[690, -1010]], bruit: 500, essais: 40000 });
    /* roue de compte : un tour pour les 78 coups d'un demi-jour */
    train('compte', 'chevilles', 'compte', [[10, 39, 2.5], [null, 20], [16, 64, 2.5]], { via: [[1020, -960], [1060, -1000], [1020, -1040]], bruit: 500, essais: 60000 });
    piece(libre('volant', 'eventail', 'disque', 6, 'laiton', { genre: 'volant', r: 88 }, { R: 88 }), { couches: [FACADE, 20, -2, -24, -46, -68, -90, -112, -134] });
    piece(libre('roue-chevilles', 'chevilles', 'disque', 8, 'acier', { genre: 'chevilles', n: 8, r: 70 }, { R: 70 }));
    piece(libre('barillet-s', 'tambour-s', 'tambour', 40, 'laiton-vieux', { r: 30 }, { R: 36, remonte: 9 }), { couches: [-24, -46, -68, -90, -112, -134, -156, -178] });
    piece({ id: 'rochet-s', arbre: 'tambour-s', type: 'rochet', dents: 40, module: 3, z: 20, ep: 6, matiere: 'acier', remonte: 9, etage: 0, lie: [] });
    /* le remontage : pignon de manivelle sur chaque barillet ; sa petite roue est en façade (le rapport est libre : c'est une manivelle) */
    for (const [b, t, sx] of [['barillet', 'tambour', -1], ['barillet-s', 'tambour-s', 1]]) { arbre('remontoir-' + b + '-axe', [sx * 664, -302], { r: 5 });
      train('remontoir-' + b, t, 'remontoir-' + b + '-axe', [[18, 18, 8], [null, 16], [null, 16], [12, 24, 4]], { coucheFin: [FACADE], via: [[sx * 900, -480], [sx * 760, -420], [sx * 700, -360], [sx * 664, -302]], bruit: 300, essais: 60000 }); }
    /* métonique et marées à gauche, indiction et saros à droite : quatre belles roues de calcul, de tailles franchement différentes */
    for (const [nom, de, vers, p, etapes, via] of [
      ['meton', 'an-s', 'metonique', [-752, 206], [[10, 24, 4.5], [null, 40], [8, 38, 4.6]], [[-880, 60], [-860, 180], [-752, 206]]],
      ['octaeteride', 'an', 'octaeteride', [-640, 384], [[10, 40, 5], [null, 20], [10, 40, 3]], [[-520, 340], [-640, 384]]], // 8 ans, l'ancien accord de la lune et du soleil
      ['jubile', 'programme', 'jubile', [640, 384], [[10, 25, 5], [10, 25, 5]], [[600, 300], [640, 384]]],       // 25 ans
      ['solaire', 'an-s', 'cycle-solaire', [-952, 52], [[10, 40, 5], [10, 70, 3.2]], [[-920, -60], [-952, 52]]],
      ['indiction', 'mois', 'cycle-indiction', [756, 214], [[10, 24, 5], [null, 40], [8, 30, 5]], [[660, 80], [800, 100], [756, 214]]],
      ['eclipses', 'an-z', 'saros', [950, 56], [[14, 44, 7], [19, 109, 2.2]], [[1000, -100], [950, 56]]]]) {
      arbre(vers, p, { r: 7 }); train(nom, de, vers, etapes, { coucheFin: [FACADE], via, bruit: 420, essais: 120000, trouves: 6 }); }
    /* de chaque côté, au sommet, cinq roues vives au premier plan : elles partent d'un tube enfilé sur l'arbre du cadran, que l'échappement fait tourner (train « vif » plus bas) */
    for (const [nom, de, sx] of [['report-g', 'equation', -1], ['report-d', 'programme', 1]]) {
      arbre('vif' + nom.slice(6), A.get(de).p, { r: 8, canon: de });
      train(nom, 'vif' + nom.slice(6), nom, [[12, 36, 4.5], [null, 18], [null, 30], [null, 16], [null, 26]],
        { sauf: A.get(de).p, coucheFin: [FACADE], via: [[sx * 455, 450], [sx * 612, 505], [sx * 745, 480], [sx * 835, 560], [sx * 840, 300]], bruit: 260, essais: 150000, trouves: 8 }); }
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
    /* en bas à gauche, les limaçons en vue : le tambour (16 h par tour) les mène à l'heure exacte (16 et 4/3) */
    train('quarts-vus', 'tambour', 'limacon-quarts-vu', [[64, 16, 5], [64, 16, 5]], { via: [[-800, -900], [-700, -990]], bruit: 500, essais: 90000, trouves: 4 });
    train('heures-vues', 'tambour', 'limacon-heures-vu', [[64, 30, 5], [null, 48]], { via: [[-960, -930], [-1000, -1010]], bruit: 500, essais: 90000, trouves: 4 });
    for (const [id, f] of [['quarts', (dir) => escalier(64, dir, 4, 92, 11)], ['heures', (dir) => escalier(96, dir, 12, 96, 3.4)]]) {
      const hauteur = id === 'quarts' ? 74 : 78;
      posCame('came-' + id + '-vue', 'limacon-' + id + '-vu', 'rateau-' + id + '-vu', 'bras-' + id + '-vu', f, hauteur, 120, null, 0, { genre: 'rateau', libre: true, couches: [20, FACADE, -2, -24, -46, -68, -90] }); }
    for (const [nom, de, sx] of [['renvoi-g', 'limacon-heures-vu', -1], ['renvoi-d', 'chevilles', 1]]) {
      if (!A.get(de)) continue;
      train(nom, de, nom, [[12, 30, 5], [null, 14], [null, 24], [null, 16], [null, 30], [null, 14], [null, 24], [null, 16], [null, 22]],
        { via: [[sx * 1080, -760], [sx * 1180, -700], [sx * 1215, -560], [sx * 1200, -420], [sx * 1200, -280], [sx * 1215, -140], [sx * 1200, -20], [sx * 1215, 90], [sx * 1190, 180]], bruit: 90, essais: 90000, trouves: 4, ordonne: true, couches: [20, -2, -24, -46, -68, -90, -112, -134, -156] }); }
    /* un carillon : trois marteaux par timbre, en éventail et de trois tailles, levés à tour de rôle par les chevilles.
       [pivot, tête au repos (contre le bronze), rayon de tête, sens de la levée] : écarts au timbre de droite ; celui de gauche est son miroir */
    const marteaux = { heures: [], quarts: [] };
    for (const [nom, cote] of [['heures', -1], ['quarts', 1]]) [[-34, 205, -124, 368, 34, 1], [0, 186, -22, 340, 25, 1], [30, 205, 74, 343, 18, -1]].forEach(([px, py, hx, hy, r, sens], k) => {
      const id = 'marteau-' + nom + (k ? '-' + (k + 1) : ''), x = cote * (955 + px), dx = cote * (hx - px), dy = hy - py; marteaux[nom].push(id);
      arbre('a-' + id, [x, py], { r: 6 });
      piece(libre(id, 'a-' + id, 'levier', 15, 'acier', { genre: 'marteau', longueur: Math.hypot(dx, dy), r, sens: cote * sens }, { z: k === 1 ? 90 : FACADE, phase: Math.atan2(-dx, dy) }), { fixe: true, libre: true }); }); // celui du milieu passe devant les deux autres
    liaisons.push({ type: 'sonnerie', minute: 'centre', heures: 'heures', chevilles: 'chevilles', nChevilles: 8, marteauHeures: marteaux.heures, marteauQuarts: marteaux.quarts, volant: 'volant' },
      { type: 'poids', tambour: 'barillet', r: 30, brins: 6, x: -390, y0: -560, z: 34, course: 390, poulie: [-390, -430] },
      { type: 'poids', tambour: 'barillet-s', r: 30, brins: 14, x: 390, y0: -560, z: 34, course: 390, poulie: [390, -430] });

    /* ---------- ce qui remue à vue ---------- */
    /* au sommet, un régulateur à ailettes au bout de chaque train vif */
    for (const [c, sx] of [['g', -1], ['d', 1]]) { train('ailes-' + c, 'report-' + c, 'ailes-' + c, [[24, 10, 4]], { graine: 13, via: [[sx * 850, 520]], bruit: 200, essais: 60000, trouves: 6, coucheDebut: [66], sauf: A.get('report-' + c).p });
      piece(libre('volant-' + c, 'ailes-' + c, 'disque', 5, 'laiton', { genre: 'volant', r: 62 }, { R: 62 }), { couches: [66, FACADE, 80], libre: true }); }
    /* sous la voûte, à gauche, le remontoir : un limaçon lève un poids pendant dix secondes et le laisse tomber ; à droite, des ailettes toujours en l'air */
    train('remontoir-eg', 'echap', 'remontoir-eg', [[72, 12, 3.4]], { graine: 14, bas: true, coucheDebut: [20, -2, -24], via: [[-190, -610]], bruit: 160, essais: 60000, trouves: 8 });
    posCame('limacon-remontoir', 'remontoir-eg', 'poids-remontoir', 'bras-remontoir', (dir) => { const r = []; for (let i = 0; i < 96; i++) { const u = (((dir - i / 96) % 1) + 1) % 1, k = -u - Math.floor(-u); r.push(Math.round((34 + 40 * Math.min(k / 0.94, (1 - k) / 0.06)) * 100) / 100); } return r; }, 36, 120, null, 0, { genre: 'marteau', libre: true, bas: true, couches: [FACADE, 20, -2, -24] });
    /* le poids du remontoir, sur le même axe que le bras : on le voit remonter d'un coup, puis redescendre lentement */
    piece(libre('masse-remontoir', 'bras-remontoir', 'levier', 12, 'acier-bleui', { genre: 'marteau', longueur: 165, r: 34, sens: 1 }, { z: pieces.find((q) => q.id === 'limacon-remontoir').z + 14, phase: Math.atan2(0.57, -0.82), etage: -2 }), { fixe: true, libre: true });
    { const q = A.get('remontoir-eg').p; arbre('ailettes-a', [-q[0], q[1]], { r: 3.5 }); // en miroir, sur la même grande roue
      piece({ id: 'ailettes-p', arbre: 'ailettes-a', type: 'pignon', dents: 12, module: 3.4, z: pieces.find((w) => w.id === 'remontoir-eg-m0').z, ep: 14, matiere: 'acier', rayons: 0, etage: 0, lie: ['remontoir-eg-m0'] }, { fixe: true, bas: true });
      liaisons.push({ type: 'engrene', a: 'remontoir-eg-m0', b: 'ailettes-p' }); }
    train('ailettes', 'ailettes-a', 'ailettes', [[48, 10, 2.8]], { graine: 15, bas: true, couches: [45, 36, -2, -24, -46, -68], via: [[200, -640]], bruit: 160, essais: 90000, trouves: 8 });
    piece(libre('volant-ailettes', 'ailettes', 'disque', 5, 'laiton', { genre: 'volant', r: 74 }, { R: 74 }), { couches: [72, FACADE, 20], libre: true, bas: true });


    /* les trains vifs : une grande roue sur l'arbre d'échappement, derrière lui (l'ouverture le regarde de près), un pignon de 8 (un tour en 7 s),
       un long train d'intermédiaires, puis le tube enfilé sur l'arbre du cadran de droite */
    train('vif-d', 'echap', 'vif-d', [[72, 8, 2.8], [30, 30, 4.5], [null, 30], [null, 30], [null, 30], [null, 30], [null, 30], [null, 30]],
      { graine: 11, bas: true, ecart: { x: -40, y: -500, r: 175, z: -150 }, bruit: 300, essais: 120000, trouves: 4 });
    /* celui de gauche est mené par celui de droite, à travers tout le fond, derrière le grand cadran */
    train('vif-g', 'vif-d-5', 'vif-g', [[30, 30, 5.5], [null, 30], [null, 30], [null, 30], [null, 30], [null, 30], [null, 30], [null, 30]],
      { graine: 12, bruit: 250, essais: 150000, trouves: 4 });

    /* ---------- le planétaire horizontal (axes verticaux) ---------- */
    const vert = (id, p, o) => { const a = arbre(id, p, Object.assign({ monde: 'h' }, o)); return a; };
    vert('vert', VERT, { r: 3 });
    piece({ id: 'conique-y', arbre: 'vert', type: 'conique', dents: 20, module: 2, z: 380, ep: 10, matiere: 'acier', rayons: 0, etage: 5, lie: ['conique-z'] }, { fixe: true });
    liaisons.push({ type: 'engrene', a: 'conique-z', b: 'conique-y' });
    /* chaque planète a sa bande de hauteurs : ses roues ne peuvent rencontrer que les tubes du centre, qu'elles évitent */
    const PLANETES = [ // nom, bande de hauteurs (la dernière porte la roue centrale), hauteur du bras, rayon du tube, longueur du bras, rayon de l'astre, longitude à l'époque, rouage
      ['mercure', [440, 446], 670, 5, 110, 10, 250.205, [[7, 34, 1.5], [9, 163, 1.45]]],
      ['venus', [452, 458], 660, 7, 170, 16, 181.179, [[7, 107, 1.5], [10, 147, 1.15]]],
      ['terre', [464, 470, 476], 650, 9, 235, 17, 99.971, [[7, 49, 1.5], [9, 55, 1.25], [13, 20, 1.25], [null, 111]]],
      ['mars', [482, 488, 494], 640, 11, 300, 13, 355.191, [[12, 103, 1.3], [12, 121, 1.1], [16, 20, 1.05], [null, 127]]],
      ['jupiter', [500, 506, 512], 630, 13, 390, 42, 34.363, [[7, 96, 1.5], [7, 120, 1.3], [7, 44, 1.2], [null, 129]]],
      ['saturne', [517, 522, 527, 532, 537], 620, 15, 480, 34, 49.927, [[7, 71, 1.5], [9, 74, 1.15], [9, 95, 1.0], [9, 110, 1.1]]]];
    const sol = vert('soleil', AXE, { r: 3 }); sol.z0 = 436; sol.z1 = 730;
    for (const [nom, bande, bras, rc] of PLANETES) { const a = vert(nom, AXE, { r: rc, canon: 'soleil' }); a.z0 = bande[bande.length - 1] - 2; a.z1 = bras + 2; }
    vert('vert2', [150, -120], { r: 3 });
    train('report', 'vert', 'vert2', [[20, 20, 4.5], [null, 20], [null, 20], [null, 20]], { couches: [424], via: [[-140, -200], [0, -215], [140, -200], [150, -120]], bruit: 90, essais: 40000, trouves: 4 });
    A.get('vert').z1 = Math.max(A.get('vert').z1, 540);
    { const a = vert('vert3', [0, -270], { r: 3 }); a.z0 = 414; a.z1 = 584; } // l'arbre de la précession : sa place est prise avant les planètes
    A.get('vert2').z1 = Math.max(A.get('vert2').z1, 540); // les arbres moteurs montent jusqu'à leur dernier pignon
    for (const [nom, bande, bras, rc, L, rb, l0, etapes] of PLANETES) { A.get(nom).cale = l0 / 360;
      train('t-' + nom, nom === 'mars' || nom === 'jupiter' || nom === 'saturne' ? 'vert2' : 'vert', nom, etapes, { couches: bande, coucheFin: [bande[bande.length - 1]], compact: AXE, bruit: 320, essais: 60000, trouves: 12, r: 2.5 }); }
    arbre('precession', AXE, { r: 17, canon: 'soleil', monde: 'h' }); A.get('precession').z0 = 598; A.get('precession').z1 = 603;
    /* la précession : un train rentrant entre l'arbre vertical et un second axe à 90 mm (le pas de chaque étage est calculé pour cet entraxe) : une pile compacte et régulière */
    const V3 = [0, -270], L2 = [0, -370];
    train('report2', 'vert', 'vert3', [[20, 20, 3], [null, 20], [null, 20], [null, 20]], { couches: [414], via: [[-110, -170], [-70, -215], [-35, -250], [0, -270]], bruit: 60, essais: 40000, trouves: 4 });
    const etages = [[7, 49], [9, 55], [13, 111], [14, 138], [10, 121], [10, 169]];
    let amont = 'vert3';
    etages.forEach(([z1, z2], k) => { const id = 'prec-' + (k + 1), surL = k % 2 === 0;
      arbre(id, surL ? L2 : V3, { monde: 'h', r: surL ? 2.4 + k * 0.15 : 3.1 + k * 0.1, canon: surL ? (k ? 'prec-1' : null) : 'vert3' });
      train('p' + (k + 1), amont, id, [[z1, z2, 200 / (z1 + z2)]], { couches: [546 + k * 7], coucheFin: [546 + k * 7], essais: 3, r: 2.5 }); amont = id; });
    train('precession', amont, 'precession', [[14, 20, 4], [null, 20], [null, 20], [20, 179, 3.3]], { couches: [589], coucheFin: [600], compact: AXE, bruit: 320, essais: 60000, trouves: 8, r: 2.5 });
    { const c = pieces.filter((q) => q.arbre === 'precession' && q.dents === 179).pop(); c.ep = 16; c.matiere = 'laiton'; c.rayons = 6; } // la grande couronne (rayon 300) coiffe la pile
    for (const [nom, haut, bras, rc, L, rb] of PLANETES) piece(libre('astre-' + nom, nom, 'aiguille', 4, 'laiton', { genre: 'planete', astre: nom, L, longueur: L, r: rb, h: 720 - bras }, { z: bras, etage: -2 }), { fixe: true });
    piece(libre('astre-soleil', 'soleil', 'disque', 6, 'or', { genre: 'soleil', r: 66, h: 0 }, { z: 728, etage: -2 }), { fixe: true });

    for (const [nom, , , , L] of PLANETES.slice(3)) pieces.push({ id: 'orbite-' + nom, arbre: 'soleil', type: 'disque', z: 688, ep: 2.5, alesage: L - 13, matiere: 'or', forme: { genre: 'orbite', r: L - 9 }, etage: -2, lie: [] });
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
    piece(libre('disque-mois', 'mois', 'disque', 3, 'email-blanc', { genre: 'mois', r: 171, rMedaillon: 134, medaillon: 35 }, { z: 46, etage: -1 }), { fixe: true, libre: true });
    /* `genre` : noms du dessin (heures, secondes, jours, zodiaque, lune, simple…) ; `role` : ce que le cadran indique */
    cadran('cadran', 'centre', 'heures', 415, { role: 'heures', fenetre: { p: [0, -150], l: 322, h: 178 } });
    cadran('cadran-lune', 'lune', 'lune', 190, { role: 'lune', z: 40, tourne: true, suit: 'disque-lune', image: 'img-lune', etage: -1 });
    cadran('cadran-secondes', 'echap', 'secondes', 82, { role: 'secondes', r0: 58 });
    cadran('cadran-semaine', 'semaine', 'jours', 98, { role: 'semaine', divisions: 7 });
    cadran('cadran-quantieme', 'quantieme', 'simple', 140, { role: 'quantieme', divisions: 31 });
    cadran('cadran-mois', 'mois', 'simple', 175, { role: 'mois', divisions: 12, guichet: { p: [0, 134], r: 38 } });
    cadran('cadran-siecle', 'programme', 'simple', 92, { role: 'siecle', divisions: 4 });
    cadran('cadran-equation', 'equation', 'minutes', 92, { role: 'equation' });
    cadran('cadran-age', 'age', 'simple', 98, { role: 'lune-age', divisions: 30 });
    cadran('cadran-soleil', 'volet-l', 'simple', 138, { role: 'soleil', divisions: 24 });
    cadran('cadran-zodiaque', 'an-z', 'zodiaque', 145, { role: 'zodiaque', r0: 80 });

    batir(bati, arbres, pieces, COLONNES);
    const sortie = arbres.map((a) => {
      if (a.z0 > a.z1) { a.z0 = -20; a.z1 = 0; }
      const o = a.monde === 'h' ? { id: a.id, p: [a.p[0], 0], z: a.p[1], axe: [0, 1, 0], z0: a.z0, z1: a.z1, r: a.r } : { id: a.id, p: a.p, z0: a.z0, z1: a.z1, r: a.r };
      if (a.canon) o.canon = a.canon; if (a.cale) o.cale = a.cale; if (a.mobile) o.mobile = true; return o; });
    for (const p of pieces) { delete p.lie; delete p.R; }
    return { nom: 'grande', battement: BAT, boite: { x0: -1420, x1: 1420, y0: -1240, y1: 760, z0: -290, z1: 100 }, arbres: sortie, pieces, liaisons, cadrans, bati };
  }

  /* ---------- le bâti, au format de CONTRAT.md : une architecture (colonnes, arcs rivetés, arcs-boutants, corniches, consoles, socle) ---------- */
  function batir(bati, arbres, pieces, colonnesF) {
    let no = 0; const B = (o) => { o.id = o.id || 'bati-' + o.type + '-' + (no++); o.etage = o.etage === undefined ? Math.round((20 - o.z) / 24) : o.etage; bati.push(o); return o; };
    /* rien de fixe dans les couches des roues : la façade du bâti est devant, le fond derrière -236 */
    for (const s of [-1, 1]) { for (const [x, y0, y1, r, z] of colonnesF.filter((c) => c[4] === 76)) B({ type: 'colonne', p: [s * x, z], y0, y1, r, z, ep: 2 * r, style: 'tournee', matiere: 'laiton' });
      B({ type: 'colonne', p: [s * 1140, -262], y0: -1182, y1: 500, r: 30, z: -262, ep: 60, style: 'tournee', matiere: 'laiton-vieux' }); }
    /* socle à deux marches moulurées, noyer sombre et filets de laiton, sur pieds en boule */
    const marche = (x, y0, y1, z0, z1, matiere) => B({ type: 'socle', boite: [-x, y0, x, y1], z0, z1, z: (z0 + z1) / 2, ep: z1 - z0, matiere });
    marche(1406, -1218, -1186, -268, 122, 'bronze-vert'); marche(1412, -1190, -1182, 118, 126, 'laiton');
    marche(1444, -1262, -1226, -286, 140, 'bronze-vert'); marche(1450, -1229, -1221, 136, 144, 'laiton');
    for (const x of [-1386, -700, 0, 700, 1386]) B({ type: 'boule', p: [x, -1296], r: 36, z: 90, ep: 72, matiere: 'laiton' });
    const courbe = (de, a, fleche) => { const c = []; for (let i = 0; i <= 12; i++) { const t = i / 12; c.push([de[0] + (a[0] - de[0]) * t, de[1] + (a[1] - de[1]) * t + 4 * fleche * t * (1 - t)]); } return c; };
    const arc = (de, a, fleche, z, l, matiere, rivets, l2) => B({ type: 'arc', chemin: courbe(de, a, fleche), l, l2: l2 || l, z, ep: 14, matiere: matiere || 'laiton', rivets: rivets || 0 });
    arc([-560, -530], [560, -530], 118, 34, 78, null, 13); arc([-560, -530], [560, -530], 118, -238, 40, 'laiton-vieux');
    arc([-560, -430], [560, -430], 0, -238, 30, 'laiton-vieux');
    for (const s of [-1, 1]) {
      /* l'arche sur chaque timbre, puis l'arc-boutant qui monte de la colonne vers le grand cadran */
      const cou = [[1150, 478], [1138, 552], [1102, 600], [1048, 610], [1000, 588], [968, 550], [956, 516]].map((v) => [s * v[0], v[1]]);
      B({ type: 'arc', chemin: cou, l: 34, l2: 13, z: 0, ep: 16, matiere: 'laiton', rivets: 3 });
      B({ type: 'arc', chemin: [[s * 1142, 410], [s * 1096, 470], [s * 1076, 530], [s * 1090, 570], [s * 1112, 566], [s * 1112, 546]], l: 14, l2: 7, z: 0, ep: 10, matiere: 'laiton' }); // la volute de renfort
      B({ type: 'anneau', p: [s * 955, 494], r: 25, r2: 15, z: 0, ep: 12, matiere: 'laiton' });
      arc([s * 1140, 128], [s * 262, 292], 86, 34, 80, null, 11, 50);
      arc([s * 1352, -110], [s * 1252, 150], 40, 34, 34, null, 3); arc([s * 1252, 300], [s * 1140, 430], 30, 34, 34, null, 2);
      arc([s * 560, -640], [s * 410, -440], -46, 34, 34, null, 2);
      for (const y of [300, -240, -860]) arc([s * 1265, y], [s * 560, y], 0, -238, 30, 'laiton-vieux');
      /* corniches : sur les chapiteaux */
      const corniche = (x0, x1, y0, y1, z0, z1) => B({ type: 'socle', boite: [Math.min(s * x0, s * x1), y0, Math.max(s * x0, s * x1), y1], z0, z1, z: (z0 + z1) / 2, ep: z1 - z0, matiere: 'laiton' });
      corniche(1150, 1295, 296, 322, 44, 108); corniche(1232, 1384, -100, -74, 46, 106); corniche(528, 592, -438, -414, 46, 106);
      /* les tringles de la sonnerie montent entre les colonnes jusqu'aux marteaux des timbres */
      B({ type: 'arc', chemin: [[s * 1205, -1080], [s * 1205, 222]], l: 6, l2: 6, z: 34, ep: 8, matiere: 'acier' }); B({ type: 'vis', p: [s * 1205, -1080], r: 10, z: 42, ep: 8, matiere: 'laiton' });
      B({ type: 'arc', chemin: [[s * 1205, 222], [s * 884, 222]], l: 11, l2: 11, z: 34, ep: 8, matiere: 'acier' });
    }
    for (const [x, z, y0] of [[-216, -4, 352], [216, -4, 352], [0, 132, 420]]) B({ type: 'colonne', p: [x, z], y0, y1: 594, r: 13, z, ep: 26, style: 'tournee', matiere: 'laiton' });
    B({ type: 'socle', boite: [-300, 338, 300, 354], z0: -268, z1: -238, z: -253, ep: 30, matiere: 'laiton' }); // traverse arrière sous le planétaire
    /* consoles d'émail bleu étoilé dans les écoinçons de l'arche et aux pieds des colonnes d'angle, cernées de laiton */
    const etoile = (x, y, r, z) => { const c = []; for (let i = 0; i < 16; i++) { const a = i * TAU / 16, q = i % 2 ? r * 0.28 : i % 4 ? r * 0.55 : r; c.push([x - q * Math.sin(a), y + q * Math.cos(a)]); } B({ type: 'platine', contour: c, z, ep: 3, matiere: 'or' }); };
    const console_ = (A0, B0, C0, z) => { const g = [(A0[0] + B0[0] + C0[0]) / 3, (A0[1] + B0[1] + C0[1]) / 3], ech = (q, k) => [g[0] + (q[0] - g[0]) * k, g[1] + (q[1] - g[1]) * k];
      const hyp = []; for (let i = 0; i <= 8; i++) { const t = i / 8, m = ech([(B0[0] + C0[0]) / 2, (B0[1] + C0[1]) / 2], 0.25); hyp.push([(1 - t) * (1 - t) * B0[0] + 2 * t * (1 - t) * m[0] + t * t * C0[0], (1 - t) * (1 - t) * B0[1] + 2 * t * (1 - t) * m[1] + t * t * C0[1]]); }
      const c = [A0].concat(hyp);
      B({ type: 'platine', contour: c.map((q) => ech(q, 1.17)), z: z - 5, ep: 5, matiere: 'laiton' }); B({ type: 'platine', contour: c, z, ep: 4, matiere: 'email-nuit' });
      etoile(g[0] + (A0[0] - g[0]) * 0.3, g[1] + (A0[1] - g[1]) * 0.3, 28, z + 4);
      B({ type: 'vis', p: ech(c[9], 1.03), r: 10, z: z + 3, ep: 6, matiere: 'acier-bleui' }); };
    for (const s of [-1, 1]) { console_([s * 544, -484], [s * 544, -700], [s * 340, -484], 47); console_([s * 592, -1180], [s * 592, -1010], [s * 720, -1180], 47); console_([s * 1112, -1180], [s * 1112, -1000], [s * 980, -1180], 47); }
    /* ponts d'acier courts, en S ou en Y, posés sur les mobiles qu'ils tiennent : entre deux couches de roues, ils n'en rencontrent aucune */
    const A2 = new Map(arbres.map((a) => [a.id, a])), disques = [];
    for (const p of pieces) { const a = A2.get(p.arbre), f = p.forme || {}; if (a.monde !== 'z') continue;
      const R = p.type === 'came' ? Math.max.apply(null, f.contour) : p.dents ? p.module * (p.dents / 2 + 1.1) : (p.type === 'disque' && !['volet', 'mois', 'lune'].includes(f.genre)) || p.type === 'tambour' || p.type === 'cage' ? f.r : 0;
      if (R) disques.push({ x: a.p[0], y: a.p[1], R, z0: p.z - p.ep / 2, z1: p.z + p.ep / 2, ar: a.id }); }
    const cadr = [[0, 0, 425], [-620, -25, 148], [620, -25, 178], [-535, 255, 100], [535, 255, 100], [-455, -305, 106], [450, -305, 106], [-860, -240, 146], [860, -240, 152], [0, -530, 90]];
    const libre_ = (x, y, m) => !cadr.some((c) => Math.hypot(x - c[0], y - c[1]) < c[2] + m);
    const loin = (d, u, v) => { const dx = v[0] - u[0], dy = v[1] - u[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((d.x - u[0]) * dx + (d.y - u[1]) * dy) / l)); return Math.hypot(d.x - u[0] - t * dx, d.y - u[1] - t * dy); };
    const haut = (a) => Math.max(-999, ...disques.filter((d) => d.ar === a.id && d.z1 < 40).map((d) => (d.z0 + d.z1) / 2)) + 11;
    const taille = (a) => Math.max(0, ...disques.filter((d) => d.ar === a.id && d.z1 < 40).map((d) => d.R));
    const passe = (u, v, z, r) => !disques.some((d) => d.z0 < z + 3 && d.z1 > z - 3 && loin(d, u, v) < d.R + r + 0.5);
    /* un arbre peut recevoir un palier à la hauteur z : il y passe déjà, ou rien ne tourne entre son bout et z */
    const porte = (o, z) => o.z0 <= z && (o.z1 >= z - 1 || !disques.some((d) => d.ar !== o.id && d.z0 < z + 3 && d.z1 > o.z1 && Math.hypot(d.x - o.p[0], d.y - o.p[1]) < d.R + o.r + 1));
    const Z = arbres.filter((a) => a.monde === 'z' && !a.canon && a.p && a.z0 <= a.z1 && !a.mobile);
    const bons = Z.filter((a) => haut(a) > -250 && libre_(a.p[0], a.p[1], -24)).sort((u, v) => taille(v) + 1.5 * haut(v) - taille(u) - 1.5 * haut(u));
    const pris = new Set(); let nPonts = 0;
    for (const a of bons.concat(bons)) { if (nPonts >= 29 || (pris.has(a.id) && nPonts >= 26)) continue; const second = pris.has(a.id), u = a.p, z = haut(a);
      const d = (q) => Math.hypot(q[0] - u[0], q[1] - u[1]);
      const vois = Z.filter((o) => o !== a && !(second && pris.has(o.id)) && d(o.p) > 55 && d(o.p) < 250 && porte(o, z) && libre_(o.p[0], o.p[1], -30) && passe(u, o.p, z, 24)).sort((p, q) => (pris.has(p.id) - pris.has(q.id)) || d(p.p) - d(q.p)).slice(0, 2);
      let pied = null;
      for (let k = 0; k < 24 && !pied; k++) { const ang = (k * 7 % 24) * TAU / 24 + nPonts, L = 105 + (k % 3) * 20, q = [u[0] + L * Math.cos(ang), u[1] + L * Math.sin(ang)];
        if (libre_(q[0], q[1], 6) && passe(u, q, z, 24) && Math.abs(q[0]) < 1095 && !vois.some((o) => Math.hypot(o.p[0] - q[0], o.p[1] - q[1]) < 70)) pied = q; }
      if (!vois.length) continue;
      const br = (o) => ({ p: o.p, r: Math.max(23, o.r + 17), rubis: Math.max(9, o.r + 5), vis: 0 }), points = [br(a)].concat(vois.map(br)); let liens;
      const signe = nPonts % 2 ? 1 : -1;
      if (vois.length === 2 && passe(u, vois[1].p, z, 34)) { // en Y : trois bras courbes autour d'un moyeu
        const c = [(u[0] + vois[0].p[0] + vois[1].p[0]) / 3, (u[1] + vois[0].p[1] + vois[1].p[1]) / 3]; points.push({ p: c, r: 24, vis: 10 }); const n = points.length - 1; liens = [[n, 0, 20 * signe], [n, 1, 20 * signe], [n, 2, 20 * signe]];
      } else { points.length = 2; vois.length = 1; liens = [[0, 1, 30 * signe]]; if (pied) { points.push({ p: pied, r: 20, vis: 10 }); liens.push([0, 2, -28 * signe]); } } // en S
      for (const o of [a].concat(vois)) { pris.add(o.id); o.z1 = Math.max(o.z1, z + 3); }
      B({ type: 'pont', points, liens, z, ep: 6, matiere: 'acier', fini: 7 }); nPonts++; }
    /* au sommet : chaque train vif est tenu par un vrai pont à rubis, derrière ses roues, porté par deux colonnettes plantées dans l'arche ;
       sous les timbres, les trois pivots des marteaux ont leur cavalier ; sous la voûte, le remontoir et les ailettes pendent à l'arc */
    const AA = new Map(arbres.map((a) => [a.id, a]));
    const tenir = (ids, z, r, liens, matiere) => { const points = ids.map((id) => { if (typeof id !== 'string') return { p: id, r, vis: 10 }; const a = AA.get(id); a.z0 = Math.min(a.z0, z - 4); return { p: a.p, r, rubis: a.r + 5, vis: 0 }; });
      B({ type: 'pont', points, liens: liens || points.slice(1).map((_, i) => [i, i + 1, i % 2 ? -14 : 14]), z, ep: 6, matiere: matiere || 'acier', fini: 7 }); };
    for (const [c, sx] of [['g', -1], ['d', 1]]) {
      tenir(['vif-' + c, 'report-' + c + '-1', 'report-' + c + '-2', 'report-' + c + '-3', 'report-' + c + '-4', 'report-' + c, 'ailes-' + c], 39, 25);
      for (const [id, y0] of [['report-' + c + '-3', 292], ['report-' + c, 262]]) { const q = AA.get(id).p; B({ type: 'colonne', p: [q[0], 33], y0, y1: q[1] - 22, r: 10, z: 33, ep: 20, style: 'tournee', matiere: 'laiton' }); }
      const x = sx * 955; tenir([[x - sx * 34, 205], [x, 186], [x + sx * 30, 205], [x, 226]], 39, 17, [[0, 1, 6], [1, 2, 6], [1, 3, 0]], 'laiton'); }
    tenir([[-150, -446], 'remontoir-eg', 'bras-remontoir'], 44, 21);
    tenir([[150, -446], 'ailettes-a', 'ailettes'], 10, 21);
    for (const x of [-955, 955]) { B({ type: 'timbre', p: [x, 470], r: 92, z: 0, ep: 160, matiere: 'bronze' }); }
    for (const x of [-1, 1]) { const c = [[x * 724, -1182], [x * 724, -1125], [x * 800, -1092], [x * 880, -1110], [x * 960, -1092], [x * 978, -1125], [x * 978, -1182]];
      B({ type: 'platine', contour: c, trous: [{ p: [x * 780, -1142], r: 29 }, { p: [x * 852, -1150], r: 26 }, { p: [x * 924, -1142], r: 29 }], z: 36, ep: 8, matiere: 'laiton' }); }
    for (const [t, x, sx] of [['barillet', -390, -842], ['barillet-s', 390, 842]]) {
      B({ type: 'anneau', p: [x, -430], r: 34, r2: 22, z: 34, ep: 14, matiere: 'laiton' });
      arc([sx, -606], [x - 34 * Math.sign(x), -398], 0, 34, 4, 'acier');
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
