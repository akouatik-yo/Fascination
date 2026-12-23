/* Les maladroits — ml-matieres.js : ML.matieres (densité, frottement, rebond) et ML.objets (catalogue des objets trouvés).
 *  matiere : { nom, densite (g/cm³ apparente), frottement, rebond, souple 0..1 (pour l'image et le son), son }
 *  objet   : { id, nom, matiere, l, h, prof (cm, dimensions habituelles), corps, patte, pied (bon pour…), plein (part de matière dans le volume), contour:[[x,y]…] dans [-0,5 ; 0,5]² }
 *  Repère d'une pièce : x le long de la longueur `l`, y selon la hauteur `h`. Une patte pend de x=-l/2 (hanche) à x=+l/2 (bout). */
ML.brique('matieres', function (ML) {
  'use strict';
  ML.matieres = {
    pierre: { nom: 'pierre', densite: 2.5, frottement: 0.62, rebond: 0.06, souple: 0, son: 'pierre' },
    bois: { nom: 'bois', densite: 0.62, frottement: 0.55, rebond: 0.12, souple: 0, son: 'bois' },
    laine: { nom: 'laine', densite: 0.28, frottement: 0.95, rebond: 0, souple: 1, son: 'tissu' },
    feutre: { nom: 'feutre', densite: 0.3, frottement: 0.9, rebond: 0, souple: 0.9, son: 'tissu' },
    metal: { nom: 'métal', densite: 5.2, frottement: 0.38, rebond: 0.16, souple: 0, son: 'metal' },
    nacre: { nom: 'nacre', densite: 2.6, frottement: 0.45, rebond: 0.14, souple: 0, son: 'nacre' },
    poil: { nom: 'poils', densite: 0.35, frottement: 1.05, rebond: 0, souple: 0.7, son: 'brosse' },
    ecaille: { nom: 'écailles', densite: 0.42, frottement: 0.72, rebond: 0.05, souple: 0.15, son: 'pomme-de-pin' },
    carton: { nom: 'carton', densite: 0.5, frottement: 0.6, rebond: 0.02, souple: 0.5, son: 'papier' },
    liege: { nom: 'liège', densite: 0.24, frottement: 0.8, rebond: 0.12, souple: 0.3, son: 'liege' },
    gomme: { nom: 'gomme', densite: 1.2, frottement: 1.15, rebond: 0.18, souple: 0.5, son: 'gomme' },
    tapis: { nom: 'tapis', densite: 0.3, frottement: 1.2, rebond: 0, souple: 1, son: 'tissu' },
  };
  const cos = ML.m.cos, sin = ML.m.sin, R = (x) => Math.round(x * 1e4) / 1e4;
  // superellipse légèrement irrégulière : e=1 ellipse, plus petit = plus carré ; `bosse(t)` module le rayon
  const rond = (n, e, bosse) => {
    const p = [];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n * 2 * Math.PI, c = cos(t), s = sin(t), k = bosse ? bosse(t) : 1;
      const f = (v) => (v < 0 ? -1 : 1) * (e === 1 ? Math.abs(v) : Math.sqrt(Math.abs(v)) * (1 - e) + Math.abs(v) * e);
      p.push([R(0.5 * f(c) * k), R(0.5 * f(s) * k)]);
    }
    return p;
  };
  const gelule = (k) => [[-0.5, 0.22], [-0.5, -0.22], [-0.5 + k, -0.5], [0.5 - k, -0.5], [0.5, -0.22], [0.5, 0.22], [0.5 - k, 0.5], [-0.5 + k, 0.5]];
  const cadre = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const O = (id, nom, matiere, l, h, prof, plein, usage, contour) => ({ id, nom, matiere, l, h, prof, plein, corps: usage.includes('c'), patte: usage.includes('p'), pied: usage.includes('t'), contour });
  const liste = [
    // des corps
    O('galet', 'le galet', 'pierre', 7.4, 4.3, 4.6, 0.66, 'c', [[0.5, -0.04], [0.44, 0.19], [0.25, 0.38], [0.02, 0.5], [-0.22, 0.42], [-0.42, 0.24], [-0.5, 0.02], [-0.45, -0.25], [-0.3, -0.45], [-0.1, -0.5], [0.2, -0.49], [0.41, -0.32]]),
    O('pomme-de-pin', 'la pomme de pin', 'ecaille', 6.4, 4.8, 4.8, 0.6, 'c', [[0.5, 0], [0.36, 0.25], [0.12, 0.43], [-0.22, 0.5], [-0.42, 0.36], [-0.5, 0.13], [-0.5, -0.13], [-0.42, -0.36], [-0.22, -0.5], [0.12, -0.43], [0.36, -0.25]]),
    O('brosse', 'la vieille brosse', 'bois', 7.4, 2.2, 3.4, 0.9, 'c', [[0.5, 0.05], [0.44, 0.42], [0.2, 0.5], [-0.2, 0.5], [-0.44, 0.42], [-0.5, 0.05], [-0.46, -0.5], [0.46, -0.5]]),
    O('bobine', 'la bobine', 'bois', 3.4, 4, 3.4, 0.6, 'c', [[-0.5, -0.5], [0.5, -0.5], [0.5, -0.36], [0.34, -0.26], [0.34, 0.26], [0.5, 0.36], [0.5, 0.5], [-0.5, 0.5], [-0.5, 0.36], [-0.34, 0.26], [-0.34, -0.26], [-0.5, -0.36]]),
    O('de-a-coudre', 'le dé à coudre', 'metal', 2.6, 2.8, 2.6, 0.22, 'ct', [[-0.5, -0.5], [0.5, -0.5], [0.42, 0.3], [0.26, 0.5], [-0.26, 0.5], [-0.42, 0.3]]),
    O('bouchon', 'le bouchon', 'liege', 3.4, 2.4, 2.4, 0.78, 'ct', [[-0.5, -0.42], [-0.44, -0.5], [0.44, -0.44], [0.5, -0.36], [0.5, 0.36], [0.44, 0.44], [-0.44, 0.5], [-0.5, 0.42]]),
    O('accordeon', 'le soufflet', 'carton', 3.6, 4.6, 4.2, 0.3, 'c', [[-0.5, -0.46], [-0.4, -0.5], [0.4, -0.5], [0.5, -0.46], [0.5, 0.46], [0.4, 0.5], [-0.4, 0.5], [-0.5, 0.46]]),
    O('chaussette', 'la chaussette', 'laine', 3.4, 2.8, 2.6, 0.7, 'c', gelule(0.24)),
    O('talon', 'le talon', 'laine', 3.4, 3.2, 2.8, 0.7, 'c', rond(12, 0.8)),
    O('bouton', 'le bouton', 'nacre', 2.6, 2.6, 0.5, 0.8, 'ct', rond(12, 1)),
    O('perle', 'la perle', 'bois', 1.8, 1.8, 1.8, 0.62, 'ct', rond(12, 1)),
    O('noix', 'la coquille de noix', 'bois', 4, 2.6, 3.4, 0.4, 'c', [[0.5, 0.3], [0.42, 0.5], [-0.42, 0.5], [-0.5, 0.3], [-0.46, -0.05], [-0.32, -0.34], [-0.1, -0.5], [0.1, -0.5], [0.32, -0.34], [0.46, -0.05]]),
    O('feutrine', 'la forme de feutre', 'feutre', 5, 4, 3, 0.7, 'c', rond(12, 0.9)),
    O('buste', 'le buste du mannequin', 'bois', 3.6, 2.5, 2.2, 0.8, 'c', [[-0.5, -0.36], [-0.38, -0.5], [-0.05, -0.36], [0.36, -0.5], [0.5, -0.3], [0.5, 0.3], [0.36, 0.5], [-0.05, 0.36], [-0.38, 0.5], [-0.5, 0.36]]),
    O('boule', 'la boule de bois', 'bois', 2.6, 2.3, 2.3, 0.62, 'c', rond(12, 1)),
    // des pattes
    O('membre', 'le membre de mannequin', 'bois', 2.4, 0.85, 0.85, 0.8, 'p', [[-0.5, -0.24], [-0.42, -0.5], [-0.2, -0.46], [0.42, -0.3], [0.5, -0.12], [0.5, 0.12], [0.42, 0.3], [-0.2, 0.46], [-0.42, 0.5], [-0.5, 0.24]]),
    O('cuillere', 'la cuillère en bois', 'bois', 7, 1.7, 1.2, 0.6, 'cp', [[-0.5, -0.13], [0.12, -0.16], [0.24, -0.42], [0.36, -0.5], [0.47, -0.3], [0.5, 0], [0.47, 0.3], [0.36, 0.5], [0.24, 0.42], [0.12, 0.16], [-0.5, 0.13]]),
    O('allumette', 'l’allumette', 'bois', 4, 0.42, 0.42, 1, 'p', cadre),
    O('ressort', 'le ressort', 'metal', 2.4, 0.8, 0.8, 0.13, 'p', gelule(0.1)),
    O('fil-de-fer', 'le fil de fer', 'metal', 3, 0.36, 0.36, 0.7, 'p', gelule(0.05)),
    O('patte-feutre', 'la patte de feutre', 'feutre', 2.4, 1, 1, 0.85, 'p', gelule(0.16)),
    O('pince', 'la pince à linge', 'bois', 5, 1, 0.9, 0.7, 'cp', [[-0.5, -0.3], [0.4, -0.5], [0.5, -0.25], [0.5, 0.25], [0.4, 0.5], [-0.5, 0.3]]),
    O('tortillon', 'la boucle de tire-bouchon', 'metal', 2.3, 1.3, 1.3, 0.13, 'cp', gelule(0.2)),
    // des pieds
    O('gomme', 'le bout de gomme', 'gomme', 1.9, 0.8, 1.3, 0.95, 't', [[-0.5, -0.36], [-0.44, -0.5], [0.44, -0.5], [0.5, -0.36], [0.46, 0.4], [0.38, 0.5], [-0.38, 0.5], [-0.46, 0.4]]),
    O('petit-bouton', 'le petit bouton', 'nacre', 2, 0.6, 1.9, 0.6, 't', gelule(0.12)),
    O('chausson', 'le chausson de feutre', 'feutre', 2.4, 1, 1.4, 0.85, 't', [[-0.5, -0.4], [-0.44, -0.5], [0.42, -0.5], [0.5, -0.36], [0.48, -0.06], [0.34, 0.16], [0.02, 0.5], [-0.4, 0.5], [-0.5, 0.36]]),
  ];
  ML.objets = {};
  for (const o of liste) ML.objets[o.id] = o;
  ML.terrains = { table: { v: 1, id: 'table', nom: 'la table', sol: [{ x0: -80, x1: 900, y0: 0, y1: 0, matiere: 'bois' }], objets: [] } };
}, { travail: true });
