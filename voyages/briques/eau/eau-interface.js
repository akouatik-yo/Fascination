/* L'Eau — coque du module : écrin (médaillon, dock Regarder / Façonner / Mesurer / Lieux / Écouter), choix de l'espace, qualité, coffre, atlas, photo.
   Le module est UN : trois espaces (La côte, Le bassin, Le laboratoire) qui partagent la même coque. Ce fichier est chargé EN PREMIER (il pose
   window.EAU) ; il démarre à la fin du chargement de la page, quand tous les espaces se sont inscrits.

   Inscrire un espace (chaque fichier d'espace, n'importe où dans l'ordre) :
     (window.EAU_ESPACES = window.EAU_ESPACES || []).push({
       id: 'cote' | 'bassin' | 'labo', nom: 'La côte', court: 'Côte', icone: 'svg ou nom d'icône de l'écrin', bouchon: false,
       creer(ctx) → instance
     });
   ctx = { hote (div plein cadre où l'espace pose ses canvas), E (écrin), EAU, sous (identifiant du lieu ou de la vue demandé), lumiere() → { alt, az, doree } }.
   instance = {
     image(dt)                   appelée à chaque image tant que l'espace est affiché (dt en secondes, plafonné)
     qualite({ niveau, echelle })  'eco' | 'normal' | 'beau' et définition 0,5 … 1
     panneau(onglet, racine, E)  remplit (ou rafraîchit) le tiroir 'regarder' | 'faconner' | 'mesurer' | 'ecouter' ; absent : « rien à régler ici »
     lieux?: [{ id, nom, court?, note?, groupe? }], ouvrirLieu?(id)   la liste du tiroir « Lieux » pour cet espace
     son?(actif)                 le bouton son de l'écrin ; son muet à l'ouverture
     tsunami?()                  déclenche l'événement tsunami de cet espace
     photo?() → canvas           pour la photo
     etat?() / restaurer?(o)     (côte : « Mon fond ») ; fiche?() → id de fiche pour le bouton « Fiche »
     detruire()                  libère canvas, contexte graphique, écouteurs
   }
   Un espace « bouchon » (bouchon: true) est remplacé par le vrai dès que celui-ci s'inscrit sous le même identifiant. */
(function (g) {
  'use strict';
  const d = document;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const h = (tag, cls, html, attrs) => { const e = d.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const lire = (k, def) => { try { const v = localStorage.getItem('voyages-eau:' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } };
  const ecrire = (k, v) => { try { localStorage.setItem('voyages-eau:' + k, JSON.stringify(v)); } catch (e) { /* stockage refusé : le module marche sans */ } };

  const EAU = (g.EAU = g.EAU || {});
  g.EAU_ESPACES = g.EAU_ESPACES || [];
  g.EAU_FICHES = g.EAU_FICHES || [];     // fiches de l'atlas : chaque agent y pousse les siennes
  g.EAU_REFS = g.EAU_REFS || {};

  // ───────────────────────── petits éléments d'interface (partagés par tous les espaces) ─────────────────────────
  const ui = (EAU.ui = {
    h, esc,
    sect(titre, aide) { const s = h('section', 'eau-sect'); if (titre) s.appendChild(h('h4', '', esc(titre))); if (aide) s.appendChild(h('p', 'eau-aide', esc(aide))); return s; },
    note(t) { return h('p', 'eau-aide', esc(t)); },
    // une rangée « nom  [curseur]  valeur »
    rang(o) {
      const r = h('label', 'eau-rang'); const id = 'r' + Math.random().toString(36).slice(2, 8);
      const nom = h('span', 'eau-rang-nom', esc(o.nom)), val = h('output', 'eau-rang-val'), inp = h('input'); inp.type = 'range'; inp.id = id;
      inp.min = o.min; inp.max = o.max; inp.step = o.pas || 'any'; inp.value = o.val; if (o.aria) inp.setAttribute('aria-label', o.aria);
      const fmt = o.fmt || ((v) => String(v)); const maj = () => { val.textContent = fmt(+inp.value); };
      inp.addEventListener('input', () => { maj(); o.change && o.change(+inp.value); }); maj();
      r.append(nom, inp, val); r.maj = (v) => { inp.value = v; maj(); }; r.inp = inp; return r;
    },
    // choix exclusif : [[valeur, nom], …]
    puces(choix, val, change, cls) {
      const s = h('div', 'e-seg eau-puces ' + (cls || ''), '', { role: 'group' });
      choix.forEach(([v, nom]) => {
        const b = h('button', '', esc(nom), { type: 'button', 'aria-pressed': String(v === val) });
        b.addEventListener('click', () => { [...s.children].forEach((c) => c.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); change && change(v); });
        s.appendChild(b);
      });
      s.choisir = (v) => { [...s.children].forEach((c, i) => c.setAttribute('aria-pressed', String(choix[i][0] === v))); }; return s;
    },
    bouton(nom, cb, principal) { const b = h('button', 'e-bouton' + (principal ? ' principal' : ''), esc(nom), { type: 'button' }); b.addEventListener('click', () => cb && cb(b)); return b; },
    boutons(liste) { const r = h('div', 'eau-boutons'); liste.forEach(([nom, cb, p]) => r.appendChild(ui.bouton(nom, cb, p))); return r; },
    bascule(nom, val, change, aide) {
      const r = h('div', 'e-rang eau-bascule', '<span>' + esc(nom) + (aide ? '<small>' + esc(aide) + '</small>' : '') + '</span>');
      const b = h('button', 'e-bascule', '', { type: 'button', role: 'switch', 'aria-pressed': String(!!val), 'aria-checked': String(!!val), 'aria-label': nom });
      b.addEventListener('click', () => { const n = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(n)); b.setAttribute('aria-checked', String(n)); change && change(n); });
      r.appendChild(b); r.fixer = (v) => { b.setAttribute('aria-pressed', String(!!v)); b.setAttribute('aria-checked', String(!!v)); }; return r;
    },
    lecture(id, texte) { const p = h('p', 'eau-lecture', texte || ''); if (id) p.id = id; p.setAttribute('aria-live', 'polite'); return p; }
  });

  // Les images générées (WebP de D) : données incorporées dans l'autonome (EAU_IMAGES_DATA), sinon le dossier images/
  EAU.images = (ids) => Promise.all(ids.map((id) => new Promise((ok) => { const im = new Image(); im.onload = () => ok([id, im]); im.onerror = () => ok([id, null]); im.src = (g.EAU_IMAGES_DATA && g.EAU_IMAGES_DATA[id]) || ('images/' + id + '.webp'); })))
    .then((a) => { const o = {}; a.forEach(([i, im]) => { if (im) o[i] = im; }); return o; });

  // ───────────────────────── lumière commune : heure réelle + bouton « heure dorée » ─────────────────────────
  // Repère de la maquette : le nord est du côté de la terre (−z), l'est à droite. Altitude et azimut en degrés (azimut du rendu : 0 = le Soleil derrière la caméra).
  const lum = (EAU.lumiere = { mode: lire('lumiere', 'reel') === 'doree' ? 'doree' : 'reel' });
  lum.soleil = function () {
    if (lum.mode === 'doree') return { alt: 9, az: -118, doree: true, reel: false };
    let alt = 30, az = -128, ok = false;
    try { const e = g.CIEL_REEL && g.CIEL_REEL.etat(new Date()); if (e) { alt = e.soleil.alt; az = 180 - e.soleil.az; ok = true; } } catch (x) { /* ciel absent : lumière fixe */ }
    return { alt: Math.max(2.5, Math.min(70, alt)), az, doree: false, reel: ok, nuit: ok && alt < 0 };
  };
  lum.regler = (m) => { lum.mode = m === 'doree' ? 'doree' : 'reel'; ecrire('lumiere', lum.mode); EAU.surLumiere && EAU.surLumiere(); };

  // ───────────────────────── le module ─────────────────────────
  const ORDRE = ['cote', 'bassin', 'labo'];
  const ICONE_MESURE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/></svg>';
  let E = null, atlas = null, coffre = null, Q = null, inst = null, espaceId = null, espaceSous = null, scene = null, boucle = null, tiroirs = {};
  const defs = {};

  function inscrits() {
    const m = {};
    g.EAU_ESPACES.forEach((e) => { if (!e || !e.id) return; if (m[e.id] && !m[e.id].bouchon && e.bouchon) return; m[e.id] = e; });
    return ORDRE.filter((i) => m[i]).map((i) => m[i]);
  }
  const espaces = () => inscrits();
  const def = (id) => inscrits().find((e) => e.id === id);

  function ouvrir(id, sous) {
    const e = def(id) || def('cote'); if (!e) return false;
    if (inst) { try { inst.detruire && inst.detruire(); } catch (x) { console.error(x); } inst = null; }
    scene.innerHTML = ''; espaceId = e.id; espaceSous = sous || null;
    d.body.dataset.espace = e.id;
    try { inst = e.creer({ hote: scene, E, EAU, sous: espaceSous, lumiere: lum.soleil }); }
    catch (x) { console.error(x); scene.innerHTML = '<p class="eau-erreur">Cet espace ne peut pas s’ouvrir ici (WebGL2 est nécessaire).</p>'; inst = null; }
    if (inst) { applique(Q ? { niveau: Q.niveau, echelle: Q.echelle } : { niveau: 'normal', echelle: 1 }); }
    ecrire('dernier', { espace: e.id, sous: espaceSous });
    Object.keys(tiroirs).forEach((k) => { tiroirs[k].dataset.pret = '0'; });
    E.tiroir(null);
    majMedaillon(e);
    return true;
  }
  function majMedaillon(e) { const s = d.querySelector('.e-medaillon small'); if (s) s.textContent = e ? (e.court || e.nom) : ''; }
  function applique(q) { if (inst && inst.qualite) { try { inst.qualite(q); } catch (x) { console.error(x); } } }

  function remplirTiroir(onglet, racine) {
    racine.innerHTML = '';
    if (onglet === 'lieux') return tiroirLieux(racine);
    if (onglet === 'ecouter') return tiroirEcouter(racine);
    const e = def(espaceId);
    racine.appendChild(h('h3', '', esc(onglet === 'regarder' ? 'Regarder' : onglet === 'faconner' ? 'Façonner' : 'Mesurer') + ' · <small class="eau-ou">' + esc(e ? e.court || e.nom : '') + '</small>'));
    if (inst && inst.panneau) { try { inst.panneau(onglet, racine, E); } catch (x) { console.error(x); racine.appendChild(ui.note('Ce panneau n’est pas disponible pour le moment.')); } }
    if (!racine.querySelector('.eau-sect, .eau-rang, .eau-boutons')) racine.appendChild(ui.note(onglet === 'faconner' ? 'Ici, le fond ne se modifie pas : va dans « La côte » pour le sculpter.' : 'Rien à régler ici pour l’instant.'));
  }

  // « Lieux » : les espaces, puis ce que propose l'espace courant (vues du laboratoire, bassins, rivages…)
  function tiroirLieux(racine) {
    racine.appendChild(h('h3', '', 'Lieux'));
    const s = ui.sect('Où veux-tu aller ?');
    const grille = h('div', 'eau-espaces');
    inscrits().forEach((e) => {
      const b = h('button', 'eau-espace', '<span class="eau-espace-ico">' + (e.icone || ICONE_MESURE) + '</span><span><b>' + esc(e.nom) + '</b><small>' + esc(e.resume || '') + (e.bouchon ? ' (en préparation)' : '') + '</small></span>', { type: 'button', 'aria-pressed': String(e.id === espaceId) });
      b.addEventListener('click', () => { if (e.id !== espaceId) ouvrir(e.id); else E.tiroir(null); });
      grille.appendChild(b);
    });
    s.appendChild(grille); racine.appendChild(s);
    if (inst && inst.lieux && inst.lieux.length) {
      const l = ui.sect(inst.titreLieux || 'Ici');
      const groupes = {}; inst.lieux.forEach((x) => { (groupes[x.groupe || ''] = groupes[x.groupe || ''] || []).push(x); });
      Object.keys(groupes).forEach((gr) => {
        if (gr) l.appendChild(h('p', 'eau-aide', esc(gr)));
        const liste = h('div', 'eau-lieux');
        groupes[gr].forEach((x) => {
          const b = h('button', 'eau-lieu', '<b>' + esc(x.court || x.nom) + '</b>' + (x.note ? '<small>' + esc(x.note) + '</small>' : ''), { type: 'button', 'aria-pressed': String(!!x.actif) });
          b.addEventListener('click', () => { inst.ouvrirLieu && inst.ouvrirLieu(x.id); [...liste.children].forEach((c) => c.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); });
          liste.appendChild(b);
        });
        l.appendChild(liste);
      });
      racine.appendChild(l);
    }
    if (g.EAU_EXPERIENCES) {
      const x = ui.sect('Expériences guidées', 'Quelques minutes, un fil à suivre, une chose à comprendre.');
      const liste = h('div', 'eau-lieux');
      g.EAU_EXPERIENCES.liste.forEach((ex) => { const b = h('button', 'eau-lieu', '<b>' + esc(ex.titre) + '</b><small>' + esc(ex.duree + ' · ' + ex.resume) + '</small>', { type: 'button' }); b.addEventListener('click', () => lancerExperience(ex.id)); liste.appendChild(b); });
      x.appendChild(liste); racine.appendChild(x);
    }
    const f = ui.sect(); f.appendChild(ui.boutons([['Fiches pour les curieux', () => atlas && atlas.ouvrir()], ...(inst && inst.fiche ? [['La fiche d’ici', () => { const id = inst.fiche(); id && atlas && atlas.fiche(id); }]] : [])]));
    racine.appendChild(f);
  }

  function tiroirEcouter(racine) {
    racine.appendChild(h('h3', '', 'Écouter'));
    const s = ui.sect(null, 'Rien ne sonne à l’ouverture : le son de la nature (ressac, vent, oiseaux) se lance ici, ou avec le bouton haut-parleur.');
    s.appendChild(ui.bascule('Son de la nature', E.son(), (v) => { E.son() !== v && basculerSon(v); }, 'Le ressac, le vent, les oiseaux.'));
    racine.appendChild(s);
    if (inst && inst.panneau) { try { inst.panneau('ecouter', racine, E); } catch (x) { console.error(x); } }
    if (EAU.voyage && EAU.voyage.demarrer) {
      const v = ui.sect('Voyage', 'Un spectacle d’une quinzaine de minutes, en boucle : les lieux défilent, la marée monte et descend, quelques mots s’affichent puis s’effacent.');
      v.appendChild(ui.bascule('Légendes courtes', EAU.voyage.legendes ? EAU.voyage.legendes() : true, (x) => EAU.voyage.regler && EAU.voyage.regler(x)));
      v.appendChild(ui.boutons([[EAU.voyage.actif && EAU.voyage.actif() ? 'Arrêter le voyage' : 'Lancer le voyage', () => { EAU.voyage.actif && EAU.voyage.actif() ? EAU.voyage.arreter() : EAU.voyage.demarrer(); E.tiroir(null); }, true]]));
      racine.appendChild(v);
    }
  }

  let sonActif = false;
  function basculerSon(v) {
    sonActif = v === undefined ? !sonActif : !!v;
    try { inst && inst.son && inst.son(sonActif); } catch (x) { console.error(x); }
    const b = d.querySelector('.e-rond[data-id="son"]'); if (b) b.setAttribute('aria-pressed', String(sonActif));
    return sonActif;
  }


  // ───────────────────────── lieux : de quel espace dépend un lieu ─────────────────────────
  // un « lieu » du voyage : 'cote', 'labo-<vue>' ou l'identifiant d'un bassin
  function allerAuLieu(id) {
    if (id === 'cote') { if (espaceId !== 'cote') ouvrir('cote'); return; }
    if (/^labo-/.test(id)) { const v = id.slice(5); if (espaceId !== 'labo') ouvrir('labo', v); else if (inst && inst.lieu) inst.lieu(v); return; }
    if (g.EAU_LIEUX && g.EAU_LIEUX.lieu(id)) { if (espaceId !== 'bassin') ouvrir('bassin', id); else if (inst && inst.lieu) inst.lieu(id); }
  }

  // ───────────────────────── expériences guidées (EAU_EXPERIENCES) ─────────────────────────
  let exp = null, carteExp = null;
  function carte(texte, fin) {
    if (!carteExp) { carteExp = h('div', 'eau-exp', '<p class="eau-exp-texte"></p><div class="eau-exp-bt"><button type="button" data-a="pre">‹ Avant</button><button type="button" data-a="suiv" class="principal">Suite ›</button><button type="button" data-a="fin">Quitter</button></div>', { role: 'status', 'aria-live': 'polite' }); d.body.appendChild(carteExp);
      carteExp.addEventListener('click', (e) => { const a = e.target.closest('button'); if (!a || !exp) return; const k = a.dataset.a; if (k === 'pre') exp.precedent(); else if (k === 'suiv') { const r = exp.suivant(); if (r && r.fin) { fermerExperience(); } } else fermerExperience(); majCarte(); }); }
    carteExp.querySelector('.eau-exp-texte').textContent = texte; carteExp.classList.add('visible');
  }
  function majCarte() { if (!carteExp || !exp) return; const i = exp.etape(), n = exp.experience.etapes.length; carteExp.querySelector('[data-a=pre]').disabled = i <= 0; carteExp.querySelector('[data-a=suiv]').textContent = i >= n - 1 ? 'Terminer ›' : 'Suite ›'; carteExp.dataset.etape = (i + 1) + '/' + n; }
  function fermerExperience() { exp = null; if (carteExp) carteExp.classList.remove('visible'); }
  function lancerExperience(id) {
    const x = g.EAU_EXPERIENCES.experience(id); if (!x) return;
    if (x.espace !== espaceId) ouvrir(x.espace);
    E.tiroir(null);
    exp = g.EAU_EXPERIENCES.conducteur({
      appliquer(a) {
        if (a.espace) { if (a.espace !== espaceId) ouvrir(a.espace); }
        else if (a.lieu) allerAuLieu(a.lieu);
        else if (a.son) basculerSon(true);
        else if (a.veille != null) { if (a.veille) E.racine.classList.add('repos'); }
        else if (inst && inst.appliquer) inst.appliquer(a);
      },
      dire(t) { carte(t); majCarte(); },
      lire() { return inst && inst.lire ? inst.lire() : null }
    }, id);
    exp.demarrer(); majCarte();
  }

  // ───────────────────────── le voyage (EAU_VOYAGE + brique voyage) ─────────────────────────
  let voyage = null, legendeEl = null, legendes = true;
  const Ec = {
    changerLieu: allerAuLieu,
    camera(c) { inst && inst.camera && inst.camera(c); },
    maree01(k) { inst && inst.maree01 && inst.maree01(k); },
    heure(m) { inst && inst.heure && inst.heure(m); },
    facteurHoule(f) { inst && inst.facteurHoule && inst.facteurHoule(f); },
    facteurVent(f) { inst && inst.facteurVent && inst.facteurVent(f); },
    rayons(b) { inst && inst.rayons && inst.rayons(b); },
    evenement(id) { inst && (inst.evenement ? inst.evenement(id) : id === 'tsunami' && inst.tsunami && inst.tsunami()); }
  };
  function monterVoyage() {
    if (voyage || !g.VOYAGE || !g.ETATS || !g.EAU_VOYAGE) return;
    legendeEl = h('div', 'eau-legende-voyage', '', { 'aria-live': 'off' }); d.body.appendChild(legendeEl);
    const pilote = g.EAU_VOYAGE.pilote(Ec, { legende(texte, op) { legendeEl.textContent = texte || ''; legendeEl.style.opacity = texte ? String(op) : '0'; } });
    voyage = g.VOYAGE.creer({ ecrin: E, nom: 'L’Eau', album: 'Le voyage', tableaux: () => g.EAU_VOYAGE.tableaux(), regles: g.EAU_VOYAGE.regles, appliquer: pilote, boucle: true, depuisNoir: false, dureeTitre: 5200,
      surDebut() { if (inst && inst.onglet) inst.onglet(null); }, surFin() { if (legendeEl) legendeEl.style.opacity = '0'; } });
    voyage.legendes = (v) => { legendes = !!v; pilote.legendes(v); };
    EAU.voyage = { demarrer: () => voyage.demarrer(), arreter: () => voyage.arreter(), actif: () => voyage.enCours(), legendes: () => legendes, regler: (v) => voyage.legendes(v), duree: () => voyage.dureeTexte() };
  }

  // ───────────────────────── fiches des lieux dans l'atlas ─────────────────────────
  function fichesLieux() {
    const L = g.EAU_LIEUX; if (!L) return [];
    return L.lieux.filter((l) => l.fiche).map((l) => {
      const f = l.fiche, refs = (f.sources || []).map((s, k) => { const cle = 'src-' + l.id + '-' + k; g.EAU_REFS[cle] = s; return cle; });
      return { id: 'lieu-' + l.id, nom: l.nom, groupe: 'Les bassins', preuve: f.preuve || 'int', preuveTexte: f.avertissement,
        faits: L.faits(l), texte: f.texte, plus: f.pourLesCurieux, refs, danger: f.danger, planche: l.decor ? (g.EAU_IMAGES_DATA && g.EAU_IMAGES_DATA[l.decor]) || ('images/' + l.decor + '.webp') : null };
    });
  }

  // ───────────────────────── démarrage ─────────────────────────
  function demarrer() {
    scene = d.getElementById('eau-scene');
    fichesLieux().forEach((f) => { if (!g.EAU_FICHES.some((x) => x.id === f.id)) g.EAU_FICHES.push(f); });
    const listeFiches = (EAU.fiches ? EAU.fiches() : []).concat(g.EAU_FICHES);
    const onglets = [
      { id: 'regarder', nom: 'Regarder', icone: 'voir' }, { id: 'faconner', nom: 'Façonner', icone: 'outils' }, { id: 'mesurer', nom: 'Mesurer', icone: ICONE_MESURE },
      { id: 'lieux', nom: 'Lieux', icone: 'carte' }, { id: 'ecouter', nom: 'Écouter', icone: 'son' }
    ];
    E = ECRIN.creer({
      hote: d.body, cle: 'eau', titre: 'L’Eau', sous: 'La côte', sceau: 'E', peau: 'vitree',
      qualite: { defaut: 'auto', change: (v, ech) => { if (Q) { if (v === 'auto') Q.mode('auto'); else Q.mode(({ haute: 'beau', moyenne: 'normal', eco: 'eco' })[v] || 'normal'); } applique(v === 'auto' && Q ? { niveau: Q.niveau, echelle: Q.echelle } : { niveau: ({ haute: 'beau', moyenne: 'normal', eco: 'eco' })[v] || 'normal', echelle: ech }); } },
      onglets: onglets.map((o) => ({ id: o.id, nom: o.nom, icone: o.icone, remplir: (t) => { tiroirs[o.id] = t; t.classList.add('eau-tiroir'); t.dataset.pret = '0'; }, ouvrir: (t) => { remplirTiroir(o.id, t); inst && inst.onglet && inst.onglet(o.id); }, fermer: () => { inst && inst.onglet && inst.onglet(null); } })),
      aide: { titre: 'Comment ça marche', html: aideHtml() + '<h3 style="margin-top:16px">Crédits et sources</h3>' + creditsHtml() },
      delai: 20
    });
    // son : muet à l'ouverture, un bouton rond comme dans Abysses
    E.rond('son', 'son', 'Son de la nature', () => basculerSon(), true);
    // photo
    E.rond('photo', 'photo', 'Photo', () => photo());
    d.querySelector('.e-outils').insertBefore(d.querySelector('.e-rond[data-id="photo"]'), d.querySelector('.e-rond[data-id="plein"]'));
    d.querySelector('.e-outils').insertBefore(d.querySelector('.e-rond[data-id="son"]'), d.querySelector('.e-rond[data-id="plein"]'));

    atlas = ATLAS.creer({ ecrin: E, titre: 'Fiches pour les curieux', recherche: 'Chercher une vague, un mot…', fiches: listeFiches, refs: g.EAU_REFS, libelles: { taille: 'Ordre de grandeur', ou: 'Où le voir' }, plusTitre: 'Pour aller plus loin', complement: (f, r) => { if (f.danger) r.insertAdjacentHTML('beforeend', '<p class="eau-danger"><b>Danger.</b> ' + esc(f.danger) + '</p>'); } });
    EAU.atlas = atlas; EAU.fichesListe = listeFiches;
    try { coffre = COFFRE.creer({ cle: 'eau', version: 1 }); } catch (x) { coffre = null; }
    EAU.coffre = coffre;
    monterVoyage();

    // première visite sur tablette ou téléphone : partir d'« éco » (la côte y finit de toute façon) au lieu de subir d'abord la pleine définition ; un appareil rapide remonte
    let petit = false; try { petit = navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 820 && !localStorage.getItem('voyages-eau:qualite2:' + QUALITE.signatureAppareil()); } catch (x) { /* rien */ }
    Q = QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-eau', depart: petit ? 'eco' : 'auto', cible: 30, echelleMin: 0.72, seuils: { med: 0.038 / 1.9, lent: 0.062 / 1.6, medHaut: 0.0225 / 1.9, lentHaut: 0.036 / 1.9 },
      surChange: (niveau, info) => { if (E.qualite() === 'auto') applique({ niveau, echelle: info.echelle }); } });

    // l'ouverture : la côte la première fois, puis le dernier espace visité
    const dernier = lire('dernier', null);
    let premier = dernier && def(dernier.espace) ? dernier : { espace: 'cote', sous: null };
    if (!ouvrir(premier.espace, premier.sous)) ouvrir('cote');

    boucle = SOCLE.boucle((dt) => { Q.image(); if (inst && inst.image) { try { inst.image(dt); } catch (x) { console.error(x); inst.image = null; } } });
    boucle.demarrer();
    EAU.surLumiere = () => { inst && inst.lumiere && inst.lumiere(); };
    // l'interface qui s'efface laisse la mer seule ; un toucher sur la mer la rappelle (géré par l'écrin)
    g.__EAU__ = { E, ouvrir, allerAuLieu, lancerExperience, Ec, voyage: () => voyage, espace: () => espaceId, instance: () => inst, qualite: Q, atlas, basculerSon, espaces };
  }

  function photo() {
    try {
      const c = inst && inst.photo && inst.photo();
      if (!c) { E.toast('Pas de photo possible ici.'); return; }
      SOCLE.exporter(c, 'eau-' + espaceId + '.png').then((m) => E.toast(m ? 'Photo enregistrée.' : 'La photo n’a pas pu être enregistrée.'));
    } catch (x) { E.toast('La photo n’a pas pu être enregistrée.'); }
  }

  function aideHtml() {
    return '<p><b>Regarde.</b> Trois endroits où l’eau s’admire : la côte (une maquette dont tu peux changer le fond), le bassin (une vague vue de profil, comme dans un laboratoire) et le laboratoire.</p>' +
      '<p><b>Touche.</b> Un doigt agit sur l’eau, deux doigts déplacent la caméra. Dans « Façonner », ton doigt modèle le fond de la mer : la vague change avec lui.</p>' +
      '<p><b>Compare.</b> Dans « Mesurer », garde un essai, change le fond, relance : les deux courbes se superposent.</p>' +
      '<p><b>Contemple.</b> Laisse l’écran tranquille : après quelques secondes l’interface s’efface et il ne reste que l’eau.</p>';
  }
  function creditsHtml() {
    return '<p>Les vagues de la côte et du laboratoire viennent du module « L’Eau » reçu de Kaléi (solveur en eau peu profonde, rendu, mare, cuve, goutte, mer croisée, piano), repris et remis dans l’atelier.</p>' +
      '<p>Bruit psrdnoise : Stefan Gustavson et Ian McEwan (MIT). Caustiques réfractées : d’après Evan Wallace, WebGL Water (MIT). Polices : Gelasio et Atkinson Hyperlegible (OFL).</p>' +
      '<p>Le bassin est un canal numérique de laboratoire ; les lois qu’il montre (Green, Synolakis, Iribarren) viennent d’articles publiés.</p>';
  }

  Object.assign(EAU, { ouvrir, demarrer, espaces, esc, lire, ecrire, lumiereSoleil: lum.soleil, photo, basculerSon });
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', () => setTimeout(demarrer, 0)); else setTimeout(demarrer, 0);
})(typeof window !== 'undefined' ? window : globalThis);
