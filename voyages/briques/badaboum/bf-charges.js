/* Badaboum & Fils · les charges : des caractères imaginaires (MISSIONS.md, section 1, fait foi). Aucun rapport avec un vrai produit.
   bruit : 0..10 (doubler = +1) ; poussiere : ce qu'elle ajoute à la fenêtre du voisin ; prix en francs ; classe : ce qu'elle sait couper.
   duree : secondes d'action ; retard : plage aléatoire après l'heure demandée ; choc : un choc sur sa pièce la réveille.
   agir(c, premier) est appelé à chaque pas pendant l'action. c = { w, A, i[] (corps vivants de l'accroche), x,y,z, sens, u (0..1), dt, etat, rnd,
   couper(i, v), lacher(i), souffler(i, v), givrer(...), autour(r), dessus(dx), file(id), refuser(raison) }. */
(function bfFichier(G) {
'use strict';
const BF = G.BF = G.BF || {};
const C = BF.charges = BF.charges || {};
const RANG = { S: 1, M: 2, L: 3 };
BF.coupe = (charge, classe) => (RANG[C[charge] && C[charge].classe] || 0) >= (RANG[classe] || 1);

C.timide = { nom: 'La Timide', caractere: "S'excuse avant, pendant et après.", role: 'Coupe net, sans déranger.', defaut: 'Se cache si un grand bruit (5 ou plus) est parti avant elle à moins de 5 m.',
  classe: 'S', bruit: 1, poussiere: 0, prix: 120, duree: 0, couleur: '#f2a7b5', pose: 'Pardon. Je me mets là. Faites comme si je n’étais pas là.', part: '’scusez.', cache: 'J’ai entendu quelque chose.',
  peut(c) { return c.partis.some((p) => p.bruit >= 5 && p.t < c.t - .004 && Math.hypot(p.x - c.x, p.y - c.y) < 5) ? 'cache' : null; },
  agir(c) { let n = 0; for (const i of c.i) if (c.tranche(i, 'S')) { c.couper(i, .5); n++; } if (!n) c.refuser('trop-gros'); } };

C.diva = { nom: 'La Diva', caractere: 'Entre en scène. Toujours par le bas.', role: 'Soulève tout à quatre mètres autour.', defaut: 'Boude (moitié de force) si une autre est partie dans la seconde d’avant.',
  classe: 'S', bruit: 8, poussiere: 2, prix: 400, duree: .1, rayon: 4, couleur: '#d42a3a', pose: 'Où est la lumière ?', part: '♪', boude: 'On m’a coupée.',
  agir(c, premier) {
    if (premier) { c.etat.f = !c.A.commande && c.partis.some((p) => p.t < c.t - .004 && p.t > c.t - .88) ? .3 : 1; if (c.etat.f < 1) c.dire('boude');
      for (const i of c.autour(4)) { const f = c.w.infos[i]; if (f.genre === 'facade') { c.lacher(i); c.souffler(i, 3.5); } else if (c.etat.f === 1 && f.genre === 'poteau' && c.tranche(i, 'S') && c.w.gen[i] < 2 && Math.abs(c.w.P[i * 3 + 1] - c.y) < 1.6) c.couper(i, 4); } }
    /* un étage monte d'un mètre ; pris par le bord, l'immeuble prend dix degrés d'élan */
    if (!premier) return; const k = c.etat.f, w = c.w, L = c.dessus(24); let M = 0, X = 0; for (const i of L) { M += w.masse[i]; X += w.masse[i] * w.P[i * 3]; } X /= M || 1;
    const bord = Math.max(-1, Math.min(1, (X - c.x) / 4)), om = -.62 * (k < 1 ? .12 : 1) * bord; for (const i of L) { const x = w.P[i * 3] - X, y = w.P[i * 3 + 1] - c.y, p = Math.abs(w.P[i * 3] - c.x) < 9 ? 1 : .4; w.pousser(i, -om * y, om * x + 3.2 * k * p * (1 - .5 * Math.abs(bord)), 0); w.S[i * 12 + 5] += om; } } };

C.costaude = { nom: 'La Costaude', caractere: 'Trois séries de quinze avant le petit déjeuner.', role: "Coupe le gros et pousse du côté de sa flèche.", defaut: 'Elle pèse : sur un plancher, elle passe au travers et part un étage plus bas.',
  classe: 'L', bruit: 7, poussiere: 1, prix: 350, duree: 0, fleche: true, couleur: '#d8762c', pose: 'C’est quoi, le plus gros ?', part: 'Hop.', traverse: 'Il était déjà comme ça.',
  agir(c) { c.elan(2, 40000); for (const i of c.i) c.couper(i, 3); for (const i of c.autour(2.4)) if (c.w.infos[i].genre === 'facade') { c.lacher(i); c.souffler(i, 2); } } };

C.retardataire = { nom: 'La Retardataire', caractere: '« J’arrive, j’arrive. »', role: 'Forte, pas chère, jamais à l’heure.', defaut: 'Part de 0,5 à 3 s après l’heure ; un choc la réveille aussitôt.',
  classe: 'M', bruit: 5, poussiere: 1, prix: 60, duree: 0, retard: [.5, 3], choc: true, couleur: '#e6c14a', pose: 'Oui oui. J’arrive.', part: 'C’était maintenant ?',
  agir(c) { let n = 0; for (const i of c.i) if (c.tranche(i, 'M')) { c.couper(i, 2); n++; } if (!n) c.refuser(c.i.length ? 'trop-gros' : 'plus-rien'); } };

C.glaciale = { nom: 'La Glaciale', caractere: 'Trouve que tout le monde devrait se calmer.', role: 'Rend cassant, ne casse rien.', defaut: 'Givre en 4 s, dégèle 10 s plus tard.',
  classe: null, bruit: 0, poussiere: 0, prix: 180, duree: 14, gel: 4, couleur: '#5bb7e0', pose: 'Ne me dites pas bonjour.', part: '…', casse: 'Je l’avais senti froid.',
  agir(c, premier) { if (premier) { c.etat.L = c.givrer(); c.w.ev('givre', c.x, c.y, c.z, 1, { accroche: c.A.a.id }); } const s = c.u * 14, g = s < 4 ? s / 4 : s > 13 ? Math.max(0, 14 - s) : 1; c.regler(c.etat.L, g); if (c.u >= 1) c.w.ev('degel', c.x, c.y, c.z, 1, { accroche: c.A.a.id }); } };

/* vague suivante : rôles de MISSIONS.md, premières versions jouables */
C.grignoteuse = { nom: 'La Grignoteuse', caractere: 'Mâche la bouche fermée. Presque.', role: 'Ronge, puis passe au suivant.', defaut: 'Ne s’arrête pas.',
  classe: 'M', bruit: 3, poussiere: 0, prix: 150, duree: 60, couleur: '#a8713e', pose: 'Juste un poteau.', part: 'Crounch.', brique: 'Pas assez cuit.',
  agir(c, premier) { /* mobile : ronge 1,5 s (3 s le noyau), court à la file non coupée la plus proche */
    const e = c.etat; if (premier) { e.a = c.A.a; e.t = 0; e.va = 0; e.vues = {}; } if (e.va > 0) { e.va -= c.dt; return; }
    const L = c.file(e.a).filter((i) => c.w.gen[i] === 0); if (!L.length || c.w.infos[L[0]].matiere === 'brique' || c.w.infos[L[0]].matiere === 'pierre') { if (premier) return c.finir('brique'); }
    const D = (L.length && c.tranche(L[0], 'S') ? 1.5 : 3) - (e.n ? .35 : 0); e.t += c.dt; for (const i of L) for (const k of c.w.liensDe(i)) c.w.J[k * 64 + 58] *= 1 - .8 * c.dt / D;
    if (e.t < D && L.length) return; for (const i of L) c.couper(i, .7); e.vues[e.a.id] = 1; e.t = 0;
    let b = null, bd = c.S.passerelle || 8.01; for (const q of c.accroches) if (q.etage === e.a.etage && !e.vues[q.id] && (q.genre === 'poteau' || q.genre === 'noyau' || q.court) && c.file(q).some((i) => c.w.gen[i] === 0)) { const d = Math.abs(q.x - e.a.x) - (q.x > e.a.x ? .01 : 0); if (d < bd) { bd = d; b = q; } }
    if (!b) return c.finir('repue'); e.va = .35; e.n = 1; c.w.ev('charge-va', b.x, b.y, b.z, 0, { charge: 'grignoteuse', ordre: c.A.k, de: e.a.id, vers: b.id, arrive: +(c.t + e.va).toFixed(3) }); e.a = b; } };
C.ronfleuse = { nom: 'La Ronfleuse', caractere: 'Dort. Le quartier, moins.', role: 'Avale le bruit des autres.', defaut: 'Se réveille au bout de 4 s, en criant, sauf ensevelie.', classe: null, bruit: 1, poussiere: 0, prix: 200, duree: 4, silence: 3, rayon: 25, couleur: '#6d7f9b', pose: 'Rrrr…', part: 'Rrrr…', reveil: 'QUI A FAIT DU BRUIT ?',
  agir(c, premier) { if (premier) c.silence(4, 3, 25); if (c.u >= 1) { if (c.enseveli()) c.A.silence.t1 = 1e9; else { c.dire('reveil'); c.bruit(8); } } } }; /* dessous, elle dort très bien : elle ronfle jusqu'au bout */
C.moelleuse = { nom: 'La Moelleuse', caractere: 'Tout va bien se passer.', role: 'Amortit, arrête, retient.', defaut: 'Ce qui est léger rebondit dessus.', classe: null, bruit: 0, poussiere: 0, prix: 200, duree: 14, rayon: 3, couleur: '#f3e2b8', pose: 'Viens là.', part: 'Pouf.', rebond: 'Hop là.',
  agir(c, premier) { /* un coussin de 3 m : le lourd s'y enfonce, le léger (moins de 400 kg) rebondit, une fois, en l'air et de côté */
    const e = c.etat, w = c.w, S = w.S; if (premier) { e.vu = {}; w.ev('coussin', c.x, c.y, c.z, 1, { rayon: 3, duree: 14 }); } if (c.u < .03) return;
    for (const i of c.autour(4)) { const s = i * 12, v = Math.hypot(S[s], S[s + 1], S[s + 2]); if (v < 1.5) continue; if (w.masse[i] < 400 && !e.vu[i] && S[s + 1] < -2) { e.vu[i] = 1; S[s + 1] = Math.min(6, -.75 * S[s + 1]); S[s] += (w.P[i * 3] >= c.x ? 1 : -1) * 1.5; w.ev('rebond', w.P[i * 3], w.P[i * 3 + 1], w.P[i * 3 + 2], .3, { charge: 'moelleuse' }); continue; } const f = Math.max(.8, 1.5 / v); S[s] *= f; S[s + 1] *= f; S[s + 2] *= f; } } };
C.farceuse = { nom: 'La Farceuse', caractere: 'Le plan ? Quel plan ?', role: 'Change la poussière en confettis.', defaut: 'Dans son rayon, tout rebondit une fois.', classe: null, bruit: 4, poussiere: -3, prix: 220, duree: 6, rayon: 12, couleur: '#ee5fa0', pose: 'Tire-moi le nez. (Ne fais pas ça.)', part: 'Pouêt.',
  agir(c, premier) { /* six secondes de confettis ; tout ce qui tombe dans les douze mètres rebondit une fois, comme une balle */
    const e = c.etat, w = c.w, S = w.S; if (premier) { e.v = new Float32Array(4096); e.vu = new Uint8Array(4096); e.n = 0; w.ev('confettis', c.x, c.y, c.z, 1, { rayon: 12, duree: 6 }); }
    for (const i of c.autour(12)) { const s = i * 12, v = S[s + 1]; if (!e.vu[i] && e.v[i] < -3 && v > -.8) { e.vu[i] = 1; const h = Math.min(7, -.62 * e.v[i]); w.pousser(i, 0, h - v, 0); S[s + 5] += (w.P[i * 3] > c.x ? -1 : 1) * 1.2; if (e.n++ < 24) w.ev('rebond', w.P[i * 3], w.P[i * 3 + 1], w.P[i * 3 + 2], .4, { charge: 'farceuse' }); e.v[i] = 0; } else e.v[i] = v; } } };
C.gonflable = { nom: 'La Gonflable', caractere: 'Prend toute la place, mais avec douceur.', role: 'Pousse lentement, très fort, des deux côtés.', defaut: 'C’est le plus faible qui bouge.', classe: null, bruit: 2, poussiere: 0, prix: 250, duree: 3, couleur: '#8a5bc7', pose: 'J’inspire.', part: 'Pffff…',
  agir(c) { /* des deux côtés, 60 t : le plus solide ne bouge pas (mur, rive, noyau), l'autre bascule ou glisse */
    const e = c.etat, w = c.w; if (!e.vu) { e.vu = true; let d = { b: 7, i: -1 }, g = { b: 7, i: -1 }; for (let i = 1; i < w.n; i++) if (w.viv[i] && w.infos[i].genre !== 'contenu') { const hx = Math.abs(w.R[i * 9]) * w.H[i * 3] + Math.abs(w.R[i * 9 + 1]) * w.H[i * 3 + 1] + Math.abs(w.R[i * 9 + 2]) * w.H[i * 3 + 2]; if (Math.abs(w.P[i * 3 + 1] - c.y) > w.H[i * 3 + 1] + 1.5) continue; const x = w.P[i * 3] - c.x, q = Math.abs(x) - hx; if (q < -.6) continue; const k = x > 0 ? d : g; if (q < k.b) { k.b = q; k.i = i; } }
      const poids = (k) => k.i < 0 ? 0 : k.i <= w.fixes ? 1e12 : w.infos[k.i].solide ? 1e11 : (() => { const gr = w.gi[k.i]; let m = 0; for (let i = 1; i < w.n; i++) if (w.viv[i] && w.gi[i] === gr && i > w.fixes) m += w.masse[i]; return m; })();
      const pd = poids(d), pg = poids(g); e.sens = !pd ? -1 : !pg ? 1 : pd <= pg ? 1 : -1; e.i = e.sens > 0 ? d.i : g.i; e.seule = !pd || !pg; if (e.i > w.fixes) { e.g = w.infos[e.i].groupe; } }
    if (e.i < 0 || e.i == null || e.i <= w.fixes) return; const gr = w.GR[w.gi[e.i]]; if (e.seule && !gr.glisse) return; /* rien contre quoi s'adosser : elle se gonfle dans le vide */
    if (gr.glisse) { for (let i = w.fixes + 1; i < w.n; i++) if (w.viv[i] && w.gi[i] === gr.i) { w.reveiller(i); if (w.S[i * 12] * e.sens < (gr.glisse || 3)) w.pousser(i, e.sens * 2.2 * c.dt, 0, 0); } }
    else if (c.scene && c.u > .35 && !e.fait) { e.fait = true; c.scene.renverser(e.g || gr.id, e.sens, { acc: .4, jusque: 34, wmax: .5 }); } } };
C.jumelle = { nom: 'La Jumelle', caractere: 'Finissent leurs phrases l’une de l’', role: 'Tire deux points l’un vers l’autre.', defaut: 'C’est la plus faible des deux accroches qui vient.', classe: 'S', bruit: 3, poussiere: 0, prix: 300, duree: 3, double: true, couleur: '#3f9e7c', pose: '« On se voit d’ici. » « On se voit à peine. »', part: 'Viens !',
  agir(c, premier) { /* quinze tonnes de traction pendant trois secondes : la plus légère des deux accroches vient ; réunies, elles cassent ce qui les porte */
    const B = c.autre, w = c.w; if (!B) return c.finir('seule'); const e = c.etat; if (premier) { e.a = c.i[0]; e.b = c.file(B)[0]; e.pa = [c.A.a.x, c.A.a.y, c.A.a.z]; w.ev('cordon', c.x, c.y, c.z, 1, { de: c.A.a.id, vers: B.id, x2: B.x, y2: B.y, z2: B.z, ordre: c.A.k }); }
    const vif = (i) => i != null && w.viv[i]; if (!vif(e.a)) e.a = c.i[0]; if (!vif(e.b)) e.b = c.file(B)[0]; if (!vif(e.a) || !vif(e.b)) return c.finir('lachee'); w.reveiller(e.a); w.reveiller(e.b);
    const P = w.P, dx = P[e.b * 3] - P[e.a * 3], dy = P[e.b * 3 + 1] - P[e.a * 3 + 1], dz = P[e.b * 3 + 2] - P[e.a * 3 + 2], l = Math.hypot(dx, dy, dz) || 1, F = 1.5e5 * c.dt * Math.min(1, c.u * 8 + .15);
    if (l < 3) { for (const i of [e.a, e.b]) if (c.tranche(i, 'S') && !w.infos[i].insecable) c.couper(i, 1); return c.finir('jointes'); }
    for (const [i, s] of [[e.a, 1], [e.b, -1]]) { const v = (w.S[i * 12] * dx + w.S[i * 12 + 1] * dy) / l * s; if (v < 14) w.pousser(i, s * dx / l * F * w.IM[i], s * dy / l * F * w.IM[i], s * dz / l * F * w.IM[i]); } } };
C.patronne = { nom: 'La Patronne', caractere: "N'élève jamais la voix. N'en a pas besoin.", role: 'Fait partir les autres quand on la secoue.', defaut: 'Prend n’importe quel choc pour un ordre.', classe: null, bruit: 2, poussiere: 0, prix: 500, duree: 0, choc: true, commande: 8, couleur: '#e8b020', pose: 'Qui commande, ici ? Bien.', part: 'MAINTENANT.',
  agir(c) { c.commander(); } };
(BF.sources = BF.sources || []).push(bfFichier);
})(typeof globalThis !== 'undefined' ? globalThis : this);
