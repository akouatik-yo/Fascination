/* Paillasse & Compagnie · pc-base.js : la globale PC, le bus, les objets posés, les stations, les commandes d'appareil, l'état commun. Sans three ni DOM : marche dans Node.
 *
 *  PC.bus.ecouter(nom, fn) → arreter() · PC.bus.dire(nom, d)            (« * » écoute tout : fn(nom, d)) ; une oreille qui échoue n'arrête pas les autres
 *  PC.objets.poser(o) → o · .oter(id) · .trouver(id) · .deplacer(id, {…}) · .proches(id, rayon) · .liste(lieu?) · .surPose(fn), .surOte(fn), .surDeplace(fn)
 *  PC.station(id, def) → def · PC.stations · PC.aller(id, …) · PC.lieu
 *  PC.commande(c) → c inscrite dans PC.appareils[c.app][c.id] ; PC.trouverCommande(app, id)
 *  PC.pas.ajouter(fn(dt), ordre) → arreter() · PC.pas.faire(dt)         ce qui avance à chaque image, dans l'ordre (10 par défaut)
 *  PC.prepare(scene, fait, total) · PC.prepare(null)                    annonce VOYAGES_PREPARE
 *  PC.tranches(liste de fonctions, ms) → Promise                        exécute par tranches de `ms` (12) en rendant la main
 *  PC.borne, PC.doux, PC.mel, PC.hasard(graine) · PC.vu(id) · PC.temps (secondes, avancé par PC.pas)
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {};
PC.borne = (x, a, b) => (x < a ? a : x > b ? b : x);
PC.doux = (t) => { t = PC.borne(t, 0, 1); return t * t * (3 - 2 * t); };
PC.mel = (a, b, t) => a + (b - a) * t;
PC.hasard = (g) => () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sur = (fn, a, b) => { try { return fn(a, b); } catch (e) { console.error(e); return undefined; } };

/* ── le bus ── */
const oreilles = new Map();
PC.bus = {
  ecouter(nom, fn) { let L = oreilles.get(nom); if (!L) oreilles.set(nom, L = new Set()); L.add(fn); return () => L.delete(fn); },
  dire(nom, d) { const L = oreilles.get(nom); if (L) for (const fn of [...L]) sur(fn, d, nom); const E = oreilles.get('*'); if (E) for (const fn of [...E]) sur(fn, nom, d); },
};

/* ── ce qui avance à chaque image ── */
const faire = [];
PC.temps = 0;
PC.pas = {
  ajouter(fn, ordre) { const e = { fn, o: ordre == null ? 10 : ordre }; faire.push(e); faire.sort((a, b) => a.o - b.o); return () => { const i = faire.indexOf(e); if (i >= 0) faire.splice(i, 1); }; },
  faire(dt) { PC.temps += dt; for (const e of faire.slice()) sur(e.fn, dt); },
};

/* ── les objets posés (format : contrat § 4.2) ── */
const objets = new Map(), suiveurs = { pose: [], ote: [], deplace: [] };
let numero = 0;
PC.objets = {
  poser(o) { if (!o.id) o.id = 'o' + (++numero); const p = objets.get(o.id); if (p && p !== o) PC.objets.oter(o.id);
    for (const [k, v] of [['x', 0], ['y', 0], ['z', 0], ['ry', 0], ['incline', 0], ['tenu', false], ['poids', 1], ['genre', 'decor'], ['lieu', 'ilot'], ['contenu', null], ['sujet', null]]) if (o[k] == null) o[k] = v; if (!o.etat) o.etat = {};
    objets.set(o.id, o); for (const fn of suiveurs.pose) sur(fn, o); return o; },
  oter(id) { const o = objets.get(id); if (!o) return null; objets.delete(id); for (const fn of suiveurs.ote) sur(fn, o); return o; },
  trouver: (id) => objets.get(id) || null,
  deplacer(id, d) { const o = objets.get(id); if (!o) return null; for (const k of ['x', 'y', 'z', 'ry', 'incline', 'tenu', 'lieu']) if (d[k] != null) o[k] = d[k]; for (const fn of suiveurs.deplace) sur(fn, o, d); return o; },
  proches(id, rayon) { const a = typeof id === 'string' ? objets.get(id) : id, L = []; if (!a) return L; for (const o of objets.values()) if (o !== a) { const d = Math.hypot(o.x - a.x, o.y - a.y, o.z - a.z); if (d <= rayon) L.push([d, o]); } return L.sort((p, q) => p[0] - q[0]).map((p) => p[1]); },
  liste: (lieu) => { const L = [...objets.values()]; return lieu ? L.filter((o) => o.lieu === lieu) : L; },
  surPose: (fn) => { suiveurs.pose.push(fn); }, surOte: (fn) => { suiveurs.ote.push(fn); }, surDeplace: (fn) => { suiveurs.deplace.push(fn); },
};

/* ── prendre ou regarder ? ──
 * Un doigt qui part d'un objet peut vouloir le prendre, ou tourner la vue. I = PC.intention(x, y, boite) au toucher ; boite = [x0, y0, x1, y1], l'objet lui-même à l'écran, ou null.
 *   I.lire(x, y) à chaque mouvement → null (on ne sait pas encore) | 'prendre' | 'regard' ; une fois dit, ne change plus. I.tenir() quand l'appui dure → vrai si l'on prend.
 *   Parti d'à côté : regard. Parti de l'objet : on le prend, sauf d'un geste franchement horizontal ET rapide, sans temps d'arrêt. Tenir : on prend, même un peu à côté, si le doigt n'a pas bougé. */
const INT = PC.intention = (x, y, B) => { const s = INT.souris, dans = (m, l) => { if (!B) return false; const cx = (B[0] + B[2]) / 2, cy = (B[1] + B[3]) / 2; return Math.abs(x - cx) <= Math.max((B[2] - B[0]) / 2 + m, l) && Math.abs(y - cy) <= Math.max((B[3] - B[1]) / 2 + m, l); }, sur = dans(s ? 3 : 7, s ? 12 : 20), pres = dans(s ? 8 : 16, s ? 18 : 28), t0 = INT.heure(); let depart = t0, dit = null, loin = 0, lent = false;
  return { sur, pres, get dit() { return dit; }, lire(px, py) { if (dit) return dit; const L = INT.trace && INT.trace.length ? INT.trace : [[px, py, INT.heure()]]; for (const [a, b, t] of L) { const dx = a - x, dy = b - y, d = Math.hypot(dx, dy); if (d < 4 && !loin) { depart = t; continue; } loin = Math.max(loin, d);
      if (!sur) { if (d > 10) return dit = 'regard'; continue; } if (depart - t0 > 150) lent = true; if (d < 36) { /* vers le haut ou le bas, pas de doute */ if (d > 14 && (lent || Math.abs(dy) > Math.abs(dx))) return dit = 'prendre'; continue; }
      return dit = !lent && Math.abs(dx) > 2.2 * Math.abs(dy) && d - 4 > .40 * Math.max(8, t - depart) ? 'regard' : 'prendre'; } return null; },
    tenir() { if (dit) return dit === 'prendre'; if (sur ? loin < 24 : pres && loin < 5) { dit = 'prendre'; return true; } return false; } }; };
INT.heure = () => (INT.quand == null ? (typeof performance !== 'undefined' ? performance.now() : Date.now()) : INT.quand); INT.quand = null; INT.trace = null; INT.souris = false;
/* un corps de révolution (pied x, y, z ; hauteur et rayon en cm) vu par ecran(x, y, z) → [px, py] ou { x, y } */
INT.corps = (ecran, x, y, z, h, r) => { const p = (q) => q && (q.x == null ? q : [q.x, q.y]), a = p(ecran(x, y, z)), b = p(ecran(x, y + h, z)); if (!a || !b || a[0] < -9e4) return null; const w = Math.hypot(a[0] - b[0], a[1] - b[1]) / h * r, c = (a[0] + b[0]) / 2; return [c - w, Math.min(a[1], b[1]), c + w, Math.max(a[1], b[1])]; };

/* ── les stations (contrat § 4.6) ── */
PC.stations = {}; PC.lieu = null;
PC.station = (id, def) => { def.id = id; PC.stations[id] = def; return def; };
PC.aller = async (id, depuis) => { const de = PC.lieu, S = PC.stations[id]; if (!S || de === id) return false; if (de && PC.stations[de].quitter) sur(PC.stations[de].quitter); if (S.charger && !S.charge) { S.charge = true; await S.charger(); } PC.lieu = id; if (S.entrer) sur(S.entrer, depuis || de); PC.bus.dire('lieu', { de, vers: id }); return true; };

/* ── les commandes d'appareil (contrat § 4.4) ── */
PC.appareils = {};
PC.commande = (c) => { (PC.appareils[c.app] = PC.appareils[c.app] || {})[c.id] = c; return c; };
PC.trouverCommande = (app, id) => (PC.appareils[app] || {})[id] || null;

/* ── première rencontre ── */
const vus = new Set();
PC.vu = (id) => { if (vus.has(id)) return false; vus.add(id); PC.bus.dire('vu', { id }); return true; };

/* ── préparation annoncée, travail par tranches ── */
PC.prepare = (scene, fait, total) => { R.VOYAGES_PREPARE = scene == null ? null : { scene, fait, total }; };
const souffle = () => new Promise((ok) => (typeof MessageChannel !== 'undefined' ? (() => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); })() : setTimeout(ok, 0)));
PC.souffle = souffle;
PC.tranches = async (L, ms) => { const h = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()); let t = h(); const S = []; for (const fn of L) { S.push(await fn()); if (h() - t > (ms || 12)) { await souffle(); t = h(); } } return S; };
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);
