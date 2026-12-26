import io, base64, json, sys
from PIL import Image
S='/home/user/Fascination/voyages/briques/asteria/asteria-geantes-donnees.js'
cuit={}; total=0
for nom,t,q in [('jupiter',768,84),('saturn',768,86),('uranus',512,86),('neptune',512,86)]:
    faces=[]; haut=[]
    for f in range(6):
        im=Image.frombytes('RGBA',(t,t),open(f'cuit-{nom}-{f}.raw','rb').read())
        b=io.BytesIO(); im.convert('RGB').save(b,'WEBP',quality=q,method=6); faces.append(base64.b64encode(b.getvalue()).decode())
        if f in(0,2) and nom in('jupiter','saturn'): im.convert('RGB').save(f'face-{nom}{f}.png'); Image.open(io.BytesIO(b.getvalue())).convert('RGB').save(f'face-{nom}{f}-webp.png')
        # la hauteur des nuages (alpha), à demi-finesse, à part : en alpha dans la couleur elle pesait six fois plus
        b=io.BytesIO(); im.getchannel('A').resize((t//2,t//2),Image.LANCZOS).save(b,'WEBP',quality=72,method=6); haut.append(base64.b64encode(b.getvalue()).decode())
    n=sum(map(len,faces)); m=sum(map(len,haut)); total+=n+m; print(nom,n//1024,m//1024,'Ko')
    cuit[nom]={'taille':t,'faces':faces,'haut':haut}
s=open(S).read()
s=s.split('\n// nuages cuits')[0].rstrip('\n')
open(S,'w').write(s+'\n// nuages cuits (les six faces que la carte graphique calculait à l’ouverture)\nGEANTES_DONNEES.cuit = '+json.dumps(cuit)+';\n')
print('total',total//1024,'Ko')
