#!/usr/bin/env python3
"""Planches de controle ID8 Road : maquette v10 (haut) vs rendu code (bas),
plus zooms gauche/droit 2x du rendu code. Usage : python3 tools/make_id8_comparisons.py"""
import os
from PIL import Image, ImageDraw

ROOT = __file__.rsplit('/tools/', 1)[0]
V10 = os.environ.get('ID8_MAQUETTE_DIR', '/home/hatch/workspace/bmw-design/maquette-v10')

for scene, ref in [('ville', 'capture-v10.png'), ('autoroute', 'capture-v10-autoroute.png')]:
    top = Image.open(f'{V10}/{ref}').convert('RGB')
    bottom = Image.open(f'{ROOT}/previews/id8_road_{scene}.png').convert('RGB')
    sheet = Image.new('RGB', (1920, 720 * 2 + 36), (10, 10, 12))
    sheet.paste(top, (0, 0))
    sheet.paste(bottom, (0, 720 + 36))
    d = ImageDraw.Draw(sheet)
    d.text((16, 726), f'HAUT maquette v10  |  BAS rendu code {scene}', fill=(255, 255, 255))
    sheet.save(f'{ROOT}/previews/id8_road_compare_{scene}.png')

ville = Image.open(f'{ROOT}/previews/id8_road_ville.png').convert('RGB')
ville.crop((0, 0, 640, 720)).resize((1280, 1440), Image.NEAREST).save(
    f'{ROOT}/previews/id8_road_zoom_gauche.png')
ville.crop((1280, 0, 1920, 720)).resize((1280, 1440), Image.NEAREST).save(
    f'{ROOT}/previews/id8_road_zoom_droit.png')
print('comparaisons + zooms dans previews/')
