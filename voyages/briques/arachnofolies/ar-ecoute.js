// Arachnofolies — écouter la toile (fusion des deux écoutes reçues : « Écouter / Qui a senti le premier ? » et « Les huit oreilles »).
// Frontière stricte : la décision de l'araignée (ESPRIT.decider) ne reçoit QUE les huit lectures de pattes que le moteur échantillonne
// (world.ears : contact, position du tarse, mouvements longitudinal, latéral et transversal, énergie, arrivée, spectre par bandes de
// Goertzel) et sa propre mémoire : aucune coordonnée d'impact, aucun type d'évènement. Le contact local (bouche, tarses) ne prend le
// relais qu'au voisinage immédiat. Ce modèle de décision est inventé (documenté comme tel dans « À propos »).
// Gardé de la première écoute : évènements (goutte, insecte qui se débat, brise, akène qui casse un rayon, doigt), comportement
// (s'agripper, s'immobiliser, se tourner, partir sur un rayon, chercher au toucher, emmailloter, revenir), écoute au moyeu
// synthétisée depuis les pattes (stéréo ou mono), lésions (détendre, couper un rayon), jeu « Qui a senti le premier ? ».
// Gardé des « Huit oreilles » : le ruban des huit traces, les bandes par patte, le tiroir sensoriel (jauges), les terrains
// (Aube classique, Couloir étroit, Fourche asymétrique), le ralenti et la lecture instrumentée.
// API pour l'interface : ECOUTE.entrer(tiroir, { scene }), ECOUTE.quitter(), ECOUTE.actif.
'use strict';

const ECOUTE = (() => {
const cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, TOUR = Math.PI * 2;
const ARI_ = () => (window.ARI_PRET ? ARI : null);
const toast = (t, ms) => { const a = ARI_(); if (a) a.toast(t, ms); };
const legende = (t, ms = 0) => { const a = ARI_(); if (a) a.legende(t, ms); };
const PATTES = ['L1', 'R1', 'L2', 'R2', 'L3', 'R3', 'L4', 'R4'];
const SECTEURS = ['ouest', 'nord-ouest', 'nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest'];
const secteurDe = a => ((Math.round((a + Math.PI) / (Math.PI / 4)) % 8) + 8) % 8;
const centreSecteur = i => -Math.PI + i * Math.PI / 4;
const ecartAngle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const edgeLen = e => Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y, e.b.z - e.a.z);
const edgePoint = (e, t) => ({ x: mix(e.a.x, e.b.x, t), y: mix(e.a.y, e.b.y, t), z: mix(e.a.z, e.b.z, t) });
const moyeu = () => { const h = world.hubNode; return h && h.active !== false ? h : (world.plan ? world.plan.hub : { x: 0, y: 0, z: 0 }); };
function rayons() { const o = []; if (!builder.plan || !builder.plan.radii) return o; builder.plan.radii.forEach((r, i) => { const st = builder.radStrands[i]; if (st && st.active !== false && st.edges.length) o.push({ i, ang: r.ang, st }); }); return o; }
function accessible(st) { let d = 0; for (const e of st.edges) { if (!e.active) break; d += edgeLen(e); } return d; }
function surBrin(st, dist) { let d = 0, der = null; for (const e of st.edges) { if (!e.active) break; const L = edgeLen(e); if (d + L >= dist) { const t = cl((dist - d) / (L || 1), 0, 1), p = edgePoint(e, t); p.edge = e; p.t = t; return p; } d += L; der = e; } if (der) { const p = edgePoint(der, 1); p.edge = der; p.t = 1; return p; } return null; }
function pointDeToile(sect, pref = 'tout', uFix = null) {
 const R = rayons(); if (!R.length) return null;
 const c = sect == null ? Math.random() * TOUR - Math.PI : centreSecteur(sect) + (uFix == null ? (Math.random() - .5) * .5 : 0);
 let best = null, bd = 9; for (const r of R) { const L = accessible(r.st); if (L < 30) continue; const d = Math.abs(ecartAngle(r.ang, c)); if (d < bd) { bd = d; best = { r, L }; } }
 if (!best) return null;
 const p = surBrin(best.r.st, best.L * (uFix != null ? uFix : .38 + Math.random() * .45)); if (!p) return null;
 if (pref !== 'capture') return { edge: p.edge, t: cl(p.t, .05, .95), ri: best.r.i };
 let be = null, bt = .5, b2 = 26 * 26; for (const e of world.edges) { if (!e.active || e.kind !== SILK_FLAG) continue; const q = distToSegSq(p.x, p.y, e.a.x, e.a.y, e.b.x, e.b.y); if (q.d2 < b2) { b2 = q.d2; be = e; bt = q.t; } }
 return be ? { edge: be, t: cl(bt, .15, .85), ri: best.r.i } : { edge: p.edge, t: p.t, ri: best.r.i };
}

// ═════════ L'esprit isolé : huit lectures et sa mémoire, rien d'autre ═════════
class Esprit {
 constructor() { this.reset(); }
 reset() { this.base = new Array(8).fill(.01); this.salves = []; this.maxPrec = 0; this.derniere = -9; }
 decider(r, now) {
  let cx = 0, cy = 0, n = 0; for (let i = 0; i < 8; i++) if (r[i].contact) { cx += r[i].x; cy += r[i].y; n++; }
  if (n < 3) return { cap: null, conf: 0, type: 'peu d’appuis', max: 0, commun: 0, pattes: n, salves: this.salves.length };
  cx /= n; cy /= n; const x = new Array(8).fill(0); let max = 0;
  for (let i = 0; i < 8; i++) { if (!r[i].contact) continue; const e = r[i].energy, b = this.base[i]; this.base[i] = e < b ? mix(b, e, .08) : mix(b, e, .003); x[i] = Math.max(0, e - this.base[i] * 1.25); if (x[i] > max) max = x[i]; }
  const tri = x.filter((_, i) => r[i].contact).sort((a, b) => a - b), med = tri[Math.floor(tri.length / 2)], commun = max > 1e-4 ? med / max : 0;
  let tot = -1, et = 1e9; for (let i = 0; i < 8; i++) if (r[i].contact && r[i].arrival != null && now - r[i].arrival < .3 && r[i].arrival < et) { et = r[i].arrival; tot = i; }
  let vx = 0, vy = 0, ws = 0;
  for (let i = 0; i < 8; i++) { if (!r[i].contact) continue; const w = Math.max(0, x[i] - med * .8) + (i === tot ? max * .35 : 0), a = Math.atan2(r[i].y - cy, r[i].x - cx); vx += Math.cos(a) * w; vy += Math.sin(a) * w; ws += w; }
  const cap = ws > 1e-5 ? Math.atan2(vy, vx) : null, contraste = ws > 1e-5 ? Math.hypot(vx, vy) / ws : 0, sig = cl((max - .02) / .16, 0, 1);
  let conf = cap == null ? 0 : cl(sig * contraste * (1 - commun * .7), 0, .95);
  if (max > Math.max(.035, this.maxPrec * 1.6) && now - this.derniere > .09) { this.derniere = now; this.salves.push(now); }
  this.salves = this.salves.filter(t => now - t < 2.4); this.maxPrec = mix(this.maxPrec, max, .15);
  let type = 'calme'; if (max > .03) type = commun > .55 && n >= 5 ? 'ensemble' : this.salves.length >= 3 ? 'salves' : 'local';
  if (type === 'ensemble') conf *= .25;
  return { cap, conf, type, max, commun, pattes: n, salves: this.salves.length, premiere: tot };
 }
}

// ═════════ État ═════════
const E = {
 actif: false, vue: 'naturel', esprit: new Esprit(), d: null, derPas: -9, lesion: null, degats: [], stereo: true, loupe: false,
 objets: [], rafale: null, auto: true, prochainAuto: 14, tiroir: null, ui: null, branche: false,
 trace: { N: 150, i: 0, e: Array.from({ length: 8 }, () => new Float32Array(150)), c: Array.from({ length: 8 }, () => new Uint8Array(150)) },
};
const tracer = r => { const T = E.trace; for (let k = 0; k < 8; k++) { T.e[k][T.i] = r[k].energy; T.c[k][T.i] = r[k].contact ? 1 : 0; } T.i = (T.i + 1) % T.N; };

// ═════════ Évènements : goutte, insecte, brise, akène, doigt ═════════
const EV = {
 vider() { E.objets.length = 0; E.rafale = null; },
 occupe() { return !!E.rafale || E.objets.some(o => !o.parti && (o.genre === 'proie' ? !o.emmaillotee : o.phase !== 'posee')); },
 // sens du contact local : seulement ce qui est à portée des pièces buccales et des tarses
 toucher(x, y, r) { let best = null, bd = r * r; for (const o of E.objets) { if (o.parti || !o.colle) continue; const p = o.pos(); const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = o; } } return best; },
 objet(genre, pt) { const o = { genre, edge: pt.edge, t: pt.t, age: 0, colle: true, parti: false, pos() { return this.edge && this.edge.active ? edgePoint(this.edge, this.t) : { x: this.x, y: this.y, z: 0 }; } }; E.objets.push(o); return o; },
 goutte(sect) {
  const pt = pointDeToile(sect, 'capture'); if (!pt) return false; const p = edgePoint(pt.edge, pt.t);
  const o = this.objet('goutte', pt); Object.assign(o, { phase: 'chute', x: p.x + (Math.random() - .5) * 8, y: p.y - 220, vy: 60, colle: false, r: 2 + Math.random() * 1.4, cible: p }); return true;
 },
 proie(sect) { const pt = pointDeToile(sect, 'capture'); if (!pt) return false; const o = this.objet('proie', pt); Object.assign(o, { phase: 'arrivee', vigueur: .8 + Math.random() * .4, prochain: .05, emmaillotee: false, ang: Math.random() * TOUR }); world.signalTransport.emit(pt.edge, pt.t, .85, [.6, .5, 1.2], 16); return true; },
 brise() { E.rafale = { t: 0, dur: 3.5, avant: AR.reglages.vent }; AR.reglages.vent = Math.max(.75, AR.reglages.vent); return true; },
 akene() {
  const R = rayons(); if (!R.length) return false; const r = R[(Math.random() * R.length) | 0], L = accessible(r.st), p = surBrin(r.st, L * .86); if (!p) return false;
  const o = this.objet('akene', { edge: p.edge, t: p.t }); Object.assign(o, { phase: 'choc', colle: false, x: p.x, y: p.y, vx: 20, vy: -60 });
  world.cutEdge(p.edge, true); world.signalTransport.emit(p.edge, p.t, .7, [.9, .6, .8], 12); return true;
 },
 pas(dt) {
  if (E.rafale) { const g = E.rafale; g.t += dt; if (g.t > g.dur) { AR.reglages.vent = g.avant; E.rafale = null; } else if (Math.random() < dt * 8) { const e = world.edges[(Math.random() * world.edges.length) | 0]; if (e && e.active) world.signalTransport.emit(e, Math.random(), .18, [.4, .5, .9], 22); } }
  for (const o of E.objets) {
   o.age += dt;
   if (o.genre === 'goutte' && o.phase === 'chute') { const py = o.y; o.vy += 1550 * dt; o.y += o.vy * dt; if (py <= o.cible.y && o.y >= o.cible.y) { o.phase = 'posee'; o.colle = false; o.parti = true; if (o.edge.active) { if (typeof ROSEE !== 'undefined' && ROSEE.goutte) ROSEE.goutte(o.edge, o.t, o.r); else { (o.edge.drops || (o.edge.drops = [])).push({ t: o.t, r: o.r, big: true, seed: Math.random() * 99, wobble: .5 }); } const n = o.t < .5 ? o.edge.a : o.edge.b; if (n.invMass > 0) world.impulse(n, 0, 60, -40); world.signalTransport.emit(o.edge, o.t, .75, [.5, .4, 1.1], 14); } } }
   if (o.genre === 'proie' && !o.emmaillotee && o.edge && o.edge.active) { o.prochain -= dt; if (o.prochain <= 0) { o.prochain = .12 + Math.random() * .45 / o.vigueur; const f = cl(.25 + Math.random() * .4 * o.vigueur, .1, .8); world.signalTransport.emit(o.edge, o.t, f, [.7, .5, 1.3], 15); o.vigueur *= .985; } }
   if (o.genre === 'akene') { o.vy += 400 * dt; o.x += o.vx * dt; o.y += o.vy * dt; if (o.age > 3) o.parti = true; }
  }
  for (let i = E.objets.length - 1; i >= 0; i--) if (E.objets[i].parti && E.objets[i].genre !== 'proie') E.objets.splice(i, 1);
  if (E.auto && E.actif && QUIZ.phase === null && builder.done && !this.occupe()) { E.prochainAuto -= dt; if (E.prochainAuto <= 0) { E.prochainAuto = 16 + Math.random() * 14; [() => this.proie(), () => this.goutte(), () => this.brise()][(Math.random() * 3) | 0](); } }
 },
 dessiner(ctx, temps) {
  for (const o of E.objets) {
   if (o.parti && !(o.genre === 'proie' && o.portee)) continue;
   if (QUIZ.aveugle() && o.genre === 'proie') continue;
   const p = o.portee ? { x: spider.x, y: spider.y, z: 0 } : o.genre === 'goutte' || o.genre === 'akene' ? { x: o.x, y: o.y, z: 0 } : o.pos(), s = worldToScreen(p.x, p.y, p.z), k = Math.max(.5, cam.zoom);
   ctx.save(); ctx.translate(s.x, s.y);
   if (o.genre === 'goutte') { const r = o.r * k; const g = ctx.createRadialGradient(-r * .3, -r * .3, r * .1, 0, 0, r); g.addColorStop(0, 'rgba(255,255,250,.95)'); g.addColorStop(1, 'rgba(110,150,160,.55)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r * .9, r * 1.15, 0, 0, TOUR); ctx.fill(); }
   else if (o.genre === 'proie') { const sz = 3.2 * k; ctx.rotate(o.ang + (o.emmaillotee ? 0 : Math.sin(temps * 40) * .25)); if (o.emmaillotee) { ctx.fillStyle = 'rgba(245,240,226,.92)'; ctx.beginPath(); ctx.ellipse(0, 0, sz * .7, sz * 1.1, 0, 0, TOUR); ctx.fill(); } else { ctx.fillStyle = 'rgba(40,32,24,.95)'; ctx.beginPath(); ctx.ellipse(0, 0, sz * .55, sz * 1.1, 0, 0, TOUR); ctx.fill(); ctx.fillStyle = 'rgba(220,230,240,.55)'; const b = Math.sin(temps * 90) * .5; for (const sg of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sg * sz * .9, -sz * .2, sz * .9, sz * .38, sg * (.5 + b), 0, TOUR); ctx.fill(); } } }
   else if (o.genre === 'akene') { ctx.strokeStyle = 'rgba(250,245,230,.8)'; ctx.lineWidth = 1; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI - Math.PI; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 7 * k, Math.sin(a) * 7 * k); ctx.stroke(); } ctx.fillStyle = 'rgba(90,70,40,.9)'; ctx.beginPath(); ctx.ellipse(0, 2 * k, 1 * k, 2 * k, 0, 0, TOUR); ctx.fill(); }
   ctx.restore();
  }
  if (CORPS.etat === 'emmaillote' && CORPS.proie) { const a = worldToScreen(spider.x, spider.y, 0), b = worldToScreen(CORPS.proie.pos().x, CORPS.proie.pos().y, 0); ctx.save(); ctx.strokeStyle = 'rgba(255,250,236,.55)'; ctx.lineWidth = Math.max(.6, cam.zoom * .7); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2 + Math.sin(temps * 9) * 6, (a.y + b.y) / 2, b.x, b.y); ctx.stroke(); ctx.restore(); }
 },
};

// ═════════ Le corps : s'agripper, s'immobiliser, se tourner, partir, chercher, emmailloter, revenir ═════════
const CORPS = {
 etat: 'repos', t: 0, H: Math.PI / 2, ev: null, route: null, dist: 0, cible: 0, proie: null, attente: .3, gele: Math.PI / 2, limite: false, force: false, texte: 'Au moyeu, tête en bas',
 reset() { Object.assign(this, { etat: 'repos', t: 0, route: null, dist: 0, proie: null, ev: null, limite: false, force: false }); spider.override = null; },
 aller(s, txt) { this.etat = s; this.t = 0; if (txt) this.texte = txt; },
 a(x, y, z, ang) { spider.override = { x, y, z: z || 0, angle: ang }; },
 auMoyeu(ang, pench = 0) { const h = moyeu(); this.a(h.x + Math.cos(this.H) * pench, h.y + Math.sin(this.H) * pench, h.z || 0, ang); },
 surRoute(ang) { const p = this.route ? surBrin(this.route.st, this.dist) : null; if (p) this.a(p.x, p.y, p.z, ang); else this.auMoyeu(ang); return p; },
 cumuler(d) { if (!this.ev) this.ev = { vx: 0, vy: 0, pic: 0, n: 0 }; if (d.cap != null && d.conf > .08 && d.type !== 'ensemble') { this.ev.vx += Math.cos(d.cap) * d.conf; this.ev.vy += Math.sin(d.cap) * d.conf; this.ev.pic = Math.max(this.ev.pic, d.conf); this.ev.n++; } },
 capEv() { return this.ev && this.ev.n ? Math.atan2(this.ev.vy, this.ev.vx) : null; },
 partir() {
  let best = null, bd = 9; for (const r of rayons()) { const L = accessible(r.st); if (L < 35) continue; const d = Math.abs(ecartAngle(r.ang, this.H)); if (d < bd) { bd = d; best = { st: r.st, ang: r.ang, L }; } }
  if (!best) { this.aller('pose', 'Aucun chemin praticable'); return; }
  this.route = best; this.dist = 0; this.cible = this.limite ? best.L * .34 : best.L * .93; this.aller('depart', 'Elle part sur le rayon le plus proche');
 },
 forcer(cap, conf) { this.reset(); this.force = true; this.limite = true; if (cap == null) { this.H = spider.angle || 0; this.aller('pose', 'Elle ne tranche pas'); } else { this.H = cap; this.ev = { vx: Math.cos(cap) * conf, vy: Math.sin(cap) * conf, pic: conf, n: 1 }; this.aller('oriente', 'Elle se tourne vers son choix'); } },
 maj(dt, d, now) {
  if (!builder.done) { spider.override = null; return; }
  this.t += dt;
  if (QUIZ.aveugle()) { if (this.etat !== 'aveugle') { this.reset(); this.etat = 'aveugle'; this.gele = spider.angle || Math.PI / 2; } this.auMoyeu(this.gele); return; }
  if (this.etat === 'aveugle') this.etat = 'repos';
  const calme = now - E.derPas > .3;
  switch (this.etat) {
   case 'repos': this.auMoyeu(Math.PI / 2); this.texte = 'Au moyeu, tête en bas'; if (!calme) break;
    if (d.type === 'ensemble' && d.max > .05) { this.gele = spider.angle || 0; this.aller('agrippe', 'Toute la toile bouge : elle s’agrippe'); }
    else if (d.conf > .17) { this.ev = null; this.cumuler(d); this.gele = spider.angle || 0; this.attente = .22 + Math.random() * .35; this.aller('fige', 'Immobile, elle écoute'); }
    break;
   case 'agrippe': this.auMoyeu(this.gele); if (d.type !== 'ensemble' && d.conf > .33) { this.ev = null; this.cumuler(d); this.attente = .3; this.aller('fige', 'Un signal perce sous le vent'); } else if (d.max < .04 && this.t > 1) this.aller('repos'); break;
   case 'fige': this.auMoyeu(this.gele); this.cumuler(d); if (this.t > this.attente) { const H = this.capEv(); if (H == null || this.ev.pic < .2) this.aller('repos', 'Rien qui vaille'); else { this.H = H; this.aller('oriente', 'Elle se tourne, transfère ses appuis'); } } break;
   case 'oriente': { this.cumuler(d); const H2 = this.capEv(); if (H2 != null && !this.force) this.H = H2; this.auMoyeu(this.H, 2.4);
    if (this.t > .75) { if (this.force) { this.ev && this.ev.pic > .3 ? this.partir() : this.aller('pose', 'Elle reste prudente'); break; } (d.salves >= 2 || (d.max > .05 && d.conf > .22 && d.type !== 'ensemble')) ? this.partir() : this.t > 2.2 && this.aller('repos', 'Le signal s’est tu'); }
    break; }
   case 'depart': case 'marche': {
    this.etat = 'marche'; const v = 62; this.dist = Math.min(this.cible, this.dist + v * dt); const p = this.surRoute(this.route.ang);
    if (p) { const o = EV.toucher(p.x, p.y, 22); if (o && o.genre === 'proie' && !o.emmaillotee) { this.proie = o; this.aller('emmaillote', 'Au contact : elle emmaillote sa proie'); break; } }
    if (this.dist >= this.cible - .5) this.aller('cherche', this.limite ? 'Elle s’arrête pour réévaluer' : 'Au bout du rayon, elle tâte autour');
    break; }
   case 'cherche': { const p = this.surRoute(this.route.ang + Math.sin(this.t * 6) * .3); if (p) { const o = EV.toucher(p.x, p.y, 34); if (o && o.genre === 'proie' && !o.emmaillotee) { this.proie = o; this.aller('emmaillote', 'Trouvée au toucher : elle l’emmaillote'); break; } } if (this.t > 1.6) this.aller('retour', 'Rien au bout des pattes : elle revient'); break; }
   case 'emmaillote': { const p = this.proie.pos(); this.a(p.x, p.y, p.z, Math.atan2(p.y - moyeu().y, p.x - moyeu().x) + Math.PI); if (this.t > 2.6) { this.proie.emmaillotee = true; this.proie.portee = true; this.proie.parti = true; this.aller('retour', 'Elle rapporte la proie au moyeu'); } break; }
   case 'retour': { this.dist = Math.max(0, this.dist - 70 * dt); const p = this.surRoute((this.route ? this.route.ang : 0) + Math.PI); if (!p || this.dist <= 0) { if (this.proie) { this.proie.portee = false; const i = E.objets.indexOf(this.proie); if (i >= 0) E.objets.splice(i, 1); this.proie = null; } this.reset(); this.texte = 'De retour au moyeu'; } break; }
   case 'pose': this.auMoyeu(this.H); if (this.t > 1.5) this.reset(); break;
  }
 },
};

// ═════════ Écoute au moyeu : synthétisée seulement depuis ce que reçoivent les pattes ═════════
const OREILLE = {
 on: false, pret: false, ctx: null, voix: [], out: null, bruit: null, clics: 0, BASE: [587.3, 523.3, 493.9, 440, 392, 349.2, 293.7, 261.6],
 assurer() {
  if (this.pret) return true; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  try { this.ctx = (typeof HARPE !== 'undefined' && HARPE.etat && HARPE.etat.ctx) || new AC({ latencyHint: 0.06 }); } catch (e) { return false; }
  const c = this.ctx, comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 6; comp.ratio.value = 10; comp.attack.value = .003; comp.release.value = .12;
  this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(comp); comp.connect(c.destination);
  const nb = c.createBuffer(1, Math.floor(c.sampleRate * .2), c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.bruit = nb;
  for (let i = 0; i < 8; i++) { const oa = c.createOscillator(), ob = c.createOscillator(); ob.type = 'triangle'; oa.frequency.value = this.BASE[i]; ob.frequency.value = this.BASE[i] / 2; const ga = c.createGain(), gb = c.createGain(); ga.gain.value = gb.gain.value = 0; const pan = c.createStereoPanner ? c.createStereoPanner() : null; oa.connect(ga); ob.connect(gb); if (pan) { ga.connect(pan); gb.connect(pan); pan.connect(this.out); } else { ga.connect(this.out); gb.connect(this.out); } oa.start(); ob.start(); this.voix.push({ oa, ob, ga, gb, pan, der: 0 }); }
  this.pret = true; return true;
 },
 activer(v) { if (!this.assurer()) return false; if (this.ctx.state === 'suspended') this.ctx.resume(); const a = ARI_(); if (v && a && !a.son && a.activerSon) a.activerSon(true); this.on = !!v; this.out.gain.setTargetAtTime(this.on ? .85 : 0, this.ctx.currentTime, .05); return this.on; },
 image(r) {
  if (!this.pret || !this.on) return; const now = this.ctx.currentTime, hx = spider.x;
  for (let i = 0; i < 8; i++) { const v = this.voix[i], L = r[i], a = L.contact ? cl(Math.abs(L.long) * 2.6, 0, .26) : 0, b = L.contact ? cl(Math.abs(L.transverse) * 2.6, 0, .26) : 0;
   v.ga.gain.setTargetAtTime(a, now, .015); v.gb.gain.setTargetAtTime(b, now, .03); v.oa.frequency.setTargetAtTime(this.BASE[i] * (1 + cl(L.spectrum ? L.spectrum[2] : 0, 0, 1) * .5), now, .05);
   if (v.pan) v.pan.pan.setTargetAtTime(E.stereo ? cl((L.x - hx) / 26, -1, 1) : 0, now, .03);
   if (L.contact && L.energy - v.der > .04) this.clic(i, cl((L.energy - v.der) * 2.5, .02, .5), L.x - hx); v.der = L.contact ? L.energy : 0; }
 },
 clic(i, amp, x) { if (this.clics > 6) return; const c = this.ctx, now = c.currentTime, s = c.createBufferSource(); s.buffer = this.bruit; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = this.BASE[i] * 2.4; bp.Q.value = 5; const g = c.createGain(); g.gain.setValueAtTime(1e-4, now); g.gain.linearRampToValueAtTime(amp, now + .004); g.gain.exponentialRampToValueAtTime(1e-4, now + .11); s.connect(bp); bp.connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = E.stereo ? cl(x / 26, -1, 1) : 0; g.connect(p); p.connect(this.out); } else g.connect(this.out); this.clics++; s.onended = () => { this.clics = Math.max(0, this.clics - 1); }; s.start(now); s.stop(now + .13); },
 taire() { if (!this.pret) return; const now = this.ctx.currentTime; for (const v of this.voix) { v.ga.gain.setTargetAtTime(0, now, .05); v.gb.gain.setTargetAtTime(0, now, .05); } },
};

// ═════════ « Qui a senti le premier ? » : impulsion cachée, vote à l'aveugle, relevé indépendant ═════════
const QUIZ = {
 phase: null, t: 0, secteur: -1, vote: -1, choixElle: null, confElle: 0, scores: { toi: 0, elle: 0, n: 0 },
 aveugle() { return this.phase === 'attente' || this.phase === 'ecoute'; },
 lancer() { if (!builder.done) { builder.jumpTo(1); spider.snapToCue(builder.cue); } EV.vider(); CORPS.reset(); E.esprit.reset(); this.phase = 'attente'; this.t = 0; this.vote = -1; this.choixElle = null; this.confElle = 0; legende('Silence… une vibration va partir d’un secteur caché. Écoute, puis touche le secteur d’où elle vient.', 0); majUI(); },
 quitter() { this.phase = null; legende(''); majUI(); },
 maj(dt, d) {
  if (!this.phase) return; this.t += dt;
  if (this.phase === 'attente' && this.t > 2.2) { this.secteur = (Math.random() * 8) | 0; const pt = pointDeToile(this.secteur, 'capture', .62); if (pt) world.signalTransport.emit(pt.edge, pt.t, .7, [.7, .5, 1.2], 15); this.phase = 'ecoute'; this.t = 0; if (!OREILLE.on) OREILLE.activer(true); }
  else if (this.phase === 'ecoute') { if (d && d.cap != null && d.conf > this.confElle && this.t < 1.2) { this.confElle = d.conf; this.choixElle = d.cap; } if (this.t > 12) this.voter(-1); }
  else if (this.phase === 'revele' && this.t > 7) { this.phase = 'bilan'; majUI(); }
 },
 voter(sx, sy) {
  if (this.phase !== 'ecoute') return; let v = -1;
  if (sx != null && sx >= 0) { const h = moyeu(), hs = worldToScreen(h.x, h.y, 0); v = secteurDe(Math.atan2(sy - hs.y, sx - hs.x)); }
  this.vote = v; this.phase = 'revele'; this.t = 0; const S = this.scores; S.n++;
  const elle = this.choixElle == null ? -1 : secteurDe(this.choixElle); if (v === this.secteur) S.toi++; if (elle === this.secteur) S.elle++;
  CORPS.forcer(this.choixElle, this.confElle || .3);
  legende('Le signal venait du ' + SECTEURS[this.secteur] + '. Toi : ' + (v < 0 ? 'pas de vote' : SECTEURS[v]) + '. Elle : ' + (elle < 0 ? 'indécise' : SECTEURS[elle]) + '. Score : toi ' + S.toi + ', elle ' + S.elle + ' sur ' + S.n + ' (hasard : 1 sur 8).', 9000);
  majUI();
 },
 dessiner(ctx) {
  if (!this.phase) return; const h = moyeu(), hs = worldToScreen(h.x, h.y, 0), R = Math.min(cam.w, cam.h) * .38;
  ctx.save(); ctx.translate(hs.x, hs.y);
  for (let i = 0; i < 8; i++) { const a0 = centreSecteur(i) - Math.PI / 8, a1 = a0 + Math.PI / 4; ctx.beginPath(); ctx.arc(0, 0, R, a0 + .02, a1 - .02); ctx.lineWidth = 7; ctx.strokeStyle = this.phase !== 'ecoute' && this.phase !== 'attente' && i === this.secteur ? 'rgba(255,214,120,.85)' : i === this.vote ? 'rgba(160,220,255,.8)' : 'rgba(255,244,220,.18)'; ctx.stroke(); }
  if (this.phase === 'revele' || this.phase === 'bilan') { if (this.choixElle != null) { ctx.strokeStyle = 'rgba(255,150,110,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(this.choixElle) * R * .9, Math.sin(this.choixElle) * R * .9); ctx.stroke(); } }
  ctx.restore();
 },
};

// ═════════ Dessins : ruban des huit traces, loupe, lueurs des ondes ═════════
function dessinerRuban(ctx) {
 const T = E.trace, w = Math.min(cam.w - 24, 360), x0 = (cam.w - w) / 2, y0 = Math.max(70, cam.h * .1), hL = 11;
 ctx.save(); ctx.fillStyle = 'rgba(6,19,17,.62)'; ctx.fillRect(x0 - 6, y0 - 6, w + 12, hL * 8 + 12);
 ctx.font = '12px "Voyages Sans", system-ui'; ctx.textBaseline = 'middle';
 for (let k = 0; k < 8; k++) {
  const y = y0 + k * hL + hL / 2; ctx.fillStyle = 'rgba(255,244,220,.6)'; ctx.fillText(PATTES[k], x0, y);
  ctx.beginPath(); for (let j = 0; j < T.N; j++) { const idx = (T.i + j) % T.N, v = T.c[k][idx] ? cl(T.e[k][idx] * 28, 0, 1) : 0, x = x0 + 18 + j / T.N * (w - 18); j ? ctx.lineTo(x, y + hL * .45 - v * hL * .9) : ctx.moveTo(x, y + hL * .45 - v * hL * .9); }
  ctx.strokeStyle = k < 2 ? 'rgba(255,200,120,.9)' : k < 4 ? 'rgba(240,230,160,.85)' : k < 6 ? 'rgba(170,220,200,.85)' : 'rgba(150,190,255,.85)'; ctx.lineWidth = 1; ctx.stroke();
 }
 ctx.restore();
}
function dessinerLoupe(ctx, r) {
 let k = -1, m = 0; for (let i = 0; i < 8; i++) if (r[i].contact && r[i].energy > m) { m = r[i].energy; k = i; }
 if (k < 0) return; const s = worldToScreen(r[k].x, r[k].y, r[k].z || 0), R = 14 + cl(m * 120, 0, 18);
 ctx.save(); ctx.strokeStyle = 'rgba(255,220,150,.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, TOUR); ctx.stroke();
 ctx.fillStyle = 'rgba(255,244,220,.92)'; ctx.font = '12px "Voyages Sans", system-ui'; ctx.fillText('patte ' + PATTES[k], s.x + R + 4, s.y - 4); ctx.restore();
}
function lueurs() {
 if (QUIZ.aveugle() || typeof SOIE === 'undefined' || !SOIE.segment) return;
 const fort = E.vue === 'instrumente' || QUIZ.phase === 'revele', k = fort ? .85 : .3;
 for (const p of world.signalTransport.packets) {
  if (p.amp < .03 || (!fort && p.mode !== 2)) continue; const e = p.edge; if (!e.active) continue;
  const L = Math.max(.5, edgeLen(e)), hw = cl(p.width / L, .02, .5) * .8, A = edgePoint(e, Math.max(0, p.pos - hw)), B = edgePoint(e, Math.min(1, p.pos + hw));
  SOIE.segment(A.x, A.y, A.z + .3, B.x, B.y, B.z + .3, { kind: fort ? (p.mode === 0 ? SILK_MA : p.mode === 1 ? SILK_MI : SILK_DRAG) : SILK_DRAG, rayon: e.radius * (fort ? 1.3 : .95), alpha: cl(p.amp * k, 0, .85) });
 }
}

// ═════════ Branchements au moteur ═════════
let cap = 0;
function apresPas(dt) {
 if (!E.actif) return;
 try {
  const r = world.ears.read(); if (spider.legs && spider.legs.some(l => l.swinging)) E.derPas = world.simTime;
  const d = E.esprit.decider(r, world.simTime); E.d = d; tracer(r);
  // les perles frémissent l'une après l'autre au passage de l'onde
  for (const p of world.signalTransport.packets) { const e = p.edge; if (!e.active || !e.drops) continue; const L = edgeLen(e); for (const dr of e.drops) { const q = (dr.t - p.pos) * L / p.width; if (q * q < 4) dr.wobble = Math.max(dr.wobble || 0, cl(p.amp * 1.4 * Math.exp(-q * q), 0, .6)); } }
  EV.pas(dt); CORPS.maj(dt, d, world.simTime); QUIZ.maj(dt, d);
  if (OREILLE.on) OREILLE.image(r);
  if ((cap++ % 6) === 0) majJauges(r, d);
 } catch (err) { console.error('[écoute]', err); E.actif = false; spider.override = null; toast('L’écoute s’est suspendue ; la toile reste jouable.'); }
}
function avantPas() {
 if (!E.actif) return;
 for (const gr of world.grabs.values()) { // un doigt qui bouge est aussi une source : de petites saccades imitent un insecte
  const lx = gr._lx != null ? gr._lx : gr.wx, ly = gr._ly != null ? gr._ly : gr.wy, mv = Math.hypot(gr.wx - lx, gr.wy - ly); gr._lx = gr.wx; gr._ly = gr.wy;
  if (mv > .6 && gr.edge && gr.edge.active) world.signalTransport.emit(gr.edge, cl(gr.t, 0, 1), cl(mv * .035, .03, .45), [.95, .9, .55], 10);
 }
}
function pointeur(ev, type, pt) {
 if (!E.actif || type !== 'down') return false;
 if (QUIZ.phase === 'ecoute') { QUIZ.voter(pt.x, pt.y); return true; }
 if (QUIZ.aveugle()) return true;
 if (E.lesion) {
  let best = null, bd = 34 * 34; for (const ed of world.edges) { if (!ed.active || ed.role !== 'radius') continue; const q = distToSegSq(pt.x, pt.y, ed.a.sx, ed.a.sy, ed.b.sx, ed.b.sy); if (q.d2 < bd) { bd = q.d2; best = ed; } }
  if (best) { const st = world.strands.get(best.strandId); if (E.lesion === 'detendre' && st) { if (world.slackenStrand) world.slackenStrand(st, 1.09); else for (const e of st.edges) { e.rest *= 1.09; e.baseRest *= 1.09; } E.degats.push('détendu'); toast('Rayon détendu : son signal arrive plus lent et plus faible'); } else { world.cutEdge(best, true); E.degats.push('coupé'); toast('Rayon coupé : le signal doit contourner par le cadre'); } }
  else toast('Touche un rayon (un fil droit qui part du moyeu)');
  E.lesion = null; majUI(); return true;
 }
 return false;
}
function brancher() {
 if (E.branche || typeof MOTEUR === 'undefined' || !MOTEUR.crochets) return; E.branche = true;
 const C = MOTEUR.crochets; C.avantPas.push(avantPas); C.apresPas.push(apresPas); C.pointeur.push(pointeur);
 C.soie.push(() => { if (E.actif) lueurs(); });
 C.objets.push((ctx, t) => { if (E.actif) EV.dessiner(ctx, t); });
 C.dessus.push(ctx => { if (!E.actif) return; const instr = (E.vue === 'instrumente' || QUIZ.phase === 'revele') && !QUIZ.aveugle(); if (instr && builder.done) dessinerRuban(ctx); QUIZ.dessiner(ctx); if (E.loupe && !QUIZ.aveugle()) dessinerLoupe(ctx, world.ears.read()); });
 C.image.push(() => { if (E.actif && E.vue !== 'ralenti' && !QUIZ.phase) legende(CORPS.texte + (E.d && E.d.max > .03 ? ' · ' + E.d.type : ''), 0); });
}

// ═════════ Tiroir : sources, vues, écoute, jeu, lésions, terrains, jauges ═════════
function bt(txt, titre, fn, cls) { const b = document.createElement('button'); b.textContent = txt; b.title = titre; b.setAttribute('aria-label', titre); b.onclick = fn; if (cls) b.className = cls; return b; }
function rang(...e) { const r = document.createElement('div'); r.className = 'rang'; r.append(...e.filter(Boolean)); return r; }
function vue(v) { E.vue = v; world.inspectTension = v === 'instrumente'; MOTEUR.echelleTemps = v === 'ralenti' ? .3 : 1; toast({ naturel: 'Observation naturelle : aucun indicateur', ralenti: 'Ralenti : toute la simulation à 0,3×', instrumente: 'Lecture instrumentée : ruban des huit pattes, tensions, ondes' }[v]); majUI(); }
function construireTiroir(t) {
 t.innerHTML = '';
 const src = [['Insecte', () => EV.proie()], ['Goutte', () => EV.goutte()], ['Brise', () => EV.brise()], ['Akène', () => EV.akene()]].map(([n, f]) => bt(n, n, () => { if (QUIZ.phase) QUIZ.quitter(); if (!builder.done) { builder.jumpTo(1); spider.snapToCue(builder.cue); } f() || toast('Pas de place sur la toile pour cela'); }));
 const vues = [['naturel', 'Naturel'], ['ralenti', 'Ralenti'], ['instrumente', 'Instrumenté']].map(([k, n]) => { const b = bt(n, 'Vue ' + n, () => vue(k), 'petit'); b.dataset.vue = k; return b; });
 const ecoute = bt('Écouter au moyeu', 'Entendre ce que reçoivent les huit pattes', () => { OREILLE.activer(!OREILLE.on); majUI(); });
 const stereo = bt('Stéréo', 'Stéréo ou mono', () => { E.stereo = !E.stereo; majUI(); }, 'petit');
 const loupe = bt('Loupe', 'Montrer la patte la plus sollicitée', () => { E.loupe = !E.loupe; majUI(); }, 'petit');
 const quiz = bt('Qui a senti le premier ?', 'Le jeu : devine d’où vient la vibration, comme elle', () => QUIZ.phase ? QUIZ.quitter() : QUIZ.lancer());
 const det = document.createElement('details'); det.innerHTML = '<summary><small>Pattes, lésions et terrains</small></summary>';
 const jauges = document.createElement('div'); jauges.className = 'ar-jauges'; jauges.style.cssText = 'display:grid;grid-template-columns:repeat(8,1fr);gap:3px;align-items:end;height:46px;margin:6px 0';
 const barres = PATTES.map(n => { const c = document.createElement('div'); c.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:12px;color:#c9d6cc'; const b = document.createElement('i'); b.style.cssText = 'display:block;width:70%;height:2px;background:#ffc575;border-radius:2px;transition:height .1s'; c.append(b, document.createTextNode(n)); jauges.append(c); return b; });
 const dec = document.createElement('small'); dec.textContent = 'Décision : —';
 const les = [['detendre', 'Détendre un rayon'], ['couper', 'Couper un rayon']].map(([k, n]) => { const b = bt(n, n, () => { E.lesion = E.lesion === k ? null : k; majUI(); if (E.lesion) toast('Touche un rayon'); }, 'petit'); b.dataset.lesion = k; return b; });
 const rep = bt('Réparer', 'Toile neuve', () => { QUIZ.quitter(); EV.vider(); CORPS.reset(); E.esprit.reset(); E.degats.length = 0; builder.rebuild(1); builder.playing = false; spider.snapToCue(builder.cue); toast('Toile réparée'); }, 'petit');
 const ter = [['classic', 'Aube classique'], ['narrow', 'Couloir étroit'], ['asym', 'Fourche asymétrique']].map(([k, n]) => bt(n, 'Terrain : ' + n, () => { QUIZ.quitter(); EV.vider(); CORPS.reset(); MOTEUR.terrain(k, 1); toast('Terrain : ' + n); }, 'petit'));
 det.append(jauges, rang(dec), rang(...les, rep), rang(...ter));
 t.append(rang(...src), rang(...vues, loupe), rang(ecoute, stereo, quiz), det);
 E.ui = { vues, ecoute, stereo, loupe, quiz, les, barres, dec };
 majUI();
}
function majUI() {
 const u = E.ui; if (!u) return;
 u.vues.forEach(b => b.classList.toggle('on', b.dataset.vue === E.vue));
 u.ecoute.classList.toggle('on', OREILLE.on); u.stereo.textContent = E.stereo ? 'Stéréo' : 'Mono'; u.loupe.classList.toggle('on', E.loupe);
 u.quiz.classList.toggle('on', !!QUIZ.phase); u.quiz.textContent = QUIZ.phase ? (QUIZ.phase === 'bilan' ? 'Rejouer' : 'Quitter le jeu') : 'Qui a senti le premier ?';
 if (QUIZ.phase === 'bilan') u.quiz.onclick = () => QUIZ.lancer(); else u.quiz.onclick = () => QUIZ.phase ? QUIZ.quitter() : QUIZ.lancer();
 u.les.forEach(b => b.classList.toggle('on', b.dataset.lesion === E.lesion));
}
function majJauges(r, d) {
 const u = E.ui; if (!u) return;
 for (let i = 0; i < 8; i++) u.barres[i].style.height = (r[i].contact ? 2 + cl(r[i].energy * 900, 0, 38) : 0) + 'px';
 if (!QUIZ.aveugle()) u.dec.textContent = 'Décision : ' + (d.cap == null ? '—' : SECTEURS[secteurDe(d.cap)]) + ' · confiance ' + Math.round(d.conf * 100) + ' % · ' + d.type + ' · ' + d.pattes + ' appuis';
 else u.dec.textContent = 'Décision : cachée pendant le jeu';
}

return {
 entrer(tiroir) {
  brancher(); E.actif = true; E.tiroir = tiroir; E.esprit.reset();
  if (!builder.done) { builder.jumpTo(1); spider.snapToCue(builder.cue); }
  construireTiroir(tiroir); E.prochainAuto = 10;
  legende('Elle ne voit presque rien : elle écoute la toile avec ses huit pattes. Lance un insecte, une goutte, ou tire un fil.', 7000);
 },
 quitter() { E.actif = false; E.ui = null; QUIZ.phase = null; EV.vider(); CORPS.reset(); if (OREILLE.on) OREILLE.activer(false); MOTEUR.echelleTemps = 1; world.inspectTension = false; E.vue = 'naturel'; E.lesion = null; legende(''); },
 get actif() { return E.actif; }, etat: E, Esprit, quiz: QUIZ, evenements: EV,
};
})();
