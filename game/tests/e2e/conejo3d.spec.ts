import { expect, test, type Page } from '@playwright/test';

/** El conejo amigo: con sus dibujos importados se mueve; sin ellos (GitHub) o con la vista de siempre, sale el quieto. */
async function open(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?sin-tutorial&vista=b');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  return errors;
}
const hasSheet = async (page: Page): Promise<boolean> => {
  const manifest = await page.request.get('/art/manifest.json');
  return manifest.ok() && 'conejo-amigo' in ((await manifest.json()).dibujos3d ?? {});
};

/** Suelta el conejo encima de la cabra y apunta los dibujos del amigo que se ven, en orden. */
async function give(page: Page, ms = 3000): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null && window.__ZOO__!.feedFoodsHome());
  const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + foods.conejo!.x, box.y + foods.conejo!.y);
  await page.mouse.down();
  await page.mouse.move(box.x + animal.x, box.y + animal.y, { steps: 8 });
  const seen = page.evaluate(
    (time) =>
      new Promise<string[]>((resolve) => {
        const all: string[] = [];
        const timer = setInterval(() => {
          const now = window.__ZOO__!.feedFriend3d() ?? '';
          if (all.at(-1) !== now) all.push(now);
        }, 15);
        setTimeout(() => (clearInterval(timer), resolve(all)), time);
      }),
    ms,
  );
  await page.mouse.up();
  return seen;
}

for (const [name, viewport] of [['normal', null], ['pantalla baja apaisada', { width: 740, height: 340 }]] as const) {
  test(`el conejo sale, salta, saluda y se va (${name})`, async ({ page }) => {
    if (viewport) await page.setViewportSize(viewport);
    const errors = await open(page);
    test.skip(!(await hasSheet(page)), 'Solo con los dibujos en 3D importados');
    const loaded = page.waitForResponse((r) => r.url().includes('conejo-amigo'));
    await page.evaluate(() => window.__ZOO__!.openFeed('gordi'));
    await loaded;
    await page.waitForTimeout(500);
    const seen = await give(page);
    const kinds = seen.map((n) => n.replace(/\d+$/, ''));
    expect(kinds).toContain('salta');
    expect(kinds.indexOf('saluda')).toBeGreaterThan(kinds.indexOf('salta'));
    expect(seen.at(-1)).toBe('');
    // Otra vez: vuelve a empezar.
    await page.waitForFunction(() => !window.__ZOO__!.isFeedBusy());
    expect((await give(page)).join(' ')).toContain('saluda');
    expect(errors).toEqual([]);
  });
}

test('si su hoja no llega, sale el conejo quieto y no se rompe nada', async ({ page }) => {
  await page.route('**/*conejo-amigo*', (route) => route.abort());
  const errors = await open(page);
  await page.evaluate(() => window.__ZOO__!.openFeed('gordi'));
  expect(await give(page)).toEqual(['']);
  await page.waitForFunction(() => !window.__ZOO__!.isFeedBusy());
  expect(errors).toEqual([]);
});

test('cerrar mientras saluda no deja nada colgado', async ({ page }) => {
  const errors = await open(page);
  await page.evaluate(() => window.__ZOO__!.openFeed('gordi'));
  await page.waitForTimeout(1500);
  await give(page, 600);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__ZOO__!.openFeed('gordi'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  expect(await page.evaluate(() => window.__ZOO__!.feedFriend3d())).toBeNull();
  expect(errors).toEqual([]);
});
