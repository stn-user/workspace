param([switch]$CheckOnly, [switch]$SemanticTest, [switch]$VisionTest, [switch]$Siglip2Test, [switch]$Siglip2Pilot, [switch]$FaceTest)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$selectedProfiles = @()
if ($SemanticTest) { $selectedProfiles += 'semantic' }
if ($VisionTest) { $selectedProfiles += 'vision' }
if ($Siglip2Test) { $selectedProfiles += 'siglip2' }
if ($Siglip2Pilot) { $selectedProfiles += 'siglip2-pilot' }
if ($FaceTest) { $selectedProfiles += 'face' }
if ($selectedProfiles.Count -gt 1) { throw 'Choose only one Android test profile.' }

$project = Split-Path -Parent $PSScriptRoot
$localTools = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'FamiliIA\toolchains'
$javaHome = $env:JAVA_HOME
if (-not $javaHome) { $javaHome = Join-Path $localTools 'jdk-21' }
$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk) { $sdk = Join-Path $localTools 'android-sdk' }
$javaHome = [IO.Path]::GetFullPath($javaHome)
$sdk = [IO.Path]::GetFullPath($sdk)

if ($env:ANDROID_HOME -and $env:ANDROID_SDK_ROOT -and
    [IO.Path]::GetFullPath($env:ANDROID_HOME).TrimEnd('\') -ne [IO.Path]::GetFullPath($env:ANDROID_SDK_ROOT).TrimEnd('\')) {
    throw 'ANDROID_HOME and ANDROID_SDK_ROOT must point to the same SDK.'
}

$java = Join-Path $javaHome 'bin\java.exe'
if (-not (Test-Path -LiteralPath $java -PathType Leaf)) {
    throw 'JDK 21 not found. Set JAVA_HOME or install it in %LOCALAPPDATA%\FamiliIA\toolchains\jdk-21.'
}
$javaVersion = @(& $java --version)
if ($LASTEXITCODE -ne 0 -or $javaVersion[0] -notmatch '^(openjdk|java) 21(\.|\s|$)') {
    throw 'This build requires JDK 21.'
}
$nodeVersion = & node --version
if ($LASTEXITCODE -ne 0 -or [version]($nodeVersion.TrimStart('v')) -lt [version]'22.12.0') {
    throw 'Vite 8 and Capacitor 8 require Node.js 22.12 or newer.'
}

$variables = Get-Content -LiteralPath (Join-Path $project 'android\variables.gradle') -Raw
$compileSdk = [regex]::Match($variables, 'compileSdkVersion\s*=\s*(\d+)')
if (-not $compileSdk.Success) { throw 'Cannot determine compileSdkVersion from android\variables.gradle.' }
$platform = 'platforms\android-' + $compileSdk.Groups[1].Value + '\android.jar'
$buildTools = Join-Path $sdk 'build-tools\35.0.0'
foreach ($required in @((Join-Path $sdk $platform), (Join-Path $buildTools 'apksigner.bat'), (Join-Path $buildTools 'aapt.exe'),
        (Join-Path $sdk 'ndk\27.3.13750724\source.properties'), (Join-Path $sdk 'cmake\3.31.6\bin\cmake.exe'))) {
    if (-not (Test-Path -LiteralPath $required -PathType Leaf)) {
        throw "Missing Android SDK component: $required. Install the selected platform, Build Tools 35.0.0, NDK 27.3.13750724 and CMake 3.31.6 (Qwen3 on-device)."
    }
}

$config = Get-Content -LiteralPath (Join-Path $project 'capacitor.config.json') -Raw | ConvertFrom-Json
if ($config.webDir -ne 'dist') { throw 'This build expects capacitor.config.json webDir to be dist.' }
if ($config.PSObject.Properties.Name -contains 'server' -and
    $config.server.PSObject.Properties.Name -contains 'url' -and $config.server.url) {
    throw 'Remove server.url before packaging. The Debug APK must use bundled assets, not a development server.'
}

$env:JAVA_HOME = $javaHome
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
Write-Output "Java: $($javaVersion[0])"
Write-Output "Node: $nodeVersion"
Write-Output "Android SDK: $sdk"
Write-Output "Platform: android-$($compileSdk.Groups[1].Value); Build Tools: 35.0.0"
if ($CheckOnly) { return }

Push-Location $project
try {
    $buildScript = if ($Siglip2Pilot) { 'build:siglip2-pilot' } elseif ($Siglip2Test) { 'build:siglip2-test' } elseif ($VisionTest) { 'build:vision-test' } elseif ($SemanticTest) { 'build:semantic-test' } elseif ($FaceTest) { 'build:face-test' } else { 'build' }
    $gradleVariant = if ($Siglip2Test -or $Siglip2Pilot) { 'Siglip2Test' } elseif ($VisionTest) { 'VisionTest' } elseif ($SemanticTest) { 'SemanticTest' } elseif ($FaceTest) { 'FaceTest' } else { 'Debug' }
    $apkVariant = if ($Siglip2Test -or $Siglip2Pilot) { 'siglip2Test' } elseif ($VisionTest) { 'visionTest' } elseif ($SemanticTest) { 'semanticTest' } elseif ($FaceTest) { 'faceTest' } else { 'debug' }
    $apkName = if ($Siglip2Test -or $Siglip2Pilot) { 'app-siglip2Test.apk' } elseif ($VisionTest) { 'app-visionTest.apk' } elseif ($SemanticTest) { 'app-semanticTest.apk' } elseif ($FaceTest) { 'app-faceTest.apk' } else { 'app-debug.apk' }
    if ($Siglip2Test -or $Siglip2Pilot) {
        $env:VITE_SIGLIP2_ANDROID_TEST = '1'
    } else {
        Remove-Item Env:VITE_SIGLIP2_ANDROID_TEST -ErrorAction SilentlyContinue
    }
    $env:VITE_ANDROID_BILLING = '1'
    & npm.cmd run $buildScript
    if ($LASTEXITCODE -ne 0) { throw 'Web build failed; APK build stopped.' }
    # `cap sync` réécrit gradle-wrapper.properties (Gradle 9.7.1 avec l'empreinte de 8.14.3) ; `cap copy` ne copie que le web.
    & npx.cmd --no-install cap copy android
    if ($LASTEXITCODE -ne 0) { throw 'Capacitor Android copy failed; APK build stopped.' }
    Push-Location (Join-Path $project 'android')
    try {
        & .\gradlew.bat --no-daemon --max-workers=2 ":app:assemble$gradleVariant"
        if ($LASTEXITCODE -ne 0) { throw "Gradle $gradleVariant build failed." }
    } finally {
        Pop-Location
    }
} finally {
    Pop-Location
}

$apk = Join-Path $project "android\app\build\outputs\apk\$apkVariant\$apkName"
if (-not (Test-Path -LiteralPath $apk -PathType Leaf)) { throw 'Gradle finished without the expected APK for this build profile.' }
& (Join-Path $buildTools 'apksigner.bat') verify $apk
if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed.' }
$badging = @(& (Join-Path $buildTools 'aapt.exe') dump badging $apk)
if ($LASTEXITCODE -ne 0) { throw 'Cannot read the packaged Android manifest.' }
$expectedApplicationId = if ($Siglip2Test -or $Siglip2Pilot) { "$($config.appId).siglip2test" } elseif ($VisionTest) { "$($config.appId).visiontest" } elseif ($SemanticTest) { "$($config.appId).semantictest" } elseif ($FaceTest) { "$($config.appId).facetest" } else { $config.appId }
$expectedPackage = "^package: name='$([regex]::Escape($expectedApplicationId))'"
if (-not ($badging -match $expectedPackage)) { throw 'APK package does not match capacitor.config.json appId.' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($apk)
try {
    if (-not $archive.GetEntry('assets/public/index.html')) { throw 'APK does not contain the bundled web entry point.' }
    $onnxEntries = @($archive.Entries | Where-Object { $_.FullName -match '\.onnx$' })
    if ($FaceTest) {
        foreach ($modelName in @('face_detection_yunet_2023mar.onnx', 'face_recognition_sface_2021dec.onnx')) {
            if (-not $archive.GetEntry("assets/public/tests/fixtures/face-models/$modelName")) { throw "Face model missing from the face-test APK: $modelName" }
        }
    } elseif ($onnxEntries.Count -gt 0) {
        throw 'A non-face profile must not package ONNX weights (FACE-007).'
    }
} finally {
    $archive.Dispose()
}
Write-Output ($badging | Select-String "^(package:|sdkVersion:|targetSdkVersion:|application-debuggable)" | ForEach-Object { $_.Line })
if (-not ($badging -match '^application-debuggable')) { throw 'Expected a debuggable APK, not a release artifact.' }
Write-Output "Android test APK verified (not a store release): $apk"
Write-Output "Size: $((Get-Item -LiteralPath $apk).Length) bytes"
Write-Output "SHA256: $((Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash)"
