/* Voyages — briques/raccord · la deuxième preuve : le microscope de la verrière. On touche l'oculaire, l'œil s'approche, le champ vivant s'ouvre.
   L'image vient du module : optique de briques/microcosmes (MCOPT), lames et nageurs de briques/paillasse (PC.sujets), dans le contexte de la pièce.
   Dans la pièce, les mesures de la vue (microscope-vue.json) disent où sont la lentille, l'œilleton, la lame sur la platine et les deux molettes peintes, qui tournent.
   MICROSCOPE.ouvrir(hote, { mesures, vue }) → promesse. */
(function (racine) {
  'use strict';
  const MR = racine.MR, MANOIR = racine.MANOIR, RACCORD = racine.RACCORD, M = racine.MICROSCOPE = {};
  const borne = MR.borne;
  /* six lames : [espèce, nom, éclairage (0 fond clair, 1 fond noir), objectif d'arrivée]. Les lames fixes sont des photographies étroites : seuls les objectifs forts y vont */
  const LAMES = [['paramecie', 'Paramécies', 1, 10], ['volvox', 'Volvox', 1, 10], ['tardigrade', 'Tardigrade', 0, 10], ['rotifere', 'Rotifères', 0, 10], ['oignon', 'Peau d’oignon', 0, 40], ['neurones', 'Neurones', 0, 40]];
  const FIXES = ['oignon', 'neurones'];
  /* les objectifs du microscope droit du module (ouverture numérique, décalage de foyer) ; champ = 20 mm / grossissement */
  const OBJ = [{ g: 4, ON: 0.10, off: 0, couleur: '#d6453a' }, { g: 10, ON: 0.25, off: 4, couleur: '#e8c640' }, { g: 40, ON: 0.65, off: -9, couleur: '#3f7fd6' }, { g: 100, ON: 1.25, off: 6, couleur: '#f3f3f0' }];
  const permis = (cle) => (FIXES.includes(cle) ? [2, 3] : [0, 1, 2]);
  const VS = 'uniform vec4 uQ;uniform vec2 uE;out vec2 vP;void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;vP=c*1.16;gl_Position=vec4((uQ.xy+c*uQ.z*1.16)/uE*2.-1.,0.,1.);}';
  const FS = `in vec2 vP;uniform sampler2D uImg,uViv;uniform float uCalque,uA,uLampe,uT,uNoir,uFlou;out vec4 o;
/* le flou de foyer : neuf lectures en étoile, pour que la molette se sente sur toutes les lames */
vec4 lire(sampler2D s,vec2 u){if(uFlou<.0004)return texture(s,u);vec4 x=texture(s,u);for(int i=0;i<12;i++){float a=float(i)*2.39996,k=sqrt((float(i)+.5)/12.)*uFlou;x+=texture(s,u+vec2(cos(a),sin(a))*k);}return x/13.;}
void main(){float r=length(vP),w=fwidth(r);vec2 u=vP*.5+.5;
float dans=1.-smoothstep(1.-w,1.+w,r);
/* un rien d'aberration au bord, comme à travers un vrai oculaire */
vec2 d=vP*smoothstep(.55,1.,r)*.0035;vec3 c=lire(uImg,u).rgb;c.r=mix(c.r,texture(uImg,u-d).r,step(uFlou,.0004));c.b=mix(c.b,texture(uImg,u+d).b,step(uFlou,.0004));
if(uCalque>.5){vec4 v=lire(uViv,u);vec3 k=v.a>.002?v.rgb/v.a:vec3(0.);
/* fond noir : les êtres ne sont vus que par la lumière qu'ils dévient, clairs sur la nuit, liserés de bleu */
if(uNoir>.5){k=clamp((k*3.2-.45)*1.1+.5,0.,1.);float l=dot(k,vec3(.3,.55,.15));c+=mix(vec3(.45,.75,1.),k,.55)*(.6+1.3*l)*v.a;}else c=mix(c,k*clamp(dot(c,vec3(.4))*1.25,0.,1.1),v.a);}
c*=uLampe*(1.-.55*smoothstep(.72,1.,r));
float lueur=exp(-max(r-1.,0.)*26.)*(1.-dans)*.55;vec3 or_=vec3(.62,.43,.17);float lis=smoothstep(.015+w,.015,abs(r-1.012));
vec3 x=c*dans+vec3(.20,.14,.07)*lueur+or_*lis*(.6+.4*max(0.,dot(normalize(vP+1e-4),vec2(-.6,.8))));
float a=max(dans,max(lis,lueur));o=vec4(x*uA,a*uA);}`;

  M.ouvrir = async (hote, o) => {
    const mes = o.mesures, K = mes.microscope, app = (p) => [p[0], p[2], -p[1]];   // Blender (x, y, z) → appareil
    const son = RACCORD.son ? RACCORD.son() : null;
    const S = { angle: [0, 0], lame: 0, obj: 1, dz: 0, cx: 0, cy: 0, scenes: {}, couleurs: {}, cadence: [], palier: 0 };
    let gl = null, opt = null, cible = null, tex = null, prog = null, pret = null;
    const calque = document.createElement('canvas'), ctx = calque.getContext('2d');
    const PH = () => racine.MCOPT.physique, champ = () => PH().champ_um(OBJ[S.obj].g, 20), pdc = () => PH().profondeurChamp(OBJ[S.obj].ON, 1);
    let champVu = 2000, sale = true, temps = 0, transit = 0, lent = 0;

    /* ---- les lames : celles du module, préparées une à une, sans rien bloquer d'un coup ---- */
    const sujet = (i) => { const [id] = LAMES[i]; return S.scenes[id] || (S.scenes[id] = racine.PC.sujets.creer('pret-droit-' + id, 'droit').then((s) => { s.cle = id; S.couleurs[id] = teinte(s); return s; })); };
    /* la couleur que la lame donne à la lumière de l'oculaire : la moyenne de son image, ravivée */
    const teinte = (s) => {
      const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d', { willReadFrequently: true });
      const vif = { paramecie: [0.55, 0.85, 1], volvox: [0.45, 1, 0.3], tardigrade: [1, 0.72, 0.36], rotifere: [0.4, 1, 0.85], oignon: [1, 0.5, 0.85], neurones: [1, 0.82, 0.4] }[s.cle];
      try { g.drawImage(s.niveaux[0].albedo, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data, m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) m[k] += d[i + k] / 64 / 255; const h = Math.max(...m, 0.01); return vif.map((v, k) => v * 0.8 + (m[k] / h) * 0.2); } catch (e) { return vif; }
    };
    const poser = async (i, garder) => {
      const s = await sujet(i); S.lame = i; S.s = s; S.posee = true;
      S.obj = OBJ.findIndex((ob) => ob.g === LAMES[i][3]);
      S.suivi = null; S.libre = false; S.cx = S.cy = 0; S.dz = (garder ? 0 : 1) * pdc() * 2.6; champVu = champ();
      opt.canvas.width = opt.canvas.height = cible.l; surCible(() => opt.opt.scene(s)); sale = true; roues(); plateau.marquer();
    };
    /* l'optique du module dessine dans la cible liée : on la lie pour elle */
    const surCible = (f) => { cible.viser(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(MR.vide); gl.useProgram(opt.prog); /* le module croit son programme resté en place */ f(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
    const reglages = () => {
      const s = S.s, ob = OBJ[S.obj], z0 = 8000 + ob.off + (s.z0_um || 0);
      const noir = LAMES[S.lame][2] === 1;
      return { type: 0, champ: champVu, z: z0 + S.dz, z0, ON: ob.ON, n: ob.g === 100 ? 1.515 : 1, ouv: 0.7, ch: 1, condH: 0.5, polRot: 0.2, rond: 1, lampe: 0.95, teinte: [0.93, 1, 1.04], huileManque: 0, poussiere: 0.28, fond: [0.95, 0.94, 0.9], mode: noir ? 1 : 0, cx: S.cx, cy: S.cy, relief: s.relief_um || 20, hdir: s.hdir != null ? s.hdir : -1, bire: 0.15, t: temps, modeNom: noir ? 'sombre' : 'clair' };
    };
    const vueCalque = (l, R) => ({ cx: S.cx, cy: S.cy, champ_um: R.champ, px_par_um: l / R.champ, z_um: R.z - R.z0, pdc_um: pdc(), ON: R.ON, mode: R.modeNom, appareil: 'droit', vitesse: 1, largeur_px: l, hauteur_px: l, t_s: temps });

    /* ---- l'expérience, au format de RACCORD.travers ---- */
    const experience = {
      async preparer() {
        gl = MR.gl; const source = racine.MC_GLSL.replace('uniform int uType, uMode, uDet;', 'uniform int uMode, uDet; const int uType = 0;').replace(/uniform vec4 uVieK;/, 'const vec4 uVieK = vec4(0.);').replace(/uniform vec2 uVieL;/, 'const vec2 uVieL = vec2(1., 0.);');
        /* le grand nuanceur de l'optique se compile à part ; le module le retrouvera tout fait (le cache du pilote, même source) */
        const vs = '#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}';
        const p = await RACCORD.compiler(gl, vs, source);
        const cote = MR.borne(Math.round(2 * RACCORD.champ(hote.clientWidth, hote.clientHeight).r * Math.min(1.5, racine.devicePixelRatio || 1)), 400, 800);
        const toile = { width: cote, height: cote, getContext: () => gl, addEventListener() {} };
        opt = { canvas: toile }; RACCORD.avecProgramme(gl, p, () => { opt.opt = racine.MCOPT.creer(toile); if (!opt.opt.ok) throw new Error('optique indisponible'); }); opt.prog = p;
        cible = MR.cible(cote, cote, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]);
        tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        prog = MR.programme('champ', VS, FS);
        await poser(S.lame);
        /* un premier dessin en cachette : le programme de l'optique est pris ici, et certains pilotes finissent de compiler */
        RACCORD.avecProgramme(gl, opt.prog, () => surCible(() => opt.opt.rendre(reglages())));
        pret = true;
        (async () => { for (let i = 0; i < LAMES.length; i++) { await new Promise((ok) => setTimeout(ok, 350)); await sujet(i).catch((e) => console.warn(e)); } })();
      },
      ouvrir() { sale = true; },
      fermer() {},
      pas(dt) {
        const s = S.s; if (!s) return; temps += dt;
        const but = champ(); if (Math.abs(Math.log(champVu / but)) > 0.004) { champVu = Math.exp(Math.log(champVu) + (Math.log(but) - Math.log(champVu)) * (1 - Math.exp(-dt * 9))); sale = true; transit = Math.min(1, Math.abs(Math.log(champVu / but))); } else if (champVu !== but) { champVu = but; transit = 0; sale = true; }
        /* aux forts objectifs, la platine suit d'elle-même le nageur le plus proche, jusqu'à ce que le doigt la pousse */
        if (s.vivants && OBJ[S.obj].g >= 40 && !S.libre && s.vivants.agents && s.vivants.agents.length) {
          if (!S.suivi) S.suivi = s.vivants.agents.reduce((a, b) => (Math.hypot(b.x - S.cx, b.y - S.cy) < Math.hypot(a.x - S.cx, a.y - S.cy) ? b : a));
          const k = 1 - Math.exp(-dt * 3.5), ax = S.suivi.x - S.cx, ay = S.suivi.y - S.cy; S.cx += ax * k; S.cy += ay * k; if (Math.abs(ax) + Math.abs(ay) > 0.5) sale = true;
        }
        const R = reglages(); R.lampe *= 1 - 0.6 * Math.min(1, transit);
        if (sale) { surCible(() => opt.opt.rendre(R)); sale = false; }
        if (s.vivants && s.calque) {
          const l = S.palier ? 420 : 640; if (calque.width !== l) calque.width = calque.height = l;
          const v = vueCalque(l, R); s.vivants.pas(dt, v); ctx.clearRect(0, 0, l, l); s.calque.dessiner(ctx, v);
          gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, calque); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        }
      },
      dessiner(c) {
        if (!S.s) return; const E = MANOIR.interne();
        prog.utiliser().f('uQ', c.x, c.y, c.r, 0).f('uE', E.L, E.H).f('uA', c.a).f('uLampe', 1).f('uCalque', S.s.vivants && S.s.calque ? 1 : 0).f('uNoir', LAMES[S.lame][2]).f('uFlou', Math.min(0.03, Math.max(0, Math.abs(S.dz) / pdc() - 0.25) * 0.0042)).tex('uImg', 0, cible.t).tex('uViv', 1, tex);
        gl.bindVertexArray(MR.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      couleur: () => (S.posee && S.couleurs[LAMES[S.lame][0]]) || null,
    };

    /* ---- la page : les molettes, le plateau de lames, le retour ---- */
    const el = (tag, cls, parent) => { const x = document.createElement(tag); if (cls) x.className = cls; if (parent) parent.append(x); return x; };
    const dedans = el('div', 'mi-dedans'), pose = el('div', 'mi-pose'), retour = el('button', 'mi-retour', dedans);
    retour.type = 'button'; retour.setAttribute('aria-label', 'Reculer'); retour.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    /* une molette de laiton moletée, dessinée une fois ; elle tourne avec le doigt */
    const laiton = (bague) => {
      const c = document.createElement('canvas'), n = 264, g = c.getContext('2d'), m = n / 2; c.width = c.height = n;
      const deg = g.createConicGradient ? g.createConicGradient(-2.2, m, m) : g.createLinearGradient(0, 0, n, n);
      for (const [p, col] of [[0, '#fff0bd'], [0.14, '#a9782c'], [0.33, '#5d3d12'], [0.52, '#d9ab55'], [0.62, '#ffe7a6'], [0.78, '#8a5d1d'], [1, '#fff0bd']]) deg.addColorStop(p, col);
      g.fillStyle = deg; g.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * 2 * Math.PI, r = m - (i % 2 ? 9 : 3); g.lineTo(m + r * Math.cos(a), m + r * Math.sin(a)); } g.fill();
      for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * Math.PI; g.strokeStyle = 'rgba(40,22,4,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(m + (m - 24) * Math.cos(a), m + (m - 24) * Math.sin(a)); g.lineTo(m + (m - 9) * Math.cos(a), m + (m - 9) * Math.sin(a)); g.stroke(); }
      for (const [r, col, w] of [[m - 27, 'rgba(45,25,5,.75)', 5], [m - 33, 'rgba(255,232,170,.6)', 3], [m * 0.46, 'rgba(45,25,5,.5)', 4]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(m, m, r, 0, 7); g.stroke(); }
      if (bague) bague(g, m); else { g.fillStyle = '#3a2408'; g.beginPath(); g.arc(m, m - m * 0.6, 7, 0, 7); g.fill(); g.fillStyle = '#ffeab0'; g.beginPath(); g.arc(m - 1.5, m - m * 0.6 - 1.5, 3, 0, 7); g.fill(); }
      return c;
    };
    const roue = (cls, nom, toile, surAngle, surLache) => {
      const b = el('div', 'mi-roue ' + cls, dedans); b.setAttribute('role', 'slider'); b.setAttribute('aria-label', nom); b.tabIndex = 0; b.append(toile);
      let p = null, angle = 0; const tourner = (da) => { angle += da; toile.style.transform = `rotate(${angle}rad)`; surAngle(da); };
      /* on la fait rouler en glissant de haut en bas, ou en tournant autour de son axe */
      b.addEventListener('pointerdown', (x) => { p = { id: x.pointerId, x: x.clientX, y: x.clientY }; b.setPointerCapture(x.pointerId); x.stopPropagation(); });
      b.addEventListener('pointermove', (x) => { if (!p || p.id !== x.pointerId) return; const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, a0 = Math.atan2(p.y - cy, p.x - cx), a1 = Math.atan2(x.clientY - cy, x.clientX - cx), d = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), dy = (x.clientY - p.y) / (r.height * 0.5), dx = (x.clientX - p.x) / (r.width * 0.5); tourner(Math.hypot(p.x - cx, p.y - cy) > r.width * 0.28 && Math.abs(d) > Math.abs(dy) * 0.5 ? d : (cls === 'droite' ? -dy : dy) + dx * 0.3); p.x = x.clientX; p.y = x.clientY; });
      const fin = () => { if (p && surLache) surLache(); p = null; }; b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin);
      b.addEventListener('keydown', (x) => { const k = { ArrowUp: -0.3, ArrowLeft: -0.3, ArrowDown: 0.3, ArrowRight: 0.3 }[x.key]; if (k) { tourner(k); if (surLache) surLache(); x.preventDefault(); } });
      return { b, tourner };
    };
    const net = roue('gauche', 'Mise au point', laiton(), (da) => { S.angle[0] += da; if (son) son.frotte(da); const p = pdc(); S.dz = borne(S.dz + da / (2 * Math.PI) * p * 14, -p * 12, p * 12); if (Math.abs(S.dz) < p * 0.18) S.dz *= 0.6; sale = true; });
    let tour = 0;
    const gros = roue('droite', 'Grossissement', laiton((g, m) => { for (let i = 0; i < 4; i++) { g.fillStyle = OBJ[i].couleur; const a = -Math.PI / 2 + (i - 1.5) * 1.55; g.beginPath(); g.arc(m + m * 0.6 * Math.cos(a), m + m * 0.6 * Math.sin(a), 11, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,22,4,.7)'; g.lineWidth = 3; g.stroke(); } }),
      (da) => { S.angle[1] += da; if (son) son.frotte(da); tour += da; if (Math.abs(tour) > 0.7) { const a = permis(LAMES[S.lame][0]), j = a[borne(a.indexOf(S.obj) + Math.sign(tour), 0, a.length - 1)]; tour = 0; if (j !== S.obj) { const r = S.dz / pdc(); S.obj = j; S.dz = r * pdc() * 0.8; S.suivi = null; S.libre = false; sale = true; roues(); if (son) son.clic(0.7); } } }, () => { tour = 0; });
    const etiq = el('output', 'mi-etiq', gros.b);
    function roues() { etiq.textContent = '×' + OBJ[S.obj].g; etiq.style.borderColor = OBJ[S.obj].couleur; }

    /* le plateau : six lames de verre ; la même chose dans la pièce (posé près de la platine) et dans l'oculaire (au bas) */
    const vignette = (cle) => {
      const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 96; c.height = 148;
      const verre = g.createLinearGradient(0, 0, 96, 148); verre.addColorStop(0, 'rgba(226,244,240,.92)'); verre.addColorStop(0.5, 'rgba(176,208,206,.74)'); verre.addColorStop(1, 'rgba(214,236,232,.9)');
      g.fillStyle = verre; g.beginPath(); g.roundRect(4, 3, 88, 142, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#efe6cd'; g.fillRect(10, 9, 76, 30);
      const dessin = (im, vivant) => { g.save(); g.filter = cle === 'neurones' ? 'brightness(1.75) contrast(1.9) sepia(.8) saturate(2.6)' : 'contrast(1.5) saturate(1.5)'; g.beginPath(); g.arc(48, 92, 35, 0, 7); g.clip(); if (vivant) { g.fillStyle = '#e4e2cd'; g.fillRect(0, 50, 96, 90); const k = 64 / Math.max(im.width, im.height); g.translate(48, 92); g.rotate(-0.6); g.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k); } else { const m = Math.min(im.width, im.height) * 0.42; g.drawImage(im, im.width / 2 - m / 2, im.height / 2 - m / 2, m, m, 13, 57, 70, 70); } g.restore(); g.strokeStyle = 'rgba(60,80,80,.65)'; g.lineWidth = 1.5; g.beginPath(); g.arc(48, 92, 35, 0, 7); g.stroke(); };
      const vivant = !FIXES.includes(cle), url = vivant ? 'images/vivants/vi-' + cle + '.webp' : 'images/lames/la-' + cle + '.webp';
      racine.MCIMAGES.charger(url).then((im) => dessin(im, vivant));
      return c;
    };
    const plateau = (() => {
      const fait = (parent, cls, surChoix) => { const p = el('div', 'mi-plateau ' + cls, parent); LAMES.forEach(([id, nom], i) => { const b = el('button', 'mi-lame', p); b.type = 'button'; b.title = nom; b.setAttribute('aria-label', nom); b.append(vignette(id)); b.onclick = (x) => { x.stopPropagation(); surChoix(i, b); }; }); return p; };
      const choisir = async (i) => { if (son) son.clic(); if (!pret) { S.lame = i; return; } await poser(i); };
      const a = fait(pose, 'piece', (i, b) => { envol(b); choisir(i); }), b = fait(dedans, 'champ', choisir);
      return { piece: a, marquer() { for (const p of [a, b]) [...p.children].forEach((c, i) => c.setAttribute('aria-pressed', i === S.lame && !!S.posee)); } };
    })();
    /* dans la pièce, la lame choisie vole jusqu'à la platine */
    const envol = (b) => {
      const E = MANOIR.interne(), r = b.getBoundingClientRect(), h = hote.getBoundingClientRect(); if (!E.C || !b.animate) return;
      const q = E.C.ecran(centre(K.lame.monde.map(app))), p = [q[0] * E.w, (1 - q[1]) * E.hh]; if (q[2] <= 0) return;
      const f = el('div', 'mi-envol', hote); f.append(b.firstChild.cloneNode()); f.firstChild.getContext('2d').drawImage(b.firstChild, 0, 0);
      const x0 = r.left - h.left, y0 = r.top - h.top;
      f.animate([{ transform: `translate(${x0}px,${y0}px) rotate(0) scale(1)`, opacity: 1 }, { transform: `translate(${(x0 + p[0]) / 2}px,${Math.min(y0, p[1]) - 60}px) rotate(45deg) scale(.8)`, opacity: 1 }, { transform: `translate(${p[0] - 20}px,${p[1] - 30}px) rotate(78deg) scale(.45)`, opacity: 0.2 }], { duration: 620, easing: 'ease-in-out' }).onfinish = () => f.remove();
    };
    const point = (E, u, v) => { const a = (u - 0.5) * 150 * MR.RAD, b = (0.5 - v) * 84 * MR.RAD, l = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], B = E.vue.B, q = [0, 1, 2].map((k) => B.d[k] * l[0] + B.h[k] * l[1] + B.f[k] * l[2]), s = E.C.ecran([E.C.o[0] + q[0] * 3, E.C.o[1] + q[1] * 3, E.C.o[2] + q[2] * 3]); return s[2] > 0 ? [s[0] * E.w, (1 - s[1]) * E.hh] : null; };

    /* ---- le microscope de la pièce : la lame posée sur la platine, la lumière sous elle, les deux molettes qui tournent ---- */
    const centre = (L) => L.reduce((s, p) => [s[0] + p[0] / L.length, s[1] + p[1] / L.length, s[2] + p[2] / L.length], [0, 0, 0]);
    const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    /* une face de molette : son centre et deux rayons à angle droit (les contours font le tour en points réguliers) */
    const face = (L) => { const P = L.map(app), c = centre(P); return { c, e1: moins(P[0], c), e2: moins(P[Math.round(P.length / 4)], c) }; };
    const faces = [face(K.macro.proche.monde), face(K.micro.proche.monde)], lameM = K.lame.monde.map(app), coupe = centre(K.coupe.monde.map(app));
    const VS_ROUE = `uniform mat4 uVP;uniform vec3 uC,u1,u2;out vec2 vL;void main(){float a=float(gl_VertexID-1)/48.*6.2831853;vL=gl_VertexID==0?vec2(0.):vec2(cos(a),sin(a));gl_Position=uVP*vec4(uC+u1*vL.x+u2*vL.y,1.);}`;
    const FS_ROUE = () => MR.PANO + `in vec2 vL;uniform sampler2D uPano;uniform mat3 uBase;uniform vec3 uC,u1,u2,uO;uniform float uAngle;out vec4 o;
void main(){float c=cos(uAngle),s=sin(uAngle);vec2 q=vec2(c*vL.x+s*vL.y,-s*vL.x+c*vL.y);vec3 p=uC+u1*q.x+u2*q.y;float a=1.-smoothstep(.93,1.,length(vL));o=vec4(texture(uPano,pano(p-uO,uBase)).rgb*a,a);}`;
    /* la lame de verre : quatre coins sur la platine, la préparation au milieu, cachée par ce qui passe devant elle */
    const VS_LAME = `uniform mat4 uVP;uniform vec3 uP[4];out vec2 vL;out vec3 vP;void main(){int i=gl_VertexID;vL=vec2(i==1||i==3?1.:0.,i>1?1.:0.);vP=uP[i==2?3:i==3?2:i];gl_Position=uVP*vec4(vP,1.);}`;
    const FS_LAME = () => MR.PANO + `in vec2 vL;in vec3 vP;uniform sampler2D uLoin;uniform mat3 uBase;uniform vec3 uO,uCouleur;out vec4 o;
void main(){vec3 r=vP-uO;if(texture(uLoin,pano(r,uBase)).r>1.035/length(r))discard;
vec2 d=(vL-.5)*vec2(3.2,1.25);float tache=1.-smoothstep(.36,.5,length(d));float bord=1.-smoothstep(0.,.07,min(min(vL.x,1.-vL.x),min(vL.y,1.-vL.y)*.4));
vec3 c=vec3(.20,.30,.31)*(.30+.25*vL.x)+vec3(.55,.68,.70)*bord*.6+uCouleur*tache*.75;float a=.30+.35*bord+.45*tache;o=vec4(c,a);}`;
    let pR = null, pLa = null;
    const dansLaPiece = (C, v) => {
      if (v.id !== mes.vue) return;
      const gl = MR.gl; if (!pR) { pR = MR.programme('molettes', VS_ROUE, FS_ROUE()); pLa = MR.programme('lame', VS_LAME, FS_LAME()); }
      gl.bindVertexArray(MR.vide);
      faces.forEach((f, i) => { if (Math.abs(S.angle[i]) < 0.01) return; pR.utiliser().m4('uVP', C.VP).v('uC', f.c).v('u1', f.e1).v('u2', f.e2).v('uO', v.pos).m3('uBase', v.b3).f('uAngle', S.angle[i]).tex('uPano', 0, v.pano); gl.drawArrays(gl.TRIANGLE_FAN, 0, 50); });
      const coul = experience.couleur(); if (!coul) return;
      pLa.utiliser().m4('uVP', C.VP).v('uO', v.pos).m3('uBase', v.b3).v('uCouleur', coul).tex('uLoin', 0, v.loin);
      const l = pLa.u('uP[0]'); if (l !== null) gl.uniform3fv(l, new Float32Array(lameM.flat()));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const T = RACCORD.travers({
      hote, vue: mes.vue, objet: { contour: K.oeilleton.image, lumiere: K.lentille.contour.image }, champ: [mes.champ, 9], experience,
      surEtat: (etat) => { dedans.classList.toggle('la', etat === 'dedans'); hote.classList.toggle('mi-entre', etat !== 'dehors'); },
    });
    let imN = 0, imT = 0;
    const avant = (dt) => {
      const E = MANOIR.interne(); if (!E || !E.C) return;
      const h = performance.now(); if (!imT || h - imT > 5000) { imT = h; imN = 0; } imN++; if (h - imT >= 2000) { S.cadence.push(Math.round(imN * 1000 / (h - imT))); if (S.cadence.length > 30) S.cadence.shift(); imT = h; imN = 0; }
      if (T.etat === 'dedans' && !navigator.webdriver && !S.palier) { lent = E.cadence > 46 ? lent + dt : Math.max(0, lent - dt); if (lent > 4) S.palier = 1; }
      T.avant(dt);
      if (son) son.lieu(T.etat === 'dedans');
      /* le plateau de la pièce tient à sa place sur la table */
      const ici = E.vue.id === mes.vue && !E.trans && T.etat === 'dehors', p = ici && point(E, ...mes.plateau);
      pose.classList.toggle('la', !!p);
      if (p) { const l = plateau.piece.offsetWidth, ht = plateau.piece.offsetHeight; /* en portrait, la table visible est trop étroite : le plateau se pose au bas de l'écran */
        const x = E.w < E.hh ? (E.w - l) / 2 : p[0] - l / 2, y = E.w < E.hh ? E.hh - ht - 66 : p[1] - ht / 2; pose.style.transform = `translate(${borne(x, 6, E.w - l - 6)}px,${borne(y, 6, E.hh - ht - 6)}px)`; }
    };

    /* de si près, le moindre mouvement de tête découvre des bords : on le coupe aux postes, on le calme devant les tables */
    const TETE = { 'usage-microscope': 0, 'usage-paillasse': 0, maladroits: 0.3, nenuphar: 0.3, buee: 0.3, gelee: 0.35, aimant: 0.35 };
    await MANOIR.ouvrir(hote, { scene: 'scenes/verriere', vue: o.vue || 'paillasse', titre: 'La grande verrière', calme: true, tete: (v) => (v in TETE ? TETE[v] : 1), champs: { [mes.vue]: mes.champ }, avant, dessiner: dansLaPiece, apres: (C) => T.apres(C), couvert: () => T.couvert() });
    const bSon = el('button', 'mi-son', hote); bSon.type = 'button'; bSon.setAttribute('aria-label', 'Son'); bSon.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="ondes" d="M16 9c1.500 1.500 1.500 4.500 0 6M18.500 6.500c3 3 3 8 0 11" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/></svg>';
    let voulu = true;
    const allume = (on) => { if (son) son.allumer(on); bSon.setAttribute('aria-pressed', on); };
    bSon.onclick = (x) => { x.stopPropagation(); voulu = !(son && son.actif); allume(voulu); };
    hote.addEventListener('pointerdown', (x) => { if (voulu && x.isTrusted && !bSon.contains(x.target) && son && !son.actif) allume(true); }, true);
    /* les autres expériences ne se jouent pas encore : les toucher, c'est s'en approcher */
    const VERS = { blob: 'gelee', ferrofluide: 'aimant', aquareve: 'aquareve', lois: 'lois', pendules: 'lois', maladroits: 'maladroits', paillasse: 'usage-paillasse' };
    hote.addEventListener('manoir-touche', (x) => { const v = VERS[x.detail.id]; if (v && T.etat === 'dehors') MANOIR.aller(v); });
    hote.append(pose, dedans); roues();
    MANOIR.interne().toile.addEventListener('webglcontextrestored', () => location.reload());   // le manoir se rouvre seul, pas l'optique

    /* ---- le doigt ---- */
    const toile = MANOIR.interne().toile; let touche = null;
    hote.addEventListener('pointerdown', (x) => { if (x.target === toile) touche = { id: x.pointerId, x: x.clientX, y: x.clientY }; }, true);
    hote.addEventListener('pointerup', (x) => { if (!touche || x.pointerId !== touche.id) return; const b = hote.getBoundingClientRect(); if (Math.hypot(x.clientX - touche.x, x.clientY - touche.y) < 10) T.toucher(x.clientX - b.left, x.clientY - b.top); touche = null; }, true);
    /* dans l'oculaire : le doigt pousse la lame ; un toucher hors du rond fait reculer */
    /* dans la pièce, on peut aussi tourner les deux molettes peintes */
    let molette = null;
    const surMolette = (x) => {
      const E = MANOIR.interne(); if (T.etat !== 'dehors' || !E.vue || E.vue.id !== mes.vue || !E.C) return -1;
      const b = hote.getBoundingClientRect(), px = x.clientX - b.left, py = x.clientY - b.top, ecr = (p) => { const q = E.C.ecran(p); return [q[0] * E.w, (1 - q[1]) * E.hh]; };
      for (let i = 0; i < 2; i++) { const c = ecr(faces[i].c), r = Math.max(24, ...K[i ? 'micro' : 'macro'].proche.monde.map((p) => { const q = ecr(app(p)); return Math.hypot(q[0] - c[0], q[1] - c[1]); })); if (Math.hypot(px - c[0], py - c[1]) < r * 1.15) return i; }
      return -1;
    };
    hote.addEventListener('pointerdown', (x) => { if (x.target !== toile || molette) return; const i = surMolette(x); if (i < 0) return; molette = { id: x.pointerId, i, y: x.clientY, x: x.clientX }; touche = null; x.stopPropagation(); toile.setPointerCapture(x.pointerId); }, true);
    hote.addEventListener('pointermove', (x) => { if (!molette || x.pointerId !== molette.id) return; x.stopPropagation(); (molette.i ? gros : net).tourner((x.clientY - molette.y + x.clientX - molette.x) / 45); molette.y = x.clientY; molette.x = x.clientX; }, true);
    const lacheM = (x) => { if (!molette || x.pointerId !== molette.id) return; x.stopPropagation(); molette = null; tour = 0; };
    hote.addEventListener('pointerup', lacheM, true); hote.addEventListener('pointercancel', lacheM, true);
    let pousse = null;
    const rond = (x) => { const E = MANOIR.interne(), b = hote.getBoundingClientRect(), R = RACCORD.champ(E.w, E.hh); return { r: R.r, d: Math.hypot(x.clientX - b.left - R.x, x.clientY - b.top - R.y) }; };
    dedans.addEventListener('pointerdown', (x) => { if (x.target !== dedans || pousse) return; const q = rond(x); pousse = { id: x.pointerId, x: x.clientX, y: x.clientY, x0: x.clientX, y0: x.clientY, dehors: q.d > q.r * 1.04, r: q.r }; dedans.setPointerCapture(x.pointerId); });
    dedans.addEventListener('pointermove', (x) => { if (!pousse || x.pointerId !== pousse.id || pousse.dehors) return; const k = champ() / (2 * pousse.r), lim = S.s.vivants ? 6000 : Math.max(60, S.s.niveaux[0].w_um * 0.5 - champ() * 0.5 + 120); S.cx = borne(S.cx - (x.clientX - pousse.x) * k, -lim, lim); S.cy = borne(S.cy - (x.clientY - pousse.y) * k, -lim, lim); S.libre = true; pousse.x = x.clientX; pousse.y = x.clientY; sale = true; });
    const lache = (x) => { if (!pousse || x.pointerId !== pousse.id) return; if (x.type === 'pointerup' && pousse.dehors && Math.hypot(x.clientX - pousse.x0, x.clientY - pousse.y0) < 10) T.sortir(); pousse = null; };
    dedans.addEventListener('pointerup', lache); dedans.addEventListener('pointercancel', lache);
    retour.onclick = () => T.sortir();
    racine.addEventListener('keydown', (x) => { if (x.key === 'Escape') T.sortir(); });
    racine.voyagesBack = () => T.sortir();
    M.S = S; M.T = T; M.experience = experience;
    return M;
  };
})(typeof window !== 'undefined' ? window : globalThis);
