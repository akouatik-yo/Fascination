// Abysses — rendu : liste des objets (drawList, drawMesh, drawPoints), passe de scène (drawScene), recopie (blit),
// puis render() : scène, lueurs, halo, brume des faisceaux, composition à l'écran. En WebGL 2 : luxPost() (halo, persistance, tirage).
// Contrat : RENDU.persistance(on), RENDU.lux, RENDU.reglages.
// Dépend de : abysses-gl.js, abysses-decor.js, abysses-etat.js.
'use strict';

let drawList=[];
function drawMesh(m){
  gl.bindBuffer(gl.ARRAY_BUFFER,m.bDyn);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,28,12);gl.vertexAttribPointer(2,1,gl.FLOAT,false,28,24);
  gl.bindBuffer(gl.ARRAY_BUFFER,m.bStat);
  gl.vertexAttribPointer(3,2,gl.FLOAT,false,24,0);gl.vertexAttribPointer(4,3,gl.FLOAT,false,24,8);gl.vertexAttribPointer(5,1,gl.FLOAT,false,24,20);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.bIdx);
  const M=m.mat;gl.uniform4fv(pT.loc('uGel'),M.gel);gl.uniform4fv(pT.loc('uPat'),M.pat);gl.uniform3fv(pT.loc('uEmisCol'),M.emis);
  if(M.opaque){gl.depthMask(true);gl.drawElements(gl.TRIANGLES,m.ni,gl.UNSIGNED_SHORT,0);}
  else{gl.depthMask(false);
    if(M.two){gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);gl.drawElements(gl.TRIANGLES,m.ni,gl.UNSIGNED_SHORT,0);
      gl.cullFace(gl.BACK);gl.drawElements(gl.TRIANGLES,m.ni,gl.UNSIGNED_SHORT,0);gl.disable(gl.CULL_FACE);}
    else gl.drawElements(gl.TRIANGLES,m.ni,gl.UNSIGNED_SHORT,0);}
}
function drawPoints(buf,n,emissive){
  if(n<=0)return;
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,12);gl.vertexAttribPointer(2,1,gl.FLOAT,false,32,28);
  gl.uniform1f(pP.loc('uEmissive'),emissive?1:0);gl.drawArrays(gl.POINTS,0,n);
}
// Une passe de scène. emisOnly : seule la lumière émise est rendue (les parties opaques la masquent toujours) — elle nourrit le halo.
function drawScene(tg,emisOnly){
  gl.bindFramebuffer(gl.FRAMEBUFFER,tg.fb);gl.viewport(0,0,tg.w,tg.h);
  const mrt=!!tg.tex2;
  if(mrt)gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
  gl.depthMask(true);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  if(mrt)gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE]);   // le décor n'émet pas : seule la couleur
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);
  if(!emisOnly)drawWorld();
  if(mrt){gl.bindFramebuffer(gl.FRAMEBUFFER,tg.fb);gl.viewport(0,0,tg.w,tg.h);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);}
  gl.useProgram(pT.p);attribs(6);
  gl.uniformMatrix4fv(pT.loc('uVP'),false,cam.VP);gl.uniform3fv(pT.loc('uCam'),cam.P);
  gl.uniform3fv(pT.loc('uLampPos'),lampPos);gl.uniform3fv(pT.loc('uLampCol'),lampCol);gl.uniform3fv(pT.loc('uLampDir'),lampAim);
  gl.uniform3fv(pT.loc('uAbs'),ABS);gl.uniform1f(pT.loc('uTime'),time);gl.uniform1f(pT.loc('uEmisOnly'),emisOnly?1:0);
  for(const a of drawList){gl.uniform1f(pT.loc('uVisibility'),a.vis??1);gl.uniform1f(pT.loc('uReach'),a.guide?Math.min(1,3.8/a.guide):1);gl.uniform4fv(pT.loc('uBio'),a.bio);gl.uniform3fv(pT.loc('uBioCol'),a.bioC);for(const m of a.meshes)drawMesh(m);}
  gl.depthMask(false);
  gl.useProgram(pP.p);giveLight(pP.loc);gl.uniform1f(pP.loc('spin'),turn);attribs(3);
  gl.uniformMatrix4fv(pP.loc('uVP'),false,cam.VP);gl.uniform3fv(pP.loc('uCam'),cam.P);
  gl.uniform3fv(pP.loc('uLampPos'),lampPos);gl.uniform3fv(pP.loc('uLampCol'),lampCol);gl.uniform3fv(pP.loc('uLampDir'),lampAim);gl.uniform3fv(pP.loc('uAbs'),ABS);
  gl.uniform3fv(pP.loc('uVel'),velocity);gl.uniform1f(pP.loc('uPx'),tg.h/(2*cam.tanH));gl.uniform1f(pP.loc('uFocus'),cam.focus);gl.uniform1f(pP.loc('uAper'),0.02);gl.uniform1f(pP.loc('uMaxPt'),MAXPT);
  if(!emisOnly){drawPoints(snowGL,Math.round(NS*snowAmount),false);}
  drawPoints(glowGL,nGlow,true);
  if(mrt)gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE]);
}
function blit(tg){
  gl.bindFramebuffer(gl.FRAMEBUFFER,tg?tg.fb:null);gl.viewport(0,0,tg?tg.w:canvas.width,tg?tg.h:canvas.height);
  gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3);
}
function render(){
  gl.bindBuffer(gl.ARRAY_BUFFER,snowGL);gl.bufferSubData(gl.ARRAY_BUFFER,0,snowBuf);

  if(nGlow>0){gl.bindBuffer(gl.ARRAY_BUFFER,glowGL);gl.bufferSubData(gl.ARRAY_BUFFER,0,gbuf.subarray(0,nGlow*8));}
  drawList=cast.filter(a=>a.draw).concat(liveKelp);if(fish.show)drawList.push(fish);if(site.dream&&!single&&stamp()%3!==1){drawList.push(shoal)}


  for(const a of drawList)a._d=v3.dist(a.pos,cam.P);
  drawList.sort((a,b)=>b._d-a._d);
  lights();drawScene(T.scene,false);
  if(LUX){luxPost();return;}

  // Halo : pyramide de réductions successives de la lumière émise, puis remontée additive
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(false);
  gl.useProgram(pB.p);attribs(1);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(pB.loc('uTex'),0);gl.uniform1f(pB.loc('uGain'),1);
  let src=T.scene;
  for(const b of T.b){gl.uniform1f(pB.loc("uGain"),src===T.scene?-1:1);gl.bindTexture(gl.TEXTURE_2D,src.tex);gl.uniform2f(pB.loc('uOff'),1/src.w,1/src.h);blit(b);src=b;}
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.uniform1f(pB.loc('uGain'),0.75);
  for(let i=T.b.length-1;i>0;i--){const s=T.b[i];gl.bindTexture(gl.TEXTURE_2D,s.tex);gl.uniform2f(pB.loc('uOff'),0.75/s.w,0.75/s.h);blit(T.b[i-1]);}
  gl.disable(gl.BLEND);
  mistPass();gl.useProgram(pC.p);bindBackdrop();
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,T.b[0].tex);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T.scene.tex);
  gl.uniform1i(pC.loc('uScene'),0);gl.uniform1i(pC.loc('uBloom'),1);gl.uniform2f(pC.loc('uTexel'),1/T.scene.w,1/T.scene.h);
  const aimF=Math.max(0.18,v3.dot(lampAim,cam.F));
  const beamX=v3.dot(lampAim,cam.R)/(aimF*cam.tanH),beamY=v3.dot(lampAim,cam.U)/(aimF*cam.tanH);
  gl.uniform2f(pC.loc('uBeam'),beamX,beamY);
  gl.uniform1f(pC.loc('uLamp'),lampEff);gl.uniform1f(pC.loc('uTime'),time);gl.uniform1f(pC.loc('uAspect'),cam.aspect);
  blit(null);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
}

// ── Après la scène, en WebGL 2 (LUX) : halo à 13 lectures, persistance, brume, composition avec tirage ──
let lastLux=0,persOn=1,persK=1;
function luxPass(pr,tg,set){
  gl.useProgram(pr.p);let unit=0;
  set((n,v)=>{const l=pr.loc(n);if(l==null)return;
    if(v instanceof WebGLTexture){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,v);gl.uniform1i(l,unit++);}
    else if(typeof v==='number')gl.uniform1f(l,v);else gl.uniform2fv(l,v);});
  blit(tg);
}
function luxPost(){
  const LA=LUMIERE_ABYSSES;
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(false);attribs(1);
  // halo : réductions 1/4 … 1/64 (la première lit la scène avec un pas double, moyenne de Karis), puis remontées pondérées
  let src=T.scene;
  T.Q.forEach((d,i)=>{const k=i?1:2;luxPass(LUXP.down,d,u=>{u('uT',src.tex);u('uTx',[k/src.w,k/src.h]);u('uFirst',i?0:1);});src=d;});
  let small=null;
  for(let i=T.Q.length-1;i>=0;i--){const d=T.U[i],cur=T.Q[i],sm=small||cur;
    luxPass(LUXP.up,d,u=>{u('uSmall',sm.tex);u('uCur',cur.tex);u('uTx',[1/sm.w,1/sm.h]);u('uW',LA.halo[i]||0);u('uK',small?1:0);});small=d;}
  // persistance : la lumière émise (seconde sortie de la scène) au tiers de la définition, puis les deux tampons
  luxPass(LUXP.emis,T.Eh,u=>{u('uT',T.scene.tex2);u('uTx',[1.5/T.scene.w,1.5/T.scene.h]);});
  const dt=paused?0:Math.min(.1,Math.max(0,time-lastLux));lastLux=time;
  if(dt>0)for(const [k,tau] of [['P1',.085],['P2',.5]]){
    const p=T[k];luxPass(LUXP.pers,T.S,u=>{u('uE',T.Eh.tex);u('uP',p.tex);u('uA',Math.exp(-dt/tau));});
    T[k]=T.S;T.S=p;
  }
  mistPass();
  persK=ease(persK,persOn,2.5,dt||0);
  const L=LUXP.comp.loc;
  luxPass(LUXP.comp,null,u=>{
    u('uScene',T.scene.tex);u('uBloom',small.tex);u('haze',T.emis.tex);u('field',stoneTex);u('uEh',T.Eh.tex);u('uP1',T.P1.tex);u('uP2',T.P2.tex);
    u('uTexel',[1/T.scene.w,1/T.scene.h]);u('uGain',bloom*.27);u('swim',v3.len(velocity));u('uTan',cam.tanH);u('uScatter',scatter);
    u('uTime',time);u('uAspect',cam.aspect);u('uLamp',lampEff);u('uPers',LA.pers*persK);u('uExpo',LA.expo*expoNow());u('uChaud',chaudNow());
    u('uKnee',LA.knee);u('uBlanc',LA.blanc);u('uAgx',LA.agx);
    const scale=canvas.width/Math.max(1,(canvas.clientWidth||innerWidth)*Math.min(window.devicePixelRatio||1,2));
    u('uSharp',LA.nettete*clamp((1/scale-1)*.5,0,.45));
  });
  for(let i=0;i<8;i++){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,null);}gl.activeTexture(gl.TEXTURE0);
}
// Exposition : 1 d'origine ; DECOR.exposition (descente, l'œil qui s'habitue) la module. Défini dans abysses-decor.js.
function expoNow(){return typeof DECOR!=='undefined'&&DECOR.expoNow?DECOR.expoNow():1}
function chaudNow(){return typeof DECOR!=='undefined'&&DECOR.chaudNow?DECOR.chaudNow():0}
const RENDU={
  // traînées lumineuses (persistance) : en marche par défaut en WebGL 2 ; sans effet en WebGL 1
  persistance(on){persOn=on?1:0;return !!LUX},
  get lux(){return LUX},
  reglages:LUMIERE_ABYSSES
};
