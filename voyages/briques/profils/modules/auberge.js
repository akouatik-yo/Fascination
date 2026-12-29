/* Profils · la liste de L'Auberge des témoins incompatibles */
(function () {
  'use strict';
  const CLE = 'auberge:carnet';
  const lireIci = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#3a241c"/><path d="M14 30h68M14 66h68" stroke="#f3e3b8" stroke-width="5"/><path d="M28 16l-14 14 14 14M68 16l14 14-14 14M14 52l14 14-14 14M82 52L68 66l14 14" fill="none" stroke="#d3a243" stroke-width="5"/></svg>');
  const PIECES = [['voyageurs', 'Les deux voyageurs', 'Regarde par l’œilleton, puis ailleurs'], ['masque', 'Le masque', 'Un visage de plâtre, à contourner'], ['photographe', 'Le photographe', 'Fais un pas de côté'], ['miroir', 'La table aux miroirs', 'Une tache sur la table, une image dans le miroir'], ['escalier', 'L’escalier', 'Regarde-le d’un autre endroit'], ['silhouettes', 'Les silhouettes', 'Treize lanternes en mouvement'], ['oubli', 'La galerie qui oublie', 'Un rideau passe'], ['atelier', 'L’atelier des mirages', 'Fabrique un tour, ou relève un défi']];
  const TABLEAUX = [['echiquier', 'L’échiquier à la chandelle'], ['derive', 'La roseraie qui tourne'], ['cafe', 'La façade du café'], ['ebbinghaus', 'Les deux tablées'], ['white', 'Les lunes aux volets'], ['mullerlyer', 'Les deux angles'], ['pinna', 'Le cadran qui s’approche'], ['contraste', 'Les deux voisins'], ['kanizsa', 'Les trois lunes'], ['ponzo', 'Le couloir des chambres'], ['pieds', 'Les savates de l’aubergiste'], ['cornsweet', 'La marche de pierre'], ['etoffes', 'Le ruban de la mercière'], ['poggendorff', 'La corde et la cheminée'], ['barbier', 'La lucarne du barbier'], ['munker', 'Les oranges sous le store'], ['hering', 'La verrière aux deux cordons'], ['respire', 'La lanterne qui respire'], ['troxler', 'Les feux follets'], ['zollner', 'Les épis du soir'], ['ouchi', 'Le hublot'], ['remanence', 'Le bouquet fantôme'], ['cage', 'La cage à deux façades'], ['toupie', 'La grande toupie'], ['girouette', 'La girouette indécise']];

  function releve(S, lire) {
    const c = lire(CLE);
    if (Array.isArray(c) && c.length) { S.vu('tour'); S.vu('atelier'); if (c.length >= 3) S.medaille('faussaire'); }
  }

  PF.module('auberge', {
    nom: 'L’Auberge des témoins incompatibles',
    decouvertes: [
      ...PIECES.map(([id, nom, indice]) => ({ id, nom, groupe: 'Les chambres', indice, poids: 1 })),
      { id: 'tour', nom: 'Mon tour à moi', groupe: 'Les chambres', indice: 'À l’atelier, garde un tour au carnet', poids: 1 },
      { id: 'bal', nom: 'Le bal des apparences', groupe: 'Les chambres', indice: 'Au vestibule, on peut se laisser conduire', poids: 1 },
      ...TABLEAUX.map(([id, nom]) => ({ id: 'g-' + id, nom, groupe: 'La galerie', indice: 'Dans la galerie, devant un tableau, touche « Révéler »', poids: 1 }))
    ],
    medailles: [
      { id: 'mefiant', nom: 'On ne me la fait pas', texte: 'Cinq témoins confondus. L’aubergiste change ses serrures.' },
      { id: 'faussaire', nom: 'Faussaire assermenté', texte: 'Trois tours de son invention au carnet.' },
      { id: 'reflexion', nom: 'C’est tout réfléchi', texte: 'A pris le crayon pour le miroir. Le miroir a répondu de travers.', secret: true },
      { id: 'vertige', nom: 'Toujours en haut', texte: 'A compris que l’escalier ne mène nulle part, et l’a remercié quand même.', secret: true }
    ],
    records: [],
    deja(S, lire) { releve(S, lire); },
    async creations(lire) {
      return (lire(CLE) || []).map((t, i) => ({ cle: 'tour:' + i, nom: t.nom || 'Tour ' + (i + 1), genre: 'objet', vignette, date: 0 }));
    },
    suivre(S) {
      releve(S, lireIci);
      S.stock(CLE, () => releve(S, lireIci));
      const percer = (id) => { S.vu(id); if (S.compter('perce-' + id) === 1 && S.compter('perces') >= 5) S.medaille('mefiant'); };
      const percees = new Set();
      let demande = String(S.demande || '');
      S.chaque(900, () => {
        const A = window.__au; if (!A) return;
        if (demande) {
          /* à l'atelier, puis le tour demandé, dès que la pièce est montée */
          const tour = (lireIci(CLE) || [])[+demande.split(':')[1]]; demande = ''; S.fini();
          const poser = (n) => { try { if (location.hash === '#atelier' && A.instance && A.instance.restaurer) A.instance.restaurer(tour); else if (n < 20) setTimeout(() => poser(n + 1), 700); } catch (e) { /* à l'atelier */ } };
          try { A.aller('atelier'); if (tour) poser(0); } catch (e) { /* au vestibule */ }
          return;
        }
        let i; try { i = A.instance; } catch (e) { return; }
        /* pendant le bal, c'est lui qui révèle : on ne compte que la soirée */
        if (document.body.classList.contains('au-en-bal')) { S.vu('bal'); return; }
        if (!i) return;
        const e = i.etat ? i.etat() : null, banc = (e && e.banc) || location.hash.slice(1);
        if (banc === 'miroir' && i.actions && i.actions().some((a) => a.id === 'fini')) S.medaille('reflexion');
        /* l'atelier n'a ni « Révéler » ni légende : c'est un défi prouvé (ou un tour gardé, vu par releve) qui le coche */
        const perce = (banc === 'atelier' && e && e.preuve) || (i.revele && i.revele()) || (i.legende && i.legende());
        if (!perce) return;
        const id = banc === 'galerie' ? (e && e.id && 'g-' + e.id) : PIECES.some((p) => p[0] === banc) ? banc : null;
        if (!id || percees.has(id)) return;
        percees.add(id); percer(id);
        if (banc === 'escalier') S.medaille('vertige');
      });
    }
  });
})();
