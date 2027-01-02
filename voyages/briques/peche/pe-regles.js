/* La pêche dans le tapis · règles sans écran : les motifs qui nagent, la touche, le ferrage, la tension.
   Repère : le plan du tapis (x à droite, z vers le joueur), en mètres. */
(function (r) {
  'use strict';
  const PE = r.PE = r.PE || {};
  const EAU = PE.EAU = 1.68, BORD = PE.BORD = { x: 0.1, z: .8 };
  /* id, nom (carnet), force 0..1, rareté (poids du tirage), taille (m), heures [de, à[ */
  const L = [
    ['vermillon', 'Carpe vermillon', .35, 10, .36], ['or', 'Carpe d’or', .45, 7, .38], ['nuit', 'Carpe de nuit étoilée', .45, 6, .38, [19, 7]],
    ['patchwork', 'Carpe rapiécée', .4, 8, .36], ['rayee', 'Carpe sarcelle à ramages', .3, 8, .34], ['calotte', 'Carpe blanche à bonnet rouge', .35, 7, .34],
    ['pois', 'Carpe rose à fleurettes', .3, 8, .30], ['dentelle', 'Carpe de givre', .25, 4, .34, [5, 12]],
    ['chaussette', 'Chaussette célibataire', .15, 6, .30], ['jumelle', 'Sa jumelle', .15, 4, .30], ['bouton', 'Bouton à quatre trous', .1, 7, .20],
    ['lettre', 'Lettre mouillée', .12, 5, .28], ['cle', 'Petite clé', .2, 3, .24], ['pantoufle', 'Pantoufle', .3, 5, .32],
    ['hamecons', 'Le poisson aux trois hameçons', .8, 2.2, .44], ['boite', 'Boîte fermée', .5, 2.5, .28], ['geant', 'Une écaille (de quoi ?)', 1, 1.2, .42],
    ['tortue', 'Tortue brodée', .55, 3, .38], ['grenouille', 'Grenouille en feutre', .35, 4, .28, [6, 22]], ['oiseau', 'Oiseau tombé du bord', .25, 4, .30, [5, 11]],
    ['nenuphar', 'Fleur au point de satin', .08, 4, .28, [8, 19]], ['de', 'Dé à coudre', .1, 4, .17], ['bobine', 'Bobine déroulée', .18, 4, .22],
    ['moufle', 'Moufle gauche', .15, 3.5, .28], ['etoile', 'Étoile décrochée', .3, 3.5, .30, [20, 6]], ['canard', 'Canard de bain', .2, 4, .28],
    ['cuillere', 'Cuillère à confiture', .15, 3.5, .30, [6, 10]], ['lunettes', 'Lunettes sans maître', .2, 3, .30], ['pieuvre', 'Pieuvre en pompons', .6, 2.5, .36, [22, 4]],
    ['tasse', 'Tasse à thé pleine de laine', .2, 4, .26, [15, 19]]
  ];
  PE.PRISES = L.map(([id, nom, force, rarete, taille, heures]) => ({ id, nom, force, rarete, taille, heures }));
  PE.PRISE = Object.fromEntries(PE.PRISES.map((p) => [p.id, p]));
  PE.POISSONS = new Set(['vermillon', 'or', 'nuit', 'patchwork', 'rayee', 'calotte', 'pois', 'dentelle', 'hamecons']);

  PE.possible = (p, heure, carnet, jour) => {
    if (p.heures) { const [a, b] = p.heures; if (a < b ? heure < a || heure >= b : heure < a && heure >= b) return false; }
    if (p.id === 'jumelle') return !!(carnet.vu.chaussette && carnet.jourChaussette !== jour);
    return true;
  };

  PE.partie = (o = {}) => {
    const hasard = o.hasard || Math.random, heure = o.heure != null ? o.heure : new Date().getHours(), jour = o.jour || new Date().toDateString();
    const carnet = Object.assign({ vu: {}, garde: [], jourChaussette: null }, o.carnet || {});
    const entre = (a, b) => a + (b - a) * hasard();
    const P = { carnet, phase: 'repos', t: 0, tp: 0, motifs: [], bouchon: { x: 0, z: 0, plonge: 0 }, tension: 0, tire: 0, prise: null, ev: [] };
    const dit = (t, extra) => P.ev.push(Object.assign({ t }, extra));
    const aller = (ph) => { P.phase = ph; P.tp = 0; };
    function tirer() {
      const pris = new Set(P.motifs.map((m) => m.id));
      const liste = PE.PRISES.filter((p) => PE.possible(p, heure, carnet, jour) && (!pris.has(p.id) || p.id === 'vermillon'));
      const vues = Object.values(carnet.vu).reduce((a, b) => a + b, 0);
      const poids = liste.map((p) => p.rarete * (carnet.vu[p.id] ? 1 : 1.7) * (p.id === 'geant' && !carnet.vu.geant && vues >= 4 ? 3 : 1));   // on finit toujours par la sentir passer
      let v = hasard() * poids.reduce((a, b) => a + b, 0), i = 0;
      while (i < liste.length - 1 && (v -= poids[i]) > 0) i++;
      return liste[i].id;
    }
    function motif(id, bord) {
      const a = entre(0, 6.283), d = bord ? EAU : Math.sqrt(hasard()) * (EAU - .25);
      return { id: id || tirer(), x: Math.cos(a) * d, z: Math.sin(a) * d, cap: entre(0, 6.283), v: entre(.08, .16), phase: entre(0, 6.283), mode: 'nage', m: 0, fond: entre(0, 1), tourne: entre(-1, 1), age: bord ? 0 : 9 };
    }
    for (let i = 0; i < 8; i++) P.motifs.push(motif());
    let elu = null, gouts = 0, attendre = 0, visee = null, elan = 0, rafale = 0, relances = 0;

    const vers = (m, x, z, v, dt) => {
      const a = Math.atan2(z - m.z, x - m.x); let e = Math.atan2(Math.sin(a - m.cap), Math.cos(a - m.cap));
      m.cap += Math.max(-3 * dt, Math.min(3 * dt, e)); const d = Math.hypot(x - m.x, z - m.z), k = Math.min(d, v * dt * Math.max(.15, Math.cos(e)));
      m.x += Math.cos(m.cap) * k; m.z += Math.sin(m.cap) * k; return d;
    };
    const lacher = (m) => { if (!m) return; m.mode = 'fuit'; m.m = 2.2; m.cap = Math.atan2(m.z - P.bouchon.z, m.x - P.bouchon.x) + entre(-.5, .5); };
    const nez = (m) => PE.PRISE[m.id].taille * .48;

    /* ——— les gestes ——— */
    P.lancer = (x, z) => {
      if (P.phase !== 'repos' && P.phase !== 'attente') return false;
      const d = Math.hypot(x, z); if (d > EAU - .1) { x *= (EAU - .1) / d; z *= (EAU - .1) / d; }
      if (elu) { lacher(elu); elu = null; }
      visee = { x, z, x0: BORD.x, z0: BORD.z }; elan = .55 + Math.hypot(x - BORD.x, z - BORD.z) * .14; P.vol = 0; aller('vol'); dit('lance'); return true;
    };
    P.ramener = () => { if (P.phase !== 'attente') return false; lacher(elu); elu = null; aller('repos'); dit('retour'); return true; };
    /* coup sec vers soi */
    P.ferrer = () => {
      if (P.phase === 'touche') {
        const m = elu; aller('combat'); P.prise = m.id; m.mode = 'ferre'; P.tension = .35; rafale = 1; relances = 0; dit('ferre', { id: m.id }); return true;
      }
      if (P.phase === 'attente' && elu && (elu.mode === 'goute' || elu.mode === 'hesite')) { dit('effraie', { x: elu.x, z: elu.z }); lacher(elu); elu = null; attendre = entre(1, 2.5); return false; }
      return false;
    };
    P.garder = () => fin(true); P.relacher = () => fin(false);
    function fin(garde) {
      if (P.phase !== 'montre') return null;
      const id = P.prise; P.prise = null; aller('repos');
      if (garde) carnet.garde.push(id), carnet.garde.length > 40 && carnet.garde.shift();
      else { const m = motif(id); m.x = P.bouchon.x * .6; m.z = P.bouchon.z * .6; m.mode = 'fuit'; m.m = 1.5; m.age = 0; P.motifs.push(m); if (P.motifs.length > 9) P.motifs.shift(); }
      dit(garde ? 'garde' : 'relache', { id }); return id;
    }

    /* ——— le temps ——— */
    P.avancer = (dt, tient) => {
      P.t += dt; P.tp += dt; const b = P.bouchon;
      if (P.motifs.length < 8 && hasard() < dt * .6) P.motifs.push(motif(null, true));
      for (const m of P.motifs) {
        m.age += dt; m.phase += dt * (3 + m.v * 20);
        if (m.mode === 'ferre') { m.x = b.x; m.z = b.z; continue; }
        if (m === elu) continue;
        if (m.mode === 'fuit') { m.m -= dt; if (m.m <= 0) m.mode = 'nage'; }
        if (hasard() < dt * .25) m.tourne = entre(-1, 1);
        m.cap += m.tourne * dt * .45;
        if (Math.hypot(m.x, m.z) > EAU - .3) { const a = Math.atan2(-m.z, -m.x); m.cap += Math.sin(a - m.cap) * dt * 2.5; }
        const v = m.v * (m.mode === 'fuit' ? 3.5 : 1); m.x += Math.cos(m.cap) * v * dt; m.z += Math.sin(m.cap) * v * dt;
        const d = Math.hypot(m.x, m.z); if (d > EAU) { m.x *= EAU / d; m.z *= EAU / d; }
      }
      b.plonge *= Math.exp(-dt * 5);
      switch (P.phase) {
        case 'vol': {
          const k = Math.min(1, P.tp / elan); P.vol = k; b.x = visee.x0 + (visee.x - visee.x0) * k; b.z = visee.z0 + (visee.z - visee.z0) * k;
          if (k >= 1) { aller('attente'); attendre = entre(1.2, 3.5); dit('plouf', { x: b.x, z: b.z }); for (const m of P.motifs) if (Math.hypot(m.x - b.x, m.z - b.z) < .35) { m.mode = 'fuit'; m.m = .7; m.cap = Math.atan2(m.z - b.z, m.x - b.x); } }
          break;
        }
        case 'attente': {
          if (!elu) {
            if ((attendre -= dt) > 0) break;
            let mieux = null, q = -1e9; for (const m of P.motifs) { const s = -Math.hypot(m.x - b.x, m.z - b.z) + hasard() * 1.2; if (m.mode === 'nage' && s > q) { q = s; mieux = m; } }
            if (!mieux) { attendre = 1; break; }
            elu = mieux; elu.mode = 'approche'; gouts = Math.floor(entre(1, 3.6)); elu.m = 0; break;
          }
          const a = Math.atan2(elu.z - b.z, elu.x - b.x), R = nez(elu);
          if (elu.mode === 'approche') {
            const d = Math.hypot(elu.x - b.x, elu.z - b.z); vers(elu, b.x, b.z, Math.max(.12, Math.min(.4, d * .6)), dt); elu.m += dt;
            if (d < R + .06 || elu.m > 12) { if (elu.m > 12) { elu.x = b.x + Math.cos(a) * R; elu.z = b.z + Math.sin(a) * R; } elu.mode = 'hesite'; elu.m = entre(.5, 1.4); }
          } else if (elu.mode === 'hesite') {
            vers(elu, b.x, b.z, -0, dt);
            if ((elu.m -= dt) <= 0) {
              if (gouts > 0) { gouts--; elu.mode = 'goute'; elu.m = .45; b.plonge = Math.max(b.plonge, .35); dit('goute', { x: b.x, z: b.z }); }
              else { elu.mode = 'prend'; aller('touche'); b.plonge = 1; dit('prise', { x: b.x, z: b.z }); }
            }
          } else if (elu.mode === 'goute') { if ((elu.m -= dt) <= 0) { elu.mode = 'hesite'; elu.m = entre(.4, 1.3); } }
          break;
        }
        case 'touche': {
          b.plonge = 1;
          if (P.tp > 1.7) { aller('attente'); dit('recrache', { x: b.x, z: b.z }); if (hasard() < .6) { elu.mode = 'hesite'; elu.m = 1.6; gouts = 1; } else { lacher(elu); elu = null; attendre = entre(1.5, 3); } }
          break;
        }
        case 'combat': {
          const p = PE.PRISE[P.prise], geant = p.id === 'geant';
          if ((rafale -= dt) <= 0) { const tirait = P.tire > .5; rafale = tirait ? entre(1, 2.2) : entre(.7, 1.6); P.tire = tirait ? .12 * p.force : p.force * entre(.7, 1); if (!tirait && p.force > .25) { dit('tire', { x: b.x, z: b.z }); relances++; } }
          const dx = BORD.x - b.x, dz = BORD.z - b.z, d = Math.hypot(dx, dz) || 1e-6;
          let pas = tient ? .55 * (1 - .65 * P.tire) : -.12 * P.tire;
          P.tension += dt * (tient ? .12 + P.tire * .75 : -.8); P.tension = Math.max(0, P.tension);
          if (P.tension >= 1) { P.tension = .45; pas = 0; b.x -= dx / d * .3; b.z -= dz / d * .3; dit('lache', { x: b.x, z: b.z }); }
          if (geant && d < 1.15 && pas > 0) pas = 0;
          const cote = Math.sin(P.t * 1.7) * P.tire * .35 * dt;
          b.x += dx / d * pas * dt - dz / d * cote; b.z += dz / d * pas * dt + dx / d * cote;
          const q = Math.hypot(b.x, b.z); if (q > EAU && (b.z < 0 || Math.abs(b.x) > .8)) { b.x *= EAU / q; b.z *= EAU / q; }
          b.plonge = Math.max(b.plonge, P.tire * .8);
          if (geant ? ((relances >= 4 && P.tp > 11) || P.tp > 22) : Math.hypot(BORD.x - b.x, BORD.z - b.z) < .35) {
            if (geant) dit('echappe', { x: b.x, z: b.z });
            const i = P.motifs.indexOf(elu); if (i >= 0) P.motifs.splice(i, 1); elu = null;
            P.tension = 0; P.tire = 0; P.nouveau = !carnet.vu[p.id]; carnet.vu[p.id] = (carnet.vu[p.id] || 0) + 1; if (p.id === 'chaussette' && !carnet.jourChaussette) carnet.jourChaussette = jour;
            aller('emerge'); dit('sortie', { id: p.id, x: b.x, z: b.z });
          }
          break;
        }
        case 'emerge': if (P.tp > 2.2) { aller('montre'); dit('montre', { id: P.prise }); } break;
      }
      const ev = P.ev; P.ev = []; return ev;
    };
    P.elu = () => elu;
    return P;
  };
  if (typeof module !== 'undefined') module.exports = PE;
})(typeof window !== 'undefined' ? window : globalThis);
