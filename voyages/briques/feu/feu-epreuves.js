/* Voyages — briques/feu · les seize épreuves (scène « epreuves »). Les données et le jugement sont purs : node rejoue les solutions (essais).
   Une épreuve : monter(S) pose le décor, lancer(S) met le feu quand il n'est pas celui du joueur, stock dit ce dont on dispose,
   juger(S, c) rend true (gagnée), false (perdue) ou null. c : { allume: noms des pièces prises, t, fini, boule, explose, litres, use, hauteur, casses }. */
(function (racine) {
  'use strict';
  const A = racine.FEU_ATELIER || (typeof require === 'function' ? require('./feu-atelier.js') : null);
  const P_ = (S, type, mat, x, y, l, e, o) => S.piece(Object.assign({ type, mat, x, y, l, e }, o));
  const debout = Math.PI / 2;
  const nommee = (S, n) => S.pieces.filter((p) => p.nom === n);
  const brule = (S, n) => { const l = nommee(S, n); if (!l.length) return 1; let b = 0, k = 0; for (const p of l) for (let i = 0; i < p.n; i++) { b += p.bois[i]; k++; } return 1 - b / k; };
  const eteint = (S, c) => { const e = S.etat(); return e.enFeu === 0 && !S.sources().length && !S.pieces.some((p) => p.feuL > 0.05); };
  const calme = (S, c, cle, vrai, duree) => { if (!vrai) { c[cle] = null; return false; } if (c[cle] == null) c[cle] = c.t; return c.t - c[cle] >= duree; };

  /* un brasero de départ, déjà dressé : une botte de paille nommée « depart » */
  const botte = (S, x, y, nom, l, e) => P_(S, 'botte', 'paille', x, y, l || 0.4, e || 0.26, { nom });
  const torche = (S, x, n) => { const m = P_(S, 'poutre', 'pin', x, 0.17, 0.34, 0.07, { angle: debout, nom: 'pied', fixe: true }); const t = botte(S, x, 0.42, 'torche' + n, 0.24, 0.22); S.lier(t, m, x, 0.31); };

  const E = [
    { id: 'allumette', fam: 'Propager', nom: 'Une seule allumette', but: 'Allume les cinq torches avec une seule allumette. Pose d’abord ce qu’il faut entre elles.', ok: 'Le feu ne saute pas : il se fait porter, de brin en brin.', ko: 'La flamme est morte avant d’avoir trouvé sa voisine.', rate: 'Le feu a besoin d’un chemin : de la matière proche, et plutôt dessous que dessus.',
      stock: { allumette: 1, poser: { botte: 6, planche: 5 } }, etoiles: (c) => (c.pieces <= 4 ? 3 : c.pieces <= 7 ? 2 : 1),
      monter(S) { [-2.2, -1.1, 0, 1.15, 2.3].forEach((x, i) => torche(S, x, i + 1)); },
      juger(S, c) { if ([1, 2, 3, 4, 5].every((n) => c.allume.has('torche' + n))) return true; return c.fini && c.use.allumette ? false : null; } },

    { id: 'riviere', fam: 'Propager', nom: 'De proche en proche', but: 'Fais traverser la rivière au feu, avec dix pièces au plus. Ce qui trempe ne prend pas.', ok: 'Le feu passe l’eau à pied sec : chaque pièce sèche et allume la suivante.', ko: 'La rive d’en face est restée froide.', rate: 'Une pièce tombée à l’eau est perdue. Appuie-toi sur les pierres, ou tends une mèche.',
      stock: { allumette: 1, poser: { planche: 6, poutre: 2, botte: 2 }, corde: 2 }, riviere: [-1.15, 1.15], etoiles: (c) => (c.pieces + c.cordes <= 2 ? 3 : c.pieces + c.cordes <= 5 ? 2 : 1),
      monter(S) { botte(S, -1.75, 0.14, 'depart', 0.6, 0.28); botte(S, 1.75, 0.14, 'but', 0.6, 0.28); for (const x of [-0.55, 0.55]) P_(S, 'mur', 'pierre', x, 0.12, 0.26, 0.24, { fixe: true }); },
      juger(S, c) { if (c.allume.has('but')) return true; return c.fini && c.use.allumette ? false : null; } },

    { id: 'vent', fam: 'Propager', nom: 'Vent contraire', but: 'Le vent souffle de la droite. Amène le feu jusqu’à la botte, à contre-vent.', ok: 'À contre-vent le feu rampe : bas, serré, sans jamais lâcher prise.', ko: 'Le vent a couché les flammes du mauvais côté.', rate: 'Contre le vent, les flammes se penchent vers l’arrière : ne laisse aucun vide.',
      stock: { allumette: 1, poser: { botte: 7, planche: 4 }, corde: 2 }, vent: -0.6, etoiles: (c) => (c.pieces + c.cordes <= 3 ? 3 : c.pieces + c.cordes <= 6 ? 2 : 1),
      monter(S) { botte(S, -2.2, 0.14, 'depart', 0.6, 0.28); botte(S, 1.9, 0.14, 'but', 0.6, 0.28); },
      juger(S, c) { if (c.allume.has('but')) return true; return c.fini && c.use.allumette ? false : null; } },

    { id: 'meche', fam: 'Propager', nom: 'La mèche lente', but: 'Le pont-levis tient par une corde au mât. Le feu ne doit atteindre le fanal qu’une fois le pont tombé.', ok: 'La corde lâche, le pont tombe, et le feu arrive bien après : une affaire d’horloger.', ko: 'Le fanal s’est allumé devant un pont encore levé.', rate: 'Deux chemins, deux allures : la corde vive vers le mât, la mèche lente vers le fanal.',
      stock: { allumette: 1, corde: 3, meche: 3 }, riviere: [-0.9, 0.9], etoiles: (c) => (c.cordes <= 2 ? 3 : 2),
      monter(S) {
        botte(S, -2.4, 0.14, 'depart', 0.5, 0.28);
        P_(S, 'mur', 'pierre', 1.15, 0.12, 0.3, 0.24, { fixe: true }); P_(S, 'mur', 'pierre', -1.05, 0.12, 0.3, 0.24, { fixe: true });
        const pont = P_(S, 'planche', 'pin', 0.73, 1.17, 2.0, 0.08, { angle: 1.82, nom: 'pont' });
        S.lier(pont, null, 0.97, 0.22, { type: 'axe' });
        const mat = P_(S, 'poutre', 'chene', 2.0, 0.9, 1.8, 0.1, { angle: debout, fixe: true, nom: 'mat' });
        const tete = botte(S, 2.0, 1.9, 'meche-mat', 0.26, 0.2); S.lier(tete, mat, 2.0, 1.8);
        S.lier(pont, mat, 0.52, 2.05, { type: 'corde', x2: 2.0, y2: 1.82 });
        P_(S, 'poutre', 'pin', 2.75, 0.3, 0.6, 0.08, { angle: debout, fixe: true }); botte(S, 2.75, 0.72, 'but', 0.28, 0.24);
      },
      juger(S, c) { const q = S.lirePiece(nommee(S, 'pont')[0]); const bas = !q || q.y < 0.55; if (bas) c.bas = 1; if (c.allume.has('but')) return !!c.bas; return c.fini && c.use.allumette ? false : null; } },

    { id: 'coupe', fam: 'Ralentir', nom: 'Le coupe-feu', but: 'Le feu arrive par la gauche. Abats trois arbres au plus pour sauver la cabane.', ok: 'Pas d’arbre, pas de pont : le front s’arrête au bord du vide.', ko: 'Le feu a enjambé la trouée et la cabane avec.', rate: 'Le vent porte les flammes : il faut ôter de quoi faire un vrai vide, au bon endroit.',
      stock: { hache: 3 }, vent: 0.8, lancerNom: 'Que le front arrive', etoiles: (c) => (c.use.hache <= 2 ? 3 : 2),
      monter(S) { for (let i = 0; i < 9; i++) P_(S, 'arbre', 'feuillage', -2.9 + i * 0.55, 0.75 + (i % 3) * 0.08, 1.5 + (i % 3) * 0.16, 0.85, { angle: debout, donnees: { arbre: i % 3 === 1 ? 'sapin_arbre' : 'pin' }, nom: 'arbre' });
        for (const x of [2.05, 2.75]) P_(S, 'poutre', 'pin', x, 0.45, 0.9, 0.09, { angle: debout, nom: 'cabane' }); const t = P_(S, 'planche', 'pin', 2.4, 0.94, 0.95, 0.08, { nom: 'cabane' }); for (const p of nommee(S, 'cabane').slice(0, 2)) { S.lier(p, t, p.x, 0.9); S.lier(p, null, p.x, 0.02); } },
      lancer(S) { S.allumer(-2.9, 0.4, 0.3, { duree: 5, puissance: 1.5 }); },
      juger(S, c) { if (c.allume.has('cabane')) return false; return c.fini || c.t > 110 ? true : null; } },

    { id: 'porte', fam: 'Ralentir', nom: 'Porte fermée', but: 'Le feu a pris au bout du couloir. Trois plaques de plâtre pour sauver le lit de la chambre.', ok: 'Le plâtre garde son eau et la rend en vapeur : tant qu’il en reste, rien ne passe.', ko: 'La chambre est partie par le haut : le feu court au plafond.', rate: 'La chaleur monte et file sous le plafond : c’est là qu’il faut lui barrer la route.',
      stock: { poser: { plaque: 3 } }, lancerNom: 'Le feu prend', etoiles: (c) => (c.pieces <= 1 ? 3 : c.pieces === 2 ? 2 : 1),
      monter(S) {
        const toit = P_(S, 'panneau', 'contreplaque', -0.9, 1.34, 3.4, 0.05, { nom: 'plafond', fixe: true }); P_(S, 'panneau', 'contreplaque', 1.85, 1.34, 1.5, 0.05, { nom: 'chambre', fixe: true });
        for (const x of [-2.6, 2.6]) P_(S, 'poutre', 'chene', x, 0.66, 1.34, 0.1, { angle: debout, fixe: true }); void toit;
        botte(S, -2.0, 0.2, 'canape', 0.7, 0.38); P_(S, 'planche', 'tissu', -0.95, 0.025, 1.5, 0.04, { nom: 'tapis' }); P_(S, 'planche', 'pin', 0.35, 0.05, 1.1, 0.08); P_(S, 'planche', 'tissu', 1.2, 0.025, 0.6, 0.04, { nom: 'tapis' });
        P_(S, 'botte', 'tissu', 1.9, 0.14, 0.8, 0.28, { nom: 'lit' });
      },
      lancer(S) { S.allumer(-2.0, 0.3, 0.3, { duree: 6, puissance: 1.5 }); },
      juger(S, c) { if (c.allume.has('lit')) return false; return c.fini || c.t > 130 ? true : null; } },

    { id: 'poutre', fam: 'Ralentir', nom: 'La poutre maîtresse', but: 'Une poutre doit porter le linteau au-dessus du brasier : acier nu ou chêne massif ? Deux plaques de plâtre, si tu veux.', ok: 'Le gros bois se fait une armure de charbon et porte encore ; l’acier nu, lui, mollit.', ko: 'La poutre a cédé et tout ce qu’elle portait avec.', rate: 'L’acier ne brûle pas, mais à six cents degrés il plie comme de la réglisse.',
      stock: { acier: 1, chene: 1, poser: { plaque: 2 } }, lancerNom: 'Allumer le brasier', etoiles: (c) => (c.pieces <= 1 ? 3 : c.pieces === 2 ? 2 : 1),
      monter(S) { for (const x of [-1.15, 1.15]) P_(S, 'mur', 'brique', x, 0.55, 1.1, 0.24, { angle: debout, fixe: true });
        for (let k = 0; k < 3; k++) for (const x of [-0.55, 0.05 * k, 0.55]) botte(S, x, 0.12 + k * 0.23, 'bois', 0.52, 0.22); },
      lancer(S) { for (const x of [-0.55, 0, 0.55]) S.allumer(x, 0.3, 0.3, { duree: 45, puissance: 1.7 }); },
      juger(S, c) { const l = nommee(S, 'linteau')[0]; if (!c.pose) return null; const q = l && S.lirePiece(l); if (!q || q.y < 0.98) return false; return (c.fini && c.t > 25) || c.t > 100 ? true : null; } },

    { id: 'contrefeu', fam: 'Ralentir', nom: 'Le contre-feu', but: 'Le front arrive par la droite, poussé par le vent. La hutte est à gauche. De l’eau, des allumettes, une pioche.', ok: 'Le front arrive sur une terre déjà noire : il n’y a plus rien à manger.', ko: 'La hutte a pris : le front avait de quoi venir jusqu’à elle.', rate: 'Ce qui a déjà brûlé ne brûle plus. Mouille du côté de la hutte avant d’allumer le tien.',
      stock: { allumette: 3, seau: 3, pioche: 5 }, vent: -0.4, lancerNom: 'Que le front arrive', etoiles: (c) => (c.use.pioche ? (c.use.pioche <= 3 ? 2 : 1) : 3),
      monter(S) { for (let x = -2.2; x <= 3.21; x += 0.3) P_(S, 'touffe', 'herbe', x, 0.2, 0.42, 0.22, { angle: debout }); botte(S, -2.55, 0.25, 'hutte', 0.6, 0.45); },
      lancer(S) { S.allumer(3.2, 0.2, 0.25, { duree: 4 }); },
      juger(S, c) { if (c.allume.has('hutte')) return false; return (c.lance && (c.fini || c.t > 90)) ? true : null; } },

    { id: 'pied', fam: 'Éteindre', nom: 'Viser le pied', but: 'Dix litres d’eau, pas un de plus, pour éteindre ce bûcher.', ok: 'L’eau sur le bois qui brûle, pas dans les flammes : elle sert deux fois, elle refroidit et elle étouffe.', ko: 'Plus une goutte, et ça flambe toujours.', rate: 'Les flammes ne sont que du gaz : c’est le bois qu’il faut mouiller, en bas, d’un bout à l’autre.',
      stock: { eau: 10 }, depart: 14, etoiles: (c) => (c.litres <= 6 ? 3 : c.litres <= 8 ? 2 : 1),
      monter(S) { for (let k = 0; k < 3; k++) { const y = 0.07 + k * 0.17; const t = P_(S, 'planche', 'pin', 0, y + 0.085, 1.5 - k * 0.3, 0.05); for (const x of [-0.5 + k * 0.1, 0, 0.5 - k * 0.1]) { const b = P_(S, 'poutre', 'pin', x, y, 0.13, 0.12, { angle: debout }); S.lier(b, t, x, y + 0.06); } } },
      lancer(S) { S.allumer(-0.4, 0.1, 0.25, { duree: 6, puissance: 1.5 }); S.allumer(0.4, 0.1, 0.25, { duree: 6, puissance: 1.5 }); },
      juger(S, c) { if (calme(S, c, 'k', eteint(S), 8)) return true; if (c.litres >= 10) return calme(S, c, 'fin', c.t - c.dernier > 0, 14) ? false : null; return c.fini ? false : null; } },

    { id: 'friteuse', fam: 'Éteindre', nom: 'La friteuse', but: 'L’huile a pris. Tu as un seau, une couverture, du sable. Sauve l’étagère.', ok: 'Plus d’air, plus de flamme. Un couvercle, un linge, du sable : jamais d’eau.', ko: 'La cuisine entière s’en souviendra.', rate: 'L’eau plonge sous l’huile brûlante, bout d’un coup et la projette en boule de feu.',
      stock: { seau: 1, couverture: 1, sable: 12 }, depart: 2, etoiles: (c) => (c.use.couverture && !c.use.sable ? 3 : 2),
      monter(S) { P_(S, 'mur', 'brique', -0.3, 0.3, 0.9, 0.6, { fixe: true }); P_(S, 'bac', 'acier', -0.3, 0.72, 0.6, 0.22, { nom: 'huile' }); P_(S, 'planche', 'pin', 0.35, 1.36, 1.1, 0.05, { fixe: true, nom: 'etagere' }); P_(S, 'botte', 'carton', 0.6, 1.53, 0.4, 0.26, { nom: 'etagere' }); },
      lancer(S) { const h = nommee(S, 'huile')[0]; h.Tl = 420; h.feuL = 0.9; S.allumer(-0.3, 0.95, 0.25, { duree: 5, puissance: 1.5 }); },
      juger(S, c) { if (c.boule || brule(S, 'etagere') > 0.3) return false; const h = nommee(S, 'huile')[0]; if (!c.use.couverture && !c.use.sable) return c.t > 60 ? false : null; return calme(S, c, 'k', h && h.feuL < 0.05 && S.etat().enFeu === 0, 12) ? true : null; } },

    { id: 'quatre', fam: 'Éteindre', nom: 'Chacun son feu', but: 'Quatre feux : du bois, de l’huile, de la paille et un bidon qui chauffe. Huit litres, une couverture, du sable, la pioche.', ok: 'Quatre feux, quatre manières : on ne soigne pas une brûlure d’huile comme une botte de paille.', ko: 'L’un des quatre a eu le dernier mot.', rate: 'Le bidon d’abord : ôte ce qui brûle dessous, ou refroidis-le.',
      stock: { eau: 8, couverture: 1, sable: 14, pioche: 2 }, depart: 6, etoiles: (c) => (c.litres <= 5 ? 3 : c.litres <= 7 ? 2 : 1),
      monter(S) {
        P_(S, 'rondin', 'pin', -2.55, 0.07, 0.6, 0.13, { nom: 'bois' }); P_(S, 'planche', 'pin', -2.55, 0.17, 0.6, 0.06, { nom: 'bois' });
        P_(S, 'bac', 'acier', -0.9, 0.11, 0.6, 0.22, { nom: 'huile' });
        botte(S, 0.75, 0.16, 'paille', 0.6, 0.3);
        for (const x of [2.15, 2.85]) P_(S, 'mur', 'brique', x, 0.2, 0.2, 0.4, { fixe: true }); P_(S, 'bidon', 'acier', 2.5, 0.63, 0.5, 0.36, { nom: 'bidon' }); P_(S, 'mur', 'acier', 2.5, 0.425, 0.9, 0.04, { fixe: true }); P_(S, 'planche', 'pin', 2.5, 0.05, 0.45, 0.08, { nom: 'dessous' }); botte(S, 2.5, 0.19, 'dessous', 0.3, 0.2);
      },
      lancer(S) { S.allumer(-2.55, 0.15, 0.15, { duree: 4 }); S.allumer(-0.9, 0.25, 0.2, { duree: 4, puissance: 1.4 }); S.allumer(0.75, 0.2, 0.12, { duree: 3 }); S.allumer(2.5, 0.2, 0.12, { duree: 4 }); },
      juger(S, c) { if (c.boule || c.explose) return false; if (calme(S, c, 'k', eteint(S), 10)) return true; return c.t > 150 ? false : null; } },

    { id: 'couvant', fam: 'Éteindre', nom: 'Le feu couvant', but: 'Du sable a tout recouvert, les flammes ont presque disparu. Regarde en vue thermique et refroidis tout avant que ça reparte.', ok: 'Un feu n’est éteint que froid. La caméra voit ce que l’œil croit fini.', ko: 'C’est reparti là où personne ne regardait.', rate: 'Sous le sable, le bois est resté brûlant : noie chaque point chaud avant qu’il ne reprenne.',
      stock: { eau: 14 }, depart: 24, thermique: true, etoiles: (c) => (c.litres <= 8 ? 3 : c.litres <= 11 ? 2 : 1),
      monter(S) { for (let k = 0; k < 3; k++) { const y = 0.08 + k * 0.17; P_(S, 'rondin', 'chene', 0, y, 1.4 - k * 0.25, 0.16, { nom: 'bois' }); } botte(S, -0.95, 0.14, 'bois', 0.5, 0.26); },
      lancer(S) { for (const x of [-0.9, -0.3, 0.3]) S.allumer(x, 0.15, 0.3, { duree: 12, puissance: 1.6 }); },
      apres(S) { for (const x of [-0.9, -0.45, 0, 0.45]) S.sable(x, 0.25, 0.45, 0.9); },
      juger(S, c) { const froid = S.etat().enFeu === 0 && S.pieces.every((p) => Math.max(...p.Ta, ...p.Tb) < 230); if (calme(S, c, 'k', froid, 6)) return true; if (c.t > 40 && !c.vent) { c.vent = 1; for (const p of S.pieces) p.couv.fill(0); } return c.t > 100 || (c.vent && S.etat().enFeu > 24) ? false : null; } },

    { id: 'rien', fam: 'Tout cramer', nom: 'Rien ne doit rester', but: 'Brûle la maison entière avec trois allumettes. Les cloisons de plâtre se mettent en travers : ouvre-les à la hache.', ok: 'Des ouvertures bien placées : l’air entre, le feu traverse, il ne reste qu’un tas.', ko: 'Il en reste trop : on pourrait presque y loger.', rate: 'Chaque pièce fermée garde son bois. Ouvre les cloisons, ou allume chez les voisins.',
      stock: { allumette: 3, hache: 4 }, etoiles: (c) => (c.use.allumette === 1 ? 3 : c.use.allumette === 2 ? 2 : 1),
      monter(S) {
        const sol = [], toit = P_(S, 'planche', 'pin', 0, 1.3, 5.0, 0.07, { nom: 'maison' });
        for (const x of [-2.45, 2.45]) { const m = P_(S, 'poutre', 'pin', x, 0.65, 1.34, 0.1, { angle: debout, nom: 'maison' }); S.lier(m, toit, x, 1.28); S.lier(m, null, x, 0.02); }
        for (const x of [-0.85, 0.85]) { const q = P_(S, 'plaque', 'platre', x, 0.64, 1.25, 0.09, { angle: debout, fixe: true, nom: 'cloison' }); void q; }
        for (const x of [-1.65, 0, 1.65]) { sol.push(P_(S, 'planche', 'pin', x, 0.05, 1.62, 0.08, { nom: 'maison' })); P_(S, 'planche', 'pin', x, 0.5, 0.9, 0.06, { nom: 'maison' }); botte(S, x, 0.22, 'meuble', 0.6, 0.24); for (const d of [-0.35, 0.35]) P_(S, 'poutre', 'pin', x + d, 0.29, 0.38, 0.08, { angle: debout, nom: 'maison' }); }
      },
      juger(S, c) { if (!c.use.allumette) return null; if (brule(S, 'maison') > 0.75) return true; return c.fini ? false : null; } },

    { id: 'haute', fam: 'Tout cramer', nom: 'La plus haute flamme', but: 'Fais monter une flamme au-dessus du repère. Pense cheminée.', ok: 'Un conduit, de l’air par le bas : le feu s’étire et rugit.', ko: 'Elle n’a jamais atteint le repère.', rate: 'La hauteur vient du combustible empilé et de l’air qui monte dedans.',
      stock: { torche: 2, poser: { botte: 4, panneau: 2, planche: 8, rondin: 6 } }, repere: 3.3, etoiles: (c) => (c.hauteur >= 4.2 ? 3 : c.hauteur >= 3.7 ? 2 : 1),
      monter(S) { botte(S, 0, 0.14, 'base', 0.6, 0.28); },
      juger(S, c) { if (c.hauteur >= 4.2 || (c.hauteur >= 3.3 && (c.fini || c.t > 60))) return true; return c.fini && c.use.torche ? false : null; } },

    { id: 'chute', fam: 'Tout cramer', nom: 'Belle chute', but: 'Fais tomber la tour à gauche, et pas à droite.', ok: 'La tour s’est couchée du côté qu’on lui a mangé.', ko: 'Elle est tombée du mauvais côté, ou pas du tout.', rate: 'Une tour penche vers la jambe qui cède la première.',
      stock: { torche: 1, hache: 1 }, etoiles: (c) => (c.use.hache ? 2 : 3),
      monter(S) {
        const g = P_(S, 'poutre', 'pin', -0.55, 1.0, 2.0, 0.09, { angle: debout }), d = P_(S, 'poutre', 'pin', 0.55, 1.0, 2.0, 0.09, { angle: debout });
        for (const y of [0.55, 1.25, 1.95]) { const t = P_(S, 'planche', 'acier', 0, y, 1.2, 0.05); S.lier(g, t, -0.55, y); S.lier(d, t, 0.55, y); }
        const tete = P_(S, 'mur', 'pierre', -0.04, 2.12, 0.5, 0.26, { nom: 'tete' }); S.lier(tete, S.toucher(0, 1.95, 0.05), 0, 1.98);
      },
      juger(S, c) { const q = S.lirePiece(nommee(S, 'tete')[0]); if (q && q.y < 1.0) return calme(S, c, 'k', true, 3) ? q.x < -0.55 : null; return c.fini && c.use.torche ? false : null; } },

    { id: 'joie', fam: 'Tout cramer', nom: 'Feu de joie', but: 'Libre. Construis le plus beau : on note la hauteur, la durée et les effondrements.', ok: 'Ça, c’est un feu. Les voisins sont sortis.', ko: 'Une veillée discrète. On peut mieux.', rate: 'Du gros bois pour durer, de la paille pour monter, de la hauteur pour s’écrouler.',
      stock: { allumette: 3, poser: { rondin: 8, poutre: 8, planche: 8, botte: 6 } }, etoiles: (c) => (c.note >= 85 ? 3 : c.note >= 65 ? 2 : 1),
      monter() {},
      juger(S, c) { c.note = Math.round(Math.min(40, c.hauteur * 9) + Math.min(40, c.duree * 0.8) + Math.min(30, c.casses * 4)); if (!c.use.allumette || !(c.fini || c.t > 100)) return null; return c.note >= 50; } },
  ];

  /* ───────── une partie : la même pour le jeu et pour les essais ───────── */
  function partie(S, ep) {
    const c = { allume: new Set(), t: 0, t0: 0, fini: false, boule: false, explose: false, litres: 0, use: {}, hauteur: 0, casses: 0, duree: 0, pieces: 0, cordes: 0, dernier: 0, lance: false, pose: !ep.stock.acier, resultat: null };
    let vu = 0, froid = 0;
    S.vider(); S.regler({ vent: ep.vent || 0, oxygene: 21, humidite: 0 });
    ep.monter(S);
    const j = JSON.stringify(S.sauver()); S.vider(); S.charger(j);
    const offs = [S.sur('allume', (p) => { if (p.nom) c.allume.add(p.nom); }), S.sur('boule', () => { c.boule = true; }), S.sur('explosion', () => { c.explose = true; }), S.sur('casse', (q) => { if (q.pourquoi !== 'main') c.casses++; })];
    function lancer() {
      if (c.lance) return; c.lance = true; c.t0 = S.temps; if (ep.lancer) ep.lancer(S);
    }
    // un feu déjà là quand l'épreuve commence : on le laisse prendre avant de rendre la main
    function preparer() { if (ep.depart) { c.lance = true; ep.lancer(S); S.calculer(ep.depart); if (ep.apres) { ep.apres(S); S.calculer(2); } c.t0 = S.temps; c.boule = false; } }
    function reste(o, t) {
      const s = ep.stock;
      if (o === 'poser') return (s.poser && s.poser[t] || 0) - (c.use['p:' + t] || 0);
      if (o === 'lance' || o === 'seau') { if (s.eau != null) return Math.max(0, s.eau - c.litres); return o === 'seau' ? (s.seau || 0) - (c.use.seau || 0) : 0; }
      if (o === 'couverture') return s.couverture && !c.couvFin ? 1 : 0;
      return (s[o] || 0) - (c.use[o] || 0);
    }
    function geste(nom, a) {
      if (c.resultat != null) return false;
      const t = S.temps;
      if (nom === 'poser') { if (reste('poser', a.t) <= 0 || S.actif) return false; c.use['p:' + a.t] = (c.use['p:' + a.t] || 0) + 1; c.pieces++; A.ACTES.poser(S, Object.assign({}, a, { clou: false })); return true; }
      if (nom === 'corde') { const k = a.meche ? 'meche' : 'corde'; if (reste(k) <= 0 || S.actif) return false; if (!A.ACTES.corde(S, a)) return false; c.use[k] = (c.use[k] || 0) + 1; c.cordes++; return true; }
      if (nom === 'poutre') { if (c.pose || S.actif) return false; const acier = a.mat === 'acier'; P_(S, 'poutre', a.mat, 0, acier ? 1.13 : 1.2, 2.7, acier ? 0.05 : 0.2, { nom: 'linteau', prof: acier ? 0.12 : 0.3 }); P_(S, 'mur', 'pierre', 0, acier ? 1.33 : 1.41, 0.8, 0.22, { nom: 'charge', prof: 0.5 }); c.pose = true; c.use[a.mat] = 1; return true; }
      if (nom === 'couverture') { if (!reste('couverture')) return false; c.use.couverture = 1; if (c.couvT == null) c.couvT = t; if (t - c.couvT > 25) { c.couvFin = true; return false; } A.ACTES.couverture(S, a); return true; }
      if (nom === 'seau' || nom === 'lance') { if (reste(nom) <= 0.01) return false; const q = nom === 'seau' ? 2.5 : 0.5; A.ACTES[nom](S, a); c.litres += q; c.use[nom] = (c.use[nom] || 0) + 1; c.dernier = c.t; return true; }
      if (nom === 'hache' || nom === 'pioche') { const k = reste('hache') > 0 ? 'hache' : reste('pioche') > 0 ? 'pioche' : null; if (!k) return false; if (!S.toucher(a.x, a.y, 0.08)) return false; if (ep.id === 'coupe' || ep.id === 'rien' || ep.id === 'contrefeu' || ep.id === 'quatre') A.ACTES.oter(S, a); else A.ACTES.hache(S, a); c.use[k] = (c.use[k] || 0) + 1; return true; }
      if (reste(nom) <= 0) return false;
      A.ACTES[nom](S, a); c.use[nom] = (c.use[nom] || 0) + 1; if (nom === 'allumette' || nom === 'torche') { c.dernier = c.t; if (!ep.lancer && !c.lance) { c.lance = true; c.t0 = t; } } return true;
    }
    // appelé à chaque pas : ce qui trempe, le temps qui passe, le verdict
    function suivre() {
      if (ep.riviere && S.actif && S.temps - froid > 0.25) { froid = S.temps; for (const p of S.pieces) { if (p.fixe) continue; for (let i = 0; i < p.n; i++) { const q = p.corps.getWorldPoint({ x: p.s0 + (i + 0.5) * p.dl, y: 0 }); if (q.y < 0.11 && q.x > ep.riviere[0] && q.x < ep.riviere[1]) { p.film[i] = 1; p.feu[i] = 0; p.Ta[i] = p.Tb[i] = 20; } } } }
      if (S.temps - vu < 0.5 || c.resultat != null) return c.resultat;
      const dt = S.temps - vu; vu = S.temps; c.t = c.lance ? S.temps - c.t0 : 0;
      const e = S.etat(), parti = c.lance || c.use.allumette || c.use.torche;
      if (parti) { c.hauteur = Math.max(c.hauteur, e.flamme); if (e.enFeu) c.duree += dt; }
      // le feu est fini quand plus rien ne flambe ni ne couve depuis quelques secondes
      const rien = e.enFeu === 0 && !S.sources().length && !S.cordes.some((q) => q.vif) && e.braises < 3;
      c.fini = parti && c.t > 6 && calme(S, c, 'mort', rien, 5);
      if (!parti) return null;
      const r = ep.juger(S, c);
      if (r === true || r === false) c.resultat = r;
      return c.resultat;
    }
    preparer();
    return { c, geste, lancer, suivre, reste, detacher() { offs.forEach((f) => f()); } };
  }

  /* jouer une solution d'un trait (node) : [[t, geste, args]…], t < 0 : avant de lancer le feu */
  function jouer(F, ep, script, max) {
    const S = F.creer(null, { metres: 5, graine: 7 }), p = partie(S, ep), L = script.slice();
    while (L.length && L[0][0] < 0) { const [, n, a] = L.shift(); if (!p.geste(n, a)) return { erreur: 'refusé : ' + n + ' ' + JSON.stringify(a) }; }
    S.demarrer();
    if (ep.lancer && !ep.depart) p.lancer();
    const t0 = S.temps; let r = null;
    for (let t = 0; t < (max || 180) && r == null; t += 0.25) {
      while (L.length && L[0][0] <= t) { const [, n, a] = L.shift(); p.geste(n, a); }
      S.calculer(0.25); r = p.suivre();
    }
    return { gagne: r, t: +(S.temps - t0).toFixed(0), c: p.c, etoiles: r ? ep.etoiles(p.c) : 0, S };
  }

  const API = { LISTE: E, partie, jouer };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  racine.FEU_EPREUVES = API;
  const PG = racine.FEU_PAGE; if (!racine.document || !PG) return;

  /* ═════════════════════════ la scène ═════════════════════════ */
  const m = PG.m, CLE = 'voyages-feu-epreuves';
  const lireE = () => { try { return JSON.parse(localStorage.getItem(CLE) || '{}') || {}; } catch (e) { return {}; } };
  const garderE = (o) => { try { localStorage.setItem(CLE, JSON.stringify(o)); } catch (e) { /* rien */ } };
  const MARQUES = ['but', 'torche1', 'torche2', 'torche3', 'torche4', 'torche5', 'lit', 'hutte', 'cabane', 'etagere'];
  let n = Math.max(0, E.findIndex((e) => !lireE()[e.id])), S = null, p = null, on = false, offs = [], angle = null, fantome = null, thermique = false, cad = 0, vu = null, detail = false;
  const kit = A.trousse({ cadence: 0.4, S: () => S, acte: (nom, a) => { if (!p.geste(nom, a)) refus(nom); else if (nom === 'allumette' || nom === 'torche') S.demarrer(); majBarre(); }, construire });
  const ANGLES = [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4];
  const angleDe = (t) => (angle != null ? angle : t === 'plaque' || t === 'panneau' ? Math.PI / 2 : 0);
  function refus(nom) { if (p.c.resultat != null) return; PG.dire(S.actif && (nom === 'corde' || nom === 'poser') ? 'Trop tard : ça brûle.' : p.reste(nom) > 0 ? 'Rien à couper ici.' : 'Il n’y en a plus.', 1800); }
  function charger(i) {
    n = (i + E.length) % E.length; const ep = E[n];
    if (p) p.detacher(); if (S) S.detruire(); kit.vider(); vu = null; fantome = null; angle = null; detail = true;
    m.vider(); S = window.FEU_STRUCT.creer(m, { graine: 7, outils: false }); A.cadrer(S);
    p = partie(S, ep); thermique = !!ep.thermique; S.thermique(thermique);
    m.regler({ tirage: ep.vent || 0 });
    S.sur('boule', () => PG.dire('L’eau sur l’huile en feu : boule de feu.', 3000)); S.sur('plie', () => PG.dire('L’acier mollit et plie.', 2600)); S.sur('explosion', () => PG.dire('Le bidon n’a pas prévenu longtemps.', 2600));
    PG.r.outil = outils()[0] || 'souffle';
    annoncer(); peindre(); PG.menu && PG.menu.rafraichir();
  }
  /* les outils que l'épreuve met dans la main */
  function outils() {
    const s = E[n].stock, l = [];
    for (const t in s.poser || {}) l.push('st-' + t);
    if (s.corde) l.push('corde'); if (s.meche) l.push('meche');
    for (const k of ['allumette', 'torche', 'seau', 'lance', 'sable', 'couverture', 'hache', 'pioche']) if (s[k]) l.push(k);
    if (s.eau) l.push('lance', 'seau');
    return l;
  }
  function construire(type, d) {
    const o = d.outil; if (!(o.startsWith('st-') || o === 'corde' || o === 'meche')) return false;
    const gr = (v) => Math.round(v * 20) / 20;
    if (o === 'corde' || o === 'meche') {
      if (type === 'bas') fantome = { corde: 1, x: d.x, y: Math.max(0.02, d.y) };
      else if (type === 'bouge' && fantome) { fantome.x2 = d.x; fantome.y2 = d.y; }
      else if (fantome) { if (Math.hypot(d.x - fantome.x, d.y - fantome.y) > 0.2 && !p.geste('corde', { x: fantome.x, y: fantome.y, x2: d.x, y2: Math.max(0.02, d.y), meche: o === 'meche' })) PG.dire(S.actif ? 'Trop tard : ça brûle.' : 'Tire la corde d’une pièce à une autre.', 2000); fantome = null; majBarre(); }
    } else {
      const t = o.slice(3), T = window.FEU_STRUCT.TYPES[t], a = angleDe(t), h = Math.abs(Math.sin(a)) * T.l / 2 + Math.abs(Math.cos(a)) * T.e / 2;
      const f = { t, x: gr(d.x), y: Math.max(h, gr(d.y)), a, l: T.l, e: T.e };
      if (type === 'haut') { fantome = null; if (!p.geste('poser', { t, mat: T.mat, x: f.x, y: f.y, a })) refus('poser'); else PG.son && PG.son.evenement('floc'); majBarre(); }
      else fantome = f;
    }
    peindre(); if (m.etat.pause) m.regler({ pause: true });
    return true;
  }
  const etoiles = (k) => '★★★'.slice(0, k) + '☆☆☆'.slice(k);
  function annoncer() {
    const ep = E[n], c = p.c;
    if (c.resultat === true) A.info('<b>' + ep.nom + ' · ' + etoiles(ep.etoiles(c)) + '</b><span>' + ep.ok + '</span>');
    else if (c.resultat === false) A.info('<b>' + ep.nom + ' · raté</b><span>' + (c.boule ? 'L’eau sur l’huile : boule de feu. ' : c.explose ? 'Le bidon a explosé. ' : ep.ko + ' ') + ep.rate + '</span>');
    else {
      const r = []; const nomde = { allumette: 'allumette', torche: 'torche', seau: 'seau', hache: 'coups de hache', pioche: 'coups de pioche', sable: 'sable', corde: 'corde', meche: 'mèche', couverture: 'couverture' };
      for (const k in ep.stock) if (nomde[k]) r.push(nomde[k] + ' ' + Math.max(0, p.reste(k)));
      if (ep.stock.eau) r.push('eau ' + p.reste('lance').toFixed(0) + ' l');
      if (ep.id === 'joie' && c.lance) r.push('note ' + (c.note || 0));
      if (ep.id === 'haute') r.push('flamme ' + c.hauteur.toFixed(1).replace('.', ',') + ' m / ' + ep.repere.toFixed(1).replace('.', ',') + ' m');
      A.info('<b>' + (n + 1) + ' · ' + ep.nom + '</b><span>' + (detail ? ep.but : r.join(' · ') || ep.fam) + '</span>');
    }
  }
  let barre = '';
  function majBarre() { const s = outils().map((o) => p.reste(o.startsWith('st-') ? 'poser' : o, o.slice(3))).join() + p.c.resultat + p.c.lance + p.c.pose + S.actif; if (s !== barre) { barre = s; PG.menu && PG.menu.rafraichir(); } annoncer(); }
  function peindre() {
    if (!S) return;
    const ep = E[n];
    kit.peindre((l, M) => {
      if (ep.riviere) { const a = S.versEcran(ep.riviere[0], 0), b = S.versEcran(ep.riviere[1], 0); l.push({ image: 'j-riviere', x: (a[0] + b[0]) / 2, y: a[1] + 0.02 * M, w: b[0] - a[0], h: 0.3 * M, devant: 0.3 }); }
      if (ep.repere) { const a = S.versEcran(0, ep.repere); for (let i = -9; i <= 9; i++) l.push({ image: 'j-point', x: a[0] + i * 0.2 * M, y: a[1], w: 7, h: 7, braise: 0.5, devant: 1, dessus: true }); }
      if (p.c.resultat == null) for (const q of S.pieces) if (MARQUES.includes(q.nom) && !p.c.allume.has(q.nom) && (q.nom !== 'cabane' || q.L < 0.93)) { const c = q.corps.getWorldPoint({ x: q.s0 + q.n * q.dl / 2, y: 0 }), s = S.versEcran(c.x, c.y + (q.nom === 'but' ? 0.45 : 0.38)); l.push({ image: 'j-point', x: s[0], y: s[1] + Math.sin(performance.now() / 300) * 3, w: 12, h: 12, braise: 0.45, devant: 1, dessus: true }); }
      if (fantome) {
        if (fantome.corde) { if (fantome.x2 != null) for (let i = 0; i <= 14; i++) { const s = S.versEcran(fantome.x + (fantome.x2 - fantome.x) * i / 14, fantome.y + (fantome.y2 - fantome.y) * i / 14); l.push({ image: 'j-point', x: s[0], y: s[1], w: 7, h: 7, devant: 1, dessus: true, braise: 0.35 }); } }
        else { const s = S.versEcran(fantome.x, fantome.y); l.push({ image: 'j-cadre', x: s[0], y: s[1], w: fantome.l * M, h: Math.max(fantome.e, 0.08) * M, angle: -fantome.a, devant: 1, dessus: true, braise: 0.4 }); }
      }
    });
  }
  function juger() {
    const ep = E[n], r = p.c.resultat;
    if (r == null || vu != null) return; vu = r;
    if (r) { const e = lireE(), k = ep.etoiles(p.c); if (!e[ep.id] || e[ep.id] < k) { e[ep.id] = k; garderE(e); } PG.son && PG.son.evenement('corde', 440); }
    else PG.son && PG.son.evenement('pouf', 1);
    PG.menu && PG.menu.rafraichir();
  }
  let lent = 0;
  function pas(dt) {
    if (!S) return;
    kit.pas(dt); p.suivre(); juger();
    if (detail && S.actif && (cad += dt) > 6) detail = false;
    if ((lent += dt) > 0.3) { lent = 0; majBarre(); }
    peindre();
  }
  const jeu = {
    entrer() { if (on) return; on = true; offs = [m.sur('pas', pas), m.sur('taille', () => { A.cadrer(S); peindre(); })]; charger(n); },
    sortir() { if (!on) return; on = false; offs.forEach((f) => f()); offs = []; p.detacher(); S.detruire(); S = p = null; kit.vider(); A.info(null); PG.regler({ outil: 'souffle', tirage: 0.06 }); },
    pointeur(t, x, y) { if (p.c.resultat != null) return; if (t === 'bas') detail = false; kit.pointeur(t, x, y); annoncer(); if (m.etat.pause) { peindre(); m.regler({ pause: true }); } },
    prend: () => outils().includes(PG.r.outil),
    thermique: { lire: () => thermique, ecrire() { thermique = !thermique; S.thermique(thermique); PG.menu.rafraichir(); } },
    charger, get S() { return S; }, get partie() { return p; }, get numero() { return n; },
  };
  PG.jeux.epreuves = jeu;

  const MENU = window.MENU; if (!MENU) return;
  const ICONE = { corde: 'fe-corde', meche: 'fe-corde', allumette: 'fe-allumette', torche: 'fe-torche', seau: 'fe-seau', lance: 'fe-lance', sable: 'fe-sable', couverture: 'fe-couverture', hache: 'fe-pioche', pioche: 'fe-pioche' };
  const NOMS = { corde: 'Corde', meche: 'Mèche', allumette: 'Allumette', torche: 'Torche', seau: 'Seau', lance: 'Lance', sable: 'Sable', couverture: 'Couverture', hache: 'Hache', pioche: 'Pioche' };
  Object.assign(PG.OUT, { hache: 'Hache · touche ce qu’il faut abattre', meche: 'Mèche lente · tire d’un point à un autre' });
  jeu.bas = () => {
    const ep = E[n], fin = p && p.c.resultat != null, l = [];
    if (!fin) {
      for (const o of outils()) {
        const t = o.startsWith('st-') ? o.slice(3) : null, k = t ? p.reste('poser', t) : p.reste(o);
        const nom = (t ? window.FEU_STRUCT.TYPES[t].nom.replace(' de paille', '') : NOMS[o]) + (o === 'lance' || o === 'couverture' || (o === 'seau' && ep.stock.eau) ? '' : ' ' + Math.max(0, k));
        l.push({ id: o, nom: nom[0].toUpperCase() + nom.slice(1), icone: t ? 'fe-piece' : ICONE[o], type: 'outil', lire: () => PG.r.outil === o, ecrire: () => { PG.regler({ outil: o }); PG.dire(t ? 'Glisse pour viser, lâche pour poser' : PG.OUT[o], 2200); } });
      }
      if (ep.stock.poser) l.push({ id: 'angle', nom: 'Tourner', icone: 'fe-tourner', type: 'action', faire: () => { const t = PG.r.outil.startsWith('st-') ? PG.r.outil.slice(3) : ''; angle = ANGLES[(ANGLES.indexOf(angleDe(t)) + 1) % 4]; PG.dire(['À plat', 'Debout', 'Penchée à gauche', 'Penchée à droite'][ANGLES.indexOf(angle)], 1500); } });
      if (ep.stock.acier && !p.c.pose) for (const [mat, nom] of [['acier', 'Poutre d’acier'], ['chene', 'Poutre de chêne']]) l.push({ id: 'poutre-' + mat, nom, icone: 'fe-piece', type: 'action', faire: () => { p.geste('poutre', { mat }); peindre(); majBarre(); if (m.etat.pause) m.regler({ pause: true }); } });
      if (ep.lancer && !ep.depart && !p.c.lance && (!ep.stock.acier || p.c.pose)) l.push({ id: 'lancerfeu', nom: ep.lancerNom || 'Le feu', icone: 'fe-essence', type: 'action', faire: () => { detail = false; S.demarrer(); p.lancer(); majBarre(); } });
    }
    l.push({ id: 'refaire', nom: 'Recommencer', icone: 'recommencer', type: 'action', faire: () => charger(n) });
    if (fin) l.push({ id: 'suivante', nom: 'Suivante', icone: 'fe-spectacle', type: 'action', faire: () => charger(n + 1) });
    return l;
  };
  API.feuille = (h) => {
    const e = lireE(); let fam = '';
    let g = null;
    E.forEach((ep, i) => {
      if (ep.fam !== fam) { fam = ep.fam; const t = document.createElement('div'); t.className = 'fe-famille'; t.textContent = fam; h.appendChild(t); g = document.createElement('div'); g.className = 'fe-vignettes'; h.appendChild(g); }
      const b = document.createElement('button'); b.type = 'button'; b.className = 'fe-vign'; b.setAttribute('data-mn', 'epreuve:' + ep.id);
      const s = document.createElement('span'); s.textContent = (i + 1) + '. ' + ep.nom; const k = document.createElement('span'); k.textContent = etoiles(e[ep.id] || 0); b.append(s, k);
      b.addEventListener('click', () => { PG.menu.fermerFeuille(); charger(i); }); g.appendChild(b);
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
