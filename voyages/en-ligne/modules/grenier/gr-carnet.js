/* La Compagnie du Grenier · le carnet (28 découvertes, les raretés, les photos) et les cachettes des 35 raretés.
   Jamais de compte à rebours ni de « il te reste » : le carnet ne montre que ce qui est trouvé.
   GR.carnet.observer(M, R, etat) → { pas(dt), banc(mesure, assemblage) } (sans écran) · GR.carnet.cachettes : où sont les raretés.
   Les chiffres du jeu sont à échelle de jouet ; les textes parlent des vrais trains. Sources (vérifiées de mémoire, faits courants de génie ferroviaire) :
   conicité des roues et essieu rigide, boudin de sécurité ; dévers et raccordement progressif (clothoïde) ; distance d'arrêt ∝ v² à décélération égale ;
   frein à air automatique (Westinghouse, 1872 : une fuite serre les freins) ; échappement de la vapeur qui active le tirage ; deux cylindres à double effet,
   soit quatre coups par tour de roue ; « heure des chemins de fer » (Grande-Bretagne, 1847 ; en France, heure légale de Paris en 1891) ; effet Doppler (1842). */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {}, C = GR.carnet = {}, borne = (v, a, b) => v < a ? a : v > b ? b : v;
/* le seul texte nuancé : les voies d'aujourd'hui sont souvent soudées */
C.retouches = { joints: 'Le métal s’allonge au chaud : sur les voies anciennes, un petit jeu reste entre les rails, d’où le clac-clac.' };
C.textes = () => GR.textes.carnet.map(t => ({ id: t[0], titre: t[1], texte: C.retouches[t[0]] || t[2], comment: t[3] }));
C.etatNeuf = () => ({ d: {}, r: {}, n: {}, photos: [] });

/* ───────── observer : débloquer en jouant ───────── */
C.observer = function (M, R, etat, surTrouve, camera, regarde) {
  const n = etat.n; let tic = 0, age = 0, offertes = 0; const roues = new Set(), arret = {};
  const vu = regarde || (() => true); /* (train, voie) : est-ce à moi, ou est-ce que je le regarde ? */
  const trouve = (id) => { if (etat.d[id] || (age < 60 && offertes >= 3)) return; if (age < 60) offertes++; etat.d[id] = 1; if (surTrouve) surTrouve(id); };
  const compte = (k, q, seuil, id) => { n[k] = (n[k] || 0) + q; if (n[k] >= seuil) trouve(id); };
  const vehicules = (id) => M.trains[id] ? M.trains[id].vehicules : [];
  const assemblage = (v) => v.assemblage || (GR.catalogue.locomotives.find(l => l.id === String(v.modele || '').replace(/^l:/, '')) || {}).assemblage;
  R.ecouter(e => {
    const i = e.ids || [];
    if (e.genre === 'joint' && !vu(i[0])) return;
    if ((e.genre === 'gare' || e.genre === 'aiguille') && !vu(i[1])) return;
    if (e.genre === 'joint') compte('joint', 1, 120, 'joints');
    else if (e.genre === 'deraille') { trouve('boudin'); n.paf = 1; if (e.pourquoi === 'courbe') trouve('versement'); }
    else if (e.genre === 'envol' || e.genre === 'choc') n.paf = 1;
    else if (e.genre === 'aiguille') compte('aiguille', 1, 10, 'aiguille');
    else if (e.genre === 'decroche') trouve('frein');
    else if (e.genre === 'gare') trouve('heure');
    else if (e.genre === 'sifflet') { const m = camera && camera(); if (m === 'cabine' || m === 'fenetre' || m === 'poursuite') trouve('doppler'); }
  });
  const e = {};
  function pas(dt) {
    age += dt; tic += dt; if (tic < .25) return; const d = tic; tic = 0;
    const ids = Object.keys(R.trains); let roulent = 0;
    for (const id of ids) {
      const t = R.trains[id]; if (!t || t.hors || !t.vehicules.length) continue; const v = Math.abs(t.v), veh = vehicules(id), a = veh[0] && assemblage(veh[0]), c = t.voie && GR.voies.courbe(M, t.voie);
      if (v > 3) roulent++;
      if (!vu(id, t.voie)) continue;
      const k = c ? Math.abs(c.en(t.s, e).courbure) : 0, voie = M.voies[t.voie], genres = voie && voie.morceaux ? voie.morceaux.filter(m => t.s >= m.de - 4 && t.s <= m.a + 4).map(m => m.genre) : [];
      if (v > 5 && t.effort <= 0) compte('libre', v * d, 30, 'fer');
      if (k > .02 && v > 2 && v < 18) compte('lent', d, 1, 'coniques');
      if (k > .02 && v > 30) compte('devers', d, .7, 'devers');
      if (t.patine) { trouve('adherence'); compte('patine', d, 1, 'sable'); }
      if (veh.length >= 6 && v < 1) arret[id] = true; else if (arret[id] && v > 4) trouve('jeu');
      if (genres.includes('remblai') && v > 2) trouve('ballast');
      if (genres.includes('pont') && v > 2) { compte('pont', d, .5, 'triangles'); if (veh.length >= 4) trouve('arche'); }
      if (genres.includes('tunnel') && v > 15) trouve('tunnel');
      const h = t.vehicules[0], q = h.q; if (h.etat === 'rail' && 1 - 2 * (q[0] * q[0] + q[2] * q[2]) < -.6) trouve('boucle');
      if (a) {
        if (a.moteur === 'vapeur') { if (v > 2 && v < 14) compte('tchouf', d, 6, 'quatre'); if (t.effort > .5) compte('effort', d, 2, 'tirage'); }
        if (a.moteur === 'electrique' && t.effort < -.1 && v > 5) trouve('recup');
        if (a.roues === 'dentees' && c && Math.abs(c.en(t.s, e).ty) > .03 && v > 2) trouve('cremaillere');
        if (a.cabine === 'haute' && k > .02 && v > 12) compte('penche', d, .7, 'penduler');
      }
    }
    if (roulent >= 2 && M.reglages.protege !== false && ids.some(i => vu(i, R.trains[i] && R.trains[i].voie))) compte('deux', d, 20, 'cantons');
  }
  R.debrancheCarnet = M.ecouter(op => { if (op.op === 'voie+' && op.voie && !op.sansTrace && op.voie.pts && op.voie.pts.length > 12) { const c = GR.voies.courbe(M, op.voie); for (let s = 0; s < c.longueur; s += 6) if (Math.abs(c.en(s, e).courbure) > .012) { compte('courbes', 1, 1, 'clotho'); break; } } });
  return {
    pas,
    banc(mesure, a) {
      if (mesure === 'frein') trouve('carre');
      if (mesure === 'courbe') trouve('versement');
      if (mesure === 'pente' || mesure === 'wagons') { compte('poids', 1, 2, 'masse'); if (a.roues === 'dentees') trouve('cremaillere'); if (mesure === 'pente') trouve('sable'); }
      roues.add(a.roues); if (roues.size >= 2) trouve('roues');
    }
  };
};

/* ───────── les cachettes : 25 dans le grenier, 10 gagnées aux défis ─────────
   [x, y, z] dans le grenier ; cond : 'paf' | 'trois' (trois touchers) | 'tirer' (deux) | 'neige' | 'soir' (ou dix minutes de jeu). */
C.cachettes = {
  escargot: [-104, 79, 50, 'Une boîte rouillée au bout de la table. Ça bave un peu.'],
  'sous-marin': [-272, 34, 137, 'Dans la valise du milieu, derrière un pull qui gratte.'],
  aspirateur: [-222, 3, -224, 'Sous le lit, parmi les moutons de poussière. Il se sentait seul.'],
  pantoufle: [312, 3, 124, 'Derrière le fauteuil. Elle est encore tiède.'],
  ovni: [285, 62, 240, 'Le carton « NE PAS OUVRIR ». Tu l’as ouvert. Évidemment.', 'trois'],
  parapluie: [-130, 253, -140, 'Sur la poutre du fond. Qui l’a monté là ?'],
  aquarium: [185, 125, -262, 'Dans le bateau en bouteille. Le capitaine n’a rien dit.', 'soir'],
  'gelee-w': [262, 77, -240, 'Derrière les cartons. Le choc l’a réveillé, il tremble encore.', 'paf'],
  'mille-fenetres': [278, 60, -130, 'Le tiroir de la commode. Il coinçait depuis 1987.', 'tirer'],
  'nuage-w': [-238, 183, 40, 'À la lucarne, avec un peu de neige dessus.', 'neige'],
  canape: [246, 47, 118, 'Entre les coussins du fauteuil, avec trois pièces et un bouton.'],
  gaufre: [-30, 3, -228, 'Contre la cheminée. Encore croustillante.'],
  'piano-queue': [66, 24, -250, 'Derrière les gros livres. Il jouait en sourdine.'],
  chaussure: [-108, 3, 56, 'Au pied de la table. La paire est introuvable, comme toujours.'],
  crocodile: [-165, 2, 240, 'Au bord de la trappe. Il montait justement te dire bonjour.'],
  citrouille: [122, 4, 248, 'Au coin du tapis, oubliée depuis un soir d’automne.'],
  'machine-coudre': [30, 3, -48, 'Sous la table. Elle recousait les ombres.'],
  serre: [-238, 182, 122, 'Sur le rebord, au soleil. Les tomates vont bien.'],
  accordeon: [-285, 66, 22, 'Sur la malle. Il soupire quand on le déplie.'],
  'phare-wagon': [118, 253, 150, 'Sur la poutre de devant. Il guettait les trains perdus.'],
  manege: [200, 41, 256, 'Au fond du coffre à jouets, qui tournait tout seul.'],
  'cloche-fromage': [-306, 65, -150, 'Sur la table de chevet. Ne soulève pas la cloche.'],
  etageres: [68, 163, -262, 'Tout en haut de la bibliothèque, entre deux atlas.'],
  'cerf-volant': [-150, 253, 150, 'Accroché à la poutre depuis le dernier grand vent.'],
  montgolfiere: [0, 290, 60, 'Coincée au plafond. Elle avait visé plus haut.']
};
C.defis = { d01: 'grille-pain', d03: 'fer-repasser', d07: 'dragon-loco', d09: 'horloge-loco', d11: 'boite-conserve', d13: 'lune-w', d14: 'gramophone-w', d16: 'fusee-w', d17: 'pinceau', d20: 'couronne' };
C.accessible = (id, M, secondes, paf) => { const c = C.cachettes[id][4]; if (c === 'paf') return !!paf; if (c === 'neige') return M.reglages.saison === 'hiver' || secondes > 600; if (c === 'soir') return M.reglages.heure >= 18 || secondes > 600; return true; };
C.rarete = (id) => GR.catalogue.raretes.find(r => r.id === id);

/* ───────── un petit dessin animé par découverte (toile 200 × 110) ───────── */
const N = '#2a1c2e';
C.dessin = function (x, id, t) {
  const p = (fill, w) => { if (fill) { x.fillStyle = fill; x.fill(); } x.lineWidth = w || 2.5; x.strokeStyle = N; x.stroke(); };
  const L = (...a) => { x.beginPath(); x.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) x.lineTo(a[i], a[i + 1]); };
  const trait = (w, c, ...a) => { L(...a); x.lineWidth = w; x.strokeStyle = c || N; x.stroke(); };
  const rond = (a, b, r, c) => { x.beginPath(); x.arc(a, b, r, 0, 6.2832); p(c); };
  const roue = (a, b, r, g, c) => { rond(a, b, r, c || '#e2463b'); for (let i = 0; i < 3; i++) { const h = g + i * 1.047; trait(2, N, a - Math.cos(h) * r, b - Math.sin(h) * r, a + Math.cos(h) * r, b + Math.sin(h) * r); } };
  const boite = (a, b, w, h, c) => { x.beginPath(); x.roundRect(a, b, w, h, 4); p(c); };
  const sol = (y) => trait(3, N, 4, y || 92, 196, y || 92);
  const wagon = (a, b, c, ang) => { x.save(); x.translate(a, b); x.rotate(ang || 0); boite(-18, -26, 36, 19, c || '#3f8fd8'); roue(-10, -6, 6, a / 6, '#33465a'); roue(10, -6, 6, a / 6, '#33465a'); x.restore(); };
  const va = (s) => (t * (s || 1)) % 1, os = (s) => Math.sin(t * (s || 2));
  const nuage = (a, b, u) => { x.globalAlpha = 1 - u; rond(a, b, 4 + u * 9, '#fff'); x.globalAlpha = 1; };
  x.lineCap = x.lineJoin = 'round';
  switch (id) {
    case 'fer': sol(); wagon(20 + va(.18) * 160, 92, '#e2463b'); trait(2, '#9fb4c4', 8, 60, 22, 60); break;
    case 'coniques': { const d = os(1.6) * 9; sol(96); trait(8, '#9fb4c4', 40, 88, 62, 88); trait(8, '#9fb4c4', 138, 88, 160, 88); x.save(); x.translate(d, 0); trait(6, N, 62, 55, 138, 55); L(40, 36, 62, 26, 62, 84, 40, 76); x.closePath(); p('#f2c14e'); L(160, 36, 138, 26, 138, 84, 160, 76); x.closePath(); p('#f2c14e'); x.restore(); break; }
    case 'boudin': { roue(100 + os(2) * 4, 45, 34, t, '#9fb4c4'); boite(80, 80, 40, 18, '#7a4b33'); x.beginPath(); x.arc(100 + os(2) * 4, 45, 41, .5, 2.64); x.lineWidth = 5; x.strokeStyle = '#e2463b'; x.stroke(); break; }
    case 'devers': { x.save(); x.translate(100, 80); x.rotate(-.22); trait(5, N, -55, 0, 55, 0); wagon(0, 0, '#77c857', os(2) * .03); x.restore(); trait(2, '#9fb4c4', 20, 96, 180, 96); break; }
    case 'clotho': { L(10, 85); x.bezierCurveTo(90, 85, 140, 80, 150, 20); x.lineWidth = 4; x.strokeStyle = N; x.stroke(); const u = va(.25), v = 1 - u, a = v * v * v * 10 + 3 * v * v * u * 90 + 3 * v * u * u * 140 + u * u * u * 150, b = v * v * v * 85 + 3 * v * v * u * 85 + 3 * v * u * u * 80 + u * u * u * 20; rond(a, b, 7, '#e2463b'); break; }
    case 'carre': { const u = va(.3); [[1, 40, 36, '#77c857'], [2, 90, 144, '#e2463b']].forEach(([k, y, l, c]) => { trait(6, c, 20, y, 20 + l * Math.min(1, u * 1.5), y); rond(20 + l * Math.min(1, u * 1.5), y - 12, 8, c); x.fillStyle = N; x.font = 'bold 13px sans-serif'; x.fillText('× ' + k, 170, y - 8); }); break; }
    case 'adherence': { sol(); roue(100, 68, 22, t * 9); boite(70, 92, 60, 7, '#4fc0ee'); for (let i = 0; i < 4; i++) { const u = va(1.2) + i * .1; trait(3, '#ff7f2a', 82 - u * 40, 90 - i * 3 - u * 10, 76 - u * 46, 88 - i * 4 - u * 12); } break; }
    case 'sable': { sol(); roue(125, 68, 22, t * 2); L(55, 30, 95, 30, 80, 58, 70, 58); x.closePath(); p('#f2c14e'); for (let i = 0; i < 6; i++) { const u = va(.9) + i / 6; rond(76 + (u % 1) * 22, 60 + (u % 1) * 30, 2, '#f5d27a'); } break; }
    case 'masse': { sol(); roue(70, 76, 15, t * 2); roue(125, 76, 15, t * 2); const y = 28 + Math.abs(os(2)) * 10; boite(55, y, 90, 24, '#33465a'); trait(4, '#e2463b', 100, y + 26, 100, 60); trait(4, '#e2463b', 94, 54, 100, 60, 106, 54); break; }
    case 'roues': { sol(); roue(55, 78, 13, t * 5); roue(140, 60, 31, t * 2.1); trait(3, '#e2463b', 30, 52, 68, 52); trait(3, '#e2463b', 62, 46, 68, 52, 62, 58); break; }
    case 'joints': { const u = va(.5); trait(8, '#9fb4c4', 8, 80, 96, 80); trait(8, '#9fb4c4', 104, 80, 192, 80); roue(20 + u * 160, 62 - (Math.abs(u - .5) < .03 ? 3 : 0), 14, u * 12); if (u > .5 && u < .75) { x.fillStyle = N; x.font = 'bold 18px sans-serif'; x.fillText('clac', 112, 40); } break; }
    case 'cantons': { sol(); for (const a of [6, 100, 194]) { trait(3, N, a, 92, a, 34); } const u = va(.2); wagon(20 + u * 55, 92, '#e2463b'); wagon(120 + u * 55, 92); rond(6, 30, 6, '#77c857'); rond(100, 30, 6, '#e2463b'); rond(194, 30, 6, '#77c857'); break; }
    case 'cremaillere': { x.save(); x.translate(100, 70); x.rotate(-.35); trait(4, N, -100, 20, 100, 20); for (let a = -96; a < 96; a += 12) { L(a, 20, a + 4, 11, a + 8, 20); x.closePath(); p('#9fb4c4', 1.5); } const u = va(.15) * 100 - 50; roue(u, 0, 15, u / 6, '#f2c14e'); for (let i = 0; i < 8; i++) { const h = u / 6 + i * .785; rond(u + Math.cos(h) * 17, Math.sin(h) * 17, 3, '#f2c14e'); } x.restore(); break; }
    case 'boucle': { x.beginPath(); x.moveTo(10, 98); x.lineTo(70, 98); x.bezierCurveTo(175, 98, 130, 8, 100, 8); x.bezierCurveTo(70, 8, 25, 98, 130, 98); x.lineTo(190, 98); x.lineWidth = 4; x.strokeStyle = N; x.stroke(); const a = t * 2.2; rond(100 + Math.sin(a) * 30, 56 - Math.cos(a) * 40, 8, '#e2463b'); break; }
    case 'versement': { sol(); const a = Math.max(0, os(1.5)) * .5; x.save(); x.translate(125, 90); x.rotate(a); boite(-50, -78, 50, 66, '#e78f3b'); roue(-40, -8, 8, t); roue(-10, -8, 8, t); x.restore(); break; }
    case 'jeu': { sol(); const u = va(.3); for (let i = 0; i < 4; i++) { const d = Math.max(0, Math.min(1, u * 3 - i * .35)) * 24; wagon(140 - i * 40 + d, 92, ['#e2463b', '#3f8fd8', '#f2c14e', '#77c857'][i]); } break; }
    case 'frein': { sol(); const u = Math.min(1, va(.25) * 2); wagon(60 + u * 20, 92); wagon(100 + u * 70, 92, '#e2463b'); trait(3, N, 78 + u * 20, 74, 90 + u * 20, 80); if (u > .4) { x.fillStyle = '#e2463b'; x.font = 'bold 20px sans-serif'; x.fillText('serre !', 28, 40); } break; }
    case 'tirage': { boite(40, 55, 100, 40, '#c0563c'); boite(115, 20, 18, 36, '#33465a'); for (let i = 0; i < 4; i++) { const u = va(.8) + i / 4; nuage(124 - (u % 1) * 40, 18 - (u % 1) * 14, u % 1); } for (let i = 0; i < 3; i++) { const h = 16 + os(5 + i) * 4; L(50 + i * 12, 90, 56 + i * 12, 90 - h, 62 + i * 12, 90); p('#ff7f2a', 1.5); } trait(3, '#fff', 90, 75, 110, 75); trait(3, '#fff', 103, 69, 110, 75, 103, 81); break; }
    case 'quatre': { sol(); roue(70, 66, 24, t * 3); const k = Math.floor((t * 3 / 1.5708) % 4); for (let i = 0; i < 4; i++) rond(120 + i * 20, 50 - (i === k ? 8 : 0), i === k ? 10 : 6, i === k ? '#fff' : '#9fb4c4'); break; }
    case 'heure': { [55, 145].forEach(a => { rond(a, 52, 32, '#fff4da'); trait(3, N, a, 52, a + Math.sin(t) * 24, 52 - Math.cos(t) * 24); trait(4, N, a, 52, a + Math.sin(t / 12) * 16, 52 - Math.cos(t / 12) * 16); }); break; }
    case 'recup': { sol(); x.save(); x.translate(100, 80); x.rotate(.18); wagon(-20 + va(.2) * 40, 0, '#38b6a8'); trait(3, N, -90, 0, 90, 0); x.restore(); for (let i = 0; i < 3; i++) { const u = (va(.8) + i / 3) % 1; L(150, 45 - u * 36, 158, 45 - u * 36, 148, 60 - u * 36, 154, 50 - u * 36, 146, 50 - u * 36); x.closePath(); p('#ffd23c', 1.5); } break; }
    case 'penduler': { const a = os(1.4) * .2; trait(3, N, 40, 96, 160, 96); x.save(); x.translate(100, 80); x.rotate(a); boite(-32, -52, 64, 46, '#eef5ff'); boite(-22, -44, 18, 14, '#bfe6ff'); boite(4, -44, 18, 14, '#bfe6ff'); x.restore(); roue(78, 88, 8, t * 3); roue(122, 88, 8, t * 3); break; }
    case 'doppler': { const a = 30 + va(.25) * 140; sol(); wagon(a, 92, '#e2463b'); for (let i = 1; i < 4; i++) { const u = (va(1.5) + i) / 4; x.beginPath(); x.arc(a - u * 10, 66, u * 34, -1.2, 1.2); x.lineWidth = 2; x.strokeStyle = '#2f74d0'; x.stroke(); } break; }
    case 'ballast': { trait(8, '#9fb4c4', 40, 52, 160, 52); boite(50, 56, 100, 10, '#7a4b33'); for (let i = 0; i < 26; i++) rond(36 + (i * 37) % 128, 72 + (i * 13) % 20, 6, ['#b7bfc9', '#9fb4c4', '#d8dee6'][i % 3]); const u = va(.7); rond(100, 20 + u * 76, 3, '#4fc0ee'); break; }
    case 'arche': { x.beginPath(); x.moveTo(20, 98); x.lineTo(20, 45); x.lineTo(180, 45); x.lineTo(180, 98); x.lineTo(150, 98); x.arc(100, 98, 50, 0, Math.PI, true); x.closePath(); p('#d8c3a0'); for (let i = 1; i < 8; i++) { const h = Math.PI + i * Math.PI / 8; trait(2, N, 100 + Math.cos(h) * 50, 98 + Math.sin(h) * 50, 100 + Math.cos(h) * 66, 98 + Math.sin(h) * 66); } wagon(30 + va(.2) * 140, 45, '#e2463b'); break; }
    case 'triangles': { const k = os(2) * 8; L(20, 90, 60, 40, 100, 90, 140, 40, 180, 90, 20, 90); x.lineWidth = 4; x.strokeStyle = '#e2463b'; x.stroke(); trait(4, '#e2463b', 60, 40, 140, 40); L(70 + k, 8, 130 + k, 8, 130, 28, 70, 28); x.closePath(); p(null, 2); break; }
    case 'aiguille': { const k = os(1.5) > 0 ? 1 : 0; trait(4, N, 8, 70, 192, 70); L(70, 70); x.quadraticCurveTo(120, 68, 190, 24); x.lineWidth = 4; x.strokeStyle = N; x.stroke(); trait(6, '#e2463b', 45, 70, 90, k ? 58 : 70); rond(45, 92, 7, k ? '#f2c14e' : '#77c857'); break; }
    case 'tunnel': { boite(70, 25, 126, 70, '#9fb4c4'); const a = 20 + va(.35) * 130; for (let i = 1; i < 5; i++) trait(2, '#fff', a + 20 + i * 9, 58 + i * 4, a + 20 + i * 9, 80 - i * 2); wagon(a, 92, '#e2463b'); sol(); break; }
    default: sol(); wagon(20 + va(.2) * 160, 92);
  }
};

/* ═════════ dans la page ═════════ */
if (!G.document) return;
const d = G.document, CLE = 'voyages.grenier.carnet';
const el = (t, c, h, p) => { const e = d.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; if (p) p.appendChild(e); return e; };
let etat = C.etatNeuf(); try { etat = Object.assign(etat, JSON.parse(localStorage.getItem(CLE)) || {}); } catch (e) { /* carnet neuf */ }
const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { etat.photos.shift(); } };
C.trouve = (id) => !!etat.r[id]; // l'atelier peut s'en servir
const css = '#dc-btn{position:fixed;right:max(10px,env(safe-area-inset-right));top:62px;z-index:5;padding:0 12px;white-space:nowrap}#dc-btn.neuf::after{content:"";position:absolute;right:-3px;top:-3px;width:12px;height:12px;border-radius:50%;background:#e2463b;border:2px solid #2a1c2e}#dc-menu{position:fixed;z-index:9;display:none;flex-direction:column;gap:6px;background:#fff4daf5;border:2.5px solid #2a1c2e;border-radius:16px;padding:6px}#dc-menu.vu{display:flex}#dc-menu button{padding:0 14px;min-width:120px}#cn-btn.neuf{background:#ffd23c}body.repos #dc-btn,body.repos #dc-menu,body.repos #dc-menu button{opacity:0;pointer-events:none}body.plein-ecran #dc-btn,body.plein-ecran #dc-menu,body.conduit #dc-btn,body.conduit #dc-menu{display:none}#cn{position:fixed;inset:0;z-index:12;background:#7a4b33;display:flex;flex-direction:column;gap:6px;padding:8px max(10px,env(safe-area-inset-right)) 8px max(10px,env(safe-area-inset-left))}#cn header{display:flex;gap:6px;align-items:center}#cn header b{flex:1;color:#fff4da;font-size:18px}#cn header button{padding:0 12px}#cn-pages{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;align-content:start}#cn article{background:#fff4da;border:2.5px solid #2a1c2e;border-radius:14px;padding:7px;font-size:12px;display:flex;flex-direction:column;gap:3px;align-items:center;text-align:center}#cn article canvas,#cn article img{width:100%;max-width:220px;height:auto}#cn article b{font-size:14px}#cn article button{padding:0 10px}.cn-lueur{position:fixed;left:0;top:0;width:48px;height:48px;border:0;background:radial-gradient(circle,#fff 0 7%,#ffe27a 12%,transparent 58%);box-shadow:none;border-radius:50%;z-index:3;animation:cn-l 3.6s ease-in-out infinite;min-width:44px}@keyframes cn-l{0%,100%{opacity:.12}50%{opacity:.95}}#cn-boite{position:fixed;inset:0;z-index:13;background:#2a1c2ecc;display:flex;align-items:center;justify-content:center}#cn-boite div{background:#fff4da;border:3px solid #2a1c2e;border-radius:20px;padding:16px;text-align:center;max-width:380px;display:flex;flex-direction:column;gap:8px;align-items:center;animation:cn-o .7s cubic-bezier(.2,1.6,.4,1)}@keyframes cn-o{from{transform:scale(.2) rotate(-12deg);opacity:0}}#cn-boite canvas{width:240px;height:130px}';

const vignette = (P, id, W, H) => { const cv = el('canvas'); cv.width = W; cv.height = H; try { const md = GR.vehicule(id); P.peindre(cv, [{ modele: md, couleurs: md.couleurs }], { yaw: .5, pitch: .3, garder: false }); } catch (e) { console.warn('rareté', id, e.message); } return cv; };
/* poser la trouvaille sur la plus longue voie */
function surLaVoie(P, id) {
  const M = P.M, r = C.rarete(id), vs = Object.keys(M.voies).map(v => [v, GR.voies.courbe(M, v).longueur]).sort((a, b) => b[1] - a[1]);
  if (!vs.length) return P.toast('Trace d’abord une voie.');
  const loco = { modele: id }, veh = r && r.genre === 'loco' ? [loco] : [P.vehiculeLoco(GR.catalogue.locomotives[0]), loco];
  M.faire({ op: 'train+', train: { nom: r.nom, vehicules: veh, voie: vs[0][0], s: Math.min(vs[0][1] - 2, 50), sens: 1, consigne: .5, conduite: 'auto' } });
  P.toast(r.nom + ' entre en scène !');
}
function gagner(P, id, phrase) {
  if (etat.r[id]) return; const r = C.rarete(id); if (!r) return; etat.r[id] = 1; sauver();
  const f = el('div', '', '', d.body); f.id = 'cn-boite'; const b = el('div', '', '', f); el('b', '', r.nom, b); b.appendChild(vignette(P, id, 360, 196)); el('span', '', phrase || 'Gagné au défi !', b);
  if (r.effet) el('small', '', r.effet, b);
  el('button', 'gros', 'Dans le carnet', b).onclick = () => f.remove(); el('button', 'gros', 'Sur la voie !', b).onclick = () => { f.remove(); surLaVoie(P, id); };
  if (P.son) { if (P.jouer) { P.jouer('sifflet'); setTimeout(() => P.jouer('cloche'), 450); setTimeout(() => P.jouer('cloche'), 750); } }
  if (P.V.effets) P.V.effets.emettre('confettis', { x: 0, y: 100, z: 0, force: .6 });
}
const attente = [];
C.surLaVoie = (id) => surLaVoie(GR.page, id);
C.ouvrir = function (page) {
  if (C.vu) C.vu();
  const P = GR.page; let f = d.getElementById('cn'); if (f) f.remove(); f = el('div', '', '', d.body); f.id = 'cn'; const tete = el('header', '', '', f); el('b', '', GR.textes.carnet ? 'Le carnet' : '', tete);
  const pages = el('div', '', '', f); pages.id = 'cn-pages'; const anims = []; let raf = 0;
  const onglets = {};
  const montrer = (q) => {
    pages.innerHTML = ''; anims.length = 0; for (const k in onglets) onglets[k].classList.toggle('actif', k === q);
    if (q === 'd') { for (const t of C.textes()) if (etat.d[t.id]) { const a = el('article', '', '', pages), cv = el('canvas', '', '', a); cv.width = 400; cv.height = 220; el('b', '', t.titre, a); el('span', '', t.texte, a); anims.push({ x: cv.getContext('2d'), id: t.id }); } if (!anims.length) el('article', '', 'Les pages sont blanches. Fais rouler des trains, essaie des choses : elles se rempliront.', pages); }
    else if (q === 'r') { let n = 0; for (const r of GR.catalogue.raretes) if (etat.r[r.id]) { n++; const a = el('article', '', '', pages); a.appendChild(vignette(P, r.id, 360, 196)); el('b', '', r.nom, a); el('span', '', C.cachettes[r.id] ? C.cachettes[r.id][3] : 'Gagné à un défi.', a); el('button', 'gros', 'Sur la voie !', a).onclick = () => { f.remove(); surLaVoie(P, r.id); }; } if (!n) el('article', '', 'Des choses brillent doucement dans le grenier. Approche-toi.', pages); }
    else { const a = el('article', '', '', pages); el('b', '', 'Un souvenir ?', a); el('button', 'gros', 'Prendre la photo', a).onclick = () => photo(P).then(() => montrer('p')); for (let i = etat.photos.length - 1; i >= 0; i--) { const b = el('article', '', '', pages), img = el('img', '', '', b); img.src = etat.photos[i]; el('button', 'gros', 'Jeter', b).onclick = () => { etat.photos.splice(i, 1); sauver(); montrer('p'); }; } }
  };
  for (const [k, nom] of [['d', 'Découvertes'], ['r', 'Raretés'], ['p', 'Photos']]) { const b = el('button', 'gros', nom, tete); onglets[k] = b; b.onclick = () => montrer(k); }
  el('button', 'rond', '✕', tete).onclick = () => { cancelAnimationFrame(raf); f.remove(); };
  montrer(page || 'd');
  (function boucle(ms) { if (!f.isConnected) return; const h = pages.clientHeight + 40; for (const a of anims) { const r = a.x.canvas.getBoundingClientRect(); if (r.bottom < 0 || r.top > h) continue; a.x.setTransform(2, 0, 0, 2, 0, 0); a.x.clearRect(0, 0, 200, 110); C.dessin(a.x, a.id, (ms || 0) / 1000); } raf = requestAnimationFrame(boucle); })(0);
};
/* la photo : on redessine puis on copie aussitôt la toile */
function photo(P) {
  return new Promise(ok => requestAnimationFrame(() => { try { P.V.dessiner(0); const s = d.getElementById('gr-toile'), c = el('canvas'); c.width = 480; c.height = Math.round(480 * s.height / s.width); c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); etat.photos.push(c.toDataURL('image/jpeg', .8)); if (etat.photos.length > 8) etat.photos.shift(); sauver(); } catch (e) { console.warn('photo', e.message); } ok(); }));
}

const attendre = setInterval(() => {
  const P = GR.page; if (!P || !P.ouvert) return; clearInterval(attendre);
  el('style', '', css, d.head);
  /* bouton retour d'Android : la boîte, puis le banc, puis le carnet, un seul à la fois */
  if (G.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(() => {
    const m = d.getElementById('dc-menu'); if (m && m.classList.contains('vu')) { m.classList.remove('vu'); return true; }
    const boite = d.getElementById('cn-boite'); if (boite) { boite.remove(); return true; }
    const x = d.querySelector('#bc header button') || d.querySelector('#cn header button.rond'); if (x) { x.click(); return true; }
    return false;
  });
  /* un seul bouton, « Découvrir », qui déplie les trois ; la coquille le range dans la barre du haut quand l'écran est large */
  const dc = el('button', 'gros', 'Découvrir', d.body); dc.id = 'dc-btn'; const menu = el('div', '', '', d.body); menu.id = 'dc-menu';
  const plier = () => menu.classList.remove('vu');
  dc.onclick = () => { if (menu.classList.toggle('vu')) { const r = dc.getBoundingClientRect(); menu.style.top = r.bottom + 6 + 'px'; menu.style.right = Math.max(8, innerWidth - r.right) + 'px'; } };
  d.addEventListener('pointerdown', (ev) => { if (!menu.contains(ev.target) && !dc.contains(ev.target)) plier(); }, true);
  const entree = (id, nom, f) => { const b = el('button', 'gros', nom, menu); b.id = id; b.onclick = () => { plier(); f(); }; return b; };
  if (GR.defis) entree('df-btn', 'Défis', () => GR.defis.ouvrirListe());
  const btn = entree('cn-btn', 'Carnet', () => C.ouvrir());
  if (GR.banc) entree('banc-btn', 'Banc', () => GR.banc.ouvrir(P));
  if (innerWidth >= 1000) { const h = d.getElementById('haut'); if (h) h.insertBefore(dc, d.getElementById('annuler')); }
  const vu = () => { attente.length = 0; btn.classList.remove('neuf'); dc.classList.remove('neuf'); };
  C.vu = vu;
  /* la découverte s'annonce par une pastille ; un message, rarement : jamais la première minute, jamais pendant qu'on fait autre chose, 90 s d'écart */
  /* ce qui compte : les trains qu'on suit ou qu'on conduit, et ce qu'on a posé soi-même */
  const miens = new Set(); P.M.ecouter((op) => { if ((op.op === 'train+' || op.op === 'voie+') && op.id) miens.add(op.id); });
  const regarde = (train, voie) => { const c = P.V.camera, a = GR.atelier && GR.atelier.etat && GR.atelier.etat(); return (!!train && (c.suivi === train || !!(a && a.conduit === train) || miens.has(train))) || (!!voie && miens.has(voie)); };
  const O = C.observer(P.M, P.R, etat, (id) => { sauver(); attente.push(id); btn.classList.add('neuf'); dc.classList.add('neuf'); }, () => P.V.camera.mode, regarde);
  let dernierMot = -1e9, doigts = 0, lache = 0; const jeu0 = performance.now();
  d.addEventListener('pointerdown', () => doigts++, true); for (const q of ['pointerup', 'pointercancel']) d.addEventListener(q, () => { doigts = Math.max(0, doigts - 1); lache = performance.now(); }, true);
  const occupe = () => doigts > 0 || performance.now() - lache < 1500 || !!(GR.atelier && GR.atelier.occupe()) || !!d.querySelector('#cn, #bc, #cn-boite, #df-liste, #df-barre, #gc-panneau.vu, #dc-menu.vu, #toast.vu') || d.body.classList.contains('plein-ecran') || d.body.classList.contains('conduit') || !!(P.V.camera && P.V.camera.suivi);
  setInterval(() => {
    const t = performance.now(); if (!attente.length || d.hidden || t - jeu0 < 60000 || t - dernierMot < 90000 || occupe()) return; dernierMot = t;
    const n = attente.length, seul = n === 1 && C.textes().find(q => q.id === attente[0]); attente.length = 0;
    P.toast(seul ? 'Au carnet : ' + seul.titre : n + ' pages au carnet', [['Voir', () => C.ouvrir()]], 3500);
  }, 1000);
  if (GR.banc) GR.banc.apres = (m, a) => { O.banc(m, a); sauver(); };
  /* les prix des défis, y compris ceux gagnés avant */
  if (GR.defis) { const s = GR.defis.etoiles(); for (const k in C.defis) if (s[k]) { etat.r[C.defis[k]] = 1; } GR.defis.surGagne = (id) => { if (C.defis[id]) gagner(P, C.defis[id]); }; }
  /* les reflets : seulement de près, jamais plus de trois à la fois */
  const lueurs = {}; let secondes = 0, avant = performance.now(), sauve = 0; const touches = {};
  (function image(t) {
    const dt = Math.min(.1, Math.max(0, (t - avant) / 1000)); avant = t; secondes += dt; sauve += dt; O.pas(dt); if (sauve > 20) { sauve = 0; sauver(); }
    const V = P.V, oeil = V.camera && V.camera.oeil; let n = 0;
    for (const id in C.cachettes) {
      const c = C.cachettes[id]; let e = lueurs[id], p = null;
      if (n < 3 && !etat.r[id] && oeil && V.projeter && Math.hypot(oeil.x - c[0], oeil.y - c[1], oeil.z - c[2]) < 170 && C.accessible(id, P.M, secondes, etat.n.paf)) p = V.projeter(c[0], c[1], c[2]);
      if (p && p.x > 24 && p.y > 60 && p.x < innerWidth - 24 && p.y < innerHeight - 90) {
        n++; if (!e) { e = lueurs[id] = el('button', 'cn-lueur', '', d.body); e.setAttribute('aria-label', 'Quelque chose brille'); e.dataset.id = id; e.onclick = () => { const cond = c[4], k = touches[id] = (touches[id] || 0) + 1, veut = cond === 'trois' ? 3 : cond === 'tirer' ? 2 : 1; if (k < veut) return P.toast(cond === 'trois' ? (k === 1 ? 'Le carton dit : « NE PAS OUVRIR ».' : 'Il insiste : « VRAIMENT PAS ».') : 'Le tiroir résiste. Tire encore, doucement.'); e.remove(); delete lueurs[id]; gagner(P, id, c[3]); }; }
        e.style.transform = 'translate(' + (p.x - 24) + 'px,' + (p.y - 24) + 'px)';
      } else if (e) { e.remove(); delete lueurs[id]; }
    }
    requestAnimationFrame(image);
  })(avant);
}, 350);
})(typeof window !== 'undefined' ? window : globalThis);
