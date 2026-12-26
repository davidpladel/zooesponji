import { expect, test, type Page } from '@playwright/test';

// Fallos apuntados en la 2.13.0 y arreglados en la 2.14.0 (plan 2026-12-23-arreglos-2-14.md). Comparten página para no
// cargar el juego en cada una. La lógica, sin navegador: `caballoMalito.test.ts` y `cuidadosTamano.test.ts`.
test.setTimeout(120_000);

/* eslint-disable @typescript-eslint/no-explicit-any */
const errors: string[] = [];
let page: Page;

async function open(p: Page): Promise<void> {
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('/?sin-tutorial');
  await p.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'), undefined, { timeout: 90_000 });
  await p.evaluate(async () => {
    const w = window as any;
    w.G = w.__GAME__;
    w.Z = w.__ZOO__;
    w.S = (await import('/src/systems/session.ts' as string)).getSession();
    w.sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    w.until = async (f: () => boolean, ms = 40_000) => {
      const t = Date.now();
      while (!f() && Date.now() - t < ms) await w.sleep(40);
      return f();
    };
    w.G.scene.getScene('Title').scene.start('World');
    w.G.scene.getScene('Title').scene.launch('Hud');
    await w.until(() => w.Z.activeScenes().includes('World') && w.Z.activeScenes().includes('Hud'));
    w.W = w.G.scene.getScene('World');
    await w.Z.addCoins(9000);
    for (const id of ['establo', 'clinic']) await w.Z.buy(id);
    await w.until(() => w.Z.horsesInStable().includes('canela'));
    // Lo que avisan la cura y la limpieza, para contar cuántas veces se abren y se cierran.
    w.heard = [];
    const { bus } = await import('/src/systems/events.ts' as string);
    for (const name of ['cure-opened', 'cure-closed', 'clean-opened', 'clean-closed']) bus.on(name, (payload: any) => w.heard.push({ name, ...payload }));
  });
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: { width: 915, height: 412 } });
  await open(page);
});
test.afterAll(() => page.close());
test.afterEach(() => {
  expect(errors.splice(0)).toEqual([]);
});

test.describe('caballos malitos', () => {
  test('un visitante no se sube a un caballo malito; curado, sí', async () => {
    const seats = await page.evaluate(async () => {
      const { W, S, sleep } = window as any;
      const pen = W.pens.pens.find((p: any) => p.id === 'establo');
      const tries = async (sick: string[]) => {
        await S.setCare({ dirty: [], sick, muddy: [] });
        await sleep(100);
        const horse = pen.animals.find((a: any) => a.residentId === 'canela');
        let asked = 0;
        // Visitante de mentira pegado a Canela: cuenta si se le ofrece asiento, sin sentarlo.
        W.pens.startRides(pen, { standing: [{ x: horse.walker.x, y: horse.walker.y }], seat: () => { asked += 1; return null; } });
        return asked;
      };
      return { sick: await tries(['canela']), healthy: await tries([]) };
    });
    expect(seats).toEqual({ sick: 0, healthy: 1 });
  });

  test('en la lección de montar nadie se pone malito; al cerrarla, sí', async () => {
    const r = await page.evaluate(async () => {
      const { W, Z, S, G, sleep, until } = window as any;
      await S.setCare({ dirty: [], sick: [], muddy: [] });
      const real = W.care;
      W.scene.launch('Tutorial', { from: 'menu', lessons: ['montar'] });
      await until(() => Z.tutorialLesson() === 'montar');
      W.care = { update: () => [{ type: 'sick', residentId: 'canela' }] };
      await sleep(500);
      const during = { sick: [...S.care.sick], saddle: W.fenceSaddleTile() !== null, lesson: Z.tutorialLesson() };
      G.scene.getScene('Tutorial').finish();
      const after = await until(() => S.care.sick.includes('canela'), 3000);
      W.care = real;
      await S.setCare({ dirty: [], sick: [], muddy: [] });
      return { during, after };
    });
    expect(r).toEqual({ during: { sick: [], saddle: true, lesson: 'montar' }, after: true });
  });
});
