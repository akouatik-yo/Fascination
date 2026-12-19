/* Voyages — Laboratoire du savant fou : voûte de briques, tuyaux, bobine, alambic géant, lueurs qui vacillent. */
(function () {
  'use strict';
  function lueur(g, x, y, r, c, a) { var gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c.replace('A', a)); gr.addColorStop(1, c.replace('A', 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  window.LB.decors.fou = {
    nom: 'Le labo du savant fou', fond: 'fond-fou', paillasse: 'paillasse-fou', couleur: '#0c0a10', paillasseCouleur: '#2a1d12',
    banc: 0.72, bancP: 0.72, imgBanc: 0.74, cx: 0.5,
    hotte: null,
    accessoires: [
      { img: 'decor/alambic-geant', x: 0.1, sol: true, h: 0.4 }
    ],
    depart: [{ type: 'agitateur-fou', x: 0.3, prof: 0.1 }, { type: 'bunsen-fou', x: 0.56, prof: 0.1 }, { type: 'balance', x: 0.75, prof: 0.1 }, { type: 'bobine-tesla', x: 0.93, prof: 0.1 }],
    departP: [{ type: 'agitateur-fou', x: 0.3, prof: 0.05 }, { type: 'bunsen-fou', x: 0.62, prof: 0.05 }, { type: 'bobine-tesla', x: 0.9, prof: 0.05 }],
    ambiance: function (g, L, t) { var f = 0.55 + 0.25 * Math.sin(t * 2.3) + 0.15 * Math.sin(t * 7.1); g.save(); g.globalCompositeOperation = 'lighter'; lueur(g, L.w * 0.5, L.yb * 0.35, L.w * 0.35, 'rgba(120,255,120,A)', 0.07 * f); lueur(g, L.w * 0.12, L.yb * 0.5, L.w * 0.25, 'rgba(160,90,255,A)', 0.06 * f); g.restore(); }
  };
})();
