/* Le refuge vivant — rf-jouet.js (agent I) : le fruit du refuge.

   Un fruit posé au sol, à l'ouverture : il roule sous le doigt (on le pousse, on le lance), la créature vient le
   chercher, le pousse du museau ou le mange (esprit « fruit » : elle se nourrit, son poil s'enduit de purée), et si on le
   dépose dans la coupelle il rejoint la bauge. Un nouveau fruit roule ensuite dans le refuge.

   Le fruit est celui du décor : decor.jouet { i, pos, rayon, poser(x, z, ry, roulis) } (KIT-LOWPOLY §5), mangé par
   decor.fruits.retirer(i) puis rendu par decor.remettreJouet(). Un décor sans `jouet` mais avec un réservoir `fruits`
   (ajouter / placer / retirer) est aussi accepté : le jouet fabrique alors son propre fruit. Sans l'un ni l'autre, rien.

   API : RF.jouet.demarrer(decor, monde) · pas(dt) · arreter() · touche(x, y) → bool (pixels du canevas)
         saisir(p, pt) · glisser(p, pt, dt, dist) · lacher(p, annule)   (appelés par rf-toucher.js) · RF.jouet.fruit (état) */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const J = (RF.jouet = { fruit: null });

  let decor = null, monde = null, idx = -1, attente = 0, tPas = 0, lateral = 1;
  const TYPES = ['datte', 'figue'];
  const ECHELLE = 2.4;           // les fruits du réservoir sont petits : un jouet doit se voir
  let RAYON = .075 * ECHELLE;    // rayon de roulement apparent (celui du jouet du décor s'il en fournit un)
  let mode = null;               // 'decor' (decor.jouet) ou 'propre' (fruit fabriqué ici dans decor.fruits)

  const sol = (x, z) => (decor && decor.hauteur ? decor.hauteur(x, z) : 0);
  const S = () => RF.interface;
  const app = (m, f, ...a) => { if (m && typeof m[f] === 'function') { try { return m[f](...a); } catch (e) { return undefined; } } return undefined; };

  J.demarrer = function (d, m) {
    J.arreter();
    decor = d; monde = m;
    if (!d || !m || m.village !== 'refuge') return;
    if (d.jouet && typeof d.jouet.poser === 'function') { mode = 'decor'; adopterJouet(); return; }
    if (!d.fruits || typeof d.fruits.ajouter !== 'function') return;
    mode = 'propre'; RAYON = .075 * ECHELLE;
    attente = .1;       // le fruit apparaît tout de suite
  };
  // Le fruit du décor : on reprend sa position et on le fait vivre.
  function adopterJouet() {
    const j = decor && decor.jouet; if (!j) { J.fruit = null; return; }
    RAYON = j.rayon || RAYON;
    const p = j.pos || { x: 0, y: 0, z: 0 };
    J.fruit = { x: p.x, z: p.z, y: p.y || sol(p.x, p.z), vx: 0, vz: 0, h: 0, vh: 0, rot: 0, ry: 0, type: j.type || 'figue', tenu: null, mange: 0, lancer: 0, age: 0, rappel: 0 };
  }
  J.arreter = function () {
    if (mode === 'propre' && decor && decor.fruits && idx >= 0) { try { decor.fruits.retirer(idx); } catch (e) { /* ignoré */ } }
    idx = -1; J.fruit = null; decor = null; monde = null; mode = null;
  };

  function apparaitre() {
    const b = decor.bornes || { x0: -2, x1: 2, z0: -1, z1: 2 };
    // un peu devant le nid, côté caméra, à la portée de la créature
    const x = clamp((Math.random() < .5 ? -1 : 1) * (.5 + Math.random() * .7), b.x0 + .4, b.x1 - .4), z = clamp(1.0 + Math.random() * .6, b.z0 + .3, b.z1 - .3);
    const type = TYPES[Math.floor(Math.random() * TYPES.length)];
    const y = sol(x, z);
    let i = -1;
    try { i = decor.fruits.ajouter(type, x, y + RAYON * .5, z, ECHELLE); } catch (e) { i = -1; }
    if (i == null || i < 0) { attente = 3; return; }
    idx = i;
    J.fruit = { x, z, y, vx: 0, vz: 0, h: 0, vh: 0, rot: 0, type, tenu: null, mange: 0, lancer: 0, age: 0 };
    // il roule un peu vers le milieu : on voit qu'il est vivant
    J.fruit.vx = -Math.sign(x) * .5; J.fruit.vz = -.25;
    inviter(1.2);
  }

  // La créature la plus proche vient voir le fruit (si elle est libre et curieuse).
  function inviter(portee) {
    const f = J.fruit; if (!f || !monde) return;
    let meilleure = null, dmin = Infinity;
    for (const c of monde.creatures) {
      if (c._absent || c.dort || c._p || c._tenue > 0) continue;
      const d = Math.hypot(c.x - f.x, c.z - f.z);
      if (d < dmin) { dmin = d; meilleure = c; }
    }
    if (meilleure && dmin < (portee || 2.2) * 3 && RF.esprit) {
      meilleure.confianceEnfant = Math.max(meilleure.confianceEnfant || 0, .35);
      app(RF.esprit, 'toucher', meilleure, 'appel', { lieu: { x: f.x, z: f.z } });
    }
  }

  function retirerFruit() {
    if (mode === 'decor') { try { decor.fruits.retirer(decor.jouet.i); } catch (e) { /* ignoré */ } }
    else if (decor && decor.fruits && idx >= 0) { try { decor.fruits.retirer(idx); } catch (e) { /* ignoré */ } }
    idx = -1; J.fruit = null;
  }
  // Un nouveau fruit roule dans le refuge.
  function remettre() {
    if (mode === 'decor') {
      try { if (typeof decor.remettreJouet === 'function') decor.remettreJouet(); } catch (e) { /* ignoré */ }
      adopterJouet();
      if (J.fruit) { J.fruit.vx = -Math.sign(J.fruit.x || 1) * .5; J.fruit.vz = -.2; inviter(1.2); }
    } else apparaitre();
  }

  J.pas = function (dt) {
    if (!decor || !monde || monde.village !== 'refuge') return;
    dt = Math.min(dt, .1);
    tPas += dt;
    if (!J.fruit) {
      if (!decor.fruits) return;
      if ((attente -= dt) <= 0) { attente = 2; remettre(); }
      return;
    }
    const f = J.fruit, b = decor.bornes || { x0: -2.4, x1: 2.4, z0: -1.2, z1: 2.2 };
    f.age += dt;
    // doigt : le fruit suit le doigt (ressort), puis garde sa vitesse au relâchement
    if (f.tenu) {
      const k = 14; f.vx = (f.tenu.x - f.x) * k; f.vz = (f.tenu.z - f.z) * k;
      const v = Math.hypot(f.vx, f.vz), vmax = 5; if (v > vmax) { f.vx *= vmax / v; f.vz *= vmax / v; }
    } else { const fr = Math.exp(-1.7 * dt); f.vx *= fr; f.vz *= fr; if (Math.hypot(f.vx, f.vz) < .015) { f.vx = f.vz = 0; } }
    f.x += f.vx * dt; f.z += f.vz * dt;
    // bonds
    if (f.h > 0 || f.vh > 0) { f.vh -= 9 * dt; f.h = Math.max(0, f.h + f.vh * dt); if (f.h === 0) f.vh = f.vh < -1 ? -f.vh * .35 : 0; }
    // bords du refuge et obstacles (la vasque, la coupelle sont gérées à part)
    if (f.x < b.x0 + .2) { f.x = b.x0 + .2; f.vx = Math.abs(f.vx) * .6; } if (f.x > b.x1 - .2) { f.x = b.x1 - .2; f.vx = -Math.abs(f.vx) * .6; }
    if (f.z < b.z0 + .2) { f.z = b.z0 + .2; f.vz = Math.abs(f.vz) * .6; } if (f.z > b.z1 - .2) { f.z = b.z1 - .2; f.vz = -Math.abs(f.vz) * .6; }
    for (const o of decor.obstacles || []) {
      if (decor.bauge && o.x === decor.bauge.centre.x && o.z === decor.bauge.centre.z) continue;   // la coupelle accueille le fruit
      const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz), r = (o.r || .4) + .06;
      if (d < r && d > 1e-4) { f.x = o.x + dx / d * r; f.z = o.z + dz / d * r; const vn = f.vx * dx / d + f.vz * dz / d; if (vn < 0) { f.vx -= 1.6 * vn * dx / d; f.vz -= 1.6 * vn * dz / d; } }
    }
    f.y = sol(f.x, f.z);
    const v = Math.hypot(f.vx, f.vz);
    f.rot += v * dt / RAYON;
    if (v > .05) f.ry = Math.atan2(-f.vz, f.vx);
    // la coupelle : le fruit y tombe s'il ralentit au-dessus
    const ba = decor.bauge;
    if (ba && ba.centre && !f.tenu) {
      const d = Math.hypot(f.x - ba.centre.x, f.z - ba.centre.z);
      if (d < (ba.rayon || .45) * .9 && v < 1.4) { versBauge(); return; }
    }
    // les créatures : poussée, ou fruit mangé
    for (const c of monde.creatures) {
      if (c._absent || c.dort) continue;
      const d = Math.hypot(c.x - f.x, c.z - f.z), r = .22 * (c.taille || 1) + RAYON;
      if (d > r + .12) continue;
      if (c._tenue > 0 || f.tenu) continue;
      f.mange += dt;
      const faim = 1 - ((c.besoins && c.besoins.nourriture) || .7);
      if (f.mange > .55 && (faim > .18 || f.mange > 1.6)) { manger(c); return; }
      if (d < r && v < 1.2) {   // coup de museau : le fruit roule devant elle
        const dx = f.x - c.x, dz = f.z - c.z, n = Math.max(1e-3, Math.hypot(dx, dz));
        f.vx = dx / n * 1.5; f.vz = dz / n * 1.5; f.vh = 1.2; f.h = .001;
        if (RF.mouvement && Math.random() < .5) app(RF.mouvement, 'sauter', c, .08);
        f.mange = .1;
      }
    }
    if (f.mange > 0 && !monde.creatures.some((c) => !c._absent && Math.hypot(c.x - f.x, c.z - f.z) < .55)) f.mange = 0;
    // rappel : si personne ne s'y intéresse depuis un moment, une créature vient voir
    if (((f.rappel = (f.rappel || 0) + dt)) > 7) { f.rappel = 0; inviter(1.2); }
    placer();
  };

  function placer() {
    const f = J.fruit; if (!f) return;
    if (mode === 'decor') { try { decor.jouet.poser(f.x, f.z, f.ry || 0, f.rot); } catch (e) { /* ignoré */ } return; }
    if (idx < 0 || !decor.fruits) return;
    try { decor.fruits.placer(idx, f.x, f.y + RAYON * .5 + f.h, f.z, f.rot); } catch (e) { /* ignoré */ }
  }

  function manger(c) {
    const f = J.fruit; if (!f) return;
    app(RF.esprit, 'toucher', c, 'fruit', {});
    app(RF.interface && RF.interface.moteur, 'reflexe', c.id, 'mange', {});
    RF.emit('enfant:fruit', { acteurs: [c.id], lieu: { x: f.x, y: f.y, z: f.z }, mange: true });
    if (RF.mouvement) app(RF.mouvement, 'sauter', c, .1);
    retirerFruit(); attente = 5 + Math.random() * 3;
    if (RF.interface && RF.ui && RF.ui.vibrer) RF.ui.vibrer(8);
  }
  function versBauge() {
    const f = J.fruit; if (!f) return;
    try { if (decor.bauge && typeof decor.bauge.ajouter === 'function') decor.bauge.ajouter(f.type); } catch (e) { /* ignoré */ }
    if (monde.bauge) monde.bauge.fruits = Math.min(monde.bauge.capacite || 24, (monde.bauge.fruits || 0) + 1);
    RF.emit('enfant:fruit-bauge', { lieu: { x: f.x, y: f.y, z: f.z } });
    retirerFruit(); attente = 4;
    if (RF.ui && RF.ui.vibrer) RF.ui.vibrer(10);
  }

  // ------------------------------------------------------------------ toucher (appelé par rf-toucher.js)
  J.touche = function (x, y) {
    const f = J.fruit, s = S(); if (!f || !s || !s.moteur || f.mange > 1.4) return false;
    const e = app(s.moteur, 'versEcran', { x: f.x, y: f.y + RAYON * .5 + f.h, z: f.z });
    if (!e || !e.visible) return false;
    return Math.hypot(e.x - x, e.y - y) < 36;
  };
  function surSol(pt) {
    const s = S(); const ch = s && app(s.moteur, 'choisir', pt.x, pt.y);
    return ch && ch.sol ? ch.sol : null;
  }
  J.saisir = function (p, pt) {
    const f = J.fruit; if (!f) return;
    // on tient le fruit : un coup léger, il saute
    f.vh = 1.4; f.h = .001; f.lancer = 0;
    f.tenu = null;
    p.fruitDep = { x: f.x, z: f.z };
    const s = surSol(pt); if (s) p.sol0 = s;
    if (RF.ui && RF.ui.vibrer) RF.ui.vibrer(6);
  };
  J.glisser = function (p, pt) {
    const f = J.fruit; if (!f) return;
    const s = surSol(pt); if (!s) return;
    f.tenu = { x: s.x, z: s.z };
    if (!p.tenu) { p.tenu = true; f.h = Math.max(f.h, .06); }
  };
  J.lacher = function (p, annule) {
    const f = J.fruit; if (!f) return;
    if (f.tenu) { f.tenu = null; return; }               // il garde la vitesse du doigt
    if (!annule && !p.bouge) {                            // un petit coup : il roule de côté
      lateral = -lateral;
      f.vx = lateral * 1.5; f.vz = -.35 + Math.random() * .2; f.vh = 1.6; f.h = .001;
      if (RF.ui && RF.ui.vibrer) RF.ui.vibrer(8);
      inviter(1.2);
    }
  };
})();
