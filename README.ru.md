# WatchChat — плагин чата для Jellyfin

[🇬🇧 Read in English](README.md)

Встроенный общий чат для **Jellyfin 12** — прямо внутри веб-интерфейса и видеоплеера. Не нужны ни SyncPlay, ни плагины JS Injector / File Transformation, ни отдельный сервер чата.

- **GUID плагина:** `7c9e2b14-6a3f-4d28-9b1e-5f8a0c3d2e41`
- **Target ABI:** `12.0.0.0` (Jellyfin **12.x**, `.NET 10`)
- **Языки интерфейса:** русский и английский — определяются автоматически по языку интерфейса Jellyfin / настройке языка пользователя, с запасным вариантом по языку браузера.

## Возможности

- **Компактный полупрозрачный оверлей чата** поверх любой страницы и **поверх видеоплеера, включая полноэкранный режим**: по умолчанию `288×290` вместо большой непрозрачной панели, фон с лёгким размытием, строка ника скрыта для авторизованных в Jellyfin, панель стоит выше контролов плеера и не перекрывает центр кадра и субтитры.
- **Настройка вида прямо в шапке панели** (сохраняется в `localStorage` браузера):
  - **размер:** компактный (`288×290`) → мини (`236×184`) → обычный (`360×450`);
  - **прозрачность фона:** `60%` (полупрозрачное стекло) → `85%` (почти без подложки, видны только пузыри сообщений с тенью текста) → `30%` (плотнее для тёмных сцен);
  - **сторона экрана:** справа или слева.
- **Горячие клавиши:** `Shift+C` (физическая клавиша `C`/`С`, работает и в русской раскладке) открывает/сворачивает панель; `Esc` убирает фокус с ввода или закрывает панель; `Enter` отправляет сообщение, `Shift+Enter` — перенос строки. Пока вы печатаете в чате, горячие клавиши плеера (пробел, стрелки и т.д.) не срабатывают.
- **Кнопка в верхней панели Jellyfin** (MUI AppBar в Jellyfin 12 и старый `.headerRight`), плюс маленькая круглая плавающая кнопка (`36×36`) со счётчиком непрочитанных, которая скрывается, пока панель открыта. На самой странице чата лишние плавающие кнопки скрываются автоматически.
- **Ник берётся из профиля Jellyfin:** если пользователь вошёл в Jellyfin, ником становится его имя в Jellyfin, и подменить его через поле `nick` нельзя (сервер его перезаписывает). Гости (если разрешено настройкой) могут ввести свой ник.
- **Счётчик онлайна**, **индикатор «печатает…»** и **бейджи непрочитанных** (на кнопке-лаунчере и в верхней панели).
- **Общая сохраняемая история:** хранится в `<config>/data/watchchat/history.json` и загружается после перезапуска.
- **Инструменты администратора:** очистка истории чата у всех участников (только для админов) и настройки на странице чата.
- **Страница чата в Jellyfin:** добавляется в главное меню (`Чат` / `Chat`) и доступна через страницу плагина в дашборде; также есть **отдельная полноэкранная страница** `/WatchChat/`.

## Где открыть чат

| Где | URL / расположение |
| --- | --- |
| Оверлей в веб-интерфейсе Jellyfin | На любой странице (`Shift+C`, плавающая кнопка, иконка в шапке) |
| Страница чата и настроек | Главное меню → **Чат** / **Chat**, либо Панель управления → Плагины → WatchChat (`/web/#/configurationpage?name=WatchChat`) |
| Отдельная полноэкранная страница | `https://<ваш-jellyfin>/WatchChat/` |

## Установка

> **Требуется Jellyfin 12.0 или новее** (проверено на Jellyfin 12.4). Jellyfin 10.11 и старше **не поддерживается**.

### Способ А — через репозиторий плагинов Jellyfin (рекомендуется, с обновлениями)

1. Откройте **Панель управления → Плагины → Репозитории** (или **Управление репозиториями**).
2. Нажмите **Добавить** (или **+**) и укажите:
   - **Название:** `WatchChat`
   - **URL:**
     ```
     https://raw.githubusercontent.com/zqwy01/jellyfin-plugin-watchchat/main/manifest.json
     ```
3. Сохраните, откройте **Каталог** плагинов, найдите **WatchChat** и нажмите **Установить**.
4. **Перезапустите Jellyfin** (контейнер или службу), чтобы плагин загрузился.

Об обновлениях из `manifest.json` Jellyfin будет узнавать автоматически и сможет обновлять плагин из каталога.

### Способ Б — вручную из zip-архива релиза

1. Скачайте `watchchat-1.0.2.zip` со страницы [Releases](https://github.com/zqwy01/jellyfin-plugin-watchchat/releases).
2. Создайте папку плагина в конфиге Jellyfin и распакуйте архив туда так, чтобы `Jellyfin.Plugin.WatchChat.dll` и `meta.json` лежали **непосредственно** в `WatchChat_1.0.2.0/`:

   **Docker / Linux** (путь на хосте, где смонтирован том `/config` Jellyfin):
   ```bash
   mkdir -p /путь/к/jellyfin-config/plugins/WatchChat_1.0.2.0
   unzip watchchat-1.0.2.zip -d /путь/к/jellyfin-config/plugins/WatchChat_1.0.2.0
   chmod 644 /путь/к/jellyfin-config/plugins/WatchChat_1.0.2.0/*.dll
   docker restart jellyfin
   ```

   **Установка из пакета Linux** (конфиг в `/var/lib/jellyfin`):
   ```bash
   sudo mkdir -p /var/lib/jellyfin/plugins/WatchChat_1.0.2.0
   sudo unzip watchchat-1.0.2.zip -d /var/lib/jellyfin/plugins/WatchChat_1.0.2.0
   sudo chown -R jellyfin:jellyfin /var/lib/jellyfin/plugins/WatchChat_1.0.2.0
   sudo systemctl restart jellyfin
   ```

3. Проверьте установку: в **Панель управления → Плагины** должен появиться **WatchChat**, а `/WatchChat/health` отдаёт JSON с `"ok": true`.

## Настройки и безопасность

Настройки находятся на странице **Чат** (у администраторов под чатом отображается блок настроек) и в **Панель управления → Плагины → WatchChat** (стандартная страница конфигурации Jellyfin). Конфигурация хранится в `<config>/plugins/configurations/Jellyfin.Plugin.WatchChat.xml`.

| Настройка | По умолчанию | Описание |
| --- | --- | --- |
| `InjectIntoWebClient` | `true` | Вставляет `<script defer="defer" src="/WatchChat/script.js?v=1.0.2"></script>` в `jellyfin-web/index.html`, чтобы чат работал на всех страницах Jellyfin. Плагин проверяет наличие тега каждые 30 секунд (полезно после обновления самого Jellyfin). При выключении тег удаляется. |
| `RequireJellyfinAuth` | **`true`** | Когда включено, **читать сообщения (`poll`), отправлять их (`send`) и слать «печатает…» (`typing`) могут только вошедшие в профиль Jellyfin пользователи**. Анонимным возвращается HTTP `401` (`code: "auth_required"`), а клиент показывает аккуратную подсказку войти. Если выключено — гости с доступом к URL могут читать и писать под своими никами. |
| `MaxHistory` | `500` | Сколько сообщений хранить в памяти и на диске (`50`–`5000`). |

### ⚠️ Важно: безопасность при открытом доступе из интернета

- Эндпоинты контроллера помечены `[AllowAnonymous]`, чтобы чат мог работать для гостей, когда `RequireJellyfinAuth` выключен.
- **Оставляйте `RequireJellyfinAuth = true`** на любом сервере, доступном из интернета (сам вход в Jellyfin при этом по-прежнему защищён паролем Jellyfin).
- **Отключайте `RequireJellyfinAuth` только** в доверенной домашней сети/VPN **либо** когда внешний доступ к Jellyfin уже закрыт дополнительной авторизацией перед самим Jellyfin — например, PIN/паролем на обратном прокси (например `pin_auth` у NetBird), Basic Auth, Authelia и т.п. Иначе любой в интернете, узнавший адрес, сможет читать и писать в чат.

### Как проверяется вход и права

- Клиент в браузере передаёт ваш обычный токен сессии Jellyfin (`X-Emby-Token` / `Authorization: MediaBrowser Token="…"`) в запросах к `/WatchChat/*`. Сервер проверяет его через штатную схему Jellyfin `CustomAuthentication` — плагин не видит ваш пароль и не хранит токены.
- Ник всегда берётся из авторизованного аккаунта Jellyfin, если вы вошли. Передать чужой `nick` в теле запроса, чтобы выдать себя за другого пользователя, нельзя.
- Только администраторы (`IsInRole("Administrator")`) могут очищать историю и менять настройки (проверяется на сервере в `POST /WatchChat/clear` и `POST /WatchChat/settings`).

## Удаление и очистка

- **Только убрать кнопку/оверлей из интерфейса:** выключите `InjectIntoWebClient` (снимите галочку «Показывать кнопку чата в веб-интерфейсе Jellyfin») — тег `<script>` удалится из `index.html`. Отдельная страница `/WatchChat/` при этом продолжит работать.
- **Удалить плагин полностью:** удалите **WatchChat** через каталог плагинов Jellyfin (либо удалите папку `plugins/WatchChat_1.0.2.0` при остановленном Jellyfin). При удалении штатными средствами Jellyfin метод `OnUninstalling` убирает тег `<script>` из `index.html`. Перезапустите Jellyfin. При желании удалите `<config>/data/watchchat/`, чтобы удалить историю.
- Заметка: `jellyfin-web/index.html` в Docker лежит внутри контейнера — при пересоздании контейнера он сбрасывается сам, а при `InjectIntoWebClient=true` плагин снова добавит тег при старте.

## HTTP API (под `/WatchChat`)

| Метод | Путь | Описание |
| --- | --- | --- |
| `GET` | `/WatchChat/health` | `{ ok, online, plugin, version }` (доступно без входа) |
| `GET` | `/WatchChat/poll?cid=…&since=…&epoch=…&timeout=…` | Long-poll сообщений, онлайна, «печатает», текущего пользователя (`user`) и флага админа (`admin`). Без входа при `RequireJellyfinAuth=true` — `401` с `code: "auth_required"`. |
| `POST` | `/WatchChat/send` | JSON `{ cid, nick, text }` → `{ ok, error?, code?, message? }`. Для вошедших `nick` заменяется именем пользователя Jellyfin. Лимит: 15 сообщений за 10 секунд на пользователя/IP. |
| `POST` | `/WatchChat/typing` | JSON `{ cid, nick }` — индикатор «печатает» (TTL 6 с). |
| `POST` | `/WatchChat/clear` | Очистка истории (только админ). |
| `GET` / `POST` | `/WatchChat/settings` | Получить / сохранить настройки (`POST` — только админ). |
| `GET` | `/WatchChat/script.js` | JS-клиент (`Cache-Control: no-cache`). |

В ошибках есть машиночитаемый `code` (`auth_required`, `empty`, `rate_limited`, `bad_request`) и локализованный текст `error` (по заголовку `X-WatchChat-Lang` — `ru`/`en`, либо `Accept-Language`).

При ручном вызове API (например, через `curl`) передавайте токен Jellyfin в заголовке `Authorization: MediaBrowser Token="<token>"` (в Jellyfin 12 `CustomAuthentication` не принимает одиночный `X-Emby-Token` или `api_key` в query; веб-клиент плагина отправляет нужный заголовок сам).

## Сборка из исходников

Нужен **.NET 10 SDK** (локальные DLL Jellyfin не нужны — ссылки берутся из NuGet-пакетов `Jellyfin.Controller` и `Jellyfin.Model` `12.0.0`).

```bash
dotnet publish src/Jellyfin.Plugin.WatchChat.csproj -c Release -o ./publish
python3 scripts/build_package.py \
  --dll ./publish/Jellyfin.Plugin.WatchChat.dll \
  --version 1.0.2.0 \
  --out ./dist
```

На выходе получится `dist/watchchat-1.0.2.zip` с `Jellyfin.Plugin.WatchChat.dll` и `meta.json` в корне архива.

Релизы собираются автоматически через GitHub Actions (`.github/workflows/release.yml`): при пуше тега `v*` workflow собирает плагин, упаковывает zip, публикует GitHub Release и обновляет `manifest.json`.

## Структура проекта

- `src/ChatController.cs` — HTTP API и проверки авторизации/прав.
- `src/ChatStore.cs` — потокобезопасная история сообщений, long-poll, TTL «печатает», rate limit, сохранение на диск.
- `src/Plugin.cs`, `src/PluginConfiguration.cs`, `src/ServiceRegistrator.cs` — каркас плагина Jellyfin и регистрация DI.
- `src/WebIntegrationService.cs` — аккуратная встройка/удаление `<script>` в `index.html`.
- `src/Pages/configPage.html`, `src/Pages/standalone.html` — встроенные HTML-страницы.
- `src/Web/chat-client.js` — встроенный веб-клиент (оверлей, кнопка в шапке MUI, локализация RU/EN).
- `manifest.json` — манифест репозитория плагинов Jellyfin со ссылками на zip в GitHub Releases.

## Лицензия

[GPL-3.0](LICENSE)
