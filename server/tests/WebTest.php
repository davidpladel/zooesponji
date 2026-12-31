<?php
declare(strict_types=1);

use PHPUnit\Framework\TestCase;

/** La web de www.zooesponji.com (carpeta web/ del repositorio). */
final class WebTest extends TestCase
{
    private const WEB = __DIR__ . '/../../web';

    /** @return list<string> */
    private static function archivosDeTexto(): array
    {
        $todos = [];
        // Solo lo que se publica: public/ y paginas/ (el README no se sube).
        foreach (['/public', '/paginas'] as $carpeta) {
            $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(self::WEB . $carpeta, FilesystemIterator::SKIP_DOTS));
            foreach ($it as $f) {
            if (preg_match('/\.(html|php|css|js|txt|md)$/', $f->getFilename()) === 1 && !str_ends_with($f->getFilename(), '-LICENSE.txt')) {
                    $todos[] = $f->getPathname();
                }
            }
        }
        return $todos;
    }

    public function testCadaRutaTieneSuPagina(): void
    {
        $rutas = require self::WEB . '/paginas/rutas.php';
        foreach ($rutas as $pagina) {
            self::assertFileExists(self::WEB . '/paginas/' . $pagina);
        }
    }

    public function testNingunEnlaceAGithubNiALaVersionWeb(): void
    {
        foreach (self::archivosDeTexto() as $archivo) {
            $texto = (string) file_get_contents($archivo);
            self::assertStringNotContainsStringIgnoringCase('github', $texto, $archivo);
            self::assertStringNotContainsString('davidpladel.com/zoo', $texto, $archivo);
        }
    }

    public function testTodasLasPaginasLlevanLosEnlacesLegales(): void
    {
        foreach (glob(self::WEB . '/paginas/*.html') ?: [] as $pagina) {
            $html = (string) file_get_contents($pagina);
            self::assertMatchesRegularExpression('#href="/(privacidad|privacy)"#', $html, $pagina);
            self::assertMatchesRegularExpression('#href="/(condiciones|terms)"#', $html, $pagina);
            self::assertMatchesRegularExpression('#href="/(aviso-legal|legal-notice)"#', $html, $pagina);
            // El kit de prensa solo se enlaza desde el pie, así que tiene que estar en todas.
            self::assertMatchesRegularExpression('#href="/(prensa|press)"#', $html, $pagina);
        }
    }

    public function testElContactoDePrensaEsDavidPlaza(): void
    {
        // «davidpladel» (cuenta y dominio) sí vale; el nombre de persona no.
        foreach ([...self::archivosDeTexto(), self::WEB . '/prensa/dossiers.json', self::WEB . '/prensa/build.py'] as $archivo) {
            self::assertStringNotContainsStringIgnoringCase('David Pladel', (string) file_get_contents($archivo), $archivo);
        }
    }

    public function testElFormularioEnviaALaApiYLaPaginaLoPermite(): void
    {
        self::assertStringContainsString("fetch('https://api.zooesponji.com/envio.php'", (string) file_get_contents(self::WEB . '/public/assets/ideas.js'));
        self::assertStringContainsString('connect-src', (string) file_get_contents(self::WEB . '/public/pagina.php'));
    }

    public function testLaPortadaEnlazaAPlayYAlFormulario(): void
    {
        foreach (['inicio.html' => '/ideas', 'home.html' => '/ideas/en'] as $pagina => $ideas) {
            $html = (string) file_get_contents(self::WEB . '/paginas/' . $pagina);
            self::assertStringContainsString('https://play.google.com/store/apps/details?id=com.davidpladel.zooesponji', $html);
            self::assertStringContainsString('href="' . $ideas . '"', $html);
            self::assertStringContainsString('Daniela (9)', $html);
            self::assertStringContainsString('Adrián (5)', $html);
        }
    }

    /** @return array<string, array{string, string, list<string>}> nombre => [archivo, regex de la fecha, textos] */
    private static function privacidades(): array
    {
        $es = ['Google Play: valoraciones y actualizaciones', 'tutorial', 'clínica', 'valoración'];
        $en = ['Google Play: ratings and updates', 'tutorial', 'clinic', 'rating'];
        return [
            'web es' => [self::WEB . '/paginas/privacidad.html', '#Última actualización: (\d+ de \w+ de 2026)#u', $es],
            'juego es' => [self::WEB . '/../game/public/privacidad.html', '#Última actualización: (\d+ de \w+ de 2026)#u', $es],
            'web en' => [self::WEB . '/paginas/privacy.html', '#Last updated: (\d+ \w+ 2026)#', $en],
            'juego en' => [self::WEB . '/../game/public/privacidad-en.html', '#Last updated: (\d+ \w+ 2026)#', $en],
        ];
    }

    public function testLaPrivacidadCuentaLoQueHaceLa211(): void
    {
        foreach (self::privacidades() as $nombre => [$archivo, , $textos]) {
            $html = (string) file_get_contents($archivo);
            foreach ($textos as $texto) {
                self::assertStringContainsString($texto, $html, $nombre);
            }
        }
    }

    public function testLaPrivacidadDeLaWebYLaDelJuegoTienenLaMismaFecha(): void
    {
        $fechas = [];
        foreach (self::privacidades() as $nombre => [$archivo, $regex]) {
            $html = (string) file_get_contents($archivo);
            self::assertMatchesRegularExpression($regex, $html, $nombre);
            preg_match($regex, $html, $m);
            self::assertNotContains($m[1], ['15 de octubre de 2026', '15 October 2026'], $nombre);
            $fechas[substr($nombre, -2)][] = $m[1];
        }
        self::assertSame($fechas['es'][0], $fechas['es'][1]);
        self::assertSame($fechas['en'][0], $fechas['en'][1]);
    }

    public function testTodasLasPaginasUsanElIconoDeLa211(): void
    {
        foreach (glob(self::WEB . '/paginas/*.html') ?: [] as $pagina) {
            $html = (string) file_get_contents($pagina);
            self::assertStringContainsString('<link rel="icon" type="image/png" sizes="32x32" href="/assets/img/app-32.png">', $html, $pagina);
            self::assertStringContainsString('<link rel="icon" type="image/png" sizes="192x192" href="/assets/img/app-192.png">', $html, $pagina);
            self::assertStringContainsString('<link rel="apple-touch-icon" sizes="180x180" href="/assets/img/app-180.png">', $html, $pagina);
            self::assertStringNotContainsString('href="/favicon.png"', $html, $pagina);
        }
        foreach (['32', '180', '192', '512'] as $lado) {
            self::assertFileExists(self::WEB . '/public/assets/img/app-' . $lado . '.png');
        }
        foreach (['inicio.html', 'home.html'] as $portada) {
            $html = (string) file_get_contents(self::WEB . '/paginas/' . $portada);
            self::assertStringContainsString('class="icono" src="/assets/img/app-512.png"', $html, $portada);
            self::assertStringContainsString('"image":"https://www.zooesponji.com/assets/img/app-512.png"', $html, $portada);
        }
    }

    public function testLaPrensaDiceLos18IdiomasDelJuegoYLos21DeLaFicha(): void
    {
        $paginas = [
            'prensa.html' => ['<li>Idiomas: 18 en el juego; 21 idiomas y variantes en Google Play</li>', 'El dossier en los 18 idiomas del juego'],
            'press.html' => ['<li>Languages: 18 in the game; 21 languages and variants on Google Play</li>', 'The press kit in all 18 game languages'],
        ];
        foreach ($paginas as $pagina => $textos) {
            $html = (string) file_get_contents(self::WEB . '/paginas/' . $pagina);
            foreach ($textos as $texto) {
                self::assertStringContainsString($texto, $html, $pagina);
            }
            // Un PDF por idioma del juego.
            self::assertSame(18, substr_count($html, '<li><a href="/assets/prensa/'), $pagina);
            self::assertStringNotContainsString('11 idiomas', $html, $pagina);
            self::assertStringNotContainsString('11 languages', $html, $pagina);
        }
    }

    /** Lo que enseña cada página existe de verdad: con imágenes de nombre nuevo, un despiste sería un hueco. */
    public function testNoFaltaNingunaImagenNiDescarga(): void
    {
        foreach (glob(self::WEB . '/paginas/*.html') ?: [] as $pagina) {
            preg_match_all('#(?:src|href|content)="(?:https://www\.zooesponji\.com)?(/assets/[^"?]+)#', (string) file_get_contents($pagina), $m);
            foreach (array_unique($m[1]) as $ruta) {
                self::assertFileExists(self::WEB . '/public' . $ruta, basename($pagina));
            }
        }
    }

    public function testLaPortadaDice21IdiomasYVariantes(): void
    {
        foreach (['inicio.html' => '· 21 idiomas y variantes', 'home.html' => '· 21 languages and variants'] as $pagina => $texto) {
            $html = (string) file_get_contents(self::WEB . '/paginas/' . $pagina);
            self::assertStringContainsString($texto, $html, $pagina);
            self::assertStringNotContainsString('11 idiomas', $html, $pagina);
            self::assertStringNotContainsString('11 languages', $html, $pagina);
        }
    }

    public function testLaPortadaEnseñaElJuegoDeLa211(): void
    {
        $portadas = [
            'inicio.html' => ['Bañar y curar', 'clínica', 'Luna'],
            'home.html' => ['Bath and care', 'clinic', 'Luna'],
        ];
        foreach ($portadas as $pagina => $textos) {
            $html = (string) file_get_contents(self::WEB . '/paginas/' . $pagina);
            foreach ($textos as $texto) {
                self::assertStringContainsString($texto, $html, $pagina);
            }
            foreach (['comer-3', 'tienda-3', 'libro-3', 'leones-3', 'banar-3', 'sabana-1'] as $img) {
                $img .= $pagina === 'home.html' ? '-en' : '';
                self::assertStringContainsString('src="/assets/img/' . $img . '.webp"', $html, $pagina);
                self::assertFileExists(self::WEB . '/public/assets/img/' . $img . '.webp');
            }
            // Ni cerdos ni «pig» (fichas sin cerdos); «pigeon» no sale en la web.
            self::assertStringNotContainsStringIgnoringCase('cerdo', $html, $pagina);
            self::assertStringNotContainsStringIgnoringCase('pig', $html, $pagina);
        }
    }
}
