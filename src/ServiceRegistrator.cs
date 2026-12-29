using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Jellyfin.Plugin.WatchChat;

public sealed class ServiceRegistrator : IPluginServiceRegistrator
{
    public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
    {
        serviceCollection.AddSingleton<ChatStore>();
        serviceCollection.AddSingleton<WebIntegrationService>();
        serviceCollection.AddHostedService(provider => provider.GetRequiredService<WebIntegrationService>());
    }
}
