'use strict';
// aq-moteur.js — `Engine` : simulation WebGL 2 (grille MAC, trois couches de pigments, trois papiers, annulation, sauvegarde .aqm).
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : aq-nuanceurs.js, aq-pigments.js
// ============================================================================
//  3. MOTEUR — WebGL 2, douze pigments en trois couches, trois papiers
// ============================================================================
// Qualité selon l'appareil, par ses capacités (jamais par l'identifiant du navigateur : un iPad récent se déclare
// « Macintosh »). Écran tactile d'abord → grilles « mobiles » (336 / 464) ; téléphone (petit côté < 600 px) →
// grille moyenne et rendu plafonné ; bureau → grilles 448 / 608. `conseil(ips)` propose de descendre d'un cran
// si la fluidité mesurée reste basse (l'interface choisit d'appliquer ou non).
function qualiteAppareil(){
  const nav = typeof navigator !== 'undefined' ? navigator : {}, win = typeof window !== 'undefined' ? window : {};
  const mq = q => { try { return !!(win.matchMedia && win.matchMedia(q).matches); } catch(e){ return false; } };
  const points = nav.maxTouchPoints || 0, grossier = mq('(pointer: coarse)'), fin = mq('(any-pointer: fine)');
  const tactile = points > 1 || grossier;
  const scr = win.screen || {}, cote = Math.min(scr.width || win.innerWidth || 1024, scr.height || win.innerHeight || 768);
  const telephone = tactile && cote < 600;
  const tablette = tactile && !telephone && (!fin || points > 1);
  const coeurs = nav.hardwareConcurrency || 4, memoire = nav.deviceMemory || 4;
  const modeste = coeurs <= 4 && memoire <= 3;
  const mobile = telephone || tablette;
  const niveau = telephone && modeste ? 'low' : 'mid';           // qualité de départ conseillée
  return {
    tactile, telephone, tablette, mobile, niveau, coeurs, memoire,
    raison: telephone ? 'téléphone (écran tactile, petit côté ' + cote + ' px)' : tablette ? 'tablette (écran tactile ' + points + ' points)' : 'ordinateur',
    grille: q => q === 'low' ? 240 : q === 'high' ? (mobile ? 464 : 608) : (mobile ? 336 : 448),
    pixels: q => q === 'low' ? 430000 : q === 'high' ? 2650000 : telephone ? 760000 : mobile ? 920000 : 1480000,
    conseil: ips => ips < 22 ? 'low' : null,
  };
}

const AQ_APPAREIL = qualiteAppareil();

class Engine {
  constructor(canvas, opts = {}){
    this.canvas = canvas; this.opts = opts; this.aux = !!opts.aux;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if(!gl) throw new Error("WebGL 2 n’est pas disponible sur ce navigateur.");
    this.gl = gl;
    if(!gl.getExtension('EXT_color_buffer_float')) throw new Error("Les cibles de rendu flottantes (EXT_color_buffer_float) manquent.");
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpuName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    // sonde de rendabilité RGBA32F
    const fbo = gl.createFramebuffer(), tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, 4, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok32 = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fbo); gl.deleteTexture(tex);
    if(!ok32) throw new Error("Les cibles RGBA32F ne sont pas rendables : la boîte a besoin d’un GPU WebGL 2 complet.");
    try { gl.getExtension('OES_texture_float_linear'); } catch(e){}
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.fbos = new Map(); this.all = [];
    this.dpr = 1; this.resW = 1; this.resH = 1; this.sheetPxW = 1; this.sheetPxH = 1;
    this.zoom = 1; this.panX = 0; this.panY = 0; this.tiltX = 0; this.tiltY = 0;
    this.simW = 0; this.simH = 0;
    this.clock=0;this.queue = []; this.accum = 0; this.steps = 0; this.simTime = 0;
    this.dryMul = 1; this.sleeping = false; this.dirty = true; this.stripes = 0;
    this.psyTex = null; this.psyFbo = null;
    this.whiteTex = this._rgba8(1, 1, new Uint8Array([255, 255, 255, 255])); this.maskTex = this.whiteTex;
    this.undoStack = []; this.maxUndo = opts.maxUndo ?? 4;
    this.params = {
      tiltGrav: 0.088, paperRelief: 0.046, gravity: 1.65, sigma: 0.032, capSuction: 0.052, suctionDepth: 0.026,
      edgePull: 0.145, pinning: 0.31, drag: 0.22, dragDepth: 0.078, dragMax: 95, marangoniP: 0.028,
      marangoni: 0.105, diff: 0.021, floc: 0.038, settle: 0.020, liftDn: 0.010, liftDo: 0.0014, cure: 0.006,
      absorb: 0.005, capMin: 0.075, capMax: 0.215, wick: 0.26, evapW: 0.00022, edgeEvap: 2.35, evapS: 0.0032
    };
    this._initPrograms();
    if(!this.aux) this.resizeCanvas();
  }

  // ---------- programmes & uniformes ----------
  _mk(fsSrc){
    const gl = this.gl, p = gl.createProgram(), vs = this.vs;
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fsSrc); gl.compileShader(fs);
    if(!gl.getShaderParameter(fs, gl.COMPILE_STATUS)){
      const log = gl.getShaderInfoLog(fs) || '?';
      console.error('GLSL', log, fsSrc.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n'));
      throw new Error('Compilation GLSL : ' + log.slice(0, 240));
    }
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p); gl.deleteShader(fs);
    if(!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Lien GLSL : ' + (gl.getProgramInfoLog(p) || ''));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for(let i = 0; i < n; i++){
      const info = gl.getActiveUniform(p, i); if(!info) continue;
      u[info.name] = { loc: gl.getUniformLocation(p, info.name), type: info.type };
    }
    return { p, u };
  }
  _initPrograms(){
    const gl = this.gl;
    this.vs = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(this.vs, VERT); gl.compileShader(this.vs);
    if(!gl.getShaderParameter(this.vs, gl.COMPILE_STATUS)) throw new Error('Vertex shader : ' + gl.getShaderInfoLog(this.vs));
    this.progs = {
      paper: this._mk(FS_PAPER), blur: this._mk(FS_BLUR), copy: this._mk(FS_COPY), brush: this._mk(FS_BRUSH),
      vel: this._mk(FS_VEL), adv: this._mk(FS_ADV), water: this._mk(FS_WATER),
      settle: [0, 1, 2].map(g => this._mk(SETTLE_TEMPLATE(g))),
      optics: this._mk(FS_OPTICS), probe: this._mk(FS_PROBE),point:this._mk(FS_POINT), render: this._mk(FS_RENDER), psy: this._mk(FS_PSY), rub: this._mk(FS_RUB)
    };
  }
  _setU(p, o){
    const gl = this.gl;
    for(const k in o){
      const u = p.u[k]; if(!u) continue; const v = o[k];
      switch(u.type){
        case gl.FLOAT: gl.uniform1f(u.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
        case gl.INT: gl.uniform1i(u.loc, v | 0); break;
        case gl.INT_VEC2: gl.uniform2i(u.loc, v[0] | 0, v[1] | 0); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
        default: break;
      }
    }
  }
  _setTex(p, name, unit, tex){
    const u = p.u[name]; if(!u || !tex) return;
    this.gl.activeTexture(this.gl.TEXTURE0 + unit); this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
    this.gl.uniform1i(u.loc, unit);
  }
  _draw(){ this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }

  // ---------- textures & cibles ----------
  _tex(w, h, internal, type, filter){
    const gl = this.gl, t = gl.createTexture(); t._id = Engine.nextId++; t._w = w; t._h = h;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.all.push(t); return t;
  }
  _pair(w, h, internal, type, filter){ const o = { c: this._tex(w, h, internal, type, filter), n: null, swap(){ const t = this.c; this.c = this.n; this.n = t; } }; o.n = this._tex(w, h, internal, type, filter); return o; }
  _rgba8(w, h, data){
    const gl = this.gl, t = gl.createTexture(); t._id = Engine.nextId++; t._w = w; t._h = h;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  _fbo(list){
    const gl = this.gl, key = list.map(t => t._id).join(',');
    let f = this.fbos.get(key);
    if(!f){
      f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      const bufs = [];
      for(let i = 0; i < list.length; i++){
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, list[i], 0);
        bufs.push(gl.COLOR_ATTACHMENT0 + i);
      }
      gl.drawBuffers(bufs); this.fbos.set(key, f);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) console.error('FBO incomplet', key);
    } else gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.viewport(0, 0, list[0]._w, list[0]._h);
    return f;
  }
  _del(t){ if(t) this.gl.deleteTexture(t);if(!t)return;let f=this.fbos.get(String(t._id));if(f){this.gl.deleteFramebuffer(f);this.fbos.delete(String(t._id))}let i=this.all.indexOf(t);if(i>=0)this.all.splice(i,1); }
  _clear(tex){
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this._fbo([tex]));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  _copy(src, dst){
    const gl = this.gl, p = this.progs.copy;
    this._fbo([dst]); gl.useProgram(p.p); this._setTex(p, 'uTex', 0, src); this._draw();
  }

  // ---------- caméra ----------
  resizeCanvas(){
    const rect = this.canvas.getBoundingClientRect();
    let dpr = Math.min(window.devicePixelRatio || 1, this.aux ? 1.25 : 1.6);
    const maxPix = this.aux ? 650000 : AQ_APPAREIL.pixels(state.quality);
    while(rect.width * rect.height * dpr * dpr > maxPix && dpr > 0.4) dpr *= 0.9;
    this.dpr = dpr;
    this.resW = Math.max(1, Math.round(rect.width * dpr)); this.resH = Math.max(1, Math.round(rect.height * dpr));
    if(this.canvas.width !== this.resW) this.canvas.width = this.resW;
    if(this.canvas.height !== this.resH) this.canvas.height = this.resH;
    this._fit();
  }
  _fit(){
    if(!this.simW) return;
    const sA = this.simW / this.simH, vA = this.resW / this.resH;
    if(Math.abs(sA - vA) < 0.025){ this.sheetPxW = this.resW; this.sheetPxH = this.resH; }
    else if(vA > sA){ this.sheetPxH = this.resH * 0.98; this.sheetPxW = this.sheetPxH * sA; }
    else { this.sheetPxW = this.resW * 0.98; this.sheetPxH = this.sheetPxW / sA; }
  }
  resetView(){ this.zoom = 1; this.panX = 0; this.panY = 0; }
  screenToUV(cx, cy){
    const r = this.canvas.getBoundingClientRect();
    const gx = (cx - r.left) * this.dpr, gy = (r.bottom - cy) * this.dpr;
    return { u: 0.5 + (gx - 0.5 * this.resW) / (this.sheetPxW * this.zoom) + this.panX, v: 0.5 + (gy - 0.5 * this.resH) / (this.sheetPxH * this.zoom) + this.panY, gx, gy };
  }
  clampView(){
    this.zoom = Math.min(Math.max(this.zoom, 0.92), 7);
    const m = 0.5 - 0.5 / Math.max(this.zoom, 1) + 0.1;
    this.panX = Math.min(Math.max(this.panX, -m), m); this.panY = Math.min(Math.max(this.panY, -m), m);
  }

  // ---------- feuille ----------
  _disposeSheet(){
    const gl = this.gl;
    for(const f of this.fbos.values()) gl.deleteFramebuffer(f);
    this.fbos.clear();
    for(const t of this.all) gl.deleteTexture(t);
    this.all = []; this.clearUndo();
    this.water = this.vel = this.paper = this.flow = null; this.G = []; this.Dn = []; this.Do = [];
    this.blurA = this.blurB = this.Odo = this.Odn = this.Og = this.waterR = this.paperR = this.probeTex = null;
  }
  initSheet(o){
    o = o || {};
    this._disposeSheet();this.shield=null;
    const gl = this.gl;
    this.aspect = o.aspect || (this.resW / Math.max(this.resH, 1));
    this.maxDim = o.maxDim || this.opts.maxDim || 384;
    this.rough = o.rough ?? 0; this.satin = o.satin ?? 0; this.seed = o.seed ?? (1 + Math.random() * 90);
    this.stripes = o.stripes ? 1 : 0;this.resizeCanvas();
    const asp = this.aspect, md = this.maxDim;
    if(asp >= 1){ this.simW = md; this.simH = Math.max(64, Math.round((md / asp) / 2) * 2); }
    else { this.simH = md; this.simW = Math.max(64, Math.round(md * asp / 2) * 2); }
    this.blurW = Math.ceil(this.simW / 2); this.blurH = Math.ceil(this.simH / 2);
    const F32 = gl.RGBA32F, FL = gl.FLOAT, H16 = gl.RGBA16F, HF = gl.HALF_FLOAT;
    this.paper = this._tex(this.simW, this.simH, F32, FL, gl.NEAREST);
    this.flow  = this._tex(this.simW, this.simH, F32, FL, gl.NEAREST);
    this.water = this._pair(this.simW, this.simH, F32, FL, gl.NEAREST);
    this.vel   = this._pair(this.simW, this.simH, F32, FL, gl.NEAREST);
    this.G = [0, 1, 2].map(() => this._pair(this.simW, this.simH, F32, FL, gl.NEAREST));
    this.Dn = [0, 1, 2].map(() => this._pair(this.simW, this.simH, F32, FL, gl.NEAREST));
    this.Do = [0, 1, 2].map(() => this._pair(this.simW, this.simH, F32, FL, gl.NEAREST));
    this.blurA = this._tex(this.blurW, this.blurH, H16, HF, gl.LINEAR);
    this.blurB = this._tex(this.blurW, this.blurH, H16, HF, gl.LINEAR);
    this.Odo = this._tex(this.simW, this.simH, H16, HF, gl.LINEAR);
    this.Odn = this._tex(this.simW, this.simH, H16, HF, gl.LINEAR);
    this.Og  = this._tex(this.simW, this.simH, H16, HF, gl.LINEAR);
    this.waterR = this._tex(this.simW, this.simH, H16, HF, gl.LINEAR);
    this.paperR = this._tex(this.simW, this.simH, H16, HF, gl.LINEAR);
    this.probeTex = this._tex(4, 4, F32, FL, gl.NEAREST);
    // papier procédural
    const p = this.progs.paper; gl.useProgram(p.p);
    this._fbo([this.paper, this.flow]);
    this._setU(p, { uSize: [this.simW, this.simH], uCellMm: 240 / Math.max(this.simW, this.simH), uSeed: this.seed, uRough: this.rough, uSatin: this.satin, uStripes: this.stripes });
    this._draw();
    this._copy(this.paper, this.paperR);
    this.maskTex = this.whiteTex;
    this.clock=0;this.queue = []; this.accum = 0; this.steps = 0; this.simTime = 0; this.sleeping = false; this.dirty = true;
    this.resetView(); this._fit();
  }
  setMask(t){ this.maskTex = t || this.whiteTex; }
  makeMaskTex(w, h, data){ const t=this._rgba8(w,h,data);this.all.push(t);return t; }
  _runBlur(){
    const gl = this.gl, p = this.progs.blur;
    gl.useProgram(p.p);
    this._fbo([this.blurA]); this._setTex(p, 'uSrc', 0, this.water.c);
    this._setU(p, { uSrcSize: [this.simW, this.simH], uPass: 0 }); this._draw();
    this._fbo([this.blurB]); this._setTex(p, 'uSrc', 0, this.blurA);
    this._setU(p, { uSrcSize: [this.blurW, this.blurH], uPass: 1 }); this._draw();
  }

  // ---------- geste ----------
  enqueue(cmd){ if(cmd.at && this.queue.length && this.queue.at(-1).at>cmd.at){let i=this.queue.length;while(i&&this.queue[i-1].at>cmd.at)i--;this.queue.splice(i,0,cmd)}else this.queue.push(cmd); if(!cmd.auto&&this===engine&&CARNET.active)mark(cmd);this.sleeping = false; }
  wake(){ this.sleeping = false; }
  stampBrush(cmd){
    const gl = this.gl, p = this.progs.brush;
    this._fbo([this.water.n, this.G[0].n, this.G[1].n, this.G[2].n]);
    gl.useProgram(p.p);
    this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uG0', 1, this.G[0].c); this._setTex(p, 'uG1', 2, this.G[1].c); this._setTex(p, 'uG2', 3, this.G[2].c);
    this._setTex(p, 'uPaper', 4, this.paper); this._setTex(p, 'uMask', 5, cmd.mask || this.maskTex);this._setTex(p,'uProtect',6,this.shield||this.whiteTex);
    const L = cmd.load || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], F = cmd.fill || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    this._setU(p, {
      uBand:cmd.band||[0,0,0],uSize: [this.simW, this.simH], uMode: cmd.mode, uKind: cmd.kind || 0, uMaskCh: cmd.maskCh ?? -1,
      uP0: [cmd.x0 || 0, cmd.y0 || 0], uP1: [cmd.x1 ?? cmd.x0 ?? 0, cmd.y1 ?? cmd.y0 ?? 0], uDir: [cmd.dx ?? 1, cmd.dy ?? 0],
      uRadius: cmd.radius ?? 6, uPress: cmd.press ?? 0.5, uArc: cmd.arc || 0, uWaterLoad: cmd.waterLoad ?? 0.5, uPigLoad: cmd.pigLoad ?? 0,
      uWaterT: cmd.waterT ?? 0.6, uPigT: cmd.pigT ?? 0.7, uAbsorb: cmd.absorb ?? 0, uSeed: cmd.seed ?? 1.37,
      uLoad0: L.slice(0, 4), uLoad1: L.slice(4, 8), uLoad2: L.slice(8, 12),
      uFill0: F.slice(0, 4), uFill1: F.slice(4, 8), uFill2: F.slice(8, 12),
      uFillW: cmd.fillW ?? 0, uFillWRate: cmd.fillWRate ?? 0, uFillPRate: cmd.fillPRate ?? 0,
      uRect: cmd.rect || [0, 0, 1, 1], uRectSoft: cmd.rectSoft ?? 0.02, uPart: cmd.part ?? 0,uShield: (cmd.auto && this.shield && CARNET.protect)?1:0
    });
    this._draw();
    this.water.swap(); this.G[0].swap(); this.G[1].swap(); this.G[2].swap();
    this.dirty = true; this.sleeping = false;
  }

  // ---------- outils de matière : sel, vaporisateur, gomme de réserve ----------
  // Coordonnées en cellules de la grille (comme les commandes de pinceau : x vers la droite, y vers le haut).
  _cellRef(){ return Math.max(this.simW, this.simH) / 640; }
  // Sel : chaque grain agit en plusieurs temps pendant que le lavis sèche (cristal qui grandit) ; il suit le temps
  // simulé, donc il s'arrête quand on met en pause. o : { rayon (cellules), graine, force 0-1 }
  sel(x, y, o = {}){
    if(!this.simW) return;
    this.grains = this.grains || [];
    const r = (o.rayon ?? 1.6 * this._cellRef()) * 2.4;
    this.grains.push({ x, y, r, seed: o.graine ?? Math.random() * 50, force: o.force ?? 0.8, t0: this.simTime, k: 0 });
    this.sleeping = false;
  }
  _grainsStep(){
    if(!this.grains || !this.grains.length) return;
    const stages = [0, 6, 16, 32, 56, 90], sizes = [0.42, 0.62, 0.8, 0.92, 1.02, 1.08], pow = [0.55, 0.5, 0.45, 0.38, 0.3, 0.22];
    for(const g of this.grains){
      while(g.k < stages.length && this.simTime - g.t0 >= stages[g.k]){
        this.stampBrush({ mode: 6, x0: g.x, y0: g.y, x1: g.x, y1: g.y, radius: g.r * sizes[g.k], absorb: pow[g.k] * (0.55 + 0.6 * g.force), seed: g.seed });
        g.k++;
      }
    }
    this.grains = this.grains.filter(g => g.k < stages.length);
  }
  // Vaporisateur : une pluie de fines gouttes autour du point. o : { rayon (cellules), eau 0-1, graine, charge (12 parts), pig }
  vaporiser(x, y, o = {}){
    if(!this.simW) return;
    const R = o.rayon ?? 14 * this._cellRef(), n = 14 + Math.round(10 * Math.random()), c = this._cellRef();
    for(let i = 0; i < n; i++){
      const a = Math.random() * 6.2832, d = Math.pow(Math.random(), 0.65) * R, big = Math.random() < 0.12;
      this.enqueue({ mode: 1, x0: x + Math.cos(a) * d, y0: y + Math.sin(a) * d, radius: (big ? 1.6 + Math.random() * 1.2 : 0.45 + Math.random() * 1.0) * c * 1.3,
        waterLoad: 0.3 + 0.45 * (o.eau ?? 0.6), pigLoad: o.pig ?? 0, load: o.charge || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], seed: (o.graine ?? 1) + i * 1.7, auto: !!o.auto, at: o.at || 0 });
    }
  }
  // Gomme de réserve : pose la pellicule le long d'un segment. o : { rayon (cellules) }
  gomme(x0, y0, x1, y1, o = {}){
    if(!this.simW) return;
    this.enqueue({ mode: 5, x0, y0, x1, y1, radius: o.rayon ?? 5 * this._cellRef(), seed: o.graine ?? Math.random() * 20, auto: !!o.auto, at: o.at || 0 });
  }
  // Frotter la gomme : la pellicule part avec toute la couleur posée dessus ; le blanc du papier revient.
  frotterGomme(){
    if(!this.simW) return;
    const gl = this.gl, p = this.progs.rub;
    gl.useProgram(p.p);
    for(let k = 0; k < 3; k++){
      this._fbo([this.G[k].n, this.Dn[k].n, this.Do[k].n]);
      this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uG', 1, this.G[k].c); this._setTex(p, 'uDn', 2, this.Dn[k].c); this._setTex(p, 'uDo', 3, this.Do[k].c);
      this._setU(p, { uPass: k }); this._draw();
      this.G[k].swap(); this.Dn[k].swap(); this.Do[k].swap();
    }
    this._fbo([this.water.n]);
    this._setTex(p, 'uWater', 0, this.water.c); this._setU(p, { uPass: 3 }); this._draw(); this.water.swap();
    this.dirty = true; this.sleeping = false;
  }

  // ---------- pas de simulation ----------
  _velPass(){
    const gl = this.gl, p = this.progs.vel, u = this.params;
    gl.useProgram(p.p); this._fbo([this.vel.n]);
    this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uVel', 1, this.vel.c);
    this._setTex(p, 'uG0', 2, this.G[0].c); this._setTex(p, 'uG1', 3, this.G[1].c); this._setTex(p, 'uG2', 4, this.G[2].c);
    this._setTex(p, 'uPaper', 5, this.paper); this._setTex(p, 'uFlow', 6, this.flow); this._setTex(p, 'uBlur', 7, this.blurB);
    this._setU(p, {
      uSize: [this.simW, this.simH], uDt: DT_SIM, uTilt: [this.tiltX, this.tiltY], uTiltGrav: u.tiltGrav,
      uPaperRelief: u.paperRelief, uGravity: u.gravity, uSigma: u.sigma, uCapSuction: u.capSuction, uSuctionDepth: u.suctionDepth,
      uEdgePull: u.edgePull, uPinning: u.pinning, uDrag: u.drag, uDragDepth: u.dragDepth, uDragMax: u.dragMax, uMarangoniP: u.marangoniP
    });
    this._draw(); this.vel.swap();
  }
  _advPass(){
    const gl = this.gl, p = this.progs.adv, u = this.params;
    gl.useProgram(p.p); this._fbo([this.water.n, this.G[0].n, this.G[1].n, this.G[2].n]);
    this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uVel', 1, this.vel.c);
    this._setTex(p, 'uG0', 2, this.G[0].c); this._setTex(p, 'uG1', 3, this.G[1].c); this._setTex(p, 'uG2', 4, this.G[2].c);
    this._setTex(p, 'uPaper', 5, this.paper); this._setTex(p, 'uFlow', 6, this.flow); this._setTex(p, 'uBlur', 7, this.blurB);
    this._setU(p, {
      uSize: [this.simW, this.simH], uDt: DT_SIM, uMarangoni: u.marangoni, uDiff: u.diff, uFloc: u.floc,
      uMob0: PROP.mob[0], uMob1: PROP.mob[1], uMob2: PROP.mob[2], uFlW0: PROP.floc[0], uFlW1: PROP.floc[1], uFlW2: PROP.floc[2]
    });
    this._draw(); this.water.swap(); this.G[0].swap(); this.G[1].swap(); this.G[2].swap();
  }
  _waterPass(){
    const gl = this.gl, p = this.progs.water, u = this.params;
    gl.useProgram(p.p); this._fbo([this.water.n]);
    this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uBlur', 1, this.blurB); this._setTex(p, 'uPaper', 2, this.paper); this._setTex(p, 'uFlow', 3, this.flow);
    this._setU(p, {
      uSize: [this.simW, this.simH], uDt: DT_SIM, uEvapDt: DT_SIM, uDryMul: this.dryMul, uAbsorb: u.absorb,
      uCapMin: u.capMin, uCapMax: u.capMax, uWick: u.wick, uEvapW: u.evapW, uEdgeEvap: u.edgeEvap, uEvapS: u.evapS
    });
    this._draw(); this.water.swap();
  }
  _settlePass(k){
    const gl = this.gl, p = this.progs.settle[k], u = this.params;
    gl.useProgram(p.p); this._fbo([this.G[k].n, this.Dn[k].n, this.Do[k].n]);
    this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uVel', 1, this.vel.c);
    this._setTex(p, 'uG', 2, this.G[k].c); this._setTex(p, 'uDn', 3, this.Dn[k].c); this._setTex(p, 'uDo', 4, this.Do[k].c);
    this._setTex(p, 'uPaper', 5, this.paper); this._setTex(p, 'uFlow', 6, this.flow); this._setTex(p, 'uBlur', 7, this.blurB);
    this._setU(p, {
      uSize: [this.simW, this.simH], uDt: DT_SIM, uDryMul: this.dryMul, uSettle: u.settle, uLiftDn: u.liftDn, uLiftDo: u.liftDo, uCure: u.cure,
      uDens: PROP.dens[k], uGran: PROP.gran[k], uStain: PROP.stain[k]
    });
    this._draw(); this.G[k].swap(); this.Dn[k].swap(); this.Do[k].swap();
  }
  probePoint(u, v){
    const gl = this.gl, p = this.progs.point;
    const x = clamp(Math.floor(u * this.simW), 0, this.simW - 1);
    const y = clamp(Math.floor(v * this.simH), 0, this.simH - 1);
    gl.useProgram(p.p); this._fbo([this.probeTex]); gl.viewport(0, 0, 1, 1);
    this._setTex(p, 'uWater', 0, this.water.c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uG' + i, 1 + i, this.G[i].c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uDn' + i, 4 + i, this.Dn[i].c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uDo' + i, 7 + i, this.Do[i].c);
    this._setU(p, { uPoint: [x, y] }); this._draw();
    const out = new Float32Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { water: out[0], absorbed: out[1], pigment: out[2], wet: out[3] };
  }
  _simStep(){
    this._velPass(); this._advPass(); this._waterPass();
    this._settlePass(0); this._settlePass(1); this._settlePass(2);
    this.steps++; this.simTime += DT_SIM; this.dirty = true;
  }
  halted(){return this===engine && (state.study?.paused || (Psy.active && Psy.show && Psy.paused))}
  advance(dtReal, paused){
    if(!paused && !this.halted())this.clock+=dtReal*1000;const now=this.clock;
    let k = 0;
    while(this.queue.length && k < 10){
      const c = this.queue[0];
      if(c.auto && (paused||this.halted()||now<c.at)){let i=this.queue.findIndex(v=>!v.auto);if(i<0)break;this.stampBrush(this.queue.splice(i,1)[0]);k++;continue;}
      this.queue.shift(); this.stampBrush(c); k++;
    }
    if(paused || this.sleeping) return;
    this.accum += dtReal;
    const h = 1 / STEP_HZ;
    let n = 0;
    while(this.accum >= h && n < (state.quality==="low"?1:2)){
      if(n === 0) this._runBlur();
      this._simStep(); this._grainsStep(); this.accum -= h; n++;
    }
    if(n >= 1) this.accum = Math.min(this.accum, h);
  }

  // ---------- optique & rendu ----------
  prepareFrame(){
    const gl = this.gl, p = this.progs.optics;
    gl.useProgram(p.p); this._fbo([this.Odo, this.Odn, this.Og]);
    this._setTex(p, 'uDo0', 0, this.Do[0].c); this._setTex(p, 'uDo1', 1, this.Do[1].c); this._setTex(p, 'uDo2', 2, this.Do[2].c);
    this._setTex(p, 'uDn0', 3, this.Dn[0].c); this._setTex(p, 'uDn1', 4, this.Dn[1].c); this._setTex(p, 'uDn2', 5, this.Dn[2].c);
    this._setTex(p, 'uG0', 6, this.G[0].c); this._setTex(p, 'uG1', 7, this.G[1].c); this._setTex(p, 'uG2', 8, this.G[2].c);
    this._setU(p, { uKM0: KM_MATS[0], uKM1: KM_MATS[1], uKM2: KM_MATS[2] });
    this._draw();
    this._copy(this.water.c, this.waterR);
    this.dirty = false;
  }
  render(outFbo, w, h, exportMode){
    const gl = this.gl, p = this.progs.render;
    gl.bindFramebuffer(gl.FRAMEBUFFER, outFbo || null); gl.viewport(0, 0, w, h);
    gl.useProgram(p.p);
    this._setTex(p, 'uOdo', 0, this.Odo); this._setTex(p, 'uOdn', 1, this.Odn); this._setTex(p, 'uOg', 2, this.Og);
    this._setTex(p, 'uWaterR', 3, this.waterR); this._setTex(p, 'uPaperR', 4, this.paperR); this._setTex(p, 'uBlur', 5, this.blurB);
    this._setU(p, {
      uRes: [w, h], uSheetPx: [this.sheetPxW, this.sheetPxH], uZoom: this.zoom, uPan: [this.panX, this.panY], uTilt: [this.tiltX, this.tiltY],
      uSimTexel: [1 / this.simW, 1 / this.simH], uRough: this.rough, uSeed: this.seed, uTime: this.simTime, uExport: exportMode ? 1 : 0, uStripes: this.stripes
    });
    this._draw();
  }

  _screenTex(w, h){
    const gl = this.gl, t = gl.createTexture();
    t._w = w; t._h = h;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  renderPsy(post){
    const gl = this.gl;
    if(!this.psyTex || this.psyTex._w !== this.resW || this.psyTex._h !== this.resH){
      if(this.psyTex) gl.deleteTexture(this.psyTex);
      if(this.psyFbo) gl.deleteFramebuffer(this.psyFbo);
      this.psyTex = this._screenTex(this.resW, this.resH);
      this.psyFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.psyFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.psyTex, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    this.render(this.psyFbo, this.resW, this.resH, 0);
    const p = this.progs.psy;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.resW, this.resH);
    gl.useProgram(p.p);
    this._setTex(p, 'uTex', 0, this.psyTex);
    this._setU(p, post);
    this._draw();
  }

  // ---------- sonde ----------
  probe(){
    if(!this.simW) return null;
    const gl = this.gl, p = this.progs.probe;
    gl.useProgram(p.p); this._fbo([this.probeTex]);
    const names = ['uG0', 'uG1', 'uG2', 'uDn0', 'uDn1', 'uDn2', 'uDo0', 'uDo1', 'uDo2'];
    this._setTex(p, 'uWater', 0, this.water.c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uG' + i, 1 + i, this.G[i].c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uDn' + i, 4 + i, this.Dn[i].c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uDo' + i, 7 + i, this.Do[i].c);
    this._setU(p, { uSize: [this.simW, this.simH], uOut: [4, 4] });
    this._draw();
    const buf = new Float32Array(64);
    gl.readPixels(0, 0, 4, 4, gl.RGBA, gl.FLOAT, buf);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let wS = 0, sS = 0, pS = 0, mx = 0;
    for(let i = 0; i < 64; i += 4){ wS += buf[i]; sS += buf[i + 1]; pS += buf[i + 2]; mx = Math.max(mx, buf[i + 3]); }
    return { wSum: wS, sSum: sS, pSum: pS, maxWS: mx };
  }

  // ---------- annulation (photographies 16 bits des dix nappes) ----------
  _snapTex(){ return this._tex(this.simW, this.simH, this.gl.RGBA16F, this.gl.HALF_FLOAT, this.gl.NEAREST); }
  pushUndo(){
    if(!this.simW||!this.maxUndo) return;
    const gl = this.gl, snap = { w: this._snapTex(), g: [0, 1, 2].map(() => this._snapTex()), dn: [0, 1, 2].map(() => this._snapTex()), doo: [0, 1, 2].map(() => this._snapTex()) };
    this._copy(this.water.c, snap.w);
    for(let i = 0; i < 3; i++){ this._copy(this.G[i].c, snap.g[i]); this._copy(this.Dn[i].c, snap.dn[i]); this._copy(this.Do[i].c, snap.doo[i]); }
    if(marks&&this===engine)snap.marks=marks.getContext('2d').getImageData(0,0,marks.width,marks.height);this.undoStack.push(snap);
    while(this.undoStack.length > this.maxUndo){
      const s = this.undoStack.shift();
      this._del(s.w); s.g.forEach(t => this._del(t)); s.dn.forEach(t => this._del(t)); s.doo.forEach(t => this._del(t));
    }
  }
  undo(){
    const s = this.undoStack.pop(); if(!s) return false;
    this.queue=this.queue.filter(c=>c.auto);if(this===engine&&marks){if(s.marks)marks.getContext('2d').putImageData(s.marks,0,0);else marks=null;this.shield=null;applyShield()}this._copy(s.w, this.water.c);
    for(let i = 0; i < 3; i++){ this._copy(s.g[i], this.G[i].c); this._copy(s.dn[i], this.Dn[i].c); this._copy(s.doo[i], this.Do[i].c); }
    this._clear(this.vel.c); this._clear(this.vel.n);
    this._del(s.w); s.g.forEach(t => this._del(t)); s.dn.forEach(t => this._del(t)); s.doo.forEach(t => this._del(t));
    this.dirty = true; this.wake();
    return true;
  }
  clearUndo(){
    for(const s of this.undoStack || []){
      this._del(s.w); s.g.forEach(t => this._del(t)); s.dn.forEach(t => this._del(t)); s.doo.forEach(t => this._del(t));
    }
    this.undoStack = [];
  }

  // ---------- lecture, sauvegarde, export ----------
  _readTex(tex, w, h){
    const gl = this.gl, f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    const out = new Float32Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
    return out;
  }
  _stateArrays(){
    const w = this.simW, h = this.simH, list = [];
    const push = t => list.push(this._readTex(t, w, h));
    push(this.water.c);
    for(let i = 0; i < 3; i++) push(this.G[i].c);
    for(let i = 0; i < 3; i++) push(this.Dn[i].c);
    for(let i = 0; i < 3; i++) push(this.Do[i].c);
    return list;
  }
  async saveBlob(meta){
    const w = this.simW, h = this.simH, arrs = this._stateArrays();
    const header = new TextEncoder().encode(JSON.stringify({
      format: 'aquarelle-mouillee/3', simW: w, simH: h, maxDim: this.maxDim, rough: this.rough, satin: this.satin, seed: this.seed,
      zoom: this.zoom, panX: this.panX, panY: this.panY, ...meta
    }));
    const hl = Math.ceil(header.length / 4) * 4;
    let total = 4 + hl; for(const a of arrs) total += a.byteLength;
    const buf = new ArrayBuffer(total); new DataView(buf).setUint32(0, header.length, true);
    new Uint8Array(buf, 4, header.length).set(header);
    let off = 4 + hl; for(const a of arrs){ new Float32Array(buf, off, a.length).set(a); off += a.byteLength; }
    const blob = new Blob([buf]);
    if(typeof CompressionStream !== 'undefined'){
      try { return await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob(); } catch(e){}
    }
    return blob;
  }
  async readFile(file){
    const buf = await file.arrayBuffer();
    let raw = buf;
    const magic = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
    if(magic[0] === 0x1f && magic[1] === 0x8b){
      if(typeof DecompressionStream === 'undefined') throw new Error('décompression gzip indisponible');
      raw = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }
    const dv = new DataView(raw), hlen = dv.getUint32(0, true);
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, hlen)));
    if(!Number.isInteger(header.simW)||!Number.isInteger(header.simH)||Math.min(header.simW,header.simH)<64||Math.max(header.simW,header.simH)!==header.maxDim||header.maxDim>1024)throw Error('dimensions invalides');
    if(!header.format || !String(header.format).startsWith('aquarelle-mouillee')) throw new Error('fichier non reconnu');
    const hl = Math.ceil(hlen / 4) * 4, n = header.simW * header.simH * 4, arrs = [];
    let off = 4 + hl; for(let i = 0; i < 10; i++){ arrs.push(new Float32Array(raw, off, n)); off += n * 4; }
    return { header, arrs };
  }
  restore(header, arrs){
    if(this.simW===header.simW&&this.simH===header.simH&&this.seed===header.seed){this.clearUndo();this.queue=this.queue.filter(c=>c.auto)}else{if(this===engine&&state.study)interruptStudy();this.initSheet({ maxDim: header.maxDim, rough: header.rough, satin: header.satin, seed: header.seed, aspect: header.simW / header.simH, stripes: false });}
    if(this.simW !== header.simW || this.simH !== header.simH) throw new Error('grille incompatible avec ce navigateur');
    const gl = this.gl, w = this.simW, h = this.simH;
    const put = (t, a) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, a); };
    put(this.water.c, arrs[0]);
    for(let i = 0; i < 3; i++) put(this.G[i].c, arrs[1 + i]);
    for(let i = 0; i < 3; i++) put(this.Dn[i].c, arrs[4 + i]);
    for(let i = 0; i < 3; i++) put(this.Do[i].c, arrs[7 + i]);
    this.zoom = header.zoom || 1; this.panX = header.panX || 0; this.panY = header.panY || 0; this.clampView();
    this._clear(this.vel.c); this._clear(this.vel.n);
    this.dirty = true; this.wake(); this._runBlur();
  }
  exportPNG(cb){
    const gl = this.gl;
    this.prepareFrame();
    const scale=Math.min(5,(state.quality==="high"?2560:1920)/Math.max(this.simW,this.simH));
    const ew = Math.round(this.simW * scale), eh = Math.round(this.simH * scale);
    const tex = this._tex(ew, eh, gl.RGBA8, gl.UNSIGNED_BYTE, gl.NEAREST), fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const prevT = [this.tiltX, this.tiltY]; this.tiltX = 0; this.tiltY = 0;
    this.render(fbo, ew, eh, 1);
    const raw = new Uint8Array(ew * eh * 4);
    gl.readPixels(0, 0, ew, eh, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    this.tiltX = prevT[0]; this.tiltY = prevT[1];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fbo);
    const idx = this.all.indexOf(tex); if(idx >= 0) this.all.splice(idx, 1); gl.deleteTexture(tex);
    const cv = document.createElement('canvas'); cv.width = ew; cv.height = eh;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(ew, eh), row = ew * 4;
    for(let y = 0; y < eh; y++) img.data.set(raw.subarray((eh - 1 - y) * row, (eh - y) * row), y * row);
    ctx.putImageData(img, 0, 0);
    cv.toBlob(b => { if(b) cb(b); }, 'image/png');
  }
  dispose(){
    this._disposeSheet();this.shield=null;
    if(this.whiteTex){ this.gl.deleteTexture(this.whiteTex); this.whiteTex = null; }
    this.queue = [];
  }
}
Engine.nextId = 1;
