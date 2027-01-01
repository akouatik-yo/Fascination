/* Le domaine · le plan : un niveau à la fois (tracés de manoir/plans.js), l'île vue de dessus d'après le relief ; on touche un lieu pour y aller. */
(function () {
  'use strict';
  const DM = window.DM, el = DM.el, NS = 'http://www.w3.org/2000/svg';
  /* les lieux de l'île et le manoir vu d'en haut ; chaque centre est tiré des modules et des vues du lieu : le plan suit le terrain */
  const ILE = ['jetee', 'lagon', 'dunes', 'marais', 'bois', 'jardins'];
  function centre(id) {
    const d = DM.lieux[id], P = d.modules.length ? d.modules.map((m) => m.pos) : d.vues.map((v) => v.pos);
    return [0, 1].map((k) => P.reduce((n, p) => n + p[k], 0) / P.length);
  }
  /* le cadre : tout ce qui sort de l'eau */
  let cadre = null;
  function cadreIle() {
    if (cadre) return cadre;
    let a = -60, b = -40, c = 60, d = 40;
    if (DM.hauteur) for (let x = -400; x <= 600; x += 8) for (let y = -450; y <= 450; y += 8) if (DM.hauteur(x, y) > -30) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); }
    for (const id of ILE) if (DM.visitable(id)) { const [x, y] = centre(id); a = Math.min(a, x - 24); c = Math.max(c, x + 24); b = Math.min(b, y); d = Math.max(d, y); }   // (la jetée est sur pilotis, hors du relief)
    return (cadre = [a - 24, b - 24, c - a + 48, d - b + 64]);
  }
  const svg = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const couper = (t, max) => { const l = ['']; for (const m of t.split(' ')) { const d = l[l.length - 1]; if (!d) l[l.length - 1] = m; else if ((d + ' ' + m).length <= max) l[l.length - 1] = d + ' ' + m; else l.push(m); } return l; };
  function ecrire(s, x, y, texte, taille, max, cls) {
    const L = couper(texte, max), t = svg('text', { x, y: y - (L.length - 1) * taille * .55, 'font-size': taille, class: cls || 'dm-pl-nom' }, s);
    L.forEach((m, i) => { svg('tspan', { x, dy: i ? taille * 1.1 : 0 }, t).textContent = m; });
    return t;
  }
  let fond = null;
  /* l'île : la terre hors de l'eau, d'après le relief des volumes */
  function imageIle(x0, y0, l, p) {
    if (fond) return fond;
    const c = document.createElement('canvas'), pas = 3; c.width = Math.ceil(l / pas); c.height = Math.ceil(p / pas);
    const g = c.getContext('2d'), im = g.createImageData(c.width, c.height);
    for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
      const h = DM.hauteur ? DM.hauteur(x0 + i * pas, y0 + j * pas) : -34;
      const v = h > -30 ? (h > -12 ? [169, 181, 138] : h > -26 ? [186, 190, 146] : [227, 204, 152]) : h > -33 ? [150, 196, 204] : [118, 160, 178];
      im.data.set([v[0], v[1], v[2], 255], (j * c.width + i) * 4);
    }
    g.putImageData(im, 0, 0); return (fond = c.toDataURL());
  }
  const etatDe = (id) => (DM.ou() && DM.ou().lieu === id ? 'ici' : DM.garde.lire('vus', {})[id] ? 'vu' : 'neuf');
  const finis = {};
  function toucher(g, id) {
    if (!DM.visitable(id)) { g.classList.add('dm-pl-absent'); return; }
    g.classList.add('dm-pl-touche', 'dm-pl-' + etatDe(id)); g.dataset.lieu = id;
    if (finis[id]) g.classList.add('dm-pl-fini');
    g.addEventListener('click', () => { DM.fermerPanneau(); DM.aller(id); });
  }
  function dessinIle(boite) {
    const [x0, y0, l, p] = cadreIle();
    const s = svg('svg', { viewBox: `${x0} ${y0} ${l} ${p}`, class: 'dm-pl-svg' }, boite);
    const r = s.getBoundingClientRect(), t = Math.max(13, Math.min(26, 11 / (Math.min(r.width / l, r.height / p) || 1)));   // des noms d'au moins 11 px
    svg('image', { x: x0, y: y0, width: l, height: p, href: imageIle(x0, y0, l, p), preserveAspectRatio: 'none' }, s);
    const m = svg('g', {}, s); svg('path', { d: 'M-52 -30H58V12H6V24H-6V12H-52Z', class: 'dm-pl-sol' }, m);
    ecrire(m, 0, -2, 'Le manoir', t, 14);
    toucher(m, 'hall');
    for (const id of ILE) {
      if (!DM.visitable(id)) continue;
      const [x, y] = centre(id), g = svg('g', {}, s);
      svg('circle', { cx: x, cy: y, r: 17, class: 'dm-pl-sol' }, g);
      ecrire(g, x, y + 17 + t, DM.nomLieu(id).replace(' et le labyrinthe', '').replace(' et le phare', ''), t, 16);
      if (finis[id]) ecrire(g, x, y + 5, '★', 16, 2);
      toucher(g, id);
      if (etatDe(id) === 'ici') svg('circle', { cx: x, cy: y, r: 6, class: 'dm-pl-point' }, g);
    }
  }
  function dessinNiveau(boite, niveau) {
    const N = typeof PLANS !== 'undefined' ? PLANS[niveau] : null;
    if (!N) { el('p', '', boite, 'Le tracé de ce niveau manque.'); return; }
    const s = svg('svg', { class: 'dm-pl-svg' }, boite), monde = svg('g', {}, s), noms = [];
    for (const [id, d, x, y, , legende] of N.p) {
      const g = svg('g', {}, monde), lieu = (id === 'tour-o' ? 'foudre' : id), autreNiveau = DM.NOMS[lieu] && DM.niveauLieu(lieu) !== niveau;
      const chemin = svg('path', { d, class: 'dm-pl-sol' }, g);
      if (!DM.NOMS[lieu] || autreNiveau) { g.classList.add('dm-pl-decor'); if (autreNiveau && DM.visitable(lieu)) { g.classList.add('dm-pl-touche'); g.addEventListener('click', () => { DM.fermerPanneau(); DM.aller(lieu); }); } }
      else toucher(g, lieu);
      noms.push([g, x, y, legende || DM.nomLieu(lieu), chemin, lieu]);
    }
    const b = monde.getBBox(); s.setAttribute('viewBox', `${b.x - 2} ${b.y - 2} ${b.width + 4} ${b.height + 4}`);
    /* la taille des noms : lisible quel que soit l'écran */
    const r = s.getBoundingClientRect(), px = Math.min(r.width / (b.width + 4), r.height / (b.height + 4)) || 6, taille = Math.max(1.5, Math.min(3, 12 / px));
    for (const [g, x, y, nom, chemin, lieu] of noms) {
      if (g.classList.contains('dm-pl-decor') && lieu !== 'terrasse' && lieu !== 'le-cube' && lieu !== 'tunnel') continue;
      const c = chemin.getBBox(), court = nom.replace(/^(La|Le|Les) (chambre|grande|tour|salle|galerie|couloir)/i, '$2').replace(/^(La|Le|Les) /, '').replace(/^./, (a) => a.toUpperCase());
      const t = ecrire(g, x, y, court, taille, Math.max(7, Math.round(c.width / (taille * .55))));
      if (finis[lieu]) ecrire(g, x, y - taille * 2, '★', taille * 1.2, 2);
      if (etatDe(lieu) === 'ici' && !g.classList.contains('dm-pl-decor')) svg('circle', { cx: x, cy: y + t.childNodes.length * taille * .75, r: taille * .45, class: 'dm-pl-point' }, g);
    }
  }
  DM.plan = async (voulu) => {
    const P = DM.panneau('Le plan', 'plan'); if (!P) return;
    await Promise.all(Object.keys(DM.finies).map((id) => DM.sceneFinie(id).then((S) => { finis[id] = !!S; })));
    if (!P.p.isConnected) return;
    const ici = DM.ou() ? DM.niveauLieu(DM.ou().lieu) : 'ile';
    const onglets = el('div', 'dm-onglets'); P.p.insertBefore(onglets, P.corps);
    const corps = P.corps; corps.classList.add('dm-pl-corps');
    function voir(n) {
      for (const b of onglets.children) b.setAttribute('aria-pressed', String(b.dataset.niveau === n));
      corps.textContent = '';
      const dessin = el('div', 'dm-pl-dessin', corps), liste = el('div', 'dm-pl-liste', corps);
      if (n === 'ile') dessinIle(dessin); else dessinNiveau(dessin, n);
      const ids = Object.keys(DM.NOMS).filter((id) => DM.niveauLieu(id) === n);
      for (const id of ids) {
        const e = etatDe(id), b = DM.bouton('dm-b dm-pl-ligne dm-pl-' + e, liste, DM.nomLieu(id) + (finis[id] ? ' ★' : ''), () => { DM.fermerPanneau(); DM.aller(id); });
        b.dataset.lieu = id; b.disabled = !DM.visitable(id);
        el('small', '', b, !DM.visitable(id) ? 'pas encore bâti' : e === 'ici' ? 'tu es ici' : e === 'vu' ? 'visité' : 'pas encore vu');
      }
      el('p', 'dm-pl-legende', liste, '★ : pièce déjà finie. Touche un lieu pour y aller.');
    }
    for (const [n, nom] of DM.NIVEAUX) { const b = DM.bouton('dm-b', onglets, nom, () => voir(n)); b.dataset.niveau = n; }
    voir(voulu || ici);
  };
  DM.outils.push({ id: 'plan', nom: 'Plan', faire: () => DM.plan() });
})();
