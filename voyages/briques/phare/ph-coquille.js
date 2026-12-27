/* Le phare — la coquille : l'ouverture, les boutons, la mémoire longue. */
'use strict';
if (typeof document !== 'undefined') {
(function () {
  const L = PH.lumiere, M = PH.mer, B = PH.bateau;
  const el = (tag, parent, o) => { const e = document.createElement(tag); if (o) Object.assign(e, o); if (parent) parent.appendChild(e); return e; };
  const SVG = {
    son: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path class="on" d="M16 8.5q2.6 3.5 0 7M18.6 6q4.4 6 0 12"/><path class="off" d="M16.5 9l5 6M21.5 9l-5 6"/></svg>',
    plein: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>'
  };
  const ui = el('div', document.body, { id: 'ph-ui' });
  const nav = el('nav', ui), coin = el('div', ui, { id: 'ph-coin' }), bas = el('div', ui, { id: 'ph-bas' });
  const bouton = (parent, texte, f, html) => { const b = el('button', parent, { type: 'button' }); if (html) { b.innerHTML = texte; b.className = 'icone'; } else b.textContent = texte; PH.appui(b, f); return b; };
  const mot = el('p', ui, { id: 'ph-mot' }); let tMot = 0;
  const U = PH.ui = {
    mot(texte, secs) { mot.textContent = texte; mot.classList.toggle('vu', !!texte); clearTimeout(tMot); if (texte) tMot = setTimeout(() => mot.classList.remove('vu'), (secs || 4) * 1000); },
    filmEnCours(on) { document.body.classList.toggle('ph-film', on); }
  };

  /* ---- les boutons ---- */
  const quitterFilm = () => { if (PH.film) PH.film.quitter(); };
  let apres = null; const differe = (f) => (b) => { if (PH.passage) apres = () => f(b); else { apres = null; f(b); } };
  PH.ecouter('arrive', () => { const f = apres; apres = null; if (f) f(); });
  const bMer = bouton(nav, 'La mer', differe(() => { quitterFilm(); if (PH.vue === 'mer') { const c = M.cam; if (PH.guide.actif) { c.az = 1.15; c.el = 0.7; c.dist = 24; c.champ = 0.64; } else { PH.final.fin(); M.ouvrir(); c.champ = 0.64; } } else PH.aller('mer'); }));
  const bLan = bouton(nav, 'La lanterne', differe(() => { quitterFilm(); PH.final.fin(); PH.aller('lanterne'); }));
  const bFilm = bouton(nav, 'Le film', differe(() => { U.mot(''); if (PH.vue !== 'mer') { PH.aller('mer'); PH.film.demander(); } else PH.film.lancer(0); }));
  bouton(nav, 'Carte postale', differe(() => { if (PH.carte) PH.carte.faire(); }));
  const bReprendre = bouton(bas, 'Reprendre le film', () => PH.film.reprendre()); bReprendre.hidden = true;
  const rallumer = () => { PH.final.fin(); PH.phare.zenith = 0; const v = PH.vues.lanterne, e = v && v.etat; if (e) { e.lampes[2].u = 0.55; e.lampes[2].v = -0.95; e.lampes[2].vise = null; e.zen = 0; e.sale = true; } };
  const bJour = bouton(bas, 'Rallumer le tour', rallumer); bJour.hidden = true;
  const bMem = bouton(bas, 'Longue mémoire', () => { const long = PH.phare.remanence < 7.5; PH.phare.remanence = long ? 10 : 5; U.mot(long ? 'La lumière s’efface lentement.' : 'La lumière s’efface vite.', 2.5); });
  const bSon = bouton(coin, SVG.son, (b) => { if (!PH.sons) return; const on = PH.sons.basculer(); b.classList.toggle('actif', on); b.setAttribute('aria-pressed', on); }, true); bSon.setAttribute('aria-label', 'Son'); bSon.setAttribute('aria-pressed', 'false');
  if (document.documentElement.requestFullscreen) bouton(coin, SVG.plein, () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }, true).setAttribute('aria-label', 'Plein écran');

  /* ---- l'ouverture : la mer noire, puis la lampe prend et fait son premier tour ---- */
  let ouvre = null;
  PH.ecouter('pret', () => { if (window.PH_CAPTURE && !window.PH_OUVERTURE) return; ouvre = 0; L.force = 0; PH.phare.azimut = -2.2; document.body.classList.add('ph-noir'); });
  function ouverture(dt) { if (ouvre === null) return; ouvre += dt; L.force = PH.lisse(1.0, 3.4, ouvre); if (ouvre > 4.5) document.body.classList.remove('ph-noir'); if (ouvre > 5) { ouvre = null; L.force = 1; } }
  PH.ecouter('pose', () => { if (ouvre !== null) ouvre = Math.max(ouvre, 4.5); });

  /* ---- ce qui se voit suit l'endroit où l'on est ---- */
  let vu = '';
  function suivre() {
    const mer = PH.vue === 'mer', film = PH.film && PH.film.actif, attente = PH.film && PH.film.suspendu;
    const zen = mer && !film && PH.phare.zenith > 0.5, long = PH.phare.remanence >= 7.5;
    const k = [mer, film, attente, zen, long].join();
    if (k === vu) return; vu = k;
    bMer.classList.toggle('ici', mer && !film); bLan.classList.toggle('ici', !mer); bFilm.classList.toggle('ici', !!film);
    bReprendre.hidden = !(attente && !film); bJour.hidden = !zen; bMem.hidden = !mer || !!film; bMem.classList.toggle('actif', long); bMem.setAttribute('aria-pressed', long);
    ui.classList.toggle('lanterne', !mer);
  }
  PH.ecouter('pas', (dt) => { ouverture(dt); suivre(); });

  /* ---- la mer : un toucher pendant le film rend la main ---- */
  const merDoigt = PH.vues.mer.doigt;
  PH.vues.mer.doigt = (type, x, y, id) => { if (type === 'pose') { PH.dire('pose'); if (PH.film && PH.film.actif) { PH.film.rendreLaMain(); return; } } merDoigt.call(PH.vues.mer, type, x, y, id); };
  /* la pièce ôtée dans la lanterne : la passe s'est ouverte, on redescend en mer */
  const pieceSortie = () => { const v = PH.vues.lanterne; return !!(v && v.etat && v.etat.piece && v.etat.piece.sortie); };
  let passeFaite = false;
  PH.ecouter('part', (vers) => { if (vers === 'mer') return; U.mot(''); });
  PH.ecouter('mer', () => {
    if (PH.film && PH.film.demande) return;
    if (pieceSortie() && !passeFaite && !(PH.phare.zenith > 0.9 && PH.phare.remanence >= 7.5)) { rallumer(); if (!PH.guide.actif) PH.guide.commencer(); U.mot('La passe est ouverte. Pose un doigt sur l’eau et attends : le bateau vient à la lumière.', 7); }
    else if (!pieceSortie() && PH.guide.actif) PH.guide.arreter();
  });
  PH.ecouter('empreinte', () => { if (!pieceSortie()) { passeFaite = false; if (PH.guide.actif) PH.guide.arreter(); PH.guide.auLarge(); } });
  PH.ecouter('abri', () => { passeFaite = true; U.mot('À l’abri.', 4); });
  PH.ecouter('heurt', () => { if (PH.guide.heurts < 3) U.mot('La roche. Attends qu’il recule.', 2.5); });
  PH.ecouter('passe-commence', () => { PH.lumiere.force = 1; ouvre = null; document.body.classList.remove('ph-noir'); document.body.classList.add('ph-passe'); });
  PH.ecouter('passe-finie', () => document.body.classList.remove('ph-passe'));

  PH.ecouter('pret', suivre);
})();
}
