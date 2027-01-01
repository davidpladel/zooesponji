# Capturas de la ficha de Play con el juego en 3D (2.14.0): 8 de móvil y 8 de tableta por idioma, con el mismo rótulo de
# siempre: la acción en grande y debajo la frase que la explica, y las dos hablan de lo que se ve.
# Antes: `node shots-ficha-3d.mjs es` y `en`. Uso (desde game/store):  python ficha_3d.py [es] [en] [ar]
# Salida: out/ficha-3d/<idioma>/ y una hoja para revisarlas, out/ficha-3d/hoja-<idioma>.png (ignoradas por git).
# «ar» vale para árabe, indonesio y turco: rótulos en inglés y ni un cerdo a la vista (en la tienda hay peluches).
import os
import sys

from PIL import Image, ImageDraw

import titulares
from capturas_ficha import GRAFICO
from titulares import H, MADERA_OSC, ORO, W, ajustada, banda, fondo, letras

VENTANA = (614, 176, 1306, 622)  # la ventana de comer; la del baño y la clínica, algo más abajo
CUIDADO = (614, 214, 1306, 660)

# toma: (fichero, recorte)
TOMAS = {
    'leon': ('leon-5', VENTANA), 'jirafa': ('jirafa-1', (650, 178, 1262, 572)), 'panda': ('panda-3', (560, 90, 1360, 1010)),
    'banar': ('banar-3-jabon-4', (690, 296, 1230, 640)), 'curar': ('curar-1-1', CUIDADO),
    'caballo': ('caballo-3', (560, 170, 1360, 620)), 'delfines': ('acuario-pelota-2', (640, 30, 1280, 390)),
    'tienda': ('tienda-2', (240, 70, 1680, 880)), 'libro': ('libro-luna', (170, 60, 1750, 1040)),
    'carino': ('banar-fin-1', (440, 0, 1480, 585)), 'sabana': ('zonas-sabana-3', (330, 40, 1760, 930)),
    'elefante': ('elefante-19', (650, 215, 1570, 680)),
}
# Sin texto a la vista: la misma toma vale para todos los idiomas (los animales se mueven y no siempre salen igual de bien).
SIN_TEXTO = {'caballo', 'delfines', 'elefante', 'curar', 'banar', 'carino'}
ROTULOS = {
    'es': {
        'leon': ('PARA NIÑOS DE 2-5 AÑOS', '¡Y TAMBIÉN DE 5 A 12!'), 'jirafa': ('LA JIRAFA', '¡LE ENCANTAN LOS PLÁTANOS!'),
        'banar': ('LIMPIA', 'A LOS ELEFANTES CON AGUA Y JABÓN'), 'curar': ('CURA', 'A LOS ANIMALES MALITOS'),
        'caballo': ('MONTA A CABALLO', 'Y RECORRE TODO EL ZOO'), 'delfines': ('JUEGA', 'CON LOS DELFINES DEL ACUARIO'),
        'tienda': ('VISITA LA TIENDA', 'Y TRAE ANIMALES NUEVOS'), 'carino': ('HECHO CON CARIÑO', 'POR DANIELA (9) Y ADRIÁN (5)'),
        'panda': ('DA DE COMER', 'Y DESCUBRE QUÉ LE GUSTA A CADA UNO'), 'sabana': ('EXPLORA', 'UN ZOO LLENO DE ANIMALES'),
        'libro': ('LIBRO SECRETO', 'LLENO DE CURIOSIDADES'), 'elefante': ('DESCUBRE', 'CÓMO VIVE CADA ANIMAL'),
    },
    'en': {
        'leon': ('TODDLER GAMES', 'FOR AGES 2-5, AND 5-12 TOO!'), 'jirafa': ('THE GIRAFFE', 'LOVES BANANAS!'),
        'banar': ('WASH', 'THE ELEPHANTS WITH SOAPY BUBBLES'), 'curar': ('HEAL', 'THE POORLY ANIMALS'),
        'caballo': ('RIDE A HORSE', 'ALL AROUND THE ZOO'), 'delfines': ('PLAY', 'WITH THE AQUARIUM DOLPHINS'),
        'tienda': ('VISIT THE SHOP', 'AND BRING NEW ANIMALS'), 'carino': ('MADE WITH LOVE', 'BY DANIELA (9) & ADRIÁN (5)'),
        'panda': ('FEED', 'AND DISCOVER WHAT EACH ONE LIKES'), 'sabana': ('EXPLORE', 'A ZOO FULL OF ANIMALS'),
        'libro': ('SECRET BOOK', 'FULL OF FUN FACTS'), 'elefante': ('DISCOVER', 'HOW EACH ANIMAL LIVES'),
    },
}
MOVIL = ['leon', 'jirafa', 'banar', 'curar', 'caballo', 'delfines', 'tienda', 'carino']
TABLETA = ['leon', 'caballo', 'panda', 'banar', 'delfines', 'sabana', 'libro', 'elefante']


def enmarcada(c):
    """La escena con borde blanco redondeado, un poco girada, entera por encima de la banda de madera."""
    ancho = min(1500, round(728 * c.width / c.height))
    c = c.resize((ancho, round(c.height * ancho / c.width)), Image.LANCZOS)
    b = 14
    m = Image.new('RGBA', (c.width + 2 * b, c.height + 2 * b), (0, 0, 0, 0))
    ImageDraw.Draw(m).rounded_rectangle((0, 0, m.width - 1, m.height - 1), radius=34, fill=(255, 255, 255, 255))
    mascara = Image.new('L', c.size, 0)
    ImageDraw.Draw(mascara).rounded_rectangle((0, 0, c.width - 1, c.height - 1), radius=24, fill=255)
    m.paste(c, (b, b), mascara)
    return m.rotate(-1.4, resample=Image.BICUBIC, expand=True)


def montar(idioma, toma):
    fichero, recorte = TOMAS[toma]
    grande, pequeno = ROTULOS[idioma][toma]
    img = fondo()
    m = enmarcada(Image.open(f'out/3d/{"es" if toma in SIN_TEXTO else idioma}-{fichero}.png').convert('RGB').crop(recorte))
    img.alpha_composite(m, ((W - m.width) // 2, 8))
    banda(img)
    letras(img, (W // 2, 880), grande, ajustada(grande, 168, 1760), (255, 255, 255), MADERA_OSC, 14)
    letras(img, (W // 2, 1000), pequeno, ajustada(pequeno, 92, 1760), ORO, MADERA_OSC, 9)
    return img.convert('RGB')


def grafico(idioma):
    """El gráfico de funciones de siempre, con el león del juego nuevo (`feliz0` de su hoja)."""
    import json
    hoja = json.load(open('../public/art/manifest.json', encoding='utf-8'))['dibujos3d']['leon-comida']
    img, w, h = Image.open(f'../public/art/{hoja["file"]}').convert('RGBA'), hoja['frameWidth'], hoja['frameHeight']
    n = hoja['frames'].index('abre-cen')
    por_fila = img.width // w
    x, y = n % por_fila * w, n // por_fila * h
    os.makedirs('out/leon-3d', exist_ok=True)
    img.crop((x, y, x + w, y + h)).save('out/leon-3d/leon-icono-master.png')
    titulares.OUT_PRIVADO = 'out/leon-3d'
    titulares.GRAFICO[idioma] = GRAFICO[idioma]
    return titulares.grafico(idioma)


if __name__ == '__main__':
    for idioma in sys.argv[1:] or ['es', 'en', 'ar']:
        base = 'en' if idioma == 'ar' else idioma
        movil = ['panda' if idioma == 'ar' and t == 'tienda' else t for t in MOVIL]
        carpeta = f'out/ficha-3d/{idioma}'
        os.makedirs(carpeta, exist_ok=True)
        hoja = Image.new('RGB', (4 * 480, 4 * 270 + 20), 'white')
        for fila, (tipo, tomas) in enumerate((('movil', movil), ('tableta', TABLETA))):
            for i, toma in enumerate(tomas):
                img = montar(base, toma)
                img.save(f'{carpeta}/{tipo}-{i + 1}-{toma}.png')
                hoja.paste(img.resize((480, 270), Image.LANCZOS), (i % 4 * 480, fila * 560 + i // 4 * 270))
        hoja.save(f'out/ficha-3d/hoja-{idioma}.png')
        if idioma in GRAFICO:
            grafico(idioma).save(f'{carpeta}/grafico-funciones-1024x500.png')
        print(idioma, 'bien')
