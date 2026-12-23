"""Dibuja la espalda de la pantera (prueba de David del 2026-12-21). La que había era la cara de frente del leopardo del
pack en negro, sin ojos: al andar hacia arriba parecía una cara vacía. Ahora: nuca con las orejas, lomo y la cola
colgando, que se mueve al andar. Y en la fila de frente, el ojo verde de su derecha estaba un punto más afuera que el otro:
se pone simétrico. El resto de `pantera.png` no cambia. Se puede repetir.

Uso, desde game/: python scripts/make-pantera-espalda.py <hoja de entrada> <hoja de salida>
"""
import sys
from PIL import Image

COLOURS = {'a': '14121a', 'b': '201d28', 'c': '302c3a', 't': '464052'}
STEP = [
    '.....aa..aa.....',
    '....abbaabba....',
    '....abccccba....',
    '....acccccca....',
    '....acccccca....',
    '...abccccccba...',
    '...aabbbbbbaa...',
    '....aaccccaa....',
    '...aaccccccaa...',
    '...abccccccba...',
    '..aaccbaabccca..',
    '..accbattabcca..',
    '...acbattabca...',
    '...acattaacaa...',
    '...abattacccba..',
    '....aaaaabbcca..',
    '.........aaaa...',
]
STILL = [
    '.....aa..aa.....',
    '....abbaabba....',
    '....abccccba....',
    '....acccccca....',
    '....acccccca....',
    '...abccccccba...',
    '...abccccccba...',
    '....aabbbbaa....',
    '...aaccccccaa...',
    '..aabccccccbaa..',
    '..accbcaacbcca..',
    '..accbattabcca..',
    '...acbattabca...',
    '...acbattabca...',
    '...acaattaaca...',
    '...accattacca...',
    '...abbaaaabba...',
    '....aa....aa....',
]
sheet = Image.open(sys.argv[1]).convert('RGBA')
assert sheet.size == (72, 96), sheet.size
sheet.paste((0, 0, 0, 0), (0, 0, 72, 24))
for col, rows in enumerate([STEP, STILL, [r[::-1] for r in STEP]]):
    top = 24 - len(rows)
    for y, row in enumerate(rows):
        assert len(row) == 16, row
        for x, ch in enumerate(row):
            if ch != '.':
                sheet.putpixel((col * 24 + 4 + x, top + y), (*bytes.fromhex(COLOURS[ch]), 255))
# Ojo derecho de frente (fila de abajo): el verde, en el punto simétrico del izquierdo; donde estaba, pelo.
GREEN, FUR = (0x76, 0xE0, 0x56, 255), (0x30, 0x2C, 0x3A, 255)
for col, y in ((0, 84), (1, 83), (2, 84)):
    x = col * 24 + 4 + 9
    if sheet.getpixel((x + 1, 72 + y - 72)) == GREEN:
        sheet.putpixel((x, y), GREEN)
        sheet.putpixel((x + 1, y), FUR)
sheet.save(sys.argv[2])
