/* Le Graveur à deux mains · noyau : l'œuvre, l'emballage, le rendu 2D de secours, le trait de secours,
   la boucle et la page seule d'un banc. Global GV. Voir CONTRAT.md. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  GV.bancs = GV.bancs || {};
  const N = (GV.noyau = {});

  /* ───────── petits outils ───────── */
  N.clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  N.fr = (x, d = 2) => (+x).toFixed(d).replace('.', ',');
  N.pgcd = function pgcd(a, b) { return b ? pgcd(b, a % b) : Math.abs(a); };
  N.id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  N.copie = (o) => JSON.parse(JSON.stringify(o));
  N.b64 = {
    coder(f32) {
      const u = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength); let s = '';
      for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      return btoa(s);
    },
    decoder(t) {
      const s = atob(t), u = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      return new Float32Array(u.buffer, 0, u.length >> 2);
    },
  };
  /* adresse d'une image du module : la page autonome les porte dans GV.IMAGES */
  N.image = (nom) => (GV.IMAGES && GV.IMAGES[nom]) || 'images/' + nom;
  N.echelle = (niveau) => (niveau === 'eco' ? 0.5 : niveau === 'moyenne' ? 0.75 : 1);

  /* ───────── les cinq rendus (teintes communes, pour vignettes et secours ; B fait mieux) ───────── */
  N.RENDUS = {
    ivoire:    { nom: 'Encre sur ivoire', fond: '#f1e9d6', fond2: '#e6dbc2', encre: '#1d2a5a', melange: 'multiply', alpha: 0.9 },
    noir:      { nom: 'Lumière sur noir', fond: '#0d0c11', fond2: '#050507', encre: '#ffd9a0', melange: 'lighter', alpha: 0.6 },
    filigrane: { nom: 'Filigrane de cuivre', fond: '#1b1410', fond2: '#0e0a08', encre: '#d8955a', melange: 'lighter', alpha: 0.75 },
    aquarelle: { nom: 'Aquarelle', fond: '#f4efe4', fond2: '#ebe3d0', encre: '#2f6f8f', melange: 'multiply', alpha: 0.55 },
    gravure:   { nom: 'Gravure', fond: '#e9e1cf', fond2: '#d9ceb4', encre: '#181410', melange: 'multiply', alpha: 0.95 },
  };
  N.FEUILLE = { largeur: 240, hauteur: 240, rendu: 'ivoire' };

  /* ───────── l'œuvre ───────── */
  N.oeuvre = function (o = {}) {
    const support = Object.assign({}, N.FEUILLE, o.support);
    const outil = Object.assign({ largeur: 0.35, couleur: (N.RENDUS[support.rendu] || N.RENDUS.ivoire).encre }, o.outil);
    const r = {
      id: o.id || N.id(), machine: o.machine || 'pendules', nom: o.nom || '', date: o.date || Date.now(),
      depart: o.depart || {}, parametres: o.parametres || {}, points: o.points || new Float32Array(0),
      couches: o.couches || null, outil, support,
    };
    for (const k of ['jusqua', 'figee', 'gravure', 'tirage', 'variante']) if (o[k] != null) r[k] = o[k];
    return r;
  };
  N.recalculable = (o) => !!(GV.cine && GV.cine.tracer && o.parametres && Object.keys(o.parametres).length && !o.figee);
  /* toutes les machines, passes superposées comprises : { points, couches }.
     Une passe peut changer de machine (pass.machine : elle porte alors tous ses paramètres) et passer par le pantographe
     (pass.echelle). */
  N.tracer = function (machine, parametres, jusqua) {
    const une = (m, p, depuis = 0) => {
      if (m === 'fils' && p.manivelles && !(p.gestes && p.gestes.length)) p = Object.assign({}, p, { gestes: N.manivelles(p) });
      let duree = p.duree != null ? p.duree : GV.cine.duree(m, p);
      if (jusqua != null) duree = Math.min(duree, Math.max(0, jusqua - depuis));
      return duree > 0 ? GV.cine.tracer(m, p, { duree }) : new Float32Array(0);
    };
    const passes = parametres.passes;
    if (!passes || !passes.length) return { points: une(machine, parametres), couches: null };
    const morceaux = [], couches = []; let n = 0, t0 = 0;
    for (const q of passes) {
      const autre = q.machine && q.machine !== machine;
      const s = une(q.machine || machine, autre ? q : Object.assign({}, parametres, q, { passes: null }), t0);
      if (!s.length) continue;
      if (n) { const lev = new Float32Array([s[0], s[1], 0, t0]); morceaux.push(lev); n++; }
      if (q.echelle) for (let i = 0; i < s.length; i += 4) { s[i] *= q.echelle; s[i + 1] *= q.echelle; }
      for (let i = 3; i < s.length; i += 4) s[i] += t0;
      s[2] = 0; t0 = s[s.length - 1];
      couches.push({ i0: n, couleur: q.couleur, largeur: q.largeur }); morceaux.push(s); n += s.length / 4;
    }
    return { points: N.joindre(morceaux), couches: couches.some((c) => c.couleur || c.largeur) ? couches : null };
  };
  /* Deux manivelles (deux mains qui tournent en rythme) : chaque longueur de corde suit un excentrique (et, au besoin, un
     second, plus petit). L'élan décroît de `retrait` sur la durée ; la mécanique garde les deux cordes tendues.
     parametres.manivelles = { duree, amp: [mm, mm], f: [Hz, Hz], phase: [rad, rad], retrait, harm?: [{amp, f, phase}, …] } */
  N.manivelles = function (p) {
    const F = GV.cine.fils, q = Object.assign(F.defaut(), p), o = q.manivelles, L = F.longueurs(q, q.depart[0], q.depart[1]);
    const hz = 60, n = Math.round(o.duree * hz), g = []; let l = L.slice();
    const bloque = [false, false];
    for (let i = 0; i <= n; i++) {
      const t = i / hz, u = i / n, e = Math.min(1, t / 2.5) * (1 - (o.retrait || 0) * u);
      const voulu = [0, 1].map((k) => { const h = o.harm && o.harm[k]; return L[k] + e * (o.amp[k] * Math.sin(2 * Math.PI * o.f[k] * t + o.phase[k]) + (h ? h.amp * Math.sin(2 * Math.PI * h.f * t + h.phase) : 0)); });
      l = F.avancer(q, l, voulu, bloque).l;
      g.push({ t: +t.toFixed(4), l: [+l[0].toFixed(3), +l[1].toFixed(3)], leve: i < hz * 2.5 });
    }
    return g;
  };
  /* un geste enregistré ou rejoué se range en deux courbes (30 valeurs par seconde) au lieu d'une liste d'objets */
  N.priseDeGestes = function (g, hz = 30) {
    const T = g[g.length - 1].t, n = Math.max(2, Math.round(T * hz) + 1), l1 = new Float32Array(n), l2 = new Float32Array(n); let j = 0, leve = '';
    for (let i = 0; i < n; i++) {
      const t = Math.min(T, i / hz); while (j < g.length - 2 && g[j + 1].t < t) j++;
      const a = g[j], b = g[j + 1] || a, u = b.t > a.t ? N.clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
      l1[i] = a.l[0] + (b.l[0] - a.l[0]) * u; l2[i] = a.l[1] + (b.l[1] - a.l[1]) * u; leve += a.leve ? '1' : '0';
    }
    return { hz, l1: N.b64.coder(l1), l2: N.b64.coder(l2), leve: leve.includes('1') ? leve : '' };
  };
  /* relecture : la courbe passe par les valeurs rangées (Catmull-Rom), à 90 pas par seconde : pas de facettes */
  N.gestesDePrise = function (p) {
    const v = [N.b64.decoder(p.l1), N.b64.decoder(p.l2)], n = v[0].length, sur = 3, g = [];
    const c = (a, i) => a[N.clamp(i, 0, n - 1)];
    for (let i = 0; i < (n - 1) * sur + 1; i++) {
      const k = Math.min(n - 2, Math.floor(i / sur)), u = i / sur - k;
      const l = v.map((a) => { const p0 = c(a, k - 1), p1 = c(a, k), p2 = c(a, k + 1), p3 = c(a, k + 2); return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))); });
      g.push({ t: i / (p.hz * sur), l, leve: p.leve ? p.leve[k] === '1' : false });
    }
    return g;
  };
  N.recalculer = function (o) {
    if (!N.recalculable(o)) return o.points || new Float32Array(0);
    try { const r = N.tracer(o.machine, o.parametres, o.jusqua); o.points = r.points; if (r.couches) o.couches = r.couches; }
    catch (e) { console.warn('GV : tracé impossible', e); }
    return o.points || new Float32Array(0);
  };
  N.emballer = function (o) {
    const j = { id: o.id, machine: o.machine, nom: o.nom, date: o.date, depart: o.depart, parametres: o.parametres, outil: o.outil, support: o.support };
    if (o.couches) j.couches = o.couches;
    if (o.jusqua != null) j.jusqua = o.jusqua;
    for (const k of ['gravure', 'tirage', 'variante']) if (o[k]) j[k] = o[k];
    if (!N.recalculable(o) && o.points && o.points.length) { j.points = N.b64.coder(o.points); j.figee = true; }
    const q = j.parametres || {};
    if (o.machine === 'fils' && q.gestes && q.gestes.length > 60) {
      j.parametres = Object.assign({}, q, q.manivelles ? { gestes: [] } : { gestes: [], prise: N.priseDeGestes(q.gestes) });
    }
    return JSON.parse(JSON.stringify(j));
  };
  N.deballer = function (j) {
    const o = N.oeuvre(Object.assign({}, j, { points: null }));
    for (const k of ['jusqua', 'figee', 'gravure', 'tirage', 'variante']) if (j[k] != null) o[k] = j[k];
    if (o.parametres.prise && !(o.parametres.gestes && o.parametres.gestes.length)) o.parametres = Object.assign({}, o.parametres, { gestes: N.gestesDePrise(o.parametres.prise) });
    if (typeof j.points === 'string') o.points = N.b64.decoder(j.points); else N.recalculer(o);
    return o;
  };

  /* ───────── tracé 2D (vignettes, secours) ───────── */
  /* cadre : { x, y, l } = coin et côté en px de la feuille (support carré ou non : l = largeur) ; de/a : indices de points. */
  N.tracer2D = function (c, o, cadre, opt = {}) {
    const P = o.points; if (!P || P.length < 8) return;
    const R = N.RENDUS[o.support.rendu] || N.RENDUS.ivoire, s = cadre.l / o.support.largeur;
    const cx = cadre.x + cadre.l / 2, cy = cadre.y + (o.support.hauteur * s) / 2;
    const de = Math.max(1, opt.de || 1), a = Math.min(P.length / 4, opt.a == null ? Infinity : opt.a);
    const larg = opt.largeur != null ? opt.largeur : Math.max(0.6, o.outil.largeur * s);
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.globalCompositeOperation = opt.melange || R.melange; c.globalAlpha = opt.alpha != null ? opt.alpha : R.alpha;
    let couche = -1, coul = o.outil.couleur, lg = larg, n = 0, ouvert = false;
    const finir = () => { if (ouvert) { c.stroke(); ouvert = false; n = 0; } };
    /* lumière sur noir avec la couleur par défaut : la teinte glisse au fil du dessin, comme le trait de l'atelier */
    const glisse = o.support.rendu === 'noir' && GV.trait && GV.trait.couleurA;
    const debuter = (t) => { c.beginPath(); c.strokeStyle = glisse ? GV.trait.couleurA({ couleur: coul, glissement: o.outil.glissement }, 'noir', t) : coul; c.lineWidth = lg; ouvert = true; };
    for (let i = de; i < a; i++) {
      if (o.couches) {
        let k = couche; while (k + 1 < o.couches.length && o.couches[k + 1].i0 <= i) k++;
        if (k !== couche) { finir(); couche = k; const q = o.couches[k]; coul = q.couleur || o.outil.couleur; lg = q.largeur ? (opt.largeur != null ? larg : Math.max(0.6, q.largeur * s)) : larg; }
      }
      const j = i * 4;
      if (P[j + 2] <= 0 || P[j - 2] <= 0) { finir(); continue; }
      if (!ouvert) { debuter(P[j + 3]); c.moveTo(cx + P[j - 4] * s, cy - P[j - 3] * s); }
      c.lineTo(cx + P[j] * s, cy - P[j + 1] * s);
      if (++n >= 160) { finir(); }
    }
    finir(); c.restore();
  };
  N.papier2D = function (c, x, y, l, h, rendu, grain = true) {
    const R = N.RENDUS[rendu] || N.RENDUS.ivoire;
    const g = c.createRadialGradient(x + l * 0.42, y + h * 0.36, l * 0.05, x + l / 2, y + h / 2, l * 0.78);
    g.addColorStop(0, R.fond); g.addColorStop(1, R.fond2);
    c.save(); c.fillStyle = g; c.fillRect(x, y, l, h);
    if (grain && l >= 200) {
      let s = 12345; const al = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      const clair = R.melange === 'lighter';
      for (let i = 0, n = Math.round((l * h) / 260); i < n; i++) {
        c.strokeStyle = clair ? `rgba(255,240,220,${0.015 + al() * 0.03})` : `rgba(110,88,50,${0.03 + al() * 0.07})`;
        c.lineWidth = 0.5 + al() * 0.7; const px = x + al() * l, py = y + al() * h, a = al() * 7, d = 2 + al() * l * 0.008;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * d, py + Math.sin(a) * d); c.stroke();
      }
    }
    c.restore();
  };
  /* canvas carré : la feuille et le dessin (les points sont recalculés au besoin) */
  N.vignette = function (o, taille = 240, opt = {}) {
    if (!o.points || !o.points.length) N.recalculer(o);
    const cv = document.createElement('canvas'); cv.width = cv.height = taille;
    const c = cv.getContext('2d');
    N.papier2D(c, 0, 0, taille, taille, o.support.rendu, opt.grain !== false);
    const zoom = opt.zoom || 1, l = taille * zoom, d = (taille - l) / 2;
    N.tracer2D(c, o, { x: d, y: d, l }, { largeur: opt.largeur != null ? opt.largeur : Math.max(0.55, taille / 520), alpha: opt.alpha });
    return cv;
  };

  /* ───────── trait de secours : même API que GV.trait (CONTRAT §5) ───────── */
  N.traitSimple = {
    creer(gl, o = {}) {
      const taille = Math.min(o.taille || 2048, gl.getParameter(gl.MAX_TEXTURE_SIZE), 2048);
      const cv = document.createElement('canvas'); cv.width = cv.height = taille;
      const c = cv.getContext('2d');
      let support = Object.assign({}, N.FEUILLE, o.support), outil = Object.assign({ largeur: 0.35, couleur: '#1d2a5a' }, o.outil);
      let morceaux = [], sale = true, tex = null, dernier = null;
      const fond = () => N.papier2D(c, 0, 0, taille, taille, support.rendu);
      const peindre = (m) => N.tracer2D(c, { points: m.p, support, outil: m.outil, couches: null }, { x: 0, y: (taille - (taille * support.hauteur) / support.largeur) / 2, l: taille }, {});
      const refaire = () => { fond(); morceaux.forEach(peindre); sale = true; };
      fond();
      return {
        canvas: cv,
        ajouter(points, ot) {
          if (!points || points.length < 4) return;
          const raccord = dernier ? 4 : 0, p = new Float32Array(points.length + raccord);
          if (raccord) p.set(dernier, 0);
          p.set(points, raccord); dernier = p.slice(p.length - 4);
          const m = { p, outil: Object.assign({}, outil, ot) };
          morceaux.push(m); peindre(m); sale = true;
        },
        texture() {
          if (!tex) {
            tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            const an = gl.getExtension('EXT_texture_filter_anisotropic');
            if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
            sale = true;
          }
          if (sale) {
            gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); sale = false;
          }
          return tex;
        },
        effacer() { morceaux = []; dernier = null; fond(); sale = true; },
        regler(r = {}) { if (r.outil) outil = Object.assign({}, outil, r.outil); if (r.support) { support = Object.assign({}, support, r.support); if (r.outil == null) morceaux.forEach((m) => { m.outil.couleur = (N.RENDUS[support.rendu] || N.RENDUS.ivoire).encre; }); refaire(); } },
        photo(l = 2048) { const h = document.createElement('canvas'); h.width = h.height = l; const g = h.getContext('2d'); g.drawImage(cv, 0, 0, l, l); return Promise.resolve(h); },
        svg() { return N.svg({ points: N.joindre(morceaux.map((m) => m.p)), support, outil }); },
        detruire() { if (tex) gl.deleteTexture(tex); tex = null; morceaux = []; cv.width = cv.height = 1; },
      };
    },
  };
  N.joindre = function (liste) { let n = 0; for (const p of liste) n += p.length; const r = new Float32Array(n); let i = 0; for (const p of liste) { r.set(p, i); i += p.length; } return r; };
  N.svg = function (o) {
    const l = o.support.largeur, h = o.support.hauteur, P = o.points, R = N.RENDUS[o.support.rendu] || N.RENDUS.ivoire;
    const chemins = []; let d = '', couche = -1, coul = o.outil.couleur, gx = 1e9, gy = 1e9;
    const finir = () => { if (d.indexOf('L') > 0) chemins.push(`<path d="${d}" stroke="${coul}" stroke-width="${o.outil.largeur}"/>`); d = ''; };
    for (let i = 0; i < P.length / 4; i++) {
      const j = i * 4;
      if (o.couches) { let k = couche; while (k + 1 < o.couches.length && o.couches[k + 1].i0 <= i) k++; if (k !== couche) { finir(); couche = k; coul = o.couches[k].couleur || o.outil.couleur; } }
      if (P[j + 2] <= 0) { finir(); continue; }
      /* on allège : un point tous les 0,25 mm au moins */
      if (d && Math.hypot(P[j] - gx, P[j + 1] - gy) < 0.25) continue;
      gx = P[j]; gy = P[j + 1]; d += (d ? 'L' : 'M') + gx.toFixed(2) + ' ' + (-gy).toFixed(2);
    }
    finir();
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${l}mm" height="${h}mm" viewBox="${-l / 2} ${-h / 2} ${l} ${h}"><rect x="${-l / 2}" y="${-h / 2}" width="${l}" height="${h}" fill="${R.fond}"/><g fill="none" stroke-linecap="round" stroke-linejoin="round">${chemins.join('')}</g></svg>`;
  };

  /* ───────── boucle ───────── */
  N.boucle = function (fn) {
    if (globalThis.SOCLE && SOCLE.boucle) return SOCLE.boucle(fn);
    let id = 0, avant = 0;
    const pas = (t) => { id = requestAnimationFrame(pas); const dt = avant ? Math.min(0.1, (t - avant) / 1000) : 1 / 60; avant = t; fn(dt, t); };
    return { demarrer() { if (!id) { avant = 0; id = requestAnimationFrame(pas); } }, arreter() { cancelAnimationFrame(id); id = 0; }, get actif() { return !!id; } };
  };

  /* ───────── page seule d'un banc (banc-<id>.html) ───────── */
  N.seul = function (idBanc, opt = {}) {
    const B = GV.bancs[idBanc];
    const d = document;
    const st = d.createElement('style');
    st.textContent = 'html,body{margin:0;height:100%;overflow:hidden;background:#130d09;color:#efe3cf;font:14px/1.3 system-ui,sans-serif}'
      + '.gs-hote{position:fixed;inset:0;touch-action:none}.gs-barre{position:fixed;left:0;right:0;bottom:0;display:flex;gap:8px;padding:8px;overflow-x:auto;z-index:5}'
      + '.gs-barre button,.gs-p button,.gs-p select{background:#2a1d13;color:#efe3cf;border:1px solid #8a6a3a;border-radius:20px;min-height:44px;padding:0 14px;font:inherit;white-space:nowrap}'
      + '.gs-barre button.actif{background:#8a6a3a;color:#1a120c}.gs-p{position:fixed;left:8px;right:8px;bottom:68px;max-height:50vh;overflow:auto;background:#1c130cf2;border:1px solid #8a6a3a;border-radius:14px;padding:12px;z-index:6}'
      + '.gs-p label{display:block;margin:8px 0}.gs-p input[type=range]{width:100%;height:36px}';
    d.head.appendChild(st);
    const hote = d.createElement('div'); hote.className = 'gs-hote'; d.body.appendChild(hote);
    if (!B) { hote.textContent = 'Banc « ' + idBanc + ' » absent.'; return null; }
    const ctx = {
      qualite: { niveau: 'auto', echelle: 1 }, reduit: matchMedia('(prefers-reduced-motion: reduce)').matches, son: null, noyau: N,
      marges: { haut: 8, bas: 64, gauche: 8, droite: 8 },
      evenement(nom, det) { if (nom === 'etat') rafraichir(); if (nom === 'dire') dire.textContent = det; if (opt.evenement) opt.evenement(nom, det); },
    };
    const barre = d.createElement('div'); barre.className = 'gs-barre';
    const dire = d.createElement('div'); dire.style.cssText = 'position:fixed;top:8px;left:12px;right:12px;text-align:center;pointer-events:none;z-index:5';
    const panneau = d.createElement('div'); panneau.className = 'gs-p'; panneau.hidden = true;
    d.body.append(barre, dire, panneau);
    const inst = B.creer(hote, ctx);
    const taille = () => inst.taille(hote.clientWidth, hote.clientHeight, devicePixelRatio || 1);
    const bouton = (nom, f, actif) => { const b = d.createElement('button'); b.textContent = nom; if (actif) b.className = 'actif'; b.onclick = f; return b; };
    function rafraichir() {
      if (!inst) return;
      barre.textContent = '';
      (inst.actions ? inst.actions() : []).forEach((a) => barre.appendChild(bouton(a.nom, () => { inst.agir(a.id); rafraichir(); }, a.actif)));
      (inst.vues ? inst.vues() : []).forEach((v) => barre.appendChild(bouton(v.nom, () => { inst.vue(v.id); rafraichir(); }, inst.vue() === v.id)));
      barre.appendChild(bouton('Réglages', () => { panneau.hidden = !panneau.hidden; if (!panneau.hidden) remplir(); }));
    }
    function remplir() {
      panneau.textContent = '';
      (inst.prereglages ? inst.prereglages() : []).forEach((p) => panneau.appendChild(bouton(p.nom, () => { inst.appliquer(p.id); remplir(); })));
      (inst.reglages ? inst.reglages() : []).forEach((r) => {
        const l = d.createElement('label'); l.textContent = r.nom + ' ';
        let e;
        if (r.type === 'choix') { e = d.createElement('select'); (r.options || []).forEach((o) => { const q = d.createElement('option'); q.value = o.id; q.textContent = o.nom; e.appendChild(q); }); e.value = r.valeur; e.onchange = () => inst.regler(r.cle, e.value); }
        else if (r.type === 'bascule') { e = d.createElement('input'); e.type = 'checkbox'; e.checked = !!r.valeur; e.onchange = () => inst.regler(r.cle, e.checked); }
        else { e = d.createElement('input'); e.type = 'range'; e.min = r.min; e.max = r.max; e.step = r.pas; e.value = r.valeur; const v = d.createElement('b'); v.textContent = N.fr(r.valeur) + (r.unite ? ' ' + r.unite : ''); l.appendChild(v); e.oninput = () => { inst.regler(r.cle, +e.value); v.textContent = N.fr(e.value) + (r.unite ? ' ' + r.unite : ''); }; }
        l.appendChild(e); panneau.appendChild(l);
      });
    }
    const boucle = N.boucle((dt, t) => inst.image(t / 1000 || performance.now() / 1000, dt));
    addEventListener('resize', taille);
    d.addEventListener('visibilitychange', () => { inst.actif && inst.actif(!d.hidden); if (d.hidden) boucle.arreter(); else boucle.demarrer(); });
    taille(); inst.actif && inst.actif(true); rafraichir(); boucle.demarrer();
    return (globalThis.__gv = { inst, ctx, boucle });
  };
})();
