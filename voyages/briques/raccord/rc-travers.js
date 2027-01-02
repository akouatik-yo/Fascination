/* Voyages — briques/raccord (c) : « on traverse » (CONTRAT.md). Un objet d'une vue donne sur une autre image : l'oculaire, une carte, la longue-vue, l'écran d'une borne.
   Le geste : on touche l'objet, l'œil s'approche, un disque sombre part de l'objet et l'image de l'expérience y grandit ; au retour il se referme sur l'objet.
   RACCORD.travers({ hote, vue, objet: { contour: [[u, v]…] (ce qu'on touche), lumiere: [[u, v]…] (le bord de la lentille) }, champ: [de la vue, au plus près],
       experience: { preparer() → promesse, ouvrir(), fermer(), pas(dt), dessiner({ x, y, r }), couleur() → [r, v, b] | null }, surEtat(etat) })
     → { avant(dt), apres(C), couvert(), toucher(x, y) → true, entrer(), sortir(), etat, t }
   L'hôte passe avant, apres, couvert à MANOIR.ouvrir. Tout se compile et se charge en cachette dès que la vue est affichée. */
(function (racine) {
  'use strict';
  const MR = racine.MR, MANOIR = racine.MANOIR, RACCORD = racine.RACCORD = racine.RACCORD || {};
  const borne = MR.borne, doux = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mel = (a, b, t) => a + (b - a) * t;
  const LARGE = 150 * MR.RAD, HAUT = 84 * MR.RAD;

  const FS_VOILE = `uniform vec2 uC;uniform float uR,uBord,uA;out vec4 o;void main(){float d=length(gl_FragCoord.xy-uC);float a=(1.-smoothstep(uR-uBord,uR,d))*uA;vec3 c=vec3(.030,.018,.012)*(1.-.6*smoothstep(0.,uR,d));o=vec4(c*a,a);}`;
  /* le point de lumière dans la lentille : un reflet net et sa lueur */
  const FS_LUEUR = `uniform vec2 uC,uR;uniform float uAngle,uF,uT;uniform vec3 uCouleur;out vec4 o;void main(){vec2 p=gl_FragCoord.xy-uC;float c=cos(uAngle),s=sin(uAngle);p=vec2(p.x*c+p.y*s,-p.x*s+p.y*c);float d=length(p/uR);
float souffle=.86+.14*sin(uT*1.9);float coeur=exp(-d*d*2.2),halo=exp(-d*.9)*.34;vec2 q=(p-vec2(-uR.x*.28,uR.y*.25))/(uR*.22);float eclat=exp(-dot(q,q)*1.6);
vec3 x=(uCouleur*(coeur*1.05+halo)+vec3(1.,.97,.9)*eclat*.8)*uF*souffle;o=vec4(x,0.);}`;

  RACCORD.travers = (d) => {
    let etat = 'dehors', t = 0, tient = false, depart = null, pV = null, pL = null, C = null, mis = false, pris = false, dt_ = 1 / 30, temps = 0, doigt = null;
    const X = d.experience, T = {};
    const vie = RACCORD.vie({ preparer: () => X.preparer().then(() => { mis = true; }), delai: 120 });
    const dire = () => { if (d.surEtat) d.surEtat(etat); };
    const e = () => MANOIR.interne();
    /* un point du panorama de la vue → direction → point d'écran (points CSS) */
    const direction = (v, u, w) => { const a = (u - 0.5) * LARGE, b = (0.5 - w) * HAUT, l = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], B = v.B; return [0, 1, 2].map((k) => B.d[k] * l[0] + B.h[k] * l[1] + B.f[k] * l[2]); };
    const ecran = (u, w) => { const E = e(), q = direction(E.vue, u, w), p = C.ecran([C.o[0] + q[0] * 3, C.o[1] + q[1] * 3, C.o[2] + q[2] * 3]); return [p[0] * E.w, (1 - p[1]) * E.hh, p[2]]; };
    const objet = () => {
      const P = d.objet.contour.map(([u, w]) => ecran(u, w)), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
      const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2, l = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
      return { x, y, l, h, vu: P.every((p) => p[2] > 0) };
    };
    /* l'ellipse de la lentille à l'écran : centre et axes du contour projeté */
    const lentille = () => {
      const P = d.objet.lumiere.map(([u, w]) => ecran(u, w)), n = P.length; let x = 0, y = 0, a = 0, b = 0, c = 0; for (const p of P) { x += p[0] / n; y += p[1] / n; }
      for (const p of P) { const dx = p[0] - x, dy = y - p[1]; a += dx * dx / n; b += dy * dy / n; c += dx * dy / n; }
      const m = (a + b) / 2, q = Math.hypot((a - b) / 2, c);
      return { x, y, rx: Math.sqrt(2 * (m + q)), ry: Math.sqrt(2 * Math.max(0, m - q)), a: 0.5 * Math.atan2(2 * c, a - b) };
    };
    const milieu = () => d.objet.lumiere.reduce((s, [u, w]) => [s[0] + u / d.objet.lumiere.length, s[1] + w / d.objet.lumiere.length], [0, 0]);
    const ici = () => { const E = e(); return E && E.vue && E.vue.id === d.vue && !E.trans; };
    /* où viser : l'azimut et la hauteur de la lentille, comptés depuis le regard de la vue */
    const visee = () => { const v = e().vue, q = direction(v, ...milieu()), az = Math.atan2(q[0], -q[2]) - v.az, el = Math.asin(q[1]) - v.el; return [Math.atan2(Math.sin(az), Math.cos(az)) / MR.RAD, el / MR.RAD]; };
    const camera = (k) => {
      if (!depart) return;
      const [az, el] = visee(), R = MANOIR.reglages;
      R.force = k > 0 ? Math.exp(mel(Math.log(depart.champ), Math.log(d.champ[1]), k)) : 0;
      MANOIR.cadrer(); MANOIR.regarder(mel(depart.az, az, doux(0, 0.75, k)), mel(depart.el, el, doux(0, 0.75, k))); MANOIR.viserTout();
    };
    const entrer = () => {
      if (etat !== 'dehors' || !ici()) return false;
      vie.preparer(); const r = MANOIR.etat();
      depart = { az: r.az, el: r.el, champ: d.champ[0] }; etat = 'approche'; t = 0; dire(); return true;
    };
    const sortir = () => { if (etat !== 'dedans' && etat !== 'approche') return false; etat = 'retour'; tient = false; dire(); return true; };

    Object.defineProperties(T, { etat: { get: () => etat }, t: { get: () => t }, prete: { get: () => mis } });
    return Object.assign(T, {
      entrer, sortir,
      toucher(x, y) {
        if (etat !== 'dehors' || !C || !ici()) return false;
        const o = objet(); if (!o.vu || Math.abs(x - o.x) > Math.max(36, o.l * 0.9) || Math.abs(y - o.y) > Math.max(36, o.h * 0.9)) return false;
        return entrer();
      },
      couvert: () => etat === 'dedans',
      avant(dt) {
        const E = e(); if (!E || !E.C) return; C = E.C; dt_ = dt; temps += dt;
        if (ici() || etat !== 'dehors') vie.suivre(true); else vie.suivre(false);
        if (etat === 'approche' && vie.etat === 'ratee') sortir();
        if (etat === 'approche') {
          /* tant que l'image n'est pas prête, l'œil attend devant la lentille : la pièce reste là, jamais de noir */
          const vise = t + dt / 1.5; t = mis ? Math.min(1, vise) : Math.min(0.33, vise);
          camera(doux(0, 0.72, t));
          if (t >= 0.5 && !pris) { pris = true; X.ouvrir(); }
          if (t >= 1) { etat = 'dedans'; dire(); }
        } else if (etat === 'retour') {
          t = Math.max(0, t - dt / 1.1);
          camera(doux(0, 0.72, t));
          if (t <= 0) { etat = 'dehors'; if (pris) X.fermer(); pris = false; camera(0); depart = null; dire(); }
        }
        if (etat !== 'dehors' && pris) X.pas(dt);
      },
      apres(c) {
        const E = e(), gl = MR.gl; C = c; if (!pV) { pV = MR.programme('voile', null, FS_VOILE); pL = MR.programme('lueur', null, FS_LUEUR); }
        const surVue = ici() || etat !== 'dehors'; if (!surVue) return;
        const k = E.k, w = E.w, h = E.hh;
        gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
        if (etat !== 'dedans') {
          const coul = X.couleur() || [1, 0.83, 0.55], L = lentille();
          gl.blendFunc(gl.ONE, gl.ONE);
          pL.utiliser().f('uC', L.x * k, E.H - L.y * k).f('uR', Math.max(2.5, L.rx * 0.5) * k, Math.max(2, L.ry * 0.5) * k).f('uAngle', L.a).f('uF', 1 - doux(0.35, 0.6, t)).f('uT', temps).v('uCouleur', coul); MR.plein();
        }
        if (etat !== 'dehors') {
          const L = lentille(), grand = Math.hypot(w, h), R = RACCORD.champ(w, h);
          const a = doux(0.34, 0.9, t), q = doux(0.5, 1, t);
          const cx = mel(L.x, R.x, a), cy = mel(L.y, R.y, a), r = mel(Math.max(3, L.rx * 0.6), grand, a * a);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          if (t > 0.34) { pV.utiliser().f('uC', cx * k, E.H - cy * k).f('uR', r * k).f('uBord', Math.max(2, r * 0.18) * k).f('uA', doux(0.34, 0.46, t)); MR.plein(); }
          if (pris && q > 0) X.dessiner({ x: mel(L.x, R.x, doux(0.34, 0.8, t)) * k, y: E.H - mel(L.y, R.y, doux(0.34, 0.8, t)) * k, r: Math.max(4, R.r * q) * k, a: doux(0.5, 0.66, t) });
        }
        gl.disable(gl.BLEND);
      },
    });
  };
  /* la place du champ à l'écran (points CSS) : la même pour toute expérience où l'on entre */
  RACCORD.champ = (w, h) => (w >= h ? { x: w / 2, y: (h - 70) / 2 + 3, r: Math.min((h - 78) / 2, w / 2 - 170) } : { x: w / 2, y: h * 0.40, r: Math.min(w * 0.47, h * 0.3) });
})(typeof window !== 'undefined' ? window : globalThis);
