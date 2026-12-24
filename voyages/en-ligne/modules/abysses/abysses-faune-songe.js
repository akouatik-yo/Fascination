// Abysses — faune des songes : arbre-lanterne (LanternTree), voile (Veil), cœur (Heart), formes de songe (Mirage, RibbonFish, Urchin)
// et leurs aides (grid, xyz, send, enrich), fabrique des acteurs (memo, actor, ALIAS, REELS), bancs (School/fish, Shoal/shoal), frondes (Fronds/kelp),
// et l'objet FAUNE (contrat du lot P1) : FAUNE.acteur(id), FAUNE.sillage(intensité), FAUNE.escales, FAUNE.groupes.
// School, les quatre Fronds et Shoal sont créés au chargement, dans cet ordre (après runSeed de abysses-decor.js).
// Dépend de : abysses-faune-reelle.js, abysses-maillages.js, abysses-etat.js, abysses-especes.js (à l'exécution).
'use strict';

// Une colonie enracinée. Les tiges secondaires ploient sous les fruits.
class LanternTree extends Animal{
 constructor(){
  super();this.kind='tree';this.base=[0,0];this.pickR=1.48;this.viewD=5.1;this.minD=1.39;this.maxD=14;this.flash=0;
  this.bp=f32(144*30*3);this.br=new Ribbons(new Array(144).fill(30));this.e=f32(30);
  this.stars=[];
  for(let i=0;i<144;i++)for(let j=0;j<30;j++){
   let v=j/29;
   this.br.st(i,j,v,...(i<48?[.085,.64,.59]:i<120?[.85,.46,.23]:[.14,.36,.33]),.87-.42*v)
  }
  this.br.commit();this.br.mat.emis=[.32,.89,.82];
  this.fruit=grid(10,9*72,true,14,[1,.45,.18],.49,[1,.62,.21]);
  let idx=[];
  for(let j=0;j<72;j++)for(let h=0;h<8;h++)for(let l=0;l<10;l++){
   let a=(j*9+h)*11+l;
   idx.push(a,a+1,a+11,a+1,a+12,a+11)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.fruit.bIdx);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);this.fruit.ni=idx.length;
  this.meshes=[this.br,this.fruit]
 }
 stim(){this.flash=1;ping(659.25,.04);return true}
 update(dt){
  let t=this.t+=dt,[x,y,z]=this.pos,V=this.bp,fr=this.fruit,E=this.e,F=this.flash*=Math.exp(-dt*.5);
  let length=single?2.54:rail?5.8:Math.max(1.6,y-bed(x,z)+.11);
  this.stars.length=0;
  let joint=(i,u)=>{
   let a=i*2.399963,reach=.47+.79*sqrt((i+.5)/48),l=reach*(1-cos(u*1.67)),sway=.05*sin(t*.71+2*u+a);
   let X=x+.078*sin(5*u+t*.58)+l*cos(a+sway),Z=z+.086*cos(4*u+t*.47)+l*sin(a+sway);
   let Y=y+.23+.56*sin(u*PI*.86)+.42*u*sin(i*7.31)-.21*u*u+.058*cos(t*.81+i)*u;
   return [X,Y,Z]
  };
  for(let k=0;k<144;k++){
   let i=k%48,drop=k>=48&&k<120,root=k>=120,j=k-48,arc=k*2.399963;
   let A=joint(i,k<96?1:.72),B=joint(i,0),fruit=.04+.039*(.5+.5*cos(i*61.73));
   for(let n=0;n<30;n++){
    let u=n/29,o=3*(k*30+n),X,Y,Z,p;
    if(drop){
     X=A[0]+u*u*(.12*sin(t+arc+u)+.05);Y=A[1]-u*(.29+.23*sin(arc*3.1)+.26*F);Z=A[2]+.08*u*cos(u*3.2+arc+t);
     p=pow(.5+.5*sin(t*1.43-i*.61-u*1.9-4),5);
     if(n===29){
      for(let h=0;h<=8;h++)for(let l=0;l<=10;l++){
       let v=h/8,a=TAU*l/10,r=fruit*pow(sin(v*PI),.74)*(.43+.62*v)*(1+.12*sin(5*a));
       xyz(fr,(9*j+h)*11+l,X+r*cos(a),Y-v*fruit*2.47,Z+r*sin(a),(.3+1.4*p+F)*sin(PI*v))
      }
      this.stars.push([X,Y-fruit*1.41,Z,1,.65,.14,.7+p*1.8+F,fruit*.67]);
     }
    }else if(root){
     let g=.059+.53*pow(u,3.8)*(.84+.6*cos(4*arc))+.043*sin(PI*u*2);
     let a=arc+4*u+.21*sin(5*u+t*.4);
     X=B[0]+g*cos(a)+.11*sin(6*u);Y=B[1]-length*u;Z=B[2]+g*sin(a);
     p=.67*pow(.5+.5*sin(t*1.43+u*5-arc),6)*pow(1-u,.62)
    }else{
     [X,Y,Z]=joint(i,u);
     p=pow(.5+.5*sin(t*1.43-i*.61-u*4),5)
    }
    V[o]=X;V[o+1]=Y;V[o+2]=Z;E[n]=.043+p*.86+F*.24;
    if(!drop&&n%4===0)this.stars.push([X,Y,Z,.33,.88,.94,p+.21+F*.34,.017])
   }
   this.br.fill(k,V,k*30,cam.P,root?.018:drop?.004:.014,.001,0,E)
  }
  this.br.upload();send(fr)
 }
}
class Veil extends Animal{
  constructor(x,y,z,w,d){
    super();
    this.kind='veil';this.name='Velum';this.pickR=Math.max(w,d)*0.55;this.viewD=Math.max(w,d)*1.8;this.minD=Math.max(w,d)*0.6;this.maxD=Math.max(w,d)*5;this.reach=0.1;
    this.alive=true;this.pos=[x,y,z];this.ax=[0,0,1];this.bx=[1,0,0];this.by=[0,1,0];this.bio=f32(16);this.bioC=f32(12);
    this.w=w;this.d=d;this.t=Math.random()*10;
    const g=new Grid(29,19,false,false);
    for(let j=0;j<19;j++)for(let i=0;i<29;i++)g.st(i,j,i/28,j/18,0.55,0.75,0.8,0.08+0.08*Math.sin(i/28*PI));
    g.commit();g.mat={gel:[2.2,1,0.2,0.4],gel2:[2.6,0.3,0.9,0.25],pat:[0,0,0,0],emis:[0.4,0.9,1],opaque:false,two:true};
    this.g=g;this.meshes=[g];this.update(0.001);
  }
  update(dt){
    this.t+=dt;const t=this.t,d=this.g.dyn;
    
    for(let j=0;j<19;j++)for(let i=0;i<29;i++){
      const u=i/28,v=j/18,o=(j*29+i)*7;
      const x=(u-0.5)*this.w*(0.7+0.3*Math.sin(v*PI));
      const z=(v-0.5)*this.d;
      const y=Math.sin(u*PI*2+t*0.5)*0.35+Math.sin(v*PI*3-t*0.4)*0.25+Math.sin((u+v)*PI*2+t*0.3)*0.15;
      d[o]=this.pos[0]+x;d[o+1]=this.pos[1]+y;d[o+2]=this.pos[2]+z;
      d[o+6]=0.12+0.88*Math.pow(0.5+0.5*Math.sin(u*9+t*0.8)*Math.sin(v*7-t*0.6),3);
    }
    this.g.normals();this.g.upload();
    const gl=0.5+0.5*Math.sin(t*0.6);
    this.bioC[0]=0.3*gl;this.bioC[1]=0.8*gl;this.bioC[2]=gl;
    this.setBio(0,this.pos[0],this.pos[1],this.pos[2],9,0.3*gl,0.8*gl,gl);
  }
}
class Heart extends Animal{
  constructor(x,y,z,r){
    super();
    this.kind='heart';this.name='Cor';this.pickR=r*1.5;this.viewD=r*4;this.minD=r*1.6;this.maxD=r*9;this.reach=0.1;
    this.alive=true;this.pos=[x,y,z];this.ax=[0,1,0];this.bx=[1,0,0];this.by=[0,0,1];this.bio=f32(16);this.bioC=f32(12);
    this.r=r;this.t=0;this.ringT=1;
    const g=new Grid(29,19,true,false);
    for(let j=0;j<19;j++)for(let i=0;i<29;i++)g.st(i,j,i/28,j/18,0.5,0.1,0.2,0.24);
    g.commit();g.mat={gel:[2,0.8,0.3,0.5],gel2:[2.4,0.4,1,0.3],pat:[0,0,0,0],emis:[1,0.4,0.6],opaque:false,two:true};
    this.g=g;this.meshes=[g];this.update(0.001);
  }
  update(dt){
    this.t+=dt;const t=this.t,d=this.g.dyn,r=this.r*(1+0.06*Math.sin(t*1.2));
    for(let j=0;j<19;j++)for(let i=0;i<29;i++){
      const ph=j/18*PI,th=i/28*TAU,o=(j*29+i)*7;
      d[o]=this.pos[0]+r*Math.sin(ph)*Math.cos(th);d[o+1]=this.pos[1]+r*Math.cos(ph);d[o+2]=this.pos[2]+r*Math.sin(ph)*Math.sin(th);
      d[o+6]=0.16+0.53*Math.pow(0.5+0.5*Math.sin(t*1.5-ph*3),4);
    }
    this.g.normals();this.g.upload();
    const gl=0.6+0.4*Math.sin(t*1.2);
    this.bioC[0]=gl;this.bioC[1]=0.4*gl;this.bioC[2]=0.6*gl;
    this.setBio(0,this.pos[0],this.pos[1],this.pos[2],11,gl,0.4*gl,0.6*gl);
    this.ringT-=dt;
    if(this.ringT<=0){this.ringT=3.6;for(let k=0;k<26;k++){const a=k/26*TAU;glow({x:this.pos[0]+Math.cos(a)*r*1.2,y:this.pos[1]+Math.sin(a)*r*0.35,z:this.pos[2]+Math.sin(a)*r*1.2,vx:Math.cos(a)*0.35,vy:0.04,vz:Math.sin(a)*0.35,life:6,s:0.035,r:1,g:0.45,b:0.65,k:0,a:0.55});}}
  }
}

function grid(u,v,seam,pat,col,op,emission){
 const g=new Grid(u+1,v+1,seam,false);
 for(let j=0;j<=v;j++)for(let i=0;i<=u;i++)g.st(i,j,i/u,j/v,...col,op);
 g.commit();g.mat.pat=[pat,12,.76,0];g.mat.emis=emission;g.mat.two=true;return g;
}
function xyz(g,i,x,y,z,e){let D=g.dyn,o=i*7;D[o]=x;D[o+1]=y;D[o+2]=z;D[o+6]=e}
function send(g){g.normals();g.upload()}
// Plis internes en corolle, ancrés à la paroi de l'ombrelle.
function enrich(a){
 const sp=a.sp,col=sp.color;
 const g=grid(72,12,true,11,[Math.min(1,col[0]*1.18+.09),col[1]*.83,col[2]*.94],.42,sp.glow);
 a.meshes.unshift(g);const upd=a.update;
 a.update=function(dt){
  upd.call(this,dt);
  const c=pulse(this.ph),P=this.pos,b=this.bx,h=this.by,ax=this.ax,w=this.W,t=this.t;
  for(let i=0;i<=72;i++){
   let th=i*TAU/72,petal=.5+.5*cos(th*(sp.fiction?sp.lobes:8));
   for(let j=0;j<=12;j++){
    let f=j/12,an=th+.2*f*sin(t*.61+th*4),r=w*(.07+.32*f+.11*sin(PI*f)+.085*petal*f)*(1-.18*c),z=this.H*(.77-.92*f)-w*f*f*(.36*petal+.12*sin(2*t+th*8)+.055*cos(th*23));
    let x=r*cos(an),y=r*sin(an);
    xyz(g,j*73+i,P[0]+x*b[0]+y*h[0]+z*ax[0],P[1]+x*b[1]+y*h[1]+z*ax[1],P[2]+x*b[2]+y*h[2]+z*ax[2],this.glow*(.35+.3*petal));
   }
  }send(g);
 };
}
// Quatre architectures de nage ou de floraison, dont deux exclusives à cette plongée
class Mirage extends Animal{
 constructor(id){
  super();this.id=id;this.flash=0;this.alive=true;this.kind=id;this.name=byId[id].latin;
  this.pickR=1.02;this.viewD=this.pickR*5;this.minD=this.pickR*1.65;this.maxD=this.viewD*3;
  const g=byId[id].glow;
  if(id==='aile')this.meshes.push(grid(64,24,false,16,[.38,.68,.96],.35,g));
  if(id==='fleur')for(let k=0;k<3;k++)this.meshes.push(grid(120,12,true,14,[1,.32+.21*k,.5],.26,k%2?[.95,.19,.54]:[1,.61,.12]));
  this.stars=[];
 }
 stim(){this.flash=1;ping(392,.06);return true}
 update(dt){
  const [X,Y,Z]=this.pos,t=this.t+=dt,id=this.id,g=this.meshes[0],F=this.flash*=Math.exp(-dt*.86);
  this.stars.length=0;
  if(id==='aile'){
   for(let i=0;i<=64;i++){
    let u=i/32-1,w=abs(u),a=w*2.7-1.6*t;
    for(let j=0;j<=24;j++){
     let v=j/24,s=sin(PI*v),x=u*(.68+.62*s+.09*cos(v*21)*w*w),
     z=(v-.5)*1.6*(1.-.85*w)+.57*w*w,y=w*(.45*sin(a+v*1.7)+.09*sin(11*v-t))+.07*s-.28*z;
     xyz(g,j*65+i,X+x,Y+y,Z+z,.12+.68*pow(w,3)+.21*s+F);
     if(j===24&&i%2===0)this.stars.push([X+x,Y+y,Z+z,.42,.9,1,1,.017]);
    }
   }
   for(let k=0;k<85;k++){let s=k/84;this.stars.push([X+.13*sin(9*s-2*t)*s,Y-.21-.46*s+.09*sin(s*9-t)*s,Z+.8+1.6*s,.25,.68,1,1-s,.024]);}
   send(g);
  }else if(id==='fleur'){
   this.meshes.forEach((g,k)=>{
    for(let i=0;i<=120;i++){
     const a=i/120*TAU,pet=.5+.5*cos(a*(10-k*2)),th=a+.09*t*(k%2?1:-1)+k;
     for(let j=0;j<=12;j++){
      const v=j/12,r=(1-k*.24)*v*(.55+.45*pet)*(.88+.1*cos(t*.85+3*v+k));
      xyz(g,j*121+i,X+r*cos(th),Y+r*sin(th),Z+.26*sin(v*PI)+.17*r*cos(t+th*4)+.18*v-.22*k,.15+.64*pet*v+F);
     }
    }send(g)
   });
   for(let k=0;k<90;k++){let a=2.39996*k+t*.24,r=sqrt(k)*.014;this.stars.push([X+cos(a)*r,Y+sin(a)*r,Z-.51+.07*sin(t+a),1,.66,.23,1,.022])}
  }else{
   for(let k=0;k<510;k++){
    let v=k/510,a=3.1*t*.24+v*32+k%3*TAU/3,r=(.17+.54*sin(PI*v)+.19*cos(2*t+v*14))*(1+F);
    this.stars.push([X+cos(a)*r,Y+1.65*(v-.5)+.1*sin(a*3),Z+sin(a)*r,1,.55+.42*v,.22+.76*pow(sin(a),2),.9,.009+.019*pow(cos(k*8),4)]);
   }
  }
 }
}
// Une nageoire de chaque côté de la ligne vertébrale. Le retard augmente
// du museau vers la queue et de la racine vers le bord libre de la membrane.
class RibbonFish extends Animal{
 constructor(id){
  super();this.id=this.kind=id;this.flash=0;this.stars=[];this.size=id==='ombre'?2.08:1;
  this.pickR=this.size*1.52;this.viewD=this.size*6.2;this.minD=this.size*1.36;this.maxD=this.size*16;
  this.dorsal=grid(96,12,false,19,[.92,.47,.23],.29,[1,.34,.12]);
  this.body=grid(32,96,true,17,[.05,.48,.68],.69,[.14,.91,.94]);
  this.fins=[-1,1].map(s=>grid(86,20,false,18,[.31,.45,.91],.32,[.48,.61,1]));
  this.trail=new Ribbons(new Array(14).fill(32));this.streams=f32(14*32*3);this.e=f32(32);
  for(let i=0;i<14;i++)for(let j=0;j<32;j++)this.trail.st(i,j,j/31,.22,.69,.79,.55);
  this.trail.mat.emis=[.33,.81,1];this.trail.commit();this.meshes=[this.trail,...this.fins,this.body,this.dorsal];
  if(id==='ombre'){this.body.mat.emis=[.16,.4,1];this.dorsal.mat.emis=[.14,.78,1]}
 }
 stim(){this.flash=1;ping(146.83,.034);return true}
 update(dt){
  let t=this.t+=dt,F=this.flash*=Math.exp(-dt*.64),S=this.size,[x,y,z]=this.pos;
  let rot=.19*sin(.35*t),H=this.drift[0]<0?-1:1,ca=cos(rot),sa=sin(rot);
  let large=this.id==='ombre',d=large?1.35:1;
  this.stars.length=0;
  let joint=u=>{
   let angle=8*u-1.6*t+.19*sin(t*.71);
   let h=.24*d*pow(Math.max(.00001,sin(PI*u)),.39)*pow(1-u,.62)*(.98+.34*cos(u*5.)+.08*cos(4*u));
   let a=(.43-u)*3.95,b=.32*sin(angle)*(.36+u)+.14*sin(4*u+t*.62);
   let c=.48*sin(6.7*u-t*1.96)*(.22+u);
   return [x+S*H*(ca*a-sa*c),y+S*b,z+S*(sa*a+ca*c),S*(h+.007),.19+.71*pow(.5+.5*cos(24*u-t*2.35),5)+F*.87]
  };
  for(let j=0;j<=96;j++){
   let u=j/96,[X,Y,Z,r,e]=joint(u);
   for(let i=0;i<=32;i++){
    let a=TAU*i/32,flute=1+.026*sin(a*8+t+u*5);
    xyz(this.body,j*33+i,X,Y+r*flute*cos(a),Z+r*flute*sin(a)*.78,e*.72)
   }
   for(let i=0;i<=12;i++){
    let v=i/12,q=v*(.49+.18*sin(u*7-t))*(1+.1*sin(106*u))*pow(sin(u*PI),.64);
    xyz(this.dorsal,i*97+j,X-H*S*q*.29,Y+r*.75+S*q,Z+.105*S*v*sin(t-8*u),e*(.09+.65*v))
   }
   if(j%2===0)for(let h of [1,-1])this.stars.push([X,Y+.28*r*sin(19*u+t),Z+h*r*.8,.3,.86,1,e*1.48,.015*S]);
   if(j===6)for(let h of [1,-1])this.stars.push([X,Y+.26*r,Z+h*r*.81,1,.67,.26,1.63,.045*S])
  }
  for(let k=0;k<2;k++){
   let g=this.fins[k],sign=k?1:-1;
   for(let j=0;j<=86;j++){
    let u=j/86,[X,Y,Z,r,e]=joint(.073+u*.88);
    for(let i=0;i<=20;i++){
     let v=i/20,sp=sin(PI*u),veil=(.18+.95*pow(sp,.67)*(.62+.38*cos(6.73*u)))+.23*pow(sp,2);
     let w=v*veil*(1+.071*sin(62*u+v*4)+.04*sin(138*u))*S;
     let wave=.84*sin(t*1.71-8*u-v*1.73)+.16*sin(t*2.7-u*19-v*6);
     let A=X-H*.43*w,B=Y+w*wave,C=Z+sign*(r*.54+w*(1.12-.33*wave*wave));
     xyz(g,i*87+j,A,B,C,e*(.13+.66*v*v));
     if(i===20&&j%3===0)this.stars.push([A,B,C,large?.18:.95,.58,1,e,.019*S])
    }
   }send(g)
  }
  for(let k=0;k<14;k++){
   let [X,Y,Z,r,e]=joint(k<4?.11:.75+.023*(k-4));
   for(let j=0;j<32;j++){
    let u=j/31,p=3*(k*32+j),m=S*u,a=t*1.42-4.1*u+k*.66;
    this.streams[p]=X-H*m*(k<4?.91:1.55+.18*cos(k));
    this.streams[p+1]=Y+r*cos(k)+m*(.34*sin(a)+.21*cos(k*8));
    this.streams[p+2]=Z+r*sin(k)+m*(.27*cos(a)+.22*sin(k*7.9));
    this.e[j]=(.21+.26*sin(11*u-2*t+k)+F*.5)*(1-u)
   }
   this.trail.fill(k,this.streams,k*32,cam.P,.008*S,.001,0,this.e);
  }
  this.trail.upload();send(this.dorsal);send(this.body)
 }
}
// Organisme pélagique à symétrie radiale. Chaque filament porte des ampoules de lumière.
class Urchin extends Animal{
 constructor(){
  super();this.kind='givre';this.pickR=.98;this.minD=1.44;this.viewD=4.72;this.maxD=11;this.stars=[];this.flash=0;
  this.tuft=new Ribbons(new Array(144).fill(24));this.xyz=f32(144*24*3);this.em=f32(24);
  for(let j=0;j<144;j++)for(let n=0;n<24;n++)this.tuft.st(j,n,n/23,.44,.7,.84,.59);
  this.tuft.mat.emis=[.24,.88,1];this.tuft.commit();
  this.g=grid(48,24,true,14,[.7,.41,.13],.37,[1,.52,.17]);this.meshes=[this.g,this.tuft]
 }
 stim(){this.flash=1;ping(784,.04);return true}
 update(dt){
  let t=this.t+=dt,F=this.flash*=Math.exp(-dt*.7),[X,Y,Z]=this.pos;
  this.stars.length=0;
  for(let j=0;j<144;j++){
   let v=j/144,q=v*2-1,w=sqrt(1-q*q),a=j*2.399963+t*.22,h=.7+.18*sin(2*t+q*4)+.15*cos(j*41)+.29*F;
   for(let n=0;n<24;n++){
    let u=n/23,o=(j*24+n)*3,r=.125+u*h,b=a+u*u*(.6+.24*sin(u*7-t+j)),M=.1*u*u*sin(4*u-t*1.3+v*12);
    let p=this.xyz;
    p[o]=X+w*r*cos(b)+M;p[o+1]=Y+q*r+M*.7;p[o+2]=Z+w*r*sin(b);
    let step=pow(.5+.5*sin(u*8.6+v*11-t*2.24),6);
    this.em[n]=.079+.43*step+F*.32;
    if(n===23||n===16||n===11)this.stars.push([p[o],p[o+1],p[o+2],.32+.67*u*u,.92-.26*q*q,1-.7*v,.45+1.16*step+F,n===23?.026:.012]);
   }
   this.tuft.fill(j,this.xyz,24*j,cam.P,.008,.001,0,this.em)
  }this.tuft.upload();
  for(let j=0;j<=24;j++)for(let i=0;i<=48;i++){
   let a=i/48*TAU,b=j/24*PI,r=.179+.023*sin(a*7+b*9+t);
   xyz(this.g,49*j+i,X+r*sin(b)*cos(a),Y+r*cos(b),Z+r*sin(b)*sin(a),.28+.18*sin(13*b-t))
  }send(this.g)
 }
}
const memo={};
// Fiches fondues : l'ancien identifiant mène à l'espèce qui reste.
const ALIAS={bentho:'benthocodon'};
// Machines de la faune réelle ajoutée au lot P1 (abysses-faune-reelle.js), créées à la première rencontre.
const REELS={sipho:()=>new Praya(),vampyro:()=>new Vampyro(),tomopteris:()=>new Tomopteris(),enypniastes:()=>new Enypniastes(),amphipodes:()=>new Amphipodes(),
 limace:()=>new Poisson('limace'),myxine:()=>new Poisson('myxine'),anguille:()=>new Poisson('anguille'),grenadier:()=>new Poisson('grenadier')};
function actor(id){
 id=ALIAS[id]||id;
 if(memo[id])return memo[id];
 let a,sp=byId[id];
 if(id==='atolla'||id==='beroe')a=pool[id][0];
 else if(ATOLLAS[id]){a=new Atolla(ATOLLAS[id]);animals.push(a);}
 else if(REELS[id]){a=REELS[id]();animals.push(a);}
 else if(id==='lampo'){
  a=pool.beroe[1];a.red=true;
  for(let k=0;k<a.inn.n;k++){a.inn.stat[k*6+2]=.87;a.inn.stat[k*6+3]=.019;a.inn.stat[k*6+4]=.035;a.inn.stat[k*6+5]=.88;}a.inn.commit();
 }else if(sp.shape){a=getGel(sp);enrich(a)}
 else {
  a=id==='givre'?new Urchin():id==='ombre'||id==='ruban'?new RibbonFish(id):id==='lumen'?new LanternTree(0,0,2.1,.38):id==='cor'?new Heart(0,0,0,.62):id==='velum'?new Veil(0,0,0,2.3,1.58):new Mirage(id);
  if(id==='velum'||id==='cor'){a.g.mat.pat=[id==='cor'?14:16,11,.67,0];a.g.mat.emis=id==='cor'?[1,.35,.4]:[.25,.78,.96];}
  animals.push(a);
 }
 a.id=id;a.data=sp;a.track=true;a.name=sp.latin;a.alive=false;
 a.guide=a instanceof Gel?Math.max(2.4,a.W*(id==='stygiomedusa'?5.2:6.25)):({atolla:4.7,atollavanhoeffeni:3.7,atollaparva:3.0,lampo:2.55,beroe:2.22,velum:4.6,lumen:5.3,cor:3.85,sipho:6.7,ombre:12.8,
  vampyro:3.0,tomopteris:1.9,enypniastes:2.6,amphipodes:2.1,limace:2.4,myxine:2.5,anguille:2.8,grenadier:2.9}[id]||a.viewD);
 // Stygiomedusa : vue seule, la caméra part de la cloche et recule lentement jusqu'à découvrir les bras (de, à, durée)
 if(id==='stygiomedusa')a.recul=[a.W*2.7,a.W*8.5,46];
 a.viewD=a.guide;a.maxD=Math.max(a.maxD,a.viewD*2,a.recul?a.recul[1]*1.2:0);return memo[id]=a;
}

// Petits poissons-lanternes. Une passe de voisinage à fréquence réduite
// sépare et aligne les individus. Chaque queue a sa propre phase.
class School extends Animal{
 constructor(){
  super();this.kind='school';this.n=76;this.age=-1;
  let idx=[],g=this.g=new Mesh();this.meshes=[g];this.halo=[];
  for(let i=0;i<this.n;i++)for(let k of [0,1,2,0,2,3,0,3,4,0,4,1,5,2,1,5,3,2,5,4,3,5,1,4,5,6,7,5,6,8,2,4,9,2,4,10])idx.push(i*11+k);
  g.init(this.n*11,new Uint16Array(idx));
  for(let i=0;i<this.n;i++)for(let j=0;j<11;j++)g.sv(11*i+j,0,0,...(j===2?[.07,.2,.3]:j===4?[.71,.88,.93]:[.22,.47,.51]),j<6?.9:.45);
  g.commit();this.units=[];this.timer=0
 }
 reset(first){
  const k=first?1:Math.random()>.5?-1:1;
  this.origin=relPt(-k*(first?8:16),rnd(-.82,1.08),rail?7.3:rnd(10,15));
  this.axis=relDir(k,0,0);this.across=relDir(0,0,1);
  this.age=0;this.timer=0;
  this.units=Array.from({length:this.n},(_,i)=>{
   let a=i*2.39996,r=.64*Math.random();
   return {p:v3.add(this.origin,[-k*rnd(0,3),r*cos(a),r*sin(a)]),v:v3.mul(this.axis,.69),off:[-rnd(0,2.4),r*cos(a),r*sin(a)],f:[0,0,0],s:rnd(.067,.126)}
  })
 }
 update(dt){
  this.halo.length=0;this.show=false;
  if(single)return;
  if(this.age<0)this.reset(true);
  let u=this.age+=dt;
  if(u>41&&this.units.every(b=>v3.dist(cam.P,b.p)>22)){this.reset(false);return}
  let centre=v3.add(this.origin,v3.add(v3.mul(this.axis,u*.72),v3.mul(this.across,.75*sin(.43*u))));
  centre[1]+=.76*sin(.42*u);this.pos=centre;
  this.timer-=dt;
  if(this.timer<=0){
   this.timer=.088;
   for(let b of this.units){
    let [x,y,z]=b.p,v=b.v,ax=0,ay=0,az=0;
    for(let o of this.units){
     let dx=o.p[0]-x,dy=o.p[1]-y,dz=o.p[2]-z,r=dx*dx+dy*dy+dz*dz;
     if(r>.64||r<.000001)continue;
     let repel=.053-Math.max(0,.068-r)*.64/(r+.009);
     ax+=dx*repel+.095*(o.v[0]-v[0]);ay+=dy*repel+.095*(o.v[1]-v[1]);az+=dz*repel+.095*(o.v[2]-v[2]);
    }
    b.f=[ax,ay,az]
   }
  }
  let g=this.g,C=site.i===2||site.dream;g.mat.emis=C?[1,.62,.22]:[.27,.83,1];
  for(let i=0;i<this.units.length;i++){
   let b=this.units[i],p=b.p,v=b.v,delta=v3.sub(p,cam.P),d=v3.len(delta);
   let panic=Math.max(0,1-d/3.2)*2.1,echo=time-ringStart;
   if(echo<5)panic+=1.46*Math.exp(-2.2*abs(d-echo*4.7));
   let w=1.1*sin(i*2.4+time*.66);
   for(let k=0;k<3;k++){
    let home=centre[k]+b.off[0]*this.axis[k]+(k===1?b.off[1]:b.off[2]*this.across[k]);
    v[k]+=dt*(clamp(b.f[k],-2,2)+(home-p[k])*.81+1.53*(this.axis[k]*.72-v[k])+panic*delta[k]*.9+(k===1?.21*w:0));
    p[k]+=dt*clamp(v[k],-1.94,1.94)
   }
   if(!rail)p[1]=Math.max(p[1],bed(p[0],p[2])+.19);
   let a=v3.norm(v),r=v3.norm(v3.cross(a,[0,1,0])),h=v3.cross(r,a);
   let s=b.s,beat=sin(time*(7+2*sin(i))+i*3.2),e=(.24+.39*pow(.5+.5*cos(time*2.2-i*.43),7)+.39*panic)*(1-sstep(9,19,d));
   let put=(j,X,Y,Z,E)=>{let o=7*(i*11+j);for(let k=0;k<3;k++){g.dyn[o+k]=p[k]+s*(X*a[k]+Y*h[k]+Z*r[k]);g.dyn[o+3+k]=j===2?h[k]:j===4?-h[k]:j===1?r[k]:-r[k]}g.dyn[o+6]=E};
   put(0,.87,0,0,e);put(1,.26,0,.196,e*.26);put(2,.19,.28,0,.003);put(3,.26,0,-.196,e*.26);put(4,.25,-.28,0,e*.36);
   put(5,-.87,0,.23*beat,e*.21);put(6,-1.21,.34,.49*beat,e*.26);put(7,-1.08,0,.38*beat,e*.73);put(8,-1.21,-.34,.49*beat,e*.49);
   put(9,-.31,-.069,.34,.12*e);put(10,-.31,-.069,-.34,.12*e);
   if(d<20)this.halo.push([p[0],p[1]-.02,p[2],...g.mat.emis,e,.012])
  }
  this.show=v3.dist(centre,cam.P)<23;
  if(this.show)g.upload()
 }
}
const fish=new School;

class Shoal extends Animal{
 constructor(){
  super();this.count=92;this.pos=[0,0,-8];this.alive=true;this.kind='banc';this.decor=true;
  const n=this.count,idx=[];
  for(let i=0;i<n;i++)for(let j of [0,1,2,0,2,3,0,3,4,0,4,5,0,5,1,3,6,0,0,7,3])idx.push(i*8+j);
  this.g=new Mesh();this.g.init(n*8,new Uint16Array(idx));this.meshes=[this.g];
  for(let i=0;i<n*8;i++)this.g.sv(i,0,0,.32,.73,.96,i%8?.5:.84);
  this.g.commit();this.g.mat.emis=[.33,.81,1];this.halo=[];
 }
 update(dt){
  const t=time,j=stamp(),g=this.g,f=elapsed/64;
  this.halo.length=0;let direction=j%2===0?1:-1;
  g.mat.emis= j%3===0?[.2,.9,1]:j%3===1?[1,.55,.18]:[1,.26,.59];
  for(let i=0;i<this.count;i++){
   let k=i/this.count,p=k*40+2.4*t,off=sin(i*281.1),ang=2.4*i-.7*t,r=(.17+.28*off)*(.92+.5*cos(t*.16));
   let u=f*2.52-.65-k*.22;
   let d=(u-.5)*12, x=d*direction,y=.66*sin(d*.72+j)+.45*sin(t*.24),z=stageZ()-6.7+.61*sin(4*u+j)+.78*cos(t*.16);
   let turn=sin(PI*f)**2;
   if([1,4,6,8,11,12,14].includes(j)){
    let a=t*.22+5*k+.6*off+j;
    x=x*(1-turn)+turn*2.53*cos(a);y=y*(1-turn)+turn*.97*sin(a*2);z+=turn*1.98*sin(a);
    direction=cos(a+PI/2);
   }
   x+=r*sin(ang)+off*.34;y+=r*cos(ang);z+=off*.48;
   let scale=.035+.045*(.5+.5*off),dx=direction*scale,dz=.049*cos(k*8+.4*t),dy=dx*.37*cos(d*.72+j),wing=(.36+.87*sin(t*4.2+i*.71))*scale;
   let h=(.24+.64*pow(.5+.5*sin(p),6))*sstep(0,.1,f)*sstep(1,.9,f);
   xyz(g,i*8,x,y,z,h*.67);xyz(g,i*8+1,x+dx,y+dy,z+dz,h);
   xyz(g,i*8+2,x-.08*dx,y+wing,z+scale,h*.52);xyz(g,i*8+3,x-dx,y-dy,z-dz,h*.33);
   xyz(g,i*8+4,x-.48*dx,y-.53*wing,z-.6*scale,h*.28);xyz(g,i*8+5,x+.36*dx,y-wing,z-scale,h*.56);
   xyz(g,i*8+6,x-1.6*dx,y+.43*scale,z-dz,h*.5);xyz(g,i*8+7,x-1.7*dx,y-.39*scale,z-dz,h*.5);
   for(let l=0;l<8;l++)g.dyn[(i*8+l)*7+5]=1;
   this.halo.push([x,y,z,...g.mat.emis,h*1.4,.015]);
  }g.upload();
 }
}
class Fronds extends Animal{
 constructor(){
  super();this.alive=true;this.pos=[0,-1,-3];this.decor=true;
  this.g=new Ribbons(new Array(36).fill(22));this.meshes=[this.g];this.halo=[];
  this.P=f32(36*22*3);this.E=f32(22);
  for(let k=0;k<36;k++)for(let n=0;n<22;n++)this.g.st(k,n,n/21,.42,.18,.61,.29+.3*n/21);
  this.g.mat.pat=[11,32,.1,0];this.g.commit()
 }
 update(){
  const g=this.g,P=this.P,t=time,j=stamp();this.halo.length=0;
  let c=g.mat.emis=!this.amber?[.37,.78,1]:[1,.53,.17];
  for(let k=0;k<36;k++){
   let side=k%2?1:-1,b=Math.floor(k/2),x=side*(1.68+.053*b+.41*cos(this.seed+side)),h=(.61+.56*pow(.5+.5*sin(k*738.24),2))*(1.32+.51*cos(this.seed+side));
   let p=t*.49+k*.65,r=.026+.014*sin(k*1.3);
   for(let n=0;n<22;n++){
    let u=n/21,o=3*(k*22+n),z=3.1+.4*cos(2.83*k);
    P[o]=x+u*(r*3.1*sin(p-3*u)-side*.26);P[o+1]=this.pos[1]+h*u-.12*u*u+.07*u*cos(u*3-p);P[o+2]=this.pos[2]+.43*cos(k*8.74)+.13*u*sin(p);
    let wave=pow(.5+.5*sin(t*.95-6*u+b*.39),6);
    this.E[n]=.095+.86*wave;
    if(n===21||n===16)this.halo.push([P[o],P[o+1],P[o+2],...c,.44+wave,n===21?.019:.009]);
   }
   g.fill(k,P,k*22,cam.P,.015,.003,0,this.E)
  }g.upload()
 }
}
// Au bord du rail, les bouquets sont ancrés au sol du jardin.
// Un bouquet ne revient en tête du parcours qu'après le passage de la coque.
const kelp=Array.from({length:4},()=>new Fronds());
let liveKelp=[];

const shoal=new Shoal;

// ═══════════════ Contrat FAUNE (lot P1) ═══════════════
// acteur(id) : l'animal d'une fiche (créé à la première demande, identifiants fondus compris).
// sillage(k) : intensité du plancton qui s'allume dans le sillage du bathyscaphe, des animaux et sous le doigt (0 : rien, 1 : le noir habité ;
//   null rend la main au réglage automatique). À appeler à chaque image ou à chaque changement de lieu.
// escales : distribution proposée pour les escales du rail (plans de rencontres et rendez-vous [seconde de l'escale, espèce]).
// groupes : ordre des groupes de l'atlas (pour les filtres).
const FAUNE={
 acteur:id=>actor(id),
 sillage(k){SILLAGE.k=k===null||k===undefined?null:clamp(+k||0,0,1.5);},
 groupes:GROUPES,
 alias:ALIAS,
 escales:{
  noir:{shots:['sipho atolla vampyro','atolla tomopteris sipho beroe','vampyro tomopteris atollavanhoeffeni'],rdv:[[10,'tomopteris'],[25,'sipho'],[38,'vampyro'],[50,'atolla']]},
  saumure:{shots:['anguille benthocodon crossota','anguille solmissus benthocodon'],rdv:[[14,'anguille'],[34,'benthocodon'],[52,'solmissus']]},
  baleine:{shots:['myxine grenadier benthocodon','myxine crossota grenadier'],rdv:[[12,'myxine'],[30,'grenadier'],[50,'atollaparva']]},
  eponges:{shots:['grenadier vampyro periphylla','tomopteris colobonema grenadier'],rdv:[[16,'halitrephes'],[34,'vampyro'],[50,'colobonema']]},
  fosse:{shots:['limace enypniastes amphipodes','amphipodes enypniastes limace'],rdv:[[12,'amphipodes'],[28,'enypniastes'],[46,'limace']]}
 }
};
