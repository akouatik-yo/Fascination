// Abysses — maillages : Mesh (tampons dynamiques et statiques), Grid (surface paramétrée), Ribbons (rubans).
// Dépend de : abysses-gl.js (gl), abysses-outils.js.
'use strict';

// Tampon dynamique : position(3) normale(3) émission(1) ; tampon statique : uv(2) couleur(3) opacité(1)
let skipUpload=false;class Mesh{
  init(n,idx){
    this.n=n;this.dyn=f32(n*7);this.stat=f32(n*6);this.ni=idx.length;
    this.mat={gel:[2,1,0.25,0.4],pat:[0,0,0,0],emis:[0,0,0],opaque:false,two:false};
    this.bDyn=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.bDyn);gl.bufferData(gl.ARRAY_BUFFER,this.dyn,gl.DYNAMIC_DRAW);
    this.bStat=gl.createBuffer();
    this.bIdx=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.bIdx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
  }
  sv(k,u,v,r,g,b,o){const s=this.stat;k*=6;s[k]=u;s[k+1]=v;s[k+2]=r;s[k+3]=g;s[k+4]=b;s[k+5]=o;}
  commit(){gl.bindBuffer(gl.ARRAY_BUFFER,this.bStat);gl.bufferData(gl.ARRAY_BUFFER,this.stat,gl.STATIC_DRAW);}
  upload(){if(skipUpload)return;gl.bindBuffer(gl.ARRAY_BUFFER,this.bDyn);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.dyn);}
}
// Grille paramétrique nu×nv. seam : la dernière colonne duplique la première (couture pour les uv).
class Grid extends Mesh{
  constructor(nu,nv,seam,flip){
    super();this.nu=nu;this.nv=nv;this.seam=!!seam;this.sg=flip?-1:1;
    const idx=new Uint16Array((nu-1)*(nv-1)*6);let k=0;
    for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=j*nu+i,b=a+1,c=a+nu,d=c+1;
      if(flip){idx[k++]=a;idx[k++]=c;idx[k++]=b;idx[k++]=b;idx[k++]=c;idx[k++]=d;}
      else{idx[k++]=a;idx[k++]=b;idx[k++]=c;idx[k++]=b;idx[k++]=d;idx[k++]=c;}}
    this.init(nu*nv,idx);
  }
  st(i,j,u,v,r,g,b,o){this.sv(j*this.nu+i,u,v,r,g,b,o);}
  normals(){
    const nu=this.nu,nv=this.nv,d=this.dyn,sg=this.sg,seam=this.seam;
    for(let j=0;j<nv;j++){const jm=j>0?j-1:0,jp=j<nv-1?j+1:nv-1;
      for(let i=0;i<nu;i++){
        let im=i-1,ip=i+1;if(im<0)im=seam?nu-2:0;if(ip>nu-1)ip=seam?1:nu-1;
        const a=(j*nu+im)*7,b=(j*nu+ip)*7,c=(jm*nu+i)*7,e=(jp*nu+i)*7;
        const ux=d[b]-d[a],uy=d[b+1]-d[a+1],uz=d[b+2]-d[a+2],vx=d[e]-d[c],vy=d[e+1]-d[c+1],vz=d[e+2]-d[c+2];
        const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=sg/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1),o=(j*nu+i)*7;
        d[o+3]=nx*l;d[o+4]=ny*l;d[o+5]=nz*l;
      }}
  }
}
// Faisceau de rubans face caméra (tentacules, bras, cirres, filaments) : section arrondie simulée par les normales
class Ribbons extends Mesh{
  constructor(counts){
    super();this.cnt=counts;this.off=[];let n=0;for(const c of counts){this.off.push(n);n+=c;}
    const idx=new Uint16Array((n-counts.length)*6);let k=0;
    for(let c=0;c<counts.length;c++)for(let i=0;i<counts[c]-1;i++){const a=(this.off[c]+i)*2;idx[k++]=a;idx[k++]=a+1;idx[k++]=a+2;idx[k++]=a+1;idx[k++]=a+3;idx[k++]=a+2;}
    this.init(n*2,idx);
  }
  st(c,i,v,r,g,b,o){const k=(this.off[c]+i)*2;this.sv(k,0,v,r,g,b,o);this.sv(k+1,1,v,r,g,b,o);}
  fill(c,P,po,eye,w0,w1,bias,em){
    const K=this.cnt[c],d=this.dyn;let o=this.off[c]*14;
    for(let n=0;n<K;n++){
      const i=(po+n)*3,ia=(po+(n>0?n-1:0))*3,ib=(po+(n<K-1?n+1:n))*3;
      const tx=P[ib]-P[ia],ty=P[ib+1]-P[ia+1],tz=P[ib+2]-P[ia+2];
      let vx=eye[0]-P[i],vy=eye[1]-P[i+1],vz=eye[2]-P[i+2],l=1/(Math.sqrt(vx*vx+vy*vy+vz*vz)||1);vx*=l;vy*=l;vz*=l;
      let sx=ty*vz-tz*vy,sy=tz*vx-tx*vz,sz=tx*vy-ty*vx;l=1/(Math.sqrt(sx*sx+sy*sy+sz*sz)||1);sx*=l;sy*=l;sz*=l;
      const w=(w0+(w1-w0)*n/(K-1))*(this.mat.pat[0]===11?1+.27*Math.sin(n*2.7+c+time*1.3):1),x=P[i]+vx*bias,y=P[i+1]+vy*bias,z=P[i+2]+vz*bias,e=em?em[n]:0;
      d[o]=x-sx*w;d[o+1]=y-sy*w;d[o+2]=z-sz*w;d[o+3]=vx*0.6-sx*0.8;d[o+4]=vy*0.6-sy*0.8;d[o+5]=vz*0.6-sz*0.8;d[o+6]=e;
      d[o+7]=x+sx*w;d[o+8]=y+sy*w;d[o+9]=z+sz*w;d[o+10]=vx*0.6+sx*0.8;d[o+11]=vy*0.6+sy*0.8;d[o+12]=vz*0.6+sz*0.8;d[o+13]=e;
      o+=14;
    }
  }
}
