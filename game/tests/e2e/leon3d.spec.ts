import { expect, test, type Page } from '@playwright/test';

/** Prueba del león y la leona en 3D: solo con sus dibujos importados (GitHub no los tiene). */
async function start(page: Page): Promise<void> {
  await page.goto('/?mapa=antes&sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => {
    const scenes = window.__ZOO__?.activeScenes() ?? [];
    return scenes.includes('World') && scenes.includes('Hud');
  });
  test.skip((await page.evaluate(() => window.__ZOO__!.penLion3d('bills'))) === null, 'Solo con los dibujos en 3D importados');
}

/** Apunta cada dibujo distinto que se ve durante `ms`. */
const watch = (page: Page, hook: 'pen-bills' | 'pen-sasha' | 'feed', ms: number): Promise<string[]> =>
  page.evaluate(
    ([which, time]) =>
      new Promise<string[]>((resolve) => {
        const seen = new Set<string>();
        const zoo = window.__ZOO__!;
        const timer = setInterval(() => {
          const name = which === 'feed' ? zoo.feedLion3d() : zoo.penLion3d(which === 'pen-bills' ? 'bills' : 'sasha');
          if (name) seen.add(name);
        }, 20);
        setTimeout(() => {
          clearInterval(timer);
          resolve([...seen]);
        }, time as number);
      }),
    [hook, ms] as const,
  );

test('en el recinto, el león y la leona andan, se sientan y hacen gestos', async ({ page }) => {
  await start(page);
  // Solo se mueven los animales que se ven: la cuidadora va hasta su recinto (a dar de comer) y se queda allí.
  await page.evaluate(() => window.__ZOO__!.feedResident('bills'));
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Feed'), undefined, { timeout: 90_000 });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));
  const all = await Promise.all([watch(page, 'pen-bills', 20_000), watch(page, 'pen-sasha', 20_000)]);
  for (const seen of all) {
    expect(seen.some((n) => n.startsWith('anda-'))).toBe(true);
    expect(seen.some((n) => n.startsWith('quieto'))).toBe(true);
    expect(seen.some((n) => /^(parpadeo|guino|cara|rasca)/.test(n))).toBe(true);
  }
});

for (const [who, food, face] of [
  ['bills', 'carne', 'mastica'],
  ['sasha', 'carne', 'mastica'],
  ['bills', 'zanahoria', 'asco'],
] as const) {
  test(`dar ${food} a ${who}: mira la comida, abre la boca y pone la cara de ${face}`, async ({ page }) => {
    await start(page);
    await page.evaluate((id) => window.__ZOO__!.openFeed(id), who);
    await page.waitForFunction(() => window.__ZOO__?.feedLion3d() != null);
    const targets = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
    const box = (await page.locator('canvas').boundingBox())!;
    const from = targets.foods[food]!;
    const { animal } = targets;
    await page.mouse.move(box.x + from.x, box.y + from.y);
    await page.mouse.down();
    await page.mouse.move(box.x + 60, box.y + from.y, { steps: 6 });
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.feedLion3d())).toBe('mira-izq');
    await page.mouse.move(box.x + animal.x, box.y + animal.y, { steps: 6 });
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.feedLion3d())).toBe('abre-cen');
    const seen = watch(page, 'feed', 1200);
    await page.mouse.up();
    expect((await seen).some((n) => n.startsWith(face))).toBe(true);
    // Después vuelve a esperar sentado.
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.feedLion3d())).toMatch(/^quieto/);
  });
}

test('la cuidadora: si nadie la mueve hace travesuras; al tocar para andar, las deja y anda', async ({ page }) => {
  await start(page);
  test.skip((await page.evaluate(() => window.__ZOO__!.keeper3d())) === null, 'Solo con los dibujos en 3D importados');
  await page.waitForFunction(() => !/^(quieta|parpadeo|anda|pie)/.test(window.__ZOO__!.keeper3d()!), undefined, { timeout: 30_000 });
  // El paseo dura menos de un segundo: se empieza a mirar, imagen a imagen, antes de mandarla andar.
  const seen = await page.evaluate(async () => {
    const zoo = window.__ZOO__!;
    const frame = (): Promise<unknown> => new Promise((r) => requestAnimationFrame(r));
    const kind = (): string => zoo.keeper3d()!.replace(/\d+$/, '');
    const end = performance.now() + 60_000;
    while (/^(quieta|parpadeo|anda|pie)/.test(kind()) && performance.now() < end) await frame();
    const kinds = [kind()];
    const { x, y } = zoo.keeperTile()!;
    if (![[3, 0], [-3, 0], [0, 3], [0, -3]].some(([dx, dy]) => zoo.goToTile(x + dx!, y + dy!))) return ['sin camino'];
    while (kinds.at(-1) !== 'quieta' && performance.now() < end) {
      await frame();
      if (kinds.at(-1) !== kind()) kinds.push(kind());
    }
    return kinds;
  });
  expect(seen[0]).not.toMatch(/^(quieta|parpadeo|anda|pie|sin camino)/);
  expect(seen[1]).toMatch(/^anda-/);
  expect(seen.at(-1)).toBe('quieta');
});
