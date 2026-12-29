/* Le feu · les menus communs (../menu). Les réglages et le moteur restent dans feu-page.js (window.FEU_PAGE).
   Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const P = window.FEU_PAGE, MENU = window.MENU;
  if (!P || !MENU) return;
  const { m, r, regler, SP, OUT, dire } = P;
  MENU.icone('fe-souffle', '<path d="M3 9h11a3 3 0 1 0-3-3"/><path d="M3 13h15a3 3 0 1 1-3 3"/><path d="M3 17h7"/>');
  MENU.icone('fe-eau', '<path d="M12 3.5c3.2 4.2 5.5 7.3 5.5 10.2a5.5 5.5 0 0 1-11 0c0-2.9 2.3-6 5.5-10.2z"/><path d="M9.3 14.5a2.8 2.8 0 0 0 2.4 2.6"/>');
  MENU.icone('fe-essence', '<path d="M6 6.5h8l3 3V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 6 20z"/><path d="M8 6.5V4.5h4v2"/><path d="M11.5 17c-1.6-.8-1.8-2.6-.2-4.6.3 1.3 1.8 1.7 1.6 3.1-.1.8-.6 1.3-1.4 1.5z"/>');
  MENU.icone('fe-petard', '<rect x="6" y="9" width="9" height="11" rx="1.2"/><path d="M10.5 9c0-2 1-3.5 3-4.5"/><path d="M15.5 3.2l.5 1.3M18.5 4.2l-1 1M19 7h-1.4"/>');
  MENU.icone('fe-sels', '<path d="M7 4.5l3.5 2v4L7 12.5l-3.5-2v-4z"/><path d="M16.5 9.5l3.5 2v4l-3.5 2-3.5-2v-4z"/><path d="M9 14.5l3 1.7v3.4l-3 1.7-3-1.7v-3.4z"/>');
  MENU.icone('fe-lycopode', '<circle cx="8" cy="8" r="1.3"/><circle cx="13.5" cy="6.5" r="1"/><circle cx="16.5" cy="11" r="1.4"/><circle cx="10.5" cy="12.5" r="1"/><circle cx="7" cy="16" r="1.2"/><circle cx="13" cy="17" r="1.5"/><circle cx="18" cy="17.5" r=".9"/>');
  MENU.icone('fe-comete', '<circle cx="16.5" cy="7.5" r="2.6"/><path d="M14.5 9.5 4 20M13 8.5 6 12M15.5 10.5 12 17.5"/>');
  MENU.icone('fe-buches', '<rect x="3" y="9.5" width="16" height="5.5" rx="2.75"/><ellipse cx="19" cy="12.25" rx="2" ry="2.75"/><path d="M7 11.2h5M9 13.4h5"/>');
  MENU.icone('fe-micro', '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3"/>');

  const foyer = () => r.scene === 'foyer';
  const outil = (id, nom) => ({ id, nom, icone: 'fe-' + id, type: 'outil', lire: () => r.outil === id, ecrire: () => { regler({ outil: id }); dire(OUT[id], 2600); } });
  const nomSel = (k) => { const s = SP.SELS[k]; return s ? s.sym + ' · ' + s.nom : '★ · tous les sels'; };
  const bas = () => {
    const l = [outil('souffle', 'Souffler'), outil('eau', 'Eau'), outil('essence', 'Essence'), outil('petard', 'Pétard'), outil('sels', 'Sels'),
      outil('lycopode', 'Lycopode'), outil('comete', 'Comète')];
    if (foyer()) l.push(outil('buches', 'Bûches'));
    if (r.outil === 'souffle') l.push({ id: 'micro', nom: 'Au micro', icone: 'fe-micro', type: 'bascule', lire: () => P.micActif(), ecrire: () => P.micro() });
    if (r.outil === 'sels') l.push({ id: 'sel', nom: 'Quel sel', icone: 'fe-sels', type: 'choix', choix: SP.ORDRE.concat(['tous']).map((k) => ({ id: k, nom: nomSel(k) })), lire: () => r.sel,
      ecrire: (k) => { const s = SP.SELS[k]; regler({ sel: k }); dire(s ? s.nom[0].toUpperCase() + s.nom.slice(1) + ' (' + s.formule + ') : ' + s.raie : 'Tous les sels à la fois : un éventail de couleurs', 2600); } });
    if (r.outil === 'buches' && foyer()) l.push({ id: 'bois', nom: 'Le bois', icone: 'plus', type: 'groupe', elements: [
      { id: 'buche', nom: 'Une bûche de plus', icone: 'plus', type: 'action', faire: () => m.ajouterBuche() },
      { id: 'reinit', nom: 'Revenir aux trois bûches', icone: 'recommencer', type: 'action', faire: () => m.reinitBuches() }] });
    return l;
  };

  const intensite = (v) => (v < 0.3 ? 'braise' : v < 0.55 ? 'calme' : v < 0.8 ? 'vif' : 'flambée');
  const tirage = (v) => { const a = Math.abs(v); return (a < 0.12 ? 'calme' : a < 0.4 ? 'brise' : a < 0.75 ? 'vent' : 'tempête') + (a < 0.12 ? '' : v < 0 ? ' ←' : ' →'); };
  const gravite = (g) => (g < 0.03 ? 'apesanteur' : Math.abs(g - 1) < 0.03 ? '1 g' : Math.abs(g - 0.17) < 0.03 ? 'Lune' : Math.abs(g - 0.38) < 0.03 ? 'Mars' : g.toFixed(2).replace('.', ',') + ' g');
  const oxygene = (v) => String(v).replace('.', ',') + ' %' + (Math.abs(v - 21) < 0.3 ? ' air' : v < 15 ? ' étouffé' : v > 28 ? ' riche' : '');
  const curseur = (id, nom, icone, cle, min, max, pas, texte, plus) => Object.assign({ id, nom, icone, type: 'curseur', min, max, pas, texte, lire: () => +r[cle], ecrire: (v) => regler({ [cle]: v }) }, plus);
  const bascule = (id, nom, icone, cle, plus) => Object.assign({ id, nom, icone, type: 'bascule', lire: () => !!r[cle], ecrire: () => regler({ [cle]: !r[cle] }) }, plus);

  function notice(h) {
    const d = document.createElement('div'), p = document.createElement('p');
    p.className = 'note'; p.textContent = P.SCENES[r.scene].note; d.appendChild(p);
    for (const x of document.getElementById('notes').children) if (x.textContent.trim()) d.appendChild(x.cloneNode(true));
    h.appendChild(d);
  }

  let secondes = 0, ici = r.scene;
  setInterval(() => { if (document.hidden) return; if (r.scene !== ici) { ici = r.scene; secondes = 0; } else if (!P.enPause()) secondes++; }, 1000);

  const titre = document.querySelector('.titre'), bulle = document.getElementById('bulle');
  const N = P.menu = MENU.creer({
    module: 'feu', nom: 'Le feu', icone: 'fe-essence',
    peau: { matiere: 'verre', accent: '#ffad5c', fond: '#1a100d', trait: '#f4eadf' },
    vue: { photo: () => m.photo(), oeil: (cache) => { titre.hidden = bulle.hidden = cache; } },
    son: { muet: { lire: () => !P.sonActif(), ecrire: (v) => P.majSon(!v) } },
    temps: { pause: { lire: () => P.enPause(), ecrire: (v) => P.pause(v) }, chrono: () => secondes },
    reglages: [
      curseur('intensite', 'Feu', 'fe-essence', 'intensite', 0.15, 1, 0.01, intensite),
      curseur('tirage', 'Tirage', 'fe-souffle', 'tirage', -1, 1, 0.02, tirage),
      bascule('auto', 'Le feu s’entretient seul', 'fe-buches', 'auto', { visible: foyer }),
      curseur('gravite', 'Gravité', 'fe-comete', 'gravite', 0, 2.5, 0.05, gravite, { visible: () => r.scene !== 'boule' }),
      curseur('oxygene', 'Oxygène', 'fe-souffle', 'oxygene', 12, 35, 0.5, oxygene),
      curseur('halo', 'Halo', 'soleil', 'halo', 0, 2, 0.05, (v) => Math.round(v * 100) + ' %'),
      bascule('fumee', 'Fumée', 'fe-souffle', 'fumee'),
      bascule('etincelles', 'Étincelles', 'fe-comete', 'etincelles'),
      { id: 'calcul', nom: 'Calcul', icone: 'calculer', type: 'choix', choix: [{ id: 'auto', nom: 'auto' }, { id: 'legere', nom: 'léger' }, { id: 'normale', nom: 'normal' }, { id: 'haute', nom: 'fin' }],
        lire: () => (m.etat.qualiteAuto ? 'auto' : (m.etat.qualite || r.qualite)), ecrire: (v) => regler({ qualite: v }) },
      { id: 'rallumer', nom: 'Rallumer', icone: 'recommencer', type: 'action', faire: () => P.rallumer() }
    ],
    gauche: [{ id: 'notice', nom: 'Notice', icone: 'aide', type: 'feuille', titre: 'Notice', contenu: notice }],
    bas,
    scene: () => r.scene, aller: (id) => { N.fermerFeuille(); regler({ scene: id }); }
  });
  P.quandChange = () => N.rafraichir();
})();
