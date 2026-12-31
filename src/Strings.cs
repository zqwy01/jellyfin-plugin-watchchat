namespace Jellyfin.Plugin.WatchChat;

/// <summary>
/// Server-side localized strings. The web client sends X-WatchChat-Lang (ru/en);
/// requests without it fall back to Accept-Language and then to English.
/// </summary>
public static class Strings
{
    public static string PickLang(string? explicitLang, string? acceptLanguage)
    {
        string candidate = !string.IsNullOrWhiteSpace(explicitLang) ? explicitLang : (acceptLanguage ?? string.Empty);
        return candidate.StartsWith("ru", System.StringComparison.OrdinalIgnoreCase) ? "ru" : "en";
    }

    public static string AuthRequired(string lang)
        => lang == "ru"
            ? "Чат доступен только вошедшим в профиль Jellyfin пользователям"
            : "Sign in to your Jellyfin profile to use this chat";

    public static string BadRequest(string lang)
        => lang == "ru" ? "Некорректный запрос" : "Invalid request";

    public static string EmptyMessage(string lang)
        => lang == "ru" ? "Пустое сообщение" : "Message is empty";

    public static string RateLimited(string lang)
        => lang == "ru" ? "Слишком много сообщений — подождите пару секунд" : "Too many messages — please wait a couple of seconds";

    public static string DefaultGuestNick(string lang)
        => lang == "ru" ? "Гость" : "Guest";

    public static string BadImage(string lang)
        => lang == "ru" ? "Нужна картинка JPG, PNG, GIF или WebP" : "Image must be JPG, PNG, GIF or WebP";

    public static string ImageTooLarge(string lang)
        => lang == "ru" ? "Фото слишком большое (макс. 5 МБ)" : "Photo is too large (max 5 MB)";
}
