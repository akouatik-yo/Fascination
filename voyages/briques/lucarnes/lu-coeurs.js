/* Lucarnes · La dame de pique (la vue) : contre le blaireau prudent, l'être de mousse distrait et la loutre qui bluffe.
   Toucher une carte la lève ; la toucher encore la joue. */
(function (g) {
  'use strict';
  const LU = g.LU, ui = LU.ui, H = LU.coeurs, C = LU.cartes;
  const GENS = [null,
    { nom: 'Blaireau', nature: 'blaireau', x: 76, y: 172, dits: { prend: ['Hm. J’aurais dû compter.', 'Regrettable.'], dame: ['Madame est pour vous.'], joue: ['Prudence…', 'Je prends mon temps.', 'Voyons.'] } },
    { nom: 'Mousse', nature: 'mousse', x: 320, y: 78, dits: { prend: ['Ah, c’est à moi ?', 'Joli, tout ce rouge.'], dame: ['Oh ! une dame.'], joue: ['On joue à quoi ?', 'J’ai vu un papillon.', 'C’est mon tour ?'] } },
    { nom: 'Loutre', nature: 'loutre', x: 564, y: 172, dits: { prend: ['Exprès. Totalement exprès.', 'Tout va selon mon plan.'], dame: ['Cadeau !'], joue: ['J’ai rien du tout, moi.', 'Quel beau jeu… le mien.', 'Hi hi.'] } }];
  const NOMS = ['Toi', 'Blaireau', 'Mousse', 'Loutre'];
  let p = null, levees = [], attente = 0, bulle = [null, null, null, null], ramasse = null, alea = null, humeurs = [null, null, null, null];

  const garder = () => LU.traces.ecrire('coeurs', p);
  function dire(i, sorte, chance) {
    if (!i || Math.random() > (chance || 1)) return;
    const l = GENS[i].dits[sorte];
    bulle[i] = { s: l[(Math.random() * l.length) | 0], t: 2.4 };
  }
  function donner() { H.donner(p); levees = []; attente = 0.8; ramasse = null; humeurs = [null, null, null, null]; LU.son.jouer('carte'); garder(); }
  function neuve() { p = H.nouvelle(LU.hasard() % 1000000); donner(); }
  function passer() {
    const choix = [levees.slice(), ...[1, 2, 3].map((i) => H.choisirPasse(p.mains[i], GENS[i].nature, alea))];
    if (H.passer(p, choix)) { levees = []; attente = 0.8; LU.son.jouer('range'); garder(); }
  }
  function poser(c) {
    const i = p.tour;
    if (!H.jouer(p, c)) { LU.son.jouer('non'); return; }
    levees = []; LU.son.jouer('carte');
    if (c === H.DAME) { humeur(i, 'joie', 2.6); for (let k = 1; k < 4; k++) if (k !== i) humeur(k, 'surprise', 1.6); }
    else if (i === 3 && Math.random() < 0.4) humeur(3, 'ruse', 1.8);
    else if (i === 2 && Math.random() < 0.15) humeur(2, 'surprise', 1.4);
    if (c === H.DAME) dire((p.pli[0].j) || 2, 'dame', 1); else dire(i, 'joue', 0.16);
    attente = p.pli.length === 4 ? 1.25 : 0.55;
    garder();
  }

  /* humeurs : calme, joie, depit, ruse, surprise — elles suivent le jeu, puis reviennent au calme */
  function humeur(i, e, duree) { if (i) humeurs[i] = { e, t: duree || 2.4 }; }
  const ovale = (c, x, y, a, b, f, an) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, an || 0, 0, 7); c.fill(); };
  const trait = (c, d, col, l) => { c.strokeStyle = col; c.lineWidth = l; c.lineCap = 'round'; c.stroke(new Path2D(d)); };
  const forme = (c, d, f, s, l) => { const p = new Path2D(d); c.fillStyle = f; c.fill(p); if (s) { c.strokeStyle = s; c.lineWidth = l || 1.2; c.stroke(p); } };
  const degr = (c, x, y, r, a, b) => { const d = c.createRadialGradient(x - r * 0.3, y - r * 0.4, 2, x, y, r * 1.2); d.addColorStop(0, a); d.addColorStop(1, b); return d; };

  /* les yeux, les sourcils et la bouche, selon l'humeur. (ex, ey) : écart et hauteur des yeux ; my : la bouche */
  function minois(c, i, e, ex, ey, my, r, ombre) {
    const t = LU.systeme.t, cligne = (t * 0.7 + i * 1.3) % 4 < 0.13;
    const regard = p && p.pli.length ? [0, -2.2, 0, 2.2][i] : Math.sin(t * 0.6 + i * 2) * 1.2;
    for (const s of [-1, 1]) {
      const x = s * ex;
      if (e === 'joie') trait(c, `M${x - r} ${ey + 2}Q${x} ${ey - r - 1} ${x + r} ${ey + 2}`, ombre, 2.4);
      else if (cligne && e !== 'surprise') trait(c, `M${x - r} ${ey}h${2 * r}`, ombre, 2);
      else {
        const g2 = e === 'surprise' ? 1.35 : 1;
        ovale(c, x, ey, r * g2, r * g2 * 1.1, '#fffdf6');
        ovale(c, x + regard * 0.8, ey + (e === 'depit' ? 1.5 : 0.5), r * 0.62, r * 0.68, '#24161c');
        ovale(c, x + regard * 0.8 - 1.4, ey - 1.6, r * 0.24, r * 0.24, '#fff');
        if (e === 'ruse' && s > 0) trait(c, `M${x - r - 1} ${ey - 1}Q${x} ${ey - 3} ${x + r + 1} ${ey - 1}`, ombre, 3.4);
      }
      const haut = ey - r - 5;
      const pente = e === 'depit' ? -s * 3.4 : e === 'ruse' ? (s < 0 ? -3 : 2.6) : 0, lever = e === 'surprise' ? -4 : e === 'joie' ? -2 : e === 'ruse' && s < 0 ? -2 : 0;
      trait(c, `M${x - 6} ${haut + lever - pente}L${x + 6} ${haut + lever + pente}`, ombre, 2.2);
    }
    if (e === 'joie') { forme(c, `M-10 ${my - 2}Q0 ${my + 16} 10 ${my - 2}Z`, '#5a1a28', ombre, 1.4); ovale(c, 0, my + 5, 4.5, 2.4, '#ef7f8c'); }
    else if (e === 'depit') { trait(c, `M-8 ${my + 5}Q0 ${my - 3} 8 ${my + 5}`, ombre, 2.2); ovale(c, ex + 7, ey + 9 + (t * 14 % 8), 2.4, 3.6, '#9fd8ff'); }
    else if (e === 'surprise') ovale(c, 0, my + 3, 5, 6.5, '#4a1a24');
    else if (e === 'ruse') { trait(c, `M-9 ${my + 1}Q1 ${my + 8} 11 ${my - 3}`, ombre, 2.2); forme(c, `M3 ${my + 3}l3 5l2 -6z`, '#fff'); }
    else trait(c, `M-7 ${my}Q0 ${my + (i === 1 ? 2 : 5)} 7 ${my}`, ombre, 2);
    if (e === 'joie' || (i === 2 && e === 'calme')) for (const s of [-1, 1]) ovale(c, s * (ex + 6), my - 4, 5, 3, 'rgba(240,90,120,.4)');
  }

  function portrait(c, i) {
    const q = GENS[i], h = humeurs[i], e = h ? h.e : 'calme', t = LU.systeme.t;
    const tour = p.phase === 'jeu' && p.tour === i && p.pli.length < 4;
    const R = i === 2 ? 40 : 48;
    c.save(); c.translate(q.x, q.y + (e === 'joie' ? -Math.abs(Math.sin(t * 9)) * 4 : e === 'depit' ? 2 : Math.sin(t * 1.6 + i) * 1.2)); c.scale(R / 48, R / 48);
    ovale(c, 0, 0, 50, 50, tour ? '#f3d58e' : '#c79a4a');
    ovale(c, 0, 0, 46, 46, degr(c, 0, -10, 50, ['', '#7c9cc4', '#78a87c', '#6fb4bc'][i], ['', '#27344f', '#1f4434', '#1d4a58'][i]));
    c.save(); c.beginPath(); c.arc(0, 0, 46, 0, 7); c.clip();
    if (i === 1) {                                                   // le blaireau : gilet, monocle, chaîne d'or
      forme(c, 'M-34 50C-32 26 32 26 34 50Z', '#5a2a48', '#2a1020'); forme(c, 'M-9 30L0 44L9 30Z', '#f4eee2'); forme(c, 'M-6 30L6 36V30L-6 36Z', '#c0364f');
      for (const s of [-1, 1]) { ovale(c, s * 24, -24, 10, 11, '#231d28'); ovale(c, s * 24, -23, 4.5, 5.5, '#e9d6cc'); }
      forme(c, 'M-29 -4C-29 -34 29 -34 29 -4C29 12 14 32 0 33C-14 32 -29 12 -29 -4Z', degr(c, 0, -6, 34, '#fffdf6', '#d6ccb8'), '#4a3a3c');
      forme(c, 'M-20 -27C-9 -24 -4 -8 -5 14C-13 15 -22 4 -25 -10Z', '#262030'); forme(c, 'M20 -27C9 -24 4 -8 5 14C13 15 22 4 25 -10Z', '#262030');
      ovale(c, 0, 12, 8, 5.5, '#181218'); ovale(c, -2.5, 10, 1.8, 1.4, '#9a92a4');
      minois(c, i, e, 12.5, -6, 22, 5, e === 'calme' ? '#6b5a55' : '#4a3a40');
      c.strokeStyle = '#e0b45a'; c.lineWidth = 2; c.beginPath(); c.arc(12.5, -6, 9.5, 0, 7); c.stroke(); trait(c, 'M19 1Q30 22 18 40', '#e0b45a', 1.2);
    } else if (i === 2) {                                            // la mousse : une boule verte, des fleurs, un champignon
      for (let k = 0; k < 15; k++) { const a = k / 15 * 6.283 + Math.sin(t * 0.8 + k) * 0.04; ovale(c, Math.cos(a) * 26, Math.sin(a) * 24 + 6, 13, 13, k % 2 ? '#6f9e40' : '#85b54e'); }
      ovale(c, 0, 6, 29, 28, degr(c, 0, 2, 32, '#c4e584', '#78a844'));
      for (let k = 0; k < 40; k++) ovale(c, ((k * 37) % 53) - 26, ((k * 23) % 47) - 18, 1.6, 1.6, k % 2 ? 'rgba(255,255,220,.35)' : 'rgba(40,80,20,.3)');
      minois(c, i, e, 11, 1, 16, 6, '#33521f');
      trait(c, 'M8 -22q2 -9 -2 -13', '#4f7a2a', 2); for (let k = 0; k < 5; k++) ovale(c, 6 + Math.cos(k * 1.257) * 5, -36 + Math.sin(k * 1.257) * 5, 4, 4, '#ff9db4'); ovale(c, 6, -36, 3, 3, '#ffd34d');
      c.fillStyle = '#f0e2c8'; c.fillRect(-20, -30, 6, 10); forme(c, 'M-30 -28Q-17 -46 -4 -28Z', '#d6453a', '#7a1c14'); ovale(c, -20, -33, 2, 2, '#fff'); ovale(c, -11, -32, 1.6, 1.6, '#fff');
    } else {                                                         // la loutre : foulard, moustaches, un as qui dépasse
      forme(c, 'M-32 50C-30 24 30 24 32 50Z', '#8a5a38', '#3a2418'); forme(c, 'M-22 28Q0 40 22 28L16 38L2 46L-14 38Z', '#d6453a', '#7a1c14');
      for (const s of [-1, 1]) { ovale(c, s * 27, -18, 8, 8, '#6a4028'); ovale(c, s * 27, -18, 4, 4, '#c99a78'); }
      ovale(c, 0, -2, 31, 30, degr(c, 0, -8, 36, '#b07a50', '#6e4428'));
      ovale(c, 0, 13, 22, 16, degr(c, 0, 8, 24, '#fbe6c4', '#dcb890'));
      minois(c, i, e, 12.5, -10, 18, 5, '#3a2418');
      ovale(c, 0, 6, 7.5, 5.5, '#1b1216'); ovale(c, -2, 4, 2, 1.4, '#8d8494');
      for (const s of [-1, 1]) for (const k of [-5, 1, 7]) trait(c, `M${s * 11} ${13 + k * 0.5}Q${s * 24} ${10 + k} ${s * 40} ${11 + k * 1.4 + Math.sin(t * 2 + k) * 0.8}`, 'rgba(255,245,225,.75)', 0.9);
      c.save(); c.translate(26, 34); c.rotate(0.3); c.fillStyle = '#fffaee'; c.fillRect(-7, -10, 14, 20); LU.cartes.couleur(c, 1, 0, 1, 9); c.restore();
    }
    c.restore();
    // les pattes tiennent l'éventail de ses cartes
    const m = Math.min(5, p.mains[i].length), bas = e === 'depit' ? 6 : 0;
    for (let k = 0; k < m; k++) { c.save(); c.translate(-20, 52 + bas); c.rotate((k - (m - 1) / 2) * 0.22); c.fillStyle = '#31386f'; c.strokeStyle = '#e0b45a'; c.lineWidth = 1.2; c.beginPath(); c.roundRect(-8, -24, 16, 24, 2); c.fill(); c.stroke(); c.restore(); }
    ovale(c, -20, 48 + bas, 9, 6, ['', '#3a3040', '#85b54e', '#6a4028'][i]);
    if (e === 'joie') for (let k = 0; k < 5; k++) { const a = t * 3 + k * 1.257; LU.cartes.couleur(c, 3, Math.cos(a) * 54, Math.sin(a) * 30 - 16, 9, '#ffe27a'); }
    c.restore();
    const nom = q.nom + ' · ' + p.totaux[i] + (p.pris[i] ? ' +' + p.pris[i] : '');
    if (i === 2) ui.texte(c, nom, q.x + 48, q.y, 15, '#fff4d6', { gras: true });
    else ui.texte(c, nom, q.x, q.y + 66, 15, '#fff4d6', { a: 'center', gras: true });
  }

  LU.apps.coeurs = {
    titre: 'La dame de pique',
    ouvrir() {
      alea = LU.alea(LU.hasard());
      const q = LU.traces.lire('coeurs', null);
      bulle = [null, null, null, null]; humeurs = [null, null, null, null]; levees = []; ramasse = null; attente = 0.6;
      if (q && q.mains && q.phase !== 'fin') p = q; else neuve();
    },
    fermer() { if (p) garder(); },
    entete(c) { ui.texte(c, 'manche ' + (p.phase === 'manche' || p.phase === 'fin' ? p.manche : p.manche + 1), 570, 18, 13, '#ffeec2', { a: 'right' }); },
    pas(dt) {
      for (let i = 1; i < 4; i++) { if (bulle[i] && (bulle[i].t -= dt) <= 0) bulle[i] = null; if (humeurs[i] && (humeurs[i].t -= dt) <= 0) humeurs[i] = null; }
      if (ramasse && (ramasse.t += dt) > 0.45) ramasse = null;
      if (p.phase !== 'jeu' || LU.systeme.boite) return;
      if ((attente -= dt) > 0) return;
      if (p.pli.length === 4) {
        const pli = p.pli.slice(), r = H.ramasser(p);
        ramasse = { pli, vers: r.gagnant, t: 0 }; attente = 0.55;
        if (r.points) {
          LU.son.jouer(r.points >= 13 ? 'soupir' : 'pose'); dire(r.gagnant, 'prend', 0.6);
          const bluff = r.gagnant === 3 && p.pris.every((v, k) => k === 3 || v === 0) && p.pris[3] >= 4;
          humeur(r.gagnant, bluff ? 'ruse' : 'depit', r.points >= 13 ? 3.4 : 2.2);
          if (r.points >= 13) for (let k = 1; k < 4; k++) if (k !== r.gagnant) humeur(k, 'joie', 2.2);
        }
        if (p.plis === 13) { bulle = [null, null, null, null]; const m = p.marques, bas = Math.min(...m), haut = Math.max(...m); for (let k = 1; k < 4; k++) humeur(k, m[k] === bas ? 'joie' : m[k] === haut ? 'depit' : 'calme', 60); }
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
      const POS = [[285, 210], [198, 166], [285, 124], [372, 166]];
      for (const x of p.pli) C.poser(c, x.c, POS[x.j][0], POS[x.j][1], 70, 98);
      if (ramasse) { const u = ramasse.t / 0.45, cible = ramasse.vers ? [GENS[ramasse.vers].x - 40, GENS[ramasse.vers].y - 56] : [280, 380]; c.globalAlpha = 1 - u * 0.6; for (const x of ramasse.pli) C.poser(c, x.c, POS[x.j][0] + (cible[0] - POS[x.j][0]) * u * u, POS[x.j][1] + (cible[1] - POS[x.j][1]) * u * u, 70 - u * 35, 98 - u * 49); c.globalAlpha = 1; }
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
        const q = GENS[i]; c.font = LU.police(13); const l = Math.min(220, c.measureText(bulle[i].s).width + 16), x = i === 2 ? 262 - l : LU.borne(q.x - l / 2, 4, 636 - l), y = i === 2 ? 64 : q.y - 84;
        ui.relief(c, x, y, l, 28, '#fffaee'); ui.texte(c, bulle[i].s, x + l / 2, y + 15, 13, '#2a2030', { a: 'center', max: l - 8 });
      }
      if (p.phase === 'passe') {
        const vers = { 1: 'au Blaireau (à gauche)', 3: 'à la Loutre (à droite)', 2: 'à Mousse (en face)' }[p.sens];
        ui.texte(c, 'Choisis 3 cartes à donner', 320, 216, 15, '#fff4d6', { a: 'center', gras: true }); ui.texte(c, vers, 320, 238, 15, '#fff4d6', { a: 'center', gras: true });
        ui.bouton(c, 240, 262, 160, 48, 'Passer ' + levees.length + '/3', passer, { gris: levees.length !== 3 });
      } else if (moi && !p.pli.length && p.plis === 0) ui.texte(c, 'Le deux de trèfle ouvre', 320, 326, 14, '#fff4d6', { a: 'center' });
      if (p.phase === 'manche' || p.phase === 'fin') {
        ui.zone(0, 34, 640, 446, { tap() {} });
        ui.relief(c, 158, 110, 324, 270, '#eadcc0');
        const fin = p.phase === 'fin', min = Math.min(...p.totaux);
        ui.texte(c, fin ? (p.totaux[0] === min ? 'Tu gagnes la partie !' : NOMS[p.totaux.indexOf(min)] + ' gagne.') : 'Fin de la manche', 320, 140, 20, '#4b2350', { a: 'center', gras: true });
        if (p.lune >= 0) ui.texte(c, 'Grand chelem : ' + NOMS[p.lune] + ' !', 320, 166, 15, '#b8233f', { a: 'center', gras: true });
        NOMS.forEach((nom, i) => { const y = 196 + i * 26; ui.texte(c, nom, 194, y, 16, '#2a2030', { gras: true }); ui.texte(c, '+' + p.marques[i], 378, y, 16, '#7a6a5c', { a: 'right' }); ui.texte(c, String(p.totaux[i]), 446, y, 16, '#2a2030', { a: 'right', gras: true }); });
        ui.bouton(c, 220, 318, 200, 48, fin ? 'Nouvelle partie' : 'Manche suivante', () => (fin ? neuve() : donner()));
      }
    },
    essai: { etat: () => p, passer() { if (p.phase === 'passe') { levees = H.choisirPasse(p.mains[0], 'blaireau', alea); passer(); } } },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
