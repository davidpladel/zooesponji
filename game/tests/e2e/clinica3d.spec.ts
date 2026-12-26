import { expect, test, type Page } from '@playwright/test';

/** La clínica por dentro en 3D (`?vista=b`): sin malitos, con dos (uno se cura y el otro sigue) y sala lisa si no llegan los dibujos. */
test.setTimeout(120_000);

/** Entra en el parque. Sin la sala importada (GitHub no tiene los dibujos) no hay nada que mirar. */
async function enter(page: Page): Promise<string[]> {
  const manifest = await page.request.get('/art/manifest.json');
  const salas = manifest.ok() ? ((await manifest.json()) as { salas?: { clinica?: unknown } }).salas : undefined;
  test.skip(!salas?.clinica, 'Solo con la clínica en 3D importada');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { width, height } = page.viewportSize()!;
  await page.goto('/?sin-tutorial&vista=b');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  await page.mouse.click(width / 2, height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  return errors;
}
async function openClinic(page: Page, sick: string[]): Promise<void> {
  await page.evaluate(async (ids) => {
    await window.__ZOO__!.giveClinic();
    for (const id of ids) await window.__ZOO__!.forceSick(id);
    window.__ZOO__!.openClinic();
  }, sick);
  await page.waitForFunction(() => window.__ZOO__!.clinicBeds() !== null && window.__ZOO__!.clinicBedPos(1) !== null, undefined, { timeout: 20_000 });
}
/** Toca la primera camilla y, cuando llega la cuidadora, da las cinco medicinas. */
async function cureFirst(page: Page): Promise<void> {
  const bed = (await page.evaluate(() => window.__ZOO__!.clinicBedPos(0)))!;
  await page.mouse.click(bed.x, bed.y);
  await page.waitForFunction(() => window.__ZOO__!.cureTargets() !== null, undefined, { timeout: 20_000 });
  for (const [i, id] of (['pastilla', 'jarabe', 'vendaje', 'termometro', 'pastilla'] as const).entries()) {
    const { animal, medicines } = (await page.evaluate(() => window.__ZOO__!.cureTargets()))!;
    await page.mouse.move(medicines[id]!.x, medicines[id]!.y);
    await page.mouse.down();
    await page.mouse.move(animal.x, animal.y, { steps: 8 });
    await page.mouse.up();
    if (i < 4) await page.waitForFunction((n) => window.__ZOO__!.cureDoses() === n, i + 1);
    await page.waitForTimeout(700);
  }
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Cure') && window.__ZOO__!.activeScenes().includes('Clinic'), undefined, { timeout: 20_000 });
}
const room = (page: Page) => page.evaluate(() => window.__ZOO__!.clinicRoom());
const beds = (page: Page) => page.evaluate(() => window.__ZOO__!.clinicBeds());

test('sin malitos: la sala nueva con sus adornos en marcha, y tocar una camilla no abre nada', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const errors = await enter(page);
  await openClinic(page, []);
  const seen = (await room(page))!;
  expect(seen.pieces).toEqual(expect.arrayContaining(['mural', 'cruz', 'bascula', 'pecera', 'mostrador']));
  expect(seen.moving).toBe(true);
  expect(await beds(page)).toEqual([null, null]);
  const bed = (await page.evaluate(() => window.__ZOO__!.clinicBedPos(0)))!;
  await page.mouse.click(bed.x, bed.y);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__ZOO__!.activeScenes())).toContain('Clinic');
  expect(await page.evaluate(() => window.__ZOO__!.activeScenes())).not.toContain('Cure');
  expect(errors).toEqual([]);
});

test('con dos malitos: adornos quietos; se cura uno y el otro sigue en la clínica, también al girar el móvil', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page);
  await openClinic(page, ['bills', 'sasha']);
  const [first, second] = (await beds(page))!;
  expect([first, second].sort()).toEqual(['bills', 'sasha']);
  expect((await room(page))!.moving).toBe(false);
  await cureFirst(page);
  expect(await beds(page)).toEqual([second, null]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1500);
  expect((await room(page))!.pieces).toContain('mostrador');
  expect(await beds(page)).toEqual([second, null]);
  expect(errors).toEqual([]);
});

test('si no llegan los dibujos: sala lisa, y se puede curar', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.route('**/art/sala-clinica*', (route) => route.abort());
  const errors = await enter(page);
  await openClinic(page, ['bills']);
  expect(await room(page)).toBeNull();
  await cureFirst(page);
  expect(await beds(page)).toEqual([null, null]);
  expect(errors).toEqual([]);
});
