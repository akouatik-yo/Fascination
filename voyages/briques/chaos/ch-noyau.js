/* Le Tisserand du chaos · noyau (voir CONTRAT.md).
   La globale CH, les registres (systèmes, matières, bancs), le codage des états, le hasard reproductible, la caméra et le
   repère commun des volumes, la toile, le `ctx` des bancs, le panneau de réglages et CH.seul (un banc seul dans sa page). */
(function (g) {
  'use strict';
  const CH = (g.CH = g.CH || {});
  CH.systemes = CH.systemes || {};   // rempli par ch-systemes.js
  CH.matieres = CH.matieres || {};
  CH.bancs = CH.bancs || {};
  const N = (CH.noyau = CH.noyau || {});

  /* ── états : tableaux typés ↔ JSON ── */
  const TYPES = { f64: Float64Array, f32: Float32Array, u8: Uint8Array, u16: Uint16Array, u32: Uint32Array };
  N.coder = function (ta) {
    const t = ta instanceof Float64Array ? 'f64' : ta instanceof Float32Array ? 'f32' : ta instanceof Uint16Array ? 'u16' : ta instanceof Uint32Array ? 'u32' : 'u8';
    const o = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength);
    let s = '';
    for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000));
    return { t, n: ta.length, b64: btoa(s) };
  };
  N.decoder = function (c) {
    const s = atob(c.b64), o = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
    const T = TYPES[c.t] || Uint8Array, v = new T(o.buffer);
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

  /* ── nuanceurs ratés : une compilation refusée par la carte graphique ne doit jamais donner un écran noir muet.
     On note la toile concernée ; la coquille prévient et, si l'image reste noire, montre une vue de secours. ── */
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
  /* un long tissage (générateur) fait par tranches, une par image ; finir() l'achève d'un coup (photo, sauvegarde, essais) */
  CH.noyau.chantier = function () {
    let g = null;
    const tirer = (ms) => { const fin = performance.now() + ms; while (g) { const c = g; if (c.next().done && c === g) g = null; if (performance.now() >= fin) break; } return !g; };
    return { lancer(x) { g = x; }, get enCours() { return !!g; }, avancer: (ms) => tirer(ms), finir: () => tirer(Infinity) };
  };
  /* une toile GL qui n'a rien dessiné pendant cette image se lit vide : on note les dessins pour ne pas la juger à tort */
  N.dessins = new WeakSet();
  if (g.WebGL2RenderingContext) {
    const P = g.WebGL2RenderingContext.prototype;
    for (const nom of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'clear']) {
      const d = P[nom];
      P[nom] = function (a, b, c, e) { N.dessins.add(this.canvas); return nom === 'clear' ? d.call(this, a) : nom === 'drawArrays' ? d.call(this, a, b, c) : d.apply(this, arguments); };
    }
  }
  /* ce que montrent les toiles d'un hôte : à appeler juste après le dessin, dans la même tâche */
  let loupe = null;
  N.lumiere = function (hote) {
    const toiles = [...hote.querySelectorAll('canvas:not(.ch-secours)')].filter((c) => c.width > 100 && c.height > 100);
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

  /* ── repère du monde et caméra (communs aux fils, au plan de coupe et aux points) ──
     Un système à trois variables (x, y, z) se dessine au point monde ((x-cx)/r, (z-cz)/r, -(y-cy)/r) :
     z du système vers le haut, l'attracteur tient à peu près dans la boule unité. */
  N.monde = function (sys, e, out) {
    out = out || [0, 0, 0];
    const c = sys.centre, k = 1 / sys.rayon;
    out[0] = (e[0] - c[0]) * k; out[1] = (e[2] - c[2]) * k; out[2] = -(e[1] - c[1]) * k;
    return out;
  };
  N.systemeDe = function (sys, m, out) {          // l'inverse
    out = out || [0, 0, 0];
    const c = sys.centre, r = sys.rayon;
    out[0] = c[0] + m[0] * r; out[1] = c[1] - m[2] * r; out[2] = c[2] + m[1] * r;
    return out;
  };
  const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /* orbite autour de `cible` ; fov = champ vertical en radians ; decalage = [dx, dy] en coordonnées d'écran (-1..1)
     pour recentrer le sujet entre les marges de l'interface. Matrice en colonnes (WebGL). */
  N.camera = function (o) {
    o = o || {};
    const az = o.azimut || 0, el = Math.max(-1.55, Math.min(1.55, o.elevation || 0)), d = o.distance || 3.2;
    const cible = o.cible || [0, 0, 0], fov = o.fov || 0.7, aspect = o.aspect || 1, pres = o.pres || 0.02, loin = o.loin || 40;
    const oeil = [cible[0] + d * Math.cos(el) * Math.sin(az), cible[1] + d * Math.sin(el), cible[2] + d * Math.cos(el) * Math.cos(az)];
    const z = unit(moins(oeil, cible)), x = unit(croix([0, 1, 0], z)), y = croix(z, x);
    const f = 1 / Math.tan(fov / 2), dx = o.decalage ? o.decalage[0] : 0, dy = o.decalage ? o.decalage[1] : 0;
    const P = [f / aspect, 0, 0, 0, 0, f, 0, 0, -dx, -dy, (loin + pres) / (pres - loin), -1, 0, 0, 2 * loin * pres / (pres - loin), 0];
    const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -scal(x, oeil), -scal(y, oeil), -scal(z, oeil), 1];
    const vp = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + l] * V[c * 4 + k]; vp[c * 4 + l] = s; }
    return { vp, oeil, cible, droite: x, haut: y, avant: [-z[0], -z[1], -z[2]], fov, aspect, distance: d, azimut: az, elevation: el, decalage: [dx, dy] };
  };
  /* point monde → { x, y (px de l'écran de taille l × h, origine en haut), z (profondeur le long du regard) } */
  N.projeter = function (cam, p, l, h) {
    const m = cam.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return { x: (0.5 + 0.5 * (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w) * l, y: (0.5 - 0.5 * (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * h, z: w };
  };
  /* rayon issu d'un point d'écran (px, origine en haut) : { o, d } dans le monde */
  N.rayon = function (cam, px, py, l, h) {
    const t = Math.tan(cam.fov / 2), u = (2 * px / l - 1 - cam.decalage[0]) * t * cam.aspect, v = (1 - 2 * py / h - cam.decalage[1]) * t;
    return { o: cam.oeil.slice(), d: unit([cam.avant[0] + u * cam.droite[0] + v * cam.haut[0], cam.avant[1] + u * cam.droite[1] + v * cam.haut[1], cam.avant[2] + u * cam.droite[2] + v * cam.haut[2]]) };
  };
  N.vec = { moins, croix, unit, scal };

  /* ── contexte et toile ── */
  const enveloppes = new WeakMap();
  N.vgl = function (gl) {
    if (!g.VGL) throw new Error('charge ../gl/gl.js avant CH.noyau.vgl');
    let C = enveloppes.get(gl);
    if (!C) {
      /* sans le message de garde de l'enveloppe : c'est le banc qui garde sa toile (et un banc détruit la perd exprès) */
      const S = g.SOCLE, garde = S && S.gardeGL;
      if (garde) S.gardeGL = undefined;
      try { C = g.VGL.creer(gl.canvas, { alpha: false, antialias: false }); } finally { if (garde) S.gardeGL = garde; }
      enveloppes.set(gl, C);
    }
    return C;
  };
  /* les programmes de la brique `tirage`, relevés sans rien compiler (pour VGL.preparer) */
  N.tirages = function () { const l = []; if (g.TIRAGE) g.TIRAGE.creer({ gl: {}, programme: (...a) => { l.push(a); return null; }, texture: () => null, liberer() {} }, {}); return l; };
  N.toile = function (hote, o) {
    o = o || {};
    const canvas = hote.toilePrete || document.createElement('canvas');   // déjà là, ses programmes compilés d'avance
    hote.toilePrete = null;
    canvas.className = 'ch-toile';
    hote.appendChild(canvas);
    return {
      canvas,
      /* taille en px CSS → définition du canvas, avec un budget de pixels ; k = pixels de canvas par px CSS */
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

  /* ── une seule toile GL pour les bancs de la famille « étoffes et feuille » : elle change d'hôte ──
     P = CH.noyau.partage() ; P.gl ; P.prendre(hote) ; P.tailler(l, h, dpr, echelle) ; P.garde({perdu, restaure}) */
  let commune = null;
  N.partage = function () {
    if (commune) return commune;
    const canvas = document.createElement('canvas'); canvas.className = 'ch-toile ch-commune';
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL 2 manque');
    gl.getExtension('EXT_color_buffer_float');
    const gardes = new Set();
    if (g.SOCLE && g.SOCLE.gardeGL) g.SOCLE.gardeGL(canvas, {
      perdu() { gardes.forEach((x) => x.perdu && x.perdu()); },
      restaure() { gl.getExtension('EXT_color_buffer_float'); gardes.forEach((x) => x.restaure && x.restaure()); }
    });
    commune = {
      canvas, gl,
      prendre(hote) { if (canvas.parentNode !== hote) hote.prepend(canvas); },
      tailler(l, h, dpr, echelle) {
        const b = 1.5e6 * (echelle || 1) * (echelle || 1);
        let k = Math.min(dpr || 1, 1.5) * (echelle || 1);
        if (l * h * k * k > b) k = Math.sqrt(b / (l * h));
        const w = Math.max(2, Math.round(l * k)), ht = Math.max(2, Math.round(h * k));
        if (canvas.width !== w || canvas.height !== ht) { canvas.width = w; canvas.height = ht; }
        return { w, h: ht, k: w / l };
      },
      garde(x) { gardes.add(x); return () => gardes.delete(x); }
    };
    return commune;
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
      noyau: N, qualite,     // `reduit` : la coquille le relie ensuite au réglage « Mouvement doux »
      marges: o.marges || (() => ({ haut: 0, bas: 64 })),
      son: o.son || { jouer() {}, mesure() {} },
      reduit: !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches),
      emettre: o.emettre || function () {},
      toast: o.toast || function (t) { console.log(t); },
      feuille: o.feuille || function () { return null; },
      fermerFeuille: o.fermerFeuille || function () {}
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
  const nombre = (v, pas) => {
    const d = pas >= 1 ? 0 : Math.min(4, Math.max(0, Math.ceil(-Math.log10(pas || 0.01) - 1e-9)));
    return Number(v).toFixed(d).replace('.', ',');
  };
  N.nombre = nombre;
  /* panneau des réglages d'une instance ; groupes : liste à montrer (défaut : tout) */
  N.panneau = function (instance, groupes, surChange) {
    const boite = N.el('div', 'ch-reglages');
    const tous = (instance.reglages() || []).filter((r) => !groupes || groupes.includes(r.groupe || 'avance'));
    for (const r of tous) {
      const ligne = N.el('div', 'ch-reglage');
      const nom = N.el('span', 'ch-reglage-nom', N.esc(r.nom));
      ligne.appendChild(nom);
      const changer = (v) => { instance.regler(r.cle, v); surChange && surChange(r.cle, v); };
      if (r.type === 'curseur') {
        const sortie = N.el('output', '', nombre(r.valeur, r.pas) + (r.unite ? ' ' + N.esc(r.unite) : ''));
        const c = N.el('input', '', null, { type: 'range', min: r.min, max: r.max, step: r.pas, 'aria-label': r.nom });
        c.value = r.valeur;
        c.addEventListener('input', () => { sortie.innerHTML = nombre(+c.value, r.pas) + (r.unite ? ' ' + N.esc(r.unite) : ''); changer(+c.value); });
        ligne.appendChild(sortie); ligne.appendChild(c);
      } else if (r.type === 'bascule') {
        const b = N.el('button', 'ch-puce', r.valeur ? 'Oui' : 'Non', { type: 'button', 'aria-pressed': String(!!r.valeur) });
        b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'Oui' : 'Non'; changer(v); });
        ligne.appendChild(b);
      } else {
        const s = N.el('div', 'ch-choix');
        (r.options || []).forEach((op) => {
          const b = N.el('button', 'ch-puce', N.esc(op.nom), { type: 'button', 'aria-pressed': String(op.id === r.valeur) });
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
    const g2 = N.el('div', 'ch-departs');
    (instance.prereglages() || []).forEach((p) => {
      const b = N.el('button', 'ch-depart', '', { type: 'button' });
      if (p.vignette) {
        if (typeof p.vignette === 'string') b.appendChild(N.el('img', '', null, { src: p.vignette, alt: '' }));
        else b.appendChild(p.vignette);
      } else b.appendChild(N.el('span', 'ch-depart-vide'));
      b.appendChild(N.el('span', '', '<b>' + N.esc(p.nom) + '</b><small>' + N.esc(p.phrase || '') + '</small>'));
      b.addEventListener('click', () => { instance.appliquer(p.id); choisi && choisi(p.id); });
      g2.appendChild(b);
    });
    return g2;
  };

  /* ── un banc seul dans sa page (banc-<id>.html) ── */
  CH.seul = function (id) {
    const def = CH.bancs[id];
    if (!def) { document.body.textContent = 'Banc absent : ' + id; return null; }
    document.body.classList.add('ch-page');
    const hote = N.el('div', 'ch-hote'); document.body.appendChild(hote);
    const barre = N.el('div', 'ch-barre ch-barre-seul'); document.body.appendChild(barre);
    const feuille = N.el('div', 'ch-feuille-seul'); feuille.hidden = true; document.body.appendChild(feuille);
    let inst = null;
    const ouvrir = (titre, noeud) => {
      feuille.innerHTML = '<header><b>' + N.esc(titre) + '</b><button type="button" class="ch-puce">Fermer</button></header>';
      feuille.querySelector('button').onclick = () => { feuille.hidden = true; };
      const corps = N.el('div'); if (noeud) corps.appendChild(noeud); feuille.appendChild(corps); feuille.hidden = false; return corps;
    };
    const ctx = N.creerCtx({
      emettre(type) { if (type === 'reglages') maj(); },
      toast(t) { const e = N.el('div', 'ch-toast', N.esc(t)); document.body.appendChild(e); setTimeout(() => e.remove(), 2500); },
      feuille: ouvrir, fermerFeuille() { feuille.hidden = true; }
    });
    inst = def.creer(hote, ctx);
    const tailler = () => inst.taille(hote.clientWidth, hote.clientHeight, g.devicePixelRatio || 1);
    const bouton = (texte, fn) => { const b = N.el('button', 'ch-puce', texte, { type: 'button' }); b.onclick = fn; barre.appendChild(b); return b; };
    function maj() {
      if (!inst) return;
      barre.innerHTML = '';
      if (inst.pause) { const p = bouton(inst.enPause() ? '▶' : '❚❚', () => { inst.pause(!inst.enPause()); maj(); }); p.setAttribute('aria-label', 'Pause ou lecture'); }
      (inst.actions ? inst.actions() : []).forEach((a) => bouton(a.nom, () => { inst.action(a.id); maj(); }).setAttribute('aria-pressed', String(!!a.actif)));
      bouton('Départs', () => ouvrir('Départs', N.departs(inst, () => { feuille.hidden = true; maj(); })));
      bouton('Réglages', () => ouvrir('Réglages', N.panneau(inst)));
      (inst.outils ? inst.outils() : []).forEach((o) => {
        const b = bouton((o.icone || '') + '<span>' + N.esc(o.nom) + '</span>', () => { inst.outil(o.id); maj(); });
        b.setAttribute('aria-pressed', String(!!o.actif));
      });
    }
    g.addEventListener('resize', tailler);
    let prec = 0;
    function boucle(t) {
      const dt = prec ? Math.min(0.5, (t - prec) / 1000) : 0.016; prec = t;
      if (!document.hidden) inst.image(t / 1000, dt);
      requestAnimationFrame(boucle);
    }
    tailler(); maj(); requestAnimationFrame(boucle);
    g.__ch = { instance: inst, ctx };
    return g.__ch;
  };
})(typeof window !== 'undefined' ? window : globalThis);
