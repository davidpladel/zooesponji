// Capturas 1920x1080 en bruto para la ficha de Play con el juego en 3D (desde la 2.14.0). Necesita `npm run dev`.
// Uso (desde game/store):  node shots-ficha-3d.mjs [es|en] [toma,toma...]     Salida: out/3d/<idioma>-<toma>-<n>.png
// Las monta después capturas_ficha.py. Las tomas llevan elefantes en vez de cerdos: valen para todas las fichas.
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const LANG = process.argv[2] === 'en' ? 'en' : 'es';
const ONLY = process.argv[3]?.split(',');
const OUT = new URL('./out/3d/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: LANG === 'en' ? 'en-US' : 'es-ES' });
const page = await ctx.newPage();
const zoo = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);
const until = (fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout });
const scene = (n) => until((s) => window.__ZOO__?.activeScenes().includes(s), n, 90000);
const shot = (n) => page.screenshot({ path: `${OUT}${LANG}-${n}.png` });
async function burst(name, n, every) { for (let i = 1; i <= n; i++) { await shot(`${name}-${i}`); await wait(every); } }
async function drag(from, to, up = true) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 16 });
  if (up) await page.mouse.up();
}

await page.goto('http://localhost:5173/?sin-tutorial', { waitUntil: 'domcontentloaded', timeout: 120000 });
await scene('Title');
await wait(1500);
await page.mouse.click(960, 1080 * 0.62);
await scene('World');
await zoo(async () => {
  const z = window.__ZOO__;
  await z.addCoins(100000);
  for (const p of ['cabra', 'pantera', 'panda', 'estanque', 'cerdos', 'pinguinos', 'sabana', 'elefantes-africanos', 'establo', 'acuario', 'luna']) await z.buy(p);
  for (const p of ['acuario', 'leon', 'pantera', 'sabana', 'elefantes-africanos']) for (let i = 0; i < 6; i++) if (!(await z.buy('extra-' + p))) break;
  await z.giveClinic();
});
await wait(4000);

const feed = (resident, food) => async (name) => {
  await zoo((r) => window.__ZOO__.openFeed(r), resident);
  await until(() => window.__ZOO__.feedFoodsHome());
  await until(() => window.__ZOO__.feedLion3d() !== null);
  await wait(1500);
  const t = await zoo(() => window.__ZOO__.feedTargets());
  await drag(t.foods[food] ?? Object.values(t.foods)[0], t.animal);
  await burst(name, 8, 250);
  await wait(2000);
};
const TAKES = {
  leon: feed('bills', 'carne'),
  jirafa: feed('lola', 'platano'),
  panda: feed('mochi', 'zanahoria'),
  async banar(name) {
    await zoo(async () => { await window.__ZOO__.forceSoil('tembo'); window.__ZOO__.openClean('tembo'); });
    await until(() => window.__ZOO__.cleanState() !== null && window.__ZOO__.cleanAnimal3d() !== null);
    await wait(1500);
    for (let n = 1; n <= 6; n++) {
      const s = await zoo(() => window.__ZOO__.cleanState());
      const t = await zoo(() => window.__ZOO__.cleanTargets());
      if (!s || s.step === 'hecho' || !t?.tool) break;
      await drag(t.tool, t.animal, false);
      for (let i = 0; i < 40; i++) {
        await page.mouse.move(t.animal.x + Math.sin(i / 2) * 70, t.animal.y + Math.cos(i / 3) * 30);
        if (i % 8 === 4) await shot(`${name}-${n}-${s.step}-${i}`);
      }
      await page.mouse.up();
      await wait(900);
    }
    await burst(`${name}-fin`, 3, 400);
  },
  async curar(name) {
    await zoo(async () => { await window.__ZOO__.forceSick('gordi'); window.__ZOO__.openClinic(); });
    await until(() => window.__ZOO__.clinicBeds() !== null);
    await wait(3000);
    await zoo(() => window.__ZOO__.openCure('gordi'));
    await until(() => window.__ZOO__.cureDoses() !== null);
    await wait(1800);
    await shot(`${name}-0`);
    for (let i = 0; i < 4; i++) {
      const c = await zoo(() => window.__ZOO__.cureTargets());
      if (!c) break;
      await drag(Object.values(c.medicines)[i % Object.keys(c.medicines).length], c.animal);
      await burst(`${name}-${i + 1}`, 3, 300);
      await wait(700);
    }
  },
  async clinica(name) {
    await zoo(async () => { await window.__ZOO__.forceSick('mochi'); await window.__ZOO__.forceSick('gordi'); window.__ZOO__.openClinic(); });
    await until(() => window.__ZOO__.clinicBeds() !== null);
    await wait(3500);
    await burst(name, 2, 900);
  },
  async acuario(name) {
    await zoo(() => window.__ZOO__.openAquarium());
    await until(() => window.__ZOO__.aquariumGlassPos() !== null);
    await wait(3500);
    await burst(`${name}-sala`, 2, 900);
    const g = await zoo(() => window.__ZOO__.aquariumGlassPos());
    await page.mouse.click(g.x, g.y);
    await until(() => window.__ZOO__.tankDolphins() !== null);
    await wait(2500);
    await burst(`${name}-pecera`, 4, 900);
    for (const toy of ['pelota', 'aro']) {
      const p = await zoo((t) => window.__ZOO__.tankToyPos(t), toy);
      const w = await zoo(() => window.__ZOO__.tankWaterPos());
      if (p && w) { await drag(p, w); await burst(`${name}-${toy}`, 8, 450); }
    }
  },
  // La de la web y la prensa: con los cerdos ya comprados, para que no salga ninguno en las peanas.
  async 'tienda-web'(name) {
    await zoo(async () => { for (const p of ['extra-cerdos']) for (let i = 0; i < 6; i++) if (!(await window.__ZOO__.buy(p))) break; });
    await zoo(() => window.__ZOO__.openShop());
    await scene('Shop');
    await wait(4500);
    await burst(name, 3, 1200);
  },
  async tienda(name) {
    await zoo(() => window.__ZOO__.openShop());
    await scene('Shop');
    await wait(4500);
    await burst(name, 2, 1200);
  },
  async libro(name) {
    await zoo(() => window.__ZOO__.openBook('mary'));
    await scene('Book');
    await wait(2500);
    await shot(`${name}-mary`);
    await zoo(() => window.__ZOO__.openBook('luna'));
    await wait(2000);
    await shot(`${name}-luna`);
  },
  async caballo(name) {
    // Al lado del establo: la cuidadora va andando hasta el caballo antes de montar.
    const gate = await zoo(() => window.__ZOO__.gateApproachTile('establo'));
    console.log('puerta del establo', gate, await zoo(({ x, y }) => window.__ZOO__.goToTile(x, y), gate));
    await until((g) => { const k = window.__ZOO__.keeperTile(); return k && Math.hypot(k.x - g.x, k.y - g.y) < 3; }, gate, 150000);
    console.log('monta', await zoo(() => window.__ZOO__.mount(window.__ZOO__.horsesInStable()[0], 'comida')));
    await until(() => window.__ZOO__.riderSeated(), null, 90000);
    const t = await zoo(() => window.__ZOO__.spawnTile());
    await zoo(({ x, y }) => window.__ZOO__.goToTile(x, y), t);
    await burst(name, 30, 800);
  },
  // Muchas seguidas: hay que pillarlo jugando con el agua y sin que el rótulo le tape las patas.
  async elefante(name) {
    const g = await zoo(() => window.__ZOO__.gateApproachTile('elefantes-africanos'));
    await zoo(([x, y]) => window.__ZOO__.lookAtTile(x, y), [g.x, g.y - 6]);
    await wait(3000);
    await burst(name, 30, 900);
  },
  async zonas(name) {
    for (const [pen, dy] of [['leon', -6], ['pantera', -6], ['sabana', -6], ['elefantes-africanos', -6], ['pinguinos', -6], ['panda', -6]]) {
      const g = await zoo((p) => window.__ZOO__.gateApproachTile(p), pen);
      if (!g) { console.log('sin puerta', pen); continue; }
      await zoo(([x, y]) => window.__ZOO__.lookAtTile(x, y), [g.x, g.y + dy]);
      await wait(4000);
      await burst(`${name}-${pen}`, 3, 1300);
    }
  },
};
for (const [name, take] of Object.entries(TAKES)) {
  if (ONLY && !ONLY.includes(name)) continue;
  try { await take(name); console.log('bien', name); } catch (e) { console.log('FALLO', name, String(e).split('\n')[0]); await shot(`fallo-${name}`); }
  for (let i = 0; i < 4 && (await zoo(() => window.__ZOO__.activeScenes().some((s) => ['Feed', 'Clean', 'Cure', 'Clinic', 'Shop', 'Book', 'Tank', 'Aquarium'].includes(s)))); i++) { await zoo(() => window.__ZOO__.back()); await wait(900); }
}
await browser.close();
