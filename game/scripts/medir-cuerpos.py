# Uso: python scripts/medir-cuerpos.py   (con los dibujos importados: npm run art:import)
# Mide las piezas macizas del parque en 3D y lo deja en scripts/cuerpos.json. Son solo números: el dibujo no sale de aquí.
# Maciza: llena y apoyada en el suelo casi a todo lo ancho (rocas, casetas, edificios). Un árbol o una sombrilla no lo son: por detrás se pasa.
import json, os
from PIL import Image
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
ARTE = os.path.join(AQUI, '..', 'public', 'art')
PASO = 4            # px del mapa que mide cada columna
GRANDE = 20         # más estrecha o más baja que esto (px) no la tapa
APOYO, SUELO = 0.8, 10   # parte del ancho que tiene que llegar a 10 px del pie
LLENO = 0.7

parque = json.load(open(os.path.join(ARTE, 'manifest.json'), encoding='utf8'))['parque3dGrande']
laminas = [np.asarray(Image.open(os.path.join(ARTE, l['file'])).convert('RGBA'))[..., 3] > 128 for l in parque['laminas']]
pp = parque['porPx']
# Fuera: lo tumbado en el suelo no tapa a nadie, y las puertas se cruzan.
fuera = {s['p'] for s in parque['puestos'] if s.get('t') or s.get('rol') == 'puerta'} | {'charco'}
puestas = {s['p'] for s in parque['puestos']} | {'tienda_fachada', 'clinica_fachada', 'acuario_fachada'}
cuerpos = {}
for nombre in sorted(puestas - fuera):
    p = parque['piezas'][nombre]
    m = laminas[p['l']][p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']]
    pie = int(p['py'])
    hay = np.flatnonzero(m.any(axis=0))
    ancho = len(hay) / pp
    if pie / pp < GRANDE or ancho < GRANDE:
        continue
    arriba = m.argmax(axis=0)
    apoyo = m[max(0, pie - SUELO * pp):].any(axis=0).sum() / pp / ancho
    lleno = np.mean([m[arriba[i]:pie, i].mean() if arriba[i] < pie else 1 for i in hay])
    if nombre.endswith('_fachada') or (apoyo >= APOYO and lleno >= LLENO):
        primera = int(np.floor(-p['px'] / pp / PASO))
        altos = []
        for c in range(primera, int(np.ceil((p['w'] - p['px']) / pp / PASO))):
            a, b = (max(0, int(round(p['px'] + k * PASO * pp))) for k in (c, c + 1))
            trozo = m[:, a:b]
            filas = np.flatnonzero(trozo.mean(axis=1) > 0.5) if trozo.shape[1] else []
            altos.append(max(0, round((p['py'] - filas[0]) / pp)) if len(filas) else 0)
        cuerpos[nombre] = {'x': primera * PASO, 'altos': altos}
puestos = [[q['p'], round(q['x'], 1), round(q['y'], 1), q.get('e', 1), 1 if q.get('f') else 0] for q in parque['puestos'] if q['p'] in cuerpos]
with open(os.path.join(AQUI, 'cuerpos.json'), 'w', encoding='utf8', newline='\n') as f:
    f.write('{\n  "paso": %d,\n  "piezas": {\n' % PASO)
    f.write(',\n'.join('    %s: %s' % (json.dumps(n), json.dumps(c)) for n, c in cuerpos.items()))
    f.write('\n  },\n  "puestos": [\n' + ',\n'.join('    ' + json.dumps(q) for q in puestos) + '\n  ]\n}\n')
print(len(cuerpos), 'piezas macizas,', len(puestos), 'puestas:', ' '.join(cuerpos))
