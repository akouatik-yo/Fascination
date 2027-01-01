"""Finition d'un rendu (EXR multicouche de rendre.py) : débruite chaque groupe de lampes, dose les groupes, ajoute la brume, met au ton.
  finir.py --devant <base> <sortie.webp>      masque de ce qui passe devant le sablier
  finir.py <f.exr> <sortie.webp|png> [--parts=<f.webp>] [--nuit=1 --bougies=1 --sable=1 --lampe=1 --brume=1 --expo=0 --brut]
Dépendances : numpy, Pillow, OpenEXR, oidn (1.4) ; hors de Blender."""
import sys, math, numpy as np
from PIL import Image, ImageFilter
G = ('nuit', 'bougies', 'sable', 'lampe')
DOSE = dict(nuit=1.3, bougies=1.05, sable=1., lampe=1., brume=.4, expo=.98, sat=.98, halo=.42, puiss=1.95, air=6.)

def lire(f):
    """Un fichier, ou plusieurs passes de graines différentes (séparées par des virgules ou un motif *) : moyenne."""
    import OpenEXR, glob
    d = {}; F = [x for m in f.split(',') for x in sorted(glob.glob(m))]
    for x in F:
        for part in OpenEXR.File(x, separate_channels=True).parts:
            for k, c in part.channels.items():
                q = k.split('.'); e = d.setdefault(q[-2] if len(q) > 1 else '', {}); e[q[-1]] = e.get(q[-1], 0) + np.asarray(c.pixels, 'f4') / len(F)
    print(len(F), 'passe(s)')
    im = lambda n: np.stack([d[n][c] for c in (('R', 'G', 'B') if 'R' in d[n] else ('X', 'Y', 'Z'))], -1)
    return d, im

def debruite(c, alb, nor):
    import oidn
    D = oidn.NewDevice(); oidn.CommitDevice(D); h, w = c.shape[:2]; out = np.zeros_like(c, 'f4'); F = oidn.NewFilter(D, 'RT')
    c, alb, nor = (np.ascontiguousarray(x, 'f4') for x in (c, np.clip(alb, 0, 1), nor))
    for n, a in (('color', c), ('albedo', alb), ('normal', nor), ('output', out)): oidn.SetSharedFilterImage(F, n, a, oidn.FORMAT_FLOAT3, w, h)
    import ctypes, glob, os
    b = ctypes.CDLL(glob.glob(os.path.dirname(oidn.__file__) + '/lib.linux.x64/libOpenImageDenoise.so*')[0]); b.oidnSetFilter1b.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_bool]; b.oidnSetFilter1b(F, b'hdr', True)
    oidn.CommitFilter(F); oidn.ExecuteFilter(F); e = oidn.GetDeviceError(D)
    if e and e[0]: print('oidn', e)
    oidn.ReleaseFilter(F); oidn.ReleaseDevice(D); return np.maximum(out, 0)

def flou(a, s):
    """Flou gaussien large, en flottant, par réduction."""
    h, w = a.shape[:2]; k = max(1, int(s / 4)); W, H = max(8, w // k), max(8, h // k); out = np.empty_like(a)
    for i in range(a.shape[2]): m = Image.fromarray(a[..., i].astype('f4')).resize((W, H), Image.BOX); m = _gauss(np.pad(np.asarray(m), 24, 'edge'), s / k)[24:-24, 24:-24]; out[..., i] = np.asarray(Image.fromarray(m).resize((w, h), Image.BICUBIC))
    return np.maximum(out, 0)
def _gauss(m, s):
    r = int(3 * s) + 1; x = np.arange(-r, r + 1); k = np.exp(-x * x / 2 / s / s); k = (k / k.sum()).astype('f4'); f = lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid')
    return np.apply_along_axis(f, 0, np.apply_along_axis(f, 1, m)).astype('f4')

def agx(c, sat=1.15, puiss=1.3):
    """AgX (approximation polynomiale), un peu plus dense et coloré."""
    M = np.array([[.842479062253094, .0423282422610123, .0423756549057051], [.0784335999999992, .878468636469772, .0784336], [.0792237451477643, .0791661274605434, .879142973793104]]); I = np.linalg.inv(M)
    v = np.log2(np.maximum(c @ M, 1e-10)); v = np.clip((v + 12.47393) / (4.026069 + 12.47393), 0, 1); x2 = v * v; x4 = x2 * x2
    v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + .4298 * x2 + .1191 * v - .00232
    v = np.maximum(v, 0) ** puiss; l = (v @ np.array([.2126, .7152, .0722]))[..., None]; v = l + (v - l) * sat
    v = np.clip(v @ I, 0, 1); return v + (1 - v) ** 3 * np.array([.016, .030, .038])   # noirs jamais bouchés : un fond bleu pétrole
    #           # déjà codé pour l'écran (gamma 2,2 implicite)

def composer(f, r):
    d, im = lire(f); g = {k: im('Combined_' + k) for k in G}
    if not r.get('brut'): al, no = im('Denoising Albedo'), im('Denoising Normal'); g = {k: debruite(v, al, no) for k, v in g.items()}
    m = d['Mist']; m = m[[*m][0]]; m = np.clip(m, 0, 1) * 40.; h, w = m.shape
    for k in G: g[k] = g[k] * r[k]
    g['nuit'] = g['nuit'] * np.array([.50, 1.08, .86], 'f4')        # bleu pétrole, jamais violet sur le bois rouge
    # brume : chaque lampe se diffuse dans l'air, d'autant plus que l'on voit loin ; éclat autour des flammes
    a = (1 - np.exp(-np.maximum(m - 3, 0) / 60. * r['brume']))[..., None]; tot = sum(g.values())
    for k in G:
        c = np.minimum(g[k], 12.); gr = flou(c, w * .055); pt = flou(c, w * .012)
        g[k] = g[k] * (1 - .45 * a) + gr * a * (1.25 if k == 'nuit' else .9) + (gr * .035 + pt * .05) * r['halo']
    g['nuit'] = g['nuit'] + a ** 1.4 * np.array([.0010, .0100, .0125]) * r['air']
    return g

def devant(base, sortie):
    """R : ce qui cache le sablier au repos ; V : pendant le retournement (voir rendre.py --devant)."""
    import OpenEXR
    def im(n): c = OpenEXR.File(f'{base}-{n}.exr', separate_channels=True).parts[0].channels; return np.asarray(c[[k for k in c if k.endswith('R')][0]].pixels, 'f4')
    q = [np.where(b > 1e-3, 1 - a / np.maximum(b, 1e-3), 0) for a, b in ((im('r1'), im('r2')), (im('v1'), im('v2')))]; a = np.stack([*q, 0 * q[0]], -1); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(sortie, quality=95, method=6); print('devant', sortie, [round(float(x.mean()), 4) for x in q])

def main():
    if '--devant' in sys.argv: return devant(*[a for a in sys.argv[1:] if not a.startswith('--')])
    o = dict(DOSE); o.update({a[2:].split('=')[0]: (float(a.split('=')[1]) if '=' in a else 1.) for a in sys.argv[1:] if a.startswith('--') and not a.startswith('--parts')}); p = [a for a in sys.argv[1:] if not a.startswith('--')]
    g = composer(p[0], o); tot = sum(g.values()); im = agx(tot * 2. ** o['expo'], o['sat'], o['puiss']); I = Image.fromarray((im * 255 + np.random.default_rng(1).uniform(0, 1, im.shape)).clip(0, 255).astype('u1'))
    I.save(p[1], quality=92, method=6) if p[1].endswith('webp') else I.save(p[1])
    for a in sys.argv[1:]:
        if a.startswith('--parts='):
            L = {k: v @ np.array([.2126, .7152, .0722]) for k, v in g.items()}; t = sum(L.values()) + 1e-6; q = np.stack([L[k] / t for k in ('bougies', 'sable', 'lampe')], -1); H, W = t.shape
            Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype('u1')).resize((2048, 1147), Image.LANCZOS).save(a[8:], quality=90, method=6)
if __name__ == '__main__': main()
