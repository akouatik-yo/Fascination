/* Arbre-Monde — am-page.js : l'habillage (presque rien), l'aide du début, le bouton orange des remarques. */
(function () {
  'use strict';
  const AM = window.AM, hote = document.getElementById('arbre'); const el = (c, h = '') => { const d = document.createElement('div'); d.className = c; d.innerHTML = h; hote.appendChild(d); return d; };
  const ouvre = el('ouvre', '<i></i>'), rond = ouvre.firstChild; const ICO = { son: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.4L12 18.5v-13L7.4 9.5z"/><path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>', temps: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.2"/><path d="M12 7.2V12l3.4 2.1"/><path d="M19.4 4.2v3.4H16"/></svg>' };
  AM.ouvrir(hote, { racine: window.AM_RACINE || 'logis/', premiere: (location.hash || '').slice(1), ecran: (k) => rond.style.setProperty('--k', .2 + k * 1.3) }).then((a) => {
    window.ARBRE = a; const oeil = el('oeil'), buee = el('buee'); hote.appendChild(ouvre); const coins = el('coins', `<button class="temps" aria-label="Plus tard">${ICO.temps}</button><button class="son" aria-label="Son">${ICO.son}</button>`);
    coins.querySelector('.son').onclick = (e) => { a.son.ouvrir(); a.son.couper(!a.son.coupe); e.currentTarget.querySelector('.on').style.opacity = a.son.coupe ? 0 : 1; }; coins.querySelector('.temps').onclick = () => { a.son.ouvrir(); a.vie.avancer(); };
    // à côté, une autre fenêtre est éclairée : sa lumière déborde sur l'écorce
    const bords = [-1, 1].map((s) => { const b = el('bord ' + (s < 0 ? 'g' : 'd')); b.onclick = () => a.vers(s); return b; }), borde = () => bords.forEach((b, k) => b.classList.toggle('la', !!a.voisine(k ? 1 : -1))); a.surVoisine = a.surArrivee = borde; borde();
    const aide = el('aide'); let dit = null, t = 0, su = {}; aide.style.opacity = 0;
    a.surImage = (dt) => {
      t += dt; buee.style.opacity = Math.max(0, (a.zoom - 1.35) * .8 * (.75 + .25 * Math.sin(a.vie.P.souffle * .8))).toFixed(3); if (a.i !== su.i0 && su.i0 !== undefined) su.bouge = 1; su.i0 = a.i; const c = a.vie.conseil(); if (c && !su.c) su.c = t; if (!c && su.c) su.c = su.c > 0 ? -1 : su.c;
      const n = a.glisse ? null : t > 3 && t < 9 ? 'Touche deux fois pour coller l’œil à la vitre.' : t > 15 && t < 21 && !a.toc ? 'Un seul petit coup : tu toques. On t’entend.' : t > 26 && t < 32 && !su.bouge && a.complet ? 'Glisse le long de l’écorce : on vit aussi à côté.' : c && su.c > 0 && t - su.c > 5 && t - su.c < 12 ? c : null;
      if (n !== dit) { dit = n; if (n) aide.textContent = n; aide.style.opacity = n ? 1 : 0; }
    };
    a.lancer(); requestAnimationFrame(() => { ouvre.style.opacity = 0; setTimeout(() => ouvre.remove(), 1200); }); window.ARBRE_PRET = true;
    if (window.REMARQUES) window.REMARQUES.installer({ version: 'arbre-monde, preuve 2', ou: () => ({ lieu: 'Arbre-Monde, ' + a.vie.qui, vue: a.vie.acte, heure: Math.floor(a.vie.heure / 60) + ' h ' + String(Math.floor(a.vie.heure % 60)).padStart(2, '0'), zoom: +a.zoom.toFixed(2), x: +a.x.toFixed(3), y: +a.y.toFixed(3), module: 'arbre', cadence: a.cadence.slice(-4), palier: a.palier }), viser: (x, y) => viser(a, x, y), capturer: () => { a.dessiner(); return hote.querySelector('canvas'); }, pause: (oui) => { a.arret = false; a.enPause = oui; }, menu: [] });
  }).catch((e) => { ouvre.innerHTML = '<p style="max-width:80%;text-align:center">L’arbre ne veut pas s’ouvrir ici.<br><small>' + String(e.message || e).split('\n')[0].slice(0, 160).replace(/</g, '') + '</small></p>'; window.ARBRE_ERREUR = String(e.message || e); });
  // ce qui est visé : le plus proche, à l'écran, d'une courte liste d'endroits
  function viser(a, x, y) { const r = hote.getBoundingClientRect(), u = x <= 1 && y <= 1 ? [x * a.sc.w, y * a.sc.h] : [(x - r.left) / r.width * a.sc.w, (y - r.top) / r.height * a.sc.h], L = a.vie.lieux(); let m = null, d0 = 1e9; const ech = a.sc.h / (2 * a.sc.cadre.ky * a.sc.ty); for (const [n, p, ray] of L) { const e = a.sc.versEcran(p), d = Math.hypot(e[0] - u[0], e[1] - u[1]) / (ray * ech / e[2]); if (d < d0) { d0 = d; m = { nom: n, point: p.map((v) => +v.toFixed(2)) }; } } return d0 < 1.15 ? m : { nom: 'le décor du logis', point: null }; }
})();
