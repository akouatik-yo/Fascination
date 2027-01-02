"""Écriture d'un GLB à la main (numpy seul) : ce qu'il faut à la vitrine, rien de plus."""
import io
import json
import struct

import numpy as np
from PIL import Image

_COMP = {np.dtype('f4'): 5126, np.dtype('u4'): 5125, np.dtype('u2'): 5123, np.dtype('u1'): 5121}
_TYPE = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}


def repere(P):
    """Blender (x, y nord, z haut) -> glTF (x, y haut, z vers soi)."""
    P = np.asarray(P, np.float32)
    return np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)


class Glb:
    def __init__(self):
        self.j = dict(asset=dict(version='2.0', generator='vitrine du manoir'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[],
                      materials=[], accessors=[], bufferViews=[], buffers=[dict(byteLength=0)])
        self.b = bytearray()
        self.ext = set()

    def vue(self, octets, cible=None):
        while len(self.b) % 4:
            self.b.append(0)
        v = dict(buffer=0, byteOffset=len(self.b), byteLength=len(octets))
        if cible:
            v['target'] = cible
        self.b += octets
        self.j['bufferViews'].append(v)
        return len(self.j['bufferViews']) - 1

    def acc(self, a, cible=None, bornes=False):
        a = np.ascontiguousarray(a)
        if a.dtype == np.float64:
            a = a.astype('f4')
        k = 1 if a.ndim == 1 else a.shape[1]
        d = dict(bufferView=self.vue(a.tobytes(), cible), componentType=_COMP[a.dtype], count=len(a), type=_TYPE[k])
        if bornes:
            b = a.reshape(len(a), -1)
            d['min'], d['max'] = b.min(0).tolist(), b.max(0).tolist()
        self.j['accessors'].append(d)
        return len(self.j['accessors']) - 1

    def image(self, im, qualite=88, sans_perte=False):
        """PIL -> texture WebP ; rend l'indice de texture."""
        f = io.BytesIO()
        im.save(f, 'WEBP', quality=qualite, method=6, lossless=sans_perte, exact=True)
        self.ext.add('EXT_texture_webp')
        self.j.setdefault('images', []).append(dict(bufferView=self.vue(f.getvalue()), mimeType='image/webp'))
        self.j.setdefault('samplers', [dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)])
        self.j.setdefault('textures', []).append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(self.j['images']) - 1))))
        return len(self.j['textures']) - 1, len(f.getvalue())

    def matiere(self, **k):
        self.j['materials'].append(k)
        return len(self.j['materials']) - 1

    def primitive(self, mat, pos, nor, idx, uv=None, extra=None, cibles=None):
        a = dict(POSITION=self.acc(pos.astype('f4'), 34962, True), NORMAL=self.acc(nor.astype('f4'), 34962))
        if uv is not None:
            a['TEXCOORD_0'] = self.acc(uv.astype('f4'), 34962)
        for c, v in (extra or {}).items():
            a[c] = self.acc(v, 34962)
        p = dict(attributes=a, material=mat, mode=4,
                 indices=self.acc(idx.astype('u4' if len(pos) > 65535 else 'u2').ravel(), 34963))
        if cibles:
            p['targets'] = [dict(POSITION=self.acc(c.astype('f4'), 34962, True), NORMAL=self.acc(n.astype('f4'), 34962)) for c, n in cibles]
        return p

    def maillage(self, prims, **k):
        self.j['meshes'].append(dict(primitives=prims, **k))
        return len(self.j['meshes']) - 1

    def peau(self, os_, inverses):
        self.j.setdefault('skins', []).append(dict(joints=os_, inverseBindMatrices=self.acc(np.asarray(inverses, 'f4').reshape(-1, 16))))
        return len(self.j['skins']) - 1

    def noeud(self, parent=None, **k):
        self.j['nodes'].append(k)
        i = len(self.j['nodes']) - 1
        if parent is None:
            self.j['scenes'][0]['nodes'].append(i)
        else:
            self.j['nodes'][parent].setdefault('children', []).append(i)
        return i

    def anime(self, canaux, temps):
        """canaux : [(noeud, 'translation'|'rotation'|'scale'|'weights', valeurs)]"""
        if not canaux:
            return
        t = self.acc(np.asarray(temps, 'f4'), None, True)
        s, c = [], []
        for n, chemin, v in canaux:
            v = np.asarray(v, 'f4')
            s.append(dict(input=t, output=self.acc(v.ravel() if chemin == 'weights' else v), interpolation='LINEAR'))
            c.append(dict(sampler=len(s) - 1, target=dict(node=n, path=chemin)))
        self.j['animations'] = [dict(name='action', samplers=s, channels=c)]

    def ecrire(self, f):
        j = self.j
        if self.ext:
            j['extensionsUsed'] = sorted(self.ext)
            j['extensionsRequired'] = sorted(self.ext & {'EXT_texture_webp'})
        while len(self.b) % 4:
            self.b.append(0)
        j['buffers'][0]['byteLength'] = len(self.b)
        t = json.dumps(j, ensure_ascii=False, separators=(',', ':')).encode()
        t += b' ' * (-len(t) % 4)
        with open(f, 'wb') as s:
            s.write(struct.pack('<4sII', b'glTF', 2, 20 + len(t) + 8 + len(self.b)))
            s.write(struct.pack('<I4s', len(t), b'JSON') + t)
            s.write(struct.pack('<I4s', len(self.b), b'BIN\0') + bytes(self.b))


def vers_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= .0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - .055)


def en_image(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
