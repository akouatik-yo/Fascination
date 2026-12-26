/* La peau du ciel · le grand défouloir : des centaines de demi-bulles posées sur l'eau, qu'on écrase à dix doigts.
   BU.lieux.defouloir (contrat § 4) ; BU.defouloirSim(l, h, graine) : la simulation seule, sans dessin (essais dans Node).
   Unités : pixels CSS, y vers le bas, secondes.
   Dessin : le bain peint (une lecture), puis UNE passe instanciée (3 lectures par point : bain réfracté, table du film, ciel ; 2 au niveau bas). Chaque bulle est
   découpée par les axes radicaux de ses six voisines : cloisons plates, aucune superposition. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  BU.lieux = BU.lieux || {};
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const MAXI = 1000, VOIS = 6, SERRE = 0.86, ECLAT = 0.17;
  const hasard = (graine) => { let s = graine >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  function simulation(l, h, graine) {
    const rnd = hasard(graine || 7);
    const u = borne(Math.sqrt(l * h / 1024000), 0.66, 1.25), rMin = 14 * u, rMax = 56 * u, gros = 122 * u, mini = 7.5 * u, CASE = 84 * u;
    const S = { l, h, u, rMin, rMax, t: 0, liste: [], morts: [], doigts: new Map(), ralenti: false, surEclat: null, eclats: 0 };
    const nx = Math.ceil((l + 4 * CASE) / CASE), ny = Math.ceil((h + 4 * CASE) / CASE);
    const tete = new Int32Array(nx * ny), suite = new Int32Array(MAXI);
    /* quand chaque coin d'eau a été dérangé pour la dernière fois : rien ne renaît sous la main */
    const PAS = 32, gx = Math.ceil(l / PAS) + 1, gy = Math.ceil(h / PAS) + 1, derange = new Float32Array(gx * gy).fill(-99);
    const caseDe = (x, y) => borne((y / CASE | 0) + 2, 0, ny - 1) * nx + borne((x / CASE | 0) + 2, 0, nx - 1);
    const ranger = () => { tete.fill(-1); const L = S.liste; for (let i = 0; i < L.length; i++) { const c = caseDe(L[i].x, L[i].y); suite[i] = tete[c]; tete[c] = i; } };
    const autour = (x, y, portee, f) => {
      const x0 = borne(((x - portee) / CASE | 0) + 2 - (x - portee < 0 ? 1 : 0), 0, nx - 1), x1 = borne(((x + portee) / CASE | 0) + 2, 0, nx - 1);
      const y0 = borne(((y - portee) / CASE | 0) + 2 - (y - portee < 0 ? 1 : 0), 0, ny - 1), y1 = borne(((y + portee) / CASE | 0) + 2, 0, ny - 1);
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (let k = tete[j * nx + i]; k >= 0; k = suite[k]) f(S.liste[k], k);
    };
    /* surtout des moyennes ; des grappes de minuscules ; de loin en loin une deux fois plus grosse */
    const tirer = () => { const q = rnd(); if (q < 0.0025) return rMax * (1.45 + 0.5 * rnd()); if (q < 0.16) return mini * (1 + 0.6 * rnd()); return rMin * Math.pow(rMax / rMin, Math.pow(rnd(), 1.5)); };
    const naitre = (x, y, R, age) => ({ x, y, R, r: age >= 1 ? R : R * 0.15, age, vx: 0, vy: 0, p: 0, fx: 0, fy: 0, tr: 0, ph: rnd() * 6.283, g: rnd(), e: 170 + 420 * Math.pow(rnd(), 1.3), mort: false, v: new Float32Array(VOIS * 2) });

    /* remplissage initial */
    let aire = 0; const but = l * h * 1.34;
    const poser = (x, y, R) => { if (Math.hypot(Math.min(x, l - x), Math.min(y, h - y)) < 0.062 * Math.max(l, h * 1.6) + R * 0.5) return false; S.liste.push(naitre(x, y, R, 1)); aire += Math.PI * R * R; return true; };
    for (let n = 0, e = 0, veut = Math.max(3, Math.round(l * h / 250000)); n < veut && e < 200; e++) { const R = rMax * (1.55 + 0.45 * rnd()), x = (0.06 + 0.88 * rnd()) * l, y = (0.06 + 0.88 * rnd()) * h; if (S.liste.every((b) => Math.hypot(b.x - x, b.y - y) > b.R + R * 1.4) && poser(x, y, R)) n++; }
    for (let n = 0, veut = Math.round(l * h / 90000); n < veut; n++) { const cx = rnd() * l, cy = rnd() * h; for (let k = 0, m = 9 + (rnd() * 12 | 0); k < m; k++) { const a = rnd() * 6.283, d = 30 * u * Math.sqrt(rnd()); poser(cx + d * Math.cos(a), cy + d * Math.sin(a), mini * (1 + 0.7 * rnd())); } }
    while (aire < but && S.liste.length < MAXI - 60) { const R = tirer(); const x = rnd() * l, y = rnd() * h; if (Math.hypot(Math.min(x, l - x), Math.min(y, h - y)) < 0.062 * Math.max(l, h * 1.6)) continue; S.liste.push(naitre(x, y, R, 1)); aire += Math.PI * R * R * (1 - 0.0); }
    const cible = aire;

    const relacher = (dt) => {
      const L = S.liste; ranger();
      for (let i = 0; i < L.length; i++) {
        const a = L[i];
        autour(a.x, a.y, a.r + gros, (b, j) => {
          if (j <= i) return; const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, m = (a.r + b.r) * SERRE; if (d2 >= m * m) return;
          const d = Math.sqrt(d2) || 0.01, q = (m - d) / d * 0.22, wa = b.r * b.r / (a.r * a.r + b.r * b.r), wb = 1 - wa;
          a.x -= dx * q * wa; a.y -= dy * q * wa; b.x += dx * q * wb; b.y += dy * q * wb;
          a.vx -= dx * q * wa * 9; a.vy -= dy * q * wa * 9; b.vx += dx * q * wb * 9; b.vy += dy * q * wb * 9;
        });
        /* les coins de cuivre de la bassine restent libres */
        { const q = 0.058 * Math.max(l, h * 1.6), cx = a.x < l / 2 ? 0 : l, cy = a.y < h / 2 ? 0 : h, dx = a.x - cx, dy = a.y - cy, d = Math.hypot(dx, dy) || 1, m = q + a.r * 0.6; if (d < m) { a.x += dx / d * (m - d) * 0.5; a.y += dy / d * (m - d) * 0.5; } }
        const m = a.r * 0.45; if (a.x < m) a.x += (m - a.x) * 0.2; else if (a.x > l - m) a.x -= (a.x - l + m) * 0.2; if (a.y < m) a.y += (m - a.y) * 0.2; else if (a.y > h - m) a.y -= (a.y - h + m) * 0.2;
      }
    };
    /* les axes radicaux : pour chaque bulle, les six cloisons qui l'entament le plus ; m = normale × distance au centre */
    const note = new Float64Array(VOIS);
    const cloisons = () => {
      const L = S.liste; ranger();
      for (let i = 0; i < L.length; i++) {
        const a = L[i], v = a.v; v.fill(0); note.fill(9);
        autour(a.x, a.y, a.r + gros, (b) => {
          if (b === a || b.R < a.R * (a.R > rMax ? 0.85 : 0.66)) return; const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, s = a.r + b.r; if (d2 >= s * s || d2 < 1e-4) return;
          const d = Math.sqrt(d2), dist = Math.max((d2 + a.r * a.r - b.r * b.r) / (2 * d), a.r * 0.08), q = dist / a.r; if (q >= 1) return;
          let pire = 0; for (let k = 1; k < VOIS; k++) if (note[k] > note[pire]) pire = k;
          if (q < note[pire]) { note[pire] = q; v[pire * 2] = dx / d * dist; v[pire * 2 + 1] = dy / d * dist; }
        });
      }
    };
    for (let n = 0; n < 90; n++) { relacher(1 / 60); for (const b of S.liste) { b.vx = b.vy = 0; } }
    cloisons();

    const marquer = (x, y, r) => { for (let j = Math.max(0, (y - r) / PAS | 0); j <= Math.min(gy - 1, (y + r) / PAS | 0); j++) for (let i = Math.max(0, (x - r) / PAS | 0); i <= Math.min(gx - 1, (x + r) / PAS | 0); i++) derange[j * gx + i] = S.t; };
    let trie = false;
    const eclater = S.eclater = (b, hx, hy) => {
      if (b.mort) return false; b.mort = true; S.eclats++;
      if (S.morts.length >= 220) S.morts.shift();
      S.morts.push({ x: b.x, y: b.y, R: b.r, a: 0.001, hx: borne((hx - b.x) / b.r, -0.8, 0.8), hy: borne((hy - b.y) / b.r, -0.8, 0.8), g: b.g, e: b.e });
      marquer(b.x, b.y, b.r + 24 * u);
      /* les voisines tressaillent et glissent vers le vide */
      autour(b.x, b.y, b.r + gros, (c) => {
        if (c === b || c.mort) return; const dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy) || 1, q = 1 - (d - c.r - b.r) / (b.r + 12 * u); if (q <= 0) return;
        const k = Math.min(1, q) * Math.min(70, 16 + b.r) * Math.min(1.6, b.r / c.r);
        c.vx += dx / d * k; c.vy += dy / d * k; c.tr = Math.min(1, c.tr + 0.5 * Math.min(1, q));
      });
      if (S.surEclat) S.surEclat(b);
      trie = true; return true;
    };
    const ramasser = () => { const L = S.liste; let n = 0; for (let i = 0; i < L.length; i++) if (!L[i].mort) L[n++] = L[i]; L.length = n; };

    /* tout ce que touche le segment (x0,y0)-(x1,y1) : brusque = crève tout de suite, sinon la pression monte */
    const ecraser = (x0, y0, x1, y1, brusque, pression) => {
      const sx = x1 - x0, sy = y1 - y0, s2 = sx * sx + sy * sy, n = Math.max(1, Math.ceil(Math.sqrt(s2) / (gros * 0.6))), vus = [];
      for (let k = 0; k <= n; k++) autour(x0 + sx * k / n, y0 + sy * k / n, gros * 1.15, (b) => { if (!b.mort && !vus.includes(b)) vus.push(b); });
      for (const b of vus) {
        const t = s2 > 0 ? borne(((b.x - x0) * sx + (b.y - y0) * sy) / s2, 0, 1) : 0, px = x0 + sx * t, py = y0 + sy * t, d = Math.hypot(b.x - px, b.y - py);
        if (d > b.r * 0.82 + 17 * u) continue;
        b.fx = borne((px - b.x) / b.r, -0.9, 0.9); b.fy = borne((py - b.y) / b.r, -0.9, 0.9);
        if (brusque || (pression > 0.5 && b.r < 27 * u && d < b.r + 6)) eclater(b, px, py); else if (pression > 0.5) { if (d < b.r + 6 && !b.condamne) { b.condamne = S.t + 0.035 + 0.07 * Math.min(1.4, b.r / rMax); b.p = 0.6; b.appui = S.t; } else b.p = Math.max(b.p, 0.3); } else { b.p += pression * (1 - 0.65 * b.r / (gros * 1.1)); b.appui = S.t; if (b.p >= 1) eclater(b, px, py); }
      }
      marquer(x1, y1, 46 * u);
    };
    S.doigt = (phase, d) => {
      let f = S.doigts.get(d.id);
      if (phase === 'pose') {
        f = { x: d.x, y: d.y, x0: d.x, y0: d.y, tenu: 0, front: 0 }; S.doigts.set(d.id, f); ranger();
        ecraser(d.x, d.y, d.x, d.y, false, 0.72);      /* les petites cèdent sur-le-champ, les grosses se creusent */
      } else if (phase === 'bouge') {
        if (!f) return; ranger(); const q = Math.hypot(d.x - f.x, d.y - f.y), vif = Math.hypot(d.vx || 0, d.vy || 0) > 0.12 || q > 7;
        ecraser(f.x, f.y, d.x, d.y, vif, 0.35); f.x = d.x; f.y = d.y;
        if (Math.hypot(d.x - f.x0, d.y - f.y0) > 16 * u) { f.tenu = 0; f.front = 0; f.x0 = d.x; f.y0 = d.y; }
      } else S.doigts.delete(d.id);
      ramasser();
    };
    S.lever = () => S.doigts.clear();

    S.pas = (dt) => {
      S.t += dt; const L = S.liste; ranger();
      for (const f of S.doigts.values()) {
        f.tenu += dt; ecraser(f.x, f.y, f.x, f.y, false, dt / 0.09);
        if (f.tenu > 0.55) {      /* la cascade : un front qui avance tant qu'on appuie */
          const v = (S.ralenti ? 55 : 230) * u; f.front = f.front ? f.front + v * dt : 34 * u; const R = f.front;
          for (const b of L) { if (b.mort) continue; const d = Math.hypot(b.x - f.x, b.y - f.y); if (d < R + (b.g - 0.5) * 26 * u) eclater(b, f.x, f.y); }
        }
      }
      for (const b of L) if (b.condamne) { b.p = Math.min(1, b.p + dt * 6); b.appui = S.t; if (S.t >= b.condamne) eclater(b, b.x + b.fx * b.r, b.y + b.fy * b.r); }
      ramasser();
      const lent = S.ralenti ? 0.3 : 1;
      for (let i = S.morts.length; i--;) if ((S.morts[i].a += dt * lent / ECLAT) >= 1) S.morts.splice(i, 1);
      for (const b of L) {
        if (b.age < 1) { b.age = Math.min(1, b.age + dt / 0.75); const x = b.age - 1; b.r = b.R * Math.max(0.15, 1 + x * x * ((1.9 + 1) * x + 1.9)); }
        if (b.appui !== S.t) b.p = Math.max(0, b.p - dt * 5);
        b.tr *= Math.exp(-dt * 4.5); b.ph += dt * (15 + 260 / b.r);
        /* un courant très lent : la mousse vit */
        b.vx += Math.sin(b.y * 0.011 + S.t * 0.23) * 2.2 * dt; b.vy += Math.cos(b.x * 0.009 - S.t * 0.19) * 2.2 * dt;
        const k = Math.exp(-dt * 5.5); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt;
      }
      relacher(dt);
      /* renaître derrière la main */
      let A = 0; for (const b of L) A += Math.PI * b.R * b.R;
      if (A < cible && L.length < Math.min(MAXI - 1, S.plein)) {
        let nes = 0;
        for (let e = 0; e < 70 && nes < 4; e++) {
          const x = rnd() * l, y = rnd() * h; if (S.t - derange[(y / PAS | 0) * gx + (x / PAS | 0)] < 0.7) continue;
          let sous = false; for (const f of S.doigts.values()) if (Math.hypot(f.x - x, f.y - y) < Math.max(100 * u, f.front + 50)) sous = true; if (sous) continue;
          let libre = gros; autour(x, y, gros * 1.3, (c) => { libre = Math.min(libre, (Math.hypot(c.x - x, c.y - y) - c.r * SERRE) / SERRE); });
          if (libre < mini || Math.hypot(Math.min(x, l - x), Math.min(y, h - y)) < 0.062 * Math.max(l, h * 1.6)) continue; const voulu = tirer(); if (libre < voulu * 0.45 && e < 45) continue;
          const b = naitre(x, y, borne(Math.min(voulu, libre * 1.35), mini, gros), 0); suite[L.length] = tete[caseDe(x, y)]; tete[caseDe(x, y)] = L.length; L.push(b); nes++; trie = true;
        }
      }
      if (trie) { L.sort((a, b) => b.R - a.R); trie = false; }
      cloisons();
    };
    S.liste.sort((a, b) => b.R - a.R); S.plein = Math.round(S.liste.length * 1.1);
    return S;
  }
  BU.defouloirSim = simulation;
  if (typeof module !== 'undefined' && module.exports) module.exports = simulation;
  if (typeof document === 'undefined') return;

  /* ────────── le dessin ────────── */
  const F = 24, donnees = new Float32Array(F * (MAXI + 240));
  let S = null, gl = null, pFond = null, pMousse = null, vao = null, tampon = null, texBain = null, forme = 0.625, ciel = false, scenario = null, derniereVibre = 0;

  const COMMUN = `
vec3 versEcran(vec3 c){vec3 x=max(c-.62,0.);c=min(c,.62)+x/(1.+x/.38);return mix(12.92*c,1.055*pow(max(c,1e-5),vec3(.4166667))-.055,step(.0031308,c));}
uniform sampler2D uBain;uniform vec2 uEcran;uniform vec4 uCadre;
vec3 bain(vec2 p){return textureLod(uBain,(p/uEcran-.5)*uCadre.xy+.5,0.).rgb;}`;

  const VS = `
layout(location=0) in vec4 aC;layout(location=1) in vec4 aD;layout(location=2) in vec4 aE;layout(location=3) in vec4 aV0;layout(location=4) in vec4 aV1;layout(location=5) in vec4 aV2;
uniform vec2 uEcran;
out vec2 vQ;flat out vec4 fC,fD,fE,fV0,fV1,fV2;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float g=aE.x>0.?2.25:1.12;vec2 d=q*(aC.z*g+2.);vQ=d;fC=aC;fD=aD;fE=aE;fV0=aV0;fV1=aV1;fV2=aV2;
vec2 p=aC.xy+d;gl_Position=vec4(p.x/uEcran.x*2.-1.,1.-p.y/uEcran.y*2.,0.,1.);}`;

  const FS = () => `${BU.film.GLSL}${COMMUN}
in vec2 vQ;flat in vec4 fC,fD,fE,fV0,fV1,fV2;out vec4 o;uniform float uT,uPx,uBas;
float cloison(vec2 p,vec2 m,float d){float l=length(m);return l>0.?min(d,l-dot(p,m)/l):d;}
/* ce que le film renvoie : une lecture de la table, une du ciel (aucune du ciel au niveau bas) */
vec3 lumiere(vec3 n,float e,float flou){float nz=max(n.z,.02);
  vec3 r=vec3(2.*nz*n.x,abs(2.*nz*nz-1.)*.9+.02,2.*nz*n.y);      /* la tablette est à plat : le haut de l'écran regarde la fenêtre */
  vec3 env=vec3(.75,.80,.82);if(uBas<.5){env=min(cielNet(normalize(r),flou),vec3(14.));env=env/(1.+env*.32)+vec3(.12,.18,.22);}
  return reflectance(e,nz)*env;}
/* une fenêtre à carreaux courbée par la calotte : un secteur d'anneau, toujours en haut à gauche, comme le soleil du bain */
float secteur(vec2 s,float axe,float r0,float r1,float ouv,float flou,out vec2 q){
  q=vec2(length(s),atan(s.y,s.x)-axe);
  return smoothstep(r0-flou,r0+flou,q.x)*smoothstep(r1+flou,r1-flou,q.x)*smoothstep(ouv+flou*1.6,ouv-flou*1.6,abs(q.y));}
void main(){
  float R=fC.z,px=uPx;vec2 p=vQ;
  if(fE.x>0.){                                   /* éclat : le film se retire en ourlet, des perles d'eau giclent */
    float a=fE.x,r=length(p);vec2 trou=fE.yz*R;float dt=length(p-trou),front=R*(2.1*sqrt(a));
    float reste=clamp((dt-front)/px+.5,0.,1.)*clamp((R-r)/px+.5,0.,1.);
    float ourlet=exp(-pow((dt-front)/(1.1+R*.035),2.))*clamp((R*1.03-r)/px,0.,1.)*(1.-a);
    float ang=atan(p.y,p.x),sec=floor((ang+3.14159)*1.75+fC.w*7.),h=fract(sin(sec*91.7+fC.w*311.)*43758.5);
    float am=(sec+.3+.4*h-fC.w*7.)/1.75-3.14159;vec2 gp=vec2(cos(am),sin(am))*R*(.85+(.45+.75*h)*(1.-(1.-a)*(1.-a)));
    float perle=clamp((1.+min(R*(.03+.045*h),3.2)*(1.-a)-length(p-gp))/px+.5,0.,1.)*(1.-a*a);
    float nz=sqrt(max(1.-r*r/(R*R),.04));vec3 n=vec3(p.x/R,-p.y/R,nz);
    vec3 F=lumiere(n,fD.w,.02);vec3 L=mix(vec3(dot(F,vec3(.2126,.7152,.0722))),F,.6)*.8*reste*(1.-a)+vec3(.80,.80,.74)*(ourlet*.4+perle*.6);
    float al=clamp(max(max(reste*.25*(1.-a),ourlet*.8),perle),0.,1.);
    o=vec4(versEcran(bain(fC.xy+p)*(1.-al*.2)+L),al>.004?max(al,reste*(1.-a)*.55):0.);return;}
  /* le tremblement et le creux */
  float tr=fD.z;vec2 ax=vec2(cos(fC.w*6.28),sin(fC.w*6.28));float ov=tr*.11*sin(fE.w);
  vec2 q=p-ax*dot(p,ax)*ov+vec2(-ax.y,ax.x)*dot(p,vec2(-ax.y,ax.x))*ov;
  float r=length(q),d=R-r;
  d=cloison(p,fV0.xy,d);d=cloison(p,fV0.zw,d);d=cloison(p,fV1.xy,d);d=cloison(p,fV1.zw,d);d=cloison(p,fV2.xy,d);float bordRond=R-r;d=cloison(p,fV2.zw,d);
  float cov=clamp(d/px+.85,0.,1.);if(cov<=0.){
    float om=R>0.?clamp(1.+d/(3.+R*.12),0.,1.):0.;om*=step(bordRond,0.)*.28;if(om<=0.)discard;o=vec4(versEcran(bain(fC.xy+p)*.45),om);return;}
  vec2 s=q/R;float s2=min(dot(s,s),1.);
  float z=sqrt(max(1.-.93*s2,0.));vec2 pente=s*.965;
  float pr=fD.y;vec2 f=s-fE.yz;float w=exp(-dot(f,f)*5.5)*pr;          /* le doigt creuse */
  pente-=f*w*3.4;float anneau=pr*exp(-pow((length(f)-.52)*5.,2.));pente+=normalize(f+1e-4)*anneau*.55;
  vec3 n=normalize(vec3(pente.x,-pente.y,z));
  /* matière : des volutes rares qui tournent lentement, franches dans les grandes */
  float g=fC.w*40.;vec2 m=s*1.7+vec2(sin(s.y*3.1+g+uT*.31),cos(s.x*2.7-g*1.7-uT*.23))*.85;
  float vol=sin(m.x*1.9+g)+sin(m.y*2.3-g*.7+sin(m.x*1.7))*.8;
  float grande=smoothstep(15.,52.,R);
  float raie=sin(m.x*4.6+m.y*2.4+vol*2.6+g);
  float e=fD.w+190.*s2+(80.*vol+75.*raie)*grande-150.*w;
  vec3 dessous=bain(fC.xy+p-s*R*.18*(1.-z*.6)-f*w*R*.22);
  /* le film est presque transparent : on voit l'eau, plus claire au milieu, et la tache de lumière que la calotte y concentre */
  vec2 k=s-vec2(.30,.34);float milieu=(1.-s2)*(1.-s2),caus=exp(-dot(k,k)*9.);
  vec3 c=dessous*(1.05+.65*milieu+.6*caus-.2*s2)+vec3(.002,.016,.017)*milieu+vec3(.005,.030,.025)*caus;
  vec3 film=lumiere(n,e,1.6/R);float y=dot(film,vec3(.2126,.7152,.0722));
  vec3 vif=max(mix(vec3(y),film,1.75),0.)*vec3(1.22,.98,.86),gris=y*vec3(.86,.96,1.04);
  float volute=smoothstep(-.05,1.45,vol)*grande*(1.-smoothstep(.6,.93,s2))*smoothstep(.02,.35,s2)*(.55+.45*raie);
  float bord=smoothstep(.76,.99,s2);                    /* un pourtour fin et pâle ; la couleur n'y prend que sur un arc */
  float arc=smoothstep(.35,.95,dot(s,vec2(cos(fC.w*43.),sin(fC.w*43.)))/max(sqrt(s2),.01));
  c+=gris*(.08+.12*s2)+vec3(.006,.011,.013)*(.3+2.*s2*s2)+vif*volute*(4.5+2.5*grande)+mix(gris*.9,vif*2.3,arc)*bord;
  /* la fenêtre peinte dore vraiment celles qui la couvrent */
  float chaud=max(dessous.r-dessous.b*1.15,0.);
  c+=vec3(1.5,.95,.25)*chaud*(.25+.9*bord+1.2*volute+.5*caus);
  /* reflets : la fenêtre, toujours du même côté ; un simple point sur les petites ; pas sur toutes */
  float tirage=fract(fC.w*13.7),force=.16+.62*fract(fC.w*7.3)*fract(fC.w*7.3);vec2 sd=s-f*w*.5;
  if(R>19.){
    if(tirage>.22){vec2 h;float flou=max(1.6*px/R,.038);float vit=secteur(sd,-2.356,.47,.79,.40,flou,h);
      vit*=smoothstep(.006,.006+flou*1.5,abs(h.x-.63))*smoothstep(.010,.010+flou*2.6,abs(abs(h.y)-.135));
      c+=vec3(1.,.73,.34)*vit*force*.85*(.75+.25*smoothstep(.45,.8,h.x));
      vec2 h2;c+=vec3(.55,.72,.60)*secteur(sd,.785,.62,.77,.30,.06,h2)*force*.13;}
  }else if(tirage>.45){vec2 j=sd+vec2(.42,.45);c+=vec3(1.,.76,.40)*exp(-dot(j,j)*120.)*force*1.2;}
  /* ménisque : là où deux parois se touchent, l'eau accroche un peu de lumière ; jamais un fil */
  float lm=1.+R*.02,men=exp(-max(d,0.)/lm),jour=.55+.45*dot(normalize(p+1e-4),vec2(-.55,-.83));
  float bas=step(bordRond,d+.01);
  c=mix(c,c*.45,men*(1.-bas)*.55);
  c+=mix(vec3(.30,.50,.52),vec3(.80,.66,.42),jour)*exp(-pow(max(d-.3,0.)/(.55+R*.006),2.))*(.008+.055*jour*jour+.035*bas);
  o=vec4(versEcran(c),cov);}`;

  const lieu = BU.lieux.defouloir = {
    images: { bain: 'images/bain.webp' },
    programmes() {
      gl = BU.gl; if (pMousse) return;
      pFond = BU.programme('défouloir fond', null, `in vec2 vUv;out vec4 o;${COMMUN}void main(){vec2 p=vec2(vUv.x,1.-vUv.y)*uEcran;o=vec4(versEcran(bain(p)*.92),1.);}`);
      pMousse = BU.programme('défouloir mousse', VS, FS());
    },
    async preparer() {
      gl = BU.gl;
      if (!ciel) { await BU.ciel(); ciel = true; }
      let im = BU.images.bain; if (!im) { await BU.images.charger({ bain: BU.src('images/bain.webp') }); im = BU.images.bain; }
      if (!texBain) { texBain = BU.images.texture(im); forme = im.naturalHeight / im.naturalWidth; }
      lieu.programmes();
      if (!vao) {
        vao = gl.createVertexArray(); tampon = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferData(gl.ARRAY_BUFFER, donnees.byteLength, gl.DYNAMIC_DRAW);
        for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, F * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
        gl.bindVertexArray(null);
      }
    },
    entrer() { lieu.ajuster(); },
    sortir() { if (S) S.lever(); },
    ajuster() {
      const l = BU.ecran.l, h = BU.ecran.h; if (S && S.l === l && S.h === h) return;
      const r = S && S.ralenti; S = simulation(l, h, 11); S.ralenti = !!r;
      S.surEclat = (b) => {
        BU.dire('eclat', { r: b.r / 20, x: borne(2 * b.x / S.l - 1, -1, 1), grande: false, mousse: true });
        const t = performance.now(); if (t - derniereVibre > 70 && BU.vibrations !== false && navigator.vibrate) { derniereVibre = t; try { if (localStorage.getItem('voyages.vibrations') !== 'non' && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(7); } catch (e) { /* vibreur absent */ } }
      };
    },
    get sim() { return S; },
    simuler(dt) {
      if (!S) return;
      if (scenario) scenario(dt);
      S.pas(dt);
    },
    dessiner(dt, tVrai) {
      lieu.ajuster();
      const k = BU.ecran.k || 1, l = Math.round(S.l * k), h = Math.round(S.h * k), a = S.h / S.l;
      const cadre = a > forme ? [forme / a, 1] : [1, a / forme];      /* le bain couvre l'écran */
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, l, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      pFond.utiliser().tex('uBain', 0, texBain).f('uEcran', S.l, S.h).f('uCadre', cadre[0], cadre[1], 0, 0); BU.plein();
      let n = 0;
      for (const b of S.liste) {
        if (n >= MAXI) break; const o = n++ * F;
        donnees[o] = b.x; donnees[o + 1] = b.y; donnees[o + 2] = b.r; donnees[o + 3] = b.g;
        donnees[o + 4] = 0; donnees[o + 5] = Math.min(1, b.p * 1.25); donnees[o + 6] = b.tr; donnees[o + 7] = b.e;
        donnees[o + 8] = 0; donnees[o + 9] = b.fx; donnees[o + 10] = b.fy; donnees[o + 11] = b.ph;
        donnees.set(b.v, o + 12);
      }
      for (const m of S.morts) {
        const o = n++ * F; donnees.fill(0, o, o + F);
        donnees[o] = m.x; donnees[o + 1] = m.y; donnees[o + 2] = m.R; donnees[o + 3] = m.g; donnees[o + 7] = m.e;
        donnees[o + 8] = m.a; donnees[o + 9] = m.hx; donnees[o + 10] = m.hy;
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      BU.film.gain = 1.3; pMousse.utiliser().tex('uBain', 0, texBain).f('uEcran', S.l, S.h).f('uCadre', cadre[0], cadre[1], 0, 0).f('uT', tVrai || S.t).f('uPx', 1 / k).f('uBas', BU.qualite && BU.qualite.niveau < 1 ? 1 : 0); BU.film.lier(pMousse, 1);
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferSubData(gl.ARRAY_BUFFER, 0, donnees, 0, n * F);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); gl.disable(gl.BLEND);
    },
    doigt(phase, d) {
      if (!S) return; if (phase === 'pose') scenario = null;
      S.doigt(phase, d);
    },
    /* pas de pince : les dix doigts écrasent */
    outils: [{
      id: 'ralenti', icone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/></svg>',
      action() { if (S) S.ralenti = !S.ralenti; }, actif: () => !!(S && S.ralenti)
    }],
    mesures: [
      { nom: 'défouloir : mousse au repos', faire() { scenario = null; if (S) S.lever(); } },
      { nom: 'défouloir : dix doigts', faire() {
        let t = 0; if (!S) return;
        for (let i = 0; i < 10; i++) S.doigt('pose', { id: 900 + i, x: (i + 0.5) / 10 * S.l, y: S.h / 2 });
        scenario = (dt) => { t += dt; for (let i = 0; i < 10; i++) S.doigt('bouge', { id: 900 + i, x: ((i + 0.5) / 10 + 0.05 * Math.sin(t * 2 + i)) * S.l, y: S.h * (0.5 + 0.42 * Math.sin(t * 3.1 + i * 1.7)), vx: 1, vy: 1 }); if (t > 8) { S.lever(); scenario = null; } };
      } }
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
