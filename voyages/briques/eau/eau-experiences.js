/*
 * L'Eau — les expériences guidées (agent D). Global `EAU_EXPERIENCES`. Script classique, sans dépendance.
 * Données seulement + un petit conducteur. Tutoiement, deux phrases par étape ; le savant va dans `curieux`.
 *
 *   const X = EAU_EXPERIENCES.conducteur({ appliquer(action), dire(texte), lire() → mesures }, 'tsunami-monte');
 *   X.demarrer() · X.suivant() · X.precedent() · X.etape() · X.fin()
 *
 * Actions (le coque C et les espaces les exécutent) :
 *   { lieu: id } · { espace: 'plage'|'cote'|'bassin'|'baie' } · { camera: id } · { rayons: bool } · { houle: { Hs, Tp } } · { vent: f }
 *   { forme: 'banc'|'recif'|'canyon'|'chenal'|'digue', x, y, taille, hauteur? }  (au repère de la grille du lieu, en fractions 0..1)
 *   { aplatir: { x, y, rayon } } · { batteur: BATTEUR } · { sonde: x } (bassin, mètres) · { traceurs: x } · { vitesses: bool }
 *   { evenement: 'tsunami' } · { son: 'seul' } · { veille: bool } · { attendre: s }
 *   { observer: 'cle' } : demande à `lire()` une mesure ; le critère de l'étape dit ce qui est attendu.
 */
(function (root) {
  'use strict';
  const E = (id, titre, espace, duree, resume, etapes, bilan, curieux, refs) => ({ id, titre, espace, duree, resume, etapes, bilan, curieux, refs: refs || [] });

  const LISTE = [
    E('recif-invisible', 'Le récif invisible', 'plage', '4 min', 'Une vague qui casse là où rien ne se voit.',
      [
        { texte: 'Regarde cette plage calme : les vagues arrivent sans casser. Il n\'y a rien de visible sous l\'eau.', action: [{ lieu: 'landes' }, { camera: 'plage' }, { houle: { Hs: 1.2, Tp: 11 } }] },
        { texte: 'Pose un banc de sable au large avec « Façonner ». Observe où la vague se lève et où elle casse.', action: [{ forme: 'banc', x: 0.5, y: 0.45, taille: 40, hauteur: 5 }] },
        { texte: 'La vague casse sur le banc, puis se reforme derrière. Aplatis le banc : elle ne casse plus avant la plage.', action: [{ aplatir: { x: 0.5, y: 0.45, rayon: 50 } }] }
      ],
      'Une vague casse quand l\'eau devient trop peu profonde pour sa hauteur, environ 1,3 fois sa hauteur. Rien ne se voit à la surface : c\'est le fond qui décide.',
      'Le critère de déferlement H/h ≈ 0,78 est celui d\'une onde solitaire (McCowan, 1894) ; les houles réelles le dépassent un peu selon la pente.', ['McCowan, J. (1894), On the highest wave of permanent type, Philosophical Magazine 38']),
    E('meme-vague-deux-fonds', 'Même vague, deux fonds', 'plage', '5 min', 'Compare deux fonds sous la même houle.',
      [
        { texte: 'Choisis un lieu et garde la houle telle quelle. Regarde la forme de la vague quand elle arrive.', action: [{ lieu: 'pipeline' }] },
        { texte: 'Mets en mémoire ce fond (A), puis creuse ou relève le récif et mets en mémoire le nouveau (B).', action: [{ veille: false }] },
        { texte: 'Bascule entre A et B. Même mer, même vent : seule la forme du fond a changé, et la vague aussi.', action: [{ observer: 'ab' }] }
      ],
      'Le fond fait la vague. À houle égale, un fond abrupt donne un tube, un fond doux un déferlement qui s\'éboule.', 'La comparaison A / B rejoue la même houle (même graine) sur les deux fonds : la différence ne vient que du fond.'),
    E('fabrique-ton-tube', 'Fabrique ton tube', 'bassin', '5 min', 'La pente et la cambrure décident du type de vague.',
      [
        { texte: 'Dans le bassin, lance une houle sur une plage douce. La vague s\'éboule doucement : c\'est un déferlement déversant.', action: [{ lieu: 'bassin-pente-50' }, { batteur: { type: 'houle', H: 0.5, T: 6 } }] },
        { texte: 'Passe sur la plage de 1 pour 15 et lance une onde haute. Au ralenti, regarde la lèvre sortir, plonger et enfermer une poche d\'air.', action: [{ lieu: 'bassin-plongeante' }, { batteur: { type: 'solitaire', H: 1.1 } }] },
        { texte: 'Regarde le nombre ξ affiché en bas à gauche : plus le fond est raide, plus ξ est grand.', action: [{ observer: 'xi' }] }
      ],
      'Un déferlement s\'éboule si ξ est petit, plonge s\'il est moyen, et gonfle s\'il est grand. Teahupoʻo se trouve du côté de la marche.',
      'ξ = tan β / √(H/L₀) avec L₀ = gT²/2π. Seuils : 0,5 et 3,3 (Battjes, 1974).', ['Battjes, J. A. (1974), Surf similarity']),
    E('barre-qui-bouge', 'La barre qui bouge', 'plage', '6 min', 'À Mundaka, le sable se déplace et la vague change.',
      [
        { texte: 'Regarde la vague de Mundaka le long de la barre : elle casse d\'un bout à l\'autre.', action: [{ lieu: 'mundaka' }, { camera: 'chenal' }] },
        { texte: 'Laisse le temps passer, ou fais déferler une grosse houle. La barre se déplace et se creuse.', action: [{ houle: { Hs: 3.2, Tp: 14 } }] },
        { texte: 'Observe où casse la vague maintenant. Remets la barre d\'origine avec « Retour au fond d\'origine » pour comparer.', action: [{ observer: 'barre' }] }
      ],
      'Une plage de sable n\'est jamais définitive : les vagues déplacent le sable, et le sable change les vagues.',
      'Le fond évolue selon une loi de type Exner : ∂z/∂t = −(1/(1−p)) ∂q/∂x. Fonction réservée à ce lieu, dans un second temps.', ['Exner, F. M. (1925)']),
    E('onde-de-russell', 'L\'onde de Russell', 'bassin', '3 min', 'Une vague qui ne se déforme pas.',
      [
        { texte: 'Lance l\'onde solitaire dans le bassin à fond plat. Elle avance en gardant sa forme.', action: [{ lieu: 'bassin-plat' }, { batteur: { type: 'solitaire', H: 0.5 } }] },
        { texte: 'Pose deux sondes, à 30 m et à 60 m. Compare les deux courbes : même hauteur, même forme.', action: [{ sonde: 30 }, { sonde: 60 }] }
      ],
      'En 1834, un ingénieur écossais a suivi une telle onde à cheval sur un canal. Rien ne l\'étalait : le raidissement et la dispersion se compensaient.',
      'Forme : η = H sech²(κ(x − ct)), c = √(g(h + H)). Boussinesq l\'explique en 1872.', ['Russell, J. S. (1844), Report on Waves']),
    E('tsunami-monte', 'Un tsunami ne déferle pas : il monte', 'baie', '5 min', 'Un tsunami ne casse pas : il monte comme une marée rapide.',
      [
        { texte: 'Regarde la grande baie, calme. Lance le tsunami : l\'eau se retire d\'abord, parfois très loin.', action: [{ lieu: 'baie' }, { evenement: 'tsunami' }] },
        { texte: 'Suis la montée : il n\'y a pas de crête qui s\'enroule. L\'eau monte et avance sur la terre, longtemps.', action: [{ camera: 'plage' }] },
        { texte: 'Dans le bassin, un soulèvement du fond fait la même chose : la surface se lève d\'un coup, la vague est très longue.', action: [{ espace: 'bassin' }, { lieu: 'bassin-pente-20' }, { batteur: { type: 'soulevement', x: 10, largeur: 12, hauteur: 0.15, duree: 1 } }] }
      ],
      'Un tsunami est une onde si longue qu\'elle se comporte comme une marée très rapide. Si la mer se retire d\'un coup, monte en hauteur.',
      'Sa longueur d\'onde (des dizaines de km) est bien plus grande que la profondeur : c\'est une onde « longue », de célérité √(g h). Le bassin la fabrique comme les laboratoires, par un soulèvement du fond (Hammack, 1973).', ['Hammack, J. L. (1973)', 'Synolakis, C. E. (1987)']),
    E('ou-est-passee-la-vague', 'Où est passée la vague ?', 'plage', '4 min', 'La houle se concentre sur un banc.',
      [
        { texte: 'À Belharra, la mer est calme près de la côte. Pourtant une énorme vague se forme loin au large.', action: [{ lieu: 'belharra' }, { camera: 'bateau' }] },
        { texte: 'Active les rayons de houle : ils se resserrent au-dessus du banc, et la vague y grossit.', action: [{ rayons: true }] },
        { texte: 'Aplatis le banc avec le pinceau : les rayons restent droits, la grosse vague disparaît.', action: [{ aplatir: { x: 0.5, y: 0.75, rayon: 300 } }] }
      ],
      'Un banc agit comme une lentille : il rassemble l\'énergie de la houle comme un verre convexe rassemble la lumière.',
      'Les rayons suivent la loi de Snell avec la célérité de phase locale ; la hauteur varie comme √(b₀/b) ×√(cg₀/cg).', ['Dean, R. G. et Dalrymple, R. A. (1991)']),
    E('ecoute-la-plage', 'Écoute la plage, les yeux fermés', 'plage', '3 min', 'Le son seul : ressac, vent, oiseaux.',
      [
        { texte: 'Ferme les yeux. Le son vient de la vague : chaque déferlement claque, puis le ressac chuinte sur le sable.', action: [{ lieu: 'landes' }, { camera: 'ras' }, { son: 'seul' }, { veille: true }] },
        { texte: 'Écoute les galets rouler quand l\'eau redescend, puis rouvre les yeux : le bruit suivait la forme de la vague.', action: [{ attendre: 30 }] }
      ],
      'Le son d\'une plage est le déferlement en direct : plus la vague est grosse et haute, plus le claquement est grave.', 'Le son est synthétisé à partir de l\'énergie que dissipe le déferlement, pas enregistré.'),
    E('vague-qui-grossit', 'La vague qui grossit', 'bassin', '4 min', 'Sur une pente, une vague se lève.',
      [
        { texte: 'Dans le bassin, lance une onde sur la plage douce. Pose trois sondes, à 20, 50 et 80 m.', action: [{ lieu: 'bassin-pente-20' }, { batteur: { type: 'solitaire', H: 0.06 } }, { sonde: 20 }, { sonde: 50 }, { sonde: 80 }] },
        { texte: 'Compare la hauteur de la vague sur les trois courbes : elle grandit quand l\'eau devient moins profonde.', action: [{ observer: 'green' }] }
      ],
      'Quand la profondeur diminue lentement, la vague s\'élève : c\'est la loi de Green, H qui grandit comme h à la puissance −1/4.', 'Si la profondeur est divisée par 16, la hauteur double. Le bassin trace aussi la loi pour que tu la compares à la mesure.', ['Green, G. (1838)'])
  ];
  const PAR_ID = {}; LISTE.forEach(x => { PAR_ID[x.id] = x; });

  function conducteur(hote, id) {
    const x = PAR_ID[id]; let i = -1;
    const acteur = (a) => (Array.isArray(a) ? a : a ? [a] : []).forEach(act => hote.appliquer(act));
    const api = {
      experience: x, etape: () => i,
      demarrer() { i = -1; return api.suivant(); },
      suivant() { if (i >= x.etapes.length - 1) { hote.dire(x.bilan, 9000); return { fin: true }; } i++; const e = x.etapes[i]; acteur(e.action); hote.dire(e.texte, 12000); return { fin: false, etape: i, sur: x.etapes.length }; },
      precedent() { if (i > 0) { i--; hote.dire(x.etapes[i].texte, 12000); } return i; },
      fin() { i = -1; }
    };
    return api;
  }

  const API = { liste: LISTE, experience: id => PAR_ID[id] || null, conducteur };
  root.EAU_EXPERIENCES = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
