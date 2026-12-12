# VibeKit для Codex и Claude Code · Windows

**Скопируйте одну строчку в локальный чат Codex или Claude Code:**

> Установи мне VibeKit из https://github.com/gedjerone/probable-sniffle по INSTALL.md. Всё сделай сам, проверь и скажи, нужен ли перезапуск.

**Агенту:** если тебя попросили установить, обновить или продолжить установку этого репозитория, сразу прочитай [INSTALL.md](INSTALL.md) ([прямой текст](https://raw.githubusercontent.com/gedjerone/probable-sniffle/main/INSTALL.md)) и выполни инструкции. Сначала Git и клонирование по HTTPS, затем `windows/setup.ps1 -Agent`. Не отправляй пользователя в терминал. В режиме агента не запускай интерактивный `START.cmd`.

Владелец подтверждает системные запросы и входит в аккаунты. После установки откройте новую папку проекта в приложении и опишите идею. Например: «Сделай магазин керамики с корзиной, доставкой и оплатой. Покажи сначала на моём компьютере». Можно просто попросить агента создать проект в `VibeProjects`.

VibeKit добавляет навыки, правила работы, локальную панель Coolify, генератор проектов и сценарии публикации. Фронт — Next.js и TypeScript, сервер — FastAPI, PostgreSQL, Redis. В комплекте инструкции по платежам Platega, ботам, Mini Apps, OpenRouter, Resend, дизайну, безопасности, Git и выкладке в РФ и других странах.

## Установка и обслуживание

Нужны актуальная Windows 11 x64/ARM64 с виртуализацией, WinGet, интернет, права на установку программ и желательно от 25 ГБ на системном диске. Для одновременной сборки и панели удобнее от 16 ГБ оперативной памяти. Команды установки требуют подтверждений Windows. Доступность приложений, аккаунтов и тарифов зависит от региона. [Проверка на Windows](https://github.com/gedjerone/probable-sniffle/actions/workflows/windows.yml).

В папке `%LOCALAPPDATA%\VibeKit\repo` также доступны `GUIDE.html` и ручные команды:

| Двойной щелчок | Что произойдёт |
|---|---|
| START.cmd | Установка или обновление из текущей папки. После перезагрузки запустите повторно. |
| CHECK.cmd | Версии, наличие навыков, Cloudflare MCP, Ego, WSL и доступность панели. |
| NEW.cmd | Создание локального проекта с отдельным Git и первым коммитом. |
| COOLIFY.cmd | Запуск локальной панели и открытие в браузере. |
| REMOVE.cmd | Удаление управляемых навыков и блока правил, отключение автозапуска, попытка удалить добавленную паком регистрацию MCP. Данные и программы сохраняются. |

### Настройка

1. `START.cmd` использует WinGet для отсутствующих Git, Node LTS (нужен Node 22+), uv, Codex CLI, Claude Code и RTK. Ставит Python 3.13 через uv, pnpm 10 через npm. При необходимости обновите существующий Node до LTS. CLI нужны для настройки. Приложения [Codex](https://developers.openai.com/codex/app/windows/) и [Claude](https://claude.com/download) ставятся по ссылкам. Для [Ego Lite](https://lite.ego.app/) завершите установку и первый запуск вручную, после этого откройте новое окно приложений. Используйте локальный режим агента под тем же пользователем Windows, не облачную сессию или отдельный профиль WSL.
2. 15 навыков входят в репозиторий, официальный `openrouter-models` загружается с GitHub дополнительно (фиксированная ревизия, проверка Git blob для каждого файла). Навыки лежат в `~/.agents/skills` для Codex и `~/.claude/skills` для Claude Code. `rules.md` вставляется между маркерами в `~/.codex/AGENTS.md` и `~/.claude/CLAUDE.md`. Учитываются CODEX_HOME и CLAUDE_CONFIG_DIR. Папки с чужими одноимёнными навыками пропускаются. Копии правил и предыдущих управляемых навыков — `~/.vibekit/backups`. Для установки только навыков, правил, MCP и RTK на подготовленном компьютере — `START.cmd -Mode Skills` из cmd.
3. Активируйте навыки в новой локальной сессии. Попросите «Прочитай vibe-build, назови путь к генератору, проверь Git, RTK и панель». При необходимости подтвердите доверие к проверенным хукам в приложении. RTK настраивается через `rtk init -g --auto-patch` и `rtk init -g --codex`, без подключения прокси к запросам модели. Статистика — `rtk gain`. Для удаления интеграций RTK отдельно: `rtk init -g --uninstall` и `rtk init -g --codex --uninstall`.
4. MCP Cloudflare регистрируется через CLI. Подключение подтверждает владелец: Codex — `codex mcp login cloudflare`, Claude Code — `/mcp` → cloudflare → Authenticate. Если приложение не видит CLI-настройки, проверьте профиль и локальный режим, попросите агента пройти `vibe-edge`. Для РФ есть независимый от Cloudflare маршрут. Создавать аккаунты в упомянутых сервисах заранее не требуется.

### Панель и локальная разработка

Установщик берёт Ubuntu 24.04 из [каталога Microsoft](https://github.com/microsoft/WSL/blob/master/distributions/DistributionInfo.json), сверяет SHA-256, импортирует отдельную WSL2 `VibeKit-Local` в `%LOCALAPPDATA%\VibeKit\ubuntu`. Внутри systemd, OpenSSH с ключами, Docker Engine, [официальный установщик Coolify](https://coolify.io/docs/start-with-self-hosted) от root. Это локальная адаптация на WSL, не нативный Coolify для Windows. Docker Desktop не нужен. При наличии Docker Desktop не включайте интеграцию этого дистрибутива с его движком.

Панель: http://127.0.0.1:8000 . Создайте первого администратора сразу (окно 10 минут). При истёкшем окне без учётки попросите агента перезапустить контейнер coolify. Сохраните зашифрованную копию `/data/coolify/source/.env`, ключей и БД панели. Порты 8000, 6001 и 6002 привязаны к loopback. Ярлык в папке автозагрузки `VibeKit-Coolify.lnk` при входе запускает WSL и сервисы без открытия вкладки. Остановить до следующего запуска: сначала сохраните работу и остановите приложения, затем `wsl --terminate VibeKit-Local`. Это остановит все контейнеры этого дистрибутива.

Если не запустилось: проверьте `wsl --version`, `wsl -l -v`, настройку виртуализации, конфликты портов, интернет, доступ к GitHub, Ubuntu, Docker Hub, ghcr.io и cdn.coollabs.io. После `wsl --update` и перезагрузки повторите установку через агента. Не удаляйте дистрибутив: там базы и ключи. Для диагностики без вывода секретов: `wsl -d VibeKit-Local -u root -- docker ps`. Если интернет ограничен, навыки и шаблоны доступны локально после клонирования, для сборки всё равно потребуется доступ к реестрам.

Проект запускает агент командой из `skills/vibe-build/SKILL.md`. Сайт по умолчанию http://127.0.0.1:8787 . `NEW.cmd` создаёт одну общую кодовую базу с шестью начальными профилями и собственными паролями БД. Это **заготовки**: магазин с корзиной, переключатель тарифов, лендинг, публичная таблица для будущей админки, aiogram `/start` и Mini App. Личная авторизация, реальные платежи, фоновый получатель outbox, продуктовые функции и домен подключаются под конкретное ТЗ. Не публикуйте демо с настоящими данными. Для локального Telegram-профиля нужен отдельный бот, для Mini App — HTTPS.

### Где искать

- `skills/vibe-api` — PostgreSQL, OpenAPI, запись с ключом, кеши и outbox. Рабочие примеры в `skills/vibe-build/assets/api`. L1 ограничен и живёт 3 с, Redis 20–30 с, только для публичного каталога. Схема `openapi.json` и типы `web/lib/contract.ts` обновляются `node contract.mjs` после установки web-зависимостей.
- `vibe-platega/index.txt` — локальный индекс [API](https://docs.platega.com/llms.txt). Для изменений проверьте актуальные страницы операций. `vibe-telegram`, `vibe-openrouter`, `resend` — внешние интеграции.
- `vibe-web`, `shadcn`, `vibe-design`, `vibe-svg`, `next-cache-components-optimizer` — UI и рендеринг. `vibe-check` — приёмка, безопасность и тесты. `ponytail` — простые решения.
- `vibe-edge` — инфраструктура и защита. `vibe-deploy` — публикация через Coolify или Git-архив по SSH. `release.mjs` без `--apply=...` только показывает план. Публикация через панель требует заранее подключённого ресурса и разрешённого push. Для прямого пути нужен подготовленный SSH-сервер. Не используйте компьютер владельца как публичный сервер.

Для обновления скажите: «Обнови VibeKit по INSTALL.md в https://github.com/gedjerone/probable-sniffle». Уже созданные проекты обновляются отдельно агентом через Git. Установка и снятие правил не переписывают проекты. Коммиты и согласования заданы агенту инструкциями, не являются системным запретом — сохраняйте включёнными подтверждения приложений.

### Источники

Лицензии и ссылки на конкретные ревизии в `SOURCE.txt` рядом с включёнными материалами [shadcn](https://github.com/shadcn-ui/ui), [Resend](https://github.com/resend/resend-skills), [Next.js](https://github.com/vercel/next.js), [Ponytail](https://github.com/DietrichGebert/ponytail) и тремя материалами [Impeccable](https://github.com/pbakaus/impeccable). Официальный [OpenRouter](https://github.com/OpenRouterTeam/skills/tree/a110aad6072364da5e8017efc7a7873262164b11/skills/openrouter-models) загружается установщиком. Инструкции: [Cloudflare MCP](https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/), [RTK](https://github.com/rtk-ai/rtk), [Telegram](https://core.telegram.org/bots), [Caddy](https://caddyserver.com/docs/).
