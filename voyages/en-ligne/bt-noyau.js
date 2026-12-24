/* Voyages · boutique — noyau : espace de noms, outils, horloge unique, mémoire locale.
   Scripts classiques, sans dépendance, sans requête réseau (marche en file:// et dans la WebView). */
(function () {
  'use strict';
  const BT = (window.BT = window.BT || {});
  BT.version = 1;
  BT.entrees = {};   // crochets d'entrée dans un module   : BT.entrees.nom = { entrer(ctx), sortir(ctx) }
  BT.ecouteursLieu = []; // fonctions appelées à chaque lieu chargé : (lieu) => {}
  BT.reactions = {}; // petites réactions au toucher        : BT.reactions.nom = (ctx) => {}
  BT.effets = {};    // fabriques d'effets d'ambiance       : BT.effets.nom = (params, monde) => effet

  BT.$ = (sel, racine) => (racine || document).querySelector(sel);
  BT.el = (tag, classe, parent, texte) => {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte != null) e.textContent = texte;
    if (parent) parent.appendChild(e);
    return e;
  };
  BT.svg = (html, classe) => { const d = document.createElement('span'); d.className = classe || 'ico'; d.innerHTML = html; return d; };
  BT.clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  BT.lerp = (a, b, t) => a + (b - a) * t;
  BT.facilites = {
    lin: (t) => t,
    entree: (t) => t * t * t,
    sortie: (t) => 1 - Math.pow(1 - t, 3),
    douce: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    ressort: (t) => { const c = 1.70158 * 1.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  };
  // hasard reproductible (mulberry32)
  BT.hasard = (graine) => { let a = graine >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  BT.attendre = (ms) => new Promise((r) => setTimeout(r, ms));

  /* mémoire locale (préférences et progression) : jamais indispensable, l'application marche sans */
  BT.stock = {
    lire(cle, defaut) { try { const v = localStorage.getItem('bt.' + cle); return v == null ? defaut : JSON.parse(v); } catch (e) { return defaut; } },
    ecrire(cle, val) { try { localStorage.setItem('bt.' + cle, JSON.stringify(val)); } catch (e) { /* stockage refusé : tant pis */ } },
  };

  /* L'horloge unique : un seul requestAnimationFrame pour la vue, les effets et les interpolations.
     Elle s'arrête quand la page est cachée ou quand un module est ouvert (BT.pause / BT.reprise comptent les demandes). */
  const horloge = (BT.horloge = {
    taches: new Set(), pauses: new Set(), t: 0, dt: 0.016, lance: false, dernier: 0, moyenne: 16,
    ajouter(f) { horloge.taches.add(f); horloge.demarrer(); return () => horloge.taches.delete(f); },
    demarrer() {
      if (horloge.lance || horloge.pauses.size) return;
      horloge.lance = true; horloge.dernier = performance.now();
      requestAnimationFrame(horloge.pas);
    },
    pas(now) {
      if (horloge.pauses.size) { horloge.lance = false; return; }
      const dt = Math.min(0.05, Math.max(0.001, (now - horloge.dernier) / 1000));
      horloge.dernier = now; horloge.dt = dt; horloge.t += dt;
      horloge.moyenne += (dt * 1000 - horloge.moyenne) * 0.05; // lissée, sert à régler la qualité des effets
      for (const f of Array.from(horloge.taches)) { try { f(dt, horloge.t); } catch (e) { console.error(e); horloge.taches.delete(f); } }
      requestAnimationFrame(horloge.pas);
    },
  });
  BT.pause = (raison) => { horloge.pauses.add(raison); };
  BT.reprise = (raison) => { horloge.pauses.delete(raison); horloge.demarrer(); };
  document.addEventListener('visibilitychange', () => (document.hidden ? BT.pause('cache') : BT.reprise('cache')));

  /* interpolation : BT.tween({ duree (ms), facilite, pas(e), fin }) → Promise ; .annuler() */
  BT.tween = (o) => {
    let stop, termine = false, t0 = null, resolve;
    const p = new Promise((r) => (resolve = r));
    const duree = Math.max(1, o.duree || 400), fac = BT.facilites[o.facilite || 'douce'] || o.facilite;
    const fini = (ok) => { if (termine) return; termine = true; if (stop) stop(); resolve(ok); };
    stop = horloge.ajouter((dt) => {
      if (t0 === null) t0 = horloge.t - dt;
      const x = Math.min(1, (horloge.t - t0) * 1000 / duree);
      o.pas(fac(x), x);
      if (x >= 1) { if (o.fin) o.fin(); fini(true); }
    });
    p.annuler = () => fini(false);
    return p;
  };
})();
