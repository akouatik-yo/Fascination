'use strict';
// aq-scenes.js — masques de scène, lavis et traits, partitions du printemps (`riverBook`, `makeSpringScene`), masques psychédéliques, embellissements, `prism()`.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : aq-etudes-donnees.js
function colorMask(eng, draw){
  const w=eng.simW*2,h=eng.simH*2;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently:true });
  x.clearRect(0,0,w,h); x.save(); x.translate(0,h);x.scale(w,-h); draw(x); x.restore();
  const im = x.getImageData(0,0,w,h), d = im.data;
  for(let i=0;i<d.length;i+=4){ const a=d[i+3]; d[i]=a; d[i+1]=a; d[i+2]=a; d[i+3]=255; }
  return eng.makeMaskTex(w,h,d);
}
function poly(x, pts, close = true){ x.beginPath(); x.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++) x.lineTo(pts[i][0],pts[i][1]); if(close)x.closePath(); }
function pathFill(x, pts){ poly(x,pts,true); x.fillStyle='#fff'; x.fill(); }
function ellipseMask(x,cx,cy,rx,ry,rot=0){ x.beginPath(); x.ellipse(cx,cy,rx,ry,rot,0,Math.PI*2); x.fillStyle='#fff'; x.fill(); }
function sceneMasks(eng,id){
  const out={};
  if(id==='isle'){
    out.sky=colorMask(eng,x=>{
      pathFill(x,[[0,0],[1,0],[1,.40],[.82,.38],[.68,.43],[.5,.40],[.32,.44],[.17,.39],[0,.42]]);
      x.globalCompositeOperation='destination-out'; ellipseMask(x,.66,.24,.135,.065,-.08); ellipseMask(x,.55,.27,.11,.045,.12); x.globalCompositeOperation='source-over';
    });
    out.hill=colorMask(eng,x=>{ pathFill(x,[[0,.37],[.12,.34],[.23,.36],[.36,.31],[.49,.36],[.62,.32],[.75,.35],[.88,.30],[1,.34],[1,.47],[0,.48]]); });
    out.bank=colorMask(eng,x=>{ pathFill(x,[[0,.42],[.18,.40],[.31,.43],[.39,.48],[.34,.58],[.20,.60],[0,.56]]); pathFill(x,[[1,.39],[.86,.41],[.73,.45],[.66,.51],[.72,.59],[.86,.57],[1,.53]]); });
    out.river=colorMask(eng,x=>{
      x.beginPath(); x.moveTo(.43,.405); x.bezierCurveTo(.53,.46,.35,.56,.43,.67); x.bezierCurveTo(.49,.78,.38,.88,.42,1);
      x.lineTo(.73,1); x.bezierCurveTo(.67,.87,.79,.77,.70,.65); x.bezierCurveTo(.62,.54,.76,.48,.62,.405); x.closePath(); x.fillStyle='#fff'; x.fill();
      x.globalCompositeOperation='destination-out'; x.beginPath(); x.moveTo(.452,.435); x.bezierCurveTo(.52,.50,.40,.58,.46,.68); x.bezierCurveTo(.49,.77,.44,.88,.465,.985); x.lineTo(.49,.985); x.bezierCurveTo(.48,.88,.53,.78,.50,.68); x.bezierCurveTo(.44,.58,.57,.51,.49,.435); x.closePath(); x.fill(); x.globalCompositeOperation='source-over';
    });
    out.canopy=colorMask(eng,x=>{
      for(const [cx,cy,rx,ry] of [[.10,.37,.15,.12],[.28,.39,.10,.075],[.77,.37,.12,.09],[.94,.36,.14,.12],[.14,.52,.12,.08],[.87,.50,.11,.08]]) ellipseMask(x,cx,cy,rx,ry,-.1);
    });
    out.trunk=colorMask(eng,x=>{
      x.lineCap='round';x.lineJoin='round';x.strokeStyle='#fff';x.lineWidth=.015;
      for(const q of [[.07,.34,.10,.57],[.24,.36,.20,.51],[.93,.33,.89,.53],[.81,.35,.84,.50]]){x.beginPath();x.moveTo(q[0],q[1]);x.lineTo(q[2],q[3]);x.stroke();}
    });
  } else if(id==='rain'){
    out.floor=colorMask(eng,x=>{ pathFill(x,[[0,.38],[.18,.30],[.37,.36],[.54,.27],[.72,.36],[.90,.28],[1,.34],[1,1],[0,1]]); });
    out.moss=colorMask(eng,x=>{
      for(const [cx,cy,rx,ry,r] of [[.12,.48,.22,.11,-.1],[.34,.67,.20,.10,.2],[.78,.46,.23,.13,.12],[.89,.74,.20,.11,-.15],[.52,.84,.26,.11,.08],[.16,.90,.20,.10,-.2]]) ellipseMask(x,cx,cy,rx,ry,r);
    });
    out.leaf=colorMask(eng,x=>{
      x.save();x.translate(.53,.52);x.rotate(-.35);x.beginPath();x.moveTo(0,.29);
      x.bezierCurveTo(-.25,.19,-.31,-.08,-.21,-.26);x.lineTo(-.13,-.17);x.lineTo(-.11,-.32);x.lineTo(-.02,-.22);
      x.lineTo(.04,-.37);x.lineTo(.11,-.22);x.lineTo(.23,-.30);x.lineTo(.20,-.15);x.bezierCurveTo(.34,-.04,.26,.23,0,.29);x.closePath();x.fillStyle='#fff';x.fill();x.restore();
    });
    out.litter=colorMask(eng,x=>{ x.lineCap='round';x.strokeStyle='#fff';x.lineWidth=.013;for(const q of [[.08,.77,.35,.69],[.65,.86,.94,.77],[.12,.59,.28,.55],[.7,.62,.93,.67],[.35,.95,.55,.90]]){x.beginPath();x.moveTo(q[0],q[1]);x.quadraticCurveTo((q[0]+q[2])/2,q[1]-.03,q[2],q[3]);x.stroke();} });
  } else {
    out.night=colorMask(eng,x=>{
      pathFill(x,[[0,0],[1,0],[1,.75],[.83,.72],[.65,.78],[.48,.70],[.30,.77],[.15,.70],[0,.75]]);
      x.globalCompositeOperation='destination-out'; ellipseMask(x,.71,.22,.115,.115); x.globalCompositeOperation='source-over';
    });
    out.water=colorMask(eng,x=>{ pathFill(x,[[0,.76],[.15,.70],[.30,.77],[.48,.70],[.65,.78],[.83,.72],[1,.75],[1,1],[0,1]]); });
    out.flower=colorMask(eng,x=>{
      for(let i=0;i<6;i++){const a=i*Math.PI/3; x.save();x.translate(.34,.57);x.rotate(a);ellipseMask(x,0,-.105,.055,.14,0);x.restore();}
      ellipseMask(x,.34,.57,.048,.048);
    });
    out.stem=colorMask(eng,x=>{x.beginPath();x.moveTo(.34,.60);x.bezierCurveTo(.28,.71,.40,.79,.34,.90);x.lineTo(.37,.90);x.bezierCurveTo(.43,.79,.32,.71,.37,.60);x.fillStyle='#fff';x.fill();});
    out.stars=colorMask(eng,x=>{for(const [a,b,r] of [[.12,.20,.012],[.26,.12,.007],[.46,.24,.009],[.55,.14,.006],[.89,.17,.011],[.82,.31,.006],[.10,.39,.007]]) ellipseMask(x,a,b,r,r,0);});
  }
  return out;
}
function wash(eng,mask,load,water=0.06,density=0.28,repeat=5,delay=0,opts={}){
  const target=load.map(x=>x*.76);
  for(let i=0;i<repeat;i++) enq(eng,{mode:4,maskCh:0,mask:mask,fill:target,fillW:water,fillWRate:opts.wr??.38,fillPRate:opts.pr??density,shield:opts.shield??1},delay+i*(opts.gap??75));
}
function stroke(eng,pts,load,opts={}){
  if(pts.length>15)pts=simplify(pts.map(([x,y])=>({x,y})),.0016,true).map(({x,y})=>[x,y]);const p=pts.map(q=>[q[0]*eng.simW,(1-q[1])*eng.simH]);
  const radius=(opts.width??.014)*Math.min(eng.simW,eng.simH);
  let arc=0,delay=opts.delay??0;
  for(let j=1;j<p.length;j++){
    const ax=p[j-1][0],ay=p[j-1][1],bx=p[j][0],by=p[j][1],dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy)||1;
    const n=clamp(Math.ceil(len/Math.max(radius*.62,2)),1,12);
    for(let i=0;i<n;i++){
      const t0=i/n,t1=(i+1)/n,u=t1;
      const x0=ax+dx*t0,y0=ay+dy*t0,x1=ax+dx*t1,y1=ay+dy*t1;
      const taper=opts.pressFn?opts.pressFn(u):clamp(.42+.52*Math.sin((j-1+u)/(p.length-1)*Math.PI),.18,.98);
      enq(eng,{mode:0,kind:opts.kind??0,x0,y0,x1,y1,dx:dx/len,dy:-dy/len,radius:radius*(opts.taper?(.32+.68*taper):1),press:taper,arc,waterLoad:opts.water??.45,pigLoad:opts.pig??.78,waterT:opts.waterT??.62,pigT:opts.pigT??.72,load:load.slice(),seed:opts.seed??8.27,shield:opts.shield??1},delay);
      arc+=len/n; delay+=opts.step??28;
    }
  }
  return delay;
}
function makeSpringScene(id,variation=0){
  const eng=engine, masks=sceneMasks(eng,id);
  const info=SPRING.find(x=>x.id===id)||SPRING[0];
  const S={id,title:info.title,name:info.title,sub:info.sub,variation,active:true,done:false,hold:9000,t:0,phase:0,lastProbeAt:0,assets:masks,resumeCount:0,decisions:[],discovery: id==='rain'?{u:.72,v:.40,seen:false}:null};
  S.cleanup=()=>{eng.setMask(null);};
  const lbl=(s,ms=3800)=>captionShow(s,ms);
  if(id==='isle'){
    S.start=()=>{lbl('I · L’Isle au petit matin — d’abord le souffle pâle qui relie les berges.',4600);wash(eng,masks.sky,M([[2,.12],[5,.035]]),.042,.31,6,0,{gap:100,pr:.27});};
    S.resume=()=>{
      const water=look(.52,.69),bank=look(.37,.55);
      const wet=water.wet>.028, dark=bank.pigment>.20;
      S.decisions.push(wet?'Les reflets restent dans le film brillant : le peintre attend puis les raccourcit.':'Le chenal a perdu son brillant : le peintre tire trois reflets plus longs.');
      if(wet){stroke(eng,[[.48,.69],[.50,.75],[.49,.79]],P(0),{width:.006,water:.22,pig:.26,kind:2,delay:500});}
      else{stroke(eng,[[.49,.59],[.48,.70],[.51,.82],[.50,.91]],P(0),{width:.007,water:.29,pig:.31,kind:2,delay:250});}
      S.decisions.push(dark?'La rive est déjà chargée : il réserve le contraste au ciel clair.':'La rive est restée légère : il ancre un saule sombre sur le bord opposé.');
      if(dark) stroke(eng,[[.72,.34],[.79,.31],[.84,.33]],P(3,.5),{width:.006,water:.38,pig:.22,kind:2,delay:1050});
      else stroke(eng,[[.84,.35],[.87,.47],[.85,.58]],M([[10,.55],[6,.22]]),{width:.012,water:.34,pig:.25,kind:0,delay:950});
      lbl((wet?'Le miroir est encore humide ; ':'Le miroir est devenu satiné ; ')+(dark?'la rive n’est pas alourdie.':'le saule rejoint le bord libre.'),3600);
      S.resumeCount++;
    };
    S.update=(dt)=>{
      S.t+=dt;
      if(S.phase===0&&S.t>7){lbl('II · Des collines de terre et de céruléum apparaissent, sans toucher au ruban de brume.',4200);wash(eng,masks.hill,M([[5,.18],[3,.08],[10,.04]]),.058,.34,6,0,{gap:90,pr:.28});S.phase=1;}
      if(S.phase===1&&S.t>16){lbl('III · Les arbres sont posés en masses légères ; leurs troncs retrouvent la pointe.',3800);wash(eng,masks.bank,M([[10,.20],[4,.08],[5,.08]]),.065,.34,6,0,{gap:85,pr:.30});wash(eng,masks.canopy,M([[10,.17],[4,.13],[6,.025]]),.078,.33,5,520,{gap:95,pr:.24});stroke(eng,[[.07,.33],[.10,.42],[.10,.54]],M([[7,.22],[6,.08]]),{width:.011,water:.34,pig:.36,kind:2,delay:1120});stroke(eng,[[.93,.33],[.90,.42],[.89,.53]],M([[7,.20],[6,.08]]),{width:.009,water:.35,pig:.32,kind:2,delay:1400});S.phase=2;}
      if(S.phase===2&&S.t>29){lbl('IV · Le courant descend. Il entraîne une partie de la couleur dans l’eau.',3900);wash(eng,masks.river,P(2,.10),.09,.24,5,0,{gap:85,pr:.18});stroke(eng,[[.51,.45],[.48,.58],[.52,.73],[.50,.90]],M([[0,.38],[2,.12]]),{width:.018,water:.58,pig:.58,kind:0,delay:550,taper:true});stroke(eng,[[.57,.48],[.56,.62],[.60,.77]],M([[10,.32],[3,.12],[0,.08]]),{width:.012,water:.62,pig:.42,kind:0,delay:1900,taper:true});S.phase=3;}
      if(S.phase===3&&S.t>43){lbl('V · Quelques reprises horizontales brisent les reflets avant qu’ils ne se figent.',3900);stroke(eng,[[.43,.65],[.52,.64],[.56,.65]],M([[2,.34],[10,.08]]),{width:.008,water:.32,pig:.31,kind:1,delay:0});stroke(eng,[[.46,.78],[.53,.77],[.59,.78]],M([[0,.27],[2,.12]]),{width:.007,water:.28,pig:.30,kind:1,delay:500});stroke(eng,[[.49,.88],[.54,.875]],M([[11,.22],[2,.10]]),{width:.005,water:.22,pig:.22,kind:2,delay:900});S.phase=4;}
      if(S.phase===4&&S.t>57){lbl('VI · La brume est la feuille laissée blanche : le regard y passe sans obstacle.',4200);stroke(eng,[[.18,.39],[.25,.37],[.32,.40]],M([[3,.18],[5,.07]]),{width:.006,water:.24,pig:.18,kind:2,delay:0});stroke(eng,[[.78,.38],[.83,.36],[.90,.37]],M([[3,.16],[5,.05]]),{width:.006,water:.24,pig:.16,kind:2,delay:500});S.phase=5;}
      if(S.phase===5&&S.t>70){S.active=false;S.done=true;}
    };
  } else if(id==='rain'){
    S.start=()=>{lbl('Après la pluie · une feuille de chêne cuivrée au milieu des mousses gorgées d’eau.',4500);wash(eng,masks.floor,M([[7,.20],[5,.14],[0,.05]]),.075,.27,6,0,{gap:100,pr:.25});};
    S.resume=()=>{
      const moss=look(.26,.72), quartz=look(.76,.40);
      const wetM=moss.wet>.026, quartzWet=quartz.wet>.018;
      S.decisions.push(wetM?'Sous la mousse, le brun reste en réserve : il pose le relief à côté de la flaque.':'La mousse a perdu son éclat : il y pose un liseré d’ombre granuleuse.');
      if(wetM) stroke(eng,[[.12,.72],[.21,.68],[.28,.72]],M([[10,.36],[3,.16]]),{width:.008,water:.30,pig:.31,kind:3,delay:350});
      else stroke(eng,[[.11,.71],[.20,.66],[.28,.70]],M([[7,.26],[5,.12]]),{width:.010,water:.32,pig:.33,kind:3,delay:350});
      S.decisions.push(quartzWet?'Le quartz est mouillé : aucune couleur ne le recouvre, le peintre souligne sa lumière par les côtés.':'Le quartz est sec : une ombre courte suffit à le faire saillir.');
      stroke(eng,quartzWet?[[.68,.41],[.70,.37],[.73,.36]]:[[.69,.44],[.71,.39],[.75,.38]],M([[7,.20],[0,.06]]),{width:.005,water:.20,pig:.20,kind:2,delay:950});
      lbl((wetM?'La mousse est encore détrempée. ':'La mousse est devenue mate. ')+(quartzWet?'Le quartz reste intact.':'Le quartz prend un bord d’ombre.'),3500);S.resumeCount++;
    };
    S.update=(dt)=>{
      S.t+=dt;
      if(S.phase===0&&S.t>8){lbl('Des îlots de mousse boivent l’eau différemment du sol brun.',3700);wash(eng,masks.moss,M([[10,.30],[4,.18],[3,.08]]),.13,.35,6,0,{gap:100,pr:.28});wash(eng,masks.litter,M([[5,.22],[6,.12],[7,.06]]),.046,.3,4,600,{gap:100,pr:.25});S.phase=1;}
      if(S.phase===1&&S.t>19){lbl('Le jaune indien et l’ocre entrent dans la feuille de chêne, sans peindre ses nervures.',4300);wash(eng,masks.leaf,M([[4,.31],[5,.22],[6,.15]]),.086,.35,7,0,{gap:80,pr:.28});stroke(eng,[[.51,.79],[.53,.64],[.54,.49],[.55,.30]],M([[7,.18],[6,.10]]),{width:.0048,water:.31,pig:.38,kind:2,delay:850});stroke(eng,[[.54,.57],[.44,.45],[.39,.40]],M([[7,.14],[5,.09]]),{width:.003,water:.34,pig:.28,kind:2,delay:1500});stroke(eng,[[.54,.50],[.65,.42],[.70,.34]],M([[7,.14],[5,.08]]),{width:.003,water:.34,pig:.26,kind:2,delay:2050});S.phase=2;}
      if(S.phase===2&&S.t>31){lbl('Le bord cuivré commence à sécher. Une goutte claire le repousse en auréole irrégulière.',4300);const p=[.63*eng.simW,(1-.49)*eng.simH];enq(eng,{mode:1,x0:p[0],y0:p[1],radius:Math.min(eng.simW,eng.simH)*.026,waterLoad:.98,pigLoad:0,load:ZERO12.slice(),seed:17.2},0);stroke(eng,[[.08,.82],[.18,.77],[.28,.79],[.38,.73]],M([[7,.19],[5,.08]]),{width:.008,water:.15,pig:.31,kind:3,delay:450});S.phase=3;}
      if(S.phase===3&&S.t>43){lbl('Une brosse presque sèche saute les creux. Le quartz n’a reçu aucun pigment.',4200);stroke(eng,[[.08,.53],[.19,.50],[.30,.52],[.38,.46]],M([[7,.13],[5,.08]]),{width:.010,water:.07,pig:.42,kind:3,delay:0});stroke(eng,[[.16,.90],[.22,.87],[.29,.89]],M([[10,.18],[4,.09]]),{width:.008,water:.10,pig:.37,kind:3,delay:1500});
        // Tiny snail: deliberately small, painted by the fine brush, not an overlay.
        stroke(eng,[[.735,.60],[.745,.594],[.755,.601],[.751,.611],[.741,.610],[.738,.603],[.744,.598],[.749,.603]],M([[4,.32],[6,.15]]),{width:.0021,water:.25,pig:.50,kind:2,delay:2700,taper:true});
        stroke(eng,[[.733,.605],[.729,.598],[.728,.591]],M([[7,.22],[6,.13]]),{width:.0014,water:.20,pig:.42,kind:2,delay:3400,taper:true});
        S.phase=4;}
      if(S.phase===4&&S.t>60){S.active=false;S.done=true;}
    };
  } else {
    S.start=()=>{lbl('La page que tu n’avais pas prévue · une fleur de feu veille dans la nuit bleue.',4600);wash(eng,masks.night,M([[0,.25],[2,.08],[9,.035]]),.062,.28,7,0,{gap:95,pr:.24});};
    S.resume=()=>{
      const night=look(.18,.20), moon=look(.71,.78);
      const heavy=night.pigment>.42, wetMoon=moon.wet>.02;
      S.decisions.push(heavy?'Le ciel est déjà dense : la fleur quitte le centre pour respirer dans l’eau claire.':'Le ciel reste ouvert : le peintre pose une seconde braise autour du disque blanc.');
      if(heavy) stroke(eng,[[.60,.42],[.66,.46],[.72,.42]],M([[9,.28],[8,.12]]),{width:.012,water:.35,pig:.34,kind:0,delay:400});
      else stroke(eng,[[.62,.20],[.68,.17],[.75,.20]],M([[8,.25],[4,.10]]),{width:.008,water:.28,pig:.30,kind:2,delay:400});
      S.decisions.push(wetMoon?'Le halo est encore humide : ses pétales restent rares et se brisent dans le reflet.':'Le halo est sec : quelques pétales fuchsia traversent le silence.');
      stroke(eng,wetMoon?[[.34,.25],[.39,.29],[.43,.25]]:[[.28,.18],[.34,.22],[.41,.17],[.48,.21]],M([[9,.30],[8,.08]]),{width:.007,water:.26,pig:.36,kind:2,delay:1000,taper:true});
      lbl((heavy?'Le ciel dense déplace la fleur. ':'Le papier blanc reçoit un halo. ')+(wetMoon?'Les pétales restent peu nombreux.':'Le halo sec autorise les pétales.'),3600);S.resumeCount++;
    };
    S.update=(dt)=>{
      S.t+=dt;
      if(S.phase===0&&S.t>9){lbl('Une lune intacte traverse la réserve. La nuit est faite de couches, pas d’un aplat noir.',4200);wash(eng,masks.water,M([[0,.22],[2,.08]]),.075,.29,6,0,{gap:90,pr:.25});wash(eng,masks.stars,M([[11,.12],[2,.08]]),.035,.34,4,500,{gap:120,pr:.27});S.phase=1;}
      if(S.phase===1&&S.t>21){lbl('La tige verte traverse l’eau ; le rouge cadmium et le quinacridone ouvrent la fleur.',4000);wash(eng,masks.stem,M([[10,.36],[4,.12]]),.07,.32,5,0,{gap:100,pr:.26});wash(eng,masks.flower,M([[8,.36],[9,.35],[6,.07]]),.11,.38,7,500,{gap:95,pr:.31});S.phase=2;}
      if(S.phase===2&&S.t>34){lbl('Une poignée de traits, puis le silence bleu autour de la fleur.',3900);stroke(eng,[[.34,.60],[.32,.69],[.36,.79],[.34,.90]],M([[10,.32],[3,.12]]),{width:.009,water:.24,pig:.43,kind:0,delay:0});stroke(eng,[[.29,.56],[.25,.51],[.22,.48]],M([[10,.23],[4,.12]]),{width:.006,water:.20,pig:.34,kind:2,delay:1100,taper:true});stroke(eng,[[.39,.56],[.44,.52],[.49,.53]],M([[10,.22],[4,.1]]),{width:.006,water:.20,pig:.31,kind:2,delay:1800,taper:true});S.phase=3;}
      if(S.phase===3&&S.t>47){lbl('Les dernières étoiles ne sont pas des points numériques : elles ont été déposées par la brosse.',4200);stroke(eng,[[.12,.31],[.145,.30]],M([[2,.35],[11,.10]]),{width:.003,water:.26,pig:.30,kind:3,delay:0});stroke(eng,[[.80,.29],[.83,.28]],M([[2,.30],[11,.10]]),{width:.003,water:.24,pig:.28,kind:3,delay:600});stroke(eng,[[.56,.14],[.58,.13]],M([[9,.24],[11,.08]]),{width:.0025,water:.22,pig:.24,kind:2,delay:1100});S.phase=4;}
      if(S.phase===4&&S.t>60){S.active=false;S.done=true;}
    };
  }
  S.resume= S.resume || (()=>{});
  return S;
}

function psychedelicMasks(eng,index){
  const o={};
  o.field=colorMask(eng,x=>{
    pathFill(x,[[0,0],[1,0],[1,1],[0,1]]);
    x.globalCompositeOperation='destination-out';
    if(index===0){ellipseMask(x,.50,.49,.16,.16,0);ellipseMask(x,.50,.49,.115,.115,0);}
    else if(index===1){ellipseMask(x,.50,.52,.13,.20,-.2);}
    else{ellipseMask(x,.50,.50,.20,.20,0);}
    x.globalCompositeOperation='source-over';
  });
  o.ribbons=colorMask(eng,x=>{
    x.lineCap='round';x.lineJoin='round';x.strokeStyle='#fff';
    const sets=index===0?[
      [[-.08,.28],[.18,.20],[.28,.36],[.47,.24],[.62,.31],[.88,.16],[1.08,.28]],
      [[-.08,.68],[.14,.80],[.30,.64],[.46,.77],[.64,.64],[.86,.82],[1.08,.68]],
      [[.05,.47],[.22,.41],[.34,.55],[.48,.44],[.66,.53],[.90,.42]]
    ]:index===1?[
      [[-.05,.24],[.20,.40],[.30,.18],[.50,.35],[.72,.17],[1.04,.39]],
      [[-.05,.76],[.18,.59],[.34,.82],[.50,.63],[.72,.84],[1.04,.60]],
      [[.06,.48],[.25,.31],[.49,.50],[.72,.34],[.94,.51]]
    ]:[
      [[-.08,.30],[.20,.18],[.37,.34],[.57,.18],[.78,.35],[1.08,.20]],
      [[-.08,.70],[.18,.84],[.39,.66],[.60,.83],[.82,.65],[1.08,.82]],
      [[.04,.49],[.22,.40],[.42,.56],[.61,.41],[.83,.57],[.98,.46]]
    ];
    x.lineWidth=.056+index*.004;
    for(const p of sets){while(p.length<7)p.push(p.at(-1));x.beginPath();x.moveTo(p[0][0],p[0][1]);x.bezierCurveTo(p[1][0],p[1][1],p[2][0],p[2][1],p[3][0],p[3][1]);x.bezierCurveTo(p[4][0],p[4][1],p[5][0],p[5][1],p[6]?.[0]??p[5][0],p[6]?.[1]??p[5][1]);x.stroke();}
  });
  o.petals=colorMask(eng,x=>{
    const c=index===0?[.5,.49]:index===1?[.5,.52]:[.5,.5],n=index===1?10:8;
    for(let i=0;i<n;i++){const a=i*Math.PI*2/n,rr=index===2?.17:.155; x.save();x.translate(c[0]+Math.cos(a)*rr*.52,c[1]+Math.sin(a)*rr*.52);x.rotate(a);ellipseMask(x,0,-rr*.47,.050,.115,a*.2);x.restore();}
  });
  o.ring=colorMask(eng,x=>{
    const c=index===0?[.5,.49]:index===1?[.5,.52]:[.5,.5];
    x.strokeStyle='#fff';x.lineWidth=.018;
    for(let r=.13;r<.38;r+=.085){x.beginPath();x.ellipse(c[0],c[1],r,r*(index===1?1.24:0.8),index*.3,0,Math.PI*2);x.stroke();}
  });
  return o;
}
function hueLoad(index,layer){
  const sets=[
    [[0,.38],[9,.42],[2,.20]],[[2,.34],[10,.34],[3,.32]],[[8,.35],[9,.42],[6,.23]],
    [[10,.36],[4,.34],[9,.30]],[[5,.35],[8,.30],[1,.35]],[[0,.36],[6,.32],[9,.32]],
    [[1,.40],[2,.32],[3,.28]],[[9,.42],[8,.31],[10,.27]],[[0,.42],[2,.32],[11,.26]],
  ];
  const row=sets[(index*3+layer)%sets.length],v=ZERO12.slice();for(const [i,a] of row)v[i]=a;return v;
}
function spiralPoints(cx,cy,r0,r1,turns,n,phase=0){
  const p=[];for(let i=0;i<=n;i++){const t=i/n,a=phase+t*turns*Math.PI*2,r=r0+(r1-r0)*t;p.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);}return p;
}
function startPsyScene(index){
  const names=['Sève des aurores','Le jardin des racines inversées','L’œil de l’eau'];
  const captions=[
    'Tableau I · Sève des aurores — une spirale blanche demeure intacte au milieu des pigments.',
    'Tableau II · Le jardin des racines inversées — les pétales se ramifient au rythme des lavis.',
    'Tableau III · L’œil de l’eau — trois courants colorés tournent autour d’une réserve de papier.'
  ];
  const idx=(index+3)%3,m=psychedelicMasks(engine,idx),eng=engine;
  const S={id:'psy-'+idx,title:names[idx],name:names[idx],variation:state.sceneVariation++,psy:true,index:idx,active:true,done:false,hold:9000,t:0,phase:0,assets:m,resumeCount:0,decisions:[]};
  S.start=()=>{captionShow(captions[idx],5000);wash(eng,m.field,hueLoad(idx,0),.065,.34,8,0,{gap:110,pr:.25});};
  S.resume=()=>{
    const center=look(.5,.5),edge=look(.16,.5), wet=center.wet>.025, crowded=edge.pigment>.36;
    const first=wet?'Le centre est encore brillant : le peintre déplace la spirale vers le bord sec.':'Le centre est satiné : la spirale se resserre et garde le blanc.';
    S.decisions.push(first);const pts=wet?spiralPoints(.5,.5,.25,.10,1.15,36,.4):spiralPoints(.5,.5,.18,.04,1.65,42,.2);
    stroke(eng,pts,hueLoad(idx,2),{width:.005,water:.31,pig:.46,kind:2,delay:350,taper:true});
    S.decisions.push(crowded?'Le bord est déjà chargé : les étoiles partent du côté le plus clair.':'Le bord reste libre : les points colorés se répartissent autour des rubans.');
    const side=crowded?.82:.18;stroke(eng,[[side,.22],[side+(crowded?-.04:.04),.29],[side,.36]],hueLoad(idx,4),{width:.007,water:.26,pig:.42,kind:3,delay:1500,taper:true});
    captionShow(first+' '+S.decisions[S.decisions.length-1],4300);S.resumeCount++;
  };
  S.update=(dt)=>{
    S.t+=dt;
    if(S.phase===0&&S.t>22){captionShow('Une deuxième eau traverse les rubans ; le pigment se sépare en ses propres couleurs.',4000);wash(eng,m.ribbons,hueLoad(idx,1),.14,.36,7,0,{gap:120,pr:.26});S.phase=1;}
    if(S.phase===1&&S.t>52){captionShow('Des pétales, chacun posé comme une goutte, se rencontrent au centre.',3900);wash(eng,m.petals,hueLoad(idx,2),.12,.39,7,0,{gap:105,pr:.28});S.phase=2;}
    if(S.phase===2&&S.t>88){captionShow('Le pinceau suit la spirale ; la réserve reste la lumière que personne ne touche.',4200);const ps=spiralPoints(.5,.49,.04,.37,2.25,74,idx*.25);stroke(eng,ps,hueLoad(idx,3),{width:.0065,water:.42,pig:.62,kind:0,delay:0,taper:true});S.phase=3;}
    if(S.phase===3&&S.t>126){captionShow('Un second ruban tourne dans l’autre sens. Les deux couleurs ne deviennent jamais une seule.',4200);const ps=spiralPoints(.5,.50,.12,.34,1.8,62,Math.PI*.74+idx*.2);stroke(eng,ps,hueLoad(idx,4),{width:.0042,water:.30,pig:.54,kind:2,delay:0,taper:true});S.phase=4;}
    if(S.phase===4&&S.t>162){captionShow('Une couronne de lumière se pose au moment où la première perd son brillant.',4300);wash(eng,m.ring,hueLoad(idx,5),.05,.20,4,0,{gap:160,pr:.19});S.phase=5;}
    if(S.phase===5&&S.t>186){captionShow('Le pinceau s’arrête. Il reste plus d’une minute pour regarder l’eau voyager.',4300);S.phase=6;}
    if(S.phase===6&&S.t>210){S.active=false;S.done=true;}
  };
return S;
}
// Les eaux vives • partitions de lavis. Chaque passe dépose de la matière dans la grille.
function riverBook(id){
 const e=engine,w=e.simW,h=e.simH,steps=[],pi=Math.PI,rand=Math.random,R=(a,b)=>a+(b-a)*rand(),arr=(n,f)=>Array.from({length:n},(_,i)=>f(i)),night=id==='heron',forest=id==='wood',sun=R(.52,.67)
 const S={active:true,log:[],t:0,paused:false},last=()=>steps.at(-1),inks={mist:[2,.055,0,.014],azure:[1,.11,2,.07],lapis:[0,.48,1,.28],ink:[1,.68,7,.64,10,.21],black:[7,1.1,0,.6],honey:[4,.17,3,.14],gold:[4,.52,3,.34],rust:[6,.66,8,.35],earth:[7,.4,6,.24],green:[10,.30,4,.27],pine:[10,.48,7,.28,1,.14],lime:[3,.56,10,.14],rose:[9,.25,8,.17],dusk:[9,.12,0,.23]}
 function phase(name,color,fn,water=.022,sec=6){steps.push({name,color,fn,water,sec})}
 function oval(g,x,y,a,b,angle=0,k=1){g.globalAlpha=clamp(k,0,1);g.beginPath();g.ellipse(x,y,a,b,angle,0,2*pi);g.fill();g.globalAlpha=1}
 function line(g,x,y,u,v,r,k=1){g.globalAlpha=k;g.lineWidth=r;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();g.globalAlpha=1}
 function cloud(g,x,y,a,b,n=120){for(let i=0;i<n;i++){let t=rand()*pi*2,d=Math.sqrt(rand());oval(g,x+a*d*Math.cos(t),y+b*d*Math.sin(t),a*R(.04,.31),b*R(.04,.3),R(-.4,.4),R(.06,.48))}}
 function taper(g,x,y,X,Y,r){let t=Math.atan2(Y-y,X-x);g.beginPath();g.moveTo(x-r*Math.sin(t),y+r*Math.cos(t));g.lineTo(X,Y);g.lineTo(x+r*Math.sin(t),y-r*Math.cos(t));g.fill()}
 function twig(g,x,y,r,t,d){let u=x+r*Math.cos(t),v=y+r*Math.sin(t);line(g,x,y,u,v,Math.max(.00085,r*.058),R(.55,.95));if(d>0){twig(g,u,v,r*R(.62,.86),t+R(-.42,.42),d-1);twig(g,u,v,r*R(.48,.77),t+(rand()<.5?-1:1)*R(.34,1),d-1)}}
 function bird(g){g.save();g.translate(.57,.53);g.scale(.67,1);g.fill(new Path2D('M-.29 .13 Q-.17 -.03 .04 .028 C.16 .034 -.042 -.185 .083 -.255 Q.13 -.29 .19 -.243 L.365 -.208 L.17 -.218 C.05 -.22 .22 -.045 .153 .082 Q.102 .186 -.11 .14 L-.32 .19 L-.215 .13 Z'));line(g,-.046,.125,-.09,.301,.009);line(g,-.09,.30,-.084,.413,.006);line(g,.008,.13,.048,.275,.009);line(g,.048,.275,.04,.404,.006);taper(g,.113,-.256,-.086,-.217,.007);g.restore()}
 function cutout(g,f){g.save();g.globalCompositeOperation='destination-out';f(g);g.restore()}
 function waves(g,n,lower){for(let i=0;i<n;i++){let y=R(lower,.98),x=rand();line(g,x,y,x+R(.005,.15),y+R(-.004,.004),R(.001,.008),R(.12,.75))}}
 function rocks(g){pathFill(g,[[.695,.59],[.714,.411],[.778,.32],[.842,.382],[.866,.55],[.808,.636],[.733,.625]])}
 function leaf(g,f){g.save();g.translate(.398,.476);g.rotate(.39);g.scale(.78,1);f(g);g.restore()}
 function blade(g){leaf(g,g=>{let p=new Path2D();p.moveTo(0,.343);for(const d of [1,-1]){let q=new Path2D('M0 .343 C.003 .23 .174 .34 .144 .23 C.13 .196 .078 .224 .104 .177 C.173 .148 .225 .236 .24 .108 C.24 .05 .123 .084 .161 .032 C.26 .018 .287 -.062 .224 -.096 C.155 -.136 .146 -.046 .141 -.111 C.225 -.173 .212 -.256 .15 -.235 C.065 -.20 .117 -.156 .066 -.201 C.035 -.259 .15 -.28 .062 -.35 Q.002 -.421 0 -.394 Z');g.save();g.scale(d,1);g.fill(q);g.restore()}})}
 const trees=arr(17,i=>{let x=i<10?R(.02,.308):R(.76,.985);return [x,.56-R(0,.06),R(.16,.42),R(-.1,.1)]})
 if(!forest){
 phase(night?'L’heure indigo':'Céruléum dans l’air humide',night?'dusk':'mist',g=>{for(let i=0;i<26;i++)cloud(g,rand(),R(-.1,.30),R(.16,.4),R(.04,.19),48);cutout(g,g=>oval(g,sun,.265,.06,.092))},.074)
 phase('Le contre-jour',night?'rose':'honey',g=>{cloud(g,sun,.33,.41,.135,460);cloud(g,sun,.71,.13,.32,220);cutout(g,g=>oval(g,sun,.265,.06,.092))},.049)
 phase('Au loin, la ligne des bois',night?'lapis':'azure',g=>{for(let j=0;j<3;j++){let a=R(0,7);for(let i=0;i<250;i++){let x=i/249,y=.343+j*.034+.049*Math.sin(x*7+a)+.02*Math.sin(x*15+a);line(g,x,y+R(-.012,.011),x,.461,.006,R(.17,.5))}}},.044)
 phase('L’eau prend la couleur du ciel',night?'lapis':'azure',g=>{for(let i=0;i<35;i++)cloud(g,rand(),R(.55,1.1),.18,.096,65);cutout(g,g=>waves(g,180,.51))},.064)
 phase('Les deux rives',night?'ink':'green',g=>{for(let i=0;i<110;i++){let x=rand(),z=Math.abs(x-.54)*2;if(z<.2)continue;let y=.50-.16*z*z;cloud(g,x,y,R(.024,.075),R(.025,.121)*z,38);line(g,x,y,x,.495+.092*z*z,.023,.47)}},.04)
 phase('Les saules se penchent',night?'lapis':'lime',g=>{for(let [x,y,a,l] of trees){cloud(g,x+l,y-a,.089,.092);cloud(g,x+l-.02,y-a+.058,.06,.09)}},.033)
 phase('Écorces et rameaux',night?'black':'ink',g=>{for(let [x,y,a,l] of trees){taper(g,x,y,x+l,y-a,.0045);twig(g,x+l*.4,y-a*.4,a*.25,-1.57+l*3,5);twig(g,x+l*.32,y-a*.32,a*.22,-1.4+R(-.7,.7),4)}},.009,9)
 phase('Feuilles nouvelles',night?'ink':'pine',g=>{for(let [x,y,a,l] of trees)for(let i=0;i<280;i++){let t=rand()*6.28,d=rand()**.7;oval(g,x+l+.094*d*Math.sin(t),y-a+.139*d*Math.cos(t),R(.001,.011),R(.001,.006),R(-1,1),rand()*.65)}},.016)
 phase('Reflets entraînés par la pente',night?'ink':'pine',g=>{for(let [x,y,a] of trees)for(let i=0;i<10;i++){let u=x+R(-.053,.053);line(g,u,y,u+R(-.012,.012),y+a*R(.25,1.04),R(.003,.022),R(.1,.55))}cutout(g,g=>waves(g,310,.52))},.095,8)
 phase('Une trouée dans le courant',night?'dusk':'mist',g=>waves(g,220,.52),.027)
 phase('Le bord de la berge','ink',g=>{for(let i=0;i<260;i++){let x=rand(),z=Math.abs(x-.535)*2;if(z<.34)continue;let y=.5+z*z*.077+R(-.01,.018);line(g,x,y,x+R(-.065,.047),y+.003,R(.001,.017),rand())}waves(g,62,.64)},.013)
 phase('Les joncs au premier plan',night?'black':'pine',g=>{for(let i=0;i<205;i++){let x=rand(),z=Math.abs(x-.55)*2;if(z<.55)continue;let a=R(.01,.46)*(z-.4);taper(g,x,1.02,x+R(-.13,.13),1-a,R(.001,.006));if(i%8===0)oval(g,x,1-a,.004,.03,.3)}},.009)
 phase(night?'Le guetteur':'Un vol dans la brume','black',g=>{if(night){oval(g,.664,.282,.003,.005);line(g,.681,.303,.79,.323,.002);for(let j=0;j<13;j++)taper(g,.552,.581+j*.003,.421+rand()*.063,.661,.0017)}else for(let i=0;i<5;i++){let x=.42+i*.038,y=.26+R(-.03,.024);g.lineWidth=.0028;g.beginPath();g.moveTo(x-.016,y-.012);g.quadraticCurveTo(x-.004,y-.012,x,y);g.quadraticCurveTo(x+.005,y-.015,x+.017,y-.016);g.stroke()}},.003)
 }else{
 phase('La terre d’ombre','earth',g=>{for(let i=0;i<48;i++)cloud(g,rand(),rand(),.21,.17,92)},.075)
 phase('La litière','black',g=>{for(let i=0;i<73;i++)cloud(g,rand(),rand(),.11,.075,37)},.047)
 phase('Coussins de mousse','green',g=>{for(let i=0;i<52;i++)cloud(g,rand(),rand(),.096,.125,155)},.05)
 phase('Les tiges se redressent','lime',g=>{for(let i=0;i<55;i++){let x=rand(),y=rand();for(let j=0;j<104;j++){let a=x+R(-.083,.083),b=y+R(-.045,.045);line(g,a,b,a+R(-.012,.012),b-R(0,.045),R(.001,.006),rand())}}},.018)
 phase('Brindilles sèches','ink',g=>{for(let i=0;i<42;i++)twig(g,rand(),rand(),R(.04,.16),rand()*6.28,3)},.008)
 phase('L’or du chêne','gold',blade,.048)
 phase('Le cuivre se dépose','rust',g=>{blade(g);cutout(g,g=>{for(let i=0;i<140;i++)cloud(g,R(.16,.6),rand(),.05,.069,14)})},.042)
 phase('Le pli de la feuille','earth',g=>leaf(g,g=>{for(let i=0;i<640;i++)oval(g,R(-.12,.12),R(-.25,.25),R(.001,.008),R(.002,.016),.4,rand()*.55);line(g,0,.474,0,-.353,.005);for(let j of [-1,1])for(let i=0;i<6;i++){let y=.27-.09*i,X=(.208-.055*Math.abs(i-2))*j;taper(g,0,y,X,y-.12,.0037);for(let k=1;k<7;k++)line(g,X*k/7,y-k*.12/7,X*(k+1)/7,y-k*.12/7-.05,.0015,.7)}}),.009)
 phase('Le cristal prend la lumière','mist',g=>{pathFill(g,[[.778,.32],[.842,.382],[.866,.55],[.808,.636],[.802,.455]]);pathFill(g,[[.695,.59],[.714,.411],[.748,.449],[.733,.625]])},.016)
 phase('Les arêtes du quartz','azure',g=>{line(g,.714,.411,.801,.456,.002);line(g,.801,.456,.809,.635,.003);line(g,.801,.456,.842,.382,.004);taper(g,.808,.636,.864,.547,.011)},.008)
 phase('Une coquille ambrée','rust',g=>oval(g,.722,.721,.028,.043),.02)
 phase('Le petit voyageur','black',g=>{let x=.722,y=.721;for(let i=0;i<72;i++){let a=i/5,r=.00037*i,u=.722+r*Math.cos(a),v=.721+1.5*r*Math.sin(a);line(g,x,y,u,v,.003);x=u;y=v}line(g,.687,.758,.769,.758,.012);line(g,.692,.756,.674,.726,.007);for(let k=0;k<2;k++){line(g,.674,.727,.662+k*.016,.699,.002);oval(g,.662+k*.016,.699,.003,.004)}},.006)
 }
 const dur=steps.reduce((n,a)=>n+a.sec,0)+8;let next=0,i=0
 S.progress=()=>S.t/dur
 S.update=dt=>{
 S.t+=dt;if(S.t>=dur){S.active=false;S.done=true;state.studyTiltY=0;return}
 if(S.t<next||i>=steps.length)return
 const q=steps[i++];next+=q.sec;state.studyTiltY=q.name.startsWith('Reflets')?-.26:0
 cStatus('<b>'+q.name+'</b>');if(i===1||i%4===0)captionShow(q.name,2600)
 const mask=colorMask(e,g=>{g.fillStyle=g.strokeStyle='white';g.lineCap='round';q.fn(g);if(night&&i<steps.length)cutout(g,bird);if(forest&&i<6){cutout(g,blade);cutout(g,rocks)}})
 let load=ZERO12.slice(),a=inks[q.color];for(let j=0;j<a.length;j+=2)load[a[j]]=a[j+1]
 for(let j=0;j<18;j++)enq(e,{mode:4,mask,maskCh:0,fill:load,fillW:q.water,fillWRate:.88,fillPRate:.94,band:[j/18,(j+1)/18,i%3]},j*q.sec*41)
 if(q.name.startsWith('Reflets'))for(let j=0;j<16;j++)enq(e,absorbCmd(w*rand(),h*R(.12,.4),w*rand(),h*.24,1.3,.09,0),q.sec*770+j*66)
 if(q.name.startsWith('Le cuivre'))for(let j=0;j<4;j++)enq(e,{mode:1,x0:w*R(.29,.48),y0:h*R(.41,.66),radius:h*R(.01,.03),waterLoad:.73,pigLoad:0,load:ZERO12},q.sec*790+j*141)
 }
 return S
}
function embellish(s,id){
 const old=s.update,e=engine,pi=Math.PI,r=Math.random;let t=0,k=0
 const pr=id.startsWith('p'),times=pr?[5,17,31,44,63,76,101,114,141,175]:[3,12,24,38,51]
 const colors={rain:[7,10,6,4,0],river:[2,10,7,1,7],sky:[9,1,0,9,7],unplanned:[0,1,8,9,7]}
 function dot(g,x,y,w,h,ang,a){g.globalAlpha=a;g.beginPath();g.ellipse(x,y,w,h,ang,0,pi*2);g.fill()}
 function gesture(g,x,y,X,Y,w,a){g.lineWidth=w;g.globalAlpha=a;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}
 s.update=(dt,now)=>{old(dt,now);t+=dt;if(t<times[k]||k>=times.length)return
 const i=k++,mask=colorMask(e,g=>{g.fillStyle=g.strokeStyle='#fff';g.lineCap='round'
 if(pr){
 const n=[9,14,23][+id[1]],l=i*.3,scale=e.simH/e.simW
 for(let j=0;j<n;j++){
 let a=j*pi*2/n+l;g.save();g.translate(.5,.5);g.scale(scale,1);g.rotate(a)
 for(let m=0;m<9;m++){let b=m*.004;g.lineWidth=m===0?.008:.002;g.globalAlpha=.52;g.beginPath();g.moveTo(.035,b);g.bezierCurveTo(.13,.21*Math.cos(l)+b,.35,-.28*Math.sin(l),.48+.18*Math.cos(i),b);g.stroke()}
 for(let m=0;m<72;m++){let u=r()*.62;dot(g,u,.054*Math.sin(16*u+l)+r()*.045,r()*.008,.002,a,r())}
 g.restore()}
 }else if(id==='rain'){
 for(let j=0;j<3200;j++){let x=r(),y=r();if(i===2){if(Math.hypot((x-.51)*1.24,y-.48)>.246)continue}else if(Math.hypot(x-.51,y-.5)<.225||y<.24)continue;dot(g,x,y,.002+r()*.02,.002+r()*.008,r()*4,r()*.8)}
 if(i===4){gesture(g,.657,.84,.404,.18,.005,1);for(let z=0;z<6;z++)for(let d of [-1,1])gesture(g,.64-z*.037,.79-z*.095,.61-z*.037+d*.145,.66-z*.095-d*.08,.002,.96)}
 g.globalCompositeOperation='destination-out';g.globalAlpha=1;pathFill(g,[[.68,.56],[.72,.35],[.78,.30],[.845,.39],[.83,.56],[.77,.61]])}
 else if(id==='river'){
 for(let j=0;j<72;j++){let x=r(),a=Math.abs(x-.5);if(a<.174)continue;let y=.50+.12*a,m=y-.13-r()*.37*a*2
 if(i===2||i===4){gesture(g,x,y,x-.012,m,r()*.006,.63);for(let z=0;z<9;z++){let h=m+(y-m)*r();gesture(g,x-.009,h,x+.13*(r()-.5),h-.1*r(),.0016,.75)}}
 else if(i===3){for(let z=0;z<50;z++){let v=y+r()*.36;gesture(g,x,v,x+.045*r(),v+.002,r()*.009,r()*.58)}}
 else for(let z=0;z<90;z++)dot(g,x+(r()-.5)*.177,m+(r()-.5)*.17,r()*.018,r()*.009,r()*5,r()*.39)}
 }else{
 let sky=id==='sky',cx=sky?.5:.34,cy=sky?.46:.57
 for(let j=0;j<2000;j++){let x=r(),y=r();if(i<2&&Math.hypot(x-(sky?.5:.71),y-(sky?.46:.22))>(sky?.218:.126))dot(g,x,y,r()*.048,r()*.018,.3*Math.sin(x*9),r()*.22)
 if(i===4&&y>.75)gesture(g,x,y,x+r()*.046,y+.002,.002+r()*.009,r()*.75)}
 if(i>=2){for(let j=0;j<230;j++){let a=j*.145,b=sky?.221:.068,d=b+r()*(sky?.35:.19);g.beginPath();g.lineWidth=.001+r()*.005;g.globalAlpha=.62;g.moveTo(cx+Math.cos(a)*b,cy+Math.sin(a)*b);g.quadraticCurveTo(cx+Math.cos(a+.44)*d,cy+Math.sin(a+.44)*d,cx+Math.cos(a+.89)*d,cy+Math.sin(a+.89)*d);g.stroke();dot(g,cx+Math.cos(a+.89)*d,cy+Math.sin(a+.89)*d,r()*.006,r()*.009,a,r())}}
 }
 })
 let load=pr?P([1,9,3,10,8,0,9,2,4,1][i],.44):P(colors[id][i],i===4?.76:.47)
 for(let j=0;j<15;j++)enq(e,{mode:4,mask,maskCh:0,fill:load,fillW:i%2?.041:.013,fillWRate:.92,fillPRate:.9,band:[j/15,(j+1)/15,i%3]},j*280)
 };return s
}
function prism(){let j=+CARNET.active[1];return {uRes:[engine.resW,engine.resH],uTime:state.study.t,uAmount:.79,uChroma:.49,uPulse:.57,uHalo:.48,uKaleido:j===0?0:1,uMirror:1,uFlow:1,uSat:.88,uVignette:.95,uSides:j===2?9:5}}
