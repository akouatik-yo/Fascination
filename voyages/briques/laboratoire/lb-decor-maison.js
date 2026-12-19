/* Voyages — À la maison : une table de cuisine, des objets du quotidien. Photo de fond si elle existe, sinon cuisine dessinée. */
(function () {
  'use strict';
  window.LB.decors.maison = {
    nom: 'À la maison', fond: 'fond-maison', paillasse: 'paillasse-fou', couleur: '#e8dcc6', paillasseCouleur: '#b08a5a', paillasseTeinte: 'rgba(255,225,170,.38)',
    banc: 0.66, bancP: 0.7, imgBanc: 0.7, cx: 0.5, hotte: null, accessoires: [], depart: [],
    fondDessin: function (g, L) { // mur crème carrelé, fenêtre, plan de travail
      var gr = g.createLinearGradient(0, 0, 0, L.yb); gr.addColorStop(0, '#efe6d2'); gr.addColorStop(1, '#d9cbb0'); g.fillStyle = gr; g.fillRect(0, 0, L.w, L.yb);
      g.strokeStyle = 'rgba(120,100,70,.18)'; g.lineWidth = 1; var c = Math.max(34, L.w / 14); for (var x = 0; x < L.w; x += c) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, L.yb); g.stroke(); } for (var y = L.yb; y > 0; y -= c) { g.beginPath(); g.moveTo(0, y); g.lineTo(L.w, y); g.stroke(); }
      var wx = L.w * 0.62, wy = L.yb * 0.12, ww = L.w * 0.3, wh = L.yb * 0.5; var sk = g.createLinearGradient(0, wy, 0, wy + wh); sk.addColorStop(0, '#bfe0f5'); sk.addColorStop(1, '#f4f9fc'); g.fillStyle = sk; g.fillRect(wx, wy, ww, wh); g.strokeStyle = '#f6f2ea'; g.lineWidth = 8; g.strokeRect(wx, wy, ww, wh); g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.moveTo(wx, wy + wh / 2); g.lineTo(wx + ww, wy + wh / 2); g.stroke();
      var gl = g.createLinearGradient(wx, wy, wx + ww, wy + wh); gl.addColorStop(0, 'rgba(255,255,255,.35)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#6a8a4a'; g.beginPath(); g.ellipse(L.w * 0.1, L.yb - 24, 22, 30, 0, 0, 7); g.fill(); g.fillStyle = '#b5683f'; g.fillRect(L.w * 0.1 - 22, L.yb - 14, 44, 14);
    }
  };
})();
