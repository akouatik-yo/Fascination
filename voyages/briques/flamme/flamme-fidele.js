/* Voyages · flamme — version FIDÈLE : le moteur du Feu lui-même (src/ : feu-spectre.js, feu-glsl.js, feu-moteur.js, feu-repli.js, feu-images.js, copies exactes),
   mêmes nuanceurs (fluide « stable fluids », combustion, suie en corps noir, halo à pyramide, étincelles), mêmes réglages, mêmes scènes (Foyer, Front de feu, Boule de feu).
   Charger dans l'ordre : src/feu-spectre.js, src/feu-glsl.js, src/feu-repli.js, src/feu-images.js, src/feu-moteur.js, puis flamme-fidele.js (la licence de psrdnoise est dans src/).
   const F = FLAMME_F.creer(hote, { scene: 'foyer' | 'front' | 'boule', intensite: .65, tirage: .06, qualite: 'normale', sel: 'cu', teinte: 'cu' | null });
   F.teinter('cu' | 'k' | 'sr' | 'b' | 'na' | 'li' | null)   la flamme se teinte comme un test de flamme (le sel est lancé dans le foyer, puis renouvelé tant qu'il est demandé)
   F.regler({ intensite, tirage, halo, fumee, etincelles, gravite, oxygene, qualite })   F.inst (l'instance FEU : pointeur, photo, mesurer, etat…)   F.detruire()
   FLAMME_F.SELS : couleurs des sels calculées par le Feu depuis leurs raies (nom, formule, css). */
(function (g) {
  'use strict';
  function creer(hote, o) {
    o = o || {}; const inst = g.FEU.creer(hote, Object.assign({ scene: 'foyer', outil: 'souffle', son: null, auto: true }, o)); let sel = null, minuteur = 0;
    const lancerSel = () => { if (!sel) return; const W = hote.clientWidth || innerWidth, H = hote.clientHeight || innerHeight; inst.regler({ outil: 'sels', sel }); inst.pointeur('bas', W * 0.5, H * 0.62); inst.pointeur('haut', W * 0.5, H * 0.62); inst.regler({ outil: 'souffle' }); };
    const F = {
      inst, teinter(s) { sel = s; clearInterval(minuteur); if (s) { lancerSel(); minuteur = setInterval(lancerSel, 2600); } }, regler: (r) => inst.regler(r), detruire() { clearInterval(minuteur); inst.detruire(); }
    };
    if (o.teinte) F.teinter(o.teinte);
    return F;
  }
  g.FLAMME_F = { creer, get SELS() { return g.FEU_SPECTRE.SELS; } };
})(typeof window !== 'undefined' ? window : globalThis);
