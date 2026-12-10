param([int]$TimeoutSeconds = 1200, [switch]$Pilot)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$project = Split-Path -Parent $PSScriptRoot
$localTools = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'FamiliIA\toolchains'
$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk) { $sdk = Join-Path $localTools 'android-sdk' }
$adb = Join-Path ([IO.Path]::GetFullPath($sdk)) 'platform-tools\adb.exe'
$apk = Join-Path $project 'android\app\build\outputs\apk\siglip2Test\app-siglip2Test.apk'
$packageName = 'fr.familiia.app.siglip2test'
$completionMarker = if ($Pilot) { 'SIGLIP2_PILOT_COMPLETED' } else { 'SIGLIP2_POC_COMPLETED' }

if (-not (Test-Path -LiteralPath $adb -PathType Leaf)) { throw "ADB not found: $adb" }
if (-not (Test-Path -LiteralPath $apk -PathType Leaf)) {
    throw 'Build the isolated test APK first with npm run android:siglip2-test.'
}

function Get-AssociatedWebViewPids {
    $processes = @(& $adb shell dumpsys activity processes)
    if ($LASTEXITCODE -ne 0) { throw 'Unable to list Android WebView processes.' }
    $rendererPids = @()
    for ($index = 0; $index -lt $processes.Count; $index += 1) {
        if ($processes[$index] -match 'ProcessRecord\{\S+\s+(\d+):com\.google\.android\.webview:sandboxed_process') {
            $rendererPid = $Matches[1]
            $end = [Math]::Min($index + 20, $processes.Count - 1)
            $record = $processes[$index..$end] -join "`n"
            if ($record -match "packageList=\{[^}]*$([regex]::Escape($packageName))") {
                $rendererPids += $rendererPid
            }
        }
    }
    return @($rendererPids | Sort-Object -Unique)
}

$devices = @(& $adb devices | Select-String '^\S+\s+device$')
if ($LASTEXITCODE -ne 0) { throw 'Unable to list Android devices.' }
if ($devices.Count -ne 1) { throw "Connect exactly one authorized Android device; found $($devices.Count)." }

& $adb shell am force-stop $packageName
if ($LASTEXITCODE -ne 0) { throw 'Unable to stop the previous isolated SigLIP 2 test process.' }
& $adb install -r $apk
if ($LASTEXITCODE -ne 0) { throw 'SigLIP 2 test APK installation failed.' }
& $adb shell monkey -p $packageName 1
if ($LASTEXITCODE -ne 0) { throw 'Unable to launch the isolated SigLIP 2 test application.' }

$startedAt = Get-Date
$startedEpoch = [DateTimeOffset]$startedAt
$startedEpochSeconds = $startedEpoch.ToUnixTimeSeconds()
$deadline = $startedAt.AddSeconds($TimeoutSeconds)
$samples = @()
$seenProcess = $false
$completedAt = $null
$completionLine = $null
while ((Get-Date) -lt $deadline) {
    $pidText = (& $adb shell pidof $packageName 2>$null | Out-String).Trim()
    if ($pidText) {
        $seenProcess = $true
        $processPids = @($pidText -split '\s+' | Where-Object { $_ })
        $processPids += Get-AssociatedWebViewPids
        $processPids = @($processPids | Sort-Object -Unique)
        $samplePssKb = 0
        foreach ($processPid in $processPids) {
            $memory = & $adb shell dumpsys meminfo $processPid
            if ($LASTEXITCODE -ne 0) { throw "Android dumpsys meminfo failed for PID $processPid." }
            $totalLine = $memory | Select-String -Pattern '^\s*TOTAL\s+(?:PSS:\s*)?([\d,]+)'
            if ($totalLine -and $totalLine.Matches[0].Groups[1].Value) {
                $samplePssKb += [int64]($totalLine.Matches[0].Groups[1].Value -replace ',', '')
            }
        }
        if ($samplePssKb -gt 0) {
            $samples += [PSCustomObject]@{
                ElapsedSeconds = [math]::Round(((Get-Date) - $startedAt).TotalSeconds, 1)
                PssKb = $samplePssKb
            }
        }
    } elseif ($seenProcess) {
        break
    }
    $logOutput = & $adb logcat -d -v epoch -s chromium:I Capacitor/Console:I
    if ($LASTEXITCODE -ne 0) { throw 'Unable to read the filtered Android POC completion log.' }
    $recentLogOutput = $logOutput | Where-Object {
        if ($_ -match '^(\d+\.\d+)') { [double]$Matches[1] -ge $startedEpochSeconds }
    }
    $completionLine = $recentLogOutput | Select-String -Pattern $completionMarker | Select-Object -Last 1
    if ($completionLine -and -not $completedAt) { $completedAt = Get-Date }
    if ($completedAt -and ((Get-Date) - $completedAt).TotalSeconds -ge 5) { break }
    Start-Sleep -Seconds 1
}

if ($samples.Count -eq 0) { throw 'No Android PSS samples were collected.' }
$minimum = ($samples | Measure-Object -Property PssKb -Minimum).Minimum
$maximum = ($samples | Measure-Object -Property PssKb -Maximum).Maximum
Write-Output "PSS samples: $($samples.Count)"
Write-Output 'PSS scope: app process plus its associated Android WebView renderer(s).'
Write-Output "PSS minimum: $minimum kB"
Write-Output "PSS maximum: $maximum kB"
Write-Output "PSS range: $($maximum - $minimum) kB"
Write-Output "First / last sample: $($samples[0].ElapsedSeconds)s / $($samples[-1].ElapsedSeconds)s"
if ($completionLine) {
    Write-Output "SigLIP result: $($completionLine.Line)"
} else {
    Write-Output 'SigLIP result: no completion marker observed.'
}
$samples | Format-Table -AutoSize
if ((Get-Date) -ge $deadline) { throw "Android SigLIP run did not finish within $TimeoutSeconds seconds." }
if (-not $completionLine) {
    throw 'The Android application exited without reporting a completed SigLIP run.'
}
