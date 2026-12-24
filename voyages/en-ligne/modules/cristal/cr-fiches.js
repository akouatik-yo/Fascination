/* Le Cristal · atlas court : quelques fiches, une idée chacune. */
(function (CR) {
  'use strict';
  const N = CR.noyau, el = N.el, esc = N.esc;
  const FICHES = [
    { banc: 'flocon', titre: 'Six branches', texte: 'Dans la glace ordinaire, les molécules d’eau s’accrochent en hexagones. Le flocon grandit donc par six côtés à la fois. Les six branches traversent le même air au même moment : voilà pourquoi elles se ressemblent, sans être des copies.' },
    { banc: 'flocon', titre: 'Une lettre venue du ciel', texte: 'La forme dépend de la température et de l’humidité rencontrées en chemin. Vers −2 °C et −15 °C naissent des plaques et des étoiles, vers −5 °C des aiguilles. Le physicien Ukichirō Nakaya, qui a dressé cette carte dans les années 1930, appelait les cristaux de neige des lettres envoyées du ciel.' },
    { banc: 'vitre', titre: 'Le givre sur la vitre', texte: 'La vapeur de la pièce se dépose sur le verre glacé et passe directement à la glace. Une rayure, une poussière, un bord donnent le départ. Les fougères suivent ces accidents et se gênent entre elles.' },
    { banc: 'cuve', titre: 'Plus froid que la glace, et liquide', texte: 'Une eau très propre et immobile peut rester liquide sous 0 °C : il lui manque un premier germe. Dès qu’on lui en donne un, elle gèle d’un coup et dégage de la chaleur.' },
    { banc: 'cuve', titre: 'La chaufferette', texte: 'La poche contient de l’acétate de sodium dissous bien au-delà de ce que le liquide peut garder au froid. Le clic de la pastille déclenche la cristallisation, qui rend la chaleur mise en réserve. Un bain d’eau chaude la recharge.' },
    { banc: 'pierre', titre: 'La géode', texte: 'Une cavité dans la roche, traversée pendant très longtemps par de l’eau chargée de silice. Les cristaux partent des parois vers le vide : ceux qui poussent de travers sont vite arrêtés par leurs voisins.' },
    { banc: 'pierre', titre: 'Améthyste, fumé, citrine', texte: 'Tous sont du quartz. Des traces de fer et un rayonnement naturel donnent le violet ; un rayonnement et un peu d’aluminium, le brun fumé ; chauffée par la nature ou au four, l’améthyste peut virer au jaune.' },
    { banc: 'jardin', titre: 'Les escaliers du bismuth', texte: 'Les arêtes du cristal avancent plus vite que le milieu des faces : il se creuse en marches. Les couleurs ne viennent d’aucun pigment, mais d’une peau d’oxyde très mince dont l’épaisseur trie les couleurs de la lumière.' },
    { banc: 'jardin', titre: 'Cristaux dans un verre', texte: 'Quand l’eau s’évapore, ce qu’elle portait n’a plus la place d’y rester. Le sel forme des cubes, l’alun des octaèdres, le sulfate de cuivre des prismes penchés d’un bleu profond.' },
    { banc: 'lanterne', titre: 'La lanterne magique', texte: 'Une flamme, un miroir, une plaque de verre et une lentille : bien avant le cinéma, on projetait ainsi des images sur un mur.' }
  ];
  CR.fiches = {
    liste: FICHES,
    ouvrir(ctx, banc) {
      const boite = el('div', 'cr-atlas');
      let vise = null;
      FICHES.forEach((f) => {
        const a = el('article', '', '<h3>' + esc(f.titre) + '</h3><p>' + esc(f.texte) + '</p>');
        if (f.banc === banc && !vise) vise = a;
        boite.appendChild(a);
      });
      ctx.feuille('Petit atlas', boite);
      if (vise) requestAnimationFrame(() => vise.scrollIntoView({ block: 'start' }));
    }
  };
})(window.CR);
