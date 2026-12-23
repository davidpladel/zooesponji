"""Rehace la cara de frente del pavo real (prueba de David del 2026-12-21): los ojos se habían ido a los lados y se
juntaban con el contorno, como dos moratones. Ahora la cara es simétrica en los 6 fotogramas en que mira de frente (los
3 de andar hacia abajo y los 3 de abrir la cola). El resto del dibujo no se toca. Se puede repetir.

Uso, desde game/: python scripts/make-pavo-ojos.py <hoja de entrada> <hoja de salida>
"""
import sys
from PIL import Image

INK, BLUE, BEAK, EYE, WHITE = '30353e', '2f6a84', 'e1cc57', '141b2a', 'f4f4f0'
COLOURS = {'c': INK, 'g': BLUE, 'b': BEAK, 'e': EYE, 'w': WHITE}
# «.» deja el píxel como estaba.
FACE = [
    '.cgggggc.',
    'cgwgggwgc',
    'cgegggegc',
    'cggbbbggc',
    '.cggbggc.',
]
# Fotograma (fila, columna) y dónde va la esquina de arriba a la izquierda de la cara.
PLACES = {(0, 0): (11, 17), (0, 1): (11, 17), (0, 2): (11, 17), (4, 0): (11, 17), (4, 1): (12, 15), (4, 2): (11, 15)}

sheet = Image.open(sys.argv[1]).convert('RGBA')
assert sheet.size == (96, 160), sheet.size
for (row, col), (x0, y0) in PLACES.items():
    for dy, line in enumerate(FACE):
        for dx, ch in enumerate(line):
            if ch != '.':
                rgb = bytes.fromhex(COLOURS[ch])
                sheet.putpixel((col * 32 + x0 + dx, row * 32 + y0 + dy), (*rgb, 255))
# Con la cola abierta, el pico bajaba un píxel de más por el cuello.
for col, x in ((1, 16), (2, 15)):
    for dx in (0, 1):
        sheet.putpixel((col * 32 + x + dx, 4 * 32 + 20), (*bytes.fromhex(BLUE), 255))
sheet.save(sys.argv[2])
