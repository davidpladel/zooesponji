"""El fondo de la pecera (320×180) desde el original grande de David (2026-12-22).

Cada punto lleva el color MÁS REPETIDO de su casilla del original, como en `make-delfines-y-silla.py`. La reducción de
antes juntaba colores: los corales morados salían grises, el amarillo naranja y la espuma color crema. Después hay que
rehacer los corales que se mecen con `make-pecera-viva.py`, que salen de este fondo. El edificio del acuario se probó igual
y salía con las líneas de las ventanas más rotas que el que ya hay: no se toca.

Uso, desde game/: python scripts/make-pecera.py <carpeta de salida>
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

ART = Path('../../zooesponji-private/art-work')
OUT = Path(sys.argv[1])
# Las funciones de reducir son las de los delfines; ese guion trabaja nada más cargarse, así que se toma solo su parte.
tools = {}
code = Path(__file__).with_name('make-delfines-y-silla.py').read_text(encoding='utf-8').split('\ndef load(name)')[0]
exec(compile(code, 'make-delfines-y-silla.py', 'exec'), tools)


def shrink(a, w, h, limit):
    xs, ys = (np.linspace(0, n, k + 1).astype(int) for n, k in ((a.shape[1], w), (a.shape[0], h)))
    return Image.fromarray(tools['merge_tones'](tools['reduce'](a, xs, ys), limit))


tank = np.asarray(Image.open(ART / 'originales/pecera-delfines.png').convert('RGBA'))
o = np.asarray(shrink(tank, 320, 180, 24).convert('RGB')).copy()
# Donde cambia la franja de agua (por debajo de los rayos), cada fila va de un solo color: si no, quedaban puntitos.
water = [tuple(o[y, 160]) for y in (75, 100, 140)]
for y in range(72, 160):
    masks = [(o[y] == c).all(1) for c in water]
    best = max(range(3), key=lambda k: masks[k].sum())
    o[y, np.any(masks, 0)] = water[best]
Image.fromarray(o).save(OUT / 'pecera-delfines.png')
