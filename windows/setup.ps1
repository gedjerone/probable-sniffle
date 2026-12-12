param([ValidateSet("Install","Check","Remove","Skills")][string]$Mode="Install",[switch]$Agent)
$ErrorActionPreference="Stop"
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$root=Split-Path $PSScriptRoot
$local=Join-Path $env:LOCALAPPDATA 'VibeKit'
$startup=Join-Path ([Environment]::GetFolderPath('Startup')) 'VibeKit-Coolify.lnk'
$packages=[ordered]@{
    git='Git.Git'; node='OpenJS.NodeJS.LTS'; uv='astral-sh.uv'
    codex='OpenAI.Codex'; claude='Anthropic.ClaudeCode'; rtk='rtk-ai.rtk'
}
function Refresh-Path {
    $env:Path=[Environment]::GetEnvironmentVariable("Path","Machine")+';'+[Environment]::GetEnvironmentVariable("Path","User")+';'+$env:Path
}
function Get-ToolPaths {
    foreach ($tool in @($packages.Keys)+@('pnpm.cmd','ego-browser','wsl.exe')) {
        $cmd=Get-Command $tool -ErrorAction SilentlyContinue
        if ($cmd) { "$tool=$($cmd.Source)" }
    }
}
$beforePaths=@(Get-ToolPaths) -join ';'
Refresh-Path
function Test-Ego {
    if (!(Get-Command ego-browser -ErrorAction SilentlyContinue)) {
        Write-Warning 'Ego Lite: не найден. После первого запуска закройте и снова откройте приложения.'
        return
    }
    & ego-browser nodejs -e "console.log('ego-browser ready')"
    if ($LASTEXITCODE) {Write-Warning 'Завершите первый запуск Ego Lite.'; return}
    & ego-browser skill | Out-Null
    if ($LASTEXITCODE) {Write-Warning 'Проверьте версию Ego Lite.'}
}
function Run-Node([string]$Action) {
    & node "$root\windows\agents.mjs" $Action
    if ($LASTEXITCODE) {throw "Ошибка настройки агентов. Смотрите сообщение выше."}
}
if ($Mode -eq 'Check') {
    foreach ($tool in $packages.Keys) {
        if (Get-Command $tool -ErrorAction SilentlyContinue) { & $tool --version }
        else {Write-Warning "Не найден: $tool"}
    }
    if (Get-Command node -ErrorAction SilentlyContinue) {Run-Node check}
    Test-Ego
    if (Get-Command wsl.exe -ErrorAction SilentlyContinue) {wsl.exe -l -v}
    try { Invoke-WebRequest http://127.0.0.1:8000 -UseBasicParsing -TimeoutSec 4 | Out-Null; Write-Host "Порт панели отвечает" }
    catch {Write-Warning "Панель не ответила. Запустите COOLIFY.cmd."}
    Write-Host "Автозапуск: $(Test-Path $startup)"
    if (Get-Command pnpm.cmd -ErrorAction SilentlyContinue) { & pnpm.cmd --version } else {Write-Warning 'pnpm: не найден'}
    exit
}
if ($Mode -eq 'Remove') {
    Run-Node remove
    if (Test-Path $startup) {Remove-Item -LiteralPath $startup}
    Write-Host "Автозапуск отключён. Ubuntu, данные, программы и проекты сохранены."
    exit
}
if ($Mode -eq 'Skills') {Run-Node install; exit}
if (!$Agent) { Write-Host @'
VibeKit для Windows. Нужны интернет, виртуализация и около 25 ГБ свободного места.
Установим Git, Node, uv, Codex CLI, Claude Code, RTK и навыки для обеих программ.
Настроим Cloudflare MCP, Ubuntu WSL2, Docker и Coolify с автозапуском. Откроем загрузку Ego Lite.
Могут появиться запросы Windows на установку. Для продолжения введите 1.
'@
}
if (!$Agent -and (Read-Host 'Продолжить?') -ne '1') {exit}
if (!(Get-Command winget -ErrorAction SilentlyContinue)) {
    Start-Process 'https://apps.microsoft.com/detail/9nblggh4nns1'
    throw 'Установите «Установщик приложений» и снова откройте START.cmd.'
}
foreach ($tool in $packages.Keys) {
    if (!(Get-Command $tool -ErrorAction SilentlyContinue)) {
        $options=@('install','--id',$packages[$tool],'-e','--source','winget','--accept-source-agreements')
        if ($Agent) { $options+=@('--silent','--disable-interactivity') }
        & winget @options
        Refresh-Path
        if (!(Get-Command $tool -ErrorAction SilentlyContinue)) {
            Write-Warning "Не найден $tool. Перезапустите START.cmd после установки."
        }
    }
}
if (!(Get-Command node -ErrorAction SilentlyContinue) -or [int](& node -p 'process.versions.node.split(".")[0]') -lt 22) {
    throw 'Нужен Node.js LTS версии 22 или выше: https://nodejs.org/'
}
if (!(Get-Command git -ErrorAction SilentlyContinue)) {throw 'Нужен Git: https://git-scm.com/download/win'}
Run-Node install
if (!(Get-Command ego-browser -ErrorAction SilentlyContinue)) {
    Start-Process 'https://lite.ego.app/'
    Write-Host 'Скачайте Ego Lite для Windows и запустите установщик. Откройте браузер и завершите первый запуск.'
    if (!$Agent -and (Read-Host '1 — готово, Enter — проверю позже через CHECK.cmd') -eq '1') {
        Refresh-Path
        Test-Ego
    }
}
if (Get-Command uv -ErrorAction SilentlyContinue) {
    & uv python install 3.13
    if ($LASTEXITCODE) {Write-Warning 'Не установлен Python 3.13. Проверьте uv python list.'}
}
if (!(Get-Command pnpm -ErrorAction SilentlyContinue)) {
    & npm.cmd install --global pnpm@10
    Refresh-Path
    if ($LASTEXITCODE) {Write-Warning 'pnpm: повторите npm.cmd install -g pnpm@10'}
}
New-Item -ItemType Directory -Force "$local\bin","$HOME\VibeProjects" | Out-Null
Copy-Item "$PSScriptRoot\panel.ps1","$PSScriptRoot\linux.sh" "$local\bin" -Force
if (!$Agent -and (Read-Host 'Открыть страницы скачивания приложений? 1 — да, Enter — уже есть') -eq '1') {
    Start-Process 'https://developers.openai.com/codex/app/windows/'
    Start-Process 'https://claude.com/download'
}
$afterPaths=@(Get-ToolPaths) -join ';'
if ($beforePaths -ne $afterPaths) {
    Write-Host 'VIBEKIT_APP=restart — изменились пути программ. Полностью закройте и снова запустите приложение агента.'
} else {
    Write-Host 'VIBEKIT_APP=new-session — пути программ прежние. Начните новый чат; перезапуск нужен, только если навыки или MCP не появились.'
}
& "$local\bin\panel.ps1" -Install -Open
$shortcut=(New-Object -ComObject WScript.Shell).CreateShortcut($startup)
$shortcut.TargetPath="$PSHOME\powershell.exe"
$shortcut.Arguments="-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$local\bin\panel.ps1`""
$shortcut.Save()
Write-Host 'Для нового проекта дважды нажмите NEW.cmd. Инструкция: GUIDE.html'
