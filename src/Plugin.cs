using System;
using System.Collections.Generic;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;

namespace Jellyfin.Plugin.WatchChat;

public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    public static Plugin? Instance { get; private set; }

    private static readonly Guid PluginGuid = new Guid("7c9e2b14-6a3f-4d28-9b1e-5f8a0c3d2e41");

    public Plugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer)
        : base(applicationPaths, xmlSerializer)
    {
        Instance = this;
    }

    public override Guid Id => PluginGuid;

    public override string Name => "WatchChat";

    public override string Description => "Built-in shared chat for watching together — right inside the Jellyfin web interface and video player.";

    public IEnumerable<PluginPageInfo> GetPages()
    {
        yield return new PluginPageInfo
        {
            Name = "WatchChat",
            DisplayName = "Chat",
            EmbeddedResourcePath = "Jellyfin.Plugin.WatchChat.Pages.configPage.html",
            EnableInMainMenu = true,
            MenuIcon = "chat"
        };
    }

    public override void OnUninstalling()
    {
        base.OnUninstalling();
        try
        {
            WebIntegrationService.RemoveInjection(ApplicationPaths, null);
        }
        catch
        {
            // Best effort cleanup on uninstall.
        }
    }
}
