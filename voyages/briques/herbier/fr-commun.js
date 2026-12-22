/* L'Herbier de l'infini — fr-commun.js : outils partagés par l'interface, les ateliers et le livre.
   HERB.h(), HERB.hasard(graine), HERB.stock, HERB.gestes(), HERB.toile(), HERB.Nuage (accumulation de densité),
   HERB.ateliers (registre) et HERB.specimens (ce qu'un atelier sait confier à la planche bleue et au livre). */
(function (g) {
  'use strict';
  const H = (g.HERB = g.HERB || {});

  H.borne = (v, a, b) => (v < a ? a : v > b ? b : v);
  H.copie = (o) => JSON.parse(JSON.stringify(o));

  /* h('button', {class:'x', onclick}, 'texte', enfant…) */
  H.h = function (tag, attrs, ...enfants) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'class') e.className = v;
      else if (k === 'value') e.value = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of enfants.flat()) if (c != null && c !== false) e.append(c);
    return e;
  };

  H.hasard = function (graine) {
    let a = graine >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* Mémoire de l'appareil ; sans erreur si le navigateur la refuse (fenêtre privée, file://). */
  H.stock = {
    lire(cle, defaut) {
      try { const t = localStorage.getItem('herbier.' + cle); return t == null ? defaut : JSON.parse(t); } catch (e) { return defaut; }
    },
    ecrire(cle, v) {
      try { localStorage.setItem('herbier.' + cle, JSON.stringify(v)); return true; } catch (e) { return false; }
    }
  };

  /* Gestes à un ou deux doigts sur un élément. Coordonnées en pixels CSS relatifs à l'élément.
     o.prise(x,y) → objet si le doigt attrape une poignée (alors o.tirer(objet,x,y) et o.lacher(objet)) ;
     sinon o.glisser(dx,dy,x,y), o.pincer(facteur, x, y, rotation, dx, dy), o.toucher(x,y). */
  H.gestes = function (el, o) {
    const doigts = new Map();
    let prise = null, bouge = 0, deux = null;
    el.style.touchAction = 'none';
    const ici = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const paire = () => {
      const [a, b] = [...doigts.values()];
      return { d: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      const p = ici(e);
      doigts.set(e.pointerId, p);
      if (doigts.size === 1) { bouge = 0; prise = o.prise ? o.prise(p.x, p.y) : null; }
      else if (doigts.size === 2) { deux = paire(); bouge = 99; if (prise && o.lacher) o.lacher(prise); prise = null; }
    });
    el.addEventListener('pointermove', (e) => {
      const av = doigts.get(e.pointerId);
      if (!av) return;
      const p = ici(e);
      doigts.set(e.pointerId, p);
      if (doigts.size >= 2) {
        const n = paire();
        if (o.pincer) {
          let rot = n.a - deux.a;
          if (rot > Math.PI) rot -= 2 * Math.PI;
          if (rot < -Math.PI) rot += 2 * Math.PI;
          o.pincer(n.d / deux.d, n.x, n.y, rot, n.x - deux.x, n.y - deux.y);
        }
        deux = n;
      } else {
        const dx = p.x - av.x, dy = p.y - av.y;
        bouge += Math.abs(dx) + Math.abs(dy);
        if (prise) { if (bouge > 6 || prise.tout) o.tirer(prise, p.x, p.y); }
        else if (bouge > 6 && o.glisser) o.glisser(dx, dy, p.x, p.y);
      }
    });
    const fin = (e) => {
      if (!doigts.has(e.pointerId)) return;
      const p = ici(e);
      doigts.delete(e.pointerId);
      if (!doigts.size) {
        /* une poignée touchée sans être tirée reste un simple toucher */
        if (prise) { if (o.lacher) o.lacher(prise); prise = null; }
        if (bouge <= 6 && e.type === 'pointerup' && o.toucher) o.toucher(p.x, p.y);
        if (o.fin) o.fin();
      }
    };
    el.addEventListener('pointerup', fin);
    el.addEventListener('pointercancel', fin);
    el.addEventListener('wheel', (e) => {
      if (!o.pincer) return;
      e.preventDefault();
      const p = ici(e);
      o.pincer(Math.exp(-e.deltaY * 0.0015), p.x, p.y, 0, 0, 0);
    }, { passive: false });
  };

  /* Ajuste la définition d'un canvas à sa taille affichée ; vrai si elle a changé. */
  H.toile = function (c, maxPixels) {
    const w = Math.max(2, c.clientWidth), h = Math.max(2, c.clientHeight);
    let k = Math.min(g.devicePixelRatio || 1, 2);
    const max = maxPixels || 1300000;
    if (w * h * k * k > max) k = Math.sqrt(max / (w * h));
    const W = Math.round(w * k), Ht = Math.round(h * k);
    c.echelleCss = W / w;
    if (c.width === W && c.height === Ht) return false;
    c.width = W; c.height = Ht;
    return true;
  };

  /* Accumulation de points colorés, développée en densité logarithmique (méthode des flammes de S. Draves). */
  H.Nuage = class {
    constructor(w, h) {
      this.w = w; this.h = h;
      const n = w * h;
      this.d = new Float32Array(n);
      this.r = new Float32Array(n); this.v = new Float32Array(n); this.b = new Float32Array(n);
      this.total = 0;
    }
    vider() { this.d.fill(0); this.r.fill(0); this.v.fill(0); this.b.fill(0); this.total = 0; }
    /* o : {fond:[r,v,b], exposition, gamma, eclat, masque:false}. Écrit dans l'ImageData img. */
    developper(img, o) {
      const { d, r, v, b, w, h } = this, px = img.data;
      const fond = o.fond || [6, 8, 14];
      let somme = 0, pleins = 0;
      for (let i = 0; i < d.length; i += 3) if (d[i] > 0) { somme += d[i]; pleins++; }
      const moyenne = pleins ? somme / pleins : 1;
      const k = (o.exposition || 1) * 4 / moyenne;
      const norme = Math.log1p(k * moyenne * 14);
      const gam = 1 / (o.gamma || 2.2), eclat = o.eclat == null ? 0.85 : o.eclat;
      /* table de la correction gamma : évite une puissance par pixel */
      const T = 2048, table = new Float32Array(T + 1);
      for (let i = 0; i <= T; i++) table[i] = Math.pow(i / T, gam);
      let j = 0, i = 0;
      for (let y = 0; y < h; y++) {
        const dy = y / h - 0.5;
        for (let x = 0; x < w; x++, i++, j += 4) {
          const n = d[i];
          let a = 0, R = 0, V = 0, B = 0;
          if (n > 0) {
            let l = Math.log1p(k * n) / norme;
            if (l > 1) l = 1;
            a = table[(l * T) | 0];
            const s = eclat * (a / n) + (1 - eclat) * (l / n);
            R = r[i] * s; V = v[i] * s; B = b[i] * s;
            const m = Math.max(R, V, B);
            if (m > 1) { const blanc = Math.min(1, (m - 1) * 0.6); R = R / m + (1 - R / m) * blanc; V = V / m + (1 - V / m) * blanc; B = B / m + (1 - B / m) * blanc; }
          }
          if (o.masque) {
            px[j] = px[j + 1] = px[j + 2] = 255; px[j + 3] = a * 255;
            continue;
          }
          const dx = x / w - 0.5, halo = Math.max(0, 1 - (dx * dx + dy * dy) * 2.2);
          const fa = 1 - (a > 1 ? 1 : a);
          px[j] = fond[0] * (0.5 + halo) * fa + R * 255;
          px[j + 1] = fond[1] * (0.5 + halo) * fa + V * 255;
          px[j + 2] = fond[2] * (0.5 + halo) * fa + B * 255;
          px[j + 3] = 255;
        }
      }
    }
  };

  H.hexRgb = (s) => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];

  /* Registre des ateliers : {id, nom, sous, monter(ctx) → {demonter(), etat(), image()}, specimen(etat, canvas)} */
  const liste = [];
  H.ateliers = {
    inscrire(a) { liste.push(a); },
    tous: () => liste.slice(),
    trouver: (id) => liste.find((a) => a.id === id)
  };
  /* Un spécimen = {moteur, etat, nom}. masque() le recalcule en blanc sur transparent. */
  H.specimens = {
    masque(spec, taille) {
      const c = document.createElement('canvas');
      c.width = c.height = taille;
      const a = H.ateliers.trouver(spec.moteur);
      if (a && a.specimen) a.specimen(spec.etat, c);
      return c;
    }
  };
})(window);
