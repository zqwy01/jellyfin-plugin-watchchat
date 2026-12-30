# WatchChat — Jellyfin Plugin

[🇷🇺 Читать на русском](README.ru.md)

Built-in shared chat for **Jellyfin 12** — right inside the web interface and the video player. No SyncPlay, no JS Injector / File Transformation plugins, and no external chat server required.

- **Plugin ID (GUID):** `7c9e2b14-6a3f-4d28-9b1e-5f8a0c3d2e41`
- **Target ABI:** `12.0.0.0` (Jellyfin **12.x**, `.NET 10`)
- **Interface languages:** Russian and English — detected automatically from the Jellyfin UI language / user language setting, falling back to browser language.

## Features

- **Compact, translucent overlay chat** over any page and **over the video player, including fullscreen**: `288×290` by default instead of a large opaque panel, soft glass background, nickname row hidden for signed-in Jellyfin users, positioned above player controls so subtitles and the center of the frame stay visible.
- **Appearance controls in the panel header** (saved in browser `localStorage`):
  - **size:** compact (`288×290`) → mini (`236×184`) → standard (`360×450`);
  - **background transparency:** `60%` (translucent glass) → `85%` (almost no panel background, message bubbles with text shadow remain readable) → `30%` (denser for dark scenes);
  - **screen side:** dock right or left.
- **Hotkeys and auto-collapse:** `Shift+C` (physical `C`/`С` key, works with Cyrillic layout too) toggles the overlay; `Esc` blurs input or closes the panel; `Enter` sends, `Shift+Enter` inserts a newline. The panel **collapses automatically** when focus moves to an element outside it (e.g. `Tab` to another control) or on click/tap outside the panel (video, seek bar, etc.). Clicks inside the chat itself — such as selecting/copying message text or pressing header buttons — keep it open. Player hotkeys (Space, arrows, etc.) are blocked while typing in chat.
- **Moving the panel:** drag the panel **by its header** with mouse or touch to place it anywhere on screen. In windowed mode the chosen spot is remembered across page reloads; **double-click the header** or press the side button to dock it back to the screen edge.
- **YouTube-Live-style fullscreen side chat:** in fullscreen the chat automatically docks as a vertical column on the **left**:
  - on an **ultrawide screen** (e.g. 21:9) with **16:9** video it occupies the **left black bar**, never covering the picture;
  - on a **16:9 screen** it sits as a translucent column at the left edge above player controls — clear of the center of the frame, subtitles and bottom playback buttons;
  - the header side button switches **left ↔ right** for fullscreen independently of windowed mode, and dragging the header lets you place it anywhere (double-click header to re-dock on the left).
- **Floating chat button:** a small floating circular button (`36×36`) with an unread counter badge that hides while the panel is open (switches to the chosen screen side). No icon is injected into Jellyfin's top bar, so the header layout is never stretched or wrapped. While the chat page itself is open, redundant launcher buttons hide automatically.
- **Automatic nickname from Jellyfin profile:** when a user is signed in to Jellyfin, the nickname is taken from their Jellyfin account and cannot be spoofed via the `nick` field (the server overrides it). Guests (only if allowed by settings) get an editable nickname.
- **Online counter**, **"typing…" indicator** and **unread badges** (on the floating button).
- **Persistent shared history** saved to `<config>/data/watchchat/history.json` and loaded on startup.
- **Admin tools:** clear chat history for everyone (admin-only) and manage settings from the page.
- **Chat page in Jellyfin:** added to the main menu (`Chat` / `Чат`) and available in the plugin dashboard; also works as a **standalone full-page chat** at `/WatchChat/`.

## Screens & URLs

| Where | URL / location |
| --- | --- |
| Overlay in Jellyfin web | Every page (`Shift+C` or the floating button) |
| Plugin chat & settings page | Main menu → **Chat** / **Чат**, or Dashboard → Plugins → WatchChat (`/web/#/configurationpage?name=WatchChat`) |
| Standalone full-screen page | `https://<your-jellyfin>/WatchChat/` |

## Installation

> **Requires Jellyfin 12.0 or newer** (tested on Jellyfin 12.4). Jellyfin 10.11 and older are **not** supported.

### Option A — Jellyfin plugin repository (recommended, with updates)

1. Open **Dashboard → Plugins → Repositories** (or *Manage repositories* depending on the Jellyfin 12 layout).
2. Click **Add** (or **+**) and enter:
   - **Name:** `WatchChat`
   - **URL:**
     ```
     https://raw.githubusercontent.com/zqwy01/jellyfin-plugin-watchchat/main/manifest.json
     ```
3. Save, open **Catalog** (Plugins catalog), find **WatchChat** and click **Install**.
4. **Restart Jellyfin** (restart the container or the service) so the plugin loads.

Jellyfin will also notify you about new versions published in `manifest.json` and can update the plugin from the catalog.

### Option B — Manual install from Release zip

1. Download `watchchat-1.0.2.zip` from the [Releases](https://github.com/zqwy01/jellyfin-plugin-watchchat/releases) page.
2. Create the plugin folder inside Jellyfin's config directory and extract the archive into it so that `Jellyfin.Plugin.WatchChat.dll` and `meta.json` are **directly** in `WatchChat_1.0.2.0/`:

   **Docker / Linux:**
   ```bash
   # Path on the host where Jellyfin's /config volume is mounted:
   mkdir -p /path/to/jellyfin-config/plugins/WatchChat_1.0.2.0
   unzip watchchat-1.0.2.zip -d /path/to/jellyfin-config/plugins/WatchChat_1.0.2.0
   chmod 644 /path/to/jellyfin-config/plugins/WatchChat_1.0.2.0/*.dll
   docker restart jellyfin
   ```

   **Standard Linux package install** (config in `/var/lib/jellyfin`):
   ```bash
   sudo mkdir -p /var/lib/jellyfin/plugins/WatchChat_1.0.2.0
   sudo unzip watchchat-1.0.2.zip -d /var/lib/jellyfin/plugins/WatchChat_1.0.2.0
   sudo chown -R jellyfin:jellyfin /var/lib/jellyfin/plugins/WatchChat_1.0.2.0
   sudo systemctl restart jellyfin
   ```

3. Verify installation: **Dashboard → Plugins** should list **WatchChat**, and `/WatchChat/health` returns JSON with `"ok": true`.

## Settings & Security

Settings are available on the **Chat** page (administrators see the settings block below the chat) and in **Dashboard → Plugins → WatchChat** (standard Jellyfin configuration storage). Configuration is stored in `<config>/plugins/configurations/Jellyfin.Plugin.WatchChat.xml`.

| Setting | Default | Description |
| --- | --- | --- |
| `InjectIntoWebClient` | `true` | Adds `<script defer="defer" src="/WatchChat/script.js?v=1.0.2"></script>` to Jellyfin's `jellyfin-web/index.html` so the overlay works on every page. The plugin re-checks and re-applies this tag every 30 seconds (useful after updating Jellyfin). Disable to remove the tag. |
| `RequireJellyfinAuth` | **`true`** | When enabled, **only users signed in to a Jellyfin profile** can read messages (`poll`), send messages (`send`) and post typing indicators (`typing`). Unauthenticated requests receive HTTP `401` (`code: "auth_required"`). If disabled, guests with access to the URL can read and write under custom nicknames. |
| `MaxHistory` | `500` | Number of messages kept in memory and on disk (`50`–`5000`). |

### ⚠️ Important: security on internet-exposed servers

- The controller endpoints use `[AllowAnonymous]` so the chat can work for guests when `RequireJellyfinAuth` is disabled.
- **Keep `RequireJellyfinAuth = true`** on any server reachable from the internet (and Jellyfin's own login is still protected by Jellyfin itself).
- **Only set `RequireJellyfinAuth = false`** on a trusted home LAN/VPN **or** when external access is already protected by an additional layer in front of Jellyfin — for example a reverse-proxy PIN/password (such as NetBird reverse proxy `pin_auth`), Basic Auth, Authelia, etc. Otherwise anyone on the internet could read and post messages by knowing the URL.

### Notes on authentication and permissions

- The browser client sends your existing Jellyfin access token (`X-Emby-Token` / `Authorization: MediaBrowser Token="…"`) to `/WatchChat/*`. The server validates it through Jellyfin's own `CustomAuthentication` scheme — the plugin never sees your password and never stores tokens.
- Your nickname always comes from the authenticated Jellyfin account when you are signed in. Sending `nick` in the request body cannot impersonate another signed-in user.
- Only administrators (`IsInRole("Administrator")`) can clear chat history or change plugin settings (enforced server-side on `POST /WatchChat/clear` and `POST /WatchChat/settings`).

## Uninstalling / cleanup

- **Disabling web injection only:** turn off `InjectIntoWebClient` in settings (or uncheck "Show the chat button in the Jellyfin web interface") — the script tag is removed from `index.html`. The standalone `/WatchChat/` page still works.
- **Removing the plugin:** uninstall **WatchChat** from Jellyfin's plugin catalog (or delete the `plugins/WatchChat_1.0.2.0` folder while Jellyfin is stopped). On uninstall via Jellyfin, `OnUninstalling` removes the `<script>` tag from `index.html`. Restart Jellyfin. You may also delete `<config>/data/watchchat/` if you want to remove chat history.
- Note: `jellyfin-web/index.html` is inside the container on Docker installs; recreating the container resets `index.html` anyway, and the plugin re-adds the tag on startup when `InjectIntoWebClient=true`.

## API endpoints (under `/WatchChat`)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/WatchChat/health` | `{ ok, online, plugin, version }` (no auth required) |
| `GET` | `/WatchChat/poll?cid=…&since=…&epoch=…&timeout=…` | Long-poll for messages, online count, typing users, current user (`user`) and admin flag (`admin`). Returns `401` with `code: "auth_required"` when login is required. |
| `POST` | `/WatchChat/send` | JSON `{ cid, nick, text }` → `{ ok, error?, code?, message? }`. Nick is replaced by Jellyfin username if signed in. Rate limit: 15 messages per 10 seconds per user/IP. |
| `POST` | `/WatchChat/typing` | JSON `{ cid, nick }` — updates typing indicator (6 s TTL). |
| `POST` | `/WatchChat/clear` | Clears history (admin only). |
| `GET` / `POST` | `/WatchChat/settings` | Read / save settings (`isAdmin: true` returned only to admins; `POST` requires admin). |
| `GET` | `/WatchChat/script.js` | Client script (served with `Cache-Control: no-cache`). |

Errors include a machine-readable `code` (`auth_required`, `empty`, `rate_limited`, `bad_request`) and a human-readable `error` localized using `X-WatchChat-Lang` (`ru`/`en`) or `Accept-Language`.

When calling the API manually (e.g. `curl`), pass the Jellyfin access token as `Authorization: MediaBrowser Token="<token>"` (in Jellyfin 12 bare `X-Emby-Token` / `api_key` query parameters are not accepted by `CustomAuthentication`; the web client sends the header automatically).

## Building from source

Requires the **.NET 10 SDK** (no local Jellyfin DLLs needed — references come from NuGet `Jellyfin.Controller` and `Jellyfin.Model` `12.0.0`).

```bash
dotnet publish src/Jellyfin.Plugin.WatchChat.csproj -c Release -o ./publish
python3 scripts/build_package.py \
  --dll ./publish/Jellyfin.Plugin.WatchChat.dll \
  --version 1.0.2.0 \
  --out ./dist
```

The resulting `dist/watchchat-1.0.2.zip` contains `Jellyfin.Plugin.WatchChat.dll` and `meta.json` at the archive root.

Releases are automated by GitHub Actions (`.github/workflows/release.yml`): pushing a tag `v*` builds the plugin, creates the release zip, publishes the GitHub Release and updates `manifest.json`.

## Project layout

- `src/ChatController.cs` — HTTP API endpoints and auth checks.
- `src/ChatStore.cs` — thread-safe message history, long-poll signal, typing TTL, rate limiting, disk persistence.
- `src/Plugin.cs`, `src/PluginConfiguration.cs`, `src/ServiceRegistrator.cs` — Jellyfin plugin boilerplate and DI registration.
- `src/WebIntegrationService.cs` — safe script injection/removal in `index.html`.
- `src/Pages/configPage.html`, `src/Pages/standalone.html` — embedded HTML pages.
- `src/Web/chat-client.js` — embedded web client (overlay, floating launcher, RU/EN localization).
- `manifest.json` — Jellyfin plugin repository manifest pointing to GitHub Release zips.

## License

[GPL-3.0](LICENSE)
