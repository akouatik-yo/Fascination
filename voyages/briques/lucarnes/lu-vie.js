/* Lucarnes · Le jeu de la vie : le nôtre (briques/lois : moteur de référence, règles et motifs documentés), en petite
   fenêtre. Dessiner au doigt, régler la vitesse, poser des figures célèbres, ou « Voir en grand » la brique entière. */
(function (g) {
  'use strict';
  const LU = g.LU, ui = LU.ui;
  const L = 64, H = 39, T = 10, Y = 38;
  const FIGURES = ['planeur', 'leger', 'pulsar', 'pentadecathlon', 'canon', 'rondpoint', 'lourd', 'culbuto'];
  let R = null, age = null, marche = true, vitesse = 8, reste = 0, choisir = false, figure = null;
  const VITESSES = [2, 4, 8, 15, 30];

  function creer() {
    const LO = g.LO;
    R = LO.automate.reference({ l: L, h: H, regle: 'B3/S23' });
    age = new Float32Array(L * H);
    const t = LU.traces.lire('vie', null);
    if (t && t.length === L * H) R.ecrire(0, 0, L, H, Uint8Array.from(t, Number));
    else { figurer('canon', 2, 2); figurer('pulsar', 44, 22); }
  }
  function figurer(id, x, y) {
    const f = g.LO.motifs.forme(id);
    if (x == null) { x = (L - f.l) >> 1; y = (H - f.h) >> 1; }
    x = LU.borne(x, 0, L - f.l); y = LU.borne(y, 0, H - f.h);
    for (const [a, b] of f.cellules) R.ecrire(x + a, y + b, 1, 1, [1]);
  }
  const garder = () => { if (R) LU.traces.ecrire('vie', Array.from(R.lire()).join('')); };
  function generation() { R.pas(1); }
  function grand() {
    const v = LU.options && LU.options.voirEnGrand;
    garder();
    if (v) v();
    else LU.systeme.dire('Voir en grand', 'L’Aquarium des lois minuscules attend à côté, avec ses loupes. On y va ?', [['Rester ici', null], ['Y aller', () => { g.location.href = '../lois/lois-autonome.html'; }]]);
  }

  LU.apps.vie = {
    titre: 'Jeu de la vie',
    ouvrir() { creer(); marche = true; choisir = false; figure = null; },
    fermer() { garder(); },
    entete(c) { if (R) ui.texte(c, 'génération ' + R.generation, 570, 18, 13, '#ffeec2', { a: 'right' }); },
    pas(dt) {
      if (marche) { reste += dt * vitesse; let n = Math.min(3, reste | 0); reste -= n; while (n-- > 0) generation(); }
      const e = R.lire();
      for (let i = 0; i < e.length; i++) age[i] = e[i] ? 1 : age[i] * Math.pow(0.05, dt);
    },
    dessiner(c) {
      c.fillStyle = '#06101f'; c.fillRect(0, 0, 640, 480);
      const e = R.lire();
      for (let i = 0; i < e.length; i++) {
        const x = (i % L) * T, y = Y + ((i / L) | 0) * T;
        if (e[i]) { c.fillStyle = 'rgba(90,255,190,.22)'; c.fillRect(x - 2, y - 2, T + 4, T + 4); c.fillStyle = '#9affd8'; c.fillRect(x + 1, y + 1, T - 2, T - 2); c.fillStyle = '#fff'; c.fillRect(x + 3, y + 3, 3, 3); }
        else if (age[i] > 0.06) { c.fillStyle = 'rgba(70,150,220,' + age[i] * 0.55 + ')'; c.fillRect(x + 2, y + 2, T - 4, T - 4); }
      }
      let pinceau = 1;
      const cel = (x, y) => [LU.borne(Math.floor(x / T), 0, L - 1), LU.borne(Math.floor((y - Y) / T), 0, H - 1)];
      ui.zone(0, Y, 640, H * T, {
        debut(x, y) {
          if (figure) { const [a, b] = cel(x, y), f = g.LO.motifs.forme(figure); figurer(figure, a - (f.l >> 1), b - (f.h >> 1)); figure = null; LU.son.jouer('bulle'); return null; }
          let [a, b] = cel(x, y);
          pinceau = R.un(a, b) ? 0 : 1;
          R.ecrire(a, b, 1, 1, [pinceau]); LU.son.jouer('clic');
          return {
            glisse(x2, y2) { const [u, v] = cel(x2, y2), n = Math.max(Math.abs(u - a), Math.abs(v - b), 1); for (let k = 1; k <= n; k++) R.ecrire(Math.round(a + (u - a) * k / n), Math.round(b + (v - b) * k / n), 1, 1, [pinceau]); a = u; b = v; },
            fin() { garder(); },
          };
        },
      });
      ui.relief(c, 0, 430, 640, 50, '#c9b394');
      const B = [[64, marche ? '❚❚' : '▶', () => { marche = !marche; }], [56, '+1', () => { marche = false; generation(); }], [46, '−', () => { vitesse = VITESSES[Math.max(0, VITESSES.indexOf(vitesse) - 1)]; }], [46, '+', () => { vitesse = VITESSES[Math.min(4, VITESSES.indexOf(vitesse) + 1)]; }],
        [80, 'Vider', () => { R.ecrire(0, 0, L, H, new Uint8Array(L * H)); R.generation = 0; }], [84, 'Semer', () => { const r = Math.random; R.ecrire(0, 0, L, H, Uint8Array.from({ length: L * H }, () => (r() < 0.22 ? 1 : 0))); }], [92, 'Figures', () => { choisir = !choisir; }], [124, 'Voir en grand', grand]];
      let x = 3;
      for (const [l, nom, agir] of B) { ui.bouton(c, x, 434, l, 44, nom, agir, { taille: 15 }); x += l + 6 - 1; }
      if (figure) ui.texte(c, 'Touche l’eau pour poser la figure', 320, 52, 15, '#ffeec2', { a: 'center', gras: true });
      if (choisir) {
        ui.zone(0, 34, 640, 396, { tap: () => { choisir = false; } });
        ui.relief(c, 110, 100, 420, 240, '#eadcc0');
        FIGURES.forEach((id, i) => { const m = g.LO.motifs.info(id); ui.bouton(c, 122 + (i % 2) * 202, 112 + ((i / 2) | 0) * 56, 194, 50, m.nom, () => { figure = id; choisir = false; }, { taille: 13 }); });
      }
    },
    essai: { etat: () => R },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
