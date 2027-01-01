"""Imágenes de la web y del kit de prensa a partir de las capturas del juego y del león en 3D (2.14.0).
Uso, desde game/store:  python ../../web/prensa/imagenes.py <león 2048 con fondo transparente.png>
Antes: `node shots-ficha-3d.mjs es` y `en` en game/store (dejan las capturas en game/store/out/3d) y luego `... tienda-web`.
Después: `build.py` (PDF y páginas). Los nombres nuevos se ponen a mano en las páginas: lo publicado nunca se pisa."""
import shutil, sys, zipfile
from pathlib import Path
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'game/store'))
from build import OUT
RAIZ = Path(__file__).resolve().parents[2]
TOMAS, IMG = RAIZ / 'game/store/out/3d', RAIZ / 'web/public/assets/img'
# Kit de prensa: sin cerdos a la vista. fichero de la captura: (toma, miniatura)
KIT = {'captura-1-leones': ('zonas-leon-2', 'leones'), 'captura-2-comer': ('jirafa-1', 'comer'), 'captura-3-banar': ('banar-3-jabon-4', 'banar'),
       'captura-4-acuario': ('acuario-pelota-2', 'acuario'), 'captura-5-libro': ('libro-mary', 'libro'), 'captura-6-caballo': ('caballo-3', 'caballo')}
# Portada: nombre: (toma en español, toma en inglés)
PORTADA = {'comer-3': ('jirafa-1',) * 2, 'banar-3': ('banar-3-jabon-4',) * 2, 'tienda-3': ('tienda-web-2',) * 2, 'libro-3': ('libro-mary',) * 2,
           'leones-3': ('zonas-leon-2', 'zonas-leon-1'), 'sabana-1': ('zonas-sabana-3',) * 2}

def mini(toma, destino):
    Image.open(TOMAS / f'{toma}.png').convert('RGB').resize((960, 540), Image.LANCZOS).save(destino, quality=84, method=6)

def compartir(leon, idioma, destino):
    from titulares import MADERA_OSC, ORO, ajustada, fuente  # noqa: F401
    W, H = 1200, 630
    g = Image.open(RAIZ / 'game/public/assets/ui/title-bg.webp').convert('RGB')
    alto = round(g.width * H / W); y = round((g.height - alto) * .42)
    g = g.crop((0, y, g.width, y + alto)).resize((W, H), Image.LANCZOS).convert('RGBA')
    l = leon.crop(leon.getbbox()); l = l.resize((round(l.width * 520 / l.height), 520), Image.LANCZOS)
    g.alpha_composite(l, (W - l.width - 30, H - 520 - 30))
    d = ImageDraw.Draw(g); cx = 375
    for ancho, color in ((18, (255, 255, 255)), (8, (138, 59, 18))):
        d.text((cx, 150), 'Zoo Esponji', font=fuente(120), anchor='mm', fill=ORO, stroke_width=ancho, stroke_fill=color)
    l1, l2, nota = {'es': ('Da de comer a los animales', 'y abre tu propio zoo', 'Gratis · Para peques de 5 a 12 años'),
                    'en': ('Feed the zoo animals', 'and open your own zoo', 'Free · For kids aged 5 to 12')}[idioma]
    for y, t, n in ((305, l1, 46), (363, l2, 46), (530, nota, 32)):
        d.text((cx, y), t, font=ajustada(t, n, 640), anchor='mm', fill=(255, 255, 255), stroke_width=5, stroke_fill=(90, 50, 16))
    g.convert('RGB').save(destino, quality=88, optimize=True)

if __name__ == '__main__':
    leon = Image.open(sys.argv[1]).convert('RGBA')
    for c in ('capturas', 'miniaturas'):
        for f in (OUT / c).glob('*'): f.unlink()
    for nombre, (toma, m) in KIT.items():
        Image.open(TOMAS / f'es-{toma}.png').convert('RGB').save(OUT / f'capturas/{nombre}.png', optimize=True)
        mini(f'es-{toma}', OUT / f'miniaturas/{m}.webp')
    for nombre, (es, en) in PORTADA.items():
        mini(f'es-{es}', IMG / f'{nombre}.webp'); mini(f'en-{en}', IMG / f'{nombre}-en.webp')
    leon.save(OUT / 'identidad/leon-icono-master.png', optimize=True)
    leon.resize((512, 512), Image.LANCZOS).save(OUT / 'identidad/logo-512.png', optimize=True)
    caja = leon.getbbox(); lado = max(caja[2] - caja[0], caja[3] - caja[1]); cx, cy = (caja[0] + caja[2]) // 2, (caja[1] + caja[3]) // 2
    leon.crop((cx - lado // 2, cy - lado // 2, cx + lado // 2, cy + lado // 2)).resize((192, 192), Image.LANCZOS).save(IMG / 'logo-192.png', optimize=True)
    compartir(leon, 'es', IMG / 'compartir-3d-1200.jpg'); compartir(leon, 'en', IMG / 'compartir-3d-1200-en.jpg')
    zip_ = OUT / 'zoo-esponji-imagenes.zip'
    with zipfile.ZipFile(zip_, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in [*sorted((OUT / 'capturas').glob('*')), *sorted((OUT / 'identidad').glob('*')), *sorted(OUT.glob('*.txt'))]:
            z.write(f, f.relative_to(OUT).as_posix())
    print('ZIP', round(zip_.stat().st_size / 1e6, 2), 'MB', zipfile.ZipFile(zip_).namelist())
