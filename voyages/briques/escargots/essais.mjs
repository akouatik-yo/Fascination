/* node essais.mjs : des centaines de courses et de parties de cache-cache */
import { createRequire } from 'node:module';
const rq = createRequire(import.meta.url), ES = rq('./es-course.js'), CC = rq('./cc-cache.js');
const gagnes = [0, 0, 0, 0, 0], evs = {}; let finis = 0, sans = 0, duree = 0;
for (let n = 0; n < 600; n++) {
  const C = ES.course(n); gagnes[C.vainqueur]++;
  const w = C.coureurs[C.vainqueur]; if (w.arrive) { finis++; duree += w.arrive / 144; } else sans++;
  for (const c of C.coureurs) for (let k = 1; k < c.etat.length; k++) { if (c.etat[k] !== c.etat[k - 1]) evs[c.etat[k]] = (evs[c.etat[k]] || 0) + 1; if (!(c.s[k] >= 0 && c.s[k] <= ES.TOUR)) throw new Error('hors piste'); }
}
console.log('victoires', gagnes.join(' '), '· arrivées', finis, 'sur 600 (vainqueur après', (duree / finis).toFixed(2), 'jours) · événements par coureur et par course', Object.fromEntries(Object.entries(evs).map(([k, v]) => [k, +(v / 3000).toFixed(1)])));
let t = 1.8e12, T = null, paris = 0, gains = 0;
for (let i = 0; i < 2000; i++) { t += 36e5 * (1 + (i % 40)); const v = ES.visiter(T, t); T = v.traces; if (v.gain && v.gain.gagne) gains++; if (ES.parier(T, i % 5, t)) paris++; T = JSON.parse(JSON.stringify(T)); }
console.log('paris', paris, '· gagnés', gains, '· boutons', T.boutons);
CC.ajouter('a', [{ az: 0, el: -10, dist: 3 }, { az: 40, el: 0, dist: 4 }]); CC.ajouter('b', [{ az: 90, el: -5, dist: 2 }, { az: 100, el: -5, dist: 2 }]); CC.ajouter('c', [{ az: 0, el: 0, dist: 3 }, { az: 9, el: 0, dist: 3 }, { az: 19, el: 0, dist: 3 }]);
if (CC.pourVue('peche', { pos: [-3, 1.25, -1.98], az: 180, champ: 46 }) < 1) throw new Error('aucune cachette de la pièce');
let S = null, trouv = 0;
for (let i = 0; i < 1000; i++) { S = CC.visiter(S, i * 6e4); if (!S.cachee) throw new Error('personne de caché'); const p = CC.proximite(S, { vue: S.cachee.vue, az: 0, el: 0 }); if (!(p >= 0 && p <= 1)) throw new Error('rire'); if (CC.trouver(S)) trouv++; if (S.assises.length > 5) throw new Error('trop'); }
console.log('cache-cache : trouvées', trouv, '· assises', S.assises.length);
