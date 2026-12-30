using System;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using MediaBrowser.Common.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.WatchChat;

public sealed class WebIntegrationService : IHostedService, IDisposable
{
    private static string ScriptVersion
        => (typeof(Plugin).Assembly.GetName().Version ?? new Version(1, 0, 0, 0)).ToString(3);

    private static string Tag
        => "<script defer=\"defer\" src=\"/WatchChat/script.js?v=" + ScriptVersion + "\"></script>";

    // Also removes hot-deploy override tags (/web/watchchat-ui-*.js, /web/wc-ui-*.js, /web/wc-overlay-*.js, /web/wc-panel-*.js) left from
    // zero-downtime updates, so after a restart the canonical embedded script tag is the single source of truth.
    private static readonly Regex ExistingTagsRegex = new Regex(
        "<script\\b[^>]*\\bsrc=[\"'][^\"']*(?:/chat/(?:chat-core|widget)\\.js|/WatchChat/(?:script|client)\\.js|/web/(?:(?:watchchat|wc)-ui-|wc-overlay-|wc-panel-)[^\"']*\\.js)[^\"']*[\"'][^>]*>\\s*</script>",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private readonly IApplicationPaths _appPaths;
    private readonly ILogger<WebIntegrationService> _logger;
    private Timer? _timer;

    public WebIntegrationService(IApplicationPaths appPaths, ILogger<WebIntegrationService> logger)
    {
        _appPaths = appPaths;
        _logger = logger;
    }

    public Task StartAsync(CancellationToken cancellationToken)
    {
        EnsureInjected(_appPaths, _logger);
        _timer = new Timer(_ =>
        {
            try
            {
                EnsureInjected(_appPaths, _logger);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "WatchChat: periodic web injection check failed");
            }
        }, null, TimeSpan.FromSeconds(30), TimeSpan.FromSeconds(30));
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        _timer?.Change(Timeout.InfiniteTimeSpan, Timeout.InfiniteTimeSpan);
        return Task.CompletedTask;
    }

    public void Dispose()
    {
        _timer?.Dispose();
    }

    public static void EnsureInjected(IApplicationPaths appPaths, ILogger? logger)
    {
        bool enabled = Plugin.Instance?.Configuration.InjectIntoWebClient ?? true;
        string indexPath = Path.Combine(appPaths.WebPath, "index.html");
        if (!File.Exists(indexPath))
        {
            logger?.LogWarning("WatchChat: index.html not found at {Path}", indexPath);
            return;
        }

        string html = File.ReadAllText(indexPath, Encoding.UTF8);
        string cleaned = ExistingTagsRegex.Replace(html, string.Empty);

        string updated = cleaned;
        if (enabled)
        {
            int idx = cleaned.IndexOf("</body>", StringComparison.OrdinalIgnoreCase);
            if (idx >= 0)
            {
                updated = cleaned.Substring(0, idx) + Tag + cleaned.Substring(idx);
            }
            else
            {
                updated = cleaned + Tag;
            }
        }

        if (!string.Equals(updated, html, StringComparison.Ordinal))
        {
            // Truncating the existing file preserves ownership/permissions on the file.
            File.WriteAllText(indexPath, updated, new UTF8Encoding(false));
            logger?.LogInformation("WatchChat: web client script injection updated ({Enabled}) at {Path}", enabled, indexPath);
        }
    }

    public static void RemoveInjection(IApplicationPaths appPaths, ILogger? logger)
    {
        try
        {
            string indexPath = Path.Combine(appPaths.WebPath, "index.html");
            if (!File.Exists(indexPath)) return;
            string html = File.ReadAllText(indexPath, Encoding.UTF8);
            string cleaned = ExistingTagsRegex.Replace(html, string.Empty);
            if (!string.Equals(cleaned, html, StringComparison.Ordinal))
            {
                File.WriteAllText(indexPath, cleaned, new UTF8Encoding(false));
                logger?.LogInformation("WatchChat: removed script tags from index.html");
            }
        }
        catch (Exception ex)
        {
            logger?.LogWarning(ex, "WatchChat: failed to clean index.html");
        }
    }
}
