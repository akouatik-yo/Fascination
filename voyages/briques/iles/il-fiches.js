/* Les Îles de la casserole · les fiches : pour chaque monde, ce qui est calculé, ce qui est seulement représenté, et ce qui
   est simplifié. Courtes exprès. */
(function (IL) {
  'use strict';
  const F = {
    ile: ['L’île qui naît',
      'La lave descend le relief comme une pâte épaisse : sa vitesse dépend de la pente et de sa température. Elle refroidit, se fige et devient du sol, que les coulées suivantes contournent. La matière est comptée.',
      'La vapeur, les étincelles, la lueur sous l’eau, le ciel et la mer sont dessinés pour donner à voir.',
      'Le temps est très accéléré (la ligne du haut le dit). La naissance de l’île est résumée.'],
    temps: ['La mer reprend son île',
      'Les éruptions bâtissent, les rivières creusent, la houle recule les falaises, l’île s’enfonce, le corail monte vers la lumière. Le relief à chaque âge vient de ce calcul.',
      'La forêt pousse selon l’altitude et l’âge ; les arbres, les oiseaux, la brume sont des images.',
      'Entre deux âges calculés, le relief est mêlé en douceur.'],
    archipel: ['L’archipel',
      'La source chaude ne bouge pas, la plaque glisse dessus. La lave s’entasse, la plaque plie sous son poids, la pluie et les rivières usent, le corail pousse. Ton trajet est réellement suivi.',
      'Le grain fin du relief, les nuages, l’écume et les filets de lave sont dessinés.',
      'Un volcan actif à la fois ; les îles vieillissent ici bien plus vite que dans la nature. Ce n’est pas un calcul du manteau.'],
    terre: ['La Terre ouverte',
      'La roche du manteau est solide ; elle flue si lentement qu’il faut des millions d’années pour la voir bouger. Ce mouvement est calculé, aux proportions de la Terre.',
      'Le noyau est une image. Les couleurs sont choisies : sombre pour froid, or pour chaud.',
      'Le calcul est à deux dimensions, sans les plaques rigides de la surface.'],
    casserole: ['La casserole',
      'L’eau chauffée par dessous devient plus légère, monte, se refroidit en haut et redescend. Le courant est calculé en trois dimensions ; l’étoile est portée par lui.',
      'Le verre, les reflets, la table et la lumière sont dessinés.',
      'Le bassin mesure 20 cm ; la surface de l’eau reste plate.'],
    orgues: ['Le palais des orgues',
      'Le froid entre dans la coulée par le haut et par le bas ; à chaque front les fissures s’ordonnent peu à peu en polygones, et les colonnes suivent la direction du froid.',
      'La mer, les embruns, l’herbe et le ciel sont dessinés.',
      'La mer casse les colonnes selon une règle choisie, pas selon un calcul de la houle.'],
    benard: ['Les deux plaques',
      'Le même liquide entre une plaque chaude et une plaque froide, chauffé par le bas ou par le haut. Seul le premier se met à tourner.',
      'Les couleurs : bleu plus froid, or plus chaud.',
      'Le calcul est une tranche à deux dimensions, épaissie pour l’œil.']
  };
  IL.fiches = {
    ouvrir(app) {
      const f = F[app.banc()]; if (!f) return;
      const d = IL.noyau.el('div', 'il-fiche');
      d.innerHTML = [['Ce qui est calculé', f[1]], ['Ce qui est représenté', f[2]], ['Ce qui est simplifié', f[3]]].map(([t, x]) => '<h3 class="il-titre">' + t + '</h3><p>' + IL.noyau.esc(x) + '</p>').join('') +
        '<p class="e-note">La casserole, la Terre, l’île et l’archipel sont des calculs séparés. Ils partagent une idée, la chaleur qui monte, pas un même calcul. Plaque et point chaud : J. T. Wilson (1963), W. J. Morgan (1971). Atolls : C. Darwin (1842). Polices : Gelasio et Atkinson Hyperlegible (SIL OFL 1.1) ; le détail est dans LICENCES.txt.</p>';
      app.E.feuille(f[0], d);
    }
  };
})(window.IL);
