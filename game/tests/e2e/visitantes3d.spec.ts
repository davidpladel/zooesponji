import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Los visitantes y los dos cuidadores del parque nuevo: solo con los dibujos importados (GitHub no los tiene). */
interface Vec { x: number; y: number }
interface StaffGuts { pos: Vec; route: Vec[]; left: number; resume(): void }
interface Lab { __GAME__: Phaser.Game; __MIRA__: ReturnType<typeof setInterval> }

async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?sin-tutorial&vista=b&mapa=grande');
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('amara-parque' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'), undefined, { timeout: 60_000 });
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)), undefined, { timeout: 60_000 });
  return errors;
}
/** Compra el establo y deja a Canela quieta donde está: si pasea, puede alejarse antes de que llegue el visitante, y entonces no se monta. */
const stableWithCanela = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('establo'))) throw new Error('No se ha podido comprar el establo');
    const { pens } = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { pens: { pens: { id: string; animals: { residentId: string; roam: object }[] }[] } };
    const canela = pens.pens.find((p) => p.id === 'establo')!.animals.find((w) => w.residentId === 'canela')!;
    canela.roam = { ...canela.roam, target: null, rest: 60_000 };
  });
/** La cámara sigue a ese visitante: las hojas solo se cargan cerca de la pantalla. */
const follow = (page: Page, who: string): Promise<void> =>
  page.evaluate((name) => {
    const w = window as unknown as Lab;
    clearInterval(w.__MIRA__);
    w.__MIRA__ = setInterval(() => {
      const at = window.__ZOO__!.visitors3d().find((v) => v.who === name);
      const { main } = w.__GAME__.scene.getScene('World').cameras;
      if (at) main.stopFollow().centerOn(at.x, at.y);
    }, 30);
  }, who);
const one = (page: Page, who: string) => page.evaluate((name) => window.__ZOO__!.visitors3d().find((v) => v.who === name)!, who);

test('son 33 distintos, miran hacia donde van y los grupos no se separan en 20 s', async ({ page }) => {
  const errors = await start(page);
  await follow(page, 'grupo-nina');
  await expect.poll(async () => (await one(page, 'grupo-nina')).shown, { timeout: 30_000 }).toBe(true);
  const seen = await page.evaluate(async () => {
    const zoo = window.__ZOO__!;
    const first = zoo.visitors3d();
    let was = first;
    let wrong = 0;
    let apart = 0;
    let classic = 0;
    for (let i = 0; i < 200; i++) {
      await new Promise((r) => setTimeout(r, 100));
      const now = zoo.visitors3d();
      now.forEach((v, k) => {
        const dx = v.x - was[k]!.x;
        if (v.walking && Math.abs(dx) > 1.5 && was[k]!.facing === v.facing && v.facing.includes(dx > 0 ? 'left' : 'right')) wrong++;
        if (v.shown && v.frame === null) classic++;
        for (const o of now) if (o.party === v.party) apart = Math.max(apart, Math.hypot(o.x - v.x, o.y - v.y));
      });
      was = now;
    }
    return { who: first.map((v) => v.who), wrong, apart, classic };
  });
  expect(new Set(seen.who).size).toBe(33);
  expect(seen.wrong).toBe(0);
  expect(seen.classic).toBe(0);
  expect(seen.apart).toBeLessThan(96);
  expect(errors).toEqual([]);
});

test('los abuelos van a un banco, se sientan y se levantan', async ({ page }) => {
  const errors = await start(page);
  expect(await page.evaluate(() => window.__ZOO__!.sendVisitorToBench('mayores-ella'))).toBe(true);
  await follow(page, 'mayores-ella');
  await expect.poll(async () => (await one(page, 'mayores-ella')).pose, { timeout: 30_000 }).toBe('sentado');
  await expect.poll(async () => (await one(page, 'mayores-ella')).frame, { timeout: 15_000 }).toMatch(/^sienta-/);
  expect((await one(page, 'mayores-el')).pose).toBe('sentado');
  await expect.poll(async () => (await one(page, 'mayores-ella')).walking, { timeout: 60_000 }).toBe(true);
  expect(errors).toEqual([]);
});

for (const [label, prefix, first] of [['los dos amigos', 'duo3-', 'duo3-nino'], ['los dos hermanos', 'hermanos-', 'hermanos-nina']] as const) {
  test(`${label} van de la mano andando, con su hoja`, async ({ page }) => {
    const errors = await start(page);
    // El sorteo de darse la mano sale siempre que sí: la prueba no depende del azar.
    await page.evaluate((name) => {
      const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { visitors: { crowd: { parties: { members: { card: { who: string } }[]; hands: { next(): boolean } }[] } } };
      world.visitors.crowd.parties.find((p) => p.members[0]!.card.who === name)!.hands.next = () => true;
    }, first);
    await follow(page, first);
    await expect.poll(async () => (await one(page, first)).shown, { timeout: 30_000 }).toBe(true);
    await page.waitForFunction((family) => {
      const pair = window.__ZOO__!.visitors3d().filter((v) => v.who.startsWith(family));
      return pair.length === 2 && pair[0]!.party === pair[1]!.party && pair.every((v) => v.shown && v.walking && v.frame?.startsWith('mano|')) && pair[0]!.frame === pair[1]!.frame;
    }, prefix, { timeout: 90_000 });
    expect(errors).toEqual([]);
  });
}

test('el chico de blanco muestra la vista derecha dibujada en el parque', async ({ page }) => {
  const errors = await start(page);
  await follow(page, 'joven-blanco');
  await expect.poll(async () => (await one(page, 'joven-blanco')).frame, { timeout: 90_000 }).toMatch(/^anda-.*-derecha$/);
  expect(errors).toEqual([]);
});

test('los dos niños en el establo: si sube uno, el otro espera al lado', async ({ page }) => {
  const errors = await start(page);
  await stableWithCanela(page);
  // Si otros ya van hacia allí, no caben: se les manda en cuanto haya sitio.
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.sendVisitorInside('establo', 'duo3-nino')), { timeout: 60_000 }).toBe(true);
  await follow(page, 'duo3-nino');
  await page.waitForFunction(() => {
    const poses = window.__ZOO__!.visitors3d().filter((v) => v.who.startsWith('duo3-')).map((v) => v.pose).sort();
    return poses.join() === 'espera,monta';
  }, undefined, { timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.visitorRidesNow()), { timeout: 60_000 }).toBe(0);
  await expect.poll(async () => (await one(page, 'duo3-nino')).shown && (await one(page, 'duo3-nina')).shown).toBe(true);
  expect(errors).toEqual([]);
});

test('una visitante monta a caballo con su propio dibujo, se baja y se suelta su hoja', async ({ page }) => {
  const errors = await start(page);
  await stableWithCanela(page);
  // Si otros ya van hacia allí, no caben: se les manda en cuanto haya sitio.
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.sendVisitorInside('establo')), { timeout: 60_000 }).toBe(true);
  await follow(page, 'amara');
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.visitorRidesNow()), { timeout: 60_000 }).toBe(1);
  expect(await page.evaluate(() => window.__ZOO__!.visitorRideLooks()[0])).toMatchObject({ piece: null, riderVisible: false, horseVisible: true, rider3d: expect.stringMatching(/^pie-/) });
  expect((await one(page, 'amara')).shown).toBe(false);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.visitorRidesNow()), { timeout: 30_000 }).toBe(0);
  await expect.poll(async () => (await one(page, 'amara')).shown).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as unknown as Lab).__GAME__.textures.exists('3d-monta-amara')), { timeout: 30_000 }).toBe(false);
  expect(errors).toEqual([]);
});

test('un cuidador saluda a la cuidadora la primera vez, una sola vez, y ella se lo devuelve', async ({ page }) => {
  const errors = await start(page);
  await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { staff: { staff: { members: StaffGuts[] } } };
    const [tall] = world.staff.staff.members;
    const at = window.__ZOO__!.keeperPosition()!;
    tall!.pos = { x: at.x + 34, y: at.y };
    tall!.route = [];
    tall!.resume();
    tall!.left = 20_000;
  });
  const log = () => page.evaluate(() => window.__ZOO__!.staff3d()[0]!.log.filter((l) => l === 'hola' || l === 'gesto'));
  await expect.poll(log, { timeout: 30_000 }).toHaveLength(1);
  await page.waitForFunction(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { onFoot: { object: Phaser.GameObjects.Sprite } };
    return /^saluda/.test(String(world.onFoot.object.getData('dibujo3d')));
  });
  await page.waitForTimeout(8000);
  expect(await log()).toHaveLength(1);
  expect(errors).toEqual([]);
});
