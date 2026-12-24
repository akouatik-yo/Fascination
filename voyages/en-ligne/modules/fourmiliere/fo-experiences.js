/* Fourmilière — les expériences (coquille). Chaque expérience est une courte visite guidée en étapes : un titre, un texte, et des gestes
   que la coquille fait à ta place au-dessus de l'API du moteur (outil, pose d'une ressource, vue, caméra, réglage, évènement). Rien n'est
   simulé ici : tout passe par inst.outil, inst.vue, inst.camera, inst.regler, inst.action et inst.monde (contrat de fo-outils.js).
   Les gestes inconnus du moteur sont ignorés sans bruit : une expérience reste lisible même si le moteur n'offre pas tout.

   Vocabulaire des gestes (champ `faire` d'une étape, liste d'objets à une clé) :
     { vue: 'duo' }                      { outil: 'sucre' }                { regler: ['ambiance', 'nuit'] }
     { poser: ['sucre', 220, { traceur: true }] }   pose une ressource à 220 mm du nid (vers le centre du terrain) ; opts.angle en degrés
     { poserEntre: ['proie', 0, 1] }     pose au milieu des nids 0 et 1 ; { poserEcran: ['brindille', .6, .5] } en fractions de l'écran
     { versNid: [zoom, i] }              caméra sur le nid i ; { versMilieu: [zoom] } entre les deux premiers nids
     { declencher: ['averse'] }          évènement du monde ; { boucher: [nid, entree, true] }
     { suivreTraceur: true }             suit la dernière fourmi qui a reçu le sucre marqué
     { effacer: [dx, dy, rayon] }        efface la piste près du premier nid (décalage en mm)
   Mesures (champ `mesure` d'une étape) : 'pont' (jauge deux branches), 'traceur' (bouches traversées), 'population', 'ressources'. */
(function (FOU) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  const EXP = {
    goutte: {
      nom: 'La goutte de sucre', accroche: 'Une goutte marquée, de bouche en bouche : jusqu’où ira-t-elle ?', scenes: ['jardin'],
      etapes: [
        { titre: 'Pose la goutte', texte: 'Ton doigt dépose une goutte de sucre teintée d’un colorant. Le sucre est marqué : on pourra le retrouver, de proche en proche, dans les ventres.', faire: [{ vue: 'duo' }, { outil: 'traceur' }, { poser: ['sucre', 160, { traceur: true }] }] },
        { titre: 'Une éclaireuse la trouve', texte: 'Une éclaireuse a goûté la goutte. Elle remplit son jabot, une poche à l’avant du ventre qui sert de réservoir commun, puis elle rentre au nid en frottant le sol : c’est la piste qui s’allume.', mesure: 'traceur', faire: [{ versNid: [1.6, 0] }] },
        { titre: 'De bouche en bouche', texte: 'Au nid, elle se fait entourer. Elle régurgite une gouttelette dans la bouche de ses sœurs : c’est la trophallaxie. Chacune la partagera à son tour. Regarde le compteur monter : le sucre marqué passe de ventre en ventre.', mesure: 'traceur', faire: [{ suivreTraceur: true }] },
        { titre: 'Jusqu’au fond du nid', texte: 'Au bout de quelques minutes, le sucre atteint les nourrices, les larves et la reine, loin de la goutte. Personne n’a donné d’ordre : chaque échange ressemble au précédent, et le sucre se répand comme une rumeur.', mesure: 'traceur', faire: [{ vue: 'duo' }] },
      ],
    },
    entree: {
      nom: 'Et si on bouche l’entrée ?', accroche: 'Un caillou sur la porte, et le réseau cherche un détour.', scenes: ['jardin'],
      etapes: [
        { titre: 'Bouche l’entrée', texte: 'Un caillou ferme l’entrée la plus utilisée. Les fourmis dehors ne rentrent plus, celles dedans ne sortent plus. Observe l’agitation autour du bouchon.', faire: [{ vue: 'duo' }, { versNid: [2.4, 0] }, { boucher: [0, 0, true] }] },
        { titre: 'Un autre chemin', texte: 'Les creuseuses ont repéré l’obstacle. Elles dégagent un nouveau passage ou utilisent une autre entrée, et la piste se reforme par là. Le réseau de galeries n’est pas figé : il se recalcule.', mesure: 'population', faire: [] },
        { titre: 'Rouvre', texte: 'Retire le bouchon. L’ancienne piste, encore parfumée, reprend peu à peu vie : l’odeur ne s’efface en quelques minutes que si plus personne ne la renforce.', faire: [{ boucher: [0, 0, false] }] },
      ],
    },
    brindille: {
      nom: 'La brindille en travers', accroche: 'Un obstacle sur la piste : on le franchit, on le contourne, ou on le pousse ?', scenes: ['jardin'],
      etapes: [
        { titre: 'Pose la brindille', texte: 'Une brindille tombe en travers de la piste. Pour une fourmi de 4 mm, c’est un tronc. Les premières hésitent, tâtent avec les antennes, puis grimpent.', faire: [{ vue: 'dessus' }, { outil: 'sucre' }, { poser: ['sucre', 200] }, { poser: ['brindille', 90, { angle: 70 }] }, { versNid: [2.2, 0] }] },
        { titre: 'La piste s’adapte', texte: 'Là où beaucoup passent, l’odeur est forte ; une piste coupée se réajuste à mesure que les fourmis prennent le détour le plus commode. Une brindille déplacée avec ton doigt relance tout.', faire: [] },
      ],
    },
    proie: {
      nom: 'Une proie trop lourde', accroche: 'Un insecte mort, vingt fois plus lourd qu’une fourmi.', scenes: ['jardin'],
      etapes: [
        { titre: 'Offre une proie', texte: 'Un petit insecte mort, posé loin du nid. Une éclaireuse le tire, n’y arrive pas, et rentre chercher des renforts en laissant une piste.', faire: [{ vue: 'dessus' }, { outil: 'proie' }, { poser: ['proie', 240] }] },
        { titre: 'À plusieurs', texte: 'Plusieurs fourmis se mettent à tirer ensemble. Elles ne se parlent pas : l’une tire un peu trop à gauche, l’autre corrige, et la proie avance. C’est du transport collectif, sans chef de chantier.', faire: [] },
        { titre: 'Un repas pour le nid', texte: 'Au nid, la proie est découpée. Les larves, qui digèrent les protéines, la reçoivent en premier, puis elles nourrissent les adultes avec leurs propres sécrétions.', faire: [{ versNid: [1.8, 0] }] },
      ],
    },
    averse: {
      nom: 'L’averse', accroche: 'Une pluie d’été sur le terrain : l’odeur est lavée, les galeries goutte à goutte.', scenes: ['jardin', 'prairie', 'europe'],
      etapes: [
        { titre: 'Le ciel se couvre', texte: 'Les fourmis sentent l’humidité monter. Celles qui sont dehors rentrent. Bientôt les premières gouttes tombent, grosses comme des ballons pour une fourmi.', faire: [{ vue: 'duo' }, { declencher: ['averse'] }] },
        { titre: 'La piste lavée', texte: 'L’eau ruisselle, emporte une partie des odeurs et forme des flaques que les fourmis évitent ou traversent. Quand la pluie s’arrête, tout est à refaire : les éclaireuses ressortent les premières.', faire: [] },
        { titre: 'Après l’averse', texte: 'Le sol brille, le monde sent le dehors. Les pistes se remettent en place en quelques minutes.', faire: [{ declencher: ['fin-averse'] }] },
      ],
    },
    'ma-fourmi': {
      nom: 'Ma fourmi', accroche: 'Choisis une ouvrière et suis-la : de la surface au nid, jusqu’à la fin de sa tâche.', scenes: ['*'],
      etapes: [
        { titre: 'Choisis-en une', texte: 'Un anneau se pose sur une fourmi au hasard. Sa vie est une suite de petites décisions : suivre une odeur, tourner, donner, creuser. La caméra l’accompagne, jusque sous terre.', faire: [{ outil: 'regarder' }, { choisirFourmi: true }] },
        { titre: 'Que fait-elle ?', texte: 'Touche une autre fourmi pour en changer. Dans le duo, la même fourmi passe du dessus à la coupe sans que tu la perdes de vue.', faire: [] },
      ],
    },
    motte: {
      nom: 'Le sauvetage de la motte', accroche: 'On soulève la motte : les fourmis sauvent ce qu’elles ont de plus cher.', scenes: ['prairie'],
      etapes: [
        { titre: 'Soulève la motte', texte: 'Une pelle soulève le dôme : le couvain et les pucerons sont à l’air. Pour les fourmis jaunes, qui vivent dans le noir, la lumière est une alerte.', faire: [{ vue: 'duo' }, { declencher: ['sauvetage'] }] },
        { titre: 'Tout le monde à l’abri', texte: 'Elles saisissent chaque larve, chaque cocon, chaque puceron, et les emportent sous terre. Le plus précieux d’abord : le couvain. Les pucerons, qui nourrissent la colonie, suivent juste après.', faire: [] },
      ],
    },
    feuille: {
      nom: 'Une feuille pour les coupeuses', accroche: 'Une feuille posée sur le chemin, découpée en voiles.', scenes: ['canopee', 'tropiques'],
      etapes: [
        { titre: 'Pose une feuille', texte: 'Une feuille fraîche à quelques mètres du nid. Les éclaireuses la goûtent, choisissent un bord et commencent à couper : une mandibule fixe le point d’appui, l’autre tranche, et le corps vibre pour aider la lame.', faire: [{ vue: 'dessus' }, { outil: 'feuille' }, { poser: ['feuille', 220] }] },
        { titre: 'Une voile sur le dos', texte: 'Chaque porteuse emporte un fragment bien plus grand qu’elle. Regarde les plus petites ouvrières, les minimes : parfois l’une est perchée sur la feuille. Elle guette les mouches parasites qui pondraient sur la porteuse.', faire: [] },
      ],
    },
    embouteillage: {
      nom: 'L’embouteillage de brindille', accroche: 'Un obstacle sur une route à sens unique : et si on s’arrêtait ?', scenes: ['canopee'],
      etapes: [
        { titre: 'Barre la route', texte: 'Une brindille en travers d’une route très fréquentée. Les porteuses, chargées de leurs feuilles, ralentissent derrière.', faire: [{ vue: 'dessus' }, { outil: 'brindille' }, { poser: ['brindille', 130, { angle: 80 }] }] },
        { titre: 'La route se reforme', texte: 'Quelques fourmis dégagent un passage, d’autres montent par-dessus. Un bouchon qui se forme est vite résorbé : les fourmis ne se heurtent presque jamais, elles se contournent.', faire: [] },
      ],
    },
    'jardin-fongique': {
      nom: 'Le jardin de champignons', accroche: 'Sous la terre, les feuilles deviennent un champignon.', scenes: ['canopee'],
      etapes: [
        { titre: 'Descends au jardin', texte: 'Dans la chambre, les feuilles sont mâchées en pulpe et déposées sur une éponge grise : le jardin. Un champignon y pousse, que les fourmis cultivent comme un maraîcher.', faire: [{ vue: 'coupe' }, { versNid: [1.2, 0] }] },
        { titre: 'Soigner et récolter', texte: 'Elles retirent les moisissures étrangères, apportent la pulpe, et récoltent de petits renflements riches en sucres et en protéines : les gongylidies. C’est la nourriture de toute la colonie, larves comprises.', faire: [] },
      ],
    },
    raid: {
      nom: 'Le raid', accroche: 'Un front de chasse en éventail qui avance de plusieurs mètres par heure.', scenes: ['bivouac', 'tropiques', 'rencontres'],
      etapes: [
        { titre: 'Le front s’ouvre', texte: 'Des dizaines de milliers de fourmis déboulent du bivouac. À l’avant, un front large de plusieurs mètres balaie le sol : tout ce qui bouge est une proie, tout ce qui peut fuir fuit.', faire: [{ vue: 'terrain' }, { declencher: ['raid'] }] },
        { titre: 'Trois voies', texte: 'Derrière le front, la colonne se divise en trois couloirs : au milieu, ceux qui rentrent avec des proies, de chaque côté ceux qui sortent. Personne ne règle la circulation, et pourtant on ne se bouscule presque pas.', faire: [] },
        { titre: 'Et les autres ?', texte: 'Autour, des fourmis d’autres colonies s’enfuient, emportent leur couvain ou se barricadent. Rien à faire contre une armée : mieux vaut disparaître.', faire: [] },
      ],
    },
    migration: {
      nom: 'La migration', accroche: 'Le bivouac plie bagage : toute une colonie déménage, la nuit.', scenes: ['bivouac'],
      etapes: [
        { titre: 'Le nid fait de corps', texte: 'Le bivouac n’a ni murs ni toit : il est fait des fourmis elles-mêmes, accrochées les unes aux autres par les pattes. À l’intérieur, la reine et le couvain, à l’abri.', faire: [{ vue: 'dessus' }, { versNid: [1.4, 0] }] },
        { titre: 'On déménage', texte: 'Quand les proies se font rares autour, la colonie part : en file, la reine au milieu, les ouvrières portant les larves. Elle recommence le lendemain jusqu’à un nouveau site, puis s’arrête quelques semaines pour pondre.', faire: [{ declencher: ['migration'] }] },
      ],
    },
    'pont-1989': {
      nom: 'Le double pont (1989)', accroche: 'Deux branches, une courte et une longue. Où passe la colonie ?', scenes: ['pont'],
      etapes: [
        { titre: 'Deux chemins vers le sucre', texte: 'Un pont à deux branches relie le nid et le sucre : l’une deux fois plus longue que l’autre. Au début, les fourmis partent au hasard, à peu près moitié-moitié.', mesure: 'pont', faire: [{ regler: ['branches', 'inegal'] }, { regler: ['retard', false] }, { declencher: ['pont-reinitialiser'] }] },
        { titre: 'Une piste plus forte', texte: 'Sur la branche courte, les allers-retours sont plus rapides : l’odeur y est renforcée plus souvent. Plus il y a d’odeur, plus on la suit, et plus on la renforce. La jauge penche, sans que personne ait mesuré quoi que ce soit.', mesure: 'pont', faire: [] },
        { titre: 'Un choix collectif', texte: 'En quelques minutes, la grande majorité passe par la branche courte. En 1989, des chercheurs de Bruxelles l’ont observé avec des fourmis d’Argentine ; la méthode a ensuite inspiré des programmes qui cherchent des itinéraires.', mesure: 'pont', faire: [] },
      ],
    },
    'pont-egal': {
      nom: 'Deux chemins égaux', accroche: 'Sans raison de choisir, la colonie choisit quand même.', scenes: ['pont'],
      etapes: [
        { titre: 'Deux branches identiques', texte: 'Les deux branches mesurent exactement la même longueur. Rien ne désigne la meilleure : si la colonie a une préférence, elle ne peut venir que d’elle-même.', mesure: 'pont', faire: [{ regler: ['branches', 'egal'] }, { regler: ['retard', false] }, { declencher: ['pont-reinitialiser'] }] },
        { titre: 'Le hasard s’amplifie', texte: 'Quelques fourmis de plus d’un côté par chance, un peu plus d’odeur, et la différence grossit. Presque toujours, la colonie finit par en préférer une, au hasard. Refais l’expérience : ce ne sera pas la même.', mesure: 'pont', faire: [] },
      ],
    },
    'pont-retard': {
      nom: 'Le chemin court arrive en retard', accroche: 'La colonie s’est décidée, et le raccourci apparaît trop tard.', scenes: ['pont'],
      etapes: [
        { titre: 'Seule la branche longue existe', texte: 'La branche courte n’est pas encore posée. Les fourmis empruntent la longue et la parfument : la piste devient solide.', mesure: 'pont', faire: [{ regler: ['branches', 'inegal'] }, { regler: ['retard', true] }, { declencher: ['pont-reinitialiser'] }] },
        { titre: 'Le raccourci arrive', texte: 'On ajoute la branche courte. Une éclaireuse la prendra peut-être, mais l’odeur de l’ancienne piste est si forte que la plupart l’ignorent. La colonie reste souvent coincée dans son premier choix : l’habitude n’est pas toujours la meilleure solution.', mesure: 'pont', faire: [{ declencher: ['pont-raccourci'] }] },
      ],
    },
    frontiere: {
      nom: 'Où finit mon territoire', accroche: 'Deux nids voisins, une frontière qu’on ne voit pas.', scenes: ['frontiere'],
      etapes: [
        { titre: 'La ligne de rencontre', texte: 'Les deux colonies se ressemblent, mais pas leur odeur : chaque nid a la sienne, collée sur la cuticule. Aux endroits où les pistes se croisent, les fourmis s’examinent du bout des antennes.', faire: [{ vue: 'terrain' }, { versMilieu: [1.2] }] },
        { titre: 'On se tolère, on se bat', texte: 'Une étrangère est vite repérée. Quelques-unes s’agrippent, d’autres vont chercher du renfort : la zone se tend. Quand elles trouvent de la nourriture au même endroit, le conflit éclate. Les cadavres marquent ensuite la frontière.', faire: [{ outil: 'sucre' }, { poserEntre: ['sucre', 0, 1] }] },
      ],
    },
    'sucre-loin': {
      nom: 'Du sucre, loin du nid', accroche: 'Des éclaireuses au hasard, une piste, et bientôt une route.', scenes: ['europe', 'tropiques', 'rencontres'],
      etapes: [
        { titre: 'Pose du sucre', texte: 'Un morceau de sucre, loin des nids. Aucune fourmi ne sait qu’il existe. Les éclaireuses errent au hasard, en zigzaguant, et reviennent presque toujours bredouilles.', faire: [{ vue: 'terrain' }, { outil: 'sucre' }, { poser: ['sucre', 260] }] },
        { titre: 'Une trouve', texte: 'L’une d’elles tombe dessus. Elle rentre en déposant une trace odorante, la phéromone. Chaque fourmi qui la suit la renforce en rentrant à son tour : la piste se creuse.', mesure: 'ressources', faire: [{ regler: ['chimie', true] }] },
        { titre: 'Efface un bout', texte: 'Passe le doigt en travers de la piste pour la couper (outil gomme). La colonie s’éparpille un moment, puis retrouve un chemin, souvent très proche de l’ancien.', faire: [{ outil: 'gomme' }, { regler: ['chimie', true] }] },
      ],
    },
    odeur: {
      nom: 'L’odeur qui s’envole', accroche: 'Une piste qui s’évapore vite, ou qui tient.', scenes: ['europe'],
      etapes: [
        { titre: 'Une odeur tenace', texte: 'Les pistes s’effacent lentement : quelques égarements suffisent à les entretenir, la colonie reste attachée à ses habitudes.', faire: [{ regler: ['odeur', 0.35] }, { regler: ['chimie', true] }] },
        { titre: 'Une odeur qui s’envole', texte: 'Cette fois la piste disparaît vite. Il faut beaucoup de passages pour la tenir ; la colonie s’adapte vite, mais peine à garder un chemin stable.', faire: [{ regler: ['odeur', 2.8] }] },
        { titre: 'Retour à la normale', texte: 'Entre les deux, il y a un réglage où la colonie à la fois suit et s’adapte. C’est celui qu’a trouvé l’évolution.', faire: [{ regler: ['odeur', 1] }, { regler: ['chimie', false] }] },
      ],
    },
    rencontre: {
      nom: 'Quand deux espèces se croisent', accroche: 'Fuir, alarmer, chasser, ignorer : la table des rencontres.', scenes: ['europe', 'rencontres'],
      etapes: [
        { titre: 'Un croisement', texte: 'Deux fourmis d’espèces différentes se croisent sur une miette. Selon qui elles sont : on s’ignore, on s’évite, on s’enfuit, on donne l’alarme, on se bat ou on chasse. Ici, rien n’est scénarisé : chaque rencontre se décide à la volée.', faire: [{ vue: 'terrain' }, { outil: 'graines' }, { poserEntre: ['graines', 0, 1] }] },
        { titre: 'Pose ton doigt', texte: 'Avec l’outil « doigt », fais peur à une fourmi : elle libère une substance d’alarme que ses voisines sentent. L’alarme se propage en vague sur quelques centimètres.', faire: [{ outil: 'doigt' }] },
      ],
    },
  };

  // ───── interprète des gestes ─────
  const essayer = (f) => { try { return f(); } catch (e) { return undefined; } };
  const nids = (inst) => { try { return (inst.monde && inst.monde.nids) || []; } catch (e) { return []; } };
  const centre = (inst) => { const m = inst.monde || {}; return { x: (m.l || 900) / 2, y: (m.h || 640) / 2 }; };
  function pointLoin(inst, d, angleDeg) {
    const n = nids(inst)[0] || centre(inst), c = centre(inst);
    let dx = c.x - n.x, dy = c.y - n.y; const L = Math.hypot(dx, dy);
    if (L < 40) { dx = 1; dy = 0.4; const q = Math.hypot(dx, dy); dx /= q; dy /= q; } else { dx /= L; dy /= L; }
    if (angleDeg) { const a = angleDeg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a); const ex = dx * ca - dy * sa; dy = dx * sa + dy * ca; dx = ex; }
    const l = (inst.monde && inst.monde.l) || 900, h = (inst.monde && inst.monde.h) || 640;
    return { x: clamp(n.x + dx * d, 40, l - 40), y: clamp(n.y + dy * d, 40, h - 40) };
  }

  function faire(inst, g, rappel) {
    if (!inst || !g) return;
    const k = Object.keys(g)[0], v = g[k];
    switch (k) {
      case 'vue': essayer(() => inst.vue(v)); break;
      case 'outil': essayer(() => { inst.outil(v); if (rappel && rappel.outil) rappel.outil(v); }); break;
      case 'regler': essayer(() => inst.regler(v[0], v[1])); break;
      case 'declencher': essayer(() => inst.monde.declencher(v[0], v[1])); break;
      case 'boucher': essayer(() => inst.monde.boucher(v[0], v[1], v[2])); break;
      case 'poser': { const p = pointLoin(inst, v[1], (v[2] && v[2].angle) || 0); essayer(() => inst.monde.poser(v[0], p.x, p.y, v[2] || {})); break; }
      case 'poserEntre': { const N = nids(inst), a = N[v[1]] || centre(inst), b = N[v[2]] || centre(inst); essayer(() => inst.monde.poser(v[0], (a.x + b.x) / 2, (a.y + b.y) / 2, {})); break; }
      case 'poserEcran': { const r = essayer(() => inst.ecranVersMonde(v[1] * innerWidth, v[2] * innerHeight)); if (r && r.vue === 'dessus') essayer(() => inst.monde.poser(v[0], r.x, r.y, {})); break; }
      case 'versNid': { const n = nids(inst)[v[1] || 0]; if (n) essayer(() => inst.camera.aller(n.x, n.y, v[0], 2.2)); break; }
      case 'versMilieu': { const N = nids(inst), a = N[0], b = N[1]; if (a && b) essayer(() => inst.camera.aller((a.x + b.x) / 2, (a.y + b.y) / 2, v[0], 2.2)); break; }
      case 'effacer': { const n = nids(inst)[0]; if (n) essayer(() => inst.monde.effacer(n.x + v[0], n.y + v[1], v[2])); break; }
      case 'suivreTraceur': { const t = essayer(() => inst.monde.traceur()); const r = t && t.recit && t.recit[t.recit.length - 1]; if (r) essayer(() => inst.camera.suivre(r.a)); break; }
      case 'choisirFourmi': if (rappel && rappel.choisirFourmi) rappel.choisirFourmi(); break;
      default: break;
    }
  }

  // Mesures : de petits modèles que l'interface dessine (jauge ou ligne de texte).
  function mesure(nom, inst) {
    const e = essayer(() => inst.etat()) || {}, m = inst.monde || {};
    if (nom === 'pont') {
      const p = essayer(() => m.pont) || e.pont; if (!p) return { type: 'texte', texte: 'Le pont se prépare…' };
      const t = Math.max(1, (p.a || 0) + (p.b || 0)), pa = (p.a || 0) / t;
      return { type: 'jauge', a: { nom: p.court === 'a' ? 'branche courte' : 'branche A', v: pa }, b: { nom: p.court === 'b' ? 'branche courte' : 'branche B', v: 1 - pa }, texte: p.choix ? 'La colonie a choisi : branche ' + p.choix.toUpperCase() + (p.court === p.choix ? ' (la courte)' : ' (la longue)') + '.' : (p.total || t) + ' passages comptés.' };
    }
    if (nom === 'traceur') {
      const t = essayer(() => m.traceur()) || e.traceur; if (!t) return { type: 'texte', texte: 'En attente de la goutte…' };
      const a = t.marquees || 0, b = t.partages || 0, c = t.generations || 0;
      return { type: 'texte', texte: a + ' fourmi' + (a > 1 ? 's ont' : ' a') + ' reçu du sucre marqué, ' + b + ' échange' + (b > 1 ? 's' : '') + ' de bouche en bouche, ' + c + ' génération' + (c > 1 ? 's' : '') + ' de partage.' };
    }
    if (nom === 'population') {
      const esp = e.especes || {}, id = Object.keys(esp)[0]; if (!id) return null; const x = esp[id], c = x.couvain || {};
      return { type: 'texte', texte: x.ouvrieres + ' ouvrières (' + x.dehors + ' dehors), ' + (c.oeufs || 0) + ' œufs, ' + (c.larves || 0) + ' larves, ' + (c.nymphes || 0) + ' nymphes.' };
    }
    if (nom === 'ressources') {
      const r = e.ressources; if (!r) return null; return { type: 'texte', texte: 'Sucre restant : ' + Math.round((r.sucre || 0) * 100) / 100 + ' · graines : ' + Math.round((r.graines || 0) * 100) / 100 + ' · pistes actives : ' + (e.pistes || 0) };
    }
    return null;
  }

  FOU.experiences = {
    defs: EXP,
    pourScene(id) { return Object.keys(EXP).filter((k) => EXP[k].scenes.includes(id) || EXP[k].scenes.includes('*')); },
    get(id) { return EXP[id] || null; },
    faire, mesure,
    executerEtape(inst, exp, i, rappel) { const e = EXP[exp] && EXP[exp].etapes[i]; if (!e) return null; for (const g of e.faire || []) faire(inst, g, rappel); return e; },
  };
})(window.FOU = window.FOU || {});
