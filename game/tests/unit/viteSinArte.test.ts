import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { missingArt } from '../../vite-sin-arte';

const dir = mkdtempSync(join(tmpdir(), 'zoo-arte-'));
mkdirSync(join(dir, 'art'));
writeFileSync(join(dir, 'art', 'manifest.json'), '{}');
writeFileSync(join(dir, 'fuera.txt'), '');
afterAll(() => rmSync(dir, { recursive: true }));

/** 404, o «sigue»: lo contesta Vite como siempre. */
function ask(url: string, from = dir): number | 'sigue' {
  let answer: number | 'sigue' = 0;
  const res = { statusCode: 200, end: () => (answer = res.statusCode) };
  missingArt(from)({ url } as IncomingMessage, res as unknown as ServerResponse, () => (answer = 'sigue'));
  return answer;
}

describe('sin los dibujos importados, /art/ da 404', () => {
  it('lo que está se sirve, también con la versión detrás', () => {
    expect(ask('/art/manifest.json')).toBe('sigue');
    expect(ask('/art/manifest.json?v=abc')).toBe('sigue');
  });
  it('lo que no está, no: ni un dibujo suelto ni la carpeta entera', () => {
    expect(ask('/art/portada.webp')).toBe(404);
    expect(ask('/art/')).toBe(404);
    expect(ask('/art/manifest.json', join(dir, 'no-existe'))).toBe(404);
    expect(ask('/art/%2e%2e%2ffuera.txt')).toBe(404);
    expect(ask('/art/%')).toBe(404);
  });
  it('lo demás no cambia: la página, el código y otros archivos', () => {
    for (const url of ['/', '/?vista=b', '/src/art/art.ts', '/assets/ui/no-esta.webp']) expect(ask(url)).toBe('sigue');
  });
});
