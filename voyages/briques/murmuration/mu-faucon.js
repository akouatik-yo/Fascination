/* La murmuration : le faucon qu'on voit, et les trous dans la nuée (autour de lui, autour du doigt).
   Le trou est fait à l'image (mu-soie.js) : la nuée et ses accompagnateurs se fendent, se tassent au bord, une bande
   sombre s'en va. La caméra se rapproche au piqué ; une seconde au ralenti quand il frappe. */
(function () {
  'use strict';
  const MU = window.MU;
  if (!MU) return;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k;
  const doux = (k) => { k = borne(k, 0, 1); return k * k * (3 - 2 * k); };
  const vers = (dt, tau) => 1 - Math.exp(-dt / tau);

  /* ────────── la silhouette : un pèlerin, ailes en faux ; en piqué, repliées ────────── */
  function dessin(pique) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.translate(256, 256);
    g.fillStyle = '#17101a';
    const moitie = () => {
      g.beginPath();
      g.moveTo(0, -150);
      if (pique) {
        g.bezierCurveTo(20, -146, 26, -112, 30, -84); g.bezierCurveTo(78, -52, 112, 6, 92, 128); g.bezierCurveTo(78, 64, 58, 34, 30, 30);
        g.bezierCurveTo(30, 66, 18, 92, 16, 110); g.lineTo(34, 186); g.quadraticCurveTo(14, 196, 0, 192);
      } else {
        g.bezierCurveTo(20, -146, 26, -112, 26, -82); g.bezierCurveTo(84, -92, 178, -54, 250, 46); g.bezierCurveTo(166, -2, 96, 8, 34, 26);
        g.bezierCurveTo(28, 62, 18, 86, 16, 104); g.lineTo(46, 176); g.quadraticCurveTo(22, 190, 0, 186);
      }
      g.closePath(); g.fill();
    };
    moitie(); g.scale(-1, 1); moitie();
    return c;
  }
  let oiseau = null, textures = null;
  function creer() {
    const T = MU.T;
    textures = [false, true].map((p) => new T.CanvasTexture(dessin(p)));
    const mat = new T.ShaderMaterial({
      uniforms: { map: { value: textures[0] }, fort: { value: 1 } }, transparent: true, depthWrite: false, side: 2,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform sampler2D map; uniform float fort; varying vec2 v; void main(){ vec4 c = texture2D(map, v); if (c.a < .02) discard; gl_FragColor = vec4(c.rgb, c.a*fort); }',
    });
    oiseau = new T.Mesh(new T.PlaneGeometry(1, 1), mat);
    oiseau.frustumCulled = false; oiseau.renderOrder = 4; oiseau.visible = false;
    MU.scene.add(oiseau);
  }

  /* ────────── l'attaque et les trous ────────── */
  const F = { x: 0, y: 0, z: 0 }, trous = [0, 1].map(() => ({ x: 0, y: 0, z: 0, H: 0, age: 9, ouvert: false }));
  let focus = 0, lent = 0, frappe = null, avant = [0, 0, 0], angle = 0, libre = null, dernier = 0;

  function trou(j, ouvre, x, y, z, H, dt) {
    const t = trous[j];
    if (ouvre) {
      if (t.H < 0.4 && !t.ouvert) { t.x = x; t.y = y; t.z = z; t.age = 0; }
      const k = vers(dt, 0.12);
      t.x += (x - t.x) * k; t.y += (y - t.y) * k; t.z += (z - t.z) * k;
    }
    if (t.ouvert && !ouvre) t.age = 0;
    t.ouvert = ouvre;
    t.H += ((ouvre ? H : 0) - t.H) * vers(dt, ouvre ? 0.28 : 0.9);
    t.age += dt;
    /* la bande : part du bord à l'ouverture et à la fermeture, puis toutes les 0,9 s tant que le trou tient */
    const a = ouvre ? t.age % 0.9 : t.age;
    MU.TROUS.trou[j].set(t.x, t.y, t.z, t.H);
    MU.TROUS.anneau[j].set(Math.max(t.H, 4) * 1.25 + a * 22, borne(1 - a / 1.1, 0, 1) * borne(ouvre ? t.H / 5 : 1.4 - t.age, 0, 1));
  }

  /* cadrage au piqué : la visée R glisse vers le faucon, le zoom monte */
  function cadrer(R, zoom) {
    const k = doux(focus) * 0.8;
    R[0] = lerp(R[0], F.x, k); R[1] = lerp(R[1], F.y - 4, k); R[2] = lerp(R[2], F.z, k);
    return zoom * lerp(1, 1.75, doux(focus));
  }

  MU.apresPas((dt) => {
    dt = Math.min(0.05, dt);
    if (!MU.TROUS) return;
    if (!oiseau) creer();
    const N = MU.nuee(), ici = MU.lieu === 'marais' || MU.lieu === 'plage';
    const revue = document.body.classList.contains('review');
    const f = N && N.fal, p = f && f.path;
    let attaque = false, voir = false;
    if (ici && !revue && f && (f.mode || p)) {
      const d = MU.temps - N.t;
      F.x = f.x + f.u * d; F.y = f.y + f.v * d; F.z = f.z + f.w * d;
      voir = !!p;
      if (p) {
        const q = (N.t - p.start) / p.duration;
        attaque = p.back ? N.t - p.start < 1.7 : q > 0.2;
        /* une seconde au ralenti quand il entre dans la nuée */
        if (!p.back && q > 0.72 && frappe !== p.start) { frappe = p.start; lent = 1.1; }
      }
    }
    lent = Math.max(0, lent - dt);
    MU.ralenti = lent > 0 ? lerp(1, 0.35, doux(Math.min(lent, 1.1 - lent) / 0.2)) : 1;

    /* le trou du faucon, puis celui du doigt (la plus forte des trouées en cours) */
    trou(0, attaque, F.x, F.y, F.z, MU.lieu === 'plage' ? 5 : 11, dt);
    let doigt = null;
    if (ici && !revue && N.forces) for (const g of N.forces) if (!g.end && g.strength > 20 && (!doigt || g.strength > doigt.strength)) doigt = g;
    if (doigt) trou(1, true, doigt.x, doigt.y, doigt.z, borne(doigt.radius * 0.75, 3, 12), dt);
    else trou(1, false, 0, 0, 0, 0, dt);

    /* la silhouette, tournée dans le sens de sa course vue à l'écran */
    const cam = MU.camera;
    oiseau.visible = voir;
    if (voir) {
      const V3 = MU.T.Vector3;
      const a = new V3(F.x, F.y, F.z).project(cam), b = new V3(F.x + f.u * 0.1, F.y + f.v * 0.1, F.z + f.w * 0.1).project(cam);
      const cap = Math.atan2(b.y - a.y, (b.x - a.x) * cam.aspect);
      angle += Math.atan2(Math.sin(cap - angle), Math.cos(cap - angle)) * vers(dt, 0.12);
      const pique = !p.back && (N.t - p.start) / p.duration > 0.3;
      oiseau.material.uniforms.map.value = textures[pique ? 1 : 0];
      oiseau.position.set(F.x, F.y, F.z);
      oiseau.quaternion.copy(cam.quaternion);
      oiseau.rotateZ(angle - Math.PI / 2);
      /* toujours lisible : un douzième de la hauteur de l'écran au moins */
      const haut = (2 * cam.position.distanceTo(oiseau.position) * Math.tan((cam.fov * Math.PI) / 360)) / cam.zoom;
      const taille = Math.max(1.4, haut * 0.17);
      const bat = pique ? 1 : 1 - 0.22 * Math.max(0, Math.sin(MU.temps * 16));
      oiseau.scale.set(taille * bat, taille, taille);
    }

    /* la caméra se rapproche, sauf en vol, ou si l'on tient la nuée du doigt */
    const veut = attaque && !doigt && MU.lieu === 'marais' && !(window.MUVol && MUVol.actif) && MU.suivi < 0;
    focus += ((veut ? 1 : 0) - focus) * vers(dt, veut ? 0.5 : 0.9);
    if (window.MUJournee && MUJournee.actif) { libre = null; return; }
    const S = window.MUVol && MUVol.etat().S;
    if (focus > 0.01 && MU.lieu === 'marais' && !S && !(window.MUVol && MUVol.actif) && !document.body.classList.contains('finj')) {
      if (!libre) { const c = cam.position, q = MU.cible(); libre = { p: [c.x, c.y, c.z], q: [q.x, q.y, q.z], r: [0, 0, 0] }; }
      libre.r[0] = libre.q[0]; libre.r[1] = libre.q[1]; libre.r[2] = libre.q[2];
      const z = cadrer(libre.r, 1);
      MU.vue(libre.p, libre.r, z);
    } else if (libre) {
      libre = null;
      if (!(window.MUVol && (MUVol.actif || MUVol.etat().S))) MU.vue();
    }
  });
  MU.ecouter('lieu', () => { focus = 0; lent = 0; libre = null; MU.ralenti = 1; });

  window.MUFaucon = { cadrer, etat: () => ({ F, focus, trous, ralenti: MU.ralenti }) };
})();
