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
  return $null
}

function Get-Cuenta([string]$Texto, [string]$Campo) {
  if ($Texto -match "\b${Campo}:\s+(\d+)") { return [int]$Matches[1] }
  return $null
}

# Las páginas del juego. Android las corre aparte, con un usuario que lleva dentro el de su dueño: si la app es u0a536, su página es u0a536i12.
# Así no se confunden con las de otras apps, esté el juego abierto de antes o no.
function Get-Paginas {
  $procesos = (Invoke-Movil @('shell', 'dumpsys activity processes')) -join "`n"
  if ($procesos -notmatch "\b\d+:$([regex]::Escape($App))/(u\d+a\d+)\b") { return }
  $script:Usuario = $Matches[1]
  [regex]::Matches($procesos, "\b(\d+):\S*sandboxed_process\S*/$($script:Usuario)i\d+") | ForEach-Object { [int]$_.Groups[1].Value } | Sort-Object -Unique
}

# El juego corre en dos procesos: la app (con los gráficos) y la página. Lo que no se puede leer sale «sin medir», nunca 0.
function Measure-Juego([string]$Momento, [switch]$Reabierta) {
  $ids = @(Get-Procesos ('^' + [regex]::Escape($App) + '$'))
  if ($ids.Count -eq 0) {
    Write-Host "  $Momento : la app NO está abierta" -ForegroundColor Red
    $script:Resumen += [pscustomobject]@{ Momento = $Momento; Total = 'cerrada'; App = ''; Graficos = ''; Pagina = ''; Libre = ''; Proceso = ''; Ventanas = ''; WebViews = '' }
    return
  }
  if ($Reabierta) { $Momento += $(if ($ids[0] -eq $script:Ultimo) { ' (mismo proceso)' } else { ' (proceso nuevo)' }) }
  $script:Ultimo = $ids[0]
  $script:Suyos += $ids[0]
  $texto = (Invoke-Movil @('shell', "dumpsys meminfo $($ids[0])")) -join "`n"
  $suma = Get-Megas $texto 'TOTAL(?: PSS)?'
  $graficos = Get-Megas $texto 'Graphics'
  $ventanas = Get-Cuenta $texto 'Activities'
  $webviews = Get-Cuenta $texto 'WebViews'
  $pagina = $null
  foreach ($p in @(Get-Paginas)) {
    $script:Suyos += $p
    $suyo = (Invoke-Movil @('shell', "dumpsys meminfo $p")) -join "`n"
    $megas = Get-Megas $suyo 'TOTAL(?: PSS)?'
    if ($megas) { $pagina += $megas }
    $texto += "`n`n===== página $p =====`n$suyo"
  }
  $libre = Get-Megas ((Invoke-Movil @('shell', 'cat /proc/meminfo')) -join "`n") 'MemAvailable'
  $script:Numero++
  $texto | Out-File -Encoding utf8 (Join-Path $Carpeta ('memoria-{0:00}.txt' -f $script:Numero))
  $no = 'sin medir'
  $fila = [pscustomobject]@{
    Momento = $Momento; Total = $(if ($suma -and $pagina) { $suma + $pagina } else { $no }); App = $(if ($suma) { $suma } else { $no })
    Graficos = $(if ($graficos) { $graficos } else { $no }); Pagina = $(if ($pagina) { $pagina } else { $no }); Libre = $libre
    Proceso = $ids[0]; Ventanas = $ventanas; WebViews = $webviews
  }
  $script:Resumen += $fila
  Write-Host ("  {0}: total {1} MB (app {2}, de ellos gráficos {3}; página {4}). Libres en el móvil: {5} MB" -f $Momento, $fila.Total, $fila.App, $fila.Graficos, $fila.Pagina, $libre) -ForegroundColor Green
}

# Del registro del móvil entero, solo lo que escribe el juego y lo que dice el sistema de sus procesos. Lo demás es de otras apps y no se guarda.
function Select-Juego([string]$Bruto, [int[]]$Conocidos, [string]$Usuario) {
  $suyos = [System.Collections.Generic.HashSet[string]]::new()
  $Conocidos | ForEach-Object { [void]$suyos.Add("$_") }
  $nombre = [regex]::Escape($App)
  $deEl = [regex]"\b(\d+):(?:$nombre/|\S*sandboxed_process\S*/$(if ($Usuario) { $Usuario } else { 'desconocido' })i\d)"
  foreach ($l in [IO.File]::ReadLines($Bruto)) { if ($l.Contains(':')) { foreach ($m in $deEl.Matches($l)) { [void]$suyos.Add($m.Groups[1].Value) } } }
  $forma = [regex]'^\S+ +\S+ +(\d+) +\d+ \w +([^:]*?) *: (.*)$'
  $sistema = [regex]'^(ActivityManager|am_\w+|wm_\w+|lowmemorykiller|lmkd|killinfo|DEBUG|libprocessgroup)$'
  foreach ($l in [IO.File]::ReadLines($Bruto)) {
    $m = $forma.Match($l)
    if (-not $m.Success) { continue }
    if ($suyos.Contains($m.Groups[1].Value)) {
      if ($l -notmatch 'setRequestedFrameRate|Invalid first_paint') { $l }
    } elseif ($sistema.IsMatch($m.Groups[2].Value)) {
      $suya = $m.Groups[3].Value -match "$nombre\b"
      # El número tiene que ser el del proceso, no otra cifra de la línea.
      if (-not $suya -and $m.Groups[3].Value -match '(\d+)[:, ]+[\w.:]*sandboxed_process|sandboxed_process.*\(pid (\d+)\)|^pid: (\d+)') {
        $suya = $suyos.Contains("$($Matches[1])$($Matches[2])$($Matches[3])")
      }
      if ($suya) { $l }
    }
  }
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
$Ultimo = 0
$Suyos = @()
$Usuario = ''
$Carpeta = Join-Path $PSScriptRoot ('medida-' + (Get-Date -Format 'yyyy-MM-dd-HHmmss'))
[void](New-Item -ItemType Directory $Carpeta)
$modelo = (Invoke-Movil @('shell', 'getprop ro.product.model')) -join ''
$android = (Invoke-Movil @('shell', 'getprop ro.build.version.release')) -join ''
$ram = Get-Megas ((Invoke-Movil @('shell', 'cat /proc/meminfo')) -join "`n") 'MemTotal'
$pagWeb = (Invoke-Movil @('shell', 'dumpsys webviewupdate')) | Where-Object { $_ -match 'Current WebView package' }
Write-Host "Móvil: $modelo, Android $android, $ram MB de memoria"

Wait-David 'Cierra «Zoo PRUEBA» si está abierta (botón de recientes y deslízala hacia arriba). Cierra también Chrome. El juego de Play no hace falta tocarlo.'
$YaAbierta = @(Get-Procesos ('^' + [regex]::Escape($App) + '$')).Count -gt 0
if ($YaAbierta) { Write-Host '  Sigue viva en el móvil. Se mide igual, pero «Al arrancar» no será un arranque limpio; queda apuntado.' -ForegroundColor Yellow }

# El registro del móvil se va copiando desde ahora: si se pierden los gráficos o el sistema la cierra, queda escrito.
# Entero solo pasa por la carpeta temporal del PC y se borra al acabar: lleva cosas de otras apps.
$Registro = Join-Path $Carpeta 'registro.txt'
$Bruto = Join-Path $env:TEMP "zoo-prueba-registro-$PID.txt"
$desde = ((Invoke-Movil @('shell', "date '+%m-%d %H:%M:%S.000'")) -join '').Trim()
$copia = Start-Process -FilePath $Adb -ArgumentList @('logcat', '-b', 'main,system,crash,events', '-v', 'threadtime', '-T', "`"$desde`"", 'View:S', '*:V') -RedirectStandardOutput $Bruto -RedirectStandardError (Join-Path $Carpeta 'registro-avisos.txt') -WindowStyle Hidden -PassThru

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
    Wait-David "4) Cierra «Zoo PRUEBA» del todo (recientes, deslizar hacia arriba), ábrela otra vez y entra al zoo. No salgas por la puerta ni con «atrás»: así Android la deja a medio cerrar. Vez $vez de 3."
    Measure-Juego "Reabierta $vez" -Reabierta
  }
  Wait-David '5) Sin cerrarla, pasea 2 minutos más por el zoo.'
  Measure-Juego 'Dos minutos después'
  Start-Sleep -Seconds 2
} finally {
  if ($copia -and -not $copia.HasExited) { Stop-Process -Id $copia.Id -Confirm:$false; $copia.WaitForExit() }
  $lineas = @()
  if (Test-Path $Bruto) {
    $lineas = @(Select-Juego $Bruto $Suyos $Usuario)
    $lineas | Out-File -Encoding utf8 $Registro
    Remove-Item $Bruto -Confirm:$false
  }
}

# Por qué se cerró cada vez, según Android (11 o más): memoria (LOW_MEMORY), fallo (CRASH), cerrada a mano (USER_REQUESTED)…
$salidas = Invoke-Movil @('shell', "dumpsys activity exit-info $App")
$salidas | Out-File -Encoding utf8 (Join-Path $Carpeta 'cierres.txt')

# Los mensajes del juego llegan como «Capacitor/Console»: el aviso de gráficos perdidos sale por el mismo sitio. Sin ninguno, no se puede decir que haya 0.
$consola = @($lineas | Where-Object { $_ -match 'Capacitor/Console' })
$suyo = [regex]::Escape($App)
$perdidos = @($lineas | Where-Object { $_ -match 'WebGL Context lost|CONTEXT_LOST_WEBGL' })
$recuperados = @($lineas | Where-Object { $_ -match 'WebGL Context restored' })
$pagina = @($lineas | Where-Object { $_ -match "Render(er)? process.*(gone|crash|kill)|FATAL EXCEPTION|Fatal signal|OutOfMemoryError" })
$cierres = @($lineas | Where-Object { $_ -match "(lowmemorykiller|lmkd|am_kill|am_proc_died|am_crash|has died|ANR in).*$suyo|$suyo.*(has died|lowmemorykiller)|(am_kill|am_proc_died).*sandboxed_process" })

$informe = @("Zoo PRUEBA en $modelo, Android $android, $ram MB de memoria. $(Get-Date -Format 'yyyy-MM-dd HH:mm')", ($pagWeb -join ''), '', 'Memoria, en MB:')
$informe += ($Resumen | Format-Table -AutoSize | Out-String -Width 200).TrimEnd()
$informe += 'Ventanas y WebViews: las que Android cuenta vivas en la app; una de más tras reabrir es una ventana cerrada que aún no se ha soltado.'
if ($YaAbierta) { $informe += 'OJO: el juego ya estaba abierto al empezar; «Al arrancar» no es un arranque limpio.' }
$informe += '', "Mensajes del juego en el registro: $($consola.Count)."
if ($consola.Count -eq 0) { $informe += 'OJO: no ha llegado ninguno. El número de gráficos perdidos de abajo NO VALE.' }
$informe += '', "Gráficos perdidos («WebGL Context lost»): $($perdidos.Count). Recuperados: $($recuperados.Count)."
$informe += $perdidos
$informe += '', "Fallos en el registro del juego: $($pagina.Count)."
$informe += $pagina
$informe += '', "Cierres de la app o de su página (cerrarla a mano también sale): $($cierres.Count)."
$informe += $cierres
$informe | Out-File -Encoding utf8 (Join-Path $Carpeta 'informe.txt')

Write-Host ''
$informe | ForEach-Object { Write-Host $_ }
Write-Host ''
Write-Host "LISTO. Informe en $(Join-Path $Carpeta 'informe.txt')" -ForegroundColor Green
