/* Le phare — tenir la barre (PH.barre) et le retour à l'abri à la lumière (PH.guide).
   PH.barre = { x, z, cap, v } : le voilier est mené d'ailleurs (film, passe) ; null : il reprend sa route.
   La passe : petite tempête ; la coque va vers l'endroit où la lumière insiste. Sans échec : elle touche, recule, attend. */
'use strict';
{
const B = PH.bateau, M = PH.mer, L = PH.lumiere, I = PH.ile, { borne, lisse, mel } = PH;
PH.barre = null;
const libreRoute = B.pas;
B.pas = (dt, t) => { const h = PH.barre; if (!h) return libreRoute(dt, t); B.x = h.x; B.z = h.z; B.cap = h.cap; B.but = { x: h.x, z: h.z, film: true }; B.arrive = true; B.vitesse = 0; libreRoute(dt, t); B.vitesse = h.v; };
PH.lacher = () => { if (!PH.barre) return; PH.barre = null; B.libre(); B.suit = false; B.attend = 0; B.etape = Math.round(Math.atan2(B.x, -B.z) / (Math.PI / 5) + 11) % 10; };
/* point du monde → points d'écran */
PH.ecran = (x, y, z, o) => { const m = M.cam.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; o[0] = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2 * PH.lp; o[1] = (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2 * PH.hp; o[2] = w; return o; };
/* le mouillage, le long de la jetée : l'étrave vers la terre */
PH.mouillage = () => { const p = I.versMonde([1.15, 0, -2.25]), q = I.versMonde([1.15, 0, -1.25]); return { x: p[0], z: p[2], cap: Math.atan2(q[0] - p[0], -(q[2] - p[2])) }; };
const G = PH.guide = { actif: false, abri: false, cible: null, insiste: 0, recul: 0, heurts: 0, t: 0 };
let ref = [0, 0], etat = { x: 0, z: 0, cap: 0, v: 0 }, depart = null, dit = false;
const port = () => PH.monde(PH.SITE.port.i, PH.SITE.port.j);
let rond = null, but = null; const pt = [0, 0, 0];
function reperes() { if (rond || typeof document === 'undefined') return;
  rond = document.createElement('div'); rond.id = 'ph-insiste'; but = document.createElement('div'); but.id = 'ph-but'; document.body.append(rond, but); }
G.commencer = () => { if (G.actif) return; reperes(); G.actif = true; G.abri = false; G.cible = null; G.insiste = 0; G.recul = 0; G.t = 0; dit = false;
  etat.x = 12.2; etat.z = -4.7; etat.cap = Math.atan2(-6.9, -5.4); etat.v = 0.2; PH.barre = etat; M.houle = 1.85; M.calme = 0;
  const c = M.cam; c.az = 1.15; c.el = 0.7; c.dist = 27; c.champ = 0.64; c.cible = [6.5, 0.4, -1.5]; c.vaz = c.vel = 0; c.libre = false; PH.phare.zenith = 0; PH.dire('passe-commence'); };
/* la passe refermée sur lui : il est de nouveau au large */
G.auLarge = () => { const p = port(); if (Math.hypot(B.x - p[0], B.z - p[1]) < 3.6) { B.x = 12.2; B.z = -5.5; B.cap = -2; B.libre(); } };
G.arreter = () => { if (!G.actif) return; G.actif = false; M.houle = 1.28; M.calme = 0; PH.lacher(); M.cam.libre = true; if (rond) rond.style.display = but.style.display = 'none'; PH.dire('passe-finie'); };
const touche = (x, z) => I.distance(x, z) < 0.14;
function pas(dt) {
  if (!G.actif) return; G.t += dt; const P = PH.phare, c = M.cam, e = etat;
  if (G.abri) { /* les derniers mètres, sans rien à faire */
    G.glisse = Math.min(1, G.glisse + dt / 6); const q = lisse(0, 1, G.glisse), m = PH.mouillage(); const x = mel(depart.x, m.x, q), z = mel(depart.z, m.z, q); e.v = Math.hypot(x - e.x, z - e.z) / Math.max(dt, 1e-3); e.x = x; e.z = z; e.cap = PH.angle(depart.cap + PH.angle(m.cap - depart.cap) * q);
    M.houle += (1.05 - M.houle) * dt * 0.4; M.calme += (0.55 - M.calme) * dt * 0.3; if (G.glisse >= 1) e.v = 0; return; }
  /* l'insistance : la même eau, tenue sous le faisceau */
  const v = M.vise;
  if (P.guide && v) { if (Math.hypot(v[0] - ref[0], v[1] - ref[1]) > 1.8) { ref[0] = v[0]; ref[1] = v[1]; G.insiste = 0; } if (L.directVers(v[0], v[1]) > 0.4) G.insiste += dt;
    if (G.insiste > 0.55 && G.recul <= 0) { if (!G.cible) PH.dire('bateau-suit', B); G.cible = [v[0], v[1]]; } } else G.insiste = 0;
  let avance = 0, sens = 0;
  if (G.recul > 0) { G.recul -= dt; avance = -0.75 * borne(G.recul, 0, 1); }
  else if (G.cible) { const dx = G.cible[0] - e.x, dz = G.cible[1] - e.z, d = Math.hypot(dx, dz);
    if (d < 0.7) G.cible = null; else { const ecart = PH.angle(Math.atan2(dx, -dz) - e.cap); sens = borne(ecart * 2, -1.1, 1.1); avance = 1.0 * (1 - 0.65 * lisse(0.5, 2, Math.abs(ecart))) * borne(d / 1.5, 0.35, 1); } }
  e.cap = PH.angle(e.cap + sens * dt); e.v += (Math.abs(avance) - e.v) * Math.min(1, dt * 1.5);
  const s = Math.sin(e.cap), k = -Math.cos(e.cap); let x = e.x + s * avance * dt, z = e.z + k * avance * dt;
  /* la houle pousse un peu, sans jamais jeter sur la roche */
  const hx = x + Math.sin(G.t * 0.7) * 0.10 * dt - 0.02 * dt, hz = z + Math.cos(G.t * 0.53) * 0.10 * dt; if (I.distance(hx, hz) > 0.9) { x = hx; z = hz; }
  if (avance > 0 && (touche(x + s * 1.05, z + k * 1.05) || touche(x + s * 0.3 - k * 0.32, z + k * 0.3 + s * 0.32) || touche(x + s * 0.3 + k * 0.32, z + k * 0.3 - s * 0.32))) { G.recul = 1.5; G.cible = null; G.insiste = 0; G.heurts++; PH.dire('heurt', B); if (navigator.vibrate) try { navigator.vibrate(15); } catch (_) {} x = e.x; z = e.z; }
  const d = I.distance(x, z); if (d < 0.55) { const gx = I.distance(x + 0.25, z) - I.distance(x - 0.25, z), gz = I.distance(x, z + 0.25) - I.distance(x, z - 0.25), l = Math.hypot(gx, gz) || 1; x += gx / l * (0.55 - d) * dt * 3; z += gz / l * (0.55 - d) * dt * 3; }
  e.x = borne(x, -20, 20); e.z = borne(z, -20, 20);
  const p = port(); if (Math.hypot(e.x - p[0], e.z - p[1]) < 2.7) { G.abri = true; G.glisse = 0; G.cible = null; depart = { x: e.x, z: e.z, cap: e.cap }; PH.dire('abri'); }
  /* la vue suit sans à-coup, pour que le doigt reste juste */
  const a = Math.min(1, dt * 0.25); c.cible[0] += ((e.x + p[0]) * 0.5 - c.cible[0]) * a; c.cible[2] += ((e.z + p[1]) * 0.5 - c.cible[2]) * a; c.cible[1] += (0.6 - c.cible[1]) * a; c.dist += (23 - c.dist) * a * 0.5;
}
PH.ecouter('pas', (dt) => { if (PH.vue === 'mer' && !PH.passage) pas(dt); });
PH.ecouter('peint', () => { if (!rond) return; const vu = G.actif && !G.abri && PH.vue === 'mer' && !PH.passage;
  let d = null; if (vu && PH.doigts.size === 1) d = PH.doigts.values().next().value;
  rond.style.display = d ? 'block' : 'none'; if (d) { rond.style.transform = 'translate(' + d.x + 'px,' + d.y + 'px)'; rond.style.setProperty('--f', borne(G.insiste / 0.55, 0, 1)); }
  const b = vu && G.cible; but.style.display = b ? 'block' : 'none'; if (b) { PH.ecran(G.cible[0], 0.15, G.cible[1], pt); but.style.transform = 'translate(' + pt[0] + 'px,' + pt[1] + 'px)'; } });
}
