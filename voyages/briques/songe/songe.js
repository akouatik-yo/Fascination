/* Voyages — Songe : le rendu néon de tous les modules, onirique et un peu psychédélique, posé par-dessus leur image sans toucher à leur dessin.
   À charger AVANT les scripts du module. SONGE.creer({ module, toiles, regles }) puis S.ecrire(true). Contrat : CONTRAT.md */
(function (g) {
  'use strict';
  if (g.SONGE) return;
  const d = document, P = HTMLCanvasElement.prototype;

  /* ── 1. Savoir quand une toile vient d'être dessinée, et passer après le module à chaque image ── */
  const ctxDe = new WeakMap(), sales = new WeakSet(), vieuxCtx = P.getContext;
  P.getContext = function (type, o) { const c = vieuxCtx.call(this, type, o); if (c && !ctxDe.has(this)) { ctxDe.set(this, c); if (actif) guetter(this); } return c; };
  let actif = false;
  const TRACES = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer'];
  function guetter(t) { const c = ctxDe.get(t); if (!c || !c.drawArrays || c.__songe) return; c.__songe = true; sales.add(t); for (const n of TRACES) { const f = c[n]; if (f) c[n] = function () { sales.add(t); return f.apply(c, arguments); }; } }
  function relacher(t) { const c = ctxDe.get(t); if (!c || !c.__songe) return; for (const n of TRACES) delete c[n]; delete c.__songe; }

  const raf = g.requestAnimationFrame.bind(g), caf = g.cancelAnimationFrame.bind(g);
  let file = [], suivant = 1, prevu = 0, apres = null;
  const courir = (t) => { prevu = 0; const l = file; file = []; encours = l; for (const x of l) if (x.f) { try { x.f(t); } catch (e) { g.reportError ? g.reportError(e) : console.error(e); } } encours = null; if (apres) apres(t); if (file.length && !prevu) prevu = raf(courir); };
  let encours = null;
  g.requestAnimationFrame = (f) => { const x = { id: suivant++, f }; file.push(x); if (!prevu && !encours) prevu = raf(courir); return x.id; };
  g.cancelAnimationFrame = (id) => { for (const l of [file, encours]) if (l) for (const x of l) if (x.id === id) x.f = null; };

  /* ── 2. Les programmes ── */
  const VS = `#version 300 es
in vec2 p; out vec2 v; uniform vec4 uBoite; void main(){ v=p*.5+.5; gl_Position=vec4(uBoite.xy+v*uBoite.zw,0.,1.); }`;
  const T = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA,uB,uC,uD; uniform vec2 uPx; uniform float uT,uF,uAsp; uniform vec4 uR; uniform vec3 uC1,uC2,uC3; uniform vec3 uDoigt,uL;
float lu(vec3 c){return dot(c,vec3(.299,.587,.114));}
float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*br(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
vec2 rot(vec2 p){float e=.03;float a=fb(p+vec2(0,e))-fb(p-vec2(0,e)),b=fb(p+vec2(e,0))-fb(p-vec2(e,0));return vec2(a,-b)/(2.*e);}
vec3 vif(vec3 c,float s){float l=lu(c);return max(vec3(0),mix(vec3(l),c,s));}
vec3 trois(float t){t=fract(t)*3.;return t<1.?mix(uC1,uC2,smoothstep(0.,1.,t)):t<2.?mix(uC2,uC3,smoothstep(0.,1.,t-1.)):mix(uC3,uC1,smoothstep(0.,1.,t-2.));}
`;
  const FS = {
    copie: T + `void main(){o=texture(uA,v);}`,
    /* réduction en quatre prises, douce */
    moitie: T + `void main(){vec2 e=uPx;o=(texture(uA,v+e)+texture(uA,v-e)+texture(uA,v+vec2(e.x,-e.y))+texture(uA,v+vec2(-e.x,e.y)))*.25;}`,
    /* remontée : l'étage du dessous étalé + celui-ci */
    monte: T + `void main(){vec2 e=uPx;vec4 s=texture(uA,v)*4.;s+=(texture(uA,v+vec2(e.x,0))+texture(uA,v-vec2(e.x,0))+texture(uA,v+vec2(0,e.y))+texture(uA,v-vec2(0,e.y)))*2.;s+=texture(uA,v+e)+texture(uA,v-e)+texture(uA,v+vec2(e.x,-e.y))+texture(uA,v+vec2(-e.x,e.y));o=texture(uB,v)+s/16.*uF;}`,

    /* NÉON 1 : pente de l'image à deux échelles (r,g = direction, b = force relative, a = finesse) */
    pente: T + `vec3 s(vec2 q){return texture(uA,q).rgb;} vec3 m(vec2 q){return texture(uB,q).rgb;}
void main(){vec2 e=uPx*uR.z;vec3 a=s(v+vec2(-e.x,-e.y)),b=s(v+vec2(0,-e.y)),c=s(v+vec2(e.x,-e.y)),f=s(v+vec2(-e.x,0)),h=s(v+vec2(e.x,0)),i=s(v+vec2(-e.x,e.y)),j=s(v+vec2(0,e.y)),k=s(v+e);
vec3 gx=(c+2.*h+k)-(a+2.*f+i),gy=(i+2.*j+k)-(a+2.*b+c);vec2 E=uPx*uR.z*2.5;vec3 GX=(m(v+vec2(E.x,0))-m(v-vec2(E.x,0)))*3.,GY=(m(v+vec2(0,E.y))-m(v-vec2(0,E.y)))*3.;
gx=gx*.6+GX*.7;gy=gy*.6+GY*.7;vec3 n=gx*gx+gy*gy;vec2 G=n.r>n.g?(n.r>n.b?vec2(gx.r,gy.r):vec2(gx.b,gy.b)):(n.g>n.b?vec2(gx.g,gy.g):vec2(gx.b,gy.b));
float L=length(G),mo=lu(texture(uC,v).rgb);float r=L/(mo*1.5+.16);o=vec4(L>1e-4?G/L*.5+.5:vec2(.5),clamp(r*.5,0.,1.),1.);}`,
    /* NÉON 2 : on ne garde que la crête ; la couleur coule dans le tube ; ce qui a brillé s'enroule, vire et s'efface */
    tube: T + `void main(){vec2 Q=(v-.5)*vec2(uAsp,1.);vec4 q=texture(uA,v);vec2 n=q.xy*2.-1.;float ln=length(n);n=ln>.01?n/ln:vec2(1,0);vec2 e=uPx*uR.z*1.15*n;float r=q.z*2.;
float a=texture(uA,v+e).z*2.,b=texture(uA,v-e).z*2.;float cr=smoothstep(-.02,.10*r+.02,r-max(a,b)*.94);float F=smoothstep(uR.x,uR.x*2.6,r)*cr;
vec3 c=texture(uB,v).rgb;float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sa=mx>.001?(mx-mn)/mx:0.;vec3 t=mx>.001?c/mx:vec3(1);t=pow(t,vec3(1.+2.2*uR.y));
float ph=fb(Q*1.25+vec2(uT*.018,-uT*.013))*2.1+atan(n.y,n.x)*.06-uT*.02;vec3 pal=trois(ph);t=mix(pal,mix(t,pal,uF),smoothstep(.12,.5,sa));t/=max(.35,max(t.r,max(t.g,t.b)));
float cour=.7+.3*sin((Q.x*n.y-Q.y*n.x)*24.-uT*1.5+fb(Q*5.)*6.);vec2 dd=Q-(uDoigt.xy-.5)*vec2(uAsp,1.);float D=length(dd),on=uDoigt.z*exp(-pow((D-(1.-uDoigt.z)*1.3)*9.,2.));
vec3 col=t*F*(cour+on*1.6)*uL.x;float cm=max(c.r,max(c.g,c.b));col=max(col,c*smoothstep(uL.z,uL.z+.25,cm)*(uL.y+on*1.2));
vec2 w=rot(Q*1.5+vec2(uT*.03,-uT*.02))*.0011+vec2(-Q.y,Q.x)*.0009*sin(uT*.07)+Q*-.0011+dd/max(D,.03)*on*-.004;vec3 A=texture(uC,v+w/vec2(uAsp,1.)).rgb*uR.w;float aM=max(A.r,max(A.g,A.b)),am=min(A.r,min(A.g,A.b));A=max(vec3(0),A-am*.05)*(1.+.05*am/max(aM,.01));o=vec4(max(col,A-.003),1.);}`,
    neon: T + `void main(){vec2 q=(v-.5)*vec2(uAsp,1.);float bd=smoothstep(.25,.85,length(q)/uAsp*1.5);vec2 w=(vec2(fb(q*1.6+uT*.06),fb(q*1.6+5.-uT*.05))-.47)*(.003+.016*bd)*uR.w;vec2 u=v+w;
vec3 t=texture(uA,u).rgb,h=texture(uB,u).rgb,s=texture(uC,u).rgb,m=texture(uD,u).rgb;float l=lu(s),L=lu(m);
/* le noir n'est pas vide : une lumière liquide y coule, en courbes de niveau de la scène */
vec2 dq=vec2(br(q*1.3+uT*.04),br(q*1.3+4.-uT*.035));float ch=L*.9+br(q*1.15+dq*2.4)*1.5+br(q*2.6-dq*1.7+uT*.02)*.45-uT*.028;float x=ch*2.6,on=.5-.5*cos(6.2832*x);
vec3 ca=trois(ch*.55-uT*.01),cb=trois(ch*.55+.36-uT*.013);vec3 fond=cb*.016+ca*(.075*on+.13*pow(on,7.));
/* dans les ombres, un ciel */
vec2 gs=q*30.+vec2(uT*.03,0.),is=floor(gs);float hs=h2(is);vec2 ps=fract(gs)-.5-(vec2(h2(is+2.),h2(is+5.))-.5)*.7;fond+=mix(vec3(1),cb,.5)*step(.86,hs)*exp(-dot(ps,ps)*170.)*(.5+.5*sin(uT*(.5+hs*2.)+hs*50.))*.7*(1.-smoothstep(.0,.25,lu(h)));
fond*=uR.y*mix(1.,smoothstep(.22,.02,max(L,l)),uL.y);fond+=mix(vif(s,1.5)*mix(vec3(1),ca+.25,.55)*(.045+.13*l*l),s,uL.y)*uR.z;
float co=max(t.r,max(t.g,t.b));h=h/(1.+max(h.r,max(h.g,h.b))*.55);vec3 c=fond+h*uR.x+t*mix(.95,.25,uL.y)+vec3(1)*pow(co,3.)*.5*(1.-uL.y*.6)*(1.-smoothstep(.25,.9,lu(h)));c*=1.-.4*pow(length(q)/uAsp*1.7,3.);c=1.-exp(-c*1.3);o=vec4(mix(texture(uC,v).rgb,c,uF),1.);}`
  };

  /* ── 3. Les réglages : communs, puis par module ── */
  const BASE = {
    couleurs: [[1, .14, .6], [.08, .8, 1], [.52, .22, 1]],   // les trois teintes qui coulent dans le noir
    direct: 1, noir: .1,   // la lumière dessinée par le module lui-même ; au-dessous de `noir`, rien ne rayonne
    contours: 0,     // appoint : contours lus dans l'image (0 = aucun). Jamais seul : ce serait un filtre
    seuil: .42, vif: .6, teinte: .34, trait: 1,   // … leur seuil, leur saturation, la part des couleurs du module, leur finesse
    trainee: .9,     // ce qui reste d'une image à l'autre
    halo: .8, liquide: 1, sujet: 1, onde: 1
  };
  const fond2 = (a, b) => { const o = Object.assign({}, a); for (const k in b || {}) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? fond2(a[k] || {}, b[k]) : b[k]; return o; };

  function creer(cfg) {
    const S = { cfg }, R = fond2(BASE, cfg.regles); if (typeof cfg.toiles === 'string') { const q = cfg.toiles; cfg.toiles = () => [...d.querySelectorAll(q)]; }
    let mode = false, force = 1, cv = null, gl = null, pr = null, W = 0, H = 0, tx = new Map(), fbo = {}, t0 = 0, temps = 0, demi = false, large = cfg.large || 1280, montee = 0, panne = false, sc = 1, boite = { x: 0, y: 0, w: innerWidth, h: innerHeight }, lent = 0;
    const doigt = [.5, .5, 0];
    S.lire = () => mode; S.force = (x) => (x === undefined ? force : (force = Math.max(0, Math.min(1, x))));
    S.regles = R;

    function toiles() {
      let l = cfg.toiles ? (typeof cfg.toiles === 'function' ? cfg.toiles() : cfg.toiles) : [...d.querySelectorAll('canvas')];
      l = l.filter(Boolean).filter((c) => { if (c === cv || !c.width || !c.isConnected || c.closest('.mn,.mv,.va')) return false; const r = c.getBoundingClientRect(); if (r.width * r.height < innerWidth * innerHeight * .25) return false; return cfg.toiles || (c.checkVisibility ? c.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : getComputedStyle(c).visibility !== 'hidden'); });
      if (!cfg.toiles) { const z = (c) => +getComputedStyle(c).zIndex || 0; l = l.map((c, i) => [c, i]).sort((a, b) => z(a[0]) - z(b[0]) || a[1] - b[1]).map((x) => x[0]); }
      return l;
    }
    function ouvrir() {
      cv = d.createElement('canvas'); cv.className = 'songe'; cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;max-width:none;max-height:none;pointer-events:none;display:block;margin:0;border:0';
      gl = vieuxCtx.call(cv, 'webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
      if (!gl) return false;
      demi = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      pr = {}; tx = new Map(); fbo = {}; W = 0;
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fermer(); panne = true; });
      return true;
    }
    function prog(n) {
      if (pr[n]) return pr[n];
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS[n]]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('songe ' + n + ' : ' + gl.getAttachedShaders(p).map((h) => gl.getShaderInfoLog(h)).join(' ').slice(0, 400));
      const u = {}; for (const k of ['uBoite', 'uA', 'uB', 'uC', 'uD', 'uPx', 'uT', 'uF', 'uAsp', 'uR', 'uC1', 'uC2', 'uC3', 'uDoigt', 'uL']) u[k] = gl.getUniformLocation(p, k);
      return (pr[n] = { p, u });
    }
    function toile(n, w, h, prec) {
      w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); let f = fbo[n]; if (f && f.w === w && f.h === h) return f;
      if (f) { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); }
      f = fbo[n] = { w, h, t: gl.createTexture(), f: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, f.t);
      if (prec && demi) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      lisse(); gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, f.t, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return f;
    }
    const lisse = () => { for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); };
    /* une passe : programme, cible (null = écran), textures, pas, quatre réglages */
    function passe(n, cible, tex, px, r, o) {
      const q = prog(n), u = q.u, co = R.couleurs; gl.useProgram(q.p); gl.bindFramebuffer(gl.FRAMEBUFFER, cible ? cible.f : null); const w = cible ? cible.w : cv.width, h = cible ? cible.h : cv.height; gl.viewport(0, 0, w, h);
      const b = (o && o.boite) || [-1, -1, 2, 2]; gl.uniform4f(u.uBoite, b[0], b[1], b[2], b[3]);
      tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t || t); gl.uniform1i(u['u' + 'ABCD'[i]], i); });
      gl.uniform2f(u.uPx, px[0], px[1]); if (r) gl.uniform4f(u.uR, r[0], r[1] || 0, r[2] || 0, r[3] || 0); gl.uniform1f(u.uT, temps); gl.uniform1f(u.uAsp, W / H); gl.uniform1f(u.uF, o && o.f !== undefined ? o.f : 1);
      gl.uniform3fv(u.uC1, co[0]); gl.uniform3fv(u.uC2, co[1]); gl.uniform3fv(u.uC3, co[2]); gl.uniform3f(u.uDoigt, doigt[0], doigt[1], doigt[2]); gl.uniform3f(u.uL, R.contours, R.direct, R.noir); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /* halo : cinq étages descendus puis remontés */
    function halo(src, nom, gain) {
      let a = src; const l = []; for (let i = 0; i < 5; i++) { const w = W / 2 ** (i + 1), h = H / 2 ** (i + 1); if (h < 6) break; const c = toile(nom + i, w, h, true); passe('moitie', c, [a], [.5 / a.w, .5 / a.h]); l.push(a = c); }
      for (let i = l.length - 2; i >= 0; i--) { const c = toile(nom + 'm' + i, l[i].w, l[i].h, true); passe('monte', c, [a, l[i]], [1 / a.w, 1 / a.h], null, { f: gain }); a = c; } return a;
    }
    function image(t) {
      if (!mode || panne || d.hidden) return;
      const dt = Math.min(.1, Math.max(.001, (t - t0) / 1000 || .016)); t0 = t; temps += dt * (cfg.immobile && cfg.immobile() ? 0 : 1); montee = Math.min(1, montee + dt / .8); doigt[2] *= Math.exp(-dt * 1.4); lent += (dt - lent) * .03; if (cfg.souple !== false && montee === 1 && lent > .045 && sc > .6) { sc = Math.max(.6, sc * .85); lent = .02; }
      const L = toiles(); if (!L.length) return; const der = L[L.length - 1];
      if (cv.previousSibling !== der) { der.after(cv); }
      const z = getComputedStyle(der).zIndex; if (cv.style.zIndex !== z) cv.style.zIndex = z;
      let x0 = innerWidth, y0 = innerHeight, x1 = 0, y1 = 0; const re = L.map((c) => c.getBoundingClientRect()); for (const q of re) { x0 = Math.min(x0, q.left); y0 = Math.min(y0, q.top); x1 = Math.max(x1, q.right); y1 = Math.max(y1, q.bottom); }
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(innerWidth, x1); y1 = Math.min(innerHeight, y1); const vw = x1 - x0, vh = y1 - y0; if (vw < 8 || vh < 8) return; const cle = [x0, y0, vw, vh].map(Math.round).join();
      if (cle !== boite.cle) { boite = { cle, x: x0, y: y0, w: vw, h: vh }; const y = cv.style; y.left = x0 + 'px'; y.top = y0 + 'px'; y.width = vw + 'px'; y.height = vh + 'px'; y.borderRadius = getComputedStyle(der).borderRadius; const q = cv.getBoundingClientRect(); if (Math.abs(q.left - x0) > .6 || Math.abs(q.top - y0) > .6) { y.left = 2 * x0 - q.left + 'px'; y.top = 2 * y0 - q.top + 'px'; } }
      const e = Math.min(cfg.densite || 1.5, g.devicePixelRatio || 1, large / Math.max(vw, vh)) * sc, w = Math.round(vw * e), h = Math.round(vh * e);
      if (w !== W || h !== H) { W = w; H = h; cv.width = w; cv.height = h; }
      /* 1. l'image du module, toiles superposées comme à l'écran */
      const src = toile('src', W, H); gl.disable(gl.BLEND); let monte = false;
      for (const c of L) { guetter(c); const x = ctxDe.get(c), deux = !x || !x.drawArrays; let k = tx.get(c); if (!k) { tx.set(c, (k = { t: gl.createTexture(), vu: false })); gl.bindTexture(gl.TEXTURE_2D, k.t); lisse(); }
        if (deux || sales.has(c)) { sales.delete(c); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, k.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); k.vu = true; } }
      gl.bindFramebuffer(gl.FRAMEBUFFER, src.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const c of L) { const k = tx.get(c); if (!k.vu) continue; const r = re[L.indexOf(c)]; passe('copie', src, [k], [0, 0], null, { boite: [(r.left - x0) / vw * 2 - 1, 1 - ((r.bottom - y0) / vh) * 2, r.width / vw * 2, r.height / vh * 2] }); monte = true; }
      gl.disable(gl.BLEND); if (!monte) return;
      /* 2. la même, floue : à moitié, puis très floue */
      const a1 = toile('a1', W / 2, H / 2), a2 = toile('a2', W / 4, H / 4), a3 = toile('a3', W / 8, H / 8), a4 = toile('a4', W / 16, H / 16), a5 = toile('a5', W / 8, H / 8); passe('moitie', a1, [src], [.5 / W, .5 / H]); passe('moitie', a2, [a1], [.5 / a1.w, .5 / a1.h]); passe('moitie', a3, [a2], [.5 / a2.w, .5 / a2.h]); passe('moitie', a4, [a3], [.5 / a3.w, .5 / a3.h]);
      const nul = toile('nul', 2, 2); passe('monte', a5, [a4, nul], [1 / a4.w, 1 / a4.h]);
      const F = force * montee, px = [1 / W, 1 / H];
      const p = toile('pente', W, H), A = toile('tb', W, H, true), B = toile('ta', W, H, true); S._t = !S._t; const N = S._t ? A : B, O = S._t ? B : A, tr = R.trait * Math.max(1, e);
      passe('pente', p, [src, a1, a5], px, [0, 0, tr]); passe('tube', N, [p, a1, O], px, [R.seuil, R.vif, tr, Math.pow(R.trainee, dt * 60)], { f: R.teinte }); const b = halo(N, 'h', 1);
      passe('neon', null, [N, b, src, a5], px, [R.halo, R.liquide, R.sujet, R.onde], { f: F });
      if (S._photo) { const f = S._photo; S._photo = null; const k = d.createElement('canvas'); k.width = W; k.height = H; vieuxCtx.call(k, '2d').drawImage(cv, 0, 0); f(k); }
    }
    function fermer() { apres = null; boite.cle = ''; actif = false; if (cv) { d.querySelectorAll('canvas').forEach(relacher); const x = gl && gl.getExtension('WEBGL_lose_context'); cv.remove(); if (x) x.loseContext(); } cv = gl = null; tx = new Map(); fbo = {}; }
    S.ecrire = (oui) => {
      oui = !!oui; if (oui === mode) return mode; if (cfg.natif) { try { cfg.natif(oui); } catch (e) { if (oui) { console.warn('néon : le module n’est pas prêt', e); return mode; } console.error(e); } } mode = oui; panne = false; montee = 0;
      if (!oui) { fermer(); return mode; }
      actif = true; if (!ouvrir()) { mode = false; fermer(); if (cfg.natif) cfg.natif(false); return mode; }
      apres = (t) => { try { image(t); } catch (e) { panne = true; mode = false; fermer(); if (cfg.natif) cfg.natif(false); console.error(e); } }; const tic = () => { if (mode) g.requestAnimationFrame(tic); }; g.requestAnimationFrame(tic); return mode;
    };
    S.photo = () => new Promise((f) => { S._photo = f; }); S.echelle = (x) => (x ? (sc = x) : sc); 
    g.addEventListener('pointerdown', (e) => { if (mode && !(e.target.closest && e.target.closest('.mn'))) { doigt[0] = (e.clientX - boite.x) / boite.w; doigt[1] = 1 - (e.clientY - boite.y) / boite.h; doigt[2] = 1; } }, { passive: true, capture: true });
    g.SONGE.courant = S; return S;
  }
  g.SONGE = { creer, courant: null };
})(window);
