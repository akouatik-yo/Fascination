#!/usr/bin/env python3
"""Lit un fichier de remarques (briques/remarques, § 5) : images, sons et texte, avec la transcription des notes vocales.
     python3 -I remarques.py remarques-*.html [--sortie dossier] [--modele nom ou dossier]
   Demande faster-whisper et ffmpeg. Tout se passe sur la machine : aucun son n'est envoyé ailleurs.
   Écrit <sortie>/REMARQUES.md (à lire), <sortie>/<n>.{jpg,webp,ogg…} et rend la liste à l'écran."""
import argparse, base64, json, os, re, sys

MOTS = ("Bonjour Kaléi. Visite du manoir et de l'île : hall, sablier, salon du feu, cheminée, bibliothèque, cathédrale, verrière, galerie des portraits, chambre du tisserand, "
        "combles, tour de l'horloge, observatoire, tour de la foudre, caves, champignonnière, salle du cube, jetée, phare, lagon, dunes, marais, bois tordu, jardins, labyrinthe. "
        "Modules : Astéria, Nimbus, Fracas, Patatras, Badaboum, Aquarêve, Arachnofolies, Égide, Nouk et Lumi, Paillasse et Compagnie, Le Temps des rouages, murmuration, lucioles.")

def octets(v):
    """data:type;base64,… ou base64 nu → (type, octets)"""
    m = re.match(r'data:([^,]*?)(?:;base64)?,(.*)$', v, re.S)
    return (m.group(1).split(';')[0], base64.b64decode(m.group(2))) if m else ('', base64.b64decode(v))

def onde(p):
    import numpy, subprocess
    return numpy.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout, dtype='float32')

def main():
    a = argparse.ArgumentParser(); a.add_argument('fichiers', nargs='+'); a.add_argument('--sortie', default='remarques'); a.add_argument('--modele', default='small'); o = a.parse_args()
    os.makedirs(o.sortie, exist_ok=True); modele = None; lignes = []; vus = set()
    for f in o.fichiers:
        t = open(f, encoding='utf-8').read(); m = re.search(r'<script[^>]*id="donnees"[^>]*>(.*?)</script>', t, re.S)
        if not m: print('pas de données dans', f, file=sys.stderr); continue
        d = json.loads(m.group(1)); L = d['remarques'] if isinstance(d, dict) else d
        for r in L:
            if r['id'] in vus: continue
            vus.add(r['id']); n = '%03d' % r.get('n', len(vus)); son = None; images = []
            for cle in ('image', 'detail', 'audio'):
                v = r.get(cle); v = v.get('data') if isinstance(v, dict) else v
                if not isinstance(v, str) or not v: continue
                ty, b = octets(v); p = os.path.join(o.sortie, f"{n}{'' if cle != 'detail' else '-detail'}.{ty.split('/')[-1].split('+')[0] or 'bin'}"); open(p, 'wb').write(b)
                if cle == 'audio': son = p
                else: images.append(p)
            dit = ''
            if son:
                if modele is None:
                    from faster_whisper import WhisperModel
                    modele = WhisperModel(o.modele, device='cpu', compute_type='int8')
                try: dit = ' '.join(s.text.strip() for s in modele.transcribe(onde(son), language='fr', initial_prompt=MOTS, vad_filter=True, condition_on_previous_text=False)[0])
                except Exception as e: dit = f'[son illisible : {e}]'
            ou, vise = r.get('ou') or {}, r.get('visee')
            lignes.append(f"## {n} · {' · '.join(str(ou[k]) for k in ('lieu', 'vue', 'module') if ou.get(k))} · {r.get('t', '')}\n"
                + (f"Visé : {json.dumps(vise, ensure_ascii=False)}\n" if vise else '') + (f"Écrit : {r['texte']}\n" if r.get('texte') else '') + (f"Dit ({r.get('duree', '?')} s) : {dit or '[rien entendu]'}\n" if son else '')
                + (f"Images : {', '.join(images)}\n" if images else ''))
        if isinstance(d, dict) and d.get('joint'): lignes.append('## Joint au fichier\n' + json.dumps(d['joint'], ensure_ascii=False, indent=1) + '\n')
    s = '\n'.join(lignes); open(os.path.join(o.sortie, 'REMARQUES.md'), 'w', encoding='utf-8').write(s); print(s)
if __name__ == '__main__': main()
