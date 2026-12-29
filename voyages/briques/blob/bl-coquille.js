/* Le Blob · la coquille : une toile, des scènes, les outils à gauche, les menus communs par-dessus (bl-menu.js).
 * Une scène : BL.scenes.push({ id, nom, court?, phrase, outils:[ids], ouvrir(hote) → s }) ; s = { pas(dt), dessiner(), pret?(), v? (vivarium), geste?(outil, etat), boutons?:[{ nom, icone, f, oui?, si? }], fermer() }.
 * hote = { toile, vivarium(options), son(nom, options), message(texte, secondes), panneau(element|null), actualiser(), couleur(), outil(id?), reglages, scene(id) }.
 * Si s.v existe, la coquille tient la bascule, la couleur, la vitesse, la pause et les outils ; bl-menu.js les présente. */
(function (g) {
  'use strict';
  const BL = g.BL = g.BL || {}; BL.scenes = BL.scenes || [];
  const el = (b, c, t) => { const e = document.createElement(b); if (c) e.className = c; if (t != null) e.textContent = t; return e; };
  const ico = (d, plein) => `<svg viewBox="0 0 24 24" aria-hidden="true"><g ${plein ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"'}>${d}</g></svg>`;
  BL.icones = Object.assign({
    main: ico('<path d="M8 12.5V6.2a1.4 1.4 0 0 1 2.8 0V11M10.8 10.6V4.6a1.4 1.4 0 0 1 2.8 0v6M13.6 10.8V5.8a1.4 1.4 0 0 1 2.8 0V13M16.4 12V8.6a1.3 1.3 0 0 1 2.6 0V15c0 3.6-2.3 6-5.7 6-3 0-4.4-1.3-5.7-3.7L5 13.7c-.8-1.5 1.2-2.7 2.3-1.3L8 13.3"/>'),
    avoine: ico('<path d="M4.5 13.5c-1-4.5 3-8.5 8-8.3 4.6.2 7.6 3.3 7 7.3-.6 4.2-4.3 6.7-8.3 6.3-3.5-.3-6-2.3-6.7-5.3zM7.5 13.8c3-2.8 6-3.7 10-4M10 9.2l1.3 1.6M13.7 15.6l-.7-2.3"/>'),
    sel: ico('<path d="M8.5 3.5h7l1 4.5H7.5zM7.5 8l-1.3 8.5c-.3 2.4 1 4 3.3 4h5c2.3 0 3.6-1.6 3.3-4L16.5 8M10.5 5.7h.01M13.5 5.7h.01M9.5 13h5M9.2 16h5.6"/>'),
    lampe: ico('<path d="M9.5 17.5c0-2.5-3.3-3.8-3.3-7.7A5.8 5.8 0 0 1 12 4a5.8 5.8 0 0 1 5.8 5.8c0 3.9-3.3 5.2-3.3 7.7zM10 20.5h4M12 1.5v.6M3.3 5.2l.5.4M20.7 5.2l-.5.4"/>'),
    ciseaux: ico('<circle cx="6.5" cy="17.5" r="2.7"/><circle cx="6.5" cy="6.5" r="2.7"/><path d="M8.9 7.8 20 16.5M8.9 16.2 20 7.5"/>'),
    gomme: ico('<path d="M14.2 4.8l5 5c.8.8.8 1.8 0 2.6L12.5 19H8.3l-3.5-3.5c-.8-.8-.8-1.8 0-2.6l6.8-8.1c.8-.8 1.8-.8 2.6 0zM8.5 9l6.5 6.5M12.5 19H20"/>'),
    couleur: ico('<path d="M12 3.5c3 4 5.7 6.9 5.7 10.3a5.7 5.7 0 0 1-11.4 0C6.3 10.4 9 7.5 12 3.5zM9.3 14c.2 1.5 1.1 2.5 2.5 2.8"/>'),
    objets: ico('<circle cx="12" cy="13" r="6.5"/><path d="M12 9.5V13l2.3 1.5M6.8 4.2 4 7M17.2 4.2 20 7M8 18.5 6.5 20.5M16 18.5l1.5 2"/>'),
    cracher: ico('<path d="M4 18.5c1.5-4 4-6 8-6s6.5 2 8 6M12 10V3.5M9 6.2l3-2.9 3 2.9M7 9 5.5 7M17 9l1.5-2"/>'),
    loupe: ico('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5M10.5 7.8v5.4M7.8 10.5h5.4"/>'),
    carnet: ico('<path d="M6 3.5h11.5v17H6zM9 3.5v17M11.5 8h3.5M11.5 11.5h3.5M4.5 7H7M4.5 12H7M4.5 17H7"/>'),
    pause: ico('<path d="M8 5.5h3v13H8zM13.5 5.5h3v13h-3z"/>', true), lecture: ico('<path d="M8 5l11 7-11 7z"/>', true),
    lent: ico('<path d="M4 17.5h13.5c1.7 0 2.5-1.3 2.5-3v-3M6 17.5c-1-6 1.5-9.5 5.3-9.5 3.2 0 5 2.6 5 5.2 0 2-1.4 3.3-3.1 3.3-1.5 0-2.5-1-2.5-2.3 0-1.1.8-1.8 1.7-1.8M20 11.5V8M20 11.5l-1.7-3"/>'),
    normal: ico('<path d="M4 17a8 8 0 1 1 16 0M12 17V9.5M6.5 17h11"/>'), vif: ico('<path d="M4.5 6.5 11 12l-6.5 5.5zM12.5 6.5 19 12l-6.5 5.5z"/>'),
    vue: ico('<path d="M4 9V4.5h4.5M20 9V4.5h-4.5M4 15v4.5h4.5M20 15v4.5h-4.5"/>'),
    son: ico('<path d="M4.5 9.5h3.2L12 5.5v13l-4.3-4H4.5zM15 9c1.5 1.7 1.5 4.3 0 6M17.5 6.7c2.8 3 2.8 7.6 0 10.6"/>'), muet: ico('<path d="M4.5 9.5h3.2L12 5.5v13l-4.3-4H4.5zM15.5 9.5l5 5M20.5 9.5l-5 5"/>'),
    recommencer: ico('<path d="M5 12a7 7 0 1 1 2.2 5.1M5 18.5v-4.2h4.2"/>'), fermer: ico('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  }, BL.icones);
  const OUTILS = { main: ['La main', 'Malaxe, tire, étire. Il n’a pas d’os, tu ne risques rien.', 'Glisse pour te promener sur le bois.'], avoine: ['L’avoine', 'Pose un flocon. Il n’a pas de nez, mais il le saura.'], sel: ['Le sel', 'Trace une ligne : il a horreur de ça.'], lampe: ['La lampe', 'Il fuit la lumière, comme toi le dimanche matin.'], ciseaux: ['Les ciseaux', 'Coupe-le en deux : chaque moitié se croira l’original.'], gomme: ['La gomme', 'Efface un bout de blob, ou une bêtise.'] };
  const CLE = 'voyages-blob';

  BL.demarrer = function (o = {}) {
    const reg = Object.assign({ couleur: 'framboise', aspect: 'gelatine' }, (() => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } })()); const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ couleur: reg.couleur })); } catch (e) { /* mémoire fermée */ } }; reg.aspect = o.aspect || 'gelatine';
    const rac = el('div', 'bl'), toile = el('canvas', 'bl-toile'), mot = el('div', 'bl-mot'), rideau = el('div', 'bl-rideau'), titre = el('div', 'bl-titre');
    rideau.innerHTML = '<i></i><b>Le Blob</b><span></span>'; mot.setAttribute('role', 'status');
    rac.append(toile, titre, mot, rideau); document.body.append(rac); let H = {};
    const son = BL.son ? BL.son() : { jouer() {}, allumer() { return Promise.resolve(); }, actif: () => false }; H.son = (n, p) => son.jouer(n, p);
    let scene = null, s = null, outil = 'main', dernier = performance.now(), finMot = 0, Q = null;
    /* écran éteint, application en arrière-plan : la gelée et le vrai vivent en tampons bruts que rien ne recrée ; on rouvre la page sur la même scène */
    if (g.SOCLE) g.SOCLE.gardeGL(toile, { restaure: () => { const q = scene && scene.id; location.replace(location.pathname + (q ? '?scene=' + q : '')); if (location.search === (q ? '?scene=' + q : '')) location.reload(); } });
    H.message = (t, sec) => { clearTimeout(finMot); mot.textContent = t || ''; mot.classList.toggle('la', !!t); if (t) finMot = setTimeout(() => mot.classList.remove('la'), (sec || 2.2 + t.length * 0.055) * 1000); };
    H.panneau = () => {}; /* remplacé par bl-menu.js : les panneaux des scènes sont des feuilles */
    let change = () => {};
    H.toile = toile; H.reglages = reg; H.couleur = () => reg.couleur; H.scene = (id) => aller(id);
    H.vivarium = (opt) => { const v = BL.vivarium(toile, Object.assign({ aspect: reg.aspect, couleur: reg.couleur }, opt)); qualite(v); return v; };
    const v = () => s && s.v;

    /* qualité : trois niveaux, qui redescendent et remontent */
    const NIV = { eco: { largeur: 1400, finesse: 0 }, normal: { largeur: 1600, finesse: 0.5 }, beau: { largeur: 1800, finesse: 1 } }; let niveau = 'normal', def = 1;
    const qualite = (w) => { if (w) w.qualite(Object.assign({ definition: def }, NIV[niveau])); };
    if (g.QUALITE && !o.essai) { Q = g.QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-blob', depart: 'auto', echelleMin: 1 /* « éco » (0,7 de la toile) est le plancher */, /* 20 images/s n'est pas tenable pour une gelée : on descend dès 25, on ne monte qu'à 50 et plus */ seuils: { med: 0.041, lent: 0.07, medHaut: 0.02, lentHaut: 0.034 }, prudence: true, surChange(n, q) { niveau = n; def = q && q.echelle || 1; qualite(v()); } }); niveau = Q.niveau; def = Q.echelle || 1; } else niveau = 'beau';
    H.qualite = () => niveau;

    /* outils */
    const choisir = (id, dire) => { outil = id; const w = v(); if (w) w.outil = id; if (dire) { const t = OUTILS[id]; H.message(id === 'main' && w && w.aspect() === 'vrai' ? t[2] : t[1]); } change(); };
    H.outil = (id) => { if (id) choisir(id); return outil; };
    const outils = () => { const l = (scene && scene.outils) || []; choisir(l.includes(outil) ? outil : l[0] || 'main'); };
    const VIT = [0.35, 1, 2.6]; let iv = 1;
    const actualiser = H.actualiser = () => { const w = v(); rac.classList.toggle('vrai', !!w && w.aspect() === 'vrai'); const c = BL.GELS && BL.GELS[reg.couleur]; if (c) rac.style.setProperty('--gel', c.pastille); change(); };
    const couleur = (k) => { reg.couleur = k; garder(); if (v()) v().couleur = k; son.jouer('bloup'); actualiser(); };
    const bascule = () => { const w = v(); if (!w) return; H.panneau(null); const n = w.aspect() === 'vrai' ? 'gelatine' : 'vrai'; w.aspect(n); reg.aspect = n; son.jouer(n === 'vrai' ? 'splosh' : 'leve', { gain: 0.8 }); H.message(n === 'vrai' ? 'Le vrai : un millimètre d’épaisseur, zéro cinéma.' : 'La gélatine : comme on l’imagine, et comme il se rêve.'); actualiser(); choisir(outil); };
    const vitesse = (x) => { if (x === undefined) return VIT[iv]; iv = Math.max(0, VIT.indexOf(x)); if (v()) v().vitesse = VIT[iv]; H.message(['Au ralenti : on voit tout.', 'À son allure… accélérée quand même.', 'Pressé : il a senti l’avoine.'][iv]); };
    const pause = (oui) => { if (oui === undefined) return v() ? !!v().pause : !!(s && s.pause); const w = v(); if (w) { w.pause = oui; if (w.gelee() && w.aspect() !== 'vrai') w.gelee().marche(!oui); } else if (s && 'pause' in s) { s.pause = oui; if (s.stopper) s.stopper(oui); } actualiser(); };

    /* scènes */
    const ordre = ['nourrir', 'labyrinthe', 'rails', 'saint-flocon'], liste = () => BL.scenes.slice().sort((a, b) => ordre.indexOf(a.id) - ordre.indexOf(b.id));
    const fermer = () => { if (s) { try { s.fermer(); } catch (e) { console.error(e); } } s = null; H.panneau(null); };
    let attente = null, pret = false, voulu = null; const RIDEAU = 520;
    function aller(id, vite) { const q = liste().find((x) => x.id === id) || liste()[0]; if (!q) return; if (!pret) { voulu = q.id; return; } if (attente) return; rideau.classList.add('la'); rideau.querySelector('span').textContent = q.phrase || ''; attente = q;
      setTimeout(() => { fermer(); scene = q; dernier = performance.now(); try { s = q.ouvrir(H); if (s.v) { s.v.vitesse = VIT[iv]; s.v.outil = outil; } } catch (e) { console.error(e); H.message('Cette scène boude : ' + e.message, 9); } outils(); actualiser(); rac.dataset.scene = q.id; attente = null; leve = true; debut = performance.now(); }, vite ? 0 : RIDEAU); }
    let leve = false, debut = 0;
    addEventListener('keydown', (e) => { if (e.key === 'b') bascule(); });

    const image = (t) => { if (!o.essai) requestAnimationFrame(image); const dt = Math.min(0.12, Math.max(0, (t - dernier) / 1000)); dernier = t; if (document.hidden || !s) return; if (Q && !leve) Q.image(); let ok = false; try { s.pas(dt); ok = s.dessiner(); } catch (e) { if (!image.dit) { image.dit = 1; console.error(e); H.message('Oups : ' + e.message, 9); } }
      if (leve && (ok !== false || t - debut > 20000)) { leve = false; rideau.classList.remove('la'); const q = scene; titre.textContent = q.nom; titre.classList.add('la'); setTimeout(() => titre.classList.remove('la'), 3200); g.VOYAGES_PREPARE = null; } };
    /* page cachée ou rouverte : la gelée calculée à part s'arrête, puis reprend où elle en était */
    document.addEventListener('visibilitychange', () => { if (s && s.veille) return s.veille(document.hidden); const w = v(), ge = w && w.gelee(); if (ge) ge.marche(!document.hidden && !w.pause && w.aspect() !== 'vrai'); });
    H.image = image; rideau.classList.add('la'); g.VOYAGES_PREPARE = { scene: 'atelier', fait: 0, total: 7 };
    /* le gros œuvre, une tranche par image, derrière le rideau */
    const tr = [() => BL.outilToile && BL.outilToile(toile), ...[0, 1, 2, 3].map(() => () => BL.bruitVrai && BL.bruitVrai()), () => BL.planches && BL.planches.email(), () => BL.planches && BL.planches.noyer()], suite = (i) => { if (i < tr.length) { try { tr[i](); } catch (e) { console.error(e); H.message('Cet écran ne sait pas dessiner le blob : ' + e.message, 20); return; } g.VOYAGES_PREPARE = { scene: 'atelier', fait: i + 1, total: 7 }; setTimeout(() => suite(i + 1), 0); return; } ouvrir(); }, ouvrir = () => { pret = true; aller(voulu || o.scene || (new URLSearchParams(location.search)).get('scene') || 'nourrir', true); }; setTimeout(() => suite(0), 30); if (!o.essai) requestAnimationFrame((t) => { dernier = t; image(t); });
    BL.coquille = { hote: H, aller, scene: () => scene && scene.id, s: () => s, image, choisir, son, toile, OUTILS, outils: () => (scene && scene.outils) || [], outil: () => outil, couleur, bascule, vitesse, pause, surChange: (f) => { change = f; } }; if (BL.brancherMenus) BL.brancherMenus(); return BL.coquille;
  };
})(typeof window !== 'undefined' ? window : globalThis);
