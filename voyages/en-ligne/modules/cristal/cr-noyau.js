/* Le Cristal · noyau (voir CONTRAT.md).
   La globale CR, les registres, le codage des états, le hasard reproductible, les images incluses, les toiles et contextes
   WebGL 2, les plaques (format d'échange entre bancs), le `ctx` des bancs, les panneaux de réglages et CR.seul. */
(function (g) {
  'use strict';
  const CR = (g.CR = g.CR || {});
  CR.bancs = CR.bancs || {};
  CR.images = CR.images || {};
  const N = (CR.noyau = CR.noyau || {});

  /* ── états : tableaux typés ↔ JSON ── */
  const TYPES = { f64: Float64Array, f32: Float32Array, u8: Uint8Array, u16: Uint16Array, u32: Uint32Array, i32: Int32Array, i16: Int16Array };
  const b64 = (o) => { let s = ''; for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000)); return btoa(s); };
  const oct = (t) => { const s = atob(t), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; };
  N.coder = function (ta) {
    let t = 'u8';
    for (const k in TYPES) if (ta instanceof TYPES[k]) t = k;
    return { t, n: ta.length, b64: b64(new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength)) };
  };
  N.decoder = function (c) {
    const o = oct(c.b64), v = new (TYPES[c.t] || Uint8Array)(o.buffer);
    if (v.length !== c.n) throw new Error('état abîmé : ' + v.length + ' valeurs au lieu de ' + c.n);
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

  /* ── éléments ── */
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

  /* ── images incluses (cr-images.js) : jamais img.src vers un fichier, WebGL le refuse en file:// ── */
  /* décodées hors du fil principal, en ImageBitmap (l'envoi à la carte ne décode plus rien) ; `src` reste l'adresse incluse.
     Les objets du rebord et les bêtes sont livrés en alpha prémultiplié : leur texture l'attend, et l'envoi d'un ImageBitmap ne convertit pas. */
  const images = {};
  N.image = function (nom) {
    if (!images[nom]) images[nom] = (async () => {
      const src = CR.images[nom]; if (!src) return null;
      try {
        const v = src.indexOf(','), b = new Blob([oct(src.slice(v + 1))], { type: src.slice(5, src.indexOf(';')) });
        const i = await createImageBitmap(b, { premultiplyAlpha: /^rebord-|^vitre-betes/.test(nom) ? 'premultiply' : 'none' });
        i.src = src; setTimeout(() => { delete images[nom]; }, 20000);   // au-delà, celui qui s'en sert la garde
        return i;
      } catch (e) { console.warn('image ' + nom + ' : ' + e.message); return null; }
    })();
    return images[nom];
  };

  /* ── longs calculs sans gel : par tranches, ou dans un travailleur ──
     N.presse vrai : quelqu'un attend ; des tranches de 22 ms se suivent, l'image passe entre deux. Sinon, 6 ms après chaque image, au calme seulement (N.calme). */
  N.presse = true; N.calme = () => true;
  N.parTranches = (gen) => new Promise((ok, non) => {
    const canal = new MessageChannel();
    const suite = () => { if (N.presse) { canal.port2.postMessage(0); return; } let vu = false; const f = () => { if (vu) return; if (!N.presse && !N.calme()) { setTimeout(f, 150); return; } vu = true; canal.port2.postMessage(0); }; requestAnimationFrame(f); setTimeout(f, 120); };
    canal.port1.onmessage = () => {
      const fin = performance.now() + (document.hidden ? 40 : N.presse ? 22 : 6);
      try { let s; do s = gen.next(); while (!s.done && performance.now() < fin); if (s.done) { canal.port1.close(); ok(s.value); } else suite(); } catch (e) { canal.port1.close(); non(e); }
    };
    canal.port2.postMessage(0);
  });
  /* un travail d'une seule réponse : `fabrique` est recopiée dans le travailleur, fabrique()(demande) → [réponse, transferts] ; sans travailleur : null */
  N.travail = (fabrique, demande) => new Promise((ok) => {
    let w = null, url = ''; const fin = (r) => { clearTimeout(garde); if (w) w.terminate(); if (url) URL.revokeObjectURL(url); ok(r); }, garde = setTimeout(() => fin(null), 15000);
    try {
      url = URL.createObjectURL(new Blob(['const F = (' + fabrique.toString() + ')(); onmessage = (e) => { const r = F(e.data); postMessage(r[0], r[1]); };'], { type: 'text/javascript' }));
      w = new Worker(url); w.onmessage = (e) => fin(e.data); w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); fin(null); }; w.postMessage(demande);
    } catch (e) { fin(null); }
  });

  /* ── toiles et contextes ── */
  N.toile = function (hote, o) {
    o = o || {};
    const canvas = document.createElement('canvas');
    canvas.className = 'cr-toile';
    hote.appendChild(canvas);
    return {
      canvas,
      /* px CSS → définition, avec un budget de pixels ; k = pixels du canvas par px CSS. À appeler dans taille(), ou en
         tête d'image() : jamais après avoir dessiné (éclair noir). */
      tailler(l, h, dpr, echelle) {
        const budget = (o.budget || 2.2e6) * (echelle || 1) * (echelle || 1);
        let k = Math.min(dpr || 1, o.dprMax || 2) * (echelle || 1);
        if (l * h * k * k > budget) k = Math.sqrt(budget / (l * h));
        const w = Math.max(2, Math.round(l * k)), ht = Math.max(2, Math.round(h * k));
        if (canvas.width !== w || canvas.height !== ht) { canvas.width = w; canvas.height = ht; }
        return { w, h: ht, k: w / l };
      }
    };
  };
  /* WebGL 2 avec les flottants demandés ; gl.flottant : 'float' | 'half' | null (prévoir le repli) */
  N.gl = function (canvas, attrs) {
    const gl = canvas.getContext('webgl2', Object.assign({ alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }, attrs || {}));
    if (!gl) return null;
    const etendre = () => {
      gl.flottant = gl.getExtension('EXT_color_buffer_float') ? 'float' : gl.getExtension('EXT_color_buffer_half_float') ? 'half' : null;
      gl.getExtension('OES_texture_float_linear');
    };
    etendre();
    canvas.addEventListener('webglcontextrestored', etendre);
    return gl;
  };
  N.rates = 0;
  /* ── compilation sans attente ──
     Pendant qu'un lieu se monte à l'écart (N.ecart vrai), les programmes sont seulement demandés : ils se compilent un par un, sans que la
     carte soit interrogée, et ne se lisent qu'au premier emploi. N.compiles() : promesse tenue quand il n'en reste plus. */
  N.ecart = false;
  const file = []; let enCours = null;
  function compilerFile() {
    if (enCours || !file.length) return;
    enCours = file.shift(); enCours.lancer(); const gl = enCours.gl, un = enCours;
    window.VGL.apres(gl, 8000).then(() => { enCours = null; un.verifier(); compilerFile(); });
  }
  /* t = { gl, lancer(), verifier() } : pour un banc qui compile lui-même */
  N.compilerPlusTard = (t) => { file.push(t); compilerFile(); };
  N.enTravail = () => !!(enCours || file.length || (window.VGL && window.VGL.enTravail()));
  N.compiles = async () => { while (N.enTravail()) await new Promise((ok) => setTimeout(ok, 16)); };
  /* C = VGL.creer(…) : C.programme rend aussitôt un programme qui se lira à son premier emploi */
  N.differer = function (C) {
    if (!C || !window.VGL.preparer || C.differe) return C; C.differe = true; const vrai = C.programme;
    C.programme = function (vs, fs, nom, at) {
      if (!N.ecart) return vrai(vs, fs, nom, at);
      window.VGL.preparer(C.gl, [[vs, fs, nom, at]], { urgent: true });
      let P = null; const lire = () => P || (P = vrai(vs, fs, nom, at) || { p: null, u: {}, types: {}, tailles: {} }), o = { nom, _type: 'programme', commun: true };
      for (const k of ['p', 'u', 'types', 'tailles']) Object.defineProperty(o, k, { get: () => lire()[k] });
      return o;
    };
    return C;
  };
  N.programme = function (gl, vs, fs) {
    if (N.ecart && window.VGL && window.VGL.apres) {
      const p = gl.createProgram(), u = {}, src = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]; let fait = false, vu = false, S = [];
      const t = { gl, lancer() { if (fait) return; fait = true; S = src.map(([type, x]) => { const s = gl.createShader(type); gl.shaderSource(s, x.trimStart()); gl.compileShader(s); gl.attachShader(p, s); return s; }); gl.linkProgram(p); },
        verifier() { if (vu || gl.isContextLost()) return; vu = true; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { N.rates++; console.error('liaison : ' + gl.getProgramInfoLog(p) + ' ' + S.map((s) => gl.getShaderInfoLog(s) || '').join(' ')); } } };
      p.u = (nom) => { if (!(nom in u)) { t.lancer(); u[nom] = gl.getUniformLocation(p, nom); } return u[nom]; };
      file.push(t); compilerFile(); return p;
    }
    const un = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src.trimStart()); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) { N.rates++; console.error('nuanceur : ' + gl.getShaderInfoLog(s)); }
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, un(gl.VERTEX_SHADER, vs)); gl.attachShader(p, un(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) { N.rates++; console.error('liaison : ' + gl.getProgramInfoLog(p)); }
    const u = {};
    p.u = (nom) => (nom in u ? u[nom] : (u[nom] = gl.getUniformLocation(p, nom)));
    return p;
  };
  /* ce que montrent les toiles d'un hôte : à appeler juste après le dessin, dans la même tâche */
  let loupe = null;
  N.lumiere = function (hote) {
    const toiles = [...hote.querySelectorAll('canvas')].filter((c) => c.width > 100 && c.height > 100);
    if (!toiles.length) return null;
    if (!loupe) { loupe = document.createElement('canvas'); loupe.width = 48; loupe.height = 96; }
    const c = loupe.getContext('2d', { willReadFrequently: true });
    c.fillStyle = '#000'; c.fillRect(0, 0, 48, 96);
    for (const t of toiles) c.drawImage(t, 0, 0, 48, 96);
    const d = c.getImageData(0, 0, 48, 96).data, n = d.length / 4;
    let s = 0, s2 = 0, max = 0;
    for (let i = 0; i < d.length; i += 4) { const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; s += y; s2 += y * y; if (y > max) max = y; }
    return { moyenne: s / n, ecart: Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)), max };
  };

  /* ── la plaque : le format d'échange (CONTRAT.md, 6). Lignes de haut en bas, R épaisseur, G orientation, B âge. ── */
  const en255 = (t, i) => {
    if (!t) return 0;
    const v = t instanceof Uint8Array || t instanceof Uint8ClampedArray ? t[i] : t[i] * 255;
    return v > 255 ? 255 : v > 0 ? Math.round(v) : 0;
  };
  N.plaqueCreer = function (o) {
    const l = o.l | 0, h = o.h | 0, rvb = new Uint8Array(l * h * 3);
    for (let i = 0; i < l * h; i++) { rvb[i * 3] = en255(o.epaisseur, i); rvb[i * 3 + 1] = en255(o.orientation, i); rvb[i * 3 + 2] = en255(o.age, i); }
    const p = { v: 1, type: o.type || 'flocon', nom: o.nom || 'Sans nom', date: o.date || Date.now(), graine: (o.graine || 0) >>> 0, carte: { l, h, donnees: b64(rvb) } };
    if (o.journal !== undefined) p.journal = o.journal;
    if (o.etat !== undefined) p.etat = o.etat;
    return p;
  };
  N.plaqueLire = function (p) {
    const l = p.carte.l | 0, h = p.carte.h | 0, rvb = oct(p.carte.donnees);
    if (rvb.length !== l * h * 3) throw new Error('plaque abîmée');
    return { l, h, rvb };
  };

  /* ── ctx des bancs ── */
  N.creerCtx = function (o) {
    o = o || {};
    const ecoutes = new Set();
    const qualite = {
      niveau: 'normal', echelle: 1,
      ecouter(fn) { ecoutes.add(fn); return () => ecoutes.delete(fn); },
      regler(niveau, echelle) { if (niveau === qualite.niveau && echelle === qualite.echelle) return; qualite.niveau = niveau; qualite.echelle = echelle; ecoutes.forEach((f) => { try { f(qualite); } catch (e) { console.error(e); } }); }
    };
    return {
      noyau: N, qualite,
      marges: o.marges || (() => ({ haut: 0, bas: 64 })),
      son: o.son || { jouer() {}, continu() {} },
      vibrer: o.vibrer || function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* */ } },
      reduit: !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches),
      aller: o.aller || function (id) { console.log('aller : ' + id); },
      emettre: o.emettre || function () {},
      toast: o.toast || function (t) { console.log(t); },
      feuille: o.feuille || function () { return null; },
      fermerFeuille: o.fermerFeuille || function () {},
      get plaques() { return CR.plaques; }
    };
  };

  /* ── panneaux communs ── */
  N.panneau = function (instance, surChange) {
    const boite = N.el('div', 'cr-reglages');
    let groupe = null;
    const NOMS = { matiere: 'La matière', air: 'L’air', temps: 'Le temps', lumiere: 'La lumière', outil: 'L’outil', avance: 'Plus loin' };
    const tous = (instance.reglages ? instance.reglages() : []) || [];
    const groupes = new Set(tous.map((r) => r.groupe || ''));
    for (const r of tous) {
      if (groupes.size > 1 && (r.groupe || '') !== groupe) { groupe = r.groupe || ''; if (groupe) boite.appendChild(N.el('h3', '', N.esc(NOMS[groupe] || groupe))); }
      const ligne = N.el('div', 'cr-reglage');
      ligne.appendChild(N.el('span', 'cr-reglage-nom', N.esc(r.nom)));
      const changer = (v) => { instance.regler(r.cle, v); surChange && surChange(r.cle, v); };
      if (r.type === 'curseur') {
        const txt = (v) => nombre(v, r.pas) + (r.unite ? ' ' + N.esc(r.unite) : '');
        const sortie = N.el('output', '', txt(r.valeur));
        const c = N.el('input', '', null, { type: 'range', min: r.min, max: r.max, step: r.pas, 'aria-label': r.nom });
        c.value = r.valeur;
        c.addEventListener('input', () => { sortie.innerHTML = txt(+c.value); changer(+c.value); });
        ligne.appendChild(sortie); ligne.appendChild(c);
      } else if (r.type === 'bascule') {
        const b = N.el('button', 'cr-puce', r.valeur ? 'Oui' : 'Non', { type: 'button', 'aria-pressed': String(!!r.valeur) });
        b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'Oui' : 'Non'; changer(v); });
        ligne.appendChild(b);
      } else {
        const s = N.el('div', 'cr-choix');
        (r.options || []).forEach((op) => {
          const b = N.el('button', 'cr-puce', N.esc(op.nom), { type: 'button', 'aria-pressed': String(op.id === r.valeur) });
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
    const d = N.el('div', 'cr-departs');
    ((instance.prereglages && instance.prereglages()) || []).forEach((p) => {
      const b = N.el('button', 'cr-depart', '', { type: 'button' });
      if (typeof p.vignette === 'string') b.appendChild(N.el('img', '', null, { src: p.vignette, alt: '' }));
      else if (p.vignette) b.appendChild(p.vignette);
      b.appendChild(N.el('span', '', '<b>' + N.esc(p.nom) + '</b><small>' + N.esc(p.phrase || '') + '</small>'));
      b.addEventListener('click', () => { instance.appliquer(p.id); choisi && choisi(p.id); });
      d.appendChild(b);
    });
    return d;
  };

  /* ── un banc seul dans sa page (banc-<id>.html) ── */
  CR.seul = function (id) {
    const def = CR.bancs[id];
    if (!def) { document.body.textContent = 'Banc absent : ' + id; return null; }
    document.body.classList.add('cr-page');
    const hote = N.el('div', 'cr-hote'); document.body.appendChild(hote);
    const barre = N.el('div', 'cr-barre-seul'); document.body.appendChild(barre);
    const feuille = N.el('div', 'cr-feuille-seul'); feuille.hidden = true; document.body.appendChild(feuille);
    let inst = null, gele = /[?&]gel\b/.test(location.search);
    const ouvrir = (titre, noeud) => {
      feuille.innerHTML = '<header><b>' + N.esc(titre) + '</b><button type="button" class="cr-puce">Fermer</button></header>';
      feuille.querySelector('button').onclick = () => { feuille.hidden = true; };
      const corps = N.el('div'); if (noeud) corps.appendChild(noeud); feuille.appendChild(corps); feuille.hidden = false; return corps;
    };
    const son = CR.son ? CR.son.creer() : null;
    const ctx = N.creerCtx({
      son: son || undefined,
      emettre(type) { if (type === 'reglages' || type === 'neuf') maj(); },
      toast(t) { const e = N.el('div', 'cr-toast-seul', N.esc(t)); document.body.appendChild(e); setTimeout(() => e.remove(), 2500); },
      feuille: ouvrir, fermerFeuille() { feuille.hidden = true; }
    });
    inst = def.creer(hote, ctx);
    const tailler = () => inst.taille(hote.clientWidth, hote.clientHeight, g.devicePixelRatio || 1);
    const bouton = (texte, fn, presse) => { const b = N.el('button', 'cr-puce', texte, { type: 'button' }); if (presse !== undefined) b.setAttribute('aria-pressed', String(!!presse)); b.onclick = fn; barre.appendChild(b); return b; };
    function maj() {
      if (!inst) return;
      barre.innerHTML = '';
      if (inst.pause) bouton(inst.enPause() ? '▶' : '❚❚', () => { inst.pause(!inst.enPause()); maj(); }).setAttribute('aria-label', 'Pause ou lecture');
      (inst.actions ? inst.actions() : []).forEach((a) => bouton(N.esc(a.nom), () => { inst.action(a.id); maj(); }, a.actif));
      (inst.outils ? inst.outils() : []).forEach((o) => bouton((o.icone || '') + '<span>' + N.esc(o.nom) + '</span>', () => { inst.outil(o.id); maj(); }, o.actif));
      if (inst.prereglages && inst.prereglages().length) bouton('Départs', () => ouvrir('Départs', N.departs(inst, () => { feuille.hidden = true; maj(); })));
      if (inst.reglages && inst.reglages().length) bouton('Réglages', () => ouvrir('Réglages', N.panneau(inst)));
    }
    g.addEventListener('resize', tailler);
    let prec = 0;
    function boucle(t) {
      const dt = prec ? Math.min(0.5, (t - prec) / 1000) : 0.016; prec = t;
      if (!document.hidden && !gele) inst.image(t / 1000, dt);
      requestAnimationFrame(boucle);
    }
    tailler(); if (inst.actif) inst.actif(true); maj(); requestAnimationFrame(boucle);
    g.__cr = { instance: inst, ctx, geler(o) { gele = !!o; }, dessiner(dt) { inst.image(performance.now() / 1000, dt || 0.016); } };
    return g.__cr;
  };
})(typeof window !== 'undefined' ? window : globalThis);
