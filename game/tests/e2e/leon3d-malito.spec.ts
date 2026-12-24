import { expect, test, type Page } from '@playwright/test';

/** Bills y Sasha malitos en 3D: solo con sus dibujos importados (GitHub no los tiene). */
const LIONS = ['bills', 'sasha'] as const;
type Lion = (typeof LIONS)[number];
const SICK = /^(enfermo|estornuda)/;

async function start(page: Page): Promise<void> {
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => {
    const scenes = window.__ZOO__?.activeScenes() ?? [];
    return scenes.includes('World') && scenes.includes('Hud');
  });
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('leon-cuidado' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
}
const errorsOf = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
};
/** Apunta los tipos de dibujo distintos (`mastica2` → `mastica`) que se ven durante `ms`. */
const watch = (page: Page, hook: 'feedLion3d' | 'cureAnimal3d', ms: number): Promise<string[]> =>
  page.evaluate(
    ([which, time]) =>
      new Promise<string[]>((resolve) => {
        const seen = new Set<string>();
        const timer = setInterval(() => {
          const name = window.__ZOO__![which]();
          if (name) seen.add(name.replace(/\d+$/, ''));
        }, 20);
        setTimeout(() => {
          clearInterval(timer);
          resolve([...seen]);
        }, time);
      }),
    [hook, ms] as const,
  );

/** Abre la comida y le lleva carne: devuelve las caras que pone. */
async function giveMeat(page: Page): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + foods.carne!.x, box.y + foods.carne!.y);
  await page.mouse.down();
  await page.mouse.move(box.x + animal.x, box.y + animal.y, { steps: 8 });
  const seen = watch(page, 'feedLion3d', 1200);
  await page.mouse.up();
  return seen;
}

for (const who of LIONS) {
  test(`${who} en el recinto: malito, cara pachucha; al curarse, vuelve a sus gestos`, async ({ page }) => {
    const errors = errorsOf(page);
    await start(page);
    // Solo se mueven los animales que se ven: la cuidadora va hasta su recinto y se queda allí.
    await page.evaluate(() => window.__ZOO__!.feedResident('bills'));
    await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Feed'), undefined, { timeout: 90_000 });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));
    await page.evaluate((id) => window.__ZOO__!.forceSick(id), who);
    await page.waitForFunction((id) => /^enfermo/.test(window.__ZOO__!.penLion3d(id)!), who);
    // Parado, ni un gesto de sano; andando, anda como siempre.
    const seen = await page.evaluate(
      (id) =>
        new Promise<string[]>((resolve) => {
          const names = new Set<string>();
          const timer = setInterval(() => names.add(window.__ZOO__!.penLion3d(id)!), 20);
          setTimeout(() => {
            clearInterval(timer);
            resolve([...names]);
          }, 8000);
        }),
      who,
    );
    expect(seen.filter((n) => !/^(enfermo|estornuda|anda-)/.test(n))).toEqual([]);
    // El otro león sigue sano.
    expect(await page.evaluate((id) => window.__ZOO__!.penLion3d(id), who === 'bills' ? 'sasha' : 'bills')).not.toMatch(SICK);
    await page.evaluate((id) => window.__ZOO__!.cureResident(id), who);
    await page.waitForFunction((id) => !/^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d(id)!), who, { timeout: 1000 });
    await page.waitForFunction((id) => /^(parpadeo|guino|cara|rasca)/.test(window.__ZOO__!.penLion3d(id)!), who, { timeout: 30_000 });
    expect(errors).toEqual([]);
  });

  test(`${who} en la comida: malito al abrir y asco al darle carne`, async ({ page }) => {
    await start(page);
    await page.evaluate((id) => window.__ZOO__!.forceSick(id), who);
    await page.evaluate((id) => window.__ZOO__!.openFeed(id), who);
    await page.waitForFunction(() => /^enfermo/.test(window.__ZOO__!.feedLion3d() ?? ''));
    const seen = await giveMeat(page);
    expect(seen).toContain('asco');
    expect(seen).not.toContain('mastica');
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.feedLion3d())).toMatch(SICK);
  });

  test(`${who} en la clínica y en la cura: malito hasta la última medicina; después, feliz`, async ({ page }) => {
    const errors = errorsOf(page);
    await start(page);
    await page.evaluate(async (id) => {
      await window.__ZOO__!.giveClinic();
      await window.__ZOO__!.forceSick(id);
      window.__ZOO__!.openClinic();
    }, who);
    await page.waitForFunction((id) => window.__ZOO__!.clinicBeds()?.includes(id), who);
    await page.waitForFunction((id) => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()!.indexOf(id)) ?? ''), who);
    await page.evaluate((id) => window.__ZOO__!.openCure(id), who);
    await page.waitForFunction(() => window.__ZOO__!.cureAnimal3d() !== null);
    const box = (await page.locator('canvas').boundingBox())!;
    // Hacen falta cinco medicinas.
    for (const [i, id] of (['pastilla', 'jarabe', 'vendaje', 'termometro', 'pastilla'] as const).entries()) {
      expect(await page.evaluate(() => window.__ZOO__!.cureAnimal3d())).toMatch(SICK);
      const { animal, medicines } = (await page.evaluate(() => window.__ZOO__!.cureTargets()))!;
      await page.mouse.move(box.x + medicines[id]!.x, box.y + medicines[id]!.y);
      await page.mouse.down();
      await page.mouse.move(box.x + animal.x, box.y + animal.y, { steps: 8 });
      const seen = watch(page, 'cureAnimal3d', 1300);
      await page.mouse.up();
      if (i < 4) {
        expect((await seen).filter((n) => !SICK.test(n))).toEqual([]);
        await page.waitForFunction((n) => window.__ZOO__!.cureDoses() === n, i + 1);
      } else expect(await seen).toContain('feliz');
    }
    expect(errors).toEqual([]);
  });
}

test('sin la hoja de malito (o si falla la carga): sigue en 3D como sano, y en la cura el de siempre, sin errores del juego', async ({ page }) => {
  await page.route('**/art/3d-leon*-cuidado*', (route) => route.abort());
  const broken: string[] = [];
  page.on('pageerror', (e) => broken.push(e.message));
  await start(page);
  await page.evaluate(() => window.__ZOO__!.forceSick('bills'));
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__ZOO__!.penLion3d('bills'))).toMatch(/^(quieto|parpadeo|guino|cara|rasca|anda-|pie-)/);
  await page.evaluate(() => window.__ZOO__!.openFeed('bills'));
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  expect(await giveMeat(page)).toContain('asco');
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).not.toMatch(SICK);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => window.__ZOO__!.clinicBeds()?.includes('bills'));
  await page.evaluate(() => window.__ZOO__!.openCure('bills'));
  await page.waitForFunction(() => window.__ZOO__!.cureTargets() !== null);
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.__ZOO__!.cureAnimal3d())).toBeNull();
  expect(broken).toEqual([]);
});
