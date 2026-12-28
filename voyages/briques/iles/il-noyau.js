/* Les Îles de la casserole · noyau (voir CONTRAT.md).
   La globale IL, le codage des états, le hasard et le bruit reproductibles, le champ de terrain commun,
   les matrices et la caméra en orbite (avec ses gestes), la toile, le `ctx` des bancs, le panneau de réglages
   et IL.seul (un banc seul dans sa page). */
(function (usine) { const g = typeof window !== 'undefined' ? window : globalThis; usine(g); g.IL.modules.unshift(['noyau', usine]); })(function (g) {
  'use strict';
  const IL = (g.IL = g.IL || {});
  IL.bancs = IL.bancs || {};
  IL.partage = IL.partage || {};
  const N = (IL.noyau = IL.noyau || {});
  /* un module de calcul sans page : exécuté ici, et son texte gardé pour le travailleur */
  IL.modules = IL.modules || [];
  IL.module = (nom, f) => { IL.modules.push([nom, f]); f(IL); };

  /* ── le travailleur : les longs calculs d'ouverture, hors du fil de l'image. N.travail(metier, donnees) → Promise(résultat ou null).
     Au moindre doute (pas de travailleur, erreur, silence), null : le banc calcule alors lui-même, comme autrefois. ── */
  IL.metiers = IL.metiers || {};
  let ouvrier = null, numero = 0; const attentes = new Map();
  N.travail = function (metier, donnees) {
    return new Promise((ok) => {
      const n = ++numero, finir = (r) => { if (attentes.delete(n)) { clearTimeout(garde); ok(r); } }, garde = setTimeout(() => finir(null), 45000);
      attentes.set(n, finir);
      try {
        if (!ouvrier) {
          const [tete, ...suite] = IL.modules, txt = 'self.window = undefined;\n(' + tete[1] + ')(self);\nIL.modules = [];\n' + suite.map(([nom, f]) => 'IL.module(' + JSON.stringify(nom) + ', ' + f + ');').join('\n') +
            '\nIL.noyau.coder = (t) => t;\nonmessage = (e) => { let r = null; try { r = IL.metiers[e.data.metier](e.data.donnees); } catch (x) { console.warn(x); } const t = new Set(), voir = (o) => { if (!o || typeof o !== "object") return; if (ArrayBuffer.isView(o)) { t.add(o.buffer); return; } for (const k in o) voir(o[k]); }; Promise.resolve(r).then((r) => { voir(r); postMessage({ n: e.data.n, r }, [...t]); }, () => postMessage({ n: e.data.n, r: null })); };';
          ouvrier = new Worker(URL.createObjectURL(new Blob([txt], { type: 'text/javascript' })));
          ouvrier.onmessage = (e) => { const f = attentes.get(e.data.n); if (f) f(e.data.r); };
          ouvrier.onerror = (e) => { console.warn('travailleur : ' + (e.message || 'arrêté')); for (const f of [...attentes.values()]) f(null); };
        }
        ouvrier.postMessage({ n, metier, donnees });
      } catch (e) { console.warn(e); finir(null); }
    });
  };
  /* des programmes compilés au premier emploi ; ceux préparés d'avance (VGL.preparer) sont là tout de suite */
  N.paresseux = function (C, sources) {
    const P = {}, faits = {};
    for (const k in sources) Object.defineProperty(P, k, { enumerable: true, get: () => (k in faits ? faits[k] : (faits[k] = C.programme(...sources[k]))) });
    return P;
  };
  /* les programmes de la brique `tirage`, relevés sans rien compiler */
  N.tirages = function () { const l = []; g.TIRAGE.creer({ gl: {}, programme: (...a) => { l.push(a); return null; }, texture: () => null, liberer() {} }, {}); return l; };

  /* ── états : tableaux typés ↔ JSON ── */
  const TYPES = { f32: Float32Array, u8: Uint8Array, u16: Uint16Array, u32: Uint32Array };
  N.coder = function (ta) {
    const t = ta instanceof Float32Array ? 'f32' : ta instanceof Uint16Array ? 'u16' : ta instanceof Uint32Array ? 'u32' : 'u8';
    const o = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength);
    let s = '';
    for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000));
    return { t, n: ta.length, b64: btoa(s) };
  };
  N.decoder = function (c) {
    if (ArrayBuffer.isView(c)) return c;   // venu du travailleur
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
    const toiles = [...hote.querySelectorAll('canvas:not(.il-secours)')].filter((c) => c.width > 100 && c.height > 100);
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

  /* ── contexte et toile ── */
  const enveloppes = new WeakMap();
  N.vgl = function (gl) {
    if (!g.VGL) throw new Error('charge ../gl/gl.js avant IL.noyau.vgl');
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
  N.toile = function (hote, o) {
    o = o || {};
    const canvas = hote.toilePrete || document.createElement('canvas');   // déjà là, ses programmes compilés d'avance
    hote.toilePrete = null;
    canvas.className = 'il-toile';
    hote.appendChild(canvas);
    return {
      canvas,
      /* taille en px CSS → définition du canvas, avec un budget de pixels ; k = pixels de canvas par px CSS */
      tailler(l, h, dpr, echelle) {
        const budget = ((typeof o.budget === 'function' ? o.budget() : o.budget) || 2.4e6) * (echelle || 1) * (echelle || 1);
        let k = Math.min(dpr || 1, o.dprMax || 2) * (echelle || 1);
        if (l * h * k * k > budget) k = Math.sqrt(budget / (l * h));
        k = Math.max(k, Math.min(dpr || 1, o.dprMax || 2) * 0.7);   // plancher : sous 0,7 de la toile de l'appareil l'image est floue
        const w = Math.max(2, Math.round(l * k)), ht = Math.max(2, Math.round(h * k));
        if (canvas.width !== w || canvas.height !== ht) { canvas.width = w; canvas.height = ht; }
        return { w, h: ht, k: w / l };
      }
    };
  };

  /* bruit de valeur lissé, reproductible : bruit(graine)(x, y) → 0..1 ; fbm(x, y, octaves) → 0..1 */
  N.bruit = function (graine) {
    const r = N.alea(graine || 1), P = new Uint8Array(512), V = new Float32Array(256);
    for (let i = 0; i < 256; i++) { P[i] = i; V[i] = r(); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = P[i]; P[i] = P[j]; P[j] = t; }
    for (let i = 0; i < 256; i++) P[256 + i] = P[i];
    const v = (x, y) => V[P[(P[x & 255] + y) & 511]];
    const f = (x, y) => {
      const i = Math.floor(x), j = Math.floor(y); let u = x - i, w = y - j;
      u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
      const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1);
      return a + (b - a) * u + (c - a + (a - b - c + d) * u) * w;
    };
    f.fbm = (x, y, oct = 5) => { let s = 0, a = 0.5, n = 0; for (let o = 0; o < oct; o++) { s += a * f(x, y); n += a; a *= 0.5; const t = x * 1.6 - y * 1.2 + 17.1; y = x * 1.2 + y * 1.6 + 5.3; x = t; } return s / n; };
    return f;
  };
  /* le temps vrai écoulé depuis l'image précédente (s) : à trois images par seconde tout avance au même rythme qu'à soixante.
     Plafonné à une demi-seconde ; après une absence (plus d'une seconde et demie) on ne rattrape rien. Les calculs à pas fixe
     font plusieurs pas, sans jamais allonger leur pas. */
  N.ecoule = (t, prec) => { if (!prec) return 0.016; const d = (t - prec) / 1000; return d > 1.5 ? 0.05 : Math.min(0.5, Math.max(0, d)); };
  N.borne = (v, a, b) => (v < a ? a : v > b ? b : v);
  N.doux = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* ══ le champ de terrain commun (CONTRAT.md §3) ══ */
  const COUCHES = ['fond', 'roche', 'sable', 'recif', 'lave', 'chaleur', 'ne', 'foret'];
  N.COUCHES = COUCHES;
  N.champ = function (o) {
    const l = o.l, h = o.h || o.l, cote = o.cote;
    const c = { l, h, cote, x0: o.x0 != null ? o.x0 : -(l - 1) * cote / 2, z0: o.z0 != null ? o.z0 : -(h - 1) * cote / 2, mer: o.mer || 0, an: o.an || 0, version: 1, plus: {} };
    for (const k of COUCHES) c[k] = new Float32Array(l * h);
    if (o.fond != null) c.fond.fill(o.fond);
    c.chaleur.fill(o.eau != null ? o.eau : 4);
    return c;
  };
  N.altitude = (c, k) => c.fond[k] + c.roche[k] + c.sable[k] + c.recif[k] + c.lave[k];
  N.altitudes = function (c, sortie) {
    const n = c.l * c.h, o = sortie || new Float32Array(n);
    for (let k = 0; k < n; k++) o[k] = c.fond[k] + c.roche[k] + c.sable[k] + c.recif[k] + c.lave[k];
    return o;
  };
  /* valeur d'un tableau du champ au point du monde (x, z) en mètres, bilinéaire, bornée au domaine */
  N.lireChamp = function (c, tab, x, z) {
    const u = N.borne((x - c.x0) / c.cote, 0, c.l - 1.001), v = N.borne((z - c.z0) / c.cote, 0, c.h - 1.001);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * c.l + i;
    return (tab[k] * (1 - a) + tab[k + 1] * a) * (1 - b) + (tab[k + c.l] * (1 - a) + tab[k + c.l + 1] * a) * b;
  };
  N.champEtat = function (c) {
    const e = { l: c.l, h: c.h, cote: c.cote, x0: c.x0, z0: c.z0, mer: c.mer, an: c.an };
    for (const k of COUCHES) e[k] = N.coder(c[k]);
    return e;
  };
  N.champDe = function (e) {
    const c = N.champ(e);
    c.x0 = e.x0; c.z0 = e.z0;
    for (const k of COUCHES) if (e[k]) c[k].set(N.decoder(e[k]));
    return c;
  };

  /* ══ matrices 4×4 (ordre des colonnes, comme WebGL) et caméra en orbite (CONTRAT.md §4) ══ */
  const M = (N.mat = {});
  M.mul = function (a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  M.persp = function (fovy, aspect, pres, loin) { const f = 1 / Math.tan(fovy / 2), o = new Float32Array(16); o[0] = f / aspect; o[5] = f; o[10] = (loin + pres) / (pres - loin); o[11] = -1; o[14] = 2 * loin * pres / (pres - loin); return o; };
  const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  M.vec = { moins, unit, croix, scal };
  M.viser = function (oeil, cible) {
    const z = unit(moins(oeil, cible)), x = unit(croix([0, 1, 0], z)), y = croix(z, x), o = new Float32Array(16);
    o.set([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -scal(x, oeil), -scal(y, oeil), -scal(z, oeil), 1]);
    return o;
  };
  /* cam = { cible:[x,y,z], dist, azimut, elev, fov, decale? } → { oeil, droite, haut, avant, vue, proj, vp, tan:[tx,ty], pres, loin }
     azimut 0 : la caméra est au sud de la cible et regarde vers le nord (-z) ; il croît vers l'est. decale : glisse l'image vers le haut (fraction de demi-hauteur). */
  N.camera = function (cam, aspect) {
    const ce = Math.cos(cam.elev), oeil = [cam.cible[0] + cam.dist * ce * Math.sin(cam.azimut), cam.cible[1] + cam.dist * Math.sin(cam.elev), cam.cible[2] + cam.dist * ce * Math.cos(cam.azimut)];
    const vue = M.viser(oeil, cam.cible), pres = Math.max(1, cam.dist * 0.01), loin = cam.dist * 40 + 2e5;
    const proj = M.persp(cam.fov || 0.75, aspect, pres, loin);
    proj[9] = -(cam.decale || 0);
    const ty = Math.tan((cam.fov || 0.75) / 2);
    return { oeil, droite: [vue[0], vue[4], vue[8]], haut: [vue[1], vue[5], vue[9]], avant: [-vue[2], -vue[6], -vue[10]], vue, proj, vp: M.mul(proj, vue), tan: [ty * aspect, ty], pres, loin, decale: cam.decale || 0 };
  };
  /* gestes d'orbite sur l'hôte : un doigt tourne, deux doigts pincent. o = { elev:[min,max], dist:[min,max], actif(), touche(cam), tap(px,py) } */
  N.orbite = function (hote, cam, o) {
    o = o || {};
    const doigts = new Map(); let depart = null, ecart = 0;
    const lim = o.elev || [0.04, 1.45], d = o.dist || [cam.dist * 0.25, cam.dist * 3];
    hote.style.touchAction = 'none';
    const bas = (e) => {
      if (o.actif && !o.actif()) return;
      doigts.set(e.pointerId, [e.clientX, e.clientY]);
      try { hote.setPointerCapture(e.pointerId); } catch (_) {}
      if (doigts.size === 1) depart = { x: e.clientX, y: e.clientY, t: e.timeStamp, bouge: false };
      else { depart = null; const p = [...doigts.values()]; ecart = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); }
    };
    const bouge = (e) => {
      const p = doigts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
      if (depart && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 8) depart.bouge = true;
      if (doigts.size === 1) { cam.azimut -= dx * 0.006; cam.elev = N.borne(cam.elev + dy * 0.004, lim[0], lim[1]); }
      else if (doigts.size === 2) { const q = [...doigts.values()], n = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); if (ecart > 10 && n > 10) cam.dist = N.borne(cam.dist * ecart / n, d[0], d[1]); ecart = n; }
      o.touche && o.touche(cam);
    };
    const fin = (e) => {
      if (!doigts.delete(e.pointerId)) return;
      if (e.type === 'pointerup' && depart && !depart.bouge && e.timeStamp - depart.t < 650 && o.tap) { const r = hote.getBoundingClientRect(); o.tap(e.clientX - r.left, e.clientY - r.top); }
      depart = null;
    };
    const roue = (e) => { if (o.actif && !o.actif()) return; e.preventDefault(); cam.dist = N.borne(cam.dist * Math.exp(e.deltaY * 0.001), d[0], d[1]); o.touche && o.touche(cam); };
    hote.addEventListener('pointerdown', bas); hote.addEventListener('pointermove', bouge);
    hote.addEventListener('pointerup', fin); hote.addEventListener('pointercancel', fin);
    hote.addEventListener('wheel', roue, { passive: false });
    return { retirer() { hote.removeEventListener('pointerdown', bas); hote.removeEventListener('pointermove', bouge); hote.removeEventListener('pointerup', fin); hote.removeEventListener('pointercancel', fin); hote.removeEventListener('wheel', roue); }, touche: () => doigts.size > 0 };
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
      son: o.son || { jouer() {} },
      reduit: !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches),
      emettre: o.emettre || function () {},
      toast: o.toast || function (t) { console.log(t); },
      feuille: o.feuille || function () { return null; },
      fermerFeuille: o.fermerFeuille || function () {},
      partage: IL.partage,
      repos: o.repos || (() => false),   // l'interface est endormie : un banc ne montre alors que l'image
      aller: o.aller || function () {}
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
    const boite = N.el('div', 'il-reglages');
    const tous = (instance.reglages() || []).filter((r) => !groupes || groupes.includes(r.groupe || 'avance'));
    for (const r of tous) {
      const ligne = N.el('div', 'il-reglage');
      const nom = N.el('span', 'il-reglage-nom', N.esc(r.nom));
      ligne.appendChild(nom);
      const changer = (v) => { instance.regler(r.cle, v); surChange && surChange(r.cle, v); };
      if (r.type === 'curseur') {
        const sortie = N.el('output', '', nombre(r.valeur, r.pas) + (r.unite ? ' ' + N.esc(r.unite) : ''));
        const c = N.el('input', '', null, { type: 'range', min: r.min, max: r.max, step: r.pas, 'aria-label': r.nom });
        c.value = r.valeur;
        c.addEventListener('input', () => { sortie.innerHTML = nombre(+c.value, r.pas) + (r.unite ? ' ' + N.esc(r.unite) : ''); changer(+c.value); });
        ligne.appendChild(sortie); ligne.appendChild(c);
      } else if (r.type === 'bascule') {
        const b = N.el('button', 'il-puce', r.valeur ? 'Oui' : 'Non', { type: 'button', 'aria-pressed': String(!!r.valeur) });
        b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'Oui' : 'Non'; changer(v); });
        ligne.appendChild(b);
      } else {
        const s = N.el('div', 'il-choix');
        (r.options || []).forEach((op) => {
          const b = N.el('button', 'il-puce', N.esc(op.nom), { type: 'button', 'aria-pressed': String(op.id === r.valeur) });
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
    const g2 = N.el('div', 'il-departs');
    (instance.prereglages() || []).forEach((p) => {
      const b = N.el('button', 'il-depart', '', { type: 'button' });
      if (p.vignette) {
        if (typeof p.vignette === 'string') b.appendChild(N.el('img', '', null, { src: p.vignette, alt: '' }));
        else b.appendChild(p.vignette);
      } else b.appendChild(N.el('span', 'il-depart-vide'));
      b.appendChild(N.el('span', '', '<b>' + N.esc(p.nom) + '</b><small>' + N.esc(p.phrase || '') + '</small>'));
      b.addEventListener('click', () => { instance.appliquer(p.id); choisi && choisi(p.id); });
      g2.appendChild(b);
    });
    return g2;
  };

  /* ── un banc seul dans sa page (banc-<id>.html) ── */
  IL.seul = function (id) {
    const def = IL.bancs[id];
    if (!def) { document.body.textContent = 'Banc absent : ' + id; return null; }
    document.body.classList.add('il-page');
    IL.seulActif = true;
    const hote = N.el('div', 'il-hote'); document.body.appendChild(hote);
    const barre = N.el('div', 'il-barre il-barre-seul'); document.body.appendChild(barre);
    const feuille = N.el('div', 'il-feuille-seul'); feuille.hidden = true; document.body.appendChild(feuille);
    let inst = null;
    const ouvrir = (titre, noeud) => {
      feuille.innerHTML = '<header><b>' + N.esc(titre) + '</b><button type="button" class="il-puce">Fermer</button></header>';
      feuille.querySelector('button').onclick = () => { feuille.hidden = true; };
      const corps = N.el('div'); if (noeud) corps.appendChild(noeud); feuille.appendChild(corps); feuille.hidden = false; return corps;
    };
    const ctx = N.creerCtx({
      emettre(type) { if (type === 'reglages') maj(); },
      toast(t) { const e = N.el('div', 'il-toast', N.esc(t)); document.body.appendChild(e); setTimeout(() => e.remove(), 2500); },
      feuille: ouvrir, fermerFeuille() { feuille.hidden = true; }
    });
    inst = def.creer(hote, ctx);
    const tailler = () => inst.taille(hote.clientWidth, hote.clientHeight, g.devicePixelRatio || 1);
    const bouton = (texte, fn) => { const b = N.el('button', 'il-puce', texte, { type: 'button' }); b.onclick = fn; barre.appendChild(b); return b; };
    function maj() {
      if (!inst) return;
      barre.innerHTML = '';
      if (inst.pause) { const p = bouton(inst.enPause() ? '▶' : '❚❚', () => { inst.pause(!inst.enPause()); maj(); });
      p.setAttribute('aria-label', 'Pause ou lecture'); }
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
      const dt = N.ecoule(t, prec); prec = t;
      inst.image(t / 1000, dt);
      requestAnimationFrame(boucle);
    }
    tailler(); maj(); requestAnimationFrame(boucle);
    g.__il = { instance: inst, ctx };
    return g.__il;
  };
});
