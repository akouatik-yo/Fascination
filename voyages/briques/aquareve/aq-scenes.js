'use strict';
// aq-scenes.js — masques de scène, lavis et traits, partitions du printemps (`riverBook`, `makeSpringScene`), masques psychédéliques, embellissements, `prism()`.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : aq-etudes-donnees.js
// flou : rayon (fraction du petit côté) d'un adoucissement du masque, pour les fonds mouillé sur mouillé.
function colorMask(eng, draw, flou=0){
  const w=eng.simW*2,h=eng.simH*2;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently:true });
  x.clearRect(0,0,w,h); x.save(); x.translate(0,h);x.scale(w,-h); draw(x); x.restore();
  const im = x.getImageData(0,0,w,h), d = im.data;
  if(flou>0) aqFlouAlpha(d,w,h,Math.max(1,Math.round(flou*Math.min(w,h))));
  for(let i=0;i<d.length;i+=4){ const a=d[i+3]; d[i]=a; d[i+1]=a; d[i+2]=a; d[i+3]=255; }
  return eng.makeMaskTex(w,h,d);
}
// Flou de boîte séparable (trois passes ≈ gaussien) sur le canal alpha d'une ImageData.
function aqFlouAlpha(d,w,h,r){
  const A=new Float32Array(w*h),B=new Float32Array(w*h);
  for(let i=0;i<w*h;i++)A[i]=d[i*4+3];
  const pass=(src,dst,len,count,stride,step)=>{ for(let l=0;l<count;l++){ const o=l*stride; let acc=0; for(let k=-r;k<=r;k++)acc+=src[o+Math.min(len-1,Math.max(0,k))*step]; for(let k=0;k<len;k++){ dst[o+k*step]=acc/(2*r+1); acc+=src[o+Math.min(len-1,k+r+1)*step]-src[o+Math.max(0,k-r)*step]; } } };
  for(let it=0;it<3;it++){ pass(A,B,w,h,w,1); pass(B,A,h,w,1,w); }
  for(let i=0;i<w*h;i++)d[i*4+3]=A[i];
}
function poly(x, pts, close = true){ x.beginPath(); x.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++) x.lineTo(pts[i][0],pts[i][1]); if(close)x.closePath(); }
function pathFill(x, pts){ poly(x,pts,true); x.fillStyle='#fff'; x.fill(); }
function ellipseMask(x,cx,cy,rx,ry,rot=0){ x.beginPath(); x.ellipse(cx,cy,rx,ry,rot,0,Math.PI*2); x.fillStyle='#fff'; x.fill(); }
// Masques du sous-bois (page « Le sous-bois ») : sol, mousses, feuille de chêne, litière. La feuille est placée à ses
// proportions physiques (aqIsoAt) ; ses nervures et l'escargot suivent la même transformation (aqMap).
function aqPoseSousBois(eng){
  // en portrait, la feuille prend sa forme vraie (plus haute que large) au lieu de la forme étirée du dessin 1,6:1
  const iso = aqIso(eng), s = iso.portrait ? .92 : 1, b = iso.portrait ? [.5, .50] : [.53, .52], isoF = iso.portrait ? { ...iso, fx: iso.rx * 1.45, fy: iso.ry * 1.45 } : iso;
  return { iso, isoF, s, b, map: aqMap(isoF, .53, .52, s, b[0], b[1]), quartz: aqMap(iso, .76, .45, iso.portrait ? 1.1 : 1, iso.portrait ? .74 : .76, iso.portrait ? .22 : .45) };
}
function sceneMasks(eng,id){
  const out={}, pose=aqPoseSousBois(eng), iso=pose.iso;
  out.floor=colorMask(eng,x=>{ pathFill(x,[[0,.38],[.18,.30],[.37,.36],[.54,.27],[.72,.36],[.90,.28],[1,.34],[1,1],[0,1]]); });
  out.moss=colorMask(eng,x=>{
    for(const [cx,cy,rx,ry,r] of [[.12,.48,.22,.11,-.1],[.34,.67,.20,.10,.2],[.78,.46,.23,.13,.12],[.89,.74,.20,.11,-.15],[.52,.84,.26,.11,.08],[.16,.90,.20,.10,-.2]]) aqIsoAt(x,iso,cx,cy,1,x=>ellipseMask(x,cx,cy,rx,ry,r));
  });
  out.leaf=colorMask(eng,x=>aqIsoAt(x,pose.isoF,.53,.52,pose.s,x=>{
    x.save();x.translate(.53,.52);x.rotate(-.35);x.beginPath();x.moveTo(0,.29);
    x.bezierCurveTo(-.25,.19,-.31,-.08,-.21,-.26);x.lineTo(-.13,-.17);x.lineTo(-.11,-.32);x.lineTo(-.02,-.22);
    x.lineTo(.04,-.37);x.lineTo(.11,-.22);x.lineTo(.23,-.30);x.lineTo(.20,-.15);x.bezierCurveTo(.34,-.04,.26,.23,0,.29);x.closePath();x.fillStyle='#fff';x.fill();x.restore();
  },pose.b[0],pose.b[1]));
  out.litter=colorMask(eng,x=>{ x.lineCap='round';x.strokeStyle='#fff';for(const q of [[.08,.77,.35,.69],[.65,.86,.94,.77],[.12,.59,.28,.55],[.7,.62,.93,.67],[.35,.95,.55,.90]]){x.beginPath();x.moveTo(q[0],q[1]);x.quadraticCurveTo((q[0]+q[2])/2,q[1]-.03,q[2],q[3]);x.save();x.scale(iso.fx,iso.fy);x.lineWidth=.013;x.stroke();x.restore();} });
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
  if(id!=='rain'){ const t=aqTableau(id); if(t) return t; id='rain'; }
  const eng=engine, masks=sceneMasks(eng,id), pose=aqPoseSousBois(eng), L=pose.map;
  const info={id:'rain',title:'Le sous-bois',sub:'Sur la piste de l’escargot'};
  const S={id,title:info.title,name:info.title,sub:info.sub,variation,active:true,done:false,hold:9000,t:0,phase:0,lastProbeAt:0,assets:masks,resumeCount:0,decisions:[],discovery:{u:.72,v:.40,seen:false}};
  S.cleanup=()=>{eng.setMask(null);};
  const lbl=(s,ms=3800)=>captionShow(s,ms);
  {
    S.start=()=>{lbl('Après la pluie · une feuille de chêne cuivrée au milieu des mousses gorgées d’eau.',4500);wash(eng,masks.floor,M([[7,.20],[5,.14],[0,.05]]),.075,.27,6,0,{gap:100,pr:.25});};
    S.resume=()=>{
      const moss=look(.26,.72), qz=pose.quartz([[.76,.40]])[0], quartz=look(qz[0],qz[1]);
      const wetM=moss.wet>.026, quartzWet=quartz.wet>.018;
      S.decisions.push(wetM?'Sous la mousse, le brun reste en réserve : il pose le relief à côté de la flaque.':'La mousse a perdu son éclat : il y pose un liseré d’ombre granuleuse.');
      if(wetM) stroke(eng,[[.12,.72],[.21,.68],[.28,.72]],M([[10,.36],[3,.16]]),{width:.008,water:.30,pig:.31,kind:3,delay:350});
      else stroke(eng,[[.11,.71],[.20,.66],[.28,.70]],M([[7,.26],[5,.12]]),{width:.010,water:.32,pig:.33,kind:3,delay:350});
      S.decisions.push(quartzWet?'Le quartz est mouillé : aucune couleur ne le recouvre, le peintre souligne sa lumière par les côtés.':'Le quartz est sec : une ombre courte suffit à le faire saillir.');
      stroke(eng,pose.quartz(quartzWet?[[.68,.41],[.70,.37],[.73,.36]]:[[.69,.44],[.71,.39],[.75,.38]]),M([[7,.20],[0,.06]]),{width:.005,water:.20,pig:.20,kind:2,delay:950});
      lbl((wetM?'La mousse est encore détrempée. ':'La mousse est devenue mate. ')+(quartzWet?'Le quartz reste intact.':'Le quartz prend un bord d’ombre.'),3500);S.resumeCount++;
    };
    S.update=(dt)=>{
      S.t+=dt;
      if(S.phase===0&&S.t>8){lbl('Des îlots de mousse boivent l’eau différemment du sol brun.',3700);wash(eng,masks.moss,M([[10,.30],[4,.18],[3,.08]]),.13,.35,6,0,{gap:100,pr:.28});wash(eng,masks.litter,M([[5,.22],[6,.12],[7,.06]]),.046,.3,4,600,{gap:100,pr:.25});S.phase=1;}
      if(S.phase===1&&S.t>19){lbl('Le jaune indien et l’ocre entrent dans la feuille de chêne, sans peindre ses nervures.',4300);wash(eng,masks.leaf,M([[4,.31],[5,.22],[6,.15]]),.086,.35,7,0,{gap:80,pr:.28});stroke(eng,L([[.51,.79],[.53,.64],[.54,.49],[.55,.30]]),M([[7,.18],[6,.10]]),{width:.0048,water:.31,pig:.38,kind:2,delay:850});stroke(eng,L([[.54,.57],[.44,.45],[.39,.40]]),M([[7,.14],[5,.09]]),{width:.003,water:.34,pig:.28,kind:2,delay:1500});stroke(eng,L([[.54,.50],[.65,.42],[.70,.34]]),M([[7,.14],[5,.08]]),{width:.003,water:.34,pig:.26,kind:2,delay:2050});S.phase=2;}
      if(S.phase===2&&S.t>31){lbl('Le bord cuivré commence à sécher. Une goutte claire le repousse en auréole irrégulière.',4300);const q0=L([[.63,.49]])[0],p=[q0[0]*eng.simW,(1-q0[1])*eng.simH];enq(eng,{mode:1,x0:p[0],y0:p[1],radius:Math.min(eng.simW,eng.simH)*.026,waterLoad:.98,pigLoad:0,load:ZERO12.slice(),seed:17.2},0);stroke(eng,[[.08,.82],[.18,.77],[.28,.79],[.38,.73]],M([[7,.19],[5,.08]]),{width:.008,water:.15,pig:.31,kind:3,delay:450});S.phase=3;}
      if(S.phase===3&&S.t>43){lbl('Une brosse presque sèche saute les creux. Le quartz n’a reçu aucun pigment.',4200);stroke(eng,[[.08,.53],[.19,.50],[.30,.52],[.38,.46]],M([[7,.13],[5,.08]]),{width:.010,water:.07,pig:.42,kind:3,delay:0});stroke(eng,[[.16,.90],[.22,.87],[.29,.89]],M([[10,.18],[4,.09]]),{width:.008,water:.10,pig:.37,kind:3,delay:1500});
        // Tiny snail: deliberately small, painted by the fine brush, not an overlay.
        stroke(eng,pose.quartz([[.735,.60],[.745,.594],[.755,.601],[.751,.611],[.741,.610],[.738,.603],[.744,.598],[.749,.603]]),M([[4,.32],[6,.15]]),{width:.0021,water:.25,pig:.50,kind:2,delay:2700,taper:true});
        stroke(eng,pose.quartz([[.733,.605],[.729,.598],[.728,.591]]),M([[7,.22],[6,.13]]),{width:.0014,water:.20,pig:.42,kind:2,delay:3400,taper:true});
        S.phase=4;}
      if(S.phase===4&&S.t>60){S.active=false;S.done=true;}
    };
  }
  S.resume= S.resume || (()=>{});
  return aqParoles(S, AQ_PAROLES.rain);
}
function psychedelicMasks(eng,index){
  const o={}, iso=aqIso(eng), k=iso.portrait?1.38:1, E=(x,cx,cy,rx,ry,rot=0)=>{x.beginPath();x.ellipse(cx,cy,rx*k*iso.rx,ry*k*iso.ry,rot,0,Math.PI*2);x.fillStyle='#fff';x.fill();};
  o.field=colorMask(eng,x=>{
    pathFill(x,[[0,0],[1,0],[1,1],[0,1]]);
    x.globalCompositeOperation='destination-out';
    if(index===0){E(x,.50,.49,.20,.20,0);E(x,.50,.49,.145,.145,0);}
    else if(index===1){E(x,.50,.52,.16,.25,-.2);}
    else{E(x,.50,.50,.25,.25,0);}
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
    for(let i=0;i<n;i++){const a=i*Math.PI*2/n,rr=(index===2?.21:.195)*k; x.save();x.translate(c[0]+Math.cos(a)*rr*.52*iso.rx,c[1]+Math.sin(a)*rr*.52*iso.ry);x.scale(iso.rx,iso.ry);x.rotate(a);ellipseMask(x,0,-rr*.47,.062,.14,a*.2);x.restore();}
  });
  o.ring=colorMask(eng,x=>{
    const c=index===0?[.5,.49]:index===1?[.5,.52]:[.5,.5];
    x.strokeStyle='#fff';
    for(let r=.16;r<.48;r+=.105){x.beginPath();x.ellipse(c[0],c[1],r*k*iso.rx,r*k*iso.ry*(index===1?1.18:1),index*.3,0,Math.PI*2);x.save();x.scale(iso.rx,iso.ry);x.lineWidth=.022;x.stroke();x.restore();}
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
// Spirale en cercle vrai (rayons en fraction du petit côté, un peu plus grands en portrait où la place est en hauteur).
function spiralPoints(cx,cy,r0,r1,turns,n,phase=0){
  const iso=aqIso(engine),k=(iso.portrait?1.38:1)*1.25;
  const p=[];for(let i=0;i<=n;i++){const t=i/n,a=phase+t*turns*Math.PI*2,r=(r0+(r1-r0)*t)*k;p.push([cx+Math.cos(a)*r*iso.rx,cy+Math.sin(a)*r*iso.ry]);}return p;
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
return aqParoles(S, AQ_PAROLES['p'+idx]);
}
// ---------------------------------------------------------------------------
// Composer dans le format réel. Les tableaux ont été dessinés pour une feuille 1,6:1 (paysage), en coordonnées 0-1.
// Les positions restent relatives à la feuille (bandes de ciel, d'eau, de rive) ; les FORMES (soleil, héron, feuille,
// cristal, fleur…) gardent leurs proportions physiques et leur taille relative au petit côté.
// aqIso(eng).fx / fy : facteurs qui rendent à une forme dessinée en 1,6:1 ses proportions (identité en 1,6:1).
// aqIso(eng).rx / ry : facteurs d'un cercle vrai (rayon exprimé en fraction du petit côté).
// ---------------------------------------------------------------------------
const AQ_FORMAT_REF = 1.6;
function aqIso(eng){
  eng = eng || engine;
  const W = eng.simW || 1, H = eng.simH || 1, m = Math.min(W, H);
  return { W, H, asp: W / H, portrait: W < H * 0.92, fx: AQ_FORMAT_REF * m / W, fy: m / H, rx: m / W, ry: m / H };
}
// Place une forme dessinée autour de l'ancre (ax, ay) en (bx, by), à ses proportions physiques, échelle s.
function aqIsoAt(g, iso, ax, ay, s, fn, bx, by){
  g.save(); g.translate(bx ?? ax, by ?? ay); g.scale(iso.fx * s, iso.fy * s); g.translate(-ax, -ay); fn(g); g.restore();
}
// Traceurs de masque partagés par les partitions (mêmes gestes que le peintre d'origine, corrigés du format).
function aqTraceurs(eng){
  const iso = aqIso(eng), pi = Math.PI, rand = Math.random, R = (a, b) => a + (b - a) * rand();
  let d = 0;
  const T = {
    iso, pi, rand, R,
    at(g, ax, ay, s, fn, bx, by){ d++; aqIsoAt(g, iso, ax, ay, s, fn, bx, by); d--; },
    oval(g, x, y, a, b, angle = 0, k = 1){ if(!d){ a *= iso.fx; b *= iso.fy; } g.globalAlpha = clamp(k, 0, 1); g.beginPath(); g.ellipse(x, y, Math.max(a, 1e-5), Math.max(b, 1e-5), angle, 0, 2 * pi); g.fill(); g.globalAlpha = 1; },
    line(g, x, y, u, v, r, k = 1){ g.globalAlpha = k; g.lineWidth = r; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); if(d) g.stroke(); else { g.save(); g.scale(iso.fx, iso.fy); g.stroke(); g.restore(); } g.globalAlpha = 1; },
    curve(g, pts, r, k = 1){ g.globalAlpha = k; g.lineWidth = r; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for(let i = 1; i < pts.length - 1; i++){ const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } const z = pts.at(-1); g.lineTo(z[0], z[1]); if(d) g.stroke(); else { g.save(); g.scale(iso.fx, iso.fy); g.stroke(); g.restore(); } g.globalAlpha = 1; },
    cloud(g, x, y, a, b, n = 120){ for(let i = 0; i < n; i++){ const t = rand() * pi * 2, dd = Math.sqrt(rand()); T.oval(g, x + a * dd * Math.cos(t), y + b * dd * Math.sin(t), a * R(.04, .31), b * R(.04, .3), R(-.4, .4), R(.06, .48)); } },
    taper(g, x, y, X, Y, r){ const t = Math.atan2(Y - y, X - x), sx = d ? 1 : iso.fx, sy = d ? 1 : iso.fy; g.beginPath(); g.moveTo(x - r * Math.sin(t) * sx, y + r * Math.cos(t) * sy); g.lineTo(X, Y); g.lineTo(x + r * Math.sin(t) * sx, y - r * Math.cos(t) * sy); g.fill(); },
    twig(g, x, y, r, t, dep){ const u = x + r * Math.cos(t), v = y + r * Math.sin(t); T.line(g, x, y, u, v, Math.max(.00085, r * .058), R(.55, .95)); if(dep > 0){ T.twig(g, u, v, r * R(.62, .86), t + R(-.42, .42), dep - 1); T.twig(g, u, v, r * R(.48, .77), t + (rand() < .5 ? -1 : 1) * R(.34, 1), dep - 1); } },
    cutout(g, f){ g.save(); g.globalCompositeOperation = 'destination-out'; f(g); g.restore(); },
    waves(g, n, lower){ for(let i = 0; i < n; i++){ const y = R(lower, .98), x = rand(); T.line(g, x, y, x + R(.005, .15), y + R(-.004, .004), R(.001, .008), R(.12, .75)); } },
    fill(g, pts){ poly(g, pts, true); g.fill(); },
    // pluie de petites taches (feuillage, gouttes, écume) autour d'un point
    speckle(g, x, y, a, b, n, size, k = .6){ for(let i = 0; i < n; i++){ const t = rand() * pi * 2, dd = rand() ** .7; T.oval(g, x + a * dd * Math.sin(t), y + b * dd * Math.cos(t), R(.1, 1) * size, R(.1, .6) * size, R(-1, 1), rand() * k); } },
  };
  return T;
}
// Encres des partitions : [pigment, part, pigment, part…] (indices des douze godets).
const AQ_ENCRES = {
  mist:[2,.055,0,.014], azure:[1,.11,2,.07], lapis:[0,.48,1,.28], ink:[1,.68,7,.64,10,.21], black:[7,1.1,0,.6], honey:[4,.17,3,.14],
  gold:[4,.52,3,.34], rust:[6,.66,8,.35], earth:[7,.4,6,.24], green:[10,.30,4,.27], pine:[10,.48,7,.28,1,.14], lime:[3,.56,10,.14],
  rose:[9,.25,8,.17], dusk:[9,.12,0,.23],
  // ajouts : ombres de plumage, nuit profonde, turquoise du martin-pêcheur, orange de sa poitrine, eau d'averse
  plume:[0,.09,7,.045,9,.025,2,.06], plumeDeep:[0,.20,7,.11,9,.05], night:[0,.62,1,.30,7,.18], indigo:[0,.85,7,.40,9,.10],
  teal:[1,.42,2,.30,10,.10], cobalt:[0,.55,1,.36], orange:[8,.48,4,.40,6,.10], ochre:[5,.40,4,.18], fire:[8,.62,9,.40], magenta:[9,.62,0,.10],
  rain:[2,.10,0,.08,7,.03], slate:[0,.20,7,.16,2,.10], silt:[5,.20,7,.10,6,.06], sap:[10,.38,3,.22], wine:[9,.40,0,.25,7,.10],
};
function aqCharge(name, k = 1){ const load = ZERO12.slice(), a = typeof name === 'string' ? AQ_ENCRES[name] : name; for(let j = 0; j < a.length; j += 2) load[a[j]] += a[j + 1] * k; return load; }

// Partition de lavis : chaque passe trace un masque (formes blanches), puis la couleur y est posée par bandes
// successives qui balaient la feuille (gauche → droite, droite → gauche, haut → bas). La simulation fait le reste.
// steps : { name, color, fn(g, T), water, sec, tilt:[x,y], dit:'parole', devant:bool, apres(q, e, T) }
// o : { reserve(g, i, n, q), fin:secondes, chaque(S, dt) }
// La course du pinceau : pour chaque bande du balayage, l'endroit peint (colonne ou ligne) relevé sur un petit masque.
const AQ_TEINTES = { sap: '#5f8a3c', ochre: '#c99a3a', teal: '#1c7f8c', azure: '#4aa3d0', orange: '#e2762c', earth: '#8a5a38', black: '#22262c', cobalt: '#2b55b0', rust: '#a8482a', fire: '#c73d2e', night: '#1d2c55' };
function aqCourse(dessin, nb, sens){
  const n = 96, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true });
  g.save(); g.translate(0, n); g.scale(n, -n); g.fillStyle = g.strokeStyle = 'white'; g.lineCap = 'round'; dessin(g); g.restore();
  const d = g.getImageData(0, 0, n, n).data, pts = [];
  for(let j = 0; j < nb; j++){
    const de = Math.floor(j * n / nb), a = Math.max(de + 1, Math.floor((j + 1) * n / nb));
    let mn = n, mx = -1;
    for(let p = de; p < a; p++) for(let q = 0; q < n; q++){
      // sens 0 : colonnes de gauche à droite ; 1 : de droite à gauche ; 2 : lignes de haut en bas
      const x = sens === 2 ? q : sens === 1 ? n - 1 - p : p, y = sens === 2 ? n - 1 - p : q;
      if(d[(y * n + x) * 4 + 3] > 40){ if(q < mn) mn = q; if(q > mx) mx = q; }
    }
    if(mx < 0) continue;
    const t = (mn + (mx - mn) * (j % 2 ? .75 : .25)) / n, u = (j + .5) / nb;
    // en coordonnées d'écran (x vers la droite, y vers le bas)
    pts.push({ j, x: sens === 2 ? t : sens === 1 ? 1 - u : u, y: sens === 2 ? u : (n - 1 - mn - (mx - mn) * (j % 2 ? .75 : .25)) / n });
  }
  return pts;
}
let aqBrosse = null, aqPoil = null, aqCadre = null, aqCadreT = 0;
function aqPinceau(S){
  const C = S && S.active && !S.paused ? S.course : null;
  let p = null;
  if(C && C.pts.length){
    const k = (engine.clock - C.t0) / C.pas, P = C.pts;
    if(k >= P[0].j - .8 && k <= P[P.length - 1].j + 1){
      let i = 0; while(i < P.length - 1 && P[i + 1].j <= k) i++;
      const a = P[i], b = P[Math.min(P.length - 1, i + 1)], f = b.j > a.j ? Math.max(0, Math.min(1, (k - a.j) / (b.j - a.j))) : 0, e = f * f * (3 - 2 * f);
      p = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
    }
  }
  if(!aqBrosse){
    if(!p) return;
    aqBrosse = document.createElement('div'); aqBrosse.id = 'aq-brosse'; aqBrosse.setAttribute('aria-hidden', 'true');
    aqBrosse.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:4;pointer-events:none;opacity:0;transition:opacity .35s';
    aqBrosse.innerHTML = '<svg width="150" height="150" viewBox="0 0 150 150" style="position:absolute;left:-6px;top:-144px;overflow:visible;filter:drop-shadow(5px 7px 4px rgba(30,20,10,.3))"><path d="M36 106 L134 8 Q142 2 147 7 Q150 13 143 19 L45 115 Z" fill="#7a3f22"/><path d="M27 109 L40 100 L51 111 L42 124 Z" fill="#cfd2d4"/><path class="poil" d="M6 144 Q9 122 27 109 L42 124 Q29 141 6 144 Z" fill="#1c7f8c"/></svg>';
    document.body.appendChild(aqBrosse); aqPoil = aqBrosse.querySelector('.poil');
  }
  const op = p ? '1' : '0'; if(aqBrosse.style.opacity !== op) aqBrosse.style.opacity = op;
  if(!p) return;
  // la place de la feuille n'est relue que de temps en temps : la demander à chaque image force la page à se remettre en ordre
  if(!aqCadre || performance.now() - aqCadreT > 500){ aqCadre = engine.canvas.getBoundingClientRect(); aqCadreT = performance.now(); }
  const r = aqCadre, v = 1 - p.y;
  const gx = (p.x - .5 - engine.panX) * engine.sheetPxW * engine.zoom + .5 * engine.resW, gy = (v - .5 - engine.panY) * engine.sheetPxH * engine.zoom + .5 * engine.resH;
  aqBrosse.style.transform = 'translate(' + (r.left + gx / engine.dpr).toFixed(1) + 'px,' + (r.bottom - gy / engine.dpr).toFixed(1) + 'px)';
  const teinte = AQ_TEINTES[S.course.teinte] || '#3a6a8a'; if(aqPoil.getAttribute('fill') !== teinte) aqPoil.setAttribute('fill', teinte);
}
function aqPartition(id, steps, o = {}){
  const e = engine, T = o.T || aqTraceurs(e);
  const S = { id, active: true, log: [], t: 0, paused: false, steps, T, parle: true };
  const dur = steps.reduce((n, a) => n + a.sec, 0) + (o.fin ?? 8);
  let next = 0, i = 0;
  S.duree = dur;
  S.progress = () => Math.min(1, S.t / dur);
  S.update = dt => {
    S.t += dt;
    if(o.chaque) o.chaque(S, dt);
    if(S.t >= dur){ S.active = false; S.done = true; state.studyTiltX = 0; state.studyTiltY = 0; if(o.fini) o.fini(S); return; }
    if(S.t < next || i >= steps.length) return;
    const q = steps[i++]; next += q.sec;
    state.studyTiltX = q.tilt ? q.tilt[0] : 0; state.studyTiltY = q.tilt ? q.tilt[1] : 0;
    cStatus('<b>' + q.name + '</b>'); if(i === 1 || i % 4 === 0) captionShow(q.name, 2600);
    if(q.dit) peintreDit(q.dit);
    if(q.fn){
      const mask = colorMask(e, g => { g.fillStyle = g.strokeStyle = 'white'; g.lineCap = 'round'; q.fn(g, T); if(o.reserve && !q.devant) o.reserve(g, i, steps.length, q); }, q.flou || 0);
      const load = aqCharge(q.color), nb = q.bandes ?? 18;
      for(let j = 0; j < nb; j++) enq(e, { mode: 4, mask, maskCh: 0, fill: load, fillW: q.water, fillWRate: .88, fillPRate: q.pr ?? .94, band: [j / nb, (j + 1) / nb, q.dir ?? i % 3] }, j * q.sec * 41 * 18 / nb);
      S.course = { t0: e.clock, pas: q.sec * 41 * 18 / nb, teinte: q.color, pts: aqCourse(g => { q.fn(g, T); if(o.reserve && !q.devant) o.reserve(g, i, steps.length, q); }, nb, q.dir ?? i % 3) };
    } else S.course = null;
    if(q.apres) q.apres(q, e, T);
  };
  return S;
}

// Le héron : silhouette d'aigrette (coordonnées locales), posée selon le format.
const AQ_HERON = typeof Path2D !== 'undefined' ? new Path2D('M-.29 .13 Q-.17 -.03 .04 .028 C.16 .034 -.042 -.185 .083 -.255 Q.13 -.29 .19 -.243 L.365 -.208 L.17 -.218 C.05 -.22 .22 -.045 .153 .082 Q.102 .186 -.11 .14 L-.32 .19 L-.215 .13 Z') : null;
function aqHeronPose(iso){
  const k = iso.portrait ? Math.min(1.14, .8 / (.44 * iso.fx)) : .86, cx = iso.portrait ? .47 : .57, ky = iso.portrait ? 1.3 : 1;
  const feet = iso.portrait ? .74 : .80, cy = feet - .41 * k * ky * iso.fy;
  return { cx, cy, k, ky, feet };
}

// Aquarêve • partitions de lavis (L'Isle au petit matin, Le guetteur blanc, Après la pluie).
function riverBook(id){
  const e = engine, w = e.simW, h = e.simH, steps = [], T = aqTraceurs(e), { iso, pi, rand, R } = T;
  const arr = (n, f) => Array.from({ length: n }, (_, i) => f(i)), night = id === 'heron', forest = id === 'wood', sun = R(.52, .67);
  const { oval, line, cloud, taper, twig, cutout, waves } = T;
  function phase(name, color, fn, water = .022, sec = 6, extra){ steps.push({ name, color, fn: g => fn(g), water, sec, ...extra }); }
  // soleil (ou lune) : un disque vrai, un peu plus grand en portrait
  const sunR = iso.portrait ? 1.18 : 1;
  const disc = g => T.at(g, sun, .265, sunR, g => { g.beginPath(); g.ellipse(sun, .265, .06, .092, 0, 0, 2 * pi); g.fill(); });
  // le héron
  const H = aqHeronPose(iso);
  const local = (g, f) => T.at(g, H.cx, H.cy, 1, g => { g.translate(H.cx, H.cy); g.scale(.67 * H.k, H.k * H.ky); f(g); });
  const lw = iso.portrait ? 1.6 : 1.2, legs = g => { line(g, -.046, .125, -.09, .301, .009 * lw); line(g, -.09, .30, -.084, .413, .0065 * lw); line(g, .008, .13, .048, .275, .009 * lw); line(g, .048, .275, .04, .404, .0065 * lw); };
  const bird = g => local(g, g => { g.fill(AQ_HERON); legs(g); taper(g, .113, -.256, -.086, -.217, .007); });
  // le reflet : héron renversé sous les pattes, en tranches décalées par les rides (mêmes tranches à chaque passe)
  let tranches = [];
  const reflet = g => T.at(g, H.cx, H.cy, 1, g => {
    g.translate(H.cx, H.cy); g.scale(.67 * H.k, H.k * H.ky); g.translate(0, .41); g.scale(1, -.82); g.translate(0, -.41);
    for(const [y0, y1, dx] of tranches){ g.save(); g.beginPath(); g.rect(-1, y0, 2, y1 - y0); g.clip(); g.translate(dx, 0); g.fill(AQ_HERON); legs(g); g.restore(); }
  });
  // la nature morte du sous-bois : feuille, cristal, escargot, chacun à sa place selon le format
  const place = iso.portrait ? { feuille: [.44, .40, 1.0], quartz: [.70, .66, 1.05], escargot: [.30, .80, 1.2] } : { feuille: [.398, .476, 1], quartz: [.78, .48, 1], escargot: [.722, .721, 1] };
  const anchors = { feuille: [.398, .476], quartz: [.78, .48], escargot: [.722, .721] };
  const at = (g, key, f) => { const [ax, ay] = anchors[key], [bx, by, s] = place[key]; T.at(g, ax, ay, s, f, bx, by); };
  const leaf = (g, f) => at(g, 'feuille', g => { g.save(); g.translate(.398, .476); g.rotate(.39); g.scale(.78, 1); f(g); g.restore(); });
  const bladePath = new Path2D('M0 .343 C.003 .23 .174 .34 .144 .23 C.13 .196 .078 .224 .104 .177 C.173 .148 .225 .236 .24 .108 C.24 .05 .123 .084 .161 .032 C.26 .018 .287 -.062 .224 -.096 C.155 -.136 .146 -.046 .141 -.111 C.225 -.173 .212 -.256 .15 -.235 C.065 -.20 .117 -.156 .066 -.201 C.035 -.259 .15 -.28 .062 -.35 Q.002 -.421 0 -.394 Z');
  const blade = g => leaf(g, g => { for(const dd of [1, -1]){ g.save(); g.scale(dd, 1); g.fill(bladePath); g.restore(); } });
  const rocks = g => at(g, 'quartz', g => T.fill(g, [[.695, .59], [.714, .411], [.778, .32], [.842, .382], [.866, .55], [.808, .636], [.733, .625]]));
  const trees = arr(17, i => { const x = i < 10 ? R(.02, .308) : R(.76, .985); return [x, .56 - R(0, .06), R(.16, .42), R(-.1, .1)]; });
  if(night){ let y = -.30; while(y < .42){ const t = R(.022, .05); tranches.push([y, y + t, R(-.018, .018)]); y += t + R(.006, .016); } }
  if(!forest){
    phase(night ? 'L’heure indigo' : 'Céruléum dans l’air humide', night ? 'dusk' : 'mist', g => { for(let i = 0; i < 26; i++) cloud(g, rand(), R(-.1, .30), R(.16, .4), R(.04, .19), 48); cutout(g, disc); }, .074, 6,
      { dit: night ? 'Je couvre tout de nuit tiède, sauf la lune : le blanc du papier sera sa lumière.' : 'Un souffle de céruléum sur toute la feuille ; je contourne le soleil sans le toucher.' });
    phase('Le contre-jour', night ? 'rose' : 'honey', g => { cloud(g, sun, .33, .41, .135, 460); cloud(g, sun, .71, .13, .32, 220); cutout(g, disc); }, .049, 6,
      { dit: night ? 'Un rose très dilué derrière les arbres : la dernière lueur avant la nuit.' : 'Du miel autour du soleil, et sa colonne dans l’eau, tant que tout est humide.' });
    phase('Au loin, la ligne des bois', night ? 'lapis' : 'azure', g => { for(let j = 0; j < 3; j++){ const a = R(0, 7); for(let i = 0; i < 250; i++){ const x = i / 249, y = .343 + j * .034 + .049 * Math.sin(x * 7 + a) + .02 * Math.sin(x * 15 + a); line(g, x, y + R(-.012, .011), x, .461, .006, R(.17, .5)); } } }, .044, 6,
      { dit: 'Les bois lointains, en trois plans de plus en plus bleus : la distance est une affaire d’eau.' });
    phase('L’eau prend la couleur du ciel', night ? 'lapis' : 'azure', g => { for(let i = 0; i < 35; i++) cloud(g, rand(), R(.55, 1.1), .18, .096, 65); cutout(g, g => waves(g, 180, .51)); }, .064, 6,
      { dit: 'L’eau reprend le ciel ; je laisse des rides blanches, elles feront le courant.' });
    phase('Les deux rives', night ? 'ink' : 'green', g => { for(let i = 0; i < 110; i++){ const x = rand(), z = Math.abs(x - .54) * 2; if(z < .2) continue; const y = .50 - .16 * z * z; cloud(g, x, y, R(.024, .075), R(.025, .121) * z, 38); line(g, x, y, x, .495 + .092 * z * z, .023, .47); } }, .04, 6,
      { dit: 'Les rives se resserrent vers le fond : c’est elles qui creusent la perspective.' });
    phase('Les saules se penchent', night ? 'lapis' : 'lime', g => { for(const [x, y, a, l] of trees){ cloud(g, x + l, y - a, .089, .092); cloud(g, x + l - .02, y - a + .058, .06, .09); } }, .033, 6,
      { dit: night ? 'Les saules, presque noirs, mais je garde de l’air entre les masses.' : 'Les saules en masses légères, d’un vert acide : le printemps est encore jeune.' });
    phase('Écorces et rameaux', night ? 'black' : 'ink', g => { for(const [x, y, a, l] of trees){ taper(g, x, y, x + l, y - a, .0045); twig(g, x + l * .4, y - a * .4, a * .25, -1.57 + l * 3, 5); twig(g, x + l * .32, y - a * .32, a * .22, -1.4 + R(-.7, .7), 4); } }, .009, 9,
      { dit: 'Je prends la pointe pour les troncs et les rameaux. Peu d’eau : le trait doit rester net.' });
    phase('Feuilles nouvelles', night ? 'ink' : 'pine', g => { for(const [x, y, a, l] of trees) for(let i = 0; i < 280; i++){ const t = rand() * 6.28, dd = rand() ** .7; oval(g, x + l + .094 * dd * Math.sin(t), y - a + .139 * dd * Math.cos(t), R(.001, .011), R(.001, .006), R(-1, 1), rand() * .65); } }, .016, 6,
      { dit: 'Des touches de feuilles, posées une à une, plus denses au cœur des arbres.' });
    phase('Reflets entraînés par la pente', night ? 'ink' : 'pine', g => { for(const [x, y, a] of trees) for(let i = 0; i < 10; i++){ const u = x + R(-.053, .053); line(g, u, y, u + R(-.012, .012), y + a * R(.25, 1.04), R(.003, .022), R(.1, .55)); } cutout(g, g => waves(g, 310, .52)); }, .095, 8,
      { tilt: [0, -.26], dit: 'J’incline la planche vers moi : les reflets descendent tout seuls dans l’eau.',
        apres(q){ for(let j = 0; j < 16; j++) enq(e, { mode: 2, x0: w * rand(), y0: h * R(.12, .4), x1: w * rand(), y1: h * .24, radius: 1.3, press: .8, arc: 0, absorb: .09, load: ZERO12, waterLoad: 0, pigLoad: 0 }, q.sec * 770 + j * 66); } });
    phase('Une trouée dans le courant', night ? 'dusk' : 'mist', g => waves(g, 220, .52), .027, 6,
      { dit: 'Quelques rides claires traversent les reflets. L’eau bouge, même immobile.' });
    // reprise de « L'Isle, carnet de rive » : les reflets brisés en traits horizontaux sous chaque arbre
    phase('Reflets brisés en traits', night ? 'lapis' : 'azure', g => { for(const [x, y, a] of trees){ for(let z = 0; z < 34; z++){ const v = .52 + rand() * a * .95, u = x + R(-.05, .05); line(g, u, v, u + .05 * rand(), v + .002, R(.0015, .0075), R(.25, .7)); } } }, .02, 6,
      { dit: 'Sous les arbres, je casse les reflets en traits couchés : la surface frémit.' });
    phase('Le bord de la berge', 'ink', g => { for(let i = 0; i < 260; i++){ const x = rand(), z = Math.abs(x - .535) * 2; if(z < .34) continue; const y = .5 + z * z * .077 + R(-.01, .018); line(g, x, y, x + R(-.065, .047), y + .003, R(.001, .017), rand()); } waves(g, 62, .64); }, .013, 6,
      { dit: 'Un trait sombre et vif à la lisière de la berge, là où l’herbe touche l’eau.' });
    if(night){
      // le héron magnifié : modelé du plumage, bec, œil, reflet tremblé
      phase('L’ombre du plumage', 'plume', g => { bird(g); cutout(g, g => local(g, g => { g.translate(.045, -.055); g.fill(AQ_HERON); })); }, .036, 7,
        { devant: true, pr: .6, dit: 'Le héron est resté blanc depuis le début. Je pose seulement l’ombre, côté opposé à la lumière.' });
      phase('Le dessous de l’aile', 'plumeDeep', g => { local(g, g => { g.save(); g.clip(AQ_HERON); g.beginPath(); g.ellipse(-.04, .16, .22, .07, -.12, 0, 2 * pi); g.fill(); g.restore(); for(let j = 0; j < 9; j++) taper(g, -.02 + j * .004, .06, -.30 + rand() * .07, .18 + rand() * .03, .0011); }); }, .03, 6,
        { devant: true, pr: .55, dit: 'Un gris plus profond sous le ventre : le corps tourne, il n’est plus découpé.' });
      phase('Le reflet tremblé', 'dusk', g => reflet(g), .028, 6,
        { devant: true, pr: .35, dit: 'Son reflet, à peine teinté, tranché par les rides. Je le laisse trembler.' });
    }
    phase('Les joncs au premier plan', night ? 'black' : 'pine', g => { for(let i = 0; i < 205; i++){ const x = rand(), z = Math.abs(x - .55) * 2; if(z < .55) continue; const a = R(.01, .46) * (z - .4); taper(g, x, 1.02, x + R(-.13, .13), 1 - a, R(.001, .006)); if(i % 8 === 0) oval(g, x, 1 - a, .004, .03, .3); } if(night) for(let i = 0; i < 7; i++){ const x = H.cx + R(-.12, .14); taper(g, x, 1.02, x + R(-.04, .04), H.feet - R(.0, .08), R(.0012, .003)); } }, .009, 6,
      { devant: true, dit: night ? 'Des joncs passent devant ses pattes : il est dans le tableau, pas posé dessus.' : 'Les joncs au premier plan, d’un geste rapide de la pointe.' });
    phase(night ? 'Le guetteur' : 'Un vol dans la brume', 'black', g => {
      if(night){
        local(g, g => {
          g.beginPath(); g.ellipse(.140, -.248, .0045, .005, 0, 0, 2 * pi); g.fill();
          line(g, .164, -.227, .328, -.207, .0016);
        });
      } else for(let i = 0; i < 5; i++){ const x = .42 + i * .038, y = .26 + R(-.03, .024); T.at(g, x, y, 1, g => { g.lineWidth = .0028; g.beginPath(); g.moveTo(x - .016, y - .012); g.quadraticCurveTo(x - .004, y - .012, x, y); g.quadraticCurveTo(x + .005, y - .015, x + .017, y - .016); g.stroke(); }); }
    }, .003, 6, { devant: true, dit: night ? 'Un œil, l’arête du bec, quelques plumes fines. Il guette ; moi aussi.' : 'Cinq oiseaux dans la brume, à peine des virgules.' });
    if(night) phase('Le bec doré', 'gold', g => local(g, g => { T.fill(g, [[.17, -.232], [.365, -.208], [.17, -.216]]); line(g, -.09, .30, -.084, .413, .007); line(g, .048, .275, .04, .404, .007); }), .006, 5,
      { devant: true, dit: 'Une pointe de jaune sur le bec et les pattes : c’est la seule couleur chaude de la nuit.' });
  } else {
    phase('La terre d’ombre', 'earth', g => { for(let i = 0; i < 48; i++) cloud(g, rand(), rand(), .21, .17, 92); }, .075, 6, { dit: 'Une terre d’ombre partout, en larges nuages : le sol du sous-bois après l’averse.' });
    phase('La litière', 'black', g => { for(let i = 0; i < 73; i++) cloud(g, rand(), rand(), .11, .075, 37); }, .047, 6, { dit: 'Des sombres dans le mouillé : la litière se fond, sans contour.' });
    phase('Coussins de mousse', 'green', g => { for(let i = 0; i < 52; i++) cloud(g, rand(), rand(), .096, .125, 155); }, .05, 6, { dit: 'Les coussins de mousse boivent la couleur, chacun à sa façon.' });
    phase('Les tiges se redressent', 'lime', g => { for(let i = 0; i < 55; i++){ const x = rand(), y = rand(); for(let j = 0; j < 104; j++){ const a = x + R(-.083, .083), b = y + R(-.045, .045); line(g, a, b, a + R(-.012, .012), b - R(0, .045), R(.001, .006), rand()); } } }, .018, 6, { dit: 'Mille petites tiges, du bout du pinceau, qui se redressent vers la lumière.' });
    phase('Brindilles sèches', 'ink', g => { for(let i = 0; i < 42; i++) twig(g, rand(), rand(), R(.04, .16), rand() * 6.28, 3); }, .008, 6, { dit: 'Des brindilles sèches, en traits fins et cassés.' });
    phase('L’or du chêne', 'gold', blade, .048, 6, { dit: 'La feuille de chêne était réservée jusqu’ici. Je l’emplis d’or, d’un seul lavis.' });
    phase('Le cuivre se dépose', 'rust', g => { blade(g); cutout(g, g => { for(let i = 0; i < 140; i++) cloud(g, R(.16, .6), rand(), .05, .069, 14); }); }, .042, 6,
      { dit: 'Du cuivre dans l’or encore humide, et quelques gouttes d’eau claire pour l’écarter.',
        apres(q){ const [bx, by] = place.feuille; for(let j = 0; j < 4; j++) enq(e, { mode: 1, x0: w * (bx + R(-.11, .08)), y0: h * (1 - by + R(-.12, .12)), radius: h * R(.01, .03), waterLoad: .73, pigLoad: 0, load: ZERO12 }, q.sec * 790 + j * 141); } });
    phase('Le pli de la feuille', 'earth', g => leaf(g, g => { for(let i = 0; i < 640; i++) oval(g, R(-.12, .12), R(-.25, .25), R(.001, .008), R(.002, .016), .4, rand() * .55); line(g, 0, .474, 0, -.353, .005); for(const j of [-1, 1]) for(let i = 0; i < 6; i++){ const y = .27 - .09 * i, X = (.208 - .055 * Math.abs(i - 2)) * j; taper(g, 0, y, X, y - .12, .0037); for(let k = 1; k < 7; k++) line(g, X * k / 7, y - k * .12 / 7, X * (k + 1) / 7, y - k * .12 / 7 - .05, .0015, .7); } }), .009, 6,
      { dit: 'La nervure, puis les veines, au pinceau fin, sans appuyer.' });
    phase('Le cristal prend la lumière', 'mist', g => at(g, 'quartz', g => { T.fill(g, [[.778, .32], [.842, .382], [.866, .55], [.808, .636], [.802, .455]]); T.fill(g, [[.695, .59], [.714, .411], [.748, .449], [.733, .625]]); }), .016, 6,
      { dit: 'Le quartz est du papier blanc. Je teinte à peine deux facettes à l’ombre.' });
    phase('Les arêtes du quartz', 'azure', g => at(g, 'quartz', g => { line(g, .714, .411, .801, .456, .002); line(g, .801, .456, .809, .635, .003); line(g, .801, .456, .842, .382, .004); taper(g, .808, .636, .864, .547, .011); }), .008, 6,
      { dit: 'Trois arêtes bleues, et le cristal se tient debout.' });
    phase('Une coquille ambrée', 'rust', g => at(g, 'escargot', g => oval(g, .722, .721, .028, .043)), .02, 6, { dit: 'Une coquille ambrée, toute petite. Il faut s’approcher pour la voir.' });
    phase('Le petit voyageur', 'black', g => at(g, 'escargot', g => { let x = .722, y = .721; for(let i = 0; i < 72; i++){ const a = i / 5, r = .00037 * i, u = .722 + r * Math.cos(a), v = .721 + 1.5 * r * Math.sin(a); line(g, x, y, u, v, .003); x = u; y = v; } line(g, .687, .758, .769, .758, .012); line(g, .692, .756, .674, .726, .007); for(let k = 0; k < 2; k++){ line(g, .674, .727, .662 + k * .016, .699, .002); oval(g, .662 + k * .016, .699, .003, .004); } }), .006, 6,
      { dit: 'L’escargot sort ses cornes. Le tableau est fini quand il bouge.' });
  }
  const S = aqPartition(id, steps, { T, reserve(g, i, n, q){
    if(night && !q.devant){ cutout(g, bird); if(i >= 4) cutout(g, reflet); }
    if(forest && i < 6){ cutout(g, blade); cutout(g, rocks); }
  } });
  return S;
}
// ---------------------------------------------------------------------------
// Outils de composition en cercle vrai (rayons et distances en fraction du petit côté de la feuille).
// ---------------------------------------------------------------------------
function aqPolaire(iso, cx, cy, a, d){ return [cx + Math.cos(a) * d * iso.rx, cy + Math.sin(a) * d * iso.ry]; }
function aqRond(g, iso, cx, cy, r){ g.beginPath(); g.ellipse(cx, cy, Math.max(r * iso.rx, 1e-5), Math.max(r * iso.ry, 1e-5), 0, 0, 2 * Math.PI); g.fill(); }
// Transforme une liste de points d'un dessin 1,6:1 comme aqIsoAt (pour les traits au pinceau qui suivent un masque placé).
function aqMap(iso, ax, ay, s, bx, by){ bx = bx ?? ax; by = by ?? ay; return pts => pts.map(([x, y]) => [bx + (x - ax) * iso.fx * s, by + (y - ay) * iso.fy * s]); }
// Gouttes au compte-gouttes (mode pipette) en coordonnées de feuille 0-1 (y vers le bas).
function aqGoutte(u, v, r, water, pig, load, delay = 0){
  const e = engine;
  enq(e, { mode: 1, x0: u * e.simW, y0: (1 - v) * e.simH, radius: r * Math.min(e.simW, e.simH), waterLoad: water, pigLoad: pig, load: load || ZERO12, seed: 1 + Math.random() * 60 }, delay);
}
// Le doigt ou l'éponge : absorbe l'eau et soulève le pigment encore mobile.
function aqSouleve(u0, v0, u1, v1, r, amount, delay = 0){
  const e = engine;
  enq(e, { mode: 2, x0: u0 * e.simW, y0: (1 - v0) * e.simH, x1: u1 * e.simW, y1: (1 - v1) * e.simH, radius: r * Math.min(e.simW, e.simH), press: .8, arc: 0, absorb: amount, load: ZERO12, waterLoad: 0, pigLoad: 0 }, delay);
}

// Le ciel renversé : une mare vue d'en haut. Le ciel est au fond de l'eau, les cimes s'y penchent la tête en bas,
// le soleil est une réserve ; à la fin, des feuilles flottent à la surface et une goutte ouvre des ronds.
function aqCielRenverse(){
  const e = engine, T = aqTraceurs(e), { iso, R, rand, pi } = T, steps = [];
  const cx = .5, cy = iso.portrait ? .45 : .47, r0 = iso.portrait ? .44 : .41;          // ouverture du ciel (petit côté)
  const sun = aqPolaire(iso, cx, cy, -2.2, r0 * .42), sunR = .07;
  const ouverture = g => { g.beginPath(); for(let k = 0; k <= 96; k++){ const a = k / 96 * 2 * pi, rr = r0 * (1 + .07 * Math.sin(a * 5 + 1.3) + .045 * Math.sin(a * 11 + .4) + .03 * Math.sin(a * 23)); const [x, y] = aqPolaire(iso, cx, cy, a, rr); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.fill(); };
  const soleil = g => aqRond(g, iso, sun[0], sun[1], sunR);
  const big = Math.hypot(1 / iso.rx, 1 / iso.ry);                                       // distance jusqu'aux coins
  const troncs = Array.from({ length: iso.portrait ? 11 : 13 }, (_, i) => { const a = i / (iso.portrait ? 11 : 13) * 2 * pi + R(-.18, .18); return [a, R(.86, 1.02), R(.006, .014)]; });
  const feuilles = Array.from({ length: 7 }, () => { let u, v; do { [u, v] = aqPolaire(iso, cx, cy, R(0, 2 * pi), R(.12, r0 * 1.15)); } while(Math.hypot((u - sun[0]) / iso.rx, (v - sun[1]) / iso.ry) < .14); return [u, v, R(0, 2 * pi), R(.75, 1.25)]; });
  const ronds = aqPolaire(iso, cx, cy, .6, r0 * .45);
  const feuille = (g, x, y, a, s) => T.at(g, x, y, s * .9, g => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-.035, 0); g.quadraticCurveTo(0, -.03, .035, 0); g.quadraticCurveTo(0, .03, -.035, 0); g.fill(); g.restore(); });
  const ph = (name, color, fn, water, sec, extra) => steps.push({ name, color, fn, water, sec, ...extra });
  const halo = g => aqRond(g, iso, sun[0], sun[1], sunR * 2.2);
  ph('Le ciel au fond de l’eau', 'mist', g => { g.fillRect(0, 0, 1, 1); T.cutout(g, soleil); }, .085, 4,
    { dit: 'Je mouille toute la feuille d’un céruléum très pâle. Le soleil, lui, reste sec.' });
  ph('Le bleu du ciel', 'azure', g => { ouverture(g); T.cutout(g, halo); }, .09, 5,
    { pr: 1, dit: 'Dans la mare, le ciel : un bleu franc, posé large, qui contourne le soleil.' });
  ph('Plus profond vers le bord', 'cobalt', g => { for(let k = 0; k < 7; k++){ g.globalAlpha = .22; g.save(); g.beginPath(); g.rect(0, 0, 1, 1); for(let j = 0; j <= 64; j++){ const a2 = j / 64 * 2 * pi, [x, y] = aqPolaire(iso, cx, cy, a2, r0 * (.45 + k * .07)); j ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.clip('evenodd'); ouverture(g); g.restore(); } g.globalAlpha = 1; }, .07, 6,
    { pr: .9, flou: .03, dit: 'Plus profond vers le bord de l’eau, comme le ciel au-dessus des arbres.',
      apres(q){ for(let j = 0; j < 11; j++){ const a = R(0, 2 * pi), d = R(.06, r0 * .8), [u, v] = aqPolaire(iso, cx, cy, a, d); if(Math.hypot((u - sun[0]) / iso.rx, (v - sun[1]) / iso.ry) < sunR * 2) continue; const [u2, v2] = aqPolaire(iso, u, v, a + pi / 2 + R(-.3, .3), R(.06, .12)); aqSouleve(u, v, u2, v2, R(.025, .045), .5, 1800 + j * 200); } } });
  ph('Le halo du soleil', 'honey', g => { halo(g); T.cutout(g, soleil); }, .04, 5,
    { pr: .6, flou: .02, dit: 'J’ai soulevé des nuages à l’éponge. Autour du soleil, un peu de miel.' });
  ph('Les cimes renversées', 'green', g => { g.fillRect(0, 0, 1, 1); T.cutout(g, ouverture); for(let k = 0; k < 150; k++){ const a = R(0, 2 * pi), d = r0 * R(.92, 1.12), [x, y] = aqPolaire(iso, cx, cy, a, d); T.oval(g, x, y, R(.008, .03), R(.008, .03), R(0, 3), R(.4, .9)); } }, .06, 6,
    { dit: 'Les cimes des arbres, la tête en bas, tout autour : du vert posé dans le mouillé.' });
  ph('L’ombre des feuillages', 'pine', g => { g.globalAlpha = .55; g.fillRect(0, 0, 1, 1); g.globalAlpha = 1; T.cutout(g, ouverture); for(let k = 0; k < 420; k++){ const a = R(0, 2 * pi), d = r0 * (1.0 + rand() ** .7 * (big - 1.0)), [x, y] = aqPolaire(iso, cx, cy, a, d); T.oval(g, x, y, R(.006, .03), R(.004, .022), R(0, 3), R(.4, .9)); } }, .04, 7,
    { dit: 'Plus sombre vers les coins : on regarde vers le haut à travers les branches.' });
  ph('Les herbes au soleil', 'lime', g => { for(let k = 0; k < 160; k++){ const a = R(0, 2 * pi), d = r0 * R(1.02, 1.6), [x, y] = aqPolaire(iso, cx, cy, a, d); T.cloud(g, x, y, .02, .015, 8); } }, .03, 5,
    { pr: .8, dit: 'Des taches de vert-jaune là où le soleil touche les feuillages.' });
  ph('Les troncs convergent', 'black', g => { for(const [a, d0, wd] of troncs){ const [x0, y0] = aqPolaire(iso, cx, cy, a, big * 1.05), [x1, y1] = aqPolaire(iso, cx, cy, a + R(-.05, .05), r0 * d0); T.taper(g, x0, y0, x1, y1, wd * 1.6); for(let b = 0; b < 4; b++){ const t = R(.3, .8), [bx, by] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]; T.twig(g, bx, by, R(.05, .11), Math.atan2(y1 - y0, x1 - x0) + R(-.9, .9), 3); } } }, .012, 8,
    { dit: 'Les troncs filent vers le centre : vus dans l’eau, ils se rejoignent au fond du ciel.' });
  ph('Le feuillage noir', 'night', g => { for(let k = 0; k < 320; k++){ const a = R(0, 2 * pi), d = r0 * (1.2 + rand() ** 1.4 * (big - 1.1)), [x, y] = aqPolaire(iso, cx, cy, a, d); T.oval(g, x, y, R(.006, .026), R(.005, .02), R(0, 3), R(.4, .95)); } }, .018, 6,
    { dit: 'Un indigo dans les angles, par petites touches : la profondeur vient du contraste.' });
  ph('La lisière de l’eau', 'night', g => { g.save(); ouverture(g); g.restore(); T.cutout(g, g => { g.save(); g.translate(cx, cy); g.scale(.965, .965); g.translate(-cx, -cy); ouverture(g); g.restore(); }); }, .02, 5,
    { devant: true, pr: .7, dit: 'Un trait sombre le long du bord de la mare : la surface s’arrête là.' });
  ph('Les ronds dans l’eau', 'slate', g => { for(let k = 1; k <= 6; k++){ g.lineWidth = .0022; g.globalAlpha = .9 - k * .1; g.beginPath(); g.ellipse(ronds[0], ronds[1], k * .028 * iso.rx, k * .028 * iso.ry * .62, 0, 0, 2 * pi); g.stroke(); } g.globalAlpha = 1; }, .01, 6,
    { devant: true, dit: 'Une goutte tombe. Je trace ses ronds, de plus en plus pâles, et l’eau claire fait le reste.',
      apres(q){ aqGoutte(ronds[0], ronds[1], .025, .98, 0, null, 400); aqGoutte(ronds[0] + .02 * iso.rx, ronds[1] - .01, .012, .95, 0, null, 900); } });
  ph('Les feuilles qui flottent', 'rust', g => { for(const [x, y, a, s] of feuilles) feuille(g, x, y, a, s); }, .016, 6,
    { devant: true, dit: 'Quelques feuilles flottent à la surface. Elles sont dans notre monde, pas dans le reflet.' });
  ph('Leur ombre portée', 'plumeDeep', g => { for(const [x, y, a, s] of feuilles) feuille(g, x + .006 * iso.rx * 1.6, y + .01, a, s); T.cutout(g, g => { for(const [x, y, a, s] of feuilles) feuille(g, x, y, a, s); }); }, .006, 5,
    { devant: true, dit: 'Une ombre fine sous chaque feuille, décalée : la surface devient tangible.' });
  const S = aqPartition('sky', steps, { T, fin: 10, reserve(g, i, n, q){ if(i > 3) T.cutout(g, soleil); } });
  S.sansEmbellir = true;
  return S;
}

// La fleur de feu : une nuit bleue granuleuse, une lune intacte, des étoiles soulevées au doigt, et une fleur rouge
// peinte mouillé sur mouillé, dont les braises montent dans la nuit.
function aqFleurDeFeu(){
  const e = engine, T = aqTraceurs(e), { iso, R, rand, pi } = T, steps = [];
  const P = iso.portrait;
  const moon = P ? [.72, .16] : [.76, .21], moonR = P ? .085 : .075;
  const fl = P ? [.44, .57] : [.36, .47], flR = P ? .29 : .23;              // cœur de la fleur, rayon des pétales (petit côté)
  const horizon = P ? .80 : .76;
  const petales = Array.from({ length: 6 }, (_, i) => [i / 6 * 2 * pi - pi / 2 + R(-.12, .12), R(.85, 1.08)]);
  const petale = (g, a, k, grow = 1) => { const c = Math.cos(a), s = Math.sin(a), L = flR * k * grow, Wd = flR * .48 * k * grow;
    g.beginPath(); const pt = (u, v) => [fl[0] + (c * u - s * v) * iso.rx, fl[1] + (s * u + c * v) * iso.ry];
    let p = pt(0, 0); g.moveTo(...p);
    p = pt(L * .45, -Wd); const q1 = pt(L * .95, -Wd * .9), tip = pt(L, 0), q2 = pt(L * .95, Wd * .9), p2 = pt(L * .45, Wd);
    g.bezierCurveTo(...p, ...q1, ...tip); g.bezierCurveTo(...q2, ...p2, ...pt(0, 0)); g.fill(); };
  const fleur = (g, grow = 1) => { for(const [a, k] of petales) petale(g, a, k, grow); aqRond(g, iso, fl[0], fl[1], flR * .2 * grow); };
  const lune = g => aqRond(g, iso, moon[0], moon[1], moonR);
  const tige = g => { g.lineWidth = .010; g.beginPath(); g.moveTo(fl[0], fl[1]); g.bezierCurveTo(fl[0] - .05, fl[1] + .1, fl[0] + .05, horizon - .08, fl[0] - .01, 1.02); g.save(); g.scale(iso.fx, iso.fy); g.stroke(); g.restore(); };
  const feuillesTige = g => { for(const [t, sd] of [[.55, -1], [.78, 1]]){ const y = fl[1] + (1.0 - fl[1]) * t, x = fl[0] + .01; T.at(g, x, y, 1, g => { g.save(); g.translate(x, y); g.rotate(sd * .9); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(sd * .05, -.05, sd * .13, -.02); g.quadraticCurveTo(sd * .05, .01, 0, 0); g.fill(); g.restore(); }); } };
  const reflet = g => { for(let k = 0; k < 16; k++){ const y = horizon + .012 + k * (1 - horizon) / 16, wd = moonR * iso.rx * (1.3 - k * .05) * R(.6, 1.3); g.fillRect(moon[0] - wd + R(-.01, .01), y, wd * 2, (1 - horizon) / 16 * R(.3, .6)); } };
  const etoiles = Array.from({ length: P ? 26 : 30 }, () => { let u, v; do { u = R(.03, .97); v = R(.03, horizon - .1); } while(Math.hypot((u - moon[0]) / iso.rx, (v - moon[1]) / iso.ry) < moonR * 2.4 || Math.hypot((u - fl[0]) / iso.rx, (v - fl[1]) / iso.ry) < flR * 1.5); return [u, v, R(.006, .016)]; });
  const braises = Array.from({ length: 70 }, () => { const a = -pi / 2 + R(-.8, .8), d = flR * R(1.05, 2.2) * (1 + rand() * .8), [x, y] = aqPolaire(iso, fl[0], fl[1], a, d); return [x, y, R(.003, .008)]; }).filter(([x, y]) => y > .02 && Math.hypot((x - moon[0]) / iso.rx, (y - moon[1]) / iso.ry) > moonR * 1.8);
  const braisesRes = g => { for(const [x, y, r] of braises) aqRond(g, iso, x, y, r); };
  const etoilesRes = g => { for(const [u, v, r] of etoiles) aqRond(g, iso, u, v, r * .42); };
  const rive = Array.from({ length: 90 }, (_, i) => [i / 89, horizon - .006 - Math.abs(Math.sin(i * .37) * .02 + Math.sin(i * 1.3) * .01) - (rand() < .2 ? R(.01, .04) : 0)]);
  const ph = (name, color, fn, water, sec, extra) => steps.push({ name, color, fn, water, sec, ...extra });
  ph('La nuit granuleuse', 'night', g => { g.fillRect(0, 0, 1, horizon + .01); T.cutout(g, lune); T.cutout(g, g => fleur(g, .97)); T.cutout(g, etoilesRes); }, .085, 6,
    { dir: 2, dit: 'Une nuit d’outremer, très mouillée : le pigment va se loger dans le grain du papier.',
      apres(q){ etoiles.forEach(([u, v, r], j) => { aqSouleve(u, v, u + .002, v, r, .7, 3400 + j * 70); aqSouleve(u, v, u, v + .002, r * .6, .8, 5200 + j * 50); }); } });
  ph('Le haut du ciel', 'indigo', g => { for(let k = 0; k < 8; k++){ g.globalAlpha = .2; g.fillRect(0, 0, 1, .06 + k * .05); } g.globalAlpha = 1; for(let k = 0; k < 6; k++){ T.cutout(g, g => { g.globalAlpha = .3; aqRond(g, iso, moon[0], moon[1], moonR * (2.6 - k * .25)); }); } T.cutout(g, etoilesRes); }, .07, 6,
    { dir: 2, flou: .04, dit: 'Plus sombre vers le haut, dans le mouillé. J’ai soulevé les étoiles au doigt avant que ça sèche.' });
  ph('L’eau noire', 'indigo', g => { g.fillRect(0, horizon - .005, 1, 1); T.cutout(g, reflet); }, .07, 6,
    { dit: 'L’eau, plus noire que le ciel. Je garde la colonne de lune en tranches de papier blanc.' });
  ph('La rive lointaine', 'black', g => { g.beginPath(); g.moveTo(0, horizon + .012); for(const [x, y] of rive) g.lineTo(x, y); g.lineTo(1, horizon + .012); g.closePath(); g.fill(); for(let k = 0; k < 40; k++){ const x = R(0, 1); T.taper(g, x, horizon + .01, x + R(-.01, .01), horizon - R(.02, .07), R(.0008, .002)); } }, .02, 5,
    { dit: 'Une rive lointaine, presque noire : la ligne d’horizon devient un lieu.' });
  ph('La tige et les feuilles', 'sap', g => { tige(g); feuillesTige(g); }, .03, 6,
    { dit: 'La tige monte de l’eau, d’un seul trait, et deux feuilles s’en écartent.' });
  ph('L’eau claire dans les pétales', [], g => fleur(g), .09, 4,
    { pr: 0, dit: 'De l’eau claire seulement, dans la forme de la fleur. Le rouge viendra s’y répandre.' });
  ph('Le jaune au cœur', 'gold', g => aqRond(g, iso, fl[0], fl[1], flR * .55), .07, 4,
    { pr: .9, dit: 'Du jaune indien au cœur, dans l’eau claire : il va se fondre dans le rouge.' });
  ph('Le feu entre dans l’eau', [8, .95, 9, .55, 6, .12], g => { g.save(); fleur(g); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .7; aqRond(g, iso, fl[0], fl[1], flR * .3); g.restore(); }, .08, 6,
    { pr: .7, dit: 'Je touche les pétales mouillés de rouge : il fleurit tout seul, sans bord.',
      apres(q){ for(const [a, k] of petales){ const [u, v] = aqPolaire(iso, fl[0], fl[1], a, flR * k * .62); aqGoutte(u, v, .035, .8, 1, aqCharge([8, 1, 9, .6]), 800 + rand() * 1500); } } });
  ph('La lisière ardente', 'magenta', g => { for(const [a, k] of petales){ const [x, y] = aqPolaire(iso, fl[0], fl[1], a, flR * k * .82); T.oval(g, x, y, .05, .05, 0, .85); } }, .05, 5,
    { pr: .6, dit: 'Du rose quinacridone au bout des pétales encore humides : il se mêle au rouge, à sa façon.' });
  ph('Le cœur sombre', 'wine', g => { aqRond(g, iso, fl[0], fl[1], flR * .17); }, .02, 5,
    { dit: 'Le cœur, très sombre, presque sec : il doit garder un bord.',
      apres(q){ for(let j = 0; j < 14; j++){ const [u, v] = aqPolaire(iso, fl[0], fl[1], j / 14 * 2 * pi, flR * .26); aqGoutte(u, v, .006, .4, .9, aqCharge('black'), 1500 + j * 60); } } });
  ph('Les braises', 'orange', g => braisesRes(g), .02, 6,
    { devant: true, pr: .9, dit: 'Les braises montent dans la nuit : je les avais gardées blanches, je les touche d’orange.' });
  ph('Le halo de la lune', 'mist', g => { aqRond(g, iso, moon[0], moon[1], moonR * 1.35); T.cutout(g, lune); }, .012, 6,
    { devant: true, pr: .4, dit: 'Un halo à peine bleuté autour de la lune. Elle, je ne l’ai jamais touchée.' });
  const S = aqPartition('unplanned', steps, { T, fin: 10, reserve(g, i, n, q){ T.cutout(g, lune); T.cutout(g, braisesRes); } });
  S.sansEmbellir = true;
  return S;
}
function embellish(s,id){
 if(!s||s.sansEmbellir||s.embelli)return s;s.embelli=true
 const old=s.update,e=engine,pi=Math.PI,r=Math.random;let t=0,k=0
 const pr=id.startsWith('p'),times=pr?[5,17,31,44,63,76,101,114,141,175]:[3,12,24,38,51]
 const colors={rain:[7,10,6,4,0]}
 function dot(g,x,y,w,h,ang,a){g.globalAlpha=a;g.beginPath();g.ellipse(x,y,w,h,ang,0,pi*2);g.fill()}
 function gesture(g,x,y,X,Y,w,a){g.lineWidth=w;g.globalAlpha=a;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}
 s.update=(dt,now)=>{old(dt,now);t+=dt;if(t<times[k]||k>=times.length)return
 const i=k++,mask=colorMask(e,g=>{g.fillStyle=g.strokeStyle='#fff';g.lineCap='round'
 if(pr){
 const n=[9,14,23][+id[1]],l=i*.3,iso=aqIso(e)
 for(let j=0;j<n;j++){
 let a=j*pi*2/n+l;g.save();g.translate(.5,.5);g.scale(iso.rx,iso.ry);g.rotate(a)
 for(let m=0;m<9;m++){let b=m*.004;g.lineWidth=m===0?.008:.002;g.globalAlpha=.52;g.beginPath();g.moveTo(.035,b);g.bezierCurveTo(.13,.21*Math.cos(l)+b,.35,-.28*Math.sin(l),.48+.18*Math.cos(i),b);g.stroke()}
 for(let m=0;m<72;m++){let u=r()*.62;dot(g,u,.054*Math.sin(16*u+l)+r()*.045,r()*.008,.002,a,r())}
 g.restore()}
 }else if(id==='rain'){
 const pose=aqPoseSousBois(e),iso=pose.iso,isoF=pose.isoF,lx=x=>(x-pose.b[0])/(isoF.fx*pose.s)+.53,ly=y=>(y-pose.b[1])/(isoF.fy*pose.s)+.52
 for(let j=0;j<3200;j++){let x=r(),y=r(),u=lx(x),v=ly(y);if(i===2){if(Math.hypot((u-.51)*1.24,v-.48)>.246)continue}else if(Math.hypot(u-.51,v-.5)<.225||y<.24)continue;dot(g,x,y,(.002+r()*.02)*iso.fx,(.002+r()*.008)*iso.fy,r()*4,r()*.8)}
 if(i===4)aqIsoAt(g,isoF,.53,.52,pose.s,g=>{gesture(g,.657,.84,.404,.18,.005,1);for(let z=0;z<6;z++)for(let d of [-1,1])gesture(g,.64-z*.037,.79-z*.095,.61-z*.037+d*.145,.66-z*.095-d*.08,.002,.96)},pose.b[0],pose.b[1])
 g.globalCompositeOperation='destination-out';g.globalAlpha=1;pathFill(g,pose.quartz([[.68,.56],[.72,.35],[.78,.30],[.845,.39],[.83,.56],[.77,.61]]))}

 })
 let load=pr?P([1,9,3,10,8,0,9,2,4,1][i],.44):P(colors[id][i],i===4?.76:.47)
 for(let j=0;j<15;j++)enq(e,{mode:4,mask,maskCh:0,fill:load,fillW:i%2?.041:.013,fillWRate:.92,fillPRate:.9,band:[j/15,(j+1)/15,i%3]},j*280)
 };return s
}
function prism(){let j=+CARNET.active[1];return {uRes:[engine.resW,engine.resH],uTime:state.study.t,uAmount:.79,uChroma:.49,uPulse:.57,uHalo:.48,uKaleido:j===0?0:1,uMirror:1,uFlow:1,uSat:.88,uVignette:.95,uSides:j===2?9:5}}

// ---------------------------------------------------------------------------
// Pages neuves : Le martin-pêcheur, L'averse, Le courant (et, plus bas, D'après le motif).
// ---------------------------------------------------------------------------
// Repère « local » d'une figure : unités physiques (fraction du petit côté), origine en (cx, cy), échelle s.
function aqRepere(iso, cx, cy, s){
  return {
    n: (x, y) => [cx + x * s * iso.rx, cy + y * s * iso.ry],
    on: (g, f) => { g.save(); g.translate(cx, cy); g.scale(s * iso.rx, s * iso.ry); f(g); g.restore(); },
  };
}
function aqChemin(g, pts, close = true){ g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for(let i = 1; i < pts.length; i++){ const p = pts[i]; if(p.length === 6) g.bezierCurveTo(...p); else if(p.length === 4) g.quadraticCurveTo(...p); else g.lineTo(p[0], p[1]); } if(close) g.closePath(); }

// Le martin-pêcheur : posé sur une branche au-dessus de l'eau ; dos turquoise granuleux, poitrine orange,
// gorge réservée ; à la fin, une éclaboussure à la pipette là où il vient de plonger.
function aqMartin(){
  const e = engine, T = aqTraceurs(e), { iso, R, rand, pi } = T, steps = [], P = iso.portrait;
  const cx = P ? .52 : .40, cy = P ? .42 : .44, s = P ? 1.3 : 1.12;
  const B = aqRepere(iso, cx, cy, s);
  // silhouette (regard vers la gauche), unités physiques : grosse tête, long poignard du bec, corps trapu, queue courte
  const corps = [[-.168, -.188], [-.160, -.262, -.105, -.305, -.040, -.296], [.015, -.288, .040, -.250, .048, -.212], [.120, -.170, .178, -.070, .210, .040], [.335, .178], [.305, .205, .270, .215, .235, .205], [.170, .140], [.110, .205, .020, .215, -.055, .185], [-.130, .145, -.178, .060, -.174, -.030], [-.172, -.075, -.150, -.092, -.150, -.108], [-.165, -.128, -.172, -.155, -.168, -.188]];
  const bec = [[-.160, -.214], [-.300, -.198, -.385, -.176, -.430, -.158], [-.350, -.163, -.250, -.164, -.158, -.170]];
  const becBas = [[-.158, -.174], [-.260, -.167, -.340, -.163, -.400, -.161], [-.300, -.150, -.220, -.148, -.155, -.151]];
  const dos = [[-.170, -.192], [-.162, -.264, -.105, -.305, -.040, -.296], [.015, -.288, .040, -.250, .048, -.212], [.120, -.170, .178, -.070, .210, .040], [.335, .178], [.305, .205, .270, .215, .235, .205], [.170, .140], [.120, .110, .070, .040, .050, -.030], [.030, -.100, -.030, -.130, -.075, -.140], [-.115, -.150, -.150, -.170, -.170, -.192]];
  const raie = [[.030, -.205], [.085, -.165, .135, -.090, .170, -.005], [.195, .055, .230, .100, .268, .128], [.215, .100, .170, .060, .140, .005], [.110, -.070, .065, -.140, .030, -.205]];
  const aile = [[.000, -.130], [.055, -.165, .120, -.095, .160, -.010], [.200, .075, .255, .130, .305, .185], [.240, .175, .170, .140, .115, .095], [.050, .045, .000, -.040, .000, -.130]];
  const poitrine = [[-.140, -.098], [-.095, -.120, -.040, -.135, .005, -.115], [.055, -.070, .075, .030, .130, .100], [.168, .142], [.110, .202, .020, .212, -.055, .182], [-.130, .142, -.174, .058, -.170, -.030], [-.168, -.070, -.150, -.085, -.140, -.098]];
  const joue = [[-.150, -.196], [-.105, -.222, -.050, -.210, -.015, -.172], [-.050, -.150, -.105, -.152, -.150, -.172]];
  const cou = [[-.010, -.176], [.030, -.182, .062, -.155, .062, -.122], [.035, -.118, .005, -.135, -.010, -.176]];
  const gorge = [[-.168, -.146], [-.120, -.150, -.070, -.142, -.030, -.130], [-.065, -.102, -.110, -.092, -.150, -.104], [-.160, -.115, -.168, -.130, -.168, -.146]];
  const moustache = [[-.160, -.166], [-.110, -.158, -.040, -.162, .015, -.135], [.040, -.110, .050, -.090, .060, -.075], [.020, -.095, -.020, -.130, -.060, -.136], [-.100, -.146, -.140, -.145, -.160, -.166]];
  const oeil = [-.098, -.208];
  const fill = (g, pts) => { aqChemin(g, pts); g.fill(); };
  const rond = (g, x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 2 * pi); g.fill(); };
  const sans = (g, ...formes) => { g.save(); g.globalCompositeOperation = 'destination-out'; for(const f of formes) fill(g, f); g.restore(); };
  const oiseau = g => B.on(g, g => { fill(g, corps); fill(g, bec); fill(g, becBas); });
  // la branche : diagonale qui passe sous les pattes
  const pied = B.n(.03, .225), pente = P ? -.12 : -.18;
  const branche = (g, w = 1) => { const a = [-.05, pied[1] - pente * (pied[0] + .05)], b = [1.05, pied[1] + pente * (1.05 - pied[0])]; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(pied[0], pied[1] + .012, b[0], b[1]); g.save(); g.scale(iso.rx, iso.ry); g.lineWidth = .036 * w; g.stroke(); g.restore(); };
  const rameau = g => { const q = [pied[0] + .32, pied[1] + pente * .32]; T.twig(g, q[0], q[1], .09, -2.2, 3); T.twig(g, pied[0] - .24, pied[1] - pente * .24, .07, -1.1, 3); };
  const eau = P ? .70 : .72;
  const plouf = P ? [.30, .86] : [.74, .86];
  const bokeh = Array.from({ length: 16 }, () => [R(0, 1), R(0, eau - .05), R(.03, .09)]);
  const ph = (name, color, fn, water, sec, extra) => steps.push({ name, color, fn, water, sec, ...extra });
  ph('Le fond, mouillé', 'sap', g => { g.fillRect(0, 0, 1, eau + .02); }, .085, 6,
    { dit: 'Tout le fond d’abord, très mouillé : un vert tendre, flou, comme vu derrière l’oiseau.' });
  ph('La lumière des saules', 'ochre', g => { for(const [x, y, r] of bokeh.slice(0, 7)) aqRond(g, iso, x, y, r * .8); }, .05, 5,
    { pr: .7, flou: .025, dit: 'Des taches d’ocre dans le vert encore humide : le soleil à travers les feuilles.' });
  ph('L’ombre de la rive', 'teal', g => { g.globalAlpha = .7; g.fillRect(0, 0, 1, eau * .45); g.globalAlpha = 1; for(const [x, y, r] of bokeh.slice(7)){ g.globalAlpha = .6; aqRond(g, iso, x, y, r * 1.3); } g.globalAlpha = 1; }, .06, 6,
    { pr: .7, flou: .06, dit: 'Plus sombre en haut, du bleu-vert dans le vert : la rive opposée, sans contour.' });
  ph('L’eau dessous', 'azure', g => { g.fillRect(0, eau, 1, 1); T.cutout(g, g => T.waves(g, 120, eau + .02)); }, .07, 6,
    { dit: 'L’eau, en bas, plus froide. Je laisse des rides de papier : elle coule.' });
  ph('Le vert dans l’eau', 'sap', g => { for(let k = 0; k < 60; k++){ const x = R(0, 1), y = eau + R(.01, .25); T.line(g, x, y, x + R(.03, .12), y, R(.003, .01), R(.3, .8)); } }, .03, 5,
    { dit: 'Le vert de la rive revient dans l’eau, en traits couchés.' });
  ph('Son reflet', 'orange', g => { const [u, v] = B.n(-.02, .02); for(let k = 0; k < 14; k++){ const y = eau + .02 + k * .012, x = u + R(-.02, .02); T.line(g, x - .05, y, x + .05, y, .004, .8 - k * .05); } }, .02, 4,
    { dit: 'Une tache orange tremblée dans l’eau : son reflet.' });
  ph('Le reflet de la branche', 'earth', g => { for(let k = 0; k < 40; k++){ const x = R(0, 1), y = eau + R(.03, .2); T.line(g, x, y, x + R(.02, .08), y, R(.002, .006), R(.2, .6)); } }, .02, 5,
    { dit: 'Le reflet de la branche, cassé en traits couchés.' });
  ph('La branche', 'earth', g => { branche(g); rameau(g); }, .03, 6,
    { devant: true, dit: 'La branche d’un seul geste, appuyé au départ, plus léger vers la pointe.' });
  ph('L’écorce', 'black', g => { for(let k = 0; k < 70; k++){ const t = rand(), x = -.05 + 1.1 * t, y = pied[1] + pente * (x - pied[0]) + R(-.006, .006); T.line(g, x, y, x + R(.01, .04), y + R(-.002, .002), R(.001, .003), R(.3, .9)); } }, .008, 5,
    { devant: true, dit: 'Brosse presque sèche sur l’écorce : le grain du papier fait le relief.' });
  ph('Le dos turquoise', 'teal', g => B.on(g, g => { fill(g, dos); sans(g, joue, cou, raie, moustache); g.save(); g.globalCompositeOperation = 'destination-out'; rond(g, oeil[0], oeil[1], .030); g.restore(); }), .06, 7,
    { devant: true, pr: .82, dit: 'L’oiseau était réservé depuis le début. Le dos, en céruléum et phtalo : il va granuler.' });
  ph('Le dos turquoise', 'azure', g => B.on(g, g => fill(g, raie)), .05, 5,
    { devant: true, pr: .7 });
  ph('Le cobalt de l’aile', 'cobalt', g => B.on(g, g => { fill(g, aile); g.save(); g.globalCompositeOperation = 'destination-out'; for(let k = 0; k < 16; k++){ const t = (k % 8) / 8; rond(g, .035 + t * .15 + (k > 7 ? .03 : 0), -.095 + t * .17 + (k > 7 ? -.012 : .016), .006); } g.restore(); }), .045, 7,
    { devant: true, pr: .85, dit: 'Plus sombre sur l’aile, en épargnant de petites écailles claires.' });
  ph('Le cobalt de l’aile', 'night', g => B.on(g, g => { g.lineWidth = .007; for(let k = 0; k < 4; k++){ g.beginPath(); g.moveTo(.085 + k * .018, -.01 + k * .03); g.quadraticCurveTo(.17 + k * .018, .07 + k * .026, .262 + k * .016, .150 + k * .014); g.stroke(); } }), .012, 5,
    { devant: true, pr: .8 });
  ph('La calotte', 'cobalt', g => B.on(g, g => { g.save(); aqChemin(g, dos); g.clip(); g.lineWidth = .009; for(let r = 0; r < 4; r++){ const y = -.285 + r * .022; for(let k = 0; k < 5; k++){ const x = -.135 + k * .034 + (r % 2) * .016; if(Math.hypot(x - oeil[0], y - oeil[1]) < .045) continue; g.beginPath(); g.moveTo(x - .011, y + .004); g.quadraticCurveTo(x, y - .008, x + .011, y + .004); g.stroke(); } } g.restore(); }), .018, 6,
    { devant: true, dit: 'La calotte rayée de petites touches, pointe du pinceau.' });
  ph('La poitrine orange', 'orange', g => B.on(g, g => { fill(g, poitrine); fill(g, joue); sans(g, gorge); g.save(); g.globalCompositeOperation = 'destination-out'; rond(g, oeil[0], oeil[1], .030); g.restore(); }), .06, 7,
    { devant: true, pr: .88, dit: 'La poitrine et la joue, orange de cadmium et jaune indien, mouillé sur mouillé.' });
  ph('L’ombre du ventre', 'rust', g => B.on(g, g => { g.save(); aqChemin(g, poitrine); g.clip(); rond(g, .045, .185, .145, .075, -.15); rond(g, .10, .05, .035, .09, -.6); g.restore(); }), .035, 5,
    { devant: true, pr: .65, dit: 'Un peu de Sienne sous le ventre, pendant que l’orange est encore humide.' });
  ph('Le bec et l’œil', 'teal', g => B.on(g, g => fill(g, moustache)), .025, 5,
    { devant: true, pr: .9, dit: 'Le bec, long poignard sombre. L’œil. Et la moustache bleue sous la joue.' });
  ph('Le bec et l’œil', 'black', g => B.on(g, g => { fill(g, bec); fill(g, becBas); g.lineWidth = .008; g.beginPath(); g.moveTo(-.158, -.205); g.lineTo(-.125, -.208); g.stroke(); }), .008, 6,
    { devant: true, pr: .95 });
  ph('Le bec et l’œil', 'black', g => B.on(g, g => { rond(g, oeil[0], oeil[1], .025); g.save(); g.globalCompositeOperation = 'destination-out'; rond(g, oeil[0] - .008, oeil[1] - .009, .008); g.restore(); }), .006, 5,
    { devant: true, pr: .97 });
  ph('Le bec et l’œil', 'night', g => B.on(g, g => { g.lineWidth = .0055; g.globalAlpha = .8; g.beginPath(); g.moveTo(-.150, -.245); g.bezierCurveTo(-.120, -.300, -.055, -.312, -.005, -.285); g.stroke(); g.beginPath(); g.moveTo(-.168, -.040); g.bezierCurveTo(-.170, .070, -.115, .165, -.030, .195); g.stroke(); g.beginPath(); g.moveTo(.170, -.045); g.lineTo(.335, .178); g.lineTo(.245, .200); g.stroke(); g.globalAlpha = 1; }), .006, 4,
    { devant: true });
  ph('Les pattes', 'fire', g => B.on(g, g => { for(const x of [-.035, .050]){ g.lineWidth = .020; g.beginPath(); g.moveTo(x + .006, .188); g.lineTo(x, .222); g.stroke(); g.lineWidth = .011; for(const d of [-.030, -.008, .018]){ g.beginPath(); g.moveTo(x, .220); g.quadraticCurveTo(x + d * .8, .222, x + d, .244); g.stroke(); } } }), .008, 4,
    { devant: true, pr: .95, dit: 'Deux petites pattes rouges, serrées sur la branche.' });
  ph('L’éclat de l’œil', [], null, 0, 4,
    { dit: 'Je soulève un point de lumière dans l’œil : il est vivant.',
      apres(){ const [u, v] = B.n(oeil[0] - .007, oeil[1] - .008); aqSouleve(u, v, u, v, .004, .5, 200); } });
  ph('La plongée', 'night', g => { for(let k = 1; k <= 5; k++){ g.lineWidth = .004; g.globalAlpha = 1 - k * .15; g.beginPath(); g.ellipse(plouf[0], plouf[1], k * .03 * iso.rx, k * .03 * iso.ry * .4, 0, 0, 2 * pi); g.stroke(); } g.globalAlpha = 1; }, .01, 8,
    { devant: true, dit: 'Plouf. Son compagnon vient de plonger : l’éclaboussure, à la pipette.',
      apres(){ for(let k = 0; k < 12; k++){ const a = -pi / 2 + R(-1.1, 1.1), d = R(.02, .12), u = plouf[0] + Math.cos(a) * d * iso.rx, v = plouf[1] + Math.sin(a) * d * iso.ry * 1.4; aqGoutte(u, v, R(.004, .012), .9, k % 3 ? 0 : .5, k % 3 ? null : aqCharge('teal'), 300 + k * 90); } aqGoutte(plouf[0], plouf[1], .03, .98, 0, null, 200); } });
  return aqPartition('martin', steps, { T, fin: 10, reserve(g, i, n, q){ T.cutout(g, oiseau); } });
}

// L'averse : un ciel bas, des champs ; la pluie arrive en rideau, puis en gouttes qui ouvrent des auréoles
// dans le lavis frais ; le soleil revient, sèche tout, et un arc pâle se pose.
function aqAverse(){
  const e = engine, T = aqTraceurs(e), { iso, R, rand, pi } = T, steps = [], P = iso.portrait;
  const hz = P ? .66 : .62;
  const haie = Array.from({ length: 60 }, (_, i) => [i / 59, hz - R(.0, .04) - .02 * Math.sin(i * .4)]);
  const arc = { cx: P ? .62 : .66, cy: hz + .02, r: P ? .62 : .55 };
  const ph = (name, color, fn, water, sec, extra) => steps.push({ name, color, fn, water, sec, ...extra });
  ph('Le ciel bas', 'rain', g => { g.fillRect(0, 0, 1, hz + .01); }, .09, 5,
    { dir: 2, dit: 'Un ciel gris, très mouillé, sur toute la hauteur : l’averse arrive.' });
  ph('Les nuages lourds', 'indigo', g => { for(let k = 0; k < 18; k++) T.cloud(g, R(-.1, 1.1), R(.0, hz * .55), R(.15, .3), R(.05, .1), 70); }, .07, 6,
    { pr: .8, flou: .02, dit: 'Des masses plus sombres dans le gris humide : elles se fondent, sans bord.' });
  ph('Les champs', 'sap', g => { g.fillRect(0, hz, 1, 1); }, .07, 5,
    { dir: 2, dit: 'Les champs en bas, d’un vert mouillé qui touche le ciel.' });
  ph('Les sillons', 'earth', g => { for(let k = 0; k < 30; k++){ const x0 = R(-.8, 1.8), y1 = 1.02; T.line(g, .5 + (x0 - .5) * .04, hz + .01, x0, y1, R(.003, .009), R(.35, .8)); } for(let k = 0; k < 5; k++) T.oval(g, R(.05, .95), R(hz + .05, .9), R(.08, .2), R(.015, .04), 0, .7); }, .045, 6,
    { pr: .8, dit: 'Des sillons qui filent vers l’horizon, et des taches d’ocre : la terre mouillée.' });
  ph('La haie', 'pine', g => { for(const [x, y] of haie){ T.cloud(g, x, y, .03, .02, 22); } }, .04, 5,
    { dit: 'Une haie sombre sur l’horizon ; elle boit dans le ciel encore humide.' });
  ph('Le rideau de pluie', 'slate', g => { for(let k = 0; k < 90; k++){ const x = R(-.1, 1), y = R(.05, hz * .9); T.line(g, x, y, x + .03, y + R(.1, .3), R(.001, .003), R(.2, .7)); } }, .03, 7,
    { tilt: [.12, -.34], dit: 'J’incline la feuille vers moi : le gris coule en rideau, la pluie au loin.',
      apres(q){ for(let k = 0; k < 18; k++){ const x = R(.05, .95), y = R(.08, hz * .8); aqSouleve(x, y, x + .02, y + R(.12, .25), .006, .08, 1500 + k * 120); } } });
  ph('Les premières gouttes', [], null, 0, 4,
    { dit: 'Un nuage de fines gouttes au vaporisateur : la pluie touche la feuille.',
      apres(){ for(let k = 0; k < 10; k++){ const x = R(.05, .95), y = R(.05, .95); e.vaporiser(x * e.simW, (1 - y) * e.simH, { rayon: e.simH * .09, eau: .5, graine: k, auto: true, at: e.clock + k * 260 }); } } });
  ph('L’averse', [], null, 0, 9,
    { dit: 'Et maintenant de vraies gouttes, au hasard. Chacune ouvre une auréole dans le lavis frais.',
      apres(){ e.dryMul = 1.8; for(let k = 0; k < 64; k++) aqGoutte(R(.02, .98), R(.02, .98), R(.012, .038), .98, 0, null, 300 + k * 130 + R(0, 120)); } });
  ph('L’herbe du premier plan', 'pine', g => { for(let k = 0; k < 220; k++){ const x = R(-.02, 1.02); T.taper(g, x, 1.02, x + R(-.03, .03), 1 - R(.03, .16), R(.0008, .0025)); } }, .012, 5,
    { devant: true, dit: 'L’herbe haute du premier plan, couchée par la pluie.' });
  ph('Les flaques', 'azure', g => { for(let k = 0; k < 6; k++){ const x = R(.08, .92), y = R(hz + .06, .92); T.oval(g, x, y, R(.04, .09), R(.008, .016), 0, 1); } }, .05, 5,
    { dit: 'Dans les champs, des flaques prennent la couleur du ciel.' });
  ph('L’éclaircie', [], null, 0, 6,
    { dit: 'Le soleil revient. Je soulève une trouée dans le gris, en haut, et je laisse sécher.',
      apres(){ e.dryMul = 2.6; const [u, v] = [P ? .74 : .78, .14]; for(let k = 0; k < 7; k++) aqSouleve(u + R(-.08, .08), v + R(-.05, .06), u + R(-.08, .08), v + R(-.04, .06), .05, .07, k * 180); } });
  ph('La lumière revient', 'honey', g => { for(let k = 0; k < 6; k++){ g.globalAlpha = .25; aqRond(g, iso, P ? .74 : .78, .14, .12 + k * .05); } g.globalAlpha = 1; }, .03, 6,
    { pr: .5, flou: .04, dit: 'Un glacis de miel autour de la trouée, sur le gris sec : la lumière d’après la pluie.' });
  const bande = (g, k0, k1) => { g.beginPath(); g.ellipse(arc.cx, arc.cy, arc.r * (1 + k1) * iso.rx, arc.r * (1 + k1) * iso.ry, 0, pi, 2 * pi); g.ellipse(arc.cx, arc.cy, arc.r * (1 + k0) * iso.rx, arc.r * (1 + k0) * iso.ry, 0, 2 * pi, pi, true); g.closePath(); g.fill(); };
  ph('L’arc, à peine', [9, .26, 8, .22], g => bande(g, .06, .1), .03, 4,
    { devant: true, pr: .45, dit: 'Un arc, à peine : trois bandes pâles côte à côte, qui se touchent encore humides.' });
  ph('L’arc, jaune', [4, .26, 3, .3], g => bande(g, .03, .065), .03, 4, { devant: true, pr: .45 });
  ph('L’arc, bleu', [2, .2, 1, .1], g => bande(g, 0, .035), .03, 6, { devant: true, pr: .5, apres(){ e.dryMul = 1; } });
  return aqPartition('averse', steps, { T, fin: 10, reserve(g, i, n, q){ } });
}

// Le courant : une rivière penchée qui oscille lentement. Des galets sont réservés à la gomme, les pigments
// coulent et granulent, le sel fleurit sur l'eau ; à la fin on frotte la gomme et les galets apparaissent.
function aqCourant(){
  const e = engine, T = aqTraceurs(e), { iso, R, rand, pi } = T, steps = [], P = iso.portrait;
  // lit de la rivière : une bande sinueuse du haut vers le bas
  const lit = y => .5 + (P ? .16 : .12) * Math.sin(y * 4.2 + .6) + .05 * Math.sin(y * 9.3);
  const larg = y => (P ? .26 : .18) * (.85 + .25 * Math.sin(y * 3.1 + 1.2));
  const riviere = (g, k = 1) => { g.beginPath(); for(let i = 0; i <= 60; i++){ const y = -.05 + i / 60 * 1.1; g.lineTo(lit(y) - larg(y) * k, y); } for(let i = 60; i >= 0; i--){ const y = -.05 + i / 60 * 1.1; g.lineTo(lit(y) + larg(y) * k, y); } g.closePath(); g.fill(); };
  const galets = Array.from({ length: P ? 13 : 15 }, () => { const y = R(.08, .95), side = rand() < .5 ? -1 : 1; return [lit(y) + side * larg(y) * R(.15, .8), y, R(.018, .036)]; });
  const tStart = { pente: 0 }, ph = (name, color, fn, water, sec, extra) => steps.push({ name, color, fn, water, sec, ...extra });
  ph('Les galets réservés', [], null, 0, 4,
    { dit: 'Je pose d’abord des galets à la gomme de réserve : du latex, là où le papier doit rester blanc.',
      apres(){ galets.forEach(([u, v, r], k) => { const x = u * e.simW, y = (1 - v) * e.simH, rr = r * Math.min(e.simW, e.simH); e.gomme(x - rr * .5, y, x + rr * .5, y + rr * .2, { rayon: rr, auto: true, at: e.clock + k * 120 }); }); } });
  ph('Le lit mouillé', 'mist', g => riviere(g, 1.2), .16, 5,
    { pr: .5, dit: 'Le lit de la rivière, à l’eau presque claire, très large : tout va se passer dedans.' });
  ph('Les pigments en amont', [], null, 0, 5,
    { dit: 'En haut du courant, des gouttes de pigments qui granulent : outremer, céruléum, émeraude, Sienne.',
      apres(){ const ch = ['cobalt', 'teal', 'sap', 'rust', 'cobalt', 'teal']; for(let k = 0; k < 18; k++){ const y = R(.0, .32), x = lit(y) + R(-.75, .75) * larg(y); aqGoutte(x, y, R(.035, .065), .98, .95, aqCharge(ch[k % ch.length], 1.4), k * 140); } } });
  ph('Le courant gonfle', [], g => riviere(g, 1.05), .2, 3, { pr: 0, dit: 'Encore de l’eau claire dans tout le lit, pour que la couleur puisse voyager.' });
  ph('La pente', [], null, 0, 16,
    { dit: 'Je penche la feuille et je la balance doucement : la couleur descend, hésite, change de rive.',
      apres(){ tStart.pente = 1; } });
  ph('Une seconde vague', [], null, 0, 9,
    { dit: 'Une seconde vague de couleur, et un peu d’eau pour que le courant ne s’arrête pas.',
      apres(){ for(let k = 0; k < 14; k++){ const y = R(.0, .62), x = lit(y) + R(-.6, .6) * larg(y); aqGoutte(x, y, R(.035, .06), .98, k % 3 ? .9 : 0, aqCharge(k % 4 ? 'cobalt' : 'rust', 1.4), k * 180); } } });
  ph('Les berges', 'sap', g => { g.fillRect(0, 0, 1, 1); T.cutout(g, g => riviere(g, 1.12)); }, .05, 6,
    { tilt: [0, 0], dit: 'Les berges maintenant, d’un vert léger : là où elles touchent l’eau encore mouillée, les couleurs se mêlent.', apres(){ tStart.pente = 0; } });
  ph('L’ombre des rives', 'pine', g => { g.fillRect(0, 0, 1, 1); T.cutout(g, g => riviere(g, 1.45)); }, .04, 5,
    { pr: .7, flou: .03, dit: 'Plus sombre en s’éloignant de l’eau, dans le vert encore humide.' });
  ph('Les herbes de la rive', 'pine', g => { for(let k = 0; k < 260; k++){ const y = R(-.02, 1.02), side = rand() < .5 ? -1 : 1, x = lit(y) + side * larg(y) * R(1.15, 1.9); T.taper(g, x, y, x + R(-.03, .03), y - R(.02, .07), R(.0008, .002)); } }, .012, 6,
    { tilt: [0, 0], dit: 'Les herbes des rives, d’un geste vers le haut, pointe du pinceau.', apres(){ tStart.pente = 0; } });
  ph('Le sel', [], null, 0, 8,
    { dit: 'Quelques grains de sel sur l’eau encore humide : ils boivent et fleurissent en étoiles.',
      apres(){ for(let k = 0; k < 26; k++){ const y = R(.35, .95), x = lit(y) + R(-.8, .8) * larg(y); e.sel(x * e.simW, (1 - y) * e.simH, { rayon: R(1.2, 2.4) * e._cellRef(), graine: k * 3.1, force: .9 }); } } });
  ph('Le séchage', [], null, 0, 10, { dit: 'J’attends que tout sèche. La gomme ne se frotte que sur un papier sec.', apres(){ e.dryMul = 3.2; } });
  ph('On frotte la gomme', [], null, 0, 5,
    { dit: 'Je frotte la gomme : elle part avec la couleur posée dessus, et les galets apparaissent, blancs.',
      apres(){ e.dryMul = 1; e.frotterGomme(); } });
  ph('L’ombre des galets', 'slate', g => { for(const [u, v, r] of galets){ g.beginPath(); g.ellipse(u, v, r * 1.25 * iso.rx, r * iso.ry, 0, 0, 2 * pi); g.fill(); T.cutout(g, g => { g.beginPath(); g.ellipse(u - r * .4 * iso.rx, v - r * .45 * iso.ry, r * 1.2 * iso.rx, r * .95 * iso.ry, 0, 0, 2 * pi); g.fill(); }); } }, .012, 6,
    { devant: true, pr: .6, dit: 'Une ombre fine sous chaque galet, et ils prennent du poids dans le courant.' });
  const S = aqPartition('courant', steps, { T, fin: 10, chaque(S){ if(tStart.pente){ state.studyTiltX = .42 * Math.sin(S.t * .42); state.studyTiltY = -.4; } } });
  return S;
}

const AQ_PAGES_NEUVES = { martin: aqMartin, averse: aqAverse, courant: aqCourant };

// ---------------------------------------------------------------------------
// D'après le motif : le peintre regarde une image de référence (AQ_MOTIFS, aq-images.js), la réduit à ses grandes
// masses (en plissant les yeux), puis la peint du clair au foncé : quatre ou cinq valeurs, chacune divisée en
// familles de couleurs, chaque glacis posé sur le précédent sec ; les blancs restent du papier ; détails au fin.
// Les couleurs sont choisies parmi les douze godets (mélanges de deux pigments, Kubelka-Munk).
// ---------------------------------------------------------------------------
const aqMotifImages = {};
function aqImageMotif(key){
  if(aqMotifImages[key]) return aqMotifImages[key];
  const img = new Image(); img.decoding = 'async'; img.src = AQ_MOTIFS[key].src; aqMotifImages[key] = img;
  return img;
}
let aqNuancierCache = null;
function aqNuancier(){
  if(aqNuancierCache) return aqNuancierCache;
  const out = [], ids = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], sig = [.12, .22, .36, .55, .8, 1.15, 1.6];
  const refl = (v, s) => { let K = [0, 0, 0], S = 0, tot = 0; for(let i = 0; i < 12; i++){ const a = v[i]; if(!a) continue; tot += a; S += a * PIGMENTS[i].S; for(let c = 0; c < 3; c++) K[c] += a * PIGMENTS[i].K[c]; } return [0, 1, 2].map(c => kmReflect(K[c] * s, Math.max(S * s, 1e-4), 1.0, .9)); };
  for(const i of ids) for(const j of ids){ if(j < i) continue; for(const r of (i === j ? [0] : [.25, .5, .75])){ const v = ZERO12.slice(); v[i] += 1 - r; v[j] += r; for(const s of sig) out.push({ v, s, R: refl(v, s) }); } }
  return (aqNuancierCache = out);
}
const aqLab = R => { const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; const X = (.4124 * R[0] + .3576 * R[1] + .1805 * R[2]) / .9505, Y = .2126 * R[0] + .7152 * R[1] + .0722 * R[2], Z = (.0193 * R[0] + .1192 * R[1] + .9505 * R[2]) / 1.089; const fx = f(X), fy = f(Y), fz = f(Z); return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]; };
function aqMelangePour(R){
  const t = aqLab(R); let best = null, bd = 1e9;
  for(const e of aqNuancier()){ const l = e.lab || (e.lab = aqLab(e.R)); const d = (l[0] - t[0]) ** 2 * 1.2 + (l[1] - t[1]) ** 2 + (l[2] - t[2]) ** 2; if(d < bd){ bd = d; best = e; } }
  return best;
}
function aqNomTeinte(R){
  const [L, a, b] = aqLab(R), h = Math.atan2(b, a) * 180 / Math.PI, c = Math.hypot(a, b);
  if(c < 8) return L > 60 ? 'les gris clairs' : 'les gris';
  if(h > -30 && h <= 30) return 'les roses et les rouges';
  if(h > 30 && h <= 70) return 'les ocres et les orangés';
  if(h > 70 && h <= 105) return 'les jaunes';
  if(h > 105 && h <= 170) return 'les verts';
  if(h > 170 || h <= -120) return 'les bleus-verts';
  return 'les bleus';
}
function aqMotif(key){
  const img = aqImageMotif(key);
  let inner = null;
  const S = { id: 'motif-' + key, active: true, t: 0, log: [], parle: true, motif: AQ_MOTIFS[key],
    progress: () => inner ? inner.progress() : 0,
    update(dt, now){
      if(!inner){ if(!(img.complete && img.naturalWidth)) return; inner = aqMotifPartition(key, img); }
      inner.update(dt, now); S.t = inner.t;
      if(!inner.active){ S.active = false; S.done = true; }
    } };
  S.start = () => captionShow('D’après le motif · ' + AQ_MOTIFS[key].titre + ' — je regarde, puis je peins du clair au foncé.', 4200);
  return S;
}
function aqMotifPartition(key, img){
  const e = engine, iso = aqIso(e), m = AQ_MOTIFS[key];
  const W = e.simW * 2, H = e.simH * 2, sw = Math.max(48, Math.round(W / 3)), sh = Math.max(48, Math.round(H / 3));
  // 1. recadrage « cover » autour du foyer, image retournée (la rangée 0 des masques est le bas de la feuille)
  const c = document.createElement('canvas'); c.width = sw; c.height = sh;
  const x = c.getContext('2d', { willReadFrequently: true });
  const ia = img.naturalWidth / img.naturalHeight, fa = sw / sh;
  let cw = img.naturalWidth, ch = img.naturalHeight, ox = 0, oy = 0;
  if(ia > fa){ cw = ch * fa; ox = clamp(m.foyer * img.naturalWidth - cw / 2, 0, img.naturalWidth - cw); } else { ch = cw / fa; oy = (img.naturalHeight - ch) / 2; }
  x.save(); x.translate(0, sh); x.scale(1, -1); x.drawImage(img, ox, oy, cw, ch, 0, 0, sw, sh); x.restore();
  const px = x.getImageData(0, 0, sw, sh).data, N = sw * sh;
  const lin = new Float32Array(N * 3), Lv = new Float32Array(N);
  for(let i = 0; i < N; i++){ for(let k = 0; k < 3; k++) lin[i * 3 + k] = s2l(px[i * 4 + k] / 255); Lv[i] = aqLab([lin[i * 3], lin[i * 3 + 1], lin[i * 3 + 2]])[0] / 100; }
  // 2. valeurs : seuils par quantiles (les blancs vrais restent du papier)
  const sorted = Float32Array.from(Lv).sort(), q = f => sorted[Math.min(N - 1, Math.floor(f * N))];
  const t0 = Math.min(.93, Math.max(q(.94), .78)), seuils = [t0, Math.min(t0 - .04, q(.70)), Math.min(t0 - .1, q(.48)), Math.min(t0 - .18, q(.27)), Math.min(t0 - .28, q(.10))];
  // 3. familles de couleurs par valeur (k-moyennes sur la chrominance), glacis calculés couche après couche
  const acc = new Float32Array(N * 3).fill(.9), cl = new Int8Array(N);
  const steps = [], noms = ['La première eau, très pâle', 'La deuxième valeur', 'Les ombres', 'Les sombres', 'Les noirs colorés'];
  const dits = ['Je plisse les yeux devant le motif : il ne reste que de grandes masses. La plus claire d’abord, partout sauf les blancs.', 'Une fois sec, la deuxième valeur, un peu plus soutenue, là où l’ombre commence.', 'Les ombres, sur le papier sec : leurs bords restent nets, c’est voulu.', 'Les sombres, plus denses, en quelques taches seulement.', 'Les plus foncés. Jamais du noir : un mélange profond de deux couleurs.'];
  const masque = sel => { const md = new ImageData(sw, sh); for(let i = 0; i < N; i++){ if(sel(i)){ md.data[i * 4 + 3] = 255; } } const mc = document.createElement('canvas'); mc.width = sw; mc.height = sh; mc.getContext('2d').putImageData(md, 0, 0); return mc; };
  const dessine = mc => g => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(mc, 0, 0, W, H); g.restore(); };
  for(let k = 0; k < seuils.length; k++){
    const tk = seuils[k], tn = k + 1 < seuils.length ? seuils[k + 1] : -1;
    const dans = []; for(let i = 0; i < N; i++) if(Lv[i] < tk) dans.push(i);
    if(dans.length < N * .01) continue;
    const nC = k < 3 ? 3 : 2, chroma = i => { const r = lin[i * 3], g2 = lin[i * 3 + 1], b = lin[i * 3 + 2], s = r + g2 + b + 1e-4; return [(r - g2) / s, (r + g2 - 2 * b) / (2 * s)]; };
    let cent = Array.from({ length: nC }, (_, j) => chroma(dans[Math.floor((j + .5) / nC * dans.length * .999)]));
    for(let it = 0; it < 6; it++){
      const sum = cent.map(() => [0, 0, 0]);
      for(const i of dans){ const v = chroma(i); let b = 0, bd = 1e9; cent.forEach((cc, j) => { const d = (v[0] - cc[0]) ** 2 + (v[1] - cc[1]) ** 2; if(d < bd){ bd = d; b = j; } }); cl[i] = b; sum[b][0] += v[0]; sum[b][1] += v[1]; sum[b][2]++; }
      cent = cent.map((cc, j) => sum[j][2] ? [sum[j][0] / sum[j][2], sum[j][1] / sum[j][2]] : cc);
    }
    let premier = true;
    for(let j = 0; j < nC; j++){
      const membres = dans.filter(i => cl[i] === j); if(membres.length < N * .006) continue;
      const bande = membres.filter(i => Lv[i] >= tn); const ref = bande.length > membres.length * .1 ? bande : membres;
      const tgt = [0, 0, 0], cur = [0, 0, 0];
      for(const i of ref) for(let ch2 = 0; ch2 < 3; ch2++){ tgt[ch2] += lin[i * 3 + ch2]; cur[ch2] += acc[i * 3 + ch2]; }
      const glaze = [0, 1, 2].map(ch2 => clamp(tgt[ch2] / Math.max(cur[ch2], 1e-3), .03, 1) * .9);
      const mix = aqMelangePour(glaze);
      for(const i of membres) for(let ch2 = 0; ch2 < 3; ch2++) acc[i * 3 + ch2] *= mix.R[ch2] / .9;
      const load = []; for(let p = 0; p < 12; p++) if(mix.v[p] > 0) load.push(p, mix.v[p] * mix.s * .95);
      const set = new Set(membres), mc = masque(i => set.has(i));
      const nom = noms[k] + ' · ' + aqNomTeinte(tgt.map(v => v / ref.length));
      steps.push({ name: nom, color: load, fn: dessine(mc), water: k === 0 ? .085 : .06 - k * .004, sec: k === 0 ? 5 : 5.5, pr: .92, flou: k === 0 ? .012 : k === 1 ? .004 : 0,
        dit: premier ? dits[k] : null, apres: premier && k > 0 ? () => { e.dryMul = 1; } : null });
      premier = false;
    }
    steps.push({ name: 'Le séchage', color: [], fn: null, water: 0, sec: k === 0 ? 7 : 6, dit: k === 0 ? 'J’attends que la feuille sèche : le glacis suivant gardera ses bords.' : null, apres: () => { e.dryMul = 4; } });
  }
  // 4. détails au pinceau fin le long des contours les plus francs des valeurs sombres
  const grad = i => { const xx = i % sw, yy = (i / sw) | 0; if(xx < 1 || yy < 1 || xx >= sw - 1 || yy >= sh - 1) return [0, 0]; return [Lv[i + 1] - Lv[i - 1], Lv[i + sw] - Lv[i - sw]]; };
  const bords = []; for(let i = 0; i < N; i++){ if(Lv[i] > seuils[2]) continue; const [gx, gy] = grad(i), gm = Math.hypot(gx, gy); if(gm > .16) bords.push([i, gx / gm, gy / gm, gm]); }
  bords.sort((a, b) => b[3] - a[3]);
  const traits = bords.slice(0, 240);
  if(traits.length > 20){
    const dark = [0, 0, 0]; let n = 0; for(let i = 0; i < N; i++) if(Lv[i] < seuils[3]){ for(let ch2 = 0; ch2 < 3; ch2++) dark[ch2] += lin[i * 3 + ch2]; n++; }
    const mix = aqMelangePour(dark.map(v => clamp(v / Math.max(n, 1), .01, 1) * .5)), load = []; for(let p = 0; p < 12; p++) if(mix.v[p] > 0) load.push(p, mix.v[p] * Math.max(mix.s, .8) * .7);
    steps.push({ name: 'Les détails au fin', color: load, water: .012, sec: 6, pr: .9, dit: 'Pour finir, quelques traits au pinceau fin, là où les formes se découpent le plus nettement.', apres: () => { e.dryMul = 1; },
      fn: g => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = '#fff'; g.lineCap = 'round'; const kx = W / sw, ky = H / sh; for(const [i, gx, gy] of traits){ const xx = (i % sw + .5) * kx, yy = (((i / sw) | 0) + .5) * ky, L2 = (1.4 + Math.random() * 2) * kx; g.globalAlpha = .55 + Math.random() * .45; g.lineWidth = Math.max(1, kx * (.35 + Math.random() * .4)); g.beginPath(); g.moveTo(xx - gy * L2, yy + gx * L2); g.lineTo(xx + gy * L2, yy - gx * L2); g.stroke(); } g.restore(); } });
  }
  steps.push({ name: 'Le motif est là', color: [], fn: null, water: 0, sec: 4, dit: 'Ce n’est pas une copie : c’est ce que j’en ai vu. Le papier blanc fait la lumière.' });
  return aqPartition('motif-' + key, steps, { fin: 10 });
}
for(const k of Object.keys(typeof AQ_MOTIFS !== 'undefined' ? AQ_MOTIFS : {})) AQ_PAGES_NEUVES['motif-' + k] = () => aqMotif(k);

// ---------------------------------------------------------------------------
// Point d'entrée unique des tableaux peints : aqTableau(id) crée la scène d'une page, la feuille étant déjà
// préparée par l'appelant (engine.initSheet). Il ajoute les embellissements et les paroles du peintre, et rend
// un objet { update(dt), progress(), name?, start?, resume? } (null pour un identifiant inconnu : Prisme fx, feuille vierge).
// ---------------------------------------------------------------------------
function aqEtudeMinutee(n){
  const a = STUDIES[n], actions = a.build(), s = { active: true, t: 0, progress: () => Math.min(1, s.t / a.duration), update(dt){
    s.t += dt;
    for(const p of actions){
      if(p.done || s.t < (p.t ?? p.t0)) continue; p.done = true;
      if(p.type === 'tilt'){ state.studyTiltX = p.tx; state.studyTiltY = p.ty; }
      if(p.type === 'dry') engine.dryMul = p.mul;
      const load = P([0, 6, 9][p.pigId] ?? -1);
      if(p.type === 'drop') enq(engine, { mode: 1, x0: p.u * engine.simW, y0: p.v * engine.simH, waterLoad: p.waterLoad, pigLoad: p.pigLoad, radius: p.rNorm * Math.min(engine.simW, engine.simH) * .046, load, seed: p.seed }, 0);
      if(p.type === 'stroke'){ const pts = Array.from({ length: 18 }, (_, i) => { const v = evalCubic(p.pts, i / 17); return [v.u, 1 - v.v]; }); stroke(engine, pts, load, { width: p.size * .042, water: p.water, pig: p.pig, seed: p.seed, step: 12, pressFn: p.press ? () => p.press : undefined }); }
    }
    if(s.t >= a.duration){ s.active = false; s.done = true; }
  } };
  return s;
}
function aqTableau(id){
  let s = null;
  id = { river: 'isle', s0: 'blue' }[id] || id;          // doublons fondus : « L'Isle, carnet de rive » → l'Isle, « Les poches d'eau » → le trait bleu
  if(id === 'isle' || id === 'wood' || id === 'heron') s = riverBook(id);
  else if(id === 'sky') s = aqCielRenverse();
  else if(id === 'unplanned') s = aqFleurDeFeu();
  else if(id === 'rain') s = embellish(makeSpringScene('rain'), 'rain');
  else if(id === 'blue' || id === 'leaves' || id === 'finger'){
    s = id === 'blue' ? createBlueStudy(engine) : id === 'leaves' ? createLeavesStudy(engine) : createFingerStudy(engine);
    const cap = s.caption; s.start = () => captionShow(cap, 4600);
    if(!s.progress){ const d = s.hold ? { blue: 50, leaves: 30, finger: 32 }[id] : 40; s.progress = () => s.done ? 1 : Math.min(1, s.t / d); }
  }
  else if(/^s[0-3]$/.test(id)) s = aqEtudeMinutee(+id[1]);
  else if(/^p[0-2]$/.test(id)){ s = embellish(startPsyScene(+id[1]), id); s.progress = () => s.done ? 1 : Math.min(1, s.t / 210); }
  else if(typeof AQ_PAGES_NEUVES !== 'undefined' && AQ_PAGES_NEUVES[id]) s = AQ_PAGES_NEUVES[id]();
  if(s && !s.parle && typeof AQ_PAROLES !== 'undefined' && AQ_PAROLES[id]) aqParoles(s, AQ_PAROLES[id]);
  return s;
}
