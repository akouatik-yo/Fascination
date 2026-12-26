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
  const PREPARER = 60, MONTRER = 120, ENTIER = 200, OUBLI = 60;
  return {
    PREPARER, MONTRER, ENTIER, OUBLI,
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
        v.loin = 0;
        if (!v.demande) { v.demande = true; m.preparer(); }
      } else if (v.demande && (v.loin += etat.dt) > OUBLI) {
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
    toutOublier() { for (const [id, v] of vus) if (v.demande) moteurs.get(id)?.oublier(); vus.clear(); },
  };
})();
