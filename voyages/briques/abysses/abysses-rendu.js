// Abysses — rendu : liste des objets (drawList, drawMesh, drawPoints), passe de scène (drawScene), recopie (blit),
// puis render() : scène, lueurs, halo, brume des faisceaux, composition à l'écran.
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
  gl.depthMask(true);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);
  if(!emisOnly)drawWorld();gl.useProgram(pT.p);attribs(6);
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
