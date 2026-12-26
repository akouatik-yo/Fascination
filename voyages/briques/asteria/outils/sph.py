# Outils sur grilles plates carrées : ligne 0 = nord, colonne 0 = 180° O, est positif.
import numpy as np
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None

def lonlat(W):
    H=W//2
    lon=((np.arange(W)+.5)/W*360-180).astype(np.float32); lat=(90-(np.arange(H)+.5)/H*180).astype(np.float32)
    return np.radians(lon), np.radians(lat)
def dirs(W):
    lon,lat=lonlat(W); L,B=np.meshgrid(lon,lat)
    return np.stack([np.cos(B)*np.cos(L), np.cos(B)*np.sin(L), np.sin(B)],-1)   # x : lon 0, y : 90 E, z : nord
def redim(a,W,mode=Image.BICUBIC):
    H=W//2
    if a.ndim==3: return np.stack([redim(a[...,i],W,mode) for i in range(a.shape[2])],-1)
    if a.shape==(H,W): return a.astype(np.float32)
    m = Image.BOX if a.shape[1]>W else mode
    b=np.concatenate([a[:,-4:],a,a[:,:4]],1).astype(np.float32); p=4*W/a.shape[1]
    r=Image.fromarray(b).resize((W,H),m,box=(4,0,4+a.shape[1],a.shape[0]))
    return np.array(r,np.float32)

def boucher(a, ech=(2,6,18,54,160)):
    """remplit les NaN par convolution normalisée, du plus fin au plus large"""
    a=a.astype(np.float32).copy()
    if a.ndim==3: return np.stack([boucher(a[...,i],ech) for i in range(a.shape[2])],-1)
    vide=np.isnan(a)
    if not vide.any(): return a
    v=np.where(vide,0,a); m=(~vide).astype(np.float32)
    r=np.full(a.shape,np.nan,np.float32)
    for s in ech:
        n=ndimage.gaussian_filter(v,s,mode=['nearest','wrap'],truncate=2.5); d=ndimage.gaussian_filter(m,s,mode=['nearest','wrap'],truncate=2.5)
        ok=vide&np.isnan(r)&(d>.02); r[ok]=n[ok]/d[ok]
    r[vide&np.isnan(r)]=np.nanmean(a)
    a[vide]=r[vide]; return a

def bruit(p, graine):
    """bruit de valeur 3D, -1..1 ; p (..,3)"""
    rng=np.random.default_rng(graine); T=rng.random(4096,dtype=np.float32)*2-1
    i=np.floor(p).astype(np.int64); f=(p-i).astype(np.float32); f=f*f*(3-2*f)
    def h(dx,dy,dz): return T[((i[...,0]+dx)*73856093 ^ (i[...,1]+dy)*19349663 ^ (i[...,2]+dz)*83492791)&4095]
    fx,fy,fz=f[...,0],f[...,1],f[...,2]
    a=h(0,0,0)+(h(1,0,0)-h(0,0,0))*fx; b=h(0,1,0)+(h(1,1,0)-h(0,1,0))*fx
    c=h(0,0,1)+(h(1,0,1)-h(0,0,1))*fx; d=h(0,1,1)+(h(1,1,1)-h(0,1,1))*fx
    a=a+(b-a)*fy; c=c+(d-c)*fy
    return a+(c-a)*fz
def fbm(d, f0, octaves, graine, gain=.55):
    s=0; a=1; f=f0; n=0
    for o in range(octaves):
        s=s+a*bruit(d*f+17.3*o,graine+o); n+=a; a*=gain; f*=2.03
    return s/n

def crateres(W, n, dmin, dmax, rayon_km, graine, pente=2.0, prof=1.0, rayons=0.02, cotes=None):
    """relief en mètres et carte de clarté (-1..1) de n cratères de diamètre dmin..dmax km"""
    rng=np.random.default_rng(graine); H=W//2
    D=dirs(W); lon,lat=lonlat(W)
    h=np.zeros((H,W),np.float32); c=np.zeros((H,W),np.float32)
    u=rng.random(n); diam=(dmin**-pente + u*(dmax**-pente-dmin**-pente))**(-1/pente)
    z=rng.random(n)*2-1; th=rng.random(n)*2*np.pi-np.pi
    if cotes is not None:
        lat0s,lon0s,diam=cotes; z=np.sin(np.radians(lat0s)); th=np.radians(lon0s); diam=np.asarray(diam,float); n=len(diam)
    for k in np.argsort(-diam):
        r=diam[k]/2/rayon_km                      # rayon en radians
        la=np.arcsin(z[k]); lo=th[k]
        neuf=rng.random()<rayons
        ext=r*(9 if neuf else 2.6)
        if ext*H/np.pi<0.8: continue
        y0=int(max(0,(np.pi/2-la-ext)/np.pi*H)); y1=int(min(H,(np.pi/2-la+ext)/np.pi*H+2))
        cl=np.cos(min(np.pi/2,abs(la)+ext))
        if cl<0.05 or ext/cl>np.pi*.9: xs=np.arange(W)
        else:
            a=int((lo-ext/cl+np.pi)/(2*np.pi)*W); b=int((lo+ext/cl+np.pi)/(2*np.pi)*W)+2
            xs=np.arange(a,b)%W
        ix=np.ix_(np.arange(y0,y1),xs); d=D[ix]
        cen=np.array([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],np.float32)
        ang=np.arccos(np.clip(d@cen,-1,1))/r
        ang=ang*(1+0.12*bruit(d*(2.5/r),graine+99))    # bord irrégulier
        P=diam[k]*1000*0.2*prof*min(1,(12/diam[k])**0.6)   # profondeur (m)
        bord=0.22*P
        inte=(ang**2-1)*(P*.8)+bord*np.clip(ang,0,1)**2*1.0
        if diam[k]>30: inte=np.maximum(inte,-P*.55)+np.exp(-(ang/.18)**2)*P*.3     # fond plat et pic
        ex=bord*np.maximum(ang,1)**-3*np.clip((2.6-ang)/1.2,0,1)
        h[ix]+=np.where(ang<1,inte,ex).astype(np.float32)
        age=rng.random()
        c[ix]+=(np.exp(-((ang-1)/.25)**2)*(.10+.35*(age>.85))-0.06*(ang<.8)).astype(np.float32)
        if neuf:
            e1=np.cross(cen,[0,0,1]); e1/=np.linalg.norm(e1)+1e-9; e2=np.cross(cen,e1)
            az=np.arctan2(d@e2,d@e1)
            st=bruit(np.stack([np.cos(az)*11,np.sin(az)*11,ang*.15],-1),graine+int(k)%997)
            ray=np.clip(st*2.2,0,1)*np.exp(-ang/3.5)*(ang>1)+np.exp(-(ang/1.7)**2)*.7
            c[ix]+=(ray*.8).astype(np.float32)
    return h, np.clip(c,-1,1)

def disque(img, cx, cy, R, lat0, lon0, nord, W):
    """reprojection d'une vue orthographique -> (carte, poids). nord = angle (deg) du nord dans l'image, sens horaire depuis le haut"""
    D=dirs(W); la0,lo0=np.radians(lat0),np.radians(lon0)
    f=np.array([np.cos(la0)*np.cos(lo0),np.cos(la0)*np.sin(lo0),np.sin(la0)])
    e=np.array([-np.sin(lo0),np.cos(lo0),0.]); n=np.cross(f,e)
    x=D@e; y=D@n; z=D@f
    a=np.radians(nord); X=x*np.cos(a)+y*np.sin(a); Y=-x*np.sin(a)+y*np.cos(a)
    px=cx+X*R; py=cy-Y*R
    v=ndimage.map_coordinates(img,[py,px],order=1,cval=0)
    plein=ndimage.binary_erosion(ndimage.binary_fill_holes(img>18),iterations=4)
    dans=ndimage.map_coordinates(plein.astype(np.float32),[py,px],order=1,cval=0)
    p=np.clip((z-.18)/.5,0,1)*(dans>.99)
    return v.astype(np.float32), p.astype(np.float32)
