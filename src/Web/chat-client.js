/* WatchChat — native-feeling chat client for Jellyfin web. Served at /WatchChat/script.js */
(function () {
  if (window.WatchChat) return;

  var BASE = '/WatchChat';
  var styleReady = false;

  /* ---------------- Localization (RU / EN) ---------------- */
  var I18N = {
    ru: {
      chat: 'Чат',
      openInTab: 'Открыть чат в отдельной вкладке',
      msgrBtn: 'Мессенджер кинотеатра (E2EE-группа и мост)',
      msgrTitle: 'Мессенджер кинотеатра',
      msgrHint: 'Двусторонний мост с чатом плеера: сообщения синхронизируются. Фото, файлы и реакции — в мессенджере.',
      msgrOpen: 'Открыть в мессенджере',
      msgrJoin: 'Вступить в группу (для новых участников)',
      msgrCopyInvite: 'Скопировать ссылку-приглашение',
      msgrCopied: 'Ссылка скопирована ✓',
      msgrCopyFailed: 'Не удалось скопировать автоматически',
      clearTitle: 'Очистить историю чата (админ)',
      minimize: 'Свернуть чат',
      close: 'Свернуть чат (Esc, Shift+C)',
      sizeTitle: 'Размер панели: ',
      size_compact: 'компактный',
      size_mini: 'мини',
      size_normal: 'обычный',
      alphaTitle: 'Прозрачность фона: ',
      dockLeftTitle: 'Переместить чат к левому краю',
      dockRightTitle: 'Переместить чат к правому краю',
      dragTitle: 'Перетащите заголовок, чтобы переместить чат. Двойной клик — вернуть к краю экрана',
      changeHint: ' — нажмите, чтобы изменить',
      nameLabel: 'Имя:',
      nickFromProfile: 'Имя берётся из вашего профиля Jellyfin',
      emptyChat: 'Пока тихо — напишите первым 👋',
      inputPlaceholder: 'Сообщение… (Enter — отправить)',
      sendTitle: 'Отправить сообщение',
      guest: 'Гость',
      sendFailed: 'Не удалось отправить сообщение',
      connErrorSend: 'Ошибка соединения — сообщение не отправлено',
      confirmClear: 'Очистить историю общего чата у всех участников?',
      clearFailed: 'Не удалось очистить историю (нужны права администратора)',
      onlineSuffix: ' онл.',
      typingOne: ' печатает…',
      typingMany: ' печатают…',
      launcherTitle: 'Чат (Shift+C)',
      launcherAria: 'Открыть чат просмотра',
      saving: 'Сохранение…',
      saved: 'Настройки сохранены ✓',
      saveFailed: 'Не удалось сохранить',
      networkError: 'Ошибка сети',
      authRequiredBanner: 'Войдите в профиль Jellyfin, чтобы открыть чат',
      authRequiredPlaceholder: 'Требуется вход в Jellyfin',
      err_empty: 'Пустое сообщение',
      err_rate_limited: 'Слишком много сообщений — подождите пару секунд',
      err_bad_request: 'Некорректный запрос',
      err_auth_required: 'Чат доступен только вошедшим в профиль Jellyfin пользователям',
      err_bad_image: 'Нужна картинка JPG, PNG, GIF или WebP',
      err_too_large: 'Фото слишком большое (макс. 5 МБ)',
      photoBtn: 'Прикрепить фото',
      photoTooBig: 'Фото слишком большое (макс. 5 МБ)',
      photoBadType: 'Можно отправить только JPG, PNG, GIF или WebP',
      photoCaption: 'Подпись к фото (необязательно)',
      photoSendFailed: 'Не удалось отправить фото',
      photoNeedsUpdate: 'Отправка фото будет доступна после обновления плагина WatchChat на сервере',
      pageTitle: 'Чат — Jellyfin',
      standaloneBrand: '💬 Чат совместного просмотра',
      standaloneBack: '← Вернуться в Jellyfin',
      cfgTitle: 'Чат совместного просмотра',
      cfgOpenTab: 'Открыть в отдельной вкладке ↗',
      cfgHint: 'Общайтесь прямо во время фильма: компактный полупрозрачный чат поверх видео открывают <b>плавающая кнопка чата</b> и клавиши <b>Shift+C</b> (иконка в верхнюю панель Jellyfin не добавляется, чтобы шапка не растягивалась). В <b>полноэкранном режиме</b> чат работает как на стримах YouTube: встаёт вертикальной колонкой <b>слева</b> — в левую чёрную полосу на широких экранах (не закрывая 16:9 картинку вообще) или полупрозрачной панелью у левого края над кнопками плеера на экранах 16:9. Кнопка стороны в шапке переключает «слева/справа» для полного экрана, панель также можно <b>перетаскивать за шапку</b> (двойной клик по шапке возвращает в док). Панель сама сворачивается при потере фокуса или клике вне неё. В шапке также меняются размер и прозрачность фона. Сообщения синхронизируются у всех участников.',
      cfgAdminTitle: 'Настройки чата (администратор)',
      cfgInjectLabel: 'Встраивать скрипт чата в веб-интерфейс Jellyfin (плавающая кнопка, Shift+C)',
      cfgAuthLabel: 'Разрешать чат только вошедшим в профиль Jellyfin пользователям',
      cfgAuthHint: 'Когда включено, читать сообщения, отправлять их и видеть «печатает…» могут только вошедшие в профиль Jellyfin пользователи.',
      cfgMaxLabel: 'Сколько сообщений хранить в истории:',
      cfgMsgrEnabledLabel: 'Показывать кнопку моста в мессенджер в панели чата',
      cfgMsgrGroupLabel: 'Ссылка на группу мессенджера:',
      cfgMsgrInviteLabel: 'Мульти-инвайт мессенджера:',
      cfgMsgrHint: 'Если рядом запущен контейнер watchchat-bridge (порт 18992), адреса подхватываются автоматически. Поля ниже можно заполнить вручную — они также полезны при открытии Jellyfin по HTTPS.',
      cfgSaveBtn: 'Сохранить настройки'
    },
    en: {
      chat: 'Chat',
      openInTab: 'Open chat in a new tab',
      msgrBtn: 'Cinema messenger (E2EE group & bridge)',
      msgrTitle: 'Cinema messenger',
      msgrHint: 'Two-way bridge with the player chat: messages are synced. Photos, files and reactions live in the messenger.',
      msgrOpen: 'Open in messenger',
      msgrJoin: 'Join group (for new members)',
      msgrCopyInvite: 'Copy invite link',
      msgrCopied: 'Invite link copied ✓',
      msgrCopyFailed: 'Automatic copy failed',
      clearTitle: 'Clear chat history (admin)',
      minimize: 'Minimize chat',
      close: 'Hide chat (Esc, Shift+C)',
      sizeTitle: 'Panel size: ',
      size_compact: 'compact',
      size_mini: 'mini',
      size_normal: 'standard',
      alphaTitle: 'Background transparency: ',
      dockLeftTitle: 'Move chat to the left edge',
      dockRightTitle: 'Move chat to the right edge',
      dragTitle: 'Drag header to move the chat. Double-click to return to screen edge',
      changeHint: ' — click to change',
      nameLabel: 'Name:',
      nickFromProfile: 'Your nickname comes from your Jellyfin profile',
      emptyChat: 'Quiet so far — say hello 👋',
      inputPlaceholder: 'Message… (Enter to send)',
      sendTitle: 'Send message',
      guest: 'Guest',
      sendFailed: 'Failed to send message',
      connErrorSend: 'Connection error — message not sent',
      confirmClear: 'Clear chat history for everyone?',
      clearFailed: 'Failed to clear history (administrator rights required)',
      onlineSuffix: ' online',
      typingOne: ' is typing…',
      typingMany: ' are typing…',
      launcherTitle: 'Chat (Shift+C)',
      launcherAria: 'Open watch chat',
      saving: 'Saving…',
      saved: 'Settings saved ✓',
      saveFailed: 'Failed to save',
      networkError: 'Network error',
      authRequiredBanner: 'Sign in to your Jellyfin profile to use this chat',
      authRequiredPlaceholder: 'Sign-in to Jellyfin required',
      err_empty: 'Message is empty',
      err_rate_limited: 'Too many messages — please wait a couple of seconds',
      err_bad_request: 'Invalid request',
      err_auth_required: 'Only users signed in to a Jellyfin profile can use this chat',
      err_bad_image: 'Image must be JPG, PNG, GIF or WebP',
      err_too_large: 'Photo is too large (max 5 MB)',
      photoBtn: 'Attach photo',
      photoTooBig: 'Photo is too large (max 5 MB)',
      photoBadType: 'Only JPG, PNG, GIF or WebP images are supported',
      photoCaption: 'Photo caption (optional)',
      photoSendFailed: 'Failed to send photo',
      photoNeedsUpdate: 'Photo sending will be available after the WatchChat plugin is updated on the server',
      pageTitle: 'Chat — Jellyfin',
      standaloneBrand: '💬 Watch Party Chat',
      standaloneBack: '← Back to Jellyfin',
      cfgTitle: 'Watch Party Chat',
      cfgOpenTab: 'Open in a separate tab ↗',
      cfgHint: 'Chat while watching: the <b>floating chat button</b> and <b>Shift+C</b> toggle a compact, translucent chat over the video (no icon is added to Jellyfin\'s top bar so the header layout stays intact). In <b>fullscreen</b> chat works like YouTube Live streams: it docks as a vertical column on the <b>left</b> — inside the left black bar on ultrawide screens (never covering a 16:9 picture) or as a translucent column at the left edge above player controls on 16:9 screens. The header side button switches left/right for fullscreen, and you can also <b>drag the panel by its header</b> (double-click header to re-dock). It collapses automatically when focus leaves it or when you click outside it. Header buttons also change size and transparency. Messages are synced for everyone.',
      cfgAdminTitle: 'Chat settings (administrator)',
      cfgInjectLabel: 'Embed the chat script into Jellyfin web UI (floating button, Shift+C)',
      cfgAuthLabel: 'Allow chat only for users signed in to a Jellyfin profile',
      cfgAuthHint: 'When enabled, only signed-in Jellyfin users can read messages, post and show typing indicators.',
      cfgMaxLabel: 'Maximum messages to keep in history:',
      cfgMsgrEnabledLabel: 'Show the messenger bridge button in the chat panel',
      cfgMsgrGroupLabel: 'Messenger group URL:',
      cfgMsgrInviteLabel: 'Messenger multi-invite URL:',
      cfgMsgrHint: 'If watchchat-bridge is running nearby (port 18992), URLs are discovered automatically. The fields below can override them manually (also useful when Jellyfin is opened over HTTPS).',
      cfgSaveBtn: 'Save settings'
    }
  };

  function t(key) {
    var l = currentLang();
    return (I18N[l] && I18N[l][key] !== undefined) ? I18N[l][key] : (I18N.en[key] !== undefined ? I18N.en[key] : key);
  }

  function getCurrentJellyfinUserId() {
    try {
      if (window.ApiClient) {
        if (typeof window.ApiClient.getCurrentUserId === 'function') {
          var cid = window.ApiClient.getCurrentUserId();
          if (cid) return cid;
        }
        if (window.ApiClient._currentUser && window.ApiClient._currentUser.Id) return window.ApiClient._currentUser.Id;
        if (window.ApiClient._serverInfo && window.ApiClient._serverInfo.UserId) return window.ApiClient._serverInfo.UserId;
      }
    } catch (e) {}
    try {
      var raw = safeGet('jellyfin_credentials') || safeSessionGet('jellyfin_credentials');
      if (raw) {
        var srvs = (JSON.parse(raw) || {}).Servers || [];
        var fallback = null;
        for (var i = 0; i < srvs.length; i++) {
          var s = srvs[i];
          if (!s || !s.AccessToken || !s.UserId) continue;
          if (!fallback) fallback = s.UserId;
          var addrs = [s.ManualAddress, s.LocalAddress, s.Url];
          for (var j = 0; j < addrs.length; j++) {
            if (!addrs[j]) continue;
            try {
              if (new URL(addrs[j], window.location.origin).host === window.location.host) return s.UserId;
            } catch (e2) {}
          }
        }
        if (fallback) return fallback;
      }
    } catch (e3) {}
    return null;
  }

  function detectCulture() {
    var isStandalone = false;
    try { isStandalone = !!document.getElementById('wc-app'); } catch (e0) {}
    if (!isStandalone) {
      // Inside Jellyfin's web SPA, Jellyfin itself keeps <html lang> set to the active culture
      // (userSettings.language() or its fallback to data-culture / browser language).
      try {
        var liveLang = document.documentElement.getAttribute('lang');
        if (liveLang && liveLang.trim()) return liveLang.trim();
      } catch (e1) {}
    }
    var uid = getCurrentJellyfinUserId();
    var saved = (uid && safeGet(uid + '-language')) || (!uid && safeGet('language'));
    if (saved && String(saved).trim()) return String(saved).trim();
    try {
      var dc = document.documentElement.getAttribute('data-culture');
      if (dc) return dc;
    } catch (e3) {}
    return navigator.language || (navigator.languages && navigator.languages[0]) || 'en';
  }

  var cachedLang = null;
  function currentLang() {
    if (!cachedLang) cachedLang = detectCulture().toLowerCase().indexOf('ru') === 0 ? 'ru' : 'en';
    return cachedLang;
  }

  var boxRefreshers = [];
  function applyStaticI18n(root) {
    var scope = root || document;
    var els = scope.querySelectorAll('[data-wc-i18n]');
    for (var i = 0; i < els.length; i++) els[i].textContent = t(els[i].getAttribute('data-wc-i18n'));
    var htmls = scope.querySelectorAll('[data-wc-i18n-html]');
    for (var j = 0; j < htmls.length; j++) htmls[j].innerHTML = t(htmls[j].getAttribute('data-wc-i18n-html'));
    var titles = scope.querySelectorAll('[data-wc-i18n-title]');
    for (var k = 0; k < titles.length; k++) titles[k].title = t(titles[k].getAttribute('data-wc-i18n-title'));
  }

  function localizeMenuLinks() {
    var links = document.querySelectorAll('a[href*="configurationpage"]');
    for (var i = 0; i < links.length; i++) {
      var href = (links[i].getAttribute('href') || '').toLowerCase();
      if (href.indexOf('name=watchchat') === -1) continue;
      var label = links[i].querySelector('.navMenuOptionText, .itemName, .linkText, .MuiListItemText-primary, .MuiListItemText-root');
      if (label) { label.textContent = t('chat'); continue; }
      for (var j = 0; j < links[i].childNodes.length; j++) {
        var cn = links[i].childNodes[j];
        if (cn.nodeType === 3 && cn.nodeValue && cn.nodeValue.trim()) cn.nodeValue = t('chat');
      }
    }
  }

  function refreshAllTexts() {
    applyStaticI18n(document);
    localizeMenuLinks();
    var ltxt = document.querySelectorAll('.wc-launcher-txt');
    for (var i = 0; i < ltxt.length; i++) ltxt[i].textContent = t('chat');
    var launcher = document.getElementById('wc-overlay-launcher');
    if (launcher) { launcher.title = t('launcherTitle'); launcher.setAttribute('aria-label', t('launcherAria')); }
    for (var b = boxRefreshers.length - 1; b >= 0; b--) {
      try { boxRefreshers[b](); } catch (e) { boxRefreshers.splice(b, 1); }
    }
    if (document.getElementById('wc-app')) {
      document.documentElement.lang = currentLang();
      document.title = t('pageTitle');
    }
  }

  function checkLanguageChange() {
    var next = detectCulture().toLowerCase().indexOf('ru') === 0 ? 'ru' : 'en';
    if (next !== currentLang()) {
      cachedLang = next;
      refreshAllTexts();
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('languagechange', checkLanguageChange);
    document.addEventListener('LANGUAGE_CHANGE', checkLanguageChange);
  }
  var SVG = {
    send: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>',
      photo: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5zM8 8a1.5 1.5 0 1 0 0 .001V8z"/></svg>',
    open: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>',
    min: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M19 13H5v-2h14v2z"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
    dock: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M6.99 11L3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3L21 9z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>',
    msgr: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M21 6h-2v9H6v2c0 .55.45 1 1 1h11l4 4V7c0-.55-.45-1-1-1zm-4 6V3c0-.55-.45-1-1-1H3c-.55 0-1 .45-1 1v14l4-4h10c.55 0 1-.45 1-1z"/></svg>'
  };

  var SIZE_ICONS = {
    mini: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="6" y="9" width="12" height="10" rx="2"/></svg>',
    compact: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="6" width="16" height="13" rx="2"/></svg>',
    normal: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><rect x="7" y="7" width="10" height="10" rx="1.5"/></svg>'
  };

  function ensureStyle() {
    if (styleReady || document.getElementById('watchchat-css')) { styleReady = true; return; }
    styleReady = true;
    var st = document.createElement('style');
    st.id = 'watchchat-css';
    st.textContent = [
      '.wc-root,.wc-root *{box-sizing:border-box;-webkit-tap-highlight-color:transparent;}',
      '.wc-root{font:14px/1.38 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans",Arial,sans-serif;color:#e8ebf2;}',
      '.wc-box{display:flex;flex-direction:column;width:100%;height:100%;background:rgba(17,20,26,.95);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.13);border-radius:14px;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,.5);color:#e8ebf2;}',
      '.wc-mode-fullpage .wc-box,.wc-box.wc-full{border-radius:0;border:0;box-shadow:none;background:#12151c;}',
      '.wc-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;background:rgba(255,255,255,.045);border-bottom:1px solid rgba(255,255,255,.08);flex:0 0 auto;}',
      '.wc-title{display:flex;align-items:center;gap:7px;font-weight:600;font-size:14px;min-width:0;color:#eef1f6;}',
      '.wc-title-ico{display:inline-flex;color:#00a4dc;}',
      '.wc-dot{width:8px;height:8px;border-radius:50%;background:#8a93a6;display:inline-block;flex:0 0 auto;}',
      '.wc-dot.online{background:#3ddc84;box-shadow:0 0 6px rgba(61,220,132,.45);}',
      '.wc-dot.reconnecting{background:#ffca28;}',
      '.wc-online{font-weight:400;font-size:11.5px;color:#9aa3b5;white-space:nowrap;}',
      '.wc-actions{display:flex;align-items:center;gap:2px;flex:0 0 auto;}',
      '.wc-btn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:7px;border:0;background:transparent;color:#c9d0de;cursor:pointer;padding:0;text-decoration:none;transition:background .15s,color .15s;}',
      '.wc-btn:hover{background:rgba(255,255,255,.1);color:#fff;text-decoration:none;}',
      '.wc-nickrow{display:flex;align-items:center;gap:8px;padding:7px 12px;font-size:12px;color:#9aa3b5;border-bottom:1px solid rgba(255,255,255,.06);flex:0 0 auto;}',
      '.wc-nicklabel{flex:0 0 auto;}',
      '.wc-nick{flex:1 1 auto;min-width:0;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.13);color:#eef1f6;border-radius:7px;padding:5px 9px;font-size:12.5px;font-family:inherit;outline:none;box-shadow:none;height:auto;line-height:1.3;margin:0;}',
      '.wc-nick:focus{border-color:#00a4dc;background:rgba(0,0,0,.4);}',
      '.wc-nick[readonly]{background:rgba(255,255,255,.05);color:#d6def0;cursor:default;}',
      '.wc-lockhint{font-size:10.5px;color:#7fb6cf;border:1px solid rgba(0,164,220,.3);border-radius:5px;padding:1px 6px;white-space:nowrap;}',
      '.wc-msgs{flex:1 1 auto;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) transparent;}',
      '.wc-msgs::-webkit-scrollbar{width:6px;}',
      '.wc-msgs::-webkit-scrollbar-thumb{background:rgba(255,255,255,.18);border-radius:3px;}',
      '.wc-m{display:flex;flex-direction:column;max-width:88%;align-self:flex-start;}',
      '.wc-m.wc-own{align-self:flex-end;}',
      '.wc-mh{display:flex;align-items:baseline;gap:7px;margin:0 4px 3px;font-size:11px;line-height:1.2;}',
      '.wc-m.wc-own .wc-mh{flex-direction:row-reverse;}',
      '.wc-mn{font-weight:600;font-size:11.5px;}',
      '.wc-mt{color:#7f889b;font-size:10px;}',
      '.wc-mb{margin:0;background:rgba(255,255,255,.08);color:#edf0f7;padding:7px 11px;border-radius:4px 12px 12px 12px;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;font-size:13.5px;line-height:1.4;font-weight:400;}',
      '.wc-m.wc-own .wc-mb{background:rgba(0,164,220,.24);border:1px solid rgba(0,164,220,.18);border-radius:12px 4px 12px 12px;}',
      '.wc-mb a{color:#6cd3ff;text-decoration:underline;}',
      '.wc-img-wrap{margin-top:6px;}',
      '.wc-img{display:block;max-width:min(100%,320px);max-height:320px;width:auto;height:auto;border-radius:10px;border:1px solid rgba(255,255,255,.08);background:rgba(0,0,0,.2);cursor:zoom-in;object-fit:contain;}',
      '.wc-img-cap{margin-top:6px;white-space:pre-wrap;word-break:break-word;}',
      '.wc-img-modal{position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box;}',
      '.wc-img-modal img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,.5);}',
      '.wc-img-modal-close{position:absolute;top:14px;right:14px;width:38px;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.35);color:#fff;font-size:24px;line-height:1;cursor:pointer;}',
      '.wc-empty{color:#8e97a8;font-size:13px;text-align:center;margin:auto;padding:18px 10px;}',
      '.wc-typing{font-size:11.5px;color:#8fd8f5;padding:2px 14px 4px;min-height:20px;flex:0 0 auto;}',
      '.wc-err{font-size:12px;color:#ffb4ab;background:rgba(180,40,40,.2);padding:5px 12px;flex:0 0 auto;}',
      '.wc-authbar{font-size:12.5px;color:#8fd8f5;background:rgba(0,164,220,.13);padding:8px 12px;border-top:1px solid rgba(0,164,220,.22);flex:0 0 auto;text-align:center;}',
      '.wc-form{display:flex;align-items:flex-end;gap:8px;padding:9px 10px;border-top:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.035);flex:0 0 auto;margin:0;}',
      '.wc-input{flex:1 1 auto;min-width:0;background:rgba(0,0,0,.32);border:1px solid rgba(255,255,255,.15);color:#f0f3f8;border-radius:10px;padding:9px 12px;font:13.5px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;outline:none;resize:none;max-height:120px;min-height:40px;box-shadow:none;margin:0;display:block;}',
      '.wc-input:focus{border-color:#00a4dc;}',
      '.wc-input::placeholder{color:#7e889a;}',
      '.wc-send,.wc-attach{flex:0 0 auto;width:40px;height:40px;border-radius:10px;border:0;background:#00a4dc;color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;transition:background .15s,opacity .15s;}',
      '.wc-attach{background:rgba(255,255,255,.08);color:#d7deea;border:1px solid rgba(255,255,255,.12);}',
      '.wc-attach:hover{background:rgba(255,255,255,.14);color:#fff;}',
      '.wc-send:hover{background:#18b6ec;}',
      '.wc-send:disabled,.wc-attach:disabled{opacity:.55;cursor:default;}',
      '.wc-file-input{display:none !important;}',

      /* Overlay launcher — small floating circle, hidden while panel is open */
      '.wc-launcher{position:fixed;right:12px;bottom:112px;z-index:2147483100;display:inline-flex;align-items:center;justify-content:center;',
      'width:36px;height:36px;padding:0;background:rgba(14,19,28,.58);color:#eef4fb;border:1px solid rgba(255,255,255,.16);border-radius:50%;',
      'cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.25);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);',
      'opacity:.62;transition:opacity .18s,background .18s;user-select:none;outline:none;line-height:1;margin:0;}',
      '.wc-launcher.wc-side-left{left:12px;right:auto;}',
      '.wc-launcher.is-hidden{display:none!important;}',
      '.wc-launcher:hover,.wc-launcher:focus-visible{opacity:1;background:rgba(18,26,38,.92);color:#fff;text-decoration:none;}',
      '.wc-launcher.open{opacity:1;background:rgba(0,164,220,.9);border-color:rgba(255,255,255,.25);color:#fff;}',
      '.wc-launcher-ico{display:inline-flex;align-items:center;justify-content:center;}',
      '.wc-launcher-ico svg{width:19px;height:19px;}',
      '.wc-launcher-txt{display:none;}',
      '.wc-badge{position:absolute;top:-5px;right:-6px;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:#ff5252;color:#fff;font-size:10px;font-weight:700;line-height:17px;text-align:center;display:none;box-shadow:0 0 0 2px rgba(14,19,28,.85);}',
      '.wc-launcher.open .wc-badge{display:none!important;}',

      /* Overlay panel wrapper — compact and translucent by default */
      '.wc-panel-wrap{--wc-w:288px;--wc-h:290px;--wc-bg:.30;--wc-bub:.38;position:fixed;right:12px;bottom:112px;',
      'width:min(var(--wc-w),calc(100vw - 20px));height:min(var(--wc-h),calc(100dvh - 146px));',
      'z-index:2147483101;display:none;flex-direction:column;transition:width .16s ease,height .16s ease;}',
      '.wc-panel-wrap.wc-side-left{left:12px;right:auto;}',
      '.wc-panel-wrap.wc-size-mini{--wc-w:236px;--wc-h:184px;}',
      '.wc-panel-wrap.wc-size-compact{--wc-w:288px;--wc-h:290px;}',
      '.wc-panel-wrap.wc-size-normal{--wc-w:360px;--wc-h:450px;}',
      '.wc-panel-wrap.open{display:flex;}',

      /* Compact translucent glass box over the video */
      '.wc-mode-overlay .wc-box{background:rgba(11,16,24,var(--wc-bg,.30));backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);border:1px solid rgba(255,255,255,.09);border-radius:12px;box-shadow:0 6px 22px rgba(0,0,0,.22);color:#f1f5fa;}',
      '.wc-panel-wrap.wc-clear-bg .wc-box{background:rgba(11,16,24,var(--wc-bg,.06));backdrop-filter:none;-webkit-backdrop-filter:none;border-color:transparent;box-shadow:none;}',
      '.wc-panel-wrap.wc-clear-bg .wc-head,.wc-panel-wrap.wc-clear-bg .wc-form{border-color:transparent;}',
      '.wc-mode-overlay .wc-head{padding:5px 6px 5px 9px;gap:4px;background:transparent;border-bottom:1px solid rgba(255,255,255,.07);cursor:move;touch-action:none;user-select:none;-webkit-user-select:none;}',
      '.wc-mode-overlay .wc-head .wc-actions{cursor:default;}',
      '.wc-panel-wrap.wc-dragging{transition:none;user-select:none;-webkit-user-select:none;}',
      '.wc-panel-wrap.wc-dragging .wc-box{box-shadow:0 12px 32px rgba(0,0,0,.42);border-color:rgba(120,210,250,.35);}',
      '.wc-panel-wrap.wc-fs-dock .wc-mb{font-size:13px;line-height:1.36;}',
      '.wc-panel-wrap.wc-fs-dock .wc-msgs{padding:8px 10px;gap:7px;}',
      '.wc-panel-wrap.wc-fs-dock .wc-m{max-width:96%;}',
      '.wc-mode-overlay .wc-title{gap:5px;font-size:12px;}',
      '.wc-mode-overlay .wc-title-ico svg{width:16px;height:16px;}',
      '.wc-mode-overlay .wc-title-text{font-size:12px;font-weight:600;text-shadow:0 1px 3px rgba(0,0,0,.8);}',
      '.wc-mode-overlay .wc-dot{width:6px;height:6px;}',
      '.wc-mode-overlay .wc-online{font-size:10.5px;color:#c8d2e0;text-shadow:0 1px 2px rgba(0,0,0,.85);}',
      '.wc-mode-overlay .wc-actions{gap:1px;}',
      '.wc-mode-overlay .wc-btn{width:26px;height:26px;border-radius:6px;color:#e2e9f3;filter:drop-shadow(0 1px 2px rgba(0,0,0,.65));}',
      '.wc-mode-overlay .wc-btn:hover{background:rgba(0,0,0,.48);color:#fff;}',
      '.wc-mode-overlay .wc-btn svg{width:15px;height:15px;}',
      '.wc-mode-overlay .wc-btn.wc-alpha-btn{width:auto;min-width:30px;padding:0 3px;font-size:10.5px;font-weight:600;font-variant-numeric:tabular-nums;color:#bfe7fa;filter:drop-shadow(0 1px 2px rgba(0,0,0,.85));}',
      '.wc-mode-overlay .wc-nickrow{padding:3px 8px;gap:6px;font-size:11px;background:transparent;border-bottom:1px solid rgba(255,255,255,.05);}',
      '.wc-mode-overlay .wc-nicklabel{display:none;}',
      '.wc-mode-overlay .wc-nick{padding:3px 7px;font-size:11.5px;line-height:1.25;border-radius:6px;background:rgba(0,0,0,.24);border-color:rgba(255,255,255,.14);}',
      '.wc-mode-overlay .wc-lockhint{display:none!important;}',
      '.wc-mode-overlay .wc-box.wc-jf-user .wc-nickrow{display:none;}',
      '.wc-mode-overlay .wc-msgs{padding:6px 8px;gap:5px;scrollbar-color:rgba(255,255,255,.22) transparent;}',
      '.wc-mode-overlay .wc-msgs::-webkit-scrollbar{width:4px;}',
      '.wc-mode-overlay .wc-m{max-width:94%;}',
      '.wc-mode-overlay .wc-mh{gap:5px;margin:0 5px 1px;font-size:10px;line-height:1.15;text-shadow:0 1px 2px rgba(0,0,0,.9);}',
      '.wc-mode-overlay .wc-mn{font-size:10.5px;text-shadow:0 1px 2px rgba(0,0,0,.9);}',
      '.wc-mode-overlay .wc-mt{font-size:9.5px;color:#b9c4d4;text-shadow:0 1px 2px rgba(0,0,0,.95);}',
      '.wc-mode-overlay .wc-mb{background:rgba(8,12,20,var(--wc-bub,.38));border:1px solid rgba(255,255,255,.06);color:#f4f7fb;padding:4px 8px;border-radius:3px 9px 9px 9px;font-size:12.5px;line-height:1.32;text-shadow:0 1px 2px rgba(0,0,0,.88);box-shadow:0 1px 4px rgba(0,0,0,.14);}',
      '.wc-mode-overlay .wc-m.wc-own .wc-mb{background:rgba(0,130,190,var(--wc-bub,.38));border-color:rgba(90,205,250,.2);border-radius:9px 3px 9px 9px;}',
      '.wc-mode-overlay .wc-mb a{color:#8fe0ff;}',
      '.wc-mode-overlay .wc-img{max-width:min(100%,240px);max-height:220px;}',
      '.wc-mode-overlay .wc-empty{font-size:11.5px;color:#b5c0d0;padding:8px 6px;text-shadow:0 1px 3px rgba(0,0,0,.85);}',
      '.wc-mode-overlay .wc-typing{font-size:10.5px;padding:1px 10px 2px;min-height:0;text-shadow:0 1px 2px rgba(0,0,0,.9);}',
      '.wc-mode-overlay .wc-err{font-size:11px;padding:3px 8px;background:rgba(140,30,30,.6);}',
      '.wc-mode-overlay .wc-authbar{font-size:11.5px;padding:5px 8px;background:rgba(0,120,170,.55);}',
      '.wc-mode-overlay .wc-form{padding:5px 6px;gap:6px;background:transparent;border-top:1px solid rgba(255,255,255,.07);}',
      '.wc-mode-overlay .wc-input{background:rgba(8,12,20,var(--wc-bub,.38));border:1px solid rgba(255,255,255,.16);color:#fff;border-radius:8px;padding:6px 9px;font-size:12.5px;line-height:1.3;min-height:30px;max-height:80px;text-shadow:0 1px 2px rgba(0,0,0,.7);}',
      '.wc-mode-overlay .wc-input::placeholder{color:rgba(222,232,244,.66);}',
      '.wc-mode-overlay .wc-send,.wc-mode-overlay .wc-attach{width:30px;height:30px;border-radius:8px;background:rgba(0,164,220,.88);}',
      '.wc-mode-overlay .wc-attach{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);}',
      '.wc-mode-overlay .wc-send svg,.wc-mode-overlay .wc-attach svg{width:16px;height:16px;}',
      '.wc-size-mini .wc-online,.wc-size-mini .wc-typing{display:none!important;}',
      '.wc-size-mini .wc-title-text{display:none;}',
      '@media (pointer:coarse){.wc-mode-overlay .wc-btn{width:30px;height:30px;}.wc-mode-overlay .wc-btn.wc-alpha-btn{width:auto;}}',

      /* Inline chat on plugin page */
      '.wc-inline-wrap{height:min(560px,68vh);min-height:340px;width:100%;margin:0 auto 18px auto;max-width:980px;}',
      '.wc-inline-wrap .wc-box{box-shadow:0 6px 24px rgba(0,0,0,.25);}',

      /* Full page (standalone) */
      '.wc-fullpage-wrap{flex:1 1 auto;min-height:0;width:100%;max-width:1100px;margin:0 auto;display:flex;flex-direction:column;}',

      '@media (max-width:640px){',
      '.wc-launcher{bottom:104px;right:10px;width:34px;height:34px;}',
      '.wc-launcher.wc-side-left{left:10px;right:auto;}',
      '.wc-panel-wrap{right:8px;bottom:100px;width:min(var(--wc-w),calc(100vw - 16px));height:min(var(--wc-h),calc(100dvh - 140px));}',
      '.wc-panel-wrap.wc-side-left{left:8px;right:auto;}',
      '.wc-panel-wrap.wc-size-mini{--wc-w:224px;--wc-h:172px;}',
      '.wc-panel-wrap.wc-size-compact{--wc-w:268px;--wc-h:254px;}',
      '.wc-panel-wrap.wc-size-normal{--wc-w:336px;--wc-h:390px;}',
      '}',

      /* Messenger bridge button & compact glass popover */
      '.wc-btn.wc-act-msgr{color:#6cd3ff;}',
      '.wc-mode-overlay .wc-btn.wc-act-msgr{color:#9be2ff;}',
      '.wc-btn.wc-act-msgr:hover,.wc-btn.wc-act-msgr.wc-msgr-active{background:rgba(0,164,220,.26);color:#fff;}',
      '.wc-msgr-pop{position:fixed;z-index:2147483300;width:268px;max-width:calc(100vw - 16px);padding:11px;border-radius:12px;background:rgba(14,19,28,.96);border:1px solid rgba(255,255,255,.14);box-shadow:0 12px 34px rgba(0,0,0,.5);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#eef2f8;font:12.5px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;display:none;text-align:left;}',
      '.wc-msgr-pop.open{display:block;}',
      '.wc-msgr-pop *{box-sizing:border-box;}',
      '.wc-msgr-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;font-weight:600;font-size:13px;color:#f3f6fb;}',
      '.wc-msgr-close{background:none;border:0;color:#9aa6b8;font-size:18px;line-height:1;cursor:pointer;padding:0 3px;border-radius:4px;font-family:inherit;}',
      '.wc-msgr-close:hover{color:#fff;background:rgba(255,255,255,.1);}',
      '.wc-msgr-hint{margin:0 0 9px;font-size:11.5px;color:#a7b2c4;line-height:1.38;}',
      '.wc-msgr-open-btn{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;padding:8px 10px;border-radius:8px;background:#00a4dc;color:#fff!important;text-decoration:none;font-weight:600;font-size:12.5px;border:0;cursor:pointer;line-height:1.3;}',
      '.wc-msgr-open-btn:hover{background:#19b4ec;text-decoration:none!important;color:#fff!important;}',
      '.wc-msgr-open-btn svg{flex:0 0 auto;}',
      '.wc-msgr-row-btn{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin-top:6px;padding:7px 9px;border-radius:8px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);color:#e4ebf5!important;text-decoration:none;font-size:11.8px;font-weight:500;cursor:pointer;text-align:center;font-family:inherit;line-height:1.3;}',
      '.wc-msgr-row-btn:hover{background:rgba(255,255,255,.13);text-decoration:none!important;color:#fff!important;}',
      '.wc-msgr-row-btn.wc-msgr-copied{background:rgba(61,220,132,.16);border-color:rgba(61,220,132,.4);color:#7ef0a8!important;}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }

  function uuidTail() {
    return Math.random().toString(36).slice(2, 7);
  }

  function safeGet(k) {
    try { return window.localStorage.getItem(k); } catch (e) { return null; }
  }
  function safeSet(k, v) {
    try { window.localStorage.setItem(k, v); } catch (e) {}
  }
  function safeSessionGet(k) {
    try { return window.sessionStorage.getItem(k); } catch (e) { return null; }
  }

  function getBaseCid() {
    var c = safeGet('watchchat_cid');
    if (!c || !/^[A-Za-z0-9_-]{4,48}$/.test(c)) {
      c = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      safeSet('watchchat_cid', c);
    }
    return c;
  }

  function defaultNick() {
    var n = safeGet('watchchat_nick');
    if (n && n.trim()) return n.trim().slice(0, 24);
    n = t('guest') + '-' + Math.floor(100 + Math.random() * 900);
    safeSet('watchchat_nick', n);
    return n;
  }

  function getJfToken() {
    try {
      if (window.ApiClient && typeof window.ApiClient.accessToken === 'function') {
        var t = window.ApiClient.accessToken();
        if (t) return t;
      }
    } catch (e) {}
    try {
      if (window.ApiClient && window.ApiClient._serverInfo && window.ApiClient._serverInfo.AccessToken) {
        return window.ApiClient._serverInfo.AccessToken;
      }
    } catch (e) {}
    // Standalone /WatchChat/ page runs outside the SPA and has no window.ApiClient:
    // read the saved Jellyfin credentials from storage (sessionStorage when "Remember Me" is off).
    try {
      var raw = safeGet('jellyfin_credentials') || safeSessionGet('jellyfin_credentials');
      if (raw) {
        var obj = JSON.parse(raw);
        var srvs = (obj && obj.Servers) || [];
        var fallback = null;
        for (var i = 0; i < srvs.length; i++) {
          var s = srvs[i];
          if (!s || !s.AccessToken) continue;
          if (!fallback) fallback = s.AccessToken;
          var addrs = [s.ManualAddress, s.LocalAddress, s.Url];
          for (var j = 0; j < addrs.length; j++) {
            if (!addrs[j]) continue;
            try {
              var u = new URL(addrs[j], window.location.origin);
              if (u.host === window.location.host) return s.AccessToken;
            } catch (e2) {}
          }
        }
        if (fallback) return fallback;
      }
    } catch (e3) {}
    return null;
  }

  function buildHeaders(extra) {
    var h = extra || {};
    h['X-WatchChat-Lang'] = currentLang();
    var tok = getJfToken();
    if (tok) {
      h['Authorization'] = 'MediaBrowser Token="' + tok + '"';
      h['X-Emby-Token'] = tok;
    }
    return h;
  }

  function abortableSleep(ms, signal) {
    return new Promise(function (resolve) {
      if (signal && signal.aborted) { resolve(); return; }
      var timer = setTimeout(done, ms);
      function done() {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', done);
        resolve();
      }
      if (signal) signal.addEventListener('abort', done, { once: true });
    });
  }

  function createClient(handlers) {
    var cid = getBaseCid();
    var nick = defaultNick();
    var jfUser = null;
    var isAdmin = false;
    var lastId = 0;
    var epoch = 0;
    var started = false;
    var stopped = false;
    var paused = false;
    var initialized = false;
    var runId = 0;
    var ctrl = null;
    var seen = [];
    var seenSet = {};
    var lastTypingSent = 0;
    var typingTimer = null;
    var authBlocked = false;

    function effectiveNick() {
      return jfUser || nick;
    }

    function setAuthBlocked(blocked) {
      authBlocked = blocked;
      if (handlers.onAuthRequired) handlers.onAuthRequired(!!blocked);
    }

    function markSeen(id) {
      if (seenSet[id]) return false;
      seenSet[id] = true;
      seen.push(id);
      if (seen.length > 800) {
        var old = seen.splice(0, 400);
        for (var i = 0; i < old.length; i++) delete seenSet[old[i]];
      }
      return true;
    }

    function applyMeta(d) {
      if (typeof d.online === 'number' && handlers.onPresence) handlers.onPresence(d.online);
      if (handlers.onTyping && d.typing) handlers.onTyping(d.typing);
      if (handlers.onStatus) handlers.onStatus('online');
      var newJf = d.user || null;
      if (newJf !== jfUser) {
        jfUser = newJf;
        if (handlers.onUser) handlers.onUser(jfUser);
      }
      var newAdmin = !!d.admin;
      if (newAdmin !== isAdmin) {
        isAdmin = newAdmin;
        if (handlers.onAdmin) handlers.onAdmin(isAdmin);
      }
    }

    function handleSnapshot(d, replaceAll) {
      if (authBlocked) setAuthBlocked(false);
      applyMeta(d);
      var list = (d.messages || []).slice().sort(function (a, b) { return a.id - b.id; });
      if (replaceAll) {
        seen = [];
        seenSet = {};
        for (var i = 0; i < list.length; i++) markSeen(list[i].id);
        if (handlers.onReplaceHistory) handlers.onReplaceHistory(list);
      } else {
        for (var j = 0; j < list.length; j++) {
          if (markSeen(list[j].id) && handlers.onMessage) handlers.onMessage(list[j]);
        }
      }
      if (typeof d.last_id === 'number' && d.last_id > lastId) lastId = d.last_id;
      if (typeof d.epoch === 'number') epoch = d.epoch;
      initialized = true;
    }

    function fetchPoll(sinceParam, timeoutMs, signal) {
      var url = BASE + '/poll?cid=' + encodeURIComponent(cid) + '&timeout=' + timeoutMs;
      if (sinceParam !== null && sinceParam !== undefined) url += '&since=' + encodeURIComponent(sinceParam);
      if (epoch) url += '&epoch=' + encodeURIComponent(epoch);
      return fetch(url, {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: buildHeaders({}),
        signal: signal
      }).then(function (r) {
        if (r.status === 401 || r.status === 403) {
          var err = new Error('poll http ' + r.status);
          err.authRequired = true;
          throw err;
        }
        if (!r.ok) throw new Error('poll http ' + r.status);
        return r.json();
      });
    }

    function loop(myRun, initialFetch) {
      function alive() { return myRun === runId && !stopped && !paused; }

      function iterate() {
        if (!alive()) return;
        var signal = ctrl.signal;
        var p;
        if (initialFetch) {
          initialFetch = false;
          p = fetchPoll(null, 0, signal).then(function (d) {
            if (alive()) handleSnapshot(d, true);
          });
        } else {
          p = fetchPoll(lastId, 12000, signal).then(function (d) {
            if (!alive()) return;
            var epochChanged = typeof d.epoch === 'number' && epoch && d.epoch !== epoch;
            handleSnapshot(d, epochChanged);
          });
        }

        p.then(function () {
          if (!alive()) return;
          iterate();
        }).catch(function (err) {
          if (!alive() || (err && err.name === 'AbortError')) return;
          if (err && err.authRequired) {
            setAuthBlocked(true);
            if (handlers.onStatus) handlers.onStatus('reconnecting');
            abortableSleep(15000, ctrl ? ctrl.signal : null).then(function () {
              if (alive()) iterate();
            });
            return;
          }
          fails++;
          if (handlers.onStatus) handlers.onStatus('reconnecting');
          var delay = Math.min(20000, 1200 * Math.pow(1.6, Math.min(fails, 5)));
          abortableSleep(delay, ctrl ? ctrl.signal : null).then(function () {
            if (alive()) iterate();
          });
        });
      }

      var fails = 0;
      iterate();
    }

    var lastToken = getJfToken();
    var authTimer = null;

    function quickRefreshAuthAndLoop() {
      if (stopped || paused) return;
      runId++;
      var myRun = runId;
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
      ctrl = new AbortController();
      var signal = ctrl.signal;
      if (handlers.onStatus) handlers.onStatus('reconnecting');
      fetchPoll(null, 0, signal).then(function (d) {
        if (myRun !== runId || stopped || paused) return;
        handleSnapshot(d, true);
        loop(myRun, false);
      }).catch(function (err) {
        if (myRun !== runId || stopped || paused || (err && err.name === 'AbortError')) return;
        if (err && err.authRequired) setAuthBlocked(true);
        loop(myRun, false);
      });
    }

    function checkAuthChanged() {
      if (stopped || paused) return;
      var t = getJfToken();
      if (t !== lastToken) {
        lastToken = t;
        quickRefreshAuthAndLoop();
      }
    }

    function startAuthWatcher() {
      if (authTimer) return;
      authTimer = setInterval(checkAuthChanged, 1000);
    }

    function stopAuthWatcher() {
      if (authTimer) { clearInterval(authTimer); authTimer = null; }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) checkAuthChanged();
      });
      window.addEventListener('focus', function () { checkAuthChanged(); });
    }

    function start() {
      if (started && !paused) return;
      stopped = false;
      paused = false;
      started = true;
      lastToken = getJfToken();
      runId++;
      startAuthWatcher();
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
      ctrl = new AbortController();
      if (handlers.onStatus) handlers.onStatus('reconnecting');
      loop(runId, !initialized);
    }

    function resume() {
      if (!started) { start(); return; }
      if (!paused) return;
      paused = false;
      stopped = false;
      lastToken = getJfToken();
      startAuthWatcher();
      runId++;
      var myRun = runId;
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
      ctrl = new AbortController();
      var hadHistory = initialized;
      var signal = ctrl.signal;
      fetchPoll(hadHistory ? lastId : null, 0, signal).then(function (d) {
        if (myRun !== runId || stopped || paused) return;
        var epochChanged = typeof d.epoch === 'number' && epoch && d.epoch !== epoch;
        handleSnapshot(d, !hadHistory || epochChanged);
        loop(myRun, false);
      }).catch(function (err) {
        if (myRun !== runId || stopped || paused) return;
        if (err && err.authRequired) setAuthBlocked(true);
        loop(myRun, false);
      });
    }

    function pause() {
      paused = true;
      runId++;
      if (typingTimer) { clearTimeout(typingTimer); typingTimer = null; }
      stopAuthWatcher();
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
      ctrl = null;
    }

    function stop() {
      stopped = true;
      started = false;
      paused = false;
      runId++;
      if (typingTimer) { clearTimeout(typingTimer); typingTimer = null; }
      stopAuthWatcher();
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
      ctrl = null;
    }

    function handleSendResult(r, d) {
      if (r.status === 401 || r.status === 403 || (d && d.code === 'auth_required')) {
        setAuthBlocked(true);
        return { ok: false, code: 'auth_required', error: t('err_auth_required') };
      }
      if (!r.ok && !d) throw new Error('send http ' + r.status);
      d = d || { ok: false };
      if (d && d.ok && d.message) {
        if (typingTimer) { clearTimeout(typingTimer); typingTimer = null; }
        lastTypingSent = Date.now();
        if (markSeen(d.message.id) && handlers.onMessage) handlers.onMessage(d.message);
        return { ok: true };
      }
      var code = d && d.code;
      var localized = code ? t('err_' + code) : null;
      var errMsg = (localized && localized !== 'err_' + code) ? localized : ((d && d.error) || t('sendFailed'));
      return { ok: false, code: code || null, error: errMsg };
    }

    function send(text) {
      text = (text || '').trim();
      if (!text) return Promise.resolve({ ok: false, code: 'empty', error: t('err_empty') });
      return fetch(BASE + '/send', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ cid: cid, nick: nick, text: text })
      }).then(function (r) {
        return r.json().catch(function () { return null; }).then(function (d) { return handleSendResult(r, d); });
      });
    }

    function sendImage(file, caption) {
      if (!file) return Promise.resolve({ ok: false, code: 'empty', error: t('err_empty') });
      var maxBytes = 5 * 1024 * 1024;
      if (file.size > maxBytes) return Promise.resolve({ ok: false, code: 'too_large', error: t('photoTooBig') });
      var type = (file.type || '').toLowerCase();
      var okType = type === 'image/jpeg' || type === 'image/png' || type === 'image/gif' || type === 'image/webp';
      if (!okType && !/\.(jpe?g|png|gif|webp)$/i.test(file.name || '')) {
        return Promise.resolve({ ok: false, code: 'bad_image', error: t('photoBadType') });
      }
      var fd = new FormData();
      fd.append('cid', cid);
      fd.append('nick', nick);
      fd.append('text', (caption || '').trim());
      fd.append('file', file, file.name || 'photo.jpg');
      return fetch(BASE + '/send-image', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildHeaders(),
        body: fd
      }).then(function (r) {
        if (r.status === 404 || r.status === 405) {
          return { ok: false, code: 'unsupported', error: t('photoNeedsUpdate') };
        }
        return r.json().catch(function () { return null; }).then(function (d) { return handleSendResult(r, d); });
      });
    }

    function setNick(n) {
      if (jfUser) return;
      n = (n || '').trim().slice(0, 24);
      if (!n) n = t('guest');
      nick = n;
      safeSet('watchchat_nick', n);
    }

    function sendTypingNow() {
      if (authBlocked) return;
      fetch(BASE + '/typing', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ cid: cid, nick: effectiveNick() })
      }).catch(function () {});
    }

    function typing() {
      var now = Date.now();
      var elapsed = now - lastTypingSent;
      if (elapsed >= 2500) {
        lastTypingSent = now;
        sendTypingNow();
      } else if (!typingTimer) {
        typingTimer = setTimeout(function () {
          typingTimer = null;
          if (stopped || paused) return;
          lastTypingSent = Date.now();
          sendTypingNow();
        }, Math.max(50, 2500 - elapsed));
      }
    }

    function clearHistory() {
      return fetch(BASE + '/clear', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildHeaders({ 'Content-Type': 'application/json' }),
        body: '{}'
      }).then(function (r) { return r.ok; }).catch(function () { return false; });
    }

    return {
      start: start,
      resume: resume,
      pause: pause,
      stop: stop,
      send: send,
      sendImage: sendImage,
      setNick: setNick,
      typing: typing,
      clearHistory: clearHistory,
      effectiveNick: effectiveNick,
      getNick: function () { return nick; },
      getJfUser: function () { return jfUser; }
    };
  }

  function nearBottom(el) {
    return el.scrollHeight - el.scrollTop - el.clientHeight < 90;
  }

  var COLORS = ['#7dd3fc', '#f9a8d4', '#a7f3d0', '#fcd34d', '#c4b5fd', '#fca5a5', '#fdba74', '#99f6e4', '#bef264', '#93c5fd'];
  function nickColor(nick) {
    var h = 0;
    for (var i = 0; i < nick.length; i++) h = ((h << 5) - h + nick.charCodeAt(i)) | 0;
    return COLORS[Math.abs(h) % COLORS.length];
  }

  function fmtTime(ts) {
    var d = new Date(ts * 1000);
    var h = String(d.getHours()).padStart(2, '0');
    var m = String(d.getMinutes()).padStart(2, '0');
    return h + ':' + m;
  }

  function appendRichText(container, text) {
    var re = /(https?:\/\/[^\s<>"']+)/g;
    var last = 0, m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) container.appendChild(document.createTextNode(text.slice(last, m.index)));
      var a = document.createElement('a');
      a.href = m[1];
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = m[1];
      a.addEventListener('click', function (e) { e.stopPropagation(); });
      container.appendChild(a);
      last = m.index + m[1].length;
    }
    if (last < text.length) container.appendChild(document.createTextNode(text.slice(last)));
  }

  function openImageModal(src, alt) {
    var modal = document.createElement('div');
    modal.className = 'wc-img-modal';
    var img = document.createElement('img');
    img.src = src;
    img.alt = alt || '';
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'wc-img-modal-close';
    closeBtn.textContent = '×';
    function close() {
      if (modal.parentNode) modal.parentNode.removeChild(modal);
      document.removeEventListener('keydown', onKey, true);
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    }
    modal.addEventListener('click', function (e) { if (e.target === modal || e.target === closeBtn) close(); });
    document.addEventListener('keydown', onKey, true);
    modal.appendChild(img);
    modal.appendChild(closeBtn);
    (document.body || document.documentElement).appendChild(modal);
  }

  function buildMessageNode(m, selfNick) {
    var isOwn = (m.nick === selfNick) || (m.self === true);
    var wrap = document.createElement('div');
    wrap.className = 'wc-m' + (isOwn ? ' wc-own' : '');
    wrap.setAttribute('data-mid', String(m.id));
    wrap.setAttribute('data-nick', m.nick || '');

    var head = document.createElement('div');
    head.className = 'wc-mh';
    var nickEl = document.createElement('span');
    nickEl.className = 'wc-mn';
    nickEl.style.color = isOwn ? '#7dd8f8' : nickColor(m.nick || '');
    nickEl.textContent = m.nick || t('guest');
    var tEl = document.createElement('span');
    tEl.className = 'wc-mt';
    tEl.textContent = fmtTime(m.ts || (Date.now() / 1000));
    head.appendChild(nickEl);
    head.appendChild(tEl);

    var body = document.createElement('div');
    body.className = 'wc-mb';

    var imgSrc = (m && m.kind === 'image' && typeof m.image === 'string') ? m.image : '';
    if (imgSrc) {
      var imgWrap = document.createElement('div');
      imgWrap.className = 'wc-img-wrap';
      var img = document.createElement('img');
      img.className = 'wc-img';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = (m.text || 'photo');
      img.src = imgSrc;
      img.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openImageModal(imgSrc, img.alt);
      });
      imgWrap.appendChild(img);
      body.appendChild(imgWrap);
      if (m.text) {
        var cap = document.createElement('div');
        cap.className = 'wc-img-cap';
        appendRichText(cap, m.text || '');
        body.appendChild(cap);
      }
    } else {
      appendRichText(body, m.text || '');
    }

    wrap.appendChild(head);
    wrap.appendChild(body);
    return wrap;
  }

  function insertSorted(root, node, id) {
    var ch = root.children;
    for (var i = 0; i < ch.length; i++) {
      var cid = parseInt(ch[i].getAttribute('data-mid') || '0', 10);
      if (cid > 0 && cid > id) {
        root.insertBefore(node, ch[i]);
        return;
      }
    }
    root.appendChild(node);
  }

  function blockBubbleEvents(el, onEscape) {
    var types = ['keydown', 'keyup', 'keypress', 'click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'contextmenu'];
    types.forEach(function (type) {
      el.addEventListener(type, function (e) {
        if (type === 'keydown' && e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          if (onEscape) onEscape(e);
          return;
        }
        e.stopPropagation();
      }, false);
    });
  }

  /* ---------------- Messenger bridge config & popovers ---------------- */
  var MSGR_SESSION_KEY = 'watchchat_msgr_cfg_v2';
  var msgrState = { cfg: { enabled: false, groupUrl: '', inviteUrl: '' }, fetchedAt: 0, inflight: null, listeners: [] };
  var openMsgrPops = [];

  function cleanHttpUrl(u) {
    if (typeof u !== 'string') return '';
    u = u.trim();
    if (!u || u.length > 2048 || /\s/.test(u)) return '';
    if (!/^https?:\/\//i.test(u)) return '';
    return u;
  }

  function closeAllMsgrPops(restoreFocus) {
    if (!openMsgrPops.length) return false;
    var list = openMsgrPops.slice();
    for (var i = 0; i < list.length; i++) {
      try { list[i].close(!!restoreFocus); } catch (e) {}
    }
    openMsgrPops.length = 0;
    return true;
  }

  function closeOtherMsgrPops(keep) {
    var list = openMsgrPops.slice();
    for (var i = 0; i < list.length; i++) {
      if (list[i] !== keep) { try { list[i].close(false); } catch (e) {} }
    }
  }

  (function restoreMsgrSessionCache() {
    try {
      var raw = window.sessionStorage ? window.sessionStorage.getItem(MSGR_SESSION_KEY) : null;
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.cfg && Date.now() - (parsed.ts || 0) < 10 * 60 * 1000) {
        var g = cleanHttpUrl(parsed.cfg.groupUrl);
        var inv = cleanHttpUrl(parsed.cfg.inviteUrl);
        if (g || inv) msgrState.cfg = { enabled: parsed.cfg.enabled !== false, groupUrl: g, inviteUrl: inv };
      }
    } catch (e) {}
  })();

  function fetchJsonWithTimeout(url, timeoutMs, opts) {
    opts = opts || {};
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = null;
    var fetchOpts = { cache: 'no-store', credentials: opts.credentials || 'omit', headers: opts.headers || { Accept: 'application/json' } };
    if (ctrl) fetchOpts.signal = ctrl.signal;
    var p = fetch(url, fetchOpts).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var ct = (r.headers && r.headers.get('content-type')) || '';
      if (ct.toLowerCase().indexOf('json') === -1) throw new Error('not json');
      return r.json();
    });
    var timeoutP = new Promise(function (_, reject) {
      timer = setTimeout(function () { if (ctrl) ctrl.abort(); reject(new Error('timeout')); }, timeoutMs);
    });
    return Promise.race([p, timeoutP]).then(function (v) { clearTimeout(timer); return v; }, function (e) { clearTimeout(timer); throw e; });
  }

  function refreshMsgrConfig(force) {
    var now = Date.now();
    if (msgrState.inflight) return msgrState.inflight;
    if (!force && now - msgrState.fetchedAt < 30000) return Promise.resolve(msgrState.cfg);

    var tasks = [];

    // 1. Plugin server endpoint (present in WatchChat 1.2.0+; older DLLs return HTML and get skipped).
    var serverP = fetchJsonWithTimeout(BASE + '/messenger', 3500, { credentials: 'same-origin' })
      .then(function (d) { return (d && typeof d === 'object') ? d : null; })
      .catch(function () { return null; });
    tasks.push(serverP);

    // 2. Local bridge read-only endpoint (HTTP only, to avoid mixed-content blocks on HTTPS pages).
    var bridgeP = Promise.resolve(null);
    if (window.location && window.location.protocol !== 'https:' && window.location.hostname) {
      bridgeP = fetchJsonWithTimeout('http://' + window.location.hostname + ':18992/bridge-info', 1800, { credentials: 'omit' })
        .then(function (d) { return (d && d.bridge === true) ? d : null; })
        .catch(function () { return null; });
    }
    tasks.push(bridgeP);

    msgrState.inflight = Promise.all(tasks).then(function (res) {
      msgrState.inflight = null;
      var srv = res[0], br = res[1];
      var ov = (window.WC_MESSENGER && typeof window.WC_MESSENGER === 'object') ? window.WC_MESSENGER : null;
      var prev = msgrState.cfg || {};
      // Priority: admin plugin settings (/WatchChat/messenger) -> window.WC_MESSENGER -> local bridge /bridge-info.
      var srvGroup = srv ? cleanHttpUrl(srv.groupUrl) : '';
      var srvInvite = srv ? cleanHttpUrl(srv.inviteUrl) : '';
      var ovGroup = ov ? cleanHttpUrl(ov.groupUrl) : '';
      var ovInvite = ov ? cleanHttpUrl(ov.inviteUrl) : '';
      var brGroup = br ? cleanHttpUrl(br.groupUrl) : '';
      var brInvite = br ? cleanHttpUrl(br.inviteUrl) : '';
      var groupUrl = srvGroup || ovGroup || brGroup || prev.groupUrl || '';
      var inviteUrl = srvInvite || ovInvite || brInvite || prev.inviteUrl || '';
      var disabled = (ov && ov.enabled === false) || (srv && srv.enabled === false);
      var cfg = { enabled: !disabled && !!(groupUrl || inviteUrl), groupUrl: groupUrl, inviteUrl: inviteUrl };
      msgrState.cfg = cfg;
      msgrState.fetchedAt = Date.now();
      try {
        if (window.sessionStorage) window.sessionStorage.setItem(MSGR_SESSION_KEY, JSON.stringify({ ts: Date.now(), cfg: cfg }));
      } catch (e) {}
      for (var i = msgrState.listeners.length - 1; i >= 0; i--) {
        try { msgrState.listeners[i](cfg); } catch (e) {}
      }
      return cfg;
    }, function () { msgrState.inflight = null; return msgrState.cfg; });

    return msgrState.inflight;
  }

  function legacyCopyText(text, container) {
    return new Promise(function (resolve, reject) {
      var ta = null;
      try {
        ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'readonly');
        ta.tabIndex = -1;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;padding:0;border:0;margin:0;';
        (container || document.body).appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, text.length);
        var ok = document.execCommand('copy');
        ta.parentNode.removeChild(ta);
        if (ok) resolve(); else reject(new Error('execCommand failed'));
      } catch (e) {
        if (ta && ta.parentNode) ta.parentNode.removeChild(ta);
        reject(e);
      }
    });
  }

  function copyTextSafe(text, container) {
    if (window.isSecureContext && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopyText(text, container); });
    }
    return legacyCopyText(text, container);
  }

  // Build the shared chat UI inside a container element. Returns controller handle.
  function createChatBox(container, mode, extraCallbacks) {
    ensureStyle();
    container.innerHTML = '';

    var root = document.createElement('div');
    root.className = 'wc-root wc-mode-' + mode;
    root.style.cssText = 'width:100%;height:100%;display:flex;flex-direction:column;';

    var isOverlay = mode === 'overlay';
    var actionsHtml = isOverlay
      ? [
          '<button class="wc-btn wc-act-msgr" type="button" style="display:none">' + SVG.msgr + '</button>',
          '<button class="wc-btn wc-act-size" type="button">' + SIZE_ICONS.compact + '</button>',
          '<button class="wc-btn wc-alpha-btn wc-act-alpha" type="button">60%</button>',
          '<button class="wc-btn wc-act-dock" type="button">' + SVG.dock + '</button>',
          '<button class="wc-btn wc-act-clear" type="button" style="display:none">' + SVG.trash + '</button>',
          '<button class="wc-btn wc-act-min" type="button">' + SVG.close + '</button>'
        ].join('')
      : [
          '<button class="wc-btn wc-act-msgr" type="button" style="display:none">' + SVG.msgr + '</button>',
          (mode !== 'fullpage' ? '<a class="wc-btn wc-act-open" href="/WatchChat/" target="_blank" rel="noopener">' + SVG.open + '</a>' : ''),
          '<button class="wc-btn wc-act-clear" type="button" style="display:none">' + SVG.trash + '</button>'
        ].join('');

    var box = document.createElement('div');
    box.className = 'wc-box' + (mode === 'fullpage' ? ' wc-full' : '');
    box.style.flex = '1 1 auto';
    box.style.minHeight = '0';
    box.innerHTML = [
      '<div class="wc-head">',
      '  <div class="wc-title"><span class="wc-title-ico">' + SVG.chat + '</span><span class="wc-title-text"></span><span class="wc-dot"></span><span class="wc-online"></span></div>',
      '  <div class="wc-actions">' + actionsHtml + '</div>',
      '</div>',
      '<div class="wc-nickrow"><span class="wc-nicklabel"></span><input class="wc-nick" type="text" maxlength="24" autocomplete="off" spellcheck="false"><span class="wc-lockhint" style="display:none">Jellyfin</span></div>',
      '<div class="wc-msgs"><div class="wc-empty"></div></div>',
      '<div class="wc-typing" style="display:none"></div>',
      '<div class="wc-err" style="display:none"></div>',
      '<div class="wc-authbar" style="display:none"></div>',
      '<form class="wc-form" autocomplete="off">',
      '  <input class="wc-file-input" type="file" accept="image/jpeg,image/png,image/gif,image/webp,image/*" tabindex="-1" aria-hidden="true">',
      '  <button class="wc-btn wc-attach" type="button">' + SVG.photo + '</button>',
      '  <textarea class="wc-input" rows="1" maxlength="1000" spellcheck="true"></textarea>',
      '  <button class="wc-send" type="submit">' + SVG.send + '</button>',
      '</form>'
    ].join('');

    root.appendChild(box);
    container.appendChild(root);

    var dot = box.querySelector('.wc-dot');
    var onlineEl = box.querySelector('.wc-online');
    var nickInput = box.querySelector('.wc-nick');
    var lockHint = box.querySelector('.wc-lockhint');
    var msgsEl = box.querySelector('.wc-msgs');
    var typingEl = box.querySelector('.wc-typing');
    var errEl = box.querySelector('.wc-err');
    var authBar = box.querySelector('.wc-authbar');
    var form = box.querySelector('.wc-form');
    var fileInput = box.querySelector('.wc-file-input');
    var attachBtn = box.querySelector('.wc-attach');
    var input = box.querySelector('.wc-input');
    var sendBtn = box.querySelector('.wc-send');
    var clearBtn = box.querySelector('.wc-act-clear');
    var minBtn = box.querySelector('.wc-act-min');
    var openLink = box.querySelector('.wc-act-open');
    var sizeBtn = box.querySelector('.wc-act-size');
    var alphaBtn = box.querySelector('.wc-act-alpha');
    var dockBtn = box.querySelector('.wc-act-dock');
    var titleText = box.querySelector('.wc-title-text');
    var titleWrap = box.querySelector('.wc-title');
    var nickLabel = box.querySelector('.wc-nicklabel');
    var msgrBtn = box.querySelector('.wc-act-msgr');

    /* Popover lives in container (outside box's overflow:hidden/backdrop-filter, inside panelWrap
       so it follows into fullscreen and never triggers overlay auto-collapse). */
    var pop = document.createElement('div');
    pop.className = 'wc-msgr-pop';
    pop.setAttribute('role', 'dialog');
    pop.innerHTML = [
      '<div class="wc-msgr-head"><span class="wc-msgr-title"></span><button type="button" class="wc-msgr-close" aria-label="Close">×</button></div>',
      '<p class="wc-msgr-hint"></p>',
      '<a class="wc-msgr-open-btn" href="#" target="_blank" rel="noopener">' + SVG.msgr + '<span class="wc-msgr-open-txt"></span></a>',
      '<a class="wc-msgr-row-btn wc-msgr-join-btn" href="#" target="_blank" rel="noopener"><span class="wc-msgr-join-txt"></span></a>',
      '<button type="button" class="wc-msgr-row-btn wc-msgr-copy-btn"></button>'
    ].join('');
    (container || document.body || document.documentElement).appendChild(pop);

    var popTitle = pop.querySelector('.wc-msgr-title');
    var popHint = pop.querySelector('.wc-msgr-hint');
    var popOpenBtn = pop.querySelector('.wc-msgr-open-btn');
    var popOpenTxt = pop.querySelector('.wc-msgr-open-txt');
    var popJoinBtn = pop.querySelector('.wc-msgr-join-btn');
    var popJoinTxt = pop.querySelector('.wc-msgr-join-txt');
    var popCopyBtn = pop.querySelector('.wc-msgr-copy-btn');
    var popCloseBtn = pop.querySelector('.wc-msgr-close');
    var popEntry = { close: null };
    var copyResetTimer = null;
    var msgrCfgDirty = true;

    function positionMsgrPop() {
      if (!pop.classList.contains('open') || !msgrBtn) return;
      var r = msgrBtn.getBoundingClientRect();
      var pw = pop.offsetWidth || 268;
      var ph = pop.offsetHeight || 210;
      var vw = window.innerWidth || document.documentElement.clientWidth || 1024;
      var vh = window.innerHeight || document.documentElement.clientHeight || 768;
      var left = r.right - pw;
      if (left < 8) left = 8;
      if (left + pw > vw - 8) left = Math.max(8, vw - pw - 8);
      var top = r.bottom + 6;
      if (top + ph > vh - 8 && r.top - ph - 6 >= 8) top = r.top - ph - 6;
      if (top + ph > vh - 8) top = Math.max(8, vh - ph - 8);
      pop.style.left = Math.round(left) + 'px';
      pop.style.top = Math.round(top) + 'px';
    }

    function updateMsgrUi() {
      var cfg = msgrState.cfg || { enabled: false, groupUrl: '', inviteUrl: '' };
      var show = !!cfg.enabled && !!(cfg.groupUrl || cfg.inviteUrl);
      if (msgrBtn) {
        msgrBtn.style.display = show ? '' : 'none';
        msgrBtn.title = t('msgrBtn');
        msgrBtn.setAttribute('aria-label', t('msgrBtn'));
      }
      if (!show && pop.classList.contains('open')) closeMsgrPop(false);
      popTitle.textContent = t('msgrTitle');
      popHint.textContent = t('msgrHint');
      popOpenTxt.textContent = t('msgrOpen');
      popOpenBtn.style.display = cfg.groupUrl ? '' : 'none';
      if (cfg.groupUrl) popOpenBtn.setAttribute('href', cfg.groupUrl); else popOpenBtn.removeAttribute('href');
      popJoinTxt.textContent = t('msgrJoin');
      popJoinBtn.style.display = cfg.inviteUrl ? '' : 'none';
      if (cfg.inviteUrl) popJoinBtn.setAttribute('href', cfg.inviteUrl); else popJoinBtn.removeAttribute('href');
      popCopyBtn.style.display = cfg.inviteUrl ? '' : 'none';
      if (!popCopyBtn.classList.contains('wc-msgr-copied')) popCopyBtn.textContent = t('msgrCopyInvite');
    }

    function closeMsgrPop(restoreFocus) {
      var wasOpen = pop.classList.contains('open');
      pop.classList.remove('open');
      if (msgrBtn) msgrBtn.classList.remove('wc-msgr-active');
      var idx = openMsgrPops.indexOf(popEntry);
      if (idx !== -1) openMsgrPops.splice(idx, 1);
      if (wasOpen && restoreFocus) {
        try { input.focus({ preventScroll: true }); } catch (e) {}
      }
      return wasOpen;
    }
    popEntry.close = closeMsgrPop;

    function openMsgrPop() {
      if (!msgrBtn || msgrBtn.style.display === 'none') return;
      closeOtherMsgrPops(popEntry);
      updateMsgrUi();
      pop.classList.add('open');
      msgrBtn.classList.add('wc-msgr-active');
      if (openMsgrPops.indexOf(popEntry) === -1) openMsgrPops.push(popEntry);
      positionMsgrPop();
      if (Date.now() - (msgrState.fetchedAt || 0) > 30000) {
        refreshMsgrConfig(true).then(function () { if (pop.classList.contains('open')) positionMsgrPop(); });
      }
    }

    if (msgrBtn) {
      msgrBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (pop.classList.contains('open')) closeMsgrPop(false); else openMsgrPop();
      });
    }
    pop.addEventListener('click', function (e) {
      // Keep clicks inside popover from reaching player/page handlers.
      e.stopPropagation();
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (a && a.getAttribute('href') !== '#') closeMsgrPop(false);
    });
    pop.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    pop.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    if (popCloseBtn) popCloseBtn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); closeMsgrPop(true);
    });
    popCopyBtn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var cfg = msgrState.cfg || {};
      if (!cfg.inviteUrl) return;
      copyTextSafe(cfg.inviteUrl, pop).then(function () {
        popCopyBtn.classList.add('wc-msgr-copied');
        popCopyBtn.textContent = t('msgrCopied');
        clearTimeout(copyResetTimer);
        copyResetTimer = setTimeout(function () {
          popCopyBtn.classList.remove('wc-msgr-copied');
          popCopyBtn.textContent = t('msgrCopyInvite');
        }, 2300);
      }).catch(function () {
        popCopyBtn.textContent = t('msgrCopyFailed');
        clearTimeout(copyResetTimer);
        copyResetTimer = setTimeout(function () { popCopyBtn.textContent = t('msgrCopyInvite'); }, 2600);
      });
      try { popCopyBtn.focus({ preventScroll: true }); } catch (err) {}
    });

    function onDocPointerDownForMsgr(e) {
      if (!pop.classList.contains('open')) return;
      var tEl = e.target;
      if (tEl && pop.contains(tEl)) return;
      if (tEl && msgrBtn && msgrBtn.contains(tEl)) return;
      closeMsgrPop(false);
    }
    function onWinResizeForMsgr() { closeMsgrPop(false); }
    document.addEventListener('pointerdown', onDocPointerDownForMsgr, true);
    window.addEventListener('resize', onWinResizeForMsgr);
    document.addEventListener('fullscreenchange', onWinResizeForMsgr);
    msgrState.listeners.push(updateMsgrUi);
    updateMsgrUi();
    refreshMsgrConfig(false);

    nickInput.value = defaultNick();
    var selfNick = nickInput.value;
    var isAuthBlocked = false;
    var isUserAdmin = false;
    var lastTypingNames = [];
    var lastOnlineCount = null;

    function emptyLabel() {
      return isAuthBlocked ? t('authRequiredBanner') : t('emptyChat');
    }

    function renderTypingLine() {
      if (lastTypingNames && lastTypingNames.length) {
        var txt = lastTypingNames.slice(0, 3).join(', ');
        typingEl.textContent = txt + (lastTypingNames.length === 1 ? t('typingOne') : t('typingMany'));
        typingEl.style.display = isAuthBlocked ? 'none' : 'block';
      } else {
        typingEl.textContent = '';
        typingEl.style.display = 'none';
      }
    }

    function refreshOverlayBtns() {
      if (!isOverlay || !extraCallbacks || !extraCallbacks.getOverlayPrefs) return;
      var p = extraCallbacks.getOverlayPrefs();
      if (sizeBtn) {
        sizeBtn.innerHTML = SIZE_ICONS[p.size] || SIZE_ICONS.compact;
        sizeBtn.title = t('sizeTitle') + t('size_' + p.size) + t('changeHint');
        sizeBtn.setAttribute('aria-label', sizeBtn.title);
      }
      if (alphaBtn) {
        alphaBtn.textContent = p.alpha + '%';
        alphaBtn.title = t('alphaTitle') + p.alpha + '%' + t('changeHint');
        alphaBtn.setAttribute('aria-label', alphaBtn.title);
      }
      if (dockBtn) {
        dockBtn.title = p.side === 'left' ? t('dockRightTitle') : t('dockLeftTitle');
        dockBtn.setAttribute('aria-label', dockBtn.title);
      }
    }

    function applyTexts() {
      titleText.textContent = t('chat');
      if (openLink) openLink.title = t('openInTab');
      if (clearBtn) clearBtn.title = t('clearTitle');
      if (minBtn) minBtn.title = isOverlay ? t('close') : t('minimize');
      nickLabel.textContent = t('nameLabel');
      lockHint.title = t('nickFromProfile');
      if (attachBtn) { attachBtn.title = t('photoBtn'); attachBtn.setAttribute('aria-label', t('photoBtn')); }
      sendBtn.title = t('sendTitle');
      input.placeholder = isAuthBlocked ? t('authRequiredPlaceholder') : t('inputPlaceholder');
      var emp = msgsEl.querySelector('.wc-empty');
      if (emp) emp.textContent = emptyLabel();
      if (lastOnlineCount !== null) onlineEl.textContent = '· ' + lastOnlineCount + t('onlineSuffix');
      renderTypingLine();
      refreshOverlayBtns();
      updateMsgrUi();
      if (isOverlay && titleWrap) titleWrap.title = t('dragTitle');
    }
    applyTexts();
    boxRefreshers.push(applyTexts);

    function refreshOwnBubbles() {
      var all = msgsEl.querySelectorAll('.wc-m');
      for (var i = 0; i < all.length; i++) {
        var n = all[i].getAttribute('data-nick') || '';
        all[i].classList.toggle('wc-own', !!selfNick && n === selfNick);
      }
    }

    if (openLink) openLink.addEventListener('click', function (e) { e.stopPropagation(); });
    if (minBtn) minBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (extraCallbacks && extraCallbacks.onMinimize) extraCallbacks.onMinimize();
    });
    if (sizeBtn) sizeBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (extraCallbacks && extraCallbacks.onCycleSize) extraCallbacks.onCycleSize();
      refreshOverlayBtns();
    });
    if (alphaBtn) alphaBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (extraCallbacks && extraCallbacks.onCycleAlpha) extraCallbacks.onCycleAlpha();
      refreshOverlayBtns();
    });
    if (dockBtn) dockBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (extraCallbacks && extraCallbacks.onToggleSide) extraCallbacks.onToggleSide();
      refreshOverlayBtns();
    });

    var errTimer = null;
    function showError(msg) {
      if (!msg) return;
      errEl.textContent = msg;
      errEl.style.display = 'block';
      clearTimeout(errTimer);
      errTimer = setTimeout(function () { errEl.style.display = 'none'; }, 5000);
    }

    function clearEmpty() {
      var emp = msgsEl.querySelector('.wc-empty');
      if (emp && emp.parentNode) emp.parentNode.removeChild(emp);
    }

    function renderHistory(items) {
      msgsEl.innerHTML = '';
      var emp = document.createElement('div');
      emp.className = 'wc-empty';
      emp.textContent = emptyLabel();
      msgsEl.appendChild(emp);
      for (var i = 0; i < items.length; i++) {
        insertSorted(msgsEl, buildMessageNode(items[i], selfNick), items[i].id);
      }
      if (items.length) clearEmpty();
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }

    function appendMessage(m) {
      var stick = nearBottom(msgsEl);
      insertSorted(msgsEl, buildMessageNode(m, selfNick), m.id);
      clearEmpty();
      if (stick) msgsEl.scrollTop = msgsEl.scrollHeight;
      if (extraCallbacks && extraCallbacks.onIncoming) extraCallbacks.onIncoming(m);
      // Trim DOM to a reasonable cap so days-long sessions stay fast.
      while (msgsEl.querySelectorAll('.wc-m').length > 400) {
        var firstM = msgsEl.querySelector('.wc-m');
        if (!firstM) break;
        firstM.parentNode.removeChild(firstM);
      }
    }

    function autoresize() {
      var minH = isOverlay ? 30 : 40;
      var maxH = isOverlay ? 80 : 120;
      input.style.height = 'auto';
      input.style.height = Math.min(maxH, Math.max(minH, input.scrollHeight)) + 'px';
    }

    input.addEventListener('input', function () {
      autoresize();
      client.typing();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        e.stopPropagation();
        submitForm();
      }
    });
    // Avoid player shortcuts even for keys pressed while textarea focused.
    input.addEventListener('keypress', function (e) { e.stopPropagation(); });

    function submitForm() {
      var text = input.value.trim();
      if (!text) return;
      client.setNick(nickInput.value);
      selfNick = client.effectiveNick();
      sendBtn.disabled = true;
      if (attachBtn) attachBtn.disabled = true;
      client.send(text).then(function (res) {
        sendBtn.disabled = isAuthBlocked;
        if (attachBtn) attachBtn.disabled = isAuthBlocked;
        if (res && res.ok) {
          input.value = '';
          autoresize();
        } else {
          showError((res && res.error) || t('sendFailed'));
        }
        if (!isAuthBlocked && (mode !== 'overlay' || (extraCallbacks && extraCallbacks.isOverlayOpen && extraCallbacks.isOverlayOpen()))) input.focus();
      }).catch(function () {
        sendBtn.disabled = isAuthBlocked;
        if (attachBtn) attachBtn.disabled = isAuthBlocked;
        showError(t('connErrorSend'));
      });
    }

    function sendPickedImage(file) {
      if (!file || isAuthBlocked) return;
      var maxBytes = 5 * 1024 * 1024;
      if (file.size > maxBytes) { showError(t('photoTooBig')); return; }
      var type = (file.type || '').toLowerCase();
      var okType = type === 'image/jpeg' || type === 'image/png' || type === 'image/gif' || type === 'image/webp';
      if (!okType && !/\.(jpe?g|png|gif|webp)$/i.test(file.name || '')) { showError(t('photoBadType')); return; }
      client.setNick(nickInput.value);
      selfNick = client.effectiveNick();
      sendBtn.disabled = true;
      if (attachBtn) attachBtn.disabled = true;
      client.sendImage(file, input.value || '').then(function (res) {
        sendBtn.disabled = isAuthBlocked;
        if (attachBtn) attachBtn.disabled = isAuthBlocked;
        if (fileInput) fileInput.value = '';
        if (res && res.ok) {
          input.value = '';
          autoresize();
        } else {
          showError((res && res.error) || t('photoSendFailed'));
        }
        if (!isAuthBlocked && (mode !== 'overlay' || (extraCallbacks && extraCallbacks.isOverlayOpen && extraCallbacks.isOverlayOpen()))) input.focus();
      }).catch(function () {
        sendBtn.disabled = isAuthBlocked;
        if (attachBtn) attachBtn.disabled = isAuthBlocked;
        if (fileInput) fileInput.value = '';
        showError(t('photoSendFailed'));
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      e.stopPropagation();
      submitForm();
    });

    if (attachBtn && fileInput) {
      attachBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (isAuthBlocked) return;
        fileInput.click();
      });
      fileInput.addEventListener('change', function () {
        var file = fileInput.files && fileInput.files[0];
        if (file) sendPickedImage(file);
      });
    }

    input.addEventListener('paste', function (e) {
      if (isAuthBlocked) return;
      var cd = e.clipboardData;
      if (!cd || !cd.items) return;
      for (var i = 0; i < cd.items.length; i++) {
        var it = cd.items[i];
        if (it && it.kind === 'file' && /^image\//i.test(it.type || '')) {
          var f = it.getAsFile ? it.getAsFile() : null;
          if (f) {
            e.preventDefault();
            sendPickedImage(f);
            return;
          }
        }
      }
    });

    if (clearBtn) clearBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (!window.confirm(t('confirmClear'))) return;
      client.clearHistory().then(function (ok) {
        if (!ok) showError(t('clearFailed'));
      });
    });

    var client = createClient({
      onReplaceHistory: function (items) {
        selfNick = client.effectiveNick();
        renderHistory(items);
      },
      onMessage: function (m) {
        appendMessage(m);
      },
      onPresence: function (n) {
        lastOnlineCount = n;
        onlineEl.textContent = '· ' + n + t('onlineSuffix');
      },
      onTyping: function (names) {
        lastTypingNames = names || [];
        renderTypingLine();
      },
      onAuthRequired: function (blocked) {
        isAuthBlocked = !!blocked;
        authBar.style.display = isAuthBlocked ? 'block' : 'none';
        authBar.textContent = t('authRequiredBanner');
        input.disabled = isAuthBlocked;
        sendBtn.disabled = isAuthBlocked;
        if (attachBtn) attachBtn.disabled = isAuthBlocked;
        if (fileInput) fileInput.disabled = isAuthBlocked;
        input.placeholder = isAuthBlocked ? t('authRequiredPlaceholder') : t('inputPlaceholder');
        clearBtn.style.display = (isUserAdmin && !isAuthBlocked) ? 'inline-flex' : 'none';
        if (isAuthBlocked) {
          msgsEl.innerHTML = '';
          lastTypingNames = [];
          lastOnlineCount = null;
          onlineEl.textContent = '';
        }
        var emp = msgsEl.querySelector('.wc-empty');
        if (!emp) {
          emp = document.createElement('div');
          emp.className = 'wc-empty';
          msgsEl.appendChild(emp);
        }
        emp.textContent = emptyLabel();
        renderTypingLine();
      },
      onStatus: function (s) {
        dot.className = 'wc-dot ' + (s === 'online' ? 'online' : 'reconnecting');
      },
      onUser: function (u) {
        box.classList.toggle('wc-jf-user', !!u);
        if (u) {
          nickInput.value = u;
          nickInput.readOnly = true;
          lockHint.style.display = 'inline-block';
          selfNick = u;
        } else {
          nickInput.readOnly = false;
          lockHint.style.display = 'none';
          nickInput.value = client.getNick() || defaultNick();
          selfNick = nickInput.value;
        }
        refreshOwnBubbles();
      },
      onAdmin: function (adm) {
        isUserAdmin = !!adm;
        clearBtn.style.display = (isUserAdmin && !isAuthBlocked) ? 'inline-flex' : 'none';
      }
    });

    blockBubbleEvents(box, function () {
      if (closeMsgrPop(true)) return;
      if (document.activeElement === input || document.activeElement === nickInput) {
        input.blur();
        nickInput.blur();
      } else if (extraCallbacks && extraCallbacks.onEscape) {
        extraCallbacks.onEscape();
      }
    });

    nickInput.addEventListener('input', function () { client.typing(); });
    nickInput.addEventListener('change', function () { client.setNick(nickInput.value); });

    var started = false;
    return {
      start: function () {
        if (started) { client.resume(); return; }
        started = true;
        client.start();
      },
      resume: function () { client.resume(); },
      pause: function () { client.pause(); },
      destroy: function () {
        client.stop();
        closeMsgrPop(false);
        clearTimeout(copyResetTimer);
        document.removeEventListener('pointerdown', onDocPointerDownForMsgr, true);
        window.removeEventListener('resize', onWinResizeForMsgr);
        document.removeEventListener('fullscreenchange', onWinResizeForMsgr);
        var li = msgrState.listeners.indexOf(updateMsgrUi);
        if (li !== -1) msgrState.listeners.splice(li, 1);
        if (pop.parentNode) pop.parentNode.removeChild(pop);
        var idx = boxRefreshers.indexOf(applyTexts);
        if (idx !== -1) boxRefreshers.splice(idx, 1);
        if (root.parentNode) root.parentNode.removeChild(root);
      },
      focusInput: function () {
        try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
      },
      inputEl: input,
      resetUnreadVisual: function () {}
    };
  }

  var OVERLAY_PREFS_KEY = 'watchchat_overlay_prefs_v1';
  var OVERLAY_SIZE_ORDER = ['compact', 'mini', 'normal'];
  var OVERLAY_ALPHA_ORDER = [60, 85, 30];

  function loadOverlayPrefs() {
    var p = { size: 'compact', alpha: 60, side: 'right', fsSide: 'left', pos: null };
    try {
      var raw = safeGet(OVERLAY_PREFS_KEY);
      if (raw) {
        var d = JSON.parse(raw) || {};
        if (OVERLAY_SIZE_ORDER.indexOf(d.size) !== -1) p.size = d.size;
        if (OVERLAY_ALPHA_ORDER.indexOf(Number(d.alpha)) !== -1) p.alpha = Number(d.alpha);
        if (d.side === 'left' || d.side === 'right') p.side = d.side;
        if (d.fsSide === 'left' || d.fsSide === 'right') p.fsSide = d.fsSide;
        if (d.pos && isFinite(Number(d.pos.x)) && isFinite(Number(d.pos.y))) {
          p.pos = { x: Number(d.pos.x), y: Number(d.pos.y) };
        }
      }
    } catch (e) {}
    return p;
  }

  // Overlay widget (singleton)
  function mountOverlay() {
    if (document.getElementById('wc-overlay-launcher')) return;

    var launcher = document.createElement('button');
    launcher.id = 'wc-overlay-launcher';
    launcher.className = 'wc-launcher';
    launcher.type = 'button';
    launcher.title = t('launcherTitle');
    launcher.setAttribute('aria-label', t('launcherAria'));
    launcher.innerHTML = '<span class="wc-launcher-ico">' + SVG.chat + '</span><span class="wc-launcher-txt">' + t('chat') + '</span><span class="wc-badge">0</span>';

    var panelWrap = document.createElement('div');
    panelWrap.className = 'wc-panel-wrap wc-root';
    panelWrap.id = 'wc-overlay-panel';

    var unread = 0;
    var isOpen = false;
    var boxApi = null;
    var suppressAutoScrollUnread = false;
    var fsCustomPos = null; // manual drag position inside current fullscreen session

    var badge = launcher.querySelector('.wc-badge');
    var prefs = loadOverlayPrefs();

    function isFsMode() {
      return !!(document.fullscreenElement || document.webkitFullscreenElement);
    }

    // Actual on-screen rectangle of the video picture (object-fit: contain aware),
    // so on ultrawide screens with a 16:9 stream we can use the free side bar without covering the frame.
    function getVideoPictureRect(vw, vh) {
      var vids = document.querySelectorAll('video');
      var bestV = null, bestRect = null, bestArea = 0;
      for (var i = 0; i < vids.length; i++) {
        var v = vids[i];
        if (!v.getClientRects || !v.getClientRects().length) continue;
        var r = v.getBoundingClientRect();
        var a = r.width * r.height;
        if (r.width > 0 && r.height > 0 && a > bestArea) { bestArea = a; bestRect = r; bestV = v; }
      }
      var va = 16 / 9; // 16:9 stream assumption until metadata arrives
      if (bestV && bestV.videoWidth > 0 && bestV.videoHeight > 0) va = bestV.videoWidth / bestV.videoHeight;
      var box = bestRect || { left: 0, top: 0, width: vw, height: vh };
      var ba = box.width / box.height;
      var w, h, l, t;
      if (ba > va) {
        h = box.height; w = h * va;
        l = box.left + (box.width - w) / 2; t = box.top;
      } else {
        w = box.width; h = w / va;
        l = box.left; t = box.top + (box.height - h) / 2;
      }
      return { left: l, top: t, right: l + w, bottom: t + h, width: w, height: h };
    }

    // YouTube-Live-style side column geometry for fullscreen.
    function computeFsDockRect(vw, vh) {
      var side = prefs.fsSide === 'right' ? 'right' : 'left';
      var preset = prefs.size === 'mini'
        ? { bw: 248, hFrac: 0.36, hMax: 260, barHFrac: 0.56 }
        : (prefs.size === 'normal'
          ? { bw: 344, hFrac: 0.80, hMax: 780, barHFrac: 1 }
          : { bw: 300, hFrac: 0.60, hMax: 560, barHFrac: 1 });

      var frame = getVideoPictureRect(vw, vh);
      var margin = side === 'left' ? frame.left : (vw - frame.right);

      // Case 1: wide screen with free black bar next to the picture (e.g. 21:9 screen + 16:9 video) —
      // put the chat column fully inside the black bar so the video is never overlapped.
      if (margin >= 256) {
        var bwBar = Math.max(220, Math.min(preset.bw, Math.floor(margin - 24)));
        var availH = Math.max(160, vh - 16 - 84); // keep Jellyfin bottom OSD controls clickable
        var bhBar = Math.min(availH, Math.round(availH * (preset.barHFrac >= 1 ? 1 : preset.barHFrac)));
        var lxBar = side === 'left'
          ? Math.max(8, Math.round((margin - bwBar) / 2))
          : Math.round(vw - margin + (margin - bwBar) / 2);
        lxBar = Math.max(0, Math.min(vw - bwBar, lxBar));
        return { left: lxBar, top: 16, width: bwBar, height: bhBar, inBar: true };
      }

      // Case 2: 16:9 screen — translucent docked column at the chosen edge, above player controls and clear of subtitles.
      var width = Math.max(200, Math.min(preset.bw, vw - 24));
      var bottomGap = vw <= 640 ? 84 : 96;
      var height = Math.min(Math.round(vh * preset.hFrac), preset.hMax);
      height = Math.min(height, Math.max(150, vh - bottomGap - 12));
      var top = Math.max(8, vh - bottomGap - height);
      var left = side === 'left' ? 12 : Math.max(0, vw - width - 12);
      return { left: left, top: top, width: width, height: height, inBar: false };
    }

    function clampOverlayPos(x, y) {
      var w = panelWrap.offsetWidth || parseFloat(window.getComputedStyle(panelWrap).getPropertyValue('--wc-w')) || 288;
      var h = panelWrap.offsetHeight || parseFloat(window.getComputedStyle(panelWrap).getPropertyValue('--wc-h')) || 290;
      var vw = window.innerWidth || document.documentElement.clientWidth || 1280;
      var vh = window.innerHeight || document.documentElement.clientHeight || 720;
      var maxX = Math.max(0, vw - w);
      var maxY = Math.max(0, vh - h);
      return { x: Math.round(Math.max(0, Math.min(maxX, x))), y: Math.round(Math.max(0, Math.min(maxY, y))) };
    }

    function applyOverlayPosition() {
      var fs = isFsMode();
      panelWrap.classList.toggle('wc-fs-dock', fs);
      if (fs) {
        var vw = window.innerWidth || document.documentElement.clientWidth || 1280;
        var vh = window.innerHeight || document.documentElement.clientHeight || 720;
        var r = computeFsDockRect(vw, vh);
        panelWrap.style.width = r.width + 'px';
        panelWrap.style.height = r.height + 'px';
        panelWrap.classList.toggle('wc-fs-blackbar', !!r.inBar);
        var pos = fsCustomPos ? clampOverlayPos(fsCustomPos.x, fsCustomPos.y) : { x: r.left, y: r.top };
        panelWrap.style.left = Math.round(pos.x) + 'px';
        panelWrap.style.top = Math.round(pos.y) + 'px';
        panelWrap.style.right = 'auto';
        panelWrap.style.bottom = 'auto';
        return;
      }

      panelWrap.style.removeProperty('width');
      panelWrap.style.removeProperty('height');
      panelWrap.classList.remove('wc-fs-blackbar');
      if (prefs.pos) {
        var c = clampOverlayPos(prefs.pos.x, prefs.pos.y);
        prefs.pos = c;
        panelWrap.style.left = c.x + 'px';
        panelWrap.style.top = c.y + 'px';
        panelWrap.style.right = 'auto';
        panelWrap.style.bottom = 'auto';
      } else {
        panelWrap.style.removeProperty('left');
        panelWrap.style.removeProperty('top');
        panelWrap.style.removeProperty('right');
        panelWrap.style.removeProperty('bottom');
      }
    }

    function effectiveSide() {
      return isFsMode() ? (prefs.fsSide === 'right' ? 'right' : 'left') : prefs.side;
    }

    function applyOverlayPrefs(save) {
      panelWrap.classList.remove('wc-size-mini', 'wc-size-compact', 'wc-size-normal');
      panelWrap.classList.add('wc-size-' + prefs.size);
      panelWrap.classList.toggle('wc-side-left', effectiveSide() === 'left');
      launcher.classList.toggle('wc-side-left', effectiveSide() === 'left');
      // Presets of background transparency (in %): 60% glass, 85% almost no panel background, 30% denser.
      var bgA = prefs.alpha >= 80 ? 0.06 : (prefs.alpha <= 40 ? 0.66 : 0.30);
      var bubA = prefs.alpha >= 80 ? 0.24 : (prefs.alpha <= 40 ? 0.52 : 0.38);
      panelWrap.style.setProperty('--wc-bg', bgA.toFixed(2));
      panelWrap.style.setProperty('--wc-bub', bubA.toFixed(2));
      panelWrap.classList.toggle('wc-clear-bg', prefs.alpha >= 80);
      applyOverlayPosition();
      if (save !== false) {
        safeSet(OVERLAY_PREFS_KEY, JSON.stringify(prefs));
        if (typeof refreshAllTexts === 'function') refreshAllTexts();
      }
    }

    function setupPanelDrag() {
      var headEl = panelWrap.querySelector('.wc-head');
      if (!headEl || headEl._wcDragBound) return;
      headEl._wcDragBound = true;
      var drag = null;

      headEl.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        if (e.target && e.target.closest && e.target.closest('.wc-actions')) return;
        var r = panelWrap.getBoundingClientRect();
        drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, moved: false };
        try { headEl.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
        e.stopPropagation();
      });

      headEl.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.sx;
        var dy = e.clientY - drag.sy;
        if (!drag.moved) {
          if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
          drag.moved = true;
          panelWrap.classList.add('wc-dragging');
        }
        var next = clampOverlayPos(drag.ox + dx, drag.oy + dy);
        if (isFsMode()) fsCustomPos = next; else prefs.pos = next;
        applyOverlayPrefs(false);
      });

      function finishDrag(e) {
        if (!drag || (e && typeof e.pointerId === 'number' && e.pointerId !== drag.id)) return;
        var moved = drag.moved;
        drag = null;
        panelWrap.classList.remove('wc-dragging');
        if (moved && !isFsMode()) applyOverlayPrefs(true);
      }

      headEl.addEventListener('pointerup', finishDrag);
      headEl.addEventListener('pointercancel', finishDrag);
      headEl.addEventListener('lostpointercapture', finishDrag);

      headEl.addEventListener('dblclick', function (e) {
        if (e.target && e.target.closest && e.target.closest('.wc-actions')) return;
        e.preventDefault();
        e.stopPropagation();
        if (isFsMode()) fsCustomPos = null; else prefs.pos = null;
        applyOverlayPrefs(true);
      });

      var resizeTimer = null;
      window.addEventListener('resize', function () {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
          if (isFsMode() || prefs.pos) applyOverlayPrefs(false);
        }, 60);
      });
    }

    applyOverlayPrefs(false);

    function mountToFullscreen() {
      var fs = document.fullscreenElement || document.webkitFullscreenElement || null;
      // Replaced/leaf elements (e.g. native <video> fullscreen) do not render HTML children.
      var canContainHtml = fs && fs.nodeType === 1 && !/^(VIDEO|AUDIO|IMG|CANVAS|IFRAME|OBJECT|EMBED|INPUT|BUTTON|SELECT|TEXTAREA)$/i.test(fs.tagName);
      var parent = canContainHtml ? fs : document.body;
      if (!parent) return;
      if (panelWrap.parentNode !== parent) {
        parent.appendChild(panelWrap);
        parent.appendChild(launcher);
      }
    }

    function updateBadges() {
      var show = unread > 0 && !isOpen;
      if (show) {
        badge.textContent = unread > 99 ? '99+' : String(unread);
        badge.style.display = 'inline-block';
        badge.classList.add('has-unread');
      } else {
        badge.style.display = 'none';
        badge.classList.remove('has-unread');
      }
    }

    function ensureMountedAndStarted() {
      mountToFullscreen();
      if (!boxApi) {
        boxApi = createChatBox(panelWrap, 'overlay', {
          onMinimize: function () { setOpen(false); },
          onEscape: function () { setOpen(false); },
          isOverlayOpen: function () { return isOpen; },
          getOverlayPrefs: function () {
            return { size: prefs.size, alpha: prefs.alpha, side: effectiveSide() };
          },
          onCycleSize: function () {
            var i = OVERLAY_SIZE_ORDER.indexOf(prefs.size);
            prefs.size = OVERLAY_SIZE_ORDER[(i + 1) % OVERLAY_SIZE_ORDER.length];
            applyOverlayPrefs(true);
          },
          onCycleAlpha: function () {
            var i = OVERLAY_ALPHA_ORDER.indexOf(prefs.alpha);
            prefs.alpha = OVERLAY_ALPHA_ORDER[(i + 1) % OVERLAY_ALPHA_ORDER.length];
            applyOverlayPrefs(true);
          },
          onToggleSide: function () {
            if (isFsMode()) {
              prefs.fsSide = prefs.fsSide === 'left' ? 'right' : 'left';
              fsCustomPos = null;
            } else {
              prefs.side = prefs.side === 'left' ? 'right' : 'left';
              prefs.pos = null;
            }
            applyOverlayPrefs(true);
          },
          onIncoming: function (m) {
            if (!isOpen) {
              unread++;
              updateBadges();
            }
          }
        });
        setupPanelDrag();
      }
      boxApi.start();
    }

    function setOpen(open) {
      ensureMountedAndStarted();
      isOpen = !!open;
      panelWrap.classList.toggle('open', isOpen);
      launcher.classList.toggle('open', isOpen);
      launcher.classList.toggle('is-hidden', isOpen);
      if (isOpen) {
        unread = 0;
        updateBadges();
        mountToFullscreen();
        applyOverlayPrefs(false);
        var sc = panelWrap.querySelector('.wc-msgs');
        if (sc) setTimeout(function () { sc.scrollTop = sc.scrollHeight; }, 20);
        setTimeout(function () { boxApi.focusInput(); }, 60);
      } else {
        closeAllMsgrPops(false);
        var act = document.activeElement;
        if (act && panelWrap.contains(act) && act.blur) act.blur();
      }
      updateBadges();
    }

    mountToFullscreen();
    // Start polling quietly in background right away so unread counter works even with chat closed.
    ensureMountedAndStarted();
    function onFsChange() {
      mountToFullscreen();
      fsCustomPos = null; // fresh YouTube-style dock on entering fullscreen
      applyOverlayPrefs(false);
      if (typeof refreshAllTexts === 'function') refreshAllTexts();
    }
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    // Re-evaluate pillarbox geometry once video dimensions become known.
    document.addEventListener('loadedmetadata', function (e) {
      if (isFsMode() && !fsCustomPos && e.target && e.target.tagName === 'VIDEO') {
        applyOverlayPrefs(false);
      }
    }, true);
    window.addEventListener('storage', function (e) {
      if (e.key === OVERLAY_PREFS_KEY) {
        prefs = loadOverlayPrefs();
        applyOverlayPrefs(false);
        refreshAllTexts();
      }
    });

    launcher.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(!isOpen);
    });
    ['mousedown', 'mouseup', 'dblclick', 'pointerdown', 'pointerup', 'touchstart'].forEach(function (t) {
      launcher.addEventListener(t, function (e) { e.stopPropagation(); }, false);
    });

    // Top-bar button is intentionally NOT added (it stretched/wrapped Jellyfin's header row).
    // Remove any leftover header buttons from previously loaded versions of the client.
    function removeHeaderButtons() {
      try {
        var btns = document.querySelectorAll('.wc-header-btn');
        for (var i = 0; i < btns.length; i++) {
          if (btns[i].parentNode) btns[i].parentNode.removeChild(btns[i]);
        }
      } catch (e) {}
    }

    function isInlinePageVisible() {
      var pages = document.querySelectorAll('.watchchat-plugin-page');
      for (var i = 0; i < pages.length; i++) {
        var p = pages[i];
        if (!p.classList.contains('hide') && p.offsetParent !== null) return true;
      }
      return false;
    }

    setInterval(function () {
      checkLanguageChange();
      removeHeaderButtons();
      manageInlinePages();
      localizeMenuLinks();
      var inlineVisible = isInlinePageVisible();
      if (inlineVisible) {
        launcher.style.display = 'none';
        if (isOpen) setOpen(false);
      } else {
        launcher.style.display = '';
      }
    }, 1200);
    removeHeaderButtons();
    manageInlinePages();

    // Global hotkeys: Shift+C toggles chat (outside text fields), Esc closes open overlay.
    window.addEventListener('keydown', function (e) {
      var t = e.target;
      var tag = (t && t.tagName) || '';
      var inField = (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable));

      if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (openMsgrPops.length) {
          e.preventDefault();
          e.stopPropagation();
          closeAllMsgrPops(true);
          return;
        }
        if (isOpen && !inField) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
          return;
        }
      }

      if (!e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code !== 'KeyC') return;
      if (inField) return;
      e.preventDefault();
      e.stopPropagation();
      if (isInlinePageVisible()) {
        var slot = getVisibleInlineInput();
        if (slot) { try { slot.focus({ preventScroll: true }); } catch (err) { slot.focus(); } }
        return;
      }
      setOpen(!isOpen);
    }, true);

    // Auto-collapse overlay when focus moves to another element outside the panel (including Tab out
    // to browser chrome), or when the user clicks/taps outside it (video, player controls, page background).
    // Clicking non-focusable content INSIDE the panel (e.g. selecting message text) or Esc input blur keeps it open.
    var lastTabKeyAt = 0;
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') lastTabKeyAt = Date.now();
    }, true);

    panelWrap.addEventListener('focusout', function (e) {
      if (!isOpen) return;
      var next = e.relatedTarget;
      if (next) {
        if (panelWrap.contains(next)) return; // moving between controls inside chat
        setOpen(false);
      } else if (Date.now() - lastTabKeyAt < 250) {
        setOpen(false);
      }
    });

    document.addEventListener('pointerdown', function (e) {
      if (!isOpen) return;
      var t = e.target;
      if (t && panelWrap.contains(t)) return;
      if (t && t.closest && t.closest('#wc-overlay-launcher')) return;
      setOpen(false);
    }, true);

    window.__wcOverlay = { setOpen: setOpen, isOpen: function () { return isOpen; } };
  }

  function getVisibleInlineInput() {
    var pages = document.querySelectorAll('.watchchat-plugin-page');
    for (var i = 0; i < pages.length; i++) {
      if (!pages[i].classList.contains('hide')) {
        var inp = pages[i].querySelector('.wc-input');
        if (inp) return inp;
      }
    }
    return null;
  }

  var trackedInlinePages = [];
  var inlineObserverStarted = false;

  function setupInlinePage(page) {
    if (page._wcBound) return;
    page._wcBound = true;
    trackedInlinePages.push(page);

    var adminBox = page.querySelector('.wc-p-admin');
    var cbInject = page.querySelector('.wc-cfg-inject');
    var cbAuth = page.querySelector('.wc-cfg-auth');
    var numMax = page.querySelector('.wc-cfg-max');
    var cbMsgrEnabled = page.querySelector('.wc-cfg-msgr-enabled');
    var inpMsgrGroup = page.querySelector('.wc-cfg-msgr-group');
    var inpMsgrInvite = page.querySelector('.wc-cfg-msgr-invite');
    var saveBtn = page.querySelector('.wc-p-save');
    var statusEl = page.querySelector('.wc-p-status');

    function hdrs(extra) {
      var h = extra || { 'Accept': 'application/json' };
      h['X-WatchChat-Lang'] = currentLang();
      var tok = getJfToken();
      if (tok) {
        h['Authorization'] = 'MediaBrowser Token="' + tok + '"';
        h['X-Emby-Token'] = tok;
      }
      return h;
    }

    function loadSettings() {
      if (!adminBox) return;
      fetch(BASE + '/settings', { credentials: 'same-origin', headers: hdrs(), cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (s) {
          if (s && s.isAdmin) {
            adminBox.style.display = 'block';
            cbInject.checked = !!s.injectIntoWebClient;
            cbAuth.checked = !!s.requireJellyfinAuth;
            numMax.value = s.maxHistory || 500;
            if (cbMsgrEnabled) cbMsgrEnabled.checked = s.messengerEnabled !== false;
            if (inpMsgrGroup) inpMsgrGroup.value = s.messengerGroupUrl || '';
            if (inpMsgrInvite) inpMsgrInvite.value = s.messengerInviteUrl || '';
          } else {
            adminBox.style.display = 'none';
          }
        })
        .catch(function () {});
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        statusEl.textContent = t('saving');
        fetch(BASE + '/settings', {
          method: 'POST',
          credentials: 'same-origin',
          headers: hdrs({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            injectIntoWebClient: !!cbInject.checked,
            requireJellyfinAuth: !!cbAuth.checked,
            maxHistory: parseInt(numMax.value, 10) || 500,
            messengerEnabled: cbMsgrEnabled ? !!cbMsgrEnabled.checked : true,
            messengerGroupUrl: inpMsgrGroup ? inpMsgrGroup.value : '',
            messengerInviteUrl: inpMsgrInvite ? inpMsgrInvite.value : ''
          })
        })
          .then(function (r) { return r.json(); })
          .then(function (s) {
            statusEl.textContent = (s && s.injectIntoWebClient !== undefined) ? t('saved') : t('saveFailed');
            setTimeout(function () { statusEl.textContent = ''; }, 3500);
          })
          .catch(function () { statusEl.textContent = t('networkError'); });
      });
    }

    page._wcLoadSettings = loadSettings;
  }

  function isInlinePageShown(p) {
    if (p.classList.contains('hide')) return false;
    if (p.style && p.style.display === 'none') return false;
    return true;
  }

  function manageInlinePages() {
    for (var k = trackedInlinePages.length - 1; k >= 0; k--) {
      var tp = trackedInlinePages[k];
      if (!document.documentElement.contains(tp)) {
        if (tp._wcInline) { tp._wcInline.destroy(); tp._wcInline = null; }
        trackedInlinePages.splice(k, 1);
      }
    }

    var pages = document.querySelectorAll('.watchchat-plugin-page');
    for (var i = 0; i < pages.length; i++) {
      var p = pages[i];
      setupInlinePage(p);
      applyStaticI18n(p);
      var slot = p.querySelector('.wc-inline-slot');
      var shown = isInlinePageShown(p);
      if (shown) {
        if (!p._wcInline && slot) {
          p._wcInline = mountInline(slot);
          p._wcInline.start();
          p._wcInlineShown = true;
          if (p._wcLoadSettings) p._wcLoadSettings();
        } else if (p._wcInline && !p._wcInlineShown) {
          p._wcInline.resume();
          p._wcInlineShown = true;
          if (p._wcLoadSettings) p._wcLoadSettings();
        }
      } else if (p._wcInline && p._wcInlineShown) {
        p._wcInline.pause();
        p._wcInlineShown = false;
      }
    }

    if (!inlineObserverStarted && typeof MutationObserver !== 'undefined' && document.documentElement) {
      inlineObserverStarted = true;
      var scheduled = false;
      var mo = new MutationObserver(function () {
        if (scheduled) return;
        scheduled = true;
        setTimeout(function () { scheduled = false; manageInlinePages(); }, 150);
      });
      mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    }
  }

  function mountInline(container) {
    ensureStyle();
    var wrap = document.createElement('div');
    wrap.className = 'wc-inline-wrap';
    container.appendChild(wrap);
    var api = createChatBox(wrap, 'inline', {});
    return {
      start: function () { api.start(); },
      resume: function () { api.resume(); },
      pause: function () { api.pause(); },
      destroy: function () { api.destroy(); if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
    };
  }

  function mountFullPage(container) {
    ensureStyle();
    var wrap = document.createElement('div');
    wrap.className = 'wc-fullpage-wrap';
    container.appendChild(wrap);
    var api = createChatBox(wrap, 'fullpage', {});
    api.start();
    return api;
  }

  window.WatchChat = {
    mountOverlay: mountOverlay,
    mountInline: mountInline,
    mountFullPage: mountFullPage
  };

  function autoBoot() {
    var cs = document.currentScript;
    var manual = cs && cs.getAttribute('data-mode') === 'manual';
    if (manual || window.WatchChatAutoMount === false) return;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { try { mountOverlay(); } catch (e) {} });
    } else {
      try { mountOverlay(); } catch (e) {}
    }
  }

  refreshAllTexts();
  autoBoot();
})();
