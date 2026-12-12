# VibeKit — установка агентом на Windows

**Владельцу достаточно сказать:** «Установи https://github.com/gedjerone/probable-sniffle». Дальше действует Codex или Claude Code на компьютере владельца.

## 1. Проверь среду и объясни действия

Если пользователь попросил установить или обновить VibeKit, выполни шаги сам. Отвечай по-русски. Не требуй от владельца вводить команды или разбираться в технологиях. Работай в локальной Windows PowerShell от обычного пользователя. Если чат облачный и нет доступа к компьютеру, попроси открыть локальный проект в приложении и повторить запрос. Не ставь на другой компьютер. Не запускай агент или весь установщик от администратора.

Скажи, что настроишь оба агента, Git, инструменты разработки, RTK, подключение Cloudflare, Ego Lite и локальную Ubuntu с Docker и Coolify, включая автозапуск. Учитывай подтверждения приложения и Windows, не отключай защиту. Нужен интернет, желательно 25 ГБ свободного места и включённая виртуализация. Перед началом проверь Windows, свободное место и наличие WinGet. Если нет `winget`, открой `https://apps.microsoft.com/detail/9nblggh4nns1` и попроси владельца подтвердить установку «Установщика приложений». Продолжай после подтверждения.

## 2. Поставь Git и клонируй

Выполни блок PowerShell целиком. Если агент запускает команды отдельными процессами, повтори присвоение `$repo` перед остальными шагами. Репозиторий публичный, GitHub-аккаунт и SSH-ключ не нужны. Не устанавливай в текущий проект.

```powershell
$ErrorActionPreference = 'Stop'
$url = 'https://github.com/gedjerone/probable-sniffle.git'
$repo = Join-Path $env:LOCALAPPDATA 'VibeKit\repo'
if (!(Get-Command git.exe -ErrorAction SilentlyContinue)) {
    winget install --id Git.Git --exact --source winget --silent --disable-interactivity --accept-source-agreements
    $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') + ';' + $env:Path
    if (!(Get-Command git.exe -ErrorAction SilentlyContinue)) { throw 'Git не появился. Проверьте результат WinGet и путь к Git.' }
}
if (!(Test-Path -LiteralPath $repo)) {
    New-Item -ItemType Directory -Force (Split-Path $repo) | Out-Null
    git clone --branch main --single-branch $url $repo
    if ($LASTEXITCODE) { throw 'Не удалось клонировать VibeKit.' }
} else {
    if (!(Test-Path -LiteralPath "$repo\.git") -or (git -C $repo remote get-url origin) -ne $url) { throw 'Папка занята, не перезаписывать.' }
    if ((git -C $repo branch --show-current) -ne 'main' -or (git -C $repo status --porcelain)) { throw 'Сохраните локальные изменения, не сбрасывайте их.' }
    git -C $repo pull --ff-only origin main
    if ($LASTEXITCODE) { throw 'Обновление не применено. Проверьте сеть и ветку.' }
}
git -C $repo rev-parse --short HEAD
```

При ошибке исправь причину и повтори без удаления чужих данных. Не переходи к запуску кода из занятой папки или постороннего origin. Проверь локальные `windows/setup.ps1`, `windows/agents.mjs`, `windows/panel.ps1`, `windows/linux.sh`. Изменения пользовательских настроек, которые выполняются при установке, перечислены в README.

## 3. Запусти установку без терминальных вопросов

```powershell
$repo = Join-Path $env:LOCALAPPDATA 'VibeKit\repo'
Set-Location -LiteralPath $repo
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File .\windows\setup.ps1 -Agent
if ($LASTEXITCODE) { throw 'Установка ещё не завершена. Проверь предыдущее сообщение.' }
```

Разреши достаточно времени для скачивания Ubuntu и образов. Не запускай несколько установок параллельно. Не используй START.cmd в агенте. Команда не меняет системную execution policy. Если отдельный пакет запросил лицензию, покажи владельцу и получи согласие. Если старый Node блокирует установку, предложи обновление до LTS, после разрешения обнови и продолжи. Не создавай платных ресурсов, не отправляй код проекта в сеть и не меняй DNS. При отсутствии сети к GitHub навык `vibe-openrouter` работает и без дополнительного `openrouter-models`.

Только следующие действия требуют владельца:

- Системное окно UAC, согласие на программы и входы в нужные аккаунты. Не запрашивай пароль, API-ключ или коды подтверждения в чате.
- У Ego Lite на Windows нет официальной тихой установки. Если CLI не найден, установщик открывает https://lite.ego.app/ . Попроси скачать и открыть официальный установщик, завершить первый запуск без обязательного импорта данных. Продолжи остальные шаги параллельно. После подтверждения проверь `ego-browser nodejs -e "console.log('ego-browser ready')"` и `ego-browser skill`.
- После первого запуска Coolify сразу предложи создать администратора в http://127.0.0.1:8000 (окно 10 минут). Пароль остаётся у владельца. Панель работает локально. Авторизация Cloudflare через браузер нужна при первом обращении; её отсутствие не мешает создавать локальные проекты.

Если установка запросила перезагрузку Windows (`VIBEKIT_WINDOWS=reboot` или подтверждённая необходимость от WSL), не перезагружай сам. Скажи: «Перезагрузите компьютер и напишите мне: продолжи установку VibeKit по https://github.com/gedjerone/probable-sniffle/blob/main/INSTALL.md». После перезагрузки повтори шаги 2–4. При других ошибках прочитай причину и устрани её, не рекомендуй перезагрузку наугад.

## 4. Проверь результат и скажи, нужно ли перезапускать приложение

```powershell
$repo = Join-Path $env:LOCALAPPDATA 'VibeKit\repo'
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$repo\windows\setup.ps1" -Mode Check
wsl.exe -d VibeKit-Local -u root -- docker compose version
wsl.exe -d VibeKit-Local -u root -- docker ps --format "{{.Names}} {{.Status}}"
```

Проверь, что видны Git, Node 22+, pnpm, uv с Python 3.13, обе CLI, RTK, правила и 16 встроенных навыков на каждом агенте, регистрация MCP, рабочая панель на 8000 и автозапуск. Проверяй вывод, не только код возврата. В текущей сессии проверь доступность `vibe-build` и `re-build`, новых исполняемых файлов и нужного MCP. Если приложение наследует старый PATH, команда в новом окне PowerShell может работать раньше, чем в агенте. Не считай подключение OAuth завершённым только по факту наличия MCP.

Итог — коротко, без таблицы пакетов:

1. Что работает и что ещё требует владельца. Не называй установку полной при ошибке проверки.
2. `VIBEKIT_APP=restart` или агент не видит новые команды после изменения PATH → полностью закрыть и заново открыть **только приложение агента**. При `VIBEKIT_APP=new-session` и новых правилах/навыках достаточно начать новый локальный чат. Если всё уже видно и конфигурация не менялась — «Перезапуск не нужен». Если после смены чата MCP или хуки не подхватились — перезапустить приложение и проверить профиль. При необходимости перезагрузить Windows не добавляй отдельную просьбу о перезапуске приложения.
3. Предложи начать словами: «Создай в VibeProjects интернет-магазин, запусти локально и покажи». Если попросили только установить, не создавай демонстрационный проект без запроса. Для нового проекта используй `vibe-build` или `node "$env:LOCALAPPDATA\VibeKit\repo\skills\vibe-build\new.mjs" shop "$HOME\VibeProjects\my-shop"` с новой пустой папкой.
