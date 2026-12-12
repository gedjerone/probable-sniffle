param([switch]$Install,[switch]$Open)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$local=Join-Path $env:LOCALAPPDATA 'VibeKit'
$vm=Join-Path $local 'ubuntu'
$name='VibeKit-Local'
function Registered {
    $keys=Get-ChildItem 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss' -ErrorAction SilentlyContinue
    foreach ($key in $keys) {
        if ($key.GetValue('DistributionName') -eq $name) {
            if ($key.GetValue('BasePath').Replace('\\?\','').TrimEnd('\') -ne $vm) {throw 'Имя VibeKit-Local занято другой Ubuntu.'}
            return $true
        }
    }
    return $false
}
if (!(Registered)) {
    if (!$Install) {throw 'Сначала откройте START.cmd.'}
    if (!(Get-Command wsl.exe -ErrorAction SilentlyContinue)) {throw 'Установите WSL: https://aka.ms/wslinstall'}
    & wsl.exe --status
    if ($LASTEXITCODE) {
        $proc=Start-Process wsl.exe -Verb RunAs -ArgumentList '--install --no-distribution' -Wait -PassThru
        if ($proc.ExitCode -notin @(0,3010,1641)) {throw "WSL не установлена, код $($proc.ExitCode). https://aka.ms/wslinstall"}
        & wsl.exe --status
        if ($LASTEXITCODE -or $proc.ExitCode -ne 0) {
            Write-Host 'VIBEKIT_WINDOWS=reboot'
            throw 'Перезагрузите компьютер, затем скажите агенту «Продолжи установку VibeKit».'
        }
    }
    $url='https://raw.githubusercontent.com/microsoft/WSL/master/distributions/DistributionInfo.json'
    $manifest=Invoke-RestMethod $url
    $ubuntu=$manifest.ModernDistributions.Ubuntu | Where-Object Name -eq 'Ubuntu-24.04' | Select-Object -First 1
    $image=if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') {$ubuntu.Arm64Url} else {$ubuntu.Amd64Url}
    if ($image.Url -notmatch '^https://(releases|cdimages)\.ubuntu\.com/' -or $image.Sha256 -notmatch '^[a-f0-9]{64}$') {
        throw 'В каталоге Microsoft нет подходящего образа Ubuntu 24.04.'
    }
    $tar=Join-Path $local 'ubuntu.tar.gz'
    & curl.exe -fL --retry 3 $image.Url -o $tar
    if ($LASTEXITCODE -or (Get-FileHash $tar).Hash -ne $image.Sha256) {throw 'Не удалось проверить образ Ubuntu. Запустите установку ещё раз.'}
    & wsl.exe --import $name $vm $tar --version 2
    if ($LASTEXITCODE) {throw 'Не удалось создать WSL2. Проверьте виртуализацию, обновите WSL и перезагрузитесь.'}
    Remove-Item -LiteralPath $tar
}
function Linux([string]$Action) {
    & wsl.exe -d $name -u root --cd $PSScriptRoot -- bash ./linux.sh $Action
    if ($LASTEXITCODE) {throw "Ошибка Ubuntu ($Action). Проверьте вывод, повторите START.cmd."}
}
if ($Install) {
    Linux prepare
    & wsl.exe -d $name -u root -- test -d /run/systemd/system
    if ($LASTEXITCODE) {
        & wsl.exe --terminate $name
        Start-Sleep 3
    }
}
# WSL shuts down idle distributions even when systemd has services.
& wsl.exe -d $name -u root -- pgrep -fx 'sleep infinity' | Out-Null
if ($LASTEXITCODE) {
    Start-Process wsl.exe -WindowStyle Hidden -ArgumentList "-d $name -u root -- sleep infinity"
}
if ($Install) {Linux install}
Linux start
try {
    Invoke-WebRequest 'http://127.0.0.1:8000' -UseBasicParsing -TimeoutSec 10 | Out-Null
} catch {throw 'Coolify запущен в Ubuntu, но недоступен из Windows. Проверьте порт 8000 и localhostForwarding в настройках WSL.'}
if ($Open) {
    Write-Host 'Coolify: создайте первый аккаунт администратора прямо сейчас. Сохраните пароль в менеджере паролей.'
    Start-Process 'http://127.0.0.1:8000'
}
