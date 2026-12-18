'use strict';
// aq-carnet.js — carnet du printemps : peintres, versions A / B humides, contemplation, initialisation du carnet.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : aq-gestes.js, aq-etudes.js
// ============================================================================
//  7bis. LE CARNET DU PRINTEMPS — trois peintres, une feuille à quatre mains
// ============================================================================
const CARNET = { active:null, protect:true, zones:[], lastWet:null, lastName:'', contemplation:false,
  compare:{ active:false, eng:null, A:null, B:null, split:0.5 } };
const CARNET_WORKS = { isle:{ name:'L’Isle au petit matin', sub:'rivière & brume', dur:118 },
  wood:{ name:'Après la pluie', sub:'sous-bois & quartz', dur:124 },
  sky:{ name:'La page que tu n’avais pas prévue', sub:'ciel renversé', dur:104 } };
function cClose(){stopCountdown(); $('c-cover').classList.add('closed');document.body.classList.toggle('carnet-live',!!CARNET.active); }
function cOpen(){fold();closeMenus();unveil();$('c-panel').classList.remove('show');$('c-cover').classList.remove('closed');$('c-close-cover').hidden=!state.opened;clearTimeout(autoStart)}
function cSay(txt){
  if(!state.study || !state.study.log) return;
  state.study.log.push(txt);
  if(state.study.log.length > 6) state.study.log.shift();
  const el = $('c-decisions');
  if(el) el.innerHTML = '<b>Décisions du peintre</b> — ' + state.study.log.map(x => x).join(' · ');
}
function cStatus(txt){ const el = $('c-status'); if(el) el.innerHTML = txt; }
function cProgress(v){ const el = $('c-progress'); if(el) el.style.width = Math.round(Math.min(1, Math.max(0, v)) * 100) + '%'; }
function updateCarnetUI(){
  const P = state.study;
  const live = !!CARNET.active;
  $('c-protect').classList.toggle('on', CARNET.protect);
  $('c-protect').textContent = CARNET.protect ? 'Protégé' : 'Sans protection';
  const dot = $('c-dot'); if(dot) dot.classList.toggle('work', !!(P && P.active && !P.paused));
  if(P && P.active){
    $('c-pause-painter').textContent = P.paused ? 'Rendre le pinceau' : 'Prendre le pinceau';
    $('c-pause-painter').classList.toggle('warn', !P.paused);
    $('c-take-hand').classList.toggle('on', P.paused);
  } else if(live){
    $('c-pause-painter').textContent = 'Relancer le peintre';
  }
  const A = CARNET.compare.A ? 'A conservé' : 'A vide';
  const B = CARNET.compare.B ? 'B conservé' : 'B vide';
  $('c-version-info').textContent = A + ' · ' + B + (CARNET.protect ? ' · ajouts protégés' : '');
  cProgress(P&&!P.active?1:P?.progress?.()||0);
}
function startWork(id){launch(id)}
function cGuard(cb){changePage(cb)}
function pausePainter(v){
  const P = state.study;
  if(!P || !P.active) return;
  P.paused = (v === undefined) ? !P.paused : v;
  if(!P.paused){fold();cStatus('Le peintre reprend');applyShield();P.resume?.();hideLater=setTimeout(()=>{if(!P.paused)$("btn-hide").click()},4400)}else CARNET.contemplation=false; if(P.paused) cSay('Je m’arrête un instant ; l’eau continue son chemin.');
  else cSay('Je reprends, en tenant compte de ce que tu as posé.');
  updateCarnetUI();
}
function takeHand(){unveil();
  if(!CARNET.active)return;
  CARNET.contemplation = false;
  pausePainter(true);
  cStatus('<b>Ta main</b> · le peintre attend · l’eau continue');
  captionShow('Le peintre attend. L’eau continue de bouger.', 3600);
}
function toggleProtect(){
  CARNET.protect = !CARNET.protect;
  cSay(CARNET.protect ? 'Tes ajouts sont protégés : j’éviterai ces zones.' : 'Protection désactivée : je peux reprendre partout.');
  updateCarnetUI();
}
function makePainter(id){
  const P = { id, active:true, paused:false, st:0, sst:0, entered:false, wet:new Float32Array(24*24), zones:[], log:[], progress(){ return this.total ? (this.st / this.total) : 0; }, total:0 };
  const W = 24, H = 24;
  P.wetAt = (u, v) => { const x = Math.min(W-1, Math.max(0, Math.floor(u*W))), y = Math.min(H-1, Math.max(0, Math.floor(v*H))); return P.wet[y*W+x]; };
  P.noteWet = (u, v, r, amount) => {
    const x = Math.floor(u*W), y = Math.floor(v*H), rr = Math.max(1, Math.round(r*W));
    for(let j=-rr;j<=rr;j++) for(let i=-rr;i<=rr;i++){
      const xx = x+i, yy = y+j; if(xx<0||yy<0||xx>=W||yy>=H) continue;
      const d = Math.hypot(i,j)/(rr||1); if(d<=1) P.wet[yy*W+xx] = Math.min(1.6, P.wet[yy*W+xx] + amount*(1-d*0.6));
    }
  };
  P.updateWet = dt => { for(let i=0;i<P.wet.length;i++) P.wet[i] = Math.max(0, P.wet[i] - dt*0.028); };
  P.enq = (cmd, delay) => {
    if(cmd.mode===4)cmd.mask=engine.maskTex;
    if(cmd.rect)cmd.rect=[cmd.rect[0],1-cmd.rect[3],cmd.rect[2],1-cmd.rect[1]];
    if(cmd.y0!=null)cmd.y0=engine.simH-cmd.y0;if(cmd.y1!=null)cmd.y1=engine.simH-cmd.y1;
    enq(engine, cmd, delay);
    if(cmd.mode === 0){
      const u = (cmd.x0+cmd.x1)/2 / engine.simW, v = (cmd.y0+cmd.y1)/2 / engine.simH;
      P.noteWet(u, v, (cmd.radius||4)/engine.simW, (cmd.waterLoad||0.4)*0.7);
    } else if(cmd.mode === 3){
      const u = (cmd.rect[0]+cmd.rect[2])/2, v = (cmd.rect[1]+cmd.rect[3])/2;
      P.noteWet(u, v, 0.12, (cmd.fillW||0.05)*4);
    }
  };
  P.stroke = (from, to, o) => {
    const r = (o.radius ?? 10) * (Math.max(engine.simW, engine.simH) / 640) * 1.4;
    const dx = to[0]-from[0], dy = to[1]-from[1], len = Math.hypot(dx,dy) || 1;
    P.enq({ mode:0, kind:o.kind ?? 0, x0:from[0]*engine.simW, y0:from[1]*engine.simH, x1:to[0]*engine.simW, y1:to[1]*engine.simH,
      dx:dx/len, dy:dy/len, radius:r, press:o.press ?? 0.7, arc:o.arc ?? 0, waterLoad:o.water ?? 0.5, pigLoad:o.pig ?? 0.8,
      waterT:0.62, pigT:0.72, load:o.load || ZERO12, seed:o.seed ?? 1.37 }, o.delay || 0);
  };
  P.rect = (rect, o) => P.enq({ mode:3, rect, rectSoft:o.soft ?? 0.018, fillW:o.water ?? 0.06, fillWRate:o.wr ?? 0.45, fill:o.fill || ZERO12, fillPRate:o.pr ?? 0.3 }, o.delay || 0);
  P.mass = (rect, o) => P.enq({ mode:4, maskCh:o.ch ?? -1, rect, rectSoft:0.015, fillW:o.water ?? 0.07, fillWRate:o.wr ?? 0.5, fill:o.fill || ZERO12, fillPRate:o.pr ?? 0.32, part:0 }, o.delay || 0);
  P.drop = (u, v, r, o) => P.enq({ mode:1, x0:u*engine.simW, y0:v*engine.simH, radius:r*(Math.max(engine.simW,engine.simH)/640), waterLoad:o.water ?? 0.9, pigLoad:o.pig ?? 0.8, load:o.load || ZERO12, seed:Math.random()*50 }, o.delay || 0);
  P.absorb = (from, to, o) => {
    const dx = to[0]-from[0], dy = to[1]-from[1], len = Math.hypot(dx,dy) || 1;
    P.enq({ mode:2, x0:from[0]*engine.simW, y0:from[1]*engine.simH, x1:to[0]*engine.simW, y1:to[1]*engine.simH,
      dx:dx/len, dy:dy/len, radius:(o.radius ?? 9)*(Math.max(engine.simW,engine.simH)/640)*1.4, press:0.8, absorb:o.amount ?? 0.06, load:ZERO12, waterLoad:0, pigLoad:0 }, o.delay || 0);
  };
  P.maskDisc = (u, v, r) => {
    const w = 256, h = 256, data = new Uint8Array(w*h*4);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const uu=(x+0.5)/w, vv=1-(y+0.5)/h, d=Math.hypot(uu-u,vv-v), o=(y*w+x)*4;
      const inside = d < r; data[o]=inside?0:255; data[o+1]=inside?0:255; data[o+2]=inside?0:255; data[o+3]=inside?0:255;
    }
    return engine.makeMaskTex(w,h,data);
  };
  P.cleanup = () => { engine.setMask(null); P.active = false; };
  // ---------- les trois séances ----------
  const L = (i, v) => { const a = ZERO12.slice(); a[i] = v; return a; };
  const mix = (arr) => { const a = ZERO12.slice(); arr.forEach(([i,v]) => a[i]=v); return a; };
  const skyLoad = mix([[0,0.34],[2,0.30],[7,0.16],[6,0.10]]);
  const cloudLoad = mix([[0,0.20],[2,0.34],[7,0.22]]);
  const bankLoad = mix([[10,0.34],[5,0.20],[3,0.14],[6,0.08]]);
  const bankDark = mix([[7,0.28],[10,0.26],[6,0.12]]);
  const waterLoad = mix([[0,0.22],[2,0.34],[10,0.18]]);
  const foamLoad = mix([[2,0.12],[0,0.10]]);
  const woodLoad = mix([[10,0.30],[7,0.18],[5,0.12]]);
  const mossLoad = mix([[10,0.40],[3,0.16],[5,0.10]]);
  const leafLoad = mix([[6,0.36],[7,0.22],[3,0.08]]);
  const quartzLoad = mix([[2,0.14]]);
  const sky2Load = mix([[1,0.44],[9,0.30]]);
  const ringLoad = mix([[9,0.34],[8,0.18]]);
  const coralLoad = mix([[9,0.44],[8,0.30]]);
  const lemonLoad = mix([[3,0.30],[4,0.14]]);

  if(id === 'isle'){
    P.total = 8;
    P.phases = [
      { dur:7.5, name:'ciel d’averse', run(){
          for(let k=0;k<7;k++){ P.rect([0.02,0.02,0.98,0.34], { water:0.075, wr:0.46, fill:skyLoad, pr:0.30, delay:k*90 }); }
          P.rect([0.02,0.30,0.98,0.52], { water:0.055, wr:0.40, fill:cloudLoad, pr:0.22, delay:620 });
          cSay('Le ciel se charge en masses larges ; je garde une percée de lumière au centre.');
        } },
      { dur:8.5, name:'réserve de brume', run(){
          const disc = P.maskDisc(0.53, 0.38, 0.16);
          engine.setMask(disc);
          P.mass([0.0,0.0,1.0,1.0], { ch:0, water:0.055, wr:0.40, fill:mix([[0,0.30],[2,0.28],[7,0.12]]), pr:0.22, delay:60 });
          P.mass([0.0,0.30,1.0,0.60], { ch:0, water:0.04, wr:0.34, fill:cloudLoad, pr:0.18, delay:420 });
          engine.setMask(null); 
          P.absorb([0.30,0.42],[0.70,0.42], { radius:22, amount:0.045, delay:120 });
          cSay('La brume reste intacte : je ne touche pas le blanc, je laisse l’eau relier les berges.');
        } },
      { dur:8.0, name:'berges', check(){
          const wet = P.wetAt(0.2,0.65)+P.wetAt(0.8,0.65);
          if(wet > 0.7) cSay('Les berges sont encore très humides : je diffère les arbres sombres.');
        }, run(){
          P.rect([0.0,0.50,0.30,0.92], { water:0.09, wr:0.42, fill:bankLoad, pr:0.32, delay:0 });
          P.rect([0.70,0.50,1.0,0.92], { water:0.09, wr:0.42, fill:bankLoad, pr:0.32, delay:80 });
          P.rect([0.02,0.56,0.26,0.78], { water:0.07, wr:0.34, fill:bankDark, pr:0.22, delay:420 });
          P.rect([0.74,0.56,0.98,0.78], { water:0.07, wr:0.34, fill:bankDark, pr:0.22, delay:520 });
          P.stroke([0.08,0.56],[0.08,0.80], { radius:7, press:0.7, water:0.4, pig:0.75, kind:2, load:bankDark, delay:900 });
          P.stroke([0.22,0.58],[0.22,0.84], { radius:5, press:0.55, water:0.35, pig:0.65, kind:2, load:bankDark, delay:1050 });
          P.stroke([0.90,0.58],[0.90,0.82], { radius:6, press:0.6, water:0.4, pig:0.7, kind:2, load:bankDark, delay:1200 });
          cSay('Les arbres naissent légers : trois verticales, pas davantage.');
        } },
      { dur:9.0, name:'rivière', check(){
          const wet = P.wetAt(0.5,0.62);
          if(wet > 0.55){ cSay('La rivière est encore brillante : je raccourcis les reflets pour ne pas les noyer.'); return 0.6; }
          cSay('La rivière est prête : je peux allonger les reflets.');
          return 1;
        }, run(short){
          P.rect([0.18,0.58,0.82,0.94], { water:0.085, wr:0.45, fill:waterLoad, pr:0.28, delay:0 });
          for(let i=0;i<14;i++){
            const u = 0.24 + i*0.038;
            P.stroke([u,0.63],[u,0.63 + (0.16 + 0.12*Math.sin(i*1.7))*short], { radius:2.6, press:0.5, water:0.35, pig:0.8, kind:2, load:waterLoad, delay:200 + i*70 });
          }
          state.studyTiltX = 0.22; state.studyTiltY = -0.30;
          cSay('J’incline doucement : la couleur descend et les reflets s’étirent.');
        } },
      { dur:8.0, name:'reflets brisés', check(){
          const wet = P.wetAt(0.5,0.7);
          if(wet < 0.12) cSay('Le film est déjà satiné : les reprises horizontales resteront nettes.');
          else cSay('Le film est encore libre : je travaille en tranche pour casser les reflets.');
        }, run(){
          for(let k=0;k<4;k++) P.stroke([0.22,0.66+k*0.055],[0.78,0.66+k*0.055], { radius:5, press:0.55, water:0.32, pig:0.45, kind:1, load:waterLoad, delay:k*180 });
          P.stroke([0.26,0.76],[0.74,0.76], { radius:7, press:0.6, water:0.28, pig:0.5, kind:1, load:foamLoad, delay:800 });
          cSay('Quatre reprises horizontales : la rivière respire.');
        } },
      { dur:7.0, name:'brume & lumière', check(){
          const wet = P.wetAt(0.5,0.45);
          if(wet < 0.08) cSay('La brume est presque sèche : je ne touche plus à sa lumière.');
        }, run(){
          P.drop(0.50,0.44, 7, { water:0.9, pig:0.02, load:mix([[2,0.08]]), delay:0 });
          P.drop(0.57,0.42, 5, { water:0.85, pig:0.02, load:mix([[2,0.06]]), delay:280 });
          P.stroke([0.46,0.37],[0.62,0.37], { radius:4, press:0.4, water:0.3, pig:0.2, kind:2, load:mix([[2,0.10]]), delay:600 });
          cSay('Deux gouttes claires dans la brume : le blanc reste le blanc.');
        } },
      { dur:6.0, name:'rares détails', check(){
          const wet = P.wetAt(0.35,0.78);
          if(wet > 0.5) cSay('Je renonce au détail de berge : la page est déjà chargée.');
        }, run(){
          P.stroke([0.34,0.72],[0.39,0.71], { radius:2.2, press:0.45, water:0.3, pig:0.7, kind:2, load:bankDark, delay:0 });
          P.stroke([0.61,0.72],[0.65,0.715], { radius:2.2, press:0.45, water:0.3, pig:0.7, kind:2, load:bankDark, delay:200 });
          P.stroke([0.50,0.30],[0.53,0.30], { radius:1.6, press:0.35, water:0.2, pig:0.5, kind:2, load:mix([[7,0.4]]), delay:500 });
          cSay('Deux ombres de berge et un oiseau : le tableau est fini.');
        } },
      { dur:12.0, name:'séchage', run(){ engine.dryMul = 2.2; state.studyTiltX = 0; state.studyTiltY = 0; cSay('Je laisse l’eau travailler seule.'); }, check(){ engine.dryMul = 2.2; } },
    ];
  }
  if(id === 'wood'){
    P.total = 8;
    P.phases = [
      { dur:8.0, name:'sous-bois', run(){
          for(let k=0;k<7;k++) P.rect([0.0,0.0,1.0,1.0], { water:0.075, wr:0.42, fill:woodLoad, pr:0.26, delay:k*70 });
          P.rect([0.0,0.0,1.0,0.35], { water:0.05, wr:0.32, fill:mix([[10,0.36],[7,0.22]]), pr:0.18, delay:500 });
          cSay('Le sous-bois se construit en masses sombres et tièdes.');
        } },
      { dur:8.5, name:'mousses', run(){
          for(let i=0;i<9;i++){
            const u = 0.12 + (i%5)*0.18 + (Math.sin(i)*0.03), v = 0.55 + Math.floor(i/5)*0.22 + Math.cos(i)*0.03;
            P.drop(u, v, 12 + (i%3)*5, { water:0.95, pig:0.9, load:mossLoad, delay:i*110 });
          }
          cSay('Les mousses boivent ; je laisse les auréoles se former.');
        } },
      { dur:7.5, name:'quartz', check(){
          const wet = P.wetAt(0.66,0.40);
          if(wet < 0.12) cSay('La zone du quartz est sèche : la lumière du papier restera pure.');
        }, run(){
          const disc = P.maskDisc(0.66,0.40, 0.075);
          engine.setMask(disc);
          P.mass([0.0,0.0,1.0,1.0], { ch:0, water:0.04, wr:0.30, fill:mix([[10,0.26],[7,0.14]]), pr:0.16, delay:0 });
          engine.setMask(null); 
          P.absorb([0.60,0.36],[0.72,0.44], { radius:10, amount:0.03, delay:200 });
          cSay('Le quartz est une réserve : je ne le peins pas, je le laisse être.');
        } },
      { dur:9.0, name:'feuille de chêne', check(){
          const wet = P.wetAt(0.38,0.62);
          if(wet > 0.62){ cSay('La zone est détrempée : je diffère la feuille et je la réduis.'); return 0.7; }
          cSay('La zone est prête : la feuille peut prendre sa forme.');
          return 1;
        }, run(short){
          const cx=0.38, cy=0.62, Lf=0.22*short, Wf=0.11*short;
          P.stroke([cx-Lf*0.55,cy],[cx+Lf*0.55,cy], { radius:7, press:0.7, water:0.5, pig:0.9, kind:0, load:leafLoad, delay:0 });
          for(let k=0;k<5;k++){
            const t = -0.45 + k*0.22, off = (0.7 + 0.3*Math.sin(k*2.1))*Wf;
            P.stroke([cx+Lf*t, cy],[cx+Lf*t+0.035*short, cy-off], { radius:3.2, press:0.55, water:0.4, pig:0.8, kind:0, load:leafLoad, delay:120+k*90 });
            P.stroke([cx+Lf*t, cy],[cx+Lf*t+0.03*short, cy+off], { radius:3.0, press:0.55, water:0.4, pig:0.75, kind:0, load:leafLoad, delay:140+k*90 });
          }
          P.drop(cx+0.03, cy+0.03, 4, { water:0.9, pig:0.1, load:mix([[2,0.06]]), delay:700 });
          cSay('La feuille est posée en terre cuite ; une auréole claire en marque le bord.');
        } },
      { dur:7.5, name:'brosse sèche', run(){
          for(let k=0;k<5;k++) P.stroke([0.08,0.72+k*0.04],[0.92,0.72+k*0.04], { radius:5, press:0.7, water:0.14, pig:0.75, kind:3, load:mix([[7,0.32],[10,0.24]]), delay:k*120 });
          P.stroke([0.10,0.88],[0.90,0.88], { radius:7, press:0.8, water:0.12, pig:0.7, kind:3, load:mix([[7,0.30],[10,0.22]]), delay:700 });
          cSay('La brosse sèche saute les creux : la litière devient rugueuse.');
        } },
      { dur:6.0, name:'présence vivante', check(){
          const wet = P.wetAt(0.78,0.70);
          if(wet > 0.5){ cSay('Je déplace la présence vers une zone plus reposée.'); return true; }
          return false;
        }, run(moved){
          const u = moved ? 0.76 : 0.74, v = moved ? 0.66 : 0.70;
          P.stroke([u-0.006,v],[u+0.006,v], { radius:1.3, press:0.4, water:0.3, pig:0.9, kind:2, load:coralLoad, delay:0 });
          P.stroke([u,v-0.006],[u,v+0.004], { radius:1.1, press:0.4, water:0.3, pig:0.85, kind:2, load:mix([[8,0.6],[9,0.4]]), delay:90 });
          cSay('Une toute petite présence, à découvrir en approchant.');
        } },
      { dur:6.0, name:'lumière', check(){ const wet = P.wetAt(0.5,0.5); if(wet < 0.1) cSay('La lumière du papier tient ; je ne surtravaille pas.'); }, run(){
          P.drop(0.18,0.30, 5, { water:0.8, pig:0.05, load:mix([[3,0.10]]), delay:0 });
          cSay('Une dernière goutte claire, pour que le blanc respire.');
        } },
      { dur:14.0, name:'séchage', run(){ engine.dryMul = 2.2; cSay('Je laisse l’averse s’éloigner.'); }, check(){ engine.dryMul = 2.2; } },
    ];
  }
  if(id === 'sky'){
    P.total = 7;
    P.phases = [
      { dur:8.0, name:'réserve du disque', run(){
          const disc = P.maskDisc(0.5,0.46, 0.22);
          engine.setMask(disc);
          for(let k=0;k<7;k++) P.mass([0.0,0.0,1.0,1.0], { ch:0, water:0.08, wr:0.46, fill:sky2Load, pr:0.30, delay:k*80 });
          engine.setMask(null); 
          P.rect([0.0,0.62,1.0,1.0], { water:0.06, wr:0.4, fill:mix([[1,0.24],[9,0.22],[4,0.10]]), pr:0.22, delay:600 });
          cSay('Un disque de lumière reste intact : tout le reste peut devenir ciel.');
        } },
      { dur:9.0, name:'traînées', check(){
          const wet = P.wetAt(0.5,0.5);
          if(wet > 0.8) cSay('La page est très humide : je raccourcis les traînées et je laisse l’eau bifurquer.');
        }, run(){
          for(let k=0;k<11;k++){
            const u = 0.06 + k*0.085;
            P.stroke([u,0.20],[u+0.035*Math.sin(k),0.82], { radius:3.4, press:0.55, water:0.45, pig:0.85, kind:2, load:sky2Load, delay:k*90 });
          }
          state.studyTiltX = -0.32; state.studyTiltY = 0.18;
          cSay('J’incline : les traînées deviennent une pluie renversée.');
        } },
      { dur:8.0, name:'auréoles', check(){
          const wet = P.wetAt(0.5,0.55);
          if(wet < 0.18){ cSay('Le film est trop sec pour une auréole : j’y dépose d’abord une goutte d’eau.'); return true; }
          if(wet > 0.9){ cSay('La page est encore trop libre : j’attends un battement.'); return false; }
          cSay('Le moment est bon : une goutte claire va repousser le pigment.');
          return false;
        }, run(dry){
          if(dry) P.drop(0.5,0.55, 8, { water:0.98, pig:0, load:ZERO12, delay:0 });
          for(let i=0;i<6;i++){
            const u = 0.28 + (i%3)*0.2, v = 0.34 + Math.floor(i/3)*0.28;
            P.drop(u, v, 6 + (i%2)*4, { water:0.98, pig:0, load:ZERO12, delay:300 + i*160 });
          }
          cSay('Les gouttes claires repoussent le pigment : des auréoles irrégulières apparaissent.');
        } },
      { dur:7.0, name:'trait corail', check(){
          const wet = P.wetAt(0.5,0.5);
          if(wet > 0.85) cSay('Je garde le trait court : la page est déjà saturée.');
        }, run(){
          P.stroke([0.22,0.76],[0.78,0.24], { radius:5.5, press:0.72, water:0.5, pig:0.95, kind:0, load:coralLoad, delay:0 });
          P.stroke([0.26,0.80],[0.74,0.28], { radius:3.0, press:0.5, water:0.4, pig:0.9, kind:2, load:mix([[8,0.4],[9,0.6]]), delay:450 });
          cSay('Un trait corail coupe la composition : il n’appartient à aucun paysage.');
        } },
      { dur:7.5, name:'disque & lumière', run(){
          P.drop(0.5,0.46, 10, { water:0.9, pig:0, load:ZERO12, delay:0 });
          P.drop(0.42,0.52, 5, { water:0.85, pig:0.04, load:lemonLoad, delay:250 });
          P.absorb([0.62,0.34],[0.66,0.38], { radius:8, amount:0.05, delay:600 });
          cSay('Le disque est encore blanc : c’est lui qui donne sa force au reste.');
        } },
      { dur:6.0, name:'signature', run(){
          P.stroke([0.86,0.90],[0.92,0.88], { radius:1.6, press:0.4, water:0.25, pig:0.8, kind:2, load:mix([[7,0.6]]), delay:0 });
          cSay('Une signature minuscule, pour que la page sache qu’elle a été regardée.');
        } },
      { dur:14.0, name:'séchage', run(){ engine.dryMul = 2.2; state.studyTiltX = 0; state.studyTiltY = 0; cSay('Je laisse le ciel se poser.'); }, check(){ engine.dryMul = 2.2; } },
    ];
  }
  P.update = (dt, now) => {
    if(P.paused) return;
    P.updateWet(dt);
    const ph = P.phases[P.st];
    if(!ph){ P.active = false; return; }
    if(!P.entered){ P.entered = true; P.sst = 0; cStatus('<b>' + CARNET_WORKS[P.id].name + '</b> · ' + ph.name);
      const adapt = ph.check ? ph.check() : undefined; ph.run(adapt); }
    P.sst += dt;
    if(P.sst >= ph.dur){ P.st++; P.entered = false; P.sst = 0; if(P.st >= P.phases.length){ P.active = false; cSay('L’œuvre est terminée. Elle reste à la feuille.'); cStatus('<b>Œuvre terminée</b> · ' + CARNET_WORKS[P.id].name); } }
    updateCarnetUI();
  };
  P.cleanup = () => { engine.setMask(null); P.active = false; };
  return P;
}

// ---------- versions humides, comparaison ----------
async function cSaveWet(silent){if(state.study?.active)pausePainter(true);CARNET.contemplation=false;
  try {
    const blob = await engine.saveBlob(headerMeta());
    CARNET.compare.A = blob;CARNET.compare.B=null;
    CARNET.lastName = (state.study && state.study.name) || (CARNET.active ? CARNET_WORKS[CARNET.active].name : 'feuille');
    CARNET.lastWet = blob;
    if(!silent) toast('État humide conservé (A) : eau, pigments et couvercle.', null, 2000);
    updateCarnetUI();
  } catch(e){ if(!silent) toast('Conservation impossible : ' + (e.message || e), null, 2800); }
}
async function cVersion(dir){
  if(!CARNET.compare.A){ toast('Garde d’abord un état humide (A).', null, 1800); return; }
  if(state.study && state.study.active) pausePainter(true);if(Psy.active){Psy.paused=true;Psy.dirty=true;}
  toast('Je restaure A, j’incline à ' + (dir < 0 ? 'gauche' : 'droite') + ', puis je laisse l’eau travailler…', null, 2600);
  try {
    const { header, arrs } = await engine.readFile(CARNET.compare.A);
    engine.restore(header, arrs);
    state.userTiltX = dir * 0.46; state.userTiltY = -0.18;
    engine.tiltX = dir * 0.46; engine.tiltY = -0.18; engine.wake();
    const versionPaper=engine.paper;setTimeout(async () => {
      if(versionPaper!==engine.paper)return;try {
        const blob = await engine.saveBlob(headerMeta());
        CARNET.compare.B = blob;
        toast('Version B conservée après inclinaison ' + (dir < 0 ? 'gauche' : 'droite') + '.', null, 2200);
        updateCarnetUI();
      } catch(e){ toast('Version impossible : ' + (e.message || e), null, 2600); }
    }, 4200);
  } catch(e){ toast('Restauration impossible : ' + (e.message || e), null, 2800); }
}
async function cCompare(){
  if(!CARNET.compare.B)CARNET.compare.B=CARNET.compare.A;if(!CARNET.compare.A || !CARNET.compare.B){ toast('Conserve d’abord A et une version B.', null, 2000); return; }
  if(state.study && state.study.active) pausePainter(true);if(Psy.active){Psy.paused=true;Psy.dirty=true;}
  try {
    $('c-panel').classList.remove('show');if(!CARNET.compare.eng){
      const cv = $('compare-canvas');
      cv.classList.add('show');
      CARNET.compare.eng = new Engine(cv, { maxUndo:0, maxDim: engine.maxDim });
    }
    const e2 = CARNET.compare.eng;
    $('compare-canvas').classList.add('show');
    const a=await engine.readFile(CARNET.compare.A);engine.restore(a.header,a.arrs);engine.tiltX=-.36;engine.tiltY=0; const { header, arrs } = await engine.readFile(CARNET.compare.B);
    e2.resizeCanvas(); e2.restore(header, arrs);
    e2.zoom = engine.zoom; e2.panX = engine.panX; e2.panY = engine.panY; e2.tiltX=-engine.tiltX;e2.tiltY=engine.tiltY;
    e2.resW = engine.resW; e2.resH = engine.resH; e2.sheetPxW = engine.sheetPxW; e2.sheetPxH = engine.sheetPxH;
    e2.dirty = true; e2.prepareFrame();
    $('zoomAB').value=engine.zoom;$('cmp-split').value=50;CARNET.compare.active = true;
    $('compare-canvas').classList.add('show');
    $('c-split').classList.add('show'); $('c-compare-ui').classList.add('show');
    cSplit(0.5);
    cStatus('<b>Comparaison</b> · A à gauche, B à droite · même cadrage');
    toast('A à gauche, B à droite. Faites glisser le séparateur.', null, 2200);
  } catch(e){ toast('Comparaison impossible : ' + (e.message || e), null, 3000); }
}
function cSplit(v){
  CARNET.compare.split = Math.min(0.96, Math.max(0.04, v));
  $('compare-canvas').style.clipPath = 'inset(0 0 0 ' + (CARNET.compare.split*100).toFixed(1) + '%)';
  $('c-split').style.left = 'calc(' + (CARNET.compare.split*100).toFixed(1) + '% )';
}
function cQuitCompare(keepB){
  if(CARNET.compare.active){const e=CARNET.compare.eng;const paper=engine.paper;const a=engine.saveBlob(headerMeta()),b=e.saveBlob(headerMeta());a.then(x=>CARNET.compare.A=x);b.then(x=>CARNET.compare.B=x);if(keepB){engine.restore({simW:e.simW,simH:e.simH,seed:e.seed,zoom:e.zoom,panX:e.panX,panY:e.panY},e._stateArrays())}e._disposeSheet();keepB=false;touched=true;state.userTiltX=0;state.userTiltY=0;}
  CARNET.compare.active = false;
  $('compare-canvas').classList.remove('show');
  $('c-split').classList.remove('show'); $('c-compare-ui').classList.remove('show');
  if(keepB && CARNET.compare.B){
    engine.readFile(CARNET.compare.B).then(({ header, arrs }) => { engine.restore(header, arrs); engine.zoom = 1; engine.panX = 0; engine.panY = 0; toast('Version B reprise sur la feuille.', null, 1800); }).catch(()=>{});
  }
}
async function cResume(which){
  const blob = which === 'A' ? CARNET.compare.A : CARNET.compare.B;
  if(!blob){ toast('Aucune version ' + which + ' conservée.', null, 1600); return; }
  if(state.study && state.study.active) pausePainter(true);if(Psy.active){Psy.paused=true;Psy.dirty=true;}
  try { const { header, arrs } = await engine.readFile(blob); engine.restore(header, arrs); toast('Version ' + which + ' reprise.', null, 1600); }
  catch(e){ toast('Reprise impossible : ' + (e.message || e), null, 2400); }
}


// ---------- contemplation & démarrage du carnet ----------
function cContemplate(){choose(pages[0][0][0],true)}
function startNextCarnet(){let a=pages.flat().map(p=>p[0]).filter(id=>!id.startsWith('fx')||id==='fx0');launch(a[(a.indexOf(CARNET.active)+1)%a.length],true)}
function initCarnet(){
  document.querySelectorAll('#c-cover .c-work').forEach(b => b.addEventListener('click', () => startWork(b.dataset.work)));
  $('c-open-blank').addEventListener('click', () => choose('blank'));
  $('c-close-cover').addEventListener('click', () => { cClose(); $('c-panel').classList.remove('show'); });
  $('c-contemplate').addEventListener('click', cContemplate);
  $('btn-carnet').addEventListener('click', () => {
    cOpen();
  });
  $('cmp-split').addEventListener('input', e => cSplit(Number(e.target.value) / 100));
  $('c-pause-painter').addEventListener('click', () => {
    if(CARNET.active && state.study && state.study.active){if(state.study.paused)pausePainter(false);else takeHand()}
    else if(CARNET.active){ choose(CARNET.active); }
  });
  $('c-take-hand').addEventListener('click', takeHand);
  $('c-protect').addEventListener('click', toggleProtect);
  $('c-panel').addEventListener('pointerdown', e => e.stopPropagation());
  $('c-save-wet').addEventListener('click', () => cSaveWet(false));
  $('c-version-l').addEventListener('click', () => cVersion(-1));
  $('c-version-r').addEventListener('click', () => cVersion(1));
  $('c-compare').addEventListener('click', cCompare);
  $('c-resume-a').addEventListener('click', () => cResume('A'));
  $('c-resume-b').addEventListener('click', () => cResume('B'));
  $('c-export-oeuvre').addEventListener('click', () => { $('act-png').click(); });
  $('c-close-panel').addEventListener('click', () => $('c-panel').classList.remove('show'));
  $('cmp-a').addEventListener('click', () => cQuitCompare(false));
  $('cmp-b').addEventListener('click', () => cQuitCompare(true));
  $('cmp-tilt-l').addEventListener('click', () => { engine.tiltX = -0.4; engine.tiltY = -0.2; engine.wake(); });
  $('cmp-tilt-r').addEventListener('click', () => { engine.tiltX = 0.4; engine.tiltY = -0.2; engine.wake(); });
  $('cmp-quit').addEventListener('click', () => cQuitCompare(false));
  updateCarnetUI();
}
