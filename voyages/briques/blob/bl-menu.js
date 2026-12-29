/* Le Blob · les menus communs (../menu). La coquille (bl-coquille.js) tient les scènes, les outils et la bascule ; ici on les
   présente. Tableau « ancien → nouveau » : NOTES.md. */
(function (g) {
  'use strict';
  const BL = g.BL, MENU = g.MENU;
  if (!BL || !MENU) return;
  BL.brancherMenus = function () {
    const C = BL.coquille, H = C.hote;
    const dedans = (s) => String(s).replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    for (const k of ['main', 'avoine', 'sel', 'lampe', 'ciseaux', 'gomme', 'couleur', 'objets', 'cracher', 'loupe']) MENU.icone('bl-' + k, dedans(BL.icones[k]));
    MENU.icone('bl-gelee', '<path d="M3 18c-1-7 3-12 9-12s10 5 9 12c-.3 1.5-2 1.500-3 1.500H6c-1 0-2.7 0-3-1.500zM7 12c1-2 2.500-3 4-3"/>');
    MENU.icone('bl-vrai', '<path d="M12 21v-9M12 12C8 11 5 9 4 5M12 12c4-1 7-3 8-7M12 16c-3 0-5 1-7 3M12 8c-1-2-1-4 0-5"/>');

    /* les boutons des scènes : un nom court, un identifiant stable */
    const COURT = {
      'Lui donner un objet': ['objet', 'Un objet'], 'Qu’il recrache !': ['cracher', 'Recrache !'], 'Suivre une veine à la loupe': ['veine', 'La loupe'],
      'Dédale suivant': ['suivant-dedale', 'Dédale suivant'], 'Lâcher le blob': ['lacher-blob', 'Lâcher'], 'Dessine le tien': ['dessine', 'Dessiner'], 'Effacer la dernière cloison': ['effacer', 'Effacer'],
      'Recommencer': ['recommencer', 'Recommencer'], 'Montrer le plus court chemin': ['court', 'Plus court'], 'Avance rapide': ['rapide', 'Accélérer'],
      'Prendre l’autorail': ['autorail', 'Autorail'], 'Suivre le train, ou le voir de haut': ['suivre', 'Suivre'], 'Descendre du train': ['descendre', 'Descendre'], 'Poser la gare Périgord': ['gare', 'Ma gare'],
      'Comparer au vrai réseau': ['comparer', 'Comparer'], 'Réseau déjà prêt': ['pret', 'Déjà prêt'], 'Repartir de Paris': ['paris', 'Repartir'], 'Tout le bourg': ['bourg', 'Tout le bourg']
    };
    const ids = {};
    const bouton = (b) => {
      const [id, nom] = COURT[b.nom] || [b.nom.toLowerCase().replace(/[^a-z0-9]+/g, '-'), b.nom];
      let ic = 'bl-' + b.icone;
      if (!BL.icones[b.icone]) ic = 'aide'; else if (b.icone === 'recommencer') ic = 'recommencer';
      else if (!ids[ic]) { ids[ic] = 1; MENU.icone(ic, dedans(BL.icones[b.icone])); }
      if (String(b.icone).indexOf('<') === 0) { ic = 'bl-s-' + id; MENU.icone(ic, dedans(b.icone)); }
      return { id, nom, icone: ic, type: 'action', faire: () => { C.son.jouer('clic', { gain: 0.2 }); b.f(); N.rafraichir(); }, actif: () => !!(b.oui && b.oui()) };
    };
    const vrai = () => { const s = C.s(); return !!(s && s.v && s.v.aspect() === 'vrai'); };
    const seance = () => !!(BL.seance && !BL.seance.fini && document.querySelector('.cn'));
    const OUTIL = { main: 'La main', avoine: 'L’avoine', sel: 'Le sel', lampe: 'La lampe', ciseaux: 'Ciseaux', gomme: 'La gomme' };
    function bas() {
      const s = C.s();
      if (!s || seance()) return [];
      const l = [];
      if (s.v) l.push({ id: 'vrai', nom: () => (vrai() ? 'Gélatine' : 'Vrai blob'), icone: () => (vrai() ? 'bl-gelee' : 'bl-vrai'), type: 'action', faire: () => { C.bascule(); N.rafraichir(); } });
      for (const id of C.outils()) l.push({ id, nom: OUTIL[id], icone: 'bl-' + id, type: 'outil', lire: () => C.outil() === id, ecrire: () => { C.son.jouer('clic', { gain: 0.2 }); C.choisir(id, true); } });
      const plus = (s.boutons || []).filter((b) => b.nom !== 'Le carnet' && (!b.si || b.si())).map(bouton).sort((a, b) => (b.id === 'dessine') - (a.id === 'dessine'));
      if (s.v && !vrai()) plus.push({ id: 'couleur', nom: 'Parfum', icone: 'bl-couleur', type: 'choix', lire: () => H.reglages.couleur, ecrire: (k) => C.couleur(k), choix: () => Object.entries(BL.GELS).map(([id, q]) => ({ id, nom: q.nom })) });
      if (l.length + plus.length <= 9) return l.concat(plus);
      const n = Math.max(0, 8 - l.length);
      return l.concat(plus.slice(0, n), { id: 'autres', nom: 'Plus', icone: 'plus', type: 'groupe', elements: plus.slice(n) });
    }

    /* les panneaux des scènes (objets, carnet, comparaison) deviennent des feuilles, qui restent quand on touche la scène */
    let ouverte = false;
    H.panneau = (e) => {
      if (!e) { if (ouverte) N.fermerFeuille(); return; }
      const h2 = e.querySelector('h2'), boite = document.createElement('div');
      boite.className = 'bl-pan'; boite.appendChild(e);
      N.feuille({ id: 'bl-pan', titre: h2 ? h2.textContent : 'Le blob', cote: 'droite', contenu: boite, fermer: () => { ouverte = false; } });
      ouverte = true;
    };

    function aller(id) {
      N.fermerFeuille();
      if (id === 'cinema') { if (BL.rejouerSeance) BL.rejouerSeance(); }
      else if (id !== C.scene()) C.aller(id);
      N.rafraichir();
    }
    const scene = () => (seance() ? 'cinema' : C.scene());

    let secondes = 0, ici = null;
    setInterval(() => { if (document.hidden) return; const s = C.scene(); if (s !== ici) { ici = s; secondes = 0; } else if (!C.pause()) secondes++; if (N && (N.ouvert.bas || N.ouvert.haut)) N.rafraichir(); }, 1000);

    const leCarnet = () => { const s = C.s(); return s && (s.boutons || []).find((b) => b.nom === 'Le carnet'); };
    let N = null;
    N = MENU.creer({
      module: 'blob', nom: 'Le Blob', icone: 'bl-vrai',
      peau: { matiere: 'verre', accent: '#ffb0c9', fond: '#24120c', trait: '#fbeddc' },
      vue: {
        recentrer: { visible: () => !!(C.s() && C.s().v && C.s().v.retour), faire: () => C.s().v.retour(0.8) },
        photo: () => { const s = C.s(); if (s) s.dessiner(); return C.toile; },
        oeil: (cache) => { for (const e of document.querySelectorAll('.bl-mot, .bl-titre')) e.style.visibility = cache ? 'hidden' : ''; }
      },
      son: { muet: { lire: () => !C.son.actif(), ecrire: (v) => { C.son.allumer(!v).then(() => N.rafraichir()); } } },
      temps: {
        pause: { lire: () => C.pause(), ecrire: (v) => C.pause(v) },
        vitesse: { visible: () => !!(C.s() && C.s().v), choix: [{ id: 0.35, nom: 'Au ralenti' }, { id: 1, nom: 'À son allure' }, { id: 2.6, nom: 'Pressé' }], lire: () => C.vitesse(), ecrire: (v) => C.vitesse(v) },
        chrono: () => secondes
      },
      gauche: [{ id: 'carnet', nom: 'Carnet', icone: 'carnet', type: 'action', visible: () => !!leCarnet() && !seance(), faire: () => leCarnet().f() }], bas, scene, aller
    });
    C.surChange(() => N.rafraichir());
    N.rafraichir();
  };
})(typeof window !== 'undefined' ? window : globalThis);
