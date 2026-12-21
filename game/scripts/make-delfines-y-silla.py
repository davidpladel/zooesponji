"""Reduce los delfines y la silla de montar desde los originales grandes de David sin emborronarlos (2026-12-21).

Cada punto del dibujo pequeño lleva el color MÁS REPETIDO de su casilla del original, nunca la mezcla de todos (que es
lo que borraba el contorno, el brillo de los ojos y la lengua). Delfines: a 48×32 (cristal, tienda) y a 96×64 (pecera y
libro). Silla: su original tiene 22×24 cuadraditos de tamaño desigual; se buscan sus bordes y se guarda uno por uno. El
tronco lleva encima esa misma silla. Se puede repetir.

Uso, desde game/: python scripts/make-delfines-y-silla.py <carpeta de salida>
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

ART = Path('../../zooesponji-private/art-work')
OUT = Path(sys.argv[1])


def cell(c):
    c = c.reshape(-1, 4)
    solid = c[:, 3] >= 128
    if solid.sum() * 2 < len(c):
        return (0, 0, 0, 0)
    p = c[solid][:, :3].astype(int)
    _, idx, n = np.unique((p + 12) // 24, axis=0, return_inverse=True, return_counts=True)
    return (*np.median(p[idx.ravel() == n.argmax()], axis=0).astype(int), 255)


def reduce(a, xs, ys):
    return np.array([[cell(a[y0:y1, x0:x1]) for x0, x1 in zip(xs, xs[1:])] for y0, y1 in zip(ys, ys[1:])], np.uint8)


def merge_tones(o, limit):
    """Junta los tonos casi iguales (el ruido del original) en el más usado."""
    m = o[..., 3] > 0
    tones, n = np.unique(o[m][:, :3], axis=0, return_counts=True)
    keep = []
    for c in tones[np.argsort(-n)].astype(int):
        if all(np.abs(c - k).sum() > limit for k in keep):
            keep.append(c)
    keep = np.array(keep)
    o[m, :3] = keep[np.abs(o[m][:, :3].astype(int)[:, None] - keep[None]).sum(2).argmin(1)]
    return o


def drop_loose(o):
    """Un punto sin ningún vecino de su color es un resto del original: toma el color que más lo rodea."""
    h, w = o.shape[:2]
    for _ in range(2):
        src = o.copy()
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                around = [tuple(src[y + j, x + i]) for j in (-1, 0, 1) for i in (-1, 0, 1) if i or j]
                if tuple(src[y, x]) not in around:
                    o[y, x] = max(set(around), key=around.count)
    return o


def only_dolphin(o):
    """Deja en cada fotograma solo el delfín: el original de Ola trae un destello blanco suelto encima de uno."""
    h, w = o.shape[0] // 4, o.shape[1] // 4
    for y in range(0, h * 4, h):
        for x in range(0, w * 4, w):
            f = o[y:y + h, x:x + w]
            parts, _ = ndimage.label(f[..., 3] > 0, np.ones((3, 3)))
            f[parts != np.bincount(parts.ravel())[1:].argmax() + 1] = 0
    return o


def cuts(p, a, b, lo=24, hi=35):
    """Cortes de la rejilla del dibujo: los que caen en sus bordes, separados entre `lo` y `hi`."""
    s = np.convolve(p, [.5, 1, .5], 'same')
    s = s / s.max()
    best = {a: (0, None)}
    for x in range(a + lo, b + 1):
        c = [(best[x - w][0] + s[min(x - 1, len(p) - 1)] - .0004 * (w - 29) ** 2, x - w) for w in range(lo, hi + 1) if x - w in best]
        if c:
            best[x] = max(c)
    x = max((x for x in best if x >= b - 6), key=lambda k: best[k][0])
    out = []
    while x is not None:
        out.append(x)
        x = best[x][1]
    return out[::-1]


def load(name):
    return np.asarray(Image.open(ART / f'originales/{name}.png').convert('RGBA'))


for name in ['delfin-burbuja', 'delfin-ola', 'delfin-perla', 'delfin-salpicon']:
    a = load(name)
    for w, h, suffix in ((192, 128, ''), (384, 256, '-grande')):
        o = merge_tones(reduce(a, np.linspace(0, a.shape[1], w + 1).astype(int), np.linspace(0, a.shape[0], h + 1).astype(int)), 30)
        Image.fromarray(only_dolphin(drop_loose(o) if suffix else o)).save(OUT / f'{name}{suffix}.png')

# La silla sola: la mitad izquierda del original.
a = load('silla')[:, :840]
m = a[..., 3] >= 128
rgb = np.where(m[..., None], a[..., :3], 0).astype(float)
ys, xs = np.where(m)
dx, dy = (np.abs(np.diff(rgb, axis=k)).sum(2) for k in (1, 0))
saddle = Image.fromarray(merge_tones(reduce(a, cuts(np.where(dx > 40, dx, 0).sum(0), xs.min(), xs.max() + 1), cuts(np.where(dy > 40, dy, 0).sum(1), ys.min(), ys.max() + 1)), 24))
assert saddle.size == (22, 24), saddle.size
alone = Image.new('RGBA', (24, 24))
alone.paste(saddle, (1, 0))
alone.save(OUT / 'silla-grande.png')

# El tronco: el de 32×24 sin su silla pequeña (se tapa con la madera de al lado) y la nueva encima.
old = Image.open(ART / 'terminados/silla-tronco.png').convert('RGBA')
if old.size == (32, 24):
    wood = Image.new('RGBA', (32, 32))
    wood.paste(old, (0, 8))
    for y in range(0, 26):
        for x in range(10, 22):
            wood.putpixel((x, y), wood.getpixel((22, y)))
    wood.alpha_composite(saddle, (5, 4))
    wood.save(OUT / 'silla-tronco.png')
