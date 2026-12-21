"""El icono del mapa y el aviso de montar desde los originales grandes de David, con todo su detalle (2026-12-21).

El icono estaba a 24×24 y el botón lo enseña a 36: salía ampliado una vez y media. El aviso, a 32×32, perdía el estribo.
Igual que `make-delfines-y-silla.py`, cada punto lleva el color MÁS REPETIDO de su casilla del original, no la mezcla.
Icono: 36×36, justo como lo enseña el botón. Aviso: los 48×44 cuadraditos del original, en 48×48 con los cascos abajo.

Uso, desde game/: python scripts/make-iconos-mapa-montar.py <carpeta de salida>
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


def drawing(name):
    a = np.asarray(Image.open(ART / f'originales/{name}.png').convert('RGBA'))
    x0, y0, x1, y1 = Image.fromarray(a[..., 3] >= 128).getbbox()
    return a[y0:y1, x0:x1]


def even(length, n):
    return np.linspace(0, length, n + 1).astype(int)


def pixels(a, xs, ys):
    return Image.fromarray(tools['merge_tones'](tools['reduce'](a, xs, ys), 24))


a = drawing('icono-mapa')
pixels(a, even(a.shape[1], 36), even(a.shape[0], 36)).save(OUT / 'icono-mapa.png')

a = drawing('aviso-montar')
rgb = np.where(a[..., 3:] >= 128, a[..., :3], 0).astype(float)
dx, dy = (np.abs(np.diff(rgb, axis=k)).sum(2) for k in (1, 0))
horse = pixels(a, tools['cuts'](np.where(dx > 40, dx, 0).sum(0), 0, a.shape[1], 15, 26), tools['cuts'](np.where(dy > 40, dy, 0).sum(1), 0, a.shape[0], 15, 26))
assert horse.width <= 48 and horse.height <= 48, horse.size
sheet = Image.new('RGBA', (48, 48))
sheet.paste(horse, ((48 - horse.width) // 2, 48 - horse.height))
sheet.save(OUT / 'aviso-montar.png')
print('icono-mapa 36×36; aviso-montar', horse.size, 'en 48×48')
