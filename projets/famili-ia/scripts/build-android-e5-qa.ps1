$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$project = Split-Path -Parent $PSScriptRoot
$android = Join-Path $project 'android'
$preflight = Join-Path $PSScriptRoot 'build-android-debug.ps1'

& $preflight -CheckOnly

$gradleCache = Join-Path $env:USERPROFILE '.gradle\wrapper\dists\gradle-8.14.3-bin'
$gradle = Get-ChildItem -LiteralPath $gradleCache -Recurse -Filter 'gradle.bat' |
    Where-Object { $_.FullName -match '\\gradle-8\.14\.3\\bin\\gradle\.bat$' } |
    Select-Object -First 1 -ExpandProperty FullName
if (-not $gradle) { throw 'Gradle 8.14.3 doit être présent dans le cache local.' }

$llamaBuild = Join-Path $android 'app\build'
$llamaSource = Join-Path $llamaBuild 'llama.cpp'
$llamaArchive = Join-Path $llamaBuild 'llama.cpp-074f1f3f730c1d17f34645d62c1859c74bedbdd8.tar.gz'
if (-not (Test-Path -LiteralPath $llamaSource) -and -not (Test-Path -LiteralPath $llamaArchive -PathType Leaf)) {
    throw 'La source llama.cpp requise n’est pas en cache; le build QA s’arrête sans accès réseau.'
}

$buildTools = Join-Path $env:ANDROID_HOME 'build-tools\35.0.0'
$apk = Join-Path $android 'app\build\outputs\apk\debug\app-debug.apk'
$artifactDirectory = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'FamiliIA\face-e5-apk'
$baseArtifact = Join-Path $artifactDirectory 'famili-ia-face-e5-qa.apk'
$modelNames = @(
    'face_detection_yunet_2023mar.onnx',
    'face_recognition_sface_2021dec.onnx'
)

Push-Location $project
try {
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Le build standard a échoué avant la vérification d’isolation.' }
    if (Test-Path -LiteralPath (Join-Path $project 'dist\face-e5\models')) {
        throw 'Le build standard contient les modèles QA E.5; empaquetage arrêté.'
    }

    & npm.cmd run build:e5
    if ($LASTEXITCODE -ne 0) { throw 'Le build QA Vite a échoué.' }
    foreach ($modelName in $modelNames) {
        if (-not (Test-Path -LiteralPath (Join-Path $project "dist\face-e5\models\$modelName") -PathType Leaf)) {
            throw "Modèle QA absent du build : $modelName"
        }
    }
    $syntheticImages = Get-ChildItem -LiteralPath (Join-Path $project 'dist') -Recurse -File |
        Where-Object { $_.Name -match '^synthetic-\d{3}\.png$' } |
        Select-Object -First 1
    if ($syntheticImages) { throw 'Des fixtures de campagne ont été copiées dans dist; empaquetage arrêté.' }
    $workerBundle = Get-ChildItem -LiteralPath (Join-Path $project 'dist\assets') -File -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '^face-onnx-analysis.*\.js$' } |
        Select-Object -First 1
    if (-not $workerBundle) { throw 'Le worker ONNX QA est absent du build Vite.' }

    & npx.cmd --no-install cap copy android
    if ($LASTEXITCODE -ne 0) { throw 'La copie Capacitor QA a échoué.' }

    & $gradle --offline --no-daemon --max-workers=2 -p $android :app:assembleDebug
    if ($LASTEXITCODE -ne 0) { throw 'Gradle 8.14.3 offline n’a pas construit l’APK QA.' }
} finally {
    Pop-Location
}

if (-not (Test-Path -LiteralPath $apk -PathType Leaf)) {
    throw 'Gradle a terminé sans produire l’APK Debug attendu.'
}

& (Join-Path $buildTools 'apksigner.bat') verify $apk
if ($LASTEXITCODE -ne 0) { throw 'La vérification de signature APK a échoué.' }

$config = Get-Content -LiteralPath (Join-Path $project 'capacitor.config.json') -Raw | ConvertFrom-Json
$badging = @(& (Join-Path $buildTools 'aapt.exe') dump badging $apk)
if ($LASTEXITCODE -ne 0) { throw 'Impossible de lire le manifeste Android empaqueté.' }
$expectedPackage = "^package: name='$([regex]::Escape($config.appId))'"
if (-not ($badging -match $expectedPackage)) { throw 'Le paquet APK ne correspond pas à capacitor.config.json.' }
if (-not ($badging -match '^application-debuggable')) { throw 'L’artefact produit n’est pas un APK Debug.' }

Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($apk)
try {
    $entries = @($archive.Entries | ForEach-Object { $_.FullName })
    if ($entries -notcontains 'assets/public/index.html') {
        throw 'Le point d’entrée Web n’est pas empaqueté dans l’APK.'
    }
    foreach ($modelName in $modelNames) {
        if ($entries -notcontains "assets/public/face-e5/models/$modelName") {
            throw "Modèle QA absent de l’APK : $modelName"
        }
    }
    if (-not ($entries | Where-Object { $_ -match '^assets/public/assets/face-onnx-analysis.*\.js$' })) {
        throw 'Le worker ONNX QA est absent de l’APK.'
    }
    if ($entries | Where-Object { $_ -match '(^|/)synthetic-\d{3}\.png$' }) {
        throw 'Des fixtures de campagne sont présentes dans l’APK.'
    }
} finally {
    $archive.Dispose()
}

New-Item -ItemType Directory -Force -Path $artifactDirectory | Out-Null
$sourceHash = (Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash
$artifact = $baseArtifact
if (Test-Path -LiteralPath $baseArtifact -PathType Leaf) {
    $existingHash = (Get-FileHash -LiteralPath $baseArtifact -Algorithm SHA256).Hash
    if ($existingHash -ne $sourceHash) {
        $artifact = Join-Path $artifactDirectory "famili-ia-face-e5-qa-$sourceHash.apk"
    }
}
if (Test-Path -LiteralPath $artifact -PathType Leaf) {
    $existingHash = (Get-FileHash -LiteralPath $artifact -Algorithm SHA256).Hash
    if ($existingHash -ne $sourceHash) { throw "Collision d’empreinte sur l’artefact QA : $artifact" }
} else {
    Copy-Item -LiteralPath $apk -Destination $artifact
}

Write-Output "APK QA E.5 vérifié (non installé) : $artifact"
Write-Output "Paquet : $($config.appId)"
Write-Output "Taille : $((Get-Item -LiteralPath $artifact).Length) octets"
Write-Output "SHA-256 : $sourceHash"
