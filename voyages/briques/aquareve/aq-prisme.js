'use strict';
// aq-prisme.js — mode psychédélique : trois tableaux de lumière (spectacle) et atelier libre.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : aq-carnet.js
// ============================================================================
//  7ter. MODE PSYCHÉDÉLIQUE — spectacle de 3 tableaux & atelier libre
// ============================================================================
const PSY_CHARGES = {
  iris: { 1:0.4, 9:0.3, 3:0.3 }, neon: { 3:0.4, 9:0.3, 1:0.3 },
  spectre: { 1:0.4, 9:0.3, 0:0.3 }, orchidee: { 9:0.4, 0:0.3, 3:0.3 },
  abysse: { 0:0.4, 7:0.4, 2:0.2 }, aurore: { 3:0.3, 6:0.3, 9:0.4 },
  cristal: { 2:0.4, 0:0.3, 10:0.3 }, braise: { 8:0.4, 6:0.3, 4:0.3 }
};
const PSY_NAMES = ['Le nœud de lumière', 'La rivière intérieure', 'Le jardin des fréquences'];
const PSY_POST_DEFAULT = [
  { kaleido:true, mirror:true, sides:6, flow:false, chroma:0.4, pulse:0.3, halo:0.7, amount:0.6, sat:0.4, vignette:0.7 },
  { kaleido:false, mirror:false, sides:6, flow:true, chroma:0.5, pulse:0.3, halo:0.5, amount:0.6, sat:0.4, vignette:0.7 },
  { kaleido:true, mirror:true, sides:8, flow:false, chroma:0.6, pulse:0.4, halo:0.7, amount:0.6, sat:0.4, vignette:0.7 }
];
const Psy = { active:false, show:false, paused:false, tableau:0, phase:0, entered:false, sst:0, t:0, transition:0,
  charge:'iris', log:[], phases:[], post:Object.assign({ time:0 }, JSON.parse(JSON.stringify(PSY_POST_DEFAULT[0]))) };
function psyCharge(name){
  const a = new Array(12).fill(0), c = PSY_CHARGES[name] || PSY_CHARGES.iris;
  for(const k in c) a[Number(k)] = c[k];
  return a;
}
function psyOptions(){ return { maxDim: maxDimFor(), rough: 0, satin: 1, seed: 7.1 + Math.random() * 20, stripes: false }; }
function psyStatus(txt){ const el = $('psy-status-text'); if(el) el.innerHTML = txt; }
function psyShowStatus(on){ $('psy-status').classList.toggle('show', !!on); }
function psySay(txt){
  Psy.log.push(txt); if(Psy.log.length > 3) Psy.log.shift();
  const el = $('psy-note'); if(el) el.textContent = Psy.log.join(' · ');
}
function psyProgress(v){ const el = $('psy-status-text'); if(el) el.innerHTML = '<b>' + PSY_NAMES[Psy.tableau] + '</b> · ' + Math.round(v * 100) + ' %'; }
function psyPost(o){ Object.assign(Psy.post, o); psyButtons(); }
function psyButtons(){
  document.querySelectorAll('#psy-fx [data-fx]').forEach(b => b.classList.toggle('on', !!Psy.post[b.dataset.fx]));
  document.querySelectorAll('#psy-charges [data-charge]').forEach(b => b.classList.toggle('on', b.dataset.charge === Psy.charge));
}
function psyEnq(cmd, delay){
  if(Psy.show && Psy.paused) return;
  enq(engine, cmd, delay);
}
function psyStroke(from, to, o){
  const r = (o.radius ?? 10) * (Math.max(engine.simW, engine.simH) / 640) * 1.4;
  const dx = to[0]-from[0], dy = to[1]-from[1], len = Math.hypot(dx,dy) || 1;
  psyEnq({ mode:0, kind:o.kind ?? 0, x0:from[0]*engine.simW, y0:from[1]*engine.simH, x1:to[0]*engine.simW, y1:to[1]*engine.simH,
    dx:dx/len, dy:dy/len, radius:r, press:o.press ?? 0.6, arc:o.arc ?? 0, waterLoad:o.water ?? 0.4, pigLoad:o.pig ?? 0.8,
    waterT:0.62, pigT:0.72, load:o.load || ZERO12, seed:o.seed ?? 1.37 }, o.delay || 0);
}
function psyRect(rect, o){
  psyEnq({ mode:3, rect, rectSoft:o.soft ?? 0.018, fillW:o.water ?? 0.06, fillWRate:o.wr ?? 0.45, fill:o.fill || ZERO12, fillPRate:o.pr ?? 0.3 }, o.delay || 0);
}
function psyDrop(u, v, r, o){
  psyEnq({ mode:1, x0:u*engine.simW, y0:v*engine.simH, radius:r*(Math.max(engine.simW,engine.simH)/640), waterLoad:o.water ?? 0.9, pigLoad:o.pig ?? 0.8, load:o.load || ZERO12, seed:Math.random()*50 }, o.delay || 0);
}
function psyAbsorb(from, to, o){
  const dx = to[0]-from[0], dy = to[1]-from[1], len = Math.hypot(dx,dy) || 1;
  psyEnq({ mode:2, x0:from[0]*engine.simW, y0:from[1]*engine.simH, x1:to[0]*engine.simW, y1:to[1]*engine.simH,
    dx:dx/len, dy:dy/len, radius:(o.radius ?? 9)*(Math.max(engine.simW,engine.simH)/640)*1.4, press:0.8, absorb:o.amount ?? 0.06, load:ZERO12, waterLoad:0, pigLoad:0 }, o.delay || 0);
}
function psyTilt(x, y){ state.studyTiltX = x; state.studyTiltY = y; engine.wake(); }
function buildPsyTableau1(){
  return [
    { dur:24, name:'Halo & réserve', run(){
        psyPost({ kaleido:true, mirror:true, sides:6, flow:false, chroma:0.4, halo:0.7, pulse:0.3 });
        psyRect([0.18,0.18,0.82,0.82], { water:0.08, wr:0.4, fill:psyCharge('iris'), pr:0.3 });
        psyRect([0.32,0.32,0.68,0.68], { water:0.05, wr:0.3, fill:psyCharge('spectre'), pr:0.2, delay:400 });
        psyDrop(0.5,0.5, 12, { water:0.95, pig:0.05, load:psyCharge('cristal'), delay:800 });
        psySay('Je dépose un halo de pigments ; le centre reste une réserve de lumière.');
      } },
    { dur:26, name:'Spirales', run(){
        for(let k=0;k<7;k++){
          const a0=k*0.9, pts=14;
          for(let i=0;i<pts;i++){
            const t0=i/pts, t1=(i+1)/pts, r0=0.10+0.28*t0, r1=0.10+0.28*t1;
            const x0=0.5+Math.cos(a0+t0*2.4)*r0, y0=0.5+Math.sin(a0+t0*2.4)*r0;
            const x1=0.5+Math.cos(a0+t1*2.4)*r1, y1=0.5+Math.sin(a0+t1*2.4)*r1;
            psyStroke([x0,y0],[x1,y1], { radius:3.4, press:0.55, water:0.4, pig:0.8, kind:2, load:psyCharge(k%2?'orchidee':'neon'), delay:200+i*60+k*20 });
          }
        }
        psySay('Les spirales tournent autour du nœud ; le kaléidoscope les répète en secteurs.');
      } },
    { dur:26, name:'Auréoles', run(){
        psyPost({ chroma:0.6, pulse:0.5, halo:0.7 });
        for(let i=0;i<10;i++) psyDrop(0.25+Math.random()*0.5, 0.25+Math.random()*0.5, 4+Math.random()*5, { water:0.98, pig:0, load:ZERO12, delay:i*160 });
        psySay('Des gouttes claires repoussent le pigment : les auréoles irrégulières apparaissent.');
      } },
    { dur:26, name:'Coulure', run(){
        psyPost({ flow:true, sides:8, chroma:0.55, halo:0.6, pulse:0.35 });
        psyTilt(0.28,-0.22);
        psySay('J’incline : la couleur coule là où personne ne l’avait prévu.');
      } },
    { dur:26, name:'Reprises', run(){
        psyPost({ flow:false, sides:6, chroma:0.65, halo:0.7, pulse:0.55 });
        for(let k=0;k<5;k++) psyStroke([0.22,0.36+k*0.06],[0.78,0.36+k*0.06], { radius:5, press:0.6, water:0.32, pig:0.45, kind:1, load:psyCharge('iris'), delay:k*160 });
        psySay('Cinq reprises horizontales brisent les coulures.');
      } },
    { dur:26, name:'Points de lumière', run(){
        psyPost({ pulse:0.7, halo:0.8, chroma:0.5 });
        for(let i=0;i<16;i++) psyDrop(0.2+Math.random()*0.6, 0.2+Math.random()*0.6, 2+Math.random()*3, { water:0.7, pig:0.2, load:psyCharge('cristal'), delay:i*120 });
        psySay('Des points de cristal s’allument dans le nœud.');
      } },
    { dur:26, name:'Assombrissement', run(){
        psyPost({ pulse:0.5, halo:0.7, chroma:0.4, vignette:0.85 });
        psyRect([0.0,0.0,1.0,0.22], { water:0.04, wr:0.3, fill:psyCharge('abysse'), pr:0.2 });
        psyRect([0.0,0.78,1.0,1.0], { water:0.04, wr:0.3, fill:psyCharge('abysse'), pr:0.2, delay:200 });
        psySay('Le nœud s’enfonce doucement dans l’abysse.');
      } },
    { dur:24, name:'Séchage', run(){ engine.dryMul=2.4; psyTilt(0,0); psySay('Je laisse l’eau travailler seule.'); } }
  ];
}
function buildPsyTableau2(){
  return [
    { dur:26, name:'Bandes de rivière', run(){
        psyPost({ kaleido:false, mirror:false, flow:true, chroma:0.5, halo:0.5, pulse:0.3 });
        for(let k=0;k<6;k++) psyRect([0.0,0.08+k*0.14,1.0,0.18+k*0.14], { water:0.07, wr:0.4, fill:psyCharge(k%2?'abysse':'spectre'), pr:0.28, delay:k*80 });
        psySay('Six bandes de rivière ; le flux les fait onduler.');
      } },
    { dur:26, name:'Ondes', run(){
        for(let k=0;k<8;k++) for(let i=0;i<10;i++){
          const u0=i/10, u1=(i+1)/10;
          const y0=0.2+0.06*k+0.03*Math.sin(u0*6.28+k), y1=0.2+0.06*k+0.03*Math.sin(u1*6.28+k);
          psyStroke([u0,y0],[u1,y1], { radius:3.2, press:0.5, water:0.4, pig:0.75, kind:1, load:psyCharge(k%2?'aurore':'cristal'), delay:i*70+k*30 });
        }
        psySay('Les ondes se répondent ; le miroir les dédouble.');
      } },
    { dur:26, name:'Inclusions', run(){
        psyPost({ mirror:true, chroma:0.6, halo:0.6, pulse:0.4 });
        for(let i=0;i<12;i++) psyDrop(0.15+Math.random()*0.7, 0.2+Math.random()*0.6, 5+Math.random()*6, { water:0.95, pig:0.6, load:psyCharge(i%2?'orchidee':'neon'), delay:i*140 });
        psySay('Des inclusions de couleur se forment dans le courant.');
      } },
    { dur:26, name:'Reflets', run(){
        psyPost({ flow:true, mirror:true, chroma:0.55, halo:0.55, pulse:0.3 });
        for(let i=0;i<14;i++) psyStroke([0.22+i*0.042,0.4],[0.22+i*0.042,0.78], { radius:2.6, press:0.45, water:0.35, pig:0.8, kind:2, load:psyCharge('cristal'), delay:i*70 });
        psySay('Les reflets descendent ; la rivière les entraîne.');
      } },
    { dur:26, name:'Coulure inversée', run(){
        psyTilt(-0.3,0.24);
        psyPost({ flow:true, chroma:0.65, halo:0.6, pulse:0.4 });
        psySay('J’inverse la pente : la rivière change de direction.');
      } },
    { dur:26, name:'Reprises', run(){
        psyPost({ flow:false, mirror:true, chroma:0.6, halo:0.65, pulse:0.5 });
        for(let k=0;k<4;k++) psyStroke([0.18,0.3+k*0.12],[0.82,0.3+k*0.12], { radius:6, press:0.6, water:0.3, pig:0.4, kind:1, load:psyCharge('spectre'), delay:k*160 });
        psySay('Quatre reprises calment le courant.');
      } },
    { dur:24, name:'Étincelles', run(){
        psyPost({ pulse:0.6, halo:0.7, chroma:0.5 });
        for(let i=0;i<12;i++) psyDrop(0.2+Math.random()*0.6, 0.2+Math.random()*0.6, 1.8+Math.random()*2, { water:0.6, pig:0.3, load:psyCharge('neon'), delay:i*100 });
        psySay('Des étincelles de néon dans la rivière.');
      } },
    { dur:24, name:'Séchage', run(){ engine.dryMul=2.4; psyTilt(0,0); psySay('La rivière se retire.'); } }
  ];
}
function buildPsyTableau3(){
  return [
    { dur:26, name:'Mandala', run(){
        psyPost({ kaleido:true, sides:8, mirror:true, chroma:0.6, halo:0.7, pulse:0.4, flow:false });
        for(let k=0;k<8;k++){
          const a=k*0.7854;
          psyStroke([0.5,0.5],[0.5+Math.cos(a)*0.26, 0.5+Math.sin(a)*0.26], { radius:4.5, press:0.6, water:0.45, pig:0.85, kind:2, load:psyCharge(k%2?'orchidee':'aurore'), delay:k*80 });
        }
        psySay('Le mandala s’ouvre en huit pétales.');
      } },
    { dur:26, name:'Pétales', run(){
        for(let k=0;k<8;k++){
          const a=k*0.7854;
          for(let i=0;i<6;i++){
            const t0=i/6, t1=(i+1)/6, r0=0.18+0.16*t0, r1=0.18+0.16*t1;
            const x0=0.5+Math.cos(a+0.22*t0)*r0, y0=0.5+Math.sin(a+0.22*t0)*r0;
            const x1=0.5+Math.cos(a+0.22*t1)*r1, y1=0.5+Math.sin(a+0.22*t1)*r1;
            psyStroke([x0,y0],[x1,y1], { radius:3, press:0.5, water:0.4, pig:0.8, kind:2, load:psyCharge('orchidee'), delay:i*60+k*20 });
          }
        }
        psySay('Les pétales se fanent en franges chromatiques.');
      } },
    { dur:26, name:'Franges', run(){
        psyPost({ chroma:0.8, halo:0.7, pulse:0.5, sides:8 });
        for(let i=0;i<10;i++) psyDrop(0.2+Math.random()*0.6, 0.2+Math.random()*0.6, 4+Math.random()*4, { water:0.9, pig:0.3, load:psyCharge(i%2?'braise':'neon'), delay:i*140 });
        psySay('Des franges de lumière se détachent du mandala.');
      } },
    { dur:26, name:'Pulsation', run(){ psyPost({ pulse:0.8, halo:0.7, chroma:0.6, sides:8 }); psySay('Le jardin respire ; la pulsation change la lumière.'); } },
    { dur:26, name:'Pollen', run(){
        for(let i=0;i<24;i++) psyDrop(0.18+Math.random()*0.64, 0.18+Math.random()*0.64, 1.2+Math.random()*2, { water:0.6, pig:0.5, load:psyCharge(i%3?'cristal':'aurore'), delay:i*80 });
        psySay('Le pollen de lumière se dépose.');
      } },
    { dur:26, name:'Crépuscule', run(){
        psyPost({ pulse:0.6, halo:0.7, chroma:0.5, vignette:0.9 });
        psyRect([0.0,0.0,1.0,0.18], { water:0.04, wr:0.3, fill:psyCharge('abysse'), pr:0.2 });
        psyRect([0.0,0.82,1.0,1.0], { water:0.04, wr:0.3, fill:psyCharge('abysse'), pr:0.2, delay:200 });
        psySay('Le jardin s’efface dans le crépuscule.');
      } },
    { dur:24, name:'Séchage', run(){ engine.dryMul=2.4; psyTilt(0,0); psySay('Le dernier tableau reste à la feuille.'); } }
  ];
}
Psy.phases = [buildPsyTableau1(), buildPsyTableau2(), buildPsyTableau3()];
Psy.finishTableau = function(){if(!this.dirty)rememberPlate(PSY_NAMES[this.tableau]);
  if(grandTour&&!this.dirty&&this.tableau===2){launch('isle',true);return;}if(this.dirty){this.show=false;this.paused=true;psySay("Ta feuille reste ouverte.");return;}if(this.tableau < 2){
    this.tableau++; this.transition = 6; this.t = 0; this.phase = 0; this.entered = false; this.sst = 0;
    engine.initSheet(psyOptions());
    canvas.style.transition = 'opacity .6s ease'; canvas.style.opacity = '0';
    setTimeout(() => { canvas.style.opacity = '1'; }, 60);
    psyPost(PSY_POST_DEFAULT[this.tableau]);
    psyStatus('<b>' + PSY_NAMES[this.tableau] + '</b> · le peintre s’apprête');
    psySay('Nouveau tableau : ' + PSY_NAMES[this.tableau]);
  } else {
    this.show = false; this.paused = true;
    psyStatus('<b>Spectacle terminé</b> · tu peux recommencer ou passer à l’atelier');
    psySay('Les trois tableaux sont terminés. La feuille reste à toi.');
  }
};
Psy.update = function(dt){
  if(!this.active) return;
  this.post.time += dt * (0.5 + this.post.amount * 0.8);
  if(this.show && !this.paused){
    this.t += dt;
    if(this.transition > 0){ this.transition -= dt; if(this.transition <= 0){ this.phase = 0; this.entered = false; this.sst = 0; } return; }
    const phases = this.phases[this.tableau], ph = phases[this.phase];
    if(!ph){ this.finishTableau(); return; }
    if(!this.entered){
      this.entered = true; this.sst = 0;
      psyStatus('<b>' + PSY_NAMES[this.tableau] + '</b> · ' + ph.name);
      const adapt = ph.check ? ph.check() : undefined;
      ph.run(adapt);
    }
    this.sst += dt;
    if(this.sst >= ph.dur){ this.phase++; this.entered = false; this.sst = 0; }
    const total = phases.reduce((a,p) => a + p.dur, 0);
    psyProgress((this.t % (total + 6)) / (total + 6));
  }
};
Psy.uniforms = function(){
  const p = this.post;
  return { uRes:[engine.resW, engine.resH], uTime:p.time, uAmount:p.amount, uChroma:p.chroma, uPulse:p.pulse,
    uHalo:p.halo, uKaleido:p.kaleido ? 1 : 0, uMirror:p.mirror ? 1 : 0, uFlow:p.flow ? 1 : 0,
    uSat:p.sat, uVignette:p.vignette, uSides:p.sides };
};
function psyOpenPanel(){ $('psy-panel').classList.add('show'); document.body.classList.add('psy-open'); }
function startPsyShow(){
  try { if(state.study && state.study.cleanup) state.study.cleanup(); } catch(e){}
  interruptStudy();
  engine.initSheet(psyOptions()); engine.dryMul = 1; engine.wake();
  state.opened = true; state.paused = false; state.hasPainted = true; state.cycle = false;
  CARNET.active = null; document.body.classList.remove('carnet-live');
  Psy.active = true; Psy.show = true; Psy.paused = false; Psy.tableau = 0; Psy.phase = 0; Psy.entered = false; Psy.sst = 0; Psy.t = 0; Psy.transition = 0; Psy.log = []; Psy.dirty = false;
  psyPost(PSY_POST_DEFAULT[0]);
  psyStatus('<b>' + PSY_NAMES[0] + '</b> · le spectacle commence');
  psyProgress(0);
  psyOpenPanel(); psyShowStatus(true); cClose();
  Ambience.start('psy');
  psySay('Le spectacle alterne trois tableaux. Touche la feuille pour prendre le pinceau : il se met en pause.');
}
function startPsyAtelier(){
  try { if(state.study && state.study.cleanup) state.study.cleanup(); } catch(e){}
  interruptStudy();
  engine.initSheet(psyOptions()); engine.dryMul = 1; engine.wake();
  state.opened = true; state.paused = false; state.hasPainted = true; state.cycle = false;
  CARNET.active = null; document.body.classList.remove('carnet-live');
  Psy.active = true; Psy.show = false; Psy.paused = false; Psy.tableau = 0; Psy.phase = 0; Psy.entered = false; Psy.sst = 0; Psy.t = 0; Psy.dirty = false;
  Ambience.start('psy');
  psyPost(PSY_POST_DEFAULT[0]);
  psyStatus('<b>Atelier psychédélique</b> · peins librement');
  psyOpenPanel(); psyShowStatus(true); cClose();
  psySay('Atelier libre : choisis une charge, un effet de lumière, puis peins.');
}
function togglePsyPause(){
  if(!Psy.active) return;
  if(!Psy.show){changePage(()=>startPsyShow());return;}
  Psy.paused = !Psy.paused;
  psyStatus(Psy.paused ? '<b>Spectacle en pause</b> · l’eau continue' : '<b>' + PSY_NAMES[Psy.tableau] + '</b> · le spectacle reprend');
  psySay(Psy.paused ? 'Le spectacle attend ; l’eau continue son chemin.' : 'Le spectacle reprend.');
}
function psyNext(){
  if(!Psy.active) return;
  const go = () => { Psy.tableau = (Psy.tableau + 1) % 3; Psy.phase = 0; Psy.entered = false; Psy.sst = 0; Psy.t = 0; Psy.transition = 0; Psy.dirty = false; engine.initSheet(psyOptions()); psyPost(PSY_POST_DEFAULT[Psy.tableau]); psyStatus('<b>' + PSY_NAMES[Psy.tableau] + '</b> · ' + (Psy.show ? 'spectacle' : 'atelier')); };
  if(Psy.dirty) ask('Ta peinture sera remplacée par le tableau suivant. Continuer ?', go); else go();
}
function psyPrev(){
  if(!Psy.active) return;
  const go = () => { Psy.tableau = (Psy.tableau + 2) % 3; Psy.phase = 0; Psy.entered = false; Psy.sst = 0; Psy.t = 0; Psy.transition = 0; Psy.dirty = false; engine.initSheet(psyOptions()); psyPost(PSY_POST_DEFAULT[Psy.tableau]); psyStatus('<b>' + PSY_NAMES[Psy.tableau] + '</b> · ' + (Psy.show ? 'spectacle' : 'atelier')); };
  if(Psy.dirty) ask('Ta peinture sera remplacée par le tableau précédent. Continuer ?', go); else go();
}
function setPsyCharge(name){
  if(name!=="iris")rainbow=false;Psy.charge = name; state.loadVec = psyCharge(name); state.loadStrength = 1; state.pigId = state.loadVec.indexOf(Math.max(...state.loadVec));
  state.tool = 'brush'; state.loadName = 'charge ' + name; refreshUI(); psyButtons();
  psySay('Charge « ' + name + ' » prête : ' + Object.keys(PSY_CHARGES[name] || {}).map(i => PIGMENTS[Number(i)].code).join(' + ') + '.');
}
function togglePsyFx(name){ Psy.post[name] = !Psy.post[name]; psyButtons(); psySay((Psy.post[name] ? 'Effet ' : 'Effet désactivé ') + '« ' + name + ' »'); }
function initPsy(){
  document.querySelectorAll('#psy-panel [data-psy]').forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.psy;
    if(a === 'show') changePage(()=>startPsyShow());
    else if(a === 'atelier') changePage(()=>startPsyAtelier());
    else if(a === 'pause') togglePsyPause();
    else if(a === 'next') psyNext();
    else if(a === 'prev') psyPrev();
  }));
  document.querySelectorAll('#psy-charges [data-charge]').forEach(b => b.addEventListener('click', () => setPsyCharge(b.dataset.charge)));
  document.querySelectorAll('#psy-fx [data-fx]').forEach(b => b.addEventListener('click', () => togglePsyFx(b.dataset.fx)));
  $('psy-amount').addEventListener('input', e => { Psy.post.amount = Number(e.target.value) / 100; $('psy-amount-v').textContent = e.target.value; });
  $('psy-speed').addEventListener('input', e => { $('psy-speed-v').textContent = e.target.value; });
  $('psy-sides').addEventListener('input', e => { Psy.post.sides = Number(e.target.value); $('psy-sides-v').textContent = e.target.value; psyButtons(); });
  $('psy-close').addEventListener('click', () => { $('psy-panel').classList.remove('show'); psyShowStatus(false); document.body.classList.remove('psy-open'); });
  $('btn-psy').addEventListener('click', () => {
    if(Psy.active){
      $('psy-panel').classList.toggle('show');
      const on = $('psy-panel').classList.contains('show');
      psyShowStatus(on);
      document.body.classList.toggle('psy-open', on);
    }
    else {cOpen();tab(2);}
  });
  $('c-open-psy').addEventListener('click', () => { cClose(); startPsyShow(); });
  psyButtons();
}
