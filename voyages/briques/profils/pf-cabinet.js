/* Voyages · profils — le cabinet d'un visiteur : pour l'instant une pièce grise, avec les seules structures indispensables
   (tringles pour les images, étagères pour les objets, socle pour les sons). Elle sera refaite avec l'architecture de la boutique.
   La disposition ({ places: { clé: n° }, cote: [clés] }) est gardée avec le profil (PF.note / PF.noter). */
(function () {
  'use strict';
  const PF = (window.PF = window.PF || {});
  const BT = window.BT, UI = PF.ui;
  if (!BT || !UI) return;
  const { el, bouton, son, date } = UI;
  const SVG = 'http://www.w3.org/2000/svg';
  const GENRES = ['image', 'objet', 'son'];
  const genre = (c) => (GENRES.includes(c.genre) ? c.genre : 'objet');
  const cleDe = (c) => c.module + '/' + c.cle;

  let ouvert = null;
  async function cabinet(id) {
    if (ouvert) return;
    const moi = PF.courant(); id = id || moi.id;
    const p = PF.liste().find((x) => x.id === id); if (!p) return;
    const visite = id !== moi.id;
    let liste = null, D = { places: {}, cote: [] }, travee = 0, tiroir = false, porte = null;
    const q = UI.ecran({ nom: 'cabinet', opaque: true, retour: () => { if (tiroir) { tiroir = false; dessiner(); return true; } return false; }, fini: () => { ouvert = null; window.removeEventListener('resize', dessiner); } });
    ouvert = q;
    const salle = el('div', 'pf-salle', q.el);
    son('porte', 0.3);

    /* ---------- la géométrie de la pièce, à la taille de l'écran ---------- */
    let G;
    function mesurer() {
      const W = innerWidth, H = innerHeight;
      const bx = Math.round(W * 0.085), by = Math.round(Math.max(52, H * 0.09)), bw = W - 2 * bx, bh = Math.round(H * 0.71) - by;
      // à gauche du mur du fond les tringles, à droite les étagères ; au sol le socle
      const wImg = Math.round(bw * 0.6), colsI = W > H ? 4 : 2, rangsI = 2, colsO = W > H ? 3 : 2, rangsO = 2;
      const images = [], objets = [], sons = [];
      const li = wImg / colsI, hi = bh / rangsI;
      for (let r = 0; r < rangsI; r++) for (let c = 0; c < colsI; c++) images.push({ x: bx + c * li + li * 0.07, y: by + r * hi + hi * 0.13, l: li * 0.86, h: hi * 0.82 });
      const ox = bx + wImg + bw * 0.03, wo = bw - wImg - bw * 0.055, lo = wo / colsO;
      for (let r = 0; r < rangsO; r++) for (let c = 0; c < colsO; c++) objets.push({ x: ox + c * lo + lo * 0.04, y: by + r * hi + hi * 0.14, l: lo * 0.92, h: hi * 0.73 });
      // le socle des sons, au premier plan, entièrement sous le mur du fond ; la place du bouton « De côté » reste libre
      const ns = W > H ? 6 : 4, sl = Math.min(bw * 0.74, W - (W > H ? 270 : 40)), sx = (W - sl) / 2, ls = sl / ns;
      const dessus = H - Math.max(36, H * 0.09), sh = Math.min(ls * 0.84, dessus - (by + bh) - 3);
      for (let i = 0; i < ns; i++) sons.push({ x: sx + i * ls + ls * 0.08, y: dessus - sh, l: ls * 0.84, h: sh });
      G = { W, H, bx, by, bw, bh, wImg, ox, wo, hi, rangsI, rangsO, socle: { x: sx, l: sl, y: dessus, h: H - dessus - 6 }, places: { image: images, objet: objets, son: sons } };
    }

    function decor() {
      const { W, H, bx, by, bw, bh, wImg, ox, wo, hi, socle } = G;
      const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'pf-murs');
      const poly = (pts, f) => `<polygon points="${pts.map((a) => a.join(',')).join(' ')}" fill="${f}"/>`;
      const g = (id2, a, b, v) => `<linearGradient id="${id2}" x1="0" y1="0" x2="${v ? 0 : 1}" y2="${v ? 1 : 0}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
      const bas = by + bh, sol = H;
      let h = '<defs>' + g('pfm', '#a2a2a2', '#909090', 1) + g('pfg', '#6d6d6d', '#8a8a8a') + g('pfd', '#828282', '#676767') + g('pfs', '#5e5e5e', '#7c7c7c', 1) + g('pfp', '#4a4a4a', '#606060', 1) + '</defs>';
      h += poly([[0, 0], [W, 0], [bx + bw, by], [bx, by]], 'url(#pfp)');
      h += poly([[0, 0], [bx, by], [bx, bas], [0, sol]], 'url(#pfg)');
      h += poly([[W, 0], [bx + bw, by], [bx + bw, bas], [W, sol]], 'url(#pfd)');
      h += poly([[bx, by], [bx + bw, by], [bx + bw, bas], [bx, bas]], 'url(#pfm)');
      h += poly([[bx, bas], [bx + bw, bas], [W, sol], [0, sol]], 'url(#pfs)');
      // arêtes
      h += `<path d="M0 0L${bx} ${by}H${bx + bw}L${W} 0M${bx} ${by}V${bas}H${bx + bw}V${by}M${bx} ${bas}L0 ${sol}M${bx + bw} ${bas}L${W} ${sol}" fill="none" stroke="#4e4e4e" stroke-width="1.5" opacity=".8"/>`;
      // tringles : une par rang d'images, et leur retour sur les murs de côté
      for (let r = 0; r < G.rangsI; r++) {
        const y = by + r * hi + hi * 0.06;
        h += `<rect x="${bx + 6}" y="${y + 4}" width="${wImg - 12}" height="3" fill="#000" opacity=".16"/><rect x="${bx + 6}" y="${y}" width="${wImg - 12}" height="4" rx="2" fill="#565656"/><rect x="${bx + 6}" y="${y}" width="${wImg - 12}" height="1.3" fill="#c4c4c4"/>`;
        h += `<circle cx="${bx + 8}" cy="${y + 2}" r="4.5" fill="#4a4a4a"/><circle cx="${bx + wImg - 8}" cy="${y + 2}" r="4.5" fill="#4a4a4a"/>`;
        const vers = (x) => y + (y - H * 0.42) * (x === 0 ? bx : W - (bx + bw)) / (bw / 2) * 0.9;
        h += `<path d="M${bx - bx * 0.12} ${vers(0) * 0.12 + y * 0.88}L${bx * 0.14} ${vers(0)}M${bx + bw + (W - bx - bw) * 0.12} ${vers(1) * 0.12 + y * 0.88}L${W - bx * 0.14} ${vers(1)}" stroke="#4c4c4c" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
      }
      // étagères
      for (const x of [ox - 2, ox + wo - 3]) h += `<rect x="${x}" y="${by + hi * 0.2}" width="5" height="${hi * 1.78}" fill="#6a6a6a"/>`;
      for (let r = 0; r < G.rangsO; r++) {
        const y = by + r * hi + hi * 0.87, e = Math.max(7, H * 0.014);
        h += `<polygon points="${ox - 10},${y} ${ox + wo + 10},${y} ${ox + wo + 4},${y - e} ${ox - 4},${y - e}" fill="#bdbdbd"/><rect x="${ox - 10}" y="${y}" width="${wo + 20}" height="${e}" fill="#767676"/><rect x="${ox - 4}" y="${y + e}" width="${wo + 14}" height="${e * 0.9}" fill="#000" opacity=".16"/>`;
      }
      // le socle des sons
      const e = G.socle.h;
      h += `<ellipse cx="${socle.x + socle.l / 2}" cy="${socle.y + e + 4}" rx="${socle.l * 0.54}" ry="${Math.max(8, e * 0.35)}" fill="#000" opacity=".24"/>`;
      h += `<polygon points="${socle.x},${socle.y} ${socle.x + socle.l},${socle.y} ${socle.x + socle.l - 10},${socle.y - 12} ${socle.x + 10},${socle.y - 12}" fill="#b4b4b4"/><rect x="${socle.x}" y="${socle.y}" width="${socle.l}" height="${e}" fill="#7a7a7a"/><rect x="${socle.x}" y="${socle.y}" width="${socle.l}" height="2" fill="#cfcfcf" opacity=".7"/>`;
      s.innerHTML = h; return s;
    }

    /* ---------- les places ---------- */
    const cote = () => new Set(D.cote);
    function ranger() { // chaque création visible a une place ; les nouvelles prennent la première libre de leur genre
      const mis = cote(), prises = { image: new Set(), objet: new Set(), son: new Set() }, places = {};
      const vives = liste.filter((c) => !mis.has(cleDe(c)));
      for (const c of vives) { const n = D.places[cleDe(c)], g = genre(c); if (Number.isInteger(n) && n >= 0 && !prises[g].has(n)) { prises[g].add(n); places[cleDe(c)] = n; } }
      const suivant = { image: 0, objet: 0, son: 0 };
      for (const c of vives) { const k = cleDe(c), g = genre(c); if (places[k] !== undefined) continue; while (prises[g].has(suivant[g])) suivant[g]++; places[k] = suivant[g]; prises[g].add(suivant[g]); }
      D.places = places;
    }
    const garder = () => { if (!visite && PF.noter) PF.noter('cabinet', D, id).catch((e) => console.warn(e)); };
    const nbTravees = () => { let n = 1; if (!liste) return n; const mis = cote(); for (const c of liste) { if (mis.has(cleDe(c))) continue; const g = genre(c); n = Math.max(n, Math.floor(D.places[cleDe(c)] / G.places[g].length) + 1); } return n; };

    function image(parent, c) {
      const src = typeof c.vignette === 'string' ? c.vignette : c.vignette instanceof Blob ? URL.createObjectURL(c.vignette) : c.vignette && c.vignette.toDataURL ? c.vignette.toDataURL() : null;
      const rien = () => el('span', 'pf-sans', parent, genre(c) === 'son' ? '♪' : (c.nom || '?').charAt(0));
      if (!src) return rien();
      const i = el('img', '', parent); i.alt = ''; i.draggable = false; i.decoding = 'async'; i.src = src;
      i.addEventListener('error', () => { i.remove(); rien(); });
    }
    function oeuvre(c, r) {
      const g = genre(c), d = el('div', 'pf-oeuvre ' + g, salle);
      d.style.left = r.x + 'px'; d.style.top = r.y + 'px'; d.style.width = r.l + 'px'; d.style.height = r.h + 'px';
      d.tabIndex = 0; d.setAttribute('role', 'button'); d.setAttribute('aria-label', c.nom || 'création');
      const v = el('div', 'v', d);
      if (g === 'image') { el('i', 'fil', d); image(v, c); }
      else if (g === 'son') { const o = el('div', 'disque', v); image(o, c); el('i', 'trou', o); }
      else image(v, c);
      el('div', 'n', d, c.nom || '');
      saisir(d, c);
      return d;
    }

    /* toucher = regarder ; glisser = changer de place */
    function saisir(d, c) {
      let x0 = 0, y0 = 0, fantome = null, pid = null, attente = null, bord = 0;
      const g = genre(c);
      const fin = (ev, annule) => {
        if (pid === null) return; pid = null; clearTimeout(attente);
        const f = fantome; fantome = null;
        if (!f) { if (!annule) regarder(c); return; }
        f.remove(); d.classList.remove('partie'); salle.classList.remove('en-main');
        if (annule) return;
        const x = ev.clientX, y = ev.clientY, z = salle.querySelector('.pf-reserve');
        if (z) { const b = z.getBoundingClientRect(); if (x >= b.left - 8 && x <= b.right + 8 && y >= b.top - 8 && y <= b.bottom + 8) { mettreDeCote(c); return; } }
        let n = -1, m = 1e9;
        G.places[g].forEach((r, i) => { const dd = Math.hypot(x - (r.x + r.l / 2), y - (r.y + r.h / 2)); if (dd < m) { m = dd; n = i; } });
        const r = G.places[g][n];
        if (n < 0 || m > Math.max(r.l, r.h) * 1.1) { dessiner(); return; }
        const cible = travee * G.places[g].length + n, k = cleDe(c), ancienne = D.places[k];
        const autre = liste.find((o) => genre(o) === g && D.places[cleDe(o)] === cible && !cote().has(cleDe(o)));
        if (autre && autre !== c) D.places[cleDe(autre)] = ancienne;
        D.places[k] = cible; son('bois', 0.3); garder(); dessiner();
      };
      d.addEventListener('pointerdown', (ev) => { if (pid !== null || ev.button > 0) return; pid = ev.pointerId; x0 = ev.clientX; y0 = ev.clientY; try { d.setPointerCapture(pid); } catch (e) { /* */ } });
      d.addEventListener('pointermove', (ev) => {
        if (ev.pointerId !== pid || visite) return;
        if (!fantome) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 10) return;
          fantome = d.cloneNode(true); fantome.classList.add('fantome'); q.el.appendChild(fantome); d.classList.add('partie'); salle.classList.add('en-main');
        }
        fantome.style.left = ev.clientX - fantome.offsetWidth / 2 + 'px'; fantome.style.top = ev.clientY - fantome.offsetHeight / 2 + 'px';
        // tenue au bord de l'écran : on passe à la travée voisine
        const sens = ev.clientX < 44 ? -1 : ev.clientX > innerWidth - 44 ? 1 : 0;
        if (sens !== bord) {
          bord = sens; clearTimeout(attente);
          if (sens) attente = setTimeout(() => { const t = travee + sens; if (t >= 0 && t <= nbTravees()) { travee = t; son('froisse', 0.3); dessiner(d); } bord = 0; }, 700);
        }
      });
      d.addEventListener('pointerup', (ev) => { if (ev.pointerId === pid) fin(ev); });
      d.addEventListener('pointercancel', (ev) => { if (ev.pointerId === pid) fin(ev, true); });
      d.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') regarder(c); });
    }

    function mettreDeCote(c) { const k = cleDe(c); if (!D.cote.includes(k)) D.cote.push(k); delete D.places[k]; son('bois', 0.35); garder(); dessiner(); }

    function regarder(c) {
      son('tic', 0.3);
      const def = PF.definitions[c.module] || {};
      UI.carton(null, (corps) => {
        const v = el('div', 'pf-vue-oeuvre ' + genre(c), corps); image(v, c);
        el('div', 'pf-plume pf-menu-nom', corps, c.nom || '');
        const d = c.date ? date(c.date) : '';
        el('div', 'pf-menu-note', corps, (def.nom || c.module) + (d ? ' · ' + d : ''));
      }, visite ? [['Refermer', '', (k) => k.fermer()]] : [
        ['Mettre de côté', '', (k) => { k.fermer(); mettreDeCote(c); }],
        ['Rouvrir', 'or', (k) => { k.fermer(); UI.fermerTout(); if (!PF.rouvrir(c)) UI.dire('Cette création ne veut pas se rouvrir pour l’instant.'); }],
      ]).el.classList.add('gris');
    }

    /* ---------- dessiner ---------- */
    function dessiner(garde) {
      if (q.ferme) return;
      mesurer();
      const tenu = garde && garde.nodeType === 1 ? garde : null; // l'œuvre en main reste dans la page : son doigt aussi
      for (const x of Array.from(salle.children)) if (x !== tenu) x.remove(); else x.style.visibility = 'hidden';
      salle.appendChild(decor());
      const tete = el('div', 'pf-cab-tete', salle);
      bouton('pf-gris', tete, '‹ Sortir', () => q.fermer(), 'Sortir du cabinet');
      el('div', 'pf-cab-titre', tete, (visite ? 'Le cabinet ' + (/^[aeiouyàâäéèêëîïôöùûü]/i.test(p.nom) ? 'd’' : 'de ') : 'Mon cabinet · ') + p.nom);
      if (!liste) return;
      const mis = cote();
      for (const c of liste) {
        if (mis.has(cleDe(c))) continue;
        const g = genre(c), par = G.places[g].length, n = D.places[cleDe(c)];
        if (Math.floor(n / par) === travee) oeuvre(c, G.places[g][n % par]);
      }
      if (!liste.length) el('div', 'pf-cab-vide', salle, visite ? 'Rien n’est encore accroché ici.' : 'Les tringles attendent. Ce que tu fabriques dans la boutique viendra s’accrocher ici.');
      const t = nbTravees();
      if (travee > 0) bouton('pf-gris pf-travee g', salle, '‹', () => { travee--; son('froisse', 0.25); dessiner(); }, 'Travée précédente');
      if (travee < t - 1) bouton('pf-gris pf-travee d', salle, '›', () => { travee++; son('froisse', 0.25); dessiner(); }, 'Travée suivante');
      if (t > 1) el('div', 'pf-cab-folio', salle, (travee + 1) + ' / ' + Math.max(t, travee + 1));
      if (!visite) {
        const b = bouton('pf-gris pf-reserve', salle, 'De côté : ' + D.cote.filter((k) => liste.some((c) => cleDe(c) === k)).length, () => { tiroir = !tiroir; son('bois', 0.3); dessiner(); }, 'Ce qui est mis de côté');
        b.title = 'Glisse une création ici pour la mettre de côté';
      }
      if (tiroir) {
        const f = el('div', 'pf-tiroir', salle);
        const h = el('div', 'pf-tiroir-tete', f); el('b', '', h, 'Mis de côté'); bouton('pf-gris', h, 'Refermer', () => { tiroir = false; dessiner(); });
        const g = el('div', 'pf-tiroir-liste', f);
        const l = liste.filter((c) => mis.has(cleDe(c)));
        if (!l.length) el('p', '', g, 'Rien de côté. Glisse une création sur le bouton « De côté » pour la ranger ici.');
        for (const c of l) {
          const b = bouton('pf-range ' + genre(c), g, '', () => { D.cote = D.cote.filter((k) => k !== cleDe(c)); ranger(); travee = Math.floor(D.places[cleDe(c)] / G.places[genre(c)].length); son('bois', 0.3); garder(); dessiner(); }, 'Remettre');
          const v = el('span', 'v', b); image(v, c); el('span', 'n', b, c.nom || ''); el('span', 'r', b, 'Remettre');
        }
      }
    }
    dessiner();
    window.addEventListener('resize', dessiner);
    try {
      const [l, d] = await Promise.all([PF.creations(id), PF.note ? PF.note('cabinet', id) : null]);
      liste = l.slice(); if (d) D = { places: Object.assign({}, d.places), cote: (d.cote || []).slice() };
    } catch (e) { UI.erreur(e); liste = []; }
    if (q.ferme) return;
    mesurer(); ranger(); garder(); dessiner();
  }
  UI.cabinet = cabinet;
})();
