/* L'Aquarium des lois minuscules · noyau (voir CONTRAT.md).
   La globale LO, les registres (moteurs, matières, bancs), le codage des états, le hasard reproductible, la toile,
   l'historique à points de contrôle, le `ctx` des bancs, le panneau de réglages et LO.seul (un banc seul dans sa page). */
(function (g) {
  'use strict';
  const LO = (g.LO = g.LO || {});
  LO.moteurs = LO.moteurs || {};
  LO.matieres = LO.matieres || {};
  LO.bancs = LO.bancs || {};
  const N = (LO.noyau = LO.noyau || {});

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
    const toiles = [...hote.querySelectorAll('canvas:not(.lo-secours)')].filter((c) => c.width > 100 && c.height > 100);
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
    if (!g.VGL) throw new Error('charge ../gl/gl.js avant LO.noyau.vgl');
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
    canvas.className = 'lo-toile';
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

  /* ── historique : points de contrôle en mémoire bornée ──
     H.noter(action)  H.geste()  H.suivre()  H.aller(generation, exact)  H.bornes()  H.vider()
     Entre le début d'un geste et sa fin, l'état a été modifié à des générations que personne n'a notées :
     on ne prétend pas les rejouer, `aller` s'arrête au début du geste. */
  N.historique = function (o) {
    const m = () => (typeof o.moteur === 'function' ? o.moteur() : o.moteur);
    const tous = o.tous || 128, octetsMax = o.octets || 48e6, rejeuMax = o.rejeuMax || 4000;
    let points = [], trous = [], debutGeste = null, octets = 0, sommet = 0, recul = null;
    const poids = (i) => (i.donnees ? i.donnees.byteLength : 0) + (i.plus ? i.plus.byteLength : 0) + 200;
    function retirer(k) { octets -= poids(points[k].i); points.splice(k, 1); }
    function eclaircir() {
      while (octets > octetsMax && points.length > 2) {
        // le passé s'espace : on retire le point périodique dont les voisins sont les plus serrés ;
        // un point d'action n'est jamais retiré du milieu (le rejeu serait faux), seul le début de l'histoire peut tomber
        let choix = -1, meilleur = Infinity;
        for (let k = 1; k < points.length - 1; k++) {
          if (points[k].action) continue;
          const ecart = (points[k + 1].g - points[k - 1].g) * (1 + k / points.length);
          if (ecart < meilleur) { meilleur = ecart; choix = k; }
        }
        retirer(choix < 0 ? 0 : choix);
      }
    }
    /* après un retour en arrière, repartir de là efface l'ancienne suite */
    function repartir(mo) {
      if (recul == null || mo.generation <= recul) return;
      for (let k = points.length - 1; k >= 0; k--) if (points[k].g > recul) retirer(k);
      trous = trous.filter((t) => t[1] <= recul);
      sommet = mo.generation; recul = null;
    }
    function ranger(gen, i, action) {
      const p = { g: gen, i, action: !!action };
      let k = points.length; while (k > 0 && points[k - 1].g > gen) k--;
      points.splice(k, 0, p); octets += poids(i); sommet = Math.max(sommet, gen);
      eclaircir();
    }
    let epoque = 0, attendu = null;   // lecture différée en cours (moteurs qui savent `demander`)
    const H = {
      vider() { epoque++; attendu = null; points = []; trous = []; octets = 0; sommet = 0; debutGeste = null; recul = null; },
      geste() { const mo = m(); if (!mo || debutGeste != null) return; if (!points.length) H.noter(false); debutGeste = mo.generation; },
      noter(action) {
        const mo = m(); if (!mo) return;
        repartir(mo);
        const gen = mo.generation;
        const depuis = debutGeste != null ? Math.min(debutGeste, gen) : gen;
        if (action) {
          epoque++; attendu = null;
          // l'avenir d'avant la décision n'existe plus
          for (let k = points.length - 1; k >= 0; k--) if (points[k].g > depuis || points[k].g === gen) retirer(k);
          trous = trous.filter((t) => t[1] <= depuis);
          if (gen > depuis) trous.push([depuis, gen]);
          debutGeste = null; sommet = gen; recul = null;
        } else if (points.some((p) => p.g === gen)) return;
        if (action || !mo.demander) { ranger(gen, mo.instantane(), action); return; }
        /* les points que personne n'a demandés (le premier, puis les périodiques) sont lus sans arrêter la page */
        if (attendu === gen) return;
        const lu = mo.demander(), moi = epoque; attendu = gen; sommet = Math.max(sommet, gen);
        const attendre = () => { const v = lu(); if (v === null) { setTimeout(attendre, 50); return; } if (attendu === gen) attendu = null; if (v && moi === epoque && !points.some((p) => p.g === gen)) ranger(gen, v, false); };
        setTimeout(attendre, 50);
      },
      suivre() {
        const mo = m(); if (!mo) return;
        repartir(mo);
        if (points.length && mo.generation < points[0].g) H.vider();   // un autre monde a pris la place
        if (mo.generation > sommet) sommet = mo.generation;
        if (attendu != null) return;
        if (!points.length) { H.noter(false); return; }
        if (debutGeste != null) return;
        let k = points.length - 1; while (k > 0 && points[k].g > mo.generation) k--;
        if (mo.generation - points[k].g >= tous) H.noter(false);
      },
      /* exact : rejoue jusqu'à la génération voulue ; sinon s'arrête au point de contrôle (glissement rapide du doigt) */
      aller(gen, exact) {
        const mo = m(); if (!mo || !points.length) return false;
        gen = Math.max(points[0].g, Math.min(sommet, Math.round(gen)));
        for (const t of trous) if (gen > t[0] && gen < t[1]) gen = t[0];
        let k = points.length - 1; while (k > 0 && points[k].g > gen) k--;
        const p = points[k];
        if (!exact || mo.generation < p.g || mo.generation > gen || points.some((q) => q.action && q.g === gen)) mo.revenir(p.i);
        if (exact) { const reste = Math.min(rejeuMax, gen - mo.generation); if (reste > 0) mo.pas(reste); }
        recul = mo.generation < sommet ? mo.generation : null;
        return true;
      },
      bornes() { const mo = m(); return { min: points.length ? points[0].g : 0, max: Math.max(sommet, mo ? mo.generation : 0), ici: mo ? mo.generation : 0 }; },
      compte() { return { points: points.length, octets }; }
    };
    return H;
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
    const boite = N.el('div', 'lo-reglages');
    const tous = (instance.reglages() || []).filter((r) => !groupes || groupes.includes(r.groupe || 'avance'));
    for (const r of tous) {
      const ligne = N.el('div', 'lo-reglage');
      const nom = N.el('span', 'lo-reglage-nom', N.esc(r.nom));
      ligne.appendChild(nom);
      const changer = (v) => { instance.regler(r.cle, v); surChange && surChange(r.cle, v); };
      if (r.type === 'curseur') {
        const sortie = N.el('output', '', nombre(r.valeur, r.pas) + (r.unite ? ' ' + N.esc(r.unite) : ''));
        const c = N.el('input', '', null, { type: 'range', min: r.min, max: r.max, step: r.pas, 'aria-label': r.nom });
        c.value = r.valeur;
        c.addEventListener('input', () => { sortie.innerHTML = nombre(+c.value, r.pas) + (r.unite ? ' ' + N.esc(r.unite) : ''); changer(+c.value); });
        ligne.appendChild(sortie); ligne.appendChild(c);
      } else if (r.type === 'bascule') {
        const b = N.el('button', 'lo-puce', r.valeur ? 'Oui' : 'Non', { type: 'button', 'aria-pressed': String(!!r.valeur) });
        b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'Oui' : 'Non'; changer(v); });
        ligne.appendChild(b);
      } else {
        const s = N.el('div', 'lo-choix');
        (r.options || []).forEach((op) => {
          const b = N.el('button', 'lo-puce', N.esc(op.nom), { type: 'button', 'aria-pressed': String(op.id === r.valeur) });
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
    const g2 = N.el('div', 'lo-departs');
    (instance.prereglages() || []).forEach((p) => {
      const b = N.el('button', 'lo-depart', '', { type: 'button' });
      if (p.vignette) {
        if (typeof p.vignette === 'string') b.appendChild(N.el('img', '', null, { src: p.vignette, alt: '' }));
        else b.appendChild(p.vignette);
      } else b.appendChild(N.el('span', 'lo-depart-vide'));
      b.appendChild(N.el('span', '', '<b>' + N.esc(p.nom) + '</b><small>' + N.esc(p.phrase || '') + '</small>'));
      b.addEventListener('click', () => { instance.appliquer(p.id); choisi && choisi(p.id); });
      g2.appendChild(b);
    });
    return g2;
  };

  /* ── un banc seul dans sa page (banc-<id>.html) ── */
  LO.seul = function (id) {
    const def = LO.bancs[id];
    if (!def) { document.body.textContent = 'Banc absent : ' + id; return null; }
    document.body.classList.add('lo-page');
    const hote = N.el('div', 'lo-hote'); document.body.appendChild(hote);
    const barre = N.el('div', 'lo-barre lo-barre-seul'); document.body.appendChild(barre);
    const feuille = N.el('div', 'lo-feuille-seul'); feuille.hidden = true; document.body.appendChild(feuille);
    let inst = null, histo = null;
    const ouvrir = (titre, noeud) => {
      feuille.innerHTML = '<header><b>' + N.esc(titre) + '</b><button type="button" class="lo-puce">Fermer</button></header>';
      feuille.querySelector('button').onclick = () => { feuille.hidden = true; };
      const corps = N.el('div'); if (noeud) corps.appendChild(noeud); feuille.appendChild(corps); feuille.hidden = false; return corps;
    };
    const ctx = N.creerCtx({
      emettre(type) { if (type === 'action' && histo) histo.noter(true); if (type === 'geste' && histo) histo.geste(); if (type === 'neuf' && histo) histo.vider(); if (type === 'reglages') maj(); },
      toast(t) { const e = N.el('div', 'lo-toast', N.esc(t)); document.body.appendChild(e); setTimeout(() => e.remove(), 2500); },
      feuille: ouvrir, fermerFeuille() { feuille.hidden = true; }
    });
    inst = def.creer(hote, ctx);
    histo = N.historique({ moteur: () => inst.moteur, tous: def.moteur === 'lenia' ? 64 : 200 });
    const tailler = () => inst.taille(hote.clientWidth, hote.clientHeight, g.devicePixelRatio || 1);
    const bouton = (texte, fn) => { const b = N.el('button', 'lo-puce', texte, { type: 'button' }); b.onclick = fn; barre.appendChild(b); return b; };
    let gen = null;
    function maj() {
      if (!inst) return;
      barre.innerHTML = '';
      const p = bouton(inst.enPause() ? '▶' : '❚❚', () => { inst.pause(!inst.enPause()); maj(); });
      p.setAttribute('aria-label', 'Pause ou lecture');
      bouton('+1', () => { inst.pause(true); inst.avancer(1); maj(); });
      bouton('Départs', () => ouvrir('Départs', N.departs(inst, () => { histo.vider(); feuille.hidden = true; maj(); })));
      bouton('Réglages', () => ouvrir('Réglages', N.panneau(inst)));
      (inst.outils ? inst.outils() : []).forEach((o) => {
        const b = bouton((o.icone || '') + '<span>' + N.esc(o.nom) + '</span>', () => { inst.outil(o.id); maj(); });
        b.setAttribute('aria-pressed', String(!!o.actif));
      });
      gen = N.el('span', 'lo-gen'); barre.appendChild(gen);
    }
    g.addEventListener('resize', tailler);
    let prec = 0;
    function boucle(t) {
      const dt = prec ? Math.min(0.1, (t - prec) / 1000) : 0.016; prec = t;
      inst.image(t / 1000, dt); histo.suivre();
      if (gen && inst.moteur) gen.textContent = 'gén. ' + inst.moteur.generation;
      requestAnimationFrame(boucle);
    }
    tailler(); maj(); requestAnimationFrame(boucle);
    g.__lo = { instance: inst, ctx, historique: histo };
    return g.__lo;
  };
})(typeof window !== 'undefined' ? window : globalThis);
