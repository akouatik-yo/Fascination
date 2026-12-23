// Arachnofolies — la harpe de rosée (fusion des deux harpes reçues : base « manche 3 », gouttes qui glissent, fusionnent et
// tombent, coupure annulable, mémoire à deux voix en coordonnées de la toile, concert renouvelable de 5 minutes, nocturne des
// constellations de soie ; de l'autre harpe : la taille de goutte au choix, le journal des notes et les outils).
// Lutherie : Karplus-Strong avec passe-tout fractionnaire de Jaffe et Smith (profil de pincement triangulaire d'après
// string-pluck-js, Craig Johnson, MIT) + banc modal inharmonique, résonance sympathique entre rayons voisins, limiteur doux.
// La hauteur vient de la vraie corde : longueur libre (raccourcie par une coupure ou un second doigt), tension, masse des
// gouttes, pied de l'araignée ; elle est accordée en ré lydien (ou laissée libre : « vibratoire »).
// Branchements (CONTRAT du moteur) : MOTEUR.crochets.pincement (le moteur détecte pincer et gratter), .pointeur (outils),
// .apresPas (gouttes), .image (voix, concert), .soie (constellations), .objets / .dessus (gouttes qui tombent, rides).
// Son : un contexte Web Audio propre, créé au premier geste ; l'agent du son peut le remplacer : HARPE.brancher(ctx, sortie).
// API pour l'interface : HARPE.entrer(tiroir, { scene }), HARPE.quitter(), HARPE.actif.
'use strict';

const HARPE = (() => {
const LYDIEN = [0, 2, 4, 6, 7, 9, 11], NOMS = ['ré', 'ré♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'si', 'do', 'do♯'];
const RE2 = 73.4162;
const cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const ARI_ = () => (window.ARI_PRET ? ARI : null);
const toast = (t, ms) => { const a = ARI_(); if (a) a.toast(t, ms); };
const legende = (t, ms) => { const a = ARI_(); if (a) a.legende(t, ms); };
const edgeLen = e => Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y, e.b.z - e.a.z);
const edgePoint = (e, t) => ({ x: mix(e.a.x, e.b.x, t), y: mix(e.a.y, e.b.y, t), z: mix(e.a.z, e.b.z, t) });
const panDe = x => cl((x / Math.max(1, cam.w)) * 2 - 1, -.92, .92);
const rayons = () => (builder.radStrands || []).filter(s => s && s.active !== false && s.edges && s.edges.length);

const H = {
 actif: false, outil: 'jouer', taille: 1, accorde: true, moteur: 'hybride', mixSoie: .84, mixPluie: .7,
 ctx: null, sortie: null, soie: null, pluie: null, voixActives: [], maxVoix: 20, ksPool: [], ksCur: 0, ksDelay: new Float32Array(4096),
 coupures: [], chutes: [], rides: [], journal: [], grillon: 7, branche: false,
 voix: [0, 1].map(id => ({ id, etat: 'vide', dur: 0, t: 0, debut: 0, evs: [], idx: 0 })),
 concert: { on: false, t: 0, cycle: 0, mvt: -1, prochain: 1, avant: null },
 tiroir: null, ui: null, glisse: null,
};

// ───────── Son ─────────
function audio() {
 if (H.soie) { if (H.ctx.state === 'suspended') H.ctx.resume().catch(() => {}); return true; }
 if (!H.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; try { H.ctx = new AC({ latencyHint: 0.06 }); } catch (e) { return false; } }
 const c = H.ctx;
 const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 24;
 const lim = c.createDynamicsCompressor(); lim.threshold.value = -8.5; lim.knee.value = 10; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .12;
 const maitre = c.createGain(); maitre.gain.value = .62; maitre.connect(hp); hp.connect(lim); lim.connect(H.sortie || c.destination);
 // petite réverbération « plein air » (bruit décroissant)
 const rev = c.createConvolver(), n = Math.round(c.sampleRate * 1.6), ir = c.createBuffer(2, n, c.sampleRate);
 for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * .5; }
 rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .32; rev.connect(rg); rg.connect(maitre);
 H.soie = c.createGain(); H.soie.gain.value = H.mixSoie; H.soie.connect(maitre); H.soie.connect(rev);
 H.pluie = c.createGain(); H.pluie.gain.value = H.mixPluie; H.pluie.connect(maitre); H.pluie.connect(rev);
 H.maitre = maitre;
 for (let i = 0; i < 24; i++) H.ksPool.push(c.createBuffer(1, Math.ceil(c.sampleRate * 1.9), c.sampleRate));
 return true;
}
const sonOk = () => { const a = ARI_(); return !!H.soie && (!a || a.son); };
function allouer(t) { while (H.voixActives.length >= H.maxVoix) { const v = H.voixActives.shift(); try { v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(1e-5, t, .008); v.stop(t + .035); } catch (e) {} } }
function noter(hz) { const s = Math.round(12 * Math.log2(hz / RE2)); const nom = NOMS[((s % 12) + 12) % 12]; H.journal.unshift(nom); if (H.journal.length > 10) H.journal.length = 10; majJournal(); }

// La corde réelle : longueur libre, tension, gouttes, pied de l'araignée.
function mesurer(e, hitT = .5, sauf = -1) {
 if (!e || !e.active) return null;
 const tenus = new Set(); for (const [pid, gr] of world.grabs.entries()) if (pid !== sauf && gr.node && gr.node.active !== false) tenus.add(gr.node);
 const st = world.strands.get(e.strandId); let segs = [e], hi0 = 0;
 if (st && st.edges.length > 1) { const i = st.edges.indexOf(e); if (i >= 0) { let lo = i, hi = i; while (lo > 0 && st.edges[lo - 1].active && !tenus.has(st.edges[lo].a)) lo--; while (hi < st.edges.length - 1 && st.edges[hi + 1].active && !tenus.has(st.edges[hi].b)) hi++; segs = st.edges.slice(lo, hi + 1); hi0 = i - lo; } }
 let L = 0, pos = 0, ext = 0, masse = 0, nG = 0, vib = 0, pied = 0, harm = .5;
 segs.forEach((s, i) => { const l = Math.max(1, edgeLen(s)); if (i < hi0) pos += l; else if (i === hi0) pos += l * cl(hitT, 0, 1); L += l; ext += Math.max(.004, (l - s.rest) / Math.max(1, s.rest)) * l; vib += ((s.a.energy || 0) + (s.b.energy || 0)) * .5; if (s.drops) for (const d of s.drops) { masse += d.r * d.r * d.r; nG++; } });
 for (const lg of spider.legs || []) if (!lg.swinging && lg.edge && segs.includes(lg.edge)) { pied++; harm = cl(lg.edgeT, .12, .88); }
 L = Math.max(14, L); const rel = cl(pos / L, .04, .96), pick = cl(Math.min(rel, 1 - rel), .06, .5);
 const ten = cl((ext / L / .062) * (e.sectorGain || 1), .35, 2.4);
 const kMul = e.kind === SILK_SIGIL ? 1.38 : e.kind === SILK_MA ? 1.16 : e.kind === SILK_MI ? .96 : .74;
 const brut = (27500 / L) * Math.sqrt(ten) * kMul, den = Math.sqrt(1 + masse * .018 + pied * .16);
 let hz;
 if (!H.accorde) hz = cl(brut / den, 65, 1560);
 else {
  const s2 = 12 * Math.log2(Math.max(RE2 * .75, brut) / RE2), oct = Math.floor(s2 / 12), rem = ((s2 % 12) + 12) % 12;
  let best = 0, bd = 99; for (const s of LYDIEN) { const d = Math.abs(rem - s); if (d < bd) { bd = d; best = s; } }
  const q = RE2 * Math.pow(2, oct + best / 12);
  if (masse > 4) { const cible = q / den, ls = 12 * Math.log2(Math.max(RE2 * .5, cible) / RE2), lo = Math.floor(ls / 12), lr = ((ls % 12) + 12) % 12; let b2 = 0, d2 = 99; for (const s of LYDIEN) if (Math.abs(lr - s) < d2) { d2 = Math.abs(lr - s); b2 = s; } hz = mix(RE2 * Math.pow(2, lo + b2 / 12), cible, .28); }
  else hz = q * Math.pow(2, -12 * Math.log2(den) * .85 / 12);
  if (vib > .25) hz *= 1 + Math.sin(world.simTime * 31) * cl(vib * .006, 0, .012);
  hz = cl(hz, 65, 1660);
 }
 return { hz, L, pick, masse, nG, pied, harm, vib: cl(vib / segs.length, 0, 1.5), brin: e.strandId, kind: e.kind };
}
// Karplus-Strong + passe-tout fractionnaire (Jaffe et Smith 1983), dans un tampon préalloué.
function remplirKS(buf, hz, pick, amort, eclat, decl, masse, pied) {
 const sr = buf.sampleRate, d = buf.getChannelData(0), n = d.length, act = Math.min(n, Math.ceil(cl(decl * 1.9 + .08, .18, 1.85) * sr));
 const per = cl(sr / hz, 12, H.ksDelay.length - 4), bl = cl(.1 + amort * .68 + cl(masse * .005, 0, .22) + (pied ? .14 : 0), .08, .92), fd = bl * .92;
 let N = Math.max(8, Math.floor(per - fd - .15)); const fr = cl(per - N - fd, .08, 1.08), C = (1 - fr) / (1 + fr), dl = H.ksDelay;
 const pk = Math.max(1, Math.min(N - 1, Math.round(N * pick))); let m = 0;
 for (let i = 0; i < N; i++) { dl[i] = i < pk ? i / pk : (N - i) / (N - pk); m += dl[i]; } m /= N;
 for (let i = 0; i < N; i++) dl[i] = (dl[i] - m) * .82 + (Math.random() * 2 - 1) * eclat * .24;
 const fb = Math.pow(.001, 1 / Math.max(4, hz * decl)), eau = masse > 2.5 ? cl(masse * .0012, 0, .018) : 0;
 let c = 0, plp = 0, yp = 0, vp = 0;
 for (let i = 0; i < act; i++) { const x = dl[c]; d[i] = x; const lp = x * (1 - bl) + plp * bl; plp = lp; const y = lp * fb * (eau ? 1 - eau * (.5 + .5 * Math.sin(i * .009)) : 1); const v = C * y + yp - C * vp; yp = y; vp = v; dl[c] = v > 3.5 ? 3.5 : v < -3.5 ? -3.5 : v; if (++c >= N) c = 0; }
 for (let i = act; i < n; i++) d[i] = 0;
 return act / sr;
}
function jouer(e, hitT = .5, vel = .6, artic = 'pluck', retard = 0, sauf = -1, pan = 0) {
 if (!e || !e.active || !sonOk()) return null;
 const m = mesurer(e, hitT, sauf); if (!m) return null;
 const c = H.ctx, t0 = c.currentTime + Math.max(0, retard), v = cl(vel * (m.vib > .15 ? .86 + .24 * Math.sin(world.simTime * 43 + e.id) : 1), .03, 1);
 const out = c.createGain(); let pn = null;
 if (c.createStereoPanner) { pn = c.createStereoPanner(); pn.pan.value = cl(pan, -.92, .92); out.connect(pn); pn.connect(H.soie); } else out.connect(H.soie);
 const muet = artic === 'mute', pas = artic === 'step', symp = artic === 'sympathy';
 const eau = cl(m.masse * .012, 0, .52);
 const decl = muet ? .16 : pas ? .32 : (m.kind === SILK_FLAG ? .85 : 1.55) * (1 - eau * .42) * (m.pied ? .72 : 1);
 const ecl = cl((muet ? .22 : .88 - m.pick * .75) * (1 - eau * .55), .12, .95), am = cl((muet ? .82 : m.kind === SILK_FLAG ? .46 : .24) + eau * .45, .08, .94);
 let fins = 0; const lib = () => { if (--fins <= 0) { out.disconnect(); if (pn) pn.disconnect(); } };
 if ((H.moteur === 'ks' || H.moteur === 'hybride') && !symp) {
  allouer(t0); fins++;
  const buf = H.ksPool[H.ksCur]; H.ksCur = (H.ksCur + 1) % H.ksPool.length;
  const dur = remplirKS(buf, m.hz, m.pick, am, ecl, decl, m.masse, m.pied);
  const src = c.createBufferSource(); src.buffer = buf; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(cl(900 + ecl * 9500, 500, c.sampleRate * .44), t0);
  const g = c.createGain(), niv = v * (pas ? .16 : muet ? .26 : H.moteur === 'hybride' ? .34 : .42);
  g.gain.setValueAtTime(1e-5, t0); g.gain.linearRampToValueAtTime(Math.max(1e-4, niv), t0 + (pas ? .002 : .004)); g.gain.exponentialRampToValueAtTime(1e-5, t0 + dur);
  src.connect(lp); lp.connect(g); g.connect(out);
  const sl = { brin: m.brin, gain: g, stop: t => { try { src.stop(t); } catch (x) {} } }; H.voixActives.push(sl);
  src.onended = () => { src.disconnect(); lp.disconnect(); g.disconnect(); const i = H.voixActives.indexOf(sl); if (i >= 0) H.voixActives.splice(i, 1); lib(); };
  src.start(t0); src.stop(t0 + dur + .02);
 }
 if (H.moteur === 'modal' || H.moteur === 'hybride' || symp) {
  allouer(t0);
  const d2 = 2.004 - cl(m.masse * .0018, 0, .045) + (m.pied ? .028 * Math.sin(m.harm * Math.PI * 2) : 0), d3 = 3.012 - cl(m.masse * .0026, 0, .075);
  const rs = H.moteur === 'hybride' && !symp ? (m.nG ? [1, d2, 2.98] : [1, d2]) : [1, d2, d3, 4.025];
  const md = cl(decl * (symp ? 1.35 : 1.05), .14, 2.1), mg = c.createGain(), sc = symp ? .055 : H.moteur === 'hybride' ? .085 : .16;
  mg.gain.setValueAtTime(1e-5, t0); mg.gain.linearRampToValueAtTime(Math.max(1e-4, v * sc), t0 + (symp ? .032 : .005)); mg.gain.exponentialRampToValueAtTime(1e-5, t0 + md); mg.connect(out);
  const os = [];
  rs.forEach((r, i) => { const f = m.hz * r; if (f > c.sampleRate * .44) return; const o = c.createOscillator(), og = c.createGain(); o.frequency.setValueAtTime(f * (1 + v * .008), t0); o.frequency.exponentialRampToValueAtTime(f, t0 + .05); og.gain.setValueAtTime(Math.max(.15, Math.abs(Math.sin((i + 1) * Math.PI * m.pick))) / (1 + i * 1.65), t0); og.gain.exponentialRampToValueAtTime(.01, t0 + md / (1 + i * .7)); o.connect(og); og.connect(mg); o.start(t0); o.stop(t0 + md + .03); os.push(o); });
  if (os.length) { fins++; const sl = { brin: m.brin, gain: mg, stop: t => os.forEach(o => { try { o.stop(t); } catch (x) {} }) }; H.voixActives.push(sl); os[0].onended = () => { os.forEach(o => o.disconnect()); mg.disconnect(); const i = H.voixActives.indexOf(sl); if (i >= 0) H.voixActives.splice(i, 1); lib(); }; }
  else { mg.disconnect(); if (!fins) { out.disconnect(); if (pn) pn.disconnect(); } }
 }
 if (artic === 'pluck' && v > .34 && H.moteur !== 'ks' && H.voixActives.length < H.maxVoix - 3) sympathie(e, m.hz, v, retard);
 if (!symp && !pas) noter(m.hz);
 return m;
}
function sympathie(src, hz, vel, retard) {
 let n = 0;
 for (const st of rayons()) {
  if (n >= 2) break; if (st.id === src.strandId) continue;
  const me = st.edges[st.edges.length >> 1]; if (!me || !me.active) continue;
  const m2 = mesurer(me, .5); if (!m2) continue; const r = m2.hz / hz;
  if (![.5, .667, .75, 1, 1.333, 1.5, 2].some(x => Math.abs(r - x) < .065)) continue;
  world.signalTransport.emit(me, .35, vel * .14, [.85, .4, .75], 18);
  jouer(me, .42, vel * .36, 'sympathy', retard + .026 + n * .018, -1, panDe(me.a.sx || 0)); n++;
 }
}
function tinter(e, t, r, genre = 'hit') {
 if (!sonOk()) return;
 const c = H.ctx, now = c.currentTime, p = edgePoint(e, t), sp = worldToScreen(p.x, p.y, p.z), pan = panDe(sp.x);
 if (H.mixPluie > .02 && H.voixActives.length < H.maxVoix) {
  const o = c.createOscillator(), g = c.createGain(), f0 = cl(1950 - r * 210, 620, 1850);
  o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(genre === 'release' ? f0 * 1.32 : f0 * .74, now + .065);
  g.gain.setValueAtTime(1e-5, now); g.gain.linearRampToValueAtTime(cl(.035 + r * .012, .03, .11), now + .003); g.gain.exponentialRampToValueAtTime(1e-5, now + .11);
  o.connect(g); let pn = null; if (c.createStereoPanner) { pn = c.createStereoPanner(); pn.pan.value = pan; g.connect(pn); pn.connect(H.pluie); } else g.connect(H.pluie);
  o.onended = () => { o.disconnect(); g.disconnect(); if (pn) pn.disconnect(); }; o.start(now); o.stop(now + .13);
 }
 if (e.active && H.mixSoie > .02) jouer(e, t, genre === 'release' ? cl(.2 + r * .06, .18, .55) : cl(.24 + r * .09, .22, .76), 'pluck', .004, -1, pan);
}
function grillon(dt) {
 if (AR.doux.nuit < .55 || !sonOk()) return; H.grillon -= dt; if (H.grillon > 0) return; H.grillon = 5 + Math.random() * 9;
 const c = H.ctx, now = c.currentTime;
 for (let k = 0; k < 3; k++) { const o = c.createOscillator(), g = c.createGain(), t = now + k * .085; o.frequency.value = 4300 + Math.random() * 120; g.gain.setValueAtTime(1e-5, t); g.gain.linearRampToValueAtTime(.018, t + .006); g.gain.exponentialRampToValueAtTime(1e-5, t + .05); o.connect(g); g.connect(H.pluie); o.start(t); o.stop(t + .06); o.onended = () => { o.disconnect(); g.disconnect(); }; }
}

// ───────── Gouttes : dépôt, fusion, glissement, chute ─────────
const tailleGoutte = () => [1.45, 2.75, 4.35][H.taille] || 2.75;
function deposer(e, t, r, muet) {
 if (!e || !e.active) return null; if (!e.drops) e.drops = [];
 const d = { t: cl(t, .06, .94), r: cl(r, .9, 5.6), big: r >= 2.5, seed: Math.random() * 100, wobble: .42 };
 e.drops.push(d); fusionner(e, muet);
 if (!muet) { const n = t < .5 ? e.a : e.b; if (n.invMass > 0) world.impulse(n, 0, r * 14, -r * 18); world.signalTransport.emit(e, d.t, cl(.14 + r * .06, .14, .55), [.5, .4, 1.1], 14); tinter(e, d.t, d.r, 'hit'); }
 return d;
}
function fusionner(e, muet) {
 const ds = e.drops; if (!ds || ds.length < 2) return; const L = Math.max(4, edgeLen(e));
 for (let i = 0; i < ds.length; i++) for (let j = i + 1; j < ds.length; j++) {
  const a = ds[i], b = ds[j]; if (Math.abs(a.t - b.t) * L >= (a.r + b.r) * 1.18) continue;
  const va = a.r ** 3, vb = b.r ** 3, vs = va + vb; a.t = (a.t * va + b.t * vb) / vs; a.r = Math.min(6, Math.cbrt(vs)); a.big = a.r >= 2.5; a.wobble = Math.max(a.wobble, b.wobble, .48); ds.splice(j, 1); j--;
  if (!muet) { world.signalTransport.emit(e, a.t, .16, [.55, .45, 1], 12); tinter(e, a.t, a.r * .75, 'hit'); }
 }
}
function lacher(e, d, j) {
 const p = edgePoint(e, d.t); e.drops.splice(j, 1);
 world.impulse(d.t < .5 ? e.a : e.b, 0, -75, 105); world.signalTransport.emit(e, d.t, .32, [.55, .45, 1], 13); tinter(e, d.t, d.r, 'release');
 H.chutes.push({ x: p.x, y: p.y + d.r, z: p.z, vy: 35, r: d.r * .96, dernier: e.id, casse: !!d.heros, age: 0 });
}
function pasGouttes(dt) {
 const E = world.edges; let total = 0; for (const e of E) if (e.active && e.drops) total += e.drops.length;
 const evap = total > 115 ? .055 * dt : 0;
 for (const e of E) {
  if (!e.active || !e.drops || !e.drops.length) continue;
  if (e.drops.length > 4) { e.drops.sort((a, b) => b.r - a.r); const z = e.drops.pop(), l = e.drops[e.drops.length - 1]; l.r = Math.min(5.6, Math.cbrt(l.r ** 3 + z.r ** 3)); }
  if (evap) { for (let j = e.drops.length - 1; j >= 0; j--) { const d = e.drops[j]; if (!d.big && !d.heros) { d.r -= evap; if (d.r < .78) e.drops.splice(j, 1); } } if (!e.drops.length) continue; }
  const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, L = Math.max(4, Math.hypot(dx, dy)), pente = dy / L;
  const secousse = (Math.abs(e.a.vz || 0) + Math.abs(e.b.vz || 0)) * .0025 + (e._waveGlow || 0) * .25;
  for (let j = e.drops.length - 1; j >= 0; j--) {
   const d = e.drops[j], poids = d.r ** 3 * 185;
   if (e.a.invMass > 0) e.a.fy += poids * (1 - d.t); if (e.b.invMass > 0) e.b.fy += poids * d.t;
   const seuil = e.kind === SILK_FLAG ? .52 : .3, elan = Math.abs(pente) * (d.r / 3.1) + secousse * .35;
   if (d.r > 1.8 && elan > seuil) {
    d.t += Math.sign(pente) * ((elan - seuil) * 26 * dt) / L; d.wobble = Math.max(d.wobble, .18);
    if (d.t > .96 || d.t < .04) {
     const st = world.strands.get(e.strandId), i = st ? st.edges.indexOf(e) : -1, ni = d.t > .96 ? i + 1 : i - 1, ne = st && ni >= 0 && ni < st.edges.length ? st.edges[ni] : null;
     if (ne && ne.active) { e.drops.splice(j, 1); if (!ne.drops) ne.drops = []; d.t = d.t > .96 ? .06 : .94; ne.drops.push(d); fusionner(ne, false); continue; }
     d.t = cl(d.t, .05, .95);
    }
   }
   if (d.r > 5.35 || (d.r > 4.65 && secousse > .52)) lacher(e, d, j);
  }
  if (e.drops && e.drops.length > 1) fusionner(e, false);
 }
 // gouttes qui tombent : rattrapées par un fil plus bas, ou elles le traversent
 for (let i = H.chutes.length - 1; i >= 0; i--) {
  const o = H.chutes[i], py = o.y; o.vy += 1550 * dt; o.y += o.vy * dt; o.age += dt;
  if (o.age > 4 || o.y > 2000) { H.chutes.splice(i, 1); continue; }
  for (const e of E) {
   if (!e.active || e.id === o.dernier || e.kind === SILK_DRAG) continue;
   if (o.x < Math.min(e.a.x, e.b.x) - 6 || o.x > Math.max(e.a.x, e.b.x) + 6 || o.y < Math.min(e.a.y, e.b.y) - 6 || py > Math.max(e.a.y, e.b.y) + 6) continue;
   const dx = e.b.x - e.a.x, u = Math.abs(dx) > 2 ? cl((o.x - e.a.x) / dx, .08, .92) : .5, ey = mix(e.a.y, e.b.y, u);
   if (py <= ey + 4 && o.y >= ey - 4) {
    if (o.casse && (e.role === 'radius' || e.kind === SILK_FLAG)) { o.casse = false; o.dernier = e.id; couper(e, true); tinter(e, u, o.r, 'hit'); continue; }
    if (o.vy < 460 && o.r < 4.8) { deposer(e, u, o.r * .94, false); H.chutes.splice(i, 1); }
    else { o.dernier = e.id; o.vy *= .62; world.impulse(u < .5 ? e.a : e.b, 0, o.vy * .14, -o.vy * .22); world.signalTransport.emit(e, u, .36, [.5, .4, 1.15], 14); tinter(e, u, o.r * .8, 'hit'); }
    break;
   }
  }
 }
}

// ───────── Coupure, annulation, réparation ─────────
function couper(e, claquer = true) {
 if (!e || !e.active) return;
 const gardees = e.drops ? e.drops.map(d => ({ ...d })) : null;
 if (e.drops) for (const d of e.drops) { const p = edgePoint(e, d.t); H.chutes.push({ x: p.x, y: p.y, z: p.z, vy: 20, r: d.r, dernier: e.id, age: 0 }); }
 e.drops = null; e.active = false;
 if (e.a.invMass > 0) world.impulse(e.a, (e.a.x - e.b.x) * 2.2, (e.a.y - e.b.y) * 2.2, 75);
 if (e.b.invMass > 0) world.impulse(e.b, (e.b.x - e.a.x) * 2.2, (e.b.y - e.a.y) * 2.2, -75);
 world.signalTransport.emit(e, .05, .42, [.9, .5, .8], 10);
 if (claquer) { const voisin = world.incidentEdges ? world.incidentEdges(e.a).find(x => x.active) : null; jouer(voisin || e, .15, .48, 'mute', 0, -1, panDe(e.a.sx || 0)); }
 H.coupures.push({ e, gouttes: gardees, t: world.simTime }); if (H.coupures.length > 24) H.coupures.shift();
 majUI();
}
function annuler() {
 const r = H.coupures.pop(); if (!r) { toast('Rien à annuler'); return; }
 r.e.active = true; r.e.drops = r.gouttes; world.signalTransport.emit(r.e, .5, .25, [.7, .6, 1], 14);
 const p = edgePoint(r.e, .5), s = worldToScreen(p.x, p.y, p.z); jouer(r.e, .5, .35, 'pluck', 0, -1, panDe(s.x));
 toast('Coupure annulée : le fil retrouve sa place'); majUI();
}
function reparer() { if (world.repairWeb) world.repairWeb(); H.coupures.length = 0; toast('L’épeire a repris les fils coupés'); majUI(); }

// ───────── Mémoire à deux voix (en coordonnées de la toile) ─────────
function basculerVoix(i) {
 audio(); const v = H.voix[i];
 if (v.etat === 'vide') { v.etat = 'rec'; v.evs = []; v.debut = world.simTime; toast('Voix ' + (i + 1) + ' : joue, j’enregistre 8 secondes'); }
 else if (v.etat === 'rec') finirVoix(v);
 else if (v.etat === 'play') { v.etat = 'pause'; }
 else if (v.etat === 'pause') { v.etat = 'play'; }
 majUI();
}
function effacerVoix(i) { const v = H.voix[i]; v.etat = 'vide'; v.evs = []; v.dur = 0; majUI(); }
function finirVoix(v) { v.dur = Math.max(1, world.simTime - v.debut); if (!v.evs.length) { v.etat = 'vide'; toast('Voix vide'); } else { v.etat = 'play'; v.t = 0; v.idx = 0; toast('Voix ' + (v.id + 1) + ' en boucle (' + v.evs.length + ' notes)'); } majUI(); }
function enregistrer(e, t, force) { const p = edgePoint(e, t); for (const v of H.voix) if (v.etat === 'rec') v.evs.push({ t: world.simTime - v.debut, x: p.x, y: p.y, f: force }); }
function filProche(x, y, dmax = 22) {
 let best = null, bd = dmax * dmax, bt = .5;
 for (const e of world.edges) { if (!e.active || e.kind === SILK_DRAG) continue; const r = distToSegSq(x, y, e.a.x, e.a.y, e.b.x, e.b.y); if (r.d2 < bd) { bd = r.d2; best = e; bt = r.t; } }
 return best ? { e: best, t: bt } : null;
}
function rejouer(ev) {
 const h = filProche(ev.x, ev.y);
 H.rides.push({ x: ev.x, y: ev.y, age: 0, touche: !!h });
 if (!h) return;
 world.signalTransport.emit(h.e, h.t, cl(ev.f, .1, .8), null, 15);
 const s = worldToScreen(ev.x, ev.y, 0); jouer(h.e, h.t, cl(ev.f, .15, .9), 'pluck', 0, -1, panDe(s.x));
}
function pasVoix(dt) {
 for (const v of H.voix) {
  if (v.etat === 'rec' && world.simTime - v.debut >= 8.2) finirVoix(v);
  else if (v.etat === 'play' && v.dur > .2 && v.evs.length) {
   const t0 = v.t; v.t += dt;
   while (v.idx < v.evs.length && v.evs[v.idx].t <= v.t) rejouer(v.evs[v.idx++]);
   if (v.t >= v.dur) { v.t -= v.dur; v.idx = 0; void t0; while (v.idx < v.evs.length && v.evs[v.idx].t <= v.t) rejouer(v.evs[v.idx++]); }
  }
 }
 for (let i = H.rides.length - 1; i >= 0; i--) if ((H.rides[i].age += dt) > .75) H.rides.splice(i, 1);
}

// ───────── Concert renouvelable de 5 minutes ─────────
const MOUVEMENTS = [
 { fin: 60, titre: 'I · Aube : les premières perles' }, { fin: 120, titre: 'II · Les gouttes qui glissent' },
 { fin: 180, titre: 'III · La brise sur la harpe' }, { fin: 240, titre: 'IV · L’averse' }, { fin: 300, titre: 'V · Nocturne des constellations de soie' },
];
function basculerConcert() {
 const C = H.concert;
 if (C.on) { finConcert(); return; }
 if (!builder.done) { builder.jumpTo(1); spider.snapToCue(builder.cue); }
 audio(); C.on = true; C.t = 0; C.mvt = -1; C.prochain = 1; C.cycle++; C.avant = { rosee: AR.reglages.rosee, vent: AR.reglages.vent, nuit: AR.reglages.nuit };
 toast('Concert de 5 minutes : laisse-toi porter, tu peux jouer avec'); majUI();
}
function finConcert() { const C = H.concert; if (!C.on) return; C.on = false; if (C.avant) Object.assign(AR.reglages, C.avant); legende(''); majUI(); }
function pincerAuHasard(vel, preferer) {
 const R = rayons(); if (!R.length) return;
 const st = preferer != null ? R[((preferer % R.length) + R.length) % R.length] : R[(Math.random() * R.length) | 0];
 const e = st.edges[(Math.random() * st.edges.length) | 0]; if (!e || !e.active) return;
 const t = .2 + Math.random() * .6; world.signalTransport.emit(e, t, vel * .6, null, 16); const s = worldToScreen(e.a.x, e.a.y, e.a.z); jouer(e, t, vel, 'pluck', 0, -1, panDe(s.x));
}
function pasConcert(dt) {
 const C = H.concert; if (!C.on) return;
 C.t += dt; const i = MOUVEMENTS.findIndex(m => C.t < m.fin);
 if (i < 0) { finConcert(); toast('Fin du concert. Relance-le : il ne sera jamais tout à fait le même.', 4200); return; }
 if (i !== C.mvt) { C.mvt = i; legende(MOUVEMENTS[i].titre, 7000); if (i === 2) AR.reglages.vent = .55; if (i === 3) { AR.reglages.vent = .3; } if (i === 4) { AR.reglages.nuit = 1; AR.reglages.vent = .08; } if (i === 0) { AR.reglages.nuit = 0; AR.reglages.rosee = Math.max(.45, AR.reglages.rosee); } }
 if ((C.prochain -= dt) > 0) return;
 const loc = C.t - (i ? MOUVEMENTS[i - 1].fin : 0), R = rayons();
 if (i === 0) { pincerAuHasard(.32 + loc / 200, Math.floor(loc * 1.7)); C.prochain = 2.2 - loc / 50; }
 else if (i === 1) { const st = R[(Math.random() * R.length) | 0]; if (st) { const e = st.edges[Math.min(st.edges.length - 1, (st.edges.length * .3) | 0)]; deposer(e, .5, 1.6 + Math.random() * 2.2, false); } C.prochain = 1.6 + Math.random() * 1.6; }
 else if (i === 2) { const n = R.length, d = Math.floor(Math.random() * n); for (let k = 0; k < Math.min(9, n); k++) setTimeout(() => H.concert.on && pincerAuHasard(.3 + k * .03, d + k), k * 70); C.prochain = 5 + Math.random() * 3; }
 else if (i === 3) { const p = R.length ? world.sampleStrand(R[(Math.random() * R.length) | 0], .3 + Math.random() * .6) : { x: 0, y: 0, z: 0 }; H.chutes.push({ x: p.x + (Math.random() - .5) * 60, y: p.y - 260, z: 0, vy: 120, r: 1.5 + Math.random() * 2.4, dernier: -1, casse: loc > 30 && loc < 32, age: 0 }); C.prochain = .35 + Math.random() * .7; if (loc > 52 && H.coupures.length) annuler(); }
 else { pincerAuHasard(.2 + Math.random() * .2); C.prochain = 3.2 + Math.random() * 3; }
}

// ───────── Branchements au moteur ─────────
function surPincement(e, t, force) {
 if (!H.actif && !H.concert.on) return;
 audio(); const s = worldToScreen(edgePoint(e, t).x, edgePoint(e, t).y, 0);
 // un second doigt posé sur une corde qui sonne : l'étouffe (ou fait sonner l'harmonique au milieu)
 if (world.grabs.size > 1 && H.ctx) { const now = H.ctx.currentTime; let st = false; for (const v of H.voixActives) if (v.brin === e.strandId) { try { v.gain.gain.setTargetAtTime(1e-5, now, .018); v.stop(now + .07); st = true; } catch (x) {} } if (st) { const harm = Math.abs(t - .5) < .12; jouer(e, harm ? .5 : t, harm ? .28 : .2, 'mute', 0, -1, panDe(s.x)); return; } }
 jouer(e, t, cl(force, .12, 1), 'pluck', 0, -1, panDe(s.x)); enregistrer(e, t, cl(force, .12, 1));
}
function surPointeur(ev, type, pt) {
 if (!H.actif || H.outil === 'jouer') return false;
 if (type === 'down') {
  const hit = world.findNearestEdgeScreen(pt.x, pt.y, ev.pointerType === 'touch' ? 34 : 24);
  if (!hit) { toast(H.outil === 'goutte' ? 'Touche un fil pour y poser une goutte' : 'Touche un fil pour le couper'); return true; }
  audio();
  if (H.outil === 'goutte') { const d = deposer(hit.edge, hit.t, tailleGoutte(), false); H.glisse = { id: ev.pointerId, e: hit.edge, d }; }
  else couper(hit.edge, true);
  return true;
 }
 if (type === 'move' && H.glisse && H.glisse.id === ev.pointerId) { const g = H.glisse; if (g.e.active && g.d) { const r = distToSegSq(pt.x, pt.y, g.e.a.sx, g.e.a.sy, g.e.b.sx, g.e.b.sy); g.d.t = cl(r.t, .06, .94); g.d.r = Math.min(5.55, g.d.r + .032); g.d.big = g.d.r >= 2.5; g.d.wobble = .25; } return true; }
 if (type === 'up' && H.glisse && H.glisse.id === ev.pointerId) { if (H.glisse.e.active) fusionner(H.glisse.e, false); H.glisse = null; return true; }
 return false;
}
function constellations(gl) {
 if (AR.doux.nuit < .45 || (!H.actif && !H.concert.on) || typeof SOIE === 'undefined' || !SOIE.segment) return;
 for (const p of world.signalTransport.packets) {
  if (p.amp < .03) continue; const e = p.edge; if (!e.active) continue;
  const L = Math.max(.5, edgeLen(e)), hw = cl(p.width / L, .02, .5) * .8, A = edgePoint(e, Math.max(0, p.pos - hw)), B = edgePoint(e, Math.min(1, p.pos + hw));
  SOIE.segment(A.x, A.y, A.z + .3, B.x, B.y, B.z + .3, { kind: SILK_SIGIL, rayon: .45, alpha: cl(p.amp * 1.2 * AR.doux.nuit, 0, .9) });
 }
}
function dessinerDessus(ctx) {
 if (!H.chutes.length && !H.rides.length) return;
 ctx.save();
 for (const o of H.chutes) {
  const s = worldToScreen(o.x, o.y, o.z), r = Math.max(1, o.r * cam.zoom * .9), g = ctx.createRadialGradient(s.x - r * .3, s.y - r * .35, r * .1, s.x, s.y, r);
  g.addColorStop(0, 'rgba(255,255,250,.95)'); g.addColorStop(.6, 'rgba(200,225,235,.45)'); g.addColorStop(1, 'rgba(90,120,130,.55)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(s.x, s.y, r * .92, r * 1.12, 0, 0, Math.PI * 2); ctx.fill();
 }
 for (const g of H.rides) {
  const s = worldToScreen(g.x, g.y, 0), u = cl(g.age / .75, 0, 1), a = (1 - u) * (g.touche ? .28 : .48);
  if (g.touche) { ctx.fillStyle = AR.doux.nuit > .5 ? `rgba(180,224,255,${a})` : `rgba(248,226,172,${a})`; ctx.beginPath(); ctx.arc(s.x, s.y, 2.2 + u * 5, 0, Math.PI * 2); ctx.fill(); }
  else { ctx.strokeStyle = `rgba(240,168,112,${a})`; ctx.lineWidth = 1.1; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(s.x, s.y, 4 + u * 10, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
 }
 ctx.restore();
}
function brancher() {
 if (H.branche || typeof MOTEUR === 'undefined' || !MOTEUR.crochets) return; H.branche = true;
 const C = MOTEUR.crochets;
 C.pincement.push(surPincement); C.pointeur.push(surPointeur);
 C.apresPas.push(dt => { if (H.actif || H.concert.on || H.chutes.length) pasGouttes(dt); });
 C.image.push(dt => { if (!H.actif && !H.concert.on) return; pasVoix(dt); pasConcert(dt); grillon(dt); if (H.ui) majProgression(); });
 C.soie.push(gl => constellations(gl)); C.dessus.push(ctx => dessinerDessus(ctx));
 if (world.onClear) { const f = () => { H.coupures.length = 0; H.chutes.length = 0; }; Array.isArray(world.onClear) ? world.onClear.push(f) : null; }
}

// ───────── Tiroir ─────────
function bt(txt, titre, fn, cls) { const b = document.createElement('button'); b.innerHTML = txt; b.title = titre; b.setAttribute('aria-label', titre); b.onclick = fn; if (cls) b.className = cls; return b; }
function rang(...e) { const r = document.createElement('div'); r.className = 'rang'; r.append(...e.filter(Boolean)); return r; }
function construireTiroir(t) {
 t.innerHTML = '';
 const outils = ['jouer', 'goutte', 'couper'].map(o => { const b = bt({ jouer: 'Jouer', goutte: 'Goutte', couper: 'Couper' }[o], { jouer: 'Pincer et gratter les fils', goutte: 'Poser une goutte (garde le doigt pour la faire grossir)', couper: 'Couper un fil' }[o], () => { H.outil = o; majUI(); }); b.dataset.outil = o; return b; });
 const tailles = ['fine', 'ronde', 'lourde'].map((n, i) => { const b = bt(n, 'Goutte ' + n, () => { H.taille = i; majUI(); }, 'petit'); b.dataset.taille = i; return b; });
 const annul = bt('Annuler', 'Annuler la dernière coupure', annuler, 'petit');
 const rep = bt('Réparer', 'L’araignée reprend les fils coupés', reparer, 'petit');
 const voix = H.voix.map((v, i) => { const b = bt('', 'Voix ' + (i + 1), () => basculerVoix(i)); b.oncontextmenu = e => { e.preventDefault(); effacerVoix(i); }; b.dataset.voix = i; return b; });
 const eff = bt('Effacer', 'Effacer les deux voix', () => { effacerVoix(0); effacerVoix(1); }, 'petit');
 const concert = bt('Concert · 5 min', 'Concert autonome de 5 minutes', basculerConcert); concert.dataset.concert = 1;
 const nuit = bt('Constellations', 'La nuit : toute lumière naît des vibrations', () => { AR.reglages.nuit = AR.reglages.nuit > .5 ? 0 : 1; majUI(); }); nuit.dataset.nuit = 1;
 const lut = document.createElement('details'); lut.innerHTML = '<summary><small>Lutherie et journal</small></summary>';
 const moteurs = [['hybride', 'Hybride'], ['ks', 'Corde (Karplus)'], ['modal', 'Modale']].map(([k, n]) => { const b = bt(n, 'Synthèse ' + n, () => { H.moteur = k; majUI(); }, 'petit'); b.dataset.moteur = k; return b; });
 const acc = bt('', 'Accordée en ré lydien, ou libre', () => { H.accorde = !H.accorde; majUI(); }, 'petit'); acc.dataset.accorde = 1;
 const curseur = (nom, cle, bus) => { const l = document.createElement('label'); l.textContent = nom; const i = document.createElement('input'); i.type = 'range'; i.min = 0; i.max = 100; i.value = Math.round(H[cle] * 100); i.oninput = () => { H[cle] = i.value / 100; if (H[bus]) H[bus].gain.setTargetAtTime(H[cle], H.ctx.currentTime, .04); }; l.append(i); return l; };
 const jr = document.createElement('small'); jr.className = 'ar-journal';
 lut.append(rang(...moteurs, acc), rang(curseur('Soie', 'mixSoie', 'soie'), curseur('Gouttes', 'mixPluie', 'pluie')), rang(jr));
 const prog = document.createElement('small'); prog.className = 'ar-concert-prog';
 t.append(rang(...outils, annul), rang(...tailles, rep), rang(...voix, eff), rang(concert, nuit, prog), lut);
 H.ui = { outils, tailles, annul, rep, voix, concert, nuit, moteurs, acc, jr, prog, tailleRang: tailles[0].parentElement };
 majUI(); majJournal();
}
function majUI() {
 const u = H.ui; if (!u) return;
 u.outils.forEach(b => b.classList.toggle('on', b.dataset.outil === H.outil));
 u.tailles.forEach(b => b.classList.toggle('on', +b.dataset.taille === H.taille));
 u.tailleRang.style.display = H.outil === 'goutte' || H.coupures.length ? '' : 'none';
 u.tailles.forEach(b => b.style.display = H.outil === 'goutte' ? '' : 'none');
 u.annul.disabled = !H.coupures.length; u.rep.style.display = H.coupures.length ? '' : 'none';
 u.voix.forEach((b, i) => { const v = H.voix[i]; b.textContent = 'Voix ' + (i + 1) + ' ' + { vide: '●', rec: '■ enreg.', play: '❚❚', pause: '▶' }[v.etat]; b.classList.toggle('on', v.etat === 'rec' || v.etat === 'play'); });
 u.concert.classList.toggle('on', H.concert.on); u.concert.textContent = H.concert.on ? 'Arrêter le concert' : 'Concert · 5 min';
 u.nuit.classList.toggle('on', AR.reglages.nuit > .5);
 u.moteurs.forEach(b => b.classList.toggle('on', b.dataset.moteur === H.moteur));
 u.acc.textContent = H.accorde ? 'Accordée (ré lydien)' : 'Vibratoire (libre)'; u.acc.classList.toggle('on', H.accorde);
}
function majJournal() { if (H.ui) H.ui.jr.textContent = H.journal.length ? 'Dernières notes : ' + H.journal.join(' · ') : 'Pince un rayon : sa note s’écrit ici.'; }
function majProgression() { const C = H.concert; H.ui.prog.textContent = C.on ? MOUVEMENTS[Math.max(0, C.mvt)].titre.split(' · ')[0] + ' · ' + Math.floor((300 - C.t) / 60) + ':' + String(Math.floor((300 - C.t) % 60)).padStart(2, '0') : ''; }

return {
 entrer(tiroir) {
  brancher(); H.actif = true; H.tiroir = tiroir;
  if (!builder.done) { builder.jumpTo(1); spider.snapToCue(builder.cue); }
  const a = ARI_(); if (a && !a.son && a.activerSon) a.activerSon(true);
  if (a && !H.ecouteSon && a.surSon) { H.ecouteSon = true; a.surSon(on => { if (H.maitre) H.maitre.gain.setTargetAtTime(on ? .62 : 0, H.ctx.currentTime, .05); }); }
  audio(); construireTiroir(tiroir);
  legende('Pince un rayon, gratte la spirale, pose une goutte : la toile est une harpe accordée par la rosée.', 7000);
 },
 quitter() { H.actif = false; H.ui = null; H.outil = 'jouer'; for (const v of H.voix) if (v.etat === 'rec') finirVoix(v); },
 brancher(ctx, sortie) { if (H.soie) return false; H.ctx = ctx || null; H.sortie = sortie || null; return true; }, // agent du son : à appeler avant le premier geste
 jouer, deposer, couper, annuler, basculerConcert,
 get actif() { return H.actif; }, get concert() { return H.concert.on; }, etat: H,
};
})();
