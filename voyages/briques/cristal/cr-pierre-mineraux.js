/* Le Cristal · les pierres qu'on peut ouvrir (voir CONTRAT.md). `id` : aussi le nom qu'emploie le rebord (ouvrirSur). */
(function (CR) {
  'use strict';
  CR.pierreMineraux = [
    { id: 'geode', nom: 'Améthyste', phrase: 'Violette aux pointes, blanche près de la roche', mineral: 'quartz', graine: 7, matiere: 'amethyste', texte: 'La couleur est venue à la fin : pâle près de la roche, profonde aux pointes. Un peu de fer et beaucoup de temps.' },
    { id: 'caillou', nom: 'Cristal de roche', phrase: 'Le même quartz, sans rien pour le teinter', mineral: 'quartz', graine: 11, matiere: 'roche', texte: 'Le même quartz, sans rien pour le teinter : limpide aux pointes, laiteux près de la roche.' },
    { id: 'fluorite', nom: 'Fluorite', phrase: 'Des cubes violets, qui luisent en lumière noire', mineral: 'fluorite', graine: 5, matiere: 'fluorite', uv: true, texte: 'Des cubes, rubanés de violet et de vert. Allume la lumière noire : la pierre rend du bleu.' },
    { id: 'octaedre', nom: 'Fluorite verte', phrase: 'La même matière, en octaèdres', mineral: 'octaedre', graine: 9, matiere: 'fluoriteVerte', uv: true, texte: 'La même matière que les cubes violets : seules les faces lentes ont changé, et voilà des octaèdres.' },
    { id: 'pyrite', nom: 'Pyrite', phrase: 'Des cubes d’or qui n’en est pas', mineral: 'pyrite', graine: 4, matiere: 'pyrite', texte: 'Du fer et du soufre. Les stries d’une face sont toujours en travers de celles de la voisine.' },
    { id: 'noire', nom: 'La roche noire', vrai: 'Serpentinite', phrase: 'Presque noire dehors', bloc: 1, graine: 23, matiere: 'serpentine', voisine: 'blanche', texte: 'Une roche, pas un cristal. L’eau a changé ses minéraux en serpentine verte, puis des fissures se sont ouvertes et remplies l’une après l’autre : fibres soyeuses, calcite blanche, magnétite noire.' },
    { id: 'blanche', nom: 'La roche blanche', vrai: 'Quartz massif', phrase: 'Un bloc sans cavité, plein de lumière', bloc: 2, graine: 31, matiere: 'massif', voisine: 'noire', texte: 'Le même quartz que les pointes, sans vide où grandir. Des millions de bulles minuscules le rendent blanc, comme la neige : place la lampe derrière, il s’allume.' }
  ];
  CR.pierreCouleurs = function () {      // teintes ajoutées à la palette du moteur
    const M = CR.quartzRendu.MATIERES;
    M.fluoriteVerte = M.fluoriteVerte || Object.assign({}, M.fluorite, { nom: 'Fluorite verte', sigma: [10, 1.4, 5.4], sigma2: [7, 2.2, 2.6], roche: [0.8, 0, 0.6] });
    M.serpentine = { nom: 'Serpentinite', bloc: 1, sigma: [1, 1, 1], sigma2: [1, 1, 1], teinte: 0, lait: 0, laitC: [0.5, 0.6, 0.5], roche: [0.36, 0, 0.6], rocheT: [0.72, 1.0, 0.84] };
    M.massif = { nom: 'Quartz massif', bloc: 2, sigma: [0, 0, 0], sigma2: [0, 0, 0], teinte: 0, lait: 1, laitC: [0.85, 0.85, 0.85], roche: [1, 0, 0] };
  };
})(window.CR);
