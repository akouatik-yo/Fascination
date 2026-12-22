/* La Cathédrale de poche · remplaçants rudimentaires : chacun ne sert que si le vrai fichier manque.
   Ils permettent d'essayer la coquille ; rien ici n'est destiné à rester à l'écran. */
(function () {
  'use strict';
  const KC = window.KC;
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  if (!KC.pieces) {
    KC.pieces = {
      bouchon: true, liste: [], version: 0,
      peupler(o) {
        const al = KC.alea(o.graine), pal = KC.PALETTES[o.palette] || KC.PALETTES.vitrail;
        this.liste = [];
        for (let i = 0; i < o.nombre; i++) {
          const r = 0.06 + 0.09 * Math.pow(al(), 2), a = al() * 6.283, q = Math.sqrt(al()) * 0.85;
          const n = 3 + ((al() * 4) | 0), local = new Float32Array(n * 2);
          for (let k = 0; k < n; k++) { const t = (k / n) * 6.283, l = r * (0.8 + al() * 0.5); local[2 * k] = Math.cos(t) * l; local[2 * k + 1] = Math.sin(t) * l; }
          this.liste.push({ id: i, x: Math.cos(a) * q, y: Math.sin(a) * q, vx: 0, vy: 0, a: al() * 6.283, r, couche: i & 1, couleur: hexRgb(pal.hex[(al() * pal.hex.length) | 0]).map((c) => c * c), epaisseur: 1, matiere: o.charge === 'perles' ? 'perle' : 'verre', local });
        }
        this.version++;
      },
      contour(i) {
        const p = this.liste[i], c = Math.cos(p.a), s = Math.sin(p.a), out = new Float32Array(p.local.length);
        for (let k = 0; k < out.length; k += 2) { out[k] = p.x + c * p.local[k] - s * p.local[k + 1]; out[k + 1] = p.y + s * p.local[k] + c * p.local[k + 1]; }
        return out;
      },
      sous(x, y) { for (let i = this.liste.length - 1; i >= 0; i--) { const p = this.liste[i]; if (Math.hypot(x - p.x, y - p.y) < p.r) return p; } return null; },
      exporter() { return null; }, importer() {},
      init() { if (!this.branche) { this.branche = true; KC.bus.on('etat', (e) => { if (e.cles.some((c) => c === 'charge' || c === 'palette' || c === 'nombre')) this.peupler(KC.etat); }); } }
    };
  }

  if (!KC.physique) {
    let agite = 1, attente = 0;
    KC.physique = {
      bouchon: true,
      pas(dt) {
        const e = KC.etat, l = KC.pieces.liste;
        if (e.promenade && !e.main) { if (agite > 0.2) attente = 2; else if (attente > 0) attente -= dt; else e.angle += dt * 0.12; }
        const [gx, gy] = KC.gravite();
        let somme = 0;
        for (const p of l) { p.vx = (p.vx + gx * 2.2 * dt) * 0.96; p.vy = (p.vy + gy * 2.2 * dt) * 0.96; p.x += p.vx * dt; p.y += p.vy * dt; }
        for (let tour = 0; tour < 2; tour++) {
          for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
            const a = l[i], b = l[j]; if (a.couche !== b.couche) continue;
            const dx = b.x - a.x, dy = b.y - a.y, m = (a.r + b.r) * 0.92, q = dx * dx + dy * dy;
            if (q >= m * m || q === 0) continue;
            const d = Math.sqrt(q), k = (m - d) / d / 2;
            a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k;
            const v = ((b.vx - a.vx) * dx + (b.vy - a.vy) * dy) / d;
            if (v < 0) {
              a.vx += (dx / d) * v * 0.5; a.vy += (dy / d) * v * 0.5; b.vx -= (dx / d) * v * 0.5; b.vy -= (dy / d) * v * 0.5;
              if (v < -0.18) KC.bus.emettre('choc', { force: Math.min(1, -v), matiere: a.matiere, r: a.r, x: a.x, y: a.y, id: a.id });
            }
          }
          for (const p of l) { const d = Math.hypot(p.x, p.y), m = 1 - p.r; if (d > m) { p.x *= m / d; p.y *= m / d; const v = (p.vx * p.x + p.vy * p.y) / m; if (v > 0) { p.vx -= (p.x / m) * v * 1.2; p.vy -= (p.y / m) * v * 1.2; } } }
        }
        for (const p of l) somme += Math.hypot(p.vx, p.vy);
        agite = Math.min(1, somme / Math.max(1, l.length) / 0.25);
        KC.pieces.version++;
      },
      secouer(x, y, force) { for (const p of KC.pieces.liste) { const k = force * 1.6 / (1 + 3 * Math.hypot(p.x - x, p.y - y)); p.vx += (Math.random() - 0.5) * 2 * k; p.vy += (Math.random() - 0.3) * k * 2; } agite = 1; },
      agitation: () => agite
    };
  }

  function programme(gl, fragment) {
    const p = gl.createProgram();
    const faire = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); };
    faire(gl.VERTEX_SHADER, 'void main(){vec2 p=vec2(float((gl_VertexID&1)<<2),float((gl_VertexID&2)<<1))-1.;gl_Position=vec4(p,0,1);}');
    faire(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  function preparer(gl, p, cible, tex) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, cible ? cible.fbo : null);
    gl.viewport(0, 0, cible ? cible.w : KC.vue.w, cible ? cible.h : KC.vue.h);
    gl.disable(gl.BLEND); gl.useProgram(p); gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  }
  const lieu = (gl, p, n) => gl.getUniformLocation(p, n);

  if (!KC.cellule) {
    let toile = null, c2 = null, tex = null, vu = '', gl = null, prog = null;
    KC.cellule = {
      bouchon: true, etendue: 1,
      init(g) {
        gl = g; vu = ''; prog = null; toile = toile || document.createElement('canvas'); toile.width = toile.height = 1024; c2 = toile.getContext('2d');
        tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      },
      rendre() {
        const cle = KC.pieces.version + '/' + KC.etat.fond;
        if (!gl || cle === vu) return; vu = cle;
        const S = 1024, jour = KC.etat.fond === 'jour';
        c2.setTransform(1, 0, 0, 1, 0, 0); c2.globalCompositeOperation = 'source-over';
        c2.fillStyle = '#000'; c2.fillRect(0, 0, S, S);
        const f = c2.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
        f.addColorStop(0, jour ? '#fffaf0' : '#3a2716'); f.addColorStop(1, jour ? '#e6ddca' : '#0c0705');
        c2.fillStyle = f; c2.beginPath(); c2.arc(S / 2, S / 2, S / 2, 0, 7); c2.fill();
        c2.setTransform(S / 2, 0, 0, -S / 2, S / 2, S / 2);
        c2.globalCompositeOperation = jour ? 'multiply' : 'screen';
        KC.pieces.liste.forEach((p, i) => {
          const q = KC.pieces.contour(i), c = p.couleur.map((v) => Math.round(Math.sqrt(v) * 255));
          c2.fillStyle = 'rgba(' + c.join(',') + ',0.86)'; c2.beginPath(); c2.moveTo(q[0], q[1]);
          for (let k = 2; k < q.length; k += 2) c2.lineTo(q[k], q[k + 1]);
          c2.fill();
        });
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, toile); gl.generateMipmap(gl.TEXTURE_2D);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      },
      texture: () => tex,
      dessiner(cible, vue) {
        prog = prog || programme(gl, 'uniform sampler2D uT;uniform vec3 uVue;uniform float uRot;out vec4 o;void main(){vec2 p=(gl_FragCoord.xy-uVue.xy)/uVue.z;float c=cos(uRot),s=sin(uRot);p=mat2(c,-s,s,c)*p;o=length(p)<1.?texture(uT,p*.5+.5):vec4(0,0,0,1);}');
        preparer(gl, prog, cible, tex);
        gl.uniform3f(lieu(gl, prog, 'uVue'), vue.cx, vue.cy, vue.R); gl.uniform1f(lieu(gl, prog, 'uRot'), vue.rot);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }

  if (!KC.miroirs) {
    let gl = null, prog = null;
    const ECH = 0.9;
    /* triangle centré sur son cercle inscrit : sommets et plans [nx, ny, c] */
    function triangle(angles) {
      const [A, B, C] = angles.map((x) => (x * Math.PI) / 180);
      const la = Math.sin(A), lb = Math.sin(B), lc = Math.sin(C), p = la + lb + lc;
      const P = [[0, 0], [lc, 0], [lb * Math.cos(A), lb * Math.sin(A)]];
      const I = [(la * P[0][0] + lb * P[1][0] + lc * P[2][0]) / p, (la * P[0][1] + lb * P[1][1] + lc * P[2][1]) / p];
      const k = 0.34 / I[1], sommets = P.map((q) => [(q[0] - I[0]) * k, (q[1] - I[1]) * k]);
      return { sommets, plans: [0, 1, 2].map((i) => { const a = sommets[i], b = sommets[(i + 1) % 3], nx = b[1] - a[1], ny = a[0] - b[0], n = Math.hypot(nx, ny); return [nx / n, ny / n, (nx * a[0] + ny * a[1]) / n]; }) };
    }
    const CARRE = [[1, 0, 0.36], [0, 1, 0.36], [-1, 0, 0.36], [0, -1, 0.36]];
    const plans = () => { const m = KC.montage(); return m.type === 'triangle' ? triangle(m.angles).plans : m.type === 'carre' ? CARRE : []; };
    const GLSL = 'uniform int uKcType,uKcN,uKcNb;uniform vec3 uKcP[4];\n' +
      'vec3 kcPlier(vec2 p){float k=0.;if(uKcType==3){p*=1./(1.25-min(dot(p,p),1.)*.75);}' +
      'if(uKcType==0||uKcType==3){float w=3.14159265/float(uKcN),th=atan(p.x,-p.y)+w*.5,i=floor(th/w),t=th-i*w;if(mod(i,2.)>.5)t=w-t;t-=w*.5;' +
      'float m=mod(i,2.*float(uKcN));k=min(m,2.*float(uKcN)-m);p=length(p)*vec2(sin(t),-cos(t));}else{for(int it=0;it<32;it++){bool f=false;' +
      'for(int j=0;j<uKcNb;j++){float d=dot(p,uKcP[j].xy)-uKcP[j].z;if(d>0.){p-=2.*d*uKcP[j].xy;k+=1.;f=true;}}if(!f)break;}}return vec3(p*' + ECH + '+vec2(0.,uKcType==1||uKcType==2?-.45:0.),k);}';
    const bas = () => (KC.montage().type === 'triangle' || KC.montage().type === 'carre' ? 0.45 : 0);
    const TYPES = { rosace: 0, triangle: 1, carre: 2, cone: 3 };
    KC.miroirs = {
      bouchon: true, glsl: GLSL,
      init(g) { gl = g; prog = null; },
      uniformes(p) {
        const m = KC.montage(), l = plans(), a = new Float32Array(12);
        l.forEach((x, i) => a.set(x, i * 3));
        gl.uniform1i(lieu(gl, p, 'uKcType'), TYPES[m.type]); gl.uniform1i(lieu(gl, p, 'uKcN'), m.n || 6);
        gl.uniform1i(lieu(gl, p, 'uKcNb'), l.length); gl.uniform3fv(lieu(gl, p, 'uKcP[0]'), a);
      },
      replier(x, y) {
        const m = KC.montage(); let k = 0;
        if (m.type === 'cone') { const s = 1 / (1.25 - Math.min(x * x + y * y, 1) * 0.75); x *= s; y *= s; }
        if (m.type === 'rosace' || m.type === 'cone') {
          const n = m.n, w = Math.PI / n, th = Math.atan2(x, -y) + w / 2, i = Math.floor(th / w), r = Math.hypot(x, y);
          let t = th - i * w; if (((i % 2) + 2) % 2) t = w - t; t -= w / 2;
          const q = ((i % (2 * n)) + 2 * n) % (2 * n); k = Math.min(q, 2 * n - q); x = r * Math.sin(t); y = -r * Math.cos(t);
        } else {
          const l = plans();
          for (let it = 0, f = true; it < 32 && f; it++) { f = false; for (const [nx, ny, c] of l) { const d = x * nx + y * ny - c; if (d > 0) { x -= 2 * d * nx; y -= 2 * d * ny; k++; f = true; } } }
        }
        return [x * ECH, y * ECH - bas(), k];
      },
      domaine() {
        const m = KC.montage();
        let s;
        if (m.type === 'triangle') s = triangle(m.angles).sommets;
        else if (m.type === 'carre') s = [[-0.36, -0.36], [0.36, -0.36], [0.36, 0.36], [-0.36, 0.36]];
        else { const h = Math.PI / m.n / 2; s = [[0, 0]]; for (let i = 0; i <= 6; i++) { const t = -h + (i / 6) * 2 * h; s.push([Math.sin(t), -Math.cos(t)]); } }
        return s.map((p) => [p[0] * ECH, p[1] * ECH - bas()]);
      },
      dessiner(cible, vue) {
        prog = prog || programme(gl, 'uniform sampler2D uT;uniform vec3 uVue;uniform float uRot,uPerte,uRd;out vec4 o;\n' + GLSL +
          '\nvoid main(){vec2 d=gl_FragCoord.xy-uVue.xy;float bord=uRd>0.?clamp(uRd-length(d)+.5,0.,1.):1.;if(bord<=0.)discard;vec2 p=d/uVue.z;float c=cos(uRot),s=sin(uRot);p=mat2(c,-s,s,c)*p;' +
          'vec3 q=kcPlier(p);vec3 col=texture(uT,q.xy*.5+.5,-.5).rgb*pow(1.-uPerte,q.z);o=vec4(col*bord,bord);}');
        preparer(gl, prog, cible, KC.cellule.texture());
        this.uniformes(prog);
        gl.uniform3f(lieu(gl, prog, 'uVue'), vue.cx, vue.cy, vue.R); gl.uniform1f(lieu(gl, prog, 'uRot'), vue.rot);
        gl.uniform1f(lieu(gl, prog, 'uPerte'), KC.etat.perte); gl.uniform1f(lieu(gl, prog, 'uRd'), vue.rd || 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }

  if (!KC.nef) {
    KC.nef = {
      bouchon: true,
      dessiner() {
        const gl = KC.gl, r = KC.etat.recul, t = r * r * (3 - 2 * r), v = KC.vueTube();
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, KC.vue.w, KC.vue.h);
        gl.clearColor(0.16 * t, 0.12 * t, 0.085 * t, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        const k = 1 - 0.55 * t, rd = (v.rd || Math.hypot(v.cx, v.cy)) * k;
        const vue = { cx: v.cx, cy: v.cy + 0.16 * KC.vue.h * t, R: v.R * k, rot: v.rot, rd };
        if (r === 0) return KC.miroirs.dessiner(null, v);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(Math.max(0, Math.floor(vue.cx - rd - 1)), Math.max(0, Math.floor(vue.cy - rd - 1)), Math.ceil(2 * rd + 2), Math.ceil(2 * rd + 2));
        KC.miroirs.dessiner(null, vue);
        gl.disable(gl.SCISSOR_TEST);
      },
      geste: () => false
    };
  }
})();
