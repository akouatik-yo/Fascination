/* Fracas · le tiroir à munitions (et à armes) : tout en grand, avec le portrait, le nom, le caractère et la réserve ;
   le creuset en tête montre ce que donnerait chaque mélange avant de le faire. FC.tiroir(J) → { ouvrir(), fermer(), ouvert() } */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  const el = (balise, classe, texte, parent) => { const e = document.createElement(balise); if (classe) e.className = classe; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  const portraits = new Map();
  function peindre(cv, id) {
    let p = portraits.get(id);
    if (p === undefined) { try { p = FC.atelierVignette ? FC.atelierVignette(id) : null; } catch (e) { p = null; } portraits.set(id, p); }
    const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
    if (p) {   // la photo est recadrée sur ce qu'elle montre
      const d = p.getContext('2d').getImageData(0, 0, p.width, p.height).data; let x0 = p.width, x1 = 0, y0 = p.height, y1 = 0;
      for (let j = 0; j < p.height; j++) for (let i = 0; i < p.width; i++) if (d[(j * p.width + i) * 4 + 3]) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
      const c = Math.max(x1 - x0, y1 - y0, 8) + 6; x.drawImage(p, (x0 + x1 - c) / 2, (y0 + y1 - c) / 2, c, c, 0, 0, cv.width, cv.height);
    }
  }
  FC.portrait = function (id, taille, parent) { const c = el('canvas', 'fc-portrait-mu', null, parent); c.width = c.height = taille || 144; peindre(c, id); return c; };

  FC.tiroir = function (J) {
    let voile = null, file = [];
    const info = (id) => (J.niveau && J.niveau.mode === 'armageddon' ? FC.armes[id] : FC.munition(id)) || { nom: id };
    const ligne = (mu) => mu.texte || mu.effet || mu.caractere || '';
    const reste = (id) => ((J.m.stock || {})[id] || 0) - J.M.berceaux.filter((x) => x === id).length;
    function fermer() { if (voile) { voile.remove(); voile = null; file = []; } }
    /* les portraits arrivent un par image : le tiroir s'ouvre tout de suite */
    function developper() { const t = file.shift(); if (!t || !voile) return; if (t.cv.isConnected) peindre(t.cv, t.id); requestAnimationFrame(developper); }
    function portrait(parent, id) { const c = el('canvas', 'fc-portrait-mu', null, parent); c.width = c.height = 144; if (portraits.has(id)) peindre(c, id); else file.push({ cv: c, id }); return c; }
    function remplir(liste) {
      const armes = J.niveau.mode === 'armageddon';
      const haut = liste.scrollTop; liste.textContent = '';
      if (!armes) creusetVue(liste);
      const grille = el('div', 'fc-tir-grille', null, liste);
      const ids = armes ? J.armesDuNiveau() : Object.keys(J.m.stock).filter((id) => J.m.stock[id] > 0 || (J.niveau.munitions || {})[id] != null);
      for (const id of ids) {
        const mu = info(id), n = armes ? Infinity : reste(id);
        const carte = el('div', 'fc-tir-carte' + (J.M.charge === id || J.M.arme === id ? ' fc-ici' : '') + (n > 0 ? '' : ' fc-vide'), null, grille);
        const b = el('button', 'fc-tir-choix', null, carte); b.type = 'button';
        portrait(b, armes ? 'arme:' + id : id);
        const t = el('span', 'fc-tir-texte', null, b); el('b', null, mu.nom, t); el('small', null, ligne(mu), t);
        el('em', null, n === Infinity ? '∞' : '×' + Math.max(0, n), b);
        b.onclick = () => { if (!(n > 0)) return; if (J.choisirMunition(id)) fermer(); };
        if (!armes && ids.length + J.M.berceaux.filter(Boolean).length > 1) {
          const c = el('button', 'fc-tir-fondre', 'au creuset', carte); c.type = 'button'; c.disabled = !(n > 0);
          c.onclick = () => { const i = J.M.berceaux[0] ? 1 : 0; const B = J.M.berceaux.slice(); B[i] = id; J.M.creuset(B[0], B[1]); FC.son.commande('pose', { i }); remplir(liste); liste.scrollTop = 0; };
        }
      }
      liste.scrollTop = Math.min(liste.scrollTop || haut, haut);
      developper();
    }
    function creusetVue(liste) {
      const [a, b] = J.M.berceaux; if (!a && !b) return;
      const boite = el('div', 'fc-tir-creuset', null, liste);
      const rang = el('div', 'fc-tir-rang', null, boite);
      [a, b].forEach((id, i) => {
        const s = el('button', 'fc-tir-godet' + (id ? '' : ' fc-libre'), null, rang); s.type = 'button';
        if (id) { portrait(s, id); el('small', null, info(id).nom, s); s.onclick = () => { const B = J.M.berceaux.slice(); B[i] = null; J.M.creuset(B[0], B[1]); remplir(liste); }; } else el('small', null, 'choisis-en une deuxième', s);
        if (!i) el('i', null, '+', rang);
      });
      if (a && b) {
        const id = FC.fusion(a, b); el('i', null, '=', rang);
        const r = el('div', 'fc-tir-godet', null, rang);
        if (id) { portrait(r, id); el('small', null, info(id).nom, r); } else el('small', null, 'rien de bon', r);
        el('p', null, id ? ligne(info(id)) || info(id).effet : (FC.fusionRatee(a, b) || 'Elles refusent de se mélanger.'), boite);
        const f = el('button', 'fc-btn fc-large fc-fort', 'Fondre !', boite); f.type = 'button'; f.disabled = !id;
        f.onclick = () => { fermer(); J.M.creuset(null, null); J.fusionner(a, b); };
      } else {
        // ce que l'on obtiendrait avec chacune des autres
        const un = a || b, vus = el('div', 'fc-tir-recettes', null, boite);
        for (const x of Object.keys(J.m.stock)) { if (!(reste(x) > 0)) continue; const id = FC.fusion(un, x); if (!id) continue; const p = el('button', null, null, vus); p.type = 'button'; portrait(p, id); el('small', null, info(x).nom + ' → ' + info(id).nom, p); p.onclick = () => { const B = J.M.berceaux.slice(); B[B[0] ? 1 : 0] = x; J.M.creuset(B[0], B[1]); remplir(liste); }; }
      }
    }
    function ouvrir() {
      if (voile) { fermer(); return; }
      if (!J.m) return;
      voile = el('div', 'fc-tir-voile', null, document.body);
      /* le tiroir s'ouvre au lever du doigt posé sur la machine : le « click » que le navigateur fabrique ensuite pour ce même toucher
         tombait sur ce qui vient d'apparaître (une carte, ✕, « au creuset »). Seul compte un click dont le toucher a commencé ici. */
      let pose = false;
      voile.addEventListener('pointerdown', (e) => { pose = true; if (e.target === voile) fermer(); }, true);
      voile.addEventListener('click', (e) => { if (!pose && e.detail) { e.stopPropagation(); e.preventDefault(); } }, true);
      const t = el('div', 'fc-tiroir', null, voile);
      const tete = el('header', null, null, t); el('h2', null, J.niveau.mode === 'armageddon' ? 'L’arsenal' : 'Les munitions', tete);
      const x = el('button', 'fc-btn', '✕', tete); x.type = 'button'; x.setAttribute('aria-label', 'Fermer'); x.onclick = fermer;
      remplir(el('div', 'fc-tir-liste', null, t));
    }
    return { ouvrir, fermer, ouvert: () => !!voile };
  };
})(typeof window !== 'undefined' ? window : globalThis);
