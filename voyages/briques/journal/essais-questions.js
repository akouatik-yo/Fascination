/* Voyages · essais automatiques : les questions posées à la personne qui regarde (données, à relire et compléter).
   Rangées par module, puis par la clé (`cle`) d'une étape d'essais-parcours.js : la question vient juste après cette étape, la scène continue derrière.
   Clés communes à tous les modules : ouverture (juste après l'arrivée), son (après avoir allumé le son), fin (en quittant).
   La carte de synthèse « Tu y reviendrais ? » s'ajoute seule à la fin de chaque module : ne pas l'écrire ici.

   Formes :
     { t: 'etoiles', q: 'question', gauche: 'ce que vaut 1', droite: 'ce que vaut 5' }
     { t: 'choix', q: 'question', r: ['2 à 4 réponses'], plusieurs: true }           plusieurs : on peut en cocher plus d'une
     { t: 'action', q: 'consigne', duree: 12, puis: { … une question } }              la personne a la main ; ses touchers sont mesurés
     { t: 'comparer', q: 'question', a: { niveau: 'haute', echelle: 1 }, b: { … } }   deux images, l'ordre est tiré au sort ; niveau : basse, moyenne, haute
   Facultatif : ecoute: 5 (secondes d'écoute avant la question) · avant: [cibles à toucher d'abord] · bonus: true (sautée si le temps manque).
   Règles : tutoiement, formulation neutre, une seule idée par question, rien qu'une mesure sache déjà. Le son passe d'abord. */
(function () {
  'use strict';
  const GRESILLE = { t: 'choix', q: 'As-tu entendu des grésillements ?', r: ['Non', 'Un peu', 'Beaucoup', 'Je n’entends rien'] };
  const COUPE = { t: 'choix', q: 'Le son s’est-il coupé ?', r: ['Non', 'Un instant', 'Il n’est pas revenu', 'Je n’entends rien'] };
  const SON = (q) => ({ t: 'etoiles', q: q || 'Le son te plaît-il ?', gauche: 'pas du tout', droite: 'beaucoup', ecoute: 3 });
  const VOLUME = { t: 'choix', q: 'Le volume du son, tel qu’il arrive ?', r: ['Trop faible', 'Juste', 'Trop fort', 'Je n’entends rien'] };
  const BEAU = (q) => ({ t: 'etoiles', q, gauche: 'pas du tout', droite: 'très' });
  const FLUIDE = { t: 'etoiles', q: 'Le mouvement te paraît-il fluide ?', gauche: 'très saccadé', droite: 'parfaitement fluide' };
  const VITESSE = (q) => ({ t: 'choix', q: q || 'La vitesse du mouvement ?', r: ['Trop lente', 'Bien', 'Trop rapide', 'Ça dépend des moments'] });
  const NET = { t: 'choix', q: 'L’image te paraît-elle nette ?', r: ['Nette', 'Un peu floue', 'Très floue', 'Floue puis nette'] };
  const LISIBLE = { t: 'choix', q: 'Les textes se lisent-ils bien ?', r: ['Oui', 'Trop petits', 'Trop peu contrastés', 'Il y en a trop'], plusieurs: true };
  const COMPRIS = (q) => ({ t: 'choix', q: q || 'As-tu compris ce que tu peux faire ici ?', r: ['Oui', 'À peu près', 'Non'] });
  const REPOND = { t: 'etoiles', q: 'La scène répondait-elle bien à ton doigt ?', gauche: 'pas du tout', droite: 'tout de suite' };
  const DEUX = { t: 'comparer', q: 'Quelle image préfères-tu ?', a: { niveau: 'haute', echelle: 1 }, b: { niveau: 'basse', echelle: 1 }, bonus: true };

  const ACCROCS = { t: 'choix', q: 'En le regardant bouger, vois-tu des accrocs ?', r: ['Aucun', 'Quelques-uns', 'Souvent', 'Ça rame tout du long'] };
  const MENUS = (q) => ({ t: 'choix', q: q || 'Sur cet écran, les menus te gênent-ils ?', r: ['Non, tout va bien', 'Trop petits à lire', 'Ils cachent la scène', 'Mal placés'], plusieurs: true });

  window.VOYAGES_QUESTIONS = {
    fracas: {
      titre: [BEAU('Cette affiche donne-t-elle envie de tirer ?')],
      tir1: [{ t: 'etoiles', q: 'La molette, la bande et le bouton du canon : agréables sous le doigt ?', gauche: 'pénibles', droite: 'un régal' }],
      tir3: [BEAU('Ce qui vient de se passer à l’écran était-il beau ?')],
      tir8: [{ t: 'choix', q: 'La difficulté des pièces que tu as vues ?', r: ['Trop facile', 'Juste ce qu’il faut', 'Trop difficile', 'Je ne vois pas quoi faire'] }],
      tirarma: [{ t: 'etoiles', q: 'Fracas te fait-il rire ?', gauche: 'pas du tout', droite: 'beaucoup' }],
    },
    cherche: {
      tableau: [{ t: 'etoiles', q: 'Chercher dans ce tableau est-il un plaisir ?', gauche: 'pas du tout', droite: 'beaucoup' }],
      indice: [{ t: 'choix', q: 'La devinette et son indice ?', r: ['Trop facile', 'Juste ce qu’il faut', 'Trop difficile'] }],
    },
    maladroits: {
      fratrie: [ACCROCS], atelier: [MENUS()], cinema: [VITESSE('Le rythme du petit cinéma ?')],
    },
    lutherie: {
      son: [VOLUME, SON('Le son de cet instrument est-il agréable ?')],
      arche: [{ t: 'action', q: 'Pince quelques cordes, lentement puis vite.', duree: 14, puis: { t: 'choix', q: 'Entre ton doigt et la note, sens-tu un retard ?', r: ['Non, c’est immédiat', 'Un tout petit peu', 'Oui, ça gêne pour jouer'] } }],
      ombres: [{ t: 'choix', q: 'La caméra peut lire tes ombres, ta main ou ton visage, sans rien garder. L’utiliserais-tu ?', r: ['Oui, avec plaisir', 'Une fois, pour rire', 'Non, je préfère les doigts', 'Déjà essayé : ça marche mal'] }],
      concert: [{ t: 'choix', q: 'Lequel reprendrais-tu demain ?', r: ['L’Arche', 'Les cailloux', 'Les ombres', 'Les verres', 'Le carillon', 'Le Grognon', 'Le manège', 'La rouleuse', 'L’orage', 'La boîte à musique', 'La Grimace'], plusieurs: true }],
    },
    boutique: {
      son: [VOLUME, GRESILLE, SON('L’ambiance sonore de la boutique te plaît-elle ?')],
      salle: [BEAU('La grande salle te donne-t-elle envie de fouiller ?')],
      jouets: [{ t: 'action', q: 'Promène-toi : glisse le doigt, touche ce qui t’attire.', duree: 14, puis: COMPRIS('Voyais-tu ce qui peut se toucher ?') }],
      plan: [{ t: 'choix', q: 'Le plan t’aide-t-il à te repérer ?', r: ['Oui', 'Un peu', 'Non'] }, MENUS('Le plan et ses boutons se lisent-ils sans effort ?')],
    },
    iles: { temps: [MENUS()],
      ile: [BEAU('L’île est-elle belle ?'), DEUX, { t: 'action', q: 'Tourne autour de l’île avec un doigt, puis approche-toi avec deux.', duree: 14, puis: REPOND }, ACCROCS],
      archipel: [NET], son: [VOLUME, SON()], casserole: [COMPRIS('As-tu compris ce que montre la casserole ?')], spectacle: [VITESSE('Le rythme du grand voyage ?')],
    },
    herbier: {
      plongee: [VITESSE('La vitesse de la plongée ?'), FLUIDE, NET], son: [GRESILLE, SON()],
      explorer: [{ t: 'action', q: 'Écarte deux doigts sur l’image pour plonger toi-même.', duree: 12, puis: REPOND }], ateliers: [BEAU('La fougère est-elle belle ?')],
    },
    cristal: {
      ouverture: [BEAU('Cette première image te plaît-elle ?')], son: [VOLUME, SON()],
      flocon: [BEAU('Ce flocon est-il beau ?'), DEUX], vitre: [{ t: 'action', q: 'Touche le givre et vois ce qu’il fait.', duree: 14, puis: COMPRIS() }, ACCROCS], cuve: [BEAU('La glace te paraît-elle vraie ?')], pierres: [BEAU('L’intérieur du caillou est-il beau ?'), NET], lanterne: [COMPRIS('As-tu compris à quoi sert la lanterne ?')],
    },
    sirop: {
      son: [SON()], lettre: [{ t: 'action', q: 'Fais tourner la manivelle, dans un sens puis dans l’autre.', duree: 15, puis: COMPRIS('As-tu compris ce qui arrive à l’encre ?') }, BEAU('Le sirop et l’encre te paraissent-ils vrais ?')], cuves: [FLUIDE, MENUS()], presse: [LISIBLE],
    },
    auberge: {
      son: [SON()], chambre: [{ t: 'action', q: 'Déplace ton regard dans la pièce, avec le doigt.', duree: 12, puis: COMPRIS('As-tu vu ce qui cloche dans cette chambre ?') }, BEAU('Cette pièce est-elle belle ?')],
      masque: [{ t: 'choix', q: 'Le visage du masque te semble…', r: ['En creux', 'En relief', 'Ça change', 'Je ne sais pas'] }], bal: [VITESSE('Le rythme du bal ?')],
    },
    chaos: {
      son: [SON()], fils: [BEAU('Les fils sont-ils beaux ?'), DEUX, { t: 'action', q: 'Attrape les fils et tire dessus.', duree: 12, puis: REPOND }, ACCROCS], feuille: [COMPRIS('As-tu compris ce que montre la feuille ?')], etoffes: [BEAU('Les étoffes du tisserand sont-elles belles ?')], spectacle: [VITESSE('Le rythme du défilé ?')],
    },
    lois: { jardin: [MENUS()],
      son: [SON()], menagerie: [BEAU('Cette ménagerie te semble-t-elle vivante ?'), { t: 'action', q: 'Touche l’aquarium et observe ce qui change.', duree: 12, puis: COMPRIS() }], damier: [LISIBLE],
    },
    kaleidoscope: {
      son: [VOLUME, SON()], tube: [BEAU('Cette rosace est-elle belle ?'), { t: 'action', q: 'Fais tourner le tube, lentement, puis vite.', duree: 12, puis: REPOND }, DEUX, ACCROCS], nef: [BEAU('La nef de la cathédrale de poche est-elle belle ?')], lanterne: [FLUIDE],
    },
    eau: {
      son: [GRESILLE, SON('L’eau que tu entends va-t-elle avec celle que tu vois ?')], regarder: [BEAU('L’eau te paraît-elle vraie ?'), { t: 'action', q: 'Glisse vite ton doigt sur l’eau.', duree: 10, puis: REPOND }, DEUX, ACCROCS], faconner: [COMPRIS(), MENUS()],
    },
    ruche: {
      ouverture: [LISIBLE], son: [SON('Le bourdonnement te plaît-il ?')], fleur: [BEAU('La fleur et les abeilles sont-elles belles ?'), { t: 'action', q: 'Approche-toi d’une abeille et touche-la.', duree: 12, puis: COMPRIS('As-tu compris à quoi on joue ?') }],
    },
    refuge: {
      ouverture: [BEAU('Cette arrivée au refuge te plaît-elle ?')], son: [VOLUME, GRESILLE, SON('Les bruits du refuge sont-ils agréables ?')], nuit: [BEAU('Le refuge, la nuit, est-il beau ?'), DEUX, ACCROCS], village: [{ t: 'action', q: 'Touche un animal ou un objet qui t’attire.', duree: 14, puis: COMPRIS() }],
    },
    artifice: {
      simple: [{ t: 'choix', q: 'Cette bombe seule, comment sonne-t-elle ?', r: ['Bien', 'Trop faible', 'Elle grésille', 'Je n’entends rien'] }],
      bouquet: [GRESILLE, COUPE, BEAU('Le bouquet final est-il beau ?')],
      apres: [Object.assign({}, GRESILLE, { q: 'Et cette bombe seule, après le bouquet : des grésillements ?' })],
      bac: [{ t: 'action', q: 'Pose une pièce et allume-la.', duree: 15, puis: COMPRIS() }, MENUS()],
    },
    feu: { son: [GRESILLE, SON('Le crépitement te plaît-il ?')], foyer: [BEAU('Ce feu te paraît-il vrai ?'), ACCROCS], front: [{ t: 'action', q: 'Attise les flammes du doigt.', duree: 10, puis: REPOND }] },
    lave: { son: [SON()], lampe: [BEAU('Cette lampe te paraît-elle vraie ?'), VITESSE('La cire bouge-t-elle à la bonne vitesse ?'), ACCROCS] },
    sable: { son: [SON('Le bruit du sable te plaît-il ?')], dunes: [BEAU('Ces dunes te paraissent-elles vraies ?'), { t: 'action', q: 'Trace un chemin dans le sable.', duree: 10, puis: REPOND }] },
    abysses: { suivant: [MENUS()],
      son: [VOLUME, GRESILLE, SON('Le bathyscaphe sonne-t-il juste ?')], plongee: [BEAU('Ces profondeurs sont-elles belles ?'), LISIBLE], feerie: [VITESSE('Le rythme du voyage ?')],
    },
    asteria: { son: [SON()], systeme: [BEAU('Le Système solaire, à l’ouverture, est-il beau ?'), NET, ACCROCS], saturne: [BEAU('Et Saturne, de près ?'), ACCROCS], destination: [BEAU('Cette destination est-elle belle ?'), NET, ACCROCS], voyage: [VITESSE('La vitesse du voyage ?')] },
    nimbus: { son: [GRESILLE, SON()], ciel: [BEAU('Ce ciel te paraît-il vrai ?')], meduses: [FLUIDE], foudre: [{ t: 'choix', q: 'Le tonnerre et l’éclair…', r: ['Vont bien ensemble', 'Trop décalés', 'Trop forts', 'Je n’entends rien'] }] },
    egide: { son: [SON()], egide: [COMPRIS()] },
    resonance: { visions: [ACCROCS],
      son: [VOLUME, GRESILLE, SON('Cette musique te plaît-elle ?')], ecouter: [{ t: 'etoiles', q: 'L’image suit-elle la musique ?', gauche: 'pas du tout', droite: 'parfaitement' }, COUPE], eclairer: [LISIBLE],
    },
    sillage: { son: [GRESILLE], vue: [BEAU('L’image qui accompagne la musique est-elle belle ?'), { t: 'etoiles', q: 'L’image suit-elle le son ?', gauche: 'pas du tout', droite: 'parfaitement' }] },
    lumiere: { atelier: [COMPRIS('Comprends-tu par où commencer ?'), LISIBLE], laser: [BEAU('La scène du laser est-elle belle ?')] },
    cymatique: {
      son: [VOLUME, GRESILLE, { t: 'choix', q: 'Cette note, à la longue…', r: ['Agréable', 'Neutre', 'Fatigante', 'Je n’entends rien'], ecoute: 3 }],
      plaque: [{ t: 'action', q: 'Change la note et regarde le sable se déplacer.', duree: 14, puis: COMPRIS('As-tu vu le lien entre le son et le dessin ?') }, MENUS()], verres: [SON('Le son des verres te plaît-il ?')],
    },
    graveur: { compas: [MENUS()], son: [SON()], pendules: [BEAU('Ce dessin est-il beau ?'), { t: 'action', q: 'Lance un pendule avec le doigt.', duree: 12, puis: COMPRIS() }], cuivre: [BEAU('Le cuivre te paraît-il vrai ?')] },
    arachnofolies: {
      ouverture: [LISIBLE], son: [GRESILLE, SON()], epeire: [BEAU('Cette toile est-elle belle ?'), VITESSE('La vitesse de l’araignée ?'), ACCROCS], harpe: [{ t: 'action', q: 'Pince les fils de la toile comme une harpe.', duree: 12, puis: SON('Le son de la harpe te plaît-il ?') }],
    },
    fourmiliere: { son: [SON()], terrain: [BEAU('Ce terrain te paraît-il vrai ?'), { t: 'action', q: 'Touche une fourmi : la vue s’en approche et la suit.', duree: 14, puis: REPOND }, MENUS()], nuit: [COMPRIS('As-tu compris ce que montrent les traces ?')] },
    aquareve: { ouverture: [COMPRIS('Comprends-tu par où commencer ?')], peindre: [BEAU('Cette aquarelle est-elle belle ?'), VITESSE('La vitesse du pinceau ?')], pinceau: [{ t: 'action', q: 'Peins quelques traits.', duree: 15, puis: REPOND }] },
    'paillasse#paillasse': {
      ouverture: [LISIBLE], son: [SON()],
      goutte: [BEAU('Ce qui vient de se passer dans le ballon est-il beau ?'), ACCROCS],
      or: [BEAU('La pluie d’or est-elle belle ?')],
      flammes: [BEAU('Ces flammes te paraissent-elles vraies ?')],
      microscope: [{ t: 'action', q: 'Déplace la lame et tourne une molette.', duree: 14, puis: COMPRIS() }],
      plongee: [BEAU('Ce que montre le microscope te paraît-il vrai ?'), NET],
      console: [MENUS('Les commandes de la console sont-elles faciles à saisir ?')],
      pain: [BEAU('Ce pain moisi te paraît-il vrai ?')],
      lait: [{ t: 'action', q: 'Touche le lait avec le coton.', duree: 12, puis: REPOND }],
      volcan: [BEAU('Le volcan vaut-il le détour ?'), ACCROCS],
      levier: [{ t: 'etoiles', q: 'Le repaire te fait-il rire ?', gauche: 'pas du tout', droite: 'beaucoup' }],
      dentifrice: [ACCROCS],
    },
    mycelium: { son: [SON()], colonie: [BEAU('Cette colonie est-elle belle ?'), VITESSE('La vitesse de la pousse ?'), DEUX, ACCROCS], combat: [COMPRIS('As-tu compris qui gagne ?')], reverie: [BEAU('La scène « La rêverie » du mycélium est-elle belle ?')] },
    ferrofluide: { pointes: [MENUS()], son: [SON()], table: [BEAU('Ce liquide te paraît-il vrai ?'), { t: 'action', q: 'Promène ton doigt sur le liquide.', duree: 12, puis: REPOND }], ballet: [FLUIDE, VITESSE('Le rythme du ballet ?')] },
    patatras: {
      titre: [BEAU('Cette maison donne-t-elle envie d’entrer ?')],
      machine: [{ t: 'etoiles', q: 'La machine t’a-t-elle fait sourire ?', gauche: 'pas du tout', droite: 'beaucoup' }, ACCROCS],
      atelier: [MENUS('Les pièces de l’atelier sont-elles faciles à prendre ?')],
    },
    badaboum: {
      titre: [BEAU('Cette affiche donne-t-elle envie de tout faire tomber ?')],
      prepa: [COMPRIS('Comprends-tu où poser les charges ?'), MENUS()],
      spectacle: [{ t: 'etoiles', q: 'La chute est-elle un plaisir à regarder ?', gauche: 'pas du tout', droite: 'beaucoup' }, ACCROCS],
    },
    blob: {
      vivarium: [BEAU('Cette créature te paraît-elle vivante ?')],
      malaxer: [{ t: 'action', q: 'Malaxe la gelée : enfonce, étire, lâche.', duree: 14, puis: REPOND }],
      labyrinthe: [COMPRIS('Comprends-tu ce qu’il cherche ?'), ACCROCS],
      rails: [{ t: 'etoiles', q: 'Le voir tracer ses voies est-il un plaisir ?', gauche: 'pas du tout', droite: 'beaucoup' }],
      flocon: [{ t: 'action', q: 'Joue un moment à Saint-Flocon. Au bout de la partie vient la bande-annonce.', duree: 30, puis: MENUS('À Saint-Flocon, les boutons te gênent-ils ?') }],
    },
    grenier: {
      ouverture: [BEAU('Ce grenier donne-t-il envie d’y jouer ?')],
      depot: [MENUS('Au dépôt, arrives-tu à choisir sans chercher ?')],
      conduite: [{ t: 'action', q: 'Les commandes du train sont en bas : pousse le curseur vers « fonce », puis touche « Frein » et « Sifflet ».', haut: true, duree: 20, puis: REPOND }],
      ovale: [{ t: 'action', q: 'Dessine un ovale sur le tapis avec ton doigt.', duree: 18, puis: { t: 'choix', q: 'La voie est-elle sortie comme tu la voulais ?', r: ['Oui', 'À peu près', 'Non'] } }],
      deraillement: [{ t: 'etoiles', q: 'Le déraillement t’a-t-il fait rire ?', gauche: 'pas du tout', droite: 'beaucoup' }],
      entier: [ACCROCS],
    },
  };
})();
