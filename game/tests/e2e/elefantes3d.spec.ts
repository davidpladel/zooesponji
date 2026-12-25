import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Tembo, Kali, Raja y Mali en 3D: solo con sus dibujos importados (GitHub no los tiene). Sin azar: el sitio y la sed se fuerzan. */
const ELEFANTES = ['tembo', 'kali', 'raja', 'mali'] as const;
const LOOKS = ['elefante-africano', 'elefante-africano-kali', 'elefante-asiatico', 'elefante-asiatico-mali'];
const SICK = /^(enfermo|estornuda)/;

interface Vec { x: number; y: number }
interface Rect extends Vec { width: number; height: number }
interface Animal { residentId: string; thirst: number; itch: number; roam: { pos: Vec; target: Vec | null; rest: number }; walker: { object: Phaser.GameObjects.Sprite; x: number; y: number; moveTo(x: number, y: number): void; stop(): void } }
interface PenLike { id: string; rect: Rect; space: { inner: Rect }; animals: Animal[]; wallowRest: number }
interface Lab { __PEN__: () => PenLike; __GAME__: Phaser.Game }
type PenName = 'elefantes-africanos' | 'elefantes-asiaticos';

async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('elefante-asiatico-mali-barro' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(9000);
    for (const id of ['elefantes-africanos', 'elefantes-asiaticos', 'extra-elefantes-africanos', 'extra-elefantes-asiaticos'] as const) if (!(await window.__ZOO__!.buy(id))) throw new Error(`No se ha podido comprar ${id}`);
  });
  return errors;
}
const dressed = (page: Page, ids: readonly string[]): Promise<unknown> => page.waitForFunction((all) => all.every((id) => window.__ZOO__!.penLion3d(id) !== null), ids, { timeout: 60_000 });
/** El recinto por dentro, para la prueba, y la cámara en él. */
async function lab(page: Page, name: PenName): Promise<void> {
  await page.evaluate((penId) => {
    const w = window as unknown as Lab;
    const world = w.__GAME__.scene.getScene('World');
    w.__PEN__ = () => (world as unknown as { pens: { pens: PenLike[] } }).pens.pens.find((p) => p.id === penId)!;
    const { rect } = w.__PEN__();
    world.cameras.main.stopFollow();
    world.events.on('postupdate', () => world.cameras.main.centerOn(rect.x + rect.width / 2, rect.y + rect.height / 2));
  }, name);
}
async function drop(page: Page, targets: () => Promise<{ from: Vec; to: Vec }>, hook: 'feedLion3d' | 'cureAnimal3d', ms: number): Promise<string[]> {
  const box = (await page.locator('canvas').boundingBox())!;
  const { from, to } = await targets();
  await page.mouse.move(box.x + from.x, box.y + from.y);
  await page.mouse.down();
  await page.mouse.move(box.x + to.x, box.y + to.y, { steps: 6 });
  const seen = page.evaluate(
    ([which, time]) =>
      new Promise<string[]>((resolve) => {
        const all = new Set<string>();
        const timer = setInterval(() => all.add(window.__ZOO__![which]() ?? ''), 20);
        setTimeout(() => (clearInterval(timer), resolve([...all])), time);
      }),
    [hook, ms] as const,
  );
  await page.mouse.up();
  return seen;
}
/** Suelta la comida encima del elefante y apunta los dibujos que pone. */
async function give(page: Page, food: 'manzana' | 'platano' | 'piedra', ms: number): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  return drop(page, async () => {
    const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
    return { from: foods[food]!, to: animal };
  }, 'feedLion3d', ms);
}
/** Lleva a `id` a un paso del charco, con ganas, y al otro, quieto y lejos; apunta sus dibujos hasta que sale uno que empieza por `until`. */
async function wallow(page: Page, name: PenName, id: string, muddy: boolean, until: string): Promise<{ frames: string[]; near: number; patches: boolean }> {
  return page.evaluate(
    async ([penId, who, mud, end]) => {
      const w = window as unknown as Lab;
      const zoo = window.__ZOO__!;
      if (mud) await zoo.forceMuddy(penId);
      const pen = w.__PEN__();
      const { inner } = pen.space;
      const puddle = zoo.puddleOf(penId)!;
      const far = { x: puddle.x > inner.x + inner.width / 2 ? inner.x + 22 : inner.x + inner.width - 22, y: inner.y + inner.height - 20 };
      for (const a of pen.animals) {
        const at = a.residentId === who ? { x: puddle.x, y: puddle.y + 24 } : far;
        a.walker.moveTo(at.x, at.y);
        a.walker.stop();
        a.roam = { ...a.roam, pos: at, target: null, rest: 1e9 };
        a.thirst = 1e9;
        a.itch = a.residentId === who ? 1 : 1e9;
      }
      pen.wallowRest = 0;
      const me = pen.animals.find((a) => a.residentId === who)!;
      const world = w.__GAME__.scene.getScene('World');
      return new Promise((resolve) => {
        const frames: string[] = [];
        let near = 0;
        // Las manchas de píxeles de siempre no se le pintan encima mientras se reboza.
        let patches = false;
        const marks = (world as unknown as { pens: { mudMarks: Map<string, { visible: boolean }> } }).pens.mudMarks;
        const look = (): void => {
          const frame = zoo.penLion3d(who)!;
          if (frames.at(-1) !== frame) frames.push(frame);
          if (/^(barrizal|chapotea)/.test(frame)) near = Math.max(near, Math.hypot(me.walker.x - puddle.x, me.walker.y - puddle.y));
          if (/^barrizal/.test(frame) && marks.get(who)?.visible) patches = true;
          if (!frames.some((n) => /^(barrizal|chapotea)/.test(n)) || !frame.startsWith(end)) return;
          world.events.off('postupdate', look);
          resolve({ frames, near, patches });
        };
        world.events.on('postupdate', look);
      });
    },
    [name, id, muddy, until] as const,
  );
}
const kinds = (names: string[]): string[] => names.map((n) => n.replace(/\d+$/, ''));

test('los cuatro con su hoja; en el charco de agua, Kali juega; Tembo bebe con la trompa sin pisar el agua; sucio, deja la orilla; en el de barro, Raja se reboza', async ({ page }) => {
  const errors = await start(page);
  await dressed(page, ELEFANTES);
  await lab(page, 'elefantes-africanos');
  const keys = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    return [...new Set((world.children.list as Phaser.GameObjects.Image[]).map((o) => o.texture?.key ?? '').filter((k) => k.startsWith('3d-elefante')))].sort();
  });
  expect(keys).toEqual(LOOKS.map((l) => `3d-${l}-paseo`).sort());

  // Kali, en el charco de agua: juega y sale limpia.
  const play = await wallow(page, 'elefantes-africanos', 'kali', false, 'quieto');
  expect(play.frames).toEqual(expect.arrayContaining(['bebe0', 'chapotea0', 'ducha3', 'chapotea1']));
  // Dentro del charco, sin salirse: los pies, 9 px por debajo de su centro.
  expect(play.near).toBeLessThan(10);
  expect((await page.evaluate(() => window.__ZOO__!.care())).dirty).toEqual([]);

  const log = await page.evaluate(
    () =>
      new Promise<{ frames: string[]; flips: boolean[]; feet: Vec[]; shore: number }>((resolve) => {
        const w = window as unknown as Lab;
        const world = w.__GAME__.scene.getScene('World');
        const pen = w.__PEN__();
        const { rect, space } = pen;
        // Kali, quieta en la otra punta; Tembo, a unos pasos de la charca (está en (176, 48) del recinto) y con sed.
        const spots: Record<string, Vec> = { kali: { x: space.inner.x + 22, y: space.inner.y + space.inner.height - 20 }, tembo: { x: rect.x + 130, y: rect.y + 80 } };
        for (const a of pen.animals) {
          const at = spots[a.residentId]!;
          a.walker.moveTo(at.x, at.y);
          a.walker.stop();
          a.roam = { ...a.roam, pos: at, target: null, rest: 1e9 };
          a.thirst = a.residentId === 'tembo' ? 0 : 1e9;
        }
        const tembo = pen.animals.find((a) => a.residentId === 'tembo')!;
        const out = { frames: [] as string[], flips: [] as boolean[], feet: [] as Vec[], shore: rect.x + 176 };
        const look = (): void => {
          const name = window.__ZOO__!.penLion3d('tembo')!;
          const { x, y } = tembo.walker;
          if (name.startsWith('bebe')) {
            const skin = (world.children.list as Phaser.GameObjects.Image[]).find((o) => o.texture?.key.startsWith('3d-elefante-africano-paseo'))!;
            if (out.frames.at(-1) !== name) out.frames.push(name);
            out.flips.push(skin.flipX);
            if (out.feet.at(-1)?.x !== x || out.feet.at(-1)?.y !== y) out.feet.push({ x, y });
            // Ya ha bebido un trago: se ensucia allí mismo.
            if (name === 'bebe4') void window.__ZOO__!.forceSoil('tembo');
          } else if (out.frames.length > 0 && /^barro-/.test(name) && tembo.roam.pos.x === x) {
            if ((tembo as unknown as { shore: unknown }).shore !== null) return;
            world.events.off('postupdate', look);
            resolve(out);
          }
        };
        world.events.on('postupdate', look);
      }),
  );
  expect(log.frames.slice(0, 3)).toEqual(['bebe0', 'bebe1', 'bebe2']);
  expect(log.frames).toEqual(expect.arrayContaining(['bebe3', 'bebe4']));
  // Quieto, a la izquierda del agua y mirándola (los dibujos miran a la izquierda: va del revés).
  expect(log.feet).toHaveLength(1);
  expect(log.feet[0]!.x).toBeLessThan(log.shore - 8);
  expect(new Set(log.flips)).toEqual(new Set([true]));

  // Raja, en el de barro: a su manera, y sale sucio.
  await lab(page, 'elefantes-asiaticos');
  const roll = await wallow(page, 'elefantes-asiaticos', 'raja', true, 'barro-quieto');
  expect(roll.frames).toEqual(expect.arrayContaining(['tierra0', 'barrizal0', 'barrizal1', 'barrizal2', 'barrizal3']));
  expect(roll.near).toBeLessThan(10);
  expect(roll.patches).toBe(false);
  expect([...(await page.evaluate(() => window.__ZOO__!.care())).dirty].sort()).toEqual(['raja', 'tembo']);
  expect(errors).toEqual([]);
});

test('Mali: el baño entero, con sus cuatro caras y limpia al final; plátano, sin manzana en la trompa; manzana, fiesta; piedra, asco; malita y curada', async ({ page }) => {
  const errors = await start(page);
  await dressed(page, ['mali']);
  await page.evaluate(async () => {
    await window.__ZOO__!.forceSoil('mali');
    window.__ZOO__!.openClean('mali');
  });
  await page.waitForFunction(() => window.__ZOO__!.cleanAnimal3d() !== null);
  expect(await page.evaluate(() => window.__ZOO__!.cleanAnimal3d())).toEqual({ name: 'bano-frente', mud: 1 });
  // Llena su sitio: su dibujo de siempre, a escala entera, se quedaba en el 20 % del alto (en un móvil, en el 13 %).
  const tall = () => page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('Clean') as unknown as { animal: { displayHeight: number } }).animal.displayHeight / window.innerHeight);
  expect(await tall()).toBeGreaterThan(0.21);
  // Se frota de verdad, con la herramienta de cada paso encima de ella.
  // La cara se apunta sin parar, también mientras se frota: la risa dura un momento y entre pasada y pasada se puede escapar.
  await page.evaluate(() => {
    const seen: string[] = ((window as unknown as { __STEPS__: string[] }).__STEPS__ = []);
    setInterval(() => {
      const state = window.__ZOO__!.cleanState();
      const look = window.__ZOO__!.cleanAnimal3d();
      if (!state || !look) return;
      const label = `${state.step} ${look.name.replace(/\d+$/, '')}`;
      if (!seen.includes(label)) seen.push(label);
    }, 16);
  });
  const box = (await page.locator('canvas').boundingBox())!;
  for (let guard = 0; guard < 60; guard++) {
    const now = await page.evaluate(() => ({ state: window.__ZOO__!.cleanState(), at: window.__ZOO__!.cleanTargets() }));
    if (!now.state || now.state.step === 'hecho') break;
    const { animal, tool } = now.at!;
    await page.mouse.move(box.x + tool!.x, box.y + tool!.y);
    await page.mouse.down();
    for (let i = 0; i < 9; i++) await page.mouse.move(box.x + animal.x + (i % 2 ? 26 : -26), box.y + animal.y + (i % 3) * 5);
    await page.mouse.up();
    await page.waitForTimeout(60);
  }
  const steps = await page.evaluate(() => (window as unknown as { __STEPS__: string[] }).__STEPS__);
  expect(steps).toEqual(expect.arrayContaining(['cacahuete bano-frente', 'cepillo bano-frente', 'cepillo bano-lado', 'cepillo bano-culete', 'jabon bano-risa', 'agua bano-risa', 'toalla bano-risa']));
  await page.waitForFunction(() => window.__ZOO__!.cleanAnimal3d()?.name.startsWith('feliz') && window.__ZOO__!.cleanAnimal3d()!.mud === 0);
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Clean'), undefined, { timeout: 15_000 });
  expect((await page.evaluate(() => window.__ZOO__!.care())).dirty).toEqual([]);

  await page.evaluate(() => window.__ZOO__!.openFeed('mali'));
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  const banana = await give(page, 'platano', 3000);
  // Mali lo pela con la trompa (lo pidió David el 2026-12-25; antes hacía como que lo cogía).
  expect(banana).toEqual(expect.arrayContaining(['pela0', 'pela1', 'pela2', 'pela3']));
  expect(kinds(banana)).toEqual(expect.arrayContaining(['mastica', 'feliz']));
  expect(kinds(banana)).not.toContain('coge');
  const apple = await give(page, 'manzana', 3000);
  expect(apple).toEqual(expect.arrayContaining(['coge2', 'coge3']));
  expect(kinds(apple)).toEqual(expect.arrayContaining(['mastica', 'feliz']));
  expect(kinds(await give(page, 'piedra', 1200))).toContain('asco');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));

  await lab(page, 'elefantes-asiaticos');
  await page.evaluate(() => void window.__ZOO__!.forceSick('mali'));
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('mali')!), undefined, { timeout: 60_000 });
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()?.indexOf('mali') ?? -1) ?? ''));
  await page.evaluate(() => window.__ZOO__!.openCure('mali'));
  await page.waitForFunction(() => window.__ZOO__!.cureAnimal3d() !== null);
  let happy = false;
  for (const id of ['pastilla', 'jarabe', 'vendaje', 'termometro', 'pastilla', 'jarabe', 'vendaje', 'termometro'] as const) {
    expect(await page.evaluate(() => window.__ZOO__!.cureAnimal3d())).toMatch(SICK);
    const faces = await drop(page, async () => {
      const { animal, medicines } = (await page.evaluate(() => window.__ZOO__!.cureTargets()))!;
      return { from: medicines[id]!, to: animal };
    }, 'cureAnimal3d', 1300);
    happy = kinds(faces).includes('feliz');
    if (happy) break;
  }
  expect(happy).toBe(true);
  expect(errors).toEqual([]);
});

test('sin sus hojas: los elefantes y el baño de siempre, no van a beber, sin errores', async ({ page }) => {
  await page.route('**/art/3d-elefante*', (route) => route.abort());
  const errors = await start(page);
  await lab(page, 'elefantes-africanos');
  await page.evaluate(() => void ((window as unknown as Lab).__PEN__().animals.find((a) => a.residentId === 'tembo')!.thirst = 0));
  await page.evaluate(() => window.__ZOO__!.openFeed('mali'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1500);
  expect(await page.evaluate((ids) => ids.map((id) => window.__ZOO__!.penLion3d(id)), ELEFANTES)).toEqual([null, null, null, null]);
  expect(await page.evaluate(() => (window as unknown as { __PEN__: () => { animals: { residentId: string; shore: unknown }[] } }).__PEN__().animals.find((a) => a.residentId === 'tembo')!.shore)).toBeNull();
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  await page.keyboard.press('Escape');
  await page.evaluate(async () => {
    await window.__ZOO__!.forceSoil('mali');
    window.__ZOO__!.openClean('mali');
  });
  await page.waitForFunction(() => window.__ZOO__!.cleanState() !== null);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.__ZOO__!.cleanAnimal3d())).toBeNull();
  expect(errors).toEqual([]);
});
