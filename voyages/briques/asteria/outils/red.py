# Réduit une mosaïque distante (GeoTIFF en bandes non compressées) en équirectangulaire W×W/2, col 0 = 180° O, est positif.
import sys, os, ssl, time, urllib.request, concurrent.futures as cf, numpy as np, rasterio
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt')
HTTP='https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/'
CTX=ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt')
def plage(url,a,n):
    for i in range(5):
        try:
            r=urllib.request.urlopen(urllib.request.Request(url,headers={'Range':'bytes=%d-%d'%(a,a+n-1),'User-Agent':'reduction-mosaique/1'}),context=CTX,timeout=90).read()
            if len(r)==n: return r
        except Exception as e: err=e
        time.sleep(2*(i+1))
    raise RuntimeError(str(err))
def reduire(nom,W,k=3,dst=None):
    H=W//2; url=HTTP+nom
    with rasterio.open('/vsicurl/'+url) as d:
        w,h,n,t=d.width,d.height,d.count,d.dtypes[0]; nd=d.nodata
        lon0=0.0; crs=d.crs.to_dict() if d.crs else {}; lon0=float(crs.get('lon_0',0))
        o0=int(d.get_tag_item('BLOCK_OFFSET_0_0','TIFF',bidx=1)); o1=int(d.get_tag_item('BLOCK_OFFSET_0_1','TIFF',bidx=1))
        gauche=d.bounds.left; larg=d.bounds.right-d.bounds.left
        geo = d.crs.is_geographic if d.crs else False
    dt=np.dtype(t); plan = n>1 and o1-o0 == w*dt.itemsize; pix=not plan and o1-o0 == w*n*dt.itemsize
    if not (plan or pix): return entier(nom,W,dst)
    ligne=w*(1 if plan else n)*dt.itemsize
    base=[o0]
    if plan:
        with rasterio.open('/vsicurl/'+url) as d: base=[int(d.get_tag_item('BLOCK_OFFSET_0_0','TIFF',bidx=b+1)) for b in range(n)]
    head=plage(url,0,4); 
    if head[:2]==b'MM': dt=dt.newbyteorder('>')
    bords=np.linspace(0,w,W+1).astype(np.int64)
    out=np.zeros((H,W,n),np.float32); poids=np.zeros((H,W,n),np.float32)
    def une(y):
        y0=int(y*h/H); y1=max(y0+1,int((y+1)*h/H)); m=min(k,y1-y0)
        a=y0+(y1-y0-m)//2
        if plan: v=np.stack([np.frombuffer(plage(url,b+a*ligne,m*ligne),dt).reshape(m,w) for b in base],2).astype(np.float32)
        else: v=np.frombuffer(plage(url,o0+a*ligne,m*ligne),dt).reshape(m,w,n).astype(np.float32)
        ok=np.ones(v.shape,np.float32)
        if nd is not None: ok=(v!=nd).astype(np.float32)
        elif dt.itemsize==1: ok=np.repeat((v.max(2,keepdims=True)>0),n,2).astype(np.float32)
        out[y]=np.add.reduceat((v*ok).sum(0),bords[:-1],0); poids[y]=np.add.reduceat(ok.sum(0),bords[:-1],0)
    with cf.ThreadPoolExecutor(24) as ex: list(ex.map(une,range(H)))
    r=np.where(poids>0,out/np.maximum(poids,1),np.nan).astype(np.float32)
    # décalage pour que la colonne 0 soit à 180° O
    lg = lon0 if not geo else 0.0
    import math
    deg_gauche = (gauche/(larg/360.0) if not geo else gauche) + lg
    dec=int(round((deg_gauche+180.0)/360.0*W))%W
    r=np.roll(r,dec,axis=1)
    np.save(dst,r)
    print(nom,'->',dst,r.shape,'lon0',lon0,'gauche',round(deg_gauche,1),'vide %.3f'%np.isnan(r[:,:,0]).mean(),flush=True)
def entier(nom,W,dst):
    # disposition inconnue : téléchargement entier dans dl/, moyenne par GDAL, suppression
    from rasterio.enums import Resampling
    os.makedirs('dl',exist_ok=True); f='dl/'+os.path.basename(nom)
    taille=int(urllib.request.urlopen(urllib.request.Request(HTTP+nom,method='HEAD'),context=CTX).headers['Content-Length'])
    assert taille<9e8, ('trop gros',taille)
    if os.system('curl -sSf -o %s %s%s'%(f,HTTP,nom)): raise RuntimeError('curl')
    H=W//2
    with rasterio.open(f) as d:
        a=d.read(out_shape=(d.count,H,W),resampling=Resampling.average).transpose(1,2,0).astype(np.float32)
        nd=d.nodata; lon0=float(d.crs.to_dict().get('lon_0',0)) if d.crs else 0.0
        geo=d.crs.is_geographic if d.crs else False
        deg=(d.bounds.left if geo else d.bounds.left/((d.bounds.right-d.bounds.left)/360.0)+lon0)
    bad = (a==nd).any(2) if nd is not None else (a.max(2)<=0)
    a[bad]=np.nan
    a=np.roll(a,int(round((deg+180)/360*W))%W,axis=1)
    np.save(dst,a); os.remove(f)
    print(nom,'->',dst,a.shape,'entier, lon0',lon0,'gauche',round(deg,1),'vide %.3f'%np.isnan(a[:,:,0]).mean(),flush=True)
if __name__=='__main__':
    reduire(sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4])
