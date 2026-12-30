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
    private const int PresenceWindowSeconds = 30;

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
    private readonly ILogger<ChatStore> _logger;
    private readonly Timer _saveTimer;
    private int _saveQueued;

    public ChatStore(IApplicationPaths applicationPaths, ILogger<ChatStore> logger)
    {
        _logger = logger;
        // Stored outside /config/plugins so Jellyfin's plugin folder scanner never treats data as a plugin.
        _dataDir = Path.Combine(applicationPaths.DataPath, "watchchat");
        _historyFile = Path.Combine(_dataDir, "history.json");
        Directory.CreateDirectory(_dataDir);
        _saveTimer = new Timer(OnSaveTimer, null, Timeout.InfiniteTimeSpan, Timeout.InfiniteTimeSpan);
        LoadHistory();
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
            if (!_rate.TryGetValue(rateKey, out var q))
            {
                q = new Queue<double>();
                _rate[rateKey] = q;
            }
            while (q.Count > 0 && now - q.Peek() > 10.0) q.Dequeue();
            if (q.Count >= 15)
            {
                return new SendResponseDto { Ok = false, Code = "rate_limited", Error = Strings.RateLimited(lang) };
            }
            q.Enqueue(now);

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
            int max = MaxHistory;
            if (_messages.Count > max)
            {
                _messages.RemoveRange(0, _messages.Count - max);
            }
        }

        QueueSave();
        Pulse();
        return new SendResponseDto { Ok = true, Message = msg };
    }

    public void ClearHistory()
    {
        lock (_gate)
        {
            _messages.Clear();
            _typing.Clear();
            _epoch++;
        }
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
                foreach (var m in items.Where(m => m != null && m.Id > 0 && !string.IsNullOrWhiteSpace(m.Text)).TakeLast(MaxHistory))
                {
                    _messages.Add(new ChatMessageDto
                    {
                        Id = m.Id,
                        Nick = CleanNick(m.Nick),
                        Text = CleanText(m.Text, MaxTextLen),
                        Ts = m.Ts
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
