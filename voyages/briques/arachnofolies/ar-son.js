// Arachnofolies — le son commun (dernier script chargé, après l'interface).
// Un seul contexte Web Audio, créé au premier geste (jamais avant), qui passe par la sortie commune de la brique `son/sortie.js`
// (compresseur, limiteur, plafond doux, réverbération calculée : plein air, studio, sous la mer, cathédrale) :
//   · harpe : HARPE.brancher(ctx, sortie) avant son premier geste ; l'écoute, qui se branche sur ctx.destination, y passe aussi
//     (ctx.destination est redirigé vers la sortie commune : un seul point de passage, un seul bouton de son) ;
//   · une nappe d'ambiance par scène (aube de prairie, brume perlée, lande, fenêtre, grenier, grange, sous-bois, talus, mare vue
//     d'en dessous, nuit tropicale, jardin du songe) qui suit le vent, l'heure (oiseaux le jour, grillons la nuit) et le mode ;
//   · les évènements `arachno:n` des scènes N (proie, chute, course, morsure, ressort, bulle) ;
//   · le pincement d'un fil (MOTEUR.son.pincer) hors de la harpe : une corde douce accordée en ré lydien, ou une cloche de verre au songe.
// Sobre et doux par construction : bruits filtrés très bas, oiseaux à peine perceptibles, rien de strident. Le son n'a pas été écouté :
// il est vérifié par mesure (crête et niveau efficace sur la sortie) et par l'absence d'exception.
// API : SON_AR.etat(), SON_AR.mesurer(ms) → Promise({ eff, crete }) (pour les essais), SON_AR.ambiance(id).
'use strict';
const SON_AR = (() => {
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
const alea = (a, b) => a + Math.random() * (b - a);
const choix = l => l[(Math.random() * l.length) | 0];
const ARI_ = () => { try { return window.ARI_PRET ? ARI : null; } catch (e) { return null; } };
const RE2 = 73.4162, LYDIEN = [0, 2, 4, 6, 7, 9, 11], PENTA = [0, 2, 4, 7, 9]; // ré lydien (comme la harpe), pentatonique du songe

// Profils des scènes : [salle, espace (réverbération, %), recette]. Les clés de la recette : vent [centre Hz, niveau], oiseaux, grillons,
// criquets, bourdon, gouttes, eau, grange, terrier, tropical, songe (niveaux relatifs 0..1).
const PROFILS = {
 epeire:     { salle: 'plein-air', espace: 16, vent: [520, 1], oiseaux: 1, grillons: 1, gouttes: .5 },
 argiope:    { salle: 'plein-air', espace: 12, vent: [680, .9], criquets: .9, bourdon: .7, oiseaux: .35, grillons: 1 },
 zygielle:   { salle: 'studio', espace: 10, vent: [330, .7], oiseaux: .4, bourdon: .5, grillons: 1 },
 uloboride:  { salle: 'studio', espace: 14, vent: [240, .35], grange: .8, bourdon: .8, oiseaux: .2 },
 hyptiote:   { salle: 'plein-air', espace: 20, vent: [980, .8], oiseaux: .6, grillons: .8 },
 linyphie:   { salle: 'plein-air', espace: 16, vent: [420, .8], oiseaux: 1.3, gouttes: 1, grillons: .8 },
 agelene:    { salle: 'plein-air', espace: 12, vent: [560, 1], criquets: .7, bourdon: .6, oiseaux: .5, grillons: .9 },
 theridion:  { salle: 'studio', espace: 12, vent: [260, .3], grange: 1, bourdon: .7, oiseaux: .15 },
 atype:      { salle: 'studio', espace: 8, vent: [380, .35], terrier: 1, oiseaux: .2, grillons: .6 },
 argyronete: { salle: 'sous-la-mer', espace: 30, eau: .32 },
 bolas:      { salle: 'plein-air', espace: 20, vent: [1500, .45], tropical: 1 },
 deinopis:   { salle: 'plein-air', espace: 20, vent: [1500, .45], tropical: 1 },
 songe:      { salle: 'cathedrale', espace: 36, songe: 1 },
};

const S = { ctx: null, maitre: null, sortie: null, amb: null, fx: null, on: false, lit: null, scene: '', brun: null, blanc: null, pret: false, analyseur: null, tick: 0, voixPincer: [], dernierPincer: 0, ventMoteur: 0 };

// ───────── contexte et chaîne ─────────
function creer() {
 if (S.ctx) return true;
 const AC = window.AudioContext || window.webkitAudioContext; if (!AC || typeof SORTIE_AUDIO === 'undefined') return false;
 try { S.ctx = new AC({ latencyHint: 'playback' }); } catch (e) { S.ctx = null; return false; }
 const c = S.ctx, vrai = c.destination;
 S.maitre = c.createGain(); S.maitre.gain.value = 0;
 S.sortie = SORTIE_AUDIO.creer(c, { destination: vrai, reglages: { salle: 'plein-air', espace: 14, compresseur: 30, largeur: 112 } });
 S.maitre.connect(S.sortie.entree);
 S.analyseur = c.createAnalyser(); S.analyseur.fftSize = 2048; S.maitre.connect(S.analyseur);
 // tout ce qui se branche sur ctx.destination (l'écoute) passe par le maître, donc par la sortie commune
 try { Object.defineProperty(c, 'destination', { configurable: true, get: () => S.maitre }); } catch (e) {}
 S.amb = c.createGain(); S.amb.gain.value = 1.7; S.amb.connect(S.maitre);
 S.fx = c.createGain(); S.fx.gain.value = .9; S.fx.connect(S.maitre);
 // bruit brun (6 s, raccordé en boucle) et bruit blanc (3 s)
 const sr = c.sampleRate | 0, n = sr * 6, b = c.createBuffer(1, n, sr), d = b.getChannelData(0); let l = 0;
 for (let i = 0; i < n; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.2; }
 for (let i = 0; i < sr; i++) { const k = i / sr; d[i] = d[i] * k + d[n - sr + i] * (1 - k); }
 S.brun = b;
 const w = c.createBuffer(1, sr * 3, sr), dw = w.getChannelData(0); for (let i = 0; i < dw.length; i++) dw[i] = Math.random() * 2 - 1; S.blanc = w;
 S.busHarpe = c.createGain(); S.busHarpe.gain.value = 1.9; S.busHarpe.connect(S.maitre); // la harpe, jouée seule, est discrète : un peu de gain avant le limiteur commun
 try { if (typeof HARPE !== 'undefined' && HARPE.brancher) HARPE.brancher(c, S.busHarpe); } catch (e) { console.warn('[son] harpe', e); }
 S.pret = true; return true;
}
const maintenant = () => S.ctx.currentTime;
function boucle(buf, vitesse = 1, fin = 0) { const s = S.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = vitesse; if (buf === S.brun) s.loopEnd = 5; s.start(0, fin || Math.random() * 4); return s; }
function filtre(type, f, q = .7) { const x = S.ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }
function gain(v = 0) { const g = S.ctx.createGain(); g.gain.value = v; return g; }
function pano(p) { const x = S.ctx.createStereoPanner ? S.ctx.createStereoPanner() : null; if (x) x.pan.value = cl(p, -1, 1); return x; }
// enchaîne des nœuds (dernier : destination) ; retourne le premier
function chaine(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[0]; }

// Une note : oscillateur, glissando exponentiel, enveloppe attaque-décroissance. Rien ne reste branché après.
function note(dest, t, f0, f1, duree, niv, p = 0, type = 'sine', att = .008) {
 const c = S.ctx, o = c.createOscillator(), g = c.createGain(), pn = pano(p); o.type = type;
 o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree);
 g.gain.setValueAtTime(1e-5, t); g.gain.linearRampToValueAtTime(niv, t + att); g.gain.exponentialRampToValueAtTime(1e-5, t + duree);
 o.connect(g); if (pn) { g.connect(pn); pn.connect(dest); } else g.connect(dest);
 o.start(t); o.stop(t + duree + .05); o.onended = () => { try { o.disconnect(); g.disconnect(); if (pn) pn.disconnect(); } catch (e) {} };
}
// Un souffle bref de bruit filtré (pas, frottement, éclat de bois, ressac minuscule)
function souffle(dest, t, f, q, duree, niv, p = 0, type = 'bandpass') {
 const c = S.ctx, s = c.createBufferSource(), fl = filtre(type, f, q), g = c.createGain(), pn = pano(p);
 s.buffer = S.blanc; g.gain.setValueAtTime(1e-5, t); g.gain.linearRampToValueAtTime(niv, t + Math.min(.01, duree * .3)); g.gain.exponentialRampToValueAtTime(1e-5, t + duree);
 s.connect(fl); fl.connect(g); if (pn) { g.connect(pn); pn.connect(dest); } else g.connect(dest);
 s.start(t, Math.random() * 2); s.stop(t + duree + .03); s.onended = () => { try { s.disconnect(); fl.disconnect(); g.disconnect(); if (pn) pn.disconnect(); } catch (e) {} };
}

// ───────── les voix de la nappe ─────────
// Chaque voix : { regler(etat, dt), arreter() } ; `bus` : gain de la nappe. `etat` : { nuit 0..1, vent 0..1, jour 1-nuit, t, duck }
function voixVent(bus, centre, niveau) {
 const c = S.ctx, src = boucle(S.brun, .93), bp = filtre('bandpass', centre, .6), lp = filtre('lowpass', centre * 2.4, .5), g = gain(0), pn = pano(0);
 src.connect(bp); bp.connect(lp); lp.connect(g); if (pn) { g.connect(pn); pn.connect(bus); } else g.connect(bus);
 // un deuxième souffle plus sourd et plus lent, pour que le vent ne soit jamais un « ssss » uni
 const src2 = boucle(S.brun, .71), bp2 = filtre('bandpass', centre * .5, .5), g2 = gain(0); src2.connect(bp2); bp2.connect(g2); g2.connect(bus);
 let ph = Math.random() * 10;
 return {
  regler(e, dt) {
   ph += dt; const rafale = .5 + .5 * Math.sin(ph * .31) * Math.sin(ph * .113 + 1.7), v = niveau * (.18 + e.vent * 1.2) * (.55 + .7 * rafale) * 1.05;
   const t = maintenant(); g.gain.setTargetAtTime(v * .16 * e.duck, t, .6); g2.gain.setTargetAtTime(v * .2 * e.duck, t, .9);
   bp.frequency.setTargetAtTime(centre * (.8 + .5 * rafale + e.vent * .25), t, .5); if (pn) pn.pan.setTargetAtTime(Math.sin(ph * .07) * .5, t, .8);
  },
  arreter() { try { src.stop(); src2.stop(); } catch (x) {} },
 };
}
function voixOiseaux(bus, niveau) {
 const c = S.ctx; let suiv = maintenant() + alea(1, 4);
 const dest = (() => { const lp = filtre('lowpass', 5200, .5), g = gain(1); lp.connect(g); g.connect(bus); return lp; })();
 const phrases = [
  // fauvette : fouillis rapide de petites notes qui glissent
  (t, p, n) => { const k = 7 + (Math.random() * 6 | 0); let tt = t; for (let i = 0; i < k; i++) { const f = alea(2300, 4100); note(dest, tt, f, f * alea(.8, 1.3), alea(.04, .08), n * alea(.5, 1), p); tt += alea(.065, .11); } },
  // merle : phrase flûtée, lente, plus grave
  (t, p, n) => { const k = 3 + (Math.random() * 3 | 0); let tt = t; for (let i = 0; i < k; i++) { const f = alea(1100, 2100); note(dest, tt, f, f * alea(.7, 1.4), alea(.2, .34), n * alea(.7, 1), p, 'sine', .04); tt += alea(.28, .5); } },
  // mésange : « tsi-tsi-tsi-di »
  (t, p, n) => { let tt = t; for (let i = 0; i < 3; i++) { note(dest, tt, 5600, 6300, .045, n * .5, p); tt += .12; } note(dest, tt, 3300, 2900, .09, n * .6, p); note(dest, tt + .12, 3300, 2800, .09, n * .5, p); },
  // pouillot : deux notes répétées
  (t, p, n) => { let tt = t; const f = alea(3400, 4400); for (let i = 0; i < 6; i++) { note(dest, tt, f, f * .99, .07, n * .55, p); note(dest, tt + .13, f * 1.1, f * 1.1, .07, n * .5, p); tt += .38; } },
 ];
 return {
  regler(e) {
   const t = maintenant(), force = niveau * e.jour * e.jour * e.duck; if (force < .04) { suiv = Math.max(suiv, t + 1); return; }
   while (suiv < t + .6) { if (suiv > t - .3) choix(phrases)(Math.max(suiv, t + .02), alea(-.9, .9), .016 * force); suiv += alea(2.5, 9) / force; }
  },
  arreter() { try { dest.disconnect(); } catch (x) {} },
 };
}
function voixGrillons(bus, niveau) {
 const voix = [[4380, -.55, 0], [4720, .5, .2], [4150, .05, .45]].map(([f, p, d]) => ({ f, p, suiv: maintenant() + d + alea(0, 1) }));
 const dest = (() => { const lp = filtre('lowpass', 6000, .4), g = gain(1); lp.connect(g); g.connect(bus); return lp; })();
 return {
  regler(e) {
   const t = maintenant(), force = niveau * e.nuit * e.duck; if (force < .04) { for (const v of voix) v.suiv = Math.max(v.suiv, t + .5); return; }
   voix.forEach((v, i) => {
    if (i === 2 && e.nuit < .6) return;
    while (v.suiv < t + .7) {
     if (v.suiv > t - .2) { const n = 3 + (i % 2); for (let k = 0; k < n; k++) note(dest, v.suiv + k * .034, v.f, v.f * 1.006, .022, .0075 * force, v.p, 'sine', .004); }
     v.suiv += .55 + Math.random() * .3 + (Math.random() < .08 ? alea(.8, 2.2) : 0);
    }
   });
  },
  arreter() { try { dest.disconnect(); } catch (x) {} },
 };
}
// criquets du jour (argiope en plein été, lande) : un frottement sec et lointain, par à-coups
function voixCriquets(bus, niveau) {
 let suiv = maintenant() + alea(.5, 3);
 return {
  regler(e) {
   const t = maintenant(), force = niveau * e.jour * e.duck; if (force < .04) { suiv = Math.max(suiv, t + 1); return; }
   while (suiv < t + .6) {
    if (suiv > t - .2) { const p = alea(-.8, .8), n = 10 + (Math.random() * 8 | 0); for (let k = 0; k < n; k++) souffle(bus, suiv + k * .05, alea(5600, 7400), 5, .028, .0034 * force, p); }
    suiv += alea(2.4, 6.5) / force;
   }
  },
  arreter() {},
 };
}
// bourdon : une note grave qui passe, de gauche à droite, avec son léger tremblement
function voixBourdon(bus, niveau, grave = 1) {
 let suiv = maintenant() + alea(4, 12);
 return {
  regler(e) {
   const t = maintenant(), force = niveau * e.jour * e.duck; if (force < .05 || t < suiv) return;
   suiv = t + alea(9, 24) / force;
   const c = S.ctx, o = c.createOscillator(), o2 = c.createOscillator(), lp = filtre('lowpass', 700, .6), g = gain(0), pn = pano(-.8), v = alea(1.6, 3.2), f = alea(125, 175) * grave;
   o.type = 'sawtooth'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2.01; const tr = c.createOscillator(), trg = gain(f * .02); tr.frequency.value = 38; tr.connect(trg); trg.connect(o.frequency);
   o.connect(lp); o2.connect(lp); lp.connect(g); if (pn) { g.connect(pn); pn.connect(bus); pn.pan.setValueAtTime(-.85, t); pn.pan.linearRampToValueAtTime(.85, t + v); } else g.connect(bus);
   g.gain.setValueAtTime(1e-5, t); g.gain.linearRampToValueAtTime(.0075 * force, t + v * .45); g.gain.linearRampToValueAtTime(1e-5, t + v);
   [o, o2, tr].forEach(x => { x.start(t); x.stop(t + v + .1); }); o.onended = () => { try { [o, o2, tr, lp, g, trg, pn].forEach(x => x && x.disconnect()); } catch (x) {} };
  },
  arreter() {},
 };
}
// gouttes de rosée qui tombent des herbes : un tout petit tintement
function voixGouttes(bus, niveau) {
 let suiv = maintenant() + alea(1, 4);
 return {
  regler(e) {
   const t = maintenant(), force = niveau * e.jour * (.4 + e.vent * .2) * e.duck; if (force < .03) { suiv = Math.max(suiv, t + 1); return; }
   while (suiv < t + .6) { if (suiv > t - .2) { const f = alea(1500, 2700), p = alea(-.8, .8); note(bus, suiv, f, f * 1.18, .12, .007 * force, p); note(bus, suiv + .006, f * 2.01, f * 2.1, .06, .002 * force, p); } suiv += alea(1.5, 5) / Math.max(.3, force); }
  },
  arreter() {},
 };
}
// grange / grenier : l'air d'un grand volume clos, de rares craquements de bois, une mouche
function voixGrange(bus, niveau) {
 const src = boucle(S.brun, .8), lp = filtre('lowpass', 210, .5), g = gain(0); src.connect(lp); lp.connect(g); g.connect(bus);
 const src2 = boucle(S.brun, 1.1), bp = filtre('bandpass', 1100, .8), g2 = gain(0); src2.connect(bp); bp.connect(g2); g2.connect(bus);
 let suiv = maintenant() + alea(3, 9), ph = Math.random() * 9;
 return {
  regler(e, dt) {
   ph += dt; const t = maintenant(); g.gain.setTargetAtTime(.1 * niveau * e.duck, t, 1); g2.gain.setTargetAtTime((.008 + .02 * e.vent) * niveau * (.6 + .4 * Math.sin(ph * .2)) * e.duck, t, 1.2);
   if (t > suiv && e.duck > .5) { suiv = t + alea(7, 20); const f = alea(70, 120), p = alea(-.6, .6); note(bus, t, f, f * .82, .22, .016 * niveau, p, 'triangle', .02); souffle(bus, t, alea(500, 900), 4, .09, .008 * niveau, p); }
  },
  arreter() { try { src.stop(); src2.stop(); } catch (x) {} },
 };
}
// talus : la terre qui étouffe tout, un souffle très bas, de petits grains qui glissent
function voixTerrier(bus, niveau) {
 const src = boucle(S.brun, .7), lp = filtre('lowpass', 140, .4), g = gain(0); src.connect(lp); lp.connect(g); g.connect(bus);
 let suiv = maintenant() + alea(2, 6);
 return {
  regler(e) { const t = maintenant(); g.gain.setTargetAtTime(.12 * niveau * e.duck, t, 1); if (t > suiv && e.duck > .5) { suiv = t + alea(4, 11); const p = alea(-.7, .7), k = 4 + (Math.random() * 6 | 0); for (let i = 0; i < k; i++) souffle(bus, t + i * alea(.03, .09), alea(2800, 4800), 3, .03, .006 * niveau, p); } },
  arreter() { try { src.stop(); } catch (x) {} },
 };
}
// mare vue d'en dessous : la nappe d'eau de la brique (profondeur faible), des bulles, la surface qui bouge là-haut
function voixEau(bus, niveau) {
 const eau = typeof NAPPE !== 'undefined' ? NAPPE.creer(S.ctx, { destination: bus }) : null; let suiv = maintenant() + alea(1, 3), suivS = maintenant() + alea(6, 12);
 if (eau) eau.regler({ profondeur: .22, poussee: 0, note: 52, niveau: 1.05 * niveau, grave: .55, eau: 1.1 }, 1);
 return {
  regler(e) {
   const t = maintenant(); if (eau) eau.regler({ profondeur: .22 + .05 * Math.sin(t * .05), poussee: 0, note: 52, niveau: 1.05 * niveau * e.duck, grave: .55, eau: 1.1 });
   while (suiv < t + .6) { if (suiv > t - .2) petiteBulle(bus, suiv, alea(.4, 1), alea(-.7, .7)); suiv += alea(2, 7); }
   if (t > suivS) { suivS = t + alea(9, 20); souffle(bus, t, 900, 1.2, .9, .012 * niveau * e.duck, alea(-.4, .4), 'lowpass'); }
  },
  arreter() { try { if (eau) eau.detruire(); } catch (x) {} },
 };
}
function petiteBulle(dest, t, taille = .7, p = 0) { const f = 420 / (.5 + taille); note(dest, t, f, f * 2.4, .07 + .05 * taille, .02 * taille, p, 'sine', .004); note(dest, t + .012, f * 2.9, f * 5.5, .05, .004 * taille, p); }
// nuit tropicale : chœur d'insectes (bruit en bande modulé, très bas), rainettes lointaines, feuillage
function voixTropical(bus, niveau) {
 const c = S.ctx, voix = [[5300, 34, .015], [6600, 47, .009]].map(([f, mod, v]) => {
  const src = boucle(S.blanc, 1), bp = filtre('bandpass', f, 9), g = gain(0), lfo = c.createOscillator(), lg = gain(v * .5), lent = c.createOscillator(), lentg = gain(v * .3);
  lfo.frequency.value = mod; lfo.connect(lg); lg.connect(g.gain); lent.frequency.value = .11 + Math.random() * .08; lent.connect(lentg); lentg.connect(g.gain); g.gain.value = v * .55;
  src.connect(bp); bp.connect(g); g.connect(bus); lfo.start(); lent.start(); return { src, lfo, lent, g, v };
 });
 const src = boucle(S.brun, .85), lp = filtre('lowpass', 240, .4), gb = gain(0); src.connect(lp); lp.connect(gb); gb.connect(bus);
 let suiv = maintenant() + alea(5, 14);
 return {
  regler(e) {
   const t = maintenant(); gb.gain.setTargetAtTime(.07 * niveau * e.duck, t, 1.2); voix.forEach(x => x.g.gain.setTargetAtTime(x.v * .55 * niveau * e.duck, t, 1.4));
   if (t > suiv && e.duck > .5) { suiv = t + alea(8, 22); const p = alea(-.8, .8), f = alea(980, 1250); for (let k = 0; k < 4; k++) note(bus, t + k * .16, f, f * 1.04, .09, .006 * niveau, p, 'sine', .01); }
  },
  arreter() { try { src.stop(); voix.forEach(x => { x.src.stop(); x.lfo.stop(); x.lent.stop(); }); } catch (x) {} },
 };
}
// le jardin du songe : un accord de ré lydien qui respire, des cloches de verre
function voixSonge(bus, niveau) {
 const c = S.ctx, base = [RE2 * 2, RE2 * 3, RE2 * 4.5, RE2 * 5.04], niv = [.03, .022, .014, .01], osc = [];
 const lp = filtre('lowpass', 1500, .4), g = gain(0); lp.connect(g); g.connect(bus);
 base.forEach((f, i) => [-5, 5].forEach(det => { const o = c.createOscillator(), og = gain(niv[i] * .5); o.frequency.value = f; o.detune.value = det; o.connect(og); og.connect(lp); o.start(); osc.push(o); }));
 const lfo = c.createOscillator(), lg = gain(500); lfo.frequency.value = .06; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
 let suiv = maintenant() + alea(1, 3), ph = 0;
 return {
  regler(e, dt) {
   ph += dt; const t = maintenant(); g.gain.setTargetAtTime((.55 + .35 * Math.sin(ph * .13)) * niveau * e.duck, t, 1.5);
   while (suiv < t + .6) { if (suiv > t - .2) cloche(bus, suiv, RE2 * 4 * Math.pow(2, choix(PENTA) / 12) * choix([1, 1, 2]), .02 * niveau * e.duck, alea(-.8, .8)); suiv += alea(2.2, 6); }
  },
  arreter() { try { osc.forEach(o => o.stop()); lfo.stop(); } catch (x) {} },
 };
}
function cloche(dest, t, f, niv, p = 0, long = 3.4) { [[1, 1, long], [2.76, .35, long * .6], [5.4, .12, long * .35]].forEach(([r, a, d]) => note(dest, t, f * r, 0, d, niv * a, p, 'sine', .006)); }

const FABRIQUE = {
 vent: (b, v) => voixVent(b, v[0], v[1]), oiseaux: voixOiseaux, grillons: voixGrillons, criquets: voixCriquets, bourdon: voixBourdon,
 gouttes: voixGouttes, grange: voixGrange, terrier: voixTerrier, eau: voixEau, tropical: voixTropical, songe: voixSonge,
};

// ───────── une scène ─────────
function ambiance(id) {
 if (!S.pret) { S.scene = id; return; }
 if (S.lit && S.lit.id === id) return;
 S.scene = id; const p = PROFILS[id] || PROFILS.epeire, c = S.ctx, t = maintenant();
 const ancien = S.lit;
 if (ancien) { ancien.bus.gain.cancelScheduledValues(t); ancien.bus.gain.setTargetAtTime(0, t, .9); setTimeout(() => { ancien.voix.forEach(v => { try { v.arreter(); } catch (e) {} }); try { ancien.bus.disconnect(); } catch (e) {} }, 4500); }
 const bus = gain(0); bus.connect(S.amb); bus.gain.setTargetAtTime(1, t + .05, 1.4);
 const voix = []; for (const k of Object.keys(FABRIQUE)) if (p[k]) { try { voix.push(FABRIQUE[k](bus, p[k])); } catch (e) { console.warn('[son] voix', k, e); } }
 S.lit = { id, bus, voix };
 try { S.sortie.regler({ salle: p.salle, espace: p.espace }); } catch (e) {}
 if (!S.tick) { S.tick = setInterval(maj, 250); }
}
let tPrec = 0;
function maj() {
 if (!S.pret || !S.lit || !S.on) return;
 const a = ARI_(), r = a ? a.reglages : {}, now = performance.now(), dt = Math.min(.6, (now - (tPrec || now)) / 1000); tPrec = now;
 const mode = a ? a.mode : '';
 const e = { nuit: cl(+r.nuit || 0, 0, 1), vent: cl(Math.max(+r.vent || 0, S.ventMoteur * .6), 0, 1), duck: mode === 'harpe' ? .5 : mode === 'ecouter' ? .4 : 1 };
 e.jour = 1 - e.nuit; e.t = now / 1000;
 for (const v of S.lit.voix) { try { v.regler(e, dt); } catch (x) { console.warn('[son]', x); } }
}

// ───────── évènements des scènes (proie, chute, course, morsure, ressort, bulle) ─────────
function evenement(d) {
 if (!S.pret || !S.on || !d) return; const c = S.ctx, t = maintenant() + .01, p = alea(-.25, .25), dest = S.fx;
 const nuit = (ARI_() ? +ARI_().reglages.nuit || 0 : 0) > .5;
 switch (d.nom) {
  case 'arrivee': { // des ailes minuscules
   const o = c.createOscillator(), g = gain(0), pn = pano(alea(-.7, .7)), lp = filtre('bandpass', 3000, 2), f = d.type === 'criquet' ? 95 : d.type === 'fourmi' ? 0 : 210; if (!f) break;
   o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); lp.connect(g); if (pn) { g.connect(pn); pn.connect(dest); } else g.connect(dest);
   g.gain.setValueAtTime(1e-5, t); g.gain.linearRampToValueAtTime(.004, t + .3); g.gain.exponentialRampToValueAtTime(1e-5, t + 1.1); o.start(t); o.stop(t + 1.2); o.onended = () => { try { [o, lp, g, pn].forEach(x => x && x.disconnect()); } catch (x) {} }; break; }
  case 'chute': note(dest, t, 130, 70, .12, .05, p, 'sine', .004); souffle(dest, t, 1800, 1.5, .05, .012, p); break;
  case 'course': { const n = 9; for (let i = 0; i < n; i++) souffle(dest, t + i * .035 + Math.random() * .01, alea(2600, 3800), 3, .02, .008 * (1 - i / (n * 1.6)), p + i * .02); break; }
  case 'morsure': note(dest, t, 180, 90, .09, .05, p, 'triangle', .003); souffle(dest, t, 3200, 2, .035, .018, p); souffle(dest, t + .05, 1600, 2, .05, .008, p); break;
  case 'ressort': note(dest, t, 340, 190, .28, .035, p, 'triangle', .003); note(dest, t, 690, 380, .2, .012, p); break;
  case 'bulle': petiteBulle(dest, t, 1.1, p); petiteBulle(dest, t + .09, .6, p + .1); break;
  default: souffle(dest, t, 2400, 2, .03, .006, p);
 }
}

// ───────── pincement d'un fil hors de la harpe ─────────
function pincer(len, kind, sectorGain, force, pan) {
 if (!S.pret || !S.on) return; const a = ARI_(); try { if (typeof HARPE !== 'undefined' && HARPE.actif) return; } catch (e) {}
 const c = S.ctx, now = performance.now(); if (now - S.dernierPincer < 70) return; S.dernierPincer = now;
 const kmul = kind === 4 ? 1.38 : kind === 0 ? 1.16 : kind === 1 ? .96 : .74, brut = 27500 / Math.max(14, len || 100) * kmul;
 const s2 = 12 * Math.log2(Math.max(RE2 * .75, brut) / RE2), oct = Math.floor(s2 / 12), rem = ((s2 % 12) + 12) % 12; let best = 0, bd = 99;
 for (const s of LYDIEN) { const d = Math.abs(rem - s); if (d < bd) { bd = d; best = s; } }
 let hz = cl(RE2 * Math.pow(2, oct + best / 12), 130, 1250); while (hz < 220) hz *= 2;
 const v = cl(force == null ? .5 : force, .1, 1), p = cl(pan || 0, -1, 1), t = maintenant() + .005;
 if (S.scene === 'songe') cloche(S.fx, t, hz, .05 * v, p, 2.4);
 else { // corde douce : fondamentale et trois partiels, qui s'éteignent d'autant plus vite qu'ils sont aigus
  [[1, 1, 1.5], [2, .45, .9], [3, .2, .55], [4.02, .08, .3]].forEach(([r, am, d]) => note(S.fx, t, hz * r, 0, d, .05 * v * am, p, 'sine', .003));
  souffle(S.fx, t, hz * 3, 2, .02, .006 * v, p);
 }
}

// ───────── bascule du son ─────────
function activer(on) {
 S.on = !!on;
 if (S.on) {
  if (!creer()) { S.on = false; return; }
  const c = S.ctx; try { if (c.state === 'suspended') c.resume(); } catch (e) {}
  S.maitre.gain.cancelScheduledValues(c.currentTime); S.maitre.gain.setTargetAtTime(.9, c.currentTime, .5);
  const a = ARI_(); ambiance((a && a.scene && a.scene.id) || S.scene || 'epeire'); tPrec = 0;
 } else if (S.ctx) {
  const c = S.ctx; S.maitre.gain.cancelScheduledValues(c.currentTime); S.maitre.gain.setTargetAtTime(0, c.currentTime, .12);
  setTimeout(() => { if (!S.on) try { c.suspend(); } catch (e) {} }, 900);
 }
}
// mesure sur la sortie : niveau efficace et crête sur `ms` (pour les essais)
function mesurer(ms = 3000) {
 return new Promise(res => {
  if (!S.analyseur) return res(null); const a = S.analyseur, buf = new Float32Array(a.fftSize); let eff2 = 0, n = 0, crete = 0; const fin = performance.now() + ms;
  const tour = () => { a.getFloatTimeDomainData(buf); for (const x of buf) { eff2 += x * x; n++; if (Math.abs(x) > crete) crete = Math.abs(x); } if (performance.now() < fin) setTimeout(tour, 40); else res({ eff: Math.sqrt(eff2 / n), crete, dbEff: 20 * Math.log10(Math.sqrt(eff2 / n) + 1e-9), dbCrete: 20 * Math.log10(crete + 1e-9) }); };
  tour();
 });
}

function demarrer() {
 const a = ARI_(); if (!a) { setTimeout(demarrer, 50); return; }
 a.surSon(activer);
 document.addEventListener('arachno:scene', e => { const id = e.detail && e.detail.id; if (id) { S.scene = id; if (S.on && S.pret) ambiance(id); } });
 document.addEventListener('arachno:n', e => { try { evenement(e.detail); } catch (x) { console.warn('[son]', x); } });
 // le son mémorisé de la dernière visite ne démarre qu'au premier geste (le navigateur l'exige)
 // (le contexte est créé dès ce premier geste, même sans son : la harpe et l'écoute doivent le trouver branché sur la sortie commune)
 const geste = () => {
  creer();
  if (a.son && !S.on) activer(true);
  else if (S.ctx && S.on && S.ctx.state === 'suspended') S.ctx.resume();
  else if (S.ctx && !S.on && S.ctx.state === 'running') { try { S.ctx.suspend(); } catch (e) {} }
 };
 addEventListener('pointerdown', geste, { capture: true, passive: true }); addEventListener('keydown', geste, { capture: true, passive: true });
 // scènes d'E : pas d'évènements publiés ; on accompagne les boutons « un moucheron », « un papillon »… (le battement d'ailes de la proie)
 document.addEventListener('click', e => {
  const b = e.target && e.target.closest ? e.target.closest('#ar-tiroir button') : null;
  if (b && S.on && ['hyptiote', 'bolas', 'deinopis'].includes(S.scene) && /moucheron|papillon/i.test(b.textContent)) evenement({ nom: 'arrivee', type: 'papillon' });
 }, true);
 // onglet caché : on suspend le contexte (rien ne sonne dans le vide), on le relance au retour
 document.addEventListener('visibilitychange', () => { if (!S.ctx) return; try { if (document.hidden) S.ctx.suspend(); else if (S.on) S.ctx.resume(); } catch (e) {} });
 // moteur orbiculaire : le pincement d'un fil et le vent
 try { if (typeof MOTEUR !== 'undefined' && MOTEUR.son) { MOTEUR.son.pincer = pincer; MOTEUR.son.ambiance = (dt, vent) => { S.ventMoteur = cl(Math.abs(+vent || 0), 0, 1); }; } } catch (e) {}
 if (a.scene) S.scene = a.scene.id;
}
demarrer();

return { etat: () => ({ on: S.on, pret: S.pret, scene: S.scene, etat: S.ctx && S.ctx.state }), ambiance, mesurer, evenement, pincer, get ctx() { return S.ctx; }, get sortie() { return S.sortie; }, PROFILS };
})();
