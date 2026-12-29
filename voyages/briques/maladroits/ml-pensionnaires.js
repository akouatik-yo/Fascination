/* Les maladroits — ml-pensionnaires.js : les pensionnaires de la maison (plans).
 *  ML.pensionnaires = [{ id, nom, phrase, plan, etapes:{ premiere:[8 commandes], idee, championne }, graine, generations, notes }]
 *  Les commandes viennent de ml-acquis.js (écrit par essais-physique.mjs : une vraie évolution, graine et mesures notées).
 *  ML.plan.patte(plan, corps, x, y, segments, cote) → pose une chaîne de segments (objet, l, h, a = direction en degrés, -90 vers le bas) et ses liens */
ML.brique('pensionnaires', function (ML) {
  'use strict';
  const { sin, cos } = ML.m, D = Math.PI / 180;
  const piece = (id, objet, role, x, y, o) => { const c = ML.objets[objet]; return Object.assign({ id, objet, role, x, y, a: 0, l: c.l, h: c.h, prof: c.prof, forme: null, matiere: c.matiere, cote: 0 }, o || {}); };
  ML.plan.piece = piece;
  ML.plan.patte = (plan, corps, x, y, segs, cote, nom) => {
    let par = corps, X = x, Y = y; nom = nom || 'p' + plan.liens.length;
    segs.forEach((s, i) => {
      const id = nom + (i + 1), a = s.a * D, c = ML.objets[s.objet], l = s.l || c.l;
      const deb = s.deb == null ? 0 : s.deb;                                      // où le segment s'accroche le long de sa longueur (0 : au bout)
      const px = X + cos(a) * (l / 2 - deb * l) - sin(a) * (s.dy || 0), py = Y + sin(a) * (l / 2 - deb * l) + cos(a) * (s.dy || 0);
      const q = piece(id, s.objet, s.role || 'patte', px, py, { a, l, h: s.h || c.h, cote });
      for (const k of ['prof', 'matiere', 'plein', 'miroir']) if (s[k] != null) q[k] = s[k];
      plan.pieces.push(q);
      plan.liens.push({ id: 'l' + id, a: par, b: id, x: X, y: Y, type: s.type || 'muscle', min: s.min == null ? -1 : s.min, max: s.max == null ? 1 : s.max, force: s.force, ...(s.vitesse ? { vitesse: s.vitesse } : {}) });
      par = id; X = px + cos(a) * l / 2 + sin(a) * (s.dy || 0); Y = py + sin(a) * l / 2 - cos(a) * (s.dy || 0);
    });
    return plan;
  };
  const neuf = (id, nom, graine) => ({ v: 1, id, nom, graine, pieces: [], liens: [], yeux: [] });
  const liste = [];

  // ——— LE GALET : deux pattes de ressort, deux bouts de gomme. Une pierre qui voudrait bien.
  {
    const p = neuf('galet', 'Le galet', 7);
    p.pieces.push(piece('corps', 'galet', 'corps', 0, 0));
    const patte = (nom, x, cote) => ML.plan.patte(p, 'corps', x, -1.2, [
      { objet: 'ressort', l: 2.1, h: 0.85, a: -74, min: -2.9, max: 2.9, force: 0.4 },
      { objet: 'ressort', l: 2.1, h: 0.75, a: -106, min: -2.2, max: 0.3, force: 0.34 },
      { objet: 'gomme', l: 2.6, h: 0.8, a: 0, deb: 0.38, dy: -0.32, role: 'pied', type: 'ressort', min: -0.6, max: 0.6, force: 0.3 }], cote, nom);
    patte('arriere', -1.5, -1); patte('avant', 1.3, 1);
    p.yeux.push({ piece: 'corps', x: 1.35, y: 0.75, r: 0.82, cote: 1 }, { piece: 'corps', x: 2.65, y: 0.55, r: 0.64, cote: 1 });
    liste.push({ id: 'galet', nom: 'Le galet', phrase: 'Il pèse plus lourd que ses ambitions.', plan: p });
  }
  // ——— L'ACCORDÉON VENTRU : deux flasques de bois, un soufflet en trois segments qui coulissent et se cambrent, deux chaussons trop courts.
  {
    const p = neuf('accordeon', 'L’accordéon ventru', 12); p.rampe = true;
    const seg = (id, x, h, o) => piece(id, 'accordeon', 'corps', x, 0, Object.assign({ l: 2.2, h, prof: 4.2, rigide: true, souf: 'pli' }, o));
    const flasque = (id, x) => piece(id, 'accordeon', 'corps', x, 0, { l: 0.7, h: 4.3, prof: 4.3, matiere: 'bois', plein: 0.45, rigide: true, souf: 'flasque' });
    // la jointure : une petite âme de métal, cachée dans les plis ; elle coulisse sur un segment et fait pivot sur le suivant
    const ame = (id, x) => piece(id, 'accordeon', 'corps', x, 0, { l: 0.5, h: 1.5, prof: 3, matiere: 'metal', plein: 0.8, rigide: true, souf: 'ame' });
    p.pieces.push(flasque('fAR', -4.55), seg('arriere', -3.1, 4.3), ame('a1', -1.5), seg('ventre', 0, 4.8, { principal: true }), ame('a2', 1.5), seg('avant', 3.1, 4.3), flasque('fAV', 4.55));
    const coulisse = (id, a, b, x, axe) => ({ id, a, b, x, y: 0, type: 'muscle', coulisse: axe, min: -0.75, max: 1.15, force: 0.16, vitesse: 7, ample: 0.75 });
    const cambre = (id, a, b, x) => ({ id, a, b, x, y: 0, type: 'muscle', min: -0.5, max: 0.5, force: 0.45, ample: 0.4 });
    const colle = (id, a, b, x) => ({ id, a, b, x, y: 0, type: 'libre', min: 0, max: 0 });
    p.liens.push(coulisse('souffle1', 'ventre', 'a1', -1.5, Math.PI), cambre('dos1', 'a1', 'arriere', -1.5), coulisse('souffle2', 'ventre', 'a2', 1.5, 0), cambre('dos2', 'a2', 'avant', 1.5), colle('c1', 'arriere', 'fAR', -4.2), colle('c2', 'avant', 'fAV', 4.2));
    const patte = (par, nom, x, cote) => ML.plan.patte(p, par, x, -1.5, [
      { objet: 'patte-feutre', l: 1.7, h: 1.1, a: -90, min: -0.55, max: 0.55, force: 0.055 },
      { objet: 'chausson', l: 2.2, h: 0.9, a: 0, deb: 0.32, dy: -0.3, role: 'pied', type: 'muscle', min: -0.5, max: 0.5, force: 0.05 }], cote, nom);
    patte('arriere', 'derriere', -3.4, -1); patte('avant', 'devant', 3.2, 1);
    p.yeux.push({ piece: 'avant', x: -0.15, y: 0.8, r: 0.74, cote: 1 }, { piece: 'avant', x: 0.95, y: 1, r: 0.56, cote: 1 });
    liste.push({ id: 'accordeon', nom: 'L’accordéon ventru', phrase: 'Il doit reprendre son souffle avant chaque décision.', plan: p });
  }
  // ——— L'ÉCHASSIER : une bobine perchée sur une jambe immense et une jambe ridicule, une cuillère pour bec.
  {
    const p = neuf('echassier', 'L’échassier asymétrique', 23);
    p.pieces.push(piece('corps', 'bobine', 'corps', 0, 0, { l: 3.6, h: 3.4 }));
    ML.plan.patte(p, 'corps', -0.5, -0.7, [
      { objet: 'allumette', l: 3.9, h: 0.5, prof: 0.5, a: -62, min: -1.8, max: 1.5, force: 0.085 },
      { objet: 'allumette', l: 4.1, h: 0.45, prof: 0.45, a: -118, min: -1.7, max: 0.9, force: 0.075 },
      { objet: 'gomme', l: 2.3, h: 0.7, a: 0, deb: 0.36, dy: -0.25, role: 'pied', type: 'ressort', min: -0.6, max: 0.6, force: 0.07 }], 1, 'longue');
    ML.plan.patte(p, 'corps', -0.2, -0.9, [
      { objet: 'fil-de-fer', l: 4.4, h: 0.42, a: -112, min: -1.4, max: 2, force: 0.085 },
      { objet: 'petit-bouton', l: 2.1, h: 0.6, a: 0, deb: 0.4, dy: -0.2, role: 'pied', type: 'ressort', min: -0.7, max: 0.7, force: 0.06 }], -1, 'courte');
    ML.plan.patte(p, 'corps', 1.2, 1, [{ objet: 'cuillere', l: 5, h: 1.8, prof: 0.7, a: 34, min: -1.1, max: 0.7, force: 0.085, role: 'corps' }], 0, 'bec');
    p.yeux.push({ piece: 'bec1', x: 1.45, y: 0.25, r: 0.62, cote: 1 }, { piece: 'bec1', x: 2.15, y: 0.3, r: 0.44, cote: 1 });
    liste.push({ id: 'echassier', nom: 'L’échassier asymétrique', phrase: 'Une jambe pour voir loin, une autre pour s’en repentir.', plan: p });
  }
  // ——— TROIS GENOUX : une vieille brosse et une seule patte, mais quelle patte.
  {
    const p = neuf('trois-genoux', 'Trois Genoux', 31); p.rampe = true;
    p.pieces.push(piece('corps', 'brosse', 'corps', 0, 0, { l: 6.6, h: 2.3 }));
    ML.plan.patte(p, 'corps', 2, 0.4, [
      { objet: 'fil-de-fer', l: 2.8, h: 0.5, a: 48, min: -2.2, max: 1.4, force: 0.14 },
      { objet: 'fil-de-fer', l: 2.6, h: 0.48, a: -28, min: -1.9, max: 1.5, force: 0.11 },
      { objet: 'fil-de-fer', l: 2.4, h: 0.45, a: -84, min: -1.9, max: 1.5, force: 0.085 },
      { objet: 'fil-de-fer', l: 1.7, h: 0.42, a: -128, min: -1.9, max: 1.5, force: 0.06 },
      { objet: 'gomme', l: 1.7, h: 0.75, a: 0, deb: 0.4, dy: -0.25, role: 'pied', type: 'ressort', min: -0.8, max: 0.8, force: 0.06 }], 1, 'genou');
    p.yeux.push({ piece: 'corps', x: 1.0, y: 0.95, r: 0.8, cote: 1 }, { piece: 'corps', x: 2.35, y: 0.9, r: 0.6, cote: 1 });
    liste.push({ id: 'trois-genoux', nom: 'Trois Genoux', phrase: 'Trois genoux, une seule jambe, aucune excuse.', plan: p });
  }
  // ——— QUINZE CENTIMÈTRES : un tire-bouchon et son bouchon. Son nom est son projet.
  {
    const p = neuf('quinze', 'Quinze centimètres', 15); p.rampe = true;
    p.pieces.push(piece('tete', 'bouchon', 'corps', 0, 0, { l: 3.2, h: 2.5, principal: true }));
    const segs = []; for (let i = 0; i < 5; i++) segs.push({ objet: 'tortillon', l: 2, h: 1.35 - i * 0.12, prof: 1.3 - i * 0.1, a: 180, dy: i ? 0 : 0.35, min: -0.95, max: 0.95, vitesse: 4, force: 0.05 - i * 0.006, role: 'corps' });
    ML.plan.patte(p, 'tete', -1.5, -0.2, segs, 0, 'tour');
    p.yeux.push({ piece: 'tete', x: 0.35, y: 0.55, r: 0.68, cote: 1 }, { piece: 'tete', x: 1.35, y: 0.45, r: 0.5, cote: 1 });
    liste.push({ id: 'quinze', nom: 'Quinze centimètres', phrase: 'Un jour, il traversera la latte entière.', plan: p });
  }
  // ——— LA CHAUSSETTE : elle a perdu sa jumelle et la cherche, un pli après l'autre.
  {
    const p = neuf('chaussette', 'La chaussette', 44); p.rampe = true;
    const M = { min: -1.05, max: 1.05, vitesse: 3.2 };
    p.pieces.push(piece('bout', 'chaussette', 'corps', 0, 0, { l: 3.4, h: 2.5 }), piece('pied', 'chaussette', 'corps', -2.9, 0, { l: 3.3, h: 2.5, principal: true }), piece('talon', 'talon', 'corps', -5.7, 0.15, { l: 3.1, h: 2.8 }), piece('tige', 'chaussette', 'corps', -5.9, 2.9, { l: 3.3, h: 2.6, a: Math.PI / 2 }), piece('bord', 'chaussette', 'corps', -5.9, 5.5, { l: 2.6, h: 2.8, a: Math.PI / 2 }));
    p.liens.push(Object.assign({ id: 'pli1', a: 'pied', b: 'bout', x: -1.45, y: 0, type: 'muscle', force: 0.06 }, M), Object.assign({ id: 'pli2', a: 'pied', b: 'talon', x: -4.4, y: 0, type: 'muscle', force: 0.06 }, M), Object.assign({ id: 'pli3', a: 'talon', b: 'tige', x: -5.8, y: 1.5, type: 'muscle', force: 0.05 }, M), Object.assign({ id: 'pli4', a: 'tige', b: 'bord', x: -5.9, y: 4.3, type: 'muscle', force: 0.03 }, M));
    p.yeux.push({ piece: 'bout', x: 0.05, y: 0.75, r: 0.74, cote: 1 }, { piece: 'bout', x: 1.05, y: 0.6, r: 0.55, cote: 1 });
    liste.push({ id: 'chaussette', nom: 'La chaussette', phrase: 'Elle cherche sa jumelle, un pli après l’autre.', plan: p });
  }
  // ——— LA POMME DE PIN : trois allumettes plantées là, et beaucoup de dignité.
  {
    const p = neuf('pomme-de-pin', 'La pomme de pin', 58);
    p.pieces.push(piece('corps', 'pomme-de-pin', 'corps', 0, 0));
    const patte = (nom, x, a, cote, l) => ML.plan.patte(p, 'corps', x, -0.9, [
      { objet: 'allumette', l, h: 0.5, prof: 0.5, a, min: -2.6, max: 2.6, vitesse: 5, force: 0.09 },
      { objet: 'perle', l: 1.2, h: 1.2, prof: 1.2, a: 0, deb: 0.5, role: 'pied', type: 'ressort', min: -0.5, max: 0.5, force: 0.05 }], cote, nom);
    patte('arriere', -0.9, -100, -1, 4.2); patte('milieu', 0.1, -88, 1, 3.7); patte('avant', 1, -78, -1, 4.2);
    p.yeux.push({ piece: 'corps', x: 1.1, y: 0.75, r: 0.78, cote: 1 }, { piece: 'corps', x: 2.2, y: 0.5, r: 0.56, cote: 1 });
    liste.push({ id: 'pomme-de-pin', nom: 'La pomme de pin', phrase: 'Tombée de haut, elle n’en fait pas toute une histoire.', plan: p });
  }
  // ——— LE PETIT MANNEQUIN : il a posé pour des générations de dessinateurs. Bouger est une autre affaire.
  {
    const p = neuf('mannequin', 'Le petit mannequin', 66);
    p.pieces.push(piece('corps', 'buste', 'corps', 0, 0, { l: 3.6, h: 2.5, a: Math.PI / 2, principal: true }));
    ML.plan.patte(p, 'corps', 0, 1.8, [{ objet: 'boule', l: 2.5, h: 2.3, a: 90, min: -0.5, max: 0.5, force: 0.05, role: 'corps' }], 0, 'tete');
    const jambe = (nom, x, cote) => ML.plan.patte(p, 'corps', x, -1.6, [
      { objet: 'membre', l: 2.4, a: -80, min: -1.2, max: 2, force: 0.12 },
      { objet: 'membre', l: 2.3, h: 0.75, a: -98, min: -2, max: 0.25, force: 0.1 },
      { objet: 'membre', l: 2.1, h: 0.7, a: 0, deb: 0.3, dy: -0.2, role: 'pied', type: 'muscle', min: -0.6, max: 0.6, force: 0.06 }], cote, nom);
    const bras = (nom, cote) => ML.plan.patte(p, 'corps', 0, 1.3, [
      { objet: 'membre', l: 2, h: 0.65, a: -70, min: -2, max: 2.6, force: 0.05 },
      { objet: 'membre', l: 1.9, h: 0.6, a: -50, min: -0.3, max: 2, force: 0.035 }], cote, nom);
    jambe('gauche', -0.25, -1); bras('brasg', -1); jambe('droite', 0.25, 1); bras('brasd', 1);
    p.yeux.push({ piece: 'tete1', x: 0.25, y: -0.35, r: 0.6, cote: 1 }, { piece: 'tete1', x: 0.3, y: -0.98, r: 0.44, cote: 1 });
    liste.push({ id: 'mannequin', nom: 'Le petit mannequin', phrase: 'Il connaît toutes les poses, aucune ne marche.', plan: p });
  }
  ML.pensionnaires = liste;
  ML.pensionnaire = (id) => liste.find((p) => p.id === id);
}, { travail: true });
