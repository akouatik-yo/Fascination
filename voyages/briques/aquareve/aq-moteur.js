'use strict';
// aq-moteur.js — `Engine` : le moteur de la feuille est celui de la brique ../aquarelle/aquarelle.js (AQUARELLE.Moteur : simulation WebGL 2, grille MAC, trois couches de pigments,
// trois papiers, annulation, sauvegarde .aqm) ; ici : la qualité par appareil et la classe fille qui branche les crochets propres à Aquarêve (carnet, repères de protection,
// pause des études, réglage de qualité) et le post-traitement du Prisme (`renderPsy`).
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : ../aquarelle/aquarelle.js (AQUARELLE.Moteur), aq-nuanceurs.js (FS_PSY), aq-pigments.js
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
    pixels: q => q === 'low' ? 430000 : q === 'high' ? 2650000 : telephone ? 760000 : mobile ? 1300000 : 1480000,
    conseil: ips => ips < 22 ? 'low' : null,
  };
}

const AQ_APPAREIL = qualiteAppareil();

class Engine extends AQUARELLE.Moteur {
  _initPrograms(){ super._initPrograms(); this.progs.psy = this._mk(FS_PSY); }
  constructor(canvas, opts = {}){ super(canvas, opts); this.psyTex = null; this.psyFbo = null; }
  // crochets de l'hôte (la brique en prévoit un par comportement qui dépend de l'application)
  _maxPix(){ return this.aux ? 650000 : AQ_APPAREIL.pixels(state.quality); }
  _pasParImage(){ return state.quality === "low" ? 1 : 2; }
  _exportMax(){ return state.quality === "high" ? 2560 : 1920; }
  _protege(){ return CARNET.protect; }
  _surGeste(cmd){ if(this === engine && CARNET.active) mark(cmd); }
  halted(){ return this === engine && (state.study?.paused || (Psy.active && Psy.show && Psy.paused)); }
  _surInstantane(snap){ if(marks && this === engine) snap.marks = marks.getContext('2d').getImageData(0, 0, marks.width, marks.height); }
  _surRestauration(s){ if(this === engine && marks){ if(s.marks) marks.getContext('2d').putImageData(s.marks, 0, 0); else marks = null; this.shield = null; applyShield(); } }
  _avantRestauration(){ if(this === engine && state.study) interruptStudy(); }

  // ---------- post-traitement du Prisme ----------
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
}
