#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
"""Ajoute les lettres accentuees, le grec et le cyrillique aux polices du kit (label, bold et light).

Le kit ne contient que l'ASCII : "Reglages", "Degrade", titres de chansons sans
accents. La police est la meme (Ubuntu Sans, largeur 85), donc les nouvelles
lettres ont exactement la meme taille et la meme graisse que celles du kit. Les
lettres existantes ne sont pas touchees : les nouvelles sont ajoutees dessous.

    python3 tools/ajoute_accents.py UbuntuSans[wdth,wght].ttf

A relancer apres une mise a jour du kit (tools/vendor_kit.sh). Sans effet si
les lettres sont deja la. Police : github.com/google/fonts, dossier ufl/ubuntusans.
"""
import base64, json, os, sys, zlib
from PIL import Image, ImageDraw, ImageFont

DOSSIER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit', 'runtime', 'fonts')
ESPACE = 0.25          # en part de la taille ; celui du kit (0,187) collait les mots au compteur
GRAISSE = {'label': 400, 'bold': 700, 'light': 300}
# Latin complet (francais, espagnol, allemand, nordique, polonais, turc...), grec
# et cyrillique : la meme liste que AFFICHABLE dans apps/arcana/draw.js.
LETTRES = [chr(c) for c in list(range(0xA1, 0x180)) + list(range(0x386, 0x3CF)) + list(range(0x400, 0x460)) + [0x490, 0x491]] + list('‘’“”„•™')


def complete(chemin, famille, ttf):
    j = json.load(open(chemin, encoding='utf-8'))
    ajoutes = 0
    # light existe aussi en 110 px, mais avec les chiffres seulement : agrandi par
    # l'ecran de la voiture, un mot y perdrait ses lettres. On garde les tailles completes.
    completes = [s for s in j['sizes'] if str(ord('e')) in s['glyphs']]
    retire = len(completes) < len(j['sizes'])
    j['sizes'] = completes
    for s in j['sizes']:
        large = round(s['size'] * ESPACE, 2)
        if s['glyphs']['32'][6] != large:
            s['glyphs']['32'][6] = large
            retire = True
        f = ImageFont.truetype(ttf, s['size'])
        f.set_variation_by_axes([85, GRAISSE[famille]])
        for temoin in 'aeHO0':                        # meme police, sinon on ne touche a rien
            assert abs(f.getlength(temoin) - s['glyphs'][str(ord(temoin))][6]) < 0.1, 'police differente'
        vide = f.getmask('\uffff').getbbox(), round(f.getlength('\uffff'), 2)
        L, H = s['atlasW'], s['atlasH']
        x, y, haut, neufs = 0, H, 0, []
        for ch in LETTRES:
            if str(ord(ch)) in s['glyphs'] or (f.getmask(ch).getbbox(), round(f.getlength(ch), 2)) == vide:
                continue
            b = f.getbbox(ch, anchor='ls')
            w, h = b[2] - b[0], b[3] - b[1]
            if w <= 0 or h <= 0:
                continue
            if x + w > L:
                x, y, haut = 0, y + haut + 1, 0
            im = Image.new('L', (w, h), 0)
            ImageDraw.Draw(im).text((-b[0], -b[1]), ch, font=f, fill=255, anchor='ls')
            neufs.append((im, x, y))
            s['glyphs'][str(ord(ch))] = [x, y, w, h, b[0], b[1], round(f.getlength(ch), 2)]
            x, haut = x + w + 1, max(haut, h)
        if not neufs:
            continue
        ajoutes += len(neufs)
        atlas = Image.new('L', (L, y + haut + 1), 0)
        atlas.paste(Image.frombytes('L', (L, H), zlib.decompress(base64.b64decode(s['alpha']))), (0, 0))
        for im, px, py in neufs:
            atlas.paste(im, (px, py))
        s['atlasH'] = atlas.height
        s['alpha'] = base64.b64encode(zlib.compress(atlas.tobytes(), 9)).decode()
    if ajoutes or retire:
        json.dump(j, open(chemin, 'w', encoding='utf-8', newline='\n'), separators=(',', ':'))
    return ajoutes


if __name__ == '__main__':
    for fam in GRAISSE:
        p = os.path.join(DOSSIER, fam + '.json')
        avant = os.path.getsize(p)
        print(fam, ':', complete(p, fam, sys.argv[1]), 'lettres,', avant // 1024, '->', os.path.getsize(p) // 1024, 'Kio')
