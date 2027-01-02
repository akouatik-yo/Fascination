/* Lucarnes · La dame de pique (la vue) : contre le blaireau prudent, l'être de mousse distrait et la loutre qui bluffe.
   Toucher une carte la lève ; la toucher encore la joue. */
(function (g) {
  'use strict';
  const LU = g.LU, ui = LU.ui, H = LU.coeurs, C = LU.cartes;
  const GENS = [null,
    { nom: 'Blaireau', nature: 'blaireau', x: 74, y: 172, dits: { prend: ['Hm. J’aurais dû compter.', 'Regrettable.'], dame: ['Madame est pour vous.'], joue: ['Prudence…', 'Je prends mon temps.', 'Voyons.'] } },
    { nom: 'Mousse', nature: 'mousse', x: 320, y: 82, dits: { prend: ['Ah, c’est à moi ?', 'Joli, tout ce rouge.'], dame: ['Oh ! une dame.'], joue: ['On joue à quoi ?', 'J’ai vu un papillon.', 'C’est mon tour ?'] } },
    { nom: 'Loutre', nature: 'loutre', x: 566, y: 172, dits: { prend: ['Exprès. Totalement exprès.', 'Tout va selon mon plan.'], dame: ['Cadeau !'], joue: ['J’ai rien du tout, moi.', 'Quel beau jeu… le mien.', 'Hi hi.'] } }];
  const NOMS = ['Toi', 'Blaireau', 'Mousse', 'Loutre'];
  let p = null, levees = [], attente = 0, bulle = [null, null, null, null], ramasse = null, alea = null;

  const garder = () => LU.traces.ecrire('coeurs', p);
  function dire(i, sorte, chance) {
    if (!i || Math.random() > (chance || 1)) return;
    const l = GENS[i].dits[sorte];
    bulle[i] = { s: l[(Math.random() * l.length) | 0], t: 2.4 };
  }
  function donner() { H.donner(p); levees = []; attente = 0.8; ramasse = null; LU.son.jouer('carte'); garder(); }
  function neuve() { p = H.nouvelle(LU.hasard() % 1000000); donner(); }
  function passer() {
    const choix = [levees.slice(), ...[1, 2, 3].map((i) => H.choisirPasse(p.mains[i], GENS[i].nature, alea))];
    if (H.passer(p, choix)) { levees = []; attente = 0.8; LU.son.jouer('range'); garder(); }
  }
  function poser(c) {
    const i = p.tour;
    if (!H.jouer(p, c)) { LU.son.jouer('non'); return; }
    levees = []; LU.son.jouer('carte');
    if (c === H.DAME) dire((p.pli[0].j) || 2, 'dame', 1); else dire(i, 'joue', 0.16);
    attente = p.pli.length === 4 ? 1.25 : 0.55;
    garder();
  }

  function portrait(c, i) {
    const q = GENS[i], { x, y } = q, r = (a, b, ra, f) => { c.fillStyle = f; c.beginPath(); c.arc(x + a, y + b, ra, 0, 7); c.fill(); };
    const o = (a, b, ra, rb, f, an) => { c.fillStyle = f; c.beginPath(); c.ellipse(x + a, y + b, ra, rb, an || 0, 0, 7); c.fill(); };
    const cligne = (LU.systeme.t * 0.7 + i * 1.3) % 4 < 0.12;
    const yeux = (e, b) => { for (const s of [-e, e]) { if (cligne) { c.fillStyle = '#1b1420'; c.fillRect(x + s - 4, y + b, 8, 2); } else { r(s, b, 4.5, '#1b1420'); r(s - 1.5, b - 1.5, 1.5, '#fff'); } } };
    r(0, 0, 44, p.phase === 'jeu' && p.tour === i && p.pli.length < 4 ? '#f3d58e' : '#31386f'); r(0, 0, 40, ['', '#4a6a8a', '#3d6a4c', '#3f7f8a'][i]);
    if (i === 1) { r(-22, -20, 10, '#231d28'); r(22, -20, 10, '#231d28'); o(0, 4, 28, 28, '#f4eee2'); o(-12, -2, 7, 26, '#231d28', -0.25); o(12, -2, 7, 26, '#231d28', 0.25); yeux(12, -2); o(0, 18, 9, 6, '#1b1420'); c.strokeStyle = '#e0b45a'; c.lineWidth = 2; c.beginPath(); c.arc(x + 12, y - 2, 9, 0, 7); c.stroke(); }
    else if (i === 2) { for (let k = 0; k < 13; k++) { const a = k / 13 * 6.283; r(Math.cos(a) * 21, Math.sin(a) * 19 + 3, 11, k % 2 ? '#7fae4a' : '#93c257'); } r(0, 3, 23, '#93c257'); yeux(10, 0); c.strokeStyle = '#33521f'; c.lineWidth = 2; c.beginPath(); c.arc(x, y + 10, 6, 0.3, 2.8); c.stroke(); o(8, -26, 7, 4, '#e8637f'); r(8, -26, 3, '#ffd34d'); c.fillStyle = '#c05a22'; c.fillRect(x - 16, y - 26, 5, 8); o(-14, -28, 9, 6, '#d6453a'); }
    else { r(-23, -15, 7, '#7a4e30'); r(23, -15, 7, '#7a4e30'); o(0, 3, 27, 26, '#8a5a38'); o(0, 14, 18, 13, '#e9cfa8'); yeux(11, -4); o(0, 8, 7, 5, '#1b1420'); c.strokeStyle = '#3a2418'; c.lineWidth = 1.2; for (const s of [-1, 1]) for (const k of [-3, 2, 7]) { c.beginPath(); c.moveTo(x + s * 9, y + 13); c.lineTo(x + s * 30, y + 11 + k); c.stroke(); } c.lineWidth = 2; c.beginPath(); c.moveTo(x - 6, y + 17); c.quadraticCurveTo(x + 3, y + 23, x + 9, y + 15); c.stroke(); }
    ui.texte(c, q.nom + ' · ' + p.totaux[i] + (p.pris[i] ? ' +' + p.pris[i] : ''), x, y + 55, 13, '#fff4d6', { a: 'center', gras: true });
  }

  LU.apps.coeurs = {
    titre: 'La dame de pique',
    ouvrir() {
      alea = LU.alea(LU.hasard());
      const q = LU.traces.lire('coeurs', null);
      bulle = [null, null, null, null]; levees = []; ramasse = null; attente = 0.6;
      if (q && q.mains && q.phase !== 'fin') p = q; else neuve();
    },
    fermer() { if (p) garder(); },
    entete(c) { ui.texte(c, 'manche ' + (p.phase === 'manche' || p.phase === 'fin' ? p.manche : p.manche + 1), 570, 18, 13, '#ffeec2', { a: 'right' }); },
    pas(dt) {
      for (let i = 1; i < 4; i++) if (bulle[i] && (bulle[i].t -= dt) <= 0) bulle[i] = null;
      if (ramasse && (ramasse.t += dt) > 0.45) ramasse = null;
      if (p.phase !== 'jeu' || LU.systeme.boite) return;
      if ((attente -= dt) > 0) return;
      if (p.pli.length === 4) {
        const pli = p.pli.slice(), r = H.ramasser(p);
        ramasse = { pli, vers: r.gagnant, t: 0 }; attente = 0.55;
        if (r.points) { LU.son.jouer(r.points >= 13 ? 'soupir' : 'pose'); dire(r.gagnant, 'prend', 0.6); }
        if (p.phase === 'fin') {
          const min = Math.min(...p.totaux);
          if (p.totaux[0] === min) LU.traces.record('coeurs-gagnes', (LU.traces.lire('records', {})['coeurs-gagnes'] || 0) + 1, 'plus');
          LU.son.jouer(p.totaux[0] === min ? 'gagne' : 'soupir');
        }
        garder();
      } else if (p.tour !== 0) poser(H.choisir(p, p.tour, GENS[p.tour].nature, alea));
    },
    dessiner(c) {
      const d = c.createRadialGradient(320, 210, 30, 320, 240, 420); d.addColorStop(0, '#7b2f45'); d.addColorStop(1, '#2a1230'); c.fillStyle = d; c.fillRect(0, 0, 640, 480);
      c.strokeStyle = 'rgba(224,180,90,.35)'; c.lineWidth = 2; c.beginPath(); c.ellipse(320, 206, 150, 118, 0, 0, 7); c.stroke();
      for (let i = 1; i < 4; i++) portrait(c, i);
      const POS = [[280, 222], [180, 152], [280, 96], [380, 152]];
      for (const x of p.pli) C.poser(c, x.c, POS[x.j][0], POS[x.j][1]);
      if (ramasse) { const u = ramasse.t / 0.45, cible = ramasse.vers ? [GENS[ramasse.vers].x - 40, GENS[ramasse.vers].y - 56] : [280, 380]; c.globalAlpha = 1 - u * 0.6; for (const x of ramasse.pli) C.poser(c, x.c, POS[x.j][0] + (cible[0] - POS[x.j][0]) * u * u, POS[x.j][1] + (cible[1] - POS[x.j][1]) * u * u, 80 - u * 40, 112 - u * 56); c.globalAlpha = 1; }
      const m = p.mains[0], n = m.length, pas = Math.min(46, n > 1 ? 552 / (n - 1) : 46), x0 = 320 - ((n - 1) * pas + 80) / 2;
      const moi = p.phase === 'jeu' && p.tour === 0 && p.pli.length < 4;
      const legales = moi ? H.legales(p, 0) : [];
      m.forEach((carte, k) => {
        const haut = levees.includes(carte), x = x0 + k * pas, y = haut ? 344 : 364;
        C.poser(c, carte, x, y);
        if (moi && !legales.includes(carte)) { c.fillStyle = 'rgba(40,14,40,.5)'; c.beginPath(); c.roundRect(x, y, 80, 112, 7); c.fill(); }
        if (haut) { c.strokeStyle = '#ffd34d'; c.lineWidth = 3; c.strokeRect(x + 1, y + 1, 78, 110); }
        ui.zone(x, 340, k === n - 1 ? 80 : pas, 140, { tap: () => {
          if (p.phase === 'passe') { if (haut) levees.splice(levees.indexOf(carte), 1); else if (levees.length < 3) levees.push(carte); LU.son.jouer('clic'); }
          else if (moi && legales.includes(carte)) { if (haut) poser(carte); else { levees = [carte]; LU.son.jouer('clic'); } }
          else LU.son.jouer('non');
        } });
      });
      ui.texte(c, 'Toi · ' + p.totaux[0] + (p.pris[0] ? ' +' + p.pris[0] : ''), 8, 326, 14, '#fff4d6', { gras: true });
      for (let i = 1; i < 4; i++) if (bulle[i]) {
        const q = GENS[i]; c.font = LU.police(13); const l = Math.min(220, c.measureText(bulle[i].s).width + 16), x = LU.borne(q.x - l / 2, 4, 636 - l), y = i === 2 ? 40 : q.y - 88;
        ui.relief(c, x, y, l, 28, '#fffaee'); ui.texte(c, bulle[i].s, x + l / 2, y + 15, 13, '#2a2030', { a: 'center', max: l - 8 });
      }
      if (p.phase === 'passe') {
        const vers = { 1: 'au Blaireau (à gauche)', 3: 'à la Loutre (à droite)', 2: 'à Mousse (en face)' }[p.sens];
        ui.texte(c, 'Choisis 3 cartes à donner', 320, 216, 15, '#fff4d6', { a: 'center', gras: true }); ui.texte(c, vers, 320, 238, 15, '#fff4d6', { a: 'center', gras: true });
        ui.bouton(c, 240, 262, 160, 48, 'Passer ' + levees.length + '/3', passer, { gris: levees.length !== 3 });
      } else if (moi && !p.pli.length && p.plis === 0) ui.texte(c, 'Le deux de trèfle ouvre', 320, 326, 14, '#fff4d6', { a: 'center' });
      if (p.phase === 'manche' || p.phase === 'fin') {
        ui.zone(0, 34, 640, 446, { tap() {} });
        ui.relief(c, 130, 110, 380, 270, '#eadcc0');
        const fin = p.phase === 'fin', min = Math.min(...p.totaux);
        ui.texte(c, fin ? (p.totaux[0] === min ? 'Tu gagnes la partie !' : NOMS[p.totaux.indexOf(min)] + ' gagne.') : 'Fin de la manche', 320, 140, 20, '#4b2350', { a: 'center', gras: true });
        if (p.lune >= 0) ui.texte(c, 'Grand chelem : ' + NOMS[p.lune] + ' !', 320, 166, 15, '#b8233f', { a: 'center', gras: true });
        NOMS.forEach((nom, i) => { const y = 196 + i * 26; ui.texte(c, nom, 180, y, 16, '#2a2030', { gras: true }); ui.texte(c, '+' + p.marques[i], 390, y, 16, '#7a6a5c', { a: 'right' }); ui.texte(c, String(p.totaux[i]), 460, y, 16, '#2a2030', { a: 'right', gras: true }); });
        ui.bouton(c, 220, 318, 200, 48, fin ? 'Nouvelle partie' : 'Manche suivante', () => (fin ? neuve() : donner()));
      }
    },
    essai: { etat: () => p, passer() { if (p.phase === 'passe') { levees = H.choisirPasse(p.mains[0], 'blaireau', alea); passer(); } } },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
