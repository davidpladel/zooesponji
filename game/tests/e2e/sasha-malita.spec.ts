import { expect, test, type Page } from '@playwright/test';

// Sasha es la acompañante de Bills y las reglas la dejaban fuera: nunca enfermaba. Fallo visto por David (2026-12-24).
test.setTimeout(150_000);

async function startGame(page: Page): Promise<void> {
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('World'));
}

/** ¿Hay en esa pantalla un dibujo de la leona (y no el del león)? */
const pictures = (page: Page, scene: string) =>
  page.evaluate((name) => {
    const game = (window as unknown as { __GAME__: { scene: { getScene(n: string): { children: { list: { texture?: { key: string } }[] } } } } }).__GAME__;
    return game.scene.getScene(name).children.list.map((o) => o.texture?.key ?? '');
  }, scene);

test('Sasha malita: carita en el recinto, su dibujo en la clínica y en la cura, y se cura', async ({ page }) => {
  await startGame(page);
  const there = await page.evaluate(() => window.__ZOO__!.residentScreenPos('sasha') !== null);
  test.skip(!there, 'La leona solo sale con el arte importado');
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    await window.__ZOO__!.forceSick('sasha');
  });
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.careMarks('sasha')?.sick)).toBe(true);
  expect(await page.evaluate(() => window.__ZOO__!.careMarks('bills')?.sick)).toBe(false);

  await page.evaluate(() => window.__ZOO__!.openClinic());
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.clinicBeds())).toEqual(['sasha', null]);
  expect(await pictures(page, 'Clinic')).toContain('art-companion-leon');
  expect(await pictures(page, 'Clinic')).not.toContain('art-animal-leon');

  await page.evaluate(() => window.__ZOO__!.openCure('sasha'));
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.cureTargets() !== null)).toBe(true);
  expect(await pictures(page, 'Cure')).toContain('art-companion-leon');
  expect(await pictures(page, 'Cure')).not.toContain('art-animal-leon');

  const box = (await page.locator('canvas').boundingBox())!;
  await expect
    .poll(
      async () => {
        const at = await page.evaluate(() => window.__ZOO__!.cureTargets());
        const medicine = at && Object.values(at.medicines)[0];
        if (at && medicine) {
          await page.mouse.move(box.x + medicine.x, box.y + medicine.y);
          await page.mouse.down();
          for (let i = 1; i <= 12; i++) await page.mouse.move(box.x + medicine.x + ((at.animal.x - medicine.x) * i) / 12, box.y + medicine.y + ((at.animal.y - medicine.y) * i) / 12);
          await page.mouse.up();
        }
        return page.evaluate(() => window.__ZOO__!.care().sick);
      },
      { timeout: 90_000, intervals: [900] },
    )
    .toEqual([]);
});
