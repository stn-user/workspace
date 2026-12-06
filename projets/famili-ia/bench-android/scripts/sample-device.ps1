<#
  Échantillonneur de l'appareil pendant un scénario (mémoire, processus WebView, batterie, thermique).
  S'arrête lorsque le fichier -StopFile apparaît. Une ligne JSON par échantillon ; aucune donnée personnelle.
#>
param(
    [Parameter(Mandatory)] [string] $Adb,
    [Parameter(Mandatory)] [string] $Package,
    [Parameter(Mandatory)] [string] $OutFile,
    [Parameter(Mandatory)] [string] $StopFile,
    [string] $Serial = '',
    [int] $IntervalMs = 1000
)

$ErrorActionPreference = 'Continue'
if ($Package -notmatch '^[A-Za-z0-9._]+$') { throw 'Package must be an Android application identifier.' }
$adbArgs = @()
if ($Serial) { $adbArgs = @('-s', $Serial) }
$remote = "date +%s%N; echo @@MEM; dumpsys meminfo $Package | grep -e TOTAL; echo @@PS; ps -A -o PID,RSS,NAME | grep -F -e '$Package' -e facebench -e webview -e sandboxed -e chromium; echo @@BAT; dumpsys battery | grep -e level -e temperature -e status -e powered -e counter; echo @@THERMAL; dumpsys thermalservice | grep -e Status -e mValue; echo @@SYS; grep -e MemAvailable -e SwapFree /proc/meminfo"
$index = 0
$baselinePids = $null
$sandboxPattern = 'sandboxed_process'

while (-not (Test-Path -LiteralPath $StopFile)) {
    $started = [Diagnostics.Stopwatch]::StartNew()
    $text = (& $Adb @adbArgs shell $remote 2>$null) -join "`n"
    $sections = @{ HEAD = @(); MEM = @(); PS = @(); BAT = @(); THERMAL = @(); SYS = @() }
    $current = 'HEAD'
    foreach ($line in ($text -split "`n")) {
        if ($line -match '^@@(\w+)') { $current = $Matches[1]; continue }
        $sections[$current] += $line.TrimEnd("`r")
    }

    $deviceEpochMs = $null
    if ($sections.HEAD.Count -gt 0 -and $sections.HEAD[0] -match '^(\d{16,19})') {
        $deviceEpochMs = [long]([decimal]$Matches[1] / 1000000)
    }

    $pss = $null; $rss = $null
    foreach ($line in $sections.MEM) {
        if ($line -match 'TOTAL PSS:\s+(\d+)') { $pss = [int]$Matches[1] }
        elseif ($line -match '^\s*TOTAL\s+(\d+)') { if ($null -eq $pss) { $pss = [int]$Matches[1] } }
        if ($line -match 'TOTAL RSS:\s+(\d+)') { $rss = [int]$Matches[1] }
    }

    $processes = @()
    foreach ($line in $sections.PS) {
        if ($line -match '^\s*(\d+)\s+(\d+)\s+(.+)$') {
            $processes += [pscustomobject]@{ pid = [int]$Matches[1]; rssKb = [int]$Matches[2]; name = $Matches[3].Trim() }
        }
    }

    $battery = @{}
    foreach ($line in $sections.BAT) {
        if ($line -match '^\s*(level|temperature|status):\s*(\d+)') { $battery[$Matches[1]] = [int]$Matches[2] }
        if ($line -match 'Charge counter:\s*(-?\d+)') { $battery['chargeCounter'] = [long]$Matches[1] }
        if ($line -match '^\s*(AC|USB|Wireless) powered:\s*(true|false)') { $battery[$Matches[1] + 'Powered'] = ($Matches[2] -eq 'true') }
    }

    # Le moteur de rendu du banc est le processus isolé du WebView absent avant le lancement.
    $sandboxPids = @($processes | Where-Object { $_.name -match $sandboxPattern } | ForEach-Object { $_.pid })
    if ($null -eq $baselinePids) { $baselinePids = $sandboxPids }
    $rendererPids = @($sandboxPids | Where-Object { $baselinePids -notcontains $_ })
    $rendererPss = 0; $rendererRss = 0; $rendererPssComplete = $true
    foreach ($rendererPid in $rendererPids) {
        $rendererText = (& $Adb @adbArgs shell "dumpsys meminfo $rendererPid | grep -e TOTAL" 2>$null) -join "`n"
        if ($rendererText -match 'TOTAL PSS:\s+(\d+)') { $rendererPss += [int]$Matches[1] }
        else { $rendererPssComplete = $false }
        $rendererRss += ($processes | Where-Object { $_.pid -eq $rendererPid } | Measure-Object -Property rssKb -Sum).Sum
    }
    $appRendererPss = if ($null -ne $pss -and $rendererPssComplete) { $pss + $rendererPss } else { $null }

    $memAvailableKb = $null; $swapFreeKb = $null
    foreach ($line in $sections.SYS) {
        if ($line -match '^MemAvailable:\s+(\d+)') { $memAvailableKb = [int]$Matches[1] }
        if ($line -match '^SwapFree:\s+(\d+)') { $swapFreeKb = [int]$Matches[1] }
    }

    $thermalList = [string[]]@($sections.THERMAL | Select-Object -First 12)

    $record = [ordered]@{
        index = $index
        pcEpochMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        deviceEpochMs = $deviceEpochMs
        packagePssKb = $pss
        packageRssKb = $rss
        rendererPids = $rendererPids
        rendererPssKb = if ($rendererPids.Count) { $rendererPss } else { $null }
        appRendererPssKb = $appRendererPss
        rendererRssKb = if ($rendererPids.Count) { $rendererRss } else { $null }
        memAvailableKb = $memAvailableKb
        swapFreeKb = $swapFreeKb
        processes = $processes
        processRssTotalKb = ($processes | Measure-Object -Property rssKb -Sum).Sum
        batteryLevel = $battery['level']
        chargeCounterUah = $battery['chargeCounter']
        batteryTempC = if ($battery.ContainsKey('temperature')) { $battery['temperature'] / 10 } else { $null }
        powered = [bool]($battery['ACPowered'] -or $battery['USBPowered'] -or $battery['WirelessPowered'])
        thermalLines = $thermalList
    }
    Add-Content -LiteralPath $OutFile -Value ($record | ConvertTo-Json -Compress -Depth 5)
    $index += 1

    $wait = $IntervalMs - [int]$started.ElapsedMilliseconds
    if ($wait -gt 0) { Start-Sleep -Milliseconds $wait }
}
