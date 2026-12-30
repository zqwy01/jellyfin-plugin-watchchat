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

    /// <summary>
    /// Show the messenger bridge button in the chat panel (links to external E2EE messenger group).
    /// Button only appears when groupUrl or inviteUrl is configured or auto-discovered from a local bridge.
    /// </summary>
    public bool MessengerEnabled { get; set; } = true;

    /// <summary>
    /// Public URL of the messenger group chat (https://.../c/&lt;chatId&gt;). Empty by default.
    /// </summary>
    public string MessengerGroupUrl { get; set; } = "";

    /// <summary>
    /// Public multi-invite URL of the messenger group (https://.../j#&lt;code&gt;). Empty by default.
    /// </summary>
    public string MessengerInviteUrl { get; set; } = "";
}
