/* Microcosmes — « Au-delà des microscopes » : trois modèles dessinés en Canvas 2D autonome.
   MCAUDELA.creer('hydrogene'|'collision'|'tunnel') → { titre, texte, controles, regler(id,val), dessiner(ctx,largeur,hauteur,t_s), informations() }
   controles : [{ id, nom, type:'curseur'|'choix'|'bascule'|'bouton', min,max,pas,val, options? }]  ('bouton' : regler(id) sans valeur)
   MCAUDELA.TYPES = ['tunnel','hydrogene','collision'] */
(function (g) {
  'use strict';
  var TAU = Math.PI * 2, clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var rng = function (s) { s = s >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  function fond(ctx, W, H, c1, c2) { var gr = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7); gr.addColorStop(0, c1); gr.addColorStop(1, c2); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
  function barre(ctx, W, H, txt, px) { ctx.strokeStyle = ctx.fillStyle = 'rgba(230,236,240,.9)'; ctx.lineWidth = 2; var y = H - 22; ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(18 + px, y); ctx.moveTo(18, y - 5); ctx.lineTo(18, y + 5); ctx.moveTo(18 + px, y - 5); ctx.lineTo(18 + px, y + 5); ctx.stroke(); ctx.font = '13px ui-sans-serif,system-ui'; ctx.fillText(txt, 24 + px, y + 4); }

  /* ---------- hydrogène : |ψ|² échantillonné par rejet ---------- */
  var ORB = [
    { id: '1s', nom: '1s', n: 1, l: 0, ang: function () { return 1; } },
    { id: '2s', nom: '2s', n: 2, l: 0, ang: function () { return 1; } },
    { id: '2pz', nom: '2p (z)', n: 2, l: 1, ang: function (x, y, z, r) { return z / r; } },
    { id: '2px', nom: '2p (x)', n: 2, l: 1, ang: function (x, y, z, r) { return x / r; } },
    { id: '3s', nom: '3s', n: 3, l: 0, ang: function () { return 1; } },
    { id: '3dz2', nom: '3d (z²)', n: 3, l: 2, ang: function (x, y, z, r) { var c = z / r; return 3 * c * c - 1; } },
    { id: '3dxz', nom: '3d (xz)', n: 3, l: 2, ang: function (x, y, z, r) { return 3 * x * z / (r * r); } },
    { id: '4fz3', nom: '4f (z³)', n: 4, l: 3, ang: function (x, y, z, r) { var c = z / r; return 5 * c * c * c - 3 * c; } }
  ];
  function lag(k, a, x) { if (k === 0) return 1; if (k === 1) return 1 + a - x; var l0 = 1, l1 = 1 + a - x, l2; for (var i = 1; i < k; i++) { l2 = ((2 * i + 1 + a - x) * l1 - (i + a) * l0) / (i + 1); l0 = l1; l1 = l2; } return l1; }
  function psi(o, x, y, z) { var r = Math.sqrt(x * x + y * y + z * z) + 1e-9, rho = 2 * r / o.n, R = Math.exp(-rho / 2) * Math.pow(rho, o.l) * lag(o.n - o.l - 1, 2 * o.l + 1, rho); return R * o.ang(x, y, z, r); }
  function hydrogene() {
    var st = { orb: '1s', angle: 0.6, tourne: true, nb: 4500, pts: null, tilt: 0.35, taille: 1 }, r = rng(11);
    function echantillonner() {
      var o = ORB.filter(function (q) { return q.id === st.orb; })[0], B = o.n * o.n * 2.2 + 3, max = 0, i, x, y, z, v, pts = [];
      for (i = 0; i < 20000; i++) { v = psi(o, (r() * 2 - 1) * B, (r() * 2 - 1) * B, (r() * 2 - 1) * B); v *= v; if (v > max) max = v; }
      var guard = 0; while (pts.length < 9000 && guard++ < 4000000) { x = (r() * 2 - 1) * B; y = (r() * 2 - 1) * B; z = (r() * 2 - 1) * B; v = psi(o, x, y, z); if (v * v > max * r()) pts.push([x, y, z, v > 0 ? 1 : -1]); }
      st.pts = pts; st.B = B;
    }
    echantillonner();
    var G = { titre: 'L\'atome d\'hydrogène', texte: 'Un seul électron autour d\'un proton. On ne peut pas dire où il est : chaque point est un endroit où on pourrait le trouver. Plus il y a de points, plus il y a de chances.',
      controles: [{ id: 'orbitale', nom: 'Forme du nuage', type: 'choix', options: ORB.map(function (q) { return { v: q.id, nom: q.nom }; }), val: '1s' },
        { id: 'points', nom: 'Nombre de points', type: 'curseur', min: 500, max: 9000, pas: 100, val: 4500 }, { id: 'rotation', nom: 'Tourner', type: 'curseur', min: 0, max: 360, pas: 1, val: 35 }, { id: 'tourne', nom: 'Tourne tout seul', type: 'bascule', val: true }],
      regler: function (id, v) { if (id === 'orbitale') { st.orb = v; echantillonner(); } else if (id === 'points') st.nb = v; else if (id === 'rotation') { st.angle = v * Math.PI / 180; st.tourne = false; } else if (id === 'tourne') st.tourne = !!v; },
      informations: function () { var o = ORB.filter(function (q) { return q.id === st.orb; })[0]; return { titre: 'Orbitale ' + o.nom, texte: 'Rayon de Bohr : 0,053 nm. Cette forme est un résultat du calcul quantique (équation de Schrödinger) ; ce n\'est pas une photo. Les deux couleurs d\'un même nuage montrent le signe de l\'onde.', echelle: 'barre : 0,5 nm' }; },
      dessiner: function (ctx, W, H, t) {
        fond(ctx, W, H, '#10182a', '#04060c'); if (st.tourne) st.angle = t * 0.35;
        var s = Math.min(W, H) * 0.46 / st.B, ca = Math.cos(st.angle), sa = Math.sin(st.angle), ct = Math.cos(st.tilt), stt = Math.sin(st.tilt), n = Math.min(st.nb, st.pts.length), i, p, x, y, z, X, Y, D;
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < n; i++) { p = st.pts[i]; x = p[0] * ca + p[1] * sa; z = -p[0] * sa + p[1] * ca; y = -(p[2] * ct + z * stt); D = z * ct - p[2] * stt; X = W / 2 + x * s; Y = H / 2 + y * s; var a = 0.35 + 0.35 * clamp(D / st.B, -1, 1); ctx.fillStyle = p[3] > 0 ? 'rgba(255,170,90,' + a + ')' : 'rgba(110,170,255,' + a + ')'; ctx.fillRect(X, Y, 1.8, 1.8); }
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(W / 2, H / 2, 2.5, 0, TAU); ctx.fill();
        barre(ctx, W, H, '0,5 nm', 0.5 / 0.0529 * s);
      } };
    return G;
  }

  /* ---------- collision : coupe transversale d'un détecteur (champ magnétique 3,8 T) ---------- */
  function collision() {
    var st = { ev: 0, B: 3.8, couches: [true, true, true, true], t0: 0, graine: 5, tr: null, dep: null }, R = { traj: 1.1, ecal: 1.5, hcal: 2.6, mu: 3.8 }; // rayons (m)
    function gen() {
      var r = rng(st.graine * 977 + st.ev * 31), tr = [], dep = [], i;
      function charge(pT, phi, q, type) { tr.push({ pT: pT, phi: phi, q: q, type: type || 'h' }); }
      if (st.ev === 1) { var base = r() * TAU; [[45, 1], [38, -1], [22, 1], [14, -1]].forEach(function (p, k) { charge(p[0], base + [0.2, 1.4, 3.6, 4.3][k] + r() * 0.2, p[1], k < 2 ? 'mu' : 'e'); }); for (i = 0; i < 14; i++) charge(0.8 + r() * 3, r() * TAU, r() < .5 ? 1 : -1); }
      else if (st.ev === 2) { var a = r() * TAU; tr.push({ pT: 60, phi: a, q: 0, type: 'g' }); tr.push({ pT: 58, phi: a + Math.PI + (r() - .5) * 0.3, q: 0, type: 'g' }); for (i = 0; i < 16; i++) charge(0.6 + r() * 2.5, r() * TAU, r() < .5 ? 1 : -1); }
      else if (st.ev === 3) { for (i = 0; i < 110; i++) charge(0.4 + Math.pow(r(), 2.2) * 6, r() * TAU, r() < .5 ? 1 : -1); for (i = 0; i < 25; i++) tr.push({ pT: 1 + r() * 4, phi: r() * TAU, q: 0, type: r() < .6 ? 'g' : 'n' }); }
      else { var j = r() * TAU; for (i = 0; i < 26; i++) charge(1 + Math.pow(r(), 1.6) * 30, (i < 13 ? j : j + Math.PI) + (r() - .5) * 0.5, r() < .5 ? 1 : -1, r() < .1 ? 'mu' : 'h'); for (i = 0; i < 10; i++) charge(0.6 + r() * 2, r() * TAU, r() < .5 ? 1 : -1); for (i = 0; i < 8; i++) tr.push({ pT: 2 + r() * 8, phi: j + (r() < .5 ? 0 : Math.PI) + (r() - .5) * 0.5, q: 0, type: r() < .6 ? 'g' : 'n' }); }
      st.tr = tr;
    }
    gen();
    function point(p, s, B) { // position le long de la trace à la distance transversale s (m) ; renvoie [x,y] ou arrêt
      if (!p.q || B < 0.05) return [Math.cos(p.phi) * s, Math.sin(p.phi) * s];
      var Rm = p.pT / (0.3 * B); if (2 * Rm < s) return null; var a = 2 * Math.asin(clamp(s / (2 * Rm), -1, 1)), d = -p.q * a / 2 * 2; // courbure signée
      var ang = p.phi + (p.q > 0 ? -1 : 1) * a / 2; return [Math.cos(ang) * s, Math.sin(ang) * s];
    }
    var G = { titre: 'La plus grande loupe du monde', texte: 'Ce n\'est pas un microscope : c\'est un détecteur. Deux protons se rencontrent presque à la vitesse de la lumière ; ce qui en sort laisse des traces. Courbe = particule chargée dans l\'aimant ; trait droit = particule neutre.',
      controles: [{ id: 'evenement', nom: 'Collision', type: 'choix', options: [{ v: 0, nom: 'Ordinaire (deux jets)' }, { v: 1, nom: 'Quatre leptons (piste du Higgs)' }, { v: 2, nom: 'Deux photons' }, { v: 3, nom: 'Ions lourds (plomb)' }], val: 0 },
        { id: 'champ', nom: 'Aimant (teslas)', type: 'curseur', min: 0, max: 3.8, pas: 0.1, val: 3.8 }, { id: 'ecal', nom: 'Calorimètre à lumière', type: 'bascule', val: true }, { id: 'hcal', nom: 'Calorimètre lourd', type: 'bascule', val: true }, { id: 'muons', nom: 'Chambres à muons', type: 'bascule', val: true }, { id: 'nouvel', nom: 'Une autre collision', type: 'bouton' }],
      regler: function (id, v) { if (id === 'evenement') { st.ev = +v; st.t0 = -1; gen(); } else if (id === 'champ') st.B = v; else if (id === 'ecal') st.couches[1] = !!v; else if (id === 'hcal') st.couches[2] = !!v; else if (id === 'muons') st.couches[3] = !!v; else if (id === 'nouvel') { st.graine++; st.t0 = -1; gen(); } },
      informations: function () { return { titre: 'Un événement', texte: 'Trajectographe au silicium (courbure → énergie), calorimètres (la particule s\'arrête et dépose son énergie : les barres), chambres à muons (les seuls à traverser tout). C\'est une reconstitution schématique, d\'après le principe des détecteurs du LHC.', echelle: 'rayon total du détecteur : environ 7 m' }; },
      dessiner: function (ctx, W, H, t) {
        if (st.t0 < 0) st.t0 = t; var prog = clamp((t - st.t0) / 1.3, 0, 1), cx = W / 2, cy = H / 2, s = Math.min(W, H) * 0.47 / R.mu;
        fond(ctx, W, H, '#12161c', '#06080b');
        function anneau(r1, r2, col, on) { if (!on) return; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, r2 * s, 0, TAU); ctx.arc(cx, cy, r1 * s, 0, TAU, true); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r2 * s, 0, TAU); ctx.stroke(); }
        anneau(2.9, R.mu, 'rgba(70,90,120,.35)', st.couches[3]); anneau(1.8, 2.9, 'rgba(120,80,60,.35)', st.couches[2]); anneau(1.2, 1.8, 'rgba(90,140,110,.35)', st.couches[1]); anneau(0.1, 1.1, 'rgba(90,100,130,.22)', st.couches[0]);
        for (var i = 0; i < 36; i++) { var a = i / 36 * TAU; if (st.couches[1]) { ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 1.2 * s, cy + Math.sin(a) * 1.2 * s); ctx.lineTo(cx + Math.cos(a) * 1.8 * s, cy + Math.sin(a) * 1.8 * s); ctx.stroke(); } }
        var Rm = [R.ecal, R.hcal, R.mu];
        st.tr.forEach(function (p) {
          var rmax = p.type === 'mu' ? R.mu : p.type === 'e' || p.type === 'g' ? 1.5 : p.type === 'n' ? 2.4 : 2.1, dmax = rmax * prog, ok = true, last = null, k, pt, step = 0.05;
          ctx.strokeStyle = p.type === 'g' ? 'rgba(255,230,90,.9)' : p.type === 'n' ? 'rgba(200,200,200,.5)' : p.type === 'mu' ? 'rgba(255,90,90,.95)' : p.type === 'e' ? 'rgba(120,255,140,.95)' : 'rgba(150,200,255,.75)'; ctx.lineWidth = p.pT > 10 ? 2.2 : 1.1;
          ctx.setLineDash(p.q === 0 ? [5, 4] : []); ctx.beginPath(); ctx.moveTo(cx, cy);
          for (k = step; k <= dmax; k += step) { pt = point(p, k, st.B); if (!pt) { ok = false; break; } last = pt; ctx.lineTo(cx + pt[0] * s, cy + pt[1] * s); }
          ctx.stroke(); ctx.setLineDash([]);
          if (last && prog > 0.5 && p.pT > 2 && k >= rmax - 0.01) { var calR = p.type === 'n' ? 2.2 : 1.55, bar = clamp(p.pT / 6, 0.15, 1.6), ang = Math.atan2(last[1], last[0]); if ((st.couches[1] && calR < 2) || (st.couches[2] && calR > 2)) { ctx.fillStyle = calR < 2 ? 'rgba(90,230,140,.85)' : 'rgba(255,150,80,.85)'; ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.fillRect(calR * s, -3, bar * 0.55 * s, 6); ctx.restore(); } }
        });
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, TAU); ctx.fill();
        barre(ctx, W, H, '1 m', 1 * s);
      } };
    return G;
  }

  /* ---------- microscope à effet tunnel : une pointe effleure la surface, le courant dessine les atomes ---------- */
  function tunnel() {
    var st = { mat: 'graphite', V: 0.3, d: 0.5, ligne: 0, N: 72, img: null, vit: 22, t0: 0, bruit: rng(3) }, N = 72;
    var MAT = { graphite: { a: 0.246, nom: 'Graphite', texte: 'Du graphite : des feuillets d\'atomes de carbone en nid d\'abeille. La pointe ne « voit » qu\'un atome sur deux.', tri: true }, or: { a: 0.288, nom: 'Or (111)', texte: 'Une surface d\'or : les atomes forment un réseau en triangles, tous visibles.', tri: false } };
    var cv = null, cx2 = null, data = null;
    function hauteur(x, y, m) { // x,y en nm ; somme de gaussiennes autour des sites du réseau
      var a = MAT[m].a, h = 0, j, i, ax, ay, w = a * 0.22;
      if (m === 'graphite') { var b = a / Math.sqrt(3); /* sites β : réseau triangulaire de pas a */ }
      var pas = a; var ry = pas * Math.sqrt(3) / 2; var jj = Math.round(y / ry);
      for (j = jj - 1; j <= jj + 1; j++) { var off = (j & 1) ? pas / 2 : 0, ii = Math.round((x - off) / pas); for (i = ii - 1; i <= ii + 1; i++) { ax = i * pas + off; ay = j * ry; var d2 = (x - ax) * (x - ax) + (y - ay) * (y - ay); h += Math.exp(-d2 / (2 * w * w)); } }
      return h;
    }
    function init() { cv = document.createElement('canvas'); cv.width = cv.height = N; cx2 = cv.getContext('2d'); st.ligne = 0; data = new Float32Array(N * N); st.img = cx2.createImageData(N, N); }
    function ligneCalc(j) {
      var F = 1.5, m = st.mat, kappa = 10, d = 0.3 + st.d * 0.9, gain = clamp(st.V * 3, 0.3, 2.5);
      for (var i = 0; i < N; i++) { var x = i / N * F, y = j / N * F, h = hauteur(x, y, m); var I = Math.exp(-2 * kappa * (d - 0.1 * h * gain)); I *= (1 + (st.bruit() - .5) * 0.06); data[j * N + i] = I; }
    }
    function peindre() {
      var mx = 1e-9, mn = 1e9, k, p = st.img.data; for (k = 0; k < N * st.ligne; k++) { if (data[k] > mx) mx = data[k]; if (data[k] < mn) mn = data[k]; }
      for (k = 0; k < N * N; k++) { var v = k < N * st.ligne ? (data[k] - mn) / (mx - mn + 1e-12) : 0.05; var c = clamp(v, 0, 1); p[4 * k] = 40 + 215 * c; p[4 * k + 1] = 20 + 150 * c * c; p[4 * k + 2] = 10 + 60 * c * c * c; p[4 * k + 3] = 255; }
      cx2.putImageData(st.img, 0, 0);
    }
    init();
    var G = { titre: 'Voir les atomes', texte: 'Une pointe d\'une finesse extrême, presque un seul atome au bout, passe au-dessus d\'une surface sans la toucher. Un tout petit courant « saute » entre les deux, et il change énormément quand la distance change : on en tire une image des atomes.',
      controles: [{ id: 'materiau', nom: 'Surface', type: 'choix', options: [{ v: 'graphite', nom: 'Graphite' }, { v: 'or', nom: 'Or' }], val: 'graphite' }, { id: 'distance', nom: 'Distance de la pointe', type: 'curseur', min: 0, max: 1, pas: 0.01, val: 0.5 },
        { id: 'tension', nom: 'Tension (volts)', type: 'curseur', min: 0.05, max: 1, pas: 0.01, val: 0.3 }, { id: 'balayage', nom: 'Refaire un balayage', type: 'bouton' }],
      regler: function (id, v) { if (id === 'materiau') { st.mat = v; st.ligne = 0; } else if (id === 'distance') { st.d = v; } else if (id === 'tension') { st.V = v; } else if (id === 'balayage') st.ligne = 0; },
      informations: function () { var m = MAT[st.mat]; return { titre: 'Microscope à effet tunnel · ' + m.nom, texte: m.texte + ' Trop loin : plus de courant. Trop près : la pointe touche (ici, tu ne risques rien). Ce n\'est pas de la lumière : le courant d\'électrons passe à travers le vide, un effet que seule la physique quantique explique.', echelle: 'image : 1,5 nm de côté' }; },
      dessiner: function (ctx, W, H, t) {
        fond(ctx, W, H, '#1a1410', '#060403');
        if (st.t0 === 0) st.t0 = t; var avance = (t - (G._tp || t)) * st.vit; G._tp = t; G._acc = (G._acc || 0) + avance; while (G._acc >= 1 && st.ligne < N) { ligneCalc(st.ligne); st.ligne++; G._acc -= 1; if (st.ligne >= N) break; } if (st.ligne >= N) G._acc = 0;
        peindre(); var S = Math.min(W, H) * 0.78, x0 = (W - S) / 2, y0 = (H - S) / 2 - 8;
        ctx.imageSmoothingEnabled = true; ctx.drawImage(cv, x0, y0, S, S); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.strokeRect(x0, y0, S, S);
        if (st.ligne < N) { var yy = y0 + st.ligne / N * S; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 + S, yy); ctx.stroke(); var px = x0 + ((t * 9) % 1) * S; ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.moveTo(px - 6, yy - 20); ctx.lineTo(px + 6, yy - 20); ctx.lineTo(px, yy - 2); ctx.closePath(); ctx.fill(); }
        // courant en fonction de la distance (échelle log)
        var gx = x0, gy = y0 + S + 8, gw = S, gh = 38; ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.moveTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.stroke(); ctx.strokeStyle = 'rgba(255,190,110,.9)'; ctx.beginPath();
        for (var i = 0; i <= 40; i++) { var d = i / 40, I = Math.exp(-2 * 10 * (0.3 + d * 0.9 - 0.3)), X = gx + d * gw, Y = gy + gh - I * gh * 0.95; if (!i) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); } ctx.stroke();
        ctx.fillStyle = '#ffd9a0'; ctx.beginPath(); ctx.arc(gx + st.d * gw, gy + gh - Math.exp(-20 * 0.9 * st.d) * gh * 0.95, 4, 0, TAU); ctx.fill(); ctx.font = '12px ui-sans-serif,system-ui'; ctx.fillStyle = 'rgba(230,236,240,.8)'; ctx.fillText('courant ↓ quand la pointe s\'éloigne', gx, gy + gh + 14);
      } };
    return G;
  }

  var API = { TYPES: ['tunnel', 'hydrogene', 'collision'], creer: function (type) { return { hydrogene: hydrogene, collision: collision, tunnel: tunnel }[type](); } };
  g.MCAUDELA = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
