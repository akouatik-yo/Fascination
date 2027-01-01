"""Merveilles mécaniques, lot 4 : tiroir-caisse, chat porte-bonheur, grosse manette, dirigeable, roue des saisons,
horloge à eau, bocaux de bonbons, serrure en étoile."""
import math
import random

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

import objets as O
import studio as S
import merveilles_meca_outils as X
from merveilles_outils import *
from merveilles_meca import _socle
from merveilles_meca3 import _vide, _noir, _ivoire, _velours, _oeil, _eclats, _jaillir, _f, _dent


def _verre(nom, teinte=(0.93, 0.97, 1.0), ior=1.05):
    return mat('verre_' + nom, teinte, 0.0, 0.0, Transmission_Weight=1.0, IOR=ior, Coat_Weight=1.0, Coat_Roughness=0.01)


def _lampe(par, couleur, force, pos, taille=0.02, nom='l'):
    L = bpy.data.lights.new(nom, 'POINT')
    L.energy, L.color, L.shadow_soft_size = force, couleur, taille
    lo = bpy.data.objects.new(nom, L)
    bpy.context.scene.collection.objects.link(lo)
    lo.parent, lo.location = par, pos
    lo.visible_camera = False
    return L


def _email_lum(nom, c, force=0.35):
    return mat('emaillum_' + nom, c, 0.10, 0.0, force, c, Coat_Weight=1.0, Coat_Roughness=0.03)


# ================================================================ le tiroir-caisse

def caisse():
    R = O._racine('caisse')
    z = _socle(R, 0.19, 0.03, 'noyer')
    cuivre = mat('laiton_repousse', (0.80, 0.46, 0.12), 0.24, 1.0)
    rouge = email('caisse_rouge', (0.24, 0.005, 0.02), 0.07)
    # bâti : socle à tiroir, clavier incliné, fronton
    boite(R, rouge, (0.270, 0.170, 0.012), (0, 0, z + 0.006), 0.004)
    for x in (-0.128, 0.128):
        boite(R, rouge, (0.016, 0.170, 0.066), (x, 0, z + 0.045), 0.004)
    boite(R, rouge, (0.260, 0.014, 0.066), (0, 0.078, z + 0.045), 0.003)
    boite(R, rouge, (0.280, 0.182, 0.016), (0, 0.002, z + 0.086), 0.005)
    tube(R, orpoli(), [(-0.142, -0.091, z + 0.090), (0.142, -0.091, z + 0.090)], 0.0045, 2, 10)
    zc = z + 0.094
    pente = math.radians(34)
    prof = [(-0.082, zc), (-0.082, zc + 0.022), (0.030, zc + 0.022 + 0.112 * math.tan(pente)), (0.075, zc + 0.022 + 0.112 * math.tan(pente)), (0.075, zc)]
    for x in (-0.125, 0.125):
        o = plaque(R, cuivre, [(y, h) for y, h in prof], 0.012, (x, 0, 0), (0, 0, math.pi / 2), 0.003)
        tube(R, orpoli(), [(x * 1.05, y, h) for y, h in prof + prof[:1]], 0.0040, 2, 8) if False else None
        for (y0, h0), (y1, h1) in zip(prof, prof[1:]):
            tube(R, orpoli(), [(x * 1.052, y0, h0), (x * 1.052, y1, h1)], 0.0040, 2, 8)
        rinceau(R, orpoli(), (x * 1.06, 0.020, zc + 0.032), 0.030, (0, 0, math.copysign(math.pi / 2, x)))
    nz = Vector((0, -math.sin(pente), math.cos(pente)))
    incl = _vide(R, (0, -0.026, zc + 0.060), 'clavier')
    incl.rotation_euler.x = pente
    boite(incl, fer(), (0.238, 0.130, 0.008), (0, 0, -0.006), 0.002)
    touches = []
    couleurs = [_ivoire(), email('touche_turq', (0.004, 0.25, 0.27)), email('touche_safran', (0.85, 0.35, 0.01)), email('touche_rouge', (0.45, 0.006, 0.02))]
    for j in range(4):
        for i in range(6):
            t_ = _vide(incl, (-0.090 + i * 0.036 + (j % 2) * 0.006, -0.046 + j * 0.031, 0.0), 'touche')
            tour(t_, laiton(), [(0.0035, 0), (0.0035, 0.018)], 10)
            tour(t_, orpoli(), [(0.001, 0.016), (0.0125, 0.017), (0.0135, 0.022), (0.011, 0.024)], 28)
            boule(t_, couleurs[j], 0.0108, (0, 0, 0.0232), (1, 1, 0.35), 24, 12)
            touches.append(t_)
    # fronton à fenêtre et drapeaux
    yf, hf = 0.052, zc + 0.022 + 0.112 * math.tan(pente)
    boite(R, cuivre, (0.250, 0.052, 0.066), (0, yf, hf + 0.033), 0.007)
    boite(R, _velours('vitrine', (0.008, 0.01, 0.07)), (0.180, 0.004, 0.044), (0, yf - 0.027, hf + 0.034), 0.002)
    tube(R, orpoli(), [(x, yf - 0.030, h) for x, h in ((-0.092, hf + 0.010), (0.092, hf + 0.010), (0.092, hf + 0.058), (-0.092, hf + 0.058), (-0.092, hf + 0.010))][:2], 0.0042, 2, 8)
    for a, b in (((0.092, 0.010), (0.092, 0.058)), ((0.092, 0.058), (-0.092, 0.058)), ((-0.092, 0.058), (-0.092, 0.010))):
        tube(R, orpoli(), [(a[0], yf - 0.030, hf + a[1]), (b[0], yf - 0.030, hf + b[1])], 0.0042, 2, 8)
    c = [(-0.125, 0)] + [(0.125 * math.cos(math.pi - math.pi * i / 20), 0.052 * math.sin(math.pi * i / 20)) for i in range(21)] + [(0.125, 0)]
    plaque(R, cuivre, c[1:-1], 0.040, (0, yf, hf + 0.066), ch=0.006)
    tube(R, orpoli(), [(x, yf - 0.022, hf + 0.066 + h) for x, h in c[1:-1]], 0.0052, 80, 10)
    rinceau(R, orpoli(), (0, yf - 0.026, hf + 0.088), 0.048)
    boule(R, orpoli(), 0.014, (0, yf, hf + 0.130), seg=24, ann=16)
    drapeaux = []
    for i, (x, m) in enumerate(((-0.054, couleurs[2]), (0.0, couleurs[1]), (0.054, couleurs[3]))):
        d = _vide(R, (x, yf - 0.034, hf + 0.034), 'drapeau')
        boite(d, _ivoire(), (0.044, 0.004, 0.038), (0, 0, 0), 0.006)
        if i == 0:
            plaque(d, m, etoile_pts(5, 0.015, 0.0065), 0.004, (0, -0.004, 0))
        elif i == 1:
            tore(d, m, 0.0105, 0.0038, (0, -0.004, 0), (math.pi / 2, 0, 0), 32, 8)
        else:
            plaque(d, m, [(0.0009 * 16 * math.sin(a) ** 3, 0.0009 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)))
                          for a in np.linspace(0, TAU, 40)[:-1]], 0.004, (0, -0.004, 0), ch=0.0008)
        drapeaux.append(d)
    # la manivelle
    man = _vide(R, (0.140, 0.035, zc + 0.045), 'manivelle')
    tube(man, laiton(), [(-0.008, 0, 0), (0.022, 0, 0), (0.024, 0, 0.060)], 0.0062, 20, 10)
    tube(man, laiton(), [(0.022, 0, 0.060), (0.052, 0, 0.060)], 0.0042, 2, 8)
    boule(man, bois('acajou'), 0.014, (0.056, 0, 0.060), (1.4, 1, 1), 20, 14)
    boule(man, orpoli(), 0.012, (0.002, 0, 0), seg=16, ann=10)
    # le tiroir et ses trésors
    tir = _vide(R, (0, -0.004, z + 0.016), 'tiroir')
    boite(tir, bois('acajou'), (0.232, 0.140, 0.006), (0, 0, 0), 0.002)
    for x in (-0.114, 0.114):
        boite(tir, bois('acajou'), (0.006, 0.140, 0.038), (x, 0, 0.020), 0.002)
    boite(tir, bois('acajou'), (0.232, 0.006, 0.038), (0, 0.068, 0.020), 0.002)
    boite(tir, cuivre, (0.238, 0.012, 0.060), (0, -0.074, 0.030), 0.004)
    rinceau(tir, orpoli(), (0, -0.082, 0.030), 0.052)
    boule(tir, orpoli(), 0.012, (0, -0.090, 0.030), seg=20, ann=14)
    boite(tir, _velours('fond_tiroir', (0.004, 0.08, 0.05)), (0.222, 0.132, 0.003), (0, 0, 0.005), 0.001)
    g = random.Random(12)
    sautants = []
    for i in range(16):
        m = g.choice(couleurs[1:] + [nacre('bouton', (0.6, 0.7, 0.85), 420, 0.15, 0.5), orpoli()])
        b = _vide(tir, (g.uniform(-0.098, 0.098), g.uniform(-0.052, 0.030), 0.012 + g.random() * 0.006), 'bouton')
        rr = g.uniform(0.010, 0.017)
        tour(b, m, [(0.001, -0.001), (rr, 0), (rr, 0.005), (rr * 0.7, 0.007), (rr * 0.55, 0.004), (0.001, 0.004)], 24)
        for s in (-1, 1):
            boule(b, _noir(), rr * 0.13, (s * rr * 0.22, 0, 0.0048), (1, 1, 0.4), 8, 6)
        b.rotation_euler = (g.uniform(-0.3, 0.3), g.uniform(-0.3, 0.3), g.uniform(0, 3))
        sautants.append((b, b.location.copy(), g.random()))
    dent = _dent(tir, 0.030)
    dent.location = (0.045, -0.030, 0.030)
    ticket = _vide(tir, (-0.048, -0.020, 0.026), 'ticket')
    c = [(-0.044, -0.022), (0.044, -0.022), (0.044, -0.008), (0.037, 0), (0.044, 0.008), (0.044, 0.022), (-0.044, 0.022), (-0.044, 0.008), (-0.037, 0), (-0.044, -0.008)]
    plaque(ticket, email('ticket', (0.90, 0.42, 0.20), 0.3), c, 0.002, ch=0)
    plaque(ticket, _ivoire(), [(x * 0.80, z_ * 0.68) for x, z_ in c], 0.002, (0, -0.0014, 0), ch=0)
    plaque(ticket, email('touche_rouge', (0.45, 0.006, 0.02)), etoile_pts(5, 0.013, 0.0055), 0.002, (0, -0.003, 0), ch=0)
    for x in (-0.024, 0.024):
        boule(ticket, orpoli(), 0.0038, (x, -0.003, 0), (1, 0.4, 1), 10, 8)
    ticket.rotation_euler = (-1.15, 0.15, 0)
    eclats = _eclats(R, 10, 0.021)
    caisse.parties = (touches, man, drapeaux, tir, sautants, dent, ticket, eclats, z, yf, hf)
    return R


def caisse_action(R, n):
    touches, man, drapeaux, tir, sautants, dent, ticket, eclats, z, yf, hf = caisse.parties
    frappe = [2, 9, 16, 5, 20, 13]

    def maj(t):
        for i, k in enumerate(touches):
            u = 0.0
            for j, q in enumerate(frappe):
                if i == q:
                    u = math.sin(math.pi * min(1, max(0, (t - 0.04 - j * 0.045) / 0.07)))
            k.location.z = -0.012 * u
        man.rotation_euler.x = -TAU * S.courbe(t, [(0.30, 0), (0.46, 1)])
        for i, d in enumerate(drapeaux):
            u = S.courbe(t, [(0.38 + i * 0.04, 0), (0.46 + i * 0.04, 1.2), (0.50 + i * 0.04, 1), (0.86, 1), (0.93, 0)])
            d.location = (d.location.x, yf - 0.034, hf + 0.034 + 0.094 * u)
            d.rotation_euler.y = 0.18 * math.sin(TAU * 5 * t + i * 2) * min(1, u)
        o = S.courbe(t, [(0.46, 0), (0.54, 1.14), (0.58, 0.93), (0.62, 1.0), (0.86, 1.0), (0.95, 0)])
        tir.location.y = -0.004 - 0.125 * o
        for b, p, ph in sautants:
            u = (t - 0.53 - ph * 0.06) / 0.20
            h = math.sin(math.pi * u) * (0.02 + 0.07 * ph) if 0 < u < 1 else 0.0
            b.location = p + Vector((0, 0, h))
            b.rotation_euler.x = TAU * min(1, max(0, u)) * (1 if ph > 0.6 else 0)
        # la dent claque des racines et fait un grand saut périlleux
        u = S.lisse(0.64, 0.84, t)
        dent.location = (0.045 - 0.06 * math.sin(math.pi * u), -0.030, 0.030 + 0.19 * math.sin(math.pi * u))
        dent.rotation_euler = (0, TAU * 2 * u, 0)
        dent.scale = [1 + 0.5 * math.sin(math.pi * u)] * 3
        v = S.courbe(t, [(0.56, 0), (0.70, 1), (0.86, 1), (0.94, 0)])
        ticket.location = (-0.048, -0.020 - 0.015 * v, 0.026 + 0.055 * v)
        ticket.rotation_euler = (-1.15 * (1 - v), 0.15 + 0.2 * math.sin(TAU * 4 * t) * v, 0)
        _jaillir(eclats, (0, -0.14, z + 0.08), t, 0.52, 0.18, 0.16)
    return maj


# ================================================================ le chat porte-bonheur

def chat():
    R = O._racine('chat')
    z = _socle(R, 0.15, 0.032, 'acajou')
    soie = mat('soie_coussin', (0.35, 0.004, 0.035), 0.42, 0.0, Sheen_Weight=1.0, Sheen_Tint=(1, 0.35, 0.4, 1), Sheen_Roughness=0.25)
    cous = _vide(R, (0, 0, z + 0.028), 'coussin')

    def coussin(u, v):
        a, b = TAU * u, math.pi * (v - 0.5)
        sq = lambda c: math.copysign(abs(c) ** 0.55, c)
        pince = 1 - 0.06 * math.sin(2 * a) ** 8
        return (0.155 * sq(math.cos(a)) * math.cos(b) ** 0.6 * pince, 0.135 * sq(math.sin(a)) * math.cos(b) ** 0.6 * pince, 0.032 * math.sin(b))
    X.grille(cous, 96, 24, coussin, soie, 'coussin', True)
    tube(cous, orpoli(), [coussin(i / 96, 0.5) for i in range(97)], 0.0050, 200, 8)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p = Vector((sx * 0.140, sy * 0.120, 0))
            boule(cous, orpoli(), 0.013, p, seg=16, ann=12)
            for i in range(9):
                a = TAU * i / 9
                tube(cous, orpoli(), [p, p + Vector((sx * 0.015 + 0.007 * math.cos(a), sy * 0.010 + 0.007 * math.sin(a), -0.030))], 0.0018, 4, 5)
    zb = z + 0.055
    blanc = X.mat_points('ceramique_chat', 0.07, 0.0, 0.0, 1.0)

    def taches(o, centres):
        def f(c):
            b = (0.78, 0.70, 0.56)
            for p, r, col in centres:
                d = (c - Vector(p)).length / r + 0.22 * X.bruit(c, 38)
                if d < 1:
                    return col
                if d < 1.10:
                    return (0.90, 0.50, 0.08)
            return b
        X.colorer(o, f)
    roux, brun = (0.72, 0.17, 0.008), (0.018, 0.008, 0.006)
    parts = [boule(None, blanc, 0.082, (0, 0.012, zb + 0.072), (1, 0.90, 1.05), 40, 28),
             boule(None, blanc, 0.066, (0, -0.004, zb + 0.128), (1, 0.85, 1.0), 40, 28),
             boule(None, blanc, 0.040, (-0.066, 0.012, zb + 0.032), (1, 1.2, 0.85), 28, 20),
             boule(None, blanc, 0.040, (0.066, 0.012, zb + 0.032), (1, 1.2, 0.85), 28, 20),
             O._tube(None, blanc, [Vector((-0.030, -0.045, zb + 0.125)), Vector((-0.036, -0.068, zb + 0.060)), Vector((-0.036, -0.072, zb + 0.018))],
                     [0.022, 0.018], 20, 16),
             boule(None, blanc, 0.022, (-0.036, -0.078, zb + 0.016), (1, 1.1, 0.75), 24, 16)]
    corps = arrondir(parts, 0.0042, 5, blanc, R)
    taches(corps, [((0.085, 0.03, zb + 0.105), 0.060, roux), ((-0.075, 0.07, zb + 0.040), 0.058, brun)])
    for k in (-1, 0, 1):
        tube(R, mat('trait', (0.05, 0.02, 0.012), 0.2), [(-0.036 + k * 0.009, -0.100, zb + 0.026), (-0.036 + k * 0.009, -0.100, zb + 0.008)], 0.0013, 4, 6)
    tube(R, email('queue_rousse', roux, 0.06), [(0.055, 0.075, zb + 0.020), (0.125, 0.030, zb + 0.016), (0.118, -0.050, zb + 0.016), (0.070, -0.070, zb + 0.020)],
         [0.020, 0.012], 40, 14)
    boule(R, email('oeil_blanc', (0.9, 0.82, 0.6)), 0.0125, (0.070, -0.070, zb + 0.020), seg=16, ann=12)
    tete = _vide(R, (0, -0.012, zb + 0.225), 'tete_c')
    parts = [boule(None, blanc, 0.078, (0, 0, 0), (1.12, 0.92, 0.95), 48, 32),
             boule(None, blanc, 0.034, (-0.030, -0.052, -0.026), (1.1, 0.8, 0.85), 24, 16),
             boule(None, blanc, 0.034, (0.030, -0.052, -0.026), (1.1, 0.8, 0.85), 24, 16)]
    t_o = arrondir(parts, 0.0036, 4, blanc, tete)
    taches(t_o, [((-0.060, -0.030, 0.052), 0.052, roux), ((0.070, 0.005, 0.055), 0.046, brun)])
    oreilles = []
    for s, col in ((-1, roux), (1, brun)):
        e = _vide(tete, (s * 0.052, 0.002, 0.056), 'oreille')
        plaque(e, email('oreille_%d' % (s > 0), col, 0.06), [(-0.032, -0.006), (0.030, -0.006), (s * 0.012, 0.052)], 0.022, ch=0.008)
        plaque(e, email('oreille_rose', (0.80, 0.18, 0.16), 0.1), [(-0.018, 0.002), (0.017, 0.002), (s * 0.008, 0.035)], 0.004, (0, -0.013, 0), ch=0.001)
        e.rotation_euler.y = s * 0.18
        oreilles.append((s, e))
    yeux, fermes = [], []
    or_oeil = mat('oeil_or', (0.95, 0.55, 0.03), 0.04, 0.0, 0.25, (0.7, 0.35, 0.0), Coat_Weight=1.0)
    trait = mat('trait', (0.05, 0.02, 0.012), 0.2)
    for s in (-1, 1):
        o = _vide(tete, (s * 0.036, -0.069, 0.010), 'oeil_c')
        boule(o, or_oeil, 0.017, (0, 0, 0), (1.05, 0.45, 1.0), 28, 18)
        boule(o, _noir(), 0.0105, (0, -0.0065, 0), (0.48, 0.35, 1.25), 20, 14)
        boule(o, lueur('reflet_oeil', (1, 0.95, 0.9), 3), 0.0030, (0.005, -0.010, 0.006), seg=8, ann=6)
        tube(o, trait, [(-0.019, -0.004, 0.006), (0, -0.009, 0.019), (0.019, -0.004, 0.006)], 0.0018, 20, 8)
        yeux.append((s, o))
        f = tube(tete, trait, [(s * 0.036 - 0.018, -0.074, 0.006), (s * 0.036, -0.080, 0.019), (s * 0.036 + 0.018, -0.074, 0.006)], 0.0030, 20, 8)
        fermes.append((s, f))
        for k in (-1, 0, 1):
            tube(tete, orpoli(), [(s * 0.045, -0.076, -0.024 + k * 0.007), (s * 0.085, -0.073, -0.022 + k * 0.014), (s * 0.118, -0.050, -0.026 + k * 0.022)],
                 [0.0010, 0.0003], 14, 5)
    boule(tete, email('nez', (0.75, 0.10, 0.10), 0.08), 0.0085, (0, -0.083, -0.012), (1.3, 0.8, 0.8), 16, 12)
    for s in (-1, 1):
        tube(tete, trait, [(0, -0.084, -0.019), (s * 0.006, -0.085, -0.032), (s * 0.018, -0.083, -0.030)], 0.0015, 14, 6)
    # collier rouge et grelot
    tore(R, soie, 0.062, 0.0105, (0, -0.012, zb + 0.166), (0.10, 0, 0), 72, 12)
    for i in range(11):
        a = -math.pi / 2 + (i - 5) * 0.25
        boule(R, orpoli(), 0.0042, (0.071 * math.cos(a), -0.012 + 0.071 * math.sin(a), zb + 0.166 + 0.006 * math.sin(a)), seg=8, ann=6)
    grelot = _vide(R, (0, -0.088, zb + 0.150), 'grelot')
    boule(grelot, mat('grelot', (1.0, 0.58, 0.10), 0.12, 1.0), 0.020, (0, 0, -0.012), seg=32, ann=20)
    tore(grelot, vieux(), 0.0202, 0.0022, (0, 0, -0.012), seg=40, cotes=6)
    tube(grelot, _noir(), [(-0.007, -0.019, -0.020), (0.007, -0.019, -0.020)], 0.0026, 2, 8)
    # la patte qui appelle
    patte = _vide(R, (0.062, -0.020, zb + 0.150), 'patte_c')
    parts = [O._tube(None, blanc, [Vector((0, 0, 0)), Vector((0.044, -0.014, 0.012)), Vector((0.052, -0.024, 0.085))], [0.027, 0.022], 24, 16),
             boule(None, blanc, 0.029, (0.052, -0.028, 0.102), (1, 0.9, 1.1), 28, 20)]
    p_o = arrondir(parts, 0.0030, 4, blanc, patte)
    taches(p_o, [((0.030, -0.01, 0.005), 0.030, roux)])
    rose = email('oreille_rose', (0.80, 0.18, 0.16), 0.1)
    boule(patte, rose, 0.012, (0.052, -0.053, 0.096), (1.1, 0.4, 0.9), 16, 12)
    for i in range(3):
        boule(patte, rose, 0.0058, (0.052 + (i - 1) * 0.015, -0.050, 0.117 + (0.005 if i == 1 else 0)), (1, 0.5, 1), 12, 10)
    # pièce d'or tenue, et pluie de pièces
    m_or = mat('piece_chat', (0.70, 0.30, 0.02), 0.46, 1.0, 0.10, (1.0, 0.25, 0.01))

    def piece(par, r=0.022):
        e = _vide(par, nom='piece_or')
        tour(e, m_or, [(0.001, -r * 0.14), (r * 0.88, -r * 0.14), (r, 0), (r * 0.88, r * 0.14), (0.001, r * 0.14)], 40, rot=(math.pi / 2, 0, 0))
        tore(e, orpoli(), r * 0.75, r * 0.08, (0, -r * 0.17, 0), (math.pi / 2, 0, 0), 32, 6)
        X.etoile_taillee(e, orpoli(), r * 0.52, r * 0.22, r * 0.18, 5, (0, -r * 0.17, 0))
        return e
    pluie = [piece(R) for _ in range(9)]
    eclats = _eclats(R, 9, 0.022)
    chat.parties = (patte, tete, oreilles, yeux, fermes, grelot, pluie, eclats, zb)
    return R


def chat_action(R, n):
    patte, tete, oreilles, yeux, fermes, grelot, pluie, eclats, zb = chat.parties

    def maj(t):
        # trois « viens ! », un clin d'œil, la pluie d'or
        a = math.sin(TAU * 2 * t / 0.5) if t < 0.5 else 0.0
        patte.rotation_euler.x = 0.85 * max(0.0, a) + 0.22 * a
        grelot.rotation_euler.y = 0.55 * math.sin(TAU * 6 * t)
        tete.rotation_euler = (0, 0.16 * S.courbe(t, [(0.44, 0), (0.54, 1), (0.74, 1), (0.84, 0)]), 0.06 * math.sin(TAU * t))
        clin = 0.52 < t < 0.70
        for s, o in yeux:
            montrer(o, not (clin and s < 0))
        for s, f in fermes:
            montrer(f, clin and s < 0)
        for s, e in oreilles:
            e.rotation_euler.y = s * (0.18 + 0.30 * max(0, math.sin(TAU * 8 * t)) * (1 if (0.55 < t < 0.68 and s > 0) else 0))
        for i, p in enumerate(pluie):
            u = (t - 0.54 - i * 0.032) / 0.22
            montrer(p, 0 < u < 1)
            u = min(1, max(0, u))
            x = (-1 if i % 2 else 1) * (0.105 + 0.017 * (i % 4))
            h0, h1 = zb + 0.36 - 0.015 * (i % 3), zb + 0.02
            h = h0 + (h1 - h0) * u * u
            p.location = (x + 0.01 * math.sin(i), -0.06, h)
            p.rotation_euler.z = TAU * 2 * u + i
        _jaillir(eclats, (0.11, -0.10, zb + 0.26), t, 0.14, 0.34, 0.055, -0.02)
    return maj


# ================================================================ la grosse manette

def manette():
    R = O._racine('manette')
    z = _socle(R, 0.20, 0.03, 'noyer')
    boite(R, bois('acajou'), (0.330, 0.170, 0.075), (0, 0.010, z + 0.038), 0.008)
    zt = z + 0.076
    boite(R, laiton(), (0.305, 0.150, 0.006), (0, 0.010, zt), 0.002)
    for x in (-0.142, 0.142):
        for y in (-0.052, 0.072):
            boule(R, orpoli(), 0.007, (x, y, zt + 0.004), (1, 1, 0.6), 12, 8)
    # façade : deux cadrans à aiguille et trois voyants
    aigs = []
    for x in (-0.100, 0.100):
        disque(R, peinture('cadran_manette', 'cadran-ivoire.png', (0.75, 0.65, 0.45), 0.08, 0.0, 1.0), 0.028, (x, -0.081, z + 0.038))
        lunette(R, orpoli(), 0.028, (x, -0.080, z + 0.038), 0.0055)
        aigs.append(aiguille(R, _noir(), 0.024, 0.006, (x, -0.086, z + 0.038)))
    voyants = []
    for i, c in enumerate(((1.0, 0.05, 0.03), (1.0, 0.50, 0.02), (0.03, 0.85, 0.20))):
        m = mat('voyant_%d' % i, c, 0.08, 0.0, 0.1, c, Coat_Weight=1.0)
        boule(R, m, 0.012, (-0.030 + i * 0.030, -0.078, z + 0.038), (1, 0.7, 1), 20, 14)
        tore(R, orpoli(), 0.0125, 0.0030, (-0.030 + i * 0.030, -0.077, z + 0.038), (math.pi / 2, 0, 0), 32, 8)
        voyants.append(m)
    # la manette
    for s in (-1, 1):
        plaque(R, fer(), [(-0.040, 0), (0.040, 0), (0.020, 0.040), (-0.020, 0.040)], 0.010, (s * 0.022, 0.000, zt), ch=0.002)
        boule(R, orpoli(), 0.011, (s * 0.030, 0.000, zt + 0.026), seg=16, ann=10)
    lev = _vide(R, (0, 0.000, zt + 0.026), 'levier')
    tube(lev, orpoli(), [(0, 0, 0), (0, 0, 0.145)], 0.0085, 2, 14)
    tore(lev, laiton(), 0.010, 0.004, (0, 0, 0.100), seg=24, cotes=8)
    tour(lev, email('poignee_rouge', (0.50, 0.005, 0.01), 0.06), [(0.010, 0), (0.019, 0.010), (0.017, 0.040), (0.022, 0.055), (0.018, 0.068), (0.001, 0.072)], 32, (0, 0, 0.140))
    tore(lev, orpoli(), 0.014, 0.0040, (0, 0, 0.142), seg=24, cotes=8)
    # l'échelle à étincelles, au fond
    echelle = []
    for s in (-1, 1):
        tour(R, mat('porcelaine_blanche', (0.80, 0.76, 0.68), 0.06, 0.0, Coat_Weight=1.0), [(0.020, 0), (0.014, 0.008), (0.019, 0.016), (0.012, 0.024), (0.016, 0.032), (0.008, 0.040)], 24, (s * 0.022, 0.065, zt))
        pts = [Vector((s * 0.016, 0.065, zt + 0.038)), Vector((s * 0.022, 0.065, zt + 0.12)), Vector((s * 0.048, 0.065, zt + 0.25)), Vector((s * 0.068, 0.065, zt + 0.315))]
        tube(R, laiton(), pts, 0.0042, 40, 8)
        boule(R, orpoli(), 0.010, pts[-1], seg=16, ann=12)
    m_arc = lueur('arc_bleu', (0.01, 0.07, 1.0), 2.6)
    m_halo = X.voile('arc_halo', (0.12, 0.02, 0.80), (0.02, 0.20, 1.0), 1.2, 0.40, 0.7)
    arcs = [(X.ruban(R, m_arc, 24, 6, 'arc'), X.ruban(R, m_halo, 24, 8, 'halo')) for _ in range(3)]
    # deux bobines de cuivre et leurs ampoules
    ampoules = []
    cuivre = mat('cuivre_bobine', (0.80, 0.28, 0.08), 0.22, 1.0)
    for s in (-1, 1):
        x = s * 0.118
        tour(R, bois('noyer'), [(0.034, 0), (0.036, 0.008), (0.028, 0.012), (0.028, 0.080), (0.036, 0.086), (0.030, 0.094), (0.001, 0.094)], 32, (x, 0.030, zt))
        for i in range(17):
            tore(R, cuivre, 0.0295, 0.0024, (x, 0.030, zt + 0.016 + i * 0.0040), seg=48, cotes=6)
        tour(R, laiton(), [(0.020, 0), (0.018, 0.022), (0.014, 0.026)], 24, (x, 0.030, zt + 0.094))
        bz = zt + 0.120
        g_ = tour(R, _verre('ampoule', (0.98, 0.96, 0.92)), [(0.014, 0), (0.018, 0.020), (0.040, 0.052), (0.043, 0.075), (0.034, 0.096), (0.016, 0.108), (0.001, 0.111)], 48,
                  (x, 0.030, bz), fond=False, angle=80)
        g_.visible_shadow = False
        coul = (1.0, 0.36, 0.03) if s < 0 else (0.05, 0.85, 0.75)
        m_f = lueur('filament_%d' % (s > 0), coul, 3.0)
        for dx in (-0.010, 0.010):
            tube(R, vieux(), [(x + dx * 0.4, 0.030, bz), (x + dx, 0.030, bz + 0.052)], 0.0016, 2, 5)
        tube(R, m_f, [(x - 0.010 + 0.020 * i / 40, 0.030 + 0.007 * math.sin(i * 1.25), bz + 0.056 + 0.007 * math.cos(i * 1.25) + 0.012 * math.sin(math.pi * i / 40)) for i in range(41)],
             0.0018, 160, 6)
        L = _lampe(R, coul, 0.0, (x, -0.004, bz + 0.06), 0.02, 'amp')
        ampoules.append((m_f, L))
    eclats = _eclats(R, 12, 0.021)
    L_arc = _lampe(R, (0.25, 0.35, 1.0), 0.0, (0, 0.02, zt + 0.2), 0.03, 'arc_l')
    manette.parties = (lev, aigs, voyants, arcs, ampoules, eclats, L_arc, zt)
    return R


def manette_action(R, n):
    lev, aigs, voyants, arcs, ampoules, eclats, L_arc, zt = manette.parties

    def maj(t):
        g = random.Random(int(t * 997) + 3)
        tire = S.courbe(t, [(0.08, 0), (0.22, 1.07), (0.27, 1.0), (0.82, 1.0), (0.94, 0)])
        lev.rotation_euler.y = -0.72 + 1.44 * tire
        lev.rotation_euler.x = 0.30
        jus = S.courbe(t, [(0.22, 0), (0.28, 1), (0.80, 1), (0.88, 0)])
        for i, (m, L) in enumerate(ampoules):
            k = S.courbe(t, [(0.24 + i * 0.07, 0), (0.27 + i * 0.07, 1.6), (0.31 + i * 0.07, 0.7), (0.36 + i * 0.07, 1), (0.80, 1), (0.90, 0)])
            force_lueur(m, 0.20 + 1.6 * k * (1 + 0.15 * math.sin(TAU * 13 * t + i)))
            L.energy = 0.9 * k
        for i, m in enumerate(voyants):
            v = jus * (1 if int(t * 24 + i) % 3 == 0 else 0.12)
            m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.10 + 2.6 * v
        for i, a in enumerate(aigs):
            a.rotation_euler.y = -1.9 + 3.6 * jus + 0.35 * math.sin(TAU * (11 + i * 4) * t) * jus
        vis_any = False
        for i, (arc, halo) in enumerate(arcs):
            u = ((t - 0.26) * 3.4 - i * 0.333) % 1.0
            vis = 0.28 < t < 0.82
            montrer(arc, vis)
            montrer(halo, vis)
            h = zt + 0.060 + 0.250 * u
            w = float(np.interp(h - zt, [0.038, 0.12, 0.25, 0.315], [0.016, 0.022, 0.048, 0.068]))
            pts = []
            for k in range(24):
                q = k / 23
                bord = math.sin(math.pi * q)
                pts.append(Vector((-w + 2 * w * q, 0.065 + g.uniform(-0.006, 0.006) * bord, h + 0.025 * bord * u + g.uniform(-0.012, 0.012) * bord)))
            X.couler(arc, pts, [0.0019] * 24, 6)
            X.couler(halo, pts, [0.0075] * 24, 8)
        L_arc.energy = 0.8 * jus * (0.6 + 0.4 * g.random())
        _jaillir(eclats, (0, -0.03, zt + 0.22), t, 0.74, 0.18, 0.17)
    return maj


# ================================================================ le dirigeable rayé

def zeppelin():
    R = O._racine('zeppelin')
    z = _socle(R, 0.17, 0.034, 'noyer')
    # le village endormi
    g = random.Random(21)
    m_fen = lueur('fenetre', (1.0, 0.45, 0.06), 2.6)
    tour(R, mat('pave', (0.05, 0.05, 0.08), 0.5), [(0.155, 0), (0.15, 0.008), (0.001, 0.014)], 72, (0, 0, z))
    maisons = []
    murs = [_ivoire(), email('mur_rose', (0.55, 0.18, 0.14), 0.4), email('mur_bleu', (0.06, 0.18, 0.30), 0.4), email('mur_ocre', (0.60, 0.30, 0.05), 0.4)]
    toits = [email('toit_rouge', (0.30, 0.02, 0.01), 0.2), email('toit_ardoise', (0.02, 0.04, 0.10), 0.2), email('toit_vert', (0.01, 0.12, 0.08), 0.2)]
    pos = [(-0.100, -0.050), (-0.045, -0.092), (0.035, -0.095), (0.098, -0.052), (-0.115, 0.030), (-0.060, 0.000), (0.058, -0.012), (0.112, 0.035),
           (-0.030, 0.060), (0.040, 0.070), (0.000, -0.035), (-0.075, 0.085), (0.085, 0.085)]
    for i, (x, y) in enumerate(pos):
        w, h = g.uniform(0.030, 0.040), g.uniform(0.028, 0.055) if i != 10 else 0.080
        e = _vide(R, (x, y, z + 0.010), 'maison')
        e.rotation_euler.z = g.uniform(-0.4, 0.4)
        boite(e, murs[i % 4], (w, w * 0.85, h), (0, 0, h / 2), 0.002)
        tour(e, toits[i % 3], [(w * 0.80, 0), (0.001, w * (1.35 if i == 10 else 0.75))], 4, (0, 0, h), (0, 0, math.pi / 4), angle=10)
        f = _vide(e, nom='fenetres')
        for s in (-1, 1):
            boite(f, m_fen, (0.0068, 0.002, 0.010), (s * w * 0.22, -w * 0.43, h * 0.55), 0.0006)
        if h > 0.05:
            boite(f, m_fen, (0.0068, 0.002, 0.010), (0, -w * 0.43, h * 0.25), 0.0006)
        boite(e, bois('noyer'), (0.006, 0.006, 0.018), (w * 0.22, 0, h + w * 0.40), 0.001)
        maisons.append((f, x))
    for x, y, h in ((-0.125, -0.015, 0.045), (0.130, -0.010, 0.038), (0.002, 0.100, 0.055), (-0.015, -0.100, 0.028), (0.070, 0.045, 0.040)):
        tour(R, mat('sapin', (0.008, 0.09, 0.045), 0.6), [(h * 0.32, 0.006), (h * 0.08, h * 0.45), (h * 0.24, h * 0.42), (0.001, h)], 12, (x, y, z + 0.008), angle=20)
    # la potence
    tube(R, orpoli(), [(0.135, 0.075, z), (0.185, 0.085, z + 0.18), (0.165, 0.060, z + 0.40), (0.075, 0.020, z + 0.465), (0.000, 0.000, z + 0.445)], [0.0090, 0.0040], 80, 10)
    tube(R, orpoli(), [(0.178, 0.080, z + 0.25), (0.215, 0.088, z + 0.29), (0.196, 0.088, z + 0.33), (0.178, 0.085, z + 0.31)], [0.0050, 0.002], 30, 8)
    # le dirigeable
    d = _vide(R, (0, 0, z + 0.300), 'dirigeable')
    rx, ry = 0.150, 0.068
    rouge = email('zep_rouge', (0.42, 0.006, 0.012), 0.12)
    creme = email('zep_creme', (0.82, 0.60, 0.30), 0.12)

    def env(u, v, k=1.0):
        a = TAU * v
        x = -rx * math.cos(math.pi * u)
        r = ry * math.sin(math.pi * u) ** 0.82 * (1.0 + 0.10 * math.cos(math.pi * u)) * k
        return Vector((x, r * math.cos(a), r * math.sin(a)))
    n = 16
    for q in range(n):
        X.grille(d, 48, 5, lambda u, v, q=q: env(u, (q + v) / n, 1.0 + 0.030 * math.sin(math.pi * v) * math.sin(math.pi * u)), rouge if q % 2 else creme, 'panneau')
        tube(d, orpoli(), [env(i / 24, q / n, 1.004) for i in range(25)], 0.0016, 60, 6)
    for u in (0.24, 0.76):
        tube(d, orpoli(), [env(u, i / 48, 1.045) for i in range(49)], 0.0036, 90, 8)
    boule(d, orpoli(), 0.012, (-rx, 0, 0), (1.4, 1, 1), 20, 14)
    for k, (dy, dz) in enumerate(((0, 1), (0, -1), (-1, 0), (1, 0))):
        e = _vide(d, (rx * 0.74, 0, 0), 'derive')
        e.rotation_euler.x = math.atan2(-dy, dz)
        c = [(-0.015, 0.032), (0.045, 0.080), (0.072, 0.076), (0.066, 0.012), (0.020, 0.018)]
        plaque(e, rouge, c, 0.005, ch=0.0015)
        tube(e, orpoli(), [(x, 0, h) for x, h in c + c[:1]], 0.0028, 60, 6)
    # nacelle, câbles, hélice, fanion
    nac = _vide(d, (-0.005, 0, -0.108), 'nacelle')

    def coque(u, v):
        x = -0.062 + 0.124 * u
        k = max(0.0, 1 - (2 * u - 1) ** 4) ** 0.5
        a = math.pi * v
        return Vector((x, 0.028 * math.cos(a) * (0.35 + 0.65 * k), -0.030 * math.sin(a) * (0.35 + 0.65 * k) + 0.012))
    X.grille(nac, 32, 16, coque, bois('acajou'), 'coque')
    boite(nac, bois('miel'), (0.118, 0.052, 0.006), (0, 0, 0.012), 0.002)
    for v in (0.0, 1.0, 0.25, 0.75):
        tube(nac, orpoli(), [coque(i / 24, v) for i in range(25)], 0.0024, 60, 6)
    for i in range(4):
        x = -0.036 + i * 0.024
        tore(nac, orpoli(), 0.0074, 0.0022, (x, -0.0285, -0.003), (math.pi / 2, 0, 0), 24, 8)
        boule(nac, m_fen, 0.0062, (x, -0.027, -0.003), (1, 0.4, 1), 12, 8)
    for x in (-0.050, 0.050):
        for y in (-0.022, 0.022):
            tube(d, vieux(), [(x * 0.95 - 0.005, y, -0.098), (x * 1.35, y * 1.6, -0.052)], 0.0014, 2, 5)
    hel = _vide(nac, (0.075, 0, -0.004), 'helice')
    tube(nac, laiton(), [(0.055, 0, -0.004), (0.077, 0, -0.004)], 0.0048, 2, 10)
    for k in range(3):
        p = _vide(hel, nom='pale')
        p.rotation_euler.x = TAU * k / 3
        o = boule(p, orpoli(), 0.027, (0, 0, 0.028), (0.10, 0.34, 1.0), 24, 16)
    boule(hel, laiton(), 0.0075, (0.004, 0, 0), seg=14, ann=10)
    fan = X.ruban(d, email('fanion', (0.004, 0.25, 0.30), 0.3), 16, 3, 'fanion')
    tube(d, orpoli(), [(0.020, 0, 0.066), (0.020, 0, 0.112)], 0.0018, 2, 6)
    tube(d, vieux(), [(0, 0, 0.070), (0, 0, z + 0.445 - z - 0.300)], 0.0020, 2, 6)
    # le projecteur et le courrier
    faisceau = X.ruban(R, X.voile('faisceau', (1.0, 0.55, 0.12), (1.0, 0.70, 0.20), 0.9, 0.06, 0.16), 2, 32, 'faisceau')
    faisceau.visible_shadow = False
    L = _lampe(R, (1.0, 0.65, 0.20), 0.0, (0, -0.05, z + 0.10), 0.01, 'proj')
    lettre = _vide(R, nom='lettre')
    boite(lettre, _ivoire(), (0.034, 0.002, 0.022), (0, 0, 0), 0.0006)
    tube(lettre, vieux(), [(-0.016, -0.002, 0.010), (0, -0.002, -0.002), (0.016, -0.002, 0.010)], 0.0008, 10, 5)
    boule(lettre, email('cire', (0.45, 0.004, 0.01), 0.2), 0.0042, (0, -0.003, -0.001), (1, 0.4, 1), 10, 8)
    para = _vide(lettre, (0, 0, 0.040), 'voile')
    X.grille(para, 32, 6, lambda u, v: (0.026 * math.cos(v * 1.5708) * math.cos(TAU * u), 0.026 * math.cos(v * 1.5708) * math.sin(TAU * u), 0.018 * math.sin(v * 1.5708)),
             email('toile_para', (0.80, 0.20, 0.26)), 'voile', True)
    for a in range(4):
        tube(para, _ivoire(), [(0.025 * math.cos(a * 1.57), 0.025 * math.sin(a * 1.57), 0), (0, 0, -0.030)], 0.0006, 2, 4)
    coton = mat('coton', (0.55, 0.58, 0.75), 0.95, 0.0, 0.03, (0.35, 0.45, 0.80), Sheen_Weight=0.6)
    nuages = []
    for i, (x, y, h, s) in enumerate(((-0.165, 0.02, 0.225, 1.0), (0.150, 0.05, 0.340, 0.75), (-0.125, 0.06, 0.390, 0.6))):
        c = _vide(R, (x, y, z + h), 'nuage')
        arrondir([boule(None, coton, r_ * s, (dx * s, 0, dz * s), seg=20, ann=14) for dx, dz, r_ in
                  ((-0.034, 0, 0.020), (-0.008, 0.012, 0.028), (0.022, 0.004, 0.025), (0.042, -0.004, 0.016), (0.002, -0.006, 0.022))], 0.0045, 2, coton, c)
        nuages.append((c, x, i))
    eclats = _eclats(R, 7, 0.016)
    zeppelin.parties = (d, hel, fan, maisons, faisceau, L, lettre, nuages, eclats, z)
    return R


def zeppelin_action(R, n):
    d, hel, fan, maisons, faisceau, L, lettre, nuages, eclats, z = zeppelin.parties

    def maj(t):
        px = 0.040 * math.sin(TAU * t)
        h = z + 0.300 + 0.012 * math.sin(TAU * 2 * t)
        yaw = 0.42 * math.sin(TAU * t + 1.0)
        d.location = (px, -0.005, h)
        d.rotation_euler = (0.04 * math.sin(TAU * 3 * t), 0.06 * math.cos(TAU * t), yaw)
        hel.rotation_euler.x = TAU * 7.3 * t
        pts = [Vector((0.021 + 0.052 * i / 15, 0.012 * math.sin(i * 0.7 - TAU * 6 * t) * i / 15, 0.103 + 0.003 * math.sin(i * 0.5 - TAU * 6 * t))) for i in range(16)]
        co = []
        for j in range(3):
            for i, p in enumerate(pts):
                co.append(p + Vector((0, 0, (j - 1) * 0.011 * (1 - i / 17))))
        X.reformer(fan, co)
        # le faisceau balaie le village ; les fenêtres s'allument sur son passage
        vis = 0.06 < t < 0.94
        bx = 0.115 * math.sin(TAU * 1.5 * t)
        depart = Vector((px - 0.030, -0.020, h - 0.135))
        cible = Vector((bx, -0.055, z + 0.012))
        montrer(faisceau, vis)
        X.reformer(faisceau, [depart + Vector((0.006 * math.cos(TAU * i / 32), 0.006 * math.sin(TAU * i / 32), 0)) for i in range(32)] +
                   [cible + Vector((0.046 * math.cos(TAU * i / 32), 0.030 * math.sin(TAU * i / 32), 0)) for i in range(32)])
        L.energy = 0.35 if vis else 0.0
        L_o = [o for o in R.children if o.type == 'LIGHT']
        for o in L_o:
            o.location = (bx, -0.07, z + 0.085)
        for f, x in maisons:
            allume = abs(x - bx) < 0.060 or (0.55 < t < 0.88)
            montrer(f, allume)
        # surprise : le courrier descend en parachute
        u = S.lisse(0.44, 0.84, t)
        montrer(lettre, 0.44 < t < 0.90)
        lettre.location = (px + 0.02 + 0.07 * u + 0.022 * math.sin(TAU * 3 * u), -0.085, (h - 0.14) * (1 - u) + (z + 0.105) * u)
        lettre.rotation_euler.y = 0.4 * math.sin(TAU * 3 * u)
        for c, x, i in nuages:
            c.location.x = x + 0.018 * math.sin(TAU * t + i * 2)
        _jaillir(eclats, (0.09, -0.10, z + 0.105), t, 0.82, 0.14, 0.045, -0.02)
    return maj


# ================================================================ la roue des saisons

def roue():
    R = O._racine('roue')
    z = _socle(R, 0.15, 0.036, 'noyer')
    r = 0.165
    cz = z + 0.075 + r + 0.030
    tour(R, bois('acajou'), [(0.060, 0), (0.048, 0.012), (0.018, 0.028), (0.026, 0.050), (0.014, 0.070), (0.001, 0.072)], 48, (0, 0.04, z))
    for s in (-1, 1):
        tube(R, orpoli(), [(s * 0.02, 0.04, z + 0.055), (s * 0.13, 0.045, z + 0.095), (s * 0.115, 0.045, z + 0.165), (s * 0.05, 0.045, cz - 0.08), (0, 0.045, cz)],
             [0.010, 0.0065], 60, 10)
        tube(R, orpoli(), [(s * 0.115, 0.045, z + 0.165), (s * 0.160, 0.045, z + 0.150), (s * 0.150, 0.045, z + 0.120), (s * 0.132, 0.045, z + 0.135)], [0.005, 0.002], 24, 8)
    roue_ = _vide(R, (0, 0, cz), 'roue_s')
    tour(roue_, laiton(), [(0.001, 0.004), (r, 0.004), (r, 0.022), (0.001, 0.022)], 96, rot=(math.pi / 2, 0, 0)) if False else None
    tour(roue_, laiton(), [(0.001, -0.018), (r, -0.018), (r, -0.004), (0.001, -0.004)], 96, rot=(math.pi / 2, 0, 0))
    saisons = (('printemps', (0.80, 0.16, 0.32), (0.16, 0.55, 0.14)), ('ete', (0.02, 0.28, 0.75), (1.0, 0.55, 0.03)),
               ('automne', (0.55, 0.07, 0.008), (0.95, 0.30, 0.01)), ('hiver', (0.008, 0.035, 0.26), (0.45, 0.75, 1.0)))
    fonds = []
    for q, (nom, fond, motif) in enumerate(saisons):
        a0 = math.pi / 2 - math.pi / 4 + q * math.pi / 2
        am = a0 + math.pi / 4

        def sec(u, v, a0=a0):
            a = a0 + u * math.pi / 2
            rr = 0.030 + (r * 0.94 - 0.030) * v
            return (rr * math.cos(a), -0.008 - 0.0 * v, rr * math.sin(a))
        m = _email_lum(nom, fond, 0.22)
        X.grille(roue_, 40, 8, sec, m, 'quartier')
        fonds.append(m)
        tube(roue_, orpoli(), [sec(0, 0), sec(0, 1)], 0.0052, 2, 8)
        e = _vide(roue_, nom='motif')
        e.rotation_euler.y = -(am - math.pi / 2)               # +z local : vers l'extérieur du quartier

        def P(x, h, y=-0.014):
            return (x, y, h)
        if nom == 'printemps':
            tube(e, mat('branche', (0.07, 0.025, 0.012), 0.4), [P(-0.050, 0.045), P(-0.015, 0.075), P(0.012, 0.080), P(0.048, 0.125)], [0.0062, 0.0022], 30, 8)
            tube(e, mat('branche', (0.07, 0.025, 0.012), 0.4), [P(0.0, 0.078), P(-0.012, 0.110), P(-0.036, 0.122)], [0.0038, 0.0016], 20, 8)
            for x, h, k in ((-0.040, 0.122, 1.0), (0.046, 0.125, 1.15), (0.012, 0.082, 0.9), (-0.030, 0.060, 0.75), (0.032, 0.060, 0.7), (0.000, 0.125, 0.8)):
                for i in range(5):
                    a = TAU * i / 5 + h * 40
                    boule(e, email('petale_cerisier', (0.95, 0.45, 0.55), 0.08), 0.0105 * k, P(x + 0.0115 * k * math.cos(a), h + 0.0115 * k * math.sin(a), -0.018), (1, 0.35, 1), 14, 10)
                boule(e, orpoli(), 0.0055 * k, P(x, h, -0.022), seg=10, ann=8)
            for x, h, a in ((-0.018, 0.092, 0.6), (0.026, 0.103, -0.9), (-0.045, 0.080, -0.4)):
                o = boule(e, email('feuille_verte', motif, 0.15), 0.012, P(x, h), (0.45, 0.25, 1), 14, 10)
                o.rotation_euler.y = a
        elif nom == 'ete':
            boule(e, X.or_vivant('soleil_ete', 0.45), 0.027, P(0, 0.095), (1, 0.4, 1), 32, 20)
            for i in range(14):
                a = TAU * i / 14
                l = 0.052 if i % 2 else 0.042
                tube(e, orpoli(), [P(0.032 * math.cos(a), 0.095 + 0.032 * math.sin(a)), P(l * math.cos(a), 0.095 + l * math.sin(a))], [0.0044, 0.0008], 4, 8)
            for s in (-1, 1):
                for k in range(2):
                    x0 = s * (0.040 + k * 0.018)
                    tube(e, laiton(), [P(x0 * 0.5, 0.040), P(x0, 0.075 + k * 0.01), P(x0 * 1.15, 0.108 + k * 0.012)], [0.0022, 0.0012], 16, 6)
                    for j in range(5):
                        for c in (-1, 1):
                            o = boule(e, mat('ble', (1.0, 0.62, 0.08), 0.25, 0.8, 0.2, (0.8, 0.35, 0.0)), 0.0060, P(x0 * (1.05 + j * 0.025) + c * 0.004, 0.096 + k * 0.012 + j * 0.0072, -0.017), (0.55, 0.5, 1.2), 10, 8)
                            o.rotation_euler.y = c * 0.5
        elif nom == 'automne':
            for x, h, s, a, c in ((-0.028, 0.100, 1.15, 0.5, (0.95, 0.30, 0.01)), (0.026, 0.112, 0.95, -0.7, (0.75, 0.05, 0.005)),
                                  (0.018, 0.068, 0.85, 1.9, (1.0, 0.55, 0.02)), (-0.040, 0.060, 0.65, -2.2, (0.50, 0.14, 0.01)), (0.052, 0.080, 0.6, 0.3, (0.95, 0.30, 0.01))):
                f = _vide(e, P(x, h, -0.016), 'feuille')
                f.rotation_euler.y = a
                pts = []
                for i in range(48):
                    q_ = TAU * i / 48
                    rr = 0.030 * s * (0.55 + 0.45 * abs(math.cos(2.5 * q_)) ** 0.5) * (1 + 0.08 * math.sin(11 * q_))
                    pts.append((rr * math.sin(q_), rr * math.cos(q_)))
                plaque(f, email('feuille_%d%d%d' % (c[0] * 100, c[1] * 100, c[2] * 100), c, 0.12), pts, 0.005, ch=0.0012)
                for da in (0, 1.15, -1.15, 2.3, -2.3):
                    tube(f, orpoli(), [(0, -0.004, 0), (0.024 * s * math.sin(da), -0.004, 0.024 * s * math.cos(da))], [0.0016, 0.0004], 3, 5)
        else:
            m_g = _email_lum('givre', (0.40, 0.72, 1.0), 0.40)
            for x, h, s in ((0.0, 0.095, 1.0), (-0.046, 0.068, 0.42), (0.047, 0.115, 0.48), (0.040, 0.060, 0.30), (-0.034, 0.125, 0.30)):
                for i in range(6):
                    a = TAU * i / 6 + math.pi / 2
                    X.aiguille_cristal(e, m_g, P(x, h, -0.017), P(x + 0.040 * s * math.cos(a), h + 0.040 * s * math.sin(a), -0.017), 0.0062 * s, 0.004)
                    for c in (-1, 1):
                        b = a + c * math.pi / 3
                        p = Vector((x + 0.022 * s * math.cos(a), -0.017, h + 0.022 * s * math.sin(a)))
                        X.aiguille_cristal(e, m_g, p, p + Vector((0.016 * s * math.cos(b), 0, 0.016 * s * math.sin(b))), 0.0040 * s, 0.003)
    for rr, e_ in ((r * 0.975, 0.012), (r * 0.88, 0.0030), (0.033, 0.0075)):
        tore(roue_, orpoli(), rr, e_ * 0.8, (0, -0.014, 0), (math.pi / 2, 0, 0), 128, 10)
    for i in range(32):
        a = TAU * i / 32
        boule(roue_, orpoli(), 0.0058, (r * 1.02 * math.cos(a), -0.014, r * 1.02 * math.sin(a)), seg=10, ann=8)
    X.etoile_taillee(roue_, orpoli(), 0.026, 0.012, 0.012, 8, (0, -0.022, 0))
    # l'aiguille fixe, au sommet
    plaque(R, X.or_vivant('index', 0.35), [(-0.018, 0.028), (0.018, 0.028), (0, -0.018)], 0.012, (0, -0.030, cz + r + 0.012))
    boule(R, email('rubis', (0.5, 0.005, 0.03), 0.03), 0.009, (0, -0.040, cz + r + 0.030), seg=16, ann=12)
    tube(R, orpoli(), [(0, 0.045, cz), (0, 0.045, cz + r + 0.045), (0, -0.015, cz + r + 0.052), (0, -0.030, cz + r + 0.035)], 0.0058, 40, 10)
    # ce qui tombe de chaque saison
    g = random.Random(9)
    mats = [email('petale_cerisier', (0.95, 0.45, 0.55), 0.08), lueur('pollen', (1.0, 0.50, 0.02), 3.0), email('feuille_950000', (0.95, 0.30, 0.01), 0.12),
            lueur('flocon_bleu', (0.30, 0.62, 1.0), 2.6)]
    chutes = []
    for q in range(4):
        lot = []
        for i in range(34):
            if q == 1:
                o = boule(R, mats[q], g.uniform(0.0020, 0.0042), seg=8, ann=6)
            elif q == 3:
                o = etincelle(R, mats[q], g.uniform(0.006, 0.012))
            else:
                s = g.uniform(0.007, 0.012)
                o = plaque(R, mats[q], [(0, -s), (s * 0.7, -s * 0.2), (s * 0.45, s * 0.8), (0, s * 0.55), (-s * 0.45, s * 0.8), (-s * 0.7, -s * 0.2)], 0.0016, ch=0)
            lot.append((o, g.random(), g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(0, TAU)))
        chutes.append(lot)
    L = _lampe(R, (1, 1, 1), 0.4, (0, -0.10, cz + 0.08), 0.06, 'saison')
    roue.parties = (roue_, fonds, chutes, L, cz, r, z)
    return R


def roue_action(R, n):
    roue_, fonds, chutes, L, cz, r, z = roue.parties
    teintes = [(1.0, 0.40, 0.55), (1.0, 0.70, 0.15), (1.0, 0.32, 0.03), (0.30, 0.55, 1.0)]

    def maj(t):
        # quatre crans : la roue tourne d'un quart, dépasse, se cale ; la saison du haut se répand
        k = int(t * 4) % 4
        u = t * 4 - int(t * 4)
        a = S.courbe(u, [(0.0, 0), (0.28, 1.07), (0.36, 0.97), (0.42, 1.0)])
        roue_.rotation_euler.y = (math.pi / 2) * (k + a - 1)      # le quartier k arrive en haut
        # à l'instant k, le quartier (k) est en haut
        for q, m in enumerate(fonds):
            haut = S.courbe(u, [(0.26, 0), (0.44, 1), (0.96, 1), (1.0, 0.3)]) if q == k else 0.0
            m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.16 + 0.55 * haut
        L.color = teintes[k]
        for q, lot in enumerate(chutes):
            for o, ph, dx, dy, a0 in lot:
                w = (u - 0.28 - ph * 0.22) / 0.52
                vis = q == k and 0 < w < 1
                montrer(o, vis)
                if not vis:
                    continue
                cote = 1 if dx > 0 else -1
                x = cote * (0.030 + abs(dx) * 0.205 * min(1, w * 1.9)) + 0.016 * math.sin(TAU * 2 * w + a0)
                h = cz + r * 0.93 + 0.055 * math.sin(math.pi * min(1, w * 1.6)) - (r * 1.75) * w * w
                o.location = (x, -0.055 - 0.020 * dy, h)
                o.rotation_euler = (a0 * 0.3 + 3 * w, a0 + TAU * w, a0)
                o.scale = [max(0.1, min(1, w * 6) * (1 - S.lisse(0.75, 1.0, w)))] * 3
    return maj


# ================================================================ l'horloge à eau

def eau():
    R = O._racine('eau')
    z = _socle(R, 0.17, 0.036, 'acajou')
    cuivre = mat('cuivre_vasque', (0.78, 0.27, 0.09), 0.22, 1.0)
    m_eau = mat('eau_vive', (0.25, 0.70, 0.85), 0.02, 0.0, 0.18, (0.04, 0.35, 0.50), Transmission_Weight=0.9, IOR=1.33, Coat_Weight=1.0)
    # trois vasques en escalier
    vasques = [(Vector((-0.080, 0.010, z + 0.385)), 0.058), (Vector((0.000, -0.010, z + 0.268)), 0.066), (Vector((-0.072, -0.020, z + 0.160)), 0.074)]
    surfaces = []
    for i, (p, r) in enumerate(vasques):
        tour(R, cuivre, [(0.001, -r * 0.70), (r * 0.45, -r * 0.62), (r * 0.86, -r * 0.30), (r, 0.0), (r * 1.05, 0.006), (r * 0.94, 0.004), (r * 0.80, -r * 0.24), (0.001, -r * 0.50)],
             64, p)
        tore(R, orpoli(), r * 1.02, 0.0048, p + Vector((0, 0, 0.005)), seg=64)
        tore(R, orpoli(), r * 0.78, 0.0028, p + Vector((0, 0, -r * 0.40)), seg=64)
        for k in range(12):
            a = TAU * k / 12
            boule(R, orpoli(), 0.0044, p + Vector((r * 0.95 * math.cos(a), r * 0.95 * math.sin(a), -r * 0.17)), seg=8, ann=6)
        s = tour(R, m_eau, [(r * 0.90, -0.004), (r * 0.5, -0.0035), (0.001, -0.003)], 64, p, fond=False)
        surfaces.append(s)
        tube(R, laiton(), [(p.x, p.y + r * 0.6, p.z - r * 0.5), (p.x * 0.4, 0.085, p.z - r * 0.8), (0.0, 0.092, p.z - r * 1.0)], [0.0065, 0.005], 24, 8)
        # bec verseur
    for x in (-0.150, 0.150):
        tour(R, laiton(), [(0.014, 0), (0.017, 0.012), (0.0075, 0.026), (0.0075, 0.40), (0.014, 0.41), (0.007, 0.425)], 24, (x, 0.070, z))
        boule(R, orpoli(), 0.015, (x, 0.070, z + 0.434), seg=20, ann=14)
    tube(R, orpoli(), [(-0.150, 0.070, z + 0.42), (-0.075, 0.085, z + 0.455), (0.0, 0.092, z + 0.440), (0.075, 0.085, z + 0.455), (0.150, 0.070, z + 0.42)], 0.0065, 60, 8)
    tube(R, laiton(), [(0.0, 0.092, z), (0.0, 0.092, z + 0.440)], 0.0090, 2, 10)
    # éprouvette à flotteur et cadran
    xj, yj = 0.078, -0.020
    tour(R, laiton(), [(0.046, 0), (0.048, 0.012), (0.038, 0.018), (0.001, 0.018)], 48, (xj, yj, z))
    g_ = tour(R, _verre('eprouvette'), [(0.032, 0.018), (0.034, 0.150), (0.037, 0.158)], 48, (xj, yj, z), fond=False, angle=70)
    g_.visible_shadow = False
    tore(R, orpoli(), 0.037, 0.0036, (xj, yj, z + 0.158), seg=48)
    for i in range(6):
        tore(R, orpoli(), 0.0338, 0.0006 if i % 2 else 0.0011, (xj, yj, z + 0.040 + i * 0.019), seg=48, cotes=5)
    colonne = tour(R, mat('eau_colonne', (0.10, 0.55, 0.75), 0.03, 0.0, 0.14, (0.01, 0.20, 0.38), Transmission_Weight=0.95, IOR=1.15),
                   [(0.029, 0.0), (0.029, 1.0), (0.001, 1.0)], 48, (xj, yj, z + 0.020))
    colonne.visible_shadow = False
    flot = _vide(R, (xj, yj, z + 0.05), 'flotteur')
    boule(flot, orpoli(), 0.022, (0, 0, 0), (1, 1, 0.45), 24, 14)
    tube(flot, orpoli(), [(0, 0, 0), (0, 0, 0.150)], 0.0026, 2, 6)
    X.etoile_taillee(flot, X.or_vivant('flot', 0.3), 0.019, 0.008, 0.007, 5, (0, 0, 0.165))
    cad = Vector((0.100, -0.030, z + 0.335))
    tour(R, laiton(), [(0.001, -0.012), (0.056, -0.012), (0.062, 0.006), (0.001, 0.010)], 72, cad, (math.pi / 2, 0, 0))
    disque(R, peinture('cadran_eau', 'cadran-email-bleu.png', (0.005, 0.02, 0.14), 0.08, 0.0, 1.0), 0.050, cad + Vector((0, -0.014, 0)))
    lunette(R, orpoli(), 0.049, cad + Vector((0, -0.013, 0)), 0.008, grains=20)
    ha = aiguille(R, orpoli(), 0.040, 0.008, cad + Vector((0, -0.020, 0)))
    tube(R, laiton(), [(0.150, 0.070, z + 0.335), (cad.x + 0.03, 0.02, cad.z), (cad.x, cad.y + 0.012, cad.z)], 0.0055, 20, 8)
    # gouttes : de vasque en vasque puis dans l'éprouvette
    chemins = []
    haut = Vector((vasques[0][0].x, vasques[0][0].y, z + 0.47))
    bec = [(vasques[0][0] + Vector((0.052, -0.012, 0.004)), vasques[1][0] + Vector((-0.030, -0.006, 0.0))),
           (vasques[1][0] + Vector((-0.060, -0.010, 0.004)), vasques[2][0] + Vector((0.020, -0.006, 0.0))),
           (vasques[2][0] + Vector((0.070, -0.008, 0.004)), Vector((xj, yj, z + 0.06)))]
    for (a, b), (p, r) in zip(bec, vasques):
        tube(R, orpoli(), [a + Vector((-0.012 if b.x > a.x else 0.012, 0, -0.004)), a, Vector((a.x + (0.006 if b.x > a.x else -0.006), a.y - 0.002, a.z - 0.006))], [0.0065, 0.0045], 16, 8)
    gouttes = [[boule(R, mat('goutte_eau', (0.55, 0.88, 1.0), 0.0, 0.0, 0.5, (0.05, 0.40, 0.65), Transmission_Weight=0.8, IOR=1.33), 0.0075, seg=16, ann=12)
                for _ in range(3)] for _ in bec]
    ondes = [tore(R, lueur('onde_eau', (0.15, 0.65, 0.90), 1.3), 0.010, 0.0011, seg=48, cotes=6) for _ in range(6)]
    # la grenouille de laiton et sa langue
    gr = _vide(R, (vasques[1][0].x + 0.040, vasques[1][0].y - 0.035, vasques[1][0].z + 0.022), 'grenouille')
    vert = mat('grenouille', (0.05, 0.36, 0.06), 0.14, 0.5, Coat_Weight=1.0)
    boule(gr, vert, 0.026, (0, 0, 0), (1.15, 1.0, 0.85), 28, 20)
    boule(gr, email('ventre', (0.80, 0.52, 0.18)), 0.020, (0, -0.012, -0.005), (1.1, 0.8, 0.8), 20, 14)
    for s in (-1, 1):
        oe, pr = _oeil(gr, (s * 0.014, -0.012, 0.022), 0.0095, (0.08, 0.02, 0.0))
        tore(oe, orpoli(), 0.0098, 0.0022, (0, 0.002, 0), (math.pi / 2, 0, 0), 24, 6)
        tube(gr, vert, [(s * 0.022, 0.004, -0.006), (s * 0.040, -0.006, -0.002), (s * 0.028, -0.024, -0.020), (s * 0.040, -0.030, -0.022)], [0.011, 0.005], 20, 8)
    tube(gr, _noir(), [(-0.016, -0.0245, 0.002), (0, -0.0285, -0.004), (0.016, -0.0245, 0.002)], 0.0016, 14, 6)
    langue = X.ruban(R, email('langue_rose', (0.80, 0.08, 0.14), 0.2), 16, 8, 'langue')
    bout = boule(R, email('langue_rose', (0.80, 0.08, 0.14), 0.2), 0.0085, seg=14, ann=10)
    eclats = _eclats(R, 8, 0.017)
    eau.parties = (surfaces, colonne, flot, ha, bec, gouttes, ondes, gr, langue, bout, eclats, z, cad, xj, yj)
    return R


def eau_action(R, n):
    surfaces, colonne, flot, ha, bec, gouttes, ondes, gr, langue, bout, eclats, z, cad, xj, yj = eau.parties

    def maj(t):
        # l'éprouvette monte, goutte à goutte ; pleine, elle se vide d'un coup et l'horloge sonne
        niv = S.courbe(t, [(0.0, 0.12), (0.80, 1.0), (0.86, 1.0), (1.0, 0.12)])
        h = 0.012 + 0.118 * niv
        colonne.scale = (1, 1, h)
        flot.location = (xj, yj, z + 0.020 + h + 0.004)
        ha.rotation_euler.y = TAU * niv * 0.92 - 0.3 + (0.18 * math.sin(TAU * 12 * t) if 0.80 < t < 0.88 else 0)
        for i, ((a, b), lot) in enumerate(zip(bec, gouttes)):
            for k, o in enumerate(lot):
                u = (t * 7 + k / 3 + i * 0.17) % 1.0
                if u < 0.45:
                    v = u / 0.45
                    p, e = a.copy(), (0.3 + 0.7 * v, 0.3 + 0.7 * v, 0.4 + 0.9 * v)
                    p.z -= 0.006 * v
                else:
                    v = (u - 0.45) / 0.55
                    fin = b.z if i < 2 else z + 0.020 + h
                    p = Vector((a.x + (b.x - a.x) * v ** 0.6, a.y + (b.y - a.y) * v, a.z - 0.006 + (fin - a.z) * v * v))
                    e = (0.85, 0.85, 1.0 + 0.7 * v)
                o.location = p
                o.scale = e
        for i, o in enumerate(ondes):
            j = i % 3
            u = (t * 7 + i // 3 * 0.5 + j * 0.17) % 1.0
            b = bec[j][1]
            o.location = (b.x, b.y, b.z - 0.002 if j < 2 else z + 0.020 + h + 0.002)
            lim = 2.4 if j < 2 else 2.2
            o.scale = [0.3 + lim * u, 0.3 + lim * u, max(0.05, 1 - u)]
            montrer(o, u < 0.85 and (j < 2 or i < 3))
        # la grenouille gobe une goutte au vol
        tir = S.courbe(t, [(0.46, 0), (0.54, 1), (0.58, 1), (0.66, 0)])
        bouche = gr.location + Vector((0, -0.028, -0.002))
        proie = bec[0][0].lerp(bec[0][1], 0.72) + Vector((0, -0.02, 0.01))
        p = bouche.lerp(proie, tir)
        montrer(langue, tir > 0.03)
        montrer(bout, tir > 0.03)
        pts = [bouche.lerp(p, i / 15) + Vector((0, 0, 0.018 * math.sin(math.pi * i / 15) * tir)) for i in range(16)]
        X.couler(langue, pts, [0.0048] * 16, 8)
        bout.location = p
        g_ = S.courbe(t, [(0.64, 0), (0.70, 1), (0.78, 1), (0.84, 0)])
        gr.scale = (1 + 0.28 * g_, 1 + 0.28 * g_, 1 + 0.18 * g_)
        _jaillir(eclats, cad + Vector((0, -0.01, 0)), t, 0.79, 0.16, 0.085, -0.02)
    return maj


# ================================================================ les bocaux de bonbons

def _os(par, m, l=0.030):
    e = _vide(par, nom='os')
    tube(e, m, [(-l * 0.5, 0, 0), (0, 0, 0), (l * 0.5, 0, 0)], l * 0.13, 6, 10)
    for sx in (-1, 1):
        for sz in (-1, 1):
            boule(e, m, l * 0.18, (sx * l * 0.53, 0, sz * l * 0.14), seg=12, ann=8)
    return e


def bocaux():
    R = O._racine('bocaux-bonbons')
    z = _socle(R, 0.22, 0.032, 'noyer')
    argent = mat('argent_poli', (0.80, 0.80, 0.86), 0.17, 1.0)
    g = random.Random(17)
    specs = [(-0.135, 0.015, 0.062, 0.175, 'os'), (0.0, -0.015, 0.078, 0.230, 'yeux'), (0.140, 0.020, 0.060, 0.155, 'etoiles')]
    bocs = []
    yeux, etoiles, os_ = [], [], []
    m_os = mat('sucre_os', (0.85, 0.74, 0.52), 0.25, 0.0, Subsurface_Weight=0.4, Subsurface_Scale=0.008, Coat_Weight=0.6)
    sucres = [_email_lum('sucre_%d' % i, c, 0.18) for i, c in enumerate(((1.0, 0.45, 0.01), (0.85, 0.05, 0.25), (0.02, 0.50, 0.65), (0.40, 0.08, 0.80), (0.15, 0.60, 0.05)))]
    for x, y, r, h, sorte in specs:
        b = _vide(R, (x, y, z), 'bocal')
        v = tour(b, _verre('bonbons_' + sorte, (0.96, 0.99, 1.0), 1.06), [(r * 0.80, 0.004), (r, 0.030), (r, h * 0.76), (r * 0.72, h * 0.90), (r * 0.66, h)], 72, fond=False, angle=70)
        v.visible_shadow = False
        tore(b, argent, r * 0.90, 0.0050, (0, 0, 0.010), seg=72)
        tore(b, argent, r * 0.68, 0.0062, (0, 0, h), seg=72)
        couv = _vide(b, (0, 0, h), 'couvercle')
        tour(couv, argent, [(r * 0.74, 0), (r * 0.76, 0.012), (r * 0.52, 0.030), (r * 0.16, 0.040), (r * 0.10, 0.050), (r * 0.20, 0.060), (0.001, 0.072)], 64)
        tore(couv, orpoli(), r * 0.74, 0.0036, (0, 0, 0.008), seg=72)
        for i in range(10):
            a = TAU * i / 10
            boule(couv, orpoli(), 0.0040, (r * 0.65 * math.cos(a), r * 0.65 * math.sin(a), 0.020), seg=8, ann=6)
        # remplissage : couches en anneaux
        pas = 0.034 if sorte == 'yeux' else 0.030
        niveau = 0.024
        couche = 0
        while niveau < h * 0.68:
            rr = r - pas * 0.62
            nb = max(3, int(TAU * rr / (pas * 0.98)))
            for i in range(nb):
                a = TAU * (i + couche * 0.5) / nb
                for dd in ((rr,) if couche % 2 else (rr,)):
                    p = (dd * math.cos(a), dd * math.sin(a), niveau + g.uniform(-0.003, 0.003))
                    devant = math.sin(a) < 0.3
                    if sorte == 'yeux':
                        e = _vide(b, p, 'bonbon_oeil')
                        boule(e, mat('dragee', (0.88, 0.80, 0.68), 0.10, 0.0, Coat_Weight=1.0), 0.0165, (0, 0, 0), seg=24, ann=16)
                        iris = g.choice(((0.01, 0.20, 0.55), (0.03, 0.35, 0.08), (0.50, 0.14, 0.01), (0.35, 0.02, 0.35)))
                        boule(e, _email_lum('iris_%d%d%d' % tuple(int(c * 99) for c in iris), iris, 0.35), 0.0122, (0, -0.0098, 0), (1, 0.62, 1), 18, 12)
                        boule(e, _noir(), 0.0056, (0, -0.0165, 0), (1, 0.42, 1), 12, 8)
                        boule(e, lueur('reflet_oeil', (1, 0.95, 0.9), 3), 0.0020, (0.005, -0.0188, 0.005), seg=8, ann=6)
                        yeux.append((e, g.uniform(-1.3, 1.3), g.uniform(-0.8, 0.8)))
                    elif sorte == 'etoiles':
                        e = _vide(b, p, 'bonbon_etoile')
                        X.etoile_taillee(e, sucres[(i + couche * 2) % 5], 0.0175, 0.0085, 0.0085)
                        e.rotation_euler = (g.uniform(-0.5, 0.5), g.uniform(-0.6, 0.6), a + math.pi / 2)
                        etoiles.append((e, e.rotation_euler.copy(), Vector(p), g.random()))
                    else:
                        e = _os(b, m_os, 0.030)
                        e.location = p
                        e.rotation_euler = (g.uniform(-0.7, 0.7), g.uniform(-0.9, 0.9), a + math.pi / 2 + g.uniform(-0.5, 0.5))
                        os_.append((e, e.rotation_euler.copy(), Vector(p), g.random()))
            niveau += pas * 0.80
            couche += 1
        bocs.append((b, couv, h, r, x, y))
    # la fugueuse : une étoile qui change de bocal
    fug = _vide(R, nom='fugueuse')
    X.etoile_taillee(fug, X.or_vivant('fugueuse', 0.5), 0.030, 0.013, 0.012)
    for s in (-1, 1):
        boule(fug, _noir(), 0.0032, (s * 0.006, -0.012, 0.002), seg=8, ann=6)
    tube(fug, _noir(), [(-0.006, -0.012, -0.005), (0, -0.013, -0.008), (0.006, -0.012, -0.005)], 0.0013, 10, 5)
    eclats = _eclats(R, 8, 0.019)
    bocaux.parties = (bocs, yeux, etoiles, os_, fug, eclats, z)
    return R


def bocaux_action(R, n):
    bocs, yeux, etoiles, os_, fug, eclats, z = bocaux.parties

    def maj(t):
        # les yeux regardent ailleurs... puis tous vers vous ; les os s'agitent ; une étoile s'évade
        fixe = S.courbe(t, [(0.18, 0), (0.24, 1), (0.74, 1), (0.82, 0)])
        for e, a, b in yeux:
            e.rotation_euler = (b * (1 - fixe), 0, a * (1 - fixe) + 0.25 * math.sin(TAU * 2 * t + a) * (1 - fixe))
        for e, rot, p, ph in os_:
            k = S.courbe(t, [(0.30, 0), (0.36, 1), (0.52, 1), (0.60, 0)])
            e.location = p + Vector((0, 0, 0.018 * k * abs(math.sin(TAU * 7 * t + ph * 9))))
            e.rotation_euler = (rot.x, rot.y + 0.5 * k * math.sin(TAU * 9 * t + ph * 7), rot.z)
        for e, rot, p, ph in etoiles:
            e.rotation_euler = (rot.x, rot.y + 0.30 * math.sin(TAU * 3 * t + ph * 7), rot.z)
        for i, (b, couv, h, r, x, y) in enumerate(bocs):
            if i == 0:
                u = S.courbe(t, [(0.30, 0), (0.36, 1), (0.50, 1), (0.58, 0)])
                couv.location.z = h + 0.020 * u * abs(math.sin(TAU * 7 * t))
                couv.rotation_euler.y = 0.14 * u * math.sin(TAU * 7 * t)
            else:
                deb = 0.42 if i == 2 else 0.46
                u = S.courbe(t, [(deb, 0), (deb + 0.08, 1), (0.78, 1), (0.88, 0)])
                couv.location = (0.030 * u * (1 if i == 2 else -1), 0, h + 0.060 * u)
                couv.rotation_euler.y = 0.55 * u * (1 if i == 2 else -1)
        # du bocal d'étoiles au bocal d'yeux et retour
        _, _, h2, _, x2, y2 = bocs[2]
        _, _, h1, _, x1, y1 = bocs[1]
        a = Vector((x2, y2 - 0.02, z + h2 * 0.75))
        b = Vector((x1, y1 - 0.02, z + h1 * 0.80))
        u = S.courbe(t, [(0.50, 0), (0.64, 1), (0.70, 1), (0.84, 0)])
        p = a.lerp(b, u) + Vector((0, -0.03 * math.sin(math.pi * u), 0.165 * math.sin(math.pi * u)))
        p.z += 0.030 * math.sin(math.pi * min(1, u * 1.2)) * (u > 0.95)
        montrer(fug, 0.49 < t < 0.86)
        fug.location = p
        fug.rotation_euler = (0, TAU * 2 * u, 0)
        _jaillir(eclats, b + Vector((0, -0.02, 0.06)), t, 0.64, 0.14, 0.075, -0.04)
    return maj


# ================================================================ la serrure en étoile

def serrure():
    R = O._racine('etoile')
    r = 0.185
    m_fer = mat('fer_noir', (0.045, 0.040, 0.055), 0.30, 0.9)
    nt = m_fer.node_tree
    if not nt.nodes.get('Bump'):
        no = nt.nodes.new('ShaderNodeTexNoise')
        no.inputs['Scale'].default_value = 120
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.4
        bp.inputs['Distance'].default_value = 0.004
        nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'], no.inputs['Vector'])
        nt.links.new(no.outputs['Fac'], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])

    def etoile7(Rr, ri):
        return etoile_pts(7, Rr, ri)
    plaque(R, m_fer, etoile7(r * 1.42, r * 0.90), 0.030, (0, 0.022, 0), ch=0.007)
    c = etoile7(r * 1.40, r * 0.90)
    for i in range(14):
        a, b = c[i], c[(i + 1) % 14]
        tube(R, orpoli(), [(a[0], 0.004, a[1]), (b[0], 0.004, b[1])], 0.0060, 2, 8)
    for i in range(7):
        a = math.pi / 2 + TAU * i / 7
        boule(R, orpoli(), 0.015, (r * 1.40 * math.cos(a), 0.008, r * 1.40 * math.sin(a)), seg=20, ann=14)
    tour(R, m_fer, [(r * 0.50, -0.010), (r, -0.010), (r, 0.014), (r * 0.50, 0.014), (r * 0.50, -0.010)], 96, rot=(math.pi / 2, 0, 0), fond=False)
    lunette(R, orpoli(), r * 0.97, (0, -0.010, 0), 0.010, grains=42)
    # sept verrous
    verrous = []
    for i in range(7):
        a = math.pi / 2 + TAU * i / 7
        e = _vide(R, (0, -0.018, 0), 'verrou')
        e.rotation_euler.y = -(a - math.pi / 2)
        v = _vide(e, nom='pene')
        tube(v, laiton(), [(0, 0, r * 0.74), (0, 0, r * 1.17)], 0.0115, 2, 16)
        boule(v, orpoli(), 0.0135, (0, 0, r * 1.17), (1, 1, 1.2), 20, 14)
        tore(v, orpoli(), 0.0125, 0.0040, (0, 0, r * 0.82), seg=32, cotes=8)
        for h in (r * 0.86, r * 1.03):
            boite(e, m_fer, (0.038, 0.032, 0.018), (0, 0.006, h), 0.004)
            for s in (-1, 1):
                boule(e, orpoli(), 0.0042, (s * 0.013, -0.012, h), seg=10, ann=8)
        gem = _email_lum('gemme_verrou_%d' % i, ((1.0, 0.05, 0.05), (1.0, 0.35, 0.01), (0.9, 0.7, 0.02), (0.03, 0.75, 0.15), (0.02, 0.55, 0.8), (0.05, 0.12, 1.0), (0.5, 0.05, 0.9))[i], 0.1)
        boule(R, gem, 0.015, (r * 1.24 * math.cos(a + math.pi / 7) * 0.88, -0.010, r * 1.24 * math.sin(a + math.pi / 7) * 0.88), (1, 0.6, 1), 10, 8)
        tore(R, orpoli(), 0.0155, 0.0036, (r * 1.091 * math.cos(a + math.pi / 7), -0.009, r * 1.091 * math.sin(a + math.pi / 7)), (math.pi / 2, 0, 0), 32, 8)
        verrous.append((v, gem))
    # couronnes dentées
    rouages = [(engrenage(R, vieux(), r * 0.72, 56, 0.008, (0, -0.014, 0), rayons=0), 1.0)]
    anneau = _vide(R, (0, -0.026, 0), 'anneau')
    tore(anneau, orpoli(), r * 0.56, 0.0085, (0, 0, 0), (math.pi / 2, 0, 0), 128, 10)
    for i in range(21):
        a = TAU * i / 21
        if i % 3 == 0:
            X.etoile_taillee(anneau, orpoli(), 0.012, 0.005, 0.006, 4, (r * 0.56 * math.cos(a), -0.009, r * 0.56 * math.sin(a)))
        else:
            boule(anneau, laiton(), 0.0048, (r * 0.56 * math.cos(a), -0.008, r * 0.56 * math.sin(a)), seg=10, ann=8)
    for i in range(7):
        a = math.pi / 2 + TAU * (i + 0.5) / 7
        rouages.append((engrenage(R, laiton() if i % 2 else orpoli(), 0.022, 11, 0.007, (r * 0.66 * math.cos(a), -0.022, r * 0.66 * math.sin(a)), rayons=4), -56 / 11 if i % 2 else 56 / 11))
    # au cœur : un petit ciel, derrière sept lames en iris
    rc = r * 0.50
    disque(R, X.degrade('ciel', [(0.0, (0.85, 0.32, 0.04)), (0.28, (0.22, 0.03, 0.18)), (0.7, (0.010, 0.012, 0.09)), (1.0, (0.002, 0.002, 0.02))], rc, 1.0), rc, (0, 0.004, 0))
    ciel = _vide(R, (0, -0.002, 0), 'ciel')
    g = random.Random(31)
    ms = [lueur('astre_%d' % i, c, f) for i, (c, f) in enumerate((((1.0, 0.55, 0.10), 3.0), ((0.25, 0.55, 1.0), 3.0), ((1.0, 0.20, 0.35), 2.6)))]
    for i in range(240):
        u = g.random()
        bras = i % 3
        a = TAU * bras / 3 + u * 5.2 + g.gauss(0, 0.18)
        d = rc * 0.92 * u + g.gauss(0, 0.003)
        boule(ciel, ms[i % 3], g.uniform(0.0008, 0.0026) * (1.4 - u * 0.6), (d * math.cos(a), 0, d * math.sin(a)), seg=6, ann=4)
    boule(ciel, lueur('astre_coeur', (1.0, 0.55, 0.12), 4.0), 0.011, (0, -0.002, 0), seg=20, ann=14)
    lames = []
    for i in range(7):
        a = TAU * i / 7
        e = _vide(R, (rc * math.cos(a), -0.020 - i * 0.0007, rc * math.sin(a)), 'lame')
        c = []
        cx, cz_ = -rc * math.cos(a), -rc * math.sin(a)
        da = math.pi / 7 * 1.16
        pts = [(cx, cz_), (0, 0)]
        pts = [(cx, cz_)] + [(rc * 1.02 * math.cos(a - da + 2 * da * k / 8) - rc * math.cos(a), rc * 1.02 * math.sin(a - da + 2 * da * k / 8) - rc * math.sin(a)) for k in range(9)]
        plaque(e, mat('lame_%d' % (i % 2), (0.65, 0.33, 0.07) if i % 2 else (0.80, 0.50, 0.12), 0.26, 1.0), pts, 0.0025, ch=0.0006)
        tube(e, orpoli(), [(x, -0.002, h) for x, h in (pts[1], pts[0])], 0.0028, 2, 6)
        rinceau(e, fer(), (cx * 0.40, -0.004, cz_ * 0.40), 0.014, (0, -(a + math.pi / 2), 0))
        lames.append((e, a))
    tore(R, orpoli(), rc * 1.04, 0.0105, (0, -0.024, 0), (math.pi / 2, 0, 0), 128, 12)
    # le trou de serrure, porté par un petit médaillon, et la clé à sept dents
    med = _vide(R, (0, -0.040, 0), 'medaillon')
    tour(med, laiton(), [(0.001, -0.006), (0.026, -0.005), (0.030, 0.002), (0.001, 0.007)], 48, rot=(math.pi / 2, 0, 0))
    lunette(med, orpoli(), 0.026, (0, -0.006, 0), 0.0045, grains=14)
    trou = lueur('trou_et', (1.0, 0.45, 0.04), 2.0)
    boule(med, trou, 0.0075, (0, -0.0085, 0.005), (1, 0.25, 1), 20, 12)
    plaque(med, trou, [(-0.0048, 0.004), (0.0048, 0.004), (0.0075, -0.015), (-0.0075, -0.015)], 0.002, (0, -0.0085, 0), ch=0)
    cle = _vide(R, nom='cle_et')
    tube(cle, orpoli(), [(0, -0.100, 0), (0, 0.0, 0)], 0.0075, 2, 12)
    tore(cle, orpoli(), 0.030, 0.0082, (0, -0.128, 0), (0, math.pi / 2, 0), 48, 12)
    X.etoile_taillee(cle, X.or_vivant('cle_etoile', 0.4), 0.018, 0.008, 0.007, 7, (0, -0.128, 0))
    for i in range(7):
        boite(cle, laiton(), (0.004, 0.007, 0.012 + 0.006 * (i % 3)), (0, -0.008 - i * 0.009, -0.010 - 0.003 * (i % 3)), 0.001)
    tore(cle, laiton(), 0.0105, 0.0036, (0, -0.095, 0), (math.pi / 2, 0, 0), 24, 8)
    L = _lampe(R, (1.0, 0.50, 0.20), 0.0, (0, -0.09, 0), 0.04, 'ciel_l')
    eclats = _eclats(R, 14, 0.024)
    serrure.parties = (verrous, rouages, anneau, ciel, lames, med, cle, L, eclats, trou, r)
    return R


def serrure_action(R, n):
    verrous, rouages, anneau, ciel, lames, med, cle, L, eclats, trou, r = serrure.parties

    def maj(t):
        # la clé arrive, entre, tourne ; les verrous sautent un à un ; le ciel paraît ; tout claque
        k = S.courbe(t, [(0.0, 0), (0.08, 0), (0.20, 1), (0.80, 1), (0.95, 0)])
        loin = Vector((0.125, -0.16, -0.155))
        pres = Vector((0, -0.045, -0.004))
        ouvre = S.courbe(t, [(0.40, 0), (0.56, 1.06), (0.60, 1.0), (0.80, 1.0), (0.84, -0.03), (0.87, 0)])
        p = loin.lerp(pres, k)
        # la clé reste sur le côté pendant que le ciel est ouvert
        cote = S.courbe(t, [(0.36, 0), (0.46, 1), (0.84, 1), (0.93, 0)])
        p = p.lerp(Vector((0.160, -0.09, -0.200)), cote)
        cle.location = p
        tourne = S.courbe(t, [(0.21, 0), (0.32, 1), (0.93, 1), (0.99, 0)])
        cle.rotation_euler = (0.35 * (1 - k) + 0.9 * cote, TAU * tourne, 0.55 * (1 - k) + 0.8 * cote)
        med.rotation_euler.y = TAU * tourne
        med.location = (0, -0.040, -0.205 * S.courbe(t, [(0.36, 0), (0.46, 1), (0.84, 1), (0.93, 0)]))
        for i, (v, gem) in enumerate(verrous):
            o = S.courbe(t, [(0.26 + i * 0.022, 0), (0.29 + i * 0.022, 1.15), (0.31 + i * 0.022, 1), (0.84, 1), (0.86, 0)])
            v.location.z = -0.040 * o
            gem.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.08 + 1.6 * min(1, max(0, o))
        tour_ = S.courbe(t, [(0.24, 0), (0.56, 1), (0.82, 1), (0.88, 0)])
        for e, q in rouages:
            e.rotation_euler.y = TAU / 7 * tour_ * q
        anneau.rotation_euler.y = -TAU / 7 * 2 * tour_
        for e, a in lames:
            o = max(0.0, ouvre)
            e.rotation_euler.y = -0.9 * o
            e.scale = (1 - 0.84 * min(1.0, o),) * 3
        ciel.rotation_euler.y = TAU / 3 * t * 2
        L.energy = 0.8 * max(0, ouvre)
        force_lueur(trou, 1.2 + 2.5 * S.courbe(t, [(0.18, 0), (0.24, 1), (0.40, 1), (0.46, 0)]))
        _jaillir(eclats, (0, -0.07, 0), t, 0.55, 0.20, r * 1.15)
        secousse = math.sin(TAU * 40 * t) * S.courbe(t, [(0.83, 0), (0.845, 1), (0.89, 0)])
        anneau.location = (0.006 * secousse, -0.026, 0)
    return maj


# ================================================================ inscription

MERVEILLES = {
    'caisse': _f('Le tiroir-caisse s\'ouvre : des boutons, une dent, un ticket de manège.', 'mécaniques', caisse, caisse_action,
                 'touches, manivelle, « ding », grelots de boutons', 'étincelles', 'comptoir', az=20, el=27, pose=0.72),
    'chat': _f('Le chat porte-bonheur lève la patte. Il pleut des sous.', 'automate', chat, chat_action,
               'grelot, trois « miaou » de porcelaine, pièces', 'pluie de pièces', 'comptoir', az=8, el=9, pose=0.66),
    'manette': _f('Tu tires la grosse manette… tout s\'allume, éclair, petit rire de savant !', 'instruments', manette, manette_action,
                  'clac, bourdonnement, crépitements, petit rire', 'arcs électriques bleus', 'laboratoire caché', az=14, el=15, pose=0.62),
    'zeppelin': _f('Un petit dirigeable rayé fait sa tournée de nuit.', 'curiosités', zeppelin, zeppelin_action,
                   'hélice, corne lointaine, « ploc » du courrier', 'faisceau et fenêtres', 'palier des horloges', az=4, el=13, pose=0.60),
    'roue': _f('La roue des saisons. Chacune laisse tomber quelque chose.', 'horloges', roue, roue_action,
               'quatre clochettes, une par saison', 'pétales, pollen, feuilles, neige', 'mur des horloges', images=36, cadence=9, az=5, el=7, pose=0.16),
    'eau': _f('L\'horloge à eau goutte : plic, plic. Quelqu\'un en profite.', 'horloges', eau, eau_action,
              'plic, plic, « slurp », puis une chasse et un carillon', 'gouttes', 'table de météo', az=7, el=13, pose=0.55),
    'bocaux-bonbons': _f('Des bonbons en forme d\'yeux, d\'étoiles et de petits os. Ils vous ont vu.', 'curiosités', bocaux, bocaux_action,
                         'verre, cliquetis d\'os, « hop » d\'étoile', 'étoile évadée', 'comptoir', az=0, el=12, pose=0.60),
    'etoile': _f('La serrure en étoile… tu as peut-être sa clé ?', 'serrures', serrure, serrure_action,
                 'clé, sept déclics, souffle d\'étoiles, claquement', 'ciel dans la serrure', 'couloir de la porte ronde', az=9, el=5, sol=None, pose=0.66),
}
