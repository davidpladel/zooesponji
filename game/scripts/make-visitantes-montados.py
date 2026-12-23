"""Visitantes montados a caballo (2.13.0, revisión de David, prompt 8 de la spec 2026-12-19).

Lee los 8 dibujos de ChatGPT de David (`zooesponji-private/art-work/terminados/visitante-N-montado.png`, 3×4
fotogramas, sin rejilla exacta y con el caballo redibujado), saca solo al jinete y lo pone sobre los 4 caballos del
juego (Canela, Lucero, Tizón y Mancha), píxel a píxel, en hojas de 96×192 (3×4 de 32×48) como las de la cuidadora:
`visitante-N-montado-<canela|lucero|tizon|mancha>.png`, en el mismo `terminados/` del repo privado. Nada va a este
repo: aquí solo está el programa.

Pasos, por fotograma:
1. Alinea el caballo de ChatGPT con el del juego (`public/art/animal-caballo.png`, de `npm run art:import`): busca la
   escala y el sitio con los que las patas y la barriga (las filas de abajo) coinciden más.
2. A esa escala, separa al jinete: lo que queda por encima del caballo del juego, y dentro del caballo solo en la
   zona donde la cuidadora montada tiene las piernas (su hoja, `caballos-montada.png`) y con un color distinto del
   caballo del juego en ese píxel. Así no se confunden la chaqueta marrón (1) ni la ropa marrón (5) con el caballo.
   Se queda el trozo más grande (fuera orejas o cola de ChatGPT sueltas).
3. Vuelve a muestrear al jinete, anclado en su centro y en lo más alto del caballo, con el paso que deja su cabeza del ancho de la del visitante
   del juego (unos 7,5–9 px del dibujo por píxel; el caballo le salió más grande) y la fase de la rejilla de ChatGPT:
   sale del tamaño de su visitante. Alfa 0 o 255 y colores de la paleta del visitante
   del juego (y el contorno #414040).
4. Lo pega encima de cada caballo del juego.

Además deja una hoja de prueba (los 8 sobre Canela, las 4 direcciones, ampliada, con el visitante a pie al lado) en
`Documentos/zooesponji-capturas/visitantes/`, para revisarla a ojo antes de usarlos.

Uso (desde game/, con el arte importado): python scripts/make-visitantes-montados.py [N ...]
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
ART = os.path.join(GAME, 'public', 'art')
DONE = os.path.join(GAME, '..', '..', 'zooesponji-private', 'art-work', 'terminados')
SHOTS = os.path.join(os.path.expanduser('~'), 'Documents', 'zooesponji-capturas', 'visitantes')
HORSES = {'canela': 'animal-caballo', 'lucero': 'animal-caballo-lucero', 'tizon': 'animal-caballo-tizon', 'mancha': 'animal-caballo-mancha'}
OUTLINE = np.array([0x41, 0x40, 0x40])
FW, FH = 32, 48


def load(path):
    return np.array(Image.open(path).convert('RGBA'))


# --- 1. Los 12 fotogramas del dibujo de ChatGPT ---

def runs_of(prof, gap=12, minlen=100):
    runs, y = [], 0
    while y < len(prof):
        if prof[y]:
            s = y
            while y < len(prof) and prof[y]:
                y += 1
            runs.append((s, y))
        else:
            y += 1
    merged = []
    for r in runs:
        if merged and r[0] - merged[-1][1] < gap:
            merged[-1] = (merged[-1][0], r[1])
        else:
            merged.append(r)
    return [r for r in merged if r[1] - r[0] > minlen]


def frames_of(img):
    """(fila, columna) -> caja (y0, y1, x0, x1). Columnas por tercios y filas por los huecos; si en una columna dos
    dibujos se tocan, se corta por el punto con menos dibujo cerca del hueco de las otras columnas."""
    al = img[..., 3] > 128
    W = img.shape[1]
    per_col = {c: runs_of(al[:, c * W // 3:(c + 1) * W // 3].sum(1) > 2) for c in range(3)}
    good = [r for r in per_col.values() if len(r) == 4]
    if not good:
        raise SystemExit('ninguna columna con 4 filas de dibujos')
    out = {}
    for c in range(3):
        x0, x1 = c * W // 3, (c + 1) * W // 3
        rows = per_col[c]
        if len(rows) != 4:
            prof = al[:, x0:x1].sum(1)
            cuts = [0]
            for g in range(3):
                mid = int(np.median([(r[g][1] + r[g + 1][0]) / 2 for r in good]))
                cuts.append(mid - 40 + int(prof[mid - 40:mid + 40].argmin()))
            cuts.append(len(prof))
            rows = []
            for a, b in zip(cuts[:-1], cuts[1:]):
                ys = np.nonzero(prof[a:b] > 2)[0]
                rows.append((a + ys[0], a + ys[-1] + 1))
        for r, (y0, y1) in enumerate(rows):
            cols = np.nonzero(al[y0:y1, x0:x1].sum(0) > 2)[0]
            out[(r, c)] = (int(y0), int(y1), int(x0 + cols[0]), int(x0 + cols[-1] + 1))
    return out


def only_box(img, box, pad=2):
    """La imagen con solo lo de esa caja (sin trozos de los fotogramas vecinos)."""
    y0, y1, x0, x1 = box
    m = np.zeros_like(img)
    m[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad] = img[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad]
    return m


# --- 2. Alinear con el caballo del juego ---

def integral(a):
    ii = np.zeros((a.shape[0] + 1, a.shape[1] + 1) + a.shape[2:])
    ii[1:, 1:] = a.cumsum(0).cumsum(1)
    return ii


def align(img, box, horse_frame, r0=30, scales=np.arange(8.0, 11.51, 0.1)):
    """Escala y sitio (s, ox, oy) con los que las filas de abajo (patas y barriga, sin jinete) casan más con el caballo
    del juego, puesto en los 32 px de abajo del fotograma de 32×48 con los cascos en el borde."""
    y0, y1, x0, x1 = box
    ii = integral((only_box(img, box)[..., 3] > 128).astype(float))
    Hh, Ww = ii.shape[0] - 1, ii.shape[1] - 1
    target = np.zeros((FH, FW), bool)
    target[16:] = horse_frame[..., 3] == 255
    b = target[r0:]
    best = None
    for s in scales:
        oxs = np.arange(x0 - 20 * s, x1 - 12 * s, s / 4)
        i = np.arange(FW)
        xa = np.clip(np.round(oxs[:, None] + (i + 0.25) * s).astype(int), 0, Ww)
        xb = np.clip(np.round(oxs[:, None] + (i + 0.75) * s).astype(int), 0, Ww)
        for dy in np.linspace(-0.5, 0.5, 5):
            oy = y1 - FH * s + dy * s
            j = np.arange(r0, FH)
            ya = np.clip(np.round(oy + (j + 0.25) * s).astype(int), 0, Hh)[:, None, None]
            yb = np.clip(np.round(oy + (j + 0.75) * s).astype(int), 0, Hh)[:, None, None]
            tot = ii[yb, xb[None]] - ii[ya, xb[None]] - ii[yb, xa[None]] + ii[ya, xa[None]]
            area = np.maximum(yb - ya, 1) * np.maximum(xb - xa, 1)[None]
            a = (tot / area) > 0.5
            sc = (a & b[:, None, :]).sum((0, 2)) / np.maximum((a | b[:, None, :]).sum((0, 2)), 1)
            k = int(sc.argmax())
            if best is None or sc[k] > best[0]:
                best = (float(sc[k]), float(s), float(oxs[k]), float(oy))
    return best


def sample(img, x0, y0, p):
    """Color de una celda de lado p (la mediana del centro) o None si es más transparente que opaca."""
    c = img[int(round(y0 + p * .25)):int(round(y0 + p * .75)), int(round(x0 + p * .25)):int(round(x0 + p * .75))].reshape(-1, 4)
    if len(c) == 0:
        return None
    op = c[c[:, 3] > 128]
    return np.median(op[:, :3], 0) if len(op) * 2 > len(c) else None


def downsample(img, s, ox, oy):
    out = np.zeros((FH, FW, 4), int)
    for j in range(FH):
        for i in range(FW):
            col = sample(img, ox + i * s, oy + j * s, s)
            if col is not None:
                out[j, i, :3] = col
                out[j, i, 3] = 255
    return out


# --- 3. Separar al jinete ---

def legs_zone(r, c, horse):
    """Donde la cuidadora montada (su dibujo, prompt 7) no es caballo: por ahí pueden ir las piernas de un jinete."""
    k = load(os.path.join(ART, 'caballos-montada.png'))[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW].astype(int)
    g = np.zeros((FH, FW, 4), int)
    g[16:] = horse
    return (np.abs(k - g).sum(-1) > 0) & (k[..., 3] == 255)


def rider_mask(D, horse, zone, thr=40, grow=2):
    G = np.zeros((FH, FW, 4), int)
    G[16:] = horse
    gop = G[..., 3] == 255
    top = np.where(gop.any(0), gop.argmax(0), FH)
    above = np.arange(FH)[:, None] < top[None, :]
    Z = nd.binary_dilation(zone, iterations=grow)
    differs = np.sqrt(((D[..., :3] - G[..., :3]) ** 2).sum(-1)) > thr
    rider = (D[..., 3] == 255) & ((above & ~gop) | (Z & ~gop) | (Z & gop & differs))
    return largest(rider), top


def largest(mask):
    lab, k = nd.label(mask, structure=np.ones((3, 3)))
    if not k:
        return mask
    return lab == (int(nd.sum(mask, lab, range(1, k + 1)).argmax()) + 1)


def grid_fit(img, region, pitches):
    """La rejilla de píxeles de ChatGPT (paso, fase x, fase y) que menos mezcla colores dentro de cada celda."""
    rgb = img[..., :3].astype(float)
    op = (img[..., 3] > 128) & region
    I1, I2, IO = integral(rgb), integral(rgb ** 2), integral(op.astype(float))
    H, W = op.shape
    ys, xs = np.nonzero(op)
    best = None
    for p in pitches:
        for phx in np.arange(0, p, p / 8):
            for phy in np.arange(0, p, p / 8):
                gx = np.arange(xs.min() - p + phx, xs.max() + p, p)
                gy = np.arange(ys.min() - p + phy, ys.max() + p, p)
                xa = np.clip(np.round(gx + p * .2).astype(int), 0, W)[None, :]
                xb = np.clip(np.round(gx + p * .8).astype(int), 0, W)[None, :]
                ya = np.clip(np.round(gy + p * .2).astype(int), 0, H)[:, None]
                yb = np.clip(np.round(gy + p * .8).astype(int), 0, H)[:, None]
                cell = lambda ii: ii[yb, xb] - ii[ya, xb] - ii[yb, xa] + ii[ya, xa]
                area = np.maximum(yb - ya, 1) * np.maximum(xb - xa, 1)
                full = cell(IO) >= area - 0.5
                if full.sum() < 10:
                    continue
                var = (cell(I2) / area[..., None] - (cell(I1) / area[..., None]) ** 2).sum(-1)
                cost = var[full].mean()
                if best is None or cost < best[0]:
                    best = (cost, float(p), float(phx), float(phy))
    return best


def resample_rider(img, params, Rl, top, p, phase):
    """El jinete con el paso p y la fase de la rejilla de ChatGPT, anclado en su centro y en lo más alto del caballo."""
    _, s, ox, oy = params
    H, W = img.shape[:2]
    cx = int(round(np.nonzero(Rl)[1].mean()))
    # La fila más alta del caballo: sube y baja con su paso, pero no salta de columna a columna como el lomo.
    ay = int(top.min())
    phx, phy = phase
    sx = phx + np.round((ox + cx * s - phx) / p) * p
    sy = phy + np.round((oy + ay * s - phy) / p) * p
    out = np.zeros((FH, FW, 4), int)
    for j in range(FH):
        for i in range(FW):
            x0, y0 = sx + (i - cx) * p, sy + (j - ay) * p
            mx, my = x0 + p / 2, y0 + p / 2
            li, lj = int(np.floor((my - oy) / s)), int(np.floor((mx - ox) / s))
            if not (0 <= li < FH and 0 <= lj < FW and Rl[li, lj]) or not (0 <= mx < W and 0 <= my < H):
                continue
            col = sample(img, x0, y0, p)
            if col is not None:
                out[j, i, :3] = col
                out[j, i, 3] = 255
    out[~largest(out[..., 3] == 255)] = 0
    return out


def snap(R, pal):
    m = R[..., 3] == 255
    d = ((R[m][:, None, :3] - pal[None, :, :]) ** 2).sum(-1)
    R[m, :3] = pal[d.argmin(1)]
    return R


def palette(path):
    a = load(path).reshape(-1, 4)
    return np.unique(a[a[:, 3] == 255][:, :3], axis=0).astype(int)


def head_pitch(img, boxes, ref):
    """Cuántos px del dibujo de ChatGPT hacen un píxel del juego para que la cabeza mida lo que la del visitante: el
    ancho mayor de sus 9 filas de arriba en el juego frente al de los ~75 px de arriba del dibujo (mediana de los 6
    fotogramas de frente y de espaldas)."""
    ratios = []
    for r in (0, 3):
        for c in range(3):
            f = ref[r * 32:(r + 1) * 32, c * 16:(c + 1) * 16, 3] == 255
            ys = np.nonzero(f.any(1))[0]
            ref_w = max(np.ptp(np.nonzero(f[y])[0]) + 1 for y in ys[:9])
            y0, y1, x0, x1 = boxes[(r, c)]
            a = img[y0:y1, x0:x1, 3] > 128
            top = np.nonzero(a.sum(1) > 2)[0][0]
            src_w = max(np.ptp(np.nonzero(a[y])[0]) + 1 for y in range(top, top + 75) if a[y].any())
            ratios.append(src_w / ref_w)
    return float(np.median(ratios))


def riders_of(n, canela, cache):
    """Los 12 jinetes (fila, columna) -> 32×48 RGBA del visitante n (1–8)."""
    img = load(os.path.join(DONE, f'visitante-{n}-montado.png'))
    boxes = frames_of(img)
    pal = np.vstack([palette(os.path.join(ART, f'visitor-{n - 1}.png')), OUTLINE[None]])
    # Primero cada fotograma por su cuenta; luego todos con la escala mediana del dibujo (±0,2): de frente, con solo
    # las patas, la escala suelta varía mucho (de 8,5 a 10,6 en el 8) y el jinete subía y bajaba de más.
    for (r, c), box in sorted(boxes.items()):
        key = f'{n}-{r}{c}'
        if key not in cache:
            cache[key] = align(img, box, canela[r * 32:(r + 1) * 32, c * 32:(c + 1) * 32])
    scale = float(np.median([cache[f'{n}-{r}{c}'][1] for (r, c) in boxes]))
    fits = {}
    for (r, c), box in sorted(boxes.items()):
        key = f'{n}-{r}{c}-{scale:.2f}'
        horse = canela[r * 32:(r + 1) * 32, c * 32:(c + 1) * 32].astype(int)
        if key not in cache:
            cache[key] = align(img, box, horse, scales=np.arange(scale - 0.2, scale + 0.21, 0.05))
        params = cache[key]
        D = downsample(only_box(img, box), *params[1:])
        Rl, top = rider_mask(D, horse, legs_zone(r, c, horse))
        y0, y1, x0, x1 = box
        head = np.zeros(img.shape[:2], bool)
        head[y0:y0 + int((y1 - y0) * 0.35), x0:x1] = True
        fits[(r, c)] = (params, Rl, top, head)
    # El paso, uno para todo el dibujo: el que deja la cabeza del ancho de la del visitante del juego (de frente y de
    # espaldas); la fase de la rejilla de ChatGPT, por fotograma.
    p = head_pitch(img, boxes, load(os.path.join(ART, f'visitor-{n - 1}.png')))
    print(f'visitante {n}: un píxel del juego son {p:.2f} px del dibujo')
    riders = {}
    for (r, c), (params, Rl, top, head) in fits.items():
        ph = grid_fit(img, head, [p])
        riders[(r, c)] = snap(resample_rider(only_box(img, boxes[(r, c)]), params, Rl, top, p, ph[2:]), pal)
    return riders


def on_horse(riders, horse_sheet):
    out = np.zeros((FH * 4, FW * 3, 4), np.uint8)
    for (r, c), R in riders.items():
        f = np.zeros((FH, FW, 4), np.uint8)
        f[16:] = horse_sheet[r * 32:(r + 1) * 32, c * 32:(c + 1) * 32]
        m = R[..., 3] == 255
        f[m] = R[m]
        out[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW] = f
    return out


def main(ns):
    horses = {k: load(os.path.join(ART, f'{v}.png')) for k, v in HORSES.items()}
    cache_path = os.path.join(SHOTS, 'alineado.json')
    os.makedirs(SHOTS, exist_ok=True)
    cache = json.load(open(cache_path)) if os.path.exists(cache_path) else {}
    tiles = []
    for n in ns:
        riders = riders_of(n, horses['canela'], cache)
        json.dump(cache, open(cache_path, 'w'))
        for name, sheet in horses.items():
            Image.fromarray(on_horse(riders, sheet)).save(os.path.join(DONE, f'visitante-{n}-montado-{name}.png'))
        ref = load(os.path.join(ART, f'visitor-{n - 1}.png'))
        t = np.zeros((FH * 4, 96 + 4 + 16, 4), np.uint8)
        t[:, :96] = on_horse(riders, horses['canela'])
        for r in range(4):
            t[r * FH + 16:(r + 1) * FH, 100:116] = ref[r * 32:(r + 1) * 32, 0:16]
        tiles.append(t)
    W = sum(t.shape[1] + 8 for t in tiles)
    sheet = Image.new('RGBA', (W, FH * 4), (196, 226, 190, 255))
    x = 0
    for t in tiles:
        sheet.alpha_composite(Image.fromarray(t), (x, 0))
        x += t.shape[1] + 8
    name = 'prueba-canela.png' if len(ns) == 8 else f'prueba-canela-{"-".join(map(str, ns))}.png'
    sheet.resize((W * 5, FH * 4 * 5), Image.NEAREST).save(os.path.join(SHOTS, name))
    print('hojas en', os.path.normpath(DONE), '; prueba en', os.path.join(SHOTS, name))


if __name__ == '__main__':
    main([int(a) for a in sys.argv[1:]] or list(range(1, 9)))
