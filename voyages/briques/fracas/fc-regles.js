/* Fracas · la table UNIQUE des réactions de matières. Sans DOM.
   Aucune réaction n'existe ailleurs : quand le moteur en applique une, il la nomme ici (m.regle(id, position, objets)),
   et sa première survenue dans la partie émet l'événement `decouverte`. si / alors : pour la page de carnet. */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {};
  function R(id, nom, si, alors, phrase, matieres) { return { id: id, nom: nom, si: si, alors: alors, phrase: phrase, matieres: matieres }; }
  FC.regles = [
    /* eau */
    R('eau-eteint', 'L’eau éteint', 'de l’eau sur une flamme', 'plus de flamme', 'Le feu a fait pschit. Il est vexé.', ['eau', 'feu']),
    R('eau-carton', 'Le carton mouillé s’affaisse', 'un carton trempé', 'il s’écrase sous son poids, et sous celui du dessus', 'Il avait dit « haut et bas ». Il est surtout bas.', ['eau', 'carton']),
    R('eau-vapeur', 'L’eau bout', 'de l’eau sur du très chaud', 'de la vapeur, qui pousse', 'L’eau a pris de la hauteur.', ['eau', 'feu']),
    R('vapeur-pousse', 'La vapeur pousse', 'un jet de vapeur sur un objet', 'il se soulève ou il tourne', 'La révolution industrielle, mais sur une table.', ['vapeur']),
    R('eau-conduit', 'L’eau conduit le courant', 'une flaque sous tension', 'tout ce qui trempe dedans est branché', 'Ne pas prendre de bain ici.', ['eau', 'electricite']),
    R('eau-gele', 'L’eau gèle', 'du grand froid sur de l’eau', 'une plaque solide et glissante', 'L’eau s’est arrêtée pour réfléchir.', ['eau', 'froid']),
    R('pris-dans-la-glace', 'Pris dans la glace', 'une flaque gèle autour d’un objet', 'il ne bouge plus', 'Il voulait partir. Il partira au printemps.', ['eau', 'froid']),
    R('eponge-boit', 'L’éponge boit', 'une éponge dans l’eau', 'elle gonfle, et la flaque disparaît', 'Encore un verre ? Encore un verre.', ['eau', 'eponge']),
    R('eau-poudre', 'La poudre mouillée boude', 'de la poudre trempée', 'elle n’explosera pas', 'Boum ? Non. Pschou.', ['eau', 'poudre']),
    R('sable-mouille', 'Le sable mouillé tient', 'du sable et un peu d’eau', 'il devient solide', 'Un seau d’eau et le voilà architecte.', ['eau', 'sable']),
    R('flotte', 'Ça flotte', 'un objet léger dans l’eau', 'il remonte et il dérive', 'Le canard avait raison depuis le début.', ['eau']),
    R('trempe', 'Trempé, donc plus lourd', 'du tissu, du bois ou du papier mouillé', 'il pèse plus', 'Quelques kilos pris sans rien manger.', ['eau', 'tissu']),
    /* feu */
    R('feu-propage', 'Le feu se partage', 'une flamme près de bois, de carton ou de tissu', 'ça brûle aussi', 'Le feu est généreux. Trop.', ['feu', 'bois']),
    R('feu-corde', 'La corde brûle', 'une flamme sous une corde', 'elle lâche', 'Il ne tenait qu’à un fil. Il n’y a plus de fil.', ['feu', 'corde']),
    R('feu-fond', 'La chaleur fait fondre', 'de la glace, de la neige ou de la cire au chaud', 'elle rapetisse et disparaît', 'Elle n’était pas faite pour les vacances.', ['feu', 'glace']),
    R('feu-meche', 'La mèche s’allume', 'une flamme sur une mèche', 'tu as deux secondes', 'Tssssss. Ce bruit n’est jamais bon signe.', ['feu', 'poudre']),
    R('feu-poudre', 'La poudre explose', 'une étincelle sur de la poudre sèche', 'boum', 'Elle attendait ça depuis des années.', ['feu', 'poudre']),
    R('feu-huile', 'L’huile s’enflamme', 'une flamme sur de l’huile', 'toute la flaque brûle', 'Une flaque, une étincelle, plus de sourcils.', ['feu', 'huile']),
    R('feu-vapeur', 'La chaudière monte en pression', 'une cuve d’eau sur le feu', 'un jet de vapeur au bec', 'Le thé sera prêt. La cuisine, moins.', ['feu', 'eau']),
    R('feu-ballon', 'Le ballon éclate', 'une flamme ou une pointe sur un ballon', 'pan, il lâche ce qu’il portait', 'Il avait le caractère un peu gonflé.', ['feu', 'baudruche']),
    R('air-chaud', 'L’air chaud porte', 'une flamme sous une grande toile', 'elle gonfle, et elle monte', 'Il suffisait de lui dire des choses brûlantes.', ['feu', 'tissu']),
    R('feu-seche', 'La chaleur sèche', 'un objet mouillé près du feu', 'il redevient sec', 'Séchage express, option barbecue.', ['feu', 'eau']),
    R('grand-air', 'L’air chaud monte', 'une chose très légère au-dessus d’un feu', 'elle s’envole', 'Elle prend l’ascenseur.', ['feu', 'vent']),
    /* froid */
    R('froid-cassant', 'Gelé, donc cassant', 'du métal ou du caoutchouc givré', 'un petit choc suffit à le briser', 'Même les durs ont leurs jours fragiles.', ['froid', 'metal']),
    R('froid-eteint', 'Le froid éteint', 'du givre sur une flamme', 'plus de flamme', 'Le feu a attrapé froid.', ['froid', 'feu']),
    R('glace-eclate', 'La glace prend de la place', 'l’eau gèle dans du verre', 'le verre éclate, il reste un bloc', 'Elle a pris ses aises. Le verre a démissionné.', ['eau', 'froid', 'verre']),
    R('froid-solide', 'Gelé, donc solide', 'un carton trempé puis gelé', 'il redevient dur', 'Remis en forme par la fraîcheur.', ['froid', 'carton']),
    /* électricité */
    R('courant-marche', 'Le courant réveille les machines', 'du courant dans un appareil', 'il se met en marche', 'Il dormait. Il ne dort plus.', ['electricite', 'metal']),
    R('courant-metal', 'Le métal conduit', 'du métal contre du métal', 'le courant passe de l’un à l’autre', 'Ils se sont passé le mot.', ['electricite', 'metal']),
    R('court-circuit', 'L’eau fait disjoncter', 'de l’eau sur une prise', 'tout ce qui est branché s’arrête', 'Clac. Et dans le noir, quelqu’un rit.', ['eau', 'electricite']),
    R('courant-allume', 'L’étincelle allume', 'du courant sur de la poudre, de l’huile ou du papier sec', 'ça prend feu', 'Une petite étincelle, un grand souvenir.', ['electricite', 'feu']),
    R('courant-bestiole', 'Ça décoiffe', 'une bestiole mouillée sur du courant', 'elle danse', 'Nouvelle coupe. Personne n’ose rien dire.', ['electricite']),
    /* aimant */
    R('aimant-attire', 'L’aimant attire le métal', 'un aimant et du métal', 'ils se retrouvent', 'Un vrai coup de foudre, sans la foudre.', ['aimant', 'metal']),
    /* colle, savon, huile */
    R('colle-fixe', 'La colle attache', 'de la colle entre deux objets', 'ils ne font plus qu’un', 'Désormais, ils partent en vacances ensemble.', ['colle']),
    R('colle-etire', 'La colle s’étire', 'trop de poids au bout de la colle', 'elle file, puis elle lâche', 'Elle tient. Elle tient. Elle ti', ['colle']),
    R('savon-decolle', 'Le savon décolle', 'du savon sur de la colle', 'tout se détache', 'Rupture à l’amiable.', ['savon', 'colle']),
    R('huile-glisse', 'L’huile glisse', 'un objet posé sur de l’huile', 'il part au moindre souffle', 'Il n’a pas marché, il a patiné.', ['huile']),
    R('huile-flotte', 'L’huile flotte sur l’eau', 'de l’huile sur une flaque', 'elle s’étale dessus, et l’eau ne l’éteint pas', 'Toujours au-dessus des autres, celle-là.', ['huile', 'eau']),
    /* mousse, sable */
    R('mousse-amortit', 'La mousse amortit', 'une chute dans la mousse', 'rien ne casse', 'Même pas mal.', ['mousse']),
    R('mousse-etouffe', 'La mousse étouffe le feu', 'de la mousse sur une flamme', 'plus d’air, plus de feu', 'Le feu est mort propre.', ['mousse', 'feu']),
    R('sable-etouffe', 'Le sable étouffe le feu', 'du sable sur une flamme', 'plus d’air, plus de feu', 'Enterré avec les honneurs.', ['sable', 'feu']),
    R('sable-coule', 'Le sable sec coule', 'un tas ou un sac de sable crevé', 'il se vide, et il ne pèse plus rien', 'Il a tout laissé couler.', ['sable']),
    R('sable-boit', 'Le sable boit l’huile', 'du sable sur une flaque', 'elle ne glisse plus', 'Du sable sur le problème.', ['sable', 'huile']),
    /* vent */
    R('vent-pousse', 'Le vent pousse le léger', 'du vent sur du papier, des plumes, un ballon', 'ça s’envole', 'Attention aux perruques.', ['vent']),
    R('metal-chaud', 'Le métal garde le chaud', 'du métal sur une flamme', 'ce qui est posé dessus chauffe', 'Ne pas s’asseoir.', ['feu', 'metal']),
    R('vent-attise', 'Le vent attise un grand feu', 'du vent sur un brasier', 'il grandit et se couche', 'Merci, ça le vexait d’être petit.', ['vent', 'feu']),
    R('vent-bougie', 'Le vent souffle une bougie', 'du vent sur une petite flamme', 'plus de flamme', 'Joyeux anniversaire.', ['vent', 'feu']),
    /* verre et mécanique */
    R('verre-fuit', 'Le verre fêlé fuit', 'un petit choc sur un aquarium', 'une fente, et un jet', 'Ça ira. Ça ira ? Ça n’ira pas.', ['verre', 'eau']),
    R('verre-brise', 'Le verre se brise', 'un vrai choc sur du verre', 'des éclats, et tout ce qu’il contenait', 'Sept ans de malheur, et la serpillière.', ['verre']),
    R('eclat-coupe', 'Les éclats coupent', 'des éclats près d’une corde ou d’un ballon', 'coupée, crevé', 'Tranchant, comme argument.', ['verre', 'corde']),
    R('poids-bascule', 'Le plus lourd gagne', 'un poids d’un côté de la bascule', 'l’autre côté s’envole', 'Archimède applaudit.', ['meca']),
    R('ressort-lance', 'Le ressort renvoie', 'une chute sur un ressort', 'ça repart, plus haut', 'Retour à l’envoyeur.', ['meca']),
    R('chaine', 'Les explosions s’invitent', 'une explosion près d’un baril', 'le baril explose aussi', 'Quand il y en a pour un…', ['poudre'])
  ];
  FC.regle = {}; FC.regles.forEach(function (r) { FC.regle[r.id] = r; });
})();
