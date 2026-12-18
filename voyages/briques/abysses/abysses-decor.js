// Abysses — décor : runSeed, couleur de l'eau (ambience, seaColor, drawSea), cachalots lointains (whales, modelPod, drawPod),
// relief en tuiles procédurales (rockNoise, buildTile, drawTerrain : roches, tours de Lost City, cheminées, colonies),
// trouées peintes du rail (setColors, inkFor, cellUV, stageMesh, pStage, drawStage), aides de dessin (texture, buffer, fields, drawWorld).
// Dépend de : abysses-gl.js, abysses-etat.js, abysses-itineraire.js (sets), abysses-faune-reelle.js (ordre des tirages).
'use strict';

// Graine de la plongée : fixe les tuiles de relief et l'ondulation des panaches.
let runSeed=Math.random()*100;

const ambience=[
 [.009,.118,.185],[.006,.095,.171],[.078,.027,.154],[.002,.012,.026],
 [.009,.048,.095],[.009,.122,.151],[.014,.055,.092],[.023,.074,.122],[.062,.085,.202],[.009,.115,.126]];
let fog=[0,0,0],psy=0;
function seaColor(){
 let b=rail?routeTime/64:(-cam.P[2]+10)/AIR,n=Math.floor(b);
 let ids=i=>rail?legInfo(i).i:wrap(i,8),u=sstep(.65,1,b-n);
 fog=rail?v3.lerp(setColors[wrap(n,22)],setColors[wrap(n+1,22)],sstep(.22,1,b-n)):v3.lerp(ambience[ids(n)],ambience[ids(n+1)],u);
 psy=(ids(n)===2?1-u:0)+(ids(n+1)===2?u:0);
}
const pSea=program(VS_Q,FSH+`
varying vec2 vUv;
uniform vec3 F,R,U,C;
uniform float time,water,magic;
uniform sampler2D shadows;
void main(){
 vec3 ray=normalize(F+R*(vUv.x*2.-1.)+U*(vUv.y*2.-1.));
 float lum=dot(ray,normalize(vec3(-.41,.64,-.77)));
 float g=.53*pow(max(0.,lum),6.);
 float x=ray.x-.35*ray.y+.021*sin(ray.z*10.+time*.13);
 float f=.5+.24*sin(x*39.+time*.25)+.16*sin(x*97.-time*.16)+.09*sin(183.*x+time*.21);
 vec3 c=C*(.77+.53*ray.y+g*(.89+2.6*f*water));
 c+=C.zyx*vec3(.11,.45,.65)*g*water;
 c+=magic*.048*(1.+cos(vec3(0.,3.8,1.9)+x*9.+time*.22+sin(9.*ray.y+time*.12)));
 vec2 e=vec2(.0031,.0055);
 float shadow=texture2D(shadows,vUv).r*2.+texture2D(shadows,vUv+e).r+texture2D(shadows,vUv-e).r+texture2D(shadows,vUv+vec2(e.x,-e.y)).r+texture2D(shadows,vUv+vec2(-e.x,e.y)).r;
 c*=1.-shadow/6.;
 gl_FragColor=vec4(c,1.);
}`,['aP']);
let pod=[];
function whales(dt){
 if(single)return;
 for(let a of pod){
  let d=v3.sub(a.p,cam.P),l=v3.len(d);
  a.flee=ease(a.flee,1-sstep(14,26,l),1.2,dt);
  a.p[0]+=dt*a.sign*.46;a.p[1]+=dt*.041*cos(time*.25+a.s);
  for(let k=0;k<3;k++)a.p[k]+=d[k]/Math.max(l,1)*a.flee*dt*2.35
 }
 if((!pod.length||pod.every(a=>v3.dist(cam.P,a.p)>46))&&(!rail||site.i<5)){
  let sign=pod.length?(Math.random()<.5?1:-1):1;
  pod=[0,1].map((s)=>({s,sign,flee:0,p:relPt(sign*((pod.length?-22:-11)-s*7),4.5-s*2.2,26+s*4)}))
 }
}
function drawSea(){
 seaColor();
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);drawPod();gl.useProgram(pSea.p);attribs(1);
 const l=pSea.loc;
 gl.uniform3fv(l('C'),fog);gl.uniform3fv(l('R'),v3.mul(cam.R,cam.aspect*cam.tanH));gl.uniform3fv(l('U'),v3.mul(cam.U,cam.tanH));gl.uniform3fv(l('F'),cam.F);
 gl.uniform1f(l('time'),time);gl.uniform1f(l('magic'),psy);gl.uniform1f(l('water'),scatter);
 blit(T.scene)
}
function texture(img){
 const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
 for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);return tex
}
function buffer(ar,type=gl.ARRAY_BUFFER){
 let b=gl.createBuffer();gl.bindBuffer(type,b);gl.bufferData(type,ar,gl.STATIC_DRAW);return b
}
function fields(layout){
 attribs(layout.length);let size=layout.reduce((a,b)=>a+b)*4,i=0;
 layout.forEach((n,j)=>{gl.vertexAttribPointer(j,n,gl.FLOAT,false,size,i);i+=n*4})
}
function drawWorld(){
 drawSea();
 if(rail)drawStage();else drawTerrain();
 gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
}
// Silhouettes volumétriques, projetées à faible résolution dans la brume.
const pPod=program(`
 attribute vec3 p;
 uniform mat4 vp;uniform vec3 center;uniform float len,clock,dir;
 void main(){
  vec3 q=p;
  float u=max(0.,q.x+.5);
  q.y+=.104*u*u*sin(clock-u*4.3)+.011*sin(clock);
  q.z+=.039*cos(clock*.58-2.*u);
  gl_Position=vp*vec4(center+len*vec3(-q.x*dir,q.y,q.z),1.);
 }`,FSH+`uniform float amount;void main(){gl_FragColor=vec4(amount);}`,['p']);
function model(){
 let v=[],idx=[];
 function section(rows){
  let j=v.length/3;
  for(let m=0;m<rows.length;m++){
   let [x,y,z,ry,rz]=rows[m];
   for(let i=0;i<14;i++){
    let a=TAU*i/14,k=j+m*14+i,k2=j+m*14+(i+1)%14;
    v.push(x,y+ry*sin(a),z+rz*cos(a));
    if(m)idx.push(k-14,k2-14,k,k2-14,k2,k)
   }
  }
 }
 section([[-.498,.031,0,.001,.001],[-.493,.028,0,.046,.048],[-.482,.025,0,.067,.067],[-.455,.022,0,.081,.079],[-.37,.016,0,.088,.085],[-.30,.004,0,.096,.088],[-.20,0,0,.103,.096],[-.09,0,0,.106,.091],[.06,0,0,.094,.084],[.15,.011,0,.078,.067],[.24,.014,0,.058,.056],[.33,.012,0,.035,.038],[.42,.012,0,.018,.022],[.47,.012,0,.012,.014]]);
 section([[-.469,-.048,0,.006,.02],[-.37,-.062,0,.015,.04],[-.24,-.068,0,.027,.059],[-.14,-.066,0,.014,.025]]);
 section([[.085,.08,0,.002,.003],[.15,.091,0,.031,.023],[.188,.086,0,.034,.018],[.22,.079,0,.009,.006]]);
 for(let s of [1,-1]){
  section([[-.232,-.026,s*.053,.012,.021],[-.178,-.065,s*.089,.033,.019],[-.127,-.11,s*.115,.027,.016],[-.061,-.139,s*.139,.012,.008],[-.04,-.146,s*.151,0,0]]);
  section([[.375,.011,0,.002,.002],[.405,.012,s*.042,.012,.058],[.448,.013+s*.014,s*.071,.011,.078],[.486,.019+s*.029,s*.112,.009,.063],[.524,.027+s*.043,s*.144,.006,.037],[.548,.035+s*.055,s*.166,0,0]])
 }
 return {v:buffer(new Float32Array(v)),ix:buffer(new Uint16Array(idx),gl.ELEMENT_ARRAY_BUFFER),n:idx.length}
}
const modelPod=model(),blue=makeTarget(320,180,false);
function drawPod(){
 const l=pPod.loc;
 gl.bindFramebuffer(gl.FRAMEBUFFER,blue.fb);gl.viewport(0,0,320,180);
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 gl.useProgram(pPod.p);gl.uniformMatrix4fv(l('vp'),false,cam.VP);
 gl.bindBuffer(gl.ARRAY_BUFFER,modelPod.v);fields([3]);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,modelPod.ix);
 if(!single)for(let a of pod){
  let d=v3.dist(cam.P,a.p);
  gl.uniform3fv(l('center'),a.p);gl.uniform1f(l('len'),a.s?5.4:8.7);
  gl.uniform1f(l('amount'),.36*sstep(5,16,d)*(1-sstep(25,41,d))*(1-a.flee*.44));
  gl.uniform1f(l('dir'),a.sign);gl.uniform1f(l('clock'),time*.74+a.s*2.83);
  gl.drawElements(gl.TRIANGLES,modelPod.n,gl.UNSIGNED_SHORT,0)
 }
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,blue.tex)
}
const pRock=program(`
attribute vec3 p,n,c;
attribute vec2 a;
uniform mat4 vp;
uniform float t;
varying vec3 P,N,C;varying vec2 K;
void main(){
 P=p;N=n;C=c;K=a;
 if(a.x>1.5){
  float w=a.y*(.55*sin(t*1.05+p.x*2.7+p.y*2.+p.z)+.4*sin(t*.73+p.z*1.8+p.y));
  P.x+=w*.14;P.z+=w*.07;
 }
 gl_Position=vp*vec4(P,1.);
}`,FSH+`
uniform float t,lamp,magic;uniform vec3 fog,eye,L[2],D;
`+lightField+`
uniform sampler2D rock,marl,basalt,ooze,sulfur;
vec3 patina(vec3 pos,vec3 norm,vec3 g){
 vec2 uv=pos.xz*.19+pos.y*vec2(.073,-.22)+g.xy*.037;
 vec2 p=abs(fract(uv)*2.-1.);
 float b=mod((-pos.z+10.)/60.,8.);
 vec3 a=texture2D(basalt,vec2(.02,.702)+p*vec2(.164,.23)).rgb;
 vec3 v=texture2D(marl,vec2(.03,.24)+p*vec2(.14,.46)).rgb;
 vec3 h=texture2D(sulfur,vec2(.064,.35)+p*vec2(.194,.3)).rgb;
 vec3 r=texture2D(ooze,vec2(.39,.56)+p*vec2(.36,.34)).rgb;
 a=mix(a,v,smoothstep(4.79,5.02,b)*smoothstep(6.05,5.84,b));
 a=mix(a,h,smoothstep(5.83,6.1,b)*smoothstep(7.08,6.82,b));
 return mix(a,r,smoothstep(6.82,7.08,b)*smoothstep(8.,7.87,b));
}
varying vec3 P,N,C;varying vec2 K;
float cone(vec3 q){return .045+smoothstep(.885,.994,dot(normalize(q),D));}
void main(){
 vec3 to=eye-P;
 float d=length(to);
 vec2 uv=P.xz+P.y*vec2(.67,.89);
 vec3 grain=texture2D(rock,uv*.159).rgb;
 vec3 fine=texture2D(rock,uv*.95).rgb;
 vec3 normal=normalize(N+(.27*grain+.26*fine-.265)*float(K.x<1.5));
 float top=max(0.,dot(normal,normalize(vec3(-.57,.79,.24))));
 float face=max(0.,dot(normal,to/d));
 float mottling=(.34+.81*grain.g+.43*fine.r);
 float beam=(cone(P-L[0])+cone(P-L[1]))*lamp;
 float rake=.76+.24*sin(P.x*5.+sin(P.z*3.+t*.4)+P.z*4.-t*.32);
 vec3 albedo=C;
 if(K.x<1.5){
  vec3 tone=patina(P,normal,grain);
  albedo=C*(.52+1.14*tone)+.41*tone;
 }
 vec3 color=albedo*mottling*(vec3(.17,.359,.47)*(.37+1.47*top)*rake+beam*(.37+.91*face)*exp(-vec3(.097,.058,.046)*d)/(1.+.009*d*d));
 color+=albedo*pow(max(0.,1.-abs(dot(normal,to/d))),2.)*vec3(.05,.17,.22)*top;
 if(K.x>1.5&&K.x<2.5){
  float pores=smoothstep(.57,.663,fine.g+.05*cos(89.*P.y+P.x*45.));
  color*=.76+.31*pores;
  color+=C*K.y*K.y*(.24+.52*pores)*vec3(.57,.38,.39);
 }

 if(K.x>1.5){
  color+=C*(.1+.63*pow(K.y,5.))*(.48+.38*sin(P.y*8.-t*1.57+P.z));
 }
 if(magic>.001||K.x>2.5){
  float h=length(vec2(P.x,P.z*.65))+sin(1.7*P.z+sin(2.4*P.x+t*.27))+sin(P.x*1.25+t*.32+P.y);
  float q=h*4.4-t*1.13+grain.r*2.4;
  vec3 iris=pow(.5+.5*cos(vec3(.4,2.52,4.52)+h*1.52-t*.54+P.y*2.8),vec3(1.6));
  float sparks=pow(max(0.,sin(q*3.)),14.);
  color+=iris*magic*(.083+pow(.5+.5*cos(q),7.)*.6+sparks*.16)*mottling;
  if(K.x>2.5){
    float flute=sin(21.*P.x+sin(28.*P.y+P.x)+6.*P.z+2.7*grain.g+t*.4);
    float threads=pow(max(0.,cos((P.x+P.z)*72.+6.*flute+P.y*25.+t*.73)),9.);
    float rim=pow(max(0.,1.-abs(dot(normal,to/d))),2.);
    color*=.47;
    color+=iris*(.16+.38*K.y+.19*sin(q)+.29*threads+.31*rim)+rim*vec3(.08,.31,.47)+.32*threads*vec3(.46,.19,.28);
  }
 }
 color+=sparkLight(P)*(.1+albedo)*(.28+face);float mist=smoothstep(3.,25.,d);
 vec3 water=fog*(.77+.53*(P.y-eye.y)/d);
 gl_FragColor=vec4(mix(color,water,mist),1.);
}`,['p','n','c','a']);
function seeded(s){return ()=>{s=(Math.imul(s,1664525)+1013904223)|0;return (s>>>0)/4294967296}}
function rockNoise(){
 let b=new Uint8Array(256*256*4),rand=seeded(9981);
 for(let c=0;c<3;c++){
 let ar=f32(65536);
 for(let k=4;k<=256;k*=2){
  let grid=Float32Array.from({length:k*k},()=>rand()-.5);
  for(let i=0;i<65536;i++){
   let x=(i%256)*k/256,y=(i>>8)*k/256,m=x|0,n=y|0,a=x-m,h=y-n;
   let A=n*k,B=(n+1)%k*k,f=(m+1)%k;
   ar[i]+=((grid[A+m]*(1-a)+grid[A+f]*a)*(1-h)+(grid[B+m]*(1-a)+grid[B+f]*a)*h)*Math.pow(k/8,-.19);
  }
 }
 for(let i=0;i<ar.length;i++)b[i*4+c]=clamp(128+ar[i]*93,0,255)
 }
 let tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,b);
 gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);return tex
}
const stoneTex=rockNoise(),chunks=new Map(),SZ=12;
function bed(x,z){
 let u=(-z+10)/AIR;
 let base=i=>[-2.63,-3.7,-2.33,-16,-5.9,-2.83,-2.45,-1.92][wrap(i,8)];
 let a=Math.floor(u),s=sstep(.54,.99,u-a),y=base(a)*(1-s)+base(a+1)*s;
 return y+.27*sin(x*.72+cos(z*.51))+.17*cos(z*1.5+x*.34)+.11*sin(z*2.2+x*1.3)+.036*sin(x*5-z*7)+sstep(2.1,10,abs(x))*(.85+.65*sin(x+z*.37))
}
function biome(z){return wrap(Math.floor((-z+10)/AIR),8)}
function buildTile(I,J){
 const data=[],ind=[],coarse=[],rocks=[],plumes=[],buds=[],rand=seeded((I*7919^J*7523)+785632),r=(a,b)=>a+(b-a)*rand();
 let ox=I*SZ,oz=J*SZ;
 function surface(w,h,fn,kind){
  let n=data.length/11;
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   let [x,y,z,col,m]=fn(i/w,j/h);data.push(x,y,z,0,0,0,...col,kind,m||0);
   if(i*j){let k=n+j*(w+1)+i;ind.push(k-w-2,k-1,k,k-w-2,k,k-w-1)}
  }
  let m=w<6||kind===0?1:2,dy0=h<3||kind===0?1:2;
  for(let y=0;y<h;y+=dy0)for(let x=0;x<w;x+=m){
   let a=n+y*(w+1)+x,dx0=Math.min(w-x,m),inc=Math.min(h-y,dy0)*(w+1);
   coarse.push(a,a+inc,a+inc+dx0,a,a+inc+dx0,a+dx0)
  }
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   let k=(n+j*(w+1)+i)*11,dx=i===w?-11:11,dy=(j===h?-1:1)*11*(w+1);
   let ax=data[k+dx]-data[k],ay=data[k+dx+1]-data[k+1],az=data[k+dx+2]-data[k+2];
   let bx=data[k+dy]-data[k],by=data[k+dy+1]-data[k+1],bz=data[k+dy+2]-data[k+2];
   let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,q=-Math.sign(dx*dy)/(Math.hypot(x,y,z)||1);
   data[k+3]=x*q;data[k+4]=y*q;data[k+5]=z*q
  }
 }
 surface(24,24,(u,v)=>{
  let x=ox+u*SZ,z=oz+v*SZ,b=biome(z),c=b===7?[.45,.52,.56]:b===5?[.23,.33,.32]:[.145,.192,.23];
  return [x,bed(x,z),z,v3.mul(c,r(.78,1.22))]
 },0);
 function rock(x,y,z,w,h,b,c){
  let seed=r(1,21),tower=b===5||b===6;
  surface(tower?(w<.65?7:12):9,tower?(w<.65?9:14):7,(u,v)=>{
   let a=u*TAU,o=1+.13*cos(a*3+seed+v*4)+.09*sin(7*a+v*6)+.1*cos(28*v+seed+a*2);
   let rad=w*(tower?(.21+.82*pow(1-v,1.65)+.19*pow(.5+.5*sin(v*23+seed),6))*(1-sstep(.94,1,v)):sqrt(1.001-v*v))*o;
   return [x+rad*cos(a)+.11*w*sin(seed+v*5),y+h*v*(1+.073*sin(3*a+seed+v*6)*(1-v)),z+rad*sin(a),v3.mul(c,.64+.35*v+.12*sin(v*23+seed)+r(-.12,.12))]
  },1);
  if(w>.32)rocks.push([x,y,z,w,h,tower]);
 }
 function stalk(x,y,z,H,R,lean,phi,col,kind=2){
  surface(kind===3?16:4,kind===3?22:5,(u,v)=>{
   let a=u*TAU,r=R*(kind===3?(.067+.81*pow(sin(v*PI),.45)*sstep(.55,.78,v)*(1+.14*sin(7*a))):.23+.72*(1-v)+.55*sin(v*PI));
   return [x+lean*v+.16*H*sin(v*3+phi)*v+r*cos(a),y+H*v,z+r*sin(a)+.14*H*v*cos(phi),v3.mul(col,.38+.73*v),v]
  },kind)
 }
 function fan(x,y,z,h,phi,c){
  function branch(X,Y,Z,l,an,k){
   let s=sin(an),e=cos(an),dx=l*s*cos(phi),dz=l*s*sin(phi),dy=l*e;
   surface(3,2,(u,v)=>[X+dx*v+l*(.036-.018*v)*cos(u*TAU)+l*.063*sin(v*PI+phi)*sin(v*PI),Y+dy*v,Z+dz*v+l*(.031-.016*v)*sin(u*TAU),c,(Y-y+dy*v)/h],2);
   if(k>0)for(let sign of [-1,1])branch(X+dx,Y+dy,Z+dz,l*r(.61,.86),an*.67+sign*r(.24,.97),k-1)
   else buds.push([X+dx,Y+dy,Z+dz,...c])
  }
  branch(x,y,z,h*.31,r(-.25,.25),6);
 }
 let near=abs(ox+6)<10;
 for(let j=0;j<(near?16:8);j++){
  let x=ox+r(0,12),z=oz+r(0,12),b=biome(z),y=bed(x,z)-.13;
  let w=Math.min(r(.32,1.84),abs(x)-1.82),tower=b===5||b===6;
  if(w<.18||b===3)continue;
  if(b===4||b===1){
   let H=w*(b===4?5.8:3.2);
   for(let k=0;k<4;k++){
    let X=x+w*.54*cos(2.4*k),Z=z+w*.54*sin(2.4*k),h=H*r(.41,1.22),R=w*r(.32,.54);
    surface(7,10,(u,v)=>{
     let a=u*TAU,rad=R*(1-v*.4+.068*cos(4*a+v*6))*(1-sstep(.86,1,v)),edge=pow(.5+.5*cos(v*30+a),4);
     return [X+rad*cos(a),y+h*v,Z+rad*sin(a),v3.mul(b===1?[.108,.37,.45]:[.15,.137,.215],.61+edge*.49)]
    },1);
    rocks.push([X,y,Z,R,h,true])
   }
   continue
  }
  if(b===7)w*=.37;
  let h=tower?w*r(2.73,6.7):w*r(.61,1.94);
  let c=b===5?[.59,.78,.72]:b===6?[.19,.166,.14]:[.17,.202,.24];
  rock(x,y,z,w,h,b,c);
  if(tower){
   for(let i=0;i<3;i++)rock(x+w*r(-.64,.64),y,z+w*r(-.64,.64),w*r(.19,.57),h*r(.51,1.14),b,c);
   if(h>1.6)plumes.push([x,y+h,z,b]);
  }
  if(j<4&&near&&[0,7,2,5].includes(b))fan(x,y+h*.89,z,r(.76,1.84),r(-1,1),b===0?[1,.31,.095]:b===2?[.35,.76,1]:[.71,.76,.66]);
 }
 for(let j=0;j<(near?27:13);j++){
  let x=ox+r(.05,11.95),z=oz+r(0,12),y=bed(x,z)-.08,b=biome(z);
  if(abs(x)<1.68||b===3)continue;
  let count=b===2?9:b===7?2:6,H=r(.34,1.08)*(b===2?2.45:1);
  for(let k=0;k<count;k++){
   let u=r(-.36,.36),v=r(-.32,.32),h=H*r(.58,1.36),Y=bed(x+u,z+v)-.065;
   let col=b===6?[.82,.74,.56]:b===7?[.74,.81,.89]:b===2?[.19,.4,.72]:[.14,.36,.33];
   stalk(x+u,Y,z+v,h,b===2?.069:.035,u,k,col);
   if(b===6)stalk(x+u*2+.16*h*sin(3+k),Y+h-.03,z+v+.14*h*cos(k),h*.34,.068,u*.47,k,[.83,.078,.082]);
  }
  if(b===2){stalk(x,y,z,H*1.75,.52,.24,j,[.22,.56,.82],3);buds.push([x,y+H*1.7,z,.98,.12,.76])}
 }
 // Colonies fixées au relief. Les petites ramifications partagent le courant.
 function chalice(x,y,z,H,R,phi,b){
  let glass=b===2,base=b===0?[.97,.24,.093]:b===1?[.16,.65,.91]:b===5?[.92,.76,.5]:[.83,.49,.33];
  surface(glass?24:12,glass?12:8,(u,v)=>{
   let a=u*TAU,h=sin(v*PI*.7),t=glass?v:h;
   let flare=glass?.092+1.23*pow(v,4):.17+.77*pow(h,1.3)-.45*sstep(.72,1,v);
   let w=R*flare*(1+.11*cos(a*5+v*5+phi)+.05*sin(11*a));
   let c=v3.mul(base,(.44+.55*t+.35*pow(h,12))*(1-.83*sstep(.72,.93,v)));
   return [x+w*cos(a)+H*t*t*.26*sin(phi),y+H*t*(1+.057*cos(5*a+phi)*h+.032*sin(3*a)),z+w*sin(a)+H*t*t*.29*cos(phi),c,t]
  },glass?3:2)
 }
 function circlet(x,y,z,h,phi){
  let s=Math.sign(x);
  for(let k=0;k<5;k++)surface(5,38,(u,v)=>{
    let a=v*TAU,p=u*TAU,b=a*3+k*TAU/5,w=.29*h*(1+.16*cos(b)),f=.023*h*(.79+.22*cos(b*3));
    let X=(w+f*cos(p))*sin(a),Y=(w+f*cos(p))*cos(a),Z=f*sin(p)+.053*h*sin(b);
    return [x+X*cos(phi)+Z*sin(phi)-s*.17*h,y+h*.89+Y,z-X*sin(phi)+Z*cos(phi),[.42,.97,1],.74+.19*cos(b+TAU*v)]
  },3);
  for(let j=0;j<3;j++)surface(6,23,(u,v)=>{
   let a=j*TAU/3+v*7,w=.042*h*(1+.7*cos(v*TAU)),r=.019*h*(1.24-.66*v);
   return [x-s*.17*h*v+w*cos(a)+r*cos(u*TAU),y+.63*h*v,z+w*sin(a)+r*sin(u*TAU),[.6,.41,.83],v]
  },3)
 }
 function feather(x,y,z,h,phi,b){
  let c=b===7?[.88,.55,.3]:[.33,.75,.91],w=cos(phi),l=sin(phi);
  stalk(x,y,z,h,.021,0,phi,c);
  for(let i=0;i<17;i++)for(let d of [-1,1]){
    let t=.25+.04*i,g=h*(.061+.13*sin(t*PI));
    surface(2,4,(u,v)=>{
     let m=t+g*v*.76/h+.027*(u-.5)*(1-v),q=v*g*d;
     return [x+.16*h*sin(t*3+phi)*t+w*q,y+m*h,z+.14*h*t*cos(phi)+l*q+.018*sin(PI*u),v3.lerp(c,[1,.91,.72],v*v),m]
    },2)
  }
 }
 for(let j=0;j<(near?8:3);j++){
   let x=ox+(j<4?6-Math.sign(ox+6)*r(2.5,4.2):r(.4,11.6)),z=oz+(j%4)*3+r(.25,2.7),Y=bed(x,z)-.06,b=biome(z);
   if(abs(x)<1.56||b===3)continue;
   if(b===2&&j===1)circlet(x,Y,z,r(3.2,4.9),r(-.6,.6));
   else if(b===7||b===4){
    feather(x,Y,z,r(.58,1.76)*(b===4?2:1),r(-1,1),b);
    if(b===7)for(let k=0;k<5;k++)surface(4,8,(u,v)=>{
      let a=k*TAU/5+.7*v+.24*sin(v*6+j),w=.038*(1-v*.93),X=x+.33*v*cos(a)+w*sin(a)*cos(u*TAU),Z=z+.33*v*sin(a)-w*cos(a)*cos(u*TAU);
      return [X,bed(X,Z)+.017+w*sin(u*TAU),Z,[.99,.38,.1],.26]
    },2)
   }else if(b===1&&j%2)feather(x,Y,z,r(1.38,2.62),r(-1,1),b);
   else if(b===6){
    for(let k=0;k<12;k++){
     let X=x+r(-.37,.37),Z=z+r(-.37,.37),y=bed(X,Z),a=r(0,TAU);
     surface(6,5,(u,v)=>{
      let g=sin(PI*v)*(1-.36*v);
      return [X+.145*v*cos(a)+.045*g*sin(a)*cos(u*TAU),y-.01+.125*v+.041*g*sin(u*TAU),Z+.145*v*sin(a)-.045*g*cos(a)*cos(u*TAU),[.26,.19,.134],.13]
     },1)
    }
   }else for(let k=0;k<(b===2?2:5);k++){
    let a=2.4*k,rho=.21*sqrt(k),X=x+rho*cos(a),Z=z+rho*sin(a),h=r(.28,.99)*(b===2?1.67:b===1?1.6:1);
    chalice(X,bed(X,Z)-.07,Z,h,h*r(.12,b===2?.41:.31),a,b)
   }
 }
 if(data.length/11>65535)throw Error('Tuile trop dense');


 return {I,J,rocks,plumes,buds,v:buffer(new Float32Array(data)),lo:buffer(new Uint16Array(coarse),gl.ELEMENT_ARRAY_BUFFER),low:coarse.length,ix:buffer(new Uint16Array(ind),gl.ELEMENT_ARRAY_BUFFER),n:ind.length}
}
function safe(p,prev){
 let maxStep=Math.max(.00005,v3.dist(p,prev));p[1]=clamp(p[1],bed(p[0],p[2])+.89,8);
 for(let a of chunks.values())for(let [x,y,z,w,h,tower] of a.rocks){
  if(p[1]>y+h+.49)continue;let dx=p[0]-x,dz=p[2]-z,d=Math.hypot(dx,dz);
  let radius=.31+w*(tower?1.09-.49*clamp((p[1]-y)/h,0,1):1.12);
  if(d<radius&&d>0){p[0]=x+dx/d*radius;p[2]=z+dz/d*radius}
 }
 let step=v3.dist(p,prev);
 if(step>maxStep)for(let k=0;k<3;k++)p[k]=prev[k]+(p[k]-prev[k])*maxStep/step
}
function drawTerrain(){
 gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.useProgram(pRock.p);const l=pRock.loc;giveLight(l);
 gl.uniformMatrix4fv(l('vp'),false,cam.VP);gl.uniform3fv(l('eye'),cam.P);
 gl.uniform1f(l('t'),time);gl.uniform1f(l('magic'),psy);gl.uniform3fv(l('fog'),fog);
 gl.uniform1f(l('lamp'),lampEff);gl.uniform3fv(l('L'),lampPos);gl.uniform3fv(l('D'),lampAim);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,stoneTex);
 let channel=1;
 for(let [name,key] of [['marl','city'],['basalt','reef'],['ooze','plain'],['sulfur','vent']]){
  let image=inkFor(key);gl.activeTexture(gl.TEXTURE0+channel);gl.bindTexture(gl.TEXTURE_2D,image);gl.uniform1i(l(name),channel++)
 }
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,stoneTex);
 let [x,y,z]=cam.P,X=Math.floor(x/SZ),Z=Math.floor(z/SZ);
 for(let [key,c] of chunks)if(abs(c.I-X)>3||abs(c.J-Z)>3){gl.deleteBuffer(c.v);gl.deleteBuffer(c.ix);gl.deleteBuffer(c.lo);chunks.delete(key)}
 let bound=sin(Math.atan(cam.tanH*cam.aspect));
 for(let i=X-3;i<=X+3;i++)for(let j=Z-3;j<=Z+3;j++){
  let dx=i*SZ+6-x,dz=j*SZ+6-z,d=Math.hypot(dx,dz);
  if(d>31||dx*cam.F[0]+dz*cam.F[2]<-9-Math.abs(cam.F[1])*10)continue;
  if(abs(dx*cam.R[0]+dz*cam.R[2])>bound*d+9.6+Math.abs(cam.F[1])*6)continue;
  let k=i+'_'+j,a=chunks.get(k);
  if(!a){a=buildTile(i,j);chunks.set(k,a)}
  gl.bindBuffer(gl.ARRAY_BUFFER,a.v);fields([3,3,3,2]);let coarse=d>(cheapPass()?8.75:14.5);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,coarse?a.lo:a.ix);
  gl.drawElements(gl.TRIANGLES,coarse?a.low:a.n,gl.UNSIGNED_SHORT,0)
 }
}

const setColors=sets.map(a=>tint(a[6]));
const inkCache={},stageCache=[];
function inkFor(k){return inkCache[k]||(inkCache[k]=texture(pictures[k]))}
function cellUV(q){return q===-1?[0,0,1,1]:[(q&1)*.5+.003,(q>>1)*.5+.004,.494,.492]}
function stageMesh(i){
 let mesh=stageCache[i];if(mesh)return mesh;
 let [key,cell,cx,cy,profile,motion]=sets[i],vs=[],idx=[],n=0;
 const N=128,W=5;
 // Huit secteurs par niveau, six niveaux creusés dans le relief.
 for(let l=0;l<6;l++){
  let first=n;
  for(let k=0;k<=N;k++){
   let f=k/N,a=f*TAU,dx=cos(a),dy=sin(a),at=8*f,h=at|0,b=sstep(0,1,at-h);
   let inner=profile[h%8]*(1-b)+profile[(h+1)%8]*b;
   let edge=Math.min(abs((dx>0?1-cx:cx)/(dx||.00001)),abs((dy>0?1-cy:cy)/(dy||.00001)));
   let organic=.044*sin(7*a+i*3)+.023*sin(13*a-i*2)+.014*cos(21*a+i);
   inner=clamp(inner*(1+organic),.165,.975);
   for(let j=0;j<=W;j++){
    let u=j/W,mask=(u*1.65-.325),v=(l+mask)/6;
    let r=inner+(1-inner)*v+.065*(1-inner)*sin(v*PI)*sin(a*5+i+v*2);
    let x=cx+dx*edge*r,y=cy+dy*edge*r;
    let depth=12.9-4.4*(l+.5)/6-.21*mask+.23*sin(a*3+v*2+i)+.1*cos(9*a-i*.5);
    let outerBend=1+.39*sstep(.70,1,v);let sx=(x-cx)*(depth-1.9)*1.62*outerBend,sy=(cy-y)*(depth-1.9)*.95*outerBend;depth+=.48*sstep(.76,1,v);
    vs.push(x,y,sx,sy,-depth,mask,v,l);
    if(k*j)idx.push(n-W-2,n-1,n,n-W-2,n,n-W-1);
    n++
   }
  }
 }
 return stageCache[i]={v:buffer(new Float32Array(vs)),ix:buffer(new Uint16Array(idx),gl.ELEMENT_ARRAY_BUFFER),n:idx.length,tex:inkFor(key),uv:cellUV(cell)}
}
const pStage=program(`
attribute vec2 uv;attribute vec3 shape,band;
uniform mat4 vp;uniform float z,t,drift,life;
varying vec2 coord;varying vec4 Q;varying vec3 world;
void main(){
 float w=sin(t*.72+uv.x*22.+uv.y*7.+z)+.65*sin(t*.43-uv.y*15.);
 float wind=w*life*(.032+.024*band.y)*(1.-.72*uv.y);
 vec3 p=shape+vec3(wind+drift,wind*.5,z+wind*.62);
 world=p;gl_Position=vp*vec4(p,1.);
 coord=uv;Q=vec4(gl_Position.w,band);
}`,FSH+`
uniform sampler2D ink;
uniform vec4 crop;
uniform float t,lamp,life,id,scatter,phase,depthOnly;
uniform vec3 fog,eye,L[2],D;
varying vec2 coord;varying vec4 Q;varying vec3 world;
`+lightField+`
void main(){
 float d=Q.x;
 vec2 p=coord;
 float wave=sin(p.x*53.+sin(p.y*18.-t*.56)+t*.83)+.6*sin(p.y*46.+t*.42);
 p+=vec2(.00062,.00041)*wave*scatter*(1.+life);
 vec3 c=texture2D(ink,crop.xy+crop.zw*clamp(p,.001,.999)).rgb;
 float hot=max(c.r,max(c.g,c.b));
 float rim=.06*wave+.19*(hot-.2);
 float a=smoothstep(-.33,.065,Q.y+rim)*smoothstep(1.33,.94,Q.y+rim);
 if(Q.w<.5)a*=smoothstep(-.055,.084,Q.z+rim*.06);
 if(Q.w>4.5)a*=smoothstep(1.02,.92,Q.z);
 vec2 borders=min(coord,1.-coord);
 float outer=min(borders.x,borders.y);
 float margin=.066+.223*smoothstep(8.,15.,d);
 float strand=.014*sin(18.*coord.x+id)+.009*sin(25.*coord.y+id*3.);
 a*=smoothstep(.002,margin+strand,outer);
 a*=1.-smoothstep(.66+strand,.98,Q.z)*smoothstep(7.,10.6,d)*.78;
 float clear=1.-smoothstep(.2,.76,hot);
 a*=1.-clear*.83*smoothstep(10.,15.,d);
 a*=1.-smoothstep(10.,17.2,d);a*=1.-.8*smoothstep(.71,1.,Q.z)*smoothstep(9.,14.,d);
 if((id==0.||id==4.||id==5.||id==6.)&&coord.y<.39)a*=smoothstep(.02,.37,coord.y)+.8*smoothstep(.22,.6,hot);
 a=min(a,1.);
 if(depthOnly>.5){
   if(a<.48)discard;
   gl_FragColor=vec4(0.);return;
 }
 if(a<.009)discard;
 float beam=beamAt(world,L[0],D)+beamAt(world,L[1],D);
 float gleam=.5+.5*sin(p.x*24.+p.y*6.+t*.74+sin(p.y*12.+t*.48)+id);
 float glint=pow(.5+.5*cos(p.y*28.+sin(p.x*7.+t*.26)-t*1.48),6.);
 float glow=smoothstep(.22,.91,hot)*(1.12*life+.1);
 float lit=lamp*(.24+.56*beam)*exp(-.038*d);
 c*=.26+.19*life+.71*lit+glow*(.26+.32*gleam+.22*glint);
 c+=c.bgr*phase*gleam*glow*.23;
 c+=sparkLight(world)*(.13+.49*c);c=c/(1.+.44*max(c-.69,vec3(0.)));
 c=mix(c,fog,.83*smoothstep(9.8,20.,d));
 gl_FragColor=vec4(a*c,a);
}`,['uv','shape','band']);
function drawStage(){
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(pStage.p);
 gl.activeTexture(gl.TEXTURE0);let l=pStage.loc;
 gl.uniformMatrix4fv(l('vp'),false,cam.VP);gl.uniform1f(l('t'),time);gl.uniform1f(l('lamp'),lampEff);
 gl.uniform1f(l('scatter'),scatter);gl.uniform3fv(l('fog'),fog);gl.uniform3fv(l('D'),lampAim);
 gl.uniform3fv(l('L'),lampPos);gl.uniform3fv(l('eye'),cam.P);giveLight(l);
 let index=Math.floor(routeTime/64);
 for(let pass=0;pass<2;pass++){
 gl.uniform1f(l('depthOnly'),pass);
 gl.depthMask(pass===1);gl.colorMask(!pass,!pass,!pass,!pass);
 for(let i=index+2;i>=Math.max(firstSet,index-2);i--){
  let j=wrap(i,22),mesh=stageMesh(j);
  gl.bindTexture(gl.TEXTURE_2D,mesh.tex);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.v);fields([2,3,3]);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ix);
  gl.uniform4fv(l('crop'),mesh.uv);gl.uniform1f(l('phase'),festival);
  gl.uniform1f(l('z'),-pathAt(64*i));gl.uniform1f(l('life'),sets[j][5]);
  gl.uniform1f(l('drift'),.31*sin(i*3.6));gl.uniform1f(l('id'),j);
  gl.drawElements(gl.TRIANGLES,mesh.n,gl.UNSIGNED_SHORT,0)
 }
 }
 gl.colorMask(true,true,true,true)
}
