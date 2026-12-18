# Planches-contacts de 12 miniatures (4 x 3) des originaux, dans l'ordre de la file.
import re, os, sys
from PIL import Image, ImageDraw
SRC='/tmp/claude-0/s/515063359715/scratchpad/codex/images/boutique/'
OUT='/tmp/claude-0/s/515063359715/scratchpad/boutique/images/planches/'
os.makedirs(OUT, exist_ok=True)
L=[]
for l in open('/tmp/claude-0/s/515063359715/scratchpad/boutique/conception/FILE-boutique.md', encoding='utf-8'):
    if l.startswith('#') or ' | ' not in l: continue
    d,f,_=[x.strip() for x in l.split(' | ',2)]
    L.append(os.path.join('/tmp/claude-0/s/515063359715/scratchpad/', d, f))
sel=[int(a) for a in sys.argv[1:]]  # numéros de planches (1..) ; sinon toutes
n=(len(L)+11)//12
for k in range(n):
    if sel and (k+1) not in sel: continue
    S=Image.new('RGB',(4*420,3*300),(60,60,60)); dr=ImageDraw.Draw(S)
    for i,p in enumerate(L[k*12:k*12+12]):
        x,y=(i%4)*420,(i//4)*300
        if os.path.exists(p):
            im=Image.open(p).convert('RGB'); im.thumbnail((410,275)); S.paste(im,(x+5,y+5))
        dr.text((x+6,y+282),os.path.basename(p),fill=(255,255,0))
    S.save(f'{OUT}planche-{k+1:02d}.jpg',quality=82)
print(n)
