/* L'Auberge des témoins incompatibles · noyau (voir CONTRAT.md).
   La globale AU, les registres, le codage des états, le hasard reproductible, les images incluses, la toile,
   le motif de dérive périphérique, le `ctx` des bancs, le panneau de réglages et AU.seul (un banc seul dans sa page). */
(function (g) {
  'use strict';
  const AU = (g.AU = g.AU || {});
  AU.bancs = AU.bancs || {};
  AU.illusions = AU.illusions || {};
  AU.images = AU.images || {};
  const N = (AU.noyau = AU.noyau || {});

  const TYPES = { f32: Float32Array, u8: Uint8Array, u16: Uint16Array, u32: Uint32Array };
  N.coder = function (ta) {
    const t = ta instanceof Float32Array ? 'f32' : ta instanceof Uint16Array ? 'u16' : ta instanceof Uint32Array ? 'u32' : 'u8';
    const o = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength);
    let s = '';
    for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000));
    return { t, n: ta.length, b64: btoa(s) };
  };
  N.decoder = function (c) {
    const s = atob(c.b64), o = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
    const v = new (TYPES[c.t] || Uint8Array)(o.buffer);
    if (v.length !== c.n) throw new Error('état abîmé : ' + v.length + ' valeurs au lieu de ' + c.n);
    return v;
  };
  N.alea = function (graine) {
    let a = graine >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const images = {};
  N.image = function (nom) {
    if (!images[nom]) images[nom] = new Promise((ok) => {
      if (!AU.images[nom]) return ok(null);
      const i = new Image();
      i.onload = () => ok(i); i.onerror = () => ok(null); i.src = AU.images[nom];
    });
    return images[nom];
  };

  N.toile = function (hote, o) {
    o = o || {};
    const canvas = document.createElement('canvas');
    canvas.className = 'au-toile';
    hote.appendChild(canvas);
    return {
      canvas,
      tailler(l, h, dpr, echelle) {
        const budget = (o.budget || 2.4e6) * (echelle || 1) * (echelle || 1);
        let k = Math.min(dpr || 1, o.dprMax || 2) * (echelle || 1);
        if (l * h * k * k > budget) k = Math.sqrt(budget / (l * h));
        const w = Math.max(2, Math.round(l * k)), ht = Math.max(2, Math.round(h * k));
        if (canvas.width !== w || canvas.height !== ht) { canvas.width = w; canvas.height = ht; }
        return { w, h: ht, k: w / l };
      }
    };
  };

  /* Dérive périphérique (d'après les travaux de A. Kitaoka : la suite noir → bleu nuit → blanc → or donne le sens).
     Dessin original : rosaces imbriquées, en quinconce. L'image est parfaitement fixe. */
  N.SUITE = ['#0d0b12', '#2f4fa8', '#f7f3e8', '#e3b32b'];
  N.rosace = function (c, x, y, R, sens, suite, decal) {
    const anneaux = 5;
    let r1 = R;
    for (let a = 0; a < anneaux; a++) {
      const r0 = r1 * 0.70, n = 16, pas = 2 * Math.PI / n;
      /* parts noir : bleu : blanc : or = 1 : 2 : 1 : 2 (le clair et le sombre francs sont courts) */
      const larg = [1, 2, 1, 2].map((v) => v / 6);
      for (let k = 0; k < n; k++) {
        let u = (k + (a % 2) * 0.5 + (decal || 0)) * pas;
        for (let j = 0; j < 4; j++) {
          const v = u + sens * larg[j] * pas;
          c.beginPath();
          c.arc(x, y, r1, u, v, sens < 0); c.arc(x, y, r0, v, u, sens > 0);
          c.closePath(); c.fillStyle = suite[j]; c.fill();
          u = v;
        }
      }
      r1 = r0;
    }
    c.beginPath(); c.arc(x, y, r1, 0, 2 * Math.PI); c.fillStyle = '#8a7f9c'; c.fill();
  };
  N.derive = function (cote) {
    const cv = document.createElement('canvas'); cv.width = cv.height = Math.round(cote || 768);
    const c = cv.getContext('2d'), L = cv.width, R = L / 6;
    c.fillStyle = '#8d8494'; c.fillRect(0, 0, L, L);
    for (let j = -1; j <= 6; j++) for (let i = -1; i <= 3; i++)
      N.rosace(c, (i * 2 + 1 + (j & 1)) * R, j * R * 1.12 + R * 0.5, R * 0.98, (j & 1) ? -1 : 1, N.SUITE, 0);
    return cv;
  };

  N.el = function (tag, cls, html, attrs) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };
  N.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nombre = (N.nombre = (v, pas) => {
    const d = pas >= 1 ? 0 : Math.min(4, Math.max(0, Math.ceil(-Math.log10(pas || 0.01) - 1e-9)));
    return Number(v).toFixed(d).replace('.', ',');
  });

  /* panneau des réglages d'une instance */
  N.panneau = function (instance, surChange) {
    const boite = N.el('div', 'au-reglages');
    for (const r of instance.reglages() || []) {
      const ligne = N.el('div', 'au-reglage');
      ligne.appendChild(N.el('span', 'au-reglage-nom', N.esc(r.nom)));
      const changer = (v) => { instance.regler(r.cle, v); surChange && surChange(r.cle, v); };
      if (r.type === 'curseur') {
        const txt = (v) => nombre(v, r.pas) + (r.unite ? ' ' + N.esc(r.unite) : '');
        const sortie = N.el('output', '', txt(r.valeur));
        const c = N.el('input', '', null, { type: 'range', min: r.min, max: r.max, step: r.pas, 'aria-label': r.nom });
        c.value = r.valeur;
        c.addEventListener('input', () => { sortie.innerHTML = txt(+c.value); changer(+c.value); });
        ligne.appendChild(sortie); ligne.appendChild(c);
      } else if (r.type === 'bascule') {
        const b = N.el('button', 'au-puce', r.valeur ? 'Oui' : 'Non', { type: 'button', 'aria-pressed': String(!!r.valeur) });
        b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'Oui' : 'Non'; changer(v); });
        ligne.appendChild(b);
      } else {
        const s = N.el('div', 'au-choix');
        (r.options || []).forEach((op) => {
          const b = N.el('button', 'au-puce', N.esc(op.nom), { type: 'button', 'aria-pressed': String(op.id === r.valeur) });
          b.addEventListener('click', () => { [...s.children].forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); changer(op.id); });
          s.appendChild(b);
        });
        ligne.appendChild(s);
      }
      boite.appendChild(ligne);
    }
    return boite;
  };
  N.departs = function (instance, choisi) {
    const d = N.el('div', 'au-departs');
    (instance.prereglages() || []).forEach((p) => {
      const b = N.el('button', 'au-depart', '', { type: 'button' });
      if (typeof p.vignette === 'string') b.appendChild(N.el('img', '', null, { src: p.vignette, alt: '' }));
      else if (p.vignette) b.appendChild(p.vignette);
      b.appendChild(N.el('span', '', '<b>' + N.esc(p.nom) + '</b><small>' + N.esc(p.phrase || '') + '</small>'));
      b.addEventListener('click', () => { instance.appliquer(p.id); choisi && choisi(p.id); });
      d.appendChild(b);
    });
    return d;
  };

  /* bandeau d'annonce : une ligne, « Lancer », puis « Arrêter » ; un seul à la fois */
  let bandeau = null;
  N.annonce = function (parent, o) {
    bandeau && bandeau.fin();
    const e = N.el('div', 'au-annonce', '<span></span><button type="button" class="au-puce au-fort">Lancer</button><button type="button" class="au-puce au-non" aria-label="Fermer">×</button>');
    e.querySelector('span').textContent = o.texte;
    const [b, x] = e.querySelectorAll('button');
    let parti = false;
    const moi = {
      fin() { if (bandeau !== moi) return; bandeau = null; e.remove(); if (parti) { parti = false; o.arreter && o.arreter(); } }
    };
    moi.lancer = () => { if (!parti) b.onclick(); };
    b.onclick = () => {
      if (parti) return moi.fin();
      parti = true; b.textContent = 'Arrêter'; x.hidden = true; e.classList.add('au-en-cours'); o.lancer && o.lancer();
    };
    x.onclick = () => moi.fin();
    parent.appendChild(e); bandeau = moi;
    return moi;
  };
  N.finAnnonce = () => { bandeau && bandeau.fin(); };

  N.creerCtx = function (o) {
    o = o || {};
    const ecoutes = new Set();
    const qualite = {
      niveau: 'normal', echelle: 1,
      ecouter(fn) { ecoutes.add(fn); return () => ecoutes.delete(fn); },
      regler(niveau, echelle) { if (niveau === qualite.niveau && echelle === qualite.echelle) return; qualite.niveau = niveau; qualite.echelle = echelle; ecoutes.forEach((f) => f(qualite)); }
    };
    const mq = g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)');
    return {
      noyau: N, qualite,
      reduit: !!(mq && mq.matches),
      marges: o.marges || (() => ({ haut: 0, bas: 64, gauche: 0, droite: 0 })),
      son: o.son || { jouer() {} },
      aller: o.aller || function (id) { console.log('aller', id); },
      emettre: o.emettre || function () {},
      annonce: o.annonce || ((a) => N.annonce(document.body, a)),
      toast: o.toast || function (t) { console.log(t); },
      feuille: o.feuille || function () { return null; },
      fermerFeuille: o.fermerFeuille || function () {}
    };
  };

  /* ── un banc seul dans sa page (banc-<id>.html) ── */
  AU.seul = function (id) {
    const def = AU.bancs[id];
    if (!def) { document.body.textContent = 'Banc absent : ' + id; return null; }
    document.body.classList.add('au-page');
    const hote = N.el('div', 'au-hote'); document.body.appendChild(hote);
    const barre = N.el('div', 'au-barre au-seul'); document.body.appendChild(barre);
    const feuille = N.el('div', 'au-feuille-seul'); feuille.hidden = true; document.body.appendChild(feuille);
    let inst = null;
    const ouvrir = (titre, noeud) => {
      feuille.innerHTML = '<header><b>' + N.esc(titre) + '</b><button type="button" class="au-puce">Fermer</button></header>';
      feuille.querySelector('button').onclick = () => { feuille.hidden = true; };
      const corps = N.el('div'); if (noeud) corps.appendChild(noeud); feuille.appendChild(corps); feuille.hidden = false; return corps;
    };
    const toast = (t) => { const e = N.el('div', 'au-toast', N.esc(t)); document.body.appendChild(e); setTimeout(() => e.remove(), 2600); };
    const ctx = N.creerCtx({
      emettre(type) { if (type === 'reglages' || type === 'decouvert') maj(); },
      toast, feuille: ouvrir, fermerFeuille() { feuille.hidden = true; },
      aller(b) { toast('Porte : ' + b); }
    });
    inst = def.creer(hote, ctx);
    const tailler = () => inst.taille(hote.clientWidth, hote.clientHeight, g.devicePixelRatio || 1);
    const bouton = (texte, fn, presse) => { const b = N.el('button', 'au-puce', texte, { type: 'button' }); if (presse != null) b.setAttribute('aria-pressed', String(!!presse)); b.onclick = () => { fn(); maj(); }; barre.appendChild(b); return b; };
    function maj() {
      if (!inst) return;
      barre.innerHTML = '';
      (inst.vues ? inst.vues() : []).forEach((v) => bouton(N.esc(v.nom), () => inst.vue(v.id), v.actif));
      (inst.actions ? inst.actions() : []).forEach((a) => bouton((a.icone || '') + N.esc(a.nom), () => inst.agir(a.id), a.actif));
      if (inst.reveler) bouton('Révéler', () => inst.reveler(!inst.revele()), inst.revele());
      if (inst.recommencer) bouton('Recommencer', () => inst.recommencer());
      if (inst.reglages && inst.reglages().length) bouton('Réglages', () => ouvrir('Réglages', N.panneau(inst)));
      if (inst.prereglages && inst.prereglages().length) bouton('Départs', () => ouvrir('Départs', N.departs(inst, () => { feuille.hidden = true; maj(); })));
      const l = inst.legende && inst.legende();
      if (l) bouton('?', () => ouvrir(l.titre, N.el('p', '', N.esc(l.texte))));
    }
    g.addEventListener('resize', tailler);
    let prec = 0;
    function boucle(t) {
      const dt = prec ? Math.min(0.1, (t - prec) / 1000) : 0.016; prec = t;
      inst.image(t / 1000, dt);
      requestAnimationFrame(boucle);
    }
    tailler(); maj(); requestAnimationFrame(boucle);
    g.__au = { instance: inst, ctx };
    return g.__au;
  };
})(typeof window !== 'undefined' ? window : globalThis);
