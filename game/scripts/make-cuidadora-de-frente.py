"""Rehace la fila de frente de la cuidadora montada (prueba de David del 2026-12-21): antes su cabeza tapaba las orejas
del caballo y sus piernas quedaban a los lados de la cara. Ahora va más alta, con el cuerpo detrás de las orejas y las
piernas a los costados. Las otras 3 filas del dibujo de David no se tocan. Se puede repetir (parte del arte importado).

Uso, desde game/ con el arte importado: python scripts/make-cuidadora-de-frente.py <carpeta de salida>
"""
import sys
from pathlib import Path
from PIL import Image

ART = Path('public/art')
DONE = Path('../../zooesponji-private/art-work/terminados')
LINE, BLUE, DARK, BOOT = (65, 64, 64, 255), (61, 98, 139, 255), (53, 90, 137, 255), (83, 66, 54, 255)
out = Path(sys.argv[1])
keeper = Image.open(ART / 'keeper.png').convert('RGBA').crop((16, 0, 32, 31))
# Cabeza y cuerpo, sin las piernas de andar.
body = keeper.crop((0, 0, 16, 30))
for suffix in ['', '-lucero', '-tizon', '-mancha']:
    horse = Image.open(ART / f'animal-caballo{suffix}.png').convert('RGBA')
    sheet = Image.open(DONE / f'cuidadora-montada{suffix}.png').convert('RGBA')
    for col in range(3):
        up = 1 if col == 1 else 0
        frame = Image.new('RGBA', (32, 48))
        frame.alpha_composite(body, (8, 0))
        moved = Image.new('RGBA', (32, 48))
        moved.paste(frame.crop((0, 0, 32, 46)).copy(), (0, 0))
        frame = Image.new('RGBA', (32, 48))
        dy = -1 - up
        for y in range(48):
            for x in range(32):
                p = moved.getpixel((x, y))
                if p[3] and 0 <= y + dy < 48:
                    frame.putpixel((x, y + dy), p)
        # Las piernas: el muslo sale del cuerpo y la pantorrilla baja por el costado, con su bota.
        for y0, cells in enumerate([
            [(9, LINE), (10, BLUE), (11, BLUE)],
            [(8, LINE), (9, BLUE), (10, BLUE), (11, DARK)],
            [(8, LINE), (9, BLUE), (10, DARK)],
            [(8, LINE), (9, BLUE), (10, DARK)],
            [(8, LINE), (9, BLUE), (10, DARK)],
            [(8, LINE), (9, BOOT), (10, BOOT)],
            [(8, LINE), (9, BOOT), (10, BOOT)],
            [(8, LINE), (9, LINE), (10, LINE)],
        ]):
            for x, c in cells:
                for xx in (x, 31 - x):
                    frame.putpixel((xx, 31 - up + y0), c)
        legs = frame.crop((0, 33 - up, 32, 48))
        frame.alpha_composite(horse.crop((col * 32, 0, col * 32 + 32, 32)), (0, 16))
        # De la rodilla abajo, por delante del costado del caballo.
        frame.alpha_composite(legs.crop((0, 0, 11, 15)), (0, 33 - up))
        frame.alpha_composite(legs.crop((21, 0, 32, 15)), (21, 33 - up))
        sheet.paste(frame, (col * 32, 0))
    sheet.save(out / f'cuidadora-montada{suffix}.png')
    print('hecho', suffix or '-canela')
