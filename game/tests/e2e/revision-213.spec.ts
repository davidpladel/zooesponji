import { expect, test, type Page } from '@playwright/test';

// Los 7 fallos que encontró la revisión del código de la 2.13.0 (spec 2026-12-19, «Revisión del código (2026-12-22)»).
// Comparten página para no cargar el juego en cada uno: cada prueba empieza rehaciendo el mundo.
test.setTimeout(120_000);

/* eslint-disable @typescript-eslint/no-explicit-any */
const errors: string[] = [];
type Pos = { x: number; y: number };

async function open(page: Page): Promise<void> {
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mapa=antes&sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'), undefined, { timeout: 90_000 });
  await page.evaluate(async () => {
    const w = window as any;
    w.G = w.__GAME__;
    w.Z = w.__ZOO__;
    w.S = (await import('/src/systems/session.ts' as string)).getSession();
    w.sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    w.until = async (f: () => boolean, ms = 30_000) => {
      const t = Date.now();
      while (!f() && Date.now() - t < ms) await w.sleep(40);
      return f();
    };
    w.G.scene.getScene('Title').scene.start('World');
    w.G.scene.getScene('Title').scene.launch('Hud');
    await w.until(() => w.Z.activeScenes().includes('World') && w.Z.activeScenes().includes('Hud'));
    w.W = w.G.scene.getScene('World');
    await w.Z.addCoins(9000);
    for (const id of ['establo', 'clinic', 'acuario']) await w.Z.buy(id);
    /** El mundo de nuevo, con la cuidadora a pie junto al establo y sin ventanas, enfermos ni lecciones. */
    w.fresh = async (joystick = false) => {
      for (const top of ['Tutorial', 'Settings', 'Feed', 'Tank', 'Cure', 'Aquarium', 'Clinic']) if (!w.G.scene.isSleeping(top)) w.G.scene.stop(top);
      await w.S.updateSettings({ joystick, language: 'es' });
      await w.S.setCare({ dirty: [], sick: [], muddy: [] });
      w.W.scene.restart();
      await w.sleep(300);
      await w.until(() => w.Z.activeScenes().includes('World') && w.Z.horsesInStable().includes('canela'));
      const { approach } = w.W.stableSpots();
      w.W.onFoot.moveTo(approach.x * 16 + 8, approach.y * 16 + 8);
    };
  });
}

test.afterEach(() => {
  expect(errors.splice(0)).toEqual([]);
});

test.describe('revisión del código (915×412)', () => {
  let page: Page;
  const run = <T>(f: () => Promise<T>): Promise<T> => page.evaluate(f);
  const scenes = () => page.evaluate(() => window.__ZOO__!.activeScenes());
  const ride = () => page.evaluate(() => window.__ZOO__!.ride()?.residentId ?? null);
  const box = async (): Promise<Pos> => (await page.locator('canvas').first().boundingBox())!;
  const withArt = async (why: string): Promise<void> => {
    test.skip(!(await page.evaluate(() => window.__ZOO__!.artMode())), `Sin los dibujos importados (GitHub) ${why}`);
  };
  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 915, height: 412 } });
    await open(page);
  });
  test.afterAll(() => page.close());
  test.beforeEach(() => run(async () => (window as any).fresh()));
  test.afterEach(() => page.mouse.up());

  test.describe('la silla de la comida', () => {
    let saddle: Pos;
    let food: Pos;
    test.beforeEach(async () => {
      const at = await run(async () => {
        const { Z, until, sleep } = window as any;
        Z.openFeed('canela');
        await until(() => Z.feedSaddlePos() !== null);
        await sleep(400);
        const s = Z.feedSaddlePos();
        const foods = Object.values(Z.feedTargets().foods) as { x: number; y: number }[];
        return { saddle: s, food: foods.sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0]! };
      });
      const b = await box();
      saddle = { x: b.x + at.saddle.x, y: b.y + at.saddle.y };
      food = { x: b.x + at.food.x, y: b.y + at.food.y };
    });
    const stays = async (): Promise<void> => {
      await page.waitForTimeout(500);
      expect(await scenes()).toContain('Feed');
      expect(await ride()).toBeNull();
    };

    test('soltar encima una comida arrastrada deprisa no la monta', async () => {
      await page.mouse.move(food.x, food.y);
      await page.mouse.down();
      await page.waitForTimeout(60);
      // Deprisa: se mueve y se suelta en el mismo fotograma, y la comida se queda atrás (si no, tapa la silla).
      await page.evaluate(({ x, y }) => {
        const canvas = document.querySelector('canvas')!;
        for (const type of ['mousemove', 'mouseup']) {
          canvas.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, buttons: type === 'mouseup' ? 0 : 1, bubbles: true, cancelable: true }));
        }
      }, saddle);
      await stays();
    });

    test('un dedo que baja fuera y se levanta en la silla no la monta', async () => {
      await page.mouse.move(saddle.x, saddle.y - 90);
      await page.mouse.down();
      await page.mouse.move(saddle.x, saddle.y, { steps: 3 });
      await page.mouse.up();
      await stays();
    });

    test('tocarla, aunque el dedo tiemble un poco, sí la monta', async () => {
      await page.mouse.move(saddle.x, saddle.y);
      await page.mouse.down();
      await page.mouse.move(saddle.x + 5, saddle.y + 4);
      await page.mouse.up();
      await expect.poll(ride).toBe('canela');
    });
  });

  test('un pavo pendiente no la para de camino a la clínica', async () => {
    const r = await run(async () => {
      const { W, Z, sleep, until } = window as any;
      const door = Z.clinicDoorTile();
      Z.goToTile(door.x, door.y);
      const on = W.route[Math.min(6, W.route.length - 4)];
      W.stopWalking();
      W.parkLife.peacocks[0].walker.moveTo(on.x, on.y);
      W.tapPeacock(0);
      const waiting = Z.park().peacocks[0].state;
      W.walkToClinic();
      await sleep(50);
      const after = Z.park().peacocks[0].state;
      await until(() => Z.activeScenes().includes('Clinic') || (W.route.length === 0 && !Z.activeScenes().includes('Clinic')));
      await sleep(300);
      return { waiting, after, arrived: Z.activeScenes().includes('Clinic') };
    });
    expect(r).toEqual({ waiting: 'espera', after: 'quieto', arrived: true });
  });

  test('ir a cualquier otro sitio, o devolver el caballo, también deja al pavo a lo suyo', async () => {
    const r = await run(async () => {
      const { W, Z, S, until } = window as any;
      await S.markShopVisited?.();
      const left: Record<string, boolean> = {};
      const ways: Record<string, () => void> = {
        tienda: () => W.walkToPlace('tienda'),
        acuario: () => W.walkToPlace('acuario'),
        recinto: () => W.walkToPlace('leon'),
        tablon: () => W.walkToPlace('tablon'),
        camino: () => W.walkToPlace('camino', Z.gateApproachTile('leon')),
        caballo: () => W.dismount('boton'),
      };
      for (const [name, go] of Object.entries(ways)) {
        if (name === 'caballo') {
          Z.mount('canela', 'valla');
          await until(() => Z.riderSeated());
        }
        Z.bringPeacock(0);
        W.tapPeacock(0);
        if (Z.park().peacocks[0].state !== 'espera') throw new Error(`${name}: el pavo no la espera`);
        go();
        left[name] = W.peacockTarget === null && Z.park().peacocks[0].state === 'quieto';
        W.stopWalking();
      }
      return left;
    });
    expect(r).toEqual({ tienda: true, acuario: true, recinto: true, tablon: true, camino: true, caballo: true });
  });

  test('un caballo recién comprado que monta un visitante se ve entero al bajarse', async () => {
    await withArt('los visitantes no montan');
    const r = await run(async () => {
      const { W, Z, sleep, until } = window as any;
      await until(() => W.visitors.visitors.length > 0);
      await Z.setCounts({ establo: 3 });
      const horse = W.pens.find('lucero');
      const ridden = await until(() => {
        const v = W.visitors.visitors.find((x: any) => !x.seated);
        if (v) {
          Object.assign(v, { route: [], goal: null, wait: 5000, rested: 0 });
          v.walker.moveTo(horse.walker.x + 2, horse.walker.y);
        }
        return W.pens.rides.some((x: any) => x.horse === horse);
      });
      W.pens.rides.find((x: any) => x.horse === horse).leftMs = 0;
      await until(() => !horse.lent);
      await sleep(1200);
      const o = horse.walker.object;
      await Z.setCounts({ establo: 1 });
      return { ridden, visible: o.visible, alpha: o.alpha, scaleX: o.scaleX, scaleY: o.scaleY, angle: o.angle };
    });
    expect(r).toEqual({ ridden: true, visible: true, alpha: 1, scaleX: 1, scaleY: 1, angle: 0 });
  });

  for (const stops of [true, false]) {
    test(`un pavo que sale de la pantalla andando y ${stops ? 'se para fuera, al volver a verlo está quieto y enseña la cola' : 'sigue andando, al volver a verlo mueve las patas'}`, async () => {
      await withArt('el pavo no tiene fotogramas');
      const r = await run(async () => {
        const { W, Z, sleep, until } = window as any;
        Z.bringPeacock(0);
        const p = W.parkLife.peacocks[0];
        const from = { x: p.walker.x, y: p.walker.y };
        // Va y viene por el mismo trozo de camino, sin acabar nunca.
        p.route = Array.from({ length: 80 }, (_, i) => ({ x: from.x + (i % 2 ? 0 : 16), y: from.y }));
        p.state = 'anda';
        const tile = { x: Math.floor(from.x / 16), y: Math.floor(from.y / 16) };
        Z.lookAtTile(tile.x, tile.y);
        const walking = await until(() => p.sprite.visible && p.sprite.anims.isPlaying);
        Z.lookAtTile(tile.x < 58 ? 105 : 10, tile.y < 37 ? 65 : 10);
        const gone = await until(() => !p.sprite.visible);
        return { walking, gone };
      });
      expect(r).toEqual({ walking: true, gone: true });
      const back = await page.evaluate(async (stop) => {
        const { W, Z, sleep, until } = window as any;
        const p = W.parkLife.peacocks[0];
        if (stop) {
          p.route = [];
          await until(() => p.state === 'quieto');
          p.wait = 60_000;
          p.showOff = 60_000;
        }
        Z.lookAtTile(Math.floor(p.walker.x / 16), Math.floor(p.walker.y / 16));
        await until(() => p.sprite.visible);
        await sleep(200);
        const playing = p.sprite.anims.isPlaying;
        if (!stop) return { playing, tail: null };
        W.parkLife.fanPeacock(0);
        await sleep(600);
        return { playing, tail: String(p.sprite.frame.name) };
      }, stops);
      expect(back).toEqual(stops ? { playing: false, tail: '14' } : { playing: true, tail: null });
    });
  }

  test('cambiar de idioma montada en la lección de montar: vuelve a enseñar la silla', async () => {
    const r = await run(async () => {
      const { G, W, Z, until, sleep } = window as any;
      Z.openTutorial(['montar']);
      await until(() => Z.tutorialStep() === 'saddle');
      Z.mount('canela', 'valla');
      await until(() => Z.riderSeated() && Z.tutorialStep() === 'dismount');
      const riding = Z.tutorialStep();
      Z.openSettings();
      await until(() => Z.activeScenes().includes('Settings'));
      await G.scene.getScene('Settings').switchLanguage('en');
      await until(() => Z.language() === 'en' && Z.activeScenes().includes('Settings'));
      await sleep(500);
      G.scene.getScene('Settings').close();
      await until(() => Z.activeScenes().includes('World'));
      await sleep(600);
      return { riding, ride: Z.ride(), step: Z.tutorialStep(), hand: Z.tutorialHand() !== null, saddle: W.fenceSaddle.visible };
    });
    expect(r).toEqual({ riding: 'dismount', ride: null, step: 'saddle', hand: true, saddle: true });
  });

  test('la lección de la clínica montada en un caballo malito: enseña con otro animal', async () => {
    const r = await run(async () => {
      const { Z, until, sleep } = window as any;
      Z.mount('canela', 'valla');
      await until(() => Z.riderSeated());
      await Z.forceSick('canela', false);
      Z.openTutorial(['clinica']);
      await until(() => Z.tutorialStep() === 'tap-sick');
      await sleep(800);
      return { other: Z.tutorialPractice() !== 'canela', hand: Z.tutorialHand() !== null, trail: Z.tutorialTrailTiles().length > 0, ride: Z.ride()?.residentId };
    });
    expect(r).toEqual({ other: true, hand: true, trail: true, ride: 'canela' });
  });
});

for (const view of [
  { name: '915×412', width: 915, height: 412, locale: 'es-ES' },
  { name: '568×320 en árabe', width: 568, height: 320, locale: 'ar' },
] as const) {
  test.describe(`soltar el joystick donde se cogió (${view.name})`, () => {
    let page: Page;
    test.beforeAll(async ({ browser }) => {
      page = await browser.newPage({ viewport: { width: view.width, height: view.height }, locale: view.locale });
      await open(page);
    });
    test.afterAll(() => page.close());
    test.afterEach(() => page.mouse.up());

    test('encima de una camilla: ni se abre la cura ni echa a andar; un toque sí la abre', async () => {
      const at = await page.evaluate(async ([w, h]) => {
        const { G, W, Z, S, fresh, until } = window as any;
        await fresh(true);
        await S.setCare({ dirty: [], sick: ['canela'], muddy: [] });
        W.openClinic();
        await until(() => Z.activeScenes().includes('Clinic'));
        const s = G.scene.getScene('Clinic');
        // Que acabe de entrar: parada aún en el felpudo, la clínica se cerraría.
        await until(() => s.armed && !s.entering);
        s.keeper.stopRoute();
        // La parte de abajo de la camilla del malito, dentro de la zona del joystick (izquierda y abajo).
        const zone = s.beds.find((bed: any) => bed.residentId).parts.find((o: any) => o.type === 'Zone');
        const b = zone.getBounds();
        const p = { x: Math.min(b.right - 6, w * 0.4 - 6), y: b.bottom - 6 };
        return { ...p, inside: b.contains(p.x, p.y) && p.y >= h * 0.45 };
      }, [view.width, view.height] as const);
      expect(at.inside).toBe(true);
      const b = (await page.locator('canvas').first().boundingBox())!;
      const feet = () => page.evaluate(() => (window as any).G.scene.getScene('Clinic').keeper.feet as Pos);
      const scenes = () => page.evaluate(() => window.__ZOO__!.activeScenes());
      const start = await feet();
      await page.mouse.move(b.x + at.x, b.y + at.y);
      await page.mouse.down();
      await page.mouse.move(b.x + at.x + 40, b.y + at.y, { steps: 4 });
      await page.waitForTimeout(250);
      await page.mouse.move(b.x + at.x, b.y + at.y, { steps: 4 });
      await page.waitForTimeout(100);
      expect(await feet()).not.toEqual(start);
      await page.mouse.up();
      await page.waitForTimeout(100);
      const still = await feet();
      await page.waitForTimeout(500);
      expect(await feet()).toEqual(still);
      expect(await scenes()).not.toContain('Cure');
      await page.mouse.click(b.x + at.x, b.y + at.y);
      await expect.poll(scenes, { timeout: 20_000 }).toContain('Cure');
    });
  });
}
