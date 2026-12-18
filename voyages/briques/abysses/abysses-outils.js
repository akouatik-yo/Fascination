// Abysses — outils : raccourcis ($, sin, clamp, sstep, rnd, ease, f32), vecteurs (v3), matrices (perspective, lookAt, mul4),
// message d'erreur (fail), courant ambiant à divergence nulle (flow), chaînes souples « follow-the-leader » (chainStep),
// filtre One Euro pour le toucher (OneEuro).
// Dépend de : rien.
'use strict';

const $=id=>document.getElementById(id);
const {sin,cos,abs,pow,sqrt}=Math;
const PI=Math.PI, TAU=PI*2;
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const rnd=(a,b)=>a+Math.random()*(b-a);
const ease=(c,g,r,dt)=>c+(g-c)*(1-Math.exp(-r*dt));
const f32=n=>new Float32Array(n);
const v3={
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  len:a=>Math.hypot(a[0],a[1],a[2]), norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];},
  lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t], dist:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
};
function perspective(o,fovy,asp,n,f){const t=1/Math.tan(fovy/2),nf=1/(n-f);o.fill(0);o[0]=t/asp;o[5]=t;o[10]=(f+n)*nf;o[11]=-1;o[14]=2*f*n*nf;}
function lookAt(o,e,c,up){
  let zx=e[0]-c[0],zy=e[1]-c[1],zz=e[2]-c[2],l=1/(Math.hypot(zx,zy,zz)||1);zx*=l;zy*=l;zz*=l;
  let xx=up[1]*zz-up[2]*zy,xy=up[2]*zx-up[0]*zz,xz=up[0]*zy-up[1]*zx;l=1/(Math.hypot(xx,xy,xz)||1);xx*=l;xy*=l;xz*=l;
  const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
  o[0]=xx;o[1]=yx;o[2]=zx;o[3]=0;o[4]=xy;o[5]=yy;o[6]=zy;o[7]=0;o[8]=xz;o[9]=yz;o[10]=zz;o[11]=0;
  o[12]=-(xx*e[0]+xy*e[1]+xz*e[2]);o[13]=-(yx*e[0]+yy*e[1]+yz*e[2]);o[14]=-(zx*e[0]+zy*e[1]+zz*e[2]);o[15]=1;
}
function mul4(o,a,b){for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];}
function fail(m){const e=$('err');e.textContent=m;e.style.display='block';}
window.addEventListener('error',e=>fail('Erreur : '+e.message));
// Micro-courant ambiant, à divergence nulle (chaque composante ignore sa propre coordonnée)
const FL=[0,0,0];
function flow(x,y,z,t,o){
  o[0]=0.055*Math.sin(0.7*y+0.31*t)+0.035*Math.sin(1.3*z-0.23*t+1.7);
  o[1]=0.045*Math.sin(0.6*z+0.27*t+0.5)+0.03*Math.sin(1.1*x+0.19*t);
  o[2]=0.055*Math.sin(0.8*x-0.29*t+2.1)+0.035*Math.sin(1.2*y+0.21*t+0.9);
}
// Chaîne souple « follow-the-leader » (algorithme de Müller et al., 2012, réécrit ici) :
// la direction du segment précédent est infléchie progressivement vers une direction de repos,
// avec courant faible et longueur constante. Pas d'inertie libre : les filaments suivent l'eau.
function chainStep(P,off,count,seg,stiff,bend,flowAmt,t,baseX,baseY,baseZ,ax,ay,az,dt){
  const i0=off*3;P[i0]=ax;P[i0+1]=ay;P[i0+2]=az;
  let px=ax,py=ay,pz=az,dx=baseX,dy=baseY,dz=baseZ,l=Math.hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l;
  const k=Math.min(1,1-Math.exp(-stiff*dt));
  for(let n=1;n<count;n++){
    // la courbure se détend vers la direction de repos : le filament se redresse sans fouetter
    dx=dx*(1-bend)+baseX*bend;dy=dy*(1-bend)+baseY*bend;dz=dz*(1-bend)+baseZ*bend;
    l=Math.hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l;
    const i=(off+n)*3,x=P[i],y=P[i+1],z=P[i+2];
    flow(x,y,z,t,FL);
    let nx=x+(px+dx*seg-x)*k+FL[0]*flowAmt*dt;
    let ny=y+(py+dy*seg-y)*k+(FL[1]*flowAmt-0.018)*dt;
    let nz=z+(pz+dz*seg-z)*k+FL[2]*flowAmt*dt;
    // Relaxation angulaire et contrainte d'inextensibilité. Chaque maillon suit la courbe
    // du précédent et le courant local, y compris au retour d'une contraction.
    let ex=nx-px,ey=ny-py,ez=nz-pz,len=Math.hypot(ex,ey,ez)||1;
    const wave=n/(count-1),q=t*1.54-wave*6.8+off*1.17;
    const tension=count>=14?.48:.35;
    let axx=dx+.11*sin(q)+.055*cos(2*q+1.3),ayy=dy+.054*cos(q),azz=dz+.09*cos(q*.98);
    const dp=(ex*dx+ey*dy+ez*dz)/len;
    const retain=clamp(.24+dp*.31,.06,tension);
    ex=ex/len*retain+axx*(1-retain);ey=ey/len*retain+ayy*(1-retain);ez=ez/len*retain+azz*(1-retain);
    const ll=seg/(Math.hypot(ex,ey,ez)||1);
    nx=px+ex*ll;ny=py+ey*ll;nz=pz+ez*ll;
    P[i]=nx;P[i+1]=ny;P[i+2]=nz;
    dx=ex*ll/seg;dy=ey*ll/seg;dz=ez*ll/seg;px=nx;py=ny;pz=nz;
  }
}
// Filtre 1 € (Casiez, Roussel & Vogel 2012) : lisse à basse vitesse, réactif à haute vitesse
class OneEuro{
  constructor(mc,beta){this.mc=mc;this.beta=beta;this.x=null;this.dx=0;this.t=0;}
  reset(){this.x=null;}
  f(x,t){
    if(this.x===null){this.x=x;this.dx=0;this.t=t;return x;}
    const dt=Math.max(1e-3,t-this.t);this.t=t;
    const al=c=>1/(1+1/(TAU*c*dt));
    const dx=(x-this.x)/dt;this.dx+=al(1)*(dx-this.dx);
    this.x+=al(this.mc+this.beta*Math.abs(this.dx))*(x-this.x);return this.x;
  }
}
