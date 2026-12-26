/* Fracas — fc-accueil.js : l'écran titre, le plan de la maison et les invitations muettes de la première fois.
 *  FC.accueil.{ titre(), pret(), maison(), couvert() } */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  if (typeof document === 'undefined' || !FC.jeu || !FC.ui) return;
  const J = FC.jeu, { el, bouton, lire, garder } = FC.ui;
  const progres = () => { const p = lire('progression', {}); return (p && p.etoiles) || {}; };
  const etoiles = (n) => '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n);
  const somme = () => Object.values(progres()).reduce((a, b) => a + (b > 0 ? b : 0), 0);

  /* ───── l'écran titre : l'affiche, et quatre portes ───── */
  let ecran = null, pret = false;
  function titre() {
    if (ecran) return;
    fermerPlan();
    ecran = el('div', 'fc-accueil', null, document.body);
    document.body.classList.add('fc-a-l-affiche');     // les boutons du jeu, dessous, se retirent
    remplir();
  }
  function remplir() {
    if (!ecran) return;
    ecran.textContent = '';
    // une vraie image (et non un fond de feuille de style) : le journal d'essai la voit dans ses captures
    if (FC.images && FC.images.titre) { const im = el('img', 'fc-affiche', null, ecran); im.alt = 'Fracas !'; im.draggable = false; im.src = FC.images.titre; }
    if (!pret) { el('p', 'fc-huile', 'On huile le canon…', ecran); return; }
    const col = el('div', 'fc-entrees', null, ecran);
    const porte = (classe, nom, sous, f) => { const b = bouton(col, 'fc-entree ' + classe, '', f); el('b', null, nom, b); el('span', null, sous, b); };
    const n = somme();
    const tout = FC.chapitres ? FC.chapitres.reduce((a, c) => a + c.niveaux.filter((x) => (FC.niveaux || []).concat(FC.armageddon || []).some((v) => v.id === x.id)).length, 0) : (FC.niveaux || []).length;
    porte('fc-e-maison', 'La maison de tante Odette', n ? n + ' ★ sur ' + tout * 3 : (FC.chapitres ? FC.chapitres.length + ' chapitres, ' : '') + tout + ' niveaux à confier à un canon', () => {
      // la toute première fois, on entre directement : le plan viendra après
      if (!n && !lire('tire', false)) J.charger(0); else FC.accueil.maison();
    });
    const MODES = { armageddon: ['Armageddon', 'Tout casser. Le vautour facture.'], atelier: ['L’atelier', 'Ton montage, tes bêtises.'], cinema: ['Cinéma', 'Regarder, les mains dans les poches.'] };
    for (const m of FC.modes || []) { if (FC.chapitres && m.id === 'armageddon') continue;   /* les grandes salles sont dans les chapitres */
      const t = MODES[m.id] || [m.nom, m.phrase || '']; porte('fc-e-' + m.id, t[0], t[1], () => m.ouvrir()); }
  }
  function quitter() { if (ecran) { ecran.remove(); ecran = null; document.body.classList.remove('fc-a-l-affiche'); } }

  /* ───── le plan de la maison : quatre étages, des décors peints en vignettes ───── */
  const ETAGES = [[13, 14, 15], [9, 10, 11, 12], [5, 6, 7, 8], [1, 2, 3, 4]];
  const images = {}, vignettes = {};
  function vignette(nom, toile) {
    const peindre = (im) => { const x = toile.getContext('2d'), L = toile.width, H = toile.height, k = Math.max(L / im.width, H / im.height); x.drawImage(im, (L - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); };
    if (vignettes[nom]) { peindre(vignettes[nom]); return; }
    const src = FC.images && FC.images['decor-' + nom];
    if (!src) return;
    let im = images[nom];
    if (!im) { im = images[nom] = new Image(); im.src = src; }
    const finir = () => { const c = document.createElement('canvas'); c.width = 320; c.height = 150; const k = Math.max(320 / im.width, 150 / im.height); c.getContext('2d').drawImage(im, (320 - im.width * k) / 2, (150 - im.height * k) / 2, im.width * k, im.height * k); vignettes[nom] = c; peindre(c); };
    if (im.complete && im.naturalWidth) finir(); else im.addEventListener('load', finir, { once: true });
  }
  let plan = null;
  function fermerPlan() { if (plan) { plan.remove(); plan = null; } }
  function maison() {
    if (plan) return;
    const L = FC.niveaux || [], st = progres();
    plan = el('div', 'fc-voile fc-plan-voile', null, document.body);
    const boite = el('div', 'fc-plan', null, plan);
    const tete = el('header', null, null, boite);
    el('h2', null, 'La maison de tante Odette', tete);
    el('span', null, somme() + ' ★', tete);
    bouton(tete, 'fc-vers-titre', 'Accueil', () => { fermerPlan(); titre(); });
    bouton(tete, 'fc-plan-x', '✕', fermerPlan).setAttribute('aria-label', 'Fermer');
    el('div', 'fc-toit', null, boite);
    const suite = L.findIndex((n) => !st[n.id]);
    ETAGES.forEach((rang, k) => {
      const e = el('div', 'fc-etage' + (k === 0 ? ' fc-grenier' : ''), null, boite);
      for (const num of rang) {
        const i = L.findIndex((n) => +n.numero === num); if (i < 0) continue;
        const n = L[i];
        const b = bouton(e, 'fc-piece' + (i === suite ? ' fc-suivante' : '') + (!ecran && i === J.index ? ' fc-ici' : ''), '', () => { fermerPlan(); J.charger(i); });
        b.dataset.niveau = num;
        const c = el('canvas', null, null, b); c.width = 320; c.height = 150; vignette(n.decor, c);
        el('b', null, String(n.numero), b);
        el('em', st[n.id] ? 'fc-or' : null, etoiles(st[n.id] || 0), b);
        el('span', null, n.nom, b);
      }
    });
  }

  /* ───── la première fois : rien à lire. La molette frémit, BIM respire, une main glisse une fois. ───── */
  let main = null, mainT = 0;
  function rangerMain() { clearTimeout(mainT); if (main) { main.remove(); main = null; } }
  const MAIN = '<svg viewBox="0 0 80 100" aria-hidden="true"><path d="M30 6c5 0 9 4 9 9v32l4-1c1-6 13-6 14 1l3 1c3-4 13-3 13 4v20c0 15-9 26-24 26H42c-9 0-14-5-19-13L9 63c-4-8 5-13 11-7l2 3V15c0-5 3-9 8-9z" fill="#fff3d0" stroke="#241a22" stroke-width="5" stroke-linejoin="round"/><path d="M39 47v14M57 48v13M72 54v9" fill="none" stroke="#241a22" stroke-width="4" stroke-linecap="round"/></svg>';
  function montrerMain() {
    if (main || !J.M || !J.M.zones || ecran || plan) return;
    const z = J.M.zones().find((q) => q.nom === 'plateau'); if (!z) return;
    main = el('div', 'fc-main', null, document.body);
    main.innerHTML = MAIN;
    main.style.left = z.x + 'px'; main.style.top = z.y + 'px';
    main.style.setProperty('--course', Math.round(z.w * .34) + 'px');
    main.addEventListener('animationend', rangerMain);
  }
  let veille = 0;
  function inviter(n) {
    rangerMain(); clearInterval(veille);
    if (!J.M || !J.M.invite) return;
    const oui = !lire('tire', false) && !!n && !n.armageddon && !n.libre;
    J.M.invite(oui);
    if (!oui) return;
    mainT = setTimeout(montrerMain, 1400);
    veille = setInterval(() => {
      if (J.m && J.m.tirs) { garder('tire', true); J.M.invite(false); rangerMain(); clearInterval(veille); }
      else if (J.M.tenu()) rangerMain();
    }, 120);
  }

  /* un niveau vient d'être chargé, d'où qu'il vienne : l'affiche et le plan s'effacent */
  (FC.surCharge = FC.surCharge || []).push((n) => { if (!pret) return; quitter(); fermerPlan(); inviter(n); });

  FC.accueil = {
    titre, maison,
    couvert: () => !!ecran,
    /* le jeu est prêt : les portes s'ouvrent (ou, sans affiche, les invitations commencent) */
    pret() { pret = true; if (ecran) remplir(); else inviter(J.niveau); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
