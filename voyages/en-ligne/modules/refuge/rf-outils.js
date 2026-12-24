/* Le refuge vivant — rf-outils.js (chargé en premier, aucune dépendance)
   Espace de noms commun RF, petites maths, hasard à graine (sfc32), grille spatiale, bus d'évènements.

   RF.on(type, fn) → off()        type '*' : tous les évènements ; fn(evt) où evt = { type, acteurs?, lieu?, enonce?, ... }
   RF.une(type, fn) → off()       une seule fois
   RF.emit(type, donnees) → evt   donnees est copiée dans evt (evt.type = type, evt.t = horodatage du monde si connu)
   RF.M  : clamp, mix, damp, wrap, lisse, hypot, TAU, aleaDe(graine)
   RF.PCG(graine) → { suivant() ∈ [0,1), entier(n), entre(a,b), choisir(liste), melanger(liste), etat(), reprendre(e) }
   RF.Grille(taille) : vider(), mettre(obj, x, z), voisins(x, z, rayon, rappel(obj)) — pour les voisins et collisions
*/
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});

  // ---------- maths ----------
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, taux, dt) => mix(a, b, 1 - Math.exp(-taux * dt));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const lisse = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
  RF.M = { TAU, clamp, mix, damp, wrap, lisse, hypot: Math.hypot };

  // ---------- hasard à graine : sfc32 (petit générateur rapide à 128 bits d'état, domaine public) ----------
  function PCG(graine) {
    const s0 = typeof graine === 'number' ? graine >>> 0 : chaineVersEntier(String(graine));
    let a = 0x9e3779b9, b = 0x243f6a88, c = 0xb7e15162, d = s0 ^ 0xdeadbeef;
    const brut = () => {
      const t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11); c = (c + t) | 0;
      return t >>> 0;
    };
    for (let i = 0; i < 15; i++) brut();
    const u = () => brut() / 4294967296;
    const g = {
      suivant: u,
      entier: (n) => Math.floor(u() * n),
      entre: (x, y) => x + (y - x) * u(),
      choisir: (liste) => liste[Math.floor(u() * liste.length)],
      melanger(liste) { for (let i = liste.length - 1; i > 0; i--) { const j = g.entier(i + 1); [liste[i], liste[j]] = [liste[j], liste[i]]; } return liste; },
      etat: () => [a, b, c, d],
      reprendre(e) { if (Array.isArray(e) && e.length === 4) { [a, b, c, d] = e.map((v) => v | 0); } return g; },
    };
    return g;
  }
  function chaineVersEntier(t) { let x = 2166136261; for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  RF.PCG = PCG;
  RF.M.hacher = chaineVersEntier;
  RF.M.aleaDe = (graine) => PCG(graine).suivant;

  // ---------- grille spatiale (plan x-z) ----------
  function Grille(taille = 1) {
    const cases = new Map();
    const cle = (i, k) => i * 73856093 ^ k * 19349663;
    return {
      taille,
      vider() { cases.clear(); },
      mettre(obj, x, z) {
        const c = cle(Math.floor(x / taille), Math.floor(z / taille));
        let l = cases.get(c); if (!l) cases.set(c, (l = [])); l.push(obj);
      },
      voisins(x, z, rayon, rappel) {
        const i0 = Math.floor((x - rayon) / taille), i1 = Math.floor((x + rayon) / taille);
        const k0 = Math.floor((z - rayon) / taille), k1 = Math.floor((z + rayon) / taille);
        for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
          const l = cases.get(cle(i, k)); if (l) for (const o of l) rappel(o);
        }
      },
    };
  }
  RF.Grille = Grille;

  // ---------- longs travaux par tranches ----------
  // Avance un générateur sans figer l'image : après chaque image, une tranche des deux tiers de l'intervalle (6 à 24 ms ; une image lente attend la carte, pas le processeur), hors du
  // rappel d'animation. o.vif : rien à animer à l'écran (ouverture), tranches de 30 ms qui se suivent. o.stop() vrai : abandonné (la promesse rend undefined).
  // o.presse() vrai : quelqu'un attend ; tranches de 24 ms qui se suivent, l’image passe entre deux. o.calme : au repos seulement, tranches de 6 ms.
  RF.parTranches = function (gen, o) {
    o = o || {}; const canal = new MessageChannel();
    return new Promise((ok, non) => {
      let avant = 0, moy = 16, arme = false, pas = 0; const fermer = () => { canal.port1.close(); canal.port2.close(); };
      const suite = () => { arme = true; if (o.vif || (o.presse && o.presse())) { canal.port2.postMessage(0); return; } let vu = false; const f = (t) => { if (vu) return; vu = true; if (avant && t > avant) moy += (Math.min(50, t - avant) - moy) * .2; avant = t; canal.port2.postMessage(0); }; requestAnimationFrame(f); setTimeout(() => f(performance.now()), 120); };
      canal.port1.onmessage = () => {
        if (!arme) return; arme = false;
        if (o.stop && o.stop()) { fermer(); ok(undefined); return; }
        const presse = o.presse && o.presse();
        if (o.calme && !presse && !o.calme()) { setTimeout(() => { arme = true; canal.port2.postMessage(0); }, 200); return; }
        const fin = performance.now() + (document.hidden ? 40 : o.vif ? 30 : presse ? 24 : o.calme ? 6 : Math.max(6, Math.min(24, moy * .7)));
        try { let s; do { s = gen.next(); pas++; } while (!s.done && performance.now() < fin); if (o.avance) o.avance(pas); if (s.done) { fermer(); ok(s.value); } else suite(); } catch (e) { fermer(); non(e); }
      };
      arme = true; canal.port2.postMessage(0);
    });
  };

  // ---------- bus d'évènements ----------
  const abonnes = new Map();
  RF.on = function (type, fn) {
    let l = abonnes.get(type); if (!l) abonnes.set(type, (l = new Set())); l.add(fn);
    return () => l.delete(fn);
  };
  RF.une = function (type, fn) { const off = RF.on(type, (e) => { off(); fn(e); }); return off; };
  RF.emit = function (type, donnees) {
    const evt = Object.assign({}, donnees || {}, { type });
    if (evt.t === undefined && RF.monde && RF.monde.temps) evt.t = RF.monde.temps.t;
    for (const cle of [type, '*']) {
      const l = abonnes.get(cle); if (!l) continue;
      for (const fn of Array.from(l)) { try { fn(evt); } catch (err) { console.error('[RF] abonné à « ' + type + ' » :', err); } }
    }
    return evt;
  };
  RF.off = function (type, fn) { const l = abonnes.get(type); if (l) l.delete(fn); };
})();
