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
  objet(M, modele, x, z, ry, ech) { return M.faire({ op: 'objet+', sansTrace: true, objet: { modele, support: 'table', x, y: GR.hauteurSol(M, 'table', x, z), z, ry: ry || 0, ech: ech || 1 } }); },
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

/* ───────── quelques objets à nous : ce qu'aucune boîte du grenier ne contenait ───────── */
if (GR.modele) {
  const rond = (f, contenu, bord) => { f.cylindre(7.6, 10, 3.2, { cotes: 22, couleur: bord }); f.tore(9.6, .7, { y: 3.2, cotes: 22, couleur: bord }); f.cylindre(9.1, 9.1, .5, { y: 3, cotes: 22, couleur: contenu, brille: .6 }); };
  GR.modele('df-bol', { taille: [26, 4, 20], nom: 'Bol de lait', fabrique(f) { rond(f, '#fffdf4', '#4f8fd0'); f.boite(5, .7, 1.6, { x: 12, y: 3.4, rz: .25, couleur: '#c9ced8', brille: .8 }); f.sphere(1.8, { x: 15.5, y: 4.4, ey: .4, couleur: '#c9ced8', brille: .8 }); } });
  GR.modele('df-saladier', { taille: [20, 6, 20], nom: 'Saladier', fabrique(f) { rond(f, '#6fbf4a', '#e2a33b'); for (let i = 0; i < 9; i++) f.sphere(2.2, { x: Math.cos(i * 2.4) * (2 + i % 3 * 2), y: 3.8, z: Math.sin(i * 2.4) * (2 + i % 3 * 2), ey: .6, couleur: i % 4 === 1 ? '#e2463b' : i % 4 === 3 ? '#f2a23c' : '#8fd05a', bosses: .5 }); } });
  GR.modele('df-fanion', { taille: [9, 16, 4], nom: 'Fanion', fabrique(f) { f.cylindre(2.2, 1.8, .8, { couleur: '#7a4b33' }); f.cylindre(.45, .45, 15, { y: .5, couleur: '#fff4da' }); f.prisme([[0, 15.5], [9, 12.8], [0, 10]], .5, { couleur: '#e2463b' }); f.sphere(.9, { y: 15.8, couleur: '#ffd23c', brille: .8 }); } });
  GR.modele('df-halo', { taille: [21, 1, 21], nom: 'Halo', fabrique(f) { f.tore(10, .55, { y: .1, cotes: 30, tube: 5, couleur: '#ffd23c', lueur: 1, trait: false }); } });
  GR.modele('df-paillasson', { taille: [20, 1, 14], nom: 'Paillasson', fabrique(f) { f.boite(20, .5, 14, { couleur: '#8a5a32' }); f.boite(17, .15, 11, { y: .5, couleur: '#c99a5b', trait: false }); f.texte('SALUT', { h: 3.4, couleur: '#5a3620', y: 1, rx: -1.5708 }); } });
  /* deux piles de livres et une règle : la porte trop basse (on passe selon x, entre z = -8 et 8, sous y = 10) */
  GR.modele('df-porte', { taille: [9, 11, 30], nom: 'La porte trop basse', fabrique(f) { for (const z of [-10, 10]) ['#3f8fd8', '#e2463b', '#77c857', '#f2c14e'].forEach((c, i) => f.boite(8 - i * .5, 2.5, 6, { y: i * 2.5, z, ry: (i % 2 ? .12 : -.1), couleur: c })); f.boite(3.4, .9, 30, { y: 10, couleur: '#f4d35e' }); for (let i = -12; i <= 12; i += 3) f.boite(1.6, .15, .5, { y: 10.9, z: i, couleur: '#2a1c2e', trait: false }); } });
}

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
  monter(M, D) { depart(M, D, 'a', 0, { wagons: ['bonbons', 'bonbons'] }); D.balise('gare', 90, 0, 13, 'gare'); D.objet('df-bol', 20, 0, 0, 1.9); D.interdit(20, 0, 22, 'Plouf, des tartines au lait.', 90); },
  but: J => arrive(J, 'gare'), rates: ['Le pain est tout mou.', 'La boulangère tambourine sur le comptoir.'],
  etoiles: [['livré', () => true], ['en moins de 14 s', J => J.t < 14], ['avec 260 cm de rails au plus', J => J.longueur() <= 260]] });

def({ id: 'd02', nom: 'La rivière boudeuse', dit: 'Passe de l’autre côté sans mouiller une roue.',
  monter(M, D) { depart(M, D, 'a', 0); D.balise('rive', 95, 0, 13, 'gare'); D.interdit(-6, 0, 9, 'Un train amphibie ? Pas celui-là.', 82); D.interdit(-6, 18, 10, 'Glou.', 82); D.interdit(-6, -18, 10, 'Les poissons sont ravis.', 82); D.interdit(-6, 34, 9, 'Ça fait des bulles.', 82); D.riviere([[-6, -36], [-7, -12], [-4, 12], [-7, 34], [-6, 64]], 8); },
  but: J => arrive(J, 'rive'), rates: ['La rivière garde le train. Elle le rendra.', 'Ça fait des bulles.'],
  etoiles: [['de l’autre côté', () => true], ['en moins de 16 s', J => J.t < 16], ['sans quitter la table des yeux : 300 cm de rails au plus', J => J.longueur() <= 300]] });

def({ id: 'd03', nom: 'Monte là-haut', dit: 'Amène le train à la gare perchée, en haut de la butte.',
  monter(M, D) { depart(M, D, 'a', 20); D.butte([[62, 20], [78, 20], [94, 20]], 24, 9); D.teinte('paves', [[58, 20], [78, 20], [96, 20]], 17); D.balise('haut', 74, 20, 24, 'halte', Y + 9); },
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
  monter(M, D) { depart(M, D, 'a', 0, { consigne: .6 }); D.balise('gare', 95, 0, 13, 'gare'); D.chat = { x: 20, z: 12, r: 34, v: 24 }; D.objet('chat', 20, 14, 0, 2.2); D.interdit(20, 14, 9, 'Tu as roulé sur la queue. MIAOU.', 96); },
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
  monter(M, D) { depart(M, D, 'a', 0, { loco: 'vieille-dame' }); D.balise('gare', 95, 0, 13, 'gare'); D.porte = { x: 20, z: 0, r: 16, h: 9.5 }; D.objet('df-porte', 20, 0, 0); },
  but: J => arrive(J, 'gare'), rate: (J, M, D) => J.vehicules.some(v => hyp(v.x - D.porte.x, v.z - D.porte.z) < D.porte.r && v.y < 90 && v.haut > D.porte.h) ? 'CLONG. La cheminée reste dans l’arche.' : null, rates: ['La gare attend.'],
  etoiles: [['passé sans bosse', () => true], ['en moins de 16 s', J => J.t < 16], ['en gardant la Vieille Dame', J => J.D.trains.a.loco === 'vieille-dame']] });

def({ id: 'd15', nom: 'Aller et retour', dit: 'Va chercher la lettre et rapporte-la à la maison, à gauche.',
  monter(M, D) { depart(M, D, 'a', 0); D.balise('lettre', 70, 0, 14, 'maison'); D.balise('maison', -100, 0, 16); D.objet('maison', -100, -14); D.limite = 70; },
  but: J => J.passages.some(p => p.b === 'maison' && p.t > quand(J, 'lettre')), rates: ['La lettre refroidit.', 'Le destinataire a déménagé entre-temps.'],
  etoiles: [['rapportée', () => true], ['en moins de 30 s', J => J.t < 30], ['en marche avant tout du long', J => !J.demiTours]] });

def({ id: 'd16', nom: 'Pile sur le paillasson', dit: 'Arrête la locomotive sur le paillasson et n’en bouge plus.',
  monter(M, D) { depart(M, D, 'a', 0, { consigne: .6, bout: 105 }); D.balise('paillasson', 40, 0, 9); D.objet('df-paillasson', 40, 0, 0); D.limite = 30; },
  but: J => J.immobile('paillasson', true) > 2, rates: ['Raté le paillasson. Les bottes sont pleines de boue.', 'Il a glissé à côté, avec un air innocent.'],
  etoiles: [['essuie tes roues', () => true], ['en moins de 12 s', J => J.t < 12], ['au centimètre : 3 cm du centre', J => J.ecartCentre('paillasson') < 3]] });

def({ id: 'd17', nom: 'La soupe', dit: 'Porte la soupe à table avant qu’elle refroidisse, sans la renverser dans les virages.',
  monter(M, D) { depart(M, D, 'a', 0, { loco: 'soupiere', consigne: .8 }); D.balise('table', 95, 0, 13, 'gare'); D.objet('df-saladier', 20, 0, 0, 2.1); D.interdit(20, 0, 24, 'Le saladier ! La soupe dans la salade.', 92); D.limite = 24; },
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
/* quelques plateaux à une autre heure ou une autre saison */
DF.CIELS = { d02: [9, 'printemps'], d07: [10, 'printemps'], d08: [22.5, 'ete'], d11: [18.5, 'ete'], d13: [16.5, 'automne'], d16: [11, 'hiver'], d19: [13, 'printemps'], d20: [19, 'automne'] };
/* décors : début */
/* un thème et une blague par plateau ; places calculées à l'écart des voies de toutes les solutions essayées */
DF.DECOR = {
  d01: [['boulangerie',68,-50,0.04],['boulanger',56,-52,0.04],['hab-boulangere',72,-40,-0.04],['maison',82,-42,0.12],['maison',90,-54,0.12],['cafe',100,-38,0.04],['theiere',-16,-54,-0.36],['chien',60,-58,0.04],['pigeons',84,34,-0.2],['pigeons',90,38,-0.04],['arbre-eponge',102,12,-0.2],['arbre-eponge',110,12,0.04],['arbre-eponge',64,-16,-0.2],['fleurs',78,40,0.04],['fleurs',90,28,-0.04],['reveil',110,-22,-0.04]],
  d02: [['chalet',-32,-52,-0.2],['pecheur',-20,-56,-0.52],['hab-pecheur',-28,-42,-0.28],['canard',-6,-48,-0.44],['canard',0,-48,-0.36],['canard',-40,-44,-0.28],['hab-scaphandrier',-42,-56,-0.28],['saule',-52,-50,-0.36],['saule',-80,-16,-0.52],['sapin',-80,12,-0.36],['sapin',-88,12,-0.2],['rocher',-80,42,-0.36],['rocher',-90,38,-0.44],['hab-explorateur',-72,42,-0.52],['bille-goutte',-102,-22,-0.2]],
  d03: [['chalet',106,12,0.12],['hab-lectrice',102,30,-0.04],['hab-alpiniste',102,40,-0.04],['rocher',110,34,-0.12],['rocher',104,48,-0.12],['sapin',98,2,-0.12],['sapin',48,8,-0.2],['sapin',-76,-46,-0.2],['bougie',-70,-46,-0.52],['domino',-94,-46,-0.44],['domino',-54,-46,-0.44],['domino',-74,-26,-0.44],['fleurs',-72,-54,-0.44],['chien',-80,-56,-0.52]],
  d04: [['fanfare',-80,42,-0.36],['hab-magicien',-90,38,-0.44],['hab-ballons',-90,46,-0.28],['hab-jumeaux',-70,38,-0.44],['chef-gare',-70,46,-0.28],['tambour',-80,-14,-0.28],['guirlande',-54,42,-0.28],['ventilateur',64,-48,-0.04],['confettis',74,-52,-0.12],['maison',50,-48,0.04],['arbre-eponge',72,-42,0.12],['arbre-eponge',58,-56,0.12],['enfants',60,-40,-0.2],['sapin',-108,-52,-0.2],['sapin',-98,-56,0.12],['arbre-eponge',-60,-52,-0.2],['maison',-36,-54,0.12],['fleurs',-20,52,-0.2],['rocher',108,52,0.12],['pommier',96,54,-0.2]],
  d05: [['maison',-76,-46,-0.2],['phono',-64,-40,-0.52],['tambour',-90,-42,-0.44],['hab-ballons',-66,-50,-0.28],['enfants',-74,-36,-0.44],['enfants',-80,-36,-0.52],['photographe',-84,-52,-0.36],['feu-artifice',-20,-50,-0.2],['guirlande',-38,-46,-0.36],['sapin',-12,-54,-0.44],['sapin',-12,-46,-0.28],['hab-papillons',-24,-56,-0.44],['fleurs',-20,-40,-0.2]],
  d06: [['clocher',64,-48,-0.04],['mairie',82,-48,-0.2],['sablier',56,-52,0.04],['reveil',52,-44,-0.12],['reveil',64,-36,-0.2],['chef-gare',70,-54,0.12],['hab-chef-gare',70,-42,-0.04],['hab-controleuse',92,42,-0.2],['arbre-eponge',80,12,0.04],['arbre-eponge',72,12,-0.2],['pommier',62,12,-0.2],['fleurs',84,48,-0.12],['voyageurs',98,42,-0.12]],
  d07: [['maison',-20,-50,-0.2],['maison',-34,-54,-0.2],['maison',-6,-54,-0.36],['ecole',-32,-34,-0.44],['hab-facteur',-12,-44,-0.44],['facteur',-18,-40,-0.44],['chien',-6,-42,-0.52],['hab-chien-imper',-80,42,-0.36],['pommier',-80,12,-0.36],['pommier',-92,12,-0.52],['fleurs',-88,42,-0.2],['fleurs',-72,42,-0.52],['oie',-80,36,-0.28],['sapin',60,52,-0.2],['sapin',70,56,0.12],['arbre-eponge',100,54,-0.2],['rocher',-108,54,0.12],['canard',24,56,-0.2],['fleurs',-48,54,0.12]],
  d08: [['maison',42,-14,-0.12],['dormeur',84,34,-0.2],['lampe-poche',96,38,0.04],['bougie',80,38,-0.04],['bougie',78,32,-0.12],['globe-neige',80,12,0.04],['hab-fantome',84,28,-0.12],['souris',-76,-46,-0.2],['souris',-72,-42,-0.2],['hab-souris-diplomate',-80,-42,-0.44],['sapin',-70,-48,-0.36],['sapin',-82,-48,-0.52],['sapin',-76,-52,-0.52]],
  d09: [['hab-garde-barriere',-80,38,-0.44],['vache',-80,56,-0.28],['vache',-92,54,-0.28],['vache',-100,50,-0.2],['mouton',-110,42,-0.36],['mouton',-110,54,-0.52],['mouton',-110,18,-0.44],['pommier',92,-56,0.04],['pommier',52,-22,0.12],['cheminot',62,-42,0.12],['chalet',-100,-52,-0.2],['sapin',-84,-56,0.12],['sapin',-70,-54,-0.2],['arbre-eponge',-8,56,0.12],['fleurs',20,56,-0.2],['rocher',104,52,0.12]],
  d10: [['cafe',-76,-46,-0.2],['theiere',-56,-46,-0.2],['verre',-64,-38,-0.28],['verre',-88,-40,-0.44],['hab-cuisinier',-90,-46,-0.52],['mouette-pain',-64,-54,-0.2],['poivrier',-68,-34,-0.52],['maison',-20,-50,-0.2],['maison',-34,-54,-0.2],['maire',-10,-50,-0.2],['pigeons',-30,-44,-0.28],['arbre-eponge',-10,-56,-0.52],['fleurs',-10,-42,-0.44]],
  d11: [['gong',64,-48,-0.04],['xylo-do',74,-50,0.12],['xylo-mi',54,-50,0.12],['xylo-sol',72,-40,-0.04],['triangle',58,-42,-0.2],['fanfare',86,-44,-0.2],['chef',64,-56,-0.2],['phono',84,12,-0.04],['hab-contrebassiste',84,34,-0.2],['boite-musique',94,32,-0.04],['arbre-eponge',94,12,-0.04],['arbre-eponge',74,12,-0.04],['enfants',78,34,0.12]],
  d12: [['maire',-20,-50,-0.2],['hab-cycliste',-26,-50,-0.28],['chien',-14,-50,-0.52],['enfants',-20,-56,-0.52],['guirlande',-20,-18,-0.36],['confettis',-30,-56,-0.52],['appareil-photo',-8,-56,-0.36],['tambour',-80,12,-0.36],['voyageurs',-80,42,-0.36],['sapin',-92,12,-0.52],['sapin',-68,12,-0.2],['sapin',-100,12,-0.36],['hab-ballons',-86,42,-0.44],['arbre-eponge',-104,-54,-0.2],['sapin',-90,-56,0.12],['maison',-20,-56,-0.2],['sapin',30,-56,0.12],['fleurs',-40,56,-0.2],['rocher',106,54,0.12]],
  d13: [['photographe',84,34,-0.2],['appareil-photo',92,34,0.04],['hab-mariee',80,38,-0.04],['hab-jumeaux',86,40,-0.12],['hab-dame-valises',78,32,-0.12],['maison',76,-14,-0.2],['maison',60,-14,0.12],['mairie',-76,-46,-0.2],['pommier',-60,-40,-0.2],['pommier',-60,-52,-0.44],['arbre-eponge',-90,-42,-0.44],['chien',-90,-50,-0.2],['fleurs',-86,-34,-0.36]],
  d14: [['theiere',-80,-16,-0.52],['sablier',-80,12,-0.36],['tasse-tour',-90,12,-0.36],['poivrier',-80,42,-0.36],['hab-cuisinier',-86,42,-0.44],['hab-ramoneur',-74,42,-0.28],['potager',-80,30,-0.2],['potager',64,-48,-0.04],['potager',82,-48,-0.2],['maison',48,-48,-0.12],['chat',72,-36,0.04],['verre',72,-56,0.04],['fleurs',58,-36,0.12]],
  d15: [['moulin-eau',-76,-46,-0.2],['facteur',-64,-46,-0.44],['hab-fermiere-oie',-66,-40,-0.28],['oie',-86,-40,-0.28],['oie',-88,-46,-0.36],['oie',-66,-52,-0.52],['mare',-100,-38,-0.36],['champ-ble',-12,-28,-0.52],['champ-ble',10,-28,-0.36],['champ-ble',-32,-20,-0.36],['vache',-20,-54,-0.28],['pommier',-30,-56,-0.52],['chien',-12,-54,-0.44]],
  d16: [['chalet',64,-48,-0.04],['chalet',82,-48,-0.2],['hab-bonhomme-neige',54,-52,-0.12],['enfants',72,-56,0.04],['globe-neige',50,-44,0.12],['sapin',72,-38,-0.2],['sapin',56,-58,0.12],['sapin',84,12,-0.04],['sapin',92,12,-0.2],['sapin',76,12,0.12],['sapin',100,12,0.04],['chien',84,34,-0.2],['hab-ecoliere',88,38,-0.2]],
  d17: [['potager',-20,-50,-0.2],['potager',-38,-50,-0.44],['potager',-2,-54,-0.44],['hab-cuisinier',-10,-46,-0.52],['theiere',-26,-34,-0.36],['poivrier',-28,-58,-0.2],['mairie',-46,-32,-0.52],['vache',-80,42,-0.36],['chien',-88,42,-0.2],['voyageurs',-72,42,-0.52],['pommier',-80,12,-0.36],['fleurs',-84,34,-0.44],['hab-jumeaux',-84,48,-0.36]],
  d18: [['usine',84,-32,-0.12],['scierie',58,-40,0.04],['mine',32,-38,-0.2],['silo',80,12,0.04],['grue-chargement',106,-28,0.12],['hab-mecanicien',84,34,-0.2],['cheminot',88,38,-0.2],['quai-fret',-76,-46,-0.2],['chateau-eau',-56,-46,-0.2],['rocher',-94,-40,-0.52],['rocher',-94,-52,-0.36],['sapin',-62,-36,-0.28],['sapin',-62,-56,-0.28]],
  d19: [['pommier',-80,12,-0.36],['pommier',-92,12,-0.52],['pommier',-68,12,-0.2],['banane',-80,42,-0.36],['hab-ecoliere',-86,42,-0.44],['enfants',-74,42,-0.28],['enfants',-80,36,-0.28],['fleurs',64,-52,-0.12],['fleurs',74,-50,0.12],['fleurs',54,-52,-0.12],['fleurs',80,-42,-0.04],['mouton',84,-54,0.04],['mouton',92,-44,-0.12],['hab-peintre',70,-56,-0.12],['arbre-eponge',-108,-54,-0.2],['pommier',-60,-56,0.12],['sapin',20,-58,-0.2],['fleurs',-30,58,0.12],['rocher',108,56,-0.2],['sapin',96,56,0.12]],
  d20: [['mairie',-76,-26,-0.2],['clocher',-92,-32,-0.2],['ecole',-30,-20,-0.2],['maire',-76,-54,-0.36],['fanfare',-106,-28,-0.44],['maison',-92,-18,-0.52],['maison',-12,-28,-0.52],['maison',-8,-14,-0.52],['boulangerie',26,-54,-0.2],['arbre-eponge',-22,-52,-0.2],['arbre-eponge',-14,-54,-0.2],['arbre-eponge',-30,-54,-0.28],['pommier',6,-56,-0.44],['hab-astronome',-20,-58,-0.36],['voyageurs',-6,-54,-0.36]]
};
/* décors : fin */
DF.def = (id) => L.find(q => q.id === id);
DF.monter = function (M, id, seulement) {
  const df = DF.def(id), D = { id, trains: {}, balises: {}, interdits: [], decors: [], objets: [], limite: 60, protege: df.protege !== false };
  D.balise = (b, x, z, r, modele, y) => { D.balises[b] = { x, z, r, y: y || Y, modele: modele || null }; if (seulement) return; if (modele) outils.objet(M, modele, x, z - (modele === 'tasse-tour' ? 0 : 9), 0, { 'tasse-tour': 1.8, 'cloche-gare': 2.2 }[modele] || 1); outils.objet(M, 'df-halo', x, z, 0, Math.min(1.5, r / 10)); if (modele !== 'tasse-tour') outils.objet(M, 'df-fanion', x + Math.min(r, 12) * .75, z - Math.min(r, 12) * .75, 0); };
  D.interdit = (x, z, r, phrase, ymax) => D.interdits.push({ x, z, r, phrase, ymax: ymax || 200 });
  D.decor = (genre, x, z, l, p) => D.decors.push({ genre, x, z, l, p });
  D.butte = (pts, rayon, haut) => { if (seulement) return; const T = M._relief || (M._relief = GR.relief(M)), m = pts[pts.length >> 1]; for (let i = 0; i < 60 && GR.hauteurSol(M, 'table', m[0], m[1]) < Y + haut; i++) T.coup({ support: 'table', genre: 'monter', trait: pts, rayon, force: 1, sansTrace: true }); };
  D.objet = (modele, x, z, ry, ech) => { if (!seulement) outils.objet(M, modele, x, z, ry, ech); };
  D.riviere = (pts, rayon) => { if (seulement) return; const T = M._relief || (M._relief = GR.relief(M)); for (let i = 0; i < 2; i++) T.coup({ support: 'table', genre: 'riviere', trait: pts, rayon, force: 1, sansTrace: true }); };
  D.teinte = (genre, pts, rayon) => { if (seulement) return; const T = M._relief || (M._relief = GR.relief(M)); T.coup({ support: 'table', genre, trait: pts, rayon, force: 1, sansTrace: true }); };
  D.ciel = (heure, saison) => { if (!seulement) M.faire({ op: 'reglage', champs: { heure, saison, temps: { fige: true, jours: 0 } }, sansTrace: true }); };
  if (!seulement) M.faire({ op: 'reglage', champs: { protege: D.protege }, sansTrace: true });
  if (seulement) { /* le plateau est déjà bâti : on ne relit que les balises et les interdits */
    const faux = GR.monde(); const F = DF.monter(faux, id); for (const k in F.trains) F.trains[k].id = null; return F; }
  df.monter(M, D);
  for (const o of (DF.DECOR && DF.DECOR[id]) || []) D.objet(o[0], o[1], o[2], o[3], 1.4);
  const c = (DF.CIELS || {})[id] || [15, 'ete']; D.ciel(c[0], c[1]);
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
  const css = '#df-barre{position:fixed;left:50%;transform:translateX(-50%);top:max(calc(var(--mn-haut,0px) + 4px),10px);z-index:7;background:#fff4daf5;border:2.5px solid #2a1c2e;border-radius:16px;padding:6px 12px;width:max-content;max-width:min(620px,calc(100vw - 150px - var(--mn-droite,0px)));font-size:14px;text-align:center;pointer-events:none}@media (max-height:460px){#df-barre{font-size:12.5px;padding:4px 10px}}body.gr-nu #df-barre,body.gr-nu .df-bal{display:none}#df-liste{position:fixed;inset:0;z-index:12;background:#3a231cee;display:flex;flex-direction:column;overflow:hidden;padding:max(var(--mn-haut,0px),10px) max(10px,var(--mn-droite,0px)) max(var(--mn-bas,0px),64px) max(10px,var(--mn-gauche,0px))}#df-liste h2{flex:none;min-height:50px;color:#fff4da;margin:0 0 4px 4px}#df-liste>div{flex:1;min-height:0;overflow:auto;align-content:start;display:grid;grid-auto-rows:max-content;grid-template-columns:repeat(auto-fill,minmax(196px,1fr));gap:8px}#df-liste .c{flex-direction:column;min-height:76px;padding:6px;gap:2px}#df-liste canvas{width:100%;height:auto;aspect-ratio:16/9;border-radius:9px;background:#f2dcb0}#df-liste i{font-style:normal;color:#e08a00;letter-spacing:2px}#df-fermer{position:fixed;right:max(70px,calc(var(--mn-droite,0px) + 4px));top:max(var(--mn-haut,0px),8px)}.df-bal{position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:3;transition:opacity .5s;opacity:0}.df-bal.vu{opacity:1}.df-bal span{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);white-space:nowrap;background:#fff4da;border:2px solid #2a1c2e;border-radius:9px;padding:0 7px;font-size:12px}.df-bal.non span{background:#ffd9d0}';
  const el = (t, c, h, p) => { const e = d.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; if (p) p.appendChild(e); return e; };
  const etoile = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  /* la page se recharge pour changer de plateau : sans repasser par l'écran d'attente */
  const direct = () => { if (!/sans-attente/.test(location.href)) try { history.replaceState(history.state, '', location.href.split('#')[0] + (location.hash ? location.hash + '&' : '#') + 'sans-attente'); } catch (e) { /* tant pis, l'écran d'attente s'affichera */ } };
  DF.lancer = function (id) {
    const P = GR.page, m = GR.monde(), D = DF.monter(m, id); m.nom = 'Défi';
    const dn = m.enregistrer(); const courant = lire('courant'); if (courant !== 'defi') ecrire('avantDefi', courant);
    /* sauver d'abord, puis détacher le monde : sinon le changement de réseau réécrirait l'ancien plateau par-dessus le nouveau (un défi lancé depuis un défi) */
    P.sauver(); P.M = null; ecrire('r.defi', dn); ecrire('defiId', id); ecrire('defiTrains', D.trains); direct(); P.changerReseau('defi');
  };
  DF.quitter = function () {
    const P = GR.page, av = lire('avantDefi'); ecrire('liste', P.reseaux().filter(q => q.id !== 'defi')); direct(); P.changerReseau(av || 'r' + Date.now().toString(36));
  };
  /* la vignette : le plateau en petit, dessiné à plat d'après ses vrais objets ; une par image, puis gardée */
  const faites = new Map(), CLE_VG = 'voyages.grenier.vg3.';
  /* un générateur : il rend la main souvent, la liste peint chaque vignette en plusieurs petites tâches ; DF.vignette la fait d'une traite */
  function* dessinerVignette(cv, id) {
    const x = cv.getContext('2d'), W = cv.width, H = cv.height, M = GR.monde(), D = DF.monter(M, id), k = W / 248, cp = Math.cos(.98), sp = Math.sin(.98);
    yield;
    const pt = (a, y, z) => [W / 2 + a * k, H * .52 + (z * sp - (y - Y) * cp) * k];
    const forme = (pts, c, trait) => { x.beginPath(); pts.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fillStyle = c; x.fill(); if (trait) { x.lineWidth = trait; x.strokeStyle = '#2a1c2e'; x.stroke(); } };
    const ciel = (DF.CIELS || {})[id] || [15, 'ete'], sol = { hiver: '#eef4fb', automne: '#c9a645', printemps: '#8fd45c', ete: '#7cc652' }[ciel[1]];
    x.fillStyle = '#f2dcb0'; x.fillRect(0, 0, W, H);
    forme([pt(-120, Y, 65), pt(120, Y, 65), pt(120, Y - 10, 65), pt(-120, Y - 10, 65)], '#9a5f38', 1.5); forme([pt(-120, Y, -65), pt(120, Y, -65), pt(120, Y, 65), pt(-120, Y, 65)], sol, 1.5);
    const ligne = (pts, c, l) => { x.beginPath(); pts.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.lineJoin = x.lineCap = 'round'; x.lineWidth = l; x.strokeStyle = c; x.stroke(); };
    if (id === 'd02') ligne([[-6, -62], [-7, -12], [-4, 12], [-7, 34], [-6, 64]].map(q => pt(q[0], Y, q[1])), '#4fc0ee', 17 * k);
    if (id === 'd03') { x.beginPath(); const c = pt(78, Y, 20); x.ellipse(c[0], c[1], 40 * k, 27 * k, 0, 0, 7); x.fillStyle = '#a8693c'; x.fill(); }
    for (const v in M.voies) { const c = GR.voies.courbe(M, v), pts = [], e = {}; for (let s = 0; s <= c.longueur; s += 4) { c.en(s, e); pts.push(pt(e.x, e.y, e.z)); } ligne(pts, '#2a1c2e', 5.5 * k); ligne(pts, '#d99a5b', 3.4 * k); ligne(pts, '#4a5668', 1.2 * k); }
    const tris = [];
    const poser = (s, m, coul) => {
      if (!s) return; const g = s.geometrie, p = g.position, n = g.normale, col = g.couleur, I = g.index, N = p.length / 3, Q = new Float32Array(N * 3), L = new Float32Array(N);
      for (let i = 0; i < N; i++) { const a = p[i * 3], b = p[i * 3 + 1], c = p[i * 3 + 2], X = m[0] * a + m[1] * b + m[2] * c + m[3], Yy = m[4] * a + m[5] * b + m[6] * c + m[7], Z = m[8] * a + m[9] * b + m[10] * c + m[11], q = pt(X, Yy, Z); Q[i * 3] = q[0]; Q[i * 3 + 1] = q[1]; Q[i * 3 + 2] = Z * cp + (Yy - Y) * sp; L[i] = (m[4] * n[i * 4] + m[5] * n[i * 4 + 1] + m[6] * n[i * 4 + 2]) / 127 / Math.hypot(m[4], m[5], m[6]); }
      for (let i = 0; i < I.length; i += 3) {
        const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; if ((Q[b] - Q[a]) * (Q[c + 1] - Q[a + 1]) - (Q[b + 1] - Q[a + 1]) * (Q[c] - Q[a]) >= 0) continue;
        const j = I[i], f = L[j] > .4 ? 1.06 : L[j] > -.1 ? .9 : .76, t = col[j * 4 + 3]; let r = col[j * 4], v = col[j * 4 + 1], bl = col[j * 4 + 2];
        if (t) { const h = parseInt(((coul && coul[t - 1]) || ['#e2463b', '#33465a', '#f2c14e'][t - 1]).slice(1), 16), u = r / 128; r = (h >> 16 & 255) * u; v = (h >> 8 & 255) * u; bl = (h & 255) * u; }
        tris.push([Q[a + 2] + Q[b + 2] + Q[c + 2], Q[a], Q[a + 1], Q[b], Q[b + 1], Q[c], Q[c + 1], 'rgb(' + Math.min(255, r * f | 0) + ',' + Math.min(255, v * f | 0) + ',' + Math.min(255, bl * f | 0) + ')']);
      }
    };
    for (const o of Object.values(M.objets)) { const md = GR.modeles[o.modele]; if (md) try { const base = GR.matrice({ x: o.x, y: o.y, z: o.z, ry: o.ry || 0, ech: (o.ech || 1) * (o.modele === 'df-halo' ? 1 : /^df-(bol|saladier|porte|paillasson)$/.test(o.modele) ? 1.2 : 1.75) }); poser(GR.solide(o.modele), base, md.couleurs); for (const n in md.parties || {}) { const sp = GR.solide(o.modele, n); for (const po of md.parties[n].poses || [{}]) poser(sp, GR.composer(base, GR.matrice(po)), md.couleurs); } } catch (e) { /* un objet de moins sur la vignette */ } yield; }
    for (const cle in D.trains) { const T = D.trains[cle], vo = M.voies[T.voie] ? T.voie : GR.voiePres(M, -90, 0), c = GR.voies.courbe(M, vo); let s = T.s || 60; for (const nom of [T.loco].concat(T.wagons || [])) { try { const md = GR.vehicule(nom), e = c.en(Math.max(2, s - 7), {}); poser(GR.page.solide(md), GR.matrice({ x: e.x, y: e.y, z: e.z, ry: Math.atan2(-e.tz, e.tx), ech: 1.6 }), md.couleurs); } catch (e) { /* */ } s -= 21; yield; } }
    tris.sort((a, b) => a[0] - b[0]); yield; x.lineWidth = .5; let fait = 0; for (const t of tris) { if (++fait % 250 === 0) { yield; x.lineWidth = .5; } x.beginPath(); x.moveTo(t[1], t[2]); x.lineTo(t[3], t[4]); x.lineTo(t[5], t[6]); x.closePath(); x.fillStyle = x.strokeStyle = t[7]; x.fill(); x.stroke(); }
    if (ciel[0] >= 20 || ciel[0] < 6) { x.fillStyle = 'rgba(30,40,110,.38)'; x.fillRect(0, 0, W, H); } else if (ciel[0] >= 18) { x.fillStyle = 'rgba(255,120,40,.16)'; x.fillRect(0, 0, W, H); }
  }
  DF.vignette = function (cv, id) { const g = dessinerVignette(cv, id); while (!g.next().done); };
  function peindreVignette(cv, id, fini) {
    const deja = faites.get(id) || (() => { try { return localStorage.getItem(CLE_VG + id); } catch (e) { return null; } })();
    if (deja) { const i = new Image(); i.onload = () => cv.getContext('2d').drawImage(i, 0, 0, cv.width, cv.height); i.src = deja; faites.set(id, deja); return fini(); }
    /* sur une toile à part, en mémoire (relecture immédiate), par tranches de 6 ms */
    const toile = d.createElement('canvas'); toile.width = cv.width; toile.height = cv.height; toile.getContext('2d', { willReadFrequently: true }); const g = dessinerVignette(toile, id);
    (function tranche() { try { const t0 = performance.now(); let r; do { r = g.next(); } while (!r.done && performance.now() - t0 < 6);
        if (!r.done) return setTimeout(tranche, 16); cv.getContext('2d').drawImage(toile, 0, 0); const u = toile.toDataURL('image/jpeg', .82); faites.set(id, u); try { localStorage.setItem(CLE_VG + id, u); } catch (e) { /* mémoire pleine : on repeindra */ } } catch (e) { console.warn('vignette', id, e.message); }
      fini(); })();
  }
  DF.ouvrirListe = function () {
    const f = el('div', '', '', d.body); f.id = 'df-liste'; el('h2', '', 'Les défis', f); const g = el('div', '', '', f), s = DF.etoiles();
    const x = el('button', 'rond', '✕', f); x.id = 'df-fermer'; x.onclick = () => f.remove();
    const file = [];
    L.forEach((q, i) => { const b = el('button', 'c', '', g), cv = el('canvas', '', '', b); cv.width = 320; cv.height = 180; el('b', '', (i + 1) + '. ' + q.nom, b); el('i', '', etoile(s[q.id] || 0), b); b.onclick = () => DF.lancer(q.id); file.push([cv, q.id]); });
    /* une à une, et seulement celles qu'on voit : l'ouverture de la liste ne traîne pas */
    (function suite() { if (!f.isConnected) return; const h = f.clientHeight + 120, i = file.findIndex(v => v[0].getBoundingClientRect().top < h); if (i >= 0) { const [cv, id] = file.splice(i, 1)[0]; return peindreVignette(cv, id, () => { if (file.length) setTimeout(suite, 30); }); } if (file.length) setTimeout(suite, 200); })();
  };
  function jouer() {
    const P = GR.page, M = P.M, R = P.R, id = lire('defiId'), df = DF.def(id); if (!df) return DF.quitter();
    ecrire('liste', P.reseaux().filter(q => q.id !== 'defi'));
    const D = DF.monter(M, id, true), T = lire('defiTrains') || {}; D.trains = T;
    M.faire({ op: 'reglage', champs: { protege: D.protege }, sansTrace: true });
    for (const k in T) { if (M.trains[T[k].id]) M.faire({ op: 'train-', id: T[k].id, sansTrace: true }); T[k].id = null; outils.train(M, D, k); }
    const J = DF.courant = DF.arbitre(M, R, D);
    const barre = el('div', '', '', d.body); barre.id = 'df-barre'; const txt = el('p', '', '', barre);
    const dit = () => { txt.innerHTML = '<b>' + df.nom + '</b> · ' + df.dit; }; dit();
    const cadrer = () => { if (P.V.camera.viser) P.V.camera.viser({ x: 0, y: Y, z: innerHeight < 460 ? -16 : 8, dist: innerWidth < 1000 ? 285 : 265, az: 0, el: .82, champ: 38 }, 0); };
    /* « Partir ! », « Au départ », les étoiles : dans la rangée du bas (gr-menu.js), ouverte d'emblée */
    d.body.classList.add('gr-defi');
    DF.jeu = { arbitre: J, cadrer,
      partir: () => { if (J.etat !== 'pret') J.recommencer(); J.partir(); dit(); },
      auDepart: () => { J.recommencer(); dit(); },
      aide: () => P.toast(df.etoiles.map((e, i) => etoile(i + 1).slice(0, i + 1) + ' ' + e[0]).join('<br>'), null, 6000) };
    if (GR.menu) GR.menu.ouvrir('bas');
    const marques = []; const marque = (x, y, z, r, cl, nom) => { if (nom) marques.push({ x, y, z, r, jusqua: performance.now() + 3000, e: el('div', 'df-bal ' + cl, '<span>' + nom + '</span>', d.body) }); };
    /* les noms : trois secondes au premier regard, puis quand on touche l'objet */
    d.addEventListener('pointerup', (ev) => { for (const m of marques) if (m.ecran && Math.hypot(ev.clientX - m.ecran.x, ev.clientY - m.ecran.y) < 70) m.jusqua = performance.now() + 3000; }, true);
    /* tout le plateau d'un coup d'œil, vu d'assez haut */
    cadrer();
    const NOMS = { gare: 'Gare', rive: 'Arrivée', haut: 'Gare perchée', fin: 'Arrivée', gA: 'Quai 1', gB: 'Quai 2', rouge: '1. Rouge', bleue: '2. Bleue', verte: '3. Verte', cloche: 'Cloche', toi: 'Ton arrivée', lui: 'Arrivée du jaune', q1: 'Quai 1', q2: 'Quai 2', tour: 'La tour', lettre: 'La lettre', maison: 'La maison', paillasson: 'Paillasson', table: 'À table', g1: 'Goûter', g2: 'Goûter', g3: 'Goûter' };
    const INTERDITS = { d01: 'Bol de lait', d02: 'Rivière', d08: 'Queue du chat', d17: 'Saladier' };
    for (const b in D.balises) { const B = D.balises[b]; marque(B.x, B.y + 1, B.z, B.r, '', NOMS[b]); }
    D.interdits.forEach((I, k) => marque(I.x, Y + 1, I.z, I.r, 'non', k === 0 ? INTERDITS[id] : ''));
    if (D.chat) marque(D.chat.x, Y + 1, D.chat.z, D.chat.r, 'non', 'Doucement : chat');
    let avant = performance.now(), etat = 'pret';
    (function image(t) {
      let dt = Math.min(.1, Math.max(0, (t - avant) / 1000)); avant = t; if (P.fige) dt = 0; const v = P.vitesse || 1; if (v > 1) for (let i = 1; i < v; i++) J.pas(dt); J.pas(dt * Math.min(1, v));
      if (J.etat !== etat) {
        etat = J.etat;
        if (etat === 'rate') { txt.innerHTML = '<b>' + J.message + '</b> On recommence !'; setTimeout(() => { if (J.etat === 'rate') J.recommencer(); }, 1800); }
        if (etat === 'gagne') { const n = J.etoiles.filter(Boolean).length, s = DF.etoiles(); s[id] = Math.max(s[id] || 0, n); ecrire('defis', s); if (G.MENU && G.MENU.reussir) G.MENU.reussir(id); txt.innerHTML = '<b>' + etoile(n) + ' Gagné !</b> ' + df.etoiles.map((e, i) => (J.etoiles[i] ? '✔ ' : '· ') + e[0]).join(' — '); if (P.S && P.son) P.S.jouer('sifflet'); else if (P.jouer) P.jouer('sifflet'); if (GR.defis.surGagne) GR.defis.surGagne(id, n); }
      }
      for (const m of marques) { const c = P.V.projeter && P.V.projeter(m.x, m.y + 7, m.z), e = m.e; m.ecran = c; if (!c) { e.style.display = 'none'; continue; } e.style.display = 'block'; e.style.transform = 'translate(' + c.x + 'px,' + c.y + 'px)'; e.classList.toggle('vu', t < m.jusqua); }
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
