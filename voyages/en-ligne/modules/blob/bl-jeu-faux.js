/* Le Blob · le monstre simplifié (des disques qui avancent), même interface que BL.monstre : pour essayer la partie sans la gelée.
   m = BL.monstreFaux({ bourg, graine, volume, centre:[x,z] }). Sert dans essais-jeu.mjs, et dans la page tant que BL.monstre n'est pas là. */
(function (R) {
'use strict';
const BL = R.BL = R.BL || {};
BL.monstreFaux = function (o) {
  const b = o.bourg, hyp = Math.hypot, rayon = (v) => BL.jeuRayon(v);
  const c = o.centre || [-40, -29.5];
  let suivant = 1, temps = 0;
  const morceaux = [{ id: 0, x: c[0], z: c[1], volume: o.volume || 40, points: null, tire: [], froid: 0, pousse: [0, 0] }];
  const dedans = new Map(), ecouteurs = [], emettre = (e) => { for (const f of ecouteurs) f(e); };
  const total = () => morceaux.reduce((s, q) => s + q.volume, 0);
  const plusProche = (x, z) => { let best = morceaux[0], bd = 1e9; for (const q of morceaux) { const d = hyp(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } } return best; };
  /* les murs : on glisse autour ; petit, on passe sous les portes */
  const bloque = (x, z, V) => {
    if (Math.abs(x) > 59 || Math.abs(z) > 36.5) return true;
    if (V < 600 && x > -28.6 && x < -19.4 && z > -31 && !(z > -13.8 && z < -6.2 && b.sol(x, z) === 0) && V >= 150) return true;
    for (const s of b.solides) { const bas = s.y - (s.h || 0) / 2; if (bas > (V < 150 ? .9 : 2.5) || s.qui === 'pont') continue;
      if (s.genre === 'cylindre') { if (s.r > .6 && hyp(x - s.x, z - s.z) < s.r + .1) return true; }
      else if (Math.abs(x - s.x) < s.l / 2 + .15 && Math.abs(z - s.z) < s.p / 2 + .15) return true; }
    return false;
  };
  const m = {
    faux: true, morceaux,
    get volume() { return total(); },
    get cran() { return BL.jeuCran(total()); },
    get centre() { let g = morceaux[0]; for (const q of morceaux) if (q.volume > g.volume) g = q; return { x: g.x, z: g.z }; },
    grossir(dv) { const V = total(), k = Math.max(5, V + dv) / V; for (const q of morceaux) q.volume *= k; },
    contient: (id) => dedans.has(id),
    avaler(q) { const g = q.groupe.position, p = plusProche(g.x, g.z), a = dedans.size * 2.4; dedans.set(q.id, { q, p, dx: Math.cos(a) * .55, dz: Math.sin(a) * .55, t: temps }); emettre({ type: 'avale', id: q.id }); },
    recracher(id) { const d = dedans.get(id); if (!d) return; dedans.delete(id); const g = d.q.groupe; g.position.y = d.q.taille[1] / 2; g.scale.setScalar(1); },
    attirer(x, y, z, force, id) { const q = morceaux.find((p) => p.id === id) || plusProche(x, z); q.tire.push([x, y, z]); q.force = force == null ? 1 : Math.max(.2, Math.min(1, force)); },
    repousser(x, z, r, force) { for (const q of morceaux) { const d = hyp(q.x - x, q.z - z) || .1; if (d < r + 1) { const k = (force || 1) * 5 * (1 - d / (r + 1)) / d; q.pousse = [(q.x - x) * k, (q.z - z) * k]; } } },
    froid(x, z, r) { if (x == null) return; for (const q of morceaux) if (hyp(q.x - x, q.z - z) < r + rayon(q.volume)) q.froid = .2; },
    teleporter(id, x, z) { const q = morceaux.find((p) => p.id === id) || morceaux[0]; q.x = x; q.z = z; q.tire.length = 0; },
    conduite() {}, vue() {}, dessiner() { return true; },
    surEvenement(f) { ecouteurs.push(f); },
    extrait() { return { t: temps, m: morceaux.map((q) => [q.x, q.z, q.volume]) }; },
    pas(dt) {
      temps += dt; b.pas(dt);
      for (const q of [...morceaux]) {
        /* deux doigts écartés : il se divise */
        if (q.tire.length >= 2) { const [a, c_] = [q.tire[0], q.tire[q.tire.length - 1]]; if (hyp(a[0] - c_[0], a[2] - c_[2]) > Math.min(3, rayon(q.volume)) && q.volume >= 90 && morceaux.length < 3 && (q.ecart = (q.ecart || 0) + dt) > .8) { const n = { id: suivant++, x: q.x, z: q.z, volume: q.volume / 2, points: null, tire: [c_], froid: 0, pousse: [0, 0], ne: temps }; q.volume /= 2; q.tire = [a]; q.ne = temps; q.ecart = 0; n.force = q.force; morceaux.push(n); emettre({ type: 'division', x: q.x, z: q.z }); } }
        else q.ecart = Math.max(0, (q.ecart || 0) - dt * .5);
        const V = total(), vit = (V < 150 ? 4 : V < 600 ? 3.5 : 3) * (q.froid > 0 ? .35 : 1);
        let but = q.tire[0]; q.tire.length = 0; q.froid -= dt; if (but) q.derniere = temps;
        /* laissé seul, un morceau revient vers le plus gros */
        if (!but && morceaux.length > 1 && temps - (q.derniere || 0) > 3) { const g = m.centre; if (hyp(g.x - q.x, g.z - q.z) > .5) but = [g.x, 1, g.z]; }
        let vx = q.pousse[0], vz = q.pousse[1]; q.pousse = [0, 0];
        if (but) { const d = hyp(but[0] - q.x, but[2] - q.z); if (d > .05) { const k = Math.min(vit * (q.force || 1), d / dt) / d; vx += (but[0] - q.x) * k; vz += (but[2] - q.z) * k; } }
        if (V < 150 && q.x > -29 && q.x < -19 && q.z > -30 && b.sol(q.x, q.z) < 0) { q.bain = (q.bain || 0) + dt; vz += 1.6; if (q.bain > 4) { q.x = q.x < -24 ? -30 : -18; q.bain = 0; vx = vz = 0; } } else q.bain = 0;
        if (vx || vz) {
          const x = q.x + vx * dt, z = q.z + vz * dt, coince = bloque(q.x, q.z, V);
          if (coince || !bloque(x, z, V)) { q.x = x; q.z = z; }
          else if (!bloque(x, q.z, V)) q.x = x + 0; else if (!bloque(q.x, z, V)) q.z = z;
        }
      }
      /* ils se touchent sans qu'on les écarte : ils se ressoudent */
      for (let i = morceaux.length - 1; i > 0; i--) for (let k = 0; k < i; k++) { const a = morceaux[k], c_ = morceaux[i]; if (hyp(a.x - c_.x, a.z - c_.z) < (rayon(a.volume) + rayon(c_.volume)) * .55 && temps - (c_.ne || 0) > 3) { const V = a.volume + c_.volume; if (c_.volume > a.volume) { a.x = c_.x; a.z = c_.z; } a.volume = V; morceaux.splice(i, 1); for (const d of dedans.values()) if (d.p === c_) d.p = a; emettre({ type: 'fusion', x: a.x, z: a.z }); break; } }
      /* ce qu'il a avalé flotte dedans */
      for (const d of dedans.values()) { if (!morceaux.includes(d.p)) d.p = morceaux[0]; const r = rayon(d.p.volume), g = d.q.groupe; if (d.q.genre === 'wagonnet' || d.q.genre === 'habitant') { g.visible = d.q.genre === 'wagonnet'; } g.position.set(d.p.x + d.dx * r, 1 + r * .12 + Math.sin(temps * 2 + d.t) * .2, d.p.z + d.dz * r); }
    }
  };
  return m;
};
})(typeof window !== 'undefined' ? window : globalThis);
