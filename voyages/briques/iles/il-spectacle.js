/* Les Îles de la casserole · le spectacle « Le grand voyage des îles » (brique voyage).
   Il ne dessine aucun monde : il conduit les bancs (leurs départs, leurs réglages) et passe de l'un à l'autre derrière un
   voile de matière (lave, fissure, panache, écume), avec une légende qui dit l'échelle. */
(function (IL) {
  'use strict';
  const N = IL.noyau, D = N.doux;
  const RECOUVRE = 2.5;          // secondes de part et d'autre d'un changement de scène

  /* ── le voile de matière : k = 0 rien, 1 tout est couvert ── */
  const FS = `#version 300 es
precision highp float; uniform vec2 uRes; uniform float uK, uT, uType; out vec4 o;
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*br(p); p = mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
void main(){
  vec2 p = (gl_FragCoord.xy - .5*uRes) / min(uRes.x, uRes.y); float y = gl_FragCoord.y/uRes.y, t = uT;
  float a = 0.; vec3 c = vec3(0.);
  if (uType < .5) {            /* lave : elle monte et couvre, croûte sombre, fissures selon la chaleur */
    float n = fbm(p*2.3 + vec2(0., -t*.09)) ; float front = uK*1.75 - (y*.72 + n*.55);
    a = smoothstep(0., .07, front);
    vec2 q = p*4.2 + 1.6*vec2(fbm(p*2.+t*.05), fbm(p*2.+7.)) - vec2(0., t*.14);
    float fis = pow(1.-abs(2.*fbm(q)-1.), 7.);
    c = vec3(.055,.028,.024) * (.6+.9*fbm(q*2.7));
    c += vec3(1.5,.42,.05) * fis * (.55+.45*sin(t*1.3+n*9.)) + vec3(1.6,.75,.18) * exp(-front*11.) * step(0.,front);
  } else if (uType < 1.5) {    /* fissure : la roche s'ouvre */
    vec2 q = p + .22*vec2(fbm(p*3.), fbm(p*3.+5.));
    float l = abs(q.x*.92 + q.y*.38 + .34*(fbm(q*2.2+3.)-.5));
    float r = fbm(q*3.4);
    a = smoothstep(0., .08, uK*1.6 - (l*.8 + r*.55 - .12));
    float veine = pow(1.-abs(2.*fbm(q*5.+vec2(t*.03,0.))-1.), 9.);
    c = vec3(.07,.05,.045) * (.45 + 1.1*fbm(q*9.)) + vec3(1.5,.45,.06) * (exp(-l*(9.+14.*(1.-uK))) * (.8+.2*sin(t*2.+l*30.)) + veine*.35);
  } else if (uType < 2.5) {    /* panache : la vapeur monte et avale tout */
    vec2 q = p*1.9 + vec2(0., -t*.28);
    vec2 w = vec2(fbm(q), fbm(q+4.7)); float n = fbm(q*1.4 + 2.2*w);
    a = smoothstep(0., .45, uK*2.0 - (n*1.1 + y*.35));
    float lum = fbm(q*1.4 + 2.2*w + vec2(.0,.16)) - n;
    c = mix(vec3(.30,.27,.28), vec3(.93,.89,.85), clamp(.55 + lum*4.5 + (n-.5), 0., 1.));
    c += vec3(.55,.20,.04) * smoothstep(.7, -.1, y) * (1.-n);
  } else if (uType < 3.5) {    /* écume : l'eau passe en biais, avec sa dentelle */
    vec2 q = p*2.4 + vec2(t*.10, -t*.05);
    float n = fbm(q + fbm(q*1.7)); float front = uK*1.9 - ((p.x*.45 + .5 - p.y*.25) * .8 + n*.55);
    a = smoothstep(0., .1, front);
    float d = 1.-abs(2.*fbm(q*3.1 + vec2(fbm(q*2.+t*.1)*2.))-1.);
    c = mix(vec3(.012,.085,.13), vec3(.04,.30,.34), fbm(q*1.3));
    c = mix(c, vec3(.90,.95,.93), clamp(pow(abs(d),8.)*.8 + exp(-front*7.)*step(0.,front)*(.5+.6*br(q*19.)), 0., 1.));
  } else {                     /* la nuit */
    a = uK; c = vec3(.012,.016,.028);
  }
  if (uType < 3.5) a = max(a * smoothstep(0., .04, uK), smoothstep(.9, 1., uK));
  c = pow(clamp(c/(1.+c*.12),0.,1.), vec3(.82));
  o = vec4(c*a, a);
}`;
  const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0.,1.); }`;
  const MATIERES = { lave: 0, fissure: 1, panache: 2, ecume: 3, nuit: 4 };

  function voile(canvas, doux) {
    let gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false }), prog = null, U = {};
    if (gl) {
      const c = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
      prog = gl.createProgram(); gl.attachShader(prog, c(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, c(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    }
    /* l'état du programme ne se demande qu'au premier dessin : la carte a fini depuis longtemps (pret) */
    let lu = !gl;
    const lire = () => { lu = true; if (gl.isContextLost()) return;
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); prog = null; }
      else for (const n of ['uRes', 'uK', 'uT', 'uType']) U[n] = gl.getUniformLocation(prog, n); };
    return {
      canvas, pret: gl && window.VGL && window.VGL.apres ? window.VGL.apres(gl, 4000) : null,
      poser(k, type, t) {
        canvas.style.display = k > 0.002 ? '' : 'none';
        if (k <= 0.002) return;
        if (!lu) lire();
        /* sans carte graphique, ou mouvement réduit : un simple fondu au noir */
        if (!prog || gl.isContextLost()) { canvas.style.background = '#030408'; canvas.style.opacity = k; return; }
        const w = Math.round(canvas.clientWidth * 0.7), h = Math.round(canvas.clientHeight * 0.7);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.viewport(0, 0, w, h); gl.useProgram(prog);
        gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uK, k); gl.uniform1f(U.uT, t % 1000); gl.uniform1f(U.uType, doux ? MATIERES.nuit : MATIERES[type]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      detruire() { if (gl) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } }
    };
  }

  /* ── la trame ──
     Chaque partie : banc, matière d'entrée, durée (s), entrer(inst), jouer(inst, t, dire), legendes [[t, titre, échelle]]. */
  const regler = (i, k, v) => i.regler && i.regler(k, v);
  const unefois = (s, cle, fn) => { if (!s[cle]) { s[cle] = true; fn(); } };
  const PARTIES = [
    { id: 'naissance', acte: 'I', banc: 'ile', matiere: 'nuit', duree: 135,
      entrer(i) { i.appliquer('naissance'); },
      jouer(i, t, s) { if (t > 80) unefois(s, 'pres', () => regler(i, 'vue', 'pres')); if (t > 110) unefois(s, 'eau', () => regler(i, 'vue', 'eau')); },
      rattraper(i, t) { const reste = Math.min(t, 130) + 5 - (i.temps || 0); if (i.avancer && reste > 0) i.avancer(reste); },
      legendes: [[3, 'Une île naît', 'Quelques centaines de mètres · des mois résumés en une minute'], [50, 'La lave descend vers la mer', 'Une seconde ici : une demi-minute de coulée'], [112, 'La nuit, au ras de l’eau', 'La roche neuve fume']] },
    { id: 'dessous', acte: 'II', banc: 'ile', matiere: 'nuit', duree: 42, sansVoile: true,
      entrer(i) { regler(i, 'vue', 'plongee'); },
      jouer(i, t, s) { if (t > 18) unefois(s, 'coupe', () => regler(i, 'vue', 'coupe')); },
      legendes: [[2, 'On plonge sous l’île', 'Une dizaine de mètres sous la surface'], [20, 'L’île, coupée en deux', 'Les conduits mènent la roche fondue vers le haut']] },
    { id: 'terre', acte: 'II', banc: 'terre', matiere: 'fissure', duree: 86,
      entrer(i) { i.appliquer('ouverture'); regler(i, 'ouverture', 0); },
      jouer(i, t) { regler(i, 'ouverture', Math.round(72 * D(4, 30, t))); },
      rattraper(i, t) { regler(i, 'ouverture', Math.round(72 * D(4, 30, t))); },
      legendes: [[3, 'La Terre s’ouvre', '6 371 kilomètres jusqu’au centre'], [32, 'La roche est solide, et pourtant elle coule', 'Une seconde ici : des millions d’années'], [64, 'D’où vient la chaleur d’une île', 'De grandes colonnes montent du fond']] },
    { id: 'casserole', acte: 'III', banc: 'casserole', matiere: 'panache', duree: 96,
      entrer(i) { i.appliquer('ouverture'); regler(i, 'vue', 'table'); },
      jouer(i, t, s) { if (t > 56) unefois(s, 'coupe', () => regler(i, 'vue', 'coupe')); },
      legendes: [[3, 'La même chaleur, dans une casserole', 'Vingt centimètres · quelques secondes'], [28, 'L’étoile se laisse porter', 'L’eau chaude monte, s’étale, redescend'], [60, 'Le courant, coupé en deux', 'Ce qui met une seconde ici en met des millions sous nos pieds']] },
    { id: 'orgues', acte: 'IV', banc: 'orgues', matiere: 'fissure', duree: 72,
      /* la coulée se fend par le haut et par le bas, puis la mer la dégage */
      entrer(i) { i.appliquer('naissance'); regler(i, 'age', 0.06); },
      age: (t) => (t < 4 ? 0.06 : t < 36 ? 0.06 + 0.94 * D(4, 36, t) : 1 + D(38, 58, t)),
      jouer(i, t, s) {
        if (t <= 60) regler(i, 'age', +this.age(t).toFixed(3));
        else unefois(s, 'falaise', () => i.appliquer('falaise'));
      },
      rattraper(i, t) { this.jouer(i, t, {}); },
      legendes: [[3, 'La lave refroidit et se fend', 'Une coulée de 25 mètres · des années'], [24, 'Les fissures suivent le froid', 'Des colonnes d’un mètre et demi de large'], [40, 'La mer dégage la falaise', 'Des milliers d’années'], [58, 'Le palais des orgues', 'Des colonnes par milliers']] },
    { id: 'vieillir', acte: 'V', banc: 'temps', matiere: 'ecume', duree: 162,
      entrer(i) { i.appliquer('noire'); },
      age: (t) => (t < 18 ? 0 : t < 55 ? 0.75 * D(18, 55, t) : t < 95 ? 0.75 + 0.65 * D(60, 92, t) : 1.4 + 3.1 * D(98, 148, t)),
      jouer(i, t, s) {
        regler(i, 'age', +this.age(t).toFixed(3));
        if (t > 32) unefois(s, 'v1', () => regler(i, 'vue', 'vallee'));
        if (t > 62) unefois(s, 'v2', () => regler(i, 'vue', 'large'));
        if (t > 92) unefois(s, 'v3', () => regler(i, 'vue', 'lagon'));
        if (t > 112) unefois(s, 'v4', () => regler(i, 'vue', 'ciel'));
        if (t > 144) unefois(s, 'v5', () => regler(i, 'vue', 'lagon'));
        regler(i, 'heure', +(7.6 + 10 * D(20, 150, t)).toFixed(2));
      },
      rattraper(i, t) { this.jouer(i, t, {}); },
      legendes: [[3, 'Les éruptions se taisent', 'La même île : une dizaine de kilomètres'], [30, 'La pluie creuse des vallées', 'Des centaines de milliers d’années'], [66, 'La forêt gagne', 'La roche devient sol'], [96, 'L’île s’enfonce, le corail monte', 'Des millions d’années'], [146, 'Il ne reste qu’un anneau', 'Un lagon, et des oiseaux']] },
    { id: 'archipel', acte: 'VI', banc: 'archipel', matiere: 'lave', duree: 92,
      entrer(i) { i.appliquer('chaine'); if (i.survol) i.survol(0, 0); },
      jouer(i, t) { if (i.survol) i.survol(D(6, 52, t), D(40, 52, t)); },
      legendes: [[3, 'On s’élève', 'Des dizaines de kilomètres'], [30, 'D’autres îles, en file', 'La plus jeune au-dessus de la source, les vieilles au loin'], [56, 'Le chemin de la plaque', 'Quelques centimètres par an, pendant des millions d’années']],
      quitter(i) { if (i.survol) i.survol(null); } },
    { id: 'retour', acte: 'VI', banc: 'ile', matiere: 'nuit', duree: 30, finNoire: true,
      entrer(i) { i.appliquer('naissance'); regler(i, 'alim', 0); },       // la source se tait : la mer reste noire
      quitter(i) { i.appliquer('naissance'); },
      legendes: [[4, 'La mer noire', 'Quelque part, une autre île commence']] }
  ];

  let enCours = null, attente = null;
  function lancer(app, depuis, o) {
    o = o || {};
    if (enCours) return enCours;
    /* le premier monde se prépare d'abord (programmes, calculs) : celui qu'on regarde continue de vivre */
    const tete = PARTIES.find((p) => IL.bancs[p.banc]);
    if (!o.pret && !IL.synchrone && app.appreter && tete) {
      if (!attente) {
        const ici = app.banc(), v = voile(N.el('canvas', 'il-sp-voile'), app.reduit);
        attente = Promise.all([app.appreter(tete.banc, true), v.pret]).then(() => { attente = null; if (app.banc() === ici) lancer(app, depuis, Object.assign({}, o, { pret: v })); else v.detruire(); });
      }
      return null;
    }
    if (!window.VOYAGE || !window.ETATS) { app.toast('Le voyage n’est pas disponible ici.'); return null; }
    const parties = PARTIES.filter((p) => IL.bancs[p.banc]);
    const debuts = []; let total = 0; for (const p of parties) { debuts.push(total); total += p.duree; }
    const retourBanc = app.banc();
    const couche = N.el('div', 'il-spectacle'); couche.innerHTML = '<div class="il-sp-legende" aria-live="polite"><b></b><span></span></div>';
    document.body.appendChild(couche);
    const V1 = o.pret || voile(N.el('canvas', 'il-sp-voile'), app.reduit); couche.prepend(V1.canvas);
    const leg = couche.querySelector('.il-sp-legende'), lTitre = leg.querySelector('b'), lEchelle = leg.querySelector('span');
    let courant = -1, etat = {}, inst = null, montree = '', local = 0, V = null;

    function partie(i) {
      const p = parties[i];
      if (app.appreter && parties[i + 1]) app.appreter(parties[i + 1].banc);
      if (courant >= 0 && parties[courant].quitter && inst) { try { parties[courant].quitter(inst); } catch (e) { console.warn(e); } }
      courant = i; etat = {};
      try {
        app.ouvrir(p.banc); inst = app.instance();
        if (inst.pause) inst.pause(false);
        p.entrer && p.entrer(inst);
        if (p.id === 'vieillir' && inst.pause) inst.pause(true);
      } catch (e) { console.warn('scène impossible : ' + p.id, e); }
    }
    function dessus(t) {
      /* la partie voisine d'un changement : c'est la matière de celle qui arrive qui couvre */
      let k = 0, type = 'nuit';
      for (let i = 0; i < parties.length; i++) {
        if (parties[i].sansVoile) continue;
        const d = Math.abs(t - debuts[i]), v = D(0, 1, N.borne(1.2 - d / RECOUVRE, 0, 1));
        if (v > k) { k = v; type = parties[i].matiere; }
      }
      const fin = parties[parties.length - 1];
      if (fin.finNoire) { const v = D(total - 7, total - 0.5, t); if (v > k) { k = v; type = 'nuit'; } }
      return [k, type];
    }
    function legende(p) {
      let l = null; for (const x of p.legendes) if (local >= x[0] && local < x[0] + 11) l = x;
      const cle = l ? p.id + l[0] : '';
      if (cle !== montree) { montree = cle; if (l) { lTitre.textContent = l[1]; lEchelle.textContent = l[2]; } leg.classList.toggle('visible', !!l); }
    }

    /* l'horloge du spectacle est celle de la brique voyage : temps réel, à une demi-seconde par image au plus (donc juste
       dès deux images par seconde). Les légendes et les voiles se calent sur elle. */
    const options = {
      ecrin: app.E, nom: 'Le grand voyage des îles', boucle: false, vitesse: o.vitesse || 1,
      tableaux: () => parties.map((p) => ({ id: p.id, titre: '', etat: { p: p.id }, fondu: 0, maintien: p.duree, style: 'velours' })),
      appliquer(_, info) {
        if (enCours && enCours.fige) return;       // essais : porter(t) a la main
        const i = info.index, p = parties[i]; local = info.local;
        if (i !== courant) partie(i);
        const [k, type] = dessus(info.t);
        V1.poser(k, type, info.t);
        if (app.appreter && parties[i + 1] && local > p.duree - 14) app.appreter(parties[i + 1].banc, true);
        if (p.jouer && inst) { try { p.jouer(inst, local, etat); } catch (e) { console.warn(e); } }
        legende(p);
      },
      surFin() { fermer(); }
    };
    V = window.VOYAGE.creer(options);
    function fermer() {
      if (!enCours) return false;
      enCours = null; IL.spectacle.enCours = false;
      if (courant >= 0 && parties[courant].quitter && inst) { try { parties[courant].quitter(inst); } catch (e) { console.warn(e); } }
      V.detruire(); V1.detruire(); couche.remove();
      app.spectacle(false); app.ouvrir(retourBanc === 'ile' || !retourBanc ? 'ile' : retourBanc); app.E.reveiller();
      return true;
    }
    enCours = {
      fermer, voyage: V, parties: parties.map((p, i) => ({ id: p.id, acte: p.acte, debut: debuts[i], duree: p.duree })), total,
      get partie() { return courant; }, fige: false,
      /* essais : se placer à la seconde t et y laisser le monde rattraper son histoire */
      porter(t) {
        IL.synchrone = true;
        this.fige = true;
        let i = parties.length - 1; while (i > 0 && debuts[i] > t) i--;
        const p = parties[i]; local = t - debuts[i];
        if (i !== courant) {
          /* la partie « sous l'île » reprend l'île née juste avant */
          if (p.id === 'dessous' && courant !== i - 1) { partie(i - 1); parties[i - 1].rattraper(inst, 130); }
          partie(i);
        }
        if (p.rattraper) p.rattraper(inst, local); if (p.jouer) p.jouer(inst, local, etat);
        const [k, type] = dessus(t); V1.poser(k, type, t); legende(p);
      }
    };
    IL.spectacle.enCours = enCours;
    app.spectacle(true);
    V.demarrer(depuis || 0);
    return enCours;
  }
  IL.spectacle = { lancer, parties: PARTIES, enCours: false };
})(window.IL);
