/* Voyages · atlas — fiches illustrées et liste filtrable (format commun d'Abysses, Arachnofolies, Fourmilière). Global ATLAS. Voir NOTES.md. */
(function (g) {
  'use strict';
  const PREUVES = {
    doc: { nom: 'documenté', texte: 'Ce que dit cette fiche s’appuie sur des observations et des études publiées.' },
    int: { nom: 'interprété', texte: 'Le phénomène est réel, mais la scène le montre librement (durées, échelle, simplifications).' },
    ima: { nom: 'imaginaire', texte: 'Cette rencontre n’existe pas dans la nature : elle est imaginée pour le plaisir de la comparaison.' }
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const para = (t) => String(t || '').split(/\n\n+/).map((p) => '<p>' + esc(p) + '</p>').join('');
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  // La planche d'une fiche : une image (url), un canvas, ou une fonction (canvas, largeur, hauteur, fiche) qui dessine.
  function monterPlanche(f, cadre, w, h) {
    const p = f.planche; cadre.innerHTML = ''; if (!p) return;
    if (typeof p === 'string') { const i = new Image(); i.alt = f.nom; i.loading = 'lazy'; i.decoding = 'async'; i.src = p; cadre.appendChild(i); return; }
    if (p instanceof HTMLElement) { cadre.appendChild(p); return; }
    if (typeof p === 'function') { const c = el('canvas'); const d = Math.min(2, g.devicePixelRatio || 1); c.width = Math.round(w * d); c.height = Math.round(h * d); cadre.appendChild(c); try { p(c, c.width, c.height, f); } catch (e) { console.error(e); } }
  }

  function creer(o) {
    const E = o.ecrin; if (!E) throw new Error('ATLAS.creer : l’option « ecrin » est nécessaire (feuille d’interface).');
    const lib = Object.assign({ taille: 'Taille', ou: 'Où' }, o.libelles || {});   // les deux faits par défaut peuvent être renommés (« Durée », « Matériel »…)
    const fiches = o.fiches || [], refs = o.refs || {}, groupes = o.groupes || [...new Set(fiches.map((f) => f.groupe).filter(Boolean))];
    const etat = { filtre: '', q: '', courant: null };
    const A = {};
    function liste(filtre) {
      if (filtre !== undefined) etat.filtre = filtre;
      const racine = el('div', 'atl'); const r = el('input', 'atl-recherche'); r.type = 'search'; r.placeholder = o.recherche || 'Chercher…'; r.value = etat.q; r.setAttribute('aria-label', 'Chercher dans l’atlas'); racine.appendChild(r);
      const fl = el('div', 'atl-filtres'); racine.appendChild(fl); const gr = el('div', 'atl-grille'); racine.appendChild(gr);
      const defs = [['', 'Tout']].concat(groupes.map((x) => [x, x]));
      defs.forEach(([v, nom]) => { const b = el('button', '', esc(nom)); b.type = 'button'; b.setAttribute('aria-pressed', String(etat.filtre === v)); b.onclick = () => { etat.filtre = v; [...fl.children].forEach((c, i) => c.setAttribute('aria-pressed', String(defs[i][0] === v))); remplir(); }; fl.appendChild(b); });
      function remplir() {
        gr.innerHTML = ''; const q = norm(etat.q); let n = 0;
        fiches.forEach((f) => {
          if (etat.filtre && f.groupe !== etat.filtre) return;
          if (q && !norm([f.nom, f.latin, f.groupe, f.texte].join(' ')).includes(q)) return; n++;
          const b = el('button', 'atl-carte'); b.type = 'button'; const cadre = el('div'); b.appendChild(cadre);
          b.insertAdjacentHTML('beforeend', '<span><b>' + esc(f.nom) + '</b>' + (f.latin ? '<i>' + esc(f.latin) + '</i>' : '') + '</span>');
          const vignette = f.vignette || f.planche; monterPlanche({ nom: f.nom, planche: vignette }, cadre, 240, 180); const m = cadre.firstChild; if (m) { m.style.cssText = 'width:100%;aspect-ratio:4/3;object-fit:cover;display:block'; }
          b.onclick = () => fiche(f.id); gr.appendChild(b);
        });
        if (!n) gr.appendChild(el('p', 'atl-vide', 'Rien ne correspond. Essaie un autre mot.'));
      }
      r.addEventListener('input', () => { etat.q = r.value; remplir(); }); remplir();
      E.feuille(o.titre || 'Atlas', racine, { fermer: () => { etat.courant = null; } });
      return racine;
    }
    function fiche(id) {
      const f = fiches.find((x) => x.id === id); if (!f) return;
      const pr = PREUVES[f.preuve] || null;
      const racine = el('div', 'atl'); const pl = el('div', 'atl-planche'); racine.appendChild(pl);
      racine.insertAdjacentHTML('beforeend', '<h3>' + esc(f.nom) + '</h3>' + (f.latin ? '<div class="atl-latin">' + esc(f.latin) + (f.famille ? ' · ' + esc(f.famille) : '') + '</div>' : '') +
        (pr ? '<span class="atl-preuve ' + f.preuve + '">' + esc(pr.nom) + '</span><div class="atl-preuve-texte">' + esc(f.preuveTexte || pr.texte) + '</div>' : '') +
        '<div class="atl-faits">' + (f.taille ? '<span><b>' + esc(lib.taille) + '.</b> ' + esc(f.taille) + '</span>' : '') + (f.ou ? '<span><b>' + esc(lib.ou) + '.</b> ' + esc(f.ou) + '</span>' : '') +
        (f.faits || []).map((x) => '<span><b>' + esc(x[0]) + '.</b> ' + esc(x[1]) + '</span>').join('') + '</div>' + para(f.texte) +
        (f.plus ? '<details><summary>' + esc(o.plusTitre || 'En savoir plus') + '</summary>' + para(f.plus) + '</details>' : ''));
      if (o.complement) { try { o.complement(f, racine); } catch (e) { console.error(e); } }   // ajouts propres au module (alerte, liste, bouton…), placés dans la fiche avant les références
      const rf = (f.refs || []).map((k) => refs[k] ? '<li>' + esc(refs[k]) + '</li>' : '').join('');
      if (rf) racine.insertAdjacentHTML('beforeend', '<details><summary>Références</summary><ul class="atl-refs">' + rf + '</ul></details>');
      const ac = el('div', 'atl-actions'); racine.appendChild(ac);
      const retour = el('button', '', '‹ Atlas'); retour.type = 'button'; retour.onclick = () => liste(); ac.appendChild(retour);
      if (o.voir && (f.scene || o.voirToujours)) { const v = el('button', 'principal', esc(o.voirTexte || 'Voir dans la scène')); v.type = 'button'; v.onclick = () => { E.fermerFeuille(); o.voir(f); }; ac.appendChild(v); }
      E.feuille(f.nom, racine, { fermer: () => { etat.courant = null; } }); etat.courant = id;
      const w = Math.min(600, Math.max(260, (innerWidth || 390) - 36)); monterPlanche(f, pl, w, w * 0.75);
      return racine;
    }
    Object.assign(A, { ouvrir: liste, fiche, fiches, courante: () => etat.courant });
    return A;
  }
  g.ATLAS = { creer, PREUVES };
})(typeof window !== 'undefined' ? window : globalThis);
