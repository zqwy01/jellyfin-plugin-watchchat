using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.WatchChat;

public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>
    /// Automatically insert the chat panel script into Jellyfin's web index.html.
    /// </summary>
    public bool InjectIntoWebClient { get; set; } = true;

    /// <summary>
    /// Maximum number of messages kept in memory and on disk (50..5000).
    /// </summary>
    public int MaxHistory { get; set; } = 500;

    /// <summary>
    /// If enabled (default), only users signed in to a Jellyfin profile can read, send and post typing indicators.
    /// Disable only on trusted networks or when external access is already protected (e.g. by a reverse proxy PIN/password).
    /// </summary>
    public bool RequireJellyfinAuth { get; set; } = true;
}
