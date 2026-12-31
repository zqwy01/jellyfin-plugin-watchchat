# WatchChat ↔ E2EE-мессенджер мост (`watchchat-bridge`)

Двусторонний мост между общим чатом плагина **WatchChat** в Jellyfin и отдельной группой в self-hosted E2EE-мессенджере на движке [`self-hosted-chat`](https://github.com/zqwy01/self-hosted-chat). Сервер мессенджера (`chat-app`) и Jellyfin **не модифицируются и не перезапускаются**.

## Как это работает

- Мост запускает headless Chromium (`playwright-core`) с постоянным профилем на томе `/data/chrome-profile`.
- Внутри него выполняется официальный браузерный `Engine` мессенджера (`src/page.ts` → `dist/page.bundle.js`): аккаунт бота регистрируется штатно, ключи WebCrypto генерируются как **non-extractable** и хранятся только в IndexedDB профиля на диске.
- Чтобы не требовать от мессенджера изменения `ALLOWED_ORIGINS`, внутри контейнера поднимается локальный origin-прокси на `127.0.0.1:18991` (только loopback): он отдаёт страницу бота и проксирует `/api/*` и WebSocket в `MSGR_UPSTREAM` с `Origin: MSGR_ORIGIN`. Браузеры зрителей на мост не обращаются за сообщениями.
- Синхронизация полностью **серверная** (`src/supervisor.mjs`):
  - **Jellyfin → мессенджер:** мост делает long-poll `/WatchChat/poll?cid=watchchat-bridge-bot&bridge=1…` и отправляет в группу мессенджера текст `Ник: сообщение` от имени бота. Свои же инжектированные сообщения отслеживаются по ID, эхо-петель нет. Параметр `bridge=1` (поддерживается с WatchChat `1.2.0`, на старых версиях просто игнорируется) не накручивает счётчик «онлайн».
  - **Мессенджер → Jellyfin:** мост слушает события движка и периодически дочитывает историю группы (`collectMessages`), пересылая новые входящие расшифрованные сообщения в `POST /WatchChat/send` с реальным именем автора (≤24 символов) и текстом (≤1000 символов). Фотографии (`photo`) мост скачивает и расшифровывает, сохраняя их в Jellyfin как настоящие фото через `POST /WatchChat/send-image` (при недоступности загрузки — мягкий текстовый fallback); файлы и голосовые заменяются короткими плашками «… — смотрите в мессенджере», служебные события пропускаются. Есть защита от дублей и повторные попытки при `rate_limited`.
- Бот создаёт **новую** группу (имя по умолчанию `🎬 Jellyfin — Кинотеатр`), отправляет туда приветствие и выпускает **мульти-инвайт** (TTL 25 дней, автоматически продлевается за 5 дней до истечения, старые инвайты не отзываются).
- Новые участники принимаются автоматически (`acceptMember`) **только в этой группе моста**. Ключи смены идентичности (`keyChange`) никогда не принимаются молча — только логируются.
- Состояние (курсоры, наборы обработанных ID, `chatId`, данные инвайта, статистика) атомарно пишется в `/data/bridge-state.json` (`0600`), поэтому пересоздание контейнера сохраняет бота, группу, инвайт и историю без дублей.

## Быстрый старт

Нужен только Docker (собранный `dist/page.bundle.js` уже есть в репозитории). На сервере мессенджера регистрация для первого запуска должна быть в режиме `open` (`REGISTRATION_MODE=open`) — либо передайте `BOT_INVITE_CODE` / `BOT_SETUP_TOKEN` (один раз при самой первой регистрации бота; дальше аккаунт уже живёт в профиле Chromium).

1. Скопируйте `bridge/.env` под свой сервер (файл `.env` в git не коммитится):

   ```dotenv
   # Публичный URL мессенджера, который открывают зрители в браузере (из кнопки «Открыть в мессенджере» и в инвайте)
   PUBLIC_MSGR_URL=https://messenger.example.com
   # Локальный URL мессенджера (опционально, отдаётся как localGroupUrl в /bridge-info)
   PUBLIC_LOCAL_MSGR_URL=http://localhost:8990

   # Куда обращается сам мост внутри хоста (при network_mode: host)
   # Прокидываются через environment при необходимости — см. таблицу ниже

   # Папка на хосте для ключей и состояния бота (лучше указать абсолютный путь)
   BRIDGE_DATA_DIR_HOST=./data

   # Публичное имя бота и группы
   # BOT_NAME и GROUP_NAME задаются в docker-compose.yml (environment)
   ```

2. Соберите и запустите:

   ```bash
   cd bridge
   docker compose up -d --build
   docker logs -f watchchat-bridge
   ```

   Дождитесь строки `bridge bot ONLINE chatId=…` и статуса `healthy`:

   ```bash
   curl -s http://localhost:18992/bridge-info | python3 -m json.tool
   ```

3. Кнопка мессенджера в панели WatchChat (`1.2.0+`) подхватит ссылки автоматически:
   - по `/WatchChat/messenger` (если URL заданы админом в настройках плагина);
   - либо по `window.WC_MESSENGER`, если задан на странице;
   - либо напрямую с `GET http://<хост-jellyfin>:18992/bridge-info` (на HTTP-страницах Jellyfin — CORS `*` включён).

   При открытии Jellyfin по **HTTPS** браузер заблокирует запрос к `http://…:18992` — в этом случае заполните `MessengerGroupUrl` и `MessengerInviteUrl` в настройках плагина (или задайте `window.WC_MESSENGER`).

> Если вы обновляете существующий мост, у которого `docker-compose.yml` раньше содержал `PUBLIC_MSGR_URL` прямо в файле — сохраните его в `bridge/.env`, чтобы не сменить домен в инвайтах.

## Переменные окружения

| Переменная | По умолчанию | Назначение |
| --- | --- | --- |
| `MSGR_UPSTREAM` | `http://localhost:8990` | Внутренний адрес мессенджера для прокси бота и API |
| `MSGR_ORIGIN` | origin `MSGR_UPSTREAM` | `Origin`, который мост передаёт серверу мессенджера |
| `PUBLIC_MSGR_URL` | `MSGR_ORIGIN` | Внешний базовый URL мессенджера для ссылок `groupUrl`/`inviteUrl` |
| `PUBLIC_LOCAL_MSGR_URL` | `MSGR_UPSTREAM` | Локальный базовый URL (`localGroupUrl` в `/bridge-info`) |
| `JF_BASE` | `http://127.0.0.1:8096` | Внутренний адрес Jellyfin |
| `JF_POLL_TIMEOUT_MS` | `25000` | Таймаут long-poll к Jellyfin |
| `BOT_NAME` | `🎬 Jellyfin` | Отображаемое имя бота в мессенджере |
| `GROUP_NAME` | `🎬 Jellyfin — Кинотеатр` | Имя создаваемой группы |
| `AUTO_ACCEPT_MEMBERS` | `1` | Автоприём новых участников (`acceptMember`) только в своей группе (`0` — выключить) |
| `BOT_INVITE_CODE` | — | Код приглашения сервера для первичной регистрации бота (если `REGISTRATION_MODE` не `open`) |
| `BOT_SETUP_TOKEN` | — | Setup-токен администратора для первичной регистрации бота (альтернатива `BOT_INVITE_CODE`) |
| `BRIDGE_PAGE_PORT` | `18991` | Порт loopback-only origin-прокси и страницы бота (`127.0.0.1`) |
| `BRIDGE_INFO_PORT` | `18992` | Порт публичного read-only сервиса (`/bridge-info`, `/health`, CORS `*`) |
| `INVITE_TTL_SEC` | `2160000` (25 дней) | Срок жизни создаваемого мульти-инвайта |
| `BRIDGE_DATA_DIR` | `/data` | Каталог данных внутри контейнера |
| `BRIDGE_DATA_DIR_HOST` | `./data` | Bind-mount каталога на хосте (задаётся в `.env`) |

## Порты и безопасность

- `127.0.0.1:18991` — внутренний сервер страницы бота и origin-прокси к мессенджеру. Слушает **только loopback** хоста (доступен с самого хоста, недоступен снаружи). Не публикуйте его наружу через reverse proxy: страница работает от имени бота.
- `0.0.0.0:18992` — **read-only** сервис без состояния: отдаёт только `GET /bridge-info` и `GET /health` (плюс preflight `OPTIONS`). Никаких секретов, токенов и ключей в ответах нет — только публичные ссылки на группу/инвайт, имя бота, статус и статистика. Если кнопка автообнаружения по сети не нужна, ограничьте порт `18992` файрволом или закройте кнопку настройкой `MessengerEnabled=false`.
- Ключи бота хранятся в каталоге `BRIDGE_DATA_DIR_HOST` (`chrome-profile/IndexedDB` и `bridge-state.json`). **Не теряйте и не копируйте этот каталог параллельно в два контейнера**: одновременный запуск двух экземпляров с одним профилем может привести к смене устройства (`device_retired`) или конфликту сессий.
- Мост никогда не пишет в SQL-базу мессенджера и не трогает другие группы бота.

## Полезные команды

```bash
# Логи и статус
docker logs --tail 100 -f watchchat-bridge
curl -s http://localhost:18992/health

# Перезапуск / пересоздание с новой сборкой (данные и ключи в /data сохраняются)
cd bridge
docker compose up -d --build
docker compose restart

# Получить текущую ссылку-приглашение и URL группы
curl -s http://localhost:18992/bridge-info | python3 -c "import sys,json; d=json.load(sys.stdin); print('group:', d['groupUrl']); print('invite:', d['inviteUrl']); print('expires:', d['inviteExpiresAt'])"

# Если нужно удалить из группы моста тестового пользователя или удалить своё тестовое сообщение у всех:
# задайте одноразово в окружении при запуске (выполняется только для этой группы):
#   BRIDGE_BOOT_CLEANUP='{"removeUserIds":["<userId>"],"deleteClientMsgIds":["<clientMsgId>"]}' docker compose up -d
# После успешной очистки уберите переменную и перезапустите контейнер обычным образом.

# Пересборка браузерного бандла бота после правок src/page.ts (требуется Node 24+ и checkout self-hosted-chat):
npm ci
SHC_SRC_DIR=/path/to/self-hosted-chat npm run build
```

## English quick reference

`watchchat-bridge` is a standalone Docker sidecar for the WatchChat Jellyfin plugin. It runs the official `self-hosted-chat` browser `Engine` in a persistent headless Chromium profile (`/data/chrome-profile`, non-extractable WebCrypto keys in IndexedDB) and bridges one new messenger group with Jellyfin WatchChat via `/WatchChat/poll` + `/WatchChat/send`. Viewers do not need messenger accounts to chat from Jellyfin. Prebuilt `dist/page.bundle.js` is committed, so `docker compose up -d --build` needs no Node toolchain. Set `PUBLIC_MSGR_URL` in `bridge/.env`, keep `/data` on a persistent host folder, and never expose the loopback port `18991` publicly. Port `18992` serves only read-only `/bridge-info` and `/health` with CORS `*`.
