using System;
using System.IO;
using System.Linq;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.Tasks;
using MediaBrowser.Common.Configuration;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.WatchChat;

public sealed class OkResponse
{
    [JsonPropertyName("ok")]
    public bool Ok { get; set; }
}

public sealed class ErrorResponseDto
{
    [JsonPropertyName("ok")]
    public bool Ok { get; set; }

    [JsonPropertyName("code")]
    public string Code { get; set; } = "error";

    [JsonPropertyName("error")]
    public string Error { get; set; } = string.Empty;
}

public sealed class HealthResponse
{
    [JsonPropertyName("ok")]
    public bool Ok { get; set; } = true;

    [JsonPropertyName("online")]
    public int Online { get; set; }

    [JsonPropertyName("plugin")]
    public string Plugin { get; set; } = "WatchChat";

    [JsonPropertyName("version")]
    public string Version { get; set; } = "";
}

public sealed class SettingsDto
{
    [JsonPropertyName("injectIntoWebClient")]
    public bool InjectIntoWebClient { get; set; } = true;

    [JsonPropertyName("maxHistory")]
    public int MaxHistory { get; set; } = 500;

    [JsonPropertyName("requireJellyfinAuth")]
    public bool RequireJellyfinAuth { get; set; } = true;

    [JsonPropertyName("isAdmin")]
    public bool IsAdmin { get; set; }

    [JsonPropertyName("messengerEnabled")]
    public bool MessengerEnabled { get; set; } = true;

    [JsonPropertyName("messengerGroupUrl")]
    public string MessengerGroupUrl { get; set; } = "";

    [JsonPropertyName("messengerInviteUrl")]
    public string MessengerInviteUrl { get; set; } = "";
}

public sealed class MessengerDto
{
    [JsonPropertyName("ok")]
    public bool Ok { get; set; } = true;

    [JsonPropertyName("enabled")]
    public bool Enabled { get; set; }

    [JsonPropertyName("groupUrl")]
    public string GroupUrl { get; set; } = "";

    [JsonPropertyName("inviteUrl")]
    public string InviteUrl { get; set; } = "";
}

[ApiController]
[Route("WatchChat")]
[AllowAnonymous]
public sealed class ChatController : ControllerBase
{
    private const string ScriptResource = "Jellyfin.Plugin.WatchChat.Web.chat-client.js";
    private const string StandaloneResource = "Jellyfin.Plugin.WatchChat.Pages.standalone.html";

    private static readonly Lazy<byte[]> ScriptBytes = new Lazy<byte[]>(() => LoadResource(ScriptResource));
    private static readonly Lazy<string> StandaloneHtml = new Lazy<string>(() =>
        Encoding.UTF8.GetString(LoadResource(StandaloneResource)));

    private readonly ChatStore _store;
    private readonly IApplicationPaths _appPaths;
    private readonly ILogger<ChatController> _logger;

    public ChatController(ChatStore store, IApplicationPaths appPaths, ILogger<ChatController> logger)
    {
        _store = store;
        _appPaths = appPaths;
        _logger = logger;
    }

    private static byte[] LoadResource(string name)
    {
        var asm = typeof(ChatController).Assembly;
        using Stream? stream = asm.GetManifestResourceStream(name);
        if (stream == null) throw new InvalidDataException("Embedded resource not found: " + name);
        using var ms = new MemoryStream();
        stream.CopyTo(ms);
        return ms.ToArray();
    }

    private string GetLang()
        => Strings.PickLang(Request.Headers["X-WatchChat-Lang"].FirstOrDefault(), Request.Headers["Accept-Language"].FirstOrDefault());

    private static bool RequireAuth => Plugin.Instance?.Configuration.RequireJellyfinAuth ?? true;

    [HttpGet("script.js")]
    public IActionResult GetScript()
    {
        Response.Headers["Cache-Control"] = "no-cache, must-revalidate";
        return File(ScriptBytes.Value, "text/javascript; charset=utf-8");
    }

    [HttpGet("")]
    public IActionResult GetStandalone()
    {
        Response.Headers["Cache-Control"] = "no-cache";
        return Content(StandaloneHtml.Value, "text/html; charset=utf-8");
    }

    [HttpGet("health")]
    public IActionResult GetHealth()
    {
        string version = typeof(Plugin).Assembly.GetName().Version?.ToString(3) ?? "0.0.0";
        return Ok(new HealthResponse { Online = _store.OnlineCount(), Version = version });
    }

    [HttpGet("messenger")]
    public IActionResult GetMessenger()
    {
        Response.Headers["Cache-Control"] = "no-store";
        var cfg = Plugin.Instance?.Configuration;
        string groupUrl = SanitizeHttpUrl(cfg?.MessengerGroupUrl);
        string inviteUrl = SanitizeHttpUrl(cfg?.MessengerInviteUrl);
        bool enabled = cfg?.MessengerEnabled ?? true;
        return Ok(new MessengerDto
        {
            Enabled = enabled,
            GroupUrl = groupUrl,
            InviteUrl = inviteUrl
        });
    }

    [HttpGet("poll")]
    public async Task<IActionResult> Poll(
        [FromQuery(Name = "cid")] string? cid,
        [FromQuery(Name = "since")] long? since,
        [FromQuery(Name = "epoch")] long? epoch,
        [FromQuery(Name = "timeout")] int timeout = 12000,
        [FromQuery(Name = "bridge")] int bridge = 0)
    {
        string lang = GetLang();
        var user = await GetUserInfoAsync().ConfigureAwait(false);
        if (RequireAuth && string.IsNullOrEmpty(user.Username))
        {
            return StatusCode(StatusCodes.Status401Unauthorized, new ErrorResponseDto
            {
                Ok = false,
                Code = "auth_required",
                Error = Strings.AuthRequired(lang)
            });
        }

        try
        {
            var result = await _store.PollAsync(cid, since, epoch, timeout, HttpContext.RequestAborted, bridge == 1).ConfigureAwait(false);
            result.User = user.Username;
            result.Admin = user.IsAdmin;
            return Ok(result);
        }
        catch (OperationCanceledException)
        {
            return new EmptyResult();
        }
    }

    [HttpPost("send")]
    public async Task<IActionResult> Send([FromBody] JsonElement body)
    {
        string lang = GetLang();
        if (body.ValueKind != JsonValueKind.Object)
        {
            return Ok(new SendResponseDto { Ok = false, Code = "bad_request", Error = Strings.BadRequest(lang) });
        }

        string cid = ChatStore.CleanCid(ReadString(body, "cid", "Cid", "CID"));
        string? nick = ReadString(body, "nick", "Nick");
        string? text = ReadString(body, "text", "Text");

        var user = await GetUserInfoAsync().ConfigureAwait(false);
        if (!string.IsNullOrEmpty(user.Username))
        {
            nick = user.Username;
        }

        if (RequireAuth && string.IsNullOrEmpty(user.Username))
        {
            return StatusCode(StatusCodes.Status401Unauthorized, new SendResponseDto
            {
                Ok = false,
                Code = "auth_required",
                Error = Strings.AuthRequired(lang)
            });
        }

        string remoteIp = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "local";
        string rateKey = remoteIp + "|" + (user.Username ?? nick ?? cid);
        var result = _store.Post(nick, text, rateKey, cid, lang);
        return Ok(result);
    }

    [HttpPost("send-image")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 6 * 1024 * 1024)]
    public async Task<IActionResult> SendImage()
    {
        string lang = GetLang();
        if (!Request.HasFormContentType)
        {
            return Ok(new SendResponseDto { Ok = false, Code = "bad_request", Error = Strings.BadRequest(lang) });
        }

        IFormCollection form = await Request.ReadFormAsync(HttpContext.RequestAborted).ConfigureAwait(false);
        string cid = ChatStore.CleanCid(form["cid"].FirstOrDefault());
        string? nick = form["nick"].FirstOrDefault();
        string? caption = form["text"].FirstOrDefault() ?? form["caption"].FirstOrDefault();
        IFormFile? file = form.Files.GetFile("file") ?? form.Files.FirstOrDefault();

        var user = await GetUserInfoAsync().ConfigureAwait(false);
        if (!string.IsNullOrEmpty(user.Username))
        {
            nick = user.Username;
        }

        if (RequireAuth && string.IsNullOrEmpty(user.Username))
        {
            return StatusCode(StatusCodes.Status401Unauthorized, new SendResponseDto
            {
                Ok = false,
                Code = "auth_required",
                Error = Strings.AuthRequired(lang)
            });
        }

        if (file == null || file.Length <= 0)
        {
            return Ok(new SendResponseDto { Ok = false, Code = "empty", Error = Strings.EmptyMessage(lang) });
        }
        if (file.Length > 5 * 1024 * 1024)
        {
            return Ok(new SendResponseDto { Ok = false, Code = "too_large", Error = Strings.ImageTooLarge(lang) });
        }

        byte[] bytes;
        using (var ms = new MemoryStream((int)Math.Min(file.Length, 5 * 1024 * 1024 + 1)))
        {
            await file.CopyToAsync(ms, HttpContext.RequestAborted).ConfigureAwait(false);
            bytes = ms.ToArray();
        }

        string remoteIp = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "local";
        string rateKey = remoteIp + "|" + (user.Username ?? nick ?? cid);
        var result = _store.PostImage(nick, bytes, caption, rateKey, cid, lang);
        return Ok(result);
    }

    [HttpGet("media/{name}")]
    [ResponseCache(Duration = 31536000, Location = ResponseCacheLocation.Client)]
    public IActionResult GetMedia([FromRoute] string name)
    {
        string safe = Path.GetFileName(name ?? string.Empty);
        if (string.IsNullOrEmpty(safe) || safe != name) return NotFound();
        string ext = Path.GetExtension(safe);
        if (!ChatStore.IsAllowedImageExt(ext)) return NotFound();

        string full = Path.GetFullPath(Path.Combine(_store.MediaDir, safe));
        string dir = Path.GetFullPath(_store.MediaDir);
        if (!full.StartsWith(dir, StringComparison.Ordinal)) return NotFound();
        if (!System.IO.File.Exists(full)) return NotFound();

        return PhysicalFile(full, ChatStore.MediaContentType(ext));
    }

    [HttpPost("typing")]
    public async Task<IActionResult> Typing([FromBody] JsonElement body)
    {
        string lang = GetLang();
        if (body.ValueKind != JsonValueKind.Object) return Ok(new OkResponse { Ok = false });
        string cid = ChatStore.CleanCid(ReadString(body, "cid", "Cid", "CID"));
        var user = await GetUserInfoAsync().ConfigureAwait(false);

        if (RequireAuth && string.IsNullOrEmpty(user.Username))
        {
            return StatusCode(StatusCodes.Status401Unauthorized, new ErrorResponseDto
            {
                Ok = false,
                Code = "auth_required",
                Error = Strings.AuthRequired(lang)
            });
        }

        string nick = !string.IsNullOrEmpty(user.Username)
            ? ChatStore.CleanNick(user.Username, Strings.DefaultGuestNick(lang))
            : ChatStore.CleanNick(ReadString(body, "nick", "Nick"), Strings.DefaultGuestNick(lang));

        _store.SetTyping(cid, nick, lang);
        return Ok(new OkResponse { Ok = true });
    }

    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings()
    {
        var user = await GetUserInfoAsync().ConfigureAwait(false);
        if (!user.IsAdmin)
        {
            return Ok(new SettingsDto { IsAdmin = false });
        }
        return Ok(BuildSettingsDto(true));
    }

    [HttpPost("settings")]
    public async Task<IActionResult> SaveSettings([FromBody] JsonElement body)
    {
        var user = await GetUserInfoAsync().ConfigureAwait(false);
        if (!user.IsAdmin) return StatusCode(StatusCodes.Status403Forbidden, new OkResponse { Ok = false });
        if (Plugin.Instance == null || body.ValueKind != JsonValueKind.Object)
        {
            return Ok(new OkResponse { Ok = false });
        }

        var cfg = Plugin.Instance.Configuration;
        if (TryGetBool(body, out bool inject, "injectIntoWebClient", "InjectIntoWebClient")) cfg.InjectIntoWebClient = inject;
        if (TryGetBool(body, out bool reqAuth, "requireJellyfinAuth", "RequireJellyfinAuth")) cfg.RequireJellyfinAuth = reqAuth;
        if (body.TryGetProperty("maxHistory", out JsonElement mh) && mh.ValueKind == JsonValueKind.Number && mh.TryGetInt32(out int mhVal))
        {
            cfg.MaxHistory = Math.Clamp(mhVal, 50, 5000);
        }
        else if (body.TryGetProperty("MaxHistory", out JsonElement mh2) && mh2.ValueKind == JsonValueKind.Number && mh2.TryGetInt32(out int mhVal2))
        {
            cfg.MaxHistory = Math.Clamp(mhVal2, 50, 5000);
        }

        if (TryGetBool(body, out bool msgrEnabled, "messengerEnabled", "MessengerEnabled")) cfg.MessengerEnabled = msgrEnabled;
        string? msgrGroup = ReadString(body, "messengerGroupUrl", "MessengerGroupUrl");
        if (msgrGroup != null) cfg.MessengerGroupUrl = SanitizeHttpUrl(msgrGroup);
        string? msgrInvite = ReadString(body, "messengerInviteUrl", "MessengerInviteUrl");
        if (msgrInvite != null) cfg.MessengerInviteUrl = SanitizeHttpUrl(msgrInvite);

        Plugin.Instance.UpdateConfiguration(cfg);
        try
        {
            WebIntegrationService.EnsureInjected(_appPaths, _logger);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "WatchChat: failed to apply web injection setting");
        }

        return Ok(BuildSettingsDto(true));
    }

    [HttpPost("clear")]
    public async Task<IActionResult> ClearHistory()
    {
        var user = await GetUserInfoAsync().ConfigureAwait(false);
        if (!user.IsAdmin) return StatusCode(StatusCodes.Status403Forbidden, new OkResponse { Ok = false });
        _store.ClearHistory();
        return Ok(new OkResponse { Ok = true });
    }

    private static SettingsDto BuildSettingsDto(bool isAdmin)
    {
        var cfg = Plugin.Instance?.Configuration;
        return new SettingsDto
        {
            InjectIntoWebClient = cfg?.InjectIntoWebClient ?? true,
            MaxHistory = cfg?.MaxHistory ?? 500,
            RequireJellyfinAuth = cfg?.RequireJellyfinAuth ?? true,
            IsAdmin = isAdmin,
            MessengerEnabled = cfg?.MessengerEnabled ?? true,
            MessengerGroupUrl = SanitizeHttpUrl(cfg?.MessengerGroupUrl),
            MessengerInviteUrl = SanitizeHttpUrl(cfg?.MessengerInviteUrl)
        };
    }

    private static string SanitizeHttpUrl(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "";
        string s = raw.Trim();
        if (s.Length > 2048) return "";
        if (s.IndexOfAny(new[] { ' ', '\t', '\r', '\n' }) >= 0) return "";
        if (!s.StartsWith("https://", StringComparison.OrdinalIgnoreCase) && !s.StartsWith("http://", StringComparison.OrdinalIgnoreCase)) return "";
        if (!Uri.TryCreate(s, UriKind.Absolute, out Uri? uri)) return "";
        if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps) return "";
        return s;
    }

    private static bool TryGetBool(JsonElement obj, out bool value, params string[] names)
    {
        foreach (string n in names)
        {
            if (obj.TryGetProperty(n, out JsonElement el) &&
                (el.ValueKind == JsonValueKind.True || el.ValueKind == JsonValueKind.False))
            {
                value = el.GetBoolean();
                return true;
            }
        }
        value = false;
        return false;
    }

    private static string? ReadString(JsonElement obj, params string[] names)
    {
        foreach (string n in names)
        {
            if (obj.TryGetProperty(n, out JsonElement el) && el.ValueKind == JsonValueKind.String)
            {
                return el.GetString();
            }
        }
        return null;
    }

    private sealed class UserInfo
    {
        public string? Username { get; set; }
        public bool IsAdmin { get; set; }
    }

    private async Task<UserInfo> GetUserInfoAsync()
    {
        if (HttpContext.Items.TryGetValue("WatchChat.UserInfo", out object? cached) && cached is UserInfo cachedInfo)
        {
            return cachedInfo;
        }

        var info = new UserInfo();
        try
        {
            var auth = await HttpContext.AuthenticateAsync("CustomAuthentication").ConfigureAwait(false);
            if (auth.Succeeded && auth.Principal?.Identity?.IsAuthenticated == true)
            {
                string? name = auth.Principal.FindFirst(ClaimTypes.Name)?.Value ?? auth.Principal.Identity.Name;
                if (!string.IsNullOrWhiteSpace(name)) info.Username = name.Trim();
                string? role = auth.Principal.FindFirst(ClaimTypes.Role)?.Value;
                info.IsAdmin = string.Equals(role, "Administrator", StringComparison.OrdinalIgnoreCase)
                    || auth.Principal.IsInRole("Administrator");
            }
        }
        catch (Exception ex)
        {
            _logger.LogDebug(ex, "WatchChat: optional token authentication failed");
        }

        HttpContext.Items["WatchChat.UserInfo"] = info;
        return info;
    }
}
