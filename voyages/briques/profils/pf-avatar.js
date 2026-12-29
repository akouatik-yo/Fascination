/* Voyages · profils — les portraits des visiteurs.
   Un portrait = des pièces peintes détourées (images/av/<id>.webp) assemblées sur un fond : tête, habit, coiffe, accessoire.
   Chaque pièce se pose par ses points d'ancrage (yeux, front, nez, lèvre, creux du col).
   API : PF.avatar.peindre(canvas, avatar) · PF.avatar.image(avatar, taille) → canvas (promesse .pret) · defaut() · hasard(graine) · normaliser(a). */
(function () {
  'use strict';
  const PF = (window.PF = window.PF || {});
  const BASE = (function () { try { return new URL('.', document.currentScript.src).href; } catch (e) { return '../briques/profils/'; } })();

  /* ---------- catalogue ---------- */
  const PIECES = {
    tete: ['t-fille', 't-garcon', 't-dame', 't-papi', 't-homme', 't-mamie', 't-ado', 't-rousse', 't-hibou', 't-renard', 't-chat', 't-grenouille', 't-scaphandre', 't-theiere', 't-galet', 't-ampoule'],
    coiffe: [null, 'c-haut', 'c-explo', 'c-bonnet', 'c-sorciere', 'c-champi', 'c-pompier', 'c-perruque', 'c-canotier'],
    lunettes: [null, 'l-rondes', 'l-monocle', 'l-aviateur', 'l-loupe', 'l-etoiles', 'l-moustache', 'l-masque', 'l-nez'],
    habit: ['h-redingote', 'h-blouse', 'h-mariniere', 'h-explo', 'h-scaphandre', 'h-magicien', 'h-salopette', 'h-pull'],
    cadre: ['k-rocaille', 'k-fleurs', 'k-rococo', 'k-sculpte', 'k-noir', 'k-ronce'],
    fond: ['f-velours', 'f-nuit', 'f-aube', 'f-tapisserie', 'f-bibliotheque', 'f-mer'],
  };
  const NOMS = {
    't-fille': 'Petite curieuse', 't-garcon': 'Jeune explorateur', 't-dame': 'Dame malicieuse', 't-papi': 'Vieux savant', 't-homme': 'Voyageur', 't-mamie': 'Grand-mère pétillante', 't-ado': 'Apprenti rêveur', 't-rousse': 'Demoiselle rousse',
    't-hibou': 'Hibou', 't-renard': 'Renard', 't-chat': 'Chat noir', 't-grenouille': 'Grenouille', 't-scaphandre': 'Scaphandre', 't-theiere': 'Théière', 't-galet': 'Galet', 't-ampoule': 'Ampoule',
    'c-haut': 'Haut-de-forme', 'c-explo': 'Casque de brousse', 'c-bonnet': 'Bonnet à pompon', 'c-sorciere': 'Chapeau pointu', 'c-champi': 'Couronne de champignons', 'c-pompier': 'Casque de pompier', 'c-perruque': 'Perruque poudrée', 'c-canotier': 'Canotier et souris',
    'l-rondes': 'Lunettes rondes', 'l-monocle': 'Monocle', 'l-aviateur': 'Lunettes d’aviateur', 'l-loupe': 'Loupe d’horloger', 'l-etoiles': 'Lunettes étoiles', 'l-moustache': 'Moustache', 'l-masque': 'Masque de carnaval', 'l-nez': 'Nez de clown',
    'h-redingote': 'Redingote', 'h-blouse': 'Blouse de savant', 'h-mariniere': 'Marinière', 'h-explo': 'Manteau d’explorateur', 'h-scaphandre': 'Collerette de cuivre', 'h-magicien': 'Cape de magicien', 'h-salopette': 'Salopette', 'h-pull': 'Gros pull',
    'k-rocaille': 'Or rocaille', 'k-fleurs': 'Or fleuri', 'k-rococo': 'Or rococo', 'k-sculpte': 'Bois sculpté', 'k-noir': 'Ébène', 'k-ronce': 'Ronce de noyer',
    'f-velours': 'Velours', 'f-nuit': 'Nuit étoilée', 'f-aube': 'Ciel d’aube', 'f-tapisserie': 'Tapisserie', 'f-bibliotheque': 'Bibliothèque', 'f-mer': 'Fond de la mer',
  };
  /* ouverture intérieure de chaque cadre (x, y, l, h en fraction de l'image) et proportions de l'image */
  const CADRES = {
    'k-rocaille': { l: 383, h: 525, o: [0.235, 0.269, 0.538, 0.558] },
    'k-fleurs': { l: 392, h: 407, o: [0.184, 0.197, 0.625, 0.612] },
    'k-rococo': { l: 421, h: 449, o: [0.226, 0.265, 0.551, 0.501] },
    'k-sculpte': { l: 385, h: 467, o: [0.226, 0.180, 0.540, 0.627] },
    'k-noir': { l: 377, h: 404, o: [0.207, 0.181, 0.591, 0.636] },
    'k-ronce': { l: 398, h: 408, o: [0.201, 0.203, 0.593, 0.591] },
  };
  /* teintes : le fond change de couleur ; l'habit et la coiffe sont décalés en couleur, la matière peinte reste */
  const DECALE = [null, 'hue-rotate(35deg)', 'hue-rotate(90deg) saturate(.85)', 'hue-rotate(165deg) saturate(.8)', 'hue-rotate(215deg) saturate(.9)', 'hue-rotate(285deg) saturate(.85)', 'saturate(.28) brightness(1.04)', 'saturate(.85) brightness(.66) contrast(1.08)'];
  const TEINTES = {
    habit: DECALE, coiffe: DECALE,
    fond: [null, '#6a1f2c', '#17514c', '#1f2f66', '#4a2560', '#7a4a14', '#33404a', '#8a3f52'],
  };


  /* points d'ancrage des pièces peintes (images/av/pieces.json, réglés à l'œil avec codex/images/pieces.py) :
     têtes : yeux, front [y, largeur], nez et lèvre (en écarts d'yeux sous les yeux) ; coiffes [ligne du bord, largeur utile] ;
     accessoires : où les poser et à quelle échelle ; habits : creux du col, descente de la tête, col à deux faces (dos). */
  const P = {"tetes":{"t-fille":{"yeux":[[118,204],[245,199]],"front":[118,312],"nez":0.55,"levre":0.8},"t-garcon":{"yeux":[[106,203],[222,203]],"front":[108,290],"nez":0.55,"levre":0.8},"t-dame":{"yeux":[[158,198],[273,208]],"front":[112,300],"nez":0.55,"levre":0.8},"t-papi":{"yeux":[[127,185],[244,181]],"front":[95,312],"nez":0.55,"levre":0.8},"t-homme":{"yeux":[[113,193],[243,193]],"front":[108,292],"nez":0.55,"levre":0.8},"t-mamie":{"yeux":[[140,199],[262,191]],"front":[108,318],"nez":0.55,"levre":0.8},"t-ado":{"yeux":[[115,214],[241,208]],"front":[112,300],"nez":0.55,"levre":0.8},"t-rousse":{"yeux":[[121,212],[241,209]],"front":[118,306],"nez":0.55,"levre":0.8},"t-hibou":{"yeux":[[114,161],[247,161]],"front":[92,245],"nez":0.45,"levre":0.75},"t-renard":{"yeux":[[127,177],[238,177]],"front":[98,215],"nez":0.45,"levre":0.75},"t-chat":{"yeux":[[108,163],[233,166]],"front":[92,215],"nez":0.4,"levre":0.7},"t-grenouille":{"yeux":[[64,46],[266,45]],"front":[-4,215],"nez":0.12,"levre":0.37},"t-scaphandre":{"yeux":[[126,187],[206,187]],"front":[40,190],"nez":0.4,"levre":0.85,"ecart":96},"t-theiere":{"yeux":[[156,200],[261,200]],"front":[92,175],"nez":0.36,"levre":0.5},"t-galet":{"yeux":[[124,106],[231,106]],"front":[46,262],"nez":0.5,"levre":0.78},"t-ampoule":{"yeux":[[105,109],[176,109]],"front":[48,235],"nez":0.4,"levre":0.95}},"coiffes":{"c-haut":[0.9,0.72],"c-explo":[0.88,0.8],"c-bonnet":[0.93,0.97],"c-sorciere":[0.88,0.66],"c-champi":[0.7,0.86],"c-pompier":[0.88,0.8],"c-perruque":[0.3,0.72],"c-canotier":[0.88,0.66]},"visages":{"l-rondes":{"sur":"yeux","c":[0.515,0.5],"e":0.51},"l-monocle":{"sur":"oeil","c":[0.4,0.3],"e":0.8},"l-aviateur":{"sur":"yeux","c":[0.5,0.52],"e":0.46},"l-loupe":{"sur":"front","c":[0.5,0.3],"l":1.0},"l-etoiles":{"sur":"yeux","c":[0.49,0.5],"e":0.47},"l-moustache":{"sur":"levre","c":[0.5,0.42],"l":1.35},"l-masque":{"sur":"yeux","c":[0.5,0.62],"e":0.42},"l-nez":{"sur":"nez","c":[0.5,0.5],"l":0.52}},"habits":{"h-redingote":{"descente":34,"creux":[0.5,0.1,0.38,0.22],"dos":false},"h-blouse":{"descente":34,"creux":[0.5,0.1,0.4,0.22],"dos":false},"h-mariniere":{"descente":34,"creux":[0.5,0.08,0.4,0.18],"dos":false},"h-explo":{"descente":34,"creux":[0.5,0.1,0.38,0.22],"dos":false},"h-scaphandre":{"descente":50,"creux":[0.5,0.1,0.5,0.19],"dos":true},"h-magicien":{"descente":52,"creux":[0.5,0.18,0.46,0.4],"dos":true},"h-salopette":{"descente":34,"creux":[0.5,0.1,0.38,0.22],"dos":false},"h-pull":{"descente":38,"creux":[0.5,0.1,0.46,0.18],"dos":true}},"gabarit":{"taille":1024,"echelleTete":1.08,"basTete":770,"hautHabit":716,"echelleHabit":1.98}};

  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const hex = (a) => '#' + a.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const clair = (c, t) => mix(c, '#fff4d8', t);
  const sombre = (c, t) => mix(c, '#1a0a10', t);

  /* ---------- chargement des pièces ---------- */
  const charge = (src) => new Promise((ok) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const images = new Map();
  const piece = (id) => { if (!images.has(id)) images.set(id, charge(BASE + 'images/' + 'av/' + id + '.webp')); return images.get(id); };
  /* les fonds peints (images/fonds/<id>.webp) ; le dessin ci-dessous ne sert que si le fichier manque */
  const fondsPeints = new Map();
  const fondPeint = (id) => { if (!fondsPeints.has(id)) fondsPeints.set(id, charge(BASE + 'images/' + 'fonds/' + id + '.webp')); return fondsPeints.get(id); };
  /* un fond dans le carré (x, y, côté) : peint, et reteinté en gardant ses lumières */
  function poserFond(x, id, teinte, img, px, py, cote) {
    const couleur = TEINTES.fond[teinte];
    if (!img) { x.save(); x.translate(px, py); x.scale(cote / 1024, cote / 1024); fond(x, id, couleur); x.restore(); return; }
    x.drawImage(img, px, py, cote, cote);
    if (couleur) { x.save(); x.globalCompositeOperation = 'color'; x.globalAlpha = 0.85; x.fillStyle = couleur; x.fillRect(px, py, cote, cote); x.restore(); }
  }
  async function vignetteFond(toile, id, teinte) {
    const im = await fondPeint(id), x = toile.getContext('2d'), c = Math.max(toile.width, toile.height);
    x.clearRect(0, 0, toile.width, toile.height); poserFond(x, id, teinte || 0, im, (toile.width - c) / 2, (toile.height - c) / 2, c);
  }

  /* ---------- le fond peint et la patine ---------- */
  const alea = (g) => { let a = g >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const FONDS = {
    'f-velours': '#7a2230', 'f-nuit': '#1b2458', 'f-aube': '#c07856', 'f-tapisserie': '#1f5a50', 'f-bibliotheque': '#4a2a1a', 'f-mer': '#12506a',
  };
  // x est dans le repère du gabarit (1024×1024, débordant au besoin)
  function fond(x, id, couleur) {
    const c = couleur || FONDS[id] || FONDS['f-velours'], h = alea(id.length * 97 + id.charCodeAt(2));
    const g = x.createRadialGradient(440, 330, 40, 512, 480, 720);
    g.addColorStop(0, clair(c, 0.3)); g.addColorStop(0.45, c); g.addColorStop(1, sombre(c, 0.7));
    x.fillStyle = g; x.fillRect(-200, -200, 1424, 1424);
    if (id === 'f-velours') { for (let i = -100; i < 1150; i += 130) { const pli = x.createLinearGradient(i, 0, i + 130, 0); pli.addColorStop(0, 'rgba(0,0,0,.28)'); pli.addColorStop(0.45, 'rgba(255,220,190,.09)'); pli.addColorStop(1, 'rgba(0,0,0,.28)'); x.fillStyle = pli; x.fillRect(i, -100, 130, 1224); } }
    else if (id === 'f-nuit') { for (let i = 0; i < 90; i++) { const a = h() * 1024, b = h() * 800, r = 1.5 + h() * h() * 7; x.fillStyle = `rgba(255,236,180,${0.25 + h() * 0.7})`; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } x.fillStyle = 'rgba(255,238,196,.9)'; x.beginPath(); x.arc(790, 220, 60, Math.PI * 0.28, Math.PI * 1.42); x.bezierCurveTo(748, 188, 772, 262, 826, 266); x.closePath(); x.fill(); }
    else if (id === 'f-aube') { for (let i = 0; i < 26; i++) { const a = h() * 1024, b = 120 + h() * 700; const q = x.createRadialGradient(a, b, 0, a, b, 90 + h() * 90); q.addColorStop(0, `rgba(255,226,190,${0.1 + h() * 0.2})`); q.addColorStop(1, 'rgba(255,226,190,0)'); x.fillStyle = q; x.save(); x.translate(a, b); x.scale(1.8, 0.55); x.translate(-a, -b); x.beginPath(); x.arc(a, b, 180, 0, 7); x.fill(); x.restore(); } }
    else if (id === 'f-tapisserie') { x.strokeStyle = 'rgba(230,190,100,.22)'; x.lineWidth = 5; for (let j = 0; j < 9; j++) for (let i = -1; i < 8; i++) { const a = i * 150 + (j % 2) * 75, b = j * 130; x.beginPath(); x.moveTo(a, b - 46); x.quadraticCurveTo(a + 46, b, a, b + 46); x.quadraticCurveTo(a - 46, b, a, b - 46); x.moveTo(a, b - 22); x.lineTo(a, b + 22); x.stroke(); x.fillStyle = 'rgba(230,190,100,.25)'; x.beginPath(); x.arc(a + 75, b + 65, 7, 0, 7); x.fill(); } }
    else if (id === 'f-bibliotheque') { const cs = ['#7a2a2a', '#2a5a4a', '#2a3a6a', '#8a6a2a', '#5a2a5a', '#3a2a1a']; for (let j = 0; j < 5; j++) { const bas = 150 + j * 210; let a = -60; while (a < 1100) { const l = 26 + h() * 36, ht = 130 + h() * 55; x.fillStyle = cs[(h() * cs.length) | 0]; x.fillRect(a, bas - ht, l, ht); x.fillStyle = 'rgba(230,190,100,.55)'; x.fillRect(a + 3, bas - ht + 18, l - 6, 5); x.fillRect(a + 3, bas - 30, l - 6, 5); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(a + l - 5, bas - ht, 5, ht); a += l + 2; } x.fillStyle = '#2a180c'; x.fillRect(-100, bas, 1224, 22); } x.fillStyle = 'rgba(16,6,4,.45)'; x.fillRect(-200, -200, 1424, 1424); }
    else if (id === 'f-mer') { for (let i = 0; i < 6; i++) { const a = 80 + i * 180; const q = x.createLinearGradient(0, 0, 0, 900); q.addColorStop(0, 'rgba(190,240,230,.22)'); q.addColorStop(1, 'rgba(190,240,230,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(a, -50); x.lineTo(a + 60, -50); x.lineTo(a - 60, 1000); x.lineTo(a - 200, 1000); x.fill(); } for (let i = 0; i < 34; i++) { const a = h() * 1024, b = h() * 900, r = 5 + h() * 16; x.strokeStyle = 'rgba(210,250,240,.4)'; x.lineWidth = 3; x.beginPath(); x.arc(a, b, r, 0, 7); x.stroke(); } }
  }

  /* ---------- composer ---------- */
  const defaut = () => ({ tete: 't-hibou', coiffe: 'c-haut', lunettes: null, habit: 'h-redingote', cadre: 'k-fleurs', fond: 'f-velours', teintes: { habit: 0, coiffe: 0, fond: 0 } });
  function normaliser(a) {
    const d = defaut(); if (!a || typeof a !== 'object') return d;
    const r = {};
    for (const k of ['tete', 'coiffe', 'lunettes', 'habit', 'cadre', 'fond']) r[k] = PIECES[k].includes(a[k]) ? a[k] : (k === 'coiffe' || k === 'lunettes') ? null : d[k];
    const t = a.teintes || {}, n8 = (x) => ((x | 0) >= 0 && (x | 0) < 8 ? x | 0 : 0);
    r.teintes = { habit: n8(t.habit), coiffe: n8(t.coiffe), fond: n8(t.fond) };
    return r;
  }
  function hasard(graine) {
    const h = alea(graine == null ? (Math.random() * 4294967296) >>> 0 : graine);
    const un = (l) => l[(h() * l.length) | 0];
    return { tete: un(PIECES.tete), coiffe: h() < 0.2 ? null : un(PIECES.coiffe.slice(1)), lunettes: h() < 0.55 ? null : un(PIECES.lunettes.slice(1)), habit: un(PIECES.habit), cadre: un(PIECES.cadre), fond: un(PIECES.fond),
      teintes: { habit: h() < 0.65 ? 0 : (h() * 8) | 0, coiffe: h() < 0.65 ? 0 : (h() * 8) | 0, fond: h() < 0.6 ? 0 : (h() * 8) | 0 } };
  }

  /* L'assemblage, sur le gabarit de 1024 (transposé de codex/images/pieces.py) : creux du col, arrière du col, tête,
     avant du col, accessoire, coiffe. Rend les opérations à dessiner et le haut de ce qui dépasse. */
  async function assembler(a) {
    const g = P.gabarit, q = P.tetes[a.tete], H = P.habits[a.habit];
    const [tete, habit, coiffe, acc] = await Promise.all([piece(a.tete), piece(a.habit), a.coiffe ? piece(a.coiffe) : null, a.lunettes ? piece(a.lunettes) : null]);
    const ops = [];
    if (!tete) return { ops, haut: 300, coiffe: false };
    const s = g.echelleTete, bas = g.basTete + H.descente, yg = q.yeux[0], yd = q.yeux[1];
    let x0 = 512 - tete.width * s / 2; if (a.tete === 't-theiere') x0 = 512 - (yg[0] + yd[0]) / 2 * s;
    const y0 = bas - tete.height * s, pt = (p) => [x0 + p[0] * s, y0 + p[1] * s];
    const G1 = pt(yg), D1 = pt(yd), mx = (G1[0] + D1[0]) / 2, my = (G1[1] + D1[1]) / 2, ec = (q.ecart || yd[0] - yg[0]) * s;
    const colle = (im, k, x, y, filtre) => ops.push((c) => { c.filter = filtre || 'none'; c.drawImage(im, x, y, im.width * k, im.height * k); c.filter = 'none'; });
    const filtreH = DECALE[a.teintes.habit] || 'none';
    if (habit) {
      const k = g.echelleHabit, [cx, cy, cl, ch] = H.creux, X = 512, Y = g.hautHabit + cy * habit.height * k;
      ops.push((c) => { c.fillStyle = '#221816'; c.beginPath(); c.ellipse(X, Y, cl * habit.width * k / 2, ch * habit.height * k / 2, 0, 0, Math.PI * 2); c.fill(); });
      if (H.dos) colle(habit, k, 512 - habit.width * k / 2, g.hautHabit, filtreH);
    }
    colle(tete, s, x0, y0);
    if (habit) {
      const k = g.echelleHabit;
      let devant = habit;
      if (H.dos) { // le bord arrière du col reste derrière la tête
        const [cx, cy, cl, ch] = H.creux, w = habit.width, h = habit.height;
        devant = document.createElement('canvas'); devant.width = w; devant.height = h;
        const c = devant.getContext('2d'); c.drawImage(habit, 0, 0); c.globalCompositeOperation = 'destination-out';
        c.beginPath(); c.moveTo(w * cx, h * cy); c.ellipse(w * cx, h * cy, w * cl * 0.62, h * ch * 1.3, 0, Math.PI, Math.PI * 2); c.closePath(); c.fill();
      }
      colle(devant, k, 512 - habit.width * k / 2, g.hautHabit, filtreH);
    }
    let haut = y0;
    if (acc) {
      const v = P.visages[a.lunettes], [cx, cy] = v.c; let k, X, Y;
      if (v.sur === 'yeux') { k = ec / (v.e * acc.width); X = mx; Y = my; }
      else if (v.sur === 'oeil') { k = ec * 0.95 / (v.e * acc.width); X = D1[0]; Y = D1[1]; }
      else if (v.sur === 'front') { k = q.front[1] * s * v.l / acc.width; X = mx; Y = y0 + q.front[0] * s; }
      else { k = ec * v.l / acc.width; X = mx; Y = my + q[v.sur] * ec; }
      colle(acc, k, X - cx * acc.width * k, Y - cy * acc.height * k);
      haut = Math.min(haut, Y - cy * acc.height * k);
    }
    if (coiffe) {
      const [b, w] = P.coiffes[a.coiffe], k = q.front[1] * s * 1.04 / (w * coiffe.width), y = y0 + q.front[0] * s - b * coiffe.height * k;
      colle(coiffe, k, mx - coiffe.width * k / 2, y, DECALE[a.teintes.coiffe]);
      haut = Math.min(haut, y);
    }
    return { ops, haut, coiffe: !!coiffe };
  }

  /* La toile garde les proportions qu'on lui donne : on cadre du haut de la coiffe au milieu de la poitrine,
     un peu plus serré sans coiffe. */
  async function composer(toile, avatar) {
    const a = normaliser(avatar), W = toile.width, H = toile.height;
    const [m, fw] = await Promise.all([assembler(a), fondPeint(a.fond)]);
    const x = toile.getContext('2d'); if (!x) return;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.clearRect(0, 0, W, H);
    const bas = 1046;
    let haut = m.coiffe ? Math.min(m.haut - 36, 250) : Math.max(150, Math.min(m.haut - 80, 300));
    let vh = bas - Math.max(0, haut), vw = vh * W / H;
    if (vw < 610) { vw = 610; vh = vw * H / W; } else if (vw > 940) { vw = 940; vh = Math.max(vw * H / W, bas - Math.max(0, haut)); vw = vh * W / H; }
    const s = H / vh, tx = W / 2 - 512 * s, ty = -(bas - vh) * s;
    // le fond, dans un repère de 1024 posé sur toute la vue
    const cote = Math.max(vw, vh);
    poserFond(x, a.fond, a.teintes.fond, fw, W / 2 - cote / 2 * s, H / 2 - cote / 2 * s, cote * s);
    // le personnage, posé à part pour porter une seule ombre douce sur le fond
    const perso = document.createElement('canvas'); perso.width = W; perso.height = H;
    const c = perso.getContext('2d'); c.imageSmoothingQuality = 'high'; c.setTransform(s, 0, 0, s, tx, ty);
    for (const op of m.ops) op(c);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.save(); x.shadowColor = 'rgba(14,4,6,.6)'; x.shadowBlur = W * 0.05; x.shadowOffsetX = W * 0.022; x.shadowOffsetY = H * 0.012; x.drawImage(perso, 0, 0); x.restore();
    // la lumière dorée du haut à gauche, le bord qui s'assombrit
    x.save(); x.globalCompositeOperation = 'soft-light';
    let g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,205,120,.5)'); g.addColorStop(0.5, 'rgba(128,128,128,0)'); g.addColorStop(1, 'rgba(30,20,70,.55)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore();
    g = x.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.38, W / 2, H / 2, Math.hypot(W, H) * 0.62); g.addColorStop(0, 'rgba(10,4,8,0)'); g.addColorStop(1, 'rgba(10,4,8,.55)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }

  /* la toile peut être repeinte plusieurs fois de suite : seul le dernier portrait demandé reste */
  const files = new WeakMap();
  function peindre(toile, avatar) {
    const avant = files.get(toile) || Promise.resolve();
    const jeton = {}; toile._pfJeton = jeton;
    const suite = avant.then(() => (toile._pfJeton === jeton ? composer(toile, avatar) : null)).catch((e) => console.warn('portrait', e && e.message));
    files.set(toile, suite);
    return suite;
  }
  function image(avatar, taille) {
    const t = document.createElement('canvas'); t.width = t.height = taille || 256;
    t.pret = peindre(t, avatar).then(() => t);
    return t;
  }
  /* la vignette d'une pièce seule (atelier) */
  async function vignette(toile, famille, id, teinte) {
    const im = await piece(id); if (!im) return;
    const x = toile.getContext('2d'), W = toile.width, H = toile.height;
    const k = Math.min(W / im.width, H / im.height) * 0.96;
    x.clearRect(0, 0, W, H); x.imageSmoothingQuality = 'high'; x.filter = DECALE[teinte] || 'none';
    x.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); x.filter = 'none';
  }

  PF.avatar = Object.assign(PF.avatar || {}, { PIECES, NOMS, CADRES, TEINTES, FONDS, base: BASE, cadreSrc: (id) => BASE + 'images/' + 'cadres/' + (CADRES[id] ? id : 'k-fleurs') + '.webp', peindre, image, vignette, vignetteFond, defaut, hasard, normaliser });
})();
