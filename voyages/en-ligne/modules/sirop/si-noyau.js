/* La Lettre dans le sirop · noyau (voir CONTRAT.md).
   La globale SI, les bancs, les encres et les lumières, le codage des états, le hasard reproductible, la toile,
   le `ctx` des bancs, le panneau de réglages, les départs et SI.seul (un banc seul dans sa page). */
(function (g) {
  'use strict';
  const SI = (g.SI = g.SI || {});
  SI.bancs = SI.bancs || {};
  const N = (SI.noyau = SI.noyau || {});

  /* ── les encres ── A : absorbance (rouge, vert, bleu) d'une unité de concentration (encre = exp(-A·c)) ;
     E : fluorescence sous lumière noire ; rho : densité relative indicative (la densité réelle est transportée à part) */
  N.ENCRES = [
    { id: 'fluo', nom: 'Fluorescéine', A: [0.04, 0.16, 1.90], E: [0.30, 1.00, 0.25], rho: 0.0, css: '#e3c21a' },
    { id: 'rhodamine', nom: 'Rhodamine', A: [0.05, 1.75, 0.62], E: [1.00, 0.20, 0.50], rho: 0.0, css: '#e23b86' },
    { id: 'sepia', nom: 'Sépia', A: [1.05, 1.42, 1.85], E: [0.05, 0.03, 0.01], rho: 0.3, css: '#6b4a33' },
    { id: 'bleu', nom: 'Bleu de méthylène', A: [1.90, 0.78, 0.14], E: [0.02, 0.10, 0.40], rho: 0.1, css: '#1f62c4' },
    { id: 'permanganate', nom: 'Permanganate', A: [0.62, 1.85, 0.34], E: [0.16, 0.02, 0.30], rho: 0.9, css: '#8a2a9e' }
  ];
  N.LUMIERES = [{ id: 'blanc', nom: 'Table lumineuse' }, { id: 'noir', nom: 'Lumière noire' }, { id: 'atelier', nom: 'Fenêtre d’atelier' }];

  /* ── états : tableaux typés ↔ JSON ── */
  const TYPES = { f32: Float32Array, u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array };
  N.coder = function (ta) {
    const t = Object.keys(TYPES).find((k) => ta instanceof TYPES[k]) || 'u8';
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
  /* 8 bits, avec racine pour garder les voiles pâles. max : nombre (0..max) ou [min, max] (linéaire, signé) */
  N.quantifier = function (v, max) {
    const signe = Array.isArray(max), a = signe ? max[0] : 0, b = signe ? max[1] : max;
    const q = new Uint8Array(v.length);
    for (let i = 0; i < v.length; i++) {
      const x = Math.min(1, Math.max(0, (v[i] - a) / (b - a)));
      q[i] = Math.round(255 * (signe ? x : Math.sqrt(x)));
    }
    return Object.assign(N.coder(q), { max });
  };
  N.dequantifier = function (o) {
    const q = N.decoder(o), v = new Float32Array(q.length), signe = Array.isArray(o.max), a = signe ? o.max[0] : 0, b = signe ? o.max[1] : o.max;
    for (let i = 0; i < q.length; i++) { const x = q[i] / 255; v[i] = a + (b - a) * (signe ? x : x * x); }
    return v;
  };

  /* ── hasard reproductible (mulberry32) ── */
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

  /* ── nuanceurs refusés : on note la toile pour ne jamais rester sur un écran vide sans le dire ── */
  N.rates = new Set();
  if (g.WebGL2RenderingContext) {
    const P = g.WebGL2RenderingContext.prototype;
    for (const [nom, statut] of [['getShaderParameter', 'COMPILE_STATUS'], ['getProgramParameter', 'LINK_STATUS']]) {
      const d = P[nom];
      P[nom] = function (objet, quoi) {
        const r = d.call(this, objet, quoi);
        if (quoi === this[statut] && r === false && !this.isContextLost()) N.rates.add(this.canvas);
        return r;
      };
    }
  }

  /* ── contexte et toile ── */
  const enveloppes = new WeakMap();
  /* enveloppe VGL d'un contexte WebGL 2 déjà ouvert (charger ../gl/gl.js) ; le banc garde lui-même sa toile */
  N.vgl = function (gl) {
    if (!g.VGL) throw new Error('charge ../gl/gl.js avant SI.noyau.vgl');
    let C = enveloppes.get(gl);
    if (!C) {
      const S = g.SOCLE, garde = S && S.gardeGL;
      if (garde) S.gardeGL = undefined;
      try { C = g.VGL.creer(gl.canvas, { alpha: false, antialias: false }); } finally { if (garde) S.gardeGL = garde; }
      enveloppes.set(gl, C);
    }
    return C;
  };
  /* relecture sans attente : les pixels partent dans un tampon de la carte, une clôture dit quand ils sont là.
     lire(fb, l, h, flottant, attache) rend le tableau (vide pour l'instant) ; pret() dit vrai quand tous sont remplis. */
  N.differe = function (gl) {
    const lots = []; let clot = null, fini = false;
    const remplir = () => {
      for (const [b, out] of lots) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out); gl.deleteBuffer(b); }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); if (clot) gl.deleteSync(clot); lots.length = 0; fini = true;
    };
    return {
      maintenant() { if (!fini) remplir(); },       // tout de suite, quitte à attendre la carte
      lire(fb, l, h, flottant, attache) {
        const out = new (flottant ? Float32Array : Uint8Array)(l * h * 4), b = gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, out.byteLength, gl.STREAM_READ);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readBuffer(gl.COLOR_ATTACHMENT0 + (attache || 0));
        gl.readPixels(0, 0, l, h, gl.RGBA, flottant ? gl.FLOAT : gl.UNSIGNED_BYTE, 0);
        gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        lots.push([b, out]); return out;
      },
      pret() {
        if (fini) return true;
        if (!clot) { clot = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return false; }
        if (!gl.isContextLost() && gl.getSyncParameter(clot, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
        remplir(); return true;
      }
    };
  };
  N.toile = function (hote, o) {
    o = o || {};
    const canvas = hote.toilePrete || document.createElement('canvas');   // déjà là, ses programmes compilés d'avance
    hote.toilePrete = null;
    canvas.className = 'si-toile';
    hote.appendChild(canvas);
    return {
      canvas,
      /* px CSS → définition du canvas avec un budget de pixels ; k = pixels de canvas par px CSS */
      tailler(l, h, dpr, echelle) {
        const e = echelle || 1, budget = (o.budget || 2.4e6) * e * e;
        let k = Math.min(dpr || 1, o.dprMax || 2) * e;
        if (l * h * k * k > budget) k = Math.sqrt(budget / (l * h));
        const w = Math.max(2, Math.round(l * k)), ht = Math.max(2, Math.round(h * k));
        if (canvas.width !== w || canvas.height !== ht) { canvas.width = w; canvas.height = ht; }
        return { w, h: ht, k: w / l };
      }
    };
  };

  /* ── ctx des bancs ── */
  N.creerCtx = function (o) {
    o = o || {};
    const ecoutes = new Set();
    const qualite = {
      niveau: 'normal', echelle: 1,
      ecouter(fn) { ecoutes.add(fn); return () => ecoutes.delete(fn); },
      regler(niveau, echelle) { if (niveau === qualite.niveau && echelle === qualite.echelle) return; qualite.niveau = niveau; qualite.echelle = echelle; ecoutes.forEach((f) => f(qualite)); }
    };
    return {
      noyau: N, qualite,
      marges: o.marges || (() => ({ haut: 0, bas: 64 })),
      son: o.son || { jouer() {}, continu() {} },
      reduit: !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches),
      emettre: o.emettre || function () {},
      toast: o.toast || function (t) { console.log(t); },
      feuille: o.feuille || function () { return null; },
      fermerFeuille: o.fermerFeuille || function () {},
      expliquer: o.expliquer || function (t) { (o.toast || console.log)(t); }
    };
  };

  /* ── éléments d'interface communs ── */
  N.el = function (tag, cls, html, attrs) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };
  N.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  N.nombre = (v, pas) => {
    const d = pas >= 1 ? 0 : Math.min(4, Math.max(0, Math.ceil(-Math.log10(pas || 0.01) - 1e-9)));
    return Number(v).toFixed(d).replace('.', ',');
  };
  /* panneau des réglages d'une instance ; groupes : liste à montrer (défaut : tout) */
  N.panneau = function (instance, groupes, surChange) {
    const boite = N.el('div', 'si-reglages');
    const tous = (instance.reglages() || []).filter((r) => !groupes || groupes.includes(r.groupe || 'avance'));
    for (const r of tous) {
      const ligne = N.el('div', 'si-reglage');
      ligne.appendChild(N.el('span', 'si-reglage-nom', N.esc(r.nom)));
      const changer = (v) => { instance.regler(r.cle, v); surChange && surChange(r.cle, v); };
      if (r.type === 'curseur') {
        const txt = (v) => N.nombre(v, r.pas) + (r.unite ? ' ' + N.esc(r.unite) : '');
        const sortie = N.el('output', '', txt(r.valeur));
        const c = N.el('input', '', null, { type: 'range', min: r.min, max: r.max, step: r.pas, 'aria-label': r.nom });
        c.value = r.valeur;
        c.addEventListener('input', () => { sortie.innerHTML = txt(+c.value); changer(+c.value); });
        ligne.appendChild(sortie); ligne.appendChild(c);
      } else if (r.type === 'bascule') {
        const b = N.el('button', 'si-puce', r.valeur ? 'Oui' : 'Non', { type: 'button', 'aria-pressed': String(!!r.valeur) });
        b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'Oui' : 'Non'; changer(v); });
        ligne.appendChild(b);
      } else {
        const s = N.el('div', 'si-choix');
        (r.options || []).forEach((op) => {
          const b = N.el('button', 'si-puce', N.esc(op.nom), { type: 'button', 'aria-pressed': String(op.id === r.valeur) });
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
    const g2 = N.el('div', 'si-departs');
    (instance.prereglages() || []).forEach((p) => {
      const b = N.el('button', 'si-depart', '', { type: 'button' });
      if (p.vignette) b.appendChild(typeof p.vignette === 'string' ? N.el('img', '', null, { src: p.vignette, alt: '' }) : p.vignette);
      b.appendChild(N.el('span', '', '<b>' + N.esc(p.nom) + '</b><small>' + N.esc(p.phrase || '') + '</small>'));
      b.addEventListener('click', () => { instance.appliquer(p.id); choisi && choisi(p.id); });
      g2.appendChild(b);
    });
    return g2;
  };

  /* ── un banc seul dans sa page (banc-<id>.html) ── */
  SI.seul = function (id) {
    const def = SI.bancs[id];
    if (!def) { document.body.textContent = 'Banc absent : ' + id; return null; }
    document.body.classList.add('si-page');
    const hote = N.el('div', 'si-hote'); document.body.appendChild(hote);
    const barre = N.el('div', 'si-barre si-barre-seul'); document.body.appendChild(barre);
    const feuille = N.el('div', 'si-feuille-seul'); feuille.hidden = true; document.body.appendChild(feuille);
    let inst = null, lum = 0;
    const toast = (t) => { const e = N.el('div', 'si-toast', N.esc(t)); document.body.appendChild(e); setTimeout(() => e.remove(), 2800); };
    const ouvrir = (titre, noeud) => {
      feuille.innerHTML = '<header><b>' + N.esc(titre) + '</b><button type="button" class="si-puce">Fermer</button></header>';
      feuille.querySelector('button').onclick = () => { feuille.hidden = true; };
      const corps = N.el('div'); if (noeud) corps.appendChild(noeud); feuille.appendChild(corps); feuille.hidden = false; return corps;
    };
    const ctx = N.creerCtx({ emettre(type) { if (type === 'reglages') maj(); }, toast, feuille: ouvrir, fermerFeuille() { feuille.hidden = true; } });
    inst = def.creer(hote, ctx);
    const tailler = () => inst.taille(hote.clientWidth, hote.clientHeight, g.devicePixelRatio || 1);
    const bouton = (texte, fn) => { const b = N.el('button', 'si-puce', texte, { type: 'button' }); b.onclick = fn; barre.appendChild(b); return b; };
    function maj() {
      if (!inst) return;
      barre.innerHTML = '';
      bouton(inst.enPause && inst.enPause() ? '▶' : '❚❚', () => { inst.pause(!inst.enPause()); maj(); }).setAttribute('aria-label', 'Pause ou lecture');
      bouton('Départs', () => ouvrir('Départs', N.departs(inst, () => { feuille.hidden = true; maj(); })));
      bouton('Réglages', () => ouvrir('Réglages', N.panneau(inst)));
      bouton('Lumière', () => { lum = (lum + 1) % 3; inst.regler('lumiere', N.LUMIERES[lum].id); toast(N.LUMIERES[lum].nom); });
      (inst.outils ? inst.outils() : []).forEach((o) => {
        bouton((o.icone || '') + '<span>' + N.esc(o.nom) + '</span>', () => { inst.outil(o.id); maj(); }).setAttribute('aria-pressed', String(!!o.actif));
      });
    }
    g.addEventListener('resize', tailler);
    let prec = 0;
    function boucle(t) {
      const dt = prec ? Math.min(0.1, (t - prec) / 1000) : 0.016; prec = t;
      inst.image(t / 1000, dt);
      requestAnimationFrame(boucle);
    }
    tailler(); maj(); requestAnimationFrame(boucle);
    g.__si = { instance: inst, ctx };
    return g.__si;
  };
})(typeof window !== 'undefined' ? window : globalThis);
