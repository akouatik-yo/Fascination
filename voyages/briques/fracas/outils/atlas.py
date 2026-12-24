import base64, io
from PIL import Image, ImageDraw, ImageFilter
R='/tmp/claude-0/s/515063359715/scratchpad/images/fracas/'
M='/home/user/Fascination/voyages/briques/fracas/'
# munitions : détourer le gris uni par inondation depuis les bords
im=Image.open(R+'munitions.webp').convert('RGB'); W,H=im.size; px=im.load()
bg=(133,132,131)
def pres(c,t): return abs(c[0]-bg[0])+abs(c[1]-bg[1])+abs(c[2]-bg[2])<t
alpha=Image.new('L',(W,H),255); a=alpha.load()
pile=[(x,y) for x in range(W) for y in (0,H-1)]+[(x,y) for y in range(H) for x in (0,W-1)]
pile+=[(x,y) for x in range(0,W,3) for y in (256,512,768) if pres(px[x,y],24)]+[(x,y) for y in range(0,H,3) for x in (256,512,768,1024,1280) if pres(px[x,y],24)]
while pile:
    x,y=pile.pop()
    if not(0<=x<W and 0<=y<H) or a[x,y]==0 or not pres(px[x,y],30): continue
    a[x,y]=0; pile+= [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]
alpha=alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
out=im.convert('RGBA'); out.putalpha(alpha)
# chaque tête recentrée dans sa case
C=176; atl=Image.new('RGBA',(C*6,C*4),(0,0,0,0))
for j in range(4):
    for i in range(6):
        c=out.crop((i*256,j*256,(i+1)*256,(j+1)*256))
        al=c.getchannel('A').load(); vu=set(); total=0; blocs=[]
        for y0 in range(256):
            for x0 in range(256):
                if al[x0,y0]<40 or (x0,y0) in vu: continue
                p=[(x0,y0)]; vu.add((x0,y0)); b=[]; bord=False
                while p:
                    x,y=p.pop(); b.append((x,y))
                    if x in (0,255) or y in (0,255): bord=True
                    for n in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                        if 0<=n[0]<256 and 0<=n[1]<256 and n not in vu and al[n[0],n[1]]>=40: vu.add(n); p.append(n)
                blocs.append((b,bord))
        gros=max(len(b) for b,_ in blocs)
        for b,bord in blocs:
            if len(b)<gros and (bord and len(b)<gros*0.2 or len(b)<12):
                for x,y in b: al[x,y]=0
        bb=c.getchannel('A').point(lambda v:255 if v>128 else 0).getbbox()
        c=c.crop(bb); k=(C-6)/max(c.size); c=c.resize((max(1,round(c.width*k)),max(1,round(c.height*k))),Image.LANCZOS)
        atl.paste(c,(i*C+(C-c.width)//2,j*C+(C-c.height)//2),c)
atl.save('atlas-mun.webp','WEBP',quality=86,method=6)
car=Image.open(R+'carnet.webp').convert('RGB').resize((1152,768),Image.LANCZOS); car.save('atlas-car.webp','WEBP',quality=80,method=6)
def uri(f): return 'data:image/webp;base64,'+base64.b64encode(open(f,'rb').read()).decode()
open(M+'fc-images-jeu.js','w').write("/* Fracas · les dessins du pupitre et du carnet (images peintes pour le projet), embarqués pour marcher hors ligne. */\n(function (g) {\n  'use strict';\n  const FC = (g.FC = g.FC || {});\n  FC.imagesJeu = {\n    munitions: '%s',\n    carnet: '%s',\n  };\n})(typeof window !== 'undefined' ? window : globalThis);\n"%(uri('atlas-mun.webp'),uri('atlas-car.webp')))
import os; print(os.path.getsize('atlas-mun.webp'), os.path.getsize('atlas-car.webp'))
