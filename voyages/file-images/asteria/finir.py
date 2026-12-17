"""Post-traitement Asteria. usage: python3 -I finir.py <type> <entree> <sortie> [L H]
types: disque (masque circulaire), anneau (annulus, centre et exterieur transparents),
       cadre (centre noir -> transparent par remplissage depuis le centre, bord adouci),
       carte (redimension 2048x1024 + raccord gauche/droite fondu, sortie webp), redim (simple)."""
import sys, numpy as np
from PIL import Image, ImageFilter, ImageDraw
t, src, dst = sys.argv[1:4]
im = Image.open(src).convert("RGB")
def circle_alpha(size, r_out, r_in=0, ss=4):
    W = size*ss; a = Image.new("L", (W, W), 0); d = ImageDraw.Draw(a); c = W/2
    d.ellipse([c-r_out*ss, c-r_out*ss, c+r_out*ss, c+r_out*ss], fill=255)
    if r_in: d.ellipse([c-r_in*ss, c-r_in*ss, c+r_in*ss, c+r_in*ss], fill=0)
    return a.resize((size, size), Image.LANCZOS)
def radius(arr, thr=40):
    # rayon du disque: plus grande distance au centre d'un pixel non noir (percentile robuste)
    lum = arr.mean(2); ys, xs = np.nonzero(lum > thr); h, w = lum.shape
    return np.percentile(np.hypot(xs-w/2, ys-h/2), 99.7)
if t in ("disque", "anneau"):
    im = im.resize((1024, 1024), Image.LANCZOS); a = np.asarray(im).astype(float)
    r = radius(a) - 2
    rin = 0
    if t == "anneau":
        lum = a.mean(2); h, w = lum.shape; yy, xx = np.mgrid[:h, :w]; d = np.hypot(xx-w/2, yy-h/2)
        inner = [lum[(d > k) & (d < k+2)].mean() for k in range(0, int(r))]
        rin = next(k for k in range(int(r)-1, 0, -1) if inner[k] < 30) + 2
    out = im.convert("RGBA"); out.putalpha(circle_alpha(1024, r, rin)); out.save(dst)
    print("rayon", r, "rayon interieur", rin)
elif t == "cadre":
    L, H = int(sys.argv[4]), int(sys.argv[5])
    a = np.asarray(im).astype(float); lum = a.max(2); h, w = lum.shape
    dark = lum < 22
    # remplissage depuis le centre (BFS vectorise par dilatations successives)
    m = np.zeros_like(dark); m[h//2, w//2] = True
    for _ in range(4000):
        n = m.copy(); n[1:] |= m[:-1]; n[:-1] |= m[1:]; n[:, 1:] |= m[:, :-1]; n[:, :-1] |= m[:, 1:]; n &= dark
        if (n == m).all(): break
        m = n
    al = Image.fromarray(((~m)*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = im.convert("RGBA"); out.putalpha(al)
    if (w, h) != (L, H): out = out.resize((L, H), Image.LANCZOS)  # ne l'appeler qu'a ratio egal
    out.save(dst); print("part transparente", 1 - np.asarray(al).mean()/255)
elif t == "carte":
    im = im.resize((2048, 1024), Image.LANCZOS); a = np.asarray(im).astype(float)
    print("ecart bord gauche/droit avant", np.abs(a[:, 0]-a[:, -1]).mean())
    k = 96  # fondu: on recopie la bande gauche, decalee, sur la droite
    wgt = np.linspace(0, 1, k)[None, :, None]
    a[:, -k:] = a[:, -k:]*(1-wgt) + a[:, :k][:, ::-1]*wgt  # la colonne finale rejoint la colonne 0 (raccord)
    # apres fondu la derniere colonne ~ premiere colonne
    print("ecart apres", np.abs(a[:, 0]-a[:, -1]).mean())
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(dst, "WEBP", quality=90)
elif t == "redim":
    L, H = int(sys.argv[4]), int(sys.argv[5]); im.resize((L, H), Image.LANCZOS).save(dst, quality=90)
