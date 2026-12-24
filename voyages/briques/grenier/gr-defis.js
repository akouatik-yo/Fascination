/* La Compagnie du Grenier · les 20 défis. Plateaux préparés, à côté du bac à sable : le réseau du joueur est rangé (sauvé), puis rendu tel quel.
   Sans DOM ni three pour les plateaux et l'arbitre (tout se joue dans Node) ; l'habillage n'est branché que dans la page.
   GR.defis.liste · GR.defis.monter(M, id) → D (plateau posé, trains à l'arrêt) · GR.defis.arbitre(M, R, D) → J : J.partir(), J.pas(dt), J.recommencer()
   Le but est toujours jugé sur ce que font les trains, jamais sur la façon de construire. */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {}, DF = GR.defis = {}, Y = 76;
const hyp = (a, b) => Math.sqrt(a * a + b * b);

/* ───────── de quoi poser des choses (plateaux, et robot des essais) ───────── */
const outils = DF.outils = {
  voie(M, pts, o) { o = o || {}; const t = GR.voies.tracer(M, pts.map(p => ({ x: p[0], z: p[1], y: GR.hauteurSol(M, 'table', p[0], p[1]), support: 'table' })), o.ferme ? { ferme: true } : o.libre ? { debut: false, fin: false } : {}); if (!t.ok) return { ok: false, raison: t.raison }; return M.faire({ op: 'voie+', trace: t }); },
  piece(M, genre, o) { return M.faire({ op: 'voie+', voie: Object.assign({ genre, support: 'table' }, o) }); },
  objet(M, modele, x, z, ry) { return M.faire({ op: 'objet+', objet: { modele, support: 'table', x, y: GR.hauteurSol(M, 'table', x, z), z, ry: ry || 0, ech: 1 } }); },
  train(M, D, cle, o) {
    const t = Object.assign({}, D.trains[cle], o), loco = [t.loco].concat(t.locos2 || []), veh = loco.concat(t.wagons || []).map(m => typeof m === 'string' ? { modele: m } : m);
    if (D.trains[cle] && D.trains[cle].id && M.trains[D.trains[cle].id]) M.faire({ op: 'train-', id: D.trains[cle].id, sansTrace: true });
    const r = M.faire({ op: 'train+', sansTrace: true, train: { nom: t.nom || 'Le train', vehicules: veh, voie: t.voie, s: t.s, sens: t.sens || 1, consigne: 0, conduite: 'auto' } });
    t.id = r.id; D.trains[cle] = t; return r;
  }
};
/* droite de (x0,z0) à (x1,z1), échantillonnée comme un trait de doigt */
const trait = DF.trait = function (pts, pas) { const R = []; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(2, Math.round(hyp(b[0] - a[0], b[1] - a[1]) / (pas || 5))); for (let k = 0; k < n; k++) R.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } R.push(pts[pts.length - 1]); return R; };
DF.rond = function (x, z, a, b, n) { const R = []; for (let i = 0; i <= (n || 60); i++) { const t = i / (n || 60) * 6.2832; R.push([x + a * Math.cos(t), z + b * Math.sin(t)]); } return R; };

/* ───────── les défis ─────────
   gare(cle, voie) ; balise : un endroit à atteindre ; interdit : un endroit à éviter (sauf au-dessus de ymax).
   but(J) rend true quand c'est gagné ; rate(J) rend une phrase quand c'est perdu. */
const L = DF.liste = [];
const def = (o) => L.push(o);
/* un départ : un bout de voie à gauche, le train posé dessus */
function depart(M, D, cle, z, o) { const r = outils.voie(M, trait([[-112, z], [o && o.bout !== undefined ? o.bout : -40, z]]), { libre: true }); D.trains[cle] = null; D.trains[cle] = Object.assign({ loco: 'pipelette', wagons: ['voyageurs'], voie: r.id, s: 66, consigne: .5 }, o); outils.train(M, D, cle); return r.id; }
const arrive = (J, b, cle) => J.passages.some(p => p.b === b && (!cle || p.cle === cle));
const quand = (J, b, cle) => { const p = J.passages.find(p => p.b === b && (!cle || p.cle === cle)); return p ? p.t : 1e9; };

def({ id: 'd01', nom: 'Le petit-déjeuner', dit: 'Porte le pain à la gare sans tremper le train dans le bol de lait.',
  monter(M, D) { depart(M, D, 'a', 0, { wagons: ['bonbons', 'bonbons'] }); D.balise('gare', 90, 0, 13, 'gare'); D.objet('boulangerie', -95, -22); D.interdit(20, 0, 22, 'Plouf, des tartines au lait.', 90); },
  but: J => arrive(J, 'gare'), rates: ['Le pain est tout mou.', 'La boulangère tambourine sur le comptoir.'],
  etoiles: [['livré', () => true], ['en moins de 14 s', J => J.t < 14], ['avec 260 cm de rails au plus', J => J.longueur() <= 260]] });

def({ id: 'd02', nom: 'La rivière boudeuse', dit: 'Passe de l’autre côté sans mouiller une roue.',
  monter(M, D) { depart(M, D, 'a', 0); D.balise('rive', 95, 0, 13, 'gare'); D.interdit(-6, 0, 9, 'Un train amphibie ? Pas celui-là.', 82); D.interdit(-6, 18, 10, 'Glou.', 82); D.interdit(-6, -18, 10, 'Les poissons sont ravis.', 82); D.interdit(-6, 34, 9, 'Ça fait des bulles.', 82); D.decor('riviere', -6, -12, 16, 100); },
  but: J => arrive(J, 'rive'), rates: ['La rivière garde le train. Elle le rendra.', 'Ça fait des bulles.'],
  etoiles: [['de l’autre côté', () => true], ['en moins de 16 s', J => J.t < 16], ['sans quitter la table des yeux : 300 cm de rails au plus', J => J.longueur() <= 300]] });

def({ id: 'd03', nom: 'Monte là-haut', dit: 'Amène le train à la gare perchée, sur la pile de livres.',
  monter(M, D) { depart(M, D, 'a', 20); D.butte([[62, 20], [78, 20], [94, 20]], 24, 9); D.balise('haut', 74, 20, 24, 'halte', Y + 9); },
  but: J => arrive(J, 'haut'), rates: ['La gare est là-haut, le train en bas. Il fait la tête.', 'Les voyageurs regardent en l’air depuis le quai d’en bas.'],
  etoiles: [['perché', () => true], ['en moins de 30 s', J => J.t < 30], ['avec 2 wagons', J => J.wagons('a') >= 2]] });

def({ id: 'd04', nom: 'La tête en bas', dit: 'Fais voyager tes passagers la tête en bas.',
  monter(M, D) { depart(M, D, 'a', 0); D.balise('fin', 95, 0, 14, 'gare'); },
  but: J => J.envers > .2 && arrive(J, 'fin'), rates: ['Tout le monde est resté bien à l’endroit. Quel ennui.', 'Les voyageurs demandent un remboursement.'],
  etoiles: [['cheveux vers le sol', () => true], ['en moins de 18 s', J => J.t < 18], ['avec 3 wagons', J => J.wagons('a') >= 3]] });

def({ id: 'd05', nom: 'La boucle parfaite', protege: false, dit: 'Passe la boucle sans tomber. Il va falloir de l’élan.',
  monter(M, D) { depart(M, D, 'a', 20, { bout: 112 }); const b = outils.piece(M, 'boucle', { sur: { voie: D.trains.a.voie, s: 125 } }); if (!b.ok) throw new Error('boucle : ' + b.raison); D.trains.a.voie = GR.voiePres(M, -90, 20); D.trains.a.s = 62; outils.train(M, D, 'a'); D.balise('fin', 100, 20, 13, 'gare'); },
  but: J => arrive(J, 'fin') && J.envers > .1 && !J.tombes, rate: J => J.tombes ? 'Il pleut des voyageurs.' : null, rates: ['La boucle a gagné la première manche.'],
  etoiles: [['debout à l’arrivée', () => true], ['avec 3 wagons', J => J.wagons('a') >= 3], ['avec un seul rail à élan', (J, M) => Object.values(M.objets).filter(o => o.modele === 'elan').length === 1]] });

def({ id: 'd06', nom: 'Tic-tac', dit: 'Les deux trains doivent entrer en gare en même temps.',
  monter(M, D) { depart(M, D, 'a', -30, { bout: 40 }); depart(M, D, 'b', 30); D.balise('gA', 15, -30, 8, 'gare'); D.balise('gB', 92, 30, 8, 'gare'); },
  but: J => arrive(J, 'gA', 'a') && arrive(J, 'gB', 'b') && Math.abs(quand(J, 'gA', 'a') - quand(J, 'gB', 'b')) <= 2.5,
  rate: J => { const a = quand(J, 'gA', 'a'), b = quand(J, 'gB', 'b'), m = Math.min(a, b); return m < 1e8 && Math.max(a, b) > 1e8 && J.t - m > 2.5 ? (a < b ? 'Le premier attend. Il tapote du tampon.' : 'Le second est tout seul sur son quai.') : null; },
  etoiles: [['ensemble (à 2,5 s)', () => true], ['à 1 s près', J => Math.abs(quand(J, 'gA', 'a') - quand(J, 'gB', 'b')) <= 1], ['à 0,35 s près', J => Math.abs(quand(J, 'gA', 'a') - quand(J, 'gB', 'b')) <= .35]] });

def({ id: 'd07', nom: 'La tournée du facteur', dit: 'Sers la maison rouge, puis la bleue, puis la verte. Dans cet ordre.',
  monter(M, D) { depart(M, D, 'a', 0, { wagons: ['voyageurs'] }); D.balise('rouge', 20, -35, 15, 'maison'); D.balise('bleue', 80, 0, 15, 'maison'); D.balise('verte', 20, 38, 15, 'maison'); },
  but: J => quand(J, 'rouge') < quand(J, 'bleue') && quand(J, 'bleue') < quand(J, 'verte') && quand(J, 'verte') < 1e9, rates: ['Le courrier de la maison rouge attend toujours.', 'Trois lettres, zéro facteur.'],
  etoiles: [['courrier distribué', () => true], ['en moins de 25 s', J => J.t < 25], ['avec 330 cm de rails au plus', J => J.longueur() <= 330]] });

def({ id: 'd08', nom: 'Le sommeil du chat', dit: 'Va à la gare sans réveiller le chat : près de lui, on roule doucement.',
  monter(M, D) { depart(M, D, 'a', 0, { consigne: .6 }); D.balise('gare', 95, 0, 13, 'gare'); D.chat = { x: 20, z: 12, r: 34, v: 24 }; D.objet('chat', 20, 14); D.interdit(20, 14, 9, 'Tu as roulé sur la queue. MIAOU.', 96); },
  but: J => arrive(J, 'gare'), rate: (J, M, D) => J.vehicules.some(v => hyp(v.x - D.chat.x, v.z - D.chat.z) < D.chat.r && v.y < 100 && Math.abs(v.v) > D.chat.v) ? 'Le chat ouvre un œil. Puis les deux. Tout est perdu.' : null, rates: ['Le chat s’est retourné, le train aussi.'],
  etoiles: [['chat toujours endormi', () => true], ['en moins de 20 s', J => J.t < 20], ['avec une grosse loco', J => /grosse-berthe|patapouf|soupiere/.test(J.D.trains.a.loco)]] });

def({ id: 'd09', nom: 'Le carambolage interdit', protege: false, dit: 'Fais rouler les deux trains 30 secondes sans le moindre choc.',
  monter(M, D) { depart(M, D, 'a', -30, { consigne: .35 }); depart(M, D, 'b', 30, { consigne: .35 }); },
  but: J => J.t > 30 && J.tous(v => v > 3), rate: J => J.chocs ? 'BOUM. Les deux mécaniciens se regardent en silence.' : J.tombes ? 'Un train s’est allongé pour la sieste.' : J.t > 6 && !J.tous(v => v > 3, true) ? 'Un train boude, à l’arrêt. Il faut que tout roule.' : null, rates: ['Il faut que tout roule.'],
  etoiles: [['30 secondes de paix', () => true], ['en se croisant au même endroit (voies à moins de 25 cm)', J => J.proche < 25], ['avec 3 wagons en tout', J => J.wagons('a') + J.wagons('b') >= 3]] });

def({ id: 'd10', nom: 'La tour de tasses', protege: false, dit: 'Fais tomber la tour. Tous les moyens sont bons.',
  monter(M, D) { depart(M, D, 'a', 0, { consigne: .9 }); D.balise('tour', 62, 0, 26, 'tasse-tour'); },
  but: J => J.libres.some(v => hyp(v.x - 62, v.z) < 28), rates: ['La tour de tasses te nargue.', 'Pas une tasse de fêlée. Quelle déception.'],
  etoiles: [['patatras', () => true], ['en moins de 8 s', J => J.t < 8], ['avec la Pipelette', J => J.D.trains.a.loco === 'pipelette']] });

def({ id: 'd11', nom: 'Le métronome', dit: 'Fais sonner la cloche trois fois, toutes les 8 secondes pile.',
  monter(M, D) { depart(M, D, 'a', 45, { consigne: .5 }); D.balise('cloche', -20, 45, 7, 'cloche-gare'); D.limite = 70; },
  but: J => { const p = J.passages.filter(p => p.b === 'cloche').map(p => p.t); for (let i = 2; i < p.length; i++) if (Math.abs(p[i] - p[i - 1] - 8) < 1 && Math.abs(p[i - 1] - p[i - 2] - 8) < 1) return true; return false; }, rates: ['La cloche a le hoquet.', 'Le chef d’orchestre pose sa baguette.'],
  etoiles: [['à 1 s près', () => true], ['à 0,5 s près', J => J.ecart(8) < .5], ['à 0,25 s près', J => J.ecart(8) < .25]] });

def({ id: 'd12', nom: 'La course', dit: 'Arrive avant le train jaune. Le règlement ne dit rien sur les coups bas.',
  monter(M, D) { depart(M, D, 'a', 25, { consigne: .6 }); depart(M, D, 'b', -40, { consigne: .6, loco: 'flecheuse', bout: 105 }); D.balise('toi', 98, 25, 8, 'gare'); D.balise('lui', 90, -40, 8, 'gare'); },
  but: J => arrive(J, 'toi', 'a') && quand(J, 'toi', 'a') < quand(J, 'lui', 'b'), rate: J => arrive(J, 'lui', 'b') && !arrive(J, 'toi', 'a') ? 'Le train jaune klaxonne. Insupportable.' : null, rates: ['Battu au sprint.'],
  etoiles: [['premier', () => true], ['avec 0,8 s d’avance', J => quand(J, 'lui', 'b') - J.t > .8 || !arrive(J, 'lui', 'b')], ['sans changer de locomotive', J => J.D.trains.a.loco === 'pipelette']] });

def({ id: 'd13', nom: 'La photo de famille', dit: 'Un train à chaque quai, à l’arrêt, en même temps. Souriez.',
  monter(M, D) { depart(M, D, 'a', 0, { wagons: ['voyageurs'] }); D.balise('q1', -5, 0, 11); D.balise('q2', 95, 0, 11); D.objet('gare', -5, -9); D.objet('gare', 95, -9); D.limite = 45; },
  but: J => J.immobile('q1') > 1.2 && J.immobile('q2') > 1.2, rates: ['La photo est floue.', 'Il y a un quai vide sur la photo. Tonton, sans doute.'],
  etoiles: [['clic !', () => true], ['en moins de 20 s', J => J.t < 20], ['avec un seul train', J => Object.keys(J.D.trains).length === 1]] });

def({ id: 'd14', nom: 'La porte trop basse', dit: 'Passe sous l’arche de la cuisine sans décoiffer la loco. Ou passe ailleurs.',
  monter(M, D) { depart(M, D, 'a', 0, { loco: 'vieille-dame' }); D.balise('gare', 95, 0, 13, 'gare'); D.porte = { x: 20, z: 0, r: 16, h: 9.5 }; D.objet('arche', 20, 0, 0); },
  but: J => arrive(J, 'gare'), rate: (J, M, D) => J.vehicules.some(v => hyp(v.x - D.porte.x, v.z - D.porte.z) < D.porte.r && v.y < 90 && v.haut > D.porte.h) ? 'CLONG. La cheminée reste dans l’arche.' : null, rates: ['La gare attend.'],
  etoiles: [['passé sans bosse', () => true], ['en moins de 16 s', J => J.t < 16], ['en gardant la Vieille Dame', J => J.D.trains.a.loco === 'vieille-dame']] });

def({ id: 'd15', nom: 'Aller et retour', dit: 'Va chercher la lettre et rapporte-la à la maison, à gauche.',
  monter(M, D) { depart(M, D, 'a', 0); D.balise('lettre', 70, 0, 14, 'maison'); D.balise('maison', -100, 0, 16); D.objet('maison', -100, -14); D.limite = 70; },
  but: J => J.passages.some(p => p.b === 'maison' && p.t > quand(J, 'lettre')), rates: ['La lettre refroidit.', 'Le destinataire a déménagé entre-temps.'],
  etoiles: [['rapportée', () => true], ['en moins de 30 s', J => J.t < 30], ['en marche avant tout du long', J => !J.demiTours]] });

def({ id: 'd16', nom: 'Pile sur le paillasson', dit: 'Arrête la locomotive sur le paillasson et n’en bouge plus.',
  monter(M, D) { depart(M, D, 'a', 0, { consigne: .6, bout: 105 }); D.balise('paillasson', 40, 0, 9); D.decor('tapis', 40, 0, 18, 14); D.limite = 30; },
  but: J => J.immobile('paillasson', true) > 2, rates: ['Raté le paillasson. Les bottes sont pleines de boue.', 'Il a glissé à côté, avec un air innocent.'],
  etoiles: [['essuie tes roues', () => true], ['en moins de 12 s', J => J.t < 12], ['au centimètre : 3 cm du centre', J => J.ecartCentre('paillasson') < 3]] });

def({ id: 'd17', nom: 'La soupe', dit: 'Porte la soupe à table avant qu’elle refroidisse, sans la renverser dans les virages.',
  monter(M, D) { depart(M, D, 'a', 0, { loco: 'soupiere', consigne: .8 }); D.balise('table', 95, 0, 13, 'gare'); D.interdit(20, 0, 24, 'Le saladier ! La soupe dans la salade.', 92); D.limite = 24; },
  but: J => arrive(J, 'table') && J.penche < .2, rate: J => J.penche >= .2 ? 'Le potage est sur la nappe.' : J.t >= 23.9 ? 'La soupe est froide. Mamie aussi.' : null, rates: ['La soupe est froide.'],
  etoiles: [['servie chaude', () => true], ['à peine un clapotis', J => J.penche < .12], ['en moins de 15 s', J => J.t < 15]] });

def({ id: 'd18', nom: 'Le grand train', dit: 'Arrive à la gare avec six wagons, sans en semer.',
  monter(M, D) { depart(M, D, 'a', 0, { loco: 'grosse-berthe', wagons: [], s: 40, bout: -10 }); D.balise('gare', 95, 0, 13, 'gare'); },
  but: J => arrive(J, 'gare') && J.wagons('a') >= 6, rate: J => arrive(J, 'gare') && J.wagons('a') < 6 ? 'La gare compte les wagons. Il en manque.' : null, rates: ['Six wagons attendent au dépôt.'],
  etoiles: [['six à l’arrivée', () => true], ['en moins de 9 s', J => J.t < 9], ['huit wagons', J => J.wagons('a') >= 8]] });

def({ id: 'd19', nom: 'Les trois goûters', dit: 'Les trois gares veulent leur goûter : il faut un train à chacune.',
  monter(M, D) { depart(M, D, 'a', 0, { wagons: ['bonbons'] }); D.balise('g1', 25, -40, 15, 'halte'); D.balise('g2', 88, 0, 15, 'halte'); D.balise('g3', 25, 42, 15, 'halte'); D.limite = 70; },
  but: J => arrive(J, 'g1') && arrive(J, 'g2') && arrive(J, 'g3'), rates: ['Une gare a le ventre qui gargouille.', 'Il manque un goûter. Émeute.'],
  etoiles: [['tout le monde a goûté', () => true], ['en moins de 30 s', J => J.t < 30], ['avec un seul train', J => Object.keys(J.D.trains).length === 1]] });

def({ id: 'd20', nom: 'La Compagnie', dit: 'Trois trains roulent une minute : chacun doit saluer la grande gare deux fois, sans catastrophe.',
  monter(M, D) { depart(M, D, 'a', -45); depart(M, D, 'b', 0, { loco: 'bulldog' }); depart(M, D, 'c', 45, { loco: 'postale' }); D.balise('gare', 55, 0, 20, 'gare'); D.limite = 90; },
  but: J => ['a', 'b', 'c'].every(c => J.passages.filter(p => p.b === 'gare' && p.cle === c).length >= 2) && !J.tombes, rates: ['Le chef de gare a compté. Il n’est pas content.', 'La Compagnie convoque une réunion.'],
  etoiles: [['tout tourne', () => true], ['en moins de 60 s', J => J.t < 60], ['avec six wagons en tout', J => J.wagons('a') + J.wagons('b') + J.wagons('c') >= 6]] });

GR.voiePres = function (M, x, z) { let m = null, id = null; const r = {}; for (const k in M.voies) { GR.voies.courbe(M, k).proche(x, Y + 1, z, r); if (m === null || r.d < m) { m = r.d; id = k; } } return id; };

/* ───────── monter un plateau dans un monde vide ───────── */
DF.def = (id) => L.find(q => q.id === id);
DF.monter = function (M, id, seulement) {
  const df = DF.def(id), D = { id, trains: {}, balises: {}, interdits: [], decors: [], objets: [], limite: 60, protege: df.protege !== false };
  D.balise = (b, x, z, r, modele, y) => { D.balises[b] = { x, z, r, y: y || Y, modele: modele || null }; if (modele && !seulement) outils.objet(M, modele, x, z - (modele === 'tasse-tour' ? 0 : 9), 0); };
  D.interdit = (x, z, r, phrase, ymax) => D.interdits.push({ x, z, r, phrase, ymax: ymax || 200 });
  D.decor = (genre, x, z, l, p) => D.decors.push({ genre, x, z, l, p });
  D.butte = (pts, rayon, haut) => { if (seulement) return; const T = M._relief || (M._relief = GR.relief(M)), m = pts[pts.length >> 1]; for (let i = 0; i < 60 && GR.hauteurSol(M, 'table', m[0], m[1]) < Y + haut; i++) T.coup({ support: 'table', genre: 'monter', trait: pts, rayon, force: 1, sansTrace: true }); };
  D.objet = (modele, x, z, ry) => { if (!seulement) outils.objet(M, modele, x, z, ry); };
  if (!seulement) M.faire({ op: 'reglage', champs: { protege: D.protege }, sansTrace: true });
  if (seulement) { /* le plateau est déjà bâti : on ne relit que les balises et les interdits */
    const faux = GR.monde(); const F = DF.monter(faux, id); for (const k in F.trains) F.trains[k].id = null; return F; }
  df.monter(M, D);
  return D;
};

/* ───────── l'arbitre ───────── */
DF.arbitre = function (M, R, D) {
  const df = DF.def(D.id), J = { D, etat: 'pret', t: 0, message: '', etoiles: [] }; let dedans, stop, tombes;
  const fiche = (d) => GR.mecanique(d);
  function zero() { J.t = 0; J.passages = []; J.tombes = 0; J.chocs = 0; J.demiTours = 0; J.penche = 0; J.envers = 0; J.proche = 1e9; J.vehicules = []; J.libres = []; J.message = ''; J.etoiles = []; dedans = {}; stop = {}; }
  zero();
  const cleDe = (id) => { for (const k in D.trains) if (D.trains[k].id === id) return k; return null; };
  J.wagons = (k) => { const t = D.trains[k], T = t && M.trains[t.id]; return T ? T.vehicules.filter(v => !fiche(v).moteur).length : 0; };
  J.longueur = () => GR.voies.longueurTotale(M);
  J.tous = (f, vite) => Object.values(D.trains).every(t => R.trains[t.id] && !R.trains[t.id].hors && f(Math.abs(R.trains[t.id].v)));
  J.immobile = (b, loco) => stop[b + (loco ? '!' : '')] || 0;
  J.ecartCentre = (b) => { const B = D.balises[b]; let m = 1e9; for (const v of J.vehicules) if (v.i === 0) m = Math.min(m, hyp(v.x - B.x, v.z - B.z)); return m; };
  J.ecart = (s) => { const p = J.passages.filter(q => q.b === 'cloche').map(q => q.t), n = p.length; return n < 3 ? 9 : Math.max(Math.abs(p[n - 1] - p[n - 2] - s), Math.abs(p[n - 2] - p[n - 3] - s)); };
  const off = R.ecouter(e => {
    if (J.etat !== 'court') return;
    if (e.genre === 'deraille' || e.genre === 'envol') J.tombes++; else if (e.genre === 'choc') { const a = e.ids && cleDe(e.ids[0]), b = e.ids && cleDe(e.ids[1]); if (a && b && a !== b) J.chocs++; } else if (e.genre === 'demi-tour') J.demiTours++;
  });
  J.partir = function () {
    zero(); J.etat = 'court';
    for (const k in D.trains) { const t = D.trains[k], T = M.trains[t.id]; if (!T) continue; const c = t.consigne === undefined ? .5 : t.consigne; R.conduire(t.id, { auto: true, consigne: c }); T.consigne = c; }
  };
  /* les trains reviennent au départ ; ce que le joueur a construit reste */
  J.recommencer = function () {
    J.etat = 'pret'; R.remettre(); for (const k in D.trains) { const t = D.trains[k]; let voie = t.voie; if (!M.voies[voie]) voie = GR.voiePres(M, -90, t.z || 0); outils.train(M, D, k, { voie }); } zero();
  };
  J.pas = function (dt) {
    if (J.etat !== 'court') return J.etat;
    J.t += dt; J.vehicules = []; J.libres = [];
    for (const k in D.trains) {
      const t = D.trains[k], v = R.trains[t.id], T = M.trains[t.id]; if (!v || !T || v.hors) continue; if (t.z === undefined && v.vehicules[0].y > 0) t.z = v.vehicules[0].z;
      v.vehicules.forEach((o, i) => {
        if (o.etat === 'range') return; const f = fiche(T.vehicules[i]), q = o.q, e = { x: o.x, y: o.y, z: o.z, v: o.etat === 'rail' ? v.v : 99, i, cle: k, haut: f.haut };
        J.vehicules.push(e); if (o.etat === 'libre') J.libres.push(e); else if (o.etat === 'rail') { J.penche = Math.max(J.penche, Math.abs(o.penche || 0)); const haut = 1 - 2 * (q[0] * q[0] + q[2] * q[2]); if (haut < -.6) J.envers += dt; }
      });
    }
    for (let a = 0; a < J.vehicules.length; a++) for (let b = a + 1; b < J.vehicules.length; b++) { const p = J.vehicules[a], q = J.vehicules[b]; if (p.cle !== q.cle) J.proche = Math.min(J.proche, hyp(p.x - q.x, p.z - q.z)); }
    for (const b in D.balises) {
      const B = D.balises[b], la = {}; let ici = false, arret = false, loco = false;
      for (const v of J.vehicules) {
        const in_ = hyp(v.x - B.x, v.z - B.z) < B.r && Math.abs(v.y - B.y - 1) < 6;
        if (in_) la[v.cle] = true;
        if (in_ && Math.abs(v.v) < .6) { arret = true; if (v.i === 0) loco = true; }
        ici = ici || in_;
      }
      for (const k in D.trains) { const c = b + ':' + k; if (la[k] && !dedans[c]) J.passages.push({ b, cle: k, t: J.t }); dedans[c] = !!la[k]; }
      stop[b] = arret ? (stop[b] || 0) + dt : 0; stop[b + '!'] = loco ? (stop[b + '!'] || 0) + dt : 0;
    }
    let rate = null;
    for (const I of D.interdits) if (!rate && J.vehicules.some(v => hyp(v.x - I.x, v.z - I.z) < I.r && v.y < I.ymax)) rate = I.phrase;
    if (!rate && df.rate) rate = df.rate(J, M, D);
    if (!rate && df.but(J, M, D)) { J.etat = 'gagne'; J.etoiles = df.etoiles.map((e, i) => i === 0 || !!e[1](J, M, D)); J.message = 'Gagné !'; return J.etat; }
    if (!rate && J.t > D.limite) rate = df.rates[Math.floor(J.t * 7) % df.rates.length];
    if (rate) { J.etat = 'rate'; J.message = rate; }
    return J.etat;
  };
  J.fin = () => off();
  return J;
};

/* ═════════ dans la page ═════════ */
if (G.document) (function () {
  const d = G.document, CLE = 'voyages.grenier.';
  const lire = (k) => { try { return JSON.parse(localStorage.getItem(CLE + k)); } catch (e) { return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem(CLE + k, JSON.stringify(v)); } catch (e) { /* */ } };
  DF.etoiles = () => lire('defis') || {};
  const css = '#df-barre{position:fixed;left:50%;transform:translateX(-50%);top:62px;z-index:7;background:#fff4daf5;border:2.5px solid #2a1c2e;border-radius:16px;padding:5px 8px;display:flex;gap:8px;align-items:center;max-width:min(760px,96vw);font-size:14px}#df-barre p{flex:1;min-width:150px}#df-barre button{padding:0 12px;white-space:nowrap}#df-barre .va{background:#8fd66b}#df-liste{position:fixed;inset:0;z-index:12;background:#3a231cee;overflow:auto;padding:10px}#df-liste h2{color:#fff4da;margin:0 60px 8px 4px}#df-liste>div{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}#df-liste .c{flex-direction:column;min-height:76px;padding:6px}#df-liste i{font-style:normal;color:#e08a00;letter-spacing:2px}#df-fermer{position:fixed;right:12px;top:8px}.df-bal{position:fixed;left:0;top:0;pointer-events:none;z-index:3;border:3px dashed #ffd23c;border-radius:50%;box-shadow:0 0 0 2px #2a1c2e}.df-bal span{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);white-space:nowrap;background:#fff4da;border:2px solid #2a1c2e;border-radius:9px;padding:0 7px;font-size:12px}.df-bal.non{border-color:#e8452f;background:#e8452f22}';
  const el = (t, c, h, p) => { const e = d.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; if (p) p.appendChild(e); return e; };
  const etoile = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  /* la page se recharge pour changer de plateau : sans repasser par l'écran d'attente */
  const direct = () => { if (!/sans-attente/.test(location.href)) try { history.replaceState(history.state, '', location.href.split('#')[0] + (location.hash ? location.hash + '&' : '#') + 'sans-attente'); } catch (e) { /* tant pis, l'écran d'attente s'affichera */ } };
  DF.lancer = function (id) {
    const P = GR.page, m = GR.monde(), D = DF.monter(m, id); m.nom = 'Défi';
    const dn = m.enregistrer(); const courant = lire('courant'); if (courant !== 'defi') ecrire('avantDefi', courant);
    P.sauver(); ecrire('r.defi', dn); ecrire('defiId', id); ecrire('defiTrains', D.trains); direct(); P.changerReseau('defi');
  };
  DF.quitter = function () {
    const P = GR.page, av = lire('avantDefi'); ecrire('liste', P.reseaux().filter(q => q.id !== 'defi')); direct(); P.changerReseau(av || 'r' + Date.now().toString(36));
  };
  DF.ouvrirListe = function () {
    const f = el('div', '', '', d.body); f.id = 'df-liste'; el('h2', '', 'Les défis', f); const g = el('div', '', '', f), s = DF.etoiles();
    const x = el('button', 'rond', '✕', f); x.id = 'df-fermer'; x.onclick = () => f.remove();
    L.forEach((q, i) => { const b = el('button', 'c', '<b>' + (i + 1) + '. ' + q.nom + '</b><i>' + etoile(s[q.id] || 0) + '</i>', g); b.onclick = () => DF.lancer(q.id); });
  };
  function jouer() {
    const P = GR.page, M = P.M, R = P.R, id = lire('defiId'), df = DF.def(id); if (!df) return DF.quitter();
    ecrire('liste', P.reseaux().filter(q => q.id !== 'defi'));
    const D = DF.monter(M, id, true), T = lire('defiTrains') || {}; D.trains = T;
    M.faire({ op: 'reglage', champs: { protege: D.protege }, sansTrace: true });
    for (const k in T) { if (M.trains[T[k].id]) M.faire({ op: 'train-', id: T[k].id, sansTrace: true }); T[k].id = null; outils.train(M, D, k); }
    const J = DF.courant = DF.arbitre(M, R, D);
    const barre = el('div', '', '', d.body); barre.id = 'df-barre'; const txt = el('p', '', '', barre);
    const va = el('button', 'va', 'Partir !', barre), encore = el('button', '', 'Au départ', barre), aide = el('button', 'rond', '?', barre), sort = el('button', '', 'Quitter', barre);
    const dit = () => { txt.innerHTML = '<b>' + df.nom + '</b> · ' + df.dit; }; dit();
    va.onclick = () => { if (J.etat !== 'pret') J.recommencer(); J.partir(); dit(); };
    encore.onclick = () => { J.recommencer(); dit(); };
    aide.onclick = () => P.toast(df.etoiles.map((e, i) => etoile(i + 1).slice(0, i + 1) + ' ' + e[0]).join('<br>'), null, 6000);
    sort.onclick = DF.quitter;
    const marques = []; const marque = (x, y, z, r, cl, nom) => { marques.push({ x, y, z, r, e: el('div', 'df-bal ' + cl, nom ? '<span>' + nom + '</span>' : '', d.body) }); };
    const NOMS = { gare: 'Gare', rive: 'Arrivée', haut: 'Gare perchée', fin: 'Arrivée', gA: 'Quai 1', gB: 'Quai 2', rouge: '1. Rouge', bleue: '2. Bleue', verte: '3. Verte', cloche: 'Cloche', toi: 'Ton arrivée', lui: 'Arrivée du jaune', q1: 'Quai 1', q2: 'Quai 2', tour: 'La tour', lettre: 'La lettre', maison: 'La maison', paillasson: 'Paillasson', table: 'À table', g1: 'Goûter', g2: 'Goûter', g3: 'Goûter' };
    const INTERDITS = { d01: 'Bol de lait', d02: 'Rivière', d08: 'Queue du chat', d17: 'Saladier' };
    for (const b in D.balises) { const B = D.balises[b]; marque(B.x, B.y + 1, B.z, B.r, '', NOMS[b]); }
    D.interdits.forEach((I, k) => marque(I.x, Y + 1, I.z, I.r, 'non', k === 0 ? INTERDITS[id] : ''));
    if (D.chat) marque(D.chat.x, Y + 1, D.chat.z, D.chat.r, 'non', 'Doucement : chat');
    let avant = performance.now(), etat = 'pret';
    (function image(t) {
      const dt = Math.min(.1, Math.max(0, (t - avant) / 1000)); avant = t; J.pas(dt);
      if (J.etat !== etat) {
        etat = J.etat;
        if (etat === 'rate') { txt.innerHTML = '<b>' + J.message + '</b> On recommence !'; setTimeout(() => { if (J.etat === 'rate') J.recommencer(); }, 1800); }
        if (etat === 'gagne') { const n = J.etoiles.filter(Boolean).length, s = DF.etoiles(); s[id] = Math.max(s[id] || 0, n); ecrire('defis', s); txt.innerHTML = '<b>' + etoile(n) + ' Gagné !</b> ' + df.etoiles.map((e, i) => (J.etoiles[i] ? '✔ ' : '· ') + e[0]).join(' — '); if (P.S && P.son) P.S.jouer('sifflet'); else if (P.jouer) P.jouer('sifflet'); if (GR.defis.surGagne) GR.defis.surGagne(id, n); }
      }
      for (const m of marques) { const c = P.V.projeter && P.V.projeter(m.x, m.y, m.z), q = c && P.V.projeter(m.x + m.r, m.y, m.z), s = m.e.style; if (!c || !q) { s.display = 'none'; continue; } const r = Math.max(8, hyp(q.x - c.x, q.y - c.y)); s.display = 'block'; s.width = 2 * r + 'px'; s.height = 1.25 * r + 'px'; s.transform = 'translate(' + (c.x - r - 3) + 'px,' + (c.y - .62 * r - 3) + 'px)'; }
      requestAnimationFrame(image);
    })(avant);
  }
  const oublierPlateau = () => { if (lire('courant') !== 'defi') { const l = lire('liste') || []; if (l.some(q => q.id === 'defi')) ecrire('liste', l.filter(q => q.id !== 'defi')); } };
  const attendre = setInterval(() => {
    const P = GR.page; if (!P || !P.ouvert) return; clearInterval(attendre);
    el('style', '', css, d.head);
    /* bouton retour d'Android : un niveau à la fois ; dans un défi, les panneaux de l'atelier d'abord, puis on rentre chez soi */
    if (G.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(() => {
      const f = d.getElementById('df-liste'); if (f) { f.remove(); return true; }
      if (lire('courant') === 'defi') { if (!(GR.atelier && GR.atelier.retour())) DF.quitter(); return true; }
      return false;
    });
    if (lire('courant') === 'defi') jouer(); else oublierPlateau(); /* la liste s'ouvre par « Découvrir » (gr-carnet.js) */
  }, 300);
})();
})(typeof window !== 'undefined' ? window : globalThis);
