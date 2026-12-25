from PIL import Image, ImageDraw
S=__import__('os').environ['SCRATCH']+'/'; V=S+'souris/vues/'; O=S+'apk40/ico/'; B='/home/user/Fascination/voyages/boutique/images/modules/'
C={'badaboum':(V+'badaboum.jpg',(790,240,1620,1070)),'chaos':(V+'chaos.jpg',(60,-230,1540,1250)),'cherche':(V+'cherche.jpg',(560,0,1640,1080)),'cristal':(V+'mo-lanterne-b.jpg',(950,40,1560,650)),
'fracas':(V+'fracas.jpg',(500,200,1380,1080)),'iles':(V+'ret-iles.jpg',(1330,0,1830,500)),'lumiere':(V+'lumiere.jpg',(410,170,1110,870)),'lutherie':(V+'lutherie.jpg',(643,610,923,890)),
'maladroits':(V+'maladroits.jpg',(540,130,1440,1030)),'patatras':(V+'patatras.jpg',(1180,560,1690,1070)),'sillage':(V+'sillage.jpg',(540,140,1380,980)),'sirop':(V+'sirop.jpg',(560,65,1360,865)),
'auberge':(V+'ret-auberge.jpg',(640,90,1240,690)),'blob':(S+'blob/K2/nourrir-1280.jpg',(200,10,920,730)),'grenier':(S+'train/E/depot.png',(340,120,840,620))}
L=[]
for k,(f,b) in C.items():
    i=Image.open(f).convert('RGB').crop(b).resize((512,512),Image.LANCZOS); i.save(O+k+'.png'); L.append((k,i))
i=Image.new('RGB',(512,512),(22,24,46)); d=ImageDraw.Draw(i)
for r in range(256,0,-4): d.ellipse((256-r*1.4,256-r*1.4,256+r*1.4,256+r*1.4),fill=(22+int((256-r)*.16),24+int((256-r)*.14),46+int((256-r)*.3)))
o=Image.open(B+'mo-egide-eveille.webp').convert('RGBA'); o=o.crop(o.getbbox()); o.thumbnail((440,440),Image.LANCZOS); i.paste(o,((512-o.width)//2,(512-o.height)//2),o); i.save(O+'egide.png'); L.append(('egide',i))
w=Image.new('RGB',(8*200,2*220),'white'); d=ImageDraw.Draw(w)
for n,(k,i) in enumerate(L): w.paste(i.resize((190,190)),(n%8*200+5,n//8*220+5)); d.text((n%8*200+8,n//8*220+198),k,fill='black')
w.save(S+'apk40/ico-planche.jpg',quality=88)
