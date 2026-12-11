param(
    [ValidateSet(4, 6, 8, 12)][int[]]$RamGiB = @(4, 6, 8, 12),
    [string]$Apk,
    [string]$ModelCache,
    [int]$BasePort = 5570,
    [switch]$CreateOnly,
    [switch]$SkipGuards,
    [switch]$SkipCalibration,
    [string]$Scaled
)

# Profils d'émulateur Android pour valider la logique de paliers de la Phase 7bis.
# Les durées mesurées sur émulateur reflètent le processeur de l'hôte : elles ne qualifient aucun appareil.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$project = Split-Path -Parent $PSScriptRoot
$localTools = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'FamiliIA\toolchains'
$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk) { $sdk = Join-Path $localTools 'android-sdk' }
$sdk = [IO.Path]::GetFullPath($sdk)
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
if (-not $env:JAVA_HOME) { $env:JAVA_HOME = Join-Path $localTools 'jdk-21' }
$adb = Join-Path $sdk 'platform-tools\adb.exe'
$emulator = Join-Path $sdk 'emulator\emulator.exe'
$avdManager = Join-Path $sdk 'cmdline-tools\latest\bin\avdmanager.bat'
$image = 'system-images;android-36;default;x86_64'
if (-not $Apk) { $Apk = Join-Path $project 'android\app\build\outputs\apk\debug\app-debug.apk' }
if (-not $ModelCache) { $ModelCache = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'FamiliIA\validation-cache\Qwen3-1.7B-Q8_0.gguf' }

foreach ($required in @($adb, $emulator, $avdManager)) {
    if (-not (Test-Path -LiteralPath $required -PathType Leaf)) { throw "Outil Android introuvable : $required" }
}

function Ensure-Avd([int]$ram) {
    $name = "FamiliIA_LocalAI_${ram}G"
    $avdDirectory = Join-Path $env:USERPROFILE ".android\avd\$name.avd"
    if (-not (Test-Path -LiteralPath $avdDirectory)) {
        Write-Host "Création de $name"
        'no' | & $avdManager create avd --name $name --package $image --device pixel_6 --force | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Création de l'AVD $name impossible." }
    }
    $config = Join-Path $avdDirectory 'config.ini'
    $lines = Get-Content -LiteralPath $config
    $settings = [ordered]@{
        'hw.ramSize' = "$($ram * 1024)"
        'hw.cpu.ncore' = '4'
        'disk.dataPartition.size' = '8G'
        'vm.heapSize' = '256'
        'hw.gpu.enabled' = 'no'
    }
    foreach ($key in $settings.Keys) {
        $lines = @($lines | Where-Object { $_ -notmatch "^$([regex]::Escape($key))\s*=" }) + "$key=$($settings[$key])"
    }
    Set-Content -LiteralPath $config -Value $lines -Encoding ASCII
    return $name
}

function Wait-Boot([string]$serial) {
    & $adb -s $serial wait-for-device | Out-Null
    $deadline = (Get-Date).AddMinutes(6)
    while ((Get-Date) -lt $deadline) {
        $done = (& $adb -s $serial shell getprop sys.boot_completed 2>$null | Out-String).Trim()
        if ($done -eq '1') { Start-Sleep -Seconds 5; return }
        Start-Sleep -Seconds 3
    }
    throw "Démarrage de $serial trop long."
}

$names = @($RamGiB | ForEach-Object { Ensure-Avd $_ })
if ($CreateOnly) { Write-Output "AVD prêts : $($names -join ', ')"; return }
if (-not (Test-Path -LiteralPath $Apk -PathType Leaf)) { throw "APK introuvable : $Apk (npm run android:local-ai-validation)." }

$index = 0
foreach ($ram in $RamGiB) {
    $name = "FamiliIA_LocalAI_${ram}G"
    $port = $BasePort + (2 * $index)
    $serial = "emulator-$port"
    $index += 1
    Write-Output "`n##### $name ($serial)"
    $process = Start-Process -FilePath $emulator -ArgumentList @('-avd', $name, '-port', $port, '-no-window', '-no-audio', '-no-snapshot', '-no-boot-anim', '-gpu', 'swiftshader_indirect', '-wipe-data') -PassThru -WindowStyle Hidden
    try {
        Wait-Boot $serial
        & $adb -s $serial install -r -g $Apk | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Installation de l'APK impossible sur $serial." }
        $arguments = @('scripts\validate-local-ai.mjs', '--serial', $serial, '--label', "emulator-${ram}gb", '--save-model', $ModelCache)
        # Le premier profil télécharge le modèle ; les suivants réutilisent ce fichier vérifié.
        if (Test-Path -LiteralPath $ModelCache -PathType Leaf) { $arguments += @('--model-from', $ModelCache) }
        if ($SkipGuards) { $arguments += '--skip-guards' }
        if ($SkipCalibration) { $arguments += '--skip-calibration' }
        if ($Scaled) { $arguments += @('--scaled', $Scaled) }
        Push-Location $project
        try { & node @arguments } finally { Pop-Location }
    } finally {
        & $adb -s $serial emu kill 2>$null | Out-Null
        if (-not $process.HasExited) { Start-Sleep -Seconds 5; if (-not $process.HasExited) { Stop-Process -Id $process.Id -Force } }
    }
}
