# Cuit les données de chaque astre : venv/bin/python -I outils/cuisson.py id [id…]
import sys, numpy as np
ICI='/tmp/claude-0/s/515063359715/scratchpad/systeme/'
sys.path.insert(0,ICI+'P1'); sys.path.insert(0,ICI+'P3/outils')
import cuire, sph
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None
R3=ICI+'P3/'
SORTIE='/home/user/Fascination/voyages/briques/asteria/asteria-roches-donnees-%s.js'

def npy(n): return np.load(R3+'reduit/%s.npy'%n)
def g(n,W): 
    a=npy(n)[...,0]; return sph.redim(sph.boucher(a),W)
def pj(nom,W):
    a=np.array(Image.open(R3+'dl/pj/%s.jpg'%nom).convert('RGB').resize((W,W//2),Image.LANCZOS),np.float32)
    a=np.roll(a,W//2,axis=1)
    a[a.max(2)<8]=np.nan
    return a
def satur(c,s):
    l=(c*[.3,.6,.1]).sum(-1,keepdims=True); return l+(c-l)*s
def rampe(v,pts):
    x=[p[0] for p in pts]; return np.stack([np.interp(v,x,[p[1][k] for p in pts]) for k in range(3)],-1).astype(np.float32)
def passe_haut(a,s1,s2):
    return ndimage.gaussian_filter(a,s1,mode=['nearest','wrap'])-ndimage.gaussian_filter(a,s2,mode=['nearest','wrap'])
def zonal(h):  # retire l'aplatissement (ellipsoïde), que la scène rend déjà
    z=ndimage.gaussian_filter1d(h.mean(1),h.shape[0]/14); return h-z[:,None]
def u8(c): return np.clip(np.nan_to_num(c),0,255).astype(np.uint8)
def grain(W,graine,f0,octaves=5): return sph.fbm(sph.dirs(W),f0,octaves,graine)

def ecrire(i,h,c,n,nc,q=80,qh=72,note='',net=.45):
    c=np.nan_to_num(c.astype(np.float32)); c=c+net*(c-ndimage.gaussian_filter(c,(.9,.9,0),mode=['nearest','wrap','nearest']))
    d=cuire.monde(hauteurs=None if h is None else h.astype(np.float32), couleurs=u8(c), n=n, nc=nc, q=q, qh=qh)
    if h is not None: d['amp']=[float(np.percentile(h,.1)),float(np.percentile(h,99.9))]
    cuire.ecrire(SORTIE%i, i, d, note)

def crat(W,n,dmin,dmax,R,graine,**k): return sph.crateres(W,n,dmin,dmax,R,graine,**k)

def mars():
    c=npy('mars_c'); h=npy('mars_h')[...,0]; h=sph.redim(sph.boucher(h),2880)
    d=sph.redim(sph.boucher(np.load(R3+'reduit/mars_h.npy')[...,0]),4096)
    # détail : le relief fin (MOLA) ombre un peu l'albédo Viking, adouci
    c=satur(c,.94); c[...,2]=np.minimum(c[...,2],c[...,0]*.56+4); c=c*(1+np.clip(passe_haut(d,1,6)/2500,-.06,.06))[...,None]
    # netteté de la mosaïque
    c=c+0.45*(c-ndimage.gaussian_filter(c,(1.1,1.1,0),mode='wrap'))
    l=(c*[.3,.6,.1]).sum(-1,keepdims=True); w=np.clip((125-l)/55,0,1)*.6
    c=c*(1-w)+l*np.array([1.24,.94,.74])*w
    c=np.clip(c,0,255); c=satur(c,1.06); c=255*(np.clip(c,0,255)/255)**1.14
    h=np.where(h>7000,7000+(h-7000)*.45,h)      # Olympus : un bouclier, pas un pain de sucre
    ecrire('mars',h,c,1024,1024,net=0,q=60,qh=56,note='Mars : altimétrie MGS MOLA (réelle), couleurs Viking (USGS)')

def mercury():
    c=npy('mercure_c').astype(np.float32); c=sph.boucher(c)
    c=sph.redim(c,4096)
    f=npy('mercure_g4')[...,0] if True else None
    f=sph.boucher(f)
    base=satur(c,.07); l=(base*[.3,.6,.1]).sum(-1)
    detail=np.clip(f/np.maximum(ndimage.gaussian_filter(f,10,mode=['nearest','wrap']),8),.6,1.5)
    l2=ndimage.gaussian_filter(l,8,mode=['nearest','wrap'])
    c=base/np.maximum(l,1)[...,None]*(l2*detail**.9)[...,None]
    c=(c-110)*1.05+112
    c=(c-112)*.9+112; c=c*np.array([1.085,1.0,.875],np.float32)
    h=sph.redim(sph.boucher(npy('mercure_h')[...,0])*.5,2048)
    hc,_=crat(2048,5000,9,70,2440,5,pente=1.8,prof=.45,rayons=0)
    ecrire('mercury',h+hc,c,512,768,q=60,qh=52,note='Mercure : MESSENGER (relief et couleurs réels, couleurs ramenées près du naturel)')

def venus():
    s=npy('venus_g')[...,0].copy(); trou=np.isnan(s)
    plein=np.where(trou,np.nanmedian(s),s); med=ndimage.median_filter(plein,9,mode='nearest')
    trou=ndimage.binary_dilation(trou,iterations=3)|ndimage.binary_dilation(plein<med-22,iterations=1)   # bords de bandes assombris
    print('trous',trou.mean()); s[trou]=np.nan
    s=sph.redim(sph.boucher(s),2048)
    h=sph.redim(sph.boucher(npy('venus_h')[...,0]),2048)
    v=np.clip((s-128)*.95+128+(h-h.mean())/1000*7,0,255)/255
    c=rampe(v,[(0,(38,20,10)),(.3,(104,56,22)),(.5,(168,100,38)),(.72,(218,154,72)),(1,(252,226,170))])
    ecrire('venus',h,c,512,768,q=62,qh=56,note='Vénus : radar et altimétrie Magellan (couleur du sol : convention radar, teintes des sondes Venera)')

def io():
    c=sph.redim(sph.boucher(npy('io_c').astype(np.float32)),2048)
    l=(c*[.3,.6,.1]).sum(-1)
    c=c+0.5*(c-ndimage.gaussian_filter(c,(1,1,0),mode='wrap'))
    c=satur(c,1.08)
    W=2048; rng=np.random.default_rng(3)
    # plaines douces, caldeiras là où l'image est sombre, quelques montagnes aux positions connues
    h=grain(W,11,7,6)*350 + grain(W,12,40,4)*120
    sombre=np.clip((ndimage.gaussian_filter(65-l,2)/40),0,1)
    h-=ndimage.gaussian_filter(sombre,1.5)*900
    D=sph.dirs(W)
    for lat,lon,km,haut in [(-9,90,540,16000),(-1,92,300,9000),(62,-163,330,7000),(19,-123,220,8500),(-47,-36,250,7000),(-25,-175,200,5500),(11,44,180,6000),(-58,80,210,6500),(30,150,160,5000),(-15,-75,190,5500),(45,20,170,4500)]:
        a,o=np.radians(lat),np.radians(lon); cen=np.array([np.cos(a)*np.cos(o),np.cos(a)*np.sin(o),np.sin(a)],np.float32)
        d=np.arccos(np.clip(D@cen,-1,1))*1821/(km/2)
        d=d*(1+.45*sph.fbm(D,18,5,int(km)))
        h+=np.clip(1-d,0,1)**1.3*haut*(1+.5*sph.fbm(D,45,4,int(km)+1))
    ecrire('io',h,c,512,1024,q=66,qh=60,note='Io : couleurs Galileo (réelles) ; relief en partie reconstitué (incertain: true)')

def europa():
    a=sph.redim(sph.boucher(npy('europe_g')[...,0]),4096)
    bas=ndimage.gaussian_filter(a,12,mode=['nearest','wrap']); det=a-bas
    v=np.clip((bas-150)*1.0+150+det*1.5,0,255)/255
    c=rampe(v,[(0,(74,44,32)),(.33,(130,88,62)),(.5,(170,140,110)),(.62,(186,182,172)),(.75,(202,212,218)),(1,(236,244,252))])
    W=2048; a2=sph.redim(a,W)
    ligne=passe_haut(a2,.7,3)
    chaos=np.clip((grain(W,24,7,5)-.12)*5,0,1)
    h=np.clip(-ligne,-10,40)*5 + chaos*np.abs(grain(W,21,90,3))*260 + grain(W,22,9,4)*90
    ecrire('europa',h,c,512,512,q=66,qh=56,net=.8,note='Europe : mosaïque Galileo/Voyager (grise, teintée) ; crêtes et chaos déduits (incertain: true)')

def ganymede():
    c=sph.redim(sph.boucher(npy('ganymede_c').astype(np.float32)),2048)
    l=(c*[.3,.6,.1]).sum(-1)
    c=satur(c,.5); c=c+0.3*(c-ndimage.gaussian_filter(c,(1.2,1.2,0),mode='wrap'))
    hc,cl=crat(2048,6000,12,140,2634,31,prof=.45,rayons=.012)
    h=hc+grain(2048,32,10,6)*450+np.clip(passe_haut(l,1,8),-30,30)*12
    ecrire('ganymede',h,c*(1+.12*cl)[...,None],512,768,q=64,qh=56,note='Ganymède : couleurs Galileo/Voyager ; relief reconstitué (incertain: true)')

def callisto():
    a=sph.redim(sph.boucher(npy('callisto_g')[...,0]),2048)
    v=np.clip((a-60)*1.2+62+passe_haut(a,1,5)*.8,0,255)/255
    c=rampe(v,[(0,(30,28,26)),(.22,(64,59,53)),(.4,(96,90,82)),(.65,(156,150,140)),(1,(240,236,228))])
    hc,cl=crat(2048,14000,11,130,2410,41,prof=.55,rayons=.01)
    h=hc+grain(2048,42,12,6)*300+np.clip(passe_haut(a,1,6),-30,60)*14
    ecrire('callisto',h,c*(1+.1*cl)[...,None],512,768,q=62,qh=56,note='Callisto : mosaïque Galileo/Voyager (teintée) ; relief reconstitué (incertain: true)')

def pluto():
    c=pj('PIA11707',2048); vide=np.isnan(c[...,0])
    c=sph.boucher(c,(3,9,27,81,250))
    gr=grain(2048,51,14,6)
    c=np.where(vide[...,None],c*(1+.16*gr+.06*grain(2048,52,60,4))[...,None],c)
    l=sph.redim(sph.boucher(npy('pluton_g')[...,0]),2048); trou=sph.redim(np.isnan(npy('pluton_g')[...,0]).astype(np.float32),2048)
    det=np.clip(passe_haut(l,.6,6),-40,40)*(1-np.clip(trou*3,0,1))
    c=c+det[...,None]*.55
    hr=npy('pluton_h')[...,0]; m=sph.redim(np.isfinite(hr).astype(np.float32),2048)
    hr=sph.redim(sph.boucher(hr),2048)
    poids=np.clip(ndimage.gaussian_filter(m,14,mode=['nearest','wrap'])*2-1,0,1)
    hc,_=crat(2048,3000,12,180,1188,53,prof=.6,rayons=0)
    la=(c*[.3,.6,.1]).sum(-1)
    faux=hc+grain(2048,54,8,6)*900
    # Sputnik Planitia : plaine de glace, lisse et basse
    h=hr*poids+faux*(1-poids)+np.clip(passe_haut(l,.6,4),-30,30)*8*poids
    l2=(c*[.3,.6,.1]).sum(-1,keepdims=True); w=np.clip((150-l2)/80,0,1)*.65
    c=c*(1-w)+(l2*np.array([1.34,.95,.71])+9)*w
    c=(c-150)*.94+152
    ecrire('pluto',h,c,512,1024,q=58,qh=52,net=.8,note='Pluton : New Horizons (réel) ; hémisphère sud et face mal vue complétés (incertain: true)')

def charon():
    l=npy('charon_g')[...,0]; vide=np.isnan(l); l=sph.boucher(l,(3,9,27,81,250))
    l=sph.redim(l,1024); vide=sph.redim(vide.astype(np.float32),1024)>.5
    l=np.where(vide,l*(1+.22*grain(1024,61,14,6)),l)
    lon,lat=sph.lonlat(1024); B=np.degrees(np.meshgrid(lon,lat)[1])
    c=rampe(np.clip((l-120)*.9+125,0,255)/255,[(0,(40,37,36)),(.5,(128,124,120)),(1,(228,225,220))])
    rouge=np.clip((B+grain(1024,62,5)*14-66)/12,0,1)[...,None]
    c=c*(1-rouge)+c*np.array([1.0,.66,.52])*rouge
    hr=npy('charon_h')[...,0]; m=np.isfinite(hr).astype(np.float32); hr=sph.redim(sph.boucher(hr),1024)
    m=sph.redim(m,1024); p=np.clip(ndimage.gaussian_filter(m,7,mode=['nearest','wrap'])*2-1,0,1)
    hc,cl=crat(1024,1200,12,130,606,63,prof=.6)
    h=np.clip(hr,-7000,7000)*p+(hc+grain(1024,64,9)*800)*(1-p)
    ecrire('charon',h,c*(1+np.where(vide,.12*cl,0))[...,None],256,256,note='Charon : New Horizons ; hémisphère sud complété (incertain: true)')

def ceres():
    a=sph.redim(sph.boucher(npy('ceres_g')[...,0]),2048)
    v=np.clip((a-128)*.62+92+passe_haut(a,.8,5)*.5,0,255)
    c=np.stack([v*1.02,v,v*.96],-1)
    h=zonal(sph.redim(sph.boucher(npy('ceres_h')[...,0]),2048))
    ecrire('ceres',h,c,256,512,q=70,note='Cérès : Dawn (mosaïque et relief réels)')

def saturnienne(i,pjn,R,graine,s,n,nc,dmin=6,dmax=90,nbc=2500,h_reel=None,gain=1.0,prof=.6):
    W=2048 if nc>=512 else 1024
    c=pj(pjn,W); c=sph.boucher(c)
    c=satur(c,s); c=(c-128)*gain+128
    l=(c*[.3,.6,.1]).sum(-1)
    hc,cl=crat(W,nbc,dmin,dmax,R,graine,prof=prof,rayons=0)
    h=hc+grain(W,graine+1,12)*R*.6+np.clip(passe_haut(l,1,6),-40,40)*R*.012
    if h_reel is not None: h=h_reel(W)+h*.15
    return h,c

def mimas():
    h,c=saturnienne('mimas','PIA18437',198,71,.35,256,384,dmin=5,dmax=40,nbc=1800,gain=1.0)
    hc,_=sph.crateres(1024,1,1,2,198,72,cotes=([1],[-112],[139]),prof=1.25,rayons=0)
    h=sph.redim(h,1024)+hc*1.0
    ecrire('mimas',h,c,256,512,q=68,note='Mimas : carte Cassini (réelle), cratère Herschel ; relief fin reconstitué (incertain: true)')
def enceladus():
    def reel(W):
        a=npy('encelade_h')[...,0]; a=sph.boucher(a)
        return sph.redim(a,W)
    c=pj('PIA18435',2048); c=sph.boucher(c); c=satur(c,.3); c=(c-128)*1.0+168
    l=(c*[.3,.6,.1]).sum(-1)
    lon,lat=sph.lonlat(2048); B=np.degrees(np.meshgrid(lon,lat)[1])
    sud=np.clip((-B-55)/15,0,1)[...,None]
    c=c*(1-sud*.25)+c*np.array([.78,1.0,1.08])*sud*.25
    a=reel(2048)
    if np.abs(np.percentile(a,99))<50: a=a*1000
    h=a+np.clip(passe_haut(l,.8,5),-30,30)*7+grain(2048,82,30)*60
    ecrire('enceladus',h,c,256,384,q=72,note='Encélade : carte et modèle de forme Cassini (réels)')
def tethys():
    h,c=saturnienne('tethys','PIA18439',531,91,.3,512,512,dmin=10,dmax=90)
    hc,_=sph.crateres(2048,1,1,2,531,92,cotes=([33],[-129],[445]),prof=.8,rayons=0)
    ecrire('tethys',h+sph.redim(hc,h.shape[1]),c,256,384,q=72,note='Téthys : carte Cassini (réelle) ; relief reconstitué (incertain: true)')
def dione():
    h,c=saturnienne('dione','PIA18434',561,101,.3,512,512,dmin=10,dmax=110)
    ecrire('dione',h,c,256,384,q=72,note='Dioné : carte Cassini (réelle) ; relief reconstitué (incertain: true)')
def rhea():
    h,c=saturnienne('rhea','PIA18438',763,111,.3,512,512,dmin=10,dmax=140,nbc=4000)
    ecrire('rhea',h,c,256,384,q=72,note='Rhéa : carte Cassini (réelle) ; relief reconstitué (incertain: true)')
def iapetus():
    h,c=saturnienne('iapetus','PIA18436',734,121,.5,512,512,dmin=10,dmax=200,nbc=3000)
    W=h.shape[1]; D=sph.dirs(W); L,B=np.meshgrid(*sph.lonlat(W))
    # la crête équatoriale
    lo=np.degrees(L); w=np.clip((np.cos(L-np.radians(-90))+.2)*1.4,0,1)
    h=h+np.exp(-(np.degrees(B)/2.6)**2)*6000*w*(1+.35*grain(W,122,20))
    ecrire('iapetus',h,c,256,512,q=68,note='Japet : carte Cassini (réelle) ; crête et relief reconstitués (incertain: true)')

def titan():
    a=sph.redim(sph.boucher(npy('titan_g')[...,0]),1024)
    v=np.clip((a-130)*.8+128+passe_haut(a,.8,4)*.6,0,255)/255
    c=rampe(v,[(0,(34,22,14)),(.3,(72,46,24)),(.55,(140,98,50)),(.8,(184,140,80)),(1,(224,190,128))])
    h=(a-a.mean())*5+grain(1024,131,9)*180
    ecrire('titan',h,c,256,512,note='Titan : mosaïque infrarouge Cassini (teintée) ; relief indicatif (incertain: true)')

def triton():
    c=npy('triton_c').astype(np.float32); vide=np.isnan(c[...,0]); c=sph.boucher(c,(3,9,27,81,250))
    l=(c*[.3,.6,.1]).sum(-1)
    c[...,1]=np.minimum(c[...,1],(c[...,0]+c[...,2])*.5*1.02)
    c=satur(c,.7)
    c=np.where(vide[...,None],c*(1+.14*grain(1024,141,16,6))[...,None],c)
    D=grain(1024,142,28,4)
    hc,_=crat(1024,500,10,40,1353,143,prof=.3,rayons=0)
    h=-np.abs(D)*700+grain(1024,144,8)*350+hc+np.clip(passe_haut(l,.8,5),-30,30)*8
    ecrire('triton',h,c,256,512,note='Triton : Voyager 2 ; face non vue complétée (incertain: true)')

VUES={ # image, centre x, y, rayon (px), latitude et longitude sous la sonde, nord
 'miranda':('PIA18185',None,-80,0,0),'ariel':('PIA00037',None,-52,20,0),'umbriel':('PIA00040',None,-72,0,0),
 'titania':('PIA00039',None,-72,0,0),'oberon':('PIA00034',None,-68,0,0)}

def cercle(img):
    """cercle ajusté sur le limbe gauche (côté éclairé)"""
    m=ndimage.binary_opening(img>18,iterations=2)
    lab,n=ndimage.label(m); m=lab==1+np.argmax(ndimage.sum(m,lab,range(1,n+1)))
    ys=np.where(m.any(1))[0]; xs=m.argmax(1)[ys]
    ok=xs>3; xs=xs[ok].astype(float); ys=ys[ok].astype(float)
    keep=np.ones(len(xs),bool)
    for it in range(8):
        A=np.stack([2*xs[keep],2*ys[keep],np.ones(keep.sum())],1); b=xs[keep]**2+ys[keep]**2
        cx,cy,k=np.linalg.lstsq(A,b,rcond=None)[0]; R=np.sqrt(k+cx*cx+cy*cy)
        e=np.abs(np.hypot(xs-cx,ys-cy)-R); keep=e<max(2.0,np.percentile(e,70))
    return cx,cy,R

def uranienne(i,R,graine,albedo,teinte,n,nc,ndmin,ndmax,nbc,prof=.7):
    nom,_,la,lo,nord=VUES[i]
    img=np.array(Image.open(R3+'dl/pj/%s.jpg'%nom).convert('L'),np.float32)
    cx,cy,r=cercle(img); W=1024
    v,p=sph.disque(img,cx,cy,r,la,lo,nord,W)
    print(i,'cercle',round(cx),round(cy),round(r),'couvert',round(float((p>0).mean()),2))
    bas=ndimage.gaussian_filter(v*p,14,mode=['nearest','wrap'])/np.maximum(ndimage.gaussian_filter(p,14,mode=['nearest','wrap']),1e-3)
    rel=np.clip(v/np.maximum(bas,20),.55,1.6)**(1.5 if i=='miranda' else 1.0)
    hc,cl=crat(W,nbc,ndmin,ndmax,R,graine,prof=prof,rayons=.015)
    faux=(1+.13*grain(W,graine+1,6,6)+.07*grain(W,graine+2,30,4)+.28*cl)
    q=ndimage.gaussian_filter(p,6,mode=['nearest','wrap'])*(p>0)
    m=rel*q+faux*(1-q)
    a=albedo*m
    c=np.stack([a*teinte[0],a*teinte[1],a*teinte[2]],-1)
    h=hc*(1-q*.7)+grain(W,graine+3,10)*R*1.2+np.clip(passe_haut(rel*q+(1-q),.8,5),-.4,.4)*R*5
    return h,c
def miranda():
    h,c=uranienne('miranda',236,151,150,(1.0,1.0,1.0),256,512,6,45,900)
    # Verona Rupes : falaise d'une vingtaine de kilomètres
    D=sph.dirs(1024); L,B=np.meshgrid(*sph.lonlat(1024))
    f=np.clip((np.degrees(B)+18-sph.fbm(D,4,4,152)*8)/1.2,0,1)
    w=np.exp(-((np.degrees(L)+15)/28)**2)
    w=np.exp(-((np.degrees(L)+15)/16)**2)
    h=h+(f-.5)*np.exp(-((np.degrees(B)+18)/9)**2)*7000*w
    ecrire('miranda',h,c,256,512,note='Miranda : Voyager 2 (hémisphère sud) ; le reste inventé avec retenue (incertain: true)')
def ariel():
    h,c=uranienne('ariel',579,161,150,(1.02,1.0,.97),256,512,9,80,1800)
    ecrire('ariel',h,c,256,512,note='Ariel : Voyager 2 (en partie) ; le reste inventé avec retenue (incertain: true)')
def umbriel():
    h,c=uranienne('umbriel',585,171,84,(1.0,1.0,1.01),256,512,9,110,3000,prof=.6)
    ecrire('umbriel',h,c,256,512,note='Umbriel : Voyager 2 (hémisphère sud) ; le reste inventé (incertain: true)')
def titania():
    h,c=uranienne('titania',789,181,128,(1.04,.99,.95),256,512,10,150,2600)
    ecrire('titania',h,c,256,512,note='Titania : Voyager 2 (hémisphère sud) ; le reste inventé (incertain: true)')
def oberon():
    h,c=uranienne('oberon',761,191,118,(1.06,.98,.93),256,512,10,160,3200)
    ecrire('oberon',h,c,256,512,note='Obéron : Voyager 2 (hémisphère sud) ; le reste inventé (incertain: true)')

def patate(W,axes,R,bosses,graine):
    """forme irrégulière : rayon(dir) - rayon moyen, en mètres"""
    D=sph.dirs(W); a,b,c=axes
    r=1/np.sqrt((D[...,0]/a)**2+(D[...,1]/b)**2+(D[...,2]/c)**2)
    return ((r-R)+R*bosses*sph.fbm(D,1.7,6,graine))*1000
def phobos():
    l=sph.redim(sph.boucher(npy('phobos_g')[...,0]),512)
    v=np.clip((l-140)*.6+98+passe_haut(l,.6,4)*.5,0,255)
    c=np.stack([v*1.08,v,v*.9],-1)
    h=sph.redim(sph.boucher(npy('phobos_h')[...,0]),512)
    hc,cl=crat(512,500,.4,3,11.1,201,prof=1.0,rayons=0)
    hs,_=sph.crateres(512,1,1,2,11.1,202,cotes=([1],[-49],[9]),prof=.8,rayons=0)
    ecrire('phobos',h+hc+hs*.5,c,128,256,q=82,note='Phobos : forme et mosaïque Mars Express / Viking (réelles)')
def deimos():
    h=patate(512,(7.8,6.0,5.1),6.2,.11,211)
    hc,cl=crat(512,400,.3,3,6.2,212,prof=.5,rayons=0)
    v=128*(1+.12*grain(512,213,5,6)+.25*cl)
    c=np.stack([v*1.14,v*1.0,v*.86],-1)
    ecrire('deimos',h+hc,c,128,192,note='Déimos : forme approchée (dimensions réelles), surface inventée (incertain: true)')

for i in sys.argv[1:]: globals()[i]()
