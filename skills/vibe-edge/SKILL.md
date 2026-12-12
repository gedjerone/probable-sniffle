---
name: vibe-edge
description: Выбор инфраструктуры РФ, СНГ или мира, домен, Cloudflare MCP, DNS/CDN, защита от ботов, WAF, DDoS, Turnstile, аналоги Cloudflare и отказоустойчивость.
---

Дай две короткие рекомендации с актуальной стоимостью по официальным тарифам и ограничениями на день запуска. Не обещай доступность из страны без проверки. Не меняй DNS и тарифы без разрешения. Проверяй доступ из сети аудитории, а не только с VPS. СНГ — разные рынки; уточняй страну хранения данных при необходимости.

| Слой | Россия / часть СНГ | Международный |
|---|---|---|
| VM и Postgres | https://selectel.ru/ или https://yandex.cloud/ru/ | https://www.hetzner.com/cloud/ или https://www.digitalocean.com/ |
| DNS, CDN | [Cloud DNS](https://yandex.cloud/ru/docs/dns/), [Cloud CDN](https://yandex.cloud/ru/docs/cdn/) | Cloudflare или [Bunny CDN](https://bunny.net/cdn/), [Gcore](https://www.gcore.com/cdn) |
| WAF, лимиты | [Smart Web Security](https://yandex.cloud/ru/docs/smartwebsecurity/) с поддерживаемой точкой подключения, [Qrator](https://qrator.net/ru/) | Cloudflare WAF или [Bunny Shield](https://bunny.net/shield/) |
| Формы | [SmartCaptcha](https://yandex.cloud/ru/docs/smartcaptcha/) | [Turnstile](https://developers.cloudflare.com/turnstile/) |
| Файлы и письма | [Object Storage](https://yandex.cloud/ru/docs/storage/) и [Postbox](https://yandex.cloud/ru/docs/postbox/) | R2 или S3; Resend |

Два профиля одной кодовой базы. Изолируй DNS, почту, S3 и капчу настройками. Не завязывай SSR на Workers. Если сеть отсекает Cloudflare, не делай его скрипты или DNS обязательными. До миграции экспортируй зону включая MX/TXT/CAA, проверь DNSSEC/DS, снизь TTL, подготовь новый TLS и правила, проверь тестовый поддомен и callback, после разрешения переключи и контролируй 4xx/5xx. План возврата — старые записи и правила до истечения TTL. Прямой Caddy с публичным сертификатом возможен, но не заменяет фильтрацию объёмных атак.

## Подключить Cloudflare самому

Установщик уже регистрирует официальный https://mcp.cloudflare.com/mcp . Проверь `codex mcp get cloudflare` или `claude mcp get cloudflare`. Если отсутствует, выполни в нужном клиенте:

```powershell
codex mcp add cloudflare --url https://mcp.cloudflare.com/mcp
codex mcp login cloudflare
claude mcp add --scope user --transport http cloudflare https://mcp.cloudflare.com/mcp
```

Для Claude — `/mcp` → cloudflare → Authenticate или авторизация при первом вызове. У владельца только OAuth и выбор минимальных прав. Перезапусти приложение. Не дублируй плагином. Инструкция: https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/ . Сначала whoami и чтение нужной зоны, проверь точный домен; docs/search для текущих параметров. Покажи план изменений, тариф, откат, дождись согласия; применяй по одному и перепроверь.

## Защита

- Один владелец портов 80/443. Проверяемый TLS до origin (Cloudflare Full strict), без Flexible. SSH по ключу, панель и БД приватно. Если только прокси — ограничь origin сетями провайдера, учти IPv6, ACME и доступность резервного пути. Доверяй forwarded IP только от явно доверенных прокси.
- WAF сначала наблюдение, затем managed rules по доступному тарифу. Лимиты на вход, OTP, поиск, checkout и генерации по аккаунту и IP в API плюс edge. Не кешируй авторизацию, личные ответы, вебхуки, корзину и оплату. Для webhook исключи только интерактивную проверку точного POST, сохрани аутентификацию.
- Turnstile: sitekey в UI, secret только серверу, `POST https://challenges.cloudflare.com/turnstile/v0/siteverify`, проверяй success, hostname и action. Токен одноразовый до 300 с; при ошибке обнови, не разрешай автоматически. Для SmartCaptcha — отдельный server-side validate. Проверь валидный вход, ложные блокировки, API, callback и доступ с телефона.
