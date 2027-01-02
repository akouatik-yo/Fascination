/* Le domaine · « Portes » : apprendre la maison sans le plan (CONTRAT.md § 8).
   Le bouton (à côté de Plan et Menu) ouvre une rangée des portes du lieu : l'image de la porte, découpée dans la vue qui la montre, et où elle mène.
   On en touche une : le regard se tourne vers elle (en changeant de vue s'il le faut), on reste devant un instant, on la franchit ; un second toucher abrège.
   Les passages secrets n'y sont jamais, sauf une fois pris : en dernier, sans nom. Dans chaque vue, un petit repère au bord dit de quel côté
   est la porte la plus proche quand rien ne la montre. DM.portes.ouvrir() · .fermer() · .liste() · .franchir(porte) · .passer(de, vers) */
(function () {
  'use strict';
  const DM = window.DM, el = DM.el, RAD = Math.PI / 180, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const P = (DM.portes = {});

  /* ---------- les portes passées ---------- */
  const passees = () => DM.garde.lire('portes', {});
  const lieuDe = (vers) => String(vers).split('/')[0];
  P.passer = (de, vers) => {
    if (!de || !vers || vers.startsWith('module:')) return;
    const g = passees(), a = lieuDe(vers); g[de + '>' + a] = 1; g[a + '>' + de] = 1; DM.garde.ecrire('portes', g);
  };

  /* ---------- le lieu où l'on est : ses vues et ses portes, dans un même repère (x, hauteur, z ; azimut 0 = nord) ---------- */
  function ici() {
    const E = DM.interne(); if (!E || !E.lieu) return null;
    if (E.mode === 'scene') {
      const m = window.MANOIR.interne(); if (!m || !m.o || !m.vue) return null;
      const S = m.reve && m.sceneReelle ? m.sceneReelle : m.scene, r = m.regard;
      return { E, m, mode: 'scene', chemin: S.chemin, vues: S.lieux.vues.map((v) => ({ id: v.id, pos: v.pos, az: v.az, el: v.el || 0 })), vue: m.vue.id, az: r.az / RAD, el: r.el / RAD,
        brutes: (m.o.sorties || []).map((s) => ({ vers: s.vers, nom: s.nom, pos: s.pos, de: s.de, secret: /dm-secret/.test(s.classe || '') })) };
    }
    const d = DM.lieux[E.lieu];
    return { E, mode: 'volumes', vues: d.vues.map((v) => ({ id: v.id, pos: [v.pos[0], v.pos[2], v.pos[1]], az: v.az, el: v.el || 0 })), vue: E.vue.id, az: E.regard.az, el: E.regard.el,
      brutes: d.passages.map((p) => ({ vers: p.vers, nom: p.nom, pos: [p.pos[0], p.pos[2], p.pos[1]], de: p.de, secret: !!p.secret })) };
  }
  /* direction d'un point vu d'une vue : écart d'azimut et de hauteur (degrés) à son centre, distance */
  /* le milieu d'une porte : un point posé au sol est devant elle, un point déjà en hauteur en est le milieu */
  const milieu = (pos, solDeVue) => (pos[1] - solDeVue < 0.35 ? 0.85 : 0);
  function viser(vue, pos, haut = milieu(pos, vue.pos[1] - 1.6)) {
    const x = pos[0] - vue.pos[0], y = pos[1] + haut - vue.pos[1], z = pos[2] - vue.pos[2], plat = Math.hypot(x, z);
    return { az: ((Math.atan2(x, -z) / RAD - vue.az + 540) % 360) - 180, el: Math.atan2(y, plat) / RAD - vue.el, dist: Math.hypot(plat, y) };
  }
  /* la vue et l'endroit d'où une porte se montre le mieux : une vue qui l'annonce, de face, ni trop près ni trop loin */
  function montre(L, porte) {
    let m = null;
    for (const p of porte.places) for (const v of L.vues) {
      const a = viser(v, p.pos), annonce = !p.de || [].concat(p.de).includes(v.id);
      const note = Math.max(0, Math.abs(a.az) - 12) * 1.4 + Math.abs(a.dist - 5.5) * 3 + (a.dist < 2 ? 60 : 0) + (annonce ? 0 : 70) + (Math.abs(a.az) > 60 ? 200 : 0);
      if (!m || note < m.note) m = { vue: v, pos: p.pos, annonce, note, ...a };
    }
    return m;
  }
  /* la liste montrée : les passages d'abord ; les secrets seulement une fois pris, en dernier, sans nom */
  P.liste = () => {
    const L = ici(); if (!L) return [];
    const g = passees(), par = new Map();
    for (const s of L.brutes) {
      if (String(s.vers).startsWith('module:')) continue;
      let q = par.get(s.vers);
      if (!q) par.set(s.vers, (q = { vers: s.vers, lieu: lieuDe(s.vers), passage: s.nom, secret: true, places: [] }));
      q.secret = q.secret && s.secret; q.places.push(s);
    }
    return [...par.values()].map((q) => Object.assign(q, { passee: !!g[L.E.lieu + '>' + q.lieu], nom: q.secret ? '' : DM.nomLieu(q.lieu) }))
      .filter((q) => DM.visitable(q.lieu) && (!q.secret || q.passee)).sort((a, b) => a.secret - b.secret);
  };

  /* ---------- les images : la porte, découpée dans le panorama de la vue qui la montre ; en maquette, un dessin ---------- */
  const images = new Map(), panos = new Map();
  const LP = 150 * RAD, HP = 84 * RAD, IL = 176, IH = 200;
  const blobDe = (url) => {
    if (!panos.has(url)) { panos.set(url, DM.lireBlob(url)); if (panos.size > 4) panos.delete(panos.keys().next().value); }
    return panos.get(url);
  };
  async function decoupe(url, vue, pos, large) {
    const B = window.MR.base(vue.az * RAD, vue.el * RAD), d = window.MR.V3.unite([pos[0] - vue.pos[0], pos[1] + milieu(pos, vue.pos[1] - 1.6) - vue.pos[1], pos[2] - vue.pos[2]]), dot = window.MR.V3.dot;
    const x = dot(d, B.d), y = dot(d, B.h), z = dot(d, B.f), u = 0.5 + Math.atan2(x, z) / LP, v = 0.5 - Math.asin(borne(y, -1, 1)) / HP;
    const b = await blobDe(url), entier = await createImageBitmap(b), W = entier.width, H = entier.height;
    const dist = Math.hypot(pos[0] - vue.pos[0], pos[2] - vue.pos[2]), angle = large ? 0.55 : borne(Math.atan(1.45 / Math.max(1.5, dist)), 0.13, 0.5);
    const h = Math.min(H, (2 * angle / HP) * H), l = Math.min(W, h * IL / IH), c = document.createElement('canvas'); c.width = IL; c.height = IH;
    const cx = large ? W / 2 : borne(u * W, l / 2, W - l / 2), cy = large ? H / 2 : borne(v * H, h / 2, H - h / 2);
    c.getContext('2d').drawImage(entier, cx - l / 2, cy - h / 2, l, h, 0, 0, IL, IH); entier.close();
    return c;
  }
  /* en maquette, un dessin : une porte de bois à la teinte de l'étage où elle mène ; dehors, un sentier */
  const TEINTES = { rdc: ['#8a5a36', '#5d3a22'], etage: ['#5f7a4e', '#3d5333'], combles: ['#4e6c8c', '#324a64'], 'sous-sol': ['#6d6670', '#46414a'] };
  function dessin(porte) {
    const c = document.createElement('canvas'); c.width = IL; c.height = IH; const g = c.getContext('2d'), t = TEINTES[DM.niveauLieu(porte.lieu)];
    const forme = (pts, f) => { g.fillStyle = f; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    if (!t) {
      const ciel = g.createLinearGradient(0, 0, 0, IH); ciel.addColorStop(0, '#6f7fae'); ciel.addColorStop(0.55, '#efcfae'); g.fillStyle = ciel; g.fillRect(0, 0, IL, IH);
      forme([[0, 112], [52, 92], [110, 108], [IL, 90], [IL, IH], [0, IH]], '#6f8a55'); forme([[0, 140], [90, 122], [IL, 146], [IL, IH], [0, IH]], '#57713f');
      forme([[48, IH], [132, IH], [104, 168], [128, 138], [96, 114], [90, 108], [86, 114], [108, 138], [72, 166]], '#d9c295');
    } else {
      g.fillStyle = '#2b2430'; g.fillRect(0, 0, IL, IH);
      const arche = (m, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(m, IH); g.lineTo(m, IL / 2); g.arc(IL / 2, IL / 2, IL / 2 - m, Math.PI, 0); g.lineTo(IL - m, IH); g.fill(); };
      arche(12, '#b9a785'); arche(26, t[0]);
      g.strokeStyle = t[1]; g.lineWidth = 4; for (const x of [57, 88, 119]) { g.beginPath(); g.moveTo(x, x === 88 ? 27 : 38); g.lineTo(x, IH); g.stroke(); }
      g.fillStyle = t[1]; g.fillRect(28, 92, 120, 9); g.fillRect(28, 160, 120, 9);
      g.fillStyle = '#d9a441'; g.beginPath(); g.arc(128, 128, 8, 0, 2 * Math.PI); g.fill();
    }
    return c;
  }
  async function image(L, porte) {
    const m = montre(L, porte), cle = L.mode + '|' + L.E.lieu + '|' + porte.vers;
    if (!images.has(cle)) {
      const p = L.mode === 'scene' ? decoupe(L.chemin + '/' + m.vue.id + '.webp', m.vue, m.pos) : Promise.resolve(dessin(porte));
      images.set(cle, p.catch((e) => { console.warn('porte ' + cle + ' : ' + e.message); images.delete(cle); return null; }));
    }
    return images.get(cle);
  }
  /* déjà passée : un rond montre l'autre côté */
  async function autreCote(porte) {
    const S = await DM.sceneFinie(porte.lieu); if (!S) return null;
    const vue = porte.vers.split('/')[1], id = S.vues.includes(vue) ? vue : S.vues[0], cle = 'cote|' + porte.lieu + '/' + id;
    if (!images.has(cle)) images.set(cle, decoupe(DM.cheminScenes + S.f.scene + '/' + id + '.webp', { pos: [0, 0, 0], az: 0, el: 0 }, [0, 0, -5], true).catch(() => { images.delete(cle); return null; }));
    return images.get(cle);
  }
  const copie = (c, cls, parent) => { const n = el('canvas', cls, parent); n.width = c.width; n.height = c.height; n.getContext('2d').drawImage(c, 0, 0); return n; };

  /* ---------- la rangée ---------- */
  let boite = null;
  P.ouverte = () => !!boite;
  P.fermer = () => { if (!boite) return false; boite.remove(); boite = null; const h = DM.hote(); if (h) h.classList.remove('dm-portes-la'); return true; };
  P.ouvrir = () => {
    if (P.fermer()) return;
    const L = ici(), h = DM.hote(); if (!L || L.E.occupe) return;
    DM.retour(); effacerRepere(); h.classList.add('dm-portes-la');
    boite = el('div', 'dm-portes', h); boite.setAttribute('role', 'toolbar'); boite.setAttribute('aria-label', 'Les portes d’ici');
    const portes = P.liste();
    if (!portes.length) el('span', 'dm-porte-rien', boite, 'Aucune porte en vue.');
    let file = Promise.resolve(); const moi = boite;
    for (const q of portes) {
      const b = DM.bouton('dm-porte' + (q.passee ? ' dm-passee' : '') + (q.secret ? ' dm-cachee' : ''), boite, null, () => P.franchir(q));
      b.dataset.vers = q.vers; b.setAttribute('aria-label', q.nom ? 'Vers ' + q.nom : 'Un passage que tu connais');
      const cadre = el('span', 'dm-porte-image', b);
      if (q.nom) el('span', 'dm-porte-nom', b, q.nom);
      /* les images l'une après l'autre : un seul panorama décodé à la fois */
      file = file.then(async () => {
        if (boite !== moi) return;
        const c = await image(L, q); if (c && boite === moi) copie(c, '', cadre);
        if (q.passee && boite === moi) { el('span', 'dm-poignee', cadre); const a = await autreCote(q); if (a && boite === moi) copie(a, 'dm-autre', cadre); }
      }).catch((e) => console.warn(e));
    }
    const premier = boite.querySelector('button'); if (premier) premier.focus({ preventScroll: true });
  };

  /* ---------- franchir ---------- */
  let course = null;
  P.enRoute = () => !!course;
  P.franchir = async (q) => {
    if (course) { course.vite = true; return false; }
    const c = (course = { vite: false }), h = DM.hote(); let L = ici(); P.fermer(); effacerRepere();
    if (!L || !h) { course = null; return false; }
    /* tant qu'on est en chemin, un toucher abrège (et ne touche rien d'autre) */
    const presser = (ev) => { ev.stopPropagation(); ev.preventDefault(); c.vite = true; };
    h.addEventListener('pointerdown', presser, true);
    const patienter = async (ms, fini) => { const t0 = performance.now(); while (!c.vite && performance.now() - t0 < ms && !(fini && fini())) await attendre(40); };
    const depart = L.E.lieu;
    try {
      /* d'ici si la vue courante l'a devant elle (le regard peut la rejoindre), sinon par la vue qui la montre */
      const vueIci = L.vues.find((v) => v.id === L.vue);
      let cible = null;
      if (vueIci) for (const p of q.places) { const a = viser(vueIci, p.pos); if ((!p.de || [].concat(p.de).includes(L.vue)) && Math.abs(a.az) < 58 && a.dist > 1.6 && (!cible || a.dist < cible.dist)) cible = { vue: vueIci, pos: p.pos, ...a }; }
      if (!cible) {
        cible = montre(L, q);
        if (cible.vue.id !== L.vue) {
          await DM.aller(depart + '/' + cible.vue.id);
          if (L.mode === 'scene') { const t0 = performance.now(); while (window.MANOIR.etat().occupe && performance.now() - t0 < 4000) await attendre(40); }
          L = ici(); if (!L || L.E.lieu !== depart) return false;
        }
      }
      if (L.mode === 'scene') {
        window.MANOIR.regarder(cible.az, borne(cible.el, -10, 14));
        const r = window.MANOIR.interne().regard;
        await patienter(3200, () => Math.abs(r.az - r.baz) < 0.015 && Math.abs(r.el - r.bel) < 0.015);
      } else {
        const r = L.E.regard; r.baz = borne(cible.az, -70, 70); r.bel = borne(cible.el, -25, 35); DM.tourner(0, 0);
        await patienter(3200, () => Math.abs(r.az - r.baz) < 0.8);
      }
      await patienter(500);
      P.passer(depart, q.vers);
      return await DM.aller(q.vers);
    } finally { h.removeEventListener('pointerdown', presser, true); course = null; }
  };

  /* ---------- le repère au bord : la porte la plus proche, quand rien ne la montre ---------- */
  let repere = null, tRepere = 0, vueDite = '';
  function effacerRepere() { clearTimeout(tRepere); if (repere) { repere.remove(); repere = null; } }
  function signaler() {
    effacerRepere();
    const L = ici(), h = DM.hote(); if (!L || !h || boite || course || h.classList.contains('dm-accueillant') || h.querySelector('.dm-panneau')) return;
    const v = L.vues.find((x) => x.id === L.vue); if (!v) return;
    let m = null;
    for (const q of P.liste()) if (!q.secret) for (const p of q.places) { const a = viser(v, p.pos), loin = Math.hypot(a.dist, 2.5 * (p.pos[1] - (v.pos[1] - 1.6))); if (!m || loin < m.loin) m = { q, loin, pos: p.pos, ...a }; }   // (un étage compte : la porte d’à côté avant celle du dessus)
    if (!m) return;
    const ecart = ((m.az - L.az + 540) % 360) - 180, demi = L.mode === 'scene' ? Math.atan(L.m.tx) / RAD : (v.champ || 45);
    if (Math.abs(ecart) < demi * 0.9) return;   // dans le champ
    /* déjà annoncée par la vue (le cercle de cette porte, au bord avec son nom) : on n'en ajoute pas un second */
    const annoncee = L.brutes.some((s) => s.vers === m.q.vers && (!s.de || [].concat(s.de).includes(L.vue)));
    if (annoncee) return;
    const b = (repere = DM.bouton('dm-repere-porte ' + (ecart < 0 ? 'dm-a-gauche' : 'dm-a-droite'), h, null, () => P.franchir(m.q)));
    el('i', '', b, ecart < 0 ? '‹' : '›'); el('span', '', b, m.q.nom); b.setAttribute('aria-label', 'Porte vers ' + m.q.nom);
    tRepere = setTimeout(effacerRepere, 6000);
  }
  setInterval(() => {
    const E = DM.interne && DM.interne(); if (!E || !E.lieu || E.enPause) { if (!E) { vueDite = ''; boite = repere = null; } return; }
    const ou = DM.ou(); if (!ou) return;
    const k = E.mode + '|' + ou.lieu + '/' + ou.vue + (E.hote.classList.contains('dm-accueillant') ? '|accueil' : '');
    if (E.occupe || (E.mode === 'scene' && window.MANOIR.etat() && window.MANOIR.etat().occupe)) { effacerRepere(); return; }
    if (k !== vueDite) { vueDite = k; P.fermer(); signaler(); }
  }, 300);

  /* le bouton, à côté de « Plan » ; un toucher ailleurs referme la rangée */
  DM.outils.push({ id: 'portes', nom: 'Portes', faire: () => P.ouvrir() });
  addEventListener('pointerdown', (ev) => { if (boite && ev.target && ev.target.closest && !ev.target.closest('.dm-portes,.dm-haut')) P.fermer(); }, true);
})();
