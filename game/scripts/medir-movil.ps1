# Mide la memoria de «Zoo PRUEBA» en el móvil mientras David juega. Solo lee: no instala, no cierra ni borra nada en el móvil.
# Uso (PowerShell): powershell -ExecutionPolicy Bypass -File medir-movil.ps1
# El informe queda en una carpeta «medida-FECHA» junto a este guion.
# Para probarlo sin móvil: -Adb <programa que haga de adb> -SinPausas
param(
  [string]$Adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe",
  [switch]$SinPausas
)

$App = 'com.davidpladel.zooesponji.prueba'
$Resumen = @()

function Invoke-Movil([string[]]$Orden) { & $Adb @Orden 2>$null }

function Wait-David([string]$Texto) {
  Write-Host ''
  Write-Host $Texto -ForegroundColor Cyan
  if (-not $SinPausas) { [void](Read-Host 'Cuando esté, pulsa Intro') }
}

# Números de proceso (PID) de lo que cumple el patrón.
function Get-Procesos([string]$Patron) {
  foreach ($linea in (Invoke-Movil @('shell', 'ps -A -o PID,NAME'))) {
    $id, $nombre = $linea.Trim() -split '\s+', 2
    if ($id -match '^\d+$' -and $nombre -match $Patron) { [int]$id }
  }
}

function Get-Megas([string]$Texto, [string]$Campo) {
  if ($Texto -match "$Campo\s*:?\s+(\d+)") { return [math]::Round([int]$Matches[1] / 1024) }
  return 0
}

# El juego corre en dos procesos: la app (con los gráficos) y la página, que Android pone aparte (sandboxed_process).
function Measure-Juego([string]$Momento) {
  $ids = @(Get-Procesos ('^' + [regex]::Escape($App) + '$'))
  if ($ids.Count -eq 0) {
    Write-Host "  $Momento : la app NO está abierta" -ForegroundColor Red
    $script:Resumen += [pscustomobject]@{ Momento = $Momento; Total = 'cerrada'; App = ''; Graficos = ''; Pagina = ''; LibreEnMovil = ''; Proceso = '' }
    return
  }
  $texto = (Invoke-Movil @('shell', "dumpsys meminfo $($ids[0])")) -join "`n"
  # Las páginas que ya había antes de abrir el juego son de otras apps.
  $paginas = @(Get-Procesos 'sandboxed_process' | Where-Object { $script:Ajenos -notcontains $_ })
  $pagina = 0
  foreach ($p in $paginas) {
    $suyo = (Invoke-Movil @('shell', "dumpsys meminfo $p")) -join "`n"
    $pagina += Get-Megas $suyo 'TOTAL(?: PSS)?'
    $texto += "`n`n===== página $p =====`n$suyo"
  }
  $libre = Get-Megas ((Invoke-Movil @('shell', 'cat /proc/meminfo')) -join "`n") 'MemAvailable'
  $script:Numero++
  $texto | Out-File -Encoding utf8 (Join-Path $Carpeta ('memoria-{0:00}.txt' -f $script:Numero))
  $suma = Get-Megas $texto 'TOTAL(?: PSS)?'
  $fila = [pscustomobject]@{
    Momento = $Momento; Total = $suma + $pagina; App = $suma; Graficos = (Get-Megas $texto 'Graphics')
    Pagina = $pagina; LibreEnMovil = $libre; Proceso = $ids[0]
  }
  $script:Resumen += $fila
  Write-Host ("  {0}: {1} MB (app {2}, de ellos gráficos {3}; página {4}). Libres en el móvil: {5} MB" -f $Momento, $fila.Total, $fila.App, $fila.Graficos, $fila.Pagina, $libre) -ForegroundColor Green
}

if (-not (Test-Path $Adb)) { Write-Host "No encuentro adb en $Adb" -ForegroundColor Red; exit 1 }
$listos = @((Invoke-Movil @('devices')) | Where-Object { $_ -match '\tdevice$' })
if ($listos.Count -ne 1) {
  Write-Host 'No veo un móvil listo (o veo más de uno). Mira el cable y acepta «Permitir depuración USB» en el móvil.' -ForegroundColor Red
  exit 1
}
if (-not ((Invoke-Movil @('shell', "pm path $App")) -match 'package:')) {
  Write-Host '«Zoo PRUEBA» no está instalada en el móvil.' -ForegroundColor Red
  exit 1
}

$Numero = 0
$Carpeta = Join-Path $PSScriptRoot ('medida-' + (Get-Date -Format 'yyyy-MM-dd-HHmmss'))
[void](New-Item -ItemType Directory $Carpeta)
$modelo = (Invoke-Movil @('shell', 'getprop ro.product.model')) -join ''
$android = (Invoke-Movil @('shell', 'getprop ro.build.version.release')) -join ''
$ram = Get-Megas ((Invoke-Movil @('shell', 'cat /proc/meminfo')) -join "`n") 'MemTotal'
$pagWeb = (Invoke-Movil @('shell', 'dumpsys webviewupdate')) | Where-Object { $_ -match 'Current WebView package' }
Write-Host "Móvil: $modelo, Android $android, $ram MB de memoria"

Wait-David 'Cierra «Zoo PRUEBA» si está abierta (botón de recientes y deslízala hacia arriba). Cierra también Chrome. El juego de Play no hace falta tocarlo.'
if (@(Get-Procesos ('^' + [regex]::Escape($App) + '$')).Count -gt 0) {
  Write-Host '  Ojo: Android la mantiene a medio cerrar. Se sigue, pero la página puede contarse de menos.' -ForegroundColor Yellow
}
$Ajenos = @(Get-Procesos 'sandboxed_process')

# El registro del móvil se va copiando desde ahora: si se pierden los gráficos o el sistema la cierra, queda escrito.
$Registro = Join-Path $Carpeta 'registro.txt'
$desde = ((Invoke-Movil @('shell', "date '+%m-%d %H:%M:%S.000'")) -join '').Trim()
$copia = Start-Process -FilePath $Adb -ArgumentList @('logcat', '-b', 'main,system,crash,events', '-v', 'threadtime', '-T', "`"$desde`"") -RedirectStandardOutput $Registro -RedirectStandardError (Join-Path $Carpeta 'registro-avisos.txt') -WindowStyle Hidden -PassThru

try {
  Wait-David '1) Abre «Zoo PRUEBA», entra a jugar y espera a ver a la cuidadora en el zoo.'
  Measure-Juego 'Al arrancar'
  Wait-David '2) Pasea por todo el zoo unos 3 minutos, de punta a punta.'
  Measure-Juego 'Tras el paseo'
  Wait-David 'Ahora, en la tienda, compra la clínica, el acuario y todos los animales que puedas (hay monedas de regalo). Vuelve al zoo.'
  Measure-Juego 'Con todo comprado'
  foreach ($sitio in 'la tienda', 'la clínica', 'el acuario') {
    Wait-David "3) Entra en $sitio y sal, 10 veces. Quédate fuera, en el zoo."
    Measure-Juego "Tras 10 veces $sitio"
  }
  foreach ($vez in 1..3) {
    Wait-David "4) Cierra «Zoo PRUEBA» del todo (recientes, deslizar hacia arriba), ábrela otra vez y entra al zoo. Vez $vez de 3."
    Measure-Juego "Reabierta $vez"
  }
  Start-Sleep -Seconds 2
} finally {
  if ($copia -and -not $copia.HasExited) { Stop-Process -Id $copia.Id -Confirm:$false }
}

# Por qué se cerró cada vez, según Android (11 o más): memoria (LOW_MEMORY), fallo (CRASH), cerrada a mano (USER_REQUESTED)…
$salidas = Invoke-Movil @('shell', "dumpsys activity exit-info $App")
$salidas | Out-File -Encoding utf8 (Join-Path $Carpeta 'cierres.txt')

$lineas = @(Get-Content -Encoding UTF8 $Registro -ErrorAction SilentlyContinue)
$suyo = [regex]::Escape($App)
$perdidos = @($lineas | Where-Object { $_ -match 'WebGL Context lost|CONTEXT_LOST_WEBGL' })
$recuperados = @($lineas | Where-Object { $_ -match 'WebGL Context restored' })
$pagina = @($lineas | Where-Object { $_ -match "Render(er)? process.*(gone|crash|kill)|FATAL EXCEPTION|Fatal signal|OutOfMemoryError" })
$cierres = @($lineas | Where-Object { $_ -match "(lowmemorykiller|lmkd|am_kill|am_proc_died|am_crash|has died|ANR in).*$suyo|$suyo.*(has died|lowmemorykiller)" })

$informe = @("Zoo PRUEBA en $modelo, Android $android, $ram MB de memoria. $(Get-Date -Format 'yyyy-MM-dd HH:mm')", ($pagWeb -join ''), '', 'Memoria, en MB:')
$informe += ($Resumen | Format-Table -AutoSize | Out-String -Width 200).TrimEnd()
$informe += '', "Gráficos perdidos («WebGL Context lost»): $($perdidos.Count). Recuperados: $($recuperados.Count)."
$informe += $perdidos
$informe += '', "Fallos en el registro (pueden ser de otra app; mirar el número de proceso): $($pagina.Count)."
$informe += $pagina
$informe += '', "Cierres de la app (cerrarla a mano también sale): $($cierres.Count)."
$informe += $cierres
if ($lineas.Count -eq 0) { $informe += '', 'OJO: el registro está vacío; los tres números de arriba no valen.' }
$informe | Out-File -Encoding utf8 (Join-Path $Carpeta 'informe.txt')

Write-Host ''
$informe | ForEach-Object { Write-Host $_ }
Write-Host ''
Write-Host "LISTO. Informe en $(Join-Path $Carpeta 'informe.txt')" -ForegroundColor Green
