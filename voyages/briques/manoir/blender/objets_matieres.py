"""Matières procédurales des objets du manoir (aucune image, aucune UV sauf portraits).

Coordonnées « objet » : le grain du bois suit la forme, et deux copies liées sont identiques.
Chaque matière est créée une fois puis réutilisée (cache par nom).
"""
import bpy


def _nouvelle(nom):
    m = bpy.data.materials.get(nom)
    if m:
        return m, None, None
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    return m, nt, nt.nodes['Principled BSDF']


def _set(b, **k):
    for cle, v in k.items():
        b.inputs[cle.replace('_', ' ')].default_value = v


def _n(nt, type_, **k):
    n = nt.nodes.new(type_)
    for cle, v in k.items():
        setattr(n, cle, v)
    return n


def _coord(nt, echelle=(1, 1, 1)):
    tc = _n(nt, 'ShaderNodeTexCoord')
    mp = _n(nt, 'ShaderNodeMapping')
    mp.inputs['Scale'].default_value = echelle
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    return mp.outputs['Vector']


def _bruit(nt, vec, echelle, detail=4.0, rugo=0.55, distorsion=0.0):
    t = _n(nt, 'ShaderNodeTexNoise')
    t.inputs['Scale'].default_value = echelle
    t.inputs['Detail'].default_value = detail
    t.inputs['Roughness'].default_value = rugo
    t.inputs['Distortion'].default_value = distorsion
    nt.links.new(vec, t.inputs['Vector'])
    return t.outputs['Fac']


def _rampe(nt, src, points):
    r = _n(nt, 'ShaderNodeValToRGB')
    el = r.color_ramp.elements
    while len(el) < len(points):
        el.new(0.5)
    for e, (p, c) in zip(el, points):
        e.position = p
        e.color = (c[0], c[1], c[2], 1)
    nt.links.new(src, r.inputs['Fac'])
    return r.outputs['Color']


def _relief(nt, b, src, force, distance=0.004):
    bp = _n(nt, 'ShaderNodeBump')
    bp.inputs['Strength'].default_value = force
    bp.inputs['Distance'].default_value = distance
    nt.links.new(src, bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])


try:
    import matieres as HALL          # les matières de l'architecture (même bois, même laiton)
except Exception:                    # module absent ou en chantier : matières de secours ci-dessous
    HALL = None


def _du_hall(nom, fabrique):
    m = bpy.data.materials.get(nom)
    if m:
        return m
    if HALL is None:
        return None
    try:
        return fabrique(nom)
    except Exception:
        return None


def bois(ton='acajou', axe='x'):
    """Bois verni ; `axe` = direction du fil (matières de secours seulement pour l'axe z et le noir)."""
    if axe == 'x' and ton != 'noir':
        t = {'acajou': {}, 'noyer': dict(sombre=(.022, .008, .004), moyen=(.075, .026, .012), clair=(.17, .066, .028)),
             'miel': dict(sombre=(.075, .024, .008), moyen=(.23, .085, .025), clair=(.45, .20, .065))}[ton]
        m = _du_hall('o_hall_bois_' + ton, lambda n: HALL.bois(n, coord='objet', vernis=.35, rug=.38, **t))
        if m:
            return m
    nom = 'o_bois_%s_%s' % (ton, axe)
    m, nt, b = _nouvelle(nom)
    if nt is None:
        return m
    teintes = {
        'acajou': ((0.055, 0.010, 0.004), (0.155, 0.033, 0.010), (0.27, 0.072, 0.020)),
        'noyer': ((0.030, 0.012, 0.005), (0.080, 0.032, 0.012), (0.16, 0.070, 0.027)),
        'miel': ((0.12, 0.040, 0.009), (0.27, 0.105, 0.026), (0.42, 0.19, 0.055)),
        'noir': ((0.010, 0.006, 0.004), (0.028, 0.014, 0.008), (0.055, 0.028, 0.015)),
    }[ton]
    ech = {'x': (1.2, 14, 14), 'y': (14, 1.2, 14), 'z': (14, 14, 1.2)}[axe]
    v = _coord(nt, ech)
    f = _bruit(nt, v, 1.6, 6, 0.62, 0.9)
    col = _rampe(nt, f, ((0.34, teintes[0]), (0.5, teintes[1]), (0.68, teintes[2])))
    nt.links.new(col, b.inputs['Base Color'])
    _set(b, Roughness=0.34, Coat_Weight=0.35, Coat_Roughness=0.16)
    _relief(nt, b, f, 0.25, 0.003)
    return m


def metal(nom='laiton', rugo=0.27):
    if nom in ('laiton', 'vieilor'):
        t = {} if nom == 'laiton' else dict(clair=(.72, .43, .12), patine=(.13, .065, .020))
        m = _du_hall('o_hall_' + nom, lambda n: HALL.laiton(n, coord='objet', rug=rugo, **t))
        if m:
            return m
    cle = 'o_metal_%s' % nom
    m, nt, b = _nouvelle(cle)
    if nt is None:
        return m
    c = {'laiton': ((0.42, 0.22, 0.045), (0.86, 0.57, 0.17)),
         'or': ((0.38, 0.20, 0.040), (0.92, 0.62, 0.19)),
         'vieilor': ((0.16, 0.085, 0.020), (0.66, 0.42, 0.11)),
         'fer': ((0.020, 0.016, 0.012), (0.09, 0.07, 0.05))}[nom]
    v = _coord(nt)
    f = _bruit(nt, v, 11, 5, 0.6)
    nt.links.new(_rampe(nt, f, ((0.38, c[0]), (0.62, c[1]))), b.inputs['Base Color'])
    _set(b, Metallic=1.0, Roughness=rugo)
    _relief(nt, b, _bruit(nt, v, 70, 2), 0.12, 0.002)
    return m


def velours(nom='rouge'):
    m, nt, b = _nouvelle('o_velours_' + nom)
    if nt is None:
        return m
    c = {'rouge': ((0.17, 0.006, 0.008), (0.40, 0.025, 0.020)),
         'vert': ((0.005, 0.045, 0.030), (0.015, 0.11, 0.07))}[nom]
    v = _coord(nt)
    nt.links.new(_rampe(nt, _bruit(nt, v, 7, 5), ((0.35, c[0]), (0.65, c[1]))), b.inputs['Base Color'])
    _set(b, Roughness=0.82, Sheen_Weight=0.55, Sheen_Roughness=0.35,
         Sheen_Tint=(1.0, 0.28, 0.20, 1), Specular_IOR_Level=0.2)
    _relief(nt, b, _bruit(nt, v, 260, 2), 0.25, 0.002)
    return m


def uni(nom, couleur, rugo=0.5, metal_=0.0, grain=0.0, ech=40.0, **k):
    m, nt, b = _nouvelle('o_' + nom)
    if nt is None:
        return m
    v = _coord(nt)
    f = _bruit(nt, v, ech, 4)
    sombre = tuple(x * 0.6 for x in couleur)
    nt.links.new(_rampe(nt, f, ((0.3, sombre), (0.68, couleur))), b.inputs['Base Color'])
    _set(b, Roughness=rugo, Metallic=metal_, **k)
    if grain:
        _relief(nt, b, f, grain)
    return m


def peint(nom, rugo=0.5, grain=0.3, ech=90.0, vernis=0.15):
    """Couleur lue dans l'attribut de sommets « col » (crocodile, papillon, ammonite…)."""
    m, nt, b = _nouvelle('o_peint_' + nom)
    if nt is None:
        return m
    a = _n(nt, 'ShaderNodeAttribute', attribute_name='col')
    v = _coord(nt)
    f = _bruit(nt, v, ech, 4)
    mult = _n(nt, 'ShaderNodeVectorMath', operation='MULTIPLY')
    nt.links.new(a.outputs['Color'], mult.inputs[0])
    nt.links.new(_rampe(nt, f, ((0.3, (0.62, 0.62, 0.62)), (0.7, (1.25, 1.22, 1.15)))), mult.inputs[1])
    nt.links.new(mult.outputs[0], b.inputs['Base Color'])
    _set(b, Roughness=rugo, Coat_Weight=vernis, Coat_Roughness=0.25)
    if grain:
        _relief(nt, b, f, grain)
    return m


def verre(nom='verre', teinte=(0.93, 0.97, 0.96)):
    """Verre mince : transparent de face, reflets en rasance ; ne bouche pas la lumière."""
    m, nt, b = _nouvelle('o_' + nom)
    if nt is None:
        return m
    nt.nodes.remove(b)
    sortie = nt.nodes['Material Output']
    tr = _n(nt, 'ShaderNodeBsdfTransparent')
    tr.inputs['Color'].default_value = (*teinte, 1)
    gl = _n(nt, 'ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = 0.03
    lw = _n(nt, 'ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.22
    mix = _n(nt, 'ShaderNodeMixShader')
    doux = _n(nt, 'ShaderNodeMath', operation='MULTIPLY')
    doux.inputs[1].default_value = 0.55
    nt.links.new(lw.outputs['Fresnel'], doux.inputs[0])
    nt.links.new(doux.outputs[0], mix.inputs['Fac'])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(gl.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], sortie.inputs['Surface'])
    return m


def emissif(nom, couleur, force, base=None, rugo=0.5):
    m, nt, b = _nouvelle('o_' + nom)
    if nt is None:
        return m
    _set(b, Base_Color=(*(base or couleur), 1), Roughness=rugo,
         Emission_Color=(*couleur, 1), Emission_Strength=force)
    return m


def abatjour():
    """Tissu plissé allumé de l'intérieur : plus vif au ventre et en bas qu'au col."""
    m, nt, b = _nouvelle('o_abatjour')
    if nt is None:
        return m
    a = _n(nt, 'ShaderNodeAttribute', attribute_name='col')
    sombre = _n(nt, 'ShaderNodeVectorMath', operation='SCALE')
    sombre.inputs['Scale'].default_value = 0.4
    nt.links.new(a.outputs['Color'], sombre.inputs[0])
    nt.links.new(sombre.outputs[0], b.inputs['Base Color'])
    nt.links.new(a.outputs['Color'], b.inputs['Emission Color'])
    _set(b, Roughness=0.7, Specular_IOR_Level=0.2)
    _relief(nt, b, _bruit(nt, _coord(nt), 120, 3), 0.25)
    # la soie laisse voir l'ampoule : plus vive vue de face, trame visible
    lw = _n(nt, 'ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.5
    face = _n(nt, 'ShaderNodeMapRange')
    face.inputs['To Min'].default_value = 1.75
    face.inputs['To Max'].default_value = 0.35
    nt.links.new(lw.outputs['Facing'], face.inputs['Value'])
    trame = _n(nt, 'ShaderNodeMapRange')
    trame.inputs['From Min'].default_value = 0.3
    trame.inputs['From Max'].default_value = 0.7
    trame.inputs['To Min'].default_value = 0.7
    trame.inputs['To Max'].default_value = 1.25
    nt.links.new(_bruit(nt, _coord(nt), 55, 5, 0.7), trame.inputs['Value'])
    force = _n(nt, 'ShaderNodeMath', operation='MULTIPLY')
    nt.links.new(face.outputs['Result'], force.inputs[0])
    nt.links.new(trame.outputs['Result'], force.inputs[1])
    nt.links.new(force.outputs[0], b.inputs['Emission Strength'])
    tl = _n(nt, 'ShaderNodeBsdfTranslucent')
    nt.links.new(a.outputs['Color'], tl.inputs['Color'])
    add = _n(nt, 'ShaderNodeMixShader')
    add.inputs['Fac'].default_value = 0.3
    nt.links.new(b.outputs['BSDF'], add.inputs[1])
    nt.links.new(tl.outputs['BSDF'], add.inputs[2])
    nt.links.new(add.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def cire():
    m, nt, b = _nouvelle('o_cire')
    if nt is None:
        return m
    a = _n(nt, 'ShaderNodeAttribute', attribute_name='col')
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    e = _n(nt, 'ShaderNodeAttribute', attribute_name='lueur')
    em = _n(nt, 'ShaderNodeVectorMath', operation='SCALE')
    nt.links.new(a.outputs['Color'], em.inputs[0])
    nt.links.new(e.outputs['Fac'], em.inputs['Scale'])
    nt.links.new(em.outputs[0], b.inputs['Emission Color'])
    _set(b, Roughness=0.36, Emission_Strength=1.0, Subsurface_Weight=1.0, Subsurface_Scale=0.018,
         Subsurface_Radius=(1.0, 0.55, 0.28), IOR=1.42, Specular_IOR_Level=0.5, Coat_Weight=0.2, Coat_Roughness=0.2)
    _relief(nt, b, _bruit(nt, _coord(nt), 90, 3), 0.18, 0.002)
    return m


def image(chemin):
    """Toile d'un portrait (UV). Vernis discret."""
    nom = 'o_toile_' + bpy.path.basename(chemin)
    m, nt, b = _nouvelle(nom)
    if nt is None:
        return m
    t = _n(nt, 'ShaderNodeTexImage')
    t.image = bpy.data.images.load(chemin, check_existing=True)
    t.extension = 'EXTEND'
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    _set(b, Roughness=0.38, Specular_IOR_Level=0.35)
    _relief(nt, b, _bruit(nt, _coord(nt), 220, 2), 0.18, 0.002)
    return m
