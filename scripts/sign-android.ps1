# Run from Windows with JAVA_HOME and ANDROID_HOME set, after assembleRelease.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$folder = Join-Path $env:LOCALAPPDATA 'Shiti\Signing'
$key = Join-Path $folder 'shiti.p12'
$secret = Join-Path $folder 'signing.dpapi'
$apk = Join-Path $root 'android\app\build\outputs\apk\release\app-release-unsigned.apk'
$version = (Get-Content -Raw -LiteralPath (Join-Path $root 'package.json') | ConvertFrom-Json).version
$output = Join-Path $root "shiti-$version-release.apk"
$signer = Join-Path $env:ANDROID_HOME 'build-tools\36.0.0\apksigner.bat'
if (!(Test-Path -LiteralPath $apk) -or !(Test-Path -LiteralPath $signer)) { throw 'Release APK or SDK is missing.' }
[void][IO.Directory]::CreateDirectory($folder)
if ((Test-Path -LiteralPath $key) -and !(Test-Path -LiteralPath $secret)) { throw 'Restore the original signing credentials before proceeding.' }
if (!(Test-Path -LiteralPath $secret)) {
  $bytes = New-Object byte[] 32
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  $encrypted = ConvertTo-SecureString -String ([Convert]::ToBase64String($bytes)) -AsPlainText -Force | ConvertFrom-SecureString
  Set-Content -LiteralPath $secret -Value $encrypted -Encoding ascii -NoNewline
  $initialize = $true
}
$pass = Get-Content -LiteralPath $secret -Raw | ConvertTo-SecureString
try {
  $env:SHITI_LOCAL_PASS = [System.Net.NetworkCredential]::new('', $pass).Password
  if ($initialize -and !(Test-Path -LiteralPath $key)) {
    & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -storetype PKCS12 -keystore $key -storepass:env SHITI_LOCAL_PASS -keypass:env SHITI_LOCAL_PASS -alias shiti -keyalg RSA -keysize 3072 -validity 11000 -dname 'CN=Shiti Android'
    if ($LASTEXITCODE) {throw 'Unable to generate the application signing key.'}
  }
  if (!(Test-Path -LiteralPath $key)) {throw 'Signing key missing. Restore the original key.'}
  & $signer sign --ks $key --ks-key-alias shiti --ks-pass env:SHITI_LOCAL_PASS --out $output $apk
  if ($LASTEXITCODE) {throw 'Signing failed.'}
  & $signer verify --verbose $output
  if ($LASTEXITCODE) {throw 'Signature verification failed.'}
} finally {
  Remove-Item Env:SHITI_LOCAL_PASS -ErrorAction SilentlyContinue
  $pass.Dispose()
}
