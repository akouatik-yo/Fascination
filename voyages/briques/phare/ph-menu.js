/* Le phare · les menus communs (../menu). Les commandes sont dans PH.actions (ph-coquille.js) et PH.vues.lanterne.actions. NOTES.md : « ancien → nouveau ». */
(function () {
  'use strict';
  const PH = window.PH, MENU = window.MENU;
  if (!PH || !PH.actions || !MENU) return;
  MENU.icone('phare', '<path d="M9 21l1-11h4l1 11M9 10V6l3-2.500L15 6v4zM6.500 21h11M3 6l3 1M3 11l3-1M21 6l-3 1M21 11l-3-1"/>');
  MENU.icone('film', '<path d="M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4"/>');
  MENU.icone('carte', '<path d="M3 6h18v12H3zM15 9h3v3h-3zM6 10h5M6 14h8"/>');
  MENU.icone('monter', '<path d="M12 19V5M6 11l6-6 6 6"/>');
  MENU.icone('descendre', '<path d="M12 5v14M6 13l6 6 6-6"/>');
  MENU.icone('crayon', '<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/>');
  MENU.icone('lampe', '<circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2"/>');
  MENU.icone('sculptures', '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>');
  MENU.icone('precedente', '<path d="M15 5l-7 7 7 7"/>');
  MENU.icone('suivante', '<path d="M9 5l7 7-7 7"/>');
  const A = PH.actions, M = PH.mer;
  const lan = () => PH.vues.lanterne.actions;
  const film = () => !!(PH.film && PH.film.actif);
  const merLibre = () => PH.vue === 'mer' && !film();
  let N = null;
  const agir = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire: () => { faire(); N.rafraichir(); } }, plus);
  const aller = (id) => { if (!PH.pret || PH.passage) return void setTimeout(() => aller(id), 300); if (N) N.fermerFeuille(); if (PH.vue !== id) A[id](); };
  /* la galerie : une plaque par sculpture ; un objet trouvé montre sa silhouette, les autres un point d'interrogation ; le nom vient quand tout est trouvé */
  const vus = {};
  const dessin = (s, o) => vus[s + o] || (vus[s + o] = PH.sculptures.vignette(s, o, 96, '#ffd98a'));
  function plaques(corps) {
    const S = PH.sculptures, grille = document.createElement('div');
    grille.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:9px;padding:4px 2px 10px';
    S.liste.forEach((s, i) => {
      const t = S.trouves(s.id), tout = s.objets.every((o) => t.has(o.id)), b = document.createElement('button');
      b.type = 'button'; b.setAttribute('data-sculpture', s.id);
      b.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:5px;padding:9px 4px 7px;border-radius:12px;color:#f2e2b6;background:linear-gradient(160deg,#2a2016,#17110b);text-align:center;border:' + (s.id === S.courante ? '2px solid #ffd98a' : '1px solid #6d5230');
      const rang = document.createElement('span'); rang.style.cssText = 'display:flex;gap:3px';
      s.objets.forEach((o) => {
        const c = document.createElement(t.has(o.id) ? 'img' : 'span');
        c.style.cssText = 'width:42px;height:42px;display:flex;align-items:center;justify-content:center;font:26px Georgia,serif;color:#7c683f';
        if (t.has(o.id)) { c.src = dessin(s.id, o.id); c.alt = o.nom; } else c.textContent = '?';
        rang.appendChild(c);
      });
      const nom = document.createElement('span'); nom.style.cssText = 'font:12px/1.2 Georgia,serif;opacity:.85'; nom.textContent = tout ? s.nom : String(i + 1);
      b.append(rang, nom);
      b.addEventListener('click', () => { N.fermerFeuille(); montrer(s.id); });
      grille.appendChild(b);
    });
    corps.appendChild(grille);
  }
  function montrer(id) { lan().sculpture(id); N.rafraichir(); }
  function voisine(pas) { const l = PH.sculptures.liste, i = l.findIndex((s) => s.id === PH.sculptures.courante); montrer(l[(Math.max(0, i) + pas + l.length) % l.length].id); }
  const galeriste = () => !!PH.sculptures && PH.sculptures.courante !== 'origine';
  function bas() {
    if (!PH.pret || film()) return [];
    if (PH.vue === 'lanterne') {
      const L = lan();
      if (L.enDessin()) return [];          /* la page des deux verres a ses propres boutons */
      const galerie = PH.sculptures && L.sculpture ? [
        { id: 'sculptures', nom: 'Sculptures', icone: 'sculptures', type: 'feuille', titre: 'Sculptures', cote: 'gauche', large: true, contenu: plaques },
        agir('precedente', 'Précédente', 'precedente', () => voisine(-1)),
        agir('suivante', 'Suivante', 'suivante', () => voisine(1))] : [];
      return galerie.concat([
        agir('dessiner', 'Dessine tes ombres', 'crayon', L.dessiner),
        agir('original', 'L’original', 'recommencer', () => L.choisir(false), { visible: () => !L.original() && !galeriste() }),
        agir('dessin', 'Mon dessin', 'carnet', () => L.choisir(true), { visible: () => L.original() && L.aDessin() }),
        agir('descendre', () => (L.original() || galeriste() ? 'Descendre' : 'En mer'), 'descendre', L.descendre)]);
    }
    return [
      agir('lanterne', 'La lanterne', 'monter', A.lanterne),
      agir('reprendre', 'Reprendre le film', 'lecture', A.reprendre, { visible: () => !!(PH.film && PH.film.suspendu) }),
      agir('rallumer', 'Rallumer le tour', 'lampe', A.rallumer, { visible: () => PH.phare.zenith > 0.5 }),
      agir('memoire', 'Longue mémoire', 'chrono', A.memoire, { actif: () => PH.phare.remanence >= 7.5 })];
  }
  /* le zoom et la manette : la mer seule tourne et s'approche */
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const zoom = (f) => { const c = M.cam, pres = c.cible[1] === 2.45; c.dist = borne(c.dist / f, pres ? 5 : 8, pres ? 17 : 46); };
  N = MENU.creer({
    module: 'phare', nom: 'Le phare aux trois ombres', icone: 'phare',
    peau: { matiere: 'laiton', accent: '#ffd98a', fond: '#14100b', trait: '#efe6d2' },
    vue: { zoom: { faire: zoom, visible: merLibre }, recentrer: { faire: A.mer, visible: merLibre } },
    son: { muet: { lire: () => !(PH.sons && PH.sons.actif()), ecrire: (v) => { if (PH.sons && v === PH.sons.actif()) PH.sons.basculer(); } } },
    gauche: [
      agir('film', 'Le film', 'film', A.film, { actif: film }),
      agir('carte', 'Carte postale', 'carte', A.carte),
      agir('expert', 'Mesurer', 'expert', () => document.getElementById('phb').click(), { visible: () => !!document.getElementById('phb') })],
    manette: () => (merLibre() ? { stickD: { nom: 'Tourner autour', bouger: (x, y, dt) => { const c = M.cam; c.vaz = c.vel = 0; c.az -= x * 1.6 * dt; c.el = borne(c.el + y * dt, -0.13, 1.57); } } } : PH.vue === 'lanterne' && lan().tourner ? { stickD: { nom: 'Tourner la sculpture', bouger: (x, y, dt) => lan().tourner(x * 1.7 * dt, y * 1.7 * dt, 0) } } : {}),
    bas, scene: () => PH.vue, aller
  });
  PH.surLanterne = () => N.rafraichir();
  PH.ecouter('pret', () => N.rafraichir());
  PH.ecouter('arrive', () => N.rafraichir());
  PH.ecouter('film', () => N.rafraichir());
  /* les vraies réussites : le voilier à l'abri, la pièce ôtée */
  PH.ecouter('abri', () => MENU.reussir('mer'));
  PH.ecouter('trouve', () => { MENU.reussir('lanterne'); N.rafraichir(); });
  setInterval(() => { const v = PH.vues && PH.vues.lanterne, e = v && v.etat; if (PH.vue === 'lanterne' && e && e.piece && e.piece.sortie) MENU.reussir('lanterne'); }, 1000);
})();
