/* L'Herbier de l'infini — fr-livre.js : le livre des spécimens vivants. Une page = une planche bleue avec, pour chaque
   motif, son moteur, ses règles et sa place. Toucher un motif rouvre son monde ; au retour, la page est intacte. */
(function (g) {
  'use strict';
  const H = g.HERB;

  function demonstration() {
    const e = H.cyano.EXEMPLES(), P = H.cyano.pose;
    const page = (titre, notes, graine, poses) => Object.assign(H.cyano.planche(titre), { notes, graine, poses, id: 'demo' + graine });
    return [
      page('La fougère et ses filles', 'Chaque foliole est la plante entière, en plus petit.', 11, [P(e[0], 0.47, 0.5, 0.92, -0.1)]),
      page('Deux mondes de Julia', 'Un seul nombre les sépare.', 23, [P(e[1], 0.38, 0.32, 0.62, 0.4), P(e[3], 0.6, 0.68, 0.7, -0.3)]),
      page('Plis et dentelles', 'Un trait recommencé.', 37, [P(e[2], 0.5, 0.33, 0.66, 0), P(e[4], 0.5, 0.72, 0.7, 0.12)])
    ];
  }
  const lire = () => H.stock.lire('livre', null) || demonstration();
  const ecrire = (l) => H.stock.ecrire('livre', l);
  const miniatures = new Map();

  H.livre = {
    pages: lire,
    ranger(p) {
      const l = lire(), i = l.findIndex((q) => q.id === p.id);
      if (i >= 0) l[i] = p; else l.push(p);
      miniatures.delete(p.id);
      ecrire(l);
    }
  };

  /* un fichier importé est une donnée reçue : on ne garde que des champs attendus, bornés */
  function relire(texte) {
    const d = JSON.parse(texte);
    if (!d || d.format !== 'herbier-livre' || !Array.isArray(d.pages)) throw new Error('format');
    const nb = (v, a, b, def) => (Number.isFinite(+v) ? H.borne(+v, a, b) : def);
    return d.pages.slice(0, 80).map((p) => Object.assign(H.cyano.planche(String(p.titre || 'Sans titre').slice(0, 60)), {
      id: String(p.id || Math.random()).slice(0, 40), date: String(p.date || '').slice(0, 10), notes: String(p.notes || '').slice(0, 400),
      pose: nb(p.pose, 0, 1, 0.6), fond: ['bleu', 'nuit', 'viré'].includes(p.fond) ? p.fond : 'bleu', graine: nb(p.graine, 0, 2e9, 1) | 0,
      poses: (Array.isArray(p.poses) ? p.poses : []).slice(0, 12).filter((q) => q && q.spec && H.ateliers.trouver(q.spec.moteur)).map((q) => ({
        spec: { moteur: q.spec.moteur, nom: String(q.spec.nom || '').slice(0, 60), etat: q.spec.etat || {} },
        x: nb(q.x, 0, 1, 0.5), y: nb(q.y, 0, 1, 0.5), l: nb(q.l, 0.08, 1.8, 0.5), a: nb(q.a, -100, 100, 0), o: nb(q.o, 0.1, 1, 1)
      }))
    }));
  }

  function monter(ctx, initial) {
    let pages = lire(), n = H.borne(initial && initial.page != null ? initial.page : 0, 0, Math.max(0, pages.length - 1));
    const livre = H.h('div', { class: 'livre' });
    ctx.scene.append(livre);
    ctx.scene.classList.add('table');
    let attente = 0;

    function image(p, l) {
      const c = H.h('canvas', { width: l, height: Math.round(l * 4 / 3) });
      const cle = p.id;
      const poser = () => {
        let m = miniatures.get(cle);
        if (!m || m.width < l) { m = H.h('canvas', { width: l, height: Math.round(l * 4 / 3) }); H.cyano.tirer(p, m, 420); miniatures.set(cle, m); }
        c.getContext('2d').drawImage(m, 0, 0, c.width, c.height);
      };
      attente = setTimeout(poser, 30);
      return c;
    }

    function tourner(d) {
      const m = n + d;
      if (m < 0 || m >= pages.length) return ctx.toast(d > 0 ? 'C’est la dernière page' : 'C’est la première page');
      n = m; ctx.son('papier'); montrer(d);
    }
    function montrer(sens) {
      livre.textContent = '';
      const p = pages[n];
      if (!p) { livre.append(H.h('p', { class: 'vide' }, 'Le livre est vide. Tire une planche bleue et relie-la.')); ctx.note(''); return; }
      const W = Math.max(180, Math.min(ctx.scene.clientWidth - 40, (ctx.scene.clientHeight - 120) * 3 / 4));
      const dessin = image(p, Math.round(W * Math.min(2, g.devicePixelRatio || 1)));
      dessin.style.width = W + 'px';
      const feuillet = H.h('div', { class: 'feuillet' + (sens ? (sens > 0 ? ' entre-droite' : ' entre-gauche') : '') },
        dessin,
        H.h('div', { class: 'legende' }, H.h('b', null, p.titre), H.h('span', null, p.date), p.notes ? H.h('p', null, p.notes) : null));
      livre.append(feuillet);
      let x0 = 0, y0 = 0;
      dessin.style.touchAction = 'pan-y';
      dessin.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
      dessin.addEventListener('pointerup', (e) => {
        const dx = e.clientX - x0;
        if (Math.abs(dx) > 50) return tourner(dx < 0 ? 1 : -1);
        if (Math.hypot(dx, e.clientY - y0) > 12) return;
        const r = dessin.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        const q = [...p.poses].reverse().find((q) => {
          const l = q.l * r.width, ux = x - q.x * r.width, uy = y - q.y * r.height, c = Math.cos(-q.a), s = Math.sin(-q.a);
          return Math.abs(c * ux - s * uy) < l * 0.42 && Math.abs(s * ux + c * uy) < l * 0.42;
        });
        if (q) ctx.ouvrir(q.spec.moteur, q.spec.etat, { nom: 'la page', id: 'livre', etat: { page: n } });
      });
      ctx.note('Page ' + (n + 1) + ' sur ' + pages.length + '. Glisse pour tourner, touche un motif pour rejoindre son monde.');
    }

    function sommaire() {
      const grille = H.h('div', { class: 'vignettes pages' });
      pages.forEach((p, i) => grille.append(H.h('button', { class: 'vignette', onclick: () => { n = i; ctx.fermerFeuille(); montrer(0); } }, image(p, 150), H.h('span', null, p.titre))));
      return grille;
    }
    function fiche() {
      const p = pages[n], corps = H.h('div', null);
      if (p) {
        const sauver = () => { ecrire(pages); montrer(0); };
        corps.append(
          H.h('label', { class: 'ligne' }, 'Titre', H.h('input', { type: 'text', value: p.titre, maxlength: 60, onchange: (e) => { p.titre = e.target.value || 'Sans titre'; sauver(); } })),
          H.h('label', { class: 'ligne' }, 'Date', H.h('input', { type: 'date', value: p.date, onchange: (e) => { p.date = e.target.value; sauver(); } })),
          H.h('label', { class: 'ligne' }, 'Notes', H.h('input', { type: 'text', value: p.notes, maxlength: 400, onchange: (e) => { p.notes = e.target.value; sauver(); } })),
          H.h('div', { class: 'rang' },
            H.h('button', { onclick: () => { if (n > 0) { [pages[n - 1], pages[n]] = [pages[n], pages[n - 1]]; n--; sauver(); } } }, 'Avancer la page'),
            H.h('button', { onclick: () => { if (n < pages.length - 1) { [pages[n + 1], pages[n]] = [pages[n], pages[n + 1]]; n++; sauver(); } } }, 'Reculer la page'),
            H.h('button', { onclick: () => { const q = H.copie(p); q.id = H.cyano.planche().id; q.titre += ' (bis)'; pages.splice(n + 1, 0, q); n++; sauver(); ctx.toast('Page dupliquée'); } }, 'Dupliquer'),
            H.h('button', { onclick: (e) => { const b = e.target; if (b.dataset.sur) { pages.splice(n, 1); n = Math.max(0, n - 1); ecrire(pages); ctx.fermerFeuille(); montrer(0); } else { b.dataset.sur = 1; b.textContent = 'Toucher encore pour arracher'; } } }, 'Arracher la page'),
            H.h('button', { onclick: () => { ctx.fermerFeuille(); ctx.ouvrir('cyano', { planche: p }, { nom: 'le livre', id: 'livre', etat: { page: n } }); } }, 'Retravailler à l’établi')));
      }
      const fichier = H.h('input', { type: 'file', accept: '.json,application/json', class: 'cache', onchange: (e) => {
        const f = e.target.files[0];
        if (!f || f.size > 2e6) return;
        f.text().then((t) => { const neuves = relire(t); const ids = new Set(pages.map((p) => p.id)); pages = pages.concat(neuves.filter((p) => !ids.has(p.id))); ecrire(pages); ctx.toast(neuves.length + ' pages lues'); ctx.fermerFeuille(); montrer(0); })
          .catch(() => ctx.toast('Ce fichier n’est pas un cahier de l’herbier'));
      } });
      corps.append(H.h('h3', null, 'Le cahier de données'), H.h('div', { class: 'rang' },
        H.h('button', { onclick: () => ctx.exporter(JSON.stringify({ format: 'herbier-livre', version: 1, pages }, null, 1), 'herbier-cahier.json') }, 'Exporter le cahier'),
        H.h('button', { onclick: () => fichier.click() }, 'Importer'), fichier));
      return corps;
    }

    ctx.outils([
      { nom: '‹ Page', faire: () => tourner(-1) },
      { nom: 'Sommaire', faire: () => ctx.feuille('Toutes les pages', sommaire()) },
      { nom: 'Page ›', faire: () => tourner(1) },
      { nom: 'Fiche', faire: () => ctx.feuille('Cette page', fiche()) },
      { nom: 'Image', faire: () => { const p = pages[n]; if (!p) return; const c = document.createElement('canvas'); c.width = 1500; c.height = 2000; H.cyano.tirer(p, c, 900); ctx.exporter(c, 'planche.png'); } }
    ]);
    montrer(0);
    return {
      demonter() { clearTimeout(attente); ctx.scene.classList.remove('table'); },
      etat: () => ({ page: n })
    };
  }
  H.ateliers.inscrire({ id: 'livre', nom: 'Le livre', sous: 'tes planches', monter });
})(window);
