/* Le Blob · la coquille : une toile, des scènes, les outils à gauche, la bascule et les réglages à droite.
 * Une scène : BL.scenes.push({ id, nom, court?, phrase, outils:[ids], ouvrir(hote) → s }) ; s = { pas(dt), dessiner(), pret?(), v? (vivarium), geste?(outil, etat), boutons?:[{ nom, icone, f, oui?, si? }], fermer() }.
 * hote = { toile, vivarium(options), son(nom, options), message(texte, secondes), panneau(element|null), actualiser(), couleur(), outil(id?), reglages, scene(id) }.
 * Si s.v existe, la coquille s'occupe de la bascule, de la couleur, de la vitesse, de la pause et des outils. */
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
  /* les deux portraits de la bascule */
  const GEL = '<svg viewBox="0 0 56 40" aria-hidden="true"><defs><radialGradient id="blg" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#ffc2d8"/><stop offset=".35" stop-color="var(--gel,#ee2d70)"/><stop offset="1" stop-color="#7a0b35"/></radialGradient></defs><ellipse cx="29" cy="34" rx="22" ry="3.5" fill="#0006"/><path d="M7 31C5 19 14 6 27 6c8 0 11 4 15 7 6 4 9 11 8 18-1 3-3 3-5 3H11c-2 0-3.5 0-4-3z" fill="url(#blg)"/><path d="M15 17c2-4 5-6.5 9-7l1.5 3.5c-4 .5-6 2.5-7.5 5.5zM28.5 10.2l4 1-1 2.8-3.2-.6z" fill="#fff" opacity=".85"/><circle cx="35" cy="25" r="2" fill="#fff" opacity=".45"/><circle cx="22" cy="27" r="1.3" fill="#fff" opacity=".5"/></svg>';
  const VRAI = '<svg viewBox="0 0 56 40" aria-hidden="true"><path d="M5 23c-2-9 4-17 14-19 12-2.5 27 1 31 10 3 7-1 10-6 11 2 4-3 9-8 8-3-.6-3-4-7-3-3 .8-4 5-10 5C11 35 6.5 30 5 23z" fill="#d9ae17"/><path d="M21 24c4 0 7 2 9 0s-1-6 3-7 9 2 8 6-7 3-10 5-10 2-10-4zM13 13c2-3 7-3 8 0s-4 5-7 4-2-2-1-4z" fill="#3a2414"/><g fill="none" stroke="#ffe45c" stroke-linecap="round"><path d="M27 34C27 25 24 20 28 5" stroke-width="2.6"/><path d="M27 21C19 20 13 19 8 24M27 18C34 14 40 13 48 17M26 26c-5 0-9 3-12 7M27.5 12C23 9 19 8 14 9M28 11c4-3 8-4 12-3" stroke-width="1.6"/></g></svg>';
  const OUTILS = { main: ['La main', 'Malaxe, tire, étire. Il n’a pas d’os, tu ne risques rien.', 'Glisse pour te promener sur le bois.'], avoine: ['L’avoine', 'Pose un flocon. Il n’a pas de nez, mais il le saura.'], sel: ['Le sel', 'Trace une ligne : il a horreur de ça.'], lampe: ['La lampe', 'Il fuit la lumière, comme toi le dimanche matin.'], ciseaux: ['Les ciseaux', 'Coupe-le en deux : chaque moitié se croira l’original.'], gomme: ['La gomme', 'Efface un bout de blob, ou une bêtise.'] };
  const CLE = 'voyages-blob';

  BL.demarrer = function (o = {}) {
    const reg = Object.assign({ couleur: 'framboise', aspect: 'gelatine' }, (() => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } })()); const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ couleur: reg.couleur })); } catch (e) { /* mémoire fermée */ } }; reg.aspect = o.aspect || 'gelatine';
    const rac = el('div', 'bl'), toile = el('canvas', 'bl-toile'), gauche = el('div', 'bl-outils'), droite = el('div', 'bl-droite'), basc = el('button', 'bl-bascule'), pile = el('div', 'bl-pile'), bas = el('nav', 'bl-scenes'), mot = el('div', 'bl-mot'), pan = el('div', 'bl-panneau'), rideau = el('div', 'bl-rideau'), titre = el('div', 'bl-titre');
    rideau.innerHTML = '<i></i><b>Le Blob</b><span></span>'; pan.hidden = true; mot.setAttribute('role', 'status'); basc.type = 'button'; basc.innerHTML = `<span class="g">${GEL}<em>Gélatine</em></span><span class="v">${VRAI}<em>Vrai blob</em></span>`;
    droite.append(basc, pile); rac.append(toile, titre, gauche, droite, bas, mot, pan, rideau); document.body.append(rac); let H = {};
    const son = BL.son ? BL.son() : { jouer() {}, allumer() { return Promise.resolve(); }, actif: () => false }; H.son = (n, p) => son.jouer(n, p);
    let scene = null, s = null, outil = 'main', dernier = performance.now(), finMot = 0, Q = null;
    /* écran éteint, application en arrière-plan : la gelée et le vrai vivent en tampons bruts que rien ne recrée ; on rouvre la page sur la même scène */
    if (g.SOCLE) g.SOCLE.gardeGL(toile, { restaure: () => { const q = bas.querySelector('.ici'); location.replace(location.pathname + (q ? '?scene=' + q.dataset.s : '')); if (location.search === (q ? '?scene=' + q.dataset.s : '')) location.reload(); } });
    const bouton = (nom, icone, f, cl) => { const b = el('button', 'bl-b' + (cl ? ' ' + cl : '')); b.type = 'button'; b.title = nom; b.setAttribute('aria-label', nom); b.innerHTML = BL.icones[icone] || icone; b.onclick = (e) => { son.jouer('clic', { gain: 0.2 }); f(e, b); }; return b; };
    H.message = (t, sec) => { clearTimeout(finMot); mot.textContent = t || ''; mot.classList.toggle('la', !!t); if (t) finMot = setTimeout(() => mot.classList.remove('la'), (sec || 2.2 + t.length * 0.055) * 1000); };
    H.panneau = (e) => { pan.replaceChildren(); pan.hidden = !e; if (e) { pan.append(bouton('Fermer', 'fermer', () => H.panneau(null), 'bl-x'), e); } };
    H.toile = toile; H.reglages = reg; H.couleur = () => reg.couleur; H.scene = (id) => aller(id);
    H.vivarium = (opt) => { const v = BL.vivarium(toile, Object.assign({ aspect: reg.aspect, couleur: reg.couleur }, opt)); qualite(v); return v; };
    const v = () => s && s.v;

    /* qualité : trois niveaux, qui redescendent et remontent */
    const NIV = { eco: { largeur: 1400, finesse: 0 }, normal: { largeur: 1600, finesse: 0.5 }, beau: { largeur: 1800, finesse: 1 } }; let niveau = 'normal', def = 1;
    const qualite = (w) => { if (w) w.qualite(Object.assign({ definition: def }, NIV[niveau])); };
    if (g.QUALITE && !o.essai) { Q = g.QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-blob', depart: 'auto', echelleMin: 1 /* « éco » (0,7 de la toile) est le plancher */, /* 20 images/s n'est pas tenable pour une gelée : on descend dès 25, on ne monte qu'à 50 et plus */ seuils: { med: 0.041, lent: 0.07, medHaut: 0.02, lentHaut: 0.034 }, prudence: true, surChange(n, q) { niveau = n; def = q && q.echelle || 1; qualite(v()); } }); niveau = Q.niveau; def = Q.echelle || 1; } else niveau = 'beau';
    H.qualite = () => niveau;

    /* outils */
    const choisir = (id, dire) => { outil = id; const w = v(); if (w) w.outil = id; for (const b of gauche.children) b.classList.toggle('oui', b.dataset.o === id); if (dire) { const t = OUTILS[id]; H.message(id === 'main' && w && w.aspect() === 'vrai' ? t[2] : t[1]); } };
    H.outil = (id) => { if (id) choisir(id); return outil; };
    const outils = () => { gauche.replaceChildren(); const l = (scene && scene.outils) || []; for (const id of l) { const b = bouton(OUTILS[id][0], id, () => choisir(id, true)); b.dataset.o = id; gauche.append(b); } choisir(l.includes(outil) ? outil : l[0] || 'main'); };
    /* réglages à droite */
    const VIT = [[0.35, 'lent', 'Au ralenti'], [1, 'normal', 'À son allure'], [2.6, 'vif', 'Pressé']]; let iv = 1;
    const actualiser = H.actualiser = () => { pile.replaceChildren(); const w = v(); basc.hidden = !w; rac.classList.toggle('vrai', !!w && w.aspect() === 'vrai'); const c = BL.GELS && BL.GELS[reg.couleur]; if (c) rac.style.setProperty('--gel', c.pastille);
      basc.setAttribute('aria-label', w && w.aspect() === 'vrai' ? 'Repasser en gélatine' : 'Voir le vrai blob');
      for (const b of (s && s.boutons) || []) { if (b.si && !b.si()) continue; const q = bouton(b.nom, b.icone, b.f); if (b.oui && b.oui()) q.classList.add('oui'); pile.append(q); }
      if (w) { if (w.aspect() !== 'vrai') pile.append(bouton('La couleur de la gelée', 'couleur', couleurs, 'goutte')); pile.append(bouton('Vitesse : ' + VIT[iv][2].toLowerCase(), VIT[iv][1], () => { iv = (iv + 1) % 3; w.vitesse = VIT[iv][0]; H.message(['Au ralenti : on voit tout.', 'À son allure… accélérée quand même.', 'Pressé : il a senti l’avoine.'][iv]); actualiser(); }), bouton(w.pause ? 'Reprendre' : 'Pause', w.pause ? 'lecture' : 'pause', () => { w.pause = !w.pause; if (w.gelee() && w.aspect() !== 'vrai') w.gelee().marche(!w.pause); actualiser(); })); }
      pile.append(bouton(son.actif() ? 'Couper le son' : 'Mettre le son', son.actif() ? 'son' : 'muet', () => { son.allumer(!son.actif()).then(actualiser); actualiser(); })); };
    const couleurs = () => { const d = el('div', 'bl-couleurs'); for (const [k, q] of Object.entries(BL.GELS)) { const b = el('button', k === reg.couleur ? 'oui' : ''); b.type = 'button'; b.style.setProperty('--c', q.pastille); b.innerHTML = '<i></i>' + q.nom.replace(/ (\S)$/, '\u00a0$1'); b.onclick = () => { reg.couleur = k; garder(); if (v()) v().couleur = k; son.jouer('bloup'); H.panneau(null); actualiser(); }; d.append(b); } H.panneau(d); };
    basc.onclick = () => { const w = v(); if (!w) return; H.panneau(null); const n = w.aspect() === 'vrai' ? 'gelatine' : 'vrai'; w.aspect(n); reg.aspect = n; son.jouer(n === 'vrai' ? 'splosh' : 'leve', { gain: 0.8 }); H.message(n === 'vrai' ? 'Le vrai : un millimètre d’épaisseur, zéro cinéma.' : 'La gélatine : comme on l’imagine, et comme il se rêve.'); actualiser(); choisir(outil); };

    /* scènes */
    const ordre = ['nourrir', 'labyrinthe', 'rails', 'saint-flocon'], liste = () => BL.scenes.slice().sort((a, b) => ordre.indexOf(a.id) - ordre.indexOf(b.id));
    const fermer = () => { if (s) { try { s.fermer(); } catch (e) { console.error(e); } } s = null; H.panneau(null); pile.replaceChildren(); basc.hidden = true; };
    let attente = null; const RIDEAU = 520;
    function aller(id, vite) { const q = liste().find((x) => x.id === id) || liste()[0]; if (!q || attente) return; rideau.classList.add('la'); rideau.querySelector('span').textContent = q.phrase || ''; attente = q; for (const b of bas.children) b.classList.toggle('ici', b.dataset.s === q.id);
      setTimeout(() => { fermer(); scene = q; dernier = performance.now(); try { s = q.ouvrir(H); if (s.v) { s.v.vitesse = VIT[iv][0]; s.v.outil = outil; } } catch (e) { console.error(e); H.message('Cette scène boude : ' + e.message, 9); } outils(); actualiser(); rac.dataset.scene = q.id; attente = null; leve = true; debut = performance.now(); }, vite ? 0 : RIDEAU); }
    let leve = false, debut = 0; const barre = () => { bas.replaceChildren(); for (const q of liste()) { if (q.cache) continue; const b = el('button', '', q.court || q.nom); b.type = 'button'; b.dataset.s = q.id; b.onclick = () => { if (scene !== q) aller(q.id); }; bas.append(b); } bas.hidden = bas.children.length < 2; rac.classList.toggle('seule', bas.hidden); };
    const bouge = () => { touche = performance.now(); rac.classList.remove('calme'); }; let touche = performance.now(); for (const n of ['pointerdown', 'pointermove', 'keydown']) g.addEventListener(n, bouge, { passive: true });
    toile.addEventListener('pointerdown', () => { if (!pan.hidden) H.panneau(null); }); addEventListener('keydown', (e) => { if (e.key === 'Escape') H.panneau(null); if (e.key === 'b') basc.click(); });

    const image = (t) => { if (!o.essai) requestAnimationFrame(image); const dt = Math.min(0.12, Math.max(0, (t - dernier) / 1000)); dernier = t; if (document.hidden || !s) return; if (Q && !leve) Q.image(); let ok = false; try { s.pas(dt); ok = s.dessiner(); } catch (e) { if (!image.dit) { image.dit = 1; console.error(e); H.message('Oups : ' + e.message, 9); } }
      if (leve && (ok !== false || t - debut > 20000)) { leve = false; rideau.classList.remove('la'); const q = scene; titre.textContent = q.nom; titre.classList.add('la'); setTimeout(() => titre.classList.remove('la'), 3200); g.VOYAGES_PREPARE = null; }
      if (t - touche > 7000) rac.classList.add('calme'); };
    /* page cachée ou rouverte : la gelée calculée à part s'arrête, puis reprend où elle en était */
    document.addEventListener('visibilitychange', () => { if (s && s.veille) return s.veille(document.hidden); const w = v(), ge = w && w.gelee(); if (ge) ge.marche(!document.hidden && !w.pause && w.aspect() !== 'vrai'); });
    H.image = image; barre(); rideau.classList.add('la'); g.VOYAGES_PREPARE = { scene: 'atelier', fait: 0, total: 7 };
    /* le gros œuvre, une tranche par image, derrière le rideau */
    const tr = [() => BL.outilToile && BL.outilToile(toile), ...[0, 1, 2, 3].map(() => () => BL.bruitVrai && BL.bruitVrai()), () => BL.planches && BL.planches.email(), () => BL.planches && BL.planches.noyer()], suite = (i) => { if (i < tr.length) { try { tr[i](); } catch (e) { console.error(e); H.message('Cet écran ne sait pas dessiner le blob : ' + e.message, 20); return; } g.VOYAGES_PREPARE = { scene: 'atelier', fait: i + 1, total: 7 }; setTimeout(() => suite(i + 1), 0); return; } ouvrir(); }, ouvrir = () => aller(o.scene || (new URLSearchParams(location.search)).get('scene') || 'nourrir', true); setTimeout(() => suite(0), 30); if (!o.essai) requestAnimationFrame((t) => { dernier = t; image(t); });
    BL.coquille = { hote: H, aller, scene: () => scene && scene.id, s: () => s, image, choisir, barre }; return BL.coquille;
  };
})(typeof window !== 'undefined' ? window : globalThis);
