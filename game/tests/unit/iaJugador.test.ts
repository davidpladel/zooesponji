import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { ESCENARIOS } from '../../scripts/ia/escenarios';
import { ESCENARIO_DE, leerObjetivo, enteroHasta, leerPerfil, motivoParaNoAbrir, responderMcp, taparLetras } from '../../scripts/ia/reglas';

const md = readFileSync('scripts/ia/perfiles.md', 'utf8');

describe('jugadores con IA: de uno en uno', () => {
  it('sin partidas abiertas, se puede abrir', () => expect(motivoParaNoAbrir([], 'peque-comer')).toBeNull());
  it('con otra abierta, no', () => expect(motivoParaNoAbrir(['mayor-luna'], 'peque-comer')).toContain('mayor-luna'));
  it('la misma se puede volver a empezar', () => expect(motivoParaNoAbrir(['peque-comer'], 'peque-comer')).toBeNull());
});

describe('el niño que no lee', () => {
  it('tapa las letras de cualquier idioma y deja números, signos y emojis', () => {
    expect(taparLetras('¡Comprar! 10 🪙')).toBe('¡▪▪▪▪▪▪▪! 10 🪙');
    expect(taparLetras('León')).toBe('▪▪▪▪');
    expect(taparLetras('动物 أسد')).toBe('▪▪ ▪▪▪');
  });
});

describe('límites que se pueden pedir', () => {
  it('sin pedir nada, el de siempre', () => expect(enteroHasta(undefined, 150, 80)).toBe(80));
  it('dentro del tope, lo pedido', () => expect(enteroHasta(120, 150, 80)).toBe(120));
  it.each([0, -1, 151, 1.5, '20', null])('%s no vale', (v) => expect(enteroHasta(v, 150, 80)).toBeNull());
});

describe('perfiles y objetivos', () => {
  it.each(['peque', 'mayor', 'adulto'])('lee el perfil %s sin mezclarlo con el resto', (p) => {
    const texto = leerPerfil(md, p)!;
    expect(texto).toContain('años');
    expect(texto).not.toContain('## ');
  });
  it.each(['comer', 'tienda', 'luna', 'cuidar', 'acuario', 'caballo', 'mapa', 'ahorrar', 'parque'])('lee el objetivo %s, solo ese', (o) => {
    const texto = leerObjetivo(md, o)!;
    expect(texto.length).toBeGreaterThan(20);
    expect(texto).not.toMatch(/\d\. `|## /);
  });
  it('lo que no existe da null', () => {
    expect(leerPerfil(md, 'abuelo')).toBeNull();
    expect(leerObjetivo(md, 'volar')).toBeNull();
  });
  it('cada escenario pedido existe', () => {
    for (const nombre of Object.values(ESCENARIO_DE)) expect(ESCENARIOS[nombre]).toBeDefined();
  });
});

describe('mando por MCP', () => {
  const actuar = vi.fn(async () => ({ png: 'AAAA', texto: 'ok' }));
  it('solo ofrece tocar, arrastrar y esperar', async () => {
    const r = await responderMcp({ id: 1, method: 'tools/list' }, actuar);
    const { tools } = r!.result as { tools: { name: string }[] };
    expect(tools.map((t) => t.name)).toEqual(['tocar', 'arrastrar', 'esperar']);
  });
  it('una acción devuelve la captura', async () => {
    const r = await responderMcp({ id: 2, method: 'tools/call', params: { name: 'tocar', arguments: { x: 1, y: 2 } } }, actuar);
    expect(actuar).toHaveBeenCalledWith('tocar', { x: 1, y: 2 });
    expect(r).toMatchObject({ id: 2, result: { isError: false, content: [{ type: 'image', data: 'AAAA' }, { type: 'text' }] } });
  });
  it('el límite llega como error, sin captura', async () => {
    const r = await responderMcp({ id: 3, method: 'tools/call', params: { name: 'esperar', arguments: { ms: 1 } } }, async () => ({ texto: 'límite', error: true }));
    expect(r).toMatchObject({ result: { isError: true, content: [{ type: 'text', text: 'límite' }] } });
  });
  it('no deja abrir ni cerrar partidas', async () => {
    actuar.mockClear();
    expect(await responderMcp({ id: 4, method: 'tools/call', params: { name: 'partida' } }, actuar)).toHaveProperty('error');
    expect(actuar).not.toHaveBeenCalled();
  });
  it('los avisos no llevan respuesta', async () => {
    expect(await responderMcp({ method: 'notifications/initialized' }, actuar)).toBeNull();
  });
});
