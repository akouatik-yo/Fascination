/* Fracas · outils du moteur : hasard reproductible, quaternions, copies, trajectoires. Sans DOM. */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {};
  var O = FC._O = {};
  O.DT = 1 / 60;
  O.borne = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  O.RAD = Math.PI / 180;

  /* copie profonde de données simples et de tableaux typés (structuredClone manque aux vieux navigateurs) */
  O.copie = function copie(v) {
    if (v === null || typeof v !== 'object') return v;
    if (ArrayBuffer.isView(v)) return v.slice();
    if (Array.isArray(v)) { var t = new Array(v.length); for (var i = 0; i < v.length; i++) t[i] = copie(v[i]); return t; }
    var r = {}; for (var k in v) { var x = v[k]; r[k] = (x === null || typeof x !== 'object') ? x : copie(x); } return r;
  };

  /* rotation d'un vecteur par un quaternion ; résultat dans O.v (évite les allocations) */
  O.v = [0, 0, 0];
  O.tourne = function (q, x, y, z) {
    var tx = 2 * (q.qy * z - q.qz * y), ty = 2 * (q.qz * x - q.qx * z), tz = 2 * (q.qx * y - q.qy * x), v = O.v;
    v[0] = x + q.qw * tx + q.qy * tz - q.qz * ty; v[1] = y + q.qw * ty + q.qz * tx - q.qx * tz; v[2] = z + q.qw * tz + q.qx * ty - q.qy * tx; return v;
  };
  O.detourne = function (q, x, y, z) {
    var ax = -q.qx, ay = -q.qy, az = -q.qz, tx = 2 * (ay * z - az * y), ty = 2 * (az * x - ax * z), tz = 2 * (ax * y - ay * x), v = O.v;
    v[0] = x + q.qw * tx + ay * tz - az * ty; v[1] = y + q.qw * ty + az * tx - ax * tz; v[2] = z + q.qw * tz + ax * ty - ay * tx; return v;
  };
  O.local = function (o, x, y, z) { return O.detourne(o, x - o.x, y - o.y, z - o.z); };
  O.versMonde = function (o, x, y, z) { var v = O.tourne(o, x, y, z); v[0] += o.x; v[1] += o.y; v[2] += o.z; return v; };
  O.quat = function (rx, ry, rz) { // degrés, ordre Y · X · Z
    var a = (ry || 0) * O.RAD / 2, b = (rx || 0) * O.RAD / 2, c = (rz || 0) * O.RAD / 2;
    var cy = Math.cos(a), sy = Math.sin(a), cx = Math.cos(b), sx = Math.sin(b), cz = Math.cos(c), sz = Math.sin(c);
    // qy * qx
    var w = cy * cx, x = cy * sx, y = sy * cx, z = -sy * sx;
    return { x: x * cz + y * sz, y: y * cz - x * sz, z: z * cz + w * sz, w: w * cz - z * sz };
  };

  /* le canon : FC.CANON par défaut ; un niveau peut en changer des champs */
  FC.CANON = { cx: 0, cz: 11, r: 4, y: .85, tube: 1.3, plateauMax: 32, inclinaisonMin: -8, inclinaisonMax: 72, vMin: 5, vMax: 20, g: 9.81 };
  FC.bornes = { plateau: [-FC.CANON.plateauMax, FC.CANON.plateauMax], inclinaison: [FC.CANON.inclinaisonMin, FC.CANON.inclinaisonMax] };
  O.bouche = function (c, plateau, inclinaison) {
    var t = O.borne(plateau || 0, -c.plateauMax, c.plateauMax) * O.RAD, p = O.borne(inclinaison || 0, c.inclinaisonMin, c.inclinaisonMax) * O.RAD;
    var dx = Math.sin(t) * Math.cos(p), dy = Math.sin(p), dz = -Math.cos(t) * Math.cos(p);
    return { x: c.cx + c.r * Math.sin(t) + c.tube * dx, y: c.y + c.tube * dy, z: c.cz - c.r * Math.cos(t) + c.tube * dz, dx: dx, dy: dy, dz: dz };
  };
  /* la même intégration que Rapier : quatre sous-pas (poids puis position), et le freinage une fois à la fin du pas */
  O.trajectoire = function (c, reg, mun, n) {
    var b = O.bouche(c, reg.plateau, reg.inclinaison), v = c.vMin + (c.vMax - c.vMin) * O.borne(reg.puissance, 0, 1), dt = O.DT;
    var x = b.x, y = b.y, z = b.z, vx = b.dx * v, vy = b.dy * v, vz = b.dz * v, g = c.g * (1 - (mun && mun.portance || 0)), f = 1 / (1 + dt * (mun && mun.trainee || 0)), k, h = dt / 4, r = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) { r[i * 3] = x; r[i * 3 + 1] = y; r[i * 3 + 2] = z; for (k = 0; k < 4; k++) { vy -= g * h; x += vx * h; y += vy * h; z += vz * h; } vx *= f; vy *= f; vz *= f; }
    return r;
  };
  /* l'inverse : l'inclinaison qui fait passer par le point (null si hors de portée) */
  O.pointer = function (c, px, py, pz, puissance, haut, mun) {
    var plateau = Math.atan2(px - c.cx, c.cz - pz) / O.RAD; if (Math.abs(plateau) > c.plateauMax) return null;
    var but = Math.hypot(px - c.cx, c.cz - pz) - c.r, me = null, st = Math.sin(plateau * O.RAD), ct = Math.cos(plateau * O.RAD);
    function ecart(phi) { // hauteur du tir au-dessus du point, à la distance voulue
      var t = O.trajectoire(c, { plateau: plateau, inclinaison: phi, puissance: puissance }, mun, 420), ax = 0, ay = 0;
      for (var i = 0; i < 420; i++) { var d = (t[i * 3] - c.cx) * st + (c.cz - t[i * 3 + 2]) * ct - c.r; if (d >= but) { if (!i) return t[1] - py; var u = (but - ax) / Math.max(1e-6, d - ax); return ay + (t[i * 3 + 1] - ay) * u - py; } ax = d; ay = t[i * 3 + 1]; if (ay < -8) break; }
      return -99;
    }
    var pas = 1.5, pre = null, phi, e, trouve = [];
    for (phi = c.inclinaisonMin; phi <= c.inclinaisonMax + .01; phi += pas) { e = ecart(phi); if (pre !== null && pre * e <= 0 && (pre > -90 || e > -90)) { var a = phi - pas, b = phi, ea = pre; for (var k = 0; k < 14; k++) { me = (a + b) / 2; var em = ecart(me); if (em * ea > 0) { a = me; ea = em; } else b = me; } trouve.push((a + b) / 2); } pre = e; }
    if (!trouve.length) return null;
    return { plateau: +plateau.toFixed(2), inclinaison: +trouve[haut ? trouve.length - 1 : 0].toFixed(2), puissance: puissance };
  };
})();
