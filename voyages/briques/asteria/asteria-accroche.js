/* Astéria — accroche des astres vus de près.
   Un astre détaillé s'offre par GLOBE.offrir(id, moteur) ; la scène du système demande GLOBE.suivre(id, etat) à chaque image.
   moteur = {
     preparer()      : lance les calculs et les décodages en fond, par tranches ; ne rend rien, ne bloque jamais ;
     pret            : booléen (accesseur admis) ;
     dessiner(etat)  : met à jour et montre l'astre ; etat.fondu va de 0 (version lointaine seule) à 1 (version proche seule) ;
     cacher()        : l'astre n'est plus regardé (rien à calculer) ;
     oublier()       : rend la mémoire graphique ;
     hauteur(dir)    : facultatif, altitude affichée (en rayons) dans la direction locale dir, pour que la caméra n'entre pas dans le relief ;
     objet           : THREE.Object3D à placer sous l'astre, en rayons (1 = rayon affiché de l'astre)
   }
   etat = { cam, centre, rayon, rotation (quaternion du corps), soleil (direction, repère monde), date, pxRayon, dt, qualite, reduit } */
const GLOBE = (() => {
  const moteurs = new Map(), vus = new Map();
  // seuils en pixels, réglés sur la hauteur de l'écran (échelle) : à la distance où une touche nous pose, le détail est entier
  let PREPARER = 60, MONTRER = 95, ENTIER = 130;
  const OUBLI = 60;
  return {
    get PREPARER() { return PREPARER; }, get MONTRER() { return MONTRER; }, get ENTIER() { return ENTIER; }, OUBLI,
    echelle(h) { PREPARER = Math.max(34, h * 0.09); MONTRER = Math.max(46, h * 0.145); ENTIER = Math.max(66, h * 0.2); },
    offrir(id, moteur) { moteurs.set(id, moteur); },
    de(id) { return moteurs.get(id) || null; },
    liste() { return [...moteurs.keys()]; },
    /* rend le fondu (0 à 1) : la scène efface d'autant la version lointaine */
    suivre(id, etat) {
      const m = moteurs.get(id);
      if (!m) return 0;
      let v = vus.get(id);
      if (!v) vus.set(id, (v = { demande: false, loin: 0, fondu: 0, visible: false }));
      if (etat.pxRayon >= PREPARER) {
        v.loin = 0; v.garde = false;
        if (!v.demande) this.preparer(id);
      } else if (v.demande && !v.garde && (v.loin += etat.dt) > OUBLI) {
        m.oublier(); v.demande = false; v.loin = 0; v.fondu = 0; v.visible = false;
        return 0;
      }
      const but = v.demande && m.pret ? Math.min(1, Math.max(0, (etat.pxRayon - MONTRER) / (ENTIER - MONTRER))) : 0;
      /* jamais de saut : le fondu met au moins une demi-seconde, même si l'astre est prêt tard */
      const pas = etat.dt * 2;
      v.fondu += Math.min(pas, Math.max(-pas, but - v.fondu));
      if (v.fondu > 0.001) { v.visible = true; etat.fondu = v.fondu; m.dessiner(etat); }
      else if (v.visible) { v.visible = false; m.cacher(); }
      return v.fondu;
    },
    /* Prépare un astre d'avance (la Terre, une fois l'ouverture passée) : gardé jusqu'à ce qu'un autre grand terrain soit demandé. */
    avance(id) {
      if (!moteurs.has(id) || vus.get(id)?.demande) return;
      this.preparer(id); vus.get(id).garde = true;
    },
    /* Un seul grand terrain en mémoire graphique (reconnu à `metres`), ou deux : la Terre et la Lune. */
    preparer(id) {
      const m = moteurs.get(id);
      let v = vus.get(id);
      if (!v) vus.set(id, (v = { demande: false, loin: 0, fondu: 0, visible: false }));
      if (m.metres) for (const [autre, a] of vus)
        if (autre !== id && a.demande && moteurs.get(autre)?.metres && !(/^(earth|moon)$/.test(id) && /^(earth|moon)$/.test(autre))) this.oublier(autre);
      v.demande = true; v.loin = 0; m.preparer();
    },
    oublier(id) {
      const v = vus.get(id);
      if (!v?.demande) return;
      const m = moteurs.get(id);
      if (v.visible) m.cacher();
      m.oublier(); Object.assign(v, { demande: false, garde: false, loin: 0, fondu: 0, visible: false });
    },
    // un astre inventé qu'on ne reverra pas (la Fabrique change de système)
    retirer(id) { this.oublier(id); vus.delete(id); moteurs.delete(id); },
    toutOublier() { for (const [id, v] of vus) if (v.demande) moteurs.get(id)?.oublier(); vus.clear(); },
  };
})();
