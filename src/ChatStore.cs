using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using MediaBrowser.Common.Configuration;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.WatchChat;

public sealed class ChatMessageDto
{
    [JsonPropertyName("id")]
    public long Id { get; set; }

    [JsonPropertyName("nick")]
    public string Nick { get; set; } = "Guest";

    [JsonPropertyName("text")]
    public string Text { get; set; } = string.Empty;

    [JsonPropertyName("ts")]
    public double Ts { get; set; }

    /// <summary>"text" (default) or "image".</summary>
    [JsonPropertyName("kind")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Kind { get; set; }

    /// <summary>Relative media URL served by /WatchChat/media/{file}.</summary>
    [JsonPropertyName("image")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Image { get; set; }
}

public sealed class PollResponseDto
{
    [JsonPropertyName("messages")]
    public List<ChatMessageDto> Messages { get; set; } = new List<ChatMessageDto>();

    [JsonPropertyName("last_id")]
    public long LastId { get; set; }

    [JsonPropertyName("epoch")]
    public long Epoch { get; set; }

    [JsonPropertyName("online")]
    public int Online { get; set; }

    [JsonPropertyName("typing")]
    public List<string> Typing { get; set; } = new List<string>();

    [JsonPropertyName("user")]
    public string? User { get; set; }

    [JsonPropertyName("admin")]
    public bool Admin { get; set; }
}

public sealed class SendResponseDto
{
    [JsonPropertyName("ok")]
    public bool Ok { get; set; }

    [JsonPropertyName("error")]
    public string? Error { get; set; }

    [JsonPropertyName("code")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Code { get; set; }

    [JsonPropertyName("message")]
    public ChatMessageDto? Message { get; set; }
}

public sealed class ChatStore : IDisposable
{
    private const int MaxNickLen = 24;
    private const int MaxTextLen = 1000;
    private const int MaxImageCaptionLen = 300;
    private const int MaxImageBytes = 5 * 1024 * 1024;
    private const int PresenceWindowSeconds = 30;
    private static readonly HashSet<string> AllowedImageExts = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { ".jpg", ".jpeg", ".png", ".gif", ".webp" };

    private static readonly Regex ControlChars = new Regex("[\\x00-\\x08\\x0b\\x1f\\x7f]", RegexOptions.Compiled);
    private static readonly Regex BadCidChars = new Regex("[^A-Za-z0-9_-]", RegexOptions.Compiled);

    private readonly object _gate = new object();
    private readonly List<ChatMessageDto> _messages = new List<ChatMessageDto>();
    private readonly Dictionary<string, DateTimeOffset> _clients = new Dictionary<string, DateTimeOffset>();
    private readonly Dictionary<string, KeyValuePair<string, DateTimeOffset>> _typing = new Dictionary<string, KeyValuePair<string, DateTimeOffset>>();
    private readonly Dictionary<string, Queue<double>> _rate = new Dictionary<string, Queue<double>>();

    private long _nextId = 1;
    private long _epoch = 1;
    private TaskCompletionSource<bool> _signal = NewSignal();
    private readonly string _dataDir;
    private readonly string _historyFile;
    private readonly string _mediaDir;
    private readonly ILogger<ChatStore> _logger;
    private readonly Timer _saveTimer;
    private int _saveQueued;

    public ChatStore(IApplicationPaths applicationPaths, ILogger<ChatStore> logger)
    {
        _logger = logger;
        // Stored outside /config/plugins so Jellyfin's plugin folder scanner never treats data as a plugin.
        _dataDir = Path.Combine(applicationPaths.DataPath, "watchchat");
        _historyFile = Path.Combine(_dataDir, "history.json");
        _mediaDir = Path.Combine(_dataDir, "media");
        Directory.CreateDirectory(_dataDir);
        Directory.CreateDirectory(_mediaDir);
        _saveTimer = new Timer(OnSaveTimer, null, Timeout.InfiniteTimeSpan, Timeout.InfiniteTimeSpan);
        LoadHistory();
    }

    public string MediaDir => _mediaDir;

    public static bool IsAllowedImageExt(string ext) => AllowedImageExts.Contains(ext ?? string.Empty);

    public static string MediaContentType(string ext)
    {
        switch ((ext ?? string.Empty).ToLowerInvariant())
        {
            case ".jpg":
            case ".jpeg": return "image/jpeg";
            case ".png": return "image/png";
            case ".gif": return "image/gif";
            case ".webp": return "image/webp";
            default: return "application/octet-stream";
        }
    }

    public static string? DetectImageExtension(byte[] data)
    {
        if (data == null || data.Length < 12) return null;
        if (data.Length >= 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF) return ".jpg";
        if (data.Length >= 8 && data[0] == 0x89 && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47 && data[4] == 0x0D && data[5] == 0x0A && data[6] == 0x1A && data[7] == 0x0A) return ".png";
        if (data.Length >= 6 && data[0] == 0x47 && data[1] == 0x49 && data[2] == 0x46 && data[3] == 0x38 && (data[4] == 0x37 || data[4] == 0x39) && data[5] == 0x61) return ".gif";
        if (data.Length >= 12 && data[0] == 0x52 && data[1] == 0x49 && data[2] == 0x46 && data[3] == 0x46 && data[8] == 0x57 && data[9] == 0x45 && data[10] == 0x42 && data[11] == 0x50) return ".webp";
        return null;
    }

    private static string SanitizeStoredImagePath(string? image)
    {
        if (string.IsNullOrWhiteSpace(image)) return string.Empty;
        string s = image.Trim().Replace('\\', '/');
        // Only allow our own media path shape: /WatchChat/media/<name>.<ext>
        const string prefix = "/WatchChat/media/";
        if (!s.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) return string.Empty;
        string name = s.Substring(prefix.Length);
        if (string.IsNullOrEmpty(name) || name.Contains('/') || name.Contains("..")) return string.Empty;
        string ext = Path.GetExtension(name);
        return IsAllowedImageExt(ext) ? (prefix + name) : string.Empty;
    }

    private static TaskCompletionSource<bool> NewSignal()
        => new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);

    private int MaxHistory
    {
        get
        {
            int m = Plugin.Instance?.Configuration.MaxHistory ?? 500;
            if (m < 50) m = 50;
            if (m > 5000) m = 5000;
            return m;
        }
    }

    private static string CleanText(string? s, int maxLen)
    {
        if (string.IsNullOrEmpty(s)) return string.Empty;
        s = s.Replace("\r\n", "\n").Replace('\r', '\n');
        s = ControlChars.Replace(s, string.Empty).Trim();
        if (s.Length > maxLen) s = s.Substring(0, maxLen);
        return s;
    }

    public static string CleanNick(string? nick, string fallback = "Guest")
    {
        string n = CleanText(nick, MaxNickLen).Replace('\n', ' ').Trim();
        return string.IsNullOrEmpty(n) ? fallback : n;
    }

    public static string CleanCid(string? cid)
    {
        if (string.IsNullOrWhiteSpace(cid)) return "anon" + Guid.NewGuid().ToString("N");
        cid = BadCidChars.Replace(cid, string.Empty);
        if (cid.Length > 64) cid = cid.Substring(0, 64);
        return string.IsNullOrEmpty(cid) ? "anon" + Guid.NewGuid().ToString("N") : cid;
    }

    public int OnlineCount()
    {
        lock (_gate)
        {
            PrunePresence(DateTimeOffset.UtcNow);
            return _clients.Count;
        }
    }

    private void Touch(string cid)
    {
        _clients[cid] = DateTimeOffset.UtcNow;
    }

    public void SetTyping(string cid, string nick, string lang = "ru")
    {
        nick = CleanNick(nick, Strings.DefaultGuestNick(lang));
        lock (_gate)
        {
            PrunePresence(DateTimeOffset.UtcNow);
            _clients[cid] = DateTimeOffset.UtcNow;
            _typing[cid] = new KeyValuePair<string, DateTimeOffset>(nick, DateTimeOffset.UtcNow.AddSeconds(6));
        }
        Pulse();
    }

    private void PrunePresence(DateTimeOffset now)
    {
        DateTimeOffset cutoff = now.AddSeconds(-PresenceWindowSeconds);
        foreach (var k in _clients.Where(kv => kv.Value < cutoff).Select(kv => kv.Key).ToList())
        {
            _clients.Remove(k);
        }

        foreach (var k in _typing.Where(kv => kv.Value.Value <= now).Select(kv => kv.Key).ToList())
        {
            _typing.Remove(k);
        }
    }

    public async Task<PollResponseDto> PollAsync(string? cidRaw, long? since, long? clientEpoch, int timeoutMs, CancellationToken ct, bool isBridge = false)
    {
        string cid = CleanCid(cidRaw);
        DateTimeOffset deadline = DateTimeOffset.UtcNow.AddMilliseconds(Math.Clamp(timeoutMs, 0, 30000));

        while (true)
        {
            ct.ThrowIfCancellationRequested();

            Task<bool> waitTask;
            PollResponseDto snapshot;
            lock (_gate)
            {
                PrunePresence(DateTimeOffset.UtcNow);
                if (!isBridge) Touch(cid);

                bool initial = !since.HasValue;
                bool epochChanged = clientEpoch.HasValue && clientEpoch.Value != _epoch;
                snapshot = BuildSnapshotLocked(cid, initial || epochChanged ? null : since);

                if (initial || epochChanged || snapshot.Messages.Count > 0 || timeoutMs <= 0)
                {
                    return snapshot;
                }

                waitTask = _signal.Task;
            }

            TimeSpan remaining = deadline - DateTimeOffset.UtcNow;
            lock (_gate)
            {
                if (_typing.Count > 0)
                {
                    // Wake strictly AFTER the earliest typing entry has expired so the
                    // snapshot returned to this client already contains the cleared typing list
                    // (waking slightly early would send a stale typing list and then hang the next poll).
                    TimeSpan untilTypingExpiry = _typing.Values.Min(v => v.Value) - DateTimeOffset.UtcNow + TimeSpan.FromMilliseconds(60);
                    if (untilTypingExpiry < remaining)
                    {
                        remaining = untilTypingExpiry > TimeSpan.FromMilliseconds(20)
                            ? untilTypingExpiry
                            : TimeSpan.FromMilliseconds(20);
                    }
                }
            }
            if (remaining <= TimeSpan.Zero)
            {
                lock (_gate)
                {
                    PrunePresence(DateTimeOffset.UtcNow);
                    return BuildSnapshotLocked(cid, since);
                }
            }

            Task delayTask = Task.Delay(remaining, ct);
            await Task.WhenAny(waitTask, delayTask).ConfigureAwait(false);
            ct.ThrowIfCancellationRequested();

            lock (_gate)
            {
                PrunePresence(DateTimeOffset.UtcNow);
                if (!isBridge) Touch(cid);
                bool epochChanged = clientEpoch.HasValue && clientEpoch.Value != _epoch;
                return BuildSnapshotLocked(cid, epochChanged ? null : since);
            }
        }
    }

    private PollResponseDto BuildSnapshotLocked(string cid, long? since)
    {
        List<ChatMessageDto> items;
        if (since.HasValue)
        {
            items = _messages.Where(m => m.Id > since.Value).TakeLast(200).ToList();
        }
        else
        {
            items = _messages.TakeLast(60).ToList();
        }

        return new PollResponseDto
        {
            Messages = items,
            LastId = _nextId - 1,
            Epoch = _epoch,
            Online = _clients.Count,
            Typing = _typing.Where(kv => kv.Key != cid && kv.Value.Value > DateTimeOffset.UtcNow)
                            .Select(kv => kv.Value.Key)
                            .Distinct()
                            .Take(6)
                            .ToList()
        };
    }

    private void EnforceRateLimitLocked(string rateKey, double now, string lang)
    {
        if (!_rate.TryGetValue(rateKey, out var q))
        {
            q = new Queue<double>();
            _rate[rateKey] = q;
        }
        while (q.Count > 0 && now - q.Peek() > 10.0) q.Dequeue();
        if (q.Count >= 15)
        {
            throw new InvalidOperationException("rate_limited:" + Strings.RateLimited(lang));
        }
        q.Enqueue(now);
    }

    public SendResponseDto Post(string? nick, string? text, string rateKey, string senderCid, string lang = "ru")
    {
        string cleanText = CleanText(text, MaxTextLen);
        if (string.IsNullOrEmpty(cleanText))
        {
            return new SendResponseDto { Ok = false, Code = "empty", Error = Strings.EmptyMessage(lang) };
        }

        string cleanNick = CleanNick(nick, Strings.DefaultGuestNick(lang));
        ChatMessageDto msg;
        lock (_gate)
        {
            DateTimeOffset utcNow = DateTimeOffset.UtcNow;
            double now = utcNow.ToUnixTimeSeconds() + (utcNow.Millisecond / 1000.0);
            try
            {
                EnforceRateLimitLocked(rateKey, now, lang);
            }
            catch (InvalidOperationException ex) when (ex.Message.StartsWith("rate_limited:", StringComparison.Ordinal))
            {
                return new SendResponseDto { Ok = false, Code = "rate_limited", Error = ex.Message.Substring("rate_limited:".Length) };
            }

            foreach (var key in _typing.Where(kv => kv.Key == senderCid).Select(kv => kv.Key).ToList())
            {
                _typing.Remove(key);
            }

            msg = new ChatMessageDto
            {
                Id = _nextId++,
                Nick = cleanNick,
                Text = cleanText,
                Ts = Math.Round(now, 3)
            };
            _messages.Add(msg);
            TrimHistoryLocked();
        }

        QueueSave();
        Pulse();
        return new SendResponseDto { Ok = true, Message = msg };
    }

    public SendResponseDto PostImage(string? nick, byte[] imageBytes, string? caption, string rateKey, string senderCid, string lang = "ru")
    {
        if (imageBytes == null || imageBytes.Length == 0)
        {
            return new SendResponseDto { Ok = false, Code = "empty", Error = Strings.EmptyMessage(lang) };
        }
        if (imageBytes.Length > MaxImageBytes)
        {
            return new SendResponseDto { Ok = false, Code = "too_large", Error = Strings.ImageTooLarge(lang) };
        }

        string? ext = DetectImageExtension(imageBytes);
        if (ext == null)
        {
            return new SendResponseDto { Ok = false, Code = "bad_image", Error = Strings.BadImage(lang) };
        }

        string cleanNick = CleanNick(nick, Strings.DefaultGuestNick(lang));
        string cleanCaption = CleanText(caption, MaxImageCaptionLen);

        // Write file first (outside message list lock) so we never hold the gate during disk I/O.
        string fileName = Guid.NewGuid().ToString("N") + ext;
        string fullPath = Path.Combine(_mediaDir, fileName);
        try
        {
            File.WriteAllBytes(fullPath, imageBytes);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "WatchChat: failed to save uploaded image");
            return new SendResponseDto { Ok = false, Code = "io_error", Error = Strings.BadRequest(lang) };
        }

        ChatMessageDto msg;
        try
        {
            lock (_gate)
            {
                DateTimeOffset utcNow = DateTimeOffset.UtcNow;
                double now = utcNow.ToUnixTimeSeconds() + (utcNow.Millisecond / 1000.0);
                EnforceRateLimitLocked(rateKey, now, lang);

                foreach (var key in _typing.Where(kv => kv.Key == senderCid).Select(kv => kv.Key).ToList())
                {
                    _typing.Remove(key);
                }

                msg = new ChatMessageDto
                {
                    Id = _nextId++,
                    Nick = cleanNick,
                    Text = cleanCaption,
                    Kind = "image",
                    Image = "/WatchChat/media/" + fileName,
                    Ts = Math.Round(now, 3)
                };
                _messages.Add(msg);
                TrimHistoryLocked();
            }
        }
        catch (InvalidOperationException ex) when (ex.Message.StartsWith("rate_limited:", StringComparison.Ordinal))
        {
            TryDeleteMediaFile(fileName);
            return new SendResponseDto { Ok = false, Code = "rate_limited", Error = ex.Message.Substring("rate_limited:".Length) };
        }
        catch
        {
            TryDeleteMediaFile(fileName);
            throw;
        }

        QueueSave();
        Pulse();
        return new SendResponseDto { Ok = true, Message = msg };
    }

    private void TrimHistoryLocked()
    {
        int max = MaxHistory;
        if (_messages.Count <= max) return;
        int remove = _messages.Count - max;
        for (int i = 0; i < remove; i++)
        {
            DeleteMediaForMessage(_messages[i]);
        }
        _messages.RemoveRange(0, remove);
    }

    private void DeleteMediaForMessage(ChatMessageDto? m)
    {
        if (m == null) return;
        string safe = SanitizeStoredImagePath(m.Image);
        if (string.IsNullOrEmpty(safe)) return;
        string name = Path.GetFileName(safe);
        TryDeleteMediaFile(name);
    }

    private void TryDeleteMediaFile(string fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName)) return;
        try
        {
            string full = Path.GetFullPath(Path.Combine(_mediaDir, fileName));
            string dir = Path.GetFullPath(_mediaDir);
            if (!full.StartsWith(dir, StringComparison.Ordinal)) return;
            if (File.Exists(full)) File.Delete(full);
        }
        catch (Exception ex)
        {
            _logger.LogDebug(ex, "WatchChat: failed to delete media file {File}", fileName);
        }
    }

    public void ClearHistory()
    {
        List<ChatMessageDto> old;
        lock (_gate)
        {
            old = _messages.ToList();
            _messages.Clear();
            _typing.Clear();
            _epoch++;
        }
        foreach (var m in old) DeleteMediaForMessage(m);
        SaveNow();
        Pulse();
    }

    private void Pulse()
    {
        TaskCompletionSource<bool> toSignal;
        lock (_gate)
        {
            toSignal = _signal;
            _signal = NewSignal();
        }
        toSignal.TrySetResult(true);
    }

    private void QueueSave()
    {
        if (Interlocked.Exchange(ref _saveQueued, 1) == 0)
        {
            _saveTimer.Change(TimeSpan.FromMilliseconds(400), Timeout.InfiniteTimeSpan);
        }
    }

    private void OnSaveTimer(object? state)
    {
        try
        {
            SaveNow();
        }
        finally
        {
            Interlocked.Exchange(ref _saveQueued, 0);
        }
    }

    private void SaveNow()
    {
        try
        {
            string json;
            lock (_gate)
            {
                json = JsonSerializer.Serialize(_messages);
            }
            string tmp = _historyFile + ".tmp";
            File.WriteAllText(tmp, json, new UTF8Encoding(false));
            File.Move(tmp, _historyFile, true);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "WatchChat: failed to save chat history");
        }
    }

    private void LoadHistory()
    {
        try
        {
            if (!File.Exists(_historyFile)) return;
            string json = File.ReadAllText(_historyFile, Encoding.UTF8);
            var items = JsonSerializer.Deserialize<List<ChatMessageDto>>(json);
            if (items == null) return;

            lock (_gate)
            {
                foreach (var m in items.Where(m => m != null && m.Id > 0 && (!string.IsNullOrWhiteSpace(m.Text) || (!string.IsNullOrWhiteSpace(m.Image) && string.Equals(m.Kind, "image", StringComparison.OrdinalIgnoreCase)))).TakeLast(MaxHistory))
                {
                    string? kind = string.Equals(m.Kind, "image", StringComparison.OrdinalIgnoreCase) ? "image" : null;
                    string safeImage = kind == "image" ? SanitizeStoredImagePath(m.Image) : string.Empty;
                    if (kind == "image" && string.IsNullOrEmpty(safeImage))
                    {
                        // Drop broken image records that point outside our media dir.
                        continue;
                    }
                    _messages.Add(new ChatMessageDto
                    {
                        Id = m.Id,
                        Nick = CleanNick(m.Nick),
                        Text = kind == "image" ? CleanText(m.Text, MaxImageCaptionLen) : CleanText(m.Text, MaxTextLen),
                        Ts = m.Ts,
                        Kind = kind,
                        Image = kind == "image" ? safeImage : null
                    });
                }
                if (_messages.Count > 0)
                {
                    _nextId = _messages.Max(m => m.Id) + 1;
                }
            }
            _logger.LogInformation("WatchChat: loaded {Count} history messages from {File}", _messages.Count, _historyFile);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "WatchChat: failed to load chat history");
        }
    }

    public void Dispose()
    {
        _saveTimer.Dispose();
        SaveNow();
    }
}
