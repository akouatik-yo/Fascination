/* Cherche et trouve · ct-demarrage.js : les dessins communs, la mise en route, le retour.
   Adresse : #t=<id> ouvre un tableau, #reprise rouvre le dernier. */
(function (g) {
  'use strict';
  const CT = (g.CT = g.CT || {});
  const svg = (d, extra) => '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '>' + d + '</svg>';
  CT.ICONES = {
    livre: svg('<path d="M24 13c-4-3-9-4-15-3v26c6-1 11 0 15 3 4-3 9-4 15-3V10c-6-1-11 0-15 3z"/><path d="M24 13v26"/>'),
    loupe: svg('<circle cx="21" cy="21" r="12"/><path d="M30 30l10 10" stroke-width="5"/>'),
    son: svg('<path d="M9 19h7l10-8v26l-10-8H9z"/><path d="M32 18c3 3 3 9 0 12M37 13c6 6 6 16 0 22"/>'),
    muet: svg('<path d="M9 19h7l10-8v26l-10-8H9z"/><path d="M33 19l10 10M43 19L33 29"/>'),
    gauche: svg('<path d="M29 12L17 24l12 12"/>', ' stroke-width="4"'),
    droite: svg('<path d="M19 12l12 12-12 12"/>', ' stroke-width="4"'),
    embleme: '<svg viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="60" cy="60" r="54"/><circle cx="60" cy="60" r="48" stroke-dasharray="1 7"/><circle cx="53" cy="52" r="24"/><circle cx="53" cy="52" r="19" stroke-width="1.2"/><path d="M71 70l20 20" stroke-width="7"/><path d="M38 52c6-10 24-10 30 0-6 10-24 10-30 0z"/><circle cx="53" cy="52" r="5" fill="currentColor"/></svg>',
  };
  /* des grains de poussière dans la lumière : la page au repos n'est jamais tout à fait immobile (animation de feuille de style, presque gratuite) */
  CT.poussieres = (hote, n) => {
    const c = document.createElement('div'); c.className = 'poussieres';
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'), r = (k) => ((Math.sin((i + 1) * k) * 43758.5453) % 1 + 1) % 1;
      p.style.cssText = 'left:' + (r(12.9) * 100).toFixed(1) + '%;top:' + (r(78.2) * 100).toFixed(1) + '%;animation-duration:' + (13 + r(3.1) * 17).toFixed(1) + 's;animation-delay:' + (-r(9.7) * 20).toFixed(1) + 's;transform:scale(' + (0.5 + r(5.3)).toFixed(2) + ')';
      c.appendChild(p);
    }
    hote.appendChild(c);
  };

  CT.demarrer = async function () {
    const M = CT.memoire; M.lire();
    CT.son.muet = !!M.d.muet;
    const vignettes = CT.tableaux().flatMap((t) => (t.mini ? [t.mini, t.vig] : [t.vig]));
    g.VOYAGES_PREPARE = { scene: 'livre', fait: 0, total: vignettes.length + 1 };
    CT.livre.construire(); CT.ecran.construire();

    /* le retour d'Android et la languette de la boutique : d'abord le tableau, puis le module */
    g.voyagesBack = () => CT.ecran.retour();
    g.addEventListener('keydown', (e) => { if (CT.ecran.ouvert()) CT.ecran.touche(e.key); else if (e.key === 'ArrowLeft') CT.livre.aller(CT.livre.double - 1); else if (e.key === 'ArrowRight') CT.livre.aller(CT.livre.double + 1); });
    let t = 0;
    g.addEventListener('resize', () => { CT.ecran.redimensionner(); clearTimeout(t); t = setTimeout(() => CT.livre.redimensionner(), 120); });
    // un doigt ne compte comme « geste » pour le navigateur qu'au moment où il se lève
    for (const ev of ['pointerup', 'keydown']) document.addEventListener(ev, () => CT.son.eveiller(), { capture: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) M.ecrire(); });
    document.addEventListener('contextmenu', (e) => e.preventDefault());

    const h = g.location.hash, direct = /^#t=([\w-]+)/.exec(h);
    const reprise = h === '#reprise' && M.d.dernier && CT.tableau(M.d.dernier);
    CT.livre.montrer(!direct && !reprise);
    if (direct && CT.tableau(direct[1])) CT.ecran.ouvrir(direct[1]); else if (reprise) CT.ecran.ouvrir(M.d.dernier);

    /* les vignettes se décodent sans bloquer ; la préparation annoncée est la vraie */
    let fait = 1;
    const annonce = () => { fait++; if (g.VOYAGES_PREPARE && g.VOYAGES_PREPARE.scene === 'livre') g.VOYAGES_PREPARE = fait > vignettes.length ? null : { scene: 'livre', fait, total: vignettes.length + 1 }; };
    if (!vignettes.length) g.VOYAGES_PREPARE = null;
    for (const src of vignettes) {
      const im = new Image(); let une = false; const fin = () => { if (!une) { une = true; annonce(); } };
      im.onload = im.onerror = fin; setTimeout(fin, 8000); im.src = src;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
