"""Corales y algas que se mecen (prueba de David del 2026-12-21), sacados del propio fondo de la pecera, sin dibujos
nuevos: recorta cada planta por su color, rellena lo de detrás y la inclina por filas (la base, quieta).

Uso, desde game/: python scripts/make-pecera-viva.py <salida.png>   (320x1440: 8 fotogramas de 320x180, uno debajo de otro)
"""
import math
import sys
from pathlib import Path
from PIL import Image

SRC = Path('../../zooesponji-private/art-work/terminados/pecera-delfines.png')
FRAMES = 8
GREEN, ORANGE, PINK, PALE = (0x32, 0xB8, 0x3D), (0xF9, 0x9B, 0x32), (0xED, 0x61, 0xA3), (0x8A, 0xB3, 0xCE)
# Lo que se mueve la punta (px): las algas, más que los corales.
SWAY = {GREEN: 3.0, ORANGE: 1.6, PINK: 1.6, PALE: 1.4}
im = Image.open(SRC).convert('RGB')
W, H = im.size
px = im.load()
seen, plants = set(), []
for y in range(H // 2, H):
    for x in range(W):
        c = px[x, y]
        if c not in SWAY or (x, y) in seen:
            continue
        stack, comp = [(x, y)], []
        seen.add((x, y))
        while stack:
            cx, cy = stack.pop()
            comp.append((cx, cy))
            for nx in range(cx - 1, cx + 2):
                for ny in range(cy - 1, cy + 2):
                    if 0 <= nx < W and H // 2 <= ny < H and (nx, ny) not in seen and px[nx, ny] == c:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
        top, base = min(p[1] for p in comp), max(p[1] for p in comp)
        # Los brillos de las rocas llevan el mismo azul claro que un coral: son bajitos y no se mueven.
        if base - top >= (12 if c == PALE else 7):
            plants.append((c, top, base, comp))
moving = {p for plant in plants for p in plant[3]}
# Motas sueltas pegadas a una planta (restos del dibujo): se quitan del fondo para que no se queden flotando.
done = set()
for x0, y0 in list(moving):
    for sx, sy in ((x0 + 1, y0), (x0 - 1, y0), (x0, y0 + 1), (x0, y0 - 1)):
        if not (0 <= sx < W and H // 2 <= sy < H) or (sx, sy) in moving or (sx, sy) in done:
            continue
        c, stack, comp = px[sx, sy], [(sx, sy)], {(sx, sy)}
        while stack and len(comp) <= 6:
            cx, cy = stack.pop()
            for n in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                if 0 <= n[0] < W and 0 <= n[1] < H and n not in comp and px[n] == c:
                    comp.add(n)
                    stack.append(n)
        done |= comp
        if len(comp) <= 6:
            moving |= comp
back = im.copy()
bp = back.load()
for x, y in moving:
    for d in range(1, W):
        hit = next((nx for nx in (x - d, x + d) if 0 <= nx < W and (nx, y) not in moving), None)
        if hit is not None:
            bp[x, y] = px[hit, y]
            break
sheet = Image.new('RGB', (W, H * FRAMES))
for f in range(FRAMES):
    frame = back.copy()
    fp = frame.load()
    for i, (c, top, base, comp) in enumerate(sorted(plants, key=lambda p: p[0] != GREEN)):
        phase = 2 * math.pi * f / FRAMES + i * 0.9
        for x, y in comp:
            lift = (base - y) / max(1, base - top)
            nx = x + round(SWAY[c] * lift ** 1.2 * math.sin(phase - lift * 1.1))
            if 0 <= nx < W:
                fp[nx, y] = c
    sheet.paste(frame, (0, f * H))
sheet.save(sys.argv[1])
print(len(plants), 'plantas', sheet.size)
