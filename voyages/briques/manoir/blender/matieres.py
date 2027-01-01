"""Matières de l'architecture (Cycles, tout en programme). Lisent les attributs posés par forge.py : loc, teinte, arete.
Hors forge (objets ordinaires) : coord='objet' emploie les coordonnées de l'objet, fil selon X."""
import bpy

class N:
    """Petit langage de nœuds : n('ShaderNode…', entree=valeur ou prise, _propriete=valeur)."""
    def __init__(s, nom):
        m = bpy.data.materials.new(nom); m.use_nodes = True; s.m, s.t = m, m.node_tree
        s.bsdf = s.t.nodes['Principled BSDF']; s.sortie = s.t.nodes['Material Output']
    def __call__(s, type, sortie=0, **k):
        n = s.t.nodes.new('ShaderNode' + type)
        for a, v in k.items():
            if a[0] == '_': setattr(n, a[1:], v)
        for a, v in k.items():
            if a[0] == '_': continue
            e = n.inputs[int(a[1:])] if a[0] == 'i' and a[1:].isdigit() else n.inputs[a.replace('_', ' ')]
            s.pose(e, v)
        return n.outputs[sortie]
    def pose(s, e, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, e)
        elif hasattr(v, '__len__') and len(v) == 3 and e.type == 'RGBA': e.default_value = (*v, 1)
        else: e.default_value = v
    def p(s, **k):
        for a, v in k.items(): s.pose(s.bsdf.inputs[a.replace('_', ' ')], v)
    # raccourcis
    def math(s, op, a, b=0., c=0., borne=False):
        n = s.t.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = borne
        for i, v in enumerate((a, b, c)): s.pose(n.inputs[i], v)
        return n.outputs[0]
    def fois(s, v, e): return s('VectorMath', _operation='MULTIPLY', i0=v, i1=e)
    def bruit(s, v, echelle=1., detail=4., rug=.55, tordu=0.): return s('TexNoise', Vector=v, Scale=echelle, Detail=detail, Roughness=rug, Distortion=tordu)
    def rampe(s, f, *pts, lin=True):
        n = s.t.nodes.new('ShaderNodeValToRGB'); r = n.color_ramp; r.interpolation = 'LINEAR' if lin else 'EASE'
        while len(r.elements) < len(pts): r.elements.new(.5)
        for e, (x, c) in zip(r.elements, pts): e.position = x; e.color = (c, c, c, 1) if not hasattr(c, '__len__') else (*c, 1)
        s.pose(n.inputs[0], f); return n.outputs[0]
    def mele(s, f, a, b, mode='MIX'):
        n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode; n.clamp_result = False
        s.pose(n.inputs[0], f); s.pose(n.inputs[6], a); s.pose(n.inputs[7], b); return n.outputs[2]
    def attr(s, nom, sortie=2): return s('Attribute', sortie, _attribute_name=nom)
    def relief(s, h, force=.3, dist=.01, normale=None):
        k = dict(Strength=force, Distance=dist, Height=h)
        if normale is not None: k['Normal'] = normale
        return s('Bump', **k)
    def loc(s, coord): return s('TexCoord', 3) if coord == 'objet' else s.attr('loc', 1)

def bois(nom='bois', sombre=(.030, .011, .006), moyen=(.088, .034, .016), clair=(.225, .098, .042), rug=.42, vernis=.25, coord='loc', usure=.55):
    n = N(nom); L = n.loc(coord); t = n.attr('teinte')
    gros = n.bruit(n.fois(L, (.55, 5, 5)), 1., 3., .5, .6)
    cernes = n('TexWave', Vector=n('VectorMath', _operation='ADD', i0=n.fois(L, (.5, 9, 9)), i1=n.fois(n('TexNoise', 1, Vector=n.fois(L, (.7, 2, 2)), Scale=1.), (3, 3, 3))),
               _bands_direction='Y', Scale=1.1, Distortion=1.5, Detail=2.)
    fil = n.bruit(n.fois(L, (2.4, 75, 75)), 1., 3., .6)
    v = n.math('ADD', n.math('MULTIPLY', gros, .5), n.math('ADD', n.math('MULTIPLY', cernes, .22), n.math('MULTIPLY', fil, .38)))
    v = n.math('ADD', v, n.math('MULTIPLY', n.math('SUBTRACT', t, .5), .30))
    c = n.rampe(v, (.22, sombre), (.50, moyen), (.84, clair))
    a = n.math('MULTIPLY', n.attr('arete'), n.rampe(n.bruit(L, 9., 3.), (.38, 0), (.62, 1)))
    c = n.mele(n.math('MULTIPLY', a, usure), c, tuple(min(1, x * 1.55 + .01) for x in clair))
    # noircissure dans les creux larges
    c = n.mele(n.rampe(n.bruit(L, 2.3, 4.), (.34, .55), (.55, 0)), c, sombre)
    n.p(Base_Color=c, Roughness=n.math('ADD', rug - .12, n.math('MULTIPLY', fil, .3)), Coat_Weight=vernis, Coat_Roughness=.28,
        Normal=n.relief(n.math('ADD', n.math('MULTIPLY', fil, .55), n.math('MULTIPLY', cernes, .45)), .42, .006))
    return n.m

def pierre(nom='pierre', a=(.108, .116, .104), b=(.215, .200, .155), c=(.062, .084, .084), chaud=(.185, .158, .122), coord='loc', rug=.86):
    n = N(nom); L = n.loc(coord); t = n.attr('teinte')
    base = n.rampe(t, (0, c), (.22, a), (.45, tuple(x * .72 for x in chaud)), (.68, b), (.86, chaud), (1, a))
    gros = n.bruit(L, 5., 5., .62); fin = n.bruit(L, 42., 4., .65)
    col = n.mele(.85, base, n.rampe(gros, (.28, .38), (.7, 1.45)), 'MULTIPLY')
    ou = n('TexCoord', 3); tache = n.math('MULTIPLY', n.rampe(n.bruit(ou, .34, 3.), (.46, 0), (.66, 1)), n.rampe(n.bruit(ou, 5.5, 6., .7), (.40, 0), (.60, 1)))   # la mousse court d'une pierre à l'autre
    col = n.mele(n.math('MULTIPLY', tache, .75), col, (.042, .070, .030)); col = n.mele(n.rampe(n.bruit(ou, .9, 4.), (.42, .5), (.62, 0)), col, n.mele(1., col, (.62, .58, .55), 'MULTIPLY'))   # et la suie
    col = n.mele(n.math('MULTIPLY', n.attr('arete'), .3), col, (.33, .31, .24))
    trous = n.rampe(n('TexVoronoi', Vector=L, Scale=26.), (.08, 0), (.3, 1))
    h = n.math('ADD', n.math('MULTIPLY', gros, .9), n.math('ADD', n.math('MULTIPLY', fin, .28), n.math('MULTIPLY', trous, .22)))
    n.p(Base_Color=col, Roughness=rug, Normal=n.relief(h, .75, .022)); n.p(Specular_IOR_Level=.35)
    return n.m

def mortier(nom='mortier'):
    n = N(nom); L = n.attr('loc', 1); g = n.bruit(L, 12., 5., .7)
    n.p(Base_Color=n.rampe(g, (.3, (.03, .032, .028)), (.7, (.085, .083, .068))), Roughness=.95, Normal=n.relief(g, .6, .02)); return n.m

def carreau(nom, a, b, veine, rug=.2):
    """Marbre usé et luisant ; la teinte penche d'une dalle à l'autre."""
    n = N(nom); L = n.attr('loc', 1); t = n.attr('teinte')
    nu = n.bruit(L, 2.6, 6., .6, 1.2); col = n.rampe(n.math('ADD', nu, n.math('MULTIPLY', n.math('SUBTRACT', t, .5), .45)), (.25, a), (.75, b))
    v = n('TexVoronoi', _feature='DISTANCE_TO_EDGE', Vector=n('VectorMath', _operation='ADD', i0=n.fois(L, (1, 1, .2)), i1=n.fois(n('TexNoise', 1, Vector=L, Scale=3.5, Detail=4.), (.55, .55, 0))), Scale=2.1)
    fis = n.rampe(v, (0, 1), (.022, 0)); fis = n.math('MULTIPLY', fis, n.rampe(n.bruit(L, 1.1), (.42, 0), (.62, 1)))
    col = n.mele(n.math('MULTIPLY', fis, .6), col, veine)
    use = n.rampe(n.bruit(L, 3.1, 5., .68), (.36, 0), (.7, 1))
    col = n.mele(n.math('MULTIPLY', n.attr('arete'), .5), col, tuple(x * .45 for x in a))
    n.p(Base_Color=col, Roughness=n.math('ADD', rug - .05, n.math('MULTIPLY', use, .26)), Specular_IOR_Level=.62,
        Normal=n.relief(n.math('SUBTRACT', n.bruit(L, 6., 5., .6), n.math('MULTIPLY', fis, .7)), .16, .008))
    return n.m

def laiton(nom='laiton', clair=(.80, .47, .15), patine=(.16, .075, .022), coord='loc', rug=.26):
    n = N(nom); L = n.loc(coord); g = n.bruit(L, 9., 5., .66); q = n.rampe(g, (.36, 1), (.62, 0))
    q = n.math('MULTIPLY', q, n.math('SUBTRACT', 1., n.math('MULTIPLY', n.attr('arete'), .8)))
    n.p(Base_Color=n.mele(n.math('MULTIPLY', q, .8), clair, patine), Metallic=1., Roughness=n.math('ADD', rug, n.math('MULTIPLY', q, .28)), Normal=n.relief(g, .12, .006)); return n.m

def simple(nom, col, rug=.6, **k):
    n = N(nom); n.p(Base_Color=col, Roughness=rug, **k); return n.m

def peinte(nom, col, dessous=(.14, .075, .04)):
    """Peinture ancienne écaillée sur bois."""
    n = N(nom); L = n.attr('loc', 1); fil = n.bruit(n.fois(L, (2, 45, 45)), 1., 3., .6); g = n.bruit(n.fois(L, (2.5, 9, 9)), 1., 6., .7)
    use = n.math('MAXIMUM', n.rampe(g, (.60, 0), (.66, .9)), n.math('MULTIPLY', n.attr('arete'), n.rampe(g, (.42, 0), (.55, .9))))
    c = n.mele(use, n.mele(.6, col, n.rampe(fil, (.2, .55), (.8, 1.35)), 'MULTIPLY'), dessous)
    n.p(Base_Color=c, Roughness=.55, Normal=n.relief(n.math('SUBTRACT', n.math('MULTIPLY', fil, .5), use), .35, .006)); return n.m

def lueur(nom, col, force):
    n = N(nom); n.p(Base_Color=(0, 0, 0), Emission_Color=col, Emission_Strength=force, Roughness=.5); return n.m

def vitre_nuit(nom='vitre_nuit', force=2.2):
    """Petits losanges plombés sur une nuit claire, bleu pétrole ; étoiles nettes, aucune lune."""
    n = N(nom); L = n.attr('loc', 1); x = n('SeparateXYZ', 0, Vector=L); y = n('SeparateXYZ', 1, Vector=L)
    u = n.math('MULTIPLY', n.math('ADD', x, n.math('MULTIPLY', y, .62)), 5.2); w = n.math('MULTIPLY', n.math('SUBTRACT', x, n.math('MULTIPLY', y, .62)), 5.2)
    fu, fw = (n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', q), .5)) for q in (u, w))
    plomb = n.rampe(n.math('MAXIMUM', fu, fw), (.440, 1), (.462, 0))
    cel = n('CombineXYZ', X=n.math('FLOOR', u), Y=n.math('FLOOR', w)); al = n('TexWhiteNoise', 0, Vector=cel)
    nue = n.bruit(L, 1.1, 5., .6, .6)
    ciel = n.rampe(nue, (.25, (.004, .022, .070)), (.52, (.010, .070, .175)), (.8, (.035, .175, .33)))
    c = n.mele(.8, ciel, n.rampe(al, (0, .45), (1, 1.5)), 'MULTIPLY')
    et = n.math('MULTIPLY', n.rampe(n('TexVoronoi', Vector=L, Scale=5.5), (.030, 1), (.085, 0)), n.rampe(n('TexWhiteNoise', 0, Vector=n('TexVoronoi', 2, Vector=L, Scale=5.5)), (.45, 0), (.95, 1))); c = n.mele(et, c, (1.9, 2.3, 2.6), 'ADD')   # quelques étoiles
    f = n.math('MULTIPLY', plomb, force); lp = n('LightPath', 0)
    n.p(Base_Color=(.01, .012, .014), Metallic=0., Roughness=n.math('ADD', .10, n.math('MULTIPLY', al, .25)), Emission_Color=c, Emission_Strength=f)
    return n.m

def vitre_claire(nom='vitre_claire'):
    """La même résille de plomb, mais l'on voit au travers : la nuit peinte est dehors."""
    n = N(nom); L = n.attr('loc', 1); x = n('SeparateXYZ', 0, Vector=L); y = n('SeparateXYZ', 1, Vector=L)
    u = n.math('MULTIPLY', n.math('ADD', x, n.math('MULTIPLY', y, .62)), 3.1); w = n.math('MULTIPLY', n.math('SUBTRACT', x, n.math('MULTIPLY', y, .62)), 3.1)
    fu, fw = (n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', q), .5)) for q in (u, w)); verre = n.rampe(n.math('MAXIMUM', fu, fw), (.462, 1), (.476, 0))
    al = n('TexWhiteNoise', 0, Vector=n('CombineXYZ', X=n.math('FLOOR', u), Y=n.math('FLOOR', w)))
    n.p(Base_Color=(.05, .05, .045), Metallic=.7, Roughness=.55); g = n('BsdfGlossy', Color=(.9, .95, 1.), Roughness=.05, Normal=n.relief(n.bruit(L, 7., 2.), .12, .01)); t = n('BsdfTransparent', Color=n.rampe(al, (0, (.66, .80, .84)), (1, (.95, .98, .97)))); f = n.math('ADD', .035, n.math('MULTIPLY', n.math('POWER', n('LayerWeight', 1, Blend=.5), 3.), .6))
    n.t.links.new(n('MixShader', i0=verre, i1=n.bsdf.outputs[0], i2=n('MixShader', i0=f, i1=t, i2=g)), n.sortie.inputs[0]); return n.m

def ciel(nom, chemin, force=5.):
    """Peinture du dehors : n'éclaire pas, se voit seulement."""
    n = N(nom); im = bpy.data.images.load(chemin, check_existing=True); t = n('TexImage', _image=im, _extension='EXTEND', Vector=n('TexCoord', 2)); n.t.links.new(n('Emission', Color=t, Strength=force), n.sortie.inputs[0]); return n.m

def vitrail(nom='vitrail', force=.8):
    """Vitrail rond : chaque verre a sa couleur (attribut teinte)."""
    n = N(nom); L = n.attr('loc', 1); c = n.rampe(n.attr('teinte'), (0, (.80, .25, .02)), (.34, (.95, .48, .08)), (.36, (.03, .26, .38)), (.50, (.05, .36, .30)), (.52, (1., .55, .12)), (1, (.78, .18, .025)))
    c = n.mele(.7, c, n.rampe(n.bruit(L, 7., 3.), (.25, .45), (.75, 1.4)), 'MULTIPLY')
    n.p(Base_Color=c, Roughness=.18, Emission_Color=c, Emission_Strength=force, Normal=n.relief(n.bruit(L, 20.), .25, .01)); return n.m

def toile(nom='toile'):
    """Peinture sombre d'attente (les portraits viennent des images)."""
    n = N(nom); L = n.attr('loc', 1); g = n.bruit(L, 2.2, 5., .6, .8)
    n.p(Base_Color=n.rampe(g, (.3, (.012, .016, .014)), (.55, (.06, .05, .03)), (.75, (.19, .12, .055))), Roughness=.35, Coat_Weight=.4); return n.m

def image(nom, chemin, rug=.38):
    n = N(nom); im = bpy.data.images.load(chemin, check_existing=True); t = n('TexImage', _image=im, Vector=n('TexCoord', 2))
    n.p(Base_Color=t, Roughness=rug, Coat_Weight=.35, Coat_Roughness=.2); return n.m

def cire(nom='cire', force=.55):
    """Cire chaude, translucide : plus lumineuse vers la mèche (loc.x = hauteur normalisée par la pièce)."""
    n = N(nom); g = n.attr('teinte')
    n.p(Base_Color=(.86, .70, .46), Roughness=.45, Subsurface_Weight=.0, Emission_Color=(1., .47, .13), Emission_Strength=n.math('MULTIPLY', n.math('POWER', g, 2.2), force * 3)); return n.m

def toutes():
    M = dict(bois=bois(), bois_clair=bois('bois_clair', (.048, .018, .009), (.130, .050, .022), (.30, .135, .058), .38, .35),
             planche=bois('planche', (.030, .011, .007), (.095, .032, .017), (.20, .078, .036), .55, .05),
             plafond=bois('plafond', (.028, .012, .008), (.085, .033, .019), (.17, .075, .038), .6, .0),
             pourpre=bois('pourpre', (.035, .004, .007), (.115, .013, .018), (.21, .034, .034), .45, .2), pierre=pierre(),
             taille=pierre('taille', (.19, .18, .14), (.33, .30, .22), (.15, .155, .13)), enduit=pierre('enduit', (.045, .065, .062), (.065, .085, .075), (.035, .055, .058)), mortier=mortier(),
             clair=carreau('clair', (.40, .29, .175), (.66, .52, .35), (.14, .075, .035)), sombre=carreau('sombre', (.026, .021, .025), (.075, .055, .058), (.20, .14, .10), .18),
             joint=simple('joint', (.018, .014, .012), .9), laiton=laiton(), fer=simple('fer', (.035, .03, .028), .5, Metallic=.8), vert=peinte('vert', (.030, .085, .062)), bleu=peinte('bleu', (.030, .070, .125)),
             ocre=peinte('ocre', (.36, .17, .035)), vitre=vitre_nuit(), vitrail=vitrail(), toile=toile(), cire=cire(), braise=lueur('braise', (1., .50, .10), 5.),
             feuille=simple('feuille', (.045, .11, .028), .45), velours=simple('velours', (.20, .008, .014), .8, Sheen_Weight=1., Sheen_Tint=(.9, .2, .2)), corde=simple('corde', (.35, .24, .12), .9))
    M['tapis'] = tapis(); M['faisceau'] = faisceau(); M['puits'] = simple('puits', (.02, .015, .01), .8); M['fond_dore'] = lueur('fond_dore', (1., .38, .05), 5.)
    M['vitre_claire'] = vitre_claire(); M['miroir'] = simple('miroir', (.92, .90, .84), .035, Metallic=1.); M['soie'] = simple('soie', (.60, .64, .68), .5); M['laine'] = simple('laine', (.42, .030, .028), .95, Sheen_Weight=.6)
    M['coussin'] = simple('coussin', (.17, .010, .012), .85, Sheen_Weight=.15, Sheen_Tint=(.8, .2, .15)); M['velours_bleu'] = simple('velours_bleu', (.018, .060, .13), .8, Sheen_Weight=.25, Sheen_Tint=(.3, .6, .9)); M['ruban'] = simple('ruban', (.38, .018, .030), .38, Sheen_Weight=.5)
    M['cadre'] = laiton('cadre', (.62, .34, .095), (.12, .05, .018), rug=.36)
    return M

def faisceau(nom='faisceau', force=.008):
    """Lame de lumière : transparente, un souffle d'émission qui s'éteint avec la distance."""
    n = N(nom); g = n.attr('teinte'); v = n.math('SUBTRACT', 1., g)
    e = n('Emission', Color=(.20, .58, 1.), Strength=n.math('MULTIPLY', n.math('POWER', v, 1.6), force)); n.t.links.new(n('AddShader', i0=n('BsdfTransparent'), i1=e), n.sortie.inputs[0]); return n.m

def tapis(nom='tapis'):
    """Tapis rond tissé : loc = (rayon, angle). Bandes, festons, rosace."""
    n = N(nom); L = n.attr('loc', 1); r_, a = n('SeparateXYZ', 0, Vector=L), n('SeparateXYZ', 1, Vector=L); S = lambda x: n.math('SINE', x)
    fest = n.math('ADD', r_, n.math('MULTIPLY', S(n.math('MULTIPLY', a, 24.)), .030)); ros = n.math('ADD', r_, n.math('MULTIPLY', S(n.math('MULTIPLY', a, 8.)), .10))
    R, N_, O, B, I = (.20, .012, .016), (.018, .016, .030), (.42, .22, .055), (.020, .060, .085), (.46, .36, .22)
    dur = lambda f, *p: (lambda o: o)(n.rampe(f, *p)); c1 = n.rampe(n.math('DIVIDE', ros, 1.72), (0, O), (.07, N_), (.10, R), (.26, I), (.285, B), (.42, O), (.44, R)); c2 = n.rampe(n.math('DIVIDE', fest, 1.72), (.60, O), (.63, N_), (.72, I), (.74, R), (.86, O), (.88, B), (.95, N_))
    for s_ in (c1, c2): s_.node.color_ramp.interpolation = 'CONSTANT'
    c = n.mele(n.rampe(n.math('DIVIDE', r_, 1.72), (.57, 0), (.58, 1)), c1, c2); g = n.bruit(L, 90., 3., .7); c = n.mele(.7, c, n.rampe(g, (.25, .55), (.75, 1.35)), 'MULTIPLY')
    fils = n.math('ADD', S(n.math('MULTIPLY', r_, 420.)), S(n.math('MULTIPLY', a, 420.))); n.p(Base_Color=c, Roughness=.95, Sheen_Weight=.5, Normal=n.relief(n.math('ADD', fils, g), .4, .004)); return n.m

def verre_mince(nom='verre_mince'):
    """Coque de verre sans réfraction : des reflets, pas de caustiques."""
    n = N(nom); g = n('BsdfGlossy', Color=(.9, .95, 1.), Roughness=.03); t = n('BsdfTransparent', Color=(.96, .97, .97)); f = n.math('MULTIPLY', n.math('POWER', n('LayerWeight', 1, Blend=.5), 3.), .55)
    n.t.links.new(n('MixShader', i0=f, i1=t, i2=g), n.sortie.inputs[0]); return n.m

def argile():
    """Étape (i) : tout en argile, sauf ce qui éclaire."""
    g = simple('argile', (.34, .33, .31), .75); M = toutes(); return {k: (m if k in ('vitre', 'vitrail', 'cire', 'braise', 'fond_dore', 'faisceau') else g) for k, m in M.items()}
