<#
  Banc d'essai Android isolé (phases A et B : données synthétiques uniquement).
  Prérequis : appareil en débogage USB, ordinateur autorisé, Node et le toolchain Android de Famili-IA.
  Les résultats bruts (durées, mémoire, températures ; aucune image ni vecteur) sont écrits hors du dépôt :
  %LOCALAPPDATA%\FamiliIA\bench-results\<horodatage>.
#>
param(
    [string[]] $Scenarios = @('S0', 'S1', 'S2'),
    [int] $ColdPasses = 5,
    [int] $WarmRuns = 5,
    [int] $S2Runs = 3,
    [int] $S7Minutes = 10,
    [int] $CooldownSeconds = 60,
    [double] $MaxStartTempC = 38,
    [int] $Port = 5199,
    [string] $DeviceSerial = '',
    [switch] $RequireUnpowered,
    [switch] $NoServer,
    [switch] $KeepInstalled
)

$ErrorActionPreference = 'Stop'
$Scenarios = @($Scenarios | ForEach-Object { $_ -split ',' } | Where-Object { $_ })
$bench = Split-Path -Parent $PSScriptRoot
$project = Split-Path -Parent $bench
$package = 'fr.familiia.facebench'
$adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
if (-not (Test-Path -LiteralPath $adb)) { $adb = (Get-Command adb -ErrorAction Stop).Source }

# -DeviceSerial : appareil explicite (USB ou « adresse:port » en débogage sans fil).
$serialArgs = @()
if ($DeviceSerial) { $serialArgs = @('-s', $DeviceSerial) }
function Invoke-Adb { & $adb @serialArgs @args }

# --- 1. Connexion et autorisation ---------------------------------------------------------------
$devices = @(& $adb devices | Select-Object -Skip 1 | Where-Object { $_ -match '\S' })
$ready = @($devices | Where-Object { $_ -match '\sdevice$' })
if ($DeviceSerial) { $ready = @($ready | Where-Object { $_ -like "$DeviceSerial*" }) }
if ($ready.Count -ne 1) {
    $state = if ($devices.Count -eq 0) { 'aucun appareil détecté' } else { ($devices -replace '^\S+', '<serial>') -join '; ' }
    Write-Error "Connexion ADB invalide ($state). Activez le débogage USB, branchez en mode transfert de fichiers puis acceptez « Toujours autoriser cet ordinateur » ; avec plusieurs appareils, utilisez -DeviceSerial."
    exit 2
}
if ($RequireUnpowered) {
    $powered = [bool](Invoke-Adb shell 'dumpsys battery' | Select-String -Pattern '(AC|USB|Wireless) powered:\s*true')
    if ($powered) {
        Write-Error "L'appareil est alimenté (USB/secteur) : débranchez-le (débogage sans fil) pour les mesures de batterie et de température."
        exit 3
    }
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$results = Join-Path $env:LOCALAPPDATA "FamiliIA\bench-results\$stamp"
New-Item -ItemType Directory -Force -Path $results | Out-Null

function Get-Prop([string] $name) { (Invoke-Adb shell getprop $name | Out-String).Trim() }

# --- 2. Caractérisation de l'appareil (sans numéro de série ni identifiant) ---------------------
$meminfo = Invoke-Adb shell 'cat /proc/meminfo' | Select-String -Pattern '^(MemTotal|SwapTotal):'
$webview = (Invoke-Adb shell 'dumpsys webviewupdate' | Select-String -Pattern 'Current WebView package|versionName' | ForEach-Object { $_.Line.Trim() }) -join ' | '
$battery = (Invoke-Adb shell 'dumpsys battery' | Select-String -Pattern 'level|temperature|powered|status' | ForEach-Object { $_.Line.Trim() }) -join ' | '
$device = [ordered]@{
    collectedAt = (Get-Date).ToString('o')
    manufacturer = Get-Prop 'ro.product.manufacturer'
    model = Get-Prop 'ro.product.model'
    androidRelease = Get-Prop 'ro.build.version.release'
    sdk = Get-Prop 'ro.build.version.sdk'
    securityPatch = Get-Prop 'ro.build.version.security_patch'
    abi = Get-Prop 'ro.product.cpu.abi'
    hardware = Get-Prop 'ro.hardware'
    socModel = Get-Prop 'ro.soc.model'
    lowRamFlag = Get-Prop 'ro.config.low_ram'
    memory = @($meminfo | ForEach-Object { $_.Line.Trim() })
    webView = $webview
    batteryAtStart = $battery
    display = (Invoke-Adb shell 'wm size' | Out-String).Trim() + ' ' + (Invoke-Adb shell 'wm density' | Out-String).Trim() + ' ; luminosité système ' + (Invoke-Adb shell 'settings get system screen_brightness' | Out-String).Trim() + '/255'
}
$device | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $results 'device.json') -Encoding UTF8
Write-Output ("Appareil : {0} {1}, Android {2} (SDK {3})" -f $device.manufacturer, $device.model, $device.androidRelease, $device.sdk)

# --- 3. Construction et installation de l'APK de banc -------------------------------------------
$toolchains = Join-Path $env:LOCALAPPDATA 'FamiliIA\toolchains'
$env:JAVA_HOME = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { Join-Path $toolchains 'jdk-21' }
$env:ANDROID_HOME = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $toolchains 'android-sdk' }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$gradle = Get-ChildItem (Join-Path $env:USERPROFILE '.gradle\wrapper\dists\gradle-8.14.3-bin') -Recurse -Filter gradle.bat |
    Select-Object -First 1 -ExpandProperty FullName
if (-not $gradle) { throw 'Gradle 8.14.3 est introuvable dans le cache local.' }
Push-Location $bench
try {
    & $gradle --offline --no-daemon -q :app:assembleDebug
    if ($LASTEXITCODE -ne 0) { throw 'La construction de l''APK de banc a échoué.' }
} finally {
    Pop-Location
}
$apk = Join-Path $bench 'app\build\outputs\apk\debug\app-debug.apk'
# Xiaomi demande une confirmation à chaque installation : attendre l'acceptation sur le téléphone.
$installed = $false
for ($attempt = 1; $attempt -le 6 -and -not $installed; $attempt += 1) {
    $installOutput = (Invoke-Adb install -r -t $apk 2>&1 | Out-String)
    $installed = $installOutput -match 'Success'
    if (-not $installed) {
        if ($installOutput -notmatch 'USER_RESTRICTED') { break }
        Write-Output "Installation en attente d'acceptation sur le téléphone (tentative $attempt/6)…"
        Start-Sleep -Seconds 20
    }
}
if (-not $installed) { throw 'L''installation de l''APK de banc a échoué.' }

# --- 4. Serveur local en boucle + redirection de port --------------------------------------------
$server = $null
function Stop-ProcessTree([int] $rootId) {
    $children = Get-CimInstance Win32_Process -Filter "ParentProcessId=$rootId" -ErrorAction SilentlyContinue
    foreach ($child in $children) { Stop-ProcessTree $child.ProcessId }
    Stop-Process -Id $rootId -Force -ErrorAction SilentlyContinue
}
if (-not $NoServer) {
    $server = Start-Process -FilePath 'cmd.exe' -ArgumentList "/c npx vite --host 127.0.0.1 --port $Port --strictPort" `
        -WorkingDirectory $project -WindowStyle Hidden -PassThru
}
$url = "http://127.0.0.1:$Port/bench-android/web/bench.html"
$ok = $false
for ($attempt = 0; $attempt -lt 60 -and -not $ok; $attempt += 1) {
    try { $ok = (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200 } catch { Start-Sleep -Seconds 1 }
}
if (-not $ok) { if ($server) { Stop-ProcessTree $server.Id }; throw "Le serveur de banc ne répond pas sur $url." }
Invoke-Adb reverse "tcp:$Port" "tcp:$Port" | Out-Null

# Garder l'écran allumé pendant l'essai (USB) ; le réglage d'origine est restauré à la fin.
$originalStayOn = (Invoke-Adb shell settings get global stay_on_while_plugged_in | Out-String).Trim()
Invoke-Adb shell svc power stayon usb | Out-Null

# --- 5. Passes ------------------------------------------------------------------------------------
function Get-BatteryTemp {
    $line = Invoke-Adb shell 'dumpsys battery' | Select-String -Pattern 'temperature:\s*(\d+)'
    if ($line) { [double]$line.Matches[0].Groups[1].Value / 10 } else { $null }
}

function Invoke-Pass([string] $name, [string] $query, [int] $timeoutSeconds) {
    $directory = Join-Path $results $name
    New-Item -ItemType Directory -Force -Path $directory | Out-Null

    # Équité thermique : attendre que l'appareil redescende sous le seuil de départ.
    $deadline = (Get-Date).AddMinutes(10)
    while ((Get-Date) -lt $deadline) {
        $temp = Get-BatteryTemp
        if ($null -eq $temp -or $temp -le $MaxStartTempC) { break }
        Write-Output "  attente : température batterie $temp °C > $MaxStartTempC °C"
        Start-Sleep -Seconds 15
    }

    Invoke-Adb shell am force-stop $package | Out-Null
    # `pm clear` est refusé sur cet appareil : seuls les résultats précédents sont supprimés.
    Invoke-Adb shell "run-as $package rm -rf files/results" | Out-Null
    Invoke-Adb logcat -b all -c | Out-Null
    $samples = Join-Path $directory 'samples.jsonl'
    $stopFile = Join-Path $directory 'stop.flag'
    Remove-Item -LiteralPath $stopFile -ErrorAction SilentlyContinue
    $samplerArguments = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $PSScriptRoot 'sample-device.ps1'),
        '-Adb', $adb, '-Package', $package, '-OutFile', $samples, '-StopFile', $stopFile)
    if ($DeviceSerial) { $samplerArguments += @('-Serial', $DeviceSerial) }
    $sampler = Start-Process -FilePath 'powershell.exe' -WindowStyle Hidden -PassThru -ArgumentList $samplerArguments
    Start-Sleep -Seconds 3

    Invoke-Adb shell am start -n "$package/.BenchActivity" --es query $query | Out-Null
    $finished = $false
    $deadline = (Get-Date).AddSeconds($timeoutSeconds)
    while ((Get-Date) -lt $deadline -and -not $finished) {
        Start-Sleep -Seconds 2
        $finished = [bool](Invoke-Adb logcat -d -s FaceBench | Select-String -SimpleMatch 'BENCH_RESULT_SAVED')
    }
    Start-Sleep -Seconds 4
    Set-Content -LiteralPath $stopFile -Value 'stop'
    $sampler.WaitForExit(15000) | Out-Null
    if (-not $sampler.HasExited) { Stop-Process -Id $sampler.Id -Force }

    # Journal limité à l'étiquette du banc : phases, requêtes bloquées, mémoire système, crash du moteur de rendu.
    Invoke-Adb logcat -d -s FaceBench | Set-Content -LiteralPath (Join-Path $directory 'logcat-facebench.txt') -Encoding UTF8
    # Le fichier est créé même s'il n'y a aucun événement (absence d'événement ≠ journal illisible).
    $killEvents = @(Invoke-Adb logcat -d -b events | Select-String -Pattern 'am_kill|am_proc_died|lmkd' | ForEach-Object { $_.Line })
    [IO.File]::WriteAllLines((Join-Path $directory 'logcat-kills.txt'), [string[]]$killEvents)

    $scenario = ($name -split '-')[0]
    $json = (Invoke-Adb exec-out run-as $package cat "files/results/$scenario.json" | Out-String)
    if ($json.Trim().StartsWith('{')) { Set-Content -LiteralPath (Join-Path $directory 'result.json') -Value $json -Encoding UTF8 }
    $status = if ($finished) { 'terminé' } else { 'délai dépassé' }
    Write-Output "  $name : $status"
    Invoke-Adb shell am force-stop $package | Out-Null
}

try {
    foreach ($scenario in $Scenarios) {
        Write-Output "Scénario $scenario"
        switch ($scenario) {
            'S0' { Invoke-Pass 'S0-idle' 'scenario=S0,idleSeconds=20' 120 }
            'S1' {
                for ($pass = 1; $pass -le $ColdPasses; $pass += 1) {
                    Invoke-Pass "S1-cold-$pass" 'scenario=S1,runs=1' 240
                    Start-Sleep -Seconds $CooldownSeconds
                }
                Invoke-Pass 'S1-warm' "scenario=S1,runs=$WarmRuns" (300 + 120 * $WarmRuns)
            }
            'S2' { Invoke-Pass 'S2-batch' "scenario=S2,runs=$S2Runs" (300 + 400 * $S2Runs) }
            'S3' {
                & node (Join-Path $PSScriptRoot 'make-s3-images.mjs')
                if ($LASTEXITCODE -ne 0) { throw 'La génération des images synthétiques S3 a échoué.' }
                Invoke-Pass 'S3-sizes' 'scenario=S3' 1500
            }
            'S7' {
                # Témoin de repos de même durée, puis charge soutenue : à exécuter sans alimentation (-RequireUnpowered).
                Invoke-Pass 'S0-idle-long' "scenario=S0,idleSeconds=$($S7Minutes * 60)" ($S7Minutes * 60 + 300)
                Start-Sleep -Seconds $CooldownSeconds
                Invoke-Pass 'S7-thermal' "scenario=S7,minutes=$S7Minutes" ($S7Minutes * 60 + 900)
            }
            default { Write-Warning "Scénario $scenario non pris en charge par cette version du banc (S0 à S3, S7)." }
        }
        Start-Sleep -Seconds $CooldownSeconds
    }
} finally {
    Invoke-Adb reverse --remove "tcp:$Port" | Out-Null
    # `svc power stayon` a posé le réglage ; `settings put` est refusé sur cet appareil.
    if ($originalStayOn -eq '0') { Invoke-Adb shell svc power stayon false | Out-Null }
    elseif ($originalStayOn -match '^\d+$') { Invoke-Adb shell settings put global stay_on_while_plugged_in $originalStayOn | Out-Null }
    if (-not $KeepInstalled) { Invoke-Adb uninstall $package | Out-Null }
    if ($server) { Stop-ProcessTree $server.Id }
}

& node (Join-Path $PSScriptRoot 'summarize-bench.mjs') $results
Write-Output "Résultats : $results"
