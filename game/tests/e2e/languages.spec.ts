import { expect, test, type Page } from '@playwright/test';
import { LANGUAGES } from '../../src/systems/language';

async function canvasBox(page: Page) {
  const box = await page.locator('canvas').first().boundingBox();
  if (!box) throw new Error('No hay canvas');
  return box;
}

async function tap(page: Page, pos: { x: number; y: number } | null): Promise<void> {
  if (!pos) throw new Error('Posición desconocida');
  const box = await canvasBox(page);
  await page.mouse.click(box.x + pos.x, box.y + pos.y);
}

async function startGame(page: Page): Promise<void> {
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = await canvasBox(page);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => {
    const scenes = window.__ZOO__?.activeScenes() ?? [];
    return scenes.includes('World') && scenes.includes('Hud');
  });
}

// El idioma del móvil decide el del juego; si no lo tenemos, inglés.
for (const [locale, expected, play] of [
  ['fr-FR', 'fr', 'Jouer'],
  ['pt-PT', 'pt-PT', 'Jogar'],
  ['pt-BR', 'pt-BR', 'Jogar'],
  ['it-IT', 'it', 'Gioca'],
  ['ru-RU', 'ru', 'Играть'],
  ['ar-SA', 'ar', 'العب'],
  ['hi-IN', 'hi', 'खेलो'],
  ['zh-CN', 'zh', '开始玩'],
  ['ja-JP', 'ja', 'あそぶ'],
  ['de-DE', 'de', 'Spielen'],
  ['nl-NL', 'nl', 'Spelen'],
  ['pl-PL', 'pl', 'Graj'],
  ['tr-TR', 'tr', 'Oyna'],
  ['id-ID', 'id', 'Main'],
  ['ko-KR', 'ko', '놀기'],
  ['zh-TW', 'zh-TW', '開始玩'],
  ['zh-HK', 'zh-TW', '開始玩'],
  ['sv-SE', 'en', 'Play'],
] as const) {
  test.describe(`móvil en ${locale}`, () => {
    test.use({ locale });

    test(`el juego sale en ${expected}`, async ({ page }) => {
      await page.goto('/?sin-tutorial');
      await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
      expect(await page.evaluate(() => window.__ZOO__!.language())).toBe(expected);
      expect(await page.evaluate(() => window.__ZOO__!.titlePlayLabel())).toBe(play);
      await expect(page.locator('html')).toHaveAttribute('lang', expected);
    });
  });
}

// Polaco y turco: sus letras (ł ę ğ ş İ…) salen con Baloo 2, no con la del sistema. `fonts.check` da `true` también
// si no hay ninguna cara para esas letras, así que además se mira que la parte latin-ext esté cargada en los dos gruesos.
test('letra: las letras del polaco y el turco están en Baloo 2', async ({ page }) => {
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const font = await page.evaluate(() => ({
    bold: document.fonts.check('800 20px "Baloo 2"', 'łęıİğş'),
    regular: document.fonts.check('500 20px "Baloo 2"', 'łęıİğş'),
    ext: [...document.fonts]
      .filter((f) => f.family.replace(/"/g, '') === 'Baloo 2' && f.unicodeRange.startsWith('U+100-'))
      .filter((f) => f.status === 'loaded')
      .map((f) => f.weight)
      .sort(),
  }));
  expect(font).toEqual({ bold: true, regular: true, ext: ['500', '800'] });
});

test.describe('lista de idiomas', () => {
  test.use({ locale: 'fr-FR' });

  test('tocar fuera la cierra sin cambiar; elegir japonés lo cambia y se guarda', async ({ page }) => {
    await startGame(page);
    await page.evaluate(() => window.__ZOO__!.openSettings());
    await page.waitForFunction(() => window.__ZOO__!.settingsLanguagePos() !== null);
    expect(await page.evaluate(() => window.__ZOO__!.settingsLanguageLabel())).toBe('Français');

    await tap(page, await page.evaluate(() => window.__ZOO__!.settingsLanguagePos()));
    await page.waitForFunction(() => window.__ZOO__!.settingsLanguageOptionPos('ja') !== null);
    // Esquina de arriba a la izquierda: fuera de la lista.
    await tap(page, { x: 4, y: 4 });
    await page.waitForFunction(() => window.__ZOO__!.settingsLanguageOptionPos('ja') === null);
    expect(await page.evaluate(() => window.__ZOO__!.language())).toBe('fr');
    expect(await page.evaluate(() => window.__ZOO__!.activeScenes())).toContain('Settings');

    await tap(page, await page.evaluate(() => window.__ZOO__!.settingsLanguagePos()));
    await page.waitForFunction(() => window.__ZOO__!.settingsLanguageOptionPos('ja') !== null);
    await tap(page, await page.evaluate(() => window.__ZOO__!.settingsLanguageOptionPos('ja')));
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.language())).toBe('ja');
    await page.waitForFunction(() => window.__ZOO__!.settingsLanguageLabel() === '日本語');
    expect(await page.evaluate(() => window.__ZOO__!.settings().language)).toBe('ja');

    await page.reload();
    await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
    expect(await page.evaluate(() => window.__ZOO__!.titlePlayLabel())).toBe('あそぶ');
  });
});

// Spec 2026-12-09-siete-idiomas-nuevos, apartado 5: en la pantalla más baja (568×320) se llega a todos los idiomas
// de la lista y cada uno se elige con un toque. Si la lista se tuviera que desplazar, el gancho la desplaza antes.
test.describe('lista de idiomas en pantalla baja', () => {
  test.use({ locale: 'es-ES', viewport: { width: 568, height: 320 } });

  test('se elige cada idioma de la lista', async ({ page }) => {
    test.setTimeout(LANGUAGES.length * 30_000);
    await startGame(page);
    for (const lang of LANGUAGES) {
      await page.evaluate(() => window.__ZOO__!.openSettings());
      await page.waitForFunction(() => window.__ZOO__!.settingsLanguagePos() !== null);
      await tap(page, await page.evaluate(() => window.__ZOO__!.settingsLanguagePos()));
      await page.waitForFunction((l) => window.__ZOO__!.settingsLanguageOptionPos(l) !== null, lang);
      await tap(page, await page.evaluate((l) => window.__ZOO__!.settingsLanguageOptionPos(l), lang));
      try {
        await expect.poll(() => page.evaluate(() => window.__ZOO__!.language()), { message: lang }).toBe(lang);
      } catch (error) {
        // Si el toque no elige, se guarda cómo estaba la pantalla para ver qué lo tapó.
        await page.screenshot({ path: test.info().outputPath(`fallo-${lang}.png`) });
        const estado = await page.evaluate((l) => ({
          escenas: window.__ZOO__!.activeScenes(),
          idioma: window.__ZOO__!.language(),
          boton: window.__ZOO__!.settingsLanguageOptionPos(l),
        }), lang);
        throw new Error(`${lang}: ${JSON.stringify(estado)}`, { cause: error });
      }
      // Al cambiar, el menú se monta de nuevo; con el mismo idioma solo se cierra la lista.
      await page.waitForFunction((l) => window.__ZOO__!.settingsLanguageOptionPos(l) === null && window.__ZOO__!.settingsLanguagePos() !== null, lang);
    }
  });
});
