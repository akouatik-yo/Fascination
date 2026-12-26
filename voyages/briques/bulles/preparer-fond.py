# prépare images/fenetre.webp (peinture large déjà à la bonne lumière, un peu floutée) et images/panorama.webp : python3 preparer-fond.py <f5-large-b.png> <p2-panorama.png> 2.2
import sys, os
from PIL import Image, ImageFilter
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'images','')
f,p,flou=sys.argv[1],sys.argv[2],float(sys.argv[3])
im=Image.open(f).convert('RGB').resize((1911,819)).filter(ImageFilter.GaussianBlur(flou)); im.save(D+'fenetre.webp',quality=90,method=6)
q=Image.open(p).convert('RGB').resize((2048,1024),Image.LANCZOS); q.save(D+'panorama.webp',quality=92,method=6)
