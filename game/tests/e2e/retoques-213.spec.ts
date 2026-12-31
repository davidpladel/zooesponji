import { expect, test, type Page } from '@playwright/test';

// Retoques de la 2.13.0 pedidos por David antes de publicarla (spec 2026-12-19, «Retoques del 2026-12-22»).
// Comparten página para no cargar el juego en cada una.
test.setTimeout(120_000);

/* eslint-disable @typescript-eslint/no-explicit-any */
const errors: string[] = [];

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
    for (const id of ['establo', 'clinic', 'acuario']) await w.Z.buy(id);
  });
}

test.afterEach(() => {
  expect(errors.splice(0)).toEqual([]);
});

test.describe('la silla del establo y un caballo malito', () => {
  let page: Page;
  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 915, height: 412 } });
    await open(page);
  });
  test.afterAll(() => page.close());
  test.beforeEach(async () => {
    await page.evaluate(async () => {
      const { W, Z, S, sleep, until } = window as any;
      await S.setCare({ dirty: [], sick: [], muddy: [] });
      W.scene.restart();
      await sleep(300);
      await until(() => Z.activeScenes().includes('World') && Z.horsesInStable().includes('canela'));
      // Que ningún visitante se suba mientras tanto.
      W.visitors.seat = () => null;
      const { stand } = W.stableSpots();
      W.onFoot.moveTo(stand.x * 16 + 8, stand.y * 16 + 8);
      // Toca la silla (o el sitio donde estaría) y dice en qué caballo se sube.
      (window as any).tapSaddle = async () => {
        const s = W.stableSpots();
        Z.lookAtTile(s.saddle.x, s.saddle.y);
        await sleep(200);
        const at = W.worldToScreen({ x: s.saddle.x * 16 + 8, y: s.saddle.y * 16 + 4 });
        W.onPointerUp({ getDistance: () => 0, downX: at.x, downY: at.y, x: at.x, y: at.y });
        await sleep(100);
        await until(() => W.route.length === 0, 8000);
        await sleep(200);
        return Z.ride()?.residentId ?? null;
      };
    });
  });

  test('el único caballo está malito: la silla no está y no se monta; ya curado, vuelve y se monta', async () => {
    const r = await page.evaluate(async () => {
      const { W, Z, S, tapSaddle, sleep } = window as any;
      const healthy = Z.fenceSaddleTile() !== null;
      await Z.forceSick('canela', true);
      await sleep(100);
      // Si pasea justo debajo del toque se abre su comida (y está bien, pero no es lo que se mira): aquí, como si no.
      W.pens.residentAt = () => null;
      const sick = { saddle: Z.fenceSaddleTile(), rides: await tapSaddle(), byHand: Z.mount('canela', 'valla') };
      delete W.pens.residentAt;
      await S.cureAnimal('canela');
      await sleep(100);
      return { healthy, sick, cured: Z.fenceSaddleTile() !== null, rides: await tapSaddle() };
    });
    expect(r).toEqual({ healthy: true, sick: { saddle: null, rides: null, byHand: false }, cured: true, rides: 'canela' });
  });

  test('se pone malito mientras ella va andando hacia la silla: no se monta', async () => {
    const r = await page.evaluate(async () => {
      const { W, Z, sleep, until } = window as any;
      const { approach } = W.stableSpots();
      W.onFoot.moveTo(approach.x * 16 + 8, approach.y * 16 + 8);
      W.walkToSaddle();
      await Z.forceSick('canela', true);
      await until(() => W.route.length === 0, 8000);
      await sleep(200);
      return Z.ride();
    });
    expect(r).toBeNull();
  });

  test('se pone malito mientras va montada: sigue el paseo; al devolverlo, la silla ya no está', async () => {
    const r = await page.evaluate(async () => {
      const { W, Z, sleep, until } = window as any;
      Z.mount('canela', 'valla');
      await until(() => Z.riderSeated());
      await Z.forceSick('canela', true);
      await sleep(300);
      const riding = { id: Z.ride()?.residentId, seated: Z.riderSeated() };
      W.leaveHorse();
      await until(() => Z.horsesInStable().includes('canela'));
      return { riding, saddle: Z.fenceSaddleTile() };
    });
    expect(r).toEqual({ riding: { id: 'canela', seated: true }, saddle: null });
  });

  test('se pone malito mientras la espera fuera: vuelve a subirse y sigue su paseo', async () => {
    const r = await page.evaluate(async () => {
      const { W, Z, until } = window as any;
      const { approach } = W.stableSpots();
      W.onFoot.moveTo(approach.x * 16 + 8, approach.y * 16 + 8);
      Z.mount('canela', 'valla');
      await until(() => Z.riderSeated());
      W.leaveHorseAtDoor(W.mounted);
      const waiting = Z.rideHorse()?.waiting;
      await Z.forceSick('canela', true);
      W.scene.pause();
      W.scene.resume();
      await until(() => Z.riderSeated(), 8000);
      return { waiting, seated: Z.riderSeated(), id: Z.ride()?.residentId };
    });
    expect(r).toEqual({ waiting: true, seated: true, id: 'canela' });
  });

  test('la lección de montar: con el único caballo malito no empieza (no hay silla que enseñar)', async () => {
    const r = await page.evaluate(async () => {
      const { G, W, Z, S, sleep, until } = window as any;
      const lesson = async () => {
        W.scene.launch('Tutorial', { from: 'menu', lessons: ['montar'] });
        await sleep(500);
        const now = Z.tutorialLesson();
        G.scene.stop('Tutorial');
        await until(() => !Z.activeScenes().includes('Tutorial'));
        return now;
      };
      await Z.forceSick('canela', true);
      const sick = await lesson();
      await S.cureAnimal('canela');
      return { sick, healthy: await lesson() };
    });
    expect(r).toEqual({ sick: null, healthy: 'montar' });
  });

  test('varios caballos y uno malito, el más cercano: se sube a uno sano, aunque esté más lejos', async () => {
    const r = await page.evaluate(async () => {
      const { W, Z, tapSaddle, until, sleep } = window as any;
      while (!Z.horsesInStable().includes('lucero')) {
        await Z.buy('extra-establo');
        W.refresh();
        await sleep(300);
      }
      await until(() => W.pens.positionOf('lucero') !== null);
      await sleep(1500);
      await Z.forceSick('canela', true);
      const pen = W.pens.pens.find((p: any) => p.id === 'establo');
      const at = { x: W.fenceSaddle.x, y: W.fenceSaddle.y };
      const canela = pen.animals.find((a: any) => a.residentId === 'canela');
      canela.walker.moveTo(at.x, at.y);
      return { saddle: Z.fenceSaddleTile() !== null, rides: await tapSaddle() };
    });
    expect(r).toEqual({ saddle: true, rides: 'lucero' });
  });

  test('el sano lo lleva ella y el otro está malito y volviendo solo: tocar la silla no cambia de caballo', async () => {
    const r = await page.evaluate(async () => {
      const { W, Z, tapSaddle, until, sleep } = window as any;
      await until(() => Z.horsesInStable().includes('lucero'));
      Z.mount('lucero', 'valla');
      await until(() => Z.riderSeated());
      await Z.forceSick('canela', true);
      W.pens.lend('canela');
      W.pens.giveBack('canela', { x: 600, y: 600 });
      await sleep(100);
      return tapSaddle();
    });
    expect(r).toBe('lucero');
  });
});

type Room = 'Aquarium' | 'Clinic';

for (const view of [
  { name: '915×412', width: 915, height: 412, locale: 'es-ES' },
  { name: '568×320 en árabe', width: 568, height: 320, locale: 'ar' },
] as const) {
  test.describe(`joystick dentro del acuario y de la clínica (${view.name})`, () => {
    let page: Page;
    const origin = { x: view.width * 0.2, y: view.height * 0.75 };
    test.beforeAll(async ({ browser }) => {
      page = await browser.newPage({ viewport: { width: view.width, height: view.height }, locale: view.locale });
      await open(page);
    });
    test.afterAll(() => page.close());

    const scenes = () => page.evaluate(() => window.__ZOO__!.activeScenes());
    const feet = (room: Room) => page.evaluate((r) => (window as any).G.scene.getScene(r).keeper.feet as { x: number; y: number }, room);
    const stick = () => page.evaluate(() => {
      const hud = (window as any).G.scene.getScene('Hud');
      return { held: hud.stickPointerId !== null, seen: hud.stickBase.visible as boolean };
    });
    const place = async (): Promise<{ x: number; y: number }> => (await page.locator('canvas').first().boundingBox())!;
    /** Pone el dedo en la zona del joystick y lo lleva hacia (dx,dy). */
    const push = async (dx: number, dy: number): Promise<void> => {
      const box = await place();
      await page.mouse.move(box.x + origin.x, box.y + origin.y);
      await page.mouse.down();
      await page.mouse.move(box.x + origin.x + dx, box.y + origin.y + dy, { steps: 4 });
    };
    const tap = async (at: { x: number; y: number }): Promise<void> => {
      const box = await place();
      await page.mouse.click(box.x + at.x, box.y + at.y);
    };
    /** Entra en la sala y pone a la cuidadora en medio, parada. */
    const enter = async (room: Room, joystick: boolean): Promise<void> => {
      await page.evaluate(async ([r, on]) => {
        const { G, W, Z, S, sleep, until } = window as any;
        await S.updateSettings({ joystick: on });
        await S.setCare({ dirty: [], sick: r === 'Clinic' ? ['canela'] : [], muddy: [] });
        for (const top of ['Tank', 'Cure']) if (G.scene.isActive(top)) G.scene.stop(top);
        for (const inside of ['Aquarium', 'Clinic']) if (!G.scene.isSleeping(inside)) G.scene.stop(inside);
        await sleep(100);
        if (!Z.activeScenes().includes('World')) W.scene.resume();
        await until(() => Z.activeScenes().includes('World'));
        if (r === 'Aquarium') Z.openAquarium();
        else Z.openClinic();
        await until(() => Z.activeScenes().includes(r as string));
        const room = G.scene.getScene(r as string);
        await sleep(500);
        room.entering = false;
        room.keeper.stopRoute();
        room.keeper.feetPos = { x: 184, y: 152 };
        room.armed = true;
        await sleep(100);
      }, [room, joystick] as const);
    };
    test.afterEach(() => page.mouse.up());

    for (const room of ['Aquarium', 'Clinic'] as const) {
      test(`${room}: encendido, arrastrar anda, se para al soltar y las paredes la paran`, async () => {
        await enter(room, true);
        const start = await feet(room);
        await push(-60, 0);
        expect(await stick()).toEqual({ held: true, seen: true });
        await expect.poll(async () => (await feet(room)).x, { timeout: 10_000 }).toBeLessThan(start.x - 20);
        // Contra la pared: se queda en suelo que se pisa.
        await page.waitForTimeout(5000);
        const wall = await feet(room);
        await page.waitForTimeout(300);
        expect(await feet(room)).toEqual(wall);
        const floor = await page.evaluate((r) => {
          const s = (window as any).G.scene.getScene(r);
          const f = s.keeper.feet;
          return Boolean(s.grid.cells[Math.floor(f.y / 16) * s.grid.width + Math.floor(f.x / 16)]);
        }, room);
        expect(floor).toBe(true);
        const box = await place();
        await page.mouse.move(box.x + origin.x + 60, box.y + origin.y, { steps: 3 });
        await expect.poll(async () => (await feet(room)).x, { timeout: 10_000 }).toBeGreaterThan(wall.x + 8);
        await page.mouse.up();
        await page.waitForTimeout(150);
        const stopped = await feet(room);
        await page.waitForTimeout(400);
        expect(await feet(room)).toEqual(stopped);
        expect(await stick()).toEqual({ held: false, seen: false });
        expect(await scenes()).toContain(room);
      });

      test(`${room}: apagado, arrastrar no hace nada y tocar el suelo lleva andando; encendido, tocar fuera de su zona también`, async () => {
        await enter(room, false);
        const start = await feet(room);
        await push(-60, 0);
        await page.waitForTimeout(500);
        expect(await feet(room)).toEqual(start);
        expect(await stick()).toEqual({ held: false, seen: false });
        await page.mouse.up();
        for (const on of [false, true]) {
          await enter(room, on);
          const to = await page.evaluate((r) => (window as any).G.scene.getScene(r).interior.screen({ x: 232, y: 168 }), room);
          await tap(to);
          await expect.poll(async () => Math.hypot((await feet(room)).x - 232, (await feet(room)).y - 168), { timeout: 10_000 }).toBeLessThan(14);
        }
      });

      test(`${room}: entrar con el dedo puesto no la hace andar sola; salir por la puerta con el joystick, tampoco`, async () => {
        await enter(room, true);
        // De vuelta al zoo por la puerta, empujando hacia abajo (alineada con ella).
        await page.evaluate((r) => {
          const s = (window as any).G.scene.getScene(r);
          s.keeper.feetPos = { x: s.interior.spots.door.x, y: 152 };
        }, room);
        await push(0, 60);
        await expect.poll(scenes, { timeout: 15_000 }).toContain('World');
        await expect.poll(stick).toEqual({ held: false, seen: false });
        const out = await page.evaluate(() => window.__ZOO__!.keeperPosition());
        await page.waitForTimeout(500);
        expect(await page.evaluate(() => window.__ZOO__!.keeperPosition())).toEqual(out);
        await page.mouse.up();
        // Y al revés: en el zoo, con el dedo empujando hacia arriba, se abre la sala.
        await push(0, -60);
        expect((await stick()).held).toBe(true);
        await page.evaluate((r) => (r === 'Aquarium' ? window.__ZOO__!.openAquarium() : window.__ZOO__!.openClinic()), room);
        await expect.poll(scenes).toContain(room);
        await expect.poll(stick).toEqual({ held: false, seen: false });
        await page.waitForTimeout(2500);
        // Termina su paseo de entrada y se queda: ni abre la pecera ni sigue hacia arriba.
        expect(await scenes()).toContain(room);
        const still = await feet(room);
        await page.waitForTimeout(400);
        expect(await feet(room)).toEqual(still);
        await page.mouse.up();
      });

      test(`${room}: tocar lo suyo con el joystick encendido lo abre, y al volver no anda sola`, async () => {
        await enter(room, true);
        const thing = await page.evaluate((r) => {
          const { Z, G } = window as any;
          return r === 'Aquarium' ? Z.aquariumGlassPos() : Z.clinicBedPos(G.scene.getScene(r).bedResidents().indexOf('canela'));
        }, room);
        const over = room === 'Aquarium' ? 'Tank' : 'Cure';
        await tap(thing);
        await expect.poll(scenes, { timeout: 15_000 }).toContain(over);
        // Se abre con el joystick en la mano: se suelta solo, y sigue sin andar al cerrar aunque el dedo no se levante.
        await page.evaluate(([r, o]) => {
          const { G } = window as any;
          G.scene.getScene(o).close();
          return r;
        }, [room, over] as const);
        await expect.poll(scenes, { timeout: 15_000 }).toContain(room);
        await push(0, 60);
        expect((await stick()).held).toBe(true);
        await page.evaluate((r) => {
          const s = (window as any).G.scene.getScene(r);
          if (r === 'Aquarium') s.openTank();
          else s.openCure('canela');
        }, room);
        await expect.poll(scenes).toContain(over);
        await expect.poll(stick).toEqual({ held: false, seen: false });
        // Con la pecera o la cura abiertas, el dedo en su zona no saca el joystick.
        await page.mouse.up();
        await push(30, 0);
        expect(await stick()).toEqual({ held: false, seen: false });
        await page.evaluate((o) => (window as any).G.scene.getScene(o).close(), over);
        await expect.poll(scenes, { timeout: 15_000 }).toContain(room);
        const back = await feet(room);
        await page.waitForTimeout(500);
        expect(await feet(room)).toEqual(back);
        await page.mouse.up();
        // La X cierra también con el joystick encendido.
        await tap({ x: view.width - 48, y: 48 });
        await expect.poll(scenes, { timeout: 15_000 }).toContain('World');
      });
    }
  });
}

// «A veces salta el joystick estando sin él» (David, 2026-12-22): lo que se reproduce es que echaba a andar sola. Un dedo
// que bajó en una ventana y se levanta cuando ya se ha cerrado contaba como «ve ahí» en la de debajo.
test.describe('un dedo de otra ventana no la echa a andar (joystick apagado)', () => {
  let page: Page;
  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 915, height: 412 } });
    await open(page);
    await page.evaluate(async () => {
      const w = window as any;
      await w.S.updateSettings({ joystick: false });
      w.shut = async (key: string) => {
        w.G.scene.getScene(key).close();
        await w.until(() => !w.Z.activeScenes().includes(key));
        await w.sleep(200);
      };
    });
  });
  test.afterAll(() => page.close());
  test.beforeEach(async () => {
    await page.evaluate(() => {
      const { W } = window as any;
      const door = W.shopDoorTile();
      W.stopWalking();
      W.keeper.moveTo(door.x * 16 + 8, (door.y + 3) * 16 + 8);
    });
  });

  const inside = async (key: string, open: string) => {
    await page.evaluate(open);
    await expect.poll(() => page.evaluate(() => (window as any).Z.activeScenes())).toContain(key);
    await page.waitForTimeout(600);
  };
  const shut = (key: string) => page.evaluate((k) => (window as any).shut(k), key);
  const world = () => page.evaluate(() => ({ x: (window as any).W.keeper.x, y: (window as any).W.keeper.y, route: (window as any).W.route.length }));
  const still = async () => {
    const before = await world();
    await page.waitForTimeout(300);
    expect(await world()).toEqual(before);
    expect(before.route).toBe(0);
  };
  const windows: [string, string][] = [
    ['Shop', 'W.openShop()'],
    ['Feed', "W.openFeed('miga')"],
    ['Settings', "G.scene.getScene('Hud').openSettings()"],
    ['Plan', 'W.openPlan()'],
  ];

  for (const [key, how] of windows) {
    test(`${key}: se cierra con el dedo puesto; al levantarlo se queda quieta, y el toque siguiente sí la lleva`, async () => {
      await inside(key, how);
      await page.mouse.move(600, 390);
      await page.mouse.down();
      await shut(key);
      await page.mouse.up();
      await still();
      await page.mouse.click(600, 390);
      expect((await world()).route).toBeGreaterThan(0);
    });
  }

  test('saliendo por el felpudo de la tienda con el dedo apoyado, tampoco anda sola', async () => {
    await inside('Shop', 'W.openShop()');
    await page.evaluate(() => (window as any).until(() => !(window as any).G.scene.getScene('Shop').entering, 8000));
    await page.evaluate(() => (window as any).G.scene.getScene('Shop').onDoorTap());
    await page.mouse.move(640, 250);
    await page.mouse.down();
    await expect.poll(() => page.evaluate(() => (window as any).Z.activeScenes()), { timeout: 10_000 }).toContain('World');
    await page.waitForTimeout(200);
    await page.mouse.up();
    await still();
  });

  for (const [room, how, spot] of [
    ['Shop', 'W.openShop()', { x: 700, y: 330 }],
    ['Aquarium', 'W.openAquarium()', { x: 600, y: 330 }],
    ['Clinic', 'W.openClinic()', { x: 600, y: 330 }],
  ] as const) {
    test(`${room}: un dedo que bajó en el zoo y se levanta ya dentro no la desvía; el siguiente sí la lleva`, async () => {
      const goal = () => page.evaluate((r) => JSON.stringify((window as any).G.scene.getScene(r).keeper.route.at(-1) ?? null), room);
      await page.mouse.move(spot.x, spot.y);
      await page.mouse.down();
      await page.evaluate(how);
      await expect.poll(() => page.evaluate(() => (window as any).Z.activeScenes())).toContain(room);
      await page.waitForTimeout(150);
      const before = await goal();
      await page.mouse.up();
      await page.waitForTimeout(60);
      // Sigue su paseo de entrada (o ya lo ha acabado), pero no va a donde estaba el dedo.
      expect([before, 'null']).toContain(await goal());
      await page.mouse.click(spot.x, spot.y);
      await page.waitForTimeout(60);
      expect([before, 'null']).not.toContain(await goal());
      await shut(room);
    });
  }
});

// Segunda tanda del 2026-12-22: en pantalla baja, la peana de la izquierda y su botón caen en la zona del joystick.
for (const view of [
  { name: '568×320', width: 568, height: 320, locale: 'es-ES' },
  { name: '568×320 en árabe', width: 568, height: 320, locale: 'ar' },
  { name: '915×412', width: 915, height: 412, locale: 'es-ES' },
] as const) {
  test.describe(`comprar en la zona del joystick (${view.name})`, () => {
    let page: Page;
    test.beforeAll(async ({ browser }) => {
      page = await browser.newPage({ viewport: { width: view.width, height: view.height }, locale: view.locale });
      await open(page);
    });
    test.afterAll(() => page.close());
    test.afterEach(() => page.mouse.up());
    /** Sin los dibujos importados (GitHub) el botón queda fuera de la zona en la pantalla baja. */
    const skipWithoutArt = async () =>
      test.skip(view.height === 320 && !(await page.evaluate(() => window.__ZOO__!.artMode())), 'Sin los dibujos importados (GitHub) el botón no cae en la zona');

    const inZone = (at: { x: number; y: number }) => at.x <= view.width * 0.4 && at.y >= view.height * 0.45;
    const feet = () => page.evaluate(() => (window as any).G.scene.getScene('Shop').keeper.feet as { x: number; y: number });
    const coins = () => page.evaluate(() => (window as any).S.state.coins as number);
    const active = () => page.evaluate(() => (window as any).Z.shopActiveItem() as string | null);
    /** Abre la tienda con ese animal en la peana de la izquierda y la cuidadora en medio, parada. */
    const enter = async (id: string, joystick: boolean) => {
      await page.evaluate(async ([first, on]) => {
        const { G, W, Z, S, sleep, until } = window as any;
        await S.updateSettings({ joystick: on });
        if (!Z.activeScenes().includes('Shop')) W.openShop();
        await until(() => Z.activeScenes().includes('Shop'));
        G.scene.getScene('Shop').scene.restart({ keeper: { x: 184, y: 160 }, stock: [first, 'luna', 'ovejas', 'panda', 'estanque'].filter((x, i, a) => a.indexOf(x) === i) });
        await sleep(600);
        await until(() => Z.shopCardScreenPos(first) !== null);
      }, [id, joystick] as const);
    };
    /** Un punto de la peana que cae en la zona del joystick. */
    const pedestal = async (id: string, zone = true) => {
      const c = (await page.evaluate((i) => (window as any).Z.shopCardScreenPos(i), id)) as { x: number; y: number };
      const at = { x: c.x - 12, y: c.y + 8 };
      if (zone) expect(inZone(at)).toBe(true);
      return at;
    };
    /** Deja a la cuidadora al lado de la peana, con su botón de comprar a la vista, y dice dónde tocarlo. */
    const button = async (id: string, zone = view.height === 320) => {
      await page.evaluate(async (i) => {
        const { G, until, sleep } = window as any;
        const s = G.scene.getScene('Shop');
        const { approachPoint } = await import('/src/core/shopWalk.ts' as string);
        s.keeper.stopRoute();
        s.keeper.feetPos = approachPoint(s.grid, s.products.get(i).base);
        await until(() => s.buyBubblePos() !== null);
        await sleep(400);
      }, id);
      const b = (await page.evaluate(() => (window as any).Z.shopBuyBubblePos())) as { x: number; y: number };
      const at = { x: Math.min(b.x, view.width * 0.4 - 6), y: b.y + 8 };
      // En la pantalla baja, el botón cae en la zona; a 915×412 queda por encima.
      if (zone) expect(inZone(at)).toBe(true);
      return at;
    };

    test('sin monedas: tocar el botón no compra, y el tendero dice que faltan', async () => {
      await skipWithoutArt();
      for (const on of [true, false]) {
        await enter('pantera', on);
        const at = await button('pantera');
        const r = await page.evaluate(() => {
          const { S } = window as any;
          const real = S.state;
          Object.defineProperty(S, 'state', { configurable: true, get: () => ({ ...real, coins: 0 }) });
          S.realBuy = S.buy;
          let asked = '';
          S.buy = async (id: string) => ((asked = id), { ok: false, error: 'not-enough-coins', state: real });
          (window as any).asked = () => asked;
          return S.state.coins;
        });
        expect(r).toBe(0);
        await page.mouse.click(at.x, at.y);
        await page.waitForTimeout(200);
        const said = await page.evaluate(() => {
          const { S, Z } = window as any;
          delete S.state;
          delete S.buy;
          return { asked: (window as any).asked(), status: Z.shopCardStatus('pantera'), talks: Z.shopBubble() !== null };
        });
        expect(said).toEqual({ asked: 'pantera', status: 'buy', talks: true });
      }
    });

    test('encendido, arrastrar desde la peana o desde el botón mueve a la cuidadora y no compra', async () => {
      await skipWithoutArt();
      await enter('pantera', true);
      const from = await pedestal('pantera');
      const before = await coins();
      const start = await feet();
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x + 60, from.y, { steps: 4 });
      await expect.poll(async () => (await feet()).x, { timeout: 10_000 }).toBeGreaterThan(start.x + 15);
      await page.mouse.up();
      await page.waitForTimeout(200);
      const stopped = await feet();
      await page.waitForTimeout(300);
      expect(await feet()).toEqual(stopped);
      if (view.height === 320) {
        const at = await button('pantera');
        const near = await feet();
        await page.mouse.move(at.x, at.y);
        await page.mouse.down();
        await page.mouse.move(at.x, at.y + 60, { steps: 4 });
        await expect.poll(async () => (await feet()).y, { timeout: 10_000 }).toBeGreaterThan(near.y + 15);
        await page.mouse.up();
      }
      expect(await coins()).toBe(before);
    });

    test('encendido, andar con el joystick y soltarlo donde se cogió: ni vuelve a andar sola ni compra', async () => {
      await skipWithoutArt();
      const before = await coins();
      for (const from of view.height === 320 ? [pedestal, button] : [pedestal]) {
        await enter('pantera', true);
        const at = await from('pantera');
        await page.mouse.move(at.x, at.y);
        await page.mouse.down();
        await page.mouse.move(at.x, at.y + 40, { steps: 4 });
        await page.waitForTimeout(200);
        await page.mouse.move(at.x, at.y, { steps: 4 });
        await page.waitForTimeout(100);
        await page.mouse.up();
        await page.waitForTimeout(100);
        const still = await feet();
        await page.waitForTimeout(300);
        expect(await feet()).toEqual(still);
      }
      expect(await coins()).toBe(before);
    });

    for (const [on, id] of [[true, 'pantera'], [false, 'panda']] as const) {
      test(`joystick ${on ? 'encendido' : 'apagado'}: tocar la peana la lleva hasta ella y tocar el botón compra`, async () => {
        if (on) await skipWithoutArt();
        await enter(id, on);
        const start = await feet();
        const at = await pedestal(id, on);
        // Con el dedo puesto y quieto no anda: el joystick no la mueve.
        await page.mouse.move(at.x, at.y);
        await page.mouse.down();
        await page.waitForTimeout(300);
        expect(await feet()).toEqual(start);
        await page.mouse.up();
        await expect.poll(active, { timeout: 15_000 }).toBe(id);
        await page.evaluate(() => (window as any).until(() => !(window as any).G.scene.getScene('Shop').keeper.hasRoute));
        const buy = await button(id, on && view.height === 320);
        const before = await coins();
        await page.mouse.click(buy.x, buy.y);
        await expect.poll(coins).toBeLessThan(before);
        await expect.poll(() => page.evaluate((i) => (window as any).Z.shopCardStatus(i), id)).not.toBe('buy');
        const still = await feet();
        await page.waitForTimeout(300);
        expect(await feet()).toEqual(still);
      });
    }
  });
}

// Al cambiar el tamaño con la cura abierta, la clínica se rehacía debajo y despertaba: dos X y la cuidadora andando.
test.describe('cambiar el tamaño con la cura abierta no despierta a la clínica', () => {
  const small = { width: 568, height: 320 };
  const big = { width: 915, height: 412 };
  for (const c of [
    { name: 'de 915×412 a 568×320', sizes: [big, small], locale: 'es-ES', joystick: false },
    { name: 'de 568×320 a 915×412, en árabe y con joystick', sizes: [small, big], locale: 'ar', joystick: true },
    { name: 'dos veces seguidas', sizes: [big, small, big], locale: 'es-ES', joystick: true },
  ]) {
    test(c.name, async ({ browser }) => {
      const page = await browser.newPage({ viewport: c.sizes[0]!, locale: c.locale });
      await open(page);
      await page.evaluate(async (on) => {
        const { G, W, Z, S, until, sleep } = window as any;
        await S.updateSettings({ joystick: on });
        await S.setCare({ dirty: [], sick: ['canela'], muddy: [] });
        W.openClinic();
        await until(() => Z.activeScenes().includes('Clinic'));
        await sleep(500);
        G.scene.getScene('Clinic').openCure('canela');
        await until(() => Z.activeScenes().includes('Cure'));
      }, c.joystick);
      const look = () => page.evaluate(() => {
        const { G, Z } = window as any;
        const clinic = G.scene.getScene('Clinic');
        return {
          cure: Z.activeScenes().includes('Cure'),
          clinic: Z.activeScenes().includes('Clinic'),
          x: clinic.children.list.filter((o: any) => o.depth === 4000 && o.visible).length,
          width: clinic.scale.width,
        };
      });
      const feet = () => page.evaluate(() => (window as any).G.scene.getScene('Clinic').keeper.feet as { x: number; y: number });
      for (const size of c.sizes.slice(1)) {
        await page.setViewportSize(size);
        await expect.poll(async () => (await look()).width).toBe(size.width);
        await page.waitForTimeout(500);
        expect(await look()).toEqual({ cure: true, clinic: false, x: 0, width: size.width });
        const before = await feet();
        await page.keyboard.down('ArrowUp');
        await page.waitForTimeout(500);
        await page.keyboard.up('ArrowUp');
        expect(await feet()).toEqual(before);
      }
      // La cura sigue: se cura y se cierra, y la clínica vuelve con la camilla vacía, su X y la cuidadora andando.
      await page.evaluate(async () => {
        const { G, S } = window as any;
        await S.cureAnimal('canela');
        G.scene.getScene('Cure').close();
      });
      await expect.poll(look).toMatchObject({ cure: false, clinic: true, x: 1 });
      expect(await page.evaluate(() => (window as any).G.scene.getScene('Clinic').bedResidents())).not.toContain('canela');
      await page.waitForTimeout(300);
      const to = await page.evaluate(() => {
        const s = (window as any).G.scene.getScene('Clinic');
        return s.interior.screen({ x: 232, y: 168 });
      });
      await page.mouse.click(to.x, to.y);
      await expect.poll(async () => Math.hypot((await feet()).x - 232, (await feet()).y - 168), { timeout: 10_000 }).toBeLessThan(14);
      const width = c.sizes.at(-1)!.width;
      await page.mouse.click(width - 48, 48);
      await expect.poll(() => page.evaluate(() => (window as any).Z.activeScenes())).toContain('World');
      await page.close();
    });
  }
});
