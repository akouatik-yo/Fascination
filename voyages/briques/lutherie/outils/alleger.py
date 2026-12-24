"""L'Orchestre impossible : allège les formes de lu-modeles.js (à lancer après modeler.py ; sans effet double).
   python3 outils/alleger.py          (numpy, scipy, fast_simplification : outils de fabrication seulement)
   Les arêtes les moins utiles s'effacent ; normales, occlusion et sens du bois sont repris de la forme fine, le relief se voit donc encore.
   `arbreOmbre` : une silhouette grossière, qui ne sert qu'à l'ombre portée."""
import json, base64, pathlib, numpy as np, fast_simplification as fs
from scipy.spatial import cKDTree
F = pathlib.Path(__file__).resolve().parent.parent / 'lu-modeles.js'; s = F.read_text(); a = s.index('LU.modeles = ') + 13; b = s.rindex(';'); J = json.loads(s[a:b])
CIBLES = dict(arbre=36000, mousse=8000, paume=3400, phalange=560, bout=900)
de = lambda t, k: np.frombuffer(base64.b64decode(t), dtype=k); b64 = lambda x: base64.b64encode(np.ascontiguousarray(x).tobytes()).decode()
def ouvrir(m):
    V = de(m['p'], '<u2').reshape(-1, 3) * np.array(m['pas']) + np.array(m['lo']); o = de(m['o'], '<i2').reshape(-1, 2) / 32767; z = 1 - np.abs(o).sum(1); N = np.column_stack([o, z]); q = z < 0
    N[q, 0], N[q, 1] = (1 - np.abs(o[q, 1])) * np.where(o[q, 0] >= 0, 1, -1), (1 - np.abs(o[q, 0])) * np.where(o[q, 1] >= 0, 1, -1)
    return V, N / np.linalg.norm(N, axis=1)[:, None], de(m['i'], '<u2' if m['n'] < 65536 else '<u4').reshape(-1, 3)
def alleger(m, cible, nu=False, agg=3):
    V, N, T = ouvrir(m)
    # les sommets dédoublés (frontières entre deux brins) sont d'abord recousus, sinon la simplification y ouvre des trous
    _, un, inv = np.unique(np.round((V - V.min(0)) / 2e-5).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); W, Tw = V[un], inv[T]; Tw = Tw[(Tw[:, 0] != Tw[:, 1]) & (Tw[:, 1] != Tw[:, 2]) & (Tw[:, 0] != Tw[:, 2])]
    V2, T2 = fs.simplify(W.astype('f4'), Tw.astype('i4'), target_count=cible, agg=agg); V2 = V2.astype(float); u, T2 = np.unique(T2, return_inverse=True); V2 = V2[u]; T2 = T2.reshape(-1, 3)
    _, j = cKDTree(V).query(V2, k=1)
    # normale de la forme fine, corrigée par celle de la face simplifiée quand elles se contredisent (branches qui se touchent)
    fn = np.cross(V2[T2[:, 1]] - V2[T2[:, 0]], V2[T2[:, 2]] - V2[T2[:, 0]]); G = np.zeros_like(V2); [np.add.at(G, T2[:, k], fn) for k in range(3)]; g = np.linalg.norm(G, axis=1); G /= g[:, None] + 1e-20
    n = N[j].copy(); faux = ((n * G).sum(1) < .35) & (g > 1e-12); n[faux] = G[faux]; n /= np.linalg.norm(n, axis=1)[:, None]
    src = j
    if 'c' in m and not nu:   # chaque triangle garde la langue d'un seul brin (son numéro est le quatrième octet de k) : on redédouble aux frontières
        brin = de(m['k'], 'u1').reshape(-1, 4)[:, 3].astype(np.int64); bt = np.sort(brin[j][T2], 1)[:, 1]; cle = T2.astype(np.int64) * 256 + bt[:, None]; u, inv = np.unique(cle, return_inverse=True); T2 = inv.reshape(T2.shape); vi, bi = u // 256, u % 256; src = np.zeros(len(u), int)
        for b in np.unique(bi): q = bi == b; I = np.flatnonzero(brin == b); src[q] = I[cKDTree(V[I]).query(V2[vi[q]])[1]]
        V2, n = V2[vi], n[vi]
    lo, hi = V2.min(0), V2.max(0); pas = (hi - lo) / 65535; pas[pas == 0] = 1; o = n[:, :2] / np.abs(n).sum(1)[:, None]; g = n[:, 2] < 0; o[g] = (1 - np.abs(o[g][:, ::-1])) * np.where(o[g] >= 0, 1, -1)
    r = {k: v for k, v in m.items() if k not in ('p', 'o', 'i', 'c', 'k', 'u')} if not nu else {}
    r.update(n=len(V2), t=len(T2), lo=[round(float(x), 6) for x in lo], pas=[float('%.6g' % x) for x in pas], p=b64(np.round((V2 - lo) / pas).astype('<u2')), o=b64(np.round(o * 32767).astype('<i2')), i=b64(T2.astype('<u2' if len(V2) < 65536 else '<u4')))
    for k, t, d in (('c', '<i2', 3), ('k', 'u1', 4)):
        if k in m and not nu: r[k] = b64(de(m[k], t).reshape(-1, d)[src])
    # trous : arêtes qui n'ont qu'une face, une fois les frontières recousues
    _, q = np.unique(np.round((V2 - lo) / 2e-5).astype(np.int64), axis=0, return_inverse=True); Q = q.ravel()[T2]; E = np.sort(np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]]), 1); print('   arêtes ouvertes', int((np.unique(E, axis=0, return_counts=True)[1] == 1).sum()), 'pour', len(T2), 'faces')
    return r
if 'arbreOmbre' not in J: J['arbreOmbre'] = alleger(J['arbre'], 6000, True, 8)
for k, c in CIBLES.items():
    if J[k]['t'] > c * 1.05: avant = J[k]['t']; J[k] = alleger(J[k], c); print(k, avant, '→', J[k]['t'])
F.write_text(s[:a] + json.dumps(J, separators=(',', ':')) + s[b:]); print(F.name, F.stat().st_size // 1024, 'Ko')
