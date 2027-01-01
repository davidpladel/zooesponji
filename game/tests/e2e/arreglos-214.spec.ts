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

test.describe('la cura y la limpieza al cambiar el tamaño de la pantalla', () => {
  /** Cambia el tamaño (como al plegar el móvil o partir la pantalla) y espera a que esa ventana se vuelva a montar. */
  async function resize(scene: 'Cure' | 'Clean', width: number, height: number): Promise<void> {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(([name, w]) => {
      const s = (window as any).G.scene.getScene(name);
      return s.scale.width === w && (!s.scene.isActive() || s.children.list[0]?.width === w);
    }, [scene, width] as const);
  }
  const heard = (name: string) => page.evaluate((n) => (window as any).heard.filter((h: any) => h.name === n), name);

  test.beforeEach(async () => {
    await page.setViewportSize({ width: 915, height: 412 });
    await page.waitForFunction(() => (window as any).G.scale.width === 915);
    await page.evaluate(() => { (window as any).heard.length = 0; });
  });

  /** Abre la cura desde la clínica con esos animales malitos. */
  const openCure = (id: string, sick: string[]) =>
    page.evaluate(async ([residentId, list]) => {
      const { S, Z, until } = window as any;
      await S.setCare({ dirty: [], sick: list, muddy: [] });
      if (!Z.activeScenes().includes('Clinic')) Z.openClinic();
      await until(() => Z.activeScenes().includes('Clinic'));
      Z.openCure(residentId);
      await until(() => Z.cureTargets() !== null);
    }, [id, sick] as const);
  const give = (...ids: string[]) => page.evaluate((list) => { for (const id of list) (window as any).G.scene.getScene('Cure').give(id); }, ids);
  const leaveClinic = () =>
    page.evaluate(async () => {
      const { Z, until } = window as any;
      while (Z.activeScenes().includes('Cure')) { Z.back(); await until(() => !Z.activeScenes().includes('Cure'), 3000); }
      Z.back();
      await until(() => !Z.activeScenes().includes('Clinic'), 5000);
    });

  test('la cura conserva las medicinas dadas, y otro animal después empieza de cero', async () => {
    await openCure('canela', ['canela', 'sasha']);
    await give('pastilla', 'jarabe');
    await resize('Cure', 860, 400);
    expect(await page.evaluate(() => window.__ZOO__!.cureDoses())).toBe(2);
    expect(await heard('cure-opened')).toHaveLength(1);

    await page.evaluate(async () => {
      const { Z, until } = window as any;
      Z.back();
      await until(() => !Z.activeScenes().includes('Cure'));
      Z.openCure('sasha');
      await until(() => Z.cureTargets() !== null);
    });
    expect(await page.evaluate(() => window.__ZOO__!.cureDoses())).toBe(0);
    expect(await heard('cure-opened')).toHaveLength(2);

    // Y Sasha sigue siendo Sasha tras el cambio, no el león.
    await give('pastilla');
    await resize('Cure', 915, 412);
    expect(await page.evaluate(() => window.__ZOO__!.cureDoses())).toBe(1);
    const pictures = await page.evaluate(() => (window as any).G.scene.getScene('Cure').children.list.map((o: any) => o.texture?.key ?? ''));
    expect(pictures).not.toContain('art-animal-leon');
    await leaveClinic();
  });

  test('ya curado, se cierra sola y solo paga una vez', async () => {
    await openCure('canela', ['canela']);
    const before = await page.evaluate(() => (window as any).S.state.coins);
    await page.evaluate(() => {
      const cure = (window as any).G.scene.getScene('Cure');
      while (!cure.done) cure.give('pastilla');
    });
    await page.setViewportSize({ width: 860, height: 400 });
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.activeScenes().includes('Cure')), { timeout: 5000 }).toBe(false);
    // Más de lo que tarda en cerrarse la ventana de antes: no se cierra dos veces.
    await page.waitForTimeout(2200);
    expect(await heard('cure-closed')).toEqual([expect.objectContaining({ residentId: 'canela', done: true })]);
    const after = await page.evaluate(() => ({ coins: (window as any).S.state.coins, sick: (window as any).S.care.sick }));
    expect(after.sick).toEqual([]);
    const pay = after.coins - before;
    expect(pay).toBeGreaterThan(0);
    // Lo mismo que curarla sin tocar la pantalla.
    await openCure('canela', ['canela']);
    await page.evaluate(() => {
      const cure = (window as any).G.scene.getScene('Cure');
      while (!cure.done) cure.give('pastilla');
    });
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.activeScenes().includes('Cure')), { timeout: 5000 }).toBe(false);
    expect((await page.evaluate(() => (window as any).S.state.coins)) - after.coins).toBe(pay);
    await leaveClinic();
  });

  test('la limpieza conserva el paso, la barra y la cara', async () => {
    const cleaning = { step: 'cepillo', progress: 90, face: 'culete' };
    await page.evaluate(async (state) => {
      const { W, Z, G, until } = window as any;
      W.scene.pause();
      W.scene.launch('Clean', { residentId: 'rosita' });
      await until(() => Z.cleanState() !== null);
      G.scene.getScene('Clean').cleaning = state;
    }, cleaning);
    await resize('Clean', 860, 400);
    expect(await page.evaluate(() => window.__ZOO__!.cleanState())).toEqual(cleaning);
    expect(await heard('clean-opened')).toHaveLength(1);
    await page.evaluate(() => window.__ZOO__!.back());
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.activeScenes().includes('Clean'))).toBe(false);
    expect(await heard('clean-closed')).toEqual([expect.objectContaining({ done: false, step: 'cepillo' })]);
  });
});
