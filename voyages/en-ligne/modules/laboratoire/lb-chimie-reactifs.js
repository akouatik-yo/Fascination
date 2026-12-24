/* Laboratoire — catalogue des réactifs (produits de départ ET produits de réaction).
   Global LBCHIMIE.REACTIFS : id → { id, nom, formule, etat, couleur, teinte, trouble, d, acide, dens, maison, sim, note }
   etat   : 'liquide' | 'poudre' | 'solide' | 'gaz' | 'metal' | 'pate'
   couleur: couleur vue en solution ou en tas (hex) ; teinte : force de coloration d'une solution (0 = incolore, 1 = très foncée)
   trouble: 0..1 opacité d'une suspension ou d'un solide en tas ; dens : densité (eau = 1)
   d      : [niveau 0..3, pictos…] niveau 0 sans danger, 1 vigilance, 2 danger, 3 danger fort (jamais proposé hors simulation)
   acide  : équivalent acide (+) ou basique (−) par unité, force comprise (fort = ±1 ; faible : très petit, pour que le pH reste réaliste)
   maison : produit courant d'une maison (utilisable dans « À la maison ») ; sim : n'existe que dans la simulation
   Les quantités du jeu sont des « doses » relatives (1 dose ≈ une pipette ou une cuillère) : aucune masse, aucune concentration réelle. */
(function (g) {
  'use strict';
  var L = g.LBCHIMIE = g.LBCHIMIE || {};
  var R = L.REACTIFS = {};
  function r(id, nom, formule, etat, couleur, o) {
    o = o || {};
    R[id] = {
      id: id, nom: nom, formule: formule, etat: etat, couleur: couleur, teinte: o.teinte || 0, trouble: o.trouble || 0,
      d: o.d || [0], acide: o.acide || 0, dens: o.dens || 1, maison: !!o.maison, sim: !!o.sim, produit: !!o.produit, note: o.note || ''
    };
  }
  var D = function (n, p) { return [n].concat(p ? p.split(' ') : []); };

  /* ---------- solvants et produits courants (maison) ---------- */
  r('eau', 'Eau', 'H₂O', 'liquide', '#f4fbff', { maison: 1, note: 'Le solvant universel. Au labo on utilise de l’eau distillée, sans sels dissous.' });
  r('eau_chaude', 'Eau chaude', 'H₂O', 'liquide', '#f4fbff', { maison: 1, d: D(1, 'chaud'), note: 'Eau très chaude du robinet ou de la bouilloire : attention aux brûlures.' });
  r('glace', 'Glace', 'H₂O', 'solide', '#e6f4ff', { maison: 1, trouble: .5, dens: .92, note: 'Eau solide. Elle flotte car elle est un peu moins dense que l’eau liquide.' });
  r('vinaigre', 'Vinaigre blanc', 'CH₃COOH', 'liquide', '#f6faf8', { maison: 1, acide: .006, d: D(1, 'irritant'), note: 'Un acide faible (l’acide éthanoïque). Il pique le nez, mais ne ronge pas la peau.' });
  r('citron', 'Jus de citron', 'C₆H₈O₇', 'liquide', '#f7f0b0', { maison: 1, acide: .004, teinte: .08, d: D(1), note: 'Contient de l’acide citrique, un autre acide faible.' });
  r('bicarbonate', 'Bicarbonate de soude', 'NaHCO₃', 'poudre', '#fbfbf8', { maison: 1, acide: -.00001, trouble: .7, note: 'Une base très douce, utilisée en cuisine et pour le ménage.' });
  r('sel', 'Sel de cuisine', 'NaCl', 'poudre', '#fdfdfb', { maison: 1, trouble: .7, dens: 1.2, note: 'Du chlorure de sodium. Il se dissout dans l’eau mais ne change pas son acidité.' });
  r('sucre', 'Sucre', 'C₁₂H₂₂O₁₁', 'poudre', '#fffdf6', { maison: 1, trouble: .7, dens: 1.1, note: 'Du saccharose : une molécule riche en carbone et en hydrogène, donc très énergétique.' });
  r('huile', 'Huile de tournesol', 'lipides', 'liquide', '#f2d24a', { maison: 1, teinte: .12, dens: .91, note: 'Elle ne se mélange pas à l’eau (elle n’a pas d’affinité avec elle) et flotte dessus.' });
  r('miel', 'Miel', 'sucres', 'pate', '#d28a14', { maison: 1, teinte: .55, dens: 1.4, note: 'Épais et très dense : beaucoup de sucre dissous dans peu d’eau.' });
  r('sirop', 'Sirop de sucre', 'sucres', 'liquide', '#e8c070', { maison: 1, teinte: .2, dens: 1.25, note: 'Du sucre dissous dans de l’eau : plus lourd que l’eau pure.' });
  r('liquide_vaisselle', 'Liquide vaisselle', 'tensioactifs', 'liquide', '#9fe0b0', { maison: 1, teinte: .1, dens: 1.03, d: D(1, 'irritant'), note: 'Ses molécules aiment à la fois l’eau et la graisse : elles piègent l’air et font mousser.' });
  r('lait', 'Lait entier', 'eau, graisses, protéines', 'liquide', '#fbf8f0', { maison: 1, trouble: .85, dens: 1.03, note: 'Contient de la caséine, une protéine qui coagule en milieu acide.' });
  r('levure', 'Levure de boulanger', 'Saccharomyces', 'poudre', '#d9b98a', { maison: 1, trouble: .8, note: 'Des champignons microscopiques vivants. Leur enzyme (la catalase) accélère la décomposition de l’eau oxygénée.' });
  r('maizena', 'Fécule de maïs', '(C₆H₁₀O₅)ₙ', 'poudre', '#fffef8', { maison: 1, trouble: .9, note: 'De l’amidon. Mélangé à l’eau, il donne un fluide étonnant.' });
  r('eau_gazeuse', 'Eau gazeuse', 'H₂O + CO₂', 'liquide', '#f4fbff', { maison: 1, acide: .0001, note: 'De l’eau avec du gaz carbonique dissous, qui s’échappe en bulles.' });
  r('comprime', 'Comprimé effervescent', 'acide + carbonate', 'solide', '#fafaf5', { maison: 1, trouble: .9, note: 'Contient un acide et un carbonate secs, qui ne réagissent qu’une fois mouillés.' });
  r('h2o2_3', 'Eau oxygénée 3 %', 'H₂O₂', 'liquide', '#f6fbff', { maison: 1, d: D(1, 'irritant'), note: 'Celle de la pharmacie. Elle se décompose lentement en eau et en oxygène.' });
  r('colorant_rouge', 'Colorant rouge', 'colorant alimentaire', 'liquide', '#e0262d', { maison: 1, teinte: 1 });
  r('colorant_bleu', 'Colorant bleu', 'colorant alimentaire', 'liquide', '#1f4fd8', { maison: 1, teinte: 1 });
  r('colorant_vert', 'Colorant vert', 'colorant alimentaire', 'liquide', '#26b04a', { maison: 1, teinte: 1 });
  r('colorant_jaune', 'Colorant jaune', 'colorant alimentaire', 'liquide', '#f2d21c', { maison: 1, teinte: 1 });
  r('chou_rouge', 'Jus de chou rouge', 'anthocyanes', 'liquide', '#7a3d9a', { maison: 1, teinte: .7, note: 'Un indicateur naturel : sa couleur dépend de l’acidité de ce qu’on y verse.' });
  r('oeuf', 'Œuf', 'coquille de calcaire', 'solide', '#f3ead8', { maison: 1, trouble: 1, dens: 1.08, note: 'Sa coquille est en carbonate de calcium, comme la craie.' });
  r('feutre', 'Encre de feutre', 'pigments', 'liquide', '#222', { maison: 1, teinte: .9 });
  r('jus_citron_papier', 'Encre de citron', 'jus de citron', 'liquide', '#f7f0b0', { maison: 1 });
  r('raisin', 'Raisin sec', 'fruit', 'solide', '#4b2a22', { maison: 1, trouble: 1, dens: 1.1 });

  /* ---------- acides, bases, sels de laboratoire ---------- */
  r('hcl', 'Acide chlorhydrique dilué', 'HCl', 'liquide', '#f4faf6', { acide: 1, d: D(2, 'corrosif'), note: 'Un acide fort : il ronge les métaux et la peau. Gants et lunettes.' });
  r('hcl_conc', 'Acide chlorhydrique concentré', 'HCl', 'liquide', '#f4f9d0', { acide: 1, d: D(3, 'corrosif'), sim: 1, note: 'Il dégage des vapeurs piquantes. Réservé à la hotte, ici en simulation.' });
  r('h2so4', 'Acide sulfurique concentré', 'H₂SO₄', 'liquide', '#f2f2e0', { acide: 1, d: D(3, 'corrosif'), sim: 1, dens: 1.8, note: 'Il avale l’eau des matières qu’il touche. Simulation uniquement.' });
  r('hno3', 'Acide nitrique concentré', 'HNO₃', 'liquide', '#f7f4d8', { acide: 1, d: D(3, 'corrosif comburant'), sim: 1, note: 'Un acide qui attaque même le cuivre. Simulation uniquement.' });
  r('naoh', 'Soude diluée', 'NaOH', 'liquide', '#f4fbff', { acide: -1, d: D(2, 'corrosif'), note: 'Une base forte : elle est glissante, savonneuse et ronge la peau.' });
  r('nh3', 'Ammoniaque diluée', 'NH₃', 'liquide', '#f4fbff', { acide: -.01, d: D(2, 'irritant'), note: 'Une base faible à l’odeur piquante. À manipuler sous la hotte.' });
  r('na2co3', 'Carbonate de sodium', 'Na₂CO₃', 'poudre', '#fbfbf8', { acide: -.0005, trouble: .7, d: D(1, 'irritant'), note: 'Les « cristaux de soude » du ménage.' });
  r('caco3', 'Marbre (carbonate de calcium)', 'CaCO₃', 'solide', '#f1efe9', { trouble: 1, dens: 2.7, note: 'La roche des statues, la craie et les coquillages.' });
  r('kcl', 'Chlorure de potassium', 'KCl', 'poudre', '#fdfdfb', { trouble: .7 });
  r('licl', 'Chlorure de lithium', 'LiCl', 'poudre', '#fdfdfb', { trouble: .7, d: D(1, 'irritant') });
  r('cacl2', 'Chlorure de calcium', 'CaCl₂', 'poudre', '#fdfdfb', { trouble: .7, d: D(1, 'irritant') });
  r('srcl2', 'Chlorure de strontium', 'SrCl₂', 'poudre', '#fdfdfb', { trouble: .7, d: D(1, 'irritant') });
  r('bacl2', 'Chlorure de baryum', 'BaCl₂', 'poudre', '#fdfdfb', { trouble: .7, d: D(2, 'toxique'), sim: 1, note: 'Toxique : on ne l’ingère jamais. Simulation uniquement.' });
  r('cuso4', 'Sulfate de cuivre', 'CuSO₄', 'poudre', '#2f8fd6', { teinte: .6, trouble: .7, d: D(2, 'nocif env'), note: 'Bleu intense en solution. Nocif pour les poissons.' });
  r('agno3', 'Nitrate d’argent', 'AgNO₃', 'poudre', '#f5f5f5', { trouble: .6, d: D(2, 'corrosif env'), sim: 1, note: 'Il tache la peau en noir. Simulation uniquement.' });
  r('pb_no3', 'Nitrate de plomb', 'Pb(NO₃)₂', 'poudre', '#fafafa', { trouble: .6, d: D(3, 'toxique env'), sim: 1, note: 'Le plomb est toxique : simulation uniquement.' });
  r('ki', 'Iodure de potassium', 'KI', 'poudre', '#fdfdfb', { trouble: .6, d: D(1) });
  r('fecl3', 'Chlorure de fer (III)', 'FeCl₃', 'liquide', '#d9a53a', { teinte: .5, d: D(2, 'corrosif'), acide: .02 });
  r('kscn', 'Thiocyanate de potassium', 'KSCN', 'liquide', '#f6fbff', { d: D(1, 'irritant') });
  r('kmno4', 'Permanganate de potassium', 'KMnO₄', 'poudre', '#6a1b9a', { teinte: 1, trouble: .8, d: D(2, 'comburant'), sim: 1, note: 'Violet intense. Il oxyde presque tout : simulation uniquement.' });
  r('glycerol', 'Glycérol', 'C₃H₈O₃', 'pate', '#f8fbff', { dens: 1.26, d: D(0), note: 'Un liquide épais et sucré, très utilisé en cosmétique.' });
  r('ethanol', 'Éthanol', 'C₂H₅OH', 'liquide', '#f7fbff', { dens: .79, d: D(2, 'inflammable'), note: 'L’alcool. Ses vapeurs brûlent. Loin de toute flamme !' });
  r('acide_borique', 'Acide borique', 'H₃BO₃', 'poudre', '#fdfdfb', { trouble: .7, d: D(1) });
  r('bbt', 'Bleu de bromothymol', 'indicateur', 'liquide', '#4a8fd6', { teinte: .35, note: 'Jaune en milieu acide, vert au neutre, bleu en milieu basique.' });
  r('phenol', 'Phénolphtaléine', 'indicateur', 'liquide', '#f6fbff', { note: 'Incolore, mais rose vif en milieu basique.' });
  r('orange_methyle', 'Hélianthine', 'indicateur', 'liquide', '#f09a22', { teinte: .5, note: 'Rouge en milieu acide, jaune au-delà de pH 4,4.' });
  r('universel', 'Indicateur universel', 'mélange d’indicateurs', 'liquide', '#9ad04a', { teinte: .4, note: 'Plusieurs indicateurs mélangés : tout l’arc-en-ciel selon le pH.' });
  r('amidon', 'Empois d’amidon', 'amidon', 'liquide', '#f6f6f2', { trouble: .15 });
  r('lugol', 'Lugol (iode)', 'I₂ + KI', 'liquide', '#b4561b', { teinte: .9, d: D(1, 'irritant'), note: 'Brun, il devient bleu-noir au contact de l’amidon.' });
  r('bleu_methylene', 'Bleu de méthylène', 'C₁₆H₁₈ClN₃S', 'liquide', '#1a46c8', { teinte: 1, d: D(1), note: 'Un colorant qui redevient incolore quand il manque d’oxygène.' });
  r('eosine', 'Éosine', 'colorant', 'liquide', '#e0305a', { teinte: .9 });
  r('glucose', 'Glucose', 'C₆H₁₂O₆', 'poudre', '#fffefa', { trouble: .6 });
  r('luminol', 'Luminol alcalin', 'C₈H₇N₃O₂', 'liquide', '#e8eefc', { acide: -.05, d: D(1), note: 'Une molécule qui émet de la lumière bleue en s’oxydant.' });
  r('k3fe', 'Ferricyanure de potassium', 'K₃Fe(CN)₆', 'poudre', '#e0a010', { teinte: .5, d: D(1), sim: 1 });
  r('fluoresceine', 'Fluorescéine', 'C₂₀H₁₂O₅', 'liquide', '#c8f020', { teinte: .5, note: 'Vert jaune, elle brille sous une lampe à lumière noire.' });
  r('acetate_sursat', 'Acétate de sodium sursaturé', 'CH₃COONa', 'liquide', '#f6fbff', { note: 'Une solution qui contient plus de sel que la normale : un choc la fait cristalliser d’un coup.' });
  r('bromate', 'Bromate de potassium', 'KBrO₃', 'poudre', '#fdfdfb', { d: D(3, 'toxique comburant'), sim: 1 });
  r('malonique', 'Acide malonique', 'CH₂(COOH)₂', 'poudre', '#fdfdfb', { acide: .01, d: D(1, 'irritant'), sim: 1 });
  r('ferroine', 'Ferroïne', 'complexe du fer', 'liquide', '#d8301c', { teinte: .8, sim: 1 });
  r('h2o2_30', 'Eau oxygénée concentrée', 'H₂O₂', 'liquide', '#f6fbff', { d: D(3, 'corrosif comburant'), sim: 1, note: 'Dix fois plus concentrée que celle de la pharmacie. Simulation uniquement.' });
  r('nitrate_amm', 'Chlorure d’ammonium', 'NH₄Cl', 'poudre', '#fdfdfb', { trouble: .7 });
  r('dichromate', 'Dichromate d’ammonium', '(NH₄)₂Cr₂O₇', 'poudre', '#e8641a', { teinte: .9, trouble: .9, d: D(3, 'toxique cancerogene'), sim: 1, note: 'Toxique. Ne se manipule qu’en simulation.' });
  r('chlorate', 'Chlorate de potassium', 'KClO₃', 'poudre', '#fdfdfb', { d: D(3, 'comburant'), sim: 1 });
  r('ours', 'Bonbon en gélatine', 'sucres', 'solide', '#d6342a', { trouble: 1, sim: 1 });
  r('ruban_mg', 'Ruban de magnésium', 'Mg', 'metal', '#c9ccd0', { trouble: 1, d: D(2, 'inflammable'), sim: 1 });
  r('zinc', 'Zinc en grenaille', 'Zn', 'metal', '#9aa3ab', { trouble: 1, dens: 7 });
  r('fer', 'Paille de fer', 'Fe', 'metal', '#6d6a66', { trouble: 1, dens: 7.8 });
  r('cuivre', 'Fil de cuivre', 'Cu', 'metal', '#c4713a', { trouble: 1, dens: 8.9 });
  r('alu', 'Poudre d’aluminium', 'Al', 'poudre', '#bfc3c8', { trouble: 1, d: D(2, 'inflammable'), sim: 1 });
  r('fe2o3', 'Oxyde de fer (rouille)', 'Fe₂O₃', 'poudre', '#9a3b1d', { teinte: .9, trouble: 1, sim: 1 });
  r('sodium', 'Sodium', 'Na', 'metal', '#c7ccd1', { trouble: 1, d: D(3, 'inflammable corrosif'), sim: 1, dens: .97, note: 'Un métal mou qui réagit violemment avec l’eau. Simulation uniquement.' });
  r('na2so4', 'Sulfate de sodium', 'Na₂SO₄', 'poudre', '#fdfdfb', { trouble: .7, note: 'Un sel qui rend l’eau conductrice sans rien produire de gênant à l’électrolyse.' });
  r('thermite', 'Mélange de poudres métalliques', 'Al + Fe₂O₃', 'poudre', '#6f4a3a', { trouble: 1, d: D(3, 'inflammable'), sim: 1 });

  /* ---------- produits de réaction ---------- */
  var P = function (id, nom, formule, etat, couleur, o) { o = o || {}; o.produit = 1; r(id, nom, formule, etat, couleur, o); };
  P('co2', 'Gaz carbonique', 'CO₂', 'gaz', '#e8eef2', { note: 'Plus lourd que l’air, il ne brûle pas et éteint les flammes.' });
  P('h2', 'Hydrogène', 'H₂', 'gaz', '#f0f6ff', { d: D(2, 'inflammable'), note: 'Le plus léger des gaz. Il brûle avec un « pop » caractéristique.' });
  P('o2', 'Dioxygène', 'O₂', 'gaz', '#eef6ff', { note: 'Le gaz de l’air qui entretient les flammes.' });
  P('no2', 'Dioxyde d’azote', 'NO₂', 'gaz', '#b5501a', { teinte: .9, d: D(3, 'toxique'), sim: 1, note: 'Un gaz brun-roux toxique. Simulation uniquement.' });
  P('vapeur', 'Vapeur d’eau', 'H₂O', 'gaz', '#f2f6fa');
  P('fumee_blanche', 'Fumée de chlorure d’ammonium', 'NH₄Cl', 'gaz', '#f2f2f2');
  P('pbi2', 'Iodure de plomb', 'PbI₂', 'poudre', '#f4c010', { teinte: .9, trouble: .95, dens: 6, note: 'De minuscules paillettes jaune d’or.' });
  P('cuoh2', 'Hydroxyde de cuivre', 'Cu(OH)₂', 'poudre', '#3a7fe0', { teinte: .7, trouble: .95, note: 'Un précipité bleu clair, gélatineux.' });
  P('cu_nh3', 'Complexe cuivre-ammoniac', '[Cu(NH₃)₄]²⁺', 'liquide', '#1a2fb0', { teinte: 1, note: 'Un bleu profond, presque violet.' });
  P('agcl', 'Chlorure d’argent', 'AgCl', 'poudre', '#f8f8f8', { trouble: .95 });
  P('baso4', 'Sulfate de baryum', 'BaSO₄', 'poudre', '#fafafa', { trouble: .95 });
  P('fe_scn', 'Complexe fer-thiocyanate', '[Fe(SCN)]²⁺', 'liquide', '#a80c12', { teinte: 1, note: 'Rouge sang : le « sang » d’un tour de magie.' });
  P('fe_oh3', 'Hydroxyde de fer (rouille)', 'Fe(OH)₃', 'poudre', '#a5501c', { teinte: .8, trouble: .95 });
  P('i2', 'Diiode', 'I₂', 'liquide', '#a25a18', { teinte: .8 });
  P('i2_amidon', 'Complexe iode-amidon', 'I₂·amidon', 'liquide', '#10102c', { teinte: 1, trouble: .5, note: 'Bleu-noir : le test classique de l’amidon.' });
  P('mno2', 'Dioxyde de manganèse', 'MnO₂', 'poudre', '#4a2c18', { teinte: .9, trouble: .9 });
  P('carbone', 'Carbone', 'C', 'solide', '#0c0c0e', { trouble: 1, dens: .6 });
  P('mousse', 'Mousse', 'bulles + liquide', 'pate', '#f6f8fa', { trouble: .7, dens: .1 });
  P('mousse_levure', 'Mousse d’oxygène', 'bulles + liquide', 'pate', '#f6f8fa', { trouble: .7, dens: .1 });
  P('caseine', 'Caillé de lait (caséine)', 'protéine', 'pate', '#fbf6e6', { trouble: 1, dens: 1.1, note: 'Une pâte souple qui durcit en séchant : on a fabriqué du plastique naturel.' });
  P('ag', 'Argent métallique', 'Ag', 'metal', '#dfe3e8', { trouble: 1 });
  P('cu_depot', 'Cuivre métallique', 'Cu', 'metal', '#c4713a', { trouble: 1 });
  P('zn_so4', 'Sel de zinc', 'ZnCl₂', 'liquide', '#f4faf6', {});
  P('fe_so4', 'Sel de fer (II)', 'FeSO₄', 'liquide', '#8fcf9a', { teinte: .35, note: 'Une solution verdâtre pâle.' });
  P('mgcl2', 'Chlorure de magnésium', 'MgCl₂', 'liquide', '#f4faf6', {});
  P('mgo', 'Oxyde de magnésium', 'MgO', 'poudre', '#fbfbfb', { trouble: 1, note: 'La cendre blanche du magnésium.' });
  P('naoh_sol', 'Soude formée', 'NaOH', 'liquide', '#f4fbff', { acide: -1, d: D(2, 'corrosif') });
  P('cr2o3', 'Oxyde de chrome', 'Cr₂O₃', 'poudre', '#3f7a3a', { teinte: .9, trouble: 1 });
  P('fe_fondu', 'Fer en fusion', 'Fe', 'solide', '#ffd0a0', { trouble: 1 });
  P('alu_oxyde', 'Scories d’alumine', 'Al₂O₃', 'solide', '#d9d2c8', { trouble: 1 });
  P('sel_cuivre', 'Sel de cuivre (II)', 'CuCl₂', 'liquide', '#4aa8a0', { teinte: .6 });
  P('oobleck', 'Fluide non newtonien', 'amidon + eau', 'pate', '#f4f0e6', { trouble: .9, dens: 1.4, note: 'Liquide si on le laisse couler, solide si on le frappe.' });
  P('cristaux', 'Cristaux', 'cristaux', 'solide', '#f4f8ff', { trouble: .8 });
  P('colore_chou', 'Chou rouge (indicateur)', 'anthocyanes', 'liquide', '#7a3d9a', { teinte: .7 });
  P('papier_brun', 'Papier brûlé par le jus', 'papier', 'solide', '#a2682a', { trouble: 1 });
  P('oeuf_nu', 'Œuf sans coquille', 'œuf', 'solide', '#f3e0a8', { trouble: 1, dens: 1.08 });
  P('bleu_reduit', 'Bleu de méthylène réduit (incolore)', 'leuco', 'liquide', '#f4f8ff', {});
  P('verre_fondu', 'Résidu incandescent', 'scories', 'solide', '#ffb060', { trouble: 1 });

  /* Aide : produits courants disponibles dans « À la maison » */
  L.maison = function () { return Object.keys(R).filter(function (k) { return R[k].maison && !R[k].produit; }); };
  L.reactif = function (id) { return R[id] || null; };
})(typeof window !== 'undefined' ? window : globalThis);
