$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
Write-Host @'
Что хотите создать?
  1  Интернет-магазин      2  Сервис с тарифами
  3  Лендинг               4  Админка
  5  Telegram-бот          6  Мини-приложение Telegram
'@
$choice=Read-Host 'Введите номер от 1 до 6'
if ($choice -notmatch '^[1-6]$') {throw 'Выберите один из шести вариантов.'}
$kind=@('shop','saas','landing','admin','bot','mini')[[int]$choice-1]
$folder=Join-Path "$HOME\VibeProjects" "$kind-$(Get-Date -Format yyyyMMdd-HHmmss)"
$generator=Join-Path (Split-Path $PSScriptRoot) 'skills\vibe-build\new.mjs'
& node $generator $kind $folder
if ($LASTEXITCODE) {throw 'Не удалось создать проект. Проверьте установку через CHECK.cmd.'}
Start-Process explorer.exe -ArgumentList "`"$folder`""
Write-Host @"
Папка создана: $folder
Выберите её через «Открыть папку» в Codex или Claude Code.
Напишите: «Используй VibeKit. Замени демо моим продуктом, запусти и покажи.
Моя идея: ...» — и добавьте, что хотите получить.
"@
