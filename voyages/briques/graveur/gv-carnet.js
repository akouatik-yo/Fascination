/* Le Graveur à deux mains · le carnet qui se feuillette. Chaque page garde la machine et ses réglages : le dessin est
   recalculé, à toute taille. Les feuilles de l'atelier (huit œuvres calculées) suivent les tiennes. Global GV.carnet.
   Rangement : brique « coffre » (IndexedDB, export et reprise en fichier). */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const N = () => GV.noyau;
  const ATELIER = [['pendules', 'couronne'], ['compas', 'rosace'], ['pendules', 'losanges'], ['compas', 'soleil'], ['pendules', 'ailes'], ['train', 'train-conques'], ['compas', 'nuit'], ['fils', 'moufle']];
  const MACHINES = { pendules: 'Harmonographe', compas: 'Compas à roues', train: 'Train d’engrenages', fils: 'Table aux deux fils' };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function el(tag, cls, html, attrs) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }

  function decrire(o) {
    const p = o.parametres || {}, fr = N().fr, L = [];
    if (o.machine === 'pendules' && p.f) {
      const a = GV.reglages.lireAccord(p), i = GV.reglages.intervalles.find((x) => x.id === a.id);
      L.push(['Intervalle', i.nom + ' (' + i.p + ':' + i.q + ')'], ['Désaccord', (a.desaccord >= 0 ? '+' : '−') + fr(Math.abs(a.desaccord)) + ' %'], ['Pendules', fr(p.f[0]) + ' et ' + fr(p.f[1]) + ' Hz'], ['Feuille', p.plateau ? 'balancée à ' + fr(p.f[2]) + ' Hz' : 'immobile']);
    } else if (o.machine === 'compas') {
      const g = N().pgcd(p.R, p.r);
      L.push(['Anneau', p.R + ' dents'], ['Roue', p.r + ' dents, ' + (p.dehors ? 'autour' : 'dedans')], ['Se referme en', p.r / g + (p.r / g > 1 ? ' tours' : ' tour')], ['Poses', String((p.passes || [1]).length)]);
    } else if (o.machine === 'train') L.push(['Roues', p.a + ' et ' + p.b + ' dents'], ['Feuille', p.c ? 'entraînée par ' + p.c + ' dents' : 'immobile']);
    else if (o.machine === 'fils' && p.G) L.push(['Guides', Math.round(Math.hypot(p.G[1][0] - p.G[0][0], p.G[1][1] - p.G[0][1])) + ' mm d’écart'], ['Cordes', '1 et ' + fr(p.rapport[1], 1)], ['Geste', p.gestes && p.gestes.length ? Math.round(p.gestes[p.gestes.length - 1].t) + ' s enregistrées' : 'aucun']);
    L.push(['Encre', (N().RENDUS[o.support.rendu] || N().RENDUS.ivoire).nom]);
    return L;
  }

  function creer({ E, ouvrir, son }) {
    const K = globalThis.COFFRE ? COFFRE.creer({ cle: 'graveur', version: 1 }) : null;
    const memoire = [];
    let pages = [], rang = 0, ouvertOui = false, glPhoto = null;
    const fond = el('div', 'gv-carnet', '', { role: 'dialog', 'aria-label': 'Carnet', hidden: '' });
    const tete = el('header', '', '<h2>Carnet de l’atelier</h2>');
    const bImporter = el('button', 'e-bouton', 'Importer', { type: 'button' }), bFermer = el('button', 'e-rond', ECRIN.ICONES.fermer, { type: 'button', 'aria-label': 'Fermer le carnet' });
    const fichier = el('input', '', null, { type: 'file', accept: '.json,application/json', hidden: '' });
    tete.append(bImporter, bFermer, fichier);
    const livre = el('div', 'gv-livre');
    const pied = el('footer', '', '');
    const bAvant = el('button', 'e-bouton', '‹ Page', { type: 'button', 'aria-label': 'Page précédente' }), compte = el('span', '', ''), bApres = el('button', 'e-bouton', 'Page ›', { type: 'button', 'aria-label': 'Page suivante' });
    pied.append(bAvant, compte, bApres);
    fond.append(tete, livre, pied); E.racine.appendChild(fond);

    async function charger() {
      let miennes = [];
      if (K) {
        const L = await K.liste();
        for (const r of L.filter((x) => x.id !== 'auto').sort((a, b) => b.cree - a.cree)) miennes.push({ type: 'mienne', id: r.id, nom: r.nom, vignette: r.vignette, date: r.cree });
      } else miennes = memoire.slice();
      const atelier = ATELIER.map(([m, id]) => ({ type: 'atelier', machine: m, preset: id }));
      pages = miennes.concat(atelier);
    }
    async function oeuvreDe(page) {
      if (page.oeuvre) return page.oeuvre;
      if (page.type === 'atelier') { const r = GV.reglages.trouver(page.machine, page.preset); page.oeuvre = GV.reglages.oeuvre(page.machine, r); page.oeuvre.nom = r.nom; page.phrase = r.phrase; }
      else { const c = await K.lire(page.id); page.oeuvre = N().deballer(c.donnees.oeuvre); page.oeuvre.nom = c.nom; }
      if (!page.oeuvre.points.length) N().recalculer(page.oeuvre);
      return page.oeuvre;
    }

    /* une page : la feuille à gauche (ou en haut), son histoire à droite (ou en bas) */
    function composer(page) {
      const d = el('article', 'gv-page');
      const image = el('div', 'gv-planche'), texte = el('div', 'gv-notice'); d.append(image, texte);
      if (page.vignette) { const i = el('img', '', null, { alt: '', src: page.vignette }); image.appendChild(i); }
      oeuvreDe(page).then((o) => {
        if (!d.isConnected) return;
        const t = Math.min(900, Math.round(Math.max(image.clientWidth, 320) * Math.min(2, devicePixelRatio || 1)));
        const cv = N().vignette(o, t); image.textContent = ''; image.appendChild(cv);
        texte.textContent = '';
        const titre = el(page.type === 'mienne' ? 'input' : 'h3', 'gv-titre', page.type === 'mienne' ? null : esc(o.nom));
        if (page.type === 'mienne') { titre.value = o.nom; titre.setAttribute('aria-label', 'Nom de la feuille'); titre.addEventListener('change', async () => { o.nom = page.nom = titre.value.trim() || o.nom; if (K) await K.renommer(page.id, o.nom); }); }
        texte.appendChild(titre);
        texte.appendChild(el('p', 'gv-origine', esc(MACHINES[o.machine] || o.machine) + ' · ' + (page.type === 'atelier' ? 'feuille de l’atelier' : new Date(page.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }))));
        if (page.phrase) texte.appendChild(el('p', 'gv-phrase', esc(page.phrase)));
        texte.appendChild(el('dl', '', decrire(o).map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('')));
        const b = (nom, f, cls) => { const x = el('button', 'e-bouton' + (cls ? ' ' + cls : ''), nom, { type: 'button' }); x.addEventListener('click', () => f(o, page)); return x; };
        const a = el('div', 'gv-actions'); texte.appendChild(a);
        a.append(b('Reprendre sur la machine', (o) => partir(o, 'reprendre'), 'principal'), b('Variante', (o) => partir(o, 'variante')), b('Graver', (o) => partir(o, 'graver')));
        const s = el('div', 'gv-actions sorties'); texte.appendChild(s);
        s.append(el('span', '', 'Emporter :'), b('Image', photo), b('Trait (SVG)', (o) => exporter(N().svg(o), nomFichier(o) + '.svg', 'image/svg+xml')), b('Données', donnees));
        if (page.type === 'mienne') { let sur = false; s.appendChild(b('Retirer', async () => { const x = s.lastChild; if (!sur) { sur = true; x.textContent = 'Vraiment ?'; setTimeout(() => { sur = false; x.textContent = 'Retirer'; }, 3000); return; } if (K) await K.supprimer(page.id); else memoire.splice(memoire.indexOf(page), 1); await charger(); montrer(Math.min(rang, pages.length - 1), 0); }, 'discret')); }
      }).catch((e) => { console.warn('GV carnet', e); texte.textContent = 'Cette page ne se laisse pas relire.'; });
      return d;
    }
    const nomFichier = (o) => 'graveur-' + (o.nom || 'feuille').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    async function exporter(quoi, nom, type) { const r = globalThis.SOCLE && SOCLE.exporter ? await SOCLE.exporter(quoi, nom, type) : false; E.toast(r ? 'Enregistré : ' + nom : 'L’enregistrement n’a pas marché.'); }
    /* image haute définition : le trait de l'atelier quand il est là, sinon le tracé simple */
    async function photo(o) {
      E.toast('Je prépare l’image…'); let cv = null;
      if (GV.trait) try {
        /* un seul contexte, gardé : en rendre un à chaque photo déclencherait la garde contre les pertes */
        if (glPhoto && glPhoto.isContextLost()) glPhoto = null; // contexte repris par le système : on en demande un neuf
        const gl = glPhoto || (glPhoto = document.createElement('canvas').getContext('webgl2'));
        const tr = GV.trait.creer(gl, { taille: 1024, support: o.support, outil: o.outil }); /* photo() recalcule tout depuis les points */
        if (o.couches) o.couches.forEach((c, i) => tr.ajouter(o.points.subarray(c.i0 * 4, o.couches[i + 1] ? o.couches[i + 1].i0 * 4 : o.points.length), { couleur: c.couleur || o.outil.couleur, largeur: c.largeur || o.outil.largeur }));
        else tr.ajouter(o.points);
        cv = await tr.photo(3000); tr.detruire();
      } catch (e) { console.warn('GV : photo par le trait impossible', e); cv = null; }
      if (!cv) cv = N().vignette(o, 3000, { largeur: (o.outil.largeur * 3000) / o.support.largeur });
      await exporter(cv, nomFichier(o) + '.png', 'image/png');
    }
    async function donnees(o) {
      const paquet = { format: 'voyages-creation', module: 'graveur', version: 1, date: Date.now(), creations: [{ nom: o.nom, vignette: N().vignette(o, 200, { grain: false }).toDataURL('image/jpeg', 0.8), version: 1, donnees: { oeuvre: N().emballer(o) } }] };
      await exporter(JSON.stringify(paquet), nomFichier(o) + '.json', 'application/json');
    }
    function partir(o, mode) { fermer(); ouvrir(Object.assign({}, o, { id: N().id() }), mode); }

    /* tourner la page : la nouvelle arrive par le bord, l'ancienne s'efface sous elle */
    function montrer(i, sens) {
      if (!pages.length) return;
      rang = (i + pages.length) % pages.length;
      const vieille = livre.lastElementChild, neuve = composer(pages[rang]);
      livre.appendChild(neuve);
      for (const x of [...livre.children]) if (x !== neuve && x !== vieille) x.remove();
      if (vieille && sens) {
        neuve.classList.add(sens > 0 ? 'vient-droite' : 'vient-gauche'); vieille.classList.add('part');
        setTimeout(() => { vieille.remove(); neuve.classList.remove('vient-droite', 'vient-gauche'); }, 520);
        son && son.coup('papier', 0.5);
      } else if (vieille) vieille.remove();
      compte.textContent = (rang + 1) + ' / ' + pages.length;
    }
    let px = null, py = 0;
    livre.addEventListener('pointerdown', (e) => { if (e.target.closest('button,input')) return; px = e.clientX; py = e.clientY; });
    livre.addEventListener('pointercancel', () => { px = null; });
    livre.addEventListener('pointerup', (e) => { if (px == null) return; const dx = e.clientX - px, dy = e.clientY - py; px = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) montrer(rang + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); });
    bAvant.addEventListener('click', () => montrer(rang - 1, -1)); bApres.addEventListener('click', () => montrer(rang + 1, 1));
    bImporter.addEventListener('click', () => fichier.click());
    fichier.addEventListener('change', async () => {
      const f = fichier.files[0]; fichier.value = ''; if (!f || !K) return;
      try { await K.importer(f); await charger(); montrer(0, 0); E.toast('Feuilles ajoutées au carnet.'); }
      catch (e) { E.toast('Ce fichier n’est pas un carnet du Graveur.'); }
    });
    const clavier = (e) => { if (!ouvertOui) return; if (e.key === 'ArrowRight') montrer(rang + 1, 1); if (e.key === 'ArrowLeft') montrer(rang - 1, -1); };
    addEventListener('keydown', clavier);
    function fermer() { if (!ouvertOui) return false; ouvertOui = false; fond.hidden = true; livre.textContent = ''; return true; }
    bFermer.addEventListener('click', fermer);
    if (globalThis.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(fermer);
    addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });

    return {
      async ouvrir(i = 0) { E.fermerFeuille(); E.reveiller(); ouvertOui = true; fond.hidden = false; await charger(); montrer(i, 0); },
      fermer, ouvert: () => ouvertOui,
      montrer: (i) => montrer(i, i > rang ? 1 : -1),
      async garder(o) {
        const vignette = N().vignette(o, 260, { grain: false }).toDataURL('image/jpeg', 0.82);
        const emballe = N().emballer(o);
        if (K) return K.sauver(null, { oeuvre: emballe }, { nom: o.nom || 'Feuille', vignette });
        memoire.unshift({ type: 'mienne', id: o.id, nom: o.nom, vignette, date: Date.now(), oeuvre: N().deballer(emballe) }); return o.id;
      },
      get pages() { return pages.length; },
      coffre: K,
    };
  }
  GV.carnet = { creer, decrire, ATELIER };
})();
