/* L'Orchestre impossible · les menus communs (../menu). La coquille donne ses commandes (a) ; ici on les range. Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const LU = window.LU = window.LU || {};
  LU.menu = function (a) {
    const MENU = window.MENU; if (!MENU) return;
    const NOTES = ['do', 'do♯', 'ré', 'mi♭', 'mi', 'fa', 'fa♯', 'sol', 'la♭', 'la', 'si♭', 'si'];
    const GAMMES = { majeure: 'Majeure', mineure: 'Mineure', pentatonique: 'Pentatonique', dorienne: 'Dorienne', hirajoshi: 'Hirajōshi', tons: 'Par tons' };
    const agir = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);
    const ton = () => (typeof LU.gamme.tonique === 'number' ? ((LU.gamme.tonique % 12) + 12) % 12 : Math.max(0, NOTES.indexOf(LU.gamme.tonique)));
    const justes = { id: 'justes', nom: 'Notes justes', icone: 'coche', type: 'bascule', lire: () => !LU.gamme.libre, ecrire: (v) => { a.appliquer({ libre: !v }); a.annoncer(v ? 'Toujours juste.' : 'Libre : tu chasses la note.'); } };
    MENU.icone('lu-chaise', 'M7 3v10M17 3v10M7 6h10M6 13h12v3H6zM7.500 16L6.500 21M16.500 16l1 5');
    MENU.icone('lu-note', '<path d="M9 18V5l10-2v13"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>');

    const concert = () => (a.enConcert() ? (a.concert(), N.rafraichir()) : N.feuille({ id: 'concert', titre: 'Petit concert', cote: 'gauche', contenu: (h) => {
      const p = document.createElement('p'); p.textContent = 'Touche l’instrument d’un musicien pendant qu’il joue : il te laisse la place.'; h.appendChild(p);
      const d = document.createElement('div'); h.appendChild(d);
      N.lister(LU.partitions.map((q) => agir('morceau-' + q.cle, q.titre, 'lu-note', () => { N.fermerFeuille(); a.concert(q.cle); }, { note: q.dit })), d);
    } }));

    const capteur = (k, nom, icone) => ({ id: 'capteur-' + k, nom, icone, type: 'bascule', visible: () => a.capteurs().includes(k), lire: () => LU.capteurs.etat[k] === 'actif', ecrire: () => a.capteur(k) });
    const bas = () => {
      const dedans = a.vue() !== 'atelier';
      return [
        agir('atelier', 'Atelier', 'annuler', () => a.revenir(), { visible: () => dedans }),
        agir('demo', 'Écoute-le', 'lecture', () => a.demo(), { visible: () => dedans && a.aDemo() }),
        agir('chaises', () => a.texteChaises(), 'lu-chaise', () => a.chaises(), { visible: a.petit, actif: () => a.etatChaises() !== 'vide' }),
        justes,
        capteur('mouvement', 'Pencher', 'reprendre'), capteur('micro', 'Micro', 'son'), capteur('camera', 'Caméra', 'camera'),
        { id: 'disque', nom: 'Disque', icone: 'recentrer', type: 'bascule', visible: () => dedans && a.aDisque(), lire: () => !a.plie(), ecrire: () => a.replier() },
        agir('silence', 'Silence', 'muet', () => a.silence())];
    };

    /* la vraie manette : X, Y, LB, RB et RT jouent cinq notes de la gamme ; les chaises les retiennent comme des gestes */
    const note = (nom, degre) => ({ nom, faire: () => a.note(degre) });
    let penche = false;
    const manette = () => {
      if (a.vue() === 'atelier') return {};
      const m = { X: note('Note 1', 0), Y: note('Note 2', 1), LB: note('Note 3', 2), RB: note('Note 4', 3), RT: note('Note 5', 4) };
      if (a.capteurs().includes('mouvement')) m.stickD = { nom: 'Pencher', bouger: (x, y) => { const oui = Math.hypot(x, y) > 0.05; if (oui || penche) LU.capteurs.simuler('pente', oui ? { x, y: -y } : null); penche = oui; } };
      if (a.capteurs().includes('micro')) m.LT = { nom: 'Souffler', tenir: (v) => a.souffle(v), lacher: () => a.souffle(0) };
      return m;
    };

    /* La Rouleuse de billes : la manette virtuelle place la pièce choisie */
    const R = () => (a.vue() === 'rouleuse' && a.instance() ? a.instance().atelier : null);
    if (window.MANETTE && MANETTE.atelier) MANETTE.atelier({
      id: 'rouleuse', nom: 'La Rouleuse de billes',
      actif: () => !!R(),
      eviter: ['.lu-petit'],
      choisie: () => (R() ? R().choisie() : null),
      axes: { gd: true, prof: false, hb: true, rot: 'z', taille: [0.5, 2] }, pas: { move: 0.1, fin: 0.02, rot: 5, taille: 0.1 }, vitesse: 1.2,
      bouger: (v) => (R() ? R().bouger(v) : false),
      repere: () => ({ droite: [1, 0], fond: [0, -1] }),
      projeter: (x, y) => { const p = R() && R().ecran(x, y); return p ? [p.x, p.y] : null; },
      valider: () => R() && R().valider(), copier: () => R() && R().copier(), jeter: () => R() && R().jeter(), voisine: (s) => R() && R().voisine(s)
    });

    let muet = false, volume = 1;
    const N = MENU.creer({
      module: 'lutherie', nom: 'L’Orchestre impossible', icone: 'lu-note',
      peau: { matiere: 'bois', accent: '#ffd27a', fond: '#2a1509', trait: '#f6e7c8' },
      vue: { photo: () => a.photo(), oeil: (cache) => document.querySelector('.lu').classList.toggle('lu-nu', cache) },
      son: { muet: { lire: () => muet, ecrire: (v) => { if (v === muet) return; if (v) volume = LU.son.volume ? LU.son.volume() : 1; muet = v; if (LU.son.volume) LU.son.volume(v ? 0 : volume); } } },
      reglages: [
        { id: 'tonique', nom: () => 'Tonique : ' + NOTES[ton()], icone: 'lu-note', type: 'choix', choix: NOTES.map((n, i) => ({ id: i, nom: n })), lire: ton, ecrire: (v) => a.appliquer({ tonique: typeof LU.gamme.tonique === 'number' ? v : NOTES[v] }) },
        { id: 'gamme', nom: 'Gamme', icone: 'intervalle', type: 'choix', choix: () => Object.keys(GAMMES).filter((n) => !LU.gamme.NOMS || LU.gamme.NOMS[n]).map((id) => ({ id, nom: GAMMES[id] })), lire: () => LU.gamme.nom, ecrire: (v) => a.appliquer({ nom: v }) },
        agir('a-plat', 'Cette position = à plat', 'horizon', () => { LU.capteurs.calibrer(); a.annoncer('Noté : c’est ton repos.'); })
      ],
      gauche: [agir('concert', () => (a.enConcert() ? 'Arrêter' : 'Petit concert'), 'spectacle', concert, { actif: () => a.enConcert() })],
      bas, manette,
      scene: () => (a.vue() === 'atelier' ? '' : a.vue()),
      aller: (id) => { N.fermerFeuille(); a.aller(id); }
    });
    /* le juge de l'image suit le réglage général « beauté / économie » */
    const qualite = (v) => a.qualite(v.qualite === 'eco' ? 'eco' : 'auto');
    MENU.sur('general', qualite); qualite(MENU.general.lire());
    return N;
  };
})();
